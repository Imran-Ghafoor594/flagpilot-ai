import { test, expect } from "@playwright/test";

test("operator controls, mobile navigation and request boundaries", async ({
  page,
  request,
}) => {
  if (
    process.env.FLAGPILOT_TEST_INSTANCE !== "isolated" ||
    process.env.FLAGSMITH_PROJECT !== "FlagPilot Demo"
  )
    throw Error("Isolated local demo required");
  const token = process.env.FLAGPILOT_TOKEN!;
  const health = { op: "health" };
  expect((await request.post("/api/control", { data: health })).status()).toBe(
    401,
  );
  expect(
    (
      await request.post("/api/control", {
        data: health,
        headers: {
          authorization: "Bearer " + token,
          origin: "https://example.invalid",
        },
      })
    ).status(),
  ).toBe(403);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const nav = (name: string) =>
    page.getByRole("navigation").getByRole("button", { name, exact: true });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const fits = async () =>
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  await page.keyboard.press("Tab");
  await expect(nav("Overview")).toBeFocused();
  await page.getByLabel("Operator token").fill("invalid");
  await button("Connect").click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Operator credentials required",
  );
  await button("Retry").click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await nav("Connection settings").click();
  await page.getByLabel("Operator token").fill(token);
  await button("Connect").click();
  await expect(page.locator("pre")).toContainText("FlagPilot Demo");
  await page.getByLabel("Demo identity").selectOption("demo-member");
  await button("Evaluate current flags").click();
  await expect(page.locator("pre")).toContainText("demo-member");
  await nav("Environment comparison").click();
  await page.getByLabel("Compare with").selectOption("Development");
  await page.getByLabel("Search flags").fill("experimental");
  await page.getByLabel("Differences only").check();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  if (await button("Acknowledge").count()) await button("Acknowledge").click();
  await expect(page.locator("tbody")).toContainText("acknowledged");
  await fits();
  await nav("Snapshots").click();
  await page
    .getByRole("combobox", { name: "Environment", exact: true })
    .selectOption("Staging");
  for (let i = 0; i < 2; i++) {
    await expect(button("Capture current configuration")).toBeEnabled();
    const count = await page.locator(".card code").count();
    await button("Capture current configuration").click();
    await expect(page.locator(".card code")).toHaveCount(count + 1);
  }
  await nav("Flag history").click();
  await page.getByLabel("Earlier snapshot").selectOption({ index: 2 });
  await page.getByLabel("Later snapshot").selectOption({ index: 1 });
  await button("Compare snapshots").click();
  await expect(page.locator("tbody")).toContainText("Aligned");
  await nav("Incident timeline").click();
  await page
    .getByRole("combobox", { name: "Environment", exact: true })
    .selectOption("Demo Production");
  await button("Refresh observations").click();
  await page.locator("summary").first().click();
  await expect(page.locator("details[open] pre").first()).toBeVisible();
  await fits();
  await nav("CLI documentation").click();
  await expect(page.locator("pre")).toContainText("npm run cli");
  await nav("Connection settings").click();
  await button("Disconnect").click();
  await expect(page.getByLabel("Operator token")).toBeVisible();
  await page.goto("http://127.0.0.1:3001");
  await page.getByLabel("Demo identity").selectOption("demo-member");
  await button("Place demo order").click();
  await expect(page.getByRole("status")).toContainText("Demo order completed");
  await fits();
});
