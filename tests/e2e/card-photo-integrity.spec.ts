import { expect, test } from "@playwright/test";
import photos from "../../src/data/public-card-photos.json";

test("market flips an individual scan in place, keeps its edges visible and recovers a failed reverse", async ({ page }) => {
  const card = photos.records.find((r) => r.sourceId === "cehu-13829")!;
  // Fail before the browser can keep a successful reverse in its image cache.
  let rejectBack = true;
  let backsRequested = 0;
  for (const url of [card.imageUrl, card.backImageUrl!]) {
    await page.route(url, (route) => {
      if (url === card.backImageUrl) {
        backsRequested++;
        if (rejectBack) return route.abort();
      }
      return route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="768"/>',
      });
    });
  }
  await page.goto("/market?q=Justin+Edwards", { waitUntil: "domcontentloaded" });
  const article = page.locator('article:has([data-card-id="photo-cehu-13829"])');
  const button = article.getByRole("button", { name: /翻面|Flip card/i });
  await expect(button).toBeEnabled();
  await article.scrollIntoViewIfNeeded();
  const url = page.url();
  const img = article.locator("img");
  await expect(img).toHaveAttribute("src", card.imageUrl);
  const margins = await img.evaluate((el) => {
    const full = el.getBoundingClientRect();
    const clip = el.parentElement!.getBoundingClientRect();
    return [(clip.left - full.left) * 1024 / full.width, (full.right - clip.right) * 1024 / full.width, full.height / clip.height];
  });
  expect(margins[0]).toBeCloseTo(224, 0);
  expect(margins[1]).toBeCloseTo(224, 0);
  expect(margins[2]).toBeCloseTo(1);
  expect(backsRequested).toBe(0);
  await button.focus();
  await button.press("Enter");
  await expect(button).toBeFocused();
  await expect(article.getByRole("status")).toContainText(/背面暂时无法加载|Back unavailable/);
  await expect(img).toHaveAttribute("src", card.imageUrl);
  await expect(button).toHaveAttribute("aria-pressed", "false");
  rejectBack = false;
  await button.press("Enter");
  await expect(article.getByRole("status")).toHaveCount(0);
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(img).toHaveAttribute("src", card.backImageUrl!);
  await expect.poll(() => img.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBe(1024);
  await expect(article.locator("[data-spread]")).toHaveCount(0);
  await expect(article.locator('a[data-analytics-label]')).toHaveAttribute("href", "/cards/photo-cehu-13829");
  await button.click();
  await expect(img).toHaveAttribute("src", card.imageUrl);
  expect(page.url()).toBe(url);
  expect(await article.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

test("market only offers flips for published backs, including paired spreads", async ({ page }) => {
  await page.goto("/market", { waitUntil: "domcontentloaded" });
  const gallery = page.getByTestId("market-gallery");
  await expect(page.locator("#market-search")).toHaveAttribute("aria-busy", "false");
  const exposed = await gallery.locator('article:has(use[href="#market-flip"]) [data-card-id]').evaluateAll(
    (cards) => cards.map((card) => card.getAttribute("data-card-id")).sort(),
  );
  expect(exposed).toEqual(photos.records.filter((c) => c.backImageUrl).map((c) => "photo-" + c.id).sort());
  await page.getByRole("button", { name: /有背面图|Back photo/i }).click();
  await expect(gallery.locator("article")).toHaveCount(exposed.length);
  await expect(gallery.locator('[data-card-side="back"]')).toHaveCount(0);
});

test("the photo reader fits all four rotations and resets when flipping or reopening", async ({ page }) => {
  const card = photos.records.find((r) => r.sourceId === "bac-diawara-c14")!;
  for (const [url, size] of [[card.imageUrl, [1005, 1399]], [card.backImageUrl!, [1000, 1393]]] as const) {
    await page.route(url, (route) => route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="' + size[0] + '" height="' + size[1] + '"/>',
    }));
  }
  await page.goto("/cards/photo-bac-diawara-c14", { waitUntil: "domcontentloaded" });
  const open = page.getByRole("button", { name: /放大卡图|Enlarge photo/i });
  const dialog = page.getByRole("dialog");
  const rotate = dialog.getByRole("button", { name: /顺时针旋转|Rotate clockwise/i });
  const frame = dialog.locator("[data-turns]");
  await open.click();
  await rotate.click();
  await expect(frame).toHaveAttribute("data-turns", "1");
  await dialog.getByRole("button", { name: /卡片背面|Card back/i }).click();
  await expect(frame.locator("img")).toHaveAttribute("src", card.backImageUrl!);
  for (const turn of [0, 1, 2, 3, 0]) {
    await expect(frame).toHaveAttribute("data-turns", String(turn));
    const result = await frame.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const image = el.querySelector("img")!.getBoundingClientRect();
      const dialog = el.closest("dialog")!;
      return {
        inside: image.left >= rect.left - 1 && image.right <= rect.right + 1 &&
          image.top >= rect.top - 1 && image.bottom <= rect.bottom + 1,
        ratio: image.width / image.height,
        overflow: dialog.scrollWidth > dialog.clientWidth + 1,
      };
    });
    expect(result.inside).toBe(true);
    expect(result.overflow).toBe(false);
    expect(result.ratio).toBeCloseTo(turn % 2 ? 1000 / 1393 : 1393 / 1000, 2);
    await rotate.click();
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await open.click();
  await expect(frame).toHaveAttribute("data-turns", "0");
});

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
