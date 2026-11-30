import type { Post } from "@/data/posts/schema";

export const webMcp: Post = {
  slug: "webmcp-tools-for-browser-agents",
  title: "WebMCP: letting browser agents call your site’s tools instead of clicking its buttons",
  excerpt:
    "Browser agents use websites by screenshot and click, which is slow, expensive and breaks on every redesign. WebMCP lets a page register tools that an agent calls directly. How it relates to MCP, the imperative and declarative APIs, the security model a tool author has to own, and how to ship it while the standard is still a draft.",
  metaTitle: "WebMCP: tools for browser agents",
  metaDescription:
    "WebMCP lets a page register tools that browser agents call directly: the imperative and form APIs, how it differs from MCP, and the security model.",
  topic: "Frontend",
  date: "2026-11-28",
  tint: "magenta",
  art: "webtools",
};
