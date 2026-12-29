uniform float uTime;
uniform float uDusk;
uniform float uShatter;
uniform vec3 uCursorPos;
uniform float uCursorActive;
uniform vec3 uButterflyPos;
uniform float uButterflyActive;
uniform vec3 uButterflyColor;
uniform vec3 uPulseOrigin;
uniform float uPulseAge;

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
  if (vVisible < 0.5) discard;

  // Crisp square pixel-art splat (zero blurry circles)
  vec3 N = vNormal / max(length(vNormal), 0.0001);
  vec3 V = vViewDir / max(length(vViewDir), 0.0001);
  if (dot(N, V) < 0.0) N = -N;

  // Convert sRGB vertex colors to linear before lighting (prevents double-gamma white washout in OutputPass)
  vec3 albedo = pow(max(vColor, vec3(0.0001)), vec3(2.05));

  // Matte-velvet botanical lighting (Video 2 model, softened shine & deeper crevices)
  vec3 keyMid = normalize(vec3(-0.34, 0.66, 0.66));
  vec3 keyDusk = normalize(vec3(0.76, 0.40, 0.50));
  vec3 L = normalize(mix(keyMid, keyDusk, uDusk));

  float wrapDiff = clamp((dot(N, L) + 0.28) / 1.28, 0.0, 1.0);
  float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float rim = pow(max(0.0001, 1.0 - ndotv), 2.65);

  // Gentle subsurface translucency (slightly richer in Golden Dusk)
  float thinBack = clamp(abs(dot(-N, L)) * 0.48 + rim * 0.42, 0.0, 1.0) * vThin;

  // Softened satin sheen (no plastic/shiny glare)
  vec3 H = L + V;
  H = H / max(length(H), 0.0001);
  float specBase = clamp(dot(N, H), 0.0001, 1.0);
  float spec = pow(specBase, 24.0) * vGloss * 0.24;

  vec3 keyCol = mix(vec3(0.84, 0.82, 0.80), vec3(1.02, 0.62, 0.24), uDusk);
  vec3 fillCol = mix(vec3(0.14, 0.15, 0.20), vec3(0.16, 0.07, 0.03), uDusk);
  vec3 thinCol = mix(vec3(0.96, 0.90, 0.82), vec3(1.0, 0.62, 0.20), uDusk);

  vec3 lit =
    albedo * (fillCol + keyCol * wrapDiff * 0.92) * mix(0.24, 1.0, vNook);
  lit += albedo * thinCol * thinBack * (0.12 + 0.16 * uDusk) * vNook;
  lit += keyCol * spec;
  lit += mix(vec3(0.92, 0.90, 0.98), vec3(1.0, 0.72, 0.34), uDusk) * rim * 0.08 * vNook;

  // Gentle warm cursor spotlight
  if (uCursorActive > 0.01) {
    float dc = length(vWorldPos.xy - uCursorPos.xy);
    float spot = smoothstep(1.3, 0.0, dc) * uCursorActive;
    lit += mix(vec3(1.0, 0.92, 0.82), vec3(1.0, 0.74, 0.38), uDusk) * spot * 0.14 * albedo;
  }

  // Iridescent bounce light from flying butterfly (azure on Lily Bouquet, pearl-gold on Pastel Bouquet)
  if (uButterflyActive > 0.01) {
    float db = length(vWorldPos - uButterflyPos);
    float glow = smoothstep(1.25, 0.0, db) * uButterflyActive;
    lit += uButterflyColor * glow * 0.34;
  }

  // Expanding tap bloom light pulse wave
  if (uPulseAge >= 0.0 && uPulseAge < 1.4) {
    float radius = uPulseAge * 2.3;
    float dp = length(vWorldPos.xy - uPulseOrigin.xy);
    float ring = exp(-pow((dp - radius) / 0.22, 2.0)) * (1.0 - uPulseAge / 1.4);
    lit += mix(vec3(0.96, 0.86, 0.92), vec3(1.0, 0.78, 0.44), uDusk) * ring * 0.32;
  }

  // Slight twinkle during shatter
  if (uShatter > 0.02) {
    float sBase = max(0.0001, sin(uTime * 5.0 + vSeed * 35.0));
    lit += mix(vec3(0.96, 0.84, 0.90), vec3(1.0, 0.78, 0.44), uDusk) * pow(sBase, 4.0) * uShatter * 0.22;
  }

  gl_FragColor = vec4(clamp(lit, 0.0, 1.35), 1.0);
}
