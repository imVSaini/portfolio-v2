import type { Post } from "@/data/posts/schema";

export const agentObservability: Post = {
  slug: "observing-ai-agents-in-production",
  title: "Observing AI agents in production: from traces to quality signals",
  excerpt:
    "Most teams running agents can trace every step, and far fewer can say whether the agent was right. An agent fails as a fast, successful request with the wrong answer. The four layers of signal worth computing, online evaluation on sampled traces, comparing cohorts instead of chasing absolutes, and the alerts that catch drift before customers do.",
  metaTitle: "Observing AI agents in production",
  metaDescription:
    "Traces show what an agent did, not whether it was right. Four signal layers, online evals on sampled traces, cohort comparisons and alerts for drift.",
  topic: "Backend",
  date: "2026-11-30",
  tint: "gold",
  art: "signals",
};
