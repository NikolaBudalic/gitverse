/** Exact, case-sensitive path relative to the repository root. */
export type FileId = string;

export interface Revision {
  readonly repository: string;
  /** A pinned commit SHA or a versioned ID for a synthetic revision. */
  readonly id: string;
}

export interface RepositoryFile {
  readonly id: FileId;
  readonly byteSize: number | null;
  readonly status: "parsed" | "skipped" | "failed";
}

/** A directed local import. The importer is always the source. */
export interface ImportEdge {
  readonly from: FileId;
  readonly to: FileId;
}

export interface UnresolvedImport {
  readonly from: FileId;
  readonly specifier: string;
}

export interface Coverage {
  readonly knownFiles: number;
  readonly parsed: number;
  readonly skipped: number;
  readonly failed: number;
  readonly unresolved: number;
  readonly treeTruncated: boolean;
  readonly complete: boolean;
}

export interface RepositorySnapshot {
  readonly revision: Revision;
  readonly files: readonly RepositoryFile[];
  readonly edges: readonly ImportEdge[];
  readonly unresolvedImports: readonly UnresolvedImport[];
  readonly coverage: Coverage;
}

export type FileAnalysis = {
  readonly path: FileId;
  readonly byteSize: number | null;
} & (
  | {
      readonly status: "parsed";
      readonly localImports: readonly FileId[];
      readonly unresolvedImports: readonly string[];
    }
  | { readonly status: "skipped" | "failed" }
);

export interface SnapshotInput {
  readonly revision: Revision;
  /** Include skipped entries so a selection cannot appear fully analyzed. */
  readonly files: readonly FileAnalysis[];
  readonly treeTruncated: boolean;
}

function validateFile({ path, byteSize }: FileAnalysis): void {
  if (
    path.includes("\0") ||
    path.split("/").some((part) => part === "" || part === "." || part === "..")
  ) {
    throw new Error("Expected a repository-relative file path");
  }
  if (byteSize !== null && (!Number.isSafeInteger(byteSize) || byteSize < 0)) {
    throw new Error("Expected a non-negative byte size or null");
  }
}

export function createSnapshot({
  revision,
  files,
  treeTruncated,
}: SnapshotInput): RepositorySnapshot {
  if (!revision.repository.trim() || !revision.id.trim()) {
    throw new Error("A repository and a pinned revision are required");
  }

  // Index all IDs first so forward references and cycles do not depend on input order.
  const knownIds = new Set<FileId>();
  for (const file of files) {
    validateFile(file);
    if (knownIds.has(file.path)) {
      throw new Error(`Duplicate file path: ${file.path}`);
    }
    knownIds.add(file.path);
  }

  const entries: RepositoryFile[] = [];
  const edges: ImportEdge[] = [];
  const unresolvedImports: UnresolvedImport[] = [];
  const counts = { parsed: 0, skipped: 0, failed: 0 };

  // Use code unit order everywhere, independent of the host's locale.
  const orderedFiles = [...files].sort((a, b) =>
    a.path < b.path ? -1 : a.path > b.path ? 1 : 0,
  );
  for (const file of orderedFiles) {
    const { path: id, status, byteSize } = file;
    entries.push(Object.freeze({ id, status, byteSize }));
    counts[status]++;
    if (file.status !== "parsed") continue;

    for (const to of [...new Set(file.localImports)].sort()) {
      if (!knownIds.has(to)) {
        throw new Error(`Unknown local import target: ${to}`);
      }
      edges.push(Object.freeze({ from: id, to }));
    }
    for (const specifier of [...file.unresolvedImports].sort()) {
      unresolvedImports.push(Object.freeze({ from: id, specifier }));
    }
  }

  const coverage = Object.freeze({
    knownFiles: entries.length,
    ...counts,
    unresolved: unresolvedImports.length,
    treeTruncated,
    complete:
      !treeTruncated &&
      counts.parsed === entries.length &&
      unresolvedImports.length === 0,
  });

  return Object.freeze({
    revision: Object.freeze({
      repository: revision.repository,
      id: revision.id,
    }),
    files: Object.freeze(entries),
    edges: Object.freeze(edges),
    unresolvedImports: Object.freeze(unresolvedImports),
    coverage,
  });
}
