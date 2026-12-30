import * as THREE from 'three';
import { createBotanicalTextures } from './botanicalTextures';

export interface BouquetMetrics {
  tulipCount: number;
  tulipPetalCount: number;
}

export interface BouquetRig {
  group: THREE.Group;
  metrics: BouquetMetrics;
  dispose: () => void;
}

interface TulipPalette {
  key: string;
  baseColor: string;
  color: string;
  rimColor: string;
}

const PALETTES: Record<string, TulipPalette> = {
  rose: {
    key: 'rose',
    baseColor: '#3a121b',
    color: '#c9626f',
    rimColor: '#f6a8b2',
  },
  gold: {
    key: 'gold',
    baseColor: '#362306',
    color: '#d8a626',
    rimColor: '#ffe678',
  },
  lavender: {
    key: 'lavender',
    baseColor: '#2a1636',
    color: '#8f67a3',
    rimColor: '#d9b8eb',
  },
  orange: {
    key: 'orange',
    baseColor: '#3d1508',
    color: '#d45e2d',
    rimColor: '#ffa16e',
  },
  cream: {
    key: 'cream',
    baseColor: '#3f3622',
    color: '#dcd2b4',
    rimColor: '#fffbf0',
  },
};

interface TulipSpec {
  pos: [number, number, number];
  /** Target world direction the open tulip cup faces */
  lookAtOffset: [number, number, number];
  palette: keyof typeof PALETTES;
  scale: number;
  openness: number;
}

/**
 * Exact 15-tulip choreography modeled directly on the reference photo:
 * - Front/side tiers match the exact color placement and open-cup angles of the photo.
 * - Rear tulips complete the full 360-degree dome for smooth scroll rotation.
 */
const TULIP_SPECS: TulipSpec[] = [
  // Top crown row (3 tulips)
  { pos: [-0.66, 1.48, -0.05], lookAtOffset: [-0.35, 1.0, 0.25], palette: 'cream', scale: 0.90, openness: 0.14 },
  { pos: [-0.06, 1.62, -0.14], lookAtOffset: [-0.02, 1.0, 0.35], palette: 'rose', scale: 0.98, openness: 0.16 },
  { pos: [0.56, 1.48, 0.04], lookAtOffset: [0.22, 0.95, 0.42], palette: 'gold', scale: 1.02, openness: 0.18 },

  // Upper-middle row (4 front-facing + 2 rear-flank)
  { pos: [-0.94, 1.12, 0.18], lookAtOffset: [-0.62, 0.72, 0.55], palette: 'gold', scale: 0.98, openness: 0.18 },
  { pos: [-0.46, 1.04, 0.56], lookAtOffset: [-0.32, 0.55, 0.85], palette: 'lavender', scale: 1.04, openness: 0.22 },
  { pos: [0.16, 1.02, 0.66], lookAtOffset: [0.10, 0.48, 0.95], palette: 'cream', scale: 1.08, openness: 0.24 },
  { pos: [0.98, 1.04, 0.12], lookAtOffset: [0.65, 0.62, 0.58], palette: 'lavender', scale: 1.0, openness: 0.20 },

  // Lower-middle showcase row (4 lush open-cupped tulips)
  { pos: [-1.02, 0.46, 0.58], lookAtOffset: [-0.72, 0.22, 0.92], palette: 'orange', scale: 1.06, openness: 0.26 },
  { pos: [-0.34, 0.48, 0.96], lookAtOffset: [-0.20, 0.24, 1.10], palette: 'rose', scale: 1.10, openness: 0.28 },
  { pos: [0.64, 0.66, 0.72], lookAtOffset: [0.42, 0.34, 0.98], palette: 'orange', scale: 1.06, openness: 0.26 },
  { pos: [1.06, 0.44, 0.56], lookAtOffset: [0.76, 0.22, 0.88], palette: 'rose', scale: 1.04, openness: 0.26 },

  // Front-bottom signature pair (lavender left, marigold gold right)
  { pos: [-0.24, -0.14, 1.02], lookAtOffset: [-0.14, -0.05, 1.18], palette: 'lavender', scale: 1.06, openness: 0.30 },
  { pos: [0.48, 0.08, 0.98], lookAtOffset: [0.30, 0.08, 1.15], palette: 'gold', scale: 1.08, openness: 0.30 },

  // Back hemisphere (completing 15 tulips for lush 360° scroll rotation)
  { pos: [-0.52, 0.88, -0.78], lookAtOffset: [-0.45, 0.62, -0.92], palette: 'orange', scale: 1.02, openness: 0.22 },
  { pos: [0.48, 0.84, -0.82], lookAtOffset: [0.45, 0.58, -0.94], palette: 'rose', scale: 1.04, openness: 0.22 },
];

/**
 * Builds a Darwin tulip petal with a gracefully pointed oval tip, plump cupped belly,
 * and clean UVs mapped to the silky veined botanical texture.
 */
function createPointedTulipPetalGeometry(openness: number): THREE.BufferGeometry {
  const segU = 10;
  const segV = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = base, 1 = pointed tip
    // Pointed-oval Darwin tulip silhouette: narrow base, broad middle, tapered pointed tip
    const baseTaper = Math.pow(Math.sin(v * Math.PI), 0.64);
    const tipSharpen = 1.0 - 0.38 * Math.pow(Math.max(0, v - 0.55) / 0.45, 1.65);
    const widthEnvelope = baseTaper * tipSharpen * 0.33;

    const y = v * 0.84;
    // Cup belly curves out, then gently inward near the pointed tip
    const radialOut =
      0.045 +
      (0.27 + openness * 0.22) * Math.sin(v * Math.PI * 0.78) +
      openness * 0.08 * v * v -
      0.045 * Math.pow(v, 3.2);

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1; // -1 .. 1
      const x = u * widthEnvelope;
      const cupZ = radialOut - (1 - u * u) * 0.105 * Math.sin(v * Math.PI);

      positions.push(x, y, cupZ);
      uvs.push(iu / segU, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an individual folded trapezoidal sheet of translucent matte florist wrapping paper.
 * Layering 6 angled sheets creates the crisp multi-faceted origami look of the reference photo.
 */
function createFloristPaperSheetGeometry(
  topWidth: number,
  waistWidth: number,
  bottomWidth: number,
  heightTop: number,
  heightWaist: number,
  heightBottom: number,
  curlOut: number,
  tiltSkew: number,
): THREE.BufferGeometry {
  const segU = 12;
  const segV = 16;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const waistT = (heightWaist - heightBottom) / (heightTop - heightBottom);

  for (let iv = 0; iv <= segV; iv++) {
    const t = iv / segV;
    const y = THREE.MathUtils.lerp(heightBottom, heightTop, t);

    let halfW: number;
    if (t < waistT) {
      const lt = t / waistT;
      halfW = THREE.MathUtils.lerp(bottomWidth, waistWidth, Math.pow(lt, 0.85)) * 0.5;
    } else {
      const ut = (t - waistT) / (1 - waistT);
      halfW = THREE.MathUtils.lerp(waistWidth, topWidth, Math.pow(ut, 1.02)) * 0.5;
    }

    const upperT = t > waistT ? (t - waistT) / (1 - waistT) : 0;
    const lowerT = t < waistT ? (waistT - t) / waistT : 0;

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1; // -1..1
      const x = u * halfW + u * upperT * tiltSkew * 0.12;
      // Subtle paper fold crease down the center + gentle outward flare at top
      const centerFold = Math.abs(u) * 0.08 * upperT;
      const z =
        upperT * upperT * curlOut +
        lowerT * lowerT * (curlOut * 0.25) -
        (1 - u * u) * 0.12 * (1 - upperT * 0.5) +
        centerFold;

      // Crisp diagonal top-corner peak typical of folded florist tissue
      const cornerLift = upperT * upperT * (u * tiltSkew * 0.22);

      positions.push(x, y + cornerLift, z);
      uvs.push(iu / segU, t);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an arched slender botanical tulip leaf.
 */
function createLeafGeometry(): THREE.BufferGeometry {
  const segU = 4;
  const segV = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const width = Math.sin(v * Math.PI) * 0.16 * (1 - 0.35 * v);
    const y = v * 1.55;
    const archZ = 0.32 * Math.pow(v, 1.75);

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1;
      const x = u * width;
      const foldZ = archZ + Math.abs(u) * 0.035;
      positions.push(x, y, foldZ);
      uvs.push(iu / segU, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a woven satin ribbon loop or swallowtail (V-notched) front-facing ribbon tail.
 */
function createSatinRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  halfWidth: number,
  options: { flatFrontFacing?: boolean; swallowtail?: boolean } = {},
): THREE.BufferGeometry {
  const { flatFrontFacing = false, swallowtail = false } = options;
  const frames = curve.computeFrenetFrames(segments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const frontAxis = new THREE.Vector3(0, 0, 1);
  const sideVec = new THREE.Vector3();

  // 3 columns across width (left edge, center spine, right edge) so we can cut a V-notch at the tail tip!
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);

    if (flatFrontFacing) {
      sideVec.crossVectors(tangent, frontAxis).normalize();
      if (sideVec.lengthSq() < 0.01) sideVec.set(1, 0, 0);
    } else {
      sideVec.copy(frames.binormals[i]);
    }

    const widthScale = flatFrontFacing ? 0.68 + 0.50 * t : 0.76 + 0.34 * Math.sin(t * Math.PI);
    const w = halfWidth * widthScale;

    // Pull center vertex upward at the very end for a crisp swallowtail V-cut
    const centerNotchPull = swallowtail && i === segments ? -0.18 : 0;
    const centerPt = pt.clone().addScaledVector(tangent, centerNotchPull);

    positions.push(
      pt.x - sideVec.x * w,
      pt.y - sideVec.y * w,
      pt.z - sideVec.z * w,
    );
    positions.push(centerPt.x, centerPt.y, centerPt.z + (flatFrontFacing ? 0.018 : 0));
    positions.push(
      pt.x + sideVec.x * w,
      pt.y + sideVec.y * w,
      pt.z + sideVec.z * w,
    );

    uvs.push(0, t * 2, 0.5, t * 2, 1, t * 2);
  }

  for (let i = 0; i < segments; i++) {
    const row = i * 3;
    const next = (i + 1) * 3;
    // Left half quad
    indices.push(row, next, row + 1, row + 1, next, next + 1);
    // Right half quad
    indices.push(row + 1, next + 1, row + 2, row + 2, next + 1, next + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Constructs a delicate 5-petaled cream waxflower blossom with a dark olive-gold center.
 */
function createWaxflowerCluster(
  petalGeo: THREE.BufferGeometry,
  petalMat: THREE.Material,
  centerGeo: THREE.BufferGeometry,
  centerMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  for (let p = 0; p < 5; p++) {
    const angle = (p / 5) * Math.PI * 2;
    const m = new THREE.Mesh(petalGeo, petalMat);
    m.position.set(Math.cos(angle) * 0.068, Math.sin(angle) * 0.068, 0);
    m.scale.set(1.0, 0.88, 0.45);
    g.add(m);
  }
  const center = new THREE.Mesh(centerGeo, centerMat);
  center.position.z = 0.022;
  g.add(center);
  return g;
}

/**
 * Constructs the photorealistic procedural 3D 15-tulip wrapped bouquet matching the reference photo.
 */
export function createBouquet(): BouquetRig {
  const root = new THREE.Group();
  root.name = 'AsciiTulipBouquet';

  // Subtle natural bouquet tilt while root rotates cleanly around vertical Y axis
  const tiltedBouquet = new THREE.Group();
  tiltedBouquet.rotation.z = -0.10;
  root.add(tiltedBouquet);

  const textures = createBotanicalTextures(Object.values(PALETTES));
  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometriesToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.push(m);
    return m;
  };

  // Create one silky veined material per tulip palette
  const petalMaterials = new Map<string, THREE.MeshStandardMaterial>();
  for (const pal of Object.values(PALETTES)) {
    const map = textures.petalMaps.get(pal.key)!;
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map,
        roughness: 0.46,
        metalness: 0.02,
        emissive: new THREE.Color(pal.color),
        emissiveIntensity: 0.10,
        side: THREE.DoubleSide,
      }),
    );
    petalMaterials.set(pal.key, mat);
  }

  const stemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#346b38'),
      roughness: 0.62,
      metalness: 0.02,
      emissive: new THREE.Color('#0f2612'),
      emissiveIntensity: 0.3,
    }),
  );

  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3b7a40'),
      roughness: 0.56,
      metalness: 0.03,
      emissive: new THREE.Color('#122c14'),
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
    }),
  );

  const pistilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#241c14'),
      roughness: 0.85,
    }),
  );

  const stamenTipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c8be88'),
      emissive: new THREE.Color('#4a4224'),
      emissiveIntensity: 0.25,
      roughness: 0.6,
    }),
  );

  const pistilGeo = trackGeo(new THREE.SphereGeometry(0.105, 10, 10));
  const stamenGeo = trackGeo(new THREE.CapsuleGeometry(0.02, 0.15, 4, 6));
  const calyxGeo = trackGeo(new THREE.ConeGeometry(0.12, 0.22, 7));
  const leafGeo = trackGeo(createLeafGeometry());

  let totalTulipPetals = 0;
  const waistY = -1.24;

  TULIP_SPECS.forEach((spec, idx) => {
    const [tx, ty, tz] = spec.pos;
    const tulipGroup = new THREE.Group();
    tulipGroup.position.set(tx, ty, tz);

    const dir = new THREE.Vector3(...spec.lookAtOffset).normalize();
    tulipGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    tulipGroup.scale.setScalar(spec.scale);

    const petalGeo = trackGeo(createPointedTulipPetalGeometry(spec.openness));
    const petalMat = petalMaterials.get(spec.palette)!;

    // 3 inner cupped petals + 3 overlapping outer petals = 6 petals per tulip (90 total)
    for (let ring = 0; ring < 2; ring++) {
      const isOuter = ring === 1;
      for (let p = 0; p < 3; p++) {
        const petalMesh = new THREE.Mesh(petalGeo, petalMat);
        const angle = (p * Math.PI * 2) / 3 + (isOuter ? Math.PI / 3 : 0) + idx * 0.43;
        petalMesh.rotation.y = angle;
        petalMesh.rotation.x = isOuter ? 0.15 + spec.openness * 0.14 : 0.02 + spec.openness * 0.06;
        if (isOuter) {
          petalMesh.scale.set(1.06, 0.97, 1.06);
        } else {
          petalMesh.scale.set(0.95, 1.03, 0.95);
        }
        tulipGroup.add(petalMesh);
        totalTulipPetals++;
      }
    }

    // Deep dark interior throat + 6 delicate cream/dark stamens inside each open cup
    const pistil = new THREE.Mesh(pistilGeo, pistilMat);
    pistil.position.y = 0.20;
    pistil.scale.set(1.1, 0.85, 1.1);
    tulipGroup.add(pistil);

    for (let s = 0; s < 6; s++) {
      const ang = (s / 6) * Math.PI * 2 + idx * 0.3;
      const stamen = new THREE.Mesh(stamenGeo, s % 2 === 0 ? stamenTipMat : pistilMat);
      stamen.position.set(Math.cos(ang) * 0.065, 0.28, Math.sin(ang) * 0.065);
      stamen.rotation.z = -Math.cos(ang) * 0.24;
      stamen.rotation.x = Math.sin(ang) * 0.24;
      tulipGroup.add(stamen);
    }

    const calyx = new THREE.Mesh(calyxGeo, stemMat);
    calyx.rotation.x = Math.PI;
    calyx.position.y = -0.07;
    tulipGroup.add(calyx);

    tiltedBouquet.add(tulipGroup);

    // Botanical stem descending through the gathered waist
    const waistX = tx * 0.13;
    const waistZ = tz * 0.13;
    const bottomX = -tx * 0.12 + Math.sin(idx * 1.9) * 0.04;
    const bottomZ = -tz * 0.12 + Math.cos(idx * 1.9) * 0.04;

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx, ty - 0.04, tz),
      new THREE.Vector3(tx * 0.5, THREE.MathUtils.lerp(ty, waistY, 0.5), tz * 0.5),
      new THREE.Vector3(waistX, waistY, waistZ),
      new THREE.Vector3(bottomX, -2.38 - (idx % 3) * 0.06, bottomZ),
    ]);
    const stemGeo = trackGeo(new THREE.TubeGeometry(stemCurve, 12, 0.046, 6, false));
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    tiltedBouquet.add(stemMesh);
  });

  // Natural green tulip leaves emerging along the lower collar
  const leafAngles = [-2.2, -1.5, -0.85, -0.35, 0.35, 0.9, 1.55, 2.35, 2.95, 0.05];
  leafAngles.forEach((angle, i) => {
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    const radius = 0.26 + (i % 2) * 0.14;
    leaf.position.set(Math.cos(angle) * radius, -0.92 + (i % 3) * 0.12, Math.sin(angle) * radius);
    leaf.rotation.y = -angle + Math.PI * 0.5;
    leaf.rotation.x = 0.42 + (i % 3) * 0.14;
    leaf.scale.setScalar(0.84 + (i % 3) * 0.16);
    tiltedBouquet.add(leaf);
  });

  // Delicate 5-petaled cream waxflower blossoms with warm dark-olive centers
  const wfPetalGeo = trackGeo(new THREE.SphereGeometry(0.052, 7, 6));
  const wfCenterGeo = trackGeo(new THREE.SphereGeometry(0.032, 6, 6));
  const wfPetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#fbf4e6'),
      emissive: new THREE.Color('#ded2ba'),
      emissiveIntensity: 0.32,
      roughness: 0.42,
    }),
  );
  const wfCenterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#6b5a34'),
      roughness: 0.7,
    }),
  );

  // Positioned in the exact clusters seen in the reference photo (plus rear fill)
  const waxflowerPositions: [number, number, number][] = [
    // Center cluster between cream, coral, orange, and yellow tulips
    [0.14, 0.44, 1.06],
    [0.24, 0.56, 1.02],
    [0.32, 0.38, 1.05],
    // Lower-left collar cluster
    [-0.78, -0.18, 0.92],
    [-0.64, -0.28, 0.96],
    [-0.86, -0.06, 0.88],
    // Lower-right collar cluster (lush cascade below yellow & rose tulips)
    [0.26, -0.24, 1.04],
    [0.44, -0.22, 1.02],
    [0.62, -0.18, 0.98],
    [0.82, -0.10, 0.90],
    [0.96, -0.04, 0.84],
    [1.06, 0.04, 0.76],
    // Upper accents
    [-0.98, 0.86, 0.56],
    [-0.12, 1.38, 0.42],
    [0.82, 1.08, 0.48],
    // Rear clusters for full 360° polish
    [-0.72, 0.24, -0.84],
    [0.08, 0.18, -0.96],
    [0.74, 0.28, -0.82],
    [-0.24, 0.98, -0.82],
    [0.36, 0.94, -0.80],
  ];

  waxflowerPositions.forEach(([bx, by, bz], idx) => {
    const cluster = createWaxflowerCluster(wfPetalGeo, wfPetalMat, wfCenterGeo, wfCenterMat);
    cluster.position.set(bx, by, bz);
    cluster.lookAt(bx * 2.4, by + 0.25, bz * 2.4);
    cluster.scale.setScalar(0.88 + (idx % 3) * 0.18);
    tiltedBouquet.add(cluster);
  });

  // Layered angular matte gray-sage frosted florist paper sheets (6 overlapping origami sheets)
  const paperMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.paperMap,
      roughness: 0.68,
      metalness: 0.04,
      emissive: new THREE.Color('#232927'),
      emissiveIntensity: 0.24,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
      depthWrite: true,
    }),
  );

  const paperSheets: Array<{
    rotY: number;
    tiltX: number;
    topW: number;
    topH: number;
    curl: number;
    skew: number;
    offsetR: number;
  }> = [
    // Crisp high left outer wing
    { rotY: -1.18, tiltX: -0.06, topW: 2.05, topH: 1.24, curl: 0.28, skew: -0.65, offsetR: 0.34 },
    // Crisp wide right outer wing
    { rotY: 1.16, tiltX: -0.05, topW: 2.15, topH: 1.06, curl: 0.30, skew: 0.65, offsetR: 0.34 },
    // Front-left angled diagonal wrap fold cradling the lower-left flowers
    { rotY: -0.48, tiltX: 0.08, topW: 1.55, topH: 0.18, curl: 0.22, skew: -0.4, offsetR: 0.36 },
    // Front-right angled diagonal wrap fold overlapping cleanly toward the waist
    { rotY: 0.46, tiltX: 0.09, topW: 1.62, topH: 0.10, curl: 0.24, skew: 0.4, offsetR: 0.38 },
    // Rear-left & rear-right sheets completing the 360° wrap
    { rotY: -2.35, tiltX: -0.04, topW: 2.10, topH: 1.28, curl: 0.26, skew: 0.3, offsetR: 0.34 },
    { rotY: 2.35, tiltX: -0.04, topW: 2.10, topH: 1.28, curl: 0.26, skew: -0.3, offsetR: 0.34 },
  ];

  paperSheets.forEach((s) => {
    const geo = trackGeo(
      createFloristPaperSheetGeometry(
        s.topW,
        0.58,
        0.74,
        s.topH,
        waistY,
        -2.22,
        s.curl,
        s.skew,
      ),
    );
    const mesh = new THREE.Mesh(geo, paperMat);
    mesh.rotation.y = s.rotY;
    mesh.rotation.x = s.tiltX;
    mesh.position.set(Math.sin(s.rotY) * s.offsetR, 0, Math.cos(s.rotY) * s.offsetR);
    tiltedBouquet.add(mesh);
  });

  // Woven dusty-rose satin ribbon collar, asymmetrical bow loops, and swallowtail V-notched tails
  const ribbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.ribbonMap,
      roughness: 0.38,
      metalness: 0.10,
      emissive: new THREE.Color('#4a1f26'),
      emissiveIntensity: 0.22,
      side: THREE.DoubleSide,
    }),
  );

  const collarBandGeo = trackGeo(new THREE.TorusGeometry(0.39, 0.095, 10, 32));
  const collarBand = new THREE.Mesh(collarBandGeo, ribbonMat);
  collarBand.rotation.x = Math.PI * 0.5;
  collarBand.position.y = waistY;
  tiltedBouquet.add(collarBand);

  const bowGroup = new THREE.Group();
  bowGroup.position.set(-0.04, waistY, 0.44);

  const knotGeo = trackGeo(new THREE.SphereGeometry(0.145, 12, 10));
  const knot = new THREE.Mesh(knotGeo, ribbonMat);
  knot.scale.set(1.15, 0.95, 0.9);
  bowGroup.add(knot);

  // Left loop (slightly higher and fuller, matching reference photo)
  const leftLoopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.01, 0),
    new THREE.Vector3(-0.26, 0.22, 0.14),
    new THREE.Vector3(-0.46, 0.08, 0.10),
    new THREE.Vector3(-0.28, -0.14, 0.06),
    new THREE.Vector3(0, -0.02, 0),
  ]);
  bowGroup.add(
    new THREE.Mesh(
      trackGeo(createSatinRibbonGeometry(leftLoopCurve, 22, 0.145)),
      ribbonMat,
    ),
  );

  // Right loop (angled gracefully downward-right, matching reference photo)
  const rightLoopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0),
    new THREE.Vector3(0.28, 0.10, 0.15),
    new THREE.Vector3(0.46, -0.14, 0.10),
    new THREE.Vector3(0.24, -0.26, 0.05),
    new THREE.Vector3(0, -0.03, 0),
  ]);
  bowGroup.add(
    new THREE.Mesh(
      trackGeo(createSatinRibbonGeometry(rightLoopCurve, 22, 0.145)),
      ribbonMat,
    ),
  );

  // Two flowing swallowtail-notched ribbon tails draping gracefully down to the left
  const leftTailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.04, -0.04, 0.04),
    new THREE.Vector3(-0.18, -0.44, 0.14),
    new THREE.Vector3(-0.34, -0.82, 0.10),
    new THREE.Vector3(-0.52, -1.16, 0.14),
  ]);
  bowGroup.add(
    new THREE.Mesh(
      trackGeo(
        createSatinRibbonGeometry(leftTailCurve, 20, 0.115, {
          flatFrontFacing: true,
          swallowtail: true,
        }),
      ),
      ribbonMat,
    ),
  );

  const rightTailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, -0.05, 0.05),
    new THREE.Vector3(-0.06, -0.48, 0.15),
    new THREE.Vector3(-0.14, -0.90, 0.12),
    new THREE.Vector3(-0.20, -1.26, 0.15),
  ]);
  bowGroup.add(
    new THREE.Mesh(
      trackGeo(
        createSatinRibbonGeometry(rightTailCurve, 20, 0.115, {
          flatFrontFacing: true,
          swallowtail: true,
        }),
      ),
      ribbonMat,
    ),
  );

  tiltedBouquet.add(bowGroup);

  root.position.y = 0.08;

  return {
    group: root,
    metrics: {
      tulipCount: TULIP_SPECS.length,
      tulipPetalCount: totalTulipPetals,
    },
    dispose: () => {
      textures.dispose();
      for (const geo of geometriesToDispose) {
        geo.dispose();
      }
      for (const mat of materialsToDispose) {
        mat.dispose();
      }
    },
  };
}
