import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowLeftRight,
  Compass,
  Crosshair,
  Disc,
  Eye,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Wind,
  X,
} from 'lucide-react';
import { calculateAstrologyData } from '../../narzedzia/rachubaKosmogramu';
import { isDe440KernelReady, subscribeDe440Kernel } from '../../astronomia/jadroDe440';
import { ensureAllSpecKernelsLoaded } from '../../astronomia/silnikEfemeryd';
import {
  DualPolarLayersPrefs,
  useAutostartPrefs,
  updateAutostartPrefs,
  useSmartDoubleClickHandler,
} from '../../narzedzia/preferencjeAutostartu';
import { AutostartCornerPin } from '../../komponenty/GornyPasekNawigacji';
import {
  findAdjacentLunarEclipses,
  findAdjacentSolarEclipses,
} from '../../komponenty/CyfrowyZegarSloneczny';
import { MobileBottomLeftDock } from '../../komponenty/MobilnyDolnyLewyDok';
import { GREEN_TORUS_MAJOR_R, GREEN_TORUS_TUBE_R } from '../../narzedzia/wysokosciLeja';
import { ERGO3_CONFIG } from '../../narzedzia/odwzorowanieTrojdzielneKerra';
import {
  ClickablePlanetEntry,
  Disk3DSceneRig,
  clearDisk3DLayers,
  createDisk3DSceneRig,
  disposeDisk3DSceneRig,
  loadSavedPlanetHeights,
} from '../../scena3d/dysk3d/wspolneDysku3D';
import { computeDisk3DFrame } from '../../scena3d/dysk3d/obliczKlatkeDysku3D';
import { buildZodiacAndHouses } from '../../scena3d/dysk3d/budujZodiakIDomy';
import { buildPlanetsAndOrbits } from '../../scena3d/dysk3d/budujPlanetyIOrbity';
import { buildFortunaAndCustomChords } from '../../scena3d/dysk3d/budujFortuneIWlasneCieciwy';
import { buildDiskLightOptics } from '../../scena3d/dysk3d/budujOptykeSwiatlaDysku';
import { buildDualHornToruses } from '../../scena3d/dysk3d/budujTorusyRogowe';

export interface DualPolarHornTorusViewProps {
  currentDate: Date;
  setCurrentDate: React.Dispatch<React.SetStateAction<Date>>;
  isSimulating: boolean;
  setIsSimulating: React.Dispatch<React.SetStateAction<boolean>>;
  simSpeed: number;
  setSimSpeed: React.Dispatch<React.SetStateAction<number>>;
  simDirection?: 1 | -1;
  setSimDirection?: React.Dispatch<React.SetStateAction<1 | -1>>;
  isRealTimeLive: boolean;
  setIsRealTimeLive: React.Dispatch<React.SetStateAction<boolean>>;
}

// Ogólny układ współosiowy bez punktu obserwatora (oś symetrii zawsze w Biegunie Północnym 0,0,0)
const COAXIAL_LAT = 90.0;
const COAXIAL_LON = 0.0;

const OBSERVER_DEPENDENT_IDS = new Set(['Asc', 'MC', 'Vertex', 'Fortuna', 'Spirit']);

const FLOW_PARTICLES_TURQUOISE = 48;
const FLOW_PARTICLES_ERGO = 56;

const MIN_SIM_SPEED_MIN_S = 1;
const MAX_SIM_SPEED_MIN_S = 43200;
const LOG_SPEED_RATIO = Math.log(MAX_SIM_SPEED_MIN_S / MIN_SIM_SPEED_MIN_S);

function speedToSliderPos(speedMinPerSec: number): number {
  const clamped = Math.max(MIN_SIM_SPEED_MIN_S, Math.min(MAX_SIM_SPEED_MIN_S, speedMinPerSec));
  return Math.round((Math.log(clamped / MIN_SIM_SPEED_MIN_S) / LOG_SPEED_RATIO) * 1000);
}

function sliderPosToSpeed(pos: number): number {
  const t = Math.max(0, Math.min(1, pos / 1000));
  const raw = MIN_SIM_SPEED_MIN_S * Math.exp(t * LOG_SPEED_RATIO);
  if (raw < 10) return Math.round(raw * 2) / 2;
  if (raw < 60) return Math.round(raw);
  if (raw < 360) return Math.round(raw / 5) * 5;
  if (raw < 1440) return Math.round(raw / 30) * 30;
  if (raw < 7200) return Math.round(raw / 120) * 120;
  return Math.round(raw / 720) * 720;
}

function formatSimSpeedPl(speedMinPerSec: number, direction: 1 | -1): string {
  const prefix = direction < 0 ? '−' : '';
  if (speedMinPerSec < 60) {
    const val = Number.isInteger(speedMinPerSec)
      ? `${speedMinPerSec}`
      : speedMinPerSec.toFixed(1).replace('.', ',');
    return `${prefix}${val} min/s`;
  }
  if (speedMinPerSec < 1440) {
    const hours = speedMinPerSec / 60;
    const rounded = Math.round(hours * 10) / 10;
    const val = Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1).replace('.', ',');
    return `${prefix}${val} godz/s`;
  }
  const days = speedMinPerSec / 1440;
  const rounded = Math.round(days * 10) / 10;
  const val = Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1).replace('.', ',');
  const unit = rounded === 1 ? 'dzień/s' : Number.isInteger(rounded) ? 'dni/s' : 'dnia/s';
  return `${prefix}${val} ${unit}`;
}

function toDateTimeLocalString(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(
    d.getUTCHours()
  )}:${pad(d.getUTCMinutes())}`;
}

function applyClippingToGroupMaterials(
  root: THREE.Object3D | null,
  clipPlane: THREE.Plane | null
): void {
  if (!root) return;
  const planes = clipPlane ? [clipPlane] : null;
  root.traverse((obj: any) => {
    if (!obj?.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m: any) => {
      if (!m || m.userData?.sharedCache || m.map?.userData?.sharedCache) return;
      m.clippingPlanes = planes;
      m.clipShadows = Boolean(clipPlane);
      m.needsUpdate = true;
    });
  });
}

const _flowDummy = new THREE.Object3D();

export const DualPolarHornTorusView: React.FC<DualPolarHornTorusViewProps> = ({
  currentDate,
  setCurrentDate,
  isSimulating,
  setIsSimulating,
  simSpeed,
  setSimSpeed,
  simDirection = 1,
  setSimDirection,
  setIsRealTimeLive,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<Disk3DSceneRig | null>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const lastDayNightKeyRef = useRef<string>('');

  const flowParticlesGroupRef = useRef<THREE.Group | null>(null);
  const northFlowGroupRef = useRef<THREE.Group | null>(null);
  const ergoFlowGroupRef = useRef<THREE.Group | null>(null);
  const northFlowInstRef = useRef<THREE.InstancedMesh | null>(null);
  const ergoFlowInstRef = useRef<THREE.InstancedMesh | null>(null);

  // Normalna płaszczyzny przekroju 180°: (0, 0, -1) ucina przednią połowę (z > 0), zostawiając wnętrze otwarte dla kamery z +Z
  const cutPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 0, -1), 0));

  const autostartPrefs = useAutostartPrefs();
  const handleSmartClick = useSmartDoubleClickHandler();

  const [selectedPlanetId, setSelectedPlanetId] = useState<string | null>(null);
  const [planetHeights, setPlanetHeights] = useState<Record<string, number>>(() =>
    loadSavedPlanetHeights()
  );

  useEffect(() => {
    setPlanetHeights(loadSavedPlanetHeights());
  }, []);

  const [activeCameraPreset, setActiveCameraPreset] = useState<'1' | '2' | '3'>('1');

  const [showCrossSection, setShowCrossSection] = useState<boolean>(false);
  const showCrossSectionRef = useRef<boolean>(false);
  showCrossSectionRef.current = showCrossSection;

  const [flipCutSide, setFlipCutSide] = useState<boolean>(false);
  const flipCutSideRef = useRef<boolean>(false);
  flipCutSideRef.current = flipCutSide;

  const [northOpacity, setNorthOpacity] = useState<number>(0.22);
  const [southOpacity, setSouthOpacity] = useState<number>(0.18);
  const [showSettingsDrawer, setShowSettingsDrawer] = useState<boolean>(false);

  const [layers, setLayers] = useState<DualPolarLayersPrefs>(() => ({
    ...autostartPrefs.dualPolarLayers,
  }));

  const layersRef = useRef(layers);
  layersRef.current = layers;

  const isSimulatingRef = useRef(isSimulating);
  isSimulatingRef.current = isSimulating;

  const simDirectionRef = useRef<1 | -1>(simDirection);
  simDirectionRef.current = simDirection;

  const simSpeedRef = useRef(simSpeed);
  simSpeedRef.current = simSpeed;

  const [de440Tick, setDe440Tick] = useState<number>(() => (isDe440KernelReady() ? 1 : 0));
  useEffect(() => {
    void ensureAllSpecKernelsLoaded();
    return subscribeDe440Kernel(() => setDe440Tick((v) => v + 1));
  }, []);

  const astroData = useMemo(() => {
    void de440Tick;
    const pad = (n: number) => String(n).padStart(2, '0');
    const dateStr = `${currentDate.getUTCFullYear()}-${pad(currentDate.getUTCMonth() + 1)}-${pad(
      currentDate.getUTCDate()
    )}`;
    const timeStr = `${pad(currentDate.getUTCHours())}:${pad(currentDate.getUTCMinutes())}`;
    return calculateAstrologyData(
      currentDate,
      COAXIAL_LAT,
      COAXIAL_LON,
      planetHeights,
      dateStr,
      timeStr,
      'placidus',
      1.0
    );
  }, [currentDate, planetHeights, de440Tick]);

  // Odfiltrowanie punktów zależnych od lokalnego obserwatora — czysty model ogólny układu
  const generalPositions = useMemo(
    () => astroData.positions.filter((p) => !OBSERVER_DEPENDENT_IDS.has(p.id)),
    [astroData.positions]
  );

  const raycaster = useRef(new THREE.Raycaster());
  const mouseVec = useRef(new THREE.Vector2());
  const clickablePlanets = useRef<ClickablePlanetEntry[]>([]);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);

  const applyCoaxialSideCamera = (view: '1' | '2' | '3', flipSide = flipCutSideRef.current) => {
    const rig = rigRef.current;
    if (!rig) return;
    setActiveCameraPreset(view);
    const { camera, controls } = rig;
    controls.enabled = true;
    controls.enableRotate = true;
    controls.enablePan = true;
    controls.enableZoom = true;

    const sideSign = flipSide ? -1 : 1;
    if (view === '1') {
      camera.up.set(0, 1, 0);
      controls.target.set(0, 0, 0);
      camera.position.set(0, 13.5, sideSign * 52.0);
    } else if (view === '2') {
      camera.up.set(0, 1, 0);
      controls.target.set(0, 0, 0);
      camera.position.set(0, 1.2, sideSign * 52.0);
    } else {
      camera.up.set(0, 0, -1);
      controls.target.set(0, 0, 0);
      camera.position.set(0, 68.0, 0.001);
    }
    controls.update();
  };

  // Inicjalizacja wspólnego kontekstu 3D oraz animowanych strug przepływu
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const rig = createDisk3DSceneRig(container, 1.0);
    rig.renderer.localClippingEnabled = true;
    rig.locationMarker.visible = false;
    rig.camera.up.set(0, 1, 0);
    rig.controls.target.set(0, 0, 0);
    rig.camera.position.set(0, 13.5, 52.0);
    rig.controls.update();
    rigRef.current = rig;

    const flowParticlesGroup = new THREE.Group();
    rig.worldRoot.add(flowParticlesGroup);
    flowParticlesGroupRef.current = flowParticlesGroup;

    const northFlowGroup = new THREE.Group();
    const ergoFlowGroup = new THREE.Group();
    flowParticlesGroup.add(northFlowGroup, ergoFlowGroup);
    northFlowGroupRef.current = northFlowGroup;
    ergoFlowGroupRef.current = ergoFlowGroup;

    const pGeo = new THREE.SphereGeometry(0.12, 10, 10);
    const northFlowMat = new THREE.MeshBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.88,
    });
    const northFlowInst = new THREE.InstancedMesh(
      pGeo,
      northFlowMat,
      FLOW_PARTICLES_TURQUOISE
    );
    northFlowGroup.add(northFlowInst);
    northFlowInstRef.current = northFlowInst;

    const ergoFlowMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.82,
    });
    const ergoFlowInst = new THREE.InstancedMesh(pGeo, ergoFlowMat, FLOW_PARTICLES_ERGO);
    ergoFlowGroup.add(ergoFlowInst);
    ergoFlowInstRef.current = ergoFlowInst;

    let flowPhaseSec = 0;
    let lastTs = performance.now();

    const animate = () => {
      animFrameIdRef.current = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const curLayers = layersRef.current;
      const showFlow = curLayers.showIonosphereAndFlow;
      northFlowInst.visible = showFlow && curLayers.showNorthTorus;
      ergoFlowInst.visible = showFlow && curLayers.showOuterErgosphere;

      if (showFlow) {
        const speedMul = isSimulatingRef.current
          ? (0.55 + Math.log10(Math.max(1, simSpeedRef.current)) * 0.25) *
            simDirectionRef.current
          : 0.45;
        flowPhaseSec += dt * speedMul;

        if (northFlowInst.visible) {
          for (let i = 0; i < FLOW_PARTICLES_TURQUOISE; i++) {
            const lane = i % 12;
            const phase = (((i / FLOW_PARTICLES_TURQUOISE + flowPhaseSec * 0.16) % 1) + 1) % 1;
            const v = Math.PI - phase * Math.PI * 2;
            const u = (lane / 12) * Math.PI * 2 + phase * 0.45;
            const rH = GREEN_TORUS_MAJOR_R + GREEN_TORUS_TUBE_R * Math.cos(v);
            const py = GREEN_TORUS_TUBE_R * Math.sin(v);
            _flowDummy.position.set(rH * Math.cos(u), py, -rH * Math.sin(u));
            _flowDummy.scale.setScalar(0.75 + 0.45 * Math.sin(phase * Math.PI));
            _flowDummy.updateMatrix();
            northFlowInst.setMatrixAt(i, _flowDummy.matrix);
          }
          northFlowInst.instanceMatrix.needsUpdate = true;
        }

        if (ergoFlowInst.visible) {
          const betaSpan = ERGO3_CONFIG.crossAlpha * 0.92;
          for (let i = 0; i < FLOW_PARTICLES_ERGO; i++) {
            const lane = i % 14;
            const phase = (((i / FLOW_PARTICLES_ERGO + flowPhaseSec * 0.11) % 1) + 1) % 1;
            const beta = -betaSpan + phase * 2 * betaSpan;
            const u = (lane / 14) * Math.PI * 2 + phase * 0.28;
            const rH = ERGO3_CONFIG.rc + ERGO3_CONFIG.rTube * Math.cos(beta);
            const py = ERGO3_CONFIG.rTube * Math.sin(beta);
            _flowDummy.position.set(rH * Math.cos(u), py, -rH * Math.sin(u));
            _flowDummy.scale.setScalar(1.35 + 0.65 * Math.sin(phase * Math.PI));
            _flowDummy.updateMatrix();
            ergoFlowInst.setMatrixAt(i, _flowDummy.matrix);
          }
          ergoFlowInst.instanceMatrix.needsUpdate = true;
        }
      }

      rig.controls.update();
      rig.renderer.render(rig.scene, rig.camera);
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      rig.camera.aspect = w / h;
      rig.camera.updateProjectionMatrix();
      rig.renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
      disposeDisk3DSceneRig(rig, container);
      rigRef.current = null;
      flowParticlesGroupRef.current = null;
      northFlowGroupRef.current = null;
      ergoFlowGroupRef.current = null;
      northFlowInstRef.current = null;
      ergoFlowInstRef.current = null;
    };
  }, []);

  // Odbudowa ogólnego współosiowego modelu z boku (siatki torusów zamiast linii domów i bez punktu obserwatora)
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    clearDisk3DLayers(rig);
    clickablePlanets.current = [];

    const trilobeReuleauxMode = false;
    const frame = computeDisk3DFrame({
      earthDiskGroup: rig.earthDiskGroup,
      locationMarker: rig.locationMarker,
      positions: generalPositions,
      lat: COAXIAL_LAT,
      lon: COAXIAL_LON,
      currentDate,
      concavityMultiplier: 1.0,
      polarCentered: true,
      trilobeReuleauxMode,
    });
    rig.locationMarker.visible = false;

    rig.worldRoot.position.set(0, 0, 0);
    rig.worldRoot.updateMatrixWorld(true);

    if (northFlowGroupRef.current) {
      northFlowGroupRef.current.position.copy(frame.diskCenterXZ);
      northFlowGroupRef.current.rotation.set(0, frame.diskRotY, 0);
    }
    if (ergoFlowGroupRef.current) {
      ergoFlowGroupRef.current.position.set(0, 0, 0);
      ergoFlowGroupRef.current.rotation.set(0, frame.diskRotY, 0);
    }

    buildZodiacAndHouses({
      zodiacRingGroup: rig.zodiacRingGroup,
      astrolabeGroup: rig.astrolabeGroup,
      frame,
      positions: generalPositions,
      cusps: [],
      houseSystem: 'placidus',
      selectedPlanetId,
      activeCameraPreset,
      maxAnisotropy: rig.renderer.capabilities.getMaxAnisotropy() ?? 8,
      clickablePlanets: clickablePlanets.current,
      showZodiacRing: layers.showHoroscopeRing,
      showOrbitRings: layers.showOrbitRings,
      showAxisAngles: false,
      showHouseLunes: false,
      showHouseDegreeDial: layers.showPlanetLabels,
      showSpindleShell: layers.showSpindleShell,
      showOuterErgosphere: layers.showOuterErgosphere,
      showIntersectionConstruction: false,
      showMainAxes: false,
      showPlanetLabels: layers.showPlanetLabels,
      trilobeReuleauxMode,
    });

    const planetsResult = buildPlanetsAndOrbits({
      funnelOrbitsGroup: rig.funnelOrbitsGroup,
      planetsGroup: rig.planetsGroup,
      sunLight: rig.sunLight,
      frame,
      positions: generalPositions,
      cusps: [],
      currentDate,
      selectedPlanetId,
      concavityMultiplier: 1.0,
      planetHeights,
      clickablePlanets: clickablePlanets.current,
      showOrbitRings: layers.showOrbitRings,
      showEpsilonCircle: layers.showOuterSpindlePlanets,
      showAsteroidBelts: layers.showOuterSpindlePlanets,
      showPlanets: layers.showOuterSpindlePlanets,
      showPlanetLabels: layers.showPlanetLabels,
      showUpperWankelTrace: layers.showOuterRetrogradeLoops,
      showOuterRetrogradeLoops: layers.showOuterRetrogradeLoops,
      showSubDiskEngine: layers.showOuterSpindlePlanets,
      showMoonProjectionBeam: layers.showMoonBeam,
    });

    buildFortunaAndCustomChords({
      astrolabeGroup: rig.astrolabeGroup,
      frame,
      positions: generalPositions,
      selectedPlanetId,
      showIntersectionConstruction: false,
      showFourthPoint: false,
      showSubDiskBeam: layers.showOuterSpindlePlanets,
      showPlanetLabels: layers.showPlanetLabels,
      planetsResult,
      clickablePlanets: clickablePlanets.current,
    });

    buildDiskLightOptics({
      earthDiskGroup: rig.earthDiskGroup,
      diskTerminatorGroup: rig.diskTerminatorGroup,
      lightBendingGroup: rig.lightBendingGroup,
      dayNightOverlayMesh: rig.dayNightOverlayMesh,
      atmosphereGlowRig: rig.atmosphereGlowRig,
      dayNightCanvas: rig.dayNightCanvas,
      dayNightTexture: rig.dayNightTexture,
      lastDayNightKeyRef,
      frame,
      positions: generalPositions,
      currentDate,
      lon: COAXIAL_LON,
      concavityMultiplier: 1.0,
      showLightBendingOptics: layers.showLightAndTerminator,
      showOzonosphere: layers.showIonosphereAndFlow,
      showDiskReferenceLines: layers.showDiskReferenceLines,
      showPlanetLabels: layers.showPlanetLabels,
      showPolarSightlines: false,
      showMilkyWayRing: layers.showMilkyWayRing,
      showObserverTargetRay: false,
      trilobeReuleauxMode,
      planetsResult,
    });

    const turquoiseOpacityScale = THREE.MathUtils.clamp(northOpacity / 0.22, 0.2, 2.2);
    const kerrErgoOpacityScale = THREE.MathUtils.clamp(southOpacity / 0.18, 0.2, 2.5);

    buildDualHornToruses({
      threeTorusesGroup: rig.threeTorusesGroup,
      diskCenterXZ: frame.diskCenterXZ,
      diskRotY: frame.diskRotY,
      tiltQuat: frame.tiltQuat,
      kerrLobePhaseRad: frame.kerrLobePhaseRad,
      kerrHelicalTwistRad: frame.kerrHelicalTwistRad,
      showDielectricSpindle: layers.showDielectricSpindle,
      showOrbitRings: layers.showOrbitRings,
      showMagneticDiskTorus: layers.showNorthTorus,
      showGoldenIntertropicalTorus: layers.showGoldenIntertropicalTorus,
      showGoldenPhiArchitecture: layers.showGoldenIntertropicalTorus,
      trilobeReuleauxMode,
      showKerrToroidBubble: layers.showKerrToroidBubble,
      showOuterErgosphere: layers.showOuterErgosphere,
      showSpindleShell: layers.showSpindleShell,
      showToroidalGrid: true,
      showPlanetLabels: layers.showPlanetLabels,
      turquoiseOpacityScale,
      kerrErgoOpacityScale,
    });

    const activeClipPlane = showCrossSectionRef.current ? cutPlaneRef.current : null;
    applyClippingToGroupMaterials(rig.threeTorusesGroup, activeClipPlane);
    applyClippingToGroupMaterials(flowParticlesGroupRef.current, activeClipPlane);
  }, [
    generalPositions,
    currentDate,
    selectedPlanetId,
    planetHeights,
    layers,
    activeCameraPreset,
    northOpacity,
    southOpacity,
  ]);

  // Przekrój 180° — odcięcie przedniej połowy względem bieżącej strony kamery
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    cutPlaneRef.current.set(new THREE.Vector3(0, 0, flipCutSide ? 1 : -1), 0);
    const activeClipPlane = showCrossSection ? cutPlaneRef.current : null;
    applyClippingToGroupMaterials(rig.threeTorusesGroup, activeClipPlane);
    applyClippingToGroupMaterials(flowParticlesGroupRef.current, activeClipPlane);
  }, [showCrossSection, flipCutSide]);

  const toggleLayerWithAutostart = (key: keyof DualPolarLayersPrefs, label: string) => {
    handleSmartClick(
      `dual-polar-${key}`,
      () =>
        setLayers((prev) => ({
          ...prev,
          [key]: !prev[key],
        })),
      () => {
        const nextAuto = !autostartPrefs.dualPolarLayers[key];
        setLayers((prev) => ({
          ...prev,
          [key]: nextAuto,
        }));
        updateAutostartPrefs(
          (prev) => ({
            ...prev,
            dualPolarLayers: {
              ...prev.dualPolarLayers,
              [key]: nextAuto,
            },
          }),
          { label: `Torus: ${label}`, enabled: nextAuto }
        );
      }
    );
  };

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
    const hits = raycaster.current.intersectObjects(
      clickablePlanets.current.map((cp) => cp.mesh),
      true
    );
    if (hits.length > 0) {
      const topObj = hits[0].object;
      const found = clickablePlanets.current.find(
        (cp) => cp.mesh === topObj || cp.mesh.children.includes(topObj)
      );
      if (found) {
        setSelectedPlanetId(selectedPlanetId === found.id ? null : found.id);
        return;
      }
    }
    if (selectedPlanetId !== null) setSelectedPlanetId(null);
  };

  return (
    <div
      data-testid="dual-polar-torus-view"
      className="relative flex-1 w-full h-full overflow-hidden bg-[#05070b] select-none"
    >
      {/* OGÓLNA SCENA TORUSÓW Z BOKU — współosiowy obrót dysku z siatkami torusów, bez punktu obserwatora i linii domów */}
      <div
        ref={mountRef}
        data-testid="dual-polar-torus-canvas"
        onPointerDown={(e) => {
          pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={handlePointerUp}
        className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
      />

      {/* PIONOWY PASEK IKON (komputer: po prawej; telefon: wyciągany z dołu po lewej w górę) */}
      <MobileBottomLeftDock
        desktopContainerClassName="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 max-h-[calc(100%-0.75rem)] overflow-y-auto no-scrollbar"
        panelClassName="flex flex-col items-center gap-0.5 sm:gap-1 bg-slate-950/90 border border-slate-800/80 p-1 rounded-xl shadow-2xl backdrop-blur-md"
        triggerTestId="dual-polar-mobile-menu-trigger"
        mobilePanelTestId="dual-polar-mobile-bottom-left-menu"
        ariaLabel="Menu warstw torusa"
      >
        {/* 1. Odtwarzanie / Wstrzymanie czasu */}
        <button
          type="button"
          data-testid="dual-polar-play-pause"
          aria-pressed={isSimulating}
          onClick={() => {
            setIsRealTimeLive(false);
            setIsSimulating((v) => !v);
          }}
          title={isSimulating ? 'Zatrzymaj ruch układu' : 'Uruchom ruch układu'}
          className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            isSimulating
              ? 'bg-amber-500/25 border-amber-400 text-amber-300 shadow-sm'
              : 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300 hover:bg-emerald-500/30'
          }`}
        >
          {isSimulating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>

        <div className="w-4 h-px bg-slate-800 my-0.5 shrink-0" />

        {/* 2. Kamery z boku / z góry oraz Przekrój 180° */}
        {(
          [
            { id: '1' as const, title: 'Kamera 1: Widok ukośny z boku' },
            { id: '2' as const, title: 'Kamera 2: Czysty widok równikowy z boku / w przekrój' },
            { id: '3' as const, title: 'Kamera 3: Widok osiowy z góry na obrót układu' },
          ] as const
        ).map((cam) => (
          <button
            key={cam.id}
            type="button"
            data-testid={`dual-polar-camera-${cam.id}`}
            aria-pressed={activeCameraPreset === cam.id}
            onClick={() => applyCoaxialSideCamera(cam.id)}
            title={cam.title}
            className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg text-[11px] font-mono font-bold flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
              activeCameraPreset === cam.id
                ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-sm'
                : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            {cam.id}
          </button>
        ))}

        {/* Przekrój 180° */}
        <button
          type="button"
          data-testid="dual-polar-toggle-cross-section"
          aria-label="Przekrój 180°"
          aria-pressed={showCrossSection}
          onClick={() => {
            const next = !showCrossSection;
            setShowCrossSection(next);
            if (next) {
              applyCoaxialSideCamera('2', flipCutSideRef.current);
            }
          }}
          title="Przekrój 180° siatek torusów, wrzeciona, bańki Kerra i 3. Ergosfery"
          className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            showCrossSection
              ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Scissors className="w-3.5 h-3.5" />
        </button>

        <div className="w-4 h-px bg-slate-800 my-0.5 shrink-0" />

        {/* 3. Warstwy siatek torusów (z obsługą dwukliku autostartu) */}
        {/* Siatka Torusa Wrzeciona Wewnętrznego */}
        <button
          type="button"
          data-testid="dual-polar-toggle-spindle"
          aria-label="Siatka Torusa Wrzeciona Wewnętrznego"
          aria-pressed={layers.showDielectricSpindle}
          onClick={() =>
            toggleLayerWithAutostart('showDielectricSpindle', 'Siatka Torusa Wrzeciona Wewnętrznego')
          }
          title="Siatka Torusa Wrzeciona Wewnętrznego wokół Dysku Ziemi (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showDielectricSpindle
              ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showDielectricSpindle} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <path d="M12 3 C7 8, 7 16, 12 21 C17 16, 17 8, 12 3 Z" />
            <path d="M5 2.5 Q12 6.5 19 2.5" opacity="0.65" />
            <path d="M5 21.5 Q12 17.5 19 21.5" opacity="0.65" />
            <line x1="12" y1="2" x2="12" y2="22" opacity="0.55" />
          </svg>
        </button>

        {/* Siatka Torusa Środkowej Bańki Kerra */}
        <button
          type="button"
          data-testid="dual-polar-toggle-kerr-bubble"
          aria-label="Siatka Torusa Środkowej Bańki Kerra"
          aria-pressed={layers.showKerrToroidBubble}
          onClick={() =>
            toggleLayerWithAutostart(
              'showKerrToroidBubble',
              'Siatka Torusa Środkowej Bańki Kerra'
            )
          }
          title="Siatka Torusa Środkowej Bańki Kerra (poziom Koła Horoskopu 23,44°) (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showKerrToroidBubble
              ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showKerrToroidBubble} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <path d="M12 3.2 C16.5 3.2, 20.6 7.8, 19.6 13.5 C18.8 18.2, 15.6 20.4, 12 20.4 C8.4 20.4, 5.2 18.2, 4.4 13.5 C3.4 7.8, 7.5 3.2, 12 3.2 Z" />
            <path d="M12 7.2 C13.8 9.8, 13.8 14.2, 12 16.8 C10.2 14.2, 10.2 9.8, 12 7.2 Z" opacity="0.7" />
          </svg>
        </button>

        {/* 3. Kopuła — Siatka Torusa Ergosfery i 2. Wrzeciono */}
        <button
          type="button"
          data-testid="dual-polar-toggle-outer-ergosphere"
          aria-label="3. Kopuła Ergosfery"
          aria-pressed={layers.showOuterErgosphere}
          onClick={() =>
            toggleLayerWithAutostart(
              'showOuterErgosphere',
              '3. Kopuła — Siatka Torusa Ergosfery i 2. Wrzeciono'
            )
          }
          title="3. Kopuła — Siatka Torusa Ergosfery (34,70) i 2. Wrzeciono na Kole Podbiegunowym Południowym (66,56° Pd.) (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showOuterErgosphere
              ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showOuterErgosphere} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <circle cx="9.2" cy="12" r="6.8" />
            <circle cx="14.8" cy="12" r="6.8" />
          </svg>
        </button>

        {/* Torus Turkusowy */}
        <button
          type="button"
          data-testid="dual-polar-toggle-turquoise-torus"
          aria-label="Torus Turkusowy"
          aria-pressed={layers.showNorthTorus}
          onClick={() => toggleLayerWithAutostart('showNorthTorus', 'Torus Turkusowy')}
          title="Torus Turkusowy (4,25 × 4,25) obracający się współosiowo z Dyskiem Ziemi (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showNorthTorus
              ? 'bg-teal-500/25 border-teal-400 text-teal-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showNorthTorus} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <ellipse cx="12" cy="12" rx="9.5" ry="6.5" />
            <path d="M7.8 11.2 C9.6 13.6, 14.4 13.6, 16.2 11.2" />
            <path d="M9.4 12.2 C10.8 10.7, 13.2 10.7, 14.6 12.2" />
            <ellipse cx="12" cy="12" rx="4.2" ry="6.5" opacity="0.55" />
          </svg>
        </button>

        {/* Opcjonalny Układ Złotego Podziału (φ) */}
        <button
          type="button"
          data-testid="dual-polar-toggle-golden-intertropical-torus"
          aria-label="Układ Złotego Podziału (φ)"
          aria-pressed={layers.showGoldenIntertropicalTorus}
          onClick={() =>
            toggleLayerWithAutostart(
              'showGoldenIntertropicalTorus',
              'Układ Złotego Podziału (φ), Serce Ziemi i Hiperboloida'
            )
          }
          title="Układ Złotego Podziału (φ): Centralny Torus Rogowy (0↔66,56°Pd.), Donaty Biegunowe (66,56°Pn./Pd.), Serce Ziemi i Hiperboloida Wheelera (b/a = φ³) (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showGoldenIntertropicalTorus
              ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin
            active={autostartPrefs.dualPolarLayers.showGoldenIntertropicalTorus}
          />
          <span className="text-[11px] font-serif font-bold leading-none">φ</span>
        </button>

        {/* Pas Drogi Mlecznej na 3. Ergosferze */}
        <button
          type="button"
          data-testid="dual-polar-toggle-milky-way-ring"
          aria-label="Pierścień Drogi Mlecznej"
          aria-pressed={layers.showMilkyWayRing}
          onClick={() => toggleLayerWithAutostart('showMilkyWayRing', 'Pierścień Drogi Mlecznej')}
          title="Pas Drogi Mlecznej (60° do Zodiaku) na 3. Ergosferze (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showMilkyWayRing
              ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showMilkyWayRing} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <ellipse cx="12" cy="12" rx="10" ry="4.4" transform="rotate(-32 12 12)" />
            <line x1="4" y1="16.8" x2="20" y2="7.2" strokeDasharray="2 2" opacity="0.7" />
            <circle cx="8" cy="18.5" r="1.1" fill="currentColor" />
          </svg>
        </button>

        {/* Optyka Dnia/Nocy i terminatory */}
        <button
          type="button"
          data-testid="dual-polar-toggle-light-terminator"
          aria-label="Światło Dnia i Nocy"
          aria-pressed={layers.showLightAndTerminator}
          onClick={() =>
            toggleLayerWithAutostart('showLightAndTerminator', 'Optyka Dnia/Nocy i terminatory')
          }
          title="Plama dnia i nocy, terminatory oraz stożek zaćmień na dysku Ziemi (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showLightAndTerminator
              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showLightAndTerminator} />
          <Eye className="w-3.5 h-3.5" />
        </button>

        {/* Opcjonalne linie zwrotników, równika i progów Księżyca na dysku */}
        <button
          type="button"
          data-testid="dual-polar-toggle-disk-ref-lines"
          aria-label="Linie zwrotników, równika i progów Księżyca"
          aria-pressed={layers.showDiskReferenceLines}
          onClick={() =>
            toggleLayerWithAutostart(
              'showDiskReferenceLines',
              'Linie zwrotników, równika i progów Księżyca'
            )
          }
          title="Pomocnicze okręgi równika, zwrotników, kół podbiegunowych oraz przerywanych progów postojów Księżyca na tarczy dysku (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showDiskReferenceLines
              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showDiskReferenceLines} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <circle cx="12" cy="12" r="9" strokeDasharray="2.2 2" />
            <circle cx="12" cy="12" r="5.8" />
            <circle cx="12" cy="12" r="2.6" strokeDasharray="1.8 1.8" />
          </svg>
        </button>

        {/* Strugi przepływu i Ozonosfera */}
        <button
          type="button"
          data-testid="dual-polar-toggle-ionosphere-flow"
          aria-label="Strugi i Ozonosfera"
          aria-pressed={layers.showIonosphereAndFlow}
          onClick={() =>
            toggleLayerWithAutostart('showIonosphereAndFlow', 'Strugi przepływu i Ozonosfera')
          }
          title="Animowane strugi przepływu w torusach oraz powłoka ozonosfery (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showIonosphereAndFlow
              ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showIonosphereAndFlow} />
          <Wind className="w-3.5 h-3.5" />
        </button>

        {/* Planety, Słońce, Księżyc, Pasy Planetoid i Serce Ziemi */}
        <button
          type="button"
          data-testid="dual-polar-toggle-outer-planets"
          aria-label="Planety i Lej"
          aria-pressed={layers.showOuterSpindlePlanets}
          onClick={() =>
            toggleLayerWithAutostart('showOuterSpindlePlanets', 'Planety, Lej i Serce Ziemi')
          }
          title="Słońce, Księżyc, planety wewnętrzne i zewnętrzne, Pasy Planetoid oraz Serce Ziemi pod dyskiem (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showOuterSpindlePlanets
              ? 'bg-violet-500/25 border-violet-400 text-violet-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showOuterSpindlePlanets} />
          <Orbit className="w-3.5 h-3.5" />
        </button>

        {/* Stożkowy Lej Orbit */}
        <button
          type="button"
          data-testid="dual-polar-toggle-orbit-rings"
          aria-label="Stożkowy Lej Orbit"
          aria-pressed={layers.showOrbitRings}
          onClick={() => toggleLayerWithAutostart('showOrbitRings', 'Stożkowy Lej Orbit')}
          title="Stożkowy kielich i lej orbit planet zewnętrznych (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showOrbitRings
              ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showOrbitRings} />
          <Disc className="w-3.5 h-3.5" />
        </button>

        {/* Pętle Retrogradacji i wstęga Wankla/Wenus */}
        <button
          type="button"
          data-testid="dual-polar-toggle-retrograde-loops"
          aria-label="Pętle Retrogradacji"
          aria-pressed={layers.showOuterRetrogradeLoops}
          onClick={() =>
            toggleLayerWithAutostart('showOuterRetrogradeLoops', 'Pętle Retrogradacji')
          }
          title="Pętle retrogradacji planet zewnętrznych oraz górna wstęga Wankla Merkurego i rozeta Wenus (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showOuterRetrogradeLoops
              ? 'bg-rose-500/25 border-rose-400 text-rose-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showOuterRetrogradeLoops} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <path d="M3 17 C8 16, 14 7, 11 5 C8 3, 8 13, 21 8" />
            <circle cx="10.5" cy="6.2" r="1.5" fill="currentColor" />
          </svg>
        </button>

        {/* Wiązka projekcyjna Księżyca pod dysk */}
        <button
          type="button"
          data-testid="dual-polar-toggle-moon-beam"
          aria-label="Wiązka Księżyca"
          aria-pressed={layers.showMoonBeam}
          onClick={() => toggleLayerWithAutostart('showMoonBeam', 'Wiązka Księżyca')}
          title="Wiązka projekcyjna Księżyca pod dysk (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showMoonBeam
              ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showMoonBeam} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <circle cx="17.5" cy="5.5" r="2.5" />
            <circle cx="6.5" cy="18.5" r="2.5" opacity="0.55" />
            <line x1="15.5" y1="7.8" x2="8.5" y2="16.2" strokeDasharray="2.2 2" />
            <ellipse cx="12" cy="12" rx="8.5" ry="2.2" opacity="0.55" />
          </svg>
        </button>

        {/* Koło Horoskopu (23,44°) */}
        <button
          type="button"
          data-testid="dual-polar-toggle-horoscope-ring"
          aria-label="Koło Horoskopu 23,44°"
          aria-pressed={layers.showHoroscopeRing}
          onClick={() => toggleLayerWithAutostart('showHoroscopeRing', 'Koło Horoskopu 23,44°')}
          title="Nachylone o 23,44° Koło Horoskopu 24,225 (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showHoroscopeRing
              ? 'bg-amber-500/20 border-amber-400/70 text-amber-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showHoroscopeRing} />
          <Compass className="w-3.5 h-3.5" />
        </button>

        {/* Błony wrzeciona i torusów */}
        <button
          type="button"
          data-testid="dual-polar-toggle-spindle-shell"
          aria-label="Błony Wrzeciona i Torusów"
          aria-pressed={layers.showSpindleShell}
          onClick={() =>
            toggleLayerWithAutostart('showSpindleShell', 'Błony Wrzeciona i Torusów')
          }
          title="Półprzezroczyste błony wrzeciona i powłok torusów (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showSpindleShell
              ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showSpindleShell} />
          <Crosshair className="w-3.5 h-3.5" />
        </button>

        {/* Etykiety (Aa) */}
        <button
          type="button"
          data-testid="dual-polar-toggle-planet-labels"
          aria-label="Etykiety obiektów (Aa)"
          aria-pressed={layers.showPlanetLabels}
          onClick={() => toggleLayerWithAutostart('showPlanetLabels', 'Etykiety obiektów (Aa)')}
          title="Etykiety obiektów Aa (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg text-[10px] font-mono font-bold flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            layers.showPlanetLabels
              ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.dualPolarLayers.showPlanetLabels} />
          <span>Aa</span>
        </button>

        <div className="w-4 h-px bg-slate-800 my-0.5 shrink-0" />

        {/* 4. Szuflada ustawień */}
        <button
          type="button"
          data-testid="dual-polar-settings-toggle"
          aria-pressed={showSettingsDrawer}
          onClick={() => setShowSettingsDrawer((v) => !v)}
          title="Ustawienia wyrazistości siatek torusów, czasu i prędkości ruchu"
          className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
            showSettingsDrawer
              ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 shadow-sm'
              : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </MobileBottomLeftDock>

      {/* WYSUWANA PRAWA SZUFLADA USTAWIEŃ */}
      {showSettingsDrawer && (
        <div className="absolute inset-x-2 bottom-12 lg:inset-x-auto lg:right-12 lg:top-1/2 lg:bottom-auto lg:-translate-y-1/2 z-20 lg:w-72 max-h-[82%] lg:max-h-[88%] overflow-y-auto bg-slate-950/95 border border-slate-800 rounded-xl p-3 shadow-2xl backdrop-blur-md space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
              Parametry Układu Torusów
            </span>
            <button
              type="button"
              aria-label="Zamknij panel"
              onClick={() => setShowSettingsDrawer(false)}
              className="text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Wyrazistość siatki torusów */}
          <div className="space-y-2">
            <div>
              <div className="flex justify-between text-[10px] font-mono text-teal-300 mb-0.5">
                <span>Wyrazistość Torusa Turkusowego:</span>
                <span>{Math.round(northOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.06"
                max="0.48"
                step="0.02"
                value={northOpacity}
                onChange={(e) => setNorthOpacity(parseFloat(e.target.value))}
                className="w-full accent-teal-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-[10px] font-mono text-amber-300 mb-0.5">
                <span>Wyrazistość Siatki Bańki i Ergosfery:</span>
                <span>{Math.round(southOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.06"
                max="0.45"
                step="0.02"
                value={southOpacity}
                onChange={(e) => setSouthOpacity(parseFloat(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>
          </div>

          {/* Czas i szybkie pory roku */}
          <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
            <span className="text-[10px] font-semibold uppercase text-slate-400 block">
              Czas uniwersalny i pora roku:
            </span>
            <input
              type="datetime-local"
              value={toDateTimeLocalString(currentDate)}
              onChange={(e) => {
                if (!e.target.value) return;
                const parsed = new Date(`${e.target.value}:00Z`);
                if (!Number.isNaN(parsed.getTime())) {
                  setIsRealTimeLive(false);
                  setCurrentDate(parsed);
                }
              }}
              className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-slate-200 focus:outline-none focus:border-sky-500"
            />
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => {
                  setIsRealTimeLive(false);
                  setCurrentDate(new Date(Date.UTC(currentDate.getUTCFullYear(), 5, 21, 10, 0)));
                }}
                className="py-1 px-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[10px] font-semibold cursor-pointer"
              >
                Lato
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsRealTimeLive(false);
                  setCurrentDate(new Date(Date.UTC(currentDate.getUTCFullYear(), 2, 20, 10, 0)));
                }}
                className="py-1 px-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[10px] font-semibold cursor-pointer"
              >
                Równonoc
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsRealTimeLive(false);
                  setCurrentDate(new Date(Date.UTC(currentDate.getUTCFullYear(), 11, 21, 10, 0)));
                }}
                className="py-1 px-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-[10px] font-semibold cursor-pointer"
              >
                Zima
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1 pt-1">
              <button
                type="button"
                onClick={() => {
                  const target = findAdjacentSolarEclipses(currentDate).prev;
                  if (target) {
                    setIsSimulating(false);
                    setIsRealTimeLive(false);
                    setCurrentDate(target.utcDate);
                  }
                }}
                className="py-1 px-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[10px] font-semibold cursor-pointer"
                title="Skocz do poprzedniego zaćmienia Słońca"
              >
                ◄ Zaćmienie ☀
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = findAdjacentSolarEclipses(currentDate).next;
                  if (target) {
                    setIsSimulating(false);
                    setIsRealTimeLive(false);
                    setCurrentDate(target.utcDate);
                  }
                }}
                className="py-1 px-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[10px] font-semibold cursor-pointer"
                title="Skocz do następnego zaćmienia Słońca"
              >
                Zaćmienie ☀ ►
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = findAdjacentLunarEclipses(currentDate).prev;
                  if (target) {
                    setIsSimulating(false);
                    setIsRealTimeLive(false);
                    setCurrentDate(target.utcDate);
                  }
                }}
                className="py-1 px-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 text-[10px] font-semibold cursor-pointer"
                title="Skocz do poprzedniego zaćmienia Księżyca"
              >
                ◄ Zaćmienie ☽
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = findAdjacentLunarEclipses(currentDate).next;
                  if (target) {
                    setIsSimulating(false);
                    setIsRealTimeLive(false);
                    setCurrentDate(target.utcDate);
                  }
                }}
                className="py-1 px-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 text-[10px] font-semibold cursor-pointer"
                title="Skocz do następnego zaćmienia Księżyca"
              >
                Zaćmienie ☽ ►
              </button>
            </div>
          </div>

          {/* Prędkość ruchu wizualnego */}
          <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-slate-400">Prędkość ruchu:</span>
              <span className="text-sky-300 font-bold">
                {formatSimSpeedPl(simSpeed, simDirection)}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1000}
              step={1}
              value={speedToSliderPos(simSpeed)}
              onChange={(e) => setSimSpeed(sliderPosToSpeed(Number(e.target.value)))}
              className="w-full accent-sky-400 cursor-pointer"
            />
            <div className="flex items-center flex-wrap gap-1 pt-0.5">
              {setSimDirection && (
                <button
                  type="button"
                  onClick={() => setSimDirection((d) => (d === 1 ? -1 : 1))}
                  className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  <span>Kierunek: {simDirection === 1 ? 'Naprzód' : 'Wstecz'}</span>
                </button>
              )}
              {showCrossSection && (
                <button
                  type="button"
                  data-testid="dual-polar-flip-cut"
                  onClick={() => {
                    const nextFlip = !flipCutSide;
                    setFlipCutSide(nextFlip);
                    applyCoaxialSideCamera('2', nextFlip);
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-semibold text-sky-300 cursor-pointer"
                >
                  Odwróć przekrój
                </button>
              )}
              <button
                type="button"
                data-testid="dual-polar-restore-defaults"
                onClick={() => {
                  setShowCrossSection(false);
                  setFlipCutSide(false);
                  setNorthOpacity(0.22);
                  setSouthOpacity(0.18);
                  applyCoaxialSideCamera('1', false);
                }}
                className="ml-auto px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer"
                title="Przywróć domyślne parametry"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Przywróć</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
