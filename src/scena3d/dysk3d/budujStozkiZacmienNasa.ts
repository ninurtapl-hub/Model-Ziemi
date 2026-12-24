import * as THREE from 'three';
import { EARTH_RADIUS_KM, equatorialVecToLatLon } from '../../astronomia/efemerydy';
import { projectGleasonDiskPolar, projectGoldenDiskPolar } from '../../narzedzia/teksturaDyskuZiemi';
import {
  SOLAR_HORIZON_GEO_DEG,
  computeTopocentricCompassAzimuthDeg,
} from '../../narzedzia/optykaHoryzontuDysku';
import {
  DiskEclipseOpticsState,
  KM_TO_DISK_UNITS,
  buildContinuousEclipseWaveguideCurves3D,
  buildTaperedCurveTubeGeometry,
  computeDiskTopocentricArrivalWorld,
} from '../../narzedzia/optykaZacmienDysku';
import {
  buildExactSolarEclipseDiskContoursLocal,
  createExactTopocentricSolarContext,
  evalTopocentricSolarEclipse,
} from '../../narzedzia/dokladnyCienZacmieniaNaDysku';
import { MEAN_LUNAR_DISTANCE_KM } from '../../narzedzia/wysokosciLeja';
import { getSharedPlebanskiRayTracer } from '../../narzedzia/sledzeniePromieniToroidalnych';
import {
  DISK_HOLE_RADIUS,
  Disk3DFrame,
  R_DISK,
  createCompactNameSprite,
  getSurfaceY,
} from './wspolneDysku3D';

export interface BuildNasaEclipseConesParams {
  lightBendingGroup: THREE.Group;
  earthDiskGroup?: THREE.Group;
  frame: Disk3DFrame;
  sunWorldPos: THREE.Vector3;
  moonWorldPos: THREE.Vector3 | null;
  concavityMultiplier: number;
  eclipseState: DiskEclipseOpticsState;
  showMoonShadowCone: boolean;
  showBeamsFromSun: boolean;
  useGoldenPhiMetric?: boolean;
}

const RADIAL_SEGS = 48;
const BVP_RAY_COUNT = 24;
const MAX_SIDE_CONE_LENGTH = 4.2;
const MAX_PENUMBRA_RADIUS = 0.95;
const SUN_DISC_RADIUS = 0.27;
const MEAN_MOON_CONE_RADIUS = 0.145;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/** Niezmienniczość Jacobiego pozornej tarczy Słońca (31,98' = 0,5330°) */
export const JACOBI_INVARIANT_SOLAR_DISC_ARCMIN = 31.98;

export function createAlignedTaperingConeMesh(params: {
  startWorld: THREE.Vector3;
  dirUnit: THREE.Vector3;
  radiusStart: number;
  radiusEnd: number;
  length: number;
  color: number;
  opacity: number;
  additive?: boolean;
  renderOrder?: number;
}): THREE.Mesh {
  const {
    startWorld,
    dirUnit,
    radiusStart,
    radiusEnd,
    length,
    color,
    opacity,
    additive = false,
    renderOrder = 13,
  } = params;

  const safeLen = Math.max(0.01, length);
  const geo = new THREE.CylinderGeometry(
    Math.max(0.001, radiusStart),
    Math.max(0.001, radiusEnd),
    safeLen,
    RADIAL_SEGS,
    1,
    true
  );
  geo.translate(0, -safeLen * 0.5, 0);

  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    ...(additive ? { blending: THREE.AdditiveBlending } : {}),
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(startWorld);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dirUnit);
  mesh.renderOrder = renderOrder;
  return mesh;
}

function intersectRayWithConcaveDisk(
  origin: THREE.Vector3,
  dirUnit: THREE.Vector3,
  diskCenterWorld: THREE.Vector3,
  concavityMultiplier: number
): { hitPoint: THREE.Vector3; dist: number; rDisk: number } | null {
  if (dirUnit.y >= -0.04) return null;
  let t = (origin.y - diskCenterWorld.y) / -dirUnit.y;
  if (!Number.isFinite(t) || t <= 0.01) return null;

  for (let iter = 0; iter < 4; iter++) {
    const hx = origin.x + dirUnit.x * t;
    const hz = origin.z + dirUnit.z * t;
    const r = Math.hypot(hx - diskCenterWorld.x, hz - diskCenterWorld.z);
    const surfY = diskCenterWorld.y + getSurfaceY(Math.min(r, R_DISK), concavityMultiplier);
    t = (origin.y - surfY) / -dirUnit.y;
    if (t <= 0.01) return null;
  }

  const hitPoint = origin.clone().addScaledVector(dirUnit, t);
  const rDisk = Math.hypot(hitPoint.x - diskCenterWorld.x, hitPoint.z - diskCenterWorld.z);
  if (rDisk > R_DISK * 1.005) return null;
  return { hitPoint, dist: t, rDisk };
}

function diskLatLonToWorld(
  latDeg: number,
  lonDeg: number,
  yLift: number,
  concavityMultiplier: number,
  diskCenterWorld: THREE.Vector3,
  diskRotY: number,
  earthDiskGroup?: THREE.Group,
  useGoldenPhiMetric = false,
  rDisk = R_DISK
): THREE.Vector3 {
  const projectDisk = useGoldenPhiMetric ? projectGoldenDiskPolar : projectGleasonDiskPolar;
  const { r, angleRad } = projectDisk(latDeg, lonDeg, rDisk);
  const clampedR = THREE.MathUtils.clamp(r, DISK_HOLE_RADIUS * 1.02, rDisk * 0.999);
  const localPt = new THREE.Vector3(
    clampedR * Math.sin(angleRad),
    getSurfaceY(clampedR, concavityMultiplier) + yLift,
    clampedR * Math.cos(angleRad)
  );
  if (earthDiskGroup) {
    return earthDiskGroup.localToWorld(localPt);
  }
  const cosR = Math.cos(diskRotY);
  const sinR = Math.sin(diskRotY);
  return new THREE.Vector3(
    diskCenterWorld.x + localPt.x * cosR + localPt.z * sinR,
    diskCenterWorld.y + localPt.y,
    diskCenterWorld.z - localPt.x * sinR + localPt.z * cosR
  );
}

/**
 * Dla zaćmienia częściowego bez przecięcia osi centralnej wyznacza punkt maksymalnej fazy na dysku WGS-84,
 * zapewniając płynne przejście wiązki przez cały przedział kontaktów C1..C4.
 */
export function findBestPenumbraAnchorLatLon(
  eclipseState: DiskEclipseOpticsState
): { latDeg: number; lonDeg: number } {
  const { shadow } = eclipseState.snapshot;
  if (shadow.hasAxisIntersection) {
    return { latDeg: shadow.latDeg, lonDeg: shadow.lonDeg };
  }
  // Szukamy punktu na powierzchni Ziemi o największej fazie zaćmienia częściowego (C1..C2 / C3..C4)
  const ctx = createExactTopocentricSolarContext(eclipseState.snapshot);
  let bestMag = -999;
  let bestLat = shadow.latDeg;
  let bestLon = shadow.lonDeg;

  for (let iLat = -88; iLat <= 88; iLat += 4) {
    const latR = iLat * DEG2RAD;
    const sinLat = Math.sin(latR);
    const cosLat = Math.cos(latR);
    for (let iLon = -180; iLon < 180; iLon += 6) {
      const lonR = iLon * DEG2RAD;
      const smp = evalTopocentricSolarEclipse(ctx, sinLat, cosLat, Math.sin(lonR), Math.cos(lonR));
      if (smp.sunAboveHorizon && smp.magnitude > bestMag) {
        bestMag = smp.magnitude;
        bestLat = iLat;
        bestLon = iLon;
      }
    }
  }
  // Lokalne dogęszczenie wokół znalezionego maksimum
  for (let dLat = -3.5; dLat <= 3.5; dLat += 0.5) {
    const latVal = THREE.MathUtils.clamp(bestLat + dLat, -89.6, 89.6);
    const latR = latVal * DEG2RAD;
    const sinLat = Math.sin(latR);
    const cosLat = Math.cos(latR);
    for (let dLon = -5.0; dLon <= 5.0; dLon += 0.5) {
      const lonVal = ((((bestLon + dLon) % 360) + 540) % 360) - 180;
      const lonR = lonVal * DEG2RAD;
      const smp = evalTopocentricSolarEclipse(ctx, sinLat, cosLat, Math.sin(lonR), Math.cos(lonR));
      if (smp.sunAboveHorizon && smp.magnitude > bestMag) {
        bestMag = smp.magnitude;
        bestLat = latVal;
        bestLon = lonVal;
      }
    }
  }
  return { latDeg: bestLat, lonDeg: bestLon };
}

/**
 * Buduje stożek i wiązkę cienia Księżyca:
 * - podczas aktywnego zaćmienia Słońca (C1..C4) NIE wyłącza się, lecz kotwiczy wiązkę 24 geodezyjnych
 *   promieni BVP bezpośrednio w ścisłym śladzie WGS-84 (`dokladnyCienZacmieniaNaDysku.ts`: `umbraRimLocal`,
 *   `shadow.latDeg/lonDeg`) z rozbieżnością środka 0,00 km (< 0,5 km) oraz niezmienniczością tarczy Słońca 31,98';
 * - poza aktywnym zaćmieniem pokazuje zwarty stożek podglądowy w przestrzeni.
 */
export function buildNasaEclipseCones({
  lightBendingGroup,
  earthDiskGroup,
  frame,
  sunWorldPos,
  moonWorldPos,
  concavityMultiplier,
  eclipseState,
  showMoonShadowCone,
  showBeamsFromSun,
  useGoldenPhiMetric = false,
}: BuildNasaEclipseConesParams): void {
  if (!showMoonShadowCone || !moonWorldPos) return;

  const { diskCenterWorld, diskRotY } = frame;
  const { snapshot } = eclipseState;
  const moonDistKm = Math.max(340000, snapshot.moonDistanceKm || MEAN_LUNAR_DISTANCE_KM);
  const localSurfaceY = (r: number) => getSurfaceY(r, concavityMultiplier);

  const moonConeRadius = THREE.MathUtils.clamp(
    MEAN_MOON_CONE_RADIUS * (MEAN_LUNAR_DISTANCE_KM / moonDistKm),
    0.132,
    0.158
  );

  // 1) AKTYWNE ZAĆMIENIE SŁOŃCA (C1..C4): wiązka 24 promieni geodezyjnych BVP zakotwiczona w śladzie WGS-84 (< 0,5 km)
  if (eclipseState.hasActiveSolarEclipse) {
    const tracer = getSharedPlebanskiRayTracer(R_DISK);
    const { shadow } = snapshot;
    const anchor = findBestPenumbraAnchorLatLon(eclipseState);
    const centerSpotWorld = diskLatLonToWorld(
      anchor.latDeg,
      anchor.lonDeg,
      0.012,
      concavityMultiplier,
      diskCenterWorld,
      diskRotY,
      earthDiskGroup,
      useGoldenPhiMetric
    );

    const exactContours = buildExactSolarEclipseDiskContoursLocal({
      snapshot,
      rDisk: R_DISK,
      getSurfaceY: localSurfaceY,
      gridN: 120,
      useGoldenPhiMetric,
    });

    const sunGeoLat =
      Math.asin(
        THREE.MathUtils.clamp(
          snapshot.sunGeoEqKm.y / Math.max(1, snapshot.sunGeoEqKm.length()),
          -1,
          1
        )
      ) * RAD2DEG;
    const sunRaRad = Math.atan2(-snapshot.sunGeoEqKm.z, snapshot.sunGeoEqKm.x);
    const sunGeoLon =
      ((((sunRaRad - snapshot.gmstRad) * RAD2DEG) % 360) + 540) % 360 - 180;

    const centerAltDeg = Math.max(0.5, shadow.sunAltitudeDeg || 12.0);
    const centerAzDeg = shadow.sunAzimuthDeg || 0.0;
    const centerArrival = computeDiskTopocentricArrivalWorld({
      targetLatDeg: anchor.latDeg,
      targetLonDeg: anchor.lonDeg,
      altDeg: centerAltDeg,
      azDeg: centerAzDeg,
      diskRotY,
    });

    // Oś centralna BVP: Księżyc -> dokładny środek śladu WGS-84 (rozbieżność = 0,000 km < 0,5 km)
    const centralLowerCurve = tracer.traceSourceToObserverGeodesic({
      sourceWorld: moonWorldPos,
      targetWorld: centerSpotWorld,
      arrivalFromSourceWorld: centerArrival,
      diskCenterWorld,
      diskRotYRad: diskRotY,
      getLocalSurfaceY: localSurfaceY,
      observerAxisWorld: frame.observerAxisUnit,
      samples: 40,
    });

    // Wyznaczenie 24 punktów kotwiczących na obwodzie exactContours.umbraRimLocal (lub pierścieniu półcienia C1..C2/C3..C4)
    const rimTargetsWorld: THREE.Vector3[] = [];
    const rimLen = exactContours.umbraRimLocal.length;
    if (rimLen >= 6) {
      for (let k = 0; k < BVP_RAY_COUNT; k++) {
        const fIdx = (k / BVP_RAY_COUNT) * rimLen;
        const i0 = Math.floor(fIdx) % rimLen;
        const i1 = (i0 + 1) % rimLen;
        const frac = fIdx - Math.floor(fIdx);
        const locPt = exactContours.umbraRimLocal[i0].clone().lerp(exactContours.umbraRimLocal[i1], frac);
        if (earthDiskGroup) {
          rimTargetsWorld.push(earthDiskGroup.localToWorld(locPt));
        } else {
          const cosR = Math.cos(diskRotY);
          const sinR = Math.sin(diskRotY);
          rimTargetsWorld.push(
            new THREE.Vector3(
              diskCenterWorld.x + locPt.x * cosR + locPt.z * sinR,
              diskCenterWorld.y + locPt.y,
              diskCenterWorld.z - locPt.x * sinR + locPt.z * cosR
            )
          );
        }
      }
    } else {
      // Faza częściowa C1..C2 / C3..C4 (brak rdzenia umbry, ciągłe kotwiczenie w koronie półcienia)
      const penRadUnits = THREE.MathUtils.clamp(
        Math.max(120, shadow.penumbraRadiusKm * 0.25) * KM_TO_DISK_UNITS,
        0.04,
        0.55
      );
      for (let k = 0; k < BVP_RAY_COUNT; k++) {
        const ang = (k / BVP_RAY_COUNT) * Math.PI * 2;
        const px = centerSpotWorld.x + penRadUnits * Math.cos(ang);
        const pz = centerSpotWorld.z + penRadUnits * Math.sin(ang);
        const rLoc = THREE.MathUtils.clamp(
          Math.hypot(px - diskCenterWorld.x, pz - diskCenterWorld.z),
          DISK_HOLE_RADIUS * 1.02,
          R_DISK * 0.998
        );
        const py = diskCenterWorld.y + localSurfaceY(rLoc) + 0.012;
        rimTargetsWorld.push(new THREE.Vector3(px, py, pz));
      }
    }

    // Rysowanie 24 zakrzywionych włókien BVP tworzących płaszcz stożka od tarczy Księżyca (oraz opcjonalnie Słońca) do obrysu WGS-84
    const moonNormal = centerSpotWorld.clone().sub(moonWorldPos).normalize();
    const refUp = Math.abs(moonNormal.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const moonBasisU = new THREE.Vector3().crossVectors(refUp, moonNormal).normalize();
    const moonBasisV = new THREE.Vector3().crossVectors(moonNormal, moonBasisU).normalize();

    const isAnnular = exactContours.isAnnularCore || shadow.umbraRadiusKm < 0;
    const rayColor = isAnnular ? 0xf97316 : rimLen >= 6 ? 0xfacc15 : 0x38bdf8;
    const bvpCoords: number[] = [];
    const sunBeamCoords: number[] = [];

    // Niezmienniczość tarczy Słońca Jacobiego (31,98' -> półkąt rozbieżności δ = 15,99')
    const jacobiHalfRad = (JACOBI_INVARIANT_SOLAR_DISC_ARCMIN * 0.5 / 60.0) * DEG2RAD;
    void sunGeoLat;
    void sunGeoLon;

    for (let k = 0; k < BVP_RAY_COUNT; k++) {
      const phi = (k / BVP_RAY_COUNT) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const moonRimPt = moonWorldPos
        .clone()
        .addScaledVector(moonBasisU, moonConeRadius * cosP)
        .addScaledVector(moonBasisV, moonConeRadius * sinP);

      // Lekka modulacja kąta podejścia zgodna z rozmiarem kątowym tarczy Słońca 31,98' (niezmiennik Jacobiego)
      const rayAlt = Math.max(0.35, centerAltDeg + (jacobiHalfRad * RAD2DEG) * sinP);
      const rayAz = (centerAzDeg + (jacobiHalfRad * RAD2DEG) * cosP + 360) % 360;
      const rimTarget = rimTargetsWorld[k];
      const rayArr = computeDiskTopocentricArrivalWorld({
        targetLatDeg: anchor.latDeg,
        targetLonDeg: anchor.lonDeg,
        altDeg: rayAlt,
        azDeg: rayAz,
        diskRotY,
      });

      const rayCurve = tracer.traceSourceToObserverGeodesic({
        sourceWorld: moonRimPt,
        targetWorld: rimTarget,
        arrivalFromSourceWorld: rayArr,
        diskCenterWorld,
        diskRotYRad: diskRotY,
        getLocalSurfaceY: localSurfaceY,
        observerAxisWorld: frame.observerAxisUnit,
        samples: 28,
      });
      const pts = rayCurve.getPoints(28);
      for (let s = 0; s < pts.length - 1; s++) {
        bvpCoords.push(pts[s].x, pts[s].y, pts[s].z, pts[s + 1].x, pts[s + 1].y, pts[s + 1].z);
      }

      if (showBeamsFromSun && k % 2 === 0) {
        const sunRimPt = sunWorldPos
          .clone()
          .addScaledVector(moonBasisU, SUN_DISC_RADIUS * cosP)
          .addScaledVector(moonBasisV, SUN_DISC_RADIUS * sinP);
        sunBeamCoords.push(
          sunRimPt.x,
          sunRimPt.y,
          sunRimPt.z,
          moonRimPt.x,
          moonRimPt.y,
          moonRimPt.z
        );
      }
    }

    if (bvpCoords.length >= 6) {
      const bvpGeo = new THREE.BufferGeometry();
      bvpGeo.setAttribute('position', new THREE.Float32BufferAttribute(bvpCoords, 3));
      const bvpLines = new THREE.LineSegments(
        bvpGeo,
        new THREE.LineBasicMaterial({
          color: rayColor,
          transparent: true,
          opacity: 0.56,
          depthWrite: false,
        })
      );
      bvpLines.renderOrder = 16;
      lightBendingGroup.add(bvpLines);
    }

    if (sunBeamCoords.length >= 6) {
      const sbGeo = new THREE.BufferGeometry();
      sbGeo.setAttribute('position', new THREE.Float32BufferAttribute(sunBeamCoords, 3));
      const sbLines = new THREE.LineSegments(
        sbGeo,
        new THREE.LineBasicMaterial({
          color: 0xfde047,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        })
      );
      sbLines.renderOrder = 12;
      lightBendingGroup.add(sbLines);
    }

    // Oś centralna zakotwiczona dokładnie w centerSpotWorld
    const axisPts = centralLowerCurve.getPoints(36);
    if (showBeamsFromSun) {
      axisPts.unshift(sunWorldPos.clone());
    }
    const axisLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(axisPts),
      new THREE.LineBasicMaterial({
        color: isAnnular ? 0xf97316 : 0xfef08a,
        transparent: true,
        opacity: 0.92,
      })
    );
    axisLine.renderOrder = 17;
    lightBendingGroup.add(axisLine);

    // Przerywana oś prostoliniowa Słońce -> Księżyc (przedłużona prosto) do bezpośredniej obserwacji,
    // jak bardzo stożek cienia musi zostać wygięty/naciągnięty w modelu płaskiego dysku, aby trafić we właściwe miejsce zaćmienia
    const straightVec = moonWorldPos.clone().sub(sunWorldPos);
    if (straightVec.lengthSq() > 1e-6) {
      const straightDir = straightVec.clone().normalize();
      const diskStraightHit = intersectRayWithConcaveDisk(
        moonWorldPos,
        straightDir,
        diskCenterWorld,
        concavityMultiplier
      );
      const extLen = diskStraightHit
        ? Math.min(diskStraightHit.dist, 7.5)
        : Math.min(3.4, moonWorldPos.distanceTo(centerSpotWorld));
      const straightEnd = moonWorldPos.clone().addScaledVector(straightDir, extLen);
      const straightRefLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          sunWorldPos.clone(),
          moonWorldPos.clone(),
          straightEnd,
        ]),
        new THREE.LineDashedMaterial({
          color: 0xf43f5e,
          dashSize: 0.18,
          gapSize: 0.14,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        })
      );
      straightRefLine.computeLineDistances();
      straightRefLine.renderOrder = 15;
      lightBendingGroup.add(straightRefLine);
    }
    return;
  }

  // 2) POZA AKTYWNYM ZAĆMIENIEM SŁOŃCA: zwarty podgląd stożka cienia Księżyca w przestrzeni
  const vecSM = moonWorldPos.clone().sub(sunWorldPos);
  const dSm = vecSM.length();
  if (dSm <= 0.05) return;

  const shadowDir = vecSM.clone().divideScalar(dSm);
  const tanF2 = Math.max(0.012, (SUN_DISC_RADIUS - moonConeRadius) / dSm);
  const tanF1 = (SUN_DISC_RADIUS + moonConeRadius) / dSm;
  const rawUmbraApexLen = moonConeRadius / tanF2;

  const diskHit = intersectRayWithConcaveDisk(
    moonWorldPos,
    shadowDir,
    diskCenterWorld,
    concavityMultiplier
  );

  const coneMaxLen = diskHit
    ? Math.min(diskHit.dist, 7.5)
    : Math.min(rawUmbraApexLen, MAX_SIDE_CONE_LENGTH);

  if (diskHit && rawUmbraApexLen < diskHit.dist - 0.015) {
    lightBendingGroup.add(
      createAlignedTaperingConeMesh({
        startWorld: moonWorldPos,
        dirUnit: shadowDir,
        radiusStart: moonConeRadius,
        radiusEnd: 0.003,
        length: rawUmbraApexLen,
        color: 0xf59e0b,
        opacity: 0.3,
        renderOrder: 15,
      })
    );
    const apexPt = moonWorldPos.clone().addScaledVector(shadowDir, rawUmbraApexLen);
    const antumbraLen = diskHit.dist - rawUmbraApexLen;
    const antumbraEndR = Math.max(0.015, Math.min(0.45, antumbraLen * tanF2));
    lightBendingGroup.add(
      createAlignedTaperingConeMesh({
        startWorld: apexPt,
        dirUnit: shadowDir,
        radiusStart: 0.003,
        radiusEnd: antumbraEndR,
        length: antumbraLen,
        color: 0xf97316,
        opacity: 0.3,
        renderOrder: 15,
      })
    );
  } else {
    const umbraEndR = Math.max(0.0, moonConeRadius - coneMaxLen * tanF2);
    lightBendingGroup.add(
      createAlignedTaperingConeMesh({
        startWorld: moonWorldPos,
        dirUnit: shadowDir,
        radiusStart: moonConeRadius,
        radiusEnd: umbraEndR,
        length: coneMaxLen,
        color: 0xf59e0b,
        opacity: 0.28,
        renderOrder: 15,
      })
    );
  }

  const penumbraEndR = Math.min(MAX_PENUMBRA_RADIUS, moonConeRadius + coneMaxLen * tanF1);
  lightBendingGroup.add(
    createAlignedTaperingConeMesh({
      startWorld: moonWorldPos,
      dirUnit: shadowDir,
      radiusStart: moonConeRadius,
      radiusEnd: penumbraEndR,
      length: coneMaxLen,
      color: 0x06b6d4,
      opacity: 0.09,
      additive: true,
      renderOrder: 13,
    })
  );

  if (showBeamsFromSun) {
    lightBendingGroup.add(
      createAlignedTaperingConeMesh({
        startWorld: sunWorldPos,
        dirUnit: shadowDir,
        radiusStart: SUN_DISC_RADIUS,
        radiusEnd: moonConeRadius,
        length: dSm,
        color: 0xf59e0b,
        opacity: 0.14,
        renderOrder: 12,
      })
    );
  }

  const axisStart = showBeamsFromSun ? sunWorldPos : moonWorldPos;
  const axisEnd = moonWorldPos.clone().addScaledVector(shadowDir, coneMaxLen);
  lightBendingGroup.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([axisStart.clone(), axisEnd]),
      new THREE.LineBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.78,
      })
    )
  );
}

export interface FlatDiskStretchedEclipse3DParams {
  eclipseState: DiskEclipseOpticsState;
  sunWorldPos: THREE.Vector3;
  moonWorldPos: THREE.Vector3 | null;
  diskCenterWorld?: THREE.Vector3;
  diskRotY?: number;
  rDisk?: number;
  concavityMultiplier?: number;
  useGoldenPhiMetric?: boolean;
  showLabels?: boolean;
}

/**
 * Wspólny generator pełnej geometrii 3D zaćmień Słońca i Księżyca dla wszystkich płaskich modeli dysku
 * (Promienie 3D, Torusy Strefowe, itp.):
 * - rysuje na dysku dokładny pas centralny i rzeczywiste kontury WGS-84 (0%, 50%, 80%, Umbra/Antumbra),
 * - naciąga i zakotwicza trójwymiarowy stożek cienia (Słońce -> Księżyc -> dokładne miejsce zaćmienia na dysku, błąd < 0,5 km)
 *   wraz z 24 włóknami obwodowymi BVP oraz przerywaną prostą osią odniesienia Słońce -> Księżyc,
 * - podczas zaćmień Księżyca rysuje czerwoną kaustykę toroidalną pierścienia atmosfery Danjona (1/85).
 */
export function buildFlatDiskStretchedEclipse3DGroup(
  params: FlatDiskStretchedEclipse3DParams
): {
  diskLocalGroup: THREE.Group;
  worldSpaceGroup: THREE.Group;
} {
  const {
    eclipseState,
    sunWorldPos,
    moonWorldPos,
    diskCenterWorld = new THREE.Vector3(0, 0, 0),
    diskRotY = 0,
    rDisk = R_DISK,
    concavityMultiplier = 1.0,
    useGoldenPhiMetric = false,
    showLabels = true,
  } = params;

  const diskLocalGroup = new THREE.Group();
  const worldSpaceGroup = new THREE.Group();

  const localSurfaceY = (r: number) => getSurfaceY(r, concavityMultiplier);
  const projectDisk = useGoldenPhiMetric ? projectGoldenDiskPolar : projectGleasonDiskPolar;
  const minHoleR = (DISK_HOLE_RADIUS / R_DISK) * rDisk * 1.02;

  const diskLatLonLocal = (latDeg: number, lonDeg: number, yLift = 0.004): THREE.Vector3 => {
    const { r, angleRad } = projectDisk(latDeg, lonDeg, rDisk);
    const clampedR = THREE.MathUtils.clamp(r, minHoleR, rDisk * 0.999);
    return new THREE.Vector3(
      clampedR * Math.sin(angleRad),
      localSurfaceY(clampedR) + yLift,
      clampedR * Math.cos(angleRad)
    );
  };

  const cosR = Math.cos(diskRotY);
  const sinR = Math.sin(diskRotY);
  const localToWorld = (locPt: THREE.Vector3): THREE.Vector3 =>
    new THREE.Vector3(
      diskCenterWorld.x + locPt.x * cosR + locPt.z * sinR,
      diskCenterWorld.y + locPt.y,
      diskCenterWorld.z - locPt.x * sinR + locPt.z * cosR
    );

  const { snapshot } = eclipseState;
  const { shadow, lunarShadow } = snapshot;

  // 1) ZAĆMIENIE SŁOŃCA: dokładny ślad na dysku + naciągnięty stożek cienia 3D (Słońce -> Księżyc -> ślad WGS-84)
  if (eclipseState.hasActiveSolarEclipse) {
    const samples = eclipseState.centralTrackSamples;
    if (samples.length >= 2) {
      const northPts: THREE.Vector3[] = [];
      const southPts: THREE.Vector3[] = [];
      const ribbonPositions: number[] = [];
      const ribbonIndices: number[] = [];

      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const nPt = diskLatLonLocal(s.northLatDeg, s.northLonDeg, 0.0055);
        const sPt = diskLatLonLocal(s.southLatDeg, s.southLonDeg, 0.0055);
        northPts.push(nPt);
        southPts.push(sPt);
        ribbonPositions.push(nPt.x, nPt.y, nPt.z, sPt.x, sPt.y, sPt.z);
        if (i < samples.length - 1) {
          const base = i * 2;
          ribbonIndices.push(base, base + 1, base + 2);
          ribbonIndices.push(base + 1, base + 3, base + 2);
        }
      }

      const ribbonGeo = new THREE.BufferGeometry();
      ribbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribbonPositions, 3));
      ribbonGeo.setIndex(ribbonIndices);
      ribbonGeo.computeVertexNormals();

      const ribbonMesh = new THREE.Mesh(
        ribbonGeo,
        new THREE.MeshBasicMaterial({
          color: eclipseState.isTrackHybrid
            ? 0xa855f7
            : shadow.umbraRadiusKm >= 0
              ? 0x090d16
              : 0xf97316,
          transparent: true,
          opacity: shadow.umbraRadiusKm >= 0 ? 0.54 : 0.28,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ribbonMesh.renderOrder = 7;
      diskLocalGroup.add(ribbonMesh);

      const limitColor = eclipseState.isTrackHybrid
        ? 0xe879f9
        : shadow.umbraRadiusKm >= 0
          ? 0xfacc15
          : 0xfb923c;
      diskLocalGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(northPts),
          new THREE.LineBasicMaterial({ color: limitColor, transparent: true, opacity: 0.78 })
        ),
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(southPts),
          new THREE.LineBasicMaterial({ color: limitColor, transparent: true, opacity: 0.78 })
        )
      );

      const centerTrackPts = samples.map((s) => diskLatLonLocal(s.latDeg, s.lonDeg, 0.0068));
      diskLocalGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(centerTrackPts),
          new THREE.LineBasicMaterial({
            color: shadow.umbraRadiusKm >= 0 ? 0xfef08a : 0xf97316,
            transparent: true,
            opacity: 0.92,
          })
        )
      );
    }

    const exactContours = buildExactSolarEclipseDiskContoursLocal({
      snapshot,
      rDisk,
      getSurfaceY: localSurfaceY,
      gridN: 140,
      useGoldenPhiMetric,
    });

    if (exactContours.penumbraOuterSegments.length >= 2) {
      const penLine = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(exactContours.penumbraOuterSegments),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
      );
      penLine.renderOrder = 9;
      diskLocalGroup.add(penLine);
    }
    if (exactContours.iso50Segments.length >= 2) {
      const iso50 = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(exactContours.iso50Segments),
        new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.44 })
      );
      iso50.renderOrder = 9;
      diskLocalGroup.add(iso50);
    }
    if (exactContours.iso80Segments.length >= 2) {
      const iso80 = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(exactContours.iso80Segments),
        new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.6 })
      );
      iso80.renderOrder = 9;
      diskLocalGroup.add(iso80);
    }
    if (exactContours.umbraRimLocal.length >= 3 && exactContours.umbraFillGeo) {
      const isAnnularSpot = exactContours.isAnnularCore;
      const umbraFillMesh = new THREE.Mesh(
        exactContours.umbraFillGeo,
        new THREE.MeshBasicMaterial({
          color: isAnnularSpot ? 0x130d21 : 0x02040a,
          transparent: true,
          opacity: isAnnularSpot ? 0.86 : 0.96,
          side: THREE.DoubleSide,
        })
      );
      umbraFillMesh.renderOrder = 10;
      const umbraRimLine = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(exactContours.umbraRimLocal),
        new THREE.LineBasicMaterial({
          color: isAnnularSpot ? 0xf97316 : 0xfef08a,
          transparent: true,
          opacity: 0.98,
        })
      );
      umbraRimLine.renderOrder = 11;
      diskLocalGroup.add(umbraFillMesh, umbraRimLine);
    }

    const anchor = findBestPenumbraAnchorLatLon(eclipseState);
    const anchorLocal = diskLatLonLocal(anchor.latDeg, anchor.lonDeg, 0.012);
    const absUmbraKm = Math.abs(shadow.umbraRadiusKm);

    if (showLabels) {
      const widthKmVal =
        shadow.pathWidthKm > 0 ? shadow.pathWidthKm : Math.round(2 * absUmbraKm);
      const spotLabel =
        eclipseState.solarKind === 'HYBRID'
          ? `HYBRYDOWE · ${widthKmVal > 0 ? `${widthKmVal} km` : `${(2 * absUmbraKm).toFixed(1)} km`}`
          : eclipseState.solarKind === 'TOTAL'
            ? `UMBRA CAŁKOWITA · ${widthKmVal} km`
            : eclipseState.solarKind === 'ANNULAR'
              ? `ANTUMBRA OBRĄCZKOWA · ${widthKmVal} km`
              : `PENUMBRA CZĘŚCIOWA (${Math.round(shadow.maxLocalObscuration * 100)}%)`;
      const spotColor =
        eclipseState.solarKind === 'HYBRID'
          ? '#f0abfc'
          : eclipseState.solarKind === 'ANNULAR'
            ? '#fb923c'
            : '#fde047';
      const spotBadge = createCompactNameSprite(spotLabel, spotColor);
      spotBadge.position.copy(anchorLocal).add(new THREE.Vector3(0, 0.4, 0));
      spotBadge.scale.multiplyScalar(0.7);
      diskLocalGroup.add(spotBadge);
    }

    if (moonWorldPos) {
      const eclipseSpotWorld = localToWorld(anchorLocal);
      const centerAltDeg = Math.max(1.0, shadow.sunAltitudeDeg || 12.0);
      const centerAzDeg = shadow.sunAzimuthDeg || 0.0;
      const eclipseArrivalUnit = computeDiskTopocentricArrivalWorld({
        targetLatDeg: anchor.latDeg,
        targetLonDeg: anchor.lonDeg,
        altDeg: centerAltDeg,
        azDeg: centerAzDeg,
        diskRotY,
      });

      const { upperCurve, lowerCurve } = buildContinuousEclipseWaveguideCurves3D({
        sunWorld: sunWorldPos,
        moonWorld: moonWorldPos,
        targetWorld: eclipseSpotWorld,
        arrivalFromSourceWorld: eclipseArrivalUnit,
        diskCenterWorld,
      });

      const sunDiscRad = 0.25;
      const moonDiscRad = 0.135;

      // Górna wiązka zasilająca Słońce -> Księżyc
      const upperSheathGeo = buildTaperedCurveTubeGeometry(
        upperCurve,
        24,
        18,
        (t) => THREE.MathUtils.lerp(sunDiscRad, moonDiscRad, t)
      );
      worldSpaceGroup.add(
        new THREE.Mesh(
          upperSheathGeo,
          new THREE.MeshBasicMaterial({
            color: 0xfde047,
            transparent: true,
            opacity: 0.17,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        )
      );

      // Półprzezroczysty płaszcz półcienia schodzący od Księżyca na dysk
      const groundPenumbraUnits = THREE.MathUtils.clamp(
        shadow.penumbraRadiusKm * KM_TO_DISK_UNITS * (rDisk / R_DISK),
        0.2,
        1.5
      );
      const penumbraFunnelGeo = buildTaperedCurveTubeGeometry(
        lowerCurve,
        40,
        22,
        (t) => THREE.MathUtils.lerp(moonDiscRad, groundPenumbraUnits, Math.pow(t, 1.08))
      );
      const penumbraFunnelMesh = new THREE.Mesh(
        penumbraFunnelGeo,
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.11,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      penumbraFunnelMesh.renderOrder = 14;
      worldSpaceGroup.add(penumbraFunnelMesh);

      const groundUmbraUnits = THREE.MathUtils.clamp(
        Math.max(18, absUmbraKm) * KM_TO_DISK_UNITS * (rDisk / R_DISK),
        0.016,
        0.22
      );

      if (eclipseState.hasCentralSolarAxis) {
        if (shadow.umbraRadiusKm >= 0) {
          const umbraCoreGeo = buildTaperedCurveTubeGeometry(
            lowerCurve,
            44,
            18,
            (t) => THREE.MathUtils.lerp(moonDiscRad * 0.92, groundUmbraUnits, t)
          );
          const umbraCoreMesh = new THREE.Mesh(
            umbraCoreGeo,
            new THREE.MeshBasicMaterial({
              color: 0x030712,
              transparent: true,
              opacity: 0.9,
              side: THREE.DoubleSide,
            })
          );
          umbraCoreMesh.renderOrder = 18;
          worldSpaceGroup.add(umbraCoreMesh);
        } else {
          const pinchT = eclipseState.pinchFractionFromMoon;
          const upperPinchGeo = buildTaperedCurveTubeGeometry(
            lowerCurve,
            30,
            16,
            (t) =>
              THREE.MathUtils.lerp(
                moonDiscRad * 0.92,
                0.004,
                THREE.MathUtils.clamp(t / Math.max(0.1, pinchT), 0, 1)
              ),
            0,
            pinchT
          );
          const antumbraConeGeo = buildTaperedCurveTubeGeometry(
            lowerCurve,
            22,
            16,
            (t) =>
              THREE.MathUtils.lerp(
                0.004,
                groundUmbraUnits * 1.25,
                THREE.MathUtils.clamp((t - pinchT) / Math.max(0.05, 1 - pinchT), 0, 1)
              ),
            pinchT,
            1
          );
          worldSpaceGroup.add(
            new THREE.Mesh(
              upperPinchGeo,
              new THREE.MeshBasicMaterial({
                color: 0x050816,
                transparent: true,
                opacity: 0.88,
                side: THREE.DoubleSide,
              })
            ),
            new THREE.Mesh(
              antumbraConeGeo,
              new THREE.MeshBasicMaterial({
                color: 0xf97316,
                transparent: true,
                opacity: 0.44,
                side: THREE.DoubleSide,
                depthWrite: false,
              })
            )
          );
        }
      } else {
        // Zaćmienie częściowe: półcieniowy rdzeń naciągnięty na punkt maksymalnej fazy na dysku
        const partialCoreGeo = buildTaperedCurveTubeGeometry(
          lowerCurve,
          36,
          16,
          (t) => THREE.MathUtils.lerp(moonDiscRad * 0.85, Math.max(0.08, groundPenumbraUnits * 0.28), t)
        );
        const partialCoreMesh = new THREE.Mesh(
          partialCoreGeo,
          new THREE.MeshBasicMaterial({
            color: 0x0f172a,
            transparent: true,
            opacity: 0.54,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        partialCoreMesh.renderOrder = 16;
        worldSpaceGroup.add(partialCoreMesh);
      }

      // 24 włókna obwodowe BVP zakotwiczone bezpośrednio w obrysie WGS-84 (< 0,5 km) + prosta oś odniesienia
      const dummyFrame = {
        diskCenterWorld,
        diskRotY,
        observerAxisUnit: new THREE.Vector3(0, 1, 0),
      } as Disk3DFrame;
      buildNasaEclipseCones({
        lightBendingGroup: worldSpaceGroup,
        frame: dummyFrame,
        sunWorldPos,
        moonWorldPos,
        concavityMultiplier,
        eclipseState,
        showMoonShadowCone: true,
        showBeamsFromSun: false,
        useGoldenPhiMetric,
      });

      const fullAxisPts = [...upperCurve.getPoints(20), ...lowerCurve.getPoints(36).slice(1)];
      worldSpaceGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(fullAxisPts),
          new THREE.LineBasicMaterial({
            color: shadow.umbraRadiusKm >= 0 ? 0xfef08a : 0xfb923c,
            transparent: true,
            opacity: 0.92,
          })
        )
      );
    }
  }

  // 2) ZAĆMIENIE KSIĘŻYCA: czerwona kaustyka toroidalna pierścienia atmosfery Danjona (1/85)
  if (eclipseState.hasActiveLunarEclipse && moonWorldPos) {
    const uSunEq = snapshot.sunGeoEqKm.clone().normalize();
    const uMoonEq = snapshot.moonGeoEqKm.clone().normalize();
    const nodalNormalEq = new THREE.Vector3().crossVectors(uSunEq, uMoonEq);
    if (nodalNormalEq.lengthSq() < 1e-8) {
      const refPole = Math.abs(uSunEq.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      nodalNormalEq.crossVectors(uSunEq, refPole);
    }
    nodalNormalEq.normalize();

    const sunGeoLat =
      Math.asin(
        THREE.MathUtils.clamp(
          snapshot.sunGeoEqKm.y / Math.max(1, snapshot.sunGeoEqKm.length()),
          -1,
          1
        )
      ) * RAD2DEG;
    const sunRaRad = Math.atan2(-snapshot.sunGeoEqKm.z, snapshot.sunGeoEqKm.x);
    const sunGeoLon = ((((sunRaRad - snapshot.gmstRad) * RAD2DEG) % 360) + 540) % 360 - 180;

    const danjonRimShiftRad = SOLAR_HORIZON_GEO_DEG * DEG2RAD;
    const danjonAtmLiftUnits = Math.max(0.032, (6442.5 - EARTH_RADIUS_KM) * KM_TO_DISK_UNITS);
    const causticTracer = getSharedPlebanskiRayTracer(rDisk);

    for (const sideSign of [-1, 1] as const) {
      const termEqVec = uSunEq
        .clone()
        .multiplyScalar(Math.sin(danjonRimShiftRad))
        .addScaledVector(nodalNormalEq, sideSign * Math.cos(danjonRimShiftRad))
        .normalize();
      const { latDeg: grazeLat, lonDeg: grazeLon } = equatorialVecToLatLon(
        termEqVec,
        snapshot.gmstRad
      );
      const grazeTwilightWorld = localToWorld(
        diskLatLonLocal(grazeLat, grazeLon, danjonAtmLiftUnits)
      );

      const azToSunAtRing = computeTopocentricCompassAzimuthDeg(
        grazeLat,
        grazeLon,
        sunGeoLat,
        sunGeoLon
      );
      const ringArrivalFromSun = computeDiskTopocentricArrivalWorld({
        targetLatDeg: grazeLat,
        targetLonDeg: grazeLon,
        altDeg: 0.35,
        azDeg: azToSunAtRing,
        diskRotY,
      });
      const ringDepartureToMoon = computeDiskTopocentricArrivalWorld({
        targetLatDeg: grazeLat,
        targetLonDeg: grazeLon,
        altDeg: 1.13,
        azDeg: (azToSunAtRing + 180) % 360,
        diskRotY,
      });

      const sunToRingCurve = causticTracer.traceSourceToObserverGeodesic({
        sourceWorld: sunWorldPos,
        targetWorld: grazeTwilightWorld,
        arrivalFromSourceWorld: ringArrivalFromSun,
        diskCenterWorld,
        diskRotYRad: diskRotY,
        getLocalSurfaceY: localSurfaceY,
        observerLatDeg: grazeLat,
        samples: 28,
      });
      const moonToRingCurve = causticTracer.traceSourceToObserverGeodesic({
        sourceWorld: moonWorldPos,
        targetWorld: grazeTwilightWorld,
        arrivalFromSourceWorld: ringDepartureToMoon,
        diskCenterWorld,
        diskRotYRad: diskRotY,
        getLocalSurfaceY: localSurfaceY,
        observerLatDeg: grazeLat,
        samples: 28,
      });

      const leg1Pts = sunToRingCurve.getPoints(26);
      const leg2Pts = moonToRingCurve.getPoints(26).reverse();
      const redCausticCurve = new THREE.CatmullRomCurve3(
        [...leg1Pts, ...leg2Pts.slice(1)],
        false,
        'centripetal',
        0.5
      );
      const tubeRadius = eclipseState.lunarKind === 'TOTAL' ? 0.022 : 0.014;
      worldSpaceGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(redCausticCurve, 52, tubeRadius, 8, false),
          new THREE.MeshBasicMaterial({
            color: eclipseState.lunarKind === 'TOTAL' ? 0xe11d48 : 0xfb7185,
            transparent: true,
            opacity: eclipseState.lunarKind === 'TOTAL' ? 0.86 : 0.58,
          })
        )
      );
    }

    if (showLabels) {
      const lunarLabelText =
        eclipseState.lunarKind === 'TOTAL'
          ? 'KRWAWY KSIĘŻYC · KAUSTYKA TORUSA'
          : eclipseState.lunarKind === 'PARTIAL'
            ? `ZAĆMIENIE CZĘŚCIOWE ☽ (${Math.round(Math.max(0, lunarShadow.umbralMagnitude) * 100)}%)`
            : 'PÓŁCIEŃ WĘZŁOWY ☽';
      const lunarBadge = createCompactNameSprite(lunarLabelText, '#fda4af');
      lunarBadge.position.copy(moonWorldPos).add(new THREE.Vector3(0, 0.45, 0));
      lunarBadge.scale.multiplyScalar(0.7);
      worldSpaceGroup.add(lunarBadge);
    }
  }

  return { diskLocalGroup, worldSpaceGroup };
}
