import { useState } from "react";
import type { Building } from "../domain/city";
import { palette } from "../scene/palette";

const pageSize = 25;

export function FileList({ files }: { files: readonly Building[] }) {
  const [start, setStart] = useState(0);
  const end = Math.min(start + pageSize, files.length);
  return (
    <>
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
      <table aria-label="Generated files">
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
                <i style={{ backgroundColor: palette[file.type] }} />
                {file.path}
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
