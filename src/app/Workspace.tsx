import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import "../style.css";
import { fileTypes, sizes } from "../domain/city";
import { loadProject, type Dataset, type Project } from "../demo/load";
import { variants } from "../demo/repository";
import { Inspector } from "./Inspector";
import type { Command } from "../scene/CityView";
import { palette, samplePalette } from "../scene/palette";
import { FileList } from "./FileList";
import { Icon } from "../ui/Icon";

const CityView = lazy(() => import("../scene/CityView"));

function supportsGraphics(): boolean {
  if (typeof WebGL2RenderingContext === "undefined") return false;
  const context = document.createElement("canvas").getContext("webgl2");
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return context !== null;
}

class SceneBoundary extends Component<{
  children: ReactNode;
  onLost: () => void;
}> {
  override componentDidCatch() {
    this.props.onLost();
  }
  override render() {
    return this.props.children;
  }
}

const controls = [
  ["closer", "Zoom in"],
  ["farther", "Zoom out"],
  ["rotate", "Rotate 30°"],
  ["reset", "Reset view (R)"],
] as const;

export default function Workspace() {
  const [{ project, selected }, setWorkspace] = useState<{
    project: Project;
    selected: string | null;
  }>(() => ({
    project: loadProject("core"),
    selected: null,
  }));
  const { city, snapshot, dataset } = project;
  const load = (next: Dataset) =>
    setWorkspace({ project: loadProject(next), selected: null });
  // A fresh project object identifies each load, even a reload of the same revision.
  const select = useCallback(
    (path: string | null) => {
      setWorkspace((current) =>
        current.project === project ? { project, selected: path } : current,
      );
    },
    [project],
  );
  const workspace = useRef<HTMLDivElement>(null);
  const dismiss = useCallback(() => {
    const button = workspace.current?.querySelector<HTMLButtonElement>(
      '.file-link[aria-pressed="true"],.directory button[aria-pressed="true"]',
    );
    if (button?.getClientRects().length) button.focus();
    else workspace.current?.querySelector("canvas")?.focus();
    select(null);
  }, [select]);
  useEffect(() => {
    if (!selected) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [dismiss, selected]);
  const [available, setAvailable] = useState(supportsGraphics);
  const [list, setList] = useState(false);
  const onLost = useCallback(() => setAvailable(false), []);
  const showList = list || !available;
  const commandRef = useRef<((action: Command) => void) | null>(null);
  const types = snapshot
    ? [...new Set(city.buildings.map((file) => file.type))]
    : fileTypes;

  return (
    <main>
      <header>
        <a className="brand" href="/" aria-label="GitVerse home">
          <img src="/gitverse.svg" alt="" width="40" height="36" />
          <h1>GitVerse</h1>
        </a>
        <a
          href="https://github.com/NikolaBudalic/gitverse"
          aria-label="View project on GitHub"
        >
          <Icon name="github" />
          <span>GitHub</span>
          <Icon name="out" />
        </a>
        <div className="views" role="group" aria-label="View">
          <button
            disabled={!available}
            aria-pressed={!showList}
            onClick={() => setList(false)}
          >
            <Icon name="cube" />
            3D city
          </button>
          <button aria-pressed={showList} onClick={() => setList(true)}>
            <Icon name="list" />
            File list
          </button>
        </div>
      </header>

      <div ref={workspace} className={snapshot ? "workbench" : "generated"}>
        <section
          className={showList ? "listing" : "explorer"}
          aria-label={snapshot?.revision.repository ?? "Generated repository"}
        >
          <div className="options">
            <div>
              <div className="title">
                <h2>{snapshot?.revision.repository ?? "Sample city"}</h2>
                <span>{snapshot ? "Sample" : "Generated"}</span>
              </div>
              <div className="sizes" role="group" aria-label="Dataset">
                <button aria-pressed={!!snapshot} onClick={() => load("core")}>
                  Demo
                </button>
                {sizes.map((count) => (
                  <button
                    key={count}
                    aria-pressed={dataset === count}
                    onClick={() => load(count)}
                  >
                    {count.toLocaleString("en-US")}
                  </button>
                ))}
                <span>files</span>
              </div>
            </div>
            {snapshot && (
              <div className="revision">
                <div>
                  <select
                    aria-label="Sample revision"
                    value={dataset}
                    onChange={(event) => {
                      const variant = variants.find(
                        (v) => v === event.target.value,
                      );
                      if (variant) load(variant);
                    }}
                  >
                    {variants.map((v) => (
                      <option key={v} value={v}>
                        {v}-v1
                      </option>
                    ))}
                  </select>
                  <button
                    aria-label="Reload sample"
                    title="Reload sample"
                    onClick={() => load(dataset)}
                  >
                    <Icon name="reload" />
                  </button>
                </div>
                <p
                  className={
                    snapshot.coverage.complete ? "complete" : "warning"
                  }
                >
                  {snapshot.coverage.parsed}/{snapshot.coverage.knownFiles}{" "}
                  parsed ·{" "}
                  {snapshot.coverage.complete
                    ? "Complete"
                    : `Partial · ${snapshot.coverage.unresolved} unresolved`}
                </p>
              </div>
            )}
          </div>
          {showList ? (
            <>
              {!available && (
                <p role="status">
                  3D is unavailable. All files are listed below.
                </p>
              )}
              <FileList
                key={dataset}
                files={city.buildings}
                selected={selected}
                onSelect={snapshot ? select : undefined}
              />
            </>
          ) : (
            <>
              <div className="scene">
                <SceneBoundary onLost={onLost}>
                  <Suspense fallback={<p role="status">Loading city…</p>}>
                    <CityView
                      city={city}
                      sample={!!snapshot}
                      selected={selected}
                      onSelect={select}
                      commandRef={commandRef}
                      onLost={onLost}
                    />
                  </Suspense>
                </SceneBoundary>
              </div>
              <div className="legend">
                <h3>File type</h3>
                <ul>
                  {types.map((type) => (
                    <li key={type}>
                      <i
                        style={{
                          backgroundColor: (snapshot ? samplePalette : palette)[
                            type
                          ],
                        }}
                      />
                      {type.toUpperCase()}
                    </li>
                  ))}
                  {snapshot && (
                    <li>
                      <i className="selection-key" />
                      Selected
                    </li>
                  )}
                </ul>
                <p>Height by lines · Width by functions</p>
              </div>
              <div className="camera" role="group" aria-label="Camera">
                {controls.map(([action, label]) => (
                  <button
                    key={action}
                    title={label}
                    aria-label={label}
                    onClick={() => commandRef.current?.(action)}
                  >
                    <Icon name={action} />
                  </button>
                ))}
              </div>
              <div className="hints" aria-hidden="true">
                <span>
                  <Icon name="drag" />
                  Drag to orbit
                </span>
                <span>
                  <Icon name="pan" />
                  Right-drag to pan
                </span>
                <span>
                  <Icon name="scroll" />
                  Scroll to zoom
                </span>
              </div>
            </>
          )}
        </section>
        {snapshot && (
          <Inspector
            onDismiss={dismiss}
            snapshot={snapshot}
            buildings={city.buildings}
            selected={selected}
            onSelect={select}
          />
        )}
      </div>
    </main>
  );
}
