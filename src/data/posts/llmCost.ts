import type { Post } from "@/data/posts/schema";

export const llmCost: Post = {
  slug: "llm-cost-engineering",
  title: "LLM cost engineering: prompt caching, routing and budgets that stop things",
  excerpt:
    "The cost of an LLM feature is decided by architecture: what you send, in what order, how often and who is allowed to. How to price outcomes instead of tokens, lay out prompts so caching works, find the hit rate where it pays, route by task and stop a runaway loop before the bill arrives.",
  metaTitle: "LLM cost engineering",
  metaDescription:
    "Cut the cost of LLM features by design: cost per outcome, prompts laid out for caching, the break-even hit rate, routing, batching and enforced budgets.",
  topic: "Architecture",
  date: "2026-12-15",
  tint: "soot",
  art: "meter",
};
