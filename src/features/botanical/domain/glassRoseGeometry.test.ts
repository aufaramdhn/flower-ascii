import { describe, expect, it } from "vitest";
import { buildEmbersGeometry, buildGlassRoseGeometry } from "./glassRoseGeometry";

function assertFiniteArray(arr: ArrayLike<number>): void {
  let ok = true;
  for (let i = 0; i < arr.length; i++) {
    if (!Number.isFinite(arr[i])) {
      ok = false;
      break;
    }
  }
  expect(ok).toBe(true);
}

describe("glassRoseGeometry (Engine A object-space micro-glyph cloud)", () => {
  it("generates ~39k finite points with wide lush blooming rose proportions", () => {
    const { geometry, metrics } = buildGlassRoseGeometry();

    expect(metrics.vertexCount).toBeGreaterThan(35000);
    // Wide lush open garden rose silhouette matching Video 3 (width >= 0.9 * height)
    expect(metrics.headWidth).toBeGreaterThan(metrics.headHeight * 0.9);

    for (const name of [
      "position",
      "aBudPos",
      "normal",
      "aTangent",
      "aEdgeFactor",
      "aPetalRank",
      "aPartType",
      "aShatterDir",
    ]) {
      const attr = geometry.getAttribute(name);
      expect(attr).toBeDefined();
      assertFiniteArray(attr.array);
    }

    geometry.dispose();
  });

  it("generates finite floating ember particle geometry", () => {
    const embers = buildEmbersGeometry(650);
    const pos = embers.getAttribute("position");
    expect(pos.count).toBe(650);
    assertFiniteArray(pos.array);
    embers.dispose();
  });
});
