import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ActiveAspect, CelestialPosition, HouseCusp, HouseSystem } from '../../typy/astrologia';
import { ZODIAC_SIGNS } from '../../narzedzia/rachubaKosmogramu';
import { OBLIQUITY_DEG, OBLIQUITY_RAD } from '../../narzedzia/slownikModelu';
import { createEarthTextures } from '../../scena3d/teksturyGlobuZiemi';
import { disposeObjectTree, getBadgeTexture } from '../../scena3d/dysk3d/pomocnikiTrzyD';
import { Compass, Crosshair, Disc, Globe, Layers, RotateCcw } from 'lucide-react';
import { MobileBottomLeftDock } from '../../komponenty/MobilnyDolnyLewyDok';

interface CelestialGlobeHouses3DProps {
  positions: CelestialPosition[];
  cusps: HouseCusp[];
  aspects?: ActiveAspect[];
  lat: number;
  lon: number;
  cityName: string;
  currentDate: Date;
  selectedPlanetId: string | null;
  onSelectPlanet: (id: string | null) => void;
  onLocationChange?: (lat: number, lon: number, name: string) => void;
  houseSystem?: HouseSystem;
  onHouseSystemChange?: (hs: HouseSystem) => void;
}

const R_EARTH = 4.15;
const R_WEDGE_INNER = 4.95;
const R_SPHERE = 9.6;
const R_TANGENT_TABLE = 1.85;
const CIRCLE_SEGMENTS = 96;
const WEDGE_STEPS = 16;
const SPINDLE_RIBBON_A_STEPS = 4;
const SPINDLE_RIBBON_V_STEPS = 36;

// Parametry 12 esowatych krzywych czasowych Ptolemeusza/Placidusa: [przesunięcie równikowe od RAMC w rad, mnożnik AD]
const PLACIDUS_CURVE_SPECS: readonly [number, number][] = [
  [Math.PI * 0.5, 1.0], // Dom I (ASC — horyzont wschodni)
  [(2 * Math.PI) / 3, 2 / 3], // Dom II (1/3 łuku nocnego pod ASC)
  [(5 * Math.PI) / 6, 1 / 3], // Dom III (2/3 łuku nocnego pod ASC)
  [Math.PI, 0.0], // Dom IV (IC — południk dolny)
  [(7 * Math.PI) / 6, -1 / 3], // Dom V (1/3 łuku nocnego za IC)
  [(4 * Math.PI) / 3, -2 / 3], // Dom VI (2/3 łuku nocnego za IC)
  [(3 * Math.PI) / 2, -1.0], // Dom VII (DSC — horyzont zachodni)
  [(5 * Math.PI) / 3, -2 / 3], // Dom VIII (2/3 łuku dziennego na zachód od MC)
  [(11 * Math.PI) / 6, -1 / 3], // Dom IX (1/3 łuku dziennego na zachód od MC)
  [0.0, 0.0], // Dom X (MC — południk górny)
  [Math.PI / 6, 1 / 3], // Dom XI (1/3 łuku dziennego na wschód od MC)
  [Math.PI / 3, 2 / 3], // Dom XII (2/3 łuku dziennego na wschód od MC)
];

const PLANET_IDS_TO_RENDER = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
  'Chiron',
  'Ceres',
  'Node',
  'SouthNode',
  'Lilith',
  'Selena',
  'Priapus',
  'Fortuna',
  'Spirit',
];

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

const HOUSE_WEDGE_COLORS = [
  0x0ea5e9, // Dom 1 (ASC - pod horyzontem)
  0x14b8a6, // Dom 2
  0x0284c7, // Dom 3
  0xd97706, // Dom 4 (IC - północne dołowanie)
  0x0d9488, // Dom 5
  0x0369a1, // Dom 6
  0x38bdf8, // Dom 7 (DSC - nad horyzontem)
  0x10b981, // Dom 8
  0x6366f1, // Dom 9
  0xfacc15, // Dom 10 (MC - południowe górowanie)
  0x34d399, // Dom 11
  0x8b5cf6, // Dom 12
];

function eclipticToEquatorialVec(
  lonDeg: number,
  latDeg: number,
  r: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const lam = (lonDeg * Math.PI) / 180;
  const bet = (latDeg * Math.PI) / 180;
  const cosB = Math.cos(bet);
  const sinB = Math.sin(bet);
  const xEcl = cosB * Math.cos(lam);
  const yEcl = cosB * Math.sin(lam);
  const zEcl = sinB;

  const cosE = Math.cos(OBLIQUITY_RAD);
  const sinE = Math.sin(OBLIQUITY_RAD);
  const xEq = xEcl;
  const yEq = yEcl * cosE - zEcl * sinE;
  const zEq = yEcl * sinE + zEcl * cosE;

  return out.set(r * xEq, r * zEq, -r * yEq);
}

function computeGmstRad(dateObj: Date): number {
  const d = (dateObj.getTime() - 946728000000) / 86400000;
  const gmstDeg = (((280.46061837 + 360.98564736629 * d) % 360) + 360) % 360;
  return (gmstDeg * Math.PI) / 180;
}

// Bufory pomocnicze alokowane raz poza pętlą renderowania (zero alokacji w klatce)
const _vZenith = new THREE.Vector3();
const _vEast = new THREE.Vector3();
const _vNorth = new THREE.Vector3();
const _vNegEast = new THREE.Vector3();
const _vCusp = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _vU = new THREE.Vector3();
const _vPt = new THREE.Vector3();
const _vTmpA = new THREE.Vector3();
const _vTmpB = new THREE.Vector3();
const _vEclNorthPole = new THREE.Vector3();
const _vHingePole = new THREE.Vector3();
const _vNextU = new THREE.Vector3();
const _mBasis = new THREE.Matrix4();
const _qTargetWorld = new THREE.Quaternion();
const _qIdentity = new THREE.Quaternion();
const _qHorizonBasis = new THREE.Quaternion();
const _vSunDir = new THREE.Vector3();
const _vCamGoal = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();
const _invWorldMat = new THREE.Matrix4();

export const CelestialGlobeHouses3D: React.FC<CelestialGlobeHouses3DProps> = ({
  positions,
  cusps,
  aspects = [],
  lat,
  lon,
  currentDate,
  selectedPlanetId,
  onSelectPlanet,
  onLocationChange,
  houseSystem = 'placidus',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [frameMode, setFrameMode] = useState<'equatorial' | 'horizon'>('equatorial');
  const [showHorizon, setShowHorizon] = useState<boolean>(true);
  const [showHouses, setShowHouses] = useState<boolean>(true);
  const [showSphericalArcs, setShowSphericalArcs] = useState<boolean>(true);
  const [showSpindleSurface, setShowSpindleSurface] = useState<boolean>(true);
  const [showEcliptic, setShowEcliptic] = useState<boolean>(true);
  const [showEarthRings, setShowEarthRings] = useState<boolean>(true);
  const [showPlanets, setShowPlanets] = useState<boolean>(true);
  const [showAspects, setShowAspects] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);

  const latestPropsRef = useRef({
    positions,
    cusps,
    aspects,
    lat,
    lon,
    currentDate,
    selectedPlanetId,
    onSelectPlanet,
    onLocationChange,
    houseSystem,
    frameMode,
    showHorizon,
    showHouses,
    showSphericalArcs,
    showSpindleSurface,
    showEcliptic,
    showEarthRings,
    showPlanets,
    showAspects,
    showLabels,
  });
  latestPropsRef.current = {
    positions,
    cusps,
    aspects,
    lat,
    lon,
    currentDate,
    selectedPlanetId,
    onSelectPlanet,
    onLocationChange,
    houseSystem,
    frameMode,
    showHorizon,
    showHouses,
    showSphericalArcs,
    showSpindleSurface,
    showEcliptic,
    showEarthRings,
    showPlanets,
    showAspects,
    showLabels,
  };

  const focusCameraTriggerRef = useRef<'observer' | 'horizon2d' | null>(null);
  const syncSceneFnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });

    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuStr = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuStr);

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(320, container.clientHeight);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(initW, initH);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04070f);
    scene.fog = new THREE.FogExp2(0x04070f, 0.0065);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(43, initW / initH, 0.1, 300);

    // Ustaw kamerę na start przodem do południka obserwatora (np. Europy/Polski)
    const initGmst = computeGmstRad(latestPropsRef.current.currentDate);
    const initLst = (latestPropsRef.current.lon * Math.PI) / 180 + initGmst;
    const initCamAngle = initLst - 0.28;
    camera.position.set(
      21.5 * Math.cos(initCamAngle),
      8.2,
      -21.5 * Math.sin(initCamAngle)
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 6.2;
    controls.maxDistance = 52;
    controls.target.set(0, 0, 0);

    let cameraGlideActive = false;
    controls.addEventListener('start', () => {
      cameraGlideActive = false;
    });

    // Oświetlenie: jasna czytelność kontynentów na całej kuli + kierunkowe światło Słońca
    const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.65);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x334155, 1.35);
    scene.add(hemiLight);

    const sunDirLight = new THREE.DirectionalLight(0xfffbeb, 1.9);
    sunDirLight.position.set(20, 8, 10);
    scene.add(sunDirLight);

    // Tło gwiazd
    const starsCount = 900;
    const starPositions = new Float32Array(starsCount * 3);
    for (let i = 0; i < starsCount; i++) {
      const r = 68 + (i % 35) * 1.4;
      const u = ((i * 0.6180339887) % 1) * 2 - 1;
      const theta = i * 2.39996323;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      starPositions[i * 3] = r * s * Math.cos(theta);
      starPositions[i * 3 + 1] = r * u;
      starPositions[i * 3 + 2] = r * s * Math.sin(theta);
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starsMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.24,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    scene.add(new THREE.Points(starsGeo, starsMat));

    // Główny kontener świata
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // =========================================================================
    // 1. KULA ZIEMI + OŚ BIEGUNÓW + 5 KRĘGÓW SZEROKOŚCI GEOGRAFICZNEJ
    // =========================================================================
    const earthSpinGroup = new THREE.Group();
    worldGroup.add(earthSpinGroup);

    const earthTextures = createEarthTextures();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    earthTextures.dayMap.anisotropy = maxAniso;

    const earthGeo = new THREE.SphereGeometry(R_EARTH, 64, 48);
    const earthMat = new THREE.MeshStandardMaterial({
      map: earthTextures.dayMap,
      roughness: 0.62,
      metalness: 0.06,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthSpinGroup.add(earthMesh);

    const atmoGeo = new THREE.SphereGeometry(R_EARTH * 1.02, 48, 32);
    const atmoMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.1,
      roughness: 0.35,
      metalness: 0.0,
      depthWrite: false,
    });
    earthSpinGroup.add(new THREE.Mesh(atmoGeo, atmoMat));

    // Oś obrotu Ziemi (Biegun N i Biegun S)
    const earthAxisGroup = new THREE.Group();
    worldGroup.add(earthAxisGroup);

    const axisRodGeo = new THREE.CylinderGeometry(0.03, 0.03, R_SPHERE * 2.12, 12);
    const axisRodMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.3,
      metalness: 0.6,
      transparent: true,
      opacity: 0.6,
    });
    earthAxisGroup.add(new THREE.Mesh(axisRodGeo, axisRodMat));

    const poleCapGeo = new THREE.ConeGeometry(0.13, 0.32, 16);
    const northCap = new THREE.Mesh(
      poleCapGeo,
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.25 })
    );
    northCap.position.set(0, R_EARTH + 0.38, 0);
    const southCap = new THREE.Mesh(
      poleCapGeo,
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.35, metalness: 0.25 })
    );
    southCap.rotation.z = Math.PI;
    southCap.position.set(0, -R_EARTH - 0.38, 0);
    earthAxisGroup.add(northCap, southCap);

    const sceneLabelSprites: THREE.Sprite[] = [];
    const registerLabel = (sprite: THREE.Sprite) => {
      sceneLabelSprites.push(sprite);
      return sprite;
    };

    const nPoleSprite = registerLabel(
      new THREE.Sprite(
        new THREE.SpriteMaterial({ map: getBadgeTexture('N 90°', '#fca5a5'), depthWrite: false })
      )
    );
    nPoleSprite.scale.set(1.2, 0.38, 1);
    nPoleSprite.position.set(0, R_SPHERE + 0.62, 0);
    const sPoleSprite = registerLabel(
      new THREE.Sprite(
        new THREE.SpriteMaterial({ map: getBadgeTexture('S 90°', '#93c5fd'), depthWrite: false })
      )
    );
    sPoleSprite.scale.set(1.2, 0.38, 1);
    sPoleSprite.position.set(0, -R_SPHERE - 0.62, 0);
    earthAxisGroup.add(nPoleSprite, sPoleSprite);

    const buildParallelLoop = (latDeg: number, radius: number, colorHex: number, opacity: number) => {
      const latR = (latDeg * Math.PI) / 180;
      const y = radius * Math.sin(latR);
      const rRing = radius * Math.cos(latR);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        pts.push(new THREE.Vector3(rRing * Math.cos(a), y, rRing * Math.sin(a)));
      }
      const loop = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity })
      );
      loop.frustumCulled = false;
      return loop;
    };

    const earthRingsGroup = new THREE.Group();
    earthSpinGroup.add(earthRingsGroup);
    earthRingsGroup.add(
      buildParallelLoop(0, R_EARTH * 1.005, 0x10b981, 0.95), // Równik 0°
      buildParallelLoop(OBLIQUITY_DEG, R_EARTH * 1.005, 0xf59e0b, 0.85), // Zwrotnik Raka +23,44°
      buildParallelLoop(-OBLIQUITY_DEG, R_EARTH * 1.005, 0xf59e0b, 0.85), // Zwrotnik Koziorożca -23,44°
      buildParallelLoop(90 - OBLIQUITY_DEG, R_EARTH * 1.007, 0x22d3ee, 1.0), // Koło Podbiegunowe N +66,56°
      buildParallelLoop(-(90 - OBLIQUITY_DEG), R_EARTH * 1.007, 0x22d3ee, 0.95) // Koło Podbiegunowe S -66,56°
    );

    const arcticBadge = registerLabel(
      new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getBadgeTexture('66,56°N', '#67e8f9'),
          depthWrite: false,
        })
      )
    );
    arcticBadge.scale.set(1.3, 0.36, 1);
    arcticBadge.position.set(
      0,
      R_EARTH * Math.sin(((90 - OBLIQUITY_DEG) * Math.PI) / 180) + 0.35,
      R_EARTH * Math.cos(((90 - OBLIQUITY_DEG) * Math.PI) / 180)
    );
    earthAxisGroup.add(arcticBadge);

    // Równik Niebieski na dużej sferze (przedłużenie płaszczyzny równika Ziemi)
    const celestialEquatorLoop = buildParallelLoop(0, R_SPHERE, 0x10b981, 0.45);
    worldGroup.add(celestialEquatorLoop);
    const eqLabelSprite = registerLabel(
      new THREE.Sprite(
        new THREE.SpriteMaterial({ map: getBadgeTexture('RÓWNIK 0°', '#34d399'), depthWrite: false })
      )
    );
    eqLabelSprite.scale.set(1.5, 0.4, 1);
    eqLabelSprite.position.set(0, 0.32, -R_SPHERE);
    celestialEquatorLoop.add(eqLabelSprite);

    // =========================================================================
    // 2. STOLIK STYCZNEGO HORYZONTU NA POWIERZCHNI GLOBU + DUŻA PŁASZCZYZNA HORYZONTU (ASC-DSC)
    // =========================================================================
    // 2A. Mały stolik horyzontu przyklejony bezpośrednio pod stopami obserwatora na powierzchni Ziemi
    const tangentHorizonGroup = new THREE.Group();
    worldGroup.add(tangentHorizonGroup);

    const tangentDiscGeo = new THREE.CircleGeometry(R_TANGENT_TABLE, 64);
    tangentDiscGeo.rotateX(-Math.PI / 2);
    const tangentDiscMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    tangentHorizonGroup.add(new THREE.Mesh(tangentDiscGeo, tangentDiscMat));
    tangentHorizonGroup.add(buildParallelLoop(0, R_TANGENT_TABLE, 0x7dd3fc, 0.95));

    // Znacznik miasta + pionowa linia Zenitu stojąca prostopadle na stoliku obserwatora
    const obsBaseMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 0.1, 20),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.25, metalness: 0.5 })
    );
    obsBaseMesh.position.set(0, 0.05, 0);
    const obsPinHead = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 20, 16),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.85,
        roughness: 0.2,
      })
    );
    obsPinHead.position.set(0, 0.24, 0);
    const zenithSpire = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.24, 0),
        new THREE.Vector3(0, R_SPHERE - R_EARTH, 0),
      ]),
      new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 })
    );
    zenithSpire.frustumCulled = false;
    const zenithTopDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    zenithTopDot.position.set(0, R_SPHERE - R_EARTH, 0);
    const zenithLabel = registerLabel(
      new THREE.Sprite(
        new THREE.SpriteMaterial({ map: getBadgeTexture('ZENIT', '#7dd3fc'), depthWrite: false })
      )
    );
    zenithLabel.scale.set(1.2, 0.38, 1);
    zenithLabel.position.set(0, R_SPHERE - R_EARTH + 0.5, 0);
    tangentHorizonGroup.add(obsBaseMesh, obsPinHead, zenithSpire, zenithTopDot, zenithLabel);

    // 2B. Wielka równoległa płaszczyzna Horyzontu na sferze niebieskiej (przecinająca Ekliptykę w ASC i DSC)
    const horizonFrameGroup = new THREE.Group();
    worldGroup.add(horizonFrameGroup);

    const horizonDiskGeo = new THREE.RingGeometry(R_EARTH * 1.04, R_SPHERE, 96, 1);
    horizonDiskGeo.rotateX(-Math.PI / 2);
    const horizonDiskMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    horizonFrameGroup.add(new THREE.Mesh(horizonDiskGeo, horizonDiskMat));
    horizonFrameGroup.add(buildParallelLoop(0, R_SPHERE, 0x38bdf8, 0.92));

    // 4 linie rzutowania łączące mały stolik pod stopami obserwatora z wielkim kołem Horyzontu
    const projPts: THREE.Vector3[] = [
      new THREE.Vector3(-R_TANGENT_TABLE, R_EARTH + 0.03, 0),
      new THREE.Vector3(-R_SPHERE, 0, 0),
      new THREE.Vector3(R_TANGENT_TABLE, R_EARTH + 0.03, 0),
      new THREE.Vector3(R_SPHERE, 0, 0),
      new THREE.Vector3(0, R_EARTH + 0.03, R_TANGENT_TABLE),
      new THREE.Vector3(0, 0, R_SPHERE),
      new THREE.Vector3(0, R_EARTH + 0.03, -R_TANGENT_TABLE),
      new THREE.Vector3(0, 0, -R_SPHERE),
    ];
    const projLines = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(projPts),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25 })
    );
    projLines.frustumCulled = false;
    horizonFrameGroup.add(projLines);

    const addCompassBadge = (txt: string, color: string, x: number, z: number) => {
      const sp = registerLabel(
        new THREE.Sprite(
          new THREE.SpriteMaterial({ map: getBadgeTexture(txt, color), depthWrite: false })
        )
      );
      sp.scale.set(0.82, 0.36, 1);
      sp.position.set(x, 0.28, z);
      horizonFrameGroup.add(sp);
    };
    addCompassBadge('E', '#38bdf8', -R_SPHERE * 1.04, 0);
    addCompassBadge('W', '#94a3b8', R_SPHERE * 1.04, 0);
    addCompassBadge('N', '#fca5a5', 0, R_SPHERE * 1.04);
    addCompassBadge('S', '#fde047', 0, -R_SPHERE * 1.04);

    // Lokalny Południk Obserwatora (przez Północ, Zenit, Południe i Nadir — przecina Ekliptykę w MC i IC)
    const meridianPts: THREE.Vector3[] = [];
    for (let i = 0; i <= CIRCLE_SEGMENTS; i++) {
      const a = (i / CIRCLE_SEGMENTS) * Math.PI * 2;
      meridianPts.push(new THREE.Vector3(0, R_SPHERE * Math.sin(a), R_SPHERE * Math.cos(a)));
    }
    const meridianLoop = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(meridianPts),
      new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.92 })
    );
    meridianLoop.frustumCulled = false;
    horizonFrameGroup.add(meridianLoop);

    const meridianBadge = registerLabel(
      new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getBadgeTexture('POŁUDNIK', '#fde047'),
          depthWrite: false,
        })
      )
    );
    meridianBadge.scale.set(1.4, 0.36, 1);
    meridianBadge.position.set(0, R_SPHERE * 0.72, -R_SPHERE * 0.72);
    horizonFrameGroup.add(meridianBadge);

    // Trzecie Koło Wielkie: Pierwszy Wertykał (E–Zenit–W–Nadir → VX/AVX)
    const primeVerticalPts: THREE.Vector3[] = [];
    for (let i = 0; i <= CIRCLE_SEGMENTS; i++) {
      const a = (i / CIRCLE_SEGMENTS) * Math.PI * 2;
      primeVerticalPts.push(new THREE.Vector3(R_SPHERE * Math.cos(a), R_SPHERE * Math.sin(a), 0));
    }
    const primeVerticalLoop = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(primeVerticalPts),
      new THREE.LineBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.92 })
    );
    primeVerticalLoop.frustumCulled = false;
    horizonFrameGroup.add(primeVerticalLoop);

    const primeVerticalBadge = registerLabel(
      new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getBadgeTexture('WERTYKAŁ', '#f472b6'),
          depthWrite: false,
        })
      )
    );
    primeVerticalBadge.scale.set(1.45, 0.36, 1);
    primeVerticalBadge.position.set(R_SPHERE * 0.72, R_SPHERE * 0.72, 0);
    horizonFrameGroup.add(primeVerticalBadge);

    // =========================================================================
    // 3. PAS EKLIPTYKI I 12 ZNAKÓW ZODIAKU (Nachylony o stałe 23,44° do Równika Ziemi)
    // =========================================================================
    const eclipticGroup = new THREE.Group();
    worldGroup.add(eclipticGroup);

    const bandHalfDeg = 4.0;
    const bandSegs = 144;
    const bandPositions: number[] = [];
    const bandIndices: number[] = [];
    for (let i = 0; i <= bandSegs; i++) {
      const lonDeg = (i / bandSegs) * 360;
      eclipticToEquatorialVec(lonDeg, bandHalfDeg, R_SPHERE, _vTmpA);
      bandPositions.push(_vTmpA.x, _vTmpA.y, _vTmpA.z);
      eclipticToEquatorialVec(lonDeg, -bandHalfDeg, R_SPHERE, _vTmpA);
      bandPositions.push(_vTmpA.x, _vTmpA.y, _vTmpA.z);
      if (i < bandSegs) {
        const idx = i * 2;
        bandIndices.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
      }
    }
    const bandGeo = new THREE.BufferGeometry();
    bandGeo.setAttribute('position', new THREE.Float32BufferAttribute(bandPositions, 3));
    bandGeo.setIndex(bandIndices);
    bandGeo.computeVertexNormals();
    const bandMesh = new THREE.Mesh(
      bandGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    bandMesh.frustumCulled = false;
    eclipticGroup.add(bandMesh);

    const eclCenterPts: THREE.Vector3[] = [];
    for (let i = 0; i <= bandSegs; i++) {
      eclCenterPts.push(eclipticToEquatorialVec((i / bandSegs) * 360, 0, R_SPHERE, new THREE.Vector3()));
    }
    const eclCenterLoop = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(eclCenterPts),
      new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.95 })
    );
    eclCenterLoop.frustumCulled = false;
    eclipticGroup.add(eclCenterLoop);

    for (let s = 0; s < 12; s++) {
      const sign = ZODIAC_SIGNS[s];
      const pTop = eclipticToEquatorialVec(s * 30, bandHalfDeg, R_SPHERE * 1.003, new THREE.Vector3());
      const pBot = eclipticToEquatorialVec(s * 30, -bandHalfDeg, R_SPHERE * 1.003, new THREE.Vector3());
      const tickLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([pTop, pBot]),
        new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.75 })
      );
      tickLine.frustumCulled = false;
      eclipticGroup.add(tickLine);

      const pMid = eclipticToEquatorialVec(s * 30 + 15, 0, R_SPHERE * 1.05, new THREE.Vector3());
      const badge = registerLabel(
        new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: getBadgeTexture(`${sign.symbol} ${sign.short.toUpperCase()}`, sign.color),
            depthWrite: false,
          })
        )
      );
      badge.scale.set(1.45, 0.42, 1);
      badge.position.copy(pMid);
      eclipticGroup.add(badge);
    }

    // =========================================================================
    // 4. 12 DOMÓW: BARWNE WYCINKI NA EKLIPTYCE (1:1 Z KOŁEM 2D) + SFERYCZNE ŁUKI N-S
    // =========================================================================
    const housesGroup = new THREE.Group();
    worldGroup.add(housesGroup);

    const sphericalArcsSubGroup = new THREE.Group();
    housesGroup.add(sphericalArcsSubGroup);

    // 4A. 12 półprzezroczystych wycinków (sektorów) na płaszczyźnie Ekliptyki od R_WEDGE_INNER do R_SPHERE
    const houseWedgeBuffers: THREE.BufferAttribute[] = [];
    const wedgeIndices: number[] = [];
    for (let s = 0; s < WEDGE_STEPS; s++) {
      const i0 = s * 2;
      wedgeIndices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }

    for (let h = 0; h < 12; h++) {
      const vertArr = new Float32Array((WEDGE_STEPS + 1) * 2 * 3);
      const vertAttr = new THREE.BufferAttribute(vertArr, 3);
      houseWedgeBuffers.push(vertAttr);

      const wGeo = new THREE.BufferGeometry();
      wGeo.setAttribute('position', vertAttr);
      wGeo.setIndex(wedgeIndices);

      const isAboveHorizon = h >= 6;
      const wMat = new THREE.MeshBasicMaterial({
        color: HOUSE_WEDGE_COLORS[h],
        transparent: true,
        opacity: isAboveHorizon ? 0.19 : 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const wMesh = new THREE.Mesh(wGeo, wMat);
      wMesh.frustumCulled = false;
      housesGroup.add(wMesh);
    }

    // 4B. 12 krzywych granicznych Wrzeciona Domów (dla Placidusa: esowate krzywe czasowe urywające się na 2 otworach biegunowych;
    // dla Regiomontanusa/Campanusa: półokręgi wielkie spinane w punktach Północ i Południe horyzontu) + powłoka 3D + pierścienie otworów
    const houseCurveBuffers: THREE.BufferAttribute[] = [];
    for (let h = 0; h < 12; h++) {
      const arr = new Float32Array((CIRCLE_SEGMENTS + 1) * 3);
      const attr = new THREE.BufferAttribute(arr, 3);
      houseCurveBuffers.push(attr);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', attr);
      const isHorizonCusp = h === 0 || h === 6;
      const isMeridianCusp = h === 3 || h === 9;
      const color = isHorizonCusp ? 0x38bdf8 : isMeridianCusp ? 0xfacc15 : 0x34d399;
      const opacity = isHorizonCusp || isMeridianCusp ? 0.92 : 0.56;
      const curveLine = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color, transparent: true, opacity })
      );
      curveLine.frustumCulled = false;
      sphericalArcsSubGroup.add(curveLine);
    }

    // Dwa świecące pierścienie wyciętych otworów podbiegunowych wrzeciona Placidusa: δ = ±(90° - |φ|)
    const polarThroatGroup = new THREE.Group();
    sphericalArcsSubGroup.add(polarThroatGroup);

    const makeThroatRingAttr = (colorHex: number) => {
      const arr = new Float32Array((CIRCLE_SEGMENTS + 1) * 3);
      const attr = new THREE.BufferAttribute(arr, 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', attr);
      const loop = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 })
      );
      loop.frustumCulled = false;
      polarThroatGroup.add(loop);
      return attr;
    };
    const northThroatAttr = makeThroatRingAttr(0x22d3ee);
    const southThroatAttr = makeThroatRingAttr(0x22d3ee);

    const northThroatLabel = registerLabel(
      new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getBadgeTexture('OTWÓR', '#67e8f9'),
          depthWrite: false,
        })
      )
    );
    northThroatLabel.scale.set(1.15, 0.36, 1);
    polarThroatGroup.add(northThroatLabel);

    // Półprzezroczysta 12-komorowa powłoka 3D Wrzeciona Domów na sferze niebieskiej
    const spindleSurfaceSubGroup = new THREE.Group();
    housesGroup.add(spindleSurfaceSubGroup);

    const spindleRibbonBuffers: THREE.BufferAttribute[] = [];
    const ribbonIndices: number[] = [];
    const rStride = SPINDLE_RIBBON_A_STEPS + 1;
    for (let vi = 0; vi < SPINDLE_RIBBON_V_STEPS; vi++) {
      for (let ai = 0; ai < SPINDLE_RIBBON_A_STEPS; ai++) {
        const i0 = vi * rStride + ai;
        const i1 = i0 + 1;
        const i2 = i0 + rStride;
        const i3 = i2 + 1;
        ribbonIndices.push(i0, i2, i1, i1, i2, i3);
      }
    }

    for (let h = 0; h < 12; h++) {
      const rArr = new Float32Array((SPINDLE_RIBBON_V_STEPS + 1) * rStride * 3);
      const rAttr = new THREE.BufferAttribute(rArr, 3);
      spindleRibbonBuffers.push(rAttr);
      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute('position', rAttr);
      rGeo.setIndex(ribbonIndices);
      const isAbove = h >= 6;
      const rMesh = new THREE.Mesh(
        rGeo,
        new THREE.MeshBasicMaterial({
          color: HOUSE_WEDGE_COLORS[h],
          transparent: true,

          opacity: isAbove ? 0.085 : 0.05,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      rMesh.frustumCulled = false;
      spindleSurfaceSubGroup.add(rMesh);
    }

    // 4C. 12 promieni granicznych wierzchołków domów na Ekliptyce + 12 czytelnych tabliczek DOM I..XII
    const houseSpokeBuffers: THREE.BufferAttribute[] = [];
    const houseNumberSprites: THREE.Sprite[] = [];
    for (let h = 0; h < 12; h++) {
      const spokeArr = new Float32Array(6);
      const spokeAttr = new THREE.BufferAttribute(spokeArr, 3);
      houseSpokeBuffers.push(spokeAttr);
      const spokeGeo = new THREE.BufferGeometry();
      spokeGeo.setAttribute('position', spokeAttr);
      const isMain = h === 0 || h === 3 || h === 6 || h === 9;
      const spokeColor =
        h === 0 || h === 6 ? 0x38bdf8 : h === 3 || h === 9 ? 0xfacc15 : 0x6ee7b7;
      const spokeLine = new THREE.Line(
        spokeGeo,
        new THREE.LineBasicMaterial({
          color: spokeColor,
          transparent: true,
          opacity: isMain ? 0.98 : 0.72,
        })
      );
      spokeLine.frustumCulled = false;
      housesGroup.add(spokeLine);

      const labelColor =
        h === 0 || h === 6 ? '#7dd3fc' : h === 3 || h === 9 ? '#fde047' : '#a7f3d0';
      const numSprite = registerLabel(
        new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: getBadgeTexture(ROMAN_NUMERALS[h], labelColor, 'rgba(6, 18, 28, 0.9)'),
            depthWrite: false,
          })
        )
      );
      numSprite.scale.set(0.85, 0.36, 1);
      housesGroup.add(numSprite);
      houseNumberSprites.push(numSprite);
    }

    // 4D. Sześć świecących kul 3 osi głównych (ASC-DSC, MC-IC, VX-AVX) na Ekliptyce + cięciwy osi i polaryzacji (1:1 z Kołem 2D)
    const makeAxisMarker = (label: string, hex: number, fg: string) => {
      const grp = new THREE.Group();
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 20, 16),
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.85,
          roughness: 0.2,
        })
      );
      const sprite = registerLabel(
        new THREE.Sprite(
          new THREE.SpriteMaterial({ map: getBadgeTexture(label, fg), depthWrite: false })
        )
      );
      sprite.scale.set(1.15, 0.38, 1);
      sprite.position.set(0, 0.52, 0);
      grp.add(sphere, sprite);
      worldGroup.add(grp);
      return grp;
    };

    const ascMarker = makeAxisMarker('ASC', 0x38bdf8, '#38bdf8');
    const dscMarker = makeAxisMarker('DSC', 0x0284c7, '#7dd3fc');
    const mcMarker = makeAxisMarker('MC', 0xfacc15, '#fde047');
    const icMarker = makeAxisMarker('IC', 0xf59e0b, '#fdba74');
    const vxMarker = makeAxisMarker('VX', 0xf472b6, '#f472b6');
    const avxMarker = makeAxisMarker('AVX', 0xdb2777, '#f9a8d4');

    // Cięciwy średnicowe 3 osi na płaszczyźnie Ekliptyki (AC-DC, MC-IC, VX-AVX) oraz cięciwy Węzłów, Lilith-Seleny i Fortuny-Ducha
    const axisChordsGroup = new THREE.Group();
    worldGroup.add(axisChordsGroup);

    const makeChordLine = (colorHex: number, opacity: number, dashed = false) => {
      const arr = new Float32Array(6);
      const attr = new THREE.BufferAttribute(arr, 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', attr);
      const mat = dashed
        ? new THREE.LineDashedMaterial({
            color: colorHex,
            transparent: true,
            opacity,
            dashSize: 0.35,
            gapSize: 0.22,
          })
        : new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      axisChordsGroup.add(line);
      return { line, attr, dashed };
    };

    const ascDscChord = makeChordLine(0x38bdf8, 0.85, false);
    const mcIcChord = makeChordLine(0xfacc15, 0.85, false);
    const vxAvxChord = makeChordLine(0xf472b6, 0.82, true);
    const nodesChord = makeChordLine(0xc084fc, 0.72, true);
    const lilithSelenaChord = makeChordLine(0xe879f9, 0.65, true);
    const fortunaSpiritChord = makeChordLine(0xfbbf24, 0.72, true);

    // Mandala Aspektów wewnątrz pierścienia Ekliptyki (1:1 z Kołem 2D)
    const aspectsGroup = new THREE.Group();
    worldGroup.add(aspectsGroup);
    const MAX_ASPECT_LINES = 80;
    const aspectLinePool: { line: THREE.Line; attr: THREE.BufferAttribute; mat: THREE.LineBasicMaterial }[] = [];
    for (let i = 0; i < MAX_ASPECT_LINES; i++) {
      const arr = new Float32Array(6);
      const attr = new THREE.BufferAttribute(arr, 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', attr);
      const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      line.visible = false;
      aspectsGroup.add(line);
      aspectLinePool.push({ line, attr, mat });
    }

    // =========================================================================
    // 5. PLANETY NA SFERZE NIEBIESKIEJ
    // =========================================================================
    const planetsGroup = new THREE.Group();
    worldGroup.add(planetsGroup);

    const planetNodes = new Map<
      string,
      { group: THREE.Group; sphere: THREE.Mesh; ring: THREE.Mesh }
    >();
    const clickablePlanetMeshes: THREE.Object3D[] = [];

    for (const pid of PLANET_IDS_TO_RENDER) {
      const grp = new THREE.Group();
      const isLuminary = pid === 'Sun' || pid === 'Moon';
      const radius = pid === 'Sun' ? 0.34 : pid === 'Moon' ? 0.27 : 0.2;
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 20, 16),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xffffff,
          emissiveIntensity: isLuminary ? 0.85 : 0.5,
          roughness: 0.25,
        })
      );
      sphere.userData = { planetId: pid };
      clickablePlanetMeshes.push(sphere);

      const selRingGeo = new THREE.RingGeometry(radius + 0.13, radius + 0.22, 24);
      const selRingMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
      });
      const ring = new THREE.Mesh(selRingGeo, selRingMat);
      ring.visible = false;

      grp.add(sphere, ring);
      planetsGroup.add(grp);
      planetNodes.set(pid, { group: grp, sphere, ring });
    }

    const planetLabelSprites = new Map<string, THREE.Sprite>();

    // Synchronizacja sceny 3D z bieżącą datą, miejscem i wierzchołkami domów
    function syncAstronomicalScene() {
      const p = latestPropsRef.current;
      const safeLat = Math.max(-89.99, Math.min(89.99, p.lat));
      const safeLon = Math.max(-180, Math.min(180, p.lon));
      const gmstRad = computeGmstRad(p.currentDate);
      const lstRad = (safeLon * Math.PI) / 180 + gmstRad;
      const latRad = (safeLat * Math.PI) / 180;

      earthSpinGroup.rotation.y = gmstRad;
      earthRingsGroup.visible = p.showEarthRings;
      celestialEquatorLoop.visible = p.showEarthRings;
      tangentHorizonGroup.visible = p.showHorizon;
      horizonFrameGroup.visible = p.showHorizon;
      housesGroup.visible = p.showHouses;
      sphericalArcsSubGroup.visible = p.showHouses && p.showSphericalArcs;
      spindleSurfaceSubGroup.visible = p.showHouses && p.showSphericalArcs && p.showSpindleSurface;
      eclipticGroup.visible = p.showEcliptic;
      planetsGroup.visible = p.showPlanets;
      for (const lblSprite of sceneLabelSprites) {
        lblSprite.visible = p.showLabels;
      }
      arcticBadge.visible = p.showEarthRings && p.showLabels;

      const cosLat = Math.cos(latRad);
      const sinLat = Math.sin(latRad);
      const cosLst = Math.cos(lstRad);
      const sinLst = Math.sin(lstRad);

      _vZenith.set(cosLat * cosLst, sinLat, -cosLat * sinLst).normalize();
      _vEast.set(-sinLst, 0, -cosLst).normalize();
      _vNorth.set(-sinLat * cosLst, cosLat, sinLat * sinLst).normalize();
      _vNegEast.copy(_vEast).negate();

      _mBasis.makeBasis(_vNegEast, _vZenith, _vNorth);
      _qHorizonBasis.setFromRotationMatrix(_mBasis);

      // Stolik lokalnego horyzontu leży dokładnie na powierzchni kuli Ziemi w punkcie (lat, lon)
      tangentHorizonGroup.position.copy(_vZenith).multiplyScalar(R_EARTH + 0.02);
      tangentHorizonGroup.quaternion.copy(_qHorizonBasis);
      horizonFrameGroup.quaternion.copy(_qHorizonBasis);

      if (p.frameMode === 'horizon') {
        _qTargetWorld.copy(_qHorizonBasis).invert();
      } else {
        _qTargetWorld.copy(_qIdentity);
      }

      // Pozycje znaczników 3 osi głównych na Ekliptyce (ASC-DSC, MC-IC, VX-AVX)
      const ascPos = p.positions.find((it) => it.id === 'Asc');
      const mcPos = p.positions.find((it) => it.id === 'MC');
      const vxPos = p.positions.find((it) => it.id === 'Vertex');
      const avxPos = p.positions.find((it) => it.id === 'AntiVertex');
      const ascLon = ascPos ? ascPos.lon : p.cusps[0]?.lon ?? 0;
      const mcLon = mcPos ? mcPos.lon : p.cusps[9]?.lon ?? 0;
      const vxLon = vxPos ? vxPos.lon : (ascLon + 180) % 360;
      const avxLon = avxPos ? avxPos.lon : (vxLon + 180) % 360;

      eclipticToEquatorialVec(ascLon, 0, R_SPHERE, ascMarker.position);
      eclipticToEquatorialVec((ascLon + 180) % 360, 0, R_SPHERE, dscMarker.position);
      eclipticToEquatorialVec(mcLon, 0, R_SPHERE, mcMarker.position);
      eclipticToEquatorialVec((mcLon + 180) % 360, 0, R_SPHERE, icMarker.position);
      eclipticToEquatorialVec(vxLon, 0, R_SPHERE, vxMarker.position);
      eclipticToEquatorialVec(avxLon, 0, R_SPHERE, avxMarker.position);

      const updateChordEndpoints = (
        chord: { line: THREE.Line; attr: THREE.BufferAttribute; dashed: boolean },
        lonA: number,
        lonB: number,
        rA = R_SPHERE,
        rB = R_SPHERE,
        visible = true
      ) => {
        chord.line.visible = visible;
        if (!visible) return;
        eclipticToEquatorialVec(lonA, 0, rA, _vTmpA);
        eclipticToEquatorialVec(lonB, 0, rB, _vTmpB);
        const arr = chord.attr.array as Float32Array;
        arr[0] = _vTmpA.x;
        arr[1] = _vTmpA.y;
        arr[2] = _vTmpA.z;
        arr[3] = _vTmpB.x;
        arr[4] = _vTmpB.y;
        arr[5] = _vTmpB.z;
        chord.attr.needsUpdate = true;
        if (chord.dashed) {
          chord.line.computeLineDistances();
        }
      };

      updateChordEndpoints(ascDscChord, ascLon, (ascLon + 180) % 360, R_SPHERE, R_SPHERE, p.showHorizon || p.showHouses);
      updateChordEndpoints(mcIcChord, mcLon, (mcLon + 180) % 360, R_SPHERE, R_SPHERE, p.showHorizon || p.showHouses);
      updateChordEndpoints(vxAvxChord, vxLon, avxLon, R_SPHERE, R_SPHERE, p.showHorizon || p.showHouses);

      const nodePos = p.positions.find((it) => it.id === 'Node');
      const sNodePos = p.positions.find((it) => it.id === 'SouthNode');
      updateChordEndpoints(
        nodesChord,
        nodePos ? nodePos.lon : 0,
        sNodePos ? sNodePos.lon : 180,
        R_SPHERE,
        R_SPHERE,
        Boolean(p.showPlanets && nodePos && sNodePos)
      );

      const lilithPos = p.positions.find((it) => it.id === 'Lilith');
      const selenaPos = p.positions.find((it) => it.id === 'Selena');
      updateChordEndpoints(
        lilithSelenaChord,
        lilithPos ? lilithPos.lon : 0,
        selenaPos ? selenaPos.lon : 180,
        R_SPHERE,
        R_SPHERE,
        Boolean(p.showPlanets && lilithPos && selenaPos)
      );

      const fortunaPos = p.positions.find((it) => it.id === 'Fortuna');
      const spiritPos = p.positions.find((it) => it.id === 'Spirit');
      updateChordEndpoints(
        fortunaSpiritChord,
        fortunaPos ? fortunaPos.lon : 0,
        spiritPos ? spiritPos.lon : 180,
        R_SPHERE,
        R_SPHERE,
        Boolean(p.showPlanets && fortunaPos && spiritPos)
      );

      // Aktualizacja Mandali Aspektów wewnątrz pierścienia Ekliptyki (1:1 z Kołem 2D)
      aspectsGroup.visible = p.showAspects && p.showPlanets;
      const aspList = p.aspects || [];
      for (let i = 0; i < MAX_ASPECT_LINES; i++) {
        const item = aspectLinePool[i];
        if (!p.showAspects || !p.showPlanets || i >= aspList.length) {
          item.line.visible = false;
          continue;
        }
        const asp = aspList[i];
        const p1 = asp.p1;
        const p2 = asp.p2;
        if (!p1 || !p2) {
          item.line.visible = false;
          continue;
        }
        item.line.visible = true;
        eclipticToEquatorialVec(p1.lon, p1.eclLat || 0, R_SPHERE * 0.98, _vTmpA);
        eclipticToEquatorialVec(p2.lon, p2.eclLat || 0, R_SPHERE * 0.98, _vTmpB);
        const arr = item.attr.array as Float32Array;
        arr[0] = _vTmpA.x;
        arr[1] = _vTmpA.y;
        arr[2] = _vTmpA.z;
        arr[3] = _vTmpB.x;
        arr[4] = _vTmpB.y;
        arr[5] = _vTmpB.z;
        item.attr.needsUpdate = true;
        item.mat.color.set(asp.aspect.color || '#38bdf8');
        item.mat.opacity =
          p.selectedPlanetId && (p1.id === p.selectedPlanetId || p2.id === p.selectedPlanetId)
            ? 0.95
            : 0.44;
      }

      if (p.cusps && p.cusps.length === 12) {
        const isPlacidusMode = p.houseSystem === 'placidus';
        polarThroatGroup.visible = isPlacidusMode;

        if (isPlacidusMode) {
          const tanLat = Math.tan(latRad);
          const maxDecDeg = Math.max(0.5, 90.0 - Math.abs(safeLat) - 0.06);
          const maxDecRad = (maxDecDeg * Math.PI) / 180.0;

          // Aktualizacja dwóch pierścieni otworów podbiegunowych wrzeciona Placidusa
          const yTopThroat = R_SPHERE * Math.sin(maxDecRad);
          const rTopThroat = R_SPHERE * Math.cos(maxDecRad);
          const nArr = northThroatAttr.array as Float32Array;
          const sArr = southThroatAttr.array as Float32Array;
          for (let s = 0; s <= CIRCLE_SEGMENTS; s++) {
            const a = (s / CIRCLE_SEGMENTS) * Math.PI * 2;
            const cx = rTopThroat * Math.cos(a);
            const cz = -rTopThroat * Math.sin(a);
            nArr[s * 3] = cx;
            nArr[s * 3 + 1] = yTopThroat;
            nArr[s * 3 + 2] = cz;
            sArr[s * 3] = cx;
            sArr[s * 3 + 1] = -yTopThroat;
            sArr[s * 3 + 2] = cz;
          }
          northThroatAttr.needsUpdate = true;
          southThroatAttr.needsUpdate = true;
          northThroatLabel.position.set(
            rTopThroat * Math.cos(lstRad),
            yTopThroat + 0.42,
            -rTopThroat * Math.sin(lstRad)
          );

          // 12 esowatych krzywych granicznych Placidusa od -maxDecRad do +maxDecRad
          for (let h = 0; h < 12; h++) {
            const [baseOff, adFactor] = PLACIDUS_CURVE_SPECS[h];
            const buf = houseCurveBuffers[h];
            const arr = buf.array as Float32Array;
            for (let s = 0; s <= CIRCLE_SEGMENTS; s++) {
              const decRad = -maxDecRad + (2 * maxDecRad * s) / CIRCLE_SEGMENTS;
              const adRad = Math.asin(
                THREE.MathUtils.clamp(tanLat * Math.tan(decRad), -0.999999, 0.999999)
              );
              const raRad = lstRad + baseOff + adFactor * adRad;
              const cosD = Math.cos(decRad) * R_SPHERE;
              arr[s * 3] = cosD * Math.cos(raRad);
              arr[s * 3 + 1] = Math.sin(decRad) * R_SPHERE;
              arr[s * 3 + 2] = -cosD * Math.sin(raRad);
            }
            buf.needsUpdate = true;
          }

          // Półprzezroczysta 12-komorowa esowata powłoka wrzeciona między sąsiednimi krzywymi czasowymi Placidusa
          for (let h = 0; h < 12; h++) {
            const [off0, f0] = PLACIDUS_CURVE_SPECS[h];
            const [off1, f1] = PLACIDUS_CURVE_SPECS[(h + 1) % 12];
            const rAttr = spindleRibbonBuffers[h];
            const rArr = rAttr.array as Float32Array;
            let ptr = 0;
            for (let vi = 0; vi <= SPINDLE_RIBBON_V_STEPS; vi++) {
              const decRad = -maxDecRad + (2 * maxDecRad * vi) / SPINDLE_RIBBON_V_STEPS;
              const adRad = Math.asin(
                THREE.MathUtils.clamp(tanLat * Math.tan(decRad), -0.999999, 0.999999)
              );
              const ra0 = lstRad + off0 + f0 * adRad;
              const ra1 = lstRad + off1 + f1 * adRad;
              const spanRa = (((ra1 - ra0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
              const cosD = Math.cos(decRad) * R_SPHERE;
              const sinDY = Math.sin(decRad) * R_SPHERE;
              for (let ai = 0; ai <= SPINDLE_RIBBON_A_STEPS; ai++) {
                const ra = ra0 + (spanRa * ai) / SPINDLE_RIBBON_A_STEPS;
                rArr[ptr++] = cosD * Math.cos(ra);
                rArr[ptr++] = sinDY;
                rArr[ptr++] = -cosD * Math.sin(ra);
              }
            }
            rAttr.needsUpdate = true;
          }
        } else {
          // Regiomontanus / Campanus (zamknięte półokręgi wielkie przez N-S horyzontu) lub Równe (przez bieguny ekliptyki)
          if (p.houseSystem === 'equal') {
            eclipticToEquatorialVec(0, 90, 1, _vEclNorthPole);
            _vHingePole.copy(_vEclNorthPole);
          } else {
            _vHingePole.copy(_vNorth);
          }

          for (let h = 0; h < 12; h++) {
            eclipticToEquatorialVec(p.cusps[h].lon, 0, 1, _vCusp);
            const dotP = _vCusp.dot(_vHingePole);
            _vU.copy(_vCusp).addScaledVector(_vHingePole, -dotP);
            if (_vU.lengthSq() < 1e-6) {
              _vU.copy(_vEast);
            } else {
              _vU.normalize();
            }

            const buf = houseCurveBuffers[h];
            const arr = buf.array as Float32Array;
            for (let s = 0; s <= CIRCLE_SEGMENTS; s++) {
              const ang = -Math.PI * 0.5 + (s / CIRCLE_SEGMENTS) * Math.PI;
              const sn = Math.sin(ang) * R_SPHERE;
              const cs = Math.cos(ang) * R_SPHERE;
              arr[s * 3] = _vHingePole.x * sn + _vU.x * cs;
              arr[s * 3 + 1] = _vHingePole.y * sn + _vU.y * cs;
              arr[s * 3 + 2] = _vHingePole.z * sn + _vU.z * cs;
            }
            buf.needsUpdate = true;

            // Powłoka zamkniętego wrzeciona sferycznego między domem h a h+1
            eclipticToEquatorialVec(p.cusps[(h + 1) % 12].lon, 0, 1, _vTmpA);
            const dotNext = _vTmpA.dot(_vHingePole);
            _vNextU.copy(_vTmpA).addScaledVector(_vHingePole, -dotNext);
            if (_vNextU.lengthSq() < 1e-6) {
              _vNextU.copy(_vEast);
            } else {
              _vNextU.normalize();
            }

            const rAttr = spindleRibbonBuffers[h];
            const rArr = rAttr.array as Float32Array;
            let ptr = 0;
            for (let vi = 0; vi <= SPINDLE_RIBBON_V_STEPS; vi++) {
              const ang = -Math.PI * 0.5 + (vi / SPINDLE_RIBBON_V_STEPS) * Math.PI;
              const sn = Math.sin(ang) * R_SPHERE;
              const cs = Math.cos(ang) * R_SPHERE;
              for (let ai = 0; ai <= SPINDLE_RIBBON_A_STEPS; ai++) {
                const w = ai / SPINDLE_RIBBON_A_STEPS;
                _vTmpB.copy(_vU).lerp(_vNextU, w);
                if (_vTmpB.lengthSq() > 1e-8) _vTmpB.normalize();
                rArr[ptr++] = _vHingePole.x * sn + _vTmpB.x * cs;
                rArr[ptr++] = _vHingePole.y * sn + _vTmpB.y * cs;
                rArr[ptr++] = _vHingePole.z * sn + _vTmpB.z * cs;
              }
            }
            rAttr.needsUpdate = true;
          }
        }

        // Aktualizacja 12 barwnych wycinków na Ekliptyce, 12 promieni granicznych i etykiet DOM I..XII
        for (let h = 0; h < 12; h++) {
          const curLon = p.cusps[h].lon;
          const nextLon = p.cusps[(h + 1) % 12].lon;
          const span = (((nextLon - curLon) % 360) + 360) % 360;

          const wedgeAttr = houseWedgeBuffers[h];
          const wArr = wedgeAttr.array as Float32Array;
          for (let s = 0; s <= WEDGE_STEPS; s++) {
            const stepLon = (curLon + (span * s) / WEDGE_STEPS) % 360;
            eclipticToEquatorialVec(stepLon, 0, R_WEDGE_INNER, _vTmpA);
            eclipticToEquatorialVec(stepLon, 0, R_SPHERE, _vTmpB);
            const baseIdx = s * 6;
            wArr[baseIdx] = _vTmpA.x;
            wArr[baseIdx + 1] = _vTmpA.y;
            wArr[baseIdx + 2] = _vTmpA.z;
            wArr[baseIdx + 3] = _vTmpB.x;
            wArr[baseIdx + 4] = _vTmpB.y;
            wArr[baseIdx + 5] = _vTmpB.z;
          }
          wedgeAttr.needsUpdate = true;

          eclipticToEquatorialVec(curLon, 0, 1, _vCusp);
          const spokeAttr = houseSpokeBuffers[h];
          const sArr = spokeAttr.array as Float32Array;
          sArr[0] = _vCusp.x * R_WEDGE_INNER;
          sArr[1] = _vCusp.y * R_WEDGE_INNER;
          sArr[2] = _vCusp.z * R_WEDGE_INNER;
          sArr[3] = _vCusp.x * R_SPHERE;
          sArr[4] = _vCusp.y * R_SPHERE;
          sArr[5] = _vCusp.z * R_SPHERE;
          spokeAttr.needsUpdate = true;

          const midLon = (curLon + span * 0.5) % 360;
          eclipticToEquatorialVec(midLon, 0, (R_WEDGE_INNER + R_SPHERE) * 0.52, _vMid);
          houseNumberSprites[h].position.copy(_vMid);
        }
      }

      // Aktualizacja planet
      for (const pid of PLANET_IDS_TO_RENDER) {
        const node = planetNodes.get(pid);
        if (!node) continue;
        const posData = p.positions.find((it) => it.id === pid);
        if (!posData) {
          node.group.visible = false;
          continue;
        }
        node.group.visible = true;
        eclipticToEquatorialVec(posData.lon, posData.eclLat || 0, R_SPHERE, node.group.position);

        const mat = node.sphere.material as THREE.MeshStandardMaterial;
        mat.color.set(posData.color);
        mat.emissive.set(posData.color);
        node.ring.visible = p.selectedPlanetId === pid;

        let lbl = planetLabelSprites.get(pid);
        if (!lbl) {
          const badgeSym =
            pid === 'Selena' ? '⚸' : pid === 'Priapus' ? '☽↓' : posData.symbol;
          lbl = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: getBadgeTexture(badgeSym, posData.color),
              depthWrite: false,
            })
          );
          lbl.scale.set(0.88, 0.36, 1);
          lbl.position.set(0, 0.44, 0);
          node.group.add(lbl);
          planetLabelSprites.set(pid, lbl);
        }
        lbl.visible = p.showLabels;
      }
    }

    syncSceneFnRef.current = syncAstronomicalScene;
    syncAstronomicalScene();
    worldGroup.quaternion.copy(_qTargetWorld);

    // Obsługa kliknięcia w planetę lub w powierzchnię globu Ziemi
    let downX = 0;
    let downY = 0;
    const onPointerDown = (ev: PointerEvent) => {
      downX = ev.clientX;
      downY = ev.clientY;
    };
    const onPointerUp = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      _pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointerNdc, camera);

      if (latestPropsRef.current.showPlanets) {
        const planetHits = _raycaster.intersectObjects(clickablePlanetMeshes, false);
        if (planetHits.length > 0) {
          const hitId = planetHits[0].object.userData?.planetId as string | undefined;
          if (hitId) {
            const curSel = latestPropsRef.current.selectedPlanetId;
            latestPropsRef.current.onSelectPlanet(curSel === hitId ? null : hitId);
            return;
          }
        }
      }

      if (latestPropsRef.current.onLocationChange) {
        const earthHits = _raycaster.intersectObject(earthMesh, false);
        if (earthHits.length > 0) {
          _invWorldMat.copy(earthSpinGroup.matrixWorld).invert();
          _vPt.copy(earthHits[0].point).applyMatrix4(_invWorldMat).normalize();
          const clickedLat = Math.max(
            -89.9,
            Math.min(89.9, (Math.asin(Math.max(-1, Math.min(1, _vPt.y))) * 180) / Math.PI)
          );
          const clickedLon = (Math.atan2(-_vPt.z, _vPt.x) * 180) / Math.PI;
          const latLabel = `${Math.abs(clickedLat).toFixed(2)}°${clickedLat >= 0 ? 'N' : 'S'}`;
          const lonLabel = `${Math.abs(clickedLon).toFixed(2)}°${clickedLon >= 0 ? 'E' : 'W'}`;
          latestPropsRef.current.onLocationChange(
            Math.round(clickedLat * 100) / 100,
            Math.round(clickedLon * 100) / 100,
            `Glob (${latLabel}, ${lonLabel})`
          );
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Pętla animacji (requestAnimationFrame na GPU; bezpieczne taktowanie afterDraw na programowym WebGL)
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl2 = renderer.getContext() as WebGL2RenderingContext;
      if (gl2 && typeof gl2.fenceSync === 'function') {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl2.getSyncParameter(sync, gl2.SYNC_STATUS);
          if (state === gl2.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl2.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (focusCameraTriggerRef.current) {
        const mode = focusCameraTriggerRef.current;
        focusCameraTriggerRef.current = null;
        controls.target.set(0, 0, 0);
        camera.up.set(0, 1, 0);
        if (mode === 'horizon2d') {
          _vCamGoal.set(0, 3.2, 22.2);
        } else {
          const gmst = computeGmstRad(latestPropsRef.current.currentDate);
          const lst = (latestPropsRef.current.lon * Math.PI) / 180 + gmst;
          const camAng = lst - 0.28;
          const elevY = Math.max(-10, Math.min(13, Math.sin((latestPropsRef.current.lat * Math.PI) / 180) * 11.5));
          _vCamGoal.set(20.5 * Math.cos(camAng), elevY, -20.5 * Math.sin(camAng));
        }
        cameraGlideActive = true;
      }

      if (cameraGlideActive) {
        const alpha = isSoftwareGl ? 1 : 1 - Math.exp(-7.5 * dt);
        camera.position.lerp(_vCamGoal, alpha);
        if (camera.position.distanceToSquared(_vCamGoal) < 0.015) {
          camera.position.copy(_vCamGoal);
          cameraGlideActive = false;
        }
      }

      const angleDiff = worldGroup.quaternion.angleTo(_qTargetWorld);
      if (angleDiff > 0.0006) {
        const qAlpha = isSoftwareGl ? 1 : 1 - Math.exp(-8.5 * dt);
        worldGroup.quaternion.slerp(_qTargetWorld, qAlpha);
      } else if (angleDiff > 0) {
        worldGroup.quaternion.copy(_qTargetWorld);
      }

      // Kierunek światła słonecznego z rzeczywistej pozycji Słońca
      const sunPos = latestPropsRef.current.positions.find((it) => it.id === 'Sun');
      if (sunPos) {
        eclipticToEquatorialVec(sunPos.lon, sunPos.eclLat || 0, 40, _vSunDir);
        sunDirLight.position.copy(_vSunDir).applyQuaternion(worldGroup.quaternion);
      }

      // Zwróć pierścień zaznaczenia planety w stronę kamery
      const selId = latestPropsRef.current.selectedPlanetId;
      if (selId) {
        const selNode = planetNodes.get(selId);
        if (selNode && selNode.ring.visible) {
          selNode.ring.lookAt(camera.position);
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    const resizeObserver = new ResizeObserver(() => {
      if (!container || disposed) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      syncSceneFnRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);

      disposeObjectTree(scene);

      earthTextures.dayMap.dispose();
      earthTextures.nightAndSpecMap.dispose();
      earthTextures.cloudsMap.dispose();
      envTarget.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Natychmiastowa aktualizacja buforów przy każdej zmianie daty, miejsca lub przełączników
  useEffect(() => {
    syncSceneFnRef.current?.();
  }, [
    positions,
    cusps,
    aspects,
    lat,
    lon,
    currentDate,
    selectedPlanetId,
    houseSystem,
    frameMode,
    showHorizon,
    showHouses,
    showSphericalArcs,
    showSpindleSurface,
    showEcliptic,
    showEarthRings,
    showPlanets,
    showAspects,
    showLabels,
  ]);

  const iconBtnCls = (active: boolean, tone: 'sky' | 'amber' = 'sky') =>
    `w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors shrink-0 ${
      active
        ? tone === 'amber'
          ? 'bg-amber-500/25 text-amber-200 border-amber-400/80 shadow-[0_0_8px_rgba(245,158,11,0.16)]'
          : 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.16)]'
        : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
    }`;

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden bg-[#04070f] select-none">
      {/* Izolowany pełnowymiarowy kontener płótna WebGL */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Minimalistyczny pionowy pasek ikon (komputer: po prawej; telefon: wyciągany z dołu po lewej w górę) */}
      <MobileBottomLeftDock
        desktopContainerClassName="absolute top-2.5 right-2.5 z-20 max-h-[calc(100%-0.75rem)] overflow-y-auto overscroll-contain touch-pan-y no-scrollbar"
        panelClassName="flex flex-col items-center gap-0.5 sm:gap-1 p-1 rounded-xl bg-slate-950/90 border border-slate-800/90 shadow-xl"
        triggerTestId="globe-mobile-menu-trigger"
        mobilePanelTestId="globe-mobile-bottom-left-menu"
        ariaLabel="Menu warstw globu 3D"
      >
        {/* Kamery 1 / 2 + wyśrodkowanie */}
        <button
          type="button"
          onClick={() => {
            setFrameMode('equatorial');
            focusCameraTriggerRef.current = 'observer';
          }}
          title="Kamera 1: Pionowa oś Ziemi (obrót globu)"
          className={`w-6 h-5 sm:w-7 sm:h-6 rounded-lg text-[10px] sm:text-[11px] font-mono font-bold flex items-center justify-center cursor-pointer border transition-colors shrink-0 ${
            frameMode === 'equatorial'
              ? 'bg-amber-500/25 text-amber-200 border-amber-400/80 shadow-[0_0_8px_rgba(245,158,11,0.16)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          1
        </button>

        <button
          type="button"
          onClick={() => {
            setFrameMode('horizon');
            focusCameraTriggerRef.current = 'horizon2d';
          }}
          title="Kamera 2: Poziomy horyzont (1:1 z Kołem 2D)"
          className={`w-6 h-5 sm:w-7 sm:h-6 rounded-lg text-[10px] sm:text-[11px] font-mono font-bold flex items-center justify-center cursor-pointer border transition-colors shrink-0 ${
            frameMode === 'horizon'
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.16)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          2
        </button>

        <button
          type="button"
          onClick={() => {
            focusCameraTriggerRef.current = frameMode === 'horizon' ? 'horizon2d' : 'observer';
          }}
          title="Wyśrodkuj kamerę na obserwatorze"
          className={iconBtnCls(false)}
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <div className="w-5 h-px bg-slate-800 my-0.5" />

        {/* Przełączniki warstw sceny 3D */}
        <button
          type="button"
          onClick={() => setShowHorizon((v) => !v)}
          title="Horyzont, Południk i Pierwszy Wertykał"
          className={iconBtnCls(showHorizon)}
        >
          <Compass className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setShowHouses((v) => !v)}
          title="12 Domów na Ekliptyce"
          className={iconBtnCls(showHouses)}
        >
          <Layers className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setShowSphericalArcs((v) => !v)}
          title="Żebra Wrzeciona Domów"
          className={iconBtnCls(showHouses && showSphericalArcs)}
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
            <circle cx="12" cy="12" r="9" opacity="0.45" />
            <path d="M12 3 C6 9, 18 15, 12 21" />
            <path d="M12 3 C18 9, 6 15, 12 21" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => setShowSpindleSurface((v) => !v)}
          title="Powłoka 12 Komór Wrzeciona"
          className={iconBtnCls(showHouses && showSphericalArcs && showSpindleSurface)}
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
            <circle cx="12" cy="3" r="1.4" />
            <circle cx="12" cy="21" r="1.4" />
            <path d="M12 4.4 C4 9.5, 4 14.5, 12 19.6" />
            <path d="M12 4.4 C20 9.5, 20 14.5, 12 19.6" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => setShowEcliptic((v) => !v)}
          title="Pas Ekliptyki i 12 Znaków Zodiaku"
          className={iconBtnCls(showEcliptic, 'amber')}
        >
          <Disc className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setShowPlanets((v) => !v)}
          title="Planety na Sferze"
          className={iconBtnCls(showPlanets)}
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
            <circle cx="12" cy="12" r="4.5" />
            <ellipse cx="12" cy="12" rx="10" ry="3.6" transform="rotate(-24 12 12)" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => setShowAspects((v) => !v)}
          title="Aspekty i Osie"
          className={iconBtnCls(showAspects)}
        >
          <Crosshair className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setShowEarthRings((v) => !v)}
          title="Kręgi szerokości (Równik, Zwrotniki, 66,56°)"
          className={iconBtnCls(showEarthRings)}
        >
          <Globe className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setShowLabels((v) => !v)}
          title="Etykiety na scenie 3D (Aa)"
          className={`w-6 h-5 sm:w-7 sm:h-6 rounded-lg text-[9.5px] sm:text-[10px] font-mono font-bold flex items-center justify-center cursor-pointer border transition-colors shrink-0 ${
            showLabels
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.16)]'
              : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
          }`}
        >
          Aa
        </button>
      </MobileBottomLeftDock>
    </div>
  );
};
