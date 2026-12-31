import { defineConfig } from "@playwright/test";

// Expects the server with the web app on port 5070.
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: process.env.E2E_URL ?? "http://localhost:5070", viewport: { width: 390, height: 844 }, actionTimeout: 15_000, trace: "retain-on-failure" },
});
