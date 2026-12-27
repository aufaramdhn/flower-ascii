uniform float uDusk;
uniform vec3 uTintA;
uniform vec3 uTintB;

varying float vAlpha;
varying float vSeed;

void main() {
  vec2 centered = gl_PointCoord - 0.5;
  float d = length(centered);
  if (d > 0.5) discard;

  float core = smoothstep(0.5, 0.02, d);
  vec3 baseColor = mix(uTintA, uTintB, vSeed);
  vec3 duskColor = mix(vec3(1.0, 0.68, 0.30), vec3(1.0, 0.93, 0.76), vSeed);
  vec3 col = mix(baseColor, duskColor, uDusk * 0.85);

  gl_FragColor = vec4(col * core * 1.1, core * max(0.0, vAlpha));
}
