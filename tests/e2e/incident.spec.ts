import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
test("operator investigates an injected failure and restores checkout", async ({
  page,
}) => {
  if (
    process.env.FLAGPILOT_TEST_INSTANCE !== "isolated" ||
    process.env.FLAGSMITH_PROJECT !== "FlagPilot Demo"
  )
    throw Error("Isolated local test instance required");
  const run = (script: string, ...args: string[]) =>
    execFileSync(
      process.execPath,
      ["--env-file-if-exists=.env", script, ...args],
      { stdio: "pipe" },
    );
  run("scripts/poll.ts", "--once");
  await page.goto("http://127.0.0.1:3001");
  await page.getByRole("button", { name: "Place demo order" }).click();
  await expect(page.getByRole("status")).toContainText("Demo order completed");
  run("scripts/scenario.ts", "--confirm");
  run("scripts/poll.ts", "--once");
  await page.getByRole("button", { name: "Place demo order" }).click();
  await expect(page.getByRole("status")).toContainText(
    "failure injection interrupted",
  );
  await page.goto("/");
  await page.getByLabel("Operator token").fill(process.env.FLAGPILOT_TOKEN!);
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.getByText("Tracked flags")).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("overview.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Incident timeline" }).click();
  await expect(
    page.getByText("checkout error", { exact: true }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Rollback review" }).click();
  await page.getByLabel("experimental_checkout", { exact: true }).check();
  await page.getByLabel("inject_checkout_failure", { exact: true }).check();
  await page.getByRole("button", { name: "Preview rollback" }).click();
  await expect(
    page.getByRole("heading", { name: "Approval for Demo Production" }),
  ).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("review.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Confirm selected rollback" }).click();
  await expect(page.locator("pre")).toContainText('"status": "verified"');
  await page.goto("http://127.0.0.1:3001");
  await page.getByRole("button", { name: "Place demo order" }).click();
  await expect(page.getByRole("status")).toContainText("Demo order completed");
});
