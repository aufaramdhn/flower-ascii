attribute vec3 aBudPos;
attribute vec3 aColor;
attribute float aNook;
attribute float aThin;
attribute float aGloss;
attribute float aSize;
attribute float aOrder;
attribute vec3 aShatterDir;
attribute float aSeed;

uniform float uTime;
uniform float uBloom;
uniform float uAssemble;
uniform float uShatter;
uniform float uCalm;
uniform float uPixelRatio;
uniform float uZoom;
uniform float uDensityCompensation;
uniform float uIsDaisies;
uniform vec3 uCursorPos;
uniform vec2 uCursorVel;
uniform float uCursorActive;

varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vViewDir;
varying float vNook;
varying float vThin;
varying float vGloss;
varying float vVisible;
varying float vSeed;

void main() {
  vColor = aColor;
  vNook = aNook;
  vThin = aThin;
  vGloss = aGloss;
  vSeed = aSeed;
  vVisible = 1.0;

  // Staggered entrance assembly: ribbon -> wrap -> leaves & stems -> roses -> tulips -> lilies
  float appear = 1.0;
  float localT = 1.0;
  vec3 pos = position;
  if (uIsDaisies > 0.5) {
    // Organic Bud -> Bloom unfurling (Video 2 00:00 -> 00:03)
    float bloomEase = uBloom * uBloom * (3.0 - 2.0 * uBloom);
    pos = mix(aBudPos, position, bloomEase);
    appear = smoothstep(0.0, 0.25, uAssemble);
  } else {
    float startT = aOrder * 0.82;
    localT = smoothstep(startT, startT + 0.18, uAssemble);
    float ease = 1.0 - pow(max(0.0001, 1.0 - localT), 3.0);
    float motionScale = 1.0 - uCalm;
    float swirlAng = (1.0 - ease) * 0.95 * motionScale;
    float sc = cos(swirlAng);
    float ss = sin(swirlAng);
    vec3 swirled = vec3(
      position.x * sc - position.z * ss,
      position.y,
      position.x * ss + position.z * sc
    );
    vec3 drift = (1.0 - ease) * (aShatterDir * 0.55 * motionScale + vec3(0.0, -0.18 * (0.25 + 0.75 * motionScale), 0.0));
    pos = swirled + drift;
    appear = smoothstep(0.0, 0.14, localT);
  }

  if (appear < 0.05) {
    vVisible = 0.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }

  float calmScale = 1.0 - uCalm;
  float hWeight = smoothstep(-1.4, 1.1, pos.y);
  // Gentle living wind sway
  pos.x += sin(uTime * 0.82 + pos.y * 0.65) * 0.032 * hWeight * calmScale;
  pos.z += cos(uTime * 0.58 + pos.x * 0.50) * 0.018 * hWeight * calmScale;

  // Cohesive cluster shatter
  float shatterEase = uShatter * uShatter * (3.0 - 2.0 * uShatter);
  if (shatterEase > 0.001) {
    float stagger = 0.72 + aSeed * 0.58;
    vec3 swirl = vec3(
      sin(uTime * 1.3 + aSeed * 19.0) * 0.16,
      cos(uTime * 1.1 + aSeed * 13.0) * 0.12,
      sin(uTime * 1.45 + aSeed * 29.0) * 0.16
    ) * shatterEase * calmScale;
    pos += aShatterDir * shatterEase * 1.38 * stagger + swirl;
  }

  vec4 worldPos = modelMatrix * vec4(pos, 1.0);

  // Subtle hover wind ripple
  if (uCursorActive > 0.01 && uCalm < 0.5) {
    vec2 diff = worldPos.xy - uCursorPos.xy;
    float d = length(diff);
    float inf = smoothstep(1.25, 0.0, d);
    float push = inf * inf * uCursorActive;
    worldPos.x += uCursorVel.x * push * 0.42;
    worldPos.y += uCursorVel.y * push * 0.42;
  }

  vWorldPos = worldPos.xyz;
  vec3 wmNorm = mat3(modelMatrix) * normal;
  vNormal = wmNorm / max(length(wmNorm), 0.0001);
  vec3 vd = cameraPosition - worldPos.xyz;
  vViewDir = vd / max(length(vd), 0.0001);

  vec4 mvPos = viewMatrix * worldPos;
  gl_Position = projectionMatrix * mvPos;

  // Crisp watertight pixel splats at both 1.00x full view and 2.0x+ macro close-up
  float persp = 5.4 / max(1.0, -mvPos.z);
  float zoomScale = clamp(0.95 + (uZoom - 1.0) * 0.28, 0.85, 1.55);
  float basePx = 3.25 * aSize * uDensityCompensation;
  float sizeGrow = uIsDaisies > 0.5 ? 1.0 : mix(0.42, 1.0, localT);
  gl_PointSize = clamp(basePx * persp * uPixelRatio * zoomScale * sizeGrow, 2.0, 14.0);
}
