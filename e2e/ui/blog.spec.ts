import type { Page } from "@playwright/test";

import { posts } from "@/data/posts";
import { site } from "@/data/site";

import { expect, scrollY, test } from "../fixtures";
import { getFirstPost, getPostPath } from "../routes";

function getSecondPost() {
  const [, second] = posts;
  if (!second) throw new Error("the blog index tests need at least two posts");
  return second;
}

type CoverTile = { title: string; top: number; left: number; color: string };

async function readCoverTiles(page: Page): Promise<CoverTile[]> {
  return page.getByRole("region", { name: "Latest posts" }).evaluate((region) =>
    [...region.querySelectorAll("article")].map((article) => {
      const cover = [...article.querySelectorAll("div")].find(
        (element) => getComputedStyle(element).backgroundColor !== "rgba(0, 0, 0, 0)",
      );
      const box = article.getBoundingClientRect();
      return {
        title: article.querySelector("h3")?.textContent ?? "",
        top: Math.round(box.top),
        left: Math.round(box.left),
        color: cover ? getComputedStyle(cover).backgroundColor : "",
      };
    }),
  );
}

function getNeighbours(tiles: CoverTile[]): [CoverTile, CoverTile][] {
  const tops = [...new Set(tiles.map((tile) => tile.top))].sort((a, b) => a - b);
  const rows = tops.map((top) =>
    tiles.filter((tile) => tile.top === top).sort((a, b) => a.left - b.left),
  );
  return rows.flatMap((row, index) => {
    const beside = row.slice(1).flatMap((tile, i): [CoverTile, CoverTile][] => {
      const before = row[i];
      return before ? [[before, tile]] : [];
    });
    const below = (rows[index + 1] ?? []).flatMap((tile): [CoverTile, CoverTile][] =>
      row
        .filter((above) => row.length === 1 || above.left === tile.left)
        .map((above) => [above, tile]),
    );
    return [...beside, ...below];
  });
}

async function expectDistinctNeighbours(page: Page): Promise<void> {
  const tiles = await readCoverTiles(page);
  expect(tiles.map((tile) => tile.color)).not.toContain("");

  const clashes = getNeighbours(tiles)
    .filter(([a, b]) => a.color === b.color)
    .map(([a, b]) => `${a.title} / ${b.title}`);
  expect(clashes).toEqual([]);
}

test.describe("blog index", () => {
  test("features the newest post and lists the rest as cards", async ({ page, visit }) => {
    await visit("/blog");
    const latest = page.getByRole("region", { name: "Latest posts" });

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Notes\s*from\s*production\./);
    await expect(latest.getByRole("article")).toHaveCount(posts.length);
    await expect(latest.getByRole("listitem").getByRole("article")).toHaveCount(posts.length - 1);
    await expect(latest.getByRole("article").getByRole("heading", { level: 3 })).toHaveText(
      posts.map((post) => post.title),
    );
    await expect(latest.getByRole("article").first()).toBeInViewport();
  });

  test("the featured title opens its post without a full page load", async ({ page, visit }) => {
    const post = getFirstPost();
    await visit("/blog");
    await page.evaluate(() => document.documentElement.setAttribute("data-e2e", "kept"));

    await page.getByRole("link", { name: post.title, exact: true }).click();

    await expect(page).toHaveURL(new RegExp(`${getPostPath(post)}$`));
    await expect(page).toHaveTitle(`${post.metaTitle} — ${site.name}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(post.title);
    await expect(page.locator("html")).toHaveAttribute("data-e2e", "kept");
  });

  test("the whole featured card is clickable, cover included", async ({ page, visit }) => {
    const post = getFirstPost();
    await visit("/blog");

    await page
      .getByRole("region", { name: "Latest posts" })
      .getByRole("article")
      .first()
      .click({ position: { x: 24, y: 24 } });

    await expect(page).toHaveURL(new RegExp(`${getPostPath(post)}$`));
  });

  test("a card opens its post from anywhere on the card", async ({ page, visit }) => {
    const post = getSecondPost();
    await visit("/blog");
    const card = page.getByRole("article").filter({
      has: page.getByRole("heading", { name: post.title, exact: true }),
    });

    await card.scrollIntoViewIfNeeded();
    const box = await card.getByText(post.excerpt).boundingBox();
    if (!box) throw new Error("the card's excerpt is not rendered");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

    await expect(page).toHaveURL(new RegExp(`${getPostPath(post)}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(post.title);
    await expect.poll(() => scrollY(page)).toBe(0);
  });

  test("a card opens from the keyboard", async ({ page, visit }) => {
    const post = getSecondPost();
    await visit("/blog");
    const link = page.getByRole("link", { name: post.title, exact: true });

    await link.focus();
    await expect(link).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(new RegExp(`${getPostPath(post)}$`));
  });

  test("every card links to its own post", async ({ page, visit }) => {
    await visit("/blog");

    for (const post of posts) {
      await expect(page.getByRole("link", { name: post.title, exact: true })).toHaveAttribute(
        "href",
        getPostPath(post),
      );
    }
  });

  test("the breadcrumb of a post leads back to the index and home", async ({ page, visit }) => {
    await visit(getPostPath(getFirstPost()));
    const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });

    await breadcrumb.getByRole("link", { name: "Blog" }).click();
    await expect(page).toHaveURL(/\/blog$/);
    await expect(page.getByRole("region", { name: "Latest posts" })).toBeVisible();

    await page.goBack();
    await breadcrumb.getByRole("link", { name: "Home" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("region", { name: "Introduction" })).toBeVisible();
  });
});

test.describe("blog cover colours", () => {
  test("no two neighbouring covers share a colour", async ({ page, visit }) => {
    await visit("/blog");
    await expectDistinctNeighbours(page);
  });

  test.describe("at tablet width", { tag: "@desktop" }, () => {
    test.use({ viewport: { width: 820, height: 1180 } });

    test("no two neighbouring covers share a colour in two columns", async ({ page, visit }) => {
      await visit("/blog");
      await expectDistinctNeighbours(page);
    });
  });
});
