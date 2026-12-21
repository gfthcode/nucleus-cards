import { test, expect } from "@playwright/test";

const id = "photo-202609027C240427";
test("try a card without an account, reveal figures and confirm a removal", async ({
  page,
}) => {
  await page.goto("/cards/" + id, { waitUntil: "domcontentloaded" });
  const shortcut = page.getByRole("link", { name: "用这张卡试记一笔" });
  await expect(shortcut).toHaveAttribute("href", "/practice?card=" + id);
  await shortcut.click();
  const form = page.locator("form#add-holding");
  const card = form.getByRole("combobox", { name: "卡片", exact: true });
  await expect(card).toHaveValue(id);
  await expect(card).toBeEnabled();
  await expect(form.locator("a")).toContainText("#172");
  await expect(form.locator("a")).toHaveAttribute("href", "/cards/" + id);
  await expect(form.locator("img")).toHaveCount(1);
  const writes: string[] = [];
  page.on("request", (req) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method()))
      writes.push(req.method());
  });
  await form.getByLabel("数量").fill("2");
  await form.getByLabel("币种").selectOption("HKD");
  const price = form.getByLabel("买入单价");
  const add = form.getByRole("button", { name: "添加试用记录" });
  await price.fill("10.334");
  await add.click();
  await expect(form.getByRole("alert")).toContainText("小数");
  await price.fill("1732.56");
  await add.click();
  const entries = page.getByRole("region", { name: /试用记录/ });
  const row = entries.getByRole("listitem");
  await expect(row).toHaveCount(1);
  await expect(row).not.toContainText("1,732.56");
  await entries.getByRole("button", { name: "显示数字" }).click();
  await expect(row).toContainText("数量 2 · 买入单价 HKD 1,732.56");
  await expect(row.getByRole("link", { name: "查看研究" })).toHaveAttribute(
    "href",
    "/analysis?card=" + id,
  );
  const del = row.getByRole("button", { name: "删除记录 1" });
  const dialog = page.getByRole("dialog");
  await del.click();
  await expect(dialog).toContainText("#172");
  await expect(dialog.getByRole("button", { name: "取消" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(row).toHaveCount(1);
  await del.click();
  await dialog.getByRole("button", { name: "确认删除" }).click();
  await expect(row).toHaveCount(0);
  const search = form.getByLabel("搜索卡片");
  await search.fill("no-match-356982");
  await expect(card).toBeDisabled();
  await expect(add).toBeDisabled();
  await form.getByRole("button", { name: "清空搜索" }).click();
  await expect(search).toBeFocused();
  await search.fill("wemby #172");
  await card.selectOption(id);
  await price.fill("1732.56");
  await add.click();
  await expect(row).toHaveCount(1);
  expect(writes).toEqual([]);
  expect(page.url()).not.toContain("1732");
  expect(
    await page.evaluate(() =>
      JSON.stringify([window.localStorage, window.sessionStorage]),
    ),
  ).not.toContain("1732.56");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(card).toHaveValue(id);
  await expect(entries).toContainText("还没有记录");
  await expect(row).toHaveCount(0);
});

test("English trial from login uses USD and is usable on narrow screens", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: "nucleus-locale", value: "en", url: baseURL! },
  ]);
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(
    "/login?returnTo=" +
      encodeURIComponent("/portfolio?card=" + id + "#add-holding"),
    { waitUntil: "domcontentloaded" },
  );
  const start = page.getByRole("link", {
    name: "Try the portfolio without signing in",
  });
  await expect(start).toHaveAttribute("href", "/practice?card=" + id);
  await start.click();
  await expect(
    page.getByRole("heading", { name: "Try the portfolio", level: 1 }),
  ).toBeVisible();
  const form = page.locator("#add-holding");
  await expect(form.getByLabel("Currency")).toHaveValue("USD");
  await expect(form.getByLabel("Unit cost")).toBeEnabled();
  await expect(form.getByRole("link")).toContainText("Wembanyama");
  await form.getByLabel("Unit cost").fill("0");
  await form.getByRole("button", { name: "Add trial entry" }).click();
  await page.getByRole("button", { name: "Show figures" }).click();
  await expect(page.locator("main li")).toContainText("USD 0.00");
  await expect(page.locator("main")).not.toContainText("演示");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
