import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D tScene;
  uniform sampler2D tAscii;
  uniform float uCharCount;
  uniform vec2 uResolution;
  uniform vec2 uCellSize;
  uniform float uTime;
  uniform float uScrollProgress;
  uniform float uReducedMotion;
  uniform vec3 uBgColor;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  vec3 boostSaturation(vec3 color, float amount) {
    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    return mix(vec3(luma), color, amount);
  }

  // Filmic tone curve + linear -> sRGB conversion preserving rich floral midtones & highlights
  vec3 linearToDisplaySrgb(vec3 linearColor) {
    vec3 x = max(linearColor * 1.28, 0.0);
    vec3 mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
    return pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));
  }

  // Crisp spectral rainbow arch behind the bouquet, quantized through the ASCII grid
  vec3 computeRainbowArch(vec2 cellUv) {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 centered = (cellUv - vec2(0.5, 0.45)) * vec2(aspect, 1.0);
    float dist = length(centered);

    float radius = mix(0.38, 0.435, clamp(aspect - 0.55, 0.0, 1.0));
    float halfBand = 0.054;
    float t = (dist - (radius - halfBand)) / (halfBand * 2.0);
    if (t < 0.0 || t > 1.0) return vec3(0.0);

    // Smooth bell envelope across band thickness
    float radialMask = sin(t * 3.14159265);
    radialMask = pow(radialMask, 1.25);

    // Upper horseshoe arch fading gracefully below the midline
    float archMask = smoothstep(-0.10, 0.14, centered.y + 0.04);

    // Authentic rainbow gradient: outer warm red/orange/yellow -> middle green/cyan -> inner blue/violet
    vec3 cViolet = vec3(0.35, 0.25, 0.75);
    vec3 cBlue   = vec3(0.18, 0.52, 0.92);
    vec3 cGreen  = vec3(0.28, 0.78, 0.44);
    vec3 cYellow = vec3(0.96, 0.84, 0.24);
    vec3 cRed    = vec3(0.92, 0.36, 0.28);

    vec3 spectrum = mix(cViolet, cBlue, smoothstep(0.0, 0.26, t));
    spectrum = mix(spectrum, cGreen, smoothstep(0.26, 0.52, t));
    spectrum = mix(spectrum, cYellow, smoothstep(0.52, 0.76, t));
    spectrum = mix(spectrum, cRed, smoothstep(0.76, 1.0, t));

    float strength = 0.78 + 0.08 * sin(uScrollProgress * 6.28318);
    return spectrum * radialMask * archMask * strength;
  }

  // Crisp 4-point star sparkle rendered over high-luminance floral highlights
  float computeStarGlint(vec2 cellIndex, vec2 localUv, vec2 fragCoord) {
    // 4 delicate star anchors drifting softly over the upper-crown tulips
    vec2 aspectScale = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 uv = fragCoord / uResolution;
    float glint = 0.0;

    vec2 stars[4];
    stars[0] = vec2(0.455, 0.675);
    stars[1] = vec2(0.515, 0.655);
    stars[2] = vec2(0.565, 0.640);
    stars[3] = vec2(0.545, 0.505);

    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float pulse = uReducedMotion > 0.5
        ? 0.82
        : 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * (1.8 + fi * 0.43) + fi * 1.9), 2.0);
      vec2 d = (uv - stars[i]) * aspectScale;
      float horiz = exp(-abs(d.y) * 420.0) * exp(-abs(d.x) * 42.0);
      float vert  = exp(-abs(d.x) * 420.0) * exp(-abs(d.y) * 42.0);
      float core  = exp(-length(d) * 140.0);
      glint = max(glint, (horiz + vert + core * 0.9) * pulse);
    }
    return clamp(glint, 0.0, 1.0);
  }

  void main() {
    vec2 fragCoord = vUv * uResolution;
    vec2 cellIndex = floor(fragCoord / uCellSize);
    vec2 localUv = fract(fragCoord / uCellSize);

    vec2 cellCenterUv = (cellIndex + 0.5) * uCellSize / uResolution;
    vec2 subStep = (uCellSize * 0.22) / uResolution;

    // 4-tap supersampling inside each micro-cell
    vec4 s0 = texture2D(tScene, clamp(cellCenterUv + vec2(-subStep.x, -subStep.y), 0.0, 1.0));
    vec4 s1 = texture2D(tScene, clamp(cellCenterUv + vec2( subStep.x, -subStep.y), 0.0, 1.0));
    vec4 s2 = texture2D(tScene, clamp(cellCenterUv + vec2(-subStep.x,  subStep.y), 0.0, 1.0));
    vec4 s3 = texture2D(tScene, clamp(cellCenterUv + vec2( subStep.x,  subStep.y), 0.0, 1.0));

    vec4 avgSample = (s0 + s1 + s2 + s3) * 0.25;
    float maxAlpha = max(max(s0.a, s1.a), max(s2.a, s3.a));

    vec3 peakRgb = s0.rgb;
    float bestL = dot(s0.rgb, vec3(0.299, 0.587, 0.114));
    float l1 = dot(s1.rgb, vec3(0.299, 0.587, 0.114));
    if (l1 > bestL) { bestL = l1; peakRgb = s1.rgb; }
    float l2 = dot(s2.rgb, vec3(0.299, 0.587, 0.114));
    if (l2 > bestL) { bestL = l2; peakRgb = s2.rgb; }
    float l3 = dot(s3.rgb, vec3(0.299, 0.587, 0.114));
    if (l3 > bestL) { peakRgb = s3.rgb; }

    float sceneAlpha = mix(avgSample.a, maxAlpha, 0.42);
    vec3 linearSceneRgb = mix(avgSample.rgb, peakRgb, 0.28);
    vec3 sceneSrgb = linearToDisplaySrgb(linearSceneRgb);

    // Rainbow arch behind the bouquet
    vec3 archSrgb = computeRainbowArch(cellCenterUv) * (1.0 - smoothstep(0.08, 0.42, sceneAlpha));

    vec3 combinedRgb = clamp(sceneSrgb + archSrgb, 0.0, 1.0);
    float luma = dot(combinedRgb, vec3(0.2126, 0.7152, 0.0722));

    // Pure black background
    if (luma < 0.025 && sceneAlpha < 0.05) {
      gl_FragColor = vec4(uBgColor, 1.0);
      return;
    }

    // Map perceptual luminance across the 16-character ASCII density ramp
    float shapedLuma = pow(clamp(luma * 1.06, 0.0, 1.0), 0.92);
    float rawIndex = floor(shapedLuma * (uCharCount - 1.0) + 0.5);
    float minIndex = sceneAlpha > 0.14 ? 2.0 : 1.0;
    float charIndex = clamp(max(rawIndex, minIndex), 0.0, uCharCount - 1.0);

    vec2 atlasUv = vec2(
      (charIndex + clamp(localUv.x, 0.02, 0.98)) / uCharCount,
      clamp(localUv.y, 0.02, 0.98)
    );
    float glyphMask = texture2D(tAscii, atlasUv).r;

    // Rich, saturated painterly color per cell
    vec3 richColor = clamp(boostSaturation(combinedRgb, 1.24) * 1.08, 0.0, 1.0);

    // High-detail pixel-ASCII blend:
    // On the bouquet, each cell carries solid shaded surface color + crisp luminous glyph texture.
    // On the rainbow arch, glyphs stipple delicately over pure black.
    float isBouquet = smoothstep(0.08, 0.45, sceneAlpha);
    vec3 archPixel = mix(uBgColor, richColor * (0.28 + glyphMask * 1.15), clamp(glyphMask * 0.92 + 0.2, 0.0, 1.0));
    vec3 bouquetPixel = mix(richColor * 0.62, min(richColor * 1.24 + vec3(0.04), vec3(1.0)), glyphMask);
    vec3 asciiPixel = mix(archPixel, bouquetPixel, isBouquet);

    // Add subtle 4-point star sparkles only where the bouquet surface is bright
    float starGlint = computeStarGlint(cellIndex, localUv, fragCoord) * smoothstep(0.25, 0.7, sceneAlpha);
    asciiPixel = mix(asciiPixel, vec3(1.0, 0.99, 0.98), starGlint * 0.92);

    gl_FragColor = vec4(clamp(asciiPixel, 0.0, 1.0), 1.0);
  }
`;

export interface AsciiMaterialUniforms {
  tScene: { value: THREE.Texture | null };
  tAscii: { value: THREE.Texture };
  uCharCount: { value: number };
  uResolution: { value: THREE.Vector2 };
  uCellSize: { value: THREE.Vector2 };
  uTime: { value: number };
  uScrollProgress: { value: number };
  uReducedMotion: { value: number };
  uBgColor: { value: THREE.Color };
}

export function createAsciiShaderMaterial(
  asciiTexture: THREE.Texture,
  charCount: number,
  resolution: THREE.Vector2,
  cellSize: THREE.Vector2,
): THREE.ShaderMaterial {
  const uniforms: AsciiMaterialUniforms = {
    tScene: { value: null },
    tAscii: { value: asciiTexture },
    uCharCount: { value: charCount },
    uResolution: { value: resolution.clone() },
    uCellSize: { value: cellSize.clone() },
    uTime: { value: 0 },
    uScrollProgress: { value: 0 },
    uReducedMotion: { value: 0 },
    uBgColor: { value: new THREE.Color('#000000') },
  };

  return new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    depthTest: false,
    depthWrite: false,
  });
}
