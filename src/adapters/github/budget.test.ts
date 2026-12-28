import { expect, test } from "vitest";
import { availableRequests, estimateContents } from "./budget";
import type { TreeEntry } from "./schemas";

const blob = {
  type: "blob",
  mode: "100644",
  path: "src/file.ts",
  sha: "a".repeat(40),
  size: 100,
} as const;

test("applies both the per-import cap and the remaining quota reserve", () => {
  expect(availableRequests(3, 57)).toBe(32);
  expect(availableRequests(3, 17)).toBe(7);
  expect(availableRequests(3, 9)).toBe(0);
  expect(availableRequests(3, null)).toBe(0);
  expect(availableRequests(35, 57)).toBe(0);
});

test("counts distinct source paths, but charges a shared blob only once", () => {
  const entries: TreeEntry[] = [
    blob,
    { ...blob, path: "copy.jsx" },
    { ...blob, path: "src/app.TSX", size: 0, sha: "b".repeat(40) },
    { ...blob, path: "cli.js", mode: "100755", size: 20, sha: "c".repeat(40) },
    { ...blob, path: "other.json" },
    { ...blob, path: "link.js", mode: "120000" },
    { path: "folder.ts", type: "tree", mode: "040000", sha: "d".repeat(40) },
    { path: "sub.ts", type: "commit", mode: "160000", sha: "e".repeat(40) },
  ];
  const estimate = estimateContents(entries, false, 3);
  expect(estimate).toEqual({
    sourceFiles: 4,
    blobRequests: 3,
    availableRequests: 3,
    knownBytes: 120,
    unknownSizeBlobs: 0,
    oversizedBlobs: 0,
    canFetchAll: true,
  });
  expect(estimateContents(entries.toReversed(), false, 3)).toEqual(estimate);
  expect(estimateContents(entries, false, 2).canFetchAll).toBe(false);
});

test("does not treat an unknown or oversized blob as a free read", () => {
  expect(
    estimateContents([{ ...blob, size: undefined }], false, 32),
  ).toMatchObject({
    unknownSizeBlobs: 1,
    blobRequests: 1,
    canFetchAll: false,
  });
  expect(
    estimateContents([{ ...blob, size: 256 * 1024 + 1 }], false, 32),
  ).toMatchObject({
    oversizedBlobs: 1,
    canFetchAll: false,
  });
});

test("accepts exactly 8 MiB and blocks one additional decoded byte", () => {
  const entries = Array.from({ length: 32 }, (_, i) => ({
    ...blob,
    sha: i.toString(16).padStart(40, "0"),
    path: i + ".ts",
    size: 256 * 1024,
  }));
  expect(estimateContents(entries, false, 32)).toMatchObject({
    knownBytes: 8 * 1024 * 1024,
    oversizedBlobs: 0,
    canFetchAll: true,
  });
  expect(
    estimateContents([...entries, { ...blob, size: 1 }], false, 33),
  ).toMatchObject({
    knownBytes: 8 * 1024 * 1024 + 1,
    oversizedBlobs: 0,
    canFetchAll: false,
  });
});
