import { createSnapshot, type RepositorySnapshot } from "../domain/snapshot";
import {
  generateCity,
  type Building,
  type City,
  type CitySize,
} from "../domain/city";
import { sampleRepository, type Variant } from "./repository";

export type Dataset = Variant | CitySize;
export interface Project {
  readonly dataset: Dataset;
  readonly city: City;
  readonly snapshot: RepositorySnapshot | null;
}

// Fixed lots belong to this tiny example. Paths keep their lots when another
// file sorts ahead of them or a variant adds a sixth building.
const lots: Record<string, readonly [number, number]> = {
  "config.ts": [-1.85, -1.2],
  "view.ts": [1.85, -1.2],
  "store.ts": [0, 0],
  "main.ts": [-1.85, 1.2],
  "lonely.ts": [1.85, 1.2],
  "alias.js": [0, 2.2],
  "missing.js": [0, 2.2],
};

export function loadProject(dataset: Dataset): Project {
  if (typeof dataset === "number")
    return { dataset, city: generateCity(dataset), snapshot: null };
  const fixture = sampleRepository(dataset);
  const snapshot = createSnapshot(fixture);
  const metrics = new Map(fixture.files.map((file) => [file.path, file]));
  const buildings = snapshot.files.map(({ id }): Building => {
    const lot = lots[id];
    const file = metrics.get(id);
    if (!lot || !file) throw Error(`Incomplete sample metadata for ${id}`);
    const [x, z] = lot;
    const { source, functions } = file;
    const lines =
      source.length === 0
        ? 0
        : source.split("\n").length - Number(source.endsWith("\n"));
    return {
      path: id,
      type: id.endsWith(".js") ? "js" : "ts",
      lines,
      functions,
      x,
      z,
      height: Math.min(2.3, 0.49 * Math.log2(1 + lines)),
      width: 0.72 + Math.min(0.28, functions * 0.14),
    };
  });
  return { dataset, city: { buildings, width: 5.6, depth: 5.6 }, snapshot };
}
