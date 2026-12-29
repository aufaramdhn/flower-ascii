import { describe, expect, it } from "vitest";
import {
  buildBokehFirefliesGeometry,
  buildDriftingPetalsGeometry,
} from "./pastelAmbientGeometry";

function assertFiniteRange(arr: ArrayLike<number>, checkUnit: boolean): void {
  let finite = true;
  let inRange = true;
  for (let i = 0; i < arr.length; i++) {
    const val = arr[i];
    if (!Number.isFinite(val)) {
      finite = false;
      break;
    }
    if (checkUnit && (val < 0 || val > 1)) {
      inRange = false;
      break;
    }
  }
  expect(finite).toBe(true);
  if (checkUnit) expect(inRange).toBe(true);
}

describe("pastelAmbientGeometry", () => {
  it("builds instanced drifting petals with valid finite attributes", () => {
    const geo = buildDriftingPetalsGeometry(48);
    expect(geo.instanceCount).toBe(48);

    for (const name of ["position", "normal", "uv", "aOrigin", "aPetalColor", "aSeed"]) {
      const attr = geo.getAttribute(name);
      expect(attr).toBeDefined();
      assertFiniteRange(attr.array, name === "aPetalColor");
    }

    geo.dispose();
  });

  it("builds bokeh & fireflies point cloud with valid finite attributes", () => {
    const geo = buildBokehFirefliesGeometry(75);
    const pos = geo.getAttribute("position");
    expect(pos.count).toBe(75);

    for (const name of ["position", "aColor", "aSize", "aSeed"]) {
      const attr = geo.getAttribute(name);
      expect(attr).toBeDefined();
      assertFiniteRange(attr.array, name === "aColor");
    }

    geo.dispose();
  });
});
