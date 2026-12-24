import * as THREE from 'three';
import * as Astronomy from 'astronomy-engine';
import { CelestialPosition, HouseCusp } from '../../typy/astrologia';
import {
  CERES_ELEMENTS_J2000,
  CHIRON_ELEMENTS_J2000,
  OsculatingRow,
} from '../../narzedzia/elementyMalychCial';
import {
  DEFAULT_PLANET_HEIGHTS,
  HOURGLASS_NECK_Y,
  LILITH_BASE_Y,
  MERCURY_SUN_LOOP_RADIUS,
  MOON_BASE_Y,
  OBLIQUITY_RAD,
  PLANET_METADATA,
  PURPLE_ERGO_RC,
  PURPLE_ERGO_RTUBE,
  R_CERES_PINCH_ORBIT,
  R_HOROSCOPE_IN,
  R_SPINDLE_EQUATOR,
  R_SPINDLE_THROAT,
  SUN_EQUINOX_Y,
  VENUS_SUN_LOOP_RADIUS,
  computeCompanionLoopAnglePhi,
  eclipticToEquatorialRaDeg,
  evalPurpleChaliceToHyperbolaArch,
  evalSunCompanionLoopPoint,
  getDomeRadiusForBody,
  getEffectivePlanetHeight,
  getFunnelOrbitRadius,
  getLilithCorridorCoords,
  getLunarCorridorCoords,
  getSpindleTorusProfile,
  getSunCorridorCoords,
  isLilithDomeBody,
  isSphereDomeBody,
  isSunCompanionBody,
} from '../../narzedzia/wysokosciLeja';
import {
  evalMoonGeocentricEquatorialOfDate,
  getDraconicLunarOrbitEphemeris,
} from '../../astronomia/cyklKsiezycowyMeeusa';
import {
  buildSubDiskNodalRosetteAndCore3D,
  buildUpperMercuryEpitrochoidAndVenusRosette3D,
  computePriapus7YearVerticalOffset,
} from '../../narzedzia/silnikFalPoddyskowych';
import { obliczOsieKlepsydryPodDyskiem } from '../../narzedzia/geometriaApoloniusza';
import { GYRO_RING1_MID_R } from './obliczKlatkeDysku3D';
import {
  AST_PLANE_Y,
  BELT1_COUNT,
  BELT1_RANDOM_OFFSETS,
  BELT2_COUNT,
  BELT2_RANDOM_OFFSETS,
  ClickablePlanetEntry,
  DISK_HOLE_RADIUS,
  Disk3DFrame,
  MC_PIN_TOP,
  R_DISK,
  UNIFORM_PLANET_RADIUS,
  ccwVecXZ,
  createCompactNameSprite,
  createInnerSphereSymbolSprite,
  detectSoftwareWebGL,
  getCCWAngle,
  getLunarPhaseDiscTexture,
  getSurfaceY,
} from './wspolneDysku3D';

export const OUTER_RETROGRADE_BODY_IDS = [
  'Mars',
  'Ceres',
  'Jupiter',
  'Saturn',
  'Chiron',
  'Uranus',
  'Neptune',
  'Pluto',
] as const;

export type OuterRetrogradeBodyId = (typeof OUTER_RETROGRADE_BODY_IDS)[number];

export function isOuterRetrogradeBodyId(id: string): id is OuterRetrogradeBodyId {
  return (OUTER_RETROGRADE_BODY_IDS as readonly string[]).includes(id);
}

const OUTER_SYNODIC_AMPLITUDES: Record<OuterRetrogradeBodyId, { ampR: number; ampY: number }> = {
  Mars: { ampR: 0.44, ampY: 0.2 },
  Ceres: { ampR: 0.16, ampY: 0.12 },
  Jupiter: { ampR: 0.28, ampY: 0.14 },
  Saturn: { ampR: 0.3, ampY: 0.14 },
  Chiron: { ampR: 0.34, ampY: 0.15 },
  Uranus: { ampR: 0.36, ampY: 0.15 },
  Neptune: { ampR: 0.38, ampY: 0.15 },
  Pluto: { ampR: 0.4, ampY: 0.16 },
};

/**
 * Wyznacza punktowo dokładne współrzędne planety zewnętrznej na ścianie współosiowego wrzeciona i kielicha
 * z modulacją synodyczną opozycji: zbliżenie ku osi leja w opozycji do Słońca (sigmaSyn = -1, ruch wsteczny)
 * oraz odsunięcie w złączeniu ze Słońcem (sigmaSyn = +1), przy stuprocentowym zachowaniu azymutu pos.lon na kosmogramie.
 */
export function computeOuterPlanetSynodicFunnelCoords(params: {
  bodyId: OuterRetrogradeBodyId;
  lonDeg: number;
  decDeg: number;
  eclLatDeg?: number;
  distanceAU: number;
  sunLonDeg: number;
  sunDistAU?: number;
  rawHeightOverride?: number;
  enableSynodicModulation?: boolean;
}): {
  worldOffsetFromDiskCenter: THREE.Vector3;
  r: number;
  y: number;
  sigmaSyn: number;
  raDeg: number;
} {
  const {
    bodyId,
    lonDeg,
    decDeg,
    eclLatDeg,
    distanceAU,
    sunLonDeg,
    sunDistAU = 1.0,
    rawHeightOverride,
    enableSynodicModulation = true,
  } = params;

  const dSun = Math.max(0.95, sunDistAU);
  const dBody = Math.max(0.25, distanceAU);
  const deltaLonRad = ((lonDeg - sunLonDeg) * Math.PI) / 180;
  const cosBeta = Math.cos(((eclLatDeg ?? 0) * Math.PI) / 180);
  const rHelio = Math.sqrt(
    Math.max(0.04, dBody * dBody + dSun * dSun - 2 * dBody * dSun * cosBeta * Math.cos(deltaLonRad))
  );
  const sigmaSyn = THREE.MathUtils.clamp((dBody - rHelio) / dSun, -1, 1);
  const tauQuad = Math.sin(deltaLonRad);

  const rawH = rawHeightOverride ?? DEFAULT_PLANET_HEIGHTS[bodyId] ?? HOURGLASS_NECK_Y;
  const yBase = getEffectivePlanetHeight(bodyId, rawH, decDeg, eclLatDeg);
  const rBase =
    bodyId === 'Ceres'
      ? R_CERES_PINCH_ORBIT
      : getFunnelOrbitRadius(bodyId, decDeg, yBase, eclLatDeg);

  const { ampR, ampY } = OUTER_SYNODIC_AMPLITUDES[bodyId];
  const y = enableSynodicModulation ? yBase + sigmaSyn * ampY + tauQuad * 0.04 : yBase;
  const rOnTorusAtY =
    bodyId === 'Ceres'
      ? Math.max(0.18, R_CERES_PINCH_ORBIT + sigmaSyn * ampR)
      : getFunnelOrbitRadius(bodyId, 0, y);
  const r = enableSynodicModulation
    ? bodyId === 'Ceres'
      ? rOnTorusAtY
      : Math.max(0.22, rOnTorusAtY + sigmaSyn * ampR * 0.18)
    : rBase;

  // Baza długości ekliptycznej lonDeg w płaszczyźnie Ekliptyki:
  // ukośny stożek leja wokół u_obs rzutuje się w Kamerze 2 (Scheimpflug) z zerowym błędem paralaksy.
  const raDeg = eclipticToEquatorialRaDeg(lonDeg, eclLatDeg ?? 0);
  const eclAng = getCCWAngle(lonDeg);
  const cosO = Math.cos(OBLIQUITY_RAD);
  const sinO = Math.sin(OBLIQUITY_RAD);
  const baseX = r * Math.cos(eclAng);
  const baseY = r * Math.sin(eclAng) * sinO;
  const baseZ = -r * Math.sin(eclAng) * cosO;

  return {
    // Lokalny wektor przechowuje wysokość h wzdłuż osi wiru w składowej .y oraz offset ekliptyczny:
    worldOffsetFromDiskCenter: new THREE.Vector3(baseX, y + baseY, baseZ),
    r,
    y,
    sigmaSyn,
    raDeg,
  };
}

const _tanObliquity = Math.tan(OBLIQUITY_RAD);

function mapCachedTrailPtToShearedVortex(
  rawPt: THREE.Vector3,
  observerAxisUnit: THREE.Vector3
): THREE.Vector3 {
  const baseY = -rawPt.z * _tanObliquity;
  const h = rawPt.y - baseY;
  const eclX = rawPt.x;
  const eclY = baseY;
  const eclZ = rawPt.z;
  const rOrig = Math.hypot(eclX, eclY, eclZ);
  if (rOrig < 1e-9) {
    return observerAxisUnit.clone().multiplyScalar(h);
  }
  const dotA = eclX * observerAxisUnit.x + eclY * observerAxisUnit.y + eclZ * observerAxisUnit.z;
  const px = eclX - dotA * observerAxisUnit.x;
  const py = eclY - dotA * observerAxisUnit.y;
  const pz = eclZ - dotA * observerAxisUnit.z;
  const pLen = Math.hypot(px, py, pz);
  const scale = pLen > 1e-9 ? rOrig / pLen : 0;
  return new THREE.Vector3(
    observerAxisUnit.x * h + px * scale,
    observerAxisUnit.y * h + py * scale,
    observerAxisUnit.z * h + pz * scale
  );
}

interface RetrogradeRunSegment {
  startIdx: number;
  endIdx: number;
  minSigmaIdx: number;
}

interface BodyRetrogradeTrailData {
  localPts: THREE.Vector3[];
  lonsDeg: number[];
  sigmas: number[];
  isRetroStep: boolean[];
  retroRuns: RetrogradeRunSegment[];
}

interface CachedOuterRetrogradeTrails {
  trailsByBody: Record<OuterRetrogradeBodyId, BodyRetrogradeTrailData>;
}

const outerRetrogradeTrailsCache = new Map<string, CachedOuterRetrogradeTrails>();
const MAX_RETRO_CACHE_ENTRIES = 16;

interface CachedAnnualLunarSpiral {
  cacheKey: string;
  localOffsets: THREE.Vector3[];
}

let cachedAnnualLunarSpiral: CachedAnnualLunarSpiral | null = null;

function propagateMinorBodyRow(row: OsculatingRow, dTargetTT: number): [number, number, number] {
  const [d0, a, e, incDeg, nodeDeg, periDeg, ma0, n] = row;
  const M = ((((ma0 + n * (dTargetTT - d0)) % 360) + 360) % 360) * (Math.PI / 180);
  let E = M;
  for (let i = 0; i < 12; i++) {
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

function evalMinorBodyAtTime(
  table: OsculatingRow[],
  dTargetTT: number,
  earthEclJ2000: [number, number, number],
  precNutDeg: number,
  sunLonDeg: number,
  sinEpsDate: number,
  cosEpsDate: number
): { lonDeg: number; eclLatDeg: number; decDeg: number; distAU: number } {
  let idx = 0;
  while (idx < table.length - 2 && table[idx + 1][0] < dTargetTT) {
    idx++;
  }
  const r0 = table[idx];
  const r1 = table[idx + 1];
  const span = r1[0] - r0[0];
  const w = span > 0 ? Math.max(0, Math.min(1, (dTargetTT - r0[0]) / span)) : 0;
  const [ex, ey, ez] = earthEclJ2000;

  const p0a = propagateMinorBodyRow(r0, dTargetTT);
  const p1a = propagateMinorBodyRow(r1, dTargetTT);
  const hxA = p0a[0] * (1 - w) + p1a[0] * w;
  const hyA = p0a[1] * (1 - w) + p1a[1] * w;
  const hzA = p0a[2] * (1 - w) + p1a[2] * w;
  const distApprox = Math.hypot(hxA - ex, hyA - ey, hzA - ez);

  const dRet = dTargetTT - distApprox * 0.0057755183;
  const p0 = propagateMinorBodyRow(r0, dRet);
  const p1 = propagateMinorBodyRow(r1, dRet);
  const gx = p0[0] * (1 - w) + p1[0] * w - ex;
  const gy = p0[1] * (1 - w) + p1[1] * w - ey;
  const gz = p0[2] * (1 - w) + p1[2] * w - ez;
  const distAU = Math.max(0.2, Math.hypot(gx, gy, gz));

  const rawLon = (((Math.atan2(gy, gx) * 180) / Math.PI) + precNutDeg + 360) % 360;
  const aberrDeg = (-20.49552 * Math.cos(((sunLonDeg - rawLon) * Math.PI) / 180)) / 3600;
  const lonDeg = (((rawLon + aberrDeg) % 360) + 360) % 360;
  const sinLat = THREE.MathUtils.clamp(gz / distAU, -1, 1);
  const eclLatRad = Math.asin(sinLat);
  const eclLatDeg = (eclLatRad * 180) / Math.PI;
  const lonRad = (lonDeg * Math.PI) / 180;
  const sinDec = THREE.MathUtils.clamp(
    sinEpsDate * Math.cos(eclLatRad) * Math.sin(lonRad) + cosEpsDate * sinLat,
    -1,
    1
  );
  const decDeg = (Math.asin(sinDec) * 180) / Math.PI;

  return { lonDeg, eclLatDeg, decDeg, distAU };
}

function finalizeBodyTrail(
  localPts: THREE.Vector3[],
  lonsDeg: number[],
  sigmas: number[]
): BodyRetrogradeTrailData {
  const nSegs = Math.max(0, localPts.length - 1);
  const isRetroStep: boolean[] = new Array(nSegs);
  const retroRuns: RetrogradeRunSegment[] = [];
  let runStart = -1;

  for (let k = 0; k < nSegs; k++) {
    const dLon = ((((lonsDeg[k + 1] - lonsDeg[k]) % 360) + 540) % 360) - 180;
    const retro = dLon < 0;
    isRetroStep[k] = retro;
    if (retro && runStart < 0) {
      runStart = k;
    } else if (!retro && runStart >= 0) {
      let minIdx = runStart;
      for (let m = runStart; m <= k; m++) {
        if (sigmas[m] < sigmas[minIdx]) minIdx = m;
      }
      retroRuns.push({ startIdx: runStart, endIdx: k - 1, minSigmaIdx: minIdx });
      runStart = -1;
    }
  }
  if (runStart >= 0) {
    let minIdx = runStart;
    for (let m = runStart; m <= nSegs; m++) {
      if (sigmas[m] < sigmas[minIdx]) minIdx = m;
    }
    retroRuns.push({ startIdx: runStart, endIdx: nSegs - 1, minSigmaIdx: minIdx });
  }

  return { localPts, lonsDeg, sigmas, isRetroStep, retroRuns };
}

function getCachedOuterRetrogradeTrails(
  currentDate: Date,
  planetHeights?: Record<string, number>
): CachedOuterRetrogradeTrails {
  const twelveHourBucket = Math.round(currentDate.getTime() / (12 * 3600 * 1000));
  const heightsSig = OUTER_RETROGRADE_BODY_IDS.map((id) =>
    (planetHeights?.[id] ?? DEFAULT_PLANET_HEIGHTS[id] ?? HOURGLASS_NECK_Y).toFixed(2)
  ).join(',');
  const cacheKey = `${twelveHourBucket}|${heightsSig}`;

  const existing = outerRetrogradeTrailsCache.get(cacheKey);
  if (existing) return existing;

  if (outerRetrogradeTrailsCache.size >= MAX_RETRO_CACHE_ENTRIES) {
    const oldestKey = outerRetrogradeTrailsCache.keys().next().value;
    if (oldestKey !== undefined) {
      outerRetrogradeTrailsCache.delete(oldestKey);
    }
  }

  const centerMs = twelveHourBucket * 12 * 3600 * 1000;
  const eps0 = (23.43929111 * Math.PI) / 180;
  const cosEps0 = Math.cos(eps0);
  const sinEps0 = Math.sin(eps0);

  const evalGeoVectorBody = (
    body: Astronomy.Body,
    time: Astronomy.AstroTime,
    precNutDeg: number,
    sinEpsDate: number,
    cosEpsDate: number
  ): { lonDeg: number; eclLatDeg: number; decDeg: number; distAU: number } => {
    const gv = Astronomy.GeoVector(body, time, true);
    const distAU = Math.max(0.2, Math.hypot(gv.x, gv.y, gv.z));
    const xEcl = gv.x;
    const yEcl = gv.y * cosEps0 + gv.z * sinEps0;
    const zEcl = -gv.y * sinEps0 + gv.z * cosEps0;
    const lonDeg = (((Math.atan2(yEcl, xEcl) * 180) / Math.PI) + precNutDeg + 360) % 360;
    const sinLat = THREE.MathUtils.clamp(zEcl / distAU, -1, 1);
    const eclLatRad = Math.asin(sinLat);
    const eclLatDeg = (eclLatRad * 180) / Math.PI;
    const lonRad = (lonDeg * Math.PI) / 180;
    const sinDec = THREE.MathUtils.clamp(
      sinEpsDate * Math.cos(eclLatRad) * Math.sin(lonRad) + cosEpsDate * sinLat,
      -1,
      1
    );
    const decDeg = (Math.asin(sinDec) * 180) / Math.PI;
    return { lonDeg, eclLatDeg, decDeg, distAU };
  };

  // Siatka A: Mars (280 kroków <= 360, zakres ±430 dni = 860 dni > okres synodyczny Marsa 779,9 dnia)
  const marsSteps = 280;
  const marsHalfSpanMs = 430 * 86400 * 1000;
  const marsPts: THREE.Vector3[] = [];
  const marsLons: number[] = [];
  const marsSigmas: number[] = [];
  const marsRawH = planetHeights?.Mars ?? DEFAULT_PLANET_HEIGHTS.Mars ?? 14.1;

  for (let i = 0; i <= marsSteps; i++) {
    const sampleMs = centerMs - marsHalfSpanMs + (i / marsSteps) * (2 * marsHalfSpanMs);
    const time = new Astronomy.AstroTime(new Date(sampleMs));
    const dDays = (sampleMs - 946728000000) / 86400000;
    const T = time.tt / 36525;
    const precDeg = (5028.796195 * T + 1.1054348 * T * T) / 3600;
    const meanNodeRad = (((125.04452 - 1934.136261 * T) % 360) * Math.PI) / 180;
    const precNutDeg = precDeg + (-17.2 * Math.sin(meanNodeRad)) / 3600;
    const epsDate = ((23.43929111 - 0.0000003563 * dDays) * Math.PI) / 180;
    const sinEpsDate = Math.sin(epsDate);
    const cosEpsDate = Math.cos(epsDate);

    const sunEcl = Astronomy.SunPosition(time);
    const sunLonDeg = ((sunEcl.elon % 360) + 360) % 360;
    const sunDistAU = sunEcl.vec.Length();

    const m = evalGeoVectorBody(Astronomy.Body.Mars, time, precNutDeg, sinEpsDate, cosEpsDate);
    const coords = computeOuterPlanetSynodicFunnelCoords({
      bodyId: 'Mars',
      lonDeg: m.lonDeg,
      decDeg: m.decDeg,
      eclLatDeg: m.eclLatDeg,
      distanceAU: m.distAU,
      sunLonDeg,
      sunDistAU,
      rawHeightOverride: marsRawH,
    });
    marsPts.push(coords.worldOffsetFromDiskCenter);
    marsLons.push(m.lonDeg);
    marsSigmas.push(coords.sigmaSyn);
  }

  // Siatka B: Ceres, Jowisz, Saturn, Chiron, Uran, Neptun, Pluton (248 kroków <= 360, zakres ±260 dni = 520 dni > okres synodyczny Ceres 466,7 dnia)
  const chaliceBodies = [
    'Ceres',
    'Jupiter',
    'Saturn',
    'Chiron',
    'Uranus',
    'Neptune',
    'Pluto',
  ] as const;
  const chaliceSteps = 248;
  const chaliceHalfSpanMs = 260 * 86400 * 1000;

  const accumPts: Record<string, THREE.Vector3[]> = {};
  const accumLons: Record<string, number[]> = {};
  const accumSigmas: Record<string, number[]> = {};
  const rawHMap: Record<string, number> = {};
  for (const bid of chaliceBodies) {
    accumPts[bid] = [];
    accumLons[bid] = [];
    accumSigmas[bid] = [];
    rawHMap[bid] = planetHeights?.[bid] ?? DEFAULT_PLANET_HEIGHTS[bid] ?? HOURGLASS_NECK_Y;
  }

  const majorBodyEnum: Record<
    Exclude<(typeof chaliceBodies)[number], 'Ceres' | 'Chiron'>,
    Astronomy.Body
  > = {
    Jupiter: Astronomy.Body.Jupiter,
    Saturn: Astronomy.Body.Saturn,
    Uranus: Astronomy.Body.Uranus,
    Neptune: Astronomy.Body.Neptune,
    Pluto: Astronomy.Body.Pluto,
  };

  for (let i = 0; i <= chaliceSteps; i++) {
    const sampleMs = centerMs - chaliceHalfSpanMs + (i / chaliceSteps) * (2 * chaliceHalfSpanMs);
    const time = new Astronomy.AstroTime(new Date(sampleMs));
    const dDays = (sampleMs - 946728000000) / 86400000;
    const T = time.tt / 36525;
    const precDeg = (5028.796195 * T + 1.1054348 * T * T) / 3600;
    const meanNodeRad = (((125.04452 - 1934.136261 * T) % 360) * Math.PI) / 180;
    const precNutDeg = precDeg + (-17.2 * Math.sin(meanNodeRad)) / 3600;
    const epsDate = ((23.43929111 - 0.0000003563 * dDays) * Math.PI) / 180;
    const sinEpsDate = Math.sin(epsDate);
    const cosEpsDate = Math.cos(epsDate);

    const sunEcl = Astronomy.SunPosition(time);
    const sunLonDeg = ((sunEcl.elon % 360) + 360) % 360;
    const sunDistAU = sunEcl.vec.Length();

    const earthEq = Astronomy.HelioVector(Astronomy.Body.Earth, time);
    const earthEclJ2000: [number, number, number] = [
      earthEq.x,
      earthEq.y * cosEps0 + earthEq.z * sinEps0,
      -earthEq.y * sinEps0 + earthEq.z * cosEps0,
    ];

    for (const bid of chaliceBodies) {
      const sample =
        bid === 'Ceres'
          ? evalMinorBodyAtTime(
              CERES_ELEMENTS_J2000,
              time.tt,
              earthEclJ2000,
              precNutDeg,
              sunLonDeg,
              sinEpsDate,
              cosEpsDate
            )
          : bid === 'Chiron'
            ? evalMinorBodyAtTime(
                CHIRON_ELEMENTS_J2000,
                time.tt,
                earthEclJ2000,
                precNutDeg,
                sunLonDeg,
                sinEpsDate,
                cosEpsDate
              )
            : evalGeoVectorBody(majorBodyEnum[bid], time, precNutDeg, sinEpsDate, cosEpsDate);

      const coords = computeOuterPlanetSynodicFunnelCoords({
        bodyId: bid,
        lonDeg: sample.lonDeg,
        decDeg: sample.decDeg,
        eclLatDeg: sample.eclLatDeg,
        distanceAU: sample.distAU,
        sunLonDeg,
        sunDistAU,
        rawHeightOverride: rawHMap[bid],
      });
      accumPts[bid].push(coords.worldOffsetFromDiskCenter);
      accumLons[bid].push(sample.lonDeg);
      accumSigmas[bid].push(coords.sigmaSyn);
    }
  }

  const trailsByBody: Record<OuterRetrogradeBodyId, BodyRetrogradeTrailData> = {
    Mars: finalizeBodyTrail(marsPts, marsLons, marsSigmas),
    Ceres: finalizeBodyTrail(accumPts.Ceres, accumLons.Ceres, accumSigmas.Ceres),
    Jupiter: finalizeBodyTrail(accumPts.Jupiter, accumLons.Jupiter, accumSigmas.Jupiter),
    Saturn: finalizeBodyTrail(accumPts.Saturn, accumLons.Saturn, accumSigmas.Saturn),
    Chiron: finalizeBodyTrail(accumPts.Chiron, accumLons.Chiron, accumSigmas.Chiron),
    Uranus: finalizeBodyTrail(accumPts.Uranus, accumLons.Uranus, accumSigmas.Uranus),
    Neptune: finalizeBodyTrail(accumPts.Neptune, accumLons.Neptune, accumSigmas.Neptune),
    Pluto: finalizeBodyTrail(accumPts.Pluto, accumLons.Pluto, accumSigmas.Pluto),
  };

  const entry: CachedOuterRetrogradeTrails = { trailsByBody };
  outerRetrogradeTrailsCache.set(cacheKey, entry);
  return entry;
}

export interface BuildOuterRetrogradeLoops3DOptions {
  currentDate: Date;
  diskCenterXZ: THREE.Vector3;
  planetHeights?: Record<string, number>;
  selectedPlanetId?: string | null;
  observerAxisUnit?: THREE.Vector3;
  includeLowerConjugateWave?: boolean;
  includeEventHorizonProjection?: boolean;
  horizonCenterInParentXZ?: THREE.Vector3;
  isSoftwareWebGL?: boolean;
}

/**
 * Buduje zbuforowane przestrzenne pętle opozycji i retrogradacji na ścianie ukośnego leja obserwatora
 * dla Marsa, Ceres, Chirona oraz planet od Jowisza do Plutona (wraz z opcjonalnym sprzężonym
 * odbiciem falowym w dolnym leju wokół Polaris Australis oraz rzutem na Horyzont Zdarzeń 17,00).
 */
export function buildOuterPlanetRetrogradeLoops3D(
  options: BuildOuterRetrogradeLoops3DOptions
): THREE.Group {
  const {
    currentDate,
    diskCenterXZ,
    planetHeights,
    selectedPlanetId = null,
    observerAxisUnit,
    includeLowerConjugateWave = true,
    includeEventHorizonProjection = false,
    horizonCenterInParentXZ,
    isSoftwareWebGL = detectSoftwareWebGL(),
  } = options;

  const axisU = observerAxisUnit ?? new THREE.Vector3(0, 1, 0);
  const group = new THREE.Group();
  group.position.set(diskCenterXZ.x, 0, diskCenterXZ.z);

  const cached = getCachedOuterRetrogradeTrails(currentDate, planetHeights);
  const crimsonColor = new THREE.Color('#ef4444');
  const horizonOffset = horizonCenterInParentXZ
    ? new THREE.Vector3(
        horizonCenterInParentXZ.x - diskCenterXZ.x,
        0,
        horizonCenterInParentXZ.z - diskCenterXZ.z
      )
    : new THREE.Vector3(-diskCenterXZ.x, 0, -diskCenterXZ.z);

  for (const bodyId of OUTER_RETROGRADE_BODY_IDS) {
    const trail = cached.trailsByBody[bodyId];
    const shearedPts = trail.localPts.map((pt) => mapCachedTrailPtToShearedVortex(pt, axisU));
    const nPts = shearedPts.length;
    if (nPts < 3) continue;

    const isSelected = selectedPlanetId === bodyId;
    const baseHex = PLANET_METADATA[bodyId]?.color || '#38bdf8';
    const progradeColor = new THREE.Color(baseHex);

    // 1. Pełna krzywa synodyczna z barwieniem wierzchołków (bieg prosty vs karmazynowa pętla wsteczna)
    const posArr = new Float32Array(nPts * 3);
    const colArr = new Float32Array(nPts * 3);
    for (let i = 0; i < nPts; i++) {
      const pt = shearedPts[i];
      posArr[i * 3] = pt.x;
      posArr[i * 3 + 1] = pt.y;
      posArr[i * 3 + 2] = pt.z;

      const isRetroVert =
        (i < nPts - 1 && trail.isRetroStep[i]) || (i > 0 && trail.isRetroStep[i - 1]);
      const c = isRetroVert ? crimsonColor : progradeColor;
      colArr[i * 3] = c.r;
      colArr[i * 3 + 1] = c.g;
      colArr[i * 3 + 2] = c.b;
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    lineGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    group.add(
      new THREE.Line(
        lineGeo,
        new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: isSelected ? 0.92 : 0.56,
          depthWrite: false,
        })
      )
    );

    // 2. Wyróżnione karmazynowe rurki odcinków ruchu wstecznego (d(lon)/dt < 0) oraz znaczniki szczytu opozycji
    for (const run of trail.retroRuns) {
      const sliceEnd = Math.min(nPts, run.endIdx + 2);
      const runPts = shearedPts.slice(run.startIdx, sliceEnd);
      if (runPts.length < 2) continue;
      if (runPts.length === 2) {
        runPts.splice(1, 0, runPts[0].clone().lerp(runPts[1], 0.5));
      }

      if (isSoftwareWebGL) {
        group.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(runPts),
            new THREE.LineBasicMaterial({
              color: isSelected ? 0xf43f5e : 0xef4444,
              transparent: true,
              opacity: 0.96,
            })
          )
        );
      } else {
        const retroCurve = new THREE.CatmullRomCurve3(runPts, false, 'centripetal', 0.5);
        const segCount = Math.min(64, Math.max(16, runPts.length * 2));
        group.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(retroCurve, segCount, isSelected ? 0.05 : 0.032, 8, false),
            new THREE.MeshBasicMaterial({
              color: isSelected ? 0xf43f5e : 0xef4444,
              transparent: true,
              opacity: 0.96,
            })
          )
        );
      }

      const oppPt = shearedPts[run.minSigmaIdx];
      if (oppPt) {
        const oppRing = new THREE.Mesh(
          new THREE.RingGeometry(0.05, 0.092, 20).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({
            color: 0xfda4af,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        oppRing.position.copy(oppPt);
        group.add(oppRing);
      }

      // 3. Opcjonalny rzut łuku retrogradacji na nieruchomy Horyzont Zdarzeń (R = 17,00 wokół 0,0,0)
      if (includeEventHorizonProjection || isSelected) {
        const horizPts: THREE.Vector3[] = [];
        for (let idx = run.startIdx; idx < sliceEnd; idx++) {
          const a = getCCWAngle(trail.lonsDeg[idx]);
          const lift = AST_PLANE_Y + 0.06 + 0.22 * Math.max(0, -trail.sigmas[idx]);
          const pH = ccwVecXZ(R_HOROSCOPE_IN, a, lift).add(horizonOffset);
          horizPts.push(pH);
        }
        if (horizPts.length >= 2) {
          group.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(horizPts),
              new THREE.LineBasicMaterial({
                color: 0xf43f5e,
                transparent: true,
                opacity: isSelected ? 0.92 : 0.58,
              })
            )
          );
        }
      }
    }

    // 4. Sprzężone odbicie falowe w dolnym leju wokół Polaris Australis (-x, -y, -z)
    if (includeLowerConjugateWave) {
      const conjArr = new Float32Array(nPts * 3);
      for (let i = 0; i < nPts; i++) {
        const pt = shearedPts[i];
        conjArr[i * 3] = -pt.x;
        conjArr[i * 3 + 1] = -pt.y;
        conjArr[i * 3 + 2] = -pt.z;
      }
      const conjGeo = new THREE.BufferGeometry();
      conjGeo.setAttribute('position', new THREE.BufferAttribute(conjArr, 3));
      conjGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
      group.add(
        new THREE.Line(
          conjGeo,
          new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.26,
            depthWrite: false,
          })
        )
      );

      for (const run of trail.retroRuns) {
        const sliceEnd = Math.min(nPts, run.endIdx + 2);
        const conjRunPts = shearedPts
          .slice(run.startIdx, sliceEnd)
          .map((p) => new THREE.Vector3(-p.x, -p.y, -p.z));
        if (conjRunPts.length >= 2) {
          group.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(conjRunPts),
              new THREE.LineBasicMaterial({
                color: 0xef4444,
                transparent: true,
                opacity: 0.56,
                depthWrite: false,
              })
            )
          );
        }
      }
    }
  }

  return group;
}

export interface BuildPlanetsAndOrbitsParams {
  funnelOrbitsGroup: THREE.Group;
  planetsGroup: THREE.Group;
  sunLight: THREE.PointLight | null;
  frame: Disk3DFrame;
  positions: CelestialPosition[];
  cusps: HouseCusp[];
  currentDate: Date;
  selectedPlanetId: string | null;
  concavityMultiplier: number;
  planetHeights: Record<string, number>;
  clickablePlanets: ClickablePlanetEntry[];
  showOrbitRings: boolean;
  showEpsilonCircle: boolean;
  showAsteroidBelts: boolean;
  showPlanets: boolean;
  showPlanetLabels: boolean;
  showUpperWankelTrace: boolean;
  showOuterRetrogradeLoops?: boolean;
  showSubDiskEngine: boolean;
  showMoonProjectionBeam: boolean;
}

export interface PlanetsAndOrbitsBuildResult {
  sunPosData: CelestialPosition | undefined;
  sunLonDeg: number;
  sunDecVal: number;
  sunManualDeltaY: number;
  sunOnSphereDome: boolean;
  sunCenterXZ: THREE.Vector3;
  moonWorldPos: THREE.Vector3 | null;
  lilithWorldPos: THREE.Vector3 | undefined;
  selenaWorldPos: THREE.Vector3 | undefined;
  subCoreCenter: THREE.Vector3;
  planetWorldPositions: Record<string, THREE.Vector3>;
  lunarPhaseRadForEngine: number;
  evalEclipticDecDeg: (lonDeg: number) => number;
  evalSunCorridorWorld: (lonDeg: number, decDeg: number, manualDeltaY?: number) => THREE.Vector3;
  evalLunarTrackWorldAtLon: (lonDeg: number) => THREE.Vector3;
}


/**
 * Buduje 3 piętra orbit, planety, tarcze faz Słońca i Księżyca, pasy planetoid,
 * roczną epitrochoidę Merkurego i rozetę Wenus oraz układ poddyskowy (silnikFalPoddyskowych.ts).
 */
export function buildPlanetsAndOrbits({
  funnelOrbitsGroup,
  planetsGroup,
  sunLight,
  frame,
  positions,
  cusps,
  currentDate,
  selectedPlanetId,
  concavityMultiplier,
  planetHeights,
  clickablePlanets,
  showOrbitRings,
  showEpsilonCircle,
  showAsteroidBelts,
  showPlanets,
  showPlanetLabels,
  showUpperWankelTrace,
  showOuterRetrogradeLoops = false,
  showSubDiskEngine,
  showMoonProjectionBeam,
}: BuildPlanetsAndOrbitsParams): PlanetsAndOrbitsBuildResult {
  const {
    diskCenterXZ,
    sphereCenterXZ,
    icPinBottom,
    zInnerRadius,
    tiltQuat,
    evalTiltedHoroscopePoint,
    getShaftPoint,
    getTiltedRingPoint,
    getTiltedCollarAngle,
    getWrzecionoDirPoint,
    evalSpherePointInObserverPlane,
  } = frame;

  funnelOrbitsGroup.position.set(0, 0, 0);
  planetsGroup.position.set(0, 0, 0);

  const getEffectivePlanetY = (id: string, decVal = 0, eclLatVal?: number): number => {
    const rawH = planetHeights[id] ?? DEFAULT_PLANET_HEIGHTS[id] ?? SUN_EQUINOX_Y;
    return getEffectivePlanetHeight(id, rawH, decVal, eclLatVal);
  };

  const getWrzecionoPlanetPoint = (angleRad: number, yVal: number) =>
    getWrzecionoDirPoint(ccwVecXZ(1, angleRad, 0), yVal);

  const sinObl = Math.sin(OBLIQUITY_RAD);

  const evalEclipticDecDeg = (lonDeg: number): number => {
    const lonRad = (lonDeg * Math.PI) / 180;
    return (Math.asin(THREE.MathUtils.clamp(sinObl * Math.sin(lonRad), -1, 1)) * 180) / Math.PI;
  };

  const sunManualDeltaY =
    (planetHeights.Sun ?? DEFAULT_PLANET_HEIGHTS.Sun ?? SUN_EQUINOX_Y) -
    (DEFAULT_PLANET_HEIGHTS.Sun ?? SUN_EQUINOX_Y);
  const moonManualDeltaY =
    (planetHeights.Moon ?? DEFAULT_PLANET_HEIGHTS.Moon ?? MOON_BASE_Y) -
    (DEFAULT_PLANET_HEIGHTS.Moon ?? MOON_BASE_Y);
  const nodeManualDeltaY =
    (planetHeights.Node ?? DEFAULT_PLANET_HEIGHTS.Node ?? MOON_BASE_Y) -
    (DEFAULT_PLANET_HEIGHTS.Node ?? MOON_BASE_Y);
  const southNodeManualDeltaY =
    (planetHeights.SouthNode ?? DEFAULT_PLANET_HEIGHTS.SouthNode ?? -MOON_BASE_Y) -
    (DEFAULT_PLANET_HEIGHTS.SouthNode ?? -MOON_BASE_Y);
  const lilithManualDeltaY =
    (planetHeights.Lilith ?? DEFAULT_PLANET_HEIGHTS.Lilith ?? LILITH_BASE_Y) -
    (DEFAULT_PLANET_HEIGHTS.Lilith ?? LILITH_BASE_Y);
  const selenaManualDeltaY =
    (planetHeights.Selena ?? DEFAULT_PLANET_HEIGHTS.Selena ?? LILITH_BASE_Y) -
    (DEFAULT_PLANET_HEIGHTS.Selena ?? LILITH_BASE_Y);

  const obliczYGornejMisy = (r: number): number => getSurfaceY(r, concavityMultiplier);
  const yOkoPolnocy = obliczYGornejMisy(DISK_HOLE_RADIUS);
  const klepsydraPodDyskowa = obliczOsieKlepsydryPodDyskiem(yOkoPolnocy, R_DISK);
  const przesuniecieGardzieliY = klepsydraPodDyskowa.yPulsarCentralny - LILITH_BASE_Y;

  const evalSunCorridorWorld = (
    lonDeg: number,
    decDeg: number,
    manualDeltaY = sunManualDeltaY,
    raDegOverride?: number
  ): THREE.Vector3 => {
    const { r, y } = getSunCorridorCoords(decDeg, manualDeltaY);
    const raDeg = raDegOverride ?? eclipticToEquatorialRaDeg(lonDeg, 0);
    const dir = ccwVecXZ(1, getCCWAngle(raDeg), 0);
    return new THREE.Vector3(diskCenterXZ.x + dir.x * r, y, diskCenterXZ.z + dir.z * r);
  };

  const evalMoonCorridorWorld = (
    lonDeg: number,
    decDeg: number,
    eclLatDeg?: number,
    manualDeltaY = moonManualDeltaY,
    raDegOverride?: number,
    distanceAU?: number
  ): THREE.Vector3 => {
    const { r, y } = getLunarCorridorCoords(decDeg, eclLatDeg, manualDeltaY, distanceAU);
    const raDeg = raDegOverride ?? eclipticToEquatorialRaDeg(lonDeg, eclLatDeg ?? 0);
    const dir = ccwVecXZ(1, getCCWAngle(raDeg), 0);
    return new THREE.Vector3(diskCenterXZ.x + dir.x * r, y, diskCenterXZ.z + dir.z * r);
  };

  const evalLilithCorridorWorld = (
    lonDeg: number,
    decDeg: number,
    manualDeltaY = lilithManualDeltaY,
    raDegOverride?: number
  ): THREE.Vector3 => {
    const { r, y } = getLilithCorridorCoords(decDeg, manualDeltaY);
    const raDeg = raDegOverride ?? eclipticToEquatorialRaDeg(lonDeg, 0);
    const dir = ccwVecXZ(1, getCCWAngle(raDeg), 0);
    return new THREE.Vector3(
      diskCenterXZ.x + dir.x * r,
      y + przesuniecieGardzieliY,
      diskCenterXZ.z + dir.z * r
    );
  };

  const evalSubDiskPinholeMirror = (pt: THREE.Vector3): THREE.Vector3 =>
    new THREE.Vector3(2 * diskCenterXZ.x - pt.x, 2 * yOkoPolnocy - pt.y, 2 * diskCenterXZ.z - pt.z);

  const sunPosData = positions.find((p) => p.id === 'Sun');
  const sunLonDeg = sunPosData?.lon ?? 0;
  const sunDecVal = sunPosData?.dec ?? 0;
  const sunDistAU = sunPosData?.distanceAU ?? 1.0;
  const sunAngle = getCCWAngle(sunLonDeg);
  const sunDirXZ = ccwVecXZ(1, sunAngle, 0);
  const sunCollarAng = getTiltedCollarAngle(sunDirXZ);
  const sunCorridor = getSunCorridorCoords(sunDecVal, sunManualDeltaY);
  const hSun = sunCorridor.y;
  const sunOnSphereDome =
    Math.abs(sunManualDeltaY) < 4.5 && Math.abs(hSun) <= R_SPINDLE_EQUATOR - 0.02;
  const sunOnWrzeciono = !sunOnSphereDome && Math.abs(hSun) < HOURGLASS_NECK_Y - 0.05;
  const rSunOuter = getFunnelOrbitRadius('Sun', sunDecVal, hSun);
  const sunWrzecionoData = sunOnWrzeciono ? getWrzecionoPlanetPoint(sunAngle, hSun) : null;
  const sunCenterXZ = sunOnSphereDome
    ? evalSunCorridorWorld(sunLonDeg, sunDecVal, sunManualDeltaY, sunPosData?.ra)
    : sunWrzecionoData
      ? sunWrzecionoData.worldPos
      : getTiltedRingPoint(hSun, rSunOuter, sunCollarAng);

  // Rzeczywista, otwarta orbita Księżyca dla bieżącego miesiąca smoczego [☊_start .. ☊_koniec] (Meeus rozdz. 50–52 + ELP-2000/82)
  const sunTrackSegs = 180;
  const draconicTrackSegs = 192;
  const draconicLunarOrbit = getDraconicLunarOrbitEphemeris(currentDate, draconicTrackSegs);

  const evalLunarTrackWorldAtLon = (lonDeg: number): THREE.Vector3 => {
    const targetLon = ((lonDeg % 360) + 360) % 360;
    let bestSample = draconicLunarOrbit.samples[0];
    let minDiff = 999;
    for (const smp of draconicLunarOrbit.samples) {
      const diff = Math.abs(((smp.lonDeg - targetLon + 540) % 360) - 180);
      if (diff < minDiff) {
        minDiff = diff;
        bestSample = smp;
      }
    }
    return evalMoonCorridorWorld(
      bestSample.lonDeg,
      bestSample.decDeg,
      bestSample.eclLatDeg,
      moonManualDeltaY,
      bestSample.raDeg,
      bestSample.distAU
    );
  };

  // Roczny tor Słońca (1 obieg) oraz rzeczywista, niepowtarzalna orbita Księżyca dla bieżącego miesiąca smoczego (~27,212 d)
  if (showOrbitRings || showEpsilonCircle) {
    const sunTrackPts: THREE.Vector3[] = [];
    for (let i = 0; i < sunTrackSegs; i++) {
      const lonDeg = (i / sunTrackSegs) * 360;
      const decDeg = evalEclipticDecDeg(lonDeg);
      sunTrackPts.push(evalSunCorridorWorld(lonDeg, decDeg, sunManualDeltaY));
    }

    const upperMoonTrackPts: THREE.Vector3[] = [];
    const lowerMoonTrackPts: THREE.Vector3[] = [];
    for (const mSample of draconicLunarOrbit.samples) {
      const ptUpper = evalMoonCorridorWorld(
        mSample.lonDeg,
        mSample.decDeg,
        mSample.eclLatDeg,
        moonManualDeltaY,
        mSample.raDeg,
        mSample.distAU
      );
      upperMoonTrackPts.push(ptUpper);
      lowerMoonTrackPts.push(evalSubDiskPinholeMirror(ptUpper));
    }

    funnelOrbitsGroup.add(
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(sunTrackPts),
        new THREE.LineBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: selectedPlanetId === 'Sun' ? 0.96 : 0.82,
        })
      ),
      // Otwarta linia (Line zamiast LineLoop): pokazuje rzeczywistą regresję węzła ~1,44° między kolejnymi przejściami ☊!
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(upperMoonTrackPts),
        new THREE.LineBasicMaterial({
          color: 0x93c5fd,
          transparent: true,
          opacity: selectedPlanetId === 'Moon' ? 0.98 : 0.92,
        })
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(lowerMoonTrackPts),
        new THREE.LineBasicMaterial({
          color: 0x94a3b8,
          transparent: true,
          opacity: 0.46,
        })
      )
    );

    // Po kliknięciu Księżyca pokaż pełną roczną spiralę 13,42 miesiąca smoczego
    if (selectedPlanetId === 'Moon') {
      const sixHourBucket = Math.round(currentDate.getTime() / (6 * 3600 * 1000));
      const spiralKey = `${sixHourBucket}|${moonManualDeltaY.toFixed(2)}`;
      if (!cachedAnnualLunarSpiral || cachedAnnualLunarSpiral.cacheKey !== spiralKey) {
        const spiralSamples = 640;
        const halfYearMs = 182.621095 * 86400 * 1000;
        const centerMs = sixHourBucket * 6 * 3600 * 1000;
        const localOffsets: THREE.Vector3[] = [];
        for (let k = 0; k <= spiralSamples; k++) {
          const sampleMs = centerMs - halfYearMs + (k / spiralSamples) * (2 * halfYearMs);
          const st = evalMoonGeocentricEquatorialOfDate(sampleMs);
          const corrS = getLunarCorridorCoords(st.decDeg, st.eclLatDeg, moonManualDeltaY, st.distAU);
          const dirS = ccwVecXZ(1, getCCWAngle(st.raDeg), 0);
          localOffsets.push(new THREE.Vector3(dirS.x * corrS.r, corrS.y, dirS.z * corrS.r));
        }
        cachedAnnualLunarSpiral = { cacheKey: spiralKey, localOffsets };
      }

      const annualSpiralWorldPts = cachedAnnualLunarSpiral.localOffsets.map(
        (off) => new THREE.Vector3(diskCenterXZ.x + off.x, off.y, diskCenterXZ.z + off.z)
      );
      funnelOrbitsGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(annualSpiralWorldPts),
          new THREE.LineBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.32,
          })
        )
      );
    }
  }

  // Małe pętle Merkurego (r = 0,60, nachylenie 7,0°) i Wenus (r = 1,05, nachylenie 3,4°) wokół Słońca
  const buildCompanionLoopCurve = (pos: CelestialPosition) => {
    const rLoop = pos.id === 'Mercury' ? MERCURY_SUN_LOOP_RADIUS : VENUS_SUN_LOOP_RADIUS;
    const phi = computeCompanionLoopAnglePhi(
      pos.id,
      pos.lon,
      sunLonDeg,
      pos.distanceAU,
      sunDistAU,
      pos.isRetro
    );

    const rawCompH = planetHeights[pos.id] ?? DEFAULT_PLANET_HEIGHTS[pos.id] ?? SUN_EQUINOX_Y;
    const manualDeltaY = rawCompH - (DEFAULT_PLANET_HEIGHTS[pos.id] ?? SUN_EQUINOX_Y);

    const evalAt = (t: number): THREE.Vector3 =>
      evalSunCompanionLoopPoint(
        pos.id,
        t,
        sunLonDeg,
        sunCenterXZ.x,
        sunCenterXZ.y,
        sunCenterXZ.z,
        diskCenterXZ.x,
        diskCenterXZ.z,
        manualDeltaY
      );

    return { rLoop, phi, evalAt };
  };

  const timeHours = (currentDate.getTime() - 946728000000) / 3600000;
  const belt1Rot = (timeHours * 0.035) % (Math.PI * 2);
  const belt2Rot = (timeHours * 0.015) % (Math.PI * 2);

  if (showAsteroidBelts) {
    const hBelt1 = getEffectivePlanetY('Ceres');
    const rBelt1 = R_SPINDLE_THROAT;
    const b1Center = getShaftPoint(hBelt1);
    const b1Spread = Math.max(0.2, rBelt1 * 0.18);
    const b1Pos = new Float32Array(BELT1_COUNT * 3);
    for (let i = 0; i < BELT1_COUNT; i++) {
      const a = (i / BELT1_COUNT) * Math.PI * 2;
      const r = rBelt1 + BELT1_RANDOM_OFFSETS[i * 2] * b1Spread;
      b1Pos[i * 3] = r * Math.cos(a);
      b1Pos[i * 3 + 1] = BELT1_RANDOM_OFFSETS[i * 2 + 1];
      b1Pos[i * 3 + 2] = -r * Math.sin(a);
    }
    const b1Geo = new THREE.BufferGeometry();
    b1Geo.setAttribute('position', new THREE.BufferAttribute(b1Pos, 3));
    const b1Pts = new THREE.Points(
      b1Geo,
      new THREE.PointsMaterial({ color: 0xf59e0b, size: 0.13, transparent: true, opacity: 0.88 })
    );
    b1Pts.position.copy(b1Center);
    b1Pts.quaternion.copy(tiltQuat);
    b1Pts.rotateY(belt1Rot);
    planetsGroup.add(b1Pts);

    // Złoty pierścień osiowego przekaźnika Ceres wewnątrz zacisku Pasa Planetoid (pochylany z wrzecionem)
    const ceresRelayRing = new THREE.Mesh(
      new THREE.RingGeometry(R_CERES_PINCH_ORBIT - 0.025, R_CERES_PINCH_ORBIT + 0.025, 48).rotateX(
        -Math.PI / 2
      ),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ceresRelayRing.position.copy(b1Center);
    ceresRelayRing.quaternion.copy(tiltQuat);
    planetsGroup.add(ceresRelayRing);

    const hBelt1Lower = -Math.abs(hBelt1);
    const b1LowerCenter = getShaftPoint(hBelt1Lower);
    const b1LowerGeo = new THREE.BufferGeometry();
    b1LowerGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b1Pos), 3));
    const b1LowerPts = new THREE.Points(
      b1LowerGeo,
      new THREE.PointsMaterial({ color: 0xf59e0b, size: 0.13, transparent: true, opacity: 0.84 })
    );
    b1LowerPts.position.copy(b1LowerCenter);
    b1LowerPts.quaternion.copy(tiltQuat);
    b1LowerPts.rotateY(belt1Rot);
    planetsGroup.add(b1LowerPts);

    // Pas Kuipera dokładnie na szczytowym grzbiecie korony ostatniego fioletowego torusa (y = 22,2533, r = 13,7533 = 8,50 · φ):
    const hBelt2 = PURPLE_ERGO_RTUBE;
    const rBelt2 = PURPLE_ERGO_RC;
    const b2Center = getShaftPoint(hBelt2);
    const b2Spread = Math.max(0.22, rBelt2 * 0.1);
    const b2Pos = new Float32Array(BELT2_COUNT * 3);
    for (let i = 0; i < BELT2_COUNT; i++) {
      const a = (i / BELT2_COUNT) * Math.PI * 2;
      const r = rBelt2 + BELT2_RANDOM_OFFSETS[i * 2] * b2Spread;
      b2Pos[i * 3] = r * Math.cos(a);
      b2Pos[i * 3 + 1] = BELT2_RANDOM_OFFSETS[i * 2 + 1];
      b2Pos[i * 3 + 2] = -r * Math.sin(a);
    }
    const b2Geo = new THREE.BufferGeometry();
    b2Geo.setAttribute('position', new THREE.BufferAttribute(b2Pos, 3));
    const b2Pts = new THREE.Points(
      b2Geo,
      new THREE.PointsMaterial({ color: 0x38bdf8, size: 0.14, transparent: true, opacity: 0.8 })
    );
    b2Pts.position.copy(b2Center);
    b2Pts.quaternion.copy(tiltQuat);
    b2Pts.rotateY(belt2Rot);
    planetsGroup.add(b2Pts);
  }

  // Helikalne żebra górnego i dolnego leja (±15,00 <-> ±20,40) ze skrętem Coriolisa frame.kerrHelicalTwistRad:
  if (showOrbitRings) {
    const ribCount = 12;
    const hornSegs = 22;
    for (let k = 0; k < ribCount; k++) {
      const aRibBase =
        cusps && cusps.length === 12
          ? getCCWAngle(cusps[k].lon)
          : (k / ribCount) * Math.PI * 2;
      const isMeridianAxis = k === 3 || k === 9;
      const isHorizonAxis = k === 0 || k === 6;
      const ribColor = isMeridianAxis ? 0xfacc15 : 0x38bdf8;
      const ribOpacity = isMeridianAxis ? 0.4 : isHorizonAxis ? 0.3 : 0.2;

      const topHornPts: THREE.Vector3[] = [];
      const botHornPts: THREE.Vector3[] = [];
      for (let s = 0; s <= hornSegs; s++) {
        const u = s / hornSegs;
        // Skrętność wirowa typu Coriolisa: +CCW na Północy, 0° na Równiku, -CW na Południu:
        const twistOffset = frame.kerrHelicalTwistRad * u;
        // Dokładny łuk po powierzchni ostatniego fioletowego torusa od gardzieli (±17,49) przez koronę (±22,25) do kołnierza hiperboli (±22,13, r = 16,12):
        const arch = evalPurpleChaliceToHyperbolaArch(u);
        topHornPts.push(getTiltedRingPoint(arch.yAbs, arch.r, aRibBase + twistOffset));
        botHornPts.push(getTiltedRingPoint(-arch.yAbs, arch.r, aRibBase - twistOffset));
      }

      funnelOrbitsGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(topHornPts),
          new THREE.LineBasicMaterial({ color: ribColor, transparent: true, opacity: ribOpacity })
        ),
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(botHornPts),
          new THREE.LineBasicMaterial({ color: ribColor, transparent: true, opacity: ribOpacity })
        )
      );
    }
  }

  let northNodeWorldPos: THREE.Vector3 | null = null;
  let southNodeWorldPos: THREE.Vector3 | null = null;
  let southNodeEntryData: CelestialPosition | null = null;
  let moonWorldPos: THREE.Vector3 | null = null;
  let moonPosEntryData: CelestialPosition | null = null;
  let lilithWorldPos: THREE.Vector3 | undefined;
  let selenaWorldPos: THREE.Vector3 | undefined;
  const planetWorldPositions: Record<string, THREE.Vector3> = {};

  for (const pos of positions) {
    if (['Asc', 'MC', 'Vertex', 'Priapus'].includes(pos.id)) continue;
    const bodyEqRaDeg = pos.ra ?? eclipticToEquatorialRaDeg(pos.lon, pos.eclLat ?? 0);
    const pEqAngle = getCCWAngle(bodyEqRaDeg);
    const pEqDirXZ = ccwVecXZ(1, pEqAngle, 0);
    const pCollarAng = getTiltedCollarAngle(pEqDirXZ);
    const isSelected = selectedPlanetId === pos.id;
    const isSun = pos.id === 'Sun';
    const isMoon = pos.id === 'Moon';
    const isCompanion = isSunCompanionBody(pos.id);
    const isHermeticLot = pos.id === 'Fortuna' || pos.id === 'Spirit';
    const planetY = isSun ? hSun : getEffectivePlanetY(pos.id, pos.dec ?? 0, pos.eclLat);
    const isFlatOnDisk = isHermeticLot && Math.abs(planetY) < 0.08;

    const bodyDomeRadius = getDomeRadiusForBody(pos.id);
    const onSphereDome =
      !isCompanion &&
      isSphereDomeBody(pos.id) &&
      Math.abs(planetY) <= bodyDomeRadius - 0.02;
    const isOnWrzeciono =
      !onSphereDome &&
      !isCompanion &&
      pos.id !== 'Ceres' &&
      Math.abs(planetY) < HOURGLASS_NECK_Y - 0.05;

    let companionCurve: ReturnType<typeof buildCompanionLoopCurve> | null = null;
    let vPos: THREE.Vector3;

    if (isFlatOnDisk) {
      // Punkt Szczęścia (Fortuna ⊗) oraz Punkt Ducha (⦶) spoczywają bezpośrednio na płaskiej tarczy wokół dysku (Koło 1, y = 0):
      vPos = ccwVecXZ(GYRO_RING1_MID_R, pEqAngle, AST_PLANE_Y + 0.08);
    } else if (isCompanion) {
      companionCurve = buildCompanionLoopCurve(pos);
      vPos = companionCurve.evalAt(companionCurve.phi);
    } else if (onSphereDome) {
      if (isSun) {
        vPos = sunCenterXZ.clone();
      } else if (isMoon) {
        vPos = evalMoonCorridorWorld(
          pos.lon,
          pos.dec ?? 0,
          pos.eclLat,
          moonManualDeltaY,
          pos.ra,
          pos.distanceAU
        );
      } else if (pos.id === 'Node') {
        const nodeRa = pos.ra ?? eclipticToEquatorialRaDeg(pos.lon, 0);
        const nodeDistAU = draconicLunarOrbit.evalDistanceAtRaDec(nodeRa, pos.dec ?? 0);
        vPos = evalMoonCorridorWorld(
          pos.lon,
          pos.dec ?? 0,
          0,
          nodeManualDeltaY,
          nodeRa,
          nodeDistAU
        );
      } else if (pos.id === 'SouthNode') {
        const mirrorRa =
          pos.ra !== undefined
            ? (pos.ra + 180) % 360
            : eclipticToEquatorialRaDeg((pos.lon + 180) % 360, 0);
        const mirrorDec = -(pos.dec ?? 0);
        const mirrorDistAU = draconicLunarOrbit.evalDistanceAtRaDec(mirrorRa, mirrorDec);
        const mirrorUpper = evalMoonCorridorWorld(
          (pos.lon + 180) % 360,
          mirrorDec,
          0,
          0,
          mirrorRa,
          mirrorDistAU
        );
        vPos = evalSubDiskPinholeMirror(mirrorUpper);
        vPos.y += southNodeManualDeltaY;
      } else if (pos.id === 'Lilith') {
        vPos = evalLilithCorridorWorld(
          pos.lon,
          pos.dec ?? evalEclipticDecDeg(pos.lon),
          lilithManualDeltaY,
          pos.ra
        );
      } else if (pos.id === 'TrueLilith') {
        vPos = evalLilithCorridorWorld(
          pos.lon,
          pos.dec ?? evalEclipticDecDeg(pos.lon),
          lilithManualDeltaY,
          pos.ra
        );
      } else if (pos.id === 'Selena') {
        vPos = evalLilithCorridorWorld(
          pos.lon,
          pos.dec ?? evalEclipticDecDeg(pos.lon),
          selenaManualDeltaY,
          pos.ra
        );
      } else {
        vPos = evalSpherePointInObserverPlane(pEqDirXZ, planetY, bodyDomeRadius);
      }
    } else if (
      showOuterRetrogradeLoops &&
      isOuterRetrogradeBodyId(pos.id) &&
      pos.distanceAU !== undefined
    ) {
      const synCoords = computeOuterPlanetSynodicFunnelCoords({
        bodyId: pos.id,
        lonDeg: pos.lon,
        decDeg: pos.dec ?? 0,
        eclLatDeg: pos.eclLat,
        distanceAU: pos.distanceAU,
        sunLonDeg,
        sunDistAU,
        rawHeightOverride: planetHeights[pos.id] ?? DEFAULT_PLANET_HEIGHTS[pos.id],
      });
      vPos = mapCachedTrailPtToShearedVortex(
        synCoords.worldOffsetFromDiskCenter,
        frame.observerAxisUnit
      );
    } else if (isOnWrzeciono) {
      const rWrzeciono = getFunnelOrbitRadius(pos.id, 0, planetY);
      vPos = getTiltedRingPoint(planetY, rWrzeciono, getCCWAngle(pos.lon));
    } else {
      const rOrbit =
        pos.id === 'Ceres'
          ? R_CERES_PINCH_ORBIT
          : getFunnelOrbitRadius(pos.id, 0, planetY);
      vPos = getTiltedRingPoint(planetY, rOrbit, getCCWAngle(pos.lon));
    }

    planetWorldPositions[pos.id] = vPos.clone();
    if (pos.id === 'Node') northNodeWorldPos = vPos.clone();
    if (pos.id === 'SouthNode') {
      southNodeWorldPos = vPos.clone();
      southNodeEntryData = pos;
    }
    if (pos.id === 'Moon') {
      moonWorldPos = vPos.clone();
      moonPosEntryData = pos;
    }
    if (pos.id === 'Lilith') {
      lilithWorldPos = vPos.clone();
      (planetsGroup.userData as Record<string, THREE.Vector3>).lilithPos = lilithWorldPos.clone();
    }
    if (pos.id === 'Selena') {
      selenaWorldPos = vPos.clone();
      (planetsGroup.userData as Record<string, THREE.Vector3>).selenaPos = selenaWorldPos.clone();
    }

    const shouldDrawCompanionLoop =
      isCompanion && companionCurve !== null && showPlanets && (showOrbitRings || showEpsilonCircle);
    if (shouldDrawCompanionLoop && companionCurve) {
      const loopPts: THREE.Vector3[] = [];
      for (let i = 0; i < 96; i++) {
        const t = (i / 96) * Math.PI * 2;
        loopPts.push(companionCurve.evalAt(t));
      }
      funnelOrbitsGroup.add(
        new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints(loopPts),
          new THREE.LineBasicMaterial({
            color: new THREE.Color(pos.color),
            transparent: true,
            opacity: isSelected ? 0.95 : 0.72,
          })
        )
      );
    } else if (
      showOrbitRings &&
      !isFlatOnDisk &&
      !isCompanion &&
      !isLilithDomeBody(pos.id) &&
      pos.id !== 'Sun' &&
      pos.id !== 'Moon' &&
      pos.id !== 'Node' &&
      pos.id !== 'SouthNode'
    ) {
      // Współosiowy, idealnie płaski okrąg równoleżnikowy leżący bezpośrednio na ścianie fioletowego torusa / hiperboli (prostopadły do osi wiru):
      const ringPts: THREE.Vector3[] = [];
      const loopSegs = 128;
      const rConstRing =
        pos.id === 'Ceres'
          ? R_CERES_PINCH_ORBIT
          : getFunnelOrbitRadius(pos.id, 0, planetY);
      for (let i = 0; i < loopSegs; i++) {
        const lonDeg = (i / loopSegs) * 360;
        const angLoop = getCCWAngle(lonDeg);
        ringPts.push(getTiltedRingPoint(planetY, rConstRing, angLoop));
      }
      funnelOrbitsGroup.add(
        new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints(ringPts),
          new THREE.LineBasicMaterial({
            color: new THREE.Color(pos.color),
            transparent: true,
            opacity: isSelected ? 0.95 : 0.48,
          })
        )
      );
    }

    if (showPlanets) {
      const pGroup = new THREE.Group();
      pGroup.position.copy(vPos);

      const bodySphereRadius =
        pos.id === 'Mercury' ? 0.18 : pos.id === 'Venus' ? 0.2 : UNIFORM_PLANET_RADIUS;
      const sphereMesh = new THREE.Mesh(
        new THREE.SphereGeometry(bodySphereRadius, 24, 24),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(pos.color),
          emissive: new THREE.Color(pos.color),
          emissiveIntensity: isSun ? 1.15 : isMoon ? 0.35 : 0.5,
          transparent: true,
          opacity: isSun ? 0.78 : isMoon ? 0.24 : 0.55,
        })
      );
      pGroup.add(sphereMesh);

      // Widoczna Tarcza Słońca oraz Tarcza Księżyca z rzeczywistą fazą
      if (isSun && onSphereDome) {
        const sunOutNormal = vPos.clone().sub(sphereCenterXZ).normalize();
        const discQuat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 0, 1),
          sunOutNormal
        );
        const solarDiscMesh = new THREE.Mesh(
          new THREE.CircleGeometry(0.28, 40),
          new THREE.MeshBasicMaterial({
            color: 0xfef08a,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        solarDiscMesh.quaternion.copy(discQuat);

        const solarRimMesh = new THREE.Mesh(
          new THREE.RingGeometry(0.265, 0.325, 44),
          new THREE.MeshBasicMaterial({
            color: 0xf59e0b,
            transparent: true,
            opacity: 0.94,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        solarRimMesh.quaternion.copy(discQuat);
        pGroup.add(solarDiscMesh, solarRimMesh);
      } else if (isMoon && onSphereDome) {
        const moonOutNormal = vPos.clone().sub(sphereCenterXZ).normalize();
        const toSunVec = sunCenterXZ.clone().sub(vPos);
        const tanToSun = toSunVec.addScaledVector(moonOutNormal, -toSunVec.dot(moonOutNormal));
        if (tanToSun.lengthSq() < 1e-6) {
          tanToSun.set(1, 0, 0).addScaledVector(moonOutNormal, -moonOutNormal.x);
        }
        tanToSun.normalize();
        const tanBi = new THREE.Vector3().crossVectors(moonOutNormal, tanToSun).normalize();
        const moonBasisMat = new THREE.Matrix4().makeBasis(tanToSun, tanBi, moonOutNormal);

        const lunarDiscMesh = new THREE.Mesh(
          new THREE.CircleGeometry(0.29, 40),
          new THREE.MeshBasicMaterial({
            map: getLunarPhaseDiscTexture(pos.illumFraction ?? 0.5),
            transparent: true,
            opacity: 0.96,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        lunarDiscMesh.quaternion.setFromRotationMatrix(moonBasisMat);

        const lunarRimMesh = new THREE.Mesh(
          new THREE.RingGeometry(0.28, 0.325, 44),
          new THREE.MeshBasicMaterial({
            color: 0xbae6fd,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        lunarRimMesh.quaternion.setFromRotationMatrix(moonBasisMat);
        pGroup.add(lunarDiscMesh, lunarRimMesh);
      }

      const sym = PLANET_METADATA[pos.id]?.symbol || pos.symbol || pos.name[0];
      pGroup.add(createInnerSphereSymbolSprite(pos.id, sym, pos.color, pos.isRetro));
      if (showPlanetLabels) {
        const labelNamePl = pos.id === 'TrueLilith' ? 'Prawdziwa Lilith' : pos.name;
        const lbl = createCompactNameSprite(labelNamePl, pos.color, pos.isRetro);
        lbl.position.set(0, UNIFORM_PLANET_RADIUS + 0.36, 0);
        pGroup.add(lbl);
      }
      planetsGroup.add(pGroup);
      clickablePlanets.push({ id: pos.id, mesh: sphereMesh });
    }

    if (isSun && sunLight) {
      sunLight.position.copy(sunCenterXZ);
    }
  }

  const diskCenterOrigin = new THREE.Vector3(diskCenterXZ.x, yOkoPolnocy, diskCenterXZ.z);

  // Dane fazowe dla układu poddyskowego
  const sunEntryForEngine = positions.find((p) => p.id === 'Sun');
  const moonEntryForEngine = positions.find((p) => p.id === 'Moon');
  const northNodeEntryForEngine = positions.find((p) => p.id === 'Node');
  const lilithEntryForEngine = positions.find((p) => p.id === 'Lilith');
  const priapusEntryForEngine = positions.find((p) => p.id === 'Priapus');

  const sunLonForEngine = sunEntryForEngine?.lon ?? 0;
  const moonLonForEngine = moonEntryForEngine?.lon ?? 0;
  const lunarPhaseAngleDegForEngine =
    (((moonLonForEngine - sunLonForEngine) % 360) + 360) % 360;
  const lunarPhaseRadForEngine = (lunarPhaseAngleDegForEngine * Math.PI) / 180;
  const northNodeLonForEngine = northNodeEntryForEngine?.lon ?? 0;
  const nodeAngleCCWForEngine = getCCWAngle(northNodeLonForEngine);
  const lilithLonForEngine = lilithEntryForEngine?.lon ?? 0;
  const priapusLonForEngine = priapusEntryForEngine?.lon ?? 0;

  // 7-letnia asymetryczna pulsacja pionowa kroplowego Serca Ziemi sterowana kątem Priapusa
  const priapusDeltaY7 = computePriapus7YearVerticalOffset(priapusLonForEngine);

  const subCoreBaseCenter =
    lilithWorldPos && selenaWorldPos
      ? lilithWorldPos.clone().add(selenaWorldPos).multiplyScalar(0.5)
      : new THREE.Vector3(
          diskCenterXZ.x,
          klepsydraPodDyskowa.yPulsarCentralny + lilithManualDeltaY,
          diskCenterXZ.z
        );
  const subCoreCenter = new THREE.Vector3(
    subCoreBaseCenter.x,
    subCoreBaseCenter.y + priapusDeltaY7,
    subCoreBaseCenter.z
  );

  planetWorldPositions.Priapus = subCoreCenter.clone();

  // Roczna epitrochoida Merkurego (3 pętle retrogradacji co ~120°) i rozeta Wenus wokół Słońca w górnym torusie
  if (showUpperWankelTrace) {
    const mercManualDeltaY =
      (planetHeights.Mercury ?? DEFAULT_PLANET_HEIGHTS.Mercury ?? SUN_EQUINOX_Y) -
      (DEFAULT_PLANET_HEIGHTS.Mercury ?? SUN_EQUINOX_Y);
    const venManualDeltaY =
      (planetHeights.Venus ?? DEFAULT_PLANET_HEIGHTS.Venus ?? SUN_EQUINOX_Y) -
      (DEFAULT_PLANET_HEIGHTS.Venus ?? SUN_EQUINOX_Y);

    const upperSolarTraceGroup = buildUpperMercuryEpitrochoidAndVenusRosette3D({
      currentDate,
      diskCenterXZ,
      sunManualDeltaY,
      mercuryManualDeltaY: mercManualDeltaY,
      venusManualDeltaY: venManualDeltaY,
    });
    funnelOrbitsGroup.add(upperSolarTraceGroup);
  }

  // F7: Przestrzenne pętle opozycji i retrogradacji planet zewnętrznych na ścianie pochylanego leja (w centrum 0, 0, 0)
  if (showOuterRetrogradeLoops) {
    const outerRetroGroup = buildOuterPlanetRetrogradeLoops3D({
      currentDate,
      diskCenterXZ: new THREE.Vector3(0, 0, 0),
      planetHeights,
      selectedPlanetId,
      observerAxisUnit: frame.observerAxisUnit,
      includeLowerConjugateWave: true,
      includeEventHorizonProjection: Boolean(
        selectedPlanetId && isOuterRetrogradeBodyId(selectedPlanetId)
      ),
    });
    funnelOrbitsGroup.add(outerRetroGroup);
  }

  // Symetryczny układ poddyskowy wokół kroplowego rdzenia P3
  if ((showPlanets || showSubDiskEngine) && lilithWorldPos && selenaWorldPos) {
    const isCoreSelected =
      selectedPlanetId === 'Priapus' ||
      selectedPlanetId === 'Lilith' ||
      selectedPlanetId === 'Selena';

    const subLoopPts: THREE.Vector3[] = [];
    const subLoopSegs = 144;
    for (let i = 0; i < subLoopSegs; i++) {
      const lonDeg = (i / subLoopSegs) * 360;
      const decLoop = evalEclipticDecDeg(lonDeg);
      subLoopPts.push(evalLilithCorridorWorld(lonDeg, decLoop, lilithManualDeltaY));
    }
    const subLoopGeo = new THREE.BufferGeometry().setFromPoints(subLoopPts);
    funnelOrbitsGroup.add(
      new THREE.LineLoop(
        subLoopGeo,
        new THREE.LineBasicMaterial({
          color: 0xe879f9,
          transparent: true,
          opacity: isCoreSelected ? 0.94 : 0.68,
        })
      )
    );
    const subLoopXray = new THREE.LineLoop(
      subLoopGeo.clone(),
      new THREE.LineBasicMaterial({
        color: 0xf472b6,
        transparent: true,
        opacity: isCoreSelected ? 0.38 : 0.18,
        depthTest: false,
        depthWrite: false,
      })
    );
    subLoopXray.renderOrder = 11;
    funnelOrbitsGroup.add(subLoopXray);

    const upperSouthGatePos = southNodeEntryData
      ? evalMoonCorridorWorld(
          southNodeEntryData.lon,
          southNodeEntryData.dec ?? 0,
          0,
          moonManualDeltaY
        )
      : undefined;

    const diskUndersideAtPillarsY = obliczYGornejMisy(3.15) - 0.11;

    const subDiskSystem = buildSubDiskNodalRosetteAndCore3D({
      diskCenterXZ,
      diskCenterOrigin,
      holeRadius: DISK_HOLE_RADIUS,
      diskUndersideY: diskUndersideAtPillarsY,
      subCoreCenter,
      yPulsarBazowy: subCoreBaseCenter.y,
      obliczYGornejMisy,
      lilithWorldPos,
      selenaWorldPos,
      northNodeWorldPos: northNodeWorldPos ?? undefined,
      southNodeWorldPos: southNodeWorldPos ?? undefined,
      upperSouthGatePos,
      priapusLonDeg: priapusLonForEngine,
      nodeAngleCCW: nodeAngleCCWForEngine,
      lunarPhaseAngleDeg: lunarPhaseAngleDegForEngine,
      sunLonDeg: sunLonForEngine,
      northNodeLonDeg: northNodeLonForEngine,
      lilithLonDeg: lilithLonForEngine,
      moonLonDeg: moonLonForEngine,
      showSubDiskEngine,
      isSelected: isCoreSelected,
    });

    if (showPlanetLabels) {
      const coreLbl = createCompactNameSprite('⯟ SERCE ZIEMI · PRIAPUS', '#ffffff');
      coreLbl.position.set(0, -1.26, 0);
      coreLbl.scale.multiplyScalar(0.82);
      subDiskSystem.heartGroup.add(coreLbl);
    }

    planetsGroup.add(subDiskSystem.heartGroup);
    funnelOrbitsGroup.add(subDiskSystem.structureGroup);
    clickablePlanets.push({ id: 'Priapus', mesh: subDiskSystem.coreDropletMesh });
  }

  // Lustrzane źródło Księżyca pod dyskiem oraz przerywana wiązka projekcyjna przez Oko Północy
  if (showPlanets && moonWorldPos) {
    const subDiskMoonPos = evalSubDiskPinholeMirror(moonWorldPos);
    const subMoonGroup = new THREE.Group();
    subMoonGroup.position.copy(subDiskMoonPos);

    const subMoonSphere = new THREE.Mesh(
      new THREE.SphereGeometry(UNIFORM_PLANET_RADIUS * 0.96, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        emissive: 0x334155,
        emissiveIntensity: 0.45,
        metalness: 0.65,
        roughness: 0.35,
        transparent: true,
        opacity: 0.62,
      })
    );
    const subMoonHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.27, 0.33, 36),
      new THREE.MeshBasicMaterial({
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    subMoonHalo.lookAt(sphereCenterXZ.clone().sub(subDiskMoonPos));
    subMoonGroup.add(subMoonSphere, subMoonHalo);

    if (showPlanetLabels) {
      const subLbl = createCompactNameSprite(
        '☽ Źródło',
        '#cbd5e1',
        moonPosEntryData?.isRetro ?? false
      );
      subLbl.position.set(0, -(UNIFORM_PLANET_RADIUS + 0.36), 0);
      subLbl.scale.multiplyScalar(0.84);
      subMoonGroup.add(subLbl);
    }
    planetsGroup.add(subMoonGroup);

    if (showMoonProjectionBeam) {
      const projBeamLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          subDiskMoonPos,
          diskCenterOrigin,
          moonWorldPos,
        ]),
        new THREE.LineDashedMaterial({
          color: 0xbae6fd,
          dashSize: 0.24,
          gapSize: 0.18,
          transparent: true,
          opacity: 0.78,
        })
      );
      projBeamLine.computeLineDistances();
      funnelOrbitsGroup.add(projBeamLine);

      const pinholeRing = new THREE.Mesh(
        new THREE.RingGeometry(0.11, 0.18, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0xbae6fd,
          transparent: true,
          opacity: 0.76,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      pinholeRing.position.set(diskCenterXZ.x, yOkoPolnocy + AST_PLANE_Y, diskCenterXZ.z);
      funnelOrbitsGroup.add(pinholeRing);
    }
  }

  return {
    sunPosData,
    sunLonDeg,
    sunDecVal,
    sunManualDeltaY,
    sunOnSphereDome,
    sunCenterXZ,
    moonWorldPos,
    lilithWorldPos,
    selenaWorldPos,
    subCoreCenter,
    planetWorldPositions,
    lunarPhaseRadForEngine,
    evalEclipticDecDeg,
    evalSunCorridorWorld,
    evalLunarTrackWorldAtLon,
  };
}
