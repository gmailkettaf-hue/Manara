import { expect, test } from "@playwright/test";

test("customer application boots in Arabic RTL", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/أمال/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: /خدمتك تبدأ من/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "ابحث عن حرفي" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "اشرح لنا ما تحتاجه" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "طلباتي والعروض" })).toBeVisible();
});

test("customer can search and see artisan results by category and commune", async ({ page }) => {
  await page.route("**/api/v1/catalog/categories", async route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ categories: [{ id: "cat-1", nameAr: "كهرباء", nameFr: "Electricité" }] }) }));
  await page.route("**/api/v1/artisans?*", async route => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("limit") === "12") {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ artisans: [] }) });
      return;
    }
    expect(url.searchParams.get("categoryId")).toBe("cat-1");
    expect(url.searchParams.get("commune")).toBe("العلمة");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        artisans: [{
          user_id: "01J00000000000000000000000",
          display_name: "أحمد بن صالح",
          bio: "كهربائي معتمد",
          commune: "العلمة",
          years_experience: 8,
          offering_id: "01J00000000000000000000001",
          title: "تركيب وصيانة الكهرباء",
          description: "أعمال كهرباء منزلية",
          price_min: 2500,
          price_max: 8000,
        }],
      }),
    });
  });
  await page.goto("/");
  await page.getByLabel("الخدمة أو اسم الحرفي").fill("كهرباء");
  await page.getByLabel("البلدية").fill("العلمة");
  await page.locator("form.searchbar").getByLabel("التخصص").selectOption("cat-1");
  await page.getByRole("button", { name: "بحث" }).click();
  await expect(page.getByRole("heading", { name: "أحمد بن صالح" })).toBeVisible();
  await expect(page.getByText("تركيب وصيانة الكهرباء")).toBeVisible();
  await expect(page.getByText("العلمة", { exact: true }).first()).toBeVisible();
});


test("customer can sign in and submit a service request", async ({ page }) => {
  let submitted = false;
  await page.route("**/api/v1/catalog/categories", async route => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ categories: [{ id: "cat-1", nameAr: "سباكة", nameFr: "Plomberie" }] }) });
  });
  await page.route("**/api/v1/accounts/login", async route => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      accessToken: "customer-test-access", refreshToken: "customer-test-refresh", tokenType: "Bearer", expiresIn: 900,
      user: { id: "customer-1", phone: "0550000001", displayName: "زبون تجريبي", roles: ["customer"] },
    }) });
  });
  await page.route("**/api/v1/requests/me", async route => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ requests: submitted ? [{
      id: "request-1", title: "إصلاح تسرب ماء", description: "تسرب في المطبخ يحتاج إلى إصلاح", commune: "العلمة", status: "open", created_at: 1797850000,
    }] : [] }) });
  });
  await page.route("**/api/v1/services/me", async route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ services: [] }) }));
  await page.route("**/api/v1/reviews/me", async route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reviews: [] }) }));
  await page.route("**/api/v1/conversations", async route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ conversations: [] }) }));
  await page.route("**/api/v1/notifications", async route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ notifications: [] }) }));
  await page.route("**/api/v1/requests", async route => {
    if (route.request().method() !== "POST") return route.continue();
    const payload = route.request().postDataJSON() as { categoryId: string; title: string; description: string; commune: string };
    expect(payload).toEqual({ categoryId: "cat-1", title: "إصلاح تسرب ماء", description: "تسرب في المطبخ يحتاج إلى إصلاح", commune: "العلمة" });
    submitted = true;
    await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: "request-1" }) });
  });

  await page.goto("/");
  await page.getByLabel("رقم الهاتف").fill("0550000001");
  await page.getByLabel("كلمة المرور").fill("AmalTestPass123");
  await page.getByRole("button", { name: "تسجيل الدخول" }).click();
  await expect(page.getByText("مرحباً، زبون تجريبي")).toBeVisible();
  await page.getByLabel("نوع الخدمة").selectOption("cat-1");
  await page.getByLabel("عنوان الطلب").fill("إصلاح تسرب ماء");
  await page.locator("#request textarea").fill("تسرب في المطبخ يحتاج إلى إصلاح");
  await page.getByLabel("البلدية", { exact: false }).last().fill("العلمة");
  await page.getByRole("button", { name: "إرسال الطلب" }).click();
  await expect(page.getByText(/تم إرسال طلبك بنجاح/)).toBeVisible();
});
