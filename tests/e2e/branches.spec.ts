import { expect, test, type Page, type Route } from "@playwright/test";

const url = "/explore?url=sample/counter";
const api = "https://api.github.com/repos/sample/counter";
const metadata = {
  full_name: "sample/counter",
  private: false,
  default_branch: "main",
};
const pageOne = "/branches?per_page=30&page=1";
const pageTwo = "/branches?per_page=30&page=2";
const treeUrl = (id: string) => "/git/trees/" + id.repeat(40) + "?recursive=1";
const head = (name: string, id: string) => ({
  name,
  commit: { sha: id.repeat(40), commit: { tree: { sha: id.repeat(40) } } },
});
const tree = (id: string) => ({
  sha: id.repeat(40),
  truncated: false,
  tree: [],
});

function respond(
  route: Route,
  json: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return route.fulfill({
    json,
    status,
    headers: {
      "access-control-allow-origin": "*",
      "access-control-expose-headers":
        "link, x-ratelimit-remaining, retry-after",
      "x-ratelimit-remaining": "58",
      ...headers,
    },
  });
}

async function github(
  page: Page,
  handle: (route: Route, path: string) => Promise<void>,
) {
  const paths: string[] = [];
  await page.route(
    (u) => u.hostname !== "127.0.0.1",
    async (route) => {
      const request = route.request();
      expect(request.method()).toBe("GET");
      expect(request.url().startsWith(api)).toBe(true);
      const path = request.url().slice(api.length);
      paths.push(path);
      await handle(route, path);
    },
  );
  return paths;
}

const picker = (page: Page) => page.getByRole("button", { name: /^Branch / });
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

function initial(route: Route, path: string) {
  if (!path) return respond(route, metadata);
  if (path === "/branches/main") return respond(route, head("main", "a"));
  if (path === treeUrl("a")) return respond(route, tree("a"));
  throw Error("Unexpected path " + path);
}

test("paging is lazy, ordered, deduplicated and retryable from the keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  let attempts = 0;
  const paths = await github(page, (route, path) => {
    if (path === pageOne)
      return respond(route, [{ name: "next" }, { name: "main" }], 200, {
        link: '<https://example.test/page/2>; rel="next"',
      });
    if (path === pageTwo) {
      if (++attempts === 1) return respond(route, {}, 503);
      return respond(route, [{ name: "next" }, { name: "release/v1" }]);
    }
    if (path === "/branches/release%2Fv1")
      return respond(route, head("release/v1", "b"));
    if (path === treeUrl("b")) return respond(route, tree("b"));
    return initial(route, path);
  });
  await page.goto(url);
  await expect(page.getByText("aaaaaaa")).toBeVisible();
  expect(paths).toEqual(["", "/branches/main", treeUrl("a")]);
  await picker(page).press("Enter");
  const list = page.getByRole("region", { name: "Branches" });
  await expect(list.getByRole("button").first()).toContainText("main");
  await button(page, "Load more branches").press("Enter");
  await expect(list.getByRole("alert")).toBeVisible();
  await expect(button(page, "next")).toHaveCount(1);
  await button(page, "Retry branches").press("Enter");
  await expect(button(page, "release/v1")).toBeFocused();
  await expect(button(page, "next")).toHaveCount(1);
  await expect(list.getByRole("button")).toHaveCount(3);
  await button(page, "release/v1").press("Escape");
  await expect(picker(page)).toBeFocused();
  await picker(page).press("Enter");
  await button(page, "release/v1").press("Enter");
  await expect(picker(page)).toBeFocused();
  await expect(
    page.getByRole("link", { name: "Commit bbbbbbb" }),
  ).toHaveAttribute(
    "href",
    "https://github.com/sample/counter/commit/" + "b".repeat(40),
  );
  expect(paths.slice(3)).toEqual([
    pageOne,
    pageTwo,
    pageTwo,
    "/branches/release%2Fv1",
    treeUrl("b"),
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test("a stale tree cannot replace a faster branch, even if the transport ignores abort", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      if (typeof input !== "string" || !input.includes("bbbbbbbb"))
        return original(input, init);
      init?.signal?.addEventListener("abort", () => {
        document.body.dataset.cancelled = "true";
      });
      const result = await original(input, { ...init, signal: null });
      document.body.dataset.delivered = "true";
      return result;
    };
  });
  let delayed: Route | undefined;
  const paths = await github(page, async (route, path) => {
    if (path === pageOne)
      return respond(route, [{ name: "slow" }, { name: "fast" }]);
    if (path === "/branches/slow") return respond(route, head("slow", "b"));
    if (path === treeUrl("b")) {
      delayed = route;
      return;
    }
    if (path === "/branches/fast") return respond(route, head("fast", "c"));
    if (path === treeUrl("c")) return respond(route, tree("c"));
    return initial(route, path);
  });
  await page.goto(url);
  await picker(page).click();
  await button(page, "slow").click();
  await expect(page.getByText(/Reading file tree at bbbbbbb/)).toBeVisible();
  await expect(page.getByText(/Previous preview/)).toContainText("main");
  await expect.poll(() => !!delayed).toBe(true);
  await picker(page).click();
  await button(page, "fast").click();
  await expect(page.getByText("ccccccc")).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-cancelled", "true");
  if (!delayed) throw Error("Missing delayed tree");
  await respond(delayed, tree("b"));
  await expect(page.locator("body")).toHaveAttribute("data-delivered", "true");
  await expect(page.getByText(/Pinned revision/)).toContainText("fast");
  await expect(page.getByText("ccccccc")).toBeVisible();
  expect(paths).toHaveLength(8);
});

test("cancel stops the pending tree, retry keeps the pin, and the branch list can be cancelled", async ({
  page,
}) => {
  let trees = 0,
    lists = 0;
  const paths = await github(page, async (route, path) => {
    if (path === treeUrl("a") && ++trees === 1) return;
    if (path === pageOne) {
      if (++lists === 1) return;
      return respond(route, [{ name: "removed" }]);
    }
    if (path === "/branches/removed") return respond(route, {}, 404);
    return initial(route, path);
  });
  await page.goto(url);
  await expect(page.getByRole("progressbar")).toHaveAttribute("value", "3");
  await expect.poll(() => trees).toBe(1);
  await button(page, "Cancel").click();
  await expect(page.getByText("Preview cancelled.")).toBeVisible();
  await button(page, "Retry").click();
  await expect(page.getByText("aaaaaaa")).toBeVisible();
  expect(paths).toEqual(["", "/branches/main", treeUrl("a"), treeUrl("a")]);
  await picker(page).click();
  await expect(page.getByText("Loading branches…")).toBeVisible();
  await expect(page.getByText(/Only the default/)).toHaveCount(0);
  await expect.poll(() => lists).toBe(1);
  await button(page, "Cancel").click();
  await picker(page).click();
  await button(page, "removed").click();
  await expect(page.getByRole("alert")).toContainText("Branch not found");
  await expect(page.getByText(/Previous preview/)).toContainText("main");
  await expect(page.getByText("aaaaaaa")).toBeVisible();
});

test("timeout stops the request and gives control back to the user", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(AbortSignal, "timeout", {
      value: () => {
        const controller = new AbortController();
        window.addEventListener(
          "test-timeout",
          () => controller.abort(new DOMException("Timed out", "TimeoutError")),
          { once: true },
        );
        return controller.signal;
      },
    });
  });
  const paths = await github(page, (route, path) =>
    paths.length === 1 ? Promise.resolve() : initial(route, path),
  );
  await page.goto(url);
  await expect.poll(() => paths.length).toBe(1);
  await page.evaluate(() => window.dispatchEvent(new Event("test-timeout")));
  await expect(page.getByRole("alert")).toContainText("30 seconds");
  await button(page, "Retry").click();
  await expect(page.getByText("aaaaaaa")).toBeVisible();
  expect(paths).toEqual(["", "", "/branches/main", treeUrl("a")]);
});

test("a refreshed quota clears the request warning without reporting a size error", async ({
  page,
}) => {
  const paths = await github(page, (route, path) => {
    if (path === treeUrl("a"))
      return respond(
        route,
        {
          ...tree("a"),
          tree: ["a", "b"].map((id) => ({
            path: id + ".ts",
            type: "blob",
            mode: "100644",
            sha: id.repeat(40),
            size: 100,
          })),
        },
        200,
        { "x-ratelimit-remaining": "11" },
      );
    if (path === pageOne) return respond(route, [{ name: "main" }]);
    return initial(route, path);
  });
  await page.goto(url);
  await expect(page.getByText(/GitVerse can use 1 more/)).toBeVisible();
  await picker(page).click();
  await expect(page.getByText(/Only the default/)).toBeVisible();
  await expect(
    page.getByText(/GitVerse can use|exceed the download size/),
  ).toHaveCount(0);
  await expect(page.getByText("aaaaaaa")).toBeVisible();
  expect(paths).toHaveLength(4);
});

test("the quota reserve without a reset date stops further reads", async ({
  page,
}) => {
  const paths = await github(page, (route) =>
    respond(route, metadata, 200, { "x-ratelimit-remaining": "10" }),
  );
  await page.goto(url);
  await expect(page.getByRole("alert")).toContainText(
    "Start a new preview later",
  );
  await expect(button(page, "Retry")).toHaveCount(0);
  expect(paths).toEqual([""]);
});

for (const [status, message, expected] of [
  [403, "Forbidden", "denied access"],
  [409, "Git Repository is empty.", "no commits"],
  [429, "Slow down", "request limit reached"],
] as const) {
  test(`displays ${expected} without automatic retries`, async ({ page }) => {
    const paths = await github(page, (route) =>
      respond(
        route,
        { message },
        status,
        status === 429 ? { "retry-after": "180" } : {},
      ),
    );
    await page.goto(url);
    const alert = page.getByRole("alert");
    await expect(alert).toContainText(expected);
    if (status === 429) {
      await expect(alert).toContainText("Retry after");
      await expect(button(page, "Retry")).toBeDisabled();
    }
    expect(paths).toEqual([""]);
  });
}
