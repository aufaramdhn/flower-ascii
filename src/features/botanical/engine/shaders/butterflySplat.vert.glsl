attribute vec3 aColor;
attribute float aWingSide;
attribute float aSize;

uniform float uTime;
uniform float uCalm;
uniform float uPixelRatio;
uniform float uZoom;

varying vec3 vColor;

void main() {
  vColor = aColor;
  vec3 pos = position;

  if (abs(aWingSide) > 0.5) {
    float flapFreq = mix(12.2, 3.0, uCalm);
    float flapAmp = mix(0.86, 0.26, uCalm);
    float angle = sin(uTime * flapFreq) * flapAmp * aWingSide;
    float c = cos(angle);
    float s = sin(angle);
    float nx = pos.x * c - pos.y * s;
    float ny = pos.x * s + pos.y * c;
    pos.x = nx;
    pos.y = ny;
  }

  vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPos;

  float persp = 5.4 / max(1.0, -mvPos.z);
  float zoomScale = clamp(0.95 + (uZoom - 1.0) * 0.55, 0.78, 2.05);
  gl_PointSize = clamp(3.0 * aSize * persp * uPixelRatio * zoomScale, 2.0, 10.0);
}
