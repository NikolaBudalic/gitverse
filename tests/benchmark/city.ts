import { cpus, platform, release } from "node:os";
import { chromium, type Page } from "@playwright/test";
import { preview } from "vite";

const viewport = { width: 1440, height: 900 };
const url = "http://127.0.0.1:4174/demo";
const sizes = [100, 1000, 5000];

async function sweep(page: Page, files: number) {
  await page.goto(url);
  await page
    .getByRole("button", { name: files.toLocaleString("en-US"), exact: true })
    .click();
  // Leaving the sample hides its file panel. The existing canvas already
  // has tabindex, but resizing its backing buffer rebinds OrbitControls.
  // At device scale 1, wait for the full viewport before starting the drag.
  await page
    .locator(`canvas[tabindex][width="${viewport.width}"]`)
    .waitFor({ timeout: 10000 });
  const start = { x: viewport.width / 2, y: viewport.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  try {
    return await page.evaluate(
      async ({ start, files }) => {
        const canvas = document.querySelector("canvas");
        const gl = canvas?.getContext("webgl2");
        if (!gl || !canvas) throw Error("WebGL 2 unavailable");
        const renderer = gl.getExtension("WEBGL_debug_renderer_info");
        const gpu = renderer
          ? String(gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL))
          : "unknown";

        // Count real WebGL submissions in the benchmark page only.
        let calls = 0;
        let instances = 0;
        let batches = 0;
        const indexed = gl.drawElements.bind(gl);
        const arrays = gl.drawArrays.bind(gl);
        const instanced = gl.drawElementsInstanced.bind(gl);
        const arrayInstances = gl.drawArraysInstanced.bind(gl);
        gl.drawElements = (...args) => {
          calls++;
          indexed(...args);
        };
        gl.drawArrays = (...args) => {
          calls++;
          arrays(...args);
        };
        gl.drawElementsInstanced = (...args) => {
          calls++;
          batches++;
          instances += args[4];
          instanced(...args);
        };
        gl.drawArraysInstanced = (...args) => {
          calls++;
          batches++;
          instances += args[3];
          arrayInstances(...args);
        };

        const tick = () =>
          new Promise<number>((resolve) => requestAnimationFrame(resolve));
        const frames: number[] = [];
        const draws = new Set<number>();
        // OrbitControls at unit rotation speed maps one canvas height to a full turn.
        const rotate = (turns: number) => {
          canvas.dispatchEvent(
            new PointerEvent("pointermove", {
              bubbles: true,
              pointerId: 1,
              pointerType: "mouse",
              buttons: 1,
              clientX: start.x + canvas.clientHeight * turns,
              clientY: start.y,
            }),
          );
        };
        let now = await tick();
        const warmup = now;
        while (now - warmup < 2000) {
          rotate((now - warmup) / 2000);
          now = await tick();
        }
        const begin = now;
        let previous = begin;

        do {
          calls = instances = batches = 0;
          rotate(1 + (now - begin) / 10000);
          now = await tick();
          if (gl.isContextLost())
            throw Error("WebGL context lost during sweep");
          if (calls > 0) {
            if (instances !== files || batches !== 1)
              throw Error(
                `Unexpected draw: ${instances} files in ${batches} batches`,
              );
            draws.add(calls);
            frames.push(now - previous);
            previous = now;
          }
        } while (now - begin < 10000);
        rotate(2);
        if (!frames.length || now - previous > 100)
          throw Error("Incomplete camera sweep");
        return {
          frames,
          draws: [...draws],
          gpu,
          dpr: devicePixelRatio,
          canvas: [canvas.width, canvas.height],
        };
      },
      { start, files },
    );
  } finally {
    await page.mouse.up();
  }
}

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const upper = sorted[mid];
  if (upper === undefined) throw Error("Missing samples");
  const lower = sorted[mid - 1] ?? upper;
  return sorted.length % 2 ? upper : (lower + upper) / 2;
}

async function benchmark() {
  const browser = await chromium.launch({ args: ["--enable-gpu"] });
  try {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    console.log({
      viewport,
      chromium: browser.version(),
      cpu: cpus()[0]?.model,
      os: platform() + " " + release(),
    });
    for (const files of sizes) {
      const medians: number[] = [];
      const tails: number[] = [];
      for (let run = 1; run <= 3; run++) {
        const { frames, draws, gpu, dpr, canvas } = await sweep(page, files);
        if (run === 1) console.log({ gpu, dpr, canvas });
        const p95 = frames.toSorted((a, b) => a - b)[
          Math.ceil(frames.length * 0.95) - 1
        ];
        if (p95 === undefined) throw Error("Missing p95");
        const middle = median(frames);
        medians.push(middle);
        tails.push(p95);
        console.log({
          files,
          run,
          frames: frames.length,
          medianMs: middle.toFixed(2),
          p95Ms: p95.toFixed(2),
          draws,
        });
      }
      console.log(
        `${files} files: median ${median(medians).toFixed(2)} ms, p95 ${median(tails).toFixed(2)} ms`,
      );
    }
  } finally {
    await browser.close();
  }
}

const server = await preview({
  preview: { host: "127.0.0.1", port: 4174, strictPort: true },
});
try {
  await benchmark();
} finally {
  await server.close();
}
