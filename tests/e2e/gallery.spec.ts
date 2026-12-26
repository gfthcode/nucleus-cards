import { expect, test } from "@playwright/test";
import catalogue from "../../src/data/public-card-photos.json";

const count = catalogue.records.length;

test("lets a visitor walk and use the guide while card photos are still arriving", async ({
  page,
}) => {
  let release!: () => void;
  const scans = new Promise<void>((resolve) => {
    release = resolve;
  });
  let held = 0;
  await page.route("https://**/*", async (route) => {
    if (route.request().resourceType() !== "image") return route.continue();
    held++;
    await scans;
    return route.fulfill({
      path: "public/icon.svg",
      contentType: "image/svg+xml",
    });
  });
  try {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect.poll(() => held).toBeGreaterThan(0);
    const slider = page.getByRole("slider", { name: "展廊位置" });
    await expect(slider).toHaveValue("1");
    await page.getByRole("button", { name: "向前漫游", exact: true }).click();
    await expect(slider).toHaveValue("2");
    await page.getByRole("link", { name: "翻卡细看" }).click();
    await expect(page.locator("#reading-table")).toBeInViewport();
    await expect(page.getByRole("button", { name: "翻到背面" })).toBeEnabled();
    await expect(
      page.locator(".top-actions button.theme-button"),
    ).toBeEnabled();
  } finally {
    release();
    await page.unrouteAll({ behavior: "wait" });
  }
});

test("approach a print, read its label, browse across and dismiss without moving the wall", async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, "Proximity requires a mouse");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const frame = page.locator('[data-painting="5"]');
  const adjacent = page.locator('[data-painting="6"]');
  const preview = page.locator("[data-peek]");
  await expect(frame).toBeEnabled({ timeout: 15000 });
  const start = (await frame.boundingBox())!;
  const next = (await adjacent.boundingBox())!;
  const y = start.y + start.height / 2;
  await page.mouse.move(start.x - 10, y);
  await expect(frame).toHaveAttribute("data-peek", "true");
  await expect(frame).toHaveAttribute("aria-pressed", "false");
  expect((await frame.boundingBox())!.width).toBeGreaterThan(start.width * 2);
  const label = frame.locator("[data-placard]");
  await expect(label).toBeVisible();
  for (const text of [
    "东契奇",
    "2024 Panini Prizm Black",
    "#5",
    "Orange Wave",
    "PSA 10",
  ])
    await expect(label).toContainText(text);
  await label.hover();
  await expect(frame).toHaveAttribute("data-peek", "true");
  await page.mouse.move(next.x + next.width / 2, y);
  await expect(adjacent).toHaveAttribute("data-peek", "true");
  await expect(preview).toHaveCount(1);
  await expect(adjacent.locator("[data-placard]")).toContainText("#184");
  await page.keyboard.press("Escape");
  await expect(preview).toHaveCount(0);
  await expect(page.getByRole("slider", { name: "展廊位置" })).toHaveValue("1");
  expect((await frame.boundingBox())!.width).toBeCloseTo(start.width, 1);
  await page.mouse.move(start.x + 5, y);
  await expect(frame).toHaveAttribute("data-peek", "true");
  await page.mouse.move(5, 90);
  await expect(preview).toHaveCount(0);
  await frame.focus();
  await page.keyboard.press("Tab");
  await expect(adjacent).toBeFocused();
  await expect(adjacent).toHaveAttribute("data-peek", "true");
  await page.keyboard.press("Enter");
  await expect(adjacent).toHaveAttribute("aria-pressed", "true");
  await expect(preview).toHaveCount(0);
});

test("the animated preview fits above the controls and remains clickable", async ({
  page,
  hasTouch,
}) => {
  test.skip(hasTouch, "Proximity requires a mouse");
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const frame = page.locator('[data-painting="2"]');
  await expect(frame).toBeEnabled({ timeout: 15000 });
  // The camera moves during the entrance. Use actual mouse coordinates to
  // avoid locator auto-scrolling a projected frame underneath the pointer.
  const start = (await frame.boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  const label = frame.locator("[data-placard]");
  await expect(label).toBeVisible();
  await frame.evaluate(async (el) => {
    await Promise.all(
      el.getAnimations().map((animation) => animation.finished),
    );
  });
  const box = (await label.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(label).toBeVisible();
  const controls = (await page
    .getByRole("group", { name: "展示方式" })
    .boundingBox())!;
  expect(box.x + box.width).toBeLessThan(1280);
  expect(box.y + box.height).toBeLessThan(controls.y);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(frame).toHaveAttribute("aria-pressed", "true");
  await expect(label).toBeHidden();
});

test("walk, focus, customize, compare and reopen a local collection", async ({
  page,
}) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.goto("/", { waitUntil: "domcontentloaded" });
  const gallery = page.getByRole("region", { name: "球星卡展廊" });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(button("向前漫游")).toBeEnabled({ timeout: 15000 });
  // Before JS positions the wall, don't preload every distant scan ahead of
  // the controls. Once active the full nine-frame window can load eagerly.
  const initial = await page.evaluate(
    (html) => {
      const root = new DOMParser().parseFromString(html, "text/html");
      return {
        frames: root.querySelectorAll("[data-painting]").length,
        scans: root.querySelectorAll("[data-painting] img").length,
      };
    },
    await response!.text(),
  );
  expect(initial).toEqual({ frames: 9, scans: 3 });
  const art = gallery.locator("[data-painting]");
  await expect(art).toHaveCount(9);
  await expect(
    art.locator('img[loading="eager"][decoding="sync"]'),
  ).toHaveCount(9);
  await expect(art.locator('img[fetchpriority="high"]')).toHaveCount(3);
  const card = art.nth(3);
  const position = () => card.evaluate((el) => el.getBoundingClientRect().left);
  const start = await position();
  await button("向前漫游").click();
  await expect.poll(position).toBeGreaterThan(start + 5);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(position).toBeCloseTo(start, 0);
  await card.click();
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() =>
      card.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return Math.abs(box.left + box.width / 2 - innerWidth / 2);
      }),
    )
    .toBeLessThan(2);
  await card.click();
  const studio = page.getByRole("dialog", { name: "展品详情" });
  await expect(studio).toBeVisible();
  await expect(studio.getByRole("link", { name: "卡片档案" })).toHaveAttribute(
    "href",
    /^\/cards\/photo-/,
  );
  await button("深靛").click();
  await button("雾蓝").click();
  await button("小幅").click();
  await button("显示").click();
  await expect(
    studio.locator('[data-size="0"] > [data-frame="2"][data-mat="1"]'),
  ).toBeVisible();
  await button("增加数量").click();
  await button("加入收藏袋").click();
  const bag = page.getByRole("dialog", { name: "我的收藏袋" });
  await expect(bag).toContainText("雾蓝 · 小幅 · 深靛 · 展签");
  await expect(bag.locator("output")).toHaveText("2");
  await page.keyboard.press("Escape");
  await expect(bag).not.toBeVisible();
  await page.keyboard.press("Escape");
  await expect(studio).not.toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card).toHaveAttribute("aria-pressed", "false");
  await button("列表").click();
  await expect(gallery).toHaveAttribute("data-grid", "true");
  const prints = gallery.locator("button:has([data-card-id])");
  await expect(prints).toHaveCount(count);
  await prints.first().click();
  await expect(gallery).toHaveAttribute("data-grid", "false");
  await expect(art.first()).toHaveAttribute("aria-pressed", "true");
  await art.first().click();
  await button("加入收藏袋").click();
  await expect(bag.getByRole("link", { name: "并排比卡" })).toHaveAttribute(
    "href",
    /^\/market\?compare=photo-[^,]+,photo-[^,]+#compare$/,
  );
  await page.reload({ waitUntil: "domcontentloaded" });
  await button("收藏袋 (3)").click();
  await bag.getByRole("button", { name: /移除 / }).first().click();
  await expect(bag.locator("article")).toHaveCount(1);
  await button("关闭收藏袋").click();
  await button("列表").click();
  await button("展廊").click();
  await expect(art).toHaveCount(9);
  await page.goto("/classic", { waitUntil: "domcontentloaded" });
  await expect(gallery).toHaveCount(0);
  await expect(page.getByRole("region", { name: "精选实物卡" })).toBeVisible();
});

test("walk beyond the original nine, wrap, search, and open the correct catalogue card", async ({
  page,
}) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const gallery = page.getByRole("region", { name: "球星卡展廊" });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const range = gallery.getByRole("slider", { name: "展廊位置" });
  await expect(range).toHaveAttribute("max", String(count));
  const ids = async () =>
    gallery
      .locator("[data-painting]")
      .evaluateAll((nodes) =>
        nodes
          .map((node) => Number(node.getAttribute("data-painting")))
          .sort((a, b) => a - b),
      );
  await expect.poll(ids).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  await button("向前漫游").click();
  await expect.poll(ids).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  await button("向后漫游").click();
  await expect(range).toHaveValue("1");
  await button("向后漫游").click();
  await expect(range).toHaveValue(String(count));
  await button("向前漫游").click();
  await expect(range).toHaveValue("1");
  // A drag preview must not request every intervening photo.
  const bounds = (await range.boundingBox())!;
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(bounds.x + 6, y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width - 6, y, { steps: 10 });
  await expect(range).toHaveValue(String(count));
  await expect.poll(ids).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  await page.mouse.up();
  await expect(
    gallery.locator('[data-painting="' + (count - 1) + '"]'),
  ).toHaveCount(1);
  await range.press("Home");
  await expect(range).toHaveValue("1");
  await range.press("End");
  await expect(range).toHaveValue(String(count));
  const last = gallery.locator(
    '[data-painting="' + (count - 1) + '"] [data-card-id]',
  );
  const id = await last.getAttribute("data-card-id");
  const record = catalogue.records.find(
    (row) => "photo-" + row.sourceId === id,
  )!;
  expect(record).toBeDefined();
  await button("列表").click();
  const prints = gallery.locator("[data-catalogue-index]");
  await expect(prints).toHaveCount(count);
  expect(
    await prints
      .locator("[data-card-id]")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-card-id")).sort(),
      ),
  ).toEqual(catalogue.records.map((r) => "photo-" + r.sourceId).sort());
  await expect(prints.locator('img[loading="eager"]')).toHaveCount(0);
  const search = gallery.getByRole("textbox", { name: "查找展品" });
  await search.fill("missing-gallery-item-0000");
  await expect(
    gallery.getByText("没有匹配的展品。", { exact: false }),
  ).toBeVisible();
  await search.fill("SGA");
  await expect(prints).toHaveCount(1);
  await expect(prints.first()).toContainText("亚历山大");
  await search.fill("#MS-GAR");
  await expect(prints.first()).toContainText("MS-GAR");
  await search.fill(
    record.playerName + " #" + record.cardNumber.replace(/^#+/, ""),
  );
  await expect(prints).toHaveCount(1);
  await prints.first().click();
  const focused = gallery.locator('[data-painting][aria-pressed="true"]');
  await expect(focused.locator("[data-card-id]")).toHaveAttribute(
    "data-card-id",
    id!,
  );
  await focused.click();
  const studio = page.getByRole("dialog", { name: "展品详情" });
  await expect(studio.getByRole("link", { name: "卡片档案" })).toHaveAttribute(
    "href",
    "/cards/" + id,
  );
  await button("加入收藏袋").click();
  await expect(
    page.getByRole("dialog", { name: "我的收藏袋" }).locator("[data-card-id]"),
  ).toHaveAttribute("data-card-id", id!);
  await page.reload({ waitUntil: "domcontentloaded" });
  await button("收藏袋 (1)").click();
  await expect(
    page.getByRole("dialog", { name: "我的收藏袋" }).locator("[data-card-id]"),
  ).toHaveAttribute("data-card-id", id!);
});

test("a gallery link opens a later group, and invalid positions keep the entrance", async ({
  page,
}) => {
  const middle = Math.ceil(count / 2);
  for (const [param, index] of [
    [String(middle), middle],
    ["-50", 1],
    [String(count + 1), 1],
  ] as const) {
    await page.goto("/?exhibit=" + param, { waitUntil: "domcontentloaded" });
    const range = page.getByRole("slider", { name: "展廊位置" });
    await expect(range).toBeEnabled({ timeout: 15000 });
    await expect(range).toHaveValue(String(index));
    await expect(
      page.locator('[data-painting="' + (index - 1) + '"]'),
    ).toHaveCount(1);
  }
});

test("the English market link stays clear of the controls on narrow screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "EN", exact: true }).click();
  const gallery = page.getByRole("region", { name: "Card exhibition" });
  const market = gallery.getByRole("link", { name: "Enter market" });
  await expect(market).toBeVisible();
  const bounds = await market.boundingBox();
  const other = await gallery
    .getByRole("group", { name: "Display mode" })
    .boundingBox();
  expect(bounds!.x + bounds!.width).toBeLessThan(other!.x);
});

test("dragging doesn't activate a print and the page still scrolls below the walk", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const frame = page.locator('[data-painting="4"]');
  await expect(frame).toBeEnabled({ timeout: 15000 });
  const start = await frame.boundingBox();
  const center = start!.x + start!.width / 2;
  await page.mouse.move(center, start!.y + 20);
  await page.mouse.down();
  await page.mouse.move(center - 106, start!.y + 21, { steps: 10 });
  await expect(page.locator("[data-peek]")).toHaveCount(0);
  await page.mouse.up();
  await expect(
    page.locator('[data-painting][aria-pressed="true"]'),
  ).toHaveCount(0);
  await expect
    .poll(async () => Math.abs((await frame.boundingBox())!.x - start!.x))
    .toBeGreaterThan(10);
  await page.mouse.move(120, 280);
  await page.mouse.wheel(0, 150);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  // The emulated phone sends wheel deltas in physical pixels, scaled by DPR.
  const dpr = await page.evaluate(() => devicePixelRatio);
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 305 * dpr);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
});

test("touch input can walk horizontally and scroll to the classic dashboard", async ({
  page,
  hasTouch,
}) => {
  test.skip(!hasTouch, "Only mobile profiles with touch");
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "向前漫游" })).toBeEnabled();
  const c = await page.context().newCDPSession(page);
  const swipe = async (dx: number, dy: number) => {
    await c.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: 255, y: 450 }],
    });
    for (let i = 1; i <= 8; i++)
      await c.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: 255 + (dx * i) / 8, y: 450 + (dy * i) / 8 }],
      });
    await c.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  };
  const card = page.locator('[data-painting="5"]');
  const start = await card.boundingBox();
  await swipe(-141, 0);
  await expect(page.locator("[data-peek]")).toHaveCount(0);
  await expect
    .poll(async () => Math.abs((await card.boundingBox())!.x - start!.x))
    .toBeGreaterThan(12);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await swipe(0, -245);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(60);
});
