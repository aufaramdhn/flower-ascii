import * as THREE from "three";
import {
  addWovenBowSplats,
  buildBasisFromNormal,
  GOLDEN_ANGLE,
  mix,
  mulberry32,
  sampleSurfaceSheet,
  smoothstep,
  SplatCloudBuilder,
  TAU,
} from "./splatBuilder";

function hash2D(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function addStargazerLilySplats(
  builder: SplatCloudBuilder,
  cx: number,
  cy: number,
  cz: number,
  nx: number,
  ny: number,
  nz: number,
  scale: number,
  seedKey: number,
  orderVal: number,
  sc: (n: number, minVal: number) => number
): void {
  const toWorld = buildBasisFromNormal(nx, ny, nz);
  const headShatter: [number, number, number] = [nx * 1.15, ny * 0.9 + 0.35, nz * 1.15];

  // 6 dramatic recurved trumpet tepals (dense watertight 28x46 grid scaled by quality tier)
  for (let p = 0; p < 6; p++) {
    const isOuter = p % 2 === 0;
    const angle = (p / 6) * TAU + 0.14;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const tepalLen = (isOuter ? 0.64 : 0.60) * scale;
    const tepalWid = (isOuter ? 0.165 : 0.195) * scale;

    sampleSurfaceSheet(
      sc(28, 16),
      sc(46, 26),
      (uNorm, v) => {
        const u = uNorm * 2 - 1;
        const env = Math.sin(Math.pow(v, 0.62) * Math.PI);
        const w = tepalWid * (0.28 + 0.88 * env);
        const rad = 0.03 * scale + v * tepalLen * 0.94;
        const arch = (Math.sin(v * Math.PI * 0.72) * 0.24 - Math.pow(v, 2.3) * 0.25) * scale;
        const midCrease = Math.abs(u) * 0.044 * scale * Math.sin(v * Math.PI);
        const edgeRipple = Math.sin(v * 14.0) * 0.012 * Math.abs(u) * scale;

        const [wx, wy, wz] = toWorld(
          ca * rad - sa * (u * w),
          arch + midCrease + edgeRipple + (isOuter ? -0.02 : 0.02) * scale,
          sa * rad + ca * (u * w)
        );

        const margin = smoothstep(0.56, 1.0, Math.abs(u) * 0.92 + smoothstep(0.75, 1.0, v) * 0.35);
        const throat = 1.0 - smoothstep(0.0, 0.26, v);
        let r = mix(0.90, 0.99, margin);
        let g = mix(0.24, 0.94, margin);
        let b = mix(0.52, 0.97, margin);
        r = mix(r, 0.95, throat * 0.74);
        g = mix(g, 0.98, throat * 0.74);
        b = mix(b, 0.82, throat * 0.64);

        // Crisp burgundy-crimson freckles on lower-mid throat
        const inSpotZone = v > 0.16 && v < 0.66 && Math.abs(u) < 0.62;
        if (inSpotZone) {
          const sx = Math.floor((u + 1.0) * 14.0 + p * 3.0);
          const sy = Math.floor(v * 24.0 + p * 7.0);
          if (hash2D(sx, sy) > 0.78) {
            r = 0.50;
            g = 0.05;
            b = 0.22;
          }
        }

        return {
          x: cx + wx,
          y: cy + wy,
          z: cz + wz,
          r,
          g,
          b,
          nook: 0.52 + 0.48 * smoothstep(0.0, 0.38, v),
          thin: 0.65 * smoothstep(0.3, 0.9, Math.abs(u)),
          gloss: 0.22,
          size: 1.14,
        };
      },
      builder,
      [headShatter[0] + ca * 0.3, headShatter[1], headShatter[2] + sa * 0.3],
      seedKey + p * 19,
      orderVal + p * 0.01
    );
  }

  // 6 curved stamens tipped with rust-cinnamon pollen anthers
  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * TAU + 0.42;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    sampleSurfaceSheet(
      8,
      20,
      (u, v) => {
        const ang = u * TAU;
        const reach = v * 0.22 * scale;
        const h = (0.04 + v * 0.36 - v * v * 0.04) * scale;
        const isAnther = v > 0.78;
        const rad = (isAnther ? 0.025 : 0.008) * scale;
        const [wx, wy, wz] = toWorld(
          ca * reach + Math.cos(ang) * rad,
          h,
          sa * reach + Math.sin(ang) * rad
        );
        return {
          x: cx + wx,
          y: cy + wy,
          z: cz + wz,
          r: isAnther ? 0.80 : 0.95,
          g: isAnther ? 0.30 : 0.90,
          b: isAnther ? 0.08 : 0.76,
          nook: 0.78 + 0.22 * v,
          thin: 0.1,
          gloss: isAnther ? 0.10 : 0.24,
          size: isAnther ? 1.18 : 1.0,
        };
      },
      builder,
      headShatter,
      seedKey + 130 + s * 7,
      orderVal + 0.06
    );
  }
}

/**
 * Watertight 17-petal spiral pastel rose (20x22 per petal = ~7,480 splats/rose)
 * so petals remain smooth, sculpted, and non-striped even at 2.35x macro zoom.
 */
function addSpiralRoseSplats(
  builder: SplatCloudBuilder,
  cx: number,
  cy: number,
  cz: number,
  nx: number,
  ny: number,
  nz: number,
  scale: number,
  palette: 0 | 1 | 2, // 0 = blush pink, 1 = dusty rose, 2 = warm champagne
  seedKey: number,
  orderVal: number,
  sc: (n: number, minVal: number) => number
): void {
  const toWorld = buildBasisFromNormal(nx, ny, nz);
  const petals = 17;

  const baseDark: [number, number, number] =
    palette === 0
      ? [0.62, 0.24, 0.38]
      : palette === 1
        ? [0.48, 0.16, 0.28]
        : [0.60, 0.38, 0.30];
  const rimLight: [number, number, number] =
    palette === 0
      ? [0.96, 0.79, 0.85]
      : palette === 1
        ? [0.90, 0.61, 0.70]
        : [0.93, 0.84, 0.77];

  for (let p = 0; p < petals; p++) {
    const q = p / (petals - 1);
    const theta = p * GOLDEN_ANGLE;
    const ca = Math.cos(theta);
    const sa = Math.sin(theta);
    const tilt = mix(0.18, 0.94, Math.pow(q, 0.82));
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const pRad = 0.014 + 0.078 * q;
    const pH = (0.19 + 0.15 * q) * scale;
    const pW = (0.12 + 0.11 * q) * scale;

    sampleSurfaceSheet(
      sc(20, 12),
      sc(22, 13),
      (uNorm, v) => {
        const u = uNorm * 2 - 1;
        const env = Math.sin(Math.pow(v, 0.65) * Math.PI);
        const lx = u * pW * (0.42 + 0.82 * env);
        const cup = -(1 - u * u) * 0.062 * scale * Math.sin(v * Math.PI);
        const curl = Math.pow(smoothstep(0.58, 1.0, v), 1.8) * 0.070 * q * scale;
        const ly = v * pH;
        const lz = cup + curl;

        const py = ly * ct - lz * st;
        const pz = ly * st + lz * ct + pRad * scale;
        const [wx, wy, wz] = toWorld(lx * ca + pz * sa, py, -lx * sa + pz * ca);

        const edge = smoothstep(0.55, 1.0, Math.max(Math.abs(u), v));
        const tone = clamp01(q * 0.40 + v * 0.45 + edge * 0.25);
        // Deep sculpted spiral crevice shadow for clear rose-bud identity up close
        const cover = mix(0.18, 1.0, smoothstep(0.0, 0.72, q * 0.50 + v * 0.55));
        return {
          x: cx + wx,
          y: cy + wy,
          z: cz + wz,
          r: mix(baseDark[0], rimLight[0], tone),
          g: mix(baseDark[1], rimLight[1], tone),
          b: mix(baseDark[2], rimLight[2], tone),
          nook: cover,
          thin: 0.34 * edge,
          gloss: 0.14,
          size: 1.18,
        };
      },
      builder,
      [nx * 0.9, ny * 0.85 + 0.25, nz * 0.9],
      seedKey + p * 11,
      orderVal + q * 0.04
    );
  }
}

/**
 * Clean, non-intersecting, macro-watertight Lily & Rose Bouquet (~158,000 pts):
 * - Single-shell 340x104 watertight origami 3-corner mauve wrapping cone + cream bow
 * - 12 collar-tucked emerald leaves strictly framing the outer edge (never slicing rose faces)
 * - 8 well-spaced 20x22 watertight 17-petal spiral pastel roses
 * - 5 elevated spotted pink Stargazer lilies arching gracefully above the roses
 */
export function buildLilyBouquetGeometry(densityScale = 1.0): {
  geometry: THREE.BufferGeometry;
  vertexCount: number;
} {
  const builder = new SplatCloudBuilder(3099);
  const rand = mulberry32(7123);
  const scaleRoot = Math.sqrt(Math.max(0.35, Math.min(1.0, densityScale)));
  const sc = (n: number, minVal: number) => Math.max(minVal, Math.round(n * scaleRoot));

  // 1. Watertight Single-Shell Origami 3-Corner Wrapping Paper Cone (~35,360 splats desktop)
  const waistY = -0.82;
  sampleSurfaceSheet(
    sc(340, 200),
    sc(104, 64),
    (u, v) => {
      const a = u * TAU;
      const wedge = Math.abs(((a / (TAU / 3.0)) % 1.0) * 2.0 - 1.0);
      const cornerFlare = Math.pow(wedge, 1.35);
      const backBias = 0.5 - 0.5 * Math.sin(a);
      const topY = 0.14 + backBias * 0.52 + cornerFlare * 0.22;
      const botY = -1.56;
      const y = mix(botY, topY, v);

      const aboveWaist = smoothstep(waistY, topY, y);
      const belowWaist = smoothstep(waistY, botY, y);
      const fold = Math.sin(a * 9.0) * 0.5 + 0.5;
      const r =
        0.25 +
        aboveWaist * (0.94 + cornerFlare * 0.18) +
        belowWaist * 0.26 +
        (fold - 0.5) * (aboveWaist * 0.12 + belowWaist * 0.05);

      const crease = smoothstep(0.0, 1.0, fold * 0.65 + cornerFlare * 0.35);
      const edgeHi = smoothstep(0.92, 1.0, v);
      const waistAO = 0.50 + 0.50 * smoothstep(0.0, 0.34, Math.abs(y - waistY));

      // Crisp matte rose-mauve paper palette
      const pr = mix(0.47, 0.85, crease * 0.62 + v * 0.28 + edgeHi * 0.16);
      const pg = mix(0.26, 0.61, crease * 0.62 + v * 0.28 + edgeHi * 0.16);
      const pb = mix(0.35, 0.70, crease * 0.62 + v * 0.28 + edgeHi * 0.16);

      const distNorm = Math.min(1, Math.abs(y - waistY) / 1.55);

      return {
        x: Math.cos(a) * r,
        y,
        z: Math.sin(a) * r,
        r: pr,
        g: pg,
        b: pb,
        nook: waistAO * mix(0.56, 1.0, crease * 0.65 + v * 0.35),
        thin: 0.10 * edgeHi,
        gloss: 0.08,
        size: 1.24,
        order: 0.18 + distNorm * 0.21,
      };
    },
    builder,
    [0, -0.25, 0],
    3200,
    0.15,
    0.92
  );

  // Subtle folded top-rim inner lip for crisp paper thickness without overlapping zebra walls
  sampleSurfaceSheet(
    sc(240, 140),
    sc(8, 5),
    (u, v) => {
      const a = u * TAU;
      const wedge = Math.abs(((a / (TAU / 3.0)) % 1.0) * 2.0 - 1.0);
      const cornerFlare = Math.pow(wedge, 1.35);
      const backBias = 0.5 - 0.5 * Math.sin(a);
      const topY = 0.14 + backBias * 0.52 + cornerFlare * 0.22;
      const fold = Math.sin(a * 9.0) * 0.5 + 0.5;
      const rOuter = 0.25 + (0.94 + cornerFlare * 0.18) + (fold - 0.5) * 0.12;
      const r = mix(rOuter, rOuter - 0.065, v);
      const y = topY - v * 0.045;
      return {
        x: Math.cos(a) * r,
        y,
        z: Math.sin(a) * r,
        r: mix(0.86, 0.58, v),
        g: mix(0.62, 0.36, v),
        b: mix(0.70, 0.46, v),
        nook: mix(0.96, 0.54, v),
        thin: 0.08,
        gloss: 0.08,
        size: 1.20,
        order: 0.39 + v * 0.04,
      };
    },
    builder,
    [0, 0.15, 0],
    3350,
    0.39,
    0.75
  );

  // Stage 1 (0.01..0.16): Cream-blush waist ribbon bow cleanly seated on waist exterior
  addWovenBowSplats(
    builder,
    waistY,
    0.29,
    0.88,
    [0.64, 0.48, 0.52],
    [0.88, 0.74, 0.77],
    [0.98, 0.93, 0.94],
    false,
    0.01,
    3600
  );

  // 2. 12 Outer Collar Emerald Leaves strictly framing the perimeter (zero stabbing across rose faces)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + (rand() - 0.5) * 0.10;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const backBias = 0.5 - 0.5 * sa;
    const y0 = 0.14 + backBias * 0.28;
    sampleSurfaceSheet(
      sc(20, 12),
      sc(36, 22),
      (uNorm, v) => {
        const u = uNorm * 2 - 1;
        const env = Math.sin(Math.pow(v, 0.70) * Math.PI);
        const r = 0.78 + v * 0.44;
        const w = u * 0.16 * env;
        const y = y0 + Math.sin(v * Math.PI * 0.7) * 0.18 - v * v * 0.16;
        return {
          x: ca * r - sa * w,
          y,
          z: sa * r + ca * w,
          r: mix(0.08, 0.24, v),
          g: mix(0.24, 0.48, v),
          b: mix(0.12, 0.24, v),
          nook: 0.44 + 0.52 * v,
          thin: 0.22,
          gloss: 0.34,
          size: 1.16,
        };
      },
      builder,
      [ca * 0.85, 0.18, sa * 0.85],
      2600 + i * 29,
      0.44 + (i / 12) * 0.10
    );
  }

  // 3. 8 Well-Spaced, Watertight 17-Petal Spiral Pastel Roses (~59,800 splats)
  const roses: {
    x: number;
    y: number;
    z: number;
    nx: number;
    ny: number;
    nz: number;
    s: number;
    pal: 0 | 1 | 2;
  }[] = [
    // Front lower trio (clean separation across the dipped front paper collar)
    { x: 0.0, y: 0.24, z: 0.78, nx: 0.0, ny: 0.32, nz: 0.95, s: 1.14, pal: 2 },
    { x: -0.56, y: 0.28, z: 0.62, nx: -0.50, ny: 0.36, nz: 0.78, s: 1.06, pal: 0 },
    { x: 0.56, y: 0.28, z: 0.62, nx: 0.50, ny: 0.36, nz: 0.78, s: 1.06, pal: 1 },
    // Side mid pockets
    { x: -0.88, y: 0.42, z: 0.08, nx: -0.86, ny: 0.48, nz: 0.18, s: 1.02, pal: 1 },
    { x: 0.88, y: 0.42, z: 0.08, nx: 0.86, ny: 0.48, nz: 0.18, s: 1.02, pal: 2 },
    // Back-side crown pockets
    { x: -0.58, y: 0.68, z: -0.52, nx: -0.56, ny: 0.64, nz: -0.52, s: 1.02, pal: 0 },
    { x: 0.58, y: 0.68, z: -0.52, nx: 0.56, ny: 0.64, nz: -0.52, s: 1.02, pal: 2 },
    { x: 0.0, y: 0.58, z: -0.78, nx: 0.0, ny: 0.58, nz: -0.82, s: 1.06, pal: 1 },
  ];
  roses.forEach((r, idx) => {
    addSpiralRoseSplats(
      builder,
      r.x,
      r.y,
      r.z,
      r.nx,
      r.ny,
      r.nz,
      r.s,
      r.pal,
      1400 + idx * 140,
      0.55 + idx * 0.022,
      sc
    );
  });

  // 4. 5 Elevated Spotted Pink Stargazer Lilies arching gracefully OVER the roses
  addStargazerLilySplats(builder, 0.0, 0.90, 0.22, 0.0, 0.68, 0.73, 0.98, 100, 0.78, sc);
  addStargazerLilySplats(builder, -0.68, 0.76, 0.18, -0.58, 0.64, 0.50, 0.90, 300, 0.82, sc);
  addStargazerLilySplats(builder, 0.68, 0.74, 0.16, 0.58, 0.62, 0.52, 0.90, 500, 0.85, sc);
  addStargazerLilySplats(builder, -0.34, 1.08, -0.36, -0.32, 0.86, -0.38, 0.86, 700, 0.88, sc);
  addStargazerLilySplats(builder, 0.36, 1.06, -0.36, 0.32, 0.86, -0.38, 0.86, 900, 0.91, sc);

  return {
    geometry: builder.toBufferGeometry(),
    vertexCount: builder.positions.length / 3,
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
