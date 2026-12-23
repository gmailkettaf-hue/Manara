import http from "k6/http";
import { check, fail, sleep } from "k6";
import { Counter, Rate, Trend } from "k6/metrics";


// Tr
http.setResponseCallback(http.expectedStatuses({ min: 200, max: 399 }, 403, 409));

const REMOTE_EXPECTED = "https://amal-backend-loadtest.wissal-algeria.workers.dev";
const LOCAL_EXPECTED = "http://127.0.0.1:8787";
const BASE = __ENV.BASE_URL;
if (!BASE) throw new Error("Set BASE_URL explicitly to an authorized isolated load-test target.");
const localOptIn = __ENV.ALLOW_LOCAL_TARGET === "true" && BASE === LOCAL_EXPECTED;
const remoteOptIn = __ENV.ALLOW_REMOTE_TARGET === "true" && BASE === REMOTE_EXPECTED;
if (!localOptIn && !remoteOptIn) throw new Error(`Refusing target without explicit isolation opt-in: ${BASE}`);

export const options = {
  vus: 1,
  iterations: 1,
  thresholds: {
    http_req_failed: ["rate<0.02"],
    checks: ["rate>0.99"],
    transaction_duration: ["p(95)<5000"],
    transaction_failures: ["rate<0.01"],
    completed_business_flows: ["count>0"],
  },
};

const failures = new Rate("transaction_failures");
const duration = new Trend("transaction_duration", true);
const completed = new Counter("completed_business_flows");

const CATEGORY_ID = "01ARZ3NDEKTSV4RRFFQ69G5F01";
const ITEM_ID = "01ARZ3NDEKTSV4RRFFQ69G5G01";
const PASSWORD = __ENV.TEST_PASSWORD;
if (!PASSWORD) throw new Error("Set TEST_PASSWORD explicitly for this isolated load test.");

function request(method, path, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = http.request(method, BASE + path, body === null ? null : JSON.stringify(body), { headers, tags: { route: path } });
  let data = {};
  if (response.body) {
    try { data = response.json(); } catch (_) { data = {}; }
  }
  return { response, data };
}

function abort(message) {
  failures.add(1);
  fail(message);
}

function expectStatus(result, expected, label) {
  const ok = result.response.status === expected;
  check(result.response, { [label + " status " + expected]: () => ok });
  if (!ok) abort(label + " returned " + result.response.status + ": " + String(result.response.body).slice(0, 300));
  return result.data;
}

function createAccount(phone, displayName, role) {
  const reg = request("POST", "/api/v1/accounts/register", {
    phone, password: PASSWORD, displayName, roles: [role],
  });
  const registration = expectStatus(reg, 201, role + " register");
  if (!registration.challengeId) abort("Registration missing challengeId");
  const verified = request("POST", "/api/v1/accounts/verify-otp", {
    challengeId: registration.challengeId, code: registration.debugCode || "000000",
  });
  const session = expectStatus(verified, 200, role + " verify OTP");
  if (!session.accessToken || !session.user?.id) abort("Verification missing access token/user");
  return session;
}

export default function () {
  const started = Date.now();
  const suffix = String((Date.now() + __VU * 10007 + __ITER * 2) % 10000000).padStart(7, "0");
  const customerPhone = "055" + suffix;
  const artisanPhone = "066" + String((Number(suffix) + 1) % 10000000).padStart(7, "0");

  const customer = createAccount(customerPhone, "Load Customer " + suffix, "customer");
  const artisan = createAccount(artisanPhone, "Load Artisan " + suffix, "artisan");

  expectStatus(request("PATCH", "/api/v1/artisans/me", {
    commune: "El Eulma", yearsExperience: 5, isAvailable: true,
  }, artisan.accessToken), 200, "artisan profile");

  const offering = expectStatus(request("POST", "/api/v1/artisans/me/offerings", {
    categoryId: CATEGORY_ID, itemId: ITEM_ID, title: "Load-test plumbing service",
    description: "Isolated transactional load-test offering", priceType: "quote",
  }, artisan.accessToken), 201, "artisan offering");
  if (!offering.id) abort("Offering missing id");

  const createdRequest = expectStatus(request("POST", "/api/v1/requests", {
    categoryId: CATEGORY_ID, itemId: ITEM_ID, title: "Load-test repair request",
    description: "A complete isolated test request for validating the transaction lifecycle.",
    commune: "El Eulma",
  }, customer.accessToken), 201, "customer create request");
  if (!createdRequest.id || createdRequest.status !== "open") abort("Request state invalid");
  expectStatus(request("GET", "/api/v1/requests/me", null, artisan.accessToken), 403, "artisan cannot list customer requests");

  const quote = expectStatus(request("POST", "/api/v1/quotes", {
    requestId: createdRequest.id, amount: 4500,
    description: "Isolated load-test quote", estimatedDays: 2,
  }, artisan.accessToken), 201, "artisan submit quote");
  if (!quote.id || quote.status !== "pending") abort("Quote state invalid");

  expectStatus(request("POST", "/api/v1/quotes", {
    requestId: createdRequest.id, amount: 4500,
    description: "Duplicate quote must be rejected", estimatedDays: 2,
  }, artisan.accessToken), 409, "duplicate artisan quote");

  const decisionParams = { headers: { "Content-Type": "application/json", Authorization: "Bearer " + customer.accessToken } };
  const decisions = http.batch([
    { method: "PATCH", url: BASE + "/api/v1/quotes/" + quote.id + "/decision", body: JSON.stringify({ decision: "accepted" }), params: decisionParams },
    { method: "PATCH", url: BASE + "/api/v1/quotes/" + quote.id + "/decision", body: JSON.stringify({ decision: "accepted" }), params: decisionParams },
  ]);
  const decisionStatuses = decisions.map(response => response.status).sort((a, b) => a - b);
  const singleWinner = decisionStatuses[0] === 204 && decisionStatuses[1] === 409;
  check(decisions, { "concurrent quote acceptance has exactly one winner": () => singleWinner });
  if (!singleWinner) abort("Concurrent quote acceptance returned statuses " + decisionStatuses.join(","));


  const services = expectStatus(request("GET", "/api/v1/services/me", null, artisan.accessToken), 200, "artisan services list");
  const service = (services.services || []).find(x => x.request_id === createdRequest.id);
  if (!service || service.status !== "scheduled") abort("Accepted quote did not create scheduled service");
  expectStatus(request("PATCH", "/api/v1/services/" + service.id + "/status", { status: "completed" }, artisan.accessToken), 403, "artisan cannot complete customer service");
  expectStatus(request("PATCH", "/api/v1/services/" + service.id + "/status", { status: "in_progress" }, customer.accessToken), 403, "customer cannot start artisan service");

  expectStatus(request("PATCH", "/api/v1/services/" + service.id + "/status", {
    status: "in_progress",
  }, artisan.accessToken), 204, "artisan start service");
  expectStatus(request("PATCH", "/api/v1/services/" + service.id + "/status", {
    status: "completed",
  }, customer.accessToken), 204, "customer complete service");

  const conversation = expectStatus(request("POST", "/api/v1/conversations", {
    requestId: createdRequest.id,
  }, customer.accessToken), 201, "create conversation");
  if (!conversation.id) abort("Conversation missing id");
  const message = expectStatus(request("POST", "/api/v1/conversations/" + conversation.id + "/messages", {
    body: "Transactional load-test message",
  }, customer.accessToken), 201, "send message");
  if (!message.id) abort("Message missing id");

  const review = expectStatus(request("POST", "/api/v1/reviews", {
    serviceId: service.id, rating: 5, comment: "Isolated transactional load-test review",
  }, customer.accessToken), 201, "submit review");
  if (!review.id) abort("Review missing id");

  completed.add(1);
  failures.add(0);
  duration.add(Date.now() - started);
  sleep(0.2);
}

export function handleSummary(data) {
  return {
    "/tmp/amal-transaction-load-summary.json": JSON.stringify({
      metrics: data.metrics,
      root_group: data.root_group,
    }, null, 2),
  };
}
