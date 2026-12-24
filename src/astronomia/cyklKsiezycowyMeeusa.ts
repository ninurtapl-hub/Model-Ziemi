/**
 * Dokładne przejścia Księżyca przez węzły orbity (miesiąc smoczy) oraz miesięczne postoje
 * deklinacyjne (maksymalne deklinacje północne i południowe w cyklu węzłowym 18,613 roku).
 *
 * Przeniesienie algorytmów Jeana Meeusa „Astronomical Algorithms” (wyd. 2):
 * - rozdział 51: przejścia Księżyca przez węzły,
 * - rozdział 52: maksymalne deklinacje Księżyca,
 * - rozdział 50: perygeum i apogeum Księżyca.
 */

import * as Astronomy from 'astronomy-engine';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const J2000_JD = 2451545.0;

export const LUNAR_DRACONIC_MONTH_DAYS = 27.212220817;
export const LUNAR_TROPICAL_MONTH_DAYS = 27.321582247;
export const LUNAR_NODAL_CYCLE_YEARS = 18.612958; // 6798.383 d — pełna regresja węzłów 360°
export const LUNAR_EVECTION_INCLINATION_DAYS = 173.31; // półroczna modulacja ±0,15° nachylenia

/**
 * Skrajne rzeczywiste deklinacje Księżyca w XXI wieku (Meeus rozdz. 52 / Fred Espenak):
 * - Mały Postój:  ±18,134° (np. 2015-09-21: -18,134°, 2034-03-26: +18,139°)
 * - Wielki Postój: ±28,725° (np. 2006-03-22/09-15: ±28,725°, 2025-03-22: -28,719°)
 */
export const LUNAR_MINOR_STANDSTILL_EXTREME_DEG = 18.134;
export const LUNAR_MAJOR_STANDSTILL_EXTREME_DEG = 28.725;
export const SOLAR_TROPIC_OBLIQUITY_DEG = 23.4393;

function horner(x: number, ...coeffs: number[]): number {
  let acc = coeffs[coeffs.length - 1];
  for (let i = coeffs.length - 2; i >= 0; i--) {
    acc = acc * x + coeffs[i];
  }
  return acc;
}

/** Konwertuje JDE (czas efemerydalny TT) na dokładny znacznik czasu UTC [ms]. */
export function jdeToUtcMs(jde: number): number {
  const ttDaysFromJ2000 = jde - J2000_JD;
  return Astronomy.AstroTime.FromTerrestrialTime(ttDaysFromJ2000).date.getTime();
}

/** Konwertuje datę UTC na przybliżony rok dziesiętny do estymacji indeksu k Meeusa. */
function dateToDecimalYear(date: Date): number {
  return 2000.0 + (date.getTime() - 946684800000) / (365.2425 * 86400000);
}

/**
 * Meeus rozdz. 51: dokładny moment JDE przejścia Księżyca przez węzeł orbity.
 * - całkowite `k`: Węzeł Wstępujący ☊ (przejście z południa na północ ekliptyki, β = 0°, dβ/dt > 0)
 * - połówkowe `k = n + 0.5`: Węzeł Zstępujący ☋ (przejście z północy na południe ekliptyki)
 */
export function meeusLunarNodePassageJDE(k: number): number {
  const p = DEG_TO_RAD;
  const ck = 1 / 1342.23;
  const T = k * ck;
  const D = horner(
    T,
    183.638 * p,
    (331.73735682 * p) / ck,
    0.0014852 * p,
    0.00000209 * p,
    -0.00000001 * p
  );
  const M = horner(
    T,
    17.4006 * p,
    (26.8203725 * p) / ck,
    0.0001186 * p,
    0.00000006 * p
  );
  const Mp = horner(
    T,
    38.3776 * p,
    (355.52747313 * p) / ck,
    0.0123499 * p,
    0.000014627 * p,
    -0.000000069 * p
  );
  const omega = horner(
    T,
    123.9767 * p,
    (-1.44098956 * p) / ck,
    0.0020608 * p,
    0.00000214 * p,
    -0.000000016 * p
  );
  const V = horner(T, 299.75 * p, 132.85 * p, -0.009173 * p);
  const P = omega + 272.75 * p - 2.3 * p * T;
  const E = horner(T, 1, -0.002516, -0.0000074);

  return (
    horner(
      T,
      2451565.1619,
      LUNAR_DRACONIC_MONTH_DAYS / ck,
      0.0002762,
      0.000000021,
      -0.000000000088
    ) +
    -0.4721 * Math.sin(Mp) +
    -0.1649 * Math.sin(2 * D) +
    -0.0868 * Math.sin(2 * D - Mp) +
    0.0084 * Math.sin(2 * D + Mp) +
    -0.0083 * Math.sin(2 * D - M) * E +
    -0.0039 * Math.sin(2 * D - M - Mp) * E +
    0.0034 * Math.sin(2 * Mp) +
    -0.0031 * Math.sin(2 * (D - Mp)) +
    0.003 * Math.sin(2 * D + M) * E +
    0.0028 * Math.sin(M - Mp) * E +
    0.0026 * Math.sin(M) * E +
    0.0025 * Math.sin(4 * D) +
    0.0024 * Math.sin(D) +
    0.0022 * Math.sin(M + Mp) * E +
    0.0017 * Math.sin(omega) +
    0.0014 * Math.sin(4 * D - Mp) +
    0.0005 * Math.sin(2 * D + M - Mp) * E +
    0.0004 * Math.sin(2 * D - M + Mp) * E +
    -0.0003 * Math.sin(2 * (D - M)) * E +
    0.0003 * Math.sin(4 * D - M) * E +
    0.0003 * Math.sin(V) +
    0.0003 * Math.sin(P)
  );
}

interface MaxDecCoeffs {
  D: number;
  M: number;
  Mp: number;
  F: number;
  JDE: number;
  s: 1 | -1;
  tc: readonly number[];
  dc: readonly number[];
}

const NORTH_COEFFS: MaxDecCoeffs = {
  D: 152.2029 * DEG_TO_RAD,
  M: 14.8591 * DEG_TO_RAD,
  Mp: 4.6881 * DEG_TO_RAD,
  F: 325.8867 * DEG_TO_RAD,
  JDE: 2451562.5897,
  s: 1,
  tc: [
    0.8975, -0.4726, -0.103, -0.0976, -0.0462, -0.0461, -0.0438, 0.0162, -0.0157, 0.0145, 0.0136,
    -0.0095, -0.0091, -0.0089, 0.0075, -0.0068, 0.0061, -0.0047, -0.0043, -0.004, -0.0037, 0.0031,
    0.003, -0.0029, -0.0029, -0.0027, 0.0024, -0.0021, 0.0019, 0.0018, 0.0018, 0.0017, 0.0017,
    -0.0014, 0.0013, 0.0013, 0.0012, 0.0011, -0.0011, 0.001, 0.001, -0.0009, 0.0007, -0.0007,
  ],
  dc: [
    5.1093, 0.2658, 0.1448, -0.0322, 0.0133, 0.0125, -0.0124, -0.0101, 0.0097, -0.0087, 0.0074,
    0.0067, 0.0063, 0.006, -0.0057, -0.0056, 0.0052, 0.0041, -0.004, 0.0038, -0.0034, -0.0029,
    0.0029, -0.0028, -0.0028, -0.0023, -0.0021, 0.0019, 0.0018, 0.0017, 0.0015, 0.0014, -0.0012,
    -0.0012, -0.001, -0.001, 0.0006,
  ].map((v) => v * DEG_TO_RAD),
};

const SOUTH_COEFFS: MaxDecCoeffs = {
  D: 345.6676 * DEG_TO_RAD,
  M: 1.3951 * DEG_TO_RAD,
  Mp: 186.21 * DEG_TO_RAD,
  F: 145.1633 * DEG_TO_RAD,
  JDE: 2451548.9289,
  s: -1,
  tc: [
    -0.8975, -0.4726, -0.103, -0.0976, 0.0541, 0.0516, -0.0438, 0.0112, 0.0157, 0.0023, -0.0136,
    0.011, 0.0091, 0.0089, 0.0075, -0.003, -0.0061, -0.0047, -0.0043, 0.004, -0.0037, -0.0031,
    0.003, 0.0029, -0.0029, -0.0027, 0.0024, -0.0021, -0.0019, -0.0006, -0.0018, -0.0017, 0.0017,
    0.0014, -0.0013, -0.0013, 0.0012, 0.0011, 0.0011, 0.001, 0.001, -0.0009, -0.0007, -0.0007,
  ],
  dc: [
    -5.1093, 0.2658, -0.1448, 0.0322, 0.0133, 0.0125, -0.0015, 0.0101, -0.0097, 0.0087, 0.0074,
    0.0067, -0.0063, -0.006, 0.0057, -0.0056, -0.0052, -0.0041, -0.004, -0.0038, 0.0034, -0.0029,
    0.0029, 0.0028, -0.0028, 0.0023, 0.0021, 0.0019, 0.0018, -0.0017, 0.0015, 0.0014, 0.0012,
    -0.0012, 0.001, -0.001, 0.0037,
  ].map((v) => v * DEG_TO_RAD),
};

/**
 * Meeus rozdz. 52: dokładny czas JDE i wartość maksymalnej deklinacji północnej lub południowej
 * Księżyca dla całkowitego indeksu lunacji deklinacyjnej `k`.
 */
export function meeusLunarMaxDeclinationForK(
  k: number,
  isNorth: boolean
): { jde: number; utcMs: number; decDeg: number } {
  const c = isNorth ? NORTH_COEFFS : SOUTH_COEFFS;
  const p = DEG_TO_RAD;
  const ck = 1 / 1336.86;
  const T = k * ck;
  const D = horner(T, c.D, (333.0705546 * p) / ck, -0.0004214 * p, 0.00000011 * p);
  const M = horner(T, c.M, (26.9281592 * p) / ck, -0.0000355 * p, -0.0000001 * p);
  const Mp = horner(T, c.Mp, (356.9562794 * p) / ck, 0.0103066 * p, 0.00001251 * p);
  const F = horner(T, c.F, (1.4467807 * p) / ck, -0.002069 * p, -0.00000215 * p);
  const E = horner(T, 1, -0.002516, -0.0000074);

  const tc = c.tc;
  const jde =
    horner(T, c.JDE, LUNAR_TROPICAL_MONTH_DAYS / ck, 0.000119804, -0.000000141) +
    tc[0] * Math.cos(F) +
    tc[1] * Math.sin(Mp) +
    tc[2] * Math.sin(2 * F) +
    tc[3] * Math.sin(2 * D - Mp) +
    tc[4] * Math.cos(Mp - F) +
    tc[5] * Math.cos(Mp + F) +
    tc[6] * Math.sin(2 * D) +
    tc[7] * Math.sin(M) * E +
    tc[8] * Math.cos(3 * F) +
    tc[9] * Math.sin(Mp + 2 * F) +
    tc[10] * Math.cos(2 * D - F) +
    tc[11] * Math.cos(2 * D - Mp - F) +
    tc[12] * Math.cos(2 * D - Mp + F) +
    tc[13] * Math.cos(2 * D + F) +
    tc[14] * Math.sin(2 * Mp) +
    tc[15] * Math.sin(Mp - 2 * F) +
    tc[16] * Math.cos(2 * Mp - F) +
    tc[17] * Math.sin(Mp + 3 * F) +
    tc[18] * Math.sin(2 * D - M - Mp) * E +
    tc[19] * Math.cos(Mp - 2 * F) +
    tc[20] * Math.sin(2 * (D - Mp)) +
    tc[21] * Math.sin(F) +
    tc[22] * Math.sin(2 * D + Mp) +
    tc[23] * Math.cos(Mp + 2 * F) +
    tc[24] * Math.sin(2 * D - M) * E +
    tc[25] * Math.sin(Mp + F) +
    tc[26] * Math.sin(M - Mp) * E +
    tc[27] * Math.sin(Mp - 3 * F) +
    tc[28] * Math.sin(2 * Mp + F) +
    tc[29] * Math.cos(2 * (D - Mp) - F) +
    tc[30] * Math.sin(3 * F) +
    tc[31] * Math.cos(Mp + 3 * F) +
    tc[32] * Math.cos(2 * Mp) +
    tc[33] * Math.cos(2 * D - Mp) +
    tc[34] * Math.cos(2 * D + Mp + F) +
    tc[35] * Math.cos(Mp) +
    tc[36] * Math.sin(3 * Mp + F) +
    tc[37] * Math.sin(2 * D - Mp + F) +
    tc[38] * Math.cos(2 * (D - Mp)) +
    tc[39] * Math.cos(D + F) +
    tc[40] * Math.sin(M + Mp) * E +
    tc[41] * Math.sin(2 * (D - F)) +
    tc[42] * Math.cos(2 * Mp + F) +
    tc[43] * Math.cos(3 * Mp + F);

  const dc = c.dc;
  const decRad =
    (23.6961 * p -
      0.013004 * p * T +
      dc[0] * Math.sin(F) +
      dc[1] * Math.cos(2 * F) +
      dc[2] * Math.sin(2 * D - F) +
      dc[3] * Math.sin(3 * F) +
      dc[4] * Math.cos(2 * (D - F)) +
      dc[5] * Math.cos(2 * D) +
      dc[6] * Math.sin(Mp - F) +
      dc[7] * Math.sin(Mp + 2 * F) +
      dc[8] * Math.cos(F) +
      dc[9] * Math.sin(2 * D + M - F) * E +
      dc[10] * Math.sin(Mp + 3 * F) +
      dc[11] * Math.sin(D + F) +
      dc[12] * Math.sin(Mp - 2 * F) +
      dc[13] * Math.sin(2 * D - M - F) * E +
      dc[14] * Math.sin(2 * D - Mp - F) +
      dc[15] * Math.cos(Mp + F) +
      dc[16] * Math.cos(Mp + 2 * F) +
      dc[17] * Math.cos(2 * Mp + F) +
      dc[18] * Math.cos(Mp - 3 * F) +
      dc[19] * Math.cos(2 * Mp - F) +
      dc[20] * Math.cos(Mp - 2 * F) +
      dc[21] * Math.sin(2 * Mp) +
      dc[22] * Math.sin(3 * Mp + F) +
      dc[23] * Math.cos(2 * D + M - F) * E +
      dc[24] * Math.cos(Mp - F) +
      dc[25] * Math.cos(3 * F) +
      dc[26] * Math.sin(2 * D + F) +
      dc[27] * Math.cos(Mp + 3 * F) +
      dc[28] * Math.cos(D + F) +
      dc[29] * Math.sin(2 * Mp - F) +
      dc[30] * Math.cos(3 * Mp + F) +
      dc[31] * Math.cos(2 * (D + Mp) + F) +
      dc[32] * Math.sin(2 * (D - Mp) - F) +
      dc[33] * Math.cos(2 * Mp) +
      dc[34] * Math.cos(Mp) +
      dc[35] * Math.sin(2 * F) +
      dc[36] * Math.sin(Mp + F)) *
    c.s;

  return {
    jde,
    utcMs: jdeToUtcMs(jde),
    decDeg: decRad * RAD_TO_DEG,
  };
}

export interface DraconicMonthBounds {
  /** Całkowity numer obiegu smoczego Meeusa (0 ≈ styczeń 2000). */
  draconicIndex: number;
  /** Moment UTC [ms] poprzedzającego (lub bieżącego) przejścia Księżyca przez Węzeł Wstępujący ☊. */
  prevAscNodeMs: number;
  /** Moment UTC [ms] przejścia przez Węzeł Zstępujący ☋ w połowie bieżącego miesiąca smoczego. */
  descNodeMs: number;
  /** Moment UTC [ms] kolejnego przejścia przez Węzeł Wstępujący ☊ zamykającego bieżący miesiąc smoczy. */
  nextAscNodeMs: number;
  /** Rzeczywista długość bieżącego miesiąca smoczego [doby] (~27,2122 d ± perturbacje). */
  durationDays: number;
  /** Postęp [0..1] w obrębie bieżącego miesiąca smoczego. */
  progress: number;
}

/**
 * Wyznacza dokładne granice bieżącego miesiąca smoczego [☊_start .. ☊_end] zawierającego `date`.
 */
export function findDraconicMonthBounds(date: Date): DraconicMonthBounds {
  const targetMs = date.getTime();
  const y = dateToDecimalYear(date);
  let k = Math.floor((y - 2000.05) * 13.4223);

  let startMs = jdeToUtcMs(meeusLunarNodePassageJDE(k));
  while (startMs > targetMs) {
    k -= 1;
    startMs = jdeToUtcMs(meeusLunarNodePassageJDE(k));
  }
  let endMs = jdeToUtcMs(meeusLunarNodePassageJDE(k + 1));
  while (endMs <= targetMs) {
    k += 1;
    startMs = endMs;
    endMs = jdeToUtcMs(meeusLunarNodePassageJDE(k + 1));
  }

  const descMs = jdeToUtcMs(meeusLunarNodePassageJDE(k + 0.5));
  const durationDays = (endMs - startMs) / 86400000;
  const progress = Math.max(0, Math.min(1, (targetMs - startMs) / Math.max(1, endMs - startMs)));

  return {
    draconicIndex: k,
    prevAscNodeMs: startMs,
    descNodeMs: descMs,
    nextAscNodeMs: endMs,
    durationDays,
    progress,
  };
}

export interface LunarApsisEvent {
  k: number;
  jde: number;
  utcMs: number;
  parallaxArcSec: number;
  distanceKm: number;
}

const EARTH_EQUATORIAL_RADIUS_KM = 6378.14; // Meeus rozdz. 50 s. 356

function evalApsisArgs(kSnap: number): { T: number; D: number; M: number; F: number } {
  const p = DEG_TO_RAD;
  const ck = 1 / 1325.55;
  const T = kSnap * ck;
  const D = horner(T, 171.9179 * p, (335.9106046 * p) / ck, -0.0100383 * p, -0.00001156 * p, 0.000000055 * p);
  const M = horner(T, 347.3477 * p, (27.1577721 * p) / ck, -0.000813 * p, -0.000001 * p);
  const F = horner(T, 316.6109 * p, (364.5287911 * p) / ck, -0.0125053 * p, -0.0000148 * p);
  return { T, D, M, F };
}

function evalMeanApsisJDE(T: number): number {
  const ck = 1 / 1325.55;
  return horner(T, 2451534.6698, 27.55454989 / ck, -0.0006691, -0.000001098, 0.0000000052);
}

/**
 * Meeus rozdz. 50 (yanjunhui/meeus apsis): dokładny moment JDE, paralaksa równikowa i odległość w km
 * dla perygeum (`isApogee = false`, `kInt` całkowite) lub apogeum (`isApogee = true`, `kInt + 0.5`).
 */
export function meeusLunarApsisForK(kInt: number, isApogee: boolean): LunarApsisEvent {
  const k = isApogee ? Math.round(kInt) + 0.5 : Math.round(kInt);
  const { T, D, M, F } = evalApsisArgs(k);

  let jdeCorr = 0;
  let parallaxArcSec = 0;

  if (!isApogee) {
    jdeCorr =
      -1.6769 * Math.sin(2 * D) +
      0.4589 * Math.sin(4 * D) +
      -0.1856 * Math.sin(6 * D) +
      0.0883 * Math.sin(8 * D) +
      (-0.0773 + 0.00019 * T) * Math.sin(2 * D - M) +
      (0.0502 - 0.00013 * T) * Math.sin(M) +
      -0.046 * Math.sin(10 * D) +
      (0.0422 - 0.00011 * T) * Math.sin(4 * D - M) +
      -0.0256 * Math.sin(6 * D - M) +
      0.0253 * Math.sin(12 * D) +
      0.0237 * Math.sin(D) +
      0.0162 * Math.sin(8 * D - M) +
      -0.0145 * Math.sin(14 * D) +
      0.0129 * Math.sin(2 * F) +
      -0.0112 * Math.sin(3 * D) +
      -0.0104 * Math.sin(10 * D - M) +
      0.0086 * Math.sin(16 * D) +
      0.0069 * Math.sin(12 * D - M) +
      0.0066 * Math.sin(5 * D) +
      -0.0053 * Math.sin(2 * (D + F)) +
      -0.0052 * Math.sin(18 * D) +
      -0.0046 * Math.sin(14 * D - M) +
      -0.0041 * Math.sin(7 * D) +
      0.004 * Math.sin(2 * D + M) +
      0.0032 * Math.sin(20 * D) +
      -0.0032 * Math.sin(D + M) +
      0.0031 * Math.sin(16 * D - M) +
      -0.0029 * Math.sin(4 * D + M) +
      0.0027 * Math.sin(9 * D) +
      0.0027 * Math.sin(4 * D + 2 * F) +
      -0.0027 * Math.sin(2 * (D - M)) +
      0.0024 * Math.sin(4 * D - 2 * M) +
      -0.0021 * Math.sin(6 * D - 2 * M) +
      -0.0021 * Math.sin(22 * D) +
      -0.0021 * Math.sin(18 * D - M) +
      0.0019 * Math.sin(6 * D + M) +
      -0.0018 * Math.sin(11 * D) +
      -0.0014 * Math.sin(8 * D + M) +
      -0.0014 * Math.sin(4 * D - 2 * F) +
      -0.0014 * Math.sin(6 * D + 2 * F) +
      0.0014 * Math.sin(3 * D + M) +
      -0.0014 * Math.sin(5 * D + M) +
      0.0013 * Math.sin(13 * D) +
      0.0013 * Math.sin(20 * D - M) +
      0.0011 * Math.sin(3 * D + 2 * M) +
      -0.0011 * Math.sin(2 * (2 * D + F - M)) +
      -0.001 * Math.sin(D + 2 * M) +
      -0.0009 * Math.sin(22 * D - M) +
      -0.0008 * Math.sin(4 * F) +
      0.0008 * Math.sin(6 * D - 2 * F) +
      0.0008 * Math.sin(2 * (D - F) + M) +
      0.0007 * Math.sin(2 * M) +
      0.0007 * Math.sin(2 * F - M) +
      0.0007 * Math.sin(2 * D + 4 * F) +
      -0.0006 * Math.sin(2 * (F - M)) +
      -0.0006 * Math.sin(2 * (D - F + M)) +
      0.0006 * Math.sin(24 * D) +
      0.0005 * Math.sin(4 * (D - F)) +
      0.0005 * Math.sin(2 * (D + M)) +
      -0.0004 * Math.sin(D - M);

    parallaxArcSec =
      3629.215 +
      63.224 * Math.cos(2 * D) +
      -6.99 * Math.cos(4 * D) +
      (2.834 - 0.0071 * T) * Math.cos(2 * D - M) +
      1.927 * Math.cos(6 * D) +
      -1.263 * Math.cos(D) +
      -0.702 * Math.cos(8 * D) +
      (0.696 - 0.0017 * T) * Math.cos(M) +
      -0.69 * Math.cos(2 * F) +
      (-0.629 + 0.0016 * T) * Math.cos(4 * D - M) +
      -0.392 * Math.cos(2 * (D - F)) +
      0.297 * Math.cos(10 * D) +
      0.26 * Math.cos(6 * D - M) +
      0.201 * Math.cos(3 * D) +
      -0.161 * Math.cos(2 * D + M) +
      0.157 * Math.cos(D + M) +
      -0.138 * Math.cos(12 * D) +
      -0.127 * Math.cos(8 * D - M) +
      0.104 * Math.cos(2 * (D + F)) +
      0.104 * Math.cos(2 * (D - M)) +
      -0.079 * Math.cos(5 * D) +
      0.068 * Math.cos(14 * D) +
      0.067 * Math.cos(10 * D - M) +
      0.054 * Math.cos(4 * D + M) +
      -0.038 * Math.cos(12 * D - M) +
      -0.038 * Math.cos(4 * D - 2 * M) +
      0.037 * Math.cos(7 * D) +
      -0.037 * Math.cos(4 * D + 2 * F) +
      -0.035 * Math.cos(16 * D) +
      -0.03 * Math.cos(3 * D + M) +
      0.029 * Math.cos(D - M) +
      -0.025 * Math.cos(6 * D + M) +
      0.023 * Math.cos(2 * M) +
      0.023 * Math.cos(14 * D - M) +
      -0.023 * Math.cos(2 * (D + M)) +
      0.022 * Math.cos(6 * D - 2 * M) +
      -0.021 * Math.cos(2 * D - 2 * F - M) +
      -0.02 * Math.cos(9 * D) +
      0.019 * Math.cos(18 * D) +
      0.017 * Math.cos(6 * D + 2 * F) +
      0.014 * Math.cos(2 * F - M) +
      -0.014 * Math.cos(16 * D - M) +
      0.013 * Math.cos(4 * D - 2 * F) +
      0.012 * Math.cos(8 * D + M) +
      0.011 * Math.cos(11 * D) +
      0.01 * Math.cos(5 * D + M) +
      -0.01 * Math.cos(20 * D);
  } else {
    jdeCorr =
      0.4392 * Math.sin(2 * D) +
      0.0684 * Math.sin(4 * D) +
      (0.0456 - 0.00011 * T) * Math.sin(M) +
      (0.0426 - 0.00011 * T) * Math.sin(2 * D - M) +
      0.0212 * Math.sin(2 * F) +
      -0.0189 * Math.sin(D) +
      0.0144 * Math.sin(6 * D) +
      0.0113 * Math.sin(4 * D - M) +
      0.0047 * Math.sin(2 * (D + F)) +
      0.0036 * Math.sin(D + M) +
      0.0035 * Math.sin(8 * D) +
      0.0034 * Math.sin(6 * D - M) +
      -0.0034 * Math.sin(2 * (D - F)) +
      0.0022 * Math.sin(2 * (D - M)) +
      -0.0017 * Math.sin(3 * D) +
      0.0013 * Math.sin(4 * D + 2 * F) +
      0.0011 * Math.sin(8 * D - M) +
      0.001 * Math.sin(4 * D - 2 * M) +
      0.0009 * Math.sin(10 * D) +
      0.0007 * Math.sin(3 * D + M) +
      0.0006 * Math.sin(2 * M) +
      0.0005 * Math.sin(2 * D + M) +
      0.0005 * Math.sin(2 * (D + M)) +
      0.0004 * Math.sin(6 * D + 2 * F) +
      0.0004 * Math.sin(6 * D - 2 * M) +
      0.0004 * Math.sin(10 * D - M) +
      -0.0004 * Math.sin(5 * D) +
      -0.0004 * Math.sin(4 * D - 2 * F) +
      0.0003 * Math.sin(2 * F + M) +
      0.0003 * Math.sin(12 * D) +
      0.0003 * Math.sin(2 * D + 2 * F - M) +
      -0.0003 * Math.sin(D - M);

    parallaxArcSec =
      3245.251 +
      -9.147 * Math.cos(2 * D) +
      -0.841 * Math.cos(D) +
      0.697 * Math.cos(2 * F) +
      (-0.656 + 0.0016 * T) * Math.cos(M) +
      0.355 * Math.cos(4 * D) +
      0.159 * Math.cos(2 * D - M) +
      0.127 * Math.cos(D + M) +
      0.065 * Math.cos(4 * D - M) +
      0.052 * Math.cos(6 * D) +
      0.043 * Math.cos(2 * D + M) +
      0.031 * Math.cos(2 * (D + F)) +
      -0.023 * Math.cos(2 * (D - F)) +
      0.022 * Math.cos(2 * (D - M)) +
      0.019 * Math.cos(2 * (D + M)) +
      -0.016 * Math.cos(2 * M) +
      0.014 * Math.cos(6 * D - M) +
      0.01 * Math.cos(8 * D);
  }

  const jde = evalMeanApsisJDE(T) + jdeCorr;
  const parallaxRad = (parallaxArcSec / 3600) * DEG_TO_RAD;
  const distanceKm = EARTH_EQUATORIAL_RADIUS_KM / Math.max(1e-6, Math.sin(parallaxRad));

  return {
    k,
    jde,
    utcMs: jdeToUtcMs(jde),
    parallaxArcSec,
    distanceKm,
  };
}

export interface LunarMonthlyTurningPoint {
  k: number;
  utcMs: number;
  decDeg: number;
  prevMonthDecDeg: number;
  nextMonthDecDeg: number;
  /** Zmiana wartości bezwzględnej |δ| względem poprzedniego miesiąca [°] (typowo -0,26° .. +0,26°). */
  deltaAbsFromPrevDeg: number;
}

export interface LunarStandstillCycleInfo {
  draconic: DraconicMonthBounds;
  /** Najbliższe północne maksimum deklinacji w bieżącym cyklu (~+18,13° .. +28,73°). */
  northStandstill: LunarMonthlyTurningPoint;
  /** Najbliższe południowe minimum deklinacji w bieżącym cyklu (~-18,13° .. -28,73°). */
  southStandstill: LunarMonthlyTurningPoint;
  /** Najbliższe perygeum Księżyca (Meeus rozdz. 50). */
  nearestPerigee: LunarApsisEvent;
  /** Najbliższe apogeum Księżyca (Meeus rozdz. 50). */
  nearestApogee: LunarApsisEvent;
  /** Średnia pół-amplituda deklinacji bieżącego miesiąca [°] = (|δ_N| + |δ_S|) / 2. */
  halfSpanDeg: number;
  /**
   * Znormalizowana faza cyklu 18,61-letniego [0..1]:
   * - 0.00 = Mały Postój (±18,13°, znacznie węższa niż Słońce)
   * - 0.50 = Faza pośrednia (±23,44°, równa zwrotnikom Słońca)
   * - 1.00 = Wielki Postój (±28,73°, znacznie szersza niż Słońce)
   */
  standstillFactor: number;
  /** Porównanie bieżącej szerokości orbity Księżyca ze zwrotnikami Słońca (±23,44°). */
  widthRelativeToSun: 'narrower' | 'matching' | 'wider';
}

/**
 * Zwraca kompletny stan bieżącego miesiąca smoczego, punktów zawracania (Meeus rozdz. 52)
 * oraz perygeum/apogeum (Meeus rozdz. 50) w 18,61-letnim cyklu postojów Księżyca.
 */
export function getLunarStandstillCycleInfo(date: Date): LunarStandstillCycleInfo {
  const draconic = findDraconicMonthBounds(date);
  const centerMs = 0.5 * (draconic.prevAscNodeMs + draconic.nextAscNodeMs);
  const y = dateToDecimalYear(new Date(centerMs));
  const kApprox = Math.round((y - 2000.03) * 13.3686);

  const pickClosest = (isNorth: boolean): LunarMonthlyTurningPoint => {
    let bestK = kApprox;
    let best = meeusLunarMaxDeclinationForK(kApprox, isNorth);
    let bestDist = Math.abs(best.utcMs - centerMs);
    for (const dk of [-2, -1, 1, 2]) {
      const cand = meeusLunarMaxDeclinationForK(kApprox + dk, isNorth);
      const dist = Math.abs(cand.utcMs - centerMs);
      if (dist < bestDist) {
        bestK = kApprox + dk;
        best = cand;
        bestDist = dist;
      }
    }
    const prevM = meeusLunarMaxDeclinationForK(bestK - 1, isNorth);
    const nextM = meeusLunarMaxDeclinationForK(bestK + 1, isNorth);
    return {
      k: bestK,
      utcMs: best.utcMs,
      decDeg: best.decDeg,
      prevMonthDecDeg: prevM.decDeg,
      nextMonthDecDeg: nextM.decDeg,
      deltaAbsFromPrevDeg: Math.abs(best.decDeg) - Math.abs(prevM.decDeg),
    };
  };

  const kApsisApprox = Math.round((y - 1999.97) * 13.2555);
  const pickClosestApsis = (isApogee: boolean): LunarApsisEvent => {
    let best = meeusLunarApsisForK(kApsisApprox, isApogee);
    let bestDist = Math.abs(best.utcMs - date.getTime());
    for (const dk of [-2, -1, 1, 2]) {
      const cand = meeusLunarApsisForK(kApsisApprox + dk, isApogee);
      const dist = Math.abs(cand.utcMs - date.getTime());
      if (dist < bestDist) {
        best = cand;
        bestDist = dist;
      }
    }
    return best;
  };

  const northStandstill = pickClosest(true);
  const southStandstill = pickClosest(false);
  const nearestPerigee = pickClosestApsis(false);
  const nearestApogee = pickClosestApsis(true);

  const halfSpanDeg = 0.5 * (Math.abs(northStandstill.decDeg) + Math.abs(southStandstill.decDeg));
  const standstillFactor = Math.max(
    0,
    Math.min(
      1,
      (halfSpanDeg - LUNAR_MINOR_STANDSTILL_EXTREME_DEG) /
        (LUNAR_MAJOR_STANDSTILL_EXTREME_DEG - LUNAR_MINOR_STANDSTILL_EXTREME_DEG)
    )
  );
  const widthRelativeToSun: 'narrower' | 'matching' | 'wider' =
    halfSpanDeg < SOLAR_TROPIC_OBLIQUITY_DEG - 0.35
      ? 'narrower'
      : halfSpanDeg > SOLAR_TROPIC_OBLIQUITY_DEG + 0.35
        ? 'wider'
        : 'matching';

  return {
    draconic,
    northStandstill,
    southStandstill,
    nearestPerigee,
    nearestApogee,
    halfSpanDeg,
    standstillFactor,
    widthRelativeToSun,
  };
}

export interface DraconicLunarEphemerisSample {
  timeMs: number;
  lonDeg: number;
  eclLatDeg: number;
  raDeg: number;
  decDeg: number;
  distAU: number;
}

export interface DraconicLunarOrbitEphemeris {
  cacheKey: string;
  cycleInfo: LunarStandstillCycleInfo;
  /** Próbki bieżącego miesiąca smoczego [☊_k .. ☊_{k+1}]. */
  samples: DraconicLunarEphemerisSample[];
  /** Próbki poprzedniego miesiąca smoczego [☊_{k-1} .. ☊_k] — pokazuje dryf kolejnych obiegów. */
  prevMonthSamples: DraconicLunarEphemerisSample[];
  /** Próbki kolejnego miesiąca smoczego [☊_{k+1} .. ☊_{k+2}]. */
  nextMonthSamples: DraconicLunarEphemerisSample[];
  /** Rzeczywisty punkt zawracania północnego (maksymalnej deklinacji +δ_N) na bieżącym łuku. */
  northPeakSample: DraconicLunarEphemerisSample;
  /** Rzeczywisty punkt zawracania południowego (minimalnej deklinacji -δ_S) na bieżącym łuku. */
  southPeakSample: DraconicLunarEphemerisSample;
  /** Rzeczywiste cofnięcie długości ekliptycznej węzła między początkiem a końcem miesiąca smoczego [°] (~1,44°). */
  nodeRegressionDeg: number;
  evalDistanceAtRaDec: (raDeg: number, decDeg?: number) => number;
}

let cachedSharedDraconicOrbit: DraconicLunarOrbitEphemeris | null = null;

export function evalMoonGeocentricEquatorialOfDate(dateMs: number): DraconicLunarEphemerisSample {
  const time = new Astronomy.AstroTime(new Date(dateMs));
  const moonEcl = Astronomy.EclipticGeoMoon(time);
  const dDays = (dateMs - 946728000000) / 86400000;
  const epsRad = ((23.43929111 - 0.0000003563 * dDays) * Math.PI) / 180;
  const cosEps = Math.cos(epsRad);
  const sinEps = Math.sin(epsRad);
  const lam = (moonEcl.lon * Math.PI) / 180;
  const bet = (moonEcl.lat * Math.PI) / 180;
  const cosB = Math.cos(bet);
  const sinB = Math.sin(bet);
  const ux = cosB * Math.cos(lam);
  const uy = cosB * Math.sin(lam) * cosEps - sinB * sinEps;
  const uz = Math.max(-1, Math.min(1, cosB * Math.sin(lam) * sinEps + sinB * cosEps));
  const raDeg = (((Math.atan2(uy, ux) * 180) / Math.PI) % 360 + 360) % 360;
  const decDeg = (Math.asin(uz) * 180) / Math.PI;
  const lonDeg = ((moonEcl.lon % 360) + 360) % 360;
  return {
    timeMs: dateMs,
    lonDeg,
    eclLatDeg: moonEcl.lat,
    raDeg,
    decDeg,
    distAU: moonEcl.dist,
  };
}

function sampleSpanEphemeris(
  startMs: number,
  endMs: number,
  segments: number
): DraconicLunarEphemerisSample[] {
  const spanMs = Math.max(1, endMs - startMs);
  const out: DraconicLunarEphemerisSample[] = [];
  for (let i = 0; i <= segments; i++) {
    const tMs = startMs + (i / segments) * spanMs;
    out.push(evalMoonGeocentricEquatorialOfDate(tMs));
  }
  return out;
}

/**
 * Wspólny dla obu widoków 3D (Dysk 3D / Podwójny Torus oraz 4 Torusy) generator
 * rzeczywistej, otwartej trajektorii Księżyca dla bieżącego i sąsiednich miesięcy smoczych
 * wg Meeusa (rozdz. 50–52) i efemeryd ELP-2000/82.
 */
export function getDraconicLunarOrbitEphemeris(
  currentDate: Date,
  segments = 192
): DraconicLunarOrbitEphemeris {
  const cycleInfo = getLunarStandstillCycleInfo(currentDate);
  const k = cycleInfo.draconic.draconicIndex;
  const cacheKey = `${k}|${segments}`;
  if (cachedSharedDraconicOrbit && cachedSharedDraconicOrbit.cacheKey === cacheKey) {
    return cachedSharedDraconicOrbit;
  }

  const { prevAscNodeMs, nextAscNodeMs } = cycleInfo.draconic;
  const prevPrevAscNodeMs = jdeToUtcMs(meeusLunarNodePassageJDE(k - 1));
  const nextNextAscNodeMs = jdeToUtcMs(meeusLunarNodePassageJDE(k + 2));

  const samples = sampleSpanEphemeris(prevAscNodeMs, nextAscNodeMs, segments);
  const adjSegs = Math.max(72, Math.round(segments * 0.5));
  const prevMonthSamples = sampleSpanEphemeris(prevPrevAscNodeMs, prevAscNodeMs, adjSegs);
  const nextMonthSamples = sampleSpanEphemeris(nextAscNodeMs, nextNextAscNodeMs, adjSegs);

  let northPeakSample = samples[0];
  let southPeakSample = samples[0];
  for (const smp of samples) {
    if (smp.decDeg > northPeakSample.decDeg) northPeakSample = smp;
    if (smp.decDeg < southPeakSample.decDeg) southPeakSample = smp;
  }

  const startLon = samples[0].lonDeg;
  const endLon = samples[samples.length - 1].lonDeg;
  const nodeRegressionDeg = ((((startLon - endLon) % 360) + 540) % 360) - 180;

  const evalDistanceAtRaDec = (raDeg: number): number => {
    const targetRa = ((raDeg % 360) + 360) % 360;
    let bestDist = samples[0].distAU;
    let minDiff = 999;
    for (const smp of samples) {
      const diff = Math.abs(((smp.raDeg - targetRa + 540) % 360) - 180);
      if (diff < minDiff) {
        minDiff = diff;
        bestDist = smp.distAU;
      }
    }
    return bestDist;
  };

  cachedSharedDraconicOrbit = {
    cacheKey,
    cycleInfo,
    samples,
    prevMonthSamples,
    nextMonthSamples,
    northPeakSample,
    southPeakSample,
    nodeRegressionDeg,
    evalDistanceAtRaDec,
  };
  return cachedSharedDraconicOrbit;
}
