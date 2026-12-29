uniform float uDusk;

varying float vLife;
varying float vSeed;

void main() {
  if (vLife <= 0.01) discard;

  vec2 p = gl_PointCoord - 0.5;
  float d = length(p);
  if (d > 0.5) discard;

  // Delicate 4-point twinkling fairy-dust sparkle + luminous core
  float core = exp(-pow(max(0.0001, d * 5.8), 2.0));
  float starX = exp(-pow(max(0.0001, abs(p.x) * 18.0), 1.6)) * smoothstep(0.48, 0.02, abs(p.y));
  float starY = exp(-pow(max(0.0001, abs(p.y) * 18.0), 1.6)) * smoothstep(0.48, 0.02, abs(p.x));
  float sparkle = core + (starX + starY) * 0.58;

  vec3 goldCol = vec3(1.0, 0.87, 0.52);
  vec3 pearlCol = vec3(1.0, 0.78, 0.86);
  vec3 col = mix(goldCol, pearlCol, vSeed * (1.0 - uDusk * 0.6));

  float fade = vLife * vLife;
  gl_FragColor = vec4(col * sparkle * fade * 0.95, 1.0);
}
