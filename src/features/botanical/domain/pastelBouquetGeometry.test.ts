import { describe, expect, it } from "vitest";
import { buildPastelBouquetGeometry } from "./pastelBouquetGeometry";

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

describe("pastelBouquetGeometry", () => {
  it("generates >100k finite pixel splats with valid colors and nook", () => {
    const { geometry, vertexCount } = buildPastelBouquetGeometry();
    expect(vertexCount).toBeGreaterThan(100000);

    for (const name of ["position", "normal", "aColor", "aNook", "aOrder", "aShatterDir"]) {
      const attr = geometry.getAttribute(name);
      expect(attr).toBeDefined();
      assertFiniteRange(attr.array, name === "aColor" || name === "aNook");
    }

    geometry.dispose();
  });

  it("supports adaptive mobile density scaling with finite lower point count", () => {
    const full = buildPastelBouquetGeometry(1.0);
    const mobile = buildPastelBouquetGeometry(0.56);

    expect(mobile.vertexCount).toBeLessThan(full.vertexCount);
    expect(mobile.vertexCount).toBeGreaterThan(40000);
    assertFiniteRange(mobile.geometry.getAttribute("position").array, false);

    full.geometry.dispose();
    mobile.geometry.dispose();
  });
});
