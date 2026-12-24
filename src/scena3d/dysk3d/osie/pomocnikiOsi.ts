import * as THREE from 'three';
import type { ExtendedDisk3DFrame } from '../obliczKlatkeDysku3D';
import { createArrowHead } from '../wspolneDysku3D';

export function addRimGimbalJointAndArrow(
  targetGroup: THREE.Group,
  frame: ExtendedDisk3DFrame,
  lonDeg: number,
  rInner: number,
  rOuter: number,
  arrowLen: number,
  headR: number,
  colorHex: number,
  opacity: number,
  axialHeight = 0
): THREE.Vector3 {
  const pIn =
    Math.abs(axialHeight) > 1e-5
      ? frame.evalAxialFlangePoint(axialHeight, rInner, lonDeg)
      : frame.evalTiltedHoroscopePoint(lonDeg, rInner, 0);
  const pTip =
    Math.abs(axialHeight) > 1e-5
      ? frame.evalAxialFlangePoint(axialHeight, rOuter + arrowLen + 0.16, lonDeg)
      : frame.evalTiltedHoroscopePoint(lonDeg, rOuter + arrowLen + 0.16, 0);
  const dir = pTip.clone().sub(pIn).normalize();

  const gimbalRing = new THREE.Mesh(
    new THREE.SphereGeometry(headR * 0.95, 14, 14),
    new THREE.MeshBasicMaterial({ color: colorHex })
  );
  gimbalRing.position.copy(pIn);

  targetGroup.add(
    gimbalRing,
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([pIn, pTip]),
      new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity })
    ),
    createArrowHead(pTip, dir, headR, arrowLen, colorHex, Math.min(1, opacity + 0.05))
  );
  return pIn;
}

/**
 * Rysuje geometryczny symbol Kena Wheelera ze schematu #3 widoku z góry (Werteks = Wir):
 *  - ⊕ (okrąg z krzyżem wysokiego ciśnienia dośrodkowego) dla Werteksu (VX),
 *  - ⊖ (okrąg z poprzeczką niskiego ciśnienia odśrodkowego) dla Antywerteksu (AVX).
 */
export function addWheelerVortexPolarityGlyph3D(
  targetGroup: THREE.Group,
  frame: ExtendedDisk3DFrame,
  lonDeg: number,
  centerRadius: number,
  isPlusVortex: boolean,
  colorHex: number,
  opacity: number
): void {
  const center = frame.evalTiltedHoroscopePoint(lonDeg, centerRadius, 0.025);
  const radDir = frame.evalEclipticDirectionWorld(lonDeg);
  const tanDir = new THREE.Vector3().crossVectors(frame.eclipticNormalUnit, radDir).normalize();
  const rGlyph = 0.28;

  const ringPts: THREE.Vector3[] = [];
  const segs = 28;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    ringPts.push(
      center
        .clone()
        .addScaledVector(radDir, rGlyph * Math.cos(a))
        .addScaledVector(tanDir, rGlyph * Math.sin(a))
    );
  }

  const barCoords: number[] = [];
  const tA = center.clone().addScaledVector(tanDir, -rGlyph * 0.74);
  const tB = center.clone().addScaledVector(tanDir, rGlyph * 0.74);
  barCoords.push(tA.x, tA.y, tA.z, tB.x, tB.y, tB.z);

  if (isPlusVortex) {
    const rA = center.clone().addScaledVector(radDir, -rGlyph * 0.74);
    const rB = center.clone().addScaledVector(radDir, rGlyph * 0.74);
    barCoords.push(rA.x, rA.y, rA.z, rB.x, rB.y, rB.z);
  }

  const barGeo = new THREE.BufferGeometry();
  barGeo.setAttribute('position', new THREE.Float32BufferAttribute(barCoords, 3));
  const mat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    depthWrite: false,
  });

  targetGroup.add(
    new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ringPts), mat),
    new THREE.LineSegments(barGeo, mat)
  );
}
