/* global __ENV, __ITER */
// AMAL staging-only edge/API ingress capacity ladder.
// Measures concurrent k6 VUs against lightweight, read-only endpoints.
// Does NOT represent authenticated commercial transactions or D1 write capacity.
import http from "k6/http";
import { check, sleep } from "k6";

const STAGING_URL = "https://amal-backend-staging.wissal-algeria.workers.dev";
const BASE = (__ENV.BASE_URL || STAGING_URL).replace(/\/+$/, "");
if (BASE !== STAGING_URL) throw new Error("Safety stop: exact staging URL required.");

export const options = {
  scenarios: {
    capacity_ladder: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "1m", target: 500 }, { duration: "1m", target: 500 },
        { duration: "1m", target: 1000 }, { duration: "1m", target: 1000 },
        { duration: "1m", target: 2000 }, { duration: "1m", target: 2000 },
        { duration: "1m", target: 3500 }, { duration: "1m", target: 3500 },
        { duration: "1m", target: 5000 }, { duration: "2m", target: 5000 },
        { duration: "1m", target: 0 },
      ],
      gracefulRampDown: "30s",
      gracefulStop: "30s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<800", "p(99)<1500"],
    checks: ["rate>0.999"],
  },
  discardResponseBodies: true,
};

export default function () {
  const path = (__ITER % 2 === 0) ? "/health" : "/api/v1";
  const response = http.get(BASE + path, { timeout: "10s", tags: { endpoint: path } });
  check(response, { "staging API responds 200": (r) => r.status === 200 });
  sleep(5);
}
