import * as THREE from "three";

/**
 * Ordered 16-cell ASCII glyph atlas (square 64x64 cells for crisp undistorted
 * gl_PointCoord micro-glyph sprites in Engine A, and shared with asciiPass):
 * Cells 0..10: luminance density ramp (" ", ".", ":", "-", "=", "+", "*", "o", "#", "%", "@")
 * Cells 11..15: directional calligraphy strokes ("|", "/", "-", "\\", "~")
 */
export const GLYPH_ATLAS_CHARS = [
  " ",
  ".",
  ":",
  "-",
  "=",
  "+",
  "*",
  "o",
  "#",
  "%",
  "@",
  "|",
  "/",
  "-",
  "\\",
  "~",
] as const;

export const GLYPH_CELL_COUNT = GLYPH_ATLAS_CHARS.length;

export function createGlyphAtlasTexture(): THREE.CanvasTexture {
  const cellSize = 64;
  const width = cellSize * GLYPH_CELL_COUNT;
  const height = cellSize;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not create 2D canvas context for ASCII glyph atlas.");
  }

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '600 48px "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

  GLYPH_ATLAS_CHARS.forEach((glyph, idx) => {
    const cx = idx * cellSize + cellSize * 0.5;
    const cy = cellSize * 0.52;
    ctx.fillText(glyph, cx, cy);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;

  return texture;
}
