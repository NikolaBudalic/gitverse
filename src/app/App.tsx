import { lazy, Suspense } from "react";
import { Home } from "../features/home/Home";
import { Icon } from "../ui/Icon";
import "../features/home/home.css";

const Workspace = lazy(() => import("./Workspace"));
const RepositoryPreview = lazy(
  () => import("../features/explorer/RepositoryPreview"),
);
const github = "https://github.com/NikolaBudalic/gitverse";

export function App() {
  const path = window.location.pathname;
  const loading = (
    <p role="status" className="loading">
      Loading GitVerse…
    </p>
  );
  if (path === "/demo")
    return (
      <Suspense fallback={loading}>
        <Workspace />
      </Suspense>
    );
  const brand = (
    <>
      <img alt="" width="40" height="36" src="/gitverse.svg" />
      GitVerse
    </>
  );
  return (
    <main className="site">
      <header className="site-header">
        <div className="container-width">
          {path === "/" ? (
            <div className="wordmark">{brand}</div>
          ) : (
            <a href="/" className="wordmark" aria-label="GitVerse home">
              {brand}
            </a>
          )}
          <nav aria-label="Main">
            <a href={github + "#explore-the-prototype"}>
              <Icon name="book" />
              Docs
            </a>
            <a href={github} aria-label="View project on GitHub">
              <Icon name="github" />
              GitHub
              <Icon name="out" />
            </a>
          </nav>
        </div>
      </header>
      {path === "/explore" ? (
        <Suspense fallback={loading}>
          <RepositoryPreview />
        </Suspense>
      ) : (
        <Home />
      )}
    </main>
  );
}
