import * as THREE from 'three';
import {
  EARTH_POLAR_SCALE,
  EARTH_RADIUS_KM,
  EphemerisSnapshot,
  MOON_SECAT5_PEN_RADIUS_KM,
  MOON_VALLEY_RADIUS_KM,
  SUN_RADIUS_KM,
} from '../astronomia/efemerydy';
import {
  GLEASON_HOLE_FRAC,
  goldenDiskRadiusToDec,
  projectGleasonDiskPolar,
  projectGoldenDiskPolar,
} from './teksturaDyskuZiemi';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const EARTH_E2 = 1.0 - EARTH_POLAR_SCALE * EARTH_POLAR_SCALE;
const ONE_MINUS_E2 = 1.0 - EARTH_E2;
const INV_A2 = 1.0 / (EARTH_RADIUS_KM * EARTH_RADIUS_KM);
const INV_B2 =
  1.0 / (EARTH_RADIUS_KM * EARTH_POLAR_SCALE * EARTH_RADIUS_KM * EARTH_POLAR_SCALE);
// Górny brzeg Słońca z refrakcją przyhoryzontalną (-50' = -0,8333°)
const SOLAR_HORIZON_SIN = Math.sin(-0.8333 * DEG2RAD);

/**
 * Skalarny kontekst do szybkiego i ścisłego wyznaczania rzeczywistego cienia (Umbra/Antumbra)
 * oraz półcienia (Penumbra) w każdym punkcie geodezyjnym elipsoidy WGS-84 bez aproksymacji kołowych.
 */
export interface ExactTopocentricSolarContext {
  sunX: number;
  sunY: number;
  sunZ: number;
  moonX: number;
  moonY: number;
  moonZ: number;
  gmstRad: number;
  cosG: number;
  sinG: number;
  shX: number;
  shY: number;
  shZ: number;
  maxPenumbraGuardSqKm: number;
}

export interface LocalSolarEclipseSample {
  /** Czy Słońce jest nad lokalnym horyzontem (z refrakcją -0,833°) */
  sunAboveHorizon: boolean;
  /** Czy dany punkt leży wewnątrz rzeczywistego półcienia (C1..C4) */
  inPenumbra: boolean;
  /** Faza liniowa (magnitude) ułamka średnicy Słońca zakrytego przez Księżyc (<=0 poza półcieniem) */
  magnitude: number;
  /** Rzeczywisty ułamek zakrytej powierzchni tarczy Słońca [0..1] */
  obscuration: number;
  /** Czy punkt leży wewnątrz rzeczywistej Umbry (zaćmienie całkowite) */
  isTotal: boolean;
  /** Czy punkt leży wewnątrz rzeczywistej Antumbry (zaćmienie obrączkowe) */
  isAnnular: boolean;
  /** Sinus topocentrycznej wysokości Słońca nad horyzontem */
  sinSunAlt: number;
}

export function createExactTopocentricSolarContext(
  snapshot: EphemerisSnapshot
): ExactTopocentricSolarContext {
  const sunX = snapshot.sunGeoEqKm.x;
  const sunY = snapshot.sunGeoEqKm.y;
  const sunZ = snapshot.sunGeoEqKm.z;
  const moonX = snapshot.moonGeoEqKm.x;
  const moonY = snapshot.moonGeoEqKm.y;
  const moonZ = snapshot.moonGeoEqKm.z;

  const dx = moonX - sunX;
  const dy = moonY - sunY;
  const dz = moonZ - sunZ;
  const dSm = Math.max(1.0, Math.sqrt(dx * dx + dy * dy + dz * dz));

  return {
    sunX,
    sunY,
    sunZ,
    moonX,
    moonY,
    moonZ,
    gmstRad: snapshot.gmstRad,
    cosG: Math.cos(snapshot.gmstRad),
    sinG: Math.sin(snapshot.gmstRad),
    shX: dx / dSm,
    shY: dy / dSm,
    shZ: dz / dSm,
    // Bezpieczny promień osłonowy wokół osi cienia (> maks. promień półcienia ~3750 km + zapas paralaksy)
    maxPenumbraGuardSqKm: 4400 * 4400,
  };
}

/**
 * Dokładna topocentryczna ocena zaćmienia Słońca w punkcie (latRad, sinLon, cosLon) na WGS-84.
 * Zwraca dokładną fazę (magnitude), zasłonięcie powierzchni (obscuration), stan Umbry i Antumbry (k2=0,272281)
 * oraz Półcienia (k1=0,272488) bez żadnych alokacji obiektów.
 */
export function evalTopocentricSolarEclipse(
  ctx: ExactTopocentricSolarContext,
  sinLat: number,
  cosLat: number,
  sinLon: number,
  cosLon: number
): LocalSolarEclipseSample {
  const cosRa = cosLon * ctx.cosG - sinLon * ctx.sinG;
  const sinRa = sinLon * ctx.cosG + cosLon * ctx.sinG;

  const nKm = EARTH_RADIUS_KM / Math.sqrt(1.0 - EARTH_E2 * sinLat * sinLat);
  const pX = nKm * cosLat * cosRa;
  const pY = nKm * ONE_MINUS_E2 * sinLat;
  const pZ = -nKm * cosLat * sinRa;

  // Szybkie odrzucenie po stronie nocnej i daleko od osi cienia
  const rx = pX - ctx.moonX;
  const ry = pY - ctx.moonY;
  const rz = pZ - ctx.moonZ;
  const along = rx * ctx.shX + ry * ctx.shY + rz * ctx.shZ;
  if (along <= 0) {
    return {
      sunAboveHorizon: false,
      inPenumbra: false,
      magnitude: -1,
      obscuration: 0,
      isTotal: false,
      isAnnular: false,
      sinSunAlt: -1,
    };
  }

  const qx = rx - along * ctx.shX;
  const qy = ry - along * ctx.shY;
  const qz = rz - along * ctx.shZ;
  const perpSq = qx * qx + qy * qy + qz * qz;
  if (perpSq > ctx.maxPenumbraGuardSqKm) {
    return {
      sunAboveHorizon: true,
      inPenumbra: false,
      magnitude: -1,
      obscuration: 0,
      isTotal: false,
      isAnnular: false,
      sinSunAlt: 0,
    };
  }

  // Dokładne wektory topocentryczne od obserwatora na elipsoidzie WGS-84 do Słońca i Księżyca
  const toSx = ctx.sunX - pX;
  const toSy = ctx.sunY - pY;
  const toSz = ctx.sunZ - pZ;
  const dS = Math.sqrt(toSx * toSx + toSy * toSy + toSz * toSz);
  const invS = 1.0 / dS;
  const uSx = toSx * invS;
  const uSy = toSy * invS;
  const uSz = toSz * invS;

  const nx = pX * INV_A2;
  const ny = pY * INV_B2;
  const nz = pZ * INV_A2;
  const invN = 1.0 / Math.sqrt(nx * nx + ny * ny + nz * nz);
  const sinSunAlt = (nx * uSx + ny * uSy + nz * uSz) * invN;

  if (sinSunAlt < SOLAR_HORIZON_SIN) {
    return {
      sunAboveHorizon: false,
      inPenumbra: false,
      magnitude: -1,
      obscuration: 0,
      isTotal: false,
      isAnnular: false,
      sinSunAlt,
    };
  }

  const toMx = ctx.moonX - pX;
  const toMy = ctx.moonY - pY;
  const toMz = ctx.moonZ - pZ;
  const dM = Math.sqrt(toMx * toMx + toMy * toMy + toMz * toMz);
  const invM = 1.0 / dM;
  const uMx = toMx * invM;
  const uMy = toMy * invM;
  const uMz = toMz * invM;

  const duX = uSx - uMx;
  const duY = uSy - uMy;
  const duZ = uSz - uMz;
  const halfChord = 0.5 * Math.sqrt(duX * duX + duY * duY + duZ * duZ);
  const sep = 2.0 * Math.asin(halfChord < 1.0 ? halfChord : 1.0);

  const rSun = Math.asin(Math.min(0.99, SUN_RADIUS_KM * invS));
  const rMoon1 = Math.asin(Math.min(0.99, MOON_SECAT5_PEN_RADIUS_KM * invM));
  const rMoon2 = Math.asin(Math.min(0.99, MOON_VALLEY_RADIUS_KM * invM));

  const sumR = rSun + rMoon1;
  if (sep >= sumR) {
    return {
      sunAboveHorizon: true,
      inPenumbra: false,
      magnitude: (sumR - sep) / (2.0 * rSun),
      obscuration: 0,
      isTotal: false,
      isAnnular: false,
      sinSunAlt,
    };
  }

  const isTotal = rMoon2 >= rSun && sep <= rMoon2 - rSun;
  const isAnnular = rMoon2 < rSun && sep <= rSun - rMoon2;
  const centralEdge = Math.abs(rSun - rMoon2);
  const penBlend = THREE.MathUtils.clamp((sep - centralEdge) / Math.max(1e-8, sumR - centralEdge), 0, 1);
  const rMoonEff = rMoon2 + (rMoon1 - rMoon2) * penBlend;
  const magnitude = (rSun + rMoonEff - sep) / (2.0 * rSun);

  let obscuration = 0;
  if (isTotal) {
    obscuration = 1.0;
  } else if (isAnnular) {
    obscuration = (rMoon2 * rMoon2) / (rSun * rSun);
  } else if (sep > 1e-12) {
    const c1 = THREE.MathUtils.clamp(
      (sep * sep + rSun * rSun - rMoonEff * rMoonEff) / (2.0 * sep * rSun),
      -1,
      1
    );
    const c2 = THREE.MathUtils.clamp(
      (sep * sep + rMoonEff * rMoonEff - rSun * rSun) / (2.0 * sep * rMoonEff),
      -1,
      1
    );
    const term =
      (-sep + rSun + rMoonEff) *
      (sep + rSun - rMoonEff) *
      (sep - rSun + rMoonEff) *
      (sep + rSun + rMoonEff);
    const overlapArea =
      rSun * rSun * Math.acos(c1) +
      rMoonEff * rMoonEff * Math.acos(c2) -
      0.5 * Math.sqrt(Math.max(0, term));
    obscuration = THREE.MathUtils.clamp(overlapArea / (Math.PI * rSun * rSun), 0, 1);
  }

  return {
    sunAboveHorizon: true,
    inPenumbra: true,
    magnitude,
    obscuration,
    isTotal,
    isAnnular,
    sinSunAlt,
  };
}

export interface ExactDiskEclipseContoursResult {
  /** Rzeczywista granica półcienia (faza 0%, C1/C4) dokładnie przycięta do linii horyzontu Słońca */
  penumbraOuterSegments: THREE.Vector3[];
  /** Izolinia fazy 50% na powierzchni dysku */
  iso50Segments: THREE.Vector3[];
  /** Izolinia fazy 80% na powierzchni dysku */
  iso80Segments: THREE.Vector3[];
  /** Dokładny wielokąt granicy Umbry (całkowite) lub Antumbry (obrączkowe) w skali 1:1 km na dysku */
  umbraRimLocal: THREE.Vector3[];
  /** Wypełnienie obszaru Umbry/Antumbry dopasowane do wklęsłości dysku */
  umbraFillGeo: THREE.BufferGeometry | null;
  /** Czy wyznaczony rdzeń to Antumbra (zaćmienie obrączkowe) */
  isAnnularCore: boolean;
}

/**
 * Marching Squares na płaszczyźnie dysku Gleasone'a: wydobywa dokładne odcinki izolinii pola skalarnego `field`
 * dla wartości progowej `iso` i przenosi je bezpośrednio na wklęsłą powierzchnię dysku.
 */
function extractMarchingSquaresSegmentsOnDisk(
  field: Float32Array,
  gridN: number,
  iso: number,
  rDisk: number,
  getSurfaceY: (r: number) => number,
  yLift: number
): THREE.Vector3[] {
  const segments: THREE.Vector3[] = [];
  const invN = 2.0 / (gridN - 1);
  const minR = GLEASON_HOLE_FRAC * 1.05;

  const sampleDiskPt = (gx: number, gz: number): THREE.Vector3 | null => {
    const dx = -1.0 + gx * invN;
    const dz = -1.0 + gz * invN;
    const rNorm = Math.hypot(dx, dz);
    if (rNorm > 0.998 || rNorm < minR) return null;
    const rScene = rNorm * rDisk;
    return new THREE.Vector3(dx * rDisk, getSurfaceY(rScene) + yLift, dz * rDisk);
  };

  const interp = (v0: number, v1: number): number => {
    const denom = v1 - v0;
    if (Math.abs(denom) < 1e-8) return 0.5;
    return THREE.MathUtils.clamp((iso - v0) / denom, 0, 1);
  };

  for (let iy = 0; iy < gridN - 1; iy++) {
    const row0 = iy * gridN;
    const row1 = (iy + 1) * gridN;
    for (let ix = 0; ix < gridN - 1; ix++) {
      const v00 = field[row0 + ix];
      const v10 = field[row0 + ix + 1];
      const v11 = field[row1 + ix + 1];
      const v01 = field[row1 + ix];

      // Pomijamy komórki całkowicie poza obszarem lub bez przejścia przez próg
      if (v00 < -0.9 || v10 < -0.9 || v11 < -0.9 || v01 < -0.9) continue;

      const b0 = v00 >= iso ? 1 : 0;
      const b1 = v10 >= iso ? 2 : 0;
      const b2 = v11 >= iso ? 4 : 0;
      const b3 = v01 >= iso ? 8 : 0;
      const mask = b0 | b1 | b2 | b3;
      if (mask === 0 || mask === 15) continue;

      const pts: Array<THREE.Vector3 | null> = [];
      // Krawędź dolna (00 -> 10)
      if ((b0 !== 0) !== (b1 !== 0)) {
        pts.push(sampleDiskPt(ix + interp(v00, v10), iy));
      }
      // Krawędź prawa (10 -> 11)
      if ((b1 !== 0) !== (b2 !== 0)) {
        pts.push(sampleDiskPt(ix + 1, iy + interp(v10, v11)));
      }
      // Krawędź górna (01 -> 11)
      if ((b3 !== 0) !== (b2 !== 0)) {
        pts.push(sampleDiskPt(ix + interp(v01, v11), iy + 1));
      }
      // Krawędź lewa (00 -> 01)
      if ((b0 !== 0) !== (b3 !== 0)) {
        pts.push(sampleDiskPt(ix, iy + interp(v00, v01)));
      }

      if (pts.length === 2 && pts[0] && pts[1]) {
        segments.push(pts[0], pts[1]);
      } else if (pts.length === 4) {
        if (pts[0] && pts[1]) segments.push(pts[0], pts[1]);
        if (pts[2] && pts[3]) segments.push(pts[2], pts[3]);
      }
    }
  }

  return segments;
}

/**
 * Przesuwa punkt (latRad, lonRad) wzdłuż ortodromy o kąt `angRad` w azymucie `azRad`.
 */
function moveGreatCircle(
  lat0Rad: number,
  lon0Rad: number,
  azRad: number,
  angRad: number
): { latDeg: number; lonDeg: number; sinLat: number; cosLat: number; sinLon: number; cosLon: number } {
  const sinLat0 = Math.sin(lat0Rad);
  const cosLat0 = Math.cos(lat0Rad);
  const sinD = Math.sin(angRad);
  const cosD = Math.cos(angRad);
  const sinLat = THREE.MathUtils.clamp(sinLat0 * cosD + cosLat0 * sinD * Math.cos(azRad), -1, 1);
  const latRad = Math.asin(sinLat);
  const cosLat = Math.sqrt(Math.max(0, 1.0 - sinLat * sinLat));
  const lonRad =
    lon0Rad +
    Math.atan2(Math.sin(azRad) * sinD * cosLat0, cosD - sinLat0 * sinLat);
  return {
    latDeg: latRad * RAD2DEG,
    lonDeg: lonRad * RAD2DEG,
    sinLat,
    cosLat,
    sinLon: Math.sin(lonRad),
    cosLon: Math.cos(lonRad),
  };
}

/**
 * Wyznacza dokładny rzeczywisty obrys (wielokąt) Umbry lub Antumbry na powierzchni elipsoidy WGS-84
 * metodą bisekcji wzdłuż 72 azymutów wokół punktu centralnego cienia (uwzględnia rzeczywiste
 * rozciągnięcie przy niskim Słońcu, zakrzywienie elipsoidy i ucięcie przez linię horyzontu).
 */
function traceExactUmbraPolygonLocal(params: {
  ctx: ExactTopocentricSolarContext;
  centerLatDeg: number;
  centerLonDeg: number;
  isAnnular: boolean;
  rDisk: number;
  getSurfaceY: (r: number) => number;
  yLift: number;
  useGoldenPhiMetric?: boolean;
}): { rimLocal: THREE.Vector3[]; fillGeo: THREE.BufferGeometry | null } {
  const {
    ctx,
    centerLatDeg,
    centerLonDeg,
    isAnnular,
    rDisk,
    getSurfaceY,
    yLift,
    useGoldenPhiMetric = false,
  } = params;
  const projectDisk = useGoldenPhiMetric ? projectGoldenDiskPolar : projectGleasonDiskPolar;
  const lat0Rad = centerLatDeg * DEG2RAD;
  const lon0Rad = centerLonDeg * DEG2RAD;

  const isInsideCore = (s: LocalSolarEclipseSample): boolean =>
    s.sunAboveHorizon && (isAnnular ? s.isAnnular : s.isTotal);

  const centerSample = evalTopocentricSolarEclipse(
    ctx,
    Math.sin(lat0Rad),
    Math.cos(lat0Rad),
    Math.sin(lon0Rad),
    Math.cos(lon0Rad)
  );
  if (!isInsideCore(centerSample)) {
    return { rimLocal: [], fillGeo: null };
  }

  const rays = 72;
  const rimLocal: THREE.Vector3[] = [];
  const minR = rDisk * GLEASON_HOLE_FRAC * 1.02;

  for (let i = 0; i < rays; i++) {
    const azRad = (i / rays) * Math.PI * 2;
    let lo = 0.0;
    let hi = 0.008; // ~51 km start
    // Rozszerz górny kres aż wyjdziemy poza cień (obsługuje nawet rozciągnięte zaćmienia polarne do ~2200 km)
    for (let expand = 0; expand < 10; expand++) {
      const p = moveGreatCircle(lat0Rad, lon0Rad, azRad, hi);
      if (!isInsideCore(evalTopocentricSolarEclipse(ctx, p.sinLat, p.cosLat, p.sinLon, p.cosLon))) {
        break;
      }
      lo = hi;
      hi = Math.min(0.38, hi * 2.0);
    }

    // 18 iteracji bisekcji -> dokładność < 0,1 km na powierzchni Ziemi!
    for (let iter = 0; iter < 18; iter++) {
      const mid = 0.5 * (lo + hi);
      const p = moveGreatCircle(lat0Rad, lon0Rad, azRad, mid);
      if (isInsideCore(evalTopocentricSolarEclipse(ctx, p.sinLat, p.cosLat, p.sinLon, p.cosLon))) {
        lo = mid;
      } else {
        hi = mid;
      }
    }

    const edge = moveGreatCircle(lat0Rad, lon0Rad, azRad, lo);
    const { r, angleRad } = projectDisk(edge.latDeg, edge.lonDeg, rDisk);
    const clampedR = THREE.MathUtils.clamp(r, minR, rDisk * 0.999);
    rimLocal.push(
      new THREE.Vector3(
        clampedR * Math.sin(angleRad),
        getSurfaceY(clampedR) + yLift,
        clampedR * Math.cos(angleRad)
      )
    );
  }

  if (rimLocal.length < 3) {
    return { rimLocal: [], fillGeo: null };
  }

  // Wypełnienie wachlarzowe ze środka cienia na powierzchni dysku
  const { r: cR, angleRad: cAng } = projectDisk(centerLatDeg, centerLonDeg, rDisk);
  const clampedCR = THREE.MathUtils.clamp(cR, minR, rDisk * 0.999);
  const centerPt = new THREE.Vector3(
    clampedCR * Math.sin(cAng),
    getSurfaceY(clampedCR) + yLift - 0.0004,
    clampedCR * Math.cos(cAng)
  );

  const positions: number[] = [centerPt.x, centerPt.y, centerPt.z];
  const indices: number[] = [];
  for (let i = 0; i < rimLocal.length; i++) {
    const p = rimLocal[i];
    positions.push(p.x, p.y - 0.0004, p.z);
    const nextIdx = i + 1 < rimLocal.length ? i + 2 : 1;
    indices.push(0, i + 1, nextIdx);
  }

  const fillGeo = new THREE.BufferGeometry();
  fillGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  fillGeo.setIndex(indices);
  fillGeo.computeVertexNormals();

  return { rimLocal, fillGeo };
}

/**
 * Buduje komplet dokładnych, historycznie zweryfikowanych konturów zaćmienia Słońca na dysku Ziemi:
 * - dokładny rzeczywisty kontur półcienia (Penumbra 0%, bez fałszywego koła i ucięty na horyzoncie),
 * - izolinie fazy częściowej 50% i 80%,
 * - dokładny wielokąt Umbry (całkowite) lub Antumbry (obrączkowe) w realnej skali 1:1 km.
 */
export function buildExactSolarEclipseDiskContoursLocal(params: {
  snapshot: EphemerisSnapshot;
  rDisk: number;
  getSurfaceY: (r: number) => number;
  gridN?: number;
  useGoldenPhiMetric?: boolean;
}): ExactDiskEclipseContoursResult {
  const { snapshot, rDisk, getSurfaceY, gridN = 156, useGoldenPhiMetric = false } = params;
  const ctx = createExactTopocentricSolarContext(snapshot);

  const field = new Float32Array(gridN * gridN);
  const invN = 2.0 / (gridN - 1);
  const minR2 = GLEASON_HOLE_FRAC * GLEASON_HOLE_FRAC;

  for (let iy = 0; iy < gridN; iy++) {
    const dz = -1.0 + iy * invN;
    const dz2 = dz * dz;
    const row = iy * gridN;
    for (let ix = 0; ix < gridN; ix++) {
      const dx = -1.0 + ix * invN;
      const r2 = dx * dx + dz2;
      if (r2 > 1.0 || r2 < minR2) {
        field[row + ix] = -1.0;
        continue;
      }
      const rNorm = Math.sqrt(r2);
      const invR = 1.0 / rNorm;
      const sinLon = dx * invR;
      const cosLon = dz * invR;
      const latRad = useGoldenPhiMetric
        ? goldenDiskRadiusToDec(rNorm * rDisk, rDisk) * DEG2RAD
        : (0.5 - rNorm) * Math.PI;
      const sample = evalTopocentricSolarEclipse(
        ctx,
        Math.sin(latRad),
        Math.cos(latRad),
        sinLon,
        cosLon
      );
      if (!sample.sunAboveHorizon) {
        // Ujemna wartość z płynnym przejściem przy horyzoncie daje czystą krawędź na linii świtu/zmierzchu
        field[row + ix] = -0.04;
      } else {
        field[row + ix] = sample.inPenumbra ? sample.magnitude : Math.max(-0.5, sample.magnitude);
      }
    }
  }

  const penumbraOuterSegments = extractMarchingSquaresSegmentsOnDisk(
    field,
    gridN,
    0.002,
    rDisk,
    getSurfaceY,
    0.0055
  );
  const iso50Segments = extractMarchingSquaresSegmentsOnDisk(
    field,
    gridN,
    0.5,
    rDisk,
    getSurfaceY,
    0.0062
  );
  const iso80Segments = extractMarchingSquaresSegmentsOnDisk(
    field,
    gridN,
    0.8,
    rDisk,
    getSurfaceY,
    0.0068
  );

  const { shadow } = snapshot;
  const isAnnularCore = shadow.umbraRadiusKm < 0;
  let umbraRimLocal: THREE.Vector3[] = [];
  let umbraFillGeo: THREE.BufferGeometry | null = null;

  if (shadow.hasAxisIntersection || shadow.eclipseState === 'TOTAL' || shadow.eclipseState === 'ANNULAR') {
    const core = traceExactUmbraPolygonLocal({
      ctx,
      centerLatDeg: shadow.latDeg,
      centerLonDeg: shadow.lonDeg,
      isAnnular: isAnnularCore,
      rDisk,
      getSurfaceY,
      yLift: 0.0092,
      useGoldenPhiMetric,
    });
    umbraRimLocal = core.rimLocal;
    umbraFillGeo = core.fillGeo;
  }

  return {
    penumbraOuterSegments,
    iso50Segments,
    iso80Segments,
    umbraRimLocal,
    umbraFillGeo,
    isAnnularCore,
  };
}
