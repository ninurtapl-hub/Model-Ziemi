import { R_SPINDLE_EQUATOR } from '../../../narzedzia/wysokosciLeja';
import {
  DEFAULT_GREEN_HORN_R,
  DEFAULT_HEART_YC,
  DEFAULT_PINK_NODE,
  DEFAULT_POLAR_DONUT_R,
  DEFAULT_POLAR_DONUT_XC,
  DEFAULT_POLAR_DONUT_YC,
  DEFAULT_YELLOW_R,
  PHI,
  R_EQUATOR,
  R_NORTH_POLAR,
  WHEELER_TAN_18,
  WHEELER_TAN_36,
} from '../../../narzedzia/stalePrzekrojuZlotegoPodzialu';
import {
  ERGO3_RIM_Y_AT_DISK_R,
  ergo3OpeningRadiusAt,
} from '../../../narzedzia/odwzorowanieTrojdzielneKerra';

// ============================================================================
// ŚCISŁE STAŁE TRZECH BRYŁ ZŁOTEGO PODZIAŁU I POTRÓJNEJ HIPERBOLOIDY WHEELERA (R = 8,50)
// ============================================================================
// 1. BRYŁA I (ASC–DSC): Torus Rogowy rozpięty od bieguna (0) przez Równik (4,25) do rantu (8,50)
export const ORTHO_HORN_MAJOR_R = R_SPINDLE_EQUATOR * DEFAULT_GREEN_HORN_R; // 4,250000
export const ORTHO_HORN_TUBE_R = ORTHO_HORN_MAJOR_R;                        // 4,250000

// 2. BRYŁA II (VX–AVX): Torus Wrzecionowy ze Złotego Podziału (R_out = 8,50 · φ = 13,753289)
//    z wewnętrzną równikową „cytryną” przechodzącą ściśle przez cały Równik (r_S - R_S = 4,25)
export const ORTHO_SPINDLE_VX_MAJOR_R = 0.5 * (R_SPINDLE_EQUATOR * PHI - ORTHO_HORN_MAJOR_R); // 4,751644
export const ORTHO_SPINDLE_VX_TUBE_R = 0.5 * (R_SPINDLE_EQUATOR * PHI + ORTHO_HORN_MAJOR_R);  // 9,001644
export const ORTHO_SPINDLE_VX_PINCH_Y = Math.sqrt(
  ORTHO_SPINDLE_VX_TUBE_R * ORTHO_SPINDLE_VX_TUBE_R -
    ORTHO_SPINDLE_VX_MAJOR_R * ORTHO_SPINDLE_VX_MAJOR_R
); // 7,645357

// 3. BRYŁA III (MC–IC): Szeroka Hiperboloida Kena Wheelera (stożek ±36° = 72°, rozwarcie boczne 108°)
//    z talią zakotwiczoną dokładnie na Złotym Kole Podbiegunowym Północnym (a = 1/φ⁴ · R = 1,240133),
//    stożkiem asymptotycznym X przechodzącym ściśle przez Biegun Północny (0, 0, 0),
//    wewnętrznym lejem dośrodkowym ±18° (36°) przecinającym górny kielich fioletowego torusa dokładnie w r = ½φ · R = 6,876644,
//    oraz górnym i dolnym kołnierzem dokującym na koronie ostatniego fioletowego torusa (±22,1267, r = 16,1237):
export const WHEELER_HYPERBOLA_A = R_SPINDLE_EQUATOR * R_NORTH_POLAR; // ≈ 1,240133 (1/φ⁴ · R — Złote Koło Podbiegunowe Pn.)
export const WHEELER_HYPERBOLA_B = WHEELER_HYPERBOLA_A / WHEELER_TAN_36; // ≈ 1,706897 (ścisła asymptota ±36° / 72°)
export const WHEELER_HYPERBOLA_Y_MAX = ERGO3_RIM_Y_AT_DISK_R; // ≈ 22,126677 — dokładny styk z koroną fioletowego torusa φ²
export const WHEELER_HYPERBOLA_TOP_R =
  WHEELER_HYPERBOLA_A *
  Math.sqrt(
    1 +
      (WHEELER_HYPERBOLA_Y_MAX / WHEELER_HYPERBOLA_B) *
        (WHEELER_HYPERBOLA_Y_MAX / WHEELER_HYPERBOLA_B)
  ); // ≈ 16,123734
export const WHEELER_GYRO_HALF_TAN = Math.tan(
  ((180.0 / (2.0 * PHI * PHI * PHI)) * Math.PI) / 180.0
); // tan(21,246118°) ≈ 0,388802
export const WHEELER_DIELECTRIC_HALF_TAN = Math.tan(
  ((180.0 / (4.0 * PHI * PHI * PHI)) * Math.PI) / 180.0
); // tan(10,623059°) ≈ 0,187562

// 4. Donaty Podbiegunowe oraz Węzeł Sprzężenia Dipolowego „Serce Ziemi” pod płaszczyzną y = 0
export const PHI_POLAR_DONUT_R = R_SPINDLE_EQUATOR * DEFAULT_POLAR_DONUT_XC;     // 4,250000
export const PHI_POLAR_DONUT_RTUBE = R_SPINDLE_EQUATOR * DEFAULT_POLAR_DONUT_R;  // 3,957244
export const PHI_POLAR_DONUT_Y = R_SPINDLE_EQUATOR * DEFAULT_POLAR_DONUT_YC;     // 2,569143

export const DISK3D_HEART_NODE = {
  rho: R_SPINDLE_EQUATOR * DEFAULT_PINK_NODE[0], // 0,378003
  y: R_SPINDLE_EQUATOR * DEFAULT_HEART_YC,       // -1,752182
};
export const PHI_YELLOW_TROPIC_R = R_SPINDLE_EQUATOR * R_EQUATOR;             // 4,250000
export const PHI_YELLOW_TROPIC_RTUBE = R_SPINDLE_EQUATOR * DEFAULT_YELLOW_R; // 2,019091

/**
 * Promień szerokiej hiperboloidy Kena Wheelera (MC–IC):
 * - w płaszczyźnie dysku (h = 0) przechodzi gładko przez Złote Koło Podbiegunowe Północne (a = 1/φ⁴ · R ≈ 1,240133),
 * - rozchyla się asymptotycznie wzdłuż stożka ±36° (72° / 108°) wychodzącego z samego Bieguna (0, 0, 0),
 * - na szczycie h = ±22,1267 osiąga r = 16,1237, dokując bezpośrednio w koronie ostatniego fioletowego torusa φ².
 */
export function evalWheelerErgosphereChaliceRadius(hAbs: number): number {
  const h = Math.abs(hAbs);
  return (
    WHEELER_HYPERBOLA_A *
    Math.sqrt(1 + (h / WHEELER_HYPERBOLA_B) * (h / WHEELER_HYPERBOLA_B))
  );
}

/** Promień prostego stożka asymptotycznego X Kena Wheelera (±36° = 72°) przechodzącego ściśle przez Biegun (0, 0, 0). */
export function evalWheelerAsymptoticCone36Radius(hAbs: number): number {
  return Math.abs(hAbs) * WHEELER_TAN_36;
}

/** Promień wewnętrznego wiru dośrodkowego ±18° (36°) przechodzącego ściśle przez Biegun (0, 0, 0). */
export function evalWheelerJetRadius(hAbs: number): number {
  return Math.abs(hAbs) * WHEELER_TAN_18;
}

/**
 * Wysokość, na której wewnętrzny wir ±18° przebija górny/dolny kielich fioletowego torusa φ²:
 * algebraicznie DOKŁADNIE w r = ½φ · R ≈ 6,876644 (środek turkusowego torusa!) na wysokości y ≈ 21,164135.
 */
export const WHEELER_JET_Y_TOP = (() => {
  let lo = 17.5;
  let hi = 22.25;
  const f = (h: number) => evalWheelerJetRadius(h) - ergo3OpeningRadiusAt(h);
  if (f(lo) * f(hi) > 0) return WHEELER_HYPERBOLA_Y_MAX;
  for (let i = 0; i < 60; i++) {
    const mid = 0.5 * (lo + hi);
    if (f(lo) * f(mid) <= 0) hi = mid;
    else lo = mid;
  }
  return 0.5 * (lo + hi);
})();
