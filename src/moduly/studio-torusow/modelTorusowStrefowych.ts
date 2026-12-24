import * as Astronomy from 'astronomy-engine';
import { isDe440KernelReady } from '../../astronomia/jadroDe440';
import {
  buildSpecTimeAndEarthFrame,
  reduceBodyAstrometricAtFrame,
} from '../../astronomia/silnikEfemeryd';
import { HouseCusp, HouseSystem, ZodiacSign } from '../../typy/astrologia';
import { ZODIAC_SIGNS } from '../../narzedzia/rachubaKosmogramu';
import {
  HOURGLASS_APEX_Y as CANONICAL_HOURGLASS_APEX_Y,
  HOURGLASS_NECK_Y as CANONICAL_HOURGLASS_NECK_Y,
  R_SPINDLE_THROAT as CANONICAL_R_SPINDLE_THROAT,
  SPINDLE_POLARIS_APEX_Y as CANONICAL_SPINDLE_POLARIS_APEX_Y,
  SPINDLE_TORUS_MAJOR_R as CANONICAL_SPINDLE_TORUS_MAJOR_R,
  SPINDLE_TORUS_TUBE_R as CANONICAL_SPINDLE_TORUS_TUBE_R,
  evalUpperPurpleHyperbolaChaliceRadius,
} from '../../narzedzia/wysokosciLeja';
import { GLEASON_HOLE_FRAC, GLEASON_MAX_RADIUS_KM } from '../../narzedzia/teksturaDyskuZiemi';

// 1. KANONICZNE STAŁE PRZESTRZENNE I ASTRONOMICZNE NA TARCZY ZIEMI (SKALA 8,50)
export const R_EARTH_DISK = 8.5;
export const KM_PER_DISK_UNIT = GLEASON_MAX_RADIUS_KM / R_EARTH_DISK;
export const R_OPEN_NORTH_EYE = GLEASON_HOLE_FRAC * R_EARTH_DISK;

export const OBLIQUITY_J2000_DEG = 23.4392911;
export const LUNAR_INCLINATION_DEG = 5.145396;
export const LUNAR_MAX_DEC_DEG = OBLIQUITY_J2000_DEG + LUNAR_INCLINATION_DEG;

export const R_ARCTIC_CIRCLE = 1.107;
export const R_SPINDLE_THROAT = CANONICAL_R_SPINDLE_THROAT;
export const R_TROPIC_CANCER = 3.143;
export const R_EQUATOR_CIRCLE = 4.25;
export const R_TROPIC_CAPRICORN = 5.357;
export const R_ANTARCTIC_CIRCLE = 7.393;

export const HOURGLASS_NECK_Y = CANONICAL_HOURGLASS_NECK_Y;
export const SPINDLE_POLARIS_APEX_Y = CANONICAL_SPINDLE_POLARIS_APEX_Y;
export const HOURGLASS_APEX_Y = CANONICAL_HOURGLASS_APEX_Y;
export const HOURGLASS_HORN_FLARE_EXP = 1.55;
export const R_HOROSCOPE_IN = 17.0;

export const LAT_POLAR_CIRCLE_DEG = 66.56;
export const LAT_TROPIC_DEG = 23.44;
export const THRESHOLD_PROXIMITY_DEG = 1.25;

export const SPINDLE_TORUS_MAJOR_R = CANONICAL_SPINDLE_TORUS_MAJOR_R;
export const SPINDLE_TORUS_TUBE_R = CANONICAL_SPINDLE_TORUS_TUBE_R;

export const SUN_SUMMER_PEAK_Y = 3.88;
export const SUN_EQUINOX_MID_Y = 2.4;
export const SUN_WINTER_LOW_Y = 0.92;
export const MOON_HEIGHT_RATIO_DEFAULT = 0.55;

export const STORAGE_KEY_ZONAL_TORUSES = 'flat_toroidal_zonal_toruses_r850_v3';

export const STOKES_TROPOPAUSE_Y = 0.68;
export const STOKES_SCALE_HEIGHT_Y = 0.55;
export const STOKES_DENSITY_HEIGHT_Y = 0.85;

export const R_FERREL_POLAR_N = (30 / 180) * R_EARTH_DISK;
export const R_HADLEY_FERREL_N = (60 / 180) * R_EARTH_DISK;
export const R_HADLEY_FERREL_S = (120 / 180) * R_EARTH_DISK;
export const R_FERREL_POLAR_S = (150 / 180) * R_EARTH_DISK;

// 2. SZEŚĆ PRZECIWBIEŻNYCH KOMÓREK CYRKULACJI STOKESA (3+3) I POWŁOKI GŁÓWNE
export type SurfaceZonalTorusId =
  | 'polar_north'
  | 'ferrel_north'
  | 'hadley_north'
  | 'hadley_south'
  | 'ferrel_south'
  | 'polar_south';

export type ZonalTorusId = SurfaceZonalTorusId;

export type ZonalTorusShellId =
  | SurfaceZonalTorusId
  | 'golden_intertropical'
  | 'turquoise_earth_torus'
  | 'dome_polar_upper'
  | 'dome_polar_lower';

export type ZonalTorusFamilyId =
  | 'zonal_wind_cells'
  | 'golden_intertropical'
  | 'turquoise_main'
  | 'stacked_polar_domes';

export const SURFACE_ZONAL_TORUS_IDS: readonly SurfaceZonalTorusId[] = [
  'polar_north',
  'ferrel_north',
  'hadley_north',
  'hadley_south',
  'ferrel_south',
  'polar_south',
];

export const ALL_ZONAL_TORUS_SHELL_IDS: readonly ZonalTorusShellId[] = [
  'polar_north',
  'ferrel_north',
  'hadley_north',
  'hadley_south',
  'ferrel_south',
  'polar_south',
  'golden_intertropical',
  'turquoise_earth_torus',
  'dome_polar_upper',
  'dome_polar_lower',
];

export const ALL_ZONAL_TORUS_FAMILY_IDS: readonly ZonalTorusFamilyId[] = [
  'zonal_wind_cells',
  'golden_intertropical',
  'turquoise_main',
  'stacked_polar_domes',
];

export const SURFACE_ZONAL_BOUNDARY_RADII: readonly number[] = [
  0.0,
  R_FERREL_POLAR_N,
  R_HADLEY_FERREL_N,
  R_EQUATOR_CIRCLE,
  R_HADLEY_FERREL_S,
  R_FERREL_POLAR_S,
  R_EARTH_DISK,
];

export interface ZonalTorusShellSpec {
  id: ZonalTorusShellId;
  family: ZonalTorusFamilyId;
  isSurfaceZonal: boolean;
  namePl: string;
  shortNamePl: string;
  latSpanPl: string;
  roleSummaryPl: string;
  windSummaryPl: string;
  rInner: number;
  rOuter: number;
  majorR: number;
  tubeR: number;
  tubeY: number;
  astronomicalTubeR: number;
  posY: number;
  defaultOpacity: number;
  colorHex: string;
  textClass: string;
  accentClass: string;
  badgeClass: string;
}

function makeSurfaceWindCellBounds(index: 0 | 1 | 2 | 3 | 4 | 5): {
  rInner: number;
  rOuter: number;
  majorR: number;
  tubeR: number;
  tubeY: number;
  astronomicalTubeR: number;
  posY: number;
} {
  const rInner = SURFACE_ZONAL_BOUNDARY_RADII[index];
  const rOuter = SURFACE_ZONAL_BOUNDARY_RADII[index + 1];
  const tubeR = (rOuter - rInner) * 0.5;
  const tubeY = STOKES_TROPOPAUSE_Y * 0.5;
  return {
    rInner,
    rOuter,
    majorR: (rInner + rOuter) * 0.5,
    tubeR,
    tubeY,
    astronomicalTubeR: Number(tubeR.toFixed(4)),
    posY: tubeY,
  };
}

const B_POLAR_N = makeSurfaceWindCellBounds(0);
const B_FERREL_N = makeSurfaceWindCellBounds(1);
const B_HADLEY_N = makeSurfaceWindCellBounds(2);
const B_HADLEY_S = makeSurfaceWindCellBounds(3);
const B_FERREL_S = makeSurfaceWindCellBounds(4);
const B_POLAR_S = makeSurfaceWindCellBounds(5);

const B_GOLDEN_SOLAR = {
  rInner: R_TROPIC_CANCER,
  rOuter: R_TROPIC_CAPRICORN,
  majorR: R_EQUATOR_CIRCLE,
  tubeR: (R_TROPIC_CAPRICORN - R_TROPIC_CANCER) * 0.5,
  tubeY: (R_TROPIC_CAPRICORN - R_TROPIC_CANCER) * 0.5,
  astronomicalTubeR: 1.1069,
  posY: 0.0,
};

export const ZONAL_TORUS_SHELL_DEFS: Record<ZonalTorusShellId, ZonalTorusShellSpec> = {
  polar_north: {
    id: 'polar_north',
    family: 'zonal_wind_cells',
    isSurfaceZonal: true,
    namePl: '1. Komórka Polarna Północna',
    shortNamePl: 'Polarna Pn.',
    latSpanPl: '90° Pn. – 60° Pn. (± przesunięcie ITCZ)',
    roleSummaryPl:
      'Północna komórka okołobiegunowa: osiadanie nad Okiem Północy, spływ wiatrów wschodnich przy ziemi i wspólne wznoszenie na froncie polarnym (~60° Pn.) z komórką Ferrela.',
    windSummaryPl: 'Wiatry wschodnie podbiegunowe (obieg 3D: dół N→S, góra S→N)',
    ...B_POLAR_N,
    defaultOpacity: 0.24,
    colorHex: '#38bdf8',
    textClass: 'text-sky-300',
    accentClass: 'accent-sky-400',
    badgeClass: 'bg-sky-500/20 border-sky-400/70 text-sky-200',
  },
  ferrel_north: {
    id: 'ferrel_north',
    family: 'zonal_wind_cells',
    isSurfaceZonal: true,
    namePl: '2. Komórka Ferrela Północna',
    shortNamePl: 'Ferrela Pn.',
    latSpanPl: '60° Pn. – 30° Pn. (± przesunięcie ITCZ)',
    roleSummaryPl:
      'Przeciwbieżna komórka umiarkowana półkuli północnej: osiadanie w wyżu podzwrotnikowym (~30° Pn.), przyziemne wiatry zachodnie ku północy i wznoszenie na froncie polarnym (~60° Pn.).',
    windSummaryPl: 'Północne wiatry zachodnie (obieg 3D: dół S→N, góra N→S)',
    ...B_FERREL_N,
    defaultOpacity: 0.22,
    colorHex: '#22d3ee',
    textClass: 'text-cyan-300',
    accentClass: 'accent-cyan-400',
    badgeClass: 'bg-cyan-500/20 border-cyan-400/70 text-cyan-200',
  },
  hadley_north: {
    id: 'hadley_north',
    family: 'zonal_wind_cells',
    isSurfaceZonal: true,
    namePl: '3. Komórka Hadleya Północna',
    shortNamePl: 'Hadleya Pn.',
    latSpanPl: '30° Pn. – Równik Cieplny ITCZ(t)',
    roleSummaryPl:
      'Północna komórka pasatowa: osiadanie na ~30° Pn., przyziemny spływ pasatów północno-wschodnich do komina konwekcyjnego ITCZ oraz górny powrót antypasatów ku północy.',
    windSummaryPl: 'Pasaty północno-wschodnie (obieg 3D: dół N→ITCZ, góra ITCZ→N)',
    ...B_HADLEY_N,
    defaultOpacity: 0.26,
    colorHex: '#facc15',
    textClass: 'text-yellow-300',
    accentClass: 'accent-yellow-400',
    badgeClass: 'bg-yellow-500/20 border-yellow-400/70 text-yellow-200',
  },
  hadley_south: {
    id: 'hadley_south',
    family: 'zonal_wind_cells',
    isSurfaceZonal: true,
    namePl: '4. Komórka Hadleya Południowa',
    shortNamePl: 'Hadleya Pd.',
    latSpanPl: 'Równik Cieplny ITCZ(t) – 30° Pd.',
    roleSummaryPl:
      'Południowa komórka pasatowa sprzężona przeciwbieżnie w kominie ITCZ z komórką północną: pasaty południowo-wschodnie przy ziemi ku ITCZ i górny odpływ ku wyżowi ~30° Pd.',
    windSummaryPl: 'Pasaty południowo-wschodnie (obieg 3D: dół S→ITCZ, góra ITCZ→S)',
    ...B_HADLEY_S,
    defaultOpacity: 0.26,
    colorHex: '#f59e0b',
    textClass: 'text-amber-300',
    accentClass: 'accent-amber-400',
    badgeClass: 'bg-amber-500/25 border-amber-400/80 text-amber-200',
  },
  ferrel_south: {
    id: 'ferrel_south',
    family: 'zonal_wind_cells',
    isSurfaceZonal: true,
    namePl: '5. Komórka Ferrela Południowa',
    shortNamePl: 'Ferrela Pd.',
    latSpanPl: '30° Pd. – 60° Pd. (± przesunięcie ITCZ)',
    roleSummaryPl:
      'Południowa komórka umiarkowana („ryczące czterdziestki”): wspólne osiadanie z komórką Hadleya na ~30° Pd., silne wiatry zachodnie ku południu i wznoszenie w bruździe ~60° Pd.',
    windSummaryPl: 'Południowe wiatry zachodnie (obieg 3D: dół N→S, góra S→N)',
    ...B_FERREL_S,
    defaultOpacity: 0.22,
    colorHex: '#34d399',
    textClass: 'text-emerald-300',
    accentClass: 'accent-emerald-400',
    badgeClass: 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200',
  },
  polar_south: {
    id: 'polar_south',
    family: 'zonal_wind_cells',
    isSurfaceZonal: true,
    namePl: '6. Komórka Polarna Południowa',
    shortNamePl: 'Polarna Pd.',
    latSpanPl: '60° Pd. – 90° Pd. (Korona Antarktydy)',
    roleSummaryPl:
      'Zewnętrzna komórka antarktyczna: osiadanie nad lodową Koroną Antarktydy, przyziemny spływ wiatrów wschodnich ku ~60° Pd. oraz wspólne wznoszenie na froncie subantarktycznym.',
    windSummaryPl: 'Wiatry wschodnie Antarktydy (obieg 3D: dół S→N, góra N→S)',
    ...B_POLAR_S,
    defaultOpacity: 0.24,
    colorHex: '#c084fc',
    textClass: 'text-purple-300',
    accentClass: 'accent-purple-400',
    badgeClass: 'bg-purple-500/20 border-purple-400/70 text-purple-200',
  },
  golden_intertropical: {
    id: 'golden_intertropical',
    family: 'golden_intertropical',
    isSurfaceZonal: false,
    namePl: 'Złoty Słoneczny Torus Międzyzwrotnikowy',
    shortNamePl: 'Złoty Słoneczny',
    latSpanPl: '23,44° Pn. – 0° – 23,44° Pd.',
    roleSummaryPl:
      'Radiacyjny korytarz rocznej wędrówki Słońca (zakotwiczony w Sercu Ziemi) między Zwrotnikiem Raka a Zwrotnikiem Koziorożca, napędzający obie komórki Hadleya i przeskoki Werteksu.',
    windSummaryPl: 'Silnik termiczny zasilający komin konwekcyjny ITCZ obu komórek Hadleya',
    ...B_GOLDEN_SOLAR,
    defaultOpacity: 0.32,
    colorHex: '#f59e0b',
    textClass: 'text-amber-300',
    accentClass: 'accent-amber-400',
    badgeClass: 'bg-amber-500/25 border-amber-400/80 text-amber-200',
  },
  turquoise_earth_torus: {
    id: 'turquoise_earth_torus',
    family: 'turquoise_main',
    isSurfaceZonal: false,
    namePl: 'Turkusowy Torus Magnetyczny Dysku',
    shortNamePl: 'Turkusowy Główny',
    latSpanPl: '90° Pn. – 0° – 90° Pd.',
    roleSummaryPl:
      'Główny współosiowy torus rogowy pola magnetycznego obejmujący całą Płaszczyznę Bezwładności dysku Ziemi od Oka Północy po obrzeże Antarktydy.',
    windSummaryPl: 'Globalna cyrkulacja pola magnetycznego tarczy Ziemi',
    rInner: 0.0,
    rOuter: R_EARTH_DISK,
    majorR: R_EQUATOR_CIRCLE,
    tubeR: R_EQUATOR_CIRCLE,
    tubeY: R_EQUATOR_CIRCLE,
    astronomicalTubeR: R_EQUATOR_CIRCLE,
    posY: 0.0,
    defaultOpacity: 0.22,
    colorHex: '#14b8a6',
    textClass: 'text-emerald-300',
    accentClass: 'accent-emerald-400',
    badgeClass: 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200',
  },
  dome_polar_upper: {
    id: 'dome_polar_upper',
    family: 'stacked_polar_domes',
    isSurfaceZonal: false,
    namePl: 'Górna Kopuła Biegunowa',
    shortNamePl: 'Kopuła Górna',
    latSpanPl: 'Sklepienie górne spoczywające płasko na dysku Ziemi',
    roleSummaryPl:
      'Górny torus rogowy przesunięty w pionie tak, że jego dolna płaszczyzna styczna spoczywa płasko na tarczy Ziemi, a centralny róg wnika w Otwarte Oko Północy.',
    windSummaryPl: 'Górna komora wirowa nad Płaszczyzną Bezwładności',
    rInner: 0.0,
    rOuter: R_EARTH_DISK,
    majorR: R_EQUATOR_CIRCLE,
    tubeR: R_EQUATOR_CIRCLE,
    tubeY: R_EQUATOR_CIRCLE,
    astronomicalTubeR: R_EQUATOR_CIRCLE,
    posY: R_EQUATOR_CIRCLE,
    defaultOpacity: 0.24,
    colorHex: '#f43f5e',
    textClass: 'text-rose-300',
    accentClass: 'accent-rose-400',
    badgeClass: 'bg-rose-500/20 border-rose-400/70 text-rose-200',
  },
  dome_polar_lower: {
    id: 'dome_polar_lower',
    family: 'stacked_polar_domes',
    isSurfaceZonal: false,
    namePl: 'Dolna Kopuła Biegunowa',
    shortNamePl: 'Kopuła Dolna',
    latSpanPl: 'Przeciwsklepienie dolne pod Płaszczyzną Bezwładności',
    roleSummaryPl:
      'Symetryczny dolny torus rogowy pod tarczą Ziemi, stykający się płasko z górną kopułą w Płaszczyźnie Bezwładności i ogniskujący bieg ku Polaris Australis.',
    windSummaryPl: 'Dolna fala oporu pod tarczą Ziemi w leju',
    rInner: 0.0,
    rOuter: R_EARTH_DISK,
    majorR: R_EQUATOR_CIRCLE,
    tubeR: R_EQUATOR_CIRCLE,
    tubeY: R_EQUATOR_CIRCLE,
    astronomicalTubeR: R_EQUATOR_CIRCLE,
    posY: -R_EQUATOR_CIRCLE,
    defaultOpacity: 0.22,
    colorHex: '#3b82f6',
    textClass: 'text-blue-300',
    accentClass: 'accent-blue-400',
    badgeClass: 'bg-blue-500/20 border-blue-400/70 text-blue-200',
  },
};

export const ZONAL_TORUS_SHELL_LIST: readonly ZonalTorusShellSpec[] = ALL_ZONAL_TORUS_SHELL_IDS.map(
  (id) => ZONAL_TORUS_SHELL_DEFS[id]
);

export interface SurfaceZonalContinuityReport {
  valid: boolean;
  shellCount: number;
  maxBoundaryError: number;
  totalRadialSpan: number;
}

const DEFAULT_SURFACE_ZONAL_SHELLS: readonly ZonalTorusShellSpec[] = SURFACE_ZONAL_TORUS_IDS.map(
  (id) => ZONAL_TORUS_SHELL_DEFS[id]
);

function isSafeFiniteShellMetric(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e100;
}

function isValidShellElement(sh: unknown): sh is ZonalTorusShellSpec {
  if (!sh || typeof sh !== 'object') return false;
  const cand = sh as Partial<ZonalTorusShellSpec>;
  return (
    isSafeFiniteShellMetric(cand.rInner) &&
    isSafeFiniteShellMetric(cand.rOuter) &&
    isSafeFiniteShellMetric(cand.majorR) &&
    isSafeFiniteShellMetric(cand.tubeR) &&
    isSafeFiniteShellMetric(cand.tubeY) &&
    isSafeFiniteShellMetric(cand.astronomicalTubeR) &&
    isSafeFiniteShellMetric(cand.posY) &&
    cand.tubeR > 0 &&
    cand.tubeY > 0 &&
    cand.rOuter > cand.rInner
  );
}

export function verifySurfaceZonalTorusesContinuity(
  shells: readonly ZonalTorusShellSpec[] = DEFAULT_SURFACE_ZONAL_SHELLS
): SurfaceZonalContinuityReport {
  if (!Array.isArray(shells) || shells.length === 0) {
    return {
      valid: false,
      shellCount: 0,
      maxBoundaryError: R_EARTH_DISK,
      totalRadialSpan: 0,
    };
  }

  let maxErr = 0;
  let totalSpan = 0;
  let allValidElements = true;
  for (let i = 0; i < shells.length; i++) {
    if (!isValidShellElement(shells[i])) {
      allValidElements = false;
      maxErr = Math.max(maxErr, R_EARTH_DISK);
    }
  }

  let exactNeighbors =
    allValidElements &&
    shells.length === 6 &&
    shells[0].rInner === 0 &&
    shells[5].rOuter === R_EARTH_DISK;

  for (let i = 0; i < shells.length; i++) {
    const sh = shells[i];
    if (!isValidShellElement(sh)) {
      exactNeighbors = false;
      continue;
    }
    const innerErr = Math.abs(sh.majorR - sh.tubeR - sh.rInner);
    const outerErr = Math.abs(sh.majorR + sh.tubeR - sh.rOuter);
    const groundTangentErr = Math.abs(sh.posY - sh.tubeY);
    if (
      Number.isFinite(innerErr) &&
      Number.isFinite(outerErr) &&
      Number.isFinite(groundTangentErr)
    ) {
      maxErr = Math.max(maxErr, innerErr, outerErr, groundTangentErr);
    } else {
      exactNeighbors = false;
      maxErr = Math.max(maxErr, R_EARTH_DISK);
    }
    const nextTotalSpan = totalSpan + 2 * sh.tubeR;
    if (Number.isFinite(nextTotalSpan)) {
      totalSpan = nextTotalSpan;
    } else {
      exactNeighbors = false;
      maxErr = Math.max(maxErr, R_EARTH_DISK);
    }

    if (i < shells.length - 1) {
      const nextSh = shells[i + 1];
      if (!isValidShellElement(nextSh)) {
        exactNeighbors = false;
        maxErr = Math.max(maxErr, R_EARTH_DISK);
      } else {
        const gap = Math.abs(sh.rOuter - nextSh.rInner);
        if (Number.isFinite(gap)) {
          maxErr = Math.max(maxErr, gap);
        } else {
          exactNeighbors = false;
          maxErr = Math.max(maxErr, R_EARTH_DISK);
        }
        if (Math.abs(sh.rOuter - nextSh.rInner) > 1e-12) {
          exactNeighbors = false;
        }
      }
    }
  }

  const rawSpanErr = Math.abs(totalSpan - R_EARTH_DISK);
  const spanErr = Number.isFinite(rawSpanErr) ? rawSpanErr : R_EARTH_DISK;
  const safeMaxErr = Number.isFinite(maxErr) ? Math.max(maxErr, spanErr) : R_EARTH_DISK;
  const safeTotalSpan = Number.isFinite(totalSpan) ? totalSpan : 0;

  return {
    valid: allValidElements && exactNeighbors && safeMaxErr < 1e-12,
    shellCount: shells.length,
    maxBoundaryError: safeMaxErr,
    totalRadialSpan: safeTotalSpan,
  };
}

// 3. WYBIÓRCZE WIDOKI TEMATYCZNE
export type ZonalThematicPresetId =
  | 'main-spindle'
  | 'golden-seasons'
  | 'winds-houses'
  | 'polar-domes';

export interface ZonalThematicPresetSpec {
  id: ZonalThematicPresetId;
  testId: string;
  labelPl: string;
  shortLabelPl: string;
  subtitlePl: string;
  activeShellIds: readonly ZonalTorusShellId[];
  showDielectricSpindle: boolean;
  showFunnelPlanets: boolean;
  showFallingDiskDrag: boolean;
  showWindStreamlines: boolean;
  showDayNightOverlay: boolean;
  showOzonosphere: boolean;
  showCurvedRays: boolean;
  showShadowProjection: boolean;
  cameraTarget: readonly [number, number, number];
  cameraPosition: readonly [number, number, number];
}

export const ZONAL_THEMATIC_PRESETS: readonly ZonalThematicPresetSpec[] = [
  {
    id: 'main-spindle',
    testId: 'zonal-preset-main-spindle',
    labelPl: 'Pole Główne i Wrzeciono',
    shortLabelPl: 'Pole i Wrzeciono',
    subtitlePl:
      'Turkusowy torus główny, złoty korytarz międzyzwrotnikowy, pionowe wrzeciono dielektryczne z przewężeniem Ceres oraz planety górnego leja.',
    activeShellIds: ['turquoise_earth_torus', 'golden_intertropical'],
    showDielectricSpindle: true,
    showFunnelPlanets: true,
    showFallingDiskDrag: false,
    showWindStreamlines: false,
    showDayNightOverlay: true,
    showOzonosphere: false,
    showCurvedRays: false,
    showShadowProjection: false,
    cameraTarget: [0, 2.4, 0],
    cameraPosition: [0, 16.2, 48.0],
  },
  {
    id: 'golden-seasons',
    testId: 'zonal-preset-golden-seasons',
    labelPl: 'Złoty Torus Pór Roku',
    shortLabelPl: 'Złoty Torus',
    subtitlePl:
      'Zbliżenie na Złoty Słoneczny Torus Międzyzwrotnikowy, roczną wędrówkę Słońca i Księżyca, zbieżność pasatów oraz krzywoliniowy bieg promieni.',
    activeShellIds: ['golden_intertropical'],
    showDielectricSpindle: false,
    showFunnelPlanets: false,
    showFallingDiskDrag: false,
    showWindStreamlines: true,
    showDayNightOverlay: true,
    showOzonosphere: true,
    showCurvedRays: true,
    showShadowProjection: true,
    cameraTarget: [0, 0.7, 0],
    cameraPosition: [0, 12.2, 19.2],
  },
  {
    id: 'winds-houses',
    testId: 'zonal-preset-winds-houses',
    labelPl: 'Komórki Wiatrów i Domy',
    shortLabelPl: 'Wiatry i Domy',
    subtitlePl:
      'Sześć przeciwbieżnych komórek cyrkulacji Stokesa (3+3) z kominem ITCZ na dysku Ziemi oraz żywymi progami osi i domów kosmogramu.',
    activeShellIds: [
      'polar_north',
      'ferrel_north',
      'hadley_north',
      'hadley_south',
      'ferrel_south',
      'polar_south',
    ],
    showDielectricSpindle: false,
    showFunnelPlanets: false,
    showFallingDiskDrag: false,
    showWindStreamlines: true,
    showDayNightOverlay: false,
    showOzonosphere: false,
    showCurvedRays: false,
    showShadowProjection: false,
    cameraTarget: [0, 0.4, 0],
    cameraPosition: [0, 12.8, 18.2],
  },
  {
    id: 'polar-domes',
    testId: 'zonal-preset-polar-domes',
    labelPl: 'Kopuły Biegunowe i Lej',
    shortLabelPl: 'Kopuły i Lej',
    subtitlePl:
      'Górna i dolna kopuła biegunowa stykające się płasko na tarczy Ziemi wraz z ósemkowymi strugami opadającego dysku oraz parą gwiazd biegunowych.',
    activeShellIds: ['dome_polar_upper', 'dome_polar_lower'],
    showDielectricSpindle: true,
    showFunnelPlanets: true,
    showFallingDiskDrag: true,
    showWindStreamlines: false,
    showDayNightOverlay: false,
    showOzonosphere: false,
    showCurvedRays: false,
    showShadowProjection: false,
    cameraTarget: [0, 0.0, 0],
    cameraPosition: [0, 13.5, 42.0],
  },
];

export const ZONAL_THEMATIC_PRESET_MAP: Record<ZonalThematicPresetId, ZonalThematicPresetSpec> = {
  'main-spindle': ZONAL_THEMATIC_PRESETS[0],
  'golden-seasons': ZONAL_THEMATIC_PRESETS[1],
  'winds-houses': ZONAL_THEMATIC_PRESETS[2],
  'polar-domes': ZONAL_THEMATIC_PRESETS[3],
};

export interface SelectivePresetsInvariantReport {
  valid: boolean;
  totalShells: number;
  totalFamilies: number;
  perPresetCounts: Array<{
    presetId: ZonalThematicPresetId;
    activeShellCount: number;
    activeFamilyCount: number;
  }>;
}

export function verifySelectivePresetsInvariant(
  presets: readonly ZonalThematicPresetSpec[] = ZONAL_THEMATIC_PRESETS
): SelectivePresetsInvariantReport {
  const totalShells = ALL_ZONAL_TORUS_SHELL_IDS.length;
  const totalFamilies = ALL_ZONAL_TORUS_FAMILY_IDS.length;
  if (!Array.isArray(presets) || presets.length === 0) {
    return {
      valid: false,
      totalShells,
      totalFamilies,
      perPresetCounts: [],
    };
  }

  let valid = presets.length >= 4;

  const perPresetCounts = presets.map((preset) => {
    if (!preset || typeof preset !== 'object') {
      valid = false;
      return {
        presetId: 'main-spindle' as ZonalThematicPresetId,
        activeShellCount: 0,
        activeFamilyCount: 0,
      };
    }

    const rawId: unknown = (preset as { id?: unknown }).id;
    const hasValidId = typeof rawId === 'string' && rawId.length > 0;
    if (!hasValidId) {
      valid = false;
    }
    const safePresetId: ZonalThematicPresetId = hasValidId
      ? (rawId as ZonalThematicPresetId)
      : 'main-spindle';

    const rawActiveShellIds: unknown = (preset as { activeShellIds?: unknown }).activeShellIds;
    const uniqueShells = new Set<ZonalTorusShellId>();
    if (!Array.isArray(rawActiveShellIds)) {
      valid = false;
    } else {
      for (let i = 0; i < rawActiveShellIds.length; i++) {
        const candidateId: unknown = rawActiveShellIds[i];
        if (
          typeof candidateId === 'string' &&
          Object.prototype.hasOwnProperty.call(ZONAL_TORUS_SHELL_DEFS, candidateId)
        ) {
          uniqueShells.add(candidateId as ZonalTorusShellId);
        } else {
          valid = false;
        }
      }
    }

    const uniqueFamilies = new Set<ZonalTorusFamilyId>();
    uniqueShells.forEach((shellId) => {
      const def = ZONAL_TORUS_SHELL_DEFS[shellId];
      if (def) uniqueFamilies.add(def.family);
    });

    const activeShellCount = uniqueShells.size;
    const activeFamilyCount = uniqueFamilies.size;
    if (
      activeShellCount <= 0 ||
      activeShellCount >= totalShells ||
      activeFamilyCount <= 0 ||
      activeFamilyCount >= totalFamilies
    ) {
      valid = false;
    }
    return {
      presetId: safePresetId,
      activeShellCount,
      activeFamilyCount,
    };
  });

  return {
    valid,
    totalShells,
    totalFamilies,
    perPresetCounts,
  };
}

// 4. GEOMETRIA WRZECIONA, PRZEWĘŻENIA CERES, KIELICHA PLANET I STRUG OPADANIA
export interface CanonicalFunnelPlanetSpec {
  id: 'Mars' | 'Ceres' | 'Jupiter' | 'Saturn' | 'Chiron' | 'Uranus' | 'Neptune' | 'Pluto';
  namePl: string;
  symbol: string;
  colorHex: string;
  baseY: number;
  decSwing: number;
  sphereRadius: number;
  isThroatRelay?: boolean;
  hasPlanetaryRing?: boolean;
}

export const CANONICAL_FUNNEL_PLANETS: readonly CanonicalFunnelPlanetSpec[] = [
  { id: 'Mars', namePl: 'Mars', symbol: '♂', colorHex: '#f87171', baseY: 14.1, decSwing: 0.32, sphereRadius: 0.16 },
  { id: 'Ceres', namePl: 'Ceres', symbol: '⚳', colorHex: '#f59e0b', baseY: 15.0, decSwing: 0.0, sphereRadius: 0.17, isThroatRelay: true },
  { id: 'Jupiter', namePl: 'Jowisz', symbol: '♃', colorHex: '#fb923c', baseY: 15.8, decSwing: 0.2, sphereRadius: 0.25 },
  { id: 'Saturn', namePl: 'Saturn', symbol: '♄', colorHex: '#facc15', baseY: 16.6, decSwing: 0.2, sphereRadius: 0.22, hasPlanetaryRing: true },
  { id: 'Chiron', namePl: 'Chiron', symbol: '⚷', colorHex: '#2dd4bf', baseY: 17.4, decSwing: 0.2, sphereRadius: 0.14 },
  { id: 'Uranus', namePl: 'Uran', symbol: '♅', colorHex: '#38bdf8', baseY: 18.2, decSwing: 0.2, sphereRadius: 0.19 },
  { id: 'Neptune', namePl: 'Neptun', symbol: '♆', colorHex: '#818cf8', baseY: 19.0, decSwing: 0.2, sphereRadius: 0.19 },
  { id: 'Pluto', namePl: 'Pluton', symbol: '♇', colorHex: '#c084fc', baseY: 19.7, decSwing: 0.2, sphereRadius: 0.14 },
];


export function evalSpindleVesicaRadius(y: number): number {
  if (!Number.isFinite(y)) return 0;
  const radicand = SPINDLE_TORUS_TUBE_R * SPINDLE_TORUS_TUBE_R - y * y;
  if (radicand <= 0) return 0;
  return Math.max(0, Math.sqrt(radicand) - SPINDLE_TORUS_MAJOR_R);
}

export function getCoaxialFunnelRadiusAtY(y: number): number {
  if (typeof y !== 'number' || Number.isNaN(y)) return R_EARTH_DISK;
  const absY = Math.abs(y);
  if (Math.abs(absY - HOURGLASS_NECK_Y) < 1e-9) {
    return R_SPINDLE_THROAT;
  }
  if (absY < HOURGLASS_NECK_Y) {
    return Math.max(R_SPINDLE_THROAT, evalSpindleVesicaRadius(absY));
  }
  return evalUpperPurpleHyperbolaChaliceRadius(absY);
}

/**
 * Ósemkowy profil południkowy strugi oporu ośrodka dla tarczy zjeżdżającej w głąb leja:
 * sprężona fala czołowa pod dyskiem owija obrzeże Antarktydy, wznosi się do przewężenia Ceres
 * i spływa z powrotem wzdłuż osi północnej ku Otwartemu Oku Północy.
 */
export const FALLING_DISK_FIGURE8_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [0.04, -0.08],
  [0.24, -2.35],
  [3.85, -4.85],
  [7.55, -2.55],
  [8.78, 0.0],
  [9.05, 4.35],
  [5.45, 9.85],
  [R_SPINDLE_THROAT, HOURGLASS_NECK_Y],
  [0.22, 9.2],
  [0.04, 0.08],
];

export function evalFallingDiskFigure8Profile(tNorm: number): { r: number; y: number } {
  const safeT = Number.isFinite(tNorm) ? tNorm : 0;
  const clamped = Math.max(0, Math.min(1, safeT));
  const segCount = FALLING_DISK_FIGURE8_ANCHORS.length - 1;
  const scaled = clamped * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const smoothT = localT * localT * (3 - 2 * localT);

  const p0 = FALLING_DISK_FIGURE8_ANCHORS[Math.max(0, idx - 1)];
  const p1 = FALLING_DISK_FIGURE8_ANCHORS[idx];
  const p2 = FALLING_DISK_FIGURE8_ANCHORS[idx + 1];
  const p3 = FALLING_DISK_FIGURE8_ANCHORS[Math.min(segCount, idx + 2)];

  // Gładka interpolacja Catmull-Rom gwarantująca ciągłość stycznej wzdłuż całej ósemki
  const t = localT;
  const t2 = t * t;
  const t3 = t2 * t;
  const catmull = (a: number, b: number, c: number, d: number) =>
    0.5 *
    (2 * b +
      (-a + c) * t +
      (2 * a - 5 * b + 4 * c - d) * t2 +
      (-a + 3 * b - 3 * c + d) * t3);

  const rRaw = catmull(p0[0], p1[0], p2[0], p3[0]);
  const yRaw = catmull(p0[1], p1[1], p2[1], p3[1]);
  const rLin = p1[0] + (p2[0] - p1[0]) * smoothT;
  const yLin = p1[1] + (p2[1] - p1[1]) * smoothT;

  return {
    r: Math.max(R_OPEN_NORTH_EYE, rRaw * 0.75 + rLin * 0.25),
    y: yRaw * 0.75 + yLin * 0.25,
  };
}

// ----------------------------------------------------------------------------
// 5. UKŁAD WSPÓŁRZĘDNYCH DYSKU, PUNKTY OBSERWATORA I PROGI KOSMOGRAMU (F10)
// ----------------------------------------------------------------------------
export type CosmogramThresholdId =
  | 'north_pole_90n'
  | 'arctic_circle_66n'
  | 'tropic_cancer_23n'
  | 'equator_0'
  | 'tropic_capricorn_23s'
  | 'antarctic_circle_66s'
  | 'antarctic_crown_90s';

export interface CanonicalThresholdSpec {
  id: CosmogramThresholdId;
  latDeg: number;
  radiusUnits: number;
  distanceKm: number;
  titlePl: string;
  shortLabelPl: string;
  regimeExplanationPl: string;
}

export interface ZonalObserverPreset {
  id: string;
  testId: string;
  labelPl: string;
  shortLabelPl: string;
  latDeg: number;
  lonDeg: number;
}

export const ZONAL_OBSERVER_PRESETS: readonly ZonalObserverPreset[] = [
  {
    id: 'north_pole',
    testId: 'zonal-lat-preset-north90',
    labelPl: 'Oko Północy (90° Pn.)',
    shortLabelPl: '90° Pn.',
    latDeg: 90.0,
    lonDeg: 0.0,
  },
  {
    id: 'arctic_circle',
    testId: 'zonal-lat-preset-arctic',
    labelPl: 'Koło Podbiegunowe Północne (66,56° Pn.)',
    shortLabelPl: '66,56° Pn.',
    latDeg: 66.56,
    lonDeg: 18.96,
  },
  {
    id: 'warsaw',
    testId: 'zonal-lat-preset-warsaw',
    labelPl: 'Warszawa (52,23° Pn.)',
    shortLabelPl: '52,23° Pn.',
    latDeg: 52.23,
    lonDeg: 21.01,
  },
  {
    id: 'tropic_cancer',
    testId: 'zonal-lat-preset-cancer',
    labelPl: 'Zwrotnik Raka (23,44° Pn.)',
    shortLabelPl: '23,44° Pn.',
    latDeg: 23.44,
    lonDeg: 32.55,
  },
  {
    id: 'equator',
    testId: 'zonal-lat-preset-equator',
    labelPl: 'Równik (0°)',
    shortLabelPl: '0°',
    latDeg: 0.0,
    lonDeg: -78.47,
  },
  {
    id: 'tropic_capricorn',
    testId: 'zonal-lat-preset-capricorn',
    labelPl: 'Zwrotnik Koziorożca (23,44° Pd.)',
    shortLabelPl: '23,44° Pd.',
    latDeg: -23.44,
    lonDeg: 133.88,
  },
  {
    id: 'antarctic_circle',
    testId: 'zonal-lat-preset-antarctic',
    labelPl: 'Koło Podbiegunowe Południowe (66,56° Pd.)',
    shortLabelPl: '66,56° Pd.',
    latDeg: -66.56,
    lonDeg: 0.0,
  },
  {
    id: 'antarctic_crown',
    testId: 'zonal-lat-preset-south90',
    labelPl: 'Korona Antarktydy (90° Pd.)',
    shortLabelPl: '90° Pd.',
    latDeg: -90.0,
    lonDeg: 0.0,
  },
];

export const CANONICAL_COSMOGRAM_THRESHOLDS: readonly CanonicalThresholdSpec[] = [
  {
    id: 'north_pole_90n',
    latDeg: 90.0,
    radiusUnits: 0.0,
    distanceKm: 0,
    titlePl: 'Otwarte Oko Północy (90° Pn.)',
    shortLabelPl: '90° Pn.',
    regimeExplanationPl:
      'Osobliwość osi północnej w centrum tarczy Ziemi. Horyzont obserwatora pokrywa się z równikiem niebieskim, Gwiazda Polarna spoczywa nieruchomo w zenicie górnej gardzieli wrzeciona, a oś Ascendent–Descendent kotwiczy się w punktach równonocy na szlaku Zodiaku przy podziale domów w układzie Regiomontanusa.',
  },
  {
    id: 'arctic_circle_66n',
    latDeg: 66.56,
    radiusUnits: R_ARCTIC_CIRCLE,
    distanceKm: 2606,
    titlePl: 'Koło Podbiegunowe Północne (66,56° Pn.)',
    shortLabelPl: '66,56° Pn.',
    regimeExplanationPl:
      'Styk Torusa Polarnego Północnego z Torusem Umiarkowanym Północnym oraz promień górnego przewężenia wrzeciona. Na tym progu następuje odwrócenie osi Ascendent–Descendent o pół obrotu, pojawia się pozorny ruch wsteczny Ascendentu w ciągu doby, a podział domów przechodzi z układu Placidusa na układ Regiomontanusa.',
  },
  {
    id: 'tropic_cancer_23n',
    latDeg: 23.44,
    radiusUnits: R_TROPIC_CANCER,
    distanceKm: 7401,
    titlePl: 'Zwrotnik Raka (23,44° Pn.)',
    shortLabelPl: '23,44° Pn.',
    regimeExplanationPl:
      'Północna ścianka Złotego Słonecznego Torusa Międzyzwrotnikowego rozdzielająca wiatry zachodnie od pasatów północno-wschodnich. W przesileniu letnim Słońce przechodzi tutaj dokładnie przez zenit, a przekroczenie tej granicy ku równikowi uruchamia obrót osi Werteks–Antywerteks o pół obrotu.',
  },
  {
    id: 'equator_0',
    latDeg: 0.0,
    radiusUnits: R_EQUATOR_CIRCLE,
    distanceKm: 10007.5,
    titlePl: 'Równik (0°)',
    shortLabelPl: '0°',
    regimeExplanationPl:
      'Rdzeń Złotego Słonecznego Torusa Międzyzwrotnikowego w połowie promienia dysku Ziemi, gdzie zbiegają się pasaty z obu półkul. Pierwszy wertykał pokrywa się ze wschodnio-zachodnim łukiem równika, wywołując blokadę osi Werteks–Antywerteks w punktach równonocy oraz jej przeskok między półkulą północną a południową.',
  },
  {
    id: 'tropic_capricorn_23s',
    latDeg: -23.44,
    radiusUnits: R_TROPIC_CAPRICORN,
    distanceKm: 12614,
    titlePl: 'Zwrotnik Koziorożca (23,44° Pd.)',
    shortLabelPl: '23,44° Pd.',
    regimeExplanationPl:
      'Południowa ścianka Złotego Słonecznego Torusa Międzyzwrotnikowego na styku pasatów południowo-wschodnich i południowych wiatrów zachodnich. W przesileniu zimowym Słońce góruje tutaj w samym zenicie, a oś Werteks–Antywerteks wykonuje obrót o pół obrotu na granicy strefy międzyzwrotnikowej.',
  },
  {
    id: 'antarctic_circle_66s',
    latDeg: -66.56,
    radiusUnits: R_ANTARCTIC_CIRCLE,
    distanceKm: 17409,
    titlePl: 'Koło Podbiegunowe Południowe (66,56° Pd.)',
    shortLabelPl: '66,56° Pd.',
    regimeExplanationPl:
      'Granica między Torusem Południowym Umiarkowanym a Falowodem Antarktycznym w bruździe niskiego ciśnienia. Przekroczenie tego kręgu wywołuje południowe odwrócenie osi Ascendent–Descendent o pół obrotu, pozorny ruch wsteczny Ascendentu na kole Zodiaku oraz przejście z podziału domów Placidusa na układ Regiomontanusa.',
  },
  {
    id: 'antarctic_crown_90s',
    latDeg: -90.0,
    radiusUnits: R_EARTH_DISK,
    distanceKm: 20015,
    titlePl: 'Korona Antarktydy (90° Pd.)',
    shortLabelPl: '90° Pd.',
    regimeExplanationPl:
      'Zewnętrzny brzegowy falowód antarktyczny zamykający Płaszczyznę Bezwładności dysku Ziemi. Krzywoliniowe prowadzenie światła w powłoce toroidalnej zawija promienie z dolnego ogniska wrzeciona pod dyskiem o pół obrotu, ogniskując gwiazdę Polaris Australis wspólnie w zenicie południowym przy układzie domów Regiomontanusa.',
  },
];

export function clampLatDeg(latDeg: number): number {
  if (!Number.isFinite(latDeg)) return 0;
  return Math.max(-90, Math.min(90, latDeg)) + 0;
}

export function normalizeLon360(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  if (deg >= 0 && deg < 360) return deg + 0;
  const mod = deg % 360;
  const wrapped = mod < 0 ? mod + 360 : mod;
  return wrapped >= 360 || !Number.isFinite(wrapped) ? 0 : wrapped + 0;
}

export function latToDiskRadiusUnits(latDeg: number, rDisk = R_EARTH_DISK): number {
  const safeRDisk =
    Number.isFinite(rDisk) && rDisk > 0 && Number.isFinite(GLEASON_MAX_RADIUS_KM / rDisk)
      ? rDisk
      : R_EARTH_DISK;
  const clamped = clampLatDeg(latDeg);
  const radius = ((90 - clamped) / 180) * safeRDisk;
  return Number.isFinite(radius) ? radius : ((90 - clamped) / 180) * R_EARTH_DISK;
}

export function diskRadiusUnitsToKm(radiusUnits: number, rDisk = R_EARTH_DISK): number {
  const safeRDisk =
    Number.isFinite(rDisk) && rDisk > 0 && Number.isFinite(GLEASON_MAX_RADIUS_KM / rDisk)
      ? rDisk
      : R_EARTH_DISK;
  const safeR = Number.isFinite(radiusUnits) ? Math.max(0, Math.min(safeRDisk, radiusUnits)) : 0;
  const km = (safeR / safeRDisk) * GLEASON_MAX_RADIUS_KM;
  return Number.isFinite(km) ? km : 0;
}

export function formatPurePolishLatitude(latDeg: number): string {
  const clamped = clampLatDeg(latDeg);
  const absStr = Math.abs(clamped).toFixed(2).replace('.', ',');
  if (Math.abs(clamped) < 0.005) return '0,00° (Równik)';
  return `${absStr}° ${clamped > 0 ? 'Pn.' : 'Pd.'}`;
}

export interface DiskCompassBasisXZ {
  north: [number, number, number];
  south: [number, number, number];
  east: [number, number, number];
  west: [number, number, number];
}

export function getDiskCompassBasisXZ(lonDeg: number): DiskCompassBasisXZ {
  const safeLon = normalizeLon360(lonDeg);
  const lam = (safeLon * Math.PI) / 180;
  const s = Math.sin(lam);
  const c = Math.cos(lam);
  return {
    north: [-s + 0, 0, -c + 0],
    south: [s + 0, 0, c + 0],
    east: [c + 0, 0, -s + 0],
    west: [-c + 0, 0, s + 0],
  };
}

// ----------------------------------------------------------------------------
// 6. SILNIK PROGÓW OSI I DOMÓW KOSMOGRAMU DLA DOWOLNEJ SZEROKOŚCI (F10)
// ----------------------------------------------------------------------------
const ZODIAC_GENITIVE_PL: readonly string[] = [
  'Barana',
  'Byka',
  'Bliźniąt',
  'Raka',
  'Lwa',
  'Panny',
  'Wagi',
  'Skorpiona',
  'Strzelca',
  'Koziorożca',
  'Wodnika',
  'Ryb',
];

export interface PurePolishZodiacPosition {
  lonDeg: number;
  signIndex: number;
  sign: ZodiacSign;
  signNamePl: string;
  signGenitivePl: string;
  signSymbol: string;
  degInSign: number;
  minInSign: number;
  formattedPl: string;
}

export function formatPurePolishZodiacPosition(rawLonDeg: number): PurePolishZodiacPosition {
  const norm = normalizeLon360(rawLonDeg);
  let totalMin = Math.round(norm * 60);
  if (totalMin >= 360 * 60) totalMin -= 360 * 60;
  const totalDeg = Math.floor(totalMin / 60);
  const minInSign = totalMin % 60;
  const signIndex = Math.max(0, Math.min(11, Math.floor(totalDeg / 30)));
  const degInSign = totalDeg % 30;
  const sign = ZODIAC_SIGNS[signIndex];
  const signGenitivePl = ZODIAC_GENITIVE_PL[signIndex];
  const formattedPl = `${String(degInSign).padStart(2, '0')}°${String(minInSign).padStart(2, '0')}' ${sign.symbol} ${signGenitivePl}`;
  return {
    lonDeg: norm,
    signIndex,
    sign,
    signNamePl: sign.name,
    signGenitivePl,
    signSymbol: sign.symbol,
    degInSign,
    minInSign,
    formattedPl,
  };
}

function solvePlacidusCuspSafe(
  ramcDeg: number,
  hOffsetDeg: number,
  fraction: number,
  latRad: number,
  obliquityRad: number
): number | null {
  const kVal = Math.tan(latRad) * Math.tan(obliquityRad);
  if (Math.abs(kVal) >= 1.0) return null;
  const cosObl = Math.cos(obliquityRad);
  const h0Rad = (normalizeLon360(ramcDeg + hOffsetDeg) * Math.PI) / 180;
  let lo = -0.5 * Math.PI;
  let hi = 0.5 * Math.PI;
  let u = 0.0;
  for (let iter = 0; iter < 32; iter++) {
    const ra = h0Rad + u;
    const arg = Math.max(-1.0, Math.min(1.0, kVal * Math.sin(ra)));
    const F = u - fraction * Math.asin(arg);
    if (Math.abs(F) < 1e-12) break;
    if (F < 0) {
      lo = u;
    } else {
      hi = u;
    }
    const denom = Math.sqrt(Math.max(1e-16, 1.0 - arg * arg));
    const dF = 1.0 - (denom > 1e-7 ? (fraction * kVal * Math.cos(ra)) / denom : 0.0);
    if (dF > 0.1) {
      const uNext = u - F / dF;
      u = uNext > lo && uNext < hi ? uNext : 0.5 * (lo + hi);
    } else {
      u = 0.5 * (lo + hi);
    }
  }
  const raFinal = h0Rad + u;
  return normalizeLon360(
    (Math.atan2(Math.sin(raFinal), Math.cos(raFinal) * cosObl) * 180) / Math.PI
  );
}

function areHouseSpansStrictlyValid(cusps: readonly number[]): boolean {
  if (cusps.length !== 12) return false;
  for (let i = 0; i < 12; i++) {
    const span = normalizeLon360(cusps[(i + 1) % 12] - cusps[i]);
    if (!(span > 1e-9 && span < 180 - 1e-9)) {
      return false;
    }
  }
  return true;
}

function buildQuadrantFallbackCusps(ascDeg: number, mcDeg: number): number[] {
  const c1 = normalizeLon360(ascDeg);
  const dsc = normalizeLon360(c1 + 180);
  const icRaw = normalizeLon360(mcDeg + 180);
  const distToIc = normalizeLon360(icRaw - c1);
  const rawQ1 = distToIc <= 180 ? distToIc : normalizeLon360(mcDeg - c1);
  const MIN_QUADRANT_ARC_DEG = 1e-4;
  const q1 = Math.max(MIN_QUADRANT_ARC_DEG, Math.min(180 - MIN_QUADRANT_ARC_DEG, rawQ1));
  const lowerMeridian = normalizeLon360(c1 + q1);
  const upperMeridian = normalizeLon360(lowerMeridian + 180);
  const step1 = q1 / 3;
  const step4 = (180 - q1) / 3;
  const c2 = normalizeLon360(c1 + step1);
  const c3 = normalizeLon360(c1 + 2 * step1);
  const c11 = normalizeLon360(upperMeridian + step4);
  const c12 = normalizeLon360(upperMeridian + 2 * step4);
  return [
    c1,
    c2,
    c3,
    lowerMeridian,
    normalizeLon360(c11 + 180),
    normalizeLon360(c12 + 180),
    dsc,
    normalizeLon360(c2 + 180),
    normalizeLon360(c3 + 180),
    upperMeridian,
    c11,
    c12,
  ];
}

function buildRegiomontanusCuspsSafe(
  lstDeg: number,
  latRad: number,
  obliquityRad: number,
  ascDeg: number,
  mcDeg: number
): number[] {
  const lstR = (lstDeg * Math.PI) / 180;
  const cosL = Math.cos(lstR);
  const sinL = Math.sin(lstR);
  const cosP = Math.cos(latRad);
  const sinP = Math.sin(latRad);
  const cosO = Math.cos(obliquityRad);
  const sinO = Math.sin(obliquityRad);

  const ex = -sinL;
  const ey = cosL;
  const nx = -sinP * cosL;
  const ny = -sinP * sinL;
  const nz = cosP;

  const kDotN = -sinO * ny + cosO * nz;
  if (Math.abs(kDotN) < 1e-6) {
    return buildQuadrantFallbackCusps(ascDeg, mcDeg);
  }
  const dirSign = kDotN >= 0 ? 1 : -1;
  const normAsc = normalizeLon360(ascDeg);
  const normMc = normalizeLon360(mcDeg);
  const normIc = normalizeLon360(normMc + 180);
  const normDsc = normalizeLon360(normAsc + 180);
  const out: number[] = [];
  for (let h = 0; h < 12; h++) {
    if (h === 0) {
      out.push(normAsc);
      continue;
    }
    if (h === 3) {
      out.push(normIc);
      continue;
    }
    if (h === 6) {
      out.push(normDsc);
      continue;
    }
    if (h === 9) {
      out.push(normMc);
      continue;
    }
    const alpha = (h * 30 * Math.PI) / 180;
    const ca = Math.cos(alpha);
    const sa = Math.sin(alpha);
    const qx = ca * ex - dirSign * sa * cosL;
    const qy = ca * ey - dirSign * sa * sinL;
    const s = (sinO * qy) / kDotN;
    const px = s * nx + qx;
    const py = s * ny + qy;
    const pz = s * nz;
    out.push(normalizeLon360((Math.atan2(py * cosO + pz * sinO, px) * 180) / Math.PI));
  }
  return areHouseSpansStrictlyValid(out) ? out : buildQuadrantFallbackCusps(ascDeg, mcDeg);
}

export interface ObserverZonalCosmogramState {
  observerLatDeg: number;
  observerLonDeg: number;
  formattedLatPl: string;
  observerRadiusUnits: number;
  observerDistanceKm: number;

  activeZoneId: ZonalTorusId;
  activeZoneNamePl: string;
  activeWindBeltNamePl: string;
  zoneRegimeDescriptionPl: string;

  activeThreshold: CanonicalThresholdSpec | null;
  nearestThreshold: CanonicalThresholdSpec;
  distanceToNearestThresholdDeg: number;

  isAtNorthPoleSingularity: boolean;
  isAtSouthCrownSingularity: boolean;
  isInsidePolarCircle: boolean;
  isInterTropical: boolean;
  isNearEquatorVertexLock: boolean;
  hasDiurnalAscendantInversion: boolean;
  isAscendantCurrentlyRetrograde: boolean;
  hasDiurnalVertexFlip: boolean;

  ascendant: PurePolishZodiacPosition;
  descendant: PurePolishZodiacPosition;
  mediumCoeli: PurePolishZodiacPosition;
  imumCoeli: PurePolishZodiacPosition;
  vertex: PurePolishZodiacPosition;
  antivertex: PurePolishZodiacPosition;

  ascendantMotionDirection: 'prograde' | 'retrograde';
  ascendantMotionLabelPl: string;
  vertexRegimeLabelPl: string;

  activeHouseSystem: Extract<HouseSystem, 'placidus' | 'regiomontanus'>;
  activeHouseSystemLabelPl: string;
  cusps: HouseCusp[];
}

const ZONE_META_PL: Record<
  ZonalTorusId,
  { zoneNamePl: string; windNamePl: string; regimeDescPl: string }
> = {
  polar_north: {
    zoneNamePl: '1. Komórka Polarna Północna',
    windNamePl: 'Wiatry wschodnie podbiegunowe (spływ N→S ze skrętem na zachód)',
    regimeDescPl:
      'Północna komórka okołobiegunowa (90° Pn. – ~60° Pn.): osiadanie nad Okiem Północy, przyziemne wiatry wschodnie ku frontowi polarnemu (~60° Pn.) oraz górny powrót ku biegunowi. Powyżej progu astronomicznego 66,56° Pn. koło Zodiaku odwraca oś Ascendent–Descendent przy układzie domów Regiomontanusa.',
  },
  ferrel_north: {
    zoneNamePl: '2. Komórka Ferrela Północna',
    windNamePl: 'Północne wiatry zachodnie (przepływ S→N ze skrętem na wschód)',
    regimeDescPl:
      'Przeciwbieżna komórka umiarkowana (~60° Pn. – ~30° Pn.): osiadanie w wyżu podzwrotnikowym (~30° Pn.), przyziemne wiatry zachodnie ku północy i wspólne wznoszenie na froncie polarnym (~60° Pn.) z komórką polarną. Oś Ascendent–Descendent wędruje ruchem prostym w układzie domów Placidusa.',
  },
  hadley_north: {
    zoneNamePl: '3. Komórka Hadleya Północna',
    windNamePl: 'Pasaty północno-wschodnie (spływ ku kominowi ITCZ ze skrętem na zachód)',
    regimeDescPl:
      'Północna komórka pasatowa (~30° Pn. – równik cieplny ITCZ): osiadanie na szerokościach końskich (~30° Pn.), spływ pasatów północno-wschodnich do komina konwekcyjnego ITCZ i górny powrót antypasatów. Wewnątrz progu radiacyjnego 23,44° Pn. Słońce przechodzi przez zenit, uruchamiając dobowy obrót osi Werteksu.',
  },
  hadley_south: {
    zoneNamePl: '4. Komórka Hadleya Południowa',
    windNamePl: 'Pasaty południowo-wschodnie (spływ ku kominowi ITCZ ze skrętem na zachód)',
    regimeDescPl:
      'Południowa komórka pasatowa (równik cieplny ITCZ – ~30° Pd.) sprzężona przeciwbieżnie z komórką północną we wspólnym kominie wznoszenia ITCZ: przyziemne pasaty południowo-wschodnie płyną ku północy, a górne antypasaty wracają do wyżu ~30° Pd.',
  },
  ferrel_south: {
    zoneNamePl: '5. Komórka Ferrela Południowa',
    windNamePl: 'Południowe wiatry zachodnie (przepływ N→S ze skrętem na wschód)',
    regimeDescPl:
      'Południowa komórka umiarkowana (~30° Pd. – ~60° Pd., „ryczące czterdziestki”): wspólne osiadanie z komórką Hadleya na ~30° Pd., silne przyziemne wiatry zachodnie ku południu i wspólne wznoszenie na froncie subantarktycznym (~60° Pd.). Podział domów działa płynnie w układzie Placidusa.',
  },
  polar_south: {
    zoneNamePl: '6. Komórka Polarna Południowa',
    windNamePl: 'Wiatry wschodnie Antarktydy (spływ S→N znad Korony Antarktydy)',
    regimeDescPl:
      'Zewnętrzna komórka antarktyczna (~60° Pd. – 90° Pd.): osiadanie nad lodową Koroną Antarktydy, spływ przyziemnych wiatrów wschodnich ku bruździe ~60° Pd. i górny powrót ku obrzeżu. Po przekroczeniu progu astronomicznego 66,56° Pd. układ domów przechodzi z Placidusa na układ Regiomontanusa.',
  },
};

function safeExtractTimeMs(date: unknown): number {
  if (date instanceof Date) {
    try {
      const ms = Date.prototype.getTime.call(date);
      if (typeof ms === 'number' && Number.isFinite(ms)) {
        return ms;
      }
    } catch {
      // Bezpieczny odczyt znacznika czasu odporny na błędne obiekty daty
    }
  }
  return Date.now();
}

export interface StokesCirculationBoundaries {
  itcz: SeasonalItczState;
  /** Siedem granic szerokości φ_0..φ_6 [deg]: +90, ~+60, ~+30, φ_ITCZ, ~-30, ~-60, -90 */
  boundaryLatsDeg: readonly [number, number, number, number, number, number, number];
  /** Siedem promieni granicznych ρ_0..ρ_6 [j.] na dysku R_DISK = 8,50 (ściśle rosnące 0 .. 8,50) */
  boundaryRadii: readonly [number, number, number, number, number, number, number];
  /** Nachylenia dΘ/dρ w węzłach granicznych ρ_0..ρ_6 gwarantujące gładkość klasy C² */
  knotSlopes: readonly [number, number, number, number, number, number, number];
}

/**
 * Wyznacza dynamiczne granice 6 przeciwbieżnych komórek cyrkulacji Stokesa (3 + 3)
 * sterowane sezonowym położeniem równika cieplnego ITCZ(t):
 *   φ_0 = +90°, φ_1 = +60° + 0,25·φ_ITCZ, φ_2 = +30° + 0,50·φ_ITCZ,
 *   φ_3 = φ_ITCZ, φ_4 = -30° + 0,50·φ_ITCZ, φ_5 = -60° + 0,25·φ_ITCZ, φ_6 = -90°.
 */
export function computeStokesCirculationBoundaries(date?: Date): StokesCirculationBoundaries {
  const itcz = computeSeasonalItczState(date ?? new Date(946728000000));
  const phiItcz = itcz.itczLatDeg;

  const lats: [number, number, number, number, number, number, number] = [
    90.0,
    60.0 + 0.25 * phiItcz,
    30.0 + 0.5 * phiItcz,
    phiItcz,
    -30.0 + 0.5 * phiItcz,
    -60.0 + 0.25 * phiItcz,
    -90.0,
  ];

  const radii: [number, number, number, number, number, number, number] = [
    0.0,
    latToDiskRadiusUnits(lats[1]),
    latToDiskRadiusUnits(lats[2]),
    latToDiskRadiusUnits(lats[3]),
    latToDiskRadiusUnits(lats[4]),
    latToDiskRadiusUnits(lats[5]),
    R_EARTH_DISK,
  ];

  const slopes: [number, number, number, number, number, number, number] = [
    Math.PI / Math.max(1e-6, radii[1] - radii[0]),
    (2 * Math.PI) / Math.max(1e-6, radii[2] - radii[0]),
    (2 * Math.PI) / Math.max(1e-6, radii[3] - radii[1]),
    (2 * Math.PI) / Math.max(1e-6, radii[4] - radii[2]),
    (2 * Math.PI) / Math.max(1e-6, radii[5] - radii[3]),
    (2 * Math.PI) / Math.max(1e-6, radii[6] - radii[4]),
    Math.PI / Math.max(1e-6, radii[6] - radii[5]),
  ];

  return {
    itcz,
    boundaryLatsDeg: lats,
    boundaryRadii: radii,
    knotSlopes: slopes,
  };
}

/**
 * Monotoniczna faza radialna Θ(ρ, t) klasy C² odwzorowująca [ρ_k, ρ_{k+1}] -> [k·π, (k+1)·π]
 * za pomocą wielomianu Hermite'a piątego stopnia (Θ''(ρ_k) = 0, ciągłość prędkości i wirowości).
 */
export function evaluateStokesRadialPhase(
  rhoRaw: number,
  bounds: StokesCirculationBoundaries
): { theta: number; dThetaDRho: number; cellIndex: 0 | 1 | 2 | 3 | 4 | 5 } {
  const rho = Math.max(0, Math.min(R_EARTH_DISK, Number.isFinite(rhoRaw) ? rhoRaw : 0));
  const r = bounds.boundaryRadii;
  let k: 0 | 1 | 2 | 3 | 4 | 5 = 5;
  for (let i = 0; i < 6; i++) {
    if (rho <= r[i + 1] || i === 5) {
      k = i as 0 | 1 | 2 | 3 | 4 | 5;
      break;
    }
  }
  const r0 = r[k];
  const r1 = r[k + 1];
  const span = Math.max(1e-8, r1 - r0);
  const u = Math.max(0, Math.min(1, (rho - r0) / span));
  const m0 = (span * bounds.knotSlopes[k]) / Math.PI;
  const m1 = (span * bounds.knotSlopes[k + 1]) / Math.PI;

  const c3 = 10 - 6 * m0 - 4 * m1;
  const c4 = -15 + 8 * m0 + 7 * m1;
  const c5 = 6 - 3 * m0 - 3 * m1;

  const u2 = u * u;
  const u3 = u2 * u;
  const u4 = u3 * u;
  const u5 = u4 * u;

  const h = m0 * u + c3 * u3 + c4 * u4 + c5 * u5;
  const dhDu = m0 + 3 * c3 * u2 + 4 * c4 * u3 + 5 * c5 * u4;

  return {
    theta: (k + h) * Math.PI,
    dThetaDRho: (dhDu * Math.PI) / span,
    cellIndex: k,
  };
}

/**
 * Funkcja prądu Stokesa ψ(ρ, y, t) oraz pole prędkości południkowej (v_ρ, v_y)
 * dla 6 przeciwbieżnych komórek cyrkulacji (Sekcja 4 raportu metryczno-optycznego):
 *   ψ(ρ, y, t) = -Ψ_0 · (ρ / R_DISK)² · sin Θ(ρ, t) · sin(π y / H_trop) · exp(-y / H_s)
 *   v_ρ = -(1 / (ρ · ρ̃_0(y))) · ∂ψ/∂y,   v_y = +(1 / (ρ · ρ̃_0(y))) · ∂ψ/∂ρ.
 */
export function evaluateStokesCirculationField(
  rhoRaw: number,
  yRaw: number,
  bounds: StokesCirculationBoundaries,
  psi0 = 1.0
): { psi: number; vRho: number; vY: number; cellIndex: 0 | 1 | 2 | 3 | 4 | 5 } {
  const rho = Math.max(1e-4, Math.min(R_EARTH_DISK, Number.isFinite(rhoRaw) ? rhoRaw : 0));
  const y = Math.max(0, Math.min(STOKES_TROPOPAUSE_Y, Number.isFinite(yRaw) ? yRaw : 0));
  const { theta, dThetaDRho, cellIndex } = evaluateStokesRadialPhase(rho, bounds);

  const sinTheta = Math.sin(theta);
  const cosTheta = Math.cos(theta);
  const ky = Math.PI / STOKES_TROPOPAUSE_Y;
  const sinY = Math.sin(ky * y);
  const cosY = Math.cos(ky * y);
  const expScale = Math.exp(-y / STOKES_SCALE_HEIGHT_Y);
  const invDensity = Math.exp(y / STOKES_DENSITY_HEIGHT_Y);
  const vert = sinY * expScale;
  const dVertDy = (ky * cosY - sinY / STOKES_SCALE_HEIGHT_Y) * expScale;
  const invR2 = 1 / (R_EARTH_DISK * R_EARTH_DISK);

  const psi = -psi0 * rho * rho * invR2 * sinTheta * vert;
  const vRho = psi0 * rho * invR2 * invDensity * sinTheta * dVertDy;
  const vY = -psi0 * invR2 * invDensity * (2 * sinTheta + rho * cosTheta * dThetaDRho) * vert;

  return { psi, vRho, vY, cellIndex };
}

export function resolveZonalTorusIdForLatitude(latDeg: number, date?: Date): ZonalTorusId {
  const lat = clampLatDeg(latDeg);
  const bounds = computeStokesCirculationBoundaries(date);
  const lats = bounds.boundaryLatsDeg;
  if (lat >= lats[1]) return 'polar_north';
  if (lat >= lats[2]) return 'ferrel_north';
  if (lat >= lats[3]) return 'hadley_north';
  if (lat >= lats[4]) return 'hadley_south';
  if (lat >= lats[5]) return 'ferrel_south';
  return 'polar_south';
}

export function computeObserverZonalCosmogramState(
  observerLatDeg: number,
  observerLonDeg: number,
  date: Date
): ObserverZonalCosmogramState {
  const clampedLat = clampLatDeg(observerLatDeg);
  const safeLon = Number.isFinite(observerLonDeg)
    ? Math.max(-180, Math.min(180, observerLonDeg)) + 0
    : 0;
  const safeTimeMs = safeExtractTimeMs(date);
  const safeDate = new Date(safeTimeMs);

  const observerRadiusUnits = latToDiskRadiusUnits(clampedLat);
  const observerDistanceKm = diskRadiusUnitsToKm(observerRadiusUnits);
  const stokesBounds = computeStokesCirculationBoundaries(safeDate);
  const activeZoneId = resolveZonalTorusIdForLatitude(clampedLat, safeDate);
  const zoneMeta = ZONE_META_PL[activeZoneId];

  let nearestThreshold = CANONICAL_COSMOGRAM_THRESHOLDS[0];
  let minDiff = Math.abs(clampedLat - nearestThreshold.latDeg);
  for (let i = 1; i < CANONICAL_COSMOGRAM_THRESHOLDS.length; i++) {
    const cand = CANONICAL_COSMOGRAM_THRESHOLDS[i];
    const diff = Math.abs(clampedLat - cand.latDeg);
    if (diff < minDiff) {
      minDiff = diff;
      nearestThreshold = cand;
    }
  }
  const activeThreshold = minDiff <= THRESHOLD_PROXIMITY_DEG ? nearestThreshold : null;

  const safeCalcLat = Math.max(-89.99, Math.min(89.99, clampedLat));
  const latRad = (safeCalcLat * Math.PI) / 180;
  const dDays = (safeTimeMs - 946728000000) / 86400000;
  const obliquityDeg = Math.max(22.0, Math.min(24.5, 23.43929111 - 0.0000003563 * dDays));
  const obliquityRad = (obliquityDeg * Math.PI) / 180;
  const gmstDeg = normalizeLon360(280.46061837 + 360.98564736629 * dDays);
  const lstDeg = normalizeLon360(gmstDeg + safeLon);
  const lstRad = (lstDeg * Math.PI) / 180;

  const sinL = Math.sin(lstRad);
  const cosL = Math.cos(lstRad);
  const sinP = Math.sin(latRad);
  const cosP = Math.cos(latRad);
  const sinO = Math.sin(obliquityRad);
  const cosO = Math.cos(obliquityRad);

  // 1. Oś południka lokalnego: Medium Coeli oraz Imum Coeli
  const mcDeg = normalizeLon360((Math.atan2(sinL, cosL * cosO) * 180) / Math.PI);
  const icDeg = normalizeLon360(mcDeg + 180);

  // 2. Oś horyzontu: Ascendent oraz Descendent z analitycznym wyróżnikiem wschodniej półsfery
  const ascY = cosL;
  const ascX = -sinL * cosO - Math.tan(latRad) * sinO;
  let ascDeg = normalizeLon360((Math.atan2(ascY, ascX) * 180) / Math.PI);
  const nAsc = cosO + Math.tan(latRad) * sinO * sinL;
  const isAscendantCurrentlyRetrograde = nAsc < 0;
  if (isAscendantCurrentlyRetrograde) {
    ascDeg = normalizeLon360(ascDeg + 180);
  }
  const dscDeg = normalizeLon360(ascDeg + 180);

  // 3. Oś pierwszego wertykału: Werteks oraz Antywerteks
  let vxX = sinP * sinL * cosO - cosP * sinO;
  let vxY = -sinP * cosL;
  const westDot = sinP * cosO - cosP * sinL * sinO;
  if (westDot < 0 || (Math.abs(westDot) < 1e-12 && cosL > 0)) {
    vxX = -vxX;
    vxY = -vxY;
  }
  const vxDeg =
    Math.hypot(vxX, vxY) < 1e-12
      ? normalizeLon360(ascDeg + 180)
      : normalizeLon360((Math.atan2(vxY, vxX) * 180) / Math.PI);
  const avxDeg = normalizeLon360(vxDeg + 180);

  // 4. Dobór układu domów: Placidus poniżej progu koła podbiegunowego (66,56°), Regiomontanus od progu wzwyż
  const isInsidePolarCircle = Math.abs(clampedLat) >= LAT_POLAR_CIRCLE_DEG;
  let activeHouseSystem: 'placidus' | 'regiomontanus' = isInsidePolarCircle
    ? 'regiomontanus'
    : 'placidus';
  let rawCuspLons: number[];

  if (!isInsidePolarCircle) {
    const distToIc = normalizeLon360(icDeg - ascDeg);
    const c11 = solvePlacidusCuspSafe(lstDeg, 30, 1 / 3, latRad, obliquityRad);
    const c12 = solvePlacidusCuspSafe(lstDeg, 60, 2 / 3, latRad, obliquityRad);
    const c2 = solvePlacidusCuspSafe(lstDeg, 120, 2 / 3, latRad, obliquityRad);
    const c3 = solvePlacidusCuspSafe(lstDeg, 150, 1 / 3, latRad, obliquityRad);
    if (distToIc > 180 || c11 === null || c12 === null || c2 === null || c3 === null) {
      activeHouseSystem = 'regiomontanus';
      rawCuspLons = buildRegiomontanusCuspsSafe(lstDeg, latRad, obliquityRad, ascDeg, mcDeg);
    } else {
      const candidatePlacidus = [
        ascDeg,
        c2,
        c3,
        icDeg,
        normalizeLon360(c11 + 180),
        normalizeLon360(c12 + 180),
        dscDeg,
        normalizeLon360(c2 + 180),
        normalizeLon360(c3 + 180),
        mcDeg,
        c11,
        c12,
      ];
      if (areHouseSpansStrictlyValid(candidatePlacidus)) {
        rawCuspLons = candidatePlacidus;
      } else {
        activeHouseSystem = 'regiomontanus';
        rawCuspLons = buildRegiomontanusCuspsSafe(lstDeg, latRad, obliquityRad, ascDeg, mcDeg);
      }
    }
  } else {
    rawCuspLons = buildRegiomontanusCuspsSafe(lstDeg, latRad, obliquityRad, ascDeg, mcDeg);
  }

  const cusps: HouseCusp[] = rawCuspLons.map((lonVal, idx) => {
    const fmt = formatPurePolishZodiacPosition(lonVal);
    return {
      house: idx + 1,
      lon: fmt.lonDeg,
      signIndex: fmt.signIndex,
      sign: fmt.sign,
      degInSign: fmt.degInSign,
      minInSign: fmt.minInSign,
    };
  });

  const isInterTropical = Math.abs(clampedLat) <= LAT_TROPIC_DEG;
  const isNearEquatorVertexLock = Math.abs(clampedLat) <= THRESHOLD_PROXIMITY_DEG;
  const isAtNorthPoleSingularity = clampedLat >= 89.0;
  const isAtSouthCrownSingularity = clampedLat <= -89.0;

  const ascendantMotionLabelPl = isAscendantCurrentlyRetrograde
    ? 'Pozorny ruch wsteczny (oś odwrócona o pół obrotu)'
    : isInsidePolarCircle
      ? 'Ruch prosty (strefa z dobowym odwróceniem o pół obrotu)'
      : 'Ruch prosty po kole Zodiaku';

  const vertexRegimeLabelPl = isNearEquatorVertexLock
    ? 'Blokada równikowa w punktach równonocy i przeskok półkul'
    : isInterTropical
      ? 'Strefa międzyzwrotnikowa — dobowy obrót Werteksu o pół obrotu'
      : clampedLat > 0
        ? 'Stabilna orientacja północna bez dobowych przeskoków zenitalnych'
        : 'Stabilna orientacja południowa po przeskoku równikowym';

  const activeHouseSystemLabelPl =
    activeHouseSystem === 'placidus'
      ? 'Placidus (płynny podział łuków dziennych i nocnych)'
      : 'Regiomontanus (układ okołobiegunowy dla strefy podbiegunowej)';

  let activeWindBeltNamePl = zoneMeta.windNamePl;
  if (Math.abs(clampedLat - stokesBounds.itcz.itczLatDeg) <= 1.5) {
    activeWindBeltNamePl = 'Komin konwekcyjny ITCZ (zbieżność i wznoszenie pasatów obu półkul)';
  }

  return {
    observerLatDeg: clampedLat,
    observerLonDeg: safeLon,
    formattedLatPl: formatPurePolishLatitude(clampedLat),
    observerRadiusUnits,
    observerDistanceKm,
    activeZoneId,
    activeZoneNamePl: zoneMeta.zoneNamePl,
    activeWindBeltNamePl,
    zoneRegimeDescriptionPl: activeThreshold
      ? activeThreshold.regimeExplanationPl
      : zoneMeta.regimeDescPl,
    activeThreshold,
    nearestThreshold,
    distanceToNearestThresholdDeg: minDiff,
    isAtNorthPoleSingularity,
    isAtSouthCrownSingularity,
    isInsidePolarCircle,
    isInterTropical,
    isNearEquatorVertexLock,
    hasDiurnalAscendantInversion: isInsidePolarCircle,
    isAscendantCurrentlyRetrograde,
    hasDiurnalVertexFlip: isInterTropical,
    ascendant: formatPurePolishZodiacPosition(ascDeg),
    descendant: formatPurePolishZodiacPosition(dscDeg),
    mediumCoeli: formatPurePolishZodiacPosition(mcDeg),
    imumCoeli: formatPurePolishZodiacPosition(icDeg),
    vertex: formatPurePolishZodiacPosition(vxDeg),
    antivertex: formatPurePolishZodiacPosition(avxDeg),
    ascendantMotionDirection: isAscendantCurrentlyRetrograde ? 'retrograde' : 'prograde',
    ascendantMotionLabelPl,
    vertexRegimeLabelPl,
    activeHouseSystem,
    activeHouseSystemLabelPl,
    cusps,
  };
}

// ----------------------------------------------------------------------------
// 7. SEZONOWY KOMIN ITCZ ORAZ ZAMKNIĘTE PĘTLE 3D CYRKULACJI STOKESA–CORIOLISA
// ----------------------------------------------------------------------------
export interface SeasonalItczState {
  sunLonDeg: number;
  sunDeclinationDeg: number;
  sunRadiusUnits: number;
  itczLatDeg: number;
  itczRadiusUnits: number;
  seasonLabelPl: string;
}

const ITCZ_SEASONAL_GAIN = 0.55;

export function computeSeasonalItczState(date: Date): SeasonalItczState {
  const safeTimeMs = safeExtractTimeMs(date);
  const safeDate = new Date(safeTimeMs);
  const dDays = (safeTimeMs - 946728000000) / 86400000;
  let sunLonDeg = normalizeLon360(280.46 + 0.9856474 * dDays);
  let sunDeclinationDeg: number | null = null;
  if (isDe440KernelReady()) {
    const frame = buildSpecTimeAndEarthFrame(safeDate, 0, 0, 0);
    const sunState = reduceBodyAstrometricAtFrame(10, frame, 0, false);
    if (sunState) {
      sunLonDeg = normalizeLon360(sunState.lonDeg);
      sunDeclinationDeg = sunState.decDeg;
    }
  }
  if (sunDeclinationDeg === null) {
    try {
      const astroTime = Astronomy.MakeTime(safeDate);
      const elon = Astronomy.SunPosition(astroTime).elon;
      if (Number.isFinite(elon)) {
        sunLonDeg = normalizeLon360(elon);
      }
    } catch {
      // Zachowaj średnią długość słoneczną dla skrajnych dat spoza zakresu efemeryd
    }
    const obliquityDeg = Math.max(22.0, Math.min(24.5, 23.43929111 - 0.0000003563 * dDays));
    const obliquityRad = (obliquityDeg * Math.PI) / 180;
    const sinDec = Math.max(
      -1,
      Math.min(1, Math.sin(obliquityRad) * Math.sin((sunLonDeg * Math.PI) / 180))
    );
    sunDeclinationDeg = (Math.asin(sinDec) * 180) / Math.PI;
  }
  const sunRadiusUnits = latToDiskRadiusUnits(sunDeclinationDeg);

  const itczLatDeg = Math.max(-14.5, Math.min(14.5, sunDeclinationDeg * ITCZ_SEASONAL_GAIN));
  const itczRadiusUnits = latToDiskRadiusUnits(itczLatDeg);

  let seasonLabelPl = 'Równonoc — komin ITCZ nad równikiem';
  if (sunDeclinationDeg > 12) {
    seasonLabelPl = 'Północne lato — komin ITCZ przesunięty ku północy';
  } else if (sunDeclinationDeg < -12) {
    seasonLabelPl = 'Północna zima — komin ITCZ przesunięty ku południu';
  }

  return {
    sunLonDeg,
    sunDeclinationDeg,
    sunRadiusUnits,
    itczLatDeg,
    itczRadiusUnits,
    seasonLabelPl,
  };
}

export type WindSubBeltId =
  | 'polar_north_easterlies'
  | 'ferrel_north_westerlies'
  | 'hadley_north_trades'
  | 'hadley_south_trades'
  | 'ferrel_south_westerlies'
  | 'polar_south_easterlies';

export interface WindStreamlineSpec {
  beltId: WindSubBeltId;
  zoneId: ZonalTorusId;
  colorHex: string;
  /** Promień kolumny osiadania (początek dolnej gałęzi przyziemnej, s = 0) */
  rStart: number;
  /** Promień komina wznoszenia (koniec gałęzi przyziemnej i wejście w górny powrót, s = 0,5) */
  rEnd: number;
  lonStartRad: number;
  /** Skręt Coriolisa dolnej gałęzi przyziemnej [rad] (< 0 na zachód, > 0 na wschód) */
  deltaLonRad: number;
  basePhaseOffset: number;
  /** Środkowa wysokość zamkniętej pętli cyrkulacji Stokesa [j.] */
  yBase: number;
  /** Amplituda pionowa pętli (dół: yBase - yArch nad mapą, góra: yBase + yArch pod tropopauzą) */
  yArch: number;
}

export interface WindBeltSummary {
  beltId: WindSubBeltId;
  zoneId: ZonalTorusId;
  namePl: string;
  directionSummaryPl: string;
  colorHex: string;
  rInner: number;
  rOuter: number;
}

export interface SurfaceCoriolisWindField {
  itcz: SeasonalItczState;
  stokesBoundaries: StokesCirculationBoundaries;
  belts: WindBeltSummary[];
  streamlines: WindStreamlineSpec[];
}

export function computeSurfaceCoriolisWindBelts(
  date: Date,
  activeZones?: ReadonlySet<ZonalTorusId>,
  isSoftwareWebGL = false
): SurfaceCoriolisWindField {
  const stokesBoundaries = computeStokesCirculationBoundaries(date);
  const { itcz, boundaryRadii: br } = stokesBoundaries;
  const countScale = isSoftwareWebGL ? 0.75 : 1.0;

  // Odstępy od ścianek komórek i bezpieczny margines od obrzeża 8,50 (brak wystawania poza Antarktydę)
  const pad = 0.085;
  const rimSafeMax = R_EARTH_DISK - 0.18; // 8,32 j. — pętle i groty mieszczą się w 100% wewnątrz dysku 8,50

  const r0In = Math.max(0.15, br[0] + 0.15);
  const r0Out = Math.max(r0In + 0.25, br[1] - pad);

  const r1In = br[1] + pad;
  const r1Out = Math.max(r1In + 0.25, br[2] - pad);

  const r2In = br[2] + pad;
  const r2Out = Math.max(r2In + 0.25, br[3] - pad);

  const r3In = br[3] + pad;
  const r3Out = Math.max(r3In + 0.25, br[4] - pad);

  const r4In = br[4] + pad;
  const r4Out = Math.max(r4In + 0.25, br[5] - pad);

  const r5In = br[5] + pad;
  const r5Out = Math.max(r5In + 0.25, Math.min(rimSafeMax, br[6] - 0.18));

  // Zamknięte pętle 3D Stokesa (rStart = kolumna osiadania ↓, rEnd = komin wznoszenia ↑):
  //   k=0 Polarna Pn.:  osiadanie 90°N (r0In)  -> dół N→S -> wznoszenie ~60°N (r0Out) -> góra S→N
  //   k=1 Ferrela Pn.:  osiadanie ~30°N (r1Out) -> dół S→N -> wznoszenie ~60°N (r1In)  -> góra N→S
  //   k=2 Hadleya Pn.:  osiadanie ~30°N (r2In)  -> dół N→S -> wznoszenie ITCZ  (r2Out) -> góra S→N
  //   k=3 Hadleya Pd.:  osiadanie ~30°S (r3Out) -> dół S→N -> wznoszenie ITCZ  (r3In)  -> góra N→S
  //   k=4 Ferrela Pd.:  osiadanie ~30°S (r4In)  -> dół N→S -> wznoszenie ~60°S (r4Out) -> góra S→N
  //   k=5 Polarna Pd.:  osiadanie 90°S (r5Out) -> dół S→N -> wznoszenie ~60°S (r5In)  -> góra N→S
  const beltDefs: Array<
    WindBeltSummary & {
      rStart: number;
      rEnd: number;
      deltaLonDeg: number;
      streamCount: number;
    }
  > = [
    {
      beltId: 'polar_north_easterlies',
      zoneId: 'polar_north',
      namePl: '1. Komórka Polarna Pn. (wschodnie)',
      directionSummaryPl: 'Dół: 90° Pn. → 60° Pn. (na zachód) · Komin ↑ 60° Pn. · Góra: powrót ku 90° Pn.',
      colorHex: '#38bdf8',
      rInner: r0In,
      rOuter: r0Out,
      rStart: r0In,
      rEnd: r0Out,
      deltaLonDeg: -38,
      streamCount: Math.max(6, Math.round(8 * countScale)),
    },
    {
      beltId: 'ferrel_north_westerlies',
      zoneId: 'ferrel_north',
      namePl: '2. Komórka Ferrela Pn. (zachodnie)',
      directionSummaryPl: 'Dół: 30° Pn. → 60° Pn. (na wschód) · Komin ↑ 60° Pn. · Góra: powrót ku 30° Pn.',
      colorHex: '#22d3ee',
      rInner: r1In,
      rOuter: r1Out,
      rStart: r1Out,
      rEnd: r1In,
      deltaLonDeg: 34,
      streamCount: Math.max(8, Math.round(12 * countScale)),
    },
    {
      beltId: 'hadley_north_trades',
      zoneId: 'hadley_north',
      namePl: '3. Komórka Hadleya Pn. (pasaty Pn.-Wsch.)',
      directionSummaryPl: 'Dół: 30° Pn. → ITCZ (na zachód) · Komin ↑ ITCZ · Góra: antypasaty ku 30° Pn.',
      colorHex: '#facc15',
      rInner: r2In,
      rOuter: r2Out,
      rStart: r2In,
      rEnd: r2Out,
      deltaLonDeg: -30,
      streamCount: Math.max(10, Math.round(14 * countScale)),
    },
    {
      beltId: 'hadley_south_trades',
      zoneId: 'hadley_south',
      namePl: '4. Komórka Hadleya Pd. (pasaty Pd.-Wsch.)',
      directionSummaryPl: 'Dół: 30° Pd. → ITCZ (na zachód) · Komin ↑ ITCZ · Góra: antypasaty ku 30° Pd.',
      colorHex: '#f59e0b',
      rInner: r3In,
      rOuter: r3Out,
      rStart: r3Out,
      rEnd: r3In,
      deltaLonDeg: -28,
      streamCount: Math.max(10, Math.round(14 * countScale)),
    },
    {
      beltId: 'ferrel_south_westerlies',
      zoneId: 'ferrel_south',
      namePl: '5. Komórka Ferrela Pd. (zachodnie)',
      directionSummaryPl: 'Dół: 30° Pd. → 60° Pd. (na wschód) · Komin ↑ 60° Pd. · Góra: powrót ku 30° Pd.',
      colorHex: '#34d399',
      rInner: r4In,
      rOuter: r4Out,
      rStart: r4In,
      rEnd: r4Out,
      deltaLonDeg: 30,
      streamCount: Math.max(10, Math.round(14 * countScale)),
    },
    {
      beltId: 'polar_south_easterlies',
      zoneId: 'polar_south',
      namePl: '6. Komórka Polarna Pd. (wschodnie Antarktydy)',
      directionSummaryPl: 'Dół: 90° Pd. → 60° Pd. (na zachód) · Komin ↑ 60° Pd. · Góra: powrót ku 90° Pd.',
      colorHex: '#c084fc',
      rInner: r5In,
      rOuter: r5Out,
      rStart: r5Out,
      rEnd: r5In,
      deltaLonDeg: -22,
      streamCount: Math.max(10, Math.round(14 * countScale)),
    },
  ];

  let hasZoneFilter = false;
  const validActiveZones = new Set<ZonalTorusId>();
  if (activeZones && typeof activeZones === 'object') {
    try {
      const candidateSet = activeZones as { has?: unknown };
      if (typeof candidateSet.has === 'function') {
        for (const zoneId of SURFACE_ZONAL_TORUS_IDS) {
          if ((activeZones as ReadonlySet<ZonalTorusId>).has(zoneId)) {
            validActiveZones.add(zoneId);
          }
        }
        hasZoneFilter = validActiveZones.size > 0;
      }
    } catch {
      hasZoneFilter = false;
    }
  }

  const filtered = hasZoneFilter
    ? beltDefs.filter((b) => validActiveZones.has(b.zoneId))
    : beltDefs;

  // Wysokość pętli wewnątrz komory troposferycznej [0, STOKES_TROPOPAUSE_Y = 0,68]:
  // dół y ≈ 0,042 nad mapą, góra y ≈ 0,578 pod tropopauzą
  const loopYMid = 0.31;
  const loopYAmp = 0.268;

  const streamlines: WindStreamlineSpec[] = [];
  filtered.forEach((belt, bIdx) => {
    const azStep = (Math.PI * 2) / belt.streamCount;
    const stagger = (bIdx * 0.37) % azStep;
    const dLonRad = (belt.deltaLonDeg * Math.PI) / 180;
    for (let i = 0; i < belt.streamCount; i++) {
      streamlines.push({
        beltId: belt.beltId,
        zoneId: belt.zoneId,
        colorHex: belt.colorHex,
        rStart: belt.rStart,
        rEnd: belt.rEnd,
        lonStartRad: stagger + i * azStep,
        deltaLonRad: dLonRad,
        basePhaseOffset: (i / belt.streamCount + bIdx * 0.17) % 1,
        yBase: loopYMid,
        yArch: loopYAmp,
      });
    }
  });

  return {
    itcz,
    stokesBoundaries,
    belts: filtered,
    streamlines,
  };
}

export interface StreamlineEvalOut {
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
}

const MAX_SAFE_STREAMLINE_COORD = 1e100;
const MAX_DIRECT_STREAMLINE_RAD = 1e12;
const TWO_PI = Math.PI * 2;

function sanitizeStreamlineLinear(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= MAX_SAFE_STREAMLINE_COORD
    ? v
    : fallback;
}

function sanitizeStreamlineAngleRad(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  if (Math.abs(v) <= MAX_DIRECT_STREAMLINE_RAD) return v;
  const wrapped = v % TWO_PI;
  return Number.isFinite(wrapped) ? wrapped : 0;
}

/**
 * Oblicza położenie i wektor styczny wzdłuż zamkniętej, gładkiej (C^∞) pętli 3D
 * cyrkulacji Stokesa–Coriolisa dla parametru fazowego s ∈ [0, 1):
 *   - s ∈ (0, 0,5): przyziemny wiatr powierzchniowy od kolumny osiadania (rStart)
 *                   do komina wznoszenia (rEnd) ze skrętem Coriolisa deltaLonRad,
 *   - s = 0,5:      pionowy komin wznoszenia (ITCZ lub front polarny ±60°),
 *   - s ∈ (0,5, 1): górnotroposferyczny prąd powrotny (antypasaty / prąd strumieniowy),
 *   - s = 0 / 1:    kolumna osiadania w wyżu podzwrotnikowym (±30°) lub biegunowym (±90°).
 */
export function evaluateWindStreamlineInPlace(
  spec: WindStreamlineSpec,
  sRaw: number,
  out: StreamlineEvalOut
): StreamlineEvalOut {
  const target: StreamlineEvalOut =
    out && typeof out === 'object' && !Object.isFrozen(out)
      ? out
      : { x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: 1 };
  const safeSpec: Partial<WindStreamlineSpec> =
    spec && typeof spec === 'object' ? spec : {};

  const safeSRaw = typeof sRaw === 'number' && Number.isFinite(sRaw) ? sRaw : 0;
  const s = ((safeSRaw % 1) + 1) % 1;
  const rStart = sanitizeStreamlineLinear(safeSpec.rStart, 0);
  const rEnd = sanitizeStreamlineLinear(safeSpec.rEnd, rStart);
  const lonStartRad = sanitizeStreamlineAngleRad(safeSpec.lonStartRad);
  const deltaLonRad = sanitizeStreamlineAngleRad(safeSpec.deltaLonRad);
  const yMid = sanitizeStreamlineLinear(safeSpec.yBase, 0.31);
  const yAmp = sanitizeStreamlineLinear(safeSpec.yArch, 0.268);

  const alpha = TWO_PI * s;
  const cosA = Math.cos(alpha);
  const sinA = Math.sin(alpha);
  const cos3A = Math.cos(3 * alpha);
  const sin3A = Math.sin(3 * alpha);

  const cShape = (cosA + 0.12 * cos3A) / 1.12;
  const dcShape = (-sinA - 0.36 * sin3A) / 1.12;
  const sShape = (sinA + 0.16 * sin3A) / 0.85;
  const dsShape = (cosA + 0.48 * cos3A) / 0.85;

  const rMid = 0.5 * (rStart + rEnd);
  const rAmp = 0.5 * (rEnd - rStart);
  const r = rMid - rAmp * cShape;
  const drDAlpha = -rAmp * dcShape;

  const lam = lonStartRad + deltaLonRad * 0.5 * (1 - cosA);
  const dlamDAlpha = deltaLonRad * 0.5 * sinA;
  const sinL = Math.sin(lam);
  const cosL = Math.cos(lam);

  const rawX = r * sinL;
  const rawY = yMid - yAmp * sShape;
  const rawZ = r * cosL;

  target.x = Number.isFinite(rawX) ? rawX + 0 : 0;
  target.y = Number.isFinite(rawY) ? rawY + 0 : 0;
  target.z = Number.isFinite(rawZ) ? rawZ + 0 : 0;

  const rawTx = drDAlpha * sinL + r * cosL * dlamDAlpha;
  const rawTy = -yAmp * dsShape;
  const rawTz = drDAlpha * cosL - r * sinL * dlamDAlpha;
  const len = Math.hypot(rawTx, rawTy, rawTz);
  if (Number.isFinite(len) && len > 1e-12) {
    const nx = rawTx / len;
    const ny = rawTy / len;
    const nz = rawTz / len;
    const normCheck = Math.hypot(nx, ny, nz);
    if (Number.isFinite(normCheck) && Math.abs(normCheck - 1) < 1e-6) {
      target.tx = nx + 0;
      target.ty = ny + 0;
      target.tz = nz + 0;
      return target;
    }
  }
  target.tx = 0;
  target.ty = 0;
  target.tz = 1;
  return target;
}

// ----------------------------------------------------------------------------
// 8. CZYSTOPOLSKI OPIS UKŁADU TORUSÓW STREFOWYCH, WIATRÓW I PROGÓW KOSMOGRAMU
// ----------------------------------------------------------------------------
export const ZONAL_TORUSES_GUIDE_TITLE_PL =
  'Opis Układu 6 Komórek Cyrkulacji Stokesa (3+3) i Progów Kosmogramu';

export const ZONAL_TORUSES_GUIDE_PARAGRAPHS_PL: readonly string[] = [
  'Warstwa hydrodynamiczna osadza na płaszczyźnie tarczy Ziemi (o promieniu 8,50 jednostki) sześć przeciwbieżnych komórek cyrkulacji troposferycznej Stokesa (3 + 3): Komórki Polarne, Komórki Ferrela oraz dwie sprzężone Komórki Hadleya spotykające się w sezonowo wędrującym kominie konwekcyjnym równika cieplnego ITCZ.',
  'Parzysta liczba komórek opisana gładką funkcją prądu Stokesa ψ(ρ, y, t) klasy C² eliminuje tarcie na granicach strefowych: sąsiednie torusy zazębiają się jak koła zębate ze wspólnym wznoszeniem w kominie ITCZ oraz na frontach polarnych (~60° Pn./Pd.) i wspólnym osiadaniem w wyżach podzwrotnikowych (~30° Pn./Pd.) oraz nad biegunami.',
  'Model rozdziela granice hydrodynamiczne wiatrów (~30°, ~60° i ruchome ITCZ) od astronomicznych i radiacyjnych progów nachylenia ekliptyki (±23,44° oraz ±66,56°). Złoty Słoneczny Torus Międzyzwrotnikowy (zakotwiczony pod dyskiem w węźle Serca Ziemi) wyznacza korytarz zenitalnego Słońca i dobowych obrotów osi Werteksu, natomiast kręgi podbiegunowe (±66,56°) sterują przejściem podziału domów z układu Placidusa na okołobiegunowy układ Regiomontanusa.',
  'Każda zamknięta pętla 3D wiatru odwzorowuje pełny obieg cząstki powietrza: dolną gałąź wiatru przyziemnego ze skrętem Coriolisa (pasaty północno- i południowo-wschodnie, umiarkowane wiatry zachodnie oraz podbiegunowe wiatry wschodnie), pionowy komin konwekcyjny, górnotroposferyczny prąd powrotny (antypasaty) oraz kolumnę osiadania.',
  'Pionowo w osi Otwartego Oka Północy wznosi się współosiowe wrzeciono dielektryczne z przewężeniem Pasa Planetoid i Ceres na wysokości 15 jednostek oraz parą sprzężonych ognisk biegunowych: Gwiazdą Polarną (+15,79) i Polaris Australis (-15,79).',
];
