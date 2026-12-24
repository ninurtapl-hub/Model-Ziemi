import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as THREE from 'three';
import { CelestialPosition, HouseCusp, HouseSystem } from '../typy/astrologia';
import { ScaleBenchmarkMode, computeCelestialResearchSnapshot } from '../narzedzia/obliczeniaBadawczeNieba';
import { SUB_CORE_BASE_Y } from '../narzedzia/silnikFalPoddyskowych';
import { CustomGeometryStorageState } from '../narzedzia/wlasnaGeometriaKola';
import {
  Dysk3DDrawerId, Dysk3DLayersPrefs,
  useAutostartPrefs, updateAutostartPrefs, useSmartDoubleClickHandler,
} from '../narzedzia/preferencjeAutostartu';
import {
  ClickablePlanetEntry, Disk3DSceneRig, SIMULATION_PRESETS,
  aktualizujTekstureMapyDysku3D, applyDisk3DCameraPreset, clearDisk3DLayers,
  computeCam2WheelOffset, createDisk3DSceneRig,
  disposeDisk3DSceneRig, updateDisk3DConcavity, ustawAktywnyProfilMisyDysku,
} from '../scena3d/dysk3d/wspolneDysku3D';
import {
  applyLockedCam2ViewToObserver,
  computeDisk3DFrame,
} from '../scena3d/dysk3d/obliczKlatkeDysku3D';
import { buildZodiacAndHouses } from '../scena3d/dysk3d/budujZodiakIDomy';
import { buildZodiacConstellationBelt } from '../scena3d/dysk3d/budujPasGwiazdozbiorowZodiaku';
import { buildPlanetsAndOrbits } from '../scena3d/dysk3d/budujPlanetyIOrbity';
import { buildFortunaAndCustomChords } from '../scena3d/dysk3d/budujFortuneIWlasneCieciwy';
import { buildDiskLightOptics } from '../scena3d/dysk3d/budujOptykeSwiatlaDysku';
import { buildDualHornToruses } from '../scena3d/dysk3d/budujTorusyRogowe';
import { Disk3DDrawerOverlay, Disk3DSideIconBar, useDisk3DPlanetHeights } from '../scena3d/dysk3d/PaneleNakladekDysku3D';

export { PLANET_METADATA, STORAGE_KEY_HEIGHTS, DEFAULT_PLANET_HEIGHTS, getFunnelOrbitRadius } from '../narzedzia/wysokosciLeja';
export { SIMULATION_PRESETS };

interface CelestialSphere3DProps {
  positions: CelestialPosition[];
  cusps: HouseCusp[];
  lat: number;
  lon: number;
  currentDate: Date;
  selectedPlanetId: string | null;
  onSelectPlanet: (id: string | null) => void;
  onLocationChange?: (lat: number, lon: number, cityName: string) => void;
  planetHeights?: Record<string, number>;
  onUpdatePlanetHeight?: (id: string, newH: number) => void;
  onShiftAllHeights?: (delta: number) => void;
  onApplyHeightPreset?: (preset: 'flat' | 'stepped' | 'level5' | 'level10' | 'default') => void;
  wheelRotationOffset?: number;
  wheelOrientation?: 'ascendant' | 'natural';
  onWheelRotationChange?: (offset: number) => void;
  onCam2SyncChange?: (synced: boolean, initialOffset?: number) => void;
  onSelectEclipse?: (dateUTC: Date, lat?: number, lon?: number, locationLabel?: string) => void;
  onSwitchToEclipseSim?: () => void;
  onOpenShadowExperiments?: () => void;
  houseSystem?: HouseSystem;
  showMainAxes?: boolean;
  showCrossedChords?: boolean;
  onToggleCrossedChords?: (next?: boolean) => void;
  customGeometry?: CustomGeometryStorageState;
  isMobileLayout?: boolean;
}

const _cam3FollowDelta = new THREE.Vector3();

export const CelestialSphere3D: React.FC<CelestialSphere3DProps> = (props) => {
  const {
    positions, cusps, lat, lon, currentDate, selectedPlanetId, onSelectPlanet,
    wheelRotationOffset = 0, wheelOrientation = 'ascendant',
    onWheelRotationChange, onCam2SyncChange, onSelectEclipse, onSwitchToEclipseSim,
    onOpenShadowExperiments, houseSystem = 'placidus',
    showCrossedChords, onToggleCrossedChords, customGeometry,
    isMobileLayout = false,
  } = props;

  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<Disk3DSceneRig | null>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const lastDayNightKeyRef = useRef<string>('');
  const lastTorusesSigRef = useRef<string>('');

  const gpsWorldPosRef = useRef(new THREE.Vector3(0, 0, 0));
  const subCoreTargetRef = useRef(new THREE.Vector3(0, SUB_CORE_BASE_Y, 0));
  const shaftAxisUnitRef = useRef(new THREE.Vector3(0, 1, 0));
  const horoscopeTiltQuatRef = useRef(new THREE.Quaternion());
  const mcFloorDirRef = useRef(new THREE.Vector3(1, 0, 0));
  const latestAnglesRef = useRef({ mcLon: 0, ascLon: 0 });

  const wheelOrientationRef = useRef(wheelOrientation);
  wheelOrientationRef.current = wheelOrientation;
  const wheelRotationOffsetRef = useRef(wheelRotationOffset);
  wheelRotationOffsetRef.current = wheelRotationOffset;
  const onWheelRotationChangeRef = useRef(onWheelRotationChange);
  onWheelRotationChangeRef.current = onWheelRotationChange;
  const onCam2SyncChangeRef = useRef(onCam2SyncChange);
  onCam2SyncChangeRef.current = onCam2SyncChange;

  const autostartPrefs = useAutostartPrefs();
  const handleSmartClick = useSmartDoubleClickHandler();
  const activeAutostartLayers = isMobileLayout
    ? autostartPrefs.mobileDysk3dLayers
    : autostartPrefs.dysk3dLayers;

  const [activeDrawer, setActiveDrawer] = useState<Dysk3DDrawerId>(() => autostartPrefs.dysk3dDrawer);
  const concavityMultiplier = 1.0;
  const [showFourthPoint, setShowFourthPoint] = useState(true);
  const [showSubDiskBeam, setShowSubDiskBeam] = useState(true);
  const [scaleMode, setScaleMode] = useState<ScaleBenchmarkMode>('gleason40k');
  const [activeCameraPreset, setActiveCameraPreset] = useState<'1' | '2' | '3'>(() => autostartPrefs.dysk3dCamera);
  const activeCameraPresetRef = useRef<'1' | '2' | '3'>(autostartPrefs.dysk3dCamera);

  const [layers, setLayers] = useState<Dysk3DLayersPrefs>(() => ({
    ...activeAutostartLayers,
    intersectionConstruction: showCrossedChords ?? activeAutostartLayers.intersectionConstruction,
  }));

  useEffect(() => {
    if (typeof showCrossedChords === 'boolean') {
      setLayers((prev) =>
        prev.intersectionConstruction === showCrossedChords
          ? prev
          : { ...prev, intersectionConstruction: showCrossedChords }
      );
    }
  }, [showCrossedChords]);

  const { planetHeights } = useDisk3DPlanetHeights(
    positions,
    props.planetHeights,
    props.onUpdatePlanetHeight,
    props.onShiftAllHeights,
    props.onApplyHeightPreset
  );

  const researchSnapshot = useMemo(
    () => (activeDrawer === 'badania'
      ? computeCelestialResearchSnapshot(positions, lat, lon, planetHeights, scaleMode, currentDate)
      : null),
    [activeDrawer, positions, lat, lon, planetHeights, scaleMode, currentDate]
  );

  const raycaster = useRef(new THREE.Raycaster());
  const mouseVec = useRef(new THREE.Vector2());
  const clickablePlanets = useRef<ClickablePlanetEntry[]>([]);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);

  // Inicjalizacja WebGL, pętli renderowania oraz śledzenia Kamer 2 i 3
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    ustawAktywnyProfilMisyDysku(layers.profilMisyApoloniusza !== false);
    const rig = createDisk3DSceneRig(container, concavityMultiplier);
    aktualizujTekstureMapyDysku3D(rig, layers.zlotaSiatkaMapyPhi !== false);
    rigRef.current = rig;

    const animate = () => {
      animFrameIdRef.current = requestAnimationFrame(animate);
      if (activeCameraPresetRef.current === '3') {
        _cam3FollowDelta.subVectors(subCoreTargetRef.current, rig.controls.target);
        if (_cam3FollowDelta.lengthSq() > 1e-12) {
          rig.camera.position.add(_cam3FollowDelta);
          rig.controls.target.copy(subCoreTargetRef.current);
        }
      }
      rig.controls.update();
      if (activeCameraPresetRef.current === '2') {
        applyLockedCam2ViewToObserver(
          rig.camera,
          rig.controls,
          latestAnglesRef.current.ascLon,
          wheelOrientationRef.current,
          wheelRotationOffsetRef.current,
          undefined,
          shaftAxisUnitRef.current,
          gpsWorldPosRef.current,
          horoscopeTiltQuatRef.current
        );
      }
      rig.renderer.render(rig.scene, rig.camera);
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      rig.camera.aspect = w / h;
      if (activeCameraPresetRef.current === '2') {
        applyLockedCam2ViewToObserver(
          rig.camera,
          rig.controls,
          latestAnglesRef.current.ascLon,
          wheelOrientationRef.current,
          wheelRotationOffsetRef.current,
          undefined,
          shaftAxisUnitRef.current,
          gpsWorldPosRef.current,
          horoscopeTiltQuatRef.current
        );
      } else {
        rig.camera.updateProjectionMatrix();
      }
      rig.renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
      disposeDisk3DSceneRig(rig, container);
      rigRef.current = null;
    };
  }, []);

  const czyMisaApoloniusza = layers.profilMisyApoloniusza !== false;
  const czyZlotaSiatkaMapyPhi = layers.zlotaSiatkaMapyPhi !== false;

  useEffect(() => {
    ustawAktywnyProfilMisyDysku(czyMisaApoloniusza);
    const rig = rigRef.current;
    if (!rig) return;
    aktualizujTekstureMapyDysku3D(rig, czyZlotaSiatkaMapyPhi);
    updateDisk3DConcavity(
      rig.topMesh,
      rig.dayNightOverlayMesh,
      rig.innerRimMesh,
      rig.atmosphereGlowRig,
      concavityMultiplier,
      czyMisaApoloniusza,
      rig.sideMesh
    );
  }, [concavityMultiplier, czyMisaApoloniusza, czyZlotaSiatkaMapyPhi]);

  // Przebudowa niezależnych modułów sceny przestrzennej (src/scena3d/dysk3d/)
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;

    ustawAktywnyProfilMisyDysku(czyMisaApoloniusza);
    aktualizujTekstureMapyDysku3D(rig, czyZlotaSiatkaMapyPhi);

    const trilobeReuleauxMode = Boolean(layers.trilobeReuleauxMode);
    const frame = computeDisk3DFrame({
      earthDiskGroup: rig.earthDiskGroup, locationMarker: rig.locationMarker,
      positions, lat, lon, currentDate, concavityMultiplier, polarCentered: true,
      trilobeReuleauxMode,
      useGoldenPhiRadialMetric: czyZlotaSiatkaMapyPhi,
    });

    const isCam2TorusFree = activeCameraPreset === '2';
    const torusesSig = isCam2TorusFree
      ? 'cam2-free'
      : [
          frame.diskRotY.toFixed(5),
          frame.tiltQuat.x.toFixed(5),
          frame.tiltQuat.y.toFixed(5),
          frame.tiltQuat.z.toFixed(5),
          frame.tiltQuat.w.toFixed(5),
          frame.horoscopeTiltQuat.x.toFixed(5),
          frame.horoscopeTiltQuat.y.toFixed(5),
          frame.horoscopeTiltQuat.z.toFixed(5),
          frame.horoscopeTiltQuat.w.toFixed(5),
          frame.kerrHelicalTwistRad.toFixed(5),
          layers.kerrToroidBubble ? 1 : 0,
          layers.houseLunes ? 1 : 0,
          layers.threeToruses ? 1 : 0,
          layers.mainAxes ? 1 : 0,
          layers.goldenIntertropicalTorus ? 1 : 0,
          layers.goldenHorizonTorus ? 1 : 0,
          trilobeReuleauxMode ? 1 : 0,
          layers.outerErgosphere ? 1 : 0,
          layers.spindleShell ? 1 : 0,
          layers.planetLabels ? 1 : 0,
          layers.solidAscTorus !== false ? 1 : 0,
          layers.solidVertexTorus !== false ? 1 : 0,
          layers.solidMcIcHyperbola !== false ? 1 : 0,
          layers.polarColorDonuts !== false ? 1 : 0,
          czyMisaApoloniusza ? 1 : 0,
          czyZlotaSiatkaMapyPhi ? 1 : 0,
        ].join('|');
    const reuseThreeToruses = lastTorusesSigRef.current === torusesSig;
    lastTorusesSigRef.current = torusesSig;

    clearDisk3DLayers(rig, reuseThreeToruses);
    clickablePlanets.current = [];

    // Stacjonarna płaszczyzna bezwładności (y = 0) z obracającym się dobowo dyskiem Ziemi,
    // trzema nienaruszonymi bryłami pola w (0, 0, 0) oraz żyroskopem trzech współosiowych kół ekliptyki
    rig.worldRoot.position.set(0, 0, 0);
    rig.worldRoot.updateMatrixWorld(true);

    latestAnglesRef.current = { mcLon: frame.mcLonVal, ascLon: frame.ascLonVal };
    gpsWorldPosRef.current.set(0, 0, 0);
    mcFloorDirRef.current.copy(frame.mcFloorDirXZ);
    // Kamera 2 umieszcza ognisko na symetrycznie pochylonej osi obserwatora u_obs (kolimacja Scheimpfluga):
    shaftAxisUnitRef.current.copy(frame.observerAxisUnit);
    horoscopeTiltQuatRef.current.copy(frame.horoscopeTiltQuat);

    if (activeCameraPresetRef.current === '2') {
      applyLockedCam2ViewToObserver(
        rig.camera,
        rig.controls,
        latestAnglesRef.current.ascLon,
        wheelOrientationRef.current,
        wheelRotationOffsetRef.current,
        undefined,
        shaftAxisUnitRef.current,
        gpsWorldPosRef.current,
        horoscopeTiltQuatRef.current
      );
    }

    buildZodiacAndHouses({
      zodiacRingGroup: rig.zodiacRingGroup, astrolabeGroup: rig.astrolabeGroup,
      frame, positions, cusps, houseSystem, selectedPlanetId, activeCameraPreset,
      maxAnisotropy: rig.renderer.capabilities.getMaxAnisotropy() ?? 8,
      clickablePlanets: clickablePlanets.current,
      showZodiacRing: layers.zodiacRing, showOrbitRings: layers.orbitRings,
      showAxisAngles: layers.axisAngles, showHouseLunes: layers.houseLunes,
      showHouseDegreeDial: layers.planetLabels,
      showSpindleShell: activeCameraPreset === '2' ? false : layers.spindleShell,
      showOuterErgosphere: activeCameraPreset === '2' ? false : layers.outerErgosphere,
      showIntersectionConstruction: layers.intersectionConstruction,
      showMainAxes: layers.mainAxes, showPlanetLabels: layers.planetLabels,
      showMilkyWayRing: layers.milkyWayRing,
      trilobeReuleauxMode,
    });

    if (layers.zodiacConstellationBelt) {
      rig.astrolabeGroup.add(
        buildZodiacConstellationBelt({
          tiltQuat: frame.tiltQuat,
          horoscopeTiltQuat: frame.horoscopeTiltQuat,
          currentDate,
          maxAnisotropy: rig.renderer.capabilities.getMaxAnisotropy() ?? 8,
        })
      );
    }

    const planetsResult = buildPlanetsAndOrbits({
      funnelOrbitsGroup: rig.funnelOrbitsGroup, planetsGroup: rig.planetsGroup,
      sunLight: rig.sunLight, frame, positions, cusps, currentDate, selectedPlanetId,
      concavityMultiplier, planetHeights, clickablePlanets: clickablePlanets.current,
      showOrbitRings: layers.orbitRings, showEpsilonCircle: layers.epsilonCircle,
      showAsteroidBelts: layers.asteroidBelts, showPlanets: layers.planets,
      showPlanetLabels: layers.planetLabels, showUpperWankelTrace: layers.upperWankelTrace,
      showOuterRetrogradeLoops: layers.outerRetrogradeLoops,
      showSubDiskEngine: layers.subDiskEngine, showMoonProjectionBeam: layers.moonProjectionBeam,
    });

    subCoreTargetRef.current.copy(planetsResult.subCoreCenter).add(rig.worldRoot.position);

    buildFortunaAndCustomChords({
      astrolabeGroup: rig.astrolabeGroup, frame, positions, selectedPlanetId,
      showIntersectionConstruction: layers.intersectionConstruction,
      showFourthPoint, showSubDiskBeam, showPlanetLabels: layers.planetLabels,
      customGeometry, planetsResult, clickablePlanets: clickablePlanets.current,
    });

    buildDiskLightOptics({
      earthDiskGroup: rig.earthDiskGroup, diskTerminatorGroup: rig.diskTerminatorGroup,
      lightBendingGroup: rig.lightBendingGroup, dayNightOverlayMesh: rig.dayNightOverlayMesh,
      atmosphereGlowRig: rig.atmosphereGlowRig, dayNightCanvas: rig.dayNightCanvas,
      dayNightTexture: rig.dayNightTexture, lastDayNightKeyRef, frame, positions, currentDate, lon,
      concavityMultiplier, showLightBendingOptics: layers.lightBendingOptics,
      showOzonosphere: layers.ozonosphere, showDiskReferenceLines: layers.diskReferenceLines,
      showPlanetLabels: layers.planetLabels,
      showPolarSightlines: false,
      showMilkyWayRing: layers.milkyWayRing,
      showNasaMoonShadowCone: layers.nasaMoonShadowCone,
      showNasaSunBeams: layers.nasaSunBeams,
      trilobeReuleauxMode,
      useGoldenPhiRadialMetric: czyZlotaSiatkaMapyPhi,
      selectedPlanetId,
      planetsResult,
    });

    // Kamera 2 (rzut płaskiego kosmogramu): bryły pola (torusy, hiperbola, ergosfera, bańka) są automatycznie
    // wyłączane, żeby domy i osie były wyraźnie widoczne. Osie i domy rysują się niezależnie (buildZodiacAndHouses).
    if (!isCam2TorusFree && !reuseThreeToruses) buildDualHornToruses({
      threeTorusesGroup: rig.threeTorusesGroup,
      diskCenterXZ: frame.diskCenterXZ,
      diskRotY: frame.diskRotY,
      tiltQuat: frame.tiltQuat,
      horoscopeTiltQuat: frame.horoscopeTiltQuat,
      kerrLobePhaseRad: frame.kerrLobePhaseRad,
      kerrHelicalTwistRad: frame.kerrHelicalTwistRad,
      // Eliminacja nakładania się dwóch wrzecion: gdy aktywne są żebra 12 domów (layers.houseLunes),
      // nie dublujemy pionowej siatki wrzeciona pola:
      showDielectricSpindle: layers.kerrToroidBubble && !layers.houseLunes,
      showOrbitRings: false,
      showMagneticDiskTorus: layers.threeToruses,
      showMainAxes: layers.mainAxes,
      showGoldenIntertropicalTorus: layers.goldenIntertropicalTorus,
      showGoldenPhiArchitecture: layers.goldenHorizonTorus,
      trilobeReuleauxMode,
      showKerrToroidBubble: layers.kerrToroidBubble,
      showOuterErgosphere: layers.outerErgosphere,
      showSpindleShell: layers.spindleShell,
      showPlanetLabels: layers.planetLabels,
      showSolidAscTorus: layers.solidAscTorus !== false,
      showSolidVertexTorus: layers.solidVertexTorus !== false,
      showSolidMcIcHyperbola: layers.solidMcIcHyperbola !== false,
      showPolarColorDonuts: layers.polarColorDonuts !== false,
    });
  }, [
    positions, cusps, lat, lon, currentDate, selectedPlanetId, concavityMultiplier,
    planetHeights, layers, activeCameraPreset, wheelOrientation, wheelRotationOffset,
    houseSystem, showFourthPoint, showSubDiskBeam, customGeometry,
  ]);

  const setCameraView = (view: '1' | '2' | '3') => {
    const rig = rigRef.current;
    if (!rig) return;
    setActiveCameraPreset(view);
    activeCameraPresetRef.current = view;
    if (view === '2') {
      wheelRotationOffsetRef.current = computeCam2WheelOffset(
        latestAnglesRef.current.mcLon,
        latestAnglesRef.current.ascLon,
        wheelOrientationRef.current
      );
    }
    applyDisk3DCameraPreset({
      view, rig, shaftAxisUnit: shaftAxisUnitRef.current, gpsWorldPos: gpsWorldPosRef.current,
      horoscopeTiltQuat: horoscopeTiltQuatRef.current,
      mcFloorDir: mcFloorDirRef.current, subCoreTarget: subCoreTargetRef.current,
      mcLon: latestAnglesRef.current.mcLon, ascLon: latestAnglesRef.current.ascLon,
      wheelOrientation: wheelOrientationRef.current,
      wheelRotationOffset: wheelRotationOffsetRef.current,
      onCam2SyncChange: onCam2SyncChangeRef.current,
      onWheelRotationChange: onWheelRotationChangeRef.current,
    });
  };

  useEffect(() => {
    if (autostartPrefs.dysk3dCamera === '2' || autostartPrefs.dysk3dCamera === '3') {
      const startCam = autostartPrefs.dysk3dCamera;
      const id = window.setTimeout(() => setCameraView(startCam), 60);
      return () => window.clearTimeout(id);
    }
  }, []);

  const handleCameraPress = (camNum: '1' | '2' | '3', label: string) => {
    handleSmartClick(
      `dysk-cam-${camNum}`,
      () => setCameraView(camNum),
      () => {
        setCameraView(camNum);
        const resetToDefault = autostartPrefs.dysk3dCamera === camNum && (camNum === '2' || camNum === '3');
        const nextCam = resetToDefault ? '1' : camNum;
        if (resetToDefault) setCameraView('1');
        updateAutostartPrefs((prev) => ({ ...prev, dysk3dCamera: nextCam }), { label, enabled: !resetToDefault });
      }
    );
  };

  const handleLayerPress = (layerKey: keyof Dysk3DLayersPrefs, label: string) => {
    handleSmartClick(
      `dysk-layer-${layerKey}`,
      () => {
        setLayers((prev) => {
          const next = !prev[layerKey];
          if (layerKey === 'intersectionConstruction') onToggleCrossedChords?.(next);
          return { ...prev, [layerKey]: next };
        });
      },
      () => {
        const nextAuto = !activeAutostartLayers[layerKey];
        if (layerKey === 'intersectionConstruction') onToggleCrossedChords?.(nextAuto);
        setLayers((prev) => ({ ...prev, [layerKey]: nextAuto }));
        updateAutostartPrefs(
          (prev) =>
            isMobileLayout
              ? {
                  ...prev,
                  mobileDysk3dLayers: { ...prev.mobileDysk3dLayers, [layerKey]: nextAuto },
                }
              : {
                  ...prev,
                  dysk3dLayers: { ...prev.dysk3dLayers, [layerKey]: nextAuto },
                },
          { label, enabled: nextAuto }
        );
      }
    );
  };

  const handleDrawerPress = (drawerId: Exclude<Dysk3DDrawerId, null>, label: string) => {
    handleSmartClick(
      `dysk-drawer-${drawerId}`,
      () => setActiveDrawer((prev) => (prev === drawerId ? null : drawerId)),
      () => {
        const alreadyPinned = autostartPrefs.dysk3dDrawer === drawerId;
        const nextDrawer: Dysk3DDrawerId = alreadyPinned ? null : drawerId;
        setActiveDrawer(nextDrawer);
        updateAutostartPrefs((prev) => ({ ...prev, dysk3dDrawer: nextDrawer }), { label, enabled: !alreadyPinned });
      }
    );
  };

  const handleSelectEclipseFromDrawer = useMemo(() => {
    if (!onSelectEclipse) return undefined;
    return (dateUTC: Date, eLat?: number, eLon?: number, locationLabel?: string) => {
      setLayers((prev) => (prev.lightBendingOptics ? prev : { ...prev, lightBendingOptics: true }));
      onSelectEclipse(dateUTC, eLat, eLon, locationLabel);
    };
  }, [onSelectEclipse]);

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerDownPosRef.current;
    pointerDownPosRef.current = null;
    if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 5) return;

    const container = mountRef.current;
    const camera = rigRef.current?.camera;
    if (!container || !camera) return;
    const rect = container.getBoundingClientRect();
    mouseVec.current.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.current.setFromCamera(mouseVec.current, camera);
    const hits = raycaster.current.intersectObjects(clickablePlanets.current.map((cp) => cp.mesh), true);
    if (hits.length > 0) {
      const topObj = hits[0].object;
      const found = clickablePlanets.current.find((cp) => cp.mesh === topObj || cp.mesh.children.includes(topObj));
      if (found) return onSelectPlanet(selectedPlanetId === found.id ? null : found.id);
    }
    if (selectedPlanetId !== null) onSelectPlanet(null);
  };

  return (
    <div
      data-testid="spatial-disk-view"
      className="relative w-full h-full flex flex-col items-center justify-center select-none bg-[#05070a] overflow-hidden"
    >
      <div
        ref={mountRef}
        data-testid="spatial-disk-canvas"
        onPointerDown={(e) => { pointerDownPosRef.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={handlePointerUp}
        className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
      />

      <Disk3DSideIconBar
        activeCameraPreset={activeCameraPreset}
        layers={layers}
        activeDrawer={activeDrawer}
        autostartPrefs={autostartPrefs}
        autostartLayers={activeAutostartLayers}
        onCameraPress={handleCameraPress}
        onLayerPress={handleLayerPress}
        onDrawerPress={handleDrawerPress}
      />

      <Disk3DDrawerOverlay
        activeDrawer={activeDrawer} onCloseDrawer={() => setActiveDrawer(null)}
        currentDate={currentDate} onSelectEclipse={handleSelectEclipseFromDrawer}
        onJumpToDate={onSelectEclipse}
        onSwitchToEclipseSim={onSwitchToEclipseSim} researchSnapshot={researchSnapshot}
        showFourthPoint={showFourthPoint} onToggleFourthPoint={() => setShowFourthPoint((v) => !v)}
        showSubDiskBeam={showSubDiskBeam} onToggleSubDiskBeam={() => setShowSubDiskBeam((v) => !v)}
        showDiskReferenceLines={layers.diskReferenceLines}
        onToggleDiskReferenceLines={() =>
          setLayers((prev) => ({ ...prev, diskReferenceLines: !prev.diskReferenceLines }))
        }
        scaleMode={scaleMode} onChangeScaleMode={setScaleMode}
        onEnsureFortunaVisible={() => {
          setLayers((prev) => ({ ...prev, intersectionConstruction: true }));
          onToggleCrossedChords?.(true);
        }}
        onOpenShadowExperiments={onOpenShadowExperiments}
      />
    </div>
  );
};
