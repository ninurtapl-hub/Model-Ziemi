import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as Astronomy from 'astronomy-engine';
import {
  ArrowLeftRight,
  Compass,
  Copy,
  Check,
  Disc,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Layers,
  MapPin,
  Menu,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Sliders,
  Sparkles,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import { computeEphemerisSnapshot } from '../../astronomia/efemerydy';
import { isDe440KernelReady, subscribeDe440Kernel } from '../../astronomia/jadroDe440';
import {
  buildSpecTimeAndEarthFrame,
  ensureAllSpecKernelsLoaded,
  reduceBodyAstrometricAtFrame,
} from '../../astronomia/silnikEfemeryd';
import { evaluateDiskEclipseOpticsState } from '../../narzedzia/optykaZacmienDysku';
import { buildFlatDiskStretchedEclipse3DGroup } from '../../scena3d/dysk3d/budujStozkiZacmienNasa';
import { calculateAstrologyData } from '../../narzedzia/rachubaKosmogramu';
import {
  createGleasonEarthTexture,
  GLEASON_HOLE_FRAC,
  GLEASON_MAX_RADIUS_KM,
} from '../../narzedzia/teksturaDyskuZiemi';
import {
  createIntegratedAtmosphereGlowRig,
  getOfficialAtmosphereAltitudesKm,
  kmToDiskUnits,
  findCurveLayerIntersectionT,
  IntegratedAtmosphereGlowRig,
} from '../../narzedzia/profilAtmosfery';
import {
  WorkspaceTabId,
  TorusLayersPrefs,
  useAutostartPrefs,
  updateAutostartPrefs,
  useSmartDoubleClickHandler,
} from '../../narzedzia/preferencjeAutostartu';
import {
  APP_VIEWPORT_SHELL_ID,
  TopWorkspaceNavBar,
  AutostartCornerPin,
  getAppViewportWidth,
} from '../../komponenty/GornyPasekNawigacji';
import { DualPolarHornTorusView } from './WidokDwubiegunowegoTorusaRogowego';
import {
  findAdjacentLunarEclipses,
  findAdjacentSolarEclipses,
} from '../../komponenty/CyfrowyZegarSloneczny';
import { DoubleTorusGoldenStudioView } from './WidokStudiaPodwojnegoTorusa';
import { MobileBottomLeftDock } from '../../komponenty/MobilnyDolnyLewyDok';
import { TrilobeSpindle3DView } from './WidokWrzecionaTrojdzielnego3D';
import { WidokDwochMisIKorby3D } from './WidokDwochMisIKorby3D';
import { WidokStojanaZOsiS } from './WidokStojanaZOsiS';
import { paintDiskDayNightAndLunarOverlay } from '../../narzedzia/optykaHoryzontuDysku';
import { getSharedPlebanskiRayTracer } from '../../narzedzia/sledzeniePromieniToroidalnych';
import {
  LUNAR_MAX_STANDSTILL_DEC_DEG,
  LUNAR_MIN_STANDSTILL_DEC_DEG,
  MEAN_LUNAR_DISTANCE_AU,
  getLunarCorridorCoords,
} from '../../narzedzia/wysokosciLeja';
import {
  evalMoonGeocentricEquatorialOfDate,
  getDraconicLunarOrbitEphemeris,
} from '../../astronomia/cyklKsiezycowyMeeusa';
import {
  ALL_ZONAL_TORUS_SHELL_IDS,
  CANONICAL_FUNNEL_PLANETS,
  computeObserverZonalCosmogramState,
  computeStokesCirculationBoundaries,
  computeSurfaceCoriolisWindBelts,
  evalFallingDiskFigure8Profile,
  evalSpindleVesicaRadius,
  evaluateWindStreamlineInPlace,
  getCoaxialFunnelRadiusAtY,
  HOURGLASS_APEX_Y,
  HOURGLASS_NECK_Y,
  KM_PER_DISK_UNIT,
  MOON_HEIGHT_RATIO_DEFAULT,
  R_ANTARCTIC_CIRCLE,
  R_ARCTIC_CIRCLE,
  R_EARTH_DISK,
  R_EQUATOR_CIRCLE,
  R_OPEN_NORTH_EYE,
  R_SPINDLE_THROAT,
  R_TROPIC_CANCER,
  R_TROPIC_CAPRICORN,
  SPINDLE_POLARIS_APEX_Y,
  STORAGE_KEY_ZONAL_TORUSES,
  StreamlineEvalOut,
  SUN_SUMMER_PEAK_Y,
  SUN_WINTER_LOW_Y,
  SURFACE_ZONAL_TORUS_IDS,
  WindStreamlineSpec,
  ZONAL_OBSERVER_PRESETS,
  ZONAL_THEMATIC_PRESET_MAP,
  ZONAL_THEMATIC_PRESETS,
  ZONAL_TORUS_SHELL_DEFS,
  ZONAL_TORUSES_GUIDE_PARAGRAPHS_PL,
  ZONAL_TORUSES_GUIDE_TITLE_PL,
  ZonalThematicPresetId,
  ZonalTorusId,
  ZonalTorusShellId,
} from './modelTorusowStrefowych';

const MIN_TORUS_SPEED_MIN_S = 1;
const MAX_TORUS_SPEED_MIN_S = 43200; // trzydzieści dni na sekundę
const LOG_TORUS_SPEED_RATIO = Math.log(MAX_TORUS_SPEED_MIN_S / MIN_TORUS_SPEED_MIN_S);

function torusSpeedToSlider(speedMinPerSec: number): number {
  const clamped = Math.max(MIN_TORUS_SPEED_MIN_S, Math.min(MAX_TORUS_SPEED_MIN_S, speedMinPerSec));
  return Math.round((Math.log(clamped / MIN_TORUS_SPEED_MIN_S) / LOG_TORUS_SPEED_RATIO) * 1000);
}

function torusSliderToSpeed(pos: number): number {
  const t = Math.max(0, Math.min(1, pos / 1000));
  const raw = MIN_TORUS_SPEED_MIN_S * Math.exp(t * LOG_TORUS_SPEED_RATIO);
  if (raw < 10) return Math.round(raw * 2) / 2;
  if (raw < 60) return Math.round(raw);
  if (raw < 360) return Math.round(raw / 5) * 5;
  if (raw < 1440) return Math.round(raw / 30) * 30;
  if (raw < 7200) return Math.round(raw / 120) * 120;
  return Math.round(raw / 720) * 720;
}

function formatTorusSpeedPl(speedMinPerSec: number, direction: 1 | -1): string {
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

function formatPlNum(val: number, digits = 2): string {
  if (!Number.isFinite(val)) return '0';
  return val.toFixed(digits).replace('.', ',');
}

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl') ||
      probeCanvas.getContext('experimental-webgl');
    if (!gl || !('getParameter' in gl)) return true;
    const glCtx = gl as WebGLRenderingContext;
    const ext = glCtx.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : glCtx.RENDERER;
    const rendererInfo = String(glCtx.getParameter(param) || '');
    glCtx.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererInfo);
  } catch {
    return true;
  }
}

function disposeMaterialResources(mat: THREE.Material): void {
  const rec = mat as unknown as Record<string, unknown>;
  const texKeys = [
    'map',
    'alphaMap',
    'emissiveMap',
    'bumpMap',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
  ];
  for (const key of texKeys) {
    const maybeTex = rec[key];
    if (maybeTex && typeof (maybeTex as THREE.Texture).dispose === 'function') {
      (maybeTex as THREE.Texture).dispose();
    }
  }
  mat.dispose();
}

function clearThreeGroup(root: THREE.Object3D): void {
  for (let i = root.children.length - 1; i >= 0; i--) {
    const child = root.children[i];
    clearThreeGroup(child);
    const meshLike = child as THREE.Mesh;
    if (meshLike.geometry && typeof meshLike.geometry.dispose === 'function') {
      meshLike.geometry.dispose();
    }
    const mat = meshLike.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m && disposeMaterialResources(m));
    } else if (mat && typeof mat.dispose === 'function') {
      disposeMaterialResources(mat);
    }
    root.remove(child);
  }
}

function createTextBadgeSprite(
  label: string,
  accentHex: string,
  scaleWidth = 2.6
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(4, 8, 16, 0.72)';
    const pad = 10;
    const w = canvas.width - pad * 2;
    const h = canvas.height - pad * 2;
    const r = 24;
    ctx.beginPath();
    ctx.moveTo(pad + r, pad);
    ctx.lineTo(pad + w - r, pad);
    ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
    ctx.lineTo(pad + w, pad + h - r);
    ctx.quadraticCurveTo(pad + w, pad + h, pad + w - r, pad + h);
    ctx.lineTo(pad + r, pad + h);
    ctx.quadraticCurveTo(pad, pad + h, pad, pad + h - r);
    ctx.lineTo(pad, pad + r);
    ctx.quadraticCurveTo(pad, pad, pad + r, pad);
    ctx.closePath();
    ctx.fill();

    ctx.font = 'bold 36px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = accentHex || '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 1, w - 28);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scaleWidth, scaleWidth * (canvas.height / canvas.width), 1);
  sprite.renderOrder = 18;
  return sprite;
}

interface ShellRuntimeConfig {
  id: ZonalTorusShellId;
  visible: boolean;
  majorR: number;
  tubeR: number;
  scale: number;
  posY: number;
  opacity: number;
}

function buildDefaultShellConfigs(
  presetId: ZonalThematicPresetId = 'main-spindle'
): Record<ZonalTorusShellId, ShellRuntimeConfig> {
  const activeSet = new Set<ZonalTorusShellId>(ZONAL_THEMATIC_PRESET_MAP[presetId].activeShellIds);
  const out = {} as Record<ZonalTorusShellId, ShellRuntimeConfig>;
  for (const id of ALL_ZONAL_TORUS_SHELL_IDS) {
    const def = ZONAL_TORUS_SHELL_DEFS[id];
    out[id] = {
      id,
      visible: activeSet.has(id),
      majorR: def.majorR,
      tubeR: def.tubeR,
      scale: 1.0,
      posY: def.posY,
      opacity: def.defaultOpacity,
    };
  }
  return out;
}

function buildCoaxialTorusShellGroup(
  cfg: ShellRuntimeConfig,
  isCutaway: boolean,
  isSoftwareGl: boolean
): THREE.Group {
  const def = ZONAL_TORUS_SHELL_DEFS[cfg.id];
  const group = new THREE.Group();
  const effMajorR = Math.max(0.05, cfg.majorR * cfg.scale);
  const effTubeR = Math.max(0.05, cfg.tubeR * cfg.scale);
  const effTubeY = def.isSurfaceZonal
    ? Math.max(0.05, def.tubeY * cfg.scale)
    : effTubeR;
  const arcRad = isCutaway ? Math.PI : Math.PI * 2;
  const uSegs = isSoftwareGl ? (isCutaway ? 32 : 56) : isCutaway ? 48 : 84;
  const vSegs = isSoftwareGl ? 24 : 36;
  const baseColor = new THREE.Color(def.colorHex);

  // Parametryczna siatka powłoki toroidalnej (gdy przekrój jest aktywny, zachowujemy tylną półsferę)
  const vertCount = (uSegs + 1) * (vSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const indices: number[] = [];

  let pIdx = 0;
  for (let iu = 0; iu <= uSegs; iu++) {
    const u = (iu / uSegs) * arcRad;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = (iv / vSegs) * Math.PI * 2;
      const cosV = Math.cos(v);
      const sinV = Math.sin(v);
      const radial = effMajorR + effTubeR * cosV;

      positions[pIdx] = radial * cosU;
      positions[pIdx + 1] = cfg.posY + effTubeY * sinV;
      positions[pIdx + 2] = -radial * sinU;

      const nr = cosV / effTubeR;
      const ny = sinV / effTubeY;
      const nLen = Math.hypot(nr, ny) || 1;
      normals[pIdx] = (nr / nLen) * cosU;
      normals[pIdx + 1] = ny / nLen;
      normals[pIdx + 2] = -(nr / nLen) * sinU;
      pIdx += 3;
    }
  }

  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * (vSegs + 1) + iv;
      const b = (iu + 1) * (vSegs + 1) + iv;
      const c = (iu + 1) * (vSegs + 1) + (iv + 1);
      const d = iu * (vSegs + 1) + (iv + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const surfGeo = new THREE.BufferGeometry();
  surfGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  surfGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  surfGeo.setIndex(indices);

  const surfMat = isSoftwareGl
    ? new THREE.MeshBasicMaterial({
        color: baseColor,
        transparent: true,
        opacity: cfg.opacity * 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    : new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: 0.2,
        roughness: 0.32,
        metalness: 0.12,
        transparent: true,
        opacity: cfg.opacity * 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

  const surfMesh = new THREE.Mesh(surfGeo, surfMat);
  surfMesh.renderOrder = 4;
  group.add(surfMesh);

  // Czyste żebra południkowe i równoleżnikowe powłoki
  const ribCoords: number[] = [];
  const meridianCount = isCutaway ? 9 : 16;
  for (let m = 0; m <= meridianCount; m++) {
    if (!isCutaway && m === meridianCount) break;
    const u = (m / meridianCount) * arcRad;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let iv = 0; iv < vSegs; iv++) {
      const v0 = (iv / vSegs) * Math.PI * 2;
      const v1 = ((iv + 1) / vSegs) * Math.PI * 2;
      const r0 = effMajorR + effTubeR * Math.cos(v0);
      const r1 = effMajorR + effTubeR * Math.cos(v1);
      ribCoords.push(
        r0 * cosU,
        cfg.posY + effTubeY * Math.sin(v0),
        -r0 * sinU,
        r1 * cosU,
        cfg.posY + effTubeY * Math.sin(v1),
        -r1 * sinU
      );
    }
  }

  const parallelCount = def.isSurfaceZonal ? 6 : 8;
  for (let p = 0; p < parallelCount; p++) {
    const v = (p / parallelCount) * Math.PI * 2;
    const r = effMajorR + effTubeR * Math.cos(v);
    const y = cfg.posY + effTubeY * Math.sin(v);
    for (let iu = 0; iu < uSegs; iu++) {
      const u0 = (iu / uSegs) * arcRad;
      const u1 = ((iu + 1) / uSegs) * arcRad;
      ribCoords.push(
        r * Math.cos(u0),
        y,
        -r * Math.sin(u0),
        r * Math.cos(u1),
        y,
        -r * Math.sin(u1)
      );
    }
  }

  const ribGeo = new THREE.BufferGeometry();
  ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribCoords, 3));
  const ribLines = new THREE.LineSegments(
    ribGeo,
    new THREE.LineBasicMaterial({
      color: baseColor,
      transparent: true,
      opacity: Math.min(0.85, cfg.opacity * 1.35),
      depthWrite: false,
    })
  );
  ribLines.renderOrder = 5;
  group.add(ribLines);

  // Świetliste przekroje poprzeczne na płaszczyźnie cięcia w trybie Przekroju Półsfery
  if (isCutaway) {
    for (const signX of [1, -1] as const) {
      const capPts: THREE.Vector3[] = [];
      const capSegs = 48;
      for (let iv = 0; iv <= capSegs; iv++) {
        const v = (iv / capSegs) * Math.PI * 2;
        const rx = signX * (effMajorR + effTubeR * Math.cos(v));
        const ry = cfg.posY + effTubeY * Math.sin(v);
        capPts.push(new THREE.Vector3(rx, ry, 0));
      }
      const capLoop = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(capPts.slice(0, capSegs)),
        new THREE.LineBasicMaterial({
          color: baseColor.clone().lerp(new THREE.Color(0xffffff), 0.32),
          transparent: true,
          opacity: 0.96,
        })
      );
      capLoop.renderOrder = 9;
      group.add(capLoop);

      const discShape = new THREE.CircleGeometry(1, 36);
      const discMesh = new THREE.Mesh(
        discShape,
        new THREE.MeshBasicMaterial({
          color: baseColor,
          transparent: true,
          opacity: Math.min(0.32, cfg.opacity * 0.85),
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      discMesh.scale.set(effTubeR, effTubeY, 1);
      discMesh.position.set(signX * effMajorR, cfg.posY, 0);
      discMesh.renderOrder = 8;
      group.add(discMesh);
    }
  }

  return group;
}

function buildCoaxialSpindleAndFunnelStaticGroup(
  isCutaway: boolean,
  includeFallingDiskDrag: boolean,
  isSoftwareGl: boolean
): THREE.Group {
  const group = new THREE.Group();
  const arcRad = isCutaway ? Math.PI : Math.PI * 2;
  const uSegs = isSoftwareGl ? (isCutaway ? 28 : 48) : isCutaway ? 40 : 72;

  // 1. Pionowe współosiowe Wrzeciono Dielektryczne wokół osi tarczy Ziemi (0, y, 0) od -15,00 do +15,00
  const ySteps = isSoftwareGl ? 32 : 48;
  const spindlePos: number[] = [];
  const spindleIdx: number[] = [];

  for (let iy = 0; iy <= ySteps; iy++) {
    const y = -HOURGLASS_NECK_Y + (2 * HOURGLASS_NECK_Y * iy) / ySteps;
    const r = Math.max(R_SPINDLE_THROAT, evalSpindleVesicaRadius(y));
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = (iu / uSegs) * arcRad;
      spindlePos.push(r * Math.cos(u), y, -r * Math.sin(u));
    }
  }
  for (let iy = 0; iy < ySteps; iy++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iy * (uSegs + 1) + iu;
      const b = (iy + 1) * (uSegs + 1) + iu;
      const c = (iy + 1) * (uSegs + 1) + (iu + 1);
      const d = iy * (uSegs + 1) + (iu + 1);
      spindleIdx.push(a, b, d, b, c, d);
    }
  }
  const spindleGeo = new THREE.BufferGeometry();
  spindleGeo.setAttribute('position', new THREE.Float32BufferAttribute(spindlePos, 3));
  spindleGeo.setIndex(spindleIdx);
  spindleGeo.computeVertexNormals();
  const spindleMesh = new THREE.Mesh(
    spindleGeo,
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  spindleMesh.renderOrder = 3;
  group.add(spindleMesh);

  // Skręcone włókna wirowe wrzeciona oraz rozszerzające się żebra górnego i dolnego kielicha planetarnego
  const strandCount = isCutaway ? 10 : 18;
  const ribSegs: number[] = [];
  for (let s = 0; s < strandCount; s++) {
    const baseA = (s / (isCutaway ? Math.max(1, strandCount - 1) : strandCount)) * arcRad;
    for (let k = -36; k < 36; k++) {
      const y0 = (k / 36) * HOURGLASS_APEX_Y;
      const y1 = ((k + 1) / 36) * HOURGLASS_APEX_Y;
      const r0 = getCoaxialFunnelRadiusAtY(y0);
      const r1 = getCoaxialFunnelRadiusAtY(y1);
      const tw0 = isCutaway ? baseA : baseA + (y0 / HOURGLASS_NECK_Y) * 0.55;
      const tw1 = isCutaway ? baseA : baseA + (y1 / HOURGLASS_NECK_Y) * 0.55;
      ribSegs.push(
        r0 * Math.cos(tw0),
        y0,
        -r0 * Math.sin(tw0),
        r1 * Math.cos(tw1),
        y1,
        -r1 * Math.sin(tw1)
      );
    }
  }
  const ribGeo = new THREE.BufferGeometry();
  ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribSegs, 3));
  group.add(
    new THREE.LineSegments(
      ribGeo,
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    )
  );

  // Wewnętrzne stożki soczewki ogniskującej od przewężenia gardzieli do ognisk obu gwiazd biegunowych
  for (const dirSign of [1, -1] as const) {
    const neckY = dirSign * HOURGLASS_NECK_Y;
    const apexY = dirSign * SPINDLE_POLARIS_APEX_Y;
    const coneLines: number[] = [];
    const spokes = isCutaway ? 9 : 16;
    for (let i = 0; i < spokes; i++) {
      const u = (i / (isCutaway ? spokes - 1 : spokes)) * arcRad;
      coneLines.push(
        R_SPINDLE_THROAT * Math.cos(u),
        neckY,
        -R_SPINDLE_THROAT * Math.sin(u),
        0,
        apexY,
        0
      );
    }
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute('position', new THREE.Float32BufferAttribute(coneLines, 3));
    group.add(
      new THREE.LineSegments(
        cGeo,
        new THREE.LineBasicMaterial({
          color: dirSign > 0 ? 0xfde047 : 0x60a5fa,
          transparent: true,
          opacity: 0.62,
        })
      )
    );

    // Obręcze krawędzi kielicha ±20,40
    {
      const ringY = dirSign * HOURGLASS_APEX_Y;
      const ringR = R_EARTH_DISK;
      const pts: THREE.Vector3[] = [];
      const segs = 72;
      for (let j = 0; j <= segs; j++) {
        const u = (j / segs) * arcRad;
        pts.push(new THREE.Vector3(ringR * Math.cos(u), ringY, -ringR * Math.sin(u)));
      }
      group.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.48 })
        )
      );
    }
  }

  // Pas Planetoid ściskający gardziel wrzeciona na wysokości +15,00 wokół Ceres (oraz odbicie dolne)
  const beltCount = isSoftwareGl ? 360 : 640;
  const beltPos = new Float32Array(beltCount * 3);
  for (let i = 0; i < beltCount; i++) {
    const ang = ((i * 137.508) % 360) * (Math.PI / 180);
    const radialJitter = (((i * 73) % 100) / 100 - 0.5) * 0.32;
    const vertJitter = (((i * 41) % 100) / 100 - 0.5) * 0.18;
    const r = R_SPINDLE_THROAT + radialJitter;
    beltPos[i * 3] = r * Math.sin(ang);
    beltPos[i * 3 + 1] = HOURGLASS_NECK_Y + vertJitter;
    beltPos[i * 3 + 2] = r * Math.cos(ang);
  }
  const beltGeo = new THREE.BufferGeometry();
  beltGeo.setAttribute('position', new THREE.BufferAttribute(beltPos, 3));
  group.add(
    new THREE.Points(
      beltGeo,
      new THREE.PointsMaterial({
        color: 0xfbbf24,
        size: 0.085,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      })
    )
  );

  // Pas Kuipera u szczytu rozszerzającego się górnego kielicha planetarnego (ok. 20,08 j.)
  const kuiperY = 20.08;
  const kuiperBaseR = getCoaxialFunnelRadiusAtY(kuiperY);
  const kuiperCount = isSoftwareGl ? 360 : 680;
  const kuiperPos = new Float32Array(kuiperCount * 3);
  for (let i = 0; i < kuiperCount; i++) {
    const ang = ((i * 97.31) % 360) * (Math.PI / 180);
    const radialJitter = (((i * 59) % 100) / 100 - 0.5) * 0.65;
    const vertJitter = (((i * 29) % 100) / 100 - 0.5) * 0.24;
    const r = kuiperBaseR + radialJitter;
    kuiperPos[i * 3] = r * Math.sin(ang);
    kuiperPos[i * 3 + 1] = kuiperY + vertJitter;
    kuiperPos[i * 3 + 2] = r * Math.cos(ang);
  }
  const kuiperGeo = new THREE.BufferGeometry();
  kuiperGeo.setAttribute('position', new THREE.BufferAttribute(kuiperPos, 3));
  group.add(
    new THREE.Points(
      kuiperGeo,
      new THREE.PointsMaterial({
        color: 0x818cf8,
        size: 0.075,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      })
    )
  );

  // Ósemkowe strugi oporu ośrodka dla tarczy zjeżdżającej w głąb leja (wg rycin Kena Wheelera)
  if (includeFallingDiskDrag) {
    const dragMeridians = isCutaway ? 7 : 12;
    const arrowGeo = new THREE.ConeGeometry(0.08, 0.26, 7);
    for (let m = 0; m < dragMeridians; m++) {
      const az =
        (m / (isCutaway ? Math.max(1, dragMeridians - 1) : dragMeridians)) * arcRad;
      const cosA = Math.cos(az);
      const sinA = Math.sin(az);
      const curvePts: THREE.Vector3[] = [];
      const samples = 56;
      for (let s = 0; s <= samples; s++) {
        const prof = evalFallingDiskFigure8Profile(s / samples);
        curvePts.push(new THREE.Vector3(prof.r * cosA, prof.y, -prof.r * sinA));
      }
      group.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(curvePts),
          new THREE.LineBasicMaterial({
            color: 0xf472b6,
            transparent: true,
            opacity: 0.72,
          })
        )
      );

      for (const frac of [0.28, 0.56, 0.82]) {
        const pA = evalFallingDiskFigure8Profile(frac);
        const pB = evalFallingDiskFigure8Profile(Math.min(1, frac + 0.02));
        const pos = new THREE.Vector3(pA.r * cosA, pA.y, -pA.r * sinA);
        const dir = new THREE.Vector3(
          (pB.r - pA.r) * cosA,
          pB.y - pA.y,
          -(pB.r - pA.r) * sinA
        ).normalize();
        const cone = new THREE.Mesh(
          arrowGeo.clone(),
          new THREE.MeshBasicMaterial({ color: 0xf9a8d4, transparent: true, opacity: 0.9 })
        );
        cone.position.copy(pos);
        if (dir.lengthSq() > 1e-6) {
          cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        }
        group.add(cone);
      }
    }
    arrowGeo.dispose();
  }

  return group;
}

interface FlatToroidalSimulatorAppProps {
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
  activeTab?: WorkspaceTabId;
  onSelectTab?: (tab: WorkspaceTabId) => void;
  onSwitchToKosmogram: () => void;
}

export interface ToroidalSlopeIntermediateValues {
  latDeg: number;
  radiusOnDisk: number;
  rCan: number;
  rCap: number;
  spanUnits: number;
  rawU: number;
  u: number;
  isClamped: boolean;
  cosBlend: number;
  heightUnits: number;
  heightKm: number;
}

export function computeToroidalSlopeIntermediates(
  radiusOnDisk: number,
  rDisk = R_EARTH_DISK,
  summerPeakUnits = SUN_SUMMER_PEAK_Y,
  winterLowUnits = SUN_WINTER_LOW_Y,
  maxLatSpanDeg = 23.44
): ToroidalSlopeIntermediateValues {
  const safeRDisk =
    Number.isFinite(rDisk) && rDisk > 0 && Number.isFinite(GLEASON_MAX_RADIUS_KM / rDisk)
      ? rDisk
      : R_EARTH_DISK;
  const defaultEquatorRadius = (R_EQUATOR_CIRCLE / R_EARTH_DISK) * safeRDisk;
  const safeRadius = Number.isFinite(radiusOnDisk)
    ? Math.max(0, Math.min(safeRDisk, radiusOnDisk))
    : defaultEquatorRadius;
  const maxSafeHeightUnits = 1e100;
  const safeSummer =
    Number.isFinite(summerPeakUnits) && Math.abs(summerPeakUnits) <= maxSafeHeightUnits
      ? summerPeakUnits
      : SUN_SUMMER_PEAK_Y;
  const safeWinter =
    Number.isFinite(winterLowUnits) && Math.abs(winterLowUnits) <= maxSafeHeightUnits
      ? winterLowUnits
      : SUN_WINTER_LOW_Y;

  const safeSpanDeg =
    Number.isFinite(maxLatSpanDeg) && maxLatSpanDeg > 0.1 && maxLatSpanDeg < 89.9
      ? maxLatSpanDeg
      : 23.44;
  const rCan = safeRDisk * ((90 - safeSpanDeg) / 180);
  const rCap = safeRDisk * ((90 + safeSpanDeg) / 180);
  const rawSpan = rCap - rCan;
  const spanUnits = Number.isFinite(rawSpan) && rawSpan > 1e-9 ? rawSpan : 0.001;
  const rawU = (safeRadius - rCan) / spanUnits;
  const u = Math.max(0, Math.min(1, rawU));
  const isClamped = Math.abs(rawU - u) > 1e-9;
  const cosBlend = 0.5 * (1 + Math.cos(u * Math.PI));
  const rawHeightUnits = safeWinter * (1 - cosBlend) + safeSummer * cosBlend;
  const heightUnits = Number.isFinite(rawHeightUnits)
    ? rawHeightUnits
    : SUN_WINTER_LOW_Y * (1 - cosBlend) + SUN_SUMMER_PEAK_Y * cosBlend;
  const latDeg = 90 - (safeRadius / safeRDisk) * 180;
  const kmPerUnit = GLEASON_MAX_RADIUS_KM / safeRDisk;
  const rawHeightKm = heightUnits * kmPerUnit;
  const heightKm = Number.isFinite(rawHeightKm) ? rawHeightKm : 0;

  return {
    latDeg,
    radiusOnDisk: safeRadius,
    rCan,
    rCap,
    spanUnits,
    rawU,
    u,
    isClamped,
    cosBlend,
    heightUnits,
    heightKm,
  };
}

/**
 * Oblicza wysokość Słońca w jednostkach tarczy prowadzonego wewnątrz Złotego Słonecznego Torusa Międzyzwrotnikowego:
 * - W przesileniu letnim nad Zwrotnikiem Raka (promień 3,143) Słońce wznosi się wysoko w ciasnej części korytarza.
 * - W równonocy nad Równikiem (promień 4,250) Słońce krąży na pośrednim piętrze w rdzeniu komory równikowej.
 * - W przesileniu zimowym nad Zwrotnikiem Koziorożca (promień 5,357) Słońce schodzi niżej po szerszym obwodzie.
 */
export function getToroidalSlopeHeight(
  radiusOnDisk: number,
  rDisk = R_EARTH_DISK,
  summerPeakUnits = SUN_SUMMER_PEAK_Y,
  winterLowUnits = SUN_WINTER_LOW_Y,
  maxLatSpanDeg = 23.44
): number {
  return computeToroidalSlopeIntermediates(
    radiusOnDisk,
    rDisk,
    summerPeakUnits,
    winterLowUnits,
    maxLatSpanDeg
  ).heightUnits;
}

export default function FlatToroidalSimulatorApp({
  currentDate,
  setCurrentDate,
  isSimulating,
  setIsSimulating,
  simSpeed,
  setSimSpeed,
  simDirection = 1,
  setSimDirection,
  isRealTimeLive,
  setIsRealTimeLive,
  activeTab = 'torus',
  onSelectTab,
  onSwitchToKosmogram,
}: FlatToroidalSimulatorAppProps) {
  const autostartPrefs = useAutostartPrefs();
  const handleSmartClick = useSmartDoubleClickHandler();

  const [torusSubMode, setTorusSubMode] = useState<
    | 'dual-polar'
    | 'four-toruses'
    | 'double-torus-phi'
    | 'trilobe-3d'
    | 'two-bowls-crank'
    | 'stojan-os-s'
  >(() => {
    if (typeof window === 'undefined') return 'stojan-os-s';
    try {
      for (let v = 1; v <= 7; v++) {
        window.localStorage.removeItem(`model_ziemi_warsztat_wkleslego_dysku_v${v}`);
      }
      window.sessionStorage.removeItem('model_ziemi_podzakladka_torusa');
      const saved = window.sessionStorage.getItem('model_ziemi_podzakladka_torusa_v2');
      if (
        saved === 'dual-polar' ||
        saved === 'four-toruses' ||
        saved === 'double-torus-phi' ||
        saved === 'trilobe-3d' ||
        saved === 'two-bowls-crank' ||
        saved === 'stojan-os-s'
      ) {
        return saved;
      }
    } catch {
      // ignoruj błędy pamięci sesji
    }
    return 'stojan-os-s';
  });

  useEffect(() => {
    try {
      window.sessionStorage.setItem('model_ziemi_podzakladka_torusa_v2', torusSubMode);
    } catch {
      // ignoruj błędy pamięci sesji
    }
  }, [torusSubMode]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const mobileTopMenuRef = useRef<HTMLElement | null>(null);
  const [isSoftwareGl] = useState<boolean>(() => detectSoftwareWebGL());

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleOutside = (ev: PointerEvent) => {
      if (mobileTopMenuRef.current && !mobileTopMenuRef.current.contains(ev.target as Node)) {
        setIsMobileMenuOpen(false);
      }
    };
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setIsMobileMenuOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isMobileMenuOpen]);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const dynamicGroupRef = useRef<THREE.Group | null>(null);
  const torusFieldGroupRef = useRef<THREE.Group | null>(null);
  const windBeltGroupRef = useRef<THREE.Group | null>(null);
  const atmosphereGlowRigRef = useRef<IntegratedAtmosphereGlowRig | null>(null);
  const dayNightMeshRef = useRef<THREE.Mesh | null>(null);
  const windAnimRef = useRef<{
    instancedMesh: THREE.InstancedMesh;
    streamlines: WindStreamlineSpec[];
  } | null>(null);

  const [observerLat, setObserverLat] = useState<number>(52.23);
  const [observerLon, setObserverLon] = useState<number>(21.01);
  const [observerName, setObserverName] = useState<string>('Warszawa (52,23° Pn.)');

  // Kanoniczne parametry korytarza Słońca i Księżyca w skali dysku 8,50
  const [summerPeakUnits, setSummerPeakUnits] = useState<number>(SUN_SUMMER_PEAK_Y);
  const [winterLowUnits, setWinterLowUnits] = useState<number>(SUN_WINTER_LOW_Y);
  const [moonHeightRatio, setMoonHeightRatio] = useState<number>(MOON_HEIGHT_RATIO_DEFAULT);

  // Wybiórczy widok tematyczny wg zasady Serca Ziemi (domyślnie aktywne tylko 2 z 8 powłok)
  const [activePresetId, setActivePresetId] = useState<ZonalThematicPresetId | 'custom'>(
    'main-spindle'
  );
  const [showCutaway, setShowCutaway] = useState<boolean>(false);
  const [showFallingDiskDrag, setShowFallingDiskDrag] = useState<boolean>(false);
  const [showFunnelPlanets, setShowFunnelPlanets] = useState<boolean>(true);

  // Warstwy wizualne zsynchronizowane z preferencjami autostartu
  const [showFourToruses, setShowFourToruses] = useState<boolean>(
    () => autostartPrefs.torusLayers.fourToruses
  );
  const [showHyperboloidSpindle, setShowHyperboloidSpindle] = useState<boolean>(
    () => autostartPrefs.torusLayers.hyperboloidSpindle
  );
  const [showWindCells, setShowWindCells] = useState<boolean>(
    () => autostartPrefs.torusLayers.windCells
  );
  const [showOzonosphere, setShowOzonosphere] = useState<boolean>(false);
  const [showDayNightOverlay, setShowDayNightOverlay] = useState<boolean>(
    () => autostartPrefs.torusLayers.dayNightOverlay
  );
  const [showDiskReferenceLines, setShowDiskReferenceLines] = useState<boolean>(
    () => autostartPrefs.torusLayers.diskReferenceLines
  );
  const diskRefRingsGroupRef = useRef<THREE.Group | null>(null);
  const [showCurvedRays, setShowCurvedRays] = useState<boolean>(false);
  const [showShadowProjection, setShowShadowProjection] = useState<boolean>(
    () => autostartPrefs.torusLayers.shadowProjection
  );

  // Konfiguracja 8 współosiowych powłok torusowych (widoczność startowa zawsze wybiórcza wg presetu)
  const [shellsConfig, setShellsConfig] = useState<Record<ZonalTorusShellId, ShellRuntimeConfig>>(
    () => {
      const defaults = buildDefaultShellConfigs('main-spindle');
      try {
        const saved = localStorage.getItem(STORAGE_KEY_ZONAL_TORUSES);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<
            Record<ZonalTorusShellId, Partial<ShellRuntimeConfig>>
          >;
          for (const id of ALL_ZONAL_TORUS_SHELL_IDS) {
            const patch = parsed?.[id];
            if (patch) {
              defaults[id] = {
                ...defaults[id],
                majorR:
                  typeof patch.majorR === 'number' && Number.isFinite(patch.majorR)
                    ? patch.majorR
                    : defaults[id].majorR,
                tubeR:
                  typeof patch.tubeR === 'number' && Number.isFinite(patch.tubeR)
                    ? patch.tubeR
                    : defaults[id].tubeR,
                scale:
                  typeof patch.scale === 'number' && Number.isFinite(patch.scale)
                    ? patch.scale
                    : defaults[id].scale,
                posY:
                  typeof patch.posY === 'number' && Number.isFinite(patch.posY)
                    ? patch.posY
                    : defaults[id].posY,
                opacity:
                  typeof patch.opacity === 'number' && Number.isFinite(patch.opacity)
                    ? patch.opacity
                    : defaults[id].opacity,
              };
            }
          }
        }
      } catch {}
      return defaults;
    }
  );
  const [selectedShellTab, setSelectedShellTab] = useState<ZonalTorusShellId | 'all'>(
    'golden_intertropical'
  );

  const [isPromptModalOpen, setIsPromptModalOpen] = useState<boolean>(false);
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [isRightDrawerOpen, setIsRightDrawerOpen] = useState<boolean>(false);
  const [isZonalLeftPanelOpen, setIsZonalLeftPanelOpen] = useState<boolean>(
    () => getAppViewportWidth() >= 1024
  );

  useEffect(() => {
    const shell = document.getElementById(APP_VIEWPORT_SHELL_ID);
    if (!shell || typeof ResizeObserver === 'undefined') return;
    let prevIsDesktop = shell.clientWidth >= 1024;
    const ro = new ResizeObserver(() => {
      const nextIsDesktop = shell.clientWidth >= 1024;
      if (nextIsDesktop !== prevIsDesktop) {
        prevIsDesktop = nextIsDesktop;
        setIsZonalLeftPanelOpen(nextIsDesktop);
      }
    });
    ro.observe(shell);
    return () => ro.disconnect();
  }, []);

  const activeShellCount = useMemo(
    () =>
      showFourToruses
        ? ALL_ZONAL_TORUS_SHELL_IDS.filter((id) => shellsConfig[id]?.visible).length
        : 0,
    [shellsConfig, showFourToruses]
  );

  const applyThematicPreset = (presetId: ZonalThematicPresetId) => {
    const spec = ZONAL_THEMATIC_PRESET_MAP[presetId];
    if (!spec) return;
    const activeSet = new Set<ZonalTorusShellId>(spec.activeShellIds);
    setActivePresetId(presetId);
    setShowFourToruses(true);
    setShellsConfig((prev) => {
      const next = { ...prev };
      for (const id of ALL_ZONAL_TORUS_SHELL_IDS) {
        const def = ZONAL_TORUS_SHELL_DEFS[id];
        next[id] = {
          ...prev[id],
          visible: activeSet.has(id),
          majorR: def.majorR,
          tubeR: def.tubeR,
          scale: 1.0,
          posY: def.posY,
          opacity: def.defaultOpacity,
        };
      }
      return next;
    });
    setShowHyperboloidSpindle(spec.showDielectricSpindle);
    setShowFunnelPlanets(spec.showFunnelPlanets);
    setShowFallingDiskDrag(spec.showFallingDiskDrag);
    setShowWindCells(spec.showWindStreamlines);
    setShowDayNightOverlay(spec.showDayNightOverlay);
    setShowOzonosphere(spec.showOzonosphere);
    setShowCurvedRays(spec.showCurvedRays);
    setShowShadowProjection(spec.showShadowProjection);

    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(
        spec.cameraPosition[0],
        spec.cameraPosition[1],
        spec.cameraPosition[2]
      );
      controlsRef.current.target.set(
        spec.cameraTarget[0],
        spec.cameraTarget[1],
        spec.cameraTarget[2]
      );
      controlsRef.current.update();
    }
  };

  const updateSingleShell = (id: ZonalTorusShellId, patch: Partial<ShellRuntimeConfig>) => {
    setActivePresetId('custom');
    if (patch.visible) {
      setShowFourToruses(true);
    }
    setShellsConfig((prev) => {
      const next = {
        ...prev,
        [id]: { ...prev[id], ...patch },
      };
      try {
        localStorage.setItem(STORAGE_KEY_ZONAL_TORUSES, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const resetAllToruses = () => {
    const presetToRestore: ZonalThematicPresetId =
      activePresetId !== 'custom' ? activePresetId : 'main-spindle';
    try {
      localStorage.removeItem(STORAGE_KEY_ZONAL_TORUSES);
    } catch {}
    setSummerPeakUnits(SUN_SUMMER_PEAK_Y);
    setWinterLowUnits(SUN_WINTER_LOW_Y);
    setMoonHeightRatio(MOON_HEIGHT_RATIO_DEFAULT);
    applyThematicPreset(presetToRestore);
  };

  const [de440Tick, setDe440Tick] = useState<number>(() => (isDe440KernelReady() ? 1 : 0));
  useEffect(() => {
    void ensureAllSpecKernelsLoaded();
    return subscribeDe440Kernel(() => setDe440Tick((v) => v + 1));
  }, []);

  // Stan progów osi i domów kosmogramu sprzężony z szerokością obserwatora (F10)
  const cosmogramState = useMemo(
    () => {
      void de440Tick;
      return computeObserverZonalCosmogramState(observerLat, observerLon, currentDate);
    },
    [observerLat, observerLon, currentDate, de440Tick]
  );

  // Pełne efemerydy planet zewnętrznych leja (Mars, Ceres, Jowisz, Saturn, Chiron, Uran, Neptun, Pluton)
  const astroData = useMemo(
    () => {
      void de440Tick;
      return calculateAstrologyData(
        currentDate,
        observerLat,
        observerLon,
        {},
        '',
        '',
        cosmogramState.activeHouseSystem
      );
    },
    [currentDate, observerLat, observerLon, cosmogramState.activeHouseSystem, de440Tick]
  );

  const ephemeris = useMemo(() => {
    void de440Tick;
    return computeEphemerisSnapshot(currentDate, undefined, undefined, undefined, false);
  }, [currentDate, de440Tick]);

  // Pozycja pod-słoneczna i pod-księżycowa na nieruchomej tarczy Ziemi o promieniu ośmiu i pół jednostki
  const celestialSubPoints = useMemo(() => {
    void de440Tick;
    const clampedLat = Math.max(-89.99, Math.min(89.99, observerLat));
    const clampedLon = Math.max(-180, Math.min(180, observerLon));
    const specFrame = buildSpecTimeAndEarthFrame(currentDate, clampedLat, clampedLon, 0);
    const gstHours = specFrame.gastDeg / 15.0;

    const wrapLon = (raHours: number) => {
      let lon = (raHours - gstHours) * 15.0;
      lon = ((((lon + 180) % 360) + 360) % 360) - 180;
      return lon;
    };

    let sunLat: number;
    let sunLon: number;
    let sunAltDeg: number;
    let sunAzDeg: number;
    let moonLat: number;
    let moonLon: number;
    let moonRaDeg: number;
    let moonEclLatDeg: number;
    let moonDistAu: number;
    let moonAltDeg: number;
    let moonAzDeg: number;

    if (isDe440KernelReady()) {
      const sunGeo = reduceBodyAstrometricAtFrame(10, specFrame, clampedLat, false);
      const sunTopo = reduceBodyAstrometricAtFrame(10, specFrame, clampedLat, true);
      const moonGeo = reduceBodyAstrometricAtFrame(301, specFrame, clampedLat, false);
      const moonTopo = reduceBodyAstrometricAtFrame(301, specFrame, clampedLat, true);
      if (sunGeo && sunTopo && moonGeo && moonTopo) {
        sunLat = sunGeo.decDeg;
        sunLon = wrapLon(sunGeo.raDeg / 15.0);
        sunAltDeg = sunTopo.altitudeDeg;
        sunAzDeg = sunTopo.azimuthDeg;
        moonLat = moonGeo.decDeg;
        moonRaDeg = moonGeo.raDeg;
        moonLon = wrapLon(moonGeo.raDeg / 15.0);
        moonEclLatDeg = moonGeo.latDeg;
        moonDistAu = moonGeo.distGeomAu;
        moonAltDeg = moonTopo.altitudeDeg;
        moonAzDeg = moonTopo.azimuthDeg;
      } else {
        const astroTime = Astronomy.MakeTime(currentDate);
        const observer = new Astronomy.Observer(clampedLat, clampedLon, 0);
        const eqSun = Astronomy.Equator(Astronomy.Body.Sun, astroTime, observer, true, true);
        const eqMoon = Astronomy.Equator(Astronomy.Body.Moon, astroTime, observer, true, true);
        const horSun = Astronomy.Horizon(astroTime, observer, eqSun.ra, eqSun.dec, 'normal');
        const horMoon = Astronomy.Horizon(astroTime, observer, eqMoon.ra, eqMoon.dec, 'normal');
        const geoMoon = evalMoonGeocentricEquatorialOfDate(currentDate.getTime());
        sunLat = eqSun.dec;
        sunLon = wrapLon(eqSun.ra);
        sunAltDeg = horSun.altitude;
        sunAzDeg = horSun.azimuth;
        moonLat = geoMoon.decDeg;
        moonRaDeg = geoMoon.raDeg;
        moonLon = wrapLon(geoMoon.raDeg / 15);
        moonEclLatDeg = geoMoon.eclLatDeg;
        moonDistAu = geoMoon.distAU;
        moonAltDeg = horMoon.altitude;
        moonAzDeg = horMoon.azimuth;
      }
    } else {
      const astroTime = Astronomy.MakeTime(currentDate);
      const observer = new Astronomy.Observer(clampedLat, clampedLon, 0);
      const eqSun = Astronomy.Equator(Astronomy.Body.Sun, astroTime, observer, true, true);
      const eqMoon = Astronomy.Equator(Astronomy.Body.Moon, astroTime, observer, true, true);
      const horSun = Astronomy.Horizon(astroTime, observer, eqSun.ra, eqSun.dec, 'normal');
      const horMoon = Astronomy.Horizon(astroTime, observer, eqMoon.ra, eqMoon.dec, 'normal');
      const geoMoon = evalMoonGeocentricEquatorialOfDate(currentDate.getTime());
      sunLat = eqSun.dec;
      sunLon = wrapLon(eqSun.ra);
      sunAltDeg = horSun.altitude;
      sunAzDeg = horSun.azimuth;
      moonLat = geoMoon.decDeg;
      moonRaDeg = geoMoon.raDeg;
      moonLon = wrapLon(geoMoon.raDeg / 15);
      moonEclLatDeg = geoMoon.eclLatDeg;
      moonDistAu = geoMoon.distAU;
      moonAltDeg = horMoon.altitude;
      moonAzDeg = horMoon.azimuth;
    }

    const sunRadiusUnits = R_EARTH_DISK * ((90 - sunLat) / 180);
    const sunHeightUnits = getToroidalSlopeHeight(
      sunRadiusUnits,
      R_EARTH_DISK,
      summerPeakUnits,
      winterLowUnits
    );

    const evalTorusMoonPoint = (
      decDeg: number,
      raDeg: number,
      eclLatDeg = 0,
      distAU?: number
    ): { r: number; y: number; lonDeg: number; world: THREE.Vector3 } => {
      const r = getLunarCorridorCoords(decDeg, eclLatDeg, 0, distAU).r;
      const distDelta =
        distAU !== undefined && Number.isFinite(distAU) && distAU > 0.0015
          ? THREE.MathUtils.clamp(distAU / MEAN_LUNAR_DISTANCE_AU - 1, -0.09, 0.09)
          : 0;
      const eclLatDeltaY = THREE.MathUtils.clamp(eclLatDeg, -5.5, 5.5) * 0.016;
      const y =
        (getToroidalSlopeHeight(
          r,
          R_EARTH_DISK,
          summerPeakUnits,
          winterLowUnits,
          LUNAR_MAX_STANDSTILL_DEC_DEG
        ) +
          eclLatDeltaY) *
        moonHeightRatio *
        (1 + 0.45 * distDelta);
      const lonDeg = wrapLon(raDeg / 15);
      const lonRad = (lonDeg * Math.PI) / 180;
      return {
        r,
        y,
        lonDeg,
        world: new THREE.Vector3(r * Math.sin(lonRad), y, r * Math.cos(lonRad)),
      };
    };

    const moonPt = evalTorusMoonPoint(
      moonLat,
      moonRaDeg,
      moonEclLatDeg,
      moonDistAu
    );
    const moonRadiusUnits = moonPt.r;
    const moonHeightUnits = moonPt.y;
    const draconicOrbit = getDraconicLunarOrbitEphemeris(currentDate, 160);

    const sunCircleRadiusKm = sunRadiusUnits * KM_PER_DISK_UNIT;
    const sunSpeedKmH = (2 * Math.PI * sunCircleRadiusKm) / 24.0;

    return {
      gstHours,
      sunLat,
      sunLon,
      sunRadiusUnits,
      sunHeightUnits,
      sunHeightKm: sunHeightUnits * KM_PER_DISK_UNIT,
      sunSpeedKmH,
      sunAltDeg,
      sunAzDeg,
      moonLat,
      moonLon,
      moonRadiusUnits,
      moonHeightUnits,
      moonHeightKm: moonHeightUnits * KM_PER_DISK_UNIT,
      moonAltDeg,
      moonAzDeg,
      moonPosWorld: moonPt.world,
      draconicOrbit,
      evalTorusMoonPoint,
    };
  }, [currentDate, observerLat, observerLon, summerPeakUnits, winterLowUnits, moonHeightRatio, de440Tick]);

  const latLonToDiskXZ = (latDeg: number, lonDeg: number, y = 0): THREE.Vector3 => {
    const r = R_EARTH_DISK * ((90 - latDeg) / 180);
    const ang = (lonDeg * Math.PI) / 180;
    return new THREE.Vector3(r * Math.sin(ang), y, r * Math.cos(ang));
  };

  // Inicjalizacja sceny przestrzennej dla współosiowego układu Torusów Strefowych na tarczy Ziemi
  useEffect(() => {
    if (torusSubMode !== 'four-toruses') return;
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05070b);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.08, 400);
    const initPreset =
      activePresetId !== 'custom'
        ? ZONAL_THEMATIC_PRESET_MAP[activePresetId]
        : ZONAL_THEMATIC_PRESET_MAP['main-spindle'];
    camera.position.set(
      initPreset.cameraPosition[0],
      initPreset.cameraPosition[1],
      initPreset.cameraPosition[2]
    );
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.6;
    controls.maxDistance = 110;
    controls.target.set(
      initPreset.cameraTarget[0],
      initPreset.cameraTarget[1],
      initPreset.cameraTarget[2]
    );
    controlsRef.current = controls;

    scene.add(new THREE.AmbientLight(0xffffff, 1.0));
    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
    dirLight.position.set(8, 22, 14);
    scene.add(dirLight);

    // Płaski dysk Ziemi (Płaszczyzna Bezwładności o promieniu 8,50)
    const diskGroup = new THREE.Group();
    scene.add(diskGroup);

    const holeR = R_OPEN_NORTH_EYE;
    const makePlanarRingGeo = (innerR: number, outerR: number, segs: number) => {
      const geo = new THREE.RingGeometry(innerR, outerR, segs, 6).rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        uv.setXY(i, (x + outerR) / (outerR * 2), 1 - (z + outerR) / (outerR * 2));
      }
      uv.needsUpdate = true;
      return geo;
    };

    const topGeo = makePlanarRingGeo(holeR, R_EARTH_DISK, isSoftwareGl ? 96 : 160);
    const earthTex = createGleasonEarthTexture();
    const topMat = isSoftwareGl
      ? new THREE.MeshBasicMaterial({ map: earthTex, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({
          map: earthTex,
          roughness: 0.85,
          metalness: 0.08,
          side: THREE.DoubleSide,
        });
    const topMesh = new THREE.Mesh(topGeo, topMat);
    diskGroup.add(topMesh);

    const sideMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(R_EARTH_DISK, R_EARTH_DISK, 0.24, isSoftwareGl ? 72 : 128, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    sideMesh.position.y = -0.12;
    diskGroup.add(sideMesh);

    const innerHoleRimMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(holeR, holeR, 0.24, 40, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
    );
    innerHoleRimMesh.position.y = -0.12;
    diskGroup.add(innerHoleRimMesh);

    const rimMesh = new THREE.Mesh(
      new THREE.TorusGeometry(R_EARTH_DISK, 0.014, 10, isSoftwareGl ? 72 : 128).rotateX(
        Math.PI / 2
      ),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      })
    );
    diskGroup.add(rimMesh);

    // Opcjonalne pierścienie pomocnicze stref (zwrotniki, równik, koła podbiegunowe i 4 progi postojów Księżyca) — domyślnie ukryte
    const diskRefRingsGroup = new THREE.Group();
    diskRefRingsGroup.visible = showDiskReferenceLines;
    diskRefRingsGroupRef.current = diskRefRingsGroup;
    diskGroup.add(diskRefRingsGroup);

    const rLunarMajorNorth = R_EARTH_DISK * ((90 - LUNAR_MAX_STANDSTILL_DEC_DEG) / 180);
    const rLunarMinorNorth = R_EARTH_DISK * ((90 - LUNAR_MIN_STANDSTILL_DEC_DEG) / 180);
    const rLunarMinorSouth = R_EARTH_DISK * ((90 + LUNAR_MIN_STANDSTILL_DEC_DEG) / 180);
    const rLunarMajorSouth = R_EARTH_DISK * ((90 + LUNAR_MAX_STANDSTILL_DEC_DEG) / 180);
    const canonicalBoundaryRings: Array<{
      r: number;
      color: number;
      opacity: number;
      dashed?: boolean;
    }> = [
      { r: R_ARCTIC_CIRCLE, color: 0x38bdf8, opacity: 0.72 },
      { r: rLunarMajorNorth, color: 0x34d399, opacity: 0.62, dashed: true },
      { r: R_TROPIC_CANCER, color: 0xf59e0b, opacity: 0.85 },
      { r: rLunarMinorNorth, color: 0x10b981, opacity: 0.5, dashed: true },
      { r: R_EQUATOR_CIRCLE, color: 0x10b981, opacity: 0.88 },
      { r: rLunarMinorSouth, color: 0x10b981, opacity: 0.5, dashed: true },
      { r: R_TROPIC_CAPRICORN, color: 0xf59e0b, opacity: 0.85 },
      { r: rLunarMajorSouth, color: 0x34d399, opacity: 0.62, dashed: true },
      { r: R_ANTARCTIC_CIRCLE, color: 0xc084fc, opacity: 0.75 },
    ];
    for (const br of canonicalBoundaryRings) {
      const pts: THREE.Vector3[] = [];
      const segs = 112;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(br.r * Math.sin(a), 0.005, br.r * Math.cos(a)));
      }
      if (br.dashed) {
        const dashRing = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineDashedMaterial({
            color: br.color,
            dashSize: 0.22,
            gapSize: 0.16,
            transparent: true,
            opacity: br.opacity,
          })
        );
        dashRing.computeLineDistances();
        diskRefRingsGroup.add(dashRing);
      } else {
        diskRefRingsGroup.add(
          new THREE.LineLoop(
            new THREE.BufferGeometry().setFromPoints(pts.slice(0, segs)),
            new THREE.LineBasicMaterial({
              color: br.color,
              transparent: true,
              opacity: br.opacity,
            })
          )
        );
      }
    }

    // Nakładka strefy dnia i nocy na powierzchni dysku
    const dayNightCanvas = document.createElement('canvas');
    dayNightCanvas.width = 512;
    dayNightCanvas.height = 512;
    const dayNightTex = new THREE.CanvasTexture(dayNightCanvas);
    const dayNightMesh = new THREE.Mesh(
      makePlanarRingGeo(holeR, R_EARTH_DISK, isSoftwareGl ? 80 : 128),
      new THREE.MeshBasicMaterial({
        map: dayNightTex,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    dayNightMesh.position.y = 0.002;
    dayNightMesh.renderOrder = 2;
    dayNightMesh.userData = { canvas: dayNightCanvas, texture: dayNightTex };
    scene.add(dayNightMesh);
    dayNightMeshRef.current = dayNightMesh;

    // Powłoka poświaty troposfery i ozonosfery dopasowana do promienia 8,50
    const atmosphereRig = createIntegratedAtmosphereGlowRig(
      R_EARTH_DISK,
      holeR,
      () => 0,
      1.0,
      isSoftwareGl ? 96 : 160,
      isSoftwareGl ? 48 : 80
    );
    scene.add(atmosphereRig.group);
    atmosphereGlowRigRef.current = atmosphereRig;

    const torusFieldGroup = new THREE.Group();
    scene.add(torusFieldGroup);
    torusFieldGroupRef.current = torusFieldGroup;

    const windBeltGroup = new THREE.Group();
    scene.add(windBeltGroup);
    windBeltGroupRef.current = windBeltGroup;

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);
    dynamicGroupRef.current = dynamicGroup;

    // Bezalokacyjne bufory robocze dla animacji grotów wiatrów przyziemnych
    const evalScratch: StreamlineEvalOut = { x: 0, y: 0, z: 0, tx: 0, ty: 1, tz: 0 };
    const tmpPos = new THREE.Vector3();
    const tmpDir = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3(1, 1, 1);
    const tmpMat4 = new THREE.Matrix4();
    const upAxisY = new THREE.Vector3(0, 1, 0);

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      const windAnim = windAnimRef.current;
      if (windAnim && windAnim.streamlines.length > 0) {
        const phase = (performance.now() * 0.00018) % 1;
        const { instancedMesh, streamlines } = windAnim;
        const nLoops = streamlines.length;
        for (let i = 0; i < nLoops; i++) {
          const spec = streamlines[i];
          for (let twin = 0; twin < 2; twin++) {
            const s = (spec.basePhaseOffset + phase + twin * 0.5) % 1;
            evaluateWindStreamlineInPlace(spec, s, evalScratch);
            tmpPos.set(evalScratch.x, evalScratch.y, evalScratch.z);
            tmpDir.set(evalScratch.tx, evalScratch.ty, evalScratch.tz);
            tmpQuat.setFromUnitVectors(upAxisY, tmpDir);
            // Nieco większy grot na dolnej gałęzi wiatru przyziemnego i w kominie, smuklejszy w górnym powrocie
            const env = 0.88 + 0.17 * Math.sin(Math.PI * 2 * s);
            tmpScale.setScalar(env);
            tmpMat4.compose(tmpPos, tmpQuat, tmpScale);
            instancedMesh.setMatrixAt(i * 2 + twin, tmpMat4);
          }
        }
        instancedMesh.instanceMatrix.needsUpdate = true;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    return () => {
      ro.disconnect();
      cancelAnimationFrame(animId);
      windAnimRef.current = null;
      clearThreeGroup(torusFieldGroup);
      clearThreeGroup(windBeltGroup);
      clearThreeGroup(dynamicGroup);
      clearThreeGroup(diskGroup);
      dayNightMesh.geometry.dispose();
      (dayNightMesh.material as THREE.Material).dispose();
      dayNightTex.dispose();
      atmosphereGlowRigRef.current?.dispose();
      controls.dispose();
      try {
        renderer.forceContextLoss();
      } catch {}
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [torusSubMode, isSoftwareGl]);

  const seasonalDayKey = Math.floor(currentDate.getTime() / (6 * 3600 * 1000));

  // Budowa wybiórczych powłok torusowych (6 komór Stokesa oddychających sezonowo z ITCZ), Przekroju i Wrzeciona
  useEffect(() => {
    if (torusSubMode !== 'four-toruses') return;
    const torusFieldGroup = torusFieldGroupRef.current;
    if (!torusFieldGroup) return;

    clearThreeGroup(torusFieldGroup);

    if (showFourToruses) {
      const stokesBounds = computeStokesCirculationBoundaries(
        new Date(seasonalDayKey * 6 * 3600 * 1000)
      );
      const surfaceIdxMap: Record<ZonalTorusId, number> = {
        polar_north: 0,
        ferrel_north: 1,
        hadley_north: 2,
        hadley_south: 3,
        ferrel_south: 4,
        polar_south: 5,
      };
      for (const shellId of ALL_ZONAL_TORUS_SHELL_IDS) {
        const cfg = shellsConfig[shellId];
        if (!cfg || !cfg.visible) continue;
        const def = ZONAL_TORUS_SHELL_DEFS[shellId];
        let effCfg = cfg;
        if (def.isSurfaceZonal && activePresetId !== 'custom') {
          const k = surfaceIdxMap[shellId as ZonalTorusId];
          const rIn = stokesBounds.boundaryRadii[k];
          const rOut = stokesBounds.boundaryRadii[k + 1];
          effCfg = {
            ...cfg,
            majorR: (rIn + rOut) * 0.5,
            tubeR: (rOut - rIn) * 0.5,
          };
        }
        torusFieldGroup.add(buildCoaxialTorusShellGroup(effCfg, showCutaway, isSoftwareGl));
      }
    }

    if (showHyperboloidSpindle) {
      torusFieldGroup.add(
        buildCoaxialSpindleAndFunnelStaticGroup(showCutaway, showFallingDiskDrag, isSoftwareGl)
      );
    }
  }, [
    torusSubMode,
    showFourToruses,
    showHyperboloidSpindle,
    showFallingDiskDrag,
    showCutaway,
    shellsConfig,
    activePresetId,
    seasonalDayKey,
    isSoftwareGl,
  ]);

  // Animowana warstwa 6 przeciwbieżnych komórek cyrkulacji Stokesa–Coriolisa 3D oraz komina ITCZ
  useEffect(() => {
    if (torusSubMode !== 'four-toruses') return;
    const windBeltGroup = windBeltGroupRef.current;
    if (!windBeltGroup) return;

    windAnimRef.current = null;
    clearThreeGroup(windBeltGroup);

    if (!showWindCells) return;

    // Filtruj pasy wiatrów tylko wtedy, gdy aktywne są wyłącznie wybrane komórki powierzchniowe bez pełnych kopuł
    const fullDiskActive =
      shellsConfig.turquoise_earth_torus.visible ||
      shellsConfig.dome_polar_upper.visible ||
      shellsConfig.dome_polar_lower.visible;
    const activeSurfaceSet = new Set<ZonalTorusId>();
    if (showFourToruses && !fullDiskActive) {
      for (const zid of SURFACE_ZONAL_TORUS_IDS) {
        if (shellsConfig[zid]?.visible) {
          activeSurfaceSet.add(zid);
        }
      }
      if (shellsConfig.golden_intertropical?.visible) {
        activeSurfaceSet.add('hadley_north');
        activeSurfaceSet.add('hadley_south');
      }
    }

    const windField = computeSurfaceCoriolisWindBelts(
      new Date(seasonalDayKey * 6 * 3600 * 1000),
      activeSurfaceSet.size > 0 ? activeSurfaceSet : undefined,
      isSoftwareGl
    );

    // Wywołanie 1: Sezonowo wędrujący komin ITCZ oraz kręgi wznoszenia frontów polarnych (~60° Pn./Pd.)
    const ringSegs = 96;
    const addBoundaryRing = (radius: number, colorHex: number, opacity: number, yPos = 0.018) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < ringSegs; i++) {
        const a = (i / ringSegs) * Math.PI * 2;
        pts.push(new THREE.Vector3(radius * Math.sin(a), yPos, radius * Math.cos(a)));
      }
      const loop = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity,
        })
      );
      loop.renderOrder = 6;
      windBeltGroup.add(loop);
    };

    addBoundaryRing(windField.itcz.itczRadiusUnits, 0xfde047, 0.94, 0.02);
    if (
      activeSurfaceSet.size === 0 ||
      (activeSurfaceSet.has('polar_north') && activeSurfaceSet.has('ferrel_north'))
    ) {
      addBoundaryRing(windField.stokesBoundaries.boundaryRadii[1], 0x38bdf8, 0.55, 0.016);
    }
    if (
      activeSurfaceSet.size === 0 ||
      (activeSurfaceSet.has('ferrel_south') && activeSurfaceSet.has('polar_south'))
    ) {
      addBoundaryRing(windField.stokesBoundaries.boundaryRadii[5], 0xc084fc, 0.55, 0.016);
    }

    if (windField.streamlines.length === 0) return;

    // Wywołanie 2: Zamknięte pętle 3D cyrkulacji Stokesa–Coriolisa (jaśniejsza gałąź dolna + komin, subtelny powrót górny)
    const segsPerLine = isSoftwareGl ? 20 : 28;
    const totalVerts = windField.streamlines.length * segsPerLine * 2;
    const linePos = new Float32Array(totalVerts * 3);
    const lineCol = new Float32Array(totalVerts * 3);
    const ptA: StreamlineEvalOut = { x: 0, y: 0, z: 0, tx: 0, ty: 1, tz: 0 };
    const ptB: StreamlineEvalOut = { x: 0, y: 0, z: 0, tx: 0, ty: 1, tz: 0 };
    const tmpC = new THREE.Color();

    const loopBrightness = (sVal: number) => 0.68 + 0.32 * Math.sin(Math.PI * 2 * sVal);

    let offset = 0;
    for (const spec of windField.streamlines) {
      tmpC.set(spec.colorHex);
      for (let sIdx = 0; sIdx < segsPerLine; sIdx++) {
        const s0 = sIdx / segsPerLine;
        const s1 = (sIdx + 1) / segsPerLine;
        evaluateWindStreamlineInPlace(spec, s0, ptA);
        evaluateWindStreamlineInPlace(spec, s1, ptB);
        const fade0 = loopBrightness(s0);
        const fade1 = loopBrightness(s1);

        linePos[offset] = ptA.x;
        linePos[offset + 1] = ptA.y;
        linePos[offset + 2] = ptA.z;
        lineCol[offset] = tmpC.r * fade0;
        lineCol[offset + 1] = tmpC.g * fade0;
        lineCol[offset + 2] = tmpC.b * fade0;

        linePos[offset + 3] = ptB.x;
        linePos[offset + 4] = ptB.y;
        linePos[offset + 5] = ptB.z;
        lineCol[offset + 3] = tmpC.r * fade1;
        lineCol[offset + 4] = tmpC.g * fade1;
        lineCol[offset + 5] = tmpC.b * fade1;
        offset += 6;
      }
    }

    const streamGeo = new THREE.BufferGeometry();
    streamGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
    streamGeo.setAttribute('color', new THREE.BufferAttribute(lineCol, 3));
    const streamMesh = new THREE.LineSegments(
      streamGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    streamMesh.renderOrder = 7;
    windBeltGroup.add(streamMesh);

    // Wywołanie 3: Instancjonowana siatka wyraźnych grotów kierunkowych (2 przeciwfazowe groty na każdą zamkniętą pętlę 3D)
    const coneGeo = new THREE.ConeGeometry(0.082, 0.27, 8);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
    });
    const instancedArrows = new THREE.InstancedMesh(
      coneGeo,
      coneMat,
      windField.streamlines.length * 2
    );
    const initMat = new THREE.Matrix4();
    const initPos = new THREE.Vector3();
    const initDir = new THREE.Vector3();
    const initQuat = new THREE.Quaternion();
    const initScale = new THREE.Vector3(1, 1, 1);
    const upY = new THREE.Vector3(0, 1, 0);

    windField.streamlines.forEach((spec, idx) => {
      tmpC.set(spec.colorHex).lerp(new THREE.Color(0xffffff), 0.18);
      for (let twin = 0; twin < 2; twin++) {
        const instIdx = idx * 2 + twin;
        const sInit = (spec.basePhaseOffset + twin * 0.5) % 1;
        instancedArrows.setColorAt(instIdx, tmpC);
        evaluateWindStreamlineInPlace(spec, sInit, ptA);
        initPos.set(ptA.x, ptA.y, ptA.z);
        initDir.set(ptA.tx, ptA.ty, ptA.tz);
        initQuat.setFromUnitVectors(upY, initDir);
        initScale.setScalar(0.88 + 0.17 * Math.sin(Math.PI * 2 * sInit));
        initMat.compose(initPos, initQuat, initScale);
        instancedArrows.setMatrixAt(instIdx, initMat);
      }
    });
    if (instancedArrows.instanceColor) {
      instancedArrows.instanceColor.needsUpdate = true;
    }
    instancedArrows.instanceMatrix.needsUpdate = true;
    instancedArrows.renderOrder = 8;
    windBeltGroup.add(instancedArrows);

    windAnimRef.current = {
      instancedMesh: instancedArrows,
      streamlines: windField.streamlines,
    };
  }, [
    torusSubMode,
    showWindCells,
    showFourToruses,
    shellsConfig,
    seasonalDayKey,
    isSoftwareGl,
  ]);

  // Aktualizacja Słońca, Księżyca, Równoleżnika Obserwatora, Planet Górnego Leja, Promieni i Terminatora
  useEffect(() => {
    if (torusSubMode !== 'four-toruses') return;
    const dynamicGroup = dynamicGroupRef.current;
    const dayNightMesh = dayNightMeshRef.current;
    if (!dynamicGroup || !dayNightMesh) return;

    clearThreeGroup(dynamicGroup);

    const {
      sunLat,
      sunLon,
      sunRadiusUnits,
      sunHeightUnits,
      sunAltDeg,
      sunAzDeg,
      moonLat,
      moonLon,
      moonPosWorld,
      draconicOrbit,
      evalTorusMoonPoint,
    } = celestialSubPoints;

    // 1. Położenie przestrzenne Słońca, Księżyca oraz Obserwatora na tarczy o promieniu 8,50
    const sunPosWorld = latLonToDiskXZ(sunLat, sunLon, sunHeightUnits);
    const sunSubDisk = latLonToDiskXZ(sunLat, sunLon, 0.004);
    const moonSubDisk = latLonToDiskXZ(moonLat, moonLon, 0.004);
    const obsPosWorld = latLonToDiskXZ(observerLat, observerLon, 0.015);

    const sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 22, 22),
      new THREE.MeshBasicMaterial({ color: 0xfde047 })
    );
    sunMesh.position.copy(sunPosWorld);
    dynamicGroup.add(sunMesh);

    dynamicGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([sunSubDisk, sunPosWorld]),
        new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.65 })
      )
    );

    const sunOrbitPts: THREE.Vector3[] = [];
    for (let i = 0; i < 112; i++) {
      const a = (i / 112) * Math.PI * 2;
      sunOrbitPts.push(
        new THREE.Vector3(
          sunRadiusUnits * Math.sin(a),
          sunHeightUnits,
          sunRadiusUnits * Math.cos(a)
        )
      );
    }
    dynamicGroup.add(
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(sunOrbitPts),
        new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.78 })
      )
    );

    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 18, 18),
      new THREE.MeshBasicMaterial({ color: 0x93c5fd })
    );
    moonMesh.position.copy(moonPosWorld);
    dynamicGroup.add(moonMesh);

    dynamicGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([moonSubDisk, moonPosWorld]),
        new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.55 })
      )
    );

    // Dynamiczna, otwarta orbita 3D Księżyca dla bieżącego miesiąca smoczego [☊_start .. ☊_koniec] (Meeus rozdz. 50–52)
    const moonOrbitPts = draconicOrbit.samples.map(
      (smp) => evalTorusMoonPoint(smp.decDeg, smp.raDeg, smp.eclLatDeg, smp.distAU).world
    );
    dynamicGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(moonOrbitPts),
        new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.9 })
      )
    );

    // Żywy okrąg równoleżnika obserwatora oraz znacznik punktu obserwacji na tarczy Ziemi (F10)
    const obsR = cosmogramState.observerRadiusUnits;
    if (obsR > 0.02) {
      const obsRingPts: THREE.Vector3[] = [];
      for (let i = 0; i < 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        obsRingPts.push(new THREE.Vector3(obsR * Math.sin(a), 0.016, obsR * Math.cos(a)));
      }
      const obsLoop = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(obsRingPts),
        new THREE.LineBasicMaterial({
          color: cosmogramState.activeThreshold ? 0xfde047 : 0xfb7185,
          transparent: true,
          opacity: 0.95,
        })
      );
      obsLoop.renderOrder = 10;
      dynamicGroup.add(obsLoop);
    }

    const obsPin = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    obsPin.position.copy(obsPosWorld);
    obsPin.renderOrder = 12;
    dynamicGroup.add(obsPin);

    // 2. Planety w przewężeniu Ceres oraz w rozszerzającym się górnym kielichu planetarnym (F8)
    if (showHyperboloidSpindle && showFunnelPlanets) {
      let ceresWorldPos: THREE.Vector3 | null = null;
      let jupiterWorldPos: THREE.Vector3 | null = null;

      for (const pSpec of CANONICAL_FUNNEL_PLANETS) {
        const ephemPos = astroData.positions.find((p) => p.id === pSpec.id);
        const decDeg = ephemPos?.dec ?? 0;
        const geoLonDeg = ephemPos?.geoLon ?? ephemPos?.lon ?? 0;
        const isRetro = Boolean(ephemPos?.isRetro);

        const yEff = pSpec.baseY + (decDeg / 28.6) * pSpec.decSwing;
        const rOrbit = pSpec.isThroatRelay ? R_SPINDLE_THROAT : getCoaxialFunnelRadiusAtY(yEff);
        const lonRad = (geoLonDeg * Math.PI) / 180;
        const worldPos = new THREE.Vector3(
          rOrbit * Math.sin(lonRad),
          yEff,
          rOrbit * Math.cos(lonRad)
        );

        if (pSpec.id === 'Ceres') ceresWorldPos = worldPos;
        if (pSpec.id === 'Jupiter') jupiterWorldPos = worldPos;

        // Współosiowy okrąg orbity planety na jej piętrze w leju
        const orbPts: THREE.Vector3[] = [];
        for (let i = 0; i < 84; i++) {
          const a = (i / 84) * Math.PI * 2;
          orbPts.push(new THREE.Vector3(rOrbit * Math.sin(a), yEff, rOrbit * Math.cos(a)));
        }
        dynamicGroup.add(
          new THREE.LineLoop(
            new THREE.BufferGeometry().setFromPoints(orbPts),
            new THREE.LineBasicMaterial({
              color: isRetro ? 0xf43f5e : new THREE.Color(pSpec.colorHex),
              transparent: true,
              opacity: isRetro ? 0.82 : 0.45,
            })
          )
        );

        const pMesh = new THREE.Mesh(
          new THREE.SphereGeometry(pSpec.sphereRadius, 16, 16),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(pSpec.colorHex) })
        );
        pMesh.position.copy(worldPos);
        dynamicGroup.add(pMesh);

        if (pSpec.hasPlanetaryRing) {
          const satRing = new THREE.Mesh(
            new THREE.RingGeometry(pSpec.sphereRadius * 1.45, pSpec.sphereRadius * 2.35, 32).rotateX(
              -Math.PI / 2.4
            ),
            new THREE.MeshBasicMaterial({
              color: 0xfde68a,
              transparent: true,
              opacity: 0.72,
              side: THREE.DoubleSide,
            })
          );
          satRing.position.copy(worldPos);
          dynamicGroup.add(satRing);
        }

        const retroSuffix = isRetro ? ' ℞' : '';
        const badge = createTextBadgeSprite(
          `${pSpec.namePl} ${pSpec.symbol}${retroSuffix}`,
          isRetro ? '#f43f5e' : pSpec.colorHex,
          2.15
        );
        badge.position.set(worldPos.x, worldPos.y + pSpec.sphereRadius + 0.34, worldPos.z);
        dynamicGroup.add(badge);
      }

      // Osiowy przekaźnik energii w środku przewężenia Pasa Planetoid łączący Ceres z Jowiszem
      const throatCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 14, 14),
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.85,
        })
      );
      throatCore.position.set(0, HOURGLASS_NECK_Y, 0);
      dynamicGroup.add(throatCore);

      if (ceresWorldPos && jupiterWorldPos) {
        const relayPts = [
          ceresWorldPos,
          new THREE.Vector3(0, HOURGLASS_NECK_Y, 0),
          new THREE.Vector3(0, SPINDLE_POLARIS_APEX_Y, 0),
          jupiterWorldPos,
        ];
        dynamicGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(relayPts),
            new THREE.LineBasicMaterial({
              color: 0xfbbf24,
              transparent: true,
              opacity: 0.82,
            })
          )
        );
      }
    }

    const holeR = GLEASON_HOLE_FRAC * R_EARTH_DISK;
    const atmosphereRig = atmosphereGlowRigRef.current;
    if (atmosphereRig) {
      atmosphereRig.group.visible = showOzonosphere;
      if (showOzonosphere) {
        atmosphereRig.updateSunAngles(sunLat, sunLon);
      }
    }

    const getAtmoYAtXZ = (wx: number, wz: number, which: 'ozonePeak' | 'ozoneTop'): number => {
      const rLocal = THREE.MathUtils.clamp(Math.hypot(wx, wz), holeR, R_EARTH_DISK);
      const prof = getOfficialAtmosphereAltitudesKm(rLocal, R_EARTH_DISK, holeR);
      const km = which === 'ozonePeak' ? prof.ozonePeakKm : prof.ozoneTopKm;
      return kmToDiskUnits(km, R_EARTH_DISK, 1.0);
    };

    const makeRayArrow = (tip: THREE.Vector3, dir: THREE.Vector3, colorHex: number) => {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.055, 0.2, 10),
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92 })
      );
      cone.position.copy(tip);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      return cone;
    };

    // 3. Krzywoliniowe promienie słoneczne oraz rozpraszanie w powłoce ozonosfery
    if (showCurvedRays) {
      if (showOzonosphere) {
        const subOzY = getAtmoYAtXZ(sunPosWorld.x, sunPosWorld.z, 'ozonePeak');
        const subOzHalo = new THREE.Mesh(
          new THREE.RingGeometry(0.1, 0.26, 28).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        );
        subOzHalo.position.set(sunPosWorld.x, subOzY, sunPosWorld.z);
        dynamicGroup.add(subOzHalo);
      }

      const tracer = getSharedPlebanskiRayTracer(R_EARTH_DISK);
      const diskOrigin = new THREE.Vector3(0, 0, 0);
      const sDecRad = (sunLat * Math.PI) / 180;
      const sLonRad = (sunLon * Math.PI) / 180;
      const uSun = new THREE.Vector3(
        Math.cos(sDecRad) * Math.cos(sLonRad),
        Math.cos(sDecRad) * Math.sin(sLonRad),
        Math.sin(sDecRad)
      );
      const eEastSun = new THREE.Vector3(-Math.sin(sLonRad), Math.cos(sLonRad), 0);
      const eNorthSun = new THREE.Vector3(
        -Math.sin(sDecRad) * Math.cos(sLonRad),
        -Math.sin(sDecRad) * Math.sin(sLonRad),
        Math.cos(sDecRad)
      );
      const reachRad = (90.8333 * Math.PI) / 180;
      const cg = Math.cos(reachRad);
      const sg = Math.sin(reachRad);

      for (let f = 0; f < 12; f++) {
        const psi = (f / 12) * Math.PI * 2;
        const cb = Math.cos(psi);
        const sb = Math.sin(psi);
        const px = cg * uSun.x + sg * (cb * eEastSun.x + sb * eNorthSun.x);
        const py = cg * uSun.y + sg * (cb * eEastSun.y + sb * eNorthSun.y);
        const pz = THREE.MathUtils.clamp(
          cg * uSun.z + sg * (cb * eEastSun.z + sb * eNorthSun.z),
          -1,
          1
        );
        const tLat = (Math.asin(pz) * 180) / Math.PI;
        const tLon = (Math.atan2(py, px) * 180) / Math.PI;
        const termPt = latLonToDiskXZ(tLat, tLon, 0.004);
        if (termPt.distanceTo(sunSubDisk) < 0.25) continue;

        const tLatR = (tLat * Math.PI) / 180;
        const tLonR = (tLon * Math.PI) / 180;
        const dLonSun = sLonRad - tLonR;
        const azToSunRad = Math.atan2(
          Math.sin(dLonSun) * Math.cos(sDecRad),
          Math.cos(tLatR) * Math.sin(sDecRad) -
            Math.sin(tLatR) * Math.cos(sDecRad) * Math.cos(dLonSun)
        );
        const azAwayDeg = (((azToSunRad * 180) / Math.PI + 180) % 360 + 360) % 360;

        const eNorthT = new THREE.Vector3(-Math.sin(tLonR), 0, -Math.cos(tLonR));
        const eEastT = new THREE.Vector3(Math.cos(tLonR), 0, -Math.sin(tLonR));
        const termArrival = new THREE.Vector3()
          .addScaledVector(eNorthT, Math.cos(azToSunRad))
          .addScaledVector(eEastT, Math.sin(azToSunRad))
          .add(new THREE.Vector3(0, 0.02, 0))
          .normalize();

        const fanDown = tracer.traceSourceToObserverGeodesic({
          sourceWorld: sunPosWorld,
          targetWorld: termPt,
          arrivalFromSourceWorld: termArrival,
          diskCenterWorld: diskOrigin,
          diskRotYRad: 0,
          samples: 24,
        });

        const fanUpPts = tracer.traceSkyRay(tLat, tLon, 0.06, azAwayDeg, {
          diskCenterWorld: diskOrigin,
          stepSize: 0.14,
          maxSteps: 28,
          maxArcLenUnits: 2.35,
        });
        if (fanUpPts.length > 0) fanUpPts[0].copy(termPt);

        dynamicGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(fanDown.getPoints(24)),
            new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.36 })
          ),
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(fanUpPts),
            new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.34 })
          )
        );
      }

      const obsLonRad = (observerLon * Math.PI) / 180;
      const northDir = new THREE.Vector3(-Math.sin(obsLonRad), 0, -Math.cos(obsLonRad));
      const eastDir = new THREE.Vector3(Math.cos(obsLonRad), 0, -Math.sin(obsLonRad));
      const upDir = new THREE.Vector3(0, 1, 0);

      if (sunAltDeg >= -0.8333) {
        const altRad = (Math.max(0.8, sunAltDeg) * Math.PI) / 180;
        const azRad = (sunAzDeg * Math.PI) / 180;

        const apparentArrivalDir = new THREE.Vector3()
          .addScaledVector(northDir, Math.cos(altRad) * Math.cos(azRad))
          .addScaledVector(eastDir, Math.cos(altRad) * Math.sin(azRad))
          .addScaledVector(upDir, Math.sin(altRad))
          .normalize();

        const curve = tracer.traceSourceToObserverGeodesic({
          sourceWorld: sunPosWorld,
          targetWorld: obsPosWorld,
          arrivalFromSourceWorld: apparentArrivalDir,
          diskCenterWorld: diskOrigin,
          diskRotYRad: 0,
          samples: 40,
        });

        dynamicGroup.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(curve, 40, 0.025, 8, false),
            new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.96 })
          )
        );

        if (showOzonosphere) {
          const tTop = findCurveLayerIntersectionT(curve, (wx, wz) =>
            getAtmoYAtXZ(wx, wz, 'ozoneTop')
          );
          const ozTopHit = curve.getPoint(tTop);
          const tanDir = curve.getTangent(tTop).normalize();
          const hRay = new THREE.Vector3(tanDir.x, 0, tanDir.z);
          if (hRay.lengthSq() > 1e-6) hRay.normalize();
          else hRay.set(1, 0, 0);

          const rMid = ozTopHit
            .clone()
            .addScaledVector(hRay, 0.55)
            .add(new THREE.Vector3(0, 0.38, 0));
          const rTip = ozTopHit
            .clone()
            .addScaledVector(hRay, 1.15)
            .add(new THREE.Vector3(0, 0.85, 0));
          const rCurve = new THREE.QuadraticBezierCurve3(ozTopHit, rMid, rTip);
          const rTipDir = rTip.clone().sub(rMid).normalize();

          dynamicGroup.add(
            new THREE.Mesh(
              new THREE.TubeGeometry(rCurve, 18, 0.016, 6, false),
              new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.9 })
            ),
            makeRayArrow(rTip, rTipDir, 0x7dd3fc)
          );
        }
      } else {
        // Punkt styczności geodezyjnej na terminatorze w płaszczyźnie wielkiego koła Słońce–Obserwator
        const obsLatRad = (observerLat * Math.PI) / 180;
        const uObs = new THREE.Vector3(
          Math.cos(obsLatRad) * Math.cos(obsLonRad),
          Math.cos(obsLatRad) * Math.sin(obsLonRad),
          Math.sin(obsLatRad)
        );
        const tangentPlane = uObs
          .clone()
          .addScaledVector(uSun, -uObs.dot(uSun));
        if (tangentPlane.lengthSq() < 1e-8) tangentPlane.copy(eNorthSun);
        else tangentPlane.normalize();

        const uGraze = uSun
          .clone()
          .multiplyScalar(cg)
          .addScaledVector(tangentPlane, sg)
          .normalize();
        const gLat = (Math.asin(THREE.MathUtils.clamp(uGraze.z, -1, 1)) * 180) / Math.PI;
        const gLon = (Math.atan2(uGraze.y, uGraze.x) * 180) / Math.PI;
        const grazePt = latLonToDiskXZ(gLat, gLon, 0.004);

        const gLatR = (gLat * Math.PI) / 180;
        const gLonR = (gLon * Math.PI) / 180;
        const dLonSun = sLonRad - gLonR;
        const azToSunRad = Math.atan2(
          Math.sin(dLonSun) * Math.cos(sDecRad),
          Math.cos(gLatR) * Math.sin(sDecRad) -
            Math.sin(gLatR) * Math.cos(sDecRad) * Math.cos(dLonSun)
        );
        const azAwayDeg = (((azToSunRad * 180) / Math.PI + 180) % 360 + 360) % 360;

        const eNorthG = new THREE.Vector3(-Math.sin(gLonR), 0, -Math.cos(gLonR));
        const eEastG = new THREE.Vector3(Math.cos(gLonR), 0, -Math.sin(gLonR));
        const grazeArrival = new THREE.Vector3()
          .addScaledVector(eNorthG, Math.cos(azToSunRad))
          .addScaledVector(eEastG, Math.sin(azToSunRad))
          .add(new THREE.Vector3(0, 0.02, 0))
          .normalize();

        const downToTerm = tracer.traceSourceToObserverGeodesic({
          sourceWorld: sunPosWorld,
          targetWorld: grazePt,
          arrivalFromSourceWorld: grazeArrival,
          diskCenterWorld: diskOrigin,
          diskRotYRad: 0,
          samples: 32,
        });

        const passDist = Math.max(1.2, obsPosWorld.distanceTo(grazePt));
        const rk4MissPts = tracer.traceSkyRay(gLat, gLon, 0.06, azAwayDeg, {
          diskCenterWorld: diskOrigin,
          stepSize: 0.12,
          maxSteps: 95,
          maxArcLenUnits: Math.min(8.2, passDist * 1.28 + 1.0),
        });
        if (rk4MissPts.length > 0) rk4MissPts[0].copy(grazePt);

        const missCurve = new THREE.CatmullRomCurve3(
          rk4MissPts.length >= 2
            ? rk4MissPts
            : [grazePt.clone(), obsPosWorld.clone().add(new THREE.Vector3(0, 1.2, 0))],
          false,
          'centripetal',
          0.5
        );
        const missTip = missCurve.getPoint(1);
        const missDir = missCurve.getTangent(1).normalize();

        dynamicGroup.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(downToTerm, 30, 0.022, 8, false),
            new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 })
          ),
          new THREE.Mesh(
            new THREE.TubeGeometry(missCurve, 28, 0.022, 8, false),
            new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.92 })
          ),
          makeRayArrow(missTip, missDir, 0xfb923c)
        );
      }
    }

    // 4. Naciągnięty stożek cienia 3D i rzeczywisty ślad zaćmienia (WGS-84) zakotwiczony na dysku
    const torusEclipseState = evaluateDiskEclipseOpticsState(
      currentDate,
      Math.max(0.5, sunPosWorld.y),
      Math.max(0.25, moonPosWorld.y)
    );
    if (
      showShadowProjection &&
      (torusEclipseState.hasActiveSolarEclipse || torusEclipseState.hasActiveLunarEclipse)
    ) {
      const eclBuilt = buildFlatDiskStretchedEclipse3DGroup({
        eclipseState: torusEclipseState,
        sunWorldPos: sunPosWorld,
        moonWorldPos: moonPosWorld,
        diskCenterWorld: new THREE.Vector3(0, 0, 0),
        diskRotY: 0,
        rDisk: R_EARTH_DISK,
        concavityMultiplier: 0,
        useGoldenPhiMetric: false,
        showLabels: true,
      });
      dynamicGroup.add(eclBuilt.diskLocalGroup, eclBuilt.worldSpaceGroup);
    }

    if (diskRefRingsGroupRef.current) {
      diskRefRingsGroupRef.current.visible = showDiskReferenceLines;
    }

    // 5. Terminator strefy dnia, nocy oraz cieni zaćmień na dysku Ziemi
    dayNightMesh.visible = showDayNightOverlay;
    if (showDayNightOverlay) {
      const { canvas, texture } = dayNightMesh.userData as {
        canvas: HTMLCanvasElement;
        texture: THREE.CanvasTexture;
      };
      const moonIllumFrac = (1 - Math.cos((ephemeris.moonElongationDeg * Math.PI) / 180)) * 0.5;
      const { shadow: tShadow, lunarShadow: tLunarShadow } = torusEclipseState.snapshot;
      paintDiskDayNightAndLunarOverlay(
        canvas,
        sunLat,
        sunLon,
        moonLat,
        moonLon,
        ephemeris.moonDistanceKm / 149597870.7,
        moonIllumFrac,
        showShadowProjection
          ? {
              solar: torusEclipseState.hasActiveSolarEclipse
                ? {
                    active: true,
                    latDeg: tShadow.latDeg,
                    lonDeg: tShadow.lonDeg,
                    umbraRadiusKm: tShadow.umbraRadiusKm,
                    penumbraRadiusKm: tShadow.penumbraRadiusKm,
                    isAnnular: tShadow.umbraRadiusKm < 0,
                    maxObscuration: tShadow.maxLocalObscuration,
                    snapshot: torusEclipseState.snapshot,
                  }
                : undefined,
              lunar: torusEclipseState.hasActiveLunarEclipse
                ? {
                    active: true,
                    umbralMagnitude: Math.max(0, tLunarShadow.umbralMagnitude),
                    penumbralMagnitude: Math.max(0, tLunarShadow.penumbralMagnitude),
                    isTotal: torusEclipseState.lunarKind === 'TOTAL',
                  }
                : undefined,
            }
          : undefined
      );
      texture.needsUpdate = true;
    }
  }, [
    celestialSubPoints,
    cosmogramState.observerRadiusUnits,
    cosmogramState.activeThreshold,
    astroData,
    ephemeris,
    observerLat,
    observerLon,
    showHyperboloidSpindle,
    showFunnelPlanets,
    showCurvedRays,
    showOzonosphere,
    showShadowProjection,
    showDayNightOverlay,
    showDiskReferenceLines,
    torusSubMode,
  ]);

  const guideFullTextPl = useMemo(
    () => `${ZONAL_TORUSES_GUIDE_TITLE_PL}\n\n${ZONAL_TORUSES_GUIDE_PARAGRAPHS_PL.join('\n\n')}`,
    []
  );

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(guideFullTextPl);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

  const toggleZonalLayer = (
    key: keyof TorusLayersPrefs,
    setter: React.Dispatch<React.SetStateAction<boolean>>,
    label: string
  ) => {
    handleSmartClick(
      `torus-layer-${key}`,
      () => setter((v) => !v),
      () => {
        const nextAuto = !autostartPrefs.torusLayers[key];
        setter(nextAuto);
        updateAutostartPrefs(
          (prev) => ({
            ...prev,
            torusLayers: {
              ...prev.torusLayers,
              [key]: nextAuto,
            },
          }),
          { label: `Torusy Strefowe: ${label}`, enabled: nextAuto }
        );
      }
    );
  };

  const jumpToSeasonIso = (monthDayIso: string) => {
    const isoYear = currentDate.toISOString().slice(0, 4);
    setIsRealTimeLive(false);
    setCurrentDate(new Date(`${isoYear}-${monthDayIso}T10:00:00.000Z`));
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#05070b] text-slate-100 overflow-hidden select-none">
      {/* PASEK GÓRNY Z PRZEŁĄCZNIKIEM TRYBÓW TORUSA ORAZ NAWIGACJĄ ZAKŁADEK */}
      <header
        ref={mobileTopMenuRef}
        className="relative px-2.5 sm:px-3 py-1.5 lg:py-0 lg:h-11 bg-slate-950/95 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1.5 lg:gap-2 shrink-0 z-40"
      >
        <div className="flex items-center justify-between lg:justify-start gap-2 min-w-0">
          <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-0.5 rounded-xl min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              data-testid="torus-submode-dual-polar"
              onClick={() => setTorusSubMode('dual-polar')}
              className={`h-6 px-2 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                torusSubMode === 'dual-polar'
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/80'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
              title="Widok dwu-biegunowy z nieruchomą tarczą horoskopu, współosiowym wrzecionem dielektrycznym i ruchem obiegowym dysku Ziemi"
            >
              <span className="sm:hidden">Dwu-biegunowy</span>
              <span className="hidden sm:inline">Układ Dwu-biegunowy</span>
            </button>
            <button
              type="button"
              data-testid="torus-submode-zonal"
              onClick={() => setTorusSubMode('four-toruses')}
              className={`h-6 px-2 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                torusSubMode === 'four-toruses'
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/80'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
              title="Współosiowe torusy strefowe na dysku Ziemi, komórki wiatrów przyziemnych i progi osi kosmogramu"
            >
              <span className="sm:hidden">Strefowe</span>
              <span className="hidden sm:inline">Torusy Strefowe</span>
            </button>
            <button
              type="button"
              data-testid="torus-submode-double-torus-phi"
              onClick={() => setTorusSubMode('double-torus-phi')}
              className={`h-6 px-2 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                torusSubMode === 'double-torus-phi'
                  ? 'bg-amber-500/25 text-amber-200 border border-amber-400/80'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
              title="Podwójny Torus (φ): model przestrzenny podwójnego torusa i horyzontów Kerra z edytorem przekroju opartym na złotych proporcjach oraz dokładnych wymiarach dysku"
            >
              <span className="sm:hidden">Podwójny φ</span>
              <span className="hidden sm:inline">Podwójny Torus (φ)</span>
            </button>
            <button
              type="button"
              data-testid="torus-submode-trilobe-3d"
              onClick={() => setTorusSubMode('trilobe-3d')}
              className={`h-6 px-2 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                torusSubMode === 'trilobe-3d'
                  ? 'bg-purple-500/25 text-purple-200 border border-purple-400/80'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
              title="Trójdzielne Wrzeciono 3D (m = 3): wirnik Reuleaux stałej szerokości z 3 satelitami co 120° i skrętem śrubowym S, scalenie 3 wrzecion oraz 3 cyklidy Dupina z kołami Hopfa–Villarceau"
            >
              <span className="sm:hidden">Wrzeciono m=3</span>
              <span className="hidden sm:inline">Wrzeciono 3D (m=3)</span>
            </button>
            <button
              type="button"
              data-testid="torus-submode-two-bowls-crank"
              onClick={() => setTorusSubMode('two-bowls-crank')}
              className={`h-6 px-2 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                torusSubMode === 'two-bowls-crank'
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/80'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
              title="Dwie Wklęsłe Misy i Wał Korbowy 3D: górny i dolny dysk wokół spiralnie zapadającego się Serca Ziemi, czerwony i niebieski torus Wschód–Zachód, wrzeciono Werteksu przez oba równiki, hiperbola 72° (złote pi 3,1446) i przekładnia 3 i 4"
            >
              <span className="sm:hidden">Dwie Misy 3D</span>
              <span className="hidden sm:inline">Dwie Misy i Korba 3D</span>
            </button>
            <button
              type="button"
              data-testid="torus-submode-stojan-os-s"
              onClick={() => setTorusSubMode('stojan-os-s')}
              className={`h-6 px-2 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                torusSubMode === 'stojan-os-s'
                  ? 'bg-teal-500/25 text-teal-200 border border-teal-400/80'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
              title="Prostokąt Wheelera i 3–4–5: centralny Pulsar (Serce Ziemi) ściśnięty między dwiema bliskimi misami bizmutowymi Apoloniusza (dno 1/φ⁴, rant 1/φ², kąt rozwarcia 53,13° z trójkąta 3–4–5), bezpoślizgowa przekładnia korbowa 3 w 4, szereg 5 pełnokołowych torusów w złotym podziale φ na osi poziomej oraz efemerydalna Fortuna (+) i Duch (−) ze skokiem synodycznym"
            >
              <span className="sm:hidden">Prostokąt 3–4–5</span>
              <span className="hidden sm:inline">Prostokąt Wheelera i 3–4–5</span>
            </button>
          </div>

          <button
            type="button"
            data-testid="mobile-menu-toggle"
            aria-label={isMobileMenuOpen ? 'Zwiń menu zakładek' : 'Rozwiń menu zakładek'}
            aria-expanded={isMobileMenuOpen}
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            title={isMobileMenuOpen ? 'Zwiń menu zakładek' : 'Rozwiń menu zakładek'}
            className={`lg:hidden w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
              isMobileMenuOpen
                ? 'bg-sky-500/25 text-sky-200 border-sky-400/80'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
            }`}
          >
            {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {/* Komputerowy poziomy pasek zakładek (>= lg) */}
        <div className="hidden lg:flex items-center min-w-0 max-w-full">
          {onSelectTab ? (
            <TopWorkspaceNavBar activeTab={activeTab} onSelectTab={onSelectTab} compactMobile />
          ) : (
            <button
              type="button"
              onClick={onSwitchToKosmogram}
              className="h-7 px-2.5 rounded-lg bg-sky-500/25 border border-sky-400/70 text-sky-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Powrót</span>
            </button>
          )}
        </div>

        {/* Mobilne menu zakładek rozwijane z góry po prawej w dół (< lg) */}
        {isMobileMenuOpen && (
          <div
            data-testid="mobile-top-menu-drawer"
            className="lg:hidden absolute right-2 top-full mt-1.5 z-50 animate-menu-slide-down"
          >
            {onSelectTab ? (
              <TopWorkspaceNavBar
                activeTab={activeTab}
                onSelectTab={(nextTab) => {
                  const shouldClose = nextTab !== activeTab;
                  onSelectTab(nextTab);
                  if (shouldClose) setIsMobileMenuOpen(false);
                }}
                verticalMobile
              />
            ) : (
              <button
                type="button"
                onClick={onSwitchToKosmogram}
                className="h-8 px-3 rounded-xl bg-slate-950/95 border border-sky-400/70 text-sky-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xl"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Powrót</span>
              </button>
            )}
          </div>
        )}
      </header>

      {/* GŁÓWNA PRZESTRZEŃ ROBOCZA */}
      {torusSubMode === 'dual-polar' ? (
        <DualPolarHornTorusView
          currentDate={currentDate}
          setCurrentDate={setCurrentDate}
          isSimulating={isSimulating}
          setIsSimulating={setIsSimulating}
          simSpeed={simSpeed}
          setSimSpeed={setSimSpeed}
          simDirection={simDirection}
          setSimDirection={setSimDirection}
          isRealTimeLive={isRealTimeLive}
          setIsRealTimeLive={setIsRealTimeLive}
        />
      ) : torusSubMode === 'double-torus-phi' ? (
        <DoubleTorusGoldenStudioView />
      ) : torusSubMode === 'trilobe-3d' ? (
        <TrilobeSpindle3DView />
      ) : torusSubMode === 'two-bowls-crank' ? (
        <WidokDwochMisIKorby3D />
      ) : torusSubMode === 'stojan-os-s' ? (
        <WidokStojanaZOsiS currentDate={currentDate} />
      ) : (
        <div className="flex-1 relative min-h-0 overflow-hidden bg-[#05070b]">
          {/* PŁÓTNO PRZESTRZENNE WSPÓŁOSIOWYCH TORUSÓW STREFOWYCH */}
          <div ref={mountRef} className="w-full h-full relative bg-[#05070b] touch-none" />

          {/* LEWY PANEL STEROWANIA: WYBIÓRCZE WIDOKI TEMATYCZNE (F9) ORAZ WIATRY I PROGI KOSMOGRAMU (F10) */}
          {!isZonalLeftPanelOpen ? (
            <button
              type="button"
              data-testid="zonal-left-panel-open"
              onClick={() => setIsZonalLeftPanelOpen(true)}
              className="absolute left-2 top-2 z-20 px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-amber-400/50 text-amber-200 hover:text-white hover:border-amber-300 shadow-2xl backdrop-blur-md text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
              title="Pokaż panel ujęć tematycznych i progów kosmogramu"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Panel stref ({activeShellCount}/{ALL_ZONAL_TORUS_SHELL_IDS.length})</span>
            </button>
          ) : (
            <div className="absolute left-2 top-2 bottom-2 z-20 w-72 sm:w-80 max-w-[calc(100%-3.5rem)] overflow-y-auto space-y-2 pr-0.5 pointer-events-auto custom-scrollbar">
              {/* Karta F9: Cztery wybiórcze ujęcia tematyczne wg zasady Serca Ziemi */}
              <div className="bg-slate-950/90 border border-slate-800/90 rounded-xl p-2.5 shadow-2xl backdrop-blur-md space-y-2">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1 min-w-0">
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span className="truncate">Ujęcia Tematyczne Serca Ziemi</span>
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      data-testid="zonal-active-torus-count"
                      className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-[10px] font-semibold text-sky-200 whitespace-nowrap"
                    >
                      {activeShellCount} z {ALL_ZONAL_TORUS_SHELL_IDS.length}
                    </span>
                    <button
                      type="button"
                      data-testid="zonal-left-panel-close"
                      aria-label="Zwiń panel stref i progów"
                      onClick={() => setIsZonalLeftPanelOpen(false)}
                      className="w-5 h-5 rounded bg-slate-900 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                      title="Zwiń panel, aby odsłonić scenę 3D"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>

              <div className="flex flex-wrap gap-1">
                {ZONAL_THEMATIC_PRESETS.map((preset) => {
                  const isSelected = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={preset.testId}
                      onClick={() => applyThematicPreset(preset.id)}
                      title={preset.subtitlePl}
                      className={`flex-1 min-w-[47%] py-1.5 px-2 rounded-lg text-[10px] font-bold border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-amber-500/25 border-amber-400 text-amber-100 shadow-sm'
                          : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                      }`}
                    >
                      {preset.labelPl}
                    </button>
                  );
                })}
              </div>

              {/* Szybkie przełączniki przekroju półsfery, wiatrów przyziemnych oraz wrzeciona */}
              <div className="flex flex-wrap gap-1 pt-0.5">
                <button
                  type="button"
                  data-testid="zonal-toggle-cutaway"
                  onClick={() => setShowCutaway((v) => !v)}
                  className={`flex-1 py-1 px-1.5 rounded-lg text-[10px] font-semibold border flex items-center justify-center gap-1 cursor-pointer ${
                    showCutaway
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                  title="Otwórz przekrój półsfery odsłaniający styczne komory torusów strefowych"
                >
                  <Scissors className="w-3 h-3 shrink-0" />
                  <span>Przekrój Półsfery</span>
                </button>

                <button
                  type="button"
                  data-testid="zonal-toggle-winds"
                  onClick={() => setShowWindCells((v) => !v)}
                  className={`flex-1 py-1 px-1.5 rounded-lg text-[10px] font-semibold border flex items-center justify-center gap-1 cursor-pointer ${
                    showWindCells
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                  title="Animowane kierunkowe strumienie wiatrów przyziemnych oraz strefa zbieżności pasatów"
                >
                  <Wind className="w-3 h-3 shrink-0" />
                  <span>Strumienie Wiatrów</span>
                </button>

                <button
                  type="button"
                  data-testid="zonal-toggle-spindle"
                  onClick={() => setShowHyperboloidSpindle((v) => !v)}
                  className={`w-full py-1 px-1.5 rounded-lg text-[10px] font-semibold border flex items-center justify-center gap-1 cursor-pointer ${
                    showHyperboloidSpindle
                      ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                      : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                  title="Współosiowe wrzeciono dielektryczne, przewężenie Ceres, planety górnego leja i gwiazdy biegunowe"
                >
                  <Layers className="w-3 h-3 shrink-0" />
                  <span>Wrzeciono i Planety Leja</span>
                </button>
              </div>
            </div>

            {/* Karta F10: Szerokość obserwatora, pas wiatrów i progi osi oraz domów kosmogramu */}
            <div className="bg-slate-950/90 border border-slate-800/90 rounded-xl p-2.5 shadow-2xl backdrop-blur-md space-y-2 text-[11px]">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-300 flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  <span>Obserwator i Progi Kosmogramu</span>
                </span>
                <span className="font-mono text-[10px] font-bold text-rose-200">
                  {cosmogramState.formattedLatPl}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>Promień na tarczy Ziemi:</span>
                  <span className="font-mono text-slate-200">
                    {formatPlNum(cosmogramState.observerRadiusUnits, 3)} j. (
                    {Math.round(cosmogramState.observerDistanceKm)} km)
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="zonal-latitude-slider"
                  min="-90"
                  max="90"
                  step="0.01"
                  value={observerLat}
                  onChange={(e) => {
                    const nextLat = parseFloat(e.target.value);
                    setObserverLat(nextLat);
                    setObserverName(`Równoleżnik ${formatPlNum(Math.abs(nextLat), 2)}°`);
                  }}
                  className="w-full accent-rose-400 cursor-pointer"
                />
              </div>

              {/* Osiem kanonicznych przycisków progowych szerokości geograficznej */}
              <div className="flex flex-wrap gap-1">
                {ZONAL_OBSERVER_PRESETS.map((preset) => {
                  const isPresetNear = Math.abs(observerLat - preset.latDeg) < 0.08;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={preset.testId}
                      onClick={() => {
                        setObserverLat(preset.latDeg);
                        setObserverLon(preset.lonDeg);
                        setObserverName(preset.labelPl);
                      }}
                      title={preset.labelPl}
                      className={`px-1.5 py-1 rounded text-[10px] font-semibold border transition-colors cursor-pointer ${
                        isPresetNear
                          ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {preset.shortLabelPl}
                    </button>
                  );
                })}
              </div>

              {/* Aktywna strefa torusa oraz pas wiatrów przyziemnych */}
              <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1">
                <div className="text-[10px] text-slate-400">Aktywna komora i pas wiatrów:</div>
                <div
                  data-testid="zonal-active-zone-name"
                  className="text-[11px] font-bold text-amber-300"
                >
                  {cosmogramState.activeZoneNamePl}
                </div>
                <div className="text-[10px] text-emerald-300">
                  {cosmogramState.activeWindBeltNamePl}
                </div>
              </div>

              {/* Żywe odczyty osi kosmogramu oraz aktywnego układu domów (karty elastyczne, zero tabel) */}
              <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1.5">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] text-slate-400">Układ podziału domów:</span>
                  <span
                    data-testid="zonal-house-system"
                    className="text-[10px] font-bold text-sky-300"
                  >
                    {cosmogramState.activeHouseSystemLabelPl}
                  </span>
                </div>

                <div
                  data-testid="zonal-axis-asc-dsc"
                  className="p-1.5 rounded bg-slate-950/80 border border-slate-800/80 flex flex-col gap-0.5 text-[10px]"
                >
                  <span className="text-sky-300 font-semibold">
                    Ascendent: {cosmogramState.ascendant.formattedPl}
                  </span>
                  <span className="text-slate-300">
                    Descendent: {cosmogramState.descendant.formattedPl}
                  </span>
                </div>

                <div
                  data-testid="zonal-axis-mc-ic"
                  className="p-1.5 rounded bg-slate-950/80 border border-slate-800/80 flex flex-col gap-0.5 text-[10px]"
                >
                  <span className="text-amber-300 font-semibold">
                    Medium Coeli: {cosmogramState.mediumCoeli.formattedPl}
                  </span>
                  <span className="text-slate-300">
                    Imum Coeli: {cosmogramState.imumCoeli.formattedPl}
                  </span>
                </div>

                <div
                  data-testid="zonal-axis-vx-avx"
                  className="p-1.5 rounded bg-slate-950/80 border border-slate-800/80 flex flex-col gap-0.5 text-[10px]"
                >
                  <span className="text-rose-300 font-semibold">
                    Werteks: {cosmogramState.vertex.formattedPl}
                  </span>
                  <span className="text-slate-300">
                    Antywerteks: {cosmogramState.antivertex.formattedPl}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 pt-0.5">
                  <span className="text-[10px] text-slate-400">Bieg dobowy Ascendentu:</span>
                  <span
                    data-testid="zonal-asc-motion"
                    className={`text-[10px] font-bold ${
                      cosmogramState.isAscendantCurrentlyRetrograde
                        ? 'text-rose-300'
                        : 'text-emerald-300'
                    }`}
                  >
                    {cosmogramState.ascendantMotionLabelPl}
                  </span>
                </div>
              </div>

              {/* Wyjaśnienie progu granicznego na styku torusów strefowych */}
              <div
                data-testid="zonal-threshold-explanation"
                className={`p-2 rounded-lg border text-[10px] leading-relaxed ${
                  cosmogramState.activeThreshold
                    ? 'bg-amber-500/15 border-amber-400/60 text-amber-100'
                    : 'bg-slate-900/80 border-slate-800 text-slate-300'
                }`}
              >
                {cosmogramState.activeThreshold && (
                  <div className="font-bold text-amber-300 mb-0.5">
                    Próg graniczny: {cosmogramState.activeThreshold.titlePl}
                  </div>
                )}
                <div>{cosmogramState.zoneRegimeDescriptionPl}</div>
              </div>
            </div>
            </div>
          )}

          {/* PIONOWY PASEK SKRÓTÓW (komputer: po prawej; telefon: wyciągany z dołu po lewej w górę) */}
          <MobileBottomLeftDock
            desktopContainerClassName="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 max-h-[92%] overflow-y-auto no-scrollbar"
            panelClassName="flex flex-col items-center gap-1 bg-slate-950/90 border border-slate-800/80 p-1 rounded-xl shadow-2xl backdrop-blur-md"
            triggerTestId="zonal-mobile-menu-trigger"
            mobilePanelTestId="zonal-mobile-bottom-left-menu"
            ariaLabel="Menu torusów strefowych"
          >
            {/* Wznowienie i wstrzymanie biegu czasu */}
            <button
              type="button"
              onClick={() => {
                setIsRealTimeLive(false);
                setIsSimulating((v) => !v);
              }}
              title={isSimulating ? 'Zatrzymaj ruch modelu' : 'Uruchom ruch modelu'}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
                isSimulating
                  ? 'bg-amber-500/25 border-amber-400 text-amber-300 shadow-sm'
                  : 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300 hover:bg-emerald-500/30'
              }`}
            >
              {isSimulating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>

            <div className="w-4 h-px bg-slate-800 my-0.5 shrink-0" />

            {/* Szybkie pory roku: Lato (L), Równonoc (R), Zima (Z) */}
            <button
              type="button"
              onClick={() => jumpToSeasonIso('06-21')}
              title="Przesilenie Letnie nad Zwrotnikiem Raka"
              className="w-7 h-7 rounded-lg text-[10px] font-mono font-bold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 flex items-center justify-center cursor-pointer shrink-0"
            >
              L
            </button>
            <button
              type="button"
              onClick={() => jumpToSeasonIso('03-20')}
              title="Równonoc Wiosenna nad Równikiem"
              className="w-7 h-7 rounded-lg text-[10px] font-mono font-bold bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 flex items-center justify-center cursor-pointer shrink-0"
            >
              R
            </button>
            <button
              type="button"
              onClick={() => jumpToSeasonIso('12-21')}
              title="Przesilenie Zimowe nad Zwrotnikiem Koziorożca"
              className="w-7 h-7 rounded-lg text-[10px] font-mono font-bold bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 flex items-center justify-center cursor-pointer shrink-0"
            >
              Z
            </button>

            <div className="w-4 h-px bg-slate-800 my-0.5 shrink-0" />

            {/* Przełączniki warstw z obsługą dwukliku autostartu */}
            <button
              type="button"
              onClick={() =>
                toggleZonalLayer('fourToruses', setShowFourToruses, 'Powłoki Torusów')
              }
              title="Pokaż aktywne torusy strefowe (dwuklik: autostart)"
              className={`relative w-7 h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
                showFourToruses
                  ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-sm'
                  : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              <AutostartCornerPin active={autostartPrefs.torusLayers.fourToruses} />
              <Disc className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                toggleZonalLayer(
                  'hyperboloidSpindle',
                  setShowHyperboloidSpindle,
                  'Wrzeciono i Kielich Planet'
                )
              }
              title="Współosiowe wrzeciono dielektryczne, przewężenie Ceres i górny kielich planetarny (dwuklik: autostart)"
              className={`relative w-7 h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
                showHyperboloidSpindle
                  ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 shadow-sm'
                  : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              <AutostartCornerPin active={autostartPrefs.torusLayers.hyperboloidSpindle} />
              <Layers className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                toggleZonalLayer('windCells', setShowWindCells, 'Strumienie Wiatrów')
              }
              title="Strumienie wiatrów przyziemnych oraz granice zwrotników i kół podbiegunowych (dwuklik: autostart)"
              className={`relative w-7 h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
                showWindCells
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-sm'
                  : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              <AutostartCornerPin active={autostartPrefs.torusLayers.windCells} />
              <Wind className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                toggleZonalLayer(
                  'dayNightOverlay',
                  setShowDayNightOverlay,
                  'Strefa Dnia i Nocy'
                )
              }
              title="Strefa dnia i nocy na powierzchni tarczy Ziemi (dwuklik: autostart)"
              className={`relative w-7 h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
                showDayNightOverlay
                  ? 'bg-amber-500/25 border-amber-400 text-amber-300 shadow-sm'
                  : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              <AutostartCornerPin active={autostartPrefs.torusLayers.dayNightOverlay} />
              <Sun className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              data-testid="zonal-toggle-disk-ref-lines"
              aria-label="Linie zwrotników, równika i progów Księżyca"
              aria-pressed={showDiskReferenceLines}
              onClick={() =>
                toggleZonalLayer(
                  'diskReferenceLines',
                  setShowDiskReferenceLines,
                  'Linie zwrotników, równika i progów Księżyca'
                )
              }
              title="Pomocnicze okręgi równika, zwrotników, kół podbiegunowych oraz przerywanych progów postojów Księżyca na tarczy dysku (klik: WŁ/WYŁ · dwuklik: autostart)"
              className={`relative w-7 h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
                showDiskReferenceLines
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-sm'
                  : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              <AutostartCornerPin active={autostartPrefs.torusLayers.diskReferenceLines} />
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

            <button
              type="button"
              onClick={() =>
                toggleZonalLayer('ozonosphere', setShowOzonosphere, 'Powłoka Atmosfery')
              }
              title="Poświata troposfery i ozonosfery nad dyskiem Ziemi (dwuklik: autostart)"
              className={`relative w-7 h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
                showOzonosphere
                  ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-sm'
                  : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              <AutostartCornerPin active={autostartPrefs.torusLayers.ozonosphere} />
              <Globe className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                toggleZonalLayer('curvedRays', setShowCurvedRays, 'Krzywoliniowy Tor Światła')
              }
              title="Krzywoliniowy tor światła od Słońca do obserwatora (dwuklik: autostart)"
              className={`relative w-7 h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
                showCurvedRays
                  ? 'bg-yellow-500/25 border-yellow-400 text-yellow-200 shadow-sm'
                  : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              <AutostartCornerPin active={autostartPrefs.torusLayers.curvedRays} />
              <Eye className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                toggleZonalLayer(
                  'shadowProjection',
                  setShowShadowProjection,
                  'Rzut Cienia Zaćmienia'
                )
              }
              title="Rzut stożka cienia zaćmienia na dysk Ziemi (dwuklik: autostart)"
              className={`relative w-7 h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
                showShadowProjection
                  ? 'bg-purple-500/25 border-purple-400 text-purple-200 shadow-sm'
                  : 'bg-slate-900/80 border-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              <AutostartCornerPin active={autostartPrefs.torusLayers.shadowProjection} />
              <Moon className="w-3.5 h-3.5" />
            </button>

            <div className="w-4 h-px bg-slate-800 my-0.5 shrink-0" />

            {/* Szuflada szczegółowej regulacji powłok oraz opis modelu */}
            <button
              type="button"
              data-testid="zonal-open-drawer-btn"
              onClick={() => setIsRightDrawerOpen((v) => !v)}
              title="Panel sterowania strefami, wiatrami i geometrią powłok torusowych"
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all border cursor-pointer shrink-0 ${
                isRightDrawerOpen
                  ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 shadow-sm'
                  : 'bg-slate-900/80 border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              data-testid="zonal-open-guide-btn"
              onClick={() => setIsPromptModalOpen(true)}
              title="Opis układu torusów strefowych, wiatrów i progów kosmogramu"
              className="w-7 h-7 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-sky-400 flex items-center justify-center transition-all cursor-pointer shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
            </button>
          </MobileBottomLeftDock>

          {/* WYSUWANA PRAWA SZUFLADA RĘCZNEGO WŁĄCZANIA DOWOLNYCH POWŁOK I KALIBRACJI GEOMETRII */}
          {isRightDrawerOpen && (
            <div
              data-testid="zonal-settings-drawer"
              className="absolute inset-x-2 top-2 bottom-12 lg:inset-x-auto lg:right-12 lg:top-2 lg:bottom-2 z-20 lg:w-80 overflow-y-auto bg-slate-950/95 border border-slate-800 rounded-xl p-3 shadow-2xl backdrop-blur-md space-y-3 text-xs custom-scrollbar"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  Torusy Strefowe, Wiatry i Kosmogram
                </span>
                <button
                  type="button"
                  aria-label="Zamknij panel"
                  onClick={() => setIsRightDrawerOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Prędkość i kierunek upływu czasu */}
              <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-slate-400">Prędkość ruchu:</span>
                  <span className="font-bold text-sky-300">
                    {formatTorusSpeedPl(simSpeed, simDirection)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  step={1}
                  value={torusSpeedToSlider(simSpeed)}
                  onChange={(e) => setSimSpeed(torusSliderToSpeed(Number(e.target.value)))}
                  className="w-full accent-sky-400 cursor-pointer"
                />
                {setSimDirection && (
                  <button
                    type="button"
                    onClick={() => setSimDirection((d) => (d === 1 ? -1 : 1))}
                    className="w-full py-1 px-2 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[10px] font-semibold text-slate-300 flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    <span>Kierunek: {simDirection === 1 ? 'Naprzód' : 'Wstecz'}</span>
                  </button>
                )}
                <div className="grid grid-cols-2 gap-1 pt-1 border-t border-slate-800/80">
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
                    className="py-1 px-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[10px] font-semibold cursor-pointer"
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
                    className="py-1 px-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[10px] font-semibold cursor-pointer"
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
                    className="py-1 px-1.5 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 text-[10px] font-semibold cursor-pointer"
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
                    className="py-1 px-1.5 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 text-[10px] font-semibold cursor-pointer"
                    title="Skocz do następnego zaćmienia Księżyca"
                  >
                    Zaćmienie ☽ ►
                  </button>
                </div>
              </div>

              {/* Dodatkowe przełączniki elementów leja i strug opadającego dysku */}
              <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 flex flex-col gap-1.5">
                <span className="text-[10px] font-bold uppercase text-cyan-300">
                  Elementy Leja i Optyki
                </span>
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    onClick={() => setShowFunnelPlanets((v) => !v)}
                    className={`flex-1 py-1 px-2 rounded text-[10px] font-semibold border cursor-pointer ${
                      showFunnelPlanets
                        ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    Planety Leja i Ceres
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFallingDiskDrag((v) => !v)}
                    className={`flex-1 py-1 px-2 rounded text-[10px] font-semibold border cursor-pointer ${
                      showFallingDiskDrag
                        ? 'bg-pink-500/20 border-pink-400/70 text-pink-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    Strugi Opadania Dysku
                  </button>
                </div>
              </div>

              {/* Ręczne przełączniki wszystkich 8 powłok torusowych oraz kalibracja ich wymiarów */}
              <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold uppercase text-cyan-300">
                    Warstwy i Geometria Torusów ({observerName})
                  </span>
                  <button
                    type="button"
                    data-testid="zonal-restore-toruses-btn"
                    onClick={resetAllToruses}
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-semibold text-slate-300 flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Przywróć</span>
                  </button>
                </div>

                {/* Lista szybkiego włączania i wyłączania każdej z 8 powłok z osobna */}
                <div className="flex flex-col gap-1">
                  {ALL_ZONAL_TORUS_SHELL_IDS.map((sid) => {
                    const def = ZONAL_TORUS_SHELL_DEFS[sid];
                    const cfg = shellsConfig[sid];
                    return (
                      <div
                        key={sid}
                        className="flex items-center justify-between gap-1.5 px-2 py-1 rounded bg-slate-950/90 border border-slate-800"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedShellTab(sid)}
                          className={`text-left text-[10px] font-semibold truncate flex-1 cursor-pointer ${def.textClass}`}
                          title={def.roleSummaryPl}
                        >
                          {def.namePl}
                        </button>
                        <button
                          type="button"
                          data-testid={`zonal-torus-toggle-${sid}`}
                          onClick={() => updateSingleShell(sid, { visible: !cfg.visible })}
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold border flex items-center gap-1 cursor-pointer shrink-0 ${
                            cfg.visible
                              ? def.badgeClass
                              : 'bg-slate-900 border-slate-700 text-slate-500'
                          }`}
                        >
                          {cfg.visible ? (
                            <Eye className="w-3 h-3" />
                          ) : (
                            <EyeOff className="w-3 h-3" />
                          )}
                          <span>{cfg.visible ? 'WŁ' : 'WYŁ'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Wybór powłoki do edycji suwakami */}
                <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-800">
                  {ALL_ZONAL_TORUS_SHELL_IDS.map((sid) => {
                    const def = ZONAL_TORUS_SHELL_DEFS[sid];
                    const isTab = selectedShellTab === sid;
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => setSelectedShellTab(sid)}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                          isTab
                            ? def.badgeClass
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {def.shortNamePl}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setSelectedShellTab('all')}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border cursor-pointer ${
                      selectedShellTab === 'all'
                        ? 'bg-cyan-500/20 border-cyan-500/60 text-cyan-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Wszystkie
                  </button>
                </div>

                {(selectedShellTab === 'all' ? ALL_ZONAL_TORUS_SHELL_IDS : [selectedShellTab]).map(
                  (sid) => {
                    const def = ZONAL_TORUS_SHELL_DEFS[sid];
                    const cfg = shellsConfig[sid];
                    return (
                      <div
                        key={sid}
                        className="p-2 rounded bg-slate-950/90 border border-slate-800 flex flex-col gap-1.5"
                      >
                        <div className="flex flex-col gap-0.5 pb-1 border-b border-slate-800/80">
                          <span className={`text-[10px] font-bold ${def.textClass}`}>
                            {def.namePl}
                          </span>
                          <span className="text-[9px] text-slate-400">{def.latSpanPl}</span>
                        </div>

                        <div>
                          <div className="flex justify-between text-[10px] font-mono text-slate-300">
                            <span>Skala ogólna:</span>
                            <span className={def.textClass}>{formatPlNum(cfg.scale, 2)}×</span>
                          </div>
                          <input
                            type="range"
                            min="0.3"
                            max="2.2"
                            step="0.05"
                            value={cfg.scale}
                            onChange={(e) =>
                              updateSingleShell(sid, { scale: parseFloat(e.target.value) })
                            }
                            className={`w-full ${def.accentClass}`}
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[10px] font-mono text-slate-300">
                            <span>Promień główny:</span>
                            <span className={def.textClass}>{formatPlNum(cfg.majorR, 3)} j.</span>
                          </div>
                          <input
                            type="range"
                            min="0.2"
                            max="10.0"
                            step="0.05"
                            value={cfg.majorR}
                            onChange={(e) =>
                              updateSingleShell(sid, { majorR: parseFloat(e.target.value) })
                            }
                            className={`w-full ${def.accentClass}`}
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[10px] font-mono text-slate-300">
                            <span>Grubość rury:</span>
                            <span className={def.textClass}>{formatPlNum(cfg.tubeR, 3)} j.</span>
                          </div>
                          <input
                            type="range"
                            min="0.1"
                            max="6.0"
                            step="0.05"
                            value={cfg.tubeR}
                            onChange={(e) =>
                              updateSingleShell(sid, { tubeR: parseFloat(e.target.value) })
                            }
                            className={`w-full ${def.accentClass}`}
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[10px] font-mono text-slate-300">
                            <span>Poziom pionowy:</span>
                            <span className={def.textClass}>{formatPlNum(cfg.posY, 2)} j.</span>
                          </div>
                          <input
                            type="range"
                            min="-8.5"
                            max="8.5"
                            step="0.05"
                            value={cfg.posY}
                            onChange={(e) =>
                              updateSingleShell(sid, { posY: parseFloat(e.target.value) })
                            }
                            className={`w-full ${def.accentClass}`}
                          />
                        </div>

                        <div>
                          <div className="flex justify-between text-[10px] font-mono text-slate-300">
                            <span>Stopień krycia powłoki:</span>
                            <span className={def.textClass}>{formatPlNum(cfg.opacity, 2)}</span>
                          </div>
                          <input
                            type="range"
                            min="0.05"
                            max="0.75"
                            step="0.01"
                            value={cfg.opacity}
                            onChange={(e) =>
                              updateSingleShell(sid, { opacity: parseFloat(e.target.value) })
                            }
                            className={`w-full ${def.accentClass}`}
                          />
                        </div>
                      </div>
                    );
                  }
                )}
              </div>

              {/* Kalibracja wysokości rocznego korytarza Słońca oraz Księżyca w skali 8,50 */}
              <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 flex flex-col gap-1.5">
                <span className="text-[10px] font-bold uppercase text-amber-400">
                  Wysokość Korytarza Słońca (Lato i Zima)
                </span>
                <div>
                  <div className="flex justify-between text-[10px] font-mono text-slate-300">
                    <span>Szczyt Letni (Zwrotnik Raka):</span>
                    <span className="text-amber-300">{formatPlNum(summerPeakUnits, 2)} j.</span>
                  </div>
                  <input
                    type="range"
                    min="1.5"
                    max="6.5"
                    step="0.05"
                    value={summerPeakUnits}
                    onChange={(e) => setSummerPeakUnits(parseFloat(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] font-mono text-slate-300">
                    <span>Zejście Zimowe (Zwrotnik Koziorożca):</span>
                    <span className="text-sky-300">{formatPlNum(winterLowUnits, 2)} j.</span>
                  </div>
                  <input
                    type="range"
                    min="0.4"
                    max="3.5"
                    step="0.05"
                    value={winterLowUnits}
                    onChange={(e) => setWinterLowUnits(parseFloat(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] font-mono text-slate-300">
                    <span>Piętro Księżyca (udział wysokości):</span>
                    <span className="text-indigo-300">{formatPlNum(moonHeightRatio, 2)} cz.</span>
                  </div>
                  <input
                    type="range"
                    min="0.25"
                    max="0.90"
                    step="0.05"
                    value={moonHeightRatio}
                    onChange={(e) => setMoonHeightRatio(parseFloat(e.target.value))}
                    className="w-full accent-indigo-400"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* OKNO CZYSTOPOLSKIEGO OPISU UKŁADU TORUSÓW STREFOWYCH, WIATRÓW I PROGÓW KOSMOGRAMU */}
      {isPromptModalOpen && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div
            data-testid="zonal-guide-modal"
            className="bg-slate-900 border border-slate-700 rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
              <span className="text-sm font-bold text-amber-300">
                {ZONAL_TORUSES_GUIDE_TITLE_PL}
              </span>
              <button
                type="button"
                onClick={() => setIsPromptModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto text-xs text-slate-200 space-y-3 leading-relaxed">
              {ZONAL_TORUSES_GUIDE_PARAGRAPHS_PL.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
            <div className="px-4 py-3 bg-slate-950 border-t border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPrompt ? 'Skopiowano opis' : 'Kopiuj Opis Układu'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
