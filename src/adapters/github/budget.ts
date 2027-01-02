import type { TreeEntry } from "./schemas";

export const maxRequests = 35;
const reserve = 10;
const maxSourceBytes = 256 * 1024;
const maxTotalBytes = 8 * 1024 * 1024;

export interface Quota {
  readonly remaining: number | null;
  readonly resetAtEpochSeconds: number | null;
  readonly retryAfterSeconds: number | null;
}

export function availableRequests(
  used: number,
  remaining: number | null,
): number {
  if (remaining === null) return 0;
  return Math.max(0, Math.min(maxRequests - used, remaining - reserve));
}

export interface ContentEstimate {
  readonly sourceFiles: number;
  readonly blobRequests: number;
  readonly availableRequests: number;
  readonly knownBytes: number;
  readonly unknownSizeBlobs: number;
  readonly oversizedBlobs: number;
  readonly canFetchAll: boolean;
}

export function exceedsSizeLimits(
  estimate: Pick<ContentEstimate, "oversizedBlobs" | "knownBytes">,
) {
  return estimate.oversizedBlobs > 0 || estimate.knownBytes > maxTotalBytes;
}

/** Cost of reading each distinct candidate blob once, before any content reads. */
export function estimateContents(
  entries: readonly TreeEntry[],
  truncated: boolean,
  available: number,
): ContentEstimate {
  const sizes = new Map<string, number | undefined>();
  let sourceFiles = 0;
  for (const entry of entries) {
    if (
      entry.type !== "blob" ||
      entry.mode === "120000" ||
      !/\.[jt]sx?$/i.test(entry.path)
    )
      continue;
    sourceFiles++;
    sizes.set(entry.sha, entry.size ?? sizes.get(entry.sha));
  }

  let knownBytes = 0;
  let oversizedBlobs = 0;
  let unknownSizeBlobs = 0;
  for (const size of sizes.values()) {
    if (size === undefined) {
      unknownSizeBlobs++;
    } else {
      knownBytes += size;
      if (size > maxSourceBytes) oversizedBlobs++;
    }
  }

  return {
    sourceFiles,
    blobRequests: sizes.size,
    availableRequests: available,
    knownBytes,
    unknownSizeBlobs,
    oversizedBlobs,
    canFetchAll:
      !truncated &&
      unknownSizeBlobs === 0 &&
      !exceedsSizeLimits({ oversizedBlobs, knownBytes }) &&
      sizes.size <= available,
  };
}
