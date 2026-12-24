import * as THREE from 'three';
import {
  EARTH_RADIUS_KM,
  equatorialVecToLatLon,
} from '../../astronomia/efemerydy';
import { CelestialPosition } from '../../typy/astrologia';
import { projectGleasonDiskPolar, projectGoldenDiskPolar } from '../../narzedzia/teksturaDyskuZiemi';
import {
  IntegratedAtmosphereGlowRig,
  findCurveLayerIntersectionT,
  getOfficialAtmosphereAltitudesKm,
  kmToDiskUnits,
} from '../../narzedzia/profilAtmosfery';
import {
  DiskEclipseOpticsState,
  KM_TO_DISK_UNITS,
  buildContinuousEclipseWaveguideCurves3D,
  buildDualPoleCurvilinearWaveguides3D,
  buildTaperedCurveTubeGeometry,
  buildThreeRegimeWaveguideCurve3D,
  computeDiskTopocentricArrivalWorld,
  evaluateDiskEclipseOpticsState,
} from '../../narzedzia/optykaZacmienDysku';
import { buildExactSolarEclipseDiskContoursLocal } from '../../narzedzia/dokladnyCienZacmieniaNaDysku';
import {
  LUNAR_TOPO_ALT_THRESHOLD_DEG,
  SOLAR_HORIZON_GEO_DEG,
  SOLAR_TOPO_ALT_THRESHOLD_DEG,
  buildDiskAscDscTerminatorBranches,
  computeCosmogramGuidedArrivalUnit,
  computeTopocentricCompassAzimuthDeg,
  findDiskTerminatorGrazeTowardObserver,
  getLunarHorizonGeoDeg,
  marchDiskRayToHorizonOrRim,
  paintDiskDayNightAndLunarOverlay,
} from '../../narzedzia/optykaHoryzontuDysku';
import {
  LUNAR_MAX_STANDSTILL_DEC_DEG,
  LUNAR_MIN_STANDSTILL_DEC_DEG,
  OBLIQUITY_DEG,
  R_SPINDLE_THROAT,
  SPINDLE_POLARIS_APEX_Y,
} from '../../narzedzia/wysokosciLeja';
import { ERGO3_CONFIG } from '../../narzedzia/odwzorowanieTrojdzielneKerra';
import {
  applyTrilobeCavityDiffeomorphismInPlace,
  getSharedPlebanskiRayTracer,
} from '../../narzedzia/sledzeniePromieniToroidalnych';
import {
  buildNasaEclipseCones,
  findBestPenumbraAnchorLatLon,
} from './budujStozkiZacmienNasa';
import { PlanetsAndOrbitsBuildResult } from './budujPlanetyIOrbity';
import {
  DISK_HOLE_RADIUS,
  Disk3DFrame,
  R_DISK,
  buildMilkyWayAccretionRingAndFunnelWindow,
  createArrowHead,
  createCompactLabelSprite,
  createCompactNameSprite,
  czyAktywnaMisaApoloniusza,
  detectSoftwareWebGL,
  getSurfaceY,
} from './wspolneDysku3D';

export interface DualPoleSightlineWaveguidesGroupParams {
  latDeg: number;
  lonDeg: number;
  diskCenterWorld: THREE.Vector3;
  diskRotY: number;
  rDisk?: number;
  polarisApexY?: number;
  throatRadius?: number;
  getLocalSurfaceY?: (r: number) => number;
  showLabels?: boolean;
  isSoftwareWebGL?: boolean;
}

/**
 * Buduje trójwymiarową grupę zakrzywionych falowodów wzroku od obserwatora do Gwiazdy Polarnej (+15,79, ↺)
 * oraz przez zewnętrzną powłokę rantu Antarktydy do Polaris Australis (-15,79, ↻).
 */
export function buildDualPoleSightlineWaveguidesGroup(
  params: DualPoleSightlineWaveguidesGroupParams
): THREE.Group {
  const {
    latDeg,
    lonDeg,
    diskCenterWorld,
    diskRotY,
    rDisk = R_DISK,
    polarisApexY = SPINDLE_POLARIS_APEX_Y,
    throatRadius = R_SPINDLE_THROAT,
    getLocalSurfaceY,
    showLabels = true,
    isSoftwareWebGL = detectSoftwareWebGL(),
  } = params;

  const group = new THREE.Group();
  const wg = buildDualPoleCurvilinearWaveguides3D({
    latDeg,
    lonDeg,
    diskCenterWorld,
    diskRotY,
    rDisk,
    polarisApexY,
    throatRadius,
    getLocalSurfaceY,
  });
  group.userData.dualPoleWaveguides = wg;

  const northSegs = isSoftwareWebGL ? 44 : 68;
  const southSegs = isSoftwareWebGL ? 56 : 84;
  const radSegs = isSoftwareWebGL ? 6 : 10;

  // 1. Północny falowód wzroku -> Gwiazda Polarna (+15,79)
  group.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(
        wg.northCurve,
        northSegs,
        wg.isNorthAboveHorizon ? 0.028 : 0.015,
        radSegs,
        false
      ),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: wg.isNorthAboveHorizon ? 0.92 : 0.3,
        depthWrite: false,
      })
    )
  );
  if (!wg.isNorthAboveHorizon) {
    const northDash = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(wg.northCurve.getPoints(56)),
      new THREE.LineDashedMaterial({
        color: 0x7dd3fc,
        dashSize: 0.22,
        gapSize: 0.16,
        transparent: true,
        opacity: 0.5,
      })
    );
    northDash.computeLineDistances();
    group.add(northDash);
  }

  // 2. Południowy falowód wzroku -> zawinięcie rantu Antarktydy -> Polaris Australis (-15,79)
  group.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(
        wg.southCurve,
        southSegs,
        wg.isSouthAboveHorizon ? 0.028 : 0.015,
        radSegs,
        false
      ),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: wg.isSouthAboveHorizon ? 0.92 : 0.32,
        depthWrite: false,
      })
    )
  );
  if (!wg.isSouthAboveHorizon) {
    const southDash = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(wg.southCurve.getPoints(68)),
      new THREE.LineDashedMaterial({
        color: 0xfcd34d,
        dashSize: 0.24,
        gapSize: 0.16,
        transparent: true,
        opacity: 0.52,
      })
    );
    southDash.computeLineDistances();
    group.add(southDash);
  }

  // Symetryczne włókna zbieżności po całym obwodzie rantu Antarktydy dla obserwatora blisko 90° Pd.
  for (const rimCurve of wg.southernRimConvergenceCurves) {
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(rimCurve.getPoints(56)),
        new THREE.LineBasicMaterial({
          color: 0xfda4af,
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
        })
      )
    );
  }

  // 3. Spirale skrętności z grotami (↺ u góry oraz ↻ u dołu)
  group.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(wg.northChiralitySpiralPts),
      new THREE.LineBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.88,
      })
    ),
    createArrowHead(wg.northChiralityArrowTip, wg.northChiralityArrowDir, 0.085, 0.22, 0xfef08a, 0.95),
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(wg.southChiralitySpiralPts),
      new THREE.LineBasicMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.88,
      })
    ),
    createArrowHead(wg.southChiralityArrowTip, wg.southChiralityArrowDir, 0.085, 0.22, 0xbae6fd, 0.95)
  );

  if (showLabels) {
    const northBadge = createCompactLabelSprite(wg.northChiralityLabelPl, '#fef08a');
    northBadge.position.set(
      diskCenterWorld.x + 1.65,
      diskCenterWorld.y + 14.55,
      diskCenterWorld.z
    );
    northBadge.scale.multiplyScalar(0.68);
    group.add(northBadge);

    const southBadge = createCompactLabelSprite(wg.southChiralityLabelPl, '#bae6fd');
    southBadge.position.set(
      diskCenterWorld.x + 1.65,
      diskCenterWorld.y - 14.55,
      diskCenterWorld.z
    );
    southBadge.scale.multiplyScalar(0.68);
    group.add(southBadge);
  }

  return group;
}

export interface EmergentSkyVaultOptions {
  obsLatDeg: number;
  obsLonDeg: number;
  diskCenterWorld: THREE.Vector3;
  diskRotYRad: number;
  getLocalSurfaceY: (r: number) => number;
}

/**
 * Wyprowadza oś spojrzenia obserwatora nad jego punktem geograficznym na dysku bezpośrednio z lokalnego pionu
 * nad płaszczyzną bezwładności (alt = 90°) oraz z geodezyjnego ugięcia promieni światła (RK4 Plebański–Tamm)
 * biegnących w kanale pola pomiędzy Torusem Rogowym, Torusem Wrzecionowym i Hiperboloidą Wheelera —
 * bez żadnej sztucznej lokalnej kopułki nad miastem.
 */
export function buildEmergentToroidalSkyVault3D(opts: EmergentSkyVaultOptions): THREE.Group {
  const { obsLatDeg, obsLonDeg, diskCenterWorld, diskRotYRad, getLocalSurfaceY } = opts;
  const fieldOpticsGroup = new THREE.Group();
  const tracer = getSharedPlebanskiRayTracer(R_DISK);
  const { r: rhoObs } = projectGleasonDiskPolar(obsLatDeg, obsLonDeg, R_DISK);
  const yLift = getLocalSurfaceY(rhoObs);

  // 1. Geodezyjna oś spojrzenia pionu lokalnego nad płaszczyzną bezwładności (alt = 90° -> kanał między torusami)
  const verticalZenithPts = tracer.traceSkyRay(obsLatDeg, obsLonDeg, 90.0, 0.0, {
    diskCenterWorld,
    diskRotYRad,
    stepSize: 0.16,
    maxSteps: 110,
    maxArcLenUnits: 14.2,
  });
  if (verticalZenithPts.length >= 2) {
    for (const p of verticalZenithPts) {
      p.y += yLift;
    }
    const zenithLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(verticalZenithPts),
      new THREE.LineDashedMaterial({
        color: 0xe0f2fe,
        dashSize: 0.28,
        gapSize: 0.16,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
      })
    );
    zenithLine.computeLineDistances();
    fieldOpticsGroup.add(zenithLine);

    const nPts = verticalZenithPts.length;
    const tipPt = verticalZenithPts[nPts - 1];
    const prevPt = verticalZenithPts[nPts - 2];
    const tipDir = tipPt.clone().sub(prevPt);
    if (tipDir.lengthSq() > 1e-8) {
      tipDir.normalize();
      fieldOpticsGroup.add(createArrowHead(tipPt, tipDir, 0.058, 0.28, 0x7dd3fc, 0.88));
    }
  }

  // 2. Cztery kardynalne strugi horyzontu optycznego i zawijania brzegowego (Pn., Wsch., Pd., Zach.)
  //    płynące naturalnie w przestrzeni między Torusem Rogowym, Torusem Wrzecionowym i Hiperbolą (bez sztucznej kopułki!)
  const cardinalSpecs: ReadonlyArray<{ azDeg: number; color: number; opacity: number }> = [
    { azDeg: 0, color: 0xfef08a, opacity: 0.34 },   // Północ (przez gardziel bieguna)
    { azDeg: 90, color: 0x38bdf8, opacity: 0.36 },  // Wschód (kanał horyzontu ASC)
    { azDeg: 180, color: 0xbae6fd, opacity: 0.34 }, // Południe (zawijanie brzegowe ku rantowi Antarktydy)
    { azDeg: 270, color: 0xfb7185, opacity: 0.34 }, // Zachód (kanał horyzontu DSC / Pierwszego Wertykału)
  ];

  for (const spec of cardinalSpecs) {
    const rayPts = tracer.traceSkyRay(obsLatDeg, obsLonDeg, 1.8, spec.azDeg, {
      diskCenterWorld,
      diskRotYRad,
      stepSize: 0.16,
      maxSteps: 96,
      maxArcLenUnits: 12.8,
    });
    if (rayPts.length >= 2) {
      for (const p of rayPts) {
        p.y += yLift;
      }
      fieldOpticsGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(rayPts),
          new THREE.LineBasicMaterial({
            color: spec.color,
            transparent: true,
            opacity: spec.opacity,
            depthWrite: false,
          })
        )
      );
    }
  }

  return fieldOpticsGroup;
}

export interface BuildDiskLightOpticsParams {
  earthDiskGroup: THREE.Group;
  diskTerminatorGroup: THREE.Group;
  lightBendingGroup: THREE.Group;
  dayNightOverlayMesh: THREE.Mesh | null;
  atmosphereGlowRig: IntegratedAtmosphereGlowRig | null;
  dayNightCanvas: HTMLCanvasElement | null;
  dayNightTexture: THREE.CanvasTexture | null;
  lastDayNightKeyRef: { current: string };
  frame: Disk3DFrame;
  positions: CelestialPosition[];
  currentDate: Date;
  lon: number;
  concavityMultiplier: number;
  showLightBendingOptics: boolean;
  showOzonosphere: boolean;
  showDiskReferenceLines?: boolean;
  showPlanetLabels: boolean;
  showPolarSightlines?: boolean;
  showMilkyWayRing?: boolean;
  showObserverTargetRay?: boolean;
  showNasaMoonShadowCone?: boolean;
  showNasaSunBeams?: boolean;
  trilobeReuleauxMode?: boolean;
  useGoldenPhiRadialMetric?: boolean;
  selectedPlanetId?: string | null;
  planetsResult: PlanetsAndOrbitsBuildResult;
}

/**
 * Buduje czytelną trójwymiarową Drogę Światła w polu wrzecionowo-toroidalnym:
 * - zakrzywione falowody wzroku do Gwiazdy Polarnej i Polaris Australis oraz Pierścień Drogi Mlecznej i Okno Leja,
 * - opcjonalny prostoliniowy podgląd stożka cienia Księżyca poza zaćmieniem,
 * - powłokę dnia, nocy i świetlistej strefy widoczności Krwawego Księżyca na dysku Ziemi wraz z liniami terminatora,
 * - ugięty falowód głównego promienia Słońca i Księżyca prowadzony stycznie do obserwatora zgodnie z kosmogramem,
 * - prosty dwuodcinkowy stożek zaćmienia Słońca (Słońce —prosto→ Księżyc —prosto→ pinezka/cień na dysku)
 *   oraz dwie boczne żyły czerwonej kaustyki zaćmienia Księżyca.
 */
export function buildDiskLightOptics({
  earthDiskGroup,
  diskTerminatorGroup,
  lightBendingGroup,
  dayNightOverlayMesh,
  atmosphereGlowRig,
  dayNightCanvas,
  dayNightTexture,
  lastDayNightKeyRef,
  frame,
  positions,
  currentDate,
  lon,
  concavityMultiplier,
  showLightBendingOptics,
  showOzonosphere,
  showDiskReferenceLines = false,
  showPlanetLabels,
  showPolarSightlines = false,
  showMilkyWayRing = false,
  showObserverTargetRay = true,
  showNasaMoonShadowCone = false,
  showNasaSunBeams = true,
  trilobeReuleauxMode = false,
  useGoldenPhiRadialMetric = false,
  selectedPlanetId = null,
  planetsResult,
}: BuildDiskLightOpticsParams): DiskEclipseOpticsState | null {
  const { ascLonVal, mcLonVal, clampedLat, diskCenterWorld, obsWorldXZ, diskRotY } = frame;
  const { sunPosData, sunLonDeg, sunDecVal, sunCenterXZ, moonWorldPos } = planetsResult;
  const warpCurveIfTrilobe = (pts: THREE.Vector3[]): THREE.Vector3[] =>
    trilobeReuleauxMode
      ? applyTrilobeCavityDiffeomorphismInPlace(
          pts,
          diskRotY,
          0.085,
          frame.kerrHelicalTwistRad,
          diskCenterWorld
        )
      : pts;

  const moonEntry = positions.find((p) => p.id === 'Moon');
  const localSurfaceY = (r: number) => getSurfaceY(r, concavityMultiplier);

  if (atmosphereGlowRig) {
    atmosphereGlowRig.group.visible = showOzonosphere;
    if (showOzonosphere && sunPosData) {
      const sGeoLatOz = sunPosData.geoLat ?? sunDecVal;
      const sGeoLonOz = sunPosData.geoLon ?? 0;
      atmosphereGlowRig.updateSunAngles(sGeoLatOz, sGeoLonOz);
    }
  }

  // F5: Zakrzywione falowody wzroku do obu gwiazd biegunowych (niezależne od wyłączenia słonecznej plamy dnia i nocy)
  if (showPolarSightlines) {
    lightBendingGroup.add(
      buildDualPoleSightlineWaveguidesGroup({
        latDeg: clampedLat,
        lonDeg: lon,
        diskCenterWorld,
        diskRotY,
        rDisk: R_DISK,
        polarisApexY: SPINDLE_POLARIS_APEX_Y,
        throatRadius: R_SPINDLE_THROAT,
        getLocalSurfaceY: localSurfaceY,
        showLabels: false,
      })
    );
  }

  // F6: Zawinięty pod kątem 60° do pasa Zodiaku Pierścień Drogi Mlecznej dopasowany 1:1 do dynamicznie pochylanej 3. kopuły Ergosfery
  if (showMilkyWayRing) {
    lightBendingGroup.add(
      buildMilkyWayAccretionRingAndFunnelWindow({
        centerXZ: new THREE.Vector3(0, 0, 0),
        ringRadius: ERGO3_CONFIG.rEqBase,
        showLabels: showPlanetLabels,
        zodiacTiltQuat: frame.horoscopeTiltQuat,
        ergosphereTorus: { rc: ERGO3_CONFIG.rc, rTube: ERGO3_CONFIG.rTube },
        ergosphereTiltQuat: frame.tiltQuat,
      })
    );
  }

  const sunHeightAboveDisk = Math.max(0.5, sunCenterXZ.y - diskCenterWorld.y);
  const moonHeightAboveDisk = moonWorldPos
    ? Math.max(0.25, moonWorldPos.y - diskCenterWorld.y)
    : 1.3;
  const eclipseState = evaluateDiskEclipseOpticsState(
    currentDate,
    sunHeightAboveDisk,
    moonHeightAboveDisk
  );

  // Stożek i wiązka 24 promieni BVP cienia Księżyca (podczas aktywnego zaćmienia ZAWSZE zakotwiczona w śladzie WGS-84 < 0,5 km)
  if (sunPosData && (showNasaMoonShadowCone || eclipseState.hasActiveSolarEclipse)) {
    buildNasaEclipseCones({
      lightBendingGroup,
      earthDiskGroup,
      frame,
      sunWorldPos: sunCenterXZ,
      moonWorldPos,
      concavityMultiplier,
      eclipseState,
      showMoonShadowCone: true,
      showBeamsFromSun: showNasaSunBeams,
      useGoldenPhiMetric: useGoldenPhiRadialMetric,
    });
  }

  const shouldShowDayNightOverlay =
    Boolean(sunPosData) &&
    (showLightBendingOptics ||
      eclipseState.hasActiveLunarEclipse ||
      eclipseState.hasActiveSolarEclipse);
  if (dayNightOverlayMesh) {
    dayNightOverlayMesh.visible = shouldShowDayNightOverlay;
  }

  if (
    !sunPosData ||
    (!showLightBendingOptics &&
      !eclipseState.hasActiveSolarEclipse &&
      !eclipseState.hasActiveLunarEclipse)
  ) {
    return eclipseState;
  }

  const sunGeoLat = sunPosData.geoLat ?? sunDecVal;
  const sunGeoLon = sunPosData.geoLon ?? 0;
  const moonGeoLat = moonEntry?.geoLat ?? moonEntry?.dec ?? 0;
  const moonGeoLon = moonEntry?.geoLon ?? 0;
  const lunarHorizonGeoDeg = getLunarHorizonGeoDeg(moonEntry?.distanceAU);

  const projectDiskPolar = useGoldenPhiRadialMetric
    ? projectGoldenDiskPolar
    : projectGleasonDiskPolar;

  const diskLatLonLocal = (latDeg: number, lonDeg: number, yLift = 0.0025): THREE.Vector3 => {
    const { r, angleRad } = projectDiskPolar(latDeg, lonDeg, R_DISK);
    const clampedR = THREE.MathUtils.clamp(r, DISK_HOLE_RADIUS * 1.02, R_DISK * 0.999);
    return new THREE.Vector3(
      clampedR * Math.sin(angleRad),
      localSurfaceY(clampedR) + yLift,
      clampedR * Math.cos(angleRad)
    );
  };

  const diskLatLonWorld = (latDeg: number, lonDeg: number, yLift = 0.0025): THREE.Vector3 =>
    earthDiskGroup.localToWorld(diskLatLonLocal(latDeg, lonDeg, yLift));

  const sunOriginWorld = sunCenterXZ.clone();

  // 1) Powłoka dnia, nocy, rzeczywistych cieni zaćmień (WGS-84) i strefy widoczności Księżyca na wklęsłym dysku Ziemi
  const { shadow, lunarShadow } = eclipseState.snapshot;
  const lunarOnlyMode = !showLightBendingOptics && eclipseState.hasActiveLunarEclipse;
  const solarOnlyMode = !showLightBendingOptics && eclipseState.hasActiveSolarEclipse && !lunarOnlyMode;
  if (shouldShowDayNightOverlay) {
    const solarKeyPart = eclipseState.hasActiveSolarEclipse
      ? `S:${Math.round(currentDate.getTime() / 15000)}:${solarOnlyMode ? 'only' : 'full'}`
      : 'S:0';
    const lunarKeyPart = eclipseState.hasActiveLunarEclipse
      ? `L:${Math.round(lunarShadow.umbralMagnitude * 50)},${Math.round(lunarShadow.penumbralMagnitude * 25)}:${lunarOnlyMode ? 'only' : 'full'}`
      : 'L:0';

    const dnKey = `${Math.round(sunGeoLat * 6)}|${Math.round(sunGeoLon * 6)}|${
      moonEntry
        ? `${Math.round(moonGeoLat * 5)}|${Math.round(moonGeoLon * 5)}|${Math.round(
            (moonEntry.illumFraction ?? 0.5) * 20
          )}`
        : 'none'
    }|${solarKeyPart}|${lunarKeyPart}|${useGoldenPhiRadialMetric ? 'phi' : 'gl'}|${czyAktywnaMisaApoloniusza() ? 'ap' : '24h'}`;

    if (dayNightCanvas && dayNightTexture && lastDayNightKeyRef.current !== dnKey) {
      lastDayNightKeyRef.current = dnKey;
      paintDiskDayNightAndLunarOverlay(
        dayNightCanvas,
        sunGeoLat,
        sunGeoLon,
        moonEntry ? moonGeoLat : undefined,
        moonEntry ? moonGeoLon : undefined,
        moonEntry?.distanceAU,
        moonEntry?.illumFraction,
        {
          solar: eclipseState.hasActiveSolarEclipse
            ? {
                active: true,
                latDeg: shadow.latDeg,
                lonDeg: shadow.lonDeg,
                umbraRadiusKm: shadow.umbraRadiusKm,
                penumbraRadiusKm: shadow.penumbraRadiusKm,
                isAnnular: shadow.umbraRadiusKm < 0,
                maxObscuration: shadow.maxLocalObscuration,
                snapshot: eclipseState.snapshot,
              }
            : undefined,
          lunar: eclipseState.hasActiveLunarEclipse
            ? {
                active: true,
                umbralMagnitude: Math.max(0, lunarShadow.umbralMagnitude),
                penumbralMagnitude: Math.max(0, lunarShadow.penumbralMagnitude),
                isTotal: eclipseState.lunarKind === 'TOTAL',
              }
            : undefined,
          lunarOnlyMode,
          solarOnlyMode,
        },
        useGoldenPhiRadialMetric
      );
      dayNightTexture.userData.paintedSunGeoLon = sunGeoLon;
      dayNightTexture.needsUpdate = true;
    }

    // Pod-krokowa kompensacja obrotu tekstury dnia/nocy między odświeżeniami dnKey (zero skoków co 40 s!):
    if (dayNightOverlayMesh && dayNightTexture) {
      const paintedLon =
        typeof dayNightTexture.userData.paintedSunGeoLon === 'number'
          ? dayNightTexture.userData.paintedSunGeoLon
          : sunGeoLon;
      let deltaLonDeg = ((sunGeoLon - paintedLon + 540) % 360) - 180;
      if (Math.abs(deltaLonDeg) > 2.0) deltaLonDeg = 0;
      dayNightOverlayMesh.rotation.y = (deltaLonDeg * Math.PI) / 180;
    }
  }

  // 2) Terminator Słońca na powierzchni dysku (gałąź wschodnia i zachodnia)
  if (showLightBendingOptics) {
    const sunBranches = buildDiskAscDscTerminatorBranches(
      sunGeoLat,
      sunGeoLon,
      SOLAR_HORIZON_GEO_DEG,
      R_DISK,
      localSurfaceY,
      0.003,
      192,
      useGoldenPhiRadialMetric
    );
    if (sunBranches.ascLocalPoints.length >= 2) {
      diskTerminatorGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(sunBranches.ascLocalPoints),
          new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.94 })
        )
      );
    }
    if (sunBranches.dscLocalPoints.length >= 2) {
      diskTerminatorGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(sunBranches.dscLocalPoints),
          new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 })
        )
      );
    }
    if (sunBranches.rimBridgePoints.length >= 2) {
      diskTerminatorGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(sunBranches.rimBridgePoints),
          new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.72 })
        )
      );
    }
  }

  // 3) Granica widoczności Księżyca na powierzchni dysku (podczas zaćmienia Księżyca ZAWSZE podświetlona)
  if (moonEntry && (showLightBendingOptics || eclipseState.hasActiveLunarEclipse)) {
    const isLunarEcl = eclipseState.hasActiveLunarEclipse;
    const moonAscCol = isLunarEcl ? 0xfb7185 : 0x67e8f9;
    const moonDscCol = isLunarEcl ? 0xf43f5e : 0x93c5fd;
    const moonBranches = buildDiskAscDscTerminatorBranches(
      moonGeoLat,
      moonGeoLon,
      lunarHorizonGeoDeg,
      R_DISK,
      localSurfaceY,
      0.0028,
      160,
      useGoldenPhiRadialMetric
    );
    if (moonBranches.ascLocalPoints.length >= 2) {
      diskTerminatorGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(moonBranches.ascLocalPoints),
          new THREE.LineBasicMaterial({
            color: moonAscCol,
            transparent: true,
            opacity: isLunarEcl ? 0.9 : 0.65,
          })
        )
      );
    }
    if (moonBranches.dscLocalPoints.length >= 2) {
      diskTerminatorGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(moonBranches.dscLocalPoints),
          new THREE.LineBasicMaterial({
            color: moonDscCol,
            transparent: true,
            opacity: isLunarEcl ? 0.86 : 0.62,
          })
        )
      );
    }
    if (moonBranches.rimBridgePoints.length >= 2) {
      diskTerminatorGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(moonBranches.rimBridgePoints),
          new THREE.LineBasicMaterial({
            color: moonDscCol,
            transparent: true,
            opacity: isLunarEcl ? 0.72 : 0.5,
          })
        )
      );
    }
  }

  if (showDiskReferenceLines) {
    // Opcjonalne linie pomocnicze: koła podbiegunowe, zwrotniki Słońca (±23,44°), równik (0°) oraz 4 progi postojów Księżyca (±18,13° i ±28,73°)
    const referenceCircles: { latDeg: number; color: number; opacity: number; dashed?: boolean }[] = [
      { latDeg: 90 - OBLIQUITY_DEG, color: 0x38bdf8, opacity: 0.34 },
      { latDeg: LUNAR_MAX_STANDSTILL_DEC_DEG, color: 0x34d399, opacity: 0.48, dashed: true },
      { latDeg: OBLIQUITY_DEG, color: 0xf59e0b, opacity: 0.54 },
      { latDeg: LUNAR_MIN_STANDSTILL_DEC_DEG, color: 0x10b981, opacity: 0.40, dashed: true },
      { latDeg: 0, color: 0x10b981, opacity: 0.44 },
      { latDeg: -LUNAR_MIN_STANDSTILL_DEC_DEG, color: 0x10b981, opacity: 0.38, dashed: true },
      { latDeg: -OBLIQUITY_DEG, color: 0xf59e0b, opacity: 0.52 },
      { latDeg: -LUNAR_MAX_STANDSTILL_DEC_DEG, color: 0x34d399, opacity: 0.46, dashed: true },
      { latDeg: -(90 - OBLIQUITY_DEG), color: 0x38bdf8, opacity: 0.32 },
    ];
    referenceCircles.forEach(({ latDeg: pLat, color, opacity, dashed }) => {
      const { r: pR } = projectDiskPolar(pLat, 0, R_DISK);
      const pY = localSurfaceY(pR) + 0.0022;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 128; i++) {
        const a = (i / 128) * Math.PI * 2;
        pts.push(new THREE.Vector3(pR * Math.sin(a), pY, pR * Math.cos(a)));
      }
      if (dashed) {
        const dashLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineDashedMaterial({
            color,
            dashSize: 0.22,
            gapSize: 0.16,
            transparent: true,
            opacity,
          })
        );
        dashLine.computeLineDistances();
        diskTerminatorGroup.add(dashLine);
      } else {
        diskTerminatorGroup.add(
          new THREE.LineLoop(
            new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.LineBasicMaterial({ color, transparent: true, opacity })
          )
        );
      }
    });
  }

  if (showLightBendingOptics) {
    // Emergentny nieboskłon geodezyjny RK4 (przerywany promień zenitu + żółta/błękitna/różowa struga kardynalna)
    // został usunięty ze sceny głównej na życzenie użytkownika — zaśmiecał okolice bieguna „slalomowymi” liniami.
    // Funkcja buildEmergentToroidalSkyVault3D pozostaje wyeksportowana do ewentualnego użycia w widokach pomocniczych.

  // 5) Subtelna czasza ośmiu geodezyjnych linii BVP pola dziennego Słońca (zamiast aproksymacji Beziera;
  //    każdy promień startuje ze Słońca i ląduje na terminatorze lub oświetlonym rancie Antarktydy pod dokładnym kątem Bouguera)
  const tracer = getSharedPlebanskiRayTracer(R_DISK);
  const sunDecRadFan = (sunGeoLat * Math.PI) / 180;
  const fanOpacity = eclipseState.hasActiveSolarEclipse ? 0.08 : 0.2;
  const rayFanCount = 8;
  for (let k = 0; k < rayFanCount; k++) {
    const dirAngle = (k / rayFanCount) * Math.PI * 2;
    const hit = marchDiskRayToHorizonOrRim(
      sunGeoLat,
      sunGeoLon,
      SOLAR_HORIZON_GEO_DEG,
      dirAngle,
      R_DISK,
      useGoldenPhiRadialMetric
    );
    const termWorld = diskLatLonWorld(hit.latDeg, hit.lonDeg, 0.0025);
    const hLatR = (hit.latDeg * Math.PI) / 180;
    const dLonSunR = ((sunGeoLon - hit.lonDeg) * Math.PI) / 180;
    const azToSunRad = Math.atan2(
      Math.sin(dLonSunR) * Math.cos(sunDecRadFan),
      Math.cos(hLatR) * Math.sin(sunDecRadFan) -
        Math.sin(hLatR) * Math.cos(sunDecRadFan) * Math.cos(dLonSunR)
    );
    const azToSunDeg = ((azToSunRad * 180) / Math.PI + 360) % 360;
    const altAtHitDeg =
      hit.hitKind === 'terminator'
        ? 0.35
        : Math.max(0.45, (hit.arrivalAltRad * 180) / Math.PI);
    const termArrival = computeDiskTopocentricArrivalWorld({
      targetLatDeg: hit.latDeg,
      targetLonDeg: hit.lonDeg,
      altDeg: altAtHitDeg,
      azDeg: azToSunDeg,
      diskRotY,
    });

    const fanBvpCurve = tracer.traceSourceToObserverGeodesic({
      sourceWorld: sunOriginWorld,
      targetWorld: termWorld,
      arrivalFromSourceWorld: termArrival,
      diskCenterWorld,
      diskRotYRad: diskRotY,
      getLocalSurfaceY: localSurfaceY,
      observerAxisWorld: frame.observerAxisUnit,
      samples: 34,
    });

    lightBendingGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(warpCurveIfTrilobe(fanBvpCurve.getPoints(36))),
        new THREE.LineBasicMaterial({
          color: hit.isRisingSide ? 0xfde047 : 0xf59e0b,
          transparent: true,
          opacity: fanOpacity,
          depthWrite: false,
        })
      )
    );
  }

  const getAtmoWorldY = (
    wx: number,
    wz: number,
    which: 'ground' | 'tropopause' | 'ozonePeak' | 'ozoneTop'
  ): number => {
    const rLocal = THREE.MathUtils.clamp(
      Math.hypot(wx - diskCenterWorld.x, wz - diskCenterWorld.z),
      DISK_HOLE_RADIUS,
      R_DISK
    );
    const surfY = diskCenterWorld.y + localSurfaceY(rLocal);
    if (which === 'ground') return surfY + 0.0022;
    const prof = getOfficialAtmosphereAltitudesKm(rLocal, R_DISK, DISK_HOLE_RADIUS);
    const km =
      which === 'tropopause'
        ? prof.tropopauseKm
        : which === 'ozonePeak'
          ? prof.ozonePeakKm
          : prof.ozoneTopKm;
    return surfY + kmToDiskUnits(km, R_DISK, concavityMultiplier);
  };

  // 6) Główny zakrzywiony falowód światła Słońca do szpilki obserwatora (bez celownika w przestrzeni)
  if (showObserverTargetRay) {
  const obsLatRad = (clampedLat * Math.PI) / 180;
  const obsLonRadVal = (lon * Math.PI) / 180;
  const sunDecRad = (sunGeoLat * Math.PI) / 180;
  const sunGeoLonRad = (sunGeoLon * Math.PI) / 180;
  const refrSin = Math.sin((SOLAR_HORIZON_GEO_DEG * Math.PI) / 180);
  const denomRise = Math.cos(obsLatRad) * Math.cos(sunDecRad);
  const cosHourAngle =
    Math.abs(denomRise) > 1e-6
      ? (refrSin - Math.sin(obsLatRad) * Math.sin(sunDecRad)) / denomRise
      : 999;
  const sunRisesAndSetsToday = Math.abs(cosHourAngle) <= 1.0;

  const obsDiskSurfaceWorld = diskLatLonWorld(clampedLat, lon, 0.0025);
  const sinObsSunAlt =
    Math.sin(obsLatRad) * Math.sin(sunDecRad) +
    Math.cos(obsLatRad) * Math.cos(sunDecRad) * Math.cos(obsLonRadVal - sunGeoLonRad);
  const sunTopoAltDeg =
    sunPosData.altDeg !== undefined
      ? sunPosData.altDeg
      : (Math.asin(THREE.MathUtils.clamp(sinObsSunAlt, -1, 1)) * 180) / Math.PI + 0.5667;
  const isSunAboveHorizon = sunTopoAltDeg >= SOLAR_TOPO_ALT_THRESHOLD_DEG;

  if (isSunAboveHorizon) {
    const arrivalUnit = computeCosmogramGuidedArrivalUnit({
      bodyLonDeg: sunLonDeg,
      ascLonDeg: ascLonVal,
      mcLonDeg: mcLonVal,
      topoAltDeg: sunTopoAltDeg,
      horizonTopoThresholdDeg: SOLAR_TOPO_ALT_THRESHOLD_DEG,
      observerLonDeg: lon,
      bodyGeoLonDeg: sunGeoLon,
      risesAndSetsToday: sunRisesAndSetsToday,
      obsWorldXZ,
      rDisk: R_DISK,
      observerLatDeg: clampedLat,
      bodyDecDeg: sunGeoLat,
      bodyAzDeg: sunPosData.azDeg,
      diskRotY,
    });

    const mainWaveguide = buildThreeRegimeWaveguideCurve3D({
      sourceWorld: sunOriginWorld,
      sourceSubLatDeg: sunGeoLat,
      sourceSubLonDeg: sunGeoLon,
      targetWorld: obsDiskSurfaceWorld,
      targetLatDeg: clampedLat,
      targetLonDeg: lon,
      arrivalFromSourceWorld: arrivalUnit,
      diskCenterWorld,
      diskRotY,
      rDisk: R_DISK,
      getLocalSurfaceY: localSurfaceY,
      observerAxisWorld: frame.observerAxisUnit,
    });
    const activeMainCurve = trilobeReuleauxMode
      ? new THREE.CatmullRomCurve3(
          warpCurveIfTrilobe(mainWaveguide.curve.getPoints(48)),
          false,
          'centripetal',
          0.5
        )
      : mainWaveguide.curve;

    lightBendingGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(activeMainCurve, 56, 0.022, 10, false),
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.94,
        })
      )
    );

    if (showOzonosphere) {
      const tPeakMain = findCurveLayerIntersectionT(activeMainCurve, (wx, wz) =>
        getAtmoWorldY(wx, wz, 'ozonePeak')
      );
      const ozHitMain = activeMainCurve.getPoint(tPeakMain);
      const ozRefractionRing = new THREE.Mesh(
        new THREE.RingGeometry(0.045, 0.12, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ozRefractionRing.position.copy(ozHitMain);
      lightBendingGroup.add(ozRefractionRing);
    }
  } else {
    // W nocy: ścisła geodezyjna Plebańskiego–Tamma styczna do terminatora i punkt zwrotny RK4 (d²y/dσ² > 0) ponad obserwatorem
    const grazeHit = findDiskTerminatorGrazeTowardObserver(
      sunGeoLat,
      sunGeoLon,
      clampedLat,
      lon,
      SOLAR_HORIZON_GEO_DEG,
      R_DISK,
      useGoldenPhiRadialMetric
    );
    const grazeWorld = diskLatLonWorld(grazeHit.latDeg, grazeHit.lonDeg, 0.0025);
    const gLatR = (grazeHit.latDeg * Math.PI) / 180;
    const dLonSunR = ((sunGeoLon - grazeHit.lonDeg) * Math.PI) / 180;
    const azToSunRad = Math.atan2(
      Math.sin(dLonSunR) * Math.cos(sunDecRad),
      Math.cos(gLatR) * Math.sin(sunDecRad) -
        Math.sin(gLatR) * Math.cos(sunDecRad) * Math.cos(dLonSunR)
    );
    const azToSunDeg = ((azToSunRad * 180) / Math.PI + 360) % 360;
    const azAwayDeg = (azToSunDeg + 180) % 360;

    const gRot = (grazeHit.lonDeg * Math.PI) / 180 + diskRotY;
    const eNorthG = new THREE.Vector3(-Math.sin(gRot), 0, -Math.cos(gRot));
    const eEastG = new THREE.Vector3(Math.cos(gRot), 0, -Math.sin(gRot));
    const grazeArrivalFromSun = new THREE.Vector3()
      .addScaledVector(eNorthG, Math.cos(azToSunRad))
      .addScaledVector(eEastG, Math.sin(azToSunRad))
      .add(new THREE.Vector3(0, 0.02, 0))
      .normalize();

    const dPast = Math.hypot(
      obsDiskSurfaceWorld.x - grazeWorld.x,
      obsDiskSurfaceWorld.z - grazeWorld.z
    );
    const nightTrace = tracer.traceNightTerminatorGrazeAndEscape({
      sourceWorld: sunOriginWorld,
      grazeWorld,
      grazeLatDeg: grazeHit.latDeg,
      grazeLonDeg: grazeHit.lonDeg,
      grazeArrivalFromSourceWorld: grazeArrivalFromSun,
      azAwayDeg,
      escapeArcLenUnits: Math.min(7.4, Math.max(2.0, dPast * 1.3)),
      diskCenterWorld,
      diskRotYRad: diskRotY,
      getLocalSurfaceY: localSurfaceY,
      observerAxisWorld: frame.observerAxisUnit,
    });
    const rk4BouncePts = warpCurveIfTrilobe(nightTrace.escapePoints);

    const missLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(rk4BouncePts),
      new THREE.LineDashedMaterial({
        color: 0xf59e0b,
        dashSize: 0.18,
        gapSize: 0.14,
        transparent: true,
        opacity: 0.58,
      })
    );
    missLine.computeLineDistances();

    lightBendingGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(
          warpCurveIfTrilobe(nightTrace.toGrazeCurve.getPoints(38))
        ),
        new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.54 })
      ),
      missLine
    );
  }

  // 7) Główny zakrzywiony falowód światła Księżyca do obserwatora (gdy Księżyc jest nad horyzontem)
  if (moonEntry && moonWorldPos) {
    const moonPrimaryCol = eclipseState.hasActiveLunarEclipse ? 0xfb7185 : 0xbae6fd;
    const moonDecRadVal = (moonGeoLat * Math.PI) / 180;
    const moonGeoLonRadVal = (moonGeoLon * Math.PI) / 180;
    const lunarHorizonSin = Math.sin((lunarHorizonGeoDeg * Math.PI) / 180);
    const denomMoonRise = Math.cos(obsLatRad) * Math.cos(moonDecRadVal);
    const cosMoonHour =
      Math.abs(denomMoonRise) > 1e-6
        ? (lunarHorizonSin - Math.sin(obsLatRad) * Math.sin(moonDecRadVal)) / denomMoonRise
        : 999;
    const moonRisesAndSetsToday = Math.abs(cosMoonHour) <= 1.0;

    const sinObsMoonGeoAlt =
      Math.sin(obsLatRad) * Math.sin(moonDecRadVal) +
      Math.cos(obsLatRad) * Math.cos(moonDecRadVal) * Math.cos(obsLonRadVal - moonGeoLonRadVal);
    const moonTopoAltDeg =
      moonEntry.altDeg !== undefined
        ? moonEntry.altDeg
        : (Math.asin(THREE.MathUtils.clamp(sinObsMoonGeoAlt, -1, 1)) * 180) / Math.PI -
          lunarHorizonGeoDeg -
          0.26;
    const isMoonAboveHorizon = moonTopoAltDeg >= LUNAR_TOPO_ALT_THRESHOLD_DEG;

    if (isMoonAboveHorizon) {
      const moonArrivalUnit = computeCosmogramGuidedArrivalUnit({
        bodyLonDeg: moonEntry.lon,
        ascLonDeg: ascLonVal,
        mcLonDeg: mcLonVal,
        topoAltDeg: moonTopoAltDeg,
        horizonTopoThresholdDeg: LUNAR_TOPO_ALT_THRESHOLD_DEG,
        observerLonDeg: lon,
        bodyGeoLonDeg: moonGeoLon,
        risesAndSetsToday: moonRisesAndSetsToday,
        obsWorldXZ,
        rDisk: R_DISK,
        observerLatDeg: clampedLat,
        bodyDecDeg: moonGeoLat,
        bodyAzDeg: moonEntry.azDeg,
        diskRotY,
      });
      const moonWaveguide = buildThreeRegimeWaveguideCurve3D({
        sourceWorld: moonWorldPos,
        sourceSubLatDeg: moonGeoLat,
        sourceSubLonDeg: moonGeoLon,
        targetWorld: obsDiskSurfaceWorld,
        targetLatDeg: clampedLat,
        targetLonDeg: lon,
        arrivalFromSourceWorld: moonArrivalUnit,
        diskCenterWorld,
        diskRotY,
        rDisk: R_DISK,
        getLocalSurfaceY: localSurfaceY,
        observerAxisWorld: frame.observerAxisUnit,
      });
      const activeMoonCurve = trilobeReuleauxMode
        ? new THREE.CatmullRomCurve3(
            warpCurveIfTrilobe(moonWaveguide.curve.getPoints(40)),
            false,
            'centripetal',
            0.5
          )
        : moonWaveguide.curve;
      lightBendingGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(activeMoonCurve, 44, 0.015, 8, false),
          new THREE.MeshBasicMaterial({ color: moonPrimaryCol, transparent: true, opacity: 0.86 })
        )
      );
    }
  }

  // 7b) Geodezyjny falowód BVP do dowolnej wybranej planety (w tym Mars..Pluton, Ceres, Chiron z kielicha górnej hiperboli)
  if (
    selectedPlanetId &&
    selectedPlanetId !== 'Sun' &&
    selectedPlanetId !== 'Moon' &&
    !['Asc', 'MC', 'Vertex'].includes(selectedPlanetId)
  ) {
    const selWorldPos = planetsResult.planetWorldPositions[selectedPlanetId];
    const selEntry = positions.find((p) => p.id === selectedPlanetId);
    if (selWorldPos && selEntry) {
      const selGeoLat = selEntry.geoLat ?? selEntry.dec ?? planetsResult.evalEclipticDecDeg(selEntry.lon);
      const selDecRad = (selGeoLat * Math.PI) / 180;
      let selGeoLon = selEntry.geoLon;
      if (selGeoLon === undefined) {
        const dDaysSel = (currentDate.getTime() - 946728000000) / 86400000;
        const gmstSel = (((280.46061837 + 360.98564736629 * dDaysSel) % 360) + 360) % 360;
        const raSel = selEntry.ra ?? selEntry.lon;
        selGeoLon = ((raSel - gmstSel) % 360 + 360) % 360;
        if (selGeoLon > 180) selGeoLon -= 360;
      }
      const selGeoLonRad = (selGeoLon * Math.PI) / 180;
      const sinSelAlt =
        Math.sin(obsLatRad) * Math.sin(selDecRad) +
        Math.cos(obsLatRad) * Math.cos(selDecRad) * Math.cos(obsLonRadVal - selGeoLonRad);
      const selTopoAltDeg =
        selEntry.altDeg !== undefined
          ? selEntry.altDeg
          : (Math.asin(THREE.MathUtils.clamp(sinSelAlt, -1, 1)) * 180) / Math.PI + 0.5667;
      const selAzDeg =
        selEntry.azDeg !== undefined
          ? selEntry.azDeg
          : computeTopocentricCompassAzimuthDeg(clampedLat, lon, selGeoLat, selGeoLon);

      const selColor = new THREE.Color(selEntry.color || '#38bdf8');
      if (selTopoAltDeg >= -0.56) {
        const denomSel = Math.cos(obsLatRad) * Math.cos(selDecRad);
        const cosSelH =
          Math.abs(denomSel) > 1e-6
            ? (Math.sin((-0.5667 * Math.PI) / 180) - Math.sin(obsLatRad) * Math.sin(selDecRad)) /
              denomSel
            : 999;
        const selRisesSets = Math.abs(cosSelH) <= 1.0;
        const selArrival = computeCosmogramGuidedArrivalUnit({
          bodyLonDeg: selEntry.lon,
          ascLonDeg: ascLonVal,
          mcLonDeg: mcLonVal,
          topoAltDeg: Math.max(0.35, selTopoAltDeg),
          horizonTopoThresholdDeg: -0.5667,
          observerLonDeg: lon,
          bodyGeoLonDeg: selGeoLon,
          risesAndSetsToday: selRisesSets,
          obsWorldXZ,
          rDisk: R_DISK,
          observerLatDeg: clampedLat,
          bodyDecDeg: selGeoLat,
          bodyAzDeg: selAzDeg,
          diskRotY,
        });
        const selCurveRaw = tracer.traceSourceToObserverGeodesic({
          sourceWorld: selWorldPos,
          targetWorld: obsDiskSurfaceWorld,
          arrivalFromSourceWorld: selArrival,
          diskCenterWorld,
          diskRotYRad: diskRotY,
          getLocalSurfaceY: localSurfaceY,
          observerAxisWorld: frame.observerAxisUnit,
          samples: 44,
        });
        const activeSelCurve = trilobeReuleauxMode
          ? new THREE.CatmullRomCurve3(
              warpCurveIfTrilobe(selCurveRaw.getPoints(48)),
              false,
              'centripetal',
              0.5
            )
          : selCurveRaw;
        lightBendingGroup.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(activeSelCurve, 52, 0.02, 10, false),
            new THREE.MeshBasicMaterial({
              color: selColor,
              transparent: true,
              opacity: 0.92,
            })
          )
        );
      } else {
        // Wybrana planeta pod horyzontem: promień BVP styczny do jej terminatora + ucieczka Bouguera
        const selGraze = findDiskTerminatorGrazeTowardObserver(
          selGeoLat,
          selGeoLon,
          clampedLat,
          lon,
          -0.5667,
          R_DISK,
          useGoldenPhiRadialMetric
        );
        const selGrazeWorld = diskLatLonWorld(selGraze.latDeg, selGraze.lonDeg, 0.0025);
        const azToPlanet = computeTopocentricCompassAzimuthDeg(
          selGraze.latDeg,
          selGraze.lonDeg,
          selGeoLat,
          selGeoLon
        );
        const selGrazeArrival = computeDiskTopocentricArrivalWorld({
          targetLatDeg: selGraze.latDeg,
          targetLonDeg: selGraze.lonDeg,
          altDeg: 0.35,
          azDeg: azToPlanet,
          diskRotY,
        });
        const dPastSel = Math.hypot(
          obsDiskSurfaceWorld.x - selGrazeWorld.x,
          obsDiskSurfaceWorld.z - selGrazeWorld.z
        );
        const selNight = tracer.traceNightTerminatorGrazeAndEscape({
          sourceWorld: selWorldPos,
          grazeWorld: selGrazeWorld,
          grazeLatDeg: selGraze.latDeg,
          grazeLonDeg: selGraze.lonDeg,
          grazeArrivalFromSourceWorld: selGrazeArrival,
          azAwayDeg: (azToPlanet + 180) % 360,
          escapeArcLenUnits: Math.min(7.2, Math.max(2.0, dPastSel * 1.3)),
          diskCenterWorld,
          diskRotYRad: diskRotY,
          getLocalSurfaceY: localSurfaceY,
          observerAxisWorld: frame.observerAxisUnit,
        });
        const selMissLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(warpCurveIfTrilobe(selNight.escapePoints)),
          new THREE.LineDashedMaterial({
            color: selColor,
            dashSize: 0.18,
            gapSize: 0.14,
            transparent: true,
            opacity: 0.62,
          })
        );
        selMissLine.computeLineDistances();
        lightBendingGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(
              warpCurveIfTrilobe(selNight.toGrazeCurve.getPoints(38))
            ),
            new THREE.LineBasicMaterial({ color: selColor, transparent: true, opacity: 0.65 })
          ),
          selMissLine
        );
      }
    }
  }
  }
  }

  // ============================================================================
  // 8) RZECZYWISTE CIENIE ZAĆMIENIA SŁOŃCA (UMBRA / ANTUMBRA + PENUMBRA WGS-84) NA DYSKU ZIEMI
  // ============================================================================
  if (eclipseState.hasActiveSolarEclipse) {
    // A. Pas centralny pełnej trasy cienia całkowitego / obrączkowego po powierzchni dysku Ziemi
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
      diskTerminatorGroup.add(ribbonMesh);

      const limitColor = eclipseState.isTrackHybrid
        ? 0xe879f9
        : shadow.umbraRadiusKm >= 0
          ? 0xfacc15
          : 0xfb923c;
      diskTerminatorGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(northPts),
          new THREE.LineBasicMaterial({ color: limitColor, transparent: true, opacity: 0.78 })
        ),
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(southPts),
          new THREE.LineBasicMaterial({ color: limitColor, transparent: true, opacity: 0.78 })
        )
      );

      const totalSegs: THREE.Vector3[] = [];
      const annularSegs: THREE.Vector3[] = [];
      for (let i = 0; i < samples.length - 1; i++) {
        const pA = diskLatLonLocal(samples[i].latDeg, samples[i].lonDeg, 0.0068);
        const pB = diskLatLonLocal(samples[i + 1].latDeg, samples[i + 1].lonDeg, 0.0068);
        if (samples[i].umbraRadiusKm >= 0 || samples[i + 1].umbraRadiusKm >= 0) {
          totalSegs.push(pA, pB);
        } else {
          annularSegs.push(pA, pB);
        }
      }
      if (totalSegs.length >= 2) {
        diskTerminatorGroup.add(
          new THREE.LineSegments(
            new THREE.BufferGeometry().setFromPoints(totalSegs),
            new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92 })
          )
        );
      }
      if (annularSegs.length >= 2) {
        diskTerminatorGroup.add(
          new THREE.LineSegments(
            new THREE.BufferGeometry().setFromPoints(annularSegs),
            new THREE.LineBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.92 })
          )
        );
      }
    }

    // B. Ścisły rzeczywisty ślad Penumbry (0%, 50%, 80%) i Umbry/Antumbry (WGS-84, skala 1:1 km) bezpośrednio na powierzchni dysku
    const exactContours = buildExactSolarEclipseDiskContoursLocal({
      snapshot: eclipseState.snapshot,
      rDisk: R_DISK,
      getSurfaceY: localSurfaceY,
      gridN: 156,
      useGoldenPhiMetric: useGoldenPhiRadialMetric,
    });

    if (exactContours.penumbraOuterSegments.length >= 2) {
      const penOuterLine = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(exactContours.penumbraOuterSegments),
        new THREE.LineBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.85,
        })
      );
      penOuterLine.renderOrder = 9;
      diskTerminatorGroup.add(penOuterLine);
    }

    if (exactContours.iso50Segments.length >= 2) {
      const iso50Line = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(exactContours.iso50Segments),
        new THREE.LineBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.44,
        })
      );
      iso50Line.renderOrder = 9;
      diskTerminatorGroup.add(iso50Line);
    }

    if (exactContours.iso80Segments.length >= 2) {
      const iso80Line = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(exactContours.iso80Segments),
        new THREE.LineBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.6,
        })
      );
      iso80Line.renderOrder = 9;
      diskTerminatorGroup.add(iso80Line);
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
      diskTerminatorGroup.add(umbraFillMesh, umbraRimLine);
    }

    const anchorSpot = findBestPenumbraAnchorLatLon(eclipseState);
    const eclipseSpotLocal = diskLatLonLocal(anchorSpot.latDeg, anchorSpot.lonDeg, 0.008);
    const absUmbraKm = Math.abs(shadow.umbraRadiusKm);

    if (showPlanetLabels) {
      const widthKmVal =
        shadow.pathWidthKm > 0 ? shadow.pathWidthKm : Math.round(2 * Math.abs(shadow.umbraRadiusKm));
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
      spotBadge.position.copy(eclipseSpotLocal).add(new THREE.Vector3(0, 0.42, 0));
      spotBadge.scale.multiplyScalar(0.72);
      diskTerminatorGroup.add(spotBadge);
    }

    // C. Gładki dwuczęściowy falowód C1 bez żadnego załamania w punkcie Księżyca: Słońce -> Księżyc -> Dysk
    if (moonWorldPos) {
      const eclipseSpotWorld = earthDiskGroup.localToWorld(
        diskLatLonLocal(anchorSpot.latDeg, anchorSpot.lonDeg, 0.014)
      );
      const eclipseArrivalUnit = computeDiskTopocentricArrivalWorld({
        targetLatDeg: anchorSpot.latDeg,
        targetLonDeg: anchorSpot.lonDeg,
        altDeg: Math.max(1.2, shadow.sunAltitudeDeg || 12.0),
        azDeg: shadow.sunAzimuthDeg || 0.0,
        diskRotY,
      });
      const { upperCurve, lowerCurve } = buildContinuousEclipseWaveguideCurves3D({
        sunWorld: sunOriginWorld,
        moonWorld: moonWorldPos,
        targetWorld: eclipseSpotWorld,
        arrivalFromSourceWorld: eclipseArrivalUnit,
        diskCenterWorld,
      });

      const sunDiscRad = 0.27;
      const moonDiscRad = 0.14;

      // Górna wiązka zasilająca od tarczy Słońca do tarczy Księżyca
      const upperSheathGeo = buildTaperedCurveTubeGeometry(
        upperCurve,
        28,
        20,
        (t) => THREE.MathUtils.lerp(sunDiscRad, moonDiscRad, t)
      );
      lightBendingGroup.add(
        new THREE.Mesh(
          upperSheathGeo,
          new THREE.MeshBasicMaterial({
            color: 0xfde047,
            transparent: true,
            opacity: 0.18,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        )
      );

      // Dolna półprzezroczysta otulina półcienia rozszerzająca się na dysk
      const groundPenumbraUnits = THREE.MathUtils.clamp(
        shadow.penumbraRadiusKm * KM_TO_DISK_UNITS,
        0.22,
        1.55
      );
      const penumbraFunnelGeo = buildTaperedCurveTubeGeometry(
        lowerCurve,
        44,
        24,
        (t) => THREE.MathUtils.lerp(moonDiscRad, groundPenumbraUnits, Math.pow(t, 1.08))
      );
      const penumbraFunnelMesh = new THREE.Mesh(
        penumbraFunnelGeo,
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.1,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      penumbraFunnelMesh.renderOrder = 14;
      lightBendingGroup.add(penumbraFunnelMesh);

      const groundUmbraUnits = THREE.MathUtils.clamp(
        Math.max(18, absUmbraKm) * KM_TO_DISK_UNITS,
        0.016,
        0.22
      );

      if (eclipseState.hasCentralSolarAxis) {
        if (shadow.umbraRadiusKm >= 0) {
          // Zaćmienie całkowite: gładki ciemny stożek schodzący do samej powierzchni dysku
          const umbraCoreGeo = buildTaperedCurveTubeGeometry(
            lowerCurve,
            48,
            20,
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
          lightBendingGroup.add(umbraCoreMesh);
        } else {
          // Zaćmienie obrączkowe: wierzchołek ciemnego stożka zamyka się nad dyskiem, po czym otwiera się stożek obrączki
          const pinchT = eclipseState.pinchFractionFromMoon;
          const upperPinchGeo = buildTaperedCurveTubeGeometry(
            lowerCurve,
            34,
            18,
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
            24,
            18,
            (t) =>
              THREE.MathUtils.lerp(
                0.004,
                groundUmbraUnits * 1.25,
                THREE.MathUtils.clamp((t - pinchT) / Math.max(0.05, 1 - pinchT), 0, 1)
              ),
            pinchT,
            1
          );

          lightBendingGroup.add(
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
                opacity: 0.42,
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
          38,
          16,
          (t) => THREE.MathUtils.lerp(moonDiscRad * 0.86, Math.max(0.08, groundPenumbraUnits * 0.28), t)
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
        lightBendingGroup.add(partialCoreMesh);
      }

      // Ciągła oś centralna gładkiego falowodu zaćmienia (od Słońca przez Księżyc do plamy na dysku)
      const fullAxisPts = [...upperCurve.getPoints(24), ...lowerCurve.getPoints(44).slice(1)];
      lightBendingGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(fullAxisPts),
          new THREE.LineBasicMaterial({
            color: shadow.umbraRadiusKm >= 0 ? 0xfef08a : 0xfb923c,
            transparent: true,
            opacity: 0.9,
          })
        )
      );
    }
  }

  // ============================================================================
  // 9) ZAĆMIENIE KSIĘŻYCA — KORYTARZ CZERWONEJ KAUSTYKI TOROIDALNEJ (DANJON 1/85)
  // ============================================================================
  if (eclipseState.hasActiveLunarEclipse && moonWorldPos) {
    // Rzeczywisty pierścień terminatora słonecznego (powiększenie Danjona 1/85 -> R_eff = R_E · (1 + 1/85) ≈ 6453,2 km / średnie 6442,5 km),
    // punkty styczne leżą prostopadle do płaszczyzny węzłowej Słońce–Ziemia–Księżyc, a promienie prowadzone są geodezyjnymi BVP:
    const uSunEq = eclipseState.snapshot.sunGeoEqKm.clone().normalize();
    const uMoonEq = eclipseState.snapshot.moonGeoEqKm.clone().normalize();
    const nodalNormalEq = new THREE.Vector3().crossVectors(uSunEq, uMoonEq);
    if (nodalNormalEq.lengthSq() < 1e-8) {
      // Dokładne zaćmienie centralne (gamma = 0): normalna do płaszczyzny węzłowej jest kierunkiem biegunowym ekliptyki
      const refPole = Math.abs(uSunEq.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      nodalNormalEq.crossVectors(uSunEq, refPole);
    }
    nodalNormalEq.normalize();

    // Dwa przeciwległe punkty pierścienia terminatora prostopadłe do płaszczyzny węzłowej Słońce–Księżyc
    // z uwzględnieniem refrakcyjnego kołnierza atmosfery Danjona (1/85 -> R_eff ≈ 6442,5 km -> ~71,4 km wysokości nad powierzchnią)
    const danjonRimShiftRad = SOLAR_HORIZON_GEO_DEG * (Math.PI / 180); // -0,8333° na pierścieniu terminatora
    const danjonAtmLiftUnits = Math.max(0.032, (6442.5 - EARTH_RADIUS_KM) * KM_TO_DISK_UNITS);
    const causticTracer = getSharedPlebanskiRayTracer(R_DISK);

    for (const sideSign of [-1, 1] as const) {
      // Wektor punktu terminatora na sferze równikowej: sin(h0)·uSun ± cos(h0)·nodalNormal
      const termEqVec = uSunEq
        .clone()
        .multiplyScalar(Math.sin(danjonRimShiftRad))
        .addScaledVector(nodalNormalEq, sideSign * Math.cos(danjonRimShiftRad))
        .normalize();
      const { latDeg: grazeLat, lonDeg: grazeLon } = equatorialVecToLatLon(
        termEqVec,
        eclipseState.snapshot.gmstRad
      );
      const grazeTwilightWorld = diskLatLonWorld(grazeLat, grazeLon, danjonAtmLiftUnits);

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
      // Po przejściu przez pierścień atmosfery Danjona (podwójna refrakcja ~68' = 1,13°) wiązka biegnie w azymucie przeciwnym ku Księżycowi
      const ringDepartureToMoon = computeDiskTopocentricArrivalWorld({
        targetLatDeg: grazeLat,
        targetLonDeg: grazeLon,
        altDeg: 1.13,
        azDeg: (azToSunAtRing + 180) % 360,
        diskRotY,
      });

      const sunToRingCurve = causticTracer.traceSourceToObserverGeodesic({
        sourceWorld: sunOriginWorld,
        targetWorld: grazeTwilightWorld,
        arrivalFromSourceWorld: ringArrivalFromSun,
        diskCenterWorld,
        diskRotYRad: diskRotY,
        getLocalSurfaceY: localSurfaceY,
        observerAxisWorld: frame.observerAxisUnit,
        samples: 30,
      });
      // Od Księżyca (jako źródła w BVP) do punktu pierścienia z dokładną styczną wyjściową ringDepartureToMoon, odwrócone w kolejności Ring -> Moon:
      const moonToRingCurve = causticTracer.traceSourceToObserverGeodesic({
        sourceWorld: moonWorldPos,
        targetWorld: grazeTwilightWorld,
        arrivalFromSourceWorld: ringDepartureToMoon,
        diskCenterWorld,
        diskRotYRad: diskRotY,
        getLocalSurfaceY: localSurfaceY,
        observerAxisWorld: frame.observerAxisUnit,
        samples: 30,
      });

      const leg1Pts = sunToRingCurve.getPoints(28);
      const leg2Pts = moonToRingCurve.getPoints(28).reverse();
      const mergedPts = warpCurveIfTrilobe([...leg1Pts, ...leg2Pts.slice(1)]);
      const redCausticCurve = new THREE.CatmullRomCurve3(mergedPts, false, 'centripetal', 0.5);

      const tubeRadius = eclipseState.lunarKind === 'TOTAL' ? 0.022 : 0.014;
      lightBendingGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(redCausticCurve, 56, tubeRadius, 8, false),
          new THREE.MeshBasicMaterial({
            color: eclipseState.lunarKind === 'TOTAL' ? 0xe11d48 : 0xfb7185,
            transparent: true,
            opacity: eclipseState.lunarKind === 'TOTAL' ? 0.84 : 0.58,
          })
        )
      );
    }

    const throatWorld = new THREE.Vector3(
      diskCenterWorld.x,
      diskCenterWorld.y + 0.42,
      diskCenterWorld.z
    );
    const nodalIsoCurve = new THREE.CatmullRomCurve3(
      [sunOriginWorld.clone(), throatWorld, moonWorldPos.clone()],
      false,
      'centripetal',
      0.5
    );
    const nodalIsoLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(nodalIsoCurve.getPoints(44)),
      new THREE.LineDashedMaterial({
        color: 0xf43f5e,
        dashSize: 0.2,
        gapSize: 0.14,
        transparent: true,
        opacity: 0.72,
      })
    );
    nodalIsoLine.computeLineDistances();
    lightBendingGroup.add(nodalIsoLine);

    if (showPlanetLabels) {
      const lunarLabelText =
        eclipseState.lunarKind === 'TOTAL'
          ? 'KRWAWY KSIĘŻYC · KAUSTYKA TORUSA'
          : eclipseState.lunarKind === 'PARTIAL'
            ? `ZAĆMIENIE CZĘŚCIOWE ☽ (${Math.round(Math.max(0, lunarShadow.umbralMagnitude) * 100)}%)`
            : 'PÓŁCIEŃ WĘZŁOWY ☽';
      const lunarBadge = createCompactNameSprite(lunarLabelText, '#fda4af');
      lunarBadge.position.copy(moonWorldPos).add(new THREE.Vector3(0, 0.56, 0));
      lunarBadge.scale.multiplyScalar(0.7);
      lightBendingGroup.add(lunarBadge);
    }
  }

  return eclipseState;
}
