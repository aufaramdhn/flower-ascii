import * as THREE from "three";
import {
  addWovenBowSplats,
  buildBasisFromNormal,
  mix,
  mulberry32,
  sampleSurfaceSheet,
  smoothstep,
  SplatCloudBuilder,
  TAU,
} from "./splatBuilder";

interface DaisyHeadSpec {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  scale: number;
}

/**
 * High-density Z-buffered pixel-splat Dusk Daisies bouquet (~130,000 pts)
 * matching Video 2 (diamondart.dev):
 * - 17 lush daisies in a full upright teardrop dome
 * - Organic Bud -> Bloom unfurling via aBudPos
 * - 26 slender grooved white ray petals per daisy + golden phyllotaxis disc center
 * - Tightly gathered green stems + signature large woven champagne-gold bow
 */
export function buildDuskDaisiesGeometry(densityScale = 1.0): {
  geometry: THREE.BufferGeometry;
  vertexCount: number;
} {
  const builder = new SplatCloudBuilder(2026);
  const rand = mulberry32(4411);
  const waistY = -0.36;
  const scaleRoot = Math.sqrt(Math.max(0.35, Math.min(1.0, densityScale)));
  const sc = (n: number, minVal: number) => Math.max(minVal, Math.round(n * scaleRoot));

  // 17 lush white daisies arranged in a balanced full bouquet dome
  const heads: DaisyHeadSpec[] = [
    // Tall crown (3)
    { x: 0.0, y: 1.24, z: 0.02, nx: 0.0, ny: 0.94, nz: 0.34, scale: 1.02 },
    { x: -0.44, y: 1.12, z: -0.14, nx: -0.38, ny: 0.88, nz: 0.28, scale: 0.94 },
    { x: 0.44, y: 1.10, z: -0.12, nx: 0.38, ny: 0.88, nz: 0.28, scale: 0.94 },
    // Mid-upper ring (6)
    { x: -0.68, y: 0.86, z: 0.28, nx: -0.52, ny: 0.68, nz: 0.52, scale: 0.96 },
    { x: 0.0, y: 0.94, z: 0.46, nx: 0.0, ny: 0.66, nz: 0.75, scale: 1.06 },
    { x: 0.68, y: 0.84, z: 0.30, nx: 0.52, ny: 0.66, nz: 0.54, scale: 0.96 },
    { x: -0.46, y: 0.82, z: -0.52, nx: -0.48, ny: 0.70, nz: -0.52, scale: 0.90 },
    { x: 0.48, y: 0.80, z: -0.52, nx: 0.48, ny: 0.70, nz: -0.52, scale: 0.90 },
    { x: 0.0, y: 0.92, z: -0.62, nx: 0.0, ny: 0.74, nz: -0.66, scale: 0.88 },
    // Front & outer lower ring (8)
    { x: -0.42, y: 0.54, z: 0.66, nx: -0.32, ny: 0.44, nz: 0.84, scale: 0.98 },
    { x: 0.40, y: 0.50, z: 0.66, nx: 0.30, ny: 0.42, nz: 0.86, scale: 0.96 },
    { x: -0.94, y: 0.46, z: 0.04, nx: -0.82, ny: 0.46, nz: 0.34, scale: 0.88 },
    { x: 0.94, y: 0.44, z: 0.02, nx: 0.82, ny: 0.46, nz: 0.34, scale: 0.88 },
    { x: -0.66, y: 0.24, z: 0.48, nx: -0.56, ny: 0.24, nz: 0.80, scale: 0.84 },
    { x: 0.66, y: 0.24, z: 0.46, nx: 0.56, ny: 0.24, nz: 0.80, scale: 0.86 },
    { x: 0.0, y: 0.22, z: 0.78, nx: 0.0, ny: 0.20, nz: 0.98, scale: 0.92 },
    { x: 0.0, y: 0.44, z: -0.78, nx: 0.0, ny: 0.38, nz: -0.92, scale: 0.84 },
  ];

  heads.forEach((h, hIdx) => {
    const toWorld = buildBasisFromNormal(h.nx, h.ny, h.nz);
    const discRadius = 0.165 * h.scale;
    const headShatter: [number, number, number] = [h.nx * 1.1, h.ny * 0.9 + 0.35, h.nz * 1.1];

    // 1. Golden phyllotaxis disc center with floret micro-relief (~760 splats)
    sampleSurfaceSheet(
      sc(38, 22),
      sc(20, 12),
      (u, v) => {
        const a = u * TAU;
        const rNorm = Math.pow(v, 0.72);
        const r = discRadius * rNorm;
        const dome = Math.cos(rNorm * Math.PI * 0.48) * 0.074 * h.scale;
        const floret = Math.sin(a * 16.0 + rNorm * 32.0) * 0.011 * h.scale * Math.sin(rNorm * Math.PI);
        const [wx, wy, wz] = toWorld(Math.cos(a) * r, dome + floret, Math.sin(a) * r);
        const [bx, by, bz] = toWorld(Math.cos(a) * r * 0.58, dome * 0.92 + 0.05, Math.sin(a) * r * 0.58);

        const dimple = 1.0 - smoothstep(0.0, 0.28, rNorm);
        const rimT = smoothstep(0.65, 1.0, rNorm);
        // Olive-brown dimple heart -> warm golden dome -> marigold-amber outer edge
        let cr = mix(0.98, 0.72, rimT);
        let cg = mix(0.79, 0.39, rimT);
        let cb = mix(0.18, 0.05, rimT);
        cr = mix(cr, 0.48, dimple * 0.65);
        cg = mix(cg, 0.34, dimple * 0.65);
        cb = mix(cb, 0.08, dimple * 0.65);

        return {
          x: h.x + wx,
          y: h.y + wy,
          z: h.z + wz,
          bx: h.x + bx,
          by: h.y + by,
          bz: h.z + bz,
          r: cr,
          g: cg,
          b: cb,
          nook: clamp01(0.55 + 0.45 * (1.0 - rimT * 0.75) + floret * 18.0),
          thin: 0.08,
          gloss: 0.16,
          size: 1.05,
        };
      },
      builder,
      headShatter,
      hIdx * 101 + 1,
      0.55,
      0.28
    );

    // 2. 26 Slender curved white ray petals in 2 staggered whorls (~4,200 splats/head)
    const petalCount = 26;
    for (let p = 0; p < petalCount; p++) {
      const whorl = p % 2;
      const angle = (p / petalCount) * TAU + (rand() - 0.5) * 0.04;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const pLen = (0.34 + whorl * 0.045 + (rand() - 0.5) * 0.035) * h.scale;
      const pWid = (0.042 + whorl * 0.005) * h.scale;
      const baseTilt = whorl === 0 ? 0.075 : -0.025;

      sampleSurfaceSheet(
        sc(7, 5),
        sc(22, 13),
        (uNorm, v) => {
          const u = uNorm * 2 - 1;
          const env = Math.pow(Math.sin(Math.pow(v, 0.60) * Math.PI * 0.94), 0.52);
          const notch = Math.pow(v, 6.0) * (1.0 - Math.abs(u)) * 0.02 * h.scale;
          const width = pWid * (0.45 + 0.76 * env);
          const rad = discRadius * 0.85 + v * pLen - notch;
          const groove = (1.0 - u * u) * 0.015 * h.scale * Math.sin(v * Math.PI);
          const arch =
            (Math.sin(v * Math.PI * 0.86) * 0.052 - Math.pow(v, 2.2) * 0.095 + v * baseTilt) *
            h.scale;

          const [wx, wy, wz] = toWorld(ca * rad - sa * u * width, arch - groove, sa * rad + ca * u * width);

          // Closed upright bud position (matches Video 2 00:00 -> 00:03 organic unfurling)
          const budR = discRadius * 0.68 + v * pLen * 0.24 * Math.sin(v * 1.4);
          const budY = v * pLen * 0.86;
          const budW = width * 0.78;
          const [bx, by, bz] = toWorld(ca * budR - sa * u * budW, budY, sa * budR + ca * u * budW);

          const baseBlend = smoothstep(0.0, 0.42, v);
          const shade = 0.92 + 0.08 * Math.sin(v * Math.PI * 0.85);
          return {
            x: h.x + wx,
            y: h.y + wy,
            z: h.z + wz,
            bx: h.x + bx,
            by: h.y + by,
            bz: h.z + bz,
            r: mix(0.84, 0.99, baseBlend) * shade,
            g: mix(0.79, 0.96, baseBlend) * shade,
            b: mix(0.71, 0.90, baseBlend) * shade,
            nook: (0.48 + 0.52 * baseBlend) * (whorl === 0 ? 1.0 : 0.86),
            thin: 0.92 * smoothstep(0.08, 0.6, v),
            gloss: 0.14,
            size: 1.08,
          };
        },
        builder,
        [headShatter[0] + ca * 0.35, headShatter[1], headShatter[2] + sa * 0.35],
        hIdx * 101 + p * 7 + 13,
        0.55 + hIdx * 0.015,
        0.22
      );
    }

    // 3. Green calyx cup beneath head
    const [sbx, sby, sbz] = toWorld(0, -0.045 * h.scale, 0);
    const stemTopX = h.x + sbx;
    const stemTopY = h.y + sby;
    const stemTopZ = h.z + sbz;

    sampleSurfaceSheet(
      sc(18, 12),
      sc(7, 5),
      (u, v) => {
        const a = u * TAU;
        const r = mix(0.032, discRadius * 0.64, v);
        const ly = mix(-0.08, -0.015, v) * h.scale;
        const [wx, wy, wz] = toWorld(Math.cos(a) * r, ly, Math.sin(a) * r);
        return {
          x: h.x + wx,
          y: h.y + wy,
          z: h.z + wz,
          r: mix(0.18, 0.34, v),
          g: mix(0.38, 0.54, v),
          b: mix(0.12, 0.22, v),
          nook: 0.45 + 0.42 * v,
          thin: 0.2,
          gloss: 0.22,
          size: 1.02,
        };
      },
      builder,
      headShatter,
      hIdx * 101 + 99,
      0.3
    );

    // 4. Curved green stem gathering through waist bow and fanning at cut ends
    const waistX = h.x * 0.13;
    const waistZ = h.z * 0.13;
    const endX = -h.x * 0.26;
    const endY = -1.52 - rand() * 0.12;
    const endZ = -h.z * 0.26;

    sampleSurfaceSheet(
      sc(12, 8),
      sc(54, 30),
      (u, v) => {
        const a = u * TAU;
        const omt = 1 - v;
        const cx = omt * omt * stemTopX + 2 * omt * v * waistX * 1.1 + v * v * endX;
        const cy = omt * omt * stemTopY + 2 * omt * v * waistY + v * v * endY;
        const cz = omt * omt * stemTopZ + 2 * omt * v * waistZ * 1.1 + v * v * endZ;
        const rad = 0.025 * h.scale;
        const knotDist = Math.abs(cy - waistY);
        const knotAO = 0.38 + 0.62 * smoothstep(0.0, 0.36, knotDist);
        return {
          x: cx + Math.cos(a) * rad,
          y: cy,
          z: cz + Math.sin(a) * rad,
          r: mix(0.18, 0.42, 1 - v * 0.45),
          g: mix(0.38, 0.64, 1 - v * 0.45),
          b: mix(0.12, 0.26, 1 - v * 0.45),
          nook: knotAO * mix(0.92, 0.56, v * 0.48),
          thin: 0.12,
          gloss: 0.28,
          size: 1.0,
        };
      },
      builder,
      [-h.x * 0.3, -0.35, -h.z * 0.3],
      hIdx * 101 + 211,
      0.18
    );
  });

  // 5. Lush green filler leaves nestled behind collar
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.18;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    sampleSurfaceSheet(
      sc(14, 9),
      sc(26, 15),
      (uNorm, v) => {
        const u = uNorm * 2 - 1;
        const env = Math.sin(Math.pow(v, 0.72) * Math.PI);
        const r = 0.14 + v * 0.72;
        const w = u * 0.12 * env;
        const y = waistY + 0.14 + v * 0.56 - v * v * 0.14;
        return {
          x: ca * r - sa * w,
          y,
          z: sa * r + ca * w,
          r: mix(0.14, 0.32, v),
          g: mix(0.32, 0.54, v),
          b: mix(0.10, 0.22, v),
          nook: 0.42 + 0.54 * v,
          thin: 0.35,
          gloss: 0.42,
          size: 1.06,
        };
      },
      builder,
      [ca * 0.75, 0.1, sa * 0.75],
      880 + i * 17,
      0.28
    );
  }

  // 6. Signature large woven champagne-gold satin bow (~19,000 splats)
  addWovenBowSplats(
    builder,
    waistY,
    0.20,
    1.18,
    [0.54, 0.30, 0.08],
    [0.84, 0.58, 0.22],
    [0.99, 0.88, 0.58],
    true,
    0.42,
    990
  );

  return {
    geometry: builder.toBufferGeometry(),
    vertexCount: builder.positions.length / 3,
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
