import type { Post } from "@/data/posts/schema";

export const statelessMcp: Post = {
  slug: "stateless-mcp-servers-in-production",
  title: "Stateless MCP servers in production: what the 2026-07-28 specification changes",
  excerpt:
    "The first remote MCP servers needed sticky sessions, a handshake before every conversation and a session store behind the load balancer. The 2026-07-28 specification removes all three. Every request now carries its own version and capabilities, cross-call state moves into handles the server mints, and the hard part that remains is authorization: audience-bound tokens, discovery and client registration.",
  metaTitle: "Running stateless MCP servers",
  metaDescription:
    "The 2026-07-28 MCP spec drops sessions and the handshake: plain load balancing, server-minted handles, audience-bound tokens and migrating old clients.",
  topic: "Architecture",
  date: "2026-08-12",
  tint: "soot",
  art: "stateless",
};
