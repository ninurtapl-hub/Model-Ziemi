import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import * as Astronomy from 'astronomy-engine';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Compass, Sparkles, Sun, Video } from 'lucide-react';
import { CelestialPosition } from '../../../typy/astrologia';
import { ASTROLABE_STARS } from '../../../dane/jasneGwiazdy';
import { isDe440KernelReady, subscribeDe440Kernel } from '../../../astronomia/jadroDe440';
import {
  buildSpecTimeAndEarthFrame,
  ensureAllSpecKernelsLoaded,
  reduceBodyAstrometricAtFrame,
} from '../../../astronomia/silnikEfemeryd';
import { evaluateDiskEclipseOpticsState } from '../../../narzedzia/optykaZacmienDysku';
import { buildFlatDiskStretchedEclipse3DGroup } from '../../../scena3d/dysk3d/budujStozkiZacmienNasa';
import {
  createGoldenEarthTexture,
  decToGoldenDiskRadius,
} from '../../../narzedzia/teksturaDyskuZiemi';
import {
  SOLAR_HORIZON_GEO_DEG,
  SOLAR_TOPO_ALT_THRESHOLD_DEG,
  buildDiskAscDscTerminatorBranches,
  computeTopocentricCompassAzimuthDeg,
  findDiskTerminatorGrazeTowardObserver,
  marchDiskRayToHorizonOrRim,
  paintDiskDayNightAndLunarOverlay,
} from '../../../narzedzia/optykaHoryzontuDysku';
import {
  OBLIQUITY_RAD,
  getLunarCorridorCoords,
  eclipticToEquatorialRaDeg,
} from '../../../narzedzia/wysokosciLeja';
import {
  SolarCorridorModelId,
  buildTopocentricArrivalUnitWorld,
  computeObserverDiskWorldAndBasis,
  evaluateSolarCorridorPosition,
} from '../silnikPromieniJacobiego';
import { getSharedPlebanskiRayTracer } from '../../../narzedzia/sledzeniePromieniToroidalnych';
import {
  DISK_HOLE_RADIUS,
  R_DISK,
  ccwVecXZ,
  clearGroup,
  createConcaveRingGeometry,
  createCompactLabelSprite,
  disposeObjectTree,
  getCCWAngle,
  getSurfaceY,
} from '../../../scena3d/dysk3d/wspolneDysku3D';
import {
  RaySimCameraPreset,
  RaySimLayersPrefs,
  updateAutostartPrefs,
  useAutostartPrefs,
  useSmartDoubleClickHandler,
} from '../../../narzedzia/preferencjeAutostartu';
import { AutostartCornerPin } from '../../../komponenty/GornyPasekNawigacji';
import {
  RaySimAllTorusesRig,
  RaySimTorusVisibilityState,
  RaySimZodiacDialRig,
  buildRaySimAllTorusesRig,
  buildRaySimZodiacDialRig,
  computeRaySimAstroAnglesSummary,
  updateRaySimAllTorusesRig,
  updateRaySimZodiacDialRig,
} from './zodiakITorusyPromieni';

export interface SolarRayOpticsSimulator3DProps {
  positions: CelestialPosition[];
  currentDate: Date;
  lat: number;
  lon: number;
}

type SimulatorCameraPreset = RaySimCameraPreset;
type RaySimFlyoutGroup = 'camera' | 'toruses' | 'cosmogram' | 'optics' | null;

// Kanoniczna orbita Słońca z głównego modelu 3D (SUN_CORRIDOR: wewnątrz komory torusa rogowego na Złotym Dysku φ)
const CANONICAL_SOLAR_CORRIDOR_MODE: SolarCorridorModelId = 'serce_ziemi_7000';
const CANONICAL_USE_GOLDEN_PHI_METRIC = true;

const SKY_ACTIVE_BTN_CLASS =
  'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.22)]';
const SKY_OPEN_GROUP_CLASS =
  'bg-sky-500/35 text-sky-100 border-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.3)]';
const INACTIVE_BTN_CLASS =
  'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

const RAY_VERTICES = 45; // 44 segmenty na każdą geodezyjną (bez realokacji buforów)
const FOUNTAIN_GRAZE_COUNT = 32;
const FOUNTAIN_INNER_RINGS = [
  { frac: 0.30, count: 8 },
  { frac: 0.62, count: 16 },
] as const;
const FOUNTAIN_INNER_COUNT = FOUNTAIN_INNER_RINGS.reduce((acc, r) => acc + r.count, 0); // 24
const FOUNTAIN_TOTAL_DAY_RAYS = FOUNTAIN_GRAZE_COUNT + FOUNTAIN_INNER_COUNT; // 56
const FOUNTAIN_ESCAPE_COUNT = 12;
const DIURNAL_FAN_COUNT = 12;
const STAR_KALEIDOSCOPE_COUNT = ASTROLABE_STARS.length; // 18
const LOCAL_DOME_RADIUS = 1.95; // ~4 590 km wizualnej osobistej półsfery horyzontu nad obserwatorem
const CIRCLE_SEGS = 96;

function writeCurveIntoLineBuffer(
  curve: THREE.Curve<THREE.Vector3>,
  line: THREE.Line,
  vertexCount: number,
  colorTop: THREE.Color,
  colorBottom: THREE.Color
): THREE.Vector3[] {
  const posAttr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
  const colAttr = line.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
  const posArr = posAttr.array as Float32Array;
  const colArr = colAttr ? (colAttr.array as Float32Array) : null;
  const sampled: THREE.Vector3[] = [];
  const cTmp = new THREE.Color();

  for (let i = 0; i < vertexCount; i++) {
    const t = i / (vertexCount - 1);
    const pt = curve.getPoint(t);
    sampled.push(pt);
    const idx = i * 3;
    posArr[idx] = pt.x;
    posArr[idx + 1] = pt.y;
    posArr[idx + 2] = pt.z;
    if (colArr) {
      cTmp.lerpColors(colorTop, colorBottom, t);
      colArr[idx] = cTmp.r;
      colArr[idx + 1] = cTmp.g;
      colArr[idx + 2] = cTmp.b;
    }
  }
  posAttr.needsUpdate = true;
  if (colAttr) colAttr.needsUpdate = true;
  line.geometry.computeBoundingSphere();
  line.visible = true;
  return sampled;
}

function writePointsIntoLineBuffer(
  pts: readonly THREE.Vector3[],
  line: THREE.Line,
  vertexCount: number
): void {
  const posAttr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
  const posArr = posAttr.array as Float32Array;
  if (pts.length === 0) {
    line.visible = false;
    return;
  }
  for (let i = 0; i < vertexCount; i++) {
    const srcF = (i / Math.max(1, vertexCount - 1)) * (pts.length - 1);
    const i0 = Math.min(pts.length - 1, Math.floor(srcF));
    const i1 = Math.min(pts.length - 1, i0 + 1);
    const frac = srcF - i0;
    const p0 = pts[i0];
    const p1 = pts[i1];
    const idx = i * 3;
    posArr[idx] = p0.x + (p1.x - p0.x) * frac;
    posArr[idx + 1] = p0.y + (p1.y - p0.y) * frac;
    posArr[idx + 2] = p0.z + (p1.z - p0.z) * frac;
  }
  posAttr.needsUpdate = true;
  line.geometry.computeBoundingSphere();
  line.visible = true;
}

function createPreallocatedColoredLine(
  vertexCount: number,
  opacity: number,
  defaultHex = 0xfef08a,
  dashed = false
): THREE.Line {
  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const baseCol = new THREE.Color(defaultHex);
  for (let i = 0; i < vertexCount; i++) {
    colors[i * 3] = baseCol.r;
    colors[i * 3 + 1] = baseCol.g;
    colors[i * 3 + 2] = baseCol.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = dashed
    ? new THREE.LineDashedMaterial({
        vertexColors: true,
        dashSize: 0.18,
        gapSize: 0.12,
        transparent: true,
        opacity,
        depthWrite: false,
      })
    : new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
      });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  line.visible = false;
  return line;
}

function createPreallocatedSolidLine(
  vertexCount: number,
  colorHex: number,
  opacity: number
): THREE.Line {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3));
  const mat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  line.visible = false;
  return line;
}

function createPreallocatedSolidLineSegments(
  maxSegments: number,
  colorHex: number,
  opacity: number
): THREE.LineSegments {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(maxSegments * 2 * 3), 3)
  );
  geo.setDrawRange(0, 0);
  const mat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const segs = new THREE.LineSegments(geo, mat);
  segs.frustumCulled = false;
  segs.visible = false;
  return segs;
}

function writeSplitClosedCircleIntoSegments(
  ringPts: readonly THREE.Vector3[],
  aboveSegs: THREE.LineSegments,
  belowSegs: THREE.LineSegments
): void {
  const aboveAttr = aboveSegs.geometry.getAttribute('position') as THREE.BufferAttribute;
  const belowAttr = belowSegs.geometry.getAttribute('position') as THREE.BufferAttribute;
  const aboveArr = aboveAttr.array as Float32Array;
  const belowArr = belowAttr.array as Float32Array;
  const maxAboveVerts = aboveAttr.count;
  const maxBelowVerts = belowAttr.count;
  let aVerts = 0;
  let bVerts = 0;

  const n = ringPts.length;
  for (let i = 0; i < n; i++) {
    const p0 = ringPts[i];
    const p1 = ringPts[(i + 1) % n];
    const midY = 0.5 * (p0.y + p1.y);
    if (midY >= 0) {
      if (aVerts + 2 <= maxAboveVerts) {
        const idx = aVerts * 3;
        aboveArr[idx] = p0.x;
        aboveArr[idx + 1] = p0.y;
        aboveArr[idx + 2] = p0.z;
        aboveArr[idx + 3] = p1.x;
        aboveArr[idx + 4] = p1.y;
        aboveArr[idx + 5] = p1.z;
        aVerts += 2;
      }
    } else if (bVerts + 2 <= maxBelowVerts) {
      const idx = bVerts * 3;
      belowArr[idx] = p0.x;
      belowArr[idx + 1] = p0.y;
      belowArr[idx + 2] = p0.z;
      belowArr[idx + 3] = p1.x;
      belowArr[idx + 4] = p1.y;
      belowArr[idx + 5] = p1.z;
      bVerts += 2;
    }
  }

  aboveAttr.needsUpdate = true;
  aboveSegs.geometry.setDrawRange(0, aVerts);
  aboveSegs.visible = aVerts > 0;

  belowAttr.needsUpdate = true;
  belowSegs.geometry.setDrawRange(0, bVerts);
  belowSegs.visible = bVerts > 0;
}

interface RaySimSceneRig {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
  earthDiskGroup: THREE.Group;
  topDiskMesh: THREE.Mesh;
  dayNightCanvas: HTMLCanvasElement;
  dayNightTexture: THREE.CanvasTexture;
  goldenPhiTexture: THREE.CanvasTexture;
  terminatorAscLine: THREE.Line;
  terminatorDscLine: THREE.Line;
  sunMesh: THREE.Mesh;
  sunGlowMesh: THREE.Mesh;
  moonMesh: THREE.Mesh;
  sunAnnualLoopLine: THREE.Line;
  allTorusesRig: RaySimAllTorusesRig;
  zodiacDialRig: RaySimZodiacDialRig;
  fountainDayLines: THREE.Line[];
  fountainEscapeLines: THREE.Line[];
  observerPinGroup: THREE.Group;
  observerDomeRoot: THREE.Group;
  domeEquatorAboveSegs: THREE.LineSegments;
  domeEquatorBelowSegs: THREE.LineSegments;
  domeEclipticAboveSegs: THREE.LineSegments;
  domeEclipticBelowSegs: THREE.LineSegments;
  domeSunDiurnalAboveSegs: THREE.LineSegments;
  domeSunDiurnalBelowSegs: THREE.LineSegments;
  domeEquatorLabel: THREE.Sprite;
  domeEclipticLabel: THREE.Sprite;
  domeApparentSunMesh: THREE.Mesh;
  domeApparentMoonMesh: THREE.Mesh;
  domeStraightChordLine: THREE.Line;
  mainObserverSunTube: THREE.Mesh;
  mainObserverSunPointsRef: THREE.Vector3[];
  nightObserverGrazeLine: THREE.Line;
  nightObserverEscapeLine: THREE.Line;
  observerMoonLine: THREE.Line;
  diurnalFanLines: THREE.Line[];
  starKaleidoscopeLines: THREE.Line[];
  domeStarDots: THREE.Points;
  eclipseDiskLocalGroup: THREE.Group;
  eclipseWorldGroup: THREE.Group;
}

export const SolarRayOpticsSimulator3D: React.FC<SolarRayOpticsSimulator3DProps> = ({
  positions,
  currentDate,
  lat,
  lon,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<RaySimSceneRig | null>(null);
  const animIdRef = useRef<number | null>(null);
  const lastDayNightPaintKeyRef = useRef<string>('');

  const autostartPrefs = useAutostartPrefs();
  const handleSmartClick = useSmartDoubleClickHandler();

  const [cameraPreset, setCameraPreset] = useState<SimulatorCameraPreset>(
    () => autostartPrefs.raySimCamera
  );
  const [openFlyout, setOpenFlyout] = useState<RaySimFlyoutGroup>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);

  const [torusVis, setTorusVis] = useState<RaySimTorusVisibilityState>(() => ({
    greenRimSpindle: autostartPrefs.raySimLayers.greenRimSpindle,
    southPolarSpindle: autostartPrefs.raySimLayers.southPolarSpindle,
    vertexSpindle: autostartPrefs.raySimLayers.vertexSpindle,
    hornTorus: autostartPrefs.raySimLayers.hornTorus,
    upperRedTorus: autostartPrefs.raySimLayers.upperRedTorus,
    lowerBlueTorus: autostartPrefs.raySimLayers.lowerBlueTorus,
    yellowHeartTorus: autostartPrefs.raySimLayers.yellowHeartTorus,
  }));
  const [showZodiacDial, setShowZodiacDial] = useState<boolean>(
    () => autostartPrefs.raySimLayers.showZodiacDial
  );
  const [showMainAxes, setShowMainAxes] = useState<boolean>(
    () => autostartPrefs.raySimLayers.showMainAxes
  );
  const [showDialBadges, setShowDialBadges] = useState<boolean>(
    () => autostartPrefs.raySimLayers.showDialBadges
  );
  const [showDayFountain, setShowDayFountain] = useState<boolean>(
    () => autostartPrefs.raySimLayers.showDayFountain
  );
  const [showObserverDome, setShowObserverDome] = useState<boolean>(
    () => autostartPrefs.raySimLayers.showObserverDome
  );
  const [showDiurnalHourlyFan, setShowDiurnalHourlyFan] = useState<boolean>(
    () => autostartPrefs.raySimLayers.showDiurnalHourlyFan
  );
  const [showStarKaleidoscope, setShowStarKaleidoscope] = useState<boolean>(
    () => autostartPrefs.raySimLayers.showStarKaleidoscope
  );
  const [showNightEscapeArcs, setShowNightEscapeArcs] = useState<boolean>(
    () => autostartPrefs.raySimLayers.showNightEscapeArcs
  );
  const [showStraightChordContrast, setShowStraightChordContrast] = useState<boolean>(
    () => autostartPrefs.raySimLayers.showStraightChordContrast
  );
  const [showEclipseCones, setShowEclipseCones] = useState<boolean>(
    () => autostartPrefs.raySimLayers.showEclipseCones
  );
  const [de440Tick, setDe440Tick] = useState<number>(() => (isDe440KernelReady() ? 1 : 0));

  useEffect(() => {
    void ensureAllSpecKernelsLoaded();
    return subscribeDe440Kernel(() => setDe440Tick((v) => v + 1));
  }, []);

  const cameraPresetRef = useRef<SimulatorCameraPreset>(cameraPreset);
  cameraPresetRef.current = cameraPreset;
  const observerWorldTargetRef = useRef<THREE.Vector3>(new THREE.Vector3());

  useEffect(() => {
    if (!openFlyout) return;
    const onPointerDown = (ev: PointerEvent) => {
      const target = ev.target as Node;
      if (dockRef.current && !dockRef.current.contains(target)) {
        setOpenFlyout(null);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpenFlyout(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openFlyout]);

  const handleCameraPressWithAutostart = (camId: SimulatorCameraPreset, label: string) => {
    handleSmartClick(
      `raysim-cam-${camId}`,
      () => setCameraPreset(camId),
      () => {
        setCameraPreset(camId);
        updateAutostartPrefs(
          (prev) => ({
            ...prev,
            raySimCamera: camId,
          }),
          { label: `Promienie 3D: ${label}`, enabled: true }
        );
      }
    );
  };

  const toggleTorusWithAutostart = (key: keyof RaySimTorusVisibilityState, label: string) => {
    handleSmartClick(
      `raysim-layer-${key}`,
      () => setTorusVis((prev) => ({ ...prev, [key]: !prev[key] })),
      () => {
        const nextAuto = !autostartPrefs.raySimLayers[key];
        setTorusVis((prev) => ({ ...prev, [key]: nextAuto }));
        updateAutostartPrefs(
          (prev) => ({
            ...prev,
            raySimLayers: {
              ...prev.raySimLayers,
              [key]: nextAuto,
            },
          }),
          { label: `Promienie 3D: ${label}`, enabled: nextAuto }
        );
      }
    );
  };

  const toggleBoolLayerWithAutostart = (
    key: Exclude<keyof RaySimLayersPrefs, keyof RaySimTorusVisibilityState>,
    label: string,
    setter: React.Dispatch<React.SetStateAction<boolean>>
  ) => {
    handleSmartClick(
      `raysim-layer-${key}`,
      () => setter((v) => !v),
      () => {
        const nextAuto = !autostartPrefs.raySimLayers[key];
        setter(nextAuto);
        updateAutostartPrefs(
          (prev) => ({
            ...prev,
            raySimLayers: {
              ...prev.raySimLayers,
              [key]: nextAuto,
            },
          }),
          { label: `Promienie 3D: ${label}`, enabled: nextAuto }
        );
      }
    );
  };

  // 1. Inicjalizacja jednorazowej sceny WebGL z prealokowanymi buforami promieni
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04070e);

    const w0 = Math.max(320, container.clientWidth);
    const h0 = Math.max(320, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(42, w0 / h0, 0.08, 420);
    camera.position.set(14.2, 13.0, 21.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w0, h0);
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 1.4;
    controls.maxDistance = 78;
    controls.target.set(0, 1.0, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 1.25));

    // Obracający się współosiowy wklęsły dysk Ziemi (R = 8,50 = 20 015 km)
    const earthDiskGroup = new THREE.Group();
    scene.add(earthDiskGroup);

    const buildShapedDiskGeo = (yLift: number): THREE.BufferGeometry => {
      const geo = createConcaveRingGeometry(DISK_HOLE_RADIUS, R_DISK, 160, 56);
      const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < posAttr.count; i++) {
        const r = Math.hypot(arr[i * 3], arr[i * 3 + 2]);
        arr[i * 3 + 1] = getSurfaceY(r, 1.0) + yLift;
      }
      posAttr.needsUpdate = true;
      geo.computeVertexNormals();
      return geo;
    };

    const goldenPhiTexture = createGoldenEarthTexture();
    const topGeo = buildShapedDiskGeo(0.0);
    const topMat = new THREE.MeshBasicMaterial({
      map: goldenPhiTexture,
      side: THREE.DoubleSide,
    });
    const topDiskMesh = new THREE.Mesh(topGeo, topMat);
    earthDiskGroup.add(topDiskMesh);

    const dayNightCanvas = document.createElement('canvas');
    dayNightCanvas.width = 512;
    dayNightCanvas.height = 512;
    const dayNightTexture = new THREE.CanvasTexture(dayNightCanvas);
    dayNightTexture.colorSpace = THREE.SRGBColorSpace;
    const overlayGeo = buildShapedDiskGeo(0.0022);
    const overlayMesh = new THREE.Mesh(
      overlayGeo,
      new THREE.MeshBasicMaterial({
        map: dayNightTexture,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      })
    );
    earthDiskGroup.add(overlayMesh);

    // Obręcz korony Antarktydy (90° Pd.) oraz Otwarte Oko Północy (60 km)
    const rimPts: THREE.Vector3[] = [];
    const eqPts: THREE.Vector3[] = [];
    const yRim = getSurfaceY(R_DISK, 1.0) + 0.006;
    const yEq = getSurfaceY(R_DISK * 0.5, 1.0) + 0.006;
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      rimPts.push(new THREE.Vector3(R_DISK * Math.cos(a), yRim, R_DISK * Math.sin(a)));
      eqPts.push(new THREE.Vector3(R_DISK * 0.5 * Math.cos(a), yEq, R_DISK * 0.5 * Math.sin(a)));
    }
    earthDiskGroup.add(
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(rimPts),
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
      ),
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(eqPts),
        new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.42 })
      )
    );

    const terminatorAscLine = createPreallocatedSolidLine(128, 0xfde047, 0.95);
    const terminatorDscLine = createPreallocatedSolidLine(128, 0xf97316, 0.92);
    earthDiskGroup.add(terminatorAscLine, terminatorDscLine);

    // Pełny zestaw 7 indywidualnie włączanych torusów i wrzecion z głównego modelu 3D
    const allTorusesRig = buildRaySimAllTorusesRig();
    scene.add(allTorusesRig.rootGroup);

    // Płaska kanoniczna Tarcza Zodiaku (y = 0, bez przechylania) bezpośrednio wokół Dysku Ziemi
    const maxAniso = renderer.capabilities.getMaxAnisotropy() ?? 8;
    const zodiacDialRig = buildRaySimZodiacDialRig(maxAniso);
    scene.add(zodiacDialRig.rootGroup);

    // Roczna pętla korytarza Słońca (prealokowana)
    const sunAnnualLoopLine = createPreallocatedSolidLine(181, 0xfbbf24, 0.85);
    scene.add(sunAnnualLoopLine);

    // Ognisko Słońca i Księżyca (rozmiar dopasowany 1:1 do tarczy na małej kopule obserwatora: r = 0.085)
    const sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    const sunGlowMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 18, 18),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 18, 18),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd })
    );
    scene.add(sunMesh, sunGlowMesh, moonMesh);

    // Prealokowana globalna fontanna promieni dziennych (56 geodezyjnych) + 12 łuków ucieczki nocnej Bouguera
    const fountainDayLines: THREE.Line[] = [];
    for (let i = 0; i < FOUNTAIN_TOTAL_DAY_RAYS; i++) {
      const isGraze = i < FOUNTAIN_GRAZE_COUNT;
      const ln = createPreallocatedColoredLine(RAY_VERTICES, isGraze ? 0.78 : 0.62);
      scene.add(ln);
      fountainDayLines.push(ln);
    }
    const fountainEscapeLines: THREE.Line[] = [];
    for (let i = 0; i < FOUNTAIN_ESCAPE_COUNT; i++) {
      const ln = createPreallocatedColoredLine(RAY_VERTICES, 0.45, 0x38bdf8, true);
      scene.add(ln);
      fountainEscapeLines.push(ln);
    }

    // Czerwona szpilka obserwatora oraz jego osobista ruchoma kopuła horyzontu
    const observerPinGroup = new THREE.Group();
    const pinStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.28, 10),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    pinStem.position.y = 0.14;
    const pinHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xfb7185 })
    );
    pinHead.position.y = 0.28;
    observerPinGroup.add(pinStem, pinHead);
    scene.add(observerPinGroup);

    // Pełna zamknięta Sfera Lokalnego Horyzontu obserwatora: lokalne X = Wschód, Y = Zenit, -Y = Nadir, -Z = Północ, +Z = Południe
    const observerDomeRoot = new THREE.Group();
    scene.add(observerDomeRoot);

    const domeUpperShellMesh = new THREE.Mesh(
      new THREE.SphereGeometry(LOCAL_DOME_RADIUS, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.055,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const domeLowerShellMesh = new THREE.Mesh(
      new THREE.SphereGeometry(LOCAL_DOME_RADIUS, 36, 18, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      new THREE.MeshBasicMaterial({
        color: 0x1e3a8a,
        transparent: true,
        opacity: 0.045,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    observerDomeRoot.add(domeUpperShellMesh, domeLowerShellMesh);

    const horizPts: THREE.Vector3[] = [];
    for (let i = 0; i <= CIRCLE_SEGS; i++) {
      const a = (i / CIRCLE_SEGS) * Math.PI * 2;
      horizPts.push(
        new THREE.Vector3(LOCAL_DOME_RADIUS * Math.cos(a), 0.008, LOCAL_DOME_RADIUS * Math.sin(a))
      );
    }
    const localHorizonRing = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(horizPts),
      new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.96 })
    );
    observerDomeRoot.add(localHorizonRing);

    const pvUpperPts: THREE.Vector3[] = [];
    const pvLowerPts: THREE.Vector3[] = [];
    const merUpperPts: THREE.Vector3[] = [];
    const merLowerPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 64; i++) {
      const thUp = (i / 64) * Math.PI;
      const thDown = Math.PI + (i / 64) * Math.PI;
      pvUpperPts.push(
        new THREE.Vector3(LOCAL_DOME_RADIUS * Math.cos(thUp), LOCAL_DOME_RADIUS * Math.sin(thUp), 0)
      );
      pvLowerPts.push(
        new THREE.Vector3(LOCAL_DOME_RADIUS * Math.cos(thDown), LOCAL_DOME_RADIUS * Math.sin(thDown), 0)
      );
      merUpperPts.push(
        new THREE.Vector3(0, LOCAL_DOME_RADIUS * Math.sin(thUp), -LOCAL_DOME_RADIUS * Math.cos(thUp))
      );
      merLowerPts.push(
        new THREE.Vector3(0, LOCAL_DOME_RADIUS * Math.sin(thDown), -LOCAL_DOME_RADIUS * Math.cos(thDown))
      );
    }
    const zenithNadirAxisLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, LOCAL_DOME_RADIUS, 0),
        new THREE.Vector3(0, -LOCAL_DOME_RADIUS, 0),
      ]),
      new THREE.LineBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.42 })
    );
    const zenithDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
    );
    zenithDot.position.set(0, LOCAL_DOME_RADIUS, 0);
    const nadirDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xa78bfa })
    );
    nadirDot.position.set(0, -LOCAL_DOME_RADIUS, 0);

    observerDomeRoot.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pvUpperPts),
        new THREE.LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.82 })
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pvLowerPts),
        new THREE.LineBasicMaterial({ color: 0x15803d, transparent: true, opacity: 0.44 })
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(merUpperPts),
        new THREE.LineBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.78 })
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(merLowerPts),
        new THREE.LineBasicMaterial({ color: 0x166534, transparent: true, opacity: 0.42 })
      ),
      zenithNadirAxisLine,
      zenithDot,
      nadirDot
    );

    const compassSpecs: Array<{ txt: string; col: string; x: number; y: number; z: number }> = [
      { txt: 'Pn.', col: '#f87171', x: 0, y: 0.14, z: -LOCAL_DOME_RADIUS - 0.14 },
      { txt: 'Wsch.', col: '#4ade80', x: LOCAL_DOME_RADIUS + 0.18, y: 0.14, z: 0 },
      { txt: 'Pd.', col: '#fbbf24', x: 0, y: 0.14, z: LOCAL_DOME_RADIUS + 0.14 },
      { txt: 'Zach.', col: '#38bdf8', x: -LOCAL_DOME_RADIUS - 0.18, y: 0.14, z: 0 },
      { txt: 'Zenit', col: '#e2e8f0', x: 0, y: LOCAL_DOME_RADIUS + 0.16, z: 0 },
      { txt: 'Nadir', col: '#c4b5fd', x: 0, y: -LOCAL_DOME_RADIUS - 0.16, z: 0 },
    ];
    for (const cs of compassSpecs) {
      const badge = createCompactLabelSprite(cs.txt, cs.col);
      badge.position.set(cs.x, cs.y, cs.z);
      badge.scale.multiplyScalar(0.54);
      observerDomeRoot.add(badge);
    }

    const domeEquatorAboveSegs = createPreallocatedSolidLineSegments(128, 0x3b82f6, 0.96);
    const domeEquatorBelowSegs = createPreallocatedSolidLineSegments(128, 0x2563eb, 0.48);
    const domeEclipticAboveSegs = createPreallocatedSolidLineSegments(128, 0xf97316, 0.96);
    const domeEclipticBelowSegs = createPreallocatedSolidLineSegments(128, 0xc2410c, 0.48);
    const domeSunDiurnalAboveSegs = createPreallocatedSolidLineSegments(128, 0xfacc15, 0.92);
    const domeSunDiurnalBelowSegs = createPreallocatedSolidLineSegments(128, 0x818cf8, 0.42);
    const domeEquatorLabel = createCompactLabelSprite('Równik N.', '#60a5fa');
    domeEquatorLabel.scale.multiplyScalar(0.46);
    const domeEclipticLabel = createCompactLabelSprite('Ekliptyka', '#fb923c');
    domeEclipticLabel.scale.multiplyScalar(0.46);
    observerDomeRoot.add(
      domeEquatorAboveSegs,
      domeEquatorBelowSegs,
      domeEclipticAboveSegs,
      domeEclipticBelowSegs,
      domeSunDiurnalAboveSegs,
      domeSunDiurnalBelowSegs,
      domeEquatorLabel,
      domeEclipticLabel
    );

    // Pozorny obraz Słońca i Księżyca na pełnej sferze horyzontu (jasny nad horyzontem, półprzezroczysty pod horyzontem)
    const domeApparentSunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 1.0 })
    );
    const domeApparentMoonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 1.0 })
    );
    observerDomeRoot.add(domeApparentSunMesh, domeApparentMoonMesh);

    // Opcjonalna przerywana prosta cięciwa euklidesowa
    const domeStraightChordLine = createPreallocatedSolidLine(2, 0xf43f5e, 0.72);
    scene.add(domeStraightChordLine);

    // Główny promień Słońca -> Obserwator (wyraźna złota rura aktualizowana na żywo)
    const initCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 2.4, 4.25),
      new THREE.Vector3(0, 1.2, 2.1),
      new THREE.Vector3(0, 0.01, 0.5),
    ]);
    const mainObserverSunTube = new THREE.Mesh(
      new THREE.TubeGeometry(initCurve, 52, 0.036, 10, false),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.98 })
    );
    scene.add(mainObserverSunTube);

    const nightObserverGrazeLine = createPreallocatedSolidLine(RAY_VERTICES, 0xfde047, 0.85);
    const nightObserverEscapeLine = createPreallocatedColoredLine(RAY_VERTICES, 0.85, 0xf97316, true);
    const observerMoonLine = createPreallocatedColoredLine(RAY_VERTICES, 0.86, 0x7dd3fc);
    scene.add(nightObserverGrazeLine, nightObserverEscapeLine, observerMoonLine);

    // Dobowy wachlarz 12 godzinnych geodezyjnych Słońca wchodzących w kopułę obserwatora (od ASC przez MC do DSC)
    const diurnalFanLines: THREE.Line[] = [];
    for (let i = 0; i < DIURNAL_FAN_COUNT; i++) {
      const ln = createPreallocatedColoredLine(RAY_VERTICES, 0.52);
      scene.add(ln);
      diurnalFanLines.push(ln);
    }

    // Kalejdoskop 18 jasnych gwiazd stałych zbiegających się z Białej Kuli Sfery Niebieskiej (13,75) w oko obserwatora
    const starKaleidoscopeLines: THREE.Line[] = [];
    for (let i = 0; i < STAR_KALEIDOSCOPE_COUNT; i++) {
      const ln = createPreallocatedColoredLine(RAY_VERTICES, 0.55);
      scene.add(ln);
      starKaleidoscopeLines.push(ln);
    }
    const domeStarPositions = new Float32Array(STAR_KALEIDOSCOPE_COUNT * 3);
    const domeStarGeo = new THREE.BufferGeometry();
    domeStarGeo.setAttribute('position', new THREE.BufferAttribute(domeStarPositions, 3));
    const domeStarDots = new THREE.Points(
      domeStarGeo,
      new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.09, transparent: true, opacity: 0.95 })
    );
    domeStarDots.visible = false;
    observerDomeRoot.add(domeStarDots);

    const eclipseDiskLocalGroup = new THREE.Group();
    earthDiskGroup.add(eclipseDiskLocalGroup);
    const eclipseWorldGroup = new THREE.Group();
    scene.add(eclipseWorldGroup);

    const rig: RaySimSceneRig = {
      scene,
      camera,
      renderer,
      controls,
      earthDiskGroup,
      topDiskMesh,
      dayNightCanvas,
      dayNightTexture,
      goldenPhiTexture,
      terminatorAscLine,
      terminatorDscLine,
      sunMesh,
      sunGlowMesh,
      moonMesh,
      sunAnnualLoopLine,
      allTorusesRig,
      zodiacDialRig,
      fountainDayLines,
      fountainEscapeLines,
      observerPinGroup,
      observerDomeRoot,
      domeEquatorAboveSegs,
      domeEquatorBelowSegs,
      domeEclipticAboveSegs,
      domeEclipticBelowSegs,
      domeSunDiurnalAboveSegs,
      domeSunDiurnalBelowSegs,
      domeEquatorLabel,
      domeEclipticLabel,
      domeApparentSunMesh,
      domeApparentMoonMesh,
      domeStraightChordLine,
      mainObserverSunTube,
      mainObserverSunPointsRef: [],
      nightObserverGrazeLine,
      nightObserverEscapeLine,
      observerMoonLine,
      diurnalFanLines,
      starKaleidoscopeLines,
      domeStarDots,
      eclipseDiskLocalGroup,
      eclipseWorldGroup,
    };
    rigRef.current = rig;

    const prevTarget = new THREE.Vector3(0, 1.0, 0);
    const animate = () => {
      animIdRef.current = requestAnimationFrame(animate);
      if (cameraPresetRef.current === '3') {
        const delta = observerWorldTargetRef.current.clone().sub(prevTarget);
        if (delta.lengthSq() > 1e-10 && delta.lengthSq() < 25) {
          camera.position.add(delta);
          controls.target.copy(observerWorldTargetRef.current);
        }
        prevTarget.copy(controls.target);
      } else {
        prevTarget.copy(controls.target);
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resizeObs = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w < 10 || h < 10) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObs.observe(container);

    return () => {
      resizeObs.disconnect();
      if (animIdRef.current) cancelAnimationFrame(animIdRef.current);
      controls.dispose();
      disposeObjectTree(scene);
      dayNightTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rigRef.current = null;
    };
  }, []);

  // Przełączanie presetów kamery (1: Widok 3D, 2: Płaska Tarcza Zodiaku z góry 1:1, 3: Osobista Kopuła, 4: Przekrój z boku)
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    rig.camera.up.set(0, 1, 0);
    if (cameraPreset === '1') {
      rig.controls.target.set(0, 0.8, 0);
      rig.camera.position.set(13.2, 13.4, 20.2);
    } else if (cameraPreset === '2') {
      rig.controls.target.set(0, 0, 0);
      rig.camera.position.set(0, 29.5, 0.001);
    } else if (cameraPreset === '3') {
      const obsP = observerWorldTargetRef.current;
      rig.controls.target.copy(obsP);
      const radialOut = new THREE.Vector3(obsP.x, 0, obsP.z);
      if (radialOut.lengthSq() < 1e-4) radialOut.set(0, 0, 1);
      else radialOut.normalize();
      rig.camera.position
        .copy(obsP)
        .addScaledVector(radialOut, 5.2)
        .add(new THREE.Vector3(2.4, 1.5, 0));
    } else if (cameraPreset === '4') {
      rig.controls.target.set(0, 0.8, 0);
      rig.camera.position.set(32.0, 0.8, 0.01);
    }
    rig.controls.update();
  }, [cameraPreset]);

  // 2. Bezalokacyjna aktualizacja w miejscu wszystkich promieni geodezyjnych BVP, maski dnia/nocy i osobistej kopuły obserwatora
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;

    const clampedLat = THREE.MathUtils.clamp(Number.isFinite(lat) ? lat : 0, -89.95, 89.95);
    const safeLon = THREE.MathUtils.clamp(Number.isFinite(lon) ? lon : 0, -180, 180);

    // Obrót gwiazdowy dysku w płaszczyźnie bezwładności y = 0 (ścisła ramka IERS UT1 / IAU 2006/2000A)
    const specFrame = buildSpecTimeAndEarthFrame(currentDate, clampedLat, safeLon, 0);
    const gmstDeg = specFrame.gastDeg;
    const ramcDeg = specFrame.ramcDeg;
    const ramcAngle = getCCWAngle(ramcDeg);
    const diskRotY = ramcAngle + Math.PI * 0.5 - safeLon * DEG2RAD;

    rig.earthDiskGroup.rotation.set(0, diskRotY, 0);
    rig.earthDiskGroup.updateMatrixWorld(true);

    const corridorMode = CANONICAL_SOLAR_CORRIDOR_MODE;
    const useGoldenPhiMetric = CANONICAL_USE_GOLDEN_PHI_METRIC;

    updateRaySimAllTorusesRig(
      rig.allTorusesRig,
      clampedLat,
      ramcDeg,
      diskRotY,
      torusVis
    );

    const sunData = positions.find((p) => p.id === 'Sun');
    const moonData = positions.find((p) => p.id === 'Moon');

    const astroTime = new Astronomy.AstroTime(currentDate);
    const obsAstro = new Astronomy.Observer(clampedLat, safeLon, 0);
    const de440Ready = isDe440KernelReady();
    const sunSpecTopo = de440Ready
      ? reduceBodyAstrometricAtFrame(10, specFrame, clampedLat, true)
      : null;
    const sunSpecGeo = de440Ready
      ? reduceBodyAstrometricAtFrame(10, specFrame, clampedLat, false)
      : null;
    const moonSpecTopo = de440Ready
      ? reduceBodyAstrometricAtFrame(301, specFrame, clampedLat, true)
      : null;
    const moonSpecGeo = de440Ready
      ? reduceBodyAstrometricAtFrame(301, specFrame, clampedLat, false)
      : null;

    let sunAltTopoDeg: number;
    let sunAzTopoDeg: number;
    let fallbackSunDecDeg: number;
    let fallbackSunRaDeg: number;
    if (sunSpecTopo && sunSpecGeo) {
      sunAltTopoDeg = sunSpecTopo.altitudeDeg;
      sunAzTopoDeg = sunSpecTopo.azimuthDeg;
      fallbackSunDecDeg = sunSpecGeo.decDeg;
      fallbackSunRaDeg = sunSpecGeo.raDeg;
    } else {
      const sunEq = Astronomy.Equator(Astronomy.Body.Sun, astroTime, obsAstro, true, true);
      const sunHor = Astronomy.Horizon(astroTime, obsAstro, sunEq.ra, sunEq.dec, 'normal');
      sunAltTopoDeg = sunHor.altitude;
      sunAzTopoDeg = sunHor.azimuth;
      fallbackSunDecDeg = sunEq.dec;
      fallbackSunRaDeg = sunEq.ra * 15.0;
    }

    const sunLonDeg = sunSpecGeo?.lonDeg ?? sunData?.lon ?? 0;
    const sunDecDeg = sunSpecGeo?.decDeg ?? sunData?.dec ?? fallbackSunDecDeg;
    const sunRaDeg = sunSpecGeo?.raDeg ?? sunData?.ra ?? fallbackSunRaDeg;
    let sunGeoLon = sunSpecGeo
      ? ((((sunSpecGeo.raDeg - gmstDeg) % 360) + 540) % 360) - 180
      : sunData?.geoLon;
    if (sunGeoLon === undefined) {
      sunGeoLon = (((sunRaDeg - gmstDeg) % 360) + 540) % 360 - 180;
    }
    const sunGeoLat = sunSpecGeo?.decDeg ?? sunData?.geoLat ?? sunDecDeg;

    // Położenie ogniska Słońca w wybranym korytarzu badawczym + roczna pętla Słońca
    const sunCorridor = evaluateSolarCorridorPosition(
      sunLonDeg,
      sunDecDeg,
      sunRaDeg,
      corridorMode,
      useGoldenPhiMetric
    );
    const sunWorldPos = sunCorridor.worldPos;
    rig.sunMesh.position.copy(sunWorldPos);
    rig.sunGlowMesh.position.copy(sunWorldPos);

    const loopPts: THREE.Vector3[] = [];
    const sinObl = Math.sin(OBLIQUITY_RAD);
    for (let i = 0; i <= 180; i++) {
      const lDeg = (i / 180) * 360;
      const dDeg = Math.asin(THREE.MathUtils.clamp(sinObl * Math.sin(lDeg * DEG2RAD), -1, 1)) * RAD2DEG;
      loopPts.push(
        evaluateSolarCorridorPosition(lDeg, dDeg, undefined, corridorMode, useGoldenPhiMetric).worldPos
      );
    }
    writePointsIntoLineBuffer(loopPts, rig.sunAnnualLoopLine, 181);

    // Księżyc
    const moonLonDeg = moonSpecGeo?.lonDeg ?? moonData?.lon ?? 0;
    const moonEclLatDeg = moonSpecGeo?.latDeg ?? moonData?.eclLat ?? 0;
    const moonDecDeg = moonSpecGeo?.decDeg ?? moonData?.dec ?? 0;
    const moonRaDeg =
      moonSpecGeo?.raDeg ?? moonData?.ra ?? eclipticToEquatorialRaDeg(moonLonDeg, moonEclLatDeg);
    const moonDistAu = moonSpecGeo?.distGeomAu ?? moonData?.distanceAU;
    const moonGeoLon = moonSpecGeo
      ? ((((moonSpecGeo.raDeg - gmstDeg) % 360) + 540) % 360) - 180
      : (moonData?.geoLon ?? ((((moonRaDeg - gmstDeg) % 360) + 540) % 360 - 180));
    const moonCorr = getLunarCorridorCoords(
      moonDecDeg,
      moonEclLatDeg,
      0,
      moonDistAu
    );
    const moonR = useGoldenPhiMetric
      ? decToGoldenDiskRadius(moonDecDeg, R_DISK)
      : moonCorr.r;
    const moonDir = ccwVecXZ(1, getCCWAngle(moonRaDeg), 0);
    const moonWorldPos = new THREE.Vector3(moonDir.x * moonR, moonCorr.y, moonDir.z * moonR);
    rig.moonMesh.position.copy(moonWorldPos);

    // Ewaluacja stanu zaćmienia Słońca i Księżyca z efemeryd DE440s + stożki cienia naciągnięte na dysk
    const eclipseState = evaluateDiskEclipseOpticsState(
      currentDate,
      Math.max(0.5, sunWorldPos.y),
      Math.max(0.25, moonWorldPos.y)
    );
    const { shadow: eclShadow, lunarShadow: eclLunarShadow } = eclipseState.snapshot;

    clearGroup(rig.eclipseDiskLocalGroup);
    clearGroup(rig.eclipseWorldGroup);
    if (
      showEclipseCones &&
      (eclipseState.hasActiveSolarEclipse || eclipseState.hasActiveLunarEclipse)
    ) {
      const eclBuilt = buildFlatDiskStretchedEclipse3DGroup({
        eclipseState,
        sunWorldPos,
        moonWorldPos,
        diskCenterWorld: new THREE.Vector3(0, 0, 0),
        diskRotY,
        rDisk: R_DISK,
        concavityMultiplier: 1.0,
        useGoldenPhiMetric,
        showLabels: showDialBadges,
      });
      rig.eclipseDiskLocalGroup.add(eclBuilt.diskLocalGroup);
      rig.eclipseWorldGroup.add(eclBuilt.worldSpaceGroup);
    }

    // Aktualizacja płaskiej Tarczy Zodiaku wokół dysku (y = 0)
    const liveAstroSummary = computeRaySimAstroAnglesSummary(positions, currentDate, clampedLat, safeLon);
    updateRaySimZodiacDialRig(
      rig.zodiacDialRig,
      liveAstroSummary,
      sunWorldPos,
      moonWorldPos,
      showZodiacDial,
      showMainAxes,
      showDialBadges
    );

    // Odświeżenie maski dnia, nocy oraz rzeczywistych cieni zaćmień (WGS-84) na powierzchni dysku
    const eclPaintKey =
      showEclipseCones && eclipseState.hasActiveSolarEclipse
        ? `S:${Math.round(currentDate.getTime() / 15000)}`
        : showEclipseCones && eclipseState.hasActiveLunarEclipse
          ? `L:${Math.round(eclLunarShadow.umbralMagnitude * 50)}`
          : 'E:0';
    const paintKey = `${Math.round(sunGeoLat * 20)}|${Math.round(sunGeoLon * 20)}|${Math.round(moonDecDeg * 10)}|${Math.round(moonGeoLon * 10)}|${eclPaintKey}|${useGoldenPhiMetric ? 'phi' : 'gl'}`;
    if (lastDayNightPaintKeyRef.current !== paintKey) {
      lastDayNightPaintKeyRef.current = paintKey;
      paintDiskDayNightAndLunarOverlay(
        rig.dayNightCanvas,
        sunGeoLat,
        sunGeoLon,
        moonDecDeg,
        moonGeoLon,
        moonDistAu,
        moonData?.illumFraction,
        showEclipseCones
          ? {
              solar: eclipseState.hasActiveSolarEclipse
                ? {
                    active: true,
                    latDeg: eclShadow.latDeg,
                    lonDeg: eclShadow.lonDeg,
                    umbraRadiusKm: eclShadow.umbraRadiusKm,
                    penumbraRadiusKm: eclShadow.penumbraRadiusKm,
                    isAnnular: eclShadow.umbraRadiusKm < 0,
                    maxObscuration: eclShadow.maxLocalObscuration,
                    snapshot: eclipseState.snapshot,
                  }
                : undefined,
              lunar: eclipseState.hasActiveLunarEclipse
                ? {
                    active: true,
                    umbralMagnitude: Math.max(0, eclLunarShadow.umbralMagnitude),
                    penumbralMagnitude: Math.max(0, eclLunarShadow.penumbralMagnitude),
                    isTotal: eclipseState.lunarKind === 'TOTAL',
                  }
                : undefined,
            }
          : undefined,
        useGoldenPhiMetric
      );
      rig.dayNightTexture.needsUpdate = true;
    }

    // Gałęzie terminatora wschodu (ASC - żółty) i zachodu (DSC - pomarańczowy) na tarczy dysku
    const localSurf = (r: number) => getSurfaceY(r, 1.0);
    const termBranches = buildDiskAscDscTerminatorBranches(
      sunGeoLat,
      sunGeoLon,
      SOLAR_HORIZON_GEO_DEG,
      R_DISK,
      localSurf,
      0.005,
      128,
      useGoldenPhiMetric
    );
    writePointsIntoLineBuffer(termBranches.ascLocalPoints, rig.terminatorAscLine, 128);
    writePointsIntoLineBuffer(termBranches.dscLocalPoints, rig.terminatorDscLine, 128);

    // Położenie obserwatora i jego lokalnej tetrady kompasowej
    const obsInfo = computeObserverDiskWorldAndBasis(
      clampedLat,
      safeLon,
      diskRotY,
      useGoldenPhiMetric,
      1.0,
      0.003
    );
    rig.observerPinGroup.position.copy(obsInfo.worldPos);
    observerWorldTargetRef.current.copy(obsInfo.worldPos);

    const tracer = getSharedPlebanskiRayTracer(R_DISK);
    const diskCenterWorld = new THREE.Vector3(0, 0, 0);

    // A. GLOBALNA FONTANNA PROMIENI SŁONECZNYCH 360° NA CAŁY OBSZAR DNIA
    const showFountain = showDayFountain;
    const colSunCore = new THREE.Color(0xfef08a);
    const colGraze = new THREE.Color(0xf97316);
    const colMidDay = new THREE.Color(0x34d399);
    const colHighDay = new THREE.Color(0xfacc15);
    const colEscapeStart = new THREE.Color(0xfb923c);
    const colEscapeEnd = new THREE.Color(0x38bdf8);

    if (showFountain) {
      const sunDecR = sunGeoLat * DEG2RAD;
      for (let k = 0; k < FOUNTAIN_GRAZE_COUNT; k++) {
        const dirAngle = (k / FOUNTAIN_GRAZE_COUNT) * Math.PI * 2;
        const hit = marchDiskRayToHorizonOrRim(
          sunGeoLat,
          sunGeoLon,
          SOLAR_HORIZON_GEO_DEG,
          dirAngle,
          R_DISK,
          useGoldenPhiMetric
        );
        const hitInfo = computeObserverDiskWorldAndBasis(
          hit.latDeg,
          hit.lonDeg,
          diskRotY,
          useGoldenPhiMetric,
          1.0,
          0.003
        );
        const azToSun = computeTopocentricCompassAzimuthDeg(
          hit.latDeg,
          hit.lonDeg,
          sunGeoLat,
          sunGeoLon
        );
        const altAtHit =
          hit.hitKind === 'terminator'
            ? 0.35
            : Math.max(0.45, hit.arrivalAltRad * RAD2DEG);
        const arrVec = buildTopocentricArrivalUnitWorld(
          hitInfo.eNorth,
          hitInfo.eEast,
          azToSun,
          altAtHit
        );
        const bvpCurve = tracer.traceSourceToObserverGeodesic({
          sourceWorld: sunWorldPos,
          targetWorld: hitInfo.worldPos,
          arrivalFromSourceWorld: arrVec,
          diskCenterWorld,
          diskRotYRad: diskRotY,
          getLocalSurfaceY: localSurf,
          observerLatDeg: hit.latDeg,
          samples: 36,
        });
        writeCurveIntoLineBuffer(
          bvpCurve,
          rig.fountainDayLines[k],
          RAY_VERTICES,
          colSunCore,
          hit.isRisingSide ? new THREE.Color(0xfde047) : colGraze
        );
      }

      let linePtr = FOUNTAIN_GRAZE_COUNT;
      for (const ring of FOUNTAIN_INNER_RINGS) {
        for (let j = 0; j < ring.count; j++) {
          const dirAngle = ((j + 0.5) / ring.count) * Math.PI * 2;
          const hit = marchDiskRayToHorizonOrRim(
            sunGeoLat,
            sunGeoLon,
            SOLAR_HORIZON_GEO_DEG,
            dirAngle,
            R_DISK,
            useGoldenPhiMetric
          );
          const subLatR = sunDecR;
          const subLonR = sunGeoLon * DEG2RAD;
          const hLatR = hit.latDeg * DEG2RAD;
          const hLonR = hit.lonDeg * DEG2RAD;
          const vSub = new THREE.Vector3(
            Math.cos(subLatR) * Math.cos(subLonR),
            Math.sin(subLatR),
            Math.cos(subLatR) * Math.sin(subLonR)
          );
          const vHit = new THREE.Vector3(
            Math.cos(hLatR) * Math.cos(hLonR),
            Math.sin(hLatR),
            Math.cos(hLatR) * Math.sin(hLonR)
          );
          const vMid = vSub.clone().lerp(vHit, ring.frac).normalize();
          const midLat = Math.asin(THREE.MathUtils.clamp(vMid.y, -1, 1)) * RAD2DEG;
          const midLon = Math.atan2(vMid.z, vMid.x) * RAD2DEG;

          const midInfo = computeObserverDiskWorldAndBasis(
            midLat,
            midLon,
            diskRotY,
            useGoldenPhiMetric,
            1.0,
            0.003
          );
          const sinAlt =
            Math.sin(midLat * DEG2RAD) * Math.sin(sunDecR) +
            Math.cos(midLat * DEG2RAD) *
              Math.cos(sunDecR) *
              Math.cos((midLon - sunGeoLon) * DEG2RAD);
          const midAlt = Math.max(1.0, Math.asin(THREE.MathUtils.clamp(sinAlt, -1, 1)) * RAD2DEG);
          const midAz = computeTopocentricCompassAzimuthDeg(midLat, midLon, sunGeoLat, sunGeoLon);
          const arrMid = buildTopocentricArrivalUnitWorld(
            midInfo.eNorth,
            midInfo.eEast,
            midAz,
            midAlt
          );

          const innerCurve = tracer.traceSourceToObserverGeodesic({
            sourceWorld: sunWorldPos,
            targetWorld: midInfo.worldPos,
            arrivalFromSourceWorld: arrMid,
            diskCenterWorld,
            diskRotYRad: diskRotY,
            getLocalSurfaceY: localSurf,
            observerLatDeg: midLat,
            samples: 34,
          });
          writeCurveIntoLineBuffer(
            innerCurve,
            rig.fountainDayLines[linePtr],
            RAY_VERTICES,
            colSunCore,
            ring.frac < 0.45 ? colHighDay : colMidDay
          );
          linePtr++;
        }
      }

      for (let e = 0; e < FOUNTAIN_ESCAPE_COUNT; e++) {
        const lnEsc = rig.fountainEscapeLines[e];
        if (!showNightEscapeArcs) {
          lnEsc.visible = false;
          continue;
        }
        const dirAngle = ((e + 0.25) / FOUNTAIN_ESCAPE_COUNT) * Math.PI * 2;
        const hit = marchDiskRayToHorizonOrRim(
          sunGeoLat,
          sunGeoLon,
          SOLAR_HORIZON_GEO_DEG,
          dirAngle,
          R_DISK,
          useGoldenPhiMetric
        );
        if (hit.hitKind !== 'terminator') {
          lnEsc.visible = false;
          continue;
        }
        const azToSun = computeTopocentricCompassAzimuthDeg(
          hit.latDeg,
          hit.lonDeg,
          sunGeoLat,
          sunGeoLon
        );
        const azAway = (azToSun + 180.0) % 360.0;
        const rawEsc = tracer.traceSkyRay(hit.latDeg, hit.lonDeg, 0.15, azAway, {
          diskRotYRad: diskRotY,
          diskCenterWorld,
          maxArcLenUnits: 4.2,
        });
        if (rawEsc.length >= 3) {
          const escCurve = new THREE.CatmullRomCurve3(rawEsc, false, 'centripetal', 0.5);
          writeCurveIntoLineBuffer(escCurve, lnEsc, RAY_VERTICES, colEscapeStart, colEscapeEnd);
          lnEsc.computeLineDistances();
        } else {
          lnEsc.visible = false;
        }
      }
    } else {
      for (const ln of rig.fountainDayLines) ln.visible = false;
      for (const ln of rig.fountainEscapeLines) ln.visible = false;
    }

    // B. OSOBISTA KOPUŁA HORYZONTU I KALEJDOSKOP PROMIENI OBSERWATORA
    rig.observerDomeRoot.visible = showObserverDome;

    rig.observerDomeRoot.position.copy(obsInfo.worldPos);
    const eSouth = obsInfo.eNorth.clone().negate();
    const basisMat = new THREE.Matrix4().makeBasis(obsInfo.eEast, obsInfo.eUp, eSouth);
    rig.observerDomeRoot.quaternion.setFromRotationMatrix(basisMat);

    const azAltToDomeLocal = (azDeg: number, altDeg: number, rad = LOCAL_DOME_RADIUS): THREE.Vector3 => {
      const azR = azDeg * DEG2RAD;
      const elR = altDeg * DEG2RAD;
      return new THREE.Vector3(
        rad * Math.cos(elR) * Math.sin(azR),
        rad * Math.sin(elR),
        -rad * Math.cos(elR) * Math.cos(azR)
      );
    };

    if (showObserverDome) {
      const latR = clampedLat * DEG2RAD;
      const ramcR = ramcDeg * DEG2RAD;
      const sinLat = Math.sin(latR);
      const cosLat = Math.cos(latR);
      const sinEps = Math.sin(OBLIQUITY_RAD);
      const cosEps = Math.cos(OBLIQUITY_RAD);

      // 1) Pełny 360° niebieski Równik Niebieski
      const eqRingPts: THREE.Vector3[] = [];
      for (let i = 0; i < 120; i++) {
        const hRad = -Math.PI + (i / 120) * Math.PI * 2;
        const sinAltEq = cosLat * Math.cos(hRad);
        const altEqDeg = Math.asin(THREE.MathUtils.clamp(sinAltEq, -1, 1)) * RAD2DEG;
        const sinAz = -Math.sin(hRad);
        const cosAz = -sinLat * Math.cos(hRad);
        const azEqDeg = ((Math.atan2(sinAz, cosAz) * RAD2DEG) % 360 + 360) % 360;
        eqRingPts.push(azAltToDomeLocal(azEqDeg, altEqDeg));
      }
      writeSplitClosedCircleIntoSegments(
        eqRingPts,
        rig.domeEquatorAboveSegs,
        rig.domeEquatorBelowSegs
      );
      const eqLabelH = -Math.PI * 0.32;
      const eqLabelAlt = Math.asin(THREE.MathUtils.clamp(cosLat * Math.cos(eqLabelH), -1, 1)) * RAD2DEG;
      const eqLabelAz =
        ((Math.atan2(-Math.sin(eqLabelH), -sinLat * Math.cos(eqLabelH)) * RAD2DEG) % 360 + 360) % 360;
      rig.domeEquatorLabel.position.copy(
        azAltToDomeLocal(eqLabelAz, eqLabelAlt, LOCAL_DOME_RADIUS + 0.16)
      );

      // 2) Pełna 360° Ekliptyka na zamkniętej sferze horyzontu
      const eclRingPts: THREE.Vector3[] = [];
      let bestEclPt = new THREE.Vector3(-LOCAL_DOME_RADIUS * 0.7, LOCAL_DOME_RADIUS * 0.7, 0);
      let bestEclScore = -Infinity;
      for (let i = 0; i < 120; i++) {
        const lamR = (i / 120) * Math.PI * 2;
        const sinLam = Math.sin(lamR);
        const cosLam = Math.cos(lamR);
        const decR = Math.asin(THREE.MathUtils.clamp(sinEps * sinLam, -1, 1));
        const raR = Math.atan2(cosEps * sinLam, cosLam);
        const hRad = ramcR - raR;
        const sinDec = Math.sin(decR);
        const cosDec = Math.cos(decR);
        const sinAlt = sinLat * sinDec + cosLat * cosDec * Math.cos(hRad);
        const altE = Math.asin(THREE.MathUtils.clamp(sinAlt, -1, 1)) * RAD2DEG;
        const sinAz = -Math.sin(hRad) * cosDec;
        const cosAz = cosLat * sinDec - sinLat * cosDec * Math.cos(hRad);
        const azE = ((Math.atan2(sinAz, cosAz) * RAD2DEG) % 360 + 360) % 360;
        const pt = azAltToDomeLocal(azE, altE);
        eclRingPts.push(pt);
        const score = -pt.x * 1.1 + pt.y * 0.85 - Math.abs(altE - 42) * 0.04;
        if (altE > 12 && score > bestEclScore) {
          bestEclScore = score;
          bestEclPt = azAltToDomeLocal(azE, altE, LOCAL_DOME_RADIUS + 0.16);
        }
      }
      writeSplitClosedCircleIntoSegments(
        eclRingPts,
        rig.domeEclipticAboveSegs,
        rig.domeEclipticBelowSegs
      );
      rig.domeEclipticLabel.position.copy(bestEclPt);

      // 3) Pełny całodobowy ślad Słońca na zamkniętej sferze obserwatora
      const sunDecR = sunDecDeg * DEG2RAD;
      const sunRingPts: THREE.Vector3[] = [];
      for (let i = 0; i < 120; i++) {
        const hRad = -Math.PI + (i / 120) * Math.PI * 2;
        const sinAlt =
          sinLat * Math.sin(sunDecR) + cosLat * Math.cos(sunDecR) * Math.cos(hRad);
        const altD = Math.asin(THREE.MathUtils.clamp(sinAlt, -1, 1)) * RAD2DEG;
        const sinAz = -Math.sin(hRad) * Math.cos(sunDecR);
        const cosAz =
          cosLat * Math.sin(sunDecR) - sinLat * Math.cos(sunDecR) * Math.cos(hRad);
        const azD = ((Math.atan2(sinAz, cosAz) * RAD2DEG) % 360 + 360) % 360;
        sunRingPts.push(azAltToDomeLocal(azD, altD));
      }
      writeSplitClosedCircleIntoSegments(
        sunRingPts,
        rig.domeSunDiurnalAboveSegs,
        rig.domeSunDiurnalBelowSegs
      );

      // Pozorne położenie Słońca i Księżyca na pełnej sferze horyzontu
      const obsSunAlt = sunAltTopoDeg;
      const obsSunAz = sunAzTopoDeg;
      rig.domeApparentSunMesh.visible = true;
      rig.domeApparentSunMesh.position.copy(azAltToDomeLocal(obsSunAz, obsSunAlt));
      (rig.domeApparentSunMesh.material as THREE.MeshBasicMaterial).opacity =
        obsSunAlt >= SOLAR_TOPO_ALT_THRESHOLD_DEG ? 1.0 : 0.45;

      let moonAltTopoDeg: number;
      let moonAzTopoDeg: number;
      if (moonSpecTopo) {
        moonAltTopoDeg = moonSpecTopo.altitudeDeg;
        moonAzTopoDeg = moonSpecTopo.azimuthDeg;
      } else {
        const moonEq = Astronomy.Equator(Astronomy.Body.Moon, astroTime, obsAstro, true, true);
        const moonHor = Astronomy.Horizon(astroTime, obsAstro, moonEq.ra, moonEq.dec, 'normal');
        moonAltTopoDeg = moonHor.altitude;
        moonAzTopoDeg = moonHor.azimuth;
      }
      rig.domeApparentMoonMesh.visible = true;
      rig.domeApparentMoonMesh.position.copy(azAltToDomeLocal(moonAzTopoDeg, moonAltTopoDeg));
      (rig.domeApparentMoonMesh.material as THREE.MeshBasicMaterial).opacity =
        moonAltTopoDeg >= -0.26 ? 1.0 : 0.42;
      if (moonAltTopoDeg >= -0.26) {
        const moonArr = buildTopocentricArrivalUnitWorld(
          obsInfo.eNorth,
          obsInfo.eEast,
          moonAzTopoDeg,
          Math.max(0.25, moonAltTopoDeg)
        );
        const moonCurve = tracer.traceSourceToObserverGeodesic({
          sourceWorld: moonWorldPos,
          targetWorld: obsInfo.worldPos,
          arrivalFromSourceWorld: moonArr,
          diskCenterWorld,
          diskRotYRad: diskRotY,
          getLocalSurfaceY: localSurf,
          observerLatDeg: clampedLat,
          samples: 38,
        });
        writeCurveIntoLineBuffer(
          moonCurve,
          rig.observerMoonLine,
          RAY_VERTICES,
          new THREE.Color(0xe0f2fe),
          new THREE.Color(0x38bdf8)
        );
      } else {
        rig.observerMoonLine.visible = false;
      }
    } else {
      rig.observerMoonLine.visible = false;
    }

    // 3) Główny promień geodezyjny BVP Słońce -> Obserwator
    const obsSunAltDeg = sunAltTopoDeg;
    const obsSunAzDeg = sunAzTopoDeg;
    const isSunUpForObserver = obsSunAltDeg >= SOLAR_TOPO_ALT_THRESHOLD_DEG;

    if (isSunUpForObserver) {
      const sunArr = buildTopocentricArrivalUnitWorld(
        obsInfo.eNorth,
        obsInfo.eEast,
        obsSunAzDeg,
        Math.max(0.2, obsSunAltDeg)
      );
      const mainCurve = tracer.traceSourceToObserverGeodesic({
        sourceWorld: sunWorldPos,
        targetWorld: obsInfo.worldPos,
        arrivalFromSourceWorld: sunArr,
        diskCenterWorld,
        diskRotYRad: diskRotY,
        getLocalSurfaceY: localSurf,
        observerLatDeg: clampedLat,
        samples: 44,
      });
      rig.mainObserverSunTube.geometry.dispose();
      rig.mainObserverSunTube.geometry = new THREE.TubeGeometry(mainCurve, 56, 0.036, 10, false);
      rig.mainObserverSunTube.visible = true;
      rig.nightObserverGrazeLine.visible = false;
      rig.nightObserverEscapeLine.visible = false;

      const sampledMain = mainCurve.getPoints(56);
      rig.mainObserverSunPointsRef = sampledMain;
    } else {
      rig.mainObserverSunTube.visible = false;
      const grazeHit = findDiskTerminatorGrazeTowardObserver(
        sunGeoLat,
        sunGeoLon,
        clampedLat,
        safeLon,
        SOLAR_HORIZON_GEO_DEG,
        R_DISK,
        useGoldenPhiMetric
      );
      const grazeInfo = computeObserverDiskWorldAndBasis(
        grazeHit.latDeg,
        grazeHit.lonDeg,
        diskRotY,
        useGoldenPhiMetric,
        1.0,
        0.003
      );
      const azToSun = computeTopocentricCompassAzimuthDeg(
        grazeHit.latDeg,
        grazeHit.lonDeg,
        sunGeoLat,
        sunGeoLon
      );
      const grazeArr = buildTopocentricArrivalUnitWorld(
        grazeInfo.eNorth,
        grazeInfo.eEast,
        azToSun,
        0.35
      );
      const nightTrace = tracer.traceNightTerminatorGrazeAndEscape({
        sourceWorld: sunWorldPos,
        grazeWorld: grazeInfo.worldPos,
        grazeLatDeg: grazeHit.latDeg,
        grazeLonDeg: grazeHit.lonDeg,
        grazeArrivalFromSourceWorld: grazeArr,
        azAwayDeg: (azToSun + 180.0) % 360.0,
        escapeArcLenUnits: Math.min(7.2, Math.max(2.2, obsInfo.worldPos.distanceTo(grazeInfo.worldPos) * 1.25)),
        diskCenterWorld,
        diskRotYRad: diskRotY,
        getLocalSurfaceY: localSurf,
      });
      writePointsIntoLineBuffer(
        nightTrace.toGrazeCurve.getPoints(44),
        rig.nightObserverGrazeLine,
        RAY_VERTICES
      );
      if (nightTrace.escapePoints.length >= 3) {
        const escC = new THREE.CatmullRomCurve3(nightTrace.escapePoints, false, 'centripetal', 0.5);
        writeCurveIntoLineBuffer(
          escC,
          rig.nightObserverEscapeLine,
          RAY_VERTICES,
          new THREE.Color(0xf97316),
          new THREE.Color(0x6366f1)
        );
        rig.nightObserverEscapeLine.computeLineDistances();
      } else {
        rig.nightObserverEscapeLine.visible = false;
      }
    }

    // Opcjonalna prosta cięciwa z linijki dla porównania z zakrzywioną geodezyjną
    if (showStraightChordContrast) {
      writePointsIntoLineBuffer([sunWorldPos, obsInfo.worldPos], rig.domeStraightChordLine, 2);
    } else {
      rig.domeStraightChordLine.visible = false;
    }

    // 4) Dobowy wachlarz 12 godzinnych promieni Słońca wchodzących w osobistą kopułę obserwatora
    if (showObserverDome && showDiurnalHourlyFan) {
      const sunDecR = sunDecDeg * DEG2RAD;
      const latR = clampedLat * DEG2RAD;
      for (let k = 0; k < DIURNAL_FAN_COUNT; k++) {
        const hDeg = -165 + k * 30;
        const hRad = hDeg * DEG2RAD;
        const sinAlt =
          Math.sin(latR) * Math.sin(sunDecR) + Math.cos(latR) * Math.cos(sunDecR) * Math.cos(hRad);
        const altH = Math.asin(THREE.MathUtils.clamp(sinAlt, -1, 1)) * RAD2DEG;
        const fanLine = rig.diurnalFanLines[k];
        if (altH < 0.1) {
          fanLine.visible = false;
          continue;
        }
        const sinAz = -Math.sin(hRad) * Math.cos(sunDecR);
        const cosAz =
          Math.cos(latR) * Math.sin(sunDecR) - Math.sin(latR) * Math.cos(sunDecR) * Math.cos(hRad);
        const azH = ((Math.atan2(sinAz, cosAz) * RAD2DEG) % 360 + 360) % 360;

        const currentLhaDeg = ((((safeLon - sunGeoLon) % 360) + 540) % 360) - 180;
        const deltaHourRad = (hDeg - currentLhaDeg) * DEG2RAD;
        const virtualSunAtHour = sunWorldPos.clone().applyAxisAngle(obsInfo.eUp, deltaHourRad);
        const arrH = buildTopocentricArrivalUnitWorld(obsInfo.eNorth, obsInfo.eEast, azH, altH);

        const hourCurve = tracer.traceSourceToObserverGeodesic({
          sourceWorld: virtualSunAtHour,
          targetWorld: obsInfo.worldPos,
          arrivalFromSourceWorld: arrH,
          diskCenterWorld,
          diskRotYRad: diskRotY,
          getLocalSurfaceY: localSurf,
          observerLatDeg: clampedLat,
          samples: 32,
        });
        writeCurveIntoLineBuffer(
          hourCurve,
          fanLine,
          RAY_VERTICES,
          new THREE.Color(0xfef08a),
          hDeg < 0 ? new THREE.Color(0x34d399) : new THREE.Color(0xf59e0b)
        );
      }
    } else {
      for (const ln of rig.diurnalFanLines) ln.visible = false;
    }

    // 5) Kalejdoskop 18 jasnych gwiazd stałych z Wewnętrznej Sfery Niebieskiej (13,7533) do oka obserwatora
    if (showObserverDome && showStarKaleidoscope) {
      const rCelSphere = 13.7533;
      const latR = clampedLat * DEG2RAD;
      const starDotAttr = rig.domeStarDots.geometry.getAttribute('position') as THREE.BufferAttribute;
      const starDotArr = starDotAttr.array as Float32Array;
      rig.domeStarDots.visible = true;

      for (let sIdx = 0; sIdx < STAR_KALEIDOSCOPE_COUNT; sIdx++) {
        const star = ASTROLABE_STARS[sIdx];
        const starLine = rig.starKaleidoscopeLines[sIdx];
        const decR = star.decDeg * DEG2RAD;
        const lhaR = (ramcDeg - star.raDeg) * DEG2RAD;
        const sinAlt =
          Math.sin(latR) * Math.sin(decR) + Math.cos(latR) * Math.cos(decR) * Math.cos(lhaR);
        const altS = Math.asin(THREE.MathUtils.clamp(sinAlt, -1, 1)) * RAD2DEG;

        if (altS < 1.5) {
          starLine.visible = false;
          starDotArr[sIdx * 3] = 0;
          starDotArr[sIdx * 3 + 1] = -999;
          starDotArr[sIdx * 3 + 2] = 0;
          continue;
        }

        const sinAz = -Math.sin(lhaR) * Math.cos(decR);
        const cosAz =
          Math.cos(latR) * Math.sin(decR) - Math.sin(latR) * Math.cos(decR) * Math.cos(lhaR);
        const azS = ((Math.atan2(sinAz, cosAz) * RAD2DEG) % 360 + 360) % 360;

        const domePt = azAltToDomeLocal(azS, altS);
        starDotArr[sIdx * 3] = domePt.x;
        starDotArr[sIdx * 3 + 1] = domePt.y;
        starDotArr[sIdx * 3 + 2] = domePt.z;

        const raAngle = getCCWAngle(star.raDeg);
        const cosD = Math.cos(decR);
        const starWorld = new THREE.Vector3(
          rCelSphere * cosD * Math.cos(raAngle),
          rCelSphere * Math.sin(decR),
          -rCelSphere * cosD * Math.sin(raAngle)
        );

        const starArr = buildTopocentricArrivalUnitWorld(obsInfo.eNorth, obsInfo.eEast, azS, altS);
        const starCurve = tracer.traceSourceToObserverGeodesic({
          sourceWorld: starWorld,
          targetWorld: obsInfo.worldPos,
          arrivalFromSourceWorld: starArr,
          diskCenterWorld,
          diskRotYRad: diskRotY,
          getLocalSurfaceY: localSurf,
          observerLatDeg: clampedLat,
          samples: 30,
        });
        writeCurveIntoLineBuffer(
          starCurve,
          starLine,
          RAY_VERTICES,
          new THREE.Color(0xc4b5fd),
          new THREE.Color(0x38bdf8)
        );
      }
      starDotAttr.needsUpdate = true;
    } else {
      rig.domeStarDots.visible = false;
      for (const ln of rig.starKaleidoscopeLines) ln.visible = false;
    }
  }, [
    positions,
    currentDate,
    lat,
    lon,
    torusVis,
    showZodiacDial,
    showMainAxes,
    showDialBadges,
    showDayFountain,
    showObserverDome,
    showDiurnalHourlyFan,
    showStarKaleidoscope,
    showNightEscapeArcs,
    showStraightChordContrast,
    showEclipseCones,
    de440Tick,
  ]);

  const anyTorusActive = Object.values(torusVis).some(Boolean);
  const anyCosmogramActive = showZodiacDial || showMainAxes || showDialBadges;
  const anyOpticsActive =
    showDayFountain ||
    showObserverDome ||
    showDiurnalHourlyFan ||
    showNightEscapeArcs ||
    showStarKaleidoscope ||
    showStraightChordContrast ||
    showEclipseCones;

  const toggleGroup = (g: Exclude<RaySimFlyoutGroup, null>) => {
    setOpenFlyout((prev) => (prev === g ? null : g));
  };

  return (
    <div
      data-testid="solar-ray-simulator-view"
      className="relative w-full h-full flex-1 bg-[#05070a] overflow-hidden select-none"
    >
      {/* Pełnoekranowa scena WebGL dopasowana 1:1 do Dysk 3D i Torusy 3D */}
      <div
        ref={mountRef}
        data-testid="solar-ray-simulator-canvas"
        className="w-full h-full touch-none cursor-grab active:cursor-grabbing bg-[#05070a]"
      />

      {/* PIONOWY PASEK IKON PO PRAWEJ STRONIE */}
      <div
        ref={dockRef}
        data-testid="ray-sim-side-icon-bar"
        className="flex absolute right-2.5 top-1/2 -translate-y-1/2 z-30 flex-col items-center gap-1.5 bg-slate-950/90 border border-slate-800 p-1.5 rounded-2xl shadow-2xl pointer-events-auto"
      >
        {/* 1. KAMERA (1, 2, 3, 4) */}
        <div className="relative flex items-center justify-center">
          <button
            type="button"
            data-testid="ray-sim-group-camera"
            aria-label="Kamera 3D"
            aria-expanded={openFlyout === 'camera'}
            onClick={() => toggleGroup('camera')}
            className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
              openFlyout === 'camera'
                ? SKY_OPEN_GROUP_CLASS
                : cameraPreset !== '1'
                  ? SKY_ACTIVE_BTN_CLASS
                  : INACTIVE_BTN_CLASS
            }`}
            title={`Kamera 3D — aktywna Kamera ${cameraPreset} (Klik: wybierz 1, 2, 3, 4)`}
          >
            <Video className="w-3.5 h-3.5" />
            <span className="pointer-events-none absolute bottom-0 right-0.5 text-[8px] leading-none font-mono font-bold text-sky-300">
              {cameraPreset}
            </span>
          </button>

          {openFlyout === 'camera' && (
            <div
              data-testid="ray-sim-flyout-camera"
              className="absolute right-full mr-1.5 top-1/2 -translate-y-1/2 z-40 flex flex-wrap justify-end w-max max-w-[calc(100cqw-3.5rem)] items-center gap-1 bg-slate-950/95 border border-sky-500/40 px-1.5 py-1 rounded-xl shadow-2xl"
            >
              {(
                [
                  {
                    id: '1' as const,
                    label: 'Kamera 1',
                    title: 'Kamera 1: Swobodny widok 3D na dysk, płaską Tarczę Zodiaku, wrzeciona i torusy (Dwuklik: autostart)',
                  },
                  {
                    id: '2' as const,
                    label: 'Kamera 2',
                    title: 'Kamera 2: Prostopadły widok 1:1 z góry na płaską Tarczę Zodiaku i osie ASC / MC / VX (Dwuklik: autostart)',
                  },
                  {
                    id: '3' as const,
                    label: 'Kamera 3',
                    title: 'Kamera 3: Pełna Sfera Horyzontu Obserwatora z Nadirem, Równikiem Niebieskim i Ekliptyką (Dwuklik: autostart)',
                  },
                  {
                    id: '4' as const,
                    label: 'Kamera 4',
                    title: 'Kamera 4: Widok równikowy z boku na przekrój wrzecion i korytarz Słońca (Dwuklik: autostart)',
                  },
                ] as const
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  data-testid={`ray-sim-camera-${cam.id}`}
                  aria-label={cam.label}
                  aria-pressed={cameraPreset === cam.id}
                  onClick={() => handleCameraPressWithAutostart(cam.id, cam.label)}
                  title={cam.title}
                  className={`relative w-7 h-7 rounded-lg text-[11px] font-mono font-bold flex items-center justify-center cursor-pointer border transition-colors ${
                    cameraPreset === cam.id ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                  }`}
                >
                  <AutostartCornerPin active={autostartPrefs.raySimCamera === cam.id} />
                  {cam.id}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="w-5 h-px bg-slate-800 my-0.5" />

        {/* 2. WRZECIONA NA DYSKU I TORUSY */}
        <div className="relative flex items-center justify-center">
          <button
            type="button"
            data-testid="ray-sim-group-toruses"
            aria-label="Wrzeciona i torusy na dysku"
            aria-expanded={openFlyout === 'toruses'}
            onClick={() => toggleGroup('toruses')}
            className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
              openFlyout === 'toruses'
                ? SKY_OPEN_GROUP_CLASS
                : anyTorusActive
                  ? SKY_ACTIVE_BTN_CLASS
                  : INACTIVE_BTN_CLASS
            }`}
            title="Wrzeciona na dysku (zielone rantu, koła podbiegunowego Pd., równikowe Vertex) oraz torusy (turkusowy, czerwony, niebieski, żółty) — Klik: rozwiń warstwy"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="w-3.5 h-3.5">
              <ellipse cx="12" cy="12" rx="9.5" ry="6.5" />
              <path d="M7.8 11.2 C9.6 13.6, 14.4 13.6, 16.2 11.2" />
              <ellipse cx="12" cy="12" rx="4.2" ry="6.5" opacity="0.55" />
            </svg>
          </button>

          {openFlyout === 'toruses' && (
            <div
              data-testid="ray-sim-flyout-toruses"
              className="absolute right-full mr-1.5 top-1/2 -translate-y-1/2 z-40 flex flex-wrap justify-end w-max max-w-[calc(100cqw-3.5rem)] items-center gap-1 bg-slate-950/95 border border-sky-500/40 px-1.5 py-1 rounded-xl shadow-2xl"
            >
              {(
                [
                  {
                    key: 'greenRimSpindle' as const,
                    label: 'Zielone wrzeciono rantu dysku',
                    title: 'Zielone wrzeciono na rancie dysku (8,50) (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    icon: (
                      <svg viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                        <path d="M12 2.5 C5.2 8.2, 5.2 15.8, 12 21.5 C18.8 15.8, 18.8 8.2, 12 2.5 Z" />
                        <ellipse cx="12" cy="12" rx="6.6" ry="2.1" opacity="0.85" />
                      </svg>
                    ),
                  },
                  {
                    key: 'southPolarSpindle' as const,
                    label: 'Fioletowe wrzeciono rantu dysku (φ²)',
                    title: 'Wyższe fioletowe wrzeciono ostatniego torusa φ² na rancie dysku (8,50 → ±17,49) (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    icon: (
                      <svg viewBox="0 0 24 24" fill="none" stroke="#c4b5fd" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                        <path d="M12 2 C6.4 7.8, 6.4 16.2, 12 22 C17.6 16.2, 17.6 7.8, 12 2 Z" />
                        <line x1="12" y1="2" x2="12" y2="22" opacity="0.6" />
                        <ellipse cx="12" cy="12" rx="5.5" ry="1.8" opacity="0.85" />
                      </svg>
                    ),
                  },
                  {
                    key: 'vertexSpindle' as const,
                    label: 'Wrzeciono torusa Vertex (równik)',
                    title: 'Wrzeciono torusa Vertex wokół równika (4,25) (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    icon: <span className="text-[9px] font-bold leading-none text-rose-300">VX</span>,
                  },
                  {
                    key: 'hornTorus' as const,
                    label: 'Turkusowy torus rogowy dysku',
                    title: 'Turkusowy torus rogowy dysku (4,25 × 4,25) (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    icon: (
                      <svg viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" strokeWidth="1.9" className="w-3.5 h-3.5">
                        <circle cx="8.2" cy="12" r="5.2" />
                        <circle cx="15.8" cy="12" r="5.2" />
                      </svg>
                    ),
                  },
                  {
                    key: 'upperRedTorus' as const,
                    label: 'Czerwony torus górny',
                    title: 'Czerwony torus górny (+Y) (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    icon: (
                      <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.9" className="w-3.5 h-3.5">
                        <ellipse cx="12" cy="8" rx="8.2" ry="3.4" stroke="#fb7185" />
                        <line x1="3.5" y1="15.5" x2="20.5" y2="15.5" stroke="#64748b" strokeDasharray="2 2" />
                      </svg>
                    ),
                  },
                  {
                    key: 'lowerBlueTorus' as const,
                    label: 'Niebieski torus dolny',
                    title: 'Niebieski torus dolny (−Y) (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    icon: (
                      <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.9" className="w-3.5 h-3.5">
                        <line x1="3.5" y1="8.5" x2="20.5" y2="8.5" stroke="#64748b" strokeDasharray="2 2" />
                        <ellipse cx="12" cy="16" rx="8.2" ry="3.4" stroke="#60a5fa" />
                      </svg>
                    ),
                  },
                  {
                    key: 'yellowHeartTorus' as const,
                    label: 'Żółty torus zwrotników Serce Ziemi',
                    title: 'Żółty torus zwrotników Serce Ziemi (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    icon: (
                      <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.9" className="w-3.5 h-3.5">
                        <ellipse cx="12" cy="12" rx="7.2" ry="3.1" stroke="#facc15" />
                        <circle cx="12" cy="12" r="1.8" fill="#fb7185" />
                      </svg>
                    ),
                  },
                ] as const
              ).map((item) => {
                const isHighlighted = torusVis[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    data-testid={`ray-sim-torus-${item.key}`}
                    aria-label={item.label}
                    aria-pressed={isHighlighted}
                    onClick={() => toggleTorusWithAutostart(item.key, item.label)}
                    title={item.title}
                    className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
                      isHighlighted ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                    }`}
                  >
                    <AutostartCornerPin active={autostartPrefs.raySimLayers[item.key]} />
                    {item.icon}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 3. PŁASKA TARCZA ZODIAKU WOKÓŁ DYSKU I OSIE (ASC / MC / VX) */}
        <div className="relative flex items-center justify-center">
          <button
            type="button"
            data-testid="ray-sim-group-cosmogram"
            aria-label="Tarcza Zodiaku i osie"
            aria-expanded={openFlyout === 'cosmogram'}
            onClick={() => toggleGroup('cosmogram')}
            className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
              openFlyout === 'cosmogram'
                ? SKY_OPEN_GROUP_CLASS
                : anyCosmogramActive
                  ? SKY_ACTIVE_BTN_CLASS
                  : INACTIVE_BTN_CLASS
            }`}
            title="Płaska Tarcza Zodiaku wokół dysku, osie ASC/MC/VX i stopnie (Klik: rozwiń warstwy)"
          >
            <Compass className="w-3.5 h-3.5" />
          </button>

          {openFlyout === 'cosmogram' && (
            <div
              data-testid="ray-sim-flyout-cosmogram"
              className="absolute right-full mr-1.5 top-1/2 -translate-y-1/2 z-40 flex flex-wrap justify-end w-max max-w-[calc(100cqw-3.5rem)] items-center gap-1 bg-slate-950/95 border border-sky-500/40 px-1.5 py-1 rounded-xl shadow-2xl"
            >
              <button
                type="button"
                data-testid="ray-sim-cosmo-dial"
                aria-label="Płaska Tarcza Zodiaku wokół dysku"
                aria-pressed={showZodiacDial}
                onClick={() =>
                  toggleBoolLayerWithAutostart(
                    'showZodiacDial',
                    'Płaska Tarcza Zodiaku',
                    setShowZodiacDial
                  )
                }
                title="Płaska Tarcza Zodiaku wokół dysku (Klik: WŁ/WYŁ · Dwuklik: autostart)"
                className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
                  showZodiacDial ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                }`}
              >
                <AutostartCornerPin active={autostartPrefs.raySimLayers.showZodiacDial} />
                <Compass className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                data-testid="ray-sim-cosmo-axes"
                aria-label="Osie główne ASC, MC, VX"
                aria-pressed={showMainAxes}
                onClick={() =>
                  toggleBoolLayerWithAutostart(
                    'showMainAxes',
                    'Osie główne ASC, MC, VX',
                    setShowMainAxes
                  )
                }
                title="Osie główne ASC–DSC, MC–IC oraz VX–AVX (Klik: WŁ/WYŁ · Dwuklik: autostart)"
                className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
                  showMainAxes ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                }`}
              >
                <AutostartCornerPin active={autostartPrefs.raySimLayers.showMainAxes} />
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                  <line x1="12" y1="2.5" x2="12" y2="21.5" />
                  <polyline points="9.8 5 12 2.5 14.2 5" />
                  <line x1="2.5" y1="12" x2="21.5" y2="12" />
                  <polyline points="5 9.8 2.5 12 5 14.2" />
                  <line x1="5.2" y1="18.8" x2="18.8" y2="5.2" strokeDasharray="2 1.8" opacity="0.85" />
                  <circle cx="12" cy="12" r="1.7" fill="currentColor" />
                </svg>
              </button>
              <button
                type="button"
                data-testid="ray-sim-cosmo-badges"
                aria-label="Stopnie i plakietki osi na tarczy"
                aria-pressed={showDialBadges}
                onClick={() =>
                  toggleBoolLayerWithAutostart(
                    'showDialBadges',
                    'Stopnie i plakietki na tarczy',
                    setShowDialBadges
                  )
                }
                title="Stopnie i plakietki osi na kole Zodiaku (Klik: WŁ/WYŁ · Dwuklik: autostart)"
                className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
                  showDialBadges ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                }`}
              >
                <AutostartCornerPin active={autostartPrefs.raySimLayers.showDialBadges} />
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="5.5" opacity="0.65" />
                  <line x1="12" y1="3" x2="12" y2="6.5" />
                  <line x1="12" y1="17.5" x2="12" y2="21" />
                  <line x1="3" y1="12" x2="6.5" y2="12" />
                  <line x1="17.5" y1="12" x2="21" y2="12" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* 4. OPTYKA PROMIENI SŁONECZNYCH I PEŁNA SFERA HORYZONTU OBSERWATORA */}
        <div className="relative flex items-center justify-center">
          <button
            type="button"
            data-testid="ray-sim-group-optics"
            aria-label="Promienie słoneczne i pełna sfera horyzontu obserwatora"
            aria-expanded={openFlyout === 'optics'}
            onClick={() => toggleGroup('optics')}
            className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
              openFlyout === 'optics'
                ? SKY_OPEN_GROUP_CLASS
                : anyOpticsActive
                  ? SKY_ACTIVE_BTN_CLASS
                  : INACTIVE_BTN_CLASS
            }`}
            title="Optyka promieni słonecznych i pełna sfera lokalnego horyzontu obserwatora (Klik: rozwiń warstwy)"
          >
            <Sun className="w-3.5 h-3.5" />
          </button>

          {openFlyout === 'optics' && (
            <div
              data-testid="ray-sim-flyout-optics"
              className="absolute right-full mr-1.5 top-1/2 -translate-y-1/2 z-40 flex flex-wrap justify-end w-max max-w-[calc(100cqw-3.5rem)] items-center gap-1 bg-slate-950/95 border border-sky-500/40 px-1.5 py-1 rounded-xl shadow-2xl"
            >
              {(
                [
                  {
                    id: 'fountain',
                    layerKey: 'showDayFountain' as const,
                    label: 'Fontanna promieni dziennych',
                    title: 'Fontanna promieni dziennych 360° (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    val: showDayFountain,
                    setter: setShowDayFountain,
                    icon: (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                        <circle cx="6" cy="6" r="2.5" />
                        <path d="M8 7.5 C12 12, 15 15.5, 21 15.5" />
                        <path d="M7 8.5 C9.5 13, 12 16.5, 16.5 18" />
                      </svg>
                    ),
                  },
                  {
                    id: 'dome',
                    layerKey: 'showObserverDome' as const,
                    label: 'Pełna sfera lokalnego horyzontu',
                    title: 'Pełna zamknięta sfera lokalnego horyzontu (Zenit, Nadir, Równik Niebieski, Ekliptyka) (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    val: showObserverDome,
                    setter: setShowObserverDome,
                    icon: (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                        <circle cx="12" cy="12" r="8.5" />
                        <ellipse cx="12" cy="12" rx="8.5" ry="2.6" />
                        <line x1="12" y1="3.5" x2="12" y2="20.5" opacity="0.65" />
                      </svg>
                    ),
                  },
                  {
                    id: 'fan',
                    layerKey: 'showDiurnalHourlyFan' as const,
                    label: 'Dobowy wachlarz promieni Słońca',
                    title: 'Dobowy wachlarz godzinnych promieni Słońca (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    val: showDiurnalHourlyFan,
                    setter: setShowDiurnalHourlyFan,
                    icon: <Sun className="w-3.5 h-3.5" />,
                  },
                  {
                    id: 'escape',
                    layerKey: 'showNightEscapeArcs' as const,
                    label: 'Nocne łuki ucieczki Bouguera',
                    title: 'Nocne łuki ucieczki Bouguera znad terminatora (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    val: showNightEscapeArcs,
                    setter: setShowNightEscapeArcs,
                    icon: (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                        <line x1="3" y1="18" x2="21" y2="18" strokeDasharray="2 2" />
                        <path d="M4 9 C9 15.5, 14 15.5, 20 6" />
                      </svg>
                    ),
                  },
                  {
                    id: 'stars',
                    layerKey: 'showStarKaleidoscope' as const,
                    label: 'Kalejdoskop 18 gwiazd stałych',
                    title: 'Kalejdoskop 18 gwiazd stałych w sferze obserwatora (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    val: showStarKaleidoscope,
                    setter: setShowStarKaleidoscope,
                    icon: <Sparkles className="w-3.5 h-3.5" />,
                  },
                  {
                    id: 'chord',
                    layerKey: 'showStraightChordContrast' as const,
                    label: 'Prosta cięciwa porównawcza',
                    title: 'Prosta cięciwa porównawcza Słońce–Obserwator (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    val: showStraightChordContrast,
                    setter: setShowStraightChordContrast,
                    icon: (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                        <circle cx="5.5" cy="6.5" r="2" />
                        <circle cx="18.5" cy="17.5" r="2" />
                        <line x1="7.2" y1="8" x2="16.8" y2="16" strokeDasharray="2.2 2.2" />
                      </svg>
                    ),
                  },
                  {
                    id: 'eclipse',
                    layerKey: 'showEclipseCones' as const,
                    label: 'Stożki cienia i ślady zaćmień',
                    title: 'Stożki cienia 3D i ślady zaćmień Słońca oraz Księżyca naciągnięte na dysk (Klik: WŁ/WYŁ · Dwuklik: autostart)',
                    val: showEclipseCones,
                    setter: setShowEclipseCones,
                    icon: (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                        <circle cx="8.5" cy="9" r="4" />
                        <path d="M11 6.2 A4 4 0 1 1 11 11.8 A3.2 3.2 0 1 0 11 6.2 Z" fill="currentColor" opacity="0.5" />
                        <path d="M9.5 13 L15 20.5 L19.5 20.5 L11.5 11.5" opacity="0.85" />
                      </svg>
                    ),
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`ray-sim-optics-${opt.id}`}
                  aria-label={opt.label}
                  aria-pressed={opt.val}
                  onClick={() => toggleBoolLayerWithAutostart(opt.layerKey, opt.label, opt.setter)}
                  title={opt.title}
                  className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
                    opt.val ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                  }`}
                >
                  <AutostartCornerPin active={autostartPrefs.raySimLayers[opt.layerKey]} />
                  {opt.icon}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
