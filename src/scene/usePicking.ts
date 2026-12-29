import { useLayoutEffect, type RefObject } from "react";
import { Raycaster, Vector2, type Camera, type InstancedMesh } from "three";
import type { City } from "../domain/city";

// Pointer state lives for exactly one sample load. The stress presets must not
// register an interactive mesh or pay a pick cost on every camera gesture.
export function usePicking(
  canvas: HTMLCanvasElement,
  camera: Camera,
  towers: RefObject<InstancedMesh | null>,
  city: City | null,
  onSelect: (path: string) => void,
): void {
  useLayoutEffect(() => {
    const mesh = towers.current;
    if (!city || !mesh) return;
    const ray = new Raycaster();
    const point = new Vector2();
    let press: { id: number; x: number; y: number } | null = null;
    function start(event: PointerEvent) {
      press =
        event.button === 0 && event.isPrimary
          ? { id: event.pointerId, x: event.clientX, y: event.clientY }
          : null;
    }
    function cancel() {
      press = null;
    }
    function move(event: PointerEvent) {
      if (
        press &&
        (event.pointerId !== press.id ||
          Math.hypot(event.clientX - press.x, event.clientY - press.y) > 4)
      )
        cancel();
    }
    const end = (event: PointerEvent) => {
      move(event);
      if (!press) return;
      const { x, y } = press;
      cancel();
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      point.set(
        ((x - bounds.left) / bounds.width) * 2 - 1,
        1 - ((y - bounds.top) / bounds.height) * 2,
      );
      ray.setFromCamera(point, camera);
      const index = ray.intersectObject(mesh, false)[0]?.instanceId;
      const file = index === undefined ? undefined : city.buildings[index];
      if (file) onSelect(file.path);
    };
    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", cancel);
    canvas.addEventListener("lostpointercapture", cancel);
    return () => {
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", end);
      canvas.removeEventListener("pointercancel", cancel);
      canvas.removeEventListener("lostpointercapture", cancel);
    };
  }, [camera, canvas, city, onSelect, towers]);
}
