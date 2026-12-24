import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CelestialPosition } from '../../typy/astrologia';
import { decToGoldenDiskRadius } from '../../narzedzia/rachubaKosmogramu';
import { buildSpecTimeAndEarthFrame } from '../../astronomia/silnikEfemeryd';
import { projectGleasonDiskPolar } from '../../narzedzia/teksturaDyskuZiemi';
import {
  R_SPINDLE_EQUATOR,
  WHEELER_PURPLE_CROWN_DOCK_R,
  evalUpperPurpleHyperbolaChaliceRadius,
  getSpindleTorusProfile,
} from '../../narzedzia/wysokosciLeja';
import {
  ERGO3_RIM_Y_AT_DISK_R,
  WHEELER_OPTICAL_MAX_TILT_DEG,
  evalDeformedInnerSpindlePointLocal,
  evalSmoothWheelerVortexTiltDeg,
  getActiveM3Config,
} from '../../narzedzia/odwzorowanieTrojdzielneKerra';
import {
  AST_PLANE_Y,
  Disk3DFrame,
  R_DISK,
  SpherePlaneCircle,
  Z_INNER_RADIUS,
  Z_OUTER_RADIUS,
  Z_SCALE_OUTER_RADIUS,
  ccwVecXZ,
  getCCWAngle,
  getSurfaceY,
} from './wspolneDysku3D';

// 1. Koło 1 (Płaski, ażurowy Limbus Równika Niebieskiego i Czasu Gwiazdowego w y = 0 wokół rantu dysku 8,50):
export const GYRO_RING1_INNER_R = 8.54;
export const GYRO_RING1_MID_R = 8.94;
export const GYRO_RING1_OUTER_R = 9.46;

// 2. Koło 2 (Środkowa ażurowa obręcz ekliptyczna 23,44° wokół powłoki Werteksu 8,50 · φ ≈ 13,7533):
export const GYRO_RING2_INNER_R = 13.78;
export const GYRO_RING2_MID_R = 14.22;
export const GYRO_RING2_OUTER_R = 14.86;

// 3. Górna Tarcza Horoskopu na szczycie Szerokiej Hiperboli (+22,13, styk z koroną ostatniego fioletowego torusa wokół planet zewnętrznych i MC):
export const UPPER_HYPERBOLA_DIAL_INNER_R = WHEELER_PURPLE_CROWN_DOCK_R; // ≈ 16,1237
export const UPPER_HYPERBOLA_DIAL_MID_R = WHEELER_PURPLE_CROWN_DOCK_R + 0.46; // ≈ 16,5837
export const UPPER_HYPERBOLA_DIAL_OUTER_R = WHEELER_PURPLE_CROWN_DOCK_R + 1.06; // ≈ 17,1837

// 4. Ścisły kąt połówkowy precesji żyromagnetycznej Kena Wheelera:
//    180° / (2 · φ³) ≈ 21,246118° (re-eksportowany ze wspólnego źródła odwzorowanieTrojdzielneKerra.ts)
export { WHEELER_OPTICAL_MAX_TILT_DEG, evalSmoothWheelerVortexTiltDeg };
export const CORIOLIS_MAX_TWIST_RAD = 0.42;
export const CAM2_TELECENTRIC_DIST = 560.0;

export interface ExtendedDisk3DFrame extends Disk3DFrame {
  gmstDeg: number;
  ramcDeg: number;
  obliquityRad: number;
  siderealEclipticQuat: THREE.Quaternion;
  uEast: THREE.Vector3;
  uNorth: THREE.Vector3;
  uZenith: THREE.Vector3;
  eclipticNormalUnit: THREE.Vector3;
  eclipticBasisE1: THREE.Vector3;
  eclipticBasisE2: THREE.Vector3;
  observerHorizonNormalCel: THREE.Vector3;
  observerPrimeVerticalNormalCel: THREE.Vector3;
  observerMeridianNormalCel: THREE.Vector3;
  vortexTiltDeg: number;
  vortexTiltRad: number;
  coriolisTwistRad: number;
  isSubpolarInverted: boolean;
  evalEclipticDirectionWorld: (lonDeg: number) => THREE.Vector3;
  evalObserverHorizonAxisUnit: (lonDeg: number) => THREE.Vector3;
  evalShearedVortexEclipticPoint: (
    yHeight: number,
    radius: number,
    eclLonDeg: number,
    eclLatDeg?: number
  ) => THREE.Vector3;
  /** Kierunek długości ekliptycznej rzutowany prostopadle do osi wiru (azymut na płaskim kołnierzu hiperboli). */
  evalAxialFlangeDirection: (eclLonDeg: number) => THREE.Vector3;
  /** Punkt na płaskim kołnierzu ⊥ osi wiru: oś·h + r·kierunek(λ) — ten sam odczyt stopnia co na kole ekliptyki. */
  evalAxialFlangePoint: (yHeight: number, radius: number, eclLonDeg: number) => THREE.Vector3;
  /**
   * Przenosi punkt lokalny tarczy zbudowanej w płaszczyźnie ekliptyki (x,z = płaszczyzna koła, y = odsunięcie normalne)
   * na płaski kołnierz ⊥ osi wiru z zachowaniem promienia i odczytu długości ekliptycznej.
   */
  mapEclipticDialLocalToFlange: (local: THREE.Vector3) => THREE.Vector3;
}

const _xAxis = new THREE.Vector3(1, 0, 0);
const _yAxis = new THREE.Vector3(0, 1, 0);
const _cam2SightUnit = new THREE.Vector3();
const _cam2EclNormal = new THREE.Vector3();
const _cam2UpVec = new THREE.Vector3();
const _cam2RightVec = new THREE.Vector3();
const _cam2Pos = new THREE.Vector3();
const _cam2BasisMat = new THREE.Matrix4();
const _originTarget = new THREE.Vector3(0, 0, 0);
const _normalnaMisy = new THREE.Vector3(0, 1, 0);

export function computeDisk3DFrame(params: {
  earthDiskGroup?: THREE.Group | null;
  locationMarker?: THREE.Group | null;
  positions: CelestialPosition[];
  lat: number;
  lon: number;
  currentDate: Date;
  concavityMultiplier: number;
  polarCentered?: boolean;
  trilobeReuleauxMode?: boolean;
  useGoldenPhiRadialMetric?: boolean;
}): ExtendedDisk3DFrame {
  const {
    earthDiskGroup,
    locationMarker,
    positions,
    lat,
    lon,
    currentDate,
    concavityMultiplier,
    polarCentered = true,
    trilobeReuleauxMode = false,
    useGoldenPhiRadialMetric = false,
  } = params;

  const activeM3Cfg = getActiveM3Config(trilobeReuleauxMode);
  const ascLonVal = positions.find((p) => p.id === 'Asc')?.lon ?? 0;
  const mcLonVal = positions.find((p) => p.id === 'MC')?.lon ?? 0;
  const ascAngle = getCCWAngle(ascLonVal);
  const mcAngle = getCCWAngle(mcLonVal);

  // 1. POŁOŻENIE OBSERWATORA NA TARCZY I OBRÓT GWIAZDOWY DYSKU W PŁASZCZYŹNIE BEZWŁADNOŚCI (y = 0)
  const clampedLat = Math.max(-90, Math.min(90, Number.isFinite(lat) ? lat : 0));
  const safeLon = Math.max(-180, Math.min(180, Number.isFinite(lon) ? lon : 0));
  const phiRad = (clampedLat * Math.PI) / 180;
  const observerLonRad = (safeLon * Math.PI) / 180;

  const gleasonPolar = projectGleasonDiskPolar(clampedLat, safeLon, R_DISK);
  const observerR = useGoldenPhiRadialMetric
    ? decToGoldenDiskRadius(clampedLat, R_DISK)
    : gleasonPolar.r;

  const getDiskSurfaceY = (r: number): number => getSurfaceY(r, concavityMultiplier);
  const obsLocalY = getDiskSurfaceY(observerR);

  const localGpsVec = new THREE.Vector3(
    observerR * Math.sin(observerLonRad),
    obsLocalY,
    observerR * Math.cos(observerLonRad)
  );
  if (locationMarker) {
    locationMarker.position.copy(localGpsVec);
    const dr = 0.01;
    const rP = Math.min(R_DISK, observerR + dr);
    const rM = Math.max(0, observerR - dr);
    const nachylenieZbocza =
      rP > rM + 1e-6 ? (getDiskSurfaceY(rP) - getDiskSurfaceY(rM)) / (rP - rM) : 0;
    _normalnaMisy
      .set(
        -nachylenieZbocza * Math.sin(observerLonRad),
        1,
        -nachylenieZbocza * Math.cos(observerLonRad)
      )
      .normalize();
    locationMarker.quaternion.setFromUnitVectors(_yAxis, _normalnaMisy);
  }

  const specFrame = buildSpecTimeAndEarthFrame(currentDate, clampedLat, safeLon, 0);
  const obliquityRad = specFrame.epsTrueRad;
  const gmstDeg = specFrame.gastDeg;
  const ramcDeg = specFrame.ramcDeg;
  const ramcAngle = getCCWAngle(ramcDeg);
  const diskRotY = ramcAngle + Math.PI * 0.5 - observerLonRad;

  const diskCenterWorld = new THREE.Vector3(0, 0, 0);
  const diskCenterXZ = new THREE.Vector3(0, 0, 0);

  let obsWorldPos: THREE.Vector3;
  if (earthDiskGroup) {
    earthDiskGroup.rotation.set(0, diskRotY, 0);
    earthDiskGroup.position.copy(diskCenterWorld);
    earthDiskGroup.updateMatrixWorld(true);
    obsWorldPos = earthDiskGroup.localToWorld(localGpsVec.clone());
  } else {
    obsWorldPos = localGpsVec.clone().applyAxisAngle(_yAxis, diskRotY).add(diskCenterWorld);
  }
  const obsWorldXZ = new THREE.Vector3(obsWorldPos.x, 0, obsWorldPos.z);
  const gpsAxisPivot = new THREE.Vector3(obsWorldPos.x, obsWorldPos.y + AST_PLANE_Y, obsWorldPos.z);

  const sinRamc = Math.sin(ramcAngle);
  const cosRamc = Math.cos(ramcAngle);
  const sinPhi = Math.sin(phiRad);
  const cosPhi = Math.cos(phiRad);

  // Poziomy wektor południka geograficznego od (0,0,0) przez obsWorldXZ ku rantowi (RAMC):
  const meridianOutUnitXZ = new THREE.Vector3(cosRamc, 0, -sinRamc).normalize();
  const uEast = new THREE.Vector3(-sinRamc, 0, -cosRamc).normalize();
  const uNorth = meridianOutUnitXZ.clone().negate();
  const uZenith = new THREE.Vector3(0, 1, 0);

  // Wektory normalne trzech wzajemnie ortogonalnych wielkich kół obserwatora przecinających naturalną Ekliptykę:
  const observerMeridianNormalCel = uEast.clone();
  const observerHorizonNormalCel = new THREE.Vector3()
    .addScaledVector(meridianOutUnitXZ, cosPhi)
    .addScaledVector(_yAxis, sinPhi)
    .normalize();
  const observerPrimeVerticalNormalCel = new THREE.Vector3()
    .addScaledVector(meridianOutUnitXZ, -sinPhi)
    .addScaledVector(_yAxis, cosPhi)
    .normalize();

  // Jednorodny wyróżnik okna inwersji podbiegunowej: D_hom(RAMC, φ) = cos(φ)·cos(ε) + sin(φ)·sin(ε)·sin(RAMC) < 0
  const polarDiscHomogeneous =
    cosPhi * Math.cos(obliquityRad) + sinPhi * Math.sin(obliquityRad) * sinRamc;
  const isSubpolarInverted = polarDiscHomogeneous < -1e-7;

  // 3. NATURALNE NACHYLENIE EKLEPTYCZNE KÓŁ 2 i 3 (ε ≈ 23,44°, PEŁNA ZGODNOŚĆ Z TOREM SŁOŃCA)
  const siderealEclipticQuat = new THREE.Quaternion().setFromAxisAngle(_xAxis, obliquityRad);
  const horoscopeTiltQuat = siderealEclipticQuat.clone();

  const eclipticBasisE1 = new THREE.Vector3(1, 0, 0)
    .applyQuaternion(horoscopeTiltQuat)
    .normalize();
  const eclipticBasisE2 = new THREE.Vector3(0, 0, -1)
    .applyQuaternion(horoscopeTiltQuat)
    .normalize();
  const eclipticNormalUnit = new THREE.Vector3(0, 1, 0)
    .applyQuaternion(horoscopeTiltQuat)
    .normalize();

  // 4. GŁADKIE (C∞) SYMETRYCZNE POCHYLENIE OSI OBSERWATORA I GÓRNEGO WIRU PLANET Z POWROTEM ZA RÓWNIKIEM
  //    (0° na +90° Pn. -> 21,246118° na Równiku -> symetryczny powrót 0° na -90° Pd., z wygładzeniem sqrt(lat² + ε²)) + SKRĘT CORIOLISA
  const vortexTiltDeg = evalSmoothWheelerVortexTiltDeg(clampedLat);
  const vortexTiltRad = (vortexTiltDeg * Math.PI) / 180;
  const coriolisTwistRad = CORIOLIS_MAX_TWIST_RAD * sinPhi;

  const obsHorizLen = Math.hypot(obsWorldXZ.x, obsWorldXZ.z);
  const poleToGpsDirXZ =
    obsHorizLen > 1e-5
      ? new THREE.Vector3(obsWorldXZ.x / obsHorizLen, 0, obsWorldXZ.z / obsHorizLen)
      : meridianOutUnitXZ.clone();

  const tiltRotAxis = new THREE.Vector3().crossVectors(_yAxis, meridianOutUnitXZ);
  const tiltQuat =
    vortexTiltRad > 1e-6 && tiltRotAxis.lengthSq() > 1e-10
      ? new THREE.Quaternion().setFromAxisAngle(tiltRotAxis.normalize(), vortexTiltRad)
      : new THREE.Quaternion();

  const observerAxisUnit = new THREE.Vector3(0, 1, 0).applyQuaternion(tiltQuat).normalize();
  const localObserverAxisUnit = observerAxisUnit.clone();

  const evalEclipticDirectionWorld = (lonDeg: number): THREE.Vector3 => {
    const a = getCCWAngle(lonDeg);
    return new THREE.Vector3()
      .addScaledVector(eclipticBasisE1, Math.cos(a))
      .addScaledVector(eclipticBasisE2, Math.sin(a))
      .normalize();
  };

  const evalObserverHorizonAxisUnit = (lonDeg: number): THREE.Vector3 => {
    const v = evalEclipticDirectionWorld(lonDeg);
    v.y = 0;
    if (v.lengthSq() < 1e-10) {
      return uEast.clone();
    }
    return v.normalize();
  };

  // Ukośny stożek kołowy nad bazą ekliptyczną z grzbietem wzdłuż osi obserwatora u_obs:
  // gwarantuje brak paralaksy kątowej planet zewnętrznych w Kamerze 2 (kolimacja Scheimpfluga)
  const evalShearedVortexEclipticPoint = (
    yHeight: number,
    radius: number,
    eclLonDeg: number,
    eclLatDeg = 0
  ): THREE.Vector3 => {
    const lam = getCCWAngle(eclLonDeg);
    const bet = (eclLatDeg * Math.PI) / 180;
    const pt = observerAxisUnit
      .clone()
      .multiplyScalar(yHeight)
      .addScaledVector(eclipticBasisE1, radius * Math.cos(lam))
      .addScaledVector(eclipticBasisE2, radius * Math.sin(lam));
    if (Math.abs(bet) > 1e-6) {
      pt.addScaledVector(eclipticNormalUnit, radius * Math.tan(bet));
    }
    return pt;
  };

  // PŁASKIE KOŁNIERZE HIPERBOLI: tarcze MC (+) i IC (−) leżą prostopadle do osi wiru.
  // Odczyt stopnia nie zmienia się, bo oś MC jest prostą — kierunek λ rzutujemy ⊥ osi.
  const flangeAxis = observerAxisUnit.clone().normalize();
  const projectPerpAxis = (v: THREE.Vector3): THREE.Vector3 => {
    const d = v.clone().addScaledVector(flangeAxis, -v.dot(flangeAxis));
    if (d.lengthSq() < 1e-12) return eclipticBasisE1.clone();
    return d.normalize();
  };
  const evalAxialFlangeDirection = (eclLonDeg: number): THREE.Vector3 =>
    projectPerpAxis(evalEclipticDirectionWorld(eclLonDeg));
  const evalAxialFlangePoint = (yHeight: number, radius: number, eclLonDeg: number): THREE.Vector3 =>
    flangeAxis
      .clone()
      .multiplyScalar(yHeight)
      .addScaledVector(evalAxialFlangeDirection(eclLonDeg), radius);
  const mapEclipticDialLocalToFlange = (local: THREE.Vector3): THREE.Vector3 => {
    const inPlane = new THREE.Vector3(local.x, 0, local.z).applyQuaternion(horoscopeTiltQuat);
    const r = inPlane.length();
    if (r < 1e-9) return flangeAxis.clone().multiplyScalar(local.y);
    return projectPerpAxis(inPlane).multiplyScalar(r).addScaledVector(flangeAxis, local.y);
  };

  const zInnerRadius = Z_INNER_RADIUS;
  const zScaleOuterRadius = Z_SCALE_OUTER_RADIUS;
  const zOuterRadius = Z_OUTER_RADIUS;
  const R_AXIS_SPHERE = zInnerRadius;

  const evalTiltedHoroscopePoint = (
    lonDeg: number,
    targetRadius = zInnerRadius,
    planeNormalOffset = 0
  ): THREE.Vector3 =>
    ccwVecXZ(targetRadius, getCCWAngle(lonDeg), planeNormalOffset).applyQuaternion(
      horoscopeTiltQuat
    );

  const mcFloorDirXZ = meridianOutUnitXZ.clone();
  const skyApexPt = observerAxisUnit.clone().multiplyScalar(R_AXIS_SPHERE);
  const epsNodePt = eclipticNormalUnit.clone().multiplyScalar(R_AXIS_SPHERE);
  const epsLowerPt = eclipticNormalUnit.clone().multiplyScalar(-R_AXIS_SPHERE);
  const icPinBottom = ERGO3_RIM_Y_AT_DISK_R; // ≈ 20,9085 — dołowanie IC na kołnierzu hiperboloidy (ergosfera φ³)
  const sphereCenterXZ = diskCenterXZ.clone();
  const hubWorldPos = new THREE.Vector3(0, 0, 0);
  const kerrLobePhaseRad = polarCentered ? 0 : ramcAngle;
  const kerrHelicalTwistRad = coriolisTwistRad;

  const getShaftPoint = (yParam: number): THREE.Vector3 =>
    observerAxisUnit.clone().multiplyScalar(yParam);

  const evalSpindleTrilobePoint = (yParam: number, lonDeg: number): THREE.Vector3 => {
    const psi = getCCWAngle(lonDeg);
    const trilobePhase = trilobeReuleauxMode ? diskRotY : kerrLobePhaseRad;
    if (Math.abs(yParam) <= activeM3Cfg.zSp) {
      const u = THREE.MathUtils.clamp(yParam / activeM3Cfg.zSp, -1, 1);
      return evalDeformedInnerSpindlePointLocal(
        u,
        psi,
        tiltQuat,
        diskCenterXZ,
        trilobePhase,
        activeM3Cfg
      ).applyQuaternion(tiltQuat);
    }
    const rBase = evalUpperPurpleHyperbolaChaliceRadius(Math.abs(yParam));
    return evalAxialFlangePoint(yParam, rBase, lonDeg);
  };

  // Współosiowe pierścienie górnego wrzeciona i kielicha (prostopadłe do osi wiru observerAxisUnit):
  // spoczywają idealnie wewnątrz fioletowego torusa i szerokiej hiperboli bez przekrzywiania korony o 23,44°,
  // a ponieważ Kamera 2 patrzy wzdłuż observerAxisUnit, rzutują się na Ekliptykę z zerowym błędem paralaksy (< 1e-12°)!
  const getTiltedRingPoint = (yParam: number, radius: number, angleRad: number): THREE.Vector3 =>
    evalAxialFlangePoint(yParam, radius, (angleRad * 180) / Math.PI);

  const getTiltedCollarAngle = (dirXZ: THREE.Vector3): number =>
    Math.atan2(-dirXZ.z, dirXZ.x);

  const getWrzecionoSlice = (yParam: number) => {
    const prof = getSpindleTorusProfile(yParam);
    const radius = R_SPINDLE_EQUATOR * prof;
    const shaftPt = getShaftPoint(yParam);
    return { center: shaftPt.clone(), shaftPt, prof, radius };
  };

  const getWrzecionoDirPoint = (dirXZ: THREE.Vector3, yParam: number) => {
    const slice = getWrzecionoSlice(yParam);
    const ang = Math.atan2(-dirXZ.z, dirXZ.x);
    const worldPos = getTiltedRingPoint(yParam, slice.radius, ang);
    return { slice, worldPos, obsProj: slice.shaftPt };
  };

  const getHoroscopeCircleHitFromGps = (
    dirXZ: THREE.Vector3,
    targetRadius: number,
    yLevel: number
  ): THREE.Vector3 =>
    new THREE.Vector3(dirXZ.x * targetRadius, yLevel, dirXZ.z * targetRadius);

  const getCenteredOuterSphereCircle = (dirXZ: THREE.Vector3): SpherePlaneCircle => {
    const e1 = dirXZ.clone().normalize();
    return {
      theta0: 0,
      thetaTop: Math.PI * 0.5,
      thetaOpposite: Math.PI,
      thetaBot: Math.PI * 1.5,
      thetaFullEnd: Math.PI * 2,
      evalAtTheta: (theta: number) =>
        new THREE.Vector3()
          .addScaledVector(e1, R_AXIS_SPHERE * Math.cos(theta))
          .addScaledVector(_yAxis, R_AXIS_SPHERE * Math.sin(theta)),
    };
  };

  const getDiskCircleHitFromGps = (
    dirXZ: THREE.Vector3,
    circleRadius: number,
    yLevel: number
  ): THREE.Vector3 =>
    new THREE.Vector3(dirXZ.x * circleRadius, yLevel, dirXZ.z * circleRadius);

  const evalSpherePointInObserverPlane = (
    dirXZ: THREE.Vector3,
    targetY: number,
    domeRadius = R_SPINDLE_EQUATOR
  ): THREE.Vector3 => {
    const yc = THREE.MathUtils.clamp(targetY, -domeRadius + 0.012, domeRadius - 0.012);
    const rh = Math.sqrt(Math.max(0.0004, domeRadius * domeRadius - yc * yc));
    return new THREE.Vector3(dirXZ.x * rh, yc, dirXZ.z * rh);
  };

  return {
    ascLonVal,
    mcLonVal,
    ascAngle,
    mcAngle,
    ramcAngle,
    phiRad,
    kerrLobePhaseRad,
    kerrHelicalTwistRad,
    clampedLat,
    observerR,
    diskRotY,
    diskCenterWorld,
    diskCenterXZ,
    sphereCenterXZ,
    obsWorldPos,
    obsWorldXZ,
    gpsAxisPivot,
    hubWorldPos,
    icPinBottom,
    mcFloorDirXZ,
    poleToGpsDirXZ,
    zInnerRadius,
    zScaleOuterRadius,
    zOuterRadius,
    R_AXIS_SPHERE,
    skyApexPt,
    observerAxisUnit,
    localObserverAxisUnit,
    epsNodePt,
    epsLowerPt,
    tiltQuat,
    horoscopeTiltQuat,
    getDiskSurfaceY,
    evalTiltedHoroscopePoint,
    evalSpindleTrilobePoint,
    getShaftPoint,
    getTiltedRingPoint,
    getTiltedCollarAngle,
    getWrzecionoSlice,
    getWrzecionoDirPoint,
    getHoroscopeCircleHitFromGps,
    getCenteredOuterSphereCircle,
    getDiskCircleHitFromGps,
    getObserverPlaneSphereCircle: getCenteredOuterSphereCircle,
    getDiskPlaneSphereCircle: getCenteredOuterSphereCircle,
    evalSpherePointInObserverPlane,
    gmstDeg,
    ramcDeg,
    obliquityRad,
    siderealEclipticQuat,
    uEast,
    uNorth,
    uZenith,
    eclipticNormalUnit,
    eclipticBasisE1,
    eclipticBasisE2,
    observerHorizonNormalCel,
    observerPrimeVerticalNormalCel,
    observerMeridianNormalCel,
    vortexTiltDeg,
    vortexTiltRad,
    coriolisTwistRad,
    isSubpolarInverted,
    evalEclipticDirectionWorld,
    evalObserverHorizonAxisUnit,
    evalShearedVortexEclipticPoint,
    evalAxialFlangeDirection,
    evalAxialFlangePoint,
    mapEclipticDialLocalToFlange,
  };
}

/**
 * Kamera 2 w telecentrycznej kolimacji Scheimpfluga wzdłuż osi wiru obserwatora u_obs:
 * - Ognisko kamery leży na osi spojrzenia obserwatora C = target + teleDist · u_obs,
 * - Płaszczyzna rzutni jest ściśle równoległa do naturalnie nachylonej Ekliptyki (23,44°),
 * - Telecentryczna ogniskowa (teleDist = 560) utrzymuje skalę wszystkich pięter wysokościowych
 *   (Górna Tarcza Hiperboli +20,40 z MC i planetami zewnętrznymi, Koło Werteksu 13,78, Koło Główne 24,225)
 *   w idealnym teleskopowym układzie współśrodkowym bez rozjazdu mimośrodowego i bez powiększania górnego leja,
 *   z płynnym zoomem kółkiem myszy (OrbitControls) oraz pełnym wsparciem THREE.Raycaster.
 */
export function applyLockedCam2ViewToObserver(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  ascLonDeg: number,
  wheelOrientation: 'ascendant' | 'natural',
  wheelRotationOffset = 0,
  distOverride?: number,
  observerSightAxisUnit?: THREE.Vector3,
  gyroCenterTarget?: THREE.Vector3,
  horoscopeTiltQuat?: THREE.Quaternion
): void {
  const target = gyroCenterTarget ?? _originTarget;

  if (horoscopeTiltQuat) {
    _cam2EclNormal.set(0, 1, 0).applyQuaternion(horoscopeTiltQuat).normalize();
  } else {
    _cam2EclNormal.set(0, Math.cos(0.4090926), Math.sin(0.4090926)).normalize();
  }

  if (observerSightAxisUnit && observerSightAxisUnit.lengthSq() > 1e-6) {
    _cam2SightUnit.copy(observerSightAxisUnit).normalize();
  } else {
    _cam2SightUnit.copy(_cam2EclNormal);
  }

  if (_cam2SightUnit.dot(_cam2EclNormal) < 0.25) {
    _cam2SightUnit.copy(_cam2EclNormal);
  }

  const upLonDeg =
    wheelOrientation === 'natural'
      ? -wheelRotationOffset
      : ascLonDeg - 90 - wheelRotationOffset;
  _cam2UpVec.copy(ccwVecXZ(1, getCCWAngle(upLonDeg), 0));
  if (horoscopeTiltQuat) {
    _cam2UpVec.applyQuaternion(horoscopeTiltQuat);
  }
  _cam2UpVec.addScaledVector(_cam2EclNormal, -_cam2UpVec.dot(_cam2EclNormal));
  if (_cam2UpVec.lengthSq() < 1e-8) {
    _cam2UpVec.set(1, 0, 0).addScaledVector(_cam2EclNormal, -_cam2EclNormal.x);
  }
  _cam2UpVec.normalize();

  _cam2RightVec.crossVectors(_cam2UpVec, _cam2EclNormal).normalize();

  const camData = (camera.userData ||= {}) as {
    cam2ZoomDist?: number;
    lastTeleDist?: number;
  };

  let zoomDist: number;
  if (distOverride !== undefined) {
    zoomDist = THREE.MathUtils.clamp(distOverride, 24.0, 195.0);
  } else {
    const curCamDist = camera.position.distanceTo(target);
    if (
      typeof camData.cam2ZoomDist === 'number' &&
      typeof camData.lastTeleDist === 'number' &&
      camData.lastTeleDist > 100
    ) {
      const dollyRatio = curCamDist / camData.lastTeleDist;
      const clampedRatio =
        Math.abs(dollyRatio - 1.0) < 0.45 ? dollyRatio : 1.0;
      zoomDist = THREE.MathUtils.clamp(camData.cam2ZoomDist * clampedRatio, 24.0, 195.0);
    } else {
      zoomDist = THREE.MathUtils.clamp(curCamDist, 24.0, 195.0);
    }
  }

  const teleDist = CAM2_TELECENTRIC_DIST;
  camData.cam2ZoomDist = zoomDist;
  camData.lastTeleDist = teleDist;

  _cam2Pos.copy(target).addScaledVector(_cam2SightUnit, teleDist);

  controls.enableRotate = false;
  controls.enablePan = false;
  controls.enableZoom = true;
  controls.maxDistance = 900.0;
  controls.target.copy(target);

  _cam2BasisMat.makeBasis(_cam2RightVec, _cam2UpVec, _cam2EclNormal);
  camera.up.copy(_cam2UpVec);
  camera.position.copy(_cam2Pos);
  camera.quaternion.setFromRotationMatrix(_cam2BasisMat);
  camera.updateMatrixWorld(true);

  const relX = target.x - _cam2Pos.x;
  const relY = target.y - _cam2Pos.y;
  const relZ = target.z - _cam2Pos.z;
  const cx0 = relX * _cam2RightVec.x + relY * _cam2RightVec.y + relZ * _cam2RightVec.z;
  const cy0 = relX * _cam2UpVec.x + relY * _cam2UpVec.y + relZ * _cam2UpVec.z;
  const z0 = Math.max(
    40.0,
    -(relX * _cam2EclNormal.x + relY * _cam2EclNormal.y + relZ * _cam2EclNormal.z)
  );

  const aspect = camera.aspect > 1e-3 ? camera.aspect : 1.0;
  const halfFovTan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const halfH = zoomDist * halfFovTan;
  const halfW = halfH * aspect;

  const near = 8.0;
  const far = 1600.0;
  const nearOverZ0 = near / z0;

  const left = (cx0 - halfW) * nearOverZ0;
  const right = (cx0 + halfW) * nearOverZ0;
  const bottom = (cy0 - halfH) * nearOverZ0;
  const top = (cy0 + halfH) * nearOverZ0;

  const n11 = (2.0 * near) / (right - left);
  const n22 = (2.0 * near) / (top - bottom);
  const n13 = (right + left) / (right - left);
  const n23 = (top + bottom) / (top - bottom);
  const n33 = -(far + near) / (far - near);
  const n34 = (-2.0 * far * near) / (far - near);

  camera.projectionMatrix.set(
    n11, 0,   n13, 0,
    0,   n22, n23, 0,
    0,   0,   n33, n34,
    0,   0,   -1,  0
  );
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}
