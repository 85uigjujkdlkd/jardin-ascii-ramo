import * as THREE from 'three';

interface PetalState {
  baseX: number;
  baseZ: number;
  y: number;
  fallSpeed: number;
  swayAmpX: number;
  swayAmpZ: number;
  swayFreq: number;
  phase: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  rotSpeedX: number;
  rotSpeedY: number;
  rotSpeedZ: number;
  scale: number;
}

export interface FallingPetalsSystem {
  mesh: THREE.InstancedMesh;
  update: (dt: number, elapsed: number, reducedMotion: boolean) => void;
  getVisibleCount: () => number;
  dispose: () => void;
}

const PETAL_PALETTE = [
  '#ffa6bc',
  '#f78ca6',
  '#ffc2d4',
  '#f098b4',
  '#f9b0c4',
  '#e6a8d6',
];

/**
 * Lightweight curved falling-petal geometry shared by all instanced particles.
 */
function createFallingPetalGeometry(): THREE.BufferGeometry {
  const segU = 4;
  const segV = 5;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const width = Math.sin(v * Math.PI) * 0.11;
    const y = (v - 0.5) * 0.18;
    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1;
      const x = u * width;
      const z = (u * u - 0.5) * 0.03 + Math.sin(v * Math.PI) * 0.024;
      positions.push(x, y, z);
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
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a GPU-instanced falling petal particle system (THREE.InstancedMesh)
 * whose physics run continuously and independently of page scroll state.
 */
export function createFallingPetalsSystem(count: number = 48): FallingPetalsSystem {
  const geometry = createFallingPetalGeometry();
  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    emissive: new THREE.Color('#f08ca4'),
    emissiveIntensity: 0.65,
    roughness: 0.4,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;

  const yTop = 3.8;
  const yBottom = -3.6;
  const states: PetalState[] = [];
  const color = new THREE.Color();

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 1.45 + rand() * 2.55;
    const baseX = Math.cos(angle) * radius * 1.25;
    // Keep Z bounded so petals never fly awkwardly close to the camera lens
    const baseZ = Math.sin(angle) * Math.min(radius * 0.55, 1.85);

    states.push({
      baseX,
      baseZ,
      y: THREE.MathUtils.lerp(yBottom, yTop, rand()),
      fallSpeed: 0.36 + rand() * 0.36,
      swayAmpX: 0.22 + rand() * 0.38,
      swayAmpZ: 0.12 + rand() * 0.22,
      swayFreq: 0.68 + rand() * 0.85,
      phase: rand() * Math.PI * 2,
      rotX: rand() * Math.PI * 2,
      rotY: rand() * Math.PI * 2,
      rotZ: rand() * Math.PI * 2,
      rotSpeedX: (rand() - 0.5) * 1.8,
      rotSpeedY: (rand() - 0.5) * 1.5,
      rotSpeedZ: (rand() - 0.5) * 1.6,
      scale: 0.55 + rand() * 0.42,
    });

    color.set(PETAL_PALETTE[i % PETAL_PALETTE.length]);
    mesh.setColorAt(i, color);
  }

  if (mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }

  const dummy = new THREE.Object3D();
  let visibleCount = 0;

  const update = (dt: number, elapsed: number, reducedMotion: boolean) => {
    const motionScale = reducedMotion ? 0.12 : 1.0;
    const stepDt = dt * motionScale;
    let inFrame = 0;

    for (let i = 0; i < count; i++) {
      const p = states[i];

      p.y -= p.fallSpeed * stepDt;
      if (p.y < yBottom) {
        p.y = yTop + ((i * 0.19) % 0.5);
      }

      const swayTime = elapsed * motionScale;
      const x = p.baseX + Math.sin(swayTime * p.swayFreq + p.phase) * p.swayAmpX;
      const z = p.baseZ + Math.cos(swayTime * p.swayFreq * 0.74 + p.phase * 1.3) * p.swayAmpZ;

      p.rotX += p.rotSpeedX * stepDt;
      p.rotY += p.rotSpeedY * stepDt;
      p.rotZ += p.rotSpeedZ * stepDt;

      const topFade = THREE.MathUtils.smoothstep(yTop - p.y, 0, 0.7);
      const bottomFade = THREE.MathUtils.smoothstep(p.y - yBottom, 0, 0.7);
      const edgeScale = p.scale * topFade * bottomFade;

      if (p.y > -2.8 && p.y < 2.8 && Math.abs(x) < 4.2) {
        inFrame++;
      }

      dummy.position.set(x, p.y, z);
      dummy.rotation.set(p.rotX, p.rotY, p.rotZ);
      dummy.scale.setScalar(Math.max(edgeScale, 0.001));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    visibleCount = inFrame;
    mesh.instanceMatrix.needsUpdate = true;
  };

  update(0, 0, false);

  return {
    mesh,
    update,
    getVisibleCount: () => visibleCount,
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
