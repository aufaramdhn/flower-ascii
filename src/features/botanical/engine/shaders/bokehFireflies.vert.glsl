attribute vec3 aColor;
attribute float aSize;
attribute vec4 aSeed; // x=phase, y=driftSpeed, z=pulseFreq, w=isBokehFlag

uniform float uTime;
uniform float uCalm;
uniform float uPixelRatio;
uniform float uZoom;
uniform vec3 uCursorPos;
uniform float uCursorActive;
uniform vec3 uPulseOrigin;
uniform float uPulseAge;

varying vec3 vColor;
varying float vAlpha;
varying float vIsBokeh;

void main() {
  vColor = aColor;
  vIsBokeh = aSeed.w;

  float phase = aSeed.x;
  float driftSpeed = aSeed.y;
  float pulseFreq = aSeed.z;
  float speedScale = mix(1.0, 0.32, uCalm);
  float t = uTime * speedScale;

  // Smooth Lissajous floating drift
  vec3 pos = position;
  pos.x += sin(t * driftSpeed + phase) * 0.42;
  pos.y += cos(t * driftSpeed * 0.78 + phase * 1.4) * 0.34;
  pos.z += sin(t * driftSpeed * 0.56 + phase * 2.1) * 0.28;

  // Gentle attraction toward hovering cursor
  if (uCursorActive > 0.01 && uCalm < 0.5) {
    vec2 diff = uCursorPos.xy - pos.xy;
    float d = length(diff);
    float attract = smoothstep(2.2, 0.0, d) * 0.28 * uCursorActive * (1.0 - 0.65 * vIsBokeh);
    pos.xy += diff * attract;
  }

  float pulse = 0.55 + 0.45 * sin(uTime * pulseFreq + phase * 3.0);
  float alpha = vIsBokeh > 0.5 ? (0.34 + 0.42 * pulse) : (0.45 + 0.55 * pulse);

  // Tap pulse brightness boost
  if (uPulseAge >= 0.0 && uPulseAge < 1.4) {
    float radius = uPulseAge * 2.8;
    float dp = length(pos.xy - uPulseOrigin.xy);
    float wave = exp(-pow((dp - radius) / 0.38, 2.0)) * (1.0 - uPulseAge / 1.4);
    alpha += wave * 0.65;
  }

  vAlpha = clamp(alpha, 0.0, 1.35);

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float persp = 6.2 / max(1.0, -mvPos.z);
  float zoomScale = clamp(0.92 + (uZoom - 1.0) * 0.35, 0.78, 1.55);
  gl_PointSize = clamp(aSize * persp * uPixelRatio * zoomScale, 2.0, 68.0);
}
