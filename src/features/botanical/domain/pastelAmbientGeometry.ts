import * as THREE from "three";
import { mulberry32, TAU } from "./splatBuilder";

/**
 * Builds an instanced geometry of sculpted, curved rose/sakura petals drifting
 * in 3D space around the Pastel Bouquet (flanks, foreground, and backdrop).
 */
export function buildDriftingPetalsGeometry(count = 48): THREE.InstancedBufferGeometry {
  const cols = 6;
  const rows = 7;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const v = r / (rows - 1); // 0 = base, 1 = heart-notched tip
    const env = Math.sin(Math.pow(v, 0.65) * Math.PI);
    const width = 0.088 * (0.26 + 0.88 * env);
    for (let c = 0; c < cols; c++) {
      const uNorm = c / (cols - 1);
      const u = uNorm * 2 - 1;
      // Subtle heart-tip notch at petal apex
      const notch = Math.pow(v, 4.0) * (1.0 - Math.abs(u)) * 0.022;
      const x = u * width;
      const y = (v - 0.5) * 0.21 - notch;
      // Gentle cupped spoon curvature & slight tip curl
      const cup = (1.0 - u * u) * 0.032 * Math.sin(v * Math.PI);
      const curl = Math.pow(v, 2.4) * 0.024 * Math.abs(u);
      const z = cup - curl;
      positions.push(x, y, z);
      uvs.push(uNorm, v);
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = a + cols;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }

  const base = new THREE.BufferGeometry();
  base.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  base.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  base.setIndex(indices);
  base.computeVertexNormals();

  const inst = new THREE.InstancedBufferGeometry();
  inst.index = base.index;
  inst.attributes.position = base.attributes.position;
  inst.attributes.normal = base.attributes.normal;
  inst.attributes.uv = base.attributes.uv;
  inst.instanceCount = count;

  const palette: [number, number, number][] = [
    [0.95, 0.68, 0.77], // sakura pink
    [0.99, 0.96, 0.94], // pearl ivory
    [0.97, 0.80, 0.84], // warm blush
    [0.88, 0.54, 0.66], // soft dusty rose
  ];

  const rand = mulberry32(6271);
  const origins = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    let x = (rand() - 0.5) * 10.0;
    const y = -2.6 + rand() * 5.6;
    const z = -2.6 + rand() * 4.8;

    // Frame left/right/back flanks generously without cluttering front bow/lilies
    if (Math.abs(x) < 1.1 && z > 0.3) {
      x += (x >= 0 ? 1 : -1) * (1.15 + rand() * 0.95);
    }

    origins[i * 3] = x;
    origins[i * 3 + 1] = y;
    origins[i * 3 + 2] = z;

    const col = palette[Math.floor(rand() * palette.length)];
    colors[i * 3] = col[0];
    colors[i * 3 + 1] = col[1];
    colors[i * 3 + 2] = col[2];

    seeds[i * 4] = rand() * TAU; // phase
    seeds[i * 4 + 1] = 0.28 + rand() * 0.24; // fallSpeed
    seeds[i * 4 + 2] = 0.6 + rand() * 0.75; // tumbleSpeed
    seeds[i * 4 + 3] = 0.72 + rand() * 0.66; // scale
  }

  inst.setAttribute("aOrigin", new THREE.InstancedBufferAttribute(origins, 3));
  inst.setAttribute("aPetalColor", new THREE.InstancedBufferAttribute(colors, 3));
  inst.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
  inst.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 8.5);
  base.dispose();

  return inst;
}

/**
 * Builds floating champagne-gold bokeh discs (~40%) and crisp glowing fireflies (~60%)
 * distributed across the wide conservatory space around the Pastel Bouquet.
 */
export function buildBokehFirefliesGeometry(count = 75): THREE.BufferGeometry {
  const rand = mulberry32(7841);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count * 4);

  const palette: [number, number, number][] = [
    [1.0, 0.84, 0.50], // champagne-gold
    [1.0, 0.72, 0.82], // rose-pearl
    [1.0, 0.94, 0.80], // warm ivory
  ];

  for (let i = 0; i < count; i++) {
    const isBokeh = rand() < 0.40;
    let x = (rand() - 0.5) * 11.2;
    const y = -2.8 + rand() * 5.8;
    const z = isBokeh ? -3.4 + rand() * 2.1 : -2.6 + rand() * 4.6;

    // Keep foreground bouquet center crisp by nudging close particles outward slightly
    if (!isBokeh && Math.abs(x) < 1.2 && z > 0.2) {
      x += (x >= 0 ? 1 : -1) * (1.2 + rand() * 1.1);
    }

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    const col = palette[Math.floor(rand() * palette.length)];
    colors[i * 3] = col[0];
    colors[i * 3 + 1] = col[1];
    colors[i * 3 + 2] = col[2];

    sizes[i] = isBokeh ? 20 + rand() * 26 : 6 + rand() * 9;

    seeds[i * 4] = rand() * TAU; // phase
    seeds[i * 4 + 1] = 0.22 + rand() * 0.36; // driftSpeed
    seeds[i * 4 + 2] = 0.8 + rand() * 1.4; // pulseFreq
    seeds[i * 4 + 3] = isBokeh ? 1.0 : 0.0; // isBokehFlag
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 9.0);
  return geo;
}
