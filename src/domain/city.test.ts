import { expect, test } from "vitest";
import { generateCity, sizes } from "./city";

test.each(sizes)("places %i stable file paths on separate lots", (size) => {
  const city = generateCity(size);
  expect(generateCity(size)).toEqual(city);
  const { buildings, width, depth } = city;
  expect(buildings).toHaveLength(size);
  expect(new Set(buildings.map((b) => b.path)).size).toBe(size);
  expect(new Set(buildings.map((b) => [b.x, b.z].join(","))).size).toBe(size);
  expect(
    buildings.every(
      (b) =>
        Math.abs(b.x) + b.width / 2 < width / 2 &&
        Math.abs(b.z) + b.width / 2 < depth / 2 &&
        b.width >= 0.52 &&
        b.width <= 0.9 &&
        b.height > 0 &&
        b.height <= 11 &&
        b.path.endsWith("." + b.type),
    ),
  ).toBe(true);
  for (const [metric, dimension] of [
    ["lines", "height"],
    ["functions", "width"],
  ] as const) {
    const ordered = buildings.toSorted((a, b) => a[metric] - b[metric]);
    expect(
      ordered.every(
        (b, i) => b[dimension] >= (ordered[i - 1]?.[dimension] ?? 0),
      ),
    ).toBe(true);
  }
});
