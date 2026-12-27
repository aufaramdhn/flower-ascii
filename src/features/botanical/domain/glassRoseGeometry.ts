import * as THREE from "three";

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const TAU = Math.PI * 2;

export const GLASS_ROSE_FLOOR_Y = -1.62;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function safeNorm(x: number, y: number, z: number): [number, number, number] {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

export interface GlassRoseMetrics {
  vertexCount: number;
  headWidth: number;
  headHeight: number;
}

/**
 * Generates an object-space calligraphic micro-glyph point cloud (~39,000 pts)
 * matching Video 3 (No. 11 GLASS ROSE):
 * - 21 lush wide-open blooming rose petals (with aBudPos for Bud -> Bloom morph)
 * - Exact surface normals + 3D curve tangents for directional stroke glyphs
 * - Slender S-curved stem + 2 broad veined oval rose leaves
 * - Subtle shimmering water floor dashes (replacing clunky solid ring)
 */
export function buildGlassRoseGeometry(densityScale = 1.0): {
  geometry: THREE.BufferGeometry;
  metrics: GlassRoseMetrics;
} {
  const rand = mulberry32(1103);
  const scaleRoot = Math.sqrt(clamp(densityScale, 0.35, 1.0));
  const sc = (n: number, minVal: number) => Math.max(minVal, Math.round(n * scaleRoot));

  const positions: number[] = [];
  const budPositions: number[] = [];
  const normals: number[] = [];
  const tangents: number[] = [];
  const edgeFactors: number[] = [];
  const petalRanks: number[] = [];
  const petalIds: number[] = [];
  const partTypes: number[] = [];
  const seeds: number[] = [];
  const shatterDirs: number[] = [];

  const pushPoint = (
    px: number,
    py: number,
    pz: number,
    bx: number,
    by: number,
    bz: number,
    nx: number,
    ny: number,
    nz: number,
    tx: number,
    ty: number,
    tz: number,
    edge: number,
    rank: number,
    petalId: number,
    partType: number,
    sdx: number,
    sdy: number,
    sdz: number
  ) => {
    const [unx, uny, unz] = safeNorm(nx, ny, nz);
    const [utx, uty, utz] = safeNorm(tx, ty, tz);
    positions.push(px, py, pz);
    budPositions.push(bx, by, bz);
    normals.push(unx, uny, unz);
    tangents.push(utx, uty, utz);
    edgeFactors.push(clamp(edge, 0, 1));
    petalRanks.push(clamp(rank, 0, 1));
    petalIds.push(petalId);
    partTypes.push(partType);
    seeds.push(rand());
    shatterDirs.push(sdx, sdy, sdz);
  };

  let headMinX = Infinity;
  let headMaxX = -Infinity;
  let headMinY = Infinity;
  let headMaxY = -Infinity;

  // -------------------------------------------------------------------------
  // 1. 21 Lush Open Rose Petals (~27,300 pts)
  // -------------------------------------------------------------------------
  const petalCount = 21;
  const nu = sc(26, 16);
  const nv = sc(48, 28);

  for (let p = 0; p < petalCount; p++) {
    const q = p / (petalCount - 1);
    const theta = p * GOLDEN_ANGLE;
    const ca = Math.cos(theta);
    const sa = Math.sin(theta);

    // Cohesive petal-arc shatter direction so petals peel smoothly in swirling arcs
    const arcSpeed = 0.72 + q * 0.95 + rand() * 0.25;
    const arcDirX = sa * arcSpeed + ca * (rand() - 0.5) * 0.55;
    const arcDirY = 0.26 + (1 - q) * 0.45 + (rand() - 0.35) * 0.5;
    const arcDirZ = ca * arcSpeed - sa * (rand() - 0.5) * 0.55;

    // Full Bloom silhouette: lush wide cupped garden rose (exact Video 3 bowl proportions)
    const bloomTilt =
      q < 0.35
        ? mix(0.14, 0.42, q / 0.35)
        : q < 0.72
          ? mix(0.42, 0.76, (q - 0.35) / 0.37)
          : mix(0.76, 1.04, (q - 0.72) / 0.28);
    const bloomRadius = 0.03 + 0.22 * Math.pow(q, 1.08);
    const bloomBaseY = 0.24 + (1 - q) * 0.14;
    const bloomH = 0.62 + 0.30 * q;
    const bloomW = 0.36 + 0.40 * q;

    // Closed Bud silhouette: compact upright glowing teardrop
    const budTilt = mix(0.06, 0.34, Math.pow(q, 0.85));
    const budRadius = 0.02 + 0.10 * q;
    const budBaseY = 0.30 + (1 - q) * 0.12;
    const budH = 0.64 + 0.22 * q;
    const budW = 0.22 + 0.20 * q;

    const evalPetal = (
      u: number,
      v: number,
      tilt: number,
      baseRad: number,
      baseY: number,
      pH: number,
      pW: number,
      openFactor: number
    ): [number, number, number] => {
      // Smooth broad rounded rose petal envelope (zero sharp/spiky tips!)
      const env = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.56)), 0.62) * (1.0 - 0.08 * u * u);
      const wrapAngle = u * mix(1.12, 0.84, q) * (0.48 + 0.52 * v);
      const cupDepth = mix(0.16, 0.26, 1.0 - q * 0.5) * mix(0.8, 1.0, openFactor);

      const lx = Math.sin(wrapAngle) * pW * (0.34 + 0.82 * env);
      const cupZ = -(1.0 - Math.cos(wrapAngle)) * cupDepth * Math.sin(v * Math.PI * 0.92);

      // Gentle velvet recurve lip along outer top rim (open bloom only)
      const lipT = smoothstep(0.58, 1.0, v);
      const lipCurl = Math.pow(lipT, 1.95) * (0.08 + 0.20 * q) * openFactor;
      const budInward = -Math.pow(smoothstep(0.55, 1.0, v), 1.8) * 0.09 * (1.0 - openFactor);
      const softWave = Math.sin(u * Math.PI * 2.0 + p * 1.1) * 0.018 * v * q * openFactor;

      const ly = v * pH - lipCurl * 0.26;
      const lz = cupZ + lipCurl + budInward + softWave;

      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const py = ly * ct - lz * st + baseY;
      const pzLocal = ly * st + lz * ct + baseRad;

      const x = lx * ca + pzLocal * sa;
      const z = -lx * sa + pzLocal * ca;
      return [x, py, z];
    };

    for (let iv = 0; iv < nv; iv++) {
      const v = (iv + 0.5) / nv;
      const vEps = 1.0 / nv;
      for (let iu = 0; iu < nu; iu++) {
        // Slightly jitter grid coordinates so overlapping petals feel silky rather than aliased
        const uRaw = (iu + 0.5) / nu;
        const u = (uRaw * 2 - 1) + (rand() - 0.5) * 0.025;
        const uClamped = clamp(u, -1, 1);

        const [px, py, pz] = evalPetal(uClamped, v, bloomTilt, bloomRadius, bloomBaseY, bloomH, bloomW, 1.0);
        const [bx, by, bz] = evalPetal(uClamped, v, budTilt, budRadius, budBaseY, budH, budW, 0.0);

        const [pu1x, pu1y, pu1z] = evalPetal(clamp(uClamped + 0.05, -1, 1), v, bloomTilt, bloomRadius, bloomBaseY, bloomH, bloomW, 1.0);
        const [pu0x, pu0y, pu0z] = evalPetal(clamp(uClamped - 0.05, -1, 1), v, bloomTilt, bloomRadius, bloomBaseY, bloomH, bloomW, 1.0);
        const [pv1x, pv1y, pv1z] = evalPetal(uClamped, clamp(v + vEps, 0, 1), bloomTilt, bloomRadius, bloomBaseY, bloomH, bloomW, 1.0);
        const [pv0x, pv0y, pv0z] = evalPetal(uClamped, clamp(v - vEps, 0, 1), bloomTilt, bloomRadius, bloomBaseY, bloomH, bloomW, 1.0);

        const dux = pu1x - pu0x;
        const duy = pu1y - pu0y;
        const duz = pu1z - pu0z;
        const dvx = pv1x - pv0x;
        const dvy = pv1y - pv0y;
        const dvz = pv1z - pv0z;

        // Surface normal
        const nx = duy * dvz - duz * dvy;
        const ny = duz * dvx - dux * dvz;
        const nz = dux * dvy - duy * dvx;

        const sideEdge = smoothstep(0.68, 1.0, Math.abs(uClamped));
        const tipEdge = smoothstep(0.76, 1.0, v);
        const edge = Math.max(sideEdge * 0.95, tipEdge);

        // Tangent follows sweeping petal rim near top/sides, and delicate striations inside
        const useU = tipEdge > sideEdge || (edge > 0.45 && tipEdge > 0.35);
        const tx = useU ? dux : dvx;
        const ty = useU ? duy : dvy;
        const tz = useU ? duz : dvz;

        // Tiny per-point variance around cohesive petal-arc shatter direction
        const sdx = arcDirX + (rand() - 0.5) * 0.16;
        const sdy = arcDirY + (rand() - 0.5) * 0.14;
        const sdz = arcDirZ + (rand() - 0.5) * 0.16;

        pushPoint(px, py, pz, bx, by, bz, nx, ny, nz, tx, ty, tz, edge, q, p, 0, sdx, sdy, sdz);

        headMinX = Math.min(headMinX, px);
        headMaxX = Math.max(headMaxX, px);
        headMinY = Math.min(headMinY, py);
        headMaxY = Math.max(headMaxY, py);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 2. Slender S-Curved Stem (~2,800 pts)
  // -------------------------------------------------------------------------
  const stemCenter = (t: number) => ({
    x: Math.sin(t * 2.4) * 0.08 - 0.02 * t,
    y: mix(0.28, GLASS_ROSE_FLOOR_Y + 0.01, t),
    z: Math.cos(t * 1.9) * 0.03 - 0.03,
    rad: mix(0.048, 0.030, Math.pow(t, 0.55)),
  });

  const stemRows = sc(140, 80);
  const stemCols = sc(20, 12);
  for (let ir = 0; ir < stemRows; ir++) {
    const t = ir / (stemRows - 1);
    const c = stemCenter(t);
    const cNext = stemCenter(Math.min(1, t + 0.01));
    const tx = cNext.x - c.x;
    const ty = cNext.y - c.y;
    const tz = cNext.z - c.z;
    for (let ic = 0; ic < stemCols; ic++) {
      const a = (ic / stemCols) * TAU + (rand() - 0.5) * 0.12;
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      const x = c.x + nx * c.rad;
      const z = c.z + nz * c.rad;
      const sdx = nx * 0.55 + (rand() - 0.5) * 0.35;
      const sdy = (0.3 - t) * 0.45 + (rand() - 0.5) * 0.3;
      const sdz = nz * 0.55 + (rand() - 0.5) * 0.35;
      pushPoint(x, c.y, z, x, c.y, z, nx, 0.05, nz, tx, ty, tz, 0.62, 0.5, 30, 1, sdx, sdy, sdz);
    }
  }

  // -------------------------------------------------------------------------
  // 3. Two Broad Veined Oval Rose Leaves (~7,600 pts total)
  // Positioned diagonally left (lower) & right (upper) matching Video 3
  // -------------------------------------------------------------------------
  const leafSpecs = [
    { t: 0.54, side: -1, yaw: 0.12, tiltUp: 0.56, len: 0.98, wid: 0.38, id: 40 },
    { t: 0.34, side: 1, yaw: -0.44, tiltUp: 0.48, len: 0.94, wid: 0.36, id: 41 },
  ];

  for (const lf of leafSpecs) {
    const anchor = stemCenter(lf.t);
    const ca = Math.cos(lf.yaw);
    const sa = Math.sin(lf.yaw);
    const lU = sc(42, 24);
    const lV = sc(90, 50);

    // Cohesive arc shatter dir for leaf
    const leafSdx = lf.side * 0.85;
    const leafSdy = 0.22;
    const leafSdz = lf.side * 0.35;

    for (let iv = 0; iv < lV; iv++) {
      const v = (iv + 0.5) / lV;
      const env = Math.sin(Math.pow(v, 0.66) * Math.PI);
      const serrate = 1.0 + 0.055 * Math.sin(v * 34.0) * smoothstep(0.15, 0.9, v);
      const halfW = lf.wid * env * serrate;

      for (let iu = 0; iu < lU; iu++) {
        const u = ((iu + 0.5) / lU) * 2 - 1;
        const uAbs = Math.abs(u);

        // Gentle upward diagonal arch with subtle soft tip drop
        const reach = (0.04 + v * lf.len) * lf.side;
        const archY = v * lf.tiltUp * 0.68 - Math.pow(v, 2.5) * 0.14 + uAbs * 0.05 * env;
        const lx = reach;
        const ly = anchor.y + archY;
        const lz = u * halfW;

        const x = anchor.x * 0.9 + lx * ca + lz * sa;
        const z = anchor.z - lx * sa + lz * ca;

        // Luminous midrib + feathered chevron veins + crisp margin outline
        const midrib = 1.0 - smoothstep(0.0, 0.065, uAbs);
        const veinPhase = Math.sin((v * 8.5 - uAbs * 2.4) * Math.PI);
        const sideVein = Math.pow(Math.max(0, veinPhase), 10.0) * (1.0 - smoothstep(0.75, 1.0, uAbs)) * smoothstep(0.06, 0.2, v);
        const rim = smoothstep(0.78, 1.0, uAbs);
        const edge = Math.max(rim * 0.98, midrib * 0.92, sideVein * 0.85);

        // Vein / margin tangent direction
        const isMid = midrib > 0.4;
        const tx = isMid ? lf.side * ca : lf.side * ca * 0.72 + sa * Math.sign(u) * 0.65;
        const ty = isMid ? 0.5 : 0.35;
        const tz = isMid ? -lf.side * sa : -lf.side * sa * 0.72 + ca * Math.sign(u) * 0.65;

        const sdx = leafSdx + (rand() - 0.5) * 0.2;
        const sdy = leafSdy + (rand() - 0.5) * 0.18;
        const sdz = leafSdz + (rand() - 0.5) * 0.2;

        pushPoint(x, ly, z, x, ly, z, lf.side * 0.2, 0.85, 0.45, tx, ty, tz, edge, 0.7, lf.id, 2, sdx, sdy, sdz);
      }
    }
  }

  // -------------------------------------------------------------------------
  // 4. Delicate Water Surface Shimmer Dashes (~900 pts, partType = 3)
  // -------------------------------------------------------------------------
  for (let i = 0; i < 900; i++) {
    const angle = rand() * TAU;
    const rad = Math.pow(rand(), 0.78) * 1.95;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    const y = GLASS_ROSE_FLOOR_Y;
    pushPoint(x, y, z, x, y, z, 0, 1, 0, 1, 0, 0, 0.35, rand(), 50, 3, 0, 0, 0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("aBudPos", new THREE.Float32BufferAttribute(budPositions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("aTangent", new THREE.Float32BufferAttribute(tangents, 3));
  geo.setAttribute("aEdgeFactor", new THREE.Float32BufferAttribute(edgeFactors, 1));
  geo.setAttribute("aPetalRank", new THREE.Float32BufferAttribute(petalRanks, 1));
  geo.setAttribute("aPetalId", new THREE.Float32BufferAttribute(petalIds, 1));
  geo.setAttribute("aPartType", new THREE.Float32BufferAttribute(partTypes, 1));
  geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 1));
  geo.setAttribute("aShatterDir", new THREE.Float32BufferAttribute(shatterDirs, 3));
  geo.computeBoundingSphere();

  return {
    geometry: geo,
    metrics: {
      vertexCount: positions.length / 3,
      headWidth: headMaxX - headMinX,
      headHeight: headMaxY - headMinY,
    },
  };
}

export function buildEmbersGeometry(count = 650): THREE.BufferGeometry {
  const rand = mulberry32(9001);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const sizes = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const angle = rand() * TAU;
    const radius = 0.25 + Math.pow(rand(), 0.68) * 2.55;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = -1.55 + rand() * 3.55;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
    seeds[i] = rand();
    sizes[i] = 1.6 + rand() * 3.8;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  return geo;
}
