attribute float aSeed;
attribute float aSize;

uniform float uTime;
uniform float uPixelRatio;
uniform float uCalm;
uniform vec3 uCursorPos;
uniform float uCursorActive;

varying float vAlpha;
varying float vSeed;

void main() {
  vSeed = aSeed;
  vec3 pos = position;
  float motionScale = 1.0 - uCalm * 0.85;

  // Gently rising embers drifting in spirals
  float rise = mod(uTime * (0.14 + aSeed * 0.12) + aSeed * 4.0, 3.6);
  pos.y = -1.7 + rise;
  pos.x += sin(uTime * 0.7 + aSeed * 19.0) * 0.16 * motionScale;
  pos.z += cos(uTime * 0.6 + aSeed * 23.0) * 0.16 * motionScale;

  // Soft attraction toward hovering cursor
  if (uCursorActive > 0.01 && uCalm < 0.5) {
    vec2 diff = uCursorPos.xy - pos.xy;
    float d = length(diff);
    float attract = smoothstep(1.6, 0.0, d) * 0.22 * uCursorActive;
    pos.xy += diff * attract;
  }

  float fadeY = smoothstep(-1.7, -1.1, pos.y) * smoothstep(1.9, 1.2, pos.y);
  vAlpha = fadeY * (0.35 + 0.55 * sin(uTime * 2.2 + aSeed * 31.0));

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;
  gl_PointSize = aSize * uPixelRatio * (4.2 / max(1.0, -mvPos.z));
}
