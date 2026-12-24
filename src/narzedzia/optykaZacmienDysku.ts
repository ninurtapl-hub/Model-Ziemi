import * as THREE from 'three';
import {
  CentralPathSample,
  EARTH_RADIUS_KM,
  EphemerisSnapshot,
  computeEphemerisSnapshot,
  computeExactSolarEclipsePeak,
  traceEclipsePathOnGlobe,
} from '../astronomia/efemerydy';
import {
  GLEASON_HOLE_FRAC,
  GLEASON_MAX_RADIUS_KM,
  projectGleasonDiskPolar,
} from './teksturaDyskuZiemi';
import { R_SPINDLE_THROAT, SPINDLE_POLARIS_APEX_Y } from './wysokosciLeja';
import { getSharedPlebanskiRayTracer } from './sledzeniePromieniToroidalnych';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/** Skala liniowa modelu: R_DISK = 8,50 jedn. odpowiada promieniowi 20 015 km (1 jedn. = 2 354,7059 km) */
export const DISK_SCENE_R_UNITS = 8.5;
export const DISK_UNITS_TO_KM = GLEASON_MAX_RADIUS_KM / DISK_SCENE_R_UNITS;
export const KM_TO_DISK_UNITS = 1 / DISK_UNITS_TO_KM;

/** Pozorna średnica kątowa tarczy Słońca i Księżyca (~0,533° = 32') */
export const TRUE_APPARENT_DISC_DEG = 0.533;
export const TRUE_APPARENT_HALF_TAN = Math.tan((TRUE_APPARENT_DISC_DEG * 0.5) * DEG2RAD);

/** Współczynnik promienia strefy wygaszenia magnetooptycznego Kellera-Tufaile'a: r_BH / z_m = (sqrt(17) - 3) / 2 */
export const FERROCELL_EXTINCTION_DEPTH_RATIO = (Math.sqrt(17) - 3) / 2;

export type WaveguideRegimeId = 'arktyczny' | 'torusowy' | 'antarktyczny';
export type SolarEclipseDiskKind = 'NONE' | 'PARTIAL' | 'TOTAL' | 'ANNULAR' | 'HYBRID';
export type LunarEclipseDiskKind = 'NONE' | 'PENUMBRAL' | 'PARTIAL' | 'TOTAL';

export interface TrueAngularScaleMetrics {
  sunCoreRadiusUnits: number;
  sunCoreDiameterKm: number;
  moonCoreRadiusUnits: number;
  moonCoreDiameterKm: number;
  eventHorizonDiameterUnits: number;
  eventHorizonDiameterKm: number;
}

export interface DiskEclipseOpticsState {
  snapshot: EphemerisSnapshot;
  solarKind: SolarEclipseDiskKind;
  lunarKind: LunarEclipseDiskKind;
  hasActiveSolarEclipse: boolean;
  hasCentralSolarAxis: boolean;
  hasActiveLunarEclipse: boolean;
  isTrackHybrid: boolean;
  regime: WaveguideRegimeId;
  regimeLabelPl: string;
  solarTypeLabelPl: string;
  lunarTypeLabelPl: string;
  centralTrackSamples: CentralPathSample[];
  hybridTransitionPoints: Array<{ latDeg: number; lonDeg: number }>;
  /** Głębokość ogniskowania leja wygaszenia z_m [km] odpowiadająca bieżącej plamie na dysku */
  focalDepthEffectiveKm: number;
  /** Udział odcinka od węzła Księżyca do dysku, na którym stożek zamyka się w powietrzu (dla zaćmienia obrączkowego < 1) */
  pinchFractionFromMoon: number;
  trueScale053: TrueAngularScaleMetrics;
}

interface CachedSolarTrackEntry {
  samples: CentralPathSample[];
  isTrackHybrid: boolean;
  hybridTransitions: Array<{ latDeg: number; lonDeg: number }>;
}

const solarTrackCache = new Map<string, CachedSolarTrackEntry>();

function normalizeDeltaLonDeg(dLon: number): number {
  return ((((dLon % 360) + 540) % 360) - 180);
}

/**
 * Klasyfikuje jeden z trzech reżimów falowodu magnetooptycznego nad wklęsłym dyskiem Ziemi.
 */
export function classifyWaveguideRegime(
  targetLatDeg: number,
  sourceSubLatDeg: number
): { id: WaveguideRegimeId; labelPl: string } {
  if (targetLatDeg <= -50 && sourceSubLatDeg < -3) {
    return {
      id: 'antarktyczny',
      labelPl: 'Falowód brzegowy rantu Antarktydy',
    };
  }
  if (targetLatDeg >= 60) {
    return {
      id: 'arktyczny',
      labelPl: 'Gardziel arktyczna przy Otwartym Oku',
    };
  }
  return {
    id: 'torusowy',
    labelPl: 'Łuk horocykliczny czaszy torusa',
  };
}

function getCachedSolarEclipseTrack(currentDate: Date, deltaTSeconds: number): CachedSolarTrackEntry {
  const peak = computeExactSolarEclipsePeak(currentDate.getTime());
  const pDate = peak.peakDateUTC;
  const cacheKey = `${pDate.getUTCFullYear()}-${String(pDate.getUTCMonth() + 1).padStart(2, '0')}-${String(
    pDate.getUTCDate()
  ).padStart(2, '0')}T${String(pDate.getUTCHours()).padStart(2, '0')}`;

  const existing = solarTrackCache.get(cacheKey);
  if (existing) {
    return existing;
  }

  if (solarTrackCache.size >= 10) {
    const oldest = solarTrackCache.keys().next().value;
    if (oldest !== undefined) {
      solarTrackCache.delete(oldest);
    }
  }

  const baseSamples = traceEclipsePathOnGlobe(pDate, deltaTSeconds);
  const samples = [...baseSamples];

  // Dogęszczenie obu krańców trasy co 30 sekund, aby uchwycić krótkie odcinki obrączkowe przy wschodzie i zachodzie (np. 20.04.2023)
  if (baseSamples.length >= 2) {
    const firstMs = baseSamples[0].timeUTC.getTime();
    const preSamples: CentralPathSample[] = [];
    for (let sec = -150; sec <= -30; sec += 30) {
      const tDate = new Date(firstMs + sec * 1000);
      const snap = computeEphemerisSnapshot(tDate, deltaTSeconds);
      if (snap.shadow.hasAxisIntersection) {
        preSamples.push({
          timeUTC: tDate,
          latDeg: snap.shadow.latDeg,
          lonDeg: snap.shadow.lonDeg,
          northLatDeg: snap.shadow.latDeg,
          northLonDeg: snap.shadow.lonDeg,
          southLatDeg: snap.shadow.latDeg,
          southLonDeg: snap.shadow.lonDeg,
          umbraRadiusKm: snap.shadow.umbraRadiusKm,
          pathWidthKm: snap.shadow.pathWidthKm,
        });
      }
    }
    const lastMs = baseSamples[baseSamples.length - 1].timeUTC.getTime();
    const postSamples: CentralPathSample[] = [];
    for (let sec = 30; sec <= 150; sec += 30) {
      const tDate = new Date(lastMs + sec * 1000);
      const snap = computeEphemerisSnapshot(tDate, deltaTSeconds);
      if (snap.shadow.hasAxisIntersection) {
        postSamples.push({
          timeUTC: tDate,
          latDeg: snap.shadow.latDeg,
          lonDeg: snap.shadow.lonDeg,
          northLatDeg: snap.shadow.latDeg,
          northLonDeg: snap.shadow.lonDeg,
          southLatDeg: snap.shadow.latDeg,
          southLonDeg: snap.shadow.lonDeg,
          umbraRadiusKm: snap.shadow.umbraRadiusKm,
          pathWidthKm: snap.shadow.pathWidthKm,
        });
      }
    }
    samples.unshift(...preSamples);
    samples.push(...postSamples);
  }

  let hasTotal = false;
  let hasAnnular = false;
  const hybridTransitions: Array<{ latDeg: number; lonDeg: number }> = [];

  for (let i = 0; i < samples.length; i++) {
    const u = samples[i].umbraRadiusKm;
    if (u >= 0) hasTotal = true;
    if (u < 0) hasAnnular = true;
    if (i > 0) {
      const prev = samples[i - 1];
      if ((prev.umbraRadiusKm >= 0 && u < 0) || (prev.umbraRadiusKm < 0 && u >= 0)) {
        const denom = Math.max(1e-5, Math.abs(prev.umbraRadiusKm) + Math.abs(u));
        const w = Math.abs(prev.umbraRadiusKm) / denom;
        const dLon = normalizeDeltaLonDeg(samples[i].lonDeg - prev.lonDeg);
        hybridTransitions.push({
          latDeg: prev.latDeg + (samples[i].latDeg - prev.latDeg) * w,
          lonDeg: normalizeDeltaLonDeg(prev.lonDeg + dLon * w),
        });
      }
    }
  }

  const entry: CachedSolarTrackEntry = {
    samples,
    isTrackHybrid: hasTotal && hasAnnular,
    hybridTransitions,
  };
  solarTrackCache.set(cacheKey, entry);
  return entry;
}

/**
 * Wyznacza rzeczywiste średnice ognisk 0,533° (32') w skali sceny przestrzennej (R_DISK = 8,50 = 20 015 km)
 * oraz na sferze horyzontu zdarzeń (R = 17,00 = 40 030 km).
 */
export function computeTrueAngularScaleMetrics(
  sunHeightUnits = 2.45,
  moonHeightUnits = 0.95,
  eventHorizonRadiusUnits = 17.0
): TrueAngularScaleMetrics {
  const safeSunH = Math.max(0.5, sunHeightUnits);
  const safeMoonH = Math.max(0.25, moonHeightUnits);

  const sunCoreRadiusUnits = safeSunH * TRUE_APPARENT_HALF_TAN;
  const moonCoreRadiusUnits = safeMoonH * TRUE_APPARENT_HALF_TAN;
  const eventHorizonDiameterUnits = 2 * eventHorizonRadiusUnits * TRUE_APPARENT_HALF_TAN;

  return {
    sunCoreRadiusUnits,
    sunCoreDiameterKm: Number((2 * sunCoreRadiusUnits * DISK_UNITS_TO_KM).toFixed(1)),
    moonCoreRadiusUnits,
    moonCoreDiameterKm: Number((2 * moonCoreRadiusUnits * DISK_UNITS_TO_KM).toFixed(1)),
    eventHorizonDiameterUnits,
    eventHorizonDiameterKm: Number((eventHorizonDiameterUnits * DISK_UNITS_TO_KM).toFixed(1)),
  };
}

/**
 * Główny ewaluator stanu drogi światła oraz zaćmień Słońca i Księżyca nad wklęsłym dyskiem przestrzennym.
 */
export function evaluateDiskEclipseOpticsState(
  currentDate: Date,
  sunHeightUnits = 2.45,
  moonHeightUnits = 0.95
): DiskEclipseOpticsState {
  const snapshot = computeEphemerisSnapshot(currentDate, undefined, undefined, undefined, false);
  const { shadow, lunarShadow } = snapshot;

  const hasActiveSolarEclipse = shadow.hasPenumbraOnEarth && shadow.eclipseState !== 'NONE';
  const hasCentralSolarAxis = hasActiveSolarEclipse && shadow.hasAxisIntersection;
  const hasActiveLunarEclipse = lunarShadow.eclipseState !== 'NONE';

  let centralTrackSamples: CentralPathSample[] = [];
  let isTrackHybrid = false;
  let hybridTransitionPoints: Array<{ latDeg: number; lonDeg: number }> = [];

  if (hasActiveSolarEclipse) {
    const trackInfo = getCachedSolarEclipseTrack(currentDate, snapshot.deltaTSeconds);
    centralTrackSamples = trackInfo.samples;
    isTrackHybrid = trackInfo.isTrackHybrid;
    hybridTransitionPoints = trackInfo.hybridTransitions;
  }

  let solarKind: SolarEclipseDiskKind = 'NONE';
  if (hasActiveSolarEclipse) {
    if (shadow.eclipseState === 'PARTIAL' && !hasCentralSolarAxis) {
      solarKind = 'PARTIAL';
    } else if (
      isTrackHybrid &&
      hasCentralSolarAxis &&
      Math.abs(shadow.umbraRadiusKm) <= 18.0
    ) {
      solarKind = 'HYBRID';
    } else if (shadow.eclipseState === 'TOTAL') {
      solarKind = isTrackHybrid ? 'HYBRID' : 'TOTAL';
    } else if (shadow.eclipseState === 'ANNULAR') {
      solarKind = 'ANNULAR';
    } else {
      solarKind = 'PARTIAL';
    }
  }

  const solarTypeLabelPl =
    solarKind === 'TOTAL'
      ? 'Zaćmienie całkowite Słońca'
      : solarKind === 'HYBRID'
        ? shadow.umbraRadiusKm >= 0
          ? 'Zaćmienie hybrydowe (odcinek całkowity)'
          : 'Zaćmienie hybrydowe (odcinek obrączkowy)'
        : solarKind === 'ANNULAR'
          ? 'Zaćmienie obrączkowe Słońca'
          : solarKind === 'PARTIAL'
            ? 'Zaćmienie częściowe Słońca'
            : 'Brak zaćmienia Słońca';

  const lunarKind: LunarEclipseDiskKind = lunarShadow.eclipseState;
  const lunarTypeLabelPl =
    lunarKind === 'TOTAL'
      ? 'Zaćmienie całkowite (Krwawy Księżyc)'
      : lunarKind === 'PARTIAL'
        ? 'Zaćmienie częściowe Księżyca'
        : lunarKind === 'PENUMBRAL'
          ? 'Zaćmienie półcieniowe Księżyca'
          : 'Brak zaćmienia Księżyca';

  const sunGeoLat = Math.asin(
    THREE.MathUtils.clamp(
      snapshot.sunGeoEqKm.y / Math.max(1, snapshot.sunGeoEqKm.length()),
      -1,
      1
    )
  ) * RAD2DEG;

  const activeTargetLat = hasActiveSolarEclipse
    ? shadow.latDeg
    : hasActiveLunarEclipse
      ? lunarShadow.subLunarLatDeg
      : sunGeoLat;

  const regimeInfo = classifyWaveguideRegime(activeTargetLat, sunGeoLat);
  const absUmbraKm = Math.abs(shadow.umbraRadiusKm);
  const focalDepthEffectiveKm = Number(
    (absUmbraKm / FERROCELL_EXTINCTION_DEPTH_RATIO).toFixed(1)
  );

  // Dla zaćmienia obrączkowego (umbraRadiusKm < 0) przewężenie leja zamyka się nad dyskiem
  const pinchFractionFromMoon =
    shadow.umbraRadiusKm >= 0
      ? 1.0
      : THREE.MathUtils.clamp(
          1.0 - Math.abs(shadow.umbraRadiusKm) / Math.max(120, Math.abs(shadow.umbraRadiusKm) + 280),
          0.56,
          0.94
        );

  return {
    snapshot,
    solarKind,
    lunarKind,
    hasActiveSolarEclipse,
    hasCentralSolarAxis,
    hasActiveLunarEclipse,
    isTrackHybrid,
    regime: regimeInfo.id,
    regimeLabelPl: regimeInfo.labelPl,
    solarTypeLabelPl,
    lunarTypeLabelPl,
    centralTrackSamples,
    hybridTransitionPoints,
    focalDepthEffectiveKm,
    pinchFractionFromMoon,
    trueScale053: computeTrueAngularScaleMetrics(sunHeightUnits, moonHeightUnits),
  };
}

/**
 * Wyznacza w układzie świata sceny (Dysk Przestrzenny lub Torus) jednostkowy wektor styczny prowadzący
 * od punktu na dysku (targetLatDeg, targetLonDeg) WSTECZ w stronę nadchodzącego promienia
 * o topocentrycznej wysokości `altDeg` i azymucie kompasowym `azDeg` (0° = Pn., 90° = Wsch., 180° = Pd.).
 */
export function computeDiskTopocentricArrivalWorld(params: {
  targetLatDeg: number;
  targetLonDeg: number;
  altDeg: number;
  azDeg: number;
  diskRotY: number;
}): THREE.Vector3 {
  const { targetLonDeg, altDeg, azDeg, diskRotY } = params;
  const rot = targetLonDeg * DEG2RAD + diskRotY;

  // Wektory styczne na tarczy po obrocie dysku wokół osi +Y o kąt diskRotY:
  // Wschód (+długość): (cos(rot), 0, -sin(rot)), Północ (ku Otwartemu Oku): (-sin(rot), 0, -cos(rot))
  const eEast = new THREE.Vector3(Math.cos(rot), 0, -Math.sin(rot));
  const eNorth = new THREE.Vector3(-Math.sin(rot), 0, -Math.cos(rot));

  const azRad = azDeg * DEG2RAD;
  const clampedAltRad = THREE.MathUtils.clamp(altDeg, 0.35, 89.8) * DEG2RAD;

  const horizFromSource = eNorth
    .multiplyScalar(Math.cos(azRad))
    .addScaledVector(eEast, Math.sin(azRad))
    .normalize();

  return new THREE.Vector3(
    horizFromSource.x * Math.cos(clampedAltRad),
    Math.sin(clampedAltRad),
    horizFromSource.z * Math.cos(clampedAltRad)
  ).normalize();
}

/**
 * Buduje gładki łuk przestrzenny w jednym z 3 reżimów falowodowych (Gardziel Arktyczna / Czasza Torusa / Falowód Rantu Antarktydy),
 * gwarantując brak sztucznych cięciw przez zaciemnioną Arktykę w grudniu oraz zgodność kąta wejścia w cel.
 */
export function buildThreeRegimeWaveguideCurve3D(params: {
  sourceWorld: THREE.Vector3;
  sourceSubLatDeg: number;
  sourceSubLonDeg: number;
  targetWorld: THREE.Vector3;
  targetLatDeg: number;
  targetLonDeg: number;
  arrivalFromSourceWorld: THREE.Vector3;
  diskCenterWorld: THREE.Vector3;
  diskRotY: number;
  rDisk: number;
  getLocalSurfaceY: (r: number) => number;
  observerAxisWorld?: { x: number; y: number; z: number };
}): { curve: THREE.Curve<THREE.Vector3>; regime: WaveguideRegimeId } {
  const {
    sourceWorld,
    sourceSubLatDeg,
    targetWorld,
    targetLatDeg,
    arrivalFromSourceWorld,
    diskCenterWorld,
    diskRotY,
    rDisk,
    getLocalSurfaceY,
    observerAxisWorld,
  } = params;

  const regime = classifyWaveguideRegime(targetLatDeg, sourceSubLatDeg).id;
  const tracer = getSharedPlebanskiRayTracer(rDisk);
  const curve = tracer.traceSourceToObserverGeodesic({
    sourceWorld,
    targetWorld,
    arrivalFromSourceWorld,
    diskCenterWorld,
    diskRotYRad: diskRotY,
    getLocalSurfaceY,
    observerAxisWorld,
    samples: 44,
  });

  return { curve, regime };
}

/**
 * Buduje jednolity, gładki (ciągłość styczna C1 bez żadnego załamania w punkcie Księżyca)
 * zakrzywiony falowód zaćmienia Słońca w polu wrzecionowo-toroidalnym:
 * - odcinek górny (`upperCurve`): Słońce -> Księżyc,
 * - odcinek dolny (`lowerCurve`): Księżyc -> plama cienia na dysku Ziemi (wchodzący pod dokładnym
 *   lokalnym kątem wysokości i azymutu Słońca `arrivalFromSourceWorld`).
 */
export function buildContinuousEclipseWaveguideCurves3D(params: {
  sunWorld: THREE.Vector3;
  moonWorld: THREE.Vector3;
  targetWorld: THREE.Vector3;
  arrivalFromSourceWorld: THREE.Vector3;
  diskCenterWorld: THREE.Vector3;
}): {
  upperCurve: THREE.CubicBezierCurve3;
  lowerCurve: THREE.Curve<THREE.Vector3>;
  moonTangent: THREE.Vector3;
} {
  const { sunWorld, moonWorld, targetWorld, arrivalFromSourceWorld, diskCenterWorld } = params;

  const dUpper = Math.max(0.18, sunWorld.distanceTo(moonWorld));
  const dLower = Math.max(0.24, moonWorld.distanceTo(targetWorld));

  const mRelX = moonWorld.x - diskCenterWorld.x;
  const mRelZ = moonWorld.z - diskCenterWorld.z;
  const rMoon = Math.hypot(mRelX, mRelZ);
  const thetaMoon = Math.atan2(-mRelZ, mRelX);

  const tRelX = targetWorld.x - diskCenterWorld.x;
  const tRelZ = targetWorld.z - diskCenterWorld.z;
  const rTarget = Math.hypot(tRelX, tRelZ);
  const thetaTarget = Math.atan2(-tRelZ, tRelX);

  let dTheta = thetaTarget - thetaMoon;
  while (dTheta > Math.PI) dTheta -= Math.PI * 2;
  while (dTheta < -Math.PI) dTheta += Math.PI * 2;

  const swirlUnit =
    rMoon > 1e-4
      ? new THREE.Vector3(mRelZ / rMoon, 0, -mRelX / rMoon)
      : new THREE.Vector3(0, 0, -1);

  const hMoonAboveTarget = Math.max(0.12, moonWorld.y - targetWorld.y);
  const hSunAboveMoon = Math.max(0.12, sunWorld.y - moonWorld.y);

  // Dla dalekich zimowych zaćmień przy rancie Antarktydy (duży łuk azymutalny po zewnętrznej Drodze Ea)
  // prowadzimy falowód po obwodowej ścianie torusa zamiast przecinać na skróty zaciemnioną Arktykę
  const isWideRimArc = rTarget > 6.2 && Math.abs(dTheta) > 0.72;

  if (isWideRimArc) {
    const ptOnPolarArc = (frac: number, yFrac: number): THREE.Vector3 => {
      const rVal = THREE.MathUtils.lerp(rMoon, rTarget, Math.pow(frac, 0.85));
      const ang = thetaMoon + dTheta * frac;
      return new THREE.Vector3(
        diskCenterWorld.x + rVal * Math.cos(ang),
        targetWorld.y + hMoonAboveTarget * yFrac,
        diskCenterWorld.z - rVal * Math.sin(ang)
      );
    };

    const rimGuide1 = ptOnPolarArc(0.32, 0.7);
    const rimGuide2 = ptOnPolarArc(0.68, 0.36);
    const rimApproach = targetWorld
      .clone()
      .addScaledVector(arrivalFromSourceWorld, THREE.MathUtils.clamp(dLower * 0.14, 0.25, 1.1));
    rimApproach.y = THREE.MathUtils.clamp(
      rimApproach.y,
      targetWorld.y + 0.02,
      targetWorld.y + hMoonAboveTarget * 0.22
    );

    const lowerSpline = new THREE.CatmullRomCurve3(
      [moonWorld.clone(), rimGuide1, rimGuide2, rimApproach, targetWorld.clone()],
      false,
      'centripetal',
      0.5
    );
    const moonTangent = lowerSpline.getTangent(0).normalize();

    const maxHandleByHeight =
      moonTangent.y < -1e-4 ? (hSunAboveMoon * 0.72) / Math.abs(moonTangent.y) : dUpper * 0.42;
    const upperHandle = Math.max(0.05, Math.min(dUpper * 0.42, maxHandleByHeight));
    const upperCtrl2 = moonWorld.clone().addScaledVector(moonTangent, -upperHandle);
    const upperCtrl1 = sunWorld
      .clone()
      .lerp(upperCtrl2, 0.48)
      .addScaledVector(swirlUnit, Math.min(0.14, dUpper * 0.08));
    upperCtrl1.y = THREE.MathUtils.clamp(
      upperCtrl1.y,
      upperCtrl2.y + hSunAboveMoon * 0.12,
      sunWorld.y - hSunAboveMoon * 0.08
    );

    return {
      upperCurve: new THREE.CubicBezierCurve3(
        sunWorld.clone(),
        upperCtrl1,
        upperCtrl2,
        moonWorld.clone()
      ),
      lowerCurve: lowerSpline,
      moonTangent,
    };
  }

  // Standardowy monotoniczny łuk C1 w komorze torusa (brak odbicia od ziemi i brak załamania w Księżycu)
  const maxApproachY = targetWorld.y + hMoonAboveTarget * 0.42;
  const rawApproachLen = THREE.MathUtils.clamp(dLower * 0.32, 0.26, 2.1);
  const safeApproachLen =
    arrivalFromSourceWorld.y > 0.05
      ? Math.min(rawApproachLen, (maxApproachY - targetWorld.y) / arrivalFromSourceWorld.y)
      : rawApproachLen;

  const lowerCtrl2 = targetWorld
    .clone()
    .addScaledVector(arrivalFromSourceWorld, Math.max(0.18, safeApproachLen));
  lowerCtrl2.y = THREE.MathUtils.clamp(
    lowerCtrl2.y,
    targetWorld.y + 0.015,
    maxApproachY
  );

  const uIn = moonWorld.clone().sub(sunWorld).normalize();
  const uOut = lowerCtrl2.clone().sub(moonWorld).normalize();

  // Dwusieczna jednostkowa uIn i uOut gwarantuje gładkie przejście bez dominacji krótkiego pionowego odcinka
  const moonTangent = uIn.clone().add(uOut);
  if (moonTangent.lengthSq() > 1e-8) {
    moonTangent.normalize();
  } else {
    moonTangent.copy(uOut);
  }

  const upperHandle = Math.min(
    dUpper * 0.36,
    (hSunAboveMoon * 0.46) / Math.max(0.2, Math.abs(moonTangent.y))
  );
  const upperCtrl2 = moonWorld.clone().addScaledVector(moonTangent, -upperHandle);
  upperCtrl2.y = THREE.MathUtils.clamp(
    upperCtrl2.y,
    moonWorld.y + hSunAboveMoon * 0.2,
    sunWorld.y - hSunAboveMoon * 0.15
  );
  const upperCtrl1 = sunWorld
    .clone()
    .lerp(upperCtrl2, 0.48)
    .addScaledVector(swirlUnit, Math.min(0.15, dUpper * 0.09));
  upperCtrl1.y = THREE.MathUtils.clamp(
    upperCtrl1.y,
    upperCtrl2.y + hSunAboveMoon * 0.12,
    sunWorld.y - hSunAboveMoon * 0.08
  );

  const lowerHandle = Math.min(
    dLower * 0.32,
    dUpper * 1.45,
    (moonWorld.y - lowerCtrl2.y) * 0.62 / Math.max(0.2, Math.abs(moonTangent.y))
  );
  const lowerCtrl1 = moonWorld.clone().addScaledVector(moonTangent, Math.max(0.12, lowerHandle));
  lowerCtrl1.y = THREE.MathUtils.clamp(
    lowerCtrl1.y,
    lowerCtrl2.y + hMoonAboveTarget * 0.14,
    moonWorld.y - hMoonAboveTarget * 0.12
  );

  return {
    upperCurve: new THREE.CubicBezierCurve3(
      sunWorld.clone(),
      upperCtrl1,
      upperCtrl2,
      moonWorld.clone()
    ),
    lowerCurve: new THREE.CubicBezierCurve3(
      moonWorld.clone(),
      lowerCtrl1,
      lowerCtrl2,
      targetWorld.clone()
    ),
    moonTangent,
  };
}

/**
 * Buduje siatkę przestrzenną zakrzywionego leja / stożka o zmiennym promieniu `evalRadiusAtT(t)` wzdłuż krzywej przestrzennej
 * z transportem równoległym układu odniesienia (bez skręcania przekroju przy pionowych odcinkach).
 */
export function buildTaperedCurveTubeGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radialSegments: number,
  evalRadiusAtT: (t: number) => number,
  tStart = 0,
  tEnd = 1
): THREE.BufferGeometry {
  const ringCount = tubularSegments + 1;
  const vertPerRing = radialSegments + 1;
  const positions = new Float32Array(ringCount * vertPerRing * 3);
  const normals = new Float32Array(ringCount * vertPerRing * 3);
  const uvs = new Float32Array(ringCount * vertPerRing * 2);

  const centers: THREE.Vector3[] = [];
  const tangents: THREE.Vector3[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    const t = THREE.MathUtils.clamp(tStart + (tEnd - tStart) * u, 0, 1);
    centers.push(curve.getPoint(t));
    tangents.push(curve.getTangent(t).normalize());
  }

  // Inicjalizacja wektora normalnego pierwszego przekroju
  const firstTan = tangents[0];
  const refUp = Math.abs(firstTan.y) < 0.92 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  let normalVec = new THREE.Vector3().crossVectors(refUp, firstTan).normalize();
  let binormalVec = new THREE.Vector3().crossVectors(firstTan, normalVec).normalize();

  const rotAxis = new THREE.Vector3();
  let vPtr = 0;
  let uvPtr = 0;

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    const t = THREE.MathUtils.clamp(tStart + (tEnd - tStart) * u, 0, 1);
    if (i > 0) {
      const prevTan = tangents[i - 1];
      const curTan = tangents[i];
      rotAxis.crossVectors(prevTan, curTan);
      const sinA = rotAxis.length();
      if (sinA > 1e-6) {
        rotAxis.divideScalar(sinA);
        const angle = Math.atan2(sinA, THREE.MathUtils.clamp(prevTan.dot(curTan), -1, 1));
        normalVec.applyAxisAngle(rotAxis, angle);
      }
      normalVec.addScaledVector(curTan, -normalVec.dot(curTan)).normalize();
      binormalVec = new THREE.Vector3().crossVectors(curTan, normalVec).normalize();
    }

    const c = centers[i];
    const rad = Math.max(0.0015, evalRadiusAtT(t));

    for (let j = 0; j <= radialSegments; j++) {
      const phi = (j / radialSegments) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      const nx = normalVec.x * cosP + binormalVec.x * sinP;
      const ny = normalVec.y * cosP + binormalVec.y * sinP;
      const nz = normalVec.z * cosP + binormalVec.z * sinP;

      positions[vPtr] = c.x + rad * nx;
      positions[vPtr + 1] = c.y + rad * ny;
      positions[vPtr + 2] = c.z + rad * nz;

      normals[vPtr] = nx;
      normals[vPtr + 1] = ny;
      normals[vPtr + 2] = nz;
      vPtr += 3;

      uvs[uvPtr] = j / radialSegments;
      uvs[uvPtr + 1] = u;
      uvPtr += 2;
    }
  }

  const indices: number[] = [];
  for (let i = 0; i < tubularSegments; i++) {
    const rowA = i * vertPerRing;
    const rowB = (i + 1) * vertPerRing;
    for (let j = 0; j < radialSegments; j++) {
      const a = rowA + j;
      const b = rowB + j;
      const c = rowB + j + 1;
      const d = rowA + j + 1;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Wyznacza zamknięty obrys koła / owalu plamy zaćmienia (cień całkowity, obrączka kaustyczna lub półcień)
 * bezpośrednio w lokalnych współrzędnych wklęsłego dysku Ziemi z automatycznym odwzorowaniem lokalnego metra m(theta).
 */
export function buildGeodesicFootprintOnDiskLocal(params: {
  centerLatDeg: number;
  centerLonDeg: number;
  radiusKm: number;
  rDisk: number;
  getSurfaceY: (r: number) => number;
  yLift?: number;
  segments?: number;
  elongationRatio?: number;
  elongationAzimuthDeg?: number;
}): THREE.Vector3[] {
  const {
    centerLatDeg,
    centerLonDeg,
    radiusKm,
    rDisk,
    getSurfaceY,
    yLift = 0.004,
    segments = 64,
    elongationRatio = 1.0,
    elongationAzimuthDeg = 0,
  } = params;

  const clampedRadiusKm = THREE.MathUtils.clamp(Math.abs(radiusKm), 8, 6200);
  const baseDeltaRad = clampedRadiusKm / EARTH_RADIUS_KM;
  const lat0 = THREE.MathUtils.clamp(centerLatDeg, -89.8, 89.8) * DEG2RAD;
  const lon0 = centerLonDeg * DEG2RAD;
  const sinLat0 = Math.sin(lat0);
  const cosLat0 = Math.cos(lat0);
  const elongAzRad = elongationAzimuthDeg * DEG2RAD;
  const clampedElong = THREE.MathUtils.clamp(elongationRatio, 1.0, 2.8);

  const minR = GLEASON_HOLE_FRAC * rDisk * 1.04;
  const maxR = rDisk * 0.998;

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < segments; i++) {
    const bearing = (i / segments) * Math.PI * 2;
    const cosDiff = Math.cos(bearing - elongAzRad);
    const sinDiff = Math.sin(bearing - elongAzRad);
    const scaleFactor =
      clampedElong /
      Math.sqrt(Math.max(1e-6, cosDiff * cosDiff + clampedElong * clampedElong * sinDiff * sinDiff));
    const delta = Math.min(Math.PI * 0.46, baseDeltaRad * scaleFactor);

    const sinD = Math.sin(delta);
    const cosD = Math.cos(delta);
    const sinLat = THREE.MathUtils.clamp(
      sinLat0 * cosD + cosLat0 * sinD * Math.cos(bearing),
      -0.99995,
      0.99995
    );
    const latDeg = Math.asin(sinLat) * RAD2DEG;
    const lonRad =
      lon0 + Math.atan2(Math.sin(bearing) * sinD * cosLat0, cosD - sinLat0 * sinLat);
    const lonDeg = lonRad * RAD2DEG;

    const proj = projectGleasonDiskPolar(latDeg, lonDeg, rDisk);
    const rClamped = THREE.MathUtils.clamp(proj.r, minR, maxR);
    pts.push(
      new THREE.Vector3(
        rClamped * Math.sin(proj.angleRad),
        getSurfaceY(rClamped) + yLift,
        rClamped * Math.cos(proj.angleRad)
      )
    );
  }
  return pts;
}

/**
 * Buduje wypełnioną geometrię plamy wygaszenia (wachlarz trójkątów dopasowany do wklęsłej misy dysku)
 * na podstawie środka (centerLatDeg, centerLonDeg) oraz obwodu z `buildGeodesicFootprintOnDiskLocal`.
 */
export function buildFilledFootprintGeometryOnDiskLocal(params: {
  centerLatDeg: number;
  centerLonDeg: number;
  rimPoints: THREE.Vector3[];
  rDisk: number;
  getSurfaceY: (r: number) => number;
  yLift?: number;
}): THREE.BufferGeometry {
  const { centerLatDeg, centerLonDeg, rimPoints, rDisk, getSurfaceY, yLift = 0.004 } = params;
  const n = rimPoints.length;
  const projCenter = projectGleasonDiskPolar(centerLatDeg, centerLonDeg, rDisk);
  const minR = GLEASON_HOLE_FRAC * rDisk * 1.04;
  const rC = THREE.MathUtils.clamp(projCenter.r, minR, rDisk * 0.998);
  const centerPt = new THREE.Vector3(
    rC * Math.sin(projCenter.angleRad),
    getSurfaceY(rC) + yLift,
    rC * Math.cos(projCenter.angleRad)
  );

  const positions = new Float32Array((n + 1) * 3);
  positions[0] = centerPt.x;
  positions[1] = centerPt.y;
  positions[2] = centerPt.z;

  for (let i = 0; i < n; i++) {
    const p = rimPoints[i];
    positions[(i + 1) * 3] = p.x;
    positions[(i + 1) * 3 + 1] = p.y;
    positions[(i + 1) * 3 + 2] = p.z;
  }

  const indices: number[] = [];
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    indices.push(0, i + 1, next + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Wyznacza punkt przebicia zewnętrznej Sfery Armilarnej / Horyzontu Zdarzeń (R = 17,00 wokół 0,0,0)
 * przez prostą styczną linię wzroku obserwatora biegnącą wstecz wzdłuż nadchodzącego promienia.
 */
export function intersectSightlineWithEventHorizonSphere(
  originWorld: THREE.Vector3,
  dirUnitWorld: THREE.Vector3,
  sphereRadius = 17.0
): { hitPoint: THREE.Vector3; distance: number } {
  const b = originWorld.dot(dirUnitWorld);
  const c = originWorld.lengthSq() - sphereRadius * sphereRadius;
  const disc = Math.max(0, b * b - c);
  const t = Math.max(0.05, -b + Math.sqrt(disc));
  return {
    hitPoint: originWorld.clone().addScaledVector(dirUnitWorld, t),
    distance: t,
  };
}

export interface DualPoleWaveguideBuildParams {
  latDeg: number;
  lonDeg: number;
  diskCenterWorld: THREE.Vector3;
  diskRotY: number;
  rDisk?: number;
  polarisApexY?: number;
  throatY?: number;
  throatRadius?: number;
  getLocalSurfaceY?: (r: number) => number;
}

export interface DualPoleWaveguideResult {
  chiRad: number;
  chiDeg: number;
  observerRadiusUnits: number;
  observerWorld: THREE.Vector3;
  polarisFocusWorld: THREE.Vector3;
  polarisAustralisFocusWorld: THREE.Vector3;
  northArrivalTangent: THREE.Vector3;
  southArrivalTangent: THREE.Vector3;
  northCurve: THREE.CurvePath<THREE.Vector3>;
  southCurve: THREE.CurvePath<THREE.Vector3>;
  southernRimConvergenceCurves: Array<THREE.CurvePath<THREE.Vector3>>;
  northChiralitySpiralPts: THREE.Vector3[];
  northChiralityArrowTip: THREE.Vector3;
  northChiralityArrowDir: THREE.Vector3;
  southChiralitySpiralPts: THREE.Vector3[];
  southChiralityArrowTip: THREE.Vector3;
  southChiralityArrowDir: THREE.Vector3;
  isNorthAboveHorizon: boolean;
  isSouthAboveHorizon: boolean;
  northChiralityLabelPl: string;
  southChiralityLabelPl: string;
}

/**
 * Buduje parę krzywoliniowych falowodów wzroku ("Brak prostych linii") od aktywnego obserwatora na dysku Ziemi:
 * 1) falowód północny skręcający przeciwnie do ruchu wskazówek zegara ku górnemu ognisku Gwiazdy Polarnej (+15,79),
 * 2) falowód południowy owijający zewnętrzną powłokę rantu Antarktydy (promień > 8,50, bez przebijania płyty dysku)
 *    i skręcający zgodnie z ruchem wskazówek zegara ku dolnemu ognisku Polaris Australis (-15,79).
 */
export function buildDualPoleCurvilinearWaveguides3D(
  params: DualPoleWaveguideBuildParams
): DualPoleWaveguideResult {
  const {
    latDeg,
    lonDeg,
    diskCenterWorld,
    diskRotY,
    rDisk = DISK_SCENE_R_UNITS,
    polarisApexY = SPINDLE_POLARIS_APEX_Y,
    throatRadius = R_SPINDLE_THROAT,
    getLocalSurfaceY,
  } = params;

  const clampedLat = THREE.MathUtils.clamp(latDeg, -90, 90);
  const rRaw = ((90 - clampedLat) / 180) * rDisk;
  const chiRad = Math.PI * (rRaw / rDisk);
  const chiDeg = chiRad * RAD2DEG;

  const holeMinR = GLEASON_HOLE_FRAC * rDisk * 1.05;
  const rObs = THREE.MathUtils.clamp(rRaw, holeMinR, rDisk * 0.999);

  // Nieosobliwa baza wektorów stycznych na obróconym dysku (poprawna analitycznie również dla ±90°)
  const rot = lonDeg * DEG2RAD + diskRotY;
  const eSouth = new THREE.Vector3(Math.sin(rot), 0, Math.cos(rot));
  const eNorth = new THREE.Vector3(-Math.sin(rot), 0, -Math.cos(rot));
  const eUp = new THREE.Vector3(0, 1, 0);

  const surfaceAtObs = getLocalSurfaceY ? getLocalSurfaceY(rObs) : 0;
  const obsY = diskCenterWorld.y + surfaceAtObs + 0.018;
  const observerWorld = new THREE.Vector3(
    diskCenterWorld.x + eSouth.x * rObs,
    obsY,
    diskCenterWorld.z + eSouth.z * rObs
  );

  const polarisFocusWorld = new THREE.Vector3(
    diskCenterWorld.x,
    diskCenterWorld.y + polarisApexY,
    diskCenterWorld.z
  );
  const polarisAustralisFocusWorld = new THREE.Vector3(
    diskCenterWorld.x,
    diskCenterWorld.y - polarisApexY,
    diskCenterWorld.z
  );

  const isNorthAboveHorizon = clampedLat >= -0.05;
  const isSouthAboveHorizon = clampedLat <= 0.05;

  const radialRotWorld = (rVal: number, rotVal: number, yRel: number): THREE.Vector3 =>
    new THREE.Vector3(
      diskCenterWorld.x + rVal * Math.sin(rotVal),
      diskCenterWorld.y + yRel,
      diskCenterWorld.z + rVal * Math.cos(rotVal)
    );

  void throatRadius;
  const tracer = getSharedPlebanskiRayTracer(rDisk);
  const applyDiskConcavityLift = (pts: THREE.Vector3[], startAnchor: THREE.Vector3): THREE.Vector3[] => {
    if (pts.length === 0) return [startAnchor.clone()];
    pts[0].copy(startAnchor);
    if (getLocalSurfaceY) {
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i];
        const yRel = p.y - diskCenterWorld.y;
        if (yRel > 0 && yRel < 3.5) {
          const rHoriz = Math.hypot(p.x - diskCenterWorld.x, p.z - diskCenterWorld.z);
          if (rHoriz <= rDisk) {
            p.y += getLocalSurfaceY(rHoriz) * Math.exp(-yRel * 1.15);
          }
        }
      }
    }
    return pts;
  };

  // 1. Falowód Północny -> Gwiazda Polarna (+15,79): ścisła geodezyjna RK4 Plebańskiego–Tamma ze skrętem ↺
  const northHorizWeight = chiRad <= Math.PI * 0.5 ? Math.sin(chiRad) : 1.0;
  const northVertWeight =
    chiRad <= Math.PI * 0.5 ? Math.max(0.05, Math.cos(chiRad)) : 0.07;
  const northArrivalTangent = new THREE.Vector3()
    .addScaledVector(eNorth, northHorizWeight)
    .addScaledVector(eUp, northVertWeight)
    .normalize();

  const northCurve = new THREE.CurvePath<THREE.Vector3>();
  if (clampedLat >= 0.2) {
    const rk4NorthPts = applyDiskConcavityLift(
      tracer.traceSkyRay(clampedLat, lonDeg, clampedLat, 0.0, {
        diskRotYRad: diskRotY,
        diskCenterWorld,
        snapToAxisFocusY: polarisApexY,
      }),
      observerWorld
    );
    northCurve.add(new THREE.CatmullRomCurve3(rk4NorthPts, false, 'centripetal', 0.5));
  } else {
    // Graniczny ślizgowy falowód horyzontalny dla obserwatora z półkuli południowej (przerywany)
    const eqNorthPts = tracer.traceSkyRay(0.25, lonDeg, 0.25, 0.0, {
      diskRotYRad: diskRotY,
      diskCenterWorld,
      snapToAxisFocusY: polarisApexY,
    });
    const skimPts: THREE.Vector3[] = [observerWorld.clone()];
    if (clampedLat < -0.5) {
      const midR = 0.5 * (rObs + rDisk * 0.5);
      const midSurf = getLocalSurfaceY ? getLocalSurfaceY(midR) : 0;
      skimPts.push(radialRotWorld(midR, rot, midSurf + 0.14));
    }
    for (let i = 0; i < eqNorthPts.length; i++) {
      skimPts.push(eqNorthPts[i]);
    }
    northCurve.add(new THREE.CatmullRomCurve3(skimPts, false, 'centripetal', 0.5));
  }

  // 2. Falowód Południowy -> Polaris Australis (-15,79): ścisła geodezyjna RK4 zawijająca 180° na r_sheath ≈ 9,20 ze skrętem ↻
  const psiS = Math.PI - chiRad;
  const southHorizWeight = chiRad >= Math.PI * 0.5 ? Math.sin(psiS) : 1.0;
  const southVertWeight =
    chiRad >= Math.PI * 0.5 ? Math.max(0.06, Math.cos(psiS)) : 0.08;
  const southArrivalTangent = new THREE.Vector3()
    .addScaledVector(eSouth, southHorizWeight)
    .addScaledVector(eUp, southVertWeight)
    .normalize();

  const buildSouthernGeodesicPath = (
    latVal: number,
    lonVal: number,
    startAnchor: THREE.Vector3
  ): THREE.CurvePath<THREE.Vector3> => {
    const path = new THREE.CurvePath<THREE.Vector3>();
    if (latVal <= -0.2) {
      const rk4SouthPts = applyDiskConcavityLift(
        tracer.traceSkyRay(latVal, lonVal, Math.abs(latVal), 180.0, {
          diskRotYRad: diskRotY,
          diskCenterWorld,
          snapToAxisFocusY: -polarisApexY,
        }),
        startAnchor
      );
      path.add(new THREE.CatmullRomCurve3(rk4SouthPts, false, 'centripetal', 0.5));
    } else {
      const eqSouthPts = tracer.traceSkyRay(-0.3, lonVal, 0.3, 180.0, {
        diskRotYRad: diskRotY,
        diskCenterWorld,
        snapToAxisFocusY: -polarisApexY,
      });
      const skimPts: THREE.Vector3[] = [startAnchor.clone()];
      if (latVal > 0.5) {
        const midR = 0.5 * (rObs + rDisk * 0.5);
        const midSurf = getLocalSurfaceY ? getLocalSurfaceY(midR) : 0;
        const rotVal = lonVal * DEG2RAD + diskRotY;
        skimPts.push(radialRotWorld(midR, rotVal, midSurf + 0.16));
      }
      for (let i = 0; i < eqSouthPts.length; i++) {
        skimPts.push(eqSouthPts[i]);
      }
      path.add(new THREE.CatmullRomCurve3(skimPts, false, 'centripetal', 0.5));
    }
    return path;
  };

  const southCurve = buildSouthernGeodesicPath(clampedLat, lonDeg, observerWorld);

  // Dodatkowe symetryczne włókna geodezyjne RK4 po całym obwodzie rantu Antarktydy dla obserwatora blisko 90° Pd.
  const southernRimConvergenceCurves: Array<THREE.CurvePath<THREE.Vector3>> = [];
  if (clampedLat <= -62) {
    const rimSurfY = getLocalSurfaceY ? getLocalSurfaceY(rDisk * 0.996) : 0;
    const strandCount = 6;
    for (let k = 1; k < strandCount; k++) {
      const lonK = lonDeg + (k / strandCount) * 360.0;
      const rotK = lonK * DEG2RAD + diskRotY;
      const startK = radialRotWorld(rDisk * 0.996, rotK, rimSurfY + 0.02);
      southernRimConvergenceCurves.push(
        buildSouthernGeodesicPath(Math.min(-88.5, clampedLat), lonK, startK)
      );
    }
  }

  // 3. Jednolity kierunek obrotu całej Sfery Niebieskiej wokół wspólnej osi (ze wschodu na zachód na obu biegunach, bez sztucznej przeciwbieżności)
  const spiralSteps = 48;
  const northChiralitySpiralPts: THREE.Vector3[] = [];
  const southChiralitySpiralPts: THREE.Vector3[] = [];
  for (let i = 0; i <= spiralSteps; i++) {
    const s = i / spiralSteps;
    const rSp = THREE.MathUtils.lerp(1.06, 0.26, s);
    const yNorthRel = 13.85 + 1.65 * s;
    const ySouthRel = -13.85 - 1.65 * s;
    const rotUnifiedEastToWest = rot - s * Math.PI * 2.35;
    northChiralitySpiralPts.push(radialRotWorld(rSp, rotUnifiedEastToWest, yNorthRel));
    southChiralitySpiralPts.push(radialRotWorld(rSp, rotUnifiedEastToWest, ySouthRel));
  }

  const northChiralityArrowTip = northChiralitySpiralPts[spiralSteps].clone();
  const northChiralityArrowDir = northChiralitySpiralPts[spiralSteps]
    .clone()
    .sub(northChiralitySpiralPts[spiralSteps - 1])
    .normalize();

  const southChiralityArrowTip = southChiralitySpiralPts[spiralSteps].clone();
  const southChiralityArrowDir = southChiralitySpiralPts[spiralSteps]
    .clone()
    .sub(southChiralitySpiralPts[spiralSteps - 1])
    .normalize();

  return {
    chiRad,
    chiDeg,
    observerRadiusUnits: rRaw,
    observerWorld,
    polarisFocusWorld,
    polarisAustralisFocusWorld,
    northArrivalTangent,
    southArrivalTangent,
    northCurve,
    southCurve,
    southernRimConvergenceCurves,
    northChiralitySpiralPts,
    northChiralityArrowTip,
    northChiralityArrowDir,
    southChiralitySpiralPts,
    southChiralityArrowTip,
    southChiralityArrowDir,
    isNorthAboveHorizon,
    isSouthAboveHorizon,
    northChiralityLabelPl: 'Gwiazda Polarna — północne ognisko wspólnego obrotu nieba (wschód → zachód)',
    southChiralityLabelPl: 'Polaris Australis — południowe ognisko wspólnego obrotu nieba (wschód → zachód)',
  };
}
