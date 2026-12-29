import ts from "typescript";
import { expect, test } from "vitest";
import { sampleRepository } from "./repository";
import { createSnapshot } from "../domain/snapshot";

const coreEdges = [
  { from: "config.ts", to: "store.ts" },
  { from: "main.ts", to: "store.ts" },
  { from: "main.ts", to: "view.ts" },
  { from: "store.ts", to: "config.ts" },
  { from: "view.ts", to: "config.ts" },
];

test("the core graph preserves the cycle, both paths to config and the isolated file", () => {
  const snapshot = createSnapshot(sampleRepository());
  expect(snapshot.files.map((file) => file.id)).toEqual([
    "config.ts",
    "lonely.ts",
    "main.ts",
    "store.ts",
    "view.ts",
  ]);
  expect(snapshot.edges).toEqual(coreEdges);
  expect(snapshot.unresolvedImports).toEqual([]);
  expect(snapshot.coverage).toEqual({
    knownFiles: 5,
    parsed: 5,
    skipped: 0,
    failed: 0,
    unresolved: 0,
    treeTruncated: false,
    complete: true,
  });
  for (const file of snapshot.files) expect(file).not.toHaveProperty("source");
});

test("the alias points to the existing config file", () => {
  const snapshot = createSnapshot(sampleRepository("alias"));
  expect(snapshot.edges).toEqual([
    { from: "alias.js", to: "config.ts" },
    ...coreEdges,
  ]);
  expect(snapshot.coverage).toMatchObject({
    knownFiles: 6,
    parsed: 6,
    unresolved: 0,
    complete: true,
  });
});

test("the missing import creates neither a file nor an edge", () => {
  const snapshot = createSnapshot(sampleRepository("missing"));
  expect(snapshot.edges).toEqual(coreEdges);
  expect(snapshot.unresolvedImports).toEqual([
    { from: "missing.js", specifier: "./absent" },
  ]);
  expect(snapshot.coverage).toMatchObject({
    knownFiles: 6,
    parsed: 6,
    unresolved: 1,
    complete: false,
  });
});

function* permutations<T>(items: readonly T[]): Generator<T[]> {
  if (items.length === 0) yield [];
  for (const [index, item] of items.entries()) {
    const rest = items.filter((_, i) => i !== index);
    for (const tail of permutations(rest)) yield [item, ...tail];
  }
}

test.each(["core", "alias", "missing"] as const)(
  "%s produces byte-identical snapshots in every file order",
  (variant) => {
    const input = sampleRepository(variant);
    const expected = JSON.stringify(createSnapshot(input));
    let orders = 0;
    for (const files of permutations(input.files)) {
      expect(JSON.stringify(createSnapshot({ ...input, files }))).toBe(
        expected,
      );
      orders++;
    }
    expect(orders).toBe(variant === "core" ? 120 : 720);
  },
);

// Check the fixture against the installed compiler, entirely in memory.
test.each(["core", "alias", "missing"] as const)(
  "%s import annotations match the source text",
  (variant) => {
    const { files, paths } = sampleRepository(variant);
    const sources = new Map(
      files.map((file) => ["/" + file.path, file.source]),
    );
    const host: ts.ModuleResolutionHost = {
      getCurrentDirectory: () => "/",
      fileExists: (path) => sources.has(path),
      readFile: (path) => sources.get(path),
    };
    const options: ts.CompilerOptions = {
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      allowJs: true,
      paths,
    };
    for (const file of files) {
      const source = ts.createSourceFile(
        file.path,
        file.source,
        ts.ScriptTarget.Latest,
      );
      expect(
        source.statements.filter(ts.isFunctionDeclaration),
        file.path,
      ).toHaveLength(file.functions);
      const local: string[] = [];
      const missing: string[] = [];
      const { importedFiles } = ts.preProcessFile(file.source);
      if (file.path === "alias.js") {
        expect(importedFiles.map((entry) => entry.fileName)).toEqual([
          "@/config",
        ]);
      }
      for (const { fileName } of importedFiles) {
        const { resolvedModule } = ts.resolveModuleName(
          fileName,
          "/" + file.path,
          options,
          host,
        );
        if (resolvedModule) {
          local.push(resolvedModule.resolvedFileName.slice(1));
        } else {
          missing.push(fileName);
        }
      }
      expect(local, file.path).toEqual(file.localImports);
      expect(missing, file.path).toEqual(file.unresolvedImports);
    }
  },
);
