import { useLayoutEffect, useRef, type RefObject } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Color, InstancedMesh, Matrix4, NoColorSpace } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { blockPitch, type City } from "../domain/city";
import { palette } from "./palette";
import {
  streetFragment,
  streetVertex,
  towerFragment,
  towerVertex,
} from "./materials";

export type Command = "closer" | "farther" | "rotate" | "reset";
interface Props {
  city: City;
  commandRef: RefObject<((action: Command) => void) | null>;
  onLost: () => void;
}

function Camera({ city, commandRef, onLost }: Props) {
  const { camera, gl, size, invalidate } = useThree();
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    const orbit = new OrbitControls(camera, canvas);
    const diagonal = Math.hypot(city.width, city.depth);
    const fit =
      (size.width <= 700
        ? Math.min(size.width * 0.96, Math.max(1, size.height - 280) * 1.35)
        : Math.min(size.width * 0.83, size.height * 1.38)) / diagonal;
    orbit.target.set(0, Math.min(1.2, city.depth * 0.06), 0);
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
  }, [camera, city, commandRef, gl, invalidate, onLost, size]);
  return null;
}

function Blocks({ city }: { city: City }) {
  const towers = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = towers.current;
    if (!mesh) return;
    const matrix = new Matrix4();
    const tint = new Color();
    city.buildings.forEach(({ height, width, x, z, type }, i) => {
      matrix.makeScale(width, height, width).setPosition(x, height / 2, z);
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, tint.setStyle(palette[type], NoColorSpace));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [city]);

  return (
    <>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[1024, 1024]} />
        <shaderMaterial
          vertexShader={streetVertex}
          fragmentShader={streetFragment}
          uniforms={{
            span: { value: [city.width, city.depth] },
            pitch: { value: blockPitch },
          }}
        />
      </mesh>
      <instancedMesh
        ref={towers}
        args={[undefined, undefined, city.buildings.length]}
      >
        <boxGeometry />
        <shaderMaterial
          vertexShader={towerVertex}
          fragmentShader={towerFragment}
        />
      </instancedMesh>
    </>
  );
}

export default function CityView(props: Props) {
  return (
    <Canvas
      orthographic
      camera={{ near: 0.1, far: 1000 }}
      frameloop="demand"
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: false }}
    >
      <Camera {...props} />
      <Blocks city={props.city} />
    </Canvas>
  );
}
