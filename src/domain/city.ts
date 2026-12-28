export const sizes = [100, 1000, 5000] as const;
export type CitySize = (typeof sizes)[number];

export const fileTypes = ["ts", "tsx", "js", "jsx"] as const;
export type FileType = (typeof fileTypes)[number];

export interface Building {
  readonly path: string;
  readonly type: FileType;
  readonly lines: number;
  readonly functions: number;
  readonly x: number;
  readonly z: number;
  readonly height: number;
  readonly width: number;
}

export interface City {
  readonly buildings: readonly Building[];
  readonly width: number;
  readonly depth: number;
}

export const blockPitch = 6.4;
const lots = 5;
const columns = { 100: 10, 1000: 40, 5000: 100 };

// Integer noise keeps the same streets, skyline and paths across reloads.
function noise(seed: number): number {
  let n = Math.imul(seed ^ (seed >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
}

function coordinate(index: number, span: number): number {
  return (
    (Math.floor(index / lots) + 0.5) * blockPitch +
    (index % lots) -
    2 -
    span / 2
  );
}

export function generateCity(size: CitySize): City {
  const across = columns[size];
  const rows = size / across;
  const width = (across / lots) * blockPitch;
  const depth = (rows / lots) * blockPitch;
  const buildings = Array.from({ length: size }, (_, i): Building => {
    const col = i % across;
    const row = Math.floor(i / across);
    const block =
      Math.floor(row / lots) * (across / lots) + Math.floor(col / lots);
    const seed = (i + 1) * 7;
    // Bias neighbouring files towards the same language, with a few mixed blocks.
    const language = noise(seed) < 0.82 ? noise(51 + block) : noise(seed + 1);
    const type =
      language < 0.47
        ? "ts"
        : language < 0.76
          ? "tsx"
          : language < 0.92
            ? "js"
            : "jsx";
    const x = coordinate(col, width);
    const z = coordinate(row, depth);
    const distance = Math.hypot(x / width, z / depth);
    const density =
      Math.max(0, 1 - distance * 1.95) * 0.8 + 0.2 * noise(block + 201) ** 2;
    const scale = Math.min(1.5, Math.sqrt(depth / 32));
    const levels =
      (0.31 +
        density * (2.5 + 14 * noise(seed + 2) ** 6) +
        noise(seed + 3) ** 2 * 1.55) *
      scale;
    const lines = Math.round(25 * (2 ** (Math.min(11, levels) * 0.75) - 1));
    const functions = Math.floor(noise(seed + 4) * Math.min(lines / 4, 36));
    return {
      path: `src/module-${block + 1}/file-${i + 1}.${type}`,
      type,
      x,
      z,
      lines,
      functions,
      height: Math.min(11, Math.log2(1 + lines / 25) / 0.75),
      width: 0.52 + Math.min(0.38, functions * 0.024),
    };
  });
  return { buildings, width, depth };
}
