PostgreSQL 19 was released on [19 November 2026](https://www.postgresql.org/about/news/postgresql-19-released-3449/). The headlines went to new syntax. The changes that matter if you run Postgres for a living are quieter: you can rebuild a bloated table without an extension, pin a query plan without touching application code, and read your own writes from a replica without guessing at lag.

Each of those replaces a workaround most teams have had for years. Each also has an edge that can take production down. This is what I would adopt, what I would leave alone and what to check before the upgrade.

## Rebuilding tables online

`VACUUM` marks dead space as reusable; it rarely gives it back. After a large delete or a bad backfill the choices were `VACUUM FULL`, which locks out reads and writes for the whole rewrite, or an extension such as `pg_repack`. PostgreSQL 19 adds [`REPACK`](https://www.postgresql.org/docs/19/sql-repack.html), and the form worth knowing is the concurrent one.

```sql
REPACK (CONCURRENTLY, VERBOSE) orders;

-- From another session: which phase it is in and how far it has got.
SELECT * FROM pg_stat_progress_repack;
```

It copies the table under a `SHARE UPDATE EXCLUSIVE` lock while logical decoding records what writers change. It then replays those changes, takes an `ACCESS EXCLUSIVE` lock, applies the last few and swaps the files.

{% diagram name="repackPhases" caption="Reads and writes continue through the copy and the catch-up. Everything stops for the swap, and the length of that stop depends on the write rate." alt="A timeline of REPACK CONCURRENTLY with three phases. A long copy phase and a shorter catch-up phase run under a SHARE UPDATE EXCLUSIVE lock, and a lane beneath shows reads and writes continuing through both. A short final swap phase runs under an ACCESS EXCLUSIVE lock, and the reads and writes lane shows a gap there. A third lane shows a replication slot held from start to finish, labelled as holding back vacuum on other tables." /%}

It needs a primary key or a replica identity index. It does not run on partitioned parents, unlogged tables or inside a transaction block, so a migration tool that wraps every file in a transaction will fail on it. Plan for free disk equal to the table plus its indexes, and more for the WAL.

## The swap is the risky part

Two independent benchmarks agree on the shape of the problem. In [boringSQL’s tests](https://boringsql.com/posts/repack-concurrently-costs/), run on beta 4, a 28 GB table taking 3,000 updates a second was repacked in 130 seconds against 198 for `pg_repack`, with a little over half the WAL. Writers stopped completely for 7 seconds at the swap. `pg_repack` never stopped them fully; it slowed them for longer instead.

- **The lock is tried once.** With `lock_timeout` set, a blocked swap aborts and throws away the whole copy. Without it, every query on the table queues behind the waiting swap. [Postgres.ai measured](https://postgres.ai/blog/20261207-pg19-repack-concurrently) 57 seconds at zero throughput behind one 60-second `SELECT`.
- **Set `lock_timeout` above `deadlock_timeout`.** The same study recommends it, because an ordinary autovacuum is only cancelled out of the way once `deadlock_timeout`, one second by default, has passed.
- **It holds back vacuum everywhere.** The slot belongs to the server, not the database. While a repack runs, dead rows pile up in busy tables that have nothing to do with it.
- **It is not MVCC-safe.** A `REPEATABLE READ` transaction whose snapshot predates the swap sees an empty table afterwards. Schedule around long reports and `pg_dump`.
- **There is a ceiling on changes.** The documentation puts it at about 104 million rows updated or deleted during one run. Past that the command fails.

Both benchmarks are lab runs, and one author sells Postgres tooling. Treat the numbers as a shape, then measure on a restored copy of your own data. If a table is so large that a failed repack costs hours, partition it and repack the partitions.

## Pinning a query plan

Every team with enough data has had the incident where nothing was deployed and a query went from 5 ms to 50 seconds, because fresh statistics tipped the planner into a different join. The community’s answer was to fix the statistics. That is still the right answer, and it is a poor one at three in the morning.

Two modules that ship with 19 give you something for the meantime. [`pg_plan_advice`](https://www.postgresql.org/docs/19/pgplanadvice.html) describes a plan as a short string and constrains the planner with it. [`pg_stash_advice`](https://www.postgresql.org/docs/19/pgstashadvice.html) applies a stored string to a query by its identifier, so the application does not change.

```sql
-- 1. While the plan is good, ask Postgres to describe it.
EXPLAIN (COSTS OFF, PLAN_ADVICE)
SELECT * FROM orders o JOIN customers c ON c.id = o.customer_id
WHERE o.status = 'open';

-- 2. During the incident, attach that advice to the query's identifier,
--    taken from pg_stat_statements.
SELECT pg_create_advice_stash('incident');
SELECT pg_set_stashed_advice('incident', 1234567890123456789,
                             'JOIN_ORDER(o c) HASH_JOIN(c)');
```

The module has to be loaded and `pg_stash_advice.stash_name` set before any of it applies, so put it in `shared_preload_libraries` before you need it. Adding that line needs a restart.

- Advice narrows the planner’s choices. It cannot force a plan the planner considers impossible, and it does not control aggregation.
- Plans already cached by prepared statements are unaffected until they are planned again.
- The documentation warns that overriding the planner “can easily backfire”, and that applying advice has a cost even when the plan does not change.
- Any user can select a stash by name, which may reveal what is in it.

Treat each entry like a feature flag: an owner, a reason and a removal date. A pinned plan that was right for a million rows is the next incident at fifty million.

## Reading your own writes

Sending reads to a replica creates a familiar bug. A user saves a form, the next page reads from a replica that has not caught up, and their change has vanished. The usual fixes are sticking each user to the primary for a few seconds, or sleeping. Both guess.

[`WAIT FOR LSN`](https://www.postgresql.org/docs/19/sql-wait.html) removes the guess. After the write, take the primary’s WAL position. Before the read, ask the replica to wait until it has replayed that far.

{% diagram name="waitForLsn" caption="The write returns a WAL position. The next read carries it, and the replica answers only once it has replayed that far, or the read falls back to the primary." alt="An application writes to the primary and receives a log sequence number back. It stores the number with the user’s session. The next read goes to a replica with WAIT FOR LSN and a timeout of 200 milliseconds. If the status is success, the read runs on the replica. If the status is timeout, a dashed red path sends the read to the primary instead. WAL streams from the primary to the replica." /%}

```sql
-- On the primary, after the commit. Keep the value in the session.
SELECT pg_current_wal_insert_lsn();

-- On the replica, before anything else in the session's transaction.
WAIT FOR LSN '0/0306EE20' WITH (TIMEOUT '200ms', NO_THROW);
```

With `NO_THROW` the command returns `success`, `timeout` or `not in recovery`. Treat the last two the same way: read from the primary.

- It must be a top-level command, issued before the transaction takes a snapshot. An ORM that opens a transaction and runs a query first will get an error.
- A timeout of zero waits for ever, and anything that rounds down to zero does too.
- Only wait where a user would notice. A dashboard that is a second behind does not need it, and every wait turns replica lag into request latency.

If one primary still serves your reads comfortably, you need none of this. Reading from the primary is the simplest consistency model there is.

## Get-or-create in one statement

`INSERT … ON CONFLICT DO NOTHING RETURNING` returns no row when the row already exists, so code either ran a second query or wrote a pointless `DO UPDATE` to get the row back. The second version creates a dead row every time.

```sql
INSERT INTO tags (tenant_id, name)
VALUES (42, 'urgent')
ON CONFLICT (tenant_id, name) DO SELECT
RETURNING id;
```

`DO SELECT` needs a conflict target and a `RETURNING` clause, and it can lock the row with `FOR UPDATE`. It is a small feature that deletes a surprising amount of retry code. It also makes idempotent consumers simpler, which helps if you run [jobs and queues in Postgres](/blog/postgres-before-another-database).

## What the upgrade changes

The [release notes](https://www.postgresql.org/docs/19/release-19.html) list more than twenty incompatibilities. These are the ones I would check first.

- **JIT is off by default.** Good for most transactional workloads. If you run heavy analytical queries, compare them with it on.
- **`max_locks_per_transaction` counts differently.** The default went from 64 to 128, and a value you set by hand must be doubled to keep the same capacity. This one fails late, under load.
- **Text search needs a reindex.** Full-text search and `pg_trgm` now classify characters with the database’s locale provider, and several stemmers changed. Rebuild those indexes and recompute stored `tsvector` columns, or searches will quietly miss rows.
- **MD5 logins warn.** The method was deprecated in 18. Move to SCRAM before it is removed.
- **`inet` and `cidr` indexes built with `btree_gist` block `pg_upgrade`.** Find them before the maintenance window.
- **Parallel autovacuum exists but is off.** `autovacuum_max_parallel_workers` defaults to 0.

One more thing to check is your reading list. Several features covered during the beta, among them property graph queries, `FOR PORTION OF` and online checksum changes, [were reverted before release](https://percona.community/blog/2026/11/20/whats-left-in-postgres-19/). Articles from the spring still describe them as part of 19.

> The best features in this release replace a workaround you already run. Adopt them in the order of how much that workaround hurts.

## When to wait

- If you are on 17 or 18 and nothing above hurts, wait for a minor release or two. The [support window](https://www.postgresql.org/support/versioning/) is five years, so there is no rush.
- If you are on a managed service, check which of these modules your provider allows. Preloaded libraries and replication slots are often restricted.
- If `pg_repack` works for you and swaps matter more than speed, keep it. It retries its lock, and `REPACK` does not.

## Lessons

- Use `REPACK (CONCURRENTLY)` at low write rates, with a `lock_timeout`, after checking for long transactions.
- Preload plan advice before you need it, and expire every pinned plan.
- Wait for a WAL position instead of sleeping, only on reads where staleness shows, with a fallback to the primary.
- Rebuild text search indexes as part of the upgrade, not after the first bug report.
- Rehearse the upgrade on a restored backup. It tests the backup too.
