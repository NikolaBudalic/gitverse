import { useRef, useState } from "react";
import { action, Button, Input } from "../../ui/controls";
import { Icon } from "../../ui/Icon";
import { CityPreview } from "./CityPreview";
import { repositoryAddress } from "../../adapters/github/address";

export function Home() {
  const input = useRef<HTMLInputElement>(null);
  const [invalid, setInvalid] = useState(false);

  return (
    <>
      <div className="hero container-width">
        <section className="entry" aria-labelledby="headline">
          <h1 id="headline">
            Explore your code.
            <br />
            Understand your <em>universe.</em>
          </h1>
          <p className="purpose">
            Preview a public GitHub repository or explore how files connect in
            an interactive 3D demo.
          </p>
          <form
            className="repository-form"
            action="/explore"
            method="get"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              const target = repositoryAddress(input.current?.value ?? "");
              if (!target) {
                setInvalid(true);
                input.current?.focus();
                return;
              }
              window.location.assign(
                `/explore?url=${target.owner}/${target.repo}`,
              );
            }}
          >
            <label htmlFor="repo">Public GitHub repository</label>
            <div className="address">
              <Icon name="github" />
              <Input
                id="repo"
                name="url"
                required
                type="text"
                inputMode="url"
                ref={input}
                placeholder="owner/repo or GitHub URL"
                autoCorrect="off"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={invalid}
                aria-describedby={invalid ? "address-error" : undefined}
                onChange={() => setInvalid(false)}
              />
            </div>
            {invalid && (
              <p id="address-error" role="alert">
                Enter owner/repo, github.com/owner/repo or
                https://github.com/owner/repo.
              </p>
            )}
            <div className="actions">
              <Button type="submit">
                Explore Repository <Icon name="arrow" />
              </Button>
              <a href="/demo" className={action({ variant: "outline" })}>
                <Icon name="play" />
                Try Demo
              </a>
            </div>
          </form>
          <p className="example">
            Try it with{" "}
            <a href="/explore?url=NikolaBudalic/gitverse">
              NikolaBudalic/gitverse <Icon name="arrow" />
            </a>
          </p>
        </section>
        <CityPreview />
      </div>
      <div className="benefits container-width">
        <div>
          <Icon name="cube" />
          <div>
            <h2>3D code city</h2>
            <p>See each file as a building.</p>
          </div>
        </div>
        <div>
          <Icon name="connections" />
          <div>
            <h2>File dependencies</h2>
            <p>Trace imports in both directions.</p>
          </div>
        </div>
        <div>
          <Icon name="shield" />
          <div>
            <h2>Browser-based</h2>
            <p>No account or token required.</p>
          </div>
        </div>
      </div>
    </>
  );
}
