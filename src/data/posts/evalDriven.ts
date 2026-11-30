import type { Post } from "@/data/posts/schema";

export const evalDriven: Post = {
  slug: "eval-driven-development-for-llm-features",
  title: "Eval-driven development: changing LLM features without crossing your fingers",
  excerpt:
    "Prompts change weekly and models change under you, and without evaluations every change is a guess checked by eye. Eval-driven development treats behaviour as something you specify before you build: tasks drawn from real failures, graders that are code wherever possible, a regression suite that gates every merge, and consistency measured as a number rather than a feeling.",
  metaTitle: "Eval-driven development for LLM apps",
  metaDescription:
    "Specify LLM behaviour before building it: tasks from real failures, code graders first, regression evals in CI, pass^k for consistency and transcripts.",
  topic: "Backend",
  date: "2026-11-25",
  tint: "gold",
  art: "evals",
};
