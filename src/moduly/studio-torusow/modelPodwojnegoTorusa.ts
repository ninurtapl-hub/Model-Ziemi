import { OBLIQUITY_DEG, PHI, PHI2, PHI3, INV_PHI, INV_PHI2 } from '../../narzedzia/slownikModelu';

/**
 * Czysty model matematyczny dla modułu Podwójnego Torusa, Hiperboloidy (Wheeler / Kerr–Kepler)
 * oraz edytora przekroju opartego na złotych proporcjach (φ) i prawdziwych wymiarach Dysku Ziemi.
 */

export const DISK_RADIUS_NORM = 1.0;
export const DISK_DIAMETER_NORM = 2.0;
export const DISK_RADIUS_KM = 20015.0;
export const DISK_DIAMETER_KM = 40030.0;
export const SCENE_DISK_RADIUS = 4.25;

export const INV_PHI3 = 1 / PHI3;
export const INV_PHI4 = 1 / (PHI2 * PHI2);
export const SQRT_PHI = Math.sqrt(PHI);
export const INV_SQRT_PHI = 1 / SQRT_PHI;
export const KERR_GOLDEN_SPIN_A = Math.pow(PHI, -1.5);
export const KERR_GOLDEN_HALF_BELT = INV_PHI3 / 2;

export const WHEELER_GOLDEN_ANGLE_DEG = 360 / PHI2;
export const WHEELER_85_DEG = 360 / PHI3;
export const WHEELER_TROPIC_DEG = 90 / PHI3;
export const WHEELER_POLAR_DEG = 180 / PHI2;
export const WHEELER_CONE_HALF_DEG = 36.0;
export const WHEELER_INNER_FUNNEL_HALF_DEG = 18.0;
export const KEPLER_KERR_HALF_DEG = (Math.asin(INV_PHI) * 180) / Math.PI;

export const POLAR_FRAC = OBLIQUITY_DEG / 180;
export const ARCTIC_R_NORM = POLAR_FRAC;
export const TROPIC_CANCER_R_NORM = 0.5 - POLAR_FRAC;
export const EQUATOR_R_NORM = 0.5;
export const TROPIC_CAPRICORN_R_NORM = 0.5 + POLAR_FRAC;
export const ANTARCTIC_R_NORM = 1.0 - POLAR_FRAC;
export const TROPIC_HALF_SPAN_NORM = POLAR_FRAC;

export type CircleRole =
  | 'outer-purple'
  | 'middle-teal'
  | 'vertex-red'
  | 'disk-golden'
  | 'center-green'
  | 'polar-red'
  | 'polar-blue'
  | 'tropic-yellow'
  | 'custom';

export type TorusGeometricKind = 'sphere' | 'spindle' | 'horn' | 'ring';

export type PresetId = 'golden-double' | 'reference-html' | 'pure-phi';

export type HyperboloidPresetId = 'wheeler' | 'kerr-kepler' | 'ecliptic' | 'custom';

export type DiskShapeMode = 'arc-bowl' | 'arc-raw' | 'flat';

export type DiskParallelMappingMode = 'both' | 'surface' | 'map';

export interface SpindleDiskGeometry {
  xc: number;
  r: number;
  scale: number;
  xRim: number;
  rArc: number;
  yCenter: number;
  yBottom: number;
  thetaMaxRad: number;
  thetaMaxDeg: number;
  arcLengthNorm: number;
  arcStretchRatio: number;
}

export interface SpindleParallelMarker {
  id: string;
  shortLabel: string;
  fullLabel: string;
  color: string;
  group: 'disk' | 'wheeler';
  mapping: 'surface' | 'map';
  uFrac: number;
  latDeg: number;
  xAbs: number;
  y: number;
  nxOut: number;
  nyOut: number;
  slopeDeg: number;
  surfaceArcNorm: number;
  surfaceKm: number;
  mapKm: number;
  ringRadiusKm: number;
  ringCircumferenceKm: number;
}

export interface HyperboloidConfig {
  visible: boolean;
  mode: HyperboloidPresetId;
  waistR: number;
  halfConeDeg: number;
  heightNorm: number;
  showAsymptotes: boolean;
  showInnerFunnel: boolean;
  showAngleArcs: boolean;
}

export interface HyperboloidMetrics {
  waistR: number;
  waistDiameter: number;
  waistKm: number;
  halfConeDeg: number;
  fullConeDeg: number;
  diskAngleDeg: number;
  sideWedgeDeg: number;
  eccentricity: number;
  semiImaginaryB: number;
  focalRadiusC: number;
  topRimRadius: number;
}

export interface GoldenTorusCircle {
  id: string;
  role: CircleRole;
  name: string;
  color: string;
  wireColor: string;
  xc: number;
  yc: number;
  r: number;
  visible: boolean;
  pairedVerticalId?: string;
}

export interface AxisMarker {
  id: string;
  x: number;
  label: string;
  shortLabel: string;
  color: string;
  group: 'disk' | 'phi' | 'kerr';
  km: number;
}

export interface DoubleTorusStudioState {
  preset: PresetId;
  circles: GoldenTorusCircle[];
  hyperboloid: HyperboloidConfig;
  diskShapeMode: DiskShapeMode;
  diskParallelMapping: DiskParallelMappingMode;
  showDisk: boolean;
  showDiskParallels: boolean;
  showKerrGoldenPartitions: boolean;
  showPhiScale: boolean;
  showInnerHorizon: boolean;
  showOuterHorizon: boolean;
  innerHorizonKerrLock: boolean;
  innerHorizonCustomA: number;
  showStars: boolean;
  cutaway180: boolean;
  surfaceOpacity: number;
  wireOpacity: number;
}

export interface HorizonRadii {
  A: number;
  b: number;
}

export interface SnapPoint2D {
  x: number;
  y: number;
  label: string;
  color: string;
}

export interface CircleMetrics {
  kind: TorusGeometricKind;
  kindLabelPl: string;
  radius: number;
  diameter: number;
  radiusKm: number;
  diameterKm: number;
  outerReach: number;
  innerEdge: number;
  spindleWidth: number | null;
  pinchY: number | null;
  diskCrossings: [number, number] | null;
}

export const STORAGE_KEY_DOUBLE_TORUS_GOLDEN = 'model_astro_double_torus_golden_v2';

export const DISK_AXIS_MARKERS: AxisMarker[] = [
  { id: 'disk-pole', x: 0, label: 'Biegun Pn. (0)', shortLabel: '0', color: '#94a3b8', group: 'disk', km: 0 },
  { id: 'disk-arctic', x: ARCTIC_R_NORM, label: 'Koło Pn. 66,56°', shortLabel: 'Koło Pn.', color: '#38bdf8', group: 'disk', km: ARCTIC_R_NORM * DISK_RADIUS_KM },
  { id: 'disk-cancer', x: TROPIC_CANCER_R_NORM, label: 'Zwrotnik Raka 23,44°', shortLabel: 'Rak', color: '#facc15', group: 'disk', km: TROPIC_CANCER_R_NORM * DISK_RADIUS_KM },
  { id: 'disk-equator', x: EQUATOR_R_NORM, label: 'Równik (0,50)', shortLabel: 'Równik', color: '#fb923c', group: 'disk', km: EQUATOR_R_NORM * DISK_RADIUS_KM },
  { id: 'disk-capricorn', x: TROPIC_CAPRICORN_R_NORM, label: 'Zwrotnik Kozior. 23,44°', shortLabel: 'Kozior.', color: '#facc15', group: 'disk', km: TROPIC_CAPRICORN_R_NORM * DISK_RADIUS_KM },
  { id: 'disk-antarctic', x: ANTARCTIC_R_NORM, label: 'Koło Pd. 66,56°', shortLabel: 'Koło Pd.', color: '#818cf8', group: 'disk', km: ANTARCTIC_R_NORM * DISK_RADIUS_KM },
  { id: 'disk-rim', x: DISK_RADIUS_NORM, label: 'Rant Dysku (R = 1 · Ø = 2)', shortLabel: 'Rant (1)', color: '#fbbf24', group: 'disk', km: DISK_RADIUS_KM },
];

export const KERR_GOLDEN_AXIS_MARKERS: AxisMarker[] = [
  { id: 'kerr-pol-n', x: KERR_GOLDEN_HALF_BELT, label: 'Kerr Pn. 1/(2φ³) · 68,75°', shortLabel: '68,75°', color: '#22d3ee', group: 'kerr', km: KERR_GOLDEN_HALF_BELT * DISK_RADIUS_KM },
  { id: 'kerr-r-minus', x: INV_PHI2, label: 'Horyzont r₋ = 1/φ² · 21,25°', shortLabel: 'r₋ (1/φ²)', color: '#22d3ee', group: 'kerr', km: INV_PHI2 * DISK_RADIUS_KM },
  { id: 'kerr-spin-a', x: KERR_GOLDEN_SPIN_A, label: 'Pierścień Kerra a = φ^(−3/2)', shortLabel: 'a Kerra', color: '#f472b6', group: 'kerr', km: KERR_GOLDEN_SPIN_A * DISK_RADIUS_KM },
  { id: 'kerr-r-plus', x: INV_PHI, label: 'Horyzont r₊ = 1/φ · 21,25°', shortLabel: 'r₊ (1/φ)', color: '#22d3ee', group: 'kerr', km: INV_PHI * DISK_RADIUS_KM },
  { id: 'kerr-pol-s', x: 1 - KERR_GOLDEN_HALF_BELT, label: 'Kerr Pd. 1 − 1/(2φ³) · 68,75°', shortLabel: '68,75° Pd.', color: '#22d3ee', group: 'kerr', km: (1 - KERR_GOLDEN_HALF_BELT) * DISK_RADIUS_KM },
];

export const PHI_AXIS_MARKERS: AxisMarker[] = [
  { id: 'phi-m4', x: INV_PHI4, label: '1/φ⁴ (0,1459)', shortLabel: '1/φ⁴', color: '#c084fc', group: 'phi', km: INV_PHI4 * DISK_RADIUS_KM },
  { id: 'phi-m3', x: INV_PHI3, label: '1/φ³ (0,2361 · C4 Wheelera)', shortLabel: '1/φ³', color: '#c084fc', group: 'phi', km: INV_PHI3 * DISK_RADIUS_KM },
  { id: 'phi-m2', x: INV_PHI2, label: '1/φ² (0,3820 · C1 Wheelera)', shortLabel: '1/φ²', color: '#a78bfa', group: 'phi', km: INV_PHI2 * DISK_RADIUS_KM },
  { id: 'phi-m1', x: INV_PHI, label: '1/φ (0,6180)', shortLabel: '1/φ', color: '#a78bfa', group: 'phi', km: INV_PHI * DISK_RADIUS_KM },
  { id: 'phi-0', x: 1.0, label: 'φ⁰ = 1 (Ø = 2)', shortLabel: '1', color: '#fbbf24', group: 'phi', km: DISK_RADIUS_KM },
  { id: 'phi-1', x: PHI, label: 'φ (1,6180 · Ø = 3,236)', shortLabel: 'φ', color: '#2dd4bf', group: 'phi', km: PHI * DISK_RADIUS_KM },
  { id: 'phi-2', x: PHI2, label: 'φ² (2,6180 · Ø = 5,236)', shortLabel: 'φ²', color: '#34d399', group: 'phi', km: PHI2 * DISK_RADIUS_KM },
  { id: 'phi-3', x: PHI3, label: 'φ³ (4,2361 · Ø = 8,472)', shortLabel: 'φ³', color: '#818cf8', group: 'phi', km: PHI3 * DISK_RADIUS_KM },
];

export function createHyperboloidPreset(mode: Exclude<HyperboloidPresetId, 'custom'>): HyperboloidConfig {
  if (mode === 'kerr-kepler') {
    return {
      visible: true,
      mode: 'kerr-kepler',
      waistR: INV_PHI,
      halfConeDeg: KEPLER_KERR_HALF_DEG,
      heightNorm: 2.75,
      showAsymptotes: true,
      showInnerFunnel: false,
      showAngleArcs: true,
    };
  }
  if (mode === 'ecliptic') {
    return {
      visible: true,
      mode: 'ecliptic',
      waistR: ARCTIC_R_NORM,
      halfConeDeg: OBLIQUITY_DEG,
      heightNorm: 2.75,
      showAsymptotes: true,
      showInnerFunnel: false,
      showAngleArcs: true,
    };
  }
  return {
    visible: true,
    mode: 'wheeler',
    waistR: INV_PHI4,
    halfConeDeg: WHEELER_CONE_HALF_DEG,
    heightNorm: 2.75,
    showAsymptotes: true,
    showInnerFunnel: true,
    showAngleArcs: true,
  };
}

export function computeHyperboloidMetrics(config: HyperboloidConfig): HyperboloidMetrics {
  const halfDeg = Math.max(5, Math.min(80, config.halfConeDeg));
  const halfRad = (halfDeg * Math.PI) / 180;
  const sinT = Math.sin(halfRad);
  const tanT = Math.tan(halfRad);
  const waistR = Math.max(0.01, config.waistR);
  const semiImaginaryB = waistR / Math.max(1e-5, tanT);
  const focalRadiusC = waistR / Math.max(1e-5, sinT);
  const eccentricity = 1 / Math.max(1e-5, sinT);
  const topRimRadius = Math.hypot(waistR, config.heightNorm * tanT);

  return {
    waistR,
    waistDiameter: 2 * waistR,
    waistKm: waistR * DISK_RADIUS_KM,
    halfConeDeg: halfDeg,
    fullConeDeg: 2 * halfDeg,
    diskAngleDeg: 90 - halfDeg,
    sideWedgeDeg: 180 - 2 * halfDeg,
    eccentricity,
    semiImaginaryB,
    focalRadiusC,
    topRimRadius,
  };
}

export function evalHyperboloidRhoAtY(waistR: number, halfConeDeg: number, y: number): number {
  const tanT = Math.tan((Math.max(5, Math.min(80, halfConeDeg)) * Math.PI) / 180);
  return Math.hypot(Math.max(0.01, waistR), y * tanT);
}

export function classifyTorusCircle(xc: number, r: number): TorusGeometricKind {
  if (xc < 1e-4) return 'sphere';
  if (Math.abs(r - xc) <= 1e-3) return 'horn';
  if (r > xc) return 'spindle';
  return 'ring';
}

export function getTorusKindLabelPl(kind: TorusGeometricKind): string {
  switch (kind) {
    case 'sphere':
      return 'Sfera centralna';
    case 'spindle':
      return 'Torus wrzecionowaty';
    case 'horn':
      return 'Torus rogowy';
    case 'ring':
      return 'Torus pierścieniowy (donat)';
  }
}

export function computeCircleMetrics(circle: Pick<GoldenTorusCircle, 'xc' | 'yc' | 'r'>): CircleMetrics {
  const xc = Math.max(0, circle.xc);
  const yc = circle.yc;
  const r = Math.max(1e-4, circle.r);
  const kind = classifyTorusCircle(xc, r);
  const spindleWidth = kind === 'spindle' ? r - xc : null;
  const pinchY = kind === 'spindle' ? Math.sqrt(Math.max(0, r * r - xc * xc)) : null;

  let diskCrossings: [number, number] | null = null;
  const dy2 = yc * yc;
  if (r * r >= dy2 - 1e-9) {
    const dx = Math.sqrt(Math.max(0, r * r - dy2));
    diskCrossings = [xc - dx, xc + dx];
  }

  return {
    kind,
    kindLabelPl: getTorusKindLabelPl(kind),
    radius: r,
    diameter: 2 * r,
    radiusKm: r * DISK_RADIUS_KM,
    diameterKm: 2 * r * DISK_RADIUS_KM,
    outerReach: xc + r,
    innerEdge: xc - r,
    spindleWidth,
    pinchY,
    diskCrossings,
  };
}

export function solvePolarTorusTangentToSpindle(
  spindleXc: number,
  spindleR: number,
): { xc: number; yc: number; r: number } {
  const xc = EQUATOR_R_NORM;
  const halfSpan = EQUATOR_R_NORM - ARCTIC_R_NORM;

  const dXOpposite = xc + spindleXc;
  const rOpposite = (spindleR * spindleR - dXOpposite * dXOpposite + halfSpan * halfSpan) / (2 * spindleR);
  if (Number.isFinite(rOpposite) && rOpposite > halfSpan + 0.015) {
    const yc = Math.sqrt(Math.max(0, rOpposite * rOpposite - halfSpan * halfSpan));
    return { xc, yc, r: rOpposite };
  }

  const dXSame = Math.abs(xc - spindleXc);
  const rSame = (spindleR * spindleR - dXSame * dXSame + halfSpan * halfSpan) / (2 * spindleR);
  if (Number.isFinite(rSame) && rSame > halfSpan + 0.015) {
    const yc = Math.sqrt(Math.max(0, rSame * rSame - halfSpan * halfSpan));
    return { xc, yc, r: rSame };
  }

  const fallbackYc = halfSpan * INV_PHI;
  return { xc, yc: fallbackYc, r: Math.hypot(halfSpan, fallbackYc) };
}

export function solveFunnelCrossingY(
  hornR: number,
  hornY: number,
  polarXc: number,
  polarYc: number,
  polarR: number,
): { rho: number; y: number } | null {
  const dx = polarXc - hornR;
  const dy = polarYc - hornY;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6 || d > hornR + polarR || d < Math.abs(hornR - polarR)) return null;

  const a = (hornR * hornR - polarR * polarR + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, hornR * hornR - a * a));
  const xm = hornR + (a * dx) / d;
  const ym = hornY + (a * dy) / d;

  const p1 = { rho: xm + (h * dy) / d, y: ym - (h * dx) / d };
  const p2 = { rho: xm - (h * dy) / d, y: ym + (h * dx) / d };

  const candidates = [p1, p2].filter((p) => p.rho > 0 && p.rho < Math.min(hornR, polarXc) && p.y < 0);
  if (candidates.length === 0) return p1.y < p2.y ? p1 : p2;
  candidates.sort((u, v) => u.rho - v.rho);
  return candidates[0];
}

export function solveYellowTropicRadius(yc: number): number {
  return Math.hypot(TROPIC_HALF_SPAN_NORM, yc);
}

export function computeKerrHorizonForCircle(
  circle: GoldenTorusCircle | undefined,
  kerrLock = true,
  customA?: number,
): HorizonRadii | null {
  if (!circle) return null;
  const m = computeCircleMetrics(circle);
  if (m.pinchY === null || m.pinchY < 0.05) return null;
  const b = m.pinchY;
  const kerrA = Math.hypot(b, DISK_RADIUS_NORM);
  const A = kerrLock || !customA ? kerrA : Math.max(b * 0.5, customA);
  return { A, b };
}

export function createGoldenDoubleTorusCircles(): GoldenTorusCircle[] {
  const purpleXc = PHI;
  const purpleR = PHI2;
  const tealXc = DISK_RADIUS_NORM;
  const tealR = PHI;
  const vertexXc = INV_PHI;
  const vertexR = DISK_RADIUS_NORM;
  const hornR = EQUATOR_R_NORM;
  const polar = solvePolarTorusTangentToSpindle(purpleXc, purpleR);
  const cross = solveFunnelCrossingY(hornR, 0, polar.xc, -polar.yc, polar.r);
  const yellowYc = cross ? cross.y : -0.19;
  const yellowR = solveYellowTropicRadius(yellowYc);

  return [
    { id: 'outer-purple', role: 'outer-purple', name: 'Zewnętrzny fioletowy (r = φ²)', color: '#818cf8', wireColor: '#818cf8', xc: purpleXc, yc: 0, r: purpleR, visible: true },
    { id: 'middle-teal', role: 'middle-teal', name: 'Środkowy turkusowy (r = φ)', color: '#2dd4bf', wireColor: '#2dd4bf', xc: tealXc, yc: 0, r: tealR, visible: true },
    { id: 'vertex-red', role: 'vertex-red', name: 'Torus Werteksu (r = 1 · Ø = 2)', color: '#ef4444', wireColor: '#f87171', xc: vertexXc, yc: 0, r: vertexR, visible: true },
    { id: 'center-green', role: 'center-green', name: 'Centralny rogowy (r = 0,5 · Ø = 1)', color: '#10b981', wireColor: '#34d399', xc: hornR, yc: 0, r: hornR, visible: true },
    { id: 'polar-red', role: 'polar-red', name: 'Górny polarny (Koła Podb.)', color: '#fb7185', wireColor: '#fda4af', xc: polar.xc, yc: polar.yc, r: polar.r, visible: true, pairedVerticalId: 'polar-blue' },
    { id: 'polar-blue', role: 'polar-blue', name: 'Dolny polarny (Koła Podb.)', color: '#3b82f6', wireColor: '#60a5fa', xc: polar.xc, yc: -polar.yc, r: polar.r, visible: true, pairedVerticalId: 'polar-red' },
    { id: 'tropic-yellow', role: 'tropic-yellow', name: 'Donat zwrotnikowy (Rak–Kozior.)', color: '#facc15', wireColor: '#fde047', xc: EQUATOR_R_NORM, yc: yellowYc, r: yellowR, visible: true },
  ];
}

export function createReferenceHtmlCircles(): GoldenTorusCircle[] {
  const purpleOuter = 20.5 / SCENE_DISK_RADIUS;
  const purpleSpindle = ANTARCTIC_R_NORM;
  const purpleXc = (purpleOuter - purpleSpindle) / 2;
  const purpleR = (purpleOuter + purpleSpindle) / 2;
  const tealXc = 1.0;
  const tealR = 2.0;
  const vertexXc = (PHI - EQUATOR_R_NORM) / 2;
  const vertexR = (PHI + EQUATOR_R_NORM) / 2;
  const hornR = purpleSpindle / 2;
  const polar = solvePolarTorusTangentToSpindle(tealXc, tealR);
  const cross = solveFunnelCrossingY(hornR, 0, polar.xc, -polar.yc, polar.r);
  const yellowYc = cross ? cross.y : -0.1843;
  const yellowR = solveYellowTropicRadius(yellowYc);

  return [
    { id: 'outer-purple', role: 'outer-purple', name: 'Zewnętrzny fioletowy (plik)', color: '#818cf8', wireColor: '#818cf8', xc: purpleXc, yc: 0, r: purpleR, visible: true },
    { id: 'middle-teal', role: 'middle-teal', name: 'Środkowy turkusowy (2:1)', color: '#2dd4bf', wireColor: '#2dd4bf', xc: tealXc, yc: 0, r: tealR, visible: true },
    { id: 'vertex-red', role: 'vertex-red', name: 'Torus Werteksu (Równik ↔ φ)', color: '#ef4444', wireColor: '#f87171', xc: vertexXc, yc: 0, r: vertexR, visible: true },
    { id: 'center-green', role: 'center-green', name: 'Centralny rogowy (Koło Pd.)', color: '#10b981', wireColor: '#34d399', xc: hornR, yc: 0, r: hornR, visible: true },
    { id: 'polar-red', role: 'polar-red', name: 'Górny polarny (Koła Podb.)', color: '#fb7185', wireColor: '#fda4af', xc: polar.xc, yc: polar.yc, r: polar.r, visible: true, pairedVerticalId: 'polar-blue' },
    { id: 'polar-blue', role: 'polar-blue', name: 'Dolny polarny (Koła Podb.)', color: '#3b82f6', wireColor: '#60a5fa', xc: polar.xc, yc: -polar.yc, r: polar.r, visible: true, pairedVerticalId: 'polar-red' },
    { id: 'tropic-yellow', role: 'tropic-yellow', name: 'Donat zwrotnikowy', color: '#facc15', wireColor: '#fde047', xc: EQUATOR_R_NORM, yc: yellowYc, r: yellowR, visible: true },
  ];
}

export function createPurePhiSeriesCircles(concentric = false): GoldenTorusCircle[] {
  const specs: Array<{
    id: string;
    role: CircleRole;
    name: string;
    r: number;
    color: string;
    wireColor: string;
  }> = [
    { id: 'outer-purple', role: 'outer-purple', name: 'Powłoka φ² (r = 2,618 · Ø = 5,236)', r: PHI2, color: '#818cf8', wireColor: '#818cf8' },
    { id: 'middle-teal', role: 'middle-teal', name: 'Powłoka φ (r = 1,618 · Ø = 3,236)', r: PHI, color: '#2dd4bf', wireColor: '#2dd4bf' },
    { id: 'vertex-red', role: 'vertex-red', name: 'Torus Werteksu / Dysk (r = 1 · Ø = 2)', r: 1.0, color: '#ef4444', wireColor: '#f87171' },
    { id: 'center-green', role: 'center-green', name: 'Powłoka 1/φ (r = 0,618 · Ø = 1,236)', r: INV_PHI, color: '#10b981', wireColor: '#34d399' },
    { id: 'polar-blue', role: 'polar-blue', name: 'Powłoka 1/φ² (r = 0,382 · Ø = 0,764)', r: INV_PHI2, color: '#3b82f6', wireColor: '#60a5fa' },
  ];

  return specs.map((s) => ({
    id: s.id,
    role: s.role,
    name: s.name,
    color: s.color,
    wireColor: s.wireColor,
    xc: concentric ? 0 : s.r * INV_PHI,
    yc: 0,
    r: s.r,
    visible: true,
  }));
}

export function createPresetStudioState(preset: PresetId = 'golden-double'): DoubleTorusStudioState {
  const circles =
    preset === 'reference-html'
      ? createReferenceHtmlCircles()
      : preset === 'pure-phi'
        ? createPurePhiSeriesCircles(false)
        : createGoldenDoubleTorusCircles();

  const teal = circles.find((c) => c.role === 'middle-teal');
  const innerH = computeKerrHorizonForCircle(teal, true);

  return {
    preset,
    circles,
    hyperboloid: createHyperboloidPreset(preset === 'pure-phi' ? 'kerr-kepler' : 'wheeler'),
    diskShapeMode: 'arc-bowl',
    diskParallelMapping: 'both',
    showDisk: true,
    showDiskParallels: true,
    showKerrGoldenPartitions: false,
    showPhiScale: true,
    showInnerHorizon: false,
    showOuterHorizon: false,
    innerHorizonKerrLock: true,
    innerHorizonCustomA: innerH ? innerH.A : Math.hypot(SQRT_PHI, 1),
    showStars: true,
    cutaway180: false,
    surfaceOpacity: 0.26,
    wireOpacity: 0.34,
  };
}

/**
 * Bierze jeden boczny łuk wrzeciona fioletowego torusa, obraca go o 90 stopni wklęsłością w dół
 * i dopasowuje jako wklęsły Dysk Ziemi (w trybie 'arc-bowl' końce łuku leżą dokładnie na -1 i +1,
 * a w trybie 'arc-raw' zachowują surowy wymiar 1:1 z wrzeciona ±yPinch).
 */
export function resolvePurpleSpindleGeometry(
  circles: GoldenTorusCircle[],
  mode: DiskShapeMode = 'arc-bowl',
): SpindleDiskGeometry {
  const purple = circles.find((c) => c.role === 'outer-purple');
  const usePurple = Boolean(purple && purple.r > purple.xc + 1e-3);
  const xc = usePurple ? purple!.xc : PHI;
  const r = usePurple ? purple!.r : PHI2;

  const rawHalfChord = Math.sqrt(Math.max(1e-6, r * r - xc * xc));
  const rawSagitta = Math.max(1e-4, r - xc);
  const thetaMaxRad = Math.atan2(rawHalfChord, Math.max(1e-6, xc));
  const thetaMaxDeg = (thetaMaxRad * 180) / Math.PI;

  const scale = mode === 'arc-raw' ? 1.0 : DISK_RADIUS_NORM / rawHalfChord;
  const xRim = rawHalfChord * scale;
  const rArc = r * scale;
  const yCenter = xc * scale;
  const yBottom = -rawSagitta * scale;
  const arcLengthNorm = rArc * thetaMaxRad;
  const arcStretchRatio = arcLengthNorm / Math.max(1e-6, xRim);

  return {
    xc,
    r,
    scale,
    xRim,
    rArc,
    yCenter,
    yBottom,
    thetaMaxRad,
    thetaMaxDeg,
    arcLengthNorm,
    arcStretchRatio,
  };
}

/**
 * Próbkuje połowę obróconego o 90° wklęsłego łuku dysku od Bieguna Pn. na dnie (X = 0, Y = yBottom)
 * do Rantu (X = side * xRim, Y = 0).
 */
export function sampleRotatedSpindleArcHalf(
  geom: SpindleDiskGeometry,
  side: -1 | 1,
  steps = 72,
): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const alpha = u * geom.thetaMaxRad;
    const xAbs = geom.rArc * Math.sin(alpha);
    const y = geom.yCenter - geom.rArc * Math.cos(alpha);
    pts.push({ x: side * xAbs, y });
  }
  return pts;
}

interface RawParallelSpec {
  id: string;
  uFrac: number;
  shortLabel: string;
  fullLabel: string;
  color: string;
  group: 'disk' | 'wheeler';
}

const GEOGRAPHIC_PARALLEL_SPECS: RawParallelSpec[] = [
  { id: 'sp-pole', uFrac: 0, shortLabel: 'Biegun Pn.', fullLabel: 'Biegun Północny (90° Pn.)', color: '#94a3b8', group: 'disk' },
  { id: 'sp-arctic', uFrac: ARCTIC_R_NORM, shortLabel: 'Koło Pn.', fullLabel: 'Koło Podbiegunowe Pn. (66,56° Pn.)', color: '#38bdf8', group: 'disk' },
  { id: 'sp-cancer', uFrac: TROPIC_CANCER_R_NORM, shortLabel: 'Rak', fullLabel: 'Zwrotnik Raka (23,44° Pn.)', color: '#facc15', group: 'disk' },
  { id: 'sp-equator', uFrac: EQUATOR_R_NORM, shortLabel: 'Równik', fullLabel: 'Równik (0°)', color: '#fb923c', group: 'disk' },
  { id: 'sp-capricorn', uFrac: TROPIC_CAPRICORN_R_NORM, shortLabel: 'Kozior.', fullLabel: 'Zwrotnik Koziorożca (23,44° Pd.)', color: '#facc15', group: 'disk' },
  { id: 'sp-antarctic', uFrac: ANTARCTIC_R_NORM, shortLabel: 'Koło Pd.', fullLabel: 'Koło Podbiegunowe Pd. (66,56° Pd.)', color: '#818cf8', group: 'disk' },
  { id: 'sp-rim', uFrac: 1, shortLabel: 'Rant', fullLabel: 'Rant Dysku (90° Pd.)', color: '#fbbf24', group: 'disk' },
];

const WHEELER_GOLDEN_PARALLEL_SPECS: RawParallelSpec[] = [
  { id: 'wh-68n', uFrac: KERR_GOLDEN_HALF_BELT, shortLabel: '68,75° φ', fullLabel: 'Maks. precesja Wheelera 68,75° Pn. · 1/(2φ³)', color: '#22d3ee', group: 'wheeler' },
  { id: 'wh-phi4n', uFrac: INV_PHI4, shortLabel: '1/φ⁴', fullLabel: 'Złote Koło Pn. 1/φ⁴ (63,74° Pn.)', color: '#c084fc', group: 'wheeler' },
  { id: 'wh-phi3', uFrac: INV_PHI3, shortLabel: '1/φ³', fullLabel: 'Punkt napędowy Wheelera C4 · 1/φ³', color: '#e879f9', group: 'wheeler' },
  { id: 'wh-phi2', uFrac: INV_PHI2, shortLabel: '1/φ² (21,25°)', fullLabel: 'Złoty Zwrotnik Raka 1/φ² · 21,25° Pn.', color: '#22d3ee', group: 'wheeler' },
  { id: 'wh-spin-a', uFrac: KERR_GOLDEN_SPIN_A, shortLabel: 'φ⁻³/²', fullLabel: 'Złoty podział φ⁻³/² (równy głębokości tego dysku!)', color: '#f472b6', group: 'wheeler' },
  { id: 'wh-phi1', uFrac: INV_PHI, shortLabel: '1/φ (21,25°)', fullLabel: 'Złoty Zwrotnik Koziorożca 1/φ · 21,25° Pd.', color: '#22d3ee', group: 'wheeler' },
  { id: 'wh-phi4s', uFrac: 1 - INV_PHI4, shortLabel: '1−1/φ⁴', fullLabel: 'Złote Koło Pd. 1 − 1/φ⁴ (63,74° Pd.)', color: '#c084fc', group: 'wheeler' },
  { id: 'wh-68s', uFrac: 1 - KERR_GOLDEN_HALF_BELT, shortLabel: '68,75° Pd.', fullLabel: 'Maks. precesja Wheelera 68,75° Pd. · 1 − 1/(2φ³)', color: '#22d3ee', group: 'wheeler' },
];

function evalRotatedArcParallelMarker(
  geom: SpindleDiskGeometry,
  spec: RawParallelSpec,
  mapping: 'surface' | 'map',
): SpindleParallelMarker {
  const u = Math.max(0, Math.min(1, spec.uFrac));
  const latDeg = 90 - 180 * u;

  let alphaRad = 0;
  let xAbs = 0;
  let y = 0;

  if (mapping === 'surface') {
    alphaRad = u * geom.thetaMaxRad;
    xAbs = geom.rArc * Math.sin(alphaRad);
    y = geom.yCenter - geom.rArc * Math.cos(alphaRad);
  } else {
    xAbs = u * geom.xRim;
    const sinA = Math.max(0, Math.min(1, xAbs / Math.max(1e-6, geom.rArc)));
    alphaRad = Math.asin(sinA);
    y = geom.yCenter - geom.rArc * Math.cos(alphaRad);
  }

  const nxOut = Math.sin(alphaRad);
  const nyOut = -Math.cos(alphaRad);
  const slopeDeg = (alphaRad * 180) / Math.PI;
  const surfaceArcNorm = geom.rArc * alphaRad;
  const surfaceKm = (alphaRad / Math.max(1e-6, geom.thetaMaxRad)) * DISK_RADIUS_KM;
  const mapKm = (xAbs / Math.max(1e-6, geom.xRim)) * DISK_RADIUS_KM;
  const ringRadiusKm = mapKm;
  const ringCircumferenceKm = 2 * Math.PI * ringRadiusKm;

  return {
    id: `${spec.id}-${mapping}`,
    shortLabel: spec.shortLabel,
    fullLabel: spec.fullLabel,
    color: spec.color,
    group: spec.group,
    mapping,
    uFrac: u,
    latDeg,
    xAbs,
    y,
    nxOut,
    nyOut,
    slopeDeg,
    surfaceArcNorm,
    surfaceKm,
    mapKm,
    ringRadiusKm,
    ringCircumferenceKm,
  };
}

/**
 * Wyznacza położenia zwrotników, równika, kół podbiegunowych oraz złotych podziałów Wheelera
 * na wklęsłym łuku dysku (jednym łuku wrzeciona obróconym o 90°): względem powierzchni i względem mapy.
 */
export function computeSpindleDiskParallels(
  geom: SpindleDiskGeometry,
  shapeMode: DiskShapeMode,
  mappingMode: DiskParallelMappingMode,
  includeGeographic: boolean,
  includeWheelerGolden: boolean,
): {
  surfaceMarkers: SpindleParallelMarker[];
  mapMarkers: SpindleParallelMarker[];
} {
  if (shapeMode === 'flat') {
    return { surfaceMarkers: [], mapMarkers: [] };
  }

  const specs: RawParallelSpec[] = [];
  if (includeGeographic) specs.push(...GEOGRAPHIC_PARALLEL_SPECS);
  if (includeWheelerGolden) specs.push(...WHEELER_GOLDEN_PARALLEL_SPECS);

  const wantSurface = mappingMode === 'surface' || mappingMode === 'both';
  const wantMap = mappingMode === 'map' || mappingMode === 'both';

  return {
    surfaceMarkers: wantSurface ? specs.map((s) => evalRotatedArcParallelMarker(geom, s, 'surface')) : [],
    mapMarkers: wantMap ? specs.map((s) => evalRotatedArcParallelMarker(geom, s, 'map')) : [],
  };
}

export function getActiveAxisSnapValues(
  showDiskParallels: boolean,
  showPhiScale: boolean,
  showKerrGoldenPartitions = false,
): Array<{ x: number; label: string; color: string }> {
  const result: Array<{ x: number; label: string; color: string }> = [
    { x: 0, label: 'Oś 0', color: '#e2e8f0' },
  ];

  const addBoth = (x: number, label: string, color: string) => {
    if (x <= 1e-6) return;
    result.push({ x, label, color });
    result.push({ x: -x, label: `−${label}`, color });
  };

  if (showDiskParallels) {
    for (const m of DISK_AXIS_MARKERS) {
      if (m.x > 0) addBoth(m.x, m.shortLabel, m.color);
    }
  }
  if (showKerrGoldenPartitions) {
    for (const m of KERR_GOLDEN_AXIS_MARKERS) {
      if (m.x > 0) addBoth(m.x, m.shortLabel, m.color);
    }
  }
  if (showPhiScale) {
    for (const m of PHI_AXIS_MARKERS) {
      if (m.x > 0) addBoth(m.x, m.shortLabel, m.color);
    }
  }
  return result;
}

export interface DragSnapOutcome {
  xc: number;
  yc: number;
  r: number;
  guide: SnapPoint2D | null;
}

export function solveMagnetSnapForMove(
  rawXc: number,
  rawYc: number,
  r: number,
  movingId: string,
  allCircles: GoldenTorusCircle[],
  axisSnaps: Array<{ x: number; label: string; color: string }>,
  tol: number,
): DragSnapOutcome {
  const xcClamped = Math.max(0, rawXc);
  let bestDist = tol;
  let bestXc = xcClamped;
  let bestYc = rawYc;
  let bestGuide: SnapPoint2D | null = null;

  const yZeroDist = Math.abs(rawYc);
  const snappedY = yZeroDist <= tol ? 0 : rawYc;
  if (yZeroDist <= tol) bestYc = 0;

  const halfChord = r * r >= snappedY * snappedY ? Math.sqrt(Math.max(0, r * r - snappedY * snappedY)) : null;

  for (const pt of axisSnaps) {
    if (pt.x >= 0) {
      const dCenter = Math.abs(xcClamped - pt.x);
      if (dCenter < bestDist) {
        bestDist = dCenter;
        bestXc = pt.x;
        bestYc = snappedY;
        bestGuide = { x: pt.x, y: snappedY, label: `Środek → ${pt.label}`, color: pt.color };
      }
    }

    const candRightXc = pt.x - r;
    if (candRightXc >= 0) {
      const dRight = Math.abs(xcClamped - candRightXc);
      if (dRight < bestDist) {
        bestDist = dRight;
        bestXc = candRightXc;
        bestYc = snappedY;
        bestGuide = { x: pt.x, y: snappedY, label: `Brzeg → ${pt.label}`, color: pt.color };
      }
    }

    const candLeftXc = pt.x + r;
    if (candLeftXc >= 0) {
      const dLeft = Math.abs(xcClamped - candLeftXc);
      if (dLeft < bestDist) {
        bestDist = dLeft;
        bestXc = candLeftXc;
        bestYc = snappedY;
        bestGuide = { x: pt.x, y: snappedY, label: `Wrzeciono → ${pt.label}`, color: pt.color };
      }
    }

    if (halfChord !== null && Math.abs(snappedY) > 1e-4) {
      const candCrossRight = pt.x - halfChord;
      if (candCrossRight >= 0) {
        const dCR = Math.abs(xcClamped - candCrossRight);
        if (dCR < bestDist) {
          bestDist = dCR;
          bestXc = candCrossRight;
          bestYc = snappedY;
          bestGuide = { x: pt.x, y: 0, label: `Dysk → ${pt.label}`, color: pt.color };
        }
      }
      const candCrossLeft = pt.x + halfChord;
      if (candCrossLeft >= 0) {
        const dCL = Math.abs(xcClamped - candCrossLeft);
        if (dCL < bestDist) {
          bestDist = dCL;
          bestXc = candCrossLeft;
          bestYc = snappedY;
          bestGuide = { x: pt.x, y: 0, label: `Dysk → ${pt.label}`, color: pt.color };
        }
      }
    }
  }

  for (const other of allCircles) {
    if (other.id === movingId || !other.visible) continue;
    const sides = other.xc > 1e-4 ? [1, -1] : [1];
    for (const side of sides) {
      const ox = side * other.xc;
      const oy = other.yc;
      const dx = xcClamped - ox;
      const dy = rawYc - oy;
      const dist = Math.hypot(dx, dy);
      if (dist < 1e-5) continue;

      const targets: Array<{ targetD: number; kind: string }> = [
        { targetD: other.r + r, kind: 'Styk zewn.' },
        { targetD: Math.abs(other.r - r), kind: 'Styk wewn.' },
      ];

      for (const t of targets) {
        if (t.targetD < 1e-4) continue;
        const err = Math.abs(dist - t.targetD);
        if (err < bestDist) {
          const ux = dx / dist;
          const uy = dy / dist;
          const nextXc = ox + ux * t.targetD;
          const nextYc = oy + uy * t.targetD;
          if (nextXc < 0) continue;

          const signContact = t.kind === 'Styk zewn.' ? 1 : other.r >= r ? 1 : -1;
          bestDist = err;
          bestXc = nextXc;
          bestYc = Math.abs(nextYc) <= tol * 0.45 ? 0 : nextYc;
          bestGuide = {
            x: ox + ux * other.r * signContact,
            y: oy + uy * other.r * signContact,
            label: `${t.kind} (${other.name.split(' ')[0]})`,
            color: '#fbbf24',
          };
        }
      }
    }
  }

  if (!bestGuide && yZeroDist <= tol) {
    bestGuide = { x: bestXc, y: 0, label: 'Oś dysku (Y = 0)', color: '#fbbf24' };
  }

  return { xc: bestXc, yc: bestYc, r, guide: bestGuide };
}

export function solveMagnetSnapForRadius(
  xc: number,
  yc: number,
  rawR: number,
  resizingId: string,
  allCircles: GoldenTorusCircle[],
  axisSnaps: Array<{ x: number; label: string; color: string }>,
  tol: number,
): DragSnapOutcome {
  const rClamped = Math.max(0.04, rawR);
  let bestDist = tol;
  let bestR = rClamped;
  let bestGuide: SnapPoint2D | null = null;

  const phiRadii: Array<{ val: number; label: string }> = [
    { val: INV_PHI4, label: 'r = 1/φ⁴' },
    { val: INV_PHI3, label: 'r = 1/φ³' },
    { val: INV_PHI2, label: 'r = 1/φ²' },
    { val: 0.5, label: 'r = 0,5 (Ø = 1)' },
    { val: INV_PHI, label: 'r = 1/φ' },
    { val: 1.0, label: 'r = 1 (Ø = 2)' },
    { val: PHI, label: 'r = φ' },
    { val: PHI2, label: 'r = φ²' },
    { val: PHI3, label: 'r = φ³' },
  ];
  for (const pr of phiRadii) {
    const err = Math.abs(rClamped - pr.val);
    if (err < bestDist) {
      bestDist = err;
      bestR = pr.val;
      bestGuide = { x: xc, y: yc + pr.val, label: pr.label, color: '#a78bfa' };
    }
  }

  if (xc > 0.04) {
    const errHorn = Math.abs(rClamped - xc);
    if (errHorn < bestDist) {
      bestDist = errHorn;
      bestR = xc;
      bestGuide = { x: 0, y: yc, label: 'Torus rogowy (r = X)', color: '#34d399' };
    }
  }

  for (const pt of axisSnaps) {
    const candR = Math.hypot(pt.x - xc, yc);
    if (candR < 0.04) continue;
    const err = Math.abs(rClamped - candR);
    if (err < bestDist) {
      bestDist = err;
      bestR = candR;
      bestGuide = { x: pt.x, y: 0, label: `Przechodzi przez ${pt.label}`, color: pt.color };
    }
  }

  for (const other of allCircles) {
    if (other.id === resizingId || !other.visible) continue;
    const sides = other.xc > 1e-4 ? [1, -1] : [1];
    for (const side of sides) {
      const ox = side * other.xc;
      const oy = other.yc;
      const d = Math.hypot(xc - ox, yc - oy);
      if (d < 1e-5) continue;

      const candidates: Array<{ rCand: number; label: string; contactFactor: number }> = [
        { rCand: Math.abs(d - other.r), label: 'Styk zewn.', contactFactor: 1 },
        { rCand: Math.abs(other.r - d), label: 'Styk wewn.', contactFactor: 1 },
        { rCand: d + other.r, label: 'Obejmuje styk', contactFactor: -1 },
      ];

      for (const c of candidates) {
        if (c.rCand < 0.04) continue;
        const err = Math.abs(rClamped - c.rCand);
        if (err < bestDist) {
          const ux = (xc - ox) / d;
          const uy = (yc - oy) / d;
          bestDist = err;
          bestR = c.rCand;
          bestGuide = {
            x: ox + ux * other.r * c.contactFactor,
            y: oy + uy * other.r * c.contactFactor,
            label: `${c.label} (${other.name.split(' ')[0]})`,
            color: '#fbbf24',
          };
        }
      }
    }
  }

  return { xc, yc, r: bestR, guide: bestGuide };
}

export function snapCircleTangentToNearest(
  circle: GoldenTorusCircle,
  allCircles: GoldenTorusCircle[],
): GoldenTorusCircle {
  if (circle.role === 'polar-red' || circle.role === 'polar-blue') {
    const spindle =
      allCircles.find((c) => c.role === 'middle-teal' && c.visible) ||
      allCircles.find((c) => c.role === 'outer-purple' && c.visible);
    if (spindle) {
      const target =
        spindle.r < 1.8
          ? allCircles.find((c) => c.role === 'outer-purple' && c.visible) || spindle
          : spindle;
      const solved = solvePolarTorusTangentToSpindle(target.xc, target.r);
      const sign = circle.yc >= 0 ? 1 : -1;
      return { ...circle, xc: solved.xc, yc: sign * solved.yc, r: solved.r };
    }
  }

  if (circle.role === 'tropic-yellow') {
    return {
      ...circle,
      xc: EQUATOR_R_NORM,
      r: solveYellowTropicRadius(circle.yc),
    };
  }

  let bestR = circle.r;
  let bestDiff = Infinity;
  for (const other of allCircles) {
    if (other.id === circle.id || !other.visible) continue;
    for (const side of other.xc > 1e-4 ? [1, -1] : [1]) {
      const d = Math.hypot(circle.xc - side * other.xc, circle.yc - other.yc);
      if (d < 1e-4) continue;
      for (const cand of [Math.abs(other.r - d), Math.abs(d - other.r), d + other.r]) {
        if (cand < 0.05) continue;
        const diff = Math.abs(cand - circle.r);
        if (diff > 1e-5 && diff < bestDiff) {
          bestDiff = diff;
          bestR = cand;
        }
      }
    }
  }
  return { ...circle, r: bestR };
}

export function formatPl(val: number, digits = 3): string {
  if (!Number.isFinite(val)) return '0';
  return val.toFixed(digits).replace('.', ',');
}
