import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  BookOpen,
  Compass,
  Eye,
  Globe,
  Lock,
  Magnet,
  Moon,
  Ruler,
  Search,
  SlidersHorizontal,
  Sun,
  Unlock,
} from 'lucide-react';
import {
  EARTH_MESOSPHERE_NEL_HEIGHT_KM,
  EARTH_POLAR_SCALE,
  EARTH_RADIUS_KM,
  EphemerisSnapshot,
  MOON_RADIUS_KM,
  OsculatingOrbitElements,
  SUN_RADIUS_KM,
  geodeticLatLonToEllipsoidEr,
} from '../../astronomia/efemerydy';
import {
  FullEclipseGlobeEnvelopeData,
  populateEclipseGlobeEnvelopeGroup,
} from './obwiedniaZacmieniaNaGlobie';
import {
  DEFAULT_SOLAR_GROUP_VISIBILITY,
  EvaluatedSolarBodyState,
  SOLAR_SYSTEM_31_CATALOG,
  SolarBodyGroupVisibility,
  createSolarSystem31Rig,
} from './planetyIPasyUkladuSlonecznego';
import { createEarthTextures } from '../../scena3d/teksturyGlobuZiemi';
import { createMoonTextures } from '../../scena3d/teksturyKsiezyca';
import { createEarthEclipseShaderMaterial } from './programyCieniowania/cieniowanieZacmieniaZiemi';
import {
  ATMO_SHELL_RADIUS_ER,
  createAtmosphereShaderMaterial,
} from './programyCieniowania/cieniowanieAtmosfery';
import { buildConcentricGyroZodiacBand } from '../../scena3d/dysk3d/budujZodiakIDomy';
import {
  ccwVecXZ,
  clearGroup,
  createCompactNameSprite,
  createRadialHouseDegreeBadge,
  getCCWAngle,
} from '../../scena3d/dysk3d/wspolneDysku3D';
import { ZODIAC_SIGNS } from '../../narzedzia/rachubaKosmogramu';
import { MobileBottomLeftDock } from '../../komponenty/MobilnyDolnyLewyDok';
import {
  EclipseLayersPrefs,
  useAutostartPrefs,
  updateAutostartPrefs,
  useSmartDoubleClickHandler,
} from '../../narzedzia/preferencjeAutostartu';
import {
  HERALD_SREDNIA_SCIANA_KM,
  UGIECIE_2X_0KM_CZERWIEN_MIN,
  UGIECIE_2X_10KM_MIEDZ_MIN,
  UGIECIE_2X_20KM_OZON_MIN,
  UGIECIE_2X_30KM_OZON_MIN,
} from '../../narzedzia/optykaTuleiZacmienia';
import {
  obliczTelemetrieMagnetosfery,
  utworzMagnetosfereILodMezosfery3D,
} from './magnetosferaILodMezosfery3D';
import { AutostartCornerPin } from '../../komponenty/GornyPasekNawigacji';

export type CameraFocusMode =
  | 'EARTH_SHADOW'
  | 'MOON_ECLIPSE'
  | 'EARTH_MOON_SYSTEM'
  | 'SOLAR_SYSTEM'
  | 'OBSERVER_MOON';

export type NasaRightDrawerId =
  | 'solar-catalog'
  | 'lunar-catalog'
  | 'planets-31'
  | 'patches'
  | 'ephemeris'
  | null;

export interface ViewportVisibilityConfig {
  showShadowCones3D: boolean;
  showMoonShadow: boolean;
  showEarthShadow: boolean;
  showBeamsFromSun: boolean;
  showIsoContours: boolean;
  showCentralPath: boolean;
  showLunarNodes: boolean;
  showAtmosphere: boolean;
  showMagnetosphere: boolean;
  showGraticule: boolean;
  showClouds: boolean;
  showOrbitsAndLabels: boolean;
  showLabels: boolean;
  showLilith: boolean;
  showCelestialSphere: boolean;
}

interface ProjectedMarker {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  ax?: number;
  ay?: number;
  align?: 'left' | 'right' | 'center';
  visible: boolean;
  color: string;
  isRetro?: boolean;
  kind: 'SUN' | 'PLANET' | 'MOON' | 'NODE' | 'SHADOW_AXIS' | 'LILITH';
}

interface ObserverMoonTelemetry {
  altDeg: number;
  azDeg: number;
  azCompassPl: string;
  phasePct: number;
  waxing: boolean;
  limbTiltFromZenithDeg: number;
  topoDistKm: number;
  angularDiamArcmin: number;
}

function azimuthToPolishCompass(azDeg: number): string {
  const dirs = ['Pn', 'Pn-Wsch', 'Wsch', 'Pd-Wsch', 'Pd', 'Pd-Zach', 'Zach', 'Pn-Zach'];
  const idx = Math.round((((azDeg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

interface SolarSystemViewportProps {
  selectedEclipseId: string;
  ephemeris: EphemerisSnapshot;
  fullEclipseEnvelope: FullEclipseGlobeEnvelopeData | null;
  cameraMode: CameraFocusMode;
  onCameraModeChange: (mode: CameraFocusMode) => void;
  visibility: ViewportVisibilityConfig;
  onToggleLayer: (key: keyof ViewportVisibilityConfig) => void;
  onSetLayer?: (key: keyof ViewportVisibilityConfig, val: boolean) => void;
  onOpenNasaModal?: () => void;
  observerLat?: number;
  observerLon?: number;
  observerCityName?: string;
  activeRightDrawer?: NasaRightDrawerId;
  onSelectRightDrawer?: (drawer: NasaRightDrawerId) => void;
  rightDrawerOverlay?: React.ReactNode;
}

export const SolarSystemViewport: React.FC<SolarSystemViewportProps> = ({
  selectedEclipseId,
  ephemeris,
  fullEclipseEnvelope,
  cameraMode,
  onCameraModeChange,
  visibility,
  onToggleLayer,
  onSetLayer,
  onOpenNasaModal,
  observerLat = 52.23,
  observerLon = 21.01,
  observerCityName = 'Warszawa',
  activeRightDrawer,
  onSelectRightDrawer,
  rightDrawerOverlay,
}) => {
  const autostartPrefs = useAutostartPrefs();
  const handleSmartClick = useSmartDoubleClickHandler();
  const mountRef = useRef<HTMLDivElement>(null);
  const [markers, setMarkers] = useState<ProjectedMarker[]>([]);
  const [cameraDistKm, setCameraDistKm] = useState<number>(22000);
  const [internalRightDrawer, setInternalRightDrawer] = useState<NasaRightDrawerId>(null);
  const effectiveRightDrawer =
    activeRightDrawer !== undefined ? activeRightDrawer : internalRightDrawer;
  const toggleRightDrawer = (target: Exclude<NasaRightDrawerId, null>) => {
    const next = effectiveRightDrawer === target ? null : target;
    if (onSelectRightDrawer) {
      onSelectRightDrawer(next);
    } else {
      setInternalRightDrawer(next);
    }
  };
  const showEphemerisDrawer = effectiveRightDrawer === 'ephemeris';
  const showPlanets31Drawer = effectiveRightDrawer === 'planets-31';

  const [solarGroupVis, setSolarGroupVis] = useState<SolarBodyGroupVisibility>(() => ({
    ...DEFAULT_SOLAR_GROUP_VISIBILITY,
  }));
  const solarGroupVisRef = useRef<SolarBodyGroupVisibility>(solarGroupVis);
  solarGroupVisRef.current = solarGroupVis;

  const [focusedSolarBodyId, setFocusedSolarBodyId] = useState<string | null>(null);
  const focusedSolarBodyIdRef = useRef<string | null>(null);
  focusedSolarBodyIdRef.current = focusedSolarBodyId;

  const [solarBodiesLive, setSolarBodiesLive] = useState<EvaluatedSolarBodyState[]>([]);
  const [solarSearchQuery, setSolarSearchQuery] = useState<string>('');
  const [solarCategoryFilter, setSolarCategoryFilter] = useState<
    'ALL' | 'MAJOR' | 'DWARF' | 'MINOR'
  >('ALL');

  const [observerTelescopeFovDeg, setObserverTelescopeFovDeg] = useState<number>(1.8);
  const observerTelescopeFovRef = useRef<number>(1.8);
  observerTelescopeFovRef.current = observerTelescopeFovDeg;

  const [observerEarthshineOn, setObserverEarthshineOn] = useState<boolean>(true);
  const observerEarthshineOnRef = useRef<boolean>(true);
  observerEarthshineOnRef.current = observerEarthshineOn;

  const [observerTelemetry, setObserverTelemetry] = useState<ObserverMoonTelemetry>({
    altDeg: 0,
    azDeg: 180,
    azCompassPl: 'Pd',
    phasePct: 50,
    waxing: true,
    limbTiltFromZenithDeg: 0,
    topoDistKm: 384400,
    angularDiamArcmin: 31.1,
  });
  const observerCoordsRef = useRef({
    lat: observerLat,
    lon: observerLon,
    cityName: observerCityName,
  });
  observerCoordsRef.current = {
    lat: observerLat,
    lon: observerLon,
    cityName: observerCityName,
  };
  const [showOrbitDimensions, setShowOrbitDimensions] = useState<boolean>(true);
  const [showNodeAngles, setShowNodeAngles] = useState<boolean>(true);
  const [showHoroscopeDials, setShowHoroscopeDials] = useState<boolean>(true);
  const showOrbitDimensionsRef = useRef<boolean>(true);
  showOrbitDimensionsRef.current = showOrbitDimensions;
  const showNodeAnglesRef = useRef<boolean>(true);
  showNodeAnglesRef.current = showNodeAngles;
  const showHoroscopeDialsRef = useRef<boolean>(true);
  showHoroscopeDialsRef.current = showHoroscopeDials;

  const handleLayerIconPress = (
    layerKey: keyof EclipseLayersPrefs,
    labelPl: string
  ) => {
    handleSmartClick(
      `nasa-layer-${layerKey}`,
      () => onToggleLayer(layerKey),
      () => {
        const nextAuto = !autostartPrefs.eclipseLayers[layerKey];
        if (onSetLayer) {
          onSetLayer(layerKey, nextAuto);
        } else {
          onToggleLayer(layerKey);
        }
        updateAutostartPrefs(
          (prev) => ({
            ...prev,
            eclipseLayers: {
              ...prev.eclipseLayers,
              [layerKey]: nextAuto,
            },
          }),
          { label: `Zaćmienia NASA: ${labelPl}`, enabled: nextAuto }
        );
      }
    );
  };

  const ephemerisRef = useRef<EphemerisSnapshot>(ephemeris);
  ephemerisRef.current = ephemeris;

  const visibilityRef = useRef<ViewportVisibilityConfig>(visibility);
  visibilityRef.current = visibility;

  const cameraModeRef = useRef<CameraFocusMode>(cameraMode);
  const prevCameraModeRef = useRef<CameraFocusMode | null>(null);
  cameraModeRef.current = cameraMode;

  const fullEclipseEnvelopeRef = useRef<FullEclipseGlobeEnvelopeData | null>(fullEclipseEnvelope);
  fullEclipseEnvelopeRef.current = fullEclipseEnvelope;

  const [lockCameraToEarth, setLockCameraToEarth] = useState<boolean>(true);
  const lockCameraToEarthRef = useRef<boolean>(true);
  lockCameraToEarthRef.current = lockCameraToEarth;

  const sceneControllersRef = useRef<{
    focusCameraOnMode: (mode: CameraFocusMode, snap: EphemerisSnapshot) => void;
    rebuildEclipseEnvelope: (env: FullEclipseGlobeEnvelopeData | null) => void;
    focusOnSolarBody: (bodyId: string | null) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      logarithmicDepthBuffer: true,
    });

    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo
      ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || ''
      : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software/i.test(rendererStr);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05070b);

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.0005,
      48000000
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxDistance = 16000000;
    controls.minDistance = 1.08;

    const handleObserverWheel = (ev: WheelEvent) => {
      if (cameraModeRef.current !== 'OBSERVER_MOON') return;
      ev.preventDefault();
      const factor = ev.deltaY > 0 ? 1.14 : 1 / 1.14;
      const nextFov = Number(
        THREE.MathUtils.clamp(observerTelescopeFovRef.current * factor, 0.55, 42.0).toFixed(2)
      );
      observerTelescopeFovRef.current = nextFov;
      setObserverTelescopeFovDeg(nextFov);
    };
    renderer.domElement.addEventListener('wheel', handleObserverWheel, { passive: false });

    const starCount = isSoftwareGl ? 2200 : 5200;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const r = 24000000;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      starPositions[i * 3 + 2] = r * Math.cos(phi);

      const tint = 0.75 + Math.random() * 0.25;
      starColors[i * 3] = tint;
      starColors[i * 3 + 1] = tint;
      starColors[i * 3 + 2] = Math.min(1, tint + 0.1);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 1.5,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    starPoints.frustumCulled = false;
    scene.add(starPoints);

    const solar31Rig = createSolarSystem31Rig(isSoftwareGl);
    scene.add(solar31Rig.rootGroup);

    const solarSystemGroup = new THREE.Group();
    solarSystemGroup.position.set(0, 0, 0);
    scene.add(solarSystemGroup);

    const sunRadiusEr = SUN_RADIUS_KM / EARTH_RADIUS_KM;
    const sunGeo = new THREE.SphereGeometry(sunRadiusEr, 64, 64);
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    solarSystemGroup.add(sunMesh);

    const sunGlowGeo = new THREE.SphereGeometry(sunRadiusEr * 1.45, 32, 32);
    const sunGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.25,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    sunMesh.add(new THREE.Mesh(sunGlowGeo, sunGlowMat));

    const buildConcentratedOrbitAngles = (count: number): Float64Array => {
      const angles = new Float64Array(count);
      for (let i = 0; i < count; i++) {
        const u = i / count;
        const s = u <= 0.5 ? u : u - 1.0;
        const warped = 0.22 * s + 0.78 * (4.0 * s * s * s);
        const ang = (warped < 0 ? warped + 1.0 : warped) * Math.PI * 2.0;
        angles[i] = i === 0 ? 0.0 : ang;
      }
      return angles;
    };

    const HELIO_ORBIT_STEPS = 1024;
    const helioOrbitAngles = buildConcentratedOrbitAngles(HELIO_ORBIT_STEPS);

    const createPreallocatedOrbitGeo = (steps: number) => {
      const geo = new THREE.BufferGeometry();
      const attr = new THREE.BufferAttribute(new Float32Array(steps * 3), 3);
      geo.setAttribute('position', attr);
      return geo;
    };

    const updateOsculatingOrbitBuffer = (
      geo: THREE.BufferGeometry,
      orb: OsculatingOrbitElements,
      angles: Float64Array,
      originOffsetKm?: THREE.Vector3
    ) => {
      const attr = geo.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const u0 = orb.currentDirEq;
      const perp = new THREE.Vector3().crossVectors(orb.orbitNormalEq, u0);
      if (perp.lengthSq() < 1e-12) {
        perp.set(0, 0, 1);
      } else {
        perp.normalize();
      }

      const ox = originOffsetKm ? originOffsetKm.x : 0.0;
      const oy = originOffsetKm ? originOffsetKm.y : 0.0;
      const oz = originOffsetKm ? originOffsetKm.z : 0.0;
      const px = orb.periapsisDirEq.x;
      const py = orb.periapsisDirEq.y;
      const pz = orb.periapsisDirEq.z;
      const pKm = orb.semiLatusKm;
      const ecc = orb.eccentricity;
      const invRe = 1.0 / EARTH_RADIUS_KM;

      for (let i = 0; i < angles.length; i++) {
        const th = angles[i];
        if (i === 0 && originOffsetKm) {
          arr[0] = 0.0;
          arr[1] = 0.0;
          arr[2] = 0.0;
          continue;
        }
        const c = Math.cos(th);
        const s = Math.sin(th);
        const dx = u0.x * c + perp.x * s;
        const dy = u0.y * c + perp.y * s;
        const dz = u0.z * c + perp.z * s;
        const cosNu = Math.max(-1.0, Math.min(1.0, dx * px + dy * py + dz * pz));
        const rKm = pKm / Math.max(0.004, 1.0 + ecc * cosNu);
        arr[i * 3] = (dx * rKm - ox) * invRe;
        arr[i * 3 + 1] = (dy * rKm - oy) * invRe;
        arr[i * 3 + 2] = (dz * rKm - oz) * invRe;
      }
      attr.needsUpdate = true;
      geo.computeBoundingSphere();
    };

    const earthOrbitGeo = createPreallocatedOrbitGeo(HELIO_ORBIT_STEPS + 1);
    const earthOrbitLine = new THREE.Line(
      earthOrbitGeo,
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
      })
    );
    earthOrbitLine.frustumCulled = false;

    const earthSystemGroup = new THREE.Group();
    const initSnap = ephemerisRef.current;
    const initEarthHelioEr = initSnap.earthHelioKm.clone().divideScalar(EARTH_RADIUS_KM);
    const initMoonRelEr = initSnap.moonGeoEqKm.clone().divideScalar(EARTH_RADIUS_KM);
    earthSystemGroup.position.copy(initEarthHelioEr);
    const prevEarthHelioEr = initEarthHelioEr.clone();
    const prevMoonWorldEr = initEarthHelioEr.clone().add(initMoonRelEr);
    const prevFocusedBodyWorldEr = new THREE.Vector3();
    let hasPrevFocusedBodyPos = false;
    scene.add(earthSystemGroup);

    earthSystemGroup.add(earthOrbitLine);
    let lastHelioOrbitJdTT = Number.NaN;
    const syncHeliocentricOrbits = (snap: EphemerisSnapshot) => {
      if (snap.jdTT === lastHelioOrbitJdTT) return;
      lastHelioOrbitJdTT = snap.jdTT;
      updateOsculatingOrbitBuffer(
        earthOrbitGeo,
        snap.earthOsculatingOrbit,
        helioOrbitAngles,
        snap.earthHelioKm
      );
      const earthAttr = earthOrbitGeo.getAttribute('position') as THREE.BufferAttribute;
      earthAttr.setXYZ(HELIO_ORBIT_STEPS, 0.0, 0.0, 0.0);
      earthAttr.needsUpdate = true;
    };
    syncHeliocentricOrbits(initSnap);

    const earthTextures = createEarthTextures();
    const earthShaderMat = createEarthEclipseShaderMaterial(
      earthTextures.dayMap,
      earthTextures.nightAndSpecMap,
      earthTextures.cloudsMap
    );

    const earthSegments = isSoftwareGl ? 64 : 128;
    const earthGeo = new THREE.SphereGeometry(1.0, earthSegments, earthSegments);
    const earthMesh = new THREE.Mesh(earthGeo, earthShaderMat);
    earthMesh.scale.set(1.0, EARTH_POLAR_SCALE, 1.0);
    earthSystemGroup.add(earthMesh);

    const atmoShaderMat = createAtmosphereShaderMaterial();
    const atmoGeo = new THREE.SphereGeometry(ATMO_SHELL_RADIUS_ER, 96, 96);
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoShaderMat);
    atmoMesh.scale.set(1.0, EARTH_POLAR_SCALE, 1.0);
    earthSystemGroup.add(atmoMesh);

    const axisPoints = [new THREE.Vector3(0, -1.35, 0), new THREE.Vector3(0, 1.35, 0)];
    const axisGeo = new THREE.BufferGeometry().setFromPoints(axisPoints);
    const axisLine = new THREE.Line(
      axisGeo,
      new THREE.LineDashedMaterial({
        color: 0x38bdf8,
        dashSize: 0.14,
        gapSize: 0.09,
        transparent: true,
        opacity: 0.5,
      })
    );
    axisLine.computeLineDistances();
    earthSystemGroup.add(axisLine);

    const eclipseEnvelopeGroup = new THREE.Group();
    earthSystemGroup.add(eclipseEnvelopeGroup);

    // Kopuła lokalnego horyzontu dla Kamery 5 (widok z oczu obserwatora na Księżyc)
    const R_OBS_SKY = 14.0;
    const observerSkyFrameGroup = new THREE.Group();
    observerSkyFrameGroup.visible = false;
    scene.add(observerSkyFrameGroup);

    const obsGroundDome = new THREE.Mesh(
      new THREE.SphereGeometry(R_OBS_SKY, 48, 20, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      new THREE.MeshBasicMaterial({
        color: 0x050b16,
        transparent: true,
        opacity: 0.34,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    observerSkyFrameGroup.add(obsGroundDome);

    const obsHorizPts: THREE.Vector3[] = [];
    for (let i = 0; i < 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      obsHorizPts.push(new THREE.Vector3(Math.cos(a) * R_OBS_SKY, 0, Math.sin(a) * R_OBS_SKY));
    }
    const obsHorizRing = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(obsHorizPts),
      new THREE.LineBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      })
    );
    observerSkyFrameGroup.add(obsHorizRing);

    for (const altDeg of [15, 30, 45, 60]) {
      const altRad = (altDeg * Math.PI) / 180;
      const rAlt = R_OBS_SKY * Math.cos(altRad);
      const yAlt = R_OBS_SKY * Math.sin(altRad);
      const ringPts: THREE.Vector3[] = [];
      for (let i = 0; i < 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        ringPts.push(new THREE.Vector3(Math.cos(a) * rAlt, yAlt, Math.sin(a) * rAlt));
      }
      observerSkyFrameGroup.add(
        new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints(ringPts),
          new THREE.LineBasicMaterial({
            color: 0x1e293b,
            transparent: true,
            opacity: 0.4,
            depthWrite: false,
          })
        )
      );
    }

    const obsCompassSpecs: Array<{ txt: string; col: string; azDeg: number }> = [
      { txt: 'Pn (0°)', col: '#f87171', azDeg: 0 },
      { txt: 'Pn-Wsch', col: '#94a3b8', azDeg: 45 },
      { txt: 'Wsch (90°)', col: '#4ade80', azDeg: 90 },
      { txt: 'Pd-Wsch', col: '#94a3b8', azDeg: 135 },
      { txt: 'Pd (180°)', col: '#fbbf24', azDeg: 180 },
      { txt: 'Pd-Zach', col: '#94a3b8', azDeg: 225 },
      { txt: 'Zach (270°)', col: '#38bdf8', azDeg: 270 },
      { txt: 'Pn-Zach', col: '#94a3b8', azDeg: 315 },
    ];
    for (const cs of obsCompassSpecs) {
      const azRad = (cs.azDeg * Math.PI) / 180;
      const sp = createCompactNameSprite(cs.txt, cs.col, false, 0.34, 24);
      sp.position.set(
        Math.sin(azRad) * R_OBS_SKY,
        0.22,
        -Math.cos(azRad) * R_OBS_SKY
      );
      observerSkyFrameGroup.add(sp);
    }

    const targetRingGeo = new THREE.RingGeometry(0.012, 0.022, 32);
    const targetRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    });
    const targetRingMesh = new THREE.Mesh(targetRingGeo, targetRingMat);
    earthSystemGroup.add(targetRingMesh);

    // Czerwona pinezka obserwatora na obracającej się elipsoidzie Ziemi
    const observerPinGroup = new THREE.Group();
    const obsPinRingGeo = new THREE.RingGeometry(0.011, 0.022, 32);
    obsPinRingGeo.rotateX(-Math.PI / 2);
    const obsPinRingMesh = new THREE.Mesh(
      obsPinRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      })
    );
    obsPinRingMesh.position.y = 0.002;
    const obsPinStemMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0042, 0.0022, 0.068, 16),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    obsPinStemMesh.position.y = 0.035;
    const obsPinHeadMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.017, 20, 16),
      new THREE.MeshBasicMaterial({ color: 0xfb7185 })
    );
    obsPinHeadMesh.position.y = 0.072;
    observerPinGroup.add(obsPinRingMesh, obsPinStemMesh, obsPinHeadMesh);
    observerPinGroup.renderOrder = 16;
    earthSystemGroup.add(observerPinGroup);

    // Opcjonalna Geocentryczna Sfera Niebieska wokół całego globu
    const R_CEL = 2.08;
    const CEL_SEGS = 128;
    const celestialSphereGroup = new THREE.Group();
    celestialSphereGroup.visible = false;
    earthSystemGroup.add(celestialSphereGroup);

    const celHorizonFrameGroup = new THREE.Group();
    celestialSphereGroup.add(celHorizonFrameGroup);

    const celUpperShellMesh = new THREE.Mesh(
      new THREE.SphereGeometry(R_CEL, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.055,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const celLowerShellMesh = new THREE.Mesh(
      new THREE.SphereGeometry(R_CEL, 48, 24, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      new THREE.MeshBasicMaterial({
        color: 0x0c4a6e,
        transparent: true,
        opacity: 0.04,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    celHorizonFrameGroup.add(celUpperShellMesh, celLowerShellMesh);

    const celHorizonDiscGeo = new THREE.RingGeometry(1.045, R_CEL, 96, 1);
    celHorizonDiscGeo.rotateX(-Math.PI / 2);
    const celHorizonDiscMesh = new THREE.Mesh(
      celHorizonDiscGeo,
      new THREE.MeshBasicMaterial({
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    celHorizonFrameGroup.add(celHorizonDiscMesh);

    const celHorizRimPts: THREE.Vector3[] = [];
    for (let i = 0; i < CEL_SEGS; i++) {
      const a = (i / CEL_SEGS) * Math.PI * 2;
      celHorizRimPts.push(new THREE.Vector3(R_CEL * Math.cos(a), 0, R_CEL * Math.sin(a)));
    }
    const celHorizonRing = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(celHorizRimPts),
      new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.94 })
    );
    celHorizonFrameGroup.add(celHorizonRing);

    const celPvUpperPts: THREE.Vector3[] = [];
    const celPvLowerPts: THREE.Vector3[] = [];
    const celMerUpperPts: THREE.Vector3[] = [];
    const celMerLowerPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 64; i++) {
      const thUp = (i / 64) * Math.PI;
      const thDown = Math.PI + (i / 64) * Math.PI;
      celPvUpperPts.push(new THREE.Vector3(R_CEL * Math.cos(thUp), R_CEL * Math.sin(thUp), 0));
      celPvLowerPts.push(new THREE.Vector3(R_CEL * Math.cos(thDown), R_CEL * Math.sin(thDown), 0));
      celMerUpperPts.push(new THREE.Vector3(0, R_CEL * Math.sin(thUp), -R_CEL * Math.cos(thUp)));
      celMerLowerPts.push(new THREE.Vector3(0, R_CEL * Math.sin(thDown), -R_CEL * Math.cos(thDown)));
    }
    const celZenithNadirLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -R_CEL, 0),
        new THREE.Vector3(0, R_CEL, 0),
      ]),
      new THREE.LineDashedMaterial({
        color: 0xa78bfa,
        dashSize: 0.09,
        gapSize: 0.055,
        transparent: true,
        opacity: 0.86,
      })
    );
    celZenithNadirLine.computeLineDistances();

    const celZenithDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.034, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    celZenithDot.position.set(0, R_CEL, 0);
    const celNadirDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xa78bfa })
    );
    celNadirDot.position.set(0, -R_CEL, 0);

    celHorizonFrameGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(celPvUpperPts),
        new THREE.LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.84 })
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(celPvLowerPts),
        new THREE.LineBasicMaterial({ color: 0x15803d, transparent: true, opacity: 0.44 })
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(celMerUpperPts),
        new THREE.LineBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.8 })
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(celMerLowerPts),
        new THREE.LineBasicMaterial({ color: 0x166534, transparent: true, opacity: 0.42 })
      ),
      celZenithNadirLine,
      celZenithDot,
      celNadirDot
    );

    const celSpritesList: THREE.Sprite[] = [];
    const makeCelLabel = (txt: string, col: string, heightEr = 0.165) => {
      const sp = createCompactNameSprite(txt, col, false, heightEr, 24);
      celSpritesList.push(sp);
      return sp;
    };

    const celCompassSpecs: Array<{ txt: string; col: string; x: number; y: number; z: number }> = [
      { txt: 'Pn.', col: '#f87171', x: 0, y: 0.1, z: -R_CEL - 0.12 },
      { txt: 'Wsch.', col: '#4ade80', x: R_CEL + 0.16, y: 0.1, z: 0 },
      { txt: 'Pd.', col: '#fbbf24', x: 0, y: 0.1, z: R_CEL + 0.12 },
      { txt: 'Zach.', col: '#38bdf8', x: -R_CEL - 0.16, y: 0.1, z: 0 },
      { txt: 'Zenit', col: '#e2e8f0', x: 0, y: R_CEL + 0.15, z: 0 },
      { txt: 'Nadir', col: '#c4b5fd', x: 0, y: -R_CEL - 0.15, z: 0 },
      {
        txt: 'Południk',
        col: '#86efac',
        x: 0,
        y: R_CEL * Math.sin(0.98) + 0.11,
        z: R_CEL * Math.cos(0.98),
      },
      {
        txt: 'I Wertykał',
        col: '#34d399',
        x: R_CEL * Math.cos(0.86) + 0.11,
        y: R_CEL * Math.sin(0.86),
        z: 0,
      },
    ];
    for (const cs of celCompassSpecs) {
      const sp = makeCelLabel(cs.txt, cs.col, cs.txt === 'Południk' || cs.txt === 'I Wertykał' ? 0.135 : 0.165);
      sp.position.set(cs.x, cs.y, cs.z);
      celHorizonFrameGroup.add(sp);
    }

    const celWorldAxisLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, -R_CEL, 0),
        new THREE.Vector3(0, R_CEL, 0),
      ]),
      new THREE.LineDashedMaterial({
        color: 0x38bdf8,
        dashSize: 0.09,
        gapSize: 0.055,
        transparent: true,
        opacity: 0.65,
      })
    );
    celWorldAxisLine.computeLineDistances();
    const celNorthPoleDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    );
    celNorthPoleDot.position.set(0, R_CEL, 0);
    const celSouthPoleDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    );
    celSouthPoleDot.position.set(0, -R_CEL, 0);
    const celNorthPoleLabel = makeCelLabel('Biegun Pn.', '#7dd3fc', 0.135);
    celNorthPoleLabel.position.set(0, R_CEL + 0.13, 0);
    const celSouthPoleLabel = makeCelLabel('Biegun Pd.', '#7dd3fc', 0.135);
    celSouthPoleLabel.position.set(0, -R_CEL - 0.13, 0);
    celestialSphereGroup.add(
      celWorldAxisLine,
      celNorthPoleDot,
      celSouthPoleDot,
      celNorthPoleLabel,
      celSouthPoleLabel
    );

    const makeSplitCircleSegs = (segs: number, color: number, opacity: number) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segs * 2 * 3), 3));
      geo.setDrawRange(0, 0);
      const line = new THREE.LineSegments(
        geo,
        new THREE.LineBasicMaterial({ color, transparent: true, opacity })
      );
      line.frustumCulled = false;
      return { geo, line };
    };
    const celEqAbove = makeSplitCircleSegs(CEL_SEGS, 0x3b82f6, 0.96);
    const celEqBelow = makeSplitCircleSegs(CEL_SEGS, 0x2563eb, 0.46);
    const celEclAbove = makeSplitCircleSegs(CEL_SEGS, 0xf97316, 0.96);
    const celEclBelow = makeSplitCircleSegs(CEL_SEGS, 0xc2410c, 0.46);
    const celSunDiurnalAbove = makeSplitCircleSegs(CEL_SEGS, 0xfacc15, 0.9);
    const celSunDiurnalBelow = makeSplitCircleSegs(CEL_SEGS, 0x818cf8, 0.42);
    const celEquatorLabel = makeCelLabel('Równik N.', '#60a5fa', 0.145);
    const celEclipticLabel = makeCelLabel('Ekliptyka', '#fb923c', 0.145);
    celestialSphereGroup.add(
      celEqAbove.line,
      celEqBelow.line,
      celEclAbove.line,
      celEclBelow.line,
      celSunDiurnalAbove.line,
      celSunDiurnalBelow.line,
      celEquatorLabel,
      celEclipticLabel
    );

    const celApparentSunMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 1.0,
    });
    const celApparentSunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 16, 16),
      celApparentSunMat
    );
    const celGeoMoonMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 1.0,
    });
    const celGeoMoonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.046, 16, 16),
      celGeoMoonMat
    );
    const celTopoMoonDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    const celGeoMoonRayGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const celGeoMoonRayLine = new THREE.Line(
      celGeoMoonRayGeo,
      new THREE.LineDashedMaterial({
        color: 0xbae6fd,
        dashSize: 0.08,
        gapSize: 0.05,
        transparent: true,
        opacity: 0.52,
      })
    );
    const celTopoMoonRayGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const celTopoMoonRayLine = new THREE.Line(
      celTopoMoonRayGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    );
    celGeoMoonRayLine.frustumCulled = false;
    celTopoMoonRayLine.frustumCulled = false;
    celestialSphereGroup.add(
      celApparentSunMesh,
      celGeoMoonMesh,
      celTopoMoonDot,
      celGeoMoonRayLine,
      celTopoMoonRayLine
    );

    // Bryła Księżyca
    const moonRadiusEr = MOON_RADIUS_KM / EARTH_RADIUS_KM;
    const maxMoonAniso = renderer.capabilities.getMaxAnisotropy() ?? 8;
    const moonTextures = createMoonTextures(maxMoonAniso);
    const moonSegW = isSoftwareGl ? 96 : 192;
    const moonSegH = isSoftwareGl ? 64 : 128;
    const moonGeo = new THREE.SphereGeometry(moonRadiusEr, moonSegW, moonSegH);
    const moonBasisMat = new THREE.Matrix4();
    const moonMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: moonTextures.albedoMap },
        uNormalMap: { value: moonTextures.normalMap },
        uDemMap: { value: moonTextures.demMap },
        uSunDirWorld: { value: new THREE.Vector3(1, 0, 0) },
        uEarthDirFromMoon: { value: new THREE.Vector3(-1, 0, 0) },
        uCameraPosRelMoon: { value: new THREE.Vector3(-4, 0, 0) },
        uMoonCenterRelEarth: { value: new THREE.Vector3(60, 0, 0) },
        uEarthShadowDir: { value: new THREE.Vector3(1, 0, 0) },
        uShadowEastUnit: { value: new THREE.Vector3(1, 0, 0) },
        uShadowNorthUnit: { value: new THREE.Vector3(0, 1, 0) },
        uEarthUmbraEqEr: { value: 0.72 },
        uEarthUmbraPolEr: { value: 0.72 },
        uEarthPenumbraEqEr: { value: 1.28 },
        uEarthPenumbraPolEr: { value: 1.28 },
        uDarkCoreApexEr: { value: 42.34 },
        uEarthshineStrength: { value: 0.85 },
      },
      vertexShader: /* glsl */ `
        #include <common>
        #include <logdepthbuf_pars_vertex>
        uniform sampler2D uDemMap;
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldTangent;
        varying vec3 vWorldBitangent;
        varying vec3 vWorldOffsetFromMoon;
        void main() {
          vUv = uv;
          float elevKm = texture2D(uDemMap, uv).r * 20.0 - 9.2;
          vec3 displacedPos = position * (1.0 + elevKm / 1737.4);

          mat3 rotScaleMat = mat3(modelMatrix);
          vWorldOffsetFromMoon = rotScaleMat * displacedPos;
          vec3 nLocal = normalize(position);
          vec2 xz = vec2(position.z, -position.x);
          vec3 tLocal = length(xz) > 1e-5 ? normalize(vec3(xz.x, 0.0, xz.y)) : vec3(0.0, 0.0, -1.0);
          vec3 bLocal = normalize(cross(nLocal, tLocal));
          vWorldNormal = normalize(rotScaleMat * nLocal);
          vWorldTangent = normalize(rotScaleMat * tLocal);
          vWorldBitangent = normalize(rotScaleMat * bLocal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(displacedPos, 1.0);
          #include <logdepthbuf_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <logdepthbuf_pars_fragment>
        uniform sampler2D uMap;
        uniform sampler2D uNormalMap;
        uniform vec3 uSunDirWorld;
        uniform vec3 uEarthDirFromMoon;
        uniform vec3 uCameraPosRelMoon;
        uniform vec3 uMoonCenterRelEarth;
        uniform vec3 uEarthShadowDir;
        uniform vec3 uShadowEastUnit;
        uniform vec3 uShadowNorthUnit;
        uniform float uEarthUmbraEqEr;
        uniform float uEarthUmbraPolEr;
        uniform float uEarthPenumbraEqEr;
        uniform float uEarthPenumbraPolEr;
        uniform float uDarkCoreApexEr;
        uniform float uEarthshineStrength;
        varying vec2 vUv;
        varying vec3 vWorldNormal;
        varying vec3 vWorldTangent;
        varying vec3 vWorldBitangent;
        varying vec3 vWorldOffsetFromMoon;
        void main() {
          #include <logdepthbuf_fragment>
          vec3 Nw = normalize(vWorldNormal);
          vec3 Tw = normalize(vWorldTangent);
          vec3 Bw = normalize(vWorldBitangent);

          vec3 tNorm = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
          float reliefStrength = 1.15;
          vec3 N = normalize(
            Tw * (tNorm.x * reliefStrength) +
            Bw * (tNorm.y * reliefStrength) +
            Nw * max(0.05, tNorm.z)
          );

          vec3 base = texture2D(uMap, vUv).rgb;
          vec3 L = normalize(uSunDirWorld);
          vec3 V = normalize(uCameraPosRelMoon - vWorldOffsetFromMoon);

          float macroCos = dot(Nw, L);
          float macroSun = smoothstep(-0.04, 0.06, macroCos);
          float ndl = max(0.0, dot(N, L)) * macroSun;
          float ndv = max(0.06, dot(N, V));
          float lommel = ndl > 0.0 ? (ndl / (ndl + 0.45 * ndv + 0.04)) : 0.0;
          float oppSurge = 1.0 + 0.14 * pow(max(0.0, dot(L, V)), 6.0);
          float regolithShade = mix(ndl, lommel * 1.24, 0.72) * oppSurge;

          float earthFace = max(0.0, dot(Nw, normalize(uEarthDirFromMoon)));
          vec3 earthshine = base * vec3(0.074, 0.094, 0.136) * uEarthshineStrength * earthFace * (1.0 - smoothstep(0.0, 0.24, ndl));

          vec3 sunlitColor = base * (0.012 + 1.12 * regolithShade) + earthshine;

          vec3 fragPosRelEarth = uMoonCenterRelEarth + vWorldOffsetFromMoon;
          float alongAxis = dot(fragPosRelEarth, uEarthShadowDir);
          if (alongAxis > 0.0) {
            vec3 offset = fragPosRelEarth - uEarthShadowDir * alongAxis;
            float xEast = dot(offset, uShadowEastUnit);
            float yNorth = dot(offset, uShadowNorthUnit);
            float rPerp = length(offset);

            float penNorm = sqrt(
              pow(xEast / max(0.001, uEarthPenumbraEqEr), 2.0) +
              pow(yNorth / max(0.001, uEarthPenumbraPolEr), 2.0)
            );
            float umbNorm = sqrt(
              pow(xEast / max(0.001, uEarthUmbraEqEr), 2.0) +
              pow(yNorth / max(0.001, uEarthUmbraPolEr), 2.0)
            );

            if (penNorm < 1.0) {
              float rUmbDir = rPerp > 1e-6 ? rPerp / max(1e-6, umbNorm) : uEarthUmbraEqEr;
              float rPenDir = rPerp > 1e-6 ? rPerp / max(1e-6, penNorm) : uEarthPenumbraEqEr;
              float penFactor = clamp(
                (rPerp - rUmbDir) / max(0.001, rPenDir - rUmbDir),
                0.0,
                1.0
              );
              float penLight = mix(0.14, 1.0, smoothstep(0.0, 1.0, penFactor));
              sunlitColor *= penLight;

              if (umbNorm < 1.045) {
                float umbClamped = clamp(umbNorm, 0.0, 1.0);
                float umbraMask = 1.0 - smoothstep(0.96, 1.032, umbNorm);
                float ozoneBand =
                  smoothstep(0.885, 0.965, umbNorm) * (1.0 - smoothstep(0.985, 1.025, umbNorm));
                float mesoIceFringe =
                  smoothstep(0.985, 1.012, umbNorm) * (1.0 - smoothstep(1.018, 1.045, umbNorm));
                // Wpływ odległości Księżyca od końca czarnego rdzenia (perygeum ~55,9 R⊕ ciemniejsze w środku niż apogeum ~63,8 R⊕)
                float postCoreSpread = clamp((alongAxis - uDarkCoreApexEr) / 22.0, 0.15, 1.15);
                vec3 deepCopper = vec3(0.38, 0.052, 0.016) * (0.68 + 0.36 * postCoreSpread);
                vec3 brightAmber = vec3(0.88, 0.28, 0.08);
                vec3 ozoneTurquoise = vec3(0.10, 0.56, 0.74);
                vec3 mesoSilverIce = vec3(0.58, 0.76, 0.96);
                float albedoWeight =
                  (dot(base, vec3(0.333)) * 1.45 + 0.12) *
                  (0.28 + 0.72 * max(0.05, dot(N, L)));
                vec3 refractedCore = mix(deepCopper, brightAmber, pow(umbClamped, 0.85));
                vec3 bloodAndOzoneTint =
                  mix(refractedCore, ozoneTurquoise, ozoneBand * 0.74) * albedoWeight;
                sunlitColor = mix(sunlitColor, bloodAndOzoneTint, umbraMask * 0.94);
                sunlitColor = mix(sunlitColor, sunlitColor * 0.82 + mesoSilverIce * 0.06 * albedoWeight, mesoIceFringe * 0.65);
              }
            }
          }

          gl_FragColor = vec4(sunlitColor, 1.0);
        }
      `,
    });
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    earthSystemGroup.add(moonMesh);

    const radialSegs = 48;
    const createTaperingConeGeo = () => {
      return new THREE.CylinderGeometry(1, 1, 1, radialSegs, 1, true);
    };

    const updateTaperingConeVertices = (
      geo: THREE.CylinderGeometry,
      radiusAtMoon: number,
      radiusAtEnd: number,
      length: number
    ) => {
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      const ringCount = radialSegs + 1;
      for (let i = 0; i < ringCount; i++) {
        const angle = (i / radialSegs) * Math.PI * 2;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        pos.setXYZ(i, cosA * radiusAtMoon, 0, sinA * radiusAtMoon);
        pos.setXYZ(i + ringCount, cosA * radiusAtEnd, -length, sinA * radiusAtEnd);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
    };

    const updateEllipticalConeVertices = (
      geo: THREE.CylinderGeometry,
      rStartX: number,
      rStartZ: number,
      rEndX: number,
      rEndZ: number,
      length: number
    ) => {
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      const ringCount = radialSegs + 1;
      for (let i = 0; i < ringCount; i++) {
        const angle = (i / radialSegs) * Math.PI * 2;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        pos.setXYZ(i, cosA * rStartX, 0, sinA * rStartZ);
        pos.setXYZ(i + ringCount, cosA * rEndX, -length, sinA * rEndZ);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
    };

    const SOLAR_BEAM_FRACTIONS = [
      0.0,
      0.15,
      0.35,
      0.55,
      0.75,
      0.88,
      0.94,
      0.97,
      0.985,
      0.993,
      0.997,
      0.999,
      1.0,
    ];
    const createSolarBeamConeGeo = () => {
      return new THREE.CylinderGeometry(
        1,
        1,
        1,
        radialSegs,
        SOLAR_BEAM_FRACTIONS.length - 1,
        true
      );
    };

    const updateSolarBeamConeVertices = (
      geo: THREE.CylinderGeometry,
      radiusAtSun: number,
      radiusAtTarget: number,
      totalLength: number
    ) => {
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      const ringCount = radialSegs + 1;
      for (let r = 0; r < SOLAR_BEAM_FRACTIONS.length; r++) {
        const f = SOLAR_BEAM_FRACTIONS[r];
        const y = -f * totalLength;
        const radius = radiusAtSun + f * (radiusAtTarget - radiusAtSun);
        const rowOffset = r * ringCount;
        for (let i = 0; i < ringCount; i++) {
          const angle = (i / radialSegs) * Math.PI * 2;
          pos.setXYZ(
            rowOffset + i,
            Math.cos(angle) * radius,
            y,
            Math.sin(angle) * radius
          );
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
    };

    const umbraConeGeo = createTaperingConeGeo();
    const penumbraConeGeo = createTaperingConeGeo();

    const umbraConeMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const penumbraConeMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const umbraConeMesh = new THREE.Mesh(umbraConeGeo, umbraConeMat);
    const penumbraConeMesh = new THREE.Mesh(penumbraConeGeo, penumbraConeMat);
    umbraConeMesh.frustumCulled = false;
    penumbraConeMesh.frustumCulled = false;
    earthSystemGroup.add(umbraConeMesh, penumbraConeMesh);

    const sunToMoonYellowConeGeo = createSolarBeamConeGeo();
    const sunToMoonYellowConeMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const sunToMoonYellowConeMesh = new THREE.Mesh(
      sunToMoonYellowConeGeo,
      sunToMoonYellowConeMat
    );
    sunToMoonYellowConeMesh.frustumCulled = false;
    earthSystemGroup.add(sunToMoonYellowConeMesh);

    const shadowAxisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const shadowAxisLine = new THREE.Line(
      shadowAxisGeo,
      new THREE.LineBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.9,
      })
    );
    shadowAxisLine.frustumCulled = false;
    earthSystemGroup.add(shadowAxisLine);

    const earthUmbraConeGeo = createTaperingConeGeo();
    const earthPenumbraConeGeo = createTaperingConeGeo();

    const refractionSleevesGroup = new THREE.Group();
    earthSystemGroup.add(refractionSleevesGroup);

    const magnetoIceRig = utworzMagnetosfereILodMezosfery3D();
    earthSystemGroup.add(magnetoIceRig.group);

    const createHollowShellMaterial = (
      hexColor: number,
      edgeOpacity: number,
      coreOpacity: number,
      rimPower: number
    ) =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(hexColor) },
          uEdgeOpacity: { value: edgeOpacity },
          uCoreOpacity: { value: coreOpacity },
          uRimPower: { value: rimPower },
        },
        vertexShader: /* glsl */ `
          #include <common>
          #include <logdepthbuf_pars_vertex>
          varying vec3 vNormalWorld;
          varying vec3 vViewDirWorld;
          void main() {
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vNormalWorld = normalize(mat3(modelMatrix) * normal);
            vViewDirWorld = normalize(cameraPosition - worldPos.xyz);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            #include <logdepthbuf_vertex>
          }
        `,
        fragmentShader: /* glsl */ `
          #include <common>
          #include <logdepthbuf_pars_fragment>
          uniform vec3 uColor;
          uniform float uEdgeOpacity;
          uniform float uCoreOpacity;
          uniform float uRimPower;
          varying vec3 vNormalWorld;
          varying vec3 vViewDirWorld;
          void main() {
            #include <logdepthbuf_fragment>
            float ndv = abs(dot(normalize(vNormalWorld), normalize(vViewDirWorld)));
            float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), uRimPower);
            float alpha = mix(uCoreOpacity, uEdgeOpacity, rim);
            if (alpha < 0.004) discard;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

    const darkUmbraCoreGeo = createTaperingConeGeo();
    const ref0PreGeo = createTaperingConeGeo();
    const ref0PostGeo = createTaperingConeGeo();
    const ref10Geo = createTaperingConeGeo();
    const ref20Geo = createTaperingConeGeo();
    const ref35Geo = createTaperingConeGeo();

    // Całkowicie czarny rdzeń braku światła bezpośrednio za nocną półkulą Ziemi (0 .. ~259 tys. km), otoczony pustą tuleją ugiętego światła
    const darkUmbraCoreMesh = new THREE.Mesh(
      darkUmbraCoreGeo,
      createHollowShellMaterial(0x010207, 0.90, 0.76, 1.25)
    );
    const ref0PreMesh = new THREE.Mesh(
      ref0PreGeo,
      createHollowShellMaterial(0xdc2626, 0.56, 0.0, 3.0)
    );
    const ref0PostMesh = new THREE.Mesh(
      ref0PostGeo,
      createHollowShellMaterial(0xb91c1c, 0.56, 0.13, 1.6)
    );
    const ref10Mesh = new THREE.Mesh(
      ref10Geo,
      createHollowShellMaterial(0xf97316, 0.58, 0.0, 2.8)
    );
    const ref20Mesh = new THREE.Mesh(
      ref20Geo,
      createHollowShellMaterial(0xf59e0b, 0.50, 0.0, 2.8)
    );
    const ref35Mesh = new THREE.Mesh(
      ref35Geo,
      createHollowShellMaterial(0x06b6d4, 0.58, 0.0, 2.8)
    );
    const earthUmbraConeMesh = new THREE.Mesh(
      earthUmbraConeGeo,
      createHollowShellMaterial(0xf43f5e, 0.28, 0.0, 3.0)
    );
    const earthPenumbraConeMesh = new THREE.Mesh(
      earthPenumbraConeGeo,
      createHollowShellMaterial(0xa855f7, 0.22, 0.0, 3.2)
    );
    earthPenumbraConeMesh.renderOrder = 0;
    darkUmbraCoreMesh.renderOrder = 1;
    ref0PreMesh.renderOrder = 2;
    ref0PostMesh.renderOrder = 2;
    ref10Mesh.renderOrder = 3;
    ref20Mesh.renderOrder = 4;
    ref35Mesh.renderOrder = 5;
    earthUmbraConeMesh.renderOrder = 6;
    earthUmbraConeMesh.frustumCulled = false;
    earthPenumbraConeMesh.frustumCulled = false;
    darkUmbraCoreMesh.frustumCulled = false;
    ref0PreMesh.frustumCulled = false;
    ref0PostMesh.frustumCulled = false;
    ref10Mesh.frustumCulled = false;
    ref20Mesh.frustumCulled = false;
    ref35Mesh.frustumCulled = false;
    refractionSleevesGroup.add(
      earthPenumbraConeMesh,
      earthUmbraConeMesh,
      darkUmbraCoreMesh,
      ref0PreMesh,
      ref0PostMesh,
      ref10Mesh,
      ref20Mesh,
      ref35Mesh
    );

    const focusDotMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.03, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.45 })
    );
    focusDotMesh.visible = false;
    refractionSleevesGroup.add(focusDotMesh);

    const RAY_COUNT = 8;
    const makeRayLines = (color: number, opacity: number, count = RAY_COUNT) => {
      const geo = new THREE.BufferGeometry();
      const arr = new Float32Array(count * 2 * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const lines = new THREE.LineSegments(
        geo,
        new THREE.LineBasicMaterial({ color, transparent: true, opacity })
      );
      lines.frustumCulled = false;
      return { geo, lines };
    };
    const geomUmbraRays = makeRayLines(0x94a3b8, 0.16);
    const ref0Rays = makeRayLines(0xef4444, 0.30);
    const ref10Rays = makeRayLines(0xf97316, 0.24);
    const ref20Rays = makeRayLines(0xfbbf24, 0.24);
    const ref35InnerRays = makeRayLines(0x22d3ee, 0.30);
    const sunToEarthRays = makeRayLines(0xf43f5e, 0.20);
    refractionSleevesGroup.add(
      geomUmbraRays.lines,
      ref0Rays.lines,
      ref10Rays.lines,
      ref20Rays.lines,
      ref35InnerRays.lines,
      sunToEarthRays.lines
    );

    const hollowRingPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      hollowRingPts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
    const hollowRingGeo = new THREE.BufferGeometry().setFromPoints(hollowRingPts);

    const ozoneTerminatorRing = new THREE.Line(
      hollowRingGeo,
      new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9 })
    );
    const midRing16Ozone = new THREE.Line(
      hollowRingGeo,
      new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.28 })
    );
    const midRing32Ozone = new THREE.Line(
      hollowRingGeo,
      new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.24 })
    );
    const midRing16Ref0 = new THREE.Line(
      hollowRingGeo,
      new THREE.LineBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.26 })
    );
    const midRing32Ref0 = new THREE.Line(
      hollowRingGeo,
      new THREE.LineBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.28 })
    );
    refractionSleevesGroup.add(
      ozoneTerminatorRing,
      midRing16Ozone,
      midRing32Ozone,
      midRing16Ref0,
      midRing32Ref0
    );

    const sunToEarthRedConeGeo = createSolarBeamConeGeo();
    const sunToEarthRedConeMesh = new THREE.Mesh(
      sunToEarthRedConeGeo,
      new THREE.MeshBasicMaterial({ color: 0xe11d48, transparent: true, opacity: 0.0, depthWrite: false })
    );
    sunToEarthRedConeMesh.visible = false;

    const earthShadowAxisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const earthShadowAxisLine = new THREE.Line(
      earthShadowAxisGeo,
      new THREE.LineBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.75,
      })
    );
    earthShadowAxisLine.frustumCulled = false;
    earthSystemGroup.add(earthShadowAxisLine);

    const lunarShadowCrossSectionGroup = new THREE.Group();
    earthSystemGroup.add(lunarShadowCrossSectionGroup);

    const unitCirclePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      unitCirclePts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
    }
    const unitCircleGeo = new THREE.BufferGeometry().setFromPoints(unitCirclePts);

    const lunarUmbraRingLine = new THREE.Line(
      unitCircleGeo,
      new THREE.LineBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.95 })
    );
    const lunarPureBareUmbraRingLine = new THREE.Line(
      unitCircleGeo,
      new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.88 })
    );
    lunarPureBareUmbraRingLine.visible = false;
    const lunarPenumbraRingLine = new THREE.Line(
      unitCircleGeo,
      new THREE.LineBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.75 })
    );
    const lunarUmbraDiscMesh = new THREE.Mesh(
      new THREE.CircleGeometry(1, 64),
      new THREE.MeshBasicMaterial({
        color: 0xbe123c,
        transparent: true,
        opacity: 0.04,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const lunarRef0RingLine = new THREE.Line(
      unitCircleGeo,
      new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.78 })
    );
    const lunarRef10RingLine = new THREE.Line(
      unitCircleGeo,
      new THREE.LineBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.76 })
    );
    const lunarRef20RingLine = new THREE.Line(
      unitCircleGeo,
      new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.80 })
    );
    const lunarRef35RingLine = new THREE.Line(
      unitCircleGeo,
      new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.92 })
    );
    const lunarMesoIceRingLine = new THREE.Line(
      unitCircleGeo,
      new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.78 })
    );
    lunarShadowCrossSectionGroup.add(
      lunarUmbraRingLine,
      lunarPureBareUmbraRingLine,
      lunarPenumbraRingLine,
      lunarUmbraDiscMesh,
      lunarRef0RingLine,
      lunarRef10RingLine,
      lunarRef20RingLine,
      lunarRef35RingLine,
      lunarMesoIceRingLine
    );

    const moonOrbitGroup = new THREE.Group();
    earthSystemGroup.add(moonOrbitGroup);

    const moonOrbitLineGeo = new THREE.BufferGeometry();
    const moonOrbitLine = new THREE.Line(
      moonOrbitLineGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95 })
    );
    const moonOrbitGapGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const moonOrbitGapLine = new THREE.Line(
      moonOrbitGapGeo,
      new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.95 })
    );

    const createCrossedOrbitRibbon = (color: number, opacity: number, renderOrder: number) => {
      const geo = new THREE.BufferGeometry();
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = renderOrder;
      return { geo, mesh };
    };
    const updateCrossedOrbitRibbon = (
      geo: THREE.BufferGeometry,
      pts: THREE.Vector3[],
      planeNorm: THREE.Vector3,
      halfW: number,
      closed: boolean
    ) => {
      const count = pts.length;
      const segs = closed ? count : count - 1;
      if (segs < 1) return;
      const neededFloats = segs * 12 * 3;
      let attr = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
      if (!attr || attr.array.length !== neededFloats) {
        attr = new THREE.BufferAttribute(new Float32Array(neededFloats), 3);
        geo.setAttribute('position', attr);
      }
      const arr = attr.array as Float32Array;
      const tang = new THREE.Vector3();
      const side = new THREE.Vector3();
      const up = planeNorm.clone().normalize().multiplyScalar(halfW);
      let p = 0;
      const pushQuad = (a: THREE.Vector3, b: THREE.Vector3, off: THREE.Vector3) => {
        const ax = a.x - off.x, ay = a.y - off.y, az = a.z - off.z;
        const bx = a.x + off.x, by = a.y + off.y, bz = a.z + off.z;
        const cx = b.x + off.x, cy = b.y + off.y, cz = b.z + off.z;
        const dx = b.x - off.x, dy = b.y - off.y, dz = b.z - off.z;
        arr[p++] = ax; arr[p++] = ay; arr[p++] = az;
        arr[p++] = bx; arr[p++] = by; arr[p++] = bz;
        arr[p++] = cx; arr[p++] = cy; arr[p++] = cz;
        arr[p++] = ax; arr[p++] = ay; arr[p++] = az;
        arr[p++] = cx; arr[p++] = cy; arr[p++] = cz;
        arr[p++] = dx; arr[p++] = dy; arr[p++] = dz;
      };
      for (let i = 0; i < segs; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % count];
        tang.subVectors(b, a);
        if (tang.lengthSq() < 1e-10) {
          side.set(halfW, 0, 0);
        } else {
          side.crossVectors(tang, planeNorm);
          if (side.lengthSq() < 1e-10) side.set(1, 0, 0);
          side.normalize().multiplyScalar(halfW);
        }
        pushQuad(a, b, side);
        pushQuad(a, b, up);
      }
      attr.needsUpdate = true;
      geo.computeBoundingSphere();
    };

    const moonOrbitRibbon = createCrossedOrbitRibbon(0x38bdf8, 0.95, 10);
    const eclipticRibbon = createCrossedOrbitRibbon(0x10b981, 0.9, 9);
    moonOrbitGroup.add(moonOrbitLine, moonOrbitGapLine, moonOrbitRibbon.mesh, eclipticRibbon.mesh);

    const eclipticRefRingGeo = new THREE.BufferGeometry();
    const eclipticRefRing = new THREE.Line(
      eclipticRefRingGeo,
      new THREE.LineBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.9 })
    );
    const eclipticGapGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const eclipticGapLine = new THREE.Line(
      eclipticGapGeo,
      new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.72 })
    );
    moonOrbitGroup.add(eclipticRefRing, eclipticGapLine);

    const earthToMoonRadiusGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const earthToMoonRadiusLine = new THREE.Line(
      earthToMoonRadiusGeo,
      new THREE.LineDashedMaterial({
        color: 0x7dd3fc,
        dashSize: 1.6,
        gapSize: 1.0,
        transparent: true,
        opacity: 0.88,
      })
    );
    earthToMoonRadiusLine.frustumCulled = false;
    moonOrbitGroup.add(earthToMoonRadiusLine);

    const verticalGapArrowGeo = new THREE.BufferGeometry();
    const verticalGapArrowLines = new THREE.LineSegments(
      verticalGapArrowGeo,
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 })
    );
    verticalGapArrowLines.frustumCulled = false;
    verticalGapArrowLines.renderOrder = 14;
    moonOrbitGroup.add(verticalGapArrowLines);

    const lineOfNodesGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const lineOfNodes = new THREE.Line(
      lineOfNodesGeo,
      new THREE.LineDashedMaterial({
        color: 0x10b981,
        dashSize: 2.2,
        gapSize: 1.4,
        transparent: true,
        opacity: 0.78,
      })
    );
    moonOrbitGroup.add(lineOfNodes);

    const nodeMarkerGeo = new THREE.SphereGeometry(moonRadiusEr * 0.24, 16, 16);
    const nodeMarkerMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
    });
    const ascNodeMesh = new THREE.Mesh(nodeMarkerGeo, nodeMarkerMat);
    const descNodeMesh = new THREE.Mesh(nodeMarkerGeo, nodeMarkerMat);
    moonOrbitGroup.add(ascNodeMesh, descNodeMesh);

    const nodeLimitsGroup = new THREE.Group();
    moonOrbitGroup.add(nodeLimitsGroup);

    const lunarHoroscopeDialGroup = new THREE.Group();
    const horoscopeDialRingGroup = new THREE.Group();
    const horoscopeDialBadgesGroup = new THREE.Group();
    lunarHoroscopeDialGroup.add(horoscopeDialRingGroup, horoscopeDialBadgesGroup);
    nodeLimitsGroup.add(lunarHoroscopeDialGroup);


    // Zewnętrzna podziałka Zodiaku okalająca całą mimośrodową orbitę Księżyca (poza apogeum ~63,8 R_E)
    const dialRMid = 68.5;
    const dialRIn = 64.6;
    const dialROut = 72.4;
    buildConcentricGyroZodiacBand(
      horoscopeDialRingGroup,
      {
        rIn: dialRIn,
        rMid: dialRMid,
        rOut: dialROut,
        rimColorHex: 0xfb7185,
        midColorHex: 0xfbbf24,
        bandOpacity: 0.12,
        absDegFontSize: 0.88,
        signDegFontSize: 1.26,
        includeSideSymbols: false,
      },
      renderer.capabilities.getMaxAnisotropy() ?? 8
    );

    const rayDimTexCache = new Map<string, { texture: THREE.CanvasTexture; aspect: number }>();
    const createFlatRayDimMesh = (
      text: string,
      colorHex: string,
      heightEr: number,
      maxAniso: number
    ): THREE.Mesh => {
      const key = `${text}|${colorHex}`;
      let cached = rayDimTexCache.get(key);
      if (!cached) {
        if (rayDimTexCache.size > 160) {
          const oldest = rayDimTexCache.keys().next().value;
          if (oldest !== undefined) {
            rayDimTexCache.get(oldest)?.texture.dispose();
            rayDimTexCache.delete(oldest);
          }
        }
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const fontSpec = '700 32px "JetBrains Mono", monospace';
        let textW = 180;
        if (ctx) {
          ctx.font = fontSpec;
          textW = ctx.measureText(text).width;
        }
        canvas.width = Math.ceil(textW + 30);
        canvas.height = 52;
        if (ctx) {
          ctx.fillStyle = 'rgba(4, 7, 15, 0.72)';
          ctx.beginPath();
          ctx.roundRect(2, 2, canvas.width - 4, canvas.height - 4, 10);
          ctx.fill();
          ctx.font = fontSpec;
          ctx.fillStyle = colorHex;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(text, canvas.width * 0.5, canvas.height * 0.5 + 1.5);
        }
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.anisotropy = maxAniso;
        texture.userData.sharedCache = true;
        cached = { texture, aspect: canvas.width / canvas.height };
        rayDimTexCache.set(key, cached);
      }
      const geo = new THREE.PlaneGeometry(heightEr * cached.aspect, heightEr);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        map: cached.texture,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 15;
      return mesh;
    };

    const dialMidSpritesGroup = new THREE.Group();
    earthSystemGroup.add(dialMidSpritesGroup);
    let lastBadgesCacheKey = '';
    let lastSpritesCacheKey = '';
    let lastRibbonCacheKey = '';

    const nodeSpokesGeo = new THREE.BufferGeometry();
    const nodeSpokesLines = new THREE.LineSegments(
      nodeSpokesGeo,
      new THREE.LineDashedMaterial({
        color: 0xf59e0b,
        dashSize: 2.0,
        gapSize: 1.3,
        transparent: true,
        opacity: 0.72,
      })
    );
    nodeSpokesLines.frustumCulled = false;

    const makeAngleArcLine = () => {
      const geo = new THREE.BufferGeometry();
      const line = new THREE.Line(
        geo,
        new THREE.LineDashedMaterial({
          color: 0xfbbf24,
          dashSize: 1.5,
          gapSize: 0.9,
          transparent: true,
          opacity: 0.88,
        })
      );
      line.frustumCulled = false;
      return { geo, line };
    };
    const ascAngleArc = makeAngleArcLine();
    const descAngleArc = makeAngleArcLine();
    nodeLimitsGroup.add(nodeSpokesLines, ascAngleArc.line, descAngleArc.line);

    const ELL_SEGS = 64;
    const makeDynamicEllipse = (color: number, lineOpacity: number) => {
      const linePts: THREE.Vector3[] = [];
      for (let i = 0; i <= ELL_SEGS; i++) {
        const a = (i / ELL_SEGS) * Math.PI * 2;
        linePts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
      const line = new THREE.Line(
        lineGeo,
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: lineOpacity })
      );
      const group = new THREE.Group();
      group.add(line);
      group.renderOrder = 11;
      return group;
    };

    const ascOuterEllipse = makeDynamicEllipse(0xf59e0b, 0.95);
    const descOuterEllipse = makeDynamicEllipse(0xf59e0b, 0.95);
    const ascUmbraEllipse = makeDynamicEllipse(0xf43f5e, 0.95);
    const descUmbraEllipse = makeDynamicEllipse(0xf43f5e, 0.95);
    nodeLimitsGroup.add(ascOuterEllipse, descOuterEllipse, ascUmbraEllipse, descUmbraEllipse);

    const computeLiveNodeLimitsDeg = (snap: EphemerisSnapshot) => {
      const dM = Math.max(1.0, snap.moonDistanceKm);
      const dS = Math.max(1.0, snap.sunDistanceKm);
      const incRad = Math.acos(
        THREE.MathUtils.clamp(snap.moonOsculatingOrbit.orbitNormalEq.dot(snap.eclipticNormalEq), -1, 1)
      );
      const sinInc = Math.max(0.02, Math.sin(incRad));

      let aEffKm = EARTH_RADIUS_KM;
      let coneMult = 1.0;
      if (snap.physicsConfig.earthShapeInLunarShadow === 'SPHERE_45_DEG') {
        aEffKm = 0.99834 * EARTH_RADIUS_KM;
      }
      if (snap.physicsConfig.earthShadowAtmoPatch === 'DANJON_1_85') {
        aEffKm *= 86.0 / 85.0;
      } else if (snap.physicsConfig.earthShadowAtmoPatch === 'HERALD_86_9KM') {
        aEffKm += EARTH_MESOSPHERE_NEL_HEIGHT_KM;
      } else if (snap.physicsConfig.earthShadowAtmoPatch === 'CHAUVENET_1_50') {
        coneMult = 1.02;
      }

      const piM = Math.asin(Math.min(0.999, EARTH_RADIUS_KM / dM));
      const piS = Math.asin(Math.min(0.999, EARTH_RADIUS_KM / dS));
      const rM = Math.asin(Math.min(0.999, snap.activeMoonPenumbraRadiusKm / dM));
      const rS = Math.asin(Math.min(0.999, snap.activeSunRadiusKm / dS));
      const umbraKm = Math.max(0, (aEffKm - dM * ((snap.activeSunRadiusKm - aEffKm) / dS)) * coneMult);
      const penKm = (aEffKm + dM * ((snap.activeSunRadiusKm + aEffKm) / dS)) * coneMult;

      const toLimDeg = (betaRad: number) =>
        (Math.asin(Math.min(1.0, Math.sin(Math.max(0, betaRad)) / sinInc)) * 180.0) / Math.PI;

      const dlSolarPartDeg = toLimDeg(piM - piS + rM + rS);
      const dlLunarPenDeg = toLimDeg(Math.atan(penKm / dM) + rM);
      const dlLunarUmbraDeg = toLimDeg(Math.atan(umbraKm / dM) + rM);
      const dlLunarTotalDeg = toLimDeg(Math.max(0, Math.atan(umbraKm / dM) - rM));
      const dlOuterDeg = Math.max(dlSolarPartDeg, dlLunarPenDeg);
      const incDeg = (incRad * 180.0) / Math.PI;
      return { dlSolarPartDeg, dlLunarPenDeg, dlLunarUmbraDeg, dlLunarTotalDeg, dlOuterDeg, incDeg };
    };

    const lilithGroup = new THREE.Group();
    lilithGroup.visible = false;
    earthSystemGroup.add(lilithGroup);

    const lilithSphereGeo = new THREE.SphereGeometry(moonRadiusEr * 0.24, 16, 16);
    const lilithSphereMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
    });
    const lilithMesh = new THREE.Mesh(lilithSphereGeo, lilithSphereMat);

    const selenaSphereMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
    });
    const selenaMesh = new THREE.Mesh(lilithSphereGeo, selenaSphereMat);

    const trueLilithSphereMat = new THREE.MeshBasicMaterial({
      color: 0xd946ef,
    });
    const trueLilithMesh = new THREE.Mesh(lilithSphereGeo, trueLilithSphereMat);

    const apsidesLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const apsidesLine = new THREE.Line(
      apsidesLineGeo,
      new THREE.LineDashedMaterial({
        color: 0xf43f5e,
        dashSize: 2.2,
        gapSize: 1.4,
        transparent: true,
        opacity: 0.78,
      })
    );

    const trueLilithRayGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const trueLilithRayLine = new THREE.Line(
      trueLilithRayGeo,
      new THREE.LineDashedMaterial({
        color: 0xd946ef,
        dashSize: 1.9,
        gapSize: 1.3,
        transparent: true,
        opacity: 0.82,
      })
    );

    lilithGroup.add(lilithMesh, selenaMesh, trueLilithMesh, apsidesLine, trueLilithRayLine);

    const rebuildEclipseEnvelope = (env: FullEclipseGlobeEnvelopeData | null) => {
      if (!env) {
        while (eclipseEnvelopeGroup.children.length > 0) {
          const ch = eclipseEnvelopeGroup.children[0] as THREE.Object3D & {
            geometry?: THREE.BufferGeometry;
            material?: THREE.Material;
          };
          if (ch.geometry) ch.geometry.dispose();
          if (ch.material) ch.material.dispose();
          eclipseEnvelopeGroup.remove(ch);
        }
        return;
      }
      const maxAniso = renderer.capabilities.getMaxAnisotropy() ?? 8;
      populateEclipseGlobeEnvelopeGroup(eclipseEnvelopeGroup, env, (txt, col, hEr) =>
        createFlatRayDimMesh(txt, col, hEr, maxAniso)
      );
    };

    const focusCameraOnMode = (mode: CameraFocusMode, snap: EphemerisSnapshot) => {
      const earthHelioEr = snap.earthHelioKm.clone().divideScalar(EARTH_RADIUS_KM);
      const sunGeoEr = snap.sunGeoEqKm.clone().divideScalar(EARTH_RADIUS_KM);
      const moonGeoEr = snap.moonGeoEqKm.clone().divideScalar(EARTH_RADIUS_KM);
      const moonWorldEr = earthHelioEr.clone().add(moonGeoEr);

      earthSystemGroup.position.copy(earthHelioEr);
      syncHeliocentricOrbits(snap);
      prevEarthHelioEr.copy(earthHelioEr);
      prevMoonWorldEr.copy(moonWorldEr);
      prevCameraModeRef.current = mode;

      if (mode === 'OBSERVER_MOON') {
        controls.enabled = false;
        const obsNow = observerCoordsRef.current;
        const obsPhi = (obsNow.lat * Math.PI) / 180;
        const obsRa = (obsNow.lon * Math.PI) / 180 + snap.gmstRad;
        const uZen = new THREE.Vector3(
          Math.cos(obsPhi) * Math.cos(obsRa),
          Math.sin(obsPhi),
          -Math.cos(obsPhi) * Math.sin(obsRa)
        );
        const uNorth = new THREE.Vector3(
          -Math.sin(obsPhi) * Math.cos(obsRa),
          Math.cos(obsPhi),
          Math.sin(obsPhi) * Math.sin(obsRa)
        );
        const eyeEr = earthHelioEr
          .clone()
          .add(geodeticLatLonToEllipsoidEr(obsNow.lat, obsNow.lon, snap.gmstRad, 1.0002));
        const sightUnit = moonWorldEr.clone().sub(eyeEr).normalize();
        camera.fov = observerTelescopeFovRef.current;
        camera.updateProjectionMatrix();
        camera.position.copy(eyeEr);
        camera.up.copy(Math.abs(sightUnit.dot(uZen)) > 0.9995 ? uNorth : uZen);
        camera.lookAt(moonWorldEr);
        return;
      }

      controls.enabled = true;
      camera.up.set(0, 1, 0);
      if (camera.fov !== 42) {
        camera.fov = 42;
        camera.updateProjectionMatrix();
      }

      const prevDamping = controls.enableDamping;
      controls.enableDamping = false;

      if (mode === 'EARTH_SHADOW') {
        controls.minDistance = 1.08;
        controls.target.copy(earthHelioEr);
        const dir = snap.shadow.hasPenumbraOnEarth
          ? snap.shadow.axisPointWorld.clone()
          : snap.lunarShadow.eclipseState !== 'NONE'
          ? snap.lunarShadow.subLunarPointWorld.clone()
          : sunGeoEr.clone();
        if (dir.lengthSq() < 1e-6) {
          dir.copy(sunGeoEr);
        }
        if (dir.lengthSq() < 1e-6) {
          dir.set(0, 0, 1);
        }
        dir.normalize();
        const camOffset = dir.multiplyScalar(3.35).add(new THREE.Vector3(0, 0.35, 0));
        camera.position.copy(earthHelioEr).add(camOffset);
      } else if (mode === 'MOON_ECLIPSE') {
        controls.minDistance = 0.32;
        controls.target.copy(moonWorldEr);
        const fromEarthToMoonDir = moonGeoEr.clone();
        if (fromEarthToMoonDir.lengthSq() < 1e-6) {
          fromEarthToMoonDir.set(1, 0, 0);
        } else {
          fromEarthToMoonDir.normalize();
        }
        const camOffset = fromEarthToMoonDir
          .clone()
          .multiplyScalar(-4.2)
          .add(new THREE.Vector3(0, 0.85, 0));
        camera.position.copy(moonWorldEr).add(camOffset);
      } else if (mode === 'EARTH_MOON_SYSTEM') {
        controls.minDistance = 1.08;
        controls.target.copy(earthHelioEr);
        const side = new THREE.Vector3().crossVectors(moonGeoEr, new THREE.Vector3(0, 1, 0));
        if (side.lengthSq() < 1e-6) {
          side.set(1, 0, 0);
        } else {
          side.normalize();
        }
        const camOffset = moonGeoEr
          .clone()
          .multiplyScalar(0.55)
          .addScaledVector(side, 92)
          .add(new THREE.Vector3(0, 46, 0));
        camera.position.copy(earthHelioEr).add(camOffset);
      } else if (mode === 'SOLAR_SYSTEM') {
        const focusId = focusedSolarBodyIdRef.current;
        const bodyStates = solar31Rig.updateAtSnapshot({
          jdTT: snap.jdTT,
          earthHelioKm: snap.earthHelioKm,
          vEarthHelioKmPerSec: snap.vEarthHelioKmPerSec,
          moonGeoEqKm: snap.moonGeoEqKm,
          eclipticNormalEq: snap.eclipticNormalEq,
          showOrbitsGlobal: visibilityRef.current.showOrbitsAndLabels,
          isSolarSystemCamera: true,
          focusedBodyId: focusId,
          groupVis: solarGroupVisRef.current,
        });
        const targetState = focusId
          ? bodyStates.find((s) => s.spec.id === focusId && s.available)
          : null;

        if (targetState) {
          const trueRadEr = Math.max(0.004, targetState.spec.radiusKm / EARTH_RADIUS_KM);
          controls.minDistance = Math.max(0.006, trueRadEr * 1.45);
          controls.target.copy(targetState.worldPosEr);
          prevFocusedBodyWorldEr.copy(targetState.worldPosEr);
          hasPrevFocusedBodyPos = true;
          const sunToBody = targetState.worldPosEr.clone();
          if (sunToBody.lengthSq() < 1e-6) sunToBody.set(0, 0, 1);
          else sunToBody.normalize();
          const viewDist = targetState.spec.ringSpec ? trueRadEr * 5.6 : trueRadEr * 4.2;
          camera.position
            .copy(targetState.worldPosEr)
            .addScaledVector(sunToBody, -viewDist * 0.72)
            .add(new THREE.Vector3(viewDist * 0.55, viewDist * 0.36, 0));
        } else {
          hasPrevFocusedBodyPos = false;
          controls.minDistance = 2.0;
          controls.target.set(0, 0, 0);
          camera.position.set(0, 105000, 165000);
        }
      }

      controls.update();
      controls.enableDamping = prevDamping;
    };

    const focusOnSolarBody = (bodyId: string | null) => {
      focusedSolarBodyIdRef.current = bodyId;
      setFocusedSolarBodyId(bodyId);
      if (bodyId === 'Earth') {
        cameraModeRef.current = 'EARTH_SHADOW';
        onCameraModeChange('EARTH_SHADOW');
        focusCameraOnMode('EARTH_SHADOW', ephemerisRef.current);
      } else if (bodyId === 'Moon') {
        cameraModeRef.current = 'MOON_ECLIPSE';
        onCameraModeChange('MOON_ECLIPSE');
        focusCameraOnMode('MOON_ECLIPSE', ephemerisRef.current);
      } else {
        cameraModeRef.current = 'SOLAR_SYSTEM';
        onCameraModeChange('SOLAR_SYSTEM');
        focusCameraOnMode('SOLAR_SYSTEM', ephemerisRef.current);
      }
    };

    sceneControllersRef.current = {
      focusCameraOnMode,
      rebuildEclipseEnvelope,
      focusOnSolarBody,
    };

    focusCameraOnMode(cameraModeRef.current, ephemerisRef.current);
    prevCameraModeRef.current = cameraModeRef.current;
    rebuildEclipseEnvelope(fullEclipseEnvelopeRef.current);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(() => handleResize());
    resizeObserver.observe(container);

    let animId = 0;
    let frameCounter = 0;

    const animate = () => {
      const snap = ephemerisRef.current;
      const vis = visibilityRef.current;
      const mode = cameraModeRef.current;

      const earthHelioEr = snap.earthHelioKm.clone().divideScalar(EARTH_RADIUS_KM);
      const sunPosRelEarthEr = snap.sunGeoEqKm.clone().divideScalar(EARTH_RADIUS_KM);
      const moonPosRelEarthEr = snap.moonGeoEqKm.clone().divideScalar(EARTH_RADIUS_KM);

      earthSystemGroup.position.copy(earthHelioEr);
      syncHeliocentricOrbits(snap);

      const currentMoonWorldEr = earthHelioEr.clone().add(moonPosRelEarthEr);

      const isObserverCam = mode === 'OBSERVER_MOON';
      const solarStatesNow = solar31Rig.updateAtSnapshot({
        jdTT: snap.jdTT,
        earthHelioKm: snap.earthHelioKm,
        vEarthHelioKmPerSec: snap.vEarthHelioKmPerSec,
        moonGeoEqKm: snap.moonGeoEqKm,
        eclipticNormalEq: snap.eclipticNormalEq,
        showOrbitsGlobal: vis.showOrbitsAndLabels && !isObserverCam,
        isSolarSystemCamera: mode === 'SOLAR_SYSTEM',
        focusedBodyId: mode === 'SOLAR_SYSTEM' ? focusedSolarBodyIdRef.current : null,
        groupVis: solarGroupVisRef.current,
      });

      if (prevCameraModeRef.current !== mode) {
        focusCameraOnMode(mode, snap);
      } else if (mode === 'SOLAR_SYSTEM' && focusedSolarBodyIdRef.current && lockCameraToEarthRef.current) {
        const focusedSt = solarStatesNow.find(
          (s) => s.spec.id === focusedSolarBodyIdRef.current && s.available
        );
        if (focusedSt) {
          if (hasPrevFocusedBodyPos) {
            const deltaBody = focusedSt.worldPosEr.clone().sub(prevFocusedBodyWorldEr);
            if (deltaBody.lengthSq() > 0) {
              controls.target.add(deltaBody);
              camera.position.add(deltaBody);
            }
          }
          prevFocusedBodyWorldEr.copy(focusedSt.worldPosEr);
          hasPrevFocusedBodyPos = true;
        }
      } else if (lockCameraToEarthRef.current && mode !== 'SOLAR_SYSTEM' && !isObserverCam) {
        if (mode === 'MOON_ECLIPSE') {
          const deltaMoonEr = currentMoonWorldEr.clone().sub(prevMoonWorldEr);
          if (deltaMoonEr.lengthSq() > 0) {
            controls.target.add(deltaMoonEr);
            camera.position.add(deltaMoonEr);
          }
        } else {
          const deltaEarthEr = earthHelioEr.clone().sub(prevEarthHelioEr);
          if (deltaEarthEr.lengthSq() > 0) {
            controls.target.add(deltaEarthEr);
            camera.position.add(deltaEarthEr);
          }
        }
      }
      prevEarthHelioEr.copy(earthHelioEr);
      prevMoonWorldEr.copy(currentMoonWorldEr);

      earthMesh.visible = !isObserverCam;
      earthMesh.rotation.y = snap.earthRotationYRad;
      eclipseEnvelopeGroup.rotation.y = snap.earthRotationYRad;
      eclipseEnvelopeGroup.visible = vis.showCentralPath && !isObserverCam;

      const obs = observerCoordsRef.current;
      const obsPhiRad = (obs.lat * Math.PI) / 180;
      const obsRaRad = (obs.lon * Math.PI) / 180 + snap.gmstRad;
      const uObsZenith = new THREE.Vector3(
        Math.cos(obsPhiRad) * Math.cos(obsRaRad),
        Math.sin(obsPhiRad),
        -Math.cos(obsPhiRad) * Math.sin(obsRaRad)
      );
      const uObsEast = new THREE.Vector3(-Math.sin(obsRaRad), 0, -Math.cos(obsRaRad));
      const uObsNorth = new THREE.Vector3(
        -Math.sin(obsPhiRad) * Math.cos(obsRaRad),
        Math.cos(obsPhiRad),
        Math.sin(obsPhiRad) * Math.sin(obsRaRad)
      );
      const obsPinSurfaceEr = geodeticLatLonToEllipsoidEr(obs.lat, obs.lon, snap.gmstRad, 1.001);
      const obsEyeWorldEr = earthHelioEr
        .clone()
        .add(geodeticLatLonToEllipsoidEr(obs.lat, obs.lon, snap.gmstRad, 1.0002));
      const obsHorizonBasis = new THREE.Matrix4().makeBasis(
        uObsEast,
        uObsZenith,
        uObsNorth.clone().negate()
      );

      if (isObserverCam) {
        controls.enabled = false;
        const targetFov = observerTelescopeFovRef.current;
        if (Math.abs(camera.fov - targetFov) > 1e-4) {
          camera.fov = targetFov;
          camera.updateProjectionMatrix();
        }
        const sightUnit = currentMoonWorldEr.clone().sub(obsEyeWorldEr).normalize();
        camera.position.copy(obsEyeWorldEr);
        camera.up.copy(Math.abs(sightUnit.dot(uObsZenith)) > 0.9995 ? uObsNorth : uObsZenith);
        camera.lookAt(currentMoonWorldEr);
        observerSkyFrameGroup.visible = true;
        observerSkyFrameGroup.position.copy(obsEyeWorldEr);
        observerSkyFrameGroup.quaternion.setFromRotationMatrix(obsHorizonBasis);
      } else {
        observerSkyFrameGroup.visible = false;
      }

      const camPosRelEarthEr = camera.position.clone().sub(earthHelioEr);

      const activeSunRadiusEr = snap.activeSunRadiusKm / EARTH_RADIUS_KM;
      const activeMoonUmbraEr = snap.activeMoonUmbraRadiusKm / EARTH_RADIUS_KM;
      const activeMoonPenEr = snap.activeMoonPenumbraRadiusKm / EARTH_RADIUS_KM;
      const moonScaleFactor = snap.activeMoonUmbraRadiusKm / MOON_RADIUS_KM;
      const useSunOverview =
        mode === 'SOLAR_SYSTEM' &&
        solarGroupVisRef.current.useOverviewScale &&
        !focusedSolarBodyIdRef.current;
      sunMesh.scale.setScalar(useSunOverview ? 12.5 : snap.activeSunRadiusKm / SUN_RADIUS_KM);
      moonMesh.scale.setScalar(moonScaleFactor);

      earthShaderMat.uniforms.uSunPosWorld.value.copy(sunPosRelEarthEr);
      earthShaderMat.uniforms.uMoonPosWorld.value.copy(moonPosRelEarthEr);
      earthShaderMat.uniforms.uCameraPosRelEarth.value.copy(camPosRelEarthEr);
      earthShaderMat.uniforms.uSunRadiusEr.value = activeSunRadiusEr;
      earthShaderMat.uniforms.uMoonRadiusEr.value = activeMoonUmbraEr;
      earthShaderMat.uniforms.uMoonMeanRadiusEr.value = activeMoonPenEr;
      earthShaderMat.uniforms.uDualRadiusPatch.value = snap.isDualMoonRadiusPatch ? 1.0 : 0.0;
      earthShaderMat.uniforms.uShowContours.value = vis.showIsoContours ? 1.0 : 0.0;
      earthShaderMat.uniforms.uShowGraticule.value = vis.showGraticule ? 1.0 : 0.0;
      earthShaderMat.uniforms.uShowClouds.value = vis.showClouds ? 1.0 : 0.0;

      atmoMesh.visible = vis.showAtmosphere && !isObserverCam;
      atmoShaderMat.uniforms.uSunPosWorld.value.copy(sunPosRelEarthEr);
      atmoShaderMat.uniforms.uMoonPosWorld.value.copy(moonPosRelEarthEr);
      atmoShaderMat.uniforms.uCameraPosRelEarth.value.copy(camPosRelEarthEr);
      atmoShaderMat.uniforms.uSunRadiusEr.value = activeSunRadiusEr;
      atmoShaderMat.uniforms.uMoonRadiusEr.value = activeMoonUmbraEr;

      if (snap.shadow.hasPenumbraOnEarth && vis.showIsoContours && !isObserverCam) {
        targetRingMesh.visible = true;
        targetRingMesh.position.copy(snap.shadow.axisPointWorld).multiplyScalar(1.004);
        targetRingMesh.lookAt(
          earthHelioEr.clone().add(snap.shadow.axisPointWorld.clone().multiplyScalar(2.0))
        );
      } else {
        targetRingMesh.visible = false;
      }

      moonMesh.position.copy(moonPosRelEarthEr);

      const toEarthFromMoon = moonPosRelEarthEr.clone().negate();
      if (toEarthFromMoon.lengthSq() > 1e-9) {
        toEarthFromMoon.normalize();
      } else {
        toEarthFromMoon.set(-1, 0, 0);
      }

      const eclPole = snap.eclipticNormalEq;
      const orbPole = snap.moonOsculatingOrbit.orbitNormalEq;
      const orbTiltVec = orbPole.clone().addScaledVector(eclPole, -orbPole.dot(eclPole));
      const yAxisMoon = eclPole.clone();
      if (orbTiltVec.lengthSq() > 1e-10) {
        orbTiltVec.normalize();
        const cassiniRad = (1.5424 * Math.PI) / 180;
        yAxisMoon
          .copy(eclPole)
          .multiplyScalar(Math.cos(cassiniRad))
          .addScaledVector(orbTiltVec, -Math.sin(cassiniRad))
          .normalize();
      }

      const tCentMoon = (snap.jdTT - 2451545.0) / 36525.0;
      const meanMoonLonDeg =
        (((218.3164477 + 481267.88123421 * tCentMoon - 0.0015786 * tCentMoon * tCentMoon) % 360) +
          360) %
        360;
      const vernalAxis = new THREE.Vector3(1, 0, 0);
      const eclYAxis = new THREE.Vector3().crossVectors(eclPole, vernalAxis).normalize();
      const trueMoonLonRad = Math.atan2(
        moonPosRelEarthEr.dot(eclYAxis),
        moonPosRelEarthEr.dot(vernalAxis)
      );
      const meanMoonLonRad = (meanMoonLonDeg * Math.PI) / 180;
      const dLamLib = Math.atan2(
        Math.sin(trueMoonLonRad - meanMoonLonRad),
        Math.cos(trueMoonLonRad - meanMoonLonRad)
      );

      const xAxisMoon = toEarthFromMoon
        .clone()
        .addScaledVector(yAxisMoon, -toEarthFromMoon.dot(yAxisMoon));
      if (xAxisMoon.lengthSq() < 1e-10) {
        xAxisMoon.set(1, 0, 0);
      } else {
        xAxisMoon.normalize().applyAxisAngle(yAxisMoon, -dLamLib);
      }
      const zAxisMoon = new THREE.Vector3().crossVectors(xAxisMoon, yAxisMoon).normalize();
      yAxisMoon.crossVectors(zAxisMoon, xAxisMoon).normalize();
      moonMesh.quaternion.setFromRotationMatrix(
        moonBasisMat.makeBasis(xAxisMoon, yAxisMoon, zAxisMoon)
      );

      const sunDirFromMoon = sunPosRelEarthEr.clone().sub(moonPosRelEarthEr).normalize();
      const camPosRelMoon = camPosRelEarthEr.clone().sub(moonPosRelEarthEr);
      moonMat.uniforms.uSunDirWorld.value.copy(sunDirFromMoon);
      moonMat.uniforms.uEarthDirFromMoon.value.copy(toEarthFromMoon);
      moonMat.uniforms.uCameraPosRelMoon.value.copy(camPosRelMoon);
      moonMat.uniforms.uMoonCenterRelEarth.value.copy(moonPosRelEarthEr);
      moonMat.uniforms.uEarthShadowDir.value.copy(snap.lunarShadow.earthShadowDir);
      moonMat.uniforms.uShadowEastUnit.value.copy(snap.lunarShadow.shadowEastUnit);
      moonMat.uniforms.uShadowNorthUnit.value.copy(snap.lunarShadow.shadowNorthUnit);
      moonMat.uniforms.uEarthUmbraEqEr.value = snap.lunarShadow.earthUmbraEqRadiusEr;
      moonMat.uniforms.uEarthUmbraPolEr.value = snap.lunarShadow.earthUmbraPolRadiusEr;
      moonMat.uniforms.uEarthPenumbraEqEr.value = snap.lunarShadow.earthPenumbraEqRadiusEr;
      moonMat.uniforms.uEarthPenumbraPolEr.value = snap.lunarShadow.earthPenumbraPolRadiusEr;
      const earthIllumFromMoon = 0.5 * (1.0 + Math.cos((snap.moonElongationDeg * Math.PI) / 180.0));
      moonMat.uniforms.uEarthshineStrength.value = observerEarthshineOnRef.current
        ? (0.14 + 0.86 * earthIllumFromMoon) * (isObserverCam ? 1.65 : 0.95)
        : 0.0;

      observerPinGroup.visible = mode !== 'SOLAR_SYSTEM' && !isObserverCam;
      observerPinGroup.position.copy(obsPinSurfaceEr);
      observerPinGroup.quaternion.setFromRotationMatrix(obsHorizonBasis);

      const showCelSphereNow =
        Boolean(vis.showCelestialSphere) && mode !== 'SOLAR_SYSTEM' && !isObserverCam;
      celestialSphereGroup.visible = showCelSphereNow;
      if (showCelSphereNow) {
        celHorizonFrameGroup.quaternion.setFromRotationMatrix(obsHorizonBasis);
        axisLine.visible = false;

        const showSphereLabels = camPosRelEarthEr.length() <= 16.0;
        for (const sp of celSpritesList) {
          sp.visible = showSphereLabels;
        }

        const fillSplitCircle = (
          aboveObj: { geo: THREE.BufferGeometry },
          belowObj: { geo: THREE.BufferGeometry },
          evalPt: (aRad: number, out: THREE.Vector3) => THREE.Vector3,
          labelSprite?: THREE.Sprite,
          labelPhaseShiftRad = 0
        ) => {
          const aboveArr = (aboveObj.geo.getAttribute('position') as THREE.BufferAttribute)
            .array as Float32Array;
          const belowArr = (belowObj.geo.getAttribute('position') as THREE.BufferAttribute)
            .array as Float32Array;
          let aCount = 0;
          let bCount = 0;
          const p0 = new THREE.Vector3();
          const p1 = new THREE.Vector3();
          let bestElev = -Infinity;
          let bestAng = 0;
          for (let i = 0; i < CEL_SEGS; i++) {
            const a0 = (i / CEL_SEGS) * Math.PI * 2;
            const a1 = ((i + 1) / CEL_SEGS) * Math.PI * 2;
            evalPt(a0, p0);
            evalPt(a1, p1);
            const midElev = 0.5 * (p0.dot(uObsZenith) + p1.dot(uObsZenith));
            if (midElev > bestElev) {
              bestElev = midElev;
              bestAng = 0.5 * (a0 + a1);
            }
            if (midElev >= 0) {
              aboveArr[aCount++] = p0.x;
              aboveArr[aCount++] = p0.y;
              aboveArr[aCount++] = p0.z;
              aboveArr[aCount++] = p1.x;
              aboveArr[aCount++] = p1.y;
              aboveArr[aCount++] = p1.z;
            } else {
              belowArr[bCount++] = p0.x;
              belowArr[bCount++] = p0.y;
              belowArr[bCount++] = p0.z;
              belowArr[bCount++] = p1.x;
              belowArr[bCount++] = p1.y;
              belowArr[bCount++] = p1.z;
            }
          }
          (aboveObj.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
          (belowObj.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
          aboveObj.geo.setDrawRange(0, aCount / 3);
          belowObj.geo.setDrawRange(0, bCount / 3);

          if (labelSprite) {
            evalPt(bestAng + labelPhaseShiftRad, p0);
            labelSprite.position.copy(p0).multiplyScalar(1.06);
          }
        };

        fillSplitCircle(
          celEqAbove,
          celEqBelow,
          (a, out) => out.set(R_CEL * Math.cos(a), 0, -R_CEL * Math.sin(a)),
          celEquatorLabel,
          -0.38
        );

        const eclBasisX = new THREE.Vector3(1, 0, 0);
        const eclBasisY = new THREE.Vector3().crossVectors(eclPole, eclBasisX).normalize();
        fillSplitCircle(
          celEclAbove,
          celEclBelow,
          (a, out) =>
            out
              .copy(eclBasisX)
              .multiplyScalar(R_CEL * Math.cos(a))
              .addScaledVector(eclBasisY, R_CEL * Math.sin(a)),
          celEclipticLabel,
          0.42
        );

        const sunUnitGeo = sunPosRelEarthEr.clone().normalize();
        const sunSinDec = THREE.MathUtils.clamp(sunUnitGeo.y, -1, 1);
        const sunParR = R_CEL * Math.sqrt(Math.max(0, 1 - sunSinDec * sunSinDec));
        const sunParY = R_CEL * sunSinDec;
        fillSplitCircle(celSunDiurnalAbove, celSunDiurnalBelow, (a, out) =>
          out.set(sunParR * Math.cos(a), sunParY, -sunParR * Math.sin(a))
        );

        const moonUnitGeo = moonPosRelEarthEr.clone().normalize();
        celApparentSunMesh.position.copy(sunUnitGeo).multiplyScalar(R_CEL);
        celApparentSunMat.opacity = sunUnitGeo.dot(uObsZenith) >= 0 ? 1.0 : 0.35;

        const geoMoonSpherePt = moonUnitGeo.clone().multiplyScalar(R_CEL);
        celGeoMoonMesh.position.copy(geoMoonSpherePt);
        celGeoMoonMat.opacity = moonUnitGeo.dot(uObsZenith) >= 0 ? 0.95 : 0.35;

        const geoRayAttr = celGeoMoonRayGeo.getAttribute('position') as THREE.BufferAttribute;
        geoRayAttr.setXYZ(0, 0, 0, 0);
        geoRayAttr.setXYZ(1, geoMoonSpherePt.x, geoMoonSpherePt.y, geoMoonSpherePt.z);
        geoRayAttr.needsUpdate = true;
        celGeoMoonRayLine.computeLineDistances();

        const pinTipPos = obsPinSurfaceEr.clone().addScaledVector(uObsZenith, 0.072);
        const topoDirToMoon = moonPosRelEarthEr.clone().sub(pinTipPos).normalize();
        const pDotD = pinTipPos.dot(topoDirToMoon);
        const pLenSq = pinTipPos.lengthSq();
        const discr = Math.max(0, pDotD * pDotD + (R_CEL * R_CEL - pLenSq));
        const tHit = -pDotD + Math.sqrt(discr);
        const topoMoonSpherePt = pinTipPos.clone().addScaledVector(topoDirToMoon, tHit);
        celTopoMoonDot.position.copy(topoMoonSpherePt);

        const topoRayAttr = celTopoMoonRayGeo.getAttribute('position') as THREE.BufferAttribute;
        topoRayAttr.setXYZ(0, pinTipPos.x, pinTipPos.y, pinTipPos.z);
        topoRayAttr.setXYZ(1, topoMoonSpherePt.x, topoMoonSpherePt.y, topoMoonSpherePt.z);
        topoRayAttr.needsUpdate = true;
      } else {
        axisLine.visible = !isObserverCam;
      }

      const shadowDir = moonPosRelEarthEr.clone().sub(sunPosRelEarthEr).normalize();
      const distMoonToEarthCenterEr = moonPosRelEarthEr.length();
      const dSmEr = moonPosRelEarthEr.distanceTo(sunPosRelEarthEr);
      const dSeEr = sunPosRelEarthEr.length();
      const tanF2 = (activeSunRadiusEr - activeMoonUmbraEr) / dSmEr;
      const tanF1 = (activeSunRadiusEr + activeMoonPenEr) / dSmEr;
      const physicalUmbraApexLenEr = activeMoonUmbraEr / Math.max(1e-6, tanF2);

      const alongForUnwrapEr = Math.max(0, snap.lunarShadow.moonDistAlongAxisEr);
      const dAlongEr =
        snap.lunarShadow.moonDistAlongAxisEr > 5
          ? snap.lunarShadow.moonDistAlongAxisEr
          : distMoonToEarthCenterEr;
      const tanF2E = (activeSunRadiusEr - 1.0) / dSeEr;
      const tanF1E = (activeSunRadiusEr + 1.0) / dSeEr;
      const tanOmega0Live = Math.tan(((UGIECIE_2X_0KM_CZERWIEN_MIN / 60.0) * Math.PI) / 180.0);
      moonMat.uniforms.uDarkCoreApexEr.value = 1.0 / Math.max(1e-6, tanF2E + tanOmega0Live);

      magnetoIceRig.update({
        visible: Boolean(vis.showMagnetosphere) && !isObserverCam,
        gmstRad: snap.gmstRad,
        sunDirWorld: sunPosRelEarthEr.clone().normalize(),
        earthShadowDir: snap.lunarShadow.earthShadowDir,
        shadowEastUnit: snap.lunarShadow.shadowEastUnit,
        shadowNorthUnit: snap.lunarShadow.shadowNorthUnit,
        moonPosRelEarthEr,
        cameraDistFromEarthEr: camPosRelEarthEr.length(),
        vEarthHelioKmPerSec: snap.vEarthHelioKmPerSec,
      });
      const earthBaseEqEr = Math.max(
        0.95,
        snap.lunarShadow.earthUmbraEqRadiusEr + alongForUnwrapEr * tanF2E
      );
      const earthBasePolEr = Math.max(
        0.95,
        snap.lunarShadow.earthUmbraPolRadiusEr + alongForUnwrapEr * tanF2E
      );
      const earthPhysicalApexLenEr = earthBaseEqEr / Math.max(1e-6, tanF2E);

      if (vis.showMoonShadow && !isObserverCam) {
        umbraConeMesh.visible = true;
        penumbraConeMesh.visible = true;
        shadowAxisLine.visible = true;

        umbraConeMesh.position.copy(moonPosRelEarthEr);
        penumbraConeMesh.position.copy(moonPosRelEarthEr);

        const quat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, -1, 0),
          shadowDir
        );
        umbraConeMesh.quaternion.copy(quat);
        penumbraConeMesh.quaternion.copy(quat);

        const penumbraEndRadiusEr = activeMoonPenEr + physicalUmbraApexLenEr * tanF1;

        updateTaperingConeVertices(
          umbraConeGeo,
          activeMoonUmbraEr,
          0.0,
          physicalUmbraApexLenEr
        );
        updateTaperingConeVertices(
          penumbraConeGeo,
          activeMoonPenEr,
          penumbraEndRadiusEr,
          physicalUmbraApexLenEr
        );

        const axisAttr = shadowAxisGeo.getAttribute('position') as THREE.BufferAttribute;
        if (vis.showBeamsFromSun) {
          sunToMoonYellowConeMesh.visible = true;
          sunToMoonYellowConeMesh.position.copy(sunPosRelEarthEr);
          sunToMoonYellowConeMesh.quaternion.copy(quat);
          updateSolarBeamConeVertices(
            sunToMoonYellowConeGeo,
            activeSunRadiusEr,
            activeMoonUmbraEr,
            dSmEr
          );
          axisAttr.setXYZ(0, sunPosRelEarthEr.x, sunPosRelEarthEr.y, sunPosRelEarthEr.z);
        } else {
          sunToMoonYellowConeMesh.visible = false;
          axisAttr.setXYZ(0, moonPosRelEarthEr.x, moonPosRelEarthEr.y, moonPosRelEarthEr.z);
        }
        const endPt = moonPosRelEarthEr
          .clone()
          .addScaledVector(shadowDir, physicalUmbraApexLenEr);
        axisAttr.setXYZ(1, endPt.x, endPt.y, endPt.z);
        axisAttr.needsUpdate = true;
      } else {
        umbraConeMesh.visible = false;
        penumbraConeMesh.visible = false;
        sunToMoonYellowConeMesh.visible = false;
        shadowAxisLine.visible = false;
      }

      if (vis.showEarthShadow && !isObserverCam) {
        earthShadowAxisLine.visible = true;
        lunarShadowCrossSectionGroup.visible = true;

        const earthShadowDir = snap.lunarShadow.earthShadowDir;
        const coneBasisMat = new THREE.Matrix4().makeBasis(
          snap.lunarShadow.shadowEastUnit,
          earthShadowDir.clone().negate(),
          snap.lunarShadow.shadowNorthUnit
        );
        const earthConeQuat = new THREE.Quaternion().setFromRotationMatrix(coneBasisMat);

        refractionSleevesGroup.visible = true;
        refractionSleevesGroup.position.set(0, 0, 0);
        refractionSleevesGroup.quaternion.copy(earthConeQuat);

        const polarRatio = Math.min(1.0, earthBasePolEr / Math.max(0.5, earthBaseEqEr));
        const dSleeveEndEr = Math.max(dAlongEr + 12.0, 82.0);

        // Zweryfikowane dwukrotne kąty ugięcia przelotowego (2 * R_h) ze ścisłej całki Bouguera (atmosfera wzorcowa 15°C, Ciddor):
        // 0 km: 65,7' (w 10°C do 68,8') · 10 km: 24,6' · 20 km: 5,6' · 30 km (warstwa ozonowa): 1,14'
        // Nachylenie granic warstw uwzględnia zbieżność geometryczną zewnętrznego brzegu tarczy Słońca (tanF2E ≈ 15,84')
        const tanOmega0 = Math.tan(((UGIECIE_2X_0KM_CZERWIEN_MIN / 60.0) * Math.PI) / 180.0);
        const tanDarkCoreInner = tanF2E + tanOmega0; // 81,5' -> koniec czarnego rdzenia braku światła ~269 tys. km (42,2 R⊕)
        const tanRef0 = tanOmega0; // środek tarczy Słońca dla 0 km -> ognisko osiowe ~334 tys. km (52,3 R⊕)
        const tanRef10 = tanF2E + Math.tan(((UGIECIE_2X_10KM_MIEDZ_MIN / 60.0) * Math.PI) / 180.0);
        const tanRef20 = tanF2E + Math.tan(((UGIECIE_2X_20KM_OZON_MIN / 60.0) * Math.PI) / 180.0);
        const tanRef35 = tanF2E + Math.tan(((UGIECIE_2X_30KM_OZON_MIN / 60.0) * Math.PI) / 180.0);

        const r0Start = 1.0;
        const r10Start = 1.0 + 10.0 / EARTH_RADIUS_KM;
        const r20Start = 1.0 + 20.0 / EARTH_RADIUS_KM;
        const r35Start = 1.0 + 30.0 / EARTH_RADIUS_KM;

        const zDarkCoreEqEr = r0Start / tanDarkCoreInner;
        const zFocus0EqEr = r0Start / tanRef0;
        const zFocus0PolEr = (r0Start * polarRatio) / tanRef0;
        // Astygmatyczna kaustyka elipsoidy Ziemi: w miejscu ogniska równikowego (zFocus0EqEr) promienie biegunowe już się przecięły o ~1125 km wcześniej!
        const r0PolAtEqFocus = Math.max(0.002, (zFocus0EqEr - zFocus0PolEr) * tanRef0);
        const r0PostEq = Math.max(0.002, (dSleeveEndEr - zFocus0EqEr) * tanRef0);
        const r0PostPol = Math.max(0.002, (dSleeveEndEr - zFocus0PolEr) * tanRef0);

        const r10EndEq = Math.max(0.002, r10Start - dSleeveEndEr * tanRef10);
        const r10EndPol = Math.max(0.002, r10Start * polarRatio - dSleeveEndEr * tanRef10);
        const r20EndEq = Math.max(0.002, r20Start - dSleeveEndEr * tanRef20);
        const r20EndPol = Math.max(0.002, r20Start * polarRatio - dSleeveEndEr * tanRef20);
        const r35EndEq = Math.max(0.002, r35Start - dSleeveEndEr * tanRef35);
        const r35EndPol = Math.max(0.002, r35Start * polarRatio - dSleeveEndEr * tanRef35);
        const rGeomEndEq = Math.max(0.0, earthBaseEqEr - dSleeveEndEr * tanF2E);
        const rGeomEndPol = Math.max(0.0, earthBasePolEr - dSleeveEndEr * tanF2E);
        const rPenEndEq = earthBaseEqEr + dSleeveEndEr * tanF1E;
        const rPenEndPol = earthBasePolEr + dSleeveEndEr * tanF1E;

        earthUmbraConeMesh.visible = true;
        earthPenumbraConeMesh.visible = true;
        updateEllipticalConeVertices(
          earthUmbraConeGeo,
          earthBaseEqEr,
          earthBasePolEr,
          Math.max(0.002, rGeomEndEq),
          Math.max(0.002, rGeomEndPol),
          dSleeveEndEr
        );
        updateEllipticalConeVertices(
          earthPenumbraConeGeo,
          earthBaseEqEr,
          earthBasePolEr,
          rPenEndEq,
          rPenEndPol,
          dSleeveEndEr
        );

        updateEllipticalConeVertices(
          darkUmbraCoreGeo,
          r0Start,
          r0Start * polarRatio,
          0.001,
          0.001,
          zDarkCoreEqEr
        );
        updateEllipticalConeVertices(
          ref0PreGeo,
          r0Start,
          r0Start * polarRatio,
          0.002,
          r0PolAtEqFocus,
          zFocus0EqEr
        );
        ref0PostMesh.position.set(0, -zFocus0EqEr, 0);
        updateEllipticalConeVertices(
          ref0PostGeo,
          0.002,
          r0PolAtEqFocus,
          r0PostEq,
          r0PostPol,
          Math.max(1.0, dSleeveEndEr - zFocus0EqEr)
        );
        updateEllipticalConeVertices(
          ref10Geo,
          r10Start,
          r10Start * polarRatio,
          r10EndEq,
          r10EndPol,
          dSleeveEndEr
        );
        updateEllipticalConeVertices(
          ref20Geo,
          r20Start,
          r20Start * polarRatio,
          r20EndEq,
          r20EndPol,
          dSleeveEndEr
        );
        updateEllipticalConeVertices(
          ref35Geo,
          r35Start,
          r35Start * polarRatio,
          r35EndEq,
          r35EndPol,
          dSleeveEndEr
        );

        const updateRingRays = (
          geo: THREE.BufferGeometry,
          sx: number,
          sz: number,
          ex: number,
          ez: number,
          yStart: number,
          yEnd: number
        ) => {
          const attr = geo.getAttribute('position') as THREE.BufferAttribute;
          for (let k = 0; k < RAY_COUNT; k++) {
            const ang = (k / RAY_COUNT) * Math.PI * 2;
            const cx = Math.cos(ang);
            const cz = Math.sin(ang);
            attr.setXYZ(k * 2, cx * sx, yStart, cz * sz);
            attr.setXYZ(k * 2 + 1, cx * ex, yEnd, cz * ez);
          }
          attr.needsUpdate = true;
        };

        updateRingRays(
          geomUmbraRays.geo,
          earthBaseEqEr,
          earthBasePolEr,
          rGeomEndEq,
          rGeomEndPol,
          0,
          -dSleeveEndEr
        );
        updateRingRays(
          ref0Rays.geo,
          r0Start,
          r0Start * polarRatio,
          -r0PostEq,
          -r0PostPol,
          0,
          -dSleeveEndEr
        );
        updateRingRays(
          ref10Rays.geo,
          r10Start,
          r10Start * polarRatio,
          r10EndEq,
          r10EndPol,
          0,
          -dSleeveEndEr
        );
        updateRingRays(
          ref20Rays.geo,
          r20Start,
          r20Start * polarRatio,
          r20EndEq,
          r20EndPol,
          0,
          -dSleeveEndEr
        );
        updateRingRays(
          ref35InnerRays.geo,
          r35Start,
          r35Start * polarRatio,
          r35EndEq,
          r35EndPol,
          0,
          -dSleeveEndEr
        );

        ozoneTerminatorRing.scale.set(r35Start, 1.0, r35Start * polarRatio);
        midRing16Ozone.position.set(0, -16, 0);
        midRing16Ozone.scale.set(
          Math.max(0.02, r35Start - 16 * tanRef35),
          1.0,
          Math.max(0.02, r35Start * polarRatio - 16 * tanRef35)
        );
        midRing32Ozone.position.set(0, -32, 0);
        midRing32Ozone.scale.set(
          Math.max(0.02, r35Start - 32 * tanRef35),
          1.0,
          Math.max(0.02, r35Start * polarRatio - 32 * tanRef35)
        );
        midRing16Ref0.position.set(0, -16, 0);
        midRing16Ref0.scale.set(
          Math.max(0.02, r0Start - 16 * tanRef0),
          1.0,
          Math.max(0.02, r0Start * polarRatio - 16 * tanRef0)
        );
        midRing32Ref0.position.set(0, -32, 0);
        midRing32Ref0.scale.set(
          Math.max(0.02, r0Start - 32 * tanRef0),
          1.0,
          Math.max(0.02, r0Start * polarRatio - 32 * tanRef0)
        );

        const eAxisAttr = earthShadowAxisGeo.getAttribute('position') as THREE.BufferAttribute;
        if (vis.showBeamsFromSun) {
          sunToEarthRays.lines.visible = true;
          updateRingRays(
            sunToEarthRays.geo,
            activeSunRadiusEr,
            activeSunRadiusEr,
            earthBaseEqEr,
            earthBasePolEr,
            dSeEr,
            0
          );
          eAxisAttr.setXYZ(0, sunPosRelEarthEr.x, sunPosRelEarthEr.y, sunPosRelEarthEr.z);
        } else {
          sunToEarthRays.lines.visible = false;
          eAxisAttr.setXYZ(0, 0, 0, 0);
        }
        eAxisAttr.setXYZ(
          1,
          earthShadowDir.x * earthPhysicalApexLenEr,
          earthShadowDir.y * earthPhysicalApexLenEr,
          earthShadowDir.z * earthPhysicalApexLenEr
        );
        eAxisAttr.needsUpdate = true;

        lunarShadowCrossSectionGroup.position
          .copy(earthShadowDir)
          .multiplyScalar(dAlongEr);
        const ringBasisMat = new THREE.Matrix4().makeBasis(
          snap.lunarShadow.shadowEastUnit,
          snap.lunarShadow.shadowNorthUnit,
          earthShadowDir
        );
        lunarShadowCrossSectionGroup.quaternion.setFromRotationMatrix(ringBasisMat);
        const ringUmbraEqEr =
          snap.lunarShadow.moonDistAlongAxisEr > 5
            ? snap.lunarShadow.earthUmbraEqRadiusEr
            : Math.max(0.0, earthBaseEqEr - dAlongEr * tanF2E);
        const ringUmbraPolEr =
          snap.lunarShadow.moonDistAlongAxisEr > 5
            ? snap.lunarShadow.earthUmbraPolRadiusEr
            : Math.max(0.0, earthBasePolEr - dAlongEr * tanF2E);
        const ringPenEqEr =
          snap.lunarShadow.moonDistAlongAxisEr > 5
            ? snap.lunarShadow.earthPenumbraEqRadiusEr
            : earthBaseEqEr + dAlongEr * tanF1E;
        const ringPenPolEr =
          snap.lunarShadow.moonDistAlongAxisEr > 5
            ? snap.lunarShadow.earthPenumbraPolRadiusEr
            : earthBasePolEr + dAlongEr * tanF1E;
        lunarUmbraRingLine.scale.set(ringUmbraEqEr, ringUmbraPolEr, 1.0);
        lunarUmbraDiscMesh.scale.set(ringUmbraEqEr, ringUmbraPolEr, 1.0);
        lunarPenumbraRingLine.scale.set(ringPenEqEr, ringPenPolEr, 1.0);

        const pureBareEqEr = Math.max(0.02, 1.0 - dAlongEr * tanF2E);
        const pureBarePolEr = Math.max(0.02, EARTH_POLAR_SCALE - dAlongEr * tanF2E);
        const hasCatalogAtmoPatch = snap.physicsConfig.earthShadowAtmoPatch !== 'NONE_0KM';
        lunarPureBareUmbraRingLine.visible = hasCatalogAtmoPatch;
        if (hasCatalogAtmoPatch) {
          lunarPureBareUmbraRingLine.scale.set(pureBareEqEr, pureBarePolEr, 1.0);
        }

        const r0MoonEq = Math.abs(r0Start - dAlongEr * tanRef0);
        const r0MoonPol = Math.abs(r0Start * polarRatio - dAlongEr * tanRef0);
        const r10MoonEq = Math.max(0.02, r10Start - dAlongEr * tanRef10);
        const r10MoonPol = Math.max(0.02, r10Start * polarRatio - dAlongEr * tanRef10);
        const r20MoonEq = Math.max(0.02, r20Start - dAlongEr * tanRef20);
        const r20MoonPol = Math.max(0.02, r20Start * polarRatio - dAlongEr * tanRef20);
        const r35MoonEq = Math.max(0.02, r35Start - dAlongEr * tanRef35);
        const r35MoonPol = Math.max(0.02, r35Start * polarRatio - dAlongEr * tanRef35);
        lunarRef0RingLine.scale.set(r0MoonEq, r0MoonPol, 1.0);
        lunarRef10RingLine.scale.set(r10MoonEq, r10MoonPol, 1.0);
        lunarRef20RingLine.scale.set(r20MoonEq, r20MoonPol, 1.0);
        lunarRef35RingLine.scale.set(r35MoonEq, r35MoonPol, 1.0);

        const rMesoStartEr = 1.0 + HERALD_SREDNIA_SCIANA_KM / EARTH_RADIUS_KM;
        const rMesoMoonEq = Math.max(0.02, rMesoStartEr - dAlongEr * tanF2E);
        const rMesoMoonPol = Math.max(0.02, rMesoStartEr * polarRatio - dAlongEr * tanF2E);
        lunarMesoIceRingLine.scale.set(rMesoMoonEq, rMesoMoonPol, 1.0);
      } else {
        earthUmbraConeMesh.visible = false;
        earthPenumbraConeMesh.visible = false;
        refractionSleevesGroup.visible = false;
        sunToEarthRedConeMesh.visible = false;
        earthShadowAxisLine.visible = false;
        lunarShadowCrossSectionGroup.visible = false;
      }

      const moonOrb = snap.moonOsculatingOrbit;
      const moonOrbNormEq = moonOrb.orbitNormalEq;
      const eclipticNormEq = snap.eclipticNormalEq;
      const eclXAxisEq = new THREE.Vector3(1, 0, 0);
      const eclYAxisEq = new THREE.Vector3().crossVectors(eclipticNormEq, eclXAxisEq);
      if (eclYAxisEq.lengthSq() < 1e-10) eclYAxisEq.set(0, 0, -1);
      else eclYAxisEq.normalize();

      const wrapDegSigned = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;
      const eclDirAtLon = (lonDeg: number): THREE.Vector3 => {
        const rad = (lonDeg * Math.PI) / 180;
        return eclXAxisEq
          .clone()
          .multiplyScalar(Math.cos(rad))
          .addScaledVector(eclYAxisEq, Math.sin(rad))
          .normalize();
      };
      const pointLonOnEcl = (v: THREE.Vector3): number => {
        const a = Math.atan2(v.dot(eclYAxisEq), v.dot(eclXAxisEq));
        return (((a * 180) / Math.PI) % 360 + 360) % 360;
      };

      const moonTrackPts =
        snap.moonOpenOrbitPointsEr && snap.moonOpenOrbitPointsEr.length >= 2
          ? snap.moonOpenOrbitPointsEr
          : [
              snap.physicalAscNodePointEr,
              snap.physicalApogeePointEr,
              snap.physicalDescNodePointEr,
              snap.physicalPerigeePointEr,
            ];

      const sampleTrackPointAtEclLon = (
        pts: THREE.Vector3[],
        targetLonDeg: number,
        forceEclipticPlane = false
      ): THREE.Vector3 => {
        const targetDirEcl = eclDirAtLon(targetLonDeg);
        if (!pts || pts.length < 2) {
          return targetDirEcl.multiplyScalar(60.2);
        }
        let bestInterp: THREE.Vector3 | null = null;
        let bestAbsDiff = Number.POSITIVE_INFINITY;
        let closestPt = pts[0];

        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = pts[i];
          const p1 = pts[i + 1];
          const d0 = wrapDegSigned(pointLonOnEcl(p0) - targetLonDeg);
          const d1 = wrapDegSigned(pointLonOnEcl(p1) - targetLonDeg);
          const abs0 = Math.abs(d0);
          if (abs0 < bestAbsDiff) {
            bestAbsDiff = abs0;
            closestPt = p0;
          }
          const step = d1 - d0;
          if (Math.abs(step) < 60 && ((d0 <= 0 && d1 >= 0) || (d0 >= 0 && d1 <= 0))) {
            const t = Math.abs(step) > 1e-6 ? THREE.MathUtils.clamp(-d0 / step, 0, 1) : 0;
            bestInterp = p0.clone().lerp(p1, t);
            break;
          }
        }
        const lastP = pts[pts.length - 1];
        if (Math.abs(wrapDegSigned(pointLonOnEcl(lastP) - targetLonDeg)) < bestAbsDiff) {
          closestPt = lastP;
        }

        const chosen =
          bestInterp ?? targetDirEcl.clone().multiplyScalar(Math.max(50, closestPt.length()));
        if (forceEclipticPlane) {
          return targetDirEcl.multiplyScalar(Math.max(50, chosen.length()));
        }
        return chosen;
      };

      // Punkty księżycowe na orbicie 3D zsynchronizowane 1:1 z tarczą kosmogramu (Średnia Lilith i Selena ściśle w opozycji 180°, osobno Prawdziwa Lilith oraz Węzły ☊/☋)
      const ascNodePtEr = sampleTrackPointAtEclLon(moonTrackPts, snap.chartAscNodeLonDeg, true);
      const descNodePtEr = sampleTrackPointAtEclLon(moonTrackPts, snap.chartDescNodeLonDeg, true);
      const meanLilithPtEr = sampleTrackPointAtEclLon(
        moonTrackPts,
        snap.chartMeanLilithLonDeg,
        false
      );
      const selenaPtEr = sampleTrackPointAtEclLon(moonTrackPts, snap.chartSelenaLonDeg, false);
      const trueLilithPtEr = sampleTrackPointAtEclLon(
        moonTrackPts,
        snap.chartTrueLilithLonDeg,
        false
      );

      const ascDistEr = ascNodePtEr.length();
      const descDistEr = descNodePtEr.length();
      const meanLilithDistEr = meanLilithPtEr.length();
      const selenaDistEr = selenaPtEr.length();
      const trueLilithDistEr = trueLilithPtEr.length();

      const ascDirEq = eclDirAtLon(snap.chartAscNodeLonDeg);
      const descDirEq = ascDirEq.clone().negate();
      const meanLilithDir =
        meanLilithDistEr > 1e-6
          ? meanLilithPtEr.clone().divideScalar(meanLilithDistEr)
          : eclDirAtLon(snap.chartMeanLilithLonDeg);
      const selenaDir =
        selenaDistEr > 1e-6
          ? selenaPtEr.clone().divideScalar(selenaDistEr)
          : eclDirAtLon(snap.chartSelenaLonDeg);
      const trueLilithDir =
        trueLilithDistEr > 1e-6
          ? trueLilithPtEr.clone().divideScalar(trueLilithDistEr)
          : eclDirAtLon(snap.chartTrueLilithLonDeg);

      const camDistFromEarthEr = camPosRelEarthEr.length();
      const isOrbitOverview = mode !== 'SOLAR_SYSTEM' && !isObserverCam && camDistFromEarthEr > 12.0;

      if (!isObserverCam && (vis.showLunarNodes || vis.showLilith || vis.showOrbitsAndLabels)) {
        moonOrbitGroup.visible = true;
        const perpInEcl = new THREE.Vector3().crossVectors(eclipticNormEq, ascDirEq).normalize();

        const showMoonTrack = vis.showOrbitsAndLabels || vis.showLunarNodes || vis.showLilith;
        const eclPts =
          snap.moonTrajectoryEclipticPointsEr && snap.moonTrajectoryEclipticPointsEr.length >= 2
            ? snap.moonTrajectoryEclipticPointsEr
            : moonTrackPts.map((p) =>
                p.clone().addScaledVector(eclipticNormEq, -p.dot(eclipticNormEq))
              );

        moonOrbitLineGeo.setFromPoints(moonTrackPts);
        eclipticRefRingGeo.setFromPoints(eclPts);

        const firstPt = moonTrackPts[0];
        const lastPt = moonTrackPts[moonTrackPts.length - 1];
        const gapAttr = moonOrbitGapGeo.getAttribute('position') as THREE.BufferAttribute;
        gapAttr.setXYZ(0, firstPt.x, firstPt.y, firstPt.z);
        gapAttr.setXYZ(1, lastPt.x, lastPt.y, lastPt.z);
        gapAttr.needsUpdate = true;
        moonOrbitGapLine.visible = showMoonTrack && mode !== 'SOLAR_SYSTEM';

        const firstEcl = eclPts[0];
        const lastEcl = eclPts[eclPts.length - 1];
        const eclGapAttr = eclipticGapGeo.getAttribute('position') as THREE.BufferAttribute;
        eclGapAttr.setXYZ(0, firstEcl.x, firstEcl.y, firstEcl.z);
        eclGapAttr.setXYZ(1, lastEcl.x, lastEcl.y, lastEcl.z);
        eclGapAttr.needsUpdate = true;
        eclipticGapLine.visible = vis.showLunarNodes && mode !== 'SOLAR_SYSTEM';

        // Promień pomiarowy bieżącej odległości Ziemia -> Księżyc
        const showLiveMoonRadius =
          mode !== 'SOLAR_SYSTEM' && showOrbitDimensionsRef.current && vis.showOrbitsAndLabels;
        earthToMoonRadiusLine.visible = showLiveMoonRadius;
        if (showLiveMoonRadius) {
          const radAttr = earthToMoonRadiusGeo.getAttribute('position') as THREE.BufferAttribute;
          radAttr.setXYZ(0, 0, 0, 0);
          radAttr.setXYZ(1, moonPosRelEarthEr.x, moonPosRelEarthEr.y, moonPosRelEarthEr.z);
          radAttr.needsUpdate = true;
          earthToMoonRadiusLine.computeLineDistances();
        }

        const halfWMoon = THREE.MathUtils.clamp(camDistFromEarthEr * 0.0012, 0.035, 0.19);
        const halfWEcl = THREE.MathUtils.clamp(camDistFromEarthEr * 0.001, 0.03, 0.15);
        moonOrbitRibbon.mesh.visible = isOrbitOverview && showMoonTrack;
        eclipticRibbon.mesh.visible = isOrbitOverview && vis.showLunarNodes;
        moonOrbitLine.visible = showMoonTrack && !isOrbitOverview;
        eclipticRefRing.visible = vis.showLunarNodes && !isOrbitOverview;

        if (isOrbitOverview) {
          const ribbonKey = `${snap.jdTT.toFixed(5)}|${Math.round(halfWMoon * 80)}|${showMoonTrack ? 1 : 0}|${vis.showLunarNodes ? 1 : 0}`;
          if (ribbonKey !== lastRibbonCacheKey) {
            lastRibbonCacheKey = ribbonKey;
            if (showMoonTrack) {
              updateCrossedOrbitRibbon(
                moonOrbitRibbon.geo,
                moonTrackPts,
                moonOrbNormEq,
                halfWMoon,
                false
              );
            }
            if (vis.showLunarNodes) {
              updateCrossedOrbitRibbon(
                eclipticRibbon.geo,
                eclPts,
                eclipticNormEq,
                halfWEcl,
                false
              );
            }
          }
        }

        ascNodeMesh.visible = vis.showLunarNodes;
        descNodeMesh.visible = vis.showLunarNodes;
        lineOfNodes.visible = vis.showLunarNodes;

        ascNodeMesh.position.copy(ascNodePtEr);
        descNodeMesh.position.copy(descNodePtEr);

        const nodeAttr = lineOfNodesGeo.getAttribute('position') as THREE.BufferAttribute;
        nodeAttr.setXYZ(0, ascNodePtEr.x, ascNodePtEr.y, ascNodePtEr.z);
        nodeAttr.setXYZ(1, descNodePtEr.x, descNodePtEr.y, descNodePtEr.z);
        nodeAttr.needsUpdate = true;
        lineOfNodes.computeLineDistances();

        nodeLimitsGroup.visible =
          mode !== 'SOLAR_SYSTEM' && (vis.showLunarNodes || showHoroscopeDialsRef.current);
        const showDial =
          mode !== 'SOLAR_SYSTEM' &&
          showHoroscopeDialsRef.current &&
          (vis.showLunarNodes || vis.showOrbitsAndLabels || vis.showLilith);
        lunarHoroscopeDialGroup.visible = showDial;

        const lim = computeLiveNodeLimitsDeg(snap);
        const incRad = (lim.incDeg * Math.PI) / 180;
        const perpFromAscOrb = new THREE.Vector3().crossVectors(moonOrbNormEq, ascDirEq).normalize();

        if (showDial) {
          // Tarcza Zodiaku ułożona ściśle w płaszczyźnie ekliptyki (0° Barana = eclXAxisEq), zgodna 1:1 z ruchem tarczy na kosmogramie
          lunarHoroscopeDialGroup.quaternion.setFromRotationMatrix(
            new THREE.Matrix4().makeBasis(eclXAxisEq, eclipticNormEq, eclYAxisEq.clone().negate())
          );

          const showDialBadges = vis.showLabels;
          horoscopeDialBadgesGroup.visible = showDialBadges;
          if (showDialBadges) {
            const fmtDialDegStr = (lonVal: number) => {
              const norm = ((lonVal % 360) + 360) % 360;
              const signIdx = Math.floor(norm / 30);
              const inSign = norm - signIdx * 30;
              const d = Math.floor(inSign);
              const m = Math.floor((inSign - d) * 60);
              const sym = ZODIAC_SIGNS[signIdx]?.symbol ?? '';
              return `${String(d).padStart(2, '0')}°${sym}${String(m).padStart(2, '0')}'`;
            };

            const badgeItems: Array<{
              id: string;
              symbol: string;
              lon: number;
              color: string;
              isRetro: boolean;
            }> = [
              {
                id: 'Sun',
                symbol: '☉',
                lon: snap.sunEclipticLonDeg,
                color: '#facc15',
                isRetro: false,
              },
              {
                id: 'Moon',
                symbol: '☾',
                lon: snap.moonEclipticLonDeg,
                color: '#f8fafc',
                isRetro: false,
              },
            ];
            if (vis.showLilith) {
              badgeItems.push(
                {
                  id: 'Lilith',
                  symbol: '⚸',
                  lon: snap.chartMeanLilithLonDeg,
                  color: '#f43f5e',
                  isRetro: false,
                },
                {
                  id: 'TrueLilith',
                  symbol: '⚸ᵀ',
                  lon: snap.chartTrueLilithLonDeg,
                  color: '#d946ef',
                  isRetro: snap.chartTrueLilithRetrograde,
                },
                {
                  id: 'Selena',
                  symbol: '⯝',
                  lon: snap.chartSelenaLonDeg,
                  color: '#38bdf8',
                  isRetro: false,
                }
              );
            }
            if (vis.showLunarNodes) {
              badgeItems.push(
                {
                  id: 'AscNode',
                  symbol: '☊',
                  lon: snap.chartAscNodeLonDeg,
                  color: '#10b981',
                  isRetro: snap.chartNodesRetrograde,
                },
                {
                  id: 'DescNode',
                  symbol: '☋',
                  lon: snap.chartDescNodeLonDeg,
                  color: '#10b981',
                  isRetro: snap.chartNodesRetrograde,
                }
              );
            }
            const badgesKey = badgeItems
              .map((b) => `${b.id}:${b.lon.toFixed(1)}:${b.isRetro ? 'R' : 'D'}`)
              .join('|');

            if (badgesKey !== lastBadgesCacheKey) {
              lastBadgesCacheKey = badgesKey;
              clearGroup(horoscopeDialBadgesGroup);

              const sorted = [...badgeItems].sort((a, b) => a.lon - b.lon);
              const dispDegs = sorted.map((b) => b.lon);
              const minSepDeg = 4.8;
              for (let iter = 0; iter < 64; iter++) {
                for (let i = 0; i < dispDegs.length; i++) {
                  const next = (i + 1) % dispDegs.length;
                  let delta = (((dispDegs[next] - dispDegs[i]) % 360) + 360) % 360;
                  if (delta > 180) delta -= 360;
                  if (delta >= 0 && delta < minSepDeg) {
                    const push = (minSepDeg - delta) * 0.5;
                    dispDegs[i] = (dispDegs[i] - push + 360) % 360;
                    dispDegs[next] = (dispDegs[next] + push + 360) % 360;
                  }
                }
              }

              const rTickIn = dialRIn - 0.35;
              const rTickOut = dialROut + 0.65;
              const rBadge = dialROut + 1.45;
              const dialY = 0.04;
              const maxAniso = renderer.capabilities.getMaxAnisotropy() ?? 8;

              sorted.forEach((b, k) => {
                const trueAng = getCCWAngle(b.lon);
                const dispAng = getCCWAngle(dispDegs[k]);
                const col = new THREE.Color(b.color);
                const tickStart = ccwVecXZ(rTickIn, trueAng, dialY);
                const tickEnd = ccwVecXZ(rTickOut, trueAng, dialY);

                if (b.id === 'Sun') {
                  const sunSpokeLine = new THREE.Line(
                    new THREE.BufferGeometry().setFromPoints([
                      ccwVecXZ(2.4, trueAng, dialY),
                      tickStart,
                    ]),
                    new THREE.LineDashedMaterial({
                      color: 0xfacc15,
                      dashSize: 2.0,
                      gapSize: 1.4,
                      transparent: true,
                      opacity: 0.52,
                    })
                  );
                  sunSpokeLine.computeLineDistances();
                  horoscopeDialBadgesGroup.add(sunSpokeLine);
                }

                horoscopeDialBadgesGroup.add(
                  new THREE.Line(
                    new THREE.BufferGeometry().setFromPoints([tickStart, tickEnd]),
                    new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.94 })
                  )
                );

                const badgeAnchor = ccwVecXZ(rBadge, dispAng, dialY + 0.04);
                horoscopeDialBadgesGroup.add(
                  new THREE.Line(
                    new THREE.BufferGeometry().setFromPoints([
                      tickEnd,
                      ccwVecXZ(rBadge - 0.15, dispAng, dialY + 0.02),
                    ]),
                    new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.68 })
                  )
                );

                const badge = createRadialHouseDegreeBadge(
                  b.id,
                  b.symbol,
                  fmtDialDegStr(b.lon),
                  b.color,
                  b.isRetro,
                  false,
                  5.4,
                  badgeAnchor,
                  dispAng,
                  maxAniso
                );
                horoscopeDialBadgesGroup.add(badge);
              });
            }
          }
        }

        const showCaptureNodes = vis.showLunarNodes;
        ascOuterEllipse.visible = showCaptureNodes;
        descOuterEllipse.visible = showCaptureNodes;
        ascUmbraEllipse.visible = showCaptureNodes;
        descUmbraEllipse.visible = showCaptureNodes;

        if (showCaptureNodes) {
          const placeNodeEllipse = (
            group: THREE.Group,
            nodeDir: THREE.Vector3,
            nodeDistEr: number,
            tangentDir: THREE.Vector3,
            halfDeg: number,
            minHeightEr: number
          ) => {
            const halfRad = (halfDeg * Math.PI) / 180;
            const halfWidthEr = nodeDistEr * Math.sin(halfRad);
            const halfHeightEr = Math.max(minHeightEr, halfWidthEr * Math.sin(incRad) * 1.25);
            group.position.copy(nodeDir).multiplyScalar(nodeDistEr * Math.cos(halfRad));
            group.quaternion.setFromRotationMatrix(
              new THREE.Matrix4().makeBasis(tangentDir, eclipticNormEq, nodeDir)
            );
            group.scale.set(halfWidthEr, halfHeightEr, 1.0);
          };

          placeNodeEllipse(ascOuterEllipse, ascDirEq, ascDistEr, perpInEcl, lim.dlOuterDeg, 2.8);
          placeNodeEllipse(descOuterEllipse, descDirEq, descDistEr, perpInEcl.clone().negate(), lim.dlOuterDeg, 2.8);
          placeNodeEllipse(ascUmbraEllipse, ascDirEq, ascDistEr, perpInEcl, lim.dlLunarUmbraDeg, 1.9);
          placeNodeEllipse(descUmbraEllipse, descDirEq, descDistEr, perpInEcl.clone().negate(), lim.dlLunarUmbraDeg, 1.9);

          const showAng = showNodeAnglesRef.current;
          nodeSpokesLines.visible = showAng;
          ascAngleArc.line.visible = showAng;
          descAngleArc.line.visible = showAng;
          if (showAng) {
            const halfRad = (lim.dlOuterDeg * Math.PI) / 180;
            const spokePts: THREE.Vector3[] = [];
            const buildAngleArc = (baseAng: number, rArc: number) => {
              const pts: THREE.Vector3[] = [];
              for (let i = 0; i <= 28; i++) {
                const a = baseAng - halfRad + (i / 28) * 2 * halfRad;
                pts.push(
                  ascDirEq
                    .clone()
                    .multiplyScalar(Math.cos(a) * rArc)
                    .addScaledVector(perpInEcl, Math.sin(a) * rArc)
                );
              }
              return pts;
            };
            for (const [base, nodeDist] of [
              [0, ascDistEr],
              [Math.PI, descDistEr],
            ] as const) {
              for (const sgn of [-1, 1]) {
                const a = base + sgn * halfRad;
                const d = ascDirEq
                  .clone()
                  .multiplyScalar(Math.cos(a))
                  .addScaledVector(perpInEcl, Math.sin(a));
                spokePts.push(new THREE.Vector3(0, 0, 0), d.multiplyScalar(nodeDist));
              }
            }
            nodeSpokesGeo.setFromPoints(spokePts);
            nodeSpokesLines.computeLineDistances();
            ascAngleArc.geo.setFromPoints(buildAngleArc(0, 22));
            ascAngleArc.line.computeLineDistances();
            descAngleArc.geo.setFromPoints(buildAngleArc(Math.PI, 22));
            descAngleArc.line.computeLineDistances();
          }
        } else {
          nodeSpokesLines.visible = false;
          ascAngleArc.line.visible = false;
          descAngleArc.line.visible = false;
        }


        const showDimsNow = showOrbitDimensionsRef.current;
        const showAngNow = showNodeAnglesRef.current;
        const pMoonGap =
          snap.physicalMaxTiltOrbPointEr.lengthSq() > 1
            ? snap.physicalMaxTiltOrbPointEr
            : perpFromAscOrb.clone().negate().multiplyScalar(60);
        const pFootGap =
          snap.physicalMaxTiltFootPointEr.lengthSq() > 1
            ? snap.physicalMaxTiltFootPointEr
            : pMoonGap.clone().addScaledVector(eclipticNormEq, -pMoonGap.dot(eclipticNormEq));
        const vertDistEr = pMoonGap.distanceTo(pFootGap);
        const showVertGapArrow =
          mode !== 'SOLAR_SYSTEM' &&
          !isObserverCam &&
          vis.showLunarNodes &&
          (showDimsNow || showAngNow) &&
          vertDistEr > 0.25;
        verticalGapArrowLines.visible = showVertGapArrow;
        if (showVertGapArrow) {
          const arrowDir = pMoonGap.clone().sub(pFootGap).normalize();
          const headLen = Math.min(1.25, vertDistEr * 0.24);
          const headRad = headLen * 0.45;
          const b1 = ascDirEq.clone().multiplyScalar(headRad);
          const b2 = pFootGap.clone().normalize().multiplyScalar(headRad);
          const pTopBase = pMoonGap.clone().addScaledVector(arrowDir, -headLen);
          const pBotBase = pFootGap.clone().addScaledVector(arrowDir, headLen);
          verticalGapArrowGeo.setFromPoints([
            pFootGap,
            pMoonGap,
            pMoonGap,
            pTopBase.clone().add(b1),
            pMoonGap,
            pTopBase.clone().sub(b1),
            pMoonGap,
            pTopBase.clone().add(b2),
            pMoonGap,
            pTopBase.clone().sub(b2),
            pFootGap,
            pBotBase.clone().add(b1),
            pFootGap,
            pBotBase.clone().sub(b1),
            pFootGap,
            pBotBase.clone().add(b2),
            pFootGap,
            pBotBase.clone().sub(b2),
          ]);
        }

        const showMidSprites =
          mode !== 'SOLAR_SYSTEM' && !isObserverCam && vis.showLabels && (showDimsNow || showAngNow);
        dialMidSpritesGroup.visible = showMidSprites;
        if (showMidSprites) {
          const meanLilithKmStr = ((meanLilithDistEr * EARTH_RADIUS_KM) / 1000)
            .toFixed(1)
            .replace('.', ',');
          const selenaKmStr = ((selenaDistEr * EARTH_RADIUS_KM) / 1000)
            .toFixed(1)
            .replace('.', ',');
          const trueLilithKmStr = ((trueLilithDistEr * EARTH_RADIUS_KM) / 1000)
            .toFixed(1)
            .replace('.', ',');
          const ascKmStr = ((ascDistEr * EARTH_RADIUS_KM) / 1000).toFixed(1).replace('.', ',');
          const descKmStr = ((descDistEr * EARTH_RADIUS_KM) / 1000).toFixed(1).replace('.', ',');
          const liveMoonKmStr = (snap.moonDistanceKm / 1000).toFixed(1).replace('.', ',');
          const vertKmVal = Math.round((vertDistEr * EARTH_RADIUS_KM) / 1000);
          const earthAuMln = (snap.sunDistanceKm / 1e6).toFixed(1).replace('.', ',');
          const totAngStr = (lim.dlOuterDeg * 2).toFixed(1).replace('.', ',');
          const halfAngStr = lim.dlOuterDeg.toFixed(1).replace('.', ',');
          const incStr = lim.incDeg.toFixed(2).replace('.', ',');

          const spritesKey = [
            showDimsNow ? 'D1' : 'D0',
            showAngNow ? 'A1' : 'A0',
            vis.showLilith ? 'L1' : 'L0',
            vis.showLunarNodes ? 'N1' : 'N0',
            vis.showOrbitsAndLabels ? 'O1' : 'O0',
            meanLilithKmStr,
            selenaKmStr,
            trueLilithKmStr,
            ascKmStr,
            descKmStr,
            liveMoonKmStr,
            vertKmVal,
            earthAuMln,
            totAngStr,
            incStr,
            Math.round(snap.moonEclipticLonDeg * 4),
            Math.round(snap.chartAscNodeLonDeg * 4),
            Math.round(snap.chartMeanLilithLonDeg * 4),
            Math.round(snap.chartTrueLilithLonDeg * 4),
            Math.round(snap.earthHelioLonDeg * 4),
          ].join('|');

          if (spritesKey !== lastSpritesCacheKey) {
            lastSpritesCacheKey = spritesKey;
            clearGroup(dialMidSpritesGroup);
            const maxAniso = renderer.capabilities.getMaxAnisotropy() ?? 8;

            const addFlatRayDim = (
              txt: string,
              col: string,
              anchorPos: THREE.Vector3,
              rayDir: THREE.Vector3,
              planeNorm: THREE.Vector3,
              sideOffsetEr: number,
              heightEr = 2.05
            ) => {
              const mesh = createFlatRayDimMesh(txt, col, heightEr, maxAniso);
              const textX = rayDir.clone().normalize();
              if (textX.dot(eclXAxisEq) < -0.01) textX.negate();
              const textZ = new THREE.Vector3().crossVectors(textX, planeNorm).normalize();
              mesh.quaternion.setFromRotationMatrix(
                new THREE.Matrix4().makeBasis(textX, planeNorm, textZ)
              );
              mesh.position
                .copy(anchorPos)
                .addScaledVector(textZ, -sideOffsetEr)
                .addScaledVector(planeNorm, 0.08);
              dialMidSpritesGroup.add(mesh);
            };

            if (showDimsNow && vis.showOrbitsAndLabels) {
              const moonDirNow = moonPosRelEarthEr.clone().normalize();
              addFlatRayDim(
                `☾ Ziemia–Księżyc: ${liveMoonKmStr} tys. km`,
                '#7dd3fc',
                moonPosRelEarthEr.clone().multiplyScalar(0.5),
                moonDirNow,
                moonOrbNormEq,
                2.4,
                2.1
              );

              const toSunUnit = sunPosRelEarthEr.clone().normalize();
              addFlatRayDim(
                `☉ Do Słońca: ${earthAuMln} mln km`,
                '#fbbf24',
                toSunUnit.clone().multiplyScalar(dialROut + 8.0),
                toSunUnit,
                eclipticNormEq,
                0.0,
                2.25
              );
            }

            if (showDimsNow && vis.showLilith) {
              addFlatRayDim(
                `⚸ Śr. Lilith: ${meanLilithKmStr} tys. km`,
                '#fda4af',
                meanLilithPtEr.clone().multiplyScalar(0.52),
                meanLilithDir,
                moonOrbNormEq,
                2.3
              );
              addFlatRayDim(
                `Selena (180°): ${selenaKmStr} tys. km`,
                '#7dd3fc',
                selenaPtEr.clone().multiplyScalar(0.52),
                selenaDir,
                moonOrbNormEq,
                2.3
              );
              if (
                Math.abs(wrapDegSigned(snap.chartTrueLilithLonDeg - snap.chartMeanLilithLonDeg)) >
                3.2
              ) {
                addFlatRayDim(
                  `⚸ᵀ Prawd. Lilith: ${trueLilithKmStr} tys. km`,
                  '#f0abfc',
                  trueLilithPtEr.clone().multiplyScalar(0.64),
                  trueLilithDir,
                  moonOrbNormEq,
                  -2.3
                );
              }
            }
            if (showDimsNow && vis.showLunarNodes) {
              addFlatRayDim(
                `☊ Węzeł: ${ascKmStr} tys. km`,
                '#6ee7b7',
                ascNodePtEr.clone().multiplyScalar(0.62),
                ascDirEq,
                moonOrbNormEq,
                2.3
              );
              addFlatRayDim(
                `☋ Węzeł: ${descKmStr} tys. km`,
                '#6ee7b7',
                descNodePtEr.clone().multiplyScalar(0.62),
                descDirEq,
                moonOrbNormEq,
                2.3
              );
            }
            if (showAngNow && vis.showLunarNodes) {
              const angTxt = `∠ ${totAngStr}° (±${halfAngStr}°)`;
              addFlatRayDim(
                angTxt,
                '#fde047',
                ascDirEq.clone().multiplyScalar(25.5),
                perpInEcl,
                eclipticNormEq,
                0.0,
                1.95
              );
              addFlatRayDim(
                angTxt,
                '#fde047',
                descDirEq.clone().multiplyScalar(25.5),
                perpInEcl,
                eclipticNormEq,
                0.0,
                1.95
              );
            }
            if ((showDimsNow || showAngNow) && vis.showLunarNodes && vertDistEr > 0.25) {
              const sp = createCompactNameSprite(
                `↕ ${vertKmVal} tys. km · ${incStr}°`,
                '#ffffff',
                false,
                1.75,
                24
              );
              sp.position
                .copy(pFootGap)
                .lerp(pMoonGap, 0.5)
                .addScaledVector(ascDirEq, 4.4);
              dialMidSpritesGroup.add(sp);
            }
          }
        }
      } else {
        moonOrbitGroup.visible = false;
        dialMidSpritesGroup.visible = false;
      }

      if (vis.showLilith && !isObserverCam && mode !== 'SOLAR_SYSTEM') {
        lilithGroup.visible = true;
        lilithMesh.position.copy(meanLilithPtEr);
        selenaMesh.position.copy(selenaPtEr);
        trueLilithMesh.position.copy(trueLilithPtEr);

        const apsidesAttr = apsidesLineGeo.getAttribute('position') as THREE.BufferAttribute;
        apsidesAttr.setXYZ(0, selenaPtEr.x, selenaPtEr.y, selenaPtEr.z);
        apsidesAttr.setXYZ(1, 0, 0, 0);
        apsidesAttr.setXYZ(2, meanLilithPtEr.x, meanLilithPtEr.y, meanLilithPtEr.z);
        apsidesAttr.needsUpdate = true;
        apsidesLine.computeLineDistances();

        const tlAttr = trueLilithRayGeo.getAttribute('position') as THREE.BufferAttribute;
        tlAttr.setXYZ(0, 0, 0, 0);
        tlAttr.setXYZ(1, trueLilithPtEr.x, trueLilithPtEr.y, trueLilithPtEr.z);
        tlAttr.needsUpdate = true;
        trueLilithRayLine.computeLineDistances();
      } else {
        lilithGroup.visible = false;
      }

      earthOrbitLine.visible = vis.showOrbitsAndLabels && !isObserverCam;

      if (!isObserverCam) {
        controls.update();
      }
      starPoints.position.copy(camera.position);
      renderer.render(scene, camera);

      frameCounter++;
      if (frameCounter % 2 === 0 && container) {
        const w = container.clientWidth;
        const h = container.clientHeight;

        const projectWorldPos = (worldVec: THREE.Vector3): { x: number; y: number; visible: boolean } => {
          const v = worldVec.clone().project(camera);
          const isBehind = v.z > 1.0 || v.z < -1.0;
          const x = (v.x * 0.5 + 0.5) * w;
          const y = (-(v.y * 0.5) + 0.5) * h;
          const inBounds = !isBehind && x >= -40 && x <= w + 40 && y >= -40 && y <= h + 40;
          return { x, y, visible: inBounds };
        };

        const sunWorld = new THREE.Vector3(0, 0, 0);
        const moonWorld = earthHelioEr.clone().add(moonPosRelEarthEr);
        const ascNodeWorld = earthHelioEr.clone().add(ascNodePtEr);
        const descNodeWorld = earthHelioEr.clone().add(descNodePtEr);

        // Pomiary topocentryczne z pozycji obserwatora na globie (dla Kamery 5 oraz szufladki Efemeryd)
        const topoVecEr = moonWorld.clone().sub(obsEyeWorldEr);
        const topoDistKm = topoVecEr.length() * EARTH_RADIUS_KM;
        const uSight = topoVecEr.clone().normalize();
        const altDeg = (Math.asin(THREE.MathUtils.clamp(uSight.dot(uObsZenith), -1, 1)) * 180) / Math.PI;
        const azDeg =
          ((Math.atan2(uSight.dot(uObsEast), uSight.dot(uObsNorth)) * 180) / Math.PI + 360) % 360;
        const cosPhase = THREE.MathUtils.clamp(-uSight.dot(sunDirFromMoon), -1, 1);
        const phasePct = 0.5 * (1.0 + cosPhase) * 100.0;
        const camUpSky = uObsZenith
          .clone()
          .addScaledVector(uSight, -uObsZenith.dot(uSight));
        if (camUpSky.lengthSq() < 1e-10) camUpSky.copy(uObsNorth);
        else camUpSky.normalize();
        const camRightSky = new THREE.Vector3().crossVectors(uSight, camUpSky).normalize();
        const limbSky = sunDirFromMoon
          .clone()
          .addScaledVector(uSight, -sunDirFromMoon.dot(uSight));
        const limbTiltFromZenithDeg =
          limbSky.lengthSq() > 1e-10
            ? (Math.atan2(limbSky.dot(camRightSky), limbSky.dot(camUpSky)) * 180) / Math.PI
            : 0;
        const angularDiamArcmin =
          ((2.0 * Math.asin(Math.min(0.99, snap.activeMoonUmbraRadiusKm / Math.max(1000, topoDistKm)))) *
            180 *
            60) /
          Math.PI;

        if (frameCounter % 6 === 0) {
          setObserverTelemetry({
            altDeg,
            azDeg,
            azCompassPl: azimuthToPolishCompass(azDeg),
            phasePct,
            waxing: snap.moonElongationDeg < 180,
            limbTiltFromZenithDeg,
            topoDistKm,
            angularDiamArcmin,
          });
          setSolarBodiesLive(solarStatesNow);
        }

        const nextMarkers: ProjectedMarker[] = [];
        const use3DDialBadges =
          mode !== 'SOLAR_SYSTEM' && !isObserverCam && showHoroscopeDialsRef.current;

        if (vis.showOrbitsAndLabels) {
          const sunProj = projectWorldPos(sunWorld);
          nextMarkers.push({
            id: 'SUN',
            label: '☉ SŁOŃCE',
            sublabel: `${(snap.sunDistanceKm / 1e6).toFixed(1).replace('.', ',')} mln km`,
            ...sunProj,
            color: '#F59E0B',
            kind: 'SUN',
          });

          if (mode === 'SOLAR_SYSTEM') {
            for (const st of solarStatesNow) {
              if (!st.available || st.spec.id === 'Sun' || st.spec.id === 'Moon') continue;
              const spec = st.spec;
              const isVisCat =
                focusedSolarBodyIdRef.current === spec.id ||
                (spec.category === 'MAJOR_PLANET' && solarGroupVisRef.current.showMajorPlanets) ||
                (spec.category === 'DWARF_TNO' && solarGroupVisRef.current.showDwarfPlanets) ||
                (spec.category === 'MAIN_BELT' && solarGroupVisRef.current.showMainBeltObjects) ||
                ((spec.category === 'CENTAUR' || spec.category === 'NEA') &&
                  solarGroupVisRef.current.showCentaursAndNea);
              if (!isVisCat) continue;

              const proj = projectWorldPos(st.worldPosEr);
              const distSub =
                spec.id === 'Earth'
                  ? '1,00 j.a.'
                  : st.sunDistAu >= 10
                  ? `${st.sunDistAu.toFixed(1).replace('.', ',')} j.a.`
                  : `${st.sunDistAu.toFixed(2).replace('.', ',')} j.a.`;
              nextMarkers.push({
                id: `BODY_${spec.id}`,
                label: `${spec.symbol} ${spec.namePl.toUpperCase()}`,
                sublabel: distSub,
                ...proj,
                color: spec.colorHex,
                isRetro: st.isRetrograde,
                kind: 'PLANET',
              });
            }
          } else if (!isObserverCam) {
            const apophisSt = solarStatesNow.find((s) => s.spec.id === 'Apophis' && s.available);
            if (apophisSt && apophisSt.earthDistKm < 2_500_000) {
              nextMarkers.push({
                id: 'BODY_Apophis_FLYBY',
                label: '☄ 99942 APOPHIS',
                sublabel: `${(apophisSt.earthDistKm / 1000).toFixed(1).replace('.', ',')} tys. km`,
                ...projectWorldPos(apophisSt.worldPosEr),
                color: '#F43F5E',
                isRetro: apophisSt.isRetrograde,
                kind: 'PLANET',
              });
            }
          }

          if (!use3DDialBadges && mode !== 'SOLAR_SYSTEM' && !isObserverCam) {
            const moonProj = projectWorldPos(moonWorld);
            nextMarkers.push({
              id: 'MOON',
              label: '☾ Księżyc',
              sublabel: `${(snap.moonDistanceKm / 1000).toFixed(1).replace('.', ',')} tys. km`,
              ...moonProj,
              color: '#E2E8F0',
              kind: 'MOON',
            });
          }
        }

        if (!use3DDialBadges && vis.showLunarNodes && mode !== 'SOLAR_SYSTEM' && !isObserverCam) {
          nextMarkers.push({
            id: 'ASC_NODE',
            label: `☊ ${snap.chartAscNodeLonDeg.toFixed(1)}°`,
            sublabel: `${((ascDistEr * EARTH_RADIUS_KM) / 1000).toFixed(1).replace('.', ',')} tys. km`,
            ...projectWorldPos(ascNodeWorld),
            color: '#10B981',
            isRetro: snap.chartNodesRetrograde,
            kind: 'NODE',
          });

          nextMarkers.push({
            id: 'DESC_NODE',
            label: `☋ ${snap.chartDescNodeLonDeg.toFixed(1)}°`,
            sublabel: `${((descDistEr * EARTH_RADIUS_KM) / 1000).toFixed(1).replace('.', ',')} tys. km`,
            ...projectWorldPos(descNodeWorld),
            color: '#10B981',
            isRetro: snap.chartNodesRetrograde,
            kind: 'NODE',
          });
        }

        if (!use3DDialBadges && vis.showLilith && mode !== 'SOLAR_SYSTEM' && !isObserverCam) {
          const zodiacGlyphs = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
          const selenaLonDeg = snap.chartSelenaLonDeg;
          const meanLilithLonDeg = snap.chartMeanLilithLonDeg;
          const trueLilithLonDeg = snap.chartTrueLilithLonDeg;
          const selenaSign = zodiacGlyphs[Math.floor(selenaLonDeg / 30) % 12];
          const meanLilithSign = zodiacGlyphs[Math.floor(meanLilithLonDeg / 30) % 12];
          const trueLilithSign = zodiacGlyphs[Math.floor(trueLilithLonDeg / 30) % 12];

          const meanLilithWorld = earthHelioEr.clone().add(meanLilithPtEr);
          const selenaWorld = earthHelioEr.clone().add(selenaPtEr);
          const trueLilithWorld = earthHelioEr.clone().add(trueLilithPtEr);

          nextMarkers.push({
            id: 'SELENA',
            label: `Selena ${selenaLonDeg.toFixed(1)}° ${selenaSign}`,
            sublabel: `${((selenaDistEr * EARTH_RADIUS_KM) / 1000).toFixed(1).replace('.', ',')} tys. km`,
            ...projectWorldPos(selenaWorld),
            color: '#38BDF8',
            isRetro: false,
            kind: 'LILITH',
          });

          nextMarkers.push({
            id: 'LILITH',
            label: `⚸ Śr. Lilith ${meanLilithLonDeg.toFixed(1)}° ${meanLilithSign}`,
            sublabel: `${((meanLilithDistEr * EARTH_RADIUS_KM) / 1000).toFixed(1).replace('.', ',')} tys. km`,
            ...projectWorldPos(meanLilithWorld),
            color: '#F43F5E',
            isRetro: false,
            kind: 'LILITH',
          });

          nextMarkers.push({
            id: 'TRUE_LILITH',
            label: `⚸ᵀ Prawd. Lilith ${trueLilithLonDeg.toFixed(1)}° ${trueLilithSign}`,
            sublabel: `${((trueLilithDistEr * EARTH_RADIUS_KM) / 1000).toFixed(1).replace('.', ',')} tys. km`,
            ...projectWorldPos(trueLilithWorld),
            color: '#D946EF',
            isRetro: snap.chartTrueLilithRetrograde,
            kind: 'LILITH',
          });
        }

        if (snap.shadow.hasAxisIntersection && mode === 'EARTH_SHADOW' && vis.showMoonShadow) {
          const shWorld = earthHelioEr.clone().add(snap.shadow.axisPointWorld);
          const shProj = projectWorldPos(shWorld);
          nextMarkers.push({
            id: 'SHADOW_AXIS',
            label: snap.shadow.eclipseState === 'TOTAL' ? '● Cień (Umbra)' : '◎ Cień (Antumbra)',
            sublabel: `${Math.abs(snap.shadow.latDeg).toFixed(1)}°${snap.shadow.latDeg >= 0 ? 'N' : 'S'} ${Math.abs(snap.shadow.lonDeg).toFixed(1)}°${snap.shadow.lonDeg >= 0 ? 'E' : 'W'}`,
            ...shProj,
            color: '#F59E0B',
            kind: 'SHADOW_AXIS',
          });
        }

        if (mode !== 'SOLAR_SYSTEM' && !isObserverCam && camDistFromEarthEr <= 15.0) {
          const obsNow = observerCoordsRef.current;
          const pinHeadWorld = earthHelioEr
            .clone()
            .add(obsPinSurfaceEr)
            .addScaledVector(uObsZenith, 0.085);
          const pinNormalDotCam = uObsZenith.dot(camPosRelEarthEr.clone().normalize());
          if (pinNormalDotCam > -0.15 || vis.showCelestialSphere) {
            nextMarkers.push({
              id: 'OBSERVER_PIN',
              label: `📍 ${obsNow.cityName}`,
              sublabel: `${Math.abs(obsNow.lat).toFixed(2)}°${obsNow.lat >= 0 ? 'Pn' : 'Pd'} ${Math.abs(obsNow.lon).toFixed(2)}°${obsNow.lon >= 0 ? 'Wsch' : 'Zach'}`,
              ...projectWorldPos(pinHeadWorld),
              color: '#FB7185',
              kind: 'PLANET',
            });
          }
        }

        if (
          vis.showEarthShadow &&
          mode !== 'SOLAR_SYSTEM' &&
          !isObserverCam &&
          snap.lunarShadow.eclipseState !== 'NONE'
        ) {
          const lunarTargetDistEr =
            snap.lunarShadow.moonDistAlongAxisEr > 10
              ? snap.lunarShadow.moonDistAlongAxisEr
              : distMoonToEarthCenterEr;
          const earthShadowCenterWorld = earthHelioEr
            .clone()
            .addScaledVector(snap.lunarShadow.earthShadowDir, lunarTargetDistEr);
          const esProj = projectWorldPos(earthShadowCenterWorld);
          const stateLabel =
            snap.lunarShadow.eclipseState === 'TOTAL'
              ? '● Cień Ziemi (Zaćmienie Całkowite ☾)'
              : snap.lunarShadow.eclipseState === 'PARTIAL'
              ? '◐ Cień Ziemi (Zaćmienie Częściowe ☾)'
              : '◯ Półcień Ziemi (Zaćmienie Półcieniowe ☾)';
          const atmoPatchTag =
            snap.physicsConfig.earthShadowAtmoPatch === 'DANJON_1_85'
              ? 'łata Danjona +75 km'
              : snap.physicsConfig.earthShadowAtmoPatch === 'HERALD_86_9KM'
              ? 'łata Heralda +86,9 km'
              : snap.physicsConfig.earthShadowAtmoPatch === 'CHAUVENET_1_50'
              ? 'łata Chauveneta +2%'
              : 'czysta bryła 0 km';
          nextMarkers.push({
            id: 'EARTH_SHADOW_MOON',
            label: stateLabel,
            sublabel: `Mag U: ${snap.lunarShadow.umbralMagnitude.toFixed(2)} | γ: ${snap.lunarShadow.gammaEr.toFixed(2)} R⊕ · ${atmoPatchTag}`,
            ...esProj,
            color: '#F43F5E',
            kind: 'SHADOW_AXIS',
          });

          const eDir = snap.lunarShadow.earthShadowDir;
          const eNorth = snap.lunarShadow.shadowNorthUnit;
          if (mode === 'EARTH_MOON_SYSTEM') {
            const darkApexEr = 1.0 / (tanF2E + Math.tan(((UGIECIE_2X_0KM_CZERWIEN_MIN / 60.0) * Math.PI) / 180.0));
            const darkApexPt = earthHelioEr.clone().addScaledVector(eDir, darkApexEr);
            nextMarkers.push({
              id: 'REF_0KM_FOCUS',
              label: "● Koniec czarnego rdzenia: ~269 tys. km (81,5')",
              sublabel: "ognisko środka ☉ (0 km): ~334 tys. km (65,7') · nad morzem 10°C: 259 tys.",
              ...projectWorldPos(darkApexPt),
              color: '#EF4444',
              kind: 'SHADOW_AXIS',
            });
            const raySleevePt = earthHelioEr
              .clone()
              .addScaledVector(eDir, 24.0)
              .addScaledVector(eNorth, 0.92);
            nextMarkers.push({
              id: 'REF_10KM',
              label: "Pusta tuleja: czerwień 0–12 km (19,8'–65,7')",
              sublabel: "turkus ozonu 20–35 km (0,5'–5,6') · rozszczep <1,8'",
              ...projectWorldPos(raySleevePt),
              color: '#22D3EE',
              kind: 'SHADOW_AXIS',
            });
          }
        }

        const visibleList = nextMarkers.filter((m) => m.visible);
        const minDx = 88;
        const minDy = 30;
        for (let pass = 0; pass < 3; pass++) {
          for (let i = 0; i < visibleList.length; i++) {
            for (let j = i + 1; j < visibleList.length; j++) {
              const a = visibleList[i];
              const b = visibleList[j];
              const dx = Math.abs(a.x - b.x);
              const dy = Math.abs(a.y - b.y);
              if (dx < minDx && dy < minDy) {
                const pushY = (minDy - dy) * 0.55 + 2;
                if (a.y <= b.y) {
                  a.y -= pushY;
                  b.y += pushY;
                } else {
                  a.y += pushY;
                  b.y -= pushY;
                }
              }
            }
          }
        }

        setMarkers(nextMarkers);
        const distFromTargetEr = isObserverCam
          ? topoVecEr.length()
          : camera.position.distanceTo(controls.target);
        setCameraDistKm(Math.round(distFromTargetEr * EARTH_RADIUS_KM));
      }

      if (isSoftwareGl) {
        setTimeout(() => {
          animId = requestAnimationFrame(animate);
        }, 16);
      } else {
        animId = requestAnimationFrame(animate);
      }
    };

    animId = requestAnimationFrame(animate);

    return () => {
      resizeObserver.disconnect();
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('wheel', handleObserverWheel);
      rebuildEclipseEnvelope(null);
      solar31Rig.dispose();
      magnetoIceRig.dispose();
      earthUmbraConeGeo.dispose();
      earthPenumbraConeGeo.dispose();
      clearGroup(observerSkyFrameGroup);
      clearGroup(horoscopeDialRingGroup);
      clearGroup(horoscopeDialBadgesGroup);
      clearGroup(dialMidSpritesGroup);
      rayDimTexCache.forEach((v) => v.texture.dispose());
      rayDimTexCache.clear();
      moonOrbitRibbon.geo.dispose();
      eclipticRibbon.geo.dispose();
      eclipticGapGeo.dispose();
      earthToMoonRadiusGeo.dispose();
      verticalGapArrowGeo.dispose();
      darkUmbraCoreGeo.dispose();
      lilithSphereGeo.dispose();
      lilithSphereMat.dispose();
      selenaSphereMat.dispose();
      trueLilithSphereMat.dispose();
      apsidesLineGeo.dispose();
      trueLilithRayGeo.dispose();
      moonTextures.albedoMap.dispose();
      moonTextures.normalMap.dispose();
      moonTextures.demMap.dispose();
      controls.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    sceneControllersRef.current?.rebuildEclipseEnvelope(fullEclipseEnvelope);
  }, [fullEclipseEnvelope]);

  useEffect(() => {
    sceneControllersRef.current?.focusCameraOnMode(cameraModeRef.current, ephemerisRef.current);
  }, [selectedEclipseId]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-[#05070B]">
      <div ref={mountRef} className="w-full h-full touch-none cursor-crosshair" />

      {visibility.showLabels && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          <svg className="absolute inset-0 w-full h-full">
            {markers.map((m) =>
              m.visible && m.ax !== undefined && m.ay !== undefined && Math.hypot(m.x - m.ax, m.y - m.ay) > 4 ? (
                <g key={`ln-${m.id}`}>
                  <line
                    x1={m.ax}
                    y1={m.ay}
                    x2={m.x}
                    y2={m.y}
                    stroke={m.color}
                    strokeWidth="1"
                    strokeOpacity="0.45"
                  />
                  <circle cx={m.ax} cy={m.ay} r="2.2" fill={m.color} fillOpacity="0.9" />
                </g>
              ) : null
            )}
          </svg>
          {markers.map((m) =>
            m.visible ? (
              <div
                key={m.id}
                style={{
                  transform: `translate3d(${m.x}px, ${m.y}px, 0) ${
                    m.align === 'left'
                      ? 'translate(4px, -50%)'
                      : m.align === 'right'
                      ? 'translate(calc(-100% - 4px), -50%)'
                      : 'translate(-50%, -50%)'
                  }`,
                }}
                className="absolute left-0 top-0 flex items-center gap-1"
              >
                {m.ax === undefined && (
                  <span
                    style={{ backgroundColor: m.color }}
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                  />
                )}
                <div className="px-1.5 py-0.5 rounded bg-[#02040A]/72 whitespace-nowrap flex items-baseline gap-1.5">
                  <span
                    style={{ color: m.color }}
                    className="text-[10px] font-mono font-medium leading-none"
                  >
                    {m.id === 'SELENA' ? (
                      <>
                        <span className="inline-block -scale-x-100 mr-1">⚸</span>
                        {m.label}
                      </>
                    ) : (
                      m.label
                    )}
                  </span>
                  {m.isRetro && (
                    <span
                      className="text-[#ff4d4f] text-[10px] font-mono font-extrabold leading-none drop-shadow-[0_0_4px_rgba(239,68,68,0.65)]"
                      title="Ruch wsteczny (retrogradacja)"
                    >
                      ℞
                    </span>
                  )}
                  {m.sublabel && (
                    <span className="text-[9px] font-mono text-slate-300/90 leading-none">
                      {m.sublabel}
                    </span>
                  )}
                </div>
              </div>
            ) : null
          )}
        </div>
      )}

      {/* Pływający okular i telemetria dla Kamery 5: Widok z Obserwatora na Księżyc */}
      {cameraMode === 'OBSERVER_MOON' && (
        <div className="absolute left-2.5 top-2.5 z-20 w-[300px] sm:w-[340px] max-w-[calc(100%-4.5rem)] bg-slate-950/92 border border-slate-800/95 rounded-2xl p-2.5 sm:p-3 shadow-2xl text-xs text-slate-200 pointer-events-auto backdrop-blur-md space-y-2">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-sky-300 uppercase tracking-wide truncate">
                Widok z Obserwatora na Księżyc
              </div>
              <div className="text-[10px] font-mono text-slate-400 truncate">
                📍 {observerCityName} ({observerLat.toFixed(2)}°, {observerLon.toFixed(2)}°)
              </div>
            </div>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold shrink-0 border ${
                observerTelemetry.altDeg >= 0
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                  : 'bg-amber-500/20 text-amber-300 border-amber-500/50'
              }`}
            >
              {observerTelemetry.altDeg >= 0 ? 'NAD HORYZONTEM' : 'POD HORYZONTEM'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono">
            <div className="flex justify-between">
              <span className="text-slate-400">Wysokość:</span>
              <span
                className={
                  observerTelemetry.altDeg >= 0
                    ? 'text-emerald-300 font-semibold'
                    : 'text-amber-300 font-semibold'
                }
              >
                {observerTelemetry.altDeg >= 0 ? '+' : ''}
                {observerTelemetry.altDeg.toFixed(1)}°
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Azymut:</span>
              <span className="text-sky-300 font-semibold">
                {observerTelemetry.azDeg.toFixed(1)}° ({observerTelemetry.azCompassPl})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Faza tarczy:</span>
              <span className="text-amber-200 font-semibold">
                {observerTelemetry.phasePct.toFixed(1)}%{' '}
                {observerTelemetry.waxing ? '↑' : '↓'}
              </span>
            </div>
            <div className="flex justify-between" title="Kąt obrotu jasnego brzegu Księżyca względem lokalnego pionu obserwatora">
              <span className="text-slate-400">Kąt sierpa:</span>
              <span className="text-cyan-300 font-semibold">
                {observerTelemetry.limbTiltFromZenithDeg >= 0 ? '+' : ''}
                {observerTelemetry.limbTiltFromZenithDeg.toFixed(1)}°
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Dystans:</span>
              <span className="text-slate-100">
                {Math.round(observerTelemetry.topoDistKm).toLocaleString('pl-PL')} km
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Średnica:</span>
              <span className="text-slate-100">
                {observerTelemetry.angularDiamArcmin.toFixed(2)}&apos;
              </span>
            </div>
          </div>

          <div className="pt-1 border-t border-slate-800/90 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className="text-slate-400">
                Pole widzenia okularu: <strong className="text-sky-300">{observerTelescopeFovDeg.toFixed(2)}°</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = !observerEarthshineOn;
                  observerEarthshineOnRef.current = next;
                  setObserverEarthshineOn(next);
                }}
                className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer transition-colors ${
                  observerEarthshineOn
                    ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
                title="Poświata odbitego światła Ziemi na nieoświetlonej części Księżyca"
              >
                Światło popielate: {observerEarthshineOn ? 'WŁ' : 'WYŁ'}
              </button>
            </div>

            <input
              type="range"
              min={0.55}
              max={42}
              step={0.05}
              value={observerTelescopeFovDeg}
              onChange={(e) => {
                const v = Number(e.target.value);
                observerTelescopeFovRef.current = v;
                setObserverTelescopeFovDeg(v);
              }}
              className="w-full accent-sky-400 cursor-pointer h-1.5"
            />

            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { label: 'Zbliżenie', fov: 1.05 },
                  { label: 'Teleskop', fov: 1.8 },
                  { label: 'Lornetka', fov: 6.0 },
                  { label: 'Horyzont', fov: 28.0 },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    observerTelescopeFovRef.current = preset.fov;
                    setObserverTelescopeFovDeg(preset.fov);
                  }}
                  className={`py-1 px-1 rounded text-[10px] font-semibold border cursor-pointer transition-colors ${
                    Math.abs(observerTelescopeFovDeg - preset.fov) < 0.15
                      ? 'bg-sky-500/25 border-sky-400/70 text-sky-200'
                      : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Pływający pasek skrótów dla Kamery 4: Układ Słoneczny i Pasy Planetoid */}
      {cameraMode === 'SOLAR_SYSTEM' && (
        <div className="absolute left-2.5 top-2.5 z-20 flex flex-wrap items-center gap-1.5 max-w-[calc(100%-4.5rem)] bg-slate-950/90 border border-slate-800/95 rounded-2xl px-2.5 py-1.5 shadow-2xl text-[10px] font-semibold text-slate-200 pointer-events-auto backdrop-blur-md">
          <button
            type="button"
            onClick={() =>
              setSolarGroupVis((prev) => {
                const next = { ...prev, useOverviewScale: !prev.useOverviewScale };
                solarGroupVisRef.current = next;
                return next;
              })
            }
            className={`px-2 py-1 rounded-lg border cursor-pointer transition-colors ${
              solarGroupVis.useOverviewScale
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
            }`}
            title="Przełącz między powiększonymi poglądowo kulami planet a ścisłą skalą fizyczną 1:1"
          >
            {solarGroupVis.useOverviewScale ? 'Bryły: Poglądowe' : 'Bryły: Skala 1:1'}
          </button>

          <button
            type="button"
            onClick={() =>
              setSolarGroupVis((prev) => {
                const next = { ...prev, showAsteroidBelts: !prev.showAsteroidBelts };
                solarGroupVisRef.current = next;
                return next;
              })
            }
            className={`px-2 py-1 rounded-lg border cursor-pointer transition-colors ${
              solarGroupVis.showAsteroidBelts
                ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            title="Pokaż lub ukryj Pas Główny Planetoid (2,1–3,3 j.a.) oraz Pas Kuipera (30,5–49 j.a.)"
          >
            Pasy planetoid
          </button>

          <button
            type="button"
            onClick={() =>
              setSolarGroupVis((prev) => {
                const next = { ...prev, showEclipticGrid: !prev.showEclipticGrid };
                solarGroupVisRef.current = next;
                return next;
              })
            }
            className={`px-2 py-1 rounded-lg border cursor-pointer transition-colors ${
              solarGroupVis.showEclipticGrid
                ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            title="Pokaż lub ukryj siatkę płaszczyzny ekliptyki wokół Słońca"
          >
            Siatka ekliptyki
          </button>

          <button
            type="button"
            onClick={() => toggleRightDrawer('planets-31')}
            className={`px-2 py-1 rounded-lg border cursor-pointer transition-colors ${
              showPlanets31Drawer
                ? 'bg-cyan-500/25 border-cyan-400/80 text-cyan-100'
                : 'bg-slate-900 border-slate-700 text-cyan-300 hover:bg-slate-800'
            }`}
          >
            Obiekty (31)
          </button>

          {focusedSolarBodyId && (
            <button
              type="button"
              onClick={() => sceneControllersRef.current?.focusOnSolarBody(null)}
              className="px-2 py-1 rounded-lg border bg-rose-500/20 border-rose-400/60 text-rose-200 hover:bg-rose-500/30 cursor-pointer transition-colors"
              title="Zakończ śledzenie pojedynczego ciała i wróć do rzutu całego Układu Słonecznego"
            >
              Śledzenie:{' '}
              {SOLAR_SYSTEM_31_CATALOG.find((b) => b.id === focusedSolarBodyId)?.namePl ??
                focusedSolarBodyId}{' '}
              · Cały Układ ✕
            </button>
          )}
        </div>
      )}

      {/* Pionowy pasek małych ikonek */}
      <MobileBottomLeftDock
        desktopContainerClassName="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 max-h-[94%] overflow-y-auto overscroll-contain touch-pan-y pointer-events-auto"
        panelClassName="flex flex-col items-center gap-1 sm:gap-1.5 bg-slate-950/90 border border-slate-800 p-1 sm:p-1.5 rounded-2xl shadow-2xl"
        triggerTestId="eclipse-mobile-menu-trigger"
        mobilePanelTestId="eclipse-mobile-bottom-left-menu"
        ariaLabel="Menu kamer i warstw zaćmienia"
      >
        {/* Kamery 1–5 + blokada z Ziemią */}
        <div className="flex flex-col items-center gap-1 bg-slate-900/70 border border-slate-800 p-1 rounded-xl">
          <Eye className="w-3 h-3 text-slate-400" />
          {(
            [
              {
                num: '1',
                mode: 'EARTH_SHADOW' as CameraFocusMode,
                title: 'Kamera 1: Glob Ziemi i Zaćmienie Słońca',
              },
              {
                num: '2',
                mode: 'MOON_ECLIPSE' as CameraFocusMode,
                title: 'Kamera 2: Księżyc i Zaćmienie Księżyca',
              },
              {
                num: '3',
                mode: 'EARTH_MOON_SYSTEM' as CameraFocusMode,
                title: 'Kamera 3: Układ Ziemia–Księżyc, Orbita DE440 i Węzły',
              },
              {
                num: '4',
                mode: 'SOLAR_SYSTEM' as CameraFocusMode,
                title: 'Kamera 4: Układ Słoneczny, 31 Obiektów i Pasy Planetoid',
              },
              {
                num: '5',
                mode: 'OBSERVER_MOON' as CameraFocusMode,
                title:
                  'Kamera 5: Widok z Obserwatora na Księżyc (faza, światło popielate i ułożenie nad horyzontem)',
              },
            ] as const
          ).map((cam) => {
            const isActive = cameraMode === cam.mode;
            return (
              <button
                key={cam.mode}
                type="button"
                onClick={() => {
                  focusedSolarBodyIdRef.current = null;
                  setFocusedSolarBodyId(null);
                  if (cam.mode !== 'SOLAR_SYSTEM') {
                    setLockCameraToEarth(true);
                    lockCameraToEarthRef.current = true;
                  }
                  onCameraModeChange(cam.mode);
                  sceneControllersRef.current?.focusCameraOnMode(cam.mode, ephemerisRef.current);
                }}
                title={cam.title}
                className={`relative w-6 h-5 rounded text-[10px] font-mono font-bold flex items-center justify-center cursor-pointer border transition-colors ${
                  isActive
                    ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.16)]'
                    : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
                }`}
              >
                {cam.num}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              const next = !lockCameraToEarth;
              setLockCameraToEarth(next);
              if (next) {
                sceneControllersRef.current?.focusCameraOnMode(
                  cameraModeRef.current,
                  ephemerisRef.current
                );
              }
            }}
            title={
              lockCameraToEarth
                ? 'Kamera podąża za obiektem (kliknij, aby zatrzymać kamerę w przestrzeni)'
                : 'Kamera nieruchoma w przestrzeni (kliknij, aby śledzić obiekt)'
            }
            className={`w-6 h-5 rounded flex items-center justify-center cursor-pointer border transition-colors ${
              lockCameraToEarth
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/60'
                : 'bg-amber-500/20 text-amber-300 border-amber-500/60'
            }`}
          >
            {lockCameraToEarth ? (
              <Lock className="w-3 h-3" />
            ) : (
              <Unlock className="w-3 h-3" />
            )}
          </button>
        </div>

        <div className="w-5 h-px bg-slate-800 my-0.5" />

        {/* 1. Cień Księżyca */}
        <button
          type="button"
          onClick={() =>
            handleLayerIconPress('showMoonShadow', 'Cień Księżyca (żółty stożek)')
          }
          title="Cień Księżyca — żółty stożek zaćmienia Słońca (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            visibility.showMoonShadow
              ? 'bg-amber-500/25 text-amber-200 border-amber-400/80 shadow-[0_0_8px_rgba(245,158,11,0.16)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.eclipseLayers.showMoonShadow} />
          <Sun className="w-3.5 h-3.5" />
        </button>

        {/* 2. Cień Ziemi */}
        <button
          type="button"
          onClick={() =>
            handleLayerIconPress('showEarthShadow', 'Cień Ziemi (czerwony stożek)')
          }
          title="Cień Ziemi — czerwony stożek zaćmienia Księżyca (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            visibility.showEarthShadow
              ? 'bg-rose-500/25 text-rose-200 border-rose-400/80 shadow-[0_0_8px_rgba(244,63,94,0.18)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.eclipseLayers.showEarthShadow} />
          <Moon className="w-3.5 h-3.5" />
        </button>

        {/* 3. Wiązka promieni od Słońca */}
        <button
          type="button"
          onClick={() =>
            handleLayerIconPress('showBeamsFromSun', 'Promienie od Słońca')
          }
          title="Długie stożki promieni biegnące od Słońca (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            visibility.showBeamsFromSun
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.16)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.eclipseLayers.showBeamsFromSun} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <circle cx="5" cy="12" r="2.5" />
            <line x1="8" y1="10.5" x2="21" y2="6" />
            <line x1="8" y1="12" x2="21" y2="12" />
            <line x1="8" y1="13.5" x2="21" y2="18" />
          </svg>
        </button>

        {/* 4A. Chwilowe koło cienia na globie */}
        <button
          type="button"
          onClick={() =>
            handleLayerIconPress('showIsoContours', 'Chwilowe koło cienia na globie')
          }
          title="Chwilowe koło cienia i izolinie dla bieżącej sekundy zegara na globie (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            visibility.showIsoContours
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.16)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.eclipseLayers.showIsoContours} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <circle cx="12" cy="12" r="8.5" />
            <circle cx="12" cy="12" r="4.5" opacity="0.7" />
            <circle cx="12" cy="12" r="1.5" fill="currentColor" />
          </svg>
        </button>

        {/* 4B. Pełna mapa linii całego pojedynczego zaćmienia na globie */}
        <button
          type="button"
          onClick={() =>
            handleLayerIconPress('showCentralPath', 'Pełna mapa przebiegu pojedynczego zaćmienia')
          }
          title="Pełne linie całego pojedynczego zaćmienia na globie: pas centralny, granica 0%, izolinie 20–80%, linie godzin UTC i pętle horyzontu z czystej geometrii 3D (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            visibility.showCentralPath
              ? 'bg-amber-500/25 text-amber-200 border-amber-400/80 shadow-[0_0_8px_rgba(245,158,11,0.22)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.eclipseLayers.showCentralPath} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <circle cx="12" cy="12" r="9" opacity="0.55" />
            <path d="M5 16 C 9 9, 14 7, 19 8" strokeWidth="2.4" />
            <path d="M4 13 C 8 6, 14 4.5, 19.5 5.5" opacity="0.7" strokeDasharray="2 2" />
            <path d="M6.5 18.5 C 10.5 12, 15 10, 19.5 11" opacity="0.7" strokeDasharray="2 2" />
          </svg>
        </button>

        {/* 5. Węzły Księżycowe */}
        <button
          type="button"
          onClick={() =>
            handleLayerIconPress('showLunarNodes', 'Węzły Księżycowe (☊/☋)')
          }
          title="Węzły Księżycowe i linia węzłów (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-7 h-7 rounded-lg text-xs font-mono font-bold flex items-center justify-center cursor-pointer border transition-colors ${
            visibility.showLunarNodes
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.16)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.eclipseLayers.showLunarNodes} />
          ☊
        </button>

        {/* 6. Lilith i Selena */}
        <button
          type="button"
          onClick={() =>
            handleLayerIconPress('showLilith', 'Średnia i Prawdziwa Lilith oraz Selena (⚸ / ⚸ᵀ)')
          }
          title="Średnia Lilith (⚸) i Selena w ścisłej opozycji 180° oraz Prawdziwa Lilith (⚸ᵀ) zsynchronizowane z kosmogramem (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-7 h-7 rounded-lg text-xs font-mono font-bold flex items-center justify-center cursor-pointer border transition-colors ${
            visibility.showLilith
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.16)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.eclipseLayers.showLilith} />
          ⚸
        </button>

        {/* 7. Atmosfera Ziemi */}
        <button
          type="button"
          onClick={() =>
            handleLayerIconPress('showAtmosphere', 'Pełna atmosfera Ziemi 0–115 km (skala 1:1)')
          }
          title="Pełna wielowarstwowa atmosfera Ziemi w skali 1:1 (0–115 km: troposfera, stratosfera z ozonem, mezosfera i poświata górna) (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            visibility.showAtmosphere
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.16)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.eclipseLayers.showAtmosphere} />
          <Globe className="w-3.5 h-3.5" />
        </button>

        {/* 7B. Pole Magnetyczne Ziemi, Ogon Magnetosfery i Lód Mezosfery (80–87 km) */}
        <button
          type="button"
          onClick={() =>
            handleLayerIconPress(
              'showMagnetosphere',
              'Magnetosfera Ziemi 3D, Ogon Magnetyczny i Lód Mezosfery (80–87 km)'
            )
          }
          title="Pole magnetyczne Ziemi (dipol nachylony o 11,4°, pasy radiacyjne, owale zorzowe), nocny ogon magnetosfery sięgający za orbitę Księżyca z falującą warstwą plazmową oraz powłoka kryształków lodu w mezosferze 80–87 km (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            visibility.showMagnetosphere
              ? 'bg-indigo-500/25 text-indigo-200 border-indigo-400/80 shadow-[0_0_8px_rgba(129,140,248,0.24)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.eclipseLayers.showMagnetosphere} />
          <Magnet className="w-3.5 h-3.5" />
        </button>

        {/* 8. Siatka geograficzna 15° */}
        <button
          type="button"
          onClick={() =>
            handleLayerIconPress('showGraticule', 'Siatka geograficzna 15°')
          }
          title="Siatka południków i równoleżników 15° na globie (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            visibility.showGraticule
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.16)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.eclipseLayers.showGraticule} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <circle cx="12" cy="12" r="9" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="12" y1="3" x2="12" y2="21" />
            <ellipse cx="12" cy="12" rx="4.5" ry="9" />
          </svg>
        </button>

        {/* 8b. Geocentryczna Sfera Niebieska */}
        <button
          type="button"
          onClick={() =>
            handleLayerIconPress('showCelestialSphere', 'Sfera Niebieska wokół globu')
          }
          title="Geocentryczna Sfera Niebieska wokół globu: oś Zenit–Nadir, Południk, Pierwszy Wertykał, Równik Niebieski, Ekliptyka i Horyzont (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            visibility.showCelestialSphere
              ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/80 shadow-[0_0_8px_rgba(16,185,129,0.22)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.eclipseLayers.showCelestialSphere} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <circle cx="12" cy="12" r="9" />
            <ellipse cx="12" cy="12" rx="9" ry="3.4" />
            <ellipse cx="12" cy="12" rx="9" ry="3.4" transform="rotate(-24 12 12)" opacity="0.8" />
            <line x1="12" y1="2" x2="12" y2="22" />
            <circle cx="12" cy="12" r="2.2" fill="currentColor" fillOpacity="0.35" />
          </svg>
        </button>

        {/* 9. Etykiety na scenie */}
        <button
          type="button"
          onClick={() =>
            handleLayerIconPress('showLabels', 'Etykiety na scenie 3D (Aa)')
          }
          title="Etykiety obiektów na scenie 3D (Klik: WŁ/WYŁ · Dwuklik: autostart)"
          className={`relative w-7 h-6 rounded-lg text-[10px] font-mono font-bold flex items-center justify-center cursor-pointer border transition-colors ${
            visibility.showLabels
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.16)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.eclipseLayers.showLabels} />
          Aa
        </button>

        {/* 9b. Tarcza horoskopu na orbicie Księżyca */}
        <button
          type="button"
          onClick={() => setShowHoroscopeDials((v) => !v)}
          title="Pierścień Zodiaku / Tarcza horoskopu na zewnątrz apogeum orbity Księżyca (WŁ/WYŁ)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            showHoroscopeDials
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.22)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
        </button>

        {/* 9c. Kąty i ramiona węzłów */}
        <button
          type="button"
          onClick={() => setShowNodeAngles((v) => !v)}
          title="Ramiona, kąty łapania zaćmień przy węzłach i rozchylenie orbit (WŁ/WYŁ)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            showNodeAngles
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.22)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <polyline points="20 19 5 19 16 5" />
            <path d="M12.5 19 A 7.5 7.5 0 0 0 10.2 12.4" />
          </svg>
        </button>

        {/* 9d. Odległości w kilometrach na środkach promieni */}
        <button
          type="button"
          onClick={() => setShowOrbitDimensions((v) => !v)}
          title="Odległości Ziemia–Księżyc, Lilith, Seleny, węzłów i Słońca w kilometrach (WŁ/WYŁ)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            showOrbitDimensions
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.22)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <line x1="4" y1="7" x2="4" y2="17" />
            <line x1="20" y1="7" x2="20" y2="17" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <polyline points="7.5 9 4 12 7.5 15" />
            <polyline points="16.5 9 20 12 16.5 15" />
          </svg>
        </button>

        <div className="w-5 h-px bg-slate-800 my-0.5" />

        {/* 10AA. Planety, Planety Karłowate i Pasy Planetoid (31 obiektów) */}
        <button
          type="button"
          onClick={() => toggleRightDrawer('planets-31')}
          title="Planety, Planety Karłowate, Centaury i Pasy Planetoid — wszystkie 31 obiektów z bazy binarnej (Kliknij, aby otworzyć)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            showPlanets31Drawer
              ? 'bg-cyan-500/25 text-cyan-200 border-cyan-400/80 shadow-[0_0_8px_rgba(34,211,238,0.24)]'
              : 'bg-slate-950/85 text-cyan-300/90 border-slate-800 hover:bg-slate-800 hover:text-cyan-200 hover:border-slate-600'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <circle cx="12" cy="12" r="5" fill="currentColor" fillOpacity="0.25" />
            <ellipse cx="12" cy="12" rx="10" ry="3.6" transform="rotate(-24 12 12)" />
          </svg>
        </button>

        {/* 10A. Katalog Zaćmień Słońca */}
        <button
          type="button"
          onClick={() => toggleRightDrawer('solar-catalog')}
          title="Katalog Zaćmień Słońca i suwak przebiegu fazy (Kliknij, aby rozwinąć lub zwinąć)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            effectiveRightDrawer === 'solar-catalog'
              ? 'bg-amber-500/25 text-amber-200 border-amber-400/80 shadow-[0_0_8px_rgba(245,158,11,0.22)]'
              : 'bg-slate-950/85 text-amber-300/90 border-slate-800 hover:bg-slate-800 hover:text-amber-200 hover:border-slate-600'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <circle cx="10.5" cy="12" r="5.5" />
            <circle cx="14.2" cy="12" r="4.6" fill="currentColor" fillOpacity="0.35" />
            <line x1="10.5" y1="3" x2="10.5" y2="4.6" />
            <line x1="10.5" y1="19.4" x2="10.5" y2="21" />
            <line x1="2" y1="12" x2="3.6" y2="12" />
          </svg>
        </button>

        {/* 10B. Katalog Zaćmień Księżyca */}
        <button
          type="button"
          onClick={() => toggleRightDrawer('lunar-catalog')}
          title="Katalog Zaćmień Księżyca i suwak przebiegu fazy (Kliknij, aby rozwinąć lub zwinąć)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            effectiveRightDrawer === 'lunar-catalog'
              ? 'bg-rose-500/25 text-rose-200 border-rose-400/80 shadow-[0_0_8px_rgba(244,63,94,0.22)]'
              : 'bg-slate-950/85 text-rose-300/90 border-slate-800 hover:bg-slate-800 hover:text-rose-200 hover:border-slate-600'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-3.5 h-3.5"
          >
            <circle cx="12" cy="12" r="7" />
            <path d="M12 5 A 7 7 0 0 1 12 19 A 4.5 7 0 0 0 12 5 Z" fill="currentColor" fillOpacity="0.4" />
          </svg>
        </button>

        {/* 10C. Tryb Fizyczny i Łaty Katalogowe */}
        <button
          type="button"
          onClick={() => toggleRightDrawer('patches')}
          title="Tryb Fizyczny i Łaty Katalogowe — 5 łat kanonu kontra czysta geometria (Kliknij, aby rozwinąć lub zwinąć)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            effectiveRightDrawer === 'patches'
              ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/80 shadow-[0_0_8px_rgba(16,185,129,0.22)]'
              : 'bg-slate-950/85 text-emerald-300/90 border-slate-800 hover:bg-slate-800 hover:text-emerald-200 hover:border-slate-600'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>

        {/* 10D. Szufladka Efemeryd i Pomiarów 1:1 */}
        <button
          type="button"
          onClick={() => toggleRightDrawer('ephemeris')}
          title="Pomiary i Efemerydy 1:1 (Kliknij, aby otworzyć lub zamknąć)"
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            showEphemerisDrawer
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.22)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          <Ruler className="w-3.5 h-3.5" />
        </button>

        {/* 11. Dokumentacja NASA */}
        {onOpenNasaModal && (
          <button
            type="button"
            onClick={onOpenNasaModal}
            title="Dokumentacja i zestawienie katalogu NASA"
            className="relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600"
          >
            <BookOpen className="w-3.5 h-3.5 text-sky-400" />
          </button>
        )}
      </MobileBottomLeftDock>

      {/* Wysuwana prawa szufladka: Planety, Planety Karłowate i Pasy Planetoid (31 obiektów z bazy binarnej) */}
      {showPlanets31Drawer && (
        <div className="absolute inset-x-2 top-2 bottom-14 lg:inset-x-auto lg:top-2 lg:bottom-auto lg:max-h-[calc(100%-1rem)] lg:right-12 z-30 lg:w-[390px] xl:w-[420px] bg-slate-950/95 border border-slate-800 rounded-2xl p-3 shadow-2xl flex flex-col gap-2.5 text-xs text-slate-200 overflow-y-auto custom-scrollbar pointer-events-auto">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2 shrink-0">
            <span className="font-bold text-cyan-300 flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
              <Globe className="w-3.5 h-3.5 text-cyan-400" />
              <span>Układ Słoneczny — 31 Obiektów i Pasy</span>
            </span>
            <button
              type="button"
              onClick={() => toggleRightDrawer('planets-31')}
              className="px-2 py-0.5 rounded bg-slate-800/80 text-slate-300 hover:text-white cursor-pointer"
              title="Zamknij panel obiektów"
            >
              ✕
            </button>
          </div>

          {/* Przełączniki grup, pasów planetoid, siatki ekliptyki i skali brył */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-2 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Warstwy i skala Układu
              </span>
              <button
                type="button"
                onClick={() => sceneControllersRef.current?.focusOnSolarBody(null)}
                className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-[10px] font-semibold cursor-pointer transition-colors"
              >
                Cały Układ (Kamera 4)
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 text-[10px] font-semibold">
              {(
                [
                  { key: 'showMajorPlanets', label: 'Planety główne (8)' },
                  { key: 'showDwarfPlanets', label: 'Planety karłowate (12)' },
                  { key: 'showMainBeltObjects', label: 'Pas główny — bryły (4)' },
                  { key: 'showCentaursAndNea', label: 'Centaury i Apophis (5)' },
                  { key: 'showAsteroidBelts', label: 'Pasy planetoid 3D' },
                  { key: 'showEclipticGrid', label: 'Siatka ekliptyki (j.a.)' },
                ] as const
              ).map((item) => {
                const active = solarGroupVis[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      setSolarGroupVis((prev) => {
                        const next = { ...prev, [item.key]: !prev[item.key] };
                        solarGroupVisRef.current = next;
                        return next;
                      })
                    }
                    className={`px-2 py-1 rounded-lg border text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {active ? '● ' : '○ '}
                    {item.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() =>
                setSolarGroupVis((prev) => {
                  const next = { ...prev, useOverviewScale: !prev.useOverviewScale };
                  solarGroupVisRef.current = next;
                  return next;
                })
              }
              className={`w-full py-1 px-2 rounded-lg border text-[10px] font-semibold cursor-pointer transition-colors ${
                solarGroupVis.useOverviewScale
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                  : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
              }`}
            >
              {solarGroupVis.useOverviewScale
                ? 'Rozmiar kul w Kamerze 4: Powiększony poglądowo (kliknij dla skali 1:1)'
                : 'Rozmiar kul w Kamerze 4: Ścisła skala fizyczna 1:1 (kliknij dla poglądowej)'}
            </button>
          </div>

          {/* Filtry kategorii i wyszukiwarka */}
          <div className="space-y-1.5 shrink-0">
            <div className="grid grid-cols-4 gap-1 text-[10px] font-semibold">
              {(
                [
                  { id: 'ALL', label: 'Wszystkie (31)' },
                  { id: 'MAJOR', label: 'Planety (8)' },
                  { id: 'DWARF', label: 'Karłowate (12)' },
                  { id: 'MINOR', label: 'Drobne (9)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSolarCategoryFilter(tab.id)}
                  className={`py-1 px-1 rounded-lg border cursor-pointer transition-colors text-center ${
                    solarCategoryFilter === tab.id
                      ? 'bg-cyan-500/25 border-cyan-400/70 text-cyan-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={solarSearchQuery}
                onChange={(e) => setSolarSearchQuery(e.target.value)}
                placeholder="Szukaj obiektu (np. Saturn, Pluton, Sedna, Apophis)..."
                className="w-full pl-8 pr-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Lista 31 obiektów z bieżącymi odległościami z wielomianów Czebyszewa */}
          <div className="max-h-[340px] overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
            {SOLAR_SYSTEM_31_CATALOG.filter((spec) => {
              if (solarCategoryFilter === 'MAJOR' && spec.category !== 'MAJOR_PLANET') {
                return false;
              }
              if (solarCategoryFilter === 'DWARF' && spec.category !== 'DWARF_TNO') {
                return false;
              }
              if (
                solarCategoryFilter === 'MINOR' &&
                spec.category !== 'MAIN_BELT' &&
                spec.category !== 'CENTAUR' &&
                spec.category !== 'NEA'
              ) {
                return false;
              }
              if (solarSearchQuery.trim() !== '') {
                const q = solarSearchQuery.toLowerCase();
                return (
                  spec.namePl.toLowerCase().includes(q) ||
                  spec.id.toLowerCase().includes(q) ||
                  spec.categoryLabelPl.toLowerCase().includes(q)
                );
              }
              return true;
            }).map((spec) => {
              const live = solarBodiesLive.find((s) => s.spec.id === spec.id);
              const isFocused = focusedSolarBodyId === spec.id;
              const sunDistText =
                spec.id === 'Sun'
                  ? 'Środek Układu'
                  : live && live.available
                  ? live.sunDistAu >= 0.1
                    ? `${live.sunDistAu.toFixed(2).replace('.', ',')} j.a. (${(live.sunDistKm / 1e6).toFixed(1).replace('.', ',')} mln km)`
                    : `${Math.round(live.sunDistKm).toLocaleString('pl-PL')} km`
                  : 'Ładowanie...';
              const earthDistText =
                spec.id === 'Earth'
                  ? '0 km'
                  : live && live.available
                  ? live.earthDistKm < 2_000_000
                    ? `${(live.earthDistKm / 1000).toFixed(1).replace('.', ',')} tys. km`
                    : `${(live.earthDistKm / 1e6).toFixed(2).replace('.', ',')} mln km`
                  : '—';

              return (
                <div
                  key={spec.id}
                  className={`p-2 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                    isFocused
                      ? 'bg-cyan-500/15 border-cyan-400/70'
                      : 'bg-slate-900/75 border-slate-800/90 hover:border-slate-700'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: spec.colorHex }}
                      />
                      <span
                        className="text-xs font-bold truncate"
                        style={{ color: spec.colorHex }}
                      >
                        {spec.symbol} {spec.namePl}
                      </span>
                      {live?.isRetrograde && (
                        <span
                          className="px-1 py-0.5 rounded bg-red-500/20 border border-red-500/50 text-[10px] font-mono font-extrabold text-[#ff4d4f] leading-none shrink-0"
                          title="Ruch wsteczny (retrogradacja geocentryczna)"
                        >
                          ℞
                        </span>
                      )}
                      <span className="text-[9px] font-mono text-slate-400 truncate">
                        · {spec.categoryLabelPl}
                      </span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-300 flex flex-wrap gap-x-2.5 gap-y-0.5">
                      <span>☉ {sunDistText}</span>
                      <span>⊕ {earthDistText}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSolarGroupVis((prev) => {
                        const next = { ...prev };
                        if (spec.category === 'MAJOR_PLANET') next.showMajorPlanets = true;
                        if (spec.category === 'DWARF_TNO') next.showDwarfPlanets = true;
                        if (spec.category === 'MAIN_BELT') next.showMainBeltObjects = true;
                        if (spec.category === 'CENTAUR' || spec.category === 'NEA') {
                          next.showCentaursAndNea = true;
                        }
                        solarGroupVisRef.current = next;
                        return next;
                      });
                      sceneControllersRef.current?.focusOnSolarBody(spec.id);
                    }}
                    className={`px-2 py-1 rounded-lg border text-[10px] font-semibold shrink-0 cursor-pointer transition-colors ${
                      isFocused
                        ? 'bg-cyan-500/30 border-cyan-300 text-white'
                        : 'bg-slate-950 hover:bg-slate-800 border-slate-700 text-cyan-300'
                    }`}
                  >
                    {isFocused ? 'Śledzony' : 'Skieruj kamerę'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Wysuwana prawa szufladka z odczytami efemeryd 1:1 */}
      {showEphemerisDrawer && (
        <div className="absolute inset-x-2 top-2 lg:inset-x-auto lg:top-2 lg:right-12 z-30 lg:w-80 bg-slate-950/95 border border-slate-800 rounded-2xl p-3 shadow-2xl flex flex-col gap-2 text-xs font-mono text-slate-200 pointer-events-auto">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="font-bold text-sky-300 flex items-center gap-1.5 text-[11px] uppercase">
              <Ruler className="w-3.5 h-3.5 text-sky-400" />
              <span>Efemerydy z Zegara (1:1)</span>
            </span>
            <button
              type="button"
              onClick={() => toggleRightDrawer('ephemeris')}
              className="px-2 py-0.5 rounded bg-slate-800/80 text-slate-300 hover:text-white cursor-pointer"
              title="Zamknij panel"
            >
              ✕
            </button>
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between">
              <span className="text-slate-400">Silnik efemeryd:</span>
              <span
                className={
                  ephemeris.activeEphemerisEngine === 'DE440'
                    ? 'text-emerald-300 font-bold'
                    : 'text-amber-300 font-bold'
                }
              >
                {ephemeris.activeEphemerisEngine === 'DE440'
                  ? 'Wielomiany Czebyszewa 440'
                  : 'Szereg Browna 1954'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Promień Słońca / Księżyca:</span>
              <span className="text-slate-100 font-semibold">
                {ephemeris.activeSunRadiusKm.toFixed(1)} /{' '}
                {ephemeris.activeMoonUmbraRadiusKm.toFixed(3)} km
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Poprawka obrotu ΔT:</span>
              <span className="text-sky-300 font-semibold">
                {ephemeris.deltaTSeconds.toFixed(2)} s
                {ephemeris.isFutureUnmeasuredDeltaT
                  ? ` (±${ephemeris.huberUncertaintySec1Sigma.toFixed(1)} s)`
                  : ''}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Dystans kamery:</span>
              <span className="text-white font-bold">
                {cameraDistKm.toLocaleString('pl-PL')} km
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Pozycja Ziemi (λ⊕):</span>
              <span className="text-cyan-300 font-semibold">
                {ephemeris.earthHelioLonDeg.toFixed(3)}°
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Obrót Ziemi:</span>
              <span className="text-sky-300 font-semibold">
                {((((ephemeris.gmstRad * 180) / Math.PI) % 360 + 360) % 360).toFixed(2)}°
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Ziemia–Słońce:</span>
              <span className="text-amber-300">
                {Math.round(ephemeris.sunDistanceKm).toLocaleString('pl-PL')} km
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Ziemia–Księżyc (środek):</span>
              <span className="text-slate-100 font-semibold">
                {Math.round(ephemeris.moonDistanceKm).toLocaleString('pl-PL')} km
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Obserwator–Księżyc:</span>
              <span className="text-cyan-200">
                {Math.round(observerTelemetry.topoDistKm).toLocaleString('pl-PL')} km
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Niedomknięcie 1 obiegu ☾:</span>
              <span className="text-amber-300 font-semibold">
                {Math.round(ephemeris.moonOpenOrbitGapKm).toLocaleString('pl-PL')} km
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Węzły ☊ / ☋ (kosmogram):</span>
              <span className="text-emerald-400 font-semibold">
                {ephemeris.chartAscNodeLonDeg.toFixed(2)}° /{' '}
                {ephemeris.chartDescNodeLonDeg.toFixed(2)}°
                {ephemeris.chartNodesRetrograde && (
                  <span className="text-[#ff4d4f] font-extrabold ml-1">℞</span>
                )}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Szer. Księżyca β:</span>
              <span className="text-cyan-300">
                {ephemeris.moonEclipticLatDeg >= 0 ? '+' : ''}
                {ephemeris.moonEclipticLatDeg.toFixed(3)}°
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Oś cienia ☾ na ⊕ (γ ☀):</span>
              <span
                className={
                  Math.abs(ephemeris.shadow.gammaEr) <= 1.0
                    ? 'text-amber-300 font-bold'
                    : 'text-slate-400'
                }
              >
                {ephemeris.shadow.gammaEr >= 0 ? '+' : ''}
                {ephemeris.shadow.gammaEr.toFixed(3)} R⊕
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Oś cienia ⊕ na ☾ (γ ☾):</span>
              <span
                className={
                  ephemeris.lunarShadow.eclipseState !== 'NONE'
                    ? 'text-rose-400 font-bold'
                    : 'text-slate-400'
                }
              >
                {ephemeris.lunarShadow.gammaEr >= 0 ? '+' : ''}
                {ephemeris.lunarShadow.gammaEr.toFixed(3)} R⊕
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Spłaszczenie cienia ⊕:</span>
              <span className="text-rose-300">
                {ephemeris.lunarShadow.shadowFlatteningReciprocal > 1000
                  ? 'Brak (łata kuli 45°)'
                  : `1 / ${ephemeris.lunarShadow.shadowFlatteningReciprocal.toFixed(1)}`}
              </span>
            </div>
            {(() => {
              const magTel = obliczTelemetrieMagnetosfery(
                ephemeris.gmstRad,
                ephemeris.sunGeoEqKm.clone().normalize(),
                ephemeris.lunarShadow.earthShadowDir,
                ephemeris.lunarShadow.shadowEastUnit,
                ephemeris.lunarShadow.shadowNorthUnit,
                ephemeris.moonGeoEqKm.clone().divideScalar(EARTH_RADIUS_KM),
                ephemeris.vEarthHelioKmPerSec
              );
              return (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Ogon magnetosfery ⊕:</span>
                    <span
                      className={
                        magTel.ksiezycWOgonieMagnetosfery
                          ? 'text-indigo-300 font-bold'
                          : 'text-slate-400'
                      }
                    >
                      {magTel.ksiezycWOgonieMagnetosfery
                        ? `☾ wewnątrz (${magTel.odlegloscOdWarstwyPlazmowejEr >= 0 ? '+' : ''}${magTel.odlegloscOdWarstwyPlazmowejEr.toFixed(1)} R⊕ od warstwy)`
                        : '☾ poza ogonem'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Kołnierz komety (ruch ⊕):</span>
                    <span className="text-violet-300 font-semibold">
                      {magTel.katUgieciaKolnierzaStopnie.toFixed(2)}° (~
                      {magTel.przesuniecieKolnierzaNaKsiezycuKm.toLocaleString('pl-PL')} km w bok)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Dipol 11,4° (terminator):</span>
                    <span className="text-cyan-200">
                      {magTel.pochylenieDipolaNaTerminatorzeStopnie >= 0 ? '+' : ''}
                      {magTel.pochylenieDipolaNaTerminatorzeStopnie.toFixed(1)}° · lód 80/90,4 km
                    </span>
                  </div>
                </>
              );
            })()}
            <div className="pt-1.5 mt-1 border-t border-slate-800 space-y-1">
              <div className="flex justify-between">
                <span className="text-rose-300">⚸ Średnia Lilith:</span>
                <span className="text-rose-200 font-semibold">
                  {ephemeris.chartMeanLilithLonDeg.toFixed(2)}° ({ephemeris.meanLilithZodiac})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sky-400">
                  <span className="inline-block -scale-x-100 mr-1">⚸</span>Selena (opozycja 180°):
                </span>
                <span className="text-sky-300 font-semibold">
                  {ephemeris.chartSelenaLonDeg.toFixed(2)}°
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-fuchsia-400">⚸ᵀ Prawdziwa Lilith:</span>
                <span className="text-fuchsia-200 font-semibold">
                  {ephemeris.chartTrueLilithLonDeg.toFixed(2)}° ({ephemeris.trueLilithZodiac})
                  {ephemeris.chartTrueLilithRetrograde && (
                    <span className="text-[#ff4d4f] font-extrabold ml-1">℞</span>
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Apogeum / Perygeum ☾:</span>
                <span className="text-slate-200 font-semibold">
                  {Math.round(ephemeris.physicalApogeeDistKm).toLocaleString('pl-PL')} /{' '}
                  {Math.round(ephemeris.physicalPerigeeDistKm).toLocaleString('pl-PL')} km
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-200">⯟ Biały Księżyc (cykl 7 lat):</span>
                <span className="text-white font-semibold">
                  {ephemeris.priapusLonDeg.toFixed(2)}° ({ephemeris.priapusZodiac})
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {rightDrawerOverlay}
    </div>
  );
};
