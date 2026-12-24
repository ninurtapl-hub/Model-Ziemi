import * as THREE from 'three';
import * as Astronomy from 'astronomy-engine';
import {
  ATM_DN0,
  ATM_H_SCALE,
  ToroidalPlebanskiRayTracer,
  computeObserverWaveStretchM,
  getSharedPlebanskiRayTracer,
} from '../../narzedzia/sledzeniePromieniToroidalnych';
import {
  OBLIQUITY_DEG,
  OBLIQUITY_RAD,
  R_EARTH_DISK,
  R_EQUATOR_CIRCLE,
  SUN_CORRIDOR_R_MID,
  SUN_CORRIDOR_R_SWING,
  SUN_CORRIDOR_Y_MID,
  SUN_CORRIDOR_Y_SWING,
  eclipticToEquatorialRaDeg,
} from '../../narzedzia/wysokosciLeja';
import {
  SOLAR_HORIZON_GEO_DEG,
  SOLAR_TOPO_ALT_THRESHOLD_DEG,
  computeTopocentricCompassAzimuthDeg,
} from '../../narzedzia/optykaHoryzontuDysku';
import {
  buildSpecTimeAndEarthFrame,
  reduceBodyAstrometricAtFrame,
} from '../../astronomia/silnikEfemeryd';
import { isDe440KernelReady } from '../../astronomia/jadroDe440';
import { decToGoldenDiskRadius } from '../../narzedzia/rachubaKosmogramu';
import { projectGleasonDiskPolar } from '../../narzedzia/teksturaDyskuZiemi';
import { R_DISK, ccwVecXZ, getCCWAngle, getSurfaceY } from '../../scena3d/dysk3d/wspolneDysku3D';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const EARTH_SPHERE_R_KM = 6371.0;
export const DISK_SCENE_UNIT_KM = 20015.0 / R_EARTH_DISK; // 2354,705882 km / jedn.

/**
 * Trzy ściśle zdefiniowane geometrycznie warianty korytarza wysokościowego ogniska Słońca
 * (bez sztucznych łat — służą do bezpośredniego porównania spójności z osią Ekliptyki 23,44° oraz książką „Serce Ziemi”):
 * - `serce_ziemi_7000`: klasyczny korytarz z „Serca Ziemi” (rozstaw poziomy 20 015 km nad zwrotnikami, spadek ΔY ≈ 6 970 km, kąt 19,20°),
 * - `ecliptic_2344_full_span`: ścisła równoległość 23,44° nad pełnym rozstawem zwrotników 20 015 km (wymaga ΔY = 8 678 km),
 * - `ecliptic_2344_compact_7000`: ścisła równoległość 23,44° przy zachowaniu ΔY = 7 000 km z „Serca Ziemi” (ognisko zwężone do rozstawu 16 146 km).
 */
export type SolarCorridorModelId =
  | 'serce_ziemi_7000'
  | 'ecliptic_2344_full_span'
  | 'ecliptic_2344_compact_7000';

export interface SolarCorridorGeometryInfo {
  id: SolarCorridorModelId;
  labelPl: string;
  rUnits: number;
  yUnits: number;
  rKm: number;
  yKm: number;
  horizontalSpanKm: number;
  seasonalDropKm: number;
  orbitPlaneTiltDeg: number;
  worldPos: THREE.Vector3;
}

export function evaluateSolarCorridorPosition(
  sunLonDeg: number,
  sunDecDeg: number,
  sunRaDeg: number | undefined,
  corridorMode: SolarCorridorModelId = 'serce_ziemi_7000',
  useGoldenPhiMetric = false,
  extraHeightOffsetUnits = 0
): SolarCorridorGeometryInfo {
  const clampedDec = THREE.MathUtils.clamp(sunDecDeg, -OBLIQUITY_DEG, OBLIQUITY_DEG);
  const s = THREE.MathUtils.clamp(clampedDec / OBLIQUITY_DEG, -1, 1);
  const tanObl = Math.tan(OBLIQUITY_RAD);

  let rUnits: number;
  let yUnits: number;
  let horizontalSpanUnits: number;
  let seasonalDropUnits: number;
  let labelPl: string;

  const baseMetricR = useGoldenPhiMetric
    ? decToGoldenDiskRadius(clampedDec, R_DISK)
    : SUN_CORRIDOR_R_MID - s * SUN_CORRIDOR_R_SWING;

  if (corridorMode === 'ecliptic_2344_full_span') {
    // Pełny rozstaw zwrotników ΔX = 8,50 jedn. (20 015 km), kąt dokładnie 23,4393° => ΔY = 8,50 · tan(23,44°) = 3,6852 jedn. (8 677,6 km)
    horizontalSpanUnits = R_DISK;
    seasonalDropUnits = R_DISK * tanObl;
    const halfDrop = seasonalDropUnits * 0.5;
    const yMid = Math.max(halfDrop + 0.56, SUN_CORRIDOR_Y_MID + 0.36); // bezpiecznie nad powierzchnią zimą (+0,92 jedn.)
    rUnits = baseMetricR;
    yUnits = yMid + s * halfDrop + extraHeightOffsetUnits;
    labelPl = 'Ścisła równoległość do Ekliptyki 23,44° (pełny rozstaw 20 015 km · spadek 8 678 km)';
  } else if (corridorMode === 'ecliptic_2344_compact_7000') {
    // Zachowany spadek wysokości ΔY = 7 000 km (2,9728 jedn.) ORAZ ścisły kąt 23,44° => zwężony rozstaw ogniska 16 145,8 km (skala 0,80668)
    seasonalDropUnits = 7000.0 / DISK_SCENE_UNIT_KM;
    horizontalSpanUnits = seasonalDropUnits / tanObl;
    const compression = horizontalSpanUnits / R_DISK;
    const drFromEq = baseMetricR - R_EQUATOR_CIRCLE;
    rUnits = R_EQUATOR_CIRCLE * compression + drFromEq * compression;
    yUnits = SUN_CORRIDOR_Y_MID + s * (seasonalDropUnits * 0.5) + extraHeightOffsetUnits;
    labelPl = 'Ścisłe 23,44° + spadek 7 000 km („Serce Ziemi” · zwężony pierścień ogniska 16 146 km)';
  } else {
    horizontalSpanUnits = R_DISK;
    seasonalDropUnits = SUN_CORRIDOR_Y_SWING * 2.0;
    rUnits = baseMetricR;
    yUnits = SUN_CORRIDOR_Y_MID + s * SUN_CORRIDOR_Y_SWING + extraHeightOffsetUnits;
    labelPl = 'Korytarz „Serca Ziemi” (rozstaw zwrotników 20 015 km · spadek 6 970 km · kąt 19,20°)';
  }

  yUnits = Math.max(0.28, yUnits);
  const raDeg = sunRaDeg ?? eclipticToEquatorialRaDeg(sunLonDeg, 0);
  const dir = ccwVecXZ(1, getCCWAngle(raDeg), 0);
  const worldPos = new THREE.Vector3(dir.x * rUnits, yUnits, dir.z * rUnits);
  const orbitPlaneTiltDeg = Math.atan2(seasonalDropUnits, horizontalSpanUnits) * RAD2DEG;

  return {
    id: corridorMode,
    labelPl,
    rUnits,
    yUnits,
    rKm: rUnits * DISK_SCENE_UNIT_KM,
    yKm: yUnits * DISK_SCENE_UNIT_KM,
    horizontalSpanKm: horizontalSpanUnits * DISK_SCENE_UNIT_KM,
    seasonalDropKm: seasonalDropUnits * DISK_SCENE_UNIT_KM,
    orbitPlaneTiltDeg,
    worldPos,
  };
}

/**
 * Całkuje bezosobliwie (podstawienie r = r_turn + u²) prawdziwy kąt środkowy θ_true(z_app) w wirtualnej
 * sferycznie symetrycznej atmosferze wykładniczej Bouguera n(r) = 1 + Δn0 · exp(-(r - 1)/H_s)
 * od obserwatora na promieniu rObs = 1 + hObsKm / 6371 do powłoki źródłowej rSrc.
 */
export function evalBouguerTrueCentralAngleRad(
  apparentZenithRad: number,
  rObsVirt = 1.0,
  rSrcVirt = 23480.0
): { trueCentralRad: number; refractionRad: number } {
  const zClamped = THREE.MathUtils.clamp(apparentZenithRad, 0.0, Math.PI * 0.56);
  if (zClamped < 1e-8) {
    return { trueCentralRad: 0.0, refractionRad: 0.0 };
  }

  const evalN = (rv: number): number =>
    rv < 1.12 ? 1.0 + ATM_DN0 * Math.exp(-Math.max(0.0, rv - 1.0) / ATM_H_SCALE) : 1.0;

  const nObs = evalN(rObsVirt);
  const b = nObs * rObsVirt * Math.sin(zClamped);

  // Znajdź promień punktu zwrotnego rTurn >= 1.0 (gdzie n(r)·r = b), jeżeli promień patrzy poniżej poziomu lokalnego (z_app > π/2)
  let rStart = rObsVirt;
  let goesDownFirst = false;
  if (zClamped > Math.PI * 0.5 + 1e-9) {
    goesDownFirst = true;
    let lo = 1.0;
    let hi = Math.max(1.0, rObsVirt);
    if (evalN(lo) * lo >= b) {
      rStart = 1.0;
    } else {
      for (let it = 0; it < 36; it++) {
        const mid = 0.5 * (lo + hi);
        if (evalN(mid) * mid >= b) hi = mid;
        else lo = mid;
      }
      rStart = 0.5 * (lo + hi);
    }
  }

  // Całkowanie Gaussa–Legendre'a po podstawieniu r = rBase + u² (brak osobliwości przy u = 0)
  const integrateBranch = (rBase: number, rTop: number, steps: number): number => {
    if (rTop <= rBase + 1e-13) return 0.0;
    const uMax = Math.sqrt(rTop - rBase);
    const du = uMax / steps;
    let sum = 0.0;
    for (let i = 0; i < steps; i++) {
      // Kwadratura 2-punktowa Gaussa–Legendre'a na każdym podprzedziale
      for (const gOff of [0.2113248654051871, 0.7886751345948129]) {
        const u = (i + gOff) * du;
        const r = rBase + u * u;
        const nr = evalN(r) * r;
        const diff = nr * nr - b * b;
        if (diff <= 1e-24) {
          const dndr =
            evalN(rBase) -
            (rBase < 1.12
              ? (rBase * ATM_DN0 * Math.exp(-Math.max(0.0, rBase - 1.0) / ATM_H_SCALE)) / ATM_H_SCALE
              : 0.0);
          const slope2 = Math.max(1e-8, 2.0 * b * dndr);
          sum += (2.0 / (rBase * Math.sqrt(slope2))) * 0.5 * du;
        } else {
          const integrand = (2.0 * u * b) / (r * Math.sqrt(diff));
          sum += integrand * 0.5 * du;
        }
      }
    }
    return sum;
  };

  // Zagęszczamy całkowanie w warstwie atmosferycznej [rStart .. 1.025], powyżej całka analityczna ośrodka n = 1
  const rAtmTop = Math.min(rSrcVirt, Math.max(rObsVirt + 0.02, 1.025));
  let thetaAtm = 0.0;
  if (goesDownFirst) {
    thetaAtm =
      integrateBranch(rStart, rObsVirt, 48) + integrateBranch(rStart, rAtmTop, 96);
  } else {
    thetaAtm = integrateBranch(rObsVirt, rAtmTop, 96);
  }

  let thetaVac = 0.0;
  if (rSrcVirt > rAtmTop) {
    const arg1 = THREE.MathUtils.clamp(b / rAtmTop, -1.0, 1.0);
    const arg2 = THREE.MathUtils.clamp(b / rSrcVirt, -1.0, 1.0);
    thetaVac = Math.asin(arg1) - Math.asin(arg2);
  }

  const trueCentralRad = thetaAtm + thetaVac;
  const vacAngleIfNoAtm =
    zClamped - Math.asin(THREE.MathUtils.clamp((rObsVirt * Math.sin(zClamped)) / rSrcVirt, -1, 1));
  const refractionRad = Math.max(0.0, trueCentralRad - vacAngleIfNoAtm);
  return { trueCentralRad, refractionRad };
}

export interface SolarDiscJacobiTelemetry {
  /** Pozorna wysokość geometryczno-refrakcyjna środka tarczy Słońca nad horyzontem [°] */
  apparentAltDeg: number;
  /** Prawdziwa średnica kątowa Słońca poza atmosferą dla bieżącej daty (ok. 31,98' średnio; 31,46'..32,53' w roku) ['] */
  trueSolarDiameterArcmin: number;
  /** Pozorna pozioma średnica kątowa tarczy Słońca z transportu Jacobiego Plebańskiego–Tamma ['] */
  jacobiHorizontalArcmin: number;
  /** Pozorna pionowa średnica kątowa tarczy Słońca (spłaszczenie refrakcyjne Bouguera przy horyzoncie do ~28,21') ['] */
  jacobiVerticalArcmin: number;
  /** Stosunek spłaszczenia pionowego do poziomego (1,000 w zenicie -> ~0,882 na horyzoncie) */
  aspectRatioVertOverHoriz: number;
  /** Średnica pozorna w modelu prostoliniowym bez kompresji konforemnej ['] */
  straightEuclideanArcmin: number;
  /** Fizyczna średnica jądra ogniskowego Słońca w komorze dla bieżącej wysokości korytarza [km] */
  focalCoreDiameterKm: number;
  /** Lokalna norma izotropii konforemnej w punkcie obserwatora */
  conformalAnisotropyNorm: number;
  /** Efektywny współczynnik rozciągnięcia metra obwodowego */
  waveMeterStretchM: number;
}

/**
 * Rozwiązuje ścisły transport równania odchylenia geodezyjnego Jacobiego dla skończonej tarczy Słońca (~31,98'):
 * - ślad górnego i dolnego brzegu tarczy wyznaczany jest przez bisekcję bezosobliwej całki Bouguera,
 * - składowa pozioma wynika z trójwymiarowej izotropii konforemnej na powierzchni dysku,
 * - dla kontrastu oblicza również pozorne kurczenie się tarczy w modelu prostoliniowym.
 */
export function evaluateSolarDiscJacobiTransport(params: {
  apparentAltDeg: number;
  observerLatDeg: number;
  sunWorldPos: THREE.Vector3;
  observerWorldPos: THREE.Vector3;
  sunDistanceAU?: number;
  observerAltitudeKm?: number;
  tracer?: ToroidalPlebanskiRayTracer;
}): SolarDiscJacobiTelemetry {
  const {
    apparentAltDeg,
    observerLatDeg,
    sunWorldPos,
    observerWorldPos,
    sunDistanceAU = 1.0,
    observerAltitudeKm = 0.0,
  } = params;

  // Rzeczywisty promień kątowy Słońca (średnio 959,63" = 15,9938' => średnica 31,9877', w pobliżu równonocy ~31,98')
  const dAU = Math.max(0.95, Math.min(1.05, sunDistanceAU));
  const trueHalfAngleRad = ((959.63 / dAU) / 3600.0) * DEG2RAD;
  const trueDiameterArcmin = trueHalfAngleRad * 2.0 * RAD2DEG * 60.0;

  const rObsVirt = 1.0 + Math.max(0.0, observerAltitudeKm) / EARTH_SPHERE_R_KM;
  const rSrcVirt = 23455.0 * dAU;

  // Maksymalny kąt zenitalny bez wejścia pod nieprzezroczystą powierzchnię dysku (r = 1) dla dolnego brzegu tarczy
  const nGround = 1.0 + ATM_DN0;
  const nObs = 1.0 + ATM_DN0 * Math.exp(-(rObsVirt - 1.0) / ATM_H_SCALE);
  const maxGrazingZ = Math.PI * 0.5 + Math.acos(THREE.MathUtils.clamp(nGround / (nObs * rObsVirt), 0.0, 1.0));
  const thetaHorizonGraze = evalBouguerTrueCentralAngleRad(maxGrazingZ, rObsVirt, rSrcVirt).trueCentralRad;

  // Bisekcja pozornego kąta zenitalnego w przedziale [0 .. maxGrazingZ]
  const solveApparentZForTrueTheta = (targetTheta: number): number => {
    if (targetTheta <= 1e-9) return 0.0;
    if (targetTheta >= thetaHorizonGraze) return maxGrazingZ;
    let lo = 0.0;
    let hi = maxGrazingZ;
    for (let it = 0; it < 36; it++) {
      const mid = 0.5 * (lo + hi);
      const th = evalBouguerTrueCentralAngleRad(mid, rObsVirt, rSrcVirt).trueCentralRad;
      if (th < targetTheta) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  };

  const clampedAltDeg = THREE.MathUtils.clamp(apparentAltDeg, 0.0, 89.99);
  const zCenterApp = Math.min(maxGrazingZ, (90.0 - clampedAltDeg) * DEG2RAD);
  // Gdy dolny brzeg dotyka lub mija horyzont, mierzymy pełną spłaszczoną tarczę styczną dolnym brzegiem do horyzontu
  const thetaCenterTrue = Math.min(
    thetaHorizonGraze - trueHalfAngleRad,
    evalBouguerTrueCentralAngleRad(zCenterApp, rObsVirt, rSrcVirt).trueCentralRad
  );

  let jacobiVertRad: number;
  if (thetaCenterTrue <= trueHalfAngleRad * 1.02) {
    const zEdge = solveApparentZForTrueTheta(trueHalfAngleRad);
    jacobiVertRad = 2.0 * zEdge;
  } else {
    const zUpper = solveApparentZForTrueTheta(thetaCenterTrue - trueHalfAngleRad);
    const zLower = solveApparentZForTrueTheta(thetaCenterTrue + trueHalfAngleRad);
    jacobiVertRad = Math.max(1e-6, zLower - zUpper);
  }

  // Składowa pozioma z symetrii sferycznej niezmiennika Bouguera + weryfikacja konforemności 3D
  const activeTracer = params.tracer ?? getSharedPlebanskiRayTracer(R_DISK);
  const { mObs } = computeObserverWaveStretchM(observerLatDeg);
  const clampedObsLat = Math.max(-89.28, Math.min(89.28, observerLatDeg));
  const rhoObs = Math.max(1e-4, ((90.0 - clampedObsLat) / 180.0) * R_DISK);
  const { g } = activeTracer.computeMetric(0, 1e-5, rhoObs, {
    observerLatDeg,
    uObsRad: 0,
  });
  const lam2 = (g[0][0] + g[1][1] + g[2][2]) / 3.0;
  let maxAniso = 0.0;
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const err = Math.abs(g[i][j] / lam2 - (i === j ? 1.0 : 0.0));
      if (err > maxAniso) maxAniso = err;
    }
  }

  const jacobiHorizRad =
    zCenterApp > 1e-4 && thetaCenterTrue > 1e-4
      ? 2.0 * trueHalfAngleRad * (Math.sin(zCenterApp) / Math.sin(thetaCenterTrue))
      : 2.0 * trueHalfAngleRad;

  // Kontrast modelu prostoliniowego: Słońce o stałej średnicy fizycznej skalibrowanej do 31,98' w zenicie równonocy (y = 2,40 jedn. = 5 651 km)
  const refZenithHeightUnits = SUN_CORRIDOR_Y_MID; // 2,40 jedn. (5 651,3 km)
  const fixedEuclideanDiameterUnits =
    2.0 * refZenithHeightUnits * Math.tan(trueHalfAngleRad);
  const euclidDistUnits = Math.max(0.15, sunWorldPos.distanceTo(observerWorldPos));
  const straightEuclideanRad = 2.0 * Math.atan((0.5 * fixedEuclideanDiameterUnits) / euclidDistUnits);

  const focalCoreDiameterKm =
    2.0 * Math.max(0.2, sunWorldPos.y) * DISK_SCENE_UNIT_KM * Math.tan(trueHalfAngleRad);

  const jacobiHorizontalArcmin = jacobiHorizRad * RAD2DEG * 60.0;
  const jacobiVerticalArcmin = jacobiVertRad * RAD2DEG * 60.0;

  return {
    apparentAltDeg,
    trueSolarDiameterArcmin: trueDiameterArcmin,
    jacobiHorizontalArcmin,
    jacobiVerticalArcmin,
    aspectRatioVertOverHoriz: jacobiVerticalArcmin / Math.max(1e-6, jacobiHorizontalArcmin),
    straightEuclideanArcmin: straightEuclideanRad * RAD2DEG * 60.0,
    focalCoreDiameterKm,
    conformalAnisotropyNorm: maxAniso,
    waveMeterStretchM: mObs,
  };
}

export interface AltitudeHorizonProbeResult {
  observerAltitudeKm: number;
  apparentHorizonDipDeg: number;
  geometricHorizonSunDeg: number;
  sunriseAdvanceMinutesEquinox: number;
}

/**
 * Sonda wysokościowa obserwatora (0..40 km n.p.m. — poziom morza, szczyty górskie, samolot 11 km, balon stratosferyczny 36 km):
 * wylicza dokładne obniżenie horyzontu optycznego z niezmiennika Bouguera oraz przyspieszenie momentu wschodu Słońca.
 */
export function evaluateAltitudeHorizonDipProbe(
  observerAltitudeKm: number,
  observerLatDeg = 0
): AltitudeHorizonProbeResult {
  const hKm = Math.max(0.0, Math.min(80.0, observerAltitudeKm));
  const rObs = 1.0 + hKm / EARTH_SPHERE_R_KM;
  const nGround = 1.0 + ATM_DN0;
  const nObs = 1.0 + ATM_DN0 * Math.exp(-(rObs - 1.0) / ATM_H_SCALE);

  // Promień muskający powierzchnię (r_turn = 1): nObs · rObs · cos(α_dip) = nGround · 1
  const cosDip = THREE.MathUtils.clamp(nGround / (nObs * rObs), 0.0, 1.0);
  const dipRad = Math.acos(cosDip);
  const apparentHorizonDipDeg = dipRad * RAD2DEG;

  // Całkowity kąt prawdziwy dla promienia muskającego powierzchnię z wysokości hKm
  const grazeRes = evalBouguerTrueCentralAngleRad(Math.PI * 0.5 + dipRad, rObs, 23455.0);
  const solarSemiDiamDeg = 16.0 / 60.0;
  const geometricHorizonSunDeg = 90.0 - grazeRes.trueCentralRad * RAD2DEG - solarSemiDiamDeg;

  // Przyspieszenie wschodu względem poziomu morza (-0,8338°)
  const extraGeoDepthDeg = Math.max(0.0, -geometricHorizonSunDeg - Math.abs(SOLAR_HORIZON_GEO_DEG));
  const cosLat = Math.max(0.15, Math.cos(observerLatDeg * DEG2RAD));
  const sunriseAdvanceMinutesEquinox = (extraGeoDepthDeg / (15.0 * cosLat)) * 60.0;

  return {
    observerAltitudeKm: hKm,
    apparentHorizonDipDeg,
    geometricHorizonSunDeg,
    sunriseAdvanceMinutesEquinox,
  };
}

export interface GeodesicBendingDiagnostics {
  /** Maksymalna krzywizna przestrzenna wzdłuż promienia [1 / jedn. sceny] */
  maxCurvaturePerUnit: number;
  /** Wysokość nad powierzchnią dysku, na której zachodzi najsilniejsze zakrzywienie promienia [km] */
  peakBendingAltitudeKm: number;
  /** Promień od osi północnej w punkcie najsilniejszego ugięcia [km] */
  peakBendingRadiusKm: number;
  /** Całkowite odchylenie kątowe 3D między prostą cięciwą źródło->obserwator a rzeczywistym wektorem wejścia w oko [°] */
  total3DDeflectionDeg: number;
  /** Azymutalne (boczne) ugięcie soczewkujące promienia w płaszczyźnie poziomej [°] */
  azimuthalLensingBendDeg: number;
  /** Minimalny prześwit promienia nad wklęsłą misą oceaniczną na odcinku przelotu [km] */
  minDishClearanceKm: number;
  /** Całkowita długość łuku geodezyjnej w przestrzeni modelu [km] */
  geodesicArcLengthKm: number;
}

/**
 * Analizuje profil przestrzennego zakrzywienia geodezyjnej:
 * wskazuje dokładnie w jakiej warstwie wysokościowej (w km nad dyskiem) światło najsilniej skręca
 * oraz mierzy boczne soczewkowanie azymutalne i prześwit nad misą hydrostatyczną.
 */
export function analyzeGeodesicBendingProfile(
  ptsWorld: readonly THREE.Vector3[],
  concavityMultiplier = 1.0
): GeodesicBendingDiagnostics {
  const n = ptsWorld.length;
  if (n < 3) {
    return {
      maxCurvaturePerUnit: 0,
      peakBendingAltitudeKm: 0,
      peakBendingRadiusKm: 0,
      total3DDeflectionDeg: 0,
      azimuthalLensingBendDeg: 0,
      minDishClearanceKm: 0,
      geodesicArcLengthKm: 0,
    };
  }

  let maxKappa = 0;
  let peakAltUnits = 0;
  let peakRadUnits = 0;
  let minClearanceUnits = Infinity;
  let arcLenUnits = 0;

  for (let i = 1; i < n; i++) {
    arcLenUnits += ptsWorld[i].distanceTo(ptsWorld[i - 1]);
  }

  // Pomijamy ostatnie 2 węzły kotwiczące przy samym obserwatorze, mierząc fizyczne ugięcie pola w komorze
  const iEnd = Math.max(2, n - 2);
  for (let i = 1; i < iEnd; i++) {
    const pPrev = ptsWorld[i - 1];
    const pCur = ptsWorld[i];
    const pNext = ptsWorld[i + 1];

    const rCur = Math.hypot(pCur.x, pCur.z);
    const surfY = rCur <= R_DISK ? getSurfaceY(rCur, concavityMultiplier) : getSurfaceY(R_DISK, concavityMultiplier);
    const clearance = pCur.y - surfY;
    if (i < n - 1 && rCur <= R_DISK) {
      minClearanceUnits = Math.min(minClearanceUnits, clearance);
    }

    const d1x = pCur.x - pPrev.x;
    const d1y = pCur.y - pPrev.y;
    const d1z = pCur.z - pPrev.z;
    const d2x = pNext.x - pCur.x;
    const d2y = pNext.y - pCur.y;
    const d2z = pNext.z - pCur.z;
    const len1 = Math.hypot(d1x, d1y, d1z);
    const len2 = Math.hypot(d2x, d2y, d2z);
    if (len1 < 1e-6 || len2 < 1e-6) continue;

    const u1x = d1x / len1;
    const u1y = d1y / len1;
    const u1z = d1z / len1;
    const u2x = d2x / len2;
    const u2y = d2y / len2;
    const u2z = d2z / len2;

    const cx = u1y * u2z - u1z * u2y;
    const cy = u1z * u2x - u1x * u2z;
    const cz = u1x * u2y - u1y * u2x;
    const sinAng = Math.hypot(cx, cy, cz);
    const ds = 0.5 * (len1 + len2);
    const kappa = sinAng / Math.max(1e-5, ds);

    if (kappa > maxKappa) {
      maxKappa = kappa;
      peakAltUnits = Math.max(0, clearance);
      peakRadUnits = rCur;
    }
  }

  const pSrc = ptsWorld[0];
  const pObs = ptsWorld[n - 1];
  const pPreObs = ptsWorld[Math.max(0, n - 2)];

  const chordFromObs = pSrc.clone().sub(pObs);
  const tangentFromObs = pPreObs.clone().sub(pObs);
  let total3DDeflectionDeg = 0;
  let azimuthalLensingBendDeg = 0;

  if (chordFromObs.lengthSq() > 1e-10 && tangentFromObs.lengthSq() > 1e-10) {
    const cUnit = chordFromObs.clone().normalize();
    const tUnit = tangentFromObs.clone().normalize();
    total3DDeflectionDeg =
      Math.acos(THREE.MathUtils.clamp(cUnit.dot(tUnit), -1, 1)) * RAD2DEG;

    const cHorizLen = Math.hypot(chordFromObs.x, chordFromObs.z);
    const tHorizLen = Math.hypot(tangentFromObs.x, tangentFromObs.z);
    if (cHorizLen > 1e-5 && tHorizLen > 1e-5) {
      const dotH =
        (chordFromObs.x * tangentFromObs.x + chordFromObs.z * tangentFromObs.z) /
        (cHorizLen * tHorizLen);
      azimuthalLensingBendDeg =
        Math.acos(THREE.MathUtils.clamp(dotH, -1, 1)) * RAD2DEG;
    }
  }

  if (!Number.isFinite(minClearanceUnits)) minClearanceUnits = 0;

  return {
    maxCurvaturePerUnit: maxKappa,
    peakBendingAltitudeKm: peakAltUnits * DISK_SCENE_UNIT_KM,
    peakBendingRadiusKm: peakRadUnits * DISK_SCENE_UNIT_KM,
    total3DDeflectionDeg,
    azimuthalLensingBendDeg,
    minDishClearanceKm: minClearanceUnits * DISK_SCENE_UNIT_KM,
    geodesicArcLengthKm: arcLenUnits * DISK_SCENE_UNIT_KM,
  };
}

export interface DailyCardinalSolarEvents {
  sunriseAsc: Date | null;
  culminationMc: Date;
  sunsetDsc: Date | null;
  antiCulminationIc: Date;
  isPolarDay24h: boolean;
  isPolarNight24h: boolean;
}

/**
 * Wyznacza z sekundową dokładnością cztery węzłowe chwile bieżącej doby słonecznej dla (lat, lon):
 * - Wschód Słońca (przejście Słońca przez oś ASC / próg horyzontu topocentrycznego),
 * - Górowanie Słońca (przejście Słońca przez oś MC — maksimum wysokości),
 * - Zachód Słońca (przejście Słońca przez oś DSC / próg horyzontu topocentrycznego),
 * - Dołowanie Słońca (przejście Słońca przez oś IC — minimum wysokości / północ słoneczna).
 */
export function computeDailyCardinalSolarEvents(
  referenceDate: Date,
  latDeg: number,
  lonDeg: number
): DailyCardinalSolarEvents {
  const safeLat = Math.max(-89.95, Math.min(89.95, Number.isFinite(latDeg) ? latDeg : 0));
  const safeLon = Math.max(-180, Math.min(180, Number.isFinite(lonDeg) ? lonDeg : 0));
  const obs = new Astronomy.Observer(safeLat, safeLon, 0);

  // Przybliżone lokalne południe słoneczne w bieżącym dniu UTC wokół referenceDate
  const dayStartUtc = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate(),
    0,
    0,
    0
  );
  let approxNoonMs = dayStartUtc + (12.0 - safeLon / 15.0) * 3600_000;
  while (approxNoonMs - referenceDate.getTime() > 14 * 3600_000) approxNoonMs -= 86400_000;
  while (referenceDate.getTime() - approxNoonMs > 14 * 3600_000) approxNoonMs += 86400_000;

  const evalSunTopoAlt = (ms: number): number => {
    const dt = new Date(ms);
    if (isDe440KernelReady()) {
      const frame = buildSpecTimeAndEarthFrame(dt, safeLat, safeLon, 0);
      const sunState = reduceBodyAstrometricAtFrame(10, frame, safeLat, true);
      if (sunState) {
        return sunState.altitudeDeg;
      }
    }
    const t = new Astronomy.AstroTime(dt);
    const eq = Astronomy.Equator(Astronomy.Body.Sun, t, obs, true, true);
    const hor = Astronomy.Horizon(t, obs, eq.ra, eq.dec, 'normal');
    return hor.altitude;
  };

  // Złoty podział / poszukiwanie maksimum (MC) i minimum (IC) z dokładnością < 0,5 s
  const refineExtremum = (centerMs: number, findMax: boolean): number => {
    let a = centerMs - 1.5 * 3600_000;
    let b = centerMs + 1.5 * 3600_000;
    const invPhi = 0.6180339887498949;
    let c = b - (b - a) * invPhi;
    let d = a + (b - a) * invPhi;
    let fc = evalSunTopoAlt(c);
    let fd = evalSunTopoAlt(d);
    for (let it = 0; it < 28; it++) {
      const betterLeft = findMax ? fc > fd : fc < fd;
      if (betterLeft) {
        b = d;
        d = c;
        fd = fc;
        c = b - (b - a) * invPhi;
        fc = evalSunTopoAlt(c);
      } else {
        a = c;
        c = d;
        fc = fd;
        d = a + (b - a) * invPhi;
        fd = evalSunTopoAlt(d);
      }
    }
    return 0.5 * (a + b);
  };

  const noonMs = refineExtremum(approxNoonMs, true);
  const midnightBeforeMs = refineExtremum(noonMs - 12 * 3600_000, false);
  const midnightAfterMs = refineExtremum(noonMs + 12 * 3600_000, false);

  const altMax = evalSunTopoAlt(noonMs);
  const altMinBefore = evalSunTopoAlt(midnightBeforeMs);
  const altMinAfter = evalSunTopoAlt(midnightAfterMs);
  const thresh = SOLAR_TOPO_ALT_THRESHOLD_DEG;

  const bisectHorizonCrossing = (tLow: number, tHigh: number): Date | null => {
    const fLow = evalSunTopoAlt(tLow) - thresh;
    const fHigh = evalSunTopoAlt(tHigh) - thresh;
    if (fLow * fHigh > 0) return null;
    let lo = tLow;
    let hi = tHigh;
    let flo = fLow;
    for (let it = 0; it < 26; it++) {
      const mid = 0.5 * (lo + hi);
      const fmid = evalSunTopoAlt(mid) - thresh;
      if (flo * fmid <= 0) {
        hi = mid;
      } else {
        lo = mid;
        flo = fmid;
      }
    }
    return new Date(Math.round(0.5 * (lo + hi)));
  };

  const sunriseAsc = bisectHorizonCrossing(midnightBeforeMs, noonMs);
  const sunsetDsc = bisectHorizonCrossing(noonMs, midnightAfterMs);
  const antiCulminationMs =
    Math.abs(referenceDate.getTime() - midnightBeforeMs) <
    Math.abs(referenceDate.getTime() - midnightAfterMs)
      ? midnightBeforeMs
      : midnightAfterMs;

  const isPolarDay24h = altMinBefore >= thresh && altMinAfter >= thresh && altMax >= thresh;
  const isPolarNight24h = altMax < thresh;

  return {
    sunriseAsc,
    culminationMc: new Date(Math.round(noonMs)),
    sunsetDsc,
    antiCulminationIc: new Date(Math.round(antiCulminationMs)),
    isPolarDay24h,
    isPolarNight24h,
  };
}

/**
 * Pomocnicza funkcja wyznaczająca kierunek wejścia promienia topocentrycznego na dysku (również dla metryki Złotego Dysku).
 */
export function computeObserverDiskWorldAndBasis(
  latDeg: number,
  lonDeg: number,
  diskRotY: number,
  useGoldenPhiMetric = false,
  concavityMultiplier = 1.0,
  yLift = 0.003
): {
  rUnits: number;
  worldPos: THREE.Vector3;
  eNorth: THREE.Vector3;
  eEast: THREE.Vector3;
  eUp: THREE.Vector3;
} {
  const clampedLat = THREE.MathUtils.clamp(latDeg, -90, 90);
  const rUnits = useGoldenPhiMetric
    ? decToGoldenDiskRadius(clampedLat, R_DISK)
    : projectGleasonDiskPolar(clampedLat, lonDeg, R_DISK).r;
  const rot = lonDeg * DEG2RAD + diskRotY;
  const ySurf = getSurfaceY(rUnits, concavityMultiplier) + yLift;
  const worldPos = new THREE.Vector3(
    rUnits * Math.sin(rot),
    ySurf,
    rUnits * Math.cos(rot)
  );
  const eNorth = new THREE.Vector3(-Math.sin(rot), 0, -Math.cos(rot));
  const eEast = new THREE.Vector3(Math.cos(rot), 0, -Math.sin(rot));
  const eUp = new THREE.Vector3(0, 1, 0);
  return { rUnits, worldPos, eNorth, eEast, eUp };
}

export function buildTopocentricArrivalUnitWorld(
  eNorth: THREE.Vector3,
  eEast: THREE.Vector3,
  azDeg: number,
  altDeg: number
): THREE.Vector3 {
  const azRad = azDeg * DEG2RAD;
  const elRad = THREE.MathUtils.clamp(Math.max(0.05, altDeg) * DEG2RAD, 0, Math.PI * 0.4995);
  const horiz = new THREE.Vector3()
    .addScaledVector(eNorth, Math.cos(azRad))
    .addScaledVector(eEast, Math.sin(azRad))
    .normalize();
  return new THREE.Vector3(
    horiz.x * Math.cos(elRad),
    Math.sin(elRad),
    horiz.z * Math.cos(elRad)
  ).normalize();
}

export { computeTopocentricCompassAzimuthDeg };
