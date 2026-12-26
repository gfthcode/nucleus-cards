import { expect, test } from "@playwright/test";
import photos from "../../src/data/public-card-photos.json";

// Exercise the real page, original src attributes and controls without
// relying on third-party image transfers during navigation. The response
// body is only a local test fixture. Live scan decoding is checked separately.
test.beforeEach(async ({ page }) => {
  await page.route("https://**/*", (route) => {
    if (route.request().resourceType() !== "image") return route.continue();
    return route.fulfill({
      path: "public/icon.svg",
      contentType: "image/svg+xml",
    });
  });
});

test("turn the numbered card, open its record and walk back to its exact frame", async ({
  page,
}) => {
  const scan = photos.records.find(
    (row) => row.sourceId === "2026072238C211798",
  )!;
  const id = "photo-" + scan.sourceId;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const guide = page.getByRole("navigation", { name: "观展导览" });
  await guide.getByRole("link", { name: "翻卡细看" }).click();
  const study = page.locator("#reading-table");
  await expect(study).toBeInViewport();
  const face = study.locator('button [aria-hidden="false"] img');
  await expect(face).toHaveAttribute("src", scan.imageUrl);
  const turn = study.getByRole("button", { name: "翻到背面" });
  await expect(turn).toBeEnabled();
  await turn.press("Enter");
  await expect(face).toHaveAttribute("src", scan.backImageUrl!);
  await expect(study.locator("p img")).toHaveAttribute(
    "src",
    scan.backImageUrl!,
  );
  await expect(study.locator("strong")).toHaveText("060/299");
  await study.getByRole("button", { name: "翻回正面" }).click();
  await expect(study.locator("strong")).toHaveText("#129");
  const record = study.getByRole("link", { name: "查看这张卡的档案" });
  await expect(record).toHaveAttribute("href", "/cards/" + id);
  await record.click();
  const walk = page.getByRole("link", { name: "在展廊中看这张卡" });
  await expect(walk).toHaveAttribute("href", /^\/\?exhibit=\d+$/);
  const place = (await walk.getAttribute("href"))!.split("=")[1];
  await walk.click();
  await expect(page.getByRole("slider", { name: "展廊位置" })).toHaveValue(
    place,
  );
  await expect(
    page.locator(
      '[data-painting="' + (Number(place) - 1) + '"] [data-card-id]',
    ),
  ).toHaveAttribute("data-card-id", id);
});

test("the guide keeps its palette, counts and signed-card filter across rooms", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#collector-desk", { waitUntil: "domcontentloaded" });
  const wall = page.locator("[data-museum]");
  const theme = page.locator(".top-actions button.theme-button");
  await expect(theme).toBeEnabled();
  const day = await wall.evaluate((el) => getComputedStyle(el).backgroundColor);
  await theme.click();
  await expect(wall).not.toHaveCSS("background-color", day);
  const night = await wall.evaluate(
    (el) => getComputedStyle(el).backgroundColor,
  );
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(wall).toHaveCSS("background-color", night);
  await theme.click();
  await expect(wall).toHaveCSS("background-color", day);
  await page.getByRole("link", { name: "主题展柜" }).click();
  const all = page.locator("#overview");
  await expect(all.locator("a [data-card-id]")).toHaveCount(4);
  await expect(page.locator('#market a[href^="/market?team="]')).toHaveCount(
    30,
  );
  const signed = all.locator('a[href="/market?kind=auto"]');
  await expect(signed).toHaveAccessibleName(/^签名卡 · [1-9]\d*$/);
  const total = (await signed.getAttribute("aria-label"))!.split(" · ")[1];
  await signed.click();
  await expect(page.locator("#market-search")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await expect(wall).toHaveCSS("background-color", day);
  await expect(page.getByTestId("market-result-count")).toHaveText(
    String(total),
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
