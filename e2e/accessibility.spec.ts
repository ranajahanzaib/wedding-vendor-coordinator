import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
test("workspace and quote dialog have no automated WCAG A/AA violations", async ({
  page,
}) => {
  await page.goto("/");
  const scan = () =>
    new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
  expect((await scan()).violations).toEqual([]);
  await page.goto("/quotes?event=demo-wedding");
  await page.getByRole("button", { name: "Add quote" }).click();
  expect((await scan()).violations).toEqual([]);
});
