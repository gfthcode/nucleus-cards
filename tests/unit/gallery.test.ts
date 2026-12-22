import { describe, expect, it } from "vitest";
import { getGalleryCards, getFeaturedCards } from "@/lib/featured-cards";
import { project } from "@/components/home/gallery/projection";

describe("gallery exhibition", () => {
  it("selects nine distinct source-backed pictures without changing the classic rotation", () => {
    const rows = getGalleryCards();
    expect(getFeaturedCards()).toHaveLength(6);
    expect(new Set(rows.map((r) => r.player.id)).size).toBe(9);
    expect(new Set(rows.map((r) => r.image.frontUrl)).size).toBe(9);
    for (const { card, image } of rows) {
      expect(card.demo).toBe(false);
      expect(image.imageVerified).toBe(true);
      expect(image.sourceUrl).toBe(card.photoEvidence?.sourceUrl);
      expect(image.cardId).toBe(card.id);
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
