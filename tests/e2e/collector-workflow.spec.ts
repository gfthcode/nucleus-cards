import { test, expect, type Page } from "@playwright/test";

async function open(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response?.ok()).toBeTruthy();
  await expect(page.locator("main")).toHaveCount(1);
  await expect(page.locator("main")).toBeVisible();
  if (path.startsWith("/market")) {
    await expect(page.locator("#market-search")).toHaveAttribute(
      "aria-busy",
      "false",
    );
  } else {
    await page.waitForLoadState("load");
  }
}

test("keeps a comparison across filters and restores it from a shared URL", async ({
  page,
}) => {
  await open(page, "/market");
  const gallery = page.getByTestId("market-gallery");
  const rows = gallery.locator("article");
  const tray = page.getByRole("region", { name: "比卡栏" });
  await rows
    .first()
    .getByRole("button", { name: /加入对比/ })
    .click();
  await expect(tray).toContainText("1/3");
  await page.getByRole("searchbox", { name: "在目录中搜索" }).fill("SGA #184");
  await expect(rows).toHaveCount(1);
  await rows
    .first()
    .getByRole("button", { name: /加入对比/ })
    .click();
  await expect(tray).toContainText("2/3");
  await tray.getByRole("button", { name: "并排对比" }).click();
  const dialog = page.getByRole("dialog", { name: "球星卡对比" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('a[href^="/analysis?card="]')).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  const compare = new URL(page.url()).searchParams.get("compare")!;
  expect(new Set(compare.split(",")).size).toBe(2);
  await open(
    page,
    "/market?compare=" + encodeURIComponent(compare) + "#compare",
  );
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).not.toHaveURL(/#compare/);
});

test("local stars and named views survive reload without entering share links", async ({
  page,
}) => {
  await open(page, "/market?q=SGA");
  const rows = page.getByTestId("market-gallery").locator("article");
  await rows
    .first()
    .getByRole("button", { name: /添加本机星标/ })
    .click();
  await page.getByRole("button", { name: "保存筛选", exact: true }).click();
  await page.getByLabel("筛选名称", { exact: true }).fill("本机观察组");
  await page.getByRole("button", { name: "保存", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "本机观察组", exact: true }),
  ).toBeVisible();
  await open(page, "/market");
  const toggle = page.getByRole("button", { name: /本机星标 1/ });
  await toggle.click();
  await expect(rows).toHaveCount(1);
  await expect(
    rows.first().getByRole("button", { name: /取消本机星标/ }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/market$/);
  await toggle.click();
  await page.getByRole("button", { name: "本机观察组", exact: true }).click();
  await expect(
    page.getByRole("searchbox", { name: "在目录中搜索" }),
  ).toHaveValue("SGA");
  expect(new URL(page.url()).search).toBe("?q=SGA");
});

test("preserves card identity from gallery through photo zoom and research", async ({
  page,
}) => {
  await open(page, "/market?q=%23172");
  const link = page
    .getByTestId("market-gallery")
    .locator('a[href^="/cards/photo-"]')
    .first();
  const id = (await link.getAttribute("href"))!.split("/").at(-1)!;
  await link.click();
  await page.getByRole("button", { name: "放大卡图" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.locator('main a[href^="/analysis?card="]').first().click();
  await expect(
    page.getByRole("combobox", { name: "研究卡片", exact: true }),
  ).toHaveValue(id);
  await expect(page.locator("main")).toContainText("CourtMatch");
});

test("an unpriced holding keeps its cost private and waits for a comparable", async ({
  page,
}) => {
  await open(page, "/market?q=SGA");
  const link = page
    .getByTestId("market-gallery")
    .locator('a[href^="/cards/photo-"]')
    .first();
  const id = (await link.getAttribute("href"))!.split("/").at(-1)!;
  await link.click();
  await page.locator('main a[href^="/portfolio?card="]').first().click();
  const form = page.locator("#add-holding");
  await expect(form.locator("select").first()).toHaveValue(id);
  await form.getByLabel("买入价 CNY").fill("12345");
  await form.getByRole("button", { name: "添加持仓" }).click();
  const row = page.locator(".holding-row").filter({ hasText: "待核价" });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("***");
  await expect(row).not.toContainText("12,345");
  await page.getByRole("button", { name: "显示资产数字" }).click();
  await expect(row).toContainText("12,345");
  await expect(row).toContainText("待核价");
  await expect(row).not.toContainText(/[-−]¥12,345/);
  expect(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
  ).toBeTruthy();
});

test("searches the roster and keeps coverage gaps distinct from photos", async ({
  page,
}) => {
  await open(page, "/teams#players");
  const field = page.getByRole("searchbox", { name: "查找球员" });
  await field.fill("SGA");
  const results = page.locator("#players ul li");
  await expect(results).toHaveCount(1);
  await expect(results.locator('a[href^="/cards/photo-"]')).toBeVisible();
  await field.fill("");
  await page.getByLabel("卡图收录状态").selectOption("missing");
  await expect(results.first()).toContainText("待补图");
  await expect(results.locator('a[href^="/cards/"]')).toHaveCount(0);
  await open(page, "/market#coverage");
  await expect(page.locator("#coverage")).toHaveJSProperty("open", true);
  await page.locator('#coverage a[href="#missing"]').click();
  await expect(page.locator("#missing")).toHaveJSProperty("open", true);
});

test("keyboard global search updates an already open catalogue", async ({
  page,
}) => {
  await open(page, "/market?q=abcxyz");
  await expect(page.getByTestId("market-result-count")).toHaveText("0");
  const input = page.getByRole("search").getByRole("searchbox");
  await expect(async () => {
    await page.keyboard.press("Control+k");
    await expect(input).toBeFocused({ timeout: 500 });
  }).toPass({ timeout: 6000 });
  await input.fill("文班亚马 #172");
  await input.press("Enter");
  await expect(
    page.getByRole("searchbox", { name: "在目录中搜索" }),
  ).toHaveValue("文班亚马 #172");
  await expect(page.getByTestId("market-result-count")).toHaveText("1");
});
