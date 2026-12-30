import * as THREE from 'three';

export interface BouquetMetrics {
  tulipCount: number;
  tulipPetalCount: number;
}

export interface BouquetRig {
  group: THREE.Group;
  metrics: BouquetMetrics;
  dispose: () => void;
}

interface TulipSpec {
  pos: [number, number, number];
  tilt: number;
  azimuth: number;
  /** Primary rich petal hue */
  color: string;
  /** Warm deep base shadow inside the cup */
  baseColor: string;
  /** Luminous sunlit rim highlight */
  rimColor: string;
  scale: number;
  openness: number;
}

/**
 * 15 sculpted open-cupped tulips arranged in a lush 360-degree dome
 * matching the reference color harmony: coral rose, marigold gold,
 * plum lavender, burnt terracotta orange, and champagne cream.
 */
const TULIP_SPECS: TulipSpec[] = [
  // Top crown (3 tulips)
  { pos: [-0.08, 1.72, -0.10], tilt: 0.12, azimuth: 3.1, color: '#d86674', baseColor: '#4c1822', rimColor: '#ffabb6', scale: 0.96, openness: 0.12 },
  { pos: [0.46, 1.58, -0.02], tilt: 0.24, azimuth: 1.15, color: '#e6b328', baseColor: '#4d3208', rimColor: '#ffea7d', scale: 0.98, openness: 0.14 },
  { pos: [-0.62, 1.48, 0.06], tilt: 0.32, azimuth: -1.1, color: '#dfb130', baseColor: '#4a3008', rimColor: '#ffe272', scale: 0.94, openness: 0.13 },

  // Upper-mid ring (5 tulips)
  { pos: [0.12, 1.24, 0.62], tilt: 0.38, azimuth: 0.12, color: '#ebe0c2', baseColor: '#56472c', rimColor: '#fffdf2', scale: 1.02, openness: 0.16 },
  { pos: [-0.58, 1.18, 0.60], tilt: 0.44, azimuth: -0.68, color: '#9c6fae', baseColor: '#311a3d', rimColor: '#dfbcf0', scale: 1.0, openness: 0.16 },
  { pos: [0.74, 1.04, 0.56], tilt: 0.50, azimuth: 0.72, color: '#e16330', baseColor: '#4f1b08', rimColor: '#ffa675', scale: 1.02, openness: 0.18 },
  { pos: [1.02, 1.18, -0.20], tilt: 0.48, azimuth: 1.72, color: '#a372b5', baseColor: '#351c42', rimColor: '#e2bff2', scale: 0.96, openness: 0.15 },
  { pos: [-0.08, 1.24, -0.82], tilt: 0.46, azimuth: 3.18, color: '#e26835', baseColor: '#4d1c0a', rimColor: '#ffa370', scale: 0.98, openness: 0.16 },

  // Front & lower-perimeter showcase ring (7 tulips — distinct open cups)
  { pos: [-0.98, 0.62, 0.68], tilt: 0.76, azimuth: -0.88, color: '#df622f', baseColor: '#4d1908', rimColor: '#ffa06d', scale: 1.0, openness: 0.20 },
  { pos: [-0.38, 0.66, 1.04], tilt: 0.80, azimuth: -0.28, color: '#e06b79', baseColor: '#4d1822', rimColor: '#ffacb6', scale: 1.06, openness: 0.22 },
  { pos: [0.42, 0.48, 1.04], tilt: 0.84, azimuth: 0.34, color: '#eab72c', baseColor: '#472c06', rimColor: '#ffea7a', scale: 1.06, openness: 0.22 },
  { pos: [1.08, 0.62, 0.58], tilt: 0.78, azimuth: 0.96, color: '#df6a7c', baseColor: '#4d1824', rimColor: '#ffadb9', scale: 1.02, openness: 0.20 },
  { pos: [-0.26, 0.02, 1.08], tilt: 0.96, azimuth: -0.20, color: '#9c6eb0', baseColor: '#2d1638', rimColor: '#dfbbee', scale: 1.04, openness: 0.22 },
  { pos: [0.78, 0.68, -0.82], tilt: 0.72, azimuth: 2.38, color: '#e8b62e', baseColor: '#4a2f08', rimColor: '#ffe778', scale: 0.98, openness: 0.18 },
  { pos: [-0.80, 0.70, -0.80], tilt: 0.72, azimuth: -2.35, color: '#de6b7b', baseColor: '#4d1822', rimColor: '#ffaab6', scale: 0.98, openness: 0.18 },
];

/**
 * Builds a single lush, sculpted tulip petal with baked base-to-rim vertex colors
 * and a classic inward-curving tulip cup silhouette.
 */
function createSculptedPetalGeometry(
  baseHex: string,
  midHex: string,
  rimHex: string,
  openness: number,
): THREE.BufferGeometry {
  const segU = 10;
  const segV = 12;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const cBase = new THREE.Color(baseHex);
  const cMid = new THREE.Color(midHex);
  const cRim = new THREE.Color(rimHex);
  const tmp = new THREE.Color();

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    // Full rounded tulip petal silhouette
    const widthEnvelope =
      Math.pow(Math.sin(v * Math.PI), 0.58) * (0.27 + 0.12 * Math.sin(v * Math.PI * 0.9));
    const y = v * 0.78;
    // Classic tulip cup: plump middle belly curving gently back inward near the rim
    const radialOut =
      0.05 + (0.28 + openness * 0.18) * Math.sin(v * Math.PI * 0.80) - 0.04 * Math.pow(v, 3.0);

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1; // -1 .. 1
      const x = u * widthEnvelope;
      const cupZ = radialOut - (1 - u * u) * 0.095 * Math.sin(v * Math.PI);

      positions.push(x, y, cupZ);
      uvs.push(iu / segU, v);

      // Rich 3-stop botanical color gradient along each petal
      if (v < 0.36) {
        tmp.copy(cBase).lerp(cMid, Math.pow(v / 0.36, 0.85));
      } else {
        const rimT = Math.pow((v - 0.36) / 0.64, 1.35) * (0.55 + 0.45 * Math.abs(u));
        tmp.copy(cMid).lerp(cRim, Math.min(rimT, 0.92));
      }
      colors.push(tmp.r, tmp.g, tmp.b);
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
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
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
  const colors: number[] = [];
  const indices: number[] = [];

  const cDark = new THREE.Color('#235428');
  const cBright = new THREE.Color('#5fb362');
  const tmp = new THREE.Color();

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const width = Math.sin(v * Math.PI) * 0.19 * (1 - 0.3 * v);
    const y = v * 1.65;
    const archZ = 0.34 * Math.pow(v, 1.7);

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1;
      const x = u * width;
      const foldZ = archZ + Math.abs(u) * 0.04;
      positions.push(x, y, foldZ);
      tmp.copy(cDark).lerp(cBright, Math.pow(v, 0.8));
      colors.push(tmp.r, tmp.g, tmp.b);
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
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an open-front pleated frosted florist wrapping sheet that cradles the
 * back and flanks of the bouquet in two dramatic flared wings, leaving the
 * green stems visible in front (just like the reference!).
 */
function createOpenWrapWingGeometry(
  arcStart: number,
  arcEnd: number,
  topRadius: number,
  waistRadius: number,
  bottomRadius: number,
  heightTop: number,
  heightWaist: number,
  heightBottom: number,
  pleatCount: number,
): THREE.BufferGeometry {
  const segR = 44;
  const segH = 20;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cShadow = new THREE.Color('#6d7c86');
  const cMid = new THREE.Color('#a6b6c0');
  const cRim = new THREE.Color('#e8eff2');
  const tmp = new THREE.Color();

  for (let ih = 0; ih <= segH; ih++) {
    const t = ih / segH;
    const waistT = (heightWaist - heightBottom) / (heightTop - heightBottom);
    const yBase = THREE.MathUtils.lerp(heightBottom, heightTop, t);

    let baseRadius: number;
    if (t < waistT) {
      const lt = t / waistT;
      baseRadius = THREE.MathUtils.lerp(bottomRadius, waistRadius, Math.pow(lt, 0.85));
    } else {
      const ut = (t - waistT) / (1 - waistT);
      baseRadius = THREE.MathUtils.lerp(waistRadius, topRadius, Math.pow(ut, 1.05));
    }

    const pleatAmp = Math.abs(t - waistT) * 0.14;

    for (let ir = 0; ir <= segR; ir++) {
      const u = ir / segR;
      const angle = THREE.MathUtils.lerp(arcStart, arcEnd, u);
      const pleat = Math.sin(u * Math.PI * pleatCount) * 0.7 + Math.cos(u * Math.PI * 3) * 0.3;

      // Crisp folded corner peaks along the outer paper edges
      const edgeFlare = Math.pow(Math.abs(u * 2 - 1), 1.6);
      const upperT = t > waistT ? Math.pow((t - waistT) / (1 - waistT), 1.25) : 0;
      const rimWave = upperT * (0.28 * edgeFlare + 0.14 * Math.sin(u * Math.PI * 2));

      const r = Math.max(0.24, baseRadius + pleat * pleatAmp + upperT * edgeFlare * 0.18);
      const x = Math.sin(angle) * r;
      const z = Math.cos(angle) * r;
      const y = yBase + rimWave;

      positions.push(x, y, z);

      // Luminous frosted rim highlight along upper folded edges
      tmp.copy(cShadow).lerp(cMid, Math.pow(t, 0.75));
      tmp.lerp(cRim, Math.min(upperT * (0.45 + 0.55 * edgeFlare), 0.92));
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  for (let ih = 0; ih < segH; ih++) {
    for (let ir = 0; ir < segR; ir++) {
      const a = ih * (segR + 1) + ir;
      const b = a + 1;
      const c = a + (segR + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a plump, sculpted satin ribbon loop or front-facing draped ribbon tail.
 */
function createRibbonStripGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  halfWidth: number,
  flatFrontFacing: boolean = false,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cDeep = new THREE.Color('#7a3b45');
  const cMid = new THREE.Color('#cf7884');
  const cSheen = new THREE.Color('#ffccd4');
  const tmp = new THREE.Color();
  const frontAxis = new THREE.Vector3(0, 0, 1);
  const sideVec = new THREE.Vector3();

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

    const widthScale = flatFrontFacing ? 0.72 + 0.45 * t : 0.78 + 0.34 * Math.sin(t * Math.PI);
    const w = halfWidth * widthScale;

    const sheen = Math.pow(Math.sin(t * Math.PI), 1.3);
    tmp.copy(cDeep).lerp(cMid, 0.35 + 0.65 * sheen).lerp(cSheen, sheen * 0.40);

    positions.push(
      pt.x - sideVec.x * w,
      pt.y - sideVec.y * w,
      pt.z - sideVec.z * w,
    );
    positions.push(
      pt.x + sideVec.x * w,
      pt.y + sideVec.y * w,
      pt.z + sideVec.z * w,
    );
    colors.push(tmp.r, tmp.g, tmp.b, tmp.r * 0.85, tmp.g * 0.85, tmp.b * 0.85);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Constructs a small 5-petaled white baby's breath blossom with a golden center.
 */
function createBlossomClusterGroup(
  petalGeo: THREE.BufferGeometry,
  petalMat: THREE.Material,
  centerGeo: THREE.BufferGeometry,
  centerMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  for (let p = 0; p < 5; p++) {
    const angle = (p / 5) * Math.PI * 2;
    const m = new THREE.Mesh(petalGeo, petalMat);
    m.position.set(Math.cos(angle) * 0.075, Math.sin(angle) * 0.075, 0);
    m.scale.set(1.0, 0.85, 0.55);
    g.add(m);
  }
  const center = new THREE.Mesh(centerGeo, centerMat);
  center.position.z = 0.025;
  g.add(center);
  return g;
}

/**
 * Builds the complete high-detail 3D 15-tulip wrapped bouquet closely matching the reference.
 */
export function createBouquet(): BouquetRig {
  const root = new THREE.Group();
  root.name = 'AsciiTulipBouquet';

  // Inner group carries the subtle natural handheld tilt while root rotates cleanly on Y
  const tiltedBouquet = new THREE.Group();
  tiltedBouquet.rotation.z = -0.11;
  root.add(tiltedBouquet);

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

  const stamenGeo = trackGeo(new THREE.SphereGeometry(0.11, 10, 10));
  const antherGeo = trackGeo(new THREE.CapsuleGeometry(0.025, 0.14, 4, 6));
  const calyxGeo = trackGeo(new THREE.ConeGeometry(0.13, 0.24, 7));
  const leafGeo = trackGeo(createLeafGeometry());

  const stemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#429448'),
      roughness: 0.58,
      metalness: 0.03,
      emissive: new THREE.Color('#163b19'),
      emissiveIntensity: 0.42,
    }),
  );

  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.52,
      metalness: 0.04,
      emissive: new THREE.Color('#143318'),
      emissiveIntensity: 0.28,
      side: THREE.DoubleSide,
    }),
  );

  const stamenDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1c140e'),
      roughness: 0.9,
    }),
  );

  const antherGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#7a6222'),
      emissive: new THREE.Color('#3b2d0a'),
      emissiveIntensity: 0.35,
      roughness: 0.7,
    }),
  );

  const sharedPetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.02,
      emissive: new THREE.Color('#201418'),
      emissiveIntensity: 0.14,
      side: THREE.DoubleSide,
    }),
  );

  let totalTulipPetals = 0;
  const waistY = -1.26;

  TULIP_SPECS.forEach((spec, idx) => {
    const [tx, ty, tz] = spec.pos;
    const tulipGroup = new THREE.Group();
    tulipGroup.position.set(tx, ty, tz);

    const outwardDir = new THREE.Vector3(
      Math.sin(spec.tilt) * Math.sin(spec.azimuth),
      Math.cos(spec.tilt),
      Math.sin(spec.tilt) * Math.cos(spec.azimuth),
    ).normalize();
    tulipGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), outwardDir);
    tulipGroup.scale.setScalar(spec.scale);

    const petalGeo = trackGeo(
      createSculptedPetalGeometry(spec.baseColor, spec.color, spec.rimColor, spec.openness),
    );

    // 3 inner petals + 3 slightly wider outer petals = 6 petals per tulip (90 total)
    for (let ring = 0; ring < 2; ring++) {
      const isOuter = ring === 1;
      for (let p = 0; p < 3; p++) {
        const petalMesh = new THREE.Mesh(petalGeo, sharedPetalMat);
        const angle = (p * Math.PI * 2) / 3 + (isOuter ? Math.PI / 3 : 0) + idx * 0.41;
        petalMesh.rotation.y = angle;
        petalMesh.rotation.x = isOuter ? 0.18 + spec.openness * 0.16 : 0.02 + spec.openness * 0.08;
        if (isOuter) {
          petalMesh.scale.set(1.07, 0.96, 1.07);
        } else {
          petalMesh.scale.set(0.94, 1.03, 0.94);
        }
        tulipGroup.add(petalMesh);
        totalTulipPetals++;
      }
    }

    // Deep dark pistil + 3 tiny olive-gold anthers visible inside each open cup
    const centerOrb = new THREE.Mesh(stamenGeo, stamenDarkMat);
    centerOrb.position.y = 0.22;
    centerOrb.scale.set(1.15, 0.9, 1.15);
    tulipGroup.add(centerOrb);

    for (let a = 0; a < 3; a++) {
      const ang = (a / 3) * Math.PI * 2 + idx * 0.5;
      const anther = new THREE.Mesh(antherGeo, antherGoldMat);
      anther.position.set(Math.cos(ang) * 0.06, 0.28, Math.sin(ang) * 0.06);
      anther.rotation.z = Math.cos(ang) * 0.25;
      anther.rotation.x = Math.sin(ang) * 0.25;
      tulipGroup.add(anther);
    }

    const calyx = new THREE.Mesh(calyxGeo, stemMat);
    calyx.rotation.x = Math.PI;
    calyx.position.y = -0.07;
    tulipGroup.add(calyx);

    tiltedBouquet.add(tulipGroup);

    // Rich green stem descending through the open-front tied waist
    const waistX = tx * 0.14;
    const waistZ = tz * 0.14 + 0.05;
    const bottomX = -tx * 0.14 + Math.sin(idx * 1.9) * 0.04;
    const bottomZ = -tz * 0.14 + Math.cos(idx * 1.9) * 0.04;

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx, ty - 0.04, tz),
      new THREE.Vector3(tx * 0.52, THREE.MathUtils.lerp(ty, waistY, 0.48), tz * 0.52 + 0.04),
      new THREE.Vector3(waistX, waistY, waistZ),
      new THREE.Vector3(bottomX, -2.35 - (idx % 3) * 0.06, bottomZ),
    ]);
    const stemGeo = trackGeo(new THREE.TubeGeometry(stemCurve, 12, 0.055, 6, false));
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    tiltedBouquet.add(stemMesh);
  });

  // Lush green botanical leaves peeking below the blooms and along the wrap
  const leafCount = 16;
  for (let i = 0; i < leafCount; i++) {
    const angle = (i / leafCount) * Math.PI * 2 + 0.22;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    const radius = 0.24 + (i % 2) * 0.14;
    leaf.position.set(
      Math.cos(angle) * radius,
      -0.88 + (i % 3) * 0.16,
      Math.sin(angle) * radius,
    );
    leaf.rotation.y = -angle + Math.PI * 0.5;
    leaf.rotation.x = 0.38 + (i % 3) * 0.14;
    leaf.scale.setScalar(0.86 + (i % 3) * 0.16);
    tiltedBouquet.add(leaf);
  }

  // Distinct 5-petaled cream-white filler blossoms with warm yellow centers
  const blossomPetalGeo = trackGeo(new THREE.SphereGeometry(0.058, 7, 6));
  const blossomCenterGeo = trackGeo(new THREE.SphereGeometry(0.038, 6, 6));
  const blossomPetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#fff9ec'),
      emissive: new THREE.Color('#e8dec4'),
      emissiveIntensity: 0.42,
      roughness: 0.4,
    }),
  );
  const blossomCenterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e8b830'),
      emissive: new THREE.Color('#b08212'),
      emissiveIntensity: 0.35,
      roughness: 0.5,
    }),
  );

  const blossomPositions: [number, number, number][] = [
    [-0.92, -0.02, 0.88],
    [-0.78, -0.14, 0.96],
    [0.24, -0.08, 1.02],
    [0.62, -0.04, 0.96],
    [0.98, 0.06, 0.82],
    [1.18, 0.24, 0.58],
    [0.14, 0.72, 0.96],
    [-0.18, 0.98, 0.82],
    [0.66, 0.92, 0.82],
    [-0.86, 0.88, 0.72],
    // Back & sides so 360-degree rotation is equally lush
    [-0.98, 0.14, -0.58],
    [-0.45, 0.02, -0.96],
    [0.36, 0.06, -0.98],
    [0.96, 0.16, -0.62],
    [0.08, 0.86, -0.88],
    [-0.58, 0.84, -0.78],
    [0.68, 0.82, -0.74],
    [-1.12, 0.36, 0.12],
    [1.18, 0.42, -0.06],
  ];

  blossomPositions.forEach(([bx, by, bz], idx) => {
    const cluster = createBlossomClusterGroup(
      blossomPetalGeo,
      blossomPetalMat,
      blossomCenterGeo,
      blossomCenterMat,
    );
    cluster.position.set(bx, by, bz);
    cluster.lookAt(bx * 2.2, by + 0.3, bz * 2.2);
    cluster.scale.setScalar(0.95 + (idx % 3) * 0.2);
    tiltedBouquet.add(cluster);
  });

  // Open-front pleated frosted silver-white florist paper wrapping (back + crisp side wings)
  // Angle 0 is +Z (front), so spanning [0.36 .. 2*PI - 0.36] leaves a dramatic V-opening in front
  // showing the lush green stem bundle while framing both sides with crisp folded wings!
  const outerWrapGeo = trackGeo(
    createOpenWrapWingGeometry(
      0.34,
      Math.PI * 2 - 0.34,
      1.66,
      0.32,
      0.46,
      0.86,
      waistY,
      -2.22,
      8,
    ),
  );
  const outerWrapMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: new THREE.Color('#2c363e'),
      emissiveIntensity: 0.32,
      roughness: 0.48,
      metalness: 0.08,
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide,
      depthWrite: true,
    }),
  );
  const outerWrap = new THREE.Mesh(outerWrapGeo, outerWrapMat);
  tiltedBouquet.add(outerWrap);

  // Secondary inner translucent tissue sheet behind the crown
  const backTissueGeo = trackGeo(
    createOpenWrapWingGeometry(
      0.72,
      Math.PI * 2 - 0.72,
      1.54,
      0.29,
      0.38,
      1.26,
      waistY + 0.08,
      -2.06,
      6,
    ),
  );
  const backTissueMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: new THREE.Color('#3b464f'),
      emissiveIntensity: 0.3,
      roughness: 0.52,
      metalness: 0.06,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const backTissue = new THREE.Mesh(backTissueGeo, backTissueMat);
  tiltedBouquet.add(backTissue);

  // Sculpted glossy dusty-rose satin ribbon collar & bow around the waist
  const ribbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      emissive: new THREE.Color('#5c2732'),
      emissiveIntensity: 0.32,
      roughness: 0.30,
      metalness: 0.14,
      side: THREE.DoubleSide,
    }),
  );

  const solidRibbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d8808d'),
      emissive: new THREE.Color('#612833'),
      emissiveIntensity: 0.34,
      roughness: 0.30,
      metalness: 0.14,
    }),
  );

  const collarBandGeo = trackGeo(new THREE.TorusGeometry(0.35, 0.10, 10, 32));
  const collarBand = new THREE.Mesh(collarBandGeo, solidRibbonMat);
  collarBand.rotation.x = Math.PI * 0.5;
  collarBand.position.y = waistY;
  tiltedBouquet.add(collarBand);

  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, waistY, 0.40);

  const knotGeo = trackGeo(new THREE.SphereGeometry(0.17, 12, 10));
  const knot = new THREE.Mesh(knotGeo, solidRibbonMat);
  knot.scale.set(1.18, 0.95, 0.95);
  bowGroup.add(knot);

  for (const dir of [-1, 1]) {
    const loopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(dir * 0.30, 0.22, 0.14),
      new THREE.Vector3(dir * 0.48, 0.02, 0.10),
      new THREE.Vector3(dir * 0.28, -0.18, 0.06),
      new THREE.Vector3(0, -0.02, 0),
    ]);
    const loopGeo = trackGeo(createRibbonStripGeometry(loopCurve, 22, 0.15, false));
    const loopMesh = new THREE.Mesh(loopGeo, ribbonMat);
    bowGroup.add(loopMesh);

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dir * 0.05, -0.04, 0.04),
      new THREE.Vector3(dir * 0.15, -0.42, 0.14),
      new THREE.Vector3(dir * 0.28, -0.82, 0.10),
      new THREE.Vector3(dir * 0.34, -1.18, 0.14),
    ]);
    const tailGeo = trackGeo(createRibbonStripGeometry(tailCurve, 20, 0.12, true));
    const tailMesh = new THREE.Mesh(tailGeo, ribbonMat);
    bowGroup.add(tailMesh);
  }

  tiltedBouquet.add(bowGroup);

  root.position.y = 0.08;

  return {
    group: root,
    metrics: {
      tulipCount: TULIP_SPECS.length,
      tulipPetalCount: totalTulipPetals,
    },
    dispose: () => {
      for (const geo of geometriesToDispose) {
        geo.dispose();
      }
      for (const mat of materialsToDispose) {
        mat.dispose();
      }
    },
  };
}
