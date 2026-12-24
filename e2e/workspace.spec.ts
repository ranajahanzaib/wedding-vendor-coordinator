import { expect, test } from "@playwright/test";
test("demo sign-in and operational navigation", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Olivia & James" }),
  ).toBeVisible();
  const toggle = page.getByRole("button", { name: "Toggle navigation" });
  const vendors = page.getByRole("link", { name: "Vendors", exact: true });
  if (!(await vendors.isVisible())) await toggle.click();
  await vendors.click();
  await expect(
    page.getByRole("heading", { name: "Vendor directory" }),
  ).toBeVisible();
  await expect(
    page.getByRole("table", { name: "Vendor directory" }),
  ).toBeVisible();
  await expect(page.getByText("Juniper Table Catering")).toBeVisible();
});
test("quote entry exposes pricing components", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Olivia & James" }),
  ).toBeVisible();
  const quotes = page.getByRole("link", { name: "Quotes", exact: true });
  if (!(await quotes.isVisible()))
    await page.getByRole("button", { name: "Toggle navigation" }).click();
  await quotes.click();
  await page.getByRole("button", { name: "Add quote" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Add component" }).click();
  await expect(page.getByLabel("Pricing model")).toHaveCount(2);
});
test("all workspace sections render their primary content", async ({
  page,
}) => {
  const pages = [
    ["vendors", "Vendor directory"],
    ["quotes", "Quotes records"],
    ["comparison", "Comparison"],
    ["simulator", "Guest scenario"],
    ["budget", "Budget summary"],
    ["payments", "Payments records"],
    ["timeline", "Chronological agenda"],
    ["conflicts", "Scheduling findings"],
    ["coordination", "Coordination records"],
    ["documents", "Export documents"],
    ["activity", "Workspace history"],
    ["settings", "Event settings"],
    ["account", "Demo Coordinator"],
  ];
  for (const [route, heading] of pages) {
    await page.goto("/" + route + "?event=demo-wedding");
    await expect(
      page.getByRole("heading", { name: heading, exact: true }),
    ).toBeVisible();
  }
});

test("timeline switches between agenda and schedule", async ({ page }) => {
  await page.goto("/timeline?event=demo-wedding");
  await expect(
    page.getByRole("heading", { name: "Chronological agenda" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Schedule", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Schedule view" }),
  ).toBeVisible();
  await page.getByLabel("Zoom").selectOption("200");
  await page.getByRole("button", { name: "Agenda", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Chronological agenda" }),
  ).toBeVisible();
});
