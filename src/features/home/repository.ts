// Day 08 accepts only the full HTTPS address shown on the form. Keep the
// original path intact for validation, before any browser URL resolution.
export function repositoryAddress(value: string) {
  const match =
    /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)$/.exec(
      value.trim(),
    );
  const owner = match?.[1];
  const repo = match?.[2];
  if (!owner || !repo || repo === "." || repo === ".." || repo.endsWith(".git"))
    return null;
  return { owner, repo };
}
