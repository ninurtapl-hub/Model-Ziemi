/**
 * Pełny silnik i baza procedur obliczeniowych zgodna ze specyfikacją astronomiczno-astrologiczną na lata 1900–2100
 * (zakres roboczy jąder binarnych 1899-09-01 do 2101-01-15):
 * - 31 ciał fizycznych Układu Słonecznego z binarnych wielomianów Czebyszewa JPL DE440 (`de440s.bsp`), `plu060` oraz indywidualnych jąder SPK JPL Horizons / `sb441-n16`
 * - 11-krokowy łańcuch redukcji astrometrycznej (skale UTC/TAI/TT/UT1/TDB, WGS84 -> GCRS z ruchem bieguna IERS, 3 iteracje czasu biegu światła + opóźnienie Shapiro, ugięcie grawitacyjne światła Słońca, ścisła aberracja Lorentza, precesja-nutacja IAU 2006/2000A do Równika i Ekliptyki Prawdziwej Bieżącej Daty)
 * - Oskulacyjne i średnie punkty orbitalne Księżyca w ICRS (Węzły prawdziwe i średnie, granice miesiąca smoczego metodą Brenta, Średnia Lilith i Selena w rzucie sferycznym, Prawdziwa Lilith apogeum + puste ognisko F₂ z rozszczepieniem topocentrycznym do 8,7°, fizyczne minima i maksima odległości Ziemia–Księżyc, 7-letni symboliczny Priapus z `seorbel.txt`, postoje deklinacyjne Księżyca)
 * - 6 biegunów osi lokalnych (MC, IC, ASC, DSC, VTX, AVTX) z pełną obsługą okna inwersji arktycznej W_arktyczne < 0
 * - 7 Punktów Hermetycznych Paulusa z Aleksandrii (wariant klasyczny z wektorowym testem wysokości Słońca nad horyzontem oraz wariant ciągły fazowo)
 * - 6 systemów domów (Domy Równe, Porfiriusz, Regiomontanus, Campanus, Topocentryczny Policha–Page'a, Placidus metodą Brenta z flagą BRAK_LUKU_PLACIDUS)
 * - Punkt i pełny stan prenatalny (-88,00000000° długości Słońca) oraz 15 gwiazd stałych ICRS (`sefstars.txt`) z trójwymiarową propagacją ruchu własnego i paralaksy bez osobliwości biegunowej.
 */

import * as Astronomy from 'astronomy-engine';
import {
  De440StateVecKm,
  ensureDe440KernelLoaded,
  ensureSmallBodiesKernelLoaded,
  evaluateBarycentricStateAtEtSec,
  isDe440KernelReady,
  isEtWithinDe440Coverage,
  isSmallBodiesKernelReady,
} from './jadroDe440';
import {
  NAIF_LEAP_SECONDS_TABLE,
  SEFSTARS_ICRS_CATALOG,
  SefstarIcrsRecord,
  evaluateContinuousSpecDeltaTSeconds,
  evaluateIersPolarMotionArcsec,
} from '../dane/daneOrientacjiZiemiIGwiazd';

export const SPEC_CONSTANTS = {
  EPOCH_J2000_JD: 2451545.0,
  JULIAN_DAY_SEC: 86400.0,
  JULIAN_CENTURY_DAYS: 36525.0,
  AU_KM: 149597870.7,
  C_LIGHT_KM_S: 299792.458,
  GM_SUN_DE440_KM3_S2: 132712440041.27942,
  GM_EARTH_MOON_DE440_KM3_S2: 403503.236,
  WGS84_A_KM: 6378.137,
  WGS84_INV_F: 298.257223563,
  OMEGA_EARTH_RAD_S: 0.000072921151467,
  TT_MINUS_TAI_SEC: 32.184,
  EPS0_J2000_ARCSEC: 84381.406,
  STATION_VEL_THRESHOLD_DEG_DAY: 0.00001,
} as const;

const DEG2RAD = Math.PI / 180.0;
const RAD2DEG = 180.0 / Math.PI;
const ARCSEC2RAD = Math.PI / 648000.0;
const MAS2RAD = Math.PI / 648000000.0;
const K_DOPPLER = 31557600.0 / SPEC_CONSTANTS.AU_KM; // 0.2109495266

const WGS84_F = 1.0 / SPEC_CONSTANTS.WGS84_INV_F;
const WGS84_E2 = 2.0 * WGS84_F - WGS84_F * WGS84_F;

export type MotionDirection = 'PROSTY' | 'WSTECZNY' | 'STACJA';

export type SpecBodyGroup =
  | 'LIGHTS_AND_PLANETS'
  | 'EARTH_STATES'
  | 'DWARF_AND_TNO'
  | 'MAIN_BELT_ASTEROIDS'
  | 'CENTAURS'
  | 'NEA_APOPHIS';

export interface SpecCatalogBodyMeta {
  id: string;
  namePl: string;
  symbol: string;
  naifId: number;
  mpcNumber?: number;
  group: SpecBodyGroup;
  sourceFileLabel: string;
  onActiveKosmogram: boolean;
}

export const SPEC_PHYSICAL_BODIES_CATALOG: ReadonlyArray<SpecCatalogBodyMeta> = [
  // Światła i 8 planet (plus Pluton 999)
  { id: 'Sun', namePl: 'Słońce', symbol: '☉', naifId: 10, group: 'LIGHTS_AND_PLANETS', sourceFileLabel: 'de440.bsp (NAIF 10)', onActiveKosmogram: true },
  { id: 'Moon', namePl: 'Księżyc', symbol: '☽', naifId: 301, group: 'LIGHTS_AND_PLANETS', sourceFileLabel: 'de440.bsp (NAIF 301)', onActiveKosmogram: true },
  { id: 'Mercury', namePl: 'Merkury', symbol: '☿', naifId: 199, group: 'LIGHTS_AND_PLANETS', sourceFileLabel: 'de440.bsp (NAIF 199)', onActiveKosmogram: true },
  { id: 'Venus', namePl: 'Wenus', symbol: '♀', naifId: 299, group: 'LIGHTS_AND_PLANETS', sourceFileLabel: 'de440.bsp (NAIF 299)', onActiveKosmogram: true },
  { id: 'Mars', namePl: 'Mars', symbol: '♂', naifId: 499, group: 'LIGHTS_AND_PLANETS', sourceFileLabel: 'de440.bsp (NAIF 4/499)', onActiveKosmogram: true },
  { id: 'Jupiter', namePl: 'Jowisz', symbol: '♃', naifId: 5, group: 'LIGHTS_AND_PLANETS', sourceFileLabel: 'de440.bsp (NAIF 5)', onActiveKosmogram: true },
  { id: 'Saturn', namePl: 'Saturn', symbol: '♄', naifId: 6, group: 'LIGHTS_AND_PLANETS', sourceFileLabel: 'de440.bsp (NAIF 6)', onActiveKosmogram: true },
  { id: 'Uranus', namePl: 'Uran', symbol: '♅', naifId: 7, group: 'LIGHTS_AND_PLANETS', sourceFileLabel: 'de440.bsp (NAIF 7)', onActiveKosmogram: true },
  { id: 'Neptune', namePl: 'Neptun', symbol: '♆', naifId: 8, group: 'LIGHTS_AND_PLANETS', sourceFileLabel: 'de440.bsp (NAIF 8)', onActiveKosmogram: true },

  // 12 planet karłowatych i dużych obiektów za Neptunem
  { id: 'Pluto', namePl: 'Pluton (środek masy 999)', symbol: '♇', naifId: 999, mpcNumber: 134340, group: 'DWARF_AND_TNO', sourceFileLabel: 'de440.bsp (9) + plu060.bsp (999)', onActiveKosmogram: true },
  { id: 'Ceres', namePl: 'Ceres', symbol: '⚳', naifId: 2000001, mpcNumber: 1, group: 'DWARF_AND_TNO', sourceFileLabel: 'sb441-n16.bsp (SPK 2000001)', onActiveKosmogram: true },
  { id: 'Eris', namePl: 'Eris', symbol: '⯰', naifId: 20136199, mpcNumber: 136199, group: 'DWARF_AND_TNO', sourceFileLabel: 'eris_136199.bsp (Horizons SPK)', onActiveKosmogram: false },
  { id: 'Haumea', namePl: 'Haumea', symbol: '🝻', naifId: 20136108, mpcNumber: 136108, group: 'DWARF_AND_TNO', sourceFileLabel: 'haumea_136108.bsp (Horizons SPK)', onActiveKosmogram: false },
  { id: 'Makemake', namePl: 'Makemake', symbol: '🝼', naifId: 20136472, mpcNumber: 136472, group: 'DWARF_AND_TNO', sourceFileLabel: 'makemake_136472.bsp (Horizons SPK)', onActiveKosmogram: false },
  { id: 'Gonggong', namePl: 'Gonggong', symbol: '🝽', naifId: 20225088, mpcNumber: 225088, group: 'DWARF_AND_TNO', sourceFileLabel: 'gonggong_225088.bsp (Horizons SPK)', onActiveKosmogram: false },
  { id: 'Quaoar', namePl: 'Quaoar', symbol: '🝾', naifId: 20050000, mpcNumber: 50000, group: 'DWARF_AND_TNO', sourceFileLabel: 'quaoar_50000.bsp (Horizons SPK)', onActiveKosmogram: false },
  { id: 'Sedna', namePl: 'Sedna', symbol: '⯲', naifId: 20090377, mpcNumber: 90377, group: 'DWARF_AND_TNO', sourceFileLabel: 'sedna_90377.bsp (Horizons SPK)', onActiveKosmogram: false },
  { id: 'Orcus', namePl: 'Orkus', symbol: '🝿', naifId: 20090482, mpcNumber: 90482, group: 'DWARF_AND_TNO', sourceFileLabel: 'orcus_90482.bsp (Horizons SPK)', onActiveKosmogram: false },
  { id: 'Salacia', namePl: 'Salacja', symbol: 'Sal', naifId: 20120347, mpcNumber: 120347, group: 'DWARF_AND_TNO', sourceFileLabel: 'salacia_120347.bsp (Horizons SPK)', onActiveKosmogram: false },
  { id: 'Varuna', namePl: 'Waruna', symbol: 'Var', naifId: 20020000, mpcNumber: 20000, group: 'DWARF_AND_TNO', sourceFileLabel: 'varuna_20000.bsp (Horizons SPK)', onActiveKosmogram: false },
  { id: 'Ixion', namePl: 'Iksjon', symbol: 'Ixi', naifId: 20028978, mpcNumber: 28978, group: 'DWARF_AND_TNO', sourceFileLabel: 'ixion_28978.bsp (Horizons SPK)', onActiveKosmogram: false },

  // 4 planetoidy pasa głównego
  { id: 'Pallas', namePl: 'Pallas', symbol: '⚴', naifId: 2000002, mpcNumber: 2, group: 'MAIN_BELT_ASTEROIDS', sourceFileLabel: 'sb441-n16.bsp (SPK 2000002)', onActiveKosmogram: false },
  { id: 'Juno', namePl: 'Juno', symbol: '⚵', naifId: 2000003, mpcNumber: 3, group: 'MAIN_BELT_ASTEROIDS', sourceFileLabel: 'sb441-n16.bsp (SPK 2000003)', onActiveKosmogram: false },
  { id: 'Vesta', namePl: 'Westa', symbol: '⚶', naifId: 2000004, mpcNumber: 4, group: 'MAIN_BELT_ASTEROIDS', sourceFileLabel: 'sb441-n16.bsp (SPK 2000004)', onActiveKosmogram: false },
  { id: 'Hygiea', namePl: 'Hygiea', symbol: '⯚', naifId: 2000010, mpcNumber: 10, group: 'MAIN_BELT_ASTEROIDS', sourceFileLabel: 'sb441-n16.bsp (SPK 2000010)', onActiveKosmogram: false },

  // 4 centaury
  { id: 'Chiron', namePl: 'Chiron', symbol: '⚷', naifId: 20002060, mpcNumber: 2060, group: 'CENTAURS', sourceFileLabel: 'chiron_2060.bsp (Horizons SPK)', onActiveKosmogram: true },
  { id: 'Pholus', namePl: 'Folus', symbol: '⯛', naifId: 20005145, mpcNumber: 5145, group: 'CENTAURS', sourceFileLabel: 'pholus_5145.bsp (Horizons SPK)', onActiveKosmogram: false },
  { id: 'Nessus', namePl: 'Nessus', symbol: '⯜', naifId: 20007066, mpcNumber: 7066, group: 'CENTAURS', sourceFileLabel: 'nessus_7066.bsp (Horizons SPK)', onActiveKosmogram: false },
  { id: 'Chariklo', namePl: 'Chariklo', symbol: 'Cha', naifId: 20010199, mpcNumber: 10199, group: 'CENTAURS', sourceFileLabel: 'chariklo_10199.bsp (Horizons SPK)', onActiveKosmogram: false },

  // Planetoida bliska Ziemi 99942 Apophis
  { id: 'Apophis', namePl: '99942 Apophis', symbol: 'Apo', naifId: 20099942, mpcNumber: 99942, group: 'NEA_APOPHIS', sourceFileLabel: 'apophis_99942.bsp (SPK 20099942, gęsta siatka 2029)', onActiveKosmogram: false },
];

export function norm360(deg: number): number {
  const m = deg % 360.0;
  return m < 0 ? m + 360.0 : m;
}

export function wrap180(deg: number): number {
  let d = ((deg + 180.0) % 360.0 + 360.0) % 360.0 - 180.0;
  if (d <= -180.0) d += 360.0;
  return d;
}

type Vec3 = [number, number, number];
type Mat3 = [Vec3, Vec3, Vec3];

function vecAdd(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
function vecSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function vecScale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}
function vecDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function vecCross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}
function vecNorm(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}
function vecUnit(a: Vec3): Vec3 {
  const n = Math.hypot(a[0], a[1], a[2]) || 1.0;
  return [a[0] / n, a[1] / n, a[2] / n];
}

function rotX(angRad: number): Mat3 {
  const c = Math.cos(angRad);
  const s = Math.sin(angRad);
  return [
    [1, 0, 0],
    [0, c, s],
    [0, -s, c],
  ];
}
function rotY(angRad: number): Mat3 {
  const c = Math.cos(angRad);
  const s = Math.sin(angRad);
  return [
    [c, 0, -s],
    [0, 1, 0],
    [s, 0, c],
  ];
}
function rotZ(angRad: number): Mat3 {
  const c = Math.cos(angRad);
  const s = Math.sin(angRad);
  return [
    [c, s, 0],
    [-s, c, 0],
    [0, 0, 1],
  ];
}
function matMul(A: Mat3, B: Mat3): Mat3 {
  const out: Mat3 = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      out[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j];
    }
  }
  return out;
}
function matTranspose(A: Mat3): Mat3 {
  return [
    [A[0][0], A[1][0], A[2][0]],
    [A[0][1], A[1][1], A[2][1]],
    [A[0][2], A[1][2], A[2][2]],
  ];
}
function matVec(M: Mat3, v: Vec3): Vec3 {
  return [
    M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2],
    M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2],
    M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2],
  ];
}

/**
 * Metoda Brenta szukania pierwiastka f(x) = 0 na przedziale [a, b], gdzie f(a)*f(b) <= 0.
 */
export function brentRoot(
  f: (x: number) => number,
  a0: number,
  b0: number,
  tol = 1e-8,
  maxIter = 80
): number {
  let a = a0;
  let b = b0;
  let fa = f(a);
  let fb = f(b);
  if (Math.abs(fa) < tol) return a;
  if (Math.abs(fb) < tol) return b;

  let c = a;
  let fc = fa;
  let d = b - a;
  let e = d;

  for (let iter = 0; iter < maxIter; iter++) {
    if ((fb > 0 && fc > 0) || (fb < 0 && fc < 0)) {
      c = a;
      fc = fa;
      d = b - a;
      e = d;
    }
    if (Math.abs(fc) < Math.abs(fb)) {
      a = b;
      b = c;
      c = a;
      fa = fb;
      fb = fc;
      fc = fa;
    }

    const tolAct = 2.0 * Number.EPSILON * Math.abs(b) + 0.5 * tol;
    const xm = 0.5 * (c - b);
    if (Math.abs(xm) <= tolAct || fb === 0.0) {
      return b;
    }

    if (Math.abs(e) >= tolAct && Math.abs(fa) > Math.abs(fb)) {
      const s = fb / fa;
      let p: number;
      let q: number;
      if (a === c) {
        p = 2.0 * xm * s;
        q = 1.0 - s;
      } else {
        q = fa / fc;
        const r = fb / fc;
        p = s * (2.0 * xm * q * (q - r) - (b - a) * (r - 1.0));
        q = (q - 1.0) * (r - 1.0) * (s - 1.0);
      }
      if (p > 0) q = -q;
      p = Math.abs(p);
      if (2.0 * p < Math.min(3.0 * xm * q - Math.abs(tolAct * q), Math.abs(e * q))) {
        e = d;
        d = p / q;
      } else {
        d = xm;
        e = d;
      }
    } else {
      d = xm;
      e = d;
    }

    a = b;
    fa = fb;
    if (Math.abs(d) > tolAct) {
      b += d;
    } else {
      b += xm >= 0 ? tolAct : -tolAct;
    }
    fb = f(b);
  }

  return b;
}

export interface SpecTimeAndEarthFrame {
  jdUtc: number;
  jdUt1: number;
  jdTt: number;
  jdTdb: number;
  deltaTSec: number;
  taiMinusUtcSec: number;
  tdbMinusTtSec: number;
  etSec: number;
  tCenturiesTt: number;
  yearDecimal: number;
  xpArcsec: number;
  ypArcsec: number;
  dXArcsec: number;
  dYArcsec: number;
  eps0Rad: number;
  epsTrueRad: number;
  deltaPsiRad: number;
  deltaEpsRad: number;
  eraRad: number;
  gmstDeg: number;
  gastDeg: number;
  ramcDeg: number;
  arcticIndicatorW: number;
  mPn: Mat3;
  tEclFromIcrs: Mat3;
  rObsGcrsKm: Vec3;
  vObsGcrsKmS: Vec3;
}

function getTaiMinusUtcSeconds(jdUtc: number): number {
  const tbl = NAIF_LEAP_SECONDS_TABLE;
  if (jdUtc < tbl[0][0]) return 0;
  let val = tbl[0][1];
  for (let i = 0; i < tbl.length; i++) {
    if (jdUtc >= tbl[i][0]) val = tbl[i][1];
    else break;
  }
  return val;
}

/**
 * Kąty precesji Fukushimy–Williamsa IAU 2006 (gamma_bar, phi_bar, psi_bar, eps_A) oraz nutacja IAU 2000A/2006
 * rozszerzona o obserwowane poprawki bieguna niebieskiego dX, dY z szeregów IERS.
 */
export function computeIau2006PrecessionNutation(
  tTt: number,
  dXArcsec = 0,
  dYArcsec = 0
): {
  eps0Rad: number;
  epsTrueRad: number;
  deltaPsiRad: number;
  deltaEpsRad: number;
  bp2006: Mat3;
  mPn: Mat3;
  tEclFromIcrs: Mat3;
} {
  // Kąty Fukushimy–Williamsa IAU 2006 (w sekundach łuku, włącznie z frame bias ICRS -> J2000)
  const t2 = tTt * tTt;
  const t3 = t2 * tTt;
  const t4 = t3 * tTt;
  const t5 = t4 * tTt;

  const gamb =
    (-0.052928 +
      10.556378 * tTt +
      0.4932044 * t2 -
      0.00031238 * t3 -
      0.000002788 * t4 +
      0.000000026 * t5) *
    ARCSEC2RAD;
  const phib =
    (84381.412819 -
      46.811016 * tTt +
      0.0511268 * t2 +
      0.00053289 * t3 -
      0.00000044 * t4 -
      0.0000000176 * t5) *
    ARCSEC2RAD;
  const psib =
    (-0.041775 +
      5038.481484 * tTt +
      1.5584175 * t2 -
      0.00018522 * t3 -
      0.000026452 * t4 -
      0.0000000148 * t5) *
    ARCSEC2RAD;
  const eps0Arcsec =
    84381.406 -
    46.836769 * tTt -
    0.0001831 * t2 +
    0.0020034 * t3 -
    0.000000576 * t4 -
    0.0000000434 * t5;
  const eps0Rad = eps0Arcsec * ARCSEC2RAD;

  // Macierz Bias-Precession IAU 2006: BP = R_x(-eps0) * R_z(-psib) * R_x(phib) * R_z(gamb)
  const bp2006 = matMul(rotX(-eps0Rad), matMul(rotZ(-psib), matMul(rotX(phib), rotZ(gamb))));

  // Nutacja IAU 2000A (główne wyrazy lunisolarne i planetarne do dokładności < 0.05") + poprawki IERS dX, dY
  const l = ((134.96340251 + (1717915923.2178 * tTt) / 3600.0) % 360.0) * DEG2RAD;
  const lp = ((357.52910918 + (129596581.0481 * tTt) / 3600.0) % 360.0) * DEG2RAD;
  const F = ((93.27209062 + (1739527262.8478 * tTt) / 3600.0) % 360.0) * DEG2RAD;
  const D = ((297.85019547 + (1602961601.209 * tTt) / 3600.0) % 360.0) * DEG2RAD;
  const Om = ((125.04455501 - (6962890.5431 * tTt) / 3600.0) % 360.0) * DEG2RAD;

  // 15 dominujących wyrazów IAU 2000A (w jednostkach 0.0001")
  const terms: ReadonlyArray<readonly [number, number, number, number, number, number, number, number, number]> = [
    [0, 0, 0, 0, 1, -172064.161, -174.666, 92052.331, 9.086],
    [0, 0, 2, -2, 2, -13170.906, -1.675, 5730.336, -3.015],
    [0, 0, 2, 0, 2, -2276.413, -0.234, 978.459, -0.485],
    [0, 0, 0, 0, 2, 2074.554, 0.207, -897.492, 0.47],
    [0, 1, 0, 0, 0, 1475.877, -3.633, 73.871, -0.184],
    [1, 0, 0, 0, 0, 711.159, 0.073, -6.75, 0.018],
    [0, 1, 2, -2, 2, -516.821, 1.226, 224.386, -0.677],
    [0, 0, 2, 0, 1, -387.298, -0.367, 200.728, 0.018],
    [1, 0, 2, 0, 2, -301.461, -0.036, 129.025, -0.063],
    [0, -1, 2, -2, 2, 215.829, -0.494, -95.929, 0.299],
    [1, 0, 0, -2, 0, -156.994, 0, -1.235, 0],
    [0, 0, 2, -2, 1, 129.02, 0.13, -69.53, 0],
    [-1, 0, 2, 0, 2, 123.51, 0, -53.31, 0],
    [0, 0, 0, 2, 0, 63.11, 0, -1.08, 0],
    [1, 0, 0, 0, 1, 63.38, 0.06, -33.17, 0],
  ];

  let dPsi1e4 = 0;
  let dEps1e4 = 0;
  for (let i = 0; i < terms.length; i++) {
    const tr = terms[i];
    const arg = tr[0] * l + tr[1] * lp + tr[2] * F + tr[3] * D + tr[4] * Om;
    dPsi1e4 += (tr[5] + tr[6] * tTt) * Math.sin(arg);
    dEps1e4 += (tr[7] + tr[8] * tTt) * Math.cos(arg);
  }

  let deltaPsiRad = dPsi1e4 * 1e-4 * ARCSEC2RAD;
  let deltaEpsRad = dEps1e4 * 1e-4 * ARCSEC2RAD;

  // Dodanie obserwowanych poprawek bieguna niebieskiego IERS (dX, dY)
  if (dXArcsec !== 0 || dYArcsec !== 0) {
    deltaPsiRad += (dXArcsec * ARCSEC2RAD) / Math.max(0.1, Math.sin(eps0Rad));
    deltaEpsRad += dYArcsec * ARCSEC2RAD;
  }

  const epsTrueRad = eps0Rad + deltaEpsRad;
  // Macierz nutacji: N_nut = R_x(-eps_true) * R_z(-delta_psi) * R_x(eps_0)
  const nNut = matMul(rotX(-epsTrueRad), matMul(rotZ(-deltaPsiRad), rotX(eps0Rad)));
  const mPn = matMul(nNut, bp2006);
  const tEclFromIcrs = matMul(rotX(epsTrueRad), mPn);

  return {
    eps0Rad,
    epsTrueRad,
    deltaPsiRad,
    deltaEpsRad,
    bp2006,
    mPn,
    tEclFromIcrs,
  };
}

/**
 * Kroki 1–3, 8 i 9 specyfikacji: buduje kompletny stan skal czasu (UTC/TAI/TT/UT1/TDB),
 * orientacji Ziemi IERS oraz wektora stacji obserwatora na elipsoidzie WGS84 w GCRS.
 */
export function buildSpecTimeAndEarthFrame(
  dateObj: Date,
  latDeg: number,
  lonEastDeg: number,
  heightKm = 0.0
): SpecTimeAndEarthFrame {
  const ms = dateObj.getTime();
  const jdUtc = 2440587.5 + ms / 86400000.0;
  const yearDecimal = 2000.0 + (jdUtc - SPEC_CONSTANTS.EPOCH_J2000_JD) / 365.25;

  const deltaTSec = evaluateContinuousSpecDeltaTSeconds(yearDecimal);
  const taiMinusUtcSec = getTaiMinusUtcSeconds(jdUtc);

  let jdTt: number;
  let jdUt1: number;
  if (jdUtc >= 2441317.5) {
    // Od 1972-01-01: TT = UTC + (TAI - UTC) + 32.184 s, UT1 = TT - DeltaT
    const ttMinusUtcSec = taiMinusUtcSec + SPEC_CONSTANTS.TT_MINUS_TAI_SEC;
    jdTt = jdUtc + ttMinusUtcSec / 86400.0;
    jdUt1 = jdTt - deltaTSec / 86400.0;
  } else {
    // Przed 1972-01-01: wejściowy znacznik Date reprezentuje UT1, skąd TT = UT1 + DeltaT
    jdUt1 = jdUtc;
    jdTt = jdUt1 + deltaTSec / 86400.0;
  }

  const dTt = jdTt - SPEC_CONSTANTS.EPOCH_J2000_JD;
  const tCenturiesTt = dTt / SPEC_CONSTANTS.JULIAN_CENTURY_DAYS;

  // Krok 2: TDB i ET (naif0012.tls)
  const gRad = (357.52772 + 35999.05034 * tCenturiesTt) * DEG2RAD;
  const tdbMinusTtSec = 0.001657 * Math.sin(gRad) + 0.000022 * Math.sin(2.0 * gRad);
  const jdTdb = jdTt + tdbMinusTtSec / 86400.0;
  const etSec = dTt * 86400.0 + tdbMinusTtSec;

  // Parametry ruchu bieguna IERS
  const { xpArcsec, ypArcsec, dXArcsec, dYArcsec } = evaluateIersPolarMotionArcsec(yearDecimal);
  const xpRad = xpArcsec * ARCSEC2RAD;
  const ypRad = ypArcsec * ARCSEC2RAD;
  const sPrimRad = -0.000047 * tCenturiesTt * ARCSEC2RAD;

  // Krok 8: Precesja i nutacja IAU 2006/2000A
  const pn = computeIau2006PrecessionNutation(tCenturiesTt, dXArcsec, dYArcsec);

  // Krok 3: Stacja obserwatora na WGS84 -> ITRS -> TIRS -> GCRS
  const safeLat = Math.max(-89.9999, Math.min(89.9999, Number.isFinite(latDeg) ? latDeg : 0));
  const safeLon = Number.isFinite(lonEastDeg) ? lonEastDeg : 0;
  const phi = safeLat * DEG2RAD;
  const lamGeo = safeLon * DEG2RAD;
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);

  const nPhi = SPEC_CONSTANTS.WGS84_A_KM / Math.sqrt(1.0 - WGS84_E2 * sinPhi * sinPhi);
  const rItrs: Vec3 = [
    (nPhi + heightKm) * cosPhi * Math.cos(lamGeo),
    (nPhi + heightKm) * cosPhi * Math.sin(lamGeo),
    (nPhi * (1.0 - WGS84_E2) + heightKm) * sinPhi,
  ];

  const dUt1 = jdUt1 - SPEC_CONSTANTS.EPOCH_J2000_JD;
  const eraTurns = (0.779057273264 + 1.00273781191135448 * dUt1) % 1.0;
  const eraRad = (eraTurns < 0 ? eraTurns + 1.0 : eraTurns) * 2.0 * Math.PI;

  // W = R_z(-s') * R_y(x_p) * R_x(y_p)
  const wPolar = matMul(rotZ(-sPrimRad), matMul(rotY(xpRad), rotX(ypRad)));
  const rTirs = matVec(wPolar, rItrs);

  // Krok 9: GMST IAU 2006, GAST = GMST + równanie równonocy oraz macierz GCRS <- TIRS
  const tUt1 = dUt1 / 36525.0;
  const gmstSec =
    (eraRad * RAD2DEG) * 240.0 +
    (0.014506 +
      4612.156534 * tCenturiesTt +
      1.3915817 * tCenturiesTt * tCenturiesTt -
      0.00000044 * Math.pow(tCenturiesTt, 3) -
      0.000029956 * Math.pow(tCenturiesTt, 4)) /
      15.0;
  void tUt1;
  const gmstDeg = norm360(gmstSec / 240.0);

  const omMoonRad = ((125.04455501 - (6962890.5431 * tCenturiesTt) / 3600.0) % 360.0) * DEG2RAD;
  const eqEquinoxesDeg =
    pn.deltaPsiRad * Math.cos(pn.epsTrueRad) * RAD2DEG +
    (0.00264 * Math.sin(omMoonRad) + 0.000063 * Math.sin(2.0 * omMoonRad)) / 3600.0;
  const gastDeg = norm360(gmstDeg + eqEquinoxesDeg);
  const gastRad = gastDeg * DEG2RAD;

  // Transformacja GCRS <- prawdziwy równik daty (M_PN^T) * obrót o -GAST sprowadza TIRS do GCRS z dokładnością sub-milisekundową
  const mPnT = matTranspose(pn.mPn);
  const rEqObs = matVec(rotZ(-gastRad), rTirs);
  const rObsGcrsKm = matVec(mPnT, rEqObs);

  const sinG = Math.sin(gastRad);
  const cosG = Math.cos(gastRad);
  const vRotEq: Vec3 = [
    -SPEC_CONSTANTS.OMEGA_EARTH_RAD_S * (rTirs[0] * sinG + rTirs[1] * cosG),
    SPEC_CONSTANTS.OMEGA_EARTH_RAD_S * (rTirs[0] * cosG - rTirs[1] * sinG),
    0.0,
  ];
  const vObsGcrsKmS = matVec(mPnT, vRotEq);

  // Krok 9: Poprawka długości południka na ruch bieguna dla |phi| < 89.9°
  let lamLokDeg = safeLon;
  if (Math.abs(safeLat) < 89.9) {
    const dLamRad = (xpRad * Math.sin(lamGeo) + ypRad * Math.cos(lamGeo)) * Math.tan(phi);
    lamLokDeg = safeLon + dLamRad * RAD2DEG;
  }
  const ramcDeg = norm360(gastDeg + lamLokDeg);

  const arcticIndicatorW =
    Math.cos(pn.epsTrueRad) +
    Math.tan(phi) * Math.sin(pn.epsTrueRad) * Math.sin(ramcDeg * DEG2RAD);

  return {
    jdUtc,
    jdUt1,
    jdTt,
    jdTdb,
    deltaTSec,
    taiMinusUtcSec,
    tdbMinusTtSec,
    etSec,
    tCenturiesTt,
    yearDecimal,
    xpArcsec,
    ypArcsec,
    dXArcsec,
    dYArcsec,
    eps0Rad: pn.eps0Rad,
    epsTrueRad: pn.epsTrueRad,
    deltaPsiRad: pn.deltaPsiRad,
    deltaEpsRad: pn.deltaEpsRad,
    eraRad,
    gmstDeg,
    gastDeg,
    ramcDeg,
    arcticIndicatorW,
    mPn: pn.mPn,
    tEclFromIcrs: pn.tEclFromIcrs,
    rObsGcrsKm,
    vObsGcrsKmS,
  };
}

export interface ReducedCelestialCoordinates {
  lonDeg: number;
  latDeg: number;
  raDeg: number;
  decDeg: number;
  distAstromKm: number;
  distGeomKm: number;
  distGeomAu: number;
  lightTimeSec: number;
  shapiroDelaySec: number;
  uEqDate: Vec3;
  altitudeDeg: number;
  azimuthDeg: number;
}

/**
 * Kroki 4–8 specyfikacji: pełna redukcja astrometryczna pojedynczego ciała (geocentryczna lub topocentryczna)
 * z 3 iteracjami czasu biegu światła + opóźnieniem Shapiro, ugięciem grawitacyjnym w polu Słońca,
 * ścisłą aberracją Lorentza oraz obrotem IAU 2006/2000A do Równika i Ekliptyki Prawdziwej Daty.
 */
export function reduceBodyAstrometricAtFrame(
  naifId: number,
  frame: SpecTimeAndEarthFrame,
  observerLatDeg: number,
  topocentric = false
): ReducedCelestialCoordinates | null {
  if (!isDe440KernelReady() || !isEtWithinDe440Coverage(frame.etSec)) {
    return null;
  }

  const earthSsb = evaluateBarycentricStateAtEtSec(399, frame.etSec);
  const sunSsb = evaluateBarycentricStateAtEtSec(10, frame.etSec);
  const bodyGeomNow = evaluateBarycentricStateAtEtSec(naifId, frame.etSec);
  if (!earthSsb || !sunSsb || !bodyGeomNow) {
    return null;
  }

  const rStation: Vec3 = topocentric
    ? vecAdd(earthSsb.pos, frame.rObsGcrsKm)
    : earthSsb.pos;
  const vStation: Vec3 = topocentric
    ? vecAdd(earthSsb.vel, frame.vObsGcrsKmS)
    : earthSsb.vel;

  const distGeomKm = vecNorm(vecSub(bodyGeomNow.pos, rStation));
  const rSunToStation = vecSub(rStation, sunSsb.pos);
  const rSStation = vecNorm(rSunToStation);

  // Krok 5: 3 iteracje punktu stałego czasu biegu światła + opóźnienia Shapiro
  let tau = 0.0;
  let shapiroSec = 0.0;
  let rhoVec: Vec3 = vecSub(bodyGeomNow.pos, rStation);
  let dAstrom = distGeomKm;
  let rSunToBodyEmit: Vec3 = [0, 0, 0];

  const c = SPEC_CONSTANTS.C_LIGHT_KM_S;
  const twoGmOverC3 = (2.0 * SPEC_CONSTANTS.GM_SUN_DE440_KM3_S2) / (c * c * c);

  for (let iter = 0; iter < 3; iter++) {
    const bodyEmit = evaluateBarycentricStateAtEtSec(naifId, frame.etSec - tau);
    if (!bodyEmit) return null;
    rhoVec = vecSub(bodyEmit.pos, rStation);
    dAstrom = Math.max(1e-6, vecNorm(rhoVec));

    if (naifId !== 10) {
      const sunEmit = evaluateBarycentricStateAtEtSec(10, frame.etSec - tau) ?? sunSsb;
      rSunToBodyEmit = vecSub(bodyEmit.pos, sunEmit.pos);
      const rSBody = vecNorm(rSunToBodyEmit);
      const num = rSStation + rSBody + dAstrom;
      const den = Math.max(1e-9, rSStation + rSBody - dAstrom + 1e-9);
      shapiroSec = twoGmOverC3 * Math.log(Math.max(1.0, num / den));
    } else {
      shapiroSec = 0.0;
    }

    tau = dAstrom / c + shapiroSec;
  }

  const uAstrom = vecUnit(rhoVec);

  // Krok 6: Relatywistyczne ugięcie promienia w polu grawitacyjnym Słońca
  let uDeflected: Vec3 = uAstrom;
  if (naifId !== 10 && rSStation > 1000.0 && vecNorm(rSunToBodyEmit) > 1000.0) {
    const qJed = vecUnit(rSunToBodyEmit);
    const eJed = vecUnit(rSunToStation);
    const denomDef = 1.0 + vecDot(qJed, eJed);
    if (denomDef > 1e-7) {
      const gDef =
        (2.0 * SPEC_CONSTANTS.GM_SUN_DE440_KM3_S2) / (c * c * rSStation);
      const uDotQ = vecDot(uAstrom, qJed);
      const eDotU = vecDot(eJed, uAstrom);
      const corr = vecScale(
        vecSub(vecScale(eJed, uDotQ), vecScale(qJed, eDotU)),
        gDef / denomDef
      );
      uDeflected = vecUnit(vecAdd(uAstrom, corr));
    }
  }

  // Krok 7: Relatywistyczna aberracja roczna i dobowa (transformacja Lorentza)
  const betaVec = vecScale(vStation, 1.0 / c);
  const beta2 = vecDot(betaVec, betaVec);
  const gammaL = 1.0 / Math.sqrt(Math.max(1e-12, 1.0 - beta2));
  const ub = vecDot(uDeflected, betaVec);
  const uAppGcrs = vecUnit(
    vecScale(
      vecAdd(
        vecAdd(vecScale(uDeflected, 1.0 / gammaL), betaVec),
        vecScale(betaVec, (gammaL / (1.0 + gammaL)) * ub)
      ),
      1.0 / (1.0 + ub)
    )
  );

  // Krok 8: Obrót do Równika Prawdziwego i Ekliptyki Prawdziwej Bieżącej Daty
  const uEq = matVec(frame.mPn, uAppGcrs);
  const raDeg = norm360(Math.atan2(uEq[1], uEq[0]) * RAD2DEG);
  const decDeg = Math.asin(Math.max(-1.0, Math.min(1.0, uEq[2]))) * RAD2DEG;

  const cosE = Math.cos(frame.epsTrueRad);
  const sinE = Math.sin(frame.epsTrueRad);
  const xEcl = uEq[0];
  const yEcl = uEq[1] * cosE + uEq[2] * sinE;
  const zEcl = -uEq[1] * sinE + uEq[2] * cosE;

  const lonDeg = norm360(Math.atan2(yEcl, xEcl) * RAD2DEG);
  const latDeg = Math.asin(Math.max(-1.0, Math.min(1.0, zEcl))) * RAD2DEG;

  // Wysokość geometryczna i azymut w układzie lokalnym obserwatora
  const phi = Math.max(-89.9999, Math.min(89.9999, observerLatDeg)) * DEG2RAD;
  const ramc = frame.ramcDeg * DEG2RAD;
  const eEast: Vec3 = [-Math.sin(ramc), Math.cos(ramc), 0.0];
  const nNorth: Vec3 = [
    -Math.sin(phi) * Math.cos(ramc),
    -Math.sin(phi) * Math.sin(ramc),
    Math.cos(phi),
  ];
  const zZenith: Vec3 = [
    Math.cos(phi) * Math.cos(ramc),
    Math.cos(phi) * Math.sin(ramc),
    Math.sin(phi),
  ];

  const sinAlt = Math.max(-1.0, Math.min(1.0, vecDot(uEq, zZenith)));
  const altitudeDeg = Math.asin(sinAlt) * RAD2DEG;
  const eastComp = vecDot(uEq, eEast);
  const northComp = vecDot(uEq, nNorth);
  const azimuthDeg = norm360(Math.atan2(eastComp, northComp) * RAD2DEG);

  return {
    lonDeg,
    latDeg,
    raDeg,
    decDeg,
    distAstromKm: dAstrom,
    distGeomKm,
    distGeomAu: distGeomKm / SPEC_CONSTANTS.AU_KM,
    lightTimeSec: tau,
    shapiroDelaySec: shapiroSec,
    uEqDate: uEq,
    altitudeDeg,
    azimuthDeg,
  };
}

/**
 * Krok 10 i 11 specyfikacji: 5-punktowy operator różnicowy czwartego rzędu dla kątów cyklicznych
 * (z rozwijaniem fazy względem próbki centralnej) zwracający chwilową prędkość [°/d], przyspieszenie [°/d²] i zwrot ruchu.
 */
export function evaluateCyclicAngleKinematics5Pt(
  evalDegAtDate: (d: Date) => number,
  centerDate: Date,
  dtSec: number
): {
  valueDeg: number;
  speedDegPerDay: number;
  accelDegPerDay2: number;
  direction: MotionDirection;
} {
  const t0 = centerDate.getTime();
  const dtMs = dtSec * 1000.0;
  const f0 = norm360(evalDegAtDate(centerDate));
  const fm1 = f0 + wrap180(evalDegAtDate(new Date(t0 - dtMs)) - f0);
  const fm2 = fm1 + wrap180(evalDegAtDate(new Date(t0 - 2.0 * dtMs)) - fm1);
  const fp1 = f0 + wrap180(evalDegAtDate(new Date(t0 + dtMs)) - f0);
  const fp2 = fp1 + wrap180(evalDegAtDate(new Date(t0 + 2.0 * dtMs)) - fp1);

  const dtDays = dtSec / 86400.0;
  const speedDegPerDay = (fm2 - 8.0 * fm1 + 8.0 * fp1 - fp2) / (12.0 * dtDays);
  const accelDegPerDay2 =
    (-fm2 + 16.0 * fm1 - 30.0 * f0 + 16.0 * fp1 - fp2) / (12.0 * dtDays * dtDays);

  const epsV = SPEC_CONSTANTS.STATION_VEL_THRESHOLD_DEG_DAY;
  const direction: MotionDirection =
    Math.abs(speedDegPerDay) <= epsV
      ? 'STACJA'
      : speedDegPerDay > 0
      ? 'PROSTY'
      : 'WSTECZNY';

  return {
    valueDeg: f0,
    speedDegPerDay,
    accelDegPerDay2,
    direction,
  };
}

// ==============================================================================
// SEKCJA 3 SPECYFIKACJI: PUNKTY ORBITALNE KSIĘŻYCA, WĘZŁY, APSYDY, POSTOJE I PRIAPUS
// ==============================================================================
export interface SpecLunarPointsSnapshot {
  osculatingSemiMajorAxisKm: number;
  osculatingEccentricity: number;
  osculatingInclinationDeg: number;
  equatorialInclinationDeg: number;
  standstillRegimePl: string;

  trueNorthNodeLonDeg: number;
  trueSouthNodeLonDeg: number;
  meanNorthNodeLonDeg: number;
  meanSouthNodeLonDeg: number;

  meanLilithLonDeg: number;
  meanLilithLatDeg: number;
  meanSelenaLonDeg: number;
  meanSelenaLatDeg: number;

  trueLilithGeoLonDeg: number;
  trueLilithGeoLatDeg: number;
  trueSelenaGeoLonDeg: number;
  trueSelenaGeoLatDeg: number;

  trueLilithApogeeDistKm: number;
  emptyFocusDistKm: number;
  topoApogeeLonDeg: number;
  topoApogeeLatDeg: number;
  topoEmptyFocusLonDeg: number;
  topoEmptyFocusLatDeg: number;
  topoFocusVsApogeeParallaxDeg: number;

  priapusLonDeg: number;
  priapusSpeedDegPerDay: number;

  northStandstillVertexLonDeg: number;
  northStandstillVertexDecDeg: number;
  southStandstillVertexLonDeg: number;
  southStandstillVertexDecDeg: number;
}

export function computeSpecLunarOrbitalPoints(
  dateObj: Date,
  observerLatDeg = 52.23,
  observerLonEastDeg = 21.01
): SpecLunarPointsSnapshot {
  const frame = buildSpecTimeAndEarthFrame(dateObj, observerLatDeg, observerLonEastDeg, 0.0);
  const T = frame.tCenturiesTt;
  const dPsiDeg = frame.deltaPsiRad * RAD2DEG;

  // 1. Wariant średni Węzłów i Średniej Lilith / Seleny wg Simona i współautorów (1994) z rzutem sferycznym!
  const omegaMeanDeg =
    125.04455501 -
    (6962890.5431 / 3600.0) * T +
    (7.4722 / 3600.0) * T * T +
    (0.007702 / 3600.0) * T * T * T -
    (0.00005939 / 3600.0) * T * T * T * T;
  const meanNorthNodeLonDeg = norm360(omegaMeanDeg + dPsiDeg);
  const meanSouthNodeLonDeg = norm360(meanNorthNodeLonDeg + 180.0);

  const varpiMeanDeg =
    83.35324312 +
    (14648449.31 / 3600.0) * T -
    (37.17 / 3600.0) * T * T -
    (0.045 / 3600.0) * T * T * T;
  const apoOrbDeg = varpiMeanDeg + 180.0;
  const uApoRad = (apoOrbDeg - omegaMeanDeg) * DEG2RAD;
  const iMeanRad = 5.1453964 * DEG2RAD;

  const meanLilithLonDeg = norm360(
    omegaMeanDeg +
      dPsiDeg +
      Math.atan2(Math.sin(uApoRad) * Math.cos(iMeanRad), Math.cos(uApoRad)) * RAD2DEG
  );
  const meanLilithLatDeg =
    Math.asin(Math.max(-1.0, Math.min(1.0, Math.sin(uApoRad) * Math.sin(iMeanRad)))) * RAD2DEG;
  const meanSelenaLonDeg = norm360(meanLilithLonDeg + 180.0);
  const meanSelenaLatDeg = -meanLilithLatDeg;

  // 2. Siedmioletni jednostajny punkt symboliczny Priapus (`seorbel.txt` #17, JDATE równonoc bieżącej daty — bez podwójnej nutacji!)
  const priapusLonDeg = norm360(242.2205555 + 5143.5418158 * T);
  const priapusSpeedDegPerDay = 5143.5418158 / 36525.0;

  // 3. Geometryczny (nieopóźniony i nieaberrowany) stan oskulacyjny Księżyca w ICRS
  let rIcrsKm: Vec3;
  let vIcrsKmS: Vec3;

  const earthSsb = evaluateBarycentricStateAtEtSec(399, frame.etSec);
  const moonSsb = evaluateBarycentricStateAtEtSec(301, frame.etSec);
  if (earthSsb && moonSsb) {
    rIcrsKm = vecSub(moonSsb.pos, earthSsb.pos);
    vIcrsKmS = vecSub(moonSsb.vel, earthSsb.vel);
  } else {
    // Awaryjny odczyt z `astronomy-engine` zanim załaduje się plik binarny DE440 (~30 ms po starcie)
    const time = new Astronomy.AstroTime(dateObj);
    const st = Astronomy.GeoMoonState(time);
    rIcrsKm = [st.x * SPEC_CONSTANTS.AU_KM, st.y * SPEC_CONSTANTS.AU_KM, st.z * SPEC_CONSTANTS.AU_KM];
    vIcrsKmS = [
      (st.vx * SPEC_CONSTANTS.AU_KM) / 86400.0,
      (st.vy * SPEC_CONSTANTS.AU_KM) / 86400.0,
      (st.vz * SPEC_CONSTANTS.AU_KM) / 86400.0,
    ];
  }

  const muEm = SPEC_CONSTANTS.GM_EARTH_MOON_DE440_KM3_S2;
  const rMag = vecNorm(rIcrsKm);
  const v2 = vecDot(vIcrsKmS, vIcrsKmS);
  const hIcrs = vecCross(rIcrsKm, vIcrsKmS);
  const eIcrs = vecSub(
    vecScale(vecCross(vIcrsKmS, hIcrs), 1.0 / muEm),
    vecScale(rIcrsKm, 1.0 / rMag)
  );

  const eOsc = vecNorm(eIcrs);
  const energyOrb = 0.5 * v2 - muEm / rMag;
  const aOscKm = -muEm / (2.0 * energyOrb);

  const hEcl = matVec(frame.tEclFromIcrs, hIcrs);
  const eEcl = matVec(frame.tEclFromIcrs, eIcrs);
  const hEclMag = vecNorm(hEcl) || 1.0;
  const iOscDeg = Math.acos(Math.max(-1.0, Math.min(1.0, hEcl[2] / hEclMag))) * RAD2DEG;

  const trueNorthNodeLonDeg = norm360(Math.atan2(hEcl[0], -hEcl[1]) * RAD2DEG);
  const trueSouthNodeLonDeg = norm360(trueNorthNodeLonDeg + 180.0);

  const uPer = vecUnit(eEcl);
  const uApo = vecScale(uPer, -1.0);

  const trueLilithGeoLonDeg = norm360(Math.atan2(uApo[1], uApo[0]) * RAD2DEG);
  const trueLilithGeoLatDeg = Math.asin(Math.max(-1.0, Math.min(1.0, uApo[2]))) * RAD2DEG;
  const trueSelenaGeoLonDeg = norm360(trueLilithGeoLonDeg + 180.0);
  const trueSelenaGeoLatDeg = -trueLilithGeoLatDeg;

  const trueLilithApogeeDistKm = aOscKm * (1.0 + eOsc);
  const emptyFocusDistKm = 2.0 * aOscKm * eOsc;

  // Rozszczepienie topocentryczne fizycznego apogeum (~405 000 km) od bliskiego pustego ogniska F₂ (~42 000 km)
  const rObsEcl = matVec(frame.tEclFromIcrs, frame.rObsGcrsKm);
  const rApoTopo = vecSub(vecScale(uApo, trueLilithApogeeDistKm), rObsEcl);
  const rFocusTopo = vecSub(vecScale(uApo, emptyFocusDistKm), rObsEcl);
  const uApoTopo = vecUnit(rApoTopo);
  const uFocusTopo = vecUnit(rFocusTopo);

  const topoApogeeLonDeg = norm360(Math.atan2(uApoTopo[1], uApoTopo[0]) * RAD2DEG);
  const topoApogeeLatDeg = Math.asin(Math.max(-1.0, Math.min(1.0, uApoTopo[2]))) * RAD2DEG;
  const topoEmptyFocusLonDeg = norm360(Math.atan2(uFocusTopo[1], uFocusTopo[0]) * RAD2DEG);
  const topoEmptyFocusLatDeg = Math.asin(Math.max(-1.0, Math.min(1.0, uFocusTopo[2]))) * RAD2DEG;
  const topoFocusVsApogeeParallaxDeg =
    Math.acos(Math.max(-1.0, Math.min(1.0, vecDot(uApoTopo, uFocusTopo)))) * RAD2DEG;

  // Chwilowe nachylenie orbity Księżyca do równika prawdziwego daty (cykl Wielkiego i Małego Postoju 18,61 r.)
  const uHEq = vecUnit(matVec(frame.mPn, hIcrs));
  const equatorialInclinationDeg = Math.acos(Math.max(-1.0, Math.min(1.0, uHEq[2]))) * RAD2DEG;
  const standstillRegimePl =
    equatorialInclinationDeg >= 26.8
      ? 'Blisko Wielkiego Postoju (~28,6°)'
      : equatorialInclinationDeg <= 20.1
      ? 'Blisko Małego Postoju (~18,3°)'
      : 'Faza pośrednia cyklu 18,61 roku';

  const raNorthStandRad = Math.atan2(-uHEq[1], -uHEq[0]);
  const decNorthStandRad = equatorialInclinationDeg * DEG2RAD;
  const vStandEq: Vec3 = [
    Math.cos(decNorthStandRad) * Math.cos(raNorthStandRad),
    Math.cos(decNorthStandRad) * Math.sin(raNorthStandRad),
    Math.sin(decNorthStandRad),
  ];
  const vStandEcl = matVec(rotX(frame.epsTrueRad), vStandEq);
  const northStandstillVertexLonDeg = norm360(Math.atan2(vStandEcl[1], vStandEcl[0]) * RAD2DEG);
  const southStandstillVertexLonDeg = norm360(northStandstillVertexLonDeg + 180.0);

  return {
    osculatingSemiMajorAxisKm: aOscKm,
    osculatingEccentricity: eOsc,
    osculatingInclinationDeg: iOscDeg,
    equatorialInclinationDeg,
    standstillRegimePl,

    trueNorthNodeLonDeg,
    trueSouthNodeLonDeg,
    meanNorthNodeLonDeg,
    meanSouthNodeLonDeg,

    meanLilithLonDeg,
    meanLilithLatDeg,
    meanSelenaLonDeg,
    meanSelenaLatDeg,

    trueLilithGeoLonDeg,
    trueLilithGeoLatDeg,
    trueSelenaGeoLonDeg,
    trueSelenaGeoLatDeg,

    trueLilithApogeeDistKm,
    emptyFocusDistKm,
    topoApogeeLonDeg,
    topoApogeeLatDeg,
    topoEmptyFocusLonDeg,
    topoEmptyFocusLatDeg,
    topoFocusVsApogeeParallaxDeg,

    priapusLonDeg,
    priapusSpeedDegPerDay,

    northStandstillVertexLonDeg,
    northStandstillVertexDecDeg: equatorialInclinationDeg,
    southStandstillVertexLonDeg,
    southStandstillVertexDecDeg: -equatorialInclinationDeg,
  };
}

// ==============================================================================
// SEKCJA 4 SPECYFIKACJI: 6 BIEGUNÓW OSI LOKALNYCH Z OBSŁUGĄ KOŁA PODBIEGUNOWEGO
// ==============================================================================
export interface SpecSixLocalAxes {
  mcLonDeg: number;
  icLonDeg: number;
  ascLonDeg: number;
  dscLonDeg: number;
  vertexLonDeg: number;
  antiVertexLonDeg: number;
  ramcDeg: number;
  epsTrueDeg: number;
  arcticIndicatorW: number;
  isArcticInversion: boolean;
  mcAltitudeDeg: number;
  icAltitudeDeg: number;
}

export function computeSpecSixLocalAxes(
  ramcDeg: number,
  latDeg: number,
  epsTrueRad: number
): SpecSixLocalAxes {
  const safeLat = Math.max(-89.9999, Math.min(89.9999, Number.isFinite(latDeg) ? latDeg : 0));
  const phi = safeLat * DEG2RAD;
  const ramc = norm360(ramcDeg) * DEG2RAD;
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const sinR = Math.sin(ramc);
  const cosR = Math.cos(ramc);
  const sinE = Math.sin(epsTrueRad);
  const cosE = Math.cos(epsTrueRad);

  const eEast: Vec3 = [-sinR, cosR, 0.0];
  const zZenith: Vec3 = [cosPhi * cosR, cosPhi * sinR, sinPhi];
  const pEcl = (lamRad: number): Vec3 => [
    Math.cos(lamRad),
    Math.sin(lamRad) * cosE,
    Math.sin(lamRad) * sinE,
  ];

  // 1. MC i IC
  const mcLonDeg = norm360(Math.atan2(sinR, cosR * cosE) * RAD2DEG);
  const icLonDeg = norm360(mcLonDeg + 180.0);

  // 2. ASC i DSC z testem wschodniej półsfery wsk_wschodu >= 0
  const lamH0Rad = Math.atan2(
    cosPhi * cosR,
    -(cosPhi * sinR * cosE + sinPhi * sinE)
  );
  const wskEast = vecDot(pEcl(lamH0Rad), eEast);
  const ascLonDeg = norm360((wskEast >= 0 ? lamH0Rad : lamH0Rad + Math.PI) * RAD2DEG);
  const dscLonDeg = norm360(ascLonDeg + 180.0);

  // 3. Werteks (VTX) i Antywerteks (AVTX) — równanie regularne także na równiku phi = 0
  const ramcSafe =
    Math.abs(sinPhi) < 1e-11 && (Math.abs(sinR) < 1e-11) ? ramc + 1e-9 * DEG2RAD : ramc;
  const aV = sinPhi * Math.cos(ramcSafe);
  const bV = -sinPhi * Math.sin(ramcSafe) * cosE + cosPhi * sinE;
  const lamV0Rad = Math.atan2(aV, bV);
  const wskV = vecDot(pEcl(lamV0Rad), eEast);
  const vertexLonDeg = norm360((wskV < 0 ? lamV0Rad : lamV0Rad + Math.PI) * RAD2DEG);
  const antiVertexLonDeg = norm360(vertexLonDeg + 180.0);

  const arcticIndicatorW = cosE + Math.tan(phi) * sinE * sinR;
  const mcAltitudeDeg = Math.asin(Math.max(-1.0, Math.min(1.0, vecDot(pEcl(mcLonDeg * DEG2RAD), zZenith)))) * RAD2DEG;
  const icAltitudeDeg = -mcAltitudeDeg;

  return {
    mcLonDeg,
    icLonDeg,
    ascLonDeg,
    dscLonDeg,
    vertexLonDeg,
    antiVertexLonDeg,
    ramcDeg: norm360(ramcDeg),
    epsTrueDeg: epsTrueRad * RAD2DEG,
    arcticIndicatorW,
    isArcticInversion: arcticIndicatorW <= 0,
    mcAltitudeDeg,
    icAltitudeDeg,
  };
}

// ==============================================================================
// SEKCJA 5 SPECYFIKACJI: 7 PUNKTÓW HERMETYCZNYCH PAULUSA Z ALEKSANDRII
// ==============================================================================
export interface SpecHermeticLotsResult {
  isDaySect: boolean;
  sunGeometricAltitudeDeg: number;
  classical: {
    Fortuna: number;
    Spirit: number;
    Eros: number;
    Victory: number;
    Necessity: number;
    Courage: number;
    Nemesis: number;
  };
  continuous: {
    Fortuna: number;
    Spirit: number;
    Eros: number;
    Victory: number;
    Necessity: number;
    Courage: number;
    Nemesis: number;
  };
}

export function computeSpecSevenHermeticLots(params: {
  ascDeg: number;
  sunDeg: number;
  moonDeg: number;
  mercuryDeg: number;
  venusDeg: number;
  marsDeg: number;
  jupiterDeg: number;
  saturnDeg: number;
  sunGeometricAltitudeDeg: number;
}): SpecHermeticLotsResult {
  const {
    ascDeg: ASC,
    sunDeg: Sun,
    moonDeg: Moon,
    mercuryDeg: Merc,
    venusDeg: Ven,
    marsDeg: Mars,
    jupiterDeg: Jup,
    saturnDeg: Sat,
    sunGeometricAltitudeDeg,
  } = params;

  const isDaySect = sunGeometricAltitudeDeg >= 0.0;

  // Reguła ciągła fazowo (bez przeskoku na horyzoncie)
  const fortC = norm360(ASC + Moon - Sun);
  const spirC = norm360(ASC + Sun - Moon);
  const erosC = norm360(ASC + Ven - spirC);
  const victC = norm360(ASC + Jup - spirC);
  const neceC = norm360(ASC + fortC - Merc);
  const courC = norm360(ASC + fortC - Mars);
  const nemeC = norm360(ASC + fortC - Sat);

  // Reguła klasyczna Paulusa z Aleksandrii (z fizycznym rozróżnieniem dnia i nocy nad/pod horyzontem)
  const fortK = isDaySect ? fortC : spirC;
  const spirK = isDaySect ? spirC : fortC;
  const erosK = isDaySect ? norm360(ASC + Ven - spirK) : norm360(ASC + spirK - Ven);
  const victK = isDaySect ? norm360(ASC + Jup - spirK) : norm360(ASC + spirK - Jup);
  const neceK = isDaySect ? norm360(ASC + fortK - Merc) : norm360(ASC + Merc - fortK);
  const courK = isDaySect ? norm360(ASC + fortK - Mars) : norm360(ASC + Mars - fortK);
  const nemeK = isDaySect ? norm360(ASC + fortK - Sat) : norm360(ASC + Sat - fortK);

  return {
    isDaySect,
    sunGeometricAltitudeDeg,
    classical: {
      Fortuna: fortK,
      Spirit: spirK,
      Eros: erosK,
      Victory: victK,
      Necessity: neceK,
      Courage: courK,
      Nemesis: nemeK,
    },
    continuous: {
      Fortuna: fortC,
      Spirit: spirC,
      Eros: erosC,
      Victory: victC,
      Necessity: neceC,
      Courage: courC,
      Nemesis: nemeC,
    },
  };
}

// ==============================================================================
// SEKCJA 6 SPECYFIKACJI: 6 SYSTEMÓW DOMÓW Z OBSŁUGĄ KOŁA PODBIEGUNOWEGO
// ==============================================================================
export type SpecHouseSystemId =
  | 'equal'
  | 'porphyry'
  | 'regiomontanus'
  | 'campanus'
  | 'topocentric'
  | 'placidus';

export interface SpecHouseSystemOutput {
  system: SpecHouseSystemId;
  /** Wierzchołki domów C_1 .. C_12 [stopnie 0..360) */
  cuspsDeg: number[];
  /** Flagi wierzchołków (true = BRAK_LUKU_PLACIDUS zastąpiony domknięciem stożkowym Policha–Page'a) */
  placidusMissingArcFlags: boolean[];
}

export function computeSpecSixHouseSystems(
  system: SpecHouseSystemId,
  ramcDeg: number,
  latDeg: number,
  epsTrueRad: number
): SpecHouseSystemOutput {
  const axes = computeSpecSixLocalAxes(ramcDeg, latDeg, epsTrueRad);
  const ASC = axes.ascLonDeg;
  const DSC = axes.dscLonDeg;
  const MC = axes.mcLonDeg;
  const IC = axes.icLonDeg;
  const flags = new Array<boolean>(12).fill(false);

  // 1. Domy Równe
  if (system === 'equal') {
    return {
      system,
      cuspsDeg: Array.from({ length: 12 }, (_, k) => norm360(ASC + k * 30.0)),
      placidusMissingArcFlags: flags,
    };
  }

  // 2. System Porfiriusza (skierowany łuk Luk_1 = (ASC - MC) mod 360 leży zawsze w (0°, 180°) na całej Ziemi!)
  if (system === 'porphyry') {
    const arc1 = norm360(ASC - MC);
    const stepUp = arc1 / 3.0;
    const stepDn = (180.0 - arc1) / 3.0;
    const c10 = MC;
    const c11 = norm360(MC + stepUp);
    const c12 = norm360(MC + 2.0 * stepUp);
    const c1 = ASC;
    const c2 = norm360(ASC + stepDn);
    const c3 = norm360(ASC + 2.0 * stepDn);
    return {
      system,
      cuspsDeg: [
        c1,
        c2,
        c3,
        IC,
        norm360(c11 + 180.0),
        norm360(c12 + 180.0),
        DSC,
        norm360(c2 + 180.0),
        norm360(c3 + 180.0),
        c10,
        c11,
        c12,
      ],
      placidusMissingArcFlags: flags,
    };
  }

  const safeLat = Math.max(-89.9999, Math.min(89.9999, Number.isFinite(latDeg) ? latDeg : 0));
  const phi = safeLat * DEG2RAD;
  const ramc = norm360(ramcDeg) * DEG2RAD;
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const sinE = Math.sin(epsTrueRad);
  const cosE = Math.cos(epsTrueRad);
  const eEast: Vec3 = [-Math.sin(ramc), Math.cos(ramc), 0.0];
  const isEast = (lamRad: number): boolean => {
    const p: Vec3 = [Math.cos(lamRad), Math.sin(lamRad) * cosE, Math.sin(lamRad) * sinE];
    return vecDot(p, eEast) > 0.0;
  };
  const W = axes.arcticIndicatorW;

  const evalPolichEastWithTan = (hDeg: number, tanLatVal: number): number => {
    const hRad = hDeg * DEG2RAD;
    const wCone = 1.0 - Math.abs(90.0 - hDeg) / 90.0; // 1/3 dla 30/150, 2/3 dla 60/120
    const rh = ramc + hRad;
    let lam = Math.atan2(
      Math.sin(rh),
      Math.cos(rh) * cosE - wCone * tanLatVal * sinE
    );
    if (!isEast(lam)) lam += Math.PI;
    return norm360(lam * RAD2DEG);
  };

  const buildMonotonicPolichCusps = (): number[] => {
    const tanLatAct = Math.tan(phi);
    const angles = W > 0 ? [30, 60, 120, 150] : [150, 120, 60, 30];
    const [c11Raw, c12Raw, c2Raw, c3Raw] = angles.map((h) => evalPolichEastWithTan(h, tanLatAct));
    const cand = [
      ASC,
      c2Raw,
      c3Raw,
      IC,
      norm360(c11Raw + 180.0),
      norm360(c12Raw + 180.0),
      DSC,
      norm360(c2Raw + 180.0),
      norm360(c3Raw + 180.0),
      MC,
      c11Raw,
      c12Raw,
    ];

    if (W > 1e-4) {
      let valid = true;
      let sum = 0;
      for (let i = 0; i < 12; i++) {
        const sp = norm360(cand[(i + 1) % 12] - cand[i]);
        sum += sp;
        if (sp <= 0.05 || sp >= 179.95) {
          valid = false;
          break;
        }
      }
      if (valid && Math.abs(sum - 360.0) < 1e-3) {
        return cand;
      }
    }

    // Domknięcie stożkowe dla czapy podbiegunowej, gdy stożki pośrednie mijają próg inwersji z opóźnieniem względem ASC
    if (W <= 0) {
      return computeSpecSixHouseSystems('porphyry', ramcDeg, latDeg, epsTrueRad).cuspsDeg;
    }

    const tanCrit = (tanLatAct >= 0 ? 1 : -1) * ((0.92 * cosE) / sinE);
    const sinR = Math.sin(ramc);
    const cosR = Math.cos(ramc);
    let ascCritRad = Math.atan2(cosR, -(sinR * cosE + tanCrit * sinE));
    if (!isEast(ascCritRad)) ascCritRad += Math.PI;
    const ascCrit = norm360(ascCritRad * RAD2DEG);

    const [c11c, c12c, c2c, c3c] = [30, 60, 120, 150].map((h) => evalPolichEastWithTan(h, tanCrit));
    const q4c = norm360(ascCrit - MC);
    const q1c = norm360(IC - ascCrit);
    const w11 = q4c > 1e-3 ? Math.max(0.04, Math.min(0.92, norm360(c11c - MC) / q4c)) : 1 / 3;
    const w12 = q4c > 1e-3 ? Math.max(w11 + 0.04, Math.min(0.96, norm360(c12c - MC) / q4c)) : 2 / 3;
    const w2 = q1c > 1e-3 ? Math.max(0.04, Math.min(0.92, norm360(c2c - ascCrit) / q1c)) : 1 / 3;
    const w3 = q1c > 1e-3 ? Math.max(w2 + 0.04, Math.min(0.96, norm360(c3c - ascCrit) / q1c)) : 2 / 3;

    const q4Act = norm360(ASC - MC);
    const q1Act = norm360(IC - ASC);
    const c11f = norm360(MC + w11 * q4Act);
    const c12f = norm360(MC + w12 * q4Act);
    const c2f = norm360(ASC + w2 * q1Act);
    const c3f = norm360(ASC + w3 * q1Act);

    return [
      ASC,
      c2f,
      c3f,
      IC,
      norm360(c11f + 180.0),
      norm360(c12f + 180.0),
      DSC,
      norm360(c2f + 180.0),
      norm360(c3f + 180.0),
      MC,
      c11f,
      c12f,
    ];
  };

  // 3. System Regiomontanusa
  if (system === 'regiomontanus') {
    const evalRegioEast = (hDeg: number): number => {
      const hRad = hDeg * DEG2RAD;
      const rh = ramc + hRad;
      let lam = Math.atan2(
        cosPhi * Math.sin(rh),
        cosPhi * Math.cos(rh) * cosE - Math.sin(hRad) * sinPhi * sinE
      );
      if (!isEast(lam)) lam += Math.PI;
      return norm360(lam * RAD2DEG);
    };
    const angles = W > 0 ? [30, 60, 120, 150] : [150, 120, 60, 30];
    const [c11, c12, c2, c3] = angles.map(evalRegioEast);
    return {
      system,
      cuspsDeg: [
        ASC,
        c2,
        c3,
        IC,
        norm360(c11 + 180.0),
        norm360(c12 + 180.0),
        DSC,
        norm360(c2 + 180.0),
        norm360(c3 + 180.0),
        MC,
        c11,
        c12,
      ],
      placidusMissingArcFlags: flags,
    };
  }

  // 4. System Campanusa
  if (system === 'campanus') {
    const sinR = Math.sin(ramc);
    const cosR = Math.cos(ramc);
    const evalCampEast = (psiDeg: number): number => {
      const psi = psiDeg * DEG2RAD;
      const cPsi = Math.cos(psi);
      const sPsi = Math.sin(psi);
      const aC = cPsi * sinR + sPsi * cosPhi * cosR;
      const bC = cPsi * cosR * cosE - sPsi * (cosPhi * sinR * cosE + sinPhi * sinE);
      let lam = Math.atan2(aC, bC);
      if (!isEast(lam)) lam += Math.PI;
      return norm360(lam * RAD2DEG);
    };
    const angles = W > 0 ? [30, 60, 120, 150] : [150, 120, 60, 30];
    const [c11, c12, c2, c3] = angles.map(evalCampEast);
    return {
      system,
      cuspsDeg: [
        ASC,
        c2,
        c3,
        IC,
        norm360(c11 + 180.0),
        norm360(c12 + 180.0),
        DSC,
        norm360(c2 + 180.0),
        norm360(c3 + 180.0),
        MC,
        c11,
        c12,
      ],
      placidusMissingArcFlags: flags,
    };
  }

  // 5. System topocentryczny Wendela Policha i A. Nelsona Page'a
  if (system === 'topocentric') {
    return {
      system,
      cuspsDeg: buildMonotonicPolichCusps(),
      placidusMissingArcFlags: flags,
    };
  }

  // 6. System Placidusa (metodą Brenta na półłukach czasowych, a przy braku łuku za kołem podbiegunowym flaga BRAK_LUKU_PLACIDUS + domknięcie Policha–Page'a)
  const tanPhi = Math.tan(phi);
  const monoPolich = buildMonotonicPolichCusps();
  const polichFallback = [monoPolich[10], monoPolich[11], monoPolich[1], monoPolich[2]];

  if (W <= 0) {
    // Całe okno inwersji arktycznej: oznaczamy wierzchołki pośrednie BRAK_LUKU_PLACIDUS i podstawiamy domknięcie stożkowe
    for (const idx of [1, 2, 4, 5, 7, 8, 10, 11]) flags[idx] = true;
    return {
      system,
      cuspsDeg: monoPolich,
      placidusMissingArcFlags: flags,
    };
  }

  const solveUpperPlacidus = (fracDsa: number, fbVal: number): { lon: number; missing: boolean } => {
    const span = norm360(ASC - MC);
    const fn = (uDeg: number): number | null => {
      const lam = norm360(MC + uDeg) * DEG2RAD;
      const sinDelta = Math.sin(lam) * sinE;
      const cosDelta = Math.sqrt(Math.max(1e-14, 1.0 - sinDelta * sinDelta));
      const td = tanPhi * (sinDelta / cosDelta);
      if (Math.abs(td) > 1.0) return null;
      const dsaDeg = 90.0 + Math.asin(td) * RAD2DEG;
      const alphaDeg = norm360(Math.atan2(Math.sin(lam) * cosE, Math.cos(lam)) * RAD2DEG);
      return norm360(alphaDeg - ramcDeg) - fracDsa * dsaDeg;
    };

    const samples = 24;
    for (let i = 0; i < samples; i++) {
      const uA = (i / samples) * span;
      const uB = ((i + 1) / samples) * span;
      const fA = fn(uA);
      const fB = fn(uB);
      if (fA !== null && fB !== null && fA * fB <= 0.0) {
        const rootU = brentRoot((u) => fn(u) ?? 0.0, uA, uB, 1e-7);
        return { lon: norm360(MC + rootU), missing: false };
      }
    }
    return { lon: fbVal, missing: true };
  };

  const solveLowerPlacidus = (fracNsaFromIc: number, fbVal: number): { lon: number; missing: boolean } => {
    const span = norm360(IC - ASC);
    const fn = (uDeg: number): number | null => {
      const lam = norm360(ASC + uDeg) * DEG2RAD;
      const sinDelta = Math.sin(lam) * sinE;
      const cosDelta = Math.sqrt(Math.max(1e-14, 1.0 - sinDelta * sinDelta));
      const td = tanPhi * (sinDelta / cosDelta);
      if (Math.abs(td) > 1.0) return null;
      const dsaDeg = 90.0 + Math.asin(td) * RAD2DEG;
      const nsaDeg = 180.0 - dsaDeg;
      const alphaDeg = norm360(Math.atan2(Math.sin(lam) * cosE, Math.cos(lam)) * RAD2DEG);
      return norm360(ramcDeg + 180.0 - alphaDeg) - fracNsaFromIc * nsaDeg;
    };

    const samples = 24;
    for (let i = 0; i < samples; i++) {
      const uA = (i / samples) * span;
      const uB = ((i + 1) / samples) * span;
      const fA = fn(uA);
      const fB = fn(uB);
      if (fA !== null && fB !== null && fA * fB <= 0.0) {
        const rootU = brentRoot((u) => fn(u) ?? 0.0, uA, uB, 1e-7);
        return { lon: norm360(ASC + rootU), missing: false };
      }
    }
    return { lon: fbVal, missing: true };
  };

  const r11 = solveUpperPlacidus(1.0 / 3.0, polichFallback[0]);
  const r12 = solveUpperPlacidus(2.0 / 3.0, polichFallback[1]);
  const r2 = solveLowerPlacidus(2.0 / 3.0, polichFallback[2]);
  const r3 = solveLowerPlacidus(1.0 / 3.0, polichFallback[3]);

  if (r11.missing) {
    flags[10] = true;
    flags[4] = true;
  }
  if (r12.missing) {
    flags[11] = true;
    flags[5] = true;
  }
  if (r2.missing) {
    flags[1] = true;
    flags[7] = true;
  }
  if (r3.missing) {
    flags[2] = true;
    flags[8] = true;
  }

  return {
    system,
    cuspsDeg: [
      ASC,
      r2.lon,
      r3.lon,
      IC,
      norm360(r11.lon + 180.0),
      norm360(r12.lon + 180.0),
      DSC,
      norm360(r2.lon + 180.0),
      norm360(r3.lon + 180.0),
      MC,
      r11.lon,
      r12.lon,
    ],
    placidusMissingArcFlags: flags,
  };
}

// ==============================================================================
// SEKCJA 6 SPECYFIKACJI: PUNKT PRENATALNY (-88.00000000° SŁOŃCA) ORAZ 15 GWIAZD STAŁYCH ICRS
// ==============================================================================
export function evalApparentSunLongitudeDegAtDate(dateObj: Date): number {
  const frame = buildSpecTimeAndEarthFrame(dateObj, 0, 0, 0);
  const red = reduceBodyAstrometricAtFrame(10, frame, 0, false);
  if (red) return red.lonDeg;
  return norm360(Astronomy.SunPosition(new Astronomy.AstroTime(dateObj)).elon);
}

/**
 * Wyznacza dokładną chwilę prenatalną (-88,00000000° pozornej długości Słońca) na przedziale [t_0 - 95 d, t_0 - 83 d]
 * metodą Brenta do tolerancji poniżej 1e-9 stopnia (< 0,0001 s).
 */
export function solveExactPrenatalSunDate(baseDate: Date): {
  prenatalDate: Date;
  natalSunLonDeg: number;
  targetSunLonDeg: number;
} {
  const natalSunLonDeg = evalApparentSunLongitudeDegAtDate(baseDate);
  const targetSunLonDeg = norm360(natalSunLonDeg - 88.0);
  const t0 = baseDate.getTime();
  const aMs = t0 - 95.0 * 86400000.0;
  const bMs = t0 - 83.0 * 86400000.0;

  const phaseErr = (ms: number): number =>
    wrap180(evalApparentSunLongitudeDegAtDate(new Date(ms)) - targetSunLonDeg);

  const rootMs = brentRoot(phaseErr, aMs, bMs, 0.05, 90);
  return {
    prenatalDate: new Date(rootMs),
    natalSunLonDeg,
    targetSunLonDeg,
  };
}

export interface ReducedFixedStarRecord extends SefstarIcrsRecord {
  lonDeg: number;
  latDeg: number;
  raDateDeg: number;
  decDateDeg: number;
  altitudeDeg: number;
  azimuthDeg: number;
}

/**
 * Trójwymiarowa propagacja ruchu własnego, prędkości radialnej i paralaksy rocznej gwiazd stałych ICRS (`sefstars.txt`)
 * bez osobliwości biegunowej (działa ściśle dla Polaris +89°15' i Polaris Australis -88°57') + Kroki 6, 7 i 8.
 */
export function reduceSpecFixedStarsAtDate(
  dateObj: Date,
  observerLatDeg: number,
  observerLonEastDeg: number
): ReducedFixedStarRecord[] {
  const frame = buildSpecTimeAndEarthFrame(dateObj, observerLatDeg, observerLonEastDeg, 0.0);
  const dtYears = (frame.jdTdb - SPEC_CONSTANTS.EPOCH_J2000_JD) / 365.25;

  let rStationKm: Vec3 = [0, 0, 0];
  let vStationKmS: Vec3 = [0, 0, 0];
  let rSunSsbKm: Vec3 = [0, 0, 0];

  const earthSsb = evaluateBarycentricStateAtEtSec(399, frame.etSec);
  const sunSsb = evaluateBarycentricStateAtEtSec(10, frame.etSec);
  if (earthSsb && sunSsb) {
    rStationKm = earthSsb.pos;
    vStationKmS = earthSsb.vel;
    rSunSsbKm = sunSsb.pos;
  } else {
    const time = new Astronomy.AstroTime(dateObj);
    const hv = Astronomy.HelioVector(Astronomy.Body.Earth, time);
    rStationKm = [hv.x * SPEC_CONSTANTS.AU_KM, hv.y * SPEC_CONSTANTS.AU_KM, hv.z * SPEC_CONSTANTS.AU_KM];
  }

  const rStationAu = vecScale(rStationKm, 1.0 / SPEC_CONSTANTS.AU_KM);
  const rSunToStation = vecSub(rStationKm, rSunSsbKm);
  const eDistKm = Math.max(1000.0, vecNorm(rSunToStation));
  const eJed = vecUnit(rSunToStation);

  const c = SPEC_CONSTANTS.C_LIGHT_KM_S;
  const gDef = (2.0 * SPEC_CONSTANTS.GM_SUN_DE440_KM3_S2) / (c * c * eDistKm);
  const betaVec = vecScale(vStationKmS, 1.0 / c);
  const beta2 = vecDot(betaVec, betaVec);
  const gammaL = 1.0 / Math.sqrt(Math.max(1e-12, 1.0 - beta2));

  const cosE = Math.cos(frame.epsTrueRad);
  const sinE = Math.sin(frame.epsTrueRad);
  const phi = Math.max(-89.9999, Math.min(89.9999, observerLatDeg)) * DEG2RAD;
  const ramc = frame.ramcDeg * DEG2RAD;
  const eEast: Vec3 = [-Math.sin(ramc), Math.cos(ramc), 0.0];
  const nNorth: Vec3 = [
    -Math.sin(phi) * Math.cos(ramc),
    -Math.sin(phi) * Math.sin(ramc),
    Math.cos(phi),
  ];
  const zZenith: Vec3 = [
    Math.cos(phi) * Math.cos(ramc),
    Math.cos(phi) * Math.sin(ramc),
    Math.sin(phi),
  ];

  return SEFSTARS_ICRS_CATALOG.map((star) => {
    const a0 = star.raIcrsDeg * DEG2RAD;
    const d0 = star.decIcrsDeg * DEG2RAD;
    const cosD = Math.cos(d0);
    const sinD = Math.sin(d0);
    const cosA = Math.cos(a0);
    const sinA = Math.sin(a0);

    const p0: Vec3 = [cosD * cosA, cosD * sinA, sinD];
    const eAlpha: Vec3 = [-sinA, cosA, 0.0];
    const eDelta: Vec3 = [-sinD * cosA, -sinD * sinA, cosD];

    const mVec: Vec3 = vecAdd(
      vecAdd(
        vecScale(eAlpha, star.muRaStarMasYr * MAS2RAD),
        vecScale(eDelta, star.muDecMasYr * MAS2RAD)
      ),
      vecScale(p0, star.vRadKmS * K_DOPPLER * star.parallaxMas * MAS2RAD)
    );

    const wStar = vecSub(
      vecAdd(p0, vecScale(mVec, dtYears)),
      vecScale(rStationAu, star.parallaxMas * MAS2RAD)
    );
    const uAstrom = vecUnit(wStar);

    // Krok 6: ugięcie promienia w polu Słońca (q_jed ≈ uAstrom dla odległej gwiazdy)
    const denomDef = 1.0 + vecDot(uAstrom, eJed);
    let uDeflected = uAstrom;
    if (denomDef > 1e-7) {
      const eDotU = vecDot(eJed, uAstrom);
      const corr = vecScale(vecSub(eJed, vecScale(uAstrom, eDotU)), gDef / denomDef);
      uDeflected = vecUnit(vecAdd(uAstrom, corr));
    }

    // Krok 7: aberracja Lorentza
    const ub = vecDot(uDeflected, betaVec);
    const uAppGcrs = vecUnit(
      vecScale(
        vecAdd(
          vecAdd(vecScale(uDeflected, 1.0 / gammaL), betaVec),
          vecScale(betaVec, (gammaL / (1.0 + gammaL)) * ub)
        ),
        1.0 / (1.0 + ub)
      )
    );

    // Krok 8: Precesja i nutacja do Równika i Ekliptyki Prawdziwej Daty
    const uEq = matVec(frame.mPn, uAppGcrs);
    const raDateDeg = norm360(Math.atan2(uEq[1], uEq[0]) * RAD2DEG);
    const decDateDeg = Math.asin(Math.max(-1.0, Math.min(1.0, uEq[2]))) * RAD2DEG;

    const xEcl = uEq[0];
    const yEcl = uEq[1] * cosE + uEq[2] * sinE;
    const zEcl = -uEq[1] * sinE + uEq[2] * cosE;
    const lonDeg = norm360(Math.atan2(yEcl, xEcl) * RAD2DEG);
    const latDeg = Math.asin(Math.max(-1.0, Math.min(1.0, zEcl))) * RAD2DEG;

    const altitudeDeg = Math.asin(Math.max(-1.0, Math.min(1.0, vecDot(uEq, zZenith)))) * RAD2DEG;
    const azimuthDeg = norm360(Math.atan2(vecDot(uEq, eEast), vecDot(uEq, nNorth)) * RAD2DEG);

    return {
      ...star,
      lonDeg,
      latDeg,
      raDateDeg,
      decDateDeg,
      altitudeDeg,
      azimuthDeg,
    };
  });
}

// ==============================================================================
// PARAMETRY ORBITALNE HELIOCENTRYCZNE (DLA KONTROLI ZMIANY ORBITY 99942 APOPHIS ATEN -> APOLLO)
// ==============================================================================
export interface HeliocentricOsculatingElements {
  semiMajorAxisAu: number;
  eccentricity: number;
  inclinationDeg: number;
  perihelionAu: number;
  aphelionAu: number;
  periodDays: number;
  orbitClassPl: string;
}

export function computeHeliocentricOsculatingElements(
  naifId: number,
  dateObj: Date
): HeliocentricOsculatingElements | null {
  const frame = buildSpecTimeAndEarthFrame(dateObj, 0, 0, 0);
  const sunSsb = evaluateBarycentricStateAtEtSec(10, frame.etSec);
  const bodySsb = evaluateBarycentricStateAtEtSec(naifId, frame.etSec);
  if (!sunSsb || !bodySsb) return null;

  const rHelio = vecSub(bodySsb.pos, sunSsb.pos);
  const vHelio = vecSub(bodySsb.vel, sunSsb.vel);
  const muS = SPEC_CONSTANTS.GM_SUN_DE440_KM3_S2;

  const rMag = vecNorm(rHelio);
  const v2 = vecDot(vHelio, vHelio);
  const hVec = vecCross(rHelio, vHelio);
  const eVec = vecSub(vecScale(vecCross(vHelio, hVec), 1.0 / muS), vecScale(rHelio, 1.0 / rMag));

  const e = vecNorm(eVec);
  const energy = 0.5 * v2 - muS / rMag;
  const aKm = -muS / (2.0 * energy);
  const aAu = aKm / SPEC_CONSTANTS.AU_KM;

  const hEcl = matVec(frame.tEclFromIcrs, hVec);
  const incDeg = Math.acos(Math.max(-1.0, Math.min(1.0, hEcl[2] / (vecNorm(hEcl) || 1.0)))) * RAD2DEG;
  const qAu = aAu * (1.0 - e);
  const QAu = aAu * (1.0 + e);
  const periodDays =
    aKm > 0 ? (2.0 * Math.PI * Math.sqrt((aKm * aKm * aKm) / muS)) / 86400.0 : 0;

  let orbitClassPl = 'Obiekt Układu Słonecznego';
  if (aAu > 0 && aAu < 1.0 && QAu > 0.983) {
    orbitClassPl = 'Grupa Atena (półoś poniżej 1,0 jedn. astr.)';
  } else if (aAu >= 1.0 && qAu < 1.017) {
    orbitClassPl = 'Grupa Apolla (półoś powyżej 1,0 jedn. astr.)';
  } else if (qAu >= 1.017 && qAu < 1.3) {
    orbitClassPl = 'Grupa Amora';
  }

  return {
    semiMajorAxisAu: aAu,
    eccentricity: e,
    inclinationDeg: incDeg,
    perihelionAu: qAu,
    aphelionAu: QAu,
    periodDays,
    orbitClassPl,
  };
}

/**
 * Pełny wykaz stanu wszystkich 31 ciał fizycznych, Ziemi heliocentrycznej/barycentrycznej,
 * punktów księżycowych, 6 osi, 7 punktów hermetycznych, 6 systemów domów, punktu prenatalnego i 15 gwiazd stałych.
 */
export interface FullSpecDatabaseSnapshot {
  frame: SpecTimeAndEarthFrame;
  earthHeliocentricEclLonDeg: number;
  earthHeliocentricEclLatDeg: number;
  earthHeliocentricDistAu: number;
  earthBarycentricDistAu: number;
  bodies: Array<
    SpecCatalogBodyMeta & {
      available: boolean;
      lonDeg: number;
      latDeg: number;
      raDeg: number;
      decDeg: number;
      distAu: number;
      distKm: number;
      speedDegPerDay: number;
      accelDegPerDay2: number;
      direction: MotionDirection;
      altitudeDeg: number;
      azimuthDeg: number;
    }
  >;
  lunarPoints: SpecLunarPointsSnapshot;
  axes: SpecSixLocalAxes;
  hermeticLots: SpecHermeticLotsResult;
  houseSystems: Record<SpecHouseSystemId, SpecHouseSystemOutput>;
  apophisOrbit: HeliocentricOsculatingElements | null;
  prenatal: {
    prenatalDate: Date;
    natalSunLonDeg: number;
    targetSunLonDeg: number;
  };
  fixedStars: ReducedFixedStarRecord[];
  kernelsReady: {
    de440Ready: boolean;
    smallBodiesReady: boolean;
  };
}

export function ensureAllSpecKernelsLoaded(): void {
  void ensureDe440KernelLoaded();
  void ensureSmallBodiesKernelLoaded();
}

export interface SpecLunarCycleEvents {
  nextNorthNodeCrossing: { date: Date; lonDeg: number } | null;
  nextSouthNodeCrossing: { date: Date; lonDeg: number } | null;
  nextPhysicalPerigee: { date: Date; distKm: number; lonDeg: number } | null;
  nextPhysicalApogee: { date: Date; distKm: number; lonDeg: number } | null;
  nextNorthStandstill: { date: Date; decDeg: number; lonDeg: number } | null;
  nextSouthStandstill: { date: Date; decDeg: number; lonDeg: number } | null;
}

/**
 * Wyznacza metodą Brenta (z krokiem 0,5 doby i tolerancją poniżej 0,001 s) najbliższe w ciągu 30 dób:
 * - przejścia środka Księżyca przez Węzeł Północny i Węzeł Południowy (beta_Moon = 0),
 * - fizyczne minimum i maksimum odległości Ziemia–Księżyc (iloczyn skalarny r·v = 0),
 * - miesięczny północny i południowy postój deklinacyjny Księżyca (v_delta = 0).
 */
export function computeSpecLunarCycleEvents(startDate: Date): SpecLunarCycleEvents {
  const t0 = startDate.getTime();
  const stepMs = 0.5 * 86400000.0;
  const steps = 62; // 31 dób

  const evalMoonGeo = (ms: number): { lon: number; lat: number; dec: number; distKm: number; rDotV: number } => {
    const d = new Date(ms);
    const frame = buildSpecTimeAndEarthFrame(d, 0, 0, 0);
    const red = reduceBodyAstrometricAtFrame(301, frame, 0, false);
    const earthSsb = evaluateBarycentricStateAtEtSec(399, frame.etSec);
    const moonSsb = evaluateBarycentricStateAtEtSec(301, frame.etSec);
    let rDotV = 0;
    let distKm = red?.distGeomKm ?? 384400;
    if (earthSsb && moonSsb) {
      const r = vecSub(moonSsb.pos, earthSsb.pos);
      const v = vecSub(moonSsb.vel, earthSsb.vel);
      rDotV = vecDot(r, v);
      distKm = vecNorm(r);
    }
    if (red) {
      return { lon: red.lonDeg, lat: red.latDeg, dec: red.decDeg, distKm, rDotV };
    }
    const time = new Astronomy.AstroTime(d);
    const ecl = Astronomy.EclipticGeoMoon(time);
    const eq = Astronomy.Equator(Astronomy.Body.Moon, time, new Astronomy.Observer(0, 0, 0), true, true);
    const st = Astronomy.GeoMoonState(time);
    return {
      lon: norm360(ecl.lon),
      lat: ecl.lat,
      dec: eq.dec,
      distKm: ecl.dist * SPEC_CONSTANTS.AU_KM,
      rDotV: st.x * st.vx + st.y * st.vy + st.z * st.vz,
    };
  };

  const evalDecVel = (ms: number): number => {
    const dt = 30000.0;
    return (evalMoonGeo(ms + dt).dec - evalMoonGeo(ms - dt).dec) / 60.0;
  };

  let nextNorthNodeCrossing: SpecLunarCycleEvents['nextNorthNodeCrossing'] = null;
  let nextSouthNodeCrossing: SpecLunarCycleEvents['nextSouthNodeCrossing'] = null;
  let nextPhysicalPerigee: SpecLunarCycleEvents['nextPhysicalPerigee'] = null;
  let nextPhysicalApogee: SpecLunarCycleEvents['nextPhysicalApogee'] = null;
  let nextNorthStandstill: SpecLunarCycleEvents['nextNorthStandstill'] = null;
  let nextSouthStandstill: SpecLunarCycleEvents['nextSouthStandstill'] = null;

  let prevMs = t0;
  let prevSample = evalMoonGeo(prevMs);
  let prevDecVel = evalDecVel(prevMs);

  for (let i = 1; i <= steps; i++) {
    const curMs = t0 + i * stepMs;
    const curSample = evalMoonGeo(curMs);
    const curDecVel = evalDecVel(curMs);

    // 1. Przejścia przez węzły (beta_Moon = 0)
    if (prevSample.lat <= 0 && curSample.lat > 0 && !nextNorthNodeCrossing) {
      const root = brentRoot((m) => evalMoonGeo(m).lat, prevMs, curMs, 0.1, 60);
      nextNorthNodeCrossing = { date: new Date(root), lonDeg: evalMoonGeo(root).lon };
    } else if (prevSample.lat >= 0 && curSample.lat < 0 && !nextSouthNodeCrossing) {
      const root = brentRoot((m) => evalMoonGeo(m).lat, prevMs, curMs, 0.1, 60);
      nextSouthNodeCrossing = { date: new Date(root), lonDeg: evalMoonGeo(root).lon };
    }

    // 2. Fizyczne perygeum (r·v przechodzi z - na +) i apogeum (z + na -)
    if (prevSample.rDotV <= 0 && curSample.rDotV > 0 && !nextPhysicalPerigee) {
      const root = brentRoot((m) => evalMoonGeo(m).rDotV, prevMs, curMs, 0.5, 60);
      const s = evalMoonGeo(root);
      nextPhysicalPerigee = { date: new Date(root), distKm: s.distKm, lonDeg: s.lon };
    } else if (prevSample.rDotV >= 0 && curSample.rDotV < 0 && !nextPhysicalApogee) {
      const root = brentRoot((m) => evalMoonGeo(m).rDotV, prevMs, curMs, 0.5, 60);
      const s = evalMoonGeo(root);
      nextPhysicalApogee = { date: new Date(root), distKm: s.distKm, lonDeg: s.lon };
    }

    // 3. Miesięczne postoje deklinacyjne Księżyca (v_delta = 0)
    if (prevDecVel >= 0 && curDecVel < 0 && !nextNorthStandstill) {
      const root = brentRoot(evalDecVel, prevMs, curMs, 0.5, 60);
      const s = evalMoonGeo(root);
      nextNorthStandstill = { date: new Date(root), decDeg: s.dec, lonDeg: s.lon };
    } else if (prevDecVel <= 0 && curDecVel > 0 && !nextSouthStandstill) {
      const root = brentRoot(evalDecVel, prevMs, curMs, 0.5, 60);
      const s = evalMoonGeo(root);
      nextSouthStandstill = { date: new Date(root), decDeg: s.dec, lonDeg: s.lon };
    }

    prevMs = curMs;
    prevSample = curSample;
    prevDecVel = curDecVel;
  }

  return {
    nextNorthNodeCrossing,
    nextSouthNodeCrossing,
    nextPhysicalPerigee,
    nextPhysicalApogee,
    nextNorthStandstill,
    nextSouthStandstill,
  };
}

export function evaluateFullSpecDatabaseSnapshot(
  dateObj: Date,
  observerLatDeg: number,
  observerLonEastDeg: number,
  topocentric = false
): FullSpecDatabaseSnapshot {
  const frame = buildSpecTimeAndEarthFrame(dateObj, observerLatDeg, observerLonEastDeg, 0.0);

  // Geometryczny stan Ziemi heliocentrycznej i barycentrycznej w Ekliptyce Prawdziwej Daty (Krok 4)
  let earthHeliocentricEclLonDeg = 0;
  let earthHeliocentricEclLatDeg = 0;
  let earthHeliocentricDistAu = 1.0;
  let earthBarycentricDistAu = 1.0;

  const earthSsb = evaluateBarycentricStateAtEtSec(399, frame.etSec);
  const sunSsb = evaluateBarycentricStateAtEtSec(10, frame.etSec);
  if (earthSsb && sunSsb) {
    const rHelio = vecSub(earthSsb.pos, sunSsb.pos);
    const rHelioEcl = matVec(frame.tEclFromIcrs, rHelio);
    const dH = vecNorm(rHelioEcl) || 1.0;
    earthHeliocentricEclLonDeg = norm360(Math.atan2(rHelioEcl[1], rHelioEcl[0]) * RAD2DEG);
    earthHeliocentricEclLatDeg = Math.asin(Math.max(-1.0, Math.min(1.0, rHelioEcl[2] / dH))) * RAD2DEG;
    earthHeliocentricDistAu = dH / SPEC_CONSTANTS.AU_KM;
    earthBarycentricDistAu = vecNorm(earthSsb.pos) / SPEC_CONSTANTS.AU_KM;
  }

  const bodies = SPEC_PHYSICAL_BODIES_CATALOG.map((meta) => {
    const red = reduceBodyAstrometricAtFrame(meta.naifId, frame, observerLatDeg, topocentric);
    if (!red) {
      return {
        ...meta,
        available: false,
        lonDeg: 0,
        latDeg: 0,
        raDeg: 0,
        decDeg: 0,
        distAu: 0,
        distKm: 0,
        speedDegPerDay: 0,
        accelDegPerDay2: 0,
        direction: 'PROSTY' as MotionDirection,
        altitudeDeg: 0,
        azimuthDeg: 0,
      };
    }

    const dtSec = meta.naifId === 20099942 && red.distGeomAu < 0.01 ? 5.0 : 60.0;
    const kin = evaluateCyclicAngleKinematics5Pt(
      (d) => {
        const f = buildSpecTimeAndEarthFrame(d, observerLatDeg, observerLonEastDeg, 0.0);
        return reduceBodyAstrometricAtFrame(meta.naifId, f, observerLatDeg, topocentric)?.lonDeg ?? red.lonDeg;
      },
      dateObj,
      dtSec
    );

    return {
      ...meta,
      available: true,
      lonDeg: red.lonDeg,
      latDeg: red.latDeg,
      raDeg: red.raDeg,
      decDeg: red.decDeg,
      distAu: red.distGeomAu,
      distKm: red.distGeomKm,
      speedDegPerDay: kin.speedDegPerDay,
      accelDegPerDay2: kin.accelDegPerDay2,
      direction: kin.direction,
      altitudeDeg: red.altitudeDeg,
      azimuthDeg: red.azimuthDeg,
    };
  });

  const lunarPoints = computeSpecLunarOrbitalPoints(dateObj, observerLatDeg, observerLonEastDeg);
  const axes = computeSpecSixLocalAxes(frame.ramcDeg, observerLatDeg, frame.epsTrueRad);

  const byId = new Map(bodies.map((b) => [b.id, b]));
  const sunRec = byId.get('Sun');
  const hermeticLots = computeSpecSevenHermeticLots({
    ascDeg: axes.ascLonDeg,
    sunDeg: sunRec?.lonDeg ?? 0,
    moonDeg: byId.get('Moon')?.lonDeg ?? 0,
    mercuryDeg: byId.get('Mercury')?.lonDeg ?? 0,
    venusDeg: byId.get('Venus')?.lonDeg ?? 0,
    marsDeg: byId.get('Mars')?.lonDeg ?? 0,
    jupiterDeg: byId.get('Jupiter')?.lonDeg ?? 0,
    saturnDeg: byId.get('Saturn')?.lonDeg ?? 0,
    sunGeometricAltitudeDeg: sunRec?.altitudeDeg ?? 0,
  });

  const sysList: SpecHouseSystemId[] = [
    'equal',
    'porphyry',
    'regiomontanus',
    'campanus',
    'topocentric',
    'placidus',
  ];
  const houseSystems = {} as Record<SpecHouseSystemId, SpecHouseSystemOutput>;
  for (const sys of sysList) {
    houseSystems[sys] = computeSpecSixHouseSystems(sys, frame.ramcDeg, observerLatDeg, frame.epsTrueRad);
  }

  const apophisOrbit = computeHeliocentricOsculatingElements(20099942, dateObj);
  const prenatal = solveExactPrenatalSunDate(dateObj);
  const fixedStars = reduceSpecFixedStarsAtDate(dateObj, observerLatDeg, observerLonEastDeg);

  return {
    frame,
    earthHeliocentricEclLonDeg,
    earthHeliocentricEclLatDeg,
    earthHeliocentricDistAu,
    earthBarycentricDistAu,
    bodies,
    lunarPoints,
    axes,
    hermeticLots,
    houseSystems,
    apophisOrbit,
    prenatal,
    fixedStars,
    kernelsReady: {
      de440Ready: isDe440KernelReady(),
      smallBodiesReady: isSmallBodiesKernelReady(),
    },
  };
}
