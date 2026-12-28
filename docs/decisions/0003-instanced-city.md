# 0003 · Draw the buildings in a single batch

## Decision

[The prototype](../../src/scene/CityView.tsx) uses Three.js 0.188.0 and React Three Fiber 9.8.2. It draws one box geometry with per-file transforms and colours in one instanced call. A second call draws the streets on a plane. Windows and road markings are shader details. A separate mesh per file would increase scene traversal and draw submissions. [Instancing](https://r3f.docs.pmnd.rs/advanced/scaling-performance#instancing) trades those costs for a shared geometry and material.

[Generated fixtures](../../src/domain/city.ts) use blocks of 25 files, stable paths and bounded dimensions. The 5,000-file case deliberately renders every building to stress the renderer. Grouping larger imports and selecting files are outside this experiment.

Three's OrbitControls responds to pointer, wheel and keyboard input. Only a change invalidates the resting scene. The text view uses the same generated data, works without the lazy 3D bundle and remains available after a graphics failure. The scene, controls and graphics libraries add about 254 kB compressed to the graphical path. Revisit the material and level of detail if a representative machine misses the frame budget.

## Reproduce

Run `pnpm exec playwright install --only-shell chromium` once, then `pnpm benchmark`. The [driver](../../tests/benchmark/city.ts) builds the app and serves it on loopback port 4174. It starts a fresh page load for each run and uses a mouse drag to warm up for two seconds. It then moves horizontally by one canvas height over ten seconds. At the pinned rotation speed this produces one 360° orbit.

The driver counts WebGL draw calls directly on the canvas. It checks the instance count and requires one instanced batch per rendered frame. Each interval measures the elapsed animation-frame timestamp between draws. Skipped updates extend that interval. The measurements include browser scheduling and refresh limits. GPU execution time is a separate metric and was not measured.

Compare the median of three run medians and the median of three nearest-rank p95 values. The [engineering target](../ENGINEERING.md) is p95 at or below 33 ms for 1,000 buildings. Timing is hardware-dependent and stays outside CI.

## Measurements

Windows 11 Pro 10.0.26300, Intel Core Ultra 7 255H, Intel Arc 140T via ANGLE Direct3D 11. Headless Chromium 161.0.8219.4 with GPU enabled, 1,440 × 900 CSS pixels, 1,440 × 844 canvas below the header, pixel ratio 1.

| Files | Frames per run | Median per run (ms) | p95 per run (ms) | Median of p95 (ms) | Draws per frame |
| ---: | --- | --- | --- | ---: | ---: |
| 100 | 601 / 601 / 601 | 16.7 / 16.7 / 16.7 | 16.7 / 16.8 / 16.7 | 16.7 | 2 |
| 1,000 | 601 / 599 / 601 | 16.7 / 16.7 / 16.7 | 16.8 / 16.7 / 16.7 | 16.7 | 2 |
| 5,000 | 601 / 601 / 601 | 16.7 / 16.7 / 16.7 | 16.8 / 16.7 / 16.8 | 16.8 | 2 |

At 1,000 files the p95 cleared the 33 ms target. Similar frame intervals at different sizes reflect the refresh cadence of this browser. They do not establish GPU headroom.

## Other observations

- Chrome 159.0.8154.113 returned to the original image after orbit, pan, mouse wheel, keyboard pan, rotate and zoom, each followed by R. The canvas and live WebGL 2 context counts were both one at the start and after five and ten reloads. The page had zero dedicated workers at each sample.
- Browser tests cover unavailable graphics, a forced context loss, pagination, a narrow layout, view switches and the per-size instance count. Physical phones and other GPU families remain unmeasured.
- React Three Fiber 9.8.2 creates a Three.js Clock internally, which produces a deprecation warning with Three.js 0.188.0. Recheck on the next compatible Fiber update.
