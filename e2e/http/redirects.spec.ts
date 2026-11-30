import { expect, test } from "@playwright/test";

import { posts } from "@/data/posts";
import { retiredPosts } from "@/data/redirects";

import { MISSING_ROUTES } from "../routes";

const LIVE_SLUGS = new Set(posts.map((post) => post.slug));

test.describe("retired post redirects", () => {
  test("every retired slug is gone and points at a live post", () => {
    for (const { from, to } of retiredPosts) {
      expect(LIVE_SLUGS.has(from), `${from} is still a live post`).toBe(false);
      expect(LIVE_SLUGS.has(to), `${to} is not a live post`).toBe(true);
    }
  });

  for (const { from, to } of retiredPosts) {
    test(`/blog/${from} redirects permanently to /blog/${to}`, async ({ request }) => {
      const response = await request.get(`/blog/${from}`, { maxRedirects: 0 });

      expect(response.status()).toBe(308);
      expect(response.headers()["location"]).toBe(`/blog/${to}`);
    });

    test(`/blog/${from} lands on a live page in one hop`, async ({ request }) => {
      const target = await request.get(`/blog/${to}`, { maxRedirects: 0 });
      const followed = await request.get(`/blog/${from}`);

      expect(target.status()).toBe(200);
      expect(followed.status()).toBe(200);
      expect(new URL(followed.url()).pathname).toBe(`/blog/${to}`);
    });

    test(`/blog/${from}/index.md redirects to the live Markdown twin`, async ({ request }) => {
      const response = await request.get(`/blog/${from}/index.md`, { maxRedirects: 0 });

      expect(response.status()).toBe(308);
      expect(response.headers()["location"]).toBe(`/blog/${to}/index.md`);
    });
  }

  test("a redirect keeps the query string", async ({ request }) => {
    const [first] = retiredPosts;
    if (!first) throw new Error("src/data/redirects has no retired posts to test against");

    const response = await request.get(`/blog/${first.from}?utm_source=feed`, {
      maxRedirects: 0,
    });

    expect(response.headers()["location"]).toBe(`/blog/${first.to}?utm_source=feed`);
  });

  test("unknown slugs still return 404 instead of redirecting", async ({ request }) => {
    for (const path of MISSING_ROUTES) {
      const response = await request.get(path, { maxRedirects: 0 });

      expect(response.status(), path).toBe(404);
    }
  });
});
