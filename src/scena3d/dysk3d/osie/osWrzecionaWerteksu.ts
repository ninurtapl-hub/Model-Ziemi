import * as THREE from 'three';
import type { ExtendedDisk3DFrame } from '../obliczKlatkeDysku3D';
import {
  ORTHO_HORN_MAJOR_R,
  ORTHO_SPINDLE_VX_MAJOR_R,
  ORTHO_SPINDLE_VX_TUBE_R,
  PHI_POLAR_DONUT_R,
  PHI_POLAR_DONUT_RTUBE,
  PHI_POLAR_DONUT_Y,
} from '../bryly/staleBryl';

/**
 * Rzutuje dowolny kierunek jednostkowy ze środka (0, 0, 0) na pochyloną powłokę Bryły II (4,7516 × 9,0016).
 */
export function evalRayHitOnGoldenSpindleTorus(
  dirUnit: THREE.Vector3,
  tiltQuat?: THREE.Quaternion
): THREE.Vector3 {
  const localDir = dirUnit.clone().normalize();
  if (tiltQuat) {
    const invTilt = tiltQuat.clone().invert();
    localDir.applyQuaternion(invTilt);
  }
  const cosElev = Math.hypot(localDir.x, localDir.z);
  const bHalf = ORTHO_SPINDLE_VX_MAJOR_R * cosElev;
  const c =
    ORTHO_SPINDLE_VX_MAJOR_R * ORTHO_SPINDLE_VX_MAJOR_R -
    ORTHO_SPINDLE_VX_TUBE_R * ORTHO_SPINDLE_VX_TUBE_R;
  const tHit = bHalf + Math.sqrt(Math.max(0, bHalf * bHalf - c));
  const hitPt = localDir.multiplyScalar(tHit);
  if (tiltQuat) {
    hitPt.applyQuaternion(tiltQuat);
  }
  return hitPt;
}

/**
 * 2. BRYŁA II (Torus Wrzecionowy ze Złotego Podziału 4,7516 × 9,0016 z równikową „cytryną” ρ = 4,25):
 *    Wyznacza PEŁNĄ PARĘ CZERWONYCH OKRĘGÓW TWORZĄCYCH OSI WERTEKSU (VX–AVX — Werteks = Wir)
 *    dokładnie jak w przekroju 2D złotego podziału.
 */
export function sampleVxAvxSpindleTorusCircles3D(
  frame: ExtendedDisk3DFrame,
  vxLonDeg: number,
  segments = 144
): {
  primeVerticalWestCircle: THREE.Vector3[];
  primeVerticalEastCircle: THREE.Vector3[];
  upperPolarWestRedCircle: THREE.Vector3[];
  upperPolarEastRedCircle: THREE.Vector3[];
  lowerPolarWestBlueCircle: THREE.Vector3[];
  lowerPolarEastBlueCircle: THREE.Vector3[];
  complementaryOuterLoop: THREE.Vector3[];
  complementaryLemonLoop: THREE.Vector3[];
  eclipticTraceOnSolidII: THREE.Vector3[];
  vxSurfaceHit: THREE.Vector3;
  avxSurfaceHit: THREE.Vector3;
} {
  const vxDir = frame.evalEclipticDirectionWorld(vxLonDeg);
  const invTilt = frame.tiltQuat.clone().invert();

  const axisUpInVxSheet = frame.observerAxisUnit.clone().normalize();
  const vxPlaneDir = vxDir
    .clone()
    .addScaledVector(axisUpInVxSheet, -vxDir.dot(axisUpInVxSheet));
  if (vxPlaneDir.lengthSq() < 1e-10) {
    vxPlaneDir.copy(vxDir);
  }
  vxPlaneDir.normalize();

  const primeVerticalWestCircle: THREE.Vector3[] = [];
  const primeVerticalEastCircle: THREE.Vector3[] = [];
  const upperPolarWestRedCircle: THREE.Vector3[] = [];
  const upperPolarEastRedCircle: THREE.Vector3[] = [];
  const lowerPolarWestBlueCircle: THREE.Vector3[] = [];
  const lowerPolarEastBlueCircle: THREE.Vector3[] = [];

  const cVx = vxPlaneDir.clone().multiplyScalar(ORTHO_SPINDLE_VX_MAJOR_R);
  const cAvx = vxPlaneDir.clone().multiplyScalar(-ORTHO_SPINDLE_VX_MAJOR_R);

  const cPolarUpVx = vxPlaneDir
    .clone()
    .multiplyScalar(PHI_POLAR_DONUT_R)
    .addScaledVector(axisUpInVxSheet, PHI_POLAR_DONUT_Y);
  const cPolarUpAvx = vxPlaneDir
    .clone()
    .multiplyScalar(-PHI_POLAR_DONUT_R)
    .addScaledVector(axisUpInVxSheet, PHI_POLAR_DONUT_Y);
  const cPolarDnVx = vxPlaneDir
    .clone()
    .multiplyScalar(PHI_POLAR_DONUT_R)
    .addScaledVector(axisUpInVxSheet, -PHI_POLAR_DONUT_Y);
  const cPolarDnAvx = vxPlaneDir
    .clone()
    .multiplyScalar(-PHI_POLAR_DONUT_R)
    .addScaledVector(axisUpInVxSheet, -PHI_POLAR_DONUT_Y);

  for (let i = 0; i <= segments; i++) {
    const th = (i / segments) * Math.PI * 2;
    const ct = Math.cos(th);
    const st = Math.sin(th);

    primeVerticalWestCircle.push(
      cVx
        .clone()
        .addScaledVector(vxPlaneDir, ORTHO_SPINDLE_VX_TUBE_R * ct)
        .addScaledVector(axisUpInVxSheet, ORTHO_SPINDLE_VX_TUBE_R * st)
    );
    primeVerticalEastCircle.push(
      cAvx
        .clone()
        .addScaledVector(vxPlaneDir, -ORTHO_SPINDLE_VX_TUBE_R * ct)
        .addScaledVector(axisUpInVxSheet, ORTHO_SPINDLE_VX_TUBE_R * st)
    );

    upperPolarWestRedCircle.push(
      cPolarUpVx
        .clone()
        .addScaledVector(vxDir, PHI_POLAR_DONUT_RTUBE * ct)
        .addScaledVector(axisUpInVxSheet, PHI_POLAR_DONUT_RTUBE * st)
    );
    upperPolarEastRedCircle.push(
      cPolarUpAvx
        .clone()
        .addScaledVector(vxDir, -PHI_POLAR_DONUT_RTUBE * ct)
        .addScaledVector(axisUpInVxSheet, PHI_POLAR_DONUT_RTUBE * st)
    );
    lowerPolarWestBlueCircle.push(
      cPolarDnVx
        .clone()
        .addScaledVector(vxDir, PHI_POLAR_DONUT_RTUBE * ct)
        .addScaledVector(axisUpInVxSheet, PHI_POLAR_DONUT_RTUBE * st)
    );
    lowerPolarEastBlueCircle.push(
      cPolarDnAvx
        .clone()
        .addScaledVector(vxDir, -PHI_POLAR_DONUT_RTUBE * ct)
        .addScaledVector(axisUpInVxSheet, PHI_POLAR_DONUT_RTUBE * st)
    );
  }

  const absPhiRad = Math.abs(frame.phiRad);
  const merPerp = frame.mcFloorDirXZ
    .clone()
    .addScaledVector(vxDir, -frame.mcFloorDirXZ.dot(vxDir));
  if (merPerp.lengthSq() < 1e-8) {
    merPerp.copy(frame.uNorth).addScaledVector(vxDir, -frame.uNorth.dot(vxDir));
  }
  merPerp.normalize();

  const poleSym = new THREE.Vector3()
    .addScaledVector(merPerp, Math.cos(absPhiRad))
    .addScaledVector(axisUpInVxSheet, Math.sin(absPhiRad))
    .normalize();

  const complementaryOuterLoop: THREE.Vector3[] = [];
  const complementaryLemonLoop: THREE.Vector3[] = [];
  const cConst =
    ORTHO_SPINDLE_VX_MAJOR_R * ORTHO_SPINDLE_VX_MAJOR_R -
    ORTHO_SPINDLE_VX_TUBE_R * ORTHO_SPINDLE_VX_TUBE_R;

  for (let i = 0; i <= segments; i++) {
    const th = (i / segments) * Math.PI * 2;
    const worldDir = new THREE.Vector3()
      .addScaledVector(vxDir, Math.cos(th))
      .addScaledVector(poleSym, Math.sin(th))
      .normalize();
    const localDir = worldDir.clone().applyQuaternion(invTilt);
    const cosElev = Math.hypot(localDir.x, localDir.z);
    const bOut = ORTHO_SPINDLE_VX_MAJOR_R * cosElev;
    const disc = Math.max(0, bOut * bOut - cConst);
    const sqrtDisc = Math.sqrt(disc);
    const rOut = bOut + sqrtDisc;
    const rIn = Math.max(0, -bOut + sqrtDisc);
    complementaryOuterLoop.push(
      localDir.clone().multiplyScalar(rOut).applyQuaternion(frame.tiltQuat)
    );
    complementaryLemonLoop.push(
      localDir.clone().multiplyScalar(rIn).applyQuaternion(frame.tiltQuat)
    );
  }

  const eclipticTraceOnSolidII: THREE.Vector3[] = [];
  const traceSteps = 144;
  for (let i = 0; i < traceSteps; i++) {
    const dir = frame.evalEclipticDirectionWorld((i / traceSteps) * 360);
    eclipticTraceOnSolidII.push(evalRayHitOnGoldenSpindleTorus(dir, frame.tiltQuat));
  }

  const vxOuterTip = vxPlaneDir
    .clone()
    .multiplyScalar(ORTHO_SPINDLE_VX_MAJOR_R + ORTHO_SPINDLE_VX_TUBE_R);
  const avxOuterTip = vxPlaneDir
    .clone()
    .multiplyScalar(-(ORTHO_SPINDLE_VX_MAJOR_R + ORTHO_SPINDLE_VX_TUBE_R));
  void ORTHO_HORN_MAJOR_R;

  return {
    primeVerticalWestCircle,
    primeVerticalEastCircle,
    upperPolarWestRedCircle,
    upperPolarEastRedCircle,
    lowerPolarWestBlueCircle,
    lowerPolarEastBlueCircle,
    complementaryOuterLoop,
    complementaryLemonLoop,
    eclipticTraceOnSolidII,
    vxSurfaceHit: vxOuterTip,
    avxSurfaceHit: avxOuterTip,
  };
}
