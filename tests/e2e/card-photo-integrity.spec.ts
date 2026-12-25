import { expect, test } from "@playwright/test";
import photos from "../../src/data/public-card-photos.json";

for (const [id, axis] of [["gdc-31084", "horizontal"], ["gdc-31076", "vertical"]]) {
  test("shows each side of a " + axis + " scan in full", async ({ page }) => {
    const card = photos.records.find((record) => record.id === id)!;
    // The layout check is independent of availability of the upstream CDN.
    await page.route(card.imageUrl, (route) => route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="' + card.width + '" height="' + card.height + '"/>',
    }));
    await page.goto("/cards/photo-" + id, { waitUntil: "domcontentloaded" });
    const target = page.locator('[data-card-id="photo-' + id + '"] [data-spread="' + axis + '"] img').first();
    const flip = page.getByRole("button", { name: /^(卡片背面|Card back)$/i });
    await expect(flip).toBeEnabled();
    for (const back of [false, true]) {
      if (back) await flip.click();
      await expect(target).toBeVisible();
      const box = await target.evaluate((img: HTMLImageElement) => {
        const frame = img.parentElement!.getBoundingClientRect();
        const original = img.getBoundingClientRect();
        return {
          width: original.width / frame.width, height: original.height / frame.height,
          left: (frame.left - original.left) / frame.width, top: (frame.top - original.top) / frame.height,
          ratio: original.width / original.height,
        };
      });
      expect(box.width).toBeCloseTo(axis === "horizontal" ? 2 : 1);
      expect(box.height).toBeCloseTo(axis === "vertical" ? 2 : 1);
      expect(box.left).toBeCloseTo(back && axis === "horizontal" ? 1 : 0);
      expect(box.top).toBeCloseTo(back && axis === "vertical" ? 1 : 0);
      expect(box.ratio).toBeCloseTo(card.width / card.height);
    }
  });
}

test("homepage card photos stay inside their full portrait frames", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "下一张卡" })).toBeEnabled();
  const cards = page.locator('[data-card-photo="true"]');
  await expect(cards.first()).toBeVisible();
  const measurements = await cards.evaluateAll((elements) => elements.map((card) => {
    const photo = card.querySelector("img")!;
    const frame = photo.parentElement!;
    return {
      objectFit: getComputedStyle(photo).objectFit,
      photoHeight: photo.clientHeight,
      frameHeight: frame.clientHeight,
      cardHeight: card.clientHeight,
      frameWidth: frame.clientWidth,
      hasMeta: card.children.length > 1,
    };
  }));
  for (const measurement of measurements) {
    expect(measurement.objectFit).toBe("contain");
    expect(measurement.photoHeight).toBeLessThanOrEqual(measurement.frameHeight + 1);
    expect(measurement.frameHeight).toBeLessThanOrEqual(measurement.cardHeight + 1);
    expect(measurement.frameHeight / measurement.frameWidth).toBeGreaterThan(1.3);
    expect(measurement.hasMeta).toBe(false);
  }
});

test("a failed card photo becomes an explicit unavailable state", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "下一张卡" })).toBeEnabled();
  const card = page.locator('[data-card-photo="true"]').first();
  await expect(card).toBeVisible();
  const id = await card.getAttribute("data-card-id");
  const photoUrl = await card.locator("img").evaluate((img: HTMLImageElement) => img.src);
  await page.route(photoUrl, (route) => route.abort());
  await page.reload({ waitUntil: "domcontentloaded" });
  const failedCard = page.locator(`[data-card-id="${id}"]`).first();
  await failedCard.scrollIntoViewIfNeeded();
  await expect(failedCard).toHaveAttribute("data-card-photo", "false");
  await expect(failedCard).toContainText(/实物卡图待补充|Card photo unavailable/);
  await expect(failedCard.locator("img")).toHaveCount(0);
});
