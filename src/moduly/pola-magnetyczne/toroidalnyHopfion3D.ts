/**
 * Silnik ruchomych pól toroidalnych 3D, hiperboloidy jednopowłokowej (powierzchni prostokreślnej),
 * prądów krawędziowych Distintiego oraz topologicznych włókien Hopfiona (rzut stereograficzny
 * rozwłóknienia Hopfa S³ → S² → ℝ³ z okręgami Villarceau i węzłami toroidalnymi (p, q)).
 *
 * Cała geometria jest liczona w wewnętrznym układzie spoczynkowym magnesów, dzięki czemu
 * obrót lub pochylenie kostki o dowolny kąt obraca całe pole toroidalno-hiperboloidalne sztywno
 * razem z magnesem (pełna niezmienniczość obrotowa SO(3)).
 */

import {
  OrbitalFieldVolume3D,
  Magnet3DScenePlacement,
  singleMagnetSolidSdfFerroMm,
} from './orbitaleMagnetyczne3D';
import {
  evalMagnetAt3DCenter,
  getAssembly3DLayout,
} from './fizykaSoczewki';

export type Field3DPrimaryMode =
  | 'toroidal_vortex' // Ruchome śrubowo-toroidalne pole wirowe rzeczywistego układu magnesów + hiperboloida
  | 'hopfion'         // Topologiczny Hopfion (splecione okręgi Villarceau i węzły toroidalne (p, q) na zagnieżdżonych torusach)
  | 'hall_probe';     // Widoczna sonda kierunkowa Halla Salcuniego na tle ruchomych strug toroidalnych

export type HopfionWindingPreset = '1_1' | '2_1' | '1_2' | '3_2';

export interface AnimatedTubeMeshData3D {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  /** Znormalizowany parametr łukowy u ∈ [0, 1] wzdłuż włókna (steruje ruchem fal i impulsów w shaderze) */
  arcU: Float32Array;
  /** Przesunięcie fazowe poszczególnego włókna ∈ [0, 1], rozpraszające impulsy naturalnie w przestrzeni */
  phaseOffsets: Float32Array;
  indices: Uint32Array;
  vertexCount: number;
  triangleCount: number;
  tubeCount: number;
}

export interface SampledFlowCurve3D {
  /** Kolejne punkty krzywej [x0,y0,z0, x1,y1,z1, ...] o równym kroku łukowym */
  points: Float32Array;
  /** Jednostkowe styczne kierunku przepływu [tx0,ty0,tz0, ...] */
  tangents: Float32Array;
  /** Kolor bazowy RGB włókna */
  baseColor: [number, number, number];
  /** Czy krzywa jest zamkniętą pętlą okresową (np. włókno Hopfiona lub prąd krawędziowy) */
  closed: boolean;
  phaseOffset: number;
  pointCount: number;
}

export interface ToroidalFlowSystem3D {
  tubeMesh: AnimatedTubeMeshData3D;
  flowCurves: SampledFlowCurve3D[];
  /** Liczba fal impulsów przypadająca na pełną długość jednego włókna (całkowita dla zamkniętych pętli) */
  pulsesPerCurve: number;
}

export interface HyperboloidAndInertialData3D {
  /** Gładka siatka obrotowa hiperboloidy jednopowłokowej z parametrem osiowym w arcU (-1..+1) do animacji fal dośrodkowych */
  hyperboloidSurface: {
    positions: Float32Array;
    normals: Float32Array;
    axialParam: Float32Array;
    indices: Uint32Array;
    vertexCount: number;
    triangleCount: number;
  };
  /** Dwie przecinające się rodziny prostych tworzących hiperboloidę jednopowłokową (x²+z²)/a² - y²/c² = 1 */
  hyperboloidRulings: {
    positions: Float32Array;
    colors: Float32Array;
    segmentCount: number;
  };
  /** Płaszczyzna bezwładności równikowej / dysk węzłowy (oraz tarcza zderzeniowa między biegunami N–N) */
  inertialDisks: {
    positions: Float32Array;
    normals: Float32Array;
    radialParam: Float32Array;
    indices: Uint32Array;
    vertexCount: number;
  };
  /** Obwodowe wstęgi prądów krawędziowych Distintiego na ściankach bocznych (i przeciwbieżny prąd w otworze pierścienia) */
  edgeCurrentSystem: ToroidalFlowSystem3D;
  /** Wykryte lokalne gardziele sprzężone i punkty siodłowe pola 3D */
  anchors: ConjugateThroatAnchor3D[];
}

export type ConjugateThroatKind =
  | 'dipole_arch'
  | 'ring_bore'
  | 'repulsion_buckling'
  | 'saddle_2d_xline'
  | 'toroidal_ring_core';

export interface ConjugateThroatAnchor3D {
  center: [number, number, number];
  axis: [number, number, number];
  waistA: number;
  slopeC: number;
  halfHeight: number;
  kind: ConjugateThroatKind;
  includeInertialDisk: boolean;
  diskOuterRadius?: number;
}

export interface IntrinsicFieldChiralityReport {
  /** Czy sam układ magnesów wytwarza rzeczywistą domkniętą cyrkulację obwodową B_φ w płaszczyźnie kanału brył i szczelin */
  hasIntrinsicToroidalField: boolean;
  /** Stosunek strumienia składowej obwodowej |B_φ| do całkowitego pola |B| w kanale pierścienia */
  toroidalToTotalRatio: number;
  /** Znakowany wskaźnik jednokierunkowej cyrkulacji obwodowej ∮ B·dl (z wkładem namagnesowania M wewnątrz płyt) (-1..+1) */
  signedAzimuthalCirculation: number;
  /** Cyrkulacja obwodowa ∮ B·dl wyłącznie w otwartym powietrzu nad/pod układem (zgodnie z prawem Ampère'a ∮ H·dl = 0 bliska zeru) */
  openAirCirculationRatio: number;
  /** Średni kąt skrętu linii pola w kanale względem płaszczyzny południkowej (w stopniach) */
  meanTwistAngleDeg: number;
  /** Znak skrętności pola (1 = prawoskrętne, -1 = lewoskrętne) */
  helicitySign: 1 | -1;
}

function buildOrthonormalFrameFromAxis(axis: [number, number, number]): {
  m: [number, number, number];
  e1: [number, number, number];
  e2: [number, number, number];
} {
  const mLen = Math.hypot(axis[0], axis[1], axis[2]) || 1;
  const mx = axis[0] / mLen;
  const my = axis[1] / mLen;
  const mz = axis[2] / mLen;

  let refX = 0;
  let refY = 0;
  let refZ = 1;
  if (Math.abs(mz) > 0.85) {
    refX = 1;
    refY = 0;
    refZ = 0;
  }

  let e1x = my * refZ - mz * refY;
  let e1y = mz * refX - mx * refZ;
  let e1z = mx * refY - my * refX;
  const e1Len = Math.hypot(e1x, e1y, e1z) || 1;
  e1x /= e1Len;
  e1y /= e1Len;
  e1z /= e1Len;

  const e2x = my * e1z - mz * e1y;
  const e2y = mz * e1x - mx * e1z;
  const e2z = mx * e1y - my * e1x;

  return {
    m: [mx, my, mz],
    e1: [e1x, e1y, e1z],
    e2: [e2x, e2y, e2z],
  };
}

/**
 * Przepróbkowuje łamaną 3D do stałego kroku długości łuku (zapewniając równomierną prędkość fal i strzałek).
 */
function resamplePolylineUniformArc(
  rawPts: Array<[number, number, number]>,
  targetCount: number,
  closed: boolean
): { points: Float32Array; tangents: Float32Array; totalLength: number } {
  const src = closed ? [...rawPts, rawPts[0]] : rawPts;
  const nSrc = src.length;
  const cumLen = new Float64Array(nSrc);
  cumLen[0] = 0;

  for (let i = 1; i < nSrc; i++) {
    const dx = src[i][0] - src[i - 1][0];
    const dy = src[i][1] - src[i - 1][1];
    const dz = src[i][2] - src[i - 1][2];
    cumLen[i] = cumLen[i - 1] + Math.hypot(dx, dy, dz);
  }

  const totalLen = cumLen[nSrc - 1];
  const outCount = Math.max(4, targetCount);
  const points = new Float32Array(outCount * 3);
  const tangents = new Float32Array(outCount * 3);

  if (totalLen < 1e-6) {
    return { points, tangents, totalLength: 0 };
  }

  // Dla krzywej zamkniętej punkt ostatni pokrywa się z pierwszym (u = 0..1), aby pierścienie rurki zamknęły się bez szczeliny
  let segCursor = 0;
  for (let k = 0; k < outCount; k++) {
    const frac = k / (outCount - 1);
    const sTarget = frac * totalLen;
    while (segCursor < nSrc - 2 && cumLen[segCursor + 1] < sTarget) {
      segCursor++;
    }
    const s0 = cumLen[segCursor];
    const s1 = cumLen[segCursor + 1];
    const t = s1 > s0 + 1e-9 ? Math.max(0, Math.min(1, (sTarget - s0) / (s1 - s0))) : 0;

    const a = src[segCursor];
    const b = src[segCursor + 1];
    points[k * 3] = a[0] + (b[0] - a[0]) * t;
    points[k * 3 + 1] = a[1] + (b[1] - a[1]) * t;
    points[k * 3 + 2] = a[2] + (b[2] - a[2]) * t;
  }

  if (closed) {
    points[(outCount - 1) * 3] = points[0];
    points[(outCount - 1) * 3 + 1] = points[1];
    points[(outCount - 1) * 3 + 2] = points[2];
  }

  for (let k = 0; k < outCount; k++) {
    let prevIdx: number;
    let nextIdx: number;
    if (closed) {
      prevIdx = k === 0 ? outCount - 2 : k - 1;
      nextIdx = k === outCount - 1 ? 1 : (k + 1 === outCount - 1 ? 0 : k + 1);
    } else {
      prevIdx = Math.max(0, k - 1);
      nextIdx = Math.min(outCount - 1, k + 1);
    }
    let tx = points[nextIdx * 3] - points[prevIdx * 3];
    let ty = points[nextIdx * 3 + 1] - points[prevIdx * 3 + 1];
    let tz = points[nextIdx * 3 + 2] - points[prevIdx * 3 + 2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;
    tangents[k * 3] = tx;
    tangents[k * 3 + 1] = ty;
    tangents[k * 3 + 2] = tz;
  }

  if (closed) {
    tangents[(outCount - 1) * 3] = tangents[0];
    tangents[(outCount - 1) * 3 + 1] = tangents[1];
    tangents[(outCount - 1) * 3 + 2] = tangents[2];
  }

  return { points, tangents, totalLength: totalLen };
}

interface TubeSpecInput {
  points: Float32Array;
  tangents: Float32Array;
  vertexColors: Float32Array;
  radiusMm: number;
  closed: boolean;
  phaseOffset: number;
  taperEnds: boolean;
}

/**
 * Składa kolekcję krzywych 3D w jedną zespawaną siatkę rurek (TubeGeometry z transportem równoległym Bishopa,
 * bez załamań Freneta i z domknięciem holonomii na pętlach zamkniętych — 1 wywołanie rysujące GPU!).
 */
function buildMergedAnimatedTubes(
  tubes: TubeSpecInput[],
  radialSegments = 6
): AnimatedTubeMeshData3D {
  if (tubes.length === 0) {
    return {
      positions: new Float32Array(0),
      normals: new Float32Array(0),
      colors: new Float32Array(0),
      arcU: new Float32Array(0),
      phaseOffsets: new Float32Array(0),
      indices: new Uint32Array(0),
      vertexCount: 0,
      triangleCount: 0,
      tubeCount: 0,
    };
  }

  const radSegs = Math.max(4, radialSegments);
  let totalVerts = 0;
  let totalTris = 0;

  for (let i = 0; i < tubes.length; i++) {
    const nPts = tubes[i].points.length / 3;
    totalVerts += nPts * radSegs;
    totalTris += (nPts - 1) * radSegs * 2;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const arcU = new Float32Array(totalVerts);
  const phaseOffsets = new Float32Array(totalVerts);
  const indices = new Uint32Array(totalTris * 3);

  const cosTab = new Float64Array(radSegs);
  const sinTab = new Float64Array(radSegs);
  for (let j = 0; j < radSegs; j++) {
    const ang = (2 * Math.PI * j) / radSegs;
    cosTab[j] = Math.cos(ang);
    sinTab[j] = Math.sin(ang);
  }

  let vCursor = 0;
  let iCursor = 0;

  for (let tIdx = 0; tIdx < tubes.length; tIdx++) {
    const spec = tubes[tIdx];
    const pts = spec.points;
    const tans = spec.tangents;
    const cols = spec.vertexColors;
    const nPts = pts.length / 3;

    // Transport równoległy wektora normalnego N wzdłuż krzywej
    const normX = new Float64Array(nPts);
    const normY = new Float64Array(nPts);
    const normZ = new Float64Array(nPts);

    const t0x = tans[0];
    const t0y = tans[1];
    const t0z = tans[2];
    let ax = 0;
    let ay = 1;
    let az = 0;
    if (Math.abs(t0y) > 0.85) {
      ax = 1;
      ay = 0;
      az = 0;
    }
    let n0x = t0y * az - t0z * ay;
    let n0y = t0z * ax - t0x * az;
    let n0z = t0x * ay - t0y * ax;
    const n0Len = Math.hypot(n0x, n0y, n0z) || 1;
    normX[0] = n0x / n0Len;
    normY[0] = n0y / n0Len;
    normZ[0] = n0z / n0Len;

    for (let k = 1; k < nPts; k++) {
      const txPrev = tans[(k - 1) * 3];
      const tyPrev = tans[(k - 1) * 3 + 1];
      const tzPrev = tans[(k - 1) * 3 + 2];

      const tx = tans[k * 3];
      const ty = tans[k * 3 + 1];
      const tz = tans[k * 3 + 2];

      let nx = normX[k - 1];
      let ny = normY[k - 1];
      let nz = normZ[k - 1];

      // Obrót minimalny z T_{k-1} do T_k wokół osi B = T_{k-1} × T_k
      let bx = tyPrev * tz - tzPrev * ty;
      let by = tzPrev * tx - txPrev * tz;
      let bz = txPrev * ty - tyPrev * tx;
      const sinTheta = Math.hypot(bx, by, bz);
      if (sinTheta > 1e-6) {
        bx /= sinTheta;
        by /= sinTheta;
        bz /= sinTheta;
        const cosTheta = Math.max(-1, Math.min(1, txPrev * tx + tyPrev * ty + tzPrev * tz));
        const theta = Math.atan2(sinTheta, cosTheta);
        const c = Math.cos(theta);
        const s = Math.sin(theta);
        const dotBN = bx * nx + by * ny + bz * nz;
        const cx = by * nz - bz * ny;
        const cy = bz * nx - bx * nz;
        const cz = bx * ny - by * nx;
        nx = nx * c + cx * s + bx * dotBN * (1 - c);
        ny = ny * c + cy * s + by * dotBN * (1 - c);
        nz = nz * c + cz * s + bz * dotBN * (1 - c);
      }

      // Ortogonalizacja względem bieżącej stycznej T_k
      const dotTN = tx * nx + ty * ny + tz * nz;
      nx -= dotTN * tx;
      ny -= dotTN * ty;
      nz -= dotTN * tz;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      normX[k] = nx / nLen;
      normY[k] = ny / nLen;
      normZ[k] = nz / nLen;
    }

    // Korekta kąta holonomii dla pętli zamkniętych, aby początek i koniec spotkały się bez skrętu szwu
    if (spec.closed && nPts > 3) {
      const b0x = t0y * normZ[0] - t0z * normY[0];
      const b0y = t0z * normX[0] - t0x * normZ[0];
      const b0z = t0x * normY[0] - t0y * normX[0];
      const cosErr = Math.max(
        -1,
        Math.min(1, normX[nPts - 1] * normX[0] + normY[nPts - 1] * normY[0] + normZ[nPts - 1] * normZ[0])
      );
      const sinErr =
        normX[nPts - 1] * b0x + normY[nPts - 1] * b0y + normZ[nPts - 1] * b0z;
      const holonomy = Math.atan2(sinErr, cosErr);

      for (let k = 1; k < nPts; k++) {
        const corr = -holonomy * (k / (nPts - 1));
        const c = Math.cos(corr);
        const s = Math.sin(corr);
        const tx = tans[k * 3];
        const ty = tans[k * 3 + 1];
        const tz = tans[k * 3 + 2];
        const nx = normX[k];
        const ny = normY[k];
        const nz = normZ[k];
        const bx = ty * nz - tz * ny;
        const by = tz * nx - tx * nz;
        const bz = tx * ny - ty * nx;
        normX[k] = nx * c + bx * s;
        normY[k] = ny * c + by * s;
        normZ[k] = nz * c + bz * s;
      }
      normX[nPts - 1] = normX[0];
      normY[nPts - 1] = normY[0];
      normZ[nPts - 1] = normZ[0];
    }

    const baseVertex = vCursor;

    for (let k = 0; k < nPts; k++) {
      const u = k / Math.max(1, nPts - 1);
      const px = pts[k * 3];
      const py = pts[k * 3 + 1];
      const pz = pts[k * 3 + 2];

      const tx = tans[k * 3];
      const ty = tans[k * 3 + 1];
      const tz = tans[k * 3 + 2];

      const nx = normX[k];
      const ny = normY[k];
      const nz = normZ[k];

      const bx = ty * nz - tz * ny;
      const by = tz * nx - tx * nz;
      const bz = tx * ny - ty * nx;

      let rLocal = spec.radiusMm;
      if (spec.taperEnds && !spec.closed) {
        const endFade = Math.min(u / 0.08, (1 - u) / 0.08, 1);
        rLocal *= 0.32 + 0.68 * Math.max(0, endFade);
      }

      const cr = cols[k * 3];
      const cg = cols[k * 3 + 1];
      const cb = cols[k * 3 + 2];

      for (let j = 0; j < radSegs; j++) {
        const ca = cosTab[j];
        const sa = sinTab[j];
        const rnx = ca * nx + sa * bx;
        const rny = ca * ny + sa * by;
        const rnz = ca * nz + sa * bz;

        positions[vCursor * 3] = px + rLocal * rnx;
        positions[vCursor * 3 + 1] = py + rLocal * rny;
        positions[vCursor * 3 + 2] = pz + rLocal * rnz;

        normals[vCursor * 3] = rnx;
        normals[vCursor * 3 + 1] = rny;
        normals[vCursor * 3 + 2] = rnz;

        colors[vCursor * 3] = cr;
        colors[vCursor * 3 + 1] = cg;
        colors[vCursor * 3 + 2] = cb;

        arcU[vCursor] = u;
        phaseOffsets[vCursor] = spec.phaseOffset;
        vCursor++;
      }
    }

    for (let k = 0; k < nPts - 1; k++) {
      const ringA = baseVertex + k * radSegs;
      const ringB = baseVertex + (k + 1) * radSegs;
      for (let j = 0; j < radSegs; j++) {
        const jNext = (j + 1) % radSegs;
        const a0 = ringA + j;
        const a1 = ringA + jNext;
        const b0 = ringB + j;
        const b1 = ringB + jNext;

        indices[iCursor++] = a0;
        indices[iCursor++] = b0;
        indices[iCursor++] = a1;

        indices[iCursor++] = a1;
        indices[iCursor++] = b0;
        indices[iCursor++] = b1;
      }
    }
  }

  return {
    positions,
    normals,
    colors,
    arcU,
    phaseOffsets,
    indices,
    vertexCount: totalVerts,
    triangleCount: totalTris,
    tubeCount: tubes.length,
  };
}

/**
 * Oblicza śrubowo-toroidalne ruchome wstęgi wirowe 3D dla rzeczywistego układu magnesów:
 * - Poloidalny szkielet przepływu pochodzi z dokładnego rozwiązania magnetostatyki 3D B_pol(r) (sześcian, walec, pierścień,
 *   podkowa, pary przyciągające/odpychające, szyk Halbacha).
 * - Azymutalna składowa precesyjna B_tor(r) wokół wewnętrznych osi dipolowych magnesów nadaje strugom żywy skręt
 *   toroidalny (regulowany płynnie parametrem swirlStrength i skrętnością chiralitySign = ±1).
 * - Cały układ jest 100% niezmienniczy względem obrotu magnesu w przestrzeni 3D.
 */
export function extractToroidalVortexSystem3D(
  volume: OrbitalFieldVolume3D,
  options?: {
    swirlStrength?: number;
    chiralitySign?: 1 | -1;
    tubeRadiusScale?: number;
  }
): ToroidalFlowSystem3D {
  const { dim, halfExtentMm, stepMm, bx, by, bz, solidSdfMm, sceneMagnets } = volume;
  if (sceneMagnets.length === 0) {
    return {
      tubeMesh: buildMergedAnimatedTubes([]),
      flowCurves: [],
      pulsesPerCurve: 3,
    };
  }

  const swirl = Math.max(0, Math.min(2.0, options?.swirlStrength ?? 0.58));
  const chirality = options?.chiralitySign ?? 1;
  const radiusScale = options?.tubeRadiusScale ?? 1.0;

  const dim2 = dim * dim;
  const bound = halfExtentMm * 0.94;
  const ds = Math.max(0.95, stepMm * 0.5);

  const magWeights = sceneMagnets.map((item) => {
    const rChar = Math.max(
      4,
      Math.max(item.localHalfFerro[0], item.localHalfFerro[1], item.localHalfFerro[2])
    );
    return {
      center: item.center3D,
      axis: item.dipoleAxis3D,
      rChar,
      strength: item.magnet.remanenceGauss * rChar * rChar * rChar,
      isRing: item.magnet.shape === 'ring',
      ringMidR:
        item.magnet.shape === 'ring'
          ? 0.5 * item.magnet.sizeMm * (1 + Math.max(0.2, Math.min(0.82, item.magnet.innerRatio || 0.5)))
          : 0,
    };
  });

  // Trójliniowe próbkowanie pola poloidalnego + dokładanie wewnętrznego skrętu toroidalnego w jednym wektorze V(r)
  const evalHelicalFieldAt = (x: number, y: number, z: number, out: Float64Array): boolean => {
    const fx = (x + halfExtentMm) / stepMm;
    const fy = (y + halfExtentMm) / stepMm;
    const fz = (z + halfExtentMm) / stepMm;
    if (fx < 0.5 || fy < 0.5 || fz < 0.5 || fx >= dim - 1.5 || fy >= dim - 1.5 || fz >= dim - 1.5) {
      return false;
    }
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const ty = fy - iy;
    const tz = fz - iz;

    const i000 = iz * dim2 + iy * dim + ix;
    const i100 = i000 + 1;
    const i010 = i000 + dim;
    const i110 = i010 + 1;
    const i001 = i000 + dim2;
    const i101 = i001 + 1;
    const i011 = i001 + dim;
    const i111 = i011 + 1;

    const w000 = (1 - tx) * (1 - ty) * (1 - tz);
    const w100 = tx * (1 - ty) * (1 - tz);
    const w010 = (1 - tx) * ty * (1 - tz);
    const w110 = tx * ty * (1 - tz);
    const w001 = (1 - tx) * (1 - ty) * tz;
    const w101 = tx * (1 - ty) * tz;
    const w011 = (1 - tx) * ty * tz;
    const w111 = tx * ty * tz;

    const bpx =
      bx[i000] * w000 + bx[i100] * w100 + bx[i010] * w010 + bx[i110] * w110 +
      bx[i001] * w001 + bx[i101] * w101 + bx[i011] * w011 + bx[i111] * w111;
    const bpy =
      by[i000] * w000 + by[i100] * w100 + by[i010] * w010 + by[i110] * w110 +
      by[i001] * w001 + by[i101] * w101 + by[i011] * w011 + by[i111] * w111;
    const bpz =
      bz[i000] * w000 + bz[i100] * w100 + bz[i010] * w010 + bz[i110] * w110 +
      bz[i001] * w001 + bz[i101] * w101 + bz[i011] * w011 + bz[i111] * w111;
    const sdf =
      solidSdfMm[i000] * w000 + solidSdfMm[i100] * w100 + solidSdfMm[i010] * w010 + solidSdfMm[i110] * w110 +
      solidSdfMm[i001] * w001 + solidSdfMm[i101] * w101 + solidSdfMm[i011] * w011 + solidSdfMm[i111] * w111;

    const bMag = Math.hypot(bpx, bpy, bpz);
    if (bMag < 0.8 || swirl < 1e-4) {
      out[0] = bpx;
      out[1] = bpy;
      out[2] = bpz;
      out[3] = sdf;
      return true;
    }

    let azX = 0;
    let azY = 0;
    let azZ = 0;
    let wSum = 0;

    for (let m = 0; m < magWeights.length; m++) {
      const mw = magWeights[m];
      const dx = x - mw.center[0];
      const dy = y - mw.center[1];
      const dz = z - mw.center[2];
      const [mx, my, mz] = mw.axis;

      const axial = dx * mx + dy * my + dz * mz;
      const rx = dx - axial * mx;
      const ry = dy - axial * my;
      const rz = dz - axial * mz;
      const rho = Math.hypot(rx, ry, rz);

      if (rho > 1e-4) {
        // Kierunek obwodowy m × r_perp pomnożony przez nieparzysty znak półkuli osiowej,
        // dzięki czemu oba bieguny mają lustrzanie przeciwną krzywiznę spirali (zgodnie z Soczewką)
        let txAz = (my * rz - mz * ry) / rho;
        let tyAz = (mz * rx - mx * rz) / rho;
        let tzAz = (mx * ry - my * rx) / rho;

        // Wewnątrz otworu pierścienia ścianka wewnętrzna odwraca zwrot potencjału obwodowego
        if (mw.isRing && rho < mw.ringMidR * 0.88 && Math.abs(axial) < mw.rChar * 1.4) {
          txAz = -txAz;
          tyAz = -tyAz;
          tzAz = -tzAz;
        }

        const hemiSign = axial / Math.hypot(axial, mw.rChar * 0.24);
        const coreSmooth = (rho / Math.hypot(rho, mw.rChar * 0.38)) * hemiSign;
        const r2 = dx * dx + dy * dy + dz * dz + mw.rChar * mw.rChar;
        const w = mw.strength / (r2 * Math.sqrt(r2));
        azX += txAz * coreSmooth * w;
        azY += tyAz * coreSmooth * w;
        azZ += tzAz * coreSmooth * w;
        wSum += w;
      }
    }

    if (wSum > 1e-9) {
      azX /= wSum;
      azY /= wSum;
      azZ /= wSum;
    }

    const swirlAmp = swirl * chirality * bMag;
    out[0] = bpx + swirlAmp * azX;
    out[1] = bpy + swirlAmp * azY;
    out[2] = bpz + swirlAmp * azZ;
    out[3] = sdf;
    return true;
  };

  // Punkty startowe rozmieszczone na współśrodkowych powłokach równikowych (oraz w otworze pierścienia)
  const seeds: Array<{ pos: [number, number, number]; shellTier: number }> = [];
  const azPerShell = sceneMagnets.length <= 1 ? 12 : sceneMagnets.length <= 2 ? 8 : 5;
  const shellRadii = sceneMagnets.length <= 2 ? [1.55, 2.55, 3.65] : [1.65, 2.75];

  for (let mIdx = 0; mIdx < sceneMagnets.length; mIdx++) {
    const item = sceneMagnets[mIdx];
    const frame = buildOrthonormalFrameFromAxis(item.dipoleAxis3D);
    const rBase = Math.max(
      4.5,
      Math.max(item.localHalfFerro[0], item.localHalfFerro[1], item.localHalfFerro[2])
    );

    for (let sTier = 0; sTier < shellRadii.length; sTier++) {
      const rad = rBase * shellRadii[sTier];
      for (let k = 0; k < azPerShell; k++) {
        const phi = (2 * Math.PI * k) / azPerShell + sTier * 0.34 + mIdx * 0.52;
        const c = Math.cos(phi);
        const s = Math.sin(phi);
        seeds.push({
          pos: [
            item.center3D[0] + rad * (c * frame.e1[0] + s * frame.e2[0]),
            item.center3D[1] + rad * (c * frame.e1[1] + s * frame.e2[1]),
            item.center3D[2] + rad * (c * frame.e1[2] + s * frame.e2[2]),
          ],
          shellTier: sTier,
        });
      }
    }

    // Wewnętrzne strugi wirowe przelatujące przez powietrzny otwór pierścienia
    if (item.magnet.shape === 'ring') {
      const rHole =
        Math.max(4, item.magnet.sizeMm) *
        Math.max(0.2, Math.min(0.82, item.magnet.innerRatio || 0.5)) *
        0.52;
      for (let k = 0; k < 4; k++) {
        const phi = (2 * Math.PI * k) / 4 + 0.39;
        const c = Math.cos(phi);
        const s = Math.sin(phi);
        seeds.push({
          pos: [
            item.center3D[0] + rHole * (c * frame.e1[0] + s * frame.e2[0]),
            item.center3D[1] + rHole * (c * frame.e1[1] + s * frame.e2[1]),
            item.center3D[2] + rHole * (c * frame.e1[2] + s * frame.e2[2]),
          ],
          shellTier: 0,
        });
      }
    }
  }

  const samp = new Float64Array(4);
  const sampMid = new Float64Array(4);

  const traceDirection = (
    sx: number,
    sy: number,
    sz: number,
    dirSign: 1 | -1,
    maxSteps: number
  ): Array<[number, number, number]> => {
    const pts: Array<[number, number, number]> = [];
    let px = sx;
    let py = sy;
    let pz = sz;

    for (let step = 0; step < maxSteps; step++) {
      if (!evalHelicalFieldAt(px, py, pz, samp)) break;
      if (samp[3] <= 0.34) break;
      const vLen = Math.hypot(samp[0], samp[1], samp[2]);
      if (vLen < 1.0) break;

      const vx = (samp[0] / vLen) * dirSign;
      const vy = (samp[1] / vLen) * dirSign;
      const vz = (samp[2] / vLen) * dirSign;

      const mx = px + vx * ds * 0.5;
      const my = py + vy * ds * 0.5;
      const mz = pz + vz * ds * 0.5;
      if (!evalHelicalFieldAt(mx, my, mz, sampMid)) break;
      const midLen = Math.hypot(sampMid[0], sampMid[1], sampMid[2]);
      if (midLen < 1.0) break;

      const nx = px + (sampMid[0] / midLen) * dirSign * ds;
      const ny = py + (sampMid[1] / midLen) * dirSign * ds;
      const nz = pz + (sampMid[2] / midLen) * dirSign * ds;

      if (Math.abs(nx) > bound || Math.abs(ny) > bound || Math.abs(nz) > bound) {
        break;
      }
      pts.push([nx, ny, nz]);
      px = nx;
      py = ny;
      pz = nz;
    }
    return pts;
  };

  const tubeSpecs: TubeSpecInput[] = [];
  const flowCurves: SampledFlowCurve3D[] = [];
  const baseTubeR =
    Math.max(0.14, Math.min(0.34, halfExtentMm * 0.0038)) *
    Math.max(0.25, Math.min(3.0, radiusScale));

  for (let sIdx = 0; sIdx < seeds.length; sIdx++) {
    const [sx, sy, sz] = seeds[sIdx].pos;
    if (!evalHelicalFieldAt(sx, sy, sz, samp)) continue;
    if (samp[3] <= 0.45) continue;
    if (Math.hypot(samp[0], samp[1], samp[2]) < 1.3) continue;

    const backPts = traceDirection(sx, sy, sz, -1, 175);
    const fwdPts = traceDirection(sx, sy, sz, 1, 175);

    const rawChain: Array<[number, number, number]> = [];
    for (let i = backPts.length - 1; i >= 0; i--) {
      rawChain.push(backPts[i]);
    }
    rawChain.push([sx, sy, sz]);
    for (let i = 0; i < fwdPts.length; i++) {
      rawChain.push(fwdPts[i]);
    }
    if (rawChain.length < 8) continue;

    const sampleCount = 60;
    const resampled = resamplePolylineUniformArc(rawChain, sampleCount, false);
    if (resampled.totalLength < stepMm * 3.5) continue;

    const cols = new Float32Array(sampleCount * 3);
    for (let k = 0; k < sampleCount; k++) {
      const u = k / (sampleCount - 1);
      // Fizyczny gradient wzdłuż pętli toroidalnej:
      // u = 0 (wypływ z północnej gardzieli hiperboloidalnej: ciepły szkarłatno-złoty)
      // u = 0.5 (szeroki płaszcz torusa równikowego: szmaragdowo-turkusowy)
      // u = 1 (zasysanie do południowej gardzieli hiperboloidalnej: głęboki kobalt)
      let r: number;
      let g: number;
      let b: number;
      if (u < 0.5) {
        const t = u * 2;
        r = 0.96 * (1 - t) + 0.16 * t;
        g = 0.34 * (1 - t) + 0.86 * t;
        b = 0.22 * (1 - t) + 0.72 * t;
      } else {
        const t = (u - 0.5) * 2;
        r = 0.16 * (1 - t) + 0.22 * t;
        g = 0.86 * (1 - t) + 0.48 * t;
        b = 0.72 * (1 - t) + 0.98 * t;
      }
      cols[k * 3] = r;
      cols[k * 3 + 1] = g;
      cols[k * 3 + 2] = b;
    }

    // Złote rozproszenie fazowe (ciąg niskiej rozbieżności), aby impulsy na sąsiednich rurkach płynęły falami przestrzennymi
    const phaseOffset = (sIdx * 0.61803398875) % 1.0;
    const tierScale = seeds[sIdx].shellTier === 0 ? 1.05 : seeds[sIdx].shellTier === 1 ? 0.92 : 0.8;

    tubeSpecs.push({
      points: resampled.points,
      tangents: resampled.tangents,
      vertexColors: cols,
      radiusMm: baseTubeR * tierScale,
      closed: false,
      phaseOffset,
      taperEnds: true,
    });

    flowCurves.push({
      points: resampled.points,
      tangents: resampled.tangents,
      baseColor: [0.35, 0.88, 0.96],
      closed: false,
      phaseOffset,
      pointCount: sampleCount,
    });
  }

  return {
    tubeMesh: buildMergedAnimatedTubes(tubeSpecs, 6),
    flowCurves,
    pulsesPerCurve: 3,
  };
}

export function parseHopfionWinding(preset: HopfionWindingPreset): {
  p: number;
  q: number;
  hopfIndexAbs: number;
  shortLabel: string;
} {
  switch (preset) {
    case '2_1':
      return { p: 2, q: 1, hopfIndexAbs: 2, shortLabel: '2:1' };
    case '1_2':
      return { p: 1, q: 2, hopfIndexAbs: 2, shortLabel: '1:2' };
    case '3_2':
      return { p: 3, q: 2, hopfIndexAbs: 6, shortLabel: '3:2' };
    case '1_1':
    default:
      return { p: 1, q: 1, hopfIndexAbs: 1, shortLabel: '1:1' };
  }
}

/**
 * Generuje ścisłe trójwymiarowe rozwłóknienie Hopfa (rzut stereograficzny z S³ ⊂ ℂ² do ℝ³)
 * oraz uogólnione węzły toroidalne Hopfiona (p, q) (Rañada / Arrayás-Trueba) na zagnieżdżonych
 * współosiowych torusach wokół osi dipolowej magnesu.
 *
 * Dla każdej powłoki η ∈ (0, π/2):
 *   u₁ = sin(η) cos(q·s + φ₀),  u₂ = χ sin(η) sin(q·s + φ₀)
 *   u₃ = cos(η) cos(p·s),       u₄ = cos(η) sin(p·s)
 *   (x_loc, y_loc, z_loc) = (R₀ / (1 - u₄)) · (u₁, u₃, u₂)
 * spełnia dokładnie równanie współogniskowego torusa:
 *   (ρ - R₀ / sin(η))² + y_loc² = (R₀ cot(η))²,  gdzie  R_maj² - r_min² = R₀².
 * Dla (p, q) = (1, 1) każde włókno jest płaskim okręgiem Villarceau splecionym z każdym innym włóknem (Q_H = χ·1).
 */
export function generateHopfionFibrationSystem3D(
  volume: OrbitalFieldVolume3D,
  options?: {
    winding?: HopfionWindingPreset;
    chiralitySign?: 1 | -1;
    nestedShellCount?: 1 | 2 | 3;
    fibersPerShell?: number;
    tubeRadiusScale?: number;
  }
): ToroidalFlowSystem3D {
  const { p, q } = parseHopfionWinding(options?.winding ?? '1_1');
  const chirality = options?.chiralitySign ?? 1;
  const shellCount = options?.nestedShellCount ?? 3;
  const radiusScale = Math.max(0.25, Math.min(3.0, options?.tubeRadiusScale ?? 1.0));

  // Wybierz kotwice Hopfionów na podstawie rzeczywistej topologii gardeł sprzężonych układu
  const detectedThroats = detectConjugateFieldTopology3D(volume);
  const primaryThroats = detectedThroats.filter(
    (t) =>
      t.kind === 'dipole_arch' ||
      t.kind === 'ring_bore' ||
      t.kind === 'toroidal_ring_core'
  );

  const anchors: Array<{
    center: [number, number, number];
    axis: [number, number, number];
    scaleR0: number;
  }> = [];

  if (primaryThroats.length === 1) {
    const t = primaryThroats[0];
    let maxSpan = 8;
    for (let i = 0; i < volume.sceneMagnets.length; i++) {
      const it = volume.sceneMagnets[i];
      const d =
        Math.hypot(
          it.center3D[0] - t.center[0],
          it.center3D[1] - t.center[1],
          it.center3D[2] - t.center[2]
        ) + Math.max(it.localHalfFerro[0], it.localHalfFerro[1], it.localHalfFerro[2]);
      if (d > maxSpan) maxSpan = d;
    }
    const r0Single =
      t.kind === 'toroidal_ring_core'
        ? Math.max(14, Math.min(volume.halfExtentMm * 0.42, maxSpan * 0.92))
        : Math.max(14, Math.min(volume.halfExtentMm * 0.34, maxSpan * 1.65));
    anchors.push({
      center: t.center,
      axis: t.axis,
      scaleR0: r0Single,
    });
  } else if (primaryThroats.length > 1) {
    const capped = primaryThroats.slice(0, 4);
    for (let i = 0; i < capped.length; i++) {
      const t = capped[i];
      let nearestDist = volume.halfExtentMm;
      for (let j = 0; j < primaryThroats.length; j++) {
        if (i === j) continue;
        const o = primaryThroats[j];
        const d = Math.hypot(
          o.center[0] - t.center[0],
          o.center[1] - t.center[1],
          o.center[2] - t.center[2]
        );
        if (d > 1e-3 && d < nearestDist) nearestDist = d;
      }
      anchors.push({
        center: t.center,
        axis: t.axis,
        scaleR0: Math.max(6.5, Math.min(nearestDist * 0.44, t.waistA * 3.4)),
      });
    }
  }

  if (anchors.length === 0) {
    anchors.push({
      center: [0, 0, 0],
      axis: volume.primaryAxis3D,
      scaleR0: Math.max(14, volume.halfExtentMm * 0.32),
    });
  }

  // Trzy zagnieżdżone powłoki Hopfa:
  // 0: wewnętrzny pierścień rdzeniowy wokół okręgu ogniskowego R₀ (ciepły złoto-szkarłatny)
  // 1: pośredni torus Clifforda (szmaragdowo-cyjanowy)
  // 2: zewnętrzny wysoki torus lejka hiperboloidalnego (błękitno-fioletowy)
  const allShellConfigs: ReadonlyArray<{
    eta: number;
    colorA: [number, number, number];
    colorB: [number, number, number];
    radiusFactor: number;
  }> = [
    {
      eta: 1.15,
      colorA: [0.98, 0.38, 0.24],
      colorB: [0.98, 0.78, 0.22],
      radiusFactor: 1.04,
    },
    {
      eta: 0.86,
      colorA: [0.12, 0.88, 0.68],
      colorB: [0.24, 0.76, 0.98],
      radiusFactor: 0.92,
    },
    {
      eta: 0.62,
      colorA: [0.32, 0.48, 0.98],
      colorB: [0.76, 0.38, 0.98],
      radiusFactor: 0.78,
    },
  ];

  const activeShells =
    shellCount === 1
      ? [allShellConfigs[1]]
      : shellCount === 2
        ? [allShellConfigs[0], allShellConfigs[1]]
        : allShellConfigs;

  const baseFibers =
    options?.fibersPerShell ??
    (p * q >= 4
      ? anchors.length > 2
        ? 3
        : anchors.length > 1
          ? 4
          : 6
      : anchors.length > 2
        ? 4
        : anchors.length > 1
          ? 6
          : 11);

  const tubeSpecs: TubeSpecInput[] = [];
  const flowCurves: SampledFlowCurve3D[] = [];

  for (let aIdx = 0; aIdx < anchors.length; aIdx++) {
    const anchor = anchors[aIdx];
    const frame = buildOrthonormalFrameFromAxis(anchor.axis);
    const R0 = anchor.scaleR0;
    const baseTubeR = Math.max(0.11, R0 * 0.0082) * radiusScale;

    for (let sIdx = 0; sIdx < activeShells.length; sIdx++) {
      const sh = activeShells[sIdx];
      const sinEta = Math.sin(sh.eta);
      const cosEta = Math.cos(sh.eta);
      const fiberCount = Math.max(2, baseFibers - (sIdx === 2 && p * q > 2 ? 1 : 0));

      for (let fIdx = 0; fIdx < fiberCount; fIdx++) {
        // Pojedynczy węzeł (p, q) sam obiega torus p razy (przesunięcie s -> s + 2π/p daje fazę +2πq/p),
        // więc niezależne, niepokrywające się włókna na tym samym torusie rozkładają φ₀ w przedziale [0, 2π / p)!
        const phi0 = (2 * Math.PI * fIdx) / (p * fiberCount) + (sIdx * 0.26) / p;
        const rawSteps = p * q >= 4 ? 240 : 120;
        const rawLoop: Array<[number, number, number]> = [];

        for (let i = 0; i < rawSteps; i++) {
          const s = (2 * Math.PI * i) / rawSteps;
          const u1 = sinEta * Math.cos(q * s + phi0);
          const u2 = chirality * sinEta * Math.sin(q * s + phi0);
          const u3 = cosEta * Math.cos(p * s);
          const u4 = cosEta * Math.sin(p * s);

          const denom = Math.max(0.06, 1.0 - u4);
          const scale = R0 / denom;
          const xLoc = scale * u1;
          const yLoc = scale * u3;
          const zLoc = scale * u2;

          rawLoop.push([
            anchor.center[0] + xLoc * frame.e1[0] + yLoc * frame.m[0] + zLoc * frame.e2[0],
            anchor.center[1] + xLoc * frame.e1[1] + yLoc * frame.m[1] + zLoc * frame.e2[1],
            anchor.center[2] + xLoc * frame.e1[2] + yLoc * frame.m[2] + zLoc * frame.e2[2],
          ]);
        }

        const sampleCount = p * q >= 4 ? 156 : 78;
        const resampled = resamplePolylineUniformArc(rawLoop, sampleCount, true);
        const cols = new Float32Array(sampleCount * 3);

        for (let k = 0; k < sampleCount; k++) {
          const u = k / (sampleCount - 1);
          const blend = 0.5 + 0.5 * Math.cos(2 * Math.PI * u * p);
          cols[k * 3] = sh.colorA[0] * blend + sh.colorB[0] * (1 - blend);
          cols[k * 3 + 1] = sh.colorA[1] * blend + sh.colorB[1] * (1 - blend);
          cols[k * 3 + 2] = sh.colorA[2] * blend + sh.colorB[2] * (1 - blend);
        }

        const phaseOffset = ((fIdx / fiberCount) + sIdx * 0.3333) % 1.0;

        tubeSpecs.push({
          points: resampled.points,
          tangents: resampled.tangents,
          vertexColors: cols,
          radiusMm: baseTubeR * sh.radiusFactor,
          closed: true,
          phaseOffset,
          taperEnds: false,
        });

        flowCurves.push({
          points: resampled.points,
          tangents: resampled.tangents,
          baseColor: sh.colorB,
          closed: true,
          phaseOffset,
          pointCount: sampleCount,
        });
      }
    }
  }

  return {
    tubeMesh: buildMergedAnimatedTubes(tubeSpecs, 6),
    flowCurves,
    pulsesPerCurve: p * q >= 4 ? 5 : 3,
  };
}

/**
 * Oblicza dyskretną całkę Gaussa liczby splecenia (Linking Number) dwóch zamkniętych krzywych 3D:
 *   Lk(γ₁, γ₂) = (1 / 4π) ∮ ∮ ((r₁ - r₂) / |r₁ - r₂|³) · (dr₁ × dr₂).
 * Dla każdych dwóch różnych okręgów Villarceau rozwłóknienia Hopfa (1,1) daje dokładnie ±1.
 */
export function computeGaussLinkingNumber(
  curveA: Float32Array,
  curveB: Float32Array
): number {
  const nA = curveA.length / 3 - 1;
  const nB = curveB.length / 3 - 1;
  if (nA < 3 || nB < 3) return 0;

  let sum = 0;
  for (let i = 0; i < nA; i++) {
    const ax0 = curveA[i * 3];
    const ay0 = curveA[i * 3 + 1];
    const az0 = curveA[i * 3 + 2];
    const ax1 = curveA[(i + 1) * 3];
    const ay1 = curveA[(i + 1) * 3 + 1];
    const az1 = curveA[(i + 1) * 3 + 2];

    const mxA = 0.5 * (ax0 + ax1);
    const myA = 0.5 * (ay0 + ay1);
    const mzA = 0.5 * (az0 + az1);
    const dAx = ax1 - ax0;
    const dAy = ay1 - ay0;
    const dAz = az1 - az0;

    for (let j = 0; j < nB; j++) {
      const bx0 = curveB[j * 3];
      const by0 = curveB[j * 3 + 1];
      const bz0 = curveB[j * 3 + 2];
      const bx1 = curveB[(j + 1) * 3];
      const by1 = curveB[(j + 1) * 3 + 1];
      const bz1 = curveB[(j + 1) * 3 + 2];

      const mxB = 0.5 * (bx0 + bx1);
      const myB = 0.5 * (by0 + by1);
      const mzB = 0.5 * (bz0 + bz1);
      const dBx = bx1 - bx0;
      const dBy = by1 - by0;
      const dBz = bz1 - bz0;

      const rx = mxA - mxB;
      const ry = myA - myB;
      const rz = mzA - mzB;
      const dist = Math.hypot(rx, ry, rz);
      if (dist < 1e-6) continue;

      const cx = dAy * dBz - dAz * dBy;
      const cy = dAz * dBx - dAx * dBz;
      const cz = dAx * dBy - dAy * dBx;

      sum += (rx * cx + ry * cy + rz * cz) / (dist * dist * dist);
    }
  }

  return sum / (4 * Math.PI);
}

/**
 * Diagonalizacja symetrycznej macierzy 3×3 metodą obrotów Jacobiego.
 * Zwraca wartości własne i ortonormalne wektory własne (kolumny V).
 */
function eigenSymmetric3x3(
  m00: number,
  m01: number,
  m02: number,
  m11: number,
  m12: number,
  m22: number
): {
  values: [number, number, number];
  vectors: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ];
} {
  const A = [
    [m00, m01, m02],
    [m01, m11, m12],
    [m02, m12, m22],
  ];
  const V = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];

  for (let iter = 0; iter < 18; iter++) {
    let p = 0;
    let q = 1;
    let maxOff = Math.abs(A[0][1]);
    if (Math.abs(A[0][2]) > maxOff) {
      maxOff = Math.abs(A[0][2]);
      p = 0;
      q = 2;
    }
    if (Math.abs(A[1][2]) > maxOff) {
      maxOff = Math.abs(A[1][2]);
      p = 1;
      q = 2;
    }
    if (maxOff < 1e-11) break;

    const app = A[p][p];
    const aqq = A[q][q];
    const apq = A[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t =
      tau >= 0
        ? 1 / (tau + Math.hypot(1, tau))
        : -1 / (-tau + Math.hypot(1, tau));
    const c = 1 / Math.hypot(1, t);
    const s = t * c;

    A[p][p] = app - t * apq;
    A[q][q] = aqq + t * apq;
    A[p][q] = 0;
    A[q][p] = 0;

    const r = 3 - p - q;
    const arp = A[r][p];
    const arq = A[r][q];
    A[r][p] = c * arp - s * arq;
    A[p][r] = A[r][p];
    A[r][q] = s * arp + c * arq;
    A[q][r] = A[r][q];

    for (let k = 0; k < 3; k++) {
      const vkp = V[k][p];
      const vkq = V[k][q];
      V[k][p] = c * vkp - s * vkq;
      V[k][q] = s * vkp + c * vkq;
    }
  }

  return {
    values: [A[0][0], A[1][1], A[2][2]],
    vectors: [
      [V[0][0], V[1][0], V[2][0]],
      [V[0][1], V[1][1], V[2][1]],
      [V[0][2], V[1][2], V[2][2]],
    ],
  };
}

/**
 * Wykrywa rzeczywiste trójwymiarowe punkty siodłowe / zera pola magnetycznego w powietrzu
 * pomiędzy wieloma magnesami (np. siodło odpychania N–N lub linia zerowa po słabej stronie szyku Halbacha),
 * klasyfikując je na podstawie wartości własnych bezśladowego jakobianu J_ij = ∂B_i / ∂x_j.
 */
function findMagneticSaddleAnchors3D(
  volume: OrbitalFieldVolume3D,
  assemblyCentroid: [number, number, number],
  maxClusterRadius: number
): ConjugateThroatAnchor3D[] {
  const { dim, halfExtentMm, stepMm, bx, by, bz, solidSdfMm, sceneMagnets } = volume;
  if (sceneMagnets.length < 2 || dim < 12) return [];

  const dim2 = dim * dim;
  const minAirSdf = -0.45;
  const searchRadiusSq = Math.pow(Math.max(18, maxClusterRadius * 1.45), 2);

  const sampleFieldSdf = (
    x: number,
    y: number,
    z: number,
    out: Float64Array
  ): boolean => {
    const fx = (x + halfExtentMm) / stepMm;
    const fy = (y + halfExtentMm) / stepMm;
    const fz = (z + halfExtentMm) / stepMm;
    if (
      fx < 1 ||
      fy < 1 ||
      fz < 1 ||
      fx >= dim - 2 ||
      fy >= dim - 2 ||
      fz >= dim - 2
    ) {
      return false;
    }
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const ty = fy - iy;
    const tz = fz - iz;

    const i000 = iz * dim2 + iy * dim + ix;
    const i100 = i000 + 1;
    const i010 = i000 + dim;
    const i110 = i010 + 1;
    const i001 = i000 + dim2;
    const i101 = i001 + 1;
    const i011 = i001 + dim;
    const i111 = i011 + 1;

    const w000 = (1 - tx) * (1 - ty) * (1 - tz);
    const w100 = tx * (1 - ty) * (1 - tz);
    const w010 = (1 - tx) * ty * (1 - tz);
    const w110 = tx * ty * (1 - tz);
    const w001 = (1 - tx) * (1 - ty) * tz;
    const w101 = tx * (1 - ty) * tz;
    const w011 = (1 - tx) * ty * tz;
    const w111 = tx * ty * tz;

    out[0] =
      bx[i000] * w000 + bx[i100] * w100 + bx[i010] * w010 + bx[i110] * w110 +
      bx[i001] * w001 + bx[i101] * w101 + bx[i011] * w011 + bx[i111] * w111;
    out[1] =
      by[i000] * w000 + by[i100] * w100 + by[i010] * w010 + by[i110] * w110 +
      by[i001] * w001 + by[i101] * w101 + by[i011] * w011 + by[i111] * w111;
    out[2] =
      bz[i000] * w000 + bz[i100] * w100 + bz[i010] * w010 + bz[i110] * w110 +
      bz[i001] * w001 + bz[i101] * w101 + bz[i011] * w011 + bz[i111] * w111;
    out[3] =
      solidSdfMm[i000] * w000 + solidSdfMm[i100] * w100 + solidSdfMm[i010] * w010 + solidSdfMm[i110] * w110 +
      solidSdfMm[i001] * w001 + solidSdfMm[i101] * w101 + solidSdfMm[i011] * w011 + solidSdfMm[i111] * w111;
    return true;
  };

  const candidates: Array<{ x: number; y: number; z: number; bMag: number }> = [];
  const flushSeamAnchors: Array<{
    anchor: ConjugateThroatAnchor3D;
    gradNorm: number;
  }> = [];
  const fSeed = new Float64Array(4);
  const fRim = new Float64Array(4);

  // Bezpośrednie wykrywanie zarówno otwartych szczelin między parami magnesów, jak i płaszczyzn klejenia na styk 0 mm
  // w odpychaniu czołowym (S–S lub N–N), gdzie na parzystych siatkach (dim = 32, 42, 54) sam środek szwu leży między zamaskowanymi węzłami metalu,
  // lecz w powietrzu dookoła obwodu szwu występuje silny, jednoznaczny rozrzut lub zasysanie promieniowe we wszystkich 4 kwadrantach!
  for (let i = 0; i < sceneMagnets.length; i++) {
    for (let j = i + 1; j < sceneMagnets.length; j++) {
      const mi = sceneMagnets[i];
      const mj = sceneMagnets[j];
      const ci = mi.center3D;
      const cj = mj.center3D;
      const dx = cj[0] - ci[0];
      const dy = cj[1] - ci[1];
      const dz = cj[2] - ci[2];
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 1e-3) continue;

      const mx = 0.5 * (ci[0] + cj[0]);
      const my = 0.5 * (ci[1] + cj[1]);
      const mz = 0.5 * (ci[2] + cj[2]);

      const ux = dx / dist;
      const uy = dy / dist;
      const uz = dz / dist;
      const pi = mi.dipoleAxis3D[0] * ux + mi.dipoleAxis3D[1] * uy + mi.dipoleAxis3D[2] * uz;
      const pj = mj.dipoleAxis3D[0] * ux + mj.dipoleAxis3D[1] * uy + mj.dipoleAxis3D[2] * uz;

      if (Math.abs(pi) > 0.75 && Math.abs(pj) > 0.75 && pi * pj < -0.55) {
        const midHasOpenAir = sampleFieldSdf(mx, my, mz, fSeed) && fSeed[3] >= 0.85 * stepMm;
        if (!midHasOpenAir) {
          const frame = buildOrthonormalFrameFromAxis([ux, uy, uz]);
          const maxSpanI = Math.max(mi.localHalfFerro[0], mi.localHalfFerro[1], mi.localHalfFerro[2]);
          const maxSpanJ = Math.max(mj.localHalfFerro[0], mj.localHalfFerro[1], mj.localHalfFerro[2]);
          const rimR = Math.max(maxSpanI, maxSpanJ) + stepMm + 1.5;
          const dirs: Array<[number, number, number]> = [
            frame.e1,
            [-frame.e1[0], -frame.e1[1], -frame.e1[2]],
            frame.e2,
            [-frame.e2[0], -frame.e2[1], -frame.e2[2]],
          ];
          let radialSign = 0;
          let coherentQuads = 0;
          let meanAbsBr = 0;
          for (const dVec of dirs) {
            const rx = mx + dVec[0] * rimR;
            const ry = my + dVec[1] * rimR;
            const rz = mz + dVec[2] * rimR;
            if (sampleFieldSdf(rx, ry, rz, fRim) && fRim[3] > 0.25) {
              const bRad = fRim[0] * dVec[0] + fRim[1] * dVec[1] + fRim[2] * dVec[2];
              if (Math.abs(bRad) > 18) {
                const sgn = Math.sign(bRad);
                if (radialSign === 0) radialSign = sgn;
                if (sgn === radialSign) {
                  coherentQuads++;
                  meanAbsBr += Math.abs(bRad);
                }
              }
            }
          }
          if (coherentQuads === 4) {
            const nearestHalfDist = 0.5 * dist;
            const waistA = Math.max(2.8, Math.min(11.5, nearestHalfDist * 0.45));
            flushSeamAnchors.push({
              gradNorm: (meanAbsBr / 4) * 0.5,
              anchor: {
                center: [mx, my, mz],
                axis: [ux, uy, uz],
                waistA,
                slopeC: waistA * 0.78,
                halfHeight: Math.max(8, Math.min(halfExtentMm * 0.44, nearestHalfDist * 1.35)),
                kind: 'repulsion_buckling',
                includeInertialDisk: true,
                diskOuterRadius: Math.min(halfExtentMm * 0.78, Math.max(waistA * 5.2, rimR * 1.45)),
              },
            });
            continue;
          }
        }
      }

      if (sampleFieldSdf(mx, my, mz, fSeed) && fSeed[3] >= -0.35) {
        const bMid = Math.hypot(fSeed[0], fSeed[1], fSeed[2]);
        if (bMid <= 160) {
          candidates.push({ x: mx, y: my, z: mz, bMag: bMid });
        }
      }
    }
  }

  for (let iz = 2; iz < dim - 2; iz++) {
    const z = -halfExtentMm + iz * stepMm;
    const dzC = z - assemblyCentroid[2];
    for (let iy = 2; iy < dim - 2; iy++) {
      const y = -halfExtentMm + iy * stepMm;
      const dyC = y - assemblyCentroid[1];
      for (let ix = 2; ix < dim - 2; ix++) {
        const idx = iz * dim2 + iy * dim + ix;
        if (solidSdfMm[idx] < minAirSdf) continue;

        const x = -halfExtentMm + ix * stepMm;
        const dxC = x - assemblyCentroid[0];
        if (dxC * dxC + dyC * dyC + dzC * dzC > searchRadiusSq) continue;

        const b2Center =
          bx[idx] * bx[idx] + by[idx] * by[idx] + bz[idx] * bz[idx];
        if (b2Center > 160 * 160) continue;

        let isLocalMin = true;
        let airNeighbors = 0;
        for (let kz = -1; kz <= 1 && isLocalMin; kz++) {
          for (let ky = -1; ky <= 1 && isLocalMin; ky++) {
            for (let kx = -1; kx <= 1; kx++) {
              if (kx === 0 && ky === 0 && kz === 0) continue;
              const nIdx = (iz + kz) * dim2 + (iy + ky) * dim + (ix + kx);
              // Pomijamy sąsiadów zamaskowanych wewnątrz litego metalu (gdzie sztuczne B = 0 blokowało wykrycie siodła przy ściankach!)
              if (solidSdfMm[nIdx] < -0.25) continue;
              airNeighbors++;
              const b2N =
                bx[nIdx] * bx[nIdx] + by[nIdx] * by[nIdx] + bz[nIdx] * bz[nIdx];
              if (b2N < b2Center) {
                isLocalMin = false;
                break;
              }
            }
          }
        }

        if (isLocalMin && airNeighbors >= 6) {
          candidates.push({ x, y, z, bMag: Math.sqrt(b2Center) });
        }
      }
    }
  }

  candidates.sort((a, b) => a.bMag - b.bMag);

  const f0 = new Float64Array(4);
  const fP = new Float64Array(4);
  const fM = new Float64Array(4);
  const hDiff = Math.max(0.45, stepMm * 0.35);
  const dedupDist = Math.max(6.5, stepMm * 1.9);

  // Dokładna ewaluacja niezamaskowanego pola B w powietrzu + dokładnego SDF brył, eliminująca artefakty kołnierza maskującego
  // przy ukośnych ściankach 45° (edgeOn) oraz w wąskich szczelinach stykowych
  const exactLayout = getAssembly3DLayout(
    sceneMagnets.map((sm) => sm.magnet),
    false
  );
  const evalExactAirFieldSdf = (x3: number, y3: number, z3: number, out4: Float64Array): void => {
    const Xf = x3 + volume.origin3D[0];
    const Yf = -(z3 + volume.origin3D[2]);
    const Zf = y3 + volume.origin3D[1];
    let bxf = 0;
    let byf = 0;
    let bzf = 0;
    let minSdf = Infinity;
    for (let mIdx = 0; mIdx < sceneMagnets.length; mIdx++) {
      const pl = exactLayout.placements[mIdx];
      const mag = sceneMagnets[mIdx].magnet;
      const d = singleMagnetSolidSdfFerroMm(Xf, Yf, Zf, pl, mag);
      if (d < minSdf) minSdf = d;
      const c = evalMagnetAt3DCenter(Xf, Yf, Zf, pl.cx, pl.cy, pl.cz, mag);
      bxf += c.bx;
      byf += c.by;
      bzf += c.bz;
    }
    out4[0] = bxf;
    out4[1] = bzf;
    out4[2] = -byf;
    out4[3] = minSdf;
  };

  // Wyznacza dokładny jakobian J_ij = ∂B_i / ∂x_j w powietrzu (z jednostronnym krokiem w powietrzu, gdy sąsiad wchodzi w metal sdf < 0)
  const evalAirJacobian3x3 = (
    px: number,
    py: number,
    pz: number,
    centerB: Float64Array,
    useExactNearWall: boolean,
    outJ: Float64Array
  ): boolean => {
    const sampleFn = (x: number, y: number, z: number, out: Float64Array): boolean => {
      if (useExactNearWall) {
        if (Math.abs(x) > halfExtentMm || Math.abs(y) > halfExtentMm || Math.abs(z) > halfExtentMm) {
          return false;
        }
        evalExactAirFieldSdf(x, y, z, out);
        return true;
      }
      return sampleFieldSdf(x, y, z, out);
    };

    const axes: Array<[number, number, number]> = [
      [hDiff, 0, 0],
      [0, hDiff, 0],
      [0, 0, hDiff],
    ];

    for (let col = 0; col < 3; col++) {
      const [dx, dy, dz] = axes[col];
      const okP = sampleFn(px + dx, py + dy, pz + dz, fP);
      const okM = sampleFn(px - dx, py - dy, pz - dz, fM);
      if (!okP && !okM) return false;

      const pInAir = okP && fP[3] >= -0.02;
      const mInAir = okM && fM[3] >= -0.02;

      if (pInAir && mInAir) {
        outJ[col] = (fP[0] - fM[0]) / (2 * hDiff);
        outJ[3 + col] = (fP[1] - fM[1]) / (2 * hDiff);
        outJ[6 + col] = (fP[2] - fM[2]) / (2 * hDiff);
      } else if (pInAir) {
        outJ[col] = (fP[0] - centerB[0]) / hDiff;
        outJ[3 + col] = (fP[1] - centerB[1]) / hDiff;
        outJ[6 + col] = (fP[2] - centerB[2]) / hDiff;
      } else if (mInAir) {
        outJ[col] = (centerB[0] - fM[0]) / hDiff;
        outJ[3 + col] = (centerB[1] - fM[1]) / hDiff;
        outJ[6 + col] = (centerB[2] - fM[2]) / hDiff;
      } else {
        outJ[col] = 0;
        outJ[3 + col] = 0;
        outJ[6 + col] = 0;
      }
    }
    return true;
  };

  const jac = new Float64Array(9);

  const refined: Array<{
    anchor: ConjugateThroatAnchor3D;
    gradNorm: number;
  }> = [...flushSeamAnchors];

  for (let cIdx = 0; cIdx < candidates.length && cIdx < 28; cIdx++) {
    let px = candidates[cIdx].x;
    let py = candidates[cIdx].y;
    let pz = candidates[cIdx].z;

    let valid = true;
    for (let step = 0; step < 8; step++) {
      if (!sampleFieldSdf(px, py, pz, f0) || f0[3] < -0.85) {
        valid = false;
        break;
      }
      const nearWall = f0[3] < stepMm * 1.45;
      if (nearWall) {
        evalExactAirFieldSdf(px, py, pz, f0);
        if (f0[3] < -0.35) {
          valid = false;
          break;
        }
      }
      const bLen = Math.hypot(f0[0], f0[1], f0[2]);
      if (bLen < 0.08) break;

      if (!evalAirJacobian3x3(px, py, pz, f0, nearWall, jac)) {
        valid = false;
        break;
      }

      const j00 = jac[0], j01 = jac[1], j02 = jac[2];
      const j10 = jac[3], j11 = jac[4], j12 = jac[5];
      const j20 = jac[6], j21 = jac[7], j22 = jac[8];

      // Krok tłumionego Gaussa-Newtona dla B(r) = 0
      const gX = j00 * f0[0] + j10 * f0[1] + j20 * f0[2];
      const gY = j01 * f0[0] + j11 * f0[1] + j21 * f0[2];
      const gZ = j02 * f0[0] + j12 * f0[1] + j22 * f0[2];
      const jNorm2 =
        j00 * j00 + j01 * j01 + j02 * j02 +
        j10 * j10 + j11 * j11 + j12 * j12 +
        j20 * j20 + j21 * j21 + j22 * j22;
      if (jNorm2 < 1e-6) break;

      const stepScale = Math.min(stepMm * 0.75, (bLen / Math.sqrt(jNorm2)) * 0.85);
      const gLen = Math.hypot(gX, gY, gZ) || 1;
      px -= (gX / gLen) * stepScale;
      py -= (gY / gLen) * stepScale;
      pz -= (gZ / gLen) * stepScale;
    }

    if (!valid || !sampleFieldSdf(px, py, pz, f0) || f0[3] < -0.85) continue;
    const nearWallFinal = f0[3] < stepMm * 1.45;
    if (nearWallFinal) {
      evalExactAirFieldSdf(px, py, pz, f0);
      if (f0[3] < -0.25) continue;
    }
    const finalBMag = Math.hypot(f0[0], f0[1], f0[2]);
    if (finalBMag > 48) continue;

    // Odrzuć duplikaty blisko już znalezionego siodła
    let isDup = false;
    for (let r = 0; r < refined.length; r++) {
      const c = refined[r].anchor.center;
      if (Math.hypot(px - c[0], py - c[1], pz - c[2]) < dedupDist) {
        isDup = true;
        break;
      }
    }
    if (isDup) continue;

    if (!evalAirJacobian3x3(px, py, pz, f0, true, jac)) {
      continue;
    }

    const traceThird = (jac[0] + jac[4] + jac[8]) / 3;
    const s00 = jac[0] - traceThird;
    const s11 = jac[4] - traceThird;
    const s22 = jac[8] - traceThird;
    const s01 = 0.5 * (jac[1] + jac[3]);
    const s02 = 0.5 * (jac[2] + jac[6]);
    const s12 = 0.5 * (jac[5] + jac[7]);

    const gradNorm = Math.hypot(
      s00,
      s11,
      s22,
      Math.SQRT2 * s01,
      Math.SQRT2 * s02,
      Math.SQRT2 * s12
    );
    // Odrzuć dalekie, niemal płaskie tło poza strefą realnego zderzenia strumieni
    if (gradNorm < 3.5) continue;

    const eig = eigenSymmetric3x3(s00, s01, s02, s11, s12, s22);
    const absVals = [
      Math.abs(eig.values[0]),
      Math.abs(eig.values[1]),
      Math.abs(eig.values[2]),
    ];
    const maxEig = Math.max(absVals[0], absVals[1], absVals[2]);
    if (maxEig < 2.2) continue;

    const minEig = Math.min(absVals[0], absVals[1], absVals[2]);

    // Odległość do najbliższego magnesu wyznacza naturalną skalę lokalnej gardzieli siodłowej
    let nearestCenterDist = halfExtentMm;
    for (let m = 0; m < sceneMagnets.length; m++) {
      const mc = sceneMagnets[m].center3D;
      const d = Math.hypot(px - mc[0], py - mc[1], pz - mc[2]);
      if (d < nearestCenterDist) nearestCenterDist = d;
    }

    if (minEig < 0.34 * maxEig) {
      // 2D linia X / siodło Halbacha (λ_+ ≈ -λ_-, trzecia wartość własna bliska 0):
      // wybierz oś rozciągania/ściskania bliższą głównej osi układu
      let bestK = 0;
      let bestScore = -1;
      for (let k = 0; k < 3; k++) {
        if (absVals[k] < 0.45 * maxEig) continue;
        const v = eig.vectors[k];
        const align = Math.abs(
          v[0] * volume.primaryAxis3D[0] +
            v[1] * volume.primaryAxis3D[1] +
            v[2] * volume.primaryAxis3D[2]
        );
        const score = absVals[k] * (0.65 + 0.35 * align);
        if (score > bestScore) {
          bestScore = score;
          bestK = k;
        }
      }
      const waistA = Math.max(2.6, Math.min(9.0, nearestCenterDist * 0.3));
      refined.push({
        gradNorm,
        anchor: {
          center: [px, py, pz],
          axis: eig.vectors[bestK],
          waistA,
          slopeC: waistA * 0.96,
          halfHeight: Math.max(8, Math.min(halfExtentMm * 0.38, nearestCenterDist * 1.05)),
          kind: 'saddle_2d_xline',
          includeInertialDisk: false,
        },
      });
    } else {
      // 3D osiowosymetryczne siodło zderzeniowe N–N / S–S (jedna wartość własna przeciwnego znaku do dwóch pozostałych)
      let isoK = 0;
      if (eig.values[0] * eig.values[1] > 0) isoK = 2;
      else if (eig.values[0] * eig.values[2] > 0) isoK = 1;
      else isoK = 0;

      const waistA = Math.max(2.8, Math.min(11.5, nearestCenterDist * 0.36));
      refined.push({
        gradNorm,
        anchor: {
          center: [px, py, pz],
          axis: eig.vectors[isoK],
          waistA,
          slopeC: waistA * 0.78,
          halfHeight: Math.max(8, Math.min(halfExtentMm * 0.44, nearestCenterDist * 1.15)),
          kind: 'repulsion_buckling',
          includeInertialDisk: true,
          diskOuterRadius: Math.min(halfExtentMm * 0.78, Math.max(waistA * 5.2, nearestCenterDist * 1.6)),
        },
      });
    }
  }

  refined.sort((a, b) => b.gradNorm - a.gradNorm);
  return refined.slice(0, 4).map((item) => item.anchor);
}

/**
 * Wyznacza rzeczywiste lokalne gardziele sprzężone i powierzchnie rozdziału pola 3D
 * bez narzucania jednej sztucznej hiperboloidy na wielomagnesowe i niesymetryczne układy.
 */
export function detectConjugateFieldTopology3D(
  volume: OrbitalFieldVolume3D
): ConjugateThroatAnchor3D[] {
  const { sceneMagnets, halfExtentMm } = volume;
  const n = sceneMagnets.length;
  if (n === 0) return [];

  const makeSingleMagnetAnchor = (
    m: Magnet3DScenePlacement,
    heightScale = 1.0,
    includeDisk = true
  ): ConjugateThroatAnchor3D => {
    let rEq = Math.max(4, Math.max(m.localHalfFerro[0], m.localHalfFerro[1]));
    const hPole = Math.max(4, m.localHalfFerro[2]);
    let kind: ConjugateThroatKind = 'dipole_arch';
    if (m.magnet.shape === 'ring') {
      rEq =
        Math.max(4, m.magnet.sizeMm) *
        Math.max(0.2, Math.min(0.82, m.magnet.innerRatio || 0.5)) *
        0.92;
      kind = 'ring_bore';
    }
    const waistA = Math.max(3.2, rEq * (n === 1 ? 0.62 : 0.58));
    const baseHalfH =
      n === 1
        ? Math.min(halfExtentMm * 0.78, Math.max(hPole * 3.4, halfExtentMm * 0.56))
        : Math.min(halfExtentMm * 0.58, Math.max(hPole * 3.2, rEq * 3.4) * heightScale);
    return {
      center: m.center3D,
      axis: n === 1 ? volume.primaryAxis3D : m.dipoleAxis3D,
      waistA,
      slopeC: waistA * 0.96,
      halfHeight: baseHalfH,
      kind,
      includeInertialDisk: includeDisk,
      diskOuterRadius: Math.min(halfExtentMm * 0.82, waistA * 4.4),
    };
  };

  if (n === 1) {
    return [makeSingleMagnetAnchor(sceneMagnets[0], 1.0, true)];
  }

  // Środek geometryczny i rozpiętość klastra
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (let i = 0; i < n; i++) {
    cx += sceneMagnets[i].center3D[0];
    cy += sceneMagnets[i].center3D[1];
    cz += sceneMagnets[i].center3D[2];
  }
  cx /= n;
  cy /= n;
  cz /= n;
  const centroid: [number, number, number] = [cx, cy, cz];

  let maxClusterR = 0;
  let minClusterR = Infinity;
  let sumClusterR = 0;
  for (let i = 0; i < n; i++) {
    const c = sceneMagnets[i].center3D;
    const r = Math.hypot(c[0] - cx, c[1] - cy, c[2] - cz);
    if (r > maxClusterR) maxClusterR = r;
    if (r < minClusterR) minClusterR = r;
    sumClusterR += r;
  }
  const meanClusterR = sumClusterR / n;

  // 1. Układ współśrodkowy (np. matrioszka: walec + pierścienie w jednym środku)
  if (maxClusterR < 2.5) {
    const rEq = Math.max(7, halfExtentMm * 0.14);
    const waistA = Math.max(3.6, rEq * 0.62);
    return [
      {
        center: centroid,
        axis: volume.primaryAxis3D,
        waistA,
        slopeC: waistA * 0.96,
        halfHeight: Math.min(halfExtentMm * 0.78, halfExtentMm * 0.56),
        kind: 'dipole_arch',
        includeInertialDisk: true,
        diskOuterRadius: Math.min(halfExtentMm * 0.82, waistA * 4.4),
      },
    ];
  }

  // 2. Zwarta kolumna współosiowa o zgodnym zwrocie namagnesowania (np. sztabka złożona ze sklejonych kostek)
  const refAxis = sceneMagnets[0].dipoleAxis3D;
  let allCollinearSameDir = true;
  let maxBodyR = 4;
  for (let i = 0; i < n; i++) {
    const it = sceneMagnets[i];
    const rB = Math.max(it.localHalfFerro[0], it.localHalfFerro[1], it.localHalfFerro[2]);
    if (rB > maxBodyR) maxBodyR = rB;
    const dotA =
      it.dipoleAxis3D[0] * refAxis[0] +
      it.dipoleAxis3D[1] * refAxis[1] +
      it.dipoleAxis3D[2] * refAxis[2];
    if (dotA < 0.95) {
      allCollinearSameDir = false;
      break;
    }
    const dx = it.center3D[0] - cx;
    const dy = it.center3D[1] - cy;
    const dz = it.center3D[2] - cz;
    const proj = dx * refAxis[0] + dy * refAxis[1] + dz * refAxis[2];
    const perp = Math.hypot(
      dx - proj * refAxis[0],
      dy - proj * refAxis[1],
      dz - proj * refAxis[2]
    );
    if (perp > maxBodyR * 0.45) {
      allCollinearSameDir = false;
      break;
    }
  }
  if (allCollinearSameDir) {
    const projs = sceneMagnets
      .map(
        (it) =>
          (it.center3D[0] - cx) * refAxis[0] +
          (it.center3D[1] - cy) * refAxis[1] +
          (it.center3D[2] - cz) * refAxis[2]
      )
      .sort((a, b) => a - b);
    let maxStep = 0;
    for (let i = 1; i < projs.length; i++) {
      if (projs[i] - projs[i - 1] > maxStep) maxStep = projs[i] - projs[i - 1];
    }
    if (maxStep <= maxBodyR * 2.65) {
      const waistA = Math.max(3.8, maxBodyR * 0.72);
      return [
        {
          center: centroid,
          axis: refAxis,
          waistA,
          slopeC: waistA * 0.96,
          halfHeight: Math.min(halfExtentMm * 0.78, Math.max(maxClusterR * 1.65, halfExtentMm * 0.56)),
          kind: 'dipole_arch',
          includeInertialDisk: true,
          diskOuterRadius: Math.min(halfExtentMm * 0.82, waistA * 4.6),
        },
      ];
    }
  }

  // 3. Zamknięty pierścień wielomagnesowy (np. 12-segmentowy pierścień skośny Markoulakisa)
  if (n >= 6 && meanClusterR >= 12 && (maxClusterR - minClusterR) / meanClusterR < 0.25) {
    let c00 = 0, c01 = 0, c02 = 0, c11 = 0, c12 = 0, c22 = 0;
    for (let i = 0; i < n; i++) {
      const dx = sceneMagnets[i].center3D[0] - cx;
      const dy = sceneMagnets[i].center3D[1] - cy;
      const dz = sceneMagnets[i].center3D[2] - cz;
      c00 += dx * dx;
      c01 += dx * dy;
      c02 += dx * dz;
      c11 += dy * dy;
      c12 += dy * dz;
      c22 += dz * dz;
    }
    const covEig = eigenSymmetric3x3(c00, c01, c02, c11, c12, c22);
    let minK = 0;
    if (covEig.values[1] < covEig.values[minK]) minK = 1;
    if (covEig.values[2] < covEig.values[minK]) minK = 2;
    const trace = covEig.values[0] + covEig.values[1] + covEig.values[2];
    if (trace > 1e-3 && covEig.values[minK] / trace < 0.08) {
      let ringNormal = covEig.vectors[minK];
      if (ringNormal[1] < 0) {
        ringNormal = [-ringNormal[0], -ringNormal[1], -ringNormal[2]];
      }
      const waistA = Math.max(4.5, (meanClusterR - maxBodyR) * 0.58);
      return [
        {
          center: centroid,
          axis: ringNormal,
          waistA,
          slopeC: waistA * 0.96,
          halfHeight: Math.min(halfExtentMm * 0.76, Math.max(meanClusterR * 1.4, halfExtentMm * 0.52)),
          kind: 'toroidal_ring_core',
          includeInertialDisk: true,
          diskOuterRadius: Math.min(halfExtentMm * 0.85, meanClusterR * 1.65),
        },
      ];
    }
  }

  // 4. Ogólne układy wielomagnesowe i niesymetryczne (pary ze szczeliną, odpychanie N–N, szyki Halbacha 3× i 9×):
  //    lokalne gardziele biegunowe na głównych bryłach + rzeczywiste punkty siodłowe w powietrzu!
  const anchors: ConjugateThroatAnchor3D[] = [];

  // W układach typu Halbacha (gdzie część magnesów stoi wzdłuż osi głównej, a część leży poprzecznie jako mostki spinające)
  // wyróżnij bryły biegunowe zgodne z osią główną, aby nie nakładać zbędnych poziomych lejków na mostki.
  const polarAligned = sceneMagnets.filter((it) => {
    const align = Math.abs(
      it.dipoleAxis3D[0] * volume.primaryAxis3D[0] +
        it.dipoleAxis3D[1] * volume.primaryAxis3D[1] +
        it.dipoleAxis3D[2] * volume.primaryAxis3D[2]
    );
    return align >= 0.68;
  });
  const hasOrthogonalBridges =
    n >= 3 && polarAligned.length >= 2 && polarAligned.length < n;

  const bodyCandidates = hasOrthogonalBridges ? polarAligned : sceneMagnets;
  const maxBodyAnchors = 5;
  const stride =
    bodyCandidates.length <= maxBodyAnchors
      ? 1
      : (bodyCandidates.length - 1) / (maxBodyAnchors - 1);

  for (let k = 0; k < Math.min(maxBodyAnchors, bodyCandidates.length); k++) {
    const idx = Math.min(bodyCandidates.length - 1, Math.round(k * stride));
    anchors.push(
      makeSingleMagnetAnchor(
        bodyCandidates[idx],
        hasOrthogonalBridges ? 1.15 : 1.0,
        bodyCandidates.length <= 3
      )
    );
  }

  const saddleAnchors = findMagneticSaddleAnchors3D(volume, centroid, maxClusterR);
  for (let s = 0; s < saddleAnchors.length; s++) {
    anchors.push(saddleAnchors[s]);
  }

  return anchors;
}

/**
 * Oblicza ilościowy raport rzeczywistej cyrkulacji obwodowej B_φ i skrętności śrubowej pola B(r).
 * Odróżnia pola czysto poloidalne (gdzie cyrkulacja obwodowa znosi się w symetrii lustrzanej,
 * a tryby Wir / Hopfion są modelową nakładką topologiczną) od układów fizycznie chiralnych
 * (np. 12-segmentowy pierścień skośny wytwarzający domknięty strumień obwodowy B_φ w 8 sektorach).
 */
export function evaluateIntrinsicFieldChirality(
  volume: OrbitalFieldVolume3D,
  primaryAnchor?: ConjugateThroatAnchor3D
): IntrinsicFieldChiralityReport {
  const { dim, halfExtentMm, stepMm, bx, by, bz, solidSdfMm, sceneMagnets } = volume;
  const n = sceneMagnets.length;
  if (n === 0 || dim < 8) {
    return {
      hasIntrinsicToroidalField: false,
      toroidalToTotalRatio: 0,
      signedAzimuthalCirculation: 0,
      openAirCirculationRatio: 0,
      meanTwistAngleDeg: 0,
      helicitySign: 1,
    };
  }

  let cx = 0;
  let cy = 0;
  let cz = 0;
  let maxBodyHalfSpan = 2.0;
  for (let i = 0; i < n; i++) {
    cx += sceneMagnets[i].center3D[0];
    cy += sceneMagnets[i].center3D[1];
    cz += sceneMagnets[i].center3D[2];
    const hMax = Math.max(
      sceneMagnets[i].localHalfFerro[0],
      sceneMagnets[i].localHalfFerro[1],
      sceneMagnets[i].localHalfFerro[2]
    );
    if (hMax > maxBodyHalfSpan) maxBodyHalfSpan = hMax;
  }
  cx /= n;
  cy /= n;
  cz /= n;

  // Zbierz osie kandydujące (kotwica główna, normalna płaszczyzny układu wielomagnesowego, oś główna momentu)
  const candidateAxes: Array<[number, number, number]> = [];
  if (primaryAnchor) {
    candidateAxes.push(primaryAnchor.axis);
  }
  if (n >= 3) {
    let c00 = 0, c01 = 0, c02 = 0, c11 = 0, c12 = 0, c22 = 0;
    for (let i = 0; i < n; i++) {
      const dx = sceneMagnets[i].center3D[0] - cx;
      const dy = sceneMagnets[i].center3D[1] - cy;
      const dz = sceneMagnets[i].center3D[2] - cz;
      c00 += dx * dx;
      c01 += dx * dy;
      c02 += dx * dz;
      c11 += dy * dy;
      c12 += dy * dz;
      c22 += dz * dz;
    }
    const covEig = eigenSymmetric3x3(c00, c01, c02, c11, c12, c22);
    let minK = 0;
    if (covEig.values[1] < covEig.values[minK]) minK = 1;
    if (covEig.values[2] < covEig.values[minK]) minK = 2;
    let normAx = covEig.vectors[minK];
    if (normAx[1] < 0) normAx = [-normAx[0], -normAx[1], -normAx[2]];
    candidateAxes.push(normAx);
  }
  candidateAxes.push(volume.primaryAxis3D);

  const dim2 = dim * dim;
  const sampleStride = dim >= 36 ? 2 : 1;

  let bestReport: IntrinsicFieldChiralityReport = {
    hasIntrinsicToroidalField: false,
    toroidalToTotalRatio: 0,
    signedAzimuthalCirculation: 0,
    openAirCirculationRatio: 0,
    meanTwistAngleDeg: 0,
    helicitySign: 1,
  };
  let bestCoherentScore = -1;

  for (let aIdx = 0; aIdx < candidateAxes.length; aIdx++) {
    const frame = buildOrthonormalFrameFromAxis(candidateAxes[aIdx]);
    const [ax, ay, az] = frame.m;

    let sumWeightB2 = 0;
    let sumAbsBPhi = 0;
    let sumSignedBPhi = 0;
    let sumPoloidal = 0;
    const sectorSigned = new Float64Array(8);
    const sectorWeight = new Float64Array(8);

    for (let iz = 1; iz < dim - 1; iz += sampleStride) {
      const z = -halfExtentMm + iz * stepMm - cz;
      for (let iy = 1; iy < dim - 1; iy += sampleStride) {
        const y = -halfExtentMm + iy * stepMm - cy;
        for (let ix = 1; ix < dim - 1; ix += sampleStride) {
          const idx = iz * dim2 + iy * dim + ix;
          if (solidSdfMm[idx] < -6.0) continue;

          const xWorld = -halfExtentMm + ix * stepMm;
          const yWorld = y + cy;
          const zWorld = z + cz;
          const x = xWorld - cx;
          const zAx = x * ax + y * ay + z * az;
          const rx = x - zAx * ax;
          const ry = y - zAx * ay;
          const rz = z - zAx * az;
          const rho = Math.hypot(rx, ry, rz);
          if (rho < Math.max(2.5, stepMm)) continue;

          let bvx = bx[idx];
          let bvy = by[idx];
          let bvz = bz[idx];

          // Wewnątrz litego metalu lub w kołnierzu maskującym izopowierzchni ewaluujemy ŚCISŁE pole magnetostatyczne B = H + M
          // z analitycznego rozwiązania evalMagnetAt3DCenter (bez żadnych heurystyk 0.65 * B_r):
          // W płaszczyźnie pierścienia ∮ B·dl = ∮ H·dl + ∮ M·dl = ∮ M·dl != 0, podczas gdy w otwartym powietrzu ∮ B·dl = ∮ H·dl = 0.
          if (solidSdfMm[idx] < stepMm * 0.95) {
            const Xf = xWorld + volume.origin3D[0];
            const Yf = -(zWorld + volume.origin3D[2]);
            const Zf = yWorld + volume.origin3D[1];
            let bxf = 0;
            let byf = 0;
            let bzf = 0;
            for (let m = 0; m < n; m++) {
              const sm = sceneMagnets[m];
              const mcx = sm.center3D[0] + volume.origin3D[0];
              const mcy = -(sm.center3D[2] + volume.origin3D[2]);
              const mcz = sm.center3D[1] + volume.origin3D[1];
              const c = evalMagnetAt3DCenter(Xf, Yf, Zf, mcx, mcy, mcz, sm.magnet);
              bxf += c.bx;
              byf += c.by;
              bzf += c.bz;
            }
            bvx = bxf;
            bvy = bzf;
            bvz = -byf;
          }

          const bMag = Math.hypot(bvx, bvy, bvz);
          if (bMag < 2.0) continue;

          const ePhiX = (ay * rz - az * ry) / rho;
          const ePhiY = (az * rx - ax * rz) / rho;
          const ePhiZ = (ax * ry - ay * rx) / rho;

          const bPhi = bvx * ePhiX + bvy * ePhiY + bvz * ePhiZ;
          const bAx = bvx * ax + bvy * ay + bvz * az;
          const bRho = (bvx * rx + bvy * ry + bvz * rz) / rho;
          const bPol = Math.hypot(bAx, bRho);

          const w = bMag;
          sumWeightB2 += w * bMag;
          sumAbsBPhi += w * Math.abs(bPhi);
          sumSignedBPhi += w * bPhi;
          sumPoloidal += w * bPol;

          const u1 = rx * frame.e1[0] + ry * frame.e1[1] + rz * frame.e1[2];
          const u2 = rx * frame.e2[0] + ry * frame.e2[1] + rz * frame.e2[2];
          let ang = Math.atan2(u2, u1);
          if (ang < 0) ang += 2 * Math.PI;
          const sec = Math.min(7, Math.floor((ang / (2 * Math.PI)) * 8));
          sectorSigned[sec] += w * bPhi;
          sectorWeight[sec] += w * bMag;
        }
      }
    }

    if (sumWeightB2 < 1e-6) continue;

    // Ścisła kontrola prawa Ampère'a ∮ B·dl = ∮ H·dl = 0 na zamkniętej pętli kołowej w czystym powietrzu nad układem (bez wag |B|):
    const rLoop = Math.max(8, Math.min(halfExtentMm * 0.45, 22));
    const zAir = maxBodyHalfSpan + 4.5;
    let loopSignedSum = 0;
    let loopAbsSum = 0;
    const loopSteps = 72;
    for (let k = 0; k < loopSteps; k++) {
      const phi = (2 * Math.PI * k) / loopSteps;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      const rx = rLoop * (cosP * frame.e1[0] + sinP * frame.e2[0]);
      const ry = rLoop * (cosP * frame.e1[1] + sinP * frame.e2[1]);
      const rz = rLoop * (cosP * frame.e1[2] + sinP * frame.e2[2]);
      const px3 = cx + rx + zAir * ax;
      const py3 = cy + ry + zAir * ay;
      const pz3 = cz + rz + zAir * az;

      const Xf = px3 + volume.origin3D[0];
      const Yf = -(pz3 + volume.origin3D[2]);
      const Zf = py3 + volume.origin3D[1];
      let bxf = 0;
      let byf = 0;
      let bzf = 0;
      for (let m = 0; m < n; m++) {
        const sm = sceneMagnets[m];
        const mcx = sm.center3D[0] + volume.origin3D[0];
        const mcy = -(sm.center3D[2] + volume.origin3D[2]);
        const mcz = sm.center3D[1] + volume.origin3D[1];
        const c = evalMagnetAt3DCenter(Xf, Yf, Zf, mcx, mcy, mcz, sm.magnet);
        bxf += c.bx;
        byf += c.by;
        bzf += c.bz;
      }
      const bvx = bxf;
      const bvy = bzf;
      const bvz = -byf;
      const tPhiX = -sinP * frame.e1[0] + cosP * frame.e2[0];
      const tPhiY = -sinP * frame.e1[1] + cosP * frame.e2[1];
      const tPhiZ = -sinP * frame.e1[2] + cosP * frame.e2[2];
      loopSignedSum += bvx * tPhiX + bvy * tPhiY + bvz * tPhiZ;
      loopAbsSum += Math.hypot(bvx, bvy, bvz);
    }
    const openAirCirc = loopAbsSum > 1e-6 ? Math.abs(loopSignedSum) / loopAbsSum : 0;

    const signedCirc = sumSignedBPhi / sumWeightB2;
    const absTorRatio = sumAbsBPhi / sumWeightB2;
    const polRatio = sumPoloidal / sumWeightB2;
    const domSign: 1 | -1 = signedCirc >= 0 ? 1 : -1;

    let coherentSectors = 0;
    let activeSectors = 0;
    for (let s = 0; s < 8; s++) {
      if (sectorWeight[s] > sumWeightB2 * 0.02) {
        activeSectors++;
        if ((sectorSigned[s] / sectorWeight[s]) * domSign > 0.05) {
          coherentSectors++;
        }
      }
    }

    const isFullLoopToroidal =
      activeSectors >= 7 &&
      coherentSectors >= 7 &&
      Math.abs(signedCirc) >= 0.09;

    const score = (isFullLoopToroidal ? 10 : 0) + Math.abs(signedCirc) * (coherentSectors / 8);
    if (score > bestCoherentScore) {
      bestCoherentScore = score;
      const twistDeg = (Math.atan2(Math.abs(signedCirc), Math.max(1e-4, polRatio)) * 180) / Math.PI;
      bestReport = {
        hasIntrinsicToroidalField: isFullLoopToroidal,
        toroidalToTotalRatio: isFullLoopToroidal ? absTorRatio : 0,
        signedAzimuthalCirculation: isFullLoopToroidal ? signedCirc : 0,
        openAirCirculationRatio: openAirCirc,
        meanTwistAngleDeg: isFullLoopToroidal ? twistDeg : 0,
        helicitySign: domSign,
      };
    }
  }

  return bestReport;
}

/**
 * Buduje sprzężoną geometrię hiperboloidy jednopowłokowej (powierzchni podwójnie prostokreślnej),
 * równikowej płaszczyzny bezwładności (dysku węzłowego) oraz obwodowych prądów krawędziowych Distintiego.
 */
export function extractHyperboloidAndInertialGeometry3D(
  volume: OrbitalFieldVolume3D,
  options?: {
    chiralitySign?: 1 | -1;
    tubeRadiusScale?: number;
  }
): HyperboloidAndInertialData3D {
  const chirality = options?.chiralitySign ?? 1;
  const radiusScale = Math.max(0.25, Math.min(3.0, options?.tubeRadiusScale ?? 1.0));
  const { sceneMagnets, halfExtentMm } = volume;

  const surfPos: number[] = [];
  const surfNorm: number[] = [];
  const surfAxial: number[] = [];
  const surfIdx: number[] = [];

  const rulePos: number[] = [];
  const ruleCol: number[] = [];

  const diskPos: number[] = [];
  const diskNorm: number[] = [];
  const diskRad: number[] = [];
  const diskIdx: number[] = [];

  const edgeTubeSpecs: TubeSpecInput[] = [];
  const edgeFlowCurves: SampledFlowCurve3D[] = [];

  // 1. Wyznacz lokalne gardziele sprzężone i siodła pola 3D:
  //    (x_loc² + z_loc²) / a² - y_loc² / c² = 1
  const hypAnchors = detectConjugateFieldTopology3D(volume);

  for (let hIdx = 0; hIdx < hypAnchors.length; hIdx++) {
    const h = hypAnchors[hIdx];
    const frame = buildOrthonormalFrameFromAxis(h.axis);
    const a = h.waistA;
    const c = h.slopeC;
    const H = h.halfHeight;

    // A. Gładka siatka obrotowa hiperboloidy: ρ(y) = a · √(1 + y² / c²)
    const ySegs = 28;
    const thSegs = 40;
    const baseV = surfPos.length / 3;

    for (let iy = 0; iy <= ySegs; iy++) {
      const vNorm = -1 + (2 * iy) / ySegs; // -1 (biegun S) .. 0 (przewężenie równikowe) .. +1 (biegun N)
      const y = vNorm * H;
      const rho = a * Math.sqrt(1 + (y * y) / (c * c));
      // Wektor normalny do f(ρ, y) = ρ²/a² - y²/c² - 1 = 0 to (2ρ/a², -2y/c²)
      const nrLocal = rho / (a * a);
      const nyLocal = -y / (c * c);
      const nLen = Math.hypot(nrLocal, nyLocal) || 1;
      const nRad = nrLocal / nLen;
      const nAx = nyLocal / nLen;

      for (let it = 0; it < thSegs; it++) {
        const theta = (2 * Math.PI * it) / thSegs;
        const ct = Math.cos(theta);
        const st = Math.sin(theta);

        const rx = ct * frame.e1[0] + st * frame.e2[0];
        const ry = ct * frame.e1[1] + st * frame.e2[1];
        const rz = ct * frame.e1[2] + st * frame.e2[2];

        surfPos.push(
          h.center[0] + rho * rx + y * frame.m[0],
          h.center[1] + rho * ry + y * frame.m[1],
          h.center[2] + rho * rz + y * frame.m[2]
        );
        surfNorm.push(
          nRad * rx + nAx * frame.m[0],
          nRad * ry + nAx * frame.m[1],
          nRad * rz + nAx * frame.m[2]
        );
        surfAxial.push(vNorm);
      }
    }

    for (let iy = 0; iy < ySegs; iy++) {
      const r0 = baseV + iy * thSegs;
      const r1 = baseV + (iy + 1) * thSegs;
      for (let it = 0; it < thSegs; it++) {
        const itNext = (it + 1) % thSegs;
        surfIdx.push(r0 + it, r1 + it, r0 + itNext);
        surfIdx.push(r0 + itNext, r1 + it, r1 + itNext);
      }
    }

    // B. Dwie przecinające się rodziny DOKŁADNIE PROSTYCH tworzących hiperboloidy jednopowłokowej:
    //    r_±(y, θ₀) = center + y·m + (a cos θ₀ ∓ (a/c) y sin θ₀)·e₁ + (a sin θ₀ ± (a/c) y cos θ₀)·e₂
    const rulingsCount = 16;
    const slope = a / c;
    for (const familySign of [1, -1] as const) {
      for (let k = 0; k < rulingsCount; k++) {
        const th0 = (2 * Math.PI * k) / rulingsCount;
        const ct = Math.cos(th0);
        const st = Math.sin(th0);

        const ptAtY = (yVal: number): [number, number, number] => {
          const xLoc = a * ct - familySign * chirality * slope * yVal * st;
          const zLoc = a * st + familySign * chirality * slope * yVal * ct;
          return [
            h.center[0] + xLoc * frame.e1[0] + yVal * frame.m[0] + zLoc * frame.e2[0],
            h.center[1] + xLoc * frame.e1[1] + yVal * frame.m[1] + zLoc * frame.e2[1],
            h.center[2] + xLoc * frame.e1[2] + yVal * frame.m[2] + zLoc * frame.e2[2],
          ];
        };

        const pBot = ptAtY(-H);
        const pMid = ptAtY(0);
        const pTop = ptAtY(H);

        // Od ujścia południowego (-H, chłodny fiolet/błękit) do przewężenia równikowego (0, jasny biało-cyjanowy punkt zerowy)
        // i od ujścia północnego (+H, ciepły róż/złoto) do przewężenia równikowego (0)
        const cTop: [number, number, number] = familySign > 0 ? [0.98, 0.56, 0.78] : [0.56, 0.84, 0.99];
        const cWaist: [number, number, number] = [0.94, 0.98, 1.0];
        const cBot: [number, number, number] = familySign > 0 ? [0.46, 0.62, 0.99] : [0.76, 0.52, 0.98];

        rulePos.push(pTop[0], pTop[1], pTop[2], pMid[0], pMid[1], pMid[2]);
        ruleCol.push(cTop[0], cTop[1], cTop[2], cWaist[0], cWaist[1], cWaist[2]);

        rulePos.push(pMid[0], pMid[1], pMid[2], pBot[0], pBot[1], pBot[2]);
        ruleCol.push(cWaist[0], cWaist[1], cWaist[2], cBot[0], cBot[1], cBot[2]);
      }
    }

    // C. Dysk równikowej płaszczyzny bezwładności (y_loc = 0, od r_in = a do r_out)
    const addInertialAnnulus = (
      center: [number, number, number],
      axis: [number, number, number],
      rIn: number,
      rOut: number
    ) => {
      const fr = buildOrthonormalFrameFromAxis(axis);
      const segs = 56;
      const bIdx = diskPos.length / 3;
      for (let i = 0; i <= segs; i++) {
        const ang = (2 * Math.PI * i) / segs;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const ux = ca * fr.e1[0] + sa * fr.e2[0];
        const uy = ca * fr.e1[1] + sa * fr.e2[1];
        const uz = ca * fr.e1[2] + sa * fr.e2[2];

        diskPos.push(center[0] + rIn * ux, center[1] + rIn * uy, center[2] + rIn * uz);
        diskNorm.push(fr.m[0], fr.m[1], fr.m[2]);
        diskRad.push(0);

        diskPos.push(center[0] + rOut * ux, center[1] + rOut * uy, center[2] + rOut * uz);
        diskNorm.push(fr.m[0], fr.m[1], fr.m[2]);
        diskRad.push(1);
      }
      for (let i = 0; i < segs; i++) {
        const i0 = bIdx + i * 2;
        diskIdx.push(i0, i0 + 1, i0 + 2);
        diskIdx.push(i0 + 2, i0 + 1, i0 + 3);
      }
    };

    if (h.includeInertialDisk) {
      const rIn = h.kind === 'repulsion_buckling' ? 0.6 : a * 0.98;
      const rOut = h.diskOuterRadius ?? Math.min(halfExtentMm * 0.82, a * 4.4);
      addInertialAnnulus(h.center, h.axis, rIn, rOut);
    }
  }

  // 2. Wstęgi prądów krawędziowych Distintiego (rozdz. 8 „New Magnetism”):
  //    J_edge = M × n_wall biegnie wzdłuż równika ścianki bocznej magnesu (a w otworze pierścienia — w przeciwną stronę!)
  const pushEdgeLoop = (
    rawPts: Array<[number, number, number]>,
    colorRGB: [number, number, number],
    tubeR: number,
    phaseOffset: number
  ) => {
    const res = resamplePolylineUniformArc(rawPts, 52, true);
    if (res.totalLength < 2) return;
    const cols = new Float32Array(52 * 3);
    for (let k = 0; k < 52; k++) {
      cols[k * 3] = colorRGB[0];
      cols[k * 3 + 1] = colorRGB[1];
      cols[k * 3 + 2] = colorRGB[2];
    }
    edgeTubeSpecs.push({
      points: res.points,
      tangents: res.tangents,
      vertexColors: cols,
      radiusMm: tubeR,
      closed: true,
      phaseOffset,
      taperEnds: false,
    });
    edgeFlowCurves.push({
      points: res.points,
      tangents: res.tangents,
      baseColor: colorRGB,
      closed: true,
      phaseOffset,
      pointCount: 52,
    });
  };

  for (let mIdx = 0; mIdx < sceneMagnets.length; mIdx++) {
    const item: Magnet3DScenePlacement = sceneMagnets[mIdx];
    const m = item.magnet;
    const frame = buildOrthonormalFrameFromAxis(item.dipoleAxis3D);
    const tubeR = Math.max(0.14, Math.min(0.32, m.sizeMm * 0.024)) * radiusScale;

    const pushRoundedRectLoop = (
      center: [number, number, number],
      uAxis: [number, number, number],
      vAxis: [number, number, number],
      hu: number,
      hv: number,
      colorRGB: [number, number, number],
      rTube: number,
      phase: number
    ) => {
      const cornerR = Math.min(hu, hv) * 0.22;
      const iu = Math.max(0.05, hu - cornerR);
      const iv = Math.max(0.05, hv - cornerR);
      const corners: Array<[number, number, number]> = [
        [iu, iv, 0],
        [-iu, iv, Math.PI * 0.5],
        [-iu, -iv, Math.PI],
        [iu, -iv, Math.PI * 1.5],
      ];
      const rectPts: Array<[number, number, number]> = [];
      for (let cIdx = 0; cIdx < 4; cIdx++) {
        const [cu, cv, aStart] = corners[cIdx];
        for (let s = 0; s <= 6; s++) {
          const ang = aStart + (Math.PI * 0.5 * s) / 6;
          const u = cu + cornerR * Math.cos(ang);
          const v = cv + cornerR * Math.sin(ang);
          rectPts.push([
            center[0] + u * uAxis[0] + v * vAxis[0],
            center[1] + u * uAxis[1] + v * vAxis[1],
            center[2] + u * uAxis[2] + v * vAxis[2],
          ]);
        }
      }
      pushEdgeLoop(rectPts, colorRGB, rTube, phase);
    };

    if ((m.shape === 'cylinder' || m.shape === 'ring') && m.orientation === 'diametric') {
      // Walec i pierścień namagnesowane średnicowo (M prostopadle do osi walca +Y):
      // przekrój bryły prostopadły do wektora M nie jest kołem o promieniu R, lecz prostokątem 2R × 2L ograniczonym
      // z góry i z dołu przez płaskie podstawy ±L — pętla J_edge = M × n_wall biegnie po obwodzie przekroju osiowego bez wystawania w powietrze!
      const rOut = Math.max(m.shape === 'ring' ? 4 : 2, m.sizeMm) + tubeR * 1.15;
      const halfH = Math.max(2, m.thicknessMm) + tubeR * 1.15;
      // Oś pionowa walca +Y oraz oś pozioma b1 = Y × m tworzą prawoskrętną bazę (b1 × Y = m)
      const cosY = Math.cos(item.yawRad);
      const sinY = Math.sin(item.yawRad);
      let b1: [number, number, number] = [cosY, 0, -sinY];
      const dotM = b1[0] * frame.m[0] + b1[1] * frame.m[1] + b1[2] * frame.m[2];
      b1 = [b1[0] - dotM * frame.m[0], b1[1] - dotM * frame.m[1], b1[2] - dotM * frame.m[2]];
      const b1Len = Math.hypot(b1[0], b1[1], b1[2]) || 1;
      b1 = [b1[0] / b1Len, b1[1] / b1Len, b1[2] / b1Len];
      const b2: [number, number, number] = [
        frame.m[1] * b1[2] - frame.m[2] * b1[1],
        frame.m[2] * b1[0] - frame.m[0] * b1[2],
        frame.m[0] * b1[1] - frame.m[1] * b1[0],
      ];

      if (m.shape === 'cylinder') {
        pushRoundedRectLoop(item.center3D, b1, b2, rOut, halfH, [1.0, 0.76, 0.16], tubeR, (mIdx * 0.37) % 1);
      } else {
        const ratio = Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
        const rIn = Math.max(1.0, Math.max(4, m.sizeMm) * ratio - tubeR * 1.15);
        const wallCenter = 0.5 * (rOut + rIn);
        const wallHalf = Math.max(0.6, 0.5 * (rOut - rIn));
        for (const sideSign of [-1, 1] as const) {
          const lobeCenter: [number, number, number] = [
            item.center3D[0] + sideSign * wallCenter * b1[0],
            item.center3D[1] + sideSign * wallCenter * b1[1],
            item.center3D[2] + sideSign * wallCenter * b1[2],
          ];
          pushRoundedRectLoop(
            lobeCenter,
            b1,
            b2,
            wallHalf,
            halfH,
            sideSign > 0 ? [1.0, 0.76, 0.16] : [0.22, 0.92, 0.98],
            tubeR * 0.95,
            ((mIdx + (sideSign > 0 ? 0 : 0.5)) * 0.37) % 1
          );
        }
      }
    } else if (m.shape === 'cylinder' || m.shape === 'ring' || m.shape === 'sphere') {
      const rOut = Math.max(2, m.sizeMm) + tubeR * 1.15;
      const outerPts: Array<[number, number, number]> = [];
      const steps = 44;
      for (let i = 0; i < steps; i++) {
        const phi = (2 * Math.PI * i) / steps;
        const c = Math.cos(phi);
        const s = Math.sin(phi);
        outerPts.push([
          item.center3D[0] + rOut * (c * frame.e1[0] + s * frame.e2[0]),
          item.center3D[1] + rOut * (c * frame.e1[1] + s * frame.e2[1]),
          item.center3D[2] + rOut * (c * frame.e1[2] + s * frame.e2[2]),
        ]);
      }
      pushEdgeLoop(outerPts, [1.0, 0.76, 0.16], tubeR, (mIdx * 0.37) % 1);

      if (m.shape === 'ring') {
        const ratio = Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
        const rIn = Math.max(1.2, Math.max(4, m.sizeMm) * ratio - tubeR * 1.15);
        const innerPts: Array<[number, number, number]> = [];
        for (let i = 0; i < steps; i++) {
          const phi = -(2 * Math.PI * i) / steps;
          const c = Math.cos(phi);
          const s = Math.sin(phi);
          innerPts.push([
            item.center3D[0] + rIn * (c * frame.e1[0] + s * frame.e2[0]),
            item.center3D[1] + rIn * (c * frame.e1[1] + s * frame.e2[1]),
            item.center3D[2] + rIn * (c * frame.e1[2] + s * frame.e2[2]),
          ]);
        }
        pushEdgeLoop(innerPts, [0.22, 0.92, 0.98], tubeR * 0.95, ((mIdx + 0.5) * 0.37) % 1);
      }
    } else if (m.shape === 'cube' || m.shape === 'cuboid') {
      // Zaokrąglony obwód prostokątny wokół równika kostki lub płytki prostopadle do rzeczywistej osi namagnesowania m
      const a = m.shape === 'cube' ? Math.max(3, m.sizeMm) : Math.max(0.5, m.sizeMm);
      const b = m.shape === 'cube' ? a : Math.max(0.4, m.thicknessMm);
      const c =
        m.shape === 'cube'
          ? a
          : m.heightMm !== undefined
            ? Math.max(0.4, m.heightMm)
            : Math.max(2.5, m.thicknessMm * 0.9);

      const cosY = Math.cos(item.yawRad);
      const sinY = Math.sin(item.yawRad);
      // Lokalne osie bryły w przestrzeni 3D (przed obrotem edgeOn): eX = (cosY, 0, -sinY), eY = (0, 1, 0), eZ = (sinY, 0, cosY)
      let hu: number;
      let hv: number;
      let refX: number;
      let refY: number;
      let refZ: number;

      if (m.orientation === 'polar') {
        hu = a + tubeR * 1.15;
        hv = b + tubeR * 1.15;
        refX = cosY;
        refY = 0;
        refZ = -sinY;
      } else if (m.orientation === 'sideways') {
        hu = b + tubeR * 1.15;
        hv = c + tubeR * 1.15;
        refX = m.edgeOn ? sinY * Math.SQRT1_2 : sinY;
        refY = m.edgeOn ? Math.SQRT1_2 : 0;
        refZ = m.edgeOn ? cosY * Math.SQRT1_2 : cosY;
      } else {
        // diametric: namagnesowanie wzdłuż grubości 2b (np. 1 mm w płytce Markoulakisa 10×10×1 mm), równik obiega ściankę 2a × 2c!
        hu = a + tubeR * 1.15;
        hv = c + tubeR * 1.15;
        refX = m.edgeOn ? cosY * Math.SQRT1_2 : cosY;
        refY = m.edgeOn ? Math.SQRT1_2 : 0;
        refZ = m.edgeOn ? -sinY * Math.SQRT1_2 : -sinY;
      }

      const dotRef = refX * frame.m[0] + refY * frame.m[1] + refZ * frame.m[2];
      refX -= dotRef * frame.m[0];
      refY -= dotRef * frame.m[1];
      refZ -= dotRef * frame.m[2];
      const rLen = Math.hypot(refX, refY, refZ);
      let b1: [number, number, number];
      let b2: [number, number, number];
      if (rLen > 0.15) {
        b1 = [refX / rLen, refY / rLen, refZ / rLen];
        b2 = [
          frame.m[1] * b1[2] - frame.m[2] * b1[1],
          frame.m[2] * b1[0] - frame.m[0] * b1[2],
          frame.m[0] * b1[1] - frame.m[1] * b1[0],
        ];
      } else {
        b1 = frame.e1;
        b2 = frame.e2;
      }

      pushRoundedRectLoop(item.center3D, b1, b2, hu, hv, [1.0, 0.76, 0.16], tubeR, (mIdx * 0.29) % 1);
    } else if (m.shape === 'horseshoe') {
      // Dwie przeciwbieżne pętle prądów krawędziowych Distintiego wokół obu ramion podkowy U
      const d = Math.max(6, m.sizeMm);
      const w = Math.max(2, m.thicknessMm * 0.55) + tubeR * 1.15;
      const legHalf = Math.max(12, d * 1.15) * 0.5;
      const cornerR = w * 0.24;
      const iw = w - cornerR;

      const cosY = Math.cos(item.yawRad);
      const sinY = Math.sin(item.yawRad);
      const toScene3D = (lx: number, ly: number, lz: number): [number, number, number] => {
        // W 3D układzie sceny: yaw wokół Y, a orientacja podkowy jak w buildCompositeMagnetGroup3D
        let ux = lx;
        let uy = ly;
        let uz = lz;
        if (m.orientation === 'sideways') {
          // rotation.y = -pi/2: (x, y, z) -> (-z, y, x)
          ux = -lz;
          uy = ly;
          uz = lx;
        } else if (m.orientation === 'polar') {
          // rotation.x = +pi/2: (x, y, z) -> (x, -z, y)
          ux = lx;
          uy = -lz;
          uz = ly;
        }
        return [
          item.center3D[0] + ux * cosY + uz * sinY,
          item.center3D[1] + uy,
          item.center3D[2] - ux * sinY + uz * cosY,
        ];
      };

      const northAtPosX = m.orientation !== 'sideways' ? m.polaritySign >= 0 : m.polaritySign < 0;
      for (const legSign of [-1, 1] as const) {
        const isNorthLeg = legSign > 0 ? northAtPosX : !northAtPosX;
        // W ramieniu N namagnesowanie biegnie ku czubkowi (-z w układzie uHolder), w ramieniu S od czubka (+z)
        const dirSign = isNorthLeg ? -1 : 1;
        const corners: Array<[number, number, number]> = [
          [iw, iw, 0],
          [-iw, iw, Math.PI * 0.5],
          [-iw, -iw, Math.PI],
          [iw, -iw, Math.PI * 1.5],
        ];
        const legPts: Array<[number, number, number]> = [];
        for (let cIdx = 0; cIdx < 4; cIdx++) {
          const idxOrd = dirSign > 0 ? cIdx : 3 - cIdx;
          const [cx2, cy2, aBase] = corners[idxOrd];
          for (let s = 0; s <= 5; s++) {
            const frac = dirSign > 0 ? s / 5 : 1 - s / 5;
            const ang = aBase + Math.PI * 0.5 * frac;
            const u = legSign * d + cx2 + cornerR * Math.cos(ang);
            const v = cy2 + cornerR * Math.sin(ang);
            legPts.push(toScene3D(u, v, -legHalf * 0.35));
          }
        }
        pushEdgeLoop(
          legPts,
          isNorthLeg ? [1.0, 0.76, 0.16] : [0.22, 0.92, 0.98],
          tubeR,
          ((mIdx + (legSign > 0 ? 0.5 : 0)) * 0.37) % 1
        );
      }
    }
  }

  return {
    hyperboloidSurface: {
      positions: new Float32Array(surfPos),
      normals: new Float32Array(surfNorm),
      axialParam: new Float32Array(surfAxial),
      indices: new Uint32Array(surfIdx),
      vertexCount: surfPos.length / 3,
      triangleCount: surfIdx.length / 3,
    },
    hyperboloidRulings: {
      positions: new Float32Array(rulePos),
      colors: new Float32Array(ruleCol),
      segmentCount: rulePos.length / 6,
    },
    inertialDisks: {
      positions: new Float32Array(diskPos),
      normals: new Float32Array(diskNorm),
      radialParam: new Float32Array(diskRad),
      indices: new Uint32Array(diskIdx),
      vertexCount: diskPos.length / 3,
    },
    edgeCurrentSystem: {
      tubeMesh: buildMergedAnimatedTubes(edgeTubeSpecs, 5),
      flowCurves: edgeFlowCurves,
      pulsesPerCurve: 4,
    },
    anchors: hypAnchors,
  };
}
