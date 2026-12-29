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

type TulipShade = "pink" | "rose" | "ivory";

function hash2D(ix: number, iy: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Shared outer rim evaluation so lace halo, organza collar, and draped pearl garlands
 * align seamlessly with the 5-wing couture parchment wrap.
 */
function evalWrapRim(a: number): { topY: number; rOuter: number; fan: number; fold: number; backBias: number } {
  const fan = Math.abs(Math.sin(a * 2.5));
  const backBias = 0.5 - 0.5 * Math.sin(a);
  const topY = 0.10 + Math.pow(backBias, 0.84) * 1.28 + fan * 0.26;
  const fold = Math.sin(a * 10.0) * 0.5 + 0.5;
  const rOuter = 0.31 + (1.32 + fan * 0.24) + (fold - 0.5) * 0.15;
  return { topY, rOuter, fan, fold, backBias };
}

/**
 * White-Blush Casablanca Lily (creamy pearl-white tepals, richer blush midrib,
 * pale chartreuse throat, delicate rose freckles, golden-cinnamon anthers)
 */
function addCasablancaLilySplats(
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
  const headShatter: [number, number, number] = [nx * 1.12, ny * 0.9 + 0.32, nz * 1.12];

  for (let p = 0; p < 6; p++) {
    const isOuter = p % 2 === 0;
    const angle = (p / 6) * TAU + 0.12;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const tepalLen = (isOuter ? 0.62 : 0.58) * scale;
    const tepalWid = (isOuter ? 0.165 : 0.195) * scale;

    sampleSurfaceSheet(
      sc(22, 13),
      sc(36, 21),
      (uNorm, v) => {
        const u = uNorm * 2 - 1;
        const env = Math.sin(Math.pow(v, 0.62) * Math.PI);
        const w = tepalWid * (0.28 + 0.88 * env);
        const rad = 0.03 * scale + v * tepalLen * 0.94;
        const arch = (Math.sin(v * Math.PI * 0.72) * 0.23 - Math.pow(v, 2.25) * 0.24) * scale;
        const midCrease = Math.abs(u) * 0.042 * scale * Math.sin(v * Math.PI);
        const edgeRipple = Math.sin(v * 14.0) * 0.011 * Math.abs(u) * scale;

        const [wx, wy, wz] = toWorld(
          ca * rad - sa * (u * w),
          arch + midCrease + edgeRipple + (isOuter ? -0.02 : 0.02) * scale,
          sa * rad + ca * (u * w)
        );

        const centerLine = 1.0 - smoothstep(0.0, 0.52, Math.abs(u));
        const throat = 1.0 - smoothstep(0.0, 0.28, v);
        let r = mix(0.98, 0.95, centerLine * smoothstep(0.18, 0.72, v));
        let g = mix(0.96, 0.66, centerLine * smoothstep(0.18, 0.72, v));
        let b = mix(0.93, 0.75, centerLine * smoothstep(0.18, 0.72, v));

        r = mix(r, 0.86, throat * 0.72);
        g = mix(g, 0.90, throat * 0.72);
        b = mix(b, 0.77, throat * 0.72);

        const inSpotZone = v > 0.16 && v < 0.58 && Math.abs(u) < 0.48;
        if (inSpotZone) {
          const sx = Math.floor((u + 1.0) * 14.0 + p * 3.0);
          const sy = Math.floor(v * 24.0 + p * 7.0);
          if (hash2D(sx, sy) > 0.82) {
            r = 0.76;
            g = 0.30;
            b = 0.44;
          }
        }

        const creaseAO = 0.48 + 0.52 * smoothstep(0.0, 0.42, v);
        return {
          x: cx + wx,
          y: cy + wy,
          z: cz + wz,
          r,
          g,
          b,
          nook: creaseAO * (isOuter ? 0.94 : 1.0),
          thin: 0.62 * smoothstep(0.32, 0.92, Math.abs(u)),
          gloss: 0.18,
          size: 1.24,
        };
      },
      builder,
      [headShatter[0] + ca * 0.28, headShatter[1], headShatter[2] + sa * 0.28],
      seedKey + p * 19,
      orderVal + p * 0.008
    );
  }

  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * TAU + 0.42;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    sampleSurfaceSheet(
      6,
      16,
      (u, v) => {
        const ang = u * TAU;
        const reach = v * 0.21 * scale;
        const h = (0.04 + v * 0.34 - v * v * 0.04) * scale;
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
          r: isAnther ? 0.85 : 0.82,
          g: isAnther ? 0.49 : 0.88,
          b: isAnther ? 0.14 : 0.72,
          nook: 0.76 + 0.24 * v,
          thin: 0.1,
          gloss: isAnther ? 0.10 : 0.22,
          size: isAnther ? 1.22 : 1.0,
        };
      },
      builder,
      headShatter,
      seedKey + 130 + s * 7,
      orderVal + 0.042
    );
  }
}

/**
 * Pure velvety white 17-petal spiral rose (Rosa alba) with deep warm-taupe
 * inner shadow crevices so every spiral layer reads cleanly beside Casablanca lilies.
 */
function addWhiteRoseSplats(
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
  const petals = 17;

  const creviceR = 0.42;
  const creviceG = 0.36;
  const creviceB = 0.35;
  const midR = 0.89;
  const midG = 0.85;
  const midB = 0.81;
  const rimR = 0.99;
  const rimG = 0.98;
  const rimB = 0.97;

  for (let p = 0; p < petals; p++) {
    const q = p / (petals - 1);
    const theta = p * GOLDEN_ANGLE;
    const ca = Math.cos(theta);
    const sa = Math.sin(theta);
    const tilt = mix(0.18, 0.94, Math.pow(q, 0.82));
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const pRad = 0.014 + 0.076 * q;
    const pH = (0.19 + 0.15 * q) * scale;
    const pW = (0.12 + 0.11 * q) * scale;

    sampleSurfaceSheet(
      sc(14, 9),
      sc(16, 10),
      (uNorm, v) => {
        const u = uNorm * 2 - 1;
        const env = Math.sin(Math.pow(v, 0.65) * Math.PI);
        const lx = u * pW * (0.42 + 0.82 * env);
        const cup = -(1 - u * u) * 0.064 * scale * Math.sin(v * Math.PI);
        const curl = Math.pow(smoothstep(0.58, 1.0, v), 1.8) * 0.072 * q * scale;
        const ly = v * pH;
        const lz = cup + curl;

        const py = ly * ct - lz * st;
        const pz = ly * st + lz * ct + pRad * scale;
        const [wx, wy, wz] = toWorld(lx * ca + pz * sa, py, -lx * sa + pz * ca);

        const edge = smoothstep(0.55, 1.0, Math.max(Math.abs(u), v));
        const tone = clamp01(q * 0.36 + v * 0.44 + edge * 0.28);
        const r = tone < 0.5 ? mix(creviceR, midR, tone * 2) : mix(midR, rimR, (tone - 0.5) * 2);
        const g = tone < 0.5 ? mix(creviceG, midG, tone * 2) : mix(midG, rimG, (tone - 0.5) * 2);
        const b = tone < 0.5 ? mix(creviceB, midB, tone * 2) : mix(midB, rimB, (tone - 0.5) * 2);

        const cover = mix(0.14, 1.0, smoothstep(0.0, 0.72, q * 0.48 + v * 0.56));
        return {
          x: cx + wx,
          y: cy + wy,
          z: cz + wz,
          r,
          g,
          b,
          nook: cover,
          thin: 0.28 * edge,
          gloss: 0.12,
          size: 1.32,
        };
      },
      builder,
      [nx * 0.9, ny * 0.85 + 0.24, nz * 0.9],
      seedKey + p * 11,
      orderVal + q * 0.04
    );
  }
}

/**
 * Closed / unopened tulip bud supporting 3 soft romantic shades ("pink", "rose", "ivory").
 */
function addClosedTulipBudSplats(
  builder: SplatCloudBuilder,
  cx: number,
  cy: number,
  cz: number,
  nx: number,
  ny: number,
  nz: number,
  scale: number,
  shade: TulipShade,
  stemDrop: number,
  seedKey: number,
  orderVal: number,
  stemOrder: number,
  sc: (n: number, minVal: number) => number
): void {
  const toWorld = buildBasisFromNormal(nx, ny, nz);
  const budHeight = 0.42 * scale;
  const maxBelly = 0.132 * scale;
  const headShatter: [number, number, number] = [nx * 0.85, ny * 0.95 + 0.35, nz * 0.85];

  const [tipR, tipG, tipB] =
    shade === "ivory"
      ? [0.96, 0.80, 0.84]
      : shade === "rose"
        ? [0.86, 0.42, 0.56]
        : [0.91, 0.56, 0.67];

  for (let p = 0; p < 6; p++) {
    const isOuter = p % 2 === 1;
    const centerAng = (p / 6) * TAU;
    const radOffset = isOuter ? 0.013 * scale : 0.0;
    const halfSpan = isOuter ? 0.68 : 0.66;

    sampleSurfaceSheet(
      sc(12, 8),
      sc(20, 13),
      (uNorm, v) => {
        const u = uNorm * 2 - 1;
        const bellyCurve =
          v < 0.38
            ? Math.sin((v / 0.38) * Math.PI * 0.5)
            : Math.pow(Math.max(0.0, Math.cos(((v - 0.38) / 0.62) * Math.PI * 0.5)), 0.82);
        const rad = Math.max(0.014 * scale, bellyCurve * maxBelly) + radOffset;
        const theta = centerAng + u * halfSpan * (0.72 + 0.28 * (1.0 - v * 0.55));
        const y = v * budHeight + (isOuter ? -0.008 : 0.004) * scale;

        const seam = Math.pow(Math.abs(u), 2.4);
        const rFinal = rad * (1.0 - seam * (isOuter ? 0.05 : 0.07));
        const [wx, wy, wz] = toWorld(Math.cos(theta) * rFinal, y, Math.sin(theta) * rFinal);

        const baseT = smoothstep(0.0, 0.24, v);
        const tipT = smoothstep(0.32, 0.96, v);
        let r = mix(0.71, 0.97, baseT);
        let g = mix(0.78, 0.85, baseT);
        let b = mix(0.60, 0.87, baseT);
        r = mix(r, tipR, tipT);
        g = mix(g, tipG, tipT);
        b = mix(b, tipB, tipT);

        const seamAO = 1.0 - seam * (isOuter ? 0.24 : 0.34);
        const vertAO = 0.62 + 0.38 * smoothstep(0.0, 0.55, v);
        const outerBoost = isOuter ? 1.0 : 0.90;

        return {
          x: cx + wx,
          y: cy + wy,
          z: cz + wz,
          r,
          g,
          b,
          nook: seamAO * vertAO * outerBoost,
          thin: 0.28 * smoothstep(0.45, 1.0, v),
          gloss: 0.16,
          size: 1.28,
        };
      },
      builder,
      headShatter,
      seedKey + p * 17,
      orderVal + (isOuter ? 0.02 : 0.0)
    );
  }

  const dLen = Math.hypot(nx, ny, nz) || 1;
  const ux = nx / dLen;
  const uy = ny / dLen;
  const uz = nz / dLen;

  sampleSurfaceSheet(
    sc(6, 5),
    sc(14, 9),
    (u, v) => {
      const a = u * TAU;
      const s = v * stemDrop;
      const rad = 0.026 * scale;
      const baseX = cx - ux * s;
      const baseY = cy - uy * s;
      const baseZ = cz - uz * s;
      const [ox, oy, oz] = toWorld(Math.cos(a) * rad, 0, Math.sin(a) * rad);
      return {
        x: baseX + ox,
        y: baseY + oy,
        z: baseZ + oz,
        r: mix(0.36, 0.58, 1.0 - v * 0.5),
        g: mix(0.50, 0.70, 1.0 - v * 0.5),
        b: mix(0.38, 0.52, 1.0 - v * 0.5),
        nook: mix(0.78, 0.42, v * 0.75),
        thin: 0.10,
        gloss: 0.18,
        size: 1.12,
      };
    },
    builder,
    headShatter,
    seedKey + 140,
    stemOrder
  );
}

/**
 * Small sculpted pearl-gold clasp medallion pinned onto the front center of the bow knot.
 */
function addPearlClaspSplats(
  builder: SplatCloudBuilder,
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  orderVal: number
): void {
  sampleSurfaceSheet(
    22,
    16,
    (u, v) => {
      const theta = u * TAU;
      const phi = v * Math.PI * 0.55;
      const sp = Math.sin(phi);
      const cp = Math.cos(phi);
      const rim = smoothstep(0.72, 1.0, v);
      return {
        x: cx + Math.cos(theta) * sp * radius,
        y: cy + Math.sin(theta) * sp * radius,
        z: cz + cp * radius * 0.78,
        r: mix(0.99, 0.90, rim),
        g: mix(0.93, 0.74, rim),
        b: mix(0.76, 0.44, rim),
        nook: mix(1.0, 0.68, rim),
        thin: 0.08,
        gloss: 0.78,
        size: 1.08,
        order: orderVal,
      };
    },
    builder,
    [0, 0.25, 1.0],
    4990,
    orderVal,
    0.16
  );
}

/**
 * Sculpted 3D champagne-gold heart charm pendant suspended on a short gold chain
 * right below the pearl clasp on the bow knot.
 */
function addGoldenHeartPendantSplats(
  builder: SplatCloudBuilder,
  cx: number,
  topY: number,
  cz: number,
  orderVal: number
): void {
  // Tiny delicate gold chain link drop
  sampleSurfaceSheet(
    4,
    10,
    (u, v) => {
      const a = u * TAU;
      return {
        x: cx + Math.cos(a) * 0.009,
        y: mix(topY, topY - 0.11, v),
        z: cz + Math.sin(a) * 0.009,
        r: 0.96,
        g: 0.80,
        b: 0.44,
        nook: 0.92,
        thin: 0.1,
        gloss: 0.85,
        size: 1.05,
        order: orderVal,
      };
    },
    builder,
    [0, 0.1, 1.0],
    4995,
    orderVal,
    0.18
  );

  // Plump 3D parametric heart medallion
  const hyCenter = topY - 0.19;
  const s = 0.0062;
  sampleSurfaceSheet(
    28,
    18,
    (u, v) => {
      const t = u * TAU;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy =
        13 * Math.cos(t) -
        5 * Math.cos(2 * t) -
        2 * Math.cos(3 * t) -
        Math.cos(4 * t);
      const rad = 0.05 + v * 0.95;
      const dome = Math.sqrt(Math.max(0.0, 1.0 - v * v)) * 0.048;
      const rim = smoothstep(0.75, 1.0, v);
      return {
        x: cx + hx * s * rad,
        y: hyCenter + hy * s * rad,
        z: cz + dome + 0.015,
        r: mix(1.0, 0.86, rim),
        g: mix(0.90, 0.68, rim),
        b: mix(0.56, 0.28, rim),
        nook: mix(1.0, 0.72, rim),
        thin: 0.12,
        gloss: 0.86,
        size: 1.12,
        order: orderVal,
      };
    },
    builder,
    [0, -0.05, 1.0],
    4998,
    orderVal,
    0.18
  );
}

/**
 * Two delicate corkscrew champagne-gold ribbon tendrils curving beside the swallowtail tails.
 */
function addCurlingRibbonTendrils(
  builder: SplatCloudBuilder,
  waistY: number,
  baseZ: number,
  orderVal: number
): void {
  for (const side of [-1, 1]) {
    sampleSurfaceSheet(
      6,
      56,
      (u, v) => {
        const w = (u - 0.5) * 0.044;
        const turn = v * Math.PI * 3.2;
        const x = side * (0.28 + v * 0.30 + Math.sin(turn) * 0.085);
        const y = waistY - 0.06 - v * 1.04 + Math.cos(turn) * 0.025;
        const z = baseZ + 0.05 + Math.cos(turn) * 0.095 + v * 0.08;
        const edge = smoothstep(0.6, 1.0, Math.abs(u * 2 - 1));
        return {
          x: x + w * Math.cos(turn),
          y,
          z: z + w * Math.sin(turn),
          r: mix(0.86, 0.99, 0.5 + 0.5 * Math.sin(turn) + edge * 0.3),
          g: mix(0.73, 0.92, 0.5 + 0.5 * Math.sin(turn) + edge * 0.3),
          b: mix(0.50, 0.72, 0.5 + 0.5 * Math.sin(turn) + edge * 0.3),
          nook: mix(0.68, 1.0, 0.5 + 0.5 * Math.cos(turn)),
          thin: 0.25,
          gloss: 0.76,
          size: 1.05,
          order: orderVal,
        };
      },
      builder,
      [side * 0.85, -0.35, 0.75],
      side < 0 ? 5010 : 5025,
      orderVal,
      0.24
    );
  }
}

/**
 * Two graceful catenary freshwater pearl garland swags draped across the front rim
 * of the bouquet wrap (28 luminous pearl beads + fine satin-gold connecting thread).
 */
function addPearlGarlandSplats(builder: SplatCloudBuilder): void {
  const swags: [number, number][] = [
    [0.16 * Math.PI, 0.50 * Math.PI],
    [0.50 * Math.PI, 0.84 * Math.PI],
  ];

  swags.forEach(([aStart, aEnd], sIdx) => {
    const evalPoint = (t: number): [number, number, number] => {
      const a = mix(aStart, aEnd, t);
      const { topY, rOuter } = evalWrapRim(a);
      const r = rOuter + 0.055;
      const sag = Math.sin(t * Math.PI) * 0.26;
      return [Math.cos(a) * r, topY - 0.04 - sag, Math.sin(a) * r];
    };

    const ord = 0.39 + sIdx * 0.02;

    // Fine satin-gold connecting thread
    sampleSurfaceSheet(
      4,
      48,
      (u, v) => {
        const ang = u * TAU;
        const [px, py, pz] = evalPoint(v);
        const rad = 0.009;
        return {
          x: px + Math.cos(ang) * rad,
          y: py + Math.sin(ang) * rad,
          z: pz + 0.005,
          r: 0.96,
          g: 0.82,
          b: 0.50,
          nook: 0.92,
          thin: 0.12,
          gloss: 0.80,
          size: 1.0,
          order: ord,
        };
      },
      builder,
      [sIdx === 0 ? 0.5 : -0.5, -0.1, 0.95],
      5040 + sIdx * 10,
      ord,
      0.18
    );

    // 14 luminous spherical pearl beads per swag (28 total)
    const beads = 14;
    for (let i = 0; i < beads; i++) {
      const t = (i + 0.5) / beads;
      const [bx, by, bz] = evalPoint(t);
      const beadOrd = ord + 0.015 + t * 0.015;
      const rad = i % 4 === 0 ? 0.044 : 0.036;

      sampleSurfaceSheet(
        8,
        6,
        (u, v) => {
          const theta = u * TAU;
          const phi = v * Math.PI;
          const sp = Math.sin(phi);
          return {
            x: bx + Math.cos(theta) * sp * rad,
            y: by + Math.cos(phi) * rad,
            z: bz + Math.sin(theta) * sp * rad,
            r: mix(0.90, 1.0, Math.sin(phi) * 0.55 + 0.45),
            g: mix(0.86, 0.97, Math.sin(phi) * 0.55 + 0.45),
            b: mix(0.76, 0.90, Math.sin(phi) * 0.55 + 0.45),
            nook: mix(0.68, 1.0, v),
            thin: 0.15,
            gloss: 0.84,
            size: 1.15,
            order: beadOrd,
          };
        },
        builder,
        [bx * 0.5, -0.15, 0.9],
        5070 + sIdx * 50 + i,
        beadOrd,
        0.16
      );
    }
  });
}

/**
 * 22 warm golden fairy-light dewdrop orbs tucked around the outer dome, lace rim,
 * and baby's breath pockets for subtle romantic candlelight sparkle.
 */
function addFairyLightOrbs(builder: SplatCloudBuilder): void {
  const orbs: [number, number, number, number][] = [
    [-1.24, 0.88, 0.28, 0.038],
    [1.24, 0.86, 0.28, 0.038],
    [-1.08, 1.24, -0.18, 0.042],
    [1.08, 1.22, -0.18, 0.042],
    [-0.78, 1.48, -0.34, 0.040],
    [0.78, 1.46, -0.34, 0.040],
    [-0.28, 1.56, -0.38, 0.042],
    [0.28, 1.54, -0.38, 0.042],
    [-0.92, 0.56, 0.72, 0.036],
    [0.92, 0.54, 0.72, 0.036],
    [-0.48, 0.42, 0.98, 0.036],
    [0.48, 0.40, 0.98, 0.036],
    [0.0, 0.72, 0.82, 0.038],
    [-0.56, 0.94, 0.62, 0.038],
    [0.56, 0.92, 0.62, 0.038],
    [-0.84, 1.08, 0.34, 0.038],
    [0.84, 1.06, 0.34, 0.038],
    [-0.36, 1.26, 0.16, 0.036],
    [0.36, 1.24, 0.16, 0.036],
    [0.0, 1.44, -0.06, 0.040],
    [-1.36, 0.66, 0.08, 0.036],
    [1.36, 0.64, 0.08, 0.036],
  ];

  orbs.forEach(([ox, oy, oz, rad], idx) => {
    const ord = 0.88 + (idx / orbs.length) * 0.08;
    sampleSurfaceSheet(
      8,
      6,
      (u, v) => {
        const theta = u * TAU;
        const phi = v * Math.PI;
        const sp = Math.sin(phi);
        return {
          x: ox + Math.cos(theta) * sp * rad,
          y: oy + Math.cos(phi) * rad,
          z: oz + Math.sin(theta) * sp * rad,
          r: 1.0,
          g: mix(0.86, 0.96, v),
          b: mix(0.46, 0.72, v),
          nook: 1.0,
          thin: 0.85,
          gloss: 0.90,
          size: 1.28,
          order: ord,
        };
      },
      builder,
      [ox * 0.4, 0.45, oz * 0.4],
      9000 + idx * 13,
      ord,
      0.24
    );
  });
}

/**
 * 56 airy Gypsophila (Baby's Breath) starlight florets tucked along pockets between
 * the roses, tulips, and blush organza collar.
 */
function addBabysBreathSprigs(
  builder: SplatCloudBuilder,
  sc: (n: number, minVal: number) => number
): void {
  const rand = mulberry32(9413);
  const clusters: { x: number; y: number; z: number; r: number }[] = [
    { x: -1.16, y: 0.56, z: 0.52, r: 0.046 },
    { x: -0.82, y: 0.46, z: 0.86, r: 0.046 },
    { x: -0.32, y: 0.36, z: 1.12, r: 0.044 },
    { x: 0.32, y: 0.34, z: 1.12, r: 0.044 },
    { x: 0.82, y: 0.44, z: 0.86, r: 0.046 },
    { x: 1.16, y: 0.54, z: 0.52, r: 0.046 },
    { x: -0.56, y: 0.72, z: 0.84, r: 0.048 },
    { x: 0.56, y: 0.70, z: 0.84, r: 0.048 },
    { x: -1.18, y: 0.84, z: 0.22, r: 0.048 },
    { x: 1.18, y: 0.82, z: 0.22, r: 0.048 },
    { x: -0.78, y: 1.12, z: 0.24, r: 0.050 },
    { x: 0.78, y: 1.10, z: 0.24, r: 0.050 },
    { x: -0.26, y: 1.06, z: 0.58, r: 0.046 },
    { x: 0.26, y: 1.04, z: 0.58, r: 0.046 },
    { x: -1.12, y: 1.24, z: -0.24, r: 0.052 },
    { x: 1.12, y: 1.22, z: -0.24, r: 0.052 },
    { x: -0.72, y: 1.46, z: -0.32, r: 0.052 },
    { x: 0.72, y: 1.44, z: -0.32, r: 0.052 },
    { x: -0.22, y: 1.54, z: -0.36, r: 0.052 },
    { x: 0.24, y: 1.52, z: -0.36, r: 0.052 },
  ];

  let idx = 0;
  for (const anchor of clusters) {
    const subCount = idx % 5 === 0 ? 2 : 3;
    for (let k = 0; k < subCount; k++) {
      const ox = (rand() - 0.5) * 0.26;
      const oy = (rand() - 0.45) * 0.22;
      const oz = (rand() - 0.5) * 0.18;
      const px = anchor.x + ox;
      const py = anchor.y + oy;
      const pz = anchor.z + oz;
      const rad = anchor.r * (0.85 + rand() * 0.35);
      const ord = 0.75 + (idx / clusters.length) * 0.11;

      sampleSurfaceSheet(
        sc(5, 4),
        sc(5, 4),
        (u, v) => {
          const theta = u * TAU;
          const phi = v * Math.PI;
          const sp = Math.sin(phi);
          return {
            x: px + Math.cos(theta) * sp * rad,
            y: py + Math.cos(phi) * rad,
            z: pz + Math.sin(theta) * sp * rad,
            r: mix(0.90, 1.0, Math.sin(phi) * 0.6 + 0.4),
            g: mix(0.86, 0.98, Math.sin(phi) * 0.6 + 0.4),
            b: mix(0.76, 0.90, Math.sin(phi) * 0.6 + 0.4),
            nook: mix(0.58, 1.0, v),
            thin: 0.35,
            gloss: 0.24,
            size: 1.24,
            order: ord,
          };
        },
        builder,
        [px * 0.6, 0.55, pz * 0.6],
        8400 + idx * 31 + k * 7,
        ord,
        0.35
      );

      sampleSurfaceSheet(
        2,
        6,
        (_, v) => ({
          x: mix(px, anchor.x * 0.85, v),
          y: mix(py, py - 0.16, v),
          z: mix(pz, anchor.z * 0.85, v),
          r: 0.42,
          g: 0.54,
          b: 0.42,
          nook: mix(0.8, 0.45, v),
          thin: 0.1,
          gloss: 0.16,
          size: 0.88,
          order: ord - 0.04,
        }),
        builder,
        [px * 0.5, 0.35, pz * 0.5],
        8900 + idx * 23 + k * 5,
        ord - 0.04,
        0.22
      );
    }
    idx++;
  }
}

/**
 * Oversized Royal Korean Couture Pastel Bouquet (~198,000 watertight splats desktop):
 * - 3-tier couture wrap: outer 5-wing parchment fan with champagne-gold gilt trim,
 *   outer sheer champagne-gold scalloped lace back-halo, inner blush-organza scalloped collar
 * - Ornaments: double silk bow, pearl clasp, 3D champagne-gold heart pendant, curling ribbon tendrils,
 *   draped freshwater pearl garlands (28 beads), and 22 warm golden fairy-light dewdrops
 * - Flowers: 20 eucalyptus leaves, 14 velvety white 17-petal roses, 16 closed pink/rose/ivory tulip buds,
 *   56 baby's breath florets, and 7 grand white-blush Casablanca lilies
 */
export function buildPastelBouquetGeometry(densityScale = 1.0): {
  geometry: THREE.BufferGeometry;
  vertexCount: number;
} {
  const builder = new SplatCloudBuilder(4117);
  const rand = mulberry32(8219);
  const scaleRoot = Math.sqrt(Math.max(0.35, Math.min(1.0, densityScale)));
  const sc = (n: number, minVal: number) => Math.max(minVal, Math.round(n * scaleRoot));

  const waistY = -0.96;
  const botY = -1.72;

  // Stage 2 (0.17..0.34): Outer sculpted 5-wing ivory parchment fan with champagne-gold gilt trim
  sampleSurfaceSheet(
    sc(420, 240),
    sc(82, 50),
    (u, v) => {
      const a = u * TAU;
      const { topY, fan, fold } = evalWrapRim(a);
      const y = mix(botY, topY, v);

      const aboveWaist = smoothstep(waistY, topY, y);
      const belowWaist = smoothstep(waistY, botY, y);
      const r =
        0.31 +
        aboveWaist * (1.32 + fan * 0.24) +
        belowWaist * 0.38 +
        (fold - 0.5) * (aboveWaist * 0.15 + belowWaist * 0.06);

      const crease = smoothstep(0.0, 1.0, fold * 0.60 + fan * 0.40);
      const edgeHi = smoothstep(0.90, 1.0, v);
      const gilt = smoothstep(0.935, 0.99, v);
      const waistAO = 0.48 + 0.52 * smoothstep(0.0, 0.36, Math.abs(y - waistY));

      let pr = mix(0.62, 0.98, crease * 0.58 + v * 0.28 + edgeHi * 0.18);
      let pg = mix(0.56, 0.96, crease * 0.58 + v * 0.28 + edgeHi * 0.18);
      let pb = mix(0.51, 0.93, crease * 0.58 + v * 0.28 + edgeHi * 0.18);

      pr = mix(pr, 0.95, gilt * 0.92);
      pg = mix(pg, 0.82, gilt * 0.92);
      pb = mix(pb, 0.54, gilt * 0.92);

      const distNorm = Math.min(1, Math.abs(y - waistY) / 2.4);

      return {
        x: Math.cos(a) * r,
        y,
        z: Math.sin(a) * r,
        r: pr,
        g: pg,
        b: pb,
        nook: waistAO * mix(0.52, 1.0, crease * 0.62 + v * 0.38),
        thin: 0.12 * edgeHi,
        gloss: mix(0.08, 0.45, gilt),
        size: mix(1.30, 1.62, aboveWaist),
        order: 0.17 + distNorm * 0.17,
      };
    },
    builder,
    [0, -0.22, 0],
    4200,
    0.17,
    0.94
  );

  // Outer sheer champagne-gold scalloped lace back-halo (rising cleanly behind upper back & side wings)
  sampleSurfaceSheet(
    sc(220, 130),
    sc(20, 12),
    (u, v) => {
      const a = mix(0.96 * Math.PI, 2.04 * Math.PI, u);
      const { topY, rOuter } = evalWrapRim(a);
      const scallop = Math.abs(Math.sin(a * 14.0)) * 0.09;
      const r = rOuter + 0.065 + v * 0.08;
      const y = mix(topY - 0.16, topY + 0.24 + scallop, v);
      const mesh = 0.5 + 0.5 * Math.sin(a * 42.0) * Math.sin(v * 18.0);
      const giltRim = smoothstep(0.84, 0.96, v);

      return {
        x: Math.cos(a) * r,
        y,
        z: Math.sin(a) * r,
        r: mix(mix(0.80, 0.97, mesh), 0.99, giltRim),
        g: mix(mix(0.70, 0.91, mesh), 0.86, giltRim),
        b: mix(mix(0.56, 0.78, mesh), 0.52, giltRim),
        nook: mix(0.45 + 0.50 * mesh, 0.98, giltRim),
        thin: 0.42,
        gloss: mix(0.24, 0.62, giltRim),
        size: 1.48,
        order: 0.31 + v * 0.06,
      };
    },
    builder,
    [0, 0.25, -0.5],
    4280,
    0.31,
    0.72
  );

  // Inner soft blush-organza scalloped collar cleanly offset inward along upper rim
  sampleSurfaceSheet(
    sc(340, 195),
    sc(14, 9),
    (u, v) => {
      const a = u * TAU;
      const { topY, rOuter } = evalWrapRim(a);
      const ruffle = Math.sin(a * 10.0) * 0.028 * (1.0 - v);
      const r = rOuter - 0.09 - v * 0.032 + ruffle;
      const y = topY + 0.05 - v * 0.25 + Math.cos(a * 10.0) * 0.015 * (1.0 - v);

      return {
        x: Math.cos(a) * r,
        y,
        z: Math.sin(a) * r,
        r: mix(0.95, 0.72, v),
        g: mix(0.80, 0.54, v),
        b: mix(0.84, 0.60, v),
        nook: mix(0.96, 0.56, v),
        thin: 0.38,
        gloss: 0.14,
        size: 1.62,
        order: 0.36 + v * 0.05,
      };
    },
    builder,
    [0, 0.18, 0],
    4350,
    0.36,
    0.72
  );

  // Stage 1 (0.01..0.16): Double couture bow + pearl clasp + 3D gold heart pendant + curling tendrils
  addWovenBowSplats(
    builder,
    waistY,
    0.35,
    1.06,
    [0.62, 0.50, 0.36],
    [0.87, 0.77, 0.62],
    [0.99, 0.95, 0.85],
    true,
    0.01,
    4600
  );
  addWovenBowSplats(
    builder,
    waistY + 0.02,
    0.38,
    0.74,
    [0.76, 0.65, 0.52],
    [0.94, 0.88, 0.80],
    [1.0, 0.98, 0.94],
    false,
    0.05,
    4850
  );
  addPearlClaspSplats(builder, 0, waistY + 0.01, 0.49, 0.064, 0.06);
  addGoldenHeartPendantSplats(builder, 0, waistY - 0.02, 0.48, 0.09);
  addCurlingRibbonTendrils(builder, waistY, 0.38, 0.12);

  // Draped freshwater pearl garlands across the front rim (Stage 2.5: 0.39..0.44)
  addPearlGarlandSplats(builder);

  // Stage 3 (0.43..0.52): 20 Frosted silvery-sage eucalyptus collar leaves framing wider perimeter
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU + (rand() - 0.5) * 0.07;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const backBias = 0.5 - 0.5 * sa;
    const y0 = 0.14 + Math.pow(backBias, 0.9) * 0.48;
    sampleSurfaceSheet(
      sc(16, 10),
      sc(28, 17),
      (uNorm, v) => {
        const u = uNorm * 2 - 1;
        const env = Math.sin(Math.pow(v, 0.70) * Math.PI);
        const r = 1.04 + v * 0.56;
        const w = u * 0.185 * env;
        const y = y0 + Math.sin(v * Math.PI * 0.7) * 0.24 - v * v * 0.16;
        return {
          x: ca * r - sa * w,
          y,
          z: sa * r + ca * w,
          r: mix(0.32, 0.60, v),
          g: mix(0.43, 0.69, v),
          b: mix(0.35, 0.62, v),
          nook: 0.44 + 0.54 * v,
          thin: 0.24,
          gloss: 0.24,
          size: 1.24,
        };
      },
      builder,
      [ca * 0.90, 0.20, sa * 0.90],
      5100 + i * 29,
      0.43 + (i / 20) * 0.09
    );
  }

  // Stage 4 (0.53..0.68): 14 Lush velvety white 17-petal spiral roses in an overflowing 3-tier heart-dome
  const whiteRoses: { x: number; y: number; z: number; nx: number; ny: number; nz: number; s: number }[] = [
    // Front lower crescent (5 roses)
    { x: 0.0, y: 0.22, z: 1.12, nx: 0.0, ny: 0.30, nz: 0.95, s: 1.26 },
    { x: -0.52, y: 0.28, z: 1.00, nx: -0.44, ny: 0.34, nz: 0.82, s: 1.22 },
    { x: 0.52, y: 0.26, z: 1.00, nx: 0.44, ny: 0.34, nz: 0.82, s: 1.22 },
    { x: -0.96, y: 0.38, z: 0.66, nx: -0.72, ny: 0.38, nz: 0.58, s: 1.18 },
    { x: 0.96, y: 0.36, z: 0.66, nx: 0.72, ny: 0.38, nz: 0.58, s: 1.18 },
    // Wide outer cheeks (2 roses)
    { x: -1.22, y: 0.54, z: 0.14, nx: -0.88, ny: 0.46, nz: 0.14, s: 1.16 },
    { x: 1.22, y: 0.52, z: 0.14, nx: 0.88, ny: 0.46, nz: 0.14, s: 1.16 },
    // Mid-tier pockets (3 roses)
    { x: -0.34, y: 0.58, z: 0.78, nx: -0.28, ny: 0.58, nz: 0.76, s: 1.18 },
    { x: 0.34, y: 0.56, z: 0.78, nx: 0.28, ny: 0.58, nz: 0.76, s: 1.18 },
    { x: 0.0, y: 0.68, z: 0.48, nx: 0.0, ny: 0.72, nz: 0.69, s: 1.16 },
    // Upper back shoulders (4 roses)
    { x: -0.86, y: 0.78, z: -0.34, nx: -0.68, ny: 0.62, nz: -0.38, s: 1.14 },
    { x: 0.86, y: 0.76, z: -0.34, nx: 0.68, ny: 0.62, nz: -0.38, s: 1.14 },
    { x: -0.38, y: 0.92, z: -0.52, nx: -0.32, ny: 0.72, nz: -0.61, s: 1.12 },
    { x: 0.38, y: 0.90, z: -0.52, nx: 0.32, ny: 0.72, nz: -0.61, s: 1.12 },
  ];
  whiteRoses.forEach((r, idx) => {
    addWhiteRoseSplats(
      builder,
      r.x,
      r.y,
      r.z,
      r.nx,
      r.ny,
      r.nz,
      r.s,
      6100 + idx * 140,
      0.53 + idx * 0.009,
      sc
    );
  });

  // Stage 5 (0.68..0.82, stems 0.45..0.52): 16 Closed pink, rose & ivory-blush tulip buds
  const tulipBuds: {
    x: number;
    y: number;
    z: number;
    nx: number;
    ny: number;
    nz: number;
    s: number;
    shade: TulipShade;
    drop: number;
  }[] = [
    // 6 tall crown halo buds
    { x: -0.78, y: 1.38, z: 0.02, nx: -0.36, ny: 0.92, nz: 0.14, s: 1.16, shade: "rose", drop: 0.76 },
    { x: 0.78, y: 1.36, z: 0.04, nx: 0.36, ny: 0.92, nz: 0.16, s: 1.16, shade: "pink", drop: 0.76 },
    { x: -0.44, y: 1.48, z: -0.18, nx: -0.22, ny: 0.95, nz: -0.18, s: 1.14, shade: "pink", drop: 0.80 },
    { x: 0.44, y: 1.46, z: -0.18, nx: 0.22, ny: 0.95, nz: -0.18, s: 1.14, shade: "ivory", drop: 0.80 },
    { x: -0.14, y: 1.52, z: -0.30, nx: -0.08, ny: 0.97, nz: -0.22, s: 1.12, shade: "rose", drop: 0.82 },
    { x: 0.16, y: 1.50, z: -0.30, nx: 0.08, ny: 0.97, nz: -0.22, s: 1.12, shade: "pink", drop: 0.82 },
    // 4 wide lateral flare buds
    { x: -1.18, y: 1.08, z: -0.06, nx: -0.58, ny: 0.80, nz: -0.08, s: 1.10, shade: "pink", drop: 0.68 },
    { x: 1.18, y: 1.06, z: -0.06, nx: 0.58, ny: 0.80, nz: -0.08, s: 1.10, shade: "rose", drop: 0.68 },
    { x: -1.34, y: 0.68, z: 0.26, nx: -0.68, ny: 0.70, nz: 0.22, s: 1.08, shade: "ivory", drop: 0.56 },
    { x: 1.34, y: 0.66, z: 0.26, nx: 0.68, ny: 0.70, nz: 0.22, s: 1.08, shade: "pink", drop: 0.56 },
    // 6 front cascading accent buds
    { x: -0.82, y: 0.68, z: 0.72, nx: -0.44, ny: 0.78, nz: 0.44, s: 1.10, shade: "rose", drop: 0.54 },
    { x: 0.82, y: 0.66, z: 0.72, nx: 0.44, ny: 0.78, nz: 0.44, s: 1.10, shade: "ivory", drop: 0.54 },
    { x: -0.28, y: 0.82, z: 0.80, nx: -0.18, ny: 0.80, nz: 0.56, s: 1.12, shade: "pink", drop: 0.56 },
    { x: 0.28, y: 0.80, z: 0.80, nx: 0.18, ny: 0.80, nz: 0.56, s: 1.12, shade: "rose", drop: 0.56 },
    { x: 0.0, y: 0.48, z: 1.10, nx: 0.0, ny: 0.62, nz: 0.78, s: 1.16, shade: "pink", drop: 0.48 },
    { x: 0.0, y: 1.18, z: 0.12, nx: 0.0, ny: 0.96, nz: 0.28, s: 1.08, shade: "ivory", drop: 0.64 },
  ];
  tulipBuds.forEach((b, idx) => {
    addClosedTulipBudSplats(
      builder,
      b.x,
      b.y,
      b.z,
      b.nx,
      b.ny,
      b.nz,
      b.s,
      b.shade,
      b.drop,
      7400 + idx * 180,
      0.68 + idx * 0.008,
      0.45 + idx * 0.004,
      sc
    );
  });

  // Stage 5.5 (0.75..0.86): 56 airy Gypsophila (baby's breath) starlight florets
  addBabysBreathSprigs(builder, sc);

  // Stage 6 (0.81..0.96): 7 Grand White-Blush Casablanca Lilies
  addCasablancaLilySplats(builder, 0.0, 1.10, 0.28, 0.0, 0.68, 0.73, 1.16, 9100, 0.81, sc);
  addCasablancaLilySplats(builder, -0.66, 0.86, 0.56, -0.44, 0.58, 0.68, 1.02, 9260, 0.835, sc);
  addCasablancaLilySplats(builder, 0.66, 0.84, 0.56, 0.44, 0.58, 0.68, 1.02, 9420, 0.855, sc);
  addCasablancaLilySplats(builder, -1.08, 0.92, 0.04, -0.74, 0.60, 0.30, 1.00, 9580, 0.875, sc);
  addCasablancaLilySplats(builder, 1.08, 0.90, 0.04, 0.74, 0.60, 0.30, 1.00, 9740, 0.895, sc);
  addCasablancaLilySplats(builder, -0.46, 1.30, -0.36, -0.34, 0.84, -0.42, 0.98, 9900, 0.91, sc);
  addCasablancaLilySplats(builder, 0.46, 1.28, -0.36, 0.34, 0.84, -0.42, 0.98, 10060, 0.925, sc);

  // Stage 6.5 (0.88..0.96): 22 warm golden fairy-light dewdrop orbs
  addFairyLightOrbs(builder);

  return {
    geometry: builder.toBufferGeometry(),
    vertexCount: builder.positions.length / 3,
  };
}
