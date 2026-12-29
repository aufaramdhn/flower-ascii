attribute vec3 aOrigin;
attribute vec3 aPetalColor;
attribute vec4 aSeed; // x=phase, y=fallSpeed, z=tumbleSpeed, w=scale

uniform float uTime;
uniform float uCalm;
uniform vec3 uCursorPos;
uniform vec2 uCursorVel;
uniform float uCursorActive;

varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec2 vUv;

mat3 rotX(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
}

mat3 rotY(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
}

mat3 rotZ(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat3(c, -s, 0.0, s, c, 0.0, 0.0, 0.0, 1.0);
}

void main() {
  vColor = aPetalColor;
  vUv = uv;

  float phase = aSeed.x;
  float fallSpeed = aSeed.y;
  float tumbleSpeed = aSeed.z;
  float baseScale = aSeed.w;

  float speedScale = mix(1.0, 0.30, uCalm);
  float t = uTime * speedScale;

  // Looping downward drift spanning y in [-2.6, 3.0]
  float span = 5.6;
  float rawY = aOrigin.y - t * fallSpeed;
  float y = 3.0 - mod(3.0 - rawY, span);

  float swayX = sin(t * 0.65 + phase) * 0.42 + cos(t * 0.35 + phase * 1.7) * 0.18;
  float swayZ = cos(t * 0.52 + phase * 1.3) * 0.32;
  vec3 center = vec3(aOrigin.x + swayX, y, aOrigin.z + swayZ);

  // Smooth fade-in/out scale near vertical bounds
  float edgeFade = smoothstep(-2.6, -2.0, y) * smoothstep(3.0, 2.3, y);
  float scale = baseScale * edgeFade;

  // Soft breeze push from cursor velocity & proximity
  if (uCursorActive > 0.01 && uCalm < 0.5) {
    vec2 diff = center.xy - uCursorPos.xy;
    float d = length(diff);
    float inf = smoothstep(1.8, 0.0, d) * uCursorActive;
    vec2 safeDir = diff / max(d, 0.0001);
    center.xy += safeDir * inf * 0.28 + uCursorVel * inf * 0.35;
  }

  // Graceful 3D tumbling orientation
  float rx = t * tumbleSpeed * 0.72 + phase;
  float ry = t * tumbleSpeed * 0.54 + phase * 1.3;
  float rz = sin(t * tumbleSpeed * 0.62 + phase * 0.9) * 0.95;
  mat3 R = rotY(ry) * rotX(rx) * rotZ(rz);

  vec3 localPos = R * (position * scale);
  vec4 worldPos = modelMatrix * vec4(center + localPos, 1.0);

  vec3 wn = mat3(modelMatrix) * (R * normal);
  vNormal = wn / max(length(wn), 0.0001);
  vec3 vd = cameraPosition - worldPos.xyz;
  vViewDir = vd / max(length(vd), 0.0001);

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
