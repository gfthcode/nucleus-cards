import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { backupFormat, starsKey, viewsKey } from "../../src/lib/market-backup";

const card = "photo-202609027C240427";
test("moves a local star and a filter between browsers with a preview", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.goto("/market", { waitUntil: "domcontentloaded" });
  await expect(page.locator("#market-search")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  const gallery = page.getByTestId("market-gallery");
  await gallery
    .locator("article")
    .filter({ has: page.locator('[data-card-id="' + card + '"]') })
    .getByRole("button", { name: /添加本机星标/ })
    .click();
  await page.evaluate(
    (key) =>
      localStorage.setItem(
        key,
        JSON.stringify([
          { name: "我的视图", id: "s-1", query: "SGA", notes: "never-export" },
        ]),
      ),
    viewsKey,
  );
  await page.getByRole("button", { name: "本机星标 1" }).click();
  await page.getByRole("link", { name: "备份或恢复" }).click();
  const down = page.getByRole("button", { name: "下载本机备份" });
  await expect(down).toBeEnabled();
  const d = page.waitForEvent("download");
  await down.click();
  const file = await d;
  const content = await readFile(await file.path(), "utf8");
  expect(content).not.toContain("never-export");
  expect(JSON.parse(content)).toMatchObject({
    format: backupFormat,
    stars: [card],
    views: [{ name: "我的视图", query: "SGA" }],
  });
  const fresh = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 740 },
  });
  try {
    const dest = await fresh.newPage();
    await dest.goto("/market/backup", { waitUntil: "domcontentloaded" });
    await expect(
      dest.getByRole("button", { name: "选择 JSON 备份" }),
    ).toBeEnabled();
    const writes: string[] = [];
    dest.on("request", (r) => {
      if (!["GET", "HEAD", "OPTIONS"].includes(r.method()))
        writes.push(r.method());
    });
    const input = dest.locator("input[type=file]");
    await input.setInputFiles({
      name: "result.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"format":"nucleus-collector-v1"}'),
    });
    await expect(dest.locator("main").getByRole("alert")).toContainText(
      "不支持账号导出",
    );
    await input.setInputFiles(await file.path());
    await expect(
      dest.getByText("新增星标 1 · 新增筛选 1 · 跳过 0"),
    ).toBeVisible();
    expect(
      await dest.evaluate((key) => localStorage.getItem(key), starsKey),
    ).toBeNull();
    await dest.getByRole("button", { name: "取消", exact: true }).click();
    expect(
      await dest.evaluate((key) => localStorage.getItem(key), viewsKey),
    ).toBeNull();
    await input.setInputFiles(await file.path());
    await dest.getByRole("button", { name: "确认合并" }).click();
    await expect(dest.locator("main")).toContainText("已合并到本机");
    expect(
      await dest.evaluate((key) => localStorage.getItem(key), starsKey),
    ).toBe(JSON.stringify([card]));
    await input.setInputFiles(await file.path());
    await expect(dest.getByRole("button", { name: "确认合并" })).toBeDisabled();
    expect(
      await dest.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    expect(writes).toHaveLength(0);
    await dest.getByRole("link", { name: "返回行情", exact: true }).click();
    await expect(
      dest.getByRole("button", { name: "本机星标 1" }),
    ).toBeVisible();
    await dest.getByRole("button", { name: "我的视图", exact: true }).click();
    await expect(
      dest.getByRole("searchbox", { name: "在目录中搜索" }),
    ).toHaveValue("SGA");
  } finally {
    await fresh.close();
  }
});
test("settings separate private data from the public profile preview and local backups", async ({
  page,
  request,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { url: baseURL!, name: "nucleus-locale", value: "en" },
  ]);
  await page.goto("/settings", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Privacy and data" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Sign in to export" }),
  ).toHaveAttribute("href", "/login?returnTo=%2Fsettings");
  await page.locator("main summary").click();
  await page.getByLabel("Unit costs").check();
  await page.getByRole("button", { name: "Preview fields" }).click();
  await expect(page.locator("main details [role=status]")).toContainText(
    "Unit costs",
  );
  await page.getByRole("link", { name: "Back up or restore" }).click();
  await expect(
    page.getByRole("heading", { name: "Local market backup" }),
  ).toBeVisible();
  const res = await request.get("/api/account/export");
  expect([401, 503]).toContain(res.status());
  expect(res.headers()["cache-control"]).toContain("no-store");
  expect(res.headers()["content-disposition"]).toBeUndefined();
  expect(await res.text()).not.toContain("portfolio");
});
