import { defineConfig } from "@playwright/test";

const baseURL = process.env.LEARNING_E2E_BASE_URL;
if (!baseURL) throw new Error("LEARNING_E2E_BASE_URL is required.");

const target = new URL(baseURL);
const productionHosts = new Set(["nova-admin-management-panel.amsisu-aegis.workers.dev"]);
const isLocalTarget = target.hostname === "localhost" || target.hostname === "127.0.0.1";
const allowedHost = process.env.LEARNING_E2E_ALLOWED_HOST?.trim().toLowerCase();

if (productionHosts.has(target.hostname.toLowerCase())) {
  throw new Error("Refusing to run E2E tests against the production Nova Admin Panel.");
}
if (target.username || target.password || target.search || target.hash || target.pathname !== "/") {
  throw new Error("E2E target must be an origin only; credentials, path, query and fragment are forbidden.");
}
if (target.protocol !== "https:" && !isLocalTarget) {
  throw new Error("E2E target must use HTTPS unless it is localhost.");
}
if (!isLocalTarget && (!allowedHost || target.hostname.toLowerCase() !== allowedHost)) {
  throw new Error("E2E target hostname must exactly match LEARNING_E2E_ALLOWED_HOST.");
}

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: target.origin,
    browserName: "chromium",
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
});
