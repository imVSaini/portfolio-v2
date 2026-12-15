import type { Post } from "@/data/posts/schema";

export const postgres19: Post = {
  slug: "postgresql-19-in-production",
  title: "PostgreSQL 19 in production: online table rebuilds, pinned plans and reads that keep up",
  excerpt:
    "PostgreSQL 19 turns three old workarounds into built-in commands: rebuilding a bloated table online, pinning a query plan and reading your own writes from a replica. What each one costs while it runs, why the last second of a REPACK is the risky part, and what to check before you upgrade.",
  metaTitle: "PostgreSQL 19 in production",
  metaDescription:
    "REPACK CONCURRENTLY, plan advice and WAIT FOR LSN in PostgreSQL 19: what each replaces, how it can hurt production and what to check before upgrading.",
  topic: "Backend",
  date: "2026-12-15",
  tint: "gold",
  art: "repack",
};
