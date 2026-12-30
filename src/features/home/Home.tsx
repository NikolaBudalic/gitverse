import { useRef, useState } from "react";
import { action, Button, Input } from "../../ui/controls";
import { Icon } from "../../ui/Icon";
import { CityPreview } from "./CityPreview";
import { repositoryAddress } from "./repository";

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
              const field = input.current;
              if (!field || !repositoryAddress(field.value)) {
                event.preventDefault();
                setInvalid(true);
                field?.focus();
              }
            }}
          >
            <label htmlFor="repo">GitHub repository URL</label>
            <div className="address">
              <Icon name="github" />
              <Input
                id="repo"
                name="url"
                required
                type="url"
                inputMode="url"
                ref={input}
                placeholder="https://github.com/owner/repository"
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
                Enter a public repository URL like
                https://github.com/owner/repository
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
            <a href="/explore?url=https://github.com/NikolaBudalic/gitverse">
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
