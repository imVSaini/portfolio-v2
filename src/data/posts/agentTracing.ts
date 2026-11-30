import type { Post } from "@/data/posts/schema";

export const agentTracing: Post = {
  slug: "tracing-ai-agents-with-opentelemetry",
  title: "Tracing AI agents with OpenTelemetry: spans, tokens and the content you should not log",
  excerpt:
    "One agent run can make dozens of model calls and tool calls, and a log line per call cannot tell you why it took forty seconds or cost two dollars. OpenTelemetry’s GenAI conventions give agent runs a standard trace shape and standard token metrics. What to record, what to keep out of your telemetry, how to sample long runs, and how to live with conventions that are still in development.",
  metaTitle: "Tracing AI agents with OpenTelemetry",
  metaDescription:
    "Agent runs as span trees: GenAI attributes and token metrics, keeping prompts out of telemetry, tail sampling long runs and conventions still in flux.",
  topic: "DevOps",
  date: "2026-11-29",
  tint: "magenta",
  art: "spans",
};
