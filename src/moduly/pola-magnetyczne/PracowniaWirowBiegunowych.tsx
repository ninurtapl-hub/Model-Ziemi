import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Play, Pause, RotateCcw, ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import {
  FerroMagnet,
  FERRO_EXPERIMENT_PRESETS,
} from './fizykaSoczewki';
import {
  applyMultiMagnetVariation,
} from './orbitaleMagnetyczne3D';
import {
  VortexTwistModel,
  POLAR_VORTEX_PRESETS,
  CenteredMagnetPlacementZUp,
  PolarVortexVolumeZUp,
  PoleSpinIndicatorZUp,
  AnimatedRibbonMeshDataZUp,
  ConjugateDirectedCurveZUp,
  ConjugateDoubleVortexSystemZUp,
  computePolarVortexVolumeZUp,
  detectPoleSpinIndicatorsZUp,
  buildConjugateDoubleVortexSystemZUp,
  sampleConjugateCurveAtUInto,
  sampleConjugateVolumetricShellAtUInto,
  evalAssemblySolidSdfZUpMm,
} from './wiryBiegunowe3D';
import {
  STORAGE_KEYS,
  loadPersistedState,
  savePersistedState,
} from './zapisStanuWarsztatu';

const PERSISTED_SCHEMA_VERSION = 9;

const FIXED_TWIST_MODEL: VortexTwistModel = 'chiral_hopfion';
const FIXED_SWIRL_KAPPA = 1.05;
const FIXED_CHIRALITY_SIGN: 1 | -1 = 1;

type CageCameraPreset = 'iso' | 'top_z' | 'bottom_z' | 'side_x' | 'front_y';
type CageBackdropTheme = 'dark' | 'light';
type VortexVisualMode = 'conjugate_vortex' | 'live_stream' | 'vector_3d';

interface PersistedPolarVortexBoxState {
  schemaVersion?: number;
  spatialV3NoSlabs?: boolean;
  sourceId?: string;
  visualMode?: VortexVisualMode;
  motionPlaying?: boolean;
  pairGapDeltaMm?: number;
  pairPolarityMode?: 'preset' | 'attract' | 'repel';
  showGuideLoops?: boolean;
  showSpinRings?: boolean;
  showZeroZGrid?: boolean;
  xrayMagnets?: boolean;
  showConjNorth?: boolean;
  showConjSouth?: boolean;
  showConjFunnel?: boolean;
  showConjWaist?: boolean;
  backdropTheme?: CageBackdropTheme;
}

export interface PolarVortexBoxWorkspaceProps {
  sharedMagnets?: FerroMagnet[] | null;
  onOpenOnFerrocellTable?: (magnets: FerroMagnet[]) => void;
}

const isSoftwareGl = (() => {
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
})();

// Parametry smukłego przestrzennego strumienia ogników dwuwiru Wheelera (zero alokacji na klatkę)
const MAX_STREAM_STREAKS = 260;
const STREAM_STREAK_NODES = 12;
const STREAM_SHELL_DELTAS = [-0.12, 0.0, 0.14, 0.07] as const;

// Parametry przestrzennej żywej siatki strzałek wektora dwuwiru Wheelera (InstancedMesh, zero alokacji na klatkę)
const MAX_VECTOR_NEEDLES = 420;

// Parametry ciągłych impulsów świetlnych krążących bez końca po zamkniętych pętlach dwuwiru sprzężonego
const MAX_CONJ_PULSES = 360;
const CONJ_PULSE_NODES = 12;

// Prealokowane obiekty pomocnicze poza pętlą animacji
const _upY = new THREE.Vector3(0, 1, 0);
const _upZ = new THREE.Vector3(0, 0, 1);
const _tmpPos = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _tmpMat4 = new THREE.Matrix4();
const _tmpColor = new THREE.Color();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

const _conjSample6 = new Float64Array(6);
const _needleBack6 = new Float64Array(6);
const _needleFront6 = new Float64Array(6);
const _rgbTmp3 = new Float32Array(3);
const _conjTrailX = new Float32Array(CONJ_PULSE_NODES);
const _conjTrailY = new Float32Array(CONJ_PULSE_NODES);
const _conjTrailZ = new Float32Array(CONJ_PULSE_NODES);
const _conjTrailTx = new Float32Array(CONJ_PULSE_NODES);
const _conjTrailTy = new Float32Array(CONJ_PULSE_NODES);
const _conjTrailTz = new Float32Array(CONJ_PULSE_NODES);
const _conjTrailR = new Float32Array(CONJ_PULSE_NODES);
const _conjTrailG = new Float32Array(CONJ_PULSE_NODES);
const _conjTrailB = new Float32Array(CONJ_PULSE_NODES);

function smoothstepLocal(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function disposeObject3DTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.Sprite
    ) {
      if (obj.geometry) {
        obj.geometry.dispose();
      }
      const mat = obj.material;
      const disposeSingleMat = (m: THREE.Material) => {
        const anyMat = m as unknown as Record<string, unknown>;
        for (const key of ['map', 'alphaMap', 'emissiveMap']) {
          const tex = anyMat[key];
          if (tex instanceof THREE.Texture) {
            tex.dispose();
          }
        }
        m.dispose();
      };
      if (Array.isArray(mat)) {
        mat.forEach(disposeSingleMat);
      } else if (mat) {
        disposeSingleMat(mat);
      }
    }
  });
}

/**
 * Smukły, ostro zakończony przestrzenny grot-strzałeczka z podciętą jaskółczą piętką (zorientowany wzdłuż +Y),
 * przeznaczony do rysowania setek strzałek wektorowych jednym wywołaniem InstancedMesh bez walcowego trzonka.
 */
function createUnitArrowGeometryYUp(): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(0.0, -0.10),
    new THREE.Vector2(0.11, -0.22),
    new THREE.Vector2(0.215, -0.37),
    new THREE.Vector2(0.142, -0.05),
    new THREE.Vector2(0.072, 0.28),
    new THREE.Vector2(0.0, 0.65),
  ];
  const dart = new THREE.LatheGeometry(profile, 14);
  dart.computeVertexNormals();
  return dart;
}

function createTextLabelSprite(
  text: string,
  options: {
    color: string;
    bgColor?: string;
    borderColor?: string;
    fontSizePx?: number;
    fontWeight?: string;
    worldHeightMm: number;
    maxAnisotropy: number;
  }
): THREE.Sprite {
  const fontSize = options.fontSizePx ?? 54;
  const weight = options.fontWeight ?? '700';
  const canvas = document.createElement('canvas');
  const padX = Math.round(fontSize * 0.48);
  const padY = Math.round(fontSize * 0.34);
  const approxWidth = Math.max(96, Math.ceil(text.length * fontSize * 0.68 + padX * 2));
  const approxHeight = Math.max(76, Math.ceil(fontSize * 1.35 + padY * 2));
  canvas.width = approxWidth;
  canvas.height = approxHeight;

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (options.bgColor) {
      const r = Math.min(22, approxHeight * 0.28);
      ctx.beginPath();
      ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 8, r);
      ctx.fillStyle = options.bgColor;
      ctx.fill();
      if (options.borderColor) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = options.borderColor;
        ctx.stroke();
      }
    }
    ctx.font = `${weight} ${fontSize}px "Plus Jakarta Sans", "DM Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = options.color;
    ctx.fillText(text, canvas.width * 0.5, canvas.height * 0.53);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = options.maxAnisotropy;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });
  const sprite = new THREE.Sprite(mat);
  const aspect = canvas.width / Math.max(1, canvas.height);
  sprite.scale.set(options.worldHeightMm * aspect, options.worldHeightMm, 1);
  return sprite;
}

/**
 * Bezalokacyjny bufor gęstego, przestrzennego strumienia smug krążących po zagnieżdżonych powłokach
 * sprzężonego dwuwiru Wheelera (tryb „Strumień wiru”).
 */
interface ConjugateStreamFieldRuntime {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshBasicMaterial;
  posAttr: THREE.BufferAttribute;
  colAttr: THREE.BufferAttribute;
  positions: Float32Array;
  colors: Float32Array;
}

function createConjugateStreamFieldRuntime(): ConjugateStreamFieldRuntime {
  const vertexCount = MAX_STREAM_STREAKS * STREAM_STREAK_NODES * 2;
  const quadCount = MAX_STREAM_STREAKS * (STREAM_STREAK_NODES - 1);
  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 4);
  const indices = new Uint32Array(quadCount * 6);

  let iCur = 0;
  for (let p = 0; p < MAX_STREAM_STREAKS; p++) {
    const baseV = p * STREAM_STREAK_NODES * 2;
    for (let k = 0; k < STREAM_STREAK_NODES - 1; k++) {
      const v0 = baseV + k * 2;
      const v1 = v0 + 1;
      const v2 = v0 + 2;
      const v3 = v0 + 3;
      indices[iCur++] = v0;
      indices[iCur++] = v2;
      indices[iCur++] = v1;
      indices[iCur++] = v1;
      indices[iCur++] = v2;
      indices[iCur++] = v3;
    }
  }

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(colors, 4);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('color', colAttr);
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));

  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;

  return {
    mesh,
    geometry,
    material,
    posAttr,
    colAttr,
    positions,
    colors,
  };
}

function collapseStreamStreakSlot(
  posArr: Float32Array,
  colArr: Float32Array,
  streakIdx: number
): void {
  const baseV = streakIdx * STREAM_STREAK_NODES * 2;
  for (let k = 0; k < STREAM_STREAK_NODES; k++) {
    const pOff = (baseV + k * 2) * 3;
    posArr[pOff] = 0;
    posArr[pOff + 1] = 0;
    posArr[pOff + 2] = 0;
    posArr[pOff + 3] = 0;
    posArr[pOff + 4] = 0;
    posArr[pOff + 5] = 0;
    const cOff = (baseV + k * 2) * 4;
    colArr[cOff + 3] = 0;
    colArr[cOff + 7] = 0;
  }
}

function isConjugateCurveVisible(
  curve: ConjugateDirectedCurveZUp,
  vis: ConjugateLoopVisibility
): boolean {
  const hemiOk =
    curve.hemisphere === 'north'
      ? vis.north
      : curve.hemisphere === 'south'
        ? vis.south
        : vis.north || vis.south;
  const famOk =
    curve.family === 'polar_funnel'
      ? vis.funnel
      : curve.family === 'toroidal_waist'
        ? vis.waist
        : vis.funnel || vis.waist;
  return hemiOk && famOk && curve.pointCount >= 4;
}

/**
 * Buduje gęsty, wielopowłokowy strumień smug krążących bez końca w sprzężonym dwuwirze Wheelera:
 * złoty wyrzut odśrodkowy z obrzeży obu biegunów -> turkusowy przeciwskręt płaszcza ku strefie równowagi
 * -> rubinowe wciąganie przez oba leje hiperboloidalne do punktu zerowego.
 */
function stepAndBuildConjugateStreamGeometry(
  rt: ConjugateStreamFieldRuntime,
  curves: ConjugateDirectedCurveZUp[],
  vis: ConjugateLoopVisibility,
  halfExtentMm: number,
  phaseClock: number,
  camZUpX: number,
  camZUpY: number,
  camZUpZ: number,
  isLightTheme: boolean
): void {
  const posArr = rt.positions;
  const colArr = rt.colors;

  let visibleCount = 0;
  for (let i = 0; i < curves.length; i++) {
    if (isConjugateCurveVisible(curves[i], vis)) visibleCount++;
  }

  const streaksPerCurve =
    visibleCount > 0
      ? Math.max(2, Math.min(STREAM_SHELL_DELTAS.length, Math.floor(MAX_STREAM_STREAKS / visibleCount)))
      : 0;
  const baseHalfW = Math.max(0.16, halfExtentMm * 0.0044);
  let streakCursor = 0;

  for (let cIdx = 0; cIdx < curves.length; cIdx++) {
    const curve = curves[cIdx];
    if (!isConjugateCurveVisible(curve, vis)) continue;
    if (streakCursor >= MAX_STREAM_STREAKS) break;

    let walk = cIdx;
    let cycleLen = 1;
    while (cycleLen <= 24) {
      const nxt = curves[walk]?.nextCurveIndex;
      if (nxt === undefined || nxt === cIdx) break;
      walk = nxt;
      cycleLen++;
    }

    const baseRate =
      curve.family === 'polar_funnel'
        ? 1.08
        : curve.family === 'toroidal_waist'
          ? 0.94
          : 1.14;
    const widthMult =
      curve.family === 'polar_funnel'
        ? 1.00
        : curve.family === 'toroidal_waist'
          ? 0.92
          : 0.88;

    const targetTailMm = Math.max(3.6, halfExtentMm * 0.145);
    const tailSpanU = Math.min(
      0.155,
      Math.max(0.065, targetTailMm / Math.max(10.0, curve.totalLengthMm))
    );
    const stepU = tailSpanU / (STREAM_STREAK_NODES - 1);

    for (let sub = 0; sub < streaksPerCurve; sub++) {
      if (streakCursor >= MAX_STREAM_STREAKS) break;
      const pIdx = streakCursor++;
      const shellDelta = STREAM_SHELL_DELTAS[(sub + cIdx) % STREAM_SHELL_DELTAS.length];
      // Wewnętrzne powłoki przy rdzeniu leja przyspieszają względem szerokiego płaszcza zewnętrznego
      const shellRate = baseRate * (1.0 - shellDelta * 0.45);
      const uTotal =
        curve.phaseOffset +
        (sub + ((cIdx * 0.381966) % 1.0) * 0.35) / streaksPerCurve +
        phaseClock * shellRate;
      const wholeLaps = Math.floor(uTotal);
      const uHead = uTotal - wholeLaps;

      const hops = ((wholeLaps % cycleLen) + cycleLen) % cycleLen;
      let headCurve = curve;
      for (let h = 0; h < hops; h++) {
        headCurve = curves[headCurve.nextCurveIndex] ?? headCurve;
      }

      for (let k = 0; k < STREAM_STREAK_NODES; k++) {
        sampleConjugateVolumetricShellAtUInto(
          headCurve,
          uHead - k * stepU,
          shellDelta,
          halfExtentMm,
          curves,
          _conjSample6,
          _rgbTmp3
        );
        _conjTrailX[k] = _conjSample6[0];
        _conjTrailY[k] = _conjSample6[1];
        _conjTrailZ[k] = _conjSample6[2];
        _conjTrailTx[k] = _conjSample6[3];
        _conjTrailTy[k] = _conjSample6[4];
        _conjTrailTz[k] = _conjSample6[5];
        _conjTrailR[k] = _rgbTmp3[0];
        _conjTrailG[k] = _rgbTmp3[1];
        _conjTrailB[k] = _rgbTmp3[2];
      }

      const shellWidthGain = 1.0 + shellDelta * 0.25;
      const baseV = pIdx * STREAM_STREAK_NODES * 2;
      for (let k = 0; k < STREAM_STREAK_NODES; k++) {
        const px = _conjTrailX[k];
        const py = _conjTrailY[k];
        const pz = _conjTrailZ[k];
        const tx = _conjTrailTx[k];
        const ty = _conjTrailTy[k];
        const tz = _conjTrailTz[k];

        const vxCam = camZUpX - px;
        const vyCam = camZUpY - py;
        const vzCam = camZUpZ - pz;
        let sx = ty * vzCam - tz * vyCam;
        let sy = tz * vxCam - tx * vzCam;
        let sz = tx * vyCam - ty * vxCam;
        const sLen = Math.hypot(sx, sy, sz);
        if (sLen > 1e-6) {
          sx /= sLen;
          sy /= sLen;
          sz /= sLen;
        } else {
          sx = 1;
          sy = 0;
          sz = 0;
        }

        const uTail = k / (STREAM_STREAK_NODES - 1);
        const tailTaper = Math.pow(Math.max(0, 1 - uTail), 1.35);
        const noseProfile = k === 0 ? 0.28 : k === 1 ? 0.96 : 0.86;
        const maxC = Math.max(Math.abs(px), Math.abs(py), Math.abs(pz));
        const cageFade = 1.0 - smoothstepLocal(halfExtentMm * 0.86, halfExtentMm * 0.96, maxC);
        const halfW = baseHalfW * widthMult * shellWidthGain * noseProfile * tailTaper * cageFade;

        const headGlow = k <= 1 ? (1 - k * 0.45) * (isLightTheme ? 0.14 : 0.46) : 0;
        let rCol = _conjTrailR[k] * (1 - headGlow) + 1.0 * headGlow;
        let gCol = _conjTrailG[k] * (1 - headGlow) + 0.98 * headGlow;
        let bCol = _conjTrailB[k] * (1 - headGlow) + 1.0 * headGlow;
        if (isLightTheme) {
          rCol *= 0.84;
          gCol *= 0.84;
          bCol *= 0.84;
        }
        const alpha = (0.04 + 0.90 * tailTaper) * cageFade * (isLightTheme ? 0.94 : 0.90);

        const vIdx = baseV + k * 2;
        const pOff = vIdx * 3;
        posArr[pOff] = px - sx * halfW;
        posArr[pOff + 1] = py - sy * halfW;
        posArr[pOff + 2] = pz - sz * halfW;
        posArr[pOff + 3] = px + sx * halfW;
        posArr[pOff + 4] = py + sy * halfW;
        posArr[pOff + 5] = pz + sz * halfW;

        const cOff = vIdx * 4;
        colArr[cOff] = rCol;
        colArr[cOff + 1] = gCol;
        colArr[cOff + 2] = bCol;
        colArr[cOff + 3] = alpha;
        colArr[cOff + 4] = rCol;
        colArr[cOff + 5] = gCol;
        colArr[cOff + 6] = bCol;
        colArr[cOff + 7] = alpha;
      }
    }
  }

  while (streakCursor < MAX_STREAM_STREAKS) {
    collapseStreamStreakSlot(posArr, colArr, streakCursor++);
  }

  rt.posAttr.needsUpdate = true;
  rt.colAttr.needsUpdate = true;
}

interface ConjugateLoopVisibility {
  north: boolean;
  south: boolean;
  funnel: boolean;
  waist: boolean;
}

/**
 * Bezalokacyjny bufor ciągłych impulsów kierunkowych krążących bez końca wokół
 * w 100% zamkniętych pętli sprzężonego dwuwiru (lejów hiperboloidalnych i płaszcza toroidalnego).
 */
interface ConjugatePulseFieldRuntime {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshBasicMaterial;
  posAttr: THREE.BufferAttribute;
  colAttr: THREE.BufferAttribute;
  positions: Float32Array;
  colors: Float32Array;
}

function createConjugatePulseFieldRuntime(): ConjugatePulseFieldRuntime {
  const vertexCount = MAX_CONJ_PULSES * CONJ_PULSE_NODES * 2;
  const quadCount = MAX_CONJ_PULSES * (CONJ_PULSE_NODES - 1);
  const positions = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 4);
  const indices = new Uint32Array(quadCount * 6);

  let iCur = 0;
  for (let p = 0; p < MAX_CONJ_PULSES; p++) {
    const baseV = p * CONJ_PULSE_NODES * 2;
    for (let k = 0; k < CONJ_PULSE_NODES - 1; k++) {
      const v0 = baseV + k * 2;
      const v1 = v0 + 1;
      const v2 = v0 + 2;
      const v3 = v0 + 3;
      indices[iCur++] = v0;
      indices[iCur++] = v2;
      indices[iCur++] = v1;
      indices[iCur++] = v1;
      indices[iCur++] = v2;
      indices[iCur++] = v3;
    }
  }

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(colors, 4);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('color', colAttr);
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));

  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;

  return {
    mesh,
    geometry,
    material,
    posAttr,
    colAttr,
    positions,
    colors,
  };
}

function collapseConjugatePulseSlot(
  posArr: Float32Array,
  colArr: Float32Array,
  pulseIdx: number
): void {
  const baseV = pulseIdx * CONJ_PULSE_NODES * 2;
  for (let k = 0; k < CONJ_PULSE_NODES; k++) {
    const pOff = (baseV + k * 2) * 3;
    posArr[pOff] = 0;
    posArr[pOff + 1] = 0;
    posArr[pOff + 2] = 0;
    posArr[pOff + 3] = 0;
    posArr[pOff + 4] = 0;
    posArr[pOff + 5] = 0;
    const cOff = (baseV + k * 2) * 4;
    colArr[cOff + 3] = 0;
    colArr[cOff + 7] = 0;
  }
}

function stepAndBuildConjugatePulsesGeometry(
  rt: ConjugatePulseFieldRuntime,
  curves: ConjugateDirectedCurveZUp[],
  vis: ConjugateLoopVisibility,
  halfExtentMm: number,
  phaseClock: number,
  camZUpX: number,
  camZUpY: number,
  camZUpZ: number,
  isLightTheme: boolean
): void {
  const posArr = rt.positions;
  const colArr = rt.colors;
  const maxCurves = Math.min(curves.length, Math.floor(MAX_CONJ_PULSES / 2));
  const baseHalfW = Math.max(0.36, halfExtentMm * 0.0092);

  let pulseCursor = 0;

  for (let cIdx = 0; cIdx < maxCurves; cIdx++) {
    const curve = curves[cIdx];
    const hemiOk =
      curve.hemisphere === 'north'
        ? vis.north
        : curve.hemisphere === 'south'
          ? vis.south
          : vis.north || vis.south;
    const famOk =
      curve.family === 'polar_funnel'
        ? vis.funnel
        : curve.family === 'toroidal_waist'
          ? vis.waist
          : vis.funnel || vis.waist;

    if (!hemiOk || !famOk || curve.pointCount < 4) {
      collapseConjugatePulseSlot(posArr, colArr, pulseCursor++);
      collapseConjugatePulseSlot(posArr, colArr, pulseCursor++);
      continue;
    }

    const loopRate =
      curve.family === 'polar_funnel'
        ? 1.06
        : curve.family === 'toroidal_waist'
          ? 0.92
          : 1.12;
    const widthMult =
      curve.family === 'polar_funnel'
        ? 1.04
        : curve.family === 'toroidal_waist'
          ? 0.96
          : 0.90;

    // Długość cyklu łańcucha zwojów hipotrochoidalnych (<= 24 zwoje) dla ciągłego przejścia bez skoku
    let walk = cIdx;
    let cycleLen = 1;
    while (cycleLen <= 24) {
      const nxt = curves[walk]?.nextCurveIndex;
      if (nxt === undefined || nxt === cIdx) break;
      walk = nxt;
      cycleLen++;
    }

    const targetTailMm = Math.max(5.5, halfExtentMm * 0.22);
    const tailSpanU = Math.min(
      0.26,
      Math.max(0.10, targetTailMm / Math.max(10.0, curve.totalLengthMm))
    );
    const stepU = tailSpanU / (CONJ_PULSE_NODES - 1);

    for (let sub = 0; sub < 2; sub++) {
      const pIdx = pulseCursor++;
      const uTotal = curve.phaseOffset + sub * 0.5 + phaseClock * loopRate;
      const wholeLaps = Math.floor(uTotal);
      const uHead = uTotal - wholeLaps;

      const hops = ((wholeLaps % cycleLen) + cycleLen) % cycleLen;
      let headCurve = curve;
      for (let h = 0; h < hops; h++) {
        headCurve = curves[headCurve.nextCurveIndex] ?? headCurve;
      }

      for (let k = 0; k < CONJ_PULSE_NODES; k++) {
        const uSample = uHead - k * stepU;
        sampleConjugateCurveAtUInto(headCurve, uSample, _conjSample6, curves, _rgbTmp3);
        _conjTrailX[k] = _conjSample6[0];
        _conjTrailY[k] = _conjSample6[1];
        _conjTrailZ[k] = _conjSample6[2];
        _conjTrailTx[k] = _conjSample6[3];
        _conjTrailTy[k] = _conjSample6[4];
        _conjTrailTz[k] = _conjSample6[5];
        _conjTrailR[k] = _rgbTmp3[0];
        _conjTrailG[k] = _rgbTmp3[1];
        _conjTrailB[k] = _rgbTmp3[2];
      }

      const baseV = pIdx * CONJ_PULSE_NODES * 2;
      for (let k = 0; k < CONJ_PULSE_NODES; k++) {
        const px = _conjTrailX[k];
        const py = _conjTrailY[k];
        const pz = _conjTrailZ[k];
        const tx = _conjTrailTx[k];
        const ty = _conjTrailTy[k];
        const tz = _conjTrailTz[k];

        const vxCam = camZUpX - px;
        const vyCam = camZUpY - py;
        const vzCam = camZUpZ - pz;
        let sx = ty * vzCam - tz * vyCam;
        let sy = tz * vxCam - tx * vzCam;
        let sz = tx * vyCam - ty * vxCam;
        const sLen = Math.hypot(sx, sy, sz);
        if (sLen > 1e-6) {
          sx /= sLen;
          sy /= sLen;
          sz /= sLen;
        } else {
          sx = 1;
          sy = 0;
          sz = 0;
        }

        const uTail = k / (CONJ_PULSE_NODES - 1);
        const tailTaper = Math.pow(Math.max(0, 1 - uTail), 0.76);
        const noseProfile = k === 0 ? 0.34 : k === 1 ? 1.12 : 1.0;
        const maxC = Math.max(Math.abs(px), Math.abs(py), Math.abs(pz));
        const cageFade = 1.0 - smoothstepLocal(halfExtentMm * 0.86, halfExtentMm * 0.96, maxC);
        const halfW = baseHalfW * widthMult * noseProfile * tailTaper * cageFade;

        const headGlow = k <= 2 ? (1 - k * 0.35) * (isLightTheme ? 0.18 : 0.52) : 0;
        let rCol = _conjTrailR[k] * (1 - headGlow) + 1.0 * headGlow;
        let gCol = _conjTrailG[k] * (1 - headGlow) + 0.99 * headGlow;
        let bCol = _conjTrailB[k] * (1 - headGlow) + 0.96 * headGlow;
        if (isLightTheme) {
          rCol *= 0.84;
          gCol *= 0.84;
          bCol *= 0.84;
        }
        const alpha = (0.14 + 0.84 * tailTaper) * cageFade * (isLightTheme ? 0.96 : 0.94);

        const vIdx = baseV + k * 2;
        const pOff = vIdx * 3;
        posArr[pOff] = px - sx * halfW;
        posArr[pOff + 1] = py - sy * halfW;
        posArr[pOff + 2] = pz - sz * halfW;
        posArr[pOff + 3] = px + sx * halfW;
        posArr[pOff + 4] = py + sy * halfW;
        posArr[pOff + 5] = pz + sz * halfW;

        const cOff = vIdx * 4;
        colArr[cOff] = rCol;
        colArr[cOff + 1] = gCol;
        colArr[cOff + 2] = bCol;
        colArr[cOff + 3] = alpha;
        colArr[cOff + 4] = rCol;
        colArr[cOff + 5] = gCol;
        colArr[cOff + 6] = bCol;
        colArr[cOff + 7] = alpha;
      }
    }
  }

  while (pulseCursor < MAX_CONJ_PULSES) {
    collapseConjugatePulseSlot(posArr, colArr, pulseCursor++);
  }

  rt.posAttr.needsUpdate = true;
  rt.colAttr.needsUpdate = true;
}

/**
 * Buduje czystą przestrzenną klatkę pomiarową w układzie Z-up [-H, +H]^3 bez żadnych wypełnionych tafli:
 *   - zewnętrzny sześcian krawędziowy,
 *   - smukłe osie X, Y, Z z podziałką milimetrową wygaszone wewnątrz rdzenia magnesu,
 *   - opcjonalna (domyślnie wyłączona) cienka siatka kreślarska odniesienia Z = 0 złożona wyłącznie z linii.
 */
function buildMeasurementCageZUp(
  vol: PolarVortexVolumeZUp,
  showZeroZWireGrid: boolean,
  theme: CageBackdropTheme,
  maxAnisotropy: number
): THREE.Group {
  const root = new THREE.Group();
  const isLight = theme === 'light';
  const H = vol.halfExtentMm;

  const boxEdgeColor = isLight ? 0x94a3b8 : 0x334155;
  const minorGridColor = isLight ? 0xcbd5e1 : 0x172336;
  const majorGridColor = isLight ? 0x64748b : 0x334863;
  const midplaneBorderColor = isLight ? 0x475569 : 0x4b6382;
  const axisLineColor = isLight ? 0x475569 : 0x94a3b8;
  const tickNumberColor = isLight ? '#334155' : '#94a3b8';
  const axisLetterColor = isLight ? '#0f172a' : '#f1f5f9';

  // 1. Zewnętrzna ramka sześcianu [-H, +H]^3
  const outerBoxGeom = new THREE.BoxGeometry(H * 2, H * 2, H * 2);
  const outerEdgesGeom = new THREE.EdgesGeometry(outerBoxGeom);
  outerBoxGeom.dispose();
  const outerBoxLines = new THREE.LineSegments(
    outerEdgesGeom,
    new THREE.LineBasicMaterial({
      color: boxEdgeColor,
      transparent: true,
      opacity: isLight ? 0.74 : 0.56,
    })
  );
  root.add(outerBoxLines);

  // 2. Opcjonalna cienka siatka liniowa Z = 0 (wyłącznie odcinki kreślarskie, zero wypełnionej płaskiej tafli!)
  if (showZeroZWireGrid) {
    const gridGroup = new THREE.Group();

    const majorStep = H <= 50 ? 10 : H <= 90 ? 20 : 25;
    const minorStep = majorStep / 4;

    const minorPts: number[] = [];
    const majorPts: number[] = [];

    const stepsCount = Math.floor(H / minorStep + 1e-5);
    for (let k = -stepsCount; k <= stepsCount; k++) {
      if (k === 0) continue;
      const coord = k * minorStep;
      if (Math.abs(coord) >= H - 1e-3) continue;
      const isMajor = k % 4 === 0;
      const target = isMajor ? majorPts : minorPts;
      target.push(-H, coord, 0, H, coord, 0);
      target.push(coord, -H, 0, coord, H, 0);
    }

    if (minorPts.length > 0) {
      const minorGeom = new THREE.BufferGeometry();
      minorGeom.setAttribute('position', new THREE.Float32BufferAttribute(minorPts, 3));
      const minorLines = new THREE.LineSegments(
        minorGeom,
        new THREE.LineBasicMaterial({
          color: minorGridColor,
          transparent: true,
          opacity: isLight ? 0.55 : 0.36,
        })
      );
      gridGroup.add(minorLines);
    }

    if (majorPts.length > 0) {
      const majorGeom = new THREE.BufferGeometry();
      majorGeom.setAttribute('position', new THREE.Float32BufferAttribute(majorPts, 3));
      const majorLines = new THREE.LineSegments(
        majorGeom,
        new THREE.LineBasicMaterial({
          color: majorGridColor,
          transparent: true,
          opacity: isLight ? 0.75 : 0.58,
        })
      );
      gridGroup.add(majorLines);
    }

    const borderPts = new Float32Array([
      -H, -H, 0,  H, -H, 0,
       H, -H, 0,  H,  H, 0,
       H,  H, 0, -H,  H, 0,
      -H,  H, 0, -H, -H, 0,
    ]);
    const borderGeom = new THREE.BufferGeometry();
    borderGeom.setAttribute('position', new THREE.BufferAttribute(borderPts, 3));
    const borderLines = new THREE.LineSegments(
      borderGeom,
      new THREE.LineBasicMaterial({
        color: midplaneBorderColor,
        transparent: true,
        opacity: isLight ? 0.80 : 0.66,
      })
    );
    gridGroup.add(borderLines);
    root.add(gridGroup);
  }

  // 3. Smukłe kreślarskie osie X, Y, Z przerwane wewnątrz bryły magnesu
  const solidAxisSegs: number[] = [];
  const ghostAxisSegs: number[] = [];
  const nSub = 72;
  const span = H * 0.985;

  const collectAxisSegments = (axisIdx: 0 | 1 | 2) => {
    for (let s = 0; s < nSub; s++) {
      const c0 = -span + (2 * span * s) / nSub;
      const c1 = -span + (2 * span * (s + 1)) / nSub;
      const cm = 0.5 * (c0 + c1);
      const px = axisIdx === 0 ? cm : 0;
      const py = axisIdx === 1 ? cm : 0;
      const pz = axisIdx === 2 ? cm : 0;
      const sdf = evalAssemblySolidSdfZUpMm(px, py, pz, vol.placements);
      const target = sdf > 1.2 ? solidAxisSegs : ghostAxisSegs;
      target.push(
        axisIdx === 0 ? c0 : 0,
        axisIdx === 1 ? c0 : 0,
        axisIdx === 2 ? c0 : 0,
        axisIdx === 0 ? c1 : 0,
        axisIdx === 1 ? c1 : 0,
        axisIdx === 2 ? c1 : 0
      );
    }
  };

  collectAxisSegments(0);
  collectAxisSegments(1);
  collectAxisSegments(2);

  if (solidAxisSegs.length > 0) {
    const gSolid = new THREE.BufferGeometry();
    gSolid.setAttribute('position', new THREE.Float32BufferAttribute(solidAxisSegs, 3));
    root.add(
      new THREE.LineSegments(
        gSolid,
        new THREE.LineBasicMaterial({
          color: axisLineColor,
          transparent: true,
          opacity: isLight ? 0.92 : 0.82,
        })
      )
    );
  }
  if (ghostAxisSegs.length > 0) {
    const gGhost = new THREE.BufferGeometry();
    gGhost.setAttribute('position', new THREE.Float32BufferAttribute(ghostAxisSegs, 3));
    root.add(
      new THREE.LineSegments(
        gGhost,
        new THREE.LineBasicMaterial({
          color: axisLineColor,
          transparent: true,
          opacity: isLight ? 0.16 : 0.12,
        })
      )
    );
  }

  // Smukłe groty i litery X, Y, Z na dodatnich końcach osi
  const coneRadius = Math.max(0.55, H * 0.0145);
  const coneHeight = coneRadius * 3.1;
  const tipMat = new THREE.MeshStandardMaterial({
    color: axisLineColor,
    roughness: 0.42,
    metalness: 0.2,
  });

  const addAxisTipAndLetter = (axis: 'x' | 'y' | 'z', label: string) => {
    const tipGeom = new THREE.ConeGeometry(coneRadius, coneHeight, 16);
    const tipMesh = new THREE.Mesh(tipGeom, tipMat.clone());
    if (axis === 'x') {
      tipMesh.rotation.z = -Math.PI * 0.5;
      tipMesh.position.set(span + coneHeight * 0.35, 0, 0);
    } else if (axis === 'y') {
      tipMesh.position.set(0, span + coneHeight * 0.35, 0);
    } else {
      tipMesh.rotation.x = Math.PI * 0.5;
      tipMesh.position.set(0, 0, span + coneHeight * 0.35);
    }
    root.add(tipMesh);

    const badge = createTextLabelSprite(label, {
      color: axisLetterColor,
      fontSizePx: 70,
      fontWeight: '800',
      worldHeightMm: Math.max(4.6, H * 0.105),
      maxAnisotropy,
    });
    const labelDist = H * 1.08 + coneHeight * 0.45;
    if (axis === 'x') badge.position.set(labelDist, 0, 0);
    else if (axis === 'y') badge.position.set(0, labelDist, 0);
    else badge.position.set(0, 0, labelDist);
    root.add(badge);
  };

  addAxisTipAndLetter('x', 'X');
  addAxisTipAndLetter('y', 'Y');
  addAxisTipAndLetter('z', 'Z');
  tipMat.dispose();

  // Kreski podziałki milimetrowej i liczby na osiach X, Y, Z (poza wnętrzem magnesu)
  const tickStep = H <= 50 ? 10 : H <= 90 ? 20 : 25;
  const tickHalfLen = Math.max(0.75, H * 0.017);
  const tickPts: number[] = [];
  const labelWorldH = Math.max(2.6, H * 0.056);
  const maxTick = Math.floor((H * 0.9) / tickStep) * tickStep;

  for (let val = -maxTick; val <= maxTick; val += tickStep) {
    if (val === 0) continue;

    if (evalAssemblySolidSdfZUpMm(0, 0, val, vol.placements) > 2.0) {
      tickPts.push(-tickHalfLen, 0, val, tickHalfLen, 0, val);
      const zLbl = createTextLabelSprite(`${val}`, {
        color: tickNumberColor,
        fontSizePx: 44,
        fontWeight: '600',
        worldHeightMm: labelWorldH,
        maxAnisotropy,
      });
      zLbl.position.set(-tickHalfLen * 3.2, 0, val);
      root.add(zLbl);
    }

    if (evalAssemblySolidSdfZUpMm(val, 0, 0, vol.placements) > 2.0) {
      tickPts.push(val, -tickHalfLen, 0.04, val, tickHalfLen, 0.04);
      const xLbl = createTextLabelSprite(`${val}`, {
        color: tickNumberColor,
        fontSizePx: 42,
        fontWeight: '600',
        worldHeightMm: labelWorldH * 0.92,
        maxAnisotropy,
      });
      xLbl.position.set(val, -tickHalfLen * 3.1, 0.25);
      root.add(xLbl);
    }

    if (evalAssemblySolidSdfZUpMm(0, val, 0, vol.placements) > 2.0) {
      tickPts.push(-tickHalfLen, val, 0.04, tickHalfLen, val, 0.04);
      const yLbl = createTextLabelSprite(`${val}`, {
        color: tickNumberColor,
        fontSizePx: 42,
        fontWeight: '600',
        worldHeightMm: labelWorldH * 0.92,
        maxAnisotropy,
      });
      yLbl.position.set(-tickHalfLen * 3.1, val, 0.25);
      root.add(yLbl);
    }
  }

  if (tickPts.length > 0) {
    const tickGeom = new THREE.BufferGeometry();
    tickGeom.setAttribute('position', new THREE.Float32BufferAttribute(tickPts, 3));
    root.add(
      new THREE.LineSegments(
        tickGeom,
        new THREE.LineBasicMaterial({
          color: axisLineColor,
          transparent: true,
          opacity: 0.85,
        })
      )
    );
  }

  return root;
}

/**
 * Bezalokacyjny stan przestrzennych strzałeczek wektora („Igły wektora”):
 * każda smukła kolorowa strzałeczka sunie płynnie bezpośrednio po swojej barwnej spiralnej linii spinu Wheelera,
 * obracając grot wzdłuż zakrzywionej trajektorii (złoty odśrodkowy wyrzut spiralny, turkusowy nawrót po płaszczyźnie
 * bezwładności i rubinowy dośrodkowy lej wirowy zasysający do punktu zerowego).
 */
interface LiveConjugateNeedlesRuntime {
  instMesh: THREE.InstancedMesh;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  selfGlowUniform: { value: number };
}

function createLiveConjugateNeedlesRuntime(): LiveConjugateNeedlesRuntime {
  const arrowGeom = createUnitArrowGeometryYUp();
  const selfGlowUniform = { value: 0.56 };
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.14,
  });
  arrowMat.onBeforeCompile = (shader) => {
    shader.uniforms.uArrowSelfGlow = selfGlowUniform;
    shader.fragmentShader =
      `uniform float uArrowSelfGlow;\n` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * uArrowSelfGlow;`
      );
  };

  const inst = new THREE.InstancedMesh(arrowGeom, arrowMat, MAX_VECTOR_NEEDLES);
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const colorAttr = new THREE.InstancedBufferAttribute(
    new Float32Array(MAX_VECTOR_NEEDLES * 3),
    3
  );
  colorAttr.setUsage(THREE.DynamicDrawUsage);
  inst.instanceColor = colorAttr;
  inst.count = 0;
  inst.frustumCulled = false;
  inst.renderOrder = 7;

  return {
    instMesh: inst,
    geometry: arrowGeom,
    material: arrowMat,
    selfGlowUniform,
  };
}

function stepAndUpdateLiveConjugateNeedles(
  rt: LiveConjugateNeedlesRuntime,
  curves: ConjugateDirectedCurveZUp[],
  vis: ConjugateLoopVisibility,
  halfExtentMm: number,
  phaseClock: number,
  isLightTheme: boolean
): void {
  const inst = rt.instMesh;
  rt.selfGlowUniform.value = isLightTheme ? 0.16 : 0.56;

  let visibleCount = 0;
  for (let i = 0; i < curves.length; i++) {
    if (isConjugateCurveVisible(curves[i], vis)) visibleCount++;
  }

  if (visibleCount === 0) {
    inst.count = 0;
    return;
  }

  const needlesPerCurve = Math.max(
    3,
    Math.min(6, Math.floor(MAX_VECTOR_NEEDLES / visibleCount))
  );
  const baseLen = Math.max(2.15, halfExtentMm * 0.052);
  let cursor = 0;

  for (let cIdx = 0; cIdx < curves.length; cIdx++) {
    const curve = curves[cIdx];
    if (!isConjugateCurveVisible(curve, vis)) continue;
    if (cursor >= MAX_VECTOR_NEEDLES) break;

    let walk = cIdx;
    let cycleLen = 1;
    while (cycleLen <= 24) {
      const nxt = curves[walk]?.nextCurveIndex;
      if (nxt === undefined || nxt === cIdx) break;
      walk = nxt;
      cycleLen++;
    }

    const baseRate =
      curve.family === 'polar_funnel'
        ? 0.94
        : curve.family === 'toroidal_waist'
          ? 0.82
          : 1.0;

    for (let sub = 0; sub < needlesPerCurve; sub++) {
      if (cursor >= MAX_VECTOR_NEEDLES) break;
      const idx = cursor++;
      const uTotal =
        curve.phaseOffset +
        sub / needlesPerCurve +
        phaseClock * baseRate;
      const wholeLaps = Math.floor(uTotal);
      const uHead = uTotal - wholeLaps;

      const hops = ((wholeLaps % cycleLen) + cycleLen) % cycleLen;
      let headCurve = curve;
      for (let h = 0; h < hops; h++) {
        headCurve = curves[headCurve.nextCurveIndex] ?? headCurve;
      }

      sampleConjugateCurveAtUInto(
        headCurve,
        uHead,
        _conjSample6,
        curves,
        _rgbTmp3
      );

      // Wysmuklenie strzałeczki w wąskim oku leja i gardzieli punktu zerowego oraz wygładzenie na zakręcie po cięciwie
      const throatFactor = Math.sin(Math.PI * uHead);
      const rawX = _conjSample6[0];
      const rawY = _conjSample6[1];
      const rawZ = _conjSample6[2];
      const maxC = Math.max(Math.abs(rawX), Math.abs(rawY), Math.abs(rawZ));
      const cageFade = 1.0 - smoothstepLocal(halfExtentMm * 0.86, halfExtentMm * 0.95, maxC);
      const len = baseLen * (0.60 + 0.44 * throatFactor) * cageFade;
      const duChord = Math.min(
        0.026,
        (0.38 * Math.max(0.5, len)) / Math.max(12.0, headCurve.totalLengthMm)
      );

      sampleConjugateCurveAtUInto(headCurve, uHead - duChord, _needleBack6, curves);
      sampleConjugateCurveAtUInto(headCurve, uHead + duChord, _needleFront6, curves);

      const px = 0.24 * _needleBack6[0] + 0.52 * rawX + 0.24 * _needleFront6[0];
      const py = 0.24 * _needleBack6[1] + 0.52 * rawY + 0.24 * _needleFront6[1];
      const pz = 0.24 * _needleBack6[2] + 0.52 * rawZ + 0.24 * _needleFront6[2];
      _tmpPos.set(px, py, pz);

      const cx = _needleFront6[0] - _needleBack6[0];
      const cy = _needleFront6[1] - _needleBack6[1];
      const cz = _needleFront6[2] - _needleBack6[2];
      const cLen = Math.hypot(cx, cy, cz);
      if (cLen > 1e-5) {
        _tmpDir.set(cx / cLen, cy / cLen, cz / cLen);
      } else {
        _tmpDir.set(_conjSample6[3], _conjSample6[4], _conjSample6[5]).normalize();
      }
      _tmpQuat.setFromUnitVectors(_upY, _tmpDir);

      const widthScale = len * 0.86;
      _tmpScale.set(widthScale, len, widthScale);
      _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
      inst.setMatrixAt(idx, _tmpMat4);

      if (isLightTheme) {
        _tmpColor.setRGB(
          _rgbTmp3[0] * 0.86,
          _rgbTmp3[1] * 0.84,
          _rgbTmp3[2] * 0.86
        );
      } else {
        // Nasycona czerwień / błękit strzałeczki rozjaśnione o 22% świetlistym blaskiem dla wyraźnego kontrastu
        _tmpColor.setRGB(
          Math.min(1.0, _rgbTmp3[0] * 0.78 + 0.22),
          Math.min(1.0, _rgbTmp3[1] * 0.78 + 0.22),
          Math.min(1.0, _rgbTmp3[2] * 0.78 + 0.22)
        );
      }
      inst.setColorAt(idx, _tmpColor);
    }
  }

  inst.count = cursor;
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) {
    inst.instanceColor.needsUpdate = true;
  }
}

/**
 * Tworzy nieruchomą, wieloczęściową bryłę magnesu z wyraźnym rubinowym biegunem N,
 * szafirowym biegunem S, stalową opaską równikową oraz oznaczeniami biegunów N i S.
 */
function buildSingleMagnetGroupZUp(
  item: CenteredMagnetPlacementZUp,
  xrayMagnets: boolean,
  isLightTheme: boolean,
  showPoleBadges: boolean,
  maxAnisotropy: number
): THREE.Group {
  const m = item.magnet;
  const holder = new THREE.Group();
  holder.position.set(item.centerZUp[0], item.centerZUp[1], item.centerZUp[2]);
  holder.rotation.z = item.yawRadZUp;

  const opacity = xrayMagnets ? (isLightTheme ? 0.56 : 0.46) : 0.96;
  const isTransparent = opacity < 0.99;

  const northMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    roughness: xrayMagnets ? 0.20 : 0.30,
    metalness: xrayMagnets ? 0.10 : 0.24,
    clearcoat: 0.75,
    clearcoatRoughness: 0.16,
    transparent: isTransparent,
    opacity,
    depthWrite: !isTransparent,
    side: THREE.FrontSide,
  });

  const southMat = new THREE.MeshPhysicalMaterial({
    color: 0x2563eb,
    roughness: xrayMagnets ? 0.20 : 0.30,
    metalness: xrayMagnets ? 0.10 : 0.24,
    clearcoat: 0.75,
    clearcoatRoughness: 0.16,
    transparent: isTransparent,
    opacity,
    depthWrite: !isTransparent,
    side: THREE.FrontSide,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: isLightTheme ? 0x475569 : 0xe2e8f0,
    roughness: 0.42,
    metalness: 0.82,
    transparent: isTransparent,
    opacity: xrayMagnets ? 0.58 : 0.98,
    depthWrite: !isTransparent,
  });

  const edgeLineMat = new THREE.LineBasicMaterial({
    color: isLightTheme ? 0x1e293b : 0xf8fafc,
    transparent: true,
    opacity: xrayMagnets ? 0.52 : 0.28,
  });

  const s = m.polaritySign >= 0 ? 1 : -1;
  const posMat = s > 0 ? northMat : southMat;
  const negMat = s > 0 ? southMat : northMat;

  const addPoleBadgesLocal = (
    groupTarget: THREE.Object3D,
    posCenter: [number, number, number],
    negCenter: [number, number, number],
    badgeSizeMm: number
  ) => {
    if (!showPoleBadges) return;
    const nBadge = createTextLabelSprite(s > 0 ? 'N' : 'S', {
      color: '#ffffff',
      bgColor: s > 0 ? 'rgba(190,18,60,0.88)' : 'rgba(29,78,216,0.88)',
      borderColor: 'rgba(255,255,255,0.45)',
      fontSizePx: 48,
      fontWeight: '800',
      worldHeightMm: badgeSizeMm,
      maxAnisotropy,
    });
    nBadge.position.set(posCenter[0], posCenter[1], posCenter[2]);
    nBadge.renderOrder = 12;

    const sBadge = createTextLabelSprite(s > 0 ? 'S' : 'N', {
      color: '#ffffff',
      bgColor: s > 0 ? 'rgba(29,78,216,0.88)' : 'rgba(190,18,60,0.88)',
      borderColor: 'rgba(255,255,255,0.45)',
      fontSizePx: 48,
      fontWeight: '800',
      worldHeightMm: badgeSizeMm,
      maxAnisotropy,
    });
    sBadge.position.set(negCenter[0], negCenter[1], negCenter[2]);
    sBadge.renderOrder = 12;

    groupTarget.add(nBadge, sBadge);
  };

  const setRenderOrderRecursive = (obj: THREE.Object3D) => {
    obj.traverse((ch) => {
      if (ch instanceof THREE.Mesh || ch instanceof THREE.LineSegments || ch instanceof THREE.Line) {
        ch.renderOrder = xrayMagnets ? 8 : 2;
      }
    });
  };

  if (m.shape === 'cube' || m.shape === 'cuboid') {
    const a = m.shape === 'cube' ? Math.max(3, m.sizeMm) : Math.max(0.5, m.sizeMm);
    const b = m.shape === 'cube' ? a : Math.max(0.4, m.thicknessMm);
    const c =
      m.shape === 'cube'
        ? a
        : m.heightMm !== undefined
          ? Math.max(0.4, m.heightMm)
          : Math.max(2.5, m.thicknessMm * 0.9);

    const bodyGroup = new THREE.Group();
    if (m.edgeOn) {
      if (m.orientation === 'diametric') {
        bodyGroup.rotation.y = -Math.PI * 0.25;
      } else {
        bodyGroup.rotation.x = Math.PI * 0.25;
      }
    }

    const badgeH = Math.max(2.8, Math.min(4.2, Math.min(a, b, c) * 0.42));
    if (m.orientation === 'polar') {
      const gTop = new THREE.BoxGeometry(a * 2, b * 2, c);
      const gBot = new THREE.BoxGeometry(a * 2, b * 2, c);
      const gBand = new THREE.BoxGeometry(a * 2.015, b * 2.015, Math.max(0.2, c * 0.065));
      const mTop = new THREE.Mesh(gTop, posMat);
      mTop.position.z = c * 0.5;
      const mBot = new THREE.Mesh(gBot, negMat);
      mBot.position.z = -c * 0.5;
      const mBand = new THREE.Mesh(gBand, steelMat);
      bodyGroup.add(mTop, mBot, mBand);
      addPoleBadgesLocal(bodyGroup, [0, 0, c * 0.55], [0, 0, -c * 0.55], badgeH);
    } else if (m.orientation === 'sideways') {
      const gPos = new THREE.BoxGeometry(a, b * 2, c * 2);
      const gNeg = new THREE.BoxGeometry(a, b * 2, c * 2);
      const gBand = new THREE.BoxGeometry(Math.max(0.2, a * 0.065), b * 2.015, c * 2.015);
      const mPos = new THREE.Mesh(gPos, posMat);
      mPos.position.x = a * 0.5;
      const mNeg = new THREE.Mesh(gNeg, negMat);
      mNeg.position.x = -a * 0.5;
      const mBand = new THREE.Mesh(gBand, steelMat);
      bodyGroup.add(mPos, mNeg, mBand);
      addPoleBadgesLocal(bodyGroup, [a * 0.55, 0, 0], [-a * 0.55, 0, 0], badgeH);
    } else {
      const gPos = new THREE.BoxGeometry(a * 2, b, c * 2);
      const gNeg = new THREE.BoxGeometry(a * 2, b, c * 2);
      const gBand = new THREE.BoxGeometry(a * 2.015, Math.max(0.14, b * 0.075), c * 2.015);
      const mPos = new THREE.Mesh(gPos, posMat);
      mPos.position.y = b * 0.5;
      const mNeg = new THREE.Mesh(gNeg, negMat);
      mNeg.position.y = -b * 0.5;
      const mBand = new THREE.Mesh(gBand, steelMat);
      bodyGroup.add(mPos, mNeg, mBand);
      addPoleBadgesLocal(bodyGroup, [0, b * 0.55, 0], [0, -b * 0.55, 0], badgeH);
    }

    const fullBox = new THREE.BoxGeometry(a * 2, b * 2, c * 2);
    const boxEdges = new THREE.EdgesGeometry(fullBox);
    fullBox.dispose();
    bodyGroup.add(new THREE.LineSegments(boxEdges, edgeLineMat));

    holder.add(bodyGroup);
    setRenderOrderRecursive(holder);
    return holder;
  }

  if (m.shape === 'cylinder' || m.shape === 'ring') {
    const isRing = m.shape === 'ring';
    const rOut = Math.max(isRing ? 4 : 2, m.sizeMm);
    const rIn = isRing ? rOut * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5)) : 0;
    const L = Math.max(2, m.thicknessMm);
    const cylGroup = new THREE.Group();

    const makeAnnularExtrude = (
      phiStart: number,
      phiEnd: number,
      depthZ: number,
      zOffset: number,
      mat: THREE.Material
    ) => {
      const shape = new THREE.Shape();
      const segs = 40;
      if (!isRing) {
        if (Math.abs(phiEnd - phiStart - Math.PI * 2) < 1e-3) {
          shape.absarc(0, 0, rOut, 0, Math.PI * 2, false);
        } else {
          shape.moveTo(0, 0);
          shape.absarc(0, 0, rOut, phiStart, phiEnd, false);
          shape.closePath();
        }
      } else if (Math.abs(phiEnd - phiStart - Math.PI * 2) < 1e-3) {
        shape.absarc(0, 0, rOut, 0, Math.PI * 2, false);
        const hole = new THREE.Path();
        hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
        shape.holes.push(hole);
      } else {
        shape.moveTo(rIn * Math.cos(phiStart), rIn * Math.sin(phiStart));
        for (let i = 0; i <= segs; i++) {
          const ang = phiStart + ((phiEnd - phiStart) * i) / segs;
          shape.lineTo(rOut * Math.cos(ang), rOut * Math.sin(ang));
        }
        for (let i = segs; i >= 0; i--) {
          const ang = phiStart + ((phiEnd - phiStart) * i) / segs;
          shape.lineTo(rIn * Math.cos(ang), rIn * Math.sin(ang));
        }
        shape.closePath();
      }

      const geom = new THREE.ExtrudeGeometry(shape, {
        depth: depthZ,
        bevelEnabled: false,
        curveSegments: segs,
      });
      geom.translate(0, 0, zOffset);
      return new THREE.Mesh(geom, mat);
    };

    const badgeH = Math.max(2.9, Math.min(4.4, L * 0.44));
    if (m.orientation === 'diametric') {
      const posHalf = makeAnnularExtrude(0, Math.PI, L * 2, -L, posMat);
      const negHalf = makeAnnularExtrude(Math.PI, Math.PI * 2, L * 2, -L, negMat);
      cylGroup.add(posHalf, negHalf);
      const rMid = isRing ? 0.5 * (rIn + rOut) : rOut * 0.55;
      addPoleBadgesLocal(cylGroup, [0, rMid, 0], [0, -rMid, 0], badgeH);
    } else {
      const posHalf = makeAnnularExtrude(0, Math.PI * 2, L, 0, posMat);
      const negHalf = makeAnnularExtrude(0, Math.PI * 2, L, -L, negMat);
      const seamTorus = new THREE.Mesh(
        new THREE.TorusGeometry(rOut * 1.004, Math.max(0.16, L * 0.032), 10, 48),
        steelMat
      );
      cylGroup.add(posHalf, negHalf, seamTorus);
      if (isRing) {
        const innerSeam = new THREE.Mesh(
          new THREE.TorusGeometry(rIn * 0.996, Math.max(0.14, L * 0.03), 10, 40),
          steelMat
        );
        cylGroup.add(innerSeam);
      }
      const xBadge = isRing ? 0.5 * (rIn + rOut) : 0;
      addPoleBadgesLocal(cylGroup, [xBadge, 0, L * 0.55], [xBadge, 0, -L * 0.55], badgeH);
      if (m.orientation === 'sideways') {
        cylGroup.rotation.y = Math.PI * 0.5;
      }
    }

    const addCircleRingEdges = (radius: number, zVal: number) => {
      const pts: THREE.Vector3[] = [];
      const segs = 52;
      for (let i = 0; i <= segs; i++) {
        const a = (2 * Math.PI * i) / segs;
        pts.push(new THREE.Vector3(radius * Math.cos(a), radius * Math.sin(a), zVal));
      }
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      cylGroup.add(new THREE.Line(g, edgeLineMat.clone()));
    };
    addCircleRingEdges(rOut, L);
    addCircleRingEdges(rOut, -L);
    if (isRing) {
      addCircleRingEdges(rIn, L);
      addCircleRingEdges(rIn, -L);
    }

    holder.add(cylGroup);
    setRenderOrderRecursive(holder);
    return holder;
  }

  if (m.shape === 'sphere') {
    const R = Math.max(2, m.sizeMm);
    const sphGroup = new THREE.Group();

    const northCapGeom = new THREE.SphereGeometry(R, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const southCapGeom = new THREE.SphereGeometry(R, 36, 18, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
    const posCap = new THREE.Mesh(northCapGeom, posMat);
    const negCap = new THREE.Mesh(southCapGeom, negMat);
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(R * 1.004, Math.max(0.16, R * 0.026), 10, 48),
      steelMat
    );
    collar.rotation.x = Math.PI * 0.5;
    sphGroup.add(posCap, negCap, collar);
    addPoleBadgesLocal(sphGroup, [0, R * 0.55, 0], [0, -R * 0.55, 0], Math.max(3.0, R * 0.34));

    if (m.orientation === 'polar') {
      sphGroup.rotation.x = Math.PI * 0.5;
    } else if (m.orientation === 'sideways') {
      sphGroup.rotation.z = -Math.PI * 0.5;
    }

    holder.add(sphGroup);
    setRenderOrderRecursive(holder);
    return holder;
  }

  // Podkowa U
  const dHalfSep = Math.max(6, m.sizeMm);
  const wHalf = Math.max(2, m.thicknessMm * 0.55);
  const legHalf = Math.max(12, dHalfSep * 1.15) * 0.5;
  const uGroup = new THREE.Group();

  const legGeomPos = new THREE.BoxGeometry(wHalf * 2, legHalf * 2, wHalf * 2);
  const legGeomNeg = new THREE.BoxGeometry(wHalf * 2, legHalf * 2, wHalf * 2);
  const legPosMesh = new THREE.Mesh(legGeomPos, posMat);
  legPosMesh.position.set(dHalfSep, 0, 0);
  const legNegMesh = new THREE.Mesh(legGeomNeg, negMat);
  legNegMesh.position.set(-dHalfSep, 0, 0);
  uGroup.add(legPosMesh, legNegMesh);

  const legEdges = new THREE.EdgesGeometry(legGeomPos);
  const legEdgePos = new THREE.LineSegments(legEdges, edgeLineMat);
  legEdgePos.position.set(dHalfSep, 0, 0);
  const legEdgeNeg = new THREE.LineSegments(legEdges.clone(), edgeLineMat);
  legEdgeNeg.position.set(-dHalfSep, 0, 0);
  uGroup.add(legEdgePos, legEdgeNeg);

  addPoleBadgesLocal(
    uGroup,
    [dHalfSep, legHalf * 0.65, 0],
    [-dHalfSep, legHalf * 0.65, 0],
    Math.max(3.0, wHalf * 0.85)
  );

  if (m.hasArchYoke !== false) {
    const outerR = dHalfSep + wHalf;
    const innerR = Math.max(0.8, dHalfSep - wHalf);
    const archShape = new THREE.Shape();
    archShape.absarc(0, 0, outerR, Math.PI, Math.PI * 2, false);
    archShape.absarc(0, 0, innerR, Math.PI * 2, Math.PI, true);
    archShape.closePath();

    const archGeom = new THREE.ExtrudeGeometry(archShape, {
      depth: wHalf * 2,
      bevelEnabled: false,
      curveSegments: 32,
    });
    archGeom.translate(0, -legHalf, -wHalf);
    uGroup.add(new THREE.Mesh(archGeom, steelMat));
    uGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(archGeom, 24), edgeLineMat));
  }
  if (m.orientation === 'polar') {
    uGroup.rotation.x = Math.PI * 0.5;
  } else if (m.orientation === 'sideways') {
    uGroup.rotation.order = 'ZYX';
    uGroup.rotation.x = Math.PI;
    uGroup.rotation.z = Math.PI * 0.5;
  }

  holder.add(uGroup);
  setRenderOrderRecursive(holder);
  return holder;
}

/**
 * Buduje opcjonalne, smukłe znaczniki zwrotu wirowania nad biegunem N i pod biegunem S
 * (cienko kreślony okrąg prowadzący + 3 obracające się łukowe wskazówki obrotu).
 */
function buildPoleSpinIndicatorsGroupZUp(
  indicators: PoleSpinIndicatorZUp[],
  isLightTheme: boolean
): { group: THREE.Group; spinners: Array<{ pivot: THREE.Group; spinSign: 1 | -1 }> } {
  const group = new THREE.Group();
  const spinners: Array<{ pivot: THREE.Group; spinSign: 1 | -1 }> = [];

  for (const ind of indicators) {
    if (ind.spinSign === 0) continue;

    const hexColor =
      ind.poleKind === 'north'
        ? isLightTheme
          ? 0xe11d48
          : 0xfb7185
        : ind.poleKind === 'south'
          ? isLightTheme
            ? 0x2563eb
            : 0x60a5fa
          : isLightTheme
            ? 0x0d9488
            : 0x2dd4bf;

    const mat = new THREE.MeshStandardMaterial({
      color: hexColor,
      emissive: hexColor,
      emissiveIntensity: isLightTheme ? 0.12 : 0.36,
      roughness: 0.3,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
    });

    const holder = new THREE.Group();
    holder.position.set(ind.centerZUp[0], ind.centerZUp[1], ind.centerZUp[2]);
    const normalVec = new THREE.Vector3(
      ind.normalZUp[0],
      ind.normalZUp[1],
      ind.normalZUp[2]
    ).normalize();
    holder.quaternion.setFromUnitVectors(_upZ, normalVec);

    const R = ind.radiusMm;

    const trackPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 64; k++) {
      const a = (2 * Math.PI * k) / 64;
      trackPts.push(new THREE.Vector3(R * Math.cos(a), R * Math.sin(a), 0));
    }
    const trackLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(trackPts),
      new THREE.LineBasicMaterial({
        color: hexColor,
        transparent: true,
        opacity: isLightTheme ? 0.32 : 0.24,
      })
    );
    holder.add(trackLine);

    const pivot = new THREE.Group();
    const tubeR = Math.max(0.12, Math.min(0.24, R * 0.02));
    const arcLen = Math.PI * 0.36;

    for (let arm = 0; arm < 3; arm++) {
      const baseAngle = (arm * Math.PI * 2) / 3;
      const arcGeom = new THREE.TorusGeometry(R, tubeR, 8, 24, arcLen);
      const arcMesh = new THREE.Mesh(arcGeom, mat.clone());
      arcMesh.rotation.z = baseAngle;
      pivot.add(arcMesh);

      const tipAngle = ind.spinSign > 0 ? baseAngle + arcLen : baseAngle;
      const tx = -Math.sin(tipAngle) * ind.spinSign;
      const ty = Math.cos(tipAngle) * ind.spinSign;
      const tipPosX = R * Math.cos(tipAngle);
      const tipPosY = R * Math.sin(tipAngle);

      const coneGeom = new THREE.ConeGeometry(tubeR * 2.9, tubeR * 7.2, 12);
      const coneMesh = new THREE.Mesh(coneGeom, mat.clone());
      coneMesh.position.set(tipPosX, tipPosY, 0);
      coneMesh.quaternion.setFromUnitVectors(_upY, new THREE.Vector3(tx, ty, 0).normalize());
      pivot.add(coneMesh);
    }

    mat.dispose();
    holder.add(pivot);
    group.add(holder);
    spinners.push({ pivot, spinSign: ind.spinSign });
  }

  return { group, spinners };
}

function buildRibbonBufferMeshZUp(
  meshData: AnimatedRibbonMeshDataZUp,
  opacity: number
): THREE.Mesh | null {
  if (meshData.triangleCount <= 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(meshData.positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(meshData.normals, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(meshData.colors, 3));
  geom.setIndex(new THREE.BufferAttribute(meshData.indices, 1));
  geom.computeBoundingSphere();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.30,
    metalness: 0.08,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.renderOrder = 3;
  return mesh;
}

interface ConjugateStaticSubMeshes {
  northFunnel: THREE.Object3D | null;
  southFunnel: THREE.Object3D | null;
  northWaist: THREE.Object3D | null;
  southWaist: THREE.Object3D | null;
  couplingCore: THREE.Object3D | null;
}

function buildColoredSpinLineSegmentsZUp(
  subsetCurves: ConjugateDirectedCurveZUp[],
  isLightTheme: boolean,
  opacity: number
): THREE.LineSegments | null {
  let segCount = 0;
  for (let i = 0; i < subsetCurves.length; i++) {
    const n = subsetCurves[i].pointCount;
    if (n >= 2) segCount += n - 1;
  }
  if (segCount === 0) return null;

  const positions = new Float32Array(segCount * 6);
  const colors = new Float32Array(segCount * 6);
  const colGain = isLightTheme ? 0.78 : 1.0;
  let off = 0;

  for (let cIdx = 0; cIdx < subsetCurves.length; cIdx++) {
    const c = subsetCurves[cIdx];
    const pts = c.points;
    const cols = c.colorsRgb;
    const n = c.pointCount;
    for (let i = 0; i < n - 1; i++) {
      const i0 = i * 3;
      const i1 = (i + 1) * 3;
      positions[off] = pts[i0];
      positions[off + 1] = pts[i0 + 1];
      positions[off + 2] = pts[i0 + 2];
      positions[off + 3] = pts[i1];
      positions[off + 4] = pts[i1 + 1];
      positions[off + 5] = pts[i1 + 2];

      colors[off] = cols[i0] * colGain;
      colors[off + 1] = cols[i0 + 1] * colGain;
      colors[off + 2] = cols[i0 + 2] * colGain;
      colors[off + 3] = cols[i1] * colGain;
      colors[off + 4] = cols[i1 + 1] * colGain;
      colors[off + 5] = cols[i1 + 2] * colGain;
      off += 6;
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geom.computeBoundingSphere();

  const mat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity,
    depthWrite: false,
    toneMapped: false,
  });

  const lines = new THREE.LineSegments(geom, mat);
  lines.renderOrder = 4;
  return lines;
}

function addFulcrumPearlsToGroupZUp(
  group: THREE.Group,
  fulcrumPointsZUp: Array<[number, number, number]>,
  halfExtentMm: number,
  isLightTheme: boolean
): void {
  const coreRadius = Math.max(0.70, Math.min(1.50, halfExtentMm * 0.023));
  for (const fp of fulcrumPointsZUp) {
    const pearlGroup = new THREE.Group();
    pearlGroup.position.set(fp[0], fp[1], fp[2]);

    const coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(coreRadius, 20, 14),
      new THREE.MeshStandardMaterial({
        color: 0xf0f9ff,
        emissive: isLightTheme ? 0x0284c7 : 0x38bdf8,
        emissiveIntensity: isLightTheme ? 0.45 : 0.92,
        roughness: 0.16,
        metalness: 0.10,
      })
    );
    coreMesh.renderOrder = 9;

    const haloMesh = new THREE.Mesh(
      new THREE.SphereGeometry(coreRadius * 2.0, 20, 14),
      new THREE.MeshBasicMaterial({
        color: isLightTheme ? 0x0ea5e9 : 0x67e8f9,
        transparent: true,
        opacity: isLightTheme ? 0.24 : 0.22,
        depthWrite: false,
      })
    );
    haloMesh.renderOrder = 9;

    pearlGroup.add(coreMesh, haloMesh);
    group.add(pearlGroup);
  }
}

/**
 * Buduje ostre, nasycone kolorystycznie zakrzywione linie spinu dla trybu „Igły wektora”:
 * złote spirale odśrodkowe, turkusowe spirale nawrotu na płaszczyźnie bezwładności i rubinowe spirale leja dośrodkowego,
 * dokładnie po których suną kierunkowe strzałeczki.
 */
function buildConjugateVectorSpinLinesGroupZUp(
  conjSys: ConjugateDoubleVortexSystemZUp,
  halfExtentMm: number,
  isLightTheme: boolean
): {
  group: THREE.Group;
  subMeshes: ConjugateStaticSubMeshes;
} {
  const group = new THREE.Group();
  const nFunnelList: ConjugateDirectedCurveZUp[] = [];
  const sFunnelList: ConjugateDirectedCurveZUp[] = [];
  const nWaistList: ConjugateDirectedCurveZUp[] = [];
  const sWaistList: ConjugateDirectedCurveZUp[] = [];
  const coreList: ConjugateDirectedCurveZUp[] = [];

  for (let i = 0; i < conjSys.curves.length; i++) {
    const c = conjSys.curves[i];
    if (c.family === 'polar_funnel') {
      if (c.hemisphere === 'north') nFunnelList.push(c);
      else sFunnelList.push(c);
    } else if (c.family === 'toroidal_waist') {
      if (c.hemisphere === 'north') nWaistList.push(c);
      else sWaistList.push(c);
    } else {
      coreList.push(c);
    }
  }

  const funnelOp = isLightTheme ? 0.88 : 0.84;
  const waistOp = isLightTheme ? 0.84 : 0.80;
  const coreOp = isLightTheme ? 0.86 : 0.82;

  const northFunnel = buildColoredSpinLineSegmentsZUp(nFunnelList, isLightTheme, funnelOp);
  if (northFunnel) group.add(northFunnel);

  const southFunnel = buildColoredSpinLineSegmentsZUp(sFunnelList, isLightTheme, funnelOp);
  if (southFunnel) group.add(southFunnel);

  const northWaist = buildColoredSpinLineSegmentsZUp(nWaistList, isLightTheme, waistOp);
  if (northWaist) group.add(northWaist);

  const southWaist = buildColoredSpinLineSegmentsZUp(sWaistList, isLightTheme, waistOp);
  if (southWaist) group.add(southWaist);

  const couplingCore = buildColoredSpinLineSegmentsZUp(coreList, isLightTheme, coreOp);
  if (couplingCore) group.add(couplingCore);

  addFulcrumPearlsToGroupZUp(group, conjSys.fulcrumPointsZUp, halfExtentMm, isLightTheme);

  return {
    group,
    subMeshes: {
      northFunnel,
      southFunnel,
      northWaist,
      southWaist,
      couplingCore,
    },
  };
}

/**
 * Buduje w 100% domknięte przestrzenne włókna prowadzące sprzężonego dwuwiru (leje hiperboloidalne N i S,
 * płaszcz toroidalny z otwartym przewężeniem równowagi oraz rdzeń otworu / mosty sprzężenia)
 * wraz ze świetlistym punktem zerowym podparcia w sercu równowagi magnesu — zero płaskich tafli!
 */
function buildConjugateSystemStaticGroupZUp(
  conjSys: ConjugateDoubleVortexSystemZUp,
  halfExtentMm: number,
  isLightTheme: boolean,
  opacityScale = 1.0
): {
  group: THREE.Group;
  subMeshes: ConjugateStaticSubMeshes;
} {
  const group = new THREE.Group();

  const funnelOpacity = (isLightTheme ? 0.50 : 0.40) * opacityScale;
  const waistOpacity = (isLightTheme ? 0.44 : 0.34) * opacityScale;
  const coreOpacity = (isLightTheme ? 0.48 : 0.38) * opacityScale;

  const northFunnel = buildRibbonBufferMeshZUp(conjSys.northFunnelMesh, funnelOpacity);
  if (northFunnel) group.add(northFunnel);

  const southFunnel = buildRibbonBufferMeshZUp(conjSys.southFunnelMesh, funnelOpacity);
  if (southFunnel) group.add(southFunnel);

  const northWaist = buildRibbonBufferMeshZUp(conjSys.northWaistMesh, waistOpacity);
  if (northWaist) group.add(northWaist);

  const southWaist = buildRibbonBufferMeshZUp(conjSys.southWaistMesh, waistOpacity);
  if (southWaist) group.add(southWaist);

  const couplingCore = buildRibbonBufferMeshZUp(conjSys.couplingCoreMesh, coreOpacity);
  if (couplingCore) group.add(couplingCore);

  addFulcrumPearlsToGroupZUp(group, conjSys.fulcrumPointsZUp, halfExtentMm, isLightTheme);

  return {
    group,
    subMeshes: {
      northFunnel,
      southFunnel,
      northWaist,
      southWaist,
      couplingCore,
    },
  };
}

export function PolarVortexBoxWorkspace({
  sharedMagnets,
  onOpenOnFerrocellTable,
}: PolarVortexBoxWorkspaceProps) {
  const initialSaved = useMemo(() => {
    const raw = loadPersistedState<PersistedPolarVortexBoxState>(STORAGE_KEYS.vortexBox3d);
    return raw?.schemaVersion === PERSISTED_SCHEMA_VERSION && raw?.spatialV3NoSlabs === true
      ? raw
      : null;
  }, []);

  const [sourceId, setSourceId] = useState<string>(() => initialSaved?.sourceId ?? 'cylinder_single');
  const [visualMode, setVisualMode] = useState<VortexVisualMode>(() =>
    initialSaved?.visualMode === 'conjugate_vortex' ||
    initialSaved?.visualMode === 'live_stream' ||
    initialSaved?.visualMode === 'vector_3d'
      ? initialSaved.visualMode
      : 'conjugate_vortex'
  );
  const [motionPlaying, setMotionPlaying] = useState<boolean>(() =>
    typeof initialSaved?.motionPlaying === 'boolean' ? initialSaved.motionPlaying : true
  );
  const [pairGapDeltaMm, setPairGapDeltaMm] = useState<number>(() =>
    typeof initialSaved?.pairGapDeltaMm === 'number' && Number.isFinite(initialSaved.pairGapDeltaMm)
      ? Math.max(-16, Math.min(30, initialSaved.pairGapDeltaMm))
      : 0
  );
  const [pairPolarityMode, setPairPolarityMode] = useState<'preset' | 'attract' | 'repel'>(() =>
    initialSaved?.pairPolarityMode === 'attract' || initialSaved?.pairPolarityMode === 'repel'
      ? initialSaved.pairPolarityMode
      : 'preset'
  );
  const [isSlidingGap, setIsSlidingGap] = useState<boolean>(false);

  const [showGuideLoops, setShowGuideLoops] = useState<boolean>(() =>
    typeof initialSaved?.showGuideLoops === 'boolean' ? initialSaved.showGuideLoops : true
  );
  const [showSpinRings, setShowSpinRings] = useState<boolean>(() =>
    typeof initialSaved?.showSpinRings === 'boolean' ? initialSaved.showSpinRings : false
  );
  const [showZeroZGrid, setShowZeroZGrid] = useState<boolean>(() =>
    typeof initialSaved?.showZeroZGrid === 'boolean' ? initialSaved.showZeroZGrid : false
  );
  const [xrayMagnets, setXrayMagnets] = useState<boolean>(() =>
    typeof initialSaved?.xrayMagnets === 'boolean' ? initialSaved.xrayMagnets : true
  );
  const showConjNorth = true;
  const showConjSouth = true;
  const [showConjFunnel, setShowConjFunnel] = useState<boolean>(() =>
    typeof initialSaved?.showConjFunnel === 'boolean' ? initialSaved.showConjFunnel : true
  );
  const [showConjWaist, setShowConjWaist] = useState<boolean>(() =>
    typeof initialSaved?.showConjWaist === 'boolean' ? initialSaved.showConjWaist : true
  );
  const [backdropTheme, setBackdropTheme] = useState<CageBackdropTheme>(() =>
    initialSaved?.backdropTheme === 'light' ? 'light' : 'dark'
  );
  const [activeCamPreset, setActiveCamPreset] = useState<CageCameraPreset>('iso');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);

  useEffect(() => {
    savePersistedState<PersistedPolarVortexBoxState>(STORAGE_KEYS.vortexBox3d, {
      schemaVersion: PERSISTED_SCHEMA_VERSION,
      spatialV3NoSlabs: true,
      sourceId,
      visualMode,
      motionPlaying,
      pairGapDeltaMm,
      pairPolarityMode,
      showGuideLoops,
      showSpinRings,
      showZeroZGrid,
      xrayMagnets,
      showConjFunnel,
      showConjWaist,
      backdropTheme,
    });
  }, [
    sourceId,
    visualMode,
    motionPlaying,
    pairGapDeltaMm,
    pairPolarityMode,
    showGuideLoops,
    showSpinRings,
    showZeroZGrid,
    xrayMagnets,
    showConjFunnel,
    showConjWaist,
    backdropTheme,
  ]);

  const activeVortexPreset = useMemo(
    () => POLAR_VORTEX_PRESETS.find((p) => p.id === sourceId) ?? null,
    [sourceId]
  );

  const activeFerroPreset = useMemo(() => {
    if (!sourceId.startsWith('ferro:')) return null;
    const rawId = sourceId.slice('ferro:'.length);
    return FERRO_EXPERIMENT_PRESETS.find((p) => p.id === rawId) ?? null;
  }, [sourceId]);

  const baseMagnets = useMemo<FerroMagnet[]>(() => {
    if (sourceId === 'live_table') {
      if (sharedMagnets && sharedMagnets.length > 0) {
        return sharedMagnets;
      }
      return POLAR_VORTEX_PRESETS[2].magnets;
    }
    if (activeVortexPreset) {
      return activeVortexPreset.magnets;
    }
    if (activeFerroPreset) {
      return activeFerroPreset.magnets;
    }
    return POLAR_VORTEX_PRESETS[2].magnets;
  }, [sourceId, sharedMagnets, activeVortexPreset, activeFerroPreset]);

  const supportsPairControls = useMemo(() => baseMagnets.length === 2, [baseMagnets.length]);

  const effectiveMagnets = useMemo<FerroMagnet[]>(() => {
    if (!supportsPairControls || (pairGapDeltaMm === 0 && pairPolarityMode === 'preset')) {
      return baseMagnets;
    }
    return applyMultiMagnetVariation(baseMagnets, pairGapDeltaMm, pairPolarityMode);
  }, [baseMagnets, supportsPairControls, pairGapDeltaMm, pairPolarityMode]);

  const activeSubtitle = useMemo(() => {
    if (sourceId === 'live_table') {
      return `Bieżący układ ze stołu Soczewki (${effectiveMagnets.length} ${
        effectiveMagnets.length === 1 ? 'bryła' : effectiveMagnets.length < 5 ? 'bryły' : 'brył'
      }).`;
    }
    if (activeVortexPreset) return activeVortexPreset.subtitle;
    if (activeFerroPreset) {
      return `Układ ze stołu Soczewki (${activeFerroPreset.magnets.length} ${
        activeFerroPreset.magnets.length === 1
          ? 'bryła'
          : activeFerroPreset.magnets.length < 5
            ? 'bryły'
            : 'brył'
      }): ${activeFerroPreset.title}.`;
    }
    return '';
  }, [sourceId, effectiveMagnets.length, activeVortexPreset, activeFerroPreset]);

  const gridDim = isSlidingGap ? 31 : 43;

  const volumeZUp = useMemo(
    () => computePolarVortexVolumeZUp(effectiveMagnets, { dim: gridDim }),
    [effectiveMagnets, gridDim]
  );

  const conjugateSystem = useMemo<ConjugateDoubleVortexSystemZUp>(
    () =>
      buildConjugateDoubleVortexSystemZUp(volumeZUp, {
        twistModel: FIXED_TWIST_MODEL,
        swirlKappa: FIXED_SWIRL_KAPPA,
        chiralitySign: FIXED_CHIRALITY_SIGN,
      }),
    [volumeZUp]
  );

  const spinIndicators = useMemo<PoleSpinIndicatorZUp[]>(() => {
    if (!showSpinRings) return [];
    return detectPoleSpinIndicatorsZUp(
      volumeZUp,
      FIXED_TWIST_MODEL,
      FIXED_SWIRL_KAPPA,
      FIXED_CHIRALITY_SIGN
    );
  }, [volumeZUp, showSpinRings]);

  const handleSelectSource = useCallback((nextId: string) => {
    setSourceId(nextId);
    setPairGapDeltaMm(0);
    setPairPolarityMode('preset');
  }, []);

  // Referencje sceny przestrzennej i pętli animacji
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const cageGroupRef = useRef<THREE.Group | null>(null);
  const magnetsGroupRef = useRef<THREE.Group | null>(null);
  const conjugateStaticGroupRef = useRef<THREE.Group | null>(null);
  const spinRingsGroupRef = useRef<THREE.Group | null>(null);

  const conjStreamRuntimeRef = useRef<ConjugateStreamFieldRuntime | null>(null);
  const streamPhaseClockRef = useRef<number>(0);
  const vectorNeedlesRuntimeRef = useRef<LiveConjugateNeedlesRuntime | null>(null);
  const needlePhaseClockRef = useRef<number>(0);
  const conjPulseRuntimeRef = useRef<ConjugatePulseFieldRuntime | null>(null);
  const conjPhaseClockRef = useRef<number>(0);
  const conjSubMeshesRef = useRef<ConjugateStaticSubMeshes>({
    northFunnel: null,
    southFunnel: null,
    northWaist: null,
    southWaist: null,
    couplingCore: null,
  });
  const spinRingPivotsRef = useRef<Array<{ pivot: THREE.Group; spinSign: 1 | -1 }>>([]);

  const conjCurvesRef = useRef<ConjugateDirectedCurveZUp[]>(conjugateSystem.curves);
  conjCurvesRef.current = conjugateSystem.curves;
  const conjLoopVisRef = useRef<ConjugateLoopVisibility>({
    north: showConjNorth,
    south: showConjSouth,
    funnel: showConjFunnel,
    waist: showConjWaist,
  });
  conjLoopVisRef.current = {
    north: showConjNorth,
    south: showConjSouth,
    funnel: showConjFunnel,
    waist: showConjWaist,
  };
  const visualModeRef = useRef<VortexVisualMode>(visualMode);
  visualModeRef.current = visualMode;
  const backdropThemeRef = useRef<CageBackdropTheme>(backdropTheme);
  backdropThemeRef.current = backdropTheme;

  const motionPlayingRef = useRef<boolean>(motionPlaying);
  motionPlayingRef.current = motionPlaying;
  const halfExtentRef = useRef<number>(volumeZUp.halfExtentMm);
  halfExtentRef.current = volumeZUp.halfExtentMm;

  const camTransitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(),
    target: new THREE.Vector3(),
  });
  const requestRenderRef = useRef<() => void>(() => {});
  const prevHalfExtentForCamRef = useRef<number | null>(null);

  const computeCameraGoalForPreset = useCallback(
    (preset: CageCameraPreset, halfExtMm: number, outPos: THREE.Vector3, outTarget: THREE.Vector3) => {
      const dist = halfExtMm * 5.25;
      outTarget.set(0, 0, 0);
      if (preset === 'iso') {
        outPos.set(dist * 0.56, dist * 0.43, dist * 0.71);
      } else if (preset === 'top_z') {
        outPos.set(0, dist * 0.92, dist * 0.02);
      } else if (preset === 'bottom_z') {
        outPos.set(0, -dist * 0.92, dist * 0.02);
      } else if (preset === 'side_x') {
        outPos.set(dist * 0.92, dist * 0.03, 0.01);
      } else {
        outPos.set(0.01, dist * 0.03, dist * 0.92);
      }
    },
    []
  );

  const handleCameraPreset = useCallback(
    (preset: CageCameraPreset) => {
      setActiveCamPreset(preset);
      computeCameraGoalForPreset(preset, halfExtentRef.current, _camGoalPos, _camGoalTarget);
      camTransitionRef.current.pos.copy(_camGoalPos);
      camTransitionRef.current.target.copy(_camGoalTarget);
      camTransitionRef.current.active = true;
      requestRenderRef.current();
    },
    [computeCameraGoalForPreset]
  );

  // Jednorazowa inicjalizacja kontekstu graficznego, oświetlenia studyjnego i buforów ruchu
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b14);
    scene.fog = new THREE.FogExp2(0x060b14, 0.00065);
    sceneRef.current = scene;

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(260, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.5, 3600);
    computeCameraGoalForPreset('iso', halfExtentRef.current, _camGoalPos, _camGoalTarget);
    camera.position.copy(_camGoalPos);
    camera.lookAt(_camGoalTarget);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH, false);
    renderer.domElement.className = 'w-full h-full block outline-none';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 2.0);
    keyLight.position.set(140, 210, 130);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.85);
    rimLight.position.set(-150, -95, -140);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 28;
    controls.maxDistance = 1600;
    controls.target.set(0, 0, 0);
    controls.update();
    controlsRef.current = controls;

    const zUpStage = new THREE.Group();
    zUpStage.rotation.x = -Math.PI * 0.5;
    scene.add(zUpStage);

    const cageGroup = new THREE.Group();
    const conjugateStaticGroup = new THREE.Group();
    const spinRingsGroup = new THREE.Group();
    const magnetsGroup = new THREE.Group();

    const conjStreamRt = createConjugateStreamFieldRuntime();
    conjStreamRuntimeRef.current = conjStreamRt;

    const vectorNeedlesRt = createLiveConjugateNeedlesRuntime();
    vectorNeedlesRuntimeRef.current = vectorNeedlesRt;

    const conjPulseRt = createConjugatePulseFieldRuntime();
    conjPulseRuntimeRef.current = conjPulseRt;

    zUpStage.add(
      cageGroup,
      conjugateStaticGroup,
      vectorNeedlesRt.instMesh,
      conjStreamRt.mesh,
      conjPulseRt.mesh,
      spinRingsGroup,
      magnetsGroup
    );

    cageGroupRef.current = cageGroup;
    conjugateStaticGroupRef.current = conjugateStaticGroup;
    spinRingsGroupRef.current = spinRingsGroup;
    magnetsGroupRef.current = magnetsGroup;

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let loopRunning = false;
    let lastPerfNow = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext | null;
      if (!gl || typeof gl.fenceSync !== 'function') {
        timerId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(cb, 80);
        }
      };
      timerId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.06, Math.max(0.001, (now - lastPerfNow) * 0.001));
      lastPerfNow = now;

      let keepAnimating = false;

      if (camTransitionRef.current.active) {
        const goalP = camTransitionRef.current.pos;
        const goalT = camTransitionRef.current.target;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, goalP.x, 8.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, goalP.y, 8.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, goalP.z, 8.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, goalT.x, 8.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, goalT.y, 8.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, goalT.z, 8.5, dt);

        if (
          camera.position.distanceToSquared(goalP) < 0.05 &&
          controls.target.distanceToSquared(goalT) < 0.01
        ) {
          camera.position.copy(goalP);
          controls.target.copy(goalT);
          camTransitionRef.current.active = false;
        } else {
          keepAnimating = true;
        }
      }

      controls.update();

      const curMode = visualModeRef.current;
      const conjStreamVisible = curMode === 'live_stream';
      const conjPulsesVisible = curMode === 'conjugate_vortex';
      const vectorNeedlesVisible = curMode === 'vector_3d';
      conjStreamRt.mesh.visible = conjStreamVisible;
      conjPulseRt.mesh.visible = conjPulsesVisible;
      vectorNeedlesRt.instMesh.visible = vectorNeedlesVisible;

      const camX = camera.position.x;
      const camY = -camera.position.z;
      const camZ = camera.position.y;
      const advDt = motionPlayingRef.current ? dt : 0;
      const isLight = backdropThemeRef.current === 'light';

      if (conjStreamVisible) {
        if (advDt > 0) {
          streamPhaseClockRef.current += advDt * 0.36;
        }
        stepAndBuildConjugateStreamGeometry(
          conjStreamRt,
          conjCurvesRef.current,
          conjLoopVisRef.current,
          halfExtentRef.current,
          streamPhaseClockRef.current,
          camX,
          camY,
          camZ,
          isLight
        );
      }

      if (conjPulsesVisible) {
        if (advDt > 0) {
          conjPhaseClockRef.current += advDt * 0.34;
        }
        stepAndBuildConjugatePulsesGeometry(
          conjPulseRt,
          conjCurvesRef.current,
          conjLoopVisRef.current,
          halfExtentRef.current,
          conjPhaseClockRef.current,
          camX,
          camY,
          camZ,
          isLight
        );
      }

      if (vectorNeedlesVisible) {
        if (advDt > 0) {
          needlePhaseClockRef.current += advDt * 0.28;
        }
        stepAndUpdateLiveConjugateNeedles(
          vectorNeedlesRt,
          conjCurvesRef.current,
          conjLoopVisRef.current,
          halfExtentRef.current,
          needlePhaseClockRef.current,
          isLight
        );
      }

      if (motionPlayingRef.current) {
        keepAnimating = true;
        const rotStep = dt * 1.15;
        for (const sp of spinRingPivotsRef.current) {
          sp.pivot.rotation.z += sp.spinSign * rotStep;
        }
      }

      renderer.render(scene, camera);

      if (keepAnimating) {
        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          rafId = window.requestAnimationFrame(tick);
        }
      } else {
        loopRunning = false;
      }
    };

    const ensureLoopOrRender = () => {
      if (disposed) return;
      if (loopRunning) return;
      loopRunning = true;
      lastPerfNow = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };
    requestRenderRef.current = ensureLoopOrRender;

    const onControlsStart = () => {
      camTransitionRef.current.active = false;
      camera.up.set(0, 1, 0);
    };
    const onControlsChange = () => {
      if (!loopRunning) {
        ensureLoopOrRender();
      }
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('change', onControlsChange);

    let resizeRafId = 0;
    let lastResizeW = initW;
    let lastResizeH = initH;
    const resizeObs = new ResizeObserver((entries) => {
      if (disposed) return;
      const entry = entries[entries.length - 1];
      if (!entry) return;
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
        ensureLoopOrRender();
      });
    });
    resizeObs.observe(container);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
    };
    const onContextRestored = () => {
      ensureLoopOrRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    ensureLoopOrRender();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      if (resizeRafId) {
        window.cancelAnimationFrame(resizeRafId);
      }
      window.clearTimeout(timerId);
      resizeObs.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('change', onControlsChange);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      envTex.dispose();
      disposeObject3DTree(zUpStage);
      renderer.dispose();
    };
  }, [computeCameraGoalForPreset]);

  useEffect(() => {
    requestRenderRef.current();
  }, [motionPlaying, visualMode]);

  // Odświeżenie widoku przy zmianie układu dwuwiru
  useEffect(() => {
    requestRenderRef.current();
  }, [conjugateSystem]);

  // Przełączanie tła klatki (ciemne laboratoryjne / jasne kreślarskie)
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const bgHex = backdropTheme === 'light' ? 0xf8fafc : 0x060b14;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, backdropTheme === 'light' ? 0.0005 : 0.00065);
    requestRenderRef.current();
  }, [backdropTheme]);

  // Skalowanie odległości kamery przy zmianie rozmiaru klatki [-H, +H]^3
  useEffect(() => {
    const prevH = prevHalfExtentForCamRef.current;
    const nextH = volumeZUp.halfExtentMm;
    prevHalfExtentForCamRef.current = nextH;
    if (prevH !== null && Math.abs(nextH - prevH) > 4 && cameraRef.current && !isSlidingGap) {
      const ratio = nextH / Math.max(10, prevH);
      cameraRef.current.position.multiplyScalar(ratio);
      requestRenderRef.current();
    }
  }, [volumeZUp.halfExtentMm, isSlidingGap]);

  // Przebudowa czystej klatki pomiarowej X, Y, Z bez żadnych wypełnionych tafli
  useEffect(() => {
    const cageGroup = cageGroupRef.current;
    const renderer = rendererRef.current;
    if (!cageGroup || !renderer) return;

    disposeObject3DTree(cageGroup);
    cageGroup.clear();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    cageGroup.add(
      buildMeasurementCageZUp(
        volumeZUp,
        showZeroZGrid,
        backdropTheme,
        maxAniso
      )
    );
    requestRenderRef.current();
  }, [volumeZUp, showZeroZGrid, backdropTheme]);

  // Przebudowa nieruchomych magnesów z oznaczeniami biegunów N i S
  useEffect(() => {
    const magnetsGroup = magnetsGroupRef.current;
    const renderer = rendererRef.current;
    if (!magnetsGroup || !renderer) return;

    disposeObject3DTree(magnetsGroup);
    magnetsGroup.clear();

    const isLight = backdropTheme === 'light';
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const showPoleBadges = volumeZUp.placements.length <= 3;

    for (const pl of volumeZUp.placements) {
      magnetsGroup.add(
        buildSingleMagnetGroupZUp(pl, xrayMagnets, isLight, showPoleBadges, maxAniso)
      );
    }
    requestRenderRef.current();
  }, [volumeZUp.placements, xrayMagnets, backdropTheme]);

  // Przebudowa zamkniętych pętli sprzężonego dwuwiru (leje biegunowe, płaszcz z przewężeniem równowagi, punkt zerowy)
  useEffect(() => {
    const conjGroup = conjugateStaticGroupRef.current;
    if (!conjGroup) return;

    disposeObject3DTree(conjGroup);
    conjGroup.clear();
    conjSubMeshesRef.current = {
      northFunnel: null,
      southFunnel: null,
      northWaist: null,
      southWaist: null,
      couplingCore: null,
    };

    const { group, subMeshes } =
      visualMode === 'vector_3d'
        ? buildConjugateVectorSpinLinesGroupZUp(
            conjugateSystem,
            volumeZUp.halfExtentMm,
            backdropTheme === 'light'
          )
        : buildConjugateSystemStaticGroupZUp(
            conjugateSystem,
            volumeZUp.halfExtentMm,
            backdropTheme === 'light',
            visualMode === 'conjugate_vortex' ? 1.0 : 0.18
          );
    if (subMeshes.northFunnel) {
      subMeshes.northFunnel.visible = showGuideLoops && showConjNorth && showConjFunnel;
    }
    if (subMeshes.southFunnel) {
      subMeshes.southFunnel.visible = showGuideLoops && showConjSouth && showConjFunnel;
    }
    if (subMeshes.northWaist) {
      subMeshes.northWaist.visible = showGuideLoops && showConjNorth && showConjWaist;
    }
    if (subMeshes.southWaist) {
      subMeshes.southWaist.visible = showGuideLoops && showConjSouth && showConjWaist;
    }
    if (subMeshes.couplingCore) {
      subMeshes.couplingCore.visible =
        showGuideLoops && (showConjNorth || showConjSouth) && (showConjFunnel || showConjWaist);
    }

    conjGroup.add(group);
    conjSubMeshesRef.current = subMeshes;

    requestRenderRef.current();
  }, [visualMode, conjugateSystem, volumeZUp.halfExtentMm, backdropTheme]);

  // Natychmiastowe przełączanie widoczności zamkniętych obwodów dwuwiru bez przebudowy geometrii
  useEffect(() => {
    const sm = conjSubMeshesRef.current;
    if (sm.northFunnel) {
      sm.northFunnel.visible = showGuideLoops && showConjNorth && showConjFunnel;
    }
    if (sm.southFunnel) {
      sm.southFunnel.visible = showGuideLoops && showConjSouth && showConjFunnel;
    }
    if (sm.northWaist) {
      sm.northWaist.visible = showGuideLoops && showConjNorth && showConjWaist;
    }
    if (sm.southWaist) {
      sm.southWaist.visible = showGuideLoops && showConjSouth && showConjWaist;
    }
    if (sm.couplingCore) {
      sm.couplingCore.visible =
        showGuideLoops && (showConjNorth || showConjSouth) && (showConjFunnel || showConjWaist);
    }
    requestRenderRef.current();
  }, [
    showGuideLoops,
    showConjNorth,
    showConjSouth,
    showConjFunnel,
    showConjWaist,
  ]);

  // Przebudowa opcjonalnych znaczników zwrotu wirowania N / S
  useEffect(() => {
    const spinGroup = spinRingsGroupRef.current;
    if (!spinGroup) return;

    disposeObject3DTree(spinGroup);
    spinGroup.clear();
    spinRingPivotsRef.current = [];

    if (showSpinRings && spinIndicators.length > 0) {
      const { group, spinners } = buildPoleSpinIndicatorsGroupZUp(
        spinIndicators,
        backdropTheme === 'light'
      );
      spinGroup.add(group);
      spinRingPivotsRef.current = spinners;
    }

    requestRenderRef.current();
  }, [spinIndicators, showSpinRings, backdropTheme]);

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col lg:flex-row gap-3 p-3 overflow-hidden bg-slate-950 text-slate-100">
      {/* Centralny widok przestrzenny z czystą klatką pomiarową X, Y, Z */}
      <div className="relative flex-1 min-h-[380px] h-full rounded-xl border border-slate-800 overflow-hidden bg-slate-950">
        <div ref={canvasMountRef} className="w-full h-full" />

        {/* Zwięzły podpis klatki w lewym górnym rogu */}
        <div
          className={`pointer-events-none absolute top-3 left-3 px-3 py-1.5 rounded-lg border text-xs ${
            backdropTheme === 'light'
              ? 'bg-white/94 border-slate-300 text-slate-800'
              : 'bg-slate-950/90 border-slate-800 text-slate-200'
          }`}
        >
          <span className="font-semibold">Klatka pomiarowa X, Y, Z</span>
          <span className="mx-1.5 text-slate-500">·</span>
          <span className="font-mono tabular-nums text-[11px] opacity-85">
            ±{volumeZUp.halfExtentMm} mm
          </span>
        </div>

        {/* Dolny zwijany pasek rzutów osiowych kamery i tła klatki */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center max-w-[94%]">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-0.5 rounded-t-md border border-b-0 text-[11px] font-medium transition whitespace-nowrap ${
              backdropTheme === 'light'
                ? 'bg-white/95 border-slate-300 text-slate-700 hover:text-slate-950'
                : 'bg-slate-900/95 border-slate-800 text-slate-400 hover:text-slate-100'
            }`}
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3 h-3" />
                Pokaż rzuty osi
              </>
            ) : (
              <>
                <ChevronDown className="w-3 h-3" />
                Ukryj pasek
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div
              className={`flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl border shadow-lg ${
                backdropTheme === 'light'
                  ? 'bg-white/95 border-slate-300 text-slate-800'
                  : 'bg-slate-900/95 border-slate-800 text-slate-200'
              }`}
            >
              {(
                [
                  { id: 'iso', label: 'Izometria' },
                  { id: 'top_z', label: '+Z Góra' },
                  { id: 'bottom_z', label: '-Z Dół' },
                  { id: 'side_x', label: '+X Bok' },
                  { id: 'front_y', label: '-Y Przód' },
                ] as Array<{ id: CageCameraPreset; label: string }>
              ).map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => handleCameraPreset(btn.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition whitespace-nowrap shrink-0 ${
                    activeCamPreset === btn.id
                      ? 'bg-sky-500/20 border border-sky-400/70 text-sky-400 font-semibold'
                      : backdropTheme === 'light'
                        ? 'hover:bg-slate-100 text-slate-700'
                        : 'hover:bg-slate-800 text-slate-300'
                  }`}
                >
                  {btn.label}
                </button>
              ))}

              <span
                aria-hidden="true"
                className={`h-4 w-px mx-0.5 ${
                  backdropTheme === 'light' ? 'bg-slate-300' : 'bg-slate-700'
                }`}
              />

              <button
                type="button"
                onClick={() => handleCameraPreset('iso')}
                title="Przywróć domyślny rzut izometryczny klatki"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition whitespace-nowrap shrink-0 ${
                  backdropTheme === 'light'
                    ? 'hover:bg-slate-100 text-slate-700'
                    : 'hover:bg-slate-800 text-slate-300'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Wyśrodkuj
              </button>

              <button
                type="button"
                onClick={() => setMotionPlaying((p) => !p)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  motionPlaying
                    ? backdropTheme === 'light'
                      ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                      : 'bg-amber-500/15 border-amber-400/60 text-amber-200 hover:bg-amber-500/25'
                    : backdropTheme === 'light'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                      : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/30'
                }`}
              >
                {motionPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Wstrzymaj
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Wznów
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setBackdropTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  backdropTheme === 'light'
                    ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                    : 'bg-slate-950 text-slate-200 border-slate-700 hover:border-slate-500'
                }`}
              >
                {backdropTheme === 'light' ? 'Tło: Jasne' : 'Tło: Ciemne'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Prawy panel sterowania zakładki Wiry Biegunowe */}
      <aside className="w-full lg:w-84 shrink-0 flex flex-col gap-2.5 overflow-y-auto max-h-full pr-0.5">
        {/* 1. Wybór sposobu zobrazowania wiru oraz bryły magnesu */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-200">Obraz pola i układ magnesów</span>
            {onOpenOnFerrocellTable && (
              <button
                type="button"
                onClick={() => onOpenOnFerrocellTable(effectiveMagnets)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 text-[11px] font-semibold transition whitespace-nowrap shrink-0"
                title="Przenieś ten układ na stół Soczewki"
              >
                Na stół
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Trzy czyste przestrzenne tryby wizualizacji pola w klatce X, Y, Z */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
            {(
              [
                { id: 'conjugate_vortex', label: 'Dwuwir sprzężony' },
                { id: 'live_stream', label: 'Strumień wiru' },
                { id: 'vector_3d', label: 'Igły wektora' },
              ] as Array<{ id: VortexVisualMode; label: string }>
            ).map((mTab) => (
              <button
                key={mTab.id}
                type="button"
                onClick={() => setVisualMode(mTab.id)}
                className={`py-1.5 px-1.5 rounded-md text-[11px] font-semibold transition whitespace-nowrap truncate ${
                  visualMode === mTab.id
                    ? mTab.id === 'conjugate_vortex'
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/70'
                      : 'bg-sky-500/25 text-sky-200 border border-sky-400/60'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {mTab.label}
              </button>
            ))}
          </div>

          <p className="text-[11px] leading-snug text-slate-400">
            {visualMode === 'conjugate_vortex'
              ? 'Ciągły spiralny obieg wokół równikowego prądu krawędziowego: wypływ z północy, przejście przez pas równikowy na południe i powrót przez rdzeń.'
              : visualMode === 'live_stream'
                ? 'Ruchomy strumień spływający spiralnie z bieguna północnego przez strefę równika do bieguna południowego z powrotem przez środek magnesu.'
                : 'Ruchome igły wektorowe pokazujące kierunek obiegu między biegunami oraz przeciwny zwrot skrętu widziany od czoła obu biegunów.'}
          </p>

          <div className="pt-1 space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-400 block">
              Obwody przestrzenne (kliknij, aby wyodrębnić):
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={showConjFunnel}
                onClick={() => setShowConjFunnel((v) => !v)}
                className={`flex items-center gap-1.5 py-1.5 px-2 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                  showConjFunnel
                    ? 'bg-rose-500/18 border-rose-400/70 text-rose-200 font-semibold'
                    : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
                }`}
              >
                <span className="w-2.5 h-1.5 rounded-xs bg-rose-400 shrink-0" />
                <span className="truncate">Leje wewnętrzne</span>
              </button>

              <button
                type="button"
                aria-pressed={showConjWaist}
                onClick={() => setShowConjWaist((v) => !v)}
                className={`flex items-center gap-1.5 py-1.5 px-2 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                  showConjWaist
                    ? 'bg-blue-500/18 border-blue-400/70 text-blue-200 font-semibold'
                    : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
                }`}
              >
                <span className="w-2.5 h-1.5 rounded-xs bg-blue-400 shrink-0" />
                <span className="truncate">Płaszcz zewnętrzny</span>
              </button>
            </div>
          </div>

          <select
            value={sourceId}
            onChange={(e) => handleSelectSource(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
          >
            <option value="live_table">Stół Soczewki (na żywo)</option>
            <optgroup label="Bryły i układy przestrzenne">
              {POLAR_VORTEX_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </optgroup>
            <optgroup label="Układy ze stołu Soczewki">
              {FERRO_EXPERIMENT_PRESETS.map((fp) => (
                <option key={`ferro:${fp.id}`} value={`ferro:${fp.id}`}>
                  {fp.title}
                </option>
              ))}
            </optgroup>
          </select>

          {activeSubtitle && (
            <p className="text-[11px] leading-relaxed text-slate-400">{activeSubtitle}</p>
          )}

          {supportsPairControls && (
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'preset', label: 'Domyślnie' },
                    { id: 'attract', label: 'Przyciąganie' },
                    { id: 'repel', label: 'Odpychanie' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setPairPolarityMode(mode.id)}
                    className={`py-1 px-2 rounded-lg border text-[11px] font-semibold transition whitespace-nowrap ${
                      pairPolarityMode === mode.id
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Zmiana odstępu pary:</span>
                  <span className="font-mono tabular-nums font-semibold text-sky-300">
                    {pairGapDeltaMm > 0 ? `+${pairGapDeltaMm}` : pairGapDeltaMm} mm
                  </span>
                </div>
                <input
                  type="range"
                  min={-14}
                  max={28}
                  step={1}
                  value={pairGapDeltaMm}
                  onPointerDown={() => setIsSlidingGap(true)}
                  onPointerUp={() => setIsSlidingGap(false)}
                  onPointerCancel={() => setIsSlidingGap(false)}
                  onBlur={() => setIsSlidingGap(false)}
                  onChange={(e) => setPairGapDeltaMm(Number(e.target.value))}
                  className="w-full accent-sky-400"
                />
              </div>
            </div>
          )}
        </div>

        {/* 2. Warstwy pomocnicze w klatce X, Y, Z (bez żadnych wypełnionych płaskich tafli) */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
          <span className="text-xs font-bold text-slate-200 block">Warstwy pomocnicze</span>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              aria-pressed={showGuideLoops}
              onClick={() => setShowGuideLoops((v) => !v)}
              className={`py-1.5 px-2 rounded-lg border text-xs font-medium transition whitespace-nowrap truncate ${
                showGuideLoops
                  ? 'bg-sky-500/20 border-sky-400/70 text-sky-200 font-semibold'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Włókna szkieletowe
            </button>

            <button
              type="button"
              aria-pressed={xrayMagnets}
              onClick={() => setXrayMagnets((v) => !v)}
              className={`py-1.5 px-2 rounded-lg border text-xs font-medium transition whitespace-nowrap truncate ${
                xrayMagnets
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-200 font-semibold'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Prześwit magnesu
            </button>

            <button
              type="button"
              aria-pressed={showSpinRings}
              onClick={() => setShowSpinRings((v) => !v)}
              className={`py-1.5 px-2 rounded-lg border text-xs font-medium transition whitespace-nowrap truncate ${
                showSpinRings
                  ? 'bg-sky-500/20 border-sky-400/70 text-sky-200 font-semibold'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Znaczniki zwrotu N / S
            </button>

            <button
              type="button"
              aria-pressed={showZeroZGrid}
              onClick={() => setShowZeroZGrid((v) => !v)}
              className={`py-1.5 px-2 rounded-lg border text-xs font-medium transition whitespace-nowrap truncate ${
                showZeroZGrid
                  ? 'bg-sky-500/20 border-sky-400/70 text-sky-200 font-semibold'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Siatka odniesienia Z = 0
            </button>
          </div>
        </div>

        {/* 3. Czytelna legenda barw ciągłego obiegu biegunowego */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-1.5 text-[11px] text-slate-300">
          <span className="text-xs font-bold text-slate-200 block mb-1">
            Barwy obiegu biegunowego
          </span>
          <div className="flex items-center gap-2">
            <span className="w-3 h-1.5 rounded-sm bg-rose-500 shrink-0" />
            <span>Strefa północna — spiralny wypływ z bieguna ku równikowi</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-1.5 rounded-sm bg-blue-500 shrink-0" />
            <span>Strefa południowa — spiralny spływ do bieguna i powrót rdzeniem</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-300 shrink-0 mx-0.25" />
            <span>Punkt zerowy — pas równikowego prądu krawędziowego i przejścia barwy</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
