import * as THREE from 'three';
import {
  EARTH_POLAR_RADIUS_KM,
  EARTH_RADIUS_KM,
  EclipsePhysicsConfig,
  PURE_BARE_PHYSICS_CONFIG,
  computeEphemerisSnapshot,
  resolveActiveRadiiFromConfig,
} from '../../astronomia/efemerydy';

/**
 * Pełna mapa przebiegu pojedynczego zaćmienia Słońca na trójwymiarowym globie Ziemi (w układzie stałym Ziemi).
 * Wyliczana w 100% z czystej geometrii trzech brył (Słońce, Księżyc, spłaszczona elipsoida Ziemi)
 * dla aktywnego zestawu parametrów w `physicsConfig` — bez żadnych ukrytych poprawek i bez doginania do katalogów.
 *
 * Zawiera:
 * 1. Pełną zewnętrzną obwiednię półcienia (granica 0% zakrycia nad horyzontem),
 * 2. Boczne pętle wschodu i zachodu zaćmienia na horyzoncie (pomarańczowe pętle P1/P4 oraz niebieskie łuki maksimum na horyzoncie),
 * 3. Żółte izolinie maksymalnego zakrycia powierzchni tarczy Słońca: 20%, 40%, 60%, 80% z podpisami,
 * 4. Zielone linie godzin lokalnego maksimum co 30 minut czasu uniwersalnego (UTC) z podpisami godzinowymi,
 * 5. Czerwony pas fazy centralnej (całkowitej lub obrączkowej) z półprzezroczystym wypełnieniem oraz żółtymi owalami chwilowej plamy cienia co 30 minut.
 */

export interface GlobeEclipseLabelAnchor {
  text: string;
  color: string;
  posEcefEr: THREE.Vector3;
  normalEcef: THREE.Vector3;
  tangentEcef: THREE.Vector3;
}

export interface FullEclipseGlobeEnvelopeData {
  hasEclipseOnGlobe: boolean;
  isCentralOnGlobe: boolean;
  isTotalCentral: boolean;
  /** Zewnętrzna granica półcienia (0%) — lista segmentów [A0, A1, B0, B1, ...] w jednostkach R_E (układ ECEF) */
  outerLimitSegmentsEr: Float32Array;
  /** Pomarańczowe pętle początku i końca zaćmienia o wschodzie i zachodzie Słońca */
  horizonContactPolylinesEr: THREE.Vector3[][];
  /** Niebieskie krzywe maksimum zaćmienia przypadającego dokładnie na wschód lub zachód Słońca */
  horizonMaxPolylinesEr: THREE.Vector3[][];
  /** Żółte izolinie maksymalnego zakrycia 20%, 40%, 60%, 80% */
  obscurationContours: Array<{
    percent: number;
    segmentsEr: Float32Array;
  }>;
  /** Zielone linie czasu lokalnego maksimum co 30 minut UTC */
  isoTimeContours: Array<{
    utcLabel: string;
    segmentsEr: Float32Array;
  }>;
  /** Czerwone granice pasa centralnego (całkowitego / obrączkowego) */
  centralBorderSegmentsEr: Float32Array;
  /** Trójkąty wypełnienia czerwonego pasa centralnego na globie */
  centralFillTrianglesEr: Float32Array;
  /** Żółte owale chwilowego cienia centralnego co 30 minut UTC */
  halfHourUmbraLoopsEr: Array<{
    utcLabel: string;
    segmentsEr: Float32Array;
  }>;
  /** Kotwice płaskich napisów na powierzchni globu (20%..80% oraz godziny UTC) */
  labels: GlobeEclipseLabelAnchor[];
}

interface EllipsoidMeshCache {
  vertexCount: number;
  posEcefKm: Float64Array;
  normEcef: Float64Array;
  renderPosEr: Float32Array;
  triangles: Uint32Array;
}

let cachedGeodesicEllipsoid: EllipsoidMeshCache | null = null;

/**
 * Buduje jednorodną siatkę trójkątów na spłaszczonej elipsoidzie Ziemi z podziału dwudziestościanu.
 * Brak osobliwości na Biegunie Północnym i Południowym oraz brak szwu na południku ±180°.
 */
function getGeodesicEllipsoidMesh(detail = 38): EllipsoidMeshCache {
  if (cachedGeodesicEllipsoid) return cachedGeodesicEllipsoid;

  const A = EARTH_RADIUS_KM;
  const B = EARTH_POLAR_RADIUS_KM;
  const rawGeo = new THREE.IcosahedronGeometry(1.0, detail);
  const rawPos = rawGeo.getAttribute('position') as THREE.BufferAttribute;

  // Spawanie wierzchołków dwudziestościanu po zaokrąglonych współrzędnych sferycznych
  const quant = 1e5;
  const vertMap = new Map<string, number>();
  const uniqueUnit: number[] = [];
  const triCount = rawPos.count / 3;
  const triangles = new Uint32Array(triCount * 3);

  for (let i = 0; i < rawPos.count; i++) {
    const ux = rawPos.getX(i);
    const uy = rawPos.getY(i);
    const uz = rawPos.getZ(i);
    const len = Math.hypot(ux, uy, uz) || 1.0;
    const nx = ux / len;
    const ny = uy / len;
    const nz = uz / len;
    const key = `${Math.round(nx * quant)}_${Math.round(ny * quant)}_${Math.round(nz * quant)}`;
    let idx = vertMap.get(key);
    if (idx === undefined) {
      idx = uniqueUnit.length / 3;
      vertMap.set(key, idx);
      uniqueUnit.push(nx, ny, nz);
    }
    triangles[i] = idx;
  }
  rawGeo.dispose();

  const vertexCount = uniqueUnit.length / 3;
  const posEcefKm = new Float64Array(vertexCount * 3);
  const normEcef = new Float64Array(vertexCount * 3);
  const renderPosEr = new Float32Array(vertexCount * 3);
  const surfaceLift = 1.0034;

  for (let v = 0; v < vertexCount; v++) {
    const ux = uniqueUnit[v * 3];
    const uy = uniqueUnit[v * 3 + 1];
    const uz = uniqueUnit[v * 3 + 2];

    const px = ux * A;
    const py = uy * B;
    const pz = uz * A;
    posEcefKm[v * 3] = px;
    posEcefKm[v * 3 + 1] = py;
    posEcefKm[v * 3 + 2] = pz;

    const gx = px / (A * A);
    const gy = py / (B * B);
    const gz = pz / (A * A);
    const gLen = Math.hypot(gx, gy, gz) || 1.0;
    normEcef[v * 3] = gx / gLen;
    normEcef[v * 3 + 1] = gy / gLen;
    normEcef[v * 3 + 2] = gz / gLen;

    renderPosEr[v * 3] = (px / EARTH_RADIUS_KM) * surfaceLift;
    renderPosEr[v * 3 + 1] = (py / EARTH_RADIUS_KM) * surfaceLift;
    renderPosEr[v * 3 + 2] = (pz / EARTH_RADIUS_KM) * surfaceLift;
  }

  cachedGeodesicEllipsoid = {
    vertexCount,
    posEcefKm,
    normEcef,
    renderPosEr,
    triangles,
  };
  return cachedGeodesicEllipsoid;
}

/**
 * Oblicza ułamek powierzchniowego zakrycia tarczy Słońca (0..1) — dokładnie ten sam rachunek przecięcia
 * dwóch kręgów kątowych co w programie cieniującym globu Ziemi (`cieniowanieZacmieniaZiemi.ts`).
 */
function computeSolarDiskObscurationExact(rS: number, rM: number, sep: number): number {
  if (sep >= rS + rM) return 0.0;
  if (sep <= Math.abs(rM - rS)) {
    if (rM >= rS) return 1.0;
    return (rM * rM) / Math.max(1e-12, rS * rS);
  }
  const rS2 = rS * rS;
  const rM2 = rM * rM;
  const cosAlpha = Math.max(-1.0, Math.min(1.0, (sep * sep + rS2 - rM2) / (2.0 * sep * rS)));
  const cosBeta = Math.max(-1.0, Math.min(1.0, (sep * sep + rM2 - rS2) / (2.0 * sep * rM)));
  const alpha = Math.acos(cosAlpha);
  const beta = Math.acos(cosBeta);
  const term = Math.max(
    0.0,
    (-sep + rS + rM) * (sep + rS - rM) * (sep - rS + rM) * (sep + rS + rM)
  );
  const overlapArea = rS2 * alpha + rM2 * beta - 0.5 * Math.sqrt(term);
  const sunArea = Math.PI * rS2;
  return Math.max(0.0, Math.min(1.0, overlapArea / sunArea));
}

function eqSceneKmToEcefTuple(
  vecEqKm: THREE.Vector3,
  gmstRad: number
): [number, number, number] {
  const cosG = Math.cos(gmstRad);
  const sinG = Math.sin(gmstRad);
  return [
    vecEqKm.x * cosG - vecEqKm.z * sinG,
    vecEqKm.y,
    vecEqKm.x * sinG + vecEqKm.z * cosG,
  ];
}

/**
 * Wyciąga odcinki izolinii `field = level` na siatce trójkątów (opcjonalnie z maską widoczności wierzchołków).
 */
function extractTriangleIsolineSegments(
  mesh: EllipsoidMeshCache,
  field: Float64Array,
  level: number,
  validMask?: Uint8Array
): { segmentsEr: Float32Array; midAnchorIdx: number } {
  const { triangles, renderPosEr } = mesh;
  const out: number[] = [];
  const triCount = triangles.length / 3;

  const pushInterp = (iA: number, iB: number, vA: number, vB: number) => {
    const denom = vB - vA;
    const t = Math.abs(denom) > 1e-12 ? Math.max(0.0, Math.min(1.0, (level - vA) / denom)) : 0.5;
    const ax = renderPosEr[iA * 3];
    const ay = renderPosEr[iA * 3 + 1];
    const az = renderPosEr[iA * 3 + 2];
    const bx = renderPosEr[iB * 3];
    const by = renderPosEr[iB * 3 + 1];
    const bz = renderPosEr[iB * 3 + 2];
    let px = ax + (bx - ax) * t;
    let py = ay + (by - ay) * t;
    let pz = az + (bz - az) * t;
    // Dosunięcie z powrotem na łuk elipsoidy, aby uniknąć cięciw wewnątrz bryły
    const polScale = EARTH_POLAR_RADIUS_KM / EARTH_RADIUS_KM;
    const ellNorm = Math.hypot(px, py / polScale, pz) || 1.0;
    const targetScale = 1.0035 / ellNorm;
    px *= targetScale;
    py *= targetScale;
    pz *= targetScale;
    out.push(px, py, pz);
  };

  for (let t = 0; t < triCount; t++) {
    const i0 = triangles[t * 3];
    const i1 = triangles[t * 3 + 1];
    const i2 = triangles[t * 3 + 2];
    if (validMask && (!validMask[i0] || !validMask[i1] || !validMask[i2])) {
      continue;
    }
    const v0 = field[i0];
    const v1 = field[i1];
    const v2 = field[i2];
    if (!Number.isFinite(v0) || !Number.isFinite(v1) || !Number.isFinite(v2)) continue;

    const b0 = v0 >= level ? 1 : 0;
    const b1 = v1 >= level ? 1 : 0;
    const b2 = v2 >= level ? 1 : 0;
    const sum = b0 + b1 + b2;
    if (sum === 0 || sum === 3) continue;

    if (b0 !== b1 && b0 !== b2) {
      pushInterp(i0, i1, v0, v1);
      pushInterp(i0, i2, v0, v2);
    } else if (b1 !== b0 && b1 !== b2) {
      pushInterp(i1, i0, v1, v0);
      pushInterp(i1, i2, v1, v2);
    } else if (b2 !== b0 && b2 !== b1) {
      pushInterp(i2, i0, v2, v0);
      pushInterp(i2, i1, v2, v1);
    }
  }

  const segCount = out.length / 6;
  const midSeg = Math.floor(segCount * 0.5);
  return {
    segmentsEr: new Float32Array(out),
    midAnchorIdx: segCount > 0 ? midSeg * 6 : -1,
  };
}

/**
 * Buduje trójkąty przycięte dokładnie do obszaru `field >= 0` (dla półprzezroczystego wypełnienia pasa centralnego).
 */
function extractClippedPositiveRegionTriangles(
  mesh: EllipsoidMeshCache,
  field: Float64Array,
  validMask: Uint8Array
): Float32Array {
  const { triangles, renderPosEr } = mesh;
  const out: number[] = [];
  const triCount = triangles.length / 3;
  const polScale = EARTH_POLAR_RADIUS_KM / EARTH_RADIUS_KM;

  const getVert = (idx: number): [number, number, number] => [
    renderPosEr[idx * 3] * (1.0028 / 1.0034),
    renderPosEr[idx * 3 + 1] * (1.0028 / 1.0034),
    renderPosEr[idx * 3 + 2] * (1.0028 / 1.0034),
  ];

  const interpEdge = (
    iA: number,
    iB: number,
    vA: number,
    vB: number
  ): [number, number, number] => {
    const denom = vB - vA;
    const t = Math.abs(denom) > 1e-12 ? Math.max(0.0, Math.min(1.0, -vA / denom)) : 0.5;
    let px = renderPosEr[iA * 3] + (renderPosEr[iB * 3] - renderPosEr[iA * 3]) * t;
    let py = renderPosEr[iA * 3 + 1] + (renderPosEr[iB * 3 + 1] - renderPosEr[iA * 3 + 1]) * t;
    let pz = renderPosEr[iA * 3 + 2] + (renderPosEr[iB * 3 + 2] - renderPosEr[iA * 3 + 2]) * t;
    const ellNorm = Math.hypot(px, py / polScale, pz) || 1.0;
    const sc = 1.0028 / ellNorm;
    return [px * sc, py * sc, pz * sc];
  };

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number]
  ) => {
    out.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  for (let t = 0; t < triCount; t++) {
    const idx = [triangles[t * 3], triangles[t * 3 + 1], triangles[t * 3 + 2]];
    if (!validMask[idx[0]] || !validMask[idx[1]] || !validMask[idx[2]]) continue;
    const val = [field[idx[0]], field[idx[1]], field[idx[2]]];
    if (!Number.isFinite(val[0]) || !Number.isFinite(val[1]) || !Number.isFinite(val[2])) continue;

    const inside = [val[0] >= 0, val[1] >= 0, val[2] >= 0];
    const countIn = (inside[0] ? 1 : 0) + (inside[1] ? 1 : 0) + (inside[2] ? 1 : 0);
    if (countIn === 0) continue;

    if (countIn === 3) {
      pushTri(getVert(idx[0]), getVert(idx[1]), getVert(idx[2]));
    } else if (countIn === 1) {
      const k0 = inside[0] ? 0 : inside[1] ? 1 : 2;
      const k1 = (k0 + 1) % 3;
      const k2 = (k0 + 2) % 3;
      const p0 = getVert(idx[k0]);
      const p01 = interpEdge(idx[k0], idx[k1], val[k0], val[k1]);
      const p02 = interpEdge(idx[k0], idx[k2], val[k0], val[k2]);
      pushTri(p0, p01, p02);
    } else {
      const kOut = !inside[0] ? 0 : !inside[1] ? 1 : 2;
      const kIn1 = (kOut + 1) % 3;
      const kIn2 = (kOut + 2) % 3;
      const p1 = getVert(idx[kIn1]);
      const p2 = getVert(idx[kIn2]);
      const p1Out = interpEdge(idx[kIn1], idx[kOut], val[kIn1], val[kOut]);
      const p2Out = interpEdge(idx[kIn2], idx[kOut], val[kIn2], val[kOut]);
      pushTri(p1, p2, p2Out);
      pushTri(p1, p2Out, p1Out);
    }
  }

  return new Float32Array(out);
}

interface TimeSampleEcef {
  msUTC: number;
  offsetMin: number;
  sunX: number;
  sunY: number;
  sunZ: number;
  moonX: number;
  moonY: number;
  moonZ: number;
  sunUnitX: number;
  sunUnitY: number;
  sunUnitZ: number;
}

function evalSurfacePointAnglesAtSample(
  px: number,
  py: number,
  pz: number,
  nx: number,
  ny: number,
  nz: number,
  s: TimeSampleEcef,
  sunRadiusKm: number,
  moonUmbraRadiusKm: number,
  moonPenumbraRadiusKm: number
): {
  sunAltSin: number;
  sepRad: number;
  rSunRad: number;
  rMoonUmbraRad: number;
  rMoonPenRad: number;
} {
  const sx = s.sunX - px;
  const sy = s.sunY - py;
  const sz = s.sunZ - pz;
  const dSun = Math.hypot(sx, sy, sz) || 1.0;
  const lx = sx / dSun;
  const ly = sy / dSun;
  const lz = sz / dSun;
  const sunAltSin = nx * lx + ny * ly + nz * lz;

  const mx = s.moonX - px;
  const my = s.moonY - py;
  const mz = s.moonZ - pz;
  const dMoon = Math.hypot(mx, my, mz) || 1.0;
  const ux = mx / dMoon;
  const uy = my / dMoon;
  const uz = mz / dMoon;

  const cx = ly * uz - lz * uy;
  const cy = lz * ux - lx * uz;
  const cz = lx * uy - ly * ux;
  const sinSep = Math.min(1.0, Math.hypot(cx, cy, cz));
  const dotLM = lx * ux + ly * uy + lz * uz;
  const sepRad = dotLM >= 0 ? Math.asin(sinSep) : Math.PI - Math.asin(sinSep);

  const rSunRad = Math.asin(Math.min(0.99, sunRadiusKm / dSun));
  const rMoonUmbraRad = Math.asin(Math.min(0.99, moonUmbraRadiusKm / dMoon));
  const rMoonPenRad = Math.asin(Math.min(0.99, moonPenumbraRadiusKm / dMoon));

  return { sunAltSin, sepRad, rSunRad, rMoonUmbraRad, rMoonPenRad };
}

function formatUtcHhMm(msUTC: number): string {
  const d = new Date(msUTC);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm} UTC`;
}

/**
 * Łączy rozproszone punkty kontaktów na terminatorze (wschód / zachód Słońca) w ciągłe gładkie pętle.
 */
function stitchOrderedHorizonLoops(
  branchA: THREE.Vector3[],
  branchB: THREE.Vector3[]
): THREE.Vector3[][] {
  const splitRuns = (rawList: THREE.Vector3[]): THREE.Vector3[][] => {
    const runs: THREE.Vector3[][] = [];
    const maxJumpEr = 0.22;
    let current: THREE.Vector3[] = [];
    for (const pt of rawList) {
      if (current.length === 0) {
        current.push(pt);
      } else if (current[current.length - 1].distanceTo(pt) <= maxJumpEr) {
        current.push(pt);
      } else {
        if (current.length >= 2) runs.push(current);
        current = [pt];
      }
    }
    if (current.length >= 2) runs.push(current);
    return runs;
  };

  const runsA = splitRuns(branchA);
  const runsB = splitRuns(branchB);
  const usedB = new Set<number>();
  const closedOrOpen: THREE.Vector3[][] = [];
  const joinThreshEr = 0.24;

  for (const rA of runsA) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let j = 0; j < runsB.length; j++) {
      if (usedB.has(j)) continue;
      const rB = runsB[j];
      const dStart = rA[0].distanceTo(rB[0]);
      const dEnd = rA[rA.length - 1].distanceTo(rB[rB.length - 1]);
      const score = Math.min(dStart, dEnd);
      if (score < bestDist) {
        bestDist = score;
        bestIdx = j;
      }
    }
    if (bestIdx >= 0 && bestDist <= joinThreshEr) {
      usedB.add(bestIdx);
      const rB = runsB[bestIdx];
      const loop: THREE.Vector3[] = [...rA];
      for (let k = rB.length - 1; k >= 0; k--) {
        loop.push(rB[k]);
      }
      if (loop[0].distanceTo(loop[loop.length - 1]) <= joinThreshEr) {
        loop.push(loop[0].clone());
      }
      if (loop.length >= 4) closedOrOpen.push(loop);
    } else if (rA.length >= 3) {
      closedOrOpen.push(rA);
    }
  }

  for (let j = 0; j < runsB.length; j++) {
    if (!usedB.has(j) && runsB[j].length >= 3) {
      closedOrOpen.push(runsB[j]);
    }
  }

  return closedOrOpen;
}

/**
 * Główna procedura obliczająca kompletną mapę pojedynczego zaćmienia Słońca na globie Ziemi.
 */
export function computeFullSolarEclipseGlobeEnvelope(
  referenceDateUTC: Date,
  deltaTSeconds?: number,
  physicsConfig: EclipsePhysicsConfig = PURE_BARE_PHYSICS_CONFIG
): FullEclipseGlobeEnvelopeData {
  const mesh = getGeodesicEllipsoidMesh(38);
  const { vertexCount, posEcefKm, normEcef } = mesh;
  const radii = resolveActiveRadiiFromConfig(physicsConfig);
  const sunRKm = radii.sunRadiusKm;
  const moonUmbraRKm = radii.moonUmbraRadiusKm;
  const moonPenRKm = radii.moonPenumbraRadiusKm;
  const isDualPatch = radii.isDualMoonRadiusPatch;

  const refMs = referenceDateUTC.getTime();
  const halfWindowMin = 216;
  const stepMin = 1.5;

  const samples: TimeSampleEcef[] = [];
  for (let offMin = -halfWindowMin; offMin <= halfWindowMin + 1e-6; offMin += stepMin) {
    const msUTC = refMs + offMin * 60000;
    const snap = computeEphemerisSnapshot(
      new Date(msUTC),
      deltaTSeconds,
      undefined,
      physicsConfig,
      false
    );
    const [sunX, sunY, sunZ] = eqSceneKmToEcefTuple(snap.sunGeoEqKm, snap.gmstRad);
    const [moonX, moonY, moonZ] = eqSceneKmToEcefTuple(snap.moonGeoEqKm, snap.gmstRad);
    const sLen = Math.hypot(sunX, sunY, sunZ) || 1.0;
    samples.push({
      msUTC,
      offsetMin: offMin,
      sunX,
      sunY,
      sunZ,
      moonX,
      moonY,
      moonZ,
      sunUnitX: sunX / sLen,
      sunUnitY: sunY / sLen,
      sunUnitZ: sunZ / sLen,
    });
  }

  const maxPenSigned = new Float64Array(vertexCount).fill(-1.0);
  const maxObscuration = new Float64Array(vertexCount).fill(0.0);
  const maxCentralSigned = new Float64Array(vertexCount).fill(-1.0);
  const everSunlitNearEclipse = new Uint8Array(vertexCount);

  let anyPenumbraHit = false;
  let anyTotalHit = false;
  let anyAnnularHit = false;

  for (let k = 0; k < samples.length; k++) {
    const s = samples[k];
    // Wektor osi od Słońca przez Księżyc: szybkie odrzucenie półkuli nocnej
    const sux = s.sunUnitX;
    const suy = s.sunUnitY;
    const suz = s.sunUnitZ;

    for (let v = 0; v < vertexCount; v++) {
      const nx = normEcef[v * 3];
      const ny = normEcef[v * 3 + 1];
      const nz = normEcef[v * 3 + 2];
      // Szybki filtr przed pierwiastkowaniem: Słońce musi być blisko lub powyżej horyzontu
      const approxAlt = nx * sux + ny * suy + nz * suz;
      if (approxAlt < -0.025) continue;

      const px = posEcefKm[v * 3];
      const py = posEcefKm[v * 3 + 1];
      const pz = posEcefKm[v * 3 + 2];

      const sx = s.sunX - px;
      const sy = s.sunY - py;
      const sz = s.sunZ - pz;
      const dSun = Math.hypot(sx, sy, sz) || 1.0;
      const lx = sx / dSun;
      const ly = sy / dSun;
      const lz = sz / dSun;
      const sunAltSin = nx * lx + ny * ly + nz * lz;
      if (sunAltSin < 0.0) continue;

      const mx = s.moonX - px;
      const my = s.moonY - py;
      const mz = s.moonZ - pz;
      const dMoon = Math.hypot(mx, my, mz) || 1.0;
      const ux = mx / dMoon;
      const uy = my / dMoon;
      const uz = mz / dMoon;

      const dotLM = lx * ux + ly * uy + lz * uz;
      if (dotLM < 0.9985) continue; // Daleko poza półcieniem (>3,1°)

      everSunlitNearEclipse[v] = 1;
      const cx = ly * uz - lz * uy;
      const cy = lz * ux - lx * uz;
      const cz = lx * uy - ly * ux;
      const sepRad = Math.asin(Math.min(1.0, Math.hypot(cx, cy, cz)));

      const rSunRad = Math.asin(Math.min(0.99, sunRKm / dSun));
      const rMoonUmbraRad = Math.asin(Math.min(0.99, moonUmbraRKm / dMoon));
      const rMoonPenRad = Math.asin(Math.min(0.99, moonPenRKm / dMoon));

      const penSigned = rSunRad + rMoonPenRad - sepRad;
      if (penSigned > maxPenSigned[v]) {
        maxPenSigned[v] = penSigned;
      }

      if (penSigned > 0.0) {
        anyPenumbraHit = true;
        let activeMoonRad = rMoonUmbraRad;
        if (isDualPatch) {
          const centralEdge = Math.abs(rSunRad - rMoonUmbraRad);
          const outerEdgePen = rSunRad + rMoonPenRad;
          const blend = Math.max(
            0.0,
            Math.min(1.0, (sepRad - centralEdge) / Math.max(1e-7, outerEdgePen - centralEdge))
          );
          activeMoonRad = rMoonUmbraRad + (rMoonPenRad - rMoonUmbraRad) * blend;
        }
        const obs = computeSolarDiskObscurationExact(rSunRad, activeMoonRad, sepRad);
        if (obs > maxObscuration[v]) {
          maxObscuration[v] = obs;
        }

        const centralLimitRad = Math.abs(rMoonUmbraRad - rSunRad);
        const centralSigned = centralLimitRad - sepRad;
        if (centralSigned > maxCentralSigned[v]) {
          maxCentralSigned[v] = centralSigned;
        }
        if (centralSigned >= 0.0) {
          if (rMoonUmbraRad >= rSunRad) anyTotalHit = true;
          else anyAnnularHit = true;
        }
      }
    }
  }

  if (!anyPenumbraHit) {
    return {
      hasEclipseOnGlobe: false,
      isCentralOnGlobe: false,
      isTotalCentral: false,
      outerLimitSegmentsEr: new Float32Array(0),
      horizonContactPolylinesEr: [],
      horizonMaxPolylinesEr: [],
      obscurationContours: [],
      isoTimeContours: [],
      centralBorderSegmentsEr: new Float32Array(0),
      centralFillTrianglesEr: new Float32Array(0),
      halfHourUmbraLoopsEr: [],
      labels: [],
    };
  }

  const labels: GlobeEclipseLabelAnchor[] = [];
  const makeLabelFromSegIdx = (
    segs: Float32Array,
    anchorBaseIdx: number,
    text: string,
    color: string
  ) => {
    if (anchorBaseIdx < 0 || anchorBaseIdx + 5 >= segs.length) return;
    const p0 = new THREE.Vector3(
      segs[anchorBaseIdx],
      segs[anchorBaseIdx + 1],
      segs[anchorBaseIdx + 2]
    );
    const p1 = new THREE.Vector3(
      segs[anchorBaseIdx + 3],
      segs[anchorBaseIdx + 4],
      segs[anchorBaseIdx + 5]
    );
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const polScale = EARTH_POLAR_RADIUS_KM / EARTH_RADIUS_KM;
    const norm = new THREE.Vector3(
      mid.x,
      mid.y / (polScale * polScale),
      mid.z
    ).normalize();
    let tang = p1.clone().sub(p0);
    if (tang.lengthSq() < 1e-10) tang = new THREE.Vector3(1, 0, 0);
    tang.addScaledVector(norm, -tang.dot(norm)).normalize();
    // Skieruj napis czytelnie z zachodu na wschód (górą liter na północ)
    const eastGuess = new THREE.Vector3(mid.z, 0, -mid.x);
    if (eastGuess.lengthSq() > 1e-6 && tang.dot(eastGuess) < 0) {
      tang.negate();
    }
    labels.push({
      text,
      color,
      posEcefEr: mid.clone().addScaledVector(norm, 0.0022),
      normalEcef: norm,
      tangentEcef: tang,
    });
  };

  // 1. Zewnętrzna granica półcienia (0%)
  const outerIso = extractTriangleIsolineSegments(
    mesh,
    maxPenSigned,
    0.0,
    everSunlitNearEclipse
  );

  // 2. Izolinie maksymalnego zakrycia: 20%, 40%, 60%, 80%
  const obscurationContours: Array<{ percent: number; segmentsEr: Float32Array }> = [];
  for (const pct of [20, 40, 60, 80]) {
    const level = pct / 100.0;
    const res = extractTriangleIsolineSegments(
      mesh,
      maxObscuration,
      level,
      everSunlitNearEclipse
    );
    if (res.segmentsEr.length > 0) {
      obscurationContours.push({ percent: pct, segmentsEr: res.segmentsEr });
      // Wybierz reprezentatywny punkt w dolnej lub środkowej części łuku (jak na mapach zaćmień)
      const segCount = res.segmentsEr.length / 6;
      const chosenSeg = Math.floor(segCount * 0.62) * 6;
      makeLabelFromSegIdx(res.segmentsEr, chosenSeg, `${pct}%`, '#fde047');
    }
  }

  // 3. Czerwony pas fazy centralnej (całkowitej / obrączkowej)
  const isCentralOnGlobe = anyTotalHit || anyAnnularHit;
  const centralBorderRes = isCentralOnGlobe
    ? extractTriangleIsolineSegments(mesh, maxCentralSigned, 0.0, everSunlitNearEclipse)
    : { segmentsEr: new Float32Array(0), midAnchorIdx: -1 };
  const centralFillTrianglesEr = isCentralOnGlobe
    ? extractClippedPositiveRegionTriangles(mesh, maxCentralSigned, everSunlitNearEclipse)
    : new Float32Array(0);

  // 4. Zielone linie czasu lokalnego maksimum co 30 minut UTC + żółte owale cienia centralnego co 30 minut UTC
  const startHalfHourMs =
    Math.ceil((refMs - halfWindowMin * 60000) / (30 * 60000)) * (30 * 60000);
  const endHalfHourMs =
    Math.floor((refMs + halfWindowMin * 60000) / (30 * 60000)) * (30 * 60000);

  const isoTimeContours: Array<{ utcLabel: string; segmentsEr: Float32Array }> = [];
  const halfHourUmbraLoopsEr: Array<{ utcLabel: string; segmentsEr: Float32Array }> = [];

  const evalSampleAtExactMs = (msUTC: number): TimeSampleEcef => {
    const snap = computeEphemerisSnapshot(
      new Date(msUTC),
      deltaTSeconds,
      undefined,
      physicsConfig,
      false
    );
    const [sunX, sunY, sunZ] = eqSceneKmToEcefTuple(snap.sunGeoEqKm, snap.gmstRad);
    const [moonX, moonY, moonZ] = eqSceneKmToEcefTuple(snap.moonGeoEqKm, snap.gmstRad);
    const sLen = Math.hypot(sunX, sunY, sunZ) || 1.0;
    return {
      msUTC,
      offsetMin: (msUTC - refMs) / 60000,
      sunX,
      sunY,
      sunZ,
      moonX,
      moonY,
      moonZ,
      sunUnitX: sunX / sLen,
      sunUnitY: sunY / sLen,
      sunUnitZ: sunZ / sLen,
    };
  };

  const sepDerivField = new Float64Array(vertexCount);
  const instUmbraField = new Float64Array(vertexCount);
  const instPenMask = new Uint8Array(vertexCount);
  const instSunlitMask = new Uint8Array(vertexCount);

  for (let markMs = startHalfHourMs; markMs <= endHalfHourMs; markMs += 30 * 60000) {
    const sMid = evalSampleAtExactMs(markMs);
    const sMinus = evalSampleAtExactMs(markMs - 15000);
    const sPlus = evalSampleAtExactMs(markMs + 15000);

    instPenMask.fill(0);
    instSunlitMask.fill(0);
    sepDerivField.fill(NaN);
    instUmbraField.fill(-1.0);

    let penVertsNow = 0;
    let umbraVertsNow = 0;

    for (let v = 0; v < vertexCount; v++) {
      const nx = normEcef[v * 3];
      const ny = normEcef[v * 3 + 1];
      const nz = normEcef[v * 3 + 2];
      if (nx * sMid.sunUnitX + ny * sMid.sunUnitY + nz * sMid.sunUnitZ < -0.025) continue;

      const px = posEcefKm[v * 3];
      const py = posEcefKm[v * 3 + 1];
      const pz = posEcefKm[v * 3 + 2];

      const midEval = evalSurfacePointAnglesAtSample(
        px,
        py,
        pz,
        nx,
        ny,
        nz,
        sMid,
        sunRKm,
        moonUmbraRKm,
        moonPenRKm
      );
      if (midEval.sunAltSin < 0.0) continue;
      if (midEval.sepRad > 0.045) continue;

      instSunlitMask[v] = 1;
      const penSignedNow = midEval.rSunRad + midEval.rMoonPenRad - midEval.sepRad;
      const umbraSignedNow =
        Math.abs(midEval.rMoonUmbraRad - midEval.rSunRad) - midEval.sepRad;
      instUmbraField[v] = umbraSignedNow;
      if (umbraSignedNow >= 0.0) umbraVertsNow++;

      if (penSignedNow >= -0.0025) {
        if (penSignedNow >= 0.0) {
          instPenMask[v] = 1;
          penVertsNow++;
        }
        const minusEval = evalSurfacePointAnglesAtSample(
          px,
          py,
          pz,
          nx,
          ny,
          nz,
          sMinus,
          sunRKm,
          moonUmbraRKm,
          moonPenRKm
        );
        const plusEval = evalSurfacePointAnglesAtSample(
          px,
          py,
          pz,
          nx,
          ny,
          nz,
          sPlus,
          sunRKm,
          moonUmbraRKm,
          moonPenRKm
        );
        // Sprawdzamy, czy jest to minimum separacji (a nie maksimum)
        const secondDiff = plusEval.sepRad - 2.0 * midEval.sepRad + minusEval.sepRad;
        if (secondDiff > -1e-7) {
          sepDerivField[v] = plusEval.sepRad - minusEval.sepRad;
        }
      }
    }

    const utcLabel = formatUtcHhMm(markMs);

    if (penVertsNow >= 3) {
      const greenRes = extractTriangleIsolineSegments(mesh, sepDerivField, 0.0, instPenMask);
      if (greenRes.segmentsEr.length > 0) {
        // Przytnij końcówki wystające poza zewnętrzną obwiednię półcienia (penSignedNow < 0)
        isoTimeContours.push({ utcLabel, segmentsEr: greenRes.segmentsEr });
        const segCount = greenRes.segmentsEr.length / 6;
        const labelSeg = Math.floor(segCount * 0.35) * 6;
        makeLabelFromSegIdx(greenRes.segmentsEr, labelSeg, utcLabel, '#4ade80');
      }
    }

    if (isCentralOnGlobe && umbraVertsNow >= 1) {
      const ovalRes = extractTriangleIsolineSegments(
        mesh,
        instUmbraField,
        0.0,
        instSunlitMask
      );
      if (ovalRes.segmentsEr.length > 0) {
        halfHourUmbraLoopsEr.push({ utcLabel, segmentsEr: ovalRes.segmentsEr });
      }
    }
  }

  // 5. Analityczne pętle horyzontu (wschód i zachód zaćmienia P1/P4 oraz niebieskie łuki maksimum na horyzoncie)
  // W każdej chwili `t` okrąg terminatora na elipsoidzie spełnia `n · uSun ≈ 0`.
  const A = EARTH_RADIUS_KM;
  const B = EARTH_POLAR_RADIUS_KM;
  const polScale = B / A;
  const branchContact0: THREE.Vector3[] = [];
  const branchContact1: THREE.Vector3[] = [];
  const branchHorizonMax0: THREE.Vector3[] = [];
  const branchHorizonMax1: THREE.Vector3[] = [];

  const horizonStepSec = 45;
  const termSamples = 180;
  for (
    let ms = refMs - halfWindowMin * 60000;
    ms <= refMs + halfWindowMin * 60000;
    ms += horizonStepSec * 1000
  ) {
    const sNow = evalSampleAtExactMs(ms);
    // Wektor normalny elipsoidy prostopadły do kierunku Słońca: n · uSun = 0
    const uSun = new THREE.Vector3(sNow.sunUnitX, sNow.sunUnitY, sNow.sunUnitZ);
    const refUp = Math.abs(uSun.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const e1 = new THREE.Vector3().crossVectors(refUp, uSun).normalize();
    const e2 = new THREE.Vector3().crossVectors(uSun, e1).normalize();

    // Sprawdź czy środek półcienia jest w ogóle w pobliżu terminatora
    const moonDir = new THREE.Vector3(
      sNow.moonX - sNow.sunX,
      sNow.moonY - sNow.sunY,
      sNow.moonZ - sNow.sunZ
    ).normalize();
    const shadowClosestKm = new THREE.Vector3(sNow.moonX, sNow.moonY, sNow.moonZ).addScaledVector(
      moonDir,
      -new THREE.Vector3(sNow.moonX, sNow.moonY, sNow.moonZ).dot(moonDir)
    );
    if (shadowClosestKm.length() > A + 4600) continue;

    const sMinus = evalSampleAtExactMs(ms - 12000);
    const sPlus = evalSampleAtExactMs(ms + 12000);

    const penVals = new Float64Array(termSamples + 1);
    const derivVals = new Float64Array(termSamples + 1);
    const ptsEr: THREE.Vector3[] = [];

    for (let j = 0; j <= termSamples; j++) {
      const ang = (j / termSamples) * Math.PI * 2.0;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      // Normalna na terminatorze n = cos(a)*e1 + sin(a)*e2
      const nx = e1.x * ca + e2.x * sa;
      const ny = e1.y * ca + e2.y * sa;
      const nz = e1.z * ca + e2.z * sa;
      // Punkt elipsoidy odpowiadający normalnej (nx, ny, nz): P = (A^2 nx, B^2 ny, A^2 nz) / sqrt(A^2(nx^2+nz^2) + B^2 ny^2)
      const denom = Math.sqrt(A * A * (nx * nx + nz * nz) + B * B * ny * ny) || 1.0;
      const px = (A * A * nx) / denom;
      const py = (B * B * ny) / denom;
      const pz = (A * A * nz) / denom;

      ptsEr.push(
        new THREE.Vector3(
          (px / EARTH_RADIUS_KM) * 1.0036,
          (py / EARTH_RADIUS_KM) * 1.0036,
          (pz / EARTH_RADIUS_KM) * 1.0036
        )
      );

      const evNow = evalSurfacePointAnglesAtSample(
        px,
        py,
        pz,
        nx,
        ny,
        nz,
        sNow,
        sunRKm,
        moonUmbraRKm,
        moonPenRKm
      );
      penVals[j] = evNow.rSunRad + evNow.rMoonPenRad - evNow.sepRad;

      if (penVals[j] > -0.004) {
        const evM = evalSurfacePointAnglesAtSample(
          px,
          py,
          pz,
          nx,
          ny,
          nz,
          sMinus,
          sunRKm,
          moonUmbraRKm,
          moonPenRKm
        );
        const evP = evalSurfacePointAnglesAtSample(
          px,
          py,
          pz,
          nx,
          ny,
          nz,
          sPlus,
          sunRKm,
          moonUmbraRKm,
          moonPenRKm
        );
        derivVals[j] = evP.sepRad - evM.sepRad;
      } else {
        derivVals[j] = NaN;
      }
    }

    const interpRingPt = (j: number, v0: number, v1: number): THREE.Vector3 => {
      const t = Math.abs(v1 - v0) > 1e-12 ? Math.max(0, Math.min(1, -v0 / (v1 - v0))) : 0.5;
      const p = ptsEr[j].clone().lerp(ptsEr[j + 1], t);
      const ellN = Math.hypot(p.x, p.y / polScale, p.z) || 1.0;
      return p.multiplyScalar(1.0036 / ellN);
    };

    for (let j = 0; j < termSamples; j++) {
      const p0 = penVals[j];
      const p1 = penVals[j + 1];
      if (p0 <= 0 && p1 > 0) {
        branchContact0.push(interpRingPt(j, p0, p1));
      } else if (p0 >= 0 && p1 < 0) {
        branchContact1.push(interpRingPt(j, p0, p1));
      }

      if (p0 >= 0 && p1 >= 0 && Number.isFinite(derivVals[j]) && Number.isFinite(derivVals[j + 1])) {
        const d0 = derivVals[j];
        const d1 = derivVals[j + 1];
        if (d0 <= 0 && d1 > 0) {
          branchHorizonMax0.push(interpRingPt(j, d0, d1));
        } else if (d0 >= 0 && d1 < 0) {
          branchHorizonMax1.push(interpRingPt(j, d0, d1));
        }
      }
    }
  }

  return {
    hasEclipseOnGlobe: true,
    isCentralOnGlobe,
    isTotalCentral: anyTotalHit,
    outerLimitSegmentsEr: outerIso.segmentsEr,
    horizonContactPolylinesEr: stitchOrderedHorizonLoops(branchContact0, branchContact1),
    horizonMaxPolylinesEr: stitchOrderedHorizonLoops(branchHorizonMax0, branchHorizonMax1),
    obscurationContours,
    isoTimeContours,
    centralBorderSegmentsEr: centralBorderRes.segmentsEr,
    centralFillTrianglesEr,
    halfHourUmbraLoopsEr,
    labels,
  };
}

/**
 * Buduje gotową grupę obiektów 3D Three.js (w układzie obracającym się razem z globem Ziemi)
 * prezentującą pełną mapę zaćmienia na globie.
 */
export function populateEclipseGlobeEnvelopeGroup(
  targetGroup: THREE.Group,
  data: FullEclipseGlobeEnvelopeData,
  createFlatBadgeMesh: (text: string, colorHex: string, heightEr: number) => THREE.Mesh
): void {
  while (targetGroup.children.length > 0) {
    const child = targetGroup.children[0] as THREE.Object3D & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material;
    };
    if (child.geometry) child.geometry.dispose();
    if (child.material && !(child.material as any).userData?.sharedCache) {
      const map = (child.material as THREE.MeshBasicMaterial).map;
      if (map && !map.userData?.sharedCache) map.dispose();
      child.material.dispose();
    }
    targetGroup.remove(child);
  }

  if (!data.hasEclipseOnGlobe) return;

  const addLineSegments = (
    arr: Float32Array,
    colorHex: number,
    opacity: number,
    renderOrder = 8
  ) => {
    if (arr.length < 6) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const segs = new THREE.LineSegments(geo, mat);
    segs.renderOrder = renderOrder;
    targetGroup.add(segs);
  };

  // 1. Półprzezroczyste czerwone wypełnienie pasa centralnego + czerwone krawędzie
  if (data.centralFillTrianglesEr.length >= 9) {
    const fillGeo = new THREE.BufferGeometry();
    fillGeo.setAttribute('position', new THREE.BufferAttribute(data.centralFillTrianglesEr, 3));
    fillGeo.computeVertexNormals();
    const fillMat = new THREE.MeshBasicMaterial({
      color: data.isTotalCentral ? 0xdc2626 : 0xea580c,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const fillMesh = new THREE.Mesh(fillGeo, fillMat);
    fillMesh.renderOrder = 6;
    targetGroup.add(fillMesh);
  }

  addLineSegments(
    data.centralBorderSegmentsEr,
    data.isTotalCentral ? 0xef4444 : 0xf97316,
    0.96,
    9
  );

  // 2. Zewnętrzna granica półcienia (ciepły żółty)
  addLineSegments(data.outerLimitSegmentsEr, 0xfacc15, 0.92, 8);

  // 3. Żółte izolinie maksymalnego zakrycia (20%, 40%, 60%, 80%)
  for (const c of data.obscurationContours) {
    addLineSegments(c.segmentsEr, 0xeab308, 0.68, 7);
  }

  // 4. Zielone linie godzin maksimum lokalnego co 30 minut UTC
  for (const tCurve of data.isoTimeContours) {
    addLineSegments(tCurve.segmentsEr, 0x22c55e, 0.82, 8);
  }

  // 5. Żółte owale chwilowej plamy cienia centralnego co 30 minut UTC
  for (const oval of data.halfHourUmbraLoopsEr) {
    addLineSegments(oval.segmentsEr, 0xfef08a, 0.96, 10);
  }

  // 6. Pomarańczowe pętle horyzontu (wschód / zachód zaćmienia) oraz niebieskie krzywe maksimum na horyzoncie
  for (const poly of data.horizonContactPolylinesEr) {
    const geo = new THREE.BufferGeometry().setFromPoints(poly);
    const line = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
      })
    );
    line.renderOrder = 9;
    targetGroup.add(line);
  }

  for (const poly of data.horizonMaxPolylinesEr) {
    const geo = new THREE.BufferGeometry().setFromPoints(poly);
    const line = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      })
    );
    line.renderOrder = 9;
    targetGroup.add(line);
  }

  // 7. Płaskie etykiety (20%..80% oraz godziny UTC) przylegające do powierzchni globu
  for (const lbl of data.labels) {
    const isPct = lbl.text.endsWith('%');
    const mesh = createFlatBadgeMesh(lbl.text, lbl.color, isPct ? 0.036 : 0.034);
    const zAxis = new THREE.Vector3().crossVectors(lbl.tangentEcef, lbl.normalEcef).normalize();
    const xAxis = new THREE.Vector3().crossVectors(lbl.normalEcef, zAxis).normalize();
    mesh.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(xAxis, lbl.normalEcef, zAxis)
    );
    mesh.position.copy(lbl.posEcefEr);
    mesh.renderOrder = 12;
    targetGroup.add(mesh);
  }
}
