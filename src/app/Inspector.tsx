import type { Building } from "../domain/city";
import type { RepositorySnapshot } from "../domain/snapshot";
import { Icon } from "../ui/Icon";

interface InspectorProps {
  snapshot: RepositorySnapshot;
  buildings: readonly Building[];
  selected: string | null;
  onSelect: (path: string) => void;
  onDismiss: () => void;
}

export function Inspector({
  snapshot,
  buildings,
  selected,
  onSelect,
  onDismiss,
}: InspectorProps) {
  const file = buildings.find((b) => b.path === selected);
  const metadata = snapshot.files.find((f) => f.id === selected);
  const imports = snapshot.edges
    .filter((edge) => edge.from === selected)
    .map((edge) => edge.to);
  const incoming = snapshot.edges
    .filter((edge) => edge.to === selected)
    .map((edge) => edge.from);
  const unresolved = snapshot.unresolvedImports.filter(
    (entry) => entry.from === selected,
  );
  return (
    <aside
      className={file ? "inspector open" : "inspector"}
      aria-label="File inspector"
    >
      <div className="directory">
        <div className="directory-heading">
          <h3>Project files</h3>
          <span>Lines</span>
        </div>
        {buildings.map((b) => (
          <button
            key={b.path}
            aria-pressed={b.path === selected}
            aria-label={b.path}
            onClick={() => onSelect(b.path)}
          >
            <span className={"file-icon " + b.type}>
              {b.type.toUpperCase()}
            </span>
            <code>{b.path}</code>
            <span>{b.lines}</span>
          </button>
        ))}
      </div>
      {file && metadata ? (
        <section
          className="details"
          aria-label="File details"
          aria-live="polite"
        >
          <div className="detail-header">
            <h3>{file.path}</h3>
            <button
              aria-label="Close file details"
              onClick={onDismiss}
              title="Close (Esc)"
            >
              <Icon name="close" />
            </button>
          </div>
          <p>
            {file.type === "ts" ? "TypeScript" : "JavaScript"} ·{" "}
            {metadata.status} ·{" "}
            {metadata.byteSize === null
              ? "Unknown size"
              : `${metadata.byteSize} bytes`}
          </p>
          <dl>
            <div>
              <dt>Lines</dt>
              <dd>{file.lines}</dd>
            </div>
            <div>
              <dt>Functions</dt>
              <dd>{file.functions}</dd>
            </div>
          </dl>
          <h4>Imports</h4>
          <code>{imports.length ? imports.join(", ") : "None resolved"}</code>
          {unresolved.map(({ specifier }, i) => (
            <p className="warning" key={i}>
              Unresolved import <code>{specifier}</code>
            </p>
          ))}
          <h4>Imported by</h4>
          <code>{incoming.length ? incoming.join(", ") : "None"}</code>
        </section>
      ) : (
        <div className="prompt">
          <Icon name="cube" />
          <h3>Inspect a file</h3>
          <p>Select a building or file name to see its metrics and imports.</p>
        </div>
      )}
    </aside>
  );
}
