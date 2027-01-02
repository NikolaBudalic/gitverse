import { useEffect, useState } from "react";
import { GitHubReadError } from "../../adapters/github/resolve";
import { Button } from "../../ui/controls";

const messages: Record<GitHubReadError["kind"], string> = {
  "invalid-request": "Check the repository address and branch name.",
  "invalid-response":
    "GitHub returned unexpected data. The preview stopped to avoid mixing revisions.",
  "unknown-quota":
    "GitHub did not report its remaining request limit. Start a new preview later.",
  quota:
    "GitHub request limit reached. GitVerse keeps a reserve for other requests.",
  budget: "This import has used its request budget. Start a new preview later.",
  denied:
    "GitHub denied access to this repository. Only public repositories are supported.",
  empty: "This repository has no commits to preview.",
  "not-found":
    "Repository not found. Check the address and make sure the repository is public.",
  network: "Could not reach GitHub. Check your connection and try again.",
  http: "GitHub could not complete this request. Please try again later.",
};

function describe(error: Error) {
  if (error.name === "TimeoutError")
    return "GitHub did not respond within 30 seconds.";
  if (!(error instanceof GitHubReadError)) return messages.network;
  if (error.kind === "not-found") {
    if (error.step === "branch")
      return "Branch not found. Choose another branch or retry.";
    if (error.step === "tree")
      return "The pinned revision is no longer available.";
  }
  return messages[error.kind];
}

export function Recovery({
  error,
  retryAt,
  retry,
  disabled = false,
  label = "Retry",
}: {
  error: Error;
  retryAt: number;
  retry: () => void;
  disabled?: boolean;
  label?: string;
}) {
  const kind = error instanceof GitHubReadError ? error.kind : null;
  const [ready, setReady] = useState(0);
  const delay = kind === "quota" ? retryAt : 0;
  useEffect(() => {
    if (!delay) return;
    const timer = window.setTimeout(
      () => setReady(delay),
      Math.max(0, delay - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [delay]);
  const waiting = delay > 0 && ready !== delay;
  const canRetry =
    kind !== "budget" &&
    kind !== "unknown-quota" &&
    kind !== "invalid-request" &&
    !(kind === "quota" && !delay);
  return (
    <div className="recovery">
      <p role="alert">
        {describe(error)}
        {kind === "quota" && !delay && " Start a new preview later."}
        {waiting && " Retry after " + new Date(delay).toLocaleString() + "."}
      </p>
      {canRetry && (
        <Button
          variant="outline"
          disabled={waiting || disabled}
          onClick={retry}
        >
          {label}
        </Button>
      )}
    </div>
  );
}
