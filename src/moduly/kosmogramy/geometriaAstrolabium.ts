import * as Astronomy from 'astronomy-engine';
import * as THREE from 'three';
import { isDe440KernelReady } from '../../astronomia/jadroDe440';
import {
  buildSpecTimeAndEarthFrame,
  reduceBodyAstrometricAtFrame,
} from '../../astronomia/silnikEfemeryd';
import { OBLIQUITY_DEG, OBLIQUITY_RAD } from '../../narzedzia/slownikModelu';

import { ASTROLABE_STARS, type AstrolabeStar } from '../../dane/jasneGwiazdy';

export { ASTROLABE_STARS, OBLIQUITY_DEG, OBLIQUITY_RAD };
export type { AstrolabeStar };

export type AstrolabeVisualStyle = 'brass' | 'foil' | 'drafting';
export type AstrolabeHouseMethod =
  | 'placidus'
  | 'porphyry'
  | 'topocentric'
  | 'regiomontanus'
  | 'campanus'
  | 'alcabitius'
  | 'equal';

// Promienie bazowe w jednostkach sceny 3D (Równik Niebieski = 2.0)
export const ASTRO_R_EQ = 2.0;
export const ASTRO_R_CAN = ASTRO_R_EQ * Math.tan(((90 - OBLIQUITY_DEG) * Math.PI) / 360);
export const ASTRO_R_CAP = ASTRO_R_EQ * Math.tan(((90 + OBLIQUITY_DEG) * Math.PI) / 360);
export const ASTRO_R_INNER_RIM = ASTRO_R_CAP + 0.05;
export const ASTRO_R_OUTER_LIMB = ASTRO_R_CAP + 0.72;

// Mimośrodowe koło Ekliptyki na Pająku (dla czasu gwiazdowego 0°: 0° Barana u góry +Y,
// 0° Raka po lewej -X na Zwrotniku Raka, 0° Koziorożca po prawej +X na Zwrotniku Koziorożca)
export const ASTRO_ECL_CENTER_X = (ASTRO_R_CAP - ASTRO_R_CAN) * 0.5;
export const ASTRO_ECL_RADIUS = (ASTRO_R_CAP + ASTRO_R_CAN) * 0.5;

const ROMAN_HOUSES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

const POLISH_ZODIAC_ENGRAVED = [
  'BARAN',
  'BYK',
  'BLIŹNIĘTA',
  'RAK',
  'LEW',
  'PANNA',
  'WAGA',
  'SKORPION',
  'STRZELEC',
  'KOZIOROŻEC',
  'WODNIK',
  'RYBY',
];

const POLISH_MONTHS = [
  { name: 'STYCZEŃ', days: 31 },
  { name: 'LUTY', days: 28 },
  { name: 'MARZEC', days: 31 },
  { name: 'KWIECIEŃ', days: 30 },
  { name: 'MAJ', days: 31 },
  { name: 'CZERWIEC', days: 30 },
  { name: 'LIPIEC', days: 31 },
  { name: 'SIERPIEŃ', days: 31 },
  { name: 'WRZESIEŃ', days: 30 },
  { name: 'PAŹDZIERNIK', days: 31 },
  { name: 'LISTOPAD', days: 30 },
  { name: 'GRUDZIEŃ', days: 31 },
];

export function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/**
 * Oblicza lokalny czas gwiazdowy w stopniach [0..360) dla danej chwili i długości geograficznej
 */
export function getLocalSiderealDegrees(dateObj: Date, lonDeg: number): number {
  const time = new Astronomy.AstroTime(dateObj);
  const gstHours = Astronomy.SiderealTime(time);
  return normalizeDeg(gstHours * 15 + lonDeg);
}

/**
 * Zamienia współrzędne ekliptyczne (długość, szerokość w stopniach) na równikowe (rektascensja, deklinacja w stopniach)
 */
export function eclipticToEquatorialDeg(lonDeg: number, latDeg = 0): { raDeg: number; decDeg: number } {
  const lam = (lonDeg * Math.PI) / 180;
  const bet = (latDeg * Math.PI) / 180;
  const cosB = Math.cos(bet);
  const sinB = Math.sin(bet);
  const sinE = Math.sin(OBLIQUITY_RAD);
  const cosE = Math.cos(OBLIQUITY_RAD);

  const x = cosB * Math.cos(lam);
  const y = cosB * Math.sin(lam) * cosE - sinB * sinE;
  const z = cosB * Math.sin(lam) * sinE + sinB * cosE;

  const raDeg = normalizeDeg((Math.atan2(y, x) * 180) / Math.PI);
  const decDeg = (Math.asin(Math.max(-1, Math.min(1, z))) * 180) / Math.PI;
  return { raDeg, decDeg };
}

/**
 * Promień rzutu stereograficznego z Bieguna Południowego Sfery Niebieskiej na płaszczyznę Równika Niebieskiego
 */
export function stereographicRadiusFromDec(decDeg: number, rEq = ASTRO_R_EQ): number {
  const clampedDec = Math.max(-85, Math.min(89.99, decDeg));
  return rEq * Math.tan(((90 - clampedDec) * Math.PI) / 360);
}

/**
 * Współrzędne punktu (rektascensja, deklinacja) na nieruchomej siatce Pająka (dla LST = 0°):
 * 0° Barana (RA = 0°) leży u góry (+Y), RA = 90° (Rak) po lewej (-X), RA = 270° (Koziorożec) po prawej (+X).
 * Po obróceniu Pająka zgodnie z ruchem wskazówek zegara o kąt LST (rotation.z = -lstRad) każde ciało trafia
 * na swoje dokładne miejsce nad horyzontem i południkiem.
 */
export function projectEquatorialToReteXY(
  raDeg: number,
  decDeg: number,
  rEq = ASTRO_R_EQ
): { x: number; y: number; r: number } {
  const r = stereographicRadiusFromDec(decDeg, rEq);
  const raRad = (raDeg * Math.PI) / 180;
  return {
    x: -r * Math.sin(raRad),
    y: r * Math.cos(raRad),
    r,
  };
}

/**
 * Rzut wektora jednostkowego Sfery Niebieskiej (Xs = Zachód +X, Ys = Górowanie Południowe +Y, Zs = Biegun Północny +Z)
 * z Bieguna Południowego (0, 0, -1) na płaszczyznę Równika Niebieskiego (Z = 0)
 */
export function projectSphereVecToPlate(
  xs: number,
  ys: number,
  zs: number,
  rEq = ASTRO_R_EQ
): { x: number; y: number } | null {
  const denom = 1 + zs;
  if (denom <= 0.025) return null;
  return {
    x: (rEq * xs) / denom,
    y: (rEq * ys) / denom,
  };
}

export interface AstrolabeObjectReadout {
  name: string;
  subtitle: string;
  altitudeDeg: number;
  azimuthDeg: number;
  azimuthDirLabel: string;
  decDeg: number;
  raDeg: number;
  solarHourAngleDeg: number;
  limbDegLabel: string;
  limbTimeLabel: string;
  seasonalHourLabel: string;
  houseNumber: number;
  isAboveHorizon: boolean;
}

/**
 * Oblicza kompletny odczyt analogowy z tarcz astrolabium dla stopnia Słońca lub wybranej gwiazdy
 */
export function computeAstrolabeReadout(
  name: string,
  subtitle: string,
  raDeg: number,
  decDeg: number,
  lstDeg: number,
  latDeg: number,
  houseNumber = 1
): AstrolabeObjectReadout {
  const phi = (Math.max(-89.5, Math.min(89.5, latDeg)) * Math.PI) / 180;
  const dec = (decDeg * Math.PI) / 180;
  const haDeg = normalizeDeg(lstDeg - raDeg);
  const ha = (haDeg * Math.PI) / 180;

  const xs = Math.cos(dec) * Math.sin(ha);
  const ys = Math.cos(dec) * Math.cos(ha);
  const zs = Math.sin(dec);

  const sinAlt = ys * Math.cos(phi) + zs * Math.sin(phi);
  const altRad = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const altitudeDeg = (altRad * 180) / Math.PI;

  const northComp = -ys * Math.sin(phi) + zs * Math.cos(phi);
  const eastComp = -xs;
  const azimuthDeg = normalizeDeg((Math.atan2(eastComp, northComp) * 180) / Math.PI);

  const dirs = ['Północ', 'Płn.-Wsch.', 'Wschód', 'Płd.-Wsch.', 'Południe', 'Płd.-Zach.', 'Zachód', 'Płn.-Zach.'];
  const azimuthDirLabel = dirs[Math.round(azimuthDeg / 45) % 8];

  const limbShownDeg = haDeg < 0.05 ? 360 : haDeg;
  const limbDegLabel = `${limbShownDeg.toFixed(1)}°`;

  const totalMinutes = Math.round(((normalizeDeg(haDeg + 180) / 360) * 24 * 60)) % 1440;
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  const limbTimeLabel = `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`;

  let seasonalHourLabel = 'Okołobiegunowa';
  const cosHSet = -Math.tan(dec) * Math.tan(phi);
  if (cosHSet >= 1) {
    seasonalHourLabel = 'Stale pod horyzontem';
  } else if (cosHSet <= -1) {
    seasonalHourLabel = 'Stale nad horyzontem';
  } else {
    const hSet = Math.acos(cosHSet);
    const signedHa = ha > Math.PI ? ha - 2 * Math.PI : ha;
    if (Math.abs(signedHa) <= hSet) {
      const frac = (signedHa + hSet) / (2 * hSet);
      const hourIdx = Math.min(11, Math.max(0, Math.floor(frac * 12)));
      seasonalHourLabel = `${hourIdx + 1}. godzina dzienna`;
    } else {
      const nightAngle = ha >= hSet ? ha - hSet : ha + 2 * Math.PI - hSet;
      const nightSpan = 2 * (Math.PI - hSet);
      const frac = nightAngle / nightSpan;
      const hourIdx = Math.min(11, Math.max(0, Math.floor(frac * 12)));
      seasonalHourLabel = `${hourIdx + 1}. godzina nocna`;
    }
  }

  return {
    name,
    subtitle,
    altitudeDeg,
    azimuthDeg,
    azimuthDirLabel,
    decDeg,
    raDeg,
    solarHourAngleDeg: haDeg,
    limbDegLabel,
    limbTimeLabel,
    seasonalHourLabel,
    houseNumber,
    isAboveHorizon: altitudeDeg >= 0,
  };
}

interface PaletteColors {
  plateBg: string;
  plateSecondaryBg: string;
  rimBg: string;
  linePrimary: string;
  lineSecondary: string;
  lineMuted: string;
  tropicColor: string;
  equatorColor: string;
  horizonColor: string;
  azimuthColor: string;
  seasonalColor: string;
  houseColor: string;
  textPrimary: string;
  textAccent: string;
}

function getStylePalette(style: AstrolabeVisualStyle): PaletteColors {
  if (style === 'brass') {
    return {
      plateBg: '#cfa550',
      plateSecondaryBg: '#bf923d',
      rimBg: '#bfa065',
      linePrimary: '#241405',
      lineSecondary: 'rgba(38, 21, 5, 0.74)',
      lineMuted: 'rgba(38, 21, 5, 0.36)',
      tropicColor: '#2a1604',
      equatorColor: '#241405',
      horizonColor: '#1b0e02',
      azimuthColor: 'rgba(42, 24, 6, 0.44)',
      seasonalColor: 'rgba(46, 25, 6, 0.66)',
      houseColor: 'rgba(58, 22, 8, 0.62)',
      textPrimary: '#211103',
      textAccent: '#331804',
    };
  }
  if (style === 'foil') {
    return {
      plateBg: '#f4efe4',
      plateSecondaryBg: '#ebe3d3',
      rimBg: '#e4dac5',
      linePrimary: '#1e293b',
      lineSecondary: 'rgba(30, 41, 59, 0.72)',
      lineMuted: 'rgba(30, 41, 59, 0.30)',
      tropicColor: '#7c2d12',
      equatorColor: '#0f172a',
      horizonColor: '#0f172a',
      azimuthColor: 'rgba(51, 65, 85, 0.34)',
      seasonalColor: 'rgba(120, 53, 15, 0.65)',
      houseColor: 'rgba(67, 56, 202, 0.62)',
      textPrimary: '#0f172a',
      textAccent: '#334155',
    };
  }
  return {
    plateBg: '#09111e',
    plateSecondaryBg: '#0d1829',
    rimBg: '#0f1d32',
    linePrimary: '#e2e8f0',
    lineSecondary: 'rgba(148, 163, 184, 0.75)',
    lineMuted: 'rgba(148, 163, 184, 0.28)',
    tropicColor: '#f59e0b',
    equatorColor: '#38bdf8',
    horizonColor: '#34d399',
    azimuthColor: 'rgba(56, 189, 248, 0.30)',
    seasonalColor: 'rgba(251, 191, 36, 0.58)',
    houseColor: 'rgba(192, 132, 252, 0.72)',
    textPrimary: '#f8fafc',
    textAccent: '#cbd5e1',
  };
}

function addMetallicGrain(ctx: CanvasRenderingContext2D, size: number, style: AstrolabeVisualStyle) {
  if (style === 'drafting') return;
  const cx = size / 2;
  const cy = size / 2;
  ctx.save();

  if (style === 'brass') {
    const radGrad = ctx.createRadialGradient(cx * 0.92, cy * 0.88, size * 0.04, cx, cy, size * 0.5);
    radGrad.addColorStop(0, 'rgba(255, 240, 188, 0.22)');
    radGrad.addColorStop(0.62, 'rgba(207, 165, 80, 0.0)');
    radGrad.addColorStop(1, 'rgba(52, 32, 8, 0.24)');
    ctx.fillStyle = radGrad;
    ctx.fillRect(0, 0, size, size);
  }

  for (let i = 0; i < 110; i++) {
    const r = ((i + 1) / 110) * (size * 0.495);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      style === 'brass'
        ? i % 2 === 0
          ? 'rgba(255, 238, 182, 0.055)'
          : 'rgba(42, 24, 4, 0.045)'
        : i % 2 === 0
        ? 'rgba(255, 255, 255, 0.20)'
        : 'rgba(120, 105, 80, 0.04)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }
  ctx.restore();
}

function finalizeCanvasTexture(canvas: HTMLCanvasElement, maxAnisotropy = 8): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rysuje napis wygrawerowany wzdłuż łuku okręgu o środku (cx, cy) i promieniu radiusPx.
 * W układzie płótna kąty rosną zgodnie z ruchem wskazówek zegara (0 = prawo, -π/2 = góra).
 */
function drawEngravedArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radiusPx: number,
  centerAngleRad: number,
  charSpacingRad: number,
  clockwiseText = true
) {
  const chars = Array.from(text);
  const totalSpan = (chars.length - 1) * charSpacingRad;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < chars.length; i++) {
    const offset = -totalSpan * 0.5 + i * charSpacingRad;
    const a = clockwiseText ? centerAngleRad + offset : centerAngleRad - offset;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * radiusPx, cy + Math.sin(a) * radiusPx);
    ctx.rotate(clockwiseText ? a + Math.PI / 2 : a - Math.PI / 2);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Tworzy teksturę przedniej obręczy Matki — pełna skala 360 stopni (10, 20, 30 ... 360) jak na historycznym astrolabium,
 * bez rzymskich oznaczeń godzinowych.
 */
export function createMaterFrontLimbTexture(
  style: AstrolabeVisualStyle,
  maxAnisotropy = 8
): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const pal = getStylePalette(style);
  const cx = size / 2;
  const cy = size / 2;
  const scale = (size * 0.485) / ASTRO_R_OUTER_LIMB;

  ctx.fillStyle = pal.rimBg;
  ctx.fillRect(0, 0, size, size);
  addMetallicGrain(ctx, size, style);

  const rInner = ASTRO_R_INNER_RIM * scale;
  const rTickBandOuter = (ASTRO_R_INNER_RIM + 0.19) * scale;
  const rNumBandOuter = (ASTRO_R_OUTER_LIMB - 0.07) * scale;
  const rOuter = ASTRO_R_OUTER_LIMB * scale;

  // Okręgi podziałowe obręczy (podwójny grawerunek krawędzi jak na dawnym mosiądzu)
  [rInner, rInner + 6, rTickBandOuter, rNumBandOuter, rOuter - 6, rOuter].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = pal.linePrimary;
    ctx.lineWidth = idx === 0 || idx === 5 ? 4.2 : idx === 2 || idx === 3 ? 3.2 : 1.5;
    ctx.stroke();
  });

  // Podziałka stopniowa 0..360° zgodnie z ruchem wskazówek zegara od górnej osi pod Tronem (-90° na płótnie):
  for (let deg = 0; deg < 360; deg++) {
    const ang = ((deg - 90) * Math.PI) / 180;
    const isTen = deg % 10 === 0;
    const isFive = deg % 5 === 0;

    const rStart = rInner + 6;
    const rEnd = isTen
      ? rNumBandOuter
      : isFive
      ? rInner + (rTickBandOuter - rInner) * 0.86
      : rInner + (rTickBandOuter - rInner) * 0.56;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rStart, cy + Math.sin(ang) * rStart);
    ctx.lineTo(cx + Math.cos(ang) * rEnd, cy + Math.sin(ang) * rEnd);
    ctx.strokeStyle = isTen ? pal.linePrimary : pal.lineSecondary;
    ctx.lineWidth = isTen ? 3.4 : isFive ? 2.2 : 1.25;
    ctx.stroke();
  }

  // Liczby 10, 20, 30 ... 360 wpisane w klatki co 10°
  const rNumText = (rTickBandOuter + rNumBandOuter) * 0.5 + 2;
  ctx.fillStyle = pal.textPrimary;
  ctx.font = '700 36px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let val = 10; val <= 360; val += 10) {
    const midDeg = val - 5;
    const midAng = ((midDeg - 90) * Math.PI) / 180;
    ctx.save();
    ctx.translate(cx + Math.cos(midAng) * rNumText, cy + Math.sin(midAng) * rNumText);
    ctx.rotate(midAng + Math.PI / 2);
    ctx.fillText(`${val}`, 0, 0);
    ctx.restore();
  }

  return finalizeCanvasTexture(canvas, maxAnisotropy);
}

/**
 * Tworzy teksturę Dna Gniazda Matki (widoczną po rozsunięciu warstw pod Tarczą Szerokości)
 */
export function createMaterCavityTexture(
  style: AstrolabeVisualStyle,
  maxAnisotropy = 8
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const pal = getStylePalette(style);
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = pal.plateSecondaryBg;
  ctx.fillRect(0, 0, size, size);
  addMetallicGrain(ctx, size, style);

  for (let i = 1; i <= 6; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, i * 70, 0, Math.PI * 2);
    ctx.strokeStyle = pal.lineMuted;
    ctx.lineWidth = i === 6 ? 2.8 : 1.4;
    ctx.stroke();
  }

  for (let i = 0; i < 24; i++) {
    const a = (i * 15 * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
    ctx.lineTo(cx + Math.cos(a) * 420, cy + Math.sin(a) * 420);
    ctx.strokeStyle = i % 6 === 0 ? pal.lineSecondary : pal.lineMuted;
    ctx.lineWidth = i % 6 === 0 ? 2.2 : 1.1;
    ctx.stroke();
  }

  return finalizeCanvasTexture(canvas, maxAnisotropy);
}

/**
 * Pomocnicze wyznaczenie prawdziwej długości ekliptycznej Słońca w roku odniesienia dla skali kalendarza na tyle Matki
 */
function getReferenceSunLonForCalendarDay(monthIdx0: number, day1Based: number): number {
  const utcDate = new Date(Date.UTC(2025, monthIdx0, 1, 12, 0, 0));
  utcDate.setUTCDate(day1Based);
  if (isDe440KernelReady()) {
    const frame = buildSpecTimeAndEarthFrame(utcDate, 0, 0, 0);
    const sunState = reduceBodyAstrometricAtFrame(10, frame, 0, false);
    if (sunState) return sunState.lonDeg;
  }
  return Astronomy.SunPosition(utcDate).elon;
}

/**
 * Tworzy teksturę Tyłu Matki (4 kwadranty wysokości 0–90°, koło Zodiaku 12×30° ze stopniami 10/20/30,
 * astronomicznie skalibrowane koło Kalendarza, łuki godzin nierównych i podwójny Kwadrat Cieniowy).
 */
export function createMaterBackTexture(
  style: AstrolabeVisualStyle,
  maxAnisotropy = 8
): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const pal = getStylePalette(style);
  const cx = size / 2;
  const cy = size / 2;
  const scale = (size * 0.485) / ASTRO_R_OUTER_LIMB;

  ctx.fillStyle = pal.plateBg;
  ctx.fillRect(0, 0, size, size);
  addMetallicGrain(ctx, size, style);

  const rOuter = ASTRO_R_OUTER_LIMB * scale;
  const rAltTickInner = (ASTRO_R_OUTER_LIMB - 0.14) * scale;
  const rAltInner = (ASTRO_R_OUTER_LIMB - 0.36) * scale;

  const rZodiacTickInner = (ASTRO_R_OUTER_LIMB - 0.54) * scale;
  const rZodiacInner = (ASTRO_R_OUTER_LIMB - 0.80) * scale;

  const rCalOuter = (ASTRO_R_OUTER_LIMB - 0.85) * scale;
  const rCalTickOuter = (ASTRO_R_OUTER_LIMB - 1.02) * scale;
  const rCalInner = (ASTRO_R_OUTER_LIMB - 1.28) * scale;

  [
    rOuter,
    rAltTickInner,
    rAltInner,
    rZodiacTickInner,
    rZodiacInner,
    rCalOuter,
    rCalTickOuter,
    rCalInner,
  ].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = pal.linePrimary;
    ctx.lineWidth = idx === 0 || idx === 2 || idx === 4 || idx === 5 || idx === 7 ? 3.4 : 1.8;
    ctx.stroke();
  });

  // 1. Zewnętrzna skala stopni wysokości (4 kwadranty 0° na osi poziomej do 90° na osi pionowej)
  for (let deg = 0; deg < 360; deg++) {
    const ang = (deg * Math.PI) / 180;
    const isTen = deg % 10 === 0;
    const isFive = deg % 5 === 0;
    const r0 = isTen ? rAltInner : isFive ? rAltOuterLerp(rAltTickInner, rOuter, 0.15) : rAltOuterLerp(rAltTickInner, rOuter, 0.45);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    ctx.lineTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
    ctx.strokeStyle = isTen ? pal.linePrimary : pal.lineSecondary;
    ctx.lineWidth = isTen ? 2.8 : isFive ? 1.9 : 1.15;
    ctx.stroke();
  }

  // Liczby wysokości 10..90 w każdym z czterech kwadrantów
  ctx.fillStyle = pal.textPrimary;
  ctx.font = '700 26px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const rAltNum = (rAltInner + rAltTickInner) * 0.5;
  for (let q = 0; q < 4; q++) {
    for (let v = 10; v <= 90; v += 10) {
      const midVal = v - 5;
      let degCanvas = 0;
      if (q === 0) degCanvas = -midVal;
      else if (q === 1) degCanvas = -180 + midVal;
      else if (q === 2) degCanvas = 180 - midVal;
      else degCanvas = midVal;

      const ang = (degCanvas * Math.PI) / 180;
      ctx.save();
      ctx.translate(cx + Math.cos(ang) * rAltNum, cy + Math.sin(ang) * rAltNum);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillText(`${v}`, 0, 0);
      ctx.restore();
    }
  }

  // 2. Koło Zodiaku 360° (0° Barana po prawej, przeciwzegarowo: Rak u góry, Waga po lewej, Koziorożec na dole)
  for (let lon = 0; lon < 360; lon++) {
    const ang = -(lon * Math.PI) / 180;
    const isSign = lon % 30 === 0;
    const isTen = lon % 10 === 0;
    const isFive = lon % 5 === 0;
    const rStart = isSign
      ? rZodiacInner
      : isTen
      ? rZodiacTickInner
      : isFive
      ? rZodiacTickInner + (rAltInner - rZodiacTickInner) * 0.35
      : rZodiacTickInner + (rAltInner - rZodiacTickInner) * 0.62;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rStart, cy + Math.sin(ang) * rStart);
    ctx.lineTo(cx + Math.cos(ang) * rAltInner, cy + Math.sin(ang) * rAltInner);
    ctx.strokeStyle = isSign || isTen ? pal.linePrimary : pal.lineSecondary;
    ctx.lineWidth = isSign ? 3.4 : isTen ? 2.2 : 1.15;
    ctx.stroke();
  }

  for (let s = 0; s < 12; s++) {
    // Liczby 10, 20, 30 w każdym znaku Zodiaku
    ctx.fillStyle = pal.textPrimary;
    ctx.font = '700 20px Georgia, "Times New Roman", serif';
    for (let dec = 10; dec <= 30; dec += 10) {
      const midLon = s * 30 + dec - 5;
      const a = -(midLon * Math.PI) / 180;
      const rDegTxt = (rZodiacTickInner + rAltInner) * 0.52;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * rDegTxt, cy + Math.sin(a) * rDegTxt);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(`${dec}`, 0, 0);
      ctx.restore();
    }

    // Wygrawerowana polska nazwa znaku wzdłuż łuku
    const signMidAng = -((s * 30 + 15) * Math.PI) / 180;
    const rSignTxt = (rZodiacInner + rZodiacTickInner) * 0.5;
    ctx.fillStyle = pal.textPrimary;
    ctx.font = '700 23px Georgia, "Times New Roman", serif';
    drawEngravedArcText(
      ctx,
      POLISH_ZODIAC_ENGRAVED[s],
      cx,
      cy,
      rSignTxt,
      signMidAng,
      0.036,
      true
    );
  }

  // 3. Astronomicznie skalibrowane Koło Kalendarza (każdy dzień leży dokładnie naprzeciw prawdziwego stopnia Słońca!)
  POLISH_MONTHS.forEach((m, mIdx) => {
    const startLon = getReferenceSunLonForCalendarDay(mIdx, 0);
    const endLon = getReferenceSunLonForCalendarDay(mIdx, m.days);
    const startAng = -(startLon * Math.PI) / 180;

    // Linia graniczna miesiąca
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(startAng) * rCalInner, cy + Math.sin(startAng) * rCalInner);
    ctx.lineTo(cx + Math.cos(startAng) * rCalOuter, cy + Math.sin(startAng) * rCalOuter);
    ctx.strokeStyle = pal.linePrimary;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    for (let d = 1; d <= m.days; d++) {
      const dLon = getReferenceSunLonForCalendarDay(mIdx, d);
      const da = -(dLon * Math.PI) / 180;
      const isTen = d === 10 || d === 20 || d === m.days;
      const isFive = d % 5 === 0;
      if (d < m.days) {
        const rTickStart = isTen
          ? rCalTickOuter
          : isFive
          ? rCalTickOuter + (rCalOuter - rCalTickOuter) * 0.25
          : rCalTickOuter + (rCalOuter - rCalTickOuter) * 0.55;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(da) * rTickStart, cy + Math.sin(da) * rTickStart);
        ctx.lineTo(cx + Math.cos(da) * rCalOuter, cy + Math.sin(da) * rCalOuter);
        ctx.strokeStyle = isTen ? pal.linePrimary : pal.lineSecondary;
        ctx.lineWidth = isTen ? 2.1 : 1.1;
        ctx.stroke();
      }

      if (d === 10 || d === 20 || (d === 30 && m.days >= 30)) {
        const prevLon = getReferenceSunLonForCalendarDay(mIdx, d - 5);
        let diff = dLon - prevLon;
        if (diff < 0) diff += 360;
        const labelLon = prevLon + diff * 0.55;
        const la = -(labelLon * Math.PI) / 180;
        const rDayNum = (rCalTickOuter + rCalOuter) * 0.52;
        ctx.save();
        ctx.fillStyle = pal.textPrimary;
        ctx.font = '700 17px Georgia, "Times New Roman", serif';
        ctx.translate(cx + Math.cos(la) * rDayNum, cy + Math.sin(la) * rDayNum);
        ctx.rotate(la + Math.PI / 2);
        ctx.fillText(`${d}`, 0, 0);
        ctx.restore();
      }
    }

    let spanLon = endLon - startLon;
    if (spanLon < 0) spanLon += 360;
    const midLon = normalizeDeg(startLon + spanLon * 0.5);
    const midAng = -(midLon * Math.PI) / 180;
    ctx.fillStyle = pal.textPrimary;
    ctx.font = '700 21px Georgia, "Times New Roman", serif';
    drawEngravedArcText(
      ctx,
      m.name,
      cx,
      cy,
      (rCalInner + rCalTickOuter) * 0.5,
      midAng,
      0.032,
      true
    );
  });

  // 4. Osie środkowe, górny diagram godzin nierównych oraz dolny podwójny Kwadrat Cieniowy (12 działek)
  ctx.beginPath();
  ctx.moveTo(cx - rCalInner, cy);
  ctx.lineTo(cx + rCalInner, cy);
  ctx.moveTo(cx, cy - rCalInner);
  ctx.lineTo(cx, cy + rCalInner);
  ctx.strokeStyle = pal.linePrimary;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Górna półkula: klasyczne koła godzin słonecznych styczne w środku osi (1..6 po obu stronach południka)
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - rCalInner, cy - rCalInner, rCalInner * 2, rCalInner);
  ctx.clip();
  const rNoonCircle = rCalInner * 0.48;
  for (let h = 1; h <= 6; h++) {
    const rH = rNoonCircle / Math.sin((h * 15 * Math.PI) / 180);
    ctx.beginPath();
    ctx.arc(cx, cy - rH, rH, 0, Math.PI * 2);
    ctx.strokeStyle = h === 6 ? pal.linePrimary : pal.lineSecondary;
    ctx.lineWidth = h === 6 ? 2.4 : 1.5;
    ctx.stroke();
  }
  ctx.restore();

  // Dolna półkula: Podwójny Kwadrat Cieniowy (Cień Prosty na dole, Cień Odwrócony po bokach, przekątne 45°)
  const sqHalf = rCalInner * 0.62;
  const sqMid = sqHalf * 0.88;
  const sqInner = sqHalf * 0.76;

  ctx.strokeStyle = pal.linePrimary;
  ctx.lineWidth = 3.0;
  ctx.strokeRect(cx - sqHalf, cy, sqHalf * 2, sqHalf);
  ctx.lineWidth = 1.8;
  ctx.strokeRect(cx - sqMid, cy, sqMid * 2, sqMid);
  ctx.lineWidth = 2.2;
  ctx.strokeRect(cx - sqInner, cy, sqInner * 2, sqInner);

  // Przekątne 45° ze środka osi do narożników kwadratu cieniowego
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - sqHalf, cy + sqHalf);
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + sqHalf, cy + sqHalf);
  ctx.strokeStyle = pal.lineSecondary;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  for (let k = 1; k <= 12; k++) {
    const step = (k / 12) * sqHalf;
    const isFour = k % 4 === 0;
    const tickIn = isFour ? sqInner : sqMid;

    ctx.beginPath();
    // Cień prosty (poziomo u dołu, lewa i prawa strona)
    ctx.moveTo(cx - step, cy + (tickIn / sqHalf) * sqHalf);
    ctx.lineTo(cx - step, cy + sqHalf);
    ctx.moveTo(cx + step, cy + (tickIn / sqHalf) * sqHalf);
    ctx.lineTo(cx + step, cy + sqHalf);

    // Cień odwrócony (pionowo po bokach)
    if (step <= sqHalf) {
      ctx.moveTo(cx - sqHalf, cy + step);
      ctx.lineTo(cx - tickIn, cy + step);
      ctx.moveTo(cx + tickIn, cy + step);
      ctx.lineTo(cx + sqHalf, cy + step);
    }

    ctx.strokeStyle = isFour ? pal.linePrimary : pal.lineSecondary;
    ctx.lineWidth = isFour ? 2.4 : 1.3;
    ctx.stroke();

    if (isFour && k < 12) {
      ctx.fillStyle = pal.textPrimary;
      ctx.font = '700 18px Georgia, "Times New Roman", serif';
      const labelStep = ((k - 2) / 12) * sqHalf;
      ctx.fillText(`${k}`, cx - labelStep, cy + (sqInner + sqMid) * 0.5);
      ctx.fillText(`${k}`, cx + labelStep, cy + (sqInner + sqMid) * 0.5);
    }
  }

  ctx.fillStyle = pal.textPrimary;
  ctx.font = '700 18px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText('CIEŃ PROSTY', cx, cy + sqInner - 16);

  ctx.save();
  ctx.translate(cx - sqInner + 18, cy + sqInner * 0.48);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('CIEŃ ODWR.', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(cx + sqInner - 18, cy + sqInner * 0.48);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('CIEŃ ODWR.', 0, 0);
  ctx.restore();

  return finalizeCanvasTexture(canvas, maxAnisotropy);
}

function rAltOuterLerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Rysuje łamaną z próbek wektorów jednostkowych Sfery Niebieskiej zrzutowanych na płaszczyznę Równika Niebieskiego
 */
function strokeProjectedCurve(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  pointsSphere: Array<[number, number, number]>,
  strokeStyle: string,
  lineWidth: number,
  dashed = false
) {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  if (dashed) {
    ctx.setLineDash([10, 8]);
  }
  ctx.beginPath();
  let penDown = false;
  let prevX = 0;
  let prevY = 0;

  for (let i = 0; i < pointsSphere.length; i++) {
    const [xs, ys, zs] = pointsSphere[i];
    const proj = projectSphereVecToPlate(xs, ys, zs, ASTRO_R_EQ);
    if (!proj) {
      penDown = false;
      continue;
    }
    const px = cx + proj.x * scale;
    const py = cy - proj.y * scale;

    if (!penDown) {
      ctx.moveTo(px, py);
      penDown = true;
    } else {
      const dist = Math.hypot(px - prevX, py - prevY);
      if (dist > 320) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    prevX = px;
    prevY = py;
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Tworzy analogową teksturę Tarczy Szerokości (Klimatu) — czysty grawerunek w mosiądzu bez żadnych czarnych cyfrowych łatek:
 * - Siatka almukantaratów (co 5°) i łuków azymutu (co 10°) nad Horyzontem zbiegająca się w Zenicie
 * - Łuki 12 godzin nierównych (1..12) pod Horyzontem
 * - Delikatnie grawerowane linie 12 Domów Nieba oraz klasyczna punca szerokości geograficznej wprost w metalu
 */
export function createClimatePlateTexture(
  latDeg: number,
  houseMethod: AstrolabeHouseMethod,
  style: AstrolabeVisualStyle,
  options: {
    showHouses: boolean;
    showSeasonalHours: boolean;
    showAzimuths: boolean;
    showTwilight: boolean;
  },
  maxAnisotropy = 8
): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const pal = getStylePalette(style);
  const cx = size / 2;
  const cy = size / 2;
  const rCapPx = size * 0.488;
  const scale = rCapPx / ASTRO_R_CAP;

  const safeLat = Math.max(-88, Math.min(88, latDeg));
  const phi = (safeLat * Math.PI) / 180;

  ctx.fillStyle = pal.plateBg;
  ctx.fillRect(0, 0, size, size);
  addMetallicGrain(ctx, size, style);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rCapPx - 2, 0, Math.PI * 2);
  ctx.clip();

  const zZen: [number, number, number] = [0, Math.cos(phi), Math.sin(phi)];
  const nHor: [number, number, number] = [0, -Math.sin(phi), Math.cos(phi)];
  const eHor: [number, number, number] = [-1, 0, 0];

  // 1. Łuki azymutów co 10° nad horyzontem zbiegające się w Zenicie
  if (options.showAzimuths) {
    for (let azDeg = 0; azDeg < 360; azDeg += 10) {
      const az = (azDeg * Math.PI) / 180;
      const dirX = Math.sin(az) * eHor[0] + Math.cos(az) * nHor[0];
      const dirY = Math.sin(az) * eHor[1] + Math.cos(az) * nHor[1];
      const dirZ = Math.sin(az) * eHor[2] + Math.cos(az) * nHor[2];

      const pts: Array<[number, number, number]> = [];
      const steps = 64;
      for (let s = 0; s <= steps; s++) {
        const alt = ((s / steps) * 89.2 * Math.PI) / 180;
        const sa = Math.sin(alt);
        const ca = Math.cos(alt);
        pts.push([
          sa * zZen[0] + ca * dirX,
          sa * zZen[1] + ca * dirY,
          sa * zZen[2] + ca * dirZ,
        ]);
      }
      const isPrimeVertical = azDeg === 90 || azDeg === 270;
      const isThirty = azDeg % 30 === 0;
      strokeProjectedCurve(
        ctx,
        cx,
        cy,
        scale,
        pts,
        isPrimeVertical ? pal.linePrimary : pal.azimuthColor,
        isPrimeVertical ? 2.6 : isThirty ? 1.8 : 1.15
      );
    }
  }

  // 2. Okręgi wysokości (almukantaraty) co 5° od Horyzontu (0°) do Zenitu (85°) + dyskretna linia zmierzchu (-18°)
  const altitudes = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85];
  if (options.showTwilight) {
    altitudes.unshift(-18);
  }

  altitudes.forEach((altDeg) => {
    const alt = (altDeg * Math.PI) / 180;
    const sa = Math.sin(alt);
    const ca = Math.cos(alt);
    const pts: Array<[number, number, number]> = [];
    const steps = 160;
    for (let s = 0; s <= steps; s++) {
      const psi = (s / steps) * Math.PI * 2;
      const cp = Math.cos(psi);
      const sp = Math.sin(psi);
      pts.push([
        sa * zZen[0] + ca * (cp * eHor[0] + sp * nHor[0]),
        sa * zZen[1] + ca * (cp * eHor[1] + sp * nHor[1]),
        sa * zZen[2] + ca * (cp * eHor[2] + sp * nHor[2]),
      ]);
    }

    const isHorizon = altDeg === 0;
    const isTwilight = altDeg === -18;
    const isTen = altDeg > 0 && altDeg % 10 === 0;
    strokeProjectedCurve(
      ctx,
      cx,
      cy,
      scale,
      pts,
      isHorizon ? pal.horizonColor : isTwilight ? pal.lineMuted : isTen ? pal.linePrimary : pal.lineSecondary,
      isHorizon ? 4.4 : isTwilight ? 1.6 : isTen ? 2.1 : 1.25,
      isTwilight
    );
  });

  // Dyskretny grawerowany punkt Zenitu
  const zenProj = projectSphereVecToPlate(zZen[0], zZen[1], zZen[2], ASTRO_R_EQ);
  if (zenProj) {
    const zx = cx + zenProj.x * scale;
    const zy = cy - zenProj.y * scale;
    ctx.beginPath();
    ctx.arc(zx, zy, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = pal.linePrimary;
    ctx.fill();
  }

  // 3. Łuki 12 Godzin Sezonowych (Nierównych 1..12) pod Horyzontem
  if (options.showSeasonalHours && Math.abs(safeLat) < 66.2) {
    for (let k = 1; k <= 11; k++) {
      if (k === 6) continue;
      const pts: Array<[number, number, number]> = [];
      const decSteps = 48;
      for (let s = 0; s <= decSteps; s++) {
        const decDeg = -OBLIQUITY_DEG + (s / decSteps) * (2 * OBLIQUITY_DEG);
        const dec = (decDeg * Math.PI) / 180;
        const cosHSet = -Math.tan(dec) * Math.tan(phi);
        if (Math.abs(cosHSet) >= 0.999) continue;
        const hSet = Math.acos(cosHSet);
        const ha = hSet + (k / 12) * 2 * (Math.PI - hSet);
        pts.push([Math.cos(dec) * Math.sin(ha), Math.cos(dec) * Math.cos(ha), Math.sin(dec)]);
      }
      strokeProjectedCurve(ctx, cx, cy, scale, pts, pal.seasonalColor, 2.1);
    }

    // Wygrawerowane wprost w mosiądzu numery godzin nierównych 1..12 między Równikiem a Zwrotnikiem Koziorożca
    const sampleDec = (-15 * Math.PI) / 180;
    const cosHSetSample = -Math.tan(sampleDec) * Math.tan(phi);
    if (Math.abs(cosHSetSample) < 0.995) {
      const hSet = Math.acos(cosHSetSample);
      ctx.fillStyle = pal.textPrimary;
      ctx.font = '700 25px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let hNum = 1; hNum <= 12; hNum++) {
        const haMid = hSet + ((hNum - 0.5) / 12) * 2 * (Math.PI - hSet);
        const p = projectSphereVecToPlate(
          Math.cos(sampleDec) * Math.sin(haMid),
          Math.cos(sampleDec) * Math.cos(haMid),
          Math.sin(sampleDec),
          ASTRO_R_EQ
        );
        if (p) {
          ctx.save();
          ctx.translate(cx + p.x * scale, cy - p.y * scale);
          ctx.fillText(`${hNum}`, 0, 0);
          ctx.restore();
        }
      }
    }
  }

  // 4. Linie 12 Domów Nieba
  if (options.showHouses && houseMethod !== 'equal') {
    if (houseMethod === 'regiomontanus' || houseMethod === 'campanus') {
      const refUp: [number, number, number] =
        houseMethod === 'campanus' ? zZen : [0, 1, 0];

      for (let h = 0; h < 12; h++) {
        const gamma = (h * 30 * Math.PI) / 180;
        const cg = Math.cos(gamma);
        const sg = Math.sin(gamma);
        const qVec: [number, number, number] = [
          cg * eHor[0] - sg * refUp[0],
          cg * eHor[1] - sg * refUp[1],
          cg * eHor[2] - sg * refUp[2],
        ];

        const pts: Array<[number, number, number]> = [];
        const steps = 96;
        for (let s = 0; s <= steps; s++) {
          const t = -Math.PI * 0.495 + (s / steps) * Math.PI * 0.99;
          const ct = Math.cos(t);
          const st = Math.sin(t);
          pts.push([
            ct * qVec[0] + st * nHor[0],
            ct * qVec[1] + st * nHor[1],
            ct * qVec[2] + st * nHor[2],
          ]);
        }
        const isAngular = h % 3 === 0;
        if (!isAngular) {
          strokeProjectedCurve(ctx, cx, cy, scale, pts, pal.houseColor, 1.8, true);
        }
      }
    } else if (houseMethod === 'placidus' && Math.abs(safeLat) < 66.0) {
      const placidusSpecs: Array<{ isDay: boolean; frac: number; houseIdx: number }> = [
        { isDay: false, frac: 5 / 6, houseIdx: 1 },
        { isDay: false, frac: 4 / 6, houseIdx: 2 },
        { isDay: false, frac: 2 / 6, houseIdx: 4 },
        { isDay: false, frac: 1 / 6, houseIdx: 5 },
        { isDay: true, frac: 5 / 6, houseIdx: 7 },
        { isDay: true, frac: 4 / 6, houseIdx: 8 },
        { isDay: true, frac: 2 / 6, houseIdx: 10 },
        { isDay: true, frac: 1 / 6, houseIdx: 11 },
      ];

      placidusSpecs.forEach(({ isDay, frac }) => {
        const pts: Array<[number, number, number]> = [];
        const maxDec = Math.min(62, 88.5 - Math.abs(safeLat));
        const steps = 72;
        for (let s = 0; s <= steps; s++) {
          const decDeg = -OBLIQUITY_DEG + (s / steps) * (maxDec + OBLIQUITY_DEG);
          const dec = (decDeg * Math.PI) / 180;
          const cosHSet = -Math.tan(dec) * Math.tan(phi);
          if (Math.abs(cosHSet) >= 0.998) continue;
          const hSet = Math.acos(cosHSet);
          const ha = isDay
            ? -hSet + frac * (2 * hSet)
            : hSet + (1 - frac) * 2 * (Math.PI - hSet);
          pts.push([Math.cos(dec) * Math.sin(ha), Math.cos(dec) * Math.cos(ha), Math.sin(dec)]);
        }
        strokeProjectedCurve(ctx, cx, cy, scale, pts, pal.houseColor, 1.85, true);
      });

      // Dyskretne rzymskie numery domów I..XII wybite w mosiądzu wzdłuż pasa pod Równikiem
      ctx.fillStyle = pal.houseColor;
      ctx.font = '700 20px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let h = 0; h < 12; h++) {
        const haMid = ((-90 - (h * 30 + 15)) * Math.PI) / 180;
        const decSample = (-6.5 * Math.PI) / 180;
        const p = projectSphereVecToPlate(
          Math.cos(decSample) * Math.sin(haMid),
          Math.cos(decSample) * Math.cos(haMid),
          Math.sin(decSample),
          ASTRO_R_EQ
        );
        if (p) {
          ctx.fillText(ROMAN_HOUSES[h], cx + p.x * scale, cy - p.y * scale);
        }
      }
    } else if (houseMethod === 'topocentric') {
      const topoSpecs: ReadonlyArray<readonly [number, number]> = [
        [-30, 1 / 3],
        [-60, 2 / 3],
        [-120, 2 / 3],
        [-150, 1 / 3],
        [30, -1 / 3],
        [60, -2 / 3],
        [120, -2 / 3],
        [150, -1 / 3],
      ];
      const tanPhi = Math.tan(phi);
      topoSpecs.forEach(([haOffDeg, poleFrac]) => {
        const pts: Array<[number, number, number]> = [];
        const tanPole = poleFrac * tanPhi;
        const oaRad = (haOffDeg * Math.PI) / 180;
        const steps = 72;
        const maxDec = Math.min(68, 89.2);
        for (let s = 0; s <= steps; s++) {
          const decDeg = -OBLIQUITY_DEG - 12 + (s / steps) * (maxDec + OBLIQUITY_DEG + 12);
          const dec = (decDeg * Math.PI) / 180;
          const sinAd = Math.tan(dec) * tanPole;
          if (Math.abs(sinAd) >= 0.998) continue;
          const ha = oaRad - Math.asin(sinAd);
          pts.push([Math.cos(dec) * Math.sin(ha), Math.cos(dec) * Math.cos(ha), Math.sin(dec)]);
        }
        if (pts.length >= 2) {
          strokeProjectedCurve(ctx, cx, cy, scale, pts, pal.houseColor, 1.85, true);
        }
      });

      ctx.fillStyle = pal.houseColor;
      ctx.font = '700 20px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let h = 0; h < 12; h++) {
        const haMid = ((-90 - (h * 30 + 15)) * Math.PI) / 180;
        const decSample = (-6.5 * Math.PI) / 180;
        const p = projectSphereVecToPlate(
          Math.cos(decSample) * Math.sin(haMid),
          Math.cos(decSample) * Math.cos(haMid),
          Math.sin(decSample),
          ASTRO_R_EQ
        );
        if (p) {
          ctx.fillText(ROMAN_HOUSES[h], cx + p.x * scale, cy - p.y * scale);
        }
      }
    } else if (houseMethod === 'alcabitius') {
      for (let h = 0; h < 12; h++) {
        if (h % 3 === 0) continue;
        const ha = ((-90 - h * 30) * Math.PI) / 180;
        const angOnPlate = ha - Math.PI / 2;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(angOnPlate) * rCapPx, cy + Math.sin(angOnPlate) * rCapPx);
        ctx.strokeStyle = pal.houseColor;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([10, 8]);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 5. Trzy główne współśrodkowe Kręgi Klimatyczne: Zwrotnik Raka, Równik Niebieski, Zwrotnik Koziorożca
  const rCanPx = ASTRO_R_CAN * scale;
  const rEqPx = ASTRO_R_EQ * scale;

  ctx.beginPath();
  ctx.arc(cx, cy, rCanPx, 0, Math.PI * 2);
  ctx.strokeStyle = pal.tropicColor;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, rEqPx, 0, Math.PI * 2);
  ctx.strokeStyle = pal.equatorColor;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Pionowa linia Południka i pozioma linia Wschód–Zachód
  ctx.beginPath();
  ctx.moveTo(cx, cy - rCapPx);
  ctx.lineTo(cx, cy + rCapPx);
  ctx.moveTo(cx - rCapPx, cy);
  ctx.lineTo(cx + rCapPx, cy);
  ctx.strokeStyle = pal.linePrimary;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Drobne grawerowane liczby wysokości 10..80 wprost na metalu wzdłuż południka
  ctx.fillStyle = pal.textPrimary;
  ctx.font = '700 17px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  [10, 20, 30, 40, 50, 60, 70, 80].forEach((altDeg) => {
    const alt = (altDeg * Math.PI) / 180;
    const s = Math.sin(alt);
    const c = Math.cos(alt);
    const ptNorth: [number, number, number] = [0, s * zZen[1] + c * nHor[1], s * zZen[2] + c * nHor[2]];
    const p = projectSphereVecToPlate(ptNorth[0], ptNorth[1], ptNorth[2], ASTRO_R_EQ);
    if (p && Math.hypot(p.x, p.y) < ASTRO_R_CAP * 0.93) {
      ctx.fillText(`${altDeg}`, cx + 10, cy - p.y * scale - 2);
    }
  });

  // Klasyczna punca szerokości geograficznej płyty wybita bezpośrednio w mosiądzu nad dolnym brzegiem Zwrotnika Raka
  const degWhole = Math.floor(Math.abs(safeLat));
  const minPart = Math.round((Math.abs(safeLat) - degWhole) * 60);
  const stampText = `${degWhole}°${minPart.toString().padStart(2, '0')}' ${safeLat >= 0 ? 'PN' : 'PD'}`;
  ctx.fillStyle = pal.textPrimary;
  ctx.font = '700 22px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText(stampText, cx, cy + rCanPx * 0.68);

  ctx.restore();

  // Obramowanie zewnętrzne Tarczy Szerokości (Zwrotnik Koziorożca)
  ctx.beginPath();
  ctx.arc(cx, cy, rCapPx - 2, 0, Math.PI * 2);
  ctx.strokeStyle = pal.tropicColor;
  ctx.lineWidth = 4.5;
  ctx.stroke();

  return finalizeCanvasTexture(canvas, maxAnisotropy);
}

/**
 * Tworzy teksturę mimośrodowego koła Zodiaku (360°) na Pająku:
 * - Zewnętrzny pas stopniowy: 12 × 30° = 360° (kreski co 1°, 5°, przegrody i liczby 10, 20, 30 w każdym znaku)
 * - Wewnętrzny pas nazw: wygrawerowane szeryfowe nazwy 12 znaków Zodiaku po łuku
 */
export function createReteEclipticTexture(
  style: AstrolabeVisualStyle,
  maxAnisotropy = 8
): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const pal = getStylePalette(style);

  const cx = size / 2;
  const cy = size / 2;
  const bandHalfW = 0.22;
  const rOuterModel = ASTRO_ECL_RADIUS + bandHalfW * 0.35;
  const scale = (size * 0.485) / rOuterModel;

  ctx.fillStyle = pal.plateSecondaryBg;
  ctx.fillRect(0, 0, size, size);
  addMetallicGrain(ctx, size, style);

  const rOuterPx = (ASTRO_ECL_RADIUS + bandHalfW * 0.32) * scale;
  const rInnerPx = (ASTRO_ECL_RADIUS - bandHalfW * 1.48) * scale;
  const bandW = rOuterPx - rInnerPx;
  const rDegTickInnerPx = rOuterPx - bandW * 0.16;
  const rMidDividerPx = rInnerPx + bandW * 0.48;

  [rOuterPx, rDegTickInnerPx, rMidDividerPx, rInnerPx].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = pal.tropicColor;
    ctx.lineWidth = idx === 0 || idx === 3 ? 3.8 : idx === 2 ? 2.6 : 1.5;
    ctx.stroke();
  });

  // Dokładny kąt stereograficzny z geometrycznego środka koła Ekliptyki dla każdego stopnia długości λ
  const getAngleAroundEclCenter = (lonDeg: number): number => {
    const eq = eclipticToEquatorialDeg(lonDeg, 0);
    const pt = projectEquatorialToReteXY(eq.raDeg, eq.decDeg, ASTRO_R_EQ);
    const dx = pt.x - ASTRO_ECL_CENTER_X;
    const dy = pt.y;
    return Math.atan2(-dy, dx);
  };

  // Podziałka 360° (co 1°, 5°, przegrody co 10° w pasie stopniowym i pełne granice znaków co 30°)
  for (let lon = 0; lon < 360; lon++) {
    const ang = getAngleAroundEclCenter(lon);
    const isSignCusp = lon % 30 === 0;
    const isTen = lon % 10 === 0;
    const isFive = lon % 5 === 0;

    const rStart = isSignCusp
      ? rInnerPx
      : isTen
      ? rMidDividerPx
      : isFive
      ? rDegTickInnerPx - bandW * 0.05
      : rDegTickInnerPx;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rStart, cy + Math.sin(ang) * rStart);
    ctx.lineTo(cx + Math.cos(ang) * rOuterPx, cy + Math.sin(ang) * rOuterPx);
    ctx.strokeStyle = isSignCusp || isTen ? pal.tropicColor : pal.lineSecondary;
    ctx.lineWidth = isSignCusp ? 4.2 : isTen ? 2.5 : isFive ? 1.8 : 1.15;
    ctx.stroke();
  }

  // Liczby 10, 20, 30 w każdym znaku oraz łukowe wygrawerowane nazwy 12 znaków Zodiaku
  for (let s = 0; s < 12; s++) {
    ctx.fillStyle = pal.textPrimary;
    ctx.font = '700 20px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let dec = 10; dec <= 30; dec += 10) {
      const aStart = getAngleAroundEclCenter(s * 30 + dec - 10);
      const aEnd = getAngleAroundEclCenter(s * 30 + dec);
      let diff = aEnd - aStart;
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      const aMid = aStart + diff * 0.5;
      const rNum = (rMidDividerPx + rDegTickInnerPx) * 0.5;

      ctx.save();
      ctx.translate(cx + Math.cos(aMid) * rNum, cy + Math.sin(aMid) * rNum);
      ctx.rotate(aMid + Math.PI / 2);
      ctx.fillText(`${dec}`, 0, 0);
      ctx.restore();
    }

    // Rozpiętość kątowa danego znaku na kole Ekliptyki
    const signA0 = getAngleAroundEclCenter(s * 30 + 2);
    const signA1 = getAngleAroundEclCenter(s * 30 + 28);
    let signSpan = signA1 - signA0;
    if (signSpan > Math.PI) signSpan -= Math.PI * 2;
    if (signSpan < -Math.PI) signSpan += Math.PI * 2;
    const signMid = signA0 + signSpan * 0.5;
    const label = POLISH_ZODIAC_ENGRAVED[s];
    const absSpan = Math.abs(signSpan);
    const charStep = Math.min(0.036, (absSpan * 0.78) / Math.max(1, label.length));
    const fontPx = Math.max(17, Math.min(26, Math.round(absSpan * 52)));

    ctx.fillStyle = pal.textPrimary;
    ctx.font = `700 ${fontPx}px Georgia, "Times New Roman", serif`;
    drawEngravedArcText(
      ctx,
      label,
      cx,
      cy,
      (rInnerPx + rMidDividerPx) * 0.5,
      signMid,
      charStep,
      signSpan >= 0
    );
  }

  return finalizeCanvasTexture(canvas, maxAnisotropy);
}

/**
 * Tworzy teksturę grawerowanej powierzchni mosiężnej dwuramiennego wskaźnika (przedniej Reguły lub tylnej Alidady)
 */
export function createPointerBladeTexture(
  kind: 'front-rule' | 'back-alidade',
  style: AstrolabeVisualStyle,
  maxAnisotropy = 8
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const pal = getStylePalette(style);
  const cx = size / 2;
  const cy = size / 2;
  const scale = (size * 0.485) / ASTRO_R_OUTER_LIMB;

  ctx.fillStyle = pal.rimBg;
  ctx.fillRect(0, 0, size, size);
  addMetallicGrain(ctx, size, style);

  // Grawerowany okrąg wokół piasty centralnej
  ctx.beginPath();
  ctx.arc(cx, cy, 0.23 * scale, 0, Math.PI * 2);
  ctx.strokeStyle = pal.linePrimary;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  if (kind === 'front-rule') {
    for (let dec = -20; dec <= 70; dec += 5) {
      const rPx = stereographicRadiusFromDec(dec, ASTRO_R_EQ) * scale;
      if (rPx < 0.30 * scale || rPx > (ASTRO_R_CAP + 0.02) * scale) continue;
      const isTen = dec % 10 === 0;
      const isEq = dec === 0;
      const tickLen = isEq ? 18 : isTen ? 14 : 8;

      const pyMain = cy - rPx;
      ctx.beginPath();
      ctx.moveTo(cx, pyMain);
      ctx.lineTo(cx + tickLen, pyMain);
      ctx.strokeStyle = pal.linePrimary;
      ctx.lineWidth = isEq ? 2.6 : isTen ? 1.8 : 1.1;
      ctx.stroke();

      const pyOpp = cy + rPx;
      ctx.beginPath();
      ctx.moveTo(cx, pyOpp);
      ctx.lineTo(cx - tickLen * 0.85, pyOpp);
      ctx.strokeStyle = pal.lineSecondary;
      ctx.lineWidth = isEq ? 2.2 : 1.1;
      ctx.stroke();
    }

    const markY = cy - (ASTRO_R_CAP * 0.82) * scale;
    ctx.fillStyle = pal.textPrimary;
    ctx.font = '700 18px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('☉', cx + 15, markY);
  } else {
    for (let i = 1; i <= 18; i++) {
      const rPx = (0.32 + i * 0.16) * scale;
      if (rPx > (ASTRO_R_OUTER_LIMB - 0.38) * scale) break;
      const isMajor = i % 3 === 0;
      const tickLen = isMajor ? 13 : 7;

      ctx.beginPath();
      ctx.moveTo(cx - rPx, cy);
      ctx.lineTo(cx - rPx, cy - tickLen);
      ctx.strokeStyle = pal.linePrimary;
      ctx.lineWidth = isMajor ? 1.8 : 1.1;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + rPx, cy);
      ctx.lineTo(cx + rPx, cy + tickLen);
      ctx.strokeStyle = pal.lineSecondary;
      ctx.lineWidth = isMajor ? 1.6 : 1.0;
      ctx.stroke();
    }
  }

  return finalizeCanvasTexture(canvas, maxAnisotropy);
}
