Nobody can break X25519 today. The threat is that someone records your TLS traffic now and decrypts it later, once a large enough quantum computer exists. “Harvest now, decrypt later” turns a future capability into a present risk for any data that must stay secret for years: health records, financial history, credentials that do not rotate, contracts, source code.

That is why key exchange is the urgent half of the post-quantum migration and signatures can wait. A forged signature needs a quantum computer at the moment of the handshake; a recorded key exchange can be attacked at leisure. The industry has acted on it. Cloudflare reported in April 2026 that [over 65% of human traffic](https://blog.cloudflare.com/post-quantum-roadmap/) reaching its network was already post-quantum encrypted, mostly because browsers and the edge upgraded without anyone asking. Behind the edge it is a different picture: by September only [about 12.8% of origin servers](https://blog.cloudflare.com/automatic-key-exchange-for-origins/) supported post-quantum key exchange. The browser-to-CDN leg is protected; the CDN-to-origin leg, your service mesh and your outbound API calls mostly are not.

## How the hybrid works

ML-KEM, standardised by NIST as [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final) in August 2024, is a key encapsulation mechanism believed to resist quantum attack. It is also new, and new cryptography earns trust slowly. The deployed answer is a hybrid: run X25519 and ML-KEM-768 side by side in the same handshake and derive the session key from both. An attacker has to break both, so the connection is at least as strong as the classical exchange it replaces, and stays secure if either one holds.

{% diagram name="hybridHandshake" caption="The client sends an X25519 share and an ML-KEM-768 share in one ClientHello. Both secrets feed the key schedule, so breaking one is not enough." alt="A client and server exchange a TLS 1.3 handshake. The ClientHello carries a combined X25519MLKEM768 key share of 1,216 bytes, made of a 1,184-byte ML-KEM-768 encapsulation key and a 32-byte X25519 share. The ServerHello returns a 1,120-byte share. The 32-byte ML-KEM secret and the 32-byte X25519 secret are combined into a 64-byte input to the TLS key schedule. A note says breaking the connection means breaking both algorithms." /%}

The combination is now [RFC 10024](https://datatracker.ietf.org/doc/draft-ietf-tls-ecdhe-mlkem/), published in August 2026, with `X25519MLKEM768` as its recommended group under codepoint `0x11EC`. Two variants on NIST curves, `SecP256r1MLKEM768` and `SecP384r1MLKEM1024`, exist for environments that must use them.

## Your stack may already do it

Much of the migration is upgrading libraries and then checking that nothing in your configuration overrides their new defaults.

- [OpenSSL 3.5](https://openssl-library.org/news/openssl-3.5-notes/), released in April 2025, offers `X25519MLKEM768` and `X25519` as its default key shares and prefers hybrid groups. Anything built against it, including nginx and most language runtimes that link it, inherits that, unless a config file pins an older curve list.
- [Go 1.24](https://go.dev/doc/go1.24) enables `X25519MLKEM768` by default when `tls.Config.CurvePreferences` is nil. Code that sets `CurvePreferences` explicitly, which a lot of hardened TLS configs do, silently opts out. `GODEBUG=tlsmlkem=0` reverts the default if a peer misbehaves.
- In Node.js, the `ecdhCurve` option sets the TLS 1.3 group list, and an explicit list is the clearest way to state intent.

```ts
import { readFileSync } from "node:fs";
import { Agent, createServer } from "node:https";

const groups = "X25519MLKEM768:X25519"; // hybrid first, X25519 for peers without it

createServer(
  {
    key: readFileSync("/etc/tls/server.key"),
    cert: readFileSync("/etc/tls/server.crt"),
    minVersion: "TLSv1.3",
    ecdhCurve: groups,
  },
  (_req, res) => res.end("ok"),
).listen(8443);

// Outbound calls are a path too: partner APIs, webhooks, the payment provider.
export const partnerAgent = new Agent({ minVersion: "TLSv1.3", ecdhCurve: groups, keepAlive: true });
```

On nginx, `ssl_ecdh_curve` passes its list to OpenSSL, and the `$ssl_curve` variable records the negotiated group in access logs. The most common reason a server built on OpenSSL 3.5 still negotiates plain X25519 is a hardening guide from 2021 pasted into its config.

## The bigger ClientHello

A post-quantum key share is not small. The hybrid share is 1,216 bytes against 32 for X25519, which pushes the ClientHello past a single network packet. Most software handles that without noticing. Some does not: servers and middleboxes that read only the first TCP segment of a ClientHello reject the rest, and the project at [tldr.fail](https://tldr.fail/) tracks the firewalls, proxies and ingress controllers that have shipped this bug.

- Advertise the hybrid first and keep X25519 in the list. A server that cannot handle ML-KEM then negotiates X25519 instead of failing.
- Do not enforce hybrid-only on a path until every peer on it supports it. Cloudflare’s own guidance warns that enforcing it against an origin without support makes every TLS 1.3 connection fail.
- Watch for HelloRetryRequest. If the client guesses the wrong key share, the server asks it to try again, costing a full round trip. When Cloudflare taught its origin connections to predict the right share, retries fell from about 52% to 3.7% and p90 latency dropped by more than 150 ms.
- Test through the real network path, including the corporate proxy, the WAF and the load balancer, not just a laptop against the origin.

## Roll it out path by path

Treat each network path as its own rollout, ordered by how much sensitive data crosses it and how many parties you control at each end.

{% diagram name="pqRollout" caption="Start where you control both ends and data is most sensitive, measure the negotiated group at each hop, and only then move outwards to peers you do not control." alt="Five stages left to right: inventory every TLS endpoint and its library version; the edge, where CDN and load balancer already offer the hybrid; origins behind the edge; internal service-to-service traffic and the mesh; and clients and SDKs you ship to customers. Under the last four stages, an illustrative bar shows the share of handshakes negotiating X25519MLKEM768: highest at the edge, lowest for shipped clients. A red dashed marker over the last two stages says to keep the X25519 fallback until old peers are gone." /%}

- Inventory first. You cannot migrate endpoints you do not know about, and the list of TLS terminators in a mature system is always longer than the architecture diagram suggests.
- The edge is usually done for you. Confirm it, then move to the origin, where the data is decrypted and re-encrypted.
- Internal traffic is often the largest volume of sensitive data and the easiest to fix, because you own both ends. A service mesh upgrade can cover hundreds of services at once.
- Clients you ship, such as mobile apps and SDKs, move at your users’ pace. Start now so that the old versions are gone by the time you want to require the hybrid.

## Measure what was negotiated

Turning the hybrid on is a config change. Knowing it worked is a metric: the share of handshakes, per path, that negotiated `X25519MLKEM768`, and the handshake failure rate split by client. Terminating proxies already know the first number; export it from the access log, such as nginx’s `$ssl_curve`, as a counter labelled by group.

```yaml
groups:
  - name: tls-post-quantum
    rules:
      - record: tls:pq_share:ratio_1h
        expr: |
          sum by (path) (rate(tls_handshakes_total{group="X25519MLKEM768"}[1h]))
          / sum by (path) (rate(tls_handshakes_total[1h]))
      - alert: TlsHandshakeFailuresAfterPqChange
        expr: |
          sum by (path) (rate(tls_handshake_failures_total[10m]))
          / sum by (path) (rate(tls_handshakes_total[10m])) > 0.005
        for: 10m
```

A failure spike right after enabling the hybrid on a path almost always means a middlebox, not the server. The per-client split tells you which one.

## Deadlines are closer than they look

The UK’s NCSC asks organisations to finish [discovery and a migration plan by 2028](https://www.ncsc.gov.uk/guidance/pqc-migration-timelines), migrate the highest-priority systems by 2031 and complete the move by 2035. A 2026 US executive order sets a 2030 deadline for federal systems, and Cloudflare is targeting [full post-quantum security, including authentication, by 2029](https://blog.cloudflare.com/post-quantum-roadmap/). Key exchange is the part you can finish years early with library upgrades. Certificates and signatures, which depend on certificate authorities and every client’s trust store, are the long tail; do the cheap half now so the expensive half gets your attention later.

> Encryption protects data for as long as it stays secret. For anything sensitive you send today, that period already ends after the first useful quantum computer arrives.

## The trade-offs

- Handshakes are larger, which costs a little bandwidth and, on lossy networks, occasionally an extra round trip.
- Old middleboxes break in ways that look like random connection failures. Expect a few support tickets that trace back to a firewall nobody remembered owning.
- Hybrid key exchange is cheap to compute. Post-quantum signatures are not, and will cost more when their turn comes.
- Pinning group lists explicitly makes intent visible, and also means someone must update them again later.

## Lessons

- Prioritise key exchange: recorded traffic is the risk that exists today.
- Upgrade TLS libraries, then delete config that overrides their post-quantum defaults.
- Advertise the hybrid first, keep X25519 as fallback and never enforce hybrid-only blind.
- Roll out path by path, starting where you own both ends.
- Measure the negotiated group and failure rate per path, so that “done” is a number.
