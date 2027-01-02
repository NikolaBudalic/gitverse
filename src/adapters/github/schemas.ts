import { z } from "zod";
import { isRepositoryName } from "./address";

const sha = z.string().regex(/^[a-f0-9]{40}$/);
const relativePath = z
  .string()
  .min(1)
  .refine(
    (value) =>
      !value.includes("\0") &&
      value
        .split("/")
        .every((part) => part !== "" && part !== "." && part !== ".."),
  );

export const repositoryName = z
  .object({ owner: z.string(), repo: z.string() })
  .refine(isRepositoryName);

// A branch is one Git ref, even when its name contains slashes.
export const branchName = relativePath.refine(
  (name) =>
    name !== "@" &&
    !name.startsWith("-") &&
    !name.endsWith(".") &&
    !name.includes("..") &&
    !name.includes("@{") &&
    !/[ ~^:?*\\[]/.test(name) &&
    Array.from(name).every(
      (char) => char.charCodeAt(0) > 31 && char.charCodeAt(0) !== 127,
    ) &&
    name
      .split("/")
      .every((part) => !part.startsWith(".") && !part.endsWith(".lock")),
);

export const branchPageSize = 30;
export const branchPage = z
  .array(z.object({ name: branchName }))
  .max(branchPageSize);

export const metadata = z.object({
  full_name: z.string().min(1),
  private: z.literal(false),
  default_branch: branchName,
  size: z.int().nonnegative().optional(),
});

export const branch = z.object({
  name: branchName,
  commit: z.object({
    sha,
    commit: z.object({ tree: z.object({ sha }) }),
  }),
});

const entry = z.object({ path: relativePath, sha });
const treeEntry = z.discriminatedUnion("type", [
  entry.extend({
    type: z.literal("blob"),
    mode: z.enum(["100644", "100755", "120000"]),
    size: z.int().nonnegative().optional(),
  }),
  entry.extend({ type: z.literal("tree"), mode: z.literal("040000") }),
  entry.extend({ type: z.literal("commit"), mode: z.literal("160000") }),
]);

export type TreeEntry = z.infer<typeof treeEntry>;

function consistentEntries(entries: readonly TreeEntry[]): boolean {
  const paths = new Set<string>();
  const sizes = new Map<string, number>();
  for (const item of entries) {
    if (paths.has(item.path)) return false;
    paths.add(item.path);
    if (item.type !== "blob" || item.size === undefined) continue;

    // One blob may appear at many paths but must have one byte size.
    const size = sizes.get(item.sha);
    if (size !== undefined && size !== item.size) return false;
    sizes.set(item.sha, item.size);
  }
  return true;
}

export const recursiveTree = z.object({
  sha,
  truncated: z.boolean(),
  tree: z.array(treeEntry).max(100_000).refine(consistentEntries),
});
