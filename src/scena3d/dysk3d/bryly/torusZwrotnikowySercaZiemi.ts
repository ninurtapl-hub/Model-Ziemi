import * as THREE from 'three';
import { buildHornTorusAssembly } from '../pomocnikiTrzyD';
import {
  DISK3D_HEART_NODE,
  PHI_YELLOW_TROPIC_R,
  PHI_YELLOW_TROPIC_RTUBE,
} from './staleBryl';

export function buildSerceZiemiTropicAssembly(
  centerXZ: THREE.Vector3,
  rotY: number,
  opacityScale: number
): THREE.Group {
  const wrap = new THREE.Group();
  const yellowTorus = buildHornTorusAssembly({
    centerXZ,
    rotY,
    majorR: PHI_YELLOW_TROPIC_R,
    tubeRX: PHI_YELLOW_TROPIC_RTUBE,
    tubeRY: PHI_YELLOW_TROPIC_RTUBE,
    uSegs: 72,
    vSegs: 40,
    meridianCount: 20,
    parallelCount: 10,
    shellColor: 0xf59e0b,
    gridColor: 0xfacc15,
    coreColor: 0xfbbf24,
    shellOpacity: 0.08,
    gridOpacity: THREE.MathUtils.clamp(0.38 * opacityScale, 0.06, 0.88),
    showShell: false,
    shellMaterialMode: 'basic',
    coreStyle: 'none',
    vLineSteps: 48,
    uLineStepsFull: 96,
  });
  yellowTorus.position.y = DISK3D_HEART_NODE.y;
  wrap.add(yellowTorus);

  const heartRingPts: THREE.Vector3[] = [];
  const segs = 64;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    heartRingPts.push(
      new THREE.Vector3(
        centerXZ.x + DISK3D_HEART_NODE.rho * Math.cos(a),
        DISK3D_HEART_NODE.y,
        centerXZ.z - DISK3D_HEART_NODE.rho * Math.sin(a)
      )
    );
  }
  const heartLoop = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(heartRingPts),
    new THREE.LineBasicMaterial({
      color: 0xfb7185,
      transparent: true,
      opacity: THREE.MathUtils.clamp(0.86 * opacityScale, 0.25, 0.98),
    })
  );
  wrap.add(heartLoop);
  return wrap;
}
