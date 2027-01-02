import { useEffect, useState } from "react";
import {
  GitHubReadError,
  resolvePublicRepository,
  type RepositoryPreview as Preview,
} from "../../adapters/github/resolve";
import { repositoryAddress } from "../../adapters/github/address";
import { action, Button } from "../../ui/controls";
import { Icon } from "../../ui/Icon";

const failures: Record<GitHubReadError["kind"], string> = {
  "invalid-request": "Check the repository address.",
  "invalid-response": "GitHub returned unexpected repository data.",
  budget: "This import has used its request budget.",
  quota:
    "GitHub’s request limit was reached. Try again after the limit resets.",
  "unknown-quota":
    "GitHub did not report the remaining request limit. The preview stopped.",
  "not-found":
    "Repository not found. Check the URL and make sure the repository is public.",
  denied: "GitHub denied access. Only public repositories are supported.",
  empty: "This repository has no commits to preview.",
  network: "Could not reach GitHub. Check your connection and try again.",
  http: "GitHub could not complete the preview. Please try again later.",
};

function Result({ data }: { data: Preview }) {
  const { revision, defaultBranch, estimate, treeTruncated } = data;
  return (
    <>
      <p role="status">
        Default branch <strong>{defaultBranch}</strong> · Commit{" "}
        <code>{revision.id.slice(0, 7)}</code>
      </p>
      <dl>
        <div>
          <dt>Source files</dt>
          <dd>
            {treeTruncated ? "At least " : ""}
            {estimate.sourceFiles}
          </dd>
        </div>
        <div>
          <dt>Known source bytes</dt>
          <dd>{estimate.knownBytes.toLocaleString("en-US")}</dd>
        </div>
        <div>
          <dt>GitHub requests used</dt>
          <dd>{data.requests}</dd>
        </div>
      </dl>
      {treeTruncated && (
        <p className="notice">Partial tree. GitHub omitted some entries.</p>
      )}
      {!treeTruncated && !estimate.canFetchAll && (
        <p className="notice">
          {estimate.blobRequests > estimate.availableRequests
            ? `Reading all sources would take ${estimate.blobRequests} more ${estimate.blobRequests === 1 ? "request" : "requests"}. GitVerse can use ${estimate.availableRequests} more for this import.`
            : estimate.unknownSizeBlobs > 0
              ? "GitHub omitted some file sizes. The full download size is unknown."
              : "The source files exceed the download size limits."}
        </p>
      )}
      <p>
        Counts cover eligible JS, JSX, TS and TSX files. This preview reads
        metadata only. No file contents were downloaded.
      </p>
    </>
  );
}

function ReadRepository({ owner, repo }: { owner: string; repo: string }) {
  const [result, setResult] = useState<Preview | string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    // A deferred start lets a discarded Strict Mode mount cancel before its first request.
    const timer = window.setTimeout(() => {
      const signal = AbortSignal.any([
        controller.signal,
        AbortSignal.timeout(30000),
      ]);
      void resolvePublicRepository({ owner, repo }, { signal })
        .then((data) => {
          if (!controller.signal.aborted) setResult(data);
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted)
            setResult(
              signal.aborted
                ? "The preview timed out. Please try again."
                : error instanceof GitHubReadError
                  ? failures[error.kind]
                  : failures.network,
            );
        });
    }, 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [owner, repo]);
  return (
    <>
      <h1>
        {owner}/{repo}
      </h1>
      {result === null ? (
        <p role="status">Reading public repository metadata…</p>
      ) : typeof result === "string" ? (
        <p role="alert">{result}</p>
      ) : (
        <Result data={result} />
      )}
      <div className="actions">
        {typeof result === "string" && (
          <Button onClick={() => window.location.reload()}>Retry</Button>
        )}
        <a href="/" className={action({ variant: "outline" })}>
          {result === null ? "Cancel" : "Back to home"}
        </a>
        <a href="/demo" className={action({ variant: "primary" })}>
          <Icon name="play" />
          Try Demo
        </a>
      </div>
    </>
  );
}

export default function RepositoryPreview() {
  const addresses = new URLSearchParams(window.location.search).getAll("url");
  const target =
    addresses.length === 1 ? repositoryAddress(addresses[0] ?? "") : null;
  return (
    <section className="repository-preview">
      <p className="kicker">Repository preview</p>
      {target ? (
        <ReadRepository {...target} />
      ) : (
        <>
          <h1>Check the repository URL</h1>
          <p role="alert">
            Use owner/repo or a GitHub URL for one public repository.
          </p>
          <a href="/" className={action()}>
            Back to home
          </a>
        </>
      )}
    </section>
  );
}
