import { describe, expect, it } from "vitest";
import { getGalleryCards, getFeaturedCards } from "@/lib/featured-cards";
import { publicPhotoCards } from "@/lib/demo-data";
import { hasAuthenticPhoto } from "@/lib/market-browser";
import {
  firstSlot,
  frameCount,
  galleryWindow,
  project,
  stepAt,
} from "@/components/home/gallery/projection";

describe("gallery exhibition", () => {
  it("exhibits the entire photographed market, keeping featured cards at the entrance", () => {
    const rows = getGalleryCards();
    const expected = publicPhotoCards.filter(hasAuthenticPhoto);
    expect(getFeaturedCards()).toHaveLength(6);
    expect(rows.length).toBeGreaterThan(frameCount);
    expect(rows).toHaveLength(expected.length);
    expect(new Set(rows.map((r) => r.card.id))).toEqual(
      new Set(expected.map((c) => c.id)),
    );
    expect(rows.slice(0, 4).map((r) => r.player.name)).toEqual([
      "Victor Wembanyama",
      "Anthony Edwards",
      "LeBron James",
      "Stephen Curry",
    ]);
    for (const { card, player } of rows) {
      const original = expected.find((c) => c.id === card.id)!;
      expect(card.demo).toBe(false);
      expect(player.name).toBeTruthy();
      expect(card.image.imageVerified).toBe(true);
      expect(card.image.sourceUrl).toBe(original.photoEvidence?.sourceUrl);
      expect(card.image.frontUrl).toBe(original.image?.frontUrl);
      expect(card.image.cardId).toBe(card.id);
    }
    expect(JSON.stringify(rows).length / rows.length).toBeLessThan(950);
  });
  it("visits every catalogue ID in order on either wall without duplicates or gaps across the seam", () => {
    const count = getGalleryCards().length;
    for (const n of [count, count - 1, 10, 9, 3, 1]) {
      const visited = new Set<number>();
      for (let step = -n; step <= n; step++) {
        const frame = galleryWindow(step, n);
        const i = ((step % n) + n) % n;
        expect(stepAt(step)).toBe(step);
        expect(frame).toHaveLength(frameCount);
        const visible = frame.filter((x) => x >= 0);
        expect(new Set(visible).size).toBe(Math.min(n, frameCount));
        expect(frame[firstSlot(step)]).toBe(i);
        visited.add(i);
        if (n > frameCount) {
          const next = galleryWindow(step + 1, n);
          expect(next.filter((v, slot) => v !== frame[slot])).toHaveLength(2);
          expect(new Set(next.filter((v) => !frame.includes(v)))).toEqual(
            new Set([(i + frameCount) % n]),
          );
        }
      }
      expect(visited.size).toBe(n);
    }
  });
  it("brings every frame onto the camera axis, including on a narrow screen", () => {
    for (const [width, height] of [
      [1280, 760],
      [375, 680],
      [900, 1100],
      [1920, 665],
    ]) {
      for (let i = 0; i < 9; i++) {
        const pose = project(width, height, 0.19, i, 1).poses[i];
        expect(pose.opacity).toBe(1);
        expect(pose.depth).toBeGreaterThan(1);
        expect(
          Number(pose.transform.split("translate3d(")[1].split("px")[0]),
        ).toBeCloseTo(0);
        expect(
          Number(pose.transform.split("rotateY(")[1].split("rad")[0]),
        ).toBeCloseTo(0);
      }
    }
  });
  it("keeps valid wall contours while walking backwards, wrapping and turning", () => {
    for (const t of [-200, -2.9, 0, 0.98, 24.2]) {
      for (const i of [0, 1, 2, 6, 8]) {
        for (let k = 0; k <= 12; k++) {
          const view = project(1200, 700, t, i, k / 12);
          expect(view.ceiling + view.floor).not.toMatch(/Infinity|NaN/);
          expect(
            view.poses.every((p) => p.opacity >= 0 && p.opacity <= 1),
          ).toBe(true);
        }
      }
    }
  });
});
