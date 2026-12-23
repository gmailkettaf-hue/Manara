/* global __ENV */
// AMAL staging-only catalog/D1 read-load test.
// Safety: exact staging hostname only. No write methods are used.
import http from "k6/http";
import { check, sleep } from "k6";

const STAGING_URL = "https://amal-backend-staging.wissal-algeria.workers.dev";
const BASE = (__ENV.BASE_URL || STAGING_URL).replace(/\/+$/, "");
if (BASE !== STAGING_URL) {
  throw new Error("Safety stop: this test is restricted to the exact AMAL staging URL.");
}

export const options = {
  stages: [
    { duration: "1m", target: 20 },
    { duration: "2m", target: 100 },
    { duration: "3m", target: 100 },
    { duration: "1m", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<1500"],
    "http_req_duration{endpoint:search}": ["p(95)<1500"],
    checks: ["rate>0.99"],
  },
};

const TERMS = [
  "كهرباء", "سباكة", "نجارة", "دهان", "تنظيف", "تكييف",
  "plomberie", "peinture", "electricite", "menuiserie", "clim", "nettoyage",
];
const ULID = /^[0-9A-HJKMNP-TV-Z]{26}$/;

export function setup() {
  const res = http.get(`${BASE}/api/v1/catalog/categories`, { timeout: "10s" });
  if (res.status !== 200) throw new Error(`setup failed: categories returned ${res.status}`);
  const body = res.json();
  const categories = Array.isArray(body?.categories) ? body.categories : [];
  if (categories.length === 0) throw new Error("setup failed: no categories returned");
  const ids = categories.map((c) => c.id).filter((id) => typeof id === "string" && ULID.test(id));
  const slugs = categories.map((c) => c.slug).filter((s) => typeof s === "string" && s.length >= 2);
  if (ids.length === 0 || slugs.length === 0) throw new Error("setup failed: no valid category ids/slugs");
  return { ids, slugs };
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export default function (data) {
  const roll = Math.random();
  if (roll < 0.4) {
    const q = encodeURIComponent(pick(TERMS));
    const r = http.get(`${BASE}/api/v1/catalog/search?q=${q}&limit=20`, {
      timeout: "10s", tags: { endpoint: "search" },
    });
    check(r, { "search 200": (x) => x.status === 200 });
  } else if (roll < 0.7) {
    const category = pick(data.ids);
    const r = http.get(`${BASE}/api/v1/catalog/items?categoryId=${category}&limit=50`, {
      timeout: "10s", tags: { endpoint: "items" },
    });
    check(r, { "items 200": (x) => x.status === 200 });
  } else if (roll < 0.9) {
    const r = http.get(`${BASE}/api/v1/catalog/categories`, {
      timeout: "10s", tags: { endpoint: "categories" },
    });
    check(r, { "categories 200": (x) => x.status === 200 });
  } else {
    const r = http.get(`${BASE}/api/v1/catalog/categories/${pick(data.slugs)}`, {
      timeout: "10s", tags: { endpoint: "category_by_slug" },
    });
    check(r, { "category by slug 200": (x) => x.status === 200 });
  }
  sleep(1);
}
