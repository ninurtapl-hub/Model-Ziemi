import * as THREE from 'three';
import { CelestialPosition, HouseCusp, HouseSystem } from '../../typy/astrologia';
import { ZODIAC_SIGNS } from '../../narzedzia/rachubaKosmogramu';
import { GLEASON_MAX_RADIUS_KM } from '../../narzedzia/teksturaDyskuZiemi';
import {
  evalEclipticAnchorOnTiltedKerrBubble,
  getActiveM3Config,
} from '../../narzedzia/odwzorowanieTrojdzielneKerra';
import {
  DEFAULT_PLANET_HEIGHTS,
  R_CERES_PINCH_ORBIT,
  eclipticToEquatorialRaDeg,
  getEffectivePlanetHeight,
  getFunnelOrbitRadius,
} from '../../narzedzia/wysokosciLeja';
import {
  CAM2_TELECENTRIC_DIST,
  GYRO_RING1_INNER_R,
  GYRO_RING1_MID_R,
  GYRO_RING1_OUTER_R,
  GYRO_RING2_INNER_R,
  GYRO_RING2_MID_R,
  GYRO_RING2_OUTER_R,
  UPPER_HYPERBOLA_DIAL_INNER_R,
  UPPER_HYPERBOLA_DIAL_MID_R,
  UPPER_HYPERBOLA_DIAL_OUTER_R,
  ExtendedDisk3DFrame,
} from './obliczKlatkeDysku3D';
import {
  AST_PLANE_Y,
  ClickablePlanetEntry,
  Disk3DFrame,
  HOROSCOPE_PLANE_Y,
  MC_PIN_TOP,
  R_DISK,
  ccwVecXZ,
  createCompactNameSprite,
  createFlatDialDegreeMesh,
  createFlatDialSymbolMesh,
  createFlatZodiacMiniArtMesh,
  createRadialHouseDegreeBadge,
  getCCWAngle,
} from './wspolneDysku3D';
import { mountOrthogonalAxesAndPersonalZenith3D } from './prostopadleOsieTrzechBryl';

/**
 * Wypala tarczę zbudowaną lokalnie w płaszczyźnie koła ekliptyki (x,z; y = odsunięcie normalne)
 * na płaski kołnierz hiperboli ⊥ osi wiru. Wszystkie liście (linie, siatki, napisy) zostają przepięte
 * bezpośrednio pod `dial` z tożsamościową transformacją; promień i odczyt długości λ pozostają bez zmian.
 * `dial` musi mieć w chwili wywołania tożsamościową pozycję i kwaternion (pozycję ustawia się po wypaleniu).
 */
export function bakeEclipticDialOntoFlange(
  dial: THREE.Group,
  mapLocal: (local: THREE.Vector3) => THREE.Vector3
): void {
  dial.position.set(0, 0, 0);
  dial.quaternion.identity();
  dial.scale.set(1, 1, 1);
  dial.updateMatrixWorld(true);
  const invRoot = dial.matrixWorld.clone().invert();
  const leaves: THREE.Object3D[] = [];
  dial.traverse((o) => {
    if (o === dial) return;
    const anyO = o as unknown as { isMesh?: boolean; isLine?: boolean; isPoints?: boolean; isSprite?: boolean };
    if (anyO.isMesh || anyO.isLine || anyO.isPoints || anyO.isSprite) leaves.push(o);
  });
  const rel = new THREE.Matrix4();
  const tmp = new THREE.Vector3();
  for (const o of leaves) {
    rel.multiplyMatrices(invRoot, o.matrixWorld);
    if ((o as THREE.Sprite).isSprite) {
      const p = new THREE.Vector3();
      const q = new THREE.Quaternion();
      const s = new THREE.Vector3();
      rel.decompose(p, q, s);
      o.removeFromParent();
      dial.add(o);
      o.position.copy(mapLocal(p));
      o.quaternion.identity();
      o.scale.copy(s);
      continue;
    }
    const drawable = o as THREE.Mesh;
    const geo = drawable.geometry.clone();
    geo.applyMatrix4(rel);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (pos) {
      for (let i = 0; i < pos.count; i++) {
        tmp.fromBufferAttribute(pos, i);
        const m = mapLocal(tmp);
        pos.setXYZ(i, m.x, m.y, m.z);
      }
      pos.needsUpdate = true;
    }
    if (geo.getAttribute('normal')) geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    drawable.geometry = geo;
    o.removeFromParent();
    dial.add(o);
    o.position.set(0, 0, 0);
    o.rotation.set(0, 0, 0);
    o.quaternion.identity();
    o.scale.set(1, 1, 1);
    const asLine = o as THREE.Line;
    const mat = asLine.material as THREE.Material & { isLineDashedMaterial?: boolean };
    if (asLine.isLine && mat && !Array.isArray(mat) && mat.isLineDashedMaterial) {
      asLine.computeLineDistances();
    }
  }
  for (const child of [...dial.children]) {
    if (!leaves.includes(child)) dial.remove(child);
  }
}

export interface BuildZodiacAndHousesParams {
  zodiacRingGroup: THREE.Group;
  astrolabeGroup: THREE.Group;
  frame: Disk3DFrame;
  positions: CelestialPosition[];
  cusps: HouseCusp[];
  houseSystem?: HouseSystem;
  selectedPlanetId: string | null;
  activeCameraPreset: '1' | '2' | '3';
  maxAnisotropy: number;
  clickablePlanets: ClickablePlanetEntry[];
  showZodiacRing: boolean;
  showOrbitRings: boolean;
  showAxisAngles: boolean;
  showHouseLunes: boolean;
  showHouseDegreeDial: boolean;
  showSpindleShell: boolean;
  showOuterErgosphere: boolean;
  showIntersectionConstruction: boolean;
  showMainAxes: boolean;
  showPlanetLabels: boolean;
  showMilkyWayRing?: boolean;
  trilobeReuleauxMode?: boolean;
}

const OUTER_HYPERBOLA_PLANET_IDS = new Set([
  'Mars',
  'Ceres',
  'Jupiter',
  'Saturn',
  'Chiron',
  'Uranus',
  'Neptune',
  'Pluto',
]);

export interface ConcentricZodiacBandSpec {
  rIn: number;
  rMid: number;
  rOut: number;
  rimColorHex: number;
  midColorHex: number;
  bandOpacity: number;
  absDegFontSize: number;
  signDegFontSize: number;
  includeSideSymbols: boolean;
}

/**
 * Buduje ażurowe Koło 1 spoczywające PŁASKO w Równikowej Płaszczyźnie Bezwładności (y = 0)
 * tuż przy krawędzi Dysku Ziemi (8,54 .. 9,46): Limbus Równika Niebieskiego, Rektascensji (0°..360°)
 * oraz Czasu Gwiazdowego (0h..24h, co 15° = 1h), całkowicie przejrzysty dla Torusa Rogowego ASC.
 */
function buildFlatEquatorialSiderealLimbus(
  targetGroup: THREE.Group,
  rIn: number,
  rMid: number,
  rOut: number,
  maxAnisotropy: number
): void {
  const yBase = 0.004;
  const bandMesh = new THREE.Mesh(
    new THREE.RingGeometry(rIn, rOut, 256),
    new THREE.MeshBasicMaterial({
      color: 0x040914,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  bandMesh.rotation.x = -Math.PI / 2;
  bandMesh.position.y = yBase - 0.002;
  bandMesh.renderOrder = 1;
  targetGroup.add(bandMesh);

  for (const [rad, col, op] of [
    [rIn, 0x38bdf8, 0.92],
    [rMid, 0x0ea5e9, 0.68],
    [rOut, 0x38bdf8, 0.88],
  ] as const) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 256; i++) {
      const a = (i / 256) * Math.PI * 2;
      pts.push(ccwVecXZ(rad, a, yBase));
    }
    const loop = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false })
    );
    loop.renderOrder = 3;
    targetGroup.add(loop);
  }

  const innerSpan = rMid - rIn;
  const outerSpan = rOut - rMid;
  const rDegLabel = rIn + innerSpan * 0.62;
  const rHourLabel = rMid + outerSpan * 0.62;

  const hourTickCoords: number[] = [];
  const fiveTickCoords: number[] = [];
  const oneTickCoords: number[] = [];

  for (let deg = 0; deg < 360; deg++) {
    const a = getCCWAngle(deg);
    const isHour = deg % 15 === 0;
    const isFive = deg % 5 === 0;

    if (isHour) {
      const p0 = ccwVecXZ(rIn, a, yBase + 0.003);
      const p1 = ccwVecXZ(rOut, a, yBase + 0.003);
      hourTickCoords.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);

      const hourVal = deg / 15;
      const hMesh = createFlatDialDegreeMesh(
        `${hourVal}h`,
        hourVal % 6 === 0 ? '#7dd3fc' : '#e0f2fe',
        0.21,
        maxAnisotropy,
        5
      );
      hMesh.position.copy(ccwVecXZ(rHourLabel, a + 0.018, yBase + 0.008));
      hMesh.rotation.y = a + Math.PI / 2;
      targetGroup.add(hMesh);
    } else if (isFive) {
      const p0 = ccwVecXZ(rIn, a, yBase + 0.002);
      const p1 = ccwVecXZ(rIn + innerSpan * 0.42, a, yBase + 0.002);
      fiveTickCoords.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    } else {
      const p0 = ccwVecXZ(rIn, a, yBase + 0.002);
      const p1 = ccwVecXZ(rIn + innerSpan * 0.22, a, yBase + 0.002);
      oneTickCoords.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    }

    if (deg % 30 === 0) {
      const degMesh = createFlatDialDegreeMesh(
        `${deg}°`,
        deg % 90 === 0 ? '#fef08a' : '#cbd5e1',
        0.16,
        maxAnisotropy,
        5
      );
      degMesh.position.copy(ccwVecXZ(rDegLabel, a - 0.018, yBase + 0.008));
      degMesh.rotation.y = a + Math.PI / 2;
      targetGroup.add(degMesh);
    }
  }

  const addBatch = (coords: number[], col: number, op: number) => {
    if (coords.length === 0) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
    const segs = new THREE.LineSegments(
      g,
      new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false })
    );
    segs.renderOrder = 3;
    targetGroup.add(segs);
  };

  addBatch(hourTickCoords, 0x7dd3fc, 0.84);
  addBatch(fiveTickCoords, 0xcbd5e1, 0.56);
  addBatch(oneTickCoords, 0x64748b, 0.36);
}

export function buildConcentricGyroZodiacBand(
  targetGroup: THREE.Group,
  spec: ConcentricZodiacBandSpec,
  maxAnisotropy: number
): void {
  const {
    rIn,
    rMid,
    rOut,
    rimColorHex,
    midColorHex,
    bandOpacity,
    absDegFontSize,
    signDegFontSize,
    includeSideSymbols,
  } = spec;

  const zBandMesh = new THREE.Mesh(
    new THREE.RingGeometry(rIn, rOut, 256),
    new THREE.MeshBasicMaterial({
      color: 0x050913,
      transparent: true,
      opacity: bandOpacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  zBandMesh.rotation.x = -Math.PI / 2;
  zBandMesh.position.y = HOROSCOPE_PLANE_Y - 0.004;
  zBandMesh.renderOrder = 1;
  targetGroup.add(zBandMesh);

  const outerPts: THREE.Vector3[] = [];
  const midPts: THREE.Vector3[] = [];
  const innerPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 256; i++) {
    const a = (i / 256) * Math.PI * 2;
    outerPts.push(ccwVecXZ(rOut, a, HOROSCOPE_PLANE_Y));
    midPts.push(ccwVecXZ(rMid, a, HOROSCOPE_PLANE_Y));
    innerPts.push(ccwVecXZ(rIn, a, HOROSCOPE_PLANE_Y));
  }
  const outerLoop = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(outerPts),
    new THREE.LineBasicMaterial({ color: rimColorHex, transparent: true, opacity: 0.9, depthWrite: false })
  );
  outerLoop.renderOrder = 3;
  const midLoop = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(midPts),
    new THREE.LineBasicMaterial({ color: midColorHex, transparent: true, opacity: 0.8, depthWrite: false })
  );
  midLoop.renderOrder = 3;
  const innerLoop = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(innerPts),
    new THREE.LineBasicMaterial({ color: rimColorHex, transparent: true, opacity: 0.88, depthWrite: false })
  );
  innerLoop.renderOrder = 3;
  targetGroup.add(outerLoop, midLoop, innerLoop);

  const scaleSpan = rMid - rIn;
  const outerSpan = rOut - rMid;
  const rScaleLabel = rIn + scaleSpan * 0.64;
  const rOuterLabel = rMid + outerSpan * 0.64;

  const sectorOpacityScale = Math.min(1, bandOpacity / 0.55);

  for (let s = 0; s < 12; s++) {
    const sign = ZODIAC_SIGNS[s];
    const bAngle = getCCWAngle(s * 30);

    const sectorMesh = new THREE.Mesh(
      new THREE.RingGeometry(rMid + 0.012, rOut - 0.012, 24, 1, bAngle, Math.PI / 6),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(sign.elementColor),
        transparent: true,
        opacity: (s % 2 === 0 ? 0.22 : 0.14) * sectorOpacityScale,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    sectorMesh.rotation.x = -Math.PI / 2;
    sectorMesh.position.y = HOROSCOPE_PLANE_Y - 0.002;
    sectorMesh.renderOrder = 2;
    targetGroup.add(sectorMesh);

    const divSegPts = [
      ccwVecXZ(rIn, bAngle, HOROSCOPE_PLANE_Y + 0.003),
      ccwVecXZ(rIn + scaleSpan * 0.43, bAngle, HOROSCOPE_PLANE_Y + 0.003),
      ccwVecXZ(rIn + scaleSpan * 0.86, bAngle, HOROSCOPE_PLANE_Y + 0.003),
      ccwVecXZ(rMid + outerSpan * 0.44, bAngle, HOROSCOPE_PLANE_Y + 0.003),
      ccwVecXZ(rMid + outerSpan * 0.84, bAngle, HOROSCOPE_PLANE_Y + 0.003),
      ccwVecXZ(rOut, bAngle, HOROSCOPE_PLANE_Y + 0.003),
    ];
    const dividerLine = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(divSegPts),
      new THREE.LineBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92, depthWrite: false })
    );
    dividerLine.renderOrder = 3;
    targetGroup.add(dividerLine);

    const angCenter = getCCWAngle(s * 30 + 15);
    const miniArtMesh = createFlatZodiacMiniArtMesh(s, outerSpan * 0.64, maxAnisotropy, 5);
    miniArtMesh.position.copy(ccwVecXZ(rOuterLabel, angCenter, HOROSCOPE_PLANE_Y + 0.01));
    miniArtMesh.rotation.y = angCenter + Math.PI / 2;
    targetGroup.add(miniArtMesh);

    if (includeSideSymbols) {
      for (const sideOffDeg of [5, 25]) {
        const angSide = getCCWAngle(s * 30 + sideOffDeg);
        const symMesh = createFlatDialSymbolMesh(
          sign.symbol,
          '#e2e8f0',
          outerSpan * 0.45,
          maxAnisotropy,
          5
        );
        symMesh.position.copy(ccwVecXZ(rOuterLabel, angSide, HOROSCOPE_PLANE_Y + 0.01));
        symMesh.rotation.y = angSide + Math.PI / 2;
        targetGroup.add(symMesh);
      }
    }
  }

  const zTenTickCoords: number[] = [];
  const zFiveTickCoords: number[] = [];
  const zOneTickCoords: number[] = [];
  const zOuterTenCoords: number[] = [];
  const zOuterFiveCoords: number[] = [];
  const zOuterOneCoords: number[] = [];

  for (let deg = 0; deg < 360; deg++) {
    const tAng = getCCWAngle(deg);
    const isSign = deg % 30 === 0;
    const isTen = deg % 10 === 0;
    const isFive = deg % 5 === 0;

    if (!isSign) {
      if (isTen) {
        const pIn = ccwVecXZ(rIn, tAng, HOROSCOPE_PLANE_Y + 0.003);
        const pInStop = ccwVecXZ(rIn + scaleSpan * 0.43, tAng, HOROSCOPE_PLANE_Y + 0.003);
        const pMidStart = ccwVecXZ(rIn + scaleSpan * 0.86, tAng, HOROSCOPE_PLANE_Y + 0.003);
        const pMid = ccwVecXZ(rMid, tAng, HOROSCOPE_PLANE_Y + 0.003);
        const pOutMid = ccwVecXZ(rMid + outerSpan * 0.44, tAng, HOROSCOPE_PLANE_Y + 0.003);
        const pOutTipStart = ccwVecXZ(rMid + outerSpan * 0.84, tAng, HOROSCOPE_PLANE_Y + 0.003);
        const pOut = ccwVecXZ(rOut, tAng, HOROSCOPE_PLANE_Y + 0.003);
        zTenTickCoords.push(
          pIn.x, pIn.y, pIn.z, pInStop.x, pInStop.y, pInStop.z,
          pMidStart.x, pMidStart.y, pMidStart.z, pMid.x, pMid.y, pMid.z
        );
        zOuterTenCoords.push(
          pMid.x, pMid.y, pMid.z, pOutMid.x, pOutMid.y, pOutMid.z,
          pOutTipStart.x, pOutTipStart.y, pOutTipStart.z, pOut.x, pOut.y, pOut.z
        );
      } else if (isFive) {
        const pIn = ccwVecXZ(rIn, tAng, HOROSCOPE_PLANE_Y + 0.002);
        const pInEnd = ccwVecXZ(rIn + scaleSpan * 0.34, tAng, HOROSCOPE_PLANE_Y + 0.002);
        zFiveTickCoords.push(pIn.x, pIn.y, pIn.z, pInEnd.x, pInEnd.y, pInEnd.z);

        const pOutStart = ccwVecXZ(rMid, tAng, HOROSCOPE_PLANE_Y + 0.002);
        const pOutEnd = ccwVecXZ(rMid + outerSpan * 0.25, tAng, HOROSCOPE_PLANE_Y + 0.002);
        zOuterFiveCoords.push(pOutStart.x, pOutStart.y, pOutStart.z, pOutEnd.x, pOutEnd.y, pOutEnd.z);
      } else {
        const pIn = ccwVecXZ(rIn, tAng, HOROSCOPE_PLANE_Y + 0.002);
        const pInEnd = ccwVecXZ(rIn + scaleSpan * 0.2, tAng, HOROSCOPE_PLANE_Y + 0.002);
        zOneTickCoords.push(pIn.x, pIn.y, pIn.z, pInEnd.x, pInEnd.y, pInEnd.z);

        const pOutStart = ccwVecXZ(rMid, tAng, HOROSCOPE_PLANE_Y + 0.002);
        const pOutEnd = ccwVecXZ(rMid + outerSpan * 0.16, tAng, HOROSCOPE_PLANE_Y + 0.002);
        zOuterOneCoords.push(pOutStart.x, pOutStart.y, pOutStart.z, pOutEnd.x, pOutEnd.y, pOutEnd.z);
      }
    }

    if (isTen) {
      const absDegMesh = createFlatDialDegreeMesh(
        `${deg}°`,
        isSign ? '#fef08a' : '#e2e8f0',
        absDegFontSize,
        maxAnisotropy,
        5
      );
      absDegMesh.position.copy(ccwVecXZ(rScaleLabel, tAng, HOROSCOPE_PLANE_Y + 0.01));
      absDegMesh.rotation.y = tAng + Math.PI / 2;
      targetGroup.add(absDegMesh);

      const degInSignVal = deg % 30;
      const signDegMesh = createFlatDialDegreeMesh(
        `${degInSignVal}°`,
        isSign ? '#fef08a' : '#f8fafc',
        signDegFontSize,
        maxAnisotropy,
        5
      );
      signDegMesh.position.copy(ccwVecXZ(rOuterLabel, tAng, HOROSCOPE_PLANE_Y + 0.01));
      signDegMesh.rotation.y = tAng + Math.PI / 2;
      targetGroup.add(signDegMesh);
    }
  }

  const addZodiacTickBatch = (coords: number[], colorHex: number, opacity: number) => {
    if (coords.length === 0) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
    const segs = new THREE.LineSegments(
      g,
      new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity, depthWrite: false })
    );
    segs.renderOrder = 3;
    targetGroup.add(segs);
  };

  addZodiacTickBatch(zTenTickCoords, 0xfef08a, 0.86);
  addZodiacTickBatch(zFiveTickCoords, 0xe2e8f0, 0.7);
  addZodiacTickBatch(zOneTickCoords, 0x94a3b8, 0.48);
  addZodiacTickBatch(zOuterTenCoords, 0xfde68a, 0.56);
  addZodiacTickBatch(zOuterFiveCoords, 0xe2e8f0, 0.6);
  addZodiacTickBatch(zOuterOneCoords, 0xcbd5e1, 0.38);
}

export function buildZodiacAndHouses({
  zodiacRingGroup,
  astrolabeGroup,
  frame,
  positions,
  cusps,
  houseSystem = 'placidus',
  selectedPlanetId,
  activeCameraPreset,
  maxAnisotropy,
  clickablePlanets,
  showZodiacRing,
  showOrbitRings,
  showAxisAngles,
  showHouseLunes,
  showHouseDegreeDial,
  showSpindleShell,
  showOuterErgosphere,
  showIntersectionConstruction,
  showMainAxes,
  showPlanetLabels,
  showMilkyWayRing = false,
  trilobeReuleauxMode = false,
}: BuildZodiacAndHousesParams): void {
  const extFrame = frame as ExtendedDisk3DFrame;
  const {
    kerrLobePhaseRad,
    clampedLat,
    observerR,
    diskRotY,
    diskCenterXZ,
    obsWorldPos,
    icPinBottom,
    mcFloorDirXZ,
    poleToGpsDirXZ,
    zInnerRadius,
    zScaleOuterRadius,
    zOuterRadius,
    horoscopeTiltQuat,
    getDiskSurfaceY,
    getTiltedRingPoint,
    getTiltedCollarAngle,
  } = extFrame;

  const activeM3Cfg = getActiveM3Config(trilobeReuleauxMode);
  const phase0 = trilobeReuleauxMode ? diskRotY : kerrLobePhaseRad;
  void houseSystem;
  void showOuterErgosphere;
  void showIntersectionConstruction;

  // =========================================================================
  // 1A. KOŁO 1: PŁASKI LIMBUS RÓWNIKA I CZASU GWIAZDOWEGO W PŁASZCZYŹNIE y = 0 (8,54 .. 9,52)
  // =========================================================================
  const flatLimbusGroup = new THREE.Group();
  flatLimbusGroup.position.set(0, 0, 0);
  astrolabeGroup.add(flatLimbusGroup);

  const renderInnerRings = showZodiacRing;
  if (renderInnerRings) {
    buildFlatEquatorialSiderealLimbus(
      flatLimbusGroup,
      GYRO_RING1_INNER_R,
      GYRO_RING1_MID_R,
      GYRO_RING1_OUTER_R,
      maxAnisotropy
    );
  }

  // =========================================================================
  // 1B. KOŁO 2 (13,78, WERTEKS) ORAZ KOŁO 3 (24,225, HOROSKOP): NATURALNE NACHYLENIE EKLEPTYKI 23,44°
  // =========================================================================
  zodiacRingGroup.position.set(0, 0, 0);
  zodiacRingGroup.quaternion.copy(horoscopeTiltQuat);

  if (renderInnerRings) {
    buildConcentricGyroZodiacBand(
      zodiacRingGroup,
      {
        rIn: GYRO_RING2_INNER_R,
        rMid: GYRO_RING2_MID_R,
        rOut: GYRO_RING2_OUTER_R,
        rimColorHex: 0xfb7185,
        midColorHex: 0xfbbf24,
        bandOpacity: 0.12,
        absDegFontSize: 0.21,
        signDegFontSize: 0.31,
        includeSideSymbols: false,
      },
      maxAnisotropy
    );
  }

  if (showZodiacRing) {
    buildConcentricGyroZodiacBand(
      zodiacRingGroup,
      {
        rIn: zInnerRadius,
        rMid: zScaleOuterRadius,
        rOut: zOuterRadius,
        rimColorHex: 0xf59e0b,
        midColorHex: 0xfbbf24,
        bandOpacity: 0.84,
        absDegFontSize: 0.31,
        signDegFontSize: 0.46,
        includeSideSymbols: true,
      },
      maxAnisotropy
    );
  }

  // =========================================================================
  // 2. ŚWIETLISTY ŚLAD EKLEPTYKI NA SKÓRZE POCHYLONEJ ZEWNĘTRZNEJ BAŃKI (24,225)
  // =========================================================================
  if (showZodiacRing || showHouseLunes || showMainAxes) {
    const tracePts: THREE.Vector3[] = [];
    const traceSteps = 180;
    for (let i = 0; i < traceSteps; i++) {
      const anchor = evalEclipticAnchorOnTiltedKerrBubble(
        (i / traceSteps) * 360,
        extFrame.tiltQuat,
        horoscopeTiltQuat,
        phase0,
        activeM3Cfg
      );
      tracePts.push(anchor.bubbleWorldPt);
    }
    astrolabeGroup.add(
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(tracePts),
        new THREE.LineBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.5,
          depthWrite: false,
        })
      )
    );
  }

  const getSignGlyphAtLon = (lonVal: number): string => {
    const norm = ((lonVal % 360) + 360) % 360;
    return ZODIAC_SIGNS[Math.floor(norm / 30)]?.symbol ?? '';
  };

  const formatZodiacDegMin = (lonVal: number): string => {
    const norm = ((lonVal % 360) + 360) % 360;
    const inSign = norm - Math.floor(norm / 30) * 30;
    const d = Math.floor(inSign);
    const m = Math.floor((inSign - d) * 60);
    return `${d.toString().padStart(2, '0')}°${getSignGlyphAtLon(norm)}${m.toString().padStart(2, '0')}'`;
  };

  const repelCircularDegrees = (degs: number[], minSepDeg: number): void => {
    for (let iter = 0; iter < 56; iter++) {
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
  };

  interface DialMarkerItem {
    id: string;
    selectableId: string | null;
    symbol: string;
    lon: number;
    ra: number;
    degStr: string;
    color: string;
    isRetro: boolean;
  }

  const dialMarkers: DialMarkerItem[] = positions
    .filter((p) => p.id !== 'Priapus')
    .map((p) => ({
      id: p.id,
      selectableId: p.id,
      symbol: p.symbol,
      lon: p.lon,
      ra: p.ra ?? eclipticToEquatorialRaDeg(p.lon, p.eclLat ?? 0),
      degStr: `${p.degInSign.toString().padStart(2, '0')}°${getSignGlyphAtLon(
        p.lon
      )}${p.minInSign.toString().padStart(2, '0')}'`,
      color: p.color,
      isRetro: p.isRetro,
    }));

  const vxRef = positions.find((p) => p.id === 'Vertex');
  if (vxRef) {
    const avxLon = (vxRef.lon + 180) % 360;
    dialMarkers.push({
      id: 'AntiVertex',
      selectableId: 'Vertex',
      symbol: 'AVX',
      lon: avxLon,
      ra: eclipticToEquatorialRaDeg(avxLon, 0),
      degStr: formatZodiacDegMin(avxLon),
      color: '#93c5fd',
      isRetro: vxRef.isRetro,
    });
  }

  const ascRef = positions.find((p) => p.id === 'Asc');
  if (ascRef) {
    const dscLon = (ascRef.lon + 180) % 360;
    dialMarkers.push({
      id: 'DC',
      selectableId: 'Asc',
      symbol: 'DC',
      lon: dscLon,
      ra: eclipticToEquatorialRaDeg(dscLon, 0),
      degStr: formatZodiacDegMin(dscLon),
      color: '#7dd3fc',
      isRetro: ascRef.isRetro,
    });
  }

  const mcRef = positions.find((p) => p.id === 'MC');
  if (mcRef) {
    const icLon = (mcRef.lon + 180) % 360;
    dialMarkers.push({
      id: 'IC',
      selectableId: 'MC',
      symbol: 'IC',
      lon: icLon,
      ra: (extFrame.ramcDeg + 180) % 360,
      degStr: formatZodiacDegMin(icLon),
      color: '#fde047',
      isRetro: false,
    });
  }

  dialMarkers.sort((a, b) => a.lon - b.lon);

  // Wspólny rysownik etykiet efemerydalnych (kreska odczytu + odsunięta plakietka symbol·stopień) dla każdego koła:
  const addRingEphemerisBadges = (opts: {
    group: THREE.Group;
    items: DialMarkerItem[];
    angleDegOf: (m: DialMarkerItem) => number;
    rTickIn: number;
    rTickOut: number;
    rBadge: number;
    y: number;
    scale: number;
    minSepDeg: number;
    withBadges: boolean;
  }): void => {
    const ordered = opts.items
      .map((m) => ({ m, a: ((opts.angleDegOf(m) % 360) + 360) % 360 }))
      .sort((x, y) => x.a - y.a);
    const disp = ordered.map((o) => o.a);
    if (opts.withBadges && disp.length > 1) repelCircularDegrees(disp, opts.minSepDeg);
    ordered.forEach(({ m, a }, k) => {
      const isSel = Boolean(m.selectableId && selectedPlanetId === m.selectableId);
      const col = isSel ? new THREE.Color(0xffffff) : new THREE.Color(m.color);
      const trueAng = getCCWAngle(a);
      const tickEnd = ccwVecXZ(opts.rTickOut, trueAng, opts.y);
      opts.group.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([ccwVecXZ(opts.rTickIn, trueAng, opts.y), tickEnd]),
          new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.9 })
        )
      );
      if (!opts.withBadges) return;
      const dispAng = getCCWAngle(disp[k]);
      opts.group.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            tickEnd,
            ccwVecXZ(opts.rBadge - 0.04, dispAng, opts.y + 0.008),
          ]),
          new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: isSel ? 0.9 : 0.55 })
        )
      );
      const badge = createRadialHouseDegreeBadge(
        m.id,
        m.symbol,
        m.degStr,
        m.color,
        m.isRetro,
        isSel,
        opts.scale,
        ccwVecXZ(opts.rBadge, dispAng, opts.y + 0.02),
        dispAng,
        maxAnisotropy
      );
      opts.group.add(badge);
      if (m.selectableId) clickablePlanets.push({ id: m.selectableId, mesh: badge });
    });
  };
  const showRingEphemerisLabels = showPlanetLabels && activeCameraPreset !== '2';

  // =========================================================================
  // 3. AŻUROWA GÓRNA TARCZA HOROSKOPU NA PŁASKIM KOŁNIERZU HIPERBOLI (+20,91) DLA PLANET ZEWNĘTRZNYCH I MC
  //    ORAZ DOLNY PIERŚCIEŃ DOŁOWANIA IC (−20,91) — obie tarcze leżą ⊥ osi wiru (zrównane z kołnierzami),
  //    odczyt stopni identyczny jak na kole ekliptyki (λ rzutowana prostopadle do prostej osi MC–IC).
  // =========================================================================

  if (showZodiacRing || showMainAxes || showOrbitRings) {
    const upperHyperbolaDialGroup = new THREE.Group();
    astrolabeGroup.add(upperHyperbolaDialGroup);

    buildConcentricGyroZodiacBand(
      upperHyperbolaDialGroup,
      {
        rIn: UPPER_HYPERBOLA_DIAL_INNER_R,
        rMid: UPPER_HYPERBOLA_DIAL_MID_R,
        rOut: UPPER_HYPERBOLA_DIAL_OUTER_R,
        rimColorHex: 0xfacc15,
        midColorHex: 0xfef08a,
        bandOpacity: 0.16,
        absDegFontSize: 0.16,
        signDegFontSize: 0.24,
        includeSideSymbols: false,
      },
      maxAnisotropy
    );

    // Kompensacja telecentrycznej skali (1 - h / 560) w Kamerze 2 dla kołnierzy ±20,91:
    // górna tarcza (r = 8,50) mieści się ściśle wewnątrz Koła 1 (r = 8,54) z zerową paralaksą ekliptyczną (< 1e-5°)!
    const cam2UpperFlangeScale =
      activeCameraPreset === '2' ? 1.0 - MC_PIN_TOP / CAM2_TELECENTRIC_DIST : 1.0;
    const cam2LowerFlangeScale =
      activeCameraPreset === '2' ? 1.0 + icPinBottom / CAM2_TELECENTRIC_DIST : 1.0;
    const mapUpperFlange =
      activeCameraPreset === '2'
        ? (loc: THREE.Vector3) =>
            extFrame.mapEclipticDialLocalToFlange(
              new THREE.Vector3(loc.x * cam2UpperFlangeScale, loc.y, loc.z * cam2UpperFlangeScale)
            )
        : extFrame.mapEclipticDialLocalToFlange;
    const mapLowerFlange =
      activeCameraPreset === '2'
        ? (loc: THREE.Vector3) =>
            extFrame.mapEclipticDialLocalToFlange(
              new THREE.Vector3(loc.x * cam2LowerFlangeScale, loc.y, loc.z * cam2LowerFlangeScale)
            )
        : extFrame.mapEclipticDialLocalToFlange;
    const upperDialY = HOROSCOPE_PLANE_Y + 0.012;
    for (const pos of positions) {
      if (!OUTER_HYPERBOLA_PLANET_IDS.has(pos.id)) continue;
      const isSel = selectedPlanetId === pos.id;
      const pAng = getCCWAngle(pos.lon);
      const pColor = new THREE.Color(pos.color);

      upperHyperbolaDialGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            ccwVecXZ(UPPER_HYPERBOLA_DIAL_INNER_R - 0.06, pAng, upperDialY),
            ccwVecXZ(UPPER_HYPERBOLA_DIAL_OUTER_R + 0.18, pAng, upperDialY),
          ]),
          new THREE.LineBasicMaterial({
            color: isSel ? 0xffffff : pColor,
            transparent: true,
            opacity: 0.96,
          })
        )
      );

      // Szpilka rzutowa z rzeczywistej wysokości planety w kielichu hiperboli wprost na płaski kołnierz (+20,91):
      const rawH = DEFAULT_PLANET_HEIGHTS[pos.id] ?? 14.5;
      const planetH = getEffectivePlanetHeight(pos.id, rawH, pos.dec ?? 0, pos.eclLat);
      const rPlanet =
        pos.id === 'Ceres'
          ? R_CERES_PINCH_ORBIT
          : getFunnelOrbitRadius(pos.id, pos.dec ?? 0, planetH, pos.eclLat);
      const planetFunnelPt = getTiltedRingPoint(planetH, rPlanet, pAng);
      const dialRimPt = extFrame.evalAxialFlangePoint(
        MC_PIN_TOP,
        UPPER_HYPERBOLA_DIAL_INNER_R * cam2UpperFlangeScale,
        pos.lon
      );

      const dropLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([planetFunnelPt, dialRimPt]),
        new THREE.LineDashedMaterial({
          color: isSel ? 0xffffff : pColor,
          dashSize: 0.28,
          gapSize: 0.18,
          transparent: true,
          opacity: isSel ? 0.92 : 0.48,
          depthWrite: false,
        })
      );
      dropLine.computeLineDistances();
      astrolabeGroup.add(dropLine);

    }

    // Etykiety efemerydalne planet zewnętrznych (symbol + stopień) na górnej tarczy kołnierza MC:
    if (showRingEphemerisLabels) {
      addRingEphemerisBadges({
        group: upperHyperbolaDialGroup,
        items: dialMarkers.filter((m) => OUTER_HYPERBOLA_PLANET_IDS.has(m.id)),
        angleDegOf: (m) => m.lon,
        rTickIn: UPPER_HYPERBOLA_DIAL_OUTER_R + 0.02,
        rTickOut: UPPER_HYPERBOLA_DIAL_OUTER_R + 0.12,
        rBadge: UPPER_HYPERBOLA_DIAL_OUTER_R + 0.3,
        y: upperDialY + 0.018,
        scale: 0.86,
        minSepDeg: 4.4,
        withBadges: true,
      });
    }

    // Wypalenie górnej tarczy na płaski kołnierz ⊥ osi wiru i osadzenie na wysokości górowania MC:
    bakeEclipticDialOntoFlange(upperHyperbolaDialGroup, mapUpperFlange);
    upperHyperbolaDialGroup.position.copy(extFrame.observerAxisUnit).multiplyScalar(MC_PIN_TOP);

    // Ażurowy Dolny Pierścień Dołowania IC na płaskim dolnym kołnierzu hiperboli (−20,91):
    const lowerHyperbolaGroup = new THREE.Group();
    astrolabeGroup.add(lowerHyperbolaGroup);

    const rIcIn = UPPER_HYPERBOLA_DIAL_INNER_R;
    const rIcOut = UPPER_HYPERBOLA_DIAL_INNER_R + 0.56;
    const icInPts: THREE.Vector3[] = [];
    const icOutPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 144; i++) {
      const a = (i / 144) * Math.PI * 2;
      icInPts.push(ccwVecXZ(rIcIn, a, 0));
      icOutPts.push(ccwVecXZ(rIcOut, a, 0));
    }
    const icDivCoords: number[] = [];
    for (let s = 0; s < 12; s++) {
      const bAng = getCCWAngle(s * 30);
      const p0 = ccwVecXZ(rIcIn, bAng, 0.004);
      const p1 = ccwVecXZ(rIcOut, bAng, 0.004);
      icDivCoords.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    }
    const icDivGeo = new THREE.BufferGeometry();
    icDivGeo.setAttribute('position', new THREE.Float32BufferAttribute(icDivCoords, 3));
    lowerHyperbolaGroup.add(
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(icInPts),
        new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.72, depthWrite: false })
      ),
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(icOutPts),
        new THREE.LineBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.56, depthWrite: false })
      ),
      new THREE.LineSegments(
        icDivGeo,
        new THREE.LineBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.65, depthWrite: false })
      )
    );
    // Etykiety efemerydalne wszystkich ciał na dolnym pierścieniu dołowania IC:
    if (showRingEphemerisLabels) {
      addRingEphemerisBadges({
        group: lowerHyperbolaGroup,
        items: dialMarkers,
        angleDegOf: (m) => m.lon,
        rTickIn: rIcIn - 0.02,
        rTickOut: rIcOut + 0.08,
        rBadge: rIcOut + 0.26,
        y: 0.012,
        scale: 0.8,
        minSepDeg: 4.6,
        withBadges: true,
      });
    }
    bakeEclipticDialOntoFlange(lowerHyperbolaGroup, mapLowerFlange);
    lowerHyperbolaGroup.position.copy(extFrame.observerAxisUnit).multiplyScalar(-icPinBottom);

    if (showOrbitRings) {
      const mcCollarAng = getTiltedCollarAngle(mcFloorDirXZ);
      const mcFlangeCenter = extFrame.observerAxisUnit.clone().multiplyScalar(MC_PIN_TOP);
      const flangeRim = (ang: number) =>
        extFrame
          .mapEclipticDialLocalToFlange(
            ccwVecXZ(UPPER_HYPERBOLA_DIAL_INNER_R * cam2UpperFlangeScale, ang, 0)
          )
          .add(mcFlangeCenter);
      for (const sAng of [mcCollarAng, mcCollarAng + Math.PI * 0.5]) {
        astrolabeGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([flangeRim(sAng + Math.PI), flangeRim(sAng)]),
            new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.26 })
          )
        );
      }
    }
  }

  // Opcjonalny pomiar osi spojrzenia i promienia obserwatora na dysku
  if (showAxisAngles && activeCameraPreset !== '2') {
    const fmtPl = (val: number, digits = 2) => val.toFixed(digits).replace('.', ',');
    const obsPivot = new THREE.Vector3(obsWorldPos.x, obsWorldPos.y + 0.018, obsWorldPos.z);
    const vertTop = obsPivot.clone().addScaledVector(extFrame.observerAxisUnit, 8.5);
    const vertLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([obsPivot, vertTop]),
      new THREE.LineDashedMaterial({
        color: 0x7dd3fc,
        dashSize: 0.24,
        gapSize: 0.18,
        transparent: true,
        opacity: 0.78,
      })
    );
    vertLine.computeLineDistances();
    astrolabeGroup.add(vertLine);

    const centerDiskPt = new THREE.Vector3(
      diskCenterXZ.x,
      getDiskSurfaceY(0.12) + 0.018,
      diskCenterXZ.z
    );
    const radDir = poleToGpsDirXZ.clone().normalize();
    const diskRayEndPt = obsPivot.clone().addScaledVector(radDir, 2.2);
    astrolabeGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([centerDiskPt, diskRayEndPt]),
        new THREE.LineBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.78 })
      )
    );

    if (showPlanetLabels && observerR > 0.08) {
      const colatDeg = 90 - clampedLat;
      const distKm = Math.round((observerR / R_DISK) * GLEASON_MAX_RADIUS_KM);
      const distBadge = createCompactNameSprite(
        `${fmtPl(colatDeg, 1)}° (${distKm.toLocaleString('pl-PL')} km)`,
        '#fdba74'
      );
      distBadge.position.copy(centerDiskPt).lerp(obsPivot, 0.5).add(new THREE.Vector3(0, -0.34, 0));
      distBadge.scale.multiplyScalar(0.72);
      astrolabeGroup.add(distBadge);
    }
  }

  // =========================================================================
  // 4. HIERARCHIA ZNACZNIKÓW STOPNI: RA NA PŁASKIM KOLE 1, VX NA KOLE 2, PEŁNY ODCZYT NA KOLE 3
  // =========================================================================
  if (showHouseDegreeDial) {
    const dispHorLons = dialMarkers.map((m) => m.lon);
    if (showPlanetLabels && dispHorLons.length > 1) {
      repelCircularDegrees(dispHorLons, 2.6);
    }

    const horDialY = HOROSCOPE_PLANE_Y + 0.01;
    for (let idx = 0; idx < dialMarkers.length; idx++) {
      const item = dialMarkers[idx];
      const isSel = Boolean(item.selectableId && selectedPlanetId === item.selectableId);
      const trueAng = getCCWAngle(item.lon);
      const eqRaAng = getCCWAngle(item.id === 'MC' ? extFrame.ramcDeg : item.ra);
      const lineMat = new THREE.LineBasicMaterial({
        color: isSel ? 0xffffff : new THREE.Color(item.color),
        transparent: true,
        opacity: 0.94,
      });

      // Na płaskim Kole 1 (y = 0) rysujemy rzut równikowy RA ciał głównych oraz osi południka/horyzontu
      // (pełny zestaw kresek i etykiet efemerydalnych dokłada addRingEphemerisBadges poniżej pętli):
      if (renderInnerRings && !showRingEphemerisLabels && (['Sun', 'Moon', 'Asc', 'DC', 'MC', 'IC'].includes(item.id) || isSel)) {
        flatLimbusGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              ccwVecXZ(GYRO_RING1_INNER_R - 0.03, eqRaAng, 0.012),
              ccwVecXZ(GYRO_RING1_OUTER_R + 0.05, eqRaAng, 0.012),
            ]),
            lineMat
          )
        );
      }

      // Na Kole 2 (13,78, powłoka Werteksu) — bez etykiet rysujemy wyłącznie dedykowaną oś VX–AVX
      // (z etykietami pełny zestaw dokłada addRingEphemerisBadges poniżej pętli):
      if (renderInnerRings && !showRingEphemerisLabels && (item.id === 'Vertex' || item.id === 'AntiVertex')) {
        zodiacRingGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              ccwVecXZ(GYRO_RING2_INNER_R - 0.04, trueAng, horDialY),
              ccwVecXZ(GYRO_RING2_OUTER_R + 0.1, trueAng, horDialY),
            ]),
            lineMat
          )
        );

        if (showPlanetLabels && activeCameraPreset !== '2') {
          const r2Anchor = ccwVecXZ(GYRO_RING2_OUTER_R + 0.28, trueAng, horDialY + 0.026);
          const r2Badge = createRadialHouseDegreeBadge(
            item.id,
            item.symbol,
            item.degStr,
            item.color,
            item.isRetro,
            isSel,
            1.02,
            r2Anchor,
            trueAng,
            maxAnisotropy
          );
          zodiacRingGroup.add(r2Badge);
          if (item.selectableId) clickablePlanets.push({ id: item.selectableId, mesh: r2Badge });
        }
      }

      // Na głównym Kole 3 (24,225) rysujemy pełny odczyt wszystkich planet i trzech osi:
      if (showZodiacRing) {
        const horTickStart = ccwVecXZ(zInnerRadius - 0.04, trueAng, horDialY);
        const horTickEnd = ccwVecXZ(zOuterRadius + 0.14, trueAng, horDialY);
        zodiacRingGroup.add(
          new THREE.Line(new THREE.BufferGeometry().setFromPoints([horTickStart, horTickEnd]), lineMat)
        );

        if (showPlanetLabels) {
          const dispHorAng = getCCWAngle(dispHorLons[idx]);
          const rHorBadgeStart = zOuterRadius + 0.3;
          const horLeaderEnd = ccwVecXZ(rHorBadgeStart - 0.04, dispHorAng, horDialY + 0.012);
          const horBadgeAnchor = ccwVecXZ(rHorBadgeStart, dispHorAng, horDialY + 0.032);

          zodiacRingGroup.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints([horTickEnd, horLeaderEnd]),
              new THREE.LineBasicMaterial({
                color: new THREE.Color(item.color),
                transparent: true,
                opacity: isSel ? 0.92 : 0.65,
              })
            )
          );

          const horMarkerMesh = createRadialHouseDegreeBadge(
            item.id,
            item.symbol,
            item.degStr,
            item.color,
            item.isRetro,
            isSel,
            1.24,
            horBadgeAnchor,
            dispHorAng,
            maxAnisotropy
          );
          zodiacRingGroup.add(horMarkerMesh);
          if (item.selectableId) {
            clickablePlanets.push({ id: item.selectableId, mesh: horMarkerMesh });
          }
        }
      }
    }

    // Etykiety efemerydalne na Kole 1 (płaski limbus RA — kreska w rektascensji, plakietka z długością ekliptyczną)
    // oraz na Kole 2 (powłoka Werteksu, nachylenie ekliptyki):
    if (showRingEphemerisLabels && renderInnerRings) {
      addRingEphemerisBadges({
        group: flatLimbusGroup,
        items: dialMarkers,
        angleDegOf: (m) => (m.id === 'MC' ? extFrame.ramcDeg : m.ra),
        rTickIn: GYRO_RING1_INNER_R - 0.03,
        rTickOut: GYRO_RING1_OUTER_R + 0.06,
        rBadge: GYRO_RING1_OUTER_R + 0.26,
        y: 0.012,
        scale: 0.8,
        minSepDeg: 4.4,
        withBadges: true,
      });
      addRingEphemerisBadges({
        group: zodiacRingGroup,
        items: dialMarkers,
        angleDegOf: (m) => m.lon,
        rTickIn: GYRO_RING2_INNER_R - 0.04,
        rTickOut: GYRO_RING2_OUTER_R + 0.1,
        rBadge: GYRO_RING2_OUTER_R + 0.3,
        y: horDialY,
        scale: 0.9,
        minSepDeg: 3.3,
        withBadges: true,
      });
    }
  }

  // =========================================================================
  // 5. TRZY BRYŁY Z WĘDRUJĄCYMI PRZEGUBAMI, KOTWICAMI DO GPS ORAZ WRZECIONEM 12 DOMÓW
  // =========================================================================
  const vxPosEntry = positions.find((p) => p.id === 'Vertex');
  mountOrthogonalAxesAndPersonalZenith3D({
    zodiacRingGroup,
    astrolabeGroup,
    frame: extFrame,
    vxLonDeg: vxPosEntry?.lon ?? 0,
    hasVertex: Boolean(vxPosEntry),
    cusps,
    selectedPlanetId,
    activeCameraPreset,
    showMainAxes,
    showHouseLunes,
    showSpindleShell,
    showZodiacRing,
    showHouseDegreeDial,
    showPlanetLabels,
    showMilkyWayRing,
    activeM3Cfg,
    phase0,
    maxAnisotropy,
    formatZodiacDegMin,
  });
}
