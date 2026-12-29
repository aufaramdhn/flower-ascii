uniform float uDusk;

varying vec3 vColor;
varying float vAlpha;
varying float vIsBokeh;

void main() {
  vec2 p = gl_PointCoord - 0.5;
  float d = length(p);
  if (d > 0.5) discard;

  vec3 duskTint = vec3(1.0, 0.72, 0.34);
  vec3 col = mix(vColor, mix(vColor, duskTint, 0.55), uDusk);

  if (vIsBokeh > 0.5) {
    // Creamy circular bokeh lens disc with soft luminous rim + airy center
    float disc = smoothstep(0.50, 0.40, d);
    float rim = smoothstep(0.30, 0.43, d) * smoothstep(0.50, 0.43, d);
    float inner = smoothstep(0.42, 0.04, d) * 0.38;
    float energy = (disc * 0.42 + rim * 0.52 + inner) * vAlpha * 0.28;
    gl_FragColor = vec4(col * energy, 1.0);
  } else {
    // Crisp glowing mid-ground firefly core
    float core = exp(-pow(max(0.0001, d * 5.2), 2.0));
    float halo = smoothstep(0.5, 0.02, d) * 0.42;
    float energy = (core + halo) * vAlpha * 0.85;
    gl_FragColor = vec4(col * energy, 1.0);
  }
}
