uniform sampler2D tGlyphAtlas;
uniform float uTime;
uniform float uDusk;
uniform float uMode; // 0.0 = Calligraphic Micro-Glyph ASCII, 1.0 = Crystal Sparks
uniform float uShatter;
uniform float uReflection;
uniform vec3 uCursorPos;
uniform float uCursorActive;
uniform vec3 uPulseOrigin;
uniform float uPulseAge;

varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vViewDir;
varying float vEdgeFactor;
varying float vPetalRank;
varying float vPartType;
varying float vSeed;
varying float vStrokeGlyph;
varying float vReflectFade;
varying float vSkip;

const float ATLAS_CELLS = 16.0;

float sampleGlyph(float cellIndex, vec2 uv) {
  float u = (cellIndex + clamp(uv.x, 0.02, 0.98)) / ATLAS_CELLS;
  float v = clamp(1.0 - uv.y, 0.02, 0.98);
  return texture2D(tGlyphAtlas, vec2(u, v)).r;
}

void main() {
  if (vSkip > 0.5) discard;

  vec3 N = vNormal / max(length(vNormal), 0.0001);
  vec3 V = vViewDir / max(length(vViewDir), 0.0001);
  float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(max(0.0001, 1.0 - ndotv), 1.95);

  // Subtle key direction matching Video 3 dramatic left-top sheen
  vec3 keyLight = normalize(mix(vec3(-0.46, 0.72, 0.52), vec3(0.72, 0.48, 0.50), uDusk));
  float ndotl = abs(dot(N, keyLight));

  // Palette: Video 3 rich Midnight Rose-Glass <-> Golden Dusk Rose
  vec3 midDeep = vec3(0.46, 0.06, 0.20);
  vec3 midRose = vec3(0.92, 0.22, 0.45);
  vec3 midRim  = vec3(1.00, 0.58, 0.76);
  vec3 midCore = vec3(1.00, 0.88, 0.94);

  vec3 duskDeep = vec3(0.38, 0.13, 0.04);
  vec3 duskRose = vec3(0.92, 0.50, 0.20);
  vec3 duskRim  = vec3(1.00, 0.80, 0.46);
  vec3 duskCore = vec3(1.00, 0.96, 0.86);

  vec3 colDeep = mix(midDeep, duskDeep, uDusk);
  vec3 colRose = mix(midRose, duskRose, uDusk);
  vec3 colRim  = mix(midRim, duskRim, uDusk);
  vec3 colCore = mix(midCore, duskCore, uDusk);

  vec3 color = mix(colDeep, colRose, clamp(ndotl * 0.65 + 0.30, 0.0, 1.0));
  float lum = 0.28 + ndotl * 0.24 + fresnel * 0.48;
  float alpha = 0.16;

  if (vPartType < 0.5) {
    // Petals: richer rose-pink translucent body with delicate bright curved rims
    float heart = pow(max(0.0001, 1.0 - vPetalRank), 2.15);
    float rimGlow = smoothstep(0.64, 1.0, vEdgeFactor);
    color = mix(color, colRim, clamp(fresnel * 0.72 + rimGlow * 0.66, 0.0, 1.0));
    color = mix(color, colCore, clamp(heart * 0.38 + rimGlow * fresnel * 0.42, 0.0, 1.0));
    lum += rimGlow * 0.34 + heart * 0.32;
    alpha = mix(0.16, 0.50, clamp(rimGlow * 0.68 + fresnel * 0.48 + heart * 0.22, 0.0, 1.0));
  } else if (vPartType < 1.5) {
    // Slender glowing stem (softer than petals so bloom stays hero)
    color = mix(colDeep, colRim, clamp(fresnel * 0.58 + 0.22, 0.0, 1.0));
    lum = 0.30 + fresnel * 0.42;
    alpha = 0.24 + fresnel * 0.28;
  } else if (vPartType < 2.5) {
    // Broad veined oval rose leaves
    float veinHi = smoothstep(0.54, 1.0, vEdgeFactor);
    color = mix(colDeep, colRim, clamp(fresnel * 0.68 + veinHi * 0.68, 0.0, 1.0));
    color = mix(color, colCore, veinHi * 0.24);
    lum = 0.28 + ndotl * 0.18 + fresnel * 0.46 + veinHi * 0.42;
    alpha = mix(0.12, 0.54, clamp(veinHi * 0.78 + fresnel * 0.40, 0.0, 1.0));
  } else {
    // Subtle dark water floor shimmer dashes
    float wave = 0.5 + 0.5 * sin(uTime * 1.8 + vWorldPos.x * 4.2 + vSeed * 10.0);
    color = mix(colDeep, colRim, wave * 0.58);
    lum = 0.36 + wave * 0.28;
    alpha = 0.26 + wave * 0.28;
  }

  // Dynamic cursor spotlight
  if (uCursorActive > 0.01 && uReflection < 0.5 && vPartType < 2.5) {
    float dc = length(vWorldPos.xy - uCursorPos.xy);
    float spot = smoothstep(1.3, 0.0, dc) * uCursorActive;
    color = mix(color, colCore, spot * 0.38);
    lum += spot * 0.45;
    alpha = min(0.82, alpha + spot * 0.22);
  }

  // Expanding tap bloom light pulse wave
  if (uPulseAge >= 0.0 && uPulseAge < 1.4 && uReflection < 0.5) {
    float radius = uPulseAge * 2.35;
    float dp = length(vWorldPos.xy - uPulseOrigin.xy);
    float ring = exp(-pow((dp - radius) / 0.22, 2.0)) * (1.0 - uPulseAge / 1.4);
    color = mix(color, colCore, ring * 0.65);
    lum += ring * 0.72;
    alpha = min(0.85, alpha + ring * 0.28);
  }

  // Subtle crystalline glint when shattered arcs float freely
  if (uShatter > 0.02 && vPartType < 2.5) {
    float glint = pow(max(0.0001, sin(uTime * 5.0 + vSeed * 37.0)), 4.0) * uShatter * 0.55;
    color = mix(color, colCore, glint * 0.45);
    lum += glint;
  }

  float mask = 1.0;
  if (uMode < 0.5) {
    // Calligraphic ASCII glyph selection: directional strokes on curves/rims/veins/water,
    // density glyphs inside translucent glass faces
    float glyphIdx = 1.0;
    if (vPartType > 2.5) {
      glyphIdx = vSeed > 0.45 ? 13.0 : (vSeed > 0.2 ? 15.0 : 1.0); // '-', '~', '.'
    } else if (vEdgeFactor > 0.48 || fresnel > 0.50 || (vPartType > 0.5 && vPartType < 1.5)) {
      glyphIdx = vStrokeGlyph; // '/', '\', '|', '-'
    } else {
      float tone = clamp(lum * 0.78, 0.0, 1.0);
      glyphIdx = floor(mix(1.0, 10.4, tone));
    }
    mask = smoothstep(0.14, 0.68, sampleGlyph(glyphIdx, gl_PointCoord));
  } else {
    // Crystal spark mode
    float d = length(gl_PointCoord - 0.5);
    mask = smoothstep(0.5, 0.04, d);
  }

  if (mask < 0.04) discard;

  float finalAlpha = clamp(alpha * mask * vReflectFade, 0.0, 0.82);
  vec3 finalColor = color * clamp(lum, 0.0, 1.35) * finalAlpha;
  gl_FragColor = vec4(finalColor, finalAlpha);
}
