import type { SnapshotInput } from "../../src/domain/snapshot";

type Variant = "core" | "alias" | "missing";

function sourceFile(
  path: string,
  source: string,
  localImports: readonly string[] = [],
  unresolvedImports: readonly string[] = [],
) {
  return {
    path,
    source,
    byteSize: new TextEncoder().encode(source).length,
    status: "parsed" as const,
    localImports,
    unresolvedImports,
  };
}

// Import results are hand-authored. The fixture never executes the source.
export function sampleRepository(variant: Variant = "core") {
  const files = [
    sourceFile(
      "main.ts",
      `import { render } from "./view";
import { getCount } from "./store";

export const display = render(getCount());
`,
      ["view.ts", "store.ts"],
    ),
    sourceFile(
      "view.ts",
      `import { limit } from "./config";

export function render(count: number): string {
  return count + " / " + limit;
}
`,
      ["config.ts"],
    ),
    sourceFile(
      "store.ts",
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
      `import { getCount } from "./store";

export const limit = 10;

export function isFull(): boolean {
  return getCount() >= limit;
}
`,
      ["store.ts"],
    ),
    sourceFile("lonely.ts", 'export const message = "Café";\n'),
  ];

  if (variant === "alias") {
    files.push(
      sourceFile(
        "alias.js",
        'import { limit } from "@/config";\nexport const max = limit;\n',
        ["config.ts"],
      ),
    );
  }
  if (variant === "missing") {
    files.push(
      sourceFile("missing.js", 'import "./absent";\n', [], ["./absent"]),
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
