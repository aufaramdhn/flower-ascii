import * as THREE from "three";

export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
export const TAU = Math.PI * 2;

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function safeNorm(x: number, y: number, z: number): [number, number, number] {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

export function buildBasisFromNormal(nx: number, ny: number, nz: number) {
  const [upX, upY, upZ] = safeNorm(nx, ny, nz);
  const refX = Math.abs(upY) < 0.9 ? 0 : 1;
  const refY = Math.abs(upY) < 0.9 ? 1 : 0;
  const refZ = 0;

  let tx = refY * upZ - refZ * upY;
  let ty = refZ * upX - refX * upZ;
  let tz = refX * upY - refY * upX;
  const [utx, uty, utz] = safeNorm(tx, ty, tz);

  const bx = upY * utz - upZ * uty;
  const by = upZ * utx - upX * utz;
  const bz = upX * uty - upY * utx;

  return (lx: number, ly: number, lz: number): [number, number, number] => [
    lx * utx + ly * upX + lz * bx,
    lx * uty + ly * upY + lz * by,
    lx * utz + ly * upZ + lz * bz,
  ];
}

export class SplatCloudBuilder {
  positions: number[] = [];
  budPositions: number[] = [];
  normals: number[] = [];
  colors: number[] = [];
  nooks: number[] = [];
  thins: number[] = [];
  glosses: number[] = [];
  sizes: number[] = [];
  orders: number[] = [];
  shatterDirs: number[] = [];
  seeds: number[] = [];
  private rand: () => number;

  constructor(seed: number) {
    this.rand = mulberry32(seed);
  }

  push(
    x: number,
    y: number,
    z: number,
    bx: number,
    by: number,
    bz: number,
    nx: number,
    ny: number,
    nz: number,
    r: number,
    g: number,
    b: number,
    nook: number,
    thin: number,
    gloss: number,
    size: number,
    order: number,
    sdx: number,
    sdy: number,
    sdz: number
  ): void {
    const [unx, uny, unz] = safeNorm(nx, ny, nz);
    this.positions.push(x, y, z);
    this.budPositions.push(bx, by, bz);
    this.normals.push(unx, uny, unz);
    this.colors.push(clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1));
    this.nooks.push(clamp(nook, 0.15, 1));
    this.thins.push(clamp(thin, 0, 1));
    this.glosses.push(clamp(gloss, 0, 1));
    this.sizes.push(size);
    this.orders.push(clamp(order, 0, 1));
    this.shatterDirs.push(sdx, sdy, sdz);
    this.seeds.push(this.rand());
  }

  toBufferGeometry(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("aBudPos", new THREE.Float32BufferAttribute(this.budPositions, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute("aColor", new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute("aNook", new THREE.Float32BufferAttribute(this.nooks, 1));
    geo.setAttribute("aThin", new THREE.Float32BufferAttribute(this.thins, 1));
    geo.setAttribute("aGloss", new THREE.Float32BufferAttribute(this.glosses, 1));
    geo.setAttribute("aSize", new THREE.Float32BufferAttribute(this.sizes, 1));
    geo.setAttribute("aOrder", new THREE.Float32BufferAttribute(this.orders, 1));
    geo.setAttribute("aShatterDir", new THREE.Float32BufferAttribute(this.shatterDirs, 3));
    geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(this.seeds, 1));
    geo.computeBoundingSphere();
    return geo;
  }
}

export interface SplatSample {
  x: number;
  y: number;
  z: number;
  bx?: number;
  by?: number;
  bz?: number;
  r: number;
  g: number;
  b: number;
  nook: number;
  thin: number;
  gloss: number;
  size?: number;
  order?: number;
}

export function sampleSurfaceSheet(
  nu: number,
  nv: number,
  evalFn: (u: number, v: number) => SplatSample,
  builder: SplatCloudBuilder,
  shatterBase: [number, number, number],
  jitterSeed: number,
  defaultOrder = 0.5,
  jitterAmount = 0.18
): void {
  const rand = mulberry32(jitterSeed);
  const grid: SplatSample[][] = [];
  for (let iu = 0; iu < nu; iu++) {
    const u = nu === 1 ? 0.5 : iu / (nu - 1);
    const row: SplatSample[] = [];
    for (let iv = 0; iv < nv; iv++) {
      const v = nv === 1 ? 0.5 : iv / (nv - 1);
      row.push(evalFn(u, v));
    }
    grid.push(row);
  }

  for (let iu = 0; iu < nu; iu++) {
    const i0 = Math.max(0, iu - 1);
    const i1 = Math.min(nu - 1, iu + 1);
    for (let iv = 0; iv < nv; iv++) {
      const j0 = Math.max(0, iv - 1);
      const j1 = Math.min(nv - 1, iv + 1);
      const p = grid[iu][iv];
      const pU0 = grid[i0][iv];
      const pU1 = grid[i1][iv];
      const pV0 = grid[iu][j0];
      const pV1 = grid[iu][j1];

      const dux = pU1.x - pU0.x;
      const duy = pU1.y - pU0.y;
      const duz = pU1.z - pU0.z;
      const dvx = pV1.x - pV0.x;
      const dvy = pV1.y - pV0.y;
      const dvz = pV1.z - pV0.z;

      const nx = duy * dvz - duz * dvy;
      const ny = duz * dvx - dux * dvz;
      const nz = dux * dvy - duy * dvx;

      const sdx = shatterBase[0] + (rand() - 0.5) * jitterAmount;
      const sdy = shatterBase[1] + (rand() - 0.5) * jitterAmount;
      const sdz = shatterBase[2] + (rand() - 0.5) * jitterAmount;

      builder.push(
        p.x,
        p.y,
        p.z,
        p.bx ?? p.x,
        p.by ?? p.y,
        p.bz ?? p.z,
        nx,
        ny,
        nz,
        p.r,
        p.g,
        p.b,
        p.nook,
        p.thin,
        p.gloss,
        p.size ?? 1.0,
        p.order ?? defaultOrder,
        sdx,
        sdy,
        sdz
      );
    }
  }
}

export function addWovenBowSplats(
  builder: SplatCloudBuilder,
  waistY: number,
  radius: number,
  scale: number,
  darkRGB: [number, number, number],
  midRGB: [number, number, number],
  hiRGB: [number, number, number],
  woven: boolean,
  orderVal: number,
  seedOffset: number
): void {
  const shadeRibbon = (u: number, v: number, crest: number, ao: number): [number, number, number, number] => {
    const edgeHi = smoothstep(0.84, 1.0, Math.abs(v * 2 - 1));
    let weave = 0.0;
    if (woven) {
      // Crisp diagonal champagne-gold crosshatch fabric + bright stitched selvedge borders
      const d1 = Math.sin((u * 48.0 + v * 12.0) * Math.PI);
      const d2 = Math.sin((u * 48.0 - v * 12.0) * Math.PI);
      weave = (d1 * d2) * 0.14;
    }
    const t = clamp(crest * 0.72 + weave + edgeHi * 0.35, 0, 1);
    const r = t < 0.5 ? mix(darkRGB[0], midRGB[0], t * 2) : mix(midRGB[0], hiRGB[0], (t - 0.5) * 2);
    const g = t < 0.5 ? mix(darkRGB[1], midRGB[1], t * 2) : mix(midRGB[1], hiRGB[1], (t - 0.5) * 2);
    const b = t < 0.5 ? mix(darkRGB[2], midRGB[2], t * 2) : mix(midRGB[2], hiRGB[2], (t - 0.5) * 2);
    return [r, g, b, clamp(ao * (0.86 + 0.14 * edgeHi), 0.25, 1)];
  };

  // Cinched waist wrap band
  sampleSurfaceSheet(
    96,
    22,
    (u, v) => {
      const a = u * TAU;
      const y = waistY + (v - 0.5) * 0.145 * scale;
      const pinch = Math.cos(a * 2.0) * 0.015 * scale;
      const r = radius + pinch + Math.sin(v * Math.PI) * 0.012 * scale;
      const crest = Math.sin(v * Math.PI) * 0.75 + 0.2;
      const [cr, cg, cb, ao] = shadeRibbon(u, v, crest, 0.62 + 0.38 * Math.sin(v * Math.PI));
      return {
        x: Math.cos(a) * r,
        y,
        z: Math.sin(a) * r,
        r: cr,
        g: cg,
        b: cb,
        nook: ao,
        thin: 0.15,
        gloss: woven ? 0.72 : 0.45,
        size: 1.02,
      };
    },
    builder,
    [0, 0.15, 0.75],
    seedOffset + 11,
    orderVal
  );

  // Plump central knot
  sampleSurfaceSheet(
    42,
    30,
    (u, v) => {
      const a = (u - 0.5) * Math.PI * 1.18;
      const b = (v - 0.5) * Math.PI;
      const r = 0.098 * scale;
      const x = Math.sin(a) * r * 1.18;
      const y = waistY + Math.sin(b) * r * 0.94;
      const z = radius + 0.032 * scale + Math.cos(a) * Math.cos(b) * r * 0.80;
      const crest = Math.cos(b * 0.72) * 0.85 + 0.15;
      const [cr, cg, cb, ao] = shadeRibbon(u * 0.6, v, crest, 0.70 + 0.30 * Math.cos(b * 0.72));
      return { x, y, z, r: cr, g: cg, b: cb, nook: ao, thin: 0.12, gloss: woven ? 0.75 : 0.48, size: 1.02 };
    },
    builder,
    [0, 0.2, 0.9],
    seedOffset + 23,
    orderVal + 0.04
  );

  // Two wide sculpted 3D bow loops + two flowing swallowtail tails
  for (const side of [-1, 1]) {
    sampleSurfaceSheet(
      96,
      26,
      (u, v) => {
        const t = u * TAU;
        const w = (v - 0.5) * 0.19 * scale;
        const open = 0.5 - 0.5 * Math.cos(t);
        const loopX = side * (0.05 * scale + open * 0.45 * scale);
        const loopY =
          waistY +
          0.035 * scale +
          Math.sin(t) * 0.175 * scale * (0.62 + 0.38 * open) +
          w * 0.80;
        const loopZ =
          radius +
          0.048 * scale +
          Math.sin(t) * 0.062 * scale +
          open * 0.052 * scale -
          Math.abs(v - 0.5) * 0.036 * scale;
        const crest = 0.45 + 0.55 * Math.max(0, Math.sin(t));
        const [cr, cg, cb, ao] = shadeRibbon(u * 1.4, v, crest, 0.54 + 0.46 * Math.pow(open, 0.65));
        return {
          x: loopX,
          y: loopY,
          z: loopZ,
          r: cr,
          g: cg,
          b: cb,
          nook: ao,
          thin: 0.22,
          gloss: woven ? 0.78 : 0.48,
          size: 1.05,
        };
      },
      builder,
      [side * 0.85, 0.22, 0.65],
      seedOffset + (side < 0 ? 37 : 53),
      orderVal + 0.07
    );

    // Swallowtail ribbon tail
    sampleSurfaceSheet(
      24,
      78,
      (u, v) => {
        const uC = u * 2 - 1;
        const width = mix(0.070, 0.112, v) * scale;
        const notch = Math.pow(v, 5.2) * (1.0 - Math.abs(uC)) * 0.16 * scale;
        const x =
          side * (0.07 * scale + v * 0.33 * scale + Math.sin(v * 4.4) * 0.038 * scale) +
          uC * width;
        const y = waistY - 0.04 * scale - v * 0.94 * scale + notch;
        const z =
          radius +
          0.078 * scale +
          Math.sin(v * 4.0 + side * 0.4) * 0.055 * scale +
          Math.abs(uC) * 0.015;
        const crest = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(v * 5.2));
        const [cr, cg, cb, ao] = shadeRibbon(v * 1.5, u, crest, 0.64 + 0.36 * (1 - v * 0.32));
        return {
          x,
          y,
          z,
          r: cr,
          g: cg,
          b: cb,
          nook: ao,
          thin: 0.26,
          gloss: woven ? 0.74 : 0.46,
          size: 1.02,
        };
      },
      builder,
      [side * 0.65, -0.45, 0.75],
      seedOffset + (side < 0 ? 71 : 89),
      orderVal + 0.11
    );
  }
}
