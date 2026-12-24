import { chromium } from "@playwright/test";
import "dotenv/config";
import { mkdir } from "node:fs/promises";
export default async function setup() {
  await mkdir("test-results", { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100");
  await page.getByLabel("Email", { exact: true }).fill("demo@thirteen.local");
  if (!process.env.DEMO_PASSWORD)
    throw Error("Set DEMO_PASSWORD in .env for browser tests.");
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.DEMO_PASSWORD);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("heading", { name: "Olivia & James" }).waitFor();
  await page.context().storageState({ path: "test-results/auth.json" });
  await browser.close();
}
