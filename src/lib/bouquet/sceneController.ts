import * as THREE from 'three';
import { createAsciiAtlasTexture } from './asciiAtlas';
import { createAsciiShaderMaterial } from './asciiShader';
import { createBouquet } from './createBouquet';
import { createFallingPetalsSystem } from './fallingPetals';

export interface BouquetTelemetry {
  angleDeg: number;
  progress: number;
  elapsedSec: number;
  tulipCount: number;
  petalCount: number;
  fallingCount: number;
  letterCount: number;
  reducedMotion: boolean;
}

export interface BouquetControllerOptions {
  trackEl: HTMLElement;
  stageEl: HTMLElement;
  canvas: HTMLCanvasElement;
  onReady?: () => void;
  onTelemetry?: (data: BouquetTelemetry) => void;
  onError?: (reason: string) => void;
}

export interface BouquetControllerHandle {
  destroy: () => void;
}

/**
 * Mounts and manages the complete Three.js + GLSL ASCII bouquet experience:
 * - Scroll-linked smooth lerp Y-axis rotation (0deg -> 360deg)
 * - Continuous scroll-independent falling ASCII petals
 * - Mobile viewport-height jitter resistance (iOS Safari / Android Chrome)
 * - IntersectionObserver + Page Visibility RAF pausing
 * - prefers-reduced-motion reactivity
 * - Full GPU & DOM listener cleanup for Astro ClientRouter transitions
 */
export function mountAsciiBouquet(
  options: BouquetControllerOptions,
): BouquetControllerHandle {
  const { trackEl, stageEl, canvas, onReady, onTelemetry, onError } = options;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
  } catch (err) {
    onError?.(err instanceof Error ? err.message : 'WebGL no disponible.');
    return { destroy: () => {} };
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  // Main 3D scene
  const scene = new THREE.Scene();
  scene.background = null;

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 45);
  camera.position.set(0, 0.15, 10.2);
  camera.lookAt(0, 0.02, 0);

  // Sculptural 3-point lighting tuned for rich ASCII luminance separation
  const ambientLight = new THREE.HemisphereLight('#fff6f0', '#2b364a', 1.15);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight('#fff4e6', 2.8);
  keyLight.position.set(4.5, 6.8, 6.2);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight('#ffd6e4', 1.35);
  fillLight.position.set(-5.2, 2.4, 4.4);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight('#cae4ff', 1.65);
  rimLight.position.set(-1.5, 4.8, -6.2);
  scene.add(rimLight);

  // Procedural 15-tulip 3D bouquet
  const bouquet = createBouquet();
  const bouquetPivot = new THREE.Group();
  bouquetPivot.add(bouquet.group);
  scene.add(bouquetPivot);

  // Independent falling petals (InstancedMesh)
  const fallingPetals = createFallingPetalsSystem(48);
  scene.add(fallingPetals.mesh);

  // Offscreen render target + fullscreen GPU ASCII post-processing pass
  const renderTarget = new THREE.WebGLRenderTarget(1, 1, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
    depthBuffer: true,
    stencilBuffer: false,
  });

  const asciiAtlas = createAsciiAtlasTexture();
  const resolutionVec = new THREE.Vector2(1, 1);
  const cellSizeVec = new THREE.Vector2(8, 10);
  const asciiMaterial = createAsciiShaderMaterial(
    asciiAtlas.texture,
    asciiAtlas.charCount,
    resolutionVec,
    cellSizeVec,
  );
  asciiMaterial.uniforms.tScene.value = renderTarget.texture;

  const postScene = new THREE.Scene();
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quadMesh = new THREE.Mesh(quadGeo, asciiMaterial);
  postScene.add(quadMesh);

  // State variables
  let destroyed = false;
  let isVisible = true;
  let isPageVisible = document.visibilityState !== 'hidden';
  let rafId: number | null = null;
  let lastFrameTime = performance.now();
  let elapsedTime = 0;
  let lastTelemetryTime = 0;
  let currentLetterCount = 0;

  let targetProgress = 0;
  let smoothProgress = 0;
  let currentRotationY = 0;
  let targetRotationY = 0;

  // Track stable viewport metrics to ignore mobile browser chrome height jitter
  let stableWidth = 0;
  let stableHeight = 0;
  let cachedScrollableDistance = 1;

  // Accessibility: prefers-reduced-motion
  const motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionMedia.matches;
  asciiMaterial.uniforms.uReducedMotion.value = reducedMotion ? 1.0 : 0.0;

  const handleMotionChange = (event: MediaQueryListEvent) => {
    reducedMotion = event.matches;
    asciiMaterial.uniforms.uReducedMotion.value = reducedMotion ? 1.0 : 0.0;
  };
  motionMedia.addEventListener('change', handleMotionChange);

  // Compute responsive bouquet fit, camera distance, and ASCII cell dimensions
  const applyLayoutMetrics = (force: boolean = false) => {
    if (destroyed) return;

    const width = Math.max(stageEl.clientWidth, 1);
    const height = Math.max(stageEl.clientHeight, 1);

    // On coarse-pointer mobile browsers, ignore small vertical-only URL bar height shifts
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    const widthDelta = Math.abs(width - stableWidth);
    const heightDelta = Math.abs(height - stableHeight);
    if (!force && isCoarsePointer && widthDelta < 4 && heightDelta < 140) {
      return;
    }

    stableWidth = width;
    stableHeight = height;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);

    const physW = Math.max(1, Math.floor(width * dpr));
    const physH = Math.max(1, Math.floor(height * dpr));
    renderTarget.setSize(physW, physH);

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    // Adapt bouquet scale and camera distance so desktop and vertical mobile never clip
    const aspect = width / height;
    if (aspect < 0.72) {
      const t = THREE.MathUtils.clamp((aspect - 0.42) / 0.3, 0, 1);
      camera.position.z = THREE.MathUtils.lerp(13.4, 11.4, t);
      bouquetPivot.scale.setScalar(THREE.MathUtils.lerp(0.84, 0.92, t));
    } else if (aspect < 1.05) {
      camera.position.z = 11.0;
      bouquetPivot.scale.setScalar(0.94);
    } else {
      camera.position.z = 10.2;
      bouquetPivot.scale.setScalar(0.96);
    }

    // Responsive ASCII glyph cell size in CSS pixels
    const cssCellW = width < 480 ? 5.2 : width < 900 ? 6.0 : 6.6;
    const cssCellH = cssCellW * 1.24;

    const physCellW = Math.max(4, Math.round(cssCellW * dpr));
    const physCellH = Math.max(5, Math.round(cssCellH * dpr));

    asciiMaterial.uniforms.uResolution.value.set(physW, physH);
    asciiMaterial.uniforms.uCellSize.value.set(physCellW, physCellH);

    const cols = Math.floor(physW / physCellW);
    const rows = Math.floor(physH / physCellH);
    currentLetterCount = cols * rows;

    // Cache scrollable span using stable sticky height to prevent rotation jumps
    cachedScrollableDistance = Math.max(trackEl.offsetHeight - stableHeight, 1);
    updateScrollTarget();
  };

  const updateScrollTarget = () => {
    const rect = trackEl.getBoundingClientRect();
    const rawProgress = -rect.top / cachedScrollableDistance;
    targetProgress = THREE.MathUtils.clamp(rawProgress, 0, 1);
    targetRotationY = targetProgress * Math.PI * 2;
  };

  const handleScroll = () => {
    updateScrollTarget();
  };

  const handleResize = () => {
    applyLayoutMetrics(false);
  };

  const handleOrientationChange = () => {
    window.setTimeout(() => applyLayoutMetrics(true), 120);
  };

  const renderFrame = (dt: number) => {
    elapsedTime += dt;

    // Frame-rate independent smooth lerp for scroll-driven Y rotation
    const lerpRate = reducedMotion ? 14.0 : 7.2;
    const lerpFactor = 1 - Math.exp(-lerpRate * dt);
    currentRotationY += (targetRotationY - currentRotationY) * lerpFactor;
    smoothProgress += (targetProgress - smoothProgress) * lerpFactor;

    bouquetPivot.rotation.y = currentRotationY;

    // Gentle organic floating tilt (disabled under prefers-reduced-motion)
    if (reducedMotion) {
      bouquetPivot.rotation.x = 0.08;
      bouquetPivot.rotation.z = 0;
      bouquetPivot.position.y = 0;
    } else {
      bouquetPivot.rotation.x = 0.1 + Math.sin(elapsedTime * 0.75) * 0.03;
      bouquetPivot.rotation.z = Math.cos(elapsedTime * 0.55) * 0.028;
      bouquetPivot.position.y = Math.sin(elapsedTime * 1.05) * 0.055;
    }

    // Falling petals evolve continuously from dt alone (never linked to scroll)
    fallingPetals.update(dt, elapsedTime, reducedMotion);

    asciiMaterial.uniforms.uTime.value = elapsedTime;
    asciiMaterial.uniforms.uScrollProgress.value = smoothProgress;

    // Pass 1: render 3D bouquet & petals to offscreen RGBA render target
    renderer.setRenderTarget(renderTarget);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);

    // Pass 2: render GPU colored ASCII post-process to screen
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCamera);
  };

  const loop = (now: number) => {
    if (destroyed || !isVisible || !isPageVisible) {
      rafId = null;
      return;
    }

    const dt = Math.min(Math.max((now - lastFrameTime) / 1000, 0.001), 0.05);
    lastFrameTime = now;

    renderFrame(dt);

    // Throttled telemetry updates (~15Hz) to avoid unnecessary DOM churn
    if (onTelemetry && now - lastTelemetryTime >= 66) {
      lastTelemetryTime = now;
      const normalizedDeg = (((currentRotationY * 180) / Math.PI) % 360 + 360) % 360;
      onTelemetry({
        angleDeg: targetProgress >= 0.995 && Math.abs(targetRotationY - currentRotationY) < 0.03 ? 360 : Math.round(normalizedDeg),
        progress: smoothProgress,
        elapsedSec: elapsedTime,
        tulipCount: bouquet.metrics.tulipCount,
        petalCount: bouquet.metrics.tulipPetalCount,
        fallingCount: fallingPetals.getVisibleCount(),
        letterCount: currentLetterCount,
        reducedMotion,
      });
    }

    rafId = window.requestAnimationFrame(loop);
  };

  const startLoop = () => {
    if (destroyed || rafId !== null || !isVisible || !isPageVisible) return;
    lastFrameTime = performance.now();
    rafId = window.requestAnimationFrame(loop);
  };

  const stopLoop = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  // Pause animation loop completely when section scrolls offscreen
  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      isVisible = Boolean(entry?.isIntersecting);
      if (isVisible) {
        updateScrollTarget();
        startLoop();
      } else {
        stopLoop();
      }
    },
    { rootMargin: '120px 0px' },
  );
  intersectionObserver.observe(trackEl);

  const resizeObserver = new ResizeObserver(() => {
    applyLayoutMetrics(false);
  });
  resizeObserver.observe(stageEl);

  const handleVisibilityChange = () => {
    isPageVisible = document.visibilityState !== 'hidden';
    if (isPageVisible && isVisible) {
      startLoop();
    } else {
      stopLoop();
    }
  };

  window.addEventListener('scroll', handleScroll, { passive: true });
  window.addEventListener('resize', handleResize, { passive: true });
  window.addEventListener('orientationchange', handleOrientationChange);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  // Initial layout, immediate snap to current scroll position, and first frame render
  applyLayoutMetrics(true);
  currentRotationY = targetRotationY;
  smoothProgress = targetProgress;
  renderFrame(0.016);

  // Notify caller so progressive fade-in transition runs once first frame is painted
  window.requestAnimationFrame(() => {
    if (!destroyed) {
      onReady?.();
      startLoop();
    }
  });

  return {
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      stopLoop();

      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientationChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionMedia.removeEventListener('change', handleMotionChange);

      bouquet.dispose();
      fallingPetals.dispose();
      asciiAtlas.texture.dispose();
      asciiMaterial.dispose();
      quadGeo.dispose();
      renderTarget.dispose();
      renderer.dispose();
    },
  };
}
