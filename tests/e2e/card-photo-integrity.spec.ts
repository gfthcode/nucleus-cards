import { expect, test } from "@playwright/test";
import photos from "../../src/data/public-card-photos.json";

test("a delayed scan keeps the current market face, permits cancellation and cannot commit late", async ({ page }) => {
  const card = photos.records.find((r) => r.sourceId === "cehu-13829")!;
  const fixture = {
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="768"/>',
    headers: { "cache-control": "no-store" },
  };
  let unblock!: () => void;
  const waiting = new Promise<void>((resolve) => { unblock = resolve; });
  let requested = 0;
  await page.route(card.imageUrl, (route) => route.fulfill(fixture));
  await page.route(card.backImageUrl!, async (route) => {
    requested++;
    await waiting;
    await route.fulfill(fixture);
  });
  await page.goto("/market?q=Justin+Edwards", { waitUntil: "domcontentloaded" });
  const article = page.locator('article:has([data-card-id="photo-cehu-13829"])');
  const face = article.locator("[data-card-id]");
  const flip = article.getByRole("button", { name: /翻面|Flip card/i });
  await expect(flip).toBeEnabled();
  await article.scrollIntoViewIfNeeded();
  const front = face.locator('img:visible');
  await expect.poll(() => front.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1024);
  expect(requested).toBe(0);
  const url = page.url();
  const height = await article.evaluate((el) => el.getBoundingClientRect().height);
  await flip.press("Enter");
  await expect.poll(() => requested).toBe(1);
  await expect(face).toHaveAttribute("aria-busy", "true");
  await expect(face).toHaveAttribute("data-card-side", "front");
  await expect(front).toHaveAttribute("src", card.imageUrl);
  await expect(article.getByRole("status")).toContainText(/正在加载背面|Loading back/);
  expect(await article.evaluate((el) => el.getBoundingClientRect().height)).toBe(height);
  const cancel = article.getByRole("button", { name: /取消翻面|Cancel flip/ });
  await expect(cancel).toBeFocused();
  await cancel.press("Enter");
  await expect(face).not.toHaveAttribute("aria-busy", "true");
  await expect(article.getByRole("status")).toHaveCount(0);
  await expect(flip).toBeFocused();
  unblock();
  await page.evaluate(() => new Promise<void>((done) =>
    requestAnimationFrame(() => requestAnimationFrame(() => done())),
  ));
  await expect(face.locator("img")).toHaveAttribute("src", card.imageUrl);
  await flip.click();
  await expect(face).toHaveAttribute("data-card-side", "back");
  await expect(face.locator("img")).toHaveAttribute("src", card.backImageUrl!);
  expect(requested).toBeLessThanOrEqual(2);
  expect(page.url()).toBe(url);
});

test("an undecoded back times out in the reader, preserves the rotated front and can be retried", async ({ page }) => {
  const card = photos.records.find((r) => r.sourceId === "bac-diawara-c14")!;
  await page.clock.install();
  await page.addInitScript((back) => {
    const decode = HTMLImageElement.prototype.decode;
    let delay = true;
    HTMLImageElement.prototype.decode = function () {
      if (this.src === back && delay) {
        delay = false;
        this.dataset.waiting = "true";
        return new Promise<void>(() => {});
      }
      return decode.call(this);
    };
  }, card.backImageUrl);
  for (const url of [card.imageUrl, card.backImageUrl!]) {
    await page.route(url, (route) => route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1393"/>',
    }));
  }
  await page.goto("/cards/photo-bac-diawara-c14", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /放大卡图|Enlarge photo/i }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /顺时针旋转|Rotate clockwise/i }).click();
  const back = dialog.getByRole("button", { name: /卡片背面|Card back/i });
  await back.click();
  const view = dialog.locator("[data-turns]");
  await expect(view.locator("img[data-waiting]")).toHaveCount(1);
  await expect(view.locator("img:visible")).toHaveAttribute("src", card.imageUrl);
  await expect(view).toHaveAttribute("data-turns", "1");
  await expect(dialog.getByRole("button", { name: /取消加载|Cancel/ })).toBeVisible();
  await page.clock.fastForward(46_000);
  await expect(dialog.getByRole("status")).toContainText(/背面暂时无法加载|Back unavailable/);
  await expect(view.locator("img")).toHaveAttribute("src", card.imageUrl);
  await expect(view).toHaveAttribute("data-turns", "1");
  await back.click();
  await expect(view).toHaveAttribute("data-turns", "0");
  await expect(view.locator("img")).toHaveAttribute("src", card.backImageUrl!);
  await expect(dialog.getByRole("status")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-card-id="photo-bac-diawara-c14"]').first()).toHaveAttribute("data-card-side", "back");
});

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
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(article.getByRole("status")).toHaveCount(0);
  await expect(img).toHaveAttribute("src", card.backImageUrl!);
  await expect.poll(() => img.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBe(1024);
  await expect(article.locator("[data-spread]")).toHaveCount(0);
  await expect(article.locator('a[data-analytics-label]')).toHaveAttribute("href", "/cards/photo-cehu-13829");
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(img).toHaveAttribute("src", card.imageUrl);
  expect(page.url()).toBe(url);
  expect(await article.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

test("a failed front retries in place and the Bates reverse reads upright", async ({ page }) => {
  const card = photos.records.find((r) => r.sourceId === "mk-10256654303396")!;
  let online = false;
  for (const url of [card.imageUrl, card.backImageUrl!]) {
    await page.route(url, (route) => {
      if (!online) return route.abort();
      return route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="796" height="1094"/>',
      });
    });
  }
  await page.goto("/market?q=Tamar+Bates", { waitUntil: "domcontentloaded" });
  const article = page.locator('article:has([data-card-id="photo-mk-10256654303396"])');
  await article.scrollIntoViewIfNeeded();
  const retry = article.getByRole("button", { name: /重试加载卡图|Retry photo/i });
  await expect(retry).toBeVisible();
  await expect(article).toContainText(/卡图暂时无法加载|Photo failed to load/);
  const link = article.locator('a[href^="/cards/"]');
  const url = page.url();
  const height = await article.evaluate((el) => el.clientHeight);
  await retry.click();
  await expect(retry).toBeVisible();
  await expect(link).toBeFocused();
  online = true;
  await retry.press("Enter");
  await expect(link).toBeFocused();
  await expect(retry).toHaveCount(0);
  await expect(link.locator("img")).toHaveAttribute("src", card.imageUrl);
  await expect.poll(() => link.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(796);
  await article.getByRole("button", { name: /翻面|Flip card/i }).click();
  const back = link.locator('[data-card-side="back"] [data-spread="sideways"] img');
  await expect(back).toHaveAttribute("src", card.backImageUrl!);
  const orientation = await back.evaluate((img) => {
    const box = img.getBoundingClientRect();
    const frame = img.parentElement!.getBoundingClientRect();
    return {
      turn: new DOMMatrix(getComputedStyle(img).transform).b,
      ratio: box.width / box.height,
      inside: box.top >= frame.top - 1 && box.left >= frame.left - 1 &&
        box.bottom <= frame.bottom + 1 && box.right <= frame.right + 1,
    };
  });
  expect(orientation.turn).toBe(-1);
  expect(orientation.ratio).toBeCloseTo(1094 / 796);
  expect(orientation.inside).toBe(true);
  expect(await article.evaluate((el) => el.clientHeight)).toBe(height);
  expect(page.url()).toBe(url);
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
  await expect(frame.locator("[data-card-id]")).toHaveAttribute("data-card-side", "back");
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

for (const [id, axis, direction] of [
  ["gdc-31084", "horizontal", "left"],
  ["gdc-30379", "horizontal", "left"],
  ["gdc-11688", "horizontal", "right"],
  ["gdc-31103", "horizontal", null],
  ["gdc-31076", "vertical", null],
] as const) {
  test("shows both sides of " + id + " in full and upright", async ({ page }) => {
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
      await expect(flip).toHaveAttribute("aria-pressed", String(back));
      await expect(target).toBeVisible();
      const box = await target.evaluate((img: HTMLImageElement) => {
        const frame = img.parentElement!.getBoundingClientRect();
        const original = img.getBoundingClientRect();
        const bounds = img.closest("[data-spread]")!.getBoundingClientRect();
        const matrix = new DOMMatrix(getComputedStyle(img.parentElement!).transform);
        return {
          width: original.width / frame.width, height: original.height / frame.height,
          left: (frame.left - original.left) / frame.width, top: (frame.top - original.top) / frame.height,
          ratio: original.width / original.height,
          turn: matrix.b,
          inBounds: frame.left >= bounds.left - 1 && frame.right <= bounds.right + 1 &&
            frame.top >= bounds.top - 1 && frame.bottom <= bounds.bottom + 1,
        };
      });
      const turned = back && direction;
      expect(box.inBounds).toBe(true);
      expect(box.turn).toBe(!turned ? 0 : direction === "left" ? -1 : 1);
      expect(box.width).toBeCloseTo(!turned && axis === "horizontal" ? 2 : 1);
      expect(box.height).toBeCloseTo(turned || axis === "vertical" ? 2 : 1);
      expect(box.left).toBeCloseTo(back && !turned && axis === "horizontal" ? 1 : 0);
      expect(box.top).toBeCloseTo(back && (axis === "vertical" || direction === "right") ? 1 : 0);
      expect(box.ratio).toBeCloseTo(turned ? card.height / card.width : card.width / card.height);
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
