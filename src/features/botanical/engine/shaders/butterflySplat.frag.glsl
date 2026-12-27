varying vec3 vColor;

void main() {
  // Convert sRGB vertex color to linear for rich electric sapphire-cyan Morpho blue
  vec3 col = pow(max(vColor, vec3(0.0001)), vec3(1.85)) * 1.18;
  gl_FragColor = vec4(col, 1.0);
}
