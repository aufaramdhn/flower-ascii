attribute vec3 aBudPos;
attribute vec3 aTangent;
attribute float aEdgeFactor;
attribute float aPetalRank;
attribute float aPetalId;
attribute float aPartType;
attribute float aSeed;
attribute vec3 aShatterDir;

uniform float uTime;
uniform float uBloom;
uniform float uShatter;
uniform float uCalm;
uniform float uPixelRatio;
uniform float uZoom;
uniform float uReflection;
uniform float uFloorY;
uniform vec3 uCursorPos;
uniform vec2 uCursorVel;
uniform float uCursorActive;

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

void main() {
  vEdgeFactor = aEdgeFactor;
  vPetalRank = aPetalRank;
  vPartType = aPartType;
  vSeed = aSeed;
  vSkip = 0.0;

  // Hide water shimmer dashes inside the mirrored reflection pass
  if (uReflection > 0.5 && aPartType > 2.5) {
    vSkip = 1.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }

  float bloomEase = uBloom * uBloom * (3.0 - 2.0 * uBloom);
  vec3 pos = aPartType < 0.5 ? mix(aBudPos, position, bloomEase) : position;
  vec3 norm = normal;

  float calmScale = 1.0 - uCalm;

  // Gentle living sway
  if (aPartType < 2.5) {
    float heightWeight = smoothstep(uFloorY, 1.0, pos.y);
    pos.x += sin(uTime * 0.86 + pos.y * 0.52) * 0.036 * heightWeight * calmScale;
    pos.z += cos(uTime * 0.64 + pos.y * 0.40) * 0.020 * heightWeight * calmScale;
  }

  // Cohesive petal-arc shatter (matches Video 3 00:09 -> 00:12)
  float shatterEase = uShatter * uShatter * (3.0 - 2.0 * uShatter);
  if (shatterEase > 0.001 && aPartType < 2.5) {
    float groupPhase = fract(aPetalId * 0.37);
    float stagger = 0.65 + groupPhase * 0.72;
    vec3 arcDrift = vec3(
      sin(uTime * 1.45 + aPetalId * 1.7) * 0.22,
      cos(uTime * 1.2 + aPetalId * 1.1) * 0.16,
      sin(uTime * 1.3 + aPetalId * 2.3) * 0.22
    ) * shatterEase * calmScale;

    // Gentle fan spread inside each petal arc
    vec3 fan = vec3(
      sin(aSeed * 43.1),
      cos(aSeed * 27.9),
      sin(aSeed * 61.3)
    ) * 0.18 * shatterEase;

    pos += aShatterDir * shatterEase * 1.38 * stagger + arcDrift + fan;
  }

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);

  // Hover wind ripple
  if (uCursorActive > 0.01 && uCalm < 0.5 && aPartType < 2.5) {
    vec2 diff = worldPos.xy - uCursorPos.xy;
    float d = length(diff);
    float influence = smoothstep(1.35, 0.0, d);
    float push = influence * influence * uCursorActive;
    worldPos.x += uCursorVel.x * push * 0.55;
    worldPos.y += uCursorVel.y * push * 0.55;
    worldPos.z -= push * 0.06;
  }

  // Mirror water reflection beneath floorY
  vReflectFade = 1.0;
  if (uReflection > 0.5) {
    float distAbove = max(0.0, worldPos.y - uFloorY);
    worldPos.y = uFloorY - distAbove * 0.60;
    float ripple = sin(distAbove * 14.0 - uTime * 2.6) * 0.028 * smoothstep(0.0, 0.45, distAbove);
    worldPos.x += ripple;
    vReflectFade = smoothstep(1.55, 0.0, distAbove) * 0.46;
  }

  vWorldPos = worldPos.xyz;
  vec3 wmNorm = mat3(modelMatrix) * norm;
  vNormal = wmNorm / max(length(wmNorm), 0.0001);
  vec3 vd = cameraPosition - worldPos.xyz;
  vViewDir = vd / max(length(vd), 0.0001);

  // Project 3D curve tangent to 2D screen direction for exact calligraphy stroke glyph
  vec3 viewTan = mat3(viewMatrix) * (mat3(modelMatrix) * aTangent);
  float angle = atan(viewTan.y, viewTan.x); // [-PI, PI]
  float deg = mod(degrees(angle) + 180.0, 180.0); // [0, 180)
  // Cell 13='-', Cell 12='/', Cell 11='|', Cell 14='\'
  if (deg < 22.5 || deg >= 157.5) {
    vStrokeGlyph = 13.0;
  } else if (deg < 67.5) {
    vStrokeGlyph = 12.0;
  } else if (deg < 112.5) {
    vStrokeGlyph = 11.0;
  } else {
    vStrokeGlyph = 14.0;
  }

  vec4 mvPos = viewMatrix * worldPos;
  gl_Position = projectionMatrix * mvPos;

  // Dynamic calligraphic glyph size (mirrors Video 3 SIZES = [7..14])
  float basePx = 6.8 + aEdgeFactor * 5.6 + (1.0 - aPetalRank) * 1.4;
  if (aPartType > 2.5) {
    basePx = 6.0 + aSeed * 3.8;
  } else if (aPartType > 0.5 && aPartType < 1.5) {
    basePx = 7.4 + aSeed * 2.2;
  }
  float persp = 5.1 / max(1.0, -mvPos.z);
  float zoomScale = clamp(0.88 + (uZoom - 1.0) * 0.35, 0.72, 1.65);
  gl_PointSize = clamp(basePx * persp * uPixelRatio * zoomScale, 4.0, 22.0);
}
