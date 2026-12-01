"use client";

import { useRef, type ComponentPropsWithoutRef } from "react";

import { gsap, MOTION_QUERY, useGSAP } from "@/lib/gsap";

/** Rows in the displacement grid; columns follow the wordmark's width with square cells. */
const GRID_ROWS = 7;
/** How many cells either side of the pointer its movement pushes. */
const REACH = 2.2;
/** Share of the pointer's travel a cell under it picks up. */
const STRENGTH = 0.8;
/** How far a cell can shift, in cell sizes. */
const MAX_SHIFT = 1.4;
/** Share of a cell's shift it keeps each 60fps frame as the grid settles. */
const RELAX = 0.9;
/** Shift in device pixels below which a cell counts as settled. */
const SETTLED = 0.25;
/** Intro progress past which the wordmark is at rest and safe to rasterise. */
const READY = 0.99;

type FooterMotionProps = ComponentPropsWithoutRef<"footer">;

/**
 * Scrolling in draws the rule, raises the wordmark letter by letter, then drops the accent dot and
 * spins the back-to-top seal in. A pointer sweeping the wordmark smears it across a pixel grid.
 */
export function FooterMotion({ children, ...props }: FooterMotionProps) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const footer = ref.current;
      if (!footer) return;
      const mm = gsap.matchMedia();

      // Scrubbed across the footer's own scroll-in, which ends at the page bottom. The wordmark is
      // only fully on screen near the end, so the letters rise across most of the range.
      mm.add(MOTION_QUERY, () => {
        const intro = gsap
          .timeline({
            scrollTrigger: {
              trigger: footer,
              start: "top bottom",
              end: "bottom bottom",
              scrub: 0.8,
            },
          })
          .from("[data-footer-rule]", { scaleX: 0, ease: "none", duration: 0.6 }, 0)
          .from(
            "[data-footer-glyph]",
            { yPercent: 105, ease: "power2.out", duration: 0.7, stagger: 0.05 },
            0.1,
          )
          .from(
            "[data-footer-dot]",
            { scale: 0, transformOrigin: "50% 80%", ease: "back.out(3)", duration: 0.25 },
            1,
          )
          .from(
            "[data-footer-seal]",
            { scale: 0, rotate: -120, ease: "back.out(2)", duration: 0.25 },
            1,
          )
          .from(
            "[data-footer-meta]",
            { autoAlpha: 0, y: 16, ease: "power2.out", duration: 0.25 },
            1,
          );

        const wordmark = footer.querySelector<HTMLElement>("[data-footer-wordmark]");
        const canvas = footer.querySelector<HTMLCanvasElement>("[data-footer-distort]");
        if (!wordmark || !canvas) return;
        return distortWordmark(wordmark, canvas, () => intro.progress() >= READY);
      });

      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <footer ref={ref} {...props}>
      {children}
    </footer>
  );
}

/**
 * Pixel-grid distortion after the Codrops "Pixel Distortion Effect": the pointer's travel pushes
 * the grid cells around it, each cell redraws the wordmark from its shifted spot, and the shifts
 * relax back to zero. Only a mouse or pen drives it, and the real text shows whenever the grid is
 * at rest.
 */
function distortWordmark(
  wordmark: HTMLElement,
  canvas: HTMLCanvasElement,
  isReady: () => boolean,
): () => void {
  const context = canvas.getContext("2d");
  const source = document.createElement("canvas");
  const ink = source.getContext("2d");
  if (!context || !ink) return () => {};

  let cell = 1;
  let columns = 0;
  let shifts = new Float32Array(0);
  let last: { x: number; y: number } | undefined;
  let painted = false;
  let running = false;
  let shown = false;

  const paint = () => {
    const box = canvas.getBoundingClientRect();
    const scale = window.devicePixelRatio || 1;
    source.width = canvas.width = Math.round(box.width * scale);
    source.height = canvas.height = Math.round(box.height * scale);
    cell = Math.ceil(canvas.height / GRID_ROWS);
    columns = Math.ceil(canvas.width / cell);
    shifts = new Float32Array(columns * GRID_ROWS * 2);

    ink.setTransform(scale, 0, 0, scale, -box.left * scale, -box.top * scale);
    ink.textBaseline = "alphabetic";
    const glyphs = [
      ...wordmark.querySelectorAll<HTMLElement>("[data-footer-glyph], [data-footer-dot]"),
    ];
    const origins = glyphs.map((glyph) => {
      const text = glyph.textContent;
      const marker = document.createElement("span");
      marker.style.cssText = "display:inline-block;width:0;height:0";
      glyph.prepend(marker);
      return { glyph, text, marker };
    });
    for (const { glyph, text, marker } of origins) {
      const style = getComputedStyle(glyph);
      const { left, bottom } = marker.getBoundingClientRect();
      ink.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      ink.fillStyle = style.color;
      ink.fillText(
        style.textTransform === "uppercase" ? text.toLocaleUpperCase() : text,
        left,
        bottom,
      );
    }
    for (const { marker } of origins) marker.remove();
    painted = true;
  };

  const draw = () => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0);
    for (let row = 0; row < GRID_ROWS; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const index = (row * columns + column) * 2;
        const shiftX = Math.round(shifts[index] ?? 0);
        const shiftY = Math.round(shifts[index + 1] ?? 0);
        if (!shiftX && !shiftY) continue;
        const x = column * cell;
        const y = row * cell;
        context.clearRect(x, y, cell, cell);
        let sx = x - shiftX;
        let sy = y - shiftY;
        let dx = x;
        let dy = y;
        let width = cell;
        let height = cell;
        if (sx < 0) [dx, width, sx] = [dx - sx, width + sx, 0];
        if (sy < 0) [dy, height, sy] = [dy - sy, height + sy, 0];
        width = Math.min(width, source.width - sx);
        height = Math.min(height, source.height - sy);
        if (width > 0 && height > 0) {
          context.drawImage(source, sx, sy, width, height, dx, dy, width, height);
        }
      }
    }
  };

  const stop = () => {
    running = false;
    painted = false;
    shown = false;
    gsap.ticker.remove(tick);
    wordmark.removeAttribute("data-distorting");
    source.width = source.height = canvas.width = canvas.height = 0;
  };

  function tick() {
    if (!isReady()) return stop();
    const keep = RELAX ** gsap.ticker.deltaRatio();
    let moving = false;
    for (let i = 0; i < shifts.length; i += 1) {
      const shift = (shifts[i] ?? 0) * keep;
      shifts[i] = Math.abs(shift) < SETTLED ? 0 : shift;
      if (shifts[i]) moving = true;
    }
    if (!moving) return stop();
    draw();
    if (!shown) {
      shown = true;
      wordmark.setAttribute("data-distorting", "");
    }
  }

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    if (!isReady()) {
      last = undefined;
      return;
    }
    if (!painted) paint();
    const box = canvas.getBoundingClientRect();
    const scale = canvas.width / box.width;
    const x = (event.clientX - box.left) * scale;
    const y = (event.clientY - box.top) * scale;
    const previous = last;
    last = { x, y };
    if (!previous) return;

    const dx = (x - previous.x) * STRENGTH;
    const dy = (y - previous.y) * STRENGTH;
    const limit = MAX_SHIFT * cell;
    const column = x / cell;
    const row = y / cell;
    for (
      let r = Math.max(0, Math.floor(row - REACH));
      r < Math.min(GRID_ROWS, row + REACH);
      r += 1
    ) {
      for (
        let c = Math.max(0, Math.floor(column - REACH));
        c < Math.min(columns, column + REACH);
        c += 1
      ) {
        const distance = Math.hypot(c + 0.5 - column, r + 0.5 - row);
        if (distance >= REACH) continue;
        const power = 1 - distance / REACH;
        const index = (r * columns + c) * 2;
        shifts[index] = gsap.utils.clamp(-limit, limit, (shifts[index] ?? 0) + dx * power);
        shifts[index + 1] = gsap.utils.clamp(-limit, limit, (shifts[index + 1] ?? 0) + dy * power);
      }
    }
    if (!running) {
      running = true;
      gsap.ticker.add(tick);
    }
  };
  const onLeave = () => {
    last = undefined;
  };

  wordmark.addEventListener("pointermove", onMove);
  wordmark.addEventListener("pointerleave", onLeave);
  return () => {
    wordmark.removeEventListener("pointermove", onMove);
    wordmark.removeEventListener("pointerleave", onLeave);
    stop();
  };
}
