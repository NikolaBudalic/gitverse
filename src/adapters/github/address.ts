export interface RepositoryName {
  readonly owner: string;
  readonly repo: string;
}

// Share the segment rules with the API boundary without loading the client
// or its response schemas on the home page.
export function isRepositoryName({ owner, repo }: RepositoryName): boolean {
  return (
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(owner) &&
    /^[a-z0-9._-]+$/i.test(repo) &&
    repo !== "." &&
    repo !== ".." &&
    !/\.git$/i.test(repo)
  );
}

export function repositoryAddress(value: string): RepositoryName | null {
  // Match the original text. A URL parser can discard dot segments or turn
  // backslashes into slashes before validation gets to see them.
  const path = value
    .trim()
    .replace(/^(?:https:\/\/)?github\.com\//i, "")
    .replace(/\/$/, "");
  const [owner, name, extra] = path.split("/", 3);
  if (!owner || !name || extra !== undefined) return null;

  const target = { owner, repo: name.replace(/\.git$/i, "") };
  return isRepositoryName(target) ? target : null;
}
