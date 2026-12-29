import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import {
  Canvas,
  useFrame,
  useThree,
  type ThreeEvent,
} from "@react-three/fiber";
import { Color, InstancedMesh, Matrix4, NoColorSpace, Vector3 } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { blockPitch, type City } from "../domain/city";
import { palette, samplePalette } from "./palette";
import {
  sampleGround,
  streetFragment,
  streetVertex,
  towerFragment,
  towerVertex,
} from "./materials";

export type Command = "closer" | "farther" | "rotate" | "reset";
interface Props {
  city: City;
  sample: boolean;
  selected: string | null;
  onSelect: (path: string) => void;
  commandRef: RefObject<((action: Command) => void) | null>;
  onLost: () => void;
}

function Camera({ city, sample, commandRef, onLost }: Props) {
  const { camera, gl, size, invalidate } = useThree();
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    const orbit = new OrbitControls(camera, canvas);
    const diagonal = Math.hypot(city.width, city.depth);
    // Leave room for the stacked controls on phones and the file labels on small desktops.
    const narrow = size.width <= 700;
    const inset = narrow ? 335 : size.width < 950 ? 280 : 165;
    const fit = sample
      ? Math.min(size.width * 0.94, Math.max(150, size.height - inset) * 1.35) /
        6.3
      : (size.width <= 700
          ? Math.min(size.width * 0.96, Math.max(1, size.height - 280) * 1.35)
          : Math.min(size.width * 0.83, size.height * 1.38)) / diagonal;
    orbit.target.set(
      0,
      sample
        ? narrow
          ? 1.08
          : size.width < 950
            ? 0.84
            : 0.45
        : Math.min(1.2, city.depth * 0.06),
      0,
    );
    camera.position
      .set(0.59, 0.65, 0.91)
      .multiplyScalar(diagonal * 2)
      .add(orbit.target);

    orbit.minZoom = fit * 0.45;
    orbit.maxZoom = fit * 10;
    orbit.minPolarAngle = 0.15;
    orbit.maxPolarAngle = Math.PI * 0.46;
    orbit.update();
    orbit.saveState();
    orbit.zoom0 = fit;
    orbit.reset();
    const change = () => invalidate();
    orbit.addEventListener("change", change);
    orbit.listenToKeyEvents(canvas);
    canvas.setAttribute("tabindex", "0");
    canvas.setAttribute(
      "aria-label",
      "3D city. Arrow keys pan. Use the camera controls to rotate, zoom or reset.",
    );
    canvas.addEventListener("webglcontextlost", onLost);
    const shortcut = (event: KeyboardEvent) => {
      if (
        event.key.toLowerCase() === "r" &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        !(
          event.target instanceof HTMLElement &&
          event.target.closest("input, textarea, select, [contenteditable]")
        )
      ) {
        orbit.reset();
      }
    };
    window.addEventListener("keydown", shortcut);
    commandRef.current = (action) => {
      switch (action) {
        case "closer":
          orbit.dollyIn(0.8);
          break;
        case "farther":
          orbit.dollyOut(0.8);
          break;
        case "rotate":
          orbit.rotateLeft(Math.PI / 6);
          break;
        case "reset":
          orbit.reset();
          break;
      }
    };
    invalidate();
    return () => {
      commandRef.current = null;
      canvas.removeEventListener("webglcontextlost", onLost);
      window.removeEventListener("keydown", shortcut);
      orbit.removeEventListener("change", change);
      orbit.dispose();
    };
  }, [camera, city, commandRef, gl, invalidate, onLost, sample, size]);
  return null;
}

function Blocks({ city, sample, selected, onSelect }: Props) {
  const active = city.buildings.findIndex((b) => b.path === selected);
  const ground = useMemo(
    () =>
      sample
        ? {
            lots: {
              value: Array.from({ length: 6 }, (_, i) => {
                const lot = city.buildings[i];
                return lot ? [lot.x, lot.z] : [1000, 1000];
              }).flat(),
            },
            selected: { value: active },
          }
        : {
            span: { value: [city.width, city.depth] },
            pitch: { value: blockPitch },
          },
    [city, sample, active],
  );
  const towers = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = towers.current;
    if (!mesh) return;
    const matrix = new Matrix4();
    const tint = new Color();
    city.buildings.forEach(({ height, width, x, z, type }, i) => {
      matrix.makeScale(width, height, width).setPosition(x, height / 2, z);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(
        i,
        tint.setStyle((sample ? samplePalette : palette)[type], NoColorSpace),
      );
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [city, sample]);

  return (
    <>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[1024, 1024]} />
        <shaderMaterial
          vertexShader={streetVertex}
          key={sample ? "lots" : "streets"}
          fragmentShader={sample ? sampleGround : streetFragment}
          uniforms={ground}
        />
      </mesh>
      <instancedMesh
        ref={towers}
        {...(sample
          ? {
              onClick: (event: ThreeEvent<MouseEvent>) => {
                event.stopPropagation();
                if (
                  event.delta > 4 ||
                  event.button !== 0 ||
                  event.instanceId === undefined
                )
                  return;
                const file = city.buildings[event.instanceId];
                if (file) onSelect(file.path);
              },
            }
          : {})}
        args={[undefined, undefined, city.buildings.length]}
      >
        <boxGeometry />
        <shaderMaterial
          uniforms={{
            selected: { value: active },
            sampleCity: { value: sample },
          }}
          vertexShader={towerVertex}
          fragmentShader={towerFragment}
        />
      </instancedMesh>
    </>
  );
}

// Keep HTML labels aligned with the projected roofs without updating React on every frame.
function RoofLabels({
  city,
  labels,
}: {
  city: City;
  labels: RefObject<HTMLDivElement | null>;
}) {
  const point = useMemo(() => new Vector3(), []);
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();
    const nodes = labels.current?.children;
    if (!nodes) return;
    city.buildings.forEach((file, i) => {
      const node = nodes.item(i);
      if (!(node instanceof HTMLElement)) return;
      point
        .set(file.x, file.height + file.width * 0.45, file.z)
        .project(camera);
      const x = ((1 + point.x) * size.width) / 2;
      const y = ((1 - point.y) * size.height) / 2;
      node.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
    });
  });
  return null;
}

export default function CityView(props: Props) {
  const labels = useRef<HTMLDivElement>(null);
  return (
    <>
      <Canvas
        orthographic
        camera={{ near: 0.1, far: 1000 }}
        frameloop="demand"
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: false }}
      >
        <Camera {...props} />
        <Blocks {...props} />
        {props.sample && <RoofLabels labels={labels} city={props.city} />}
      </Canvas>
      {props.sample && (
        <div ref={labels} className="roof-labels" aria-hidden="true">
          {props.city.buildings.map((file) => (
            <span
              key={file.path}
              className={file.path === props.selected ? "chosen" : ""}
            >
              {file.path}
            </span>
          ))}
        </div>
      )}
    </>
  );
}
