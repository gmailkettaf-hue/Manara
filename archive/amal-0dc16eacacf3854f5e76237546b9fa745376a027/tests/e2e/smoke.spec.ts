import { expect, test } from "@playwright/test";
test("customer application boots in Arabic RTL", async ({ page }) => {
 await page.goto("/");
 await expect(page).toHaveTitle(/أمال/);
 await expect(page.locator("html")).toHaveAttribute("dir","rtl");
 await expect(page.getByRole("heading",{name:/خدمتك تبدأ من/})).toBeVisible();
 await expect(page.getByRole("heading",{name:"ابحث عن حرفي"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"اشرح لنا ما تحتاجه"})).toBeVisible();
});
