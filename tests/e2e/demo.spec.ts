import { expect, test } from "@playwright/test";

test("a roof selects the matching path across loads and clears the old highlight", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const canvas = page.locator("canvas[tabindex]");
  const details = page.getByRole("region", { name: "File details" });
  await expect(canvas).toBeVisible();
  await expect(page.locator(".roof-labels span:visible")).toHaveCount(5);

  // Interior points of the five roofs at the default camera. These hits don't
  // depend on instance order or get the expected path from the renderer.
  const roof = () =>
    page.screenshot({ clip: { x: 412, y: 191, width: 28, height: 18 } });
  const original = await roof();
  for (const [x, y, path] of [
    [425, 212, "config.ts"],
    [220, 404, "main.ts"],
    [561, 343, "store.ts"],
    [890, 390, "view.ts"],
    [696, 658, "lonely.ts"],
  ] as const) {
    await page.mouse.click(x, y);
    await expect(details.getByRole("heading", { name: path })).toBeVisible();
    await expect(
      page.getByRole("button", { name: path, pressed: true }),
    ).toBeVisible();
    await expect(page.locator(".roof-labels .chosen")).toHaveText(path);
    if (path === "config.ts") {
      await expect(details).toContainText("store.ts, view.ts");
      await expect
        .poll(async () => (await roof()).equals(original))
        .toBe(false);
    }
  }
  await page.mouse.click(425, 212);
  await page.getByRole("button", { name: "Reload sample" }).click();
  await expect(details).toHaveCount(0);
  await expect(page.locator(".roof-labels .chosen")).toHaveCount(0);
  await expect.poll(async () => (await roof()).equals(original)).toBe(true);

  await page.mouse.click(425, 212);
  await expect(details).toBeVisible();
  await page.getByLabel("Sample revision").selectOption("alias");
  await expect(details).toHaveCount(0);
  await expect(page.locator(".roof-labels span:visible")).toHaveCount(6);
  await expect(page.locator(".roof-labels .chosen")).toHaveCount(0);
  await page.mouse.click(425, 212);
  await expect(details.getByRole("heading", { level: 3 })).toHaveText(
    "config.ts",
  );
  await expect(details).toContainText("alias.js, store.ts, view.ts");
  await page.keyboard.press("Escape");
  await expect(details).toHaveCount(0);

  await page.mouse.move(560, 350);
  await page.mouse.down();
  await page.mouse.move(608, 380, { steps: 4 });
  await page.mouse.up();
  await expect(details).toHaveCount(0);
});

test("keyboard selection survives view changes but never crosses datasets", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "File list" }).click();
  await page.getByRole("button", { name: "store.ts" }).press("Enter");
  const details = page.getByRole("region", { name: "File details" });
  await expect(details.getByRole("heading", { level: 3 })).toHaveText(
    "store.ts",
  );
  await expect(details.locator("dd")).toHaveText(["11", "2"]);
  await page.getByRole("button", { name: "3D city" }).click();
  await expect(page.locator(".roof-labels .chosen")).toHaveText("store.ts");
  await page.getByRole("button", { name: "100", exact: true }).click();
  await expect(details).toHaveCount(0);
  await page.getByRole("button", { name: "Demo" }).click();
  await expect(page.locator(".roof-labels span:visible")).toHaveCount(5);
  await expect(page.locator(".roof-labels .chosen")).toHaveCount(0);
  await expect(details).toHaveCount(0);
});

test("a small screen shows the file path and identifies a partial snapshot", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto("/");
  const controls = page.getByLabel("Sample revision");
  const tag = page.locator(".roof-labels").getByText("config.ts");
  await expect(page.locator("canvas[tabindex]")).toBeVisible();
  await expect(tag).toBeVisible();
  const label = await tag.boundingBox();
  const toolbar = await controls.boundingBox();
  if (!label || !toolbar) throw Error("Sample not visible");
  expect(label.y).toBeGreaterThan(toolbar.y + toolbar.height);
  await page.mouse.click(
    label.x + label.width / 2,
    label.y + label.height + 24,
  );
  const details = page.getByRole("region", { name: "File details" });
  await expect(
    details.getByRole("heading", { name: "config.ts" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close file details" }).click();
  await expect(details).toHaveCount(0);
  await controls.selectOption("missing");
  await expect(page.getByText(/Partial.*1 unresolved/)).toBeVisible();
  await page.getByRole("button", { name: "File list" }).click();
  await page.getByRole("button", { name: "missing.js" }).click();
  await expect(
    details.getByRole("heading", { name: "missing.js" }),
  ).toBeVisible();
  await expect(details).toContainText("./absent");
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});
test("the sample inspector also works without graphics or remote requests", async ({
  page,
}) => {
  const remote: string[] = [];
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1") return route.continue();
    remote.push(url.hostname);
    return route.abort();
  });
  await page.addInitScript(() => {
    Object.defineProperty(window, "WebGL2RenderingContext", {
      value: undefined,
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "lonely.ts" }).click();
  const details = page.getByRole("region", { name: "File details" });
  await expect(details.getByRole("heading", { level: 3 })).toHaveText(
    "lonely.ts",
  );
  await expect(details.locator("dd")).toHaveText(["1", "0"]);
  await page.getByLabel("Sample revision").selectOption("missing");
  await expect(details).toHaveCount(0);
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(remote).toEqual([]);
});
