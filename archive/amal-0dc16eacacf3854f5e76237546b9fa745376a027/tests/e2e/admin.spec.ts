import { expect, test } from "@playwright/test";

test("admin application boots and protects its moderation workspace behind sign-in", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/أمال/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "دخول المشرفين." })).toBeVisible();
  await expect(page.getByLabel("رقم الهاتف")).toBeVisible();
  await expect(page.getByRole("button", { name: "تسجيل الدخول" })).toBeVisible();
});

test("admin can sign in, review a report, and resolve it", async ({ page }) => {
  let reportStatus = "pending";
  const report = {
    id: "moderation-case-1",
    target_type: "artisan",
    target_id: "artisan-1",
    reporter_id: "customer-1",
    reason: "بيانات مهنية غير صحيحة",
    created_at: 1797850000,
    updated_at: 1797850000,
    status: reportStatus,
  };

  await page.route("**/api/v1/accounts/login", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        accessToken: "admin-test-access",
        refreshToken: "admin-test-refresh",
        tokenType: "Bearer",
        expiresIn: 900,
        user: {
          id: "admin-1",
          phone: "0550000000",
          displayName: "مشرف تجريبي",
          roles: ["admin"],
        },
      }),
    });
  });
  await page.route("**/api/v1/admin/moderation", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ cases: [{ ...report, status: reportStatus }] }),
    });
  });
  await page.route("**/api/v1/notifications", async route => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ notifications: [] }),
    });
  });
  await page.route("**/api/v1/admin/moderation/moderation-case-1", async route => {
    expect(route.request().method()).toBe("PATCH");
    const payload = route.request().postDataJSON() as { status: string };
    expect(payload.status).toBe("resolved");
    reportStatus = payload.status;
    await route.fulfill({ status: 204 });
  });

  await page.goto("/");
  await page.getByLabel("رقم الهاتف").fill("0550000000");
  await page.getByLabel("كلمة المرور").fill("AmalTestPass123");
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();

  await expect(page.getByRole("heading", { name: "مركز المتابعة والإشراف." })).toBeVisible();
  await expect(page.getByText("بيانات مهنية غير صحيحة")).toBeVisible();
  await page.getByLabel("بحث في البلاغات").fill("لا يوجد تطابق");
  await expect(page.getByText("لا توجد بلاغات في هذا التصنيف")).toBeVisible();
  await page.getByLabel("بحث في البلاغات").fill("بيانات مهنية");
  await expect(page.getByText("بيانات مهنية غير صحيحة")).toBeVisible();
  await page.getByRole("button", { name: "حلّ البلاغ" }).click();
  await expect(page.getByText("تم تحديث حالة البلاغ وتسجيل الإجراء.")).toBeVisible();
  await page.getByRole("button", { name: "المحلولة" }).click();
  await expect(page.getByText("resolved", { exact: true })).toBeVisible();
});
