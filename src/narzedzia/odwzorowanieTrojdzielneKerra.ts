import * as THREE from 'three';
import {
  HOURGLASS_APEX_Y,
  HOURGLASS_NECK_Y,
  OBLIQUITY_RAD,
  R_SPINDLE_EQUATOR,
  R_SPINDLE_THROAT,
  WHEELER_PURPLE_CROWN_DOCK_R,
  WHEELER_PURPLE_CROWN_DOCK_Y,
} from './wysokosciLeja';

/**
 * Parametry środkowego (turkusowego) torusa wrzecionowego złożonego z idealnie RÓWNYCH OKRĘGÓW
 * w czystym złotym podziale (oś dynamicznie pochylana z obserwatorem):
 * - Wewnętrzne wrzeciono zakotwiczone dokładnie na Rancie Dysku Ziemi (rIn0 = 8,500000),
 * - Odsunięcie środka okręgu od osi: RT = ½φ · 8,50 ≈ 6,876644,
 * - Promień równego okręgu tworzącego: rTube = (1 + ½φ) · 8,50 ≈ 15,376644,
 * - Zewnętrzny równik środkowego torusa: RT + rTube = φ² · 8,50 ≈ 22,253289 (Obręcz Horoskopu Koła 3 spoczywa na 24,225),
 * - Gładkie przecięcie okręgów na osi pionowej: ±zSp = ±φ · 8,50 ≈ ±13,753289.
 */
const R_OUTER_EQ = 2.85 * 8.5; // 24,225 — promień wewnętrzny Obręczy Horoskopu (Koła 3)

const PHI_TRILOBE = (1 + Math.sqrt(5)) * 0.5; // 1,6180339887
const PHI2_TRILOBE = PHI_TRILOBE * PHI_TRILOBE; // 2,6180339887
const TRILOBE_PHI_R_EQ = R_SPINDLE_EQUATOR * PHI2_TRILOBE; // ≈ 22,253289 (8,50 · φ²)
const TRILOBE_PHI_RC = (TRILOBE_PHI_R_EQ - R_SPINDLE_EQUATOR) * 0.5; // ≈ 6,876644 (½φ · 8,50)
const TRILOBE_PHI_RTUBE = (TRILOBE_PHI_R_EQ + R_SPINDLE_EQUATOR) * 0.5; // ≈ 15,376644 ((1 + ½φ) · 8,50)
const TRILOBE_PHI_ZSP = R_SPINDLE_EQUATOR * PHI_TRILOBE; // ≈ 13,753289 (8,50 · φ)
const R_INNER_WAIST = R_SPINDLE_EQUATOR; // 8,500000 — dokładny Rant Dysku Ziemi
const SPINDLE_CIRCLE_RC = TRILOBE_PHI_RC;
const SPINDLE_CIRCLE_RTUBE = TRILOBE_PHI_RTUBE;
const SPINDLE_CROSS_Y = TRILOBE_PHI_ZSP;
const SPINDLE_CROSS_ALPHA = Math.acos(-SPINDLE_CIRCLE_RC / SPINDLE_CIRCLE_RTUBE);
/**
 * Ścisły kąt połówkowy precesji żyromagnetycznej Kena Wheelera:
 * 360° / φ³ ≈ 84,9845° (1), połowa = 42,4922°, kąt połówkowy od osi = 180° / (2 · φ³) ≈ 21,246118°
 * (łączy złoty kąt 137,507764° + 21,246118° + 21,246118° = 180,000000° z pentagramem 108°–36°–36°).
 */
export const WHEELER_OPTICAL_MAX_TILT_DEG = 180.0 / (2.0 * PHI_TRILOBE * PHI2_TRILOBE);
export const WHEELER_TILT_SMOOTH_EPS_DEG = 1.5;

/**
 * Gładka funkcja klasy C∞ pochylenia osi obserwatora względem szerokości geograficznej:
 * zastępuje niegładkie |lat| wyrażeniem sqrt(lat² + ε²) znormalizowanym tak, by
 * dokładnie zachodziło tilt(0°) = WHEELER_OPTICAL_MAX_TILT_DEG (~21,246118°) oraz tilt(±90°) = 0°.
 */
export function evalSmoothWheelerVortexTiltDeg(
  latDeg: number,
  maxTiltDeg = WHEELER_OPTICAL_MAX_TILT_DEG,
  epsDeg = WHEELER_TILT_SMOOTH_EPS_DEG
): number {
  const safeLat = THREE.MathUtils.clamp(Number.isFinite(latDeg) ? latDeg : 0, -90, 90);
  const eps2 = epsDeg * epsDeg;
  const maxNorm = Math.hypot(90.0, epsDeg) - epsDeg;
  const curNorm = Math.sqrt(safeLat * safeLat + eps2) - epsDeg;
  const frac = maxNorm > 1e-9 ? THREE.MathUtils.clamp(curNorm / maxNorm, 0, 1) : 0;
  return maxTiltDeg * (1.0 - frac);
}

const TRILOBE_PHI_ALPHA_MAX = Math.acos(-TRILOBE_PHI_RC / TRILOBE_PHI_RTUBE);
export const TRILOBE_PHI_KAPPA_IN = 0.085;
export const TRILOBE_PHI_KAPPA_OUT = R_OUTER_EQ / TRILOBE_PHI_R_EQ - 1.0; // ≈ 0,088603 (< 0,125 C∞, styk 24,225)

export const M3_CONFIG = {
  Rdysk: 8.5,
  kappaIn: 0.0,
  kappaHor: 0.0,
  kappaOut: 0.0,
  helicalTwistRad: 0.0,
  RT: SPINDLE_CIRCLE_RC, // 7,7875 — środek okręgu torusa wrzecionowego
  rIn0: R_INNER_WAIST, // 8,65 — wewnętrzne wrzeciono wokół Dysku Ziemi
  rT: SPINDLE_CIRCLE_RTUBE, // 16,4375 — promień równego okręgu torusa (wysokość 32,88 vs szerokość 48,45)
  zSp: SPINDLE_CROSS_Y, // ≈ 14,4756 — punkt gładkiego skrzyżowania okręgów na osi
  rHor0: 1.7242 * 8.5,
  zHor: 1.75 * 8.5,
  RZodiak: R_OUTER_EQ, // 24,225
  rThroatIn: R_SPINDLE_THROAT, // ~1,107 — kołnierz Pasa Planetoid / Ceres na ±15,00
  rThroatHor: R_SPINDLE_THROAT,
  rThroatOut: R_SPINDLE_THROAT,
  outerAlphaMax: SPINDLE_CROSS_ALPHA, // dokładny kąt skrzyżowania dwóch równych okręgów na osi (rho = 0, y = ±14,48)
  epsRad: OBLIQUITY_RAD,
};

export type M3Config = typeof M3_CONFIG;

/**
 * Konfiguracja Złotego Podziału + Trójdzielnego Wrzeciona Reuleaux (m = 3):
 * - Wewnętrzne wrzeciono stałej szerokości C∞ na rancie dysku (R_in = 8,50, bieguny ±8,50·φ ≈ ±13,753),
 * - Zewnętrzna bańka φ² (R_eq_baza = 8,50·φ² ≈ 22,253) z trzema gładkimi płatami m = 3,
 *   których zaokrąglone naroża (κ_out ≈ 0,0886 < 0,125) muskają stycznie Obręcz Horoskopu (24,225).
 */
export const M3_TRILOBE_PHI_CONFIG: M3Config = {
  Rdysk: R_SPINDLE_EQUATOR,
  kappaIn: TRILOBE_PHI_KAPPA_IN,
  kappaHor: 0.0,
  kappaOut: TRILOBE_PHI_KAPPA_OUT,
  helicalTwistRad: 0.0,
  RT: TRILOBE_PHI_RC,
  rIn0: R_SPINDLE_EQUATOR,
  rT: TRILOBE_PHI_RTUBE,
  zSp: TRILOBE_PHI_ZSP,
  rHor0: M3_CONFIG.rHor0,
  zHor: M3_CONFIG.zHor,
  RZodiak: R_OUTER_EQ,
  rThroatIn: R_SPINDLE_THROAT,
  rThroatHor: R_SPINDLE_THROAT,
  rThroatOut: R_SPINDLE_THROAT,
  outerAlphaMax: TRILOBE_PHI_ALPHA_MAX,
  epsRad: OBLIQUITY_RAD,
};

export function getActiveM3Config(trilobeReuleauxMode = false): M3Config {
  return trilobeReuleauxMode ? M3_TRILOBE_PHI_CONFIG : M3_CONFIG;
}

const SQRT3 = Math.sqrt(3);
const SQRT3_HALF = SQRT3 * 0.5;
const LOCAL_UP = new THREE.Vector3(0, 1, 0);

/**
 * Odwzorowanie prawoskrętnych współrzędnych równikowych (Xm, Ym, Zm)
 * na układ Three.js (x = Xm, y = Zm, z = -Ym), zgodne 1:1 z ccwVecXZ.
 */
export function mathEqToThree(xm: number, ym: number, zm: number): THREE.Vector3 {
  return new THREE.Vector3(xm, zm, -ym);
}

export function threeToMathEq(v: THREE.Vector3): [number, number, number] {
  return [v.x, -v.z, v.y];
}

/**
 * 1. Dokładny promień biegunowy gładkiej krzywej stałej szerokości m = 3 dla azymutu psi
 *    (dla kappa = 0 zwraca dokładnie 1,0000 — pełna symetria osiowa równych okręgów).
 */
export function evalRm3Polar(psi: number, kappa: number, phase0 = 0.0): number {
  if (Math.abs(kappa) < 1e-6) return 1.0;
  const p = psi - phase0;
  let vp =
    p + Math.atan((3.0 * kappa * Math.sin(3.0 * p)) / (1.0 + kappa * Math.cos(3.0 * p)));
  for (let i = 0; i < 3; i++) {
    vp =
      p +
      Math.atan((3.0 * kappa * Math.sin(3.0 * vp)) / (1.0 + kappa * Math.cos(3.0 * vp)));
  }
  const h = 1.0 + kappa * Math.cos(3.0 * vp);
  const hp = -3.0 * kappa * Math.sin(3.0 * vp);
  return Math.hypot(h, hp);
}

/**
 * 1b. Pomocnicza funkcja biegunowa trójkąta Reuleaux (zachowana dla ewentualnych trybów badawczych).
 */
export function evalReuleauxTrianglePolar(psi: number, phase0 = 0.0): number {
  let rMin = Infinity;
  for (let k = 0; k < 3; k++) {
    const thetaK = phase0 + (k * 2.0 * Math.PI) / 3.0;
    const d = psi - thetaK;
    const c = Math.cos(d);
    const s = Math.sin(d);
    const rk = c + Math.sqrt(Math.max(0.0, 3.0 - s * s));
    if (rk < rMin) rMin = rk;
  }
  return rMin / SQRT3_HALF;
}

/**
 * Wyznacza dynamiczny kwaternion pochylenia torusa wrzecionowego oraz górnego/dolnego leja planet zewnętrznych
 * w funkcji szerokości i położenia obserwatora na dysku.
 */
export function computeObserverSpindleTiltQuat(
  clampedLatDeg: number,
  obsWorldXZ: THREE.Vector3,
  fallbackDirXZ: THREE.Vector3
): THREE.Quaternion {
  const tiltDeg = evalSmoothWheelerVortexTiltDeg(clampedLatDeg);
  const tiltRad = THREE.MathUtils.degToRad(tiltDeg);
  if (tiltRad < 1e-5) {
    return new THREE.Quaternion();
  }

  const len = Math.hypot(obsWorldXZ.x, obsWorldXZ.z);
  const dirX = len > 1e-5 ? obsWorldXZ.x / len : fallbackDirXZ.x;
  const dirZ = len > 1e-5 ? obsWorldXZ.z / len : fallbackDirXZ.z;
  const dirNorm = Math.hypot(dirX, dirZ) || 1;
  const leanDir = new THREE.Vector3(dirX / dirNorm, 0, dirZ / dirNorm);

  const rotAxis = new THREE.Vector3().crossVectors(LOCAL_UP, leanDir).normalize();
  return new THREE.Quaternion().setFromAxisAngle(rotAxis, tiltRad);
}

function evalTrilobeInnerPhase(
  phase0: number,
  uNorm: number,
  cfg: M3Config
): number {
  const antiPhase = cfg.kappaIn > 1e-6 && cfg.kappaOut > 1e-6 ? Math.PI / 3 : 0.0;
  const twist = (cfg.helicalTwistRad ?? 0.0) * THREE.MathUtils.clamp(uNorm, -1.5, 1.5);
  return phase0 + antiPhase + twist;
}

/**
 * 2. Dokładny łuk wewnętrznego wrzeciona: jest to Wewnętrzna Część tego samego RÓWNEGO OKRĘGU
 *    (z opcjonalną modulacją stałej szerokości Reuleaux m = 3 i skrętem śrubowym S).
 */
export function evalInnerSpindleProfileLocal(
  u: number,
  psi: number,
  phase0 = 0.0,
  cfg: M3Config = M3_CONFIG
): { rho: number; y: number } {
  const uc = THREE.MathUtils.clamp(u, -1, 1);
  const y = cfg.zSp * uc;
  const rho = Math.max(
    0.0,
    Math.sqrt(Math.max(0.0, cfg.rT * cfg.rT - y * y)) - cfg.RT
  );
  const mod = evalRm3Polar(psi, cfg.kappaIn, evalTrilobeInnerPhase(phase0, uc, cfg));
  return { rho: rho * mod, y };
}

export function evalInnerSpindlePointLocal(
  u: number,
  psi: number,
  phase0 = 0.0,
  cfg: M3Config = M3_CONFIG
): THREE.Vector3 {
  const { rho, y } = evalInnerSpindleProfileLocal(u, psi, phase0, cfg);
  return new THREE.Vector3(rho * Math.cos(psi), y, -rho * Math.sin(psi));
}

/**
 * 3. Dokładny łuk zewnętrznej bańki Kerra: jest to Zewnętrzna Część tego samego RÓWNEGO OKRĘGU
 *    (z opcjonalnym wysunięciem 3 naroży Reuleaux m = 3 aż do styku z Obręczą Horoskopu 24,225).
 */
export function evalOuterKerrProfileLocal(
  alpha: number,
  psi: number,
  phase0 = 0.0,
  cfg: M3Config = M3_CONFIG,
  _tiltQuat?: THREE.Quaternion
): { rho: number; y: number } {
  const y = cfg.rT * Math.sin(alpha);
  const uNorm = cfg.zSp > 1e-5 ? y / cfg.zSp : 0.0;
  const twistShift = (cfg.helicalTwistRad ?? 0.0) * THREE.MathUtils.clamp(uNorm, -1.5, 1.5);
  const mod = evalRm3Polar(psi, cfg.kappaOut, phase0 + twistShift);
  const rho = (cfg.RT + cfg.rT * Math.cos(alpha)) * mod;
  return { rho, y };
}

export function evalOuterKerrPointLocal(
  alpha: number,
  psi: number,
  phase0 = 0.0,
  cfg: M3Config = M3_CONFIG,
  tiltQuat?: THREE.Quaternion
): THREE.Vector3 {
  const { rho, y } = evalOuterKerrProfileLocal(alpha, psi, phase0, cfg, tiltQuat);
  return new THREE.Vector3(rho * Math.cos(psi), y, -rho * Math.sin(psi));
}

/**
 * Okrągły kołnierz gardzieli na wysokości Pasa Planetoid (±HOURGLASS_NECK_Y = ±15,00, r = 1,107).
 */
export function sampleReuleauxOpeningLoop(
  signY: 1 | -1,
  tiltQuat?: THREE.Quaternion,
  segments = 128,
  _phase0 = 0.0,
  cfg: M3Config = M3_CONFIG
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const yCollar = signY * HOURGLASS_NECK_Y;
  const rCollar = cfg.rThroatIn;
  for (let i = 0; i < segments; i++) {
    const psi = (i / segments) * Math.PI * 2;
    const p = new THREE.Vector3(rCollar * Math.cos(psi), yCollar, -rCollar * Math.sin(psi));
    if (tiltQuat) p.applyQuaternion(tiltQuat);
    pts.push(p);
  }
  return pts;
}

const _tmpTiltERho = new THREE.Vector3();
const _tmpTiltEY = new THREE.Vector3();

/**
 * Wyznacza dokładne parametry pojedynczego, gładkiego łuku okręgu wewnętrznego wrzeciona
 * dla lokalnego azymutu psiLocal w pochylonej ramie wrzeciona:
 * - przechodzi dokładnie przez oba bieguny wrzeciona (0, ±zSp),
 * - w płaszczyźnie poziomej y = 0 dotyka dokładnie krawędzi przesuniętego Dysku Ziemi (|P - diskCenterXZ| = rIn0),
 * - dla diskCenterXZ = (0, 0, 0) i braku przechyłu redukuje się 1:1 do bazowego okręgu (RT, rT).
 */
export function evalDeformedInnerSpindleArcParams(
  psiLocal: number,
  tiltQuat?: THREE.Quaternion,
  diskCenterXZ?: THREE.Vector3,
  cfg: M3Config = M3_CONFIG
): { xCenter: number; radius: number; vTop: number } {
  const cx = diskCenterXZ?.x ?? 0;
  const cz = diskCenterXZ?.z ?? 0;
  const cLenSqRaw = cx * cx + cz * cz;

  if (cLenSqRaw < 1e-8) {
    return {
      xCenter: cfg.RT,
      radius: cfg.rT,
      vTop: Math.atan2(cfg.zSp, cfg.RT),
    };
  }

  const rw = cfg.rIn0;
  const maxC = Math.max(0.01, rw - 0.14);
  const cLenRaw = Math.sqrt(cLenSqRaw);
  const scaleC = cLenRaw > maxC ? maxC / cLenRaw : 1.0;
  const effCx = cx * scaleC;
  const effCz = cz * scaleC;
  const effCLenSq = effCx * effCx + effCz * effCz;

  const cosP = Math.cos(psiLocal);
  const sinP = Math.sin(psiLocal);

  _tmpTiltERho.set(cosP, 0, -sinP);
  _tmpTiltEY.set(0, 1, 0);
  if (tiltQuat) {
    _tmpTiltERho.applyQuaternion(tiltQuat);
    _tmpTiltEY.applyQuaternion(tiltQuat);
  }

  const k = _tmpTiltEY.y > 1e-4 ? _tmpTiltERho.y / _tmpTiltEY.y : 0;
  const hx = _tmpTiltERho.x - k * _tmpTiltEY.x;
  const hz = _tmpTiltERho.z - k * _tmpTiltEY.z;
  const hLen = Math.hypot(hx, hz) || 1;
  const uhx = hx / hLen;
  const uhz = hz / hLen;

  const proj = effCx * uhx + effCz * uhz;
  const disc = Math.max(1e-6, proj * proj + (rw * rw - effCLenSq));
  const tRim = Math.max(0.12, proj + Math.sqrt(disc));

  const rhoRim = Math.max(0.08, tRim / Math.sqrt(1 + k * k));
  const xCenter = (cfg.zSp * cfg.zSp - tRim * tRim) / (2.0 * rhoRim);
  const radius = Math.hypot(xCenter, cfg.zSp);
  const vTop = Math.atan2(cfg.zSp, xCenter);

  return { xCenter, radius, vTop };
}

/**
 * Punkt na zdeformowanym wewnętrznym wrzecionie w układzie lokalnym wrzeciona dla u w [-1, 1]
 * i lokalnego azymutu psiLocal (dla diskCenterXZ = 0 dokładnie pokrywa się z evalInnerSpindlePointLocal).
 */
export function evalDeformedInnerSpindlePointLocal(
  u: number,
  psiLocal: number,
  tiltQuat?: THREE.Quaternion,
  diskCenterXZ?: THREE.Vector3,
  phase0 = 0.0,
  cfg: M3Config = M3_CONFIG
): THREE.Vector3 {
  const uc = THREE.MathUtils.clamp(u, -1, 1);
  if (!diskCenterXZ || diskCenterXZ.x * diskCenterXZ.x + diskCenterXZ.z * diskCenterXZ.z < 1e-8) {
    return evalInnerSpindlePointLocal(uc, psiLocal, phase0, cfg);
  }
  const { xCenter, radius, vTop } = evalDeformedInnerSpindleArcParams(
    psiLocal,
    tiltQuat,
    diskCenterXZ,
    cfg
  );
  const vArc = uc * vTop;
  const mod = evalRm3Polar(psiLocal, cfg.kappaIn, evalTrilobeInnerPhase(phase0, uc, cfg));
  const rho = Math.max(0.0, -xCenter + radius * Math.cos(vArc)) * mod;
  const y = radius * Math.sin(vArc);
  return new THREE.Vector3(rho * Math.cos(psiLocal), y, -rho * Math.sin(psiLocal));
}

/**
 * Buduje JEDEN ZAMKNIĘTY POŁUDNIK TORUSA WRZECIONOWEGO dla azymutu psiLocal:
 * - część zewnętrzna (outerPts) obiega bańkę Kerra po stronie psiLocal (z opcją trójdzielnych płatów φ²),
 * - część wewnętrzna (innerPts) przechodzi gładko przez ogniska (0, ±zSp) i otacza Dysk Ziemi.
 */
export function sampleClosedToroidalMeridianWorld(
  psiLocal: number,
  tiltQuat: THREE.Quaternion,
  phase0 = 0.0,
  innerSegs = 48,
  outerSegs = 72,
  cfg: M3Config = M3_CONFIG,
  diskCenterXZ?: THREE.Vector3
): { innerPts: THREE.Vector3[]; outerPts: THREE.Vector3[]; fullLoopPts: THREE.Vector3[] } {
  const cosP = Math.cos(psiLocal);
  const sinP = Math.sin(psiLocal);

  // Zewnętrzny łuk po stronie psiLocal: od -outerAlphaMax do +outerAlphaMax
  const outerPts: THREE.Vector3[] = [];
  for (let i = 0; i <= outerSegs; i++) {
    const v = -cfg.outerAlphaMax + (2.0 * cfg.outerAlphaMax * i) / outerSegs;
    outerPts.push(
      evalOuterKerrPointLocal(v, psiLocal, phase0, cfg, tiltQuat).applyQuaternion(tiltQuat)
    );
  }

  // Wewnętrzny łuk wrzeciona po przeciwnej stronie osi (psiLocal + PI): od +zSp przez równik dysku do -zSp
  const innerPts: THREE.Vector3[] = [];
  const hasDiskShift =
    Boolean(diskCenterXZ) &&
    diskCenterXZ!.x * diskCenterXZ!.x + diskCenterXZ!.z * diskCenterXZ!.z >= 1e-8;
  const psiOpp = psiLocal + Math.PI;

  if (hasDiskShift) {
    const { xCenter, radius, vTop } = evalDeformedInnerSpindleArcParams(
      psiOpp,
      tiltQuat,
      diskCenterXZ,
      cfg
    );
    for (let i = 0; i <= innerSegs; i++) {
      const uNorm = 1.0 - (2.0 * i) / innerSegs;
      const vArc = uNorm * vTop;
      const mod = evalRm3Polar(
        psiOpp,
        cfg.kappaIn,
        evalTrilobeInnerPhase(phase0, uNorm, cfg)
      );
      const rho = Math.max(0.0, -xCenter + radius * Math.cos(vArc)) * mod;
      const y = radius * Math.sin(vArc);
      innerPts.push(
        new THREE.Vector3(-rho * cosP, y, rho * sinP).applyQuaternion(tiltQuat)
      );
    }
  } else {
    for (let i = 0; i <= innerSegs; i++) {
      const uNorm = 1.0 - (2.0 * i) / innerSegs;
      innerPts.push(
        evalInnerSpindlePointLocal(uNorm, psiOpp, phase0, cfg).applyQuaternion(tiltQuat)
      );
    }
  }

  // Pełna zamknięta pętla bez szwów
  const fullLoopPts: THREE.Vector3[] = [...outerPts, ...innerPts.slice(1)];

  return { innerPts, outerPts, fullLoopPts };
}

/**
 * Zamienia długość ekliptyczną lonDeg na punkt na nachylonym o 23,4393° Kole Horoskopu
 * oraz wyznacza odpowiadający mu lokalny azymut psiLocal i dokładny punkt przebicia promienia
 * na pochylonej zewnętrznej bańce Kerra i wewnętrznym wrzecionie.
 */
export function evalEclipticAnchorOnTiltedKerrBubble(
  lonDeg: number,
  tiltQuat: THREE.Quaternion,
  horoscopeTiltQuat: THREE.Quaternion,
  phase0 = 0.0,
  cfg: M3Config = M3_CONFIG
): {
  psiLocal: number;
  ringWorldPt: THREE.Vector3;
  bubbleWorldPt: THREE.Vector3;
  innerWorldPt: THREE.Vector3;
  alphaHit: number;
} {
  const lam = (((lonDeg % 360) + 360) % 360) * (Math.PI / 180);
  const ringWorldPt = new THREE.Vector3(
    cfg.RZodiak * Math.cos(lam),
    0,
    -cfg.RZodiak * Math.sin(lam)
  ).applyQuaternion(horoscopeTiltQuat);

  const invTilt = tiltQuat.clone().invert();
  const localRing = ringWorldPt.clone().applyQuaternion(invTilt);
  const psiLocal = Math.atan2(-localRing.z, localRing.x);
  const ringRho = Math.hypot(localRing.x, localRing.z);
  const targetElev = Math.atan2(localRing.y, Math.max(1e-6, ringRho));

  // Bisekcja monotonicznej funkcji elev(alpha) na zewnętrznej bańce Kerra
  let lo = -cfg.outerAlphaMax;
  let hi = cfg.outerAlphaMax;
  for (let iter = 0; iter < 18; iter++) {
    const mid = 0.5 * (lo + hi);
    const prof = evalOuterKerrProfileLocal(mid, psiLocal, phase0, cfg, tiltQuat);
    const elev = Math.atan2(prof.y, Math.max(1e-6, prof.rho));
    if (elev < targetElev) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const alphaHit = 0.5 * (lo + hi);
  const bubbleWorldPt = evalOuterKerrPointLocal(
    alphaHit,
    psiLocal,
    phase0,
    cfg,
    tiltQuat
  ).applyQuaternion(tiltQuat);

  // Punkt przecięcia tej samej linii promieniowej z wewnętrznym wrzecionem
  let uLo = -1.0;
  let uHi = 1.0;
  for (let iter = 0; iter < 16; iter++) {
    const uMid = 0.5 * (uLo + uHi);
    const profIn = evalInnerSpindleProfileLocal(uMid, psiLocal, phase0, cfg);
    const elevIn = Math.atan2(profIn.y, Math.max(1e-6, profIn.rho));
    if (elevIn < targetElev) {
      uLo = uMid;
    } else {
      uHi = uMid;
    }
  }
  const innerWorldPt = evalInnerSpindlePointLocal(
    0.5 * (uLo + uHi),
    psiLocal,
    phase0,
    cfg
  ).applyQuaternion(tiltQuat);

  return { psiLocal, ringWorldPt, bubbleWorldPt, innerWorldPt, alphaHit };
}

/**
 * Buduje gładką półprzezroczystą komórkę pojedynczego domu (między psiStart a psiEnd)
 * na pochylonym wewnętrznym wrzecionie Reuleaux (od dolnego do górnego otworu Reuleaux).
 */
export function buildReuleauxHouseSectorGeometryWorld(
  psiStart: number,
  psiEnd: number,
  tiltQuat: THREE.Quaternion,
  phase0 = 0.0,
  uSegs = 28,
  angSegs = 6,
  cfg: M3Config = M3_CONFIG,
  diskCenterXZ?: THREE.Vector3
): THREE.BufferGeometry {
  let span = (((psiEnd - psiStart) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  if (span < 1e-4) span = Math.PI / 6.0;

  const vertCount = (uSegs + 1) * (angSegs + 1);
  const posArr = new Float32Array(vertCount * 3);
  const idxArr: number[] = [];

  let ptr = 0;
  for (let ui = 0; ui <= uSegs; ui++) {
    const u = -1.0 + (2.0 * ui) / uSegs;
    for (let ai = 0; ai <= angSegs; ai++) {
      const psi = psiStart + (ai / angSegs) * span;
      const pt = evalDeformedInnerSpindlePointLocal(
        u,
        psi,
        tiltQuat,
        diskCenterXZ,
        phase0,
        cfg
      ).applyQuaternion(tiltQuat);
      posArr[ptr++] = pt.x;
      posArr[ptr++] = pt.y;
      posArr[ptr++] = pt.z;
    }
  }

  const stride = angSegs + 1;
  for (let ui = 0; ui < uSegs; ui++) {
    for (let ai = 0; ai < angSegs; ai++) {
      const i0 = ui * stride + ai;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      idxArr.push(i0, i2, i1, i1, i2, i3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setIndex(idxArr);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Zachowana kompatybilność: punkt wewnętrznego wrzeciona dla (delta, psi) w układzie lokalnym Three.js.
 */
export function mapToInnerSpindleThree(
  delta: number,
  psi: number,
  phase0 = 0.0,
  cfg: M3Config = M3_CONFIG
): THREE.Vector3 {
  return evalInnerSpindlePointLocal(Math.sin(delta), psi, phase0, cfg);
}

/**
 * Zachowana kompatybilność: punkt zewnętrznej bańki Kerra dla (delta, psi) w układzie lokalnym Three.js.
 */
export function mapToOuterMantleThree(
  delta: number,
  psi: number,
  phase0 = 0.0,
  cfg: M3Config = M3_CONFIG
): THREE.Vector3 {
  const alpha = (delta / (Math.PI * 0.5)) * cfg.outerAlphaMax;
  return evalOuterKerrPointLocal(alpha, psi, phase0, cfg);
}

/**
 * Zamienia długość ekliptyczną lonDeg na (delta, psi) na nachylonym o epsRad pierścieniu Zodiaku.
 */
export function eclipticLonToDeltaPsi(
  lonDeg: number,
  epsRad = M3_CONFIG.epsRad
): { delta: number; psi: number; unitMath: [number, number, number] } {
  const lam = (lonDeg * Math.PI) / 180.0;
  const cosL = Math.cos(lam);
  const sinL = Math.sin(lam);
  const ux = cosL;
  const uy = Math.cos(epsRad) * sinL;
  const uz = Math.sin(epsRad) * sinL;
  const delta = Math.asin(Math.max(-1.0, Math.min(1.0, uz)));
  const psi = Math.atan2(uy, ux);
  return { delta, psi, unitMath: [ux, uy, uz] };
}

// =========================================================================
// 3. KOPUŁA: OSTATNI ZEWNĘTRZNY FIOLETOWY TORUS (ERGOSFERA φ³) — IDEALNE RÓWNE OKRĘGI W ZŁOTYM PODZIALE
//    Dwa równe okręgi torusa wrzecionowego o promieniu rTube = 8,50 · φ² i środku rc = 8,50 · φ:
//    - Wewnętrzne wrzeciono zakotwiczone DOKŁADNIE NA RANCIE DYSKU ZIEMI: rTube − rc = (φ² − φ) · 8,50 = 8,500000!
//    - Zewnętrzny równik w złotym podziale: rTube + rc = (φ² + φ) · 8,50 = 8,50 · φ³ ≈ 36,006578,
//    - Gładkie skrzyżowanie na osi głównej (gardziel Ceres i Gwiazdy Polarnej): y_cross = 8,50 · φ · √φ ≈ ±17,494454,
//    - Górny i dolny kielich otwiera się od ±17,4945 aż po szczyt ±22,2533 (8,50 · φ²), dokując z szeroką hiperbolą Wheelera (±36°)
//      dokładnie na wysokości ±22,1267 i promieniu 16,1237.
// =========================================================================
const PHI_GOLDEN = (1 + Math.sqrt(5)) * 0.5;
const PHI3_GOLDEN = PHI_GOLDEN * PHI_GOLDEN * PHI_GOLDEN; // ≈ 4,23606798
const ERGO3_R_IN = R_SPINDLE_EQUATOR; // 8,500000 — Rant Dysku Ziemi (wspólny styk z torusem turkusowym i rogowym!)
const ERGO3_R_EQ = R_SPINDLE_EQUATOR * PHI3_GOLDEN; // ≈ 36,006578 — ścisły złoty podział 8,50 · φ³
const ERGO3_RC = (ERGO3_R_EQ - ERGO3_R_IN) * 0.5; // ≈ 13,753289 (= 8,50 · φ)
const ERGO3_RTUBE = (ERGO3_R_EQ + ERGO3_R_IN) * 0.5; // ≈ 22,253289 (= 8,50 · φ²)
const ERGO3_CROSS_Y = Math.sqrt(
  Math.max(0.0, ERGO3_RTUBE * ERGO3_RTUBE - ERGO3_RC * ERGO3_RC)
); // ≈ 17,494454 (= 8,50 · φ · √φ) — przewężenie osiowe fioletowego torusa
const ERGO3_CROSS_ALPHA = Math.acos(-ERGO3_RC / ERGO3_RTUBE); // ≈ 2,2370 rad (128,17°)

export const ERGO3_CONFIG = {
  rc: ERGO3_RC, // ≈ 13,7533 — środek równego okręgu 3. kopuły (8,50 · φ)
  rTube: ERGO3_RTUBE, // ≈ 22,2533 — promień równego okręgu (8,50 · φ²)
  rIn: ERGO3_R_IN, // 8,5000 — przejście wewnętrznego wrzeciona dokładnie przez Rant Dysku Ziemi!
  rEqBase: ERGO3_R_EQ, // ≈ 36,0066 — równik zewnętrzny 3. kopuły (8,50 · φ³)
  yCross: ERGO3_CROSS_Y, // ≈ 17,4945 — skrzyżowanie na osi głównej (gardziel planet zewnętrznych)
  crossAlpha: ERGO3_CROSS_ALPHA, // ≈ 128,17°
  yCrest: ERGO3_RTUBE, // ≈ 22,2533 — korona szczytowa fioletowego torusa
};

/**
 * Wysokość i promień kołnierza korony, na którym szeroka hiperboloida Kena Wheelera (talia 1/φ⁴ · R, stożek ±36° = 72°)
 * spotyka się bezpośrednio z górną i dolną koroną zewnętrznego fioletowego torusa (y ≈ ±22,1267, r ≈ 16,1237).
 * Zachowujemy też eksport ERGO3_RIM_Y_AT_DISK_R dla pełnej zgodności modułów osi MC–IC.
 */
export const ERGO3_HYPERBOLA_CROWN_Y = WHEELER_PURPLE_CROWN_DOCK_Y;
export const ERGO3_HYPERBOLA_CROWN_R = WHEELER_PURPLE_CROWN_DOCK_R;
export const ERGO3_RIM_Y_AT_DISK_R = ERGO3_HYPERBOLA_CROWN_Y;

/**
 * Promień otwarcia (leja osiowego) ergosfery φ³ na wysokości |y| ∈ [yCross, rTube]:
 * rho = rc − √(rTube² − y²). Poniżej yCross zwraca 0 (okręgi krzyżują się na osi), powyżej grzbietu rc.
 */
export function ergo3OpeningRadiusAt(yAbs: number, cfg: Ergo3Config = ERGO3_CONFIG): number {
  const y = Math.abs(yAbs);
  if (y <= cfg.yCross) return 0;
  if (y >= cfg.rTube) return cfg.rc;
  return cfg.rc - Math.sqrt(cfg.rTube * cfg.rTube - y * y);
}

export type Ergo3Config = typeof ERGO3_CONFIG;

/**
 * Profil promieniowy 3. kopuły (Zewnętrznej Ergosfery równych okręgów) dla kąta beta w [-crossAlpha, +crossAlpha]:
 * rho = rc + rTube * cos(beta), y = rTube * sin(beta) — 100% idealny okrąg!
 */
export function evalOuterErgosphereProfileLocal(
  beta: number,
  _psi: number,
  _phase0 = 0.0,
  cfg: Ergo3Config = ERGO3_CONFIG
): { rho: number; y: number } {
  return {
    rho: cfg.rc + cfg.rTube * Math.cos(beta),
    y: cfg.rTube * Math.sin(beta),
  };
}

export function evalOuterErgospherePointLocal(
  beta: number,
  psi: number,
  phase0 = 0.0,
  cfg: Ergo3Config = ERGO3_CONFIG
): THREE.Vector3 {
  const { rho, y } = evalOuterErgosphereProfileLocal(beta, psi, phase0, cfg);
  return new THREE.Vector3(rho * Math.cos(psi), y, -rho * Math.sin(psi));
}

/**
 * Okrągła pętla dokowania szerokiej hiperboli Wheelera na koronie 3. kopuły (±22,1267, r = 16,1237).
 */
export function sampleOuterErgosphereReuleauxOpening(
  signY: 1 | -1,
  tiltQuat?: THREE.Quaternion,
  segments = 144,
  _phase0 = 0.0,
  cfg: Ergo3Config = ERGO3_CONFIG
): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  const betaCrown = signY * Math.asin(Math.min(1.0, HOURGLASS_APEX_Y / cfg.rTube));
  for (let i = 0; i < segments; i++) {
    const psi = (i / segments) * Math.PI * 2;
    const p = evalOuterErgospherePointLocal(betaCrown, psi, 0, cfg);
    if (tiltQuat) p.applyQuaternion(tiltQuat);
    pts.push(p);
  }
  return pts;
}

/**
 * Pełny, idealnie równy okrąg 3. kopuły (Zewnętrznej Ergosfery) dla danego domu lub osi (psiLocal):
 * - outerPts: szeroki łuk zewnętrzny przechodzący od (0, -16,01) przez krawędź dolnego kielicha (-20,40, r=8,50),
 *   równik 34,70 (na którym leży Pas Drogi Mlecznej) i górny kielich (+20,40, r=8,50) do (0, +16,01),
 * - innerPts: gładka kontynuacja tego samego koła przez gardziel Pasa Planetoid (±15,00, r=1,107)
 *   wprost na Koło Podbiegunowe Południowe na Dysku Ziemi (r = 7,393)!
 */
export function sampleOuterErgosphereMeridianWorld(
  psiLocal: number,
  tiltQuat: THREE.Quaternion,
  _phase0 = 0.0,
  innerSegs = 44,
  outerSegs = 72,
  cfg: Ergo3Config = ERGO3_CONFIG
): { innerPts: THREE.Vector3[]; outerPts: THREE.Vector3[] } {
  const cosP = Math.cos(psiLocal);
  const sinP = Math.sin(psiLocal);
  const evalCirclePt = (v: number): THREE.Vector3 => {
    const radialSigned = cfg.rc + cfg.rTube * Math.cos(v);
    const y = cfg.rTube * Math.sin(v);
    return new THREE.Vector3(radialSigned * cosP, y, -radialSigned * sinP).applyQuaternion(
      tiltQuat
    );
  };

  const outerPts: THREE.Vector3[] = [];
  for (let i = 0; i <= outerSegs; i++) {
    const v = -cfg.crossAlpha + (2.0 * cfg.crossAlpha * i) / outerSegs;
    outerPts.push(evalCirclePt(v));
  }

  const innerPts: THREE.Vector3[] = [];
  const innerStart = cfg.crossAlpha;
  const innerEnd = Math.PI * 2 - cfg.crossAlpha;
  for (let i = 0; i <= innerSegs; i++) {
    const v = innerStart + ((innerEnd - innerStart) * i) / innerSegs;
    innerPts.push(evalCirclePt(v));
  }

  return { innerPts, outerPts };
}
