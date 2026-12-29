attribute float aBirthTime;
attribute vec3 aDrift;
attribute float aSeed;

uniform float uTime;
uniform float uPixelRatio;
uniform float uZoom;

varying float vLife;
varying float vSeed;

void main() {
  float age = uTime - aBirthTime;
  if (age < 0.0 || age > 1.85) {
    vLife = 0.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    return;
  }

  vLife = 1.0 - age / 1.85;
  vSeed = aSeed;

  vec3 pos = position + aDrift * age + vec3(
    sin(age * 4.2 + aSeed * 17.0) * 0.04,
    -0.14 * age * age,
    cos(age * 3.8 + aSeed * 23.0) * 0.04
  );

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float persp = 5.6 / max(1.0, -mvPos.z);
  float zoomScale = clamp(0.92 + (uZoom - 1.0) * 0.35, 0.78, 1.55);
  float twinkle = 0.72 + 0.28 * sin(uTime * 11.0 + aSeed * 29.0);
  gl_PointSize = clamp((5.5 + aSeed * 6.5) * vLife * twinkle * persp * uPixelRatio * zoomScale, 1.5, 18.0);
}
