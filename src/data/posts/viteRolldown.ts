import type { Post } from "@/data/posts/schema";

export const viteRolldown: Post = {
  slug: "migrating-to-vite-8-and-rolldown",
  title: "Moving a production build to Vite 8 and Rolldown: what breaks and what to measure",
  excerpt:
    "Vite 8 replaces esbuild and Rollup with a single Rust bundler, Rolldown, and the headline is build speed. The real risk in the upgrade is behaviour: CommonJS interop follows a new rule, a handful of plugin hooks are gone, manual chunking changes and the default browser targets move. A two-step migration, and the checks that tell you the new output is safe to ship.",
  metaTitle: "Migrating a production app to Vite 8",
  metaDescription:
    "Vite 8 swaps esbuild and Rollup for Rolldown. The two-step migration, CommonJS interop, plugin hooks, chunking and how to verify the new output.",
  topic: "Frontend",
  date: "2026-08-19",
  tint: "magenta",
  art: "bundler",
};
