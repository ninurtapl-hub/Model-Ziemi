import * as THREE from 'three';
import type { ExtendedDisk3DFrame } from '../obliczKlatkeDysku3D';
import { R_DISK } from '../wspolneDysku3D';

/**
 * 1. BRYŁA I (Torus Rogowy 4,25 × 4,25, ρ ∈ [0, 8,50]) — OŚ HORYZONTU ASC–DSC:
 *    Wyznacza parę czystych okręgów tworzących Torusa Rogowego stycznych w Biegunie (0, 0, 0)
 *    wzdłuż osi ASC–DSC oraz analityczny przekrój horyzontu.
 */
export function sampleAscDscHornTorusCircles3D(
  frame: ExtendedDisk3DFrame,
  segments = 144
): {
  obliqueSectionLoop: THREE.Vector3[];
  ascGeneratorCircle: THREE.Vector3[];
  dscGeneratorCircle: THREE.Vector3[];
  ascWorldHorizonPt: THREE.Vector3;
  dscWorldHorizonPt: THREE.Vector3;
  ascAzimuthAngleCCW: number;
} {
  const ascEclDir = frame.evalEclipticDirectionWorld(frame.ascLonVal);
  const ascHoriz = new THREE.Vector3(ascEclDir.x, 0, ascEclDir.z);
  if (ascHoriz.lengthSq() < 1e-10) ascHoriz.copy(frame.uEast);
  else ascHoriz.normalize();

  const eastHinge = frame.uEast.clone().normalize();
  const horizonSlopeUnit = new THREE.Vector3()
    .crossVectors(frame.observerHorizonNormalCel, eastHinge)
    .normalize();

  const obliqueSectionLoop: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const th = (i / segments) * Math.PI * 2;
    const dir = new THREE.Vector3()
      .addScaledVector(eastHinge, Math.cos(th))
      .addScaledVector(horizonSlopeUnit, Math.sin(th))
      .normalize();
    const cosElev = Math.hypot(dir.x, dir.z);
    const rHit = R_DISK * cosElev;
    obliqueSectionLoop.push(dir.multiplyScalar(rHit));
  }

  const ascAzimuthAngleCCW = Math.atan2(-ascHoriz.z, ascHoriz.x);
  const ascWorldHorizonPt = ascHoriz.clone().multiplyScalar(R_DISK);
  const dscWorldHorizonPt = ascHoriz.clone().multiplyScalar(-R_DISK);

  // Para okręgów tworzących Torusa Rogowego (4,25 × 4,25) stycznych w Biegunie (0, 0, 0) wzdłuż osi ASC–DSC:
  const ascGeneratorCircle: THREE.Vector3[] = [];
  const dscGeneratorCircle: THREE.Vector3[] = [];
  const rHorn = R_DISK * 0.5;
  const cAsc = ascHoriz.clone().multiplyScalar(rHorn);
  const cDsc = ascHoriz.clone().multiplyScalar(-rHorn);
  const worldUp = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= segments; i++) {
    const th = (i / segments) * Math.PI * 2;
    const ct = Math.cos(th);
    const st = Math.sin(th);
    ascGeneratorCircle.push(
      cAsc.clone().addScaledVector(ascHoriz, rHorn * ct).addScaledVector(worldUp, rHorn * st)
    );
    dscGeneratorCircle.push(
      cDsc.clone().addScaledVector(ascHoriz, -rHorn * ct).addScaledVector(worldUp, rHorn * st)
    );
  }

  return {
    obliqueSectionLoop,
    ascGeneratorCircle,
    dscGeneratorCircle,
    ascWorldHorizonPt,
    dscWorldHorizonPt,
    ascAzimuthAngleCCW,
  };
}
