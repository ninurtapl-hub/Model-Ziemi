import * as THREE from 'three';
import {
  M3Config,
  M3_CONFIG,
  evalEclipticAnchorOnTiltedKerrBubble,
  sampleClosedToroidalMeridianWorld,
} from '../../../narzedzia/odwzorowanieTrojdzielneKerra';
import type { ExtendedDisk3DFrame } from '../obliczKlatkeDysku3D';
import {
  WHEELER_HYPERBOLA_Y_MAX,
  evalWheelerErgosphereChaliceRadius,
} from '../bryly/staleBryl';

/**
 * 3. BRYŁA III (Potrójna Hiperboloida Wheelera + Zewnętrzna Bańka 24,225) — OŚ MC–IC:
 *    Prowadzi pełne trójwymiarowe hiperboliczne ramiona południka MC–IC od dolnego kielicha Dołowania IC
 *    przez ścisłe ZERO (0, 0, 0) na biegunie aż do szczytu Górnej Tarczy Horoskopu MC.
 */
export function sampleMcIcHyperboloidAndKerrMeridian3D(
  frame: ExtendedDisk3DFrame,
  cfg: M3Config = M3_CONFIG,
  segments = 96
): {
  upperMcHyperbolaLeft: THREE.Vector3[];
  upperMcHyperbolaRight: THREE.Vector3[];
  lowerIcHyperbolaLeft: THREE.Vector3[];
  lowerIcHyperbolaRight: THREE.Vector3[];
  upperCulminationCircle: THREE.Vector3[];
  lowerAntiCulminationCircle: THREE.Vector3[];
  kerrMeridianSouthLoop: THREE.Vector3[];
  kerrMeridianNorthLoop: THREE.Vector3[];
} {
  const yMax = WHEELER_HYPERBOLA_Y_MAX;
  const icLonVal = (frame.mcLonVal + 180) % 360;

  const axis = frame.observerAxisUnit.clone().normalize();
  const p1 = new THREE.Vector3(1, 0, 0).applyQuaternion(frame.tiltQuat).normalize();
  const p2 = new THREE.Vector3(0, 0, -1).applyQuaternion(frame.tiltQuat).normalize();
  const perpDirOfLon = (lonDeg: number): THREE.Vector3 => {
    const d = frame.evalEclipticDirectionWorld(lonDeg).clone();
    d.addScaledVector(axis, -d.dot(axis));
    return d.lengthSq() > 1e-10 ? d.normalize() : p1.clone();
  };
  const dirMc = perpDirOfLon(frame.mcLonVal);
  const dirIc = dirMc.clone().negate();
  const axialPt = (h: number, r: number, dir: THREE.Vector3) =>
    axis.clone().multiplyScalar(h).addScaledVector(dir, r);

  const upperMcHyperbolaRight: THREE.Vector3[] = [];
  const upperMcHyperbolaLeft: THREE.Vector3[] = [];
  const lowerIcHyperbolaLeft: THREE.Vector3[] = [];
  const lowerIcHyperbolaRight: THREE.Vector3[] = [];

  const halfSegs = Math.max(36, Math.floor(segments / 2));
  upperMcHyperbolaRight.push(axialPt(0, 0, dirMc));
  upperMcHyperbolaLeft.push(axialPt(0, 0, dirIc));
  lowerIcHyperbolaLeft.push(axialPt(0, 0, dirIc));
  lowerIcHyperbolaRight.push(axialPt(0, 0, dirMc));
  for (let i = 0; i <= halfSegs; i++) {
    const h = (yMax * i) / halfSegs;
    const rho = evalWheelerErgosphereChaliceRadius(h);
    upperMcHyperbolaRight.push(axialPt(h, rho, dirMc));
    upperMcHyperbolaLeft.push(axialPt(h, rho, dirIc));
    lowerIcHyperbolaLeft.push(axialPt(-h, rho, dirIc));
    lowerIcHyperbolaRight.push(axialPt(-h, rho, dirMc));
  }

  const rimR = evalWheelerErgosphereChaliceRadius(yMax);
  const upperCulminationCircle: THREE.Vector3[] = [];
  const lowerAntiCulminationCircle: THREE.Vector3[] = [];
  const ringSegs = 96;
  for (let i = 0; i < ringSegs; i++) {
    const a = (i / ringSegs) * Math.PI * 2;
    const dir = p1.clone().multiplyScalar(Math.cos(a)).addScaledVector(p2, Math.sin(a));
    upperCulminationCircle.push(axialPt(yMax, rimR, dir));
    lowerAntiCulminationCircle.push(axialPt(-yMax, rimR, dir));
  }

  const mcAnchor = evalEclipticAnchorOnTiltedKerrBubble(
    frame.mcLonVal,
    frame.tiltQuat,
    frame.horoscopeTiltQuat,
    0,
    cfg
  );
  const icAnchor = evalEclipticAnchorOnTiltedKerrBubble(
    icLonVal,
    frame.tiltQuat,
    frame.horoscopeTiltQuat,
    0,
    cfg
  );

  const southLoop = sampleClosedToroidalMeridianWorld(
    mcAnchor.psiLocal,
    frame.tiltQuat,
    0,
    40,
    64,
    cfg
  );
  const northLoop = sampleClosedToroidalMeridianWorld(
    icAnchor.psiLocal,
    frame.tiltQuat,
    0,
    40,
    64,
    cfg
  );

  return {
    upperMcHyperbolaLeft,
    upperMcHyperbolaRight,
    lowerIcHyperbolaLeft,
    lowerIcHyperbolaRight,
    upperCulminationCircle,
    lowerAntiCulminationCircle,
    kerrMeridianSouthLoop: southLoop.outerPts,
    kerrMeridianNorthLoop: northLoop.outerPts,
  };
}
