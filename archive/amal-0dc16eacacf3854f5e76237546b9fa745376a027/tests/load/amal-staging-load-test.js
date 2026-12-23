/* global __ENV */
// AMAL staging-only load test. Never target production.
import http from "k6/http";
import { check, sleep } from "k6";

const STAGING_URL = "https://amal-backend-staging.wissal-algeria.workers.dev";
const BASE = (__ENV.BASE_URL || STAGING_URL).replace(/\/+$/, "");
const EXTRA = __ENV.EXTRA_PATH || "";

if (BASE !== STAGING_URL) {
  throw new Error("Safety stop: this test is restricted to the exact AMAL staging URL.");
}
if (EXTRA && (!EXTRA.startsWith("/api/v1/") || EXTRA.includes("..") || EXTRA.includes("?") || EXTRA.includes("#"))) {
  throw new Error("EXTRA_PATH must be a safe /api/v1/ path.");
}

export const options = {
  stages: [
    { duration: "1m", target: 20 },
    { duration: "2m", target: 100 },
    { duration: "2m", target: 300 },
    { duration: "2m", target: 500 },
    { duration: "2m", target: 500 },
    { duration: "1m", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<800"],
    checks: ["rate>0.99"],
  },
};

export default function () {
  const paths = ["/health", "/api/v1"];
  if (EXTRA) paths.push(EXTRA);

  for (const path of paths) {
    const response = http.get(`${BASE}${path}`, {
      timeout: "10s",
      tags: { endpoint: path },
    });
    check(response, {
      [`${path} returns HTTP 200`]: (r) => r.status === 200,
    });
  }
  sleep(1);
}
