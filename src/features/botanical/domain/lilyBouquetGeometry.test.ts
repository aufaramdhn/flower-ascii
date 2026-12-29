import { describe, expect, it } from "vitest";
import { buildButterflyGeometry } from "./butterflyGeometry";
import { buildLilyBouquetGeometry } from "./lilyBouquetGeometry";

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

describe("lilyBouquetGeometry & butterflyGeometry (Engine B high-density pixel splats)", () => {
  it("generates >100k finite lily bouquet pixel splats with valid colors and nook", () => {
    const { geometry, vertexCount } = buildLilyBouquetGeometry();
    expect(vertexCount).toBeGreaterThan(100000);

    for (const name of ["position", "normal", "aColor", "aNook", "aOrder", "aShatterDir"]) {
      const attr = geometry.getAttribute(name);
      expect(attr).toBeDefined();
      assertFiniteRange(attr.array, name === "aColor" || name === "aNook");
    }

    geometry.dispose();
  });

  it("generates >1500 finite blue morpho butterfly pixel splats", () => {
    const geo = buildButterflyGeometry("morpho");
    const pos = geo.getAttribute("position");
    const side = geo.getAttribute("aWingSide");
    expect(pos.count).toBeGreaterThan(1500);
    expect(side.count).toBe(pos.count);
    assertFiniteRange(pos.array, false);
    geo.dispose();
  });

  it("generates >1500 finite pearl-gold butterfly pixel splats", () => {
    const geo = buildButterflyGeometry("pearl");
    const pos = geo.getAttribute("position");
    const colors = geo.getAttribute("aColor");
    expect(pos.count).toBeGreaterThan(1500);
    assertFiniteRange(pos.array, false);
    assertFiniteRange(colors.array, true);
    geo.dispose();
  });
});
