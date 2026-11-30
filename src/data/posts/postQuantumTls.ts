import type { Post } from "@/data/posts/schema";

export const postQuantumTls: Post = {
  slug: "hybrid-post-quantum-tls",
  title: "Post-quantum TLS in practice: turning on hybrid ML-KEM without breaking clients",
  excerpt:
    "Traffic recorded today can be decrypted once a large enough quantum computer exists, which makes key exchange the urgent part of the post-quantum migration. Browsers and CDNs have mostly moved to hybrid X25519MLKEM768. The gap is everything behind the edge: origins, internal services and the clients you ship. How the hybrid works, the bigger ClientHello, and a rollout you can measure.",
  metaTitle: "Hybrid post-quantum TLS in production",
  metaDescription:
    "Harvest now, decrypt later makes key exchange urgent. How X25519MLKEM768 works, what the bigger ClientHello breaks, and a measured rollout behind the edge.",
  topic: "DevOps",
  date: "2026-09-16",
  tint: "magenta",
  art: "handshake",
};
