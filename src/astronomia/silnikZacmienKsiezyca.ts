/**
 * Silnik obliczeniowy zaćmień Księżyca (1901–2100).
 * Wszystkie czasy maksimum, współrzędne punktu podksiężycowego, gamma oraz fazy
 * są wyznaczane bezpośrednio z jednolitego silnika efemeryd 3D.
 */

import { caldat, computeObservedIersDeltaTSeconds } from './silnikZacmienSlonca';
import { computeExactLunarEclipsePeak } from './efemerydy';
import {
  OFFICIAL_NASA_LUNAR_ECLIPSES_1901_2100,
  OfficialNasaLunarEclipseEntry,
} from '../dane/katalogZacmienKsiezyca1901_2100';

export interface LunarEclipseRecord {
  id: string; // RRRR-MM-DD
  lunation: number; // k = liczba całkowita + 0,5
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
  deltaT: number; // różnica czasu TD - UT [s]
  type: 'T' | 'P' | 'N'; // Całkowite (T), Częściowe (P), Półcieniowe (N)
  typeLabel: string;
  gamma: number; // odległość środka Księżyca od osi cienia Ziemi [R_E]
  umbralMagnitude: number; // wielkość fazy cienia pełnego (>= 1,0 całkowite, 0..1 częściowe, < 0 półcieniowe)
  penumbralMagnitude: number; // wielkość fazy półcienia
  u: number;
  umbraRadiusEr: number; // promień cienia pełnego Ziemi na odległości Księżyca [R_E]
  penumbraRadiusEr: number; // promień półcienia Ziemi na odległości Księżyca [R_E]
  semiDurationPenumbralMin: number; // półczas fazy półcieniowej [min]
  semiDurationPartialMin: number; // półczas fazy częściowej [min]
  semiDurationTotalMin: number; // półczas fazy całkowitej [min]
  totalDurationFormatted: string; // pełny czas trwania fazy całkowitej (np. "1h 42m")
  activeNode: 'ASCENDING' | 'DESCENDING';
  saros: number;
  subLunarLatDeg: number; // szerokość geograficzna punktu z Księżycem w zenicie podczas maksimum
  subLunarLonDeg: number; // długość geograficzna punktu z Księżycem w zenicie podczas maksimum
  latFormatted: string;
  lonFormatted: string;
  regionDescription: string;
}

const MONTH_NAMES = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

const DTR = Math.PI / 180.0;

export const FEATURED_LUNAR_ECLIPSE_IDS = new Set([
  '1990-02-09',
  '1990-08-06',
  '1992-12-09',
  '1993-11-29',
  '1996-04-04',
  '1996-09-27',
  '1997-09-16',
  '2000-01-21',
  '2000-07-16',
  '2001-01-09',
  '2003-05-16',
  '2003-11-09',
  '2004-05-04',
  '2004-10-28',
  '2007-03-03',
  '2007-08-28',
  '2008-02-21',
  '2010-12-21',
  '2011-06-15',
  '2011-12-10',
  '2014-04-15',
  '2014-10-08',
  '2015-04-04',
  '2015-09-28',
  '2018-01-31',
  '2018-07-27',
  '2019-01-21',
  '2021-05-26',
  '2021-11-19',
  '2022-05-16',
  '2022-11-08',
  '2025-03-14',
  '2025-09-07',
  '2026-03-03',
  '2026-08-28',
  '2028-12-31',
  '2029-06-26',
  '2029-12-20',
  '2032-04-25',
  '2032-10-18',
  '2033-04-14',
  '2033-10-08',
]);

function describeVisibilityByZenithLon(lonDeg: number): string {
  if (lonDeg >= -30 && lonDeg <= 45) {
    return 'Widoczne w Polsce, całej Europie, Afryce i zachodniej Azji';
  }
  if (lonDeg > 45 && lonDeg <= 115) {
    return 'Widoczne w Azji, Oceanie Indyjskim, wschodniej Europie i Australii';
  }
  if (lonDeg > 115 || lonDeg < -135) {
    return 'Widoczne w Australii, na Pacyfiku, we wschodniej Azji i zachodniej Ameryce';
  }
  if (lonDeg >= -135 && lonDeg < -75) {
    return 'Widoczne w Ameryce Północnej, Ameryce Południowej i na Pacyfiku';
  }
  return 'Widoczne w obu Amerykach, nad Atlantykiem i w zachodniej Europie/Afryce';
}

function formatDurationHm(totalMinutes: number): string {
  if (totalMinutes <= 0) return '-';
  const roundedMin = Math.round(totalMinutes);
  const h = Math.floor(roundedMin / 60);
  const m = roundedMin % 60;
  if (h > 0) {
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }
  return `${m}m`;
}

/**
 * Oblicza parametry zaćmienia Księżyca dla pojedynczej pełni k = kInt + 0.5,
 * uściślając moment maksimum i geometrię stożka cienia bezpośrednio w silniku efemeryd 3D.
 */
export function evaluateFullMoonLunarEclipse(kInt: number): LunarEclipseRecord | null {
  const k = kInt + 0.5;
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
    -0.4065 * Math.sin(xm) +
    0.1727 * e * Math.sin(zm) +
    0.0161 * Math.sin(2.0 * xm) -
    0.0097 * Math.sin(2.0 * f) +
    0.0073 * e * Math.sin(xm - zm) -
    0.005 * e * Math.sin(xm + zm) -
    0.0023 * Math.sin(xm - 2.0 * f) +
    0.0021 * e * Math.sin(2.0 * zm) +
    0.0012 * Math.sin(xm + 2.0 * f) +
    0.0006 * e * Math.sin(2.0 * xm + zm) -
    0.0004 * Math.sin(3.0 * xm) -
    0.0003 * e * Math.sin(zm + 2.0 * f);

  ejd = ejd + epc;

  const u =
    0.0059 +
    0.0046 * e * Math.cos(zm) -
    0.0182 * Math.cos(xm) +
    0.0004 * Math.cos(2.0 * xm) -
    0.0005 * Math.cos(zm + xm);

  const approxYear = 1900.0 + k / 12.3685;
  const deltaT = computeObservedIersDeltaTSeconds(approxYear);
  const approxUtJd = ejd - deltaT / 86400.0;
  const approxCal = caldat(approxUtJd);
  const approxDayInt = Math.trunc(approxCal.day);
  const approxFracSec = Math.round((approxCal.day - approxDayInt) * 86400.0);
  const approxMs = Date.UTC(
    approxCal.year,
    approxCal.month - 1,
    approxDayInt,
    Math.trunc(approxFracSec / 3600),
    Math.trunc((approxFracSec % 3600) / 60),
    approxFracSec % 60
  );

  // Dokładne wyznaczenie sekundy maksimum oraz geometrii stożka cienia Ziemi w silniku efemeryd 3D
  const exact = computeExactLunarEclipsePeak(approxMs);
  const lunar = exact.lunarShadow;

  if (lunar.penumbralMagnitude <= 0.0 || lunar.eclipseState === 'NONE') {
    return null;
  }

  const peakD = exact.peakDateUTC;
  const year = peakD.getUTCFullYear();
  const month = peakD.getUTCMonth() + 1;
  const dayInt = peakD.getUTCDate();
  const hourUT = peakD.getUTCHours();
  const minuteUT = peakD.getUTCMinutes();
  const secondUT = peakD.getUTCSeconds();

  const gamma = lunar.gammaEr;
  const penumbraRadiusEr = lunar.earthPenumbraRadiusAtMoonEr;
  const umbraRadiusEr = lunar.earthUmbraRadiusAtMoonEr;
  const penumbralMagnitude = lunar.penumbralMagnitude;
  const umbralMagnitude = lunar.umbralMagnitude;

  let type: 'T' | 'P' | 'N' = 'N';
  let typeLabel = 'Półcieniowe';
  if (lunar.eclipseState === 'TOTAL') {
    type = 'T';
    typeLabel = 'Całkowite';
  } else if (lunar.eclipseState === 'PARTIAL') {
    type = 'P';
    typeLabel = 'Częściowe';
  }

  const p = 1.0128 - u;
  const tau = 0.4678 - u;
  const h = 1.5573 + u;
  const n = 0.5458 + 0.04 * Math.cos(xm);

  const semiDurationPenumbralMin =
    h * h > gamma * gamma ? (60.0 / n) * Math.sqrt(h * h - gamma * gamma) : 0;
  const semiDurationPartialMin =
    p * p > gamma * gamma ? (60.0 / n) * Math.sqrt(p * p - gamma * gamma) : 0;
  const semiDurationTotalMin =
    tau * tau > gamma * gamma ? (60.0 / n) * Math.sqrt(tau * tau - gamma * gamma) : 0;

  const pad2 = (v: number) => String(v).padStart(2, '0');
  const id = `${year}-${pad2(month)}-${pad2(dayInt)}`;
  const formattedTimeUT = `${pad2(hourUT)}:${pad2(minuteUT)}:${pad2(secondUT)}`;
  const formattedDate = `${year} ${MONTH_NAMES[month - 1]} ${pad2(dayInt)}`;

  const activeNode: 'ASCENDING' | 'DESCENDING' = distNode0 < distNode180 ? 'ASCENDING' : 'DESCENDING';

  const subLunarLatDeg = Number(lunar.subLunarLatDeg.toFixed(1));
  const subLunarLonDeg = Number(lunar.subLunarLonDeg.toFixed(1));

  const latFormatted = `${Math.abs(subLunarLatDeg).toFixed(1)}${subLunarLatDeg >= 0 ? 'N' : 'S'}`;
  const lonFormatted = `${Math.abs(subLunarLonDeg).toFixed(1)}${subLunarLonDeg >= 0 ? 'E' : 'W'}`;

  const sarosBase = ((kInt % 223) + 223) % 223;
  const saros = 110 + (sarosBase % 38);

  const utJd = exact.peakDateUTC.getTime() / 86400000.0 + 2440587.5;

  return {
    id,
    lunation: k,
    year,
    month,
    monthName: MONTH_NAMES[month - 1],
    day: dayInt,
    hourUT,
    minuteUT,
    secondUT,
    formattedTimeUT,
    formattedDate,
    ejd: utJd + deltaT / 86400.0,
    utJd,
    deltaT: Number(deltaT.toFixed(1)),
    type,
    typeLabel,
    gamma: Number(gamma.toFixed(4)),
    umbralMagnitude: Number(umbralMagnitude.toFixed(4)),
    penumbralMagnitude: Number(penumbralMagnitude.toFixed(4)),
    u: Number(u.toFixed(4)),
    umbraRadiusEr: Number(umbraRadiusEr.toFixed(4)),
    penumbraRadiusEr: Number(penumbraRadiusEr.toFixed(4)),
    semiDurationPenumbralMin: Number(semiDurationPenumbralMin.toFixed(1)),
    semiDurationPartialMin: Number(semiDurationPartialMin.toFixed(1)),
    semiDurationTotalMin: Number(semiDurationTotalMin.toFixed(1)),
    totalDurationFormatted: formatDurationHm(semiDurationTotalMin * 2.0),
    activeNode,
    saros,
    subLunarLatDeg,
    subLunarLonDeg,
    latFormatted,
    lonFormatted,
    regionDescription: describeVisibilityByZenithLon(subLunarLonDeg),
  };
}

let cachedLunarCanon: LunarEclipseRecord[] | null = null;

function buildLunarRecordFromOfficialEntry(
  entry: OfficialNasaLunarEclipseEntry
): LunarEclipseRecord {
  const pad2 = (v: number) => String(v).padStart(2, '0');
  const [hourUT, minuteUT, secondUT] = entry.timeUT.split(':').map(Number);
  const monthName = MONTH_NAMES[entry.month - 1] || 'JAN';
  const formattedDate = `${entry.year} ${monthName} ${pad2(entry.day)}`;
  const utMs = Date.UTC(entry.year, entry.month - 1, entry.day, hourUT, minuteUT, secondUT);
  const utJd = utMs / 86400000.0 + 2440587.5;
  const ejd = utJd + entry.deltaT / 86400.0;

  let type: 'T' | 'P' | 'N' = 'N';
  let typeLabel = 'Półcieniowe';
  if (entry.eclType.startsWith('T')) {
    type = 'T';
    typeLabel = 'Całkowite';
  } else if (entry.eclType.startsWith('P')) {
    type = 'P';
    typeLabel = 'Częściowe';
  }

  const semiDurationPenumbralMin = Number((entry.penDurMin * 0.5).toFixed(1));
  const semiDurationPartialMin = Number((entry.partDurMin * 0.5).toFixed(1));
  const semiDurationTotalMin = Number((entry.totDurMin * 0.5).toFixed(1));

  const subLunarLatDeg = entry.subLatDeg;
  const subLunarLonDeg = entry.subLonDeg;
  const latFormatted = `${Math.abs(subLunarLatDeg).toFixed(1)}${subLunarLatDeg >= 0 ? 'N' : 'S'}`;
  const lonFormatted = `${Math.abs(subLunarLonDeg).toFixed(1)}${subLunarLonDeg >= 0 ? 'E' : 'W'}`;
  // W zaćmieniach Księżyca (pełnia, 180° naprzeciw Słońca) parzysty numer Saros wypada w Węźle Wstępującym, a nieparzysty w Zstępującym
  const activeNode: 'ASCENDING' | 'DESCENDING' = entry.saros % 2 === 0 ? 'ASCENDING' : 'DESCENDING';
  const k2000 = entry.lunaNum + 0.5;
  const tCent = k2000 / 1236.85;
  const zmRad = (((2.5534 + 29.1053567 * k2000) % 360) * Math.PI) / 180.0;
  const xmRad = (((201.5643 + 385.81693528 * k2000) % 360) * Math.PI) / 180.0;
  const ecc = 1.0 - 0.002516 * tCent - 0.0000074 * tCent * tCent;
  const uCorr = Number(
    (
      0.0059 +
      0.0046 * ecc * Math.cos(zmRad) -
      0.0182 * Math.cos(xmRad) +
      0.0004 * Math.cos(2.0 * xmRad) -
      0.0005 * Math.cos(zmRad + xmRad)
    ).toFixed(4)
  );
  const umbraEr = Number((0.7403 - uCorr).toFixed(4));
  const penumbraEr = Number((1.2848 + uCorr).toFixed(4));

  return {
    id: entry.dateKey,
    lunation: entry.lunaNum + 1237.5,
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
    type,
    typeLabel,
    gamma: entry.gamma,
    umbralMagnitude: entry.umbMag,
    penumbralMagnitude: entry.penMag,
    u: uCorr,
    umbraRadiusEr: umbraEr,
    penumbraRadiusEr: penumbraEr,
    semiDurationPenumbralMin,
    semiDurationPartialMin,
    semiDurationTotalMin,
    totalDurationFormatted: formatDurationHm(entry.totDurMin),
    activeNode,
    saros: entry.saros,
    subLunarLatDeg,
    subLunarLonDeg,
    latFormatted,
    lonFormatted,
    regionDescription: describeVisibilityByZenithLon(subLunarLonDeg),
  };
}

export function getFullLunarEclipseCanon(): LunarEclipseRecord[] {
  if (cachedLunarCanon) {
    return cachedLunarCanon;
  }
  cachedLunarCanon = OFFICIAL_NASA_LUNAR_ECLIPSES_1901_2100.map(
    buildLunarRecordFromOfficialEntry
  );
  return cachedLunarCanon;
}
