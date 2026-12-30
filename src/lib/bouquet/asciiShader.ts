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

  // ACES-like soft filmic tone curve followed by linear -> sRGB conversion
  vec3 linearToDisplaySrgb(vec3 linearColor) {
    vec3 x = max(linearColor * 1.45, 0.0);
    vec3 mapped = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
    return pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));
  }

  // Subtle pastel rainbow halo behind the bouquet, rendered through the ASCII grid
  vec3 computeAmbientArc(vec2 cellUv) {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 centered = (cellUv - vec2(0.5, 0.46)) * vec2(aspect, 1.0);
    float dist = length(centered);

    float radius = mix(0.32, 0.37, clamp(aspect - 0.55, 0.0, 1.0));
    float bandWidth = 0.056;
    float radialDelta = (dist - radius) / bandWidth;
    float ringMask = exp(-radialDelta * radialDelta * 2.4);

    // Upper horseshoe arc fading softly near the sides
    float upperFade = smoothstep(-0.08, 0.16, centered.y + 0.03);

    float t = clamp((dist - (radius - bandWidth)) / (bandWidth * 2.0), 0.0, 1.0);
    vec3 spectrum = vec3(
      0.56 + 0.44 * cos(6.28318 * (t * 0.78 + 0.02)),
      0.56 + 0.44 * cos(6.28318 * (t * 0.78 + 0.35)),
      0.56 + 0.44 * cos(6.28318 * (t * 0.78 + 0.68))
    );

    float presence = 0.32 + 0.12 * sin(uScrollProgress * 3.14159);
    return spectrum * ringMask * upperFade * presence;
  }

  void main() {
    vec2 fragCoord = vUv * uResolution;
    vec2 cellIndex = floor(fragCoord / uCellSize);
    vec2 localUv = fract(fragCoord / uCellSize);

    // Center UV of the current ASCII cell in screen space
    vec2 cellCenterUv = (cellIndex + 0.5) * uCellSize / uResolution;
    vec2 subStep = (uCellSize * 0.24) / uResolution;

    // 4-tap supersampling inside each cell for stable anti-aliased rotation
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

    float sceneAlpha = mix(avgSample.a, maxAlpha, 0.45);
    // Un-premultiply/preserve clean color and convert linear WebGLRenderTarget -> sRGB
    vec3 linearSceneRgb = mix(avgSample.rgb, peakRgb, 0.35);
    vec3 sceneSrgb = linearToDisplaySrgb(linearSceneRgb);

    // Subtle ambient pastel rainbow arc behind the bouquet
    vec3 arcSrgb = computeAmbientArc(cellCenterUv) * (1.0 - smoothstep(0.08, 0.45, sceneAlpha));

    vec3 combinedRgb = clamp(sceneSrgb + arcSrgb, 0.0, 1.0);
    float luma = dot(combinedRgb, vec3(0.2126, 0.7152, 0.0722));

    // Pure dark obsidian background where neither bouquet nor arc is present
    if (luma < 0.035 && sceneAlpha < 0.06) {
      gl_FragColor = vec4(uBgColor, 1.0);
      return;
    }

    // Map perceptual sRGB luminance across the full 12-character ASCII density ramp
    float shapedLuma = pow(clamp(luma * 1.08, 0.0, 1.0), 0.92);
    float rawIndex = floor(shapedLuma * (uCharCount - 1.0) + 0.5);
    float minIndex = sceneAlpha > 0.10 ? 2.0 : 1.0;
    float charIndex = clamp(max(rawIndex, minIndex), 0.0, uCharCount - 1.0);

    vec2 atlasUv = vec2(
      (charIndex + clamp(localUv.x, 0.02, 0.98)) / uCharCount,
      clamp(localUv.y, 0.02, 0.98)
    );
    float glyphMask = texture2D(tAscii, atlasUv).r;

    // Vibrant floral color preservation (pinks, golds, purples, greens, frosted silver)
    vec3 vibrantColor = clamp(boostSaturation(combinedRgb, 1.24) * 1.12, 0.0, 1.0);

    // Subtle tinted cell floor + crisp luminous glyph (matches rich pixel-ASCII look)
    float cellFloor = sceneAlpha > 0.15 ? 0.24 : 0.08;
    vec3 cellBase = mix(uBgColor, vibrantColor * cellFloor, clamp(sceneAlpha + 0.35, 0.0, 1.0));
    vec3 asciiPixel = mix(cellBase, vibrantColor * 1.26, clamp(glyphMask, 0.0, 1.0));

    // Crisp '+' specular star glints on brightest petal highlights
    float cellSeed = hash21(cellIndex);
    float twinklePhase = uReducedMotion > 0.5
      ? 0.78
      : 0.5 + 0.5 * sin(uTime * 2.2 + cellSeed * 28.0);
    if (sceneAlpha > 0.55 && luma > 0.68 && cellSeed > 0.972 && twinklePhase > 0.62) {
      vec2 p = abs(localUv - 0.5);
      float crossH = smoothstep(0.11, 0.02, p.y) * smoothstep(0.49, 0.12, p.x);
      float crossV = smoothstep(0.11, 0.02, p.x) * smoothstep(0.49, 0.12, p.y);
      float sparkle = max(crossH, crossV) * smoothstep(0.62, 1.0, twinklePhase);
      asciiPixel = mix(asciiPixel, vec3(1.0, 0.98, 1.0), sparkle * 0.92);
    }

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
    uBgColor: { value: new THREE.Color('#050507') },
  };

  return new THREE.ShaderMaterial({
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    depthTest: false,
    depthWrite: false,
  });
}
