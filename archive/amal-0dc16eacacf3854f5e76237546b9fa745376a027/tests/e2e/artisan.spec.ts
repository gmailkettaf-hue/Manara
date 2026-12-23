import { expect, test } from "@playwright/test";

test("artisan application boots and exposes its sign-in flow in Arabic RTL", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/أمال/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "مساحتك المهنية تبدأ هنا." })).toBeVisible();
  await expect(page.getByLabel("رقم الهاتف")).toBeVisible();
  await expect(page.getByRole("button", { name: "تسجيل حرفي" })).toBeVisible();
});

test("artisan registration requests phone verification", async ({ page }) => {
  await page.route("**/api/v1/accounts/register", async route => {
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ challengeId: "test-challenge", debugCode: "000000" }),
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "تسجيل حرفي" }).click();
  await page.getByLabel("الاسم الكامل").fill("حرفي تجريبي");
  await page.getByLabel("رقم الهاتف").fill("0550000000");
  await page.getByLabel("كلمة المرور").fill("AmalTestPass123");
  await page.getByRole("button", { name: "إنشاء حساب حرفي" }).click();
  await expect(page.getByText("أدخل رمز التحقق لإكمال التسجيل.")).toBeVisible();
  await expect(page.getByText("رمز التجربة: 000000")).toBeVisible();
  await expect(page.getByLabel("رمز التحقق")).toBeVisible();
});


test("artisan can sign in and submit a quote for an open request", async ({ page }) => {
  await page.route("**/api/v1/accounts/login", async route => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      accessToken: "artisan-test-access", refreshToken: "artisan-test-refresh", tokenType: "Bearer", expiresIn: 900,
      user: { id: "artisan-1", phone: "0550000002", displayName: "حرفي تجريبي", roles: ["artisan"] },
    }) });
  });
  let isAvailable = true;
  await page.route("**/api/v1/artisans/me", async route => {
    if (route.request().method() === "PATCH") {
      const payload = route.request().postDataJSON() as { isAvailable?: boolean };
      if (payload.isAvailable !== undefined) isAvailable = payload.isAvailable;
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ userId: "artisan-1", displayName: "حرفي تجريبي", bio: null, commune: "العلمة", yearsExperience: 5, isAvailable }) });
      return;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ userId: "artisan-1", displayName: "حرفي تجريبي", bio: null, commune: "العلمة", yearsExperience: 5, isAvailable }) });
  });
  await page.route("**/api/v1/artisans/me/offerings", async route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ offerings: [] }) }));
  await page.route("**/api/v1/catalog/categories", async route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ categories: [{ id: "cat-1", nameAr: "سباكة" }] }) }));
  await page.route("**/api/v1/requests/open", async route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ requests: [{
    id: "request-1", category_id: "cat-1", title: "إصلاح تسرب ماء", description: "تسرب في المطبخ", commune: "العلمة", created_at: 1797850000, status: "open",
  }] }) }));
  await page.route("**/api/v1/services/me", async route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ services: [] }) }));
  await page.route("**/api/v1/conversations", async route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ conversations: [] }) }));
  await page.route("**/api/v1/notifications", async route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ notifications: [] }) }));
  await page.route("**/api/v1/quotes", async route => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({ requestId: "request-1", amount: 4500, estimatedDays: 2 });
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: "quote-1" }) });
  });

  await page.goto("/");
  await page.getByLabel("رقم الهاتف").fill("0550000002");
  await page.getByLabel("كلمة المرور").fill("AmalTestPass123");
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();
  await expect(page.getByRole("heading", { name: "مرحباً، حرفي تجريبي" })).toBeVisible();
  await expect(page.getByText("متاح لاستقبال الطلبات")).toBeVisible();
  await page.getByRole("button", { name: "إيقاف التوفر" }).click();
  await expect(page.getByText("تم إيقاف استقبال الطلبات مؤقتاً.")).toBeVisible();
  await page.getByLabel("عرض السعر بالدينار").fill("4500");
  await page.getByLabel("مدة الإنجاز (أيام)").fill("2");
  await page.getByRole("button", { name: "إرسال العرض" }).click();
  await expect(page.getByText("تم إرسال عرض السعر.")).toBeVisible();
  await expect(page.getByText("لا توجد طلبات متاحة حالياً.")).toBeVisible();
});
