import type { Post } from "@/data/posts/schema";

export const typescript7: Post = {
  slug: "typescript-7-migration",
  title: "Migrating to TypeScript 7: the compiler is the easy part",
  excerpt:
    "The native compiler checks large codebases around ten times faster, and upgrading the package on its own breaks typed linting. Why to go through 6.0 first, which defaults and options change, how to run both compilers side by side, and when to stay where you are.",
  metaTitle: "Migrating to TypeScript 7",
  metaDescription:
    "Moving to the native TypeScript 7 compiler: go through 6.0 first, handle the removed options, and run both versions while linters wait for the new API.",
  topic: "Frontend",
  date: "2026-12-15",
  tint: "orange",
  art: "compiler",
};
