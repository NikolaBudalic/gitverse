import {
  GitHubReadError,
  type Progress,
  type RepositoryPreview as Preview,
} from "../../adapters/github/resolve";
import {
  repositoryAddress,
  type RepositoryName,
} from "../../adapters/github/address";
import { exceedsSizeLimits } from "../../adapters/github/budget";
import { action, Button } from "../../ui/controls";
import { Icon } from "../../ui/Icon";
import { useRepository } from "./useRepository";
import { BranchPicker } from "./BranchPicker";
import { Recovery } from "./Recovery";
import "./explorer.css";

function Loading({
  progress,
  cancel,
}: {
  progress: Progress;
  cancel: () => void;
}) {
  const step =
    progress.step === "metadata" ? 1 : progress.step === "branch" ? 2 : 3;
  return (
    <div className="read-state">
      <div>
        <p role="status">
          {progress.step === "metadata"
            ? "Checking public repository…"
            : progress.step === "branch"
              ? `Resolving ${progress.name}…`
              : `Reading file tree at ${progress.commit.slice(0, 7)}…`}
        </p>
        <progress max="3" value={step} aria-label="Import step" />
      </div>
      <Button variant="outline" onClick={cancel}>
        Cancel
      </Button>
    </div>
  );
}

function Result({
  data,
  previous,
  usage,
}: {
  data: Preview;
  previous: boolean;
  usage: ReturnType<typeof useRepository>["usage"];
}) {
  const { revision, branchName, treeTruncated, estimate } = data;
  const { available, requests } = usage;
  return (
    <div className="snapshot">
      <div className="revision">
        <p role="status">
          {previous ? "Previous preview" : "Pinned revision"} ·{" "}
          <bdi>{branchName}</bdi>
        </p>
        <a
          href={`https://github.com/${revision.repository}/commit/${revision.id}`}
          title={revision.id}
        >
          Commit <code>{revision.id.slice(0, 7)}</code>
          <Icon name="out" />
        </a>
      </div>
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
          <dd>{requests}</dd>
        </div>
      </dl>
      {treeTruncated ? (
        <p className="notice">Partial tree. GitHub omitted some entries.</p>
      ) : estimate.blobRequests > available ? (
        <p className="notice">
          Reading all sources would take {estimate.blobRequests} more{" "}
          {estimate.blobRequests === 1 ? "request" : "requests"}. GitVerse can
          use {available} more for this import.
        </p>
      ) : (
        (estimate.unknownSizeBlobs > 0 || exceedsSizeLimits(estimate)) && (
          <p className="notice">
            {estimate.unknownSizeBlobs > 0
              ? "GitHub omitted some file sizes. The full download size is unknown."
              : "The source files exceed the download size limits."}
          </p>
        )
      )}
      <p className="scope">
        Counts cover JS, JSX, TS and TSX files. This preview reads metadata
        only. No file contents were downloaded.
      </p>
    </div>
  );
}

function ReadRepository({ target }: { target: RepositoryName }) {
  const state = useRepository(target);
  const {
    loading,
    cancelled,
    error,
    visible,
    previous,
    pages,
    progress,
    cancel,
    retry,
    usage,
  } = state;
  const empty = error instanceof GitHubReadError && error.kind === "empty";
  return (
    <>
      <h1>
        {target.owner}/{target.repo}
      </h1>
      {state.defaultBranch && !empty && <BranchPicker state={state} />}
      {loading ? (
        <Loading progress={progress} cancel={cancel} />
      ) : cancelled ? (
        <div className="read-state">
          <p role="status">Preview cancelled.</p>
          <Button variant="outline" onClick={retry} disabled={pages.loading}>
            Retry
          </Button>
        </div>
      ) : (
        error && (
          <Recovery
            error={error}
            retry={retry}
            retryAt={usage.retryAt}
            disabled={pages.loading}
          />
        )
      )}
      {visible && <Result data={visible} previous={previous} usage={usage} />}
      <div className="actions">
        <a className={action({ variant: "outline" })} href="/">
          Back to home
        </a>
        <a className={action()} href="/demo">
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
        <ReadRepository
          key={target.owner + "/" + target.repo}
          target={target}
        />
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
