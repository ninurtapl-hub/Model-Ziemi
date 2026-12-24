import * as Astronomy from 'astronomy-engine';
import { isDe440KernelReady } from '../../astronomia/jadroDe440';
import {
  buildSpecTimeAndEarthFrame,
  reduceBodyAstrometricAtFrame,
} from '../../astronomia/silnikEfemeryd';
import {
  R_EARTH_DISK,
  getSunCorridorCoords,
  getGreenTorusSurfaceY,
} from '../../narzedzia/wysokosciLeja';
import {
  SOLAR_HORIZON_GEO_DEG,
  SOLAR_TOPO_ALT_THRESHOLD_DEG,
} from '../../narzedzia/optykaHoryzontuDysku';
import { GLEASON_HOLE_FRAC } from '../../narzedzia/teksturaDyskuZiemi';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const KM_PER_DEGREE = 111.194;
export const DISK_RADIUS_KM = 20015;

// Klasyczna wysokość prostoliniowego Słońca z modelu Eratostenesa (skalibrowana pod Asuan 90° i Aleksandrię 82,8°)
export const DEFAULT_STRAIGHT_SUN_HEIGHT_KM = 6337;

export type ShadowSeasonId = 'summer' | 'equinox' | 'winter' | 'live';

export interface SunTopocentricSample {
  altDeg: number;
  azDeg: number;
  decDeg: number;
  raHours: number;
  geoLonDeg: number;
  visible: boolean;
  /** Długość cienia słupa o wysokości 1 m (null w strefie nocy) */
  shadowPerMeter: number | null;
  /** Azymut cienia (przeciwny do azymutu Słońca, 0° = Pn., 90° = Wsch., 180° = Pd., 270° = Zach.) */
  shadowAzDeg: number;
}

export interface PillarMeridianSample {
  id: string;
  label: string;
  shortLabel: string;
  region: string;
  latDeg: number;
  /** Promień od Bieguna Północnego (0..R_EARTH_DISK) */
  diskR: number;
  /** Odległość powierzchniowa od punktu podsłonecznego w km (ze znakiem: - północ, + południe) */
  signedDistKm: number;
  /** Kąt wysokości Słońca wg prostych kresek w pustce dla wybranej wysokości Słońca */
  straightAltDeg: number;
  /** Długość cienia 1 m słupa wg prostych kresek w pustce */
  straightShadowM: number;
  /** Rzeczywista wysokość Słońca z pomiaru / soczewki torusa i ozonosfery */
  torusAltDeg: number;
  /** Rzeczywista długość cienia 1 m słupa (null gdy noc) */
  torusShadowM: number | null;
  /** Czy słup leży w strefie dnia ponad lokalną osią ASC–DSC */
  inDaylight: boolean;
  /** Kierunek cienia na przekroju południkowym: -1 ku Północy, +1 ku Południu, 0 zenit */
  shadowDirSign: -1 | 0 | 1;
  /** Różnica kątowa: model prostych kresek minus rzeczywisty pomiar */
  straightErrorDeg: number;
}

export interface OppositeMeridianCheck {
  id: string;
  shortLabel: string;
  latDeg: number;
  diskR: number;
  altDeg: number;
  inDaylight: boolean;
  shadowPerMeter: number | null;
}

export interface SevenPillarsResult {
  dateUtc: Date;
  sunDecDeg: number;
  sunGeoLonDeg: number;
  sunSubSolarDiskR: number;
  sunCorridorR: number;
  sunCorridorY: number;
  greenTorusCeilAtSun: number;
  straightSunHeightKm: number;
  straightSunHeightDisk: number;
  /** Promień granicy dnia/nocy po stronie dziennego południka (północny styk z nocą polarną, np. w grudniu +66,6° Pn.) */
  noonHorizonNorthR: number | null;
  /** Promień granicy dnia/nocy po stronie dziennego południka (południowy styk z nocą polarną, np. w czerwcu -66,6° Pd.) */
  noonHorizonSouthR: number | null;
  /** Promień granicy dnia polarnego na przeciwległym południku północy 00:00 (np. w czerwcu +66,6° Pn. po lewej stronie Oka) */
  midnightPolarNorthR: number | null;
  /** Promień granicy dnia polarnego na przeciwległym południku 00:00 przy rancie Antarktydy (np. w grudniu -66,6° Pd.) */
  midnightPolarSouthR: number | null;
  pillars: PillarMeridianSample[];
  midnightChecks: OppositeMeridianCheck[];
}

export interface ObeliskZonePreset {
  id: string;
  name: string;
  shortName: string;
  latDeg: number;
  lonDeg: number;
  sideLabel: string;
}

export const OBELISK_ZONE_PRESETS: ObeliskZonePreset[] = [
  {
    id: 'poland',
    name: 'Polska (Warszawa)',
    shortName: 'Polska 52,2° Pn.',
    latDeg: 52.23,
    lonDeg: 21.01,
    sideLabel: 'Na północ od korytarza Słońca (cień w południe na Północ)',
  },
  {
    id: 'rome',
    name: 'Watykan (Plac Św. Piotra)',
    shortName: 'Watykan 41,9° Pn.',
    latDeg: 41.902,
    lonDeg: 12.457,
    sideLabel: 'Klasyczny obelisk południkowy (cień na Północ)',
  },
  {
    id: 'equator',
    name: 'Równik (Quito 0°)',
    shortName: 'Równik 0°',
    latDeg: 0.0,
    lonDeg: -78.46,
    sideLabel: 'Środek pasa zwrotników (cień przechodzi przez sam obelisk)',
  },
  {
    id: 'australia',
    name: 'Australia (Sydney)',
    shortName: 'Australia 33,9° Pd.',
    latDeg: -33.87,
    lonDeg: 151.21,
    sideLabel: 'Na południe od korytarza Słońca (cień w południe na Południe)',
  },
  {
    id: 'norway',
    name: 'Norwegia (Tromsø)',
    shortName: 'Norwegia 69,6° Pn.',
    latDeg: 69.65,
    lonDeg: 18.96,
    sideLabel: 'Strefa arktyczna (latem dzień 24h, zimą noc polarna)',
  },
];

export const SEVEN_PILLARS_STATIONS: Array<{
  id: string;
  label: string;
  shortLabel: string;
  region: string;
  latDeg: number;
}> = [
  { id: 'norway', label: 'Norwegia (Tromsø)', shortLabel: '70° Pn.', region: 'Arktyka', latDeg: 70.0 },
  { id: 'poland', label: 'Polska (Warszawa)', shortLabel: '52,2° Pn.', region: 'Europa Śr.', latDeg: 52.23 },
  { id: 'alexandria', label: 'Aleksandria (Eratostenes)', shortLabel: '31,2° Pn.', region: 'Delta Nilu', latDeg: 31.2 },
  { id: 'aswan', label: 'Asuan (Zwrotnik Raka)', shortLabel: '23,4° Pn.', region: 'Górny Egipt', latDeg: 23.44 },
  { id: 'equator', label: 'Równik (0°)', shortLabel: '0°', region: 'Pas Równika', latDeg: 0.0 },
  { id: 'capricorn', label: 'Zwrotnik Koziorożca', shortLabel: '23,4° Pd.', region: 'Pas Południowy', latDeg: -23.44 },
  { id: 'australia', label: 'Australia (Perth)', shortLabel: '32° Pd.', region: 'Australia', latDeg: -32.0 },
  { id: 'antarctica', label: 'Antarktyda (Stacja Rantu)', shortLabel: '74° Pd.', region: 'Strefa Rantu', latDeg: -74.0 },
];

export interface ObeliskPoint2D {
  localSolarHour: number;
  eastM: number;
  northM: number;
  altDeg: number;
  azDeg: number;
  shadowAzDeg: number;
  shadowLengthM: number;
  visible: boolean;
}

export interface AnalemmaDailySample {
  dayIndex: number; // 0..365
  month: number;
  day: number;
  dateLabel: string;
  /** Równanie czasu w minutach (dodatnie = Słońce prawdziwe przed średnim, czyli przesunięte ku Zachodowi w południe) */
  eotMinutes: number;
  /** Deklinacja Słońca w stopniach */
  decDeg: number;
  /** Wysokość Słońca o 12:00 czasu słonecznego średniego */
  noonAltDeg: number;
  noonAzDeg: number;
  noonVisible: boolean;
  /** Położenie końca cienia o 12:00 czasu słonecznego średniego na posadzce (w metrach) */
  noonEastM: number;
  noonNorthM: number;
  /** Położenie końca cienia o bieżącej wybranej godzinie suwaka */
  hourEastM: number;
  hourNorthM: number;
  hourAltDeg: number;
  hourVisible: boolean;
  zodiacMilestone?: {
    code: string;
    symbol: string;
    name: string;
    shortDate: string;
  };
}

export interface ObeliskDayResult {
  samples: ObeliskPoint2D[];
  current: ObeliskPoint2D;
  sunriseHour: number | null;
  sunsetHour: number | null;
  noonSample: ObeliskPoint2D | null;
  sweepDirection: 'clockwise' | 'counterclockwise' | 'equator_zenith' | 'polar_night';
  isPolarDay: boolean;
  isPolarNight: boolean;
}

export interface AntarcticSweepPoint {
  hourUtc: number;
  altDeg: number;
  azDeg: number;
  shadowAzDeg: number;
  shadowLengthM: number;
  eastM: number;
  northM: number;
  visible: boolean;
  sunDecDeg: number;
  sunGeoLonDeg: number;
}

export function normalizeLonDeg(lon: number): number {
  let v = (((lon % 360) + 540) % 360) - 180;
  if (v === -180) v = 180;
  return v;
}

export function latToDiskR(latDeg: number): number {
  const clamped = Math.max(-90, Math.min(90, latDeg));
  return ((90 - clamped) / 180) * R_EARTH_DISK;
}

export function dayOfYearToMonthDay(year: number, dayIndex: number): { month: number; day: number } {
  const dt = new Date(Date.UTC(year, 0, 1, 12, 0, 0) + dayIndex * 86400_000);
  return { month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
}

export function dateToDayOfYearIndex(dt: Date): number {
  const start = Date.UTC(dt.getUTCFullYear(), 0, 1, 0, 0, 0);
  return Math.max(0, Math.min(364, Math.floor((dt.getTime() - start) / 86400_000)));
}

export function getSubSolarPoint(dateUtc: Date): { decDeg: number; geoLonDeg: number } {
  if (isDe440KernelReady()) {
    const frame = buildSpecTimeAndEarthFrame(dateUtc, 0, 0, 0);
    const sunState = reduceBodyAstrometricAtFrame(10, frame, 0, false);
    if (sunState) {
      return {
        decDeg: sunState.decDeg,
        geoLonDeg: normalizeLonDeg(sunState.raDeg - frame.gastDeg),
      };
    }
  }
  const time = new Astronomy.AstroTime(dateUtc);
  const obs = new Astronomy.Observer(0, 0, 0);
  const eq = Astronomy.Equator(Astronomy.Body.Sun, time, obs, true, false);
  const gmstHours = Astronomy.SiderealTime(time);
  const geoLonDeg = normalizeLonDeg((eq.ra - gmstHours) * 15);
  return { decDeg: eq.dec, geoLonDeg };
}

export function evalSunTopocentric(
  dateUtc: Date,
  latDeg: number,
  lonDeg: number
): SunTopocentricSample {
  const safeLat = Math.max(-89.95, Math.min(89.95, latDeg));
  if (isDe440KernelReady()) {
    const frame = buildSpecTimeAndEarthFrame(dateUtc, safeLat, lonDeg, 0);
    const sunTopo = reduceBodyAstrometricAtFrame(10, frame, safeLat, true);
    if (sunTopo) {
      const altDeg = sunTopo.altitudeDeg;
      const azDeg = sunTopo.azimuthDeg;
      const geoLonDeg = normalizeLonDeg(sunTopo.raDeg - frame.gastDeg);
      const visible = altDeg >= SOLAR_TOPO_ALT_THRESHOLD_DEG;
      const shadowAzDeg = (((azDeg + 180) % 360) + 360) % 360;
      let shadowPerMeter: number | null = null;
      if (visible) {
        if (altDeg >= 89.88) {
          shadowPerMeter = 0;
        } else {
          const clampedAlt = Math.max(0.3, altDeg);
          shadowPerMeter = 1 / Math.tan(clampedAlt * DEG2RAD);
        }
      }
      return {
        altDeg,
        azDeg,
        decDeg: sunTopo.decDeg,
        raHours: sunTopo.raDeg / 15.0,
        geoLonDeg,
        visible,
        shadowPerMeter,
        shadowAzDeg,
      };
    }
  }
  const time = new Astronomy.AstroTime(dateUtc);
  const obs = new Astronomy.Observer(safeLat, lonDeg, 0);
  const eqTopo = Astronomy.Equator(Astronomy.Body.Sun, time, obs, true, true);
  const hor = Astronomy.Horizon(time, obs, eqTopo.ra, eqTopo.dec, 'normal');
  const gmstHours = Astronomy.SiderealTime(time);
  const geoLonDeg = normalizeLonDeg((eqTopo.ra - gmstHours) * 15);
  const visible = hor.altitude >= SOLAR_TOPO_ALT_THRESHOLD_DEG;
  const shadowAzDeg = (((hor.azimuth + 180) % 360) + 360) % 360;

  let shadowPerMeter: number | null = null;
  if (visible) {
    if (hor.altitude >= 89.88) {
      shadowPerMeter = 0;
    } else {
      const clampedAlt = Math.max(0.3, hor.altitude);
      shadowPerMeter = 1 / Math.tan(clampedAlt * DEG2RAD);
    }
  }

  return {
    altDeg: hor.altitude,
    azDeg: hor.azimuth,
    decDeg: eqTopo.dec,
    raHours: eqTopo.ra,
    geoLonDeg,
    visible,
    shadowPerMeter,
    shadowAzDeg,
  };
}

/**
 * Moduł 1: Oblicza jednocześnie szereg słupów na południku dziennym (12:00) oraz punkty kontrolne
 * na przeciwległym południku nocnym (00:00 po drugiej stronie Otwartego Oka Północy),
 * zestawiając proste kreski (z regulowaną wysokością Słońca) z soczewką turkusowego torusa.
 */
export function computeSevenPillarsMeridian(
  dateUtc: Date,
  straightSunHeightKm = DEFAULT_STRAIGHT_SUN_HEIGHT_KM
): SevenPillarsResult {
  const { decDeg: sunDecDeg, geoLonDeg: sunGeoLonDeg } = getSubSolarPoint(dateUtc);
  const sunSubSolarDiskR = latToDiskR(sunDecDeg);
  const sunCorridor = getSunCorridorCoords(sunDecDeg, 0);
  const greenTorusCeilAtSun = getGreenTorusSurfaceY(sunCorridor.r);
  const straightSunHeightDisk = (straightSunHeightKm / DISK_RADIUS_KM) * R_EARTH_DISK;

  const reachDeg = 90 - SOLAR_HORIZON_GEO_DEG; // ~90,83°

  // Granice na południku dziennym (H = 0°): Słońce zachodzi poniżej horyzontu gdy |lat - dec| > reachDeg
  const rawNorthNoon = sunDecDeg + reachDeg;
  const rawSouthNoon = sunDecDeg - reachDeg;
  const noonHorizonNorthR = rawNorthNoon < 89.8 ? latToDiskR(rawNorthNoon) : null;
  const noonHorizonSouthR = rawSouthNoon > -89.8 ? latToDiskR(rawSouthNoon) : null;

  // Granice dnia polarnego na przeciwległym południku północy (H = 180°)
  const midnightNorthLat = 180 - reachDeg - sunDecDeg;
  const midnightPolarNorthR =
    sunDecDeg > 0.9 && midnightNorthLat < 89.8 ? latToDiskR(midnightNorthLat) : null;

  const midnightSouthLat = -(180 - reachDeg) - sunDecDeg;
  const midnightPolarSouthR =
    sunDecDeg < -0.9 && midnightSouthLat > -89.8 ? latToDiskR(midnightSouthLat) : null;

  const pillars: PillarMeridianSample[] = SEVEN_PILLARS_STATIONS.map((st) => {
    const diskR = latToDiskR(st.latDeg);
    const deltaLatDeg = sunDecDeg - st.latDeg;
    const signedDistKm = deltaLatDeg * KM_PER_DEGREE;
    const absDistKm = Math.abs(signedDistKm);

    const straightAltDeg =
      absDistKm < 1e-3 ? 90 : Math.atan2(straightSunHeightKm, absDistKm) * RAD2DEG;
    const straightShadowM = absDistKm / straightSunHeightKm;

    const topo = evalSunTopocentric(dateUtc, st.latDeg, sunGeoLonDeg);
    const inDaylight = topo.visible;

    let shadowDirSign: -1 | 0 | 1 = 0;
    if (Math.abs(deltaLatDeg) < 0.2) {
      shadowDirSign = 0;
    } else if (deltaLatDeg < 0) {
      shadowDirSign = -1;
    } else {
      shadowDirSign = 1;
    }

    const torusAltDeg = topo.altDeg;
    const straightErrorDeg = straightAltDeg - Math.max(0, torusAltDeg);

    return {
      id: st.id,
      label: st.label,
      shortLabel: st.shortLabel,
      region: st.region,
      latDeg: st.latDeg,
      diskR,
      signedDistKm,
      straightAltDeg,
      straightShadowM,
      torusAltDeg,
      torusShadowM: topo.shadowPerMeter,
      inDaylight,
      shadowDirSign,
      straightErrorDeg,
    };
  });

  const antiLon = normalizeLonDeg(sunGeoLonDeg + 180);
  const midnightStations = [
    { id: 'mid_norway', shortLabel: '70° Pn. (00:00)', latDeg: 70.0 },
    { id: 'mid_poland', shortLabel: '52° Pn. (00:00)', latDeg: 52.23 },
    { id: 'mid_equator', shortLabel: '0° (00:00)', latDeg: 0.0 },
    { id: 'mid_antarctica', shortLabel: '74° Pd. (00:00)', latDeg: -74.0 },
  ];

  const midnightChecks: OppositeMeridianCheck[] = midnightStations.map((ms) => {
    const t = evalSunTopocentric(dateUtc, ms.latDeg, antiLon);
    return {
      id: ms.id,
      shortLabel: ms.shortLabel,
      latDeg: ms.latDeg,
      diskR: latToDiskR(ms.latDeg),
      altDeg: t.altDeg,
      inDaylight: t.visible,
      shadowPerMeter: t.shadowPerMeter,
    };
  });

  return {
    dateUtc,
    sunDecDeg,
    sunGeoLonDeg,
    sunSubSolarDiskR,
    sunCorridorR: sunCorridor.r,
    sunCorridorY: sunCorridor.y,
    greenTorusCeilAtSun,
    straightSunHeightKm,
    straightSunHeightDisk,
    noonHorizonNorthR,
    noonHorizonSouthR,
    midnightPolarNorthR,
    midnightPolarSouthR,
    pillars,
    midnightChecks,
  };
}

/**
 * Moduł 2: Oblicza całodzienny ślad końca cienia obelisku (10 m) w Czasie Słonecznym Średnim Miejscowym (00:00–24:00).
 * Dzięki użyciu czasu słonecznego miejscowego godzina 12:00 wypada zawsze symetrycznie na południku obserwatora,
 * a aktywny koniec cienia o każdej godzinie leży dokładnie na 365-dniowej ósemce analemmy.
 */
export function computeObeliskDaySweep(
  year: number,
  dayIndex: number,
  latDeg: number,
  lonDeg: number,
  activeSolarHour: number,
  obeliskHeightM = 10
): ObeliskDayResult {
  const baseDayUtcMs = Date.UTC(year, 0, 1, 0, 0, 0) + dayIndex * 86400_000;

  const sampleAtSolarHour = (localSolarHour: number): ObeliskPoint2D => {
    const utcHours = localSolarHour - lonDeg / 15;
    const s = evalSunTopocentric(new Date(baseDayUtcMs + utcHours * 3600_000), latDeg, lonDeg);
    const rawLen = s.shadowPerMeter !== null ? s.shadowPerMeter * obeliskHeightM : 0;
    const azRad = s.shadowAzDeg * DEG2RAD;
    return {
      localSolarHour,
      eastM: s.visible ? rawLen * Math.sin(azRad) : 0,
      northM: s.visible ? rawLen * Math.cos(azRad) : 0,
      altDeg: s.altDeg,
      azDeg: s.azDeg,
      shadowAzDeg: s.shadowAzDeg,
      shadowLengthM: rawLen,
      visible: s.visible,
    };
  };

  const steps = 144; // co 10 minut dla gładkich hiperbol i idealnej prostej równonocy
  const samples: ObeliskPoint2D[] = [];
  for (let i = 0; i <= steps; i++) {
    samples.push(sampleAtSolarHour((i / steps) * 24));
  }

  const current = sampleAtSolarHour(activeSolarHour);
  const visibleSamples = samples.filter((p) => p.visible);

  const isPolarDay = visibleSamples.length === samples.length;
  const isPolarNight = visibleSamples.length === 0;

  let sunriseHour: number | null = null;
  let sunsetHour: number | null = null;
  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1];
    const cur = samples[i];
    if (!prev.visible && cur.visible && sunriseHour === null) {
      sunriseHour = 0.5 * (prev.localSolarHour + cur.localSolarHour);
    }
    if (prev.visible && !cur.visible && sunsetHour === null) {
      sunsetHour = 0.5 * (prev.localSolarHour + cur.localSolarHour);
    }
  }

  let noonSample: ObeliskPoint2D | null = null;
  for (const p of visibleSamples) {
    if (!noonSample || p.altDeg > noonSample.altDeg) {
      noonSample = p;
    }
  }

  let sweepDirection: ObeliskDayResult['sweepDirection'] = 'polar_night';
  if (visibleSamples.length >= 3) {
    let signedTurnSum = 0;
    for (let i = 1; i < visibleSamples.length; i++) {
      const prev = visibleSamples[i - 1];
      const cur = visibleSamples[i];
      if (cur.localSolarHour - prev.localSolarHour > 0.5) continue;
      const diff = ((((cur.shadowAzDeg - prev.shadowAzDeg) % 360) + 540) % 360) - 180;
      signedTurnSum += diff;
    }
    if (noonSample && noonSample.altDeg > 88.2) {
      sweepDirection = 'equator_zenith';
    } else if (signedTurnSum >= 0) {
      sweepDirection = 'clockwise';
    } else {
      sweepDirection = 'counterclockwise';
    }
  }

  return {
    samples,
    current,
    sunriseHour,
    sunsetHour,
    noonSample,
    sweepDirection,
    isPolarDay,
    isPolarNight,
  };
}

const ZODIAC_INGRESS_DATES: Array<{
  month: number;
  day: number;
  code: string;
  symbol: string;
  name: string;
}> = [
  { month: 3, day: 20, code: 'aries', symbol: '♈', name: 'Baran (Równonoc Wiosenna)' },
  { month: 4, day: 20, code: 'taurus', symbol: '♉', name: 'Byk' },
  { month: 5, day: 21, code: 'gemini', symbol: '♊', name: 'Bliźnięta' },
  { month: 6, day: 21, code: 'cancer', symbol: '♋', name: 'Rak (Przesilenie Letnie)' },
  { month: 7, day: 23, code: 'leo', symbol: '♌', name: 'Lew' },
  { month: 8, day: 23, code: 'virgo', symbol: '♍', name: 'Panna' },
  { month: 9, day: 23, code: 'libra', symbol: '♎', name: 'Waga (Równonoc Jesienna)' },
  { month: 10, day: 23, code: 'scorpio', symbol: '♏', name: 'Skorpion' },
  { month: 11, day: 22, code: 'sagittarius', symbol: '♐', name: 'Strzelec' },
  { month: 12, day: 21, code: 'capricorn', symbol: '♑', name: 'Koziorożec (Przesilenie Zimowe)' },
  { month: 1, day: 20, code: 'aquarius', symbol: '♒', name: 'Wodnik' },
  { month: 2, day: 18, code: 'pisces', symbol: '♓', name: 'Ryby' },
];

/**
 * Moduł 2: Oblicza pełną 365-dniową zamkniętą ósemkę roczną (analemmę) co 1 dzień:
 * - zarówno na niebie (Równanie czasu w minutach kontra Wysokość i Deklinacja Słońca),
 * - jak i na posadzce południkowej (12:00) oraz dla aktualnie wybranej godziny suwaka.
 */
export function computeFullAnalemmaSuite(
  year: number,
  latDeg: number,
  lonDeg: number,
  activeSolarHour: number,
  obeliskHeightM = 10
): AnalemmaDailySample[] {
  const results: AnalemmaDailySample[] = [];
  const startUtcMs = Date.UTC(year, 0, 1, 0, 0, 0);
  const noonUtcOffsetHours = 12 - lonDeg / 15;
  const activeUtcOffsetHours = activeSolarHour - lonDeg / 15;

  const matchedCodes = new Set<string>();

  for (let d = 0; d <= 365; d++) {
    const dtNoon = new Date(startUtcMs + d * 86400_000 + noonUtcOffsetHours * 3600_000);
    const sNoon = evalSunTopocentric(dtNoon, latDeg, lonDeg);

    // Dokładne równanie czasu z różnicy długości geograficznej punktu podsłonecznego względem południka obserwatora w średnim południu
    const dLonNoon = normalizeLonDeg(lonDeg - sNoon.geoLonDeg);
    const eotMinutes = dLonNoon * 4; // 1° = 4 minuty czasu słonecznego

    const noonLen = sNoon.shadowPerMeter !== null ? sNoon.shadowPerMeter * obeliskHeightM : 0;
    const noonShRad = sNoon.shadowAzDeg * DEG2RAD;
    const noonEastM = sNoon.visible ? noonLen * Math.sin(noonShRad) : 0;
    const noonNorthM = sNoon.visible ? noonLen * Math.cos(noonShRad) : 0;

    let hourEastM = noonEastM;
    let hourNorthM = noonNorthM;
    let hourAltDeg = sNoon.altDeg;
    let hourVisible = sNoon.visible;

    if (Math.abs(activeSolarHour - 12) > 0.01) {
      const dtHour = new Date(startUtcMs + d * 86400_000 + activeUtcOffsetHours * 3600_000);
      const sHour = evalSunTopocentric(dtHour, latDeg, lonDeg);
      const hLen = sHour.shadowPerMeter !== null ? sHour.shadowPerMeter * obeliskHeightM : 0;
      const hRad = sHour.shadowAzDeg * DEG2RAD;
      hourEastM = sHour.visible ? hLen * Math.sin(hRad) : 0;
      hourNorthM = sHour.visible ? hLen * Math.cos(hRad) : 0;
      hourAltDeg = sHour.altDeg;
      hourVisible = sHour.visible;
    }

    const month = dtNoon.getUTCMonth() + 1;
    const day = dtNoon.getUTCDate();
    const dateLabel = `${String(day).padStart(2, '0')}.${String(month).padStart(2, '0')}`;

    let zodiacMilestone: AnalemmaDailySample['zodiacMilestone'];
    if (d < 365) {
      const ingress = ZODIAC_INGRESS_DATES.find(
        (z) => z.month === month && z.day === day && !matchedCodes.has(z.code)
      );
      if (ingress) {
        matchedCodes.add(ingress.code);
        zodiacMilestone = {
          code: ingress.code,
          symbol: ingress.symbol,
          name: ingress.name,
          shortDate: dateLabel,
        };
      }
    }

    results.push({
      dayIndex: d,
      month,
      day,
      dateLabel,
      eotMinutes,
      decDeg: sNoon.decDeg,
      noonAltDeg: sNoon.altDeg,
      noonAzDeg: sNoon.azDeg,
      noonVisible: sNoon.visible,
      noonEastM,
      noonNorthM,
      hourEastM,
      hourNorthM,
      hourAltDeg,
      hourVisible,
      zodiacMilestone,
    });
  }

  return results;
}

/**
 * Moduł 3: Oblicza 24-godzinny dookolny obieg cienia 360° na Antarktydzie.
 */
export function computeAntarcticPolarSweep(
  year: number,
  month: number,
  day: number,
  antarcticLatDeg: number,
  obsLonDeg = 0,
  poleHeightM = 1.5
): {
  samples: AntarcticSweepPoint[];
  minAltDeg: number;
  maxAltDeg: number;
  minShadowM: number;
  maxShadowM: number;
  isFull360PolarDay: boolean;
} {
  const steps = 144;
  const samples: AntarcticSweepPoint[] = [];
  let minAltDeg = 90;
  let maxAltDeg = -90;
  let minShadowM = 999;
  let maxShadowM = 0;

  for (let i = 0; i <= steps; i++) {
    const hourUtc = (i / steps) * 24;
    const dt = new Date(Date.UTC(year, month - 1, day, 0, 0, 0) + hourUtc * 3600_000);
    const s = evalSunTopocentric(dt, antarcticLatDeg, obsLonDeg);
    const lenM = s.shadowPerMeter !== null ? s.shadowPerMeter * poleHeightM : 0;
    const shRad = s.shadowAzDeg * DEG2RAD;

    if (s.altDeg < minAltDeg) minAltDeg = s.altDeg;
    if (s.altDeg > maxAltDeg) maxAltDeg = s.altDeg;
    if (s.visible) {
      if (lenM < minShadowM) minShadowM = lenM;
      if (lenM > maxShadowM) maxShadowM = lenM;
    }

    samples.push({
      hourUtc,
      altDeg: s.altDeg,
      azDeg: s.azDeg,
      shadowAzDeg: s.shadowAzDeg,
      shadowLengthM: lenM,
      eastM: s.visible ? lenM * Math.sin(shRad) : 0,
      northM: s.visible ? lenM * Math.cos(shRad) : 0,
      visible: s.visible,
      sunDecDeg: s.decDeg,
      sunGeoLonDeg: s.geoLonDeg,
    });
  }

  return {
    samples,
    minAltDeg,
    maxAltDeg,
    minShadowM: minShadowM > 900 ? 0 : minShadowM,
    maxShadowM,
    isFull360PolarDay: minAltDeg >= SOLAR_TOPO_ALT_THRESHOLD_DEG,
  };
}

/**
 * Moduł 3: Maluje na płótnie (320x320) optyczną mapę oświetlenia dysku ze szczególnym wyróżnieniem
 * kołowego 360-stopniowego pasa dnia polarnego (66,56° Pd. – 90° Pd. w grudniu lub 66,56° Pn. – 90° Pn. w czerwcu),
 * aby na ciemnym oceanie świetlisty korytarz brzegowy wokół całego rantu Antarktydy był od razu czytelny.
 */
export function paintAntarcticPolarOpticalOverlay(
  canvas: HTMLCanvasElement,
  sunGeoLat: number,
  sunGeoLon: number
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const size = canvas.width;
  const half = size * 0.5;
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  const sDecRad = sunGeoLat * DEG2RAD;
  const sinSDec = Math.sin(sDecRad);
  const cosSDec = Math.cos(sDecRad);
  const sLonRad = sunGeoLon * DEG2RAD;
  const sunHorizonSin = Math.sin(SOLAR_HORIZON_GEO_DEG * DEG2RAD);

  // Szerokość graniczna całodobowego pierścienia 360° (dzień przez pełne 24h na każdym południku)
  const reachDeg = 90 - SOLAR_HORIZON_GEO_DEG;
  const southPolarRingLat = -(180 - reachDeg) - sunGeoLat; // ~ -65,7° Pd. w grudniu
  const northPolarRingLat = 180 - reachDeg - sunGeoLat; // ~ +65,7° Pn. w czerwcu

  for (let py = 0; py < size; py++) {
    const dz = (py - half) / half;
    for (let px = 0; px < size; px++) {
      const dx = (px - half) / half;
      const rNorm = Math.hypot(dx, dz);
      const idx = (py * size + px) * 4;
      if (rNorm > 1.0 || rNorm < GLEASON_HOLE_FRAC) {
        data[idx + 3] = 0;
        continue;
      }

      const pLatDeg = 90 - rNorm * 180;
      const pLatRad = pLatDeg * DEG2RAD;
      const sinLat = Math.sin(pLatRad);
      const cosLat = Math.cos(pLatRad);
      const pLonRad = Math.atan2(dx, dz);

      const sinSunAlt = sinLat * sinSDec + cosLat * cosSDec * Math.cos(pLonRad - sLonRad);

      if (sinSunAlt < sunHorizonSin - 0.08) {
        // Strefa głębokiej nocy pod lokalną osią Ascendent–Descendent
        data[idx] = 2;
        data[idx + 1] = 6;
        data[idx + 2] = 20;
        data[idx + 3] = 192;
      } else if (sinSunAlt < sunHorizonSin) {
        // Pas zmierzchu na linii terminatora
        const t = (sunHorizonSin - sinSunAlt) / 0.08;
        data[idx] = 8;
        data[idx + 1] = 16;
        data[idx + 2] = 40;
        data[idx + 3] = Math.round(t * 188);
      } else {
        // Strefa dnia: subtelne rozświetlenie + wyraźny kołowy pierścień 360° dnia polarnego wokół rantu lub Arktyki
        const inSouth360Ring = sunGeoLat < -5 && pLatDeg <= southPolarRingLat;
        const inNorth360Ring = sunGeoLat > 5 && pLatDeg >= northPolarRingLat;

        if (inSouth360Ring || inNorth360Ring) {
          // Kołowy kanał światłowodu 360° — ciepło-złota poświata na całym obwodzie koła
          const altBoost = Math.min(1, Math.max(0, sinSunAlt) * 1.6);
          data[idx] = 251;
          data[idx + 1] = 191;
          data[idx + 2] = 36;
          data[idx + 3] = Math.round(48 + altBoost * 46);
        } else if (sinSunAlt > 0.85) {
          // Ognisko zenitalne bezpośrednio pod Słońcem
          const glow = (sinSunAlt - 0.85) / 0.15;
          data[idx] = 254;
          data[idx + 1] = 240;
          data[idx + 2] = 138;
          data[idx + 3] = Math.round(30 + glow * 62);
        } else {
          data[idx] = 253;
          data[idx + 1] = 224;
          data[idx + 2] = 71;
          data[idx + 3] = Math.round(12 + Math.max(0, sinSunAlt) * 20);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

export function formatHourClock(hourVal: number): string {
  const wrapped = ((hourVal % 24) + 24) % 24;
  const totalMin = Math.round(wrapped * 60) % 1440;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatPolishDeg(val: number, decimals = 1): string {
  return `${val.toFixed(decimals).replace('.', ',')}°`;
}

export function formatPolishNum(val: number, decimals = 2): string {
  return val.toFixed(decimals).replace('.', ',');
}

export function formatCardinalPolish(azDeg: number): string {
  const norm = ((azDeg % 360) + 360) % 360;
  if (norm < 22.5 || norm >= 337.5) return 'Północ';
  if (norm < 67.5) return 'Pn.-Wsch.';
  if (norm < 112.5) return 'Wschód';
  if (norm < 157.5) return 'Pd.-Wsch.';
  if (norm < 202.5) return 'Południe';
  if (norm < 247.5) return 'Pd.-Zach.';
  if (norm < 292.5) return 'Zachód';
  return 'Pn.-Zach.';
}
