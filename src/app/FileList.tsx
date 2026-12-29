import { useState, useLayoutEffect, useRef } from "react";
import type { Building } from "../domain/city";
import { palette, samplePalette } from "../scene/palette";

const pageSize = 25;

export function FileList({
  files,
  selected,
  onSelect,
}: {
  files: readonly Building[];
  selected: string | null;
  onSelect: ((path: string) => void) | undefined;
}) {
  const selectedButton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    selectedButton.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  const [start, setStart] = useState(0);
  const end = Math.min(start + pageSize, files.length);
  return (
    <>
      {files.length > pageSize && (
        <nav aria-label="File pages">
          <span aria-live="polite">
            {start + 1}–{end} of {files.length.toLocaleString("en-US")} files
          </span>
          <button
            disabled={start === 0}
            onClick={() => setStart(start - pageSize)}
          >
            Previous
          </button>
          <button disabled={end === files.length} onClick={() => setStart(end)}>
            Next
          </button>
        </nav>
      )}
      <table aria-label={onSelect ? "Sample files" : "Generated files"}>
        <thead>
          <tr>
            <th>File</th>
            <th>Lines</th>
            <th>Functions</th>
          </tr>
        </thead>
        <tbody>
          {files.slice(start, end).map((file) => (
            <tr key={file.path}>
              <td>
                {onSelect ? (
                  <button
                    ref={selected === file.path ? selectedButton : null}
                    className="file-link"
                    aria-pressed={selected === file.path}
                    onClick={() => onSelect(file.path)}
                  >
                    <i style={{ backgroundColor: samplePalette[file.type] }} />
                    {file.path}
                  </button>
                ) : (
                  <>
                    <i style={{ backgroundColor: palette[file.type] }} />
                    {file.path}
                  </>
                )}
              </td>
              <td>{file.lines}</td>
              <td>{file.functions}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
