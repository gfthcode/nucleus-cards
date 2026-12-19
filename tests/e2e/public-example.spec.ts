import { expect, test } from "@playwright/test";
import { productConfig } from "../../src/config/product";

const route = "/examples/asking-vs-sold";
const permalink = new URL(route, productConfig.siteUrl).href;

test("keep the server-rendered study and hosting comment when HTML includes a spacer", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**" + route, async (request) => {
    const response = await request.fetch();
    const html = (await response.text()).replace(
      /<meta charset=[^>]+>/i,
      (tag) => tag + "\n<!-- host marker -->",
    );
    await request.fulfill({ response, body: html });
  });
  await page.goto(route);
  await page.getByRole("button", { name: /排除挂牌/ }).click();
  await expect(page.getByText("¥6,596 – ¥6,780")).toBeVisible();
  const marker = await page.evaluate(() => document.head.querySelector("meta[charset]")?.nextSibling?.nodeValue);
  expect(marker).toBe(" host marker ");
  expect(errors).toEqual([]);
});

test("share a public card study without forwarding query parameters", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(route + "?ref=test-only#price");
  await expect(page.getByRole("heading", { name: /这张卡/ })).toContainText("¥7,350");
  await expect(page.getByRole("link", { name: /GitHub/ })).toHaveAttribute("href", productConfig.repositoryUrl);
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", permalink);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", new URL("/nucleus-preview.png", productConfig.siteUrl).href);
  await expect(page.getByText("成交样本", { exact: true })).toHaveCount(2);
  await page.getByRole("button", { name: /排除挂牌/ }).click();
  await expect(page.getByText("¥6,596 – ¥6,780")).toBeVisible();
  await expect(page.getByText(/挂牌比两笔成交中的高价多 ¥570/)).toBeVisible();
  await expect(page.getByRole("link", { name: "查看单卡成交记录" })).toHaveAttribute("href", "/cards/2#recent-sales");
  await page.getByRole("button", { name: "复制链接" }).click();
  await expect(page.getByText("已复制链接")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(permalink);
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Did this card/ })).toBeVisible();
  await expect(page.getByText(/No live prices/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("show a manual copy field if clipboard access is unavailable", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await page.goto(route + "?ref=test-only");
  await page.getByRole("button", { name: "复制链接" }).click();
  await expect(page.getByRole("textbox", { name: /手动复制/ })).toHaveValue(permalink);
});

test("a blocked catalogue image keeps the demo card readable", async ({ page }) => {
  await page.route("https://cdn-vault.fanaticscollect.com/**", (route) => route.abort());
  await page.goto("/cards/2", { waitUntil: "domcontentloaded" });
  await expect(page.getByText(/卡面示意图/).first()).toBeVisible();
  const art = page.locator('img[alt*="#136"]').first();
  await expect(art).toHaveAttribute("src", /^data:image\/svg/);
  await expect(art).not.toHaveAttribute("alt", /##/);
  await expect(page.getByText("演示成交参考 · RANGE")).toBeVisible();
});
