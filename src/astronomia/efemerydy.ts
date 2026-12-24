import * as Astronomy from 'astronomy-engine';
import * as THREE from 'three';
import { OBLIQUITY_DEG, OBLIQUITY_RAD } from '../narzedzia/slownikModelu';
import {
  LAST_MEASURED_DELTA_T_YEAR,
  computeDeltaTLongitudinalShiftKm,
  computeDeltaTSeconds,
  computeNasa1986ExtrapolatedDeltaTSeconds,
  computeObservedIersDeltaTSeconds,
  computeOfficialNasaCat5DeltaTSeconds,
  evaluateHuberDeltaTUncertaintySeconds,
  type DeltaTMode,
} from './silnikZacmienSlonca';
import { evaluateDe440SystemAtTt, isDe440KernelReady } from './jadroDe440';
import { computeSpecLunarOrbitalPoints, wrap180 } from './silnikEfemeryd';

export { OBLIQUITY_DEG, OBLIQUITY_RAD };

/**
 * Nienaciągane stałe pomiarowe brył (IERS Conventions 2010, altimetria laserowa LOLA, Rezolucja B3 IAU 2015)
 * oraz jawnie wydzielone historyczne stałe łat katalogowych.
 */
export const EARTH_RADIUS_KM = 6378.1366; // IERS Conventions (2010) a = 6 378 136,6 m
export const EARTH_POLAR_RADIUS_KM = 6356.751858; // IERS Conventions (2010) 1/f = 298,25642
export const EARTH_POLAR_SCALE = EARTH_POLAR_RADIUS_KM / EARTH_RADIUS_KM;

// Fizyczna bryła Księżyca z niemal 7 mld pomiarów altimetru laserowego LOLA wokół środka masy (COM)
export const MOON_LOLA_COM_RADIUS_KM = 1737.151;
export const MOON_LDEM_REF_RADIUS_KM = 1737.4;
export const MOON_COM_COF_OFFSET_KM = 1.935; // Przesunięcie środka figury (COF) względem środka masy (COM)

// Historyczne i katalogowe stałe łat promienia Księżyca
const CATALOG_WGS84_RE_KM = 6378.137;
export const MOON_VALLEY_RADIUS_KM = 0.272281 * CATALOG_WGS84_RE_KM; // 1736,6458 km — łata k2 (doliny Wattsa dla cienia całkowitego)
export const MOON_SECAT5_PEN_RADIUS_KM = 0.272488 * CATALOG_WGS84_RE_KM; // 1737,9661 km — łata k1 w kanonie 5MCSE/5MCLE
export const MOON_MEAN_RADIUS_KM = 0.2725076 * CATALOG_WGS84_RE_KM; // 1738,0911 km — łata k1 IAU 1982

// Domyślny promień Księżyca w czystym rdzeniu geometrycznym: jedna spójna bryła LOLA 1737,151 km
export const MOON_RADIUS_KM = MOON_LOLA_COM_RADIUS_KM;

// Czysty fizyczny promień fotosfery Słońca wg IAU 2015 Resolution B3 (głębokość optyczna Rosselanda 2/3)
export const SUN_PHOTOSPHERE_IAU2015_KM = 695700.0; // 959,231" na 1 au
// Historyczna stała heliometryczna Auwersa z 1891 r. używana w kanonach zaćmień (+289,25 km narzutu)
export const SUN_AUWERS_1891_RADIUS_KM = 695989.25; // 959,63" na 1 au
// Efektywny promień widma błyskowego dopasowany wstecznie z krzywych zaćmień Quaglia 2021 (+521,0 km narzutu)
export const SUN_FLASH_SPECTRUM_RADIUS_KM = 696221.0; // 959,95" na 1 au

// Domyślny promień Słońca w czystym rdzeniu geometrycznym: 695 700,0 km
export const SUN_RADIUS_KM = SUN_PHOTOSPHERE_IAU2015_KM;

// Pojęciowa warstwa wygaszająca w stratosferze/mezosferze Ziemi dopasowana z 22 539 przejść przez kratery (Herald & Sinnott 2014)
export const EARTH_MESOSPHERE_NEL_HEIGHT_KM = 86.9;

export const MERCURY_RADIUS_KM = 2439.7;
export const VENUS_RADIUS_KM = 6051.8;
export const AU_KM = 149597870.7;
export const MEAN_MOON_DIST_KM = 384399.0;
export const MOON_ORBIT_INCLINATION_DEG = 5.145396;
const EARTH_ROTATION_RAD_PER_SEC = 7.292115e-5;

// Elementy odniesienia dla audytu stałych elips Keplera
const EARTH_SEMI_MAJOR_AU = 1.000001018;
const EARTH_ECCENTRICITY = 0.01670863;
const EARTH_PERIHELION_RAD = (102.93735 * Math.PI) / 180;

const VENUS_SEMI_MAJOR_AU = 0.72333199;
const VENUS_ECCENTRICITY = 0.00677323;
const VENUS_INCLINATION_RAD = (3.39471 * Math.PI) / 180;
const VENUS_NODE_RAD = (76.68069 * Math.PI) / 180;
const VENUS_PERIHELION_RAD = (131.53298 * Math.PI) / 180;

const MERCURY_SEMI_MAJOR_AU = 0.38709893;
const MERCURY_ECCENTRICITY = 0.20563069;
const MERCURY_INCLINATION_RAD = (7.00487 * Math.PI) / 180;
const MERCURY_NODE_RAD = (48.33167 * Math.PI) / 180;
const MERCURY_PERIHELION_RAD = (77.45645 * Math.PI) / 180;

export type EclipsePhysicsPreset =
  | 'PURE_BARE'
  | 'ZERO_ROTATION_TABLE'
  | 'NASA_CATALOG_2006'
  | 'MODERN_PATCHED'
  | 'CUSTOM';

export type EarthShadowAtmoPatch =
  | 'NONE_0KM'
  | 'DANJON_1_85'
  | 'CHAUVENET_1_50'
  | 'HERALD_86_9KM';

export type MoonRadiusPatchMode =
  | 'PURE_LOLA_1737_151'
  | 'DUAL_CATALOG_K1_K2'
  | 'IAU_1982_1738_091';

export type SunRadiusPatchMode =
  | 'PURE_IAU2015_695700'
  | 'AUWERS_1891_695989'
  | 'FLASH_SPECTRUM_696221';

export interface EclipsePhysicsConfig {
  ephemerisSource: 'DE440' | 'BROWN_1954';
  deltaTMode: DeltaTMode;
  earthShapeInLunarShadow: 'OBLATE_ELLIPSOID' | 'SPHERE_45_DEG';
  earthShadowAtmoPatch: EarthShadowAtmoPatch;
  moonRadiusMode: MoonRadiusPatchMode;
  applyMoonComCofShift: boolean;
  sunRadiusMode: SunRadiusPatchMode;
}

export const PURE_BARE_PHYSICS_CONFIG: EclipsePhysicsConfig = {
  ephemerisSource: 'DE440',
  deltaTMode: 'OBSERVED_IERS',
  earthShapeInLunarShadow: 'OBLATE_ELLIPSOID',
  earthShadowAtmoPatch: 'NONE_0KM',
  moonRadiusMode: 'PURE_LOLA_1737_151',
  applyMoonComCofShift: false,
  sunRadiusMode: 'PURE_IAU2015_695700',
};

export const ZERO_ROTATION_TABLE_PHYSICS_CONFIG: EclipsePhysicsConfig = {
  ...PURE_BARE_PHYSICS_CONFIG,
  deltaTMode: 'ZERO_DELTA_T',
};

export const NASA_CATALOG_2006_PHYSICS_CONFIG: EclipsePhysicsConfig = {
  ephemerisSource: 'DE440',
  deltaTMode: 'NASA_SECAT5_OFFICIAL',
  earthShapeInLunarShadow: 'SPHERE_45_DEG',
  earthShadowAtmoPatch: 'DANJON_1_85',
  moonRadiusMode: 'DUAL_CATALOG_K1_K2',
  applyMoonComCofShift: false,
  sunRadiusMode: 'AUWERS_1891_695989',
};

export const MODERN_PATCHED_PHYSICS_CONFIG: EclipsePhysicsConfig = {
  ephemerisSource: 'DE440',
  deltaTMode: 'OBSERVED_IERS',
  earthShapeInLunarShadow: 'OBLATE_ELLIPSOID',
  earthShadowAtmoPatch: 'HERALD_86_9KM',
  moonRadiusMode: 'PURE_LOLA_1737_151',
  applyMoonComCofShift: true,
  sunRadiusMode: 'FLASH_SPECTRUM_696221',
};

export function getPhysicsConfigForPreset(preset: EclipsePhysicsPreset): EclipsePhysicsConfig {
  if (preset === 'ZERO_ROTATION_TABLE') return { ...ZERO_ROTATION_TABLE_PHYSICS_CONFIG };
  if (preset === 'NASA_CATALOG_2006') return { ...NASA_CATALOG_2006_PHYSICS_CONFIG };
  if (preset === 'MODERN_PATCHED') return { ...MODERN_PATCHED_PHYSICS_CONFIG };
  return { ...PURE_BARE_PHYSICS_CONFIG };
}

export function resolveActiveRadiiFromConfig(cfg: EclipsePhysicsConfig): {
  sunRadiusKm: number;
  moonUmbraRadiusKm: number;
  moonPenumbraRadiusKm: number;
  isDualMoonRadiusPatch: boolean;
} {
  const sunRadiusKm =
    cfg.sunRadiusMode === 'AUWERS_1891_695989'
      ? SUN_AUWERS_1891_RADIUS_KM
      : cfg.sunRadiusMode === 'FLASH_SPECTRUM_696221'
      ? SUN_FLASH_SPECTRUM_RADIUS_KM
      : SUN_PHOTOSPHERE_IAU2015_KM;

  if (cfg.moonRadiusMode === 'DUAL_CATALOG_K1_K2') {
    return {
      sunRadiusKm,
      moonUmbraRadiusKm: MOON_VALLEY_RADIUS_KM,
      moonPenumbraRadiusKm: MOON_SECAT5_PEN_RADIUS_KM,
      isDualMoonRadiusPatch: true,
    };
  }
  if (cfg.moonRadiusMode === 'IAU_1982_1738_091') {
    return {
      sunRadiusKm,
      moonUmbraRadiusKm: MOON_MEAN_RADIUS_KM,
      moonPenumbraRadiusKm: MOON_MEAN_RADIUS_KM,
      isDualMoonRadiusPatch: false,
    };
  }
  return {
    sunRadiusKm,
    moonUmbraRadiusKm: MOON_LOLA_COM_RADIUS_KM,
    moonPenumbraRadiusKm: MOON_LOLA_COM_RADIUS_KM,
    isDualMoonRadiusPatch: false,
  };
}

export interface ShadowIntersectionData {
  hasAxisIntersection: boolean;
  hasPenumbraOnEarth: boolean;
  axisPointWorld: THREE.Vector3;
  latDeg: number;
  lonDeg: number;
  umbraRadiusKm: number;
  penumbraRadiusKm: number;
  umbraRadiusEr: number;
  penumbraRadiusEr: number;
  pathWidthKm: number;
  centralDurationSec: number;
  sunAltitudeDeg: number;
  sunAzimuthDeg: number;
  gammaEr: number;
  eclipseState: 'NONE' | 'PARTIAL' | 'TOTAL' | 'ANNULAR';
  eclipseMagnitude: number;
  maxLocalObscuration: number;
}

export interface LunarShadowIntersectionData {
  isNearFullMoon: boolean;
  earthShadowDir: THREE.Vector3;
  shadowEastUnit: THREE.Vector3;
  shadowNorthUnit: THREE.Vector3;
  moonDistAlongAxisEr: number;
  gammaEr: number;
  absGammaEr: number;
  earthUmbraRadiusAtMoonEr: number;
  earthPenumbraRadiusAtMoonEr: number;
  earthUmbraEqRadiusEr: number;
  earthUmbraPolRadiusEr: number;
  earthPenumbraEqRadiusEr: number;
  earthPenumbraPolRadiusEr: number;
  earthUmbraRadiusAtMoonKm: number;
  earthPenumbraRadiusAtMoonKm: number;
  shadowFlatteningReciprocal: number;
  umbralMagnitude: number;
  penumbralMagnitude: number;
  semiDurationTotalMin: number;
  semiDurationPartialMin: number;
  eclipseState: 'NONE' | 'PENUMBRAL' | 'PARTIAL' | 'TOTAL';
  subLunarLatDeg: number;
  subLunarLonDeg: number;
  subLunarPointWorld: THREE.Vector3;
}

export interface OsculatingOrbitElements {
  semiLatusKm: number;
  eccentricity: number;
  periapsisDirEq: THREE.Vector3;
  orbitNormalEq: THREE.Vector3;
  currentDirEq: THREE.Vector3;
}

export interface EphemerisSnapshot {
  dateUTC: Date;
  jdUT: number;
  jdTT: number;
  deltaTSeconds: number;
  isFutureUnmeasuredDeltaT: boolean;
  huberUncertaintySec1Sigma: number;
  huberUncertaintyShiftKm1Sigma: number;
  gmstRad: number;
  earthRotationYRad: number;
  activeEphemerisEngine: 'DE440' | 'BROWN_1954';
  physicsConfig: EclipsePhysicsConfig;
  activeSunRadiusKm: number;
  activeMoonUmbraRadiusKm: number;
  activeMoonPenumbraRadiusKm: number;
  isDualMoonRadiusPatch: boolean;

  sunHelioKm: THREE.Vector3;
  mercuryHelioKm: THREE.Vector3;
  venusHelioKm: THREE.Vector3;
  earthHelioKm: THREE.Vector3;
  moonHelioKm: THREE.Vector3;
  vEarthHelioKmPerSec: THREE.Vector3;

  sunGeoEqKm: THREE.Vector3;
  moonGeoEqKm: THREE.Vector3;
  sunDistanceKm: number;
  moonDistanceKm: number;

  ascendingNodeLonDeg: number;
  descendingNodeLonDeg: number;
  ascendingNodeDirEcliptic: THREE.Vector3;
  descendingNodeDirEcliptic: THREE.Vector3;
  moonOrbitNormalEcliptic: THREE.Vector3;

  ascendingNodeDirEq: THREE.Vector3;
  descendingNodeDirEq: THREE.Vector3;
  moonOrbitNormalEq: THREE.Vector3;
  eclipticNormalEq: THREE.Vector3;
  earthHelioLonDeg: number;
  sunEclipticLonDeg: number;
  moonEclipticLonDeg: number;
  moonEclipticLatDeg: number;
  moonElongationDeg: number;

  meanLilithLonDeg: number;
  meanLilithLatDeg: number;
  meanLilithZodiac: string;
  meanLilithDirEq: THREE.Vector3;
  trueLilithLonDeg: number;
  trueLilithLatDeg: number;
  trueLilithZodiac: string;
  trueLilithDirEq: THREE.Vector3;
  priapusLonDeg: number;
  priapusZodiac: string;
  chartAscNodeLonDeg: number;
  chartDescNodeLonDeg: number;
  chartNodesRetrograde: boolean;
  chartMeanLilithLonDeg: number;
  chartSelenaLonDeg: number;
  chartTrueLilithLonDeg: number;
  chartTrueLilithRetrograde: boolean;
  osculatingEccentricity: number;
  osculatingSemiMajorKm: number;
  emptyFocusDistKm: number;

  earthOsculatingOrbit: OsculatingOrbitElements;
  mercuryOsculatingOrbit: OsculatingOrbitElements;
  venusOsculatingOrbit: OsculatingOrbitElements;
  moonOsculatingOrbit: OsculatingOrbitElements;
  moonOpenOrbitPointsEr: THREE.Vector3[];
  moonTrajectoryEclipticPointsEr: THREE.Vector3[];
  moonOpenOrbitGapKm: number;

  physicalApogeePointEr: THREE.Vector3;
  physicalApogeeDistKm: number;
  physicalApogeeLonDeg: number;
  physicalPerigeePointEr: THREE.Vector3;
  physicalPerigeeDistKm: number;
  physicalPerigeeLonDeg: number;
  physicalAscNodePointEr: THREE.Vector3;
  physicalAscNodeDistKm: number;
  physicalAscNodeLonDeg: number;
  physicalDescNodePointEr: THREE.Vector3;
  physicalDescNodeDistKm: number;
  physicalDescNodeLonDeg: number;
  physicalMaxTiltOrbPointEr: THREE.Vector3;
  physicalMaxTiltFootPointEr: THREE.Vector3;
  physicalMaxTiltKm: number;

  shadow: ShadowIntersectionData;
  lunarShadow: LunarShadowIntersectionData;
}

export const GM_SUN_KM3_S2 = 1.32712440018e11;
export const GM_EARTH_MOON_KM3_S2 = 398600.4418 + 4902.8001;

export function computeOsculatingOrbitFromState(
  posKm: THREE.Vector3,
  velKmPerSec: THREE.Vector3,
  muKm3PerSec2: number
): OsculatingOrbitElements {
  const rMag = Math.max(1.0, posKm.length());
  const currentDirEq = posKm.clone().divideScalar(rMag);
  const hVec = new THREE.Vector3().crossVectors(posKm, velKmPerSec);
  const hSq = hVec.lengthSq();
  const orbitNormalEq =
    hSq > 1e-12 ? hVec.clone().divideScalar(Math.sqrt(hSq)) : new THREE.Vector3(0, 1, 0);
  const semiLatusKm = hSq > 1e-12 ? hSq / muKm3PerSec2 : rMag;
  const eVec = new THREE.Vector3()
    .crossVectors(velKmPerSec, hVec)
    .divideScalar(muKm3PerSec2)
    .sub(currentDirEq);
  const eccentricity = eVec.length();
  const periapsisDirEq =
    eccentricity > 1e-8 ? eVec.clone().divideScalar(eccentricity) : currentDirEq.clone();

  return {
    semiLatusKm,
    eccentricity,
    periapsisDirEq,
    orbitNormalEq,
    currentDirEq,
  };
}

export function evalOsculatingOrbitRadiusKm(
  orb: OsculatingOrbitElements,
  dirUnit: THREE.Vector3
): number {
  const cosNu = THREE.MathUtils.clamp(dirUnit.dot(orb.periapsisDirEq), -1.0, 1.0);
  return orb.semiLatusKm / Math.max(0.05, 1.0 + orb.eccentricity * cosNu);
}

const ZODIAC_SIGNS = [
  '♈ Baran',
  '♉ Byk',
  '♊ Bliźnięta',
  '♋ Rak',
  '♌ Lew',
  '♍ Panna',
  '♎ Waga',
  '♏ Skorpion',
  '♐ Strzelec',
  '♑ Koziorożec',
  '♒ Wodnik',
  '♓ Ryby',
];

export function formatEclipticZodiac(lonDeg: number): string {
  const norm = ((lonDeg % 360) + 360) % 360;
  const signIdx = Math.floor(norm / 30);
  const degInSign = norm - signIdx * 30;
  const deg = Math.floor(degInSign);
  const min = Math.floor((degInSign - deg) * 60);
  return `${deg}°${String(min).padStart(2, '0')}' ${ZODIAC_SIGNS[signIdx]}`;
}

export function astroVecToThreeScene(v: { x: number; y: number; z: number }): THREE.Vector3 {
  return new THREE.Vector3(v.x * AU_KM, v.z * AU_KM, -v.y * AU_KM);
}

export function eqKmTupleToThreeScene(
  eqdRot: Astronomy.RotationMatrix,
  kmTuple: [number, number, number],
  astroTimeTT: Astronomy.AstroTime
): THREE.Vector3 {
  const vAu = new Astronomy.Vector(
    kmTuple[0] / AU_KM,
    kmTuple[1] / AU_KM,
    kmTuple[2] / AU_KM,
    astroTimeTT
  );
  const rotV = Astronomy.RotateVector(eqdRot, vAu);
  return astroVecToThreeScene(rotV);
}

export function eclipticSphericalToSceneKm(
  lonRad: number,
  latRad: number,
  rKm: number
): THREE.Vector3 {
  const cosB = Math.cos(latRad);
  const sinB = Math.sin(latRad);
  const xEcl = rKm * cosB * Math.cos(lonRad);
  const yEcl = rKm * cosB * Math.sin(lonRad);
  const zEcl = rKm * sinB;

  const cosE = Math.cos(OBLIQUITY_RAD);
  const sinE = Math.sin(OBLIQUITY_RAD);
  const xEq = xEcl;
  const yEq = yEcl * cosE - zEcl * sinE;
  const zEq = yEcl * sinE + zEcl * cosE;

  return new THREE.Vector3(xEq, zEq, -yEq);
}

export function getFixedEarthOrbitPosKm(lambdaEarthRad: number): THREE.Vector3 {
  const rAu =
    (EARTH_SEMI_MAJOR_AU * (1 - EARTH_ECCENTRICITY * EARTH_ECCENTRICITY)) /
    (1 + EARTH_ECCENTRICITY * Math.cos(lambdaEarthRad - EARTH_PERIHELION_RAD));
  return eclipticSphericalToSceneKm(lambdaEarthRad, 0, rAu * AU_KM);
}

export function getFixedPlanetOrbitPosKm(
  planet: 'Mercury' | 'Venus',
  helioLonRad: number
): THREE.Vector3 {
  const a = planet === 'Mercury' ? MERCURY_SEMI_MAJOR_AU : VENUS_SEMI_MAJOR_AU;
  const e = planet === 'Mercury' ? MERCURY_ECCENTRICITY : VENUS_ECCENTRICITY;
  const inc = planet === 'Mercury' ? MERCURY_INCLINATION_RAD : VENUS_INCLINATION_RAD;
  const node = planet === 'Mercury' ? MERCURY_NODE_RAD : VENUS_NODE_RAD;
  const peri = planet === 'Mercury' ? MERCURY_PERIHELION_RAD : VENUS_PERIHELION_RAD;

  const rAu = (a * (1 - e * e)) / (1 + e * Math.cos(helioLonRad - peri));
  const u = helioLonRad - node;
  const sinLat = Math.sin(inc) * Math.sin(u);
  const latRad = Math.asin(Math.max(-1, Math.min(1, sinLat)));
  return eclipticSphericalToSceneKm(helioLonRad, latRad, rAu * AU_KM);
}

export function equatorialVecToLatLon(
  pointEq: THREE.Vector3,
  gmstRad: number
): { latDeg: number; lonDeg: number } {
  const r = pointEq.length();
  if (r === 0) return { latDeg: 0, lonDeg: 0 };
  const sinLat = Math.max(-1, Math.min(1, pointEq.y / r));
  const latRad = Math.asin(sinLat);
  const raRad = Math.atan2(-pointEq.z, pointEq.x);
  let lonRad = raRad - gmstRad;
  lonRad = (((lonRad + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  return {
    latDeg: (latRad * 180) / Math.PI,
    lonDeg: (lonRad * 180) / Math.PI,
  };
}

export function latLonToEquatorialUnitVec(
  latDeg: number,
  lonDeg: number,
  gmstRad: number
): THREE.Vector3 {
  const latRad = (latDeg * Math.PI) / 180;
  const lonRad = (lonDeg * Math.PI) / 180;
  const raRad = lonRad + gmstRad;
  const cosLat = Math.cos(latRad);
  return new THREE.Vector3(
    cosLat * Math.cos(raRad),
    Math.sin(latRad),
    -cosLat * Math.sin(raRad)
  );
}

export function geodeticLatLonToEllipsoidEr(
  latDeg: number,
  lonDeg: number,
  gmstRad: number,
  elevationScale = 1.0
): THREE.Vector3 {
  const latRad = (latDeg * Math.PI) / 180;
  const lonRad = (lonDeg * Math.PI) / 180;
  const raRad = lonRad + gmstRad;
  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const e2 = 1.0 - EARTH_POLAR_SCALE * EARTH_POLAR_SCALE;
  const nEr = (1.0 / Math.sqrt(Math.max(1e-9, 1.0 - e2 * sinLat * sinLat))) * elevationScale;
  return new THREE.Vector3(
    nEr * cosLat * Math.cos(raRad),
    nEr * (1.0 - e2) * sinLat,
    -nEr * cosLat * Math.sin(raRad)
  );
}

/**
 * Kąt obrotu gwiazdowego Ziemi (GAST [rad]) wyznaczony bezpośrednio ze skali obrotu UT1 = TT - DeltaT
 * z uwzględnieniem równania równonocy (nutacji w rektascensji), odporny na zniesienie sekund przestępnych w UTC.
 */
function computeGastRadFromUt1AndTt(ut1DaysFromJ2000: number, ttDaysFromJ2000: number): number {
  const eraTurns = 0.779057273264 + 1.00273781191135448 * ut1DaysFromJ2000;
  const eraRad = (eraTurns - Math.floor(eraTurns)) * (2.0 * Math.PI);
  const tCent = ttDaysFromJ2000 / 36525.0;
  // Precesja + równanie równonocy (IAU 2000/2006)
  const gmstMinusEraArcsec =
    0.014506 +
    4612.156534 * tCent +
    1.3915817 * tCent * tCent -
    0.00000044 * tCent * tCent * tCent;
  const omegaRad = (((125.04455501 - 1934.1361849 * tCent) % 360) * Math.PI) / 180.0;
  const lSunRad = (((280.4665 + 36000.7698 * tCent) % 360) * Math.PI) / 180.0;
  const dPsiArcsec = -17.2 * Math.sin(omegaRad) - 1.32 * Math.sin(2.0 * lSunRad);
  const epsRad = ((23.43929111 - 0.0130042 * tCent) * Math.PI) / 180.0;
  const eqEqArcsec = dPsiArcsec * Math.cos(epsRad) + 0.00264 * Math.sin(omegaRad);
  const totalRad = eraRad + ((gmstMinusEraArcsec + eqEqArcsec) / 3600.0) * (Math.PI / 180.0);
  return ((totalRad % (2.0 * Math.PI)) + 2.0 * Math.PI) % (2.0 * Math.PI);
}

function applyComToCofLimbShiftIfEnabled(
  moonGeoEqKm: THREE.Vector3,
  eclipticNormalEq: THREE.Vector3,
  applyShift: boolean
): THREE.Vector3 {
  if (!applyShift) return moonGeoEqKm;
  const r = moonGeoEqKm.length();
  if (r < 1000) return moonGeoEqKm;
  const radialUnit = moonGeoEqKm.clone().divideScalar(r);
  const lonTang = new THREE.Vector3().crossVectors(eclipticNormalEq, radialUnit);
  if (lonTang.lengthSq() < 1e-10) return moonGeoEqKm;
  lonTang.normalize();
  const latTang = new THREE.Vector3().crossVectors(radialUnit, lonTang).normalize();
  // Przesunięcie COF względem COM: +1,935 km w stronę niewidocznej półkuli (+0,50" w długości, -0,25" w szerokości)
  const dLonKm = r * ((0.5 / 3600.0) * (Math.PI / 180.0));
  const dLatKm = r * ((-0.25 / 3600.0) * (Math.PI / 180.0));
  return moonGeoEqKm
    .clone()
    .addScaledVector(radialUnit, MOON_COM_COF_OFFSET_KM)
    .addScaledVector(lonTang, dLonKm)
    .addScaledVector(latTang, dLatKm);
}

function getTrueEqdSunMoonSceneKm(
  astroTimeTT: Astronomy.AstroTime,
  preferDe440 = true
): {
  sunGeoEqKm: THREE.Vector3;
  moonGeoEqKm: THREE.Vector3;
  vSunEqKmPerSec: THREE.Vector3 | null;
  vMoonEqKmPerSec: THREE.Vector3 | null;
  mercuryHelioEqKm: THREE.Vector3 | null;
  vMercuryHelioKmPerSec: THREE.Vector3 | null;
  venusHelioEqKm: THREE.Vector3 | null;
  vVenusHelioKmPerSec: THREE.Vector3 | null;
  eqdRot: Astronomy.RotationMatrix;
  usedDe440: boolean;
} {
  const eqdRot = Astronomy.Rotation_EQJ_EQD(astroTimeTT);

  if (preferDe440 && isDe440KernelReady()) {
    const de440 = evaluateDe440SystemAtTt(astroTimeTT.tt);
    if (de440) {
      return {
        sunGeoEqKm: eqKmTupleToThreeScene(eqdRot, de440.sunApparentGeoEqjKm, astroTimeTT),
        moonGeoEqKm: eqKmTupleToThreeScene(eqdRot, de440.moonApparentGeoEqjKm, astroTimeTT),
        vSunEqKmPerSec: eqKmTupleToThreeScene(eqdRot, de440.vSunGeoEqjKmPerSec, astroTimeTT),
        vMoonEqKmPerSec: eqKmTupleToThreeScene(eqdRot, de440.vMoonGeoEqjKmPerSec, astroTimeTT),
        mercuryHelioEqKm: eqKmTupleToThreeScene(eqdRot, de440.mercuryHelioEqjKm, astroTimeTT),
        vMercuryHelioKmPerSec: eqKmTupleToThreeScene(
          eqdRot,
          de440.vMercuryHelioEqjKmPerSec,
          astroTimeTT
        ),
        venusHelioEqKm: eqKmTupleToThreeScene(eqdRot, de440.venusHelioEqjKm, astroTimeTT),
        vVenusHelioKmPerSec: eqKmTupleToThreeScene(
          eqdRot,
          de440.vVenusHelioEqjKmPerSec,
          astroTimeTT
        ),
        eqdRot,
        usedDe440: true,
      };
    }
  }

  const sunEqd = Astronomy.RotateVector(
    eqdRot,
    Astronomy.GeoVector(Astronomy.Body.Sun, astroTimeTT, true)
  );
  const moonEqd = Astronomy.RotateVector(
    eqdRot,
    Astronomy.GeoVector(Astronomy.Body.Moon, astroTimeTT, true)
  );
  return {
    sunGeoEqKm: astroVecToThreeScene(sunEqd),
    moonGeoEqKm: astroVecToThreeScene(moonEqd),
    vSunEqKmPerSec: null,
    vMoonEqKmPerSec: null,
    mercuryHelioEqKm: null,
    vMercuryHelioKmPerSec: null,
    venusHelioEqKm: null,
    vVenusHelioKmPerSec: null,
    eqdRot,
    usedDe440: false,
  };
}

function evaluateFastSunMoonVectors(
  msUTC: number,
  deltaTSeconds: number,
  preferDe440 = true
) {
  const utDays = msUTC / 86400000 - 10957.5;
  const astroTimeTT = Astronomy.AstroTime.FromTerrestrialTime(utDays + deltaTSeconds / 86400.0);
  const { sunGeoEqKm, moonGeoEqKm, vSunEqKmPerSec, vMoonEqKmPerSec } = getTrueEqdSunMoonSceneKm(
    astroTimeTT,
    preferDe440
  );

  const shadowDir = moonGeoEqKm.clone().sub(sunGeoEqKm).normalize();
  const tClosestKm = -moonGeoEqKm.dot(shadowDir);
  const solarClosestVecKm = moonGeoEqKm.clone().addScaledVector(shadowDir, tClosestKm);

  const earthShadowDir = sunGeoEqKm.clone().negate().normalize();
  const distAlongAxisKm = moonGeoEqKm.dot(earthShadowDir);
  const axisPointAtMoonKm = earthShadowDir.clone().multiplyScalar(Math.max(0, distAlongAxisKm));
  const lunarPerpVecKm = moonGeoEqKm.clone().sub(axisPointAtMoonKm);

  return {
    utDays,
    ttDays: astroTimeTT.tt,
    sunGeoEqKm,
    moonGeoEqKm,
    vSunEqKmPerSec,
    vMoonEqKmPerSec,
    solarClosestVecKm,
    lunarPerpVecKm,
  };
}

export function decimalYearUTC(dateUTC: Date): number {
  const startOfYear = Date.UTC(dateUTC.getUTCFullYear(), 0, 1);
  const endOfYear = Date.UTC(dateUTC.getUTCFullYear() + 1, 0, 1);
  return (
    dateUTC.getUTCFullYear() +
    (dateUTC.getTime() - startOfYear) / (endOfYear - startOfYear)
  );
}

export interface OpenLunarTrajectoryDetails {
  pointsEr: THREE.Vector3[];
  eclipticPointsEr: THREE.Vector3[];
  loopGapKm: number;
  apogeePointEr: THREE.Vector3;
  apogeeDistKm: number;
  perigeePointEr: THREE.Vector3;
  perigeeDistKm: number;
  ascNodePointEr: THREE.Vector3;
  ascNodeDistKm: number;
  descNodePointEr: THREE.Vector3;
  descNodeDistKm: number;
  maxTiltOrbPointEr: THREE.Vector3;
  maxTiltFootPointEr: THREE.Vector3;
  maxTiltKm: number;
}

function sampleMoonApparentSceneKmAtTt(
  ttDays: number,
  eqdRot: Astronomy.RotationMatrix,
  eclipticNormalEq: THREE.Vector3,
  preferDe440: boolean,
  applyComCofShift: boolean
): THREE.Vector3 {
  const tSample = Astronomy.AstroTime.FromTerrestrialTime(ttDays);
  let posKm: THREE.Vector3;
  if (preferDe440 && isDe440KernelReady()) {
    const de = evaluateDe440SystemAtTt(tSample.tt);
    if (de) {
      posKm = eqKmTupleToThreeScene(eqdRot, de.moonApparentGeoEqjKm, tSample);
    } else {
      const mEqd = Astronomy.RotateVector(
        eqdRot,
        Astronomy.GeoVector(Astronomy.Body.Moon, tSample, true)
      );
      posKm = astroVecToThreeScene(mEqd);
    }
  } else {
    const mEqd = Astronomy.RotateVector(
      eqdRot,
      Astronomy.GeoVector(Astronomy.Body.Moon, tSample, true)
    );
    posKm = astroVecToThreeScene(mEqd);
  }
  return applyComToCofLimbShiftIfEnabled(posKm, eclipticNormalEq, applyComCofShift);
}

/**
 * Próbkuje rzeczywistą, otwartą (niedomykającą się!) trajektorię Księżyca w przestrzeni 3D
 * na przestrzeni jednego pełnego obiegu gwiazdowego (27,321661 doby: ±13,66 doby wokół chwili bieżącej)
 * w bieżącym układzie równikowym i wyznacza bezpośrednio na tej ścieżce dokładne fizyczne punkty:
 * apogeum (Lilith), perygeum (Selena), oba węzły przecięcia z ekliptyką oraz rzut ścieżki na ekliptykę.
 */
export function computeOpenLunarTrajectoryDetailsEr(
  astroTimeTT: Astronomy.AstroTime,
  eqdRot: Astronomy.RotationMatrix,
  eclipticNormalEq: THREE.Vector3,
  preferDe440 = true,
  applyComCofShift = false,
  steps = 360
): OpenLunarTrajectoryDetails {
  const evenSteps = Math.max(60, steps % 2 === 0 ? steps : steps + 1);
  const siderealPeriodDays = 27.321661;
  const halfSpanDays = 0.5 * siderealPeriodDays;
  const evalAtOffset = (offDays: number) =>
    sampleMoonApparentSceneKmAtTt(
      astroTimeTT.tt + offDays,
      eqdRot,
      eclipticNormalEq,
      preferDe440,
      applyComCofShift
    );

  interface RawTrackSample {
    off: number;
    posKm: THREE.Vector3;
    rKm: number;
    zEclKm: number;
  }

  const baseSamples: RawTrackSample[] = [];
  for (let i = 0; i <= evenSteps; i++) {
    const off = i === evenSteps / 2 ? 0.0 : -halfSpanDays + (i / evenSteps) * siderealPeriodDays;
    const posKm = evalAtOffset(off);
    baseSamples.push({
      off,
      posKm,
      rKm: posKm.length(),
      zEclKm: posKm.dot(eclipticNormalEq),
    });
  }

  const firstKm = baseSamples[0].posKm;
  const lastKm = baseSamples[baseSamples.length - 1].posKm;
  const loopGapKm = firstKm.distanceTo(lastKm);

  let iMax = 0;
  let iMin = 0;
  let iSouthTrough = 0;
  for (let i = 1; i < baseSamples.length; i++) {
    if (baseSamples[i].rKm > baseSamples[iMax].rKm) iMax = i;
    if (baseSamples[i].rKm < baseSamples[iMin].rKm) iMin = i;
    if (baseSamples[i].zEclKm < baseSamples[iSouthTrough].zEclKm) iSouthTrough = i;
  }

  const goldenSearchOffset = (
    leftIdx: number,
    rightIdx: number,
    scoreFn: (p: THREE.Vector3) => number
  ): { off: number; posKm: THREE.Vector3 } => {
    let a = baseSamples[Math.max(0, leftIdx)].off;
    let b = baseSamples[Math.min(baseSamples.length - 1, rightIdx)].off;
    const invPhi = (Math.sqrt(5) - 1) * 0.5;
    let c = b - invPhi * (b - a);
    let d = a + invPhi * (b - a);
    let pc = evalAtOffset(c);
    let pd = evalAtOffset(d);
    let fc = scoreFn(pc);
    let fd = scoreFn(pd);
    for (let iter = 0; iter < 14; iter++) {
      if (fc > fd) {
        b = d;
        d = c;
        pd = pc;
        fd = fc;
        c = b - invPhi * (b - a);
        pc = evalAtOffset(c);
        fc = scoreFn(pc);
      } else {
        a = c;
        c = d;
        pc = pd;
        fc = fd;
        d = a + invPhi * (b - a);
        pd = evalAtOffset(d);
        fd = scoreFn(pd);
      }
    }
    const bestOff = 0.5 * (a + b);
    const bestPos = evalAtOffset(bestOff);
    const fa = scoreFn(evalAtOffset(baseSamples[Math.max(0, leftIdx)].off));
    const fb = scoreFn(evalAtOffset(baseSamples[Math.min(baseSamples.length - 1, rightIdx)].off));
    const fBest = scoreFn(bestPos);
    if (fa > fBest && fa >= fb) {
      const s = baseSamples[Math.max(0, leftIdx)];
      return { off: s.off, posKm: s.posKm.clone() };
    }
    if (fb > fBest && fb > fa) {
      const s = baseSamples[Math.min(baseSamples.length - 1, rightIdx)];
      return { off: s.off, posKm: s.posKm.clone() };
    }
    return { off: bestOff, posKm: bestPos };
  };

  const apoRefined = goldenSearchOffset(iMax - 1, iMax + 1, (p) => p.length());
  const perRefined = goldenSearchOffset(iMin - 1, iMin + 1, (p) => -p.length());
  const troughRefined = goldenSearchOffset(
    iSouthTrough - 1,
    iSouthTrough + 1,
    (p) => -p.dot(eclipticNormalEq)
  );

  let bestAscIdx = -1;
  let bestAscAbsOff = Infinity;
  let bestDescIdx = -1;
  let bestDescAbsOff = Infinity;
  for (let i = 0; i < baseSamples.length - 1; i++) {
    const z0 = baseSamples[i].zEclKm;
    const z1 = baseSamples[i + 1].zEclKm;
    const midAbs = Math.abs(0.5 * (baseSamples[i].off + baseSamples[i + 1].off));
    if (z0 <= 0 && z1 > 0 && midAbs < bestAscAbsOff) {
      bestAscAbsOff = midAbs;
      bestAscIdx = i;
    }
    if (z0 >= 0 && z1 < 0 && midAbs < bestDescAbsOff) {
      bestDescAbsOff = midAbs;
      bestDescIdx = i;
    }
  }

  const refineNodeCrossing = (idx: number): { off: number; posKm: THREE.Vector3 } | null => {
    if (idx < 0 || idx >= baseSamples.length - 1) return null;
    let a = baseSamples[idx].off;
    let b = baseSamples[idx + 1].off;
    let za = baseSamples[idx].zEclKm;
    let posMid = baseSamples[idx].posKm.clone();
    for (let iter = 0; iter < 16; iter++) {
      const mid = 0.5 * (a + b);
      posMid = evalAtOffset(mid);
      const zm = posMid.dot(eclipticNormalEq);
      if (Math.abs(zm) < 1e-6) {
        a = mid;
        b = mid;
        break;
      }
      if ((za <= 0 && zm <= 0) || (za >= 0 && zm >= 0)) {
        a = mid;
        za = zm;
      } else {
        b = mid;
      }
    }
    // Zerujemy resztkową składową normalną do ekliptyki dla dokładnego przecięcia wstęg
    posMid.addScaledVector(eclipticNormalEq, -posMid.dot(eclipticNormalEq));
    return { off: 0.5 * (a + b), posKm: posMid };
  };

  const ascRefined = refineNodeCrossing(bestAscIdx);
  const descRefined = refineNodeCrossing(bestDescIdx);

  const extraSpecials: Array<{ off: number; posKm: THREE.Vector3 }> = [
    apoRefined,
    perRefined,
    troughRefined,
  ];
  if (ascRefined) extraSpecials.push(ascRefined);
  if (descRefined) extraSpecials.push(descRefined);

  const merged: Array<{ off: number; posKm: THREE.Vector3 }> = baseSamples.map((s) => ({
    off: s.off,
    posKm: s.posKm,
  }));
  for (const sp of extraSpecials) {
    if (sp.off < -halfSpanDays - 1e-7 || sp.off > halfSpanDays + 1e-7) continue;
    let existingIdx = -1;
    for (let i = 0; i < merged.length; i++) {
      if (Math.abs(merged[i].off - sp.off) < 1e-5) {
        existingIdx = i;
        break;
      }
    }
    if (existingIdx >= 0) {
      if (Math.abs(merged[existingIdx].off) > 1e-7) {
        merged[existingIdx] = { off: sp.off, posKm: sp.posKm };
      }
    } else {
      merged.push({ off: sp.off, posKm: sp.posKm });
    }
  }
  merged.sort((a, b) => a.off - b.off);

  const pointsEr: THREE.Vector3[] = [];
  const eclipticPointsEr: THREE.Vector3[] = [];
  for (const item of merged) {
    const pEr = item.posKm.clone().divideScalar(EARTH_RADIUS_KM);
    const zEr = pEr.dot(eclipticNormalEq);
    const pEclEr = pEr.clone().addScaledVector(eclipticNormalEq, -zEr);
    pointsEr.push(pEr);
    eclipticPointsEr.push(pEclEr);
  }

  const apogeeDistKm = apoRefined.posKm.length();
  const perigeeDistKm = perRefined.posKm.length();
  const apogeePointEr = apoRefined.posKm.clone().divideScalar(EARTH_RADIUS_KM);
  const perigeePointEr = perRefined.posKm.clone().divideScalar(EARTH_RADIUS_KM);

  const fallbackAscKm = baseSamples[Math.floor(evenSteps * 0.25)].posKm;
  const fallbackDescKm = baseSamples[Math.floor(evenSteps * 0.75)].posKm;
  const ascPosKm = ascRefined ? ascRefined.posKm : fallbackAscKm;
  const descPosKm = descRefined ? descRefined.posKm : fallbackDescKm;
  const ascNodeDistKm = ascPosKm.length();
  const descNodeDistKm = descPosKm.length();
  const ascNodePointEr = ascPosKm.clone().divideScalar(EARTH_RADIUS_KM);
  const descNodePointEr = descPosKm.clone().divideScalar(EARTH_RADIUS_KM);

  const maxTiltOrbPointEr = troughRefined.posKm.clone().divideScalar(EARTH_RADIUS_KM);
  const tiltZEr = maxTiltOrbPointEr.dot(eclipticNormalEq);
  const maxTiltFootPointEr = maxTiltOrbPointEr.clone().addScaledVector(eclipticNormalEq, -tiltZEr);
  const maxTiltKm = Math.abs(tiltZEr) * EARTH_RADIUS_KM;

  return {
    pointsEr,
    eclipticPointsEr,
    loopGapKm,
    apogeePointEr,
    apogeeDistKm,
    perigeePointEr,
    perigeeDistKm,
    ascNodePointEr,
    ascNodeDistKm,
    descNodePointEr,
    descNodeDistKm,
    maxTiltOrbPointEr,
    maxTiltFootPointEr,
    maxTiltKm,
  };
}

export function computeOpenLunarTrajectoryEr(
  astroTimeTT: Astronomy.AstroTime,
  eqdRot: Astronomy.RotationMatrix,
  preferDe440 = true,
  steps = 360
): { pointsEr: THREE.Vector3[]; loopGapKm: number } {
  const eclNorm = new THREE.Vector3(
    0.0,
    Math.cos(OBLIQUITY_RAD),
    Math.sin(OBLIQUITY_RAD)
  ).normalize();
  const details = computeOpenLunarTrajectoryDetailsEr(
    astroTimeTT,
    eqdRot,
    eclNorm,
    preferDe440,
    false,
    steps
  );
  return { pointsEr: details.pointsEr, loopGapKm: details.loopGapKm };
}

export function computeExactSolarEclipsePeak(
  approxMsUTC: number,
  deltaTMode: DeltaTMode = 'OBSERVED_IERS',
  overrideDeltaTSeconds?: number,
  sunRadiusKm: number = SUN_RADIUS_KM,
  physicsConfig: EclipsePhysicsConfig = PURE_BARE_PHYSICS_CONFIG
): {
  peakDateUTC: Date;
  deltaTSeconds: number;
  shadow: ShadowIntersectionData;
} {
  const yearDec = decimalYearUTC(new Date(approxMsUTC));
  const effectiveMode = physicsConfig.deltaTMode ?? deltaTMode;
  const deltaTSeconds =
    overrideDeltaTSeconds !== undefined
      ? overrideDeltaTSeconds
      : computeDeltaTSeconds(yearDec, effectiveMode);
  const preferDe440 = physicsConfig.ephemerisSource !== 'BROWN_1954';

  let currentMs = approxMsUTC;
  for (const dtMs of [600_000, 60_000, 5_000]) {
    const p1 = evaluateFastSunMoonVectors(currentMs - dtMs, deltaTSeconds, preferDe440)
      .solarClosestVecKm;
    const p2 = evaluateFastSunMoonVectors(currentMs + dtMs, deltaTSeconds, preferDe440)
      .solarClosestVecKm;
    const d = p2.clone().sub(p1);
    const pMid = p1.clone().add(p2).multiplyScalar(0.5);
    const dLenSq = d.lengthSq();
    const s = dLenSq > 1e-9 ? Math.max(-4.5, Math.min(4.5, (-2.0 * pMid.dot(d)) / dLenSq)) : 0.0;
    currentMs += s * dtMs;
  }

  const peakMs = Math.round(currentMs / 1000) * 1000;
  const peakDateUTC = new Date(peakMs);
  const fastPeak = evaluateFastSunMoonVectors(peakMs, deltaTSeconds, preferDe440);
  let vSunKmPerSec = fastPeak.vSunEqKmPerSec;
  let vMoonKmPerSec = fastPeak.vMoonEqKmPerSec;
  if (!vSunKmPerSec || !vMoonKmPerSec) {
    const vm = evaluateFastSunMoonVectors(peakMs - 60_000, deltaTSeconds, preferDe440);
    const vp = evaluateFastSunMoonVectors(peakMs + 60_000, deltaTSeconds, preferDe440);
    vSunKmPerSec = vp.sunGeoEqKm.clone().sub(vm.sunGeoEqKm).divideScalar(120.0);
    vMoonKmPerSec = vp.moonGeoEqKm.clone().sub(vm.moonGeoEqKm).divideScalar(120.0);
  }

  const gmstRad = computeGastRadFromUt1AndTt(fastPeak.utDays, fastPeak.ttDays);
  const radii = resolveActiveRadiiFromConfig(physicsConfig);
  const activeSunR = sunRadiusKm !== SUN_RADIUS_KM ? sunRadiusKm : radii.sunRadiusKm;

  const shadow = computeShadowGeometry(
    fastPeak.sunGeoEqKm,
    fastPeak.moonGeoEqKm,
    gmstRad,
    vSunKmPerSec,
    vMoonKmPerSec,
    activeSunR,
    radii.moonUmbraRadiusKm,
    radii.moonPenumbraRadiusKm
  );

  return { peakDateUTC, deltaTSeconds, shadow };
}

export function computeExactLunarEclipsePeak(
  approxMsUTC: number,
  deltaTMode: DeltaTMode = 'OBSERVED_IERS',
  overrideDeltaTSeconds?: number,
  sunRadiusKm: number = SUN_RADIUS_KM,
  physicsConfig: EclipsePhysicsConfig = PURE_BARE_PHYSICS_CONFIG
): {
  peakDateUTC: Date;
  deltaTSeconds: number;
  lunarShadow: LunarShadowIntersectionData;
} {
  const yearDec = decimalYearUTC(new Date(approxMsUTC));
  const effectiveMode = physicsConfig.deltaTMode ?? deltaTMode;
  const deltaTSeconds =
    overrideDeltaTSeconds !== undefined
      ? overrideDeltaTSeconds
      : computeDeltaTSeconds(yearDec, effectiveMode);
  const preferDe440 = physicsConfig.ephemerisSource !== 'BROWN_1954';

  let currentMs = approxMsUTC;
  for (const dtMs of [600_000, 60_000, 5_000]) {
    const p1 = evaluateFastSunMoonVectors(currentMs - dtMs, deltaTSeconds, preferDe440)
      .lunarPerpVecKm;
    const p2 = evaluateFastSunMoonVectors(currentMs + dtMs, deltaTSeconds, preferDe440)
      .lunarPerpVecKm;
    const d = p2.clone().sub(p1);
    const pMid = p1.clone().add(p2).multiplyScalar(0.5);
    const dLenSq = d.lengthSq();
    const s = dLenSq > 1e-9 ? Math.max(-4.5, Math.min(4.5, (-2.0 * pMid.dot(d)) / dLenSq)) : 0.0;
    currentMs += s * dtMs;
  }

  const peakMs = Math.round(currentMs / 1000) * 1000;
  const peakDateUTC = new Date(peakMs);
  const fastPeak = evaluateFastSunMoonVectors(peakMs, deltaTSeconds, preferDe440);
  let vMoonKmPerSec = fastPeak.vMoonEqKmPerSec;
  if (!vMoonKmPerSec) {
    const vm = evaluateFastSunMoonVectors(peakMs - 60_000, deltaTSeconds, preferDe440);
    const vp = evaluateFastSunMoonVectors(peakMs + 60_000, deltaTSeconds, preferDe440);
    vMoonKmPerSec = vp.moonGeoEqKm.clone().sub(vm.moonGeoEqKm).divideScalar(120.0);
  }

  const gmstRad = computeGastRadFromUt1AndTt(fastPeak.utDays, fastPeak.ttDays);
  const radii = resolveActiveRadiiFromConfig(physicsConfig);
  const activeSunR = sunRadiusKm !== SUN_RADIUS_KM ? sunRadiusKm : radii.sunRadiusKm;

  const lunarShadow = computeLunarShadowGeometry(
    fastPeak.sunGeoEqKm,
    fastPeak.moonGeoEqKm,
    gmstRad,
    activeSunR,
    radii.moonPenumbraRadiusKm,
    physicsConfig.earthShapeInLunarShadow,
    physicsConfig.earthShadowAtmoPatch,
    vMoonKmPerSec
  );

  return { peakDateUTC, deltaTSeconds, lunarShadow };
}

/**
 * Główna funkcja wyliczająca pełny stan efemeryd i stożków cienia 3D dla wybranej chwili.
 * Domyślnie działa w trybie Czystej Geometrii 3 Brył (0 łat, JPL DE440, pomiarowy obrót Ziemi UT1).
 */
export function computeEphemerisSnapshot(
  dateUTC: Date,
  overrideDeltaTSeconds?: number,
  deltaTMode?: DeltaTMode,
  physicsConfig: EclipsePhysicsConfig = PURE_BARE_PHYSICS_CONFIG,
  includeOpenOrbit = true
): EphemerisSnapshot {
  const yearDec = decimalYearUTC(dateUTC);
  const effectiveDeltaTMode = deltaTMode ?? physicsConfig.deltaTMode;

  const deltaTSeconds =
    overrideDeltaTSeconds !== undefined
      ? overrideDeltaTSeconds
      : computeDeltaTSeconds(yearDec, effectiveDeltaTMode);

  const isFutureUnmeasuredDeltaT = yearDec > LAST_MEASURED_DELTA_T_YEAR;
  const huberUncertaintySec1Sigma = evaluateHuberDeltaTUncertaintySeconds(yearDec);

  const ut1Days = dateUTC.getTime() / 86400000.0 - 10957.5;
  const jdUT = ut1Days + 2451545.0;
  const ttDays = ut1Days + deltaTSeconds / 86400.0;
  const jdTT = ttDays + 2451545.0;
  const astroTimeTT = Astronomy.AstroTime.FromTerrestrialTime(ttDays);

  const preferDe440 = physicsConfig.ephemerisSource !== 'BROWN_1954';
  const eqd = getTrueEqdSunMoonSceneKm(astroTimeTT, preferDe440);
  const { eqdRot, usedDe440 } = eqd;

  const sunGeoEqKm = eqd.sunGeoEqKm;
  const tCent = (jdTT - 2451545.0) / 36525.0;
  const omegaNutRad = (((125.04455501 - 1934.1361849 * tCent) % 360) * Math.PI) / 180.0;
  const lSunNutRad = (((280.4665 + 36000.7698 * tCent) % 360) * Math.PI) / 180.0;
  const dEpsRad =
    ((9.2 * Math.cos(omegaNutRad) + 0.57 * Math.cos(2.0 * lSunNutRad)) / 3600.0) *
    (Math.PI / 180.0);
  const epsTrueRad = ((23.43929111 - 0.0130042 * tCent) * Math.PI) / 180.0 + dEpsRad;
  const cosEpsTrue = Math.cos(epsTrueRad);
  const sinEpsTrue = Math.sin(epsTrueRad);

  const eclXAxisEq = new THREE.Vector3(1.0, 0.0, 0.0);
  const eclYAxisEq = new THREE.Vector3(0.0, sinEpsTrue, -cosEpsTrue).normalize();
  const eclipticNormalEq = new THREE.Vector3(0.0, cosEpsTrue, sinEpsTrue).normalize();

  const moonGeoEqKm = applyComToCofLimbShiftIfEnabled(
    eqd.moonGeoEqKm,
    eclipticNormalEq,
    physicsConfig.applyMoonComCofShift
  );

  let sunEclLonDeg: number;
  let moonEclLonDeg: number;
  let moonEclLatDeg: number;
  if (usedDe440) {
    const sx = sunGeoEqKm.dot(eclXAxisEq);
    const sy = sunGeoEqKm.dot(eclYAxisEq);
    sunEclLonDeg = (((Math.atan2(sy, sx) * 180.0) / Math.PI) % 360.0 + 360.0) % 360.0;

    const mx = moonGeoEqKm.dot(eclXAxisEq);
    const my = moonGeoEqKm.dot(eclYAxisEq);
    const mz = moonGeoEqKm.dot(eclipticNormalEq);
    const mLen = Math.max(1e-6, moonGeoEqKm.length());
    moonEclLonDeg = (((Math.atan2(my, mx) * 180.0) / Math.PI) % 360.0 + 360.0) % 360.0;
    moonEclLatDeg = (Math.asin(THREE.MathUtils.clamp(mz / mLen, -1.0, 1.0)) * 180.0) / Math.PI;
  } else {
    const sunEcl = Astronomy.SunPosition(astroTimeTT);
    const eclMoon = Astronomy.EclipticGeoMoon(astroTimeTT);
    sunEclLonDeg = sunEcl.elon;
    moonEclLonDeg = eclMoon.lon;
    moonEclLatDeg = eclMoon.lat;
  }
  const earthHelioLonDeg = (sunEclLonDeg + 180.0) % 360.0;

  const sunHelioKm = new THREE.Vector3(0, 0, 0);
  const earthHelioKm = sunGeoEqKm.clone().negate();
  const sunDistanceKm = sunGeoEqKm.length();
  const moonDistanceKm = moonGeoEqKm.length();
  const moonHelioKm = earthHelioKm.clone().add(moonGeoEqKm);

  let mercuryHelioKm: THREE.Vector3;
  let venusHelioKm: THREE.Vector3;
  let vSunEqKmPerSec: THREE.Vector3;
  let vMoonEqKmPerSec: THREE.Vector3;
  let vMercuryHelioKmPerSec: THREE.Vector3;
  let vVenusHelioKmPerSec: THREE.Vector3;

  if (
    usedDe440 &&
    eqd.vSunEqKmPerSec &&
    eqd.vMoonEqKmPerSec &&
    eqd.mercuryHelioEqKm &&
    eqd.vMercuryHelioKmPerSec &&
    eqd.venusHelioEqKm &&
    eqd.vVenusHelioKmPerSec
  ) {
    vSunEqKmPerSec = eqd.vSunEqKmPerSec;
    vMoonEqKmPerSec = eqd.vMoonEqKmPerSec;
    mercuryHelioKm = eqd.mercuryHelioEqKm;
    vMercuryHelioKmPerSec = eqd.vMercuryHelioKmPerSec;
    venusHelioKm = eqd.venusHelioEqKm;
    vVenusHelioKmPerSec = eqd.vVenusHelioKmPerSec;
  } else {
    mercuryHelioKm = astroVecToThreeScene(
      Astronomy.RotateVector(eqdRot, Astronomy.HelioVector(Astronomy.Body.Mercury, astroTimeTT))
    );
    venusHelioKm = astroVecToThreeScene(
      Astronomy.RotateVector(eqdRot, Astronomy.HelioVector(Astronomy.Body.Venus, astroTimeTT))
    );

    const dtSec = 60.0;
    const dtDays = dtSec / 86400.0;
    const astroMinus = Astronomy.AstroTime.FromTerrestrialTime(astroTimeTT.tt - dtDays);
    const astroPlus = Astronomy.AstroTime.FromTerrestrialTime(astroTimeTT.tt + dtDays);
    const eqdMinus = getTrueEqdSunMoonSceneKm(astroMinus, preferDe440);
    const eqdPlus = getTrueEqdSunMoonSceneKm(astroPlus, preferDe440);

    vSunEqKmPerSec = eqdPlus.sunGeoEqKm.clone().sub(eqdMinus.sunGeoEqKm).divideScalar(2.0 * dtSec);
    vMoonEqKmPerSec = eqdPlus.moonGeoEqKm
      .clone()
      .sub(eqdMinus.moonGeoEqKm)
      .divideScalar(2.0 * dtSec);

    const mercMinusKm = astroVecToThreeScene(
      Astronomy.RotateVector(eqdRot, Astronomy.HelioVector(Astronomy.Body.Mercury, astroMinus))
    );
    const mercPlusKm = astroVecToThreeScene(
      Astronomy.RotateVector(eqdRot, Astronomy.HelioVector(Astronomy.Body.Mercury, astroPlus))
    );
    vMercuryHelioKmPerSec = mercPlusKm.sub(mercMinusKm).divideScalar(2.0 * dtSec);

    const venusMinusKm = astroVecToThreeScene(
      Astronomy.RotateVector(eqdRot, Astronomy.HelioVector(Astronomy.Body.Venus, astroMinus))
    );
    const venusPlusKm = astroVecToThreeScene(
      Astronomy.RotateVector(eqdRot, Astronomy.HelioVector(Astronomy.Body.Venus, astroPlus))
    );
    vVenusHelioKmPerSec = venusPlusKm.sub(venusMinusKm).divideScalar(2.0 * dtSec);
  }

  const vEarthHelioKmPerSec = vSunEqKmPerSec.clone().negate();
  const moonVelEq = vMoonEqKmPerSec.clone().normalize();

  const earthOsculatingOrbit = computeOsculatingOrbitFromState(
    earthHelioKm,
    vEarthHelioKmPerSec,
    GM_SUN_KM3_S2
  );
  const mercuryOsculatingOrbit = computeOsculatingOrbitFromState(
    mercuryHelioKm,
    vMercuryHelioKmPerSec,
    GM_SUN_KM3_S2
  );
  const venusOsculatingOrbit = computeOsculatingOrbitFromState(
    venusHelioKm,
    vVenusHelioKmPerSec,
    GM_SUN_KM3_S2
  );
  const moonOsculatingOrbit = computeOsculatingOrbitFromState(
    moonGeoEqKm,
    vMoonEqKmPerSec,
    GM_EARTH_MOON_KM3_S2
  );

  const gmstRad = computeGastRadFromUt1AndTt(ut1Days, ttDays);

  const moonOrbitNormalEq = new THREE.Vector3()
    .crossVectors(moonGeoEqKm, moonVelEq)
    .normalize();

  const ascendingNodeDirEq = new THREE.Vector3()
    .crossVectors(eclipticNormalEq, moonOrbitNormalEq)
    .normalize();
  const descendingNodeDirEq = ascendingNodeDirEq.clone().negate();

  let omegaDeg =
    (Math.atan2(ascendingNodeDirEq.dot(eclYAxisEq), ascendingNodeDirEq.dot(eclXAxisEq)) * 180.0) /
    Math.PI;
  if (omegaDeg < 0) omegaDeg += 360.0;
  const upsilonDeg = (omegaDeg + 180.0) % 360.0;

  const omegaRad = (omegaDeg * Math.PI) / 180.0;
  const incRad = Math.acos(
    THREE.MathUtils.clamp(moonOrbitNormalEq.dot(eclipticNormalEq), -1, 1)
  );

  const ascendingNodeDirEcliptic = new THREE.Vector3(
    Math.cos(omegaRad),
    0,
    -Math.sin(omegaRad)
  ).normalize();
  const descendingNodeDirEcliptic = ascendingNodeDirEcliptic.clone().negate();
  const moonOrbitNormalEcliptic = new THREE.Vector3(
    Math.sin(incRad) * Math.sin(omegaRad),
    Math.cos(incRad),
    Math.sin(incRad) * Math.cos(omegaRad)
  ).normalize();

  let moonElongationDeg = (moonEclLonDeg - sunEclLonDeg) % 360.0;
  if (moonElongationDeg < 0) moonElongationDeg += 360.0;

  // Średnie apogeum (średnia Lilith) oraz dokładne chwilowe apogeum oskulacyjne (Prawdziwa Lilith z wektora Laplace'a–Rungego–Lenza)
  const T = (jdTT - 2451545.0) / 36525.0;
  let meanPerigeeDeg =
    (83.3532465 +
      4069.0137287 * T -
      0.01032 * T * T -
      (T * T * T) / 80053.0 +
      (T * T * T * T) / 18999000.0) %
    360.0;
  if (meanPerigeeDeg < 0) meanPerigeeDeg += 360.0;
  const meanLilithLonDeg = (meanPerigeeDeg + 180.0) % 360.0;
  const meanLilithLonRad = (meanLilithLonDeg * Math.PI) / 180.0;
  const priapusLonDeg = (((242.2205555 + 5143.5418158 * T) % 360.0) + 360.0) % 360.0;

  const perpInMoonOrbEq = new THREE.Vector3()
    .crossVectors(moonOrbitNormalEq, ascendingNodeDirEq)
    .normalize();

  const uMeanRad = meanLilithLonRad - omegaRad;
  const meanLilithDirEq = ascendingNodeDirEq
    .clone()
    .multiplyScalar(Math.cos(uMeanRad))
    .addScaledVector(perpInMoonOrbEq, Math.sin(uMeanRad))
    .normalize();
  const meanLilithLatRad = Math.asin(
    Math.max(-1, Math.min(1, Math.sin(incRad) * Math.sin(uMeanRad)))
  );
  const meanLilithLatDeg = (meanLilithLatRad * 180.0) / Math.PI;

  // Prawdziwa Lilith ściśle z wektora mimośrodu oskulacyjnego (-periapsisDirEq = kierunek pustego ogniska elipsy Księżyca)
  const trueLilithDirEq = moonOsculatingOrbit.periapsisDirEq.clone().negate().normalize();
  const tlX = trueLilithDirEq.dot(eclXAxisEq);
  const tlY = trueLilithDirEq.dot(eclYAxisEq);
  const tlZ = THREE.MathUtils.clamp(trueLilithDirEq.dot(eclipticNormalEq), -1, 1);
  const trueLilithLonDeg = (((Math.atan2(tlY, tlX) * 180.0) / Math.PI) % 360.0 + 360.0) % 360.0;
  const trueLilithLatDeg = (Math.asin(tlZ) * 180.0) / Math.PI;

  const osculatingEccentricity = moonOsculatingOrbit.eccentricity;
  const osculatingSemiMajorKm =
    moonOsculatingOrbit.semiLatusKm /
    Math.max(0.1, 1.0 - osculatingEccentricity * osculatingEccentricity);
  const emptyFocusDistKm = 2.0 * osculatingSemiMajorKm * osculatingEccentricity;

  const radii = resolveActiveRadiiFromConfig(physicsConfig);

  const shadow = computeShadowGeometry(
    sunGeoEqKm,
    moonGeoEqKm,
    gmstRad,
    vSunEqKmPerSec,
    vMoonEqKmPerSec,
    radii.sunRadiusKm,
    radii.moonUmbraRadiusKm,
    radii.moonPenumbraRadiusKm
  );
  const lunarShadow = computeLunarShadowGeometry(
    sunGeoEqKm,
    moonGeoEqKm,
    gmstRad,
    radii.sunRadiusKm,
    radii.moonPenumbraRadiusKm,
    physicsConfig.earthShapeInLunarShadow,
    physicsConfig.earthShadowAtmoPatch,
    vMoonEqKmPerSec
  );

  const refLatForHuber = shadow.hasPenumbraOnEarth ? shadow.latDeg : 0.0;
  const huberShift = computeDeltaTLongitudinalShiftKm(huberUncertaintySec1Sigma, refLatForHuber);

  const pointEclLonDeg = (vecEr: THREE.Vector3, fallbackDeg: number): number => {
    if (vecEr.lengthSq() < 1e-12) return fallbackDeg;
    const x = vecEr.dot(eclXAxisEq);
    const y = vecEr.dot(eclYAxisEq);
    return (((Math.atan2(y, x) * 180.0) / Math.PI) % 360.0 + 360.0) % 360.0;
  };

  const fallbackApoDistKm = evalOsculatingOrbitRadiusKm(moonOsculatingOrbit, trueLilithDirEq);
  const fallbackPerDistKm = evalOsculatingOrbitRadiusKm(
    moonOsculatingOrbit,
    trueLilithDirEq.clone().negate()
  );
  const fallbackAscDistKm = evalOsculatingOrbitRadiusKm(moonOsculatingOrbit, ascendingNodeDirEq);
  const fallbackDescDistKm = evalOsculatingOrbitRadiusKm(moonOsculatingOrbit, descendingNodeDirEq);

  const openOrbit: OpenLunarTrajectoryDetails = includeOpenOrbit
    ? computeOpenLunarTrajectoryDetailsEr(
        astroTimeTT,
        eqdRot,
        eclipticNormalEq,
        preferDe440,
        physicsConfig.applyMoonComCofShift,
        360
      )
    : {
        pointsEr: [],
        eclipticPointsEr: [],
        loopGapKm: 0,
        apogeePointEr: trueLilithDirEq.clone().multiplyScalar(fallbackApoDistKm / EARTH_RADIUS_KM),
        apogeeDistKm: fallbackApoDistKm,
        perigeePointEr: trueLilithDirEq
          .clone()
          .negate()
          .multiplyScalar(fallbackPerDistKm / EARTH_RADIUS_KM),
        perigeeDistKm: fallbackPerDistKm,
        ascNodePointEr: ascendingNodeDirEq
          .clone()
          .multiplyScalar(fallbackAscDistKm / EARTH_RADIUS_KM),
        ascNodeDistKm: fallbackAscDistKm,
        descNodePointEr: descendingNodeDirEq
          .clone()
          .multiplyScalar(fallbackDescDistKm / EARTH_RADIUS_KM),
        descNodeDistKm: fallbackDescDistKm,
        maxTiltOrbPointEr: new THREE.Vector3(),
        maxTiltFootPointEr: new THREE.Vector3(),
        maxTiltKm: 0,
      };

  const physicalApogeeLonDeg = pointEclLonDeg(openOrbit.apogeePointEr, trueLilithLonDeg);
  const physicalPerigeeLonDeg = pointEclLonDeg(
    openOrbit.perigeePointEr,
    (trueLilithLonDeg + 180.0) % 360.0
  );
  const physicalAscNodeLonDeg = pointEclLonDeg(openOrbit.ascNodePointEr, omegaDeg);
  const physicalDescNodeLonDeg = pointEclLonDeg(openOrbit.descNodePointEr, upsilonDeg);

  let chartAscNodeLonDeg = omegaDeg;
  let chartDescNodeLonDeg = upsilonDeg;
  let chartNodesRetrograde = true;
  let chartMeanLilithLonDeg = meanLilithLonDeg;
  let chartSelenaLonDeg = (meanLilithLonDeg + 180.0) % 360.0;
  let chartTrueLilithLonDeg = trueLilithLonDeg;
  let chartTrueLilithRetrograde = false;

  if (includeOpenOrbit) {
    const lpNow = computeSpecLunarOrbitalPoints(dateUTC);
    const lpPast = computeSpecLunarOrbitalPoints(new Date(dateUTC.getTime() - 1800000));
    const lpFuture = computeSpecLunarOrbitalPoints(new Date(dateUTC.getTime() + 1800000));
    chartAscNodeLonDeg = lpNow.trueNorthNodeLonDeg;
    chartDescNodeLonDeg = (chartAscNodeLonDeg + 180.0) % 360.0;
    chartNodesRetrograde =
      wrap180(lpFuture.trueNorthNodeLonDeg - lpPast.trueNorthNodeLonDeg) < 0;
    chartMeanLilithLonDeg = lpNow.meanLilithLonDeg;
    chartSelenaLonDeg = lpNow.meanSelenaLonDeg;
    chartTrueLilithLonDeg = lpNow.trueLilithGeoLonDeg;
    chartTrueLilithRetrograde =
      wrap180(lpFuture.trueLilithGeoLonDeg - lpPast.trueLilithGeoLonDeg) < 0;
  }

  return {
    dateUTC,
    jdUT,
    jdTT,
    deltaTSeconds,
    isFutureUnmeasuredDeltaT,
    huberUncertaintySec1Sigma: Number(huberUncertaintySec1Sigma.toFixed(2)),
    huberUncertaintyShiftKm1Sigma: Math.abs(huberShift.shiftEastWestKm),
    gmstRad,
    earthRotationYRad: gmstRad,
    activeEphemerisEngine: usedDe440 ? 'DE440' : 'BROWN_1954',
    physicsConfig,
    activeSunRadiusKm: radii.sunRadiusKm,
    activeMoonUmbraRadiusKm: radii.moonUmbraRadiusKm,
    activeMoonPenumbraRadiusKm: radii.moonPenumbraRadiusKm,
    isDualMoonRadiusPatch: radii.isDualMoonRadiusPatch,
    sunHelioKm,
    mercuryHelioKm,
    venusHelioKm,
    earthHelioKm,
    moonHelioKm,
    vEarthHelioKmPerSec,
    sunGeoEqKm,
    moonGeoEqKm,
    sunDistanceKm,
    moonDistanceKm,
    ascendingNodeLonDeg: omegaDeg,
    descendingNodeLonDeg: upsilonDeg,
    ascendingNodeDirEcliptic,
    descendingNodeDirEcliptic,
    moonOrbitNormalEcliptic,
    ascendingNodeDirEq,
    descendingNodeDirEq,
    moonOrbitNormalEq,
    eclipticNormalEq,
    earthHelioLonDeg,
    sunEclipticLonDeg: sunEclLonDeg,
    moonEclipticLonDeg: moonEclLonDeg,
    moonEclipticLatDeg: moonEclLatDeg,
    moonElongationDeg,
    meanLilithLonDeg,
    meanLilithLatDeg,
    meanLilithZodiac: formatEclipticZodiac(chartMeanLilithLonDeg),
    meanLilithDirEq,
    trueLilithLonDeg,
    trueLilithLatDeg,
    trueLilithZodiac: formatEclipticZodiac(chartTrueLilithLonDeg),
    trueLilithDirEq,
    priapusLonDeg,
    priapusZodiac: formatEclipticZodiac(priapusLonDeg),
    chartAscNodeLonDeg,
    chartDescNodeLonDeg,
    chartNodesRetrograde,
    chartMeanLilithLonDeg,
    chartSelenaLonDeg,
    chartTrueLilithLonDeg,
    chartTrueLilithRetrograde,
    osculatingEccentricity,
    osculatingSemiMajorKm,
    emptyFocusDistKm,
    earthOsculatingOrbit,
    mercuryOsculatingOrbit,
    venusOsculatingOrbit,
    moonOsculatingOrbit,
    moonOpenOrbitPointsEr: openOrbit.pointsEr,
    moonTrajectoryEclipticPointsEr: openOrbit.eclipticPointsEr,
    moonOpenOrbitGapKm: Math.round(openOrbit.loopGapKm),
    physicalApogeePointEr: openOrbit.apogeePointEr,
    physicalApogeeDistKm: openOrbit.apogeeDistKm,
    physicalApogeeLonDeg,
    physicalPerigeePointEr: openOrbit.perigeePointEr,
    physicalPerigeeDistKm: openOrbit.perigeeDistKm,
    physicalPerigeeLonDeg,
    physicalAscNodePointEr: openOrbit.ascNodePointEr,
    physicalAscNodeDistKm: openOrbit.ascNodeDistKm,
    physicalAscNodeLonDeg,
    physicalDescNodePointEr: openOrbit.descNodePointEr,
    physicalDescNodeDistKm: openOrbit.descNodeDistKm,
    physicalDescNodeLonDeg,
    physicalMaxTiltOrbPointEr: openOrbit.maxTiltOrbPointEr,
    physicalMaxTiltFootPointEr: openOrbit.maxTiltFootPointEr,
    physicalMaxTiltKm: openOrbit.maxTiltKm,
    shadow,
    lunarShadow,
  };
}

export function findAdjacentNewMoon(
  currentDateUTC: Date,
  direction: 1 | -1,
  physicsConfig: EclipsePhysicsConfig = PURE_BARE_PHYSICS_CONFIG
): Date {
  const searchStart = new Date(currentDateUTC.getTime() + direction * 2.0 * 86400000);
  const phaseEvent = Astronomy.SearchMoonPhase(0, searchStart, direction * 35);
  const conjMs = phaseEvent
    ? phaseEvent.date.getTime()
    : currentDateUTC.getTime() + direction * 29.530588 * 86400000;

  return computeExactSolarEclipsePeak(
    conjMs,
    physicsConfig.deltaTMode,
    undefined,
    SUN_RADIUS_KM,
    physicsConfig
  ).peakDateUTC;
}

export function findAdjacentFullMoon(
  currentDateUTC: Date,
  direction: 1 | -1,
  physicsConfig: EclipsePhysicsConfig = PURE_BARE_PHYSICS_CONFIG
): Date {
  const searchStart = new Date(currentDateUTC.getTime() + direction * 2.0 * 86400000);
  const phaseEvent = Astronomy.SearchMoonPhase(180, searchStart, direction * 35);
  const oppMs = phaseEvent
    ? phaseEvent.date.getTime()
    : currentDateUTC.getTime() + direction * 29.530588 * 86400000;

  return computeExactLunarEclipsePeak(
    oppMs,
    physicsConfig.deltaTMode,
    undefined,
    SUN_RADIUS_KM,
    physicsConfig
  ).peakDateUTC;
}

export function computeLunarShadowGeometry(
  sunGeoEqKm: THREE.Vector3,
  moonGeoEqKm: THREE.Vector3,
  gmstRad: number,
  sunRadiusKm: number = SUN_RADIUS_KM,
  moonRadiusKm: number = MOON_LOLA_COM_RADIUS_KM,
  earthShapeMode: 'OBLATE_ELLIPSOID' | 'SPHERE_45_DEG' = 'OBLATE_ELLIPSOID',
  atmoPatch: EarthShadowAtmoPatch = 'NONE_0KM',
  vMoonEqKmPerSec?: THREE.Vector3
): LunarShadowIntersectionData {
  const A = EARTH_RADIUS_KM;
  const B = EARTH_POLAR_RADIUS_KM;
  const dSeKm = sunGeoEqKm.length();
  const earthShadowDir = sunGeoEqKm.clone().negate().normalize();

  // Lokalna baza ortonormalna w płaszczyźnie przekroju cienia Ziemi (oś równikowa Wschód-Zachód i oś południkowa Północ-Południe)
  const northPole = new THREE.Vector3(0, 1, 0);
  const shadowEastUnit = new THREE.Vector3().crossVectors(northPole, earthShadowDir);
  if (shadowEastUnit.lengthSq() < 1e-10) {
    shadowEastUnit.set(1, 0, 0);
  } else {
    shadowEastUnit.normalize();
  }
  const shadowNorthUnit = new THREE.Vector3()
    .crossVectors(earthShadowDir, shadowEastUnit)
    .normalize();

  const distAlongAxisKm = moonGeoEqKm.dot(earthShadowDir);
  const moonDistAlongAxisEr = distAlongAxisKm / EARTH_RADIUS_KM;
  const isNearFullMoon = distAlongAxisKm > 0;

  const alongKm = Math.max(0, distAlongAxisKm);
  const axisPointAtMoonKm = earthShadowDir.clone().multiplyScalar(alongKm);
  const perpVecKm = moonGeoEqKm.clone().sub(axisPointAtMoonKm);
  const absGammaKm = perpVecKm.length();
  const absGammaEr = absGammaKm / EARTH_RADIUS_KM;
  const xEastKm = perpVecKm.dot(shadowEastUnit);
  const yNorthKm = perpVecKm.dot(shadowNorthUnit);
  const signedGammaEr = yNorthKm >= 0 ? absGammaEr : -absGammaEr;

  // Rzeczywista sylwetka spłaszczonej elipsoidy Ziemi nachylonej sezonowo o deklinację Słońca kontra katalogowa kula 45°
  const sinDelta = earthShadowDir.y;
  const cosDelta = Math.sqrt(Math.max(0.0, 1.0 - sinDelta * sinDelta));

  let aBaseKm: number;
  let bBaseKm: number;
  if (earthShapeMode === 'SPHERE_45_DEG') {
    aBaseKm = 0.99834 * A;
    bBaseKm = 0.99834 * A;
  } else {
    aBaseKm = A;
    bBaseKm = Math.sqrt(A * A * sinDelta * sinDelta + B * B * cosDelta * cosDelta);
  }

  let aEffKm = aBaseKm;
  let bEffKm = bBaseKm;
  let coneMult = 1.0;

  if (atmoPatch === 'DANJON_1_85') {
    aEffKm = aBaseKm * (86.0 / 85.0);
    bEffKm = bBaseKm * (86.0 / 85.0);
  } else if (atmoPatch === 'HERALD_86_9KM') {
    aEffKm = aBaseKm + EARTH_MESOSPHERE_NEL_HEIGHT_KM;
    bEffKm = bBaseKm + EARTH_MESOSPHERE_NEL_HEIGHT_KM;
  } else if (atmoPatch === 'CHAUVENET_1_50') {
    coneMult = 1.02;
  }

  const umbraEqKm = Math.max(0, (aEffKm - alongKm * ((sunRadiusKm - aEffKm) / dSeKm)) * coneMult);
  const umbraPolKm = Math.max(0, (bEffKm - alongKm * ((sunRadiusKm - bEffKm) / dSeKm)) * coneMult);
  const penumbraEqKm = (aEffKm + alongKm * ((sunRadiusKm + aEffKm) / dSeKm)) * coneMult;
  const penumbraPolKm = (bEffKm + alongKm * ((sunRadiusKm + bEffKm) / dSeKm)) * coneMult;

  let earthUmbraRadiusAtMoonKm: number;
  let earthPenumbraRadiusAtMoonKm: number;
  if (absGammaKm > 1e-4) {
    const cosPsi = xEastKm / absGammaKm;
    const sinPsi = yNorthKm / absGammaKm;
    earthUmbraRadiusAtMoonKm =
      (umbraEqKm * umbraPolKm) /
      Math.sqrt(Math.max(1e-9, (umbraPolKm * cosPsi) ** 2 + (umbraEqKm * sinPsi) ** 2));
    earthPenumbraRadiusAtMoonKm =
      (penumbraEqKm * penumbraPolKm) /
      Math.sqrt(Math.max(1e-9, (penumbraPolKm * cosPsi) ** 2 + (penumbraEqKm * sinPsi) ** 2));
  } else {
    earthUmbraRadiusAtMoonKm = 0.5 * (umbraEqKm + umbraPolKm);
    earthPenumbraRadiusAtMoonKm = 0.5 * (penumbraEqKm + penumbraPolKm);
  }

  const earthUmbraRadiusAtMoonEr = earthUmbraRadiusAtMoonKm / EARTH_RADIUS_KM;
  const earthPenumbraRadiusAtMoonEr = earthPenumbraRadiusAtMoonKm / EARTH_RADIUS_KM;
  const earthUmbraEqRadiusEr = umbraEqKm / EARTH_RADIUS_KM;
  const earthUmbraPolRadiusEr = umbraPolKm / EARTH_RADIUS_KM;
  const earthPenumbraEqRadiusEr = penumbraEqKm / EARTH_RADIUS_KM;
  const earthPenumbraPolRadiusEr = penumbraPolKm / EARTH_RADIUS_KM;

  const flatDiff = umbraEqKm - umbraPolKm;
  const shadowFlatteningReciprocal =
    flatDiff > 0.05 ? Number((umbraEqKm / flatDiff).toFixed(1)) : 0;

  const moonRadiusEr = moonRadiusKm / EARTH_RADIUS_KM;
  const umbralMagnitude =
    (earthUmbraRadiusAtMoonEr + moonRadiusEr - absGammaEr) / (2.0 * moonRadiusEr);
  const penumbralMagnitude =
    (earthPenumbraRadiusAtMoonEr + moonRadiusEr - absGammaEr) / (2.0 * moonRadiusEr);

  // Półtrwanie faz z rzeczywistej prędkości synodycznej Księżyca względem osi cienia Ziemi
  const synodicSpeedKmPerSec = vMoonEqKmPerSec
    ? Math.max(0.85, vMoonEqKmPerSec.length() * (27.321661 / 29.530589))
    : 0.945;
  const totalReachKm = Math.max(0, earthUmbraRadiusAtMoonKm - moonRadiusKm);
  const partialReachKm = earthUmbraRadiusAtMoonKm + moonRadiusKm;
  const semiDurationTotalMin =
    isNearFullMoon && totalReachKm > absGammaKm
      ? Math.sqrt(totalReachKm * totalReachKm - absGammaKm * absGammaKm) /
        (synodicSpeedKmPerSec * 60.0)
      : 0;
  const semiDurationPartialMin =
    isNearFullMoon && partialReachKm > absGammaKm
      ? Math.sqrt(partialReachKm * partialReachKm - absGammaKm * absGammaKm) /
        (synodicSpeedKmPerSec * 60.0)
      : 0;

  let eclipseState: 'NONE' | 'PENUMBRAL' | 'PARTIAL' | 'TOTAL' = 'NONE';
  if (isNearFullMoon && penumbralMagnitude > 0) {
    if (umbralMagnitude >= 1.0) {
      eclipseState = 'TOTAL';
    } else if (umbralMagnitude > 0.0) {
      eclipseState = 'PARTIAL';
    } else {
      eclipseState = 'PENUMBRAL';
    }
  }

  const subLunarUnit = moonGeoEqKm.clone().normalize();
  const ellipScale =
    1.0 /
    Math.sqrt(
      Math.max(
        1e-12,
        (subLunarUnit.x / A) ** 2 + (subLunarUnit.y / B) ** 2 + (subLunarUnit.z / A) ** 2
      )
    );
  const subLunarSurfKm = subLunarUnit.clone().multiplyScalar(ellipScale);
  const { latDeg: geodeticLatDeg, lonDeg } = sceneEqPointToGeodeticLatLon(
    subLunarSurfKm,
    gmstRad
  );

  return {
    isNearFullMoon,
    earthShadowDir,
    shadowEastUnit,
    shadowNorthUnit,
    moonDistAlongAxisEr: Number(moonDistAlongAxisEr.toFixed(4)),
    gammaEr: Number(signedGammaEr.toFixed(4)),
    absGammaEr: Number(absGammaEr.toFixed(4)),
    earthUmbraRadiusAtMoonEr: Number(earthUmbraRadiusAtMoonEr.toFixed(4)),
    earthPenumbraRadiusAtMoonEr: Number(earthPenumbraRadiusAtMoonEr.toFixed(4)),
    earthUmbraEqRadiusEr: Number(earthUmbraEqRadiusEr.toFixed(4)),
    earthUmbraPolRadiusEr: Number(earthUmbraPolRadiusEr.toFixed(4)),
    earthPenumbraEqRadiusEr: Number(earthPenumbraEqRadiusEr.toFixed(4)),
    earthPenumbraPolRadiusEr: Number(earthPenumbraPolRadiusEr.toFixed(4)),
    earthUmbraRadiusAtMoonKm: Number(earthUmbraRadiusAtMoonKm.toFixed(1)),
    earthPenumbraRadiusAtMoonKm: Number(earthPenumbraRadiusAtMoonKm.toFixed(1)),
    shadowFlatteningReciprocal,
    umbralMagnitude: Number(umbralMagnitude.toFixed(4)),
    penumbralMagnitude: Number(penumbralMagnitude.toFixed(4)),
    semiDurationTotalMin: Number(semiDurationTotalMin.toFixed(1)),
    semiDurationPartialMin: Number(semiDurationPartialMin.toFixed(1)),
    eclipseState,
    subLunarLatDeg: Number(geodeticLatDeg.toFixed(2)),
    subLunarLonDeg: Number(lonDeg.toFixed(2)),
    subLunarPointWorld: subLunarSurfKm.divideScalar(EARTH_RADIUS_KM),
  };
}

function sceneEqPointToGeodeticLatLon(
  pointEqKm: THREE.Vector3,
  gmstRad: number
): { latDeg: number; lonDeg: number; ecefKm: THREE.Vector3 } {
  const A = EARTH_RADIUS_KM;
  const B = EARTH_POLAR_RADIUS_KM;
  const cosG = Math.cos(gmstRad);
  const sinG = Math.sin(gmstRad);
  const ecefKm = new THREE.Vector3(
    pointEqKm.x * cosG - pointEqKm.z * sinG,
    pointEqKm.y,
    -pointEqKm.z * cosG - pointEqKm.x * sinG
  );
  const latDeg =
    (Math.atan2(ecefKm.y / (B * B), Math.hypot(ecefKm.x, ecefKm.z) / (A * A)) * 180.0) /
    Math.PI;
  const lonDeg = (Math.atan2(ecefKm.z, ecefKm.x) * 180.0) / Math.PI;
  return { latDeg, lonDeg, ecefKm };
}

export function computeShadowGeometry(
  sunGeoEqKm: THREE.Vector3,
  moonGeoEqKm: THREE.Vector3,
  gmstRad: number,
  vSunEqKmPerSec?: THREE.Vector3,
  vMoonEqKmPerSec?: THREE.Vector3,
  sunRadiusKm: number = SUN_RADIUS_KM,
  moonUmbraRadiusKm: number = MOON_LOLA_COM_RADIUS_KM,
  moonPenumbraRadiusKm: number = MOON_LOLA_COM_RADIUS_KM
): ShadowIntersectionData {
  const A = EARTH_RADIUS_KM;
  const B = EARTH_POLAR_RADIUS_KM;

  const sunToMoonKm = moonGeoEqKm.clone().sub(sunGeoEqKm);
  const dSmKm = sunToMoonKm.length();
  const shadowDir = sunToMoonKm.clone().divideScalar(Math.max(1e-6, dSmKm));

  const tClosestKm = -moonGeoEqKm.dot(shadowDir);
  const closestPointKm = moonGeoEqKm.clone().addScaledVector(shadowDir, tClosestKm);
  const gammaKm = closestPointKm.length();
  const gammaEr = gammaKm / EARTH_RADIUS_KM;
  const signedGammaEr = closestPointKm.y >= 0 ? gammaEr : -gammaEr;

  // Ścisłe przecięcie promienia cienia ze spłaszczoną elipsoidą Ziemi IERS 2010: (x/A)^2 + (y/B)^2 + (z/A)^2 = 1
  const ox = moonGeoEqKm.x / A;
  const oy = moonGeoEqKm.y / B;
  const oz = moonGeoEqKm.z / A;
  const dx = shadowDir.x / A;
  const dy = shadowDir.y / B;
  const dz = shadowDir.z / A;
  const qa = dx * dx + dy * dy + dz * dz;
  const qb = 2.0 * (ox * dx + oy * dy + oz * dz);
  const qc = ox * ox + oy * oy + oz * oz - 1.0;
  const disc = qb * qb - 4.0 * qa * qc;

  let hasAxisIntersection = false;
  let surfacePointKm = closestPointKm.clone();
  let distMoonToSurfaceKm = tClosestKm;

  if (disc >= 0.0 && tClosestKm > 0.0) {
    const tHitKm = (-qb - Math.sqrt(disc)) / (2.0 * qa);
    if (tHitKm > 0.0) {
      hasAxisIntersection = true;
      distMoonToSurfaceKm = tHitKm;
      surfacePointKm = moonGeoEqKm.clone().addScaledVector(shadowDir, tHitKm);
    }
  }

  if (!hasAxisIntersection && tClosestKm > 0.0) {
    const tClosestNorm = -(ox * dx + oy * dy + oz * dz) / Math.max(1e-12, qa);
    const closestNorm = new THREE.Vector3(
      ox + dx * tClosestNorm,
      oy + dy * tClosestNorm,
      oz + dz * tClosestNorm
    );
    if (closestNorm.lengthSq() > 1e-12) {
      closestNorm.normalize();
      surfacePointKm = new THREE.Vector3(
        closestNorm.x * A,
        closestNorm.y * B,
        closestNorm.z * A
      );
      distMoonToSurfaceKm = surfacePointKm.clone().sub(moonGeoEqKm).dot(shadowDir);
    }
  }

  const sinF2 = (sunRadiusKm - moonUmbraRadiusKm) / dSmKm;
  const cosF2 = Math.sqrt(Math.max(1e-12, 1.0 - sinF2 * sinF2));
  const tanF2 = sinF2 / cosF2;
  const umbraRadiusKm = moonUmbraRadiusKm / cosF2 - distMoonToSurfaceKm * tanF2;

  const sinF1 = (sunRadiusKm + moonPenumbraRadiusKm) / dSmKm;
  const cosF1 = Math.sqrt(Math.max(1e-12, 1.0 - sinF1 * sinF1));
  const tanF1 = sinF1 / cosF1;
  const penumbraRadiusKm = moonPenumbraRadiusKm / cosF1 + distMoonToSurfaceKm * tanF1;

  const perpSurfaceToAxisKm = hasAxisIntersection
    ? 0.0
    : surfacePointKm
        .clone()
        .sub(moonGeoEqKm.clone().addScaledVector(shadowDir, distMoonToSurfaceKm))
        .length();

  const hasPenumbraOnEarth =
    tClosestKm > 0.0 && (hasAxisIntersection || perpSurfaceToAxisKm < penumbraRadiusKm);

  const { latDeg: geodeticLatDeg, lonDeg } = sceneEqPointToGeodeticLatLon(
    surfacePointKm,
    gmstRad
  );

  const surfaceNormal = new THREE.Vector3(
    surfacePointKm.x / (A * A),
    surfacePointKm.y / (B * B),
    surfacePointKm.z / (A * A)
  ).normalize();
  const toSunUnit = shadowDir.clone().negate();
  const sinAlt = Math.max(0.0, surfaceNormal.dot(toSunUnit));
  const sunAltitudeDeg = (Math.asin(Math.min(1.0, sinAlt)) * 180.0) / Math.PI;

  const northPoleUnit = new THREE.Vector3(0, 1, 0);
  const eastTang = new THREE.Vector3().crossVectors(northPoleUnit, surfaceNormal);
  if (eastTang.lengthSq() < 1e-10) {
    eastTang.set(1, 0, 0);
  } else {
    eastTang.normalize();
  }
  const northTang = new THREE.Vector3().crossVectors(surfaceNormal, eastTang).normalize();
  const sunEast = toSunUnit.dot(eastTang);
  const sunNorth = toSunUnit.dot(northTang);
  let sunAzimuthDeg = (Math.atan2(sunEast, sunNorth) * 180.0) / Math.PI;
  if (sunAzimuthDeg < 0.0) sunAzimuthDeg += 360.0;

  const absUmbraKm = Math.abs(umbraRadiusKm);
  const dDotN = shadowDir.dot(surfaceNormal);
  let pathWidthKm = 0;
  let centralDurationSec = 0;

  if (hasAxisIntersection && Math.abs(dDotN) > 1e-5 && absUmbraKm > 0.01 && vMoonEqKmPerSec) {
    const vSun = vSunEqKmPerSec ?? new THREE.Vector3(0, 0, 0);
    const dv = vMoonEqKmPerSec.clone().sub(vSun);
    const dDot = dv
      .clone()
      .addScaledVector(shadowDir, -shadowDir.dot(dv))
      .divideScalar(dSmKm);
    const vAxisAtSurface = vMoonEqKmPerSec
      .clone()
      .addScaledVector(dDot, distMoonToSurfaceKm);
    const lDot = -surfaceNormal.dot(vAxisAtSurface) / dDotN;
    const vHitInertial = vAxisAtSurface.addScaledVector(shadowDir, lDot);
    const vEarthRot = new THREE.Vector3(
      EARTH_ROTATION_RAD_PER_SEC * surfacePointKm.z,
      0.0,
      -EARTH_ROTATION_RAD_PER_SEC * surfacePointKm.x
    );
    const vGround = vHitInertial.sub(vEarthRot);
    const vGroundTan = vGround.addScaledVector(surfaceNormal, -vGround.dot(surfaceNormal));
    const vSpeedKmPerSec = vGroundTan.length();

    if (vSpeedKmPerSec > 1e-5) {
      const uVel = vGroundTan.divideScalar(vSpeedKmPerSec);
      const alpha = shadowDir.dot(uVel);
      const oneMinusAlphaSq = Math.max(1e-9, 1.0 - alpha * alpha);
      pathWidthKm = Math.round(
        (2.0 * absUmbraKm * Math.sqrt(oneMinusAlphaSq)) / Math.abs(dDotN)
      );
      centralDurationSec = Number(
        ((2.0 * absUmbraKm) / (Math.sqrt(oneMinusAlphaSq) * vSpeedKmPerSec)).toFixed(1)
      );
    }
  }
  if (pathWidthKm === 0 && hasAxisIntersection && absUmbraKm > 0.05 && sinAlt > 1e-3) {
    pathWidthKm = Math.round((2.0 * absUmbraKm) / sinAlt);
  }

  let eclipseState: 'NONE' | 'PARTIAL' | 'TOTAL' | 'ANNULAR' = 'NONE';
  let eclipseMagnitude = 0;
  let maxLocalObscuration = 0;

  if (hasPenumbraOnEarth) {
    const topocentricSunDistKm = Math.max(1000.0, surfacePointKm.clone().sub(sunGeoEqKm).length());
    const topocentricMoonDistKm = Math.max(1000.0, surfacePointKm.clone().sub(moonGeoEqKm).length());
    const sdsRad = Math.asin(Math.min(0.99, sunRadiusKm / topocentricSunDistKm));
    const sdmUmbraRad = Math.asin(Math.min(0.99, moonUmbraRadiusKm / topocentricMoonDistKm));

    if (hasAxisIntersection || perpSurfaceToAxisKm < absUmbraKm) {
      eclipseState = umbraRadiusKm > 0.0 ? 'TOTAL' : 'ANNULAR';
      eclipseMagnitude = sdmUmbraRad / sdsRad;
      maxLocalObscuration = umbraRadiusKm > 0.0 ? 1.0 : Math.pow(sdmUmbraRad / sdsRad, 2);
    } else {
      eclipseState = 'PARTIAL';
      const sinF2P = (sunRadiusKm - moonPenumbraRadiusKm) / dSmKm;
      const cosF2P = Math.sqrt(Math.max(1e-12, 1.0 - sinF2P * sinF2P));
      const umbPenKm =
        moonPenumbraRadiusKm / cosF2P - distMoonToSurfaceKm * (sinF2P / cosF2P);
      const partMag = THREE.MathUtils.clamp(
        (penumbraRadiusKm - perpSurfaceToAxisKm) / Math.max(1.0, penumbraRadiusKm - umbPenKm),
        0.0,
        0.9999
      );
      eclipseMagnitude = partMag;
      maxLocalObscuration = partMag;
    }
  }

  return {
    hasAxisIntersection,
    hasPenumbraOnEarth,
    axisPointWorld: surfacePointKm.clone().divideScalar(EARTH_RADIUS_KM),
    latDeg: Number(geodeticLatDeg.toFixed(2)),
    lonDeg: Number(lonDeg.toFixed(2)),
    umbraRadiusKm: Number(umbraRadiusKm.toFixed(1)),
    penumbraRadiusKm: Number(penumbraRadiusKm.toFixed(1)),
    umbraRadiusEr: umbraRadiusKm / EARTH_RADIUS_KM,
    penumbraRadiusEr: penumbraRadiusKm / EARTH_RADIUS_KM,
    pathWidthKm,
    centralDurationSec,
    sunAltitudeDeg: Number(sunAltitudeDeg.toFixed(1)),
    sunAzimuthDeg: Math.round(sunAzimuthDeg),
    gammaEr: Number(signedGammaEr.toFixed(4)),
    eclipseState,
    eclipseMagnitude: Number(eclipseMagnitude.toFixed(4)),
    maxLocalObscuration: Number(maxLocalObscuration.toFixed(4)),
  };
}

export interface EclipsePatchComparisonReport {
  yearDecimal: number;
  measuredDeltaTSec: number;
  cat2006DeltaTSec: number;
  rp1987DeltaTSec: number;
  cat2006DeltaTErrorSec: number;
  cat2006EastWestShiftKm: number;
  zeroDeltaTEastWestShiftKm: number;
  isFutureDate: boolean;
  huber1SigmaSec: number;
  huber1SigmaKm: number;
  huber2SigmaKm: number;
  de440VsBrownMoonDiffKm: number;

  // Porównanie 4 wariantów dla zaćmienia Słońca
  pureSolar: ShadowIntersectionData;
  catalog2006Solar: ShadowIntersectionData;
  modernFlashSolar: ShadowIntersectionData;
  solarWidthDiffCatalogVsPureKm: number;
  solarWidthDiffFlashVsPureKm: number;
  solarDurDiffCatalogVsPureSec: number;
  solarDurDiffFlashVsPureSec: number;

  // Porównanie 4 wariantów dla zaćmienia Księżyca
  pureLunar: LunarShadowIntersectionData;
  danjonCatalogLunar: LunarShadowIntersectionData;
  chauvenetLunar: LunarShadowIntersectionData;
  heraldMesosphereLunar: LunarShadowIntersectionData;
  lunarUmbraDiffHeraldVsPureKm: number;
  lunarTotalDurDiffHeraldVsPureSec: number;
  lunarTotalDurDiffHeraldVsDanjonSec: number;
}

/**
 * Oblicza na żywo pełny rachunek różnicowy między Czystą Geometrią 3 Brył (0 łat)
 * a wszystkimi pięcioma oficjalnymi łatami katalogowymi i atmosferycznymi dla bieżącej chwili.
 */
export function computeEclipsePatchComparison(dateUTC: Date): EclipsePatchComparisonReport {
  const yearDecimal = decimalYearUTC(dateUTC);
  const measuredDeltaTSec = computeObservedIersDeltaTSeconds(yearDecimal);
  const cat2006DeltaTSec = computeOfficialNasaCat5DeltaTSeconds(yearDecimal);
  const rp1987DeltaTSec = computeNasa1986ExtrapolatedDeltaTSeconds(yearDecimal);

  const pureSnap = computeEphemerisSnapshot(
    dateUTC,
    undefined,
    undefined,
    PURE_BARE_PHYSICS_CONFIG,
    false
  );
  const brownSnap = computeEphemerisSnapshot(
    dateUTC,
    undefined,
    undefined,
    { ...PURE_BARE_PHYSICS_CONFIG, ephemerisSource: 'BROWN_1954' },
    false
  );
  const de440VsBrownMoonDiffKm =
    pureSnap.activeEphemerisEngine === 'DE440'
      ? Number(pureSnap.moonGeoEqKm.distanceTo(brownSnap.moonGeoEqKm).toFixed(2))
      : 0;

  const catSnap = computeEphemerisSnapshot(
    dateUTC,
    undefined,
    undefined,
    NASA_CATALOG_2006_PHYSICS_CONFIG,
    false
  );
  const modernSnap = computeEphemerisSnapshot(
    dateUTC,
    undefined,
    undefined,
    MODERN_PATCHED_PHYSICS_CONFIG,
    false
  );
  const chauvenetLunar = computeLunarShadowGeometry(
    pureSnap.sunGeoEqKm,
    pureSnap.moonGeoEqKm,
    pureSnap.gmstRad,
    SUN_AUWERS_1891_RADIUS_KM,
    MOON_MEAN_RADIUS_KM,
    'SPHERE_45_DEG',
    'CHAUVENET_1_50'
  );

  const refLat = pureSnap.shadow.hasPenumbraOnEarth
    ? pureSnap.shadow.latDeg
    : pureSnap.lunarShadow.subLunarLatDeg;

  const cat2006DeltaTErrorSec = cat2006DeltaTSec - measuredDeltaTSec;
  const cat2006Shift = computeDeltaTLongitudinalShiftKm(cat2006DeltaTErrorSec, refLat);
  const zeroShift = computeDeltaTLongitudinalShiftKm(-measuredDeltaTSec, refLat);
  const huber1SigmaSec = evaluateHuberDeltaTUncertaintySeconds(yearDecimal);
  const huberShift = computeDeltaTLongitudinalShiftKm(huber1SigmaSec, refLat);

  const pureTotDurSec = pureSnap.lunarShadow.semiDurationTotalMin * 120.0;
  const danjonTotDurSec = catSnap.lunarShadow.semiDurationTotalMin * 120.0;
  const heraldTotDurSec = modernSnap.lunarShadow.semiDurationTotalMin * 120.0;

  return {
    yearDecimal,
    measuredDeltaTSec: Number(measuredDeltaTSec.toFixed(2)),
    cat2006DeltaTSec: Number(cat2006DeltaTSec.toFixed(2)),
    rp1987DeltaTSec: Number(rp1987DeltaTSec.toFixed(2)),
    cat2006DeltaTErrorSec: Number(cat2006DeltaTErrorSec.toFixed(2)),
    cat2006EastWestShiftKm: cat2006Shift.shiftEastWestKm,
    zeroDeltaTEastWestShiftKm: zeroShift.shiftEastWestKm,
    isFutureDate: yearDecimal > LAST_MEASURED_DELTA_T_YEAR,
    huber1SigmaSec: Number(huber1SigmaSec.toFixed(2)),
    huber1SigmaKm: Math.abs(huberShift.shiftEastWestKm),
    huber2SigmaKm: Number((Math.abs(huberShift.shiftEastWestKm) * 2.0).toFixed(2)),
    de440VsBrownMoonDiffKm,

    pureSolar: pureSnap.shadow,
    catalog2006Solar: catSnap.shadow,
    modernFlashSolar: modernSnap.shadow,
    solarWidthDiffCatalogVsPureKm: catSnap.shadow.pathWidthKm - pureSnap.shadow.pathWidthKm,
    solarWidthDiffFlashVsPureKm: modernSnap.shadow.pathWidthKm - pureSnap.shadow.pathWidthKm,
    solarDurDiffCatalogVsPureSec: Number(
      (catSnap.shadow.centralDurationSec - pureSnap.shadow.centralDurationSec).toFixed(1)
    ),
    solarDurDiffFlashVsPureSec: Number(
      (modernSnap.shadow.centralDurationSec - pureSnap.shadow.centralDurationSec).toFixed(1)
    ),

    pureLunar: pureSnap.lunarShadow,
    danjonCatalogLunar: catSnap.lunarShadow,
    chauvenetLunar,
    heraldMesosphereLunar: modernSnap.lunarShadow,
    lunarUmbraDiffHeraldVsPureKm: Number(
      (
        modernSnap.lunarShadow.earthUmbraRadiusAtMoonKm -
        pureSnap.lunarShadow.earthUmbraRadiusAtMoonKm
      ).toFixed(1)
    ),
    lunarTotalDurDiffHeraldVsPureSec: Math.round(heraldTotDurSec - pureTotDurSec),
    lunarTotalDurDiffHeraldVsDanjonSec: Math.round(heraldTotDurSec - danjonTotDurSec),
  };
}

export interface CentralPathSample {
  timeUTC: Date;
  latDeg: number;
  lonDeg: number;
  northLatDeg: number;
  northLonDeg: number;
  southLatDeg: number;
  southLonDeg: number;
  umbraRadiusKm: number;
  pathWidthKm: number;
}

export function traceEclipsePathOnGlobe(
  referenceDateUTC: Date,
  deltaTSeconds?: number,
  physicsConfig: EclipsePhysicsConfig = PURE_BARE_PHYSICS_CONFIG
): CentralPathSample[] {
  const A = EARTH_RADIUS_KM;
  const B = EARTH_POLAR_RADIUS_KM;

  const rawPoints: Array<{
    timeUTC: Date;
    latDeg: number;
    lonDeg: number;
    umbraRadiusKm: number;
    pathWidthKm: number;
    ecefKm: THREE.Vector3;
  }> = [];

  const startOffsetMin = -136;
  const endOffsetMin = 136;
  const stepMin = 3;

  for (let m = startOffsetMin; m <= endOffsetMin; m += stepMin) {
    const tDate = new Date(referenceDateUTC.getTime() + m * 60000);
    const snap = computeEphemerisSnapshot(
      tDate,
      deltaTSeconds,
      undefined,
      physicsConfig,
      false
    );
    if (snap.shadow.hasAxisIntersection) {
      const ecefKm = geodeticLatLonToEllipsoidEr(
        snap.shadow.latDeg,
        snap.shadow.lonDeg,
        0,
        1.0
      ).multiplyScalar(EARTH_RADIUS_KM);
      rawPoints.push({
        timeUTC: tDate,
        latDeg: snap.shadow.latDeg,
        lonDeg: snap.shadow.lonDeg,
        umbraRadiusKm: snap.shadow.umbraRadiusKm,
        pathWidthKm: snap.shadow.pathWidthKm,
        ecefKm,
      });
    }
  }

  const samples: CentralPathSample[] = [];
  for (let i = 0; i < rawPoints.length; i++) {
    const curr = rawPoints[i];
    const prev = rawPoints[Math.max(0, i - 1)];
    const next = rawPoints[Math.min(rawPoints.length - 1, i + 1)];

    let tangent = next.ecefKm.clone().sub(prev.ecefKm);
    if (tangent.lengthSq() < 1e-10) {
      tangent = new THREE.Vector3(0, 0, 1);
    } else {
      tangent.normalize();
    }

    const normalEcef = new THREE.Vector3(
      curr.ecefKm.x / (A * A),
      curr.ecefKm.y / (B * B),
      curr.ecefKm.z / (A * A)
    ).normalize();

    const sideNormal = new THREE.Vector3()
      .crossVectors(normalEcef, tangent)
      .normalize();

    const rLocKm = curr.ecefKm.length();
    const halfWidthRad = (curr.pathWidthKm * 0.5) / Math.max(1.0, rLocKm);
    const radialUnit = curr.ecefKm.clone().divideScalar(Math.max(1.0, rLocKm));
    const orthoSide = sideNormal
      .clone()
      .addScaledVector(radialUnit, -sideNormal.dot(radialUnit))
      .normalize();

    const projectSideToGeodetic = (sign: 1 | -1): { latDeg: number; lonDeg: number } => {
      const dirUnit = radialUnit
        .clone()
        .multiplyScalar(Math.cos(halfWidthRad))
        .addScaledVector(orthoSide, sign * Math.sin(halfWidthRad));
      const scale =
        1.0 /
        Math.sqrt(
          Math.max(
            1e-12,
            ((dirUnit.x * rLocKm) / A) ** 2 +
              ((dirUnit.y * rLocKm) / B) ** 2 +
              ((dirUnit.z * rLocKm) / A) ** 2
          )
        );
      const surfEcefKm = dirUnit.multiplyScalar(rLocKm * scale);
      const latDeg =
        (Math.atan2(
          surfEcefKm.y / (B * B),
          Math.hypot(surfEcefKm.x, surfEcefKm.z) / (A * A)
        ) *
          180.0) /
        Math.PI;
      const lonDeg = (Math.atan2(surfEcefKm.z, surfEcefKm.x) * 180.0) / Math.PI;
      return { latDeg, lonDeg };
    };

    const northCoord = projectSideToGeodetic(1);
    const southCoord = projectSideToGeodetic(-1);

    samples.push({
      timeUTC: curr.timeUTC,
      latDeg: curr.latDeg,
      lonDeg: curr.lonDeg,
      northLatDeg: northCoord.latDeg,
      northLonDeg: northCoord.lonDeg,
      southLatDeg: southCoord.latDeg,
      southLonDeg: southCoord.lonDeg,
      umbraRadiusKm: curr.umbraRadiusKm,
      pathWidthKm: curr.pathWidthKm,
    });
  }

  return samples;
}
