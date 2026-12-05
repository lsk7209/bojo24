import { pathToFileURL } from "node:url";

const ALLOWED_ORIGINS = new Set(["https://bojo24.kr", "https://www.bojo24.kr"]);

export async function pingAfterDeployment({
  baseUrl = "https://bojo24.kr", token, revision, fetchImpl = fetch, attempts = 6,
  pause = () => new Promise((resolve) => setTimeout(resolve, 10_000)),
}) {
  const origin = new URL(baseUrl).origin;
  if (!ALLOWED_ORIGINS.has(origin)) throw new Error("IndexNow target must be the production domain");
  if (!/^[a-f0-9]{40}$/.test(revision ?? "")) throw new Error("Full commit SHA is required");
  if (!token) return { skipped: true, reason: "IndexNow token is not configured" };
  const headers = {
    Authorization: `Bearer ${token}`,
    "x-bojo24-expected-revision": revision,
  };
  const opts = { headers, redirect: "manual", cache: "no-store" };
  let verified = false;
  for (let i = 0; i < attempts; i++) {
    try {
      const resp = await fetchImpl(`${origin}/api/indexnow/readiness`, {
        ...opts, signal: AbortSignal.timeout(5_000),
      });
      if (resp.status === 401 || resp.status === 403) throw new Error("IndexNow readiness authorization failed");
      if (resp.status === 200 && (await resp.json())?.ready === true) {
        verified = true;
        break;
      }
    } catch (error) {
      if (error instanceof Error && error.message === "IndexNow readiness authorization failed") throw error;
    }
    if (i + 1 < attempts) await pause();
  }
  if (!verified) return { skipped: true, reason: "Production did not verify this commit; no URLs submitted" };

  const response = await fetchImpl(`${origin}/api/indexnow/readiness`, {
    ...opts,
    method: "POST",
    signal: AbortSignal.timeout(20_000),
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ urls: ["/", "/benefit", "/startup", "/blog"].map((path) => `${origin}${path}`) }),
  });
  if (response.status === 404 || response.status === 409) return { skipped: true, reason: "Deployment changed before submission" };
  const data = await response.json().catch(() => null);
  const results = Array.isArray(data?.results) ? data.results : [];
  const statuses = results.map((result) => result.status);
  if (response.status !== 200 || data?.ok !== true || results.length === 0 ||
      !statuses.every((status) => status === 200 || status === 202)) {
    throw new Error(`IndexNow submission not fully accepted (HTTP ${response.status}; engine statuses: ${statuses.join(", ")})`);
  }
  return { skipped: false, statuses };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await pingAfterDeployment({
      baseUrl: process.env.INDEXNOW_SITE_URL || undefined,
      token: process.env.INDEXNOW_PING_SECRET,
      revision: process.env.GITHUB_SHA,
    });
    if (result.skipped) console.log(`::notice::IndexNow skipped: ${result.reason}`);
    else console.log(`IndexNow accepted by the configured engines: ${result.statuses.join(", ")}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "IndexNow failed");
    process.exitCode = 1;
  }
}
