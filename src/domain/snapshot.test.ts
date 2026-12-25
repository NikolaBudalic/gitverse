import { describe, expect, test } from "vitest";
import { createSnapshot, type FileAnalysis } from "./snapshot";

const revision = { repository: "sample/project", id: "demo-v1" };

function snapshot(files: readonly FileAnalysis[], treeTruncated = false) {
  return createSnapshot({ revision, files, treeTruncated });
}

function parsed(
  path: string,
  localImports: string[] = [],
  unresolvedImports: string[] = [],
) {
  return {
    path,
    status: "parsed" as const,
    byteSize: 0,
    localImports,
    unresolvedImports,
  };
}

describe("repository snapshots", () => {
  test("retains case and directory identity, cycles and self-imports, and collapses parallel edges", () => {
    const files = [
      parsed("src/a.ts", ["src/a.ts", "lib/a.ts", "lib/a.ts"]),
      parsed("lib/a.ts", ["src/a.ts"]),
      parsed("src/A.ts"),
    ];
    const result = snapshot(files);
    expect(result.files.map((file) => file.id)).toEqual([
      "lib/a.ts",
      "src/A.ts",
      "src/a.ts",
    ]);
    expect(result.edges).toEqual([
      { from: "lib/a.ts", to: "src/a.ts" },
      { from: "src/a.ts", to: "lib/a.ts" },
      { from: "src/a.ts", to: "src/a.ts" },
    ]);
    expect(result.coverage.complete).toBe(true);
    expect(snapshot(files.toReversed())).toEqual(result);
  });

  test("keeps unknown sizes, skipped and failed files, and unresolved imports distinct", () => {
    const result = snapshot([
      parsed("index.js", ["bad.js", "data.json"], ["./z", "./a"]),
      { path: "bad.js", byteSize: 21, status: "failed" },
      { path: "data.json", byteSize: null, status: "skipped" },
    ]);
    expect(result.coverage).toEqual({
      knownFiles: 3,
      parsed: 1,
      skipped: 1,
      failed: 1,
      unresolved: 2,
      treeTruncated: false,
      complete: false,
    });
    expect(result.files.map((file) => file.byteSize)).toEqual([21, null, 0]);
    expect(result.edges).toEqual([
      { from: "index.js", to: "bad.js" },
      { from: "index.js", to: "data.json" },
    ]);
    expect(result.unresolvedImports).toEqual([
      { from: "index.js", specifier: "./a" },
      { from: "index.js", specifier: "./z" },
    ]);
  });

  test.each(["skipped", "failed"] as const)(
    "a single %s file prevents full coverage",
    (status) => {
      expect(
        snapshot([{ path: "a", byteSize: null, status }]).coverage.complete,
      ).toBe(false);
    },
  );

  test("distinguishes a known empty tree from a truncated one", () => {
    expect(snapshot([]).coverage.complete).toBe(true);
    expect(snapshot([], true).coverage).toMatchObject({
      knownFiles: 0,
      treeTruncated: true,
      complete: false,
    });
    expect(snapshot([parsed("a")], true).coverage.complete).toBe(false);
  });

  test("owns and freezes each layer without freezing the caller's data", () => {
    const inputRevision = { ...revision };
    const file = parsed("main.ts", ["main.ts"], ["./absent"]);
    const files = [file];
    const result = createSnapshot({
      revision: inputRevision,
      files,
      treeTruncated: false,
    });
    const original = structuredClone(result);

    inputRevision.id = "other";
    file.path = "renamed.ts";
    file.localImports.pop();
    file.unresolvedImports.push("more");
    files.length = 0;
    expect(result).toEqual(original);

    for (const layer of [
      result,
      result.revision,
      result.coverage,
      result.files,
      ...result.files,
      result.edges,
      ...result.edges,
      result.unresolvedImports,
      ...result.unresolvedImports,
    ]) {
      expect(Object.isFrozen(layer)).toBe(true);
    }
  });

  test("rejects ambiguous identities and dangling local edges", () => {
    expect(() => snapshot([parsed("a"), parsed("a")])).toThrow(
      "Duplicate file path",
    );
    expect(() => snapshot([parsed("a", ["b"])])).toThrow(
      "Unknown local import target",
    );
    expect(() =>
      createSnapshot({
        revision: { ...revision, id: " " },
        files: [],
        treeTruncated: false,
      }),
    ).toThrow("pinned revision");
  });

  test.each(["", "/root", "a//b", "a/../b", "./file", "a\0b"])(
    "rejects invalid path %j",
    (path) => {
      expect(() => snapshot([parsed(path)])).toThrow("repository-relative");
    },
  );

  test.each([-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid byte size %s",
    (byteSize) => {
      expect(() => snapshot([{ ...parsed("file"), byteSize }])).toThrow(
        "byte size",
      );
    },
  );
});
