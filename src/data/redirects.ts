export type RetiredPost = {
  from: string;
  to: string;
};

export const retiredPosts: readonly RetiredPost[] = [
  { from: "architecture-decisions-rfcs-and-adrs", to: "code-review-when-ai-writes-the-code" },
  { from: "measuring-engineering-in-the-ai-era", to: "code-review-when-ai-writes-the-code" },
  { from: "platform-engineering-and-gitops", to: "progressive-delivery-canary-analysis" },
];
