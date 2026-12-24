import * as THREE from 'three';
import * as Astronomy from 'astronomy-engine';
import { CelestialPosition, ZodiacSign } from '../typy/astrologia';
import { ZODIAC_SIGNS } from './rachubaKosmogramu';
import {
  DEFAULT_PLANET_HEIGHTS,
  LILITH_BASE_Y,
  MOON_BASE_Y,
  OBLIQUITY_DEG,
  R_EARTH_DISK,
  R_EQUATOR_CIRCLE,
  R_OBSERVER_SPHERE,
  SUN_EQUINOX_Y,
  getLilithCorridorCoords,
  getLunarCorridorCoords,
  getSunCorridorCoords,
} from './wysokosciLeja';
import {
  GLEASON_HOLE_FRAC,
  projectGleasonDiskPolar,
} from './teksturaDyskuZiemi';
import { getOfficialAtmosphereAltitudesKm } from './profilAtmosfery';
import {
  computeNormalizedSynodicJumpU,
  computeSynodicPhaseJumpUnits,
  computeSynodicPhaseProgressQ,
} from './silnikFalPoddyskowych';
import {
  DISK_DIAMETER_KM,
  DISK_RADIUS_KM,
  KM_PER_DEG_MERIDIAN,
  KM_PER_SCENE_UNIT,
  SYNODIC_PHASE_AXIS_MAX_JUMP_UNITS,
} from './slownikModelu';

export { DISK_DIAMETER_KM, DISK_RADIUS_KM, KM_PER_DEG_MERIDIAN, KM_PER_SCENE_UNIT };

export type ScaleBenchmarkMode = 'gleason40k' | 'land35k';

export type DiurnalEyeletModeId =
  | 'pure-vertical'
  | 'shared-chord'
  | 'mixed-1'
  | 'mixed-2'
  | 'singular-lock';

/** Domyślna amplituda pionowej osi skoku fazy synodycznej Fortuny i Ducha: połowa promienia pierwszego torusa (0,5 × 4,25 = 2,125 jedn.) */
export const DEFAULT_MOON_LAYER_HEIGHT = SYNODIC_PHASE_AXIS_MAX_JUMP_UNITS;
/** Maksymalny skok pionowy Fortuny (w dół) i Punktu Ducha (w górę) w jednostkach sceny (2,125 jedn. w trygonach 120° i 240°) */
export const FORTUNA_MAX_VERTICAL_JUMP_UNITS = DEFAULT_MOON_LAYER_HEIGHT;

const GM_EARTH_MOON_KM3_S2 = 398600.4418 * (1 + 0.0123000371);
const AU_IN_KM = 149597870.7;

export interface BodyDistanceBreakdownKm {
  id: 'Sun' | 'Moon';
  label: string;
  symbol: string;
  torusLayerLabelPl: string;
  /** Promień korytarza ciała od środka dysku wewnątrz pierwszego turkusowego torusa (4,25 × 4,25) */
  torusRadiusUnits: number;
  /** Wysokość pionowa obiektu nad płaszczyzną dysku w jednostkach sceny wewnątrz pierwszego torusa */
  sceneHeightUnits: number;
  /** Pozioma odległość w jednostkach sceny od obserwatora (0,0,0) do rzutu obiektu na dysk */
  sceneGroundDistUnits: number;
  /** Rzeczywista skośna odległość 3D w jednostkach sceny od obserwatora do obiektu w pierwszym torusie */
  sceneSlantDistUnits: number;
  /** Wysokość nad dyskiem w kilometrach wg wybranej skali bazowej */
  domeHeightKm: number;
  /** Odległość pozioma po dysku w kilometrach */
  groundDistKm: number;
  /** Rzeczywista odległość skośna 3D od obserwatora do obiektu w km */
  slantDistKm: number;
  /** Pozorna odległość przeliczona przez rozciągniętą obwodowo miarę falową (zablokowaną w 1983 r.) */
  waveApparentSlantKm: number;
  /** Pozorna wysokość wyliczona z samego kąta wysokości nad horyzontem przy założeniu prostych promieni bez ugięcia */
  straightRayApparentHeightKm: number | null;
  /** Kąt wysokości nad horyzontem obserwatora wg efemeryd (°) */
  observedAltDeg: number;
  /** Kąt geometryczny prostoliniowy z obserwatora do obiektu w pierwszym torusie (°) */
  geometricDomeAltDeg: number;
  /** Wymagane sumaryczne ugięcie fali w ośrodku i ozonosferze (°) */
  rayBendingDeltaDeg: number;
  /** Podpunkt geograficzny na dysku (szerokość i długość) */
  subPointLatDeg: number;
  subPointLonDeg: number;
}

export interface MeterStretchDiagnostics {
  observerLatDeg: number;
  observerRadiusUnits: number;
  /** Odległość od Otwartego Oka Północy (90°N) wg aktywnej skali */
  observerRadialActiveKm: number;
  /** Odległość drogowa od otworu północnego (90°N) w skali bezkolizyjnej Ø 35 000 km */
  observerRadialLandKm: number;
  /** Odległość na siatce równoodległościowej Ø 40 030 km */
  observerRadialGleasonKm: number;
  /** Ile kilometrów przypada na 1 jednostkę sceny w północnym wzorcu 1:1 (10 000 km / 4,25 jedn.) */
  kmPerSceneUnitNorth: number;
  /** Ile kilometrów przypada na 1 jednostkę sceny na siatce Ø 40 030 km (20 015 km / 8,50 jedn.) */
  kmPerSceneUnitGleason: number;
  /** Fizyczny obwód równoleżnika obserwatora na dysku Ø 40 030 km */
  diskParallelCircumferenceKm: number;
  /** Pozorny obwód równoleżnika wyliczany z czasu przelotu fali świetlnej */
  wavePhaseCircumferenceKm: number;
  /** Gładki współczynnik obwodowego wydłużenia metra falowego (1,0000 w Oku Północy, 1,0763 ≈ 1,08 w Polsce, 1,5708 na Równiku, ~2,55–2,60 w Australii, 6,8694 na Kole Podbiegunowym Pd.) */
  waveMeterStretchFactor: number;
  /** Wysokość sklepienia pierwszego torusa rogowego (4,25 × 4,25) bezpośrednio nad obserwatorem */
  torus1VaultHeightUnits: number;
  torus1VaultHeightKm: number;
  /** Lokalna wysokość tropopauzy i szczytu ozonosfery 1:1 nad obserwatorem */
  observerTropopauseKm: number;
  observerOzonePeakKm: number;
  observerOzoneTopKm: number;
}

export interface FortunaSpiritColumn3D {
  /** Informacja pomocnicza czy Słońce znajduje się nad horyzontem (gałęzie fazowe pozostają w 100% ciągłe bez przeskoku!) */
  isDayFormula: boolean;
  ascLonDeg: number;
  sunLonDeg: number;
  moonLonDeg: number;
  /** Ciągłe długości ekliptyczne Fortuny (Asc + Księżyc − Słońce) oraz Punktu Ducha (Asc + Słońce − Księżyc) */
  fortunaLonDeg: number;
  antiFortunaLonDeg: number;
  spiritLonDeg: number;
  antiSpiritLonDeg: number;
  /** Klasyczne długości z przełączeniem dzienno-nocnym (wyłącznie informacyjnie do porównania) */
  fortunaSectLonDeg: number;
  spiritSectLonDeg: number;
  lunarPhaseAngleDeg: number;
  diurnalAlphaDeg: number;
  isWaxingPhase: boolean;
  /** Pozycje kątowe obu przerywanych osi symetrii obracających się z połową prędkości dobowej */
  fortunaSymAxisLonDeg: number;
  spiritSymAxisLonDeg: number;
  /** Pięć punktów zakotwiczenia na okręgu horyzontu obserwatora (promień 17,00) */
  ascDial: THREE.Vector3;
  sunDial: THREE.Vector3;
  moonDial: THREE.Vector3;
  fortDial: THREE.Vector3;
  spiritDial: THREE.Vector3;
  /** Aktywne pary cięciw tworzące skrzyżowanie dla Fortuny i Punktu Ducha (wolne od osobliwości) */
  activeFortunaChords: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  activeSpiritChords: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  /** Dokładne punkty przecięcia cięciw w scenie 3D na poziomie y = yPlane oraz środek mostka fazowego na płaszczyźnie tarczy (y = yPlane) */
  fortunaEye2D: THREE.Vector3;
  spiritEye2D: THREE.Vector3;
  phaseBridgeMidpointWorld: THREE.Vector3;
  /** Promienie bezosobliwościowe r na kole jednostkowym dla obu przecięć cięciw */
  fortunaUnitRadius: number;
  spiritUnitRadius: number;
  /** Odległość środka mostka fazowego (y = 0) od środka obserwatora w ułamku promienia koła (0..1) oraz w jednostkach dysku (0..8,50) */
  phaseBridgeMidpointUnitRadius: number;
  midpointDiskUnits: number;
  /** Rozpięcie pary punktów na kole jednostkowym (0,000 w nów i pełnię, 0,618 przy 63,4°, 1,000 w kwadrze, 1,618 przy 116,6°, szczyt 1,732 w trygonie) */
  unitSpread: number;
  /** Znormalizowany ułamek pełnego skoku pionowego względem szczytu trygonu (0..1) */
  strokeFraction: number;
  /** Skok pionowy ze znakiem fazy synodycznej: (8,50 / (3√3)) · sin(ψ) · (1 − cos(ψ)) ∈ [−2,125, +2,125] */
  signedPhaseJumpUnits: number;
  /** Bezwzględny skok pionowy w jednostkach sceny (0,00 do 2,125 jedn.) */
  verticalJumpUnits: number;
  /** Znormalizowany postęp fazy synodycznej między nowiem a pełnią: q_faza(ψ) = (1 − cos(ψ))/2 ∈ [0, 1] */
  synodicPhaseProgressQ: number;
  /** Znormalizowana amplituda pionowej osi skoku fazy synodycznej: u_faza(ψ) ∈ [−1, +1] */
  normalizedSynodicJumpU: number;
  /** Pozycja 3D dolnego węzła Fortuny (⊗) pionowo pod przecięciem turkusowych cięciw (x_F, yPlane − |ΔY_faza(ψ)|, z_F) */
  fortunaLower3D: THREE.Vector3;
  /** Pozycja 3D górnego węzła Punktu Ducha (⦶) pionowo nad przecięciem fioletowych cięciw (x_D, yPlane + |ΔY_faza(ψ)|, z_D) */
  spiritUpper3D: THREE.Vector3;
  /** Bieżący dobowy tryb pracy pary oczek */
  diurnalModeId: DiurnalEyeletModeId;
  diurnalModeLabelPl: string;
  diurnalModeDetailPl: string;
  /** Kamień milowy fazy Księżyca */
  milestoneLabelPl: string;
  milestoneDetailPl: string;
  isAtMilestone: boolean;
  nearestMilestoneDeltaDeg: number;
}

export interface SubDiskCoreDiagnostics {
  /** Średnia oś dwubiegunowego Rdzenia Poddyskowego (Lilith ⚸ – Selena ⯝) */
  meanLilithLonDeg: number;
  meanLilithSignStr: string;
  selenaLonDeg: number;
  selenaSignStr: string;
  /** Chwilowa (oskulacyjna) oś Rdzenia Poddyskowego wyznaczona z wektora stanu Księżyca */
  oscLilithLonDeg: number;
  oscLilithSignStr: string;
  oscSelenaLonDeg: number;
  oscSelenaSignStr: string;
  /** Chwilowe wychylenie osi rdzenia względem średniego biegu (°; zakres pełny ELP-2000/82: −30,32° do +30,83°) */
  oscLilithOffsetDeg: number;
  /** Składowa miesięczna ewekcyjna (15,43°, okres 31,81 d) oraz składowa półroczna słoneczna (9,63°, okres 205,89 d) */
  monthlyWaveDeg: number;
  solarWaveDeg: number;
  /** Chwilowa prędkość kątowa oskulacyjnej osi rdzenia (°/dobę) oraz stan wsteczny / prosty */
  oscLilithSpeedDegPerDay: number;
  isOscLilithRetrograde: boolean;
  /** Stały udział ruchu wstecznego rdzenia hamowanego polem górnego Słońca (55,79% czasu) */
  retrogradeDutyPercent: number;
  /** Centralna gardziel Węzłów Księżycowych (☊–☋) w Otwartym Oku Północy */
  northNodeLonDeg: number;
  northNodeSignStr: string;
  southNodeLonDeg: number;
  southNodeSignStr: string;
  /** Odległość Księżyca od osi gardzieli węzłowej (0°..90°) oraz biegunowość węzła (+1 przy ☊, −1 przy ☋) */
  nodalAxisDistanceDeg: number;
  nodePolarity: 1 | -1;
  /** Ostry kąt skrzyżowania osi Gardzieli Węzłów (☊–☋) z osią Rdzenia Lilith–Selena (0°..90°) */
  axialIntersectionAngleDeg: number;
  /** Pełny kąt fazowy Lilith względem Węzła Północnego (0°..360°) oraz faza dudnienia Seleny względem Węzła (+60,0302°/rok, okres 5,9970 r.) */
  lilithFromNorthNodeDeg: number;
  sixYearBeatPhaseDeg: number;
  /** Postęp półcyklu zrównania osi (2,9985 r. = 1095,18 dnia) w procentach */
  threeYearAlignmentPct: number;
  /** Szacowana liczba dni do najbliższego pełnego nałożenia osi Gardzieli Węzłów i Rdzenia Lilith–Selena */
  daysToNextAxialAlignment: number;
  /** Postęp pełnego cyklu dudnienia (5,9970 r. = 2190,35 dnia) w procentach */
  sixYearBeatPct: number;
  beatStatusLabelPl: string;
  /** Współrzędne 3D pod dyskiem wewnątrz dolnej komory pierwszego torusa (r = 4,25, środek y = −2,25 pod Okiem Północy) */
  subCoreCenterWorld: THREE.Vector3;
  lilithSubWorld: THREE.Vector3;
  selenaSubWorld: THREE.Vector3;
}

export interface FortunaEyeAnalysis {
  column: FortunaSpiritColumn3D;
  fortunaSignStr: string;
  antiFortunaSignStr: string;
  spiritSignStr: string;
  antiSpiritSignStr: string;
  fortunaSymAxisSignStr: string;
  spiritSymAxisSignStr: string;
  lunarPhaseLabelPl: string;
  /** Skok pionowy przeliczony na kilometry (±km od płaszczyzny dysku; w trygonie ±5 004 km) */
  verticalJumpKm: number;
  /** Całkowite rozpięcie pionowe między dolnym oczkiem Fortuny a górnym oczkiem Ducha (km; w trygonie 10 007,5 km) */
  totalVerticalSpanKm: number;
  /** Odległość pozioma środka mostka fazowego (y = 0) od obserwatora przeliczona na kilometry tarczy dysku (km) */
  phaseBridgeMidpointOffsetKm: number;
}

export interface CelestialResearchSnapshot {
  sun: BodyDistanceBreakdownKm;
  moon: BodyDistanceBreakdownKm;
  meter: MeterStretchDiagnostics;
  fortunaEye: FortunaEyeAnalysis;
  subDiskCore: SubDiskCoreDiagnostics;
}

const norm360 = (deg: number): number => (((deg % 360) + 360) % 360);

const signedDelta180 = (aDeg: number, bDeg: number): number => {
  let d = norm360(aDeg - bDeg);
  if (d > 180) d -= 360;
  return d;
};

export function formatZodiacDegreePl(lonDeg: number): string {
  const norm = norm360(lonDeg);
  const signIdx = Math.floor(norm / 30) % 12;
  const inSign = norm - signIdx * 30;
  const deg = Math.floor(inSign);
  const min = Math.floor((inSign - deg) * 60);
  const sign: ZodiacSign = ZODIAC_SIGNS[signIdx];
  return `${deg.toString().padStart(2, '0')}°${min.toString().padStart(2, '0')}' ${sign.symbol} ${sign.name}`;
}

/** Konwersja daty na Dzień Juliański UT1 */
export function dateToJulianDayUt1(dateObj: Date): number {
  return 2440587.5 + dateObj.getTime() / 86400000.0;
}

/**
 * Ścisły czas gwiazdowy południka obserwatora (RAMC / LST) w stopniach z pełnymi wyrazami wiekowymi IAU.
 * Zastępuje ekliptyczną długość Górowania, usuwając dobowe chybotanie tarczy o ±2,47° (±430,8 km na Równiku).
 */
export function computeRamcDegFromJdUt1(
  jdUt1: number,
  observerLonEastDeg: number
): number {
  const d = jdUt1 - 2451545.0;
  const T = d / 36525.0;
  const gmstDeg =
    280.46061837 +
    360.98564736629 * d +
    0.000387933 * T * T -
    (T * T * T) / 38710000.0;
  return norm360(gmstDeg + observerLonEastDeg);
}

/**
 * Gładki współczynnik obwodowego wydłużenia metra falowego od samego Oka Bieguna Północnego (90°N) po Antarktydę:
 * - 90,00°N (Oko Północy): 1,0000×
 * - 52,23°N (Warszawa): 1,0763× (≈ 1,08×)
 * - 0,00° (Równik): 1,5708× (π/2)
 * - −33,87°S (Sydney): 2,6016×
 * - −66,56°S (Koło Podbiegunowe Pd.): 6,8694×
 */
export function waveMeterStretchFactor(latDeg: number, maxCap = 50.0): number {
  const colatitudeDeg = THREE.MathUtils.clamp(90.0 - latDeg, 0.0, 179.9);
  const theta = (colatitudeDeg * Math.PI) / 180.0;
  if (theta < 1e-4) {
    return 1.0 + (theta * theta) / 6.0 + (7.0 * Math.pow(theta, 4)) / 360.0;
  }
  const rawStretch = theta / Math.sin(theta);
  return Math.min(rawStretch, maxCap);
}

/** Wysokość sklepienia pierwszego torusa rogowego (R = r = 4,25) w jednostkach sceny dla zadanego promienia od Oka Północy */
export function getFirstHornTorusVaultHeight(radiusSceneUnits: number): number {
  const r = THREE.MathUtils.clamp(radiusSceneUnits, 0.0, R_EARTH_DISK);
  return Math.sqrt(Math.max(0.0, r * (R_EARTH_DISK - r)));
}

/**
 * Promień lądowy w km od środka (90°N) na dysku bezkolizyjnym Ø 35 000 km (R_max = 17 500 km).
 */
export function getCollisionFreeLandRadiusKm(latDeg: number): number {
  const lat = THREE.MathUtils.clamp(latDeg, -90, 90);
  if (lat >= 0) {
    return ((90 - lat) / 90) * 10000;
  }
  const southDeg = -lat;
  if (southDeg <= 55) {
    return 10000 + (southDeg / 55) * 6115;
  }
  return 16115 + ((southDeg - 55) / 35) * (17500 - 16115);
}

/**
 * Odtwarza układ współrzędnych 3D sceny PrzestrzennyDysk3D 1:1 ze ścisłym czasem gwiazdowym południka (RAMC).
 */
export function computeObserverSceneFrame(
  lat: number,
  lon: number,
  positions: CelestialPosition[],
  currentDate: Date = new Date()
) {
  const clampedLat = Math.max(-90, Math.min(90, lat));
  const { r: gpsR, angleRad: obsPinAng } = projectGleasonDiskPolar(
    clampedLat,
    lon,
    R_EARTH_DISK
  );

  const ascEntry = positions.find((p) => p.id === 'Asc');
  const ascLon = ascEntry?.lon ?? 0;

  const getCCWAngle = (lonVal: number): number =>
    ((((lonVal % 360) + 360) % 360) * Math.PI) / 180;

  const ccwVecXZ = (radius: number, angleRad: number, y = 0): THREE.Vector3 =>
    new THREE.Vector3(radius * Math.cos(angleRad), y, -radius * Math.sin(angleRad));

  // Ścisły jednostajny obrót gwiazdowy dysku Ziemi (RAMC z pełnymi wyrazami wiekowymi)
  const jdUt1 = dateToJulianDayUt1(currentDate);
  const ramcDeg = computeRamcDegFromJdUt1(jdUt1, lon);
  const ramcAngle = getCCWAngle(ramcDeg);
  const observerLonRad = (lon * Math.PI) / 180;
  const diskRotY = ramcAngle + Math.PI / 2 - observerLonRad;

  const rimLx = R_EARTH_DISK * Math.sin(obsPinAng);
  const rimLz = R_EARTH_DISK * Math.cos(obsPinAng);
  const obsLx = gpsR * Math.sin(obsPinAng);
  const obsLz = gpsR * Math.cos(obsPinAng);
  const cosDisk = Math.cos(diskRotY);
  const sinDisk = Math.sin(diskRotY);
  const diskCenterX = -(rimLx * cosDisk + rimLz * sinDisk);
  const diskCenterZ = -(-rimLx * sinDisk + rimLz * cosDisk);

  const obsWorldX = diskCenterX + obsLx * cosDisk + obsLz * sinDisk;
  const obsWorldZ = diskCenterZ - obsLx * sinDisk + obsLz * cosDisk;
  const gpsAxisPivot = new THREE.Vector3(obsWorldX, 0, obsWorldZ);

  const skyApexWorld = new THREE.Vector3(0, R_OBSERVER_SPHERE, 0);
  const shaftAxisUnit = skyApexWorld.clone().sub(gpsAxisPivot).normalize();
  const bOuter = -(obsWorldX * shaftAxisUnit.x + obsWorldZ * shaftAxisUnit.z);
  const cOuter = obsWorldX * obsWorldX + obsWorldZ * obsWorldZ - R_OBSERVER_SPHERE * R_OBSERVER_SPHERE;
  const discOuter = Math.sqrt(Math.max(0, bOuter * bOuter - cOuter));
  const epsLowerWorld = gpsAxisPivot
    .clone()
    .addScaledVector(shaftAxisUnit, bOuter - discOuter);

  const getCircleHitFromGps = (
    dirXZ: THREE.Vector3,
    targetRadius: number,
    yLevel = 0
  ): THREE.Vector3 => {
    const b = -(obsWorldX * dirXZ.x + obsWorldZ * dirXZ.z);
    const c = obsWorldX * obsWorldX + obsWorldZ * obsWorldZ - targetRadius * targetRadius;
    const disc = Math.max(0, b * b - c);
    const t = Math.max(0.02, b + Math.sqrt(disc));
    return new THREE.Vector3(obsWorldX + dirXZ.x * t, yLevel, obsWorldZ + dirXZ.z * t);
  };

  const diskLatLonWorld = (latVal: number, lonVal: number, y = 0): THREE.Vector3 => {
    const { r, angleRad } = projectGleasonDiskPolar(latVal, lonVal, R_EARTH_DISK);
    const lx = r * Math.sin(angleRad);
    const lz = r * Math.cos(angleRad);
    const cosR = Math.cos(diskRotY);
    const sinR = Math.sin(diskRotY);
    return new THREE.Vector3(
      diskCenterX + lx * cosR + lz * sinR,
      y,
      diskCenterZ - lx * sinR + lz * cosR
    );
  };

  return {
    clampedLat,
    gpsR,
    jdUt1,
    ramcDeg,
    diskRotY,
    diskCenterX,
    diskCenterZ,
    gpsAxisPivot,
    shaftAxisUnit,
    ascLon,
    getCCWAngle,
    ccwVecXZ,
    getCircleHitFromGps,
    diskLatLonWorld,
    epsLowerWorld,
  };
}

/**
 * Bezosobliwościowa, ciągła fazowo konstrukcja pionowej osi skoku fazy synodycznej (±2,125 jedn.)
 * między Fortuną (⊗), środkiem mostka fazowego na płaszczyźnie tarczy (y = yPlane) a Punktem Ducha (⦶),
 * zgodna 1:1 z przecięciem cięciw w scenie 3D na obręczy Zodiaku (promień rCircle = 17,00):
 * - dolny węzeł Fortuny (⊗) schodzi pionowo (−Y) bezpośrednio pod przecięciem turkusowych cięciw (fortunaEye2D),
 * - górny węzeł Punktu Ducha (⦶) unosi się pionowo (+Y) bezpośrednio nad przecięciem fioletowych cięciw (spiritEye2D),
 * - odcinek 3D łączący oba węzły przechodzi dokładnie przez środek mostka fazowego na płaszczyźnie tarczy (y = yPlane).
 */
export function computeFortunaSpiritColumn3D(
  ascLonDeg: number,
  sunLonDeg: number,
  moonLonDeg: number,
  rCircle: number = R_OBSERVER_SPHERE,
  yPlane = 0
): FortunaSpiritColumn3D {
  const ascNorm = norm360(ascLonDeg);
  const sunNorm = norm360(sunLonDeg);
  const moonNorm = norm360(moonLonDeg);

  const deltaDeg = norm360(moonNorm - sunNorm); // kąt fazy Księżyca ψ (0..360°)
  const alphaDeg = norm360(ascNorm - sunNorm); // kąt dobowy Wschód–Słońce h (0..360°)
  const isDayFormula = alphaDeg < 180;
  const isWaxingPhase = deltaDeg > 0 && deltaDeg < 180;

  // Ciągłe gałęzie fazowe (eliminujące gwałtowny przeskok oczek o wschodzie i zachodzie Słońca):
  // Fortuna: λ_F = ASC + (Księżyc − Słońce), Duch: λ_D = ASC − (Księżyc − Słońce)
  const lotPlusLon = norm360(ascNorm + deltaDeg);
  const lotMinusLon = norm360(ascNorm - deltaDeg);

  const fortunaLonDeg = lotPlusLon;
  const spiritLonDeg = lotMinusLon;
  const fortunaSectLonDeg = isDayFormula ? lotPlusLon : lotMinusLon;
  const spiritSectLonDeg = isDayFormula ? lotMinusLon : lotPlusLon;
  const antiFortunaLonDeg = norm360(fortunaLonDeg + 180);
  const antiSpiritLonDeg = norm360(spiritLonDeg + 180);

  const toVecXZ = (lonVal: number, radiusVal: number, yVal = yPlane): THREE.Vector3 => {
    const rad = (norm360(lonVal) * Math.PI) / 180;
    return new THREE.Vector3(
      radiusVal * Math.cos(rad),
      yVal,
      -radiusVal * Math.sin(rad)
    );
  };

  const ascDial = toVecXZ(ascNorm, rCircle, yPlane);
  const sunDial = toVecXZ(sunNorm, rCircle, yPlane);
  const moonDial = toVecXZ(moonNorm, rCircle, yPlane);
  const fortDial = toVecXZ(fortunaLonDeg, rCircle, yPlane);
  const spiritDial = toVecXZ(spiritLonDeg, rCircle, yPlane);

  // Bezosobliwościowa funkcja promieniowa na kole jednostkowym obróconym zgodnie z rzeczywistą Tarczą Zodiaku 3D:
  // a = cos(ψ/2), b_F = cos(h/2), b_D = cos((h − ψ)/2)
  const deltaHalfRad = ((deltaDeg * 0.5) * Math.PI) / 180;
  const alphaHalfRad = ((alphaDeg * 0.5) * Math.PI) / 180;
  const diffHalfRad = (((alphaDeg - deltaDeg) * 0.5) * Math.PI) / 180;

  const p1 = Math.cos(deltaHalfRad);
  const p2Plus = Math.cos(alphaHalfRad);
  const p2Minus = Math.cos(diffHalfRad);

  const safeRadial = (a: number, b: number): number => {
    const denom = Math.max(a * a, b * b);
    if (denom < 1e-12) return 0;
    return (a * b) / denom;
  };

  const rPlusSigned = safeRadial(p1, p2Plus);
  const rMinusSigned = safeRadial(p1, p2Minus);

  const axisPlusLon = norm360(sunNorm + (alphaDeg + deltaDeg) * 0.5);
  const axisMinusLon = norm360(sunNorm + alphaDeg * 0.5);

  const fortunaEye2D = toVecXZ(axisPlusLon, rPlusSigned * rCircle, yPlane);
  const spiritEye2D = toVecXZ(axisMinusLon, rMinusSigned * rCircle, yPlane);

  // Aktywne cięciwy przecinające się wewnątrz koła dla ciągłej Fortuny (L+) oraz ciągłego Punktu Ducha (L-)
  const plusOnSunMoonChord = Math.abs(p1) <= Math.abs(p2Plus);
  const minusOnSunMoonChord = Math.abs(p1) <= Math.abs(p2Minus);

  const activeFortunaChords: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] =
    plusOnSunMoonChord
      ? [ascDial, fortDial, sunDial, moonDial]
      : [sunDial, ascDial, moonDial, fortDial];

  const activeSpiritChords: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] =
    minusOnSunMoonChord
      ? [ascDial, spiritDial, sunDial, moonDial]
      : [sunDial, spiritDial, moonDial, ascDial];

  const fortunaUnitRadius = Math.abs(rPlusSigned);
  const spiritUnitRadius = Math.abs(rMinusSigned);

  const fortunaSymAxisLonDeg =
    rPlusSigned >= 0 ? axisPlusLon : norm360(axisPlusLon + 180);
  const spiritSymAxisLonDeg =
    rMinusSigned >= 0 ? axisMinusLon : norm360(axisMinusLon + 180);

  const phaseBridgeMidpointWorld = fortunaEye2D.clone().add(spiritEye2D).multiplyScalar(0.5);
  phaseBridgeMidpointWorld.y = yPlane;

  const phaseBridgeMidpointUnitRadius =
    rCircle > 1e-6
      ? Math.hypot(phaseBridgeMidpointWorld.x, phaseBridgeMidpointWorld.z) / rCircle
      : 0;
  const midpointDiskUnits = phaseBridgeMidpointUnitRadius * R_EARTH_DISK;

  const unitSpread =
    rCircle > 1e-6 ? fortunaEye2D.distanceTo(spiritEye2D) / rCircle : 0;

  // Pionowa oś skoku fazy synodycznej zsynchronizowana z kątem ψ = λ_Księżyca − λ_Słońca:
  // ΔY_faza(ψ) = (8,50 / (3√3)) · sin(ψ) · (1 − cos(ψ)) ∈ [−2,125, +2,125]
  // Zbieżność 0 w Nowiu (0°), szczyt +2,125 w Trygonie rosnącym (120°),
  // ponowna zbieżność 0 w środku tarczy w Pełni (180°) oraz −2,125 w Trygonie ubywającym (240°).
  const signedPhaseJumpUnits = computeSynodicPhaseJumpUnits(deltaDeg);
  const verticalJumpUnits = Math.abs(signedPhaseJumpUnits);
  const strokeFraction = THREE.MathUtils.clamp(
    verticalJumpUnits / FORTUNA_MAX_VERTICAL_JUMP_UNITS,
    0,
    1
  );
  const synodicPhaseProgressQ = computeSynodicPhaseProgressQ(deltaDeg);
  const normalizedSynodicJumpU = computeNormalizedSynodicJumpU(deltaDeg);

  // Zgodność 1:1 z przecięciem cięciw w 3D oraz amplitudą |ΔY_faza(ψ)|:
  // - dolny węzeł Fortuny (⊗) schodzi pod płaszczyznę tarczy: Y_Fortuna(ψ) = yPlane − |ΔY_faza(ψ)| (do −2,125 w trygonach 120° i 240°),
  // - górny węzeł Punktu Ducha (⦶) wznosi się nad płaszczyznę tarczy: Y_Duch(ψ) = yPlane + |ΔY_faza(ψ)| (do +2,125 w trygonach 120° i 240°),
  // - zbieżność 0,000 na płaszczyźnie tarczy w Nowiu (0°) i Pełni (180°); znak signedPhaseJumpUnits określa zwrot wektora fazy.
  const fortunaLower3D = new THREE.Vector3(
    fortunaEye2D.x,
    yPlane - verticalJumpUnits,
    fortunaEye2D.z
  );
  const spiritUpper3D = new THREE.Vector3(
    spiritEye2D.x,
    yPlane + verticalJumpUnits,
    spiritEye2D.z
  );

  // Klasyfikacja czterech dobowych trybów pracy pary oczek
  let diurnalModeId: DiurnalEyeletModeId;
  let diurnalModeLabelPl: string;
  let diurnalModeDetailPl: string;

  const nearNewMoon = deltaDeg < 1.5 || deltaDeg > 358.5;
  const nearFullMoon = Math.abs(deltaDeg - 180) < 1.5;

  if (nearFullMoon) {
    diurnalModeId = 'singular-lock';
    diurnalModeLabelPl = 'Pełne zwarcie centralne w obserwatorze';
    diurnalModeDetailPl =
      'W uściślonej pełni oba oczka oraz żółta kulka stoją nieruchomo przez całą dobę dokładnie na pionie obserwatora.';
  } else if (nearNewMoon) {
    diurnalModeId = 'singular-lock';
    diurnalModeLabelPl = 'Zwarcie boczne (okrąg o promieniu połowy tarczy)';
    diurnalModeDetailPl =
      'W nów oba oczka sklejają się w żółtej kulce i zataczają boczny okrąg przechodzący przez obserwatora o zachodzie Słońca.';
  } else if (!plusOnSunMoonChord && !minusOnSunMoonChord) {
    diurnalModeId = 'pure-vertical';
    diurnalModeLabelPl = 'Czysty pion horyzontalny (stałe rozpięcie)';
    diurnalModeDetailPl =
      'Mostek obu oczek stoi prostopadle do osi wschodu i zachodu, trzymając stały skok pionowy bez przeskoku o wschodzie i zachodzie.';
  } else if (plusOnSunMoonChord && minusOnSunMoonChord) {
    diurnalModeId = 'shared-chord';
    diurnalModeLabelPl = 'Wspólna cięciwa Słońce–Księżyc';
    diurnalModeDetailPl =
      'Oba oczka jadą razem po tej samej cięciwie łączącej Słońce z Księżycem, płynnie zmieniając skok pionowy.';
  } else if (!plusOnSunMoonChord && minusOnSunMoonChord) {
    diurnalModeId = 'mixed-1';
    diurnalModeLabelPl = 'Tryb przejściowy pierwszy (cięciwa + ramię pionu)';
    diurnalModeDetailPl =
      'Oczko Fortuny trzyma już ramię prostopadłe do horyzontu, podczas gdy Punkt Ducha domyka ruch po cięciwie Świateł.';
  } else {
    diurnalModeId = 'mixed-2';
    diurnalModeLabelPl = 'Tryb przejściowy drugi (zamiana prowadzenia pary)';
    diurnalModeDetailPl =
      'Oczko Fortuny jedzie po cięciwie Słońce–Księżyc, a Punkt Ducha prowadzi po ramieniu czystego pionu bez zamiany półprzestrzeni.';
  }

  // Kamienie milowe fazy Księżyca (przy skoku maksymalnym ±2,125 jedn.)
  const milestones: {
    targets: number[];
    label: string;
    detail: string;
  }[] = [
    {
      targets: [0, 360],
      label: 'Nów — zwarcie boczne (0,000 · skok 0,00 jedn.)',
      detail: 'Skok pionowy wygaszony do zera; żółta kulka zatacza boczny okrąg 0,5 R i mija środek obserwatora o zachodzie.',
    },
    {
      targets: [63.435, 296.565],
      label: 'Mniejszy Złoty Podział (0,618 · faza 63,4°)',
      detail: 'W oknie czystego pionu rozpięcie pary osiąga mniejszy odcinek Złotego Podziału (0,618 · skok ±0,81 jedn.).',
    },
    {
      targets: [90, 270],
      label: 'Kwadra — pion jednostkowy (1,000 · skok ±1,64 jedn.)',
      detail: 'Doba dzieli się równo na 4 sześciogodzinne tryby pracy, a skok wału osiąga ±1,64 jednostki.',
    },
    {
      targets: [116.565, 243.435],
      label: 'Większy Złoty Podział (1,618 · faza 116,6°)',
      detail: 'Rozpięcie pary trafia dokładnie w pełną Złotą Liczbę (1,618 · skok ±2,12 jedn.).',
    },
    {
      targets: [120, 240],
      label: 'Trygon — miesięczny szczyt skoku (1,732 · ±2,125 jedn.)',
      detail: 'Największe w całym miesiącu rozpięcie (pierwiastek z trzech = 1,732), osiągające pełną połowę promienia pierwszego torusa (±2,125 jedn.).',
    },
    {
      targets: [137.508, 222.492],
      label: 'Złoty Kąt fazowy (137,5°)',
      detail: 'Punkt przejścia spiralnego między szczytem trygonu a centralnym zwarciem pełni.',
    },
    {
      targets: [180],
      label: 'Pełnia — zwarcie centralne w obserwatorze (0,000 · skok 0,00 jedn.)',
      detail: 'Oba oczka i żółta kulka zwierają się na poziomie dysku w samym środku na pionie obserwatora.',
    },
  ];

  let bestMilestone = milestones[0];
  let bestDelta = 999;
  for (const ms of milestones) {
    for (const t of ms.targets) {
      const d = Math.abs(deltaDeg - t);
      if (d < bestDelta) {
        bestDelta = d;
        bestMilestone = ms;
      }
    }
  }

  return {
    isDayFormula,
    ascLonDeg: ascNorm,
    sunLonDeg: sunNorm,
    moonLonDeg: moonNorm,
    fortunaLonDeg,
    antiFortunaLonDeg,
    spiritLonDeg,
    antiSpiritLonDeg,
    fortunaSectLonDeg,
    spiritSectLonDeg,
    lunarPhaseAngleDeg: deltaDeg,
    diurnalAlphaDeg: alphaDeg,
    isWaxingPhase,
    fortunaSymAxisLonDeg,
    spiritSymAxisLonDeg,
    ascDial,
    sunDial,
    moonDial,
    fortDial,
    spiritDial,
    activeFortunaChords,
    activeSpiritChords,
    fortunaEye2D,
    spiritEye2D,
    phaseBridgeMidpointWorld,
    fortunaUnitRadius,
    spiritUnitRadius,
    phaseBridgeMidpointUnitRadius,
    midpointDiskUnits,
    unitSpread,
    strokeFraction,
    signedPhaseJumpUnits,
    verticalJumpUnits,
    synodicPhaseProgressQ,
    normalizedSynodicJumpU,
    fortunaLower3D,
    spiritUpper3D,
    diurnalModeId,
    diurnalModeLabelPl,
    diurnalModeDetailPl,
    milestoneLabelPl: bestMilestone.label,
    milestoneDetailPl: bestMilestone.detail,
    isAtMilestone: bestDelta <= 2.4,
    nearestMilestoneDeltaDeg: bestDelta,
  };
}

/**
 * Wyznacza dokładną oskulacyjną długość ekliptyczną osi apogeum (Prawdziwej Lilith) z wektora położenia i prędkości Księżyca.
 */
function computeOsculatingLilithLonAtDate(dateObj: Date): number {
  const t = new Astronomy.AstroTime(dateObj);
  const st = Astronomy.GeoMoonState(t);
  const oblRad = (Astronomy.e_tilt(t).tobl * Math.PI) / 180;
  const cosO = Math.cos(oblRad);
  const sinO = Math.sin(oblRad);

  const rx = st.x * AU_IN_KM;
  const ry = (st.y * cosO + st.z * sinO) * AU_IN_KM;
  const rz = (-st.y * sinO + st.z * cosO) * AU_IN_KM;

  const vx = (st.vx * AU_IN_KM) / 86400;
  const vy = ((st.vy * cosO + st.vz * sinO) * AU_IN_KM) / 86400;
  const vz = ((-st.vy * sinO + st.vz * cosO) * AU_IN_KM) / 86400;

  const rMag = Math.hypot(rx, ry, rz);
  const vSq = vx * vx + vy * vy + vz * vz;
  const rDotV = rx * vx + ry * vy + rz * vz;

  // Wektor mimośrodu wskazuje perygeum (Selenę); wektor przeciwny wskazuje apogeum (Lilith)
  const ex = ((vSq - GM_EARTH_MOON_KM3_S2 / rMag) * rx - rDotV * vx) / GM_EARTH_MOON_KM3_S2;
  const ey = ((vSq - GM_EARTH_MOON_KM3_S2 / rMag) * ry - rDotV * vy) / GM_EARTH_MOON_KM3_S2;

  return norm360((Math.atan2(-ey, -ex) * 180) / Math.PI);
}

export function computeCelestialResearchSnapshot(
  positions: CelestialPosition[],
  lat: number,
  lon: number,
  planetHeights: Record<string, number> = DEFAULT_PLANET_HEIGHTS,
  scaleMode: ScaleBenchmarkMode = 'gleason40k',
  currentDate: Date = new Date()
): CelestialResearchSnapshot {
  const frame = computeObserverSceneFrame(lat, lon, positions, currentDate);

  // 1. Diagnostyka skali kilometrowej (domyślnie Ø 40 030 km, R = 20 015 km) oraz gładkiego wydłużania metra falowego
  const kmPerSceneUnitNorth = 10000.0 / R_EQUATOR_CIRCLE; // 2352,941 km/jedn.
  const kmPerSceneUnitGleason = KM_PER_SCENE_UNIT; // 2354,706 km/jedn. (20 015 / 8,50)
  const baseKmPerUnit =
    scaleMode === 'gleason40k' ? kmPerSceneUnitGleason : kmPerSceneUnitNorth;

  const observerRadialLandKm = getCollisionFreeLandRadiusKm(frame.clampedLat);
  const observerRadialGleasonKm = (frame.gpsR / R_EARTH_DISK) * DISK_RADIUS_KM;
  const observerRadialActiveKm =
    scaleMode === 'gleason40k' ? observerRadialGleasonKm : observerRadialLandKm;

  const stretchFactor = waveMeterStretchFactor(frame.clampedLat, 50.0);
  const diskParallelCircumferenceKm = 2 * Math.PI * observerRadialActiveKm;
  const wavePhaseCircumferenceKm =
    diskParallelCircumferenceKm / Math.max(1.0, stretchFactor);

  const torus1VaultHeightUnits = getFirstHornTorusVaultHeight(frame.gpsR);
  const torus1VaultHeightKm = torus1VaultHeightUnits * baseKmPerUnit;

  const holeR = R_EARTH_DISK * GLEASON_HOLE_FRAC;
  const atmoProf = getOfficialAtmosphereAltitudesKm(frame.gpsR, R_EARTH_DISK, holeR);

  const meter: MeterStretchDiagnostics = {
    observerLatDeg: frame.clampedLat,
    observerRadiusUnits: frame.gpsR,
    observerRadialActiveKm,
    observerRadialLandKm,
    observerRadialGleasonKm,
    kmPerSceneUnitNorth,
    kmPerSceneUnitGleason,
    diskParallelCircumferenceKm,
    wavePhaseCircumferenceKm,
    waveMeterStretchFactor: stretchFactor,
    torus1VaultHeightUnits,
    torus1VaultHeightKm,
    observerTropopauseKm: atmoProf.tropopauseKm,
    observerOzonePeakKm: atmoProf.ozonePeakKm,
    observerOzoneTopKm: atmoProf.ozoneTopKm,
  };

  // 2. Rzeczywiste położenie Słońca i Księżyca wewnątrz pierwszego turkusowego torusa dysku Ziemi (4,25 × 4,25)
  const buildBodyBreakdown = (
    id: 'Sun' | 'Moon',
    label: string,
    symbol: string
  ): BodyDistanceBreakdownKm => {
    const entry = positions.find((p) => p.id === id);
    const bodyLon = entry?.lon ?? 0;
    const bodyDec = entry?.dec ?? 0;
    const subLat = entry?.geoLat ?? bodyDec;
    const subLon = entry?.geoLon ?? 0;
    const observedAltDeg = entry?.altDeg ?? 0;

    let torusRadiusUnits: number;
    let yUnits: number;
    let torusLayerLabelPl: string;

    if (id === 'Sun') {
      const manualDelta =
        (planetHeights.Sun ?? DEFAULT_PLANET_HEIGHTS.Sun ?? SUN_EQUINOX_Y) -
        (DEFAULT_PLANET_HEIGHTS.Sun ?? SUN_EQUINOX_Y);
      const corr = getSunCorridorCoords(bodyDec, manualDelta);
      torusRadiusUnits = corr.r;
      yUnits = corr.y;
      torusLayerLabelPl = 'górna komora pierwszego torusa 4,25';
    } else {
      const manualDelta =
        (planetHeights.Moon ?? DEFAULT_PLANET_HEIGHTS.Moon ?? MOON_BASE_Y) -
        (DEFAULT_PLANET_HEIGHTS.Moon ?? MOON_BASE_Y);
      const corr = getLunarCorridorCoords(bodyDec, entry?.eclLat, manualDelta);
      torusRadiusUnits = corr.r;
      yUnits = corr.y;
      torusLayerLabelPl = 'warstwa mezosfery w pierwszym torusie 4,25';
    }

    const dirXZ = frame.ccwVecXZ(1, frame.getCCWAngle(bodyLon), 0);
    const bodyWorldX = frame.diskCenterX + dirXZ.x * torusRadiusUnits;
    const bodyWorldZ = frame.diskCenterZ + dirXZ.z * torusRadiusUnits;

    const groundDistUnits = Math.hypot(
      bodyWorldX - frame.gpsAxisPivot.x,
      bodyWorldZ - frame.gpsAxisPivot.z
    );
    const slantDistUnits = Math.hypot(groundDistUnits, yUnits);

    const southRadialScale =
      scaleMode === 'land35k' && frame.clampedLat < 0 && subLat < 0
        ? 17500 / DISK_RADIUS_KM
        : 1.0;

    const domeHeightKm = Math.abs(yUnits) * baseKmPerUnit;
    const groundDistKm = groundDistUnits * baseKmPerUnit * southRadialScale;
    const slantDistKm = Math.hypot(groundDistKm, domeHeightKm);
    const waveApparentSlantKm = slantDistKm * stretchFactor;

    const geometricDomeAltDeg =
      (Math.atan2(yUnits, Math.max(0.001, groundDistUnits)) * 180) / Math.PI;
    const rayBendingDeltaDeg = observedAltDeg - geometricDomeAltDeg;

    let straightRayApparentHeightKm: number | null = null;
    if (observedAltDeg > 1.5 && observedAltDeg < 88.8 && groundDistKm > 40) {
      straightRayApparentHeightKm =
        groundDistKm * Math.tan((observedAltDeg * Math.PI) / 180);
    } else if (observedAltDeg >= 88.8) {
      straightRayApparentHeightKm = domeHeightKm;
    }

    return {
      id,
      label,
      symbol,
      torusLayerLabelPl,
      torusRadiusUnits,
      sceneHeightUnits: yUnits,
      sceneGroundDistUnits: groundDistUnits,
      sceneSlantDistUnits: slantDistUnits,
      domeHeightKm,
      groundDistKm,
      slantDistKm,
      waveApparentSlantKm,
      straightRayApparentHeightKm,
      observedAltDeg,
      geometricDomeAltDeg,
      rayBendingDeltaDeg,
      subPointLatDeg: subLat,
      subPointLonDeg: subLon,
    };
  };

  const sun = buildBodyBreakdown('Sun', 'Słońce', '☉');
  const moon = buildBodyBreakdown('Moon', 'Księżyc', '☽');

  // 3. Pionowa oś skoku fazy synodycznej: Fortuna (⊗, pod przecięciem cięciw) – środek mostka fazowego (y = 0) – Punkt Ducha (⦶, nad przecięciem cięciw)
  const sunEntry = positions.find((p) => p.id === 'Sun');
  const moonEntry = positions.find((p) => p.id === 'Moon');
  const lilithEntry = positions.find((p) => p.id === 'Lilith');
  const selenaEntry = positions.find((p) => p.id === 'Selena');
  const northNodeEntry = positions.find((p) => p.id === 'Node');
  const southNodeEntry = positions.find((p) => p.id === 'SouthNode');

  const sunLonDeg = sunEntry?.lon ?? 0;
  const moonLonDeg = moonEntry?.lon ?? 0;

  const column = computeFortunaSpiritColumn3D(
    frame.ascLon,
    sunLonDeg,
    moonLonDeg,
    R_OBSERVER_SPHERE,
    0
  );

  const getLunarPhaseLabelPl = (phaseDeg: number): string => {
    if (phaseDeg < 10 || phaseDeg > 350) return 'Nów (zwarcie boczne)';
    if (phaseDeg < 80) return 'Przybywający sierp (tłoczenie w górę)';
    if (phaseDeg < 100) return 'Pierwsza kwadra (kąt prosty)';
    if (phaseDeg < 170) return 'Przybywający garb (tłoczenie w górę)';
    if (phaseDeg < 190) return 'Pełnia (zwarcie w obserwatorze)';
    if (phaseDeg < 260) return 'Ubywający garb (powrót w dół)';
    if (phaseDeg < 280) return 'Trzecia kwadra (kąt prosty)';
    return 'Ubywający sierp (powrót w dół)';
  };

  const verticalJumpKm = column.verticalJumpUnits * baseKmPerUnit;
  const totalVerticalSpanKm = 2 * verticalJumpKm;
  // Przeliczenie promienia środka mostka fazowego (y = 0) z ułamka okręgu obserwatora na jednostki dysku (R_EARTH_DISK = 8,50) i kilometry
  const phaseBridgeMidpointOffsetKm = column.midpointDiskUnits * baseKmPerUnit;

  const fortunaEye: FortunaEyeAnalysis = {
    column,
    fortunaSignStr: formatZodiacDegreePl(column.fortunaLonDeg),
    antiFortunaSignStr: formatZodiacDegreePl(column.antiFortunaLonDeg),
    spiritSignStr: formatZodiacDegreePl(column.spiritLonDeg),
    antiSpiritSignStr: formatZodiacDegreePl(column.antiSpiritLonDeg),
    fortunaSymAxisSignStr: formatZodiacDegreePl(column.fortunaSymAxisLonDeg),
    spiritSymAxisSignStr: formatZodiacDegreePl(column.spiritSymAxisLonDeg),
    lunarPhaseLabelPl: getLunarPhaseLabelPl(column.lunarPhaseAngleDeg),
    verticalJumpKm,
    totalVerticalSpanKm,
    phaseBridgeMidpointOffsetKm,
  };

  // 4. Dwubiegunowy Rdzeń Poddyskowy (oś dipola Lilith–Selena, apogeum–perygeum) oraz Gardziel Węzłów w Oku Północy
  const meanLilithLonDeg = lilithEntry?.lon ?? 0;
  const selenaLonDeg = selenaEntry?.lon ?? norm360(meanLilithLonDeg + 180);

  const oscLilithLonDeg = computeOsculatingLilithLonAtDate(currentDate);
  const oscSelenaLonDeg = norm360(oscLilithLonDeg + 180);
  const oscLilithOffsetDeg = signedDelta180(oscLilithLonDeg, meanLilithLonDeg);

  // Chwilowa prędkość kątowa oskulacyjnej osi rdzenia (±30 minut)
  const oscPast = computeOsculatingLilithLonAtDate(new Date(currentDate.getTime() - 1800000));
  const oscFuture = computeOsculatingLilithLonAtDate(new Date(currentDate.getTime() + 1800000));
  const oscLilithSpeedDegPerDay = signedDelta180(oscFuture, oscPast) / (1 / 24);
  const isOscLilithRetrograde = oscLilithSpeedDegPerDay < 0;

  // Rozkład na falę miesięczną ewekcyjną (15,43°, okres 31,81 d) oraz falę półroczną słoneczną (9,63°, okres 205,89 d)
  const meanLilithRad = (meanLilithLonDeg * Math.PI) / 180;
  const sunLonRad = (sunLonDeg * Math.PI) / 180;
  const moonLonRad = (moonLonDeg * Math.PI) / 180;
  const solarWaveDeg = 9.63 * Math.sin(2 * (sunLonRad - meanLilithRad));
  const monthlyWaveDeg = 15.43 * Math.sin(
    2 * (moonLonRad - sunLonRad) - (moonLonRad - meanLilithRad)
  );

  // Odległość od osi Gardzieli Węzłów (0°..90°) oraz biegunowość węzła (+1 przy ☊, −1 przy ☋)
  const northNodeLonDeg = northNodeEntry?.lon ?? 0;
  const southNodeLonDeg = southNodeEntry?.lon ?? norm360(northNodeLonDeg + 180);
  const rawNodeDist = Math.abs(signedDelta180(moonLonDeg, northNodeLonDeg));
  const nodalAxisDistanceDeg = Math.min(rawNodeDist, Math.abs(180.0 - rawNodeDist));
  const nodePolarity: 1 | -1 = rawNodeDist <= 90.0 ? 1 : -1;

  // Cykl dudnienia Gardzieli Węzłów (☊–☋) z osią Rdzenia Lilith–Selena:
  // ω_Seleny/Lilith (+40,6790°/rok) − ω_Węzła (−19,3512°/rok) = +60,0302°/rok => pełny cykl 5,9970 r. (2190,35 d), zrównanie osi co 2,9985 r. (1095,18 d)
  const lilithFromNorthNodeDeg = norm360(meanLilithLonDeg - northNodeLonDeg);
  const sixYearBeatPhaseDeg = norm360(selenaLonDeg - northNodeLonDeg);
  const mod180 = sixYearBeatPhaseDeg % 180;
  const axialIntersectionAngleDeg = mod180 > 90 ? 180 - mod180 : mod180;

  const relativeRateDegPerDay = 60.0302 / 365.25; // 0,1643537°/dobę (okres pełny 2190,3501 d)
  const remainingTo180Deg = (180 - mod180) % 180;
  const daysToNextAxialAlignment = remainingTo180Deg / relativeRateDegPerDay;
  const threeYearAlignmentPct = (mod180 / 180) * 100;
  const sixYearBeatPct = (sixYearBeatPhaseDeg / 360) * 100;

  let beatStatusLabelPl: string;
  if (axialIntersectionAngleDeg <= 8) {
    beatStatusLabelPl = 'Zrównanie osi Rdzenia i Gardzieli Węzłów (szczyt rezonansu 3-letniego)';
  } else if (axialIntersectionAngleDeg >= 82) {
    beatStatusLabelPl = 'Skrzyżowanie prostopadłe osi Rdzenia i Gardzieli Węzłów (kwadratura 90°)';
  } else if (mod180 < 90) {
    beatStatusLabelPl = 'Rozchodzenie osi po złączeniu (faza rozprężania sześcioletniego dudnienia)';
  } else {
    beatStatusLabelPl = 'Zbliżanie osi ku kolejnemu zrównaniu 3-letniemu';
  }

  // Położenie 3D Rdzenia Poddyskowego na symetrycznej pochylonej pętli r = 4,25 wewnątrz dolnej komory pierwszego torusa
  const lilithDec = lilithEntry?.dec ?? 0;
  const selenaDec = selenaEntry?.dec ?? -lilithDec;
  const lilManualDelta =
    (planetHeights.Lilith ?? DEFAULT_PLANET_HEIGHTS.Lilith ?? LILITH_BASE_Y) -
    (DEFAULT_PLANET_HEIGHTS.Lilith ?? LILITH_BASE_Y);
  const selManualDelta =
    (planetHeights.Selena ?? DEFAULT_PLANET_HEIGHTS.Selena ?? LILITH_BASE_Y) -
    (DEFAULT_PLANET_HEIGHTS.Selena ?? LILITH_BASE_Y);

  const lilCorr = getLilithCorridorCoords(lilithDec, lilManualDelta);
  const selCorr = getLilithCorridorCoords(selenaDec, selManualDelta);
  const lilDir = frame.ccwVecXZ(1, frame.getCCWAngle(meanLilithLonDeg), 0);
  const selDir = frame.ccwVecXZ(1, frame.getCCWAngle(selenaLonDeg), 0);

  const lilithSubWorld = new THREE.Vector3(
    frame.diskCenterX + lilDir.x * lilCorr.r,
    lilCorr.y,
    frame.diskCenterZ + lilDir.z * lilCorr.r
  );
  const selenaSubWorld = new THREE.Vector3(
    frame.diskCenterX + selDir.x * selCorr.r,
    selCorr.y,
    frame.diskCenterZ + selDir.z * selCorr.r
  );
  const subCoreCenterWorld = lilithSubWorld.clone().add(selenaSubWorld).multiplyScalar(0.5);

  const subDiskCore: SubDiskCoreDiagnostics = {
    meanLilithLonDeg,
    meanLilithSignStr: formatZodiacDegreePl(meanLilithLonDeg),
    selenaLonDeg,
    selenaSignStr: formatZodiacDegreePl(selenaLonDeg),
    oscLilithLonDeg,
    oscLilithSignStr: formatZodiacDegreePl(oscLilithLonDeg),
    oscSelenaLonDeg,
    oscSelenaSignStr: formatZodiacDegreePl(oscSelenaLonDeg),
    oscLilithOffsetDeg,
    monthlyWaveDeg,
    solarWaveDeg,
    oscLilithSpeedDegPerDay,
    isOscLilithRetrograde,
    retrogradeDutyPercent: 55.79,
    northNodeLonDeg,
    northNodeSignStr: formatZodiacDegreePl(northNodeLonDeg),
    southNodeLonDeg,
    southNodeSignStr: formatZodiacDegreePl(southNodeLonDeg),
    nodalAxisDistanceDeg,
    nodePolarity,
    axialIntersectionAngleDeg,
    lilithFromNorthNodeDeg,
    sixYearBeatPhaseDeg,
    threeYearAlignmentPct,
    daysToNextAxialAlignment,
    sixYearBeatPct,
    beatStatusLabelPl,
    subCoreCenterWorld,
    lilithSubWorld,
    selenaSubWorld,
  };

  return {
    sun,
    moon,
    meter,
    fortunaEye,
    subDiskCore,
  };
}
