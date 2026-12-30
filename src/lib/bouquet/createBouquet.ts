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
  /** Position of the tulip calyx (flower base) in bouquet space */
  pos: [number, number, number];
  /** Tilt outward from vertical in radians */
  tilt: number;
  /** Azimuthal direction around the Y axis in radians */
  azimuth: number;
  /** Primary petal hex color */
  color: string;
  /** Secondary highlight tint hex color */
  tipColor: string;
  /** Relative bloom scale */
  scale: number;
}

/**
 * 15 tulips arranged in 3 balanced concentric tiers for full 360-degree visual richness.
 */
const TULIP_SPECS: TulipSpec[] = [
  // Crown tier (3 tulips)
  { pos: [0.05, 1.56, 0.14], tilt: 0.14, azimuth: 0.35, color: '#f2e8d2', tipColor: '#fffcf2', scale: 1.04 },
  { pos: [-0.38, 1.58, -0.22], tilt: 0.24, azimuth: 2.45, color: '#ee6f84', tipColor: '#ffa6b6', scale: 1.02 },
  { pos: [0.40, 1.54, -0.24], tilt: 0.25, azimuth: 4.95, color: '#f2c138', tipColor: '#ffe47a', scale: 1.03 },

  // Middle tier (6 tulips evenly spiraling)
  { pos: [-0.58, 1.18, 0.48], tilt: 0.44, azimuth: 0.85, color: '#a878c7', tipColor: '#d9b0f2', scale: 1.05 },
  { pos: [0.62, 1.14, 0.46], tilt: 0.46, azimuth: 5.52, color: '#f06c3a', tipColor: '#ffa274', scale: 1.06 },
  { pos: [0.04, 0.94, 0.76], tilt: 0.52, azimuth: 0.06, color: '#ef7186', tipColor: '#ffa8b8', scale: 1.1 },
  { pos: [0.78, 1.08, -0.34], tilt: 0.48, azimuth: 4.35, color: '#ab76c9', tipColor: '#dab2f4', scale: 1.02 },
  { pos: [-0.08, 1.16, -0.76], tilt: 0.5, azimuth: 3.22, color: '#f0be36', tipColor: '#ffe57d', scale: 1.05 },
  { pos: [-0.80, 1.12, -0.24], tilt: 0.48, azimuth: 2.02, color: '#ecba35', tipColor: '#ffe076', scale: 1.04 },

  // Outer perimeter tier (6 tulips framing the full silhouette)
  { pos: [-0.96, 0.68, 0.58], tilt: 0.74, azimuth: 1.05, color: '#ed6938', tipColor: '#ffa072', scale: 1.03 },
  { pos: [0.96, 0.66, 0.58], tilt: 0.75, azimuth: 5.28, color: '#ee6e84', tipColor: '#ffa7b8', scale: 1.05 },
  { pos: [0.40, 0.48, 1.0], tilt: 0.8, azimuth: 5.92, color: '#f1be34', tipColor: '#ffe478', scale: 1.08 },
  { pos: [-0.38, 0.36, 1.0], tilt: 0.85, azimuth: 0.36, color: '#a373c2', tipColor: '#d5a8ef', scale: 1.06 },
  { pos: [0.70, 0.62, -0.84], tilt: 0.76, azimuth: 3.88, color: '#f0748a', tipColor: '#ffabbc', scale: 1.02 },
  { pos: [-0.72, 0.62, -0.82], tilt: 0.76, azimuth: 2.52, color: '#ef6d3b', tipColor: '#ffa477', scale: 1.02 },
];

/**
 * Builds a sculpted tulip petal with concave cup geometry and crisp base-to-rim shading.
 */
function createTulipPetalGeometry(): THREE.BufferGeometry {
  const segU = 8;
  const segV = 11;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const widthEnvelope =
      Math.pow(Math.sin(v * Math.PI), 0.64) * (0.26 + 0.14 * Math.sin(v * Math.PI * 0.85));
    const y = v * 0.76;
    const radialOut = 0.05 + 0.28 * Math.sin(v * Math.PI * 0.78) - 0.055 * Math.pow(v, 3.0);

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1;
      const x = u * widthEnvelope;
      const cupZ = radialOut - (1 - u * u) * 0.088 * Math.sin(v * Math.PI);

      positions.push(x, y, cupZ);
      uvs.push(iu / segU, v);

      const shade = 0.42 + 0.58 * Math.pow(v, 0.72) + 0.12 * Math.abs(u) * v;
      const c = Math.min(shade, 1.18);
      colors.push(c, c, c);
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
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const width = Math.sin(v * Math.PI) * 0.16 * (1 - 0.35 * v);
    const y = v * 1.55;
    const archZ = 0.28 * Math.pow(v, 1.75);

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
 * Builds a pleated frosted florist wrapping cone that hugs the stems and flares
 * gracefully around the sides/collar without obscuring the tulip blooms.
 */
function createFloristWrapGeometry(
  topRadius: number,
  waistRadius: number,
  bottomRadius: number,
  heightTop: number,
  heightWaist: number,
  heightBottom: number,
  pleatCount: number,
  pleatAmp: number,
  phaseOffset: number,
): THREE.BufferGeometry {
  const segR = 64;
  const segH = 20;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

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
      baseRadius = THREE.MathUtils.lerp(waistRadius, topRadius, Math.pow(ut, 1.04));
    }

    const pleatStrength = Math.abs(t - waistT) * pleatAmp;

    for (let ir = 0; ir <= segR; ir++) {
      const u = ir / segR;
      const angle = u * Math.PI * 2;
      const pleat =
        Math.sin(angle * pleatCount + phaseOffset) * 0.65 +
        Math.cos(angle * (pleatCount * 0.5) - phaseOffset * 0.7) * 0.35;

      // Sculpted asymmetrical florist collar peaks along sides & back, lower in front
      const upperT = t > waistT ? Math.pow((t - waistT) / (1 - waistT), 1.45) : 0;
      const sidePeaks = 0.34 * Math.abs(Math.cos(angle)) - 0.16 * Math.sin(angle);
      const rimWave = upperT * (sidePeaks + 0.12 * Math.sin(angle * 3.0 + phaseOffset));

      const r = Math.max(0.16, baseRadius + pleat * pleatStrength);
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const y = yBase + rimWave;

      positions.push(x, y, z);
      uvs.push(u, t);

      const edgeHighlight = 0.68 + 0.36 * Math.pow(t, 1.1) + 0.1 * pleat;
      colors.push(edgeHighlight, edgeHighlight * 1.03, edgeHighlight * 1.08);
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
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a ribbon loop or draped ribbon tail along a 3D CatmullRomCurve3.
 */
function createRibbonStripGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  halfWidth: number,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const binormal = frames.binormals[i];
    const widthScale = 0.82 + 0.28 * Math.sin(t * Math.PI);
    const w = halfWidth * widthScale;

    positions.push(
      pt.x - binormal.x * w,
      pt.y - binormal.y * w,
      pt.z - binormal.z * w,
    );
    positions.push(
      pt.x + binormal.x * w,
      pt.y + binormal.y * w,
      pt.z + binormal.z * w,
    );
    uvs.push(0, t, 1, t);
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
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Constructs the complete procedural 3D 15-tulip wrapped bouquet with stems,
 * leaves, baby's breath filler clusters, frosted wrapping paper, and pink ribbon bow.
 */
export function createBouquet(): BouquetRig {
  const root = new THREE.Group();
  root.name = 'AsciiTulipBouquet';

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

  const petalGeo = trackGeo(createTulipPetalGeometry());
  const stamenGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 8));
  const calyxGeo = trackGeo(new THREE.ConeGeometry(0.13, 0.22, 7));
  const leafGeo = trackGeo(createLeafGeometry());

  const stemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#479950'),
      roughness: 0.56,
      metalness: 0.04,
      emissive: new THREE.Color('#1c4720'),
      emissiveIntensity: 0.45,
    }),
  );

  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#54a85b'),
      roughness: 0.52,
      metalness: 0.05,
      emissive: new THREE.Color('#1f4f24'),
      emissiveIntensity: 0.42,
      side: THREE.DoubleSide,
    }),
  );

  const stamenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#221810'),
      emissive: new THREE.Color('#4f3710'),
      emissiveIntensity: 0.3,
      roughness: 0.8,
    }),
  );

  let totalTulipPetals = 0;
  const waistY = -1.16;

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

    const petalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(spec.color),
        emissive: new THREE.Color(spec.tipColor),
        emissiveIntensity: 0.14,
        roughness: 0.42,
        metalness: 0.03,
        vertexColors: true,
        side: THREE.DoubleSide,
      }),
    );

    // 3 inner cupped petals + 3 slightly flared outer petals (15 * 6 = 90 petals)
    for (let ring = 0; ring < 2; ring++) {
      const isOuter = ring === 1;
      for (let p = 0; p < 3; p++) {
        const petalMesh = new THREE.Mesh(petalGeo, petalMat);
        const angle = (p * Math.PI * 2) / 3 + (isOuter ? Math.PI / 3 : 0) + idx * 0.37;
        petalMesh.rotation.y = angle;
        petalMesh.rotation.x = isOuter ? 0.16 : -0.02;
        if (isOuter) {
          petalMesh.scale.set(1.08, 0.98, 1.08);
        } else {
          petalMesh.scale.set(0.92, 1.04, 0.92);
        }
        tulipGroup.add(petalMesh);
        totalTulipPetals++;
      }
    }

    const stamen = new THREE.Mesh(stamenGeo, stamenMat);
    stamen.position.y = 0.26;
    stamen.scale.set(1.0, 1.25, 1.0);
    tulipGroup.add(stamen);

    const calyx = new THREE.Mesh(calyxGeo, stemMat);
    calyx.rotation.x = Math.PI;
    calyx.position.y = -0.07;
    tulipGroup.add(calyx);

    root.add(tulipGroup);

    const waistX = tx * 0.16;
    const waistZ = tz * 0.16;
    const bottomX = -tx * 0.16 + Math.sin(idx * 1.9) * 0.05;
    const bottomZ = -tz * 0.16 + Math.cos(idx * 1.9) * 0.05;

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx, ty - 0.04, tz),
      new THREE.Vector3(tx * 0.54, THREE.MathUtils.lerp(ty, waistY, 0.45), tz * 0.54),
      new THREE.Vector3(waistX, waistY, waistZ),
      new THREE.Vector3(bottomX, -2.26 - (idx % 3) * 0.06, bottomZ),
    ]);
    const stemGeo = trackGeo(new THREE.TubeGeometry(stemCurve, 12, 0.045, 6, false));
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    root.add(stemMesh);
  });

  // Botanical green leaves framing the bouquet collar
  const leafCount = 14;
  for (let i = 0; i < leafCount; i++) {
    const angle = (i / leafCount) * Math.PI * 2 + 0.18;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    const radius = 0.28 + (i % 2) * 0.12;
    leaf.position.set(
      Math.cos(angle) * radius,
      -0.84 + (i % 3) * 0.14,
      Math.sin(angle) * radius,
    );
    leaf.rotation.y = -angle + Math.PI * 0.5;
    leaf.rotation.x = 0.34 + (i % 3) * 0.13;
    leaf.scale.setScalar(0.86 + (i % 3) * 0.14);
    root.add(leaf);
  }

  // White baby's breath filler blossoms (InstancedMesh)
  const fillerCount = 72;
  const fillerGeo = trackGeo(new THREE.IcosahedronGeometry(0.09, 1));
  const fillerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#fbf7ee'),
      emissive: new THREE.Color('#e6dec8'),
      emissiveIntensity: 0.42,
      roughness: 0.42,
    }),
  );
  const fillerMesh = new THREE.InstancedMesh(fillerGeo, fillerMat, fillerCount);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < fillerCount; i++) {
    const ring = i < 44 ? 'collar' : 'inner';
    const angle = (i * 2.399963) % (Math.PI * 2);
    const r = ring === 'collar' ? 0.94 + ((i * 17) % 10) * 0.045 : 0.28 + ((i * 13) % 10) * 0.068;
    const y = ring === 'collar' ? 0.08 + ((i * 7) % 10) * 0.072 : 0.88 + ((i * 11) % 10) * 0.074;

    dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    dummy.rotation.set(i * 0.7, i * 1.1, i * 0.4);
    const s = 0.68 + ((i * 19) % 10) * 0.06;
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    fillerMesh.setMatrixAt(i, dummy.matrix);
  }
  fillerMesh.instanceMatrix.needsUpdate = true;
  root.add(fillerMesh);

  // Frosted silver-gray conical florist wrapping paper (sculpted below blooms in front)
  const outerWrapGeo = trackGeo(
    createFloristWrapGeometry(1.56, 0.30, 0.44, 0.72, waistY, -2.18, 7, 0.14, 0.4),
  );
  const outerWrapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#b6c8d6'),
      emissive: new THREE.Color('#475866'),
      emissiveIntensity: 0.4,
      roughness: 0.46,
      metalness: 0.1,
      vertexColors: true,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
      depthWrite: true,
    }),
  );
  const outerWrap = new THREE.Mesh(outerWrapGeo, outerWrapMat);
  root.add(outerWrap);

  const innerWrapGeo = trackGeo(
    createFloristWrapGeometry(1.42, 0.27, 0.36, 0.96, waistY + 0.05, -2.02, 5, 0.12, 1.95),
  );
  const innerWrapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d2e0ea'),
      emissive: new THREE.Color('#5a6b78'),
      emissiveIntensity: 0.35,
      roughness: 0.5,
      metalness: 0.08,
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const innerWrap = new THREE.Mesh(innerWrapGeo, innerWrapMat);
  root.add(innerWrap);

  // Dusty-pink satin ribbon collar & sculpted bow around the waist
  const ribbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#ef97a8'),
      emissive: new THREE.Color('#8f3f52'),
      emissiveIntensity: 0.42,
      roughness: 0.34,
      metalness: 0.12,
      side: THREE.DoubleSide,
    }),
  );

  const collarBandGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.09, 10, 32));
  const collarBand = new THREE.Mesh(collarBandGeo, ribbonMat);
  collarBand.rotation.x = Math.PI * 0.5;
  collarBand.position.y = waistY;
  root.add(collarBand);

  const bowGroup = new THREE.Group();
  bowGroup.position.set(0, waistY, 0.37);

  const knotGeo = trackGeo(new THREE.SphereGeometry(0.15, 12, 10));
  const knot = new THREE.Mesh(knotGeo, ribbonMat);
  knot.scale.set(1.18, 0.96, 0.95);
  bowGroup.add(knot);

  for (const dir of [-1, 1]) {
    const loopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(dir * 0.38, 0.25, 0.14),
      new THREE.Vector3(dir * 0.60, 0.02, 0.10),
      new THREE.Vector3(dir * 0.36, -0.19, 0.06),
      new THREE.Vector3(0, -0.02, 0),
    ]);
    const loopGeo = trackGeo(createRibbonStripGeometry(loopCurve, 22, 0.155));
    const loopMesh = new THREE.Mesh(loopGeo, ribbonMat);
    bowGroup.add(loopMesh);

    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(dir * 0.04, -0.04, 0.02),
      new THREE.Vector3(dir * 0.18, -0.40, 0.12),
      new THREE.Vector3(dir * 0.34, -0.78, 0.06),
      new THREE.Vector3(dir * 0.44, -1.10, 0.14),
    ]);
    const tailGeo = trackGeo(createRibbonStripGeometry(tailCurve, 18, 0.13));
    const tailMesh = new THREE.Mesh(tailGeo, ribbonMat);
    bowGroup.add(tailMesh);
  }

  root.add(bowGroup);

  root.position.y = 0.04;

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
