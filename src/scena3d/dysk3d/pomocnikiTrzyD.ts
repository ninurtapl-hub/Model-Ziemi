import * as THREE from 'three';
import {
  evalPurpleChaliceToHyperbolaArch,
  evalUpperPurpleHyperbolaChaliceRadius,
} from '../../narzedzia/wysokosciLeja';
import {
  ERGO3_CONFIG,
  M3Config,
  M3_CONFIG,
  evalDeformedInnerSpindlePointLocal,
  evalOuterErgospherePointLocal,
  evalOuterKerrPointLocal,
  sampleOuterErgosphereReuleauxOpening,
} from '../../narzedzia/odwzorowanieTrojdzielneKerra';

const compactNameTextureCache = new Map<string, { texture: THREE.Texture; aspect: number }>();
const lunarPhaseDiscCache = new Map<number, THREE.CanvasTexture>();
const badgeTextureCache = new Map<string, THREE.CanvasTexture>();

export function ccwVecXZ(radius: number, angleRad: number, y = 0): THREE.Vector3 {
  return new THREE.Vector3(radius * Math.cos(angleRad), y, -radius * Math.sin(angleRad));
}

export interface HornTorusAssemblyOptions {
  majorR: number;
  tubeRX: number;
  tubeRY?: number;
  arcRad?: number;
  uSegs?: number;
  vSegs?: number;
  meridianCount: number;
  parallelCount: number;
  shellColor: number;
  gridColor: number;
  coreColor: number;
  cutRingColor?: number;
  shellOpacity: number;
  gridOpacity: number;
  renderOrderBase?: number;
  showShell?: boolean;
  shellMaterialMode?: 'physical' | 'basic';
  coreStyle?: 'tube' | 'line' | 'none';
  showCutCaps?: boolean;
  centerXZ?: THREE.Vector3;
  rotY?: number;
  vLineSteps?: number;
  uLineStepsFull?: number;
}

/**
 * Wspólny generator siatki południkowo-równoleżnikowej, powłoki i rdzenia Torusa Rogowego
 * z obsługą przekroju eliptycznego (tubeRX, tubeRY), półprzekroju 180° oraz trybu lekkiego i PBR.
 */
export function buildHornTorusAssembly(options: HornTorusAssemblyOptions): THREE.Group {
  const {
    majorR,
    tubeRX,
    tubeRY = tubeRX,
    arcRad = Math.PI * 2,
    uSegs = 88,
    vSegs = 52,
    meridianCount,
    parallelCount,
    shellColor,
    gridColor,
    coreColor,
    cutRingColor = coreColor,
    shellOpacity,
    gridOpacity,
    renderOrderBase,
    showShell = true,
    shellMaterialMode = 'physical',
    coreStyle = 'tube',
    showCutCaps = false,
    centerXZ,
    rotY,
    vLineSteps = 72,
    uLineStepsFull = 120,
  } = options;

  const group = new THREE.Group();
  if (centerXZ) {
    group.position.set(centerXZ.x, 0, centerXZ.z);
  }
  if (rotY !== undefined) {
    group.rotation.y = rotY;
  }

  // 1. Powierzchnia płaszcza torusa z analitycznymi normalnymi eliptycznymi
  if (showShell) {
    const vertCount = (uSegs + 1) * (vSegs + 1);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    let ptr = 0;
    let uvPtr = 0;
    for (let iu = 0; iu <= uSegs; iu++) {
      const uFrac = iu / uSegs;
      const u = uFrac * arcRad;
      const cosU = Math.cos(u);
      const sinU = Math.sin(u);

      for (let iv = 0; iv <= vSegs; iv++) {
        const vFrac = iv / vSegs;
        const v = vFrac * Math.PI * 2;
        const cosV = Math.cos(v);
        const sinV = Math.sin(v);

        const rHoriz = majorR + tubeRX * cosV;
        positions[ptr] = rHoriz * cosU;
        positions[ptr + 1] = tubeRY * sinV;
        positions[ptr + 2] = -rHoriz * sinU;

        const nr = tubeRY * cosV;
        const ny = tubeRX * sinV;
        const nInv = 1 / Math.max(1e-6, Math.hypot(nr, ny));
        normals[ptr] = nr * nInv * cosU;
        normals[ptr + 1] = ny * nInv;
        normals[ptr + 2] = -nr * nInv * sinU;

        uvs[uvPtr] = uFrac;
        uvs[uvPtr + 1] = vFrac;

        ptr += 3;
        uvPtr += 2;
      }
    }

    for (let iu = 0; iu < uSegs; iu++) {
      for (let iv = 0; iv < vSegs; iv++) {
        const a = iu * (vSegs + 1) + iv;
        const b = (iu + 1) * (vSegs + 1) + iv;
        const c = (iu + 1) * (vSegs + 1) + (iv + 1);
        const d = iu * (vSegs + 1) + (iv + 1);
        indices.push(a, d, b, b, d, c);
      }
    }

    const surfGeo = new THREE.BufferGeometry();
    surfGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    surfGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    surfGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    surfGeo.setIndex(indices);

    const surfMat =
      shellMaterialMode === 'basic'
        ? new THREE.MeshBasicMaterial({
            color: shellColor,
            transparent: true,
            opacity: shellOpacity,
            side: THREE.DoubleSide,
            depthWrite: false,
          })
        : new THREE.MeshPhysicalMaterial({
            color: shellColor,
            emissive: shellColor,
            emissiveIntensity: 0.14,
            roughness: 0.24,
            metalness: 0.12,
            clearcoat: 0.65,
            clearcoatRoughness: 0.2,
            transparent: true,
            opacity: shellOpacity,
            side: THREE.DoubleSide,
            depthWrite: false,
          });

    const surfMesh = new THREE.Mesh(surfGeo, surfMat);
    if (renderOrderBase !== undefined) {
      surfMesh.renderOrder = renderOrderBase;
    }
    group.add(surfMesh);
  }

  // 2. Czworokątna siatka południków i równoleżników (bez przekątnych trójkątów)
  const lineCoords: number[] = [];
  const isFullCircle = arcRad >= Math.PI * 2 - 1e-4;
  const effMeridians = isFullCircle ? meridianCount : Math.max(8, Math.round(meridianCount * 0.5));
  const mLoops = isFullCircle ? effMeridians : effMeridians + 1;

  for (let m = 0; m < mLoops; m++) {
    const u = (m / effMeridians) * arcRad;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let s = 0; s < vLineSteps; s++) {
      const v0 = (s / vLineSteps) * Math.PI * 2;
      const v1 = ((s + 1) / vLineSteps) * Math.PI * 2;
      const r0 = majorR + tubeRX * Math.cos(v0);
      const r1 = majorR + tubeRX * Math.cos(v1);
      lineCoords.push(
        r0 * cosU,
        tubeRY * Math.sin(v0),
        -r0 * sinU,
        r1 * cosU,
        tubeRY * Math.sin(v1),
        -r1 * sinU
      );
    }
  }

  const uLineSteps = isFullCircle ? uLineStepsFull : 64;
  for (let p = 0; p < parallelCount; p++) {
    const v = (p / parallelCount) * Math.PI * 2;
    const rHoriz = majorR + tubeRX * Math.cos(v);
    if (rHoriz < 0.03) continue;
    const y = tubeRY * Math.sin(v);
    for (let s = 0; s < uLineSteps; s++) {
      const u0 = (s / uLineSteps) * arcRad;
      const u1 = ((s + 1) / uLineSteps) * arcRad;
      lineCoords.push(
        rHoriz * Math.cos(u0),
        y,
        -rHoriz * Math.sin(u0),
        rHoriz * Math.cos(u1),
        y,
        -rHoriz * Math.sin(u1)
      );
    }
  }

  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineCoords, 3));
  const gridLines = new THREE.LineSegments(
    gridGeo,
    new THREE.LineBasicMaterial({
      color: gridColor,
      transparent: true,
      opacity: gridOpacity,
      depthWrite: false,
    })
  );
  if (renderOrderBase !== undefined) {
    gridLines.renderOrder = renderOrderBase + 1;
  }
  group.add(gridLines);

  // 3. Opcjonalny rdzeń rury torusa na promieniu majorR
  if (coreStyle !== 'none') {
    const coreSteps = isFullCircle ? (coreStyle === 'line' ? 128 : 144) : 80;
    const corePts: THREE.Vector3[] = [];
    for (let s = 0; s <= coreSteps; s++) {
      corePts.push(ccwVecXZ(majorR, (s / coreSteps) * arcRad, 0));
    }

    if (coreStyle === 'line') {
      const coreLine = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(corePts),
        new THREE.LineBasicMaterial({ color: coreColor, transparent: true, opacity: 0.72 })
      );
      if (renderOrderBase !== undefined) {
        coreLine.renderOrder = renderOrderBase + 2;
      }
      group.add(coreLine);
    } else {
      const coreCurve = new THREE.CatmullRomCurve3(corePts, isFullCircle);
      const coreTube = new THREE.Mesh(
        new THREE.TubeGeometry(
          coreCurve,
          coreSteps,
          Math.max(0.028, tubeRX * 0.0065),
          10,
          isFullCircle
        ),
        new THREE.MeshStandardMaterial({
          color: coreColor,
          emissive: coreColor,
          emissiveIntensity: 0.7,
          roughness: 0.3,
          metalness: 0.2,
        })
      );
      if (renderOrderBase !== undefined) {
        coreTube.renderOrder = renderOrderBase + 2;
      }
      group.add(coreTube);
    }
  }

  // 4. Pierścienie przekroju na obu końcach rozciętego półtorusa (180°)
  if (showCutCaps && !isFullCircle) {
    const baseOrder = renderOrderBase ?? 0;
    const cutAngles = [0, arcRad];
    cutAngles.forEach((uCut) => {
      const cosU = Math.cos(uCut);
      const sinU = Math.sin(uCut);
      const ringPts: THREE.Vector3[] = [];
      const rSteps = 96;
      for (let k = 0; k <= rSteps; k++) {
        const v = (k / rSteps) * Math.PI * 2;
        const rH = majorR + tubeRX * Math.cos(v);
        ringPts.push(new THREE.Vector3(rH * cosU, tubeRY * Math.sin(v), -rH * sinU));
      }
      const cutCurve = new THREE.CatmullRomCurve3(ringPts, true);
      const cutRadius = Math.max(0.042, tubeRX * 0.0095);
      const cutMesh = new THREE.Mesh(
        new THREE.TubeGeometry(cutCurve, 96, cutRadius, 12, true),
        new THREE.MeshStandardMaterial({
          color: cutRingColor,
          emissive: cutRingColor,
          emissiveIntensity: 0.95,
          roughness: 0.2,
          metalness: 0.25,
        })
      );
      cutMesh.renderOrder = baseOrder + 4;
      group.add(cutMesh);

      const capDisc = new THREE.Mesh(
        new THREE.CircleGeometry(1, 72),
        new THREE.MeshBasicMaterial({
          color: cutRingColor,
          transparent: true,
          opacity: 0.09,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      capDisc.scale.set(tubeRX, tubeRY, 1);
      capDisc.rotation.y = uCut;
      capDisc.position.set(majorR * cosU, 0, -majorR * sinU);
      capDisc.renderOrder = baseOrder + 3;
      group.add(capDisc);
    });
  }

  return group;
}

export interface DielectricSpindleAssemblyOptions {
  spindleMajorR: number;
  spindleTubeR: number;
  equatorR: number;
  throatR: number;
  hornHalfY: number;
  canopyTopY: number;
  neckY?: number;
  flareExp?: number;
  openEyeR?: number;
  arcRad?: number;
  meridianCount?: number;
  parallelCount?: number;
  canopyStrandPairs?: number;
  shellColor?: number;
  spindleGridColor?: number;
  canopyColor?: number;
  vortexColor?: number;
  shellOpacity?: number;
  gridOpacity?: number;
  canopyOpacity?: number;
  showShell?: boolean;
  showCanopy?: boolean;
  showInnerVortex?: boolean;
  showCutCaps?: boolean;
  showPolarisLabel?: boolean;
  centerXZ?: THREE.Vector3;
  rotY?: number;
}

/**
 * Buduje współosiowe z Otwartym Okiem Bieguna Północnego Wrzeciono Dielektryczne oraz Kielich Planetarny:
 * 1) zewnętrzną powłokę przechodzącą w sposób ciągły od krawędzi dysku Ziemi (8,50 przy wysokości 0),
 *    przez zacisk gardzieli Pasa Planetoid i Ceres (±15,00, promień 1,107), aż po rozchylony kielich
 *    planet zewnętrznych (±15,00 -> ±20,40, promień 1,107 -> 8,50),
 * 2) wewnętrzny stożek ogniskowy samoprzecięcia prowadzący z gardzieli (±15,00) do obu osiowych gwiazd
 *    biegunowych: Gwiazdy Polarnej (+15,79) oraz Polaris Australis (-15,79),
 * 3) wewnętrzny hiperboloidalny lej przeciwprzestrzeni wchodzący w Otwarte Oko Północy (±4,25 -> 0),
 * 4) plecioną membranę hiperboloidalną na ścianie kielicha planetarnego (±15,00 -> ±20,40),
 * 5) oś biegunową oraz symetryczne znaczniki gwiazdowe i polskie etykiety obu gwiazd biegunowych.
 */
export function buildDielectricSpindleAssembly(
  options: DielectricSpindleAssemblyOptions
): THREE.Group {
  const {
    spindleMajorR,
    spindleTubeR,
    equatorR,
    throatR,
    hornHalfY,
    canopyTopY,
    openEyeR = 0.145,
    arcRad = Math.PI * 2,
    meridianCount = 16,
    parallelCount = 10,
    canopyStrandPairs = 16,
    shellColor = 0xa78bfa,
    spindleGridColor = 0xc4b5fd,
    canopyColor = 0x7dd3fc,
    vortexColor = 0x67e8f9,
    shellOpacity = 0.055,
    gridOpacity = 0.3,
    canopyOpacity = 0.24,
    showShell = false,
    showCanopy = true,
    showInnerVortex = true,
    showCutCaps = false,
    showPolarisLabel = true,
    centerXZ,
    rotY,
  } = options;

  const group = new THREE.Group();
  if (centerXZ) {
    group.position.set(centerXZ.x, 0, centerXZ.z);
  }
  if (rotY !== undefined) {
    group.rotation.y = rotY;
  }

  const apexY = Math.sqrt(
    Math.max(0.25, spindleTubeR * spindleTubeR - spindleMajorR * spindleMajorR)
  );
  const resolvedNeckY =
    options.neckY ??
    Math.sqrt(
      Math.max(
        0.25,
        spindleTubeR * spindleTubeR - (spindleMajorR + throatR) * (spindleMajorR + throatR)
      )
    );
  const flareExp = options.flareExp ?? 1.55;
  const hasFlaringCanopy = showCanopy && canopyTopY > resolvedNeckY + 0.3;
  const topBoundY = hasFlaringCanopy ? canopyTopY : resolvedNeckY;
  const flareSpanY = Math.max(0.5, canopyTopY - resolvedNeckY);

  // Ciągły profil zewnętrznej ściany wrzeciona i kielicha planetarnego (-topBoundY .. +topBoundY)
  const evalContinuousEnvelopeR = (y: number): number => {
    const absY = Math.abs(y);
    if (absY <= resolvedNeckY) {
      return Math.max(
        throatR,
        Math.sqrt(Math.max(0, spindleTubeR * spindleTubeR - absY * absY)) - spindleMajorR
      );
    }
    const u = THREE.MathUtils.clamp((absY - resolvedNeckY) / flareSpanY, 0, 1.35);
    return throatR + Math.pow(u, flareExp) * Math.max(0, equatorR - throatR);
  };

  const evalContinuousEnvelopeDrDy = (y: number): number => {
    const absY = Math.abs(y);
    const sign = y >= 0 ? 1 : -1;
    if (absY <= resolvedNeckY) {
      return -y / Math.max(0.15, Math.sqrt(Math.max(0.02, spindleTubeR * spindleTubeR - absY * absY)));
    }
    const u = THREE.MathUtils.clamp((absY - resolvedNeckY) / flareSpanY, 1e-4, 1.35);
    return (
      sign *
      ((flareExp * Math.pow(u, flareExp - 1) * Math.max(0, equatorR - throatR)) / flareSpanY)
    );
  };

  // Wewnętrzny stożek samoprzecięcia ognisk gwiazd biegunowych (±15,00 -> ±15,79, promień 1,107 -> 0)
  const evalInnerFocusR = (y: number): number =>
    Math.max(0, Math.sqrt(Math.max(0, spindleTubeR * spindleTubeR - y * y)) - spindleMajorR);

  const isFullCircle = arcRad >= Math.PI * 2 - 1e-4;

  // 1. Opcjonalna półprzezroczysta błona ciągłego wrzeciona i kielicha (-topBoundY .. +topBoundY)
  if (showShell) {
    const uSegs = isFullCircle ? 72 : 40;
    const ySegs = 64;
    const vertCount = (uSegs + 1) * (ySegs + 1);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const indices: number[] = [];

    let ptr = 0;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = (iu / uSegs) * arcRad;
      const cosU = Math.cos(u);
      const sinU = Math.sin(u);
      for (let iy = 0; iy <= ySegs; iy++) {
        const yFrac = iy / ySegs;
        const y = -topBoundY + yFrac * 2 * topBoundY;
        const rH = evalContinuousEnvelopeR(y);
        positions[ptr] = rH * cosU;
        positions[ptr + 1] = y;
        positions[ptr + 2] = -rH * sinU;

        const drDy = evalContinuousEnvelopeDrDy(y);
        const nr = 1;
        const ny = -drDy;
        const inv = 1 / Math.hypot(nr, ny);
        normals[ptr] = nr * inv * cosU;
        normals[ptr + 1] = ny * inv;
        normals[ptr + 2] = -nr * inv * sinU;
        ptr += 3;
      }
    }

    for (let iu = 0; iu < uSegs; iu++) {
      for (let iy = 0; iy < ySegs; iy++) {
        const a = iu * (ySegs + 1) + iy;
        const b = (iu + 1) * (ySegs + 1) + iy;
        const c = (iu + 1) * (ySegs + 1) + (iy + 1);
        const d = iu * (ySegs + 1) + (iy + 1);
        indices.push(a, d, b, b, d, c);
      }
    }

    const shellGeo = new THREE.BufferGeometry();
    shellGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    shellGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    shellGeo.setIndex(indices);

    group.add(
      new THREE.Mesh(
        shellGeo,
        new THREE.MeshBasicMaterial({
          color: shellColor,
          transparent: true,
          opacity: shellOpacity,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
  }

  // 2. Czysta siatka południków i równoleżników ciągłego wrzeciona oraz kielicha
  const spindleLineCoords: number[] = [];
  const effMeridians = isFullCircle ? meridianCount : Math.max(6, Math.round(meridianCount * 0.5));
  const mLoops = isFullCircle ? effMeridians : effMeridians + 1;
  const ySteps = 72;

  for (let m = 0; m < mLoops; m++) {
    const u = (m / effMeridians) * arcRad;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let s = 0; s < ySteps; s++) {
      const y0 = -topBoundY + (s / ySteps) * 2 * topBoundY;
      const y1 = -topBoundY + ((s + 1) / ySteps) * 2 * topBoundY;
      const r0 = evalContinuousEnvelopeR(y0);
      const r1 = evalContinuousEnvelopeR(y1);
      spindleLineCoords.push(
        r0 * cosU,
        y0,
        -r0 * sinU,
        r1 * cosU,
        y1,
        -r1 * sinU
      );
    }
  }

  const uRingSteps = isFullCircle ? 96 : 56;
  const totalParallels = hasFlaringCanopy ? parallelCount + 4 : parallelCount;
  for (let p = 1; p <= totalParallels; p++) {
    const frac = p / (totalParallels + 1);
    const y = -topBoundY + frac * 2 * topBoundY;
    const rH = evalContinuousEnvelopeR(y);
    if (rH < 0.08) continue;
    for (let s = 0; s < uRingSteps; s++) {
      const u0 = (s / uRingSteps) * arcRad;
      const u1 = ((s + 1) / uRingSteps) * arcRad;
      spindleLineCoords.push(
        rH * Math.cos(u0),
        y,
        -rH * Math.sin(u0),
        rH * Math.cos(u1),
        y,
        -rH * Math.sin(u1)
      );
    }
  }

  const spindleGridGeo = new THREE.BufferGeometry();
  spindleGridGeo.setAttribute('position', new THREE.Float32BufferAttribute(spindleLineCoords, 3));
  group.add(
    new THREE.LineSegments(
      spindleGridGeo,
      new THREE.LineBasicMaterial({
        color: spindleGridColor,
        transparent: true,
        opacity: gridOpacity,
        depthWrite: false,
      })
    )
  );

  // 2a. Złote kołnierze przewężenia gardzieli (±resolvedNeckY = ±15,00, promień throatR = 1,107) — zacisk Pasa Planetoid wokół Ceres
  const throatCollarCoords: number[] = [];
  for (const signY of [1, -1]) {
    const yNeck = signY * resolvedNeckY;
    for (let s = 0; s < uRingSteps; s++) {
      const u0 = (s / uRingSteps) * arcRad;
      const u1 = ((s + 1) / uRingSteps) * arcRad;
      throatCollarCoords.push(
        throatR * Math.cos(u0),
        yNeck,
        -throatR * Math.sin(u0),
        throatR * Math.cos(u1),
        yNeck,
        -throatR * Math.sin(u1)
      );
    }
  }
  const throatCollarGeo = new THREE.BufferGeometry();
  throatCollarGeo.setAttribute('position', new THREE.Float32BufferAttribute(throatCollarCoords, 3));
  group.add(
    new THREE.LineSegments(
      throatCollarGeo,
      new THREE.LineBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: Math.min(0.88, gridOpacity * 2.15),
        depthWrite: false,
      })
    )
  );

  // 2b. Wewnętrzne południki stożka samoprzecięcia od kołnierza gardzieli (±15,00) do ognisk gwiazd biegunowych (±15,79)
  if (apexY > resolvedNeckY + 0.05) {
    const innerFocusCoords: number[] = [];
    const focusMeridians = isFullCircle ? 8 : 5;
    const focusLoops = isFullCircle ? focusMeridians : focusMeridians;
    const focusSteps = 10;
    for (const signY of [1, -1]) {
      for (let m = 0; m < focusLoops; m++) {
        const u = (m / (isFullCircle ? focusMeridians : Math.max(1, focusMeridians - 1))) * arcRad;
        const cosU = Math.cos(u);
        const sinU = Math.sin(u);
        for (let s = 0; s < focusSteps; s++) {
          const y0 = signY * (resolvedNeckY + (s / focusSteps) * (apexY - resolvedNeckY));
          const y1 = signY * (resolvedNeckY + ((s + 1) / focusSteps) * (apexY - resolvedNeckY));
          const r0 = evalInnerFocusR(y0);
          const r1 = evalInnerFocusR(y1);
          innerFocusCoords.push(
            r0 * cosU,
            y0,
            -r0 * sinU,
            r1 * cosU,
            y1,
            -r1 * sinU
          );
        }
      }
    }
    const innerFocusGeo = new THREE.BufferGeometry();
    innerFocusGeo.setAttribute('position', new THREE.Float32BufferAttribute(innerFocusCoords, 3));
    group.add(
      new THREE.LineSegments(
        innerFocusGeo,
        new THREE.LineBasicMaterial({
          color: 0xe9d5ff,
          transparent: true,
          opacity: Math.min(0.68, gridOpacity * 0.72),
          depthWrite: false,
        })
      )
    );
  }

  // 2c. Obrys przekroju w trybie półprzekroju 180°
  if (showCutCaps && !isFullCircle) {
    [0, arcRad].forEach((uCut) => {
      const cosU = Math.cos(uCut);
      const sinU = Math.sin(uCut);
      const outlinePts: THREE.Vector3[] = [];
      for (let s = 0; s <= 72; s++) {
        const y = -topBoundY + (s / 72) * 2 * topBoundY;
        const rH = evalContinuousEnvelopeR(y);
        outlinePts.push(new THREE.Vector3(rH * cosU, y, -rH * sinU));
      }
      group.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(outlinePts),
          new THREE.LineBasicMaterial({
            color: 0xe9d5ff,
            transparent: true,
            opacity: 0.85,
          })
        )
      );
    });
  }

  // 3. Wewnętrzny hiperboloidalny lej przeciwprzestrzeni (|y| <= hornHalfY = 4,25 -> Otwarte Oko Północy)
  if (showInnerVortex) {
    const vortexCoords: number[] = [];
    const vStrands = isFullCircle ? 12 : 7;
    const vSteps = 28;
    const twistTotal = 0.72; // skręt linii prądu dielektrycznego ku Otwartemu Oku
    for (const chirality of [-1, 1]) {
      for (let k = 0; k < vStrands; k++) {
        const baseU = (k / (isFullCircle ? vStrands : Math.max(1, vStrands - 1))) * arcRad;
        for (let s = 0; s < vSteps; s++) {
          const t0 = -1 + (s / vSteps) * 2;
          const t1 = -1 + ((s + 1) / vSteps) * 2;
          const y0 = t0 * hornHalfY;
          const y1 = t1 * hornHalfY;
          const r0 = Math.hypot(openEyeR, throatR * t0 * t0 * 0.92);
          const r1 = Math.hypot(openEyeR, throatR * t1 * t1 * 0.92);
          const u0 = baseU + chirality * twistTotal * (1 - Math.abs(t0));
          const u1 = baseU + chirality * twistTotal * (1 - Math.abs(t1));
          if (!isFullCircle && (u0 < -0.02 || u0 > arcRad + 0.02 || u1 < -0.02 || u1 > arcRad + 0.02)) {
            continue;
          }
          vortexCoords.push(
            r0 * Math.cos(u0),
            y0,
            -r0 * Math.sin(u0),
            r1 * Math.cos(u1),
            y1,
            -r1 * Math.sin(u1)
          );
        }
      }
    }
    if (vortexCoords.length > 0) {
      const vortexGeo = new THREE.BufferGeometry();
      vortexGeo.setAttribute('position', new THREE.Float32BufferAttribute(vortexCoords, 3));
      group.add(
        new THREE.LineSegments(
          vortexGeo,
          new THREE.LineBasicMaterial({
            color: vortexColor,
            transparent: true,
            opacity: gridOpacity * 0.85,
            depthWrite: false,
          })
        )
      );
    }
  }

  // 4. Pleciona membrana hiperboloidalna wychodząca ciągle z kołnierza gardzieli (±resolvedNeckY -> ±canopyTopY)
  if (hasFlaringCanopy) {
    const canopyCoords: number[] = [];
    const effPairs = isFullCircle
      ? canopyStrandPairs
      : Math.max(6, Math.round(canopyStrandPairs * 0.5));
    const cSteps = 24;
    const canopySpanY = canopyTopY - resolvedNeckY;
    const canopyTwist = 0.62;

    for (const signY of [1, -1]) {
      for (const chirality of [-1, 1]) {
        for (let k = 0; k < effPairs; k++) {
          const baseU = (k / (isFullCircle ? effPairs : Math.max(1, effPairs - 1))) * arcRad;
          for (let s = 0; s < cSteps; s++) {
            const f0 = s / cSteps;
            const f1 = (s + 1) / cSteps;
            const y0 = signY * (resolvedNeckY + canopySpanY * f0);
            const y1 = signY * (resolvedNeckY + canopySpanY * f1);
            const r0 = evalContinuousEnvelopeR(y0);
            const r1 = evalContinuousEnvelopeR(y1);
            const u0 = baseU + chirality * canopyTwist * f0;
            const u1 = baseU + chirality * canopyTwist * f1;
            if (!isFullCircle && (u0 < -0.02 || u0 > arcRad + 0.02 || u1 < -0.02 || u1 > arcRad + 0.02)) {
              continue;
            }
            canopyCoords.push(
              r0 * Math.cos(u0),
              y0,
              -r0 * Math.sin(u0),
              r1 * Math.cos(u1),
              y1,
              -r1 * Math.sin(u1)
            );
          }
        }
      }
    }

    if (canopyCoords.length > 0) {
      const canopyGeo = new THREE.BufferGeometry();
      canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(canopyCoords, 3));
      group.add(
        new THREE.LineSegments(
          canopyGeo,
          new THREE.LineBasicMaterial({
            color: canopyColor,
            transparent: true,
            opacity: canopyOpacity,
            depthWrite: false,
          })
        )
      );
    }
  }

  // 5. Centralna oś biegunowa wrzeciona oraz symetryczne znaczniki obu gwiazd biegunowych (+apexY i -apexY)
  const polarAxisLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -apexY, 0),
      new THREE.Vector3(0, apexY, 0),
    ]),
    new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  group.add(polarAxisLine);

  const makePoleStarCross = (yFocus: number, colorHex: number): THREE.LineSegments => {
    const starArm = 0.36;
    const starDiag = 0.2;
    const sign = yFocus >= 0 ? 1 : -1;
    const crossCoords = new Float32Array([
      -starArm, yFocus, 0, starArm, yFocus, 0,
      0, yFocus - sign * starArm * 1.15, 0, 0, yFocus + sign * starArm * 1.38, 0,
      0, yFocus, -starArm, 0, yFocus, starArm,
      -starDiag, yFocus - starDiag, -starDiag, starDiag, yFocus + starDiag, starDiag,
      -starDiag, yFocus + starDiag, starDiag, starDiag, yFocus - starDiag, -starDiag,
    ]);
    const crossGeo = new THREE.BufferGeometry();
    crossGeo.setAttribute('position', new THREE.BufferAttribute(crossCoords, 3));
    return new THREE.LineSegments(
      crossGeo,
      new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.96,
      })
    );
  };

  group.add(makePoleStarCross(apexY, 0xfef08a));
  group.add(makePoleStarCross(-apexY, 0xbae6fd));

  if (showPolarisLabel) {
    const northStarLbl = createCompactLabelSprite('★ Gwiazda Polarna (Polaris)', '#fef08a');
    northStarLbl.position.set(0, apexY + 0.64, 0);
    northStarLbl.scale.multiplyScalar(0.74);
    group.add(northStarLbl);

    const southStarLbl = createCompactLabelSprite(
      '★ Polaris Australis (Gwiazda Biegunowa Południowa)',
      '#bae6fd'
    );
    southStarLbl.position.set(0, -apexY - 0.64, 0);
    southStarLbl.scale.multiplyScalar(0.72);
    group.add(southStarLbl);
  }

  return group;
}

export interface OuterReturnTorusShellOptions {
  rimR: number;
  apexRimY: number;
  radialBulge?: number;
  arcRad?: number;
  meridianCount?: number;
  parallelCount?: number;
  shellColor?: number;
  gridColor?: number;
  cutRingColor?: number;
  shellOpacity?: number;
  gridOpacity?: number;
  showShell?: boolean;
  showCutCaps?: boolean;
  centerXZ?: THREE.Vector3;
  rotY?: number;
}

/**
 * Buduje współosiowy Płaszcz Powrotny Torusa spinający górny kołnierz kielicha planetarnego (+20,40, promień 8,50)
 * łukiem powrotnym przez zewnętrzny równik pola z dolnym kołnierzem leja (-20,40, promień 8,50) na osi dysku Ziemi.
 */
export function buildOuterReturnTorusShellAssembly(
  options: OuterReturnTorusShellOptions
): THREE.Group {
  const {
    rimR,
    apexRimY,
    radialBulge = 15.5,
    arcRad = Math.PI * 2,
    meridianCount = 20,
    parallelCount = 11,
    shellColor = 0xfbbf24,
    gridColor = 0xfcd34d,
    cutRingColor = 0xfef08a,
    shellOpacity = 0.045,
    gridOpacity = 0.24,
    showShell = false,
    showCutCaps = false,
    centerXZ,
    rotY,
  } = options;

  const group = new THREE.Group();
  if (centerXZ) {
    group.position.set(centerXZ.x, 0, centerXZ.z);
  }
  if (rotY !== undefined) {
    group.rotation.y = rotY;
  }

  const isFullCircle = arcRad >= Math.PI * 2 - 1e-4;

  if (showShell) {
    const uSegs = isFullCircle ? 72 : 40;
    const vSegs = 44;
    const vertCount = (uSegs + 1) * (vSegs + 1);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const indices: number[] = [];

    let ptr = 0;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = (iu / uSegs) * arcRad;
      const cosU = Math.cos(u);
      const sinU = Math.sin(u);
      for (let iv = 0; iv <= vSegs; iv++) {
        const v = -Math.PI * 0.5 + (iv / vSegs) * Math.PI;
        const cosV = Math.cos(v);
        const sinV = Math.sin(v);
        const rH = rimR + radialBulge * cosV;
        const y = apexRimY * sinV;

        positions[ptr] = rH * cosU;
        positions[ptr + 1] = y;
        positions[ptr + 2] = -rH * sinU;

        const nr = apexRimY * cosV;
        const ny = radialBulge * sinV;
        const inv = 1 / Math.max(1e-6, Math.hypot(nr, ny));
        normals[ptr] = nr * inv * cosU;
        normals[ptr + 1] = ny * inv;
        normals[ptr + 2] = -nr * inv * sinU;
        ptr += 3;
      }
    }

    for (let iu = 0; iu < uSegs; iu++) {
      for (let iv = 0; iv < vSegs; iv++) {
        const a = iu * (vSegs + 1) + iv;
        const b = (iu + 1) * (vSegs + 1) + iv;
        const c = (iu + 1) * (vSegs + 1) + (iv + 1);
        const d = iu * (vSegs + 1) + (iv + 1);
        indices.push(a, d, b, b, d, c);
      }
    }

    const shellGeo = new THREE.BufferGeometry();
    shellGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    shellGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    shellGeo.setIndex(indices);

    group.add(
      new THREE.Mesh(
        shellGeo,
        new THREE.MeshBasicMaterial({
          color: shellColor,
          transparent: true,
          opacity: shellOpacity,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
  }

  const lineCoords: number[] = [];
  const effMeridians = isFullCircle ? meridianCount : Math.max(8, Math.round(meridianCount * 0.5));
  const mLoops = isFullCircle ? effMeridians : effMeridians + 1;
  const vSteps = 48;

  for (let m = 0; m < mLoops; m++) {
    const u = (m / effMeridians) * arcRad;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let s = 0; s < vSteps; s++) {
      const v0 = -Math.PI * 0.5 + (s / vSteps) * Math.PI;
      const v1 = -Math.PI * 0.5 + ((s + 1) / vSteps) * Math.PI;
      const r0 = rimR + radialBulge * Math.cos(v0);
      const r1 = rimR + radialBulge * Math.cos(v1);
      lineCoords.push(
        r0 * cosU,
        apexRimY * Math.sin(v0),
        -r0 * sinU,
        r1 * cosU,
        apexRimY * Math.sin(v1),
        -r1 * sinU
      );
    }
  }

  const uSteps = isFullCircle ? 96 : 56;
  for (let p = 0; p <= parallelCount; p++) {
    const v = -Math.PI * 0.5 + (p / parallelCount) * Math.PI;
    const rH = rimR + radialBulge * Math.cos(v);
    const y = apexRimY * Math.sin(v);
    for (let s = 0; s < uSteps; s++) {
      const u0 = (s / uSteps) * arcRad;
      const u1 = ((s + 1) / uSteps) * arcRad;
      lineCoords.push(
        rH * Math.cos(u0),
        y,
        -rH * Math.sin(u0),
        rH * Math.cos(u1),
        y,
        -rH * Math.sin(u1)
      );
    }
  }

  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineCoords, 3));
  group.add(
    new THREE.LineSegments(
      gridGeo,
      new THREE.LineBasicMaterial({
        color: gridColor,
        transparent: true,
        opacity: gridOpacity,
        depthWrite: false,
      })
    )
  );

  if (showCutCaps && !isFullCircle) {
    [0, arcRad].forEach((uCut) => {
      const cosU = Math.cos(uCut);
      const sinU = Math.sin(uCut);
      const arcPts: THREE.Vector3[] = [];
      for (let s = 0; s <= 56; s++) {
        const v = -Math.PI * 0.5 + (s / 56) * Math.PI;
        const rH = rimR + radialBulge * Math.cos(v);
        arcPts.push(new THREE.Vector3(rH * cosU, apexRimY * Math.sin(v), -rH * sinU));
      }
      group.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(arcPts),
          new THREE.LineBasicMaterial({
            color: cutRingColor,
            transparent: true,
            opacity: 0.85,
          })
        )
      );
    });
  }

  return group;
}

/**
 * Analityczna parametryzacja krzywej podparcia Minkowskiego o stałej szerokości z modułem m = 3:
 * h(θ) = r₀ [1 + κ cos 3(θ - φ)] w płaszczyźnie XZ (θ rosnące CCW od +X).
 */
export function evalTrilobeSupportPointXZ(
  baseRadius: number,
  thetaCCW: number,
  phaseCCW: number,
  kappa: number
): { x: number; z: number; nx: number; nz: number } {
  const thRel = thetaCCW - phaseCCW;
  const h = baseRadius * (1 + kappa * Math.cos(3 * thRel));
  const dh = -3 * baseRadius * kappa * Math.sin(3 * thRel);
  const c = Math.cos(thetaCCW);
  const s = Math.sin(thetaCCW);
  return {
    x: h * c - dh * s,
    z: -(h * s + dh * c),
    nx: c,
    nz: -s,
  };
}

export interface KerrTrilobeToroidOptions {
  centerXZ?: THREE.Vector3;
  diskCenterXZ?: THREE.Vector3;
  tiltQuat?: THREE.Quaternion;
  equatorR: number;
  throatR: number;
  neckY: number;
  canopyTopY: number;
  polarisApexY: number;
  flareExp: number;
  openEyeR: number;
  spindleMajorR: number;
  spindleTubeR: number;
  kerrOuterEquatorR?: number;
  m3BaseConfig?: M3Config;
  kappaIn?: number;
  kappaOut?: number;
  kerrPhaseRad?: number;
  kerrHelicalTwistRad?: number;
  showDielectricSpindle?: boolean;
  showChaliceCanopy?: boolean;
  showKerrToroidBubble?: boolean;
  showShell?: boolean;
  showToroidalGrid?: boolean;
  showPolarisLabel?: boolean;
}

/**
 * Buduje czystą, dynamicznie pochylaną z obserwatorem strukturę wrzeciona i środkowej bańki:
 * 1) Wrzeciono (okrągłe φ lub trójdzielne Reuleaux m = 3 ze skrętem śrubowym S) + opcjonalny kielich,
 * 2) Środkowa bańka (okrągła lub trójpłatowa φ² styczna do Obręczy Horoskopu 24,225 z 3 wirami satelitarnymi co 120°).
 */
export function buildKerrTrilobeToroidAndSpindleAssembly(
  options: KerrTrilobeToroidOptions
): THREE.Group {
  const {
    centerXZ,
    diskCenterXZ,
    tiltQuat,
    equatorR,
    canopyTopY,
    flareExp,
    m3BaseConfig = M3_CONFIG,
    kappaIn = m3BaseConfig.kappaIn,
    kappaOut = m3BaseConfig.kappaOut,
    kerrPhaseRad = 0,
    kerrHelicalTwistRad = m3BaseConfig.helicalTwistRad ?? 0,
    showDielectricSpindle = true,
    showChaliceCanopy = false,
    showKerrToroidBubble = true,
    showShell = false,
    showToroidalGrid = false,
  } = options;
  void showShell;

  const group = new THREE.Group();
  if (centerXZ) {
    group.position.set(centerXZ.x, 0, centerXZ.z);
  }
  if (tiltQuat) {
    group.quaternion.copy(tiltQuat);
  }

  const cfg: M3Config = {
    ...m3BaseConfig,
    kappaIn,
    kappaOut,
    helicalTwistRad: kerrHelicalTwistRad,
  };
  const isTrilobeActive = Math.abs(cfg.kappaIn) > 1e-4 || Math.abs(cfg.kappaOut) > 1e-4;

  const addParallelLoop = (
    sampler: (t: number, psi: number) => THREE.Vector3,
    tVal: number,
    uSteps: number,
    colorHex: number,
    opacity: number
  ) => {
    const pts: THREE.Vector3[] = [];
    for (let iu = 0; iu < uSteps; iu++) {
      pts.push(sampler(tVal, (iu / uSteps) * Math.PI * 2));
    }
    group.add(
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity,
          depthWrite: false,
        })
      )
    );
  };

  // 1. WRZECIONO I KIELICH PLANET ZEWNĘTRZNYCH (bez mlecznych błon i bez gwiazd polarnych)
  if (showDielectricSpindle) {
    const sampleInner = (u: number, psi: number) =>
      evalDeformedInnerSpindlePointLocal(u, psi, tiltQuat, diskCenterXZ, kerrPhaseRad, cfg);

    // Obrys wrzeciona przy rancie Dysku Ziemi
    addParallelLoop(sampleInner, 0, 144, 0x38bdf8, isTrilobeActive ? 0.85 : 0.72);

    // Pełna siatka torusa wrzeciona wewnętrznego (zawsze w trybie trójdzielnym Reuleaux lub przy showToroidalGrid)
    if (showToroidalGrid || isTrilobeActive) {
      const innerGridCoords: number[] = [];
      const meridians = showToroidalGrid ? 24 : 18;
      const uSteps = 40;
      for (let m = 0; m < meridians; m++) {
        const psi = (m / meridians) * Math.PI * 2 + kerrPhaseRad;
        let prev = sampleInner(-1, psi);
        for (let s = 1; s <= uSteps; s++) {
          const u = -1 + (2 * s) / uSteps;
          const curr = sampleInner(u, psi);
          innerGridCoords.push(prev.x, prev.y, prev.z, curr.x, curr.y, curr.z);
          prev = curr;
        }
      }
      const parallelUs = showToroidalGrid
        ? [-0.82, -0.62, -0.42, -0.21, 0.21, 0.42, 0.62, 0.82]
        : [-0.72, -0.46, -0.22, 0.22, 0.46, 0.72];
      const ringSteps = 108;
      for (const uVal of parallelUs) {
        let prev = sampleInner(uVal, 0);
        for (let s = 1; s <= ringSteps; s++) {
          const psi = (s / ringSteps) * Math.PI * 2;
          const curr = sampleInner(uVal, psi);
          innerGridCoords.push(prev.x, prev.y, prev.z, curr.x, curr.y, curr.z);
          prev = curr;
        }
      }
      const innerGridGeo = new THREE.BufferGeometry();
      innerGridGeo.setAttribute('position', new THREE.Float32BufferAttribute(innerGridCoords, 3));
      group.add(
        new THREE.LineSegments(
          innerGridGeo,
          new THREE.LineBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: isTrilobeActive ? 0.36 : 0.30,
            depthWrite: false,
          })
        )
      );
    }
  }

  // Lekki, czytelny kielich osiowy planet zewnętrznych biegnący DOKŁADNIE PO POWIERZCHNI fioletowego torusa od gardzieli (±17,49) do kołnierza hiperboli (±22,13)
  if (showChaliceCanopy) {
    const canopyCoords: number[] = [];
    void equatorR;
    void canopyTopY;
    void flareExp;
    void evalUpperPurpleHyperbolaChaliceRadius;
    for (const signY of [1, -1]) {
      for (const chirality of [-1, 1]) {
        for (let m = 0; m < 6; m++) {
          const baseU = (m / 6) * Math.PI * 2;
          for (let s = 0; s < 16; s++) {
            const f0 = s / 16;
            const f1 = (s + 1) / 16;
            const a0 = evalPurpleChaliceToHyperbolaArch(f0);
            const a1 = evalPurpleChaliceToHyperbolaArch(f1);
            const y0 = signY * a0.yAbs;
            const y1 = signY * a1.yAbs;
            const r0 = a0.r;
            const r1 = a1.r;
            const u0 = baseU + chirality * 0.45 * f0;
            const u1 = baseU + chirality * 0.45 * f1;
            canopyCoords.push(
              r0 * Math.cos(u0),
              y0,
              -r0 * Math.sin(u0),
              r1 * Math.cos(u1),
              y1,
              -r1 * Math.sin(u1)
            );
          }
        }
      }
    }
    const canopyGeo = new THREE.BufferGeometry();
    canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(canopyCoords, 3));
    group.add(
      new THREE.LineSegments(
        canopyGeo,
        new THREE.LineBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.2,
          depthWrite: false,
        })
      )
    );
  }

  // 2. ŚRODKOWA BAŃKA TORUSA KERRA (czysta obracająca się siatka bez mlecznej błony)
  if (showKerrToroidBubble) {
    const sampleOuter = (alpha: number, psi: number) =>
      evalOuterKerrPointLocal(alpha, psi, kerrPhaseRad, cfg, tiltQuat);

    const outerGridCoords: number[] = [];
    const meridians = 24;
    const aSteps = 56;
    for (let m = 0; m < meridians; m++) {
      const psi = (m / meridians) * Math.PI * 2 + kerrPhaseRad;
      let prev = sampleOuter(-cfg.outerAlphaMax, psi);
      for (let s = 1; s <= aSteps; s++) {
        const alpha = -cfg.outerAlphaMax + (2 * cfg.outerAlphaMax * s) / aSteps;
        const curr = sampleOuter(alpha, psi);
        outerGridCoords.push(prev.x, prev.y, prev.z, curr.x, curr.y, curr.z);
        prev = curr;
      }
    }
    const parallelAlphas = isTrilobeActive
      ? [-1.82, -1.25, -0.78, 0.0, 0.78, 1.25, 1.82]
      : [-1.82, -1.25, -0.85, -0.42, 0.42, 0.85, 1.25, 1.82];
    const ringSteps = 120;
    for (const aVal of parallelAlphas) {
      let prev = sampleOuter(aVal, 0);
      for (let s = 1; s <= ringSteps; s++) {
        const psi = (s / ringSteps) * Math.PI * 2;
        const curr = sampleOuter(aVal, psi);
        outerGridCoords.push(prev.x, prev.y, prev.z, curr.x, curr.y, curr.z);
        prev = curr;
      }
    }
    const outerGridGeo = new THREE.BufferGeometry();
    outerGridGeo.setAttribute('position', new THREE.Float32BufferAttribute(outerGridCoords, 3));
    group.add(
      new THREE.LineSegments(
        outerGridGeo,
        new THREE.LineBasicMaterial({
          color: 0x60a5fa,
          transparent: true,
          opacity: isTrilobeActive ? 0.30 : showToroidalGrid ? 0.28 : 0.22,
          depthWrite: false,
        })
      )
    );
  }

  // 3. TRZY PÓŁKSIĘŻYCOWATE WIRY SATELITARNE CO 120° (Crowdy / Carnevale–Kloosterziel) w trybie trójdzielnym m = 3
  if (isTrilobeActive && (showDielectricSpindle || showKerrToroidBubble)) {
    const rSide = cfg.rIn0 * (1 - cfg.kappaIn);
    const rLobe = (cfg.RT + cfg.rT) * (1 + cfg.kappaOut);
    const satRadialMid = rSide + (rLobe - rSide) * 0.43;
    const satCoords: number[] = [];

    for (let k = 0; k < 3; k++) {
      const psiCenter = kerrPhaseRad + (k * 2 * Math.PI) / 3;
      const radialHalfSpan = (rLobe - rSide) * 0.36;
      const psiHalfSpan = 0.44;
      const verticalHalfSpan = 3.8;

      for (let ringIdx = 0; ringIdx < 3; ringIdx++) {
        const scale = 0.45 + ringIdx * 0.26;
        const segs = 40;
        let prevEq: THREE.Vector3 | null = null;
        let prevMer: THREE.Vector3 | null = null;

        for (let s = 0; s <= segs; s++) {
          const th = (s / segs) * Math.PI * 2;
          // Półksiężycowaty obrys w płaszczyźnie równikowej przylegający do spłaszczonego boku rdzenia
          const cTh = Math.cos(th);
          const sTh = Math.sin(th);
          const rhoEq =
            satRadialMid + radialHalfSpan * scale * (cTh - 0.22 * sTh * sTh);
          const psiEq = psiCenter + psiHalfSpan * scale * sTh;
          const pEq = new THREE.Vector3(
            rhoEq * Math.cos(psiEq),
            0.22 * Math.sin(2 * th) * scale,
            -rhoEq * Math.sin(psiEq)
          );
          if (prevEq) {
            satCoords.push(prevEq.x, prevEq.y, prevEq.z, pEq.x, pEq.y, pEq.z);
          }
          prevEq = pEq;

          // Pętla południkowa wokół oka wiru satelitarnego
          const rhoMer = satRadialMid + radialHalfSpan * scale * 0.88 * cTh;
          const yMer = verticalHalfSpan * scale * sTh;
          const psiMer =
            psiCenter + 0.14 * scale * Math.sin(th) + (kerrHelicalTwistRad * yMer) / Math.max(1, cfg.zSp);
          const pMer = new THREE.Vector3(
            rhoMer * Math.cos(psiMer),
            yMer,
            -rhoMer * Math.sin(psiMer)
          );
          if (prevMer) {
            satCoords.push(prevMer.x, prevMer.y, prevMer.z, pMer.x, pMer.y, pMer.z);
          }
          prevMer = pMer;
        }
      }
    }

    const satGeo = new THREE.BufferGeometry();
    satGeo.setAttribute('position', new THREE.Float32BufferAttribute(satCoords, 3));
    group.add(
      new THREE.LineSegments(
        satGeo,
        new THREE.LineBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.44,
          depthWrite: false,
        })
      )
    );
  }

  return group;
}

export interface OuterErgosphereReuleauxOptions {
  centerXZ?: THREE.Vector3;
  diskCenterXZ?: THREE.Vector3;
  tiltQuat?: THREE.Quaternion;
  kerrPhaseRad?: number;
  showShell?: boolean;
}

/**
 * 3. KOPUŁA — ZEWNĘTRZNA ERGOSFERA W SIATCE TORUSA (równe okręgi, R_eq ≈ 34,70, szczyt ±21,04):
 * - Zewnętrzna czasza torusa (rc ≈ 13,65, rTube ≈ 21,04) przechodzi równo po krawędziach kielichów (±20,40, r = 8,50),
 * - Drugie (wewnętrzne) wrzeciono zbiega się w biegunach ±16,01 i ZAWSZE trzyma się Koła Podbiegunowego Południowego
 *   (66,56° Pd., r = 7,393) na przesuwanym Dysku Ziemi (diskCenterXZ) dla każdej szerokości od +90° do -90°.
 */
export function buildOuterErgosphereReuleauxAssembly(
  options: OuterErgosphereReuleauxOptions = {}
): THREE.Group {
  const { centerXZ, diskCenterXZ, tiltQuat, kerrPhaseRad = 0, showShell = false } = options;
  void showShell;

  const group = new THREE.Group();
  if (centerXZ) {
    group.position.set(centerXZ.x, 0, centerXZ.z);
  }
  if (tiltQuat) {
    group.quaternion.copy(tiltQuat);
  }

  const cfg = ERGO3_CONFIG;

  const invTiltQuat = tiltQuat ? tiltQuat.clone().invert() : new THREE.Quaternion();
  const hasDiskShift =
    Boolean(diskCenterXZ) &&
    diskCenterXZ!.x * diskCenterXZ!.x + diskCenterXZ!.z * diskCenterXZ!.z >= 1e-8;
  const isTilted = Boolean(tiltQuat) && Math.abs(tiltQuat!.w) < 1 - 1e-7;
  const useDeformedInnerErgo = hasDiskShift || isTilted;

  // Punkt na drugim (wewnętrznym) wrzecionie 3. kopuły: przechodzi dokładnie przez ±yCross i przez Koło Podbiegunowe Południowe dysku
  const evalInnerErgoArcPoint = (psiAntWorld: number, uNorm: number): THREE.Vector3 => {
    const pAntWorld = new THREE.Vector3(
      (diskCenterXZ?.x ?? 0) + cfg.rIn * Math.cos(psiAntWorld),
      0,
      (diskCenterXZ?.z ?? 0) - cfg.rIn * Math.sin(psiAntWorld)
    );
    const qAnt = pAntWorld.applyQuaternion(invTiltQuat);
    const rhoAnt = Math.hypot(qAnt.x, qAnt.z);
    if (rhoAnt < 1e-4) {
      return new THREE.Vector3(0, uNorm * cfg.yCross, 0);
    }
    const ux = qAnt.x / rhoAnt;
    const uz = qAnt.z / rhoAnt;
    const tSq = rhoAnt * rhoAnt + qAnt.y * qAnt.y;
    const xCenter = (cfg.yCross * cfg.yCross - tSq) / (2.0 * rhoAnt);
    const radius = Math.hypot(xCenter, cfg.yCross);
    const vTop = Math.atan2(cfg.yCross, xCenter);
    const vArc = uNorm * vTop;
    const rho = Math.max(0.0, -xCenter + radius * Math.cos(vArc));
    const y = radius * Math.sin(vArc);
    return new THREE.Vector3(rho * ux, y, rho * uz);
  };

  // 1. Regularna siatka torusa (bez mlecznej błony): 24 równomiernie rozłożone południki obracające się z kerrPhaseRad
  const meridianCount = 24;
  const outerMeridianSteps = 64;
  const innerMeridianSteps = 32;
  const outerGridCoords: number[] = [];
  const innerGridCoords: number[] = [];

  for (let m = 0; m < meridianCount; m++) {
    const psi = (m / meridianCount) * Math.PI * 2 + kerrPhaseRad;
    const cosP = Math.cos(psi);
    const sinP = Math.sin(psi);

    // Zewnętrzna czasza torusa (-crossAlpha .. +crossAlpha)
    for (let s = 0; s < outerMeridianSteps; s++) {
      const v0 = -cfg.crossAlpha + (2.0 * cfg.crossAlpha * s) / outerMeridianSteps;
      const v1 = -cfg.crossAlpha + (2.0 * cfg.crossAlpha * (s + 1)) / outerMeridianSteps;
      const r0 = cfg.rc + cfg.rTube * Math.cos(v0);
      const y0 = cfg.rTube * Math.sin(v0);
      const r1 = cfg.rc + cfg.rTube * Math.cos(v1);
      const y1 = cfg.rTube * Math.sin(v1);
      outerGridCoords.push(
        r0 * cosP, y0, -r0 * sinP,
        r1 * cosP, y1, -r1 * sinP
      );
    }

    // Wewnętrzne (drugie) wrzeciono zaczepione dokładnie na Kole Podbiegunowym Południowym dysku
    if (useDeformedInnerErgo) {
      const psiAnt = psi + Math.PI;
      let prevPt = evalInnerErgoArcPoint(psiAnt, 1.0);
      for (let s = 1; s <= innerMeridianSteps; s++) {
        const uNorm = 1.0 - (2.0 * s) / innerMeridianSteps;
        const currPt = evalInnerErgoArcPoint(psiAnt, uNorm);
        innerGridCoords.push(
          prevPt.x, prevPt.y, prevPt.z,
          currPt.x, currPt.y, currPt.z
        );
        prevPt = currPt;
      }
    } else {
      const innerStart = cfg.crossAlpha;
      const innerEnd = Math.PI * 2 - cfg.crossAlpha;
      for (let s = 0; s < innerMeridianSteps; s++) {
        const v0 = innerStart + ((innerEnd - innerStart) * s) / innerMeridianSteps;
        const v1 = innerStart + ((innerEnd - innerStart) * (s + 1)) / innerMeridianSteps;
        const r0 = cfg.rc + cfg.rTube * Math.cos(v0);
        const y0 = cfg.rTube * Math.sin(v0);
        const r1 = cfg.rc + cfg.rTube * Math.cos(v1);
        const y1 = cfg.rTube * Math.sin(v1);
        innerGridCoords.push(
          r0 * cosP, y0, -r0 * sinP,
          r1 * cosP, y1, -r1 * sinP
        );
      }
    }
  }

  // 2. Regularne równoleżniki siatki torusa (z gęstszymi pierścieniami w górnym i dolnym kielichu planet zewnętrznych)
  const parallelRingSteps = 120;
  const outerParallelAngles = [
    -2.14,
    -2.02,
    -1.9,
    -1.76,
    -Math.PI * 0.5,
    -1.14,
    -0.76,
    -0.38,
    0.38,
    0.76,
    1.14,
    Math.PI * 0.5,
    1.76,
    1.9,
    2.02,
    2.14,
  ];
  for (const betaVal of outerParallelAngles) {
    const rP = cfg.rc + cfg.rTube * Math.cos(betaVal);
    const yP = cfg.rTube * Math.sin(betaVal);
    for (let s = 0; s < parallelRingSteps; s++) {
      const u0 = (s / parallelRingSteps) * Math.PI * 2;
      const u1 = ((s + 1) / parallelRingSteps) * Math.PI * 2;
      outerGridCoords.push(
        rP * Math.cos(u0), yP, -rP * Math.sin(u0),
        rP * Math.cos(u1), yP, -rP * Math.sin(u1)
      );
    }
  }

  if (useDeformedInnerErgo) {
    const innerParallelUs = [0.52, -0.52];
    for (const uVal of innerParallelUs) {
      let prevPt = evalInnerErgoArcPoint(0, uVal);
      for (let s = 1; s <= 96; s++) {
        const psiStep = (s / 96) * Math.PI * 2;
        const currPt = evalInnerErgoArcPoint(psiStep, uVal);
        innerGridCoords.push(
          prevPt.x, prevPt.y, prevPt.z,
          currPt.x, currPt.y, currPt.z
        );
        prevPt = currPt;
      }
    }
  } else {
    const innerParallelAngles = [Math.PI - 0.45, Math.PI + 0.45];
    for (const betaVal of innerParallelAngles) {
      const rP = Math.abs(cfg.rc + cfg.rTube * Math.cos(betaVal));
      const yP = cfg.rTube * Math.sin(betaVal);
      for (let s = 0; s < 96; s++) {
        const u0 = (s / 96) * Math.PI * 2;
        const u1 = ((s + 1) / 96) * Math.PI * 2;
        innerGridCoords.push(
          rP * Math.cos(u0), yP, -rP * Math.sin(u0),
          rP * Math.cos(u1), yP, -rP * Math.sin(u1)
        );
      }
    }
  }

  const outerGridGeo = new THREE.BufferGeometry();
  outerGridGeo.setAttribute('position', new THREE.Float32BufferAttribute(outerGridCoords, 3));
  const innerGridGeo = new THREE.BufferGeometry();
  innerGridGeo.setAttribute('position', new THREE.Float32BufferAttribute(innerGridCoords, 3));
  group.add(
    new THREE.LineSegments(
      outerGridGeo,
      new THREE.LineBasicMaterial({
        color: 0x818cf8,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      })
    ),
    new THREE.LineSegments(
      innerGridGeo,
      new THREE.LineBasicMaterial({
        color: 0x6366f1,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      })
    )
  );

  // Fioletowy okrąg stykowy wewnętrznego wrzeciona 3. kopuły leżący dokładnie na Rancie Dysku Ziemi (r = 8,50)
  const rimPts: THREE.Vector3[] = [];
  for (let iu = 0; iu < 144; iu++) {
    const psi = (iu / 144) * Math.PI * 2;
    const pWorld = new THREE.Vector3(
      (diskCenterXZ?.x ?? 0) + cfg.rIn * Math.cos(psi),
      0.015,
      (diskCenterXZ?.z ?? 0) - cfg.rIn * Math.sin(psi)
    );
    rimPts.push(pWorld.applyQuaternion(invTiltQuat));
  }
  group.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(rimPts),
      new THREE.LineBasicMaterial({
        color: 0xa78bfa,
        transparent: true,
        opacity: 0.54,
        depthWrite: false,
      })
    )
  );

  ([1, -1] as const).forEach((signY) => {
    const rimPts = sampleOuterErgosphereReuleauxOpening(signY, undefined, 128, kerrPhaseRad, cfg);
    group.add(
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(rimPts),
        new THREE.LineBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        })
      )
    );
  });

  return group;
}

/**
 * Tworzy buforowaną teksturę tarczy fazy Księżyca z oświetloną częścią po stronie +X (skierowaną ku Słońcu).
 */
export function getLunarPhaseDiscTexture(illumFraction = 0.5): THREE.CanvasTexture {
  const pct = Math.max(0, Math.min(100, Math.round(illumFraction * 100)));
  const cached = lunarPhaseDiscCache.get(pct);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    const rad = size * 0.45;
    const frac = pct / 100;

    const img = ctx.createImageData(size, size);
    const data = img.data;
    for (let py = 0; py < size; py++) {
      const dy = py - cy;
      for (let px = 0; px < size; px++) {
        const dx = px - cx;
        const rSq = dx * dx + dy * dy;
        const idx = (py * size + px) * 4;
        if (rSq > rad * rad) {
          data[idx + 3] = 0;
          continue;
        }
        const halfW = Math.sqrt(Math.max(0.0001, rad * rad - dy * dy));
        const xTerm = (1 - 2 * frac) * halfW;
        const soft = Math.max(1.2, rad * 0.055);
        const litWeight = THREE.MathUtils.clamp((dx - xTerm + soft * 0.5) / soft, 0, 1);

        const nx = dx / rad;
        const ny = dy / rad;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const maria = 0.92 + 0.08 * Math.sin(nx * 5.2 + 0.6) * Math.cos(ny * 4.4 - 0.4);
        const limbBoost = 0.78 + 0.22 * nz;

        const darkR = 26 * limbBoost;
        const darkG = 38 * limbBoost;
        const darkB = 62 * limbBoost;

        const brightR = 236 * maria * limbBoost;
        const brightG = 244 * maria * limbBoost;
        const brightB = 255 * maria * limbBoost;

        data[idx] = Math.round(darkR + (brightR - darkR) * litWeight);
        data[idx + 1] = Math.round(darkG + (brightG - darkG) * litWeight);
        data[idx + 2] = Math.round(darkB + (brightB - darkB) * litWeight);
        data[idx + 3] = Math.round(185 + 68 * litWeight);
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCache = true;
  tex.needsUpdate = true;
  lunarPhaseDiscCache.set(pct, tex);
  return tex;
}

const flatDialDegreeTextureCache = new Map<string, { texture: THREE.CanvasTexture; aspect: number }>();

/**
 * Tworzy płaską, grawerowaną liczbę stopni leżącą bezpośrednio na powierzchni tarczy (PlaneGeometry, NIE sprite),
 * więc pochyla się naturalnie razem z obręczą i nie obraca się do kamery jak pływająca etykieta.
 */
export function createFlatDialDegreeMesh(
  text: string,
  color = '#fde68a',
  heightWorld = 0.36,
  maxAnisotropy = 8,
  renderOrder = 5
): THREE.Mesh {
  const cacheKey = `${text}|${color}`;
  let cached = flatDialDegreeTextureCache.get(cacheKey);
  if (!cached) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const fontSpec = '700 46px "JetBrains Mono", "Inter", monospace';
    let textWidth = 100;
    if (ctx) {
      ctx.font = fontSpec;
      textWidth = ctx.measureText(text).width;
    }
    canvas.width = Math.max(64, Math.ceil(textWidth + 28));
    canvas.height = 68;
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = fontSpec;
      ctx.shadowColor = 'rgba(2, 6, 16, 0.88)';
      ctx.shadowBlur = 4;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, canvas.width * 0.5, canvas.height * 0.5 + 1);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = Math.min(16, maxAnisotropy);
    texture.userData.sharedCache = true;
    texture.needsUpdate = true;
    cached = { texture, aspect: canvas.width / canvas.height };
    flatDialDegreeTextureCache.set(cacheKey, cached);
  }

  const wWorld = heightWorld * cached.aspect;
  const geo = new THREE.PlaneGeometry(wWorld, heightWorld);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.MeshBasicMaterial({
    map: cached.texture,
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = renderOrder;
  return mesh;
}

const flatDialSymbolTextureCache = new Map<string, THREE.CanvasTexture>();
const ZODIAC_MINI_ART_SHEET_URL = './dokumentacja-wzorce/znaki-zodiaku-mini-12.png';
let zodiacMiniSheetStarted = false;
let zodiacMiniSheetImage: HTMLImageElement | null = null;
const zodiacMiniSheetListeners: Array<(img: HTMLImageElement) => void> = [];
const zodiacMiniArtTextures = new Map<number, THREE.CanvasTexture>();

function onZodiacMiniSheetReady(cb: (img: HTMLImageElement) => void): void {
  if (zodiacMiniSheetImage) {
    cb(zodiacMiniSheetImage);
    return;
  }
  zodiacMiniSheetListeners.push(cb);
  if (zodiacMiniSheetStarted || typeof Image === 'undefined') return;
  zodiacMiniSheetStarted = true;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    zodiacMiniSheetImage = img;
    while (zodiacMiniSheetListeners.length > 0) {
      const fn = zodiacMiniSheetListeners.shift();
      fn?.(img);
    }
  };
  let triedRootFallback = false;
  img.onerror = () => {
    if (!triedRootFallback) {
      triedRootFallback = true;
      img.src = '/dokumentacja-wzorce/znaki-zodiaku-mini-12.png';
    }
  };
  img.src = ZODIAC_MINI_ART_SHEET_URL;
}

function getZodiacMiniArtTexture(signIndex: number, maxAnisotropy: number): THREE.CanvasTexture {
  const idx = ((signIndex % 12) + 12) % 12;
  const existing = zodiacMiniArtTextures.get(idx);
  if (existing) return existing;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  tex.userData.sharedCache = true;
  tex.needsUpdate = true;
  zodiacMiniArtTextures.set(idx, tex);

  onZodiacMiniSheetReady((img) => {
    if (!ctx) return;
    const cellW = img.width / 12;
    const cellH = img.height;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, idx * cellW, 0, cellW, cellH, 0, 0, size, size);
    tex.needsUpdate = true;
  });

  return tex;
}

/**
 * Tworzy płaski symbol znaku Zodiaku (bez tła i bez napisów) leżący bezpośrednio na tarczy.
 */
export function createFlatDialSymbolMesh(
  symbol: string,
  color = '#e2e8f0',
  sizeWorld = 0.65,
  maxAnisotropy = 8,
  renderOrder = 5
): THREE.Mesh {
  const cacheKey = `${symbol}|${color}`;
  let tex = flatDialSymbolTextureCache.get(cacheKey);
  if (!tex) {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, size, size);
      ctx.font = '600 84px "Segoe UI Symbol", "DejaVu Sans", "Inter", sans-serif';
      ctx.shadowColor = 'rgba(2, 6, 16, 0.9)';
      ctx.shadowBlur = 5;
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Selektor \uFE0E wymusza czysty monochromatyczny glif zamiast kolorowego kafelka emoji
      ctx.fillText(`${symbol}\uFE0E`, size * 0.5, size * 0.52);
    }
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(16, maxAnisotropy);
    tex.userData.sharedCache = true;
    tex.needsUpdate = true;
    flatDialSymbolTextureCache.set(cacheKey, tex);
  }

  const geo = new THREE.PlaneGeometry(sizeWorld, sizeWorld);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = renderOrder;
  return mesh;
}

/**
 * Tworzy płaską, przezroczystą mini-ilustrację znaku Zodiaku (styl Stellarium) bezpośrednio na środku sektora tarczy.
 */
export function createFlatZodiacMiniArtMesh(
  signIndex: number,
  sizeWorld = 1.0,
  maxAnisotropy = 8,
  renderOrder = 5
): THREE.Mesh {
  const tex = getZodiacMiniArtTexture(signIndex, maxAnisotropy);
  const geo = new THREE.PlaneGeometry(sizeWorld, sizeWorld);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = renderOrder;
  return mesh;
}

export function createCompactNameSprite(
  name: string,
  color = '#ffffff',
  isRetro = false,
  scaleH = 0.42,
  renderOrder = 22
): THREE.Sprite {
  const text = isRetro ? `${name} ℞` : name;
  const cacheKey = `${text}|${color}|${isRetro ? '1' : '0'}`;
  let cached = compactNameTextureCache.get(cacheKey);
  if (!cached) {
    if (typeof document === 'undefined') {
      const fallbackTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
      fallbackTex.userData.sharedCache = true;
      fallbackTex.needsUpdate = true;
      cached = { texture: fallbackTex, aspect: Math.max(1.5, text.length * 0.45) };
    } else {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      let textWidth = 160;
      const fontSpec = '700 52px "Inter", "Segoe UI Symbol", system-ui, sans-serif';
      if (ctx) {
        ctx.font = fontSpec;
        textWidth = ctx.measureText(text).width;
      }
      canvas.width = Math.ceil(textWidth + 44);
      canvas.height = 84;
      if (ctx) {
        ctx.fillStyle = 'rgba(4, 7, 15, 0.72)';
        ctx.beginPath();
        ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 14);
        ctx.fill();
        ctx.font = fontSpec;
        ctx.fillStyle = isRetro ? '#fca5a5' : color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.userData.sharedCache = true;
      cached = { texture, aspect: canvas.width / canvas.height };
    }
    compactNameTextureCache.set(cacheKey, cached);
  }
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: cached.texture,
      transparent: true,
      opacity: 1,
      depthTest: false,
      depthWrite: false,
    })
  );
  sprite.userData.labelText = text;
  sprite.scale.set(scaleH * cached.aspect, scaleH, 1);
  sprite.renderOrder = renderOrder;
  return sprite;
}

export function createCompactLabelSprite(text: string, colorHex: string): THREE.Sprite {
  return createCompactNameSprite(text, colorHex, false, 0.38, 24);
}

export function getBadgeTexture(
  text: string,
  fgColor: string,
  bgColor = 'rgba(4, 7, 15, 0.72)'
): THREE.CanvasTexture {
  const key = `${text}|${fgColor}|${bgColor}`;
  const cached = badgeTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 72);
    ctx.font = '700 25px monospace';
    const textWidth = ctx.measureText(text).width;
    const boxW = Math.min(248, Math.max(70, textWidth + 28));
    const boxH = 46;
    const bx = (256 - boxW) / 2;
    const by = (72 - boxH) / 2;

    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 10);
    ctx.fill();

    ctx.fillStyle = fgColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 37);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCache = true;
  badgeTextureCache.set(key, tex);
  return tex;
}

export function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj: any) => {
    if (obj.geometry && !obj.isSprite) {
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m: any) => {
        if (m.map && !m.map.userData?.sharedCache) {
          m.map.dispose();
        }
        m.dispose();
      });
    }
  });
}

export function clearGroup(grp: THREE.Group): void {
  while (grp.children.length > 0) {
    const obj = grp.children[0];
    grp.remove(obj);
    disposeObjectTree(obj);
  }
}
