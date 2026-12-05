import assert from "node:assert/strict";
import { test } from "node:test";
import { pingAfterDeployment } from "./indexnow-after-deploy.mjs";

const base = { baseUrl: "https://www.bojo24.kr", token: "mock-only", revision: "a".repeat(40), attempts: 1 };
const json = (status, body) => Response.json(body, { status });

for (const status of [308, 404, 409]) {
  test(`does not POST when readiness replies ${status}`, async () => {
    const calls = [];
    const result = await pingAfterDeployment({ ...base, fetchImpl: async (url) => {
      calls.push(url);
      return json(status, { ready: false });
    }});
    assert.equal(result.skipped, true);
    assert.deepEqual(calls, ["https://www.bojo24.kr/api/indexnow/readiness"]);
  });
}

test("distinguishes partial acceptance from success", async () => {
  const fake = async (_url, options) => options.method !== "POST"
    ? json(200, { ready: true })
    : json(207, { ok: false, results: [{ status: 200 }, { status: 429 }] });
  await assert.rejects(pingAfterDeployment({ ...base, fetchImpl: fake }), /not fully accepted/);
});

test("probes revision before POST and requires all engine statuses", async () => {
  const calls = [];
  const result = await pingAfterDeployment({ ...base, fetchImpl: async (url, options) => {
    calls.push([url, options.method ?? "GET", options.headers["x-bojo24-expected-revision"]]);
    if (options.method !== "POST") return json(200, { ready: true });
    return json(200, { ok: true, results: [{ status: 200 }, { status: 202 }] });
  }});
  assert.deepEqual(calls.map((entry) => entry.slice(1)), [["GET", base.revision], ["POST", base.revision]]);
  assert.deepEqual(result, { skipped: false, statuses: [200, 202] });
});

test("does not fall back to the legacy endpoint during rollback", async () => {
  const calls = [];
  const result = await pingAfterDeployment({ ...base, fetchImpl: async (url, options) => {
    calls.push(url);
    return options.method === "POST" ? json(404, {}) : json(200, { ready: true });
  }});
  assert.equal(result.skipped, true);
  assert.deepEqual(calls, [
    "https://www.bojo24.kr/api/indexnow/readiness",
    "https://www.bojo24.kr/api/indexnow/readiness",
  ]);
});

test("uses the canonical apex origin unless configured otherwise", async () => {
  const calls = [];
  const result = await pingAfterDeployment({ ...base, baseUrl: undefined, fetchImpl: async (url, options) => {
    calls.push([url, options.redirect]);
    return json(409, { ready: false });
  }});
  assert.equal(result.skipped, true);
  assert.deepEqual(calls, [["https://bojo24.kr/api/indexnow/readiness", "manual"]]);
});
