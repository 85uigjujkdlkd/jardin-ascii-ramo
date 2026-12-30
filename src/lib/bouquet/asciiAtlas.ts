import * as THREE from 'three';

/**
 * 16-level ASCII character ramp ordered strictly by ink coverage (dark -> bright).
 * Crafted for high-detail micro-cell ASCII rendering where glyphs stay crisp even at 4px.
 */
export const ASCII_RAMP = ' .,:;i1tfLCG08#@';

export interface AsciiAtlas {
  texture: THREE.CanvasTexture;
  charCount: number;
  ramp: string;
}

/**
 * Generates a single-row sprite sheet (atlas) of crisp bold monospace ASCII glyphs
 * rendered onto an offscreen 2D canvas and uploaded as a GPU texture.
 */
export function createAsciiAtlasTexture(ramp: string = ASCII_RAMP): AsciiAtlas {
  const cellPx = 64;
  const charCount = ramp.length;

  const canvas = document.createElement('canvas');
  canvas.width = cellPx * charCount;
  canvas.height = cellPx;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D context for ASCII atlas.');
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font =
    '800 54px "JetBrains Mono", "Fira Code", "SFMono-Regular", ui-monospace, Menlo, Monaco, Consolas, monospace';

  for (let i = 0; i < charCount; i++) {
    const ch = ramp[i];
    if (ch === ' ') continue;
    const x = i * cellPx + cellPx * 0.5;
    const y = cellPx * 0.53;
    ctx.fillText(ch, x, y);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;

  return {
    texture,
    charCount,
    ramp,
  };
}
