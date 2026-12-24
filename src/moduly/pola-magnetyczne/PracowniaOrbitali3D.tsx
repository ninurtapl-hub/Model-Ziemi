import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Play,
  Pause,
  RotateCcw,
  ArrowUpRight,
} from 'lucide-react';
import {
  FerroMagnet,
  FERRO_EXPERIMENT_PRESETS,
} from './fizykaSoczewki';
import {
  OrbitalDetectionMode,
  CentripetalScanGeometry,
  OrbitalDisplayStyle,
  HallSensorResponseMode,
  ScannerPlateMode,
  ScannerPlaneAxis,
  ScannerLightingMode,
  Magnet3DScenePlacement,
  TOROIDAL_3D_PRESETS,
  SALCUNI_ORBITAL_PRESETS,
  estimateOrbitalDomainHalfExtentMm,
  computeOrbitalFieldVolume3D,
  projectVolumeToScalarField,
  extractOrbitalGeometry3D,
  extractMagneticStreamlines3D,
  computeScannerSliceTextureRGBA,
  applyMultiMagnetVariation,
} from './orbitaleMagnetyczne3D';
import {
  Field3DPrimaryMode,
  HopfionWindingPreset,
  AnimatedTubeMeshData3D,
  SampledFlowCurve3D,
  detectConjugateFieldTopology3D,
  extractToroidalVortexSystem3D,
  generateHopfionFibrationSystem3D,
  extractHyperboloidAndInertialGeometry3D,
  evaluateIntrinsicFieldChirality,
  parseHopfionWinding,
} from './toroidalnyHopfion3D';
import {
  STORAGE_KEYS,
  loadPersistedState,
  savePersistedState,
} from './zapisStanuWarsztatu';

const PERSISTED_SCHEMA_VERSION = 6;

type BookWandMode = 'table_vertical' | 'horizontal_x' | 'horizontal_z' | 'radial_p';

interface PersistedFerrocellSnapshot {
  magnets?: FerroMagnet[];
  selectedMagnetId?: string | null;
}

interface PersistedOrbitals3DState {
  schemaVersion?: number;
  sourceId?: string;
  primaryMode?: Field3DPrimaryMode;
  detectionMode?: OrbitalDetectionMode;
  centripetalGeometry?: CentripetalScanGeometry;
  sensorResponse?: HallSensorResponseMode;
  tiltDeg?: number;
  hopfionWinding?: HopfionWindingPreset;
  hopfionShells?: 1 | 2 | 3;
  swirlStrength?: number;
  chiralitySign?: 1 | -1;
  motionPlaying?: boolean;
  showHyperboloid?: boolean;
  showInertialDisk?: boolean;
  showEdgeCurrents?: boolean;
  showStreamlines?: boolean;
  showVortexOverlayInHall?: boolean;
  xrayMagnets?: boolean;
  pairGapDeltaMm?: number;
  pairPolarityMode?: 'preset' | 'attract' | 'repel';
  displayStyle?: OrbitalDisplayStyle;
  thresholdGauss?: number;
  shellOpacity?: number;
  scannerMode?: ScannerPlateMode;
  scannerAxis?: ScannerPlaneAxis;
  scannerOffsetMm?: number;
  scannerLighting?: ScannerLightingMode;
}

type CameraViewPreset = 'iso' | 'front' | 'top' | 'side';

interface MagneticOrbitals3DWorkspaceProps {
  sharedMagnets?: FerroMagnet[] | null;
  onOpenOnFerrocellTable?: (magnets: FerroMagnet[]) => void;
}

interface BookFigureQuickPreset {
  id: string;
  label: string;
  bookRef: string;
  description: string;
  magnets: FerroMagnet[];
  wandMode: BookWandMode;
  tiltDeg: number;
  thresholdGauss: number;
  sensorResponse?: HallSensorResponseMode;
  defaultPolarityMode?: 'attract' | 'repel';
}

const uprightCubeMagnets = TOROIDAL_3D_PRESETS.find((p) => p.id === 'cube_single')!.magnets;
const twoUprightSideCubes = SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_f_six_lobe')!.magnets;
const axialGap3CmMagnets = SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_p_mushroom_gap')!.magnets;

/**
 * Pełny zestaw 14 doświadczeń z książki Marsio Salcuniego odwzorowanych dokładnie tak,
 * jak wykonuje je autor ręczną sondą Halla nad tablicą dynamiczną:
 * stojący magnes pozostaje na blacie, a zmienia się fizyczna orientacja samej sondy (Pion Y / Poziom X / Poziom Z / Dośrodkowo 360°).
 */
const BOOK_FIGURE_PRESETS: BookFigureQuickPreset[] = [
  {
    id: 'salcuni_d_parallel',
    label: 'Ryc. 55 — Kostka: sonda pionowo Y (2 bąble + pierścień)',
    bookRef: 'Ryc. 55, str. 42 i 199',
    description:
      'Detekcja pionowa (równolegle do osi stojącej kostki): nad i pod biegunami powstają czerwone bąble, a wokół równika zamyka się niebieski pierścień powrotny.',
    magnets: uprightCubeMagnets,
    wandMode: 'table_vertical',
    tiltDeg: 0,
    thresholdGauss: 30,
  },
  {
    id: 'salcuni_d_clover',
    label: 'Ryc. 57 — Kostka: sonda poziomo X (koniczyna 4 płaty)',
    bookRef: 'Ryc. 57, str. 43 i 202',
    description:
      'Detekcja pozioma (sonda trzymana poziomo prostopadle do osi tej samej stojącej kostki): wznoszące i opadające łuki pola tworzą cztery skośne płaty koniczyny.',
    magnets: uprightCubeMagnets,
    wandMode: 'horizontal_x',
    tiltDeg: 0,
    thresholdGauss: 26,
  },
  {
    id: 'salcuni_tilted_edge',
    label: 'Ryc. 19 — Kostka: kąt 45° ze skanem ciągłym (pęknięcie pierścienia)',
    bookRef: 'Ryc. 19, str. 39',
    description:
      'Nachylenie osi pod kątem czterdziestu pięciu stopni przy ciągłym prowadzeniu czujnika zatrzaskowego: pierścień równikowy pęka i zaczyna dzielić się na skośne płaty.',
    magnets: uprightCubeMagnets,
    wandMode: 'table_vertical',
    tiltDeg: 45,
    thresholdGauss: 28,
    sensorResponse: 'bipolar_latch_sweep',
  },
  {
    id: 'salcuni_p_single',
    label: 'Ryc. 59 — Kostka: skan dośrodkowy 360° (2 czasze)',
    bookRef: 'Ryc. 20 i 59, str. 44 i 206',
    description:
      'Sonda prowadzona dookoła stojącej kostki i wycelowana stale w jej środek: pierścień równikowy znika, odsłaniając dwie przeciwne czasze biegunowe.',
    magnets: uprightCubeMagnets,
    wandMode: 'radial_p',
    tiltDeg: 0,
    thresholdGauss: 28,
  },
  {
    id: 'salcuni_f_six_lobe',
    label: 'Ryc. 61 — 2 kostki bocznie: sonda pionowo Y (6 płatów)',
    bookRef: 'Ryc. 61, str. 45 i 210',
    description:
      'Detekcja pionowa dwóch stojących obok siebie kostek w przyciąganiu: strumień spinający sąsiednie bieguny dzieli przestrzeń na sześć naprzemiennych płatów.',
    magnets: twoUprightSideCubes,
    wandMode: 'table_vertical',
    tiltDeg: 0,
    thresholdGauss: 26,
    defaultPolarityMode: 'attract',
  },
  {
    id: 'salcuni_f_eight_lobe',
    label: 'Ryc. 67 — 2 kostki bocznie: sonda poziomo Z (8 płatów)',
    bookRef: 'Ryc. 67, str. 48 i 218',
    description:
      'Detekcja pozioma poprzeczna (oś Z) dokładnie tych samych dwóch stojących kostek z Ryc. 61: w ośmiu oktantach przestrzeni góra/dół wyrasta osiem symetrycznych płatów.',
    magnets: twoUprightSideCubes,
    wandMode: 'horizontal_z',
    tiltDeg: 0,
    thresholdGauss: 24,
    defaultPolarityMode: 'attract',
  },
  {
    id: 'salcuni_repulsion_double_torus',
    label: 'Ryc. 65 — Odpychanie osiowe S–S: sonda pionowo Y (2 pierścienie)',
    bookRef: 'Ryc. 65, str. 47, 215 i 216',
    description:
      'Detekcja pionowa dwóch magnesów sklejonych jednoimiennymi biegunami południowymi S–S w odpychaniu: ściśnięty strumień wyrzuca dwa rozszczepione pierścienie i małe zewnętrzne czapki północne.',
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_repulsion_double_torus')!.magnets,
    wandMode: 'table_vertical',
    tiltDeg: 0,
    thresholdGauss: 28,
    defaultPolarityMode: 'repel',
  },
  {
    id: 'salcuni_d_eight_lobe_gap',
    label: 'Ryc. 63 — Szczelina 2 cm: sonda poziomo X (4 duże + 4 małe)',
    bookRef: 'Ryc. 63, str. 46 i 222',
    description:
      'Detekcja pozioma prostopadle do osi dwóch kostek przyciągających się przez dwucentymetrową szczelinę: cztery duże płaty zewnętrzne i cztery małe płaty w szczelinie.',
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_d_eight_lobe_gap')!.magnets,
    wandMode: 'horizontal_x',
    tiltDeg: 0,
    thresholdGauss: 26,
    defaultPolarityMode: 'attract',
  },
  {
    id: 'salcuni_p_mushroom_gap',
    label: 'Ryc. 69 — Szczelina 3 cm: skan dośrodkowy 360° (grzybek)',
    bookRef: 'Ryc. 69, str. 49 i 224',
    description:
      'Detekcja dośrodkowa 360° dwóch magnesów w przyciąganiu oddalonych o trzy centymetry: dwie szerokie czasze zewnętrzne oraz dwa wewnętrzne kołnierze w kształcie grzybka.',
    magnets: axialGap3CmMagnets,
    wandMode: 'radial_p',
    tiltDeg: 0,
    thresholdGauss: 28,
    defaultPolarityMode: 'attract',
  },
  {
    id: 'salcuni_s_concentric',
    label: 'Ryc. 71 — 3 współśrodkowe: sonda pionowo Y (matrioszka)',
    bookRef: 'Ryc. 71, str. 50 i 55',
    description:
      'Detekcja pionowa centralnego walca i dwóch naprzemiennych pierścieni: wzdłuż osi powstają zagnieżdżone w sobie kopuły o kolejno zmieniającym się znaku.',
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_s_concentric')!.magnets,
    wandMode: 'table_vertical',
    tiltDeg: 0,
    thresholdGauss: 24,
  },
  {
    id: 'salcuni_ring_226',
    label: 'Str. 226 — Pierścień: odwrócony rdzeń w otworze',
    bookRef: 'Str. 226 i 228',
    description:
      'Detekcja pionowa magnesu pierścieniowego: oprócz zewnętrznego pierścienia powrotnego i bąbli nad pierścieniem, wewnątrz otworu zamyka się rdzeń przeciwnego znaku.',
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_ring_226')!.magnets,
    wandMode: 'table_vertical',
    tiltDeg: 0,
    thresholdGauss: 34,
  },
  {
    id: 'salcuni_bar_230',
    label: 'Str. 230 — Sztabka z 6 kostek: rękaw równikowy',
    bookRef: 'Str. 230 i 232',
    description:
      'Detekcja pionowa długiej kolumny sześciu kostek: szeroki niebieski rękaw powrotny wzdłuż całego tułowia i dwa czerwone bąble na końcach.',
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_bar_230')!.magnets,
    wandMode: 'table_vertical',
    tiltDeg: 0,
    thresholdGauss: 28,
  },
  {
    id: 'salcuni_horseshoe_236',
    label: 'Str. 234 — Podkowa klasyczna U (dipolowa ze zworą)',
    bookRef: 'Str. 234',
    description:
      'Klasyczna podkowa dipolowa z bierną zworą w łuku: sonda wzdłuż linii biegunów N–S daje dwa płaty zewnętrzne i ściśnięty pierścień w szczelinie między ramionami.',
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_horseshoe_236')!.magnets,
    wandMode: 'horizontal_x',
    tiltDeg: 0,
    thresholdGauss: 28,
  },
  {
    id: 'salcuni_horseshoe_multipolar_235',
    label: 'Str. 235–238 / Ryc. 88 — Podkowa wielobiegunowa (aktywny łuk)',
    bookRef: 'Str. 140–143 (Ryc. 87–89) i str. 235–238',
    description:
      'Podkowa z wielobiegunowym namagnesowaniem wygiętego łuku badana przez Salcuniego: w wewnętrznym prześwicie oprócz końcówek N i S powstaje wielostrefowe oddziaływanie z biegunami łuku.',
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_horseshoe_multipolar_235')!.magnets,
    wandMode: 'horizontal_z',
    tiltDeg: 0,
    thresholdGauss: 26,
  },
  {
    id: 'salcuni_halbach_243',
    label: 'Str. 243 — Szyk Halbacha 9×: sonda pionowo Y (5 płatów)',
    bookRef: 'Str. 243–245',
    description:
      'Dziewięć kostek obracanych kolejno o dziewięćdziesiąt stopni spina strumień od spodu i wyrzuca pięć wysokich płatów po górnej stronie wzmocnionej.',
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_halbach_243')!.magnets,
    wandMode: 'table_vertical',
    tiltDeg: 0,
    thresholdGauss: 30,
  },
];

function resolveValidSourceId(saved?: string): string {
  if (saved === 'live_table') return 'live_table';
  if (saved && TOROIDAL_3D_PRESETS.some((p) => p.id === saved)) return saved;
  if (saved && BOOK_FIGURE_PRESETS.some((p) => p.id === saved)) return saved;
  return 'cube_single';
}

const MAX_MAIN_DARTS = 60;
const MAX_EDGE_DARTS = 28;
const FIXED_LINE_THICKNESS_SCALE = 0.5;

// Prealokowane obiekty pomocnicze poza pętlą animacji (zero alokacji pamięci w klatce)
const _vPos = new THREE.Vector3();
const _vTan = new THREE.Vector3();
const _vScale = new THREE.Vector3();
const _vForwardZ = new THREE.Vector3(0, 0, 1);
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function disposeObject3DTree(root: THREE.Object3D): void {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    const disposeSingleMat = (m: THREE.Material) => {
      const std = m as THREE.MeshBasicMaterial;
      if (std.map) {
        std.map.dispose();
      }
      m.dispose();
    };
    if (Array.isArray(mat)) {
      mat.forEach(disposeSingleMat);
    } else if (mat) {
      disposeSingleMat(mat);
    }
  });
}

function createBeveledRectExtrude(
  width: number,
  height: number,
  depth: number,
  bevel = 0.28
): THREE.ExtrudeGeometry {
  const b = Math.min(bevel, width * 0.18, height * 0.18, depth * 0.18);
  const hw = Math.max(0.06, width * 0.5 - b);
  const hh = Math.max(0.06, height * 0.5 - b);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: Math.max(0.06, depth - 2 * b),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
  });
  geom.center();
  return geom;
}

function createHollowRingHalfExtrude(
  rOut: number,
  rIn: number,
  height: number,
  thetaStart = 0,
  thetaLength = Math.PI * 2
): THREE.ExtrudeGeometry {
  const bevel = Math.min(0.32, (rOut - rIn) * 0.14, height * 0.16);
  const ro = Math.max(rIn + 0.6, rOut - bevel);
  const ri = Math.max(0.5, rIn + bevel);

  const shape = new THREE.Shape();
  if (thetaLength >= Math.PI * 1.999) {
    shape.absarc(0, 0, ro, 0, Math.PI * 2, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, ri, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  } else {
    shape.absarc(0, 0, ro, thetaStart, thetaStart + thetaLength, false);
    shape.absarc(0, 0, ri, thetaStart + thetaLength, thetaStart, true);
    shape.closePath();
  }

  const geom = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: Math.max(0.4, height - 2 * bevel),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 40,
  });
  geom.rotateX(-Math.PI * 0.5);
  const box = new THREE.Box3().setFromBufferAttribute(
    geom.getAttribute('position') as THREE.BufferAttribute
  );
  const centerY = 0.5 * (box.min.y + box.max.y);
  geom.translate(0, -centerY, 0);
  return geom;
}

function buildCompositeMagnetGroup3D(
  item: Magnet3DScenePlacement,
  xrayMode: boolean
): THREE.Group {
  const m = item.magnet;
  const group = new THREE.Group();

  const matNorth = new THREE.MeshPhysicalMaterial({
    color: 0xdc2626,
    roughness: 0.46,
    metalness: 0.26,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
    transparent: xrayMode,
    opacity: xrayMode ? 0.28 : 1.0,
    depthWrite: !xrayMode,
  });
  const matSouth = new THREE.MeshPhysicalMaterial({
    color: 0x2563eb,
    roughness: 0.46,
    metalness: 0.26,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
    transparent: xrayMode,
    opacity: xrayMode ? 0.28 : 1.0,
    depthWrite: !xrayMode,
  });
  const matSteel = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.18,
    metalness: 0.88,
    transparent: xrayMode,
    opacity: xrayMode ? 0.36 : 1.0,
    depthWrite: !xrayMode,
  });

  const northFirst = m.polaritySign >= 0;
  const matPos = northFirst ? matNorth : matSouth;
  const matNeg = northFirst ? matSouth : matNorth;

  if (m.shape === 'cylinder') {
    const R = Math.max(2, m.sizeMm);
    const L = Math.max(2, m.thicknessMm);
    const bodyHolder = new THREE.Group();

    if (m.orientation === 'polar' || m.orientation === 'sideways') {
      const topGeom = new THREE.CylinderGeometry(R * 0.98, R, L, 36, 1, false);
      topGeom.translate(0, L * 0.5, 0);
      const botGeom = new THREE.CylinderGeometry(R, R * 0.98, L, 36, 1, false);
      botGeom.translate(0, -L * 0.5, 0);
      const seamGeom = new THREE.CylinderGeometry(R * 1.025, R * 1.025, Math.max(0.55, L * 0.12), 36);

      bodyHolder.add(new THREE.Mesh(topGeom, matPos));
      bodyHolder.add(new THREE.Mesh(botGeom, matNeg));
      bodyHolder.add(new THREE.Mesh(seamGeom, matSteel));

      if (m.orientation === 'sideways') {
        bodyHolder.rotation.z = -Math.PI * 0.5;
      }
    } else {
      const halfNGeom = new THREE.CylinderGeometry(R, R, 2 * L, 24, 1, false, Math.PI * 0.5, Math.PI);
      const halfSGeom = new THREE.CylinderGeometry(R, R, 2 * L, 24, 1, false, -Math.PI * 0.5, Math.PI);
      const dividerGeom = new THREE.BoxGeometry(R * 2.02, 2 * L * 1.01, Math.max(0.45, R * 0.08));
      const topRim = new THREE.TorusGeometry(R * 0.98, Math.max(0.22, R * 0.045), 10, 36);
      topRim.rotateX(Math.PI * 0.5);
      topRim.translate(0, L, 0);
      const botRim = topRim.clone();
      botRim.translate(0, -2 * L, 0);

      bodyHolder.add(new THREE.Mesh(halfNGeom, matPos));
      bodyHolder.add(new THREE.Mesh(halfSGeom, matNeg));
      bodyHolder.add(new THREE.Mesh(dividerGeom, matSteel));
      bodyHolder.add(new THREE.Mesh(topRim, matSteel));
      bodyHolder.add(new THREE.Mesh(botRim, matSteel));
    }

    group.add(bodyHolder);
  } else if (m.shape === 'ring') {
    const rOut = Math.max(4, m.sizeMm);
    const ratio = Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
    const rIn = rOut * ratio;
    const L = Math.max(2, m.thicknessMm);
    const bodyHolder = new THREE.Group();

    if (m.orientation === 'polar' || m.orientation === 'sideways') {
      const topHalf = createHollowRingHalfExtrude(rOut, rIn, L);
      topHalf.translate(0, L * 0.5, 0);
      const botHalf = createHollowRingHalfExtrude(rOut, rIn, L);
      botHalf.translate(0, -L * 0.5, 0);
      const seamTorus = new THREE.TorusGeometry(rOut, Math.max(0.3, L * 0.06), 10, 44);
      seamTorus.rotateX(Math.PI * 0.5);
      const innerTorus = new THREE.TorusGeometry(rIn, Math.max(0.28, L * 0.055), 10, 40);
      innerTorus.rotateX(Math.PI * 0.5);

      bodyHolder.add(new THREE.Mesh(topHalf, matPos));
      bodyHolder.add(new THREE.Mesh(botHalf, matNeg));
      bodyHolder.add(new THREE.Mesh(seamTorus, matSteel));
      bodyHolder.add(new THREE.Mesh(innerTorus, matSteel));

      if (m.orientation === 'sideways') {
        bodyHolder.rotation.z = -Math.PI * 0.5;
      }
    } else {
      const northArc = createHollowRingHalfExtrude(rOut, rIn, 2 * L, 0, Math.PI);
      const southArc = createHollowRingHalfExtrude(rOut, rIn, 2 * L, Math.PI, Math.PI);
      const rimTop = new THREE.TorusGeometry(0.5 * (rOut + rIn), Math.max(0.24, (rOut - rIn) * 0.08), 8, 44);
      rimTop.rotateX(Math.PI * 0.5);
      rimTop.translate(0, L, 0);

      bodyHolder.add(new THREE.Mesh(northArc, matPos));
      bodyHolder.add(new THREE.Mesh(southArc, matNeg));
      bodyHolder.add(new THREE.Mesh(rimTop, matSteel));
    }

    group.add(bodyHolder);
  } else if (m.shape === 'cuboid' || m.shape === 'cube') {
    const a = m.shape === 'cube' ? Math.max(3, m.sizeMm) : Math.max(0.5, m.sizeMm);
    const b = m.shape === 'cube' ? a : Math.max(0.4, m.thicknessMm);
    const c =
      m.shape === 'cube'
        ? a
        : m.heightMm !== undefined
          ? Math.max(0.4, m.heightMm)
          : Math.max(2.5, m.thicknessMm * 0.9);
    const boxHolder = new THREE.Group();

    if (m.orientation === 'polar') {
      const gTop = createBeveledRectExtrude(2 * a, c, 2 * b);
      gTop.translate(0, c * 0.5, 0);
      const gBot = createBeveledRectExtrude(2 * a, c, 2 * b);
      gBot.translate(0, -c * 0.5, 0);
      const belt = new THREE.BoxGeometry(
        2 * a * 1.02,
        Math.min(0.45, Math.max(0.08, c * 0.2)),
        2 * b * 1.02
      );
      boxHolder.add(new THREE.Mesh(gTop, matPos));
      boxHolder.add(new THREE.Mesh(gBot, matNeg));
      boxHolder.add(new THREE.Mesh(belt, matSteel));

      if (m.edgeOn) {
        boxHolder.rotation.x = Math.PI * 0.25;
      }
    } else if (m.orientation === 'sideways') {
      const gRight = createBeveledRectExtrude(a, 2 * c, 2 * b);
      gRight.translate(a * 0.5, 0, 0);
      const gLeft = createBeveledRectExtrude(a, 2 * c, 2 * b);
      gLeft.translate(-a * 0.5, 0, 0);
      const belt = new THREE.BoxGeometry(
        Math.min(0.45, Math.max(0.08, a * 0.2)),
        2 * c * 1.02,
        2 * b * 1.02
      );
      boxHolder.add(new THREE.Mesh(gRight, matPos));
      boxHolder.add(new THREE.Mesh(gLeft, matNeg));
      boxHolder.add(new THREE.Mesh(belt, matSteel));

      if (m.edgeOn) {
        boxHolder.rotation.x = Math.PI * 0.25;
      }
    } else {
      const gBackN = createBeveledRectExtrude(2 * a, 2 * c, b);
      gBackN.translate(0, 0, -b * 0.5);
      const gFrontS = createBeveledRectExtrude(2 * a, 2 * c, b);
      gFrontS.translate(0, 0, b * 0.5);
      const belt = new THREE.BoxGeometry(
        2 * a * 1.02,
        2 * c * 1.02,
        Math.min(0.45, Math.max(0.08, b * 0.2))
      );
      boxHolder.add(new THREE.Mesh(gBackN, matPos));
      boxHolder.add(new THREE.Mesh(gFrontS, matNeg));
      boxHolder.add(new THREE.Mesh(belt, matSteel));

      if (m.edgeOn) {
        boxHolder.rotation.z = Math.PI * 0.25;
      }
    }

    group.add(boxHolder);
  } else if (m.shape === 'sphere') {
    const R = Math.max(2, m.sizeMm);
    const sphereHolder = new THREE.Group();
    const northHemi = new THREE.SphereGeometry(R, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const southHemi = new THREE.SphereGeometry(R, 32, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
    const seamRing = new THREE.TorusGeometry(R * 1.008, Math.max(0.22, R * 0.035), 10, 40);
    seamRing.rotateX(Math.PI * 0.5);

    sphereHolder.add(new THREE.Mesh(northHemi, matPos));
    sphereHolder.add(new THREE.Mesh(southHemi, matNeg));
    sphereHolder.add(new THREE.Mesh(seamRing, matSteel));

    if (m.orientation === 'sideways') {
      sphereHolder.rotation.z = -Math.PI * 0.5;
    } else if (m.orientation === 'diametric') {
      sphereHolder.rotation.x = -Math.PI * 0.5;
    }

    group.add(sphereHolder);
  } else {
    const d = Math.max(6, m.sizeMm);
    const w = Math.max(2, m.thicknessMm * 0.55);
    const legLen = Math.max(12, d * 1.15);
    const legHalf = legLen * 0.5;
    const includeArch = m.hasArchYoke !== false;

    const uHolder = new THREE.Group();
    const northAtPosX = m.orientation !== 'sideways';

    const legNegXGeom = createBeveledRectExtrude(2 * w, 2 * w, legLen, 0.24);
    legNegXGeom.translate(-d, 0, 0);
    const legPosXGeom = createBeveledRectExtrude(2 * w, 2 * w, legLen, 0.24);
    legPosXGeom.translate(d, 0, 0);

    const capGeomNeg = new THREE.BoxGeometry(2 * w * 1.02, 2 * w * 1.02, Math.max(0.8, legLen * 0.08));
    capGeomNeg.translate(-d, 0, -legHalf);
    const capGeomPos = capGeomNeg.clone();
    capGeomPos.translate(2 * d, 0, 0);

    uHolder.add(new THREE.Mesh(legPosXGeom, northAtPosX ? matPos : matNeg));
    uHolder.add(new THREE.Mesh(legNegXGeom, northAtPosX ? matNeg : matPos));
    uHolder.add(new THREE.Mesh(capGeomNeg, matSteel));
    uHolder.add(new THREE.Mesh(capGeomPos, matSteel));

    if (includeArch) {
      const archShape = new THREE.Shape();
      archShape.absarc(0, 0, d + w, 0, Math.PI, false);
      archShape.absarc(0, 0, Math.max(0.8, d - w), Math.PI, 0, true);
      archShape.closePath();
      const archGeom = new THREE.ExtrudeGeometry(archShape, {
        steps: 1,
        depth: 2 * w * 0.92,
        bevelEnabled: true,
        bevelThickness: 0.2,
        bevelSize: 0.2,
        bevelSegments: 2,
        curveSegments: 28,
      });
      archGeom.rotateX(Math.PI * 0.5);
      archGeom.translate(0, w * 0.92, legHalf);
      uHolder.add(new THREE.Mesh(archGeom, matSteel));
    }

    if (m.orientation === 'sideways') {
      uHolder.rotation.y = -Math.PI * 0.5;
    } else if (m.orientation === 'polar') {
      uHolder.rotation.x = Math.PI * 0.5;
    }

    group.add(uHolder);
  }

  group.position.set(item.center3D[0], item.center3D[1], item.center3D[2]);
  group.rotation.y = item.yawRad;

  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = !xrayMode;
      mesh.receiveShadow = !xrayMode;
      mesh.renderOrder = xrayMode ? 3 : 0;
    }
  });

  return group;
}

function buildTubeBufferGeometry(data: AnimatedTubeMeshData3D): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
  geom.setAttribute('aArcU', new THREE.BufferAttribute(data.arcU, 1));
  geom.setAttribute('aPhase', new THREE.BufferAttribute(data.phaseOffsets, 1));
  geom.setIndex(new THREE.BufferAttribute(data.indices, 1));
  geom.computeBoundingSphere();
  return geom;
}

function createAnimatedFlowTubeMaterial(
  pulsesPerCurve: number,
  opacity = 1.0
): THREE.ShaderMaterial {
  const isTransparent = opacity < 0.98;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPulses: { value: pulsesPerCurve },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      attribute vec3 color;
      attribute float aArcU;
      attribute float aPhase;

      varying vec3 vColor;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vArcU;
      varying float vPhase;

      void main() {
        vColor = color;
        vArcU = aArcU;
        vPhase = aPhase;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uPulses;
      uniform float uOpacity;

      varying vec3 vColor;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying float vArcU;
      varying float vPhase;

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewDir);
        vec3 L1 = normalize(vec3(0.55, 0.72, 0.42));
        vec3 L2 = normalize(vec3(-0.48, -0.35, 0.65));

        float diff1 = max(0.0, dot(N, L1));
        float diff2 = max(0.0, dot(N, L2));
        float hemi = 0.42 + 0.58 * (0.5 + 0.5 * N.y);

        vec3 H = normalize(L1 + V);
        float spec = pow(max(0.0, dot(N, H)), 28.0) * 0.38;
        float rim = pow(1.0 - max(0.0, dot(N, V)), 2.4) * 0.26;

        float wavePhase = 6.2831853 * (vArcU * uPulses - uTime + vPhase);
        float carrier = 0.56 + 0.44 * (0.5 + 0.5 * cos(wavePhase));
        float crest = pow(0.5 + 0.5 * cos(wavePhase), 7.0);

        vec3 shaded = vColor * (0.34 * hemi + 0.62 * diff1 + 0.24 * diff2) * carrier;
        vec3 pulseGlow = (vColor * 0.85 + vec3(0.42, 0.48, 0.55)) * crest * 0.95;
        vec3 finalRgb = shaded + pulseGlow + vec3(spec) + vColor * rim;

        gl_FragColor = vec4(finalRgb, uOpacity);
      }
    `,
    transparent: isTransparent,
    depthWrite: true,
    side: THREE.FrontSide,
  });
}

function createHyperboloidShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      attribute float aAxial;
      varying float vAxial;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vAxial = aAxial;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying float vAxial;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        vec3 N = normalize(vNormalView);
        vec3 V = normalize(vViewDir);
        float fresnel = pow(1.0 - abs(dot(N, V)), 1.75);

        float absY = abs(vAxial);
        float edgeFade = 1.0 - smoothstep(0.68, 1.0, absY);
        float waistFocus = exp(-absY * 3.1);

        float centripetal = pow(0.5 + 0.5 * cos(6.2831853 * (absY * 2.6 + uTime * 0.75)), 6.0);

        vec3 northTint = vec3(0.92, 0.42, 0.68);
        vec3 southTint = vec3(0.36, 0.58, 0.98);
        vec3 waistTint = vec3(0.75, 0.95, 1.0);

        vec3 poleColor = mix(southTint, northTint, 0.5 + 0.5 * vAxial);
        vec3 col = mix(poleColor, waistTint, waistFocus * 0.72 + centripetal * 0.35);

        float alpha = edgeFade * (0.065 + 0.15 * fresnel + 0.13 * waistFocus + 0.095 * centripetal);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.42));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function createInertialDiskShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      attribute float aRadial;
      varying float vRadial;

      void main() {
        vRadial = aRadial;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying float vRadial;

      void main() {
        float outerFade = 1.0 - smoothstep(0.52, 1.0, vRadial);
        float innerRim = exp(-vRadial * 5.5);
        float standingRing = pow(0.5 + 0.5 * cos(6.2831853 * (vRadial * 4.0 - uTime * 0.45)), 5.0);

        vec3 col = mix(vec3(0.16, 0.88, 0.68), vec3(0.98, 0.88, 0.42), innerRim * 0.75 + standingRing * 0.25);
        float alpha = outerFade * (0.07 + 0.22 * innerRim + 0.08 * standingRing);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.36));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

function advanceInstancedDartsOnCurves(
  instMesh: THREE.InstancedMesh,
  curves: SampledFlowCurve3D[],
  maxInstances: number,
  flowPhase: number,
  dartScaleMm: number
): void {
  if (curves.length === 0) {
    instMesh.count = 0;
    return;
  }

  const dartsPerCurve = curves.length <= Math.floor(maxInstances / 2) ? 2 : 1;
  let cursor = 0;

  for (let cIdx = 0; cIdx < curves.length && cursor < maxInstances; cIdx++) {
    const curve = curves[cIdx];
    const nPts = curve.pointCount;
    if (nPts < 3) continue;

    for (let d = 0; d < dartsPerCurve && cursor < maxInstances; d++) {
      let u = (flowPhase + curve.phaseOffset + d / dartsPerCurve) % 1.0;
      if (u < 0) u += 1.0;

      const fIdx = u * (nPts - 1);
      const i0 = Math.min(nPts - 2, Math.floor(fIdx));
      const t = fIdx - i0;
      const i1 = i0 + 1;

      const px = curve.points[i0 * 3] + (curve.points[i1 * 3] - curve.points[i0 * 3]) * t;
      const py = curve.points[i0 * 3 + 1] + (curve.points[i1 * 3 + 1] - curve.points[i0 * 3 + 1]) * t;
      const pz = curve.points[i0 * 3 + 2] + (curve.points[i1 * 3 + 2] - curve.points[i0 * 3 + 2]) * t;

      const tx = curve.tangents[i0 * 3] + (curve.tangents[i1 * 3] - curve.tangents[i0 * 3]) * t;
      const ty = curve.tangents[i0 * 3 + 1] + (curve.tangents[i1 * 3 + 1] - curve.tangents[i0 * 3 + 1]) * t;
      const tz = curve.tangents[i0 * 3 + 2] + (curve.tangents[i1 * 3 + 2] - curve.tangents[i0 * 3 + 2]) * t;

      _vPos.set(px, py, pz);
      _vTan.set(tx, ty, tz);
      if (_vTan.lengthSq() < 1e-8) {
        _vTan.set(0, 1, 0);
      } else {
        _vTan.normalize();
      }

      _quat.setFromUnitVectors(_vForwardZ, _vTan);

      let endFade = 1.0;
      if (!curve.closed) {
        endFade = Math.min(u / 0.1, (1.0 - u) / 0.1, 1.0);
      }
      const s = Math.max(0.001, dartScaleMm * Math.max(0, endFade));
      _vScale.set(s * 0.9, s * 0.9, s * 1.55);

      _mat4.compose(_vPos, _quat, _vScale);
      instMesh.setMatrixAt(cursor, _mat4);

      _color.setRGB(
        Math.min(1, curve.baseColor[0] * 0.7 + 0.35),
        Math.min(1, curve.baseColor[1] * 0.7 + 0.35),
        Math.min(1, curve.baseColor[2] * 0.7 + 0.35)
      );
      instMesh.setColorAt(cursor, _color);
      cursor++;
    }
  }

  instMesh.count = cursor;
  instMesh.instanceMatrix.needsUpdate = true;
  if (instMesh.instanceColor) {
    instMesh.instanceColor.needsUpdate = true;
  }
}

export function MagneticOrbitals3DWorkspace({
  sharedMagnets,
  onOpenOnFerrocellTable,
}: MagneticOrbitals3DWorkspaceProps) {
  const initialSaved = useMemo(() => {
    const raw = loadPersistedState<PersistedOrbitals3DState>(STORAGE_KEYS.orbitals3d);
    if (!raw || raw.schemaVersion !== PERSISTED_SCHEMA_VERSION) {
      return raw?.sourceId
        ? ({ sourceId: resolveValidSourceId(raw.sourceId) } as PersistedOrbitals3DState)
        : null;
    }
    return raw;
  }, []);

  const initialSourceId = resolveValidSourceId(initialSaved?.sourceId);
  const initialBookPreset = BOOK_FIGURE_PRESETS.find((p) => p.id === initialSourceId);
  const initialPhysPreset = TOROIDAL_3D_PRESETS.find((p) => p.id === initialSourceId);

  const [sourceId, setSourceId] = useState<string>(() => initialSourceId);

  const [primaryMode, setPrimaryMode] = useState<Field3DPrimaryMode>(
    () => initialSaved?.primaryMode ?? 'hall_probe'
  );
  const [detectionMode, setDetectionMode] = useState<OrbitalDetectionMode>(() => {
    const saved = initialSaved?.detectionMode;
    if (
      saved === 'table_vertical' ||
      saved === 'horizontal_x' ||
      saved === 'horizontal_z' ||
      saved === 'radial_p' ||
      saved === 'intrinsic_3d' ||
      saved === 'azimuthal_phi'
    ) {
      return saved;
    }
    if (initialBookPreset) return initialBookPreset.wandMode;
    if (initialPhysPreset?.recommendedDetection) return initialPhysPreset.recommendedDetection;
    return 'table_vertical';
  });
  const [centripetalGeometry, setCentripetalGeometry] = useState<CentripetalScanGeometry>(() => {
    const saved = initialSaved?.centripetalGeometry;
    if (
      saved === 'spherical_center' ||
      saved === 'multicenter_dipole' ||
      saved === 'planar_ct_board'
    ) {
      return saved;
    }
    return 'spherical_center';
  });
  const [sensorResponse, setSensorResponse] = useState<HallSensorResponseMode>(() => {
    const saved = initialSaved?.sensorResponse;
    if (saved === 'linear_or_reset' || saved === 'bipolar_latch_sweep') {
      return saved;
    }
    return initialBookPreset?.sensorResponse ?? 'linear_or_reset';
  });
  const [tiltDeg, setTiltDeg] = useState<number>(() =>
    typeof initialSaved?.tiltDeg === 'number'
      ? Math.max(-90, Math.min(90, initialSaved.tiltDeg))
      : initialBookPreset?.tiltDeg ?? 0
  );

  const [hopfionWinding, setHopfionWinding] = useState<HopfionWindingPreset>(
    () => initialSaved?.hopfionWinding ?? '1_1'
  );
  const [hopfionShells, setHopfionShells] = useState<1 | 2 | 3>(
    () => initialSaved?.hopfionShells ?? 3
  );
  const [swirlStrength, setSwirlStrength] = useState<number>(() =>
    typeof initialSaved?.swirlStrength === 'number'
      ? Math.max(0, Math.min(1.5, initialSaved.swirlStrength))
      : initialSourceId === 'skewed_ring_12'
        ? 0
        : 0.58
  );
  const [chiralitySign, setChiralitySign] = useState<1 | -1>(
    () => (initialSaved?.chiralitySign === -1 ? -1 : 1)
  );
  const [motionPlaying, setMotionPlaying] = useState<boolean>(
    () => initialSaved?.motionPlaying ?? true
  );

  const [showHyperboloid, setShowHyperboloid] = useState<boolean>(
    () => initialSaved?.showHyperboloid ?? false
  );
  const [showInertialDisk, setShowInertialDisk] = useState<boolean>(
    () => initialSaved?.showInertialDisk ?? false
  );
  const [showEdgeCurrents, setShowEdgeCurrents] = useState<boolean>(
    () => initialSaved?.showEdgeCurrents ?? false
  );
  const [showStreamlines, setShowStreamlines] = useState<boolean>(
    () => initialSaved?.showStreamlines ?? false
  );
  const [showVortexOverlayInHall, setShowVortexOverlayInHall] = useState<boolean>(
    () => initialSaved?.showVortexOverlayInHall ?? false
  );
  const [xrayMagnets, setXrayMagnets] = useState<boolean>(
    () => initialSaved?.xrayMagnets ?? false
  );

  const [pairGapDeltaMm, setPairGapDeltaMm] = useState<number>(() =>
    typeof initialSaved?.pairGapDeltaMm === 'number'
      ? Math.max(-16, Math.min(36, initialSaved.pairGapDeltaMm))
      : 0
  );
  const [pairPolarityMode, setPairPolarityMode] = useState<'preset' | 'attract' | 'repel'>(
    () => initialSaved?.pairPolarityMode ?? 'preset'
  );

  const [displayStyle, setDisplayStyle] = useState<OrbitalDisplayStyle>(() => {
    const saved = initialSaved?.displayStyle;
    if (
      saved === 'shells_and_slices' ||
      saved === 'shells_only' ||
      saved === 'tomography_only'
    ) {
      return saved;
    }
    return 'shells_and_slices';
  });

  const [thresholdGauss, setThresholdGauss] = useState<number>(() =>
    typeof initialSaved?.thresholdGauss === 'number'
      ? Math.max(6, Math.min(160, initialSaved.thresholdGauss))
      : initialBookPreset?.thresholdGauss ?? initialPhysPreset?.recommendedThresholdGauss ?? 30
  );
  const [shellOpacity, setShellOpacity] = useState<number>(() =>
    typeof initialSaved?.shellOpacity === 'number'
      ? Math.max(0.15, Math.min(0.88, initialSaved.shellOpacity))
      : 0.45
  );

  const [scannerMode, setScannerMode] = useState<ScannerPlateMode>(() => {
    const saved = initialSaved?.scannerMode;
    if (
      saved === 'off' ||
      saved === 'hall_board' ||
      saved === 'green_film' ||
      saved === 'ferrocell_lens'
    ) {
      return saved;
    }
    return 'off';
  });
  const [scannerAxis, setScannerAxis] = useState<ScannerPlaneAxis>(() => {
    const saved = initialSaved?.scannerAxis;
    return saved === 'x' || saved === 'y' || saved === 'z' ? saved : 'z';
  });
  const [scannerOffsetMm, setScannerOffsetMm] = useState<number>(() =>
    typeof initialSaved?.scannerOffsetMm === 'number'
      ? Math.max(-80, Math.min(80, initialSaved.scannerOffsetMm))
      : 0
  );
  const [scannerLighting, setScannerLighting] = useState<ScannerLightingMode>(() =>
    initialSaved?.scannerLighting === 'tricolor' ? 'tricolor' : 'white'
  );

  const [activeCameraPreset, setActiveCameraPreset] = useState<CameraViewPreset>('iso');
  const [isSliding, setIsSliding] = useState<boolean>(false);
  const [isPairSliding, setIsPairSliding] = useState<boolean>(false);
  const slideTimerRef = useRef<number | null>(null);
  const pairSlideTimerRef = useRef<number | null>(null);

  const pulseSliding = useCallback(() => {
    setIsSliding(true);
    if (slideTimerRef.current !== null) {
      window.clearTimeout(slideTimerRef.current);
    }
    slideTimerRef.current = window.setTimeout(() => {
      setIsSliding(false);
    }, 170);
  }, []);

  const pulsePairSliding = useCallback(() => {
    pulseSliding();
    setIsPairSliding(true);
    if (pairSlideTimerRef.current !== null) {
      window.clearTimeout(pairSlideTimerRef.current);
    }
    pairSlideTimerRef.current = window.setTimeout(() => {
      setIsPairSliding(false);
    }, 180);
  }, [pulseSliding]);

  useEffect(() => {
    savePersistedState<PersistedOrbitals3DState>(STORAGE_KEYS.orbitals3d, {
      schemaVersion: PERSISTED_SCHEMA_VERSION,
      sourceId,
      primaryMode,
      detectionMode,
      centripetalGeometry,
      sensorResponse,
      tiltDeg,
      hopfionWinding,
      hopfionShells,
      swirlStrength,
      chiralitySign,
      motionPlaying,
      showHyperboloid,
      showInertialDisk,
      showEdgeCurrents,
      showStreamlines,
      showVortexOverlayInHall,
      xrayMagnets,
      pairGapDeltaMm,
      pairPolarityMode,
      displayStyle,
      thresholdGauss,
      shellOpacity,
      scannerMode,
      scannerAxis,
      scannerOffsetMm,
      scannerLighting,
    });
  }, [
    sourceId,
    primaryMode,
    detectionMode,
    centripetalGeometry,
    sensorResponse,
    tiltDeg,
    hopfionWinding,
    hopfionShells,
    swirlStrength,
    chiralitySign,
    motionPlaying,
    showHyperboloid,
    showInertialDisk,
    showEdgeCurrents,
    showStreamlines,
    showVortexOverlayInHall,
    xrayMagnets,
    pairGapDeltaMm,
    pairPolarityMode,
    displayStyle,
    thresholdGauss,
    shellOpacity,
    scannerMode,
    scannerAxis,
    scannerOffsetMm,
    scannerLighting,
  ]);

  const liveTableMagnets = useMemo<FerroMagnet[]>(() => {
    if (sharedMagnets && sharedMagnets.length > 0) {
      return sharedMagnets;
    }
    const snap = loadPersistedState<PersistedFerrocellSnapshot>(STORAGE_KEYS.ferrocell);
    if (snap && Array.isArray(snap.magnets) && snap.magnets.length > 0) {
      return snap.magnets;
    }
    return FERRO_EXPERIMENT_PRESETS[0].magnets;
  }, [sharedMagnets]);

  const activePhysicalPreset = useMemo(
    () => TOROIDAL_3D_PRESETS.find((p) => p.id === sourceId) ?? null,
    [sourceId]
  );

  const activeBookPreset = useMemo(
    () => BOOK_FIGURE_PRESETS.find((p) => p.id === sourceId) ?? null,
    [sourceId]
  );

  const presetDefaultPairPolarity = useMemo<'attract' | 'repel'>(() => {
    if (activePhysicalPreset?.defaultPolarityMode) {
      return activePhysicalPreset.defaultPolarityMode;
    }
    if (activeBookPreset?.defaultPolarityMode) {
      return activeBookPreset.defaultPolarityMode;
    }
    return 'attract';
  }, [activePhysicalPreset, activeBookPreset]);

  const baseMagnets = useMemo<FerroMagnet[]>(() => {
    const raw =
      sourceId === 'live_table'
        ? liveTableMagnets
        : activePhysicalPreset
          ? activePhysicalPreset.magnets
          : activeBookPreset
            ? activeBookPreset.magnets
            : TOROIDAL_3D_PRESETS[0].magnets;

    if (raw.length === 2 && (pairGapDeltaMm !== 0 || pairPolarityMode !== 'preset')) {
      return applyMultiMagnetVariation(raw, pairGapDeltaMm, pairPolarityMode);
    }
    return raw;
  }, [
    sourceId,
    liveTableMagnets,
    activePhysicalPreset,
    activeBookPreset,
    pairGapDeltaMm,
    pairPolarityMode,
  ]);

  const handleSelectSource = (nextId: string) => {
    const prevId = sourceId;
    setSourceId(nextId);
    setPairGapDeltaMm(0);
    setPairPolarityMode('preset');

    if (nextId === 'skewed_ring_12') {
      setSwirlStrength(0);
    } else if (prevId === 'skewed_ring_12' && swirlStrength === 0) {
      setSwirlStrength(0.58);
    }

    const phys = TOROIDAL_3D_PRESETS.find((p) => p.id === nextId);
    if (phys) {
      setThresholdGauss(phys.recommendedThresholdGauss);
      setDetectionMode(phys.recommendedDetection ?? 'table_vertical');
      setSensorResponse('linear_or_reset');
      setTiltDeg(0);
      return;
    }

    const book = BOOK_FIGURE_PRESETS.find((p) => p.id === nextId);
    if (book) {
      setThresholdGauss(book.thresholdGauss);
      setDetectionMode(book.wandMode);
      setSensorResponse(book.sensorResponse ?? 'linear_or_reset');
      setTiltDeg(book.tiltDeg);
      return;
    }

    if (nextId === 'live_table') {
      setTiltDeg(0);
    }
  };

  const handleSelectPrimaryMode = (nextMode: Field3DPrimaryMode) => {
    setPrimaryMode(nextMode);
    if (nextMode !== 'hall_probe' && !showHyperboloid && !showInertialDisk && !showEdgeCurrents) {
      setShowHyperboloid(true);
      setShowInertialDisk(true);
      setShowEdgeCurrents(true);
    }
  };

  const isOrbitalMode = primaryMode === 'hall_probe';
  const showMainFlowTubes = !isOrbitalMode || showVortexOverlayInHall;
  const effectiveDetectionMode: OrbitalDetectionMode = detectionMode;
  const effectiveTiltDeg = isOrbitalMode ? tiltDeg : 0;
  const effectiveSensorResponse: HallSensorResponseMode = sensorResponse;
  const hasAnimatedElements =
    showMainFlowTubes || showHyperboloid || showInertialDisk || showEdgeCurrents;
  const effectiveFlowMotion = motionPlaying && hasAnimatedElements;

  const handleTransferToFerrocellTable = useCallback(() => {
    if (!onOpenOnFerrocellTable) return;
    const applyEdgeOnTilt = Math.abs(effectiveTiltDeg) >= 30 && Math.abs(effectiveTiltDeg) <= 60;
    const transferred = baseMagnets.map((m) => ({
      ...m,
      edgeOn:
        applyEdgeOnTilt && (m.shape === 'cube' || m.shape === 'cuboid') ? true : m.edgeOn,
    }));
    onOpenOnFerrocellTable(transferred);
  }, [onOpenOnFerrocellTable, baseMagnets, effectiveTiltDeg]);

  // Objętość pola magnetostatycznego 3D zależna wyłącznie od układu brył (suwaki progu, pochylenia i przekroju działają natychmiastowo bez przeliczania wokseli)
  const volumeGridDim = isPairSliding ? 32 : 44;
  const fieldVolume = useMemo(() => {
    const halfExt = estimateOrbitalDomainHalfExtentMm(baseMagnets, 14);
    return computeOrbitalFieldVolume3D(baseMagnets, {
      dim: volumeGridDim,
      halfExtentMm: halfExt,
    });
  }, [baseMagnets, volumeGridDim]);

  // Ilościowa weryfikacja cyrkulacji obwodowej w kanale pierścienia oraz w otwartym powietrzu
  const chiralityReport = useMemo(() => {
    const primaryAnchor = detectConjugateFieldTopology3D(fieldVolume)[0];
    return evaluateIntrinsicFieldChirality(fieldVolume, primaryAnchor);
  }, [fieldVolume]);

  // Ciągłe linie przepływu magnetostatycznego N -> S
  const streamlinesData = useMemo(() => {
    if (!showStreamlines) return null;
    return extractMagneticStreamlines3D(fieldVolume);
  }, [fieldVolume, showStreamlines]);

  // Układ ruchomych rurek 3D (Wir toroidalny lub Hopfion — dostępny także jako opcjonalna warstwa porównawcza w Orbitalach)
  const mainFlowSystem = useMemo(() => {
    if (!showMainFlowTubes) return null;
    if (primaryMode === 'hopfion') {
      return generateHopfionFibrationSystem3D(fieldVolume, {
        winding: hopfionWinding,
        chiralitySign,
        nestedShellCount: hopfionShells,
        tubeRadiusScale: FIXED_LINE_THICKNESS_SCALE,
      });
    }
    return extractToroidalVortexSystem3D(fieldVolume, {
      swirlStrength,
      chiralitySign,
      tubeRadiusScale: FIXED_LINE_THICKNESS_SCALE * (isOrbitalMode ? 0.82 : 1.0),
    });
  }, [
    fieldVolume,
    showMainFlowTubes,
    primaryMode,
    isOrbitalMode,
    hopfionWinding,
    hopfionShells,
    swirlStrength,
    chiralitySign,
  ]);

  // Geometria sprzężona: hiperboloida jednopowłokowa, dysk równikowy i prądy krawędziowe Distintiego
  const needConjugate = showHyperboloid || showInertialDisk || showEdgeCurrents;
  const conjugateGeometry = useMemo(() => {
    if (!needConjugate) return null;
    return extractHyperboloidAndInertialGeometry3D(fieldVolume, {
      chiralitySign,
      tubeRadiusScale: FIXED_LINE_THICKNESS_SCALE,
    });
  }, [fieldVolume, needConjugate, chiralitySign]);

  // Geometria Orbitali Magnetycznych 3D
  const hallGeometry = useMemo(() => {
    if (!isOrbitalMode) {
      return null;
    }
    const wantPlates = displayStyle === 'tomography_only';
    const wantContours = displayStyle !== 'shells_only';
    return extractOrbitalGeometry3D(fieldVolume, {
      detectionMode: effectiveDetectionMode,
      centripetalGeometry,
      sensorResponse: effectiveSensorResponse,
      thresholdGauss,
      tiltDeg: effectiveTiltDeg,
      sliceCount: isSliding ? 13 : wantPlates ? 19 : 17,
      includeTomographyContours: wantContours,
      includeTomographyPlates: wantPlates,
    });
  }, [
    fieldVolume,
    isOrbitalMode,
    effectiveDetectionMode,
    centripetalGeometry,
    effectiveSensorResponse,
    displayStyle,
    thresholdGauss,
    effectiveTiltDeg,
    isSliding,
  ]);

  // Ruchoma tablica przekroju 2D w przestrzeni 3D (Tablica dynamiczna Halla Salcuniego / Zielona folia Distintiego / Soczewka Ferrocell)
  const scannerTextureData = useMemo(() => {
    if (scannerMode === 'off') return null;
    const scalarBuf = hallGeometry
      ? hallGeometry.scalarField
      : projectVolumeToScalarField(
          fieldVolume,
          effectiveDetectionMode,
          0,
          45,
          effectiveTiltDeg,
          {
            centripetalGeometry,
            sensorResponse: effectiveSensorResponse,
            latchOperateGauss: thresholdGauss,
          }
        ).scalarField;
    return computeScannerSliceTextureRGBA(fieldVolume, scalarBuf, {
      mode: scannerMode,
      axis: scannerAxis,
      offsetMm: scannerOffsetMm,
      lightingMode: scannerLighting,
      thresholdGauss,
      texSize: isSliding ? 128 : 192,
    });
  }, [
    scannerMode,
    scannerAxis,
    scannerOffsetMm,
    scannerLighting,
    thresholdGauss,
    isSliding,
    fieldVolume,
    hallGeometry,
    effectiveDetectionMode,
    centripetalGeometry,
    effectiveSensorResponse,
    effectiveTiltDeg,
  ]);

  // Refy kontenera WebGL i węzłów sceny Three.js
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const syncLoopStateRef = useRef<(() => void) | null>(null);
  const cameraTargetPresetRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    lookAt: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(108, 76, 128),
    lookAt: new THREE.Vector3(0, 0, 0),
  });

  const motionPlayingRef = useRef<boolean>(effectiveFlowMotion);
  motionPlayingRef.current = effectiveFlowMotion;
  const domainHalfExtentRef = useRef<number>(fieldVolume.halfExtentMm);
  domainHalfExtentRef.current = fieldVolume.halfExtentMm;

  const mainFlowCurvesRef = useRef<SampledFlowCurve3D[]>([]);
  const edgeFlowCurvesRef = useRef<SampledFlowCurve3D[]>([]);
  const showEdgeCurrentsRef = useRef<boolean>(showEdgeCurrents);
  showEdgeCurrentsRef.current = showEdgeCurrents;

  const sceneNodesRef = useRef<{
    tiltedAssemblyGroup: THREE.Group;
    magnetsGroup: THREE.Group;
    streamlinesGroup: THREE.Group;
    mainTubesGroup: THREE.Group;
    hyperboloidGroup: THREE.Group;
    inertialDiskGroup: THREE.Group;
    edgeCurrentGroup: THREE.Group;
    hallOverlayGroup: THREE.Group;
    scannerSliceGroup: THREE.Group;
    mainDartsMesh: THREE.InstancedMesh;
    edgeDartsMesh: THREE.InstancedMesh;
    tableGridGroup: THREE.Group;
    contactShadowMesh: THREE.Mesh;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    animatedMaterials: Set<THREE.ShaderMaterial>;
    maxAnisotropy: number;
  } | null>(null);

  // Jednorazowa inicjalizacja WebGLRenderer, oświetlenia studyjnego i pętli software-WebGL
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const initW = Math.max(320, mountEl.clientWidth || 860);
    const initH = Math.max(280, mountEl.clientHeight || 580);
    renderer.setSize(initW, initH, false);
    renderer.domElement.className = 'w-full h-full block outline-none';
    mountEl.innerHTML = '';
    mountEl.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

    const scene = new THREE.Scene();
    const bgHex = 0x040814;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.00145);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 1.0, 1400);
    camera.position.set(106, 74, 126);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 32;
    controls.maxDistance = 520;
    controls.maxPolarAngle = Math.PI * 0.96;

    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff3db, 1.9);
    keyLight.position.set(95, 145, 110);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 20;
      keyLight.shadow.camera.far = 420;
      const d = 110;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.95);
    rimLight.position.set(-110, 55, -115);
    scene.add(rimLight);

    const underFill = new THREE.DirectionalLight(0xfda4af, 0.4);
    underFill.position.set(20, -110, 45);
    scene.add(underFill);

    const tableGridGroup = new THREE.Group();
    const gridHelper = new THREE.GridHelper(220, 22, 0x1e3a5f, 0x0f1c33);
    const gridMats = Array.isArray(gridHelper.material)
      ? gridHelper.material
      : [gridHelper.material];
    gridMats.forEach((gm) => {
      gm.transparent = true;
      gm.opacity = 0.36;
      gm.depthWrite = false;
    });
    tableGridGroup.add(gridHelper);

    const ringDiscGeom = new THREE.RingGeometry(58, 59.2, 72);
    ringDiscGeom.rotateX(-Math.PI * 0.5);
    const ringDiscMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const ringDiscMesh = new THREE.Mesh(ringDiscGeom, ringDiscMat);
    ringDiscMesh.position.y = 0.04;
    tableGridGroup.add(ringDiscMesh);
    scene.add(tableGridGroup);

    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
      grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
      grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.26)');
      grad.addColorStop(1, 'rgba(2, 6, 23, 0.0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const shadowTex = new THREE.CanvasTexture(shadowCanvas);
    const contactShadowGeom = new THREE.PlaneGeometry(110, 110);
    contactShadowGeom.rotateX(-Math.PI * 0.5);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const contactShadowMesh = new THREE.Mesh(contactShadowGeom, contactShadowMat);
    contactShadowMesh.position.y = 0.02;
    scene.add(contactShadowMesh);

    const tiltedAssemblyGroup = new THREE.Group();
    const magnetsGroup = new THREE.Group();
    const streamlinesGroup = new THREE.Group();
    const mainTubesGroup = new THREE.Group();
    const hyperboloidGroup = new THREE.Group();
    const inertialDiskGroup = new THREE.Group();
    const edgeCurrentGroup = new THREE.Group();
    const hallOverlayGroup = new THREE.Group();
    const scannerSliceGroup = new THREE.Group();

    const dartGeom = new THREE.ConeGeometry(0.72, 2.6, 10);
    dartGeom.rotateX(Math.PI * 0.5);
    const dartMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.32,
      emissive: 0x1e293b,
      emissiveIntensity: 0.45,
    });
    const mainDartsMesh = new THREE.InstancedMesh(dartGeom, dartMat, MAX_MAIN_DARTS);
    mainDartsMesh.frustumCulled = false;
    mainDartsMesh.count = 0;
    mainDartsMesh.renderOrder = 1;

    const edgeDartMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      metalness: 0.38,
      emissive: 0x332408,
      emissiveIntensity: 0.5,
    });
    const edgeDartsMesh = new THREE.InstancedMesh(dartGeom, edgeDartMat, MAX_EDGE_DARTS);
    edgeDartsMesh.frustumCulled = false;
    edgeDartsMesh.count = 0;
    edgeDartsMesh.renderOrder = 1;

    tiltedAssemblyGroup.add(
      magnetsGroup,
      streamlinesGroup,
      mainTubesGroup,
      mainDartsMesh,
      edgeCurrentGroup,
      edgeDartsMesh,
      hyperboloidGroup,
      inertialDiskGroup,
      hallOverlayGroup,
      scannerSliceGroup
    );
    scene.add(tiltedAssemblyGroup);

    const animatedMaterials = new Set<THREE.ShaderMaterial>();

    sceneNodesRef.current = {
      tiltedAssemblyGroup,
      magnetsGroup,
      streamlinesGroup,
      mainTubesGroup,
      hyperboloidGroup,
      inertialDiskGroup,
      edgeCurrentGroup,
      hallOverlayGroup,
      scannerSliceGroup,
      mainDartsMesh,
      edgeDartsMesh,
      tableGridGroup,
      contactShadowMesh,
      camera,
      controls,
      animatedMaterials,
      maxAnisotropy,
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let disposed = false;
    let rafId = 0;
    let timeoutId = 0;
    let loopActive = false;
    let renderBusy = false;
    let renderDirty = false;
    let simPhase = 0;
    let lastClockMs = performance.now();

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            timeoutId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            timeoutId = window.setTimeout(cb, 80);
          }
        };
        timeoutId = window.setTimeout(poll, 5);
      } else {
        timeoutId = window.setTimeout(cb, 80);
      }
    }

    function updateSceneForFrame(dtSec: number, advanceMotion: boolean) {
      if (advanceMotion) {
        simPhase += dtSec * 0.42;
      }

      animatedMaterials.forEach((mat) => {
        mat.uniforms.uTime.value = simPhase;
      });

      const dartBaseScale =
        Math.max(0.2, Math.min(0.46, domainHalfExtentRef.current * 0.0046)) *
        FIXED_LINE_THICKNESS_SCALE;
      advanceInstancedDartsOnCurves(
        mainDartsMesh,
        mainFlowCurvesRef.current,
        MAX_MAIN_DARTS,
        simPhase * 0.34,
        dartBaseScale
      );

      if (showEdgeCurrentsRef.current) {
        advanceInstancedDartsOnCurves(
          edgeDartsMesh,
          edgeFlowCurvesRef.current,
          MAX_EDGE_DARTS,
          simPhase * 0.45,
          dartBaseScale * 0.86
        );
      } else {
        edgeDartsMesh.count = 0;
      }

      const preset = cameraTargetPresetRef.current;
      let cameraStillMoving = false;
      if (preset.active) {
        const alpha = isSoftwareGl ? 1 : 1 - Math.exp(-9.5 * Math.max(0.016, dtSec));
        camera.position.lerp(preset.pos, alpha);
        controls.target.lerp(preset.lookAt, alpha);
        if (
          camera.position.distanceTo(preset.pos) < 0.35 &&
          controls.target.distanceTo(preset.lookAt) < 0.2
        ) {
          camera.position.copy(preset.pos);
          controls.target.copy(preset.lookAt);
          preset.active = false;
        } else {
          cameraStillMoving = true;
        }
      }

      const dampingChanged = controls.update();
      return cameraStillMoving || (controls.enableDamping && dampingChanged);
    }

    function continuousTick() {
      if (disposed || !motionPlayingRef.current) {
        loopActive = false;
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.1, Math.max(0.001, (now - lastClockMs) * 0.001));
      lastClockMs = now;

      updateSceneForFrame(dt, true);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(continuousTick);
      } else {
        rafId = window.requestAnimationFrame(continuousTick);
      }
    }

    function requestRender() {
      if (disposed) return;
      if (motionPlayingRef.current) {
        if (!loopActive) {
          loopActive = true;
          lastClockMs = performance.now();
          rafId = window.requestAnimationFrame(continuousTick);
        }
        return;
      }

      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      rafId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.08, Math.max(0.01, (now - lastClockMs) * 0.001));
        lastClockMs = now;

        const keepAnimating = updateSceneForFrame(dt, false);
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || keepAnimating) {
            requestRender();
          }
        };
        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    }

    function syncLoopState() {
      if (disposed) return;
      if (motionPlayingRef.current) {
        if (!loopActive) {
          window.cancelAnimationFrame(rafId);
          window.clearTimeout(timeoutId);
          renderBusy = false;
          loopActive = true;
          lastClockMs = performance.now();
          rafId = window.requestAnimationFrame(continuousTick);
        }
      } else {
        if (loopActive) {
          loopActive = false;
          window.cancelAnimationFrame(rafId);
          window.clearTimeout(timeoutId);
        }
        requestRender();
      }
    }

    requestRenderRef.current = requestRender;
    syncLoopStateRef.current = syncLoopState;

    const handleControlStart = () => {
      cameraTargetPresetRef.current.active = false;
    };
    const handleControlChange = () => {
      if (!motionPlayingRef.current) {
        requestRender();
      }
    };
    controls.addEventListener('start', handleControlStart);
    controls.addEventListener('change', handleControlChange);

    let resizeRafId = 0;
    let lastResizeW = initW;
    let lastResizeH = initH;
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry || disposed) return;
      const w = Math.max(240, Math.floor(entry.contentRect.width));
      const h = Math.max(220, Math.floor(entry.contentRect.height));
      if (w === lastResizeW && h === lastResizeH) return;
      lastResizeW = w;
      lastResizeH = h;
      if (resizeRafId) {
        window.cancelAnimationFrame(resizeRafId);
      }
      resizeRafId = window.requestAnimationFrame(() => {
        resizeRafId = 0;
        if (disposed) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        requestRender();
      });
    });
    resizeObserver.observe(mountEl);

    syncLoopState();

    return () => {
      disposed = true;
      loopActive = false;
      requestRenderRef.current = null;
      syncLoopStateRef.current = null;
      sceneNodesRef.current = null;
      window.cancelAnimationFrame(rafId);
      if (resizeRafId) {
        window.cancelAnimationFrame(resizeRafId);
      }
      window.clearTimeout(timeoutId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlStart);
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);

      disposeObject3DTree(tiltedAssemblyGroup);
      disposeObject3DTree(tableGridGroup);
      dartGeom.dispose();
      dartMat.dispose();
      edgeDartMat.dispose();
      contactShadowGeom.dispose();
      contactShadowMat.dispose();
      shadowTex.dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    syncLoopStateRef.current?.();
  }, [effectiveFlowMotion]);

  useEffect(() => {
    const nodes = sceneNodesRef.current;
    if (!nodes) return;
    nodes.tiltedAssemblyGroup.rotation.z = -(effectiveTiltDeg * Math.PI) / 180;
    requestRenderRef.current?.();
  }, [effectiveTiltDeg]);

  // Aktualizacja brył magnesów 3D oraz wysokości stołu
  useEffect(() => {
    const nodes = sceneNodesRef.current;
    if (!nodes) return;

    disposeObject3DTree(nodes.magnetsGroup);
    nodes.magnetsGroup.clear();

    let minY = -6;
    for (const placement of fieldVolume.sceneMagnets) {
      const mGroup = buildCompositeMagnetGroup3D(placement, xrayMagnets);
      nodes.magnetsGroup.add(mGroup);
      const halfSpan = Math.max(
        placement.localHalfFerro[0],
        placement.localHalfFerro[1],
        placement.localHalfFerro[2]
      );
      const radialReach = Math.hypot(placement.center3D[0], placement.center3D[1]) + halfSpan;
      if (-radialReach < minY) minY = -radialReach;
    }

    const floorY = Math.min(-fieldVolume.halfExtentMm * 0.78, minY - 12);
    nodes.tableGridGroup.position.y = floorY;
    nodes.contactShadowMesh.position.y = floorY + 0.03;
    const shadowScale = (fieldVolume.halfExtentMm * 1.45) / 55;
    nodes.contactShadowMesh.scale.set(shadowScale, 1, shadowScale);

    requestRenderRef.current?.();
  }, [fieldVolume, xrayMagnets]);

  // Aktualizacja ciągłych linii pola magnetostatycznego N -> S
  useEffect(() => {
    const nodes = sceneNodesRef.current;
    if (!nodes) return;

    disposeObject3DTree(nodes.streamlinesGroup);
    nodes.streamlinesGroup.clear();

    if (streamlinesData && streamlinesData.segmentCount > 0) {
      const sGeom = new THREE.BufferGeometry();
      sGeom.setAttribute('position', new THREE.BufferAttribute(streamlinesData.positions, 3));
      sGeom.setAttribute('color', new THREE.BufferAttribute(streamlinesData.colors, 3));
      const sMat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      });
      const sLines = new THREE.LineSegments(sGeom, sMat);
      sLines.renderOrder = 2;
      nodes.streamlinesGroup.add(sLines);
    }

    requestRenderRef.current?.();
  }, [streamlinesData]);

  // Aktualizacja ruchomych rurek (Wir toroidalny / Hopfion)
  useEffect(() => {
    const nodes = sceneNodesRef.current;
    if (!nodes) return;

    nodes.mainTubesGroup.traverse((child) => {
      const mat = (child as THREE.Mesh).material;
      if (mat instanceof THREE.ShaderMaterial) {
        nodes.animatedMaterials.delete(mat);
      }
    });
    disposeObject3DTree(nodes.mainTubesGroup);
    nodes.mainTubesGroup.clear();

    if (mainFlowSystem && mainFlowSystem.tubeMesh.vertexCount > 0) {
      const geom = buildTubeBufferGeometry(mainFlowSystem.tubeMesh);
      const tubeOpacity = isOrbitalMode ? 0.72 : 1.0;
      const mat = createAnimatedFlowTubeMaterial(mainFlowSystem.pulsesPerCurve, tubeOpacity);
      nodes.animatedMaterials.add(mat);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.renderOrder = 1;
      nodes.mainTubesGroup.add(mesh);
      mainFlowCurvesRef.current = mainFlowSystem.flowCurves;
    } else {
      mainFlowCurvesRef.current = [];
      nodes.mainDartsMesh.count = 0;
    }

    requestRenderRef.current?.();
  }, [mainFlowSystem, isOrbitalMode]);

  // Aktualizacja geometrii sprzężonej (Hiperboloida, Dysk równika, Prądy krawędziowe Distintiego)
  useEffect(() => {
    const nodes = sceneNodesRef.current;
    if (!nodes) return;

    for (const grp of [
      nodes.hyperboloidGroup,
      nodes.inertialDiskGroup,
      nodes.edgeCurrentGroup,
    ]) {
      grp.traverse((child) => {
        const mat = (child as THREE.Mesh).material;
        if (mat instanceof THREE.ShaderMaterial) {
          nodes.animatedMaterials.delete(mat);
        }
      });
      disposeObject3DTree(grp);
      grp.clear();
    }

    if (conjugateGeometry) {
      if (conjugateGeometry.hyperboloidSurface.vertexCount > 0) {
        const hGeom = new THREE.BufferGeometry();
        hGeom.setAttribute(
          'position',
          new THREE.BufferAttribute(conjugateGeometry.hyperboloidSurface.positions, 3)
        );
        hGeom.setAttribute(
          'normal',
          new THREE.BufferAttribute(conjugateGeometry.hyperboloidSurface.normals, 3)
        );
        hGeom.setAttribute(
          'aAxial',
          new THREE.BufferAttribute(conjugateGeometry.hyperboloidSurface.axialParam, 1)
        );
        hGeom.setIndex(
          new THREE.BufferAttribute(conjugateGeometry.hyperboloidSurface.indices, 1)
        );
        hGeom.computeBoundingSphere();

        const hMat = createHyperboloidShaderMaterial();
        nodes.animatedMaterials.add(hMat);
        const hMesh = new THREE.Mesh(hGeom, hMat);
        hMesh.renderOrder = 2;
        nodes.hyperboloidGroup.add(hMesh);
      }

      if (conjugateGeometry.hyperboloidRulings.segmentCount > 0) {
        const rGeom = new THREE.BufferGeometry();
        rGeom.setAttribute(
          'position',
          new THREE.BufferAttribute(conjugateGeometry.hyperboloidRulings.positions, 3)
        );
        rGeom.setAttribute(
          'color',
          new THREE.BufferAttribute(conjugateGeometry.hyperboloidRulings.colors, 3)
        );
        const rMat = new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
        });
        const rLines = new THREE.LineSegments(rGeom, rMat);
        rLines.renderOrder = 2;
        nodes.hyperboloidGroup.add(rLines);
      }

      if (conjugateGeometry.inertialDisks.vertexCount > 0) {
        const dGeom = new THREE.BufferGeometry();
        dGeom.setAttribute(
          'position',
          new THREE.BufferAttribute(conjugateGeometry.inertialDisks.positions, 3)
        );
        dGeom.setAttribute(
          'normal',
          new THREE.BufferAttribute(conjugateGeometry.inertialDisks.normals, 3)
        );
        dGeom.setAttribute(
          'aRadial',
          new THREE.BufferAttribute(conjugateGeometry.inertialDisks.radialParam, 1)
        );
        dGeom.setIndex(
          new THREE.BufferAttribute(conjugateGeometry.inertialDisks.indices, 1)
        );
        dGeom.computeBoundingSphere();

        const dMat = createInertialDiskShaderMaterial();
        nodes.animatedMaterials.add(dMat);
        const dMesh = new THREE.Mesh(dGeom, dMat);
        dMesh.renderOrder = 2;
        nodes.inertialDiskGroup.add(dMesh);
      }

      if (conjugateGeometry.edgeCurrentSystem.tubeMesh.vertexCount > 0) {
        const eGeom = buildTubeBufferGeometry(conjugateGeometry.edgeCurrentSystem.tubeMesh);
        const eMat = createAnimatedFlowTubeMaterial(
          conjugateGeometry.edgeCurrentSystem.pulsesPerCurve,
          1.0
        );
        nodes.animatedMaterials.add(eMat);
        const eMesh = new THREE.Mesh(eGeom, eMat);
        eMesh.renderOrder = 1;
        nodes.edgeCurrentGroup.add(eMesh);
      }

      edgeFlowCurvesRef.current = conjugateGeometry.edgeCurrentSystem.flowCurves;
    } else {
      edgeFlowCurvesRef.current = [];
      nodes.edgeDartsMesh.count = 0;
    }

    nodes.hyperboloidGroup.visible = showHyperboloid;
    nodes.inertialDiskGroup.visible = showInertialDisk;
    nodes.edgeCurrentGroup.visible = showEdgeCurrents;
    nodes.edgeDartsMesh.visible = showEdgeCurrents;

    requestRenderRef.current?.();
  }, [conjugateGeometry, showHyperboloid, showInertialDisk, showEdgeCurrents]);

  // Aktualizacja tomografii Orbitali Magnetycznych Salcuniego
  useEffect(() => {
    const nodes = sceneNodesRef.current;
    if (!nodes) return;

    disposeObject3DTree(nodes.hallOverlayGroup);
    nodes.hallOverlayGroup.clear();

    if (isOrbitalMode && hallGeometry) {
      const showSmoothShells = displayStyle !== 'tomography_only';
      const showPlates = displayStyle === 'tomography_only';
      const showContours = displayStyle !== 'shells_only';

      const addPolarityVisuals = (
        shellData: {
          positions: Float32Array;
          normals: Float32Array;
          indices: Uint32Array;
          vertexCount: number;
        },
        platesData: {
          positions: Float32Array;
          normals: Float32Array;
          indices: Uint32Array;
          vertexCount: number;
        },
        sliceSegs: Float32Array,
        colorHex: number,
        emissiveHex: number,
        orderOffset: number
      ) => {
        if (showSmoothShells && shellData.vertexCount > 0) {
          const geom = new THREE.BufferGeometry();
          geom.setAttribute('position', new THREE.BufferAttribute(shellData.positions, 3));
          geom.setAttribute('normal', new THREE.BufferAttribute(shellData.normals, 3));
          geom.setIndex(new THREE.BufferAttribute(shellData.indices, 1));
          geom.computeBoundingSphere();

          const mat = new THREE.MeshPhysicalMaterial({
            color: colorHex,
            emissive: emissiveHex,
            emissiveIntensity: 0.16,
            roughness: 0.22,
            metalness: 0.05,
            clearcoat: 0.65,
            transparent: true,
            opacity: shellOpacity,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const shellMesh = new THREE.Mesh(geom, mat);
          shellMesh.renderOrder = 4 + orderOffset;
          nodes.hallOverlayGroup.add(shellMesh);
        }

        if (showPlates && platesData.vertexCount > 0) {
          const pGeom = new THREE.BufferGeometry();
          pGeom.setAttribute('position', new THREE.BufferAttribute(platesData.positions, 3));
          pGeom.setAttribute('normal', new THREE.BufferAttribute(platesData.normals, 3));
          pGeom.setIndex(new THREE.BufferAttribute(platesData.indices, 1));
          pGeom.computeBoundingSphere();

          const pMat = new THREE.MeshBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity: Math.min(0.88, shellOpacity * 1.15),
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          const plateMesh = new THREE.Mesh(pGeom, pMat);
          plateMesh.renderOrder = 4 + orderOffset;
          nodes.hallOverlayGroup.add(plateMesh);
        }

        if (showContours && sliceSegs.length >= 6) {
          const lGeom = new THREE.BufferGeometry();
          lGeom.setAttribute('position', new THREE.BufferAttribute(sliceSegs, 3));
          const lMat = new THREE.LineBasicMaterial({
            color: 0xf8fafc,
            transparent: true,
            opacity: showPlates ? 0.82 : 0.56,
            depthWrite: false,
          });
          const lines = new THREE.LineSegments(lGeom, lMat);
          lines.renderOrder = 6 + orderOffset;
          nodes.hallOverlayGroup.add(lines);
        }
      };

      addPolarityVisuals(
        hallGeometry.negativeMesh,
        hallGeometry.negativeTomographyPlates,
        hallGeometry.negativeSliceSegments,
        0x2563eb,
        0x1e40af,
        0
      );
      addPolarityVisuals(
        hallGeometry.positiveMesh,
        hallGeometry.positiveTomographyPlates,
        hallGeometry.positiveSliceSegments,
        0xef4444,
        0x991b1b,
        1
      );
    }

    requestRenderRef.current?.();
  }, [isOrbitalMode, hallGeometry, displayStyle, shellOpacity]);

  // Aktualizacja ruchomej tablicy przekroju 2D w przestrzeni 3D (Tablica dynamiczna Halla / Zielona folia / Soczewka)
  useEffect(() => {
    const nodes = sceneNodesRef.current;
    if (!nodes) return;

    disposeObject3DTree(nodes.scannerSliceGroup);
    nodes.scannerSliceGroup.clear();

    if (scannerTextureData && scannerMode !== 'off') {
      const span = 2 * fieldVolume.halfExtentMm;
      const clampedOffset = Math.max(
        -fieldVolume.halfExtentMm * 0.94,
        Math.min(fieldVolume.halfExtentMm * 0.94, scannerOffsetMm)
      );

      const tex = new THREE.DataTexture(
        scannerTextureData.rgba,
        scannerTextureData.size,
        scannerTextureData.size,
        THREE.RGBAFormat
      );
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = nodes.maxAnisotropy;
      tex.needsUpdate = true;

      const planeGeom = new THREE.PlaneGeometry(span, span);
      const planeMat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });

      const holder = new THREE.Group();
      const planeMesh = new THREE.Mesh(planeGeom, planeMat);
      planeMesh.renderOrder = 8;
      holder.add(planeMesh);

      if (scannerMode !== 'ferrocell_lens') {
        const frameEdges = new THREE.EdgesGeometry(planeGeom);
        const frameMat = new THREE.LineBasicMaterial({
          color: scannerMode === 'green_film' ? 0x4ade80 : 0x7dd3fc,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
        });
        const frameLines = new THREE.LineSegments(frameEdges, frameMat);
        frameLines.renderOrder = 9;
        holder.add(frameLines);
      }

      if (scannerAxis === 'y') {
        holder.rotation.x = Math.PI * 0.5;
        holder.position.set(0, clampedOffset, 0);
      } else if (scannerAxis === 'x') {
        holder.rotation.y = -Math.PI * 0.5;
        holder.position.set(clampedOffset, 0, 0);
      } else {
        holder.position.set(0, 0, clampedOffset);
      }

      nodes.scannerSliceGroup.add(holder);
    }

    requestRenderRef.current?.();
  }, [scannerTextureData, scannerMode, scannerAxis, scannerOffsetMm, fieldVolume.halfExtentMm]);

  const handleSelectCameraView = useCallback(
    (view: CameraViewPreset) => {
      setActiveCameraPreset(view);
      const dist = Math.max(96, fieldVolume.halfExtentMm * 2.3);
      const target = cameraTargetPresetRef.current;
      target.lookAt.set(0, 0, 0);

      if (view === 'front') {
        target.pos.set(0, dist * 0.14, dist * 1.15);
      } else if (view === 'top') {
        target.pos.set(0, dist * 1.22, 0.01);
      } else if (view === 'side') {
        target.pos.set(dist * 1.15, dist * 0.14, 0);
      } else {
        target.pos.set(dist * 0.82, dist * 0.58, dist * 0.92);
      }
      target.active = true;
      requestRenderRef.current?.();
    },
    [fieldVolume.halfExtentMm]
  );

  useEffect(() => {
    handleSelectCameraView(activeCameraPreset);
  }, [sourceId, fieldVolume.halfExtentMm, activeCameraPreset, handleSelectCameraView]);

  const hopfMeta = parseHopfionWinding(hopfionWinding);
  const activeSourceLabel =
    sourceId === 'live_table'
      ? 'Stół Soczewki'
      : activePhysicalPreset?.shortTitle ?? activeBookPreset?.label ?? 'Układ magnesów';

  const modeShortCaption =
    primaryMode === 'hall_probe'
      ? activeBookPreset
        ? `Rycina Salcuniego (${activeBookPreset.bookRef})`
        : 'Pole własne 3D układu'
      : primaryMode === 'toroidal_vortex'
        ? 'Wir toroidalny'
        : `Hopfion ${hopfMeta.shortLabel}`;

  const hasTwoMagnetControls = baseMagnets.length === 2;
  const maxSliceSlideMm = Math.round(fieldVolume.halfExtentMm * 0.9);

  return (
    <div
      data-mode={primaryMode}
      data-preset={sourceId}
      data-motion={effectiveFlowMotion ? 'playing' : 'paused'}
      className="w-full h-full flex flex-col lg:flex-row gap-3 p-3 overflow-hidden select-none"
    >
      {/* LEWY OBSZAR 3D — scena WebGL */}
      <div className="relative flex-1 min-h-[380px] h-full rounded-2xl border border-slate-800 bg-[#040814] overflow-hidden">
        <div
          ref={canvasMountRef}
          data-testid="orbitals-3d-canvas"
          className="w-full h-full"
        />

        <div className="pointer-events-none absolute top-3 left-4 z-10 flex items-center gap-2 text-xs text-slate-400">
          <span className="font-medium text-slate-200">{activeSourceLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{modeShortCaption}</span>
        </div>

        <div className="pointer-events-auto absolute top-3 right-3 z-10 flex items-center gap-1 rounded-xl bg-slate-950/92 border border-slate-800 p-1">
          {hasAnimatedElements && (
            <>
              <button
                type="button"
                aria-pressed={motionPlaying}
                aria-label={motionPlaying ? 'Zatrzymaj ruch pola' : 'Wznów ruch pola'}
                onClick={() => setMotionPlaying((p) => !p)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  motionPlaying
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800 border border-transparent'
                }`}
              >
                {motionPlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>{motionPlaying ? 'Ruch' : 'Pauza'}</span>
              </button>

              <div className="w-px h-4 bg-slate-800 mx-0.5" aria-hidden="true" />
            </>
          )}

          {(
            [
              { id: 'iso', label: 'Ukos' },
              { id: 'front', label: 'Przód' },
              { id: 'top', label: 'Góra' },
              { id: 'side', label: 'Bok' },
            ] as const
          ).map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => handleSelectCameraView(cam.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeCameraPreset === cam.id
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900 border border-transparent'
              }`}
            >
              {cam.label}
            </button>
          ))}

          <button
            type="button"
            aria-label="Resetuj widok kamery"
            title="Resetuj widok kamery"
            onClick={() => handleSelectCameraView('iso')}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-900 transition-colors shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* PRAWY PANEL STEROWANIA — pełny zestaw narzędzi bez uciętych funkcji i bez duplikatów */}
      <aside className="w-full lg:w-78 shrink-0 bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col gap-2.5 lg:overflow-y-auto">
        {/* 1. Wybór układu magnesów */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="orbitals-source-select"
              className="text-xs font-medium text-slate-300"
            >
              Układ magnesów
            </label>
            {onOpenOnFerrocellTable && sourceId !== 'live_table' && (
              <button
                type="button"
                onClick={handleTransferToFerrocellTable}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-300 hover:text-sky-200 transition-colors whitespace-nowrap"
              >
                <span>Na stół</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>

          <select
            id="orbitals-source-select"
            value={sourceId}
            onChange={(e) => handleSelectSource(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
          >
            <option value="live_table">Stół Soczewki (na żywo)</option>
            <optgroup label="Układy fizyczne brył">
              {TOROIDAL_3D_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.shortTitle}
                </option>
              ))}
            </optgroup>
            <optgroup label="Ryciny z książki Salcuniego">
              {BOOK_FIGURE_PRESETS.map((bp) => (
                <option key={bp.id} value={bp.id}>
                  {bp.label}
                </option>
              ))}
            </optgroup>
          </select>

          {activeBookPreset && (
            <p className="text-[11px] leading-snug text-slate-400">
              <span className="font-medium text-slate-300">{activeBookPreset.bookRef}:</span>{' '}
              {activeBookPreset.description}
            </p>
          )}

          {hasTwoMagnetControls && (
            <div className="space-y-1.5 pt-1">
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 'attract', label: 'Przyciąganie' },
                    { id: 'repel', label: 'Odpychanie' },
                  ] as const
                ).map((pol) => {
                  const effMode =
                    pairPolarityMode === 'preset' ? presetDefaultPairPolarity : pairPolarityMode;
                  const active = effMode === pol.id;
                  return (
                    <button
                      key={pol.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPairPolarityMode(pol.id)}
                      className={`py-1 px-2 rounded-lg border text-xs font-medium transition whitespace-nowrap ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {pol.label}
                    </button>
                  );
                })}
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <label htmlFor="pair-gap-slider" className="text-slate-400">
                    Odstęp pary
                  </label>
                  <span className="font-mono tabular-nums text-sky-300">
                    {pairGapDeltaMm > 0 ? `+${pairGapDeltaMm}` : pairGapDeltaMm} mm
                  </span>
                </div>
                <input
                  id="pair-gap-slider"
                  type="range"
                  min={-16}
                  max={36}
                  step={1}
                  value={pairGapDeltaMm}
                  onChange={(e) => {
                    pulsePairSliding();
                    setPairGapDeltaMm(Number(e.target.value));
                  }}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>

        {/* 2. Główny tryb pola 3D */}
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <span className="block text-xs font-medium text-slate-300">
            Tryb pola
          </span>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'hall_probe', label: 'Orbitale' },
                { id: 'toroidal_vortex', label: 'Wir' },
                { id: 'hopfion', label: 'Hopfion' },
              ] as const
            ).map((m) => {
              const active = primaryMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectPrimaryMode(m.id)}
                  className={`py-1.5 px-2 rounded-lg border text-xs font-semibold transition whitespace-nowrap ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {chiralityReport.hasIntrinsicToroidalField ? (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/35 px-2.5 py-1.5 text-[11px] leading-snug text-emerald-200 space-y-0.5">
              <div>
                Kanał pierścienia: obwodowo{' '}
                <span className="font-mono tabular-nums font-semibold">
                  {Math.round(chiralityReport.toroidalToTotalRatio * 100)}%
                </span>{' '}
                · skręt{' '}
                <span className="font-mono tabular-nums font-semibold">
                  {Math.round(chiralityReport.meanTwistAngleDeg)}°
                </span>
              </div>
              <div className="text-[10px] text-emerald-300/80">
                W otwartym powietrzu nad pierścieniem:{' '}
                <span className="font-mono tabular-nums">
                  {Math.round(chiralityReport.openAirCirculationRatio * 100)}%
                </span>
                {primaryMode === 'toroidal_vortex' &&
                  (swirlStrength <= 0.001
                    ? ' · czyste pole magnetostatyczne B'
                    : ' · aktywny dodatkowy skręt modelowy')}
              </div>
            </div>
          ) : (
            (primaryMode !== 'hall_probe' || showVortexOverlayInHall) && (
              <div className="rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-[11px] leading-snug text-slate-400 flex items-center justify-between gap-2">
                <span>
                  {primaryMode === 'toroidal_vortex' && swirlStrength <= 0.001
                    ? 'Czyste pole magnetostatyczne B (bez sztucznego skrętu)'
                    : 'Pole magnetostatyczne czysto poloidalne — widoczna nakładka modelowa'}
                </span>
                {isOrbitalMode && showVortexOverlayInHall && (
                  <button
                    type="button"
                    onClick={() => setShowVortexOverlayInHall(false)}
                    className="shrink-0 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] font-medium text-sky-300 hover:border-sky-400 hover:text-sky-200 transition"
                  >
                    Ukryj wir
                  </button>
                )}
              </div>
            )
          )}

          {/* A. Orbitale 3D — ręczna sonda Halla, charakterystyka WSH416, pochylenie i obraz tomografii */}
          {isOrbitalMode && (
            <div className="space-y-2 pt-0.5">
              <div>
                <span className="block text-xs text-slate-400 mb-1">
                  Kierunek ręcznej sondy Halla
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'table_vertical', label: 'Pion Y (góra–dół)' },
                      { id: 'horizontal_x', label: 'Poziom X (wzdłuż)' },
                      { id: 'horizontal_z', label: 'Poziom Z (poprzek)' },
                      { id: 'radial_p', label: 'Dośrodkowo 360°' },
                      { id: 'intrinsic_3d', label: 'Pole własne 3D' },
                      { id: 'azimuthal_phi', label: 'Obwodowo 360°' },
                    ] as const
                  ).map((dm) => {
                    const active = detectionMode === dm.id;
                    return (
                      <button
                        key={dm.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDetectionMode(dm.id)}
                        className={`py-1 px-1.5 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {dm.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {detectionMode === 'radial_p' && (
                <div>
                  <span className="block text-xs text-slate-400 mb-1">
                    Geometria skanu 360°
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'spherical_center', label: 'Sferyczna' },
                        { id: 'multicenter_dipole', label: 'Wieloośr.' },
                        { id: 'planar_ct_board', label: 'Płaska' },
                      ] as const
                    ).map((cg) => {
                      const active = centripetalGeometry === cg.id;
                      return (
                        <button
                          key={cg.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setCentripetalGeometry(cg.id)}
                          className={`py-1 px-1.5 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                            active
                              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {cg.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <span className="block text-xs text-slate-400 mb-1">
                  Charakterystyka czujnika Halla
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'linear_or_reset', label: 'Sonda z resetem' },
                      { id: 'bipolar_latch_sweep', label: 'Zatrzask ciągły' },
                    ] as const
                  ).map((sr) => {
                    const active = sensorResponse === sr.id;
                    return (
                      <button
                        key={sr.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSensorResponse(sr.id)}
                        className={`py-1 px-1.5 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {sr.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs text-slate-400 mb-1">
                  Obraz tomografii
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'shells_and_slices', label: 'Bryły + warstwy' },
                      { id: 'tomography_only', label: 'Przekroje' },
                      { id: 'shells_only', label: 'Gładkie' },
                    ] as const
                  ).map((ds) => {
                    const active = displayStyle === ds.id;
                    return (
                      <button
                        key={ds.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDisplayStyle(ds.id)}
                        className={`py-1 px-1.5 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {ds.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <label htmlFor="hall-tilt-slider" className="text-slate-400">
                    Kąt pochylenia
                  </label>
                  <button
                    type="button"
                    title="Kliknij, aby wyzerować kąt pochylenia na 0°"
                    onClick={() => setTiltDeg(0)}
                    className="font-mono tabular-nums text-sky-300 hover:text-sky-200 transition-colors"
                  >
                    {tiltDeg > 0 ? `+${tiltDeg}°` : `${tiltDeg}°`}
                  </button>
                </div>
                <input
                  id="hall-tilt-slider"
                  type="range"
                  min={-90}
                  max={90}
                  step={5}
                  value={tiltDeg}
                  onChange={(e) => {
                    pulseSliding();
                    setTiltDeg(Number(e.target.value));
                  }}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <label htmlFor="hall-threshold-slider" className="text-slate-400">
                    Próg odcięcia
                  </label>
                  <span className="font-mono tabular-nums text-sky-300">
                    {thresholdGauss} G
                  </span>
                </div>
                <input
                  id="hall-threshold-slider"
                  type="range"
                  min={6}
                  max={160}
                  step={2}
                  value={thresholdGauss}
                  onChange={(e) => {
                    pulseSliding();
                    setThresholdGauss(Number(e.target.value));
                  }}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <label htmlFor="hall-opacity-slider" className="text-slate-400">
                    Krycie powłoki
                  </label>
                  <span className="font-mono tabular-nums text-slate-300">
                    {Math.round(shellOpacity * 100)}%
                  </span>
                </div>
                <input
                  id="hall-opacity-slider"
                  type="range"
                  min={0.15}
                  max={0.85}
                  step={0.05}
                  value={shellOpacity}
                  onChange={(e) => setShellOpacity(Number(e.target.value))}
                  className="w-full accent-slate-400 cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* B. Wir toroidalny */}
          {primaryMode === 'toroidal_vortex' && (
            <div className="pt-0.5">
              <div className="flex items-center justify-between text-xs mb-0.5">
                <label htmlFor="vortex-swirl-slider" className="text-slate-400">
                  Dodatkowy skręt modelowy
                </label>
                <button
                  type="button"
                  title="Kliknij, aby wyzerować dodatkowy skręt (0 = czyste pole magnetostatyczne B)"
                  onClick={() => setSwirlStrength(0)}
                  className="font-mono tabular-nums text-sky-300 hover:text-sky-200 transition-colors"
                >
                  {swirlStrength.toFixed(2)}
                </button>
              </div>
              <input
                id="vortex-swirl-slider"
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={swirlStrength}
                onChange={(e) => {
                  pulseSliding();
                  setSwirlStrength(Number(e.target.value));
                }}
                className="w-full accent-sky-400 cursor-pointer"
              />
            </div>
          )}

          {/* C. Topologiczny Hopfion */}
          {primaryMode === 'hopfion' && (
            <div className="space-y-2 pt-0.5">
              <div>
                <span className="block text-xs text-slate-400 mb-1">
                  Splot włókien
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {(
                    [
                      { id: '1_1', label: '1:1' },
                      { id: '2_1', label: '2:1' },
                      { id: '1_2', label: '1:2' },
                      { id: '3_2', label: '3:2' },
                    ] as const
                  ).map((w) => {
                    const active = hopfionWinding === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setHopfionWinding(w.id)}
                        className={`py-1 rounded-lg border font-mono text-xs font-semibold transition whitespace-nowrap ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-xs text-slate-400 mb-1">
                  Torusy zagnieżdżone
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {([1, 2, 3] as const).map((cnt) => {
                    const active = hopfionShells === cnt;
                    return (
                      <button
                        key={cnt}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setHopfionShells(cnt)}
                        className={`py-1 rounded-lg border font-mono text-xs font-semibold transition ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {cnt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 3. Ruchoma tablica przekroju 2D w przestrzeni 3D (Tablica dynamiczna Halla / Zielona folia / Soczewka) */}
        <div className="pt-2 border-t border-slate-800 space-y-1.5">
          <span className="block text-xs font-medium text-slate-300">
            Tablica przekroju 2D
          </span>
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: 'off', label: 'Wył.' },
                { id: 'hall_board', label: 'Halla' },
                { id: 'green_film', label: 'Folia' },
                { id: 'ferrocell_lens', label: 'Soczewka' },
              ] as const
            ).map((sm) => {
              const active = scannerMode === sm.id;
              return (
                <button
                  key={sm.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setScannerMode(sm.id)}
                  className={`py-1 px-1.5 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {sm.label}
                </button>
              );
            })}
          </div>

          {scannerMode !== 'off' && (
            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'z', label: 'Płaszczyzna Z' },
                    { id: 'y', label: 'Poziom Y' },
                    { id: 'x', label: 'Bok X' },
                  ] as const
                ).map((ax) => {
                  const active = scannerAxis === ax.id;
                  return (
                    <button
                      key={ax.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setScannerAxis(ax.id)}
                      className={`flex-1 py-1 px-1.5 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {ax.label}
                    </button>
                  );
                })}
              </div>

              {scannerMode === 'ferrocell_lens' && (
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: 'white', label: 'Diody białe' },
                      { id: 'tricolor', label: 'Pierścień trójbarwny' },
                    ] as const
                  ).map((lm) => {
                    const active = scannerLighting === lm.id;
                    return (
                      <button
                        key={lm.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setScannerLighting(lm.id)}
                        className={`py-1 px-1.5 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                          active
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {lm.label}
                      </button>
                    );
                  })}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <label htmlFor="scanner-offset-slider" className="text-slate-400">
                    Pozycja tablicy
                  </label>
                  <button
                    type="button"
                    title="Kliknij, aby wyśrodkować tablicę na 0 mm"
                    onClick={() => setScannerOffsetMm(0)}
                    className="font-mono tabular-nums text-sky-300 hover:text-sky-200 transition-colors"
                  >
                    {scannerOffsetMm > 0 ? `+${scannerOffsetMm}` : scannerOffsetMm} mm
                  </button>
                </div>
                <input
                  id="scanner-offset-slider"
                  type="range"
                  min={-maxSliceSlideMm}
                  max={maxSliceSlideMm}
                  step={1}
                  value={Math.max(-maxSliceSlideMm, Math.min(maxSliceSlideMm, scannerOffsetMm))}
                  onChange={(e) => {
                    pulseSliding();
                    setScannerOffsetMm(Number(e.target.value));
                  }}
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>

        {/* 4. Skrętność (gdy aktywny jest ruch wirowy, hopfion lub prądy krawędziowe) */}
        {(showMainFlowTubes || showEdgeCurrents) && (
          <div className="pt-2 border-t border-slate-800">
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { sign: 1 as const, label: 'Prawoskrętny' },
                  { sign: -1 as const, label: 'Lewoskrętny' },
                ]
              ).map((ch) => {
                const active = chiralitySign === ch.sign;
                return (
                  <button
                    key={ch.sign}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setChiralitySign(ch.sign)}
                    className={`py-1 px-2 rounded-lg border text-xs font-medium transition whitespace-nowrap ${
                      active
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {ch.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. Warstwy geometryczne — dostępne we wszystkich trybach bez wycinania funkcji */}
        <div className="pt-2 border-t border-slate-800 space-y-1.5">
          <span className="block text-xs font-medium text-slate-300">
            Warstwy geometryczne
          </span>
          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              aria-pressed={showStreamlines}
              onClick={() => setShowStreamlines((v) => !v)}
              className={`py-1 px-2 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                showStreamlines
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Linie pola
            </button>

            <button
              type="button"
              aria-pressed={showHyperboloid}
              onClick={() => setShowHyperboloid((v) => !v)}
              className={`py-1 px-2 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                showHyperboloid
                  ? 'bg-violet-500/20 border-violet-400/70 text-violet-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Hiperboloida
            </button>

            <button
              type="button"
              aria-pressed={showInertialDisk}
              onClick={() => setShowInertialDisk((v) => !v)}
              className={`py-1 px-2 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                showInertialDisk
                  ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Dysk równika
            </button>

            <button
              type="button"
              aria-pressed={showEdgeCurrents}
              onClick={() => setShowEdgeCurrents((v) => !v)}
              className={`py-1 px-2 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                showEdgeCurrents
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Prądy krawędzi
            </button>

            {isOrbitalMode && (
              <button
                type="button"
                aria-pressed={showVortexOverlayInHall}
                onClick={() => setShowVortexOverlayInHall((v) => !v)}
                className={`py-1 px-2 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                  showVortexOverlayInHall
                    ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Wir w tle
              </button>
            )}

            <button
              type="button"
              aria-pressed={xrayMagnets}
              onClick={() => setXrayMagnets((v) => !v)}
              className={`${isOrbitalMode ? '' : 'col-span-2'} py-1 px-2 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                xrayMagnets
                  ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Prześwit bryły
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
