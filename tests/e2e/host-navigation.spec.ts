import { expect, test } from "@playwright/test";

test("keeps navigation and comparison tappable when a host badge appears", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/market?q=SGA", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#market-search")).toHaveAttribute(
    "aria-busy",
    "false",
    { timeout: 15000 },
  );
  const nav = page.getByRole("navigation", { name: "手机导航" });
  const buttons = nav.locator("a, button");
  await expect(buttons).toHaveCount(5);
  const centerHits = () =>
    buttons.evaluateAll((items) =>
      items.map((item) => {
        const { left, top, width, height } = item.getBoundingClientRect();
        return item.contains(
          document.elementFromPoint(left + width / 2, top + height / 2),
        );
      }),
    );
  const baseline = await nav.boundingBox();
  expect(baseline?.height).toBeLessThan(70);
  await page
    .getByTestId("market-gallery")
    .getByRole("button", { name: /加入对比/ })
    .first()
    .click();
  const tray = page.getByRole("region", { name: "比卡栏" });
  await expect(tray).toBeVisible();

  // Simulate the late, external overlay without loading third-party scripts.
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    frame.id = "nl-badge-frame";
    frame.style.cssText =
      "position:fixed;bottom:0;right:0;width:202px;height:64px;border:0;z-index:2147483647";
    document.body.append(frame);
  });
  const badge = page.locator("#nl-badge-frame");
  for (const width of [320, 390, 559, 560, 760, 960]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(centerHits).toEqual(Array(5).fill(true));
    const panel = await tray.boundingBox();
    const first = await buttons.first().boundingBox();
    expect(panel!.y + panel!.height).toBeLessThanOrEqual(first!.y);
    expect(
      await badge.evaluate(
        (frame) =>
          document.elementFromPoint(innerWidth - 60, innerHeight - 25) ===
          frame,
      ),
    ).toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 360, height: 800 });
  const more = nav.getByRole("button", { name: "更多" });
  await more.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(more).toBeFocused();
  await badge.evaluate((frame) => frame.remove());
  await expect.poll(() => nav.boundingBox()).toEqual(baseline);
  await expect.poll(centerHits).toEqual(Array(5).fill(true));
});
