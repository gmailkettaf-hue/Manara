import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api, authenticate, logout, restoreSession, type AmalSession } from "@amal/ui";
import App from "./App";

vi.mock("@amal/ui", () => ({ api: vi.fn(), authenticate: vi.fn(), logout: vi.fn(), restoreSession: vi.fn() }));

const session: AmalSession = {
  accessToken: "access", refreshToken: "refresh", tokenType: "Bearer", expiresIn: 900,
  user: { id: "admin-1", phone: "0550000000", displayName: "مشرف", roles: ["admin"] },
};
const cases = [
  { id: "c1", target_type: "artisan", target_id: "a-1", reporter_id: "u-1", reason: "مخالفة شروط", created_at: 1700000000000, updated_at: 1700000000000, status: "pending" as const },
  { id: "c2", target_type: "customer", target_id: "u-2", reporter_id: "u-3", reason: "بلاغ قديم", created_at: 1700000000000, updated_at: 1700000000000, status: "reviewing" as const },
  { id: "c3", target_type: "artisan", target_id: "a-3", reporter_id: "u-4", reason: "تم الحل", created_at: 1700000000000, updated_at: 1700000000000, status: "resolved" as const },
  { id: "c4", target_type: "customer", target_id: "u-5", reporter_id: "u-6", reason: "بلاغ مرفوض", created_at: 1700000000000, updated_at: 1700000000000, status: "dismissed" as const },
];
const notifications = [
  { id: "n1", type: "report", title: "بلاغ جديد", body: "يرجى المراجعة", read_at: null, created_at: 1700000000000 },
  { id: "n2", type: "report", title: "تنبيه قديم", body: "تمت القراءة", read_at: 1700000000000, created_at: 1700000000000 },
];
function mockDashboard() {
  vi.mocked(api).mockImplementation(async (path) => {
    if (String(path).includes("/admin/moderation")) return { cases } as never;
    if (String(path).includes("/notifications")) return { notifications } as never;
    return {} as never;
  });
}
beforeEach(() => {
  vi.mocked(restoreSession).mockResolvedValue(null);
  vi.mocked(api).mockResolvedValue({ cases: [], notifications: [] } as never);
});
afterEach(() => cleanup());

describe("admin DOM workflows", () => {
  it("renders the unauthenticated gate and handles restore rejection", async () => {
    vi.mocked(restoreSession).mockRejectedValue(new Error("expired"));
    render(<App />);
    expect(await screen.findByRole("heading", { name: "دخول المشرفين." })).toBeTruthy();
  });

  it("restores an admin session, loads cases and notifications, and displays counters", async () => {
    mockDashboard();
    vi.mocked(restoreSession).mockResolvedValue(session);
    render(<App />);
    expect(await screen.findByRole("heading", { name: "مركز المتابعة والإشراف." })).toBeTruthy();
    expect(screen.getByText("بلاغات جديدة").previousElementSibling?.textContent).toBe("1");
    expect(screen.getByText("قيد المراجعة").previousElementSibling?.textContent).toBe("1");
    expect(screen.getByText("تم حلها").previousElementSibling?.textContent).toBe("1");
    expect(screen.getByText("بلاغ جديد")).toBeTruthy();
    expect(screen.getByText("تنبيه قديم")).toBeTruthy();
  });

  it("rejects restored non-admin sessions", async () => {
    vi.mocked(restoreSession).mockResolvedValue({ ...session, user: { ...session.user, roles: ["customer"] } });
    render(<App />);
    expect(await screen.findByRole("heading", { name: "دخول المشرفين." })).toBeTruthy();
  });

  it("authenticates, rejects a non-admin role, and logs it out", async () => {
    const user = userEvent.setup();
    vi.mocked(authenticate).mockResolvedValue({ ...session, user: { ...session.user, roles: ["customer"] } });
    render(<App />);
    await user.type(screen.getByLabelText("رقم الهاتف"), "0550000000");
    await user.type(screen.getByLabelText("كلمة المرور"), "password123");
    await user.click(screen.getByRole("button", { name: "تسجيل الدخول" }));
    expect(await screen.findByText("هذا الحساب لا يملك صلاحية الإدارة.")).toBeTruthy();
    expect(logout).toHaveBeenCalledOnce();
  });

  it("logs in an admin and loads the dashboard", async () => {
    const user = userEvent.setup();
    mockDashboard();
    vi.mocked(authenticate).mockResolvedValue(session);
    render(<App />);
    await user.type(screen.getByLabelText("رقم الهاتف"), "0550000000");
    await user.type(screen.getByLabelText("كلمة المرور"), "password123");
    await user.click(screen.getByRole("button", { name: "تسجيل الدخول" }));
    expect(await screen.findByRole("heading", { name: "قائمة البلاغات" })).toBeTruthy();
  });

  it("filters cases by all statuses and searches case fields", async () => {
    const user = userEvent.setup();
    mockDashboard();
    vi.mocked(restoreSession).mockResolvedValue(session);
    render(<App />);
    await screen.findByText("بلاغ جديد");
    expect(screen.getByText("مخالفة شروط")).toBeTruthy();
    expect(screen.getByText("بلاغ قديم")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "المحلولة" }));
    expect(screen.getByText("تم الحل")).toBeTruthy();
    expect(screen.queryByText("مخالفة شروط")).toBeNull();
    await user.click(screen.getByRole("button", { name: "المرفوضة" }));
    expect(screen.getByText("بلاغ مرفوض")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "الكل" }));
    await user.type(screen.getByRole("textbox", { name: "بحث في البلاغات" }), "a-1");
    expect(screen.getByText("مخالفة شروط")).toBeTruthy();
    expect(screen.queryByText("بلاغ قديم")).toBeNull();
    await user.clear(screen.getByRole("textbox", { name: "بحث في البلاغات" }));
    await user.type(screen.getByRole("textbox", { name: "بحث في البلاغات" }), "not-found");
    expect(screen.getByText("لا توجد بلاغات في هذا التصنيف")).toBeTruthy();
  });

  it("marks unread notifications as read", async () => {
    const user = userEvent.setup();
    mockDashboard();
    vi.mocked(restoreSession).mockResolvedValue(session);
    render(<App />);
    await screen.findByText("بلاغ جديد");
    const notification = screen.getByText("بلاغ جديد").closest("article");
    await user.click(within(notification as HTMLElement).getByRole("button", { name: "تعليم كمقروء" }));
    await waitFor(() => expect(api).toHaveBeenCalledWith("/api/v1/notifications/n1/read", { method: "PATCH" }));
  });

  it("handles load, notification, and moderation failures", async () => {
    const user = userEvent.setup();
    vi.mocked(restoreSession).mockResolvedValue(session);
    vi.mocked(api).mockRejectedValue(new Error("server unavailable"));
    render(<App />);
    expect((await screen.findByRole("alert")).textContent).toContain("server unavailable");
    await user.click(screen.getAllByRole("button", { name: "تحديث" })[0]);
    expect((await screen.findByRole("alert")).textContent).toContain("server unavailable");
  });

  it("resolves, dismisses and starts review of cases, then logs out", async () => {
    const user = userEvent.setup();
    mockDashboard();
    vi.mocked(restoreSession).mockResolvedValue(session);
    render(<App />);
    await screen.findByText("بلاغ جديد");
    await user.click(screen.getAllByRole("button", { name: "حلّ البلاغ" })[0]);
    expect((await screen.findByRole("status")).textContent).toContain("تم تحديث حالة البلاغ");
    await user.click(screen.getAllByRole("button", { name: "رفض" })[0]);
    await user.click(screen.getAllByRole("button", { name: "بدء المراجعة" })[0]);
    await user.click(screen.getByRole("button", { name: "خروج" }));
    expect(logout).toHaveBeenCalled();
    expect(await screen.findByRole("heading", { name: "دخول المشرفين." })).toBeTruthy();
  });

  it("uses fallback messages for non-Error failures", async () => {
    const user = userEvent.setup();
    vi.mocked(authenticate).mockRejectedValue("offline");
    render(<App />);
    await user.type(screen.getByLabelText("رقم الهاتف"), "0550000000");
    await user.type(screen.getByLabelText("كلمة المرور"), "password123");
    await user.click(screen.getByRole("button", { name: "تسجيل الدخول" }));
    expect(await screen.findByText("تعذر تسجيل الدخول")).toBeTruthy();
  });

  it("covers super-admin access and non-Error fallback branches", async () => {
    const user = userEvent.setup();
    mockDashboard();
    vi.mocked(restoreSession).mockResolvedValue({ ...session, user: { ...session.user, roles: ["super_admin"] } });
    render(<App />);
    await screen.findByText("بلاغ جديد");
    vi.mocked(api).mockImplementation(async (path) => {
      if (String(path).includes("/notifications/n1/read")) throw "read failed";
      if (String(path).includes("/admin/moderation/c1")) throw "decision failed";
      throw "load failed";
    });
    await user.click(screen.getByRole("button", { name: "تعليم كمقروء" }));
    expect(await screen.findByText("تعذر تحديث الإشعار")).toBeTruthy();
    await user.click(screen.getAllByRole("button", { name: "حلّ البلاغ" })[0]);
    expect(await screen.findByText("تعذر تحديث البلاغ")).toBeTruthy();
    await user.click(screen.getAllByRole("button", { name: "تحديث" })[0]);
    expect(await screen.findByText("تعذر تحميل البلاغات")).toBeTruthy();
  });

  it("waits for dashboard readiness and executes notification and moderation fallback handlers", async () => {
    const user = userEvent.setup();
    mockDashboard();
    vi.mocked(restoreSession).mockResolvedValue(session);
    render(<App />);
    await screen.findByText("بلاغ جديد");
    await waitFor(() => expect((screen.getAllByRole("button", { name: "تعليم كمقروء" })[0] as HTMLButtonElement).disabled).toBe(false));
    vi.mocked(api).mockRejectedValue("offline");
    await user.click(screen.getAllByRole("button", { name: "تعليم كمقروء" })[0]);
    expect(await screen.findByText("تعذر تحديث الإشعار")).toBeTruthy();
    await waitFor(() => expect((screen.getAllByRole("button", { name: "حلّ البلاغ" })[0] as HTMLButtonElement).disabled).toBe(false));
    await user.click(screen.getAllByRole("button", { name: "حلّ البلاغ" })[0]);
    expect(await screen.findByText("تعذر تحديث البلاغ")).toBeTruthy();
    await waitFor(() => expect((screen.getAllByRole("button", { name: "تحديث" })[0] as HTMLButtonElement).disabled).toBe(false));
    await user.click(screen.getAllByRole("button", { name: "تحديث" })[0]);
    expect(await screen.findByText("تعذر تحميل البلاغات")).toBeTruthy();
  });

  it("covers Error-object moderation and notification failures plus all filter and refresh controls", async () => {
    const user = userEvent.setup();
    mockDashboard();
    vi.mocked(restoreSession).mockResolvedValue(session);
    render(<App />);
    await screen.findByText("بلاغ جديد");
    vi.mocked(api).mockImplementation(async (path) => {
      if (String(path).includes("/notifications/n1/read")) throw new Error("notification error");
      if (String(path).includes("/admin/moderation/c1")) throw new Error("moderation error");
      if (String(path).includes("/admin/moderation")) return { cases } as never;
      if (String(path).includes("/notifications")) return { notifications } as never;
      return {} as never;
    });
    await user.click(screen.getByRole("button", { name: "تعليم كمقروء" }));
    expect(await screen.findByText("notification error")).toBeTruthy();
    await user.click(screen.getAllByRole("button", { name: "حلّ البلاغ" })[0]);
    expect(await screen.findByText("moderation error")).toBeTruthy();
    await user.click(screen.getAllByRole("button", { name: "تحديث" })[1]);
    await user.click(screen.getByRole("button", { name: "المفتوحة" }));
  });
});
