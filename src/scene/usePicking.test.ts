// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import {
  BoxGeometry,
  InstancedMesh,
  MeshBasicMaterial,
  OrthographicCamera,
} from "three";
import { expect, test, vi } from "vitest";
import { generateCity, type City } from "../domain/city";
import { usePicking } from "./usePicking";

test("switching away from the sample removes all picking work", () => {
  const canvas = document.createElement("canvas");
  vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 100, 100),
  );
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.z = 3;
  camera.updateMatrixWorld();
  const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 1);
  const raycast = vi.spyOn(mesh, "raycast");
  const ref = { current: mesh };
  const select = vi.fn();
  const city = generateCity(100);
  const initialProps: { sample: City | null } = { sample: city };
  const hook = renderHook(
    ({ sample }: { sample: City | null }) =>
      usePicking(canvas, camera, ref, sample, select),
    { initialProps },
  );
  function click() {
    for (const type of ["pointerdown", "pointerup"])
      canvas.dispatchEvent(
        new PointerEvent(type, {
          isPrimary: true,
          pointerId: 1,
          clientX: 50,
          clientY: 50,
        }),
      );
  }
  click();
  expect(select).toHaveBeenCalledWith(city.buildings[0]?.path);
  expect(raycast).toHaveBeenCalledTimes(1);
  hook.rerender({ sample: null });
  click();
  expect(raycast).toHaveBeenCalledTimes(1);
  expect(select).toHaveBeenCalledTimes(1);
  hook.unmount();
  mesh.geometry.dispose();
  mesh.material.dispose();
  mesh.dispose();
});
