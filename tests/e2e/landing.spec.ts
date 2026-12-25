import { expect, test } from "@playwright/test";

test("the landing page loads and its repository link is keyboard accessible", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL("/");
  await expect(page).toHaveTitle("GitVerse");
  await expect(
    page.getByRole("heading", { name: "GitVerse", level: 1 }),
  ).toBeVisible();

  const link = page.getByRole("link", { name: "View project on GitHub" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute(
    "href",
    "https://github.com/NikolaBudalic/gitverse",
  );
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  expect(errors).toEqual([]);
});
