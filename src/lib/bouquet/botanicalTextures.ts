import * as THREE from 'three';

export interface BotanicalTextures {
  petalMaps: Map<string, THREE.CanvasTexture>;
  paperMap: THREE.CanvasTexture;
  ribbonMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates a realistic, silky tulip petal diffuse texture with:
 * - Deep velvety dark base throat
 * - Fine longitudinal botanical veining
 * - Soft luminous sunlit upper rim & subtle organic mottling
 */
function createTulipPetalTexture(
  baseHex: string,
  midHex: string,
  rimHex: string,
  seed: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Vertical botanical gradient: dark velvet throat -> rich mid hue -> luminous sunlit rim
  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, baseHex);
  grad.addColorStop(0.18, baseHex);
  grad.addColorStop(0.45, midHex);
  grad.addColorStop(0.84, midHex);
  grad.addColorStop(1.0, rimHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Radial soft highlight along the outer edges (translucency effect)
  const edgeGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.58,
    size * 0.08,
    size * 0.5,
    size * 0.45,
    size * 0.68,
  );
  edgeGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.16)');
  edgeGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.0)');
  edgeGrad.addColorStop(1.0, 'rgba(255, 248, 236, 0.24)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, size, size);

  // Fine silky longitudinal tulip veins radiating from base to pointed tip
  let s = seed * 1013 + 17;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 42; i++) {
    const t = i / 41; // 0..1 across width
    const xBottom = size * (0.38 + t * 0.24);
    const xMid = size * (0.04 + t * 0.92);
    const xTop = size * (0.42 + t * 0.16);
    const isBright = i % 2 === 0;

    ctx.beginPath();
    ctx.moveTo(xBottom, size);
    ctx.quadraticCurveTo(xMid, size * 0.48, xTop, 0);
    ctx.strokeStyle = isBright
      ? `rgba(255, 250, 240, ${0.06 + rand() * 0.07})`
      : `rgba(20, 8, 12, ${0.06 + rand() * 0.08})`;
    ctx.lineWidth = 1.1 + rand() * 1.3;
    ctx.stroke();
  }

  // Subtle central midrib crease
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size);
  ctx.lineTo(size * 0.5, size * 0.05);
  ctx.strokeStyle = 'rgba(255, 248, 236, 0.16)';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a frosted matte gray-sage vellum florist paper texture with
 * soft crinkled creases and crisp luminous paper edges.
 */
function createFloristPaperTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Matte cool sage-gray paper base (matches reference photo wrap)
  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#444b48');
  grad.addColorStop(0.38, '#66706d');
  grad.addColorStop(0.78, '#8a9693');
  grad.addColorStop(0.95, '#aeb9b6');
  grad.addColorStop(1.0, '#d6dfdc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Diagonal florist paper crinkles & soft translucent fold lines
  let s = 9187;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 28; i++) {
    const x1 = rand() * size;
    const y1 = rand() * size;
    const x2 = x1 + (rand() - 0.5) * size * 0.9;
    const y2 = y1 + (rand() - 0.5) * size * 0.9;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle =
      i % 2 === 0
        ? `rgba(235, 244, 240, ${0.06 + rand() * 0.08})`
        : `rgba(24, 30, 28, ${0.07 + rand() * 0.09})`;
    ctx.lineWidth = 2 + rand() * 5;
    ctx.stroke();
  }

  // Crisp luminous border along the top & side edges of each paper sheet
  ctx.strokeStyle = 'rgba(236, 244, 242, 0.42)';
  ctx.lineWidth = 6;
  ctx.strokeRect(2, 2, size - 4, size - 4);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a dusty-rose woven satin/grosgrain ribbon texture with subtle
 * sheen highlights and stitched edges.
 */
function createRibbonTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Across-width dusty-rose satin sheen
  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0.0, '#7c3f46');
  grad.addColorStop(0.14, '#b86870');
  grad.addColorStop(0.42, '#db9198');
  grad.addColorStop(0.58, '#e8a8ae');
  grad.addColorStop(0.86, '#ad5e67');
  grad.addColorStop(1.0, '#6e353c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Fine horizontal grosgrain ribs
  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255, 232, 236, 0.07)' : 'rgba(52, 18, 24, 0.08)';
    ctx.fillRect(0, y, size, 1.5);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

export function createBotanicalTextures(
  paletteSpecs: Array<{ key: string; baseColor: string; color: string; rimColor: string }>,
): BotanicalTextures {
  const petalMaps = new Map<string, THREE.CanvasTexture>();
  paletteSpecs.forEach((spec, idx) => {
    if (!petalMaps.has(spec.key)) {
      petalMaps.set(
        spec.key,
        createTulipPetalTexture(spec.baseColor, spec.color, spec.rimColor, idx + 1),
      );
    }
  });

  const paperMap = createFloristPaperTexture();
  const ribbonMap = createRibbonTexture();

  return {
    petalMaps,
    paperMap,
    ribbonMap,
    dispose: () => {
      for (const tex of petalMaps.values()) {
        tex.dispose();
      }
      paperMap.dispose();
      ribbonMap.dispose();
    },
  };
}
