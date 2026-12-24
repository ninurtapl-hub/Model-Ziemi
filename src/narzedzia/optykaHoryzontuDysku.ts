import * as THREE from 'three';
import { EphemerisSnapshot } from '../astronomia/efemerydy';
import {
  projectGleasonDiskPolar,
  projectGoldenDiskPolar,
  decToGoldenDiskRadius,
  goldenDiskRadiusToDec,
  GLEASON_HOLE_FRAC,
} from './teksturaDyskuZiemi';
import {
  createExactTopocentricSolarContext,
  evalTopocentricSolarEclipse,
} from './dokladnyCienZacmieniaNaDysku';

// Próg wysokości geometrycznej środka tarczy Słońca przy pozornym wschodzie/zachodzie górnego brzegu (-50' = refrakcja 34' + półśrednica 16')
export const SOLAR_HORIZON_GEO_DEG = -0.8333;
// Odpowiadający mu próg wysokości pozornej (z refrakcją normalną Astronomy.Horizon) dla górnego brzegu Słońca
export const SOLAR_TOPO_ALT_THRESHOLD_DEG = -0.2667;
// Odpowiadający próg wysokości pozornej (z paralaksą i refrakcją normalną Astronomy.Horizon) dla górnego brzegu Księżyca
export const LUNAR_TOPO_ALT_THRESHOLD_DEG = -0.26;

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const EARTH_EQUATORIAL_RADIUS_KM = 6378.137;
const AU_IN_KM = 149597870.7;

/**
 * Wyznacza dokładny geocentryczny próg wysokości horyzontu dla Księżyca (w stopniach),
 * uwzględniając bieżącą paralaksę poziomą wynikającą z odległości Księżyca, refrakcję przyhoryzontalną oraz półśrednicę tarczy.
 */
export function getLunarHorizonGeoDeg(distanceAU?: number): number {
  const distKm =
    distanceAU !== undefined && Number.isFinite(distanceAU) && distanceAU > 0.0005
      ? distanceAU * AU_IN_KM
      : 384400;
  const sinParallax = THREE.MathUtils.clamp(EARTH_EQUATORIAL_RADIUS_KM / distKm, 0, 0.05);
  const parallaxDeg = Math.asin(sinParallax) * RAD2DEG;
  // Paralaksa obniża Księżyc przy horyzoncie (~+0,95°), refrakcja unosi (~0,5667°), półśrednica tarczy (~0,26°)
  return parallaxDeg - 0.5667 - 0.26;
}

/**
 * Oblicza sinus wysokości geometrycznej ciała nad horyzontem punktu (latDeg, lonDeg) na tarczy dysku.
 */
export function evalSinGeoAltitude(
  latDeg: number,
  lonDeg: number,
  subLatDeg: number,
  subLonDeg: number
): number {
  const latR = latDeg * DEG2RAD;
  const subLatR = subLatDeg * DEG2RAD;
  const dLonR = (lonDeg - subLonDeg) * DEG2RAD;
  return (
    Math.sin(latR) * Math.sin(subLatR) +
    Math.cos(latR) * Math.cos(subLatR) * Math.cos(dLonR)
  );
}

export interface DiskCanvasEclipseOverlay {
  solar?: {
    active: boolean;
    latDeg: number;
    lonDeg: number;
    umbraRadiusKm: number;
    penumbraRadiusKm: number;
    isAnnular: boolean;
    maxObscuration: number;
    /** Pełny stan efemeryd do ścisłego, rzeczywistego wyznaczenia Umbry i Penumbry (WGS-84) w każdym pikselu dysku */
    snapshot?: EphemerisSnapshot;
  };
  lunar?: {
    active: boolean;
    umbralMagnitude: number;
    penumbralMagnitude: number;
    isTotal: boolean;
  };
  /** Maluje wyłącznie świetlisty obszar widoczności Księżyca (przezroczysty poza nim), gdy pełna maska dnia/nocy jest wyłączona */
  lunarOnlyMode?: boolean;
  /** Maluje wyłącznie rzeczywisty cień (Umbra + Penumbra) zaćmienia Słońca, gdy pełna maska dnia/nocy jest wyłączona */
  solarOnlyMode?: boolean;
}

/**
 * Maluje na płótnie dokładny obszar dnia i nocy Słońca, nocną strefę widoczności Księżyca
 * oraz bieżącą rzeczywistą strefę zaćmienia Słońca (ścisła topocentryczna Penumbra i Umbra/Antumbra WGS-84)
 * lub miedzianą poświatę Krwawego Księżyca wyznaczone bezpośrednio z warunku lokalnego horyzontu.
 */
export function paintDiskDayNightAndLunarOverlay(
  canvas: HTMLCanvasElement,
  sunGeoLat: number,
  sunGeoLon: number,
  moonGeoLat?: number,
  moonGeoLon?: number,
  moonDistanceAU?: number,
  moonIllumFraction?: number,
  eclipseOverlay?: DiskCanvasEclipseOverlay,
  useGoldenPhiMetric = false
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const size = canvas.width;
  const half = size * 0.5;
  const invHalf = 1.0 / half;
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  const sDecRad = sunGeoLat * DEG2RAD;
  const sinSDec = Math.sin(sDecRad);
  const cosSDec = Math.cos(sDecRad);
  const sLonRad = sunGeoLon * DEG2RAD;
  const sinSLon = Math.sin(sLonRad);
  const cosSLon = Math.cos(sLonRad);
  const sunHorizonSin = Math.sin(SOLAR_HORIZON_GEO_DEG * DEG2RAD);

  const hasMoon =
    moonGeoLat !== undefined &&
    moonGeoLon !== undefined &&
    Number.isFinite(moonGeoLat) &&
    Number.isFinite(moonGeoLon);
  const mDecRad = (moonGeoLat ?? 0) * DEG2RAD;
  const sinMDec = Math.sin(mDecRad);
  const cosMDec = Math.cos(mDecRad);
  const mLonRad = (moonGeoLon ?? 0) * DEG2RAD;
  const sinMLon = Math.sin(mLonRad);
  const cosMLon = Math.cos(mLonRad);
  const moonHorizonSin = Math.sin(getLunarHorizonGeoDeg(moonDistanceAU) * DEG2RAD);
  const moonStrength = 0.38 + 0.62 * THREE.MathUtils.clamp(moonIllumFraction ?? 0.5, 0, 1);

  const solarEcl = eclipseOverlay?.solar?.active ? eclipseOverlay.solar : undefined;
  const exactSolarCtx =
    solarEcl?.snapshot ? createExactTopocentricSolarContext(solarEcl.snapshot) : null;
  const sEclLatRad = (solarEcl?.latDeg ?? 0) * DEG2RAD;
  const sinSEclLat = Math.sin(sEclLatRad);
  const cosSEclLat = Math.cos(sEclLatRad);
  const sEclLonRad = (solarEcl?.lonDeg ?? 0) * DEG2RAD;
  const penumbraAngRad = solarEcl
    ? Math.max(0.015, solarEcl.penumbraRadiusKm / EARTH_EQUATORIAL_RADIUS_KM)
    : 0;
  const cosPenumbraLimit = solarEcl ? Math.cos(Math.min(Math.PI * 0.85, penumbraAngRad * 1.05)) : 2;
  const umbraAngRad = solarEcl
    ? Math.max(0.004, Math.abs(solarEcl.umbraRadiusKm) / EARTH_EQUATORIAL_RADIUS_KM)
    : 0;

  const lunarEcl = eclipseOverlay?.lunar?.active ? eclipseOverlay.lunar : undefined;
  const lunarOnlyMode = Boolean(eclipseOverlay?.lunarOnlyMode && lunarEcl);
  const solarOnlyMode = Boolean(eclipseOverlay?.solarOnlyMode && solarEcl && !lunarOnlyMode);
  const bloodMoonBlend = lunarEcl
    ? THREE.MathUtils.clamp(
        lunarEcl.umbralMagnitude > 0
          ? 0.35 + 0.65 * Math.min(1, lunarEcl.umbralMagnitude)
          : 0.28 * Math.min(1, lunarEcl.penumbralMagnitude),
        0,
        1
      )
    : 0;

  const holeFracSq = GLEASON_HOLE_FRAC * GLEASON_HOLE_FRAC;

  for (let py = 0; py < size; py++) {
    const dz = (py - half) * invHalf;
    const dz2 = dz * dz;
    for (let px = 0; px < size; px++) {
      const dx = (px - half) * invHalf;
      const r2 = dx * dx + dz2;
      const idx = (py * size + px) * 4;
      if (r2 > 1.0 || r2 < holeFracSq) {
        data[idx + 3] = 0;
        continue;
      }

      const rNorm = Math.sqrt(r2);
      const invR = 1.0 / rNorm;
      const sinLon = dx * invR;
      const cosLon = dz * invR;
      const pLatRad = useGoldenPhiMetric
        ? goldenDiskRadiusToDec(rNorm, 1.0) * DEG2RAD
        : (0.5 - rNorm) * Math.PI;
      const sinLat = Math.sin(pLatRad);
      const cosLat = Math.cos(pLatRad);

      const cosDeltaSLon = cosLon * cosSLon + sinLon * sinSLon;
      const sinSunAlt = sinLat * sinSDec + cosLat * cosSDec * cosDeltaSLon;

      let rCol = 0;
      let gCol = 0;
      let bCol = 0;
      let aCol = 0;

      if (!solarOnlyMode) {
        const sinMoonAlt = hasMoon
          ? sinLat * sinMDec + cosLat * cosMDec * (cosLon * cosMLon + sinLon * sinMLon)
          : -1;
        const moonVisible = hasMoon && sinMoonAlt >= moonHorizonSin;

        if (lunarOnlyMode) {
          if (moonVisible) {
            const mDepth = THREE.MathUtils.clamp((sinMoonAlt - moonHorizonSin) / 0.35, 0, 1);
            const lift = moonStrength * (0.45 + 0.55 * mDepth);
            const rimBoost = sinMoonAlt < moonHorizonSin + 0.045 ? 18 : 0;
            rCol = Math.min(255, Math.round(140 + 96 * lift + rimBoost));
            gCol = Math.round(24 + 34 * lift);
            bCol = Math.round(36 + 34 * lift);
            aCol = Math.round((72 + 78 * lift) * Math.max(0.55, bloodMoonBlend));
          }
        } else if (sinSunAlt < sunHorizonSin - 0.088) {
          // Pełna strefa nocy pod lokalną osią Ascendent–Descendent
          if (moonVisible) {
            const mDepth = THREE.MathUtils.clamp((sinMoonAlt - moonHorizonSin) / 0.35, 0, 1);
            const lift = moonStrength * (0.45 + 0.55 * mDepth);
            if (bloodMoonBlend > 0.01) {
              const silverR = 4 + 34 * lift;
              const silverG = 11 + 52 * lift;
              const silverB = 30 + 78 * lift;
              const copperR = 88 + 132 * lift;
              const copperG = 16 + 30 * lift;
              const copperB = 24 + 32 * lift;
              rCol = Math.round(silverR + (copperR - silverR) * bloodMoonBlend);
              gCol = Math.round(silverG + (copperG - silverG) * bloodMoonBlend);
              bCol = Math.round(silverB + (copperB - silverB) * bloodMoonBlend);
              aCol = Math.round(162 - 22 * lift);
            } else {
              rCol = Math.round(4 + 34 * lift);
              gCol = Math.round(11 + 52 * lift);
              bCol = Math.round(30 + 78 * lift);
              aCol = Math.round(166 - 42 * lift);
            }
          } else {
            rCol = 2;
            gCol = 6;
            bCol = 23;
            aCol = 172;
          }
        } else if (sinSunAlt < sunHorizonSin) {
          // Pas zmierzchu tuż za linią terminatora ASC/DSC
          const t = (sunHorizonSin - sinSunAlt) / 0.088;
          if (moonVisible) {
            rCol = bloodMoonBlend > 0.05 ? Math.round(18 + 95 * bloodMoonBlend) : 14;
            gCol = 24;
            bCol = bloodMoonBlend > 0.05 ? 46 : 56;
            aCol = Math.round(t * 144);
          } else {
            rCol = 8;
            gCol = 15;
            bCol = 38;
            aCol = Math.round(t * 172);
          }
        } else if (sinSunAlt > 0.88) {
          // Ciepłe ognisko zenitalne wokół punktu podsłonecznego (górowanie w zenicie)
          const glow = (sinSunAlt - 0.88) / 0.12;
          rCol = 253;
          gCol = 224;
          bCol = 71;
          aCol = Math.round(glow * 48);
        }
      }

      // Nakładka RZECZYWISTEGO cienia (Umbra/Antumbra) i półcienia (Penumbra) zaćmienia Słońca na powierzchni dysku
      if (solarEcl && sinSunAlt >= sunHorizonSin - 0.04) {
        if (exactSolarCtx) {
          const sample = evalTopocentricSolarEclipse(
            exactSolarCtx,
            sinLat,
            cosLat,
            sinLon,
            cosLon
          );
          if (sample.inPenumbra) {
            if (sample.isTotal) {
              rCol = 2;
              gCol = 4;
              bCol = 12;
              aCol = Math.max(aCol, 240);
            } else if (sample.isAnnular) {
              rCol = 16;
              gCol = 10;
              bCol = 24;
              aCol = Math.max(aCol, 212);
            } else {
              // Rzeczywiste przyciemnienie proporcjonalne do ułamka zakrytej powierzchni tarczy Słońca (0%..100%)
              const ob = sample.obscuration;
              const penAlpha = Math.round(32 + 178 * Math.pow(ob, 0.92));
              if (penAlpha > aCol) {
                // Zewnętrzna penumbra lekko błękitno-stalowa, głębsza coraz ciemniejsza jak na zdjęciach satelitarnych GOES/EPIC
                rCol = Math.round(14 * (1 - ob) + 3 * ob);
                gCol = Math.round(32 * (1 - ob) + 6 * ob);
                bCol = Math.round(64 * (1 - ob) + 20 * ob);
                aCol = penAlpha;
              }
            }
          }
        } else {
          const pLonRad = Math.atan2(dx, dz);
          const cosDist = THREE.MathUtils.clamp(
            sinLat * sinSEclLat + cosLat * cosSEclLat * Math.cos(pLonRad - sEclLonRad),
            -1,
            1
          );
          if (cosDist >= cosPenumbraLimit) {
            const angDist = Math.acos(cosDist);
            if (angDist <= penumbraAngRad) {
              const visualCoreRad = Math.max(umbraAngRad, 0.011);
              if (angDist <= visualCoreRad) {
                rCol = 3;
                gCol = 4;
                bCol = 12;
                aCol = Math.max(aCol, 232);
              } else {
                const uPen =
                  1 - (angDist - visualCoreRad) / Math.max(1e-4, penumbraAngRad - visualCoreRad);
                const smoothPen = Math.pow(THREE.MathUtils.clamp(uPen, 0, 1), 1.45);
                const penAlpha = Math.round(
                  smoothPen * 168 * THREE.MathUtils.clamp(solarEcl.maxObscuration, 0.25, 1.05)
                );
                if (penAlpha > aCol) {
                  rCol = 6;
                  gCol = 9;
                  bCol = 24;
                  aCol = penAlpha;
                }
              }
            }
          }
        }
      }

      data[idx] = rCol;
      data[idx + 1] = gCol;
      data[idx + 2] = bCol;
      data[idx + 3] = aCol;
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

export interface DiskTerminatorBranches {
  /** Gałąź wschodząca: punkty dysku, dla których ciało stoi dokładnie na ich lokalnym Ascendencie (wschód) */
  ascLocalPoints: THREE.Vector3[];
  /** Gałąź zachodząca: punkty dysku, dla których ciało stoi dokładnie na ich lokalnym Descendencie (zachód) */
  dscLocalPoints: THREE.Vector3[];
  /** Opcjonalny łuk domykający po słonecznej połowie rantu Antarktydy dokładnie w chwili równonocy */
  rimBridgePoints: THREE.Vector3[];
}

/**
 * Wyznacza dwie dokładne gałęzie terminatora na tarczy dysku Ziemi (bez fałszywych cięciw przez środek lub Antarktydę):
 * - ascLocalPoints: zbiór współrzędnych, gdzie ciało leży w tej minucie na lokalnej osi Ascendentu (strona wschodząca),
 * - dscLocalPoints: zbiór współrzędnych, gdzie ciało leży w tej minucie na lokalnej osi Descendentu (strona zachodząca).
 */
export function buildDiskAscDscTerminatorBranches(
  subLatDeg: number,
  subLonDeg: number,
  horizonGeoDeg: number,
  rDisk: number,
  getSurfaceY: (r: number) => number,
  yLift = 0.003,
  latSteps = 180,
  useGoldenPhiMetric = false
): DiskTerminatorBranches {
  const sinH0 = Math.sin(horizonGeoDeg * DEG2RAD);
  const decRad = subLatDeg * DEG2RAD;
  const sinDec = Math.sin(decRad);
  const cosDec = Math.cos(decRad);

  const maxNorthLat = 90 * (1 - 2 * GLEASON_HOLE_FRAC) - 0.05;
  const minSouthLat = -89.94;

  // Wyznaczenie dokładnego przedziału szerokości geograficznych [latSouth, latNorth], w którym ciało wschodzi i zachodzi (|cosH| <= 1)
  // 1) Krawędź południkowa H = 0° (styk z nocą polarną): cos(lat - subLat) = sin(h0) -> |lat - subLat| = 90° - h0
  // 2) Krawędź północno/południowa o północy H = 180° (styk z dniem polarnym): -cos(lat + subLat) = sin(h0) -> |lat + subLat| = 90° + h0
  const reachDeg = 90 - horizonGeoDeg;

  const rawNorthNoon = subLatDeg + reachDeg;
  const rawNorthMid = 180 - reachDeg - subLatDeg;
  const latNorthLimit = Math.min(maxNorthLat, rawNorthNoon, rawNorthMid);

  const rawSouthNoon = subLatDeg - reachDeg;
  const rawSouthMid = -(180 - reachDeg) - subLatDeg;
  const latSouthLimit = Math.max(minSouthLat, rawSouthNoon, rawSouthMid);

  const ascLocalPoints: THREE.Vector3[] = [];
  const dscLocalPoints: THREE.Vector3[] = [];
  const rimBridgePoints: THREE.Vector3[] = [];

  if (latNorthLimit <= latSouthLimit + 1e-4 || Math.abs(cosDec) < 1e-6) {
    return { ascLocalPoints, dscLocalPoints, rimBridgePoints };
  }

  const pushLatSample = (latDeg: number) => {
    const latRad = latDeg * DEG2RAD;
    const denom = Math.cos(latRad) * cosDec;
    if (Math.abs(denom) < 1e-7) return;
    const rawCosH = (sinH0 - Math.sin(latRad) * sinDec) / denom;
    if (rawCosH > 1.0002 || rawCosH < -1.0002) return;
    const clampedCosH = THREE.MathUtils.clamp(rawCosH, -1, 1);
    const hDeg = Math.acos(clampedCosH) * RAD2DEG;

    const ascLon = subLonDeg - hDeg;
    const dscLon = subLonDeg + hDeg;

    const projFn = useGoldenPhiMetric ? projectGoldenDiskPolar : projectGleasonDiskPolar;
    const { r: rAsc, angleRad: aAsc } = projFn(latDeg, ascLon, rDisk);
    const yAsc = getSurfaceY(rAsc) + yLift;
    ascLocalPoints.push(new THREE.Vector3(rAsc * Math.sin(aAsc), yAsc, rAsc * Math.cos(aAsc)));

    const { r: rDsc, angleRad: aDsc } = projFn(latDeg, dscLon, rDisk);
    const yDsc = getSurfaceY(rDsc) + yLift;
    dscLocalPoints.push(new THREE.Vector3(rDsc * Math.sin(aDsc), yDsc, rDsc * Math.cos(aDsc)));
  };

  for (let i = 0; i <= latSteps; i++) {
    // Zagęszczenie próbkowania przy obu krańcach (cos(H) -> ±1), gdzie pochodna arccos jest stroma
    const u = i / latSteps;
    const smoothU = 0.5 - 0.5 * Math.cos(u * Math.PI);
    const latVal = latNorthLimit - smoothU * (latNorthLimit - latSouthLimit);
    pushLatSample(latVal);
  }

  // W wąskim oknie równonocy, gdy terminator schodzi aż do samego rantu Antarktydy (-89,94°S),
  // delikatny łuk po oświetlonej połowie rantu łączy obie gałęzie bez żadnej cięciwy w poprzek tarczy
  if (
    latSouthLimit <= minSouthLat + 0.08 &&
    ascLocalPoints.length > 0 &&
    dscLocalPoints.length > 0
  ) {
    const latRad = minSouthLat * DEG2RAD;
    const rawCosH = THREE.MathUtils.clamp(
      (sinH0 - Math.sin(latRad) * sinDec) / Math.max(1e-6, Math.cos(latRad) * cosDec),
      -1,
      1
    );
    const hRimDeg = Math.acos(rawCosH) * RAD2DEG;
    if (hRimDeg > 2 && hRimDeg < 178) {
      const bridgeSteps = 48;
      const rRim = useGoldenPhiMetric
        ? decToGoldenDiskRadius(minSouthLat, rDisk)
        : ((90 - minSouthLat) / 180) * rDisk;
      const yRim = getSurfaceY(rRim) + yLift;
      for (let s = 0; s <= bridgeSteps; s++) {
        const lonVal = subLonDeg - hRimDeg + (2 * hRimDeg * s) / bridgeSteps;
        const ang = lonVal * DEG2RAD;
        rimBridgePoints.push(new THREE.Vector3(rRim * Math.sin(ang), yRim, rRim * Math.cos(ang)));
      }
    }
  }

  return { ascLocalPoints, dscLocalPoints, rimBridgePoints };
}

export interface DiskRayBoundaryHit {
  hitKind: 'terminator' | 'antarcticRim';
  latDeg: number;
  lonDeg: number;
  localXZ: THREE.Vector2;
  /** Kąt wysokości pozornej nad horyzontem w punkcie docelowym (0 dla stycznego terminatora, > 0 na oświetlonym rancie Antarktydy w grudniu) */
  arrivalAltRad: number;
  /** Czy punkt terminatora leży po stronie lokalnego Ascendentu (wschodu), czy Descendentu (zachodu) */
  isRisingSide: boolean;
}

function diskLocalXZToLatLon(
  x: number,
  z: number,
  rDisk: number,
  useGoldenPhiMetric = false
): { latDeg: number; lonDeg: number } {
  const r = THREE.MathUtils.clamp(Math.hypot(x, z), 0, rDisk);
  const latDeg = useGoldenPhiMetric ? goldenDiskRadiusToDec(r, rDisk) : 90 - (r / rDisk) * 180;
  const lonDeg = Math.atan2(x, z) * RAD2DEG;
  return { latDeg, lonDeg };
}

/**
 * Prowadzi promień po tarczy dysku Ziemi od punktu podsłonecznego/podksiężycowego w zadanym kierunku kątowym:
 * - jeżeli po drodze wysokość ciała spada do 0° (oś lokalnego Ascendentu lub Descendentu), zwraca dokładny punkt styczności na terminatorze,
 * - jeżeli aż do samego rantu Antarktydy (90°S) ciało pozostaje nad horyzontem (np. pełny pierścień dnia polarnego w grudniu),
 *   zwraca punkt na oświetlonym rancie Antarktydy wraz z rzeczywistym dodatnim kątem padania światła.
 */
export function marchDiskRayToHorizonOrRim(
  subLatDeg: number,
  subLonDeg: number,
  horizonGeoDeg: number,
  dirAngleRad: number,
  rDisk: number,
  useGoldenPhiMetric = false
): DiskRayBoundaryHit {
  const sinH0 = Math.sin(horizonGeoDeg * DEG2RAD);
  const projFn = useGoldenPhiMetric ? projectGoldenDiskPolar : projectGleasonDiskPolar;
  const { r: r0, angleRad: a0 } = projFn(subLatDeg, subLonDeg, rDisk);
  const x0 = r0 * Math.sin(a0);
  const z0 = r0 * Math.cos(a0);

  const dx = Math.cos(dirAngleRad);
  const dz = Math.sin(dirAngleRad);

  // Odległość sMax do zewnętrznej krawędzi dysku |P0 + s * d| = rDisk
  const bDot = x0 * dx + z0 * dz;
  const cVal = x0 * x0 + z0 * z0 - rDisk * rDisk;
  const disc = Math.max(0, bDot * bDot - cVal);
  const sMax = Math.max(0.05, -bDot + Math.sqrt(disc));

  const holeR = GLEASON_HOLE_FRAC * rDisk * 1.05;
  const evalAtS = (s: number) => {
    let px = x0 + dx * s;
    let pz = z0 + dz * s;
    const rad = Math.hypot(px, pz);
    if (rad < holeR) {
      if (rad > 1e-6) {
        px = (px / rad) * holeR;
        pz = (pz / rad) * holeR;
      } else {
        px = holeR;
        pz = 0;
      }
    }
    const { latDeg, lonDeg } = diskLocalXZToLatLon(px, pz, rDisk, useGoldenPhiMetric);
    const sinAlt = evalSinGeoAltitude(latDeg, lonDeg, subLatDeg, subLonDeg);
    return { px, pz, latDeg, lonDeg, sinAlt };
  };

  const coarseSteps = 48;
  let prevS = 0;
  let prevSample = evalAtS(0);

  for (let i = 1; i <= coarseSteps; i++) {
    const curS = (i / coarseSteps) * sMax;
    const curSample = evalAtS(curS);
    if (prevSample.sinAlt >= sinH0 && curSample.sinAlt < sinH0) {
      let lo = prevS;
      let hi = curS;
      for (let it = 0; it < 20; it++) {
        const mid = 0.5 * (lo + hi);
        const midSample = evalAtS(mid);
        if (midSample.sinAlt >= sinH0) {
          lo = mid;
        } else {
          hi = mid;
        }
      }
      const hit = evalAtS(0.5 * (lo + hi));
      const dLonNorm = ((((hit.lonDeg - subLonDeg) % 360) + 540) % 360) - 180;
      return {
        hitKind: 'terminator',
        latDeg: hit.latDeg,
        lonDeg: hit.lonDeg,
        localXZ: new THREE.Vector2(hit.px, hit.pz),
        arrivalAltRad: 0,
        isRisingSide: dLonNorm < 0,
      };
    }
    prevS = curS;
    prevSample = curSample;
  }

  // Brak przecięcia z terminatorem aż do samego rantu Antarktydy (90°S jest w tym kierunku oświetlone!)
  const rimHit = evalAtS(sMax);
  const altRad = Math.max(
    0.02,
    Math.asin(THREE.MathUtils.clamp(rimHit.sinAlt, -1, 1)) - horizonGeoDeg * DEG2RAD
  );
  const dLonNorm = ((((rimHit.lonDeg - subLonDeg) % 360) + 540) % 360) - 180;
  return {
    hitKind: 'antarcticRim',
    latDeg: rimHit.latDeg,
    lonDeg: rimHit.lonDeg,
    localXZ: new THREE.Vector2(rimHit.px, rimHit.pz),
    arrivalAltRad: altRad,
    isRisingSide: dLonNorm < 0,
  };
}

/**
 * Gdy obserwator znajduje się w strefie nocy (lub poza zasięgiem Księżyca), wyznacza dokładny punkt styczności
 * promienia na linii terminatora ASC/DSC bezpośrednio między punktem podciałowym a obserwatorem na dysku.
 */
export function findDiskTerminatorGrazeTowardObserver(
  subLatDeg: number,
  subLonDeg: number,
  obsLatDeg: number,
  obsLonDeg: number,
  horizonGeoDeg: number,
  rDisk: number,
  useGoldenPhiMetric = false
): { latDeg: number; lonDeg: number; isRisingSide: boolean } {
  const sinH0 = Math.sin(horizonGeoDeg * DEG2RAD);
  const projFn = useGoldenPhiMetric ? projectGoldenDiskPolar : projectGleasonDiskPolar;
  const { r: r0, angleRad: a0 } = projFn(subLatDeg, subLonDeg, rDisk);
  const x0 = r0 * Math.sin(a0);
  const z0 = r0 * Math.cos(a0);

  const { r: r1, angleRad: a1 } = projFn(obsLatDeg, obsLonDeg, rDisk);
  const x1 = r1 * Math.sin(a1);
  const z1 = r1 * Math.cos(a1);

  const holeR = GLEASON_HOLE_FRAC * rDisk * 1.05;
  // Kierunek obejścia otworu centralnego, gdyby cięciwa przechodziła przez sam środek Bieguna Północnego
  const crossSign = x0 * z1 - z0 * x1 >= 0 ? 1 : -1;
  const chordDx = x1 - x0;
  const chordDz = z1 - z0;
  const chordLen = Math.max(1e-5, Math.hypot(chordDx, chordDz));
  const perpX = (-chordDz / chordLen) * crossSign;
  const perpZ = (chordDx / chordLen) * crossSign;

  const evalAtT = (t: number) => {
    let px = x0 + chordDx * t;
    let pz = z0 + chordDz * t;
    const rad = Math.hypot(px, pz);
    if (rad < holeR) {
      px += perpX * (holeR - rad);
      pz += perpZ * (holeR - rad);
    }
    const { latDeg, lonDeg } = diskLocalXZToLatLon(px, pz, rDisk, useGoldenPhiMetric);
    const sinAlt = evalSinGeoAltitude(latDeg, lonDeg, subLatDeg, subLonDeg);
    return { latDeg, lonDeg, sinAlt };
  };

  // Najpierw szukamy pierwszego przecięcia z terminatorem od strony punktu podciałowego ku obserwatorowi
  const steps = 36;
  let lo = 0;
  let hi = 1;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sample = evalAtT(t);
    if (sample.sinAlt < sinH0) {
      lo = (i - 1) / steps;
      hi = t;
      break;
    }
  }

  for (let it = 0; it < 22; it++) {
    const mid = 0.5 * (lo + hi);
    if (evalAtT(mid).sinAlt >= sinH0) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const hit = evalAtT(0.5 * (lo + hi));
  const dLonNorm = ((((hit.lonDeg - subLonDeg) % 360) + 540) % 360) - 180;
  return {
    latDeg: hit.latDeg,
    lonDeg: hit.lonDeg,
    isRisingSide: dLonNorm < 0,
  };
}

export interface CosmogramArrivalParams {
  /** Długość ekliptyczna ciała na kosmogramie (0..360°) */
  bodyLonDeg: number;
  /** Długość ekliptyczna Ascendentu obserwatora (0..360°) */
  ascLonDeg: number;
  /** Długość ekliptyczna Górowania / MC obserwatora (0..360°) */
  mcLonDeg: number;
  /** Wysokość topocentryczna ciała nad horyzontem obserwatora (w stopniach) */
  topoAltDeg: number;
  /** Próg wysokości topocentrycznej wschodu/zachodu (np. -0,2667° dla Słońca, -0,26° dla Księżyca) */
  horizonTopoThresholdDeg: number;
  /** Długość geograficzna obserwatora (-180..180°) */
  observerLonDeg: number;
  /** Długość geograficzna punktu podciałowego (-180..180°) */
  bodyGeoLonDeg: number;
  /** Czy na szerokości obserwatora ciało w tym dniu normalnie wschodzi i zachodzi (false dla pełnego dnia polarnego 24h) */
  risesAndSetsToday: boolean;
  /** Opcjonalna pozycja pozioma GPS obserwatora na współosiowym Dysku Ziemi (do styczności z wygiętymi w łuk osiami) */
  obsWorldXZ?: { x: number; z: number };
  /** Promień rantu Dysku Ziemi (domyślnie 8,5) */
  rDisk?: number;
  /** Szerokość geograficzna obserwatora (-90..90°) do ścisłego wyznaczenia topocentrycznego azymutu kompasowego */
  observerLatDeg?: number;
  /** Deklinacja / szerokość geograficzna punktu podciałowego (-90..90°) */
  bodyDecDeg?: number;
  /** Opcjonalny gotowy azymut topocentryczny ciała (0° = Pn., 90° = Wsch., 180° = Pd., 270° = Zach.) */
  bodyAzDeg?: number;
  /** Bieżący obrót gwiazdowy dysku wokół osi +Y (w radianach) */
  diskRotY?: number;
}

/**
 * Wyznacza jednostkowy poziomy wektor styczny w punkcie GPS obserwatora (obsWorldXZ)
 * wzdłuż gładkiego łuku kołowego łączącego antypodalny punkt (targetLonDeg + 180°) na rancie dysku,
 * punkt GPS obserwatora oraz punkt docelowy targetLonDeg na tarczy wokół dysku.
 */
function evalCurvedAxisTangentAtObserverXZ(
  targetLonDeg: number,
  obsWorldXZ?: { x: number; z: number },
  rDisk = 8.5
): THREE.Vector3 {
  const ang = (((targetLonDeg % 360) + 360) % 360) * DEG2RAD;
  const uAx = Math.cos(ang);
  const uAz = -Math.sin(ang);
  if (!obsWorldXZ) {
    return new THREE.Vector3(uAx, 0, uAz);
  }
  const rObs = Math.hypot(obsWorldXZ.x, obsWorldXZ.z);
  if (rObs < 1e-5) {
    return new THREE.Vector3(uAx, 0, uAz);
  }
  const nAx = Math.sin(ang);
  const nAz = Math.cos(ang);
  const maxObsR = rDisk * 0.996;
  const scale = rObs > maxObsR ? maxObsR / rObs : 1;
  const ox = obsWorldXZ.x * scale;
  const oz = obsWorldXZ.z * scale;
  const oPar = ox * uAx + oz * uAz;
  const oPerp = ox * nAx + oz * nAz;
  const rSq = rDisk * rDisk;
  const oSq = oPar * oPar + oPerp * oPerp;
  const diff = Math.max(1e-6, rSq - oSq);
  const hDenom = diff + Math.sqrt(diff * diff + 4 * oPerp * oPerp * rSq);
  const h = (2 * oPerp * rSq) / Math.max(1e-9, hDenom);
  const k = h / rDisk;
  const kSq = k * k;
  const bVal = rDisk * (1 + kSq);
  const uDenom = bVal + Math.sqrt(Math.max(0, bVal * bVal - 4 * kSq * oPar * oPar));
  const uObs = Math.max(-1, Math.min(1, (2 * oPar) / Math.max(1e-9, uDenom)));

  const tx = rDisk * (1 - kSq * uObs * uObs);
  const ty = -2 * h * uObs;
  const vx = tx * uAx + ty * nAx;
  const vz = tx * uAz + ty * nAz;
  const len = Math.hypot(vx, vz) || 1;
  return new THREE.Vector3(vx / len, 0, vz / len);
}

/**
 * Wyznacza topocentryczny azymut kompasowy ciała (0° = Pn., 90° = Wsch., 180° = Pd., 270° = Zach.)
 * ze współrzędnych sferycznych (obsLatDeg, obsLonDeg, bodyDecDeg, bodyGeoLonDeg).
 */
export function computeTopocentricCompassAzimuthDeg(
  obsLatDeg: number,
  obsLonDeg: number,
  bodyDecDeg: number,
  bodyGeoLonDeg: number
): number {
  const latR = THREE.MathUtils.clamp(obsLatDeg, -89.98, 89.98) * DEG2RAD;
  const decR = THREE.MathUtils.clamp(bodyDecDeg, -89.98, 89.98) * DEG2RAD;
  const lhaR = (obsLonDeg - bodyGeoLonDeg) * DEG2RAD;
  const sinAz = -Math.sin(lhaR) * Math.cos(decR);
  const cosAz = Math.cos(latR) * Math.sin(decR) - Math.sin(latR) * Math.cos(decR) * Math.cos(lhaR);
  if (Math.abs(sinAz) < 1e-12 && Math.abs(cosAz) < 1e-12) {
    return obsLatDeg >= 0 ? 180.0 : 0.0;
  }
  return ((Math.atan2(sinAz, cosAz) * RAD2DEG) % 360 + 360) % 360;
}

/**
 * Wyznacza jednostkowy wektor styczny podejścia promienia (od obserwatora wstecz wzdłuż nadbiegającego światła)
 * w lokalnej tetradzie kompasowej obserwatora na obróconym dysku Ziemi:
 * - zachowuje prawdziwy azymut topocentryczny (0° = Pn. ku środkowi dysku, 90° = Wsch., 180° = Pd. ku rantowi Antarktydy),
 *   eliminując błąd 180° w południe na półkuli południowej,
 * - przy wschodzie i zachodzie (w paśmie 0..3,5° nad horyzontem, tylko gdy nie podano ścisłego azymutu lub do zgrania wizualnego
 *   z wygiętymi łukami osi ASC/DSC) opcjonalnie wygładza przejście na samym horyzoncie, nie psując dokładności azymutu.
 */
export function computeCosmogramGuidedArrivalUnit(params: CosmogramArrivalParams): THREE.Vector3 {
  const {
    bodyLonDeg,
    ascLonDeg,
    topoAltDeg,
    horizonTopoThresholdDeg,
    observerLonDeg,
    bodyGeoLonDeg,
    risesAndSetsToday,
    obsWorldXZ,
    rDisk = 8.5,
    observerLatDeg,
    bodyDecDeg,
    bodyAzDeg,
    diskRotY,
  } = params;

  const altAboveHorizonDeg = Math.max(0, topoAltDeg - horizonTopoThresholdDeg);
  const elevRad = THREE.MathUtils.clamp(altAboveHorizonDeg * DEG2RAD, 0, Math.PI * 0.4995);

  // Wyznaczenie poziomego wektora kompasowego (eNorth, eEast) w punkcie obserwatora na dysku
  const hasTrueCompass =
    bodyAzDeg !== undefined ||
    (observerLatDeg !== undefined && bodyDecDeg !== undefined);

  let trueCompassHoriz: THREE.Vector3 | null = null;
  if (hasTrueCompass) {
    const azDeg =
      bodyAzDeg !== undefined && Number.isFinite(bodyAzDeg)
        ? bodyAzDeg
        : computeTopocentricCompassAzimuthDeg(
            observerLatDeg ?? 0,
            observerLonDeg,
            bodyDecDeg ?? 0,
            bodyGeoLonDeg
          );

    let rot: number;
    if (diskRotY !== undefined && Number.isFinite(diskRotY)) {
      rot = observerLonDeg * DEG2RAD + diskRotY;
    } else if (obsWorldXZ && Math.hypot(obsWorldXZ.x, obsWorldXZ.z) > 1e-5) {
      rot = Math.atan2(obsWorldXZ.x, obsWorldXZ.z);
    } else {
      rot = observerLonDeg * DEG2RAD;
    }

    const eEast = new THREE.Vector3(Math.cos(rot), 0, -Math.sin(rot));
    const eNorth = new THREE.Vector3(-Math.sin(rot), 0, -Math.cos(rot));
    const azRad = azDeg * DEG2RAD;
    trueCompassHoriz = eNorth
      .multiplyScalar(Math.cos(azRad))
      .addScaledVector(eEast, Math.sin(azRad))
      .normalize();
  }

  const rawHoriz =
    trueCompassHoriz ?? evalCurvedAxisTangentAtObserverXZ(bodyLonDeg, obsWorldXZ, rDisk);

  const horizDir = rawHoriz.clone();
  // Gdy nie dysponujemy bezpośrednim topocentrycznym azymutem efemerydalnym bodyAzDeg, zachowujemy płynne
  // dociągnięcie w paśmie 0..3,5° nad horyzontem; przy podanym bodyAzDeg promień już na horyzoncie trafia
  // dokładnie w topocentryczny punkt wschodu/zachodu z błędem <= 0,05°.
  if (!hasTrueCompass && risesAndSetsToday && altAboveHorizonDeg < 3.5) {
    const ascHoriz = evalCurvedAxisTangentAtObserverXZ(ascLonDeg, obsWorldXZ, rDisk);
    const dscHoriz = evalCurvedAxisTangentAtObserverXZ(ascLonDeg + 180, obsWorldXZ, rDisk);
    const u = THREE.MathUtils.clamp(altAboveHorizonDeg / 3.5, 0, 1);
    const smoothU = u * u * (3 - 2 * u);
    const lhaDeg = ((((observerLonDeg - bodyGeoLonDeg) % 360) + 540) % 360) - 180;
    const horizonAxis = lhaDeg <= 0 ? ascHoriz : dscHoriz;
    horizDir.lerpVectors(horizonAxis, rawHoriz, smoothU);
    if (horizDir.lengthSq() < 1e-6) {
      horizDir.copy(horizonAxis);
    } else {
      horizDir.normalize();
    }
  }

  return new THREE.Vector3(
    horizDir.x * Math.cos(elevRad),
    Math.sin(elevRad),
    horizDir.z * Math.cos(elevRad)
  ).normalize();
}
