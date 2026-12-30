import { expect, test } from "@playwright/test";

test("the text view works without WebGL and resets when the file count changes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    Object.defineProperty(window, "WebGL2RenderingContext", {
      value: undefined,
    });
  });
  await page.goto("/demo");
  const tabs = page.getByRole("group", { name: "View", exact: true });
  const link = page.getByRole("link", { name: "View project on GitHub" });
  expect(
    await tabs.evaluate((element) => element.getBoundingClientRect().right),
  ).toBe(
    await link.evaluate((element) => element.getBoundingClientRect().right),
  );
  await expect(page.getByRole("status")).toContainText("3D is unavailable");
  await expect(page.getByRole("button", { name: "3D city" })).toBeDisabled();
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByRole("button", { name: "5,000" }).click();
  await page.getByRole("button", { name: "Next" }).press("Enter");
  await expect(page.getByText("26–50 of 5,000 files")).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(26);
  await expect(page.getByRole("cell", { name: /file-26\./ })).toBeVisible();
  await page.getByRole("button", { name: "100", exact: true }).click();
  await expect(page.getByText("1–25 of 100 files")).toBeVisible();
  await expect(page.getByRole("button", { name: "Previous" })).toBeDisabled();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});

test("the full-width benchmark canvas keeps the first drag after leaving the sample", async ({
  page,
}) => {
  const width = 1440;
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/demo");
  await expect(page.locator(".roof-labels span:visible")).toHaveCount(5);
  const canvas = page.locator("canvas[tabindex]");
  await expect(canvas).not.toHaveAttribute("width", String(width));
  await page.getByRole("button", { name: "100", exact: true }).click();
  await expect(canvas).toHaveAttribute("width", String(width));
  await page.mouse.move(720, 450);
  await page.mouse.down();
  try {
    const center = () =>
      page.screenshot({ clip: { x: 600, y: 320, width: 240, height: 220 } });
    const before = await center();
    await page.mouse.move(810, 450, { steps: 5 });
    await expect.poll(async () => (await center()).equals(before)).toBe(false);
    const midway = await center();
    await page.mouse.move(900, 450, { steps: 5 });
    await expect.poll(async () => (await center()).equals(midway)).toBe(false);
  } finally {
    await page.mouse.up();
  }
});

test("one instanced draw covers every file and camera commands redraw on demand", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.addInitScript(() => {
    // Keep the original method's receiver when intercepting draws across remounts.
    const gl: {
      drawElementsInstanced: (
        this: WebGL2RenderingContext,
        ...args: Parameters<WebGL2RenderingContext["drawElementsInstanced"]>
      ) => void;
    } = WebGL2RenderingContext.prototype;
    const draw = gl.drawElementsInstanced;
    gl.drawElementsInstanced = function (...args) {
      draw.apply(this, args);
      if (this.canvas instanceof HTMLCanvasElement) {
        const data = this.canvas.dataset;
        data.instances = String(args[4]);
        data.draws = String(Number(data.draws ?? 0) + 1);
      }
    };
  });
  await page.goto("/demo");
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("data-instances", "5");
  await page.getByRole("button", { name: "1,000", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-instances", "1000");
  await page.getByRole("button", { name: "5,000" }).click();
  await expect(canvas).toHaveAttribute("data-instances", "5000");
  await page.getByRole("button", { name: "100", exact: true }).click();
  await expect(canvas).toHaveAttribute("data-instances", "100");
  for (const name of ["Rotate 30°", "Zoom in", "Zoom out", "Reset view (R)"]) {
    const before = await canvas.getAttribute("data-draws");
    await page.getByRole("button", { name }).press("Enter");
    await expect.poll(() => canvas.getAttribute("data-draws")).not.toBe(before);
  }
  await page.getByRole("button", { name: "File list" }).click();
  await expect(canvas).toHaveCount(0);
  await expect(page.getByText("1–25 of 100 files")).toBeVisible();
  await page.getByRole("button", { name: "3D city" }).click();
  await expect(canvas).toHaveAttribute("data-instances", "100");
  await canvas.evaluate((element) => {
    if (!(element instanceof HTMLCanvasElement)) throw Error("Missing canvas");
    const extension = element
      .getContext("webgl2")
      ?.getExtension("WEBGL_lose_context");
    if (!extension) throw Error("Missing WebGL context loss simulator");
    extension.loseContext();
  });
  await expect(page.getByRole("status")).toContainText("3D is unavailable");
  await expect(page.getByText("1–25 of 100 files")).toBeVisible();
  expect(errors).toEqual([]);
});
