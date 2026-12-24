import { chromium } from "@playwright/test";
import "dotenv/config";
import { mkdir } from "node:fs/promises";

const base =
  process.env.PLAYWRIGHT_BASE_URL ??
  process.env.BETTER_AUTH_URL ??
  "http://localhost:3000";
const password = process.env.DEMO_PASSWORD;
if (!password || !["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("A local demo server and DEMO_PASSWORD are required.");
await mkdir("docs/screenshots", { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 2,
  });
  await page.goto(base);
  await page.getByLabel("Email", { exact: true }).fill("demo@thirteen.local");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("heading", { name: "Olivia & James" }).waitFor();
  const capture = async (name: string) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: "docs/screenshots/" + name + ".png",
      animations: "disabled",
    });
  };
  await page.goto(base + "/?event=demo-wedding");
  await page.getByRole("heading", { name: "Planning overview" }).waitFor();
  await capture("overview");
  for (const [route, heading] of [
    ["vendors", "Vendor directory"],
    ["comparison", "Comparison"],
    ["simulator", "Guest scenario"],
    ["budget", "Budget summary"],
    ["timeline", "Chronological agenda"],
    ["conflicts", "Scheduling findings"],
  ]) {
    await page.goto(base + "/" + route + "?event=demo-wedding");
    await page.getByRole("heading", { name: heading, exact: true }).waitFor();
    if (route === "comparison")
      await page
        .getByLabel("Vendor category")
        .selectOption({ label: "Catering" });
    await capture(route);
  }
  await page.getByRole("link", { name: "Timeline", exact: true }).click();
  await page.getByRole("button", { name: "Schedule", exact: true }).click();
  await page.getByRole("heading", { name: "Schedule view" }).waitFor();
  await capture("timeline-schedule");
  console.log("Captured the local demonstration workspace.");
} finally {
  await browser.close();
}
