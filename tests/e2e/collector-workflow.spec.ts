import { test, expect, type Page } from "@playwright/test";
import catalog from "../../src/data/public-card-photos.json";

test("retries the same reviewed card once if the CDN is temporarily unavailable", async ({
  page,
}) => {
  const id = "202609027C240427";
  const photo = catalog.records.find((record) => record.sourceId === id)!;
  let attempts = 0;
  await page.route(photo.imageUrl, async (route) => {
    attempts += 1;
    if (attempts === 1) return route.abort("connectionreset");
    // Local test fixture keeps this recovery check independent of the remote host.
    return route.fulfill({
      path: "public/icon.svg",
      contentType: "image/svg+xml",
    });
  });
  await open(page, "/market");
  const image = page
    .getByTestId("market-gallery")
    .locator(`[data-card-id="photo-${id}"] img`);
  await expect.poll(() => attempts).toBe(2);
  await expect(image).toHaveAttribute("src", photo.imageUrl);
  await expect
    .poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth))
    .toBeGreaterThan(0);
  expect(attempts).toBe(2);
});

async function open(page: Page, path: string) {
  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response?.ok()).toBeTruthy();
  await expect(page.locator("main")).toHaveCount(1);
  await expect(page.locator("main")).toBeVisible();
  if (path.startsWith("/market")) {
    await expect(page.locator("#market-search")).toHaveAttribute(
      "aria-busy",
      "false",
      { timeout: 15000 },
    );
  } else {
    await expect(page.locator(".top-actions button.theme-button")).toBeEnabled({
      timeout: 15000,
    });
  }
}

test("search stays interactive while remote photographs are pending", async ({
  page,
}) => {
  let resume!: () => void;
  const pending = new Promise<void>((resolve) => {
    resume = resolve;
  });
  let held = 0;
  await page.route("https://**/*", async (route) => {
    if (route.request().resourceType() !== "image") return route.continue();
    held++;
    await pending;
    return route.abort();
  });
  try {
    await open(page, "/market");
    await expect.poll(() => held).toBeGreaterThan(0);
    await page.getByRole("searchbox", { name: "在目录中搜索" }).fill("SGA #184");
    const rows = page.getByTestId("market-gallery").locator("article");
    await expect(rows).toHaveCount(1);
    await expect(
      rows.locator('a[href="/cards/photo-2026081816C227516"]').first(),
    ).toBeVisible();
  } finally {
    resume();
    await page.unrouteAll({ behavior: "wait" });
  }
});

test("offers six bilingual featured cards with manual and keyboard controls", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/");
  const shelf = page.getByRole("region", { name: "精选实物卡" });
  await expect(shelf.getByRole("button", { name: /^显示 / })).toHaveCount(6);
  await expect(shelf.getByRole("button", { name: "开始轮播" })).toBeVisible();
  await shelf.getByRole("button", { name: "下一张卡" }).click();
  await expect(shelf.locator("h1")).toHaveText("卢卡·东契奇");
  await expect(shelf.getByText("Luka Dončić", { exact: true })).toBeVisible();
  await shelf.getByRole("button", { name: "上一张卡" }).press("Enter");
  await expect(shelf.locator("h1")).toHaveText("维克托·文班亚马");
  await page.getByRole("button", { name: "EN", exact: true }).click();
  const english = page.getByRole("region", { name: "Featured cards" });
  await english.getByRole("button", { name: "Show Luka Dončić" }).click();
  await expect(english.locator("h1")).toHaveText("Luka Dončić");
  await expect(
    english.getByRole("link", { name: "Open Luka Dončić" }),
  ).toHaveAttribute("href", /^\/cards\/photo-/);
});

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
  const matchup = dialog.getByRole("link", { name: /CourtMatch/ });
  await expect(matchup).toHaveAttribute(
    "href",
    "https://gfthcode.github.io/courtmatch-analytics/matchups/player/?season=2026-27&type=regular&leftPlayer=1641705&rightPlayer=1628983",
  );
  await expect(matchup).toHaveAttribute("rel", "noreferrer");
  await expect(dialog.locator("thead th").last()).toBeInViewport({
    ratio: 0.95,
  });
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

test("keeps all three card columns in view down to a 320px phone", async ({
  page,
}) => {
  await open(page, "/market");
  const rows = page.getByTestId("market-gallery").locator("article");
  for (const i of [0, 1, 2]) {
    await rows
      .nth(i)
      .getByRole("button", { name: /加入对比/ })
      .click();
  }
  await page.getByRole("button", { name: "并排对比", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "球星卡对比" });
  const region = dialog.getByRole("region");
  await expect(dialog.locator("thead th")).toHaveCount(4);
  await expect(dialog.getByRole("link", { name: /CourtMatch/ })).toHaveCount(0);
  for (const width of [768, 390, 320]) {
    await page.setViewportSize({ width, height: 784 });
    await expect(dialog.locator("thead th").last()).toBeInViewport({
      ratio: 0.95,
    });
    await expect
      .poll(() => region.evaluate((el) => el.scrollWidth - el.clientWidth))
      .toBeLessThanOrEqual(1);
    await expect(dialog.locator("th a").last()).toBeVisible();
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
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
  await field.fill("杨瀚森");
  await expect(page.locator("#players ul li")).toHaveCount(1);
  await expect(page.locator("#players ul li")).toContainText("Yang Hansen");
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

test("unphotographed players have separate, numbered research links", async ({
  page,
}) => {
  await open(page, "/market?q=%23DPA-CJ");
  await expect(page.getByTestId("market-result-count")).toHaveText("0");
  await expect(page.getByTestId("market-gallery")).toHaveCount(0);
  const suggestions = page.getByTestId("awaiting-players").getByRole("link");
  await expect(suggestions).toHaveCount(2);
  await expect(
    suggestions.filter({ hasText: "Denver Nuggets" }),
  ).toHaveAttribute("href", "/players/nba-1642938");
  await suggestions.filter({ hasText: "Brooklyn Nets" }).click();
  const reference = page.getByTestId("card-reference");
  await expect(reference).toContainText("#DPA-CJ");
  await expect(
    reference.getByRole("link", { name: /Topps 发行清单 · 第 26 页/ }),
  ).toHaveAttribute("href", /#page=26$/);
  await expect(reference).toContainText("待补实物图");
  await expect(
    page.getByRole("link", { name: "查看球队卡片" }),
  ).toHaveAttribute("href", "/market?team=BKN");
  await expect(reference.locator("img")).toHaveCount(0);
  const proof = reference.getByRole("link", { name: /原站实拍/ });
  await expect(proof).toHaveAttribute("href", /chaney-johnson\/#proof$/);
  await expect(proof).toHaveAttribute("rel", /noreferrer/);
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(reference).toContainText("Awaiting photo");
  await open(page, "/teams#players");
  await page.locator("#players select").selectOption("leads");
  await page.locator("#players input").fill("#DPA-CJ");
  const players = page.locator("#players li");
  await expect(players).toHaveCount(2);
  await expect(players.locator('a[href^="/cards/"]')).toHaveCount(0);
  await players.locator('a[href$="1642938"]').click();
  await expect(
    reference.getByRole("link", { name: /Instagram/ }),
  ).toHaveAttribute("href", /^https:\/\/www\.instagram\.com\/p\//);
  await expect(
    reference.getByRole("link", { name: /Topps checklist · p\. 25/ }),
  ).toHaveAttribute("href", /#page=25$/);
});

test("alternative card numbers keep the selected reference across navigation", async ({
  page,
}) => {
  await open(page, "/market?q=%23BV-31");
  const suggestion = page.getByTestId("awaiting-players").getByRole("link");
  await expect(suggestion).toHaveCount(1);
  await expect(suggestion).toContainText("Oklahoma City Blue");
  await expect(suggestion).toContainText("#BV-31");
  await suggestion.click();
  const ref = page.getByTestId("card-reference");
  await expect(ref.locator("strong")).toContainText("#BV-31");
  await expect(ref.getByRole("link", { name: /第 3 页/ })).toHaveAttribute(
    "href",
    /#page=3$/,
  );
  await expect(ref.locator("img")).toHaveCount(0);
  await ref.locator("summary").click();
  await expect(ref.locator("li")).toHaveCount(2);
  await expect(ref.locator("li").filter({ hasText: "#DPA-CR" })).toContainText(
    "Milwaukee Bucks",
  );
  await page.reload();
  await expect(ref.locator("strong")).toContainText("#BV-31");
  await open(page, "/teams#players");
  await page.locator("#players select").selectOption("issuer");
  await page.locator("#players input").fill("#DPA-CR");
  const result = page.locator("#players li");
  await expect(result).toHaveCount(1);
  await expect(result).toContainText("#DPA-CR");
  await result.getByRole("link").click();
  await expect(ref.locator("strong")).toContainText("#DPA-CR");
  await expect(ref.getByRole("link", { name: /第 27 页/ })).toHaveAttribute(
    "href",
    /#page=27$/,
  );
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(ref.locator("summary")).toHaveText("Other cards to check · 2");
  await expect(ref.locator("strong")).toContainText("#DPA-CR");
  await expect(
    ref.getByRole("link", { name: /Topps checklist/ }),
  ).toHaveAttribute("href", /#page=27$/);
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

test("opens the reviewed source collection and retains the exact card record", async ({
  page,
}) => {
  await open(page, "/market#coverage");
  const source = page.locator('#coverage a[href="/market?source=CardPricer"]');
  await expect(source).toBeVisible();
  await source.click();
  const products = page.getByTestId("market-gallery").locator("article");
  await expect(products).toHaveCount(10);
  await page
    .getByRole("searchbox", { name: "在目录中搜索" })
    .fill("霍福德 #103");
  await expect(products).toHaveCount(1);
  const original = products.locator("footer a");
  await expect(original).toHaveAttribute(
    "href",
    /vault-card-images\/courtyard\/a11aea1d-9482-4095-8725-cd69a977f342\.webp$/,
  );
  await products.locator('a[href^="/cards/photo-"]').first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "艾尔·霍福德",
  );
  await expect(
    page.getByRole("link", { name: "打开卡片原图" }),
  ).toHaveAttribute("href", /a11aea1d-9482-4095-8725-cd69a977f342\.webp$/);
  await expect(
    page.getByRole("link", { name: /核对 CardPricer/ }),
  ).toHaveAttribute(
    "href",
    "https://cardpricer.co/api/v1/cards/a11aea1d-9482-4095-8725-cd69a977f342",
  );
  await expect(page.locator("main")).toContainText("暂无已核验成交价格");
});

test("keeps season evidence and market windows independent on desktop and mobile", async ({
  page,
}) => {
  await open(page, "/analysis?card=photo-202609027C240427");
  const panel = page.getByRole("region", { name: /赛季表现/ });
  await expect(panel).toContainText("2026-27");
  await expect(panel).toContainText("2026-12-18");
  await expect(panel).toContainText("1545.4");
  const box = panel.getByRole("group", { name: "常规赛场均" });
  await expect(box).toContainText("PBPStats");
  await expect(box).toContainText("2026-12-08");
  await expect(box).toContainText("31.4");
  await expect(
    panel.getByRole("link", { name: "查看球员对位" }),
  ).toHaveAttribute(
    "href",
    "https://gfthcode.github.io/courtmatch-analytics/matchups/?season=2026-27&type=regular&player=1641705",
  );
  await page.getByRole("button", { name: "90 天", exact: true }).click();
  await expect(box).toContainText("31.4");
  const selector = page.getByRole("combobox", { name: "研究卡片" });
  await selector.selectOption("photo-2026081816C227516");
  await expect(box).toContainText("31.6");
  await expect(panel).toContainText("1612.4");
  await expect(panel).not.toContainText("1545.4");
  await selector.selectOption("photo-202609101C251645");
  await expect(panel).toContainText("2025-26");
  await expect(panel).toContainText("仅作历史背景");
  await expect(box).toHaveCount(0);
  await selector.selectOption("photo-2023071341C679");
  await expect(panel.getByRole("link")).toHaveCount(0);
  await expect(panel).toContainText("暂无唯一匹配");
});

test("waits for interaction handlers before offering player tabs", async ({
  page,
}) => {
  let release!: () => void;
  const paused = new Promise<void>((done) => {
    release = done;
  });
  await page.route("**/_next/static/**/*.js*", async (route) => {
    await paused;
    await route.continue();
  });
  const tab = page.getByRole("button", { name: "球员数据", exact: true });
  try {
    await page.goto("/players/nba-1641705", { waitUntil: "commit" });
    await expect(tab).toBeDisabled();
  } finally {
    release();
  }
  await expect(tab).toBeEnabled({ timeout: 15000 });
  await tab.click();
  await expect(page.getByRole("group", { name: "常规赛场均" })).toContainText(
    "31.4",
  );
  await expect(page.locator("#main-content")).toContainText("2026-12-18");
});
