import * as THREE from 'three';
import { CelestialPosition } from '../../../typy/astrologia';
import { ZODIAC_SIGNS } from '../../../narzedzia/rachubaKosmogramu';
import { buildSpecTimeAndEarthFrame } from '../../../astronomia/silnikEfemeryd';
import {
  GREEN_TORUS_MAJOR_R,
  GREEN_TORUS_TUBE_R,
  OBLIQUITY_RAD,
} from '../../../narzedzia/wysokosciLeja';
import { ERGO3_CONFIG } from '../../../narzedzia/odwzorowanieTrojdzielneKerra';
import { PHI } from '../../../narzedzia/stalePrzekrojuZlotegoPodzialu';
import { evalSmoothWheelerVortexTiltDeg } from '../../../scena3d/dysk3d/obliczKlatkeDysku3D';
import {
  ORTHO_SPINDLE_VX_PINCH_Y,
  PHI_POLAR_DONUT_R,
  PHI_POLAR_DONUT_RTUBE,
  PHI_POLAR_DONUT_Y,
  buildSerceZiemiTropicAssembly,
} from '../../../scena3d/dysk3d/budujTorusyRogowe';
import { buildConcentricGyroZodiacBand } from '../../../scena3d/dysk3d/budujZodiakIDomy';
import {
  R_DISK,
  ccwVecXZ,
  clearGroup,
  createArrowHead,
  createRadialHouseDegreeBadge,
  getCCWAngle,
  getSurfaceY,
} from '../../../scena3d/dysk3d/wspolneDysku3D';
import { buildHornTorusAssembly } from '../../../scena3d/dysk3d/pomocnikiTrzyD';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const _yAxis = new THREE.Vector3(0, 1, 0);

// Kanoniczne promienie płaskiej Tarczy Zodiaku spoczywającej bezpośrednio wokół Dysku Ziemi (R_DISK = 8,50, y = 0)
export const FLAT_DISK_ZODIAC_INNER_R = 8.58;
export const FLAT_DISK_ZODIAC_MID_R = 9.14;
export const FLAT_DISK_ZODIAC_OUTER_R = 10.22;

// Trzy czyste wrzeciona zakotwiczone bezpośrednio na tarczy Złotego Dysku (bez zewnętrznych baniek poza dyskiem):
// 1) Wrzeciono równikowe Werteksu (talia 4,25 -> ogniska ±7,65),
// 2) Zielone wrzeciono środkowego torusa φ (talia na Rancie Dysku 8,50 -> ogniska ±13,75),
// 3) Fioletowe wrzeciono ostatniego torusa φ² (talia RÓWNIEŻ na Rancie Dysku 8,50 -> ogniska ±17,49)
export const VERTEX_EQUATOR_SPINDLE_WAIST_R = R_DISK * 0.5; // 4,2500 — Równik
export const VERTEX_EQUATOR_SPINDLE_PINCH_Y = ORTHO_SPINDLE_VX_PINCH_Y; // 7,6454

export const SOUTH_POLAR_SPINDLE_WAIST_R = R_DISK; // 8,5000 — Rant Dysku
export const SOUTH_POLAR_SPINDLE_PINCH_Y = ERGO3_CONFIG.yCross; // ≈ 17,4945

export const GREEN_RIM_SPINDLE_WAIST_R = R_DISK; // 8,5000 — Rant Dysku
export const GREEN_RIM_SPINDLE_PINCH_Y = R_DISK * PHI; // 13,7533

export interface RaySimTorusVisibilityState {
  greenRimSpindle: boolean;
  southPolarSpindle: boolean;
  vertexSpindle: boolean;
  hornTorus: boolean;
  upperRedTorus: boolean;
  lowerBlueTorus: boolean;
  yellowHeartTorus: boolean;
}

export const DEFAULT_RAYSIM_TORUS_VISIBILITY: RaySimTorusVisibilityState = {
  greenRimSpindle: true,
  southPolarSpindle: true,
  vertexSpindle: true,
  hornTorus: true,
  upperRedTorus: true,
  lowerBlueTorus: true,
  yellowHeartTorus: true,
};

export interface AstroAnglePointSummary {
  id: string;
  badgeId: string;
  symbol: string;
  label: string;
  lonDeg: number;
  signSymbol: string;
  signName: string;
  degInSign: number;
  minInSign: number;
  degStr: string;
  formattedShort: string;
  formattedFull: string;
  colorHex: string;
  lineHex: number;
}

export interface RaySimAstroAnglesSummary {
  asc: AstroAnglePointSummary;
  dsc: AstroAnglePointSummary;
  mc: AstroAnglePointSummary;
  ic: AstroAnglePointSummary;
  vx: AstroAnglePointSummary;
  avx: AstroAnglePointSummary;
  sun: AstroAnglePointSummary;
  moon: AstroAnglePointSummary;
}

function norm360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export function formatEclipticPointSummary(
  id: string,
  badgeId: string,
  symbol: string,
  label: string,
  lonDegRaw: number,
  colorHex: string,
  lineHex: number
): AstroAnglePointSummary {
  const lonDeg = norm360(lonDegRaw);
  const signIdx = Math.min(11, Math.floor(lonDeg / 30));
  const sign = ZODIAC_SIGNS[signIdx] ?? ZODIAC_SIGNS[0];
  const within = lonDeg - signIdx * 30;
  let degInSign = Math.floor(within);
  let minInSign = Math.floor((within - degInSign) * 60);
  if (minInSign >= 60) {
    minInSign = 0;
    degInSign += 1;
  }
  const mm = String(minInSign).padStart(2, '0');
  const dd = String(degInSign).padStart(2, '0');
  const degStr = `${dd}°${sign.symbol}${mm}'`;
  return {
    id,
    badgeId,
    symbol,
    label,
    lonDeg,
    signSymbol: sign.symbol,
    signName: sign.name,
    degInSign,
    minInSign,
    degStr,
    formattedShort: `${label} ${dd}°${mm}′ ${sign.symbol}`,
    formattedFull: `${dd}°${mm}′ ${sign.name}`,
    colorHex,
    lineHex,
  };
}

export function computeRaySimAstroAnglesSummary(
  positions: CelestialPosition[],
  currentDate: Date,
  latDeg: number,
  lonDeg: number
): RaySimAstroAnglesSummary {
  const specFrame = buildSpecTimeAndEarthFrame(currentDate, latDeg, lonDeg, 0);
  const ramcDeg = specFrame.ramcDeg;
  const ramcRad = ramcDeg * DEG2RAD;
  const phiRad = THREE.MathUtils.clamp(latDeg, -89.9, 89.9) * DEG2RAD;
  const eps = specFrame.epsTrueRad;

  const mcPos = positions.find((p) => p.id === 'MC');
  const ascPos = positions.find((p) => p.id === 'Asc');
  const vxPos = positions.find((p) => p.id === 'Vertex');
  const sunPos = positions.find((p) => p.id === 'Sun');
  const moonPos = positions.find((p) => p.id === 'Moon');

  const fallbackMcDeg = norm360(
    Math.atan2(Math.sin(ramcRad), Math.cos(ramcRad) * Math.cos(eps)) * RAD2DEG
  );
  const fallbackAscDeg = norm360(
    Math.atan2(
      Math.cos(ramcRad),
      -(Math.sin(ramcRad) * Math.cos(eps) + Math.tan(phiRad) * Math.sin(eps))
    ) * RAD2DEG
  );
  const coLatRad =
    (90 - Math.abs(THREE.MathUtils.clamp(latDeg, -89.5, 89.5))) *
    Math.sign(latDeg || 1) *
    DEG2RAD;
  const ramcIcRad = (ramcDeg + 180) * DEG2RAD;
  const fallbackVxDeg = norm360(
    Math.atan2(
      Math.cos(ramcIcRad),
      -(Math.sin(ramcIcRad) * Math.cos(eps) + Math.tan(coLatRad) * Math.sin(eps))
    ) * RAD2DEG
  );

  const mcLon = mcPos?.lon ?? fallbackMcDeg;
  const ascLon = ascPos?.lon ?? fallbackAscDeg;
  const vxLon = vxPos?.lon ?? fallbackVxDeg;
  const sunLon = sunPos?.lon ?? 0;
  const moonLon = moonPos?.lon ?? 0;

  return {
    asc: formatEclipticPointSummary('ASC', 'Asc', 'AC', 'ASC', ascLon, '#38bdf8', 0x38bdf8),
    dsc: formatEclipticPointSummary('DSC', 'DC', 'DC', 'DSC', ascLon + 180, '#7dd3fc', 0x0ea5e9),
    mc: formatEclipticPointSummary('MC', 'MC', 'MC', 'MC', mcLon, '#facc15', 0xfacc15),
    ic: formatEclipticPointSummary('IC', 'IC', 'IC', 'IC', mcLon + 180, '#fde047', 0xf59e0b),
    vx: formatEclipticPointSummary('VX', 'Vertex', '☩', 'VX', vxLon, '#fb7185', 0xf43f5e),
    avx: formatEclipticPointSummary('AVX', 'AntiVertex', 'AVX', 'AVX', vxLon + 180, '#fda4af', 0xfb7185),
    sun: formatEclipticPointSummary('Sun', 'Sun', '☉', '☉', sunLon, '#facc15', 0xfacc15),
    moon: formatEclipticPointSummary('Moon', 'Moon', '☽', '☽', moonLon, '#2dd4bf', 0x2dd4bf),
  };
}

/**
 * Buduje tylko wewnętrzne wrzeciono („cytrynę”) zakotwiczone w płaszczyźnie dysku dokładnie na okręgu `waistRadius`
 * i zbiegające się gładko w pochylonych wierzchołkach ±pinchY.
 */
function buildPinnedDiskOnlySpindleGroup(params: {
  waistRadius: number;
  pinchY: number;
  tiltQuat: THREE.Quaternion;
  phaseRad: number;
  meridianColor: number;
  waistRingColor: number;
  meridianOpacity: number;
  meridianCount: number;
}): THREE.Group {
  const {
    waistRadius,
    pinchY,
    tiltQuat,
    phaseRad,
    meridianColor,
    waistRingColor,
    meridianOpacity,
    meridianCount,
  } = params;

  const group = new THREE.Group();
  const invTilt = tiltQuat.clone().invert();
  const yDisk = getSurfaceY(waistRadius, 1.0) + 0.008;

  const evalArcPointWorld = (psiWorld: number, uNorm: number): THREE.Vector3 => {
    const pDiskWorld = new THREE.Vector3(
      waistRadius * Math.cos(psiWorld),
      yDisk,
      -waistRadius * Math.sin(psiWorld)
    );
    const qLocal = pDiskWorld.clone().applyQuaternion(invTilt);
    const rho0 = Math.hypot(qLocal.x, qLocal.z);
    if (rho0 < 1e-4) {
      return new THREE.Vector3(0, uNorm * pinchY, 0).applyQuaternion(tiltQuat);
    }
    const ux = qLocal.x / rho0;
    const uz = qLocal.z / rho0;
    const tSq = rho0 * rho0 + qLocal.y * qLocal.y;
    const xCenter = (pinchY * pinchY - tSq) / (2.0 * rho0);
    const arcRadius = Math.hypot(xCenter, pinchY);
    const vTop = Math.atan2(pinchY, xCenter);
    const vArc = uNorm * vTop;
    const rho = Math.max(0.0, -xCenter + arcRadius * Math.cos(vArc));
    const y = arcRadius * Math.sin(vArc);
    return new THREE.Vector3(rho * ux, y, rho * uz).applyQuaternion(tiltQuat);
  };

  const gridCoords: number[] = [];
  const uSteps = 40;
  for (let m = 0; m < meridianCount; m++) {
    const psi = (m / meridianCount) * Math.PI * 2 + phaseRad;
    let prev = evalArcPointWorld(psi, -1.0);
    for (let s = 1; s <= uSteps; s++) {
      const u = -1.0 + (2.0 * s) / uSteps;
      const curr = evalArcPointWorld(psi, u);
      gridCoords.push(prev.x, prev.y, prev.z, curr.x, curr.y, curr.z);
      prev = curr;
    }
  }

  const parallelUs = [-0.72, -0.46, -0.22, 0.22, 0.46, 0.72];
  const ringSteps = 96;
  for (const uVal of parallelUs) {
    let prev = evalArcPointWorld(0, uVal);
    for (let s = 1; s <= ringSteps; s++) {
      const psi = (s / ringSteps) * Math.PI * 2;
      const curr = evalArcPointWorld(psi, uVal);
      gridCoords.push(prev.x, prev.y, prev.z, curr.x, curr.y, curr.z);
      prev = curr;
    }
  }

  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridCoords, 3));
  group.add(
    new THREE.LineSegments(
      gridGeo,
      new THREE.LineBasicMaterial({
        color: meridianColor,
        transparent: true,
        opacity: meridianOpacity,
        depthWrite: false,
      })
    )
  );

  // Pierścień zakotwiczenia talii wrzeciona bezpośrednio na powierzchni dysku
  const waistPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 128; i++) {
    const a = (i / 128) * Math.PI * 2;
    waistPts.push(
      new THREE.Vector3(waistRadius * Math.cos(a), yDisk, -waistRadius * Math.sin(a))
    );
  }
  group.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(waistPts),
      new THREE.LineBasicMaterial({
        color: waistRingColor,
        transparent: true,
        opacity: Math.min(0.88, meridianOpacity + 0.28),
        depthWrite: false,
      })
    )
  );

  return group;
}

export interface RaySimAllTorusesRig {
  rootGroup: THREE.Group;
  hornTorusGroup: THREE.Group;
  upperRedTorusGroup: THREE.Group;
  lowerBlueTorusGroup: THREE.Group;
  yellowHeartTorusGroup: THREE.Group;
  spindlesRootGroup: THREE.Group;
  lastSpindlesSig: string;
}

/**
 * Buduje 3 czyste wrzeciona zakotwiczone na dysku oraz 4 torusy wewnętrzne na dysku
 * (Torus Rogowy 4,25, Czerwony Górny, Niebieski Dolny, Żółty Serce Ziemi).
 */
export function buildRaySimAllTorusesRig(): RaySimAllTorusesRig {
  const rootGroup = new THREE.Group();
  const originXZ = new THREE.Vector3(0, 0, 0);

  // 1. Torus Rogowy Dysku (4,25 × 4,25, od bieguna 0 przez równik 4,25 do rantu 8,50)
  const hornTorusGroup = buildHornTorusAssembly({
    centerXZ: originXZ,
    rotY: 0,
    majorR: GREEN_TORUS_MAJOR_R,
    tubeRX: GREEN_TORUS_TUBE_R,
    tubeRY: GREEN_TORUS_TUBE_R,
    uSegs: 88,
    vSegs: 52,
    meridianCount: 20,
    parallelCount: 12,
    shellColor: 0x2dd4bf,
    gridColor: 0x2dd4bf,
    coreColor: 0x5eead4,
    shellOpacity: 0.05,
    gridOpacity: 0.26,
    showShell: false,
    shellMaterialMode: 'basic',
    coreStyle: 'none',
    vLineSteps: 64,
    uLineStepsFull: 108,
  });
  rootGroup.add(hornTorusGroup);

  // 2. Czerwony Torus Górny (+Y, wewnątrz obrysu dysku)
  const upperRedTorusGroup = new THREE.Group();
  const upperRedMesh = buildHornTorusAssembly({
    centerXZ: originXZ,
    rotY: 0,
    majorR: PHI_POLAR_DONUT_R,
    tubeRX: PHI_POLAR_DONUT_RTUBE,
    tubeRY: PHI_POLAR_DONUT_RTUBE,
    uSegs: 76,
    vSegs: 44,
    meridianCount: 18,
    parallelCount: 10,
    shellColor: 0xf43f5e,
    gridColor: 0xfb7185,
    coreColor: 0xf43f5e,
    shellOpacity: 0.05,
    gridOpacity: 0.24,
    showShell: false,
    shellMaterialMode: 'basic',
    coreStyle: 'none',
    vLineSteps: 48,
    uLineStepsFull: 96,
  });
  upperRedMesh.position.y = PHI_POLAR_DONUT_Y;
  upperRedTorusGroup.add(upperRedMesh);
  rootGroup.add(upperRedTorusGroup);

  // 3. Niebieski Torus Dolny (−Y, wewnątrz obrysu dysku)
  const lowerBlueTorusGroup = new THREE.Group();
  const lowerBlueMesh = buildHornTorusAssembly({
    centerXZ: originXZ,
    rotY: 0,
    majorR: PHI_POLAR_DONUT_R,
    tubeRX: PHI_POLAR_DONUT_RTUBE,
    tubeRY: PHI_POLAR_DONUT_RTUBE,
    uSegs: 76,
    vSegs: 44,
    meridianCount: 18,
    parallelCount: 10,
    shellColor: 0x3b82f6,
    gridColor: 0x60a5fa,
    coreColor: 0x3b82f6,
    shellOpacity: 0.05,
    gridOpacity: 0.24,
    showShell: false,
    shellMaterialMode: 'basic',
    coreStyle: 'none',
    vLineSteps: 48,
    uLineStepsFull: 96,
  });
  lowerBlueMesh.position.y = -PHI_POLAR_DONUT_Y;
  lowerBlueTorusGroup.add(lowerBlueMesh);
  rootGroup.add(lowerBlueTorusGroup);

  // 4. Żółty Torus Zwrotników (Serce Ziemi pod dyskiem)
  const yellowHeartTorusGroup = buildSerceZiemiTropicAssembly(originXZ, 0, 0.88);
  rootGroup.add(yellowHeartTorusGroup);

  // 5–7. Trzy czyste wrzeciona zakotwiczone na powierzchni dysku
  const spindlesRootGroup = new THREE.Group();
  rootGroup.add(spindlesRootGroup);

  return {
    rootGroup,
    hornTorusGroup,
    upperRedTorusGroup,
    lowerBlueTorusGroup,
    yellowHeartTorusGroup,
    spindlesRootGroup,
    lastSpindlesSig: '',
  };
}

export function updateRaySimAllTorusesRig(
  torusesRig: RaySimAllTorusesRig,
  latDeg: number,
  ramcDeg: number,
  diskRotY: number,
  vis: RaySimTorusVisibilityState
): void {
  const ramcAngle = getCCWAngle(ramcDeg);
  const meridianOutUnitXZ = new THREE.Vector3(Math.cos(ramcAngle), 0, -Math.sin(ramcAngle)).normalize();
  const vortexTiltRad = evalSmoothWheelerVortexTiltDeg(latDeg) * DEG2RAD;
  const tiltRotAxis = new THREE.Vector3().crossVectors(_yAxis, meridianOutUnitXZ);
  const tiltQuat =
    vortexTiltRad > 1e-6 && tiltRotAxis.lengthSq() > 1e-10
      ? new THREE.Quaternion().setFromAxisAngle(tiltRotAxis.normalize(), vortexTiltRad)
      : new THREE.Quaternion();

  torusesRig.hornTorusGroup.visible = vis.hornTorus;
  torusesRig.hornTorusGroup.rotation.set(0, diskRotY, 0);

  torusesRig.upperRedTorusGroup.visible = vis.upperRedTorus;
  torusesRig.upperRedTorusGroup.quaternion.copy(tiltQuat);

  torusesRig.lowerBlueTorusGroup.visible = vis.lowerBlueTorus;
  torusesRig.lowerBlueTorusGroup.quaternion.copy(tiltQuat);

  torusesRig.yellowHeartTorusGroup.visible = vis.yellowHeartTorus;
  torusesRig.yellowHeartTorusGroup.quaternion.copy(tiltQuat);

  const spindlesSig = [
    diskRotY.toFixed(4),
    tiltQuat.x.toFixed(4),
    tiltQuat.y.toFixed(4),
    tiltQuat.z.toFixed(4),
    tiltQuat.w.toFixed(4),
    vis.greenRimSpindle ? 1 : 0,
    vis.southPolarSpindle ? 1 : 0,
    vis.vertexSpindle ? 1 : 0,
  ].join('|');

  if (torusesRig.lastSpindlesSig !== spindlesSig) {
    torusesRig.lastSpindlesSig = spindlesSig;
    clearGroup(torusesRig.spindlesRootGroup);

    // A) Zielone wrzeciono na samym rancie dysku (R = 8,50, szczyty ±13,7533)
    if (vis.greenRimSpindle) {
      torusesRig.spindlesRootGroup.add(
        buildPinnedDiskOnlySpindleGroup({
          waistRadius: GREEN_RIM_SPINDLE_WAIST_R,
          pinchY: GREEN_RIM_SPINDLE_PINCH_Y,
          tiltQuat,
          phaseRad: diskRotY,
          meridianColor: 0x10b981,
          waistRingColor: 0x34d399,
          meridianOpacity: 0.34,
          meridianCount: 20,
        })
      );
    }

    // B) Większe wrzeciono wypadające na rancie dysku (szczyty ±17,49)
    if (vis.southPolarSpindle) {
      torusesRig.spindlesRootGroup.add(
        buildPinnedDiskOnlySpindleGroup({
          waistRadius: SOUTH_POLAR_SPINDLE_WAIST_R,
          pinchY: SOUTH_POLAR_SPINDLE_PINCH_Y,
          tiltQuat,
          phaseRad: diskRotY,
          meridianColor: 0xa78bfa,
          waistRingColor: 0xc4b5fd,
          meridianOpacity: 0.32,
          meridianCount: 20,
        })
      );
    }

    // C) Wrzeciono torusa Werteksu wokół całego Równika (r = 4,25, szczyty ±7,65)
    if (vis.vertexSpindle) {
      torusesRig.spindlesRootGroup.add(
        buildPinnedDiskOnlySpindleGroup({
          waistRadius: VERTEX_EQUATOR_SPINDLE_WAIST_R,
          pinchY: VERTEX_EQUATOR_SPINDLE_PINCH_Y,
          tiltQuat,
          phaseRad: diskRotY,
          meridianColor: 0xfda4af,
          waistRingColor: 0xf43f5e,
          meridianOpacity: 0.42,
          meridianCount: 18,
        })
      );
    }
  }
}

export interface RaySimZodiacDialRig {
  rootGroup: THREE.Group;
  staticBandGroup: THREE.Group;
  axesAndBadgesGroup: THREE.Group;
  sunDropLine: THREE.Line;
  moonDropLine: THREE.Line;
  lastBadgesSig: string;
  maxAnisotropy: number;
}

function createDashedDropLine(colorHex: number, opacity: number): THREE.Line {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const mat = new THREE.LineDashedMaterial({
    color: colorHex,
    dashSize: 0.24,
    gapSize: 0.16,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const ln = new THREE.Line(geo, mat);
  ln.frustumCulled = false;
  return ln;
}

function setLineEndpoints(line: THREE.Line, a: THREE.Vector3, b: THREE.Vector3): void {
  const attr = line.geometry.getAttribute('position') as THREE.BufferAttribute;
  const arr = attr.array as Float32Array;
  arr[0] = a.x;
  arr[1] = a.y;
  arr[2] = a.z;
  arr[3] = b.x;
  arr[4] = b.y;
  arr[5] = b.z;
  attr.needsUpdate = true;
  line.computeLineDistances();
  line.geometry.computeBoundingSphere();
}

function repelCircularDegrees(degs: number[], minSepDeg: number): void {
  for (let iter = 0; iter < 48; iter++) {
    for (let i = 0; i < degs.length; i++) {
      const next = (i + 1) % degs.length;
      let delta = (((degs[next] - degs[i]) % 360) + 360) % 360;
      if (delta > 180) delta -= 360;
      if (delta >= 0 && delta < minSepDeg) {
        const push = (minSepDeg - delta) * 0.5;
        degs[i] = (degs[i] - push + 360) % 360;
        degs[next] = (degs[next] + push + 360) % 360;
      }
    }
  }
}

export function buildRaySimZodiacDialRig(maxAnisotropy = 8): RaySimZodiacDialRig {
  const rootGroup = new THREE.Group();
  const staticBandGroup = new THREE.Group();
  const axesAndBadgesGroup = new THREE.Group();

  buildConcentricGyroZodiacBand(
    staticBandGroup,
    {
      rIn: FLAT_DISK_ZODIAC_INNER_R,
      rMid: FLAT_DISK_ZODIAC_MID_R,
      rOut: FLAT_DISK_ZODIAC_OUTER_R,
      rimColorHex: 0xf59e0b,
      midColorHex: 0xfbbf24,
      bandOpacity: 0.84,
      absDegFontSize: 0.19,
      signDegFontSize: 0.28,
      includeSideSymbols: true,
    },
    maxAnisotropy
  );

  const sunDropLine = createDashedDropLine(0xfacc15, 0.72);
  const moonDropLine = createDashedDropLine(0x2dd4bf, 0.65);

  rootGroup.add(staticBandGroup, axesAndBadgesGroup, sunDropLine, moonDropLine);

  return {
    rootGroup,
    staticBandGroup,
    axesAndBadgesGroup,
    sunDropLine,
    moonDropLine,
    lastBadgesSig: '',
    maxAnisotropy,
  };
}

export function updateRaySimZodiacDialRig(
  dialRig: RaySimZodiacDialRig,
  astro: RaySimAstroAnglesSummary,
  sunWorldPos: THREE.Vector3,
  moonWorldPos: THREE.Vector3,
  showDial: boolean,
  showAxes: boolean,
  showBadges: boolean
): void {
  dialRig.rootGroup.visible = showDial || showAxes;
  dialRig.staticBandGroup.visible = showDial;

  const rIn = FLAT_DISK_ZODIAC_INNER_R;
  const rOut = FLAT_DISK_ZODIAC_OUTER_R;

  if (showDial || showAxes) {
    const pSunDial = ccwVecXZ(rIn, getCCWAngle(astro.sun.lonDeg), 0.016);
    const pMoonDial = ccwVecXZ(rIn, getCCWAngle(astro.moon.lonDeg), 0.016);
    setLineEndpoints(dialRig.sunDropLine, sunWorldPos, pSunDial);
    setLineEndpoints(dialRig.moonDropLine, moonWorldPos, pMoonDial);
    dialRig.sunDropLine.visible = true;
    dialRig.moonDropLine.visible = true;
  } else {
    dialRig.sunDropLine.visible = false;
    dialRig.moonDropLine.visible = false;
  }

  const sig = [
    showDial ? 1 : 0,
    showAxes ? 1 : 0,
    showBadges ? 1 : 0,
    astro.asc.degStr,
    astro.mc.degStr,
    astro.vx.degStr,
    astro.sun.degStr,
    astro.moon.degStr,
    Math.round(astro.asc.lonDeg * 20),
    Math.round(astro.mc.lonDeg * 20),
    Math.round(astro.vx.lonDeg * 20),
    Math.round(astro.sun.lonDeg * 20),
    Math.round(astro.moon.lonDeg * 20),
  ].join('|');

  if (dialRig.lastBadgesSig === sig) return;
  dialRig.lastBadgesSig = sig;
  clearGroup(dialRig.axesAndBadgesGroup);

  if (!showDial && !showAxes) return;

  if (showAxes) {
    const addFlatDiameterAxis = (
      ptMain: AstroAnglePointSummary,
      ptOpp: AstroAnglePointSummary,
      yLevel: number
    ) => {
      const angMain = getCCWAngle(ptMain.lonDeg);
      const angOpp = getCCWAngle(ptOpp.lonDeg);
      const pMainTip = ccwVecXZ(rOut + 0.16, angMain, yLevel);
      const pOppTip = ccwVecXZ(rOut + 0.12, angOpp, yLevel);
      const dirMain = ccwVecXZ(1, angMain, 0).normalize();
      const dirOpp = ccwVecXZ(1, angOpp, 0).normalize();

      dialRig.axesAndBadgesGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            pOppTip,
            new THREE.Vector3(0, yLevel, 0),
            pMainTip,
          ]),
          new THREE.LineBasicMaterial({
            color: ptMain.lineHex,
            transparent: true,
            opacity: 0.9,
            depthWrite: false,
          })
        ),
        createArrowHead(pMainTip, dirMain, 0.056, 0.24, ptMain.lineHex, 0.96),
        createArrowHead(pOppTip, dirOpp, 0.044, 0.18, ptOpp.lineHex, 0.88)
      );
    };

    addFlatDiameterAxis(astro.asc, astro.dsc, 0.014);
    addFlatDiameterAxis(astro.mc, astro.ic, 0.018);
    addFlatDiameterAxis(astro.vx, astro.avx, 0.016);
  }

  const items: AstroAnglePointSummary[] = [
    astro.sun,
    astro.moon,
    astro.asc,
    astro.dsc,
    astro.mc,
    astro.ic,
    astro.vx,
    astro.avx,
  ];
  const ordered = items
    .map((m) => ({ m, a: norm360(m.lonDeg) }))
    .sort((x, y) => x.a - y.a);
  const disp = ordered.map((o) => o.a);
  if (showBadges && disp.length > 1) {
    repelCircularDegrees(disp, 7.5);
  }

  const rTickIn = rOut + 0.02;
  const rTickOut = rOut + 0.16;
  const rBadge = rOut + 0.44;
  const yBadge = 0.022;

  ordered.forEach(({ m, a }, k) => {
    const col = new THREE.Color(m.colorHex);
    const trueAng = getCCWAngle(a);
    const tickStart = ccwVecXZ(rIn - 0.04, trueAng, yBadge);
    const tickEnd = ccwVecXZ(rTickOut, trueAng, yBadge);

    dialRig.axesAndBadgesGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          showDial ? ccwVecXZ(rTickIn, trueAng, yBadge) : tickStart,
          tickEnd,
        ]),
        new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.92 })
      )
    );

    if (!showBadges) return;

    const dispAng = getCCWAngle(disp[k]);
    dialRig.axesAndBadgesGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          tickEnd,
          ccwVecXZ(rBadge - 0.05, dispAng, yBadge + 0.006),
        ]),
        new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.62 })
      )
    );

    const badge = createRadialHouseDegreeBadge(
      m.badgeId,
      m.symbol,
      m.degStr,
      m.colorHex,
      false,
      false,
      0.88,
      ccwVecXZ(rBadge, dispAng, yBadge + 0.015),
      dispAng,
      dialRig.maxAnisotropy
    );
    dialRig.axesAndBadgesGroup.add(badge);
  });
}
