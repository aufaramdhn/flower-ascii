uniform float uDusk;

varying vec3 vColor;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec2 vUv;

void main() {
  vec3 N = vNormal / max(length(vNormal), 0.0001);
  vec3 V = vViewDir / max(length(vViewDir), 0.0001);
  if (dot(N, V) < 0.0) N = -N;

  // Matte-velvet linear lighting matching pixelSplat.frag.glsl
  vec3 albedo = pow(max(vColor, vec3(0.0001)), vec3(2.05));
  vec3 keyMid = normalize(vec3(-0.34, 0.66, 0.66));
  vec3 keyDusk = normalize(vec3(0.76, 0.40, 0.50));
  vec3 L = normalize(mix(keyMid, keyDusk, uDusk));

  float wrapDiff = clamp((dot(N, L) + 0.34) / 1.34, 0.0, 1.0);
  float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float rim = pow(max(0.0001, 1.0 - ndotv), 2.2);
  float tipGlow = smoothstep(0.45, 1.0, vUv.y);
  float backLight = clamp(abs(dot(-N, L)) * 0.52 + rim * 0.38, 0.0, 1.0);

  vec3 keyCol = mix(vec3(0.84, 0.78, 0.80), vec3(1.02, 0.62, 0.28), uDusk);
  vec3 fillCol = mix(vec3(0.16, 0.14, 0.19), vec3(0.18, 0.08, 0.04), uDusk);
  vec3 blushGlow = mix(vec3(0.98, 0.72, 0.82), vec3(1.0, 0.66, 0.28), uDusk);

  vec3 lit = albedo * (fillCol + keyCol * wrapDiff * 0.90) * (0.72 + 0.28 * tipGlow);
  lit += albedo * blushGlow * backLight * (0.20 + 0.18 * uDusk);
  lit += mix(vec3(0.96, 0.88, 0.94), vec3(1.0, 0.78, 0.42), uDusk) * rim * 0.12;

  gl_FragColor = vec4(clamp(lit, 0.0, 1.15), 1.0);
}
