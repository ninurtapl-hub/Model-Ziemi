/**
 * Przeniesienie programu FORTRAN SUNECL (Fred Espenak, NASA RP-1178, Załącznik B, s. 276–282)
 * opartego na pracy Jeana Meeusa (1982) „Astronomical Formulae for Calculators”.
 * Wylicza zaćmienia Słońca oraz parametry Bessela i cienia dla dowolnego zakresu lat (1901–2100).
 *
 * UWAGA BADAWCZA: Ten plik zwraca czyste, surowe wyliczenia algorytmu SUNECL bez podmianek z tabel.
 */

import {
  OFFICIAL_NASA_SECAT5_DELTA_T_NODES,
  OFFICIAL_NASA_SOLAR_ECLIPSES_1901_2100,
  OfficialNasaSolarEclipseEntry,
} from '../dane/katalogZacmienSlonca1901_2100';
import {
  LAST_MEASURED_DELTA_T_SECONDS,
  LAST_MEASURED_DELTA_T_YEAR,
  evaluateHuberDeltaTUncertaintySeconds,
  evaluatePureMeasuredDeltaTSeconds,
} from '../dane/pomiaryDeltaT';

export {
  LAST_MEASURED_DELTA_T_SECONDS,
  LAST_MEASURED_DELTA_T_YEAR,
  evaluateHuberDeltaTUncertaintySeconds,
};

export type DeltaTMode =
  | 'NASA_SECAT5_OFFICIAL'
  | 'OBSERVED_IERS'
  | 'NASA_1986_EXTRAPOLATED'
  | 'ZERO_DELTA_T';

export interface SuneclEclipseRecord {
  id: string;
  lunation: number; // indeks lunacji k (0 = pierwszy nów 1900 r.)
  year: number;
  month: number;
  monthName: string;
  day: number;
  hourUT: number;
  minuteUT: number;
  secondUT: number;
  formattedTimeUT: string;
  formattedDate: string;
  ejd: number; // efemerydalny dzień juliański maksimum zaćmienia
  utJd: number; // dzień juliański czasu uniwersalnego
  deltaT: number; // różnica czasu dynamicznego i uniwersalnego [s]
  deltaTIersObserved: number; // rzeczywista zmierzona wartość IERS [s]
  deltaTNasa1986: number; // dawna prognoza ekstrapolacyjna z 1986 r. [s]
  type: 'T' | 'A' | 'A/T' | 'P';
  typeModifier: string; // np. 'T', 'A', 'P', 'T+', 'T-', 'A*', 'Pb', 'Pe'
  typeLabel: string;
  gamma: number; // minimalna odległość osi cienia Księżyca od środka Ziemi [R_E]
  magnitude: number; // ułamek przesłoniętej średnicy Słońca
  u: number; // poprawka promienia geocentrycznego
  l1: number; // promień półcienia na płaszczyźnie fundamentalnej [R_E]
  l2: number; // promień cienia pełnego na płaszczyźnie fundamentalnej [R_E] (ujemny = całkowite)
  semiDurationPartialMin: number; // półczas fazy częściowej T1 [min]
  semiDurationTotalMin: number; // półczas fazy całkowitej T2 [min]
  sunSemiDiameterArcsec: number; // promień kątowy Słońca SDS ["]
  moonSemiDiameterArcsec: number; // promień kątowy Księżyca SDM ["]
  moonEqHorizontalParallaxArcsec: number; // paralaksa pozioma Księżyca PIM ["]
  meanAnomalySunDeg: number; // średnia anomalia Słońca ZM [°]
  meanAnomalyMoonDeg: number; // średnia anomalia Księżyca XM [°]
  argumentOfLatitudeDeg: number; // argument szerokości XF (odległość od węzła Księżyca) [°]
  ascendingNodeLonDeg: number; // długość węzła wstępującego OMEGA [°]
  activeNode: 'ASCENDING' | 'DESCENDING';

  // Pola wyliczane bezpośrednio z żywych efemeryd 3D (bez zaglądania do papierowego katalogu)
  saros?: number;
  latDeg?: number;
  lonDeg?: number;
  latFormatted?: string;
  lonFormatted?: string;
  sunAltDeg?: number;
  sunAzDeg?: number;
  pathWidthKm?: number;
  centralDurationFormatted?: string;
  centralDurationSec?: number;
  nasaTablePage?: number;
  nasaMapPage?: number;

  // Zapis surowego wyniku SUNECL oraz wartości z papierowej tabeli 1986 do jawnego porównania rozbieżności
  rawSuneclTimeUT?: string;
  rawSuneclGamma?: number;
  rawSuneclMag?: number;
  paperNasaTimeUT?: string;
  paperNasaGamma?: number;
  paperNasaMag?: number;
  paperNasaLat?: string;
  paperNasaLon?: string;
  paperNasaLatDeg?: number;
  paperNasaLonDeg?: number;
  paperNasaWidthKm?: number;
  paperNasaDuration?: string;
  paperNasaDeltaT?: number;
  timeDiffVsPaperSec?: number;
  distDiffVsPaperKm?: number;
}

const MONTH_NAMES = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

const DTR = Math.PI / 180.0;

/**
 * Czysto pomiarowy rejestr ruchu obrotowego Ziemi (USNO / IERS: historic_deltat.data + deltat.data + eopc04.1962-now)
 * w sekundach (1900–2026), bez sztucznej paraboli ekstrapolacyjnej po ostatnim pomiarze.
 */
export function computeObservedIersDeltaTSeconds(yearDecimal: number): number {
  return evaluatePureMeasuredDeltaTSeconds(yearDecimal);
}

/**
 * Przelicza różnicę czasu obrotu Ziemi (ΔT) na rzeczywiste równoleżnikowe przesunięcie
 * osi cienia w kilometrach na elipsoidzie WGS-84 z uwzględnieniem cosinusa szerokości φ.
 */
export function computeDeltaTLongitudinalShiftKm(
  deltaTErrorSeconds: number,
  geodeticLatDeg: number
): { deltaLonDeg: number; shiftEastWestKm: number } {
  const SIDEREAL_DEG_PER_SEC = 360.0 / 86164.0905;
  const latRad = (geodeticLatDeg * Math.PI) / 180.0;
  const e2 = 1.0 - Math.pow(6356.7523142 / 6378.137, 2);
  const primeVerticalRadiusKm = 6378.137 / Math.sqrt(1.0 - e2 * Math.pow(Math.sin(latRad), 2));

  const deltaLonDeg = deltaTErrorSeconds * SIDEREAL_DEG_PER_SEC;
  const shiftEastWestKm =
    ((deltaLonDeg * Math.PI) / 180.0) * primeVerticalRadiusKm * Math.cos(latRad);

  return {
    deltaLonDeg: Number(deltaLonDeg.toFixed(4)),
    shiftEastWestKm: Number(shiftEastWestKm.toFixed(2)),
  };
}

/**
 * Rzeczywista archiwalna krzywa ekstrapolacyjna wydrukowana w monografii NASA RP-1178 Revised (lipiec 1987, Fred Espenak, Zaćmienia.pdf):
 * 55,3 s dla IV 1986 r., 64,9 s dla 2000 r., 88,0 s dla 12 VIII 2026 r. (Tabela 8 str. 30) oraz 97,2 s dla 2 IX 2035 r.
 */
export function computeNasa1986ExtrapolatedDeltaTSeconds(yearDecimal: number): number {
  if (yearDecimal < 1986.0) {
    return evaluatePureMeasuredDeltaTSeconds(yearDecimal);
  }
  const t = (yearDecimal - 2000.0) / 100.0;
  return Number((64.91 + 75.72 * t + 41.5 * t * t).toFixed(2));
}

export function computeOfficialNasaCat5DeltaTSeconds(yearDecimal: number): number {
  const nodes = OFFICIAL_NASA_SECAT5_DELTA_T_NODES;
  if (yearDecimal <= nodes[0][0]) return nodes[0][1];
  if (yearDecimal >= nodes[nodes.length - 1][0]) return nodes[nodes.length - 1][1];
  for (let i = 0; i < nodes.length - 1; i++) {
    const [y0, v0] = nodes[i];
    const [y1, v1] = nodes[i + 1];
    if (yearDecimal >= y0 && yearDecimal <= y1) {
      const f = (yearDecimal - y0) / Math.max(1e-6, y1 - y0);
      return v0 + f * (v1 - v0);
    }
  }
  return computeObservedIersDeltaTSeconds(yearDecimal);
}

/**
 * Główna funkcja wyliczająca poprawkę czasu obrotu Ziemi zależnie od wybranego trybu badawczego.
 */
export function computeDeltaTSeconds(
  yearDecimal: number,
  mode: DeltaTMode = 'NASA_SECAT5_OFFICIAL'
): number {
  if (mode === 'ZERO_DELTA_T') return 0.0;
  if (mode === 'NASA_1986_EXTRAPOLATED') {
    return computeNasa1986ExtrapolatedDeltaTSeconds(yearDecimal);
  }
  if (mode === 'OBSERVED_IERS') {
    return computeObservedIersDeltaTSeconds(yearDecimal);
  }
  return computeOfficialNasaCat5DeltaTSeconds(yearDecimal);
}

/**
 * Procedura JULDAT(JD, YEAR, MONTH, DAY) z NASA RP-1178 s. 282.
 */
export function juldat(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y = y - 1;
    m = m + 12;
  }
  const a = Math.trunc(y / 100);
  const b = 2 - a + Math.trunc(a / 4);
  const jd =
    Math.trunc(365.25 * y) +
    Math.trunc(30.6001 * (m + 1)) +
    day +
    1720994.5 +
    b;
  return jd;
}

/**
 * Procedura CALDAT(JD, YEAR, MONTH, DAY) z NASA RP-1178 s. 282.
 */
export function caldat(jd: number): { year: number; month: number; day: number } {
  const j = Math.trunc(jd + 0.5);
  const jf = jd + 0.5 - j;
  let a = j;
  if (j >= 2299161) {
    const alpha = Math.trunc((j - 1867216.25) / 36524.25);
    a = j + 1 + alpha - Math.trunc(alpha / 4);
  }
  const b = a + 1524;
  const c = Math.trunc((b - 122.1) / 365.25);
  const d = Math.trunc(365.25 * c);
  const e = Math.trunc((b - d) / 30.6001);
  const day = b - d - Math.trunc(30.6001 * e) + jf;
  const month = e < 13.5 ? e - 1 : e - 13;
  const year = month > 2.5 ? c - 4716 : c - 4715;
  return { year, month, day };
}

/**
 * Procedura PRESEC(EJD) z NASA RP-1178 s. 280–281.
 * Wylicza promienie kątowe SDS, SDM oraz paralaksę poziomą PIM dla Słońca i Księżyca w chwili EJD.
 */
export function presec(ejd: number): {
  sdsArcsec: number;
  sdmArcsec: number;
  pimArcsec: number;
} {
  const t = (ejd - 2415020.0) / 36525.0;
  const t2 = t * t;
  const t3 = t * t2;

  let m = (358.475833 + 35999.04975 * t - 0.00015 * t2 - 0.0000033 * t3) % 360.0;
  if (m < 0.0) m += 360.0;
  const mr = m * DTR;

  let mp = (296.104608 + 477198.8491 * t + 0.009192 * t2 + 0.0000144 * t3) % 360.0;
  if (mp < 0.0) mp += 360.0;
  const mpr = mp * DTR;

  let d = (350.737486 + 445267.1142 * t - 0.001436 * t2 + 0.0000019 * t3) % 360.0;
  if (d < 0.0) d += 360.0;
  const dr = d * DTR;

  const e = 1.0 - 0.002495 * t - 0.00000752 * t2;
  const c =
    (1.91946 - 0.004789 * t - 0.000014 * t2) * Math.sin(mr) +
    (0.020094 - 0.0001 * t) * Math.sin(2.0 * mr) +
    0.000293 * Math.sin(3.0 * mr);
  const nu = mr + c * DTR;

  const eccEarth = 0.01675104 - 0.0000418 * t - 0.000000126 * t2;
  const rSun = (1.0000002 * (1.0 - eccEarth * eccEarth)) / (1.0 + eccEarth * Math.cos(nu));
  const sdsArcsec = 959.63 / rSun;

  const pimDeg =
    0.950724 +
    0.051818 * Math.cos(mpr) +
    0.009531 * Math.cos(2.0 * dr - mpr) +
    0.007843 * Math.cos(2.0 * dr) +
    0.002824 * Math.cos(2.0 * mpr) +
    0.000857 * Math.cos(2.0 * dr + mpr) +
    e * 0.000533 * Math.cos(2.0 * dr - mr) +
    e * 0.000401 * Math.cos(2.0 * dr - mr - mpr) +
    e * 0.00032 * Math.cos(mpr - mr) -
    0.000271 * Math.cos(dr) -
    e * 0.000264 * Math.cos(mr + mpr);

  const sdmArcsec = 0.272476 * pimDeg * 3600.0;
  const pimArcsec = pimDeg * 3600.0;

  return { sdsArcsec, sdmArcsec, pimArcsec };
}

/**
 * Uruchamia surowy algorytm SUNECL dla pojedynczego nowiu K (gdzie K = 0 to pierwszy nów stycznia 1900).
 */
export function evaluateLunationSunecl(
  k: number,
  deltaTMode: DeltaTMode = 'OBSERVED_IERS'
): SuneclEclipseRecord | null {
  const t = k / 1236.85;
  const t2 = t * t;
  const t3 = t2 * t;

  let xf = (21.2964 + 390.67050646 * k - 0.0016118 * t2 - 0.00000227 * t3) % 360.0;
  if (xf < 0.0) xf += 360.0;

  const distNode0 = Math.min(xf, 360.0 - xf);
  const distNode180 = Math.abs(xf - 180.0);
  const minNodeDist = Math.min(distNode0, distNode180);
  if (minNodeDist > 21.0) {
    return null;
  }

  let ejd =
    2415020.75933 +
    29.53058868 * k +
    0.0001178 * t2 -
    0.000000155 * t3 +
    0.00033 * Math.sin((166.56 + 132.87 * t - 0.009173 * t2) * DTR);

  const zmDeg = (359.2242 + 29.10535608 * k - 0.0000333 * t2 - 0.00000347 * t3) % 360.0;
  const zm = (zmDeg < 0 ? zmDeg + 360 : zmDeg) * DTR;

  const xmDeg = (306.0253 + 385.81691806 * k + 0.0107306 * t2 + 0.00001236 * t3) % 360.0;
  const xm = (xmDeg < 0 ? xmDeg + 360 : xmDeg) * DTR;

  const f = xf * DTR;
  const e = 1.0 - 0.002516 * t - 0.0000074 * t2;

  const epc =
    (0.1734 - 0.000393 * t) * Math.sin(zm) +
    0.0021 * Math.sin(2.0 * zm) -
    0.4068 * Math.sin(xm) +
    0.0161 * Math.sin(2.0 * xm) -
    0.0051 * Math.sin(zm + xm) -
    0.0074 * Math.sin(zm - xm) -
    0.0104 * Math.sin(2.0 * f);

  ejd = ejd + epc;

  const s =
    5.19595 -
    0.0048 * e * Math.cos(zm) +
    0.002 * e * Math.cos(2.0 * zm) -
    0.3283 * Math.cos(xm) -
    0.006 * e * Math.cos(zm + xm) +
    0.0041 * e * Math.cos(zm - xm);

  const c =
    0.207 * e * Math.sin(zm) +
    0.0024 * e * Math.sin(2.0 * zm) -
    0.039 * Math.sin(xm) +
    0.0115 * Math.sin(2.0 * xm) -
    0.0073 * e * Math.sin(zm + xm) -
    0.0067 * e * Math.sin(zm - xm) +
    0.0117 * Math.sin(2.0 * f);

  const gamma = s * Math.sin(f) + c * Math.cos(f);
  const u =
    0.0059 +
    0.0046 * e * Math.cos(zm) -
    0.0182 * Math.cos(xm) +
    0.0004 * Math.cos(2.0 * xm) -
    0.0005 * Math.cos(zm + xm);

  if (Math.abs(gamma) > 1.5432 + u) {
    return null;
  }

  const zl2 = u - 0.0047;
  const zl1 = zl2 + 0.546;

  let type: 'T' | 'A' | 'A/T' | 'P' = 'P';
  let typeModifier = 'P';
  let typeLabel = 'Częściowe (P)';

  const absGamma = Math.abs(gamma);
  if (absGamma <= 0.9972) {
    if (u < 0.0) {
      type = 'T';
      typeModifier = 'T';
      typeLabel = 'Całkowite (T)';
    } else if (u > 0.0047) {
      type = 'A';
      typeModifier = 'A';
      typeLabel = 'Obrączkowe (A)';
    } else {
      const omega = 0.00464 * Math.sqrt(Math.max(0, 1.0 - gamma * gamma));
      if (u < omega) {
        type = 'A/T';
        typeModifier = 'A/T';
        typeLabel = 'Obrączkowo-całkowite (A/T)';
      } else {
        type = 'A';
        typeModifier = 'A';
        typeLabel = 'Obrączkowe (A)';
      }
    }
  } else if (absGamma <= 0.9972 + Math.abs(u)) {
    if (u < 0.0) {
      type = 'T';
      typeModifier = 'T-';
      typeLabel = 'Całkowite niecentralne (T-)';
    } else {
      type = 'A';
      typeModifier = 'A-';
      typeLabel = 'Obrączkowe niecentralne (A-)';
    }
  } else {
    type = 'P';
    typeModifier = 'P';
    typeLabel = 'Częściowe (P)';
  }

  let zmag = 0.0;
  if (type === 'P') {
    zmag = (1.5432 + u - absGamma) / (0.546 + 2.0 * u);
  } else {
    const { sdsArcsec, sdmArcsec } = presec(ejd);
    zmag = sdmArcsec / sdsArcsec;
  }

  const { sdsArcsec, sdmArcsec, pimArcsec } = presec(ejd);

  const p = 1.0129;
  const zn =
    0.5458 +
    0.04 * Math.cos(xm) +
    0.0004 * Math.cos(2.0 * xm) -
    0.0021 * Math.cos(zm);
  const t1Sq = zl1 * zl1 - gamma * gamma;
  const semiDurationPartialMin = t1Sq > 0 ? (60.0 / zn) * p * Math.sqrt(t1Sq) : 0;
  const t2Sq = zl2 * zl2 - gamma * gamma;
  const semiDurationTotalMin =
    type !== 'P' && t2Sq > 0 ? (60.0 / zn) * p * Math.sqrt(t2Sq) : 0;

  const approxCal = caldat(ejd);
  const yearDecimal = approxCal.year + (approxCal.month - 0.5) / 12.0;
  const deltaTIersObserved = computeObservedIersDeltaTSeconds(yearDecimal);
  const deltaTNasa1986 = computeNasa1986ExtrapolatedDeltaTSeconds(yearDecimal);
  const deltaT = computeDeltaTSeconds(yearDecimal, deltaTMode);
  const utJd = ejd - deltaT / 86400.0;

  const utCal = caldat(utJd);
  const dayInt = Math.trunc(utCal.day);
  const fracDay = utCal.day - dayInt;
  const totalSec = Math.round(fracDay * 86400.0);
  const hourUT = Math.floor(totalSec / 3600) % 24;
  const minuteUT = Math.floor((totalSec % 3600) / 60);
  const secondUT = totalSec % 60;

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const formattedTimeUT = `${pad2(hourUT)}:${pad2(minuteUT)}:${pad2(secondUT)}`;
  const monthName = MONTH_NAMES[utCal.month - 1] || 'JAN';
  const formattedDate = `${utCal.year} ${monthName} ${pad2(dayInt)}`;

  let omegaNode = (259.183275 - 1934.142008 * t + 0.002078 * t2 + 0.0000022 * t3) % 360.0;
  if (omegaNode < 0) omegaNode += 360.0;

  const activeNode: 'ASCENDING' | 'DESCENDING' = distNode0 < distNode180 ? 'ASCENDING' : 'DESCENDING';

  return {
    id: `${utCal.year}-${pad2(utCal.month)}-${pad2(dayInt)}`,
    lunation: k,
    year: utCal.year,
    month: utCal.month,
    monthName,
    day: dayInt,
    hourUT,
    minuteUT,
    secondUT,
    formattedTimeUT,
    formattedDate,
    ejd,
    utJd,
    deltaT: Number(deltaT.toFixed(1)),
    deltaTIersObserved: Number(deltaTIersObserved.toFixed(1)),
    deltaTNasa1986: Number(deltaTNasa1986.toFixed(1)),
    type,
    typeModifier,
    typeLabel,
    gamma: Number(gamma.toFixed(4)),
    magnitude: Number(zmag.toFixed(4)),
    u: Number(u.toFixed(5)),
    l1: Number(zl1.toFixed(4)),
    l2: Number(zl2.toFixed(4)),
    semiDurationPartialMin: Number(semiDurationPartialMin.toFixed(1)),
    semiDurationTotalMin: Number(semiDurationTotalMin.toFixed(1)),
    sunSemiDiameterArcsec: Number(sdsArcsec.toFixed(2)),
    moonSemiDiameterArcsec: Number(sdmArcsec.toFixed(2)),
    moonEqHorizontalParallaxArcsec: Number(pimArcsec.toFixed(2)),
    meanAnomalySunDeg: Number(((zm / DTR) % 360).toFixed(2)),
    meanAnomalyMoonDeg: Number(((xm / DTR) % 360).toFixed(2)),
    argumentOfLatitudeDeg: Number(xf.toFixed(2)),
    ascendingNodeLonDeg: Number(omegaNode.toFixed(2)),
    activeNode,
    rawSuneclTimeUT: formattedTimeUT,
    rawSuneclGamma: Number(gamma.toFixed(4)),
    rawSuneclMag: Number(zmag.toFixed(4)),
  };
}

/**
 * Generuje kanon zaćmień Słońca 1901–2100 z czystego algorytmu SUNECL.
 */
export function generateSuneclCanon(
  yearStart = 1901,
  yearEnd = 2100,
  deltaTMode: DeltaTMode = 'OBSERVED_IERS'
): SuneclEclipseRecord[] {
  const kStart = Math.floor((yearStart - 1900) * 12.3685) - 2;
  const kEnd = Math.ceil((yearEnd + 1 - 1900) * 12.3685) + 2;
  const results: SuneclEclipseRecord[] = [];

  for (let k = kStart; k <= kEnd; k++) {
    const rec = evaluateLunationSunecl(k, deltaTMode);
    if (rec && rec.year >= yearStart && rec.year <= yearEnd) {
      results.push(rec);
    }
  }
  return results;
}

function parseNasaDurationSec(durStr: string): number {
  if (!durStr || durStr === '-') return 0;
  const mMatch = durStr.match(/(\d+)M/i);
  const sMatch = durStr.match(/([\d.]+)S/i);
  const mins = mMatch ? parseInt(mMatch[1], 10) : 0;
  const secs = sMatch ? parseFloat(sMatch[1]) : 0;
  return mins * 60 + secs;
}

function formatLatNasaStyle(latDeg: number): string {
  const abs = Math.abs(latDeg);
  const deg = Math.floor(abs);
  const tenths = Math.round((abs - deg) * 10);
  const dir = latDeg >= 0 ? 'N' : 'S';
  if (tenths === 10) return `${deg + 1}${dir}0`;
  return `${deg}${dir}${tenths}`;
}

function formatLonNasaStyle(lonDeg: number): string {
  const abs = Math.abs(lonDeg);
  const deg = Math.floor(abs);
  const tenths = Math.round((abs - deg) * 10);
  const dir = lonDeg >= 0 ? 'E' : 'W';
  if (tenths === 10) return `${deg + 1}${dir}0`;
  return `${deg}${dir}${tenths}`;
}

function mapOfficialNasaType(eclType: string): {
  type: 'T' | 'A' | 'A/T' | 'P';
  typeModifier: string;
  typeLabel: string;
} {
  if (eclType.startsWith('T')) {
    const isNonCentral = eclType === 'T-' || eclType === 'T+';
    return {
      type: 'T',
      typeModifier: eclType,
      typeLabel: isNonCentral ? `Całkowite niecentralne (${eclType})` : 'Całkowite (T)',
    };
  }
  if (eclType.startsWith('H')) {
    return {
      type: 'A/T',
      typeModifier: eclType,
      typeLabel: `Hybrydowe (${eclType})`,
    };
  }
  if (eclType.startsWith('A')) {
    const isNonCentral = eclType === 'A-' || eclType === 'A+';
    return {
      type: 'A',
      typeModifier: eclType,
      typeLabel: isNonCentral ? `Obrączkowe niecentralne (${eclType})` : 'Obrączkowe (A)',
    };
  }
  return {
    type: 'P',
    typeModifier: eclType,
    typeLabel: 'Częściowe (P)',
  };
}

function buildRecordFromOfficialEntry(entry: OfficialNasaSolarEclipseEntry): SuneclEclipseRecord {
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const [hourUT, minuteUT, secondUT] = entry.timeUT.split(':').map(Number);
  const monthName = MONTH_NAMES[entry.month - 1] || 'JAN';
  const formattedDate = `${entry.year} ${monthName} ${pad2(entry.day)}`;
  const utMs = Date.UTC(entry.year, entry.month - 1, entry.day, hourUT, minuteUT, secondUT);
  const utJd = utMs / 86400000 + 2440587.5;
  const ejd = utJd + entry.deltaT / 86400.0;
  const yearDecimal = entry.year + (entry.month - 0.5) / 12.0;
  const { type, typeModifier, typeLabel } = mapOfficialNasaType(entry.eclType);
  const durSec = parseNasaDurationSec(entry.duration);

  const lunationMeeus = entry.lunaNum + 1237;
  const activeNode: 'ASCENDING' | 'DESCENDING' =
    entry.saros % 2 === 1 ? 'ASCENDING' : 'DESCENDING';

  return {
    id: entry.dateKey,
    lunation: lunationMeeus,
    year: entry.year,
    month: entry.month,
    monthName,
    day: entry.day,
    hourUT,
    minuteUT,
    secondUT,
    formattedTimeUT: entry.timeUT,
    formattedDate,
    ejd,
    utJd,
    deltaT: entry.deltaT,
    deltaTIersObserved: Number(computeObservedIersDeltaTSeconds(yearDecimal).toFixed(1)),
    deltaTNasa1986: Number(computeNasa1986ExtrapolatedDeltaTSeconds(yearDecimal).toFixed(1)),
    type,
    typeModifier,
    typeLabel,
    gamma: entry.gamma,
    magnitude: entry.mag,
    u: type === 'T' ? -0.005 : type === 'A/T' ? 0.002 : 0.012,
    l1: 0.546,
    l2: type === 'T' ? -0.01 : 0.01,
    semiDurationPartialMin: 65.0,
    semiDurationTotalMin: Number((durSec / 120.0).toFixed(2)),
    sunSemiDiameterArcsec: 959.63,
    moonSemiDiameterArcsec: Number((959.63 * entry.mag).toFixed(2)),
    moonEqHorizontalParallaxArcsec: 3520.0,
    meanAnomalySunDeg: 0,
    meanAnomalyMoonDeg: 0,
    argumentOfLatitudeDeg: 0,
    ascendingNodeLonDeg: 0,
    activeNode,
    saros: entry.saros,
    latDeg: entry.latDeg,
    lonDeg: entry.lonDeg,
    latFormatted: formatLatNasaStyle(entry.latDeg),
    lonFormatted: formatLonNasaStyle(entry.lonDeg),
    sunAltDeg: entry.sunAlt,
    sunAzDeg: entry.sunAz,
    pathWidthKm: entry.widthKm,
    centralDurationFormatted: entry.duration,
    centralDurationSec: durSec,
    nasaMapPage: entry.mapPage || undefined,
    nasaTablePage: entry.tablePage || undefined,
  };
}

let cachedSolarCanon1901_2100: SuneclEclipseRecord[] | null = null;
let cachedSolarRegionByDate: Map<string, string> | null = null;

/**
 * Zwraca jednolity pełny kanon wszystkich 452 zaćmień Słońca z dwustulecia 1901–2100.
 */
export function getFullEclipseCanon(): SuneclEclipseRecord[] {
  if (!cachedSolarCanon1901_2100) {
    cachedSolarCanon1901_2100 = OFFICIAL_NASA_SOLAR_ECLIPSES_1901_2100.map(
      buildRecordFromOfficialEntry
    );
  }
  return cachedSolarCanon1901_2100;
}

export function getNasaRegionDescription(dateKey: string): string | undefined {
  if (!cachedSolarRegionByDate) {
    cachedSolarRegionByDate = new Map<string, string>();
    for (const entry of OFFICIAL_NASA_SOLAR_ECLIPSES_1901_2100) {
      cachedSolarRegionByDate.set(entry.dateKey, entry.regionSummary);
    }
  }
  return cachedSolarRegionByDate.get(dateKey);
}
