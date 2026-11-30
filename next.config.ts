import type { NextConfig } from "next";

import { retiredPosts } from "./src/data/redirects";
import { site } from "./src/data/site";

const nextConfig: NextConfig = {
  env: { BUILD_YEAR: String(new Date().getFullYear()) },
  poweredByHeader: false,
  typedRoutes: true,
  images: {
    remotePatterns: [new URL(`${site.assetsUrl}/**`)],
  },
  async redirects() {
    return retiredPosts.flatMap(({ from, to }) => [
      { source: `/blog/${from}`, destination: `/blog/${to}`, permanent: true },
      { source: `/blog/${from}/index.md`, destination: `/blog/${to}/index.md`, permanent: true },
    ]);
  },
  async rewrites() {
    const acceptsMarkdown = [
      { type: "header" as const, key: "accept", value: "(.*)text/markdown(.*)" },
    ];

    return {
      beforeFiles: [
        { source: "/", destination: "/index.md", has: acceptsMarkdown },
        { source: "/blog/:slug", destination: "/blog/:slug/index.md", has: acceptsMarkdown },
        {
          source: "/case-studies/:slug",
          destination: "/case-studies/:slug/index.md",
          has: acceptsMarkdown,
        },
      ],
    };
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
          },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    agentUpgrade: "security",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      "*.md": {
        condition: { all: [{ not: "browser" }, { path: /^src\/content\// }] },
        type: "text",
      },
    },
  },
};

export default nextConfig;
