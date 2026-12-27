import * as THREE from "three";
import { mix, smoothstep } from "./splatBuilder";

/**
 * High-density GPU pixel-splat Blue Morpho Butterfly (~2,200 points)
 * matching Video 1 (halilcolak.dev).
 */
export function buildButterflyGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const wingSides: number[] = [];
  const sizes: number[] = [];

  const pushPt = (
    x: number,
    y: number,
    z: number,
    r: number,
    g: number,
    b: number,
    side: number,
    size: number
  ) => {
    positions.push(x, y, z);
    colors.push(r, g, b);
    wingSides.push(side);
    sizes.push(size);
  };

  const addWing = (side: -1 | 1, isFore: boolean) => {
    const nu = isFore ? 28 : 20;
    const nv = isFore ? 24 : 18;
    for (let iu = 0; iu < nu; iu++) {
      const u = (iu + 0.5) / nu;
      for (let iv = 0; iv < nv; iv++) {
        const v = (iv + 0.5) / nv;
        let x: number;
        let y: number;
        let z: number;

        if (isFore) {
          const span = u * 0.36;
          const leading = 0.02 + u * 0.24;
          const trailing = -0.06 - Math.sin(u * Math.PI * 0.85) * 0.14;
          const scallop = 1.0 + 0.04 * Math.sin(v * Math.PI * 5.0) * smoothstep(0.8, 1.0, u);
          x = side * span * scallop;
          z = mix(trailing, leading, v);
          y = Math.sin(u * Math.PI) * 0.024 + Math.sin(v * Math.PI) * 0.012;
        } else {
          const span = u * 0.25;
          const leading = -0.03 + Math.sin(u * Math.PI * 0.7) * 0.04;
          const trailing = -0.25 * Math.sin(Math.pow(u, 0.55) * Math.PI * 0.88) - 0.04;
          const scallop = 1.0 + 0.055 * Math.sin(v * Math.PI * 6.0) * smoothstep(0.76, 1.0, u);
          x = side * span * scallop;
          z = mix(trailing, leading, v);
          y = -0.006 + Math.sin(u * Math.PI) * 0.014;
        }

        const border = smoothstep(0.74, 0.96, u);
        const spot = u > 0.82 && u < 0.94 && Math.abs(Math.sin(v * Math.PI * 5.0)) > 0.84;

        let r = mix(0.06, 0.32, 1.0 - Math.abs(v - 0.5) * 1.4);
        let g = mix(0.46, 0.92, (1.0 - u * 0.35) * (1.0 - Math.abs(v - 0.5) * 0.6));
        let b = mix(0.96, 1.0, 1.0 - border * 0.45);

        r = mix(r, 0.04, border);
        g = mix(g, 0.09, border);
        b = mix(b, 0.18, border);

        if (spot) {
          r = 0.90;
          g = 0.98;
          b = 1.0;
        }

        pushPt(x, y, z, r, g, b, side, spot ? 1.25 : 1.05);
      }
    }
  };

  addWing(-1, true);
  addWing(-1, false);
  addWing(1, true);
  addWing(1, false);

  // Slender dark central body
  for (let i = 0; i < 40; i++) {
    const t = i / 39;
    const z = mix(-0.18, 0.12, t);
    const w = 0.014 * Math.sin(Math.pow(t, 0.6) * Math.PI + 0.15);
    pushPt(-w, 0.01, z, 0.06, 0.12, 0.24, 0, 1.0);
    pushPt(w, 0.01, z, 0.06, 0.12, 0.24, 0, 1.0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("aColor", new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute("aWingSide", new THREE.Float32BufferAttribute(wingSides, 1));
  geo.setAttribute("aSize", new THREE.Float32BufferAttribute(sizes, 1));
  geo.computeBoundingSphere();
  return geo;
}
