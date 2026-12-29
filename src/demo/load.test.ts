import { expect, test } from "vitest";
import { loadProject } from "./load";

test("the sample joins sorted snapshot paths to their own source metrics", () => {
  const { snapshot, city } = loadProject("core");
  expect(snapshot?.revision).toEqual({
    repository: "demo/counter",
    id: "core-v1",
  });
  expect(
    city.buildings.map(({ path, lines, functions }) => [
      path,
      lines,
      functions,
    ]),
  ).toEqual([
    ["config.ts", 7, 1],
    ["lonely.ts", 1, 0],
    ["main.ts", 4, 0],
    ["store.ts", 11, 2],
    ["view.ts", 5, 1],
  ]);
  expect(city.buildings.map((b) => b.path)).toEqual(
    snapshot?.files.map((file) => file.id),
  );
  expect(city.buildings.every((b) => !("source" in b))).toBe(true);
});

test.each(["alias", "missing"] as const)(
  "the %s revision preserves lots and reports its own coverage",
  (variant) => {
    const { snapshot, city } = loadProject(variant);
    expect(snapshot?.coverage).toMatchObject({
      knownFiles: 6,
      parsed: 6,
      complete: variant === "alias",
      unresolved: Number(variant === "missing"),
    });
    expect(city.buildings).toEqual(
      expect.arrayContaining([...loadProject("core").city.buildings]),
    );
    expect(city.buildings).toContainEqual(
      expect.objectContaining({
        path: variant + ".js",
        type: "js",
        functions: 0,
      }),
    );
    expect(new Set(city.buildings.map((b) => [b.x, b.z].join(","))).size).toBe(
      6,
    );
  },
);
