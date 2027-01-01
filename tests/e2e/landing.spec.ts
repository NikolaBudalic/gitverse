import { expect, test, type Page } from "@playwright/test";

function isExternal(url: URL) {
  return url.hostname !== "127.0.0.1" && url.hostname !== "localhost";
}

test("keyboard navigation opens the city without any external requests", async ({
  page,
}) => {
  const errors: string[] = [];
  const external: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(isExternal, async (route) => {
    external.push(route.request().url());
    await route.abort();
  });
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL("/");
  await expect(page).toHaveTitle("GitVerse");
  await expect(
    page.getByRole("heading", { name: /Explore your code/, level: 1 }),
  ).toBeVisible();
  const github = page.getByRole("link", { name: "View project on GitHub" });
  await expect(github).toHaveAttribute(
    "href",
    "https://github.com/NikolaBudalic/gitverse",
  );
  const demo = page.getByRole("link", { name: "Try Demo" });
  for (const control of [
    page.getByRole("link", { name: "Docs" }),
    github,
    page.getByRole("textbox", { name: "Public GitHub repository" }),
    page.getByRole("button", { name: "Explore Repository" }),
    demo,
  ]) {
    await page.keyboard.press("Tab");
    await expect(control).toBeFocused();
  }
  await expect(page.locator("canvas")).toHaveCount(0);
  const resources = await page.evaluate(() =>
    performance.getEntriesByType("resource").map((entry) => entry.name),
  );
  expect(
    resources.filter((url) =>
      /three-(core|webgl)|CityView|Workspace|RepositoryPreview/.test(url),
    ),
  ).toEqual([]);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/demo");
  await expect(page.locator(".roof-labels span:visible")).toHaveCount(5);
  expect(external).toEqual([]);
  await page.getByRole("link", { name: "GitVerse home" }).click();
  await expect(page).toHaveURL("/");
  expect(errors).toEqual([]);
});

test("the small-screen illustration works without WebGL or motion and stays within the viewport", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    Object.defineProperty(window, "WebGL2RenderingContext", {
      value: undefined,
    });
  });
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  const width = () => page.evaluate(() => document.documentElement.scrollWidth);
  expect(await width()).toBe(360);
  for (const [name, imports] of [
    ["main.ts", "view.ts, store.ts"],
    ["store.ts", "config.ts"],
    ["config.ts", "store.ts"],
  ] as const) {
    const pin = page.getByRole("button", { name, exact: true });
    await pin.press("Enter");
    const open = page.getByRole("button", { expanded: true });
    await expect(open).toContainText("Imports " + imports);
    const overlaps = await open.locator("small").evaluate((detail) => {
      const rect = detail.getBoundingClientRect();
      return [...document.querySelectorAll(".pin span, .example a")].some(
        (other) => {
          const box = other.getBoundingClientRect();
          return (
            rect.left < box.right &&
            rect.right > box.left &&
            rect.top < box.bottom &&
            rect.bottom > box.top
          );
        },
      );
    });
    expect(overlaps).toBe(false);
    expect(await width()).toBe(360);
  }
  await page.getByRole("button", { name: "Explore Repository" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await width()).toBe(360);
});

test("invalid form values and deep links stop before any GitHub read", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route(isExternal, async (route) => {
    requests.push(route.request().url());
    await route.abort();
  });
  await page.goto("/");
  const field = page.getByRole("textbox");
  for (const value of [
    "https://github.com.evil.test/sample/counter",
    "github.com/sample/counter/tree/main",
    "sample/counter?ref=main",
    "https://github.com/sample/../other/counter",
    "git@github.com:sample/counter.git",
    "http://github.com/sample/counter",
  ]) {
    await field.fill(value);
    await expect(field).toHaveAttribute("aria-invalid", "false");
    await page.getByRole("button", { name: "Explore Repository" }).click();
    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toHaveAccessibleDescription(/Enter owner\/repo/);
    await expect(page).toHaveURL("/");
  }
  for (const query of [
    "url=https://github.com/sample/..",
    "url=sample%2Fcounter%252Fother",
    "url=sample/counter&url=other/project",
  ]) {
    await page.goto("/explore?" + query);
    await expect(page.getByRole("alert")).toContainText(
      "owner/repo or a GitHub URL",
    );
  }
  expect(requests).toEqual([]);
});

for (const [address, outcome] of [
  ["sample/counter", "complete"],
  ["github.com/sample/counter.git", "partial"],
  ["https://github.com/sample/counter.git/", "limited"],
] as const) {
  test(`${address} reaches the same pinned metadata endpoints (${outcome})`, async ({
    page,
  }) => {
    const paths: string[] = [];
    const base = "https://api.github.com/repos/sample/counter";
    const tree = "b".repeat(40);
    const replies = [
      { full_name: "sample/counter", private: false, default_branch: "main" },
      {
        name: "main",
        commit: { sha: "a".repeat(40), commit: { tree: { sha: tree } } },
      },
      {
        sha: tree,
        truncated: outcome === "partial",
        tree: [
          {
            type: "blob",
            mode: "100644",
            path: "main.ts",
            sha: "c".repeat(40),
            size: 123,
          },
        ],
      },
    ];
    await page.route(isExternal, async (route) => {
      paths.push(route.request().url());
      await route.fulfill({
        json: replies[paths.length - 1],
        headers: {
          "x-ratelimit-remaining":
            outcome === "limited" && paths.length === 3 ? "10" : "59",
          "access-control-allow-origin": "*",
          "access-control-expose-headers": "x-ratelimit-remaining",
        },
      });
    });
    await page.goto("/");
    const field = page.getByRole("textbox");
    await field.fill(address);
    await field.press("Enter");
    await expect(page).toHaveURL("/explore?url=sample/counter");
    await expect(
      page.getByRole("heading", { name: "sample/counter" }),
    ).toBeVisible();
    await expect(page.getByText("aaaaaaa")).toBeVisible();
    if (outcome === "partial") {
      await expect(page.getByText("At least 1")).toBeVisible();
      await expect(
        page.getByText("Partial tree.", { exact: false }),
      ).toBeVisible();
    } else if (outcome === "limited") {
      await expect(page.getByText(/GitVerse can use 0 more/)).toBeVisible();
    } else {
      await expect(page.getByText("123", { exact: true })).toBeVisible();
      await expect(page.locator(".notice")).toHaveCount(0);
    }
    expect(paths).toEqual([
      base,
      base + "/branches/main",
      base + "/git/trees/" + tree + "?recursive=1",
    ]);
  });
}
async function mockMissingRepository(page: Page) {
  const requests: string[] = [];
  await page.route(isExternal, async (route) => {
    requests.push(route.request().url());
    await route.fulfill({
      status: 404,
      json: { message: "Not Found" },
      headers: { "access-control-allow-origin": "*" },
    });
  });
  return requests;
}

test("a saved HTTPS link still opens the same repository", async ({ page }) => {
  const requests = await mockMissingRepository(page);
  const query = new URLSearchParams({
    url: "https://github.com/sample/counter",
  });
  await page.goto("/explore?" + query.toString());
  await expect(page.getByRole("alert")).toContainText("Repository not found");
  expect(requests).toEqual(["https://api.github.com/repos/sample/counter"]);
});

test("the example link reports GitHub failure without automatic retries", async ({
  page,
}) => {
  const requests = await mockMissingRepository(page);
  await page.goto("/");
  await page.getByRole("link", { name: "NikolaBudalic/gitverse" }).click();
  await expect(page.getByRole("alert")).toContainText("Repository not found");
  expect(requests).toEqual([
    "https://api.github.com/repos/NikolaBudalic/gitverse",
  ]);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("alert")).toContainText("Repository not found");
  expect(requests).toHaveLength(2);
});
