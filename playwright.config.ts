import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90000,
  workers: 1,
  use: {
    video: process.env.GITHUB_ACTIONS === "true" ? "on" : "off",
    trace: "off",
    baseURL: "http://127.0.0.1:3000",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  reporter: process.env.GITHUB_ACTIONS === "true"
    ? [["junit", {outputFile: process.env.RUNNER_TEMP + "/browser.xml"}]]
    : "list",
});
