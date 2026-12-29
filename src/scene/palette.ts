import type { FileType } from "../domain/city";

export const palette: Record<FileType, string> = {
  ts: "#9382ff",
  tsx: "#59d9ea",
  js: "#ffc464",
  jsx: "#fc88bf",
};

// Reserve amber for selected buildings in the interactive sample.
export const samplePalette = { ...palette, js: "#59d9ea" };
