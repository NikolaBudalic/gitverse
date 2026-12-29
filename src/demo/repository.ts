import type { SnapshotInput } from "../domain/snapshot";

export const variants = ["core", "alias", "missing"] as const;
export type Variant = (typeof variants)[number];

function sourceFile(
  path: string,
  functions: number,
  source: string,
  localImports: readonly string[] = [],
  unresolvedImports: readonly string[] = [],
) {
  return {
    path,
    source,
    functions,
    byteSize: new TextEncoder().encode(source).length,
    status: "parsed" as const,
    localImports,
    unresolvedImports,
  };
}

// Function counts and import results are hand-authored. The fixture never executes the source.
export function sampleRepository(variant: Variant = "core") {
  const files = [
    sourceFile(
      "main.ts",
      0,
      `import { render } from "./view";
import { getCount } from "./store";

export const display = render(getCount());
`,
      ["view.ts", "store.ts"],
    ),
    sourceFile(
      "view.ts",
      1,
      `import { limit } from "./config";

export function render(count: number): string {
  return count + " / " + limit;
}
`,
      ["config.ts"],
    ),
    sourceFile(
      "store.ts",
      2,
      `import { limit } from "./config";

let count = 0;

export function getCount(): number {
  return count;
}

export function increment(): void {
  count = Math.min(count + 1, limit);
}
`,
      ["config.ts"],
    ),
    sourceFile(
      "config.ts",
      1,
      `import { getCount } from "./store";

export const limit = 10;

export function isFull(): boolean {
  return getCount() >= limit;
}
`,
      ["store.ts"],
    ),
    sourceFile("lonely.ts", 0, 'export const message = "Café";\n'),
  ];

  if (variant === "alias") {
    files.push(
      sourceFile(
        "alias.js",
        0,
        'import { limit } from "@/config";\nexport const max = limit;\n',
        ["config.ts"],
      ),
    );
  }
  if (variant === "missing") {
    files.push(
      sourceFile("missing.js", 0, 'import "./absent";\n', [], ["./absent"]),
    );
  }

  const paths: Record<string, string[]> =
    variant === "alias" ? { "@/*": ["./*"] } : {};
  return {
    paths,
    revision: { repository: "demo/counter", id: `${variant}-v1` },
    treeTruncated: false,
    files,
  } satisfies SnapshotInput & { paths: typeof paths };
}
