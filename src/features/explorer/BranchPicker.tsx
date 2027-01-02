import { useEffect, useRef, useState } from "react";
import { Button } from "../../ui/controls";
import { Icon } from "../../ui/Icon";
import type { useRepository } from "./useRepository";
import { Recovery } from "./Recovery";

type Import = ReturnType<typeof useRepository>;

export function BranchPicker({ state }: { state: Import }) {
  const { defaultBranch, selected, names, select, pages, loading, usage } =
    state;
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const options = useRef<HTMLDivElement>(null);
  const firstNew = useRef<number | null>(null);
  function more() {
    firstNew.current = names.length;
    pages.load();
  }
  useEffect(() => {
    const index = firstNew.current;
    if (index === null || index >= names.length) return;
    firstNew.current = null;
    if (document.activeElement === document.body)
      options.current?.querySelectorAll("button")[index]?.focus();
  }, [names.length]);
  function close() {
    firstNew.current = null;
    pages.cancel();
    setOpen(false);
    trigger.current?.focus();
  }
  function toggle() {
    if (open) {
      close();
      return;
    }
    setOpen(true);
    if (!pages.loaded && !pages.error) pages.load();
  }
  return (
    <div
      className="branch-picker"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="branch-trigger"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={open ? "branch-list" : undefined}
        disabled={loading && !pages.loaded}
      >
        <Icon name="connections" />
        <span>Branch</span>
        <bdi>{selected}</bdi>
        {selected === defaultBranch && (
          <span className="default-tag">Default</span>
        )}
        <Icon name="down" />
      </button>
      {open && (
        <section id="branch-list" aria-label="Branches">
          <div ref={options} className="branch-options">
            {names.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === selected}
                onClick={() => {
                  close();
                  if (name !== selected) select(name);
                }}
              >
                <bdi>{name}</bdi>
                {name === defaultBranch && (
                  <span className="default-tag">Default</span>
                )}
                {name === selected && <Icon name="check" />}
              </button>
            ))}
          </div>
          {pages.loading || (!pages.loaded && !pages.error) ? (
            <div className="branch-footer">
              <p role="status">Loading branches…</p>
              <Button variant="outline" onClick={close}>
                Cancel
              </Button>
            </div>
          ) : pages.error ? (
            <Recovery
              error={pages.error}
              retryAt={usage.retryAt}
              retry={more}
              disabled={loading}
              label="Retry branches"
            />
          ) : pages.more ? (
            <Button
              className="more-branches"
              variant="outline"
              onClick={more}
              disabled={loading}
            >
              Load more branches
            </Button>
          ) : (
            <p className="branch-count">
              {names.length === 1
                ? "Only the default branch is available."
                : `${names.length} branches loaded`}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
