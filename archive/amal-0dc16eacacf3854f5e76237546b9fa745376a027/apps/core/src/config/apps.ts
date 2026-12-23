export type AppEntry = {
  id: "customer" | "artisan" | "reels" | "advertising" | "admin";
  title: string;
  description: string;
  href: string | null;
  mark: string;
  tone: "green" | "gold" | "violet" | "blue" | "rose";
};

type CoreEnvironment = {
  DEV?: boolean;
  VITE_CUSTOMER_APP_URL?: string;
  VITE_ARTISAN_APP_URL?: string;
  VITE_REELS_APP_URL?: string;
  VITE_ADVERTISING_APP_URL?: string;
  VITE_ADMIN_APP_URL?: string;
};

const environment = import.meta.env as ImportMetaEnv & CoreEnvironment;

function appUrl(value: string | undefined, fallback: string): string | null {
  const candidate = value?.trim();
  if (candidate?.startsWith("/") && !candidate.startsWith("//")) return candidate;
  if (candidate) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") return candidate;
    } catch {
      // Invalid deployment URL: treat the destination as unavailable.
    }
  }
  return environment.DEV ? fallback : null;
}

/** Core links only to explicitly configured, independently deployed applications. */
export const appEntries: AppEntry[] = [
  {
    id: "customer",
    title: "العميل",
    description: "اكتشف الخدمات والحرفيين وتابع طلباتك.",
    href: appUrl(environment.VITE_CUSTOMER_APP_URL, "/customer/"),
    mark: "ع",
    tone: "green",
  },
  {
    id: "artisan",
    title: "الحرفي",
    description: "أدر نشاطك وخدماتك واستقبل طلبات العملاء.",
    href: appUrl(environment.VITE_ARTISAN_APP_URL, "/artisan/"),
    mark: "ح",
    tone: "gold",
  },
  {
    id: "reels",
    title: "Reels",
    description: "شاهد الأعمال بالفيديو واكتشف مهارات جديدة.",
    href: appUrl(environment.VITE_REELS_APP_URL, "/reels/"),
    mark: "▶",
    tone: "violet",
  },
  {
    id: "advertising",
    title: "الإعلانات",
    description: "مساحة مستقلة لإدارة الحملات الإعلانية.",
    href: appUrl(environment.VITE_ADVERTISING_APP_URL, "/advertising/"),
    mark: "إ",
    tone: "blue",
  },
  {
    id: "admin",
    title: "الإدارة",
    description: "مساحة الإدارة والتحكم بالمنصة.",
    href: appUrl(environment.VITE_ADMIN_APP_URL, "/admin/"),
    mark: "م",
    tone: "rose",
  },
];
