import { useState } from "react";
import { sampleRepository } from "../../demo/repository";
import { city } from "./city";

const files = sampleRepository().files.filter((file) =>
  ["main.ts", "store.ts", "config.ts"].includes(file.path),
);

export function CityPreview() {
  const [active, setActive] = useState<string | null>(null);
  return (
    <section
      className="skyline"
      aria-label="Illustrated city with example imports"
    >
      {city}
      {files.map(({ path, localImports }) => {
        const open = active === path;
        return (
          <button
            type="button"
            key={path}
            className="pin"
            aria-expanded={open}
            onClick={() => setActive(open ? null : path)}
          >
            <span>{path}</span>
            {open && <small>Imports {localImports.join(", ")}</small>}
          </button>
        );
      })}
    </section>
  );
}
