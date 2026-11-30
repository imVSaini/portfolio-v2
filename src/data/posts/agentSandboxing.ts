import type { Post } from "@/data/posts/schema";

export const agentSandboxing: Post = {
  slug: "sandboxing-ai-coding-agents",
  title: "Sandboxing AI coding agents: the filesystem, the network and the credentials in between",
  excerpt:
    "A coding agent reads text it did not write, runs a shell and sits next to your credentials. Asking a human before every command does not contain it; users approve almost every prompt. How Claude Code, Codex and Docker isolate agents, why egress is the boundary that matters, how to keep credentials out of reach, and the escape hatches that undo it all.",
  metaTitle: "Sandboxing AI coding agents",
  metaDescription:
    "Approval prompts do not contain a coding agent. Isolation tiers, default-deny egress, credentials kept outside the sandbox and the escape hatches to close.",
  topic: "DevOps",
  date: "2026-11-26",
  tint: "soot",
  art: "sandbox",
};
