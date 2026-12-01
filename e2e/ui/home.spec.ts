import type { Locator, Page } from "@playwright/test";

import { contact } from "@/data/contact";
import { experience } from "@/data/experience";
import { projects } from "@/data/projects";
import { site } from "@/data/site";
import { skillGroups } from "@/data/skills";

import {
  clickWhenSettled,
  expect,
  expectScrolledTo,
  getArrowDirection,
  hoverWhenSettled,
  isArrowSwapped,
  scrollToEnd,
  test,
  type Layout,
} from "../fixtures";

const CITY = site.location.split(",")[0] ?? site.location;
const PERIODS = ["Morning", "Afternoon", "Evening", "Night"] as const;

const LIVE = projects.flatMap((project, index) =>
  project.url ? [{ ...project, url: project.url, index }] : [],
);
const PRIVATE_INDEX = projects.findIndex((project) => !project.url);
const PRIVATE = projects[PRIVATE_INDEX];
if (!PRIVATE) throw new Error("the work tests need a project without a live site");

const MOMENTS = [
  { utc: "2026-01-15T23:30:00Z", time: "05:00:00", period: "Morning" },
  { utc: "2026-01-15T06:29:59Z", time: "11:59:59", period: "Morning" },
  { utc: "2026-01-15T06:30:00Z", time: "12:00:00", period: "Afternoon" },
  { utc: "2026-01-15T11:30:00Z", time: "17:00:00", period: "Evening" },
  { utc: "2026-01-15T15:30:00Z", time: "21:00:00", period: "Night" },
  { utc: "2026-01-15T18:30:00Z", time: "00:00:00", period: "Night" },
  { utc: "2026-01-15T23:29:59Z", time: "04:59:59", period: "Night" },
] as const;

const CALLS_TO_ACTION = [
  { name: "See selected work", target: "#work" },
  { name: "Start a conversation", target: "#contact" },
] as const;

test.describe("hero", () => {
  test("introduces the site above the fold", async ({ page, visit }) => {
    await visit("/");
    const hero = page.getByRole("region", { name: "Introduction" });

    await expect(hero.getByRole("heading", { level: 1 })).toHaveText(
      /Backend\s*depth,\s*frontend\s*finish\./,
    );
    await expect(hero.getByRole("heading", { level: 1 })).toBeInViewport();
    for (const { name, target } of CALLS_TO_ACTION) {
      await expect(hero.getByRole("link", { name })).toBeInViewport();
      await expect(hero.getByRole("link", { name })).toHaveAttribute("href", target);
    }
  });

  for (const { name, target } of CALLS_TO_ACTION) {
    test(`"${name}" travels to ${target} and moves focus there`, async ({ page, visit }) => {
      await visit("/");

      await page.getByRole("link", { name }).click();

      await expectScrolledTo(page, target);
      await expect(page).toHaveURL(new RegExp(`/${target}$`));
      await expect(page.locator(target)).toBeFocused();
    });
  }

  test("rolls a copy of each letter into view on keyboard focus", async ({
    page,
    visit,
    tabKey,
  }) => {
    await visit("/");
    const link = page.getByRole("link", { name: "See selected work" });
    const glyphs = link.locator("[data-char]");

    await expect(glyphs).toHaveCount("See selected work".length);
    await link.focus();
    await page.keyboard.press(`Shift+${tabKey}`);
    await page.keyboard.press(tabKey);
    await expect(link).toBeFocused();
    await expect
      .poll(() =>
        glyphs.evaluateAll((spans) =>
          spans.map((span) => {
            const clip = span.parentElement?.getBoundingClientRect();
            const box = span.getBoundingClientRect();
            const copy = getComputedStyle(span, "::after").content;
            return (
              clip !== undefined &&
              box.bottom <= clip.top + 1 &&
              copy === `"${span.getAttribute("data-char")}"`
            );
          }),
        ),
      )
      .not.toContain(false);
  });

  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test.describe(`with reduced motion set to ${reducedMotion}`, () => {
      test.use({ contextOptions: { reducedMotion } });

      test("draws each letter of a rolled label but keeps the word as text once", async ({
        page,
        visit,
      }) => {
        await visit("/");
        const label = CALLS_TO_ACTION[0].name;
        const link = page.getByRole("link", { name: label });
        const glyphs = link.locator("[data-char]");

        await expect(link).toHaveText(label, { useInnerText: true, ignoreCase: true });
        await expect(link).toHaveText(label, { useInnerText: false });
        await expect(glyphs).toHaveCount(label.length);
        expect(
          await glyphs.evaluateAll((spans) =>
            spans.flatMap((span) => {
              const char = span.getAttribute("data-char") ?? "";
              const drawn = getComputedStyle(span, "::before").content === `"${char}"`;
              const shown = char === " " || span.getBoundingClientRect().width > 0;
              return drawn && shown && span.textContent === "" ? [] : [char];
            }),
          ),
          "every letter is drawn by CSS and takes up space",
        ).toEqual([]);
      });
    });
  }
});

test.describe("selected work", () => {
  test(
    "shows every project as a panel from tablet width up",
    { tag: "@desktop" },
    async ({ page, visit }) => {
      await visit("/");
      const work = page.locator("#work");
      const panels = work.locator("article[data-h-panel]");

      await expect(panels).toHaveCount(projects.length);
      await expect(work.getByRole("button")).toHaveCount(0);
      for (const [index, project] of projects.entries()) {
        const panel = panels.nth(index);

        await expect(panel.getByRole("heading", { level: 3 })).toHaveText(project.title);
        await expect(panel.locator("h3 + p")).toHaveText(project.category);
        await expect(panel.getByText(project.category, { exact: true })).toHaveCount(1);
        await expect(panel.getByRole("link")).toHaveCount(project.url ? 1 : 0);
        if (project.url) {
          await expect(
            panel.getByRole("link", { name: `Visit ${project.title} live (opens in a new tab)` }),
          ).toHaveAttribute("href", project.url);
        }
        await expect(panel.getByRole("listitem")).toHaveText(project.stack);
      }
      await expect(work.getByRole("link", { name: /GitHub/ })).toHaveAttribute(
        "href",
        contact.links[1].href,
      );
    },
  );

  test("lists projects in an accordion on phones", { tag: "@mobile" }, async ({ page, visit }) => {
    await visit("/");
    const work = page.locator("#work");
    const triggers = work.getByRole("button");

    await expect(work.locator("article[data-h-panel]").first()).toBeHidden();
    await expect(triggers).toHaveCount(projects.length);
    for (const [index, project] of projects.entries()) {
      await expect(triggers.nth(index)).toContainText(project.title);
      await expect(triggers.nth(index)).toContainText(project.category);
      await expect(triggers.nth(index)).toHaveAttribute(
        "aria-expanded",
        index === 0 ? "true" : "false",
      );
    }
  });

  test("makes each project card one link to its live site", async ({ page, visit, layout }) => {
    await visit("/");
    await expectOneLinkCard(page, layout);
  });

  test.describe("with motion off", () => {
    test.use({ contextOptions: { reducedMotion: "reduce" } });

    test("still makes each project card one link", async ({ page, visit, layout }) => {
      await visit("/");
      await expectOneLinkCard(page, layout);
    });
  });

  test("rings the whole project card on keyboard focus", async ({
    page,
    visit,
    layout,
    tabKey,
  }) => {
    await visit("/");
    const card = await getFirstLiveCard(page, layout);
    const link = card.getByRole("link");

    await link.focus();
    await page.keyboard.press(tabKey);
    await page.keyboard.press(`Shift+${tabKey}`);
    await expect(link).toBeFocused();
    await expect.poll(() => isArrowSwapped(link)).toBe(true);
    await expect.poll(() => getAreaGap(card)).toBeLessThan(1);

    const area = await getLinkArea(link);
    expect(area.own).toBe("none");
    expect(area.ring).toBe("solid");
    expect(area.ringWidth).toBeGreaterThanOrEqual(2);

    await page.keyboard.press(tabKey);
    await expect.poll(() => isArrowSwapped(link)).toBe(false);
  });

  test(
    "swaps the Visit live arrow when the cover is hovered",
    { tag: "@desktop" },
    async ({ page, visit, layout }) => {
      await visit("/");
      const card = await getFirstLiveCard(page, layout);
      const link = card.getByRole("link");

      await expect.poll(() => isArrowSwapped(link)).toBe(false);
      await expect(link).toHaveCSS("transform", "none");
      const cover = await card.locator(":scope > [aria-hidden='true']").boundingBox();
      if (!cover) throw new Error("the live card has no visible cover");
      await page.mouse.move(cover.x + cover.width / 2, cover.y + cover.height / 2);
      await expect.poll(() => isArrowSwapped(link)).toBe(true);
    },
  );

  test.describe("a project without a live site", () => {
    test.use({ contextOptions: { reducedMotion: "reduce" } });

    test(
      "has no link but still lifts its cover on hover",
      { tag: "@desktop" },
      async ({ page, visit }) => {
        await visit("/");
        const card = page.locator("#work article[data-h-panel]").nth(PRIVATE_INDEX);
        const cover = card.locator(":scope > [aria-hidden='true']");
        const frame = cover.locator(":scope > div").last();
        const lift = () => frame.evaluate((element) => getComputedStyle(element).translate);

        await expect(card.getByRole("heading", { level: 3 })).toHaveText(PRIVATE.title);
        await expect(card.getByRole("link")).toHaveCount(0);
        await expect(card).toContainText(PRIVATE.category);
        await expect(cover).toContainText("In production");
        await expect(card).not.toContainText(/in-house/i);
        expect(await lift()).toBe("none");
        await hoverWhenSettled(cover);
        await expect.poll(lift).not.toBe("none");
      },
    );

    test("has no link in its accordion panel", { tag: "@mobile" }, async ({ page, visit }) => {
      await visit("/");
      const panel = await openProjectRow(page, PRIVATE_INDEX);

      await expect(panel).toHaveCount(1);
      await expect(page.locator("#work").getByRole("button").nth(PRIVATE_INDEX)).toContainText(
        PRIVATE.category,
      );
      await expect(panel.getByRole("link")).toHaveCount(0);
    });
  });

  test("swaps the GitHub arrow on keyboard focus", async ({ page, visit, tabKey }) => {
    await visit("/");
    const github = page.locator("#work").getByRole("link", { name: /^GitHub/ });

    await github.focus();
    await page.keyboard.press(`Shift+${tabKey}`);
    await expect.poll(() => isArrowSwapped(github)).toBe(false);
    await page.keyboard.press(tabKey);
    await expect(github).toBeFocused();
    await expect.poll(() => isArrowSwapped(github)).toBe(true);
  });

  for (const { title, name } of [
    { title: "Visit live", name: /^Visit .+ live \(opens in a new tab\)$/ },
    { title: "GitHub", name: /^GitHub .+ \(opens in a new tab\)$/ },
  ]) {
    test(`swaps the ${title} arrow on hover`, { tag: "@desktop" }, async ({ page, visit }) => {
      await visit("/");
      const link = page.locator("#work").getByRole("link", { name }).first();

      await hoverWhenSettled(link);
      await expect.poll(() => isArrowSwapped(link)).toBe(true);
    });
  }

  test("points outside links up-right and in-page links right", async ({ page, visit, layout }) => {
    await visit("/");
    const visitLive = (await getFirstLiveCard(page, layout)).getByRole("link");
    const github = page.locator("#work").getByRole("link", { name: /^GitHub/ });
    const talk = page.locator("#experience").getByRole("link", { name: "Let’s talk" });

    for (const link of [visitLive, github]) {
      await expect(link).toHaveAttribute("target", "_blank");
      expect(await getArrowDirection(link)).toBe("up-right");
    }
    await expect(talk).not.toHaveAttribute("target");
    expect(await getArrowDirection(talk)).toBe("right");
  });

  test(
    "shows a minus on the open project and a plus on the rest",
    { tag: "@mobile" },
    async ({ page, visit }) => {
      await visit("/");
      const triggers = page.locator("#work").getByRole("button");
      const barHeight = (index: number) =>
        triggers
          .nth(index)
          .locator("[data-toggle-bar]")
          .evaluate((bar) => bar.getBoundingClientRect().height);

      await expect.poll(() => barHeight(0)).toBe(0);
      await expect.poll(() => barHeight(1)).toBeGreaterThan(0);

      await triggers.nth(1).click();
      await expect.poll(() => barHeight(1)).toBe(0);
      await expect.poll(() => barHeight(0)).toBeGreaterThan(0);
    },
  );

  test(
    "opens one project at a time by tap or keyboard",
    { tag: "@mobile" },
    async ({ page, visit }) => {
      const [first, second] = LIVE;
      if (!first || !second) throw new Error("the accordion test needs two live projects");
      await visit("/");
      const work = page.locator("#work");
      const triggers = work.getByRole("button");
      const firstLink = work.getByRole("link", {
        name: `Visit ${first.title} live (opens in a new tab)`,
      });
      const secondLink = work.getByRole("link", {
        name: `Visit ${second.title} live (opens in a new tab)`,
      });

      await expect(firstLink).toBeHidden();
      await triggers.nth(first.index).click();
      await expect(triggers.nth(first.index)).toHaveAttribute("aria-expanded", "true");
      await expect(firstLink).toBeVisible();
      await expect(firstLink).toHaveAttribute("href", first.url);
      await expect(secondLink).toBeHidden();

      await triggers.nth(second.index).click();
      await expect(triggers.nth(second.index)).toHaveAttribute("aria-expanded", "true");
      await expect(triggers.nth(first.index)).toHaveAttribute("aria-expanded", "false");
      await expect(secondLink).toBeVisible();
      await expect(secondLink).toHaveAttribute("href", second.url);
      await expect(firstLink).toBeHidden();
      await expect(work.getByText(second.blurb).filter({ visible: true })).toHaveCount(1);

      await triggers.nth(second.index).press("Enter");
      await expect(triggers.nth(second.index)).toHaveAttribute("aria-expanded", "false");
      await expect(secondLink).toBeHidden();

      await triggers.nth(first.index).press("Space");
      await expect(triggers.nth(first.index)).toHaveAttribute("aria-expanded", "true");
      await expect(firstLink).toBeVisible();
    },
  );
});

const PHONES = [
  { width: 320, height: 568 },
  { width: 360, height: 780 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 393, height: 852 },
  { width: 412, height: 915 },
  { width: 430, height: 932 },
] as const;

async function expectOneLinkCard(page: Page, layout: Layout) {
  const [first] = LIVE;
  if (!first) throw new Error("the card test needs a project with a live site");
  const card = await getFirstLiveCard(page, layout);

  await expect(card.getByRole("link")).toHaveCount(1);
  await expect(
    card.getByRole("link", { name: `Visit ${first.title} live (opens in a new tab)` }),
  ).toHaveAttribute("href", first.url);
  await card.getByRole("link").evaluate((link) => link.scrollIntoView({ block: "center" }));
  await expect.poll(() => getAreaGap(card)).toBeLessThan(1);
  for (const part of [":scope > [aria-hidden='true']", "ul"]) {
    await expect.poll(() => hitsCardLink(card, part), part).toBe(true);
  }
}

async function getFirstLiveCard(page: Page, layout: Layout): Promise<Locator> {
  const [first] = LIVE;
  if (!first) throw new Error("the card test needs a project with a live site");
  if (layout === "phone") return openProjectRow(page, first.index);
  const panel = page.locator("#work article[data-h-panel]").nth(first.index);

  await panel.evaluate((element) => {
    const track = element.parentElement;
    const section = track?.parentElement;
    if (!track || !section) throw new Error("the panel sits outside the work track");
    const shift = new DOMMatrix(getComputedStyle(track).transform).m41;
    const box = element.getBoundingClientRect();
    const left = box.left - shift;
    if (left + box.width <= window.innerWidth) {
      element.scrollIntoView({ block: "center" });
      return;
    }
    const start = (section.parentElement ?? section).getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, Math.round(start + left - (window.innerWidth - box.width) / 2));
  });
  await expect(panel).toBeInViewport({ ratio: 0.9 });
  return panel;
}

async function openProjectRow(page: Page, index: number): Promise<Locator> {
  const project = projects[index];
  if (!project) throw new Error(`there is no project at ${index}`);
  const trigger = page.locator("#work").getByRole("button").nth(index);

  if ((await trigger.getAttribute("aria-expanded")) !== "true") await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  return page
    .locator("#work [data-project-card]")
    .filter({ visible: true, hasText: project.blurb });
}

/** Hit-tests the middle of the part's on-screen slice below the header. */
async function hitsCardLink(card: Locator, part: string) {
  return card.evaluate((element, selector) => {
    const target = element.querySelector(selector);
    const link = element.querySelector("a");
    if (!target || !link) return false;
    const box = target.getBoundingClientRect();
    const top = Math.max(
      box.top,
      document.querySelector("header")?.getBoundingClientRect().bottom ?? 0,
    );
    const bottom = Math.min(box.bottom, window.innerHeight);
    if (bottom <= top) return false;
    const hit = document.elementFromPoint(box.left + box.width / 2, (top + bottom) / 2);
    return hit?.closest("a") === link;
  }, part);
}

async function getLinkArea(link: Locator) {
  return link.evaluate((element) => {
    const area = getComputedStyle(element, "::after");
    return {
      own: getComputedStyle(element).outlineStyle,
      ring: area.outlineStyle,
      ringWidth: Number.parseFloat(area.outlineWidth),
      width: Number.parseFloat(area.width),
      height: Number.parseFloat(area.height),
    };
  });
}

async function getAreaGap(card: Locator) {
  const area = await getLinkArea(card.getByRole("link"));
  const box = await card.boundingBox();
  return Math.max(
    Math.abs(area.width - (box?.width ?? 0)),
    Math.abs(area.height - (box?.height ?? 0)),
  );
}

async function getStrandedChips(page: Page) {
  return page.locator("#approach [data-manifesto]").evaluate((manifesto) =>
    [...manifesto.querySelectorAll("[data-chip]")].flatMap((chip) => {
      const word = chip.previousElementSibling;
      if (!word) return ["missing keyword"];
      const chipBox = chip.getBoundingClientRect();
      const wordBox = word.getBoundingClientRect();
      const offset = Math.abs(
        chipBox.top + chipBox.height / 2 - (wordBox.top + wordBox.height / 2),
      );
      return offset < wordBox.height / 2 ? [] : [word.textContent ?? ""];
    }),
  );
}

async function getFirstFullyLitView(page: Page) {
  return page.locator("#approach [data-manifesto]").evaluate(async (manifesto) => {
    const words = [...manifesto.querySelectorAll("[data-word]")];
    const chips = [...manifesto.querySelectorAll("[data-chip]")];
    const isLit = () =>
      words.every((word) => Number(getComputedStyle(word).opacity) > 0.99) &&
      chips.every((chip) => new DOMMatrix(getComputedStyle(chip).transform).a > 0.99);
    const progress = () =>
      [...words, ...chips]
        .map((piece) => getComputedStyle(piece).opacity + getComputedStyle(piece).transform)
        .join();
    const settleAt = async (y: number) => {
      window.scrollTo(0, y);
      let last = "";
      for (let still = 0, frame = 0; still < 3 && frame < 60; frame += 1) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        const now = `${window.scrollY}|${progress()}`;
        still = now === last ? still + 1 : 0;
        last = now;
      }
      return isLit();
    };
    let unlit = manifesto.getBoundingClientRect().top + window.scrollY - window.innerHeight;
    let lit = unlit + window.innerHeight * 4;
    if (!(await settleAt(lit))) return null;
    while (lit - unlit > 1) {
      const middle = Math.floor((unlit + lit) / 2);
      if (await settleAt(middle)) lit = middle;
      else unlit = middle;
    }
    await settleAt(lit);
    const box = (words[0]?.closest("p") ?? manifesto).getBoundingClientRect();
    const header = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    return { top: box.top - header, bottom: window.innerHeight - box.bottom };
  });
}

async function expectLitWhileInView(page: Page) {
  const view = await getFirstFullyLitView(page);
  expect(view, "the manifesto never lights up fully").not.toBeNull();
  expect(view?.top, "top of the manifesto is under the header").toBeGreaterThanOrEqual(0);
  expect(view?.bottom, "bottom of the manifesto is below the screen").toBeGreaterThanOrEqual(0);
}

test.describe("approach manifesto", () => {
  test("keeps every icon pill on the same line as its keyword", async ({ page, visit }) => {
    await visit("/");
    expect(await getStrandedChips(page)).toEqual([]);
  });

  test("lights up fully while the whole paragraph is on screen", async ({ page, visit }) => {
    await visit("/");
    await expectLitWhileInView(page);
  });

  for (const size of PHONES) {
    test.describe(`at ${size.width}×${size.height}`, { tag: "@desktop" }, () => {
      test.use({ viewport: size });

      test("keeps every icon pill on the same line as its keyword", async ({ page, visit }) => {
        await visit("/");
        expect(await getStrandedChips(page)).toEqual([]);
      });

      test("lights up fully while the whole paragraph is on screen", async ({ page, visit }) => {
        await visit("/");
        await expectLitWhileInView(page);
      });
    });
  }
});

test.describe("experience and skills", () => {
  test("lists every role and an invitation that leads to contact", async ({ page, visit }) => {
    await visit("/");
    const section = page.locator("#experience");
    const roles = section.locator("li[data-xp-role]");

    await expect(roles).toHaveCount(experience.length + 1);
    for (const [index, role] of experience.entries()) {
      await expect(roles.nth(index).getByRole("heading")).toHaveText(role.title);
    }

    await clickWhenSettled(section.getByRole("link", { name: "Let’s talk" }));
    await expectScrolledTo(page, "#contact");
    await expect(page).toHaveURL(/\/#contact$/);
  });

  test("swaps the Let’s talk arrow on keyboard focus", async ({ page, visit, tabKey }) => {
    await visit("/");
    const talk = page.locator("#experience").getByRole("link", { name: "Let’s talk" });

    await talk.focus();
    await page.keyboard.press(`Shift+${tabKey}`);
    await expect.poll(() => isArrowSwapped(talk)).toBe(false);
    await page.keyboard.press(tabKey);
    await expect(talk).toBeFocused();
    await expect.poll(() => isArrowSwapped(talk)).toBe(true);
  });

  test("groups every skill under its discipline", async ({ page, visit }) => {
    await visit("/");
    const section = page.locator("#skills");

    for (const group of skillGroups) {
      await expect(
        section.getByRole("heading", { level: 3, name: group.name, exact: true }),
      ).toBeVisible();
    }
  });
});

test.describe("contact", () => {
  test("invites the visitor to make something", async ({ page, visit }) => {
    await visit("/");
    const heading = page.locator("#contact").getByRole("heading", { level: 2 });

    await heading.scrollIntoViewIfNeeded();
    await expect(heading).toHaveText(/Let’s make\s*something/);
    await expect(heading).toBeVisible();
  });

  test("offers the email address as a mail link", async ({ page, visit }) => {
    await visit("/");
    const link = page.locator("#contact").getByRole("link", { name: contact.email });

    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", `mailto:${contact.email}`);
  });

  for (const { utc, time, period } of MOMENTS) {
    test(`shows ${time} as ${period.toLowerCase()} in ${CITY}`, async ({ page, visit }) => {
      await page.clock.setFixedTime(new Date(utc));
      await visit("/");
      const section = page.locator("#contact");

      await expect(section.locator("time .sr-only")).toHaveText(time);
      await expect(section.locator("time")).toBeVisible();
      await expect(section.locator("[data-clock-strip]")).toHaveCount(6);
      for (const label of PERIODS) {
        const text = section.getByText(`${label} in ${CITY}`, { exact: true });
        if (label === period) await expect(text).toBeVisible();
        else await expect(text).toBeHidden();
      }
    });
  }

  test("keeps ticking once a second", async ({ page, visit }) => {
    await page.clock.setFixedTime(new Date("2026-01-15T04:00:00Z"));
    await visit("/");
    const clock = page.locator("#contact time .sr-only");

    await expect(clock).toHaveText("09:30:00");
    await page.clock.setFixedTime(new Date("2026-01-15T04:00:07Z"));
    await expect(clock).toHaveText("09:30:07");
    await expect(page.locator("#contact [data-clock-strip]").last()).toHaveAttribute(
      "data-value",
      "7",
    );
  });

  test.describe("for a visitor in another time zone", () => {
    test.use({ timezoneId: "America/Los_Angeles", locale: "en-US" });

    test("still shows the time in the site's own zone", async ({ page, visit }) => {
      await page.clock.setFixedTime(new Date("2026-07-01T15:45:30Z"));
      await visit("/");

      await expect(page.locator("#contact time .sr-only")).toHaveText("21:15:30");
      await expect(
        page.locator("#contact").getByText(`Night in ${CITY}`, { exact: true }),
      ).toBeVisible();
    });
  });
});

test.describe("footer", () => {
  test("shows the current year in the copyright line", async ({ page, visit }) => {
    await page.clock.setFixedTime(new Date("2031-06-01T12:00:00Z"));
    await visit("/privacy");

    await expect(page.getByRole("contentinfo")).toContainText(`© 2031 ${site.fullName}`);
  });

  test("reveals its links at the end of the page", async ({ page, visit }) => {
    await visit("/");
    await scrollToEnd(page);
    const footer = page.getByRole("contentinfo");

    for (const link of contact.links) {
      await expect(
        footer.getByRole("link", { name: `${link.label} (opens in a new tab)` }),
      ).toBeVisible();
    }
    await expect(footer.getByRole("link", { name: "Back to top" })).toBeVisible();
    await expect(footer.getByRole("link", { name: "Privacy policy" })).toBeVisible();
    await expect(footer).toContainText(`© ${new Date().getFullYear()} ${site.fullName}`);
  });

  test.describe("wordmark distortion", () => {
    test.describe("with a mouse", { tag: "@desktop" }, () => {
      test("a sweep smears the wordmark, then settles back to text and frees the canvas", async ({
        page,
        visit,
      }) => {
        await visit("/privacy");
        const wordmark = await settleWordmark(page);

        const watching = watchDistortion(wordmark, 600);
        await sweep(page, wordmark);
        const { seen, ink } = await watching;

        expect(seen).toBe(true);
        expect(ink).toBeGreaterThan(0.02);
        await expect(wordmark).not.toHaveAttribute("data-distorting");
        await expect(wordmark.locator("canvas")).toBeHidden();
        await expect(wordmark.locator("[data-footer-glyph]").first()).toBeVisible();
        expect(
          await wordmark
            .locator("canvas")
            .evaluate((canvas: HTMLCanvasElement) => canvas.width * canvas.height),
        ).toBe(0);
      });

      test.describe("with reduced motion", () => {
        test.use({ contextOptions: { reducedMotion: "reduce" } });

        test("the wordmark stays plain text", async ({ page, visit }) => {
          await visit("/privacy");
          const wordmark = await settleWordmark(page);

          const watching = watchDistortion(wordmark, 60);
          await sweep(page, wordmark);

          expect((await watching).seen).toBe(false);
          await expect(wordmark.locator("canvas")).toBeHidden();
        });
      });
    });

    test("a tap leaves the wordmark as plain text", { tag: "@mobile" }, async ({ page, visit }) => {
      await visit("/privacy");
      const wordmark = await settleWordmark(page);

      const watching = watchDistortion(wordmark, 60);
      await wordmark.tap();

      expect((await watching).seen).toBe(false);
      await expect(wordmark.locator("canvas")).toBeHidden();
    });
  });
});

/** Scrolls to the footer and waits for its wordmark to finish rising. Firefox can stop a fraction
 * of a pixel short of the end, leaving the scrubbed intro a hair under done. */
async function settleWordmark(page: Page): Promise<Locator> {
  await scrollToEnd(page);
  const wordmark = page.locator("[data-footer-wordmark]");
  await expect
    .poll(() =>
      wordmark.evaluate((element) =>
        [...element.querySelectorAll("[data-footer-glyph], [data-footer-dot]")].every((glyph) => {
          const transform = getComputedStyle(glyph).transform;
          if (transform === "none") return true;
          const { a, d, e, f } = new DOMMatrix(transform);
          return Math.abs(a - 1) < 0.01 && Math.abs(d - 1) < 0.01 && Math.hypot(e, f) < 0.5;
        }),
      ),
    )
    .toBe(true);
  return wordmark;
}

async function sweep(page: Page, wordmark: Locator): Promise<void> {
  const box = await wordmark.boundingBox();
  if (!box) throw new Error("the footer wordmark has no box");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.1, y);
  await page.mouse.move(box.x + box.width * 0.9, y, { steps: 12 });
}

/** Whether the wordmark swaps to its canvas within `frames` frames, and the share of the canvas
 * inked on the first frame it does. Start it before the pointer moves. */
async function watchDistortion(
  wordmark: Locator,
  frames: number,
): Promise<{ seen: boolean; ink: number }> {
  return wordmark.evaluate(
    (element, limit) =>
      new Promise<{ seen: boolean; ink: number }>((resolve) => {
        let frame = 0;
        const check = () => {
          const canvas = element.querySelector("canvas");
          if (canvas && element.hasAttribute("data-distorting")) {
            const pixels = canvas
              .getContext("2d")
              ?.getImageData(0, 0, canvas.width, canvas.height).data;
            let inked = 0;
            for (let i = 3; i < (pixels?.length ?? 0); i += 4) {
              if ((pixels?.[i] ?? 0) > 128) inked += 1;
            }
            resolve({ seen: true, ink: inked / (canvas.width * canvas.height) });
            return;
          }
          frame += 1;
          if (frame >= limit) resolve({ seen: false, ink: 0 });
          else requestAnimationFrame(check);
        };
        check();
      }),
    frames,
  );
}
