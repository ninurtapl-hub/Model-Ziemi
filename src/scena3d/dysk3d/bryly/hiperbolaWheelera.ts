import * as THREE from 'three';
import { OBLIQUITY_RAD, R_SPINDLE_EQUATOR } from '../../../narzedzia/wysokosciLeja';
import {
  INV_PHI,
  INV_PHI2,
  INV_PHI3,
  PHI,
  WHEELER_TAN_18,
} from '../../../narzedzia/stalePrzekrojuZlotegoPodzialu';
import {
  WHEELER_DIELECTRIC_HALF_TAN,
  WHEELER_HYPERBOLA_A,
  WHEELER_HYPERBOLA_TOP_R,
  WHEELER_HYPERBOLA_Y_MAX,
  WHEELER_JET_Y_TOP,
  evalWheelerAsymptoticCone36Radius,
  evalWheelerErgosphereChaliceRadius,
  evalWheelerJetRadius,
} from './staleBryl';

/**
 * Buduje kompletną POTRÓJNĄ HIPERBOLOIDĘ KENA WHEELERA schodzącą do ZERA (0, 0, 0) na biegunie
 * i wpadającą aż do Zewnętrznej Ergosfery (±20,40 wokół planet zewnętrznych),
 * wraz ze SPRZĘŻONĄ PROSTOPADŁĄ HIPERBOLĄ DIELEKTRYCZNĄ rozchodzącą się wzdłuż Płaszczyzny Bezwładności
 * pod złotymi kątami Wheelera (±18° = 36° oraz ±10,623° = 21,246°, 137,5077° = Złoty Kąt!).
 */
export function buildExactWheelerHyperboloidWithCones(
  centerXZ: THREE.Vector3,
  rotY: number,
  opacityScale = 1.0,
  tiltQuat?: THREE.Quaternion,
  horoscopeTiltQuat?: THREE.Quaternion
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(centerXZ.x, 0, centerXZ.z);

  const uAxis = new THREE.Vector3(0, 1, 0);
  if (tiltQuat) {
    uAxis.applyQuaternion(tiltQuat).normalize();
  }
  // Hiperboloida jest WSPÓŁOSIOWA z ergosferą φ³: ta sama oś wiru (tiltQuat · Y) i te same okręgi
  // prostopadłe do osi (tiltQuat · X, tiltQuat · −Z).
  void horoscopeTiltQuat;
  void OBLIQUITY_RAD;
  const axisQuat = tiltQuat ?? new THREE.Quaternion();
  const e1 = new THREE.Vector3(1, 0, 0).applyQuaternion(axisQuat).normalize();
  const e2 = new THREE.Vector3(0, 0, -1).applyQuaternion(axisQuat).normalize();

  const pushAxialPt = (arr: number[], hVal: number, rVal: number, ang: number) => {
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    arr.push(
      uAxis.x * hVal + e1.x * rVal * ca + e2.x * rVal * sa,
      uAxis.y * hVal + e1.y * rVal * ca + e2.y * rVal * sa,
      uAxis.z * hVal + e1.z * rVal * ca + e2.z * rVal * sa
    );
  };

  const yErgoTop = WHEELER_HYPERBOLA_Y_MAX;
  const yJetTop = WHEELER_JET_Y_TOP;
  const yPhiMid = R_SPINDLE_EQUATOR * PHI;
  const meridianCount = 20;
  const ySteps = 48;

  const innerJetCoords: number[] = [];
  const mainErgoCoords: number[] = [];
  const asymptoticConeCoords: number[] = [];
  const rulingCoords: number[] = [];
  const conjugateDielectricCoords: number[] = [];

  const rTop = WHEELER_HYPERBOLA_TOP_R;
  const halfTwistRad = Math.acos(THREE.MathUtils.clamp(WHEELER_HYPERBOLA_A / rTop, -1, 1));

  for (let m = 0; m < meridianCount; m++) {
    const th = (m / meridianCount) * Math.PI * 2 + rotY;
    const c = Math.cos(th);
    const s = Math.sin(th);

    for (let k = 0; k < ySteps; k++) {
      const u0 = k / ySteps;
      const u1 = (k + 1) / ySteps;

      // 1) Wewnętrzny lej dośrodkowy ±18° (36°) od samego Bieguna (0,0,0) aż do przebicia kielicha fioletowego torusa:
      const yJA = yJetTop * u0;
      const yJB = yJetTop * u1;
      const rJetA = evalWheelerJetRadius(yJA);
      const rJetB = evalWheelerJetRadius(yJB);
      if (m % 2 === 0) {
        pushAxialPt(innerJetCoords, yJA, rJetA, th);
        pushAxialPt(innerJetCoords, yJB, rJetB, th);
        pushAxialPt(innerJetCoords, -yJA, rJetA, th);
        pushAxialPt(innerJetCoords, -yJB, rJetB, th);
      }

      // 2) Główna szeroka hiperboloida Kena Wheelera: od -yErgoTop przez talię Złotego Koła Podbiegunowego Pn. do +yErgoTop:
      const yH0 = -yErgoTop + 2 * yErgoTop * u0;
      const yH1 = -yErgoTop + 2 * yErgoTop * u1;
      const rH0 = evalWheelerErgosphereChaliceRadius(yH0);
      const rH1 = evalWheelerErgosphereChaliceRadius(yH1);
      pushAxialPt(mainErgoCoords, yH0, rH0, th);
      pushAxialPt(mainErgoCoords, yH1, rH1, th);

      // 3) Prostopadła (sprzężona) hiperbola dielektryczna rozchodząca się wzdłuż Płaszczyzny Bezwładności y = 0:
      if (m % 2 === 0) {
        const rho0 = yPhiMid * u0;
        const rho1 = yPhiMid * u1;
        const zDiel0 =
          rho0 * (WHEELER_DIELECTRIC_HALF_TAN + (WHEELER_TAN_18 - WHEELER_DIELECTRIC_HALF_TAN) * u0);
        const zDiel1 =
          rho1 * (WHEELER_DIELECTRIC_HALF_TAN + (WHEELER_TAN_18 - WHEELER_DIELECTRIC_HALF_TAN) * u1);
        conjugateDielectricCoords.push(rho0 * c, zDiel0, -rho0 * s, rho1 * c, zDiel1, -rho1 * s);
        conjugateDielectricCoords.push(rho0 * c, -zDiel0, -rho0 * s, rho1 * c, -zDiel1, -rho1 * s);
      }
    }

    // 4) Prosty stożek asymptotyczny X (±36° = 72°) przechodzący ŚCIŚLE PRZEZ BIEGUN PÓŁNOCNY (0, 0, 0):
    if (m % 2 === 0) {
      const rConeTop = evalWheelerAsymptoticCone36Radius(yErgoTop);
      pushAxialPt(asymptoticConeCoords, -yErgoTop, rConeTop, th + Math.PI);
      pushAxialPt(asymptoticConeCoords, yErgoTop, rConeTop, th);
    }

    // 5) Matematycznie dokładne proste tworzące (struny) hiperboloidy jednopowłokowej styczne do Koła Podbiegunowego Pn.:
    if (m % 2 === 0) {
      pushAxialPt(rulingCoords, -yErgoTop, rTop, th - halfTwistRad);
      pushAxialPt(rulingCoords, yErgoTop, rTop, th + halfTwistRad);
    }
  }

  // Pierścień talii szerokiej hiperboli na Złotym Kole Podbiegunowym Północnym (y = 0, r = 1/φ⁴ · R = 1,240133)
  const ringSegs = 84;
  for (let i = 0; i < ringSegs; i++) {
    const a0 = (i / ringSegs) * Math.PI * 2;
    const a1 = ((i + 1) / ringSegs) * Math.PI * 2;
    pushAxialPt(mainErgoCoords, 0, WHEELER_HYPERBOLA_A, a0);
    pushAxialPt(mainErgoCoords, 0, WHEELER_HYPERBOLA_A, a1);
  }

  // Złote pierścienie równoleżnikowe na szerokiej hiperboli, stożku asymptotycznym ±36° i wewnętrznym wirze ±18°
  const goldenFracs = [INV_PHI3, INV_PHI2, INV_PHI, 0.82, 1.0];
  for (const gf of goldenFracs) {
    const hVal = yErgoTop * gf;
    const rMain = evalWheelerErgosphereChaliceRadius(hVal);
    const hJet = yJetTop * gf;
    const rJet = evalWheelerJetRadius(hJet);

    for (const signY of [1, -1]) {
      for (let i = 0; i < ringSegs; i++) {
        const a0 = (i / ringSegs) * Math.PI * 2;
        const a1 = ((i + 1) / ringSegs) * Math.PI * 2;
        pushAxialPt(mainErgoCoords, signY * hVal, rMain, a0);
        pushAxialPt(mainErgoCoords, signY * hVal, rMain, a1);
        if (gf === INV_PHI || gf === 1.0) {
          pushAxialPt(innerJetCoords, signY * hJet, rJet, a0);
          pushAxialPt(innerJetCoords, signY * hJet, rJet, a1);
        }
        if (gf === 1.0) {
          const rConeTop = evalWheelerAsymptoticCone36Radius(yErgoTop);
          pushAxialPt(asymptoticConeCoords, signY * yErgoTop, rConeTop, a0);
          pushAxialPt(asymptoticConeCoords, signY * yErgoTop, rConeTop, a1);
        }
      }
    }
  }

  for (const gf of [INV_PHI, 1.0]) {
    const rhoD = yPhiMid * gf;
    const zD = rhoD * (WHEELER_DIELECTRIC_HALF_TAN + (WHEELER_TAN_18 - WHEELER_DIELECTRIC_HALF_TAN) * gf);
    for (const signY of [1, -1]) {
      for (let i = 0; i < ringSegs; i++) {
        const a0 = (i / ringSegs) * Math.PI * 2;
        const a1 = ((i + 1) / ringSegs) * Math.PI * 2;
        conjugateDielectricCoords.push(
          rhoD * Math.cos(a0), signY * zD, -rhoD * Math.sin(a0),
          rhoD * Math.cos(a1), signY * zD, -rhoD * Math.sin(a1)
        );
      }
    }
  }

  const addSegs = (arr: number[], color: number, op: number) => {
    if (arr.length === 0) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    group.add(
      new THREE.LineSegments(
        g,
        new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: THREE.MathUtils.clamp(op * opacityScale, 0.04, 0.85),
          depthWrite: false,
        })
      )
    );
  };

  addSegs(innerJetCoords, 0x2dd4bf, 0.28);
  addSegs(mainErgoCoords, 0x38bdf8, 0.40);
  addSegs(asymptoticConeCoords, 0xfde047, 0.30);
  addSegs(rulingCoords, 0xfef08a, 0.14);
  addSegs(conjugateDielectricCoords, 0x7dd3fc, 0.22);

  return group;
}
