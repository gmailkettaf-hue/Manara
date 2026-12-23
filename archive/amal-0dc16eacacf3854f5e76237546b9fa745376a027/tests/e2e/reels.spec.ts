import { expect, test } from "@playwright/test";

test("Reels public feed is available without signing in", async ({ page }) => {
  await page.route("**/api/v1/reels/feed*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        items: [{
          reel_id: "01J00000000000000000000000",
          publisher_id: "01J00000000000000000000001",
          publisher_type: "artisan",
          media_asset_id: "media-test-1",
          caption: "عمل حرفي تجريبي ظاهر للزوار",
          published_at: 1797850000,
          like_count: 4,
          view_count: 12,
          comment_count: 2
        }],
        nextCursor: null
      })
    });
  });

  await page.goto("/");
  await expect(page).toHaveTitle(/أمال Reels/);
  await expect(page.getByText("عمل حرفي تجريبي ظاهر للزوار")).toBeVisible();
  await expect(page.getByRole("button", { name: "دخول الحساب" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "تابع التفاعل مع المجتمع" })).toHaveCount(0);
});

test("Reels asks for authentication only when a visitor tries to interact", async ({ page }) => {
  await page.route("**/api/v1/reels/feed*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        items: [{
          reel_id: "01J00000000000000000000000",
          publisher_id: "01J00000000000000000000001",
          publisher_type: "artisan",
          media_asset_id: "media-test-1",
          caption: "تفاعل يتطلب حساباً",
          published_at: 1797850000,
          like_count: 0,
          view_count: 0,
          comment_count: 0
        }],
        nextCursor: null
      })
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "تسجيل الإعجاب" }).click();
  await expect(page.getByRole("heading", { name: "تابع التفاعل مع المجتمع" })).toBeVisible();
  await expect(page.getByLabel("رقم الهاتف")).toBeVisible();
});
