import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CelestialPosition } from '../../typy/astrologia';
import {
  createGleasonEarthTexture,
  createGoldenEarthTexture,
  projectGleasonDiskPolar,
  GLEASON_HOLE_FRAC,
  GLEASON_MAX_RADIUS_KM,
  GLEASON_EQ_RIM_WATER_KM,
} from '../../narzedzia/teksturaDyskuZiemi';
import { wzniesienieMisyApoloniuszaOdRantu } from '../../narzedzia/geometriaApoloniusza';
import {
  createIntegratedAtmosphereGlowRig,
  IntegratedAtmosphereGlowRig,
} from '../../narzedzia/profilAtmosfery';
import {
  drawVertexCross2D,
  drawAntiVertexCross2D,
  drawFortunaGlyph2D,
  drawSpiritGlyph2D,
} from '../../komponenty/ZnakAstrologiczny';
import {
  OBLIQUITY_RAD,
  R_SPINDLE_EQUATOR,
  R_SPINDLE_THROAT,
  HOURGLASS_NECK_Y,
  HOURGLASS_APEX_Y,
  HOURGLASS_HORN_FLARE_EXP,
  STORAGE_KEY_HEIGHTS,
  DEFAULT_PLANET_HEIGHTS,
  getSpindleSliceCenterXZ,
  getSpindleTorusProfile,
} from '../../narzedzia/wysokosciLeja';
import {
  ERGO3_RIM_Y_AT_DISK_R,
  M3_CONFIG,
  computeObserverSpindleTiltQuat,
  evalDeformedInnerSpindlePointLocal,
  getActiveM3Config,
} from '../../narzedzia/odwzorowanieTrojdzielneKerra';
import {
  ccwVecXZ,
  clearGroup,
  createCompactLabelSprite,
  createCompactNameSprite,
  createFlatDialDegreeMesh,
  createFlatDialSymbolMesh,
  createFlatZodiacMiniArtMesh,
  disposeObjectTree,
  evalTrilobeSupportPointXZ,
  getLunarPhaseDiscTexture,
} from './pomocnikiTrzyD';

export {
  ccwVecXZ,
  clearGroup,
  createCompactLabelSprite,
  createCompactNameSprite,
  createFlatDialDegreeMesh,
  createFlatDialSymbolMesh,
  createFlatZodiacMiniArtMesh,
  disposeObjectTree,
  evalTrilobeSupportPointXZ,
  getLunarPhaseDiscTexture,
};

export const R_DISK = 8.5; // odpowiada promieniowi R = 20 015 km (średnica równoodległościowa Gleasona D = 40 030 km)
export const DISK_HOLE_RADIUS = GLEASON_HOLE_FRAC * R_DISK; // otwarty otwór przelotowy w środku dysku
export const BASE_CONCAVITY = (GLEASON_EQ_RIM_WATER_KM / GLEASON_MAX_RADIUS_KM) * R_DISK; // skala 1:1 równowagi wody (+108 km na rancie 20 015 km)
export const MC_PIN_TOP = ERGO3_RIM_Y_AT_DISK_R; // ≈ 20,9085 — górowanie MC na kołnierzu hiperboloidy, leżącym na ergosferze φ³
export const UNIFORM_PLANET_RADIUS = 0.24;

// Parametry nowej trójpłatowej bańki Toroidu Układu Kerra (m = 3, kappaIn = 0,08, kappaOut = 0,06, r_eq_max = 2,8482 * R_DISK)
export const KERR_TOROID_EQUATOR_R = M3_CONFIG.RT + M3_CONFIG.rT; // ~22,839 — promień bazowy zewnętrznej bańki Kerra
export const KERR_TOROID_KAPPA_IN = M3_CONFIG.kappaIn; // 0,08 (r_min = R_DISK styczne do dysku Ziemi)
export const KERR_TOROID_KAPPA_OUT = M3_CONFIG.kappaOut; // 0,06
export const KERR_TOROID_MAX_R = KERR_TOROID_EQUATOR_R * (1 + KERR_TOROID_KAPPA_OUT); // ~24,2095 — szczyt 3 płatów m = 3

// Zewnętrzna kołowa Obręcz Horoskopu opisana stycznie na 3 płatach bańki (2,85 * R_DISK) i nachylona o 23,4393°
export const SCALE_BAND_WIDTH = 0.88;
export const Z_INNER_RADIUS = M3_CONFIG.RZodiak; // 24,225 — styczna obręcz bezpośrednio na zewnątrz 3 płatów bańki Kerra (24,21)
export const Z_SCALE_OUTER_RADIUS = Z_INNER_RADIUS + SCALE_BAND_WIDTH; // 25,105 — wewnętrzna miarka kątowa 360°
export const Z_OUTER_RADIUS = Z_SCALE_OUTER_RADIUS + 1.65; // 26,755 — zewnętrzny pas 12 znaków Zodiaku
export const HOROSCOPE_PLANE_Y = 0;
export const AST_PLANE_Y = 0.022;

export const SIMULATION_PRESETS = [
  { id: 'warsaw', name: 'Warszawa', short: 'W-wa', lat: 52.23, lon: 21.01, city: 'Warszawa', desc: 'Warszawa (52,23° Pn., 21,01° Wsch.)' },
  { id: 'p1', name: '1: Biegun Północny (90° Pn., 0°)', short: '1', lat: 90.0, lon: 0.0, city: '1 • Biegun Płn.', desc: 'Biegun Północny' },
  { id: 'p2', name: '2: Koło Podbiegunowe Płn. (66,56° Pn., 0°)', short: '2', lat: 66.56, lon: 0.0, city: '2 • Koło Podb. Płn.', desc: 'Koło Podbiegunowe Północne' },
  { id: 'p3', name: '3: Zwrotnik Raka (23,44° Pn., 0°)', short: '3', lat: 23.44, lon: 0.0, city: '3 • Zwrotnik Raka', desc: 'Zwrotnik Raka' },
  { id: 'p4', name: '4: Równik (0°, 0°)', short: '4', lat: 0.0, lon: 0.0, city: '4 • Równik', desc: 'Równik' },
  { id: 'p5', name: '5: Zwrotnik Koziorożca (23,44° Pd., 0°)', short: '5', lat: -23.44, lon: 0.0, city: '5 • Zwrotnik Koz.', desc: 'Zwrotnik Koziorożca' },
  { id: 'p6', name: '6: Koło Podbiegunowe Płd. (66,56° Pd., 0°)', short: '6', lat: -66.56, lon: 0.0, city: '6 • Koło Podb. Płd.', desc: 'Koło Podbiegunowe Południowe' },
  { id: 'p7', name: '7: Biegun Południowy (90° Pd., 0°)', short: '7', lat: -90.0, lon: 0.0, city: '7 • Biegun Płd.', desc: 'Biegun Południowy' },
];

export interface ClickablePlanetEntry {
  id: string;
  mesh: THREE.Object3D;
}

export interface SpherePlaneCircle {
  theta0: number;
  thetaOpposite: number;
  thetaFullEnd: number;
  thetaTop: number;
  thetaBot: number;
  evalAtTheta: (theta: number) => THREE.Vector3;
}

let aktywnyProfilMisyApoloniusza = true;

export function ustawAktywnyProfilMisyDysku(czyMisaApoloniusza: boolean): void {
  aktywnyProfilMisyApoloniusza = czyMisaApoloniusza;
}

export function czyAktywnaMisaApoloniusza(): boolean {
  return aktywnyProfilMisyApoloniusza;
}

export function getSurfaceY(
  r: number,
  multiplier: number,
  czyMisaApoloniusza = aktywnyProfilMisyApoloniusza
): number {
  if (czyMisaApoloniusza) {
    return wzniesienieMisyApoloniuszaOdRantu(r, R_DISK) * multiplier;
  }
  const curConcavity = BASE_CONCAVITY * multiplier;
  return -curConcavity * (1 - Math.pow(r / R_DISK, 2));
}

// Kąt przestrzenny przeciwnie do wskazówek zegara (CCW patrząc z góry: 0° Baran -> +X, 90° Rak -> -Z, 180° Waga -> -X, 270° Koziorożec -> +Z)
export function getCCWAngle(lonDeg: number): number {
  return ((lonDeg % 360) * Math.PI) / 180;
}

export interface CurvedObserverDiskAxisArc {
  /** Parametr u ∈ (-1, +1), dla którego łuk przechodzi dokładnie przez punkt GPS obserwatora (u = -1 -> lonA+180°, u = +1 -> lonA). */
  uObs: number;
  /** Zwraca punkt 3D łuku na wklęsłej powierzchni Dysku Ziemi (u ∈ [-1, +1]). */
  evalPointOnDisk: (
    u: number,
    getLocalSurfaceY: (r: number) => number,
    yLift?: number
  ) => THREE.Vector3;
  /** Zwraca jednostkowy poziomy wektor styczny łuku w XZ skierowany od bieguna przeciwnego (lonA+180°) przez obserwatora ku lonA. */
  evalTangentXZ: (u: number) => THREE.Vector3;
}

/**
 * Wyznacza dokładny, bezosobliwościowy łuk okręgu na współosiowym Dysku Ziemi (0, 0, 0),
 * który łączy dwa przeciwległe stopnie tarczy wokół dysku (lonA + 180° <-> lonA na promieniu rDisk)
 * i przechodzi dokładnie przez punkt GPS obserwatora (obsWorldXZ).
 * Dla obserwatora na Biegunie Północnym (90°N, obsWorldXZ = 0) redukuje się gładko do prostej średnicy.
 */
export function evalCurvedObserverDiskAxisArc(
  lonADeg: number,
  obsWorldXZ: { x: number; z: number },
  rDisk = R_DISK
): CurvedObserverDiskAxisArc {
  const thetaA = getCCWAngle(lonADeg);
  const uAx = Math.cos(thetaA);
  const uAz = -Math.sin(thetaA);
  const nAx = Math.sin(thetaA);
  const nAz = Math.cos(thetaA);

  const rObs = Math.hypot(obsWorldXZ.x, obsWorldXZ.z);
  const maxR = Math.max(0.1, rDisk - 0.03);
  const scale = rObs > maxR && rObs > 1e-8 ? maxR / rObs : 1;
  const ox = obsWorldXZ.x * scale;
  const oz = obsWorldXZ.z * scale;

  const oPar = ox * uAx + oz * uAz;
  const oPerp = ox * nAx + oz * nAz;
  const ro2 = oPar * oPar + oPerp * oPerp;

  const diff = Math.max(1e-6, rDisk * rDisk - ro2);
  const h =
    (2 * oPerp * rDisk * rDisk) /
    (diff + Math.sqrt(diff * diff + 4 * oPerp * oPerp * rDisk * rDisk));
  const k = h / rDisk;
  const k2 = k * k;

  const denomU =
    rDisk * (1 + k2) +
    Math.sqrt(Math.max(0, rDisk * rDisk * (1 + k2) * (1 + k2) - 4 * k2 * oPar * oPar));
  const uObs = THREE.MathUtils.clamp((2 * oPar) / Math.max(1e-6, denomU), -0.999, 0.999);

  const evalPointOnDisk = (
    u: number,
    getLocalSurfaceY: (r: number) => number,
    yLift = AST_PLANE_Y
  ): THREE.Vector3 => {
    const uc = THREE.MathUtils.clamp(u, -1, 1);
    const den = 1 + k2 * uc * uc;
    const xLoc = (rDisk * (1 + k2) * uc) / den;
    const yLoc = (h * (1 - uc * uc)) / den;
    const wx = xLoc * uAx + yLoc * nAx;
    const wz = xLoc * uAz + yLoc * nAz;
    const rHoriz = Math.min(rDisk, Math.hypot(wx, wz));
    return new THREE.Vector3(wx, getLocalSurfaceY(rHoriz) + yLift, wz);
  };

  const evalTangentXZ = (u: number): THREE.Vector3 => {
    const uc = THREE.MathUtils.clamp(u, -1, 1);
    const tx = rDisk * (1 - k2 * uc * uc);
    const ty = -2 * h * uc;
    const tLen = Math.max(1e-8, Math.hypot(tx, ty));
    return new THREE.Vector3((tx * uAx + ty * nAx) / tLen, 0, (tx * uAz + ty * nAz) / tLen);
  };

  return { uObs, evalPointOnDisk, evalTangentXZ };
}

export function createArrowHead(
  tipPos: THREE.Vector3,
  dirUnit: THREE.Vector3,
  radius: number,
  height: number,
  color: THREE.ColorRepresentation,
  opacity = 0.96
): THREE.Mesh {
  const geo = new THREE.ConeGeometry(radius, height, 18);
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.3,
    transparent: opacity < 1,
    opacity,
  });
  const cone = new THREE.Mesh(geo, mat);
  const normDir = dirUnit.clone().normalize();
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normDir);
  cone.position.copy(tipPos).addScaledVector(normDir, -height * 0.5);
  return cone;
}

export function createVolumetricChord(
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radius: number,
  color: THREE.ColorRepresentation,
  opacity = 0.95,
  isConjunction = false
): THREE.Mesh {
  const direction = new THREE.Vector3().subVectors(p2, p1);
  const length = Math.max(0.001, direction.length());
  const orientation = new THREE.Matrix4();
  const geometry = new THREE.CylinderGeometry(radius, radius, length, 14, 1, false);
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: isConjunction ? 0.75 : 0.45,
    roughness: 0.25,
    metalness: 0.3,
    transparent: true,
    opacity,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.addVectors(p1, p2).multiplyScalar(0.5);
  const up = new THREE.Vector3(0, 1, 0);
  if (Math.abs(direction.clone().normalize().dot(up)) > 0.999) up.set(1, 0, 0);
  orientation.lookAt(p1, p2, up);
  mesh.quaternion.setFromRotationMatrix(orientation);
  mesh.rotateX(Math.PI / 2);
  return mesh;
}

export function seededRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function createConcaveRingGeometry(
  innerRadius: number,
  outerRadius: number,
  angularSegments: number,
  radialRings: number
): THREE.BufferGeometry {
  const vertexCount = (radialRings + 1) * angularSegments;
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);

  let vIdx = 0;
  for (let ring = 0; ring <= radialRings; ring++) {
    const t = ring / radialRings;
    const r = innerRadius + t * (outerRadius - innerRadius);
    for (let seg = 0; seg < angularSegments; seg++) {
      const theta = (seg / angularSegments) * Math.PI * 2;
      const x = r * Math.cos(theta);
      const z = r * Math.sin(theta);
      positions[vIdx * 3] = x;
      positions[vIdx * 3 + 1] = 0;
      positions[vIdx * 3 + 2] = z;
      uvs[vIdx * 2] = (x + outerRadius) / (outerRadius * 2);
      uvs[vIdx * 2 + 1] = 1 - (z + outerRadius) / (outerRadius * 2);
      vIdx++;
    }
  }

  const indices: number[] = [];
  for (let ring = 0; ring < radialRings; ring++) {
    const innerBase = ring * angularSegments;
    const outerBase = (ring + 1) * angularSegments;
    for (let seg = 0; seg < angularSegments; seg++) {
      const nextSeg = (seg + 1) % angularSegments;
      const i0 = innerBase + seg;
      const i1 = innerBase + nextSeg;
      const o0 = outerBase + seg;
      const o1 = outerBase + nextSeg;
      indices.push(i0, i1, o1);
      indices.push(i0, o1, o0);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Pamięć podręczna tekstur symboli, stopni domów oraz obu siatek mapy Ziemi (Złotej Padégo i liniowej Gleasona)
const innerSymbolTextureCache = new Map<string, THREE.CanvasTexture>();
const houseDegreeMarkerCache = new Map<string, { texture: THREE.CanvasTexture; aspect: number }>();
let buforTeksturyZlotejMapy: THREE.CanvasTexture | null = null;
let buforTeksturyLiniowejMapy: THREE.CanvasTexture | null = null;

function pobierzTekstureMapyDysku(
  czyZlotaSiatkaPhi: boolean,
  maksAnizotropia: number
): THREE.CanvasTexture {
  if (czyZlotaSiatkaPhi) {
    if (!buforTeksturyZlotejMapy) {
      buforTeksturyZlotejMapy = createGoldenEarthTexture();
      buforTeksturyZlotejMapy.colorSpace = THREE.SRGBColorSpace;
      buforTeksturyZlotejMapy.userData.sharedCache = true;
    }
    buforTeksturyZlotejMapy.anisotropy = maksAnizotropia;
    return buforTeksturyZlotejMapy;
  }
  if (!buforTeksturyLiniowejMapy) {
    buforTeksturyLiniowejMapy = createGleasonEarthTexture();
    buforTeksturyLiniowejMapy.colorSpace = THREE.SRGBColorSpace;
    buforTeksturyLiniowejMapy.userData.sharedCache = true;
  }
  buforTeksturyLiniowejMapy.anisotropy = maksAnizotropia;
  return buforTeksturyLiniowejMapy;
}

// Raz wylosowane współczynniki dla obu pasów asteroid (zamiast losowania 4800 razy w każdej klatce)
export const BELT1_COUNT = 900;
export const BELT1_RANDOM_OFFSETS = (() => {
  const arr = new Float32Array(BELT1_COUNT * 2);
  for (let i = 0; i < BELT1_COUNT; i++) {
    arr[i * 2] = seededRandom(i * 3 + 1) - 0.5;
    arr[i * 2 + 1] = (seededRandom(i * 3 + 2) - 0.5) * 0.22;
  }
  return arr;
})();

export const BELT2_COUNT = 1500;
export const BELT2_RANDOM_OFFSETS = (() => {
  const arr = new Float32Array(BELT2_COUNT * 2);
  for (let i = 0; i < BELT2_COUNT; i++) {
    arr[i * 2] = seededRandom(i * 5 + 1) - 0.5;
    arr[i * 2 + 1] = (seededRandom(i * 5 + 2) - 0.5) * 0.28;
  }
  return arr;
})();

export function createInnerSphereSymbolSprite(
  planetId: string,
  symbol: string,
  color: string,
  isRetro = false
): THREE.Sprite {
  const cacheKey = `${planetId}|${symbol}|${color}|${isRetro ? '1' : '0'}`;
  let texture = innerSymbolTextureCache.get(cacheKey);
  if (!texture) {
    const canvas = document.createElement('canvas');
    canvas.width = 96;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(4, 7, 15, 0.68)';
      ctx.beginPath();
      ctx.arc(48, 48, 34, 0, Math.PI * 2);
      ctx.fill();
      const glyphCol = isRetro ? '#fca5a5' : color;
      ctx.fillStyle = glyphCol;
      ctx.font = 'bold 40px "Inter", "Segoe UI Symbol", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (planetId === 'Vertex') {
        drawVertexCross2D(ctx, 48, 48, 20, glyphCol, 3.4);
      } else if (planetId === 'AntiVertex') {
        drawAntiVertexCross2D(ctx, 48, 48, 20, glyphCol, 3.4);
      } else if (planetId === 'Fortuna') {
        drawFortunaGlyph2D(ctx, 48, 48, 19, glyphCol, 3.2);
      } else if (planetId === 'Spirit') {
        drawSpiritGlyph2D(ctx, 48, 48, 19, glyphCol, 3.2);
      } else if (planetId === 'Selena') {
        ctx.save();
        ctx.translate(48, 50);
        ctx.scale(-1, 1);
        ctx.fillText('⚸', 0, 0);
        ctx.restore();
      } else {
        ctx.fillText(symbol, 48, 50);
      }
    }
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.userData.sharedCache = true;
    innerSymbolTextureCache.set(cacheKey, texture);
  }
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false })
  );
  sprite.scale.set(0.42, 0.42, 1);
  return sprite;
}

export function createRadialHouseDegreeBadge(
  id: string,
  symbol: string,
  degStr: string,
  color: string,
  isRetro = false,
  isSelected = false,
  scaleMult = 1,
  anchorPos = new THREE.Vector3(),
  outwardAngleCCW = 0,
  maxAnisotropy = 8
): THREE.Mesh {
  const cacheKey = `${id}|${symbol}|${degStr}|${color}|${isRetro ? '1' : '0'}|${isSelected ? '1' : '0'}`;
  let cached = houseDegreeMarkerCache.get(cacheKey);
  if (!cached) {
    if (houseDegreeMarkerCache.size > 420) {
      const oldestKey = houseDegreeMarkerCache.keys().next().value;
      if (oldestKey !== undefined) {
        houseDegreeMarkerCache.get(oldestKey)?.texture.dispose();
        houseDegreeMarkerCache.delete(oldestKey);
      }
    }
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const retroSuffix = isRetro ? ' ℞' : '';
    const fullDeg = `${degStr}${retroSuffix}`;
    let degW = 128;
    let symW = 38;
    const isCustomCross =
      id === 'Vertex' || id === 'AntiVertex' || id === 'Fortuna' || id === 'Spirit';
    if (ctx) {
      ctx.font = '700 31px "JetBrains Mono", monospace';
      degW = ctx.measureText(fullDeg).width;
      if (!isCustomCross) {
        ctx.font =
          symbol.length > 1
            ? '700 28px "JetBrains Mono", monospace'
            : '700 34px "Inter", "Segoe UI Symbol", serif';
        symW = Math.max(30, ctx.measureText(id === 'Selena' ? '⚸' : symbol).width + 6);
      } else {
        symW = 36;
      }
    }
    const padX = 14;
    const gap = 10;
    canvas.width = Math.ceil(padX * 2 + symW + gap + degW);
    canvas.height = 54;

    if (ctx) {
      ctx.fillStyle = isSelected ? 'rgba(14, 30, 56, 0.86)' : 'rgba(4, 7, 15, 0.72)';
      ctx.beginPath();
      ctx.roundRect(2, 2, canvas.width - 4, canvas.height - 4, 10);
      ctx.fill();

      const symCenterX = padX + symW * 0.5;
      const midY = canvas.height * 0.5;

      if (id === 'Vertex') {
        drawVertexCross2D(ctx, symCenterX, midY, 14.5, color, 3.1);
      } else if (id === 'AntiVertex') {
        drawAntiVertexCross2D(ctx, symCenterX, midY, 14.5, color, 3.1);
      } else if (id === 'Fortuna') {
        drawFortunaGlyph2D(ctx, symCenterX, midY, 12.2, color, 2.9);
      } else if (id === 'Spirit') {
        drawSpiritGlyph2D(ctx, symCenterX, midY, 12.2, color, 2.9);
      } else if (id === 'Selena') {
        ctx.save();
        ctx.translate(symCenterX, midY + 1.5);
        ctx.scale(-1, 1);
        ctx.font = '700 34px "Inter", "Segoe UI Symbol", serif';
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚸', 0, 0);
        ctx.restore();
      } else {
        ctx.font =
          symbol.length > 1
            ? '700 28px "JetBrains Mono", monospace'
            : '700 34px "Inter", "Segoe UI Symbol", serif';
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(symbol, symCenterX, midY + 1.5);
      }

      ctx.font = '700 30px "JetBrains Mono", monospace';
      ctx.fillStyle = isSelected ? '#ffffff' : '#e2e8f0';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(degStr, padX + symW + gap, midY + 1.5);

      if (isRetro) {
        const baseW = ctx.measureText(degStr).width;
        ctx.fillStyle = '#f87171';
        ctx.font = '700 25px "JetBrains Mono", monospace';
        ctx.fillText(' ℞', padX + symW + gap + baseW, midY + 1.5);
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = maxAnisotropy;
    texture.userData.sharedCache = true;
    cached = { texture, aspect: canvas.width / canvas.height };
    houseDegreeMarkerCache.set(cacheKey, cached);
  }

  const hScale = (isSelected ? 0.44 : 0.36) * scaleMult;
  const wScale = hScale * cached.aspect;
  const geo = new THREE.PlaneGeometry(wScale, hScale);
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
  const dirX = Math.cos(outwardAngleCCW);
  const dirZ = -Math.sin(outwardAngleCCW);
  mesh.position.set(
    anchorPos.x + dirX * (wScale * 0.5),
    anchorPos.y,
    anchorPos.z + dirZ * (wScale * 0.5)
  );
  // Ustawienie zawsze prostopadle do krawędzi okręgu; po lewej stronie obrót o 180°, aby napis nie był do góry nogami
  mesh.rotation.y = outwardAngleCCW + (dirX < -0.001 ? Math.PI : 0);
  mesh.renderOrder = 12;
  return mesh;
}

export interface Disk3DSceneRig {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  controls: OrbitControls;
  sunLight: THREE.PointLight;
  worldRoot: THREE.Group;
  earthDiskGroup: THREE.Group;
  zodiacRingGroup: THREE.Group;
  astrolabeGroup: THREE.Group;
  funnelOrbitsGroup: THREE.Group;
  planetsGroup: THREE.Group;
  threeTorusesGroup: THREE.Group;
  diskTerminatorGroup: THREE.Group;
  lightBendingGroup: THREE.Group;
  atmosphereGlowRig: IntegratedAtmosphereGlowRig;
  sideMesh: THREE.Mesh;
  topMesh: THREE.Mesh;
  topMaterial: THREE.MeshStandardMaterial;
  dayNightOverlayMesh: THREE.Mesh;
  dayNightCanvas: HTMLCanvasElement;
  dayNightTexture: THREE.CanvasTexture;
  innerRimMesh: THREE.Mesh;
  locationMarker: THREE.Group;
}

export function createDisk3DSceneRig(
  container: HTMLDivElement,
  initialConcavityMultiplier: number
): Disk3DSceneRig {
  const width = container.clientWidth || 600;
  const height = container.clientHeight || 600;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070a);

  const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
  camera.position.set(0, 23.5, 47.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 0.6;
  controls.maxDistance = 185;
  controls.target.set(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const sunLight = new THREE.PointLight(0xfffbeb, 5.0, 90);
  scene.add(sunLight);

  const worldRoot = new THREE.Group();
  scene.add(worldRoot);

  // 1. Poziomy Dysk Ziemi (obraca się wokół 0,0,0 przeciwnie do wskazówek zegara)
  const earthDiskGroup = new THREE.Group();
  worldRoot.add(earthDiskGroup);

  const sideMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
  const sideMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(R_DISK, R_DISK, 0.36, 128, 1, true),
    sideMat
  );
  sideMesh.position.y = -0.18;
  earthDiskGroup.add(sideMesh);

  const topGeo = createConcaveRingGeometry(DISK_HOLE_RADIUS, R_DISK, 192, 64);
  const maksAnizotropia = renderer.capabilities.getMaxAnisotropy();
  const topMaterial = new THREE.MeshStandardMaterial({
    map: pobierzTekstureMapyDysku(true, maksAnizotropia),
    roughness: 0.85,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const topMesh = new THREE.Mesh(topGeo, topMaterial);
  earthDiskGroup.add(topMesh);

  // Powłoka Strefy Dnia, Nocy, Zaćmień i Widoczności Księżyca na wklęsłym dysku Ziemi
  const dayNightCanvas = document.createElement('canvas');
  dayNightCanvas.width = 768;
  dayNightCanvas.height = 768;
  const dayNightTexture = new THREE.CanvasTexture(dayNightCanvas);
  dayNightTexture.colorSpace = THREE.SRGBColorSpace;
  dayNightTexture.minFilter = THREE.LinearFilter;
  dayNightTexture.magFilter = THREE.LinearFilter;
  dayNightTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const dnGeo = createConcaveRingGeometry(DISK_HOLE_RADIUS, R_DISK, 192, 64);
  const dnMat = new THREE.MeshBasicMaterial({
    map: dayNightTexture,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const dayNightOverlayMesh = new THREE.Mesh(dnGeo, dnMat);
  dayNightOverlayMesh.renderOrder = 2;
  earthDiskGroup.add(dayNightOverlayMesh);

  // Zintegrowana niebieska poświata Troposfery i Ozonosfery w skali 1:1
  const atmosphereGlowRig = createIntegratedAtmosphereGlowRig(
    R_DISK,
    DISK_HOLE_RADIUS,
    (r) => getSurfaceY(r, initialConcavityMultiplier),
    initialConcavityMultiplier,
    192,
    96
  );
  earthDiskGroup.add(atmosphereGlowRig.group);

  // Grupa linii terminatorów Wschodu/Zachodu oraz progów podbiegunowych obracająca się razem z dyskiem
  const diskTerminatorGroup = new THREE.Group();
  diskTerminatorGroup.renderOrder = 4;
  earthDiskGroup.add(diskTerminatorGroup);

  // Cienka, otwarta na wylot ścianka krawędzi otworu środkowego
  const innerRimHeight = 0.1;
  const innerRimMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(DISK_HOLE_RADIUS, DISK_HOLE_RADIUS, innerRimHeight, 64, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.85,
      side: THREE.DoubleSide,
    })
  );
  innerRimMesh.position.y =
    getSurfaceY(DISK_HOLE_RADIUS, initialConcavityMultiplier) - innerRimHeight * 0.5;
  earthDiskGroup.add(innerRimMesh);

  updateDisk3DConcavity(
    topMesh,
    dayNightOverlayMesh,
    innerRimMesh,
    atmosphereGlowRig,
    initialConcavityMultiplier,
    aktywnyProfilMisyApoloniusza,
    sideMesh
  );

  const rimMesh = new THREE.Mesh(
    new THREE.TorusGeometry(R_DISK, 0.006, 12, 160).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    })
  );
  earthDiskGroup.add(rimMesh);

  // Ostry czerwony znacznik położenia obserwatora na dysku (smukły stożek wbity szpicem w mapę)
  const locationMarker = new THREE.Group();
  const markerMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const sharpPin = new THREE.Mesh(
    new THREE.ConeGeometry(0.045, 0.24, 18).rotateX(Math.PI).translate(0, 0.12, 0),
    markerMat
  );
  sharpPin.renderOrder = 6;
  locationMarker.add(sharpPin);
  earthDiskGroup.add(locationMarker);

  // 2. Poziomy i nieruchomy Pierścień Zodiaku
  const zodiacRingGroup = new THREE.Group();
  worldRoot.add(zodiacRingGroup);

  // 3. Astrolabium Obserwatora
  const astrolabeGroup = new THREE.Group();
  worldRoot.add(astrolabeGroup);

  // 4. Stożkowy Lej Orbit Planet
  const funnelOrbitsGroup = new THREE.Group();
  worldRoot.add(funnelOrbitsGroup);

  // 5. Kulki Planet oraz Pasy Asteroid
  const planetsGroup = new THREE.Group();
  worldRoot.add(planetsGroup);

  // 6. Opcjonalne Torusy
  const threeTorusesGroup = new THREE.Group();
  worldRoot.add(threeTorusesGroup);

  // 7. Wiązka Uginających się Promieni Światła w Ośrodku nad Dyskiem
  const lightBendingGroup = new THREE.Group();
  worldRoot.add(lightBendingGroup);

  // Tło gwiazd
  const starCount = 900;
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = seededRandom(i * 3 + 1) * Math.PI * 2;
    const phi = Math.acos(2 * seededRandom(i * 3 + 2) - 1);
    const r = 60 + seededRandom(i * 3 + 3) * 25;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.35, transparent: true, opacity: 0.65 })
    )
  );

  return {
    scene,
    camera,
    renderer,
    controls,
    sunLight,
    worldRoot,
    earthDiskGroup,
    zodiacRingGroup,
    astrolabeGroup,
    funnelOrbitsGroup,
    planetsGroup,
    threeTorusesGroup,
    diskTerminatorGroup,
    lightBendingGroup,
    atmosphereGlowRig,
    sideMesh,
    topMesh,
    topMaterial,
    dayNightOverlayMesh,
    dayNightCanvas,
    dayNightTexture,
    innerRimMesh,
    locationMarker,
  };
}

export function aktualizujTekstureMapyDysku3D(
  rig: Disk3DSceneRig,
  czyZlotaSiatkaPhi: boolean
): void {
  const docelowaTekstura = pobierzTekstureMapyDysku(
    czyZlotaSiatkaPhi,
    rig.renderer.capabilities.getMaxAnisotropy()
  );
  if (rig.topMaterial.map !== docelowaTekstura) {
    rig.topMaterial.map = docelowaTekstura;
    rig.topMaterial.needsUpdate = true;
  }
}

export function updateDisk3DConcavity(
  topMesh: THREE.Mesh | null,
  dayNightOverlayMesh: THREE.Mesh | null,
  innerRimMesh: THREE.Mesh | null,
  atmosphereGlowRig: IntegratedAtmosphereGlowRig | null,
  concavityMultiplier: number,
  czyMisaApoloniusza = aktywnyProfilMisyApoloniusza,
  sideMesh?: THREE.Mesh | null
): void {
  aktywnyProfilMisyApoloniusza = czyMisaApoloniusza;
  if (!topMesh) return;
  const pos = topMesh.geometry.attributes.position;
  const uv = topMesh.geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.sqrt(x * x + z * z);
    pos.setY(i, getSurfaceY(r, concavityMultiplier, czyMisaApoloniusza));
    uv.setX(i, (x + R_DISK) / (R_DISK * 2));
    uv.setY(i, 1 - (z + R_DISK) / (R_DISK * 2));
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  topMesh.geometry.computeVertexNormals();
  topMesh.geometry.computeBoundingSphere();

  if (dayNightOverlayMesh) {
    const dnPos = dayNightOverlayMesh.geometry.attributes.position;
    for (let i = 0; i < dnPos.count; i++) {
      const x = dnPos.getX(i);
      const z = dnPos.getZ(i);
      const r = Math.sqrt(x * x + z * z);
      dnPos.setY(i, getSurfaceY(r, concavityMultiplier, czyMisaApoloniusza) + 0.0015);
    }
    dnPos.needsUpdate = true;
    dayNightOverlayMesh.geometry.computeVertexNormals();
    dayNightOverlayMesh.geometry.computeBoundingSphere();
  }

  if (sideMesh) {
    sideMesh.scale.y = czyMisaApoloniusza ? 0.18 : 1;
    sideMesh.position.y = czyMisaApoloniusza ? -0.032 : -0.18;
  }

  if (innerRimMesh) {
    innerRimMesh.position.y =
      getSurfaceY(DISK_HOLE_RADIUS, concavityMultiplier, czyMisaApoloniusza) - 0.05;
  }

  atmosphereGlowRig?.updateGeometry(
    (r) => getSurfaceY(r, concavityMultiplier, czyMisaApoloniusza),
    concavityMultiplier
  );
}

export interface Disk3DFrame {
  ascLonVal: number;
  mcLonVal: number;
  ascAngle: number;
  mcAngle: number;
  ramcAngle: number;
  phiRad: number;
  kerrLobePhaseRad: number;
  kerrHelicalTwistRad: number;
  clampedLat: number;
  observerR: number;
  diskRotY: number;
  diskCenterWorld: THREE.Vector3;
  diskCenterXZ: THREE.Vector3;
  sphereCenterXZ: THREE.Vector3;
  obsWorldPos: THREE.Vector3;
  obsWorldXZ: THREE.Vector3;
  gpsAxisPivot: THREE.Vector3;
  hubWorldPos: THREE.Vector3;
  icPinBottom: number;
  mcFloorDirXZ: THREE.Vector3;
  poleToGpsDirXZ: THREE.Vector3;
  zInnerRadius: number;
  zScaleOuterRadius: number;
  zOuterRadius: number;
  R_AXIS_SPHERE: number;
  skyApexPt: THREE.Vector3;
  observerAxisUnit: THREE.Vector3;
  localObserverAxisUnit: THREE.Vector3;
  epsNodePt: THREE.Vector3;
  epsLowerPt: THREE.Vector3;
  tiltQuat: THREE.Quaternion;
  horoscopeTiltQuat: THREE.Quaternion;
  getDiskSurfaceY: (r: number) => number;
  evalTiltedHoroscopePoint: (
    lonDeg: number,
    targetRadius?: number,
    planeNormalOffset?: number
  ) => THREE.Vector3;
  evalSpindleTrilobePoint: (yParam: number, lonDeg: number) => THREE.Vector3;
  getShaftPoint: (yParam: number) => THREE.Vector3;
  getTiltedRingPoint: (yParam: number, radius: number, angleRad: number) => THREE.Vector3;
  getTiltedCollarAngle: (dirXZ: THREE.Vector3) => number;
  getWrzecionoSlice: (yParam: number) => {
    center: THREE.Vector3;
    shaftPt: THREE.Vector3;
    prof: number;
    radius: number;
  };
  getWrzecionoDirPoint: (
    dirXZ: THREE.Vector3,
    yParam: number
  ) => {
    slice: { center: THREE.Vector3; shaftPt: THREE.Vector3; prof: number; radius: number };
    worldPos: THREE.Vector3;
    obsProj: THREE.Vector3;
  };
  getHoroscopeCircleHitFromGps: (
    dirXZ: THREE.Vector3,
    targetRadius: number,
    yLevel: number
  ) => THREE.Vector3;
  getCenteredOuterSphereCircle: (dirXZ: THREE.Vector3) => SpherePlaneCircle;
  getDiskCircleHitFromGps: (
    dirXZ: THREE.Vector3,
    circleRadius: number,
    yLevel: number
  ) => THREE.Vector3;
  getObserverPlaneSphereCircle: (dirXZ: THREE.Vector3) => SpherePlaneCircle;
  getDiskPlaneSphereCircle: (dirXZ: THREE.Vector3) => SpherePlaneCircle;
  evalSpherePointInObserverPlane: (
    dirXZ: THREE.Vector3,
    targetY: number,
    domeRadius?: number
  ) => THREE.Vector3;
  gmstDeg: number;
  ramcDeg: number;
  obliquityRad: number;
  siderealEclipticQuat: THREE.Quaternion;
  uEast: THREE.Vector3;
  uNorth: THREE.Vector3;
  uZenith: THREE.Vector3;
  eclipticNormalUnit: THREE.Vector3;
  evalEclipticDirectionWorld: (lonDeg: number) => THREE.Vector3;
  evalObserverHorizonAxisUnit: (lonDeg: number) => THREE.Vector3;
}

import {
  CORIOLIS_MAX_TWIST_RAD,
  GYRO_RING1_INNER_R,
  GYRO_RING1_MID_R,
  GYRO_RING1_OUTER_R,
  GYRO_RING2_INNER_R,
  GYRO_RING2_MID_R,
  GYRO_RING2_OUTER_R,
  UPPER_HYPERBOLA_DIAL_INNER_R,
  UPPER_HYPERBOLA_DIAL_MID_R,
  UPPER_HYPERBOLA_DIAL_OUTER_R,
  WHEELER_OPTICAL_MAX_TILT_DEG,
  applyLockedCam2ViewToObserver,
  computeDisk3DFrame,
  type ExtendedDisk3DFrame,
} from './obliczKlatkeDysku3D';

export {
  CORIOLIS_MAX_TWIST_RAD,
  GYRO_RING1_INNER_R,
  GYRO_RING1_MID_R,
  GYRO_RING1_OUTER_R,
  GYRO_RING2_INNER_R,
  GYRO_RING2_MID_R,
  GYRO_RING2_OUTER_R,
  UPPER_HYPERBOLA_DIAL_INNER_R,
  UPPER_HYPERBOLA_DIAL_MID_R,
  UPPER_HYPERBOLA_DIAL_OUTER_R,
  WHEELER_OPTICAL_MAX_TILT_DEG,
  applyLockedCam2ViewToObserver,
  computeDisk3DFrame,
  type ExtendedDisk3DFrame,
};

export function computeCam2WheelOffset(
  _mcLonDeg: number,
  _ascLonDeg: number,
  _orient: 'ascendant' | 'natural'
): number {
  return 0;
}

export function computeCam2FitDistance(camera: THREE.PerspectiveCamera): number {
  const halfFovRad = THREE.MathUtils.degToRad(camera.fov * 0.5);
  const requiredSpan = 31.5;
  const baseDist = requiredSpan / Math.tan(halfFovRad);
  const aspectScale = camera.aspect > 0 && camera.aspect < 1 ? 1 / camera.aspect : 1;
  return THREE.MathUtils.clamp(baseDist * aspectScale, 58.0, 185.0);
}

/**
 * Kamera 2 ("Teleskopowy widok żyroskopowy trzech współosiowych kół ekliptyki"):
 * Patrzy centralnie w środek układu (0, 0, 0) wzdłuż osi normalnej żyroskopu n_ecl(t, φ),
 * składając Koło 1 (8,54), Koło 2 (13,78) i Koło 3 (24,225) teleskopowo jedno w drugim jak trzy
 * kręgi jednej tarczy zodiakalnej w pełnej zgodności kątowej i kierunkowej z KoloKosmogramu 2D.
 */
export function applyLockedCam2View(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  ascLonDeg: number,
  wheelOrientation: 'ascendant' | 'natural',
  wheelRotationOffset = 0,
  distOverride?: number,
  spindleAxisUnit?: THREE.Vector3,
  gpsTargetPos?: THREE.Vector3,
  horoscopeTiltQuat?: THREE.Quaternion
): void {
  applyLockedCam2ViewToObserver(
    camera,
    controls,
    ascLonDeg,
    wheelOrientation,
    wheelRotationOffset,
    distOverride,
    spindleAxisUnit,
    gpsTargetPos,
    horoscopeTiltQuat
  );
}

export function loadSavedPlanetHeights(): Record<string, number> {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_HEIGHTS);
    if (saved) return { ...DEFAULT_PLANET_HEIGHTS, ...JSON.parse(saved) };
  } catch {}
  return DEFAULT_PLANET_HEIGHTS;
}

export function persistPlanetHeights(heights: Record<string, number>): void {
  try {
    localStorage.setItem(STORAGE_KEY_HEIGHTS, JSON.stringify(heights));
  } catch {}
}

export function clearDisk3DLayers(rig: Disk3DSceneRig, keepThreeToruses = false): void {
  clearGroup(rig.zodiacRingGroup);
  clearGroup(rig.astrolabeGroup);
  clearGroup(rig.funnelOrbitsGroup);
  clearGroup(rig.planetsGroup);
  if (!keepThreeToruses) {
    clearGroup(rig.threeTorusesGroup);
  }
  clearGroup(rig.diskTerminatorGroup);
  clearGroup(rig.lightBendingGroup);
}

export function disposeDisk3DSceneRig(rig: Disk3DSceneRig, container: HTMLElement): void {
  clearDisk3DLayers(rig, false);
  rig.sideMesh.geometry.dispose();
  (rig.sideMesh.material as THREE.Material).dispose();
  rig.topMesh.geometry.dispose();
  rig.topMaterial.dispose();
  rig.dayNightOverlayMesh.geometry.dispose();
  (rig.dayNightOverlayMesh.material as THREE.Material).dispose();
  rig.innerRimMesh.geometry.dispose();
  (rig.innerRimMesh.material as THREE.Material).dispose();
  rig.dayNightTexture.dispose();
  rig.atmosphereGlowRig.dispose();
  rig.controls.dispose();
  try {
    rig.renderer.forceContextLoss();
  } catch {}
  rig.renderer.dispose();
  if (container.contains(rig.renderer.domElement)) {
    container.removeChild(rig.renderer.domElement);
  }
}

const _cam3DefaultOffset = new THREE.Vector3(0, -1.55, 8.6);
const _cam2GyroOrigin = new THREE.Vector3(0, 0, 0);

export function applyDisk3DCameraPreset(params: {
  view: '1' | '2' | '3';
  rig: Disk3DSceneRig;
  shaftAxisUnit?: THREE.Vector3;
  gpsWorldPos?: THREE.Vector3;
  horoscopeTiltQuat?: THREE.Quaternion;
  mcFloorDir?: THREE.Vector3;
  subCoreTarget: THREE.Vector3;
  mcLon?: number;
  ascLon: number;
  wheelOrientation: 'ascendant' | 'natural';
  wheelRotationOffset?: number;
  onCam2SyncChange?: (synced: boolean, initialOffset?: number) => void;
  onWheelRotationChange?: (offset: number) => void;
}): void {
  const {
    view,
    rig: { camera, controls },
    shaftAxisUnit,
    horoscopeTiltQuat,
    subCoreTarget,
    mcLon = 0,
    ascLon,
    wheelOrientation,
    onCam2SyncChange,
    onWheelRotationChange,
  } = params;

  if (view === '1') {
    onCam2SyncChange?.(false);
    delete (camera.userData as Record<string, unknown>).cam2ZoomDist;
    camera.updateProjectionMatrix(); // Przywrócenie symetrycznej macierzy rzutowania po Kamerze 2
    controls.enabled = true;
    controls.enableRotate = true;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.maxDistance = 185.0;
    camera.up.set(0, 1, 0);
    camera.position.set(0, 23.5, 47.5);
    controls.target.set(0, 0, 0);
    controls.update();
  } else if (view === '2') {
    const syncedOffset = computeCam2WheelOffset(mcLon, ascLon, wheelOrientation);
    controls.enabled = true;
    const dist = computeCam2FitDistance(camera);
    applyLockedCam2ViewToObserver(
      camera,
      controls,
      ascLon,
      wheelOrientation,
      syncedOffset,
      dist,
      shaftAxisUnit,
      _cam2GyroOrigin,
      horoscopeTiltQuat
    );
    if (onCam2SyncChange) {
      onCam2SyncChange(true, syncedOffset);
    } else {
      onWheelRotationChange?.(syncedOffset);
    }
  } else {
    onCam2SyncChange?.(false);
    delete (camera.userData as Record<string, unknown>).cam2ZoomDist;
    camera.updateProjectionMatrix(); // Przywrócenie symetrycznej macierzy rzutowania po Kamerze 2
    controls.enabled = true;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enablePan = false;
    controls.maxDistance = 185.0;
    camera.up.set(0, 1, 0);
    controls.target.copy(subCoreTarget);
    camera.position.copy(subCoreTarget).add(_cam3DefaultOffset);
    controls.update();
  }
}

let cachedSoftwareWebGLFlag: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareWebGLFlag !== null) return cachedSoftwareWebGLFlag;
  if (typeof document === 'undefined') return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) {
    cachedSoftwareWebGLFlag = true;
    return true;
  }
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  cachedSoftwareWebGLFlag = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  return cachedSoftwareWebGLFlag;
}

let cachedMilkyWayBandTexture: THREE.Texture | null = null;
let cachedMagellanicGlowTexture: THREE.Texture | null = null;

function getMilkyWayAccretionBandTexture(uGalacticCenterRad: number): THREE.Texture {
  if (cachedMilkyWayBandTexture) return cachedMilkyWayBandTexture;
  if (typeof document === 'undefined') {
    const fallback = new THREE.DataTexture(new Uint8Array([240, 210, 150, 180]), 1, 1);
    fallback.userData.sharedCache = true;
    fallback.needsUpdate = true;
    cachedMilkyWayBandTexture = fallback;
    return fallback;
  }
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const maxLatDeg = 11.5;

    for (let py = 0; py < h; py++) {
      const bDeg = maxLatDeg * (1 - (2 * py) / (h - 1));
      const absB = Math.abs(bDeg);

      for (let px = 0; px < w; px++) {
        const u = (px / w) * Math.PI * 2;
        let du = u - uGalacticCenterRad;
        while (du > Math.PI) du -= Math.PI * 2;
        while (du < -Math.PI) du += Math.PI * 2;

        const bulge = Math.exp(-(du * du) / (2 * 0.58 * 0.58));
        const spiralMod =
          0.84 + 0.16 * Math.cos(u * 3.0 - 0.7) + 0.08 * Math.sin(u * 7.0 + 1.2);

        // Podwójne jasne skrzydła pierścienia akrecyjnego po obu stronach płaszczyzny bezwładności
        const wingCenter = 3.8 + 1.35 * bulge;
        const wingWidth = 2.6 + 0.85 * bulge;
        const wingGlow =
          Math.exp(-Math.pow(absB - wingCenter, 2) / (2 * wingWidth * wingWidth)) *
          (0.58 + 0.42 * bulge) *
          spiralMod;
        const outerHalo =
          Math.exp(-(absB * absB) / (2 * 6.8 * 6.8)) * (0.24 + 0.28 * bulge) * spiralMod;

        // Ciemna szczelina pyłowa wzdłuż równika galaktycznego (b = 0°) przesłaniająca Centrum Galaktyki
        const riftHalfWidth = 1.95 + 0.75 * bulge;
        const riftDepth = Math.exp(-Math.pow(absB / riftHalfWidth, 2.4));

        const lum = Math.min(1, (wingGlow + outerHalo) * (1 - 0.92 * riftDepth));
        const rCol = Math.round(8 + lum * (248 + 7 * bulge) * 0.95);
        const gCol = Math.round(10 + lum * (212 + 12 * (1 - bulge)) * 0.92);
        const bCol = Math.round(18 + lum * (186 + 52 * (1 - bulge)));

        const alphaGlow = THREE.MathUtils.clamp((wingGlow + outerHalo) * 0.92, 0, 0.88);
        const alphaRift = riftDepth * (0.76 + 0.18 * bulge);
        const finalAlpha = Math.round(255 * Math.max(alphaGlow, alphaRift * 0.88));

        const idx = (py * w + px) * 4;
        data[idx] = Math.round(rCol * (1 - 0.88 * riftDepth) + 3 * riftDepth);
        data[idx + 1] = Math.round(gCol * (1 - 0.88 * riftDepth) + 5 * riftDepth);
        data[idx + 2] = Math.round(bCol * (1 - 0.86 * riftDepth) + 11 * riftDepth);
        data[idx + 3] = finalAlpha;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCache = true;
  tex.needsUpdate = true;
  cachedMilkyWayBandTexture = tex;
  return tex;
}

function getMagellanicCloudGlowTexture(): THREE.Texture {
  if (cachedMagellanicGlowTexture) return cachedMagellanicGlowTexture;
  if (typeof document === 'undefined') {
    const fallback = new THREE.DataTexture(new Uint8Array([200, 235, 255, 190]), 1, 1);
    fallback.userData.sharedCache = true;
    fallback.needsUpdate = true;
    cachedMagellanicGlowTexture = fallback;
    return fallback;
  }
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.04,
      size * 0.5,
      size * 0.5,
      size * 0.48
    );
    grad.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
    grad.addColorStop(0.38, 'rgba(125, 211, 252, 0.48)');
    grad.addColorStop(0.74, 'rgba(167, 139, 250, 0.16)');
    grad.addColorStop(1, 'rgba(5, 7, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCache = true;
  tex.needsUpdate = true;
  cachedMagellanicGlowTexture = tex;
  return tex;
}

export interface MilkyWayFunnelWindowOptions {
  centerXZ: THREE.Vector3;
  ringRadius?: number;
  showLabels?: boolean;
  isSoftwareWebGL?: boolean;
  zodiacTiltQuat?: THREE.Quaternion;
  ergosphereTorus?: { rc: number; rTube: number };
  ergosphereTiltQuat?: THREE.Quaternion;
}

/**
 * Buduje zawinięty pod kątem 60° do szlaku Zodiaku Pierścień Drogi Mlecznej oraz przejrzyste Okna Leja Kosmicznego:
 * - węzły na 60° (Bliźnięta i Byk) oraz 240° (Strzelec i Skorpion),
 * - ciemna Szczelina Równikowa Płaszczyzny Bezwładności przesłaniająca Centrum Galaktyki w Strzelcu (266,85°),
 * - Wielki i Mały Obłok Magellana w południowej czaszy poniżej równika,
 * - dopasowanie promieniowe 1:1 do dynamicznie pochylanej powłoki torusa 3. Ergosfery (ergosphereTiltQuat).
 */
export function buildMilkyWayAccretionRingAndFunnelWindow(
  options: MilkyWayFunnelWindowOptions
): THREE.Group {
  const {
    centerXZ,
    ringRadius = 25.0,
    showLabels = true,
    isSoftwareWebGL = detectSoftwareWebGL(),
    zodiacTiltQuat,
    ergosphereTorus,
    ergosphereTiltQuat,
  } = options;

  const group = new THREE.Group();
  group.position.set(centerXZ.x, 0, centerXZ.z);

  const deg2rad = Math.PI / 180;
  const nodeLon1Rad = 60 * deg2rad; // Węzeł Bliźnięta i Byk
  const e1 = ccwVecXZ(1, nodeLon1Rad, 0).normalize();
  const ePerp = ccwVecXZ(1, nodeLon1Rad + Math.PI * 0.5, 0).normalize();

  const inclRad = 60 * deg2rad; // Dokładne nachylenie 60° do płaszczyzny pasa Zodiaku
  const cosI = Math.cos(inclRad);
  const sinI = Math.sin(inclRad);

  const e2 = new THREE.Vector3(ePerp.x * cosI, sinI, ePerp.z * cosI).normalize();
  const nGal = new THREE.Vector3(-ePerp.x * sinI, cosI, -ePerp.z * sinI).normalize();

  if (zodiacTiltQuat) {
    e1.applyQuaternion(zodiacTiltQuat).normalize();
    e2.applyQuaternion(zodiacTiltQuat).normalize();
    nGal.applyQuaternion(zodiacTiltQuat).normalize();
  }

  // Dokładny kąt na pierścieniu odpowiadający długości zodiakalnej Centrum Galaktyki (266,85° Strzelec)
  const deltaGC = (266.85 - 60.0) * deg2rad;
  const uGC = Math.atan2(Math.sin(deltaGC) / cosI, Math.cos(deltaGC));

  const invErgoTilt = ergosphereTiltQuat ? ergosphereTiltQuat.clone().invert() : null;
  const _tmpDirLocal = new THREE.Vector3();

  const projectOntoErgosphereTorus = (dirUnit: THREE.Vector3, rVal: number): THREE.Vector3 => {
    if (!ergosphereTorus) {
      return dirUnit.clone().multiplyScalar(rVal);
    }
    const { rc, rTube } = ergosphereTorus;
    _tmpDirLocal.copy(dirUnit);
    if (invErgoTilt) {
      _tmpDirLocal.applyQuaternion(invErgoTilt);
    }
    const cosLat = Math.hypot(_tmpDirLocal.x, _tmpDirLocal.z);
    const disc = Math.max(0.0, rc * rc * cosLat * cosLat + (rTube * rTube - rc * rc));
    const tSurface = rc * cosLat + Math.sqrt(disc);
    const scale = ringRadius > 1e-4 ? rVal / ringRadius : 1.0;
    return dirUnit.clone().multiplyScalar(tSurface * scale);
  };

  const evalGalacticRingLocal = (uRad: number, bRad: number, rVal = ringRadius): THREE.Vector3 => {
    const cosB = Math.cos(bRad);
    const sinB = Math.sin(bRad);
    const cosU = Math.cos(uRad);
    const sinU = Math.sin(uRad);
    const dir = new THREE.Vector3(
      cosB * (cosU * e1.x + sinU * e2.x) + sinB * nGal.x,
      cosB * (cosU * e1.y + sinU * e2.y) + sinB * nGal.y,
      cosB * (cosU * e1.z + sinU * e2.z) + sinB * nGal.z
    ).normalize();
    return projectOntoErgosphereTorus(dir, rVal);
  };

  group.userData.galacticNormal = nGal.clone();
  group.userData.ascendingNodeDir = e1.clone();
  group.userData.galacticCenterLocal = evalGalacticRingLocal(uGC, 0, ringRadius);

  // 1. Sferyczny pas akrecyjny Drogi Mlecznej z buforowaną teksturą ciemnej szczeliny równikowej
  const uSegs = isSoftwareWebGL ? 72 : 128;
  const bSegs = 14;
  const maxLatRad = 11.5 * deg2rad;
  const vertCount = (uSegs + 1) * (bSegs + 1);
  const bandPositions = new Float32Array(vertCount * 3);
  const bandUvs = new Float32Array(vertCount * 2);
  const bandIndices: number[] = [];

  let vPtr = 0;
  let uvPtr = 0;
  for (let iu = 0; iu <= uSegs; iu++) {
    const uFrac = iu / uSegs;
    const u = uFrac * Math.PI * 2;
    for (let ib = 0; ib <= bSegs; ib++) {
      const bFrac = ib / bSegs;
      const b = maxLatRad * (1 - 2 * bFrac);
      const pt = evalGalacticRingLocal(u, b, ringRadius);
      bandPositions[vPtr] = pt.x;
      bandPositions[vPtr + 1] = pt.y;
      bandPositions[vPtr + 2] = pt.z;
      vPtr += 3;

      bandUvs[uvPtr] = uFrac;
      bandUvs[uvPtr + 1] = 1 - bFrac;
      uvPtr += 2;
    }
  }

  for (let iu = 0; iu < uSegs; iu++) {
    for (let ib = 0; ib < bSegs; ib++) {
      const a = iu * (bSegs + 1) + ib;
      const b = (iu + 1) * (bSegs + 1) + ib;
      const c = (iu + 1) * (bSegs + 1) + (ib + 1);
      const d = iu * (bSegs + 1) + (ib + 1);
      bandIndices.push(a, d, b, b, d, c);
    }
  }

  const bandGeo = new THREE.BufferGeometry();
  bandGeo.setAttribute('position', new THREE.BufferAttribute(bandPositions, 3));
  bandGeo.setAttribute('uv', new THREE.BufferAttribute(bandUvs, 2));
  bandGeo.setIndex(bandIndices);

  const bandMesh = new THREE.Mesh(
    bandGeo,
    new THREE.MeshBasicMaterial({
      map: getMilkyWayAccretionBandTexture(uGC),
      transparent: true,
      opacity: isSoftwareWebGL ? 0.72 : 0.86,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  bandMesh.renderOrder = 2;
  group.add(bandMesh);

  // Wyraźne obrysy obu świetlistych skrzydeł akrecyjnych (±2,6°) oraz ciemnej osi szczeliny równikowej (0°)
  const upperWingPts: THREE.Vector3[] = [];
  const lowerWingPts: THREE.Vector3[] = [];
  const riftSpinePts: THREE.Vector3[] = [];
  const rimSteps = 144;
  const wingEdgeRad = 2.5 * deg2rad;
  for (let s = 0; s < rimSteps; s++) {
    const u = (s / rimSteps) * Math.PI * 2;
    upperWingPts.push(evalGalacticRingLocal(u, wingEdgeRad, ringRadius * 0.997));
    lowerWingPts.push(evalGalacticRingLocal(u, -wingEdgeRad, ringRadius * 0.997));
    riftSpinePts.push(evalGalacticRingLocal(u, 0, ringRadius * 0.995));
  }
  group.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(upperWingPts),
      new THREE.LineBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      })
    ),
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(lowerWingPts),
      new THREE.LineBasicMaterial({
        color: 0xfcd34d,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      })
    ),
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(riftSpinePts),
      new THREE.LineBasicMaterial({
        color: 0x020617,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      })
    )
  );

  // Chmura gwiazd w obu skrzydłach pierścienia akrecyjnego (z pustą przerwą w ciemnej szczelinie równikowej!)
  const starCount = isSoftwareWebGL ? 220 : 760;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r1 = seededRandom(i * 5 + 11);
    const r2 = seededRandom(i * 5 + 13);
    const r3 = seededRandom(i * 5 + 17);
    const r4 = seededRandom(i * 5 + 19);
    // Zagęszczenie ku wybrzuszeniu Strzelca wokół uGC
    const u =
      r1 < 0.36
        ? uGC + (r2 - 0.5) * 1.35
        : r2 * Math.PI * 2;
    const wingSign = i % 2 === 0 ? 1 : -1;
    const bDeg = wingSign * (2.35 + Math.pow(r3, 1.35) * 8.4);
    const rJitter = ringRadius * (0.985 + (r4 - 0.5) * 0.03);
    const pt = evalGalacticRingLocal(u, bDeg * deg2rad, rJitter);
    starPositions[i * 3] = pt.x;
    starPositions[i * 3 + 1] = pt.y;
    starPositions[i * 3 + 2] = pt.z;

    const warm = 0.65 + 0.35 * r4;
    starColors[i * 3] = Math.min(1, 0.96 * warm + 0.14);
    starColors[i * 3 + 1] = Math.min(1, 0.88 * warm + 0.1);
    starColors[i * 3 + 2] = Math.min(1, 0.74 + 0.26 * (1 - r3));
  }
  const mwStarGeo = new THREE.BufferGeometry();
  mwStarGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  mwStarGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  group.add(
    new THREE.Points(
      mwStarGeo,
      new THREE.PointsMaterial({
        size: isSoftwareWebGL ? 0.22 : 0.19,
        vertexColors: true,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
      })
    )
  );

  // 2. Przesłonięte Centrum Galaktyki w Strzelcu (266,85°, wewnątrz ciemnej szczeliny pyłowej) + Węzły Galaktyczne (60° i 240°)
  const gcPos = evalGalacticRingLocal(uGC, 0, ringRadius * 0.992);
  const gcHolder = new THREE.Group();
  gcHolder.position.copy(gcPos);
  gcHolder.lookAt(0, 0, 0);

  const gcPhotonRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.66, 36),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const gcDustOccluder = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 0.36),
    new THREE.MeshBasicMaterial({
      color: 0x020617,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
    })
  );
  gcHolder.add(gcPhotonRing, gcDustOccluder);
  group.add(gcHolder);

  const nodeAscPos = evalGalacticRingLocal(0, 0, ringRadius);
  const nodeDescPos = evalGalacticRingLocal(Math.PI, 0, ringRadius);
  for (const nPos of [nodeAscPos, nodeDescPos]) {
    const nodeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.34, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    nodeRing.position.copy(nPos);
    nodeRing.lookAt(0, 0, 0);
    group.add(nodeRing);
  }

  // 3. Wielki i Mały Obłok Magellana w południowej czaszy (y < 0)
  const evalZodiacSphericalLocal = (lonDeg: number, betaDeg: number, rVal: number): THREE.Vector3 => {
    const a = getCCWAngle(lonDeg);
    const b = betaDeg * deg2rad;
    const cosB = Math.cos(b);
    const dir = new THREE.Vector3(cosB * Math.cos(a), Math.sin(b), -cosB * Math.sin(a)).normalize();
    if (zodiacTiltQuat) dir.applyQuaternion(zodiacTiltQuat).normalize();
    return projectOntoErgosphereTorus(dir, rVal);
  };

  const buildMagellanicCluster = (
    lonDeg: number,
    betaDeg: number,
    rScale: number,
    cloudSpread: number,
    count: number,
    seedBase: number,
    labelPl: string
  ) => {
    const center = evalZodiacSphericalLocal(lonDeg, betaDeg, ringRadius * rScale);
    const pts = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a1 = seededRandom(seedBase + i * 3 + 1) * Math.PI * 2;
      const a2 = Math.acos(2 * seededRandom(seedBase + i * 3 + 2) - 1);
      const rad = Math.pow(seededRandom(seedBase + i * 3 + 3), 0.7) * cloudSpread;
      pts[i * 3] = center.x + rad * Math.sin(a2) * Math.cos(a1);
      pts[i * 3 + 1] = center.y + rad * Math.cos(a2) * 0.62;
      pts[i * 3 + 2] = center.z + rad * Math.sin(a2) * Math.sin(a1);
    }
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    group.add(
      new THREE.Points(
        cGeo,
        new THREE.PointsMaterial({
          color: 0xe0f2fe,
          size: 0.21,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        })
      )
    );

    const glowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getMagellanicCloudGlowTexture(),
        transparent: true,
        opacity: 0.74,
        depthWrite: false,
      })
    );
    glowSprite.position.copy(center);
    glowSprite.scale.set(cloudSpread * 2.7, cloudSpread * 2.0, 1);
    group.add(glowSprite);

    if (showLabels) {
      const lbl = createCompactLabelSprite(labelPl, '#bae6fd');
      lbl.position.copy(center).add(new THREE.Vector3(0, -cloudSpread - 0.42, 0));
      lbl.scale.multiplyScalar(0.76);
      group.add(lbl);
    }
  };

  buildMagellanicCluster(312, -56, 0.9, 1.35, isSoftwareWebGL ? 32 : 64, 701, 'Wielki Obłok Magellana');
  buildMagellanicCluster(336, -48, 0.92, 0.95, isSoftwareWebGL ? 22 : 40, 1301, 'Mały Obłok Magellana');

  // 4. Górne i dolne przejrzyste Okno Leja Kosmicznego:
  //    - w trybie Ergosfery (Dysk 3D) lejki są ścięte równo z krawędzią kielichów (±20,40), żeby nic nie wystawało ponad horyzont kopuły (±21,04),
  //    - w zakładce Torusów (bez ergosphereTorus) zachowane jest pełne okno ±23,80.
  const winYStart = HOURGLASS_NECK_Y; // 15,00
  const winYEnd = ergosphereTorus ? HOURGLASS_APEX_Y : 23.8;
  const evalWindowRadius = (absY: number): number => {
    const u = Math.max(0, (absY - winYStart) / Math.max(0.5, HOURGLASS_APEX_Y - winYStart));
    return R_SPINDLE_THROAT + Math.pow(u, HOURGLASS_HORN_FLARE_EXP) * (R_SPINDLE_EQUATOR - R_SPINDLE_THROAT);
  };

  if (!ergosphereTorus) {
    if (!isSoftwareWebGL) {
      const wUSegs = 48;
      const wYSegs = 12;
      for (const signY of [1, -1]) {
        const wVerts = new Float32Array((wUSegs + 1) * (wYSegs + 1) * 3);
        const wIdx: number[] = [];
        let ptr = 0;
        for (let iu = 0; iu <= wUSegs; iu++) {
          const u = (iu / wUSegs) * Math.PI * 2;
          const cU = Math.cos(u);
          const sU = Math.sin(u);
          for (let iy = 0; iy <= wYSegs; iy++) {
            const absY = HOURGLASS_APEX_Y + (iy / wYSegs) * (winYEnd - HOURGLASS_APEX_Y);
            const rW = evalWindowRadius(absY);
            wVerts[ptr] = rW * cU;
            wVerts[ptr + 1] = signY * absY;
            wVerts[ptr + 2] = -rW * sU;
            ptr += 3;
          }
        }
        for (let iu = 0; iu < wUSegs; iu++) {
          for (let iy = 0; iy < wYSegs; iy++) {
            const a = iu * (wYSegs + 1) + iy;
            const b = (iu + 1) * (wYSegs + 1) + iy;
            const c = (iu + 1) * (wYSegs + 1) + (iy + 1);
            const d = iu * (wYSegs + 1) + (iy + 1);
            wIdx.push(a, d, b, b, d, c);
          }
        }
        const wGeo = new THREE.BufferGeometry();
        wGeo.setAttribute('position', new THREE.BufferAttribute(wVerts, 3));
        wGeo.setIndex(wIdx);
        group.add(
          new THREE.Mesh(
            wGeo,
            new THREE.MeshBasicMaterial({
              color: 0x38bdf8,
              transparent: true,
              opacity: 0.052,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          )
        );
      }
    }

    const windowWireCoords: number[] = [];
    const winRingSteps = 72;
    for (const signY of [1, -1]) {
      for (const absY of [22.1, winYEnd]) {
        const rW = evalWindowRadius(absY);
        const yW = signY * absY;
        for (let s = 0; s < winRingSteps; s++) {
          const u0 = (s / winRingSteps) * Math.PI * 2;
          const u1 = ((s + 1) / winRingSteps) * Math.PI * 2;
          windowWireCoords.push(
            rW * Math.cos(u0),
            yW,
            -rW * Math.sin(u0),
            rW * Math.cos(u1),
            yW,
            -rW * Math.sin(u1)
          );
        }
      }
      const rStart = evalWindowRadius(HOURGLASS_APEX_Y);
      const rEnd = evalWindowRadius(winYEnd);
      for (let m = 0; m < 12; m++) {
        const u = (m / 12) * Math.PI * 2;
        windowWireCoords.push(
          rStart * Math.cos(u),
          signY * HOURGLASS_APEX_Y,
          -rStart * Math.sin(u),
          rEnd * Math.cos(u),
          signY * winYEnd,
          -rEnd * Math.sin(u)
        );
      }
    }
    const winWireGeo = new THREE.BufferGeometry();
    winWireGeo.setAttribute('position', new THREE.Float32BufferAttribute(windowWireCoords, 3));
    group.add(
      new THREE.LineSegments(
        winWireGeo,
        new THREE.LineBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        })
      )
    );
  }

  // Odległe galaktyki widoczne przez biegunowe okna kielichów (w Dysku 3D dopasowane do pochylenia 3. Ergosfery)
  const distantGalaxiesPerPole = 14;
  const galPts = new Float32Array(distantGalaxiesPerPole * 2 * 3);
  const _tmpGalPt = new THREE.Vector3();
  let gPtr = 0;
  for (const signY of [1, -1]) {
    for (let i = 0; i < distantGalaxiesPerPole; i++) {
      const seed = (signY > 0 ? 2100 : 2600) + i * 7;
      const ang = seededRandom(seed + 1) * Math.PI * 2;
      const rad = 0.8 + seededRandom(seed + 2) * (ergosphereTorus ? 6.8 : 7.8);
      const yAbs = ergosphereTorus
        ? 18.8 + seededRandom(seed + 3) * 1.8
        : 21.2 + seededRandom(seed + 3) * 3.1;
      _tmpGalPt.set(rad * Math.cos(ang), signY * yAbs, -rad * Math.sin(ang));
      if (ergosphereTiltQuat) {
        _tmpGalPt.applyQuaternion(ergosphereTiltQuat);
      }
      galPts[gPtr] = _tmpGalPt.x;
      galPts[gPtr + 1] = _tmpGalPt.y;
      galPts[gPtr + 2] = _tmpGalPt.z;
      gPtr += 3;
    }
  }
  const galGeo = new THREE.BufferGeometry();
  galGeo.setAttribute('position', new THREE.BufferAttribute(galPts, 3));
  group.add(
    new THREE.Points(
      galGeo,
      new THREE.PointsMaterial({
        color: 0xfef9c3,
        size: 0.28,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      })
    )
  );

  if (showLabels) {
    const gcBadge = createCompactLabelSprite('Ukryte Centrum Galaktyki — Strzelec', '#fbbf24');
    gcBadge.position.copy(gcPos).add(new THREE.Vector3(0, -1.05, 0));
    gcBadge.scale.multiplyScalar(0.8);
    group.add(gcBadge);

    const riftPos = evalGalacticRingLocal(uGC + 0.42, 0, ringRadius * 0.985);
    const riftBadge = createCompactLabelSprite(
      'Szczelina Równikowa Płaszczyzny Bezwładności',
      '#cbd5e1'
    );
    riftBadge.position.copy(riftPos).add(new THREE.Vector3(0, 0.78, 0));
    riftBadge.scale.multiplyScalar(0.74);
    group.add(riftBadge);

    const nodeAscBadge = createCompactLabelSprite('Węzeł Galaktyczny — Bliźnięta i Byk', '#fde047');
    nodeAscBadge.position.copy(nodeAscPos).add(new THREE.Vector3(0, 0.72, 0));
    nodeAscBadge.scale.multiplyScalar(0.72);
    group.add(nodeAscBadge);

    const nodeDescBadge = createCompactLabelSprite(
      'Węzeł Galaktyczny — Strzelec i Skorpion',
      '#fde047'
    );
    nodeDescBadge.position.copy(nodeDescPos).add(new THREE.Vector3(0, 0.72, 0));
    nodeDescBadge.scale.multiplyScalar(0.72);
    group.add(nodeDescBadge);

    const winLabelOffsetY = ergosphereTorus ? HOURGLASS_APEX_Y + 0.55 : winYEnd + 0.65;
    const topWinBadge = createCompactLabelSprite(
      'Okno Leja Kosmicznego — Odległe Galaktyki',
      '#7dd3fc'
    );
    topWinBadge.position.set(0, winLabelOffsetY, 0);
    topWinBadge.scale.multiplyScalar(0.78);
    group.add(topWinBadge);

    const botWinBadge = createCompactLabelSprite(
      'Okno Leja Kosmicznego — Odległe Galaktyki',
      '#7dd3fc'
    );
    botWinBadge.position.set(0, -winLabelOffsetY, 0);
    botWinBadge.scale.multiplyScalar(0.76);
    group.add(botWinBadge);
  }

  return group;
}
