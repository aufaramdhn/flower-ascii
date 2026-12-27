uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform sampler2D tGlyphAtlas;
uniform vec2 uResolution;
uniform float uCameraNear;
uniform float uCameraFar;
uniform float uDusk;
uniform float uBgStyle; // 1 = Daisies charcoal, 2 = Lily obsidian
uniform float uAltMode; // 0 = 1:1 Crisp Pixel Splats, 1 = Fine Etched ASCII Overlay
uniform float uShadowSteps; // 14.0 desktop, 8.0 mobile adaptive tier

varying vec2 vUv;

const float ATLAS_CELLS = 16.0;

float linearizeDepth(float z) {
  float ndc = z * 2.0 - 1.0;
  float denom = max(0.0001, uCameraFar + uCameraNear - ndc * (uCameraFar - uCameraNear));
  return (2.0 * uCameraNear * uCameraFar) / denom;
}

float luma(vec3 c) {
  float v = dot(c, vec3(0.299, 0.587, 0.114));
  return v >= 0.0 ? clamp(v, 0.0, 4.0) : 0.0;
}

float sampleGlyph(float cellIndex, vec2 uv) {
  float u = (cellIndex + clamp(uv.x, 0.02, 0.98)) / ATLAS_CELLS;
  float v = clamp(uv.y, 0.02, 0.98);
  return texture2D(tGlyphAtlas, vec2(u, v)).r;
}

void main() {
  vec2 centered = vUv - vec2(0.5, 0.48);
  centered.x *= uResolution.x / max(1.0, uResolution.y);
  float vig = length(centered);

  // Subtle dark conservatory backdrop gradient (no noise on empty background)
  vec3 bgDaisy = mix(vec3(0.028, 0.025, 0.022), vec3(0.004, 0.004, 0.006), smoothstep(0.0, 0.78, vig));
  vec3 bgLily = mix(vec3(0.024, 0.015, 0.032), vec3(0.004, 0.004, 0.009), smoothstep(0.0, 0.78, vig));
  vec3 bgMid = uBgStyle < 1.5 ? bgDaisy : bgLily;
  vec3 bgDusk = mix(vec3(0.088, 0.040, 0.014), vec3(0.012, 0.007, 0.004), smoothstep(0.0, 0.78, vig));
  vec3 bg = mix(bgMid, bgDusk, uDusk);

  float rawDepth = texture2D(tDepth, vUv).r;
  vec3 col = texture2D(tColor, vUv).rgb;
  if (!(col.r >= 0.0)) col = vec3(0.0);

  if (rawDepth >= 0.9998 && luma(col) < 0.005) {
    gl_FragColor = vec4(bg, 1.0);
    return;
  }

  // Video 2 screen-space raymarched depth self-shadowing (`def shadow(shown, depth)`)
  float viewZ = linearizeDepth(rawDepth);
  vec2 lightDir2D = normalize(mix(vec2(-0.46, 0.78), vec2(0.82, 0.50), uDusk));
  vec2 stepUv = lightDir2D * (0.0042);

  float shadowAcc = 0.0;
  for (int i = 1; i <= 14; i++) {
    if (float(i) > uShadowSteps) break;
    vec2 sUv = vUv + stepUv * float(i);
    if (sUv.x < 0.0 || sUv.x > 1.0 || sUv.y < 0.0 || sUv.y > 1.0) break;
    float sDepth = texture2D(tDepth, sUv).r;
    if (sDepth < 0.9998) {
      float sZ = linearizeDepth(sDepth);
      float diff = viewZ - sZ; // positive if sample is closer to camera (blocking light)
      float block = smoothstep(0.035, 0.24, diff) * (1.0 - float(i) / 16.0);
      shadowAcc = max(shadowAcc, block);
    }
  }

  float shadowFactor = 1.0 - shadowAcc * 0.60;
  // Balanced radial pool lighting (rich dusk warmth without white glare)
  float pool = 0.54 + 0.46 * exp(-vig * vig * 2.0);
  vec3 lit = col * shadowFactor * mix(pool, pool * 1.04, uDusk);

  if (uAltMode < 0.5) {
    // 1:1 Crisp Self-Shadowed Micro-Pixel Bouquet
    gl_FragColor = vec4(lit, 1.0);
  } else {
    // Optional fine ASCII etching mode for bouquets
    vec2 cellSize = vec2(7.0, 10.5) * max(1.0, uResolution.x / 1280.0);
    vec2 cellCount = max(vec2(1.0), floor(uResolution / cellSize));
    vec2 cellCoord = floor(vUv * cellCount);
    vec2 cellUv = (cellCoord + 0.5) / cellCount;
    vec2 localUv = fract(vUv * cellCount);

    vec3 cCell = texture2D(tColor, cellUv).rgb;
    if (!(cCell.r >= 0.0)) cCell = vec3(0.0);
    float L = clamp(luma(cCell), 0.0, 1.0);
    float tone = clamp(pow(max(L, 0.0001), 0.65) * 1.15, 0.0, 1.0);
    float glyphIdx = floor(mix(1.0, 10.99, tone));
    float mask = smoothstep(0.16, 0.72, sampleGlyph(glyphIdx, localUv));
    vec3 ascii = lit * mask * 1.25 + lit * 0.14;
    gl_FragColor = vec4(bg + ascii, 1.0);
  }
}
