import * as Astronomy from 'astronomy-engine';
import {
  ZodiacSign,
  PlanetDef,
  CelestialPosition,
  AspectDef,
  ActiveAspect,
  HouseCusp,
  NumerologyData,
  ChartPattern,
  AstrologyCalculationResult,
  HouseSystem,
} from '../typy/astrologia';
import {
  CHIRON_ELEMENTS_J2000,
  CERES_ELEMENTS_J2000,
  OsculatingRow,
} from './elementyMalychCial';
import {
  isDe440KernelReady,
  isSmallBodiesKernelReady,
} from '../astronomia/jadroDe440';
import {
  buildSpecTimeAndEarthFrame,
  computeSpecLunarOrbitalPoints,
  computeSpecSixHouseSystems,
  computeSpecSixLocalAxes,
  reduceBodyAstrometricAtFrame,
  wrap180,
} from '../astronomia/silnikEfemeryd';
import {
  decToGoldenDiskRadius,
  goldenDiskRadiusToDec,
  diskRadiusToGoldenDiameter,
} from './teksturaDyskuZiemi';

export { decToGoldenDiskRadius, goldenDiskRadiusToDec, diskRadiusToGoldenDiameter };

export const ZODIAC_SIGNS: ZodiacSign[] = [
  { id: 'aries', name: 'Baran', short: 'Bar', symbol: '♈', element: 'fire', modality: 'cardinal', ruler: 'Mars', color: '#ef4444', elementColor: '#ef4444' },
  { id: 'taurus', name: 'Byk', short: 'Byk', symbol: '♉', element: 'earth', modality: 'fixed', ruler: 'Wenus', color: '#10b981', elementColor: '#10b981' },
  { id: 'gemini', name: 'Bliźnięta', short: 'Bliź', symbol: '♊', element: 'air', modality: 'mutable', ruler: 'Merkury', color: '#38bdf8', elementColor: '#38bdf8' },
  { id: 'cancer', name: 'Rak', short: 'Rak', symbol: '♋', element: 'water', modality: 'cardinal', ruler: 'Księżyc', color: '#6366f1', elementColor: '#6366f1' },
  { id: 'leo', name: 'Lew', short: 'Lew', symbol: '♌', element: 'fire', modality: 'fixed', ruler: 'Słońce', color: '#f59e0b', elementColor: '#ef4444' },
  { id: 'virgo', name: 'Panna', short: 'Pan', symbol: '♍', element: 'earth', modality: 'mutable', ruler: 'Merkury', color: '#059669', elementColor: '#10b981' },
  { id: 'libra', name: 'Waga', short: 'Wag', symbol: '♎', element: 'air', modality: 'cardinal', ruler: 'Wenus', color: '#0ea5e9', elementColor: '#38bdf8' },
  { id: 'scorpio', name: 'Skorpion', short: 'Skorp', symbol: '♏', element: 'water', modality: 'fixed', ruler: 'Pluton/Mars', color: '#8b5cf6', elementColor: '#6366f1' },
  { id: 'sagittarius', name: 'Strzelec', short: 'Strzel', symbol: '♐', element: 'fire', modality: 'mutable', ruler: 'Jowisz', color: '#f97316', elementColor: '#ef4444' },
  { id: 'capricorn', name: 'Koziorożec', short: 'Koz', symbol: '♑', element: 'earth', modality: 'cardinal', ruler: 'Saturn', color: '#15803d', elementColor: '#10b981' },
  { id: 'aquarius', name: 'Wodnik', short: 'Wod', symbol: '♒', element: 'air', modality: 'fixed', ruler: 'Uran/Saturn', color: '#06b6d4', elementColor: '#38bdf8' },
  { id: 'pisces', name: 'Ryby', short: 'Ryb', symbol: '♓', element: 'water', modality: 'mutable', ruler: 'Neptun/Jowisz', color: '#7c3aed', elementColor: '#6366f1' },
];

export const PLANET_DEFS: PlanetDef[] = [
  { id: 'Sun', name: 'Słońce', symbol: '☉', color: '#facc15', category: 'luminary', defaultOffset: 0 },
  { id: 'Moon', name: 'Księżyc', symbol: '☽', color: '#2dd4bf', category: 'luminary', defaultOffset: 0 },
  { id: 'Mercury', name: 'Merkury', symbol: '☿', color: '#e2e8f0', category: 'personal', defaultOffset: 0 },
  { id: 'Venus', name: 'Wenus', symbol: '♀', color: '#4ade80', category: 'personal', defaultOffset: 0 },
  { id: 'Mars', name: 'Mars', symbol: '♂', color: '#f87171', category: 'personal', defaultOffset: 0 },
  { id: 'Jupiter', name: 'Jowisz', symbol: '♃', color: '#fb923c', category: 'social', defaultOffset: 0 },
  { id: 'Saturn', name: 'Saturn', symbol: '♄', color: '#a3e635', category: 'social', defaultOffset: 0 },
  { id: 'Uranus', name: 'Uran', symbol: '♅', color: '#38bdf8', category: 'transpersonal', defaultOffset: 0 },
  { id: 'Neptune', name: 'Neptun', symbol: '♆', color: '#818cf8', category: 'transpersonal', defaultOffset: 0 },
  { id: 'Pluto', name: 'Pluton', symbol: '♇', color: '#c084fc', category: 'transpersonal', defaultOffset: 0 },
  { id: 'Ceres', name: 'Ceres', symbol: '⚳', color: '#f59e0b', category: 'point', defaultOffset: 0 },
  { id: 'Chiron', name: 'Chiron', symbol: '⚷', color: '#34d399', category: 'point', defaultOffset: 0 },
  { id: 'Lilith', name: 'Lilith', symbol: '⚸', color: '#f43f5e', category: 'point', defaultOffset: 0 },
  { id: 'TrueLilith', name: 'True Lilith', symbol: '⚸ᵀ', color: '#d946ef', category: 'point', defaultOffset: 0 },
  { id: 'Selena', name: 'Selena', symbol: '⯝', color: '#38bdf8', category: 'point', defaultOffset: 0 },
  { id: 'Priapus', name: 'Priapus', symbol: '⯟', color: '#f8fafc', category: 'point', defaultOffset: 0 },
  { id: 'Node', name: 'Węzeł Północny', symbol: '☊', color: '#fde047', category: 'point', defaultOffset: 0 },
  { id: 'SouthNode', name: 'Węzeł Południowy', symbol: '☋', color: '#fde047', category: 'point', defaultOffset: 0 },
  { id: 'Fortuna', name: 'Punkt Szczęścia', symbol: '⊗', color: '#5eead4', category: 'point', defaultOffset: 0 },
  { id: 'Spirit', name: 'Punkt Ducha', symbol: '⦶', color: '#e879f9', category: 'point', defaultOffset: 0 },
  { id: 'Vertex', name: 'Vertex', symbol: '☩', color: '#fb7185', category: 'point', defaultOffset: 0 },
  { id: 'Asc', name: 'Ascendent', symbol: 'AC', color: '#38bdf8', category: 'axis', defaultOffset: 0 },
  { id: 'MC', name: 'Medium Coeli', symbol: 'MC', color: '#facc15', category: 'axis', defaultOffset: 0 },
];

/**
 * Standardowe klasyczne orby astrologiczne:
 * - Koniunkcja (0°)
 * - Opozycja (180°)
 * - Trygon (120°)
 * - Kwadratura (90°)
 * - Sekstyl (60°)
 * - Kwinkunks (150°)
 * - Mniejsze aspekty (30°, 45°, 135°)
 */
export const ASPECTS: AspectDef[] = [
  { name: 'Koniunkcja', angle: 0, orb: 8.0, color: '#facc15', symbol: '☌', type: 'major', nature: 'neutral' },
  { name: 'Opozycja', angle: 180, orb: 8.0, color: '#ef4444', symbol: '☍', type: 'major', nature: 'dynamic' },
  { name: 'Trygon', angle: 120, orb: 8.0, color: '#4ade80', symbol: '△', type: 'major', nature: 'harmonic' },
  { name: 'Kwadratura', angle: 90, orb: 7.5, color: '#f87171', symbol: '□', type: 'major', nature: 'dynamic' },
  { name: 'Sekstyl', angle: 60, orb: 6.5, color: '#34d399', symbol: '⚹', type: 'major', nature: 'harmonic' },
  { name: 'Kwinkunks', angle: 150, orb: 5.5, color: '#a855f7', symbol: '⚻', type: 'minor', nature: 'dynamic' },
  { name: 'Półsekstyl', angle: 30, orb: 2.0, color: '#38bdf8', symbol: '⚺', type: 'minor', nature: 'neutral' },
  { name: 'Półkwadratura', angle: 45, orb: 2.0, color: '#f97316', symbol: '∠', type: 'minor', nature: 'dynamic' },
  { name: 'Półtorakwadratura', angle: 135, orb: 2.0, color: '#f97316', symbol: '⚼', type: 'minor', nature: 'dynamic' },
];

// Przeliczanie czasu urzędowego dla Polski / Europy Środkowej (CET/CEST)
export function getUTCFromPolandLocal(y: number, m: number, d: number, h: number, min: number): Date {
  let marchLastSunday = 31;
  let dMarch = new Date(Date.UTC(y, 2, marchLastSunday));
  while (dMarch.getUTCDay() !== 0) {
    marchLastSunday--;
    dMarch = new Date(Date.UTC(y, 2, marchLastSunday));
  }
  let octLastSunday = 31;
  let dOct = new Date(Date.UTC(y, 9, octLastSunday));
  while (dOct.getUTCDay() !== 0) {
    octLastSunday--;
    dOct = new Date(Date.UTC(y, 9, octLastSunday));
  }
  const dstStart = Date.UTC(y, 2, marchLastSunday, 1, 0, 0);
  const dstEnd = Date.UTC(y, 9, octLastSunday, 1, 0, 0);
  let guessUTC = Date.UTC(y, m - 1, d, h - 1, min, 0);
  if (guessUTC >= dstStart && guessUTC < dstEnd) {
    guessUTC = Date.UTC(y, m - 1, d, h - 2, min, 0);
  }
  return new Date(guessUTC);
}

export function getPolandLocalDate(dateObj: Date): Date {
  const y = dateObj.getUTCFullYear();
  let marchLastSunday = 31;
  let dMarch = new Date(Date.UTC(y, 2, marchLastSunday));
  while (dMarch.getUTCDay() !== 0) {
    marchLastSunday--;
    dMarch = new Date(Date.UTC(y, 2, marchLastSunday));
  }
  let octLastSunday = 31;
  let dOct = new Date(Date.UTC(y, 9, octLastSunday));
  while (dOct.getUTCDay() !== 0) {
    octLastSunday--;
    dOct = new Date(Date.UTC(y, 9, octLastSunday));
  }
  const dstStart = Date.UTC(y, 2, marchLastSunday, 1, 0, 0);
  const dstEnd = Date.UTC(y, 9, octLastSunday, 1, 0, 0);
  const isDST = dateObj.getTime() >= dstStart && dateObj.getTime() < dstEnd;
  return new Date(dateObj.getTime() + (isDST ? 2 : 1) * 3600000);
}

export function adjustDateTimeSegment(
  dateObj: Date,
  segment: 'day' | 'month' | 'year' | 'hour' | 'minute',
  delta: number
): Date {
  const pl = getPolandLocalDate(dateObj);
  let y = pl.getUTCFullYear();
  let m = pl.getUTCMonth();
  let d = pl.getUTCDate();
  let h = pl.getUTCHours();
  let min = pl.getUTCMinutes();
  let dt: Date;
  if (segment === 'minute') {
    dt = new Date(Date.UTC(y, m, d, h, min + delta));
  } else if (segment === 'hour') {
    dt = new Date(Date.UTC(y, m, d, h + delta, min));
  } else if (segment === 'day') {
    dt = new Date(Date.UTC(y, m, d + delta, h, min));
  } else if (segment === 'month') {
    dt = new Date(Date.UTC(y, m + delta, d, h, min));
  } else if (segment === 'year') {
    dt = new Date(Date.UTC(y + delta, m, d, h, min));
  } else {
    dt = dateObj;
  }
  return getUTCFromPolandLocal(
    dt.getUTCFullYear(),
    dt.getUTCMonth() + 1,
    dt.getUTCDate(),
    dt.getUTCHours(),
    dt.getUTCMinutes()
  );
}

// Obliczenia numerologiczne
function getDigitSum(n: number | string): number {
  if (n === undefined || n === null || n === '') return 0;
  return n
    .toString()
    .split('')
    .reduce((acc, char) => acc + (parseInt(char, 10) || 0), 0);
}

export function reduceNumerology(n: number): number {
  let sum = n;
  while (sum > 9 && sum !== 11 && sum !== 22 && sum !== 33) {
    sum = getDigitSum(sum);
  }
  return sum;
}

export function calculateNumerology(dateStr: string, timeStr: string): NumerologyData {
  const cleanDate = dateStr.replace(/\D/g, '');
  const cleanTime = timeStr.replace(/\D/g, '');
  const dateSum = getDigitSum(cleanDate);
  const dateReduced = reduceNumerology(dateSum);
  const timeSum = getDigitSum(cleanTime);
  const timeReduced = reduceNumerology(timeSum);
  const portalSum = dateSum + timeSum;
  const portalReduced = reduceNumerology(portalSum);
  const archetypes: Record<number, { name: string; desc: string }> = {
    1: { name: 'Pionier / Początek', desc: 'Indywidualizm, inicjatywa, odwaga, nowe impulsy i przywództwo.' },
    2: { name: 'Dyplomata / Rezonans', desc: 'Partnerstwo, intuicja, empatia, harmonia, wrażliwość na niuanse.' },
    3: { name: 'Twórca / Ekspresja', desc: 'Kreatywność, komunikacja, radość, magnetyzm słowa i optymizm.' },
    4: { name: 'Budowniczy / Struktura', desc: 'Stabilność, dyscyplina, fundamenty, realizm i wytrwałość.' },
    5: { name: 'Poszukiwacz / Transformacja', desc: 'Wolność, dynamika, adaptacja, przygoda i magnetyzm zmian.' },
    6: { name: 'Opiekun / Harmonia', desc: 'Miłość, rodzina, estetyka, odpowiedzialność i uzdrawianie.' },
    7: { name: 'Mędrzec / Mistycyzm', desc: 'Wgląd duchowy, analiza, poszukiwanie prawdy i głębia intelektu.' },
    8: { name: 'Władca / Obfitość', desc: 'Moc manifestacji, autorytet, karma materialna, sukces i wola.' },
    9: { name: 'Humanista / Dopełnienie', desc: 'Uniwersalizm, zamknięcie cykli, bezinteresowność i mądrość kosmiczna.' },
    11: { name: 'Mistrz Wizjoner (11)', desc: 'Iluminacja duchowa, kanał intuicyjny, przewodnictwo i inspiracja.' },
    22: { name: 'Mistrz Architekt (22)', desc: 'Ucieleśnianie wielkich wizji, budowanie systemów na pokolenia.' },
    33: { name: 'Mistrz Nauczyciel Serca (33)', desc: 'Bezwarunkowe współczucie, podnoszenie wibracji i służba światu.' },
  };
  const arch = archetypes[portalReduced] || { name: 'Wibracja Kosmiczna', desc: 'Unikalny rezonans energetyczny.' };
  return {
    dateSum,
    dateReduced,
    timeSum,
    timeReduced,
    portalSum,
    portalReduced,
    dateKey: `${cleanDate}-${cleanTime}`,
    archetype: arch.name,
    description: arch.desc,
  };
}

export function formatDegrees(lon: number, isRetro = false) {
  const norm = ((lon % 360) + 360) % 360;
  let tSec = Math.round(norm * 3600);
  if (tSec >= 360 * 3600) tSec -= 360 * 3600;
  const deg = Math.floor(tSec / 3600);
  const min = Math.floor((tSec % 3600) / 60);
  const sec = tSec % 60;
  let signIdx = Math.floor(deg / 30) % 12;
  if (signIdx < 0) signIdx += 12;
  const sign = ZODIAC_SIGNS[signIdx];
  const degInSign = deg % 30;
  const text = `${degInSign.toString().padStart(2, '0')}° ${sign.short} ${min.toString().padStart(2, '0')}' ${sec.toString().padStart(2, '0')}"${isRetro ? ' ℞' : ''}`;
  return {
    signIndex: signIdx,
    sign,
    degInSign,
    minInSign: min,
    secInSign: sec,
    formattedText: text,
  };
}

const BODY_TO_NAIF_ID: Partial<Record<Astronomy.Body, number>> = {
  [Astronomy.Body.Sun]: 10,
  [Astronomy.Body.Moon]: 301,
  [Astronomy.Body.Mercury]: 199,
  [Astronomy.Body.Venus]: 299,
  [Astronomy.Body.Mars]: 499,
  [Astronomy.Body.Jupiter]: 5,
  [Astronomy.Body.Saturn]: 6,
  [Astronomy.Body.Uranus]: 7,
  [Astronomy.Body.Neptune]: 8,
  [Astronomy.Body.Pluto]: 999,
};

function getEclipticCoords(id: Astronomy.Body, dateObj: Date, lat: number, lon: number): {
  lon: number;
  lat: number;
  ra: number;
  dec: number;
  geoLon: number;
  geoLat: number;
  distanceAU?: number;
  altDeg?: number;
  azDeg?: number;
  illumFraction?: number;
  waxing?: boolean;
} {
  const safeLat = Math.max(-89.99, Math.min(89.99, Number.isFinite(lat) ? lat : 0));
  const safeLon = Math.max(-180, Math.min(180, Number.isFinite(lon) ? lon : 0));
  const safeDate = new Date(dateObj.getTime());

  const naifId = BODY_TO_NAIF_ID[id];
  if (naifId !== undefined && isDe440KernelReady()) {
    const frame = buildSpecTimeAndEarthFrame(safeDate, safeLat, safeLon, 0);
    const red = reduceBodyAstrometricAtFrame(naifId, frame, safeLat, false);
    if (red) {
      const geoLon = wrap180(red.raDeg - frame.gastDeg);
      const geoLat = red.decDeg;
      if (id === Astronomy.Body.Moon) {
        const sunRed = reduceBodyAstrometricAtFrame(10, frame, safeLat, false);
        const sunLonNow = sunRed ? sunRed.lonDeg : Astronomy.SunPosition(new Astronomy.AstroTime(safeDate)).elon;
        const phaseLon = (((red.lonDeg - sunLonNow) % 360) + 360) % 360;
        let illumFraction: number;
        if (sunRed) {
          const sx =
            sunRed.uEqDate[0] * sunRed.distGeomKm - red.uEqDate[0] * red.distGeomKm;
          const sy =
            sunRed.uEqDate[1] * sunRed.distGeomKm - red.uEqDate[1] * red.distGeomKm;
          const sz =
            sunRed.uEqDate[2] * sunRed.distGeomKm - red.uEqDate[2] * red.distGeomKm;
          const sLen = Math.hypot(sx, sy, sz) || 1;
          const cosPsi = Math.max(
            -1,
            Math.min(
              1,
              -(sx * red.uEqDate[0] + sy * red.uEqDate[1] + sz * red.uEqDate[2]) / sLen
            )
          );
          illumFraction = 0.5 * (1 + cosPsi);
        } else {
          illumFraction = Astronomy.Illumination(id, new Astronomy.AstroTime(safeDate)).phase_fraction;
        }
        const redTopo = reduceBodyAstrometricAtFrame(301, frame, safeLat, true) ?? red;
        return {
          lon: red.lonDeg,
          lat: red.latDeg,
          ra: red.raDeg,
          dec: red.decDeg,
          geoLon,
          geoLat,
          distanceAU: red.distGeomAu,
          altDeg: redTopo.altitudeDeg,
          azDeg: redTopo.azimuthDeg,
          illumFraction,
          waxing: phaseLon < 180,
        };
      }
      const redTopo = reduceBodyAstrometricAtFrame(naifId, frame, safeLat, true) ?? red;
      if (id === Astronomy.Body.Sun) {
        return {
          lon: red.lonDeg,
          lat: red.latDeg,
          ra: red.raDeg,
          dec: red.decDeg,
          geoLon,
          geoLat,
          distanceAU: red.distGeomAu,
          altDeg: redTopo.altitudeDeg,
          azDeg: redTopo.azimuthDeg,
          illumFraction: 1,
          waxing: true,
        };
      }
      return {
        lon: red.lonDeg,
        lat: red.latDeg,
        ra: red.raDeg,
        dec: red.decDeg,
        geoLon,
        geoLat,
        distanceAU: red.distGeomAu,
        altDeg: redTopo.altitudeDeg,
        azDeg: redTopo.azimuthDeg,
      };
    }
  }

  const time = new Astronomy.AstroTime(safeDate);
  const obs = new Astronomy.Observer(safeLat, safeLon, 0);

  // Geocentryczne długości ekliptyczne daty dla Słońca i Księżyca + topocentryczna wysokość tarczy nad horyzontem
  if (id === Astronomy.Body.Moon) {
    const moonEcl = Astronomy.EclipticGeoMoon(time);
    const eqGeo = eclipticToEquatorialAndGeo(moonEcl.lon, moonEcl.lat, safeDate);
    const eqTopo = Astronomy.Equator(id, time, obs, true, true);
    const hor = Astronomy.Horizon(time, obs, eqTopo.ra, eqTopo.dec, 'normal');
    const sunLonNow = Astronomy.SunPosition(time).elon;
    const phaseLon = (((moonEcl.lon - sunLonNow) % 360) + 360) % 360;
    const illum = Astronomy.Illumination(id, time);
    return {
      lon: ((moonEcl.lon % 360) + 360) % 360,
      lat: moonEcl.lat,
      ra: eqGeo.ra,
      dec: eqGeo.dec,
      geoLon: eqGeo.geoLon,
      geoLat: eqGeo.geoLat,
      distanceAU: moonEcl.dist,
      altDeg: hor.altitude,
      azDeg: hor.azimuth,
      illumFraction: illum.phase_fraction,
      waxing: phaseLon < 180,
    };
  }

  if (id === Astronomy.Body.Sun) {
    const sunEcl = Astronomy.SunPosition(time);
    const eq = Astronomy.Equator(id, time, obs, true, true);
    const hor = Astronomy.Horizon(time, obs, eq.ra, eq.dec, 'normal');
    const eqGeo = eclipticToEquatorialAndGeo(sunEcl.elon, sunEcl.elat, safeDate);
    return {
      lon: ((sunEcl.elon % 360) + 360) % 360,
      lat: sunEcl.elat,
      ra: eqGeo.ra,
      dec: eqGeo.dec,
      geoLon: eqGeo.geoLon,
      geoLat: eqGeo.geoLat,
      distanceAU: eq.dist,
      altDeg: hor.altitude,
      azDeg: hor.azimuth,
      illumFraction: 1,
      waxing: true,
    };
  }

  const eq = Astronomy.Equator(id, time, obs, true, true);
  const hor = Astronomy.Horizon(time, obs, eq.ra, eq.dec, 'normal');
  const raDeg = (eq.ra * 15 + 360) % 360;
  const decDeg = eq.dec;
  const d = (dateObj.getTime() - 946728000000) / 86400000;
  const gmst = (((280.46061837 + 360.98564736629 * d) % 360) + 360) % 360;
  let geoLon = ((raDeg - gmst) % 360 + 360) % 360;
  if (geoLon > 180) geoLon -= 360;
  const geoLat = decDeg;
  const { eclLon, eclLat } = equatorialRaDecToEcliptic(eq.ra, eq.dec, dateObj);
  return {
    lon: eclLon,
    lat: eclLat,
    ra: raDeg,
    dec: decDeg,
    geoLon,
    geoLat,
    distanceAU: eq.dist,
    altDeg: hor.altitude,
    azDeg: hor.azimuth,
  };
}

/**
 * Bezosobliwościowy stożkowy układ topocentryczny Policha–Page'a / Marra / Estadelli
 * działający w sposób ciągły na całej Ziemi φ ∈ [-90°, +90°] i dla pełnych 360° RAMC.
 */
export function buildTopocentricConicalCusps(
  ramcDeg: number,
  latDeg: number,
  eclRad: number,
  ascDegExact: number,
  mcDegExact: number
): number[] {
  const norm = (d: number): number => ((d % 360) + 360) % 360;
  const safeLat = Math.max(-89.99, Math.min(89.99, Number.isFinite(latDeg) ? latDeg : 0));
  const latR = (safeLat * Math.PI) / 180;
  const tanLat = Math.tan(latR);
  const lstR = (ramcDeg * Math.PI) / 180;
  const sinL = Math.sin(lstR);
  const cosL = Math.cos(lstR);
  const cosE = Math.cos(eclRad);
  const sinE = Math.sin(eclRad);

  const asc = norm(ascDegExact);
  const dsc = norm(asc + 180);
  const mc = norm(mcDegExact);
  const ic = norm(mc + 180);

  function npDotSin(oaRad: number, cE: number, lamRad: number): number {
    return Math.sin(oaRad) * cE * Math.sin(lamRad);
  }

  const evalPolichIntermediate = (tanPoleBase: number): [number, number, number, number] => {
    const specs: ReadonlyArray<readonly [number, number]> = [
      [30, 1 / 3],  // Dom XI
      [60, 2 / 3],  // Dom XII
      [120, 2 / 3], // Dom II
      [150, 1 / 3], // Dom III
    ];
    const res: number[] = [];
    for (let i = 0; i < specs.length; i++) {
      const oa = (norm(ramcDeg + specs[i][0]) * Math.PI) / 180;
      const tp = specs[i][1] * tanPoleBase;
      let lam = Math.atan2(Math.sin(oa), cosE * Math.cos(oa) - sinE * tp);
      const uDot = Math.cos(oa) * Math.cos(lam) + npDotSin(oa, cosE, lam);
      if (uDot < 0 || (Math.abs(uDot) <= 1e-12 && Math.sin(oa) < 0)) {
        lam += Math.PI;
      }
      res.push(norm((lam * 180) / Math.PI));
    }
    return [res[0], res[1], res[2], res[3]];
  };

  const [c11, c12, c2, c3] = evalPolichIntermediate(tanLat);
  const cand = [
    asc,
    c2,
    c3,
    ic,
    norm(c11 + 180),
    norm(c12 + 180),
    dsc,
    norm(c2 + 180),
    norm(c3 + 180),
    mc,
    c11,
    c12,
  ];

  const discPolar = cosE + tanLat * sinE * sinL;
  let validPure = discPolar > 1e-4;
  let sumSpans = 0;
  for (let i = 0; i < 12 && validPure; i++) {
    const sp = norm(cand[(i + 1) % 12] - cand[i]);
    sumSpans += sp;
    if (sp <= 0.05 || sp >= 179.95) validPure = false;
  }
  if (validPure && Math.abs(sumSpans - 360) < 1e-3) {
    return cand;
  }

  // Gładkie przedłużenie stożkowe C¹ dla wysokich szerokości i okna inwersji podbiegunowej
  const tanCrit = (tanLat >= 0 ? 1 : -1) * ((0.92 * cosE) / sinE);
  const ascCritRaw = Math.atan2(cosL, -sinL * cosE - tanCrit * sinE);
  const edCrit = -sinL * Math.cos(ascCritRaw) + cosL * cosE * Math.sin(ascCritRaw);
  const ascCrit = norm(((ascCritRaw + (edCrit < 0 ? Math.PI : 0)) * 180) / Math.PI);
  const [c11c, c12c, c2c, c3c] = evalPolichIntermediate(tanCrit);

  const q4c = norm(ascCrit - mc);
  const q1c = norm(ic - ascCrit);
  let w11 = q4c > 1e-3 ? Math.max(0.04, Math.min(0.92, norm(c11c - mc) / q4c)) : 1 / 3;
  let w12 = q4c > 1e-3 ? Math.max(w11 + 0.04, Math.min(0.96, norm(c12c - mc) / q4c)) : 2 / 3;
  let w2 = q1c > 1e-3 ? Math.max(0.04, Math.min(0.92, norm(c2c - ascCrit) / q1c)) : 1 / 3;
  let w3 = q1c > 1e-3 ? Math.max(w2 + 0.04, Math.min(0.96, norm(c3c - ascCrit) / q1c)) : 2 / 3;

  if (discPolar <= 0) {
    w11 = 1 / 3;
    w12 = 2 / 3;
    w2 = 1 / 3;
    w3 = 2 / 3;
  } else {
    const ex = Math.max(0, Math.min(1, (Math.abs(safeLat) - 62.5) / 8.0));
    const b = ex * ex * (3 - 2 * ex);
    w11 = (1 - b) * w11 + b * (1 / 3);
    w12 = (1 - b) * w12 + b * (2 / 3);
    w2 = (1 - b) * w2 + b * (1 / 3);
    w3 = (1 - b) * w3 + b * (2 / 3);
  }

  const lowerMer = norm(ic - asc) <= 180 ? ic : mc;
  const upperMer = norm(lowerMer + 180);
  const q4Act = norm(asc - upperMer);
  const q1Act = norm(lowerMer - asc);
  const c11f = norm(upperMer + w11 * q4Act);
  const c12f = norm(upperMer + w12 * q4Act);
  const c2f = norm(asc + w2 * q1Act);
  const c3f = norm(asc + w3 * q1Act);

  return [
    asc,
    c2f,
    c3f,
    lowerMer,
    norm(c11f + 180),
    norm(c12f + 180),
    dsc,
    norm(c2f + 180),
    norm(c3f + 180),
    upperMer,
    c11f,
    c12f,
  ];
}

function equatorialRaDecToEcliptic(
  raHours: number,
  decDeg: number,
  dateObj: Date
): { eclLon: number; eclLat: number } {
  const raRad = raHours * 15 * (Math.PI / 180);
  const decRad = decDeg * (Math.PI / 180);
  const d = (dateObj.getTime() - 946728000000) / 86400000;
  const eclObliq = (23.43929111 - 0.0000003563 * d) * (Math.PI / 180);
  const x = Math.cos(decRad) * Math.cos(raRad);
  const y =
    Math.sin(decRad) * Math.sin(eclObliq) + Math.cos(decRad) * Math.cos(eclObliq) * Math.sin(raRad);
  const z =
    Math.sin(decRad) * Math.cos(eclObliq) - Math.cos(decRad) * Math.sin(eclObliq) * Math.sin(raRad);
  return {
    eclLon: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
    eclLat: (Math.asin(Math.max(-1, Math.min(1, z))) * 180) / Math.PI,
  };
}

export function getTopocentricEclipticLon(
  body: Astronomy.Body,
  dateObj: Date,
  lat: number,
  lon: number
): number {
  const safeLat = Math.max(-89.99, Math.min(89.99, Number.isFinite(lat) ? lat : 0));
  const safeLon = Math.max(-180, Math.min(180, Number.isFinite(lon) ? lon : 0));
  const naifId = BODY_TO_NAIF_ID[body];
  if (naifId !== undefined && isDe440KernelReady()) {
    const frame = buildSpecTimeAndEarthFrame(dateObj, safeLat, safeLon, 0);
    const redTopo = reduceBodyAstrometricAtFrame(naifId, frame, safeLat, true);
    if (redTopo) {
      return redTopo.lonDeg;
    }
  }
  const time = new Astronomy.AstroTime(dateObj);
  const obs = new Astronomy.Observer(safeLat, safeLon, 0);
  const eq = Astronomy.Equator(body, time, obs, true, true);
  return equatorialRaDecToEcliptic(eq.ra, eq.dec, dateObj).eclLon;
}

function eclipticToEquatorialAndGeo(
  eclLon: number,
  eclLat: number,
  dateObj: Date
): { ra: number; dec: number; geoLon: number; geoLat: number } {
  const d = (dateObj.getTime() - 946728000000) / 86400000;
  const eclObliq = (23.43929111 - 0.0000003563 * d) * (Math.PI / 180);
  const gmst = (((280.46061837 + 360.98564736629 * d) % 360) + 360) % 360;
  const lam = (eclLon * Math.PI) / 180;
  const bet = (eclLat * Math.PI) / 180;
  const x = Math.cos(bet) * Math.cos(lam);
  const y = Math.cos(bet) * Math.sin(lam) * Math.cos(eclObliq) - Math.sin(bet) * Math.sin(eclObliq);
  const z = Math.cos(bet) * Math.sin(lam) * Math.sin(eclObliq) + Math.sin(bet) * Math.cos(eclObliq);
  const raRad = Math.atan2(y, x);
  const raDeg = (raRad * (180 / Math.PI) + 360) % 360;
  const decRad = Math.asin(Math.max(-1, Math.min(1, z)));
  const decDeg = decRad * (180 / Math.PI);
  let geoLon = ((raDeg - gmst) % 360 + 360) % 360;
  if (geoLon > 180) geoLon -= 360;
  return {
    ra: raDeg,
    dec: decDeg,
    geoLon,
    geoLat: decDeg,
  };
}

function propagateOsculatingRow(row: OsculatingRow, dTargetTT: number): [number, number, number] {
  const [d0, a, e, incDeg, nodeDeg, periDeg, ma0, n] = row;
  const M = ((((ma0 + n * (dTargetTT - d0)) % 360) + 360) % 360) * (Math.PI / 180);
  let E = M;
  for (let i = 0; i < 15; i++) {
    E = E - (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  const v = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
  const r = a * (1 - e * Math.cos(E));
  const inc = (incDeg * Math.PI) / 180;
  const node = (nodeDeg * Math.PI) / 180;
  const u = (periDeg * Math.PI) / 180 + v;
  return [
    r * (Math.cos(node) * Math.cos(u) - Math.sin(node) * Math.sin(u) * Math.cos(inc)),
    r * (Math.sin(node) * Math.cos(u) + Math.cos(node) * Math.sin(u) * Math.cos(inc)),
    r * (Math.sin(u) * Math.sin(inc)),
  ];
}

function calculateMinorBodyCoordsFromTable(
  table: OsculatingRow[],
  dateObj: Date
): {
  lon: number;
  lat: number;
  distanceAU: number;
} {
  const time = new Astronomy.AstroTime(dateObj);
  const dTarget = time.tt;

  let idx = 0;
  while (idx < table.length - 2 && table[idx + 1][0] < dTarget) {
    idx++;
  }
  const r0 = table[idx];
  const r1 = table[idx + 1];
  const span = r1[0] - r0[0];
  const w = span > 0 ? Math.max(0, Math.min(1, (dTarget - r0[0]) / span)) : 0;

  const earthEq = Astronomy.HelioVector(Astronomy.Body.Earth, time);
  const eps0 = (23.43929111 * Math.PI) / 180;
  const ex = earthEq.x;
  const ey = earthEq.y * Math.cos(eps0) + earthEq.z * Math.sin(eps0);
  const ez = -earthEq.y * Math.sin(eps0) + earthEq.z * Math.cos(eps0);

  const p0a = propagateOsculatingRow(r0, dTarget);
  const p1a = propagateOsculatingRow(r1, dTarget);
  const hxA = p0a[0] * (1 - w) + p1a[0] * w;
  const hyA = p0a[1] * (1 - w) + p1a[1] * w;
  const hzA = p0a[2] * (1 - w) + p1a[2] * w;
  const distApprox = Math.sqrt((hxA - ex) ** 2 + (hyA - ey) ** 2 + (hzA - ez) ** 2);

  // Poprawka na czas biegu światła
  const dRet = dTarget - distApprox * 0.0057755183;
  const p0 = propagateOsculatingRow(r0, dRet);
  const p1 = propagateOsculatingRow(r1, dRet);
  const hx = p0[0] * (1 - w) + p1[0] * w;
  const hy = p0[1] * (1 - w) + p1[1] * w;
  const hz = p0[2] * (1 - w) + p1[2] * w;

  const gx = hx - ex;
  const gy = hy - ey;
  const gz = hz - ez;
  const distAU = Math.sqrt(gx * gx + gy * gy + gz * gz);

  // Precesja od epoki J2000 do równonocy daty + nutacja i aberracja roczna
  const T = dTarget / 36525;
  const precDeg = (5028.796195 * T + 1.1054348 * T * T) / 3600;
  const meanNodeRad = (((125.04452 - 1934.136261 * T) % 360) * Math.PI) / 180;
  const nutDeg = (-17.2 * Math.sin(meanNodeRad)) / 3600;
  const rawLon = ((Math.atan2(gy, gx) * 180) / Math.PI + precDeg + nutDeg + 360) % 360;
  const sunLon = Astronomy.SunPosition(time).elon;
  const aberrDeg = (-20.49552 * Math.cos(((sunLon - rawLon) * Math.PI) / 180)) / 3600;

  const lonResult = ((rawLon + aberrDeg) % 360 + 360) % 360;
  const latResult =
    (Math.asin(Math.max(-1, Math.min(1, gz / Math.max(1e-9, distAU)))) * 180) / Math.PI;

  return {
    lon: lonResult,
    lat: latResult,
    distanceAU: distAU,
  };
}

function calculateChironCoords(dateObj: Date): {
  lon: number;
  lat: number;
  distanceAU: number;
} {
  if (isDe440KernelReady() && isSmallBodiesKernelReady()) {
    const frame = buildSpecTimeAndEarthFrame(dateObj, 0, 0, 0);
    const red = reduceBodyAstrometricAtFrame(20002060, frame, 0, false);
    if (red) {
      return { lon: red.lonDeg, lat: red.latDeg, distanceAU: red.distGeomAu };
    }
  }
  return calculateMinorBodyCoordsFromTable(CHIRON_ELEMENTS_J2000, dateObj);
}

function calculateCeresCoords(dateObj: Date): {
  lon: number;
  lat: number;
  distanceAU: number;
} {
  if (isDe440KernelReady() && isSmallBodiesKernelReady()) {
    const frame = buildSpecTimeAndEarthFrame(dateObj, 0, 0, 0);
    const red = reduceBodyAstrometricAtFrame(2000001, frame, 0, false);
    if (red) {
      return { lon: red.lonDeg, lat: red.latDeg, distanceAU: red.distGeomAu };
    }
  }
  return calculateMinorBodyCoordsFromTable(CERES_ELEMENTS_J2000, dateObj);
}

export function getHouseForLongitude(lon: number, cusps: HouseCusp[]): number {
  if (!cusps || cusps.length !== 12) return 1;
  const normLon = ((lon % 360) + 360) % 360;
  for (let i = 0; i < 12; i++) {
    const currentCusp = cusps[i].lon;
    const nextCusp = cusps[(i + 1) % 12].lon;
    if (currentCusp < nextCusp) {
      if (normLon >= currentCusp && normLon < nextCusp) {
        return i + 1;
      }
    } else {
      if (normLon >= currentCusp || normLon < nextCusp) {
        return i + 1;
      }
    }
  }
  return 1;
}

function solvePlacidusCuspForK(
  ramcDeg: number,
  hOffsetDeg: number,
  f: number,
  kVal: number,
  cosEcl: number
): number {
  const h0Rad = ((((ramcDeg + hOffsetDeg) % 360) + 360) % 360) * (Math.PI / 180);
  let lo = -0.5 * Math.PI;
  let hi = 0.5 * Math.PI;
  let u = 0.0;
  for (let iter = 0; iter < 32; iter++) {
    const ra = h0Rad + u;
    const arg = Math.max(-1.0, Math.min(1.0, kVal * Math.sin(ra)));
    const F = u - f * Math.asin(arg);
    if (Math.abs(F) < 1e-12) break;
    if (F < 0) {
      lo = u;
    } else {
      hi = u;
    }
    const denom = Math.sqrt(Math.max(1e-16, 1.0 - arg * arg));
    const dF = 1.0 - (denom > 1e-7 ? (f * kVal * Math.cos(ra)) / denom : 0.0);
    if (dF > 0.1) {
      const uNext = u - F / dF;
      u = uNext > lo && uNext < hi ? uNext : 0.5 * (lo + hi);
    } else {
      u = 0.5 * (lo + hi);
    }
  }
  const raFinal = h0Rad + u;
  const lonRad = Math.atan2(Math.sin(raFinal), Math.cos(raFinal) * cosEcl);
  return ((lonRad * 180) / Math.PI + 360) % 360;
}

export function calculateMeanNorthNodeLon(dateObj: Date): number {
  return computeSpecLunarOrbitalPoints(dateObj).meanNorthNodeLonDeg;
}

function calculateTrueNodeLon(dateObj: Date): number {
  return computeSpecLunarOrbitalPoints(dateObj).trueNorthNodeLonDeg;
}

function calculateMeanLilithPosition(dateObj: Date): { lon: number; lat: number } {
  const lp = computeSpecLunarOrbitalPoints(dateObj);
  return { lon: lp.meanLilithLonDeg, lat: lp.meanLilithLatDeg };
}

function calculateTrueLilithPosition(dateObj: Date): { lon: number; lat: number } {
  const lp = computeSpecLunarOrbitalPoints(dateObj);
  return { lon: lp.trueLilithGeoLonDeg, lat: lp.trueLilithGeoLatDeg };
}

function calculateEphemerisSeleneLon(dateObj: Date): number {
  // Siedmioletni symboliczny punkt Priapus (seorbel.txt #17, JDATE równonoc bieżącej daty — bez podwójnej nutacji!)
  return computeSpecLunarOrbitalPoints(dateObj).priapusLonDeg;
}

function calculateAngles(dateObj: Date, lat: number, lon: number): {
  asc: number;
  mc: number;
  vertex: number;
  ascRad: number;
  mcRad: number;
  vertexRad: number;
  ecl: number;
  lstDeg: number;
} {
  const safeLat = Math.max(-89.99, Math.min(89.99, Number.isFinite(lat) ? lat : 0));
  const safeLon = Math.max(-180, Math.min(180, Number.isFinite(lon) ? lon : 0));
  const frame = buildSpecTimeAndEarthFrame(dateObj, safeLat, safeLon, 0);
  const axes = computeSpecSixLocalAxes(frame.ramcDeg, safeLat, frame.epsTrueRad);
  const asc = axes.ascLonDeg;
  const mc = axes.mcLonDeg;
  const vertex = axes.vertexLonDeg;
  return {
    asc,
    mc,
    vertex,
    ascRad: (asc * Math.PI) / 180,
    mcRad: (mc * Math.PI) / 180,
    vertexRad: (vertex * Math.PI) / 180,
    ecl: frame.epsTrueRad,
    lstDeg: frame.ramcDeg,
  };
}

export type CalculationResult = AstrologyCalculationResult;

export function calculateAstrologyData(
  currentDate: Date,
  rawLat: number,
  rawLon: number,
  offsets: Record<string, number> = {},
  dateStr = '',
  timeStr = '',
  houseSystem: HouseSystem = 'placidus',
  orbMultiplier: number = 1.0,
  retroOverrides?: Record<string, boolean>
): AstrologyCalculationResult {
  const lat = Math.max(-90, Math.min(90, Number.isFinite(rawLat) ? rawLat : 0));
  const lon = Math.max(-180, Math.min(180, Number.isFinite(rawLon) ? rawLon : 0));
  const d = (currentDate.getTime() - 946728000000) / 86400000;
  const julianDate = 2451545.0 + d;

  // Dynamiczny krok czasowy (+/- 30 min) do stabilnego obliczania prędkości kątowej wzdłuż ekliptyki
  const datePast = new Date(currentDate.getTime() - 1800000);
  const dateFuture = new Date(currentDate.getTime() + 1800000);
  const dtDays = 1 / 24; // 1 godzina w dobach

  const rawPositions: {
    id: string;
    lon: number;
    lat: number;
    isRetro: boolean;
    ra?: number;
    dec?: number;
    geoLon?: number;
    geoLat?: number;
    distanceAU?: number;
    speedDegPerDay?: number;
    altDeg?: number;
    azDeg?: number;
    illumFraction?: number;
    waxing?: boolean;
  }[] = [];

  // 1. Węzły Księżycowe (Dynamiczna regresja węzłów wzdłuż ekliptyki, zazwyczaj wsteczna ~ -0.053°/dzień)
  const nodeLon = calculateTrueNodeLon(currentDate);
  const nodeLonPast = calculateTrueNodeLon(datePast);
  const nodeLonFuture = calculateTrueNodeLon(dateFuture);
  let nodeDLon = nodeLonFuture - nodeLonPast;
  if (nodeDLon > 180) nodeDLon -= 360;
  if (nodeDLon < -180) nodeDLon += 360;
  const nodeSpeed = nodeDLon / dtDays;
  const nodeRetroCalculated = nodeSpeed < 0;
  const nodeRetro = retroOverrides?.['Node'] !== undefined ? retroOverrides['Node'] : nodeRetroCalculated;

  const southNodeLon = (nodeLon + 180) % 360;
  const sNodeSpeed = nodeSpeed;
  const sNodeRetro = retroOverrides?.['SouthNode'] !== undefined ? retroOverrides['SouthNode'] : nodeRetro;

  const nodeGeo = eclipticToEquatorialAndGeo(nodeLon, 0, currentDate);
  const southNodeGeo = eclipticToEquatorialAndGeo(southNodeLon, 0, currentDate);
  rawPositions.push({
    id: 'Node',
    lon: nodeLon,
    lat: 0,
    isRetro: nodeRetro,
    speedDegPerDay: nodeSpeed,
    ...nodeGeo,
  });
  rawPositions.push({
    id: 'SouthNode',
    lon: southNodeLon,
    lat: 0,
    isRetro: sNodeRetro,
    speedDegPerDay: sNodeSpeed,
    ...southNodeGeo,
  });

  // 2. Lilith (Średni Czarny Księżyc – rzut sferyczny średniego apogeum wg Simona i współautorów 1994 na ekliptykę daty)
  const lilithNow = calculateMeanLilithPosition(currentDate);
  const lilithPast = calculateMeanLilithPosition(datePast);
  const lilithFuture = calculateMeanLilithPosition(dateFuture);
  const lilithLon = lilithNow.lon;
  let lilithDLon = lilithFuture.lon - lilithPast.lon;
  if (lilithDLon > 180) lilithDLon -= 360;
  if (lilithDLon < -180) lilithDLon += 360;
  const lilithSpeed = lilithDLon / dtDays;
  const lilithRetro = retroOverrides?.['Lilith'] !== undefined ? retroOverrides['Lilith'] : false;
  const lilithGeo = eclipticToEquatorialAndGeo(lilithLon, lilithNow.lat, currentDate);
  rawPositions.push({
    id: 'Lilith',
    lon: lilithLon,
    lat: lilithNow.lat,
    isRetro: lilithRetro,
    speedDegPerDay: lilithSpeed,
    ...lilithGeo,
  });

  // 2a. True Lilith (Prawdziwy / Oscylujący Czarny Księżyc — chwilowe apogeum z geometrycznego wektora stanu Księżyca w ICRS)
  const trueLilithNow = calculateTrueLilithPosition(currentDate);
  const trueLilithPast = calculateTrueLilithPosition(datePast);
  const trueLilithFuture = calculateTrueLilithPosition(dateFuture);
  let trueLilithDLon = trueLilithFuture.lon - trueLilithPast.lon;
  if (trueLilithDLon > 180) trueLilithDLon -= 360;
  if (trueLilithDLon < -180) trueLilithDLon += 360;
  const trueLilithSpeed = trueLilithDLon / dtDays;
  const trueLilithRetro =
    retroOverrides?.['TrueLilith'] !== undefined
      ? retroOverrides['TrueLilith']
      : trueLilithSpeed < 0;
  const trueLilithGeo = eclipticToEquatorialAndGeo(
    trueLilithNow.lon,
    trueLilithNow.lat,
    currentDate
  );
  rawPositions.push({
    id: 'TrueLilith',
    lon: trueLilithNow.lon,
    lat: trueLilithNow.lat,
    isRetro: trueLilithRetro,
    speedDegPerDay: trueLilithSpeed,
    ...trueLilithGeo,
  });

  // 2b. Selena (Średnie perygeum w opozycji 180° do Średniej Lilith)
  const selenaLon = ((lilithLon + 180) % 360 + 360) % 360;
  const selenaLat = -lilithNow.lat;
  const selenaRetro = retroOverrides?.['Selena'] !== undefined ? retroOverrides['Selena'] : false;
  const selenaGeo = eclipticToEquatorialAndGeo(selenaLon, selenaLat, currentDate);
  rawPositions.push({
    id: 'Selena',
    lon: selenaLon,
    lat: selenaLat,
    isRetro: selenaRetro,
    speedDegPerDay: lilithSpeed,
    ...selenaGeo,
  });

  // 2c. Priapus (obiekt 7-letni z tablic efemeryd astrologicznych — obieg jednostajny SE_WHITE_MOON #56)
  const priapusLon = calculateEphemerisSeleneLon(currentDate);
  const priapusSpeed = 5143.5418158 / 36525;
  const priapusRetro = retroOverrides?.['Priapus'] !== undefined ? retroOverrides['Priapus'] : false;
  const priapusGeo = eclipticToEquatorialAndGeo(priapusLon, 0, currentDate);
  rawPositions.push({
    id: 'Priapus',
    lon: priapusLon,
    lat: 0,
    isRetro: priapusRetro,
    speedDegPerDay: priapusSpeed,
    ...priapusGeo,
  });

  // 3. Ceres (1 Ceres - elementy oskulacyjne JPL DE441)
  const ceresNow = calculateCeresCoords(currentDate);
  const ceresPast = calculateCeresCoords(datePast);
  const ceresFuture = calculateCeresCoords(dateFuture);
  let ceresDLon = ceresFuture.lon - ceresPast.lon;
  if (ceresDLon > 180) ceresDLon -= 360;
  if (ceresDLon < -180) ceresDLon += 360;
  const ceresSpeed = ceresDLon / dtDays;
  const ceresRetroCalculated = ceresSpeed < 0;
  const ceresRetro = retroOverrides?.['Ceres'] !== undefined ? retroOverrides['Ceres'] : ceresRetroCalculated;
  const ceresGeo = eclipticToEquatorialAndGeo(ceresNow.lon, ceresNow.lat, currentDate);
  rawPositions.push({
    id: 'Ceres',
    lon: ceresNow.lon,
    lat: ceresNow.lat,
    isRetro: ceresRetro,
    speedDegPerDay: ceresSpeed,
    distanceAU: ceresNow.distanceAU,
    ...ceresGeo,
  });

  // 3b. Chiron (2060 Chiron - elementy oskulacyjne JPL DE441 z perturbacjami planet olbrzymów)
  const chironNow = calculateChironCoords(currentDate);
  const chironPast = calculateChironCoords(datePast);
  const chironFuture = calculateChironCoords(dateFuture);
  let cDLon = chironFuture.lon - chironPast.lon;
  if (cDLon > 180) cDLon -= 360;
  if (cDLon < -180) cDLon += 360;
  const chironSpeed = cDLon / dtDays;
  const chironRetroCalculated = chironSpeed < 0;
  const chironRetro = retroOverrides?.['Chiron'] !== undefined ? retroOverrides['Chiron'] : chironRetroCalculated;
  const chironGeo = eclipticToEquatorialAndGeo(chironNow.lon, chironNow.lat, currentDate);
  rawPositions.push({
    id: 'Chiron',
    lon: chironNow.lon,
    lat: chironNow.lat,
    isRetro: chironRetro,
    speedDegPerDay: chironSpeed,
    distanceAU: chironNow.distanceAU,
    ...chironGeo,
  });

  // 4. Główne ciała niebieskie (Słońce, Księżyc, Planety)
  const mainBodies: { id: string; body: Astronomy.Body }[] = [
    { id: 'Sun', body: Astronomy.Body.Sun },
    { id: 'Moon', body: Astronomy.Body.Moon },
    { id: 'Mercury', body: Astronomy.Body.Mercury },
    { id: 'Venus', body: Astronomy.Body.Venus },
    { id: 'Mars', body: Astronomy.Body.Mars },
    { id: 'Jupiter', body: Astronomy.Body.Jupiter },
    { id: 'Saturn', body: Astronomy.Body.Saturn },
    { id: 'Uranus', body: Astronomy.Body.Uranus },
    { id: 'Neptune', body: Astronomy.Body.Neptune },
    { id: 'Pluto', body: Astronomy.Body.Pluto },
  ];

  mainBodies.forEach(({ id, body }) => {
    const posCurrent = getEclipticCoords(body, currentDate, lat, lon);
    const posPast = getEclipticCoords(body, datePast, lat, lon);
    const posFuture = getEclipticCoords(body, dateFuture, lat, lon);
    let dLon = posFuture.lon - posPast.lon;
    if (dLon > 180) dLon -= 360;
    if (dLon < -180) dLon += 360;
    const speedDegPerDay = dLon / dtDays;

    // Słońce i Księżyc geocentrycznie zawsze poruszają się ruchem prostym (isRetro = false)
    let isRetro = false;
    if (id === 'Sun' || id === 'Moon') {
      isRetro = false;
    } else {
      isRetro = speedDegPerDay < 0;
    }

    if (retroOverrides && retroOverrides[id] !== undefined) {
      isRetro = retroOverrides[id];
    }

    const finalSpeed = isRetro ? -Math.abs(speedDegPerDay) : Math.abs(speedDegPerDay);

    rawPositions.push({
      id,
      lon: posCurrent.lon,
      lat: posCurrent.lat,
      isRetro,
      ra: posCurrent.ra,
      dec: posCurrent.dec,
      geoLon: posCurrent.geoLon,
      geoLat: posCurrent.geoLat,
      distanceAU: posCurrent.distanceAU,
      speedDegPerDay: finalSpeed,
      altDeg: posCurrent.altDeg,
      azDeg: posCurrent.azDeg,
      illumFraction: posCurrent.illumFraction,
      waxing: posCurrent.waxing,
    });
  });

  // Osie kątowe i punkty topocentryczne: ASC, MC, Vertex (ścisłe chwilowe pochodne analityczne bez wygładzania!)
  const anglesNow = calculateAngles(currentDate, lat, lon);

  const safeLatForDeriv = Math.max(-89.99, Math.min(89.99, lat));
  const phiD = (safeLatForDeriv * Math.PI) / 180;
  const lstRD = (anglesNow.lstDeg * Math.PI) / 180;
  const sinLD = Math.sin(lstRD);
  const cosLD = Math.cos(lstRD);
  const sinED = Math.sin(anglesNow.ecl);
  const cosED = Math.cos(anglesNow.ecl);
  const tanPhiD = Math.tan(phiD);
  const siderealRateDegPerDay = 360.98564736629;

  // Dokładna chwilowa prędkość kątowa d(ASC)/dt — odwraca znak w ułamku sekundy przewrotu podbiegunowego!
  const ascDenom = cosLD * cosLD + (sinLD * cosED + tanPhiD * sinED) ** 2;
  const ascSpeed =
    siderealRateDegPerDay * ((cosED + sinLD * tanPhiD * sinED) / Math.max(1e-12, ascDenom));
  const ascRetro =
    retroOverrides?.['Asc'] !== undefined ? retroOverrides['Asc'] : ascSpeed < 0;

  // Dokładna chwilowa prędkość kątowa d(MC)/dt > 0 na całej Ziemi
  const mcDenom = sinLD * sinLD + cosLD * cosLD * cosED * cosED;
  const mcSpeed = siderealRateDegPerDay * (cosED / Math.max(1e-12, mcDenom));
  let mcRetro = retroOverrides?.['MC'] !== undefined ? retroOverrides['MC'] : false;

  // Dokładna chwilowa prędkość kątowa d(VX)/dt (0 na równiku, libracja w pasie międzyzwrotnikowym)
  const sinPD = Math.sin(phiD);
  const cosPD = Math.cos(phiD);
  const vxXD = sinPD * sinLD * cosED - cosPD * sinED;
  const vxYD = -sinPD * cosLD;
  const vxDenom = vxXD * vxXD + vxYD * vxYD;
  const vxSpeed =
    vxDenom < 1e-12
      ? 0
      : siderealRateDegPerDay *
        ((sinPD * (sinPD * cosED - cosPD * sinLD * sinED)) / vxDenom);
  let vxRetro =
    retroOverrides?.['Vertex'] !== undefined ? retroOverrides['Vertex'] : vxSpeed < -1e-7;

  const asc = anglesNow.asc;
  const mc = anglesNow.mc;
  const vertex = anglesNow.vertex;
  const ecl = anglesNow.ecl;
  const lstDeg = anglesNow.lstDeg;
  const latRad = (lat * Math.PI) / 180;

  const vertexGeo = eclipticToEquatorialAndGeo(vertex, 0, currentDate);
  rawPositions.push({ id: 'Asc', lon: asc, lat: 0, isRetro: ascRetro, speedDegPerDay: ascSpeed, ra: (anglesNow.ascRad * 180 / Math.PI + 360) % 360, dec: 0 });
  rawPositions.push({ id: 'MC', lon: mc, lat: 0, isRetro: mcRetro, speedDegPerDay: mcSpeed, ra: (anglesNow.mcRad * 180 / Math.PI + 360) % 360, dec: 0 });
  rawPositions.push({ id: 'Vertex', lon: vertex, lat: 0, isRetro: vxRetro, speedDegPerDay: vxSpeed, ...vertexGeo });

  // Punkt Szczęścia (Pars Fortunae) i Punkt Ducha (Pars Spiritus) — ciągła gałąź fazowa z dokładną pochodną chwilową
  const sunEntry = rawPositions.find((p) => p.id === 'Sun');
  const moonEntry = rawPositions.find((p) => p.id === 'Moon');
  const sunPos = sunEntry?.lon || 0;
  const moonPos = moonEntry?.lon || 0;
  const sunVel = sunEntry?.speedDegPerDay ?? 0.9856;
  const moonVel = moonEntry?.speedDegPerDay ?? 13.1764;
  const fortuna = ((asc + moonPos - sunPos) % 360 + 360) % 360;
  const fortunaSpeed = ascSpeed + moonVel - sunVel;
  let fortunaRetro = retroOverrides?.['Fortuna'] !== undefined ? retroOverrides['Fortuna'] : false;
  const finalFortunaSpeed = fortunaRetro ? -Math.abs(fortunaSpeed) : Math.abs(fortunaSpeed);

  const fortunaGeo = eclipticToEquatorialAndGeo(fortuna, 0, currentDate);
  rawPositions.push({ id: 'Fortuna', lon: fortuna, lat: 0, isRetro: fortunaRetro, speedDegPerDay: finalFortunaSpeed, ...fortunaGeo });

  const spirit = ((asc + sunPos - moonPos) % 360 + 360) % 360;
  const spiritSpeed = ascSpeed + sunVel - moonVel;
  const spiritRetro = retroOverrides?.['Spirit'] !== undefined ? retroOverrides['Spirit'] : false;
  const finalSpiritSpeed = spiritRetro ? -Math.abs(spiritSpeed) : Math.abs(spiritSpeed);

  const spiritGeo = eclipticToEquatorialAndGeo(spirit, 0, currentDate);
  rawPositions.push({ id: 'Spirit', lon: spirit, lat: 0, isRetro: spiritRetro, speedDegPerDay: finalSpiritSpeed, ...spiritGeo });

  // 12 Wierzchołków Domów: Placidus, Topocentryczny, Regiomontanus, Campanus, Porfiriusz lub Równe
  let rawCuspLons: number[];
  const normalize = (deg: number): number => ((deg % 360.0) + 360.0) % 360.0;

  const buildPorphyryCusps = (): number[] => {
    const icRaw = normalize(mc + 180.0);
    const dsc = normalize(asc + 180.0);
    const distToIc = normalize(icRaw - asc);
    const lowerMeridian = distToIc <= 180.0 ? icRaw : mc;
    const upperMeridian = normalize(lowerMeridian + 180.0);

    const q1 = normalize(lowerMeridian - asc);
    const q4 = normalize(asc - upperMeridian);
    const step1 = q1 / 3.0;
    const step4 = q4 / 3.0;

    const c1 = normalize(asc);
    const c2 = normalize(asc + step1);
    const c3 = normalize(asc + 2.0 * step1);
    const c4 = lowerMeridian;
    const c10 = upperMeridian;
    const c11 = normalize(upperMeridian + step4);
    const c12 = normalize(upperMeridian + 2.0 * step4);
    const c5 = normalize(c11 + 180.0);
    const c6 = normalize(c12 + 180.0);
    const c7 = dsc;
    const c8 = normalize(c2 + 180.0);
    const c9 = normalize(c3 + 180.0);

    return [c1, c2, c3, c4, c5, c6, c7, c8, c9, c10, c11, c12];
  };

  const buildNorthSouthHingeCusps = (mode: 'regiomontanus' | 'campanus'): number[] | null => {
    const lstR = (lstDeg * Math.PI) / 180.0;
    const cosL = Math.cos(lstR);
    const sinL = Math.sin(lstR);
    const cosP = Math.cos(latRad);
    const sinP = Math.sin(latRad);
    if (Math.abs(cosP) < 1e-4) {
      return null;
    }
    const cosE = Math.cos(ecl);
    const sinE = Math.sin(ecl);

    const ex = -sinL;
    const ey = cosL;
    const ez = 0.0;

    const nx = -sinP * cosL;
    const ny = -sinP * sinL;
    const nz = cosP;

    const vx = mode === 'campanus' ? cosP * cosL : cosL;
    const vy = mode === 'campanus' ? cosP * sinL : sinL;
    const vz = mode === 'campanus' ? sinP : 0.0;

    const kDotN = -sinE * ny + cosE * nz;
    if (Math.abs(kDotN) < 1e-6) {
      return null;
    }
    const orientSign = kDotN >= 0 ? 1.0 : -1.0;

    const out: number[] = [];
    for (let h = 0; h < 12; h++) {
      const alpha = (h * 30.0 * Math.PI) / 180.0;
      const ca = Math.cos(alpha);
      const sa = Math.sin(alpha);
      const qx = ca * ex - orientSign * sa * vx;
      const qy = ca * ey - orientSign * sa * vy;
      const qz = ca * ez - orientSign * sa * vz;

      const kDotQ = -sinE * qy + cosE * qz;
      const s = -kDotQ / kDotN;
      const px = s * nx + qx;
      const py = s * ny + qy;
      const pz = s * nz + qz;

      const lonDeg = (Math.atan2(py * cosE + pz * sinE, px) * 180.0) / Math.PI;
      out.push(normalize(lonDeg));
    }
    return out;
  };
  void buildPorphyryCusps;
  void buildNorthSouthHingeCusps;

  if (houseSystem === 'equal') {
    rawCuspLons = Array.from({ length: 12 }, (_, i) => (asc + i * 30) % 360);
  } else if (houseSystem === 'porphyry') {
    rawCuspLons = computeSpecSixHouseSystems('porphyry', lstDeg, lat, ecl).cuspsDeg;
  } else if (houseSystem === 'topocentric') {
    rawCuspLons = computeSpecSixHouseSystems('topocentric', lstDeg, lat, ecl).cuspsDeg;
  } else if (houseSystem === 'regiomontanus' || houseSystem === 'campanus') {
    rawCuspLons = computeSpecSixHouseSystems(houseSystem, lstDeg, lat, ecl).cuspsDeg;
  } else {
    rawCuspLons = computeSpecSixHouseSystems('placidus', lstDeg, lat, ecl).cuspsDeg;
  }

  const cusps: HouseCusp[] = rawCuspLons.map((lonVal, idx) => {
    const fmt = formatDegrees(lonVal);
    return {
      house: idx + 1,
      lon: lonVal,
      signIndex: fmt.signIndex,
      sign: fmt.sign,
      degInSign: fmt.degInSign,
      minInSign: fmt.minInSign,
    };
  });

  const positions: CelestialPosition[] = [];
  for (const def of PLANET_DEFS) {
    const raw = rawPositions.find((r) => r.id === def.id);
    if (!raw) continue;
    const offset = offsets[def.id] || 0;
    const calibratedLon = ((raw.lon + offset) % 360 + 360) % 360;
    let isRetro = false;
    if (['Sun', 'Moon', 'MC', 'Fortuna', 'Spirit'].includes(def.id)) {
      isRetro = retroOverrides?.[def.id] !== undefined ? retroOverrides[def.id] : false;
    } else {
      isRetro =
        retroOverrides && retroOverrides[def.id] !== undefined
          ? retroOverrides[def.id]
          : (raw.isRetro ?? false);
    }
    const speed = raw.speedDegPerDay !== undefined
      ? (isRetro ? -Math.abs(raw.speedDegPerDay) : Math.abs(raw.speedDegPerDay))
      : undefined;
    const fmt = formatDegrees(calibratedLon, isRetro);
    const house = getHouseForLongitude(calibratedLon, cusps);
    positions.push({
      id: def.id,
      name: def.name,
      symbol: def.symbol,
      color: def.color,
      category: def.category,
      defaultOffset: def.defaultOffset,
      lon: calibratedLon,
      rawLon: raw.lon,
      eclLat: raw.lat || 0,
      ra: raw.ra,
      dec: raw.dec,
      geoLon: raw.geoLon,
      geoLat: raw.geoLat,
      distanceAU: raw.distanceAU,
      speedDegPerDay: speed,
      altDeg: raw.altDeg,
      azDeg: raw.azDeg,
      illumFraction: raw.illumFraction,
      waxing: raw.waxing,
      offset,
      isRetro,
      signIndex: fmt.signIndex,
      sign: fmt.sign,
      degInSign: fmt.degInSign,
      minInSign: fmt.minInSign,
      secInSign: fmt.secInSign,
      formattedText: fmt.formattedText,
      house,
    });
  }

  // Obliczanie aspektów dla par (z pominięciem par stałych opozycji z definicji: Węzły oraz Lilith-Selena)
  const activeAspects: ActiveAspect[] = [];
  for (let i = 0; i < positions.length; i++) {
    for (let j = i + 1; j < positions.length; j++) {
      const p1 = positions[i];
      const p2 = positions[j];
      if (
        (p1.id === 'Node' && p2.id === 'SouthNode') ||
        (p1.id === 'SouthNode' && p2.id === 'Node') ||
        (p1.id === 'Lilith' && p2.id === 'Selena') ||
        (p1.id === 'Selena' && p2.id === 'Lilith')
      ) {
        continue;
      }
      let diff = Math.abs(p1.lon - p2.lon);
      if (diff > 180) diff = 360 - diff;
      ASPECTS.forEach((asp) => {
        const effectiveOrb = asp.orb * orbMultiplier;
        const orbExact = Math.abs(diff - asp.angle);
        if (orbExact <= effectiveOrb) {
          activeAspects.push({
            p1,
            p2,
            aspect: asp,
            orbExact,
            diff,
            isIgnition: orbExact < 1.0,
          });
        }
      });
    }
  }

  // Sortowanie aspektów od najściślejszych (najmniejsza orba)
  activeAspects.sort((a, b) => a.orbExact - b.orbExact);

  const numerology = calculateNumerology(dateStr, timeStr);
  const patterns: ChartPattern[] = detectChartPatterns(positions, activeAspects);
  const keyBodies = positions.filter((p) =>
    ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto', 'Asc', 'MC'].includes(p.id)
  );

  const elementsCount: Record<'fire' | 'earth' | 'air' | 'water', number> = { fire: 0, earth: 0, air: 0, water: 0 };
  const modalitiesCount: Record<'cardinal' | 'fixed' | 'mutable', number> = { cardinal: 0, fixed: 0, mutable: 0 };
  keyBodies.forEach((p) => {
    elementsCount[p.sign.element]++;
    modalitiesCount[p.sign.modality]++;
  });

  const dominantElement = (Object.keys(elementsCount) as ('fire' | 'earth' | 'air' | 'water')[]).reduce((a, b) =>
    elementsCount[a] > elementsCount[b] ? a : b
  );
  const dominantModality = (Object.keys(modalitiesCount) as ('cardinal' | 'fixed' | 'mutable')[]).reduce((a, b) =>
    modalitiesCount[a] > modalitiesCount[b] ? a : b
  );

  // Format czasu gwiazdowego (LST)
  const lstHours = lstDeg / 15;
  const lstH = Math.floor(lstHours);
  const lstM = Math.floor((lstHours - lstH) * 60);
  const lstS = Math.floor(((lstHours - lstH) * 60 - lstM) * 60);
  const siderealTime = `${lstH.toString().padStart(2, '0')}:${lstM.toString().padStart(2, '0')}:${lstS.toString().padStart(2, '0')}`;

  return {
    positions,
    cusps,
    aspects: activeAspects,
    numerology,
    patterns,
    elements: {
      ...elementsCount,
      dominant: dominantElement,
    },
    modalities: {
      ...modalitiesCount,
      dominant: dominantModality,
    },
    houseSystem,
    julianDate: Math.round(julianDate * 10000) / 10000,
    siderealTime,
    ephemerisSource: isDe440KernelReady()
      ? 'JPL DE440 + plu060 + Horizons SPK (IAU 2006/2000A)'
      : 'VSOP87 / ELP2000-82B (Silnik czasu rzeczywistego)',
    timestamp: currentDate.toISOString(),
  };
}

function detectChartPatterns(positions: CelestialPosition[], aspects: ActiveAspect[]): ChartPattern[] {
  const patterns: ChartPattern[] = [];
  const planets = positions.filter((p) => ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'].includes(p.id));
  const signGroups: Record<string, CelestialPosition[]> = {};
  planets.forEach((p) => {
    if (!signGroups[p.sign.id]) signGroups[p.sign.id] = [];
    signGroups[p.sign.id].push(p);
  });
  Object.values(signGroups).forEach((group) => {
    if (group.length >= 3) {
      patterns.push({
        name: `Stellium w znaku ${group[0].sign.name}`,
        type: 'stellium',
        planets: group,
        description: `Silna koncentracja energii (${group.map((p) => p.name).join(', ')}) w znaku ${group[0].sign.name}.`,
      });
    }
  });

  const hasAspect = (id1: string, id2: string, aspectName: string) => {
    return aspects.some(
      (a) =>
        ((a.p1.id === id1 && a.p2.id === id2) || (a.p1.id === id2 && a.p2.id === id1)) &&
        a.aspect.name === aspectName
    );
  };

  // Wielki Trygon
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      for (let k = j + 1; k < planets.length; k++) {
        const p1 = planets[i];
        const p2 = planets[j];
        const p3 = planets[k];
        if (hasAspect(p1.id, p2.id, 'Trygon') && hasAspect(p2.id, p3.id, 'Trygon') && hasAspect(p1.id, p3.id, 'Trygon')) {
          const elem = p1.sign.element;
          const elemName = elem === 'fire' ? 'Ognia' : elem === 'earth' ? 'Ziemi' : elem === 'air' ? 'Powietrza' : 'Wody';
          patterns.push({
            name: `Wielki Trygon w żywiole ${elemName}`,
            type: 'grand_trine',
            element: elem,
            planets: [p1, p2, p3],
            description: `Wyjątkowy przepływ harmonii, talentu i łatwości manifestacji między: ${p1.name}, ${p2.name}, ${p3.name}.`,
          });
        }
      }
    }
  }

  // T-Kwadrat
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      const p1 = planets[i];
      const p2 = planets[j];
      if (hasAspect(p1.id, p2.id, 'Opozycja')) {
        for (let k = 0; k < planets.length; k++) {
          if (k === i || k === j) continue;
          const apex = planets[k];
          if (hasAspect(p1.id, apex.id, 'Kwadratura') && hasAspect(p2.id, apex.id, 'Kwadratura')) {
            const exists = patterns.some((p) => p.type === 't_square' && p.planets[2]?.id === apex.id);
            if (!exists) {
              patterns.push({
                name: `T-Kwadrat (Wierzchołek: ${apex.name})`,
                type: 't_square',
                planets: [p1, p2, apex],
                description: `Silne napięcie motywujące do działania. Oś opozycji ${p1.name} - ${p2.name} rozładowuje się przez ${apex.name}.`,
              });
            }
          }
        }
      }
    }
  }

  // Yod (Palec Boży)
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      const p1 = planets[i];
      const p2 = planets[j];
      if (hasAspect(p1.id, p2.id, 'Sekstyl')) {
        for (let k = 0; k < planets.length; k++) {
          if (k === i || k === j) continue;
          const apex = planets[k];
          if (hasAspect(p1.id, apex.id, 'Kwinkunks') && hasAspect(p2.id, apex.id, 'Kwinkunks')) {
            patterns.push({
              name: `Yod - Palec Boży (Wierzchołek: ${apex.name})`,
              type: 'yod',
              planets: [p1, p2, apex],
              description: `Karmiczny wektor przeznaczenia skupiony w ${apex.name}, zasilany sekstylem ${p1.name} i ${p2.name}.`,
            });
          }
        }
      }
    }
  }

  return patterns;
}

export interface TopocentricMoonAppearance {
  phaseLonDeg: number;
  illumFraction: number;
  illumPercent: number;
  phaseName: string;
  /** Kąt na ekranie (w stopniach SVG: 0° = prawo +X, +90° = dół +Y, -90° = góra -Y), w który wskazuje środek oświetlonego brzegu tarczy Księżyca z pozycji GPS obserwatora */
  limbScreenDeg: number;
  /** Kąt obrotu północnego bieguna tarczy Księżyca względem lokalnego zenitu obserwatora (do wiernego obrotu mórz księżycowych) */
  northUpDeg: number;
  /** Wysokość topocentryczna Księżyca nad lokalnym horyzontem obserwatora (w stopniach) */
  altitudeDeg: number;
  /** Azymut topocentryczny Księżyca (w stopniach od północy przez wschód) */
  azimuthDeg: number;
}

/**
 * Oblicza dosłowny wygląd tarczy Księżyca (fazę oraz dokładny kąt nachylenia sierpa / kwadry / garbu
 * względem pionu lokalnego obserwatora) dla zadanej daty oraz współrzędnych GPS (lat, lon).
 */
export function calculateTopocentricMoonAppearance(
  dateObj: Date,
  lat: number,
  lon: number
): TopocentricMoonAppearance {
  const safeLat = Math.max(-89.99, Math.min(89.99, Number.isFinite(lat) ? lat : 52.2297));
  const safeLon = Math.max(-180, Math.min(180, Number.isFinite(lon) ? lon : 21.0122));
  let moonAltDeg: number;
  let moonAzDeg: number;
  let moonDistAu: number;
  let sunAltDeg: number;
  let sunAzDeg: number;
  let sunDistAu: number;
  let phaseLonDeg: number;

  if (isDe440KernelReady()) {
    const frame = buildSpecTimeAndEarthFrame(dateObj, safeLat, safeLon, 0);
    const moonTopo = reduceBodyAstrometricAtFrame(301, frame, safeLat, true);
    const sunTopo = reduceBodyAstrometricAtFrame(10, frame, safeLat, true);
    const moonGeo = reduceBodyAstrometricAtFrame(301, frame, safeLat, false);
    const sunGeo = reduceBodyAstrometricAtFrame(10, frame, safeLat, false);
    if (moonTopo && sunTopo && moonGeo && sunGeo) {
      moonAltDeg = moonTopo.altitudeDeg;
      moonAzDeg = moonTopo.azimuthDeg;
      moonDistAu = moonTopo.distGeomAu;
      sunAltDeg = sunTopo.altitudeDeg;
      sunAzDeg = sunTopo.azimuthDeg;
      sunDistAu = sunTopo.distGeomAu;
      phaseLonDeg = (((moonGeo.lonDeg - sunGeo.lonDeg) % 360) + 360) % 360;
    } else {
      const time = new Astronomy.AstroTime(dateObj);
      const obs = new Astronomy.Observer(safeLat, safeLon, 0);
      const eqMoon = Astronomy.Equator(Astronomy.Body.Moon, time, obs, true, true);
      const eqSun = Astronomy.Equator(Astronomy.Body.Sun, time, obs, true, true);
      const horMoon = Astronomy.Horizon(time, obs, eqMoon.ra, eqMoon.dec, 'normal');
      const horSun = Astronomy.Horizon(time, obs, eqSun.ra, eqSun.dec, 'normal');
      moonAltDeg = horMoon.altitude;
      moonAzDeg = horMoon.azimuth;
      moonDistAu = eqMoon.dist;
      sunAltDeg = horSun.altitude;
      sunAzDeg = horSun.azimuth;
      sunDistAu = eqSun.dist;
      phaseLonDeg = ((Astronomy.MoonPhase(time) % 360) + 360) % 360;
    }
  } else {
    const time = new Astronomy.AstroTime(dateObj);
    const obs = new Astronomy.Observer(safeLat, safeLon, 0);
    const eqMoon = Astronomy.Equator(Astronomy.Body.Moon, time, obs, true, true);
    const eqSun = Astronomy.Equator(Astronomy.Body.Sun, time, obs, true, true);
    const horMoon = Astronomy.Horizon(time, obs, eqMoon.ra, eqMoon.dec, 'normal');
    const horSun = Astronomy.Horizon(time, obs, eqSun.ra, eqSun.dec, 'normal');
    moonAltDeg = horMoon.altitude;
    moonAzDeg = horMoon.azimuth;
    moonDistAu = eqMoon.dist;
    sunAltDeg = horSun.altitude;
    sunAzDeg = horSun.azimuth;
    sunDistAu = eqSun.dist;
    phaseLonDeg = ((Astronomy.MoonPhase(time) % 360) + 360) % 360;
  }

  // Wektory jednostkowe w lokalnym układzie horyzontalnym obserwatora ENU (X = Wschód, Y = Północ, Z = Zenit)
  const toEnu = (altDeg: number, azDeg: number): [number, number, number] => {
    const altR = (altDeg * Math.PI) / 180;
    const azR = (azDeg * Math.PI) / 180;
    const cAlt = Math.cos(altR);
    return [cAlt * Math.sin(azR), cAlt * Math.cos(azR), Math.sin(altR)];
  };

  const mVec = toEnu(moonAltDeg, moonAzDeg);
  const sVec = toEnu(sunAltDeg, sunAzDeg);

  // Rzeczywisty topocentryczny wektor oświetlenia od Księżyca w stronę Słońca: R_sun - R_moon
  const dSun = Math.max(0.1, sunDistAu);
  const dMoon = Math.max(0.0005, moonDistAu);
  let lx = dSun * sVec[0] - dMoon * mVec[0];
  let ly = dSun * sVec[1] - dMoon * mVec[1];
  let lz = dSun * sVec[2] - dMoon * mVec[2];
  const lLen = Math.hypot(lx, ly, lz) || 1;
  lx /= lLen;
  ly /= lLen;
  lz /= lLen;

  // Topocentryczny ułamek oświetlenia tarczy widziany z miejsca obserwatora
  const cosPhaseAngle = -(mVec[0] * lx + mVec[1] * ly + mVec[2] * lz);
  const illumFraction = Math.max(0, Math.min(1, (1 + cosPhaseAngle) * 0.5));
  const illumPercent = Math.round(illumFraction * 100);

  let phaseName = 'Nów';
  if (phaseLonDeg < 6 || phaseLonDeg > 354) phaseName = 'Nów';
  else if (phaseLonDeg < 84) phaseName = 'Przybywający sierp';
  else if (phaseLonDeg <= 96) phaseName = 'Pierwsza kwadra';
  else if (phaseLonDeg < 174) phaseName = 'Przybywający garb';
  else if (phaseLonDeg <= 186) phaseName = 'Pełnia';
  else if (phaseLonDeg < 264) phaseName = 'Ubywający garb';
  else if (phaseLonDeg <= 276) phaseName = 'Ostatnia kwadra';
  else phaseName = 'Ubywający sierp';

  let rx = mVec[1];
  let ry = -mVec[0];
  let rz = 0;
  const rHoriz = Math.hypot(rx, ry);
  if (rHoriz > 1e-6) {
    rx /= rHoriz;
    ry /= rHoriz;
  } else {
    rx = -1;
    ry = 0;
    rz = 0;
  }

  // Up_cam = R_cam x F (skierowane w górę ku zenitowi na płaszczyźnie stycznej nieba)
  const ux = ry * mVec[2] - rz * mVec[1];
  const uy = rz * mVec[0] - rx * mVec[2];
  const uz = rx * mVec[1] - ry * mVec[0];

  // Rzut kierunku Słońca na tarczę w widoku obserwatora (SVG: +X w prawo, +Y w dół)
  const sunScreenX = lx * rx + ly * ry + lz * rz;
  const sunScreenY = -(lx * ux + ly * uy + lz * uz);
  const limbScreenDeg =
    Math.hypot(sunScreenX, sunScreenY) > 1e-6
      ? (Math.atan2(sunScreenY, sunScreenX) * 180) / Math.PI
      : phaseLonDeg <= 180
      ? 0
      : 180;

  // Rzut północnego bieguna fizycznej osi obrotu Księżyca w ENU (rzeczywisty obrót mórz księżycowych)
  let pnx = 0;
  let pny = Math.cos((safeLat * Math.PI) / 180);
  let pnz = Math.sin((safeLat * Math.PI) / 180);
  try {
    const rotTime = new Astronomy.AstroTime(dateObj);
    const rotObs = new Astronomy.Observer(safeLat, safeLon, 0);
    const moonAxis = Astronomy.RotationAxis(Astronomy.Body.Moon, rotTime);
    const horAxis = Astronomy.Horizon(rotTime, rotObs, moonAxis.ra, moonAxis.dec, 'normal');
    const axisEnu = toEnu(horAxis.altitude, horAxis.azimuth);
    pnx = axisEnu[0];
    pny = axisEnu[1];
    pnz = axisEnu[2];
  } catch {
    // Awaryjnie: biegun niebieski obliczony wyżej
  }
  const poleScreenX = pnx * rx + pny * ry + pnz * rz;
  const poleScreenY = -(pnx * ux + pny * uy + pnz * uz);
  const northUpDeg =
    Math.hypot(poleScreenX, poleScreenY) > 1e-6
      ? (Math.atan2(poleScreenY, poleScreenX) * 180) / Math.PI + 90
      : safeLat < 0
      ? 180
      : 0;

  return {
    phaseLonDeg,
    illumFraction,
    illumPercent,
    phaseName,
    limbScreenDeg,
    northUpDeg,
    altitudeDeg: moonAltDeg,
    azimuthDeg: moonAzDeg,
  };
}
