import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { fileTypes, generateCity, sizes, type CitySize } from "../domain/city";
import type { Command } from "../scene/CityView";
import { palette } from "../scene/palette";
import { FileList } from "./FileList";
import { Icon } from "./Icon";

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

export function App() {
  const [size, setSize] = useState<CitySize>(1000);
  const [available, setAvailable] = useState(supportsGraphics);
  const [list, setList] = useState(false);
  const onLost = useCallback(() => setAvailable(false), []);
  const showList = list || !available;
  const commandRef = useRef<((action: Command) => void) | null>(null);
  const city = useMemo(() => generateCity(size), [size]);

  return (
    <main>
      <header>
        <div className="brand">
          <img src="/gitverse.svg" alt="" width="40" height="36" />
          <h1>GitVerse</h1>
        </div>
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

      <section
        className={showList ? "listing" : "explorer"}
        aria-label="Generated repository"
      >
        <div className="options">
          <div className="title">
            <h2>Sample city</h2>
            <span>Generated</span>
          </div>
          <div className="sizes" role="group" aria-label="File count">
            {sizes.map((count) => (
              <button
                key={count}
                aria-pressed={size === count}
                onClick={() => setSize(count)}
              >
                {count.toLocaleString("en-US")}
              </button>
            ))}
            <span>files</span>
          </div>
        </div>
        {showList ? (
          <>
            {!available && (
              <p role="status">
                3D is unavailable. All generated files are listed below.
              </p>
            )}
            <FileList key={size} files={city.buildings} />
          </>
        ) : (
          <>
            <div className="scene">
              <SceneBoundary onLost={onLost}>
                <Suspense fallback={<p role="status">Loading city…</p>}>
                  <CityView
                    city={city}
                    commandRef={commandRef}
                    onLost={onLost}
                  />
                </Suspense>
              </SceneBoundary>
            </div>
            <div className="legend">
              <h3>File type</h3>
              <ul>
                {fileTypes.map((type) => (
                  <li key={type}>
                    <i style={{ backgroundColor: palette[type] }} />
                    {type.toUpperCase()}
                  </li>
                ))}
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
    </main>
  );
}
