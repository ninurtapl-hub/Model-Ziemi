/**
 * Przestrzenny silnik Orbitali Magnetycznych 3D według badań i tomografii Marsio Salcuniego
 * (książka „Magnetic Orbitals”) połączony z dokładnym rozwiązaniem magnetostatyki brył 3D
 * z układu Soczewki Ferrocell.
 *
 * Odwzorowanie układu współrzędnych ze stołu Soczewki (Xf, Yf, Zf) do przestrzeni 3D (X, Y, Z)
 * z poziomym blatem stołu (X, Z) oraz pionem skierowanym w górę (+Y):
 *   X = Xf = m.x            (lewo - / prawo +)
 *   Y = Zf                  (wysokość nad/pod blatem stołu, +Y w górę)
 *   Z = -Yf = m.y           (tył - / przód + na blacie stołu)
 * Przekształcenie jest prawoskrętne (wyznacznik = +1), a wektor indukcji B przekształca się jako:
 *   Bx3 = Bxf,  By3 = Bzf,  Bz3 = -Byf.
 */

import { edgeTable, triTable } from 'three/addons/objects/MarchingCubes.js';
import {
  FerroMagnet,
  Magnet3DPlacement,
  getAssembly3DLayout,
  evalMagnetAt3DCenter,
  computeFerrocellStericKappaZ,
} from './fizykaSoczewki';
import { refractRimAirToFilm3D } from './rendererSoczewki';

export type OrbitalDetectionMode =
  | 'intrinsic_3d'   // Jedno własne, niezmiennicze obrotowo pole 3D przypisane do samego układu brył (bez ręcznych osi X/Y/Z pokoju)
  | 'vector_3axis'   // Pełne natężenie wektora pola |B(r)| z czujnika trójosiowego
  | 'table_vertical' // Detekcja pionowa (oś Y: góra–dół, prostopadle do blatu stołu — Ryc. 55, 61, 65, 71)
  | 'horizontal_x'   // Detekcja pozioma wzdłuż stołu (oś X: lewo–prawo — Ryc. 57, Ryc. 63, str. 236)
  | 'horizontal_z'   // Detekcja pozioma w poprzek stołu (oś Z: przód–tył — Ryc. 67: 8 płatów na dwóch stojących kostkach!)
  | 'parallel'       // Czujnik równolegle do głównej osi magnetycznej układu (tryb porównawczy do testów)
  | 'perpendicular'  // Czujnik prostopadle do osi magnetycznej (tryb porównawczy do testów)
  | 'radial_p'       // Detekcja dośrodkowa 360° ze wszystkich stron ku środkowi układu (Ryc. 59 i 69)
  | 'azimuthal_phi'  // Detekcja obwodowa 360° stycznie wokół osi układu (bezpośredni pomiar składowej toroidalnej B_φ)
  | 'custom_angle';  // Płynny obrót jednoosiowej sondy pod dowolnym kątem azymutu i elewacji w 3D

export type CentripetalScanGeometry =
  | 'spherical_center'   // Dośrodkowa 3D ku środkowi momentów dipolowych układu
  | 'multicenter_dipole' // Wieloośrodkowa 3D ważona lokalnymi dipolami poszczególnych brył
  | 'planar_ct_board';   // Dośrodkowa 360° płasko na równoległych tablicach tomografii CT (X, Y)

export type HallSensorResponseMode =
  | 'linear_or_reset'    // Czujnik liniowy lub zatrzask WSH416 zerowany magnesem między punktami pomiaru
  | 'bipolar_latch_sweep'; // Ciągły najazd sondą WSH416 z pamięcią histerezy dwubiegunowej (+B_op / -B_rp)

export type OrbitalDisplayStyle =
  | 'shells_and_slices' // Gładkie półprzezroczyste bąble 3D z białymi obrysami warstw tomografii CT (styl Ryc. 55, 61, 199, 214)
  | 'shells_only'       // Czyste gładkie powłoki bąbli i torusów 3D
  | 'tomography_only';  // Sama tomografia warstwowa CT (stos przekrojów jak na Ryc. 10 i str. 236)

export type ScannerPlateMode =
  | 'off'            // Ruchoma tafla przekroju wyłączona
  | 'ferrocell_lens' // Optyczny przekrój Soczewki Ferrocell (białe lub trójbarwne diody i ciemne gardziele)
  | 'green_film'     // Zielona folia magnetyczna z płatkami niklu (jasny pas styczny na równiku, ciemne bieguny — Distinti rozdz. 8)
  | 'hall_board';    // Dwubiegunowa tablica czujnika Halla Salcuniego (czerwone i niebieskie strefy z białym progiem)

export type ScannerLightingMode = 'white' | 'tricolor';

export type ScannerPlaneAxis = 'y' | 'z' | 'x';

export interface Magnet3DScenePlacement {
  magnet: FerroMagnet;
  /** Środek bryły w przestrzeni Three.js (mm) */
  center3D: [number, number, number];
  /** Jednostkowy wektor osi namagnesowania S -> N w przestrzeni Three.js */
   dipoleAxis3D: [number, number, number];
  /** Obrót wokół pionowej osi stołu Y w radianach (zgodny z m.angleDeg) */
  yawRad: number;
  /** Półwymiary w układzie lokalnym magnesu (Xf_loc, Yf_loc, Zf_loc) w mm */
  localHalfFerro: [number, number, number];
}

export interface OrbitalFieldVolume3D {
  /** Rozdzielczość siatki wzdłuż każdej osi (N x N x N) */
  dim: number;
  /** Połowa rozpiętości sześcianu obliczeniowego w mm: [-halfExtentMm, +halfExtentMm] wokół origin3D */
  halfExtentMm: number;
  /** Krok siatki w mm */
  stepMm: number;
  /** Środek geometryczny układu magnesów w przestrzeni 3D (mm) */
  origin3D: [number, number, number];
  /** Składowe wektora indukcji B w przestrzeni 3D ( w gausach ), wyzerowane płynnie wewnątrz litego metalu */
  bx: Float32Array;
  by: Float32Array;
  bz: Float32Array;
  /** Odległość ze znakiem od litego metalu magnesów (dodatnia w powietrzu, w otworze pierścienia i między ramionami podkowy) */
  solidSdfMm: Float32Array;
  /** Główna oś magnetyczna układu w przestrzeni 3D */
  primaryAxis3D: [number, number, number];
  /** Główna oś prostopadła do osi magnetycznej układu w przestrzeni 3D */
  perpAxis3D: [number, number, number];
  /** Rozmieszczenie poszczególnych brył magnesów w przestrzeni 3D (współrzędne względem origin3D) */
  sceneMagnets: Magnet3DScenePlacement[];
  /** Szczytowe natężenie |B| w powietrzu tuż przy biegunach (G) */
  maxAirFieldGauss: number;
}

export interface IndexedIsosurfaceMeshData {
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
  vertexCount: number;
  triangleCount: number;
}

export interface OrbitalExtractedGeometry3D {
  /** Efektywny kierunek osi czujnika Halla w 3D (dla radial_p: oś główna jako odniesienie) */
  sensorAxis3D: [number, number, number];
  /** Skalarne pole detekcji S(r) w gausach w węzłach siatki */
  scalarField: Float32Array;
  /** Płaty dodatnie (+thresholdGauss, czerwone strefy północne) */
  positiveMesh: IndexedIsosurfaceMeshData;
  /** Płaty ujemne (-thresholdGauss, niebieskie strefy południowe / torusy) */
  negativeMesh: IndexedIsosurfaceMeshData;
  /** Odcinki białych izolinii tomograficznych CT na dodatnich płatach (trójki x1,y1,z1, x2,y2,z2) */
  positiveSliceSegments: Float32Array;
  /** Odcinki białych izolinii tomograficznych CT na ujemnych płatach */
  negativeSliceSegments: Float32Array;
  /** Wypełnione półprzezroczyste tarcze przekrojów tomografii CT dla płatów dodatnich (styl str. 213, 230, 236, 245) */
  positiveTomographyPlates: IndexedIsosurfaceMeshData;
  /** Wypełnione półprzezroczyste tarcze przekrojów tomografii CT dla płatów ujemnych */
  negativeTomographyPlates: IndexedIsosurfaceMeshData;
}

export interface MagneticStreamlines3DData {
  /** Współrzędne odcinków ciągłych linii przepływu pola 3D (x1,y1,z1, x2,y2,z2, ...) */
  positions: Float32Array;
  /** Kolory wierzchołków RGB [0..1] wzdłuż linii przepływu */
  colors: Float32Array;
  segmentCount: number;
}

export interface SalcuniOrbitalPreset {
  id: string;
  title: string;
  bookRef: string;
  description: string;
  recommendedDetection: OrbitalDetectionMode;
  recommendedThresholdGauss: number;
  magnets: FerroMagnet[];
}

function normalizeVec3(x: number, y: number, z: number): [number, number, number] {
  const len = Math.hypot(x, y, z);
  if (len < 1e-8) return [0, 1, 0];
  return [x / len, y / len, z / len];
}

/**
 * Wyznacza jednostkowy wektor namagnesowania S -> N pojedynczego magnesu w układzie Ferrocell (Xf, Yf, Zf),
 * a następnie obraca go do prawoskrętnego układu 3D stołu (X = Xf, Y = Zf, Z = -Yf).
 */
export function getMagnetDipoleAxis3D(m: FerroMagnet): [number, number, number] {
  const physYawRad = (-m.angleDeg * Math.PI) / 180.0;
  const cosYaw = Math.cos(physYawRad);
  const sinYaw = Math.sin(physYawRad);
  const s = m.polaritySign;

  let mxf = 0;
  let myf = 0;
  let mzf = 0;

  if (m.shape === 'horseshoe') {
    // W ferrocellPhysics dla podkowy:
    // - sideways: ramię S przy yLoc = -d, ramię N przy yLoc = +d (oś S -> N wzdłuż +yLoc * s)
    // - diametric i polar: ramię S przy xLoc = -d, ramię N przy xLoc = +d (oś S -> N wzdłuż +xLoc * s)
    if (m.orientation === 'sideways') {
      mxf = -sinYaw * s;
      myf = cosYaw * s;
      mzf = 0;
    } else {
      mxf = cosYaw * s;
      myf = sinYaw * s;
      mzf = 0;
    }
  } else if (m.orientation === 'polar') {
    if ((m.shape === 'cuboid' || m.shape === 'cube') && m.edgeOn) {
      mxf = sinYaw * s * Math.SQRT1_2;
      myf = -cosYaw * s * Math.SQRT1_2;
      mzf = s * Math.SQRT1_2;
    } else {
      mxf = 0;
      myf = 0;
      mzf = s;
    }
  } else if (m.orientation === 'diametric') {
    // W evalBoxExactLocal dla diametric + edgeOn obrót 45° odbywa się wokół osi yLoc, więc wektor M leży wzdłuż +yLoc * s
    mxf = -sinYaw * s;
    myf = cosYaw * s;
    mzf = 0;
  } else {
    // sideways
    if ((m.shape === 'cuboid' || m.shape === 'cube') && m.edgeOn) {
      mxf = cosYaw * s;
      myf = sinYaw * s;
      mzf = 0;
    } else {
      mxf = cosYaw * s;
      myf = sinYaw * s;
      mzf = 0;
    }
  }

  return normalizeVec3(mxf, mzf, -myf);
}

/**
 * Wyznacza główny wektor własny (dla największej wartości własnej) symetrycznej macierzy 3×3
 * metodą obrotów Jacobiego — dokładny, niezmienniczy obrotowo w 3D i odporny na znoszenie znaków.
 */
function dominantSymmetricEigenvector3(
  t00: number,
  t01: number,
  t02: number,
  t11: number,
  t12: number,
  t22: number
): { axis: [number, number, number]; lambdaMax: number; lambdaSecond: number } {
  const a = [
    [t00, t01, t02],
    [t01, t11, t12],
    [t02, t12, t22],
  ];
  const v = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];

  for (let iter = 0; iter < 14; iter++) {
    let p = 0;
    let q = 1;
    let maxOff = Math.abs(a[0][1]);
    if (Math.abs(a[0][2]) > maxOff) {
      p = 0;
      q = 2;
      maxOff = Math.abs(a[0][2]);
    }
    if (Math.abs(a[1][2]) > maxOff) {
      p = 1;
      q = 2;
      maxOff = Math.abs(a[1][2]);
    }
    if (maxOff < 1e-12) break;

    const app = a[p][p];
    const aqq = a[q][q];
    const apq = a[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t =
      tau >= 0
        ? 1 / (tau + Math.sqrt(1 + tau * tau))
        : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    a[p][p] = app - t * apq;
    a[q][q] = aqq + t * apq;
    a[p][q] = 0;
    a[q][p] = 0;

    for (let r = 0; r < 3; r++) {
      if (r !== p && r !== q) {
        const arp = a[r][p];
        const arq = a[r][q];
        a[r][p] = c * arp - s * arq;
        a[p][r] = a[r][p];
        a[r][q] = s * arp + c * arq;
        a[q][r] = a[r][q];
      }
      const vrp = v[r][p];
      const vrq = v[r][q];
      v[r][p] = c * vrp - s * vrq;
      v[r][q] = s * vrp + c * vrq;
    }
  }

  const order = [0, 1, 2].sort((i, j) => a[j][j] - a[i][i]);
  const iMax = order[0];
  const iSec = order[1];
  return {
    axis: normalizeVec3(v[0][iMax], v[1][iMax], v[2][iMax]),
    lambdaMax: a[iMax][iMax],
    lambdaSecond: a[iSec][iSec],
  };
}

/**
 * Wyznacza główną oś magnetyczną i oś prostopadłą całego układu w przestrzeni 3D.
 */
export function computeAssemblyPrincipalAxes3D(
  magnets: FerroMagnet[],
  selectedMagnetId: string | null = null
): { primaryAxis3D: [number, number, number]; perpAxis3D: [number, number, number] } {
  if (magnets.length === 0) {
    return { primaryAxis3D: [0, 1, 0], perpAxis3D: [1, 0, 0] };
  }

  // Dla pojedynczej podkowy oś główna łączy oba bieguny (str. 235 lewa),
  // a oś prostopadła biegnie wzdłuż ramion w płaszczyźnie podkowy (str. 235 prawa)
  if (magnets.length === 1 && magnets[0].shape === 'horseshoe') {
    const hm = magnets[0];
    const primaryAxis3D = getMagnetDipoleAxis3D(hm);
    const physYawRad = (-hm.angleDeg * Math.PI) / 180.0;
    const cosYaw = Math.cos(physYawRad);
    const sinYaw = Math.sin(physYawRad);
    let perpAxis3D: [number, number, number];
    if (hm.orientation === 'polar') {
      perpAxis3D = [0, 1, 0];
    } else if (hm.orientation === 'sideways') {
      // Ramiona celują w +xLoc -> (cosYaw, 0, -sinYaw) w 3D
      perpAxis3D = normalizeVec3(cosYaw, 0, -sinYaw);
    } else {
      // diametric: ramiona celują w +yLoc -> (-sinYaw, 0, -cosYaw) w 3D
      perpAxis3D = normalizeVec3(-sinYaw, 0, -cosYaw);
    }
    return { primaryAxis3D, perpAxis3D };
  }

  let ax = 0;
  let ay = 0;
  let az = 0;

  const selected = selectedMagnetId ? magnets.find((m) => m.id === selectedMagnetId) : null;
  if (magnets.length === 1) {
    [ax, ay, az] = getMagnetDipoleAxis3D(selected ?? magnets[0]);
  } else {
    // Wyznacz zarówno sumę wektorową (dla zwrotu ±), jak i symetryczny tensor orientacji osi
    // T_ij = Σ w_k d_ki d_kj, dzięki czemu pary antyrównoległe (np. S pionowo — N|S poziomo — N pionowo
    // w szyku Halbacha) nie zerują swojej dominującej osi pionowej!
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let t00 = 0;
    let t01 = 0;
    let t02 = 0;
    let t11 = 0;
    let t12 = 0;
    let t22 = 0;
    let totalWeight = 0;

    for (let i = 0; i < magnets.length; i++) {
      const m = magnets[i];
      const [dx, dy, dz] = getMagnetDipoleAxis3D(m);
      const weight = m.remanenceGauss * Math.max(4, m.sizeMm);
      totalWeight += weight;
      sx += dx * weight;
      sy += dy * weight;
      sz += dz * weight;
      t00 += weight * dx * dx;
      t01 += weight * dx * dy;
      t02 += weight * dx * dz;
      t11 += weight * dy * dy;
      t12 += weight * dy * dz;
      t22 += weight * dz * dz;
    }

    const eigen = dominantSymmetricEigenvector3(t00, t01, t02, t11, t12, t22);
    const inPlaneTrace = t00 + t22;
    const isBalancedPlanarMultipole =
      inPlaneTrace > 1e-6 &&
      t11 < 0.08 * inPlaneTrace &&
      Math.hypot(sx, sy, sz) < 0.05 * Math.max(1, totalWeight) &&
      eigen.lambdaSecond >= 0.85 * eigen.lambdaMax;

    if (isBalancedPlanarMultipole) {
      // Zrównoważony multipol lub zamknięty pierścień azymutalny na płaszczyźnie stołu (X, Z):
      // naturalną osią symetrii całego układu jest pionowa normalna blatu +Y, a nie przypadkowy pierwszy segment.
      ax = 0;
      ay = 1;
      az = 0;
    } else if (eigen.lambdaMax > eigen.lambdaSecond * 1.02 + 1e-6) {
      [ax, ay, az] = eigen.axis;
      const dotSigned = ax * sx + ay * sy + az * sz;
      if (Math.abs(dotSigned) > 1e-2) {
        if (dotSigned < 0) {
          ax = -ax;
          ay = -ay;
          az = -az;
        }
      } else if (Math.abs(ay) > 0.5) {
        if (ay < 0) {
          ax = -ax;
          ay = -ay;
          az = -az;
        }
      } else {
        const ref = getMagnetDipoleAxis3D(selected ?? magnets[0]);
        if (ax * ref[0] + ay * ref[1] + az * ref[2] < 0) {
          ax = -ax;
          ay = -ay;
          az = -az;
        }
      }
    } else if (Math.hypot(sx, sy, sz) >= 1e-2) {
      ax = sx;
      ay = sy;
      az = sz;
    } else {
      [ax, ay, az] = getMagnetDipoleAxis3D(selected ?? magnets[0]);
    }
  }

  const primaryAxis3D = normalizeVec3(ax, ay, az);

  // Wybierz naturalną oś prostopadłą: jeśli oś główna stoi pionowo (+/-Y), wybierz poziomą oś +X;
  // jeśli oś główna leży na blacie (X, Z), wybierz oś prostopadłą w płaszczyźnie pomiaru
  let perpAxis3D: [number, number, number];
  if (Math.abs(primaryAxis3D[1]) > 0.88) {
    if (magnets.length >= 2) {
      const dxSpan = magnets[magnets.length - 1].x - magnets[0].x;
      const dzSpan = magnets[magnets.length - 1].y - magnets[0].y;
      if (Math.hypot(dxSpan, dzSpan) > 1.0) {
        perpAxis3D = normalizeVec3(dxSpan, 0, dzSpan);
      } else {
        perpAxis3D = [1, 0, 0];
      }
    } else {
      perpAxis3D = [1, 0, 0];
    }
  } else {
    const hx = -primaryAxis3D[2];
    const hz = primaryAxis3D[0];
    if (Math.hypot(hx, hz) > 0.25) {
      perpAxis3D = normalizeVec3(hx, 0, hz);
    } else {
      perpAxis3D = [1, 0, 0];
    }
  }

  return { primaryAxis3D, perpAxis3D };
}

/**
 * Dokładna odległość ze znakiem (w mm) od litego metalu pojedynczego magnesu w układzie Ferrocell (Xf, Yf, Zf).
 * Zwraca wartość < 0 wewnątrz litego metalu oraz > 0 w powietrzu (w tym WEWNĄTRZ otworu pierścienia
 * oraz WEWNĄTRZ powietrznej szczeliny między ramionami magnesu podkowiastego!).
 */
export function singleMagnetSolidSdfFerroMm(
  Xf: number,
  Yf: number,
  Zf: number,
  pl: Magnet3DPlacement,
  m: FerroMagnet
): number {
  const physYawRad = (-m.angleDeg * Math.PI) / 180.0;
  const cosYaw = Math.cos(physYawRad);
  const sinYaw = Math.sin(physYawRad);

  const dx = Xf - pl.cx;
  const dy = Yf - pl.cy;
  const zLoc = Zf - pl.cz;
  const xLoc = dx * cosYaw + dy * sinYaw;
  const yLoc = -dx * sinYaw + dy * cosYaw;

  if (m.shape === 'cylinder') {
    const R = Math.max(2, m.sizeMm);
    const L = Math.max(2, m.thicknessMm);
    const ax = m.orientation === 'sideways' ? Math.abs(xLoc) - L : Math.hypot(xLoc, yLoc) - R;
    const az = m.orientation === 'sideways' ? Math.hypot(yLoc, zLoc) - R : Math.abs(zLoc) - L;
    const outX = Math.max(ax, 0);
    const outZ = Math.max(az, 0);
    return Math.hypot(outX, outZ) + Math.min(Math.max(ax, az), 0);
  }

  if (m.shape === 'ring') {
    const rOut = Math.max(4, m.sizeMm);
    const ratio = Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
    const rIn = rOut * ratio;
    const L = Math.max(2, m.thicknessMm);

    const rho = m.orientation === 'sideways' ? Math.hypot(yLoc, zLoc) : Math.hypot(xLoc, yLoc);
    const axialAbs = m.orientation === 'sideways' ? Math.abs(xLoc) : Math.abs(zLoc);

    // Przekrój ścianki pierścienia: rIn <= rho <= rOut oraz axialAbs <= L.
    // W otworze centralnym (rho < rIn) odległość dRad = rIn - rho > 0 (powietrze!).
    const rMid = 0.5 * (rOut + rIn);
    const rHalfWall = 0.5 * (rOut - rIn);
    const dRad = Math.abs(rho - rMid) - rHalfWall;
    const dAx = axialAbs - L;
    return Math.hypot(Math.max(dRad, 0), Math.max(dAx, 0)) + Math.min(Math.max(dRad, dAx), 0);
  }

  if (m.shape === 'cuboid' || m.shape === 'cube') {
    const a = m.shape === 'cube' ? Math.max(3, m.sizeMm) : Math.max(0.5, m.sizeMm);
    const b = m.shape === 'cube' ? a : Math.max(0.4, m.thicknessMm);
    const c =
      m.shape === 'cube'
        ? a
        : m.heightMm !== undefined
          ? Math.max(0.4, m.heightMm)
          : Math.max(2.5, m.thicknessMm * 0.9);

    let bx = xLoc;
    let by = yLoc;
    let bz = zLoc;
    if (m.edgeOn) {
      if (m.orientation === 'diametric') {
        bx = (xLoc + zLoc) * Math.SQRT1_2;
        bz = (-xLoc + zLoc) * Math.SQRT1_2;
      } else {
        by = (yLoc + zLoc) * Math.SQRT1_2;
        bz = (-yLoc + zLoc) * Math.SQRT1_2;
      }
    }
    const qx = Math.abs(bx) - a;
    const qy = Math.abs(by) - b;
    const qz = Math.abs(bz) - c;
    const outLen = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
    return outLen + Math.min(Math.max(qx, qy, qz), 0);
  }

  if (m.shape === 'sphere') {
    return Math.hypot(xLoc, yLoc, zLoc) - Math.max(2, m.sizeMm);
  }

  // shape === 'horseshoe' — dwa proste ramiona + opcjonalny półkolisty łuk stalowy, z wolnym powietrzem w środku U
  const dHalfSep = Math.max(6, m.sizeMm);
  const wHalf = Math.max(2, m.thicknessMm * 0.55);
  const legHalf = Math.max(12, dHalfSep * 1.15) * 0.5;
  const includeArch = m.hasArchYoke !== false;

  const boxSdf = (px: number, py: number, pz: number, hx: number, hy: number, hz: number) => {
    const qx = Math.abs(px) - hx;
    const qy = Math.abs(py) - hy;
    const qz = Math.abs(pz) - hz;
    return (
      Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) +
      Math.min(Math.max(qx, qy, qz), 0)
    );
  };

  if (m.orientation === 'sideways') {
    const leg1 = boxSdf(xLoc, yLoc - dHalfSep, zLoc, legHalf, wHalf, wHalf);
    const leg2 = boxSdf(xLoc, yLoc + dHalfSep, zLoc, legHalf, wHalf, wHalf);
    let dMin = Math.min(leg1, leg2);
    if (includeArch && xLoc <= -legHalf + wHalf) {
      const rho = Math.hypot(xLoc + legHalf, yLoc);
      const dRad = Math.abs(rho - dHalfSep) - wHalf;
      const dZ = Math.abs(zLoc) - wHalf;
      const archSdf =
        xLoc <= -legHalf
          ? Math.hypot(Math.max(dRad, 0), Math.max(dZ, 0)) + Math.min(Math.max(dRad, dZ), 0)
          : dMin;
      dMin = Math.min(dMin, archSdf);
    }
    return dMin;
  }

  if (m.orientation === 'diametric') {
    const leg1 = boxSdf(xLoc - dHalfSep, yLoc, zLoc, wHalf, legHalf, wHalf);
    const leg2 = boxSdf(xLoc + dHalfSep, yLoc, zLoc, wHalf, legHalf, wHalf);
    let dMin = Math.min(leg1, leg2);
    if (includeArch && yLoc <= -legHalf + wHalf) {
      const rho = Math.hypot(xLoc, yLoc + legHalf);
      const dRad = Math.abs(rho - dHalfSep) - wHalf;
      const dZ = Math.abs(zLoc) - wHalf;
      const archSdf =
        yLoc <= -legHalf
          ? Math.hypot(Math.max(dRad, 0), Math.max(dZ, 0)) + Math.min(Math.max(dRad, dZ), 0)
          : dMin;
      dMin = Math.min(dMin, archSdf);
    }
    return dMin;
  }

  // polar horseshoe (stojąca pionowo)
  const leg1 = boxSdf(xLoc - dHalfSep, yLoc, zLoc, wHalf, wHalf, legHalf);
  const leg2 = boxSdf(xLoc + dHalfSep, yLoc, zLoc, wHalf, wHalf, legHalf);
  let dMin = Math.min(leg1, leg2);
  if (includeArch && zLoc <= -legHalf + wHalf) {
    const rho = Math.hypot(xLoc, zLoc + legHalf);
    const dRad = Math.abs(rho - dHalfSep) - wHalf;
    const dY = Math.abs(yLoc) - wHalf;
    const archSdf =
      zLoc <= -legHalf
        ? Math.hypot(Math.max(dRad, 0), Math.max(dY, 0)) + Math.min(Math.max(dRad, dY), 0)
        : dMin;
    dMin = Math.min(dMin, archSdf);
  }
  return dMin;
}

/**
 * Szacuje potrzebną półrozpiętość sześcianu 3D (w mm), tak aby zewnętrzne czubki bąbli orbitalnych
 * dla zadanego progu czułości czujnika Halla nigdy nie zostały płasko ścięte przez ścianki siatki.
 */
export function estimateOrbitalDomainHalfExtentMm(
  magnets: FerroMagnet[],
  thresholdGauss = 26
): number {
  if (magnets.length === 0) return 60;
  const layout = getAssembly3DLayout(magnets, false);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let totalMomentProxy = 0;

  for (let i = 0; i < magnets.length; i++) {
    const pl = layout.placements[i];
    const m = magnets[i];
    if (pl.xMinW < minX) minX = pl.xMinW;
    if (pl.xMaxW > maxX) maxX = pl.xMaxW;
    if (pl.yMinW < minY) minY = pl.yMinW;
    if (pl.yMaxW > maxY) maxY = pl.yMaxW;
    if (pl.zMinW < minZ) minZ = pl.zMinW;
    if (pl.zMaxW > maxZ) maxZ = pl.zMaxW;

    const volMm3 =
      8 *
      Math.max(0.4, pl.bounds.localHalfX) *
      Math.max(0.4, pl.bounds.localHalfY) *
      Math.max(0.4, pl.bounds.localHalfZ);
    const ringFactor =
      m.shape === 'ring' ? 1 - Math.pow(Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5)), 2) : 1;
    totalMomentProxy += m.remanenceGauss * volMm3 * ringFactor;
  }

  const assemblyHalfSpan =
    0.5 * Math.max(maxX - minX, maxY - minY, maxZ - minZ);
  const safeTh = Math.max(3, thresholdGauss);
  // Z prawa zaniku dipola B ~ M_tot / (2*pi * r^3)
  const dipoleReachMm = Math.cbrt(totalMomentProxy / (2 * Math.PI * safeTh));

  return Math.max(
    46,
    Math.min(240, Math.max(assemblyHalfSpan + dipoleReachMm * 1.28, assemblyHalfSpan * 1.65 + 24))
  );
}

/**
 * Oblicza trójwymiarową siatkę wektora indukcji magnetycznej B(X, Y, Z) wokół całego układu magnesów.
 * Wynik jest buforowany w pamięci i stanowi bazę do błyskawicznego rzutowania orbitali pod dowolnym kątem czujnika.
 */
export function computeOrbitalFieldVolume3D(
  magnets: FerroMagnet[],
  options?: {
    dim?: number;
    halfExtentMm?: number;
    selectedMagnetId?: string | null;
  }
): OrbitalFieldVolume3D {
  const dim = Math.max(24, Math.min(76, Math.round(options?.dim ?? 54)));
  const halfExtentMm = options?.halfExtentMm ?? estimateOrbitalDomainHalfExtentMm(magnets, 25);
  const totalVoxels = dim * dim * dim;

  const bx = new Float32Array(totalVoxels);
  const by = new Float32Array(totalVoxels);
  const bz = new Float32Array(totalVoxels);
  const solidSdfMm = new Float32Array(totalVoxels);

  const { primaryAxis3D, perpAxis3D } = computeAssemblyPrincipalAxes3D(
    magnets,
    options?.selectedMagnetId ?? null
  );

  if (magnets.length === 0) {
    solidSdfMm.fill(999);
    return {
      dim,
      halfExtentMm,
      stepMm: (2 * halfExtentMm) / (dim - 1),
      origin3D: [0, 0, 0],
      bx,
      by,
      bz,
      solidSdfMm,
      primaryAxis3D,
      perpAxis3D,
      sceneMagnets: [],
      maxAirFieldGauss: 1,
    };
  }

  const layout = getAssembly3DLayout(magnets, false);

  let minXf = Infinity;
  let maxXf = -Infinity;
  let minYf = Infinity;
  let maxYf = -Infinity;
  let minZf = Infinity;
  let maxZf = -Infinity;

  for (let i = 0; i < layout.placements.length; i++) {
    const pl = layout.placements[i];
    if (pl.xMinW < minXf) minXf = pl.xMinW;
    if (pl.xMaxW > maxXf) maxXf = pl.xMaxW;
    if (pl.yMinW < minYf) minYf = pl.yMinW;
    if (pl.yMaxW > maxYf) maxYf = pl.yMaxW;
    if (pl.zMinW < minZf) minZf = pl.zMinW;
    if (pl.zMaxW > maxZf) maxZf = pl.zMaxW;
  }

  const centerXf = 0.5 * (minXf + maxXf);
  const centerYf = 0.5 * (minYf + maxYf);
  const centerZf = 0.5 * (minZf + maxZf);

  // Środek układu w przestrzeni Three.js: (X = Xf, Y = Zf, Z = -Yf)
  const origin3D: [number, number, number] = [centerXf, centerZf, -centerYf];

  const sceneMagnets: Magnet3DScenePlacement[] = magnets.map((m, idx) => {
    const pl = layout.placements[idx];
    return {
      magnet: m,
      center3D: [pl.cx - origin3D[0], pl.cz - origin3D[1], -pl.cy - origin3D[2]],
      dipoleAxis3D: getMagnetDipoleAxis3D(m),
      yawRad: (-m.angleDeg * Math.PI) / 180.0,
      localHalfFerro: [pl.bounds.localHalfX, pl.bounds.localHalfY, pl.bounds.localHalfZ],
    };
  });

  const stepMm = (2 * halfExtentMm) / (dim - 1);
  let minSolidHalfDimMm = Infinity;
  for (let i = 0; i < layout.placements.length; i++) {
    const b = layout.placements[i].bounds;
    const hMin = Math.min(b.localHalfX, b.localHalfY, b.localHalfZ);
    if (hMin < minSolidHalfDimMm) minSolidHalfDimMm = hMin;
  }
  // Wąski kołnierz wygaszania pola pod ścianką litego metalu (skalowany także dla cienkich płytek 1 mm,
  // aby każdy bąbel orbitalny szczelnie domykał się na powierzchni magnesu bez artefaktów wewnątrz metalu).
  const solidCollarMm = Math.max(
    0.22,
    Math.min(1.1, Math.max(0.55, stepMm * 0.42), minSolidHalfDimMm * 0.85)
  );
  let maxAirB2 = 1.0;

  let idx = 0;
  for (let iz = 0; iz < dim; iz++) {
    const z3 = -halfExtentMm + iz * stepMm;
    const Yf = -(z3 + origin3D[2]);

    for (let iy = 0; iy < dim; iy++) {
      const y3 = -halfExtentMm + iy * stepMm;
      const Zf = y3 + origin3D[1];

      for (let ix = 0; ix < dim; ix++, idx++) {
        const x3 = -halfExtentMm + ix * stepMm;
        const Xf = x3 + origin3D[0];

        let minSdf = Infinity;
        for (let mIdx = 0; mIdx < magnets.length; mIdx++) {
          const d = singleMagnetSolidSdfFerroMm(Xf, Yf, Zf, layout.placements[mIdx], magnets[mIdx]);
          if (d < minSdf) minSdf = d;
        }
        solidSdfMm[idx] = minSdf;

        if (minSdf <= -solidCollarMm) {
          bx[idx] = 0;
          by[idx] = 0;
          bz[idx] = 0;
          continue;
        }

        let bxf = 0;
        let byf = 0;
        let bzf = 0;
        for (let mIdx = 0; mIdx < magnets.length; mIdx++) {
          const pl = layout.placements[mIdx];
          const c = evalMagnetAt3DCenter(Xf, Yf, Zf, pl.cx, pl.cy, pl.cz, magnets[mIdx]);
          bxf += c.bx;
          byf += c.by;
          bzf += c.bz;
        }

        let mask = 1.0;
        if (minSdf < 0) {
          const t = Math.max(0, (minSdf + solidCollarMm) / solidCollarMm);
          mask = t * t * (3 - 2 * t);
        }

        // Obrót wektora B do przestrzeni 3D: (Bx3 = Bxf, By3 = Bzf, Bz3 = -Byf)
        const bx3 = bxf * mask;
        const by3 = bzf * mask;
        const bz3 = -byf * mask;

        bx[idx] = bx3;
        by[idx] = by3;
        bz[idx] = bz3;

        if (minSdf >= 0.4) {
          const b2 = bx3 * bx3 + by3 * by3 + bz3 * bz3;
          if (b2 > maxAirB2) maxAirB2 = b2;
        }
      }
    }
  }

  return {
    dim,
    halfExtentMm,
    stepMm,
    origin3D,
    bx,
    by,
    bz,
    solidSdfMm,
    primaryAxis3D,
    perpAxis3D,
    sceneMagnets,
    maxAirFieldGauss: Math.sqrt(maxAirB2),
  };
}

/**
 * Wyznacza wektor osi pomiarowej w układzie spoczynkowym magnesów.
 * W jednolitym trybie fizycznym 'table_vertical' osią odniesienia jest zawsze pion stołu (+Y),
 * a gdy użytkownik fizycznie pochyla magnesy na stole o kąt tiltDeg (wokół osi Z),
 * stały pion stołu w układzie obróconego magnesu wynosi (-sin(tilt), cos(tilt), 0).
 */
export function resolveSensorAxis3D(
  volume: OrbitalFieldVolume3D,
  mode: OrbitalDetectionMode,
  customAzimuthDeg = 0,
  customElevationDeg = 45,
  tiltDeg = 0
): [number, number, number] {
  let wx: number;
  let wy: number;
  let wz: number;

  if (mode === 'table_vertical') {
    wx = 0;
    wy = 1;
    wz = 0;
  } else if (mode === 'horizontal_x') {
    wx = 1;
    wy = 0;
    wz = 0;
  } else if (mode === 'horizontal_z') {
    wx = 0;
    wy = 0;
    wz = 1;
  } else if (
    mode === 'intrinsic_3d' ||
    mode === 'parallel' ||
    mode === 'radial_p' ||
    mode === 'vector_3axis' ||
    mode === 'azimuthal_phi'
  ) {
    [wx, wy, wz] =
      mode === 'azimuthal_phi' ? computeAssemblyToroidalAxis3D(volume) : volume.primaryAxis3D;
  } else if (mode === 'perpendicular') {
    [wx, wy, wz] = volume.perpAxis3D;
  } else {
    const az = (customAzimuthDeg * Math.PI) / 180.0;
    const el = (customElevationDeg * Math.PI) / 180.0;
    const cosEl = Math.cos(el);
    wx = cosEl * Math.cos(az);
    wy = Math.sin(el);
    wz = cosEl * Math.sin(az);
  }

  if (
    mode === 'intrinsic_3d' ||
    mode === 'radial_p' ||
    mode === 'vector_3axis' ||
    mode === 'azimuthal_phi' ||
    Math.abs(tiltDeg) < 1e-5
  ) {
    return normalizeVec3(wx, wy, wz);
  }

  // Fizyczne pochylenie układu magnesów o kąt -tiltDeg wokół osi Z stołu:
  // stały kierunek czujnika laboratoryjnego (wx, wy, wz) wyrażony w układzie obróconego magnesu
  const rad = (tiltDeg * Math.PI) / 180.0;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return normalizeVec3(wx * c - wy * s, wx * s + wy * c, wz);
}

/**
 * Wyznacza naturalną oś obrotu dla skanu obwodowego 360° (B_φ):
 * - dla wielosegmentowych pierścieni i rozkładów płaskich (np. 12-segmentowy pierścień skośny na blacie)
 *   zwraca normalną płaszczyzny pierścienia (+Y dla pierścienia poziomego),
 * - dla pojedynczych brył i układów współliniowych zwraca główną oś magnetyczną układu.
 */
function computeAssemblyToroidalAxis3D(volume: OrbitalFieldVolume3D): [number, number, number] {
  const { sceneMagnets, primaryAxis3D } = volume;
  const n = sceneMagnets.length;
  if (n >= 4) {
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

    let c00 = 0;
    let c01 = 0;
    let c02 = 0;
    let c11 = 0;
    let c12 = 0;
    let c22 = 0;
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

    const trace = c00 + c11 + c22;
    if (trace > 1e-3) {
      const dom = dominantSymmetricEigenvector3(c00, c01, c02, c11, c12, c22);
      const lambdaMin = Math.max(0, trace - dom.lambdaMax - dom.lambdaSecond);
      // Rozkład dwuwymiarowy (pierścień lub tarcza na płaszczyźnie, nie prosta linia 1D):
      if (dom.lambdaSecond > 0.22 * dom.lambdaMax && lambdaMin < 0.16 * dom.lambdaMax) {
        // Najmniejszy wektor własny = największy wektor własny macierzy (trace*I - C)
        const minEig = dominantSymmetricEigenvector3(
          trace - c00,
          -c01,
          -c02,
          trace - c11,
          -c12,
          trace - c22
        );
        let [nx, ny, nz] = minEig.axis;
        if (ny < -1e-4 || (Math.abs(ny) <= 1e-4 && nz < 0)) {
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }
        return [nx, ny, nz];
      }
    }
  }
  return primaryAxis3D;
}

/**
 * Wyznacza środek ważony momentami dipolowymi poszczególnych brył w układzie 3D objętości.
 */
function computeDipoleWeightedCenter3D(volume: OrbitalFieldVolume3D): {
  center: [number, number, number];
  weights: number[];
} {
  const { sceneMagnets } = volume;
  if (sceneMagnets.length === 0) {
    return { center: [0, 0, 0], weights: [] };
  }
  let wx = 0;
  let wy = 0;
  let wz = 0;
  let wSum = 0;
  const weights: number[] = [];
  for (let i = 0; i < sceneMagnets.length; i++) {
    const sm = sceneMagnets[i];
    const m = sm.magnet;
    const volProxy =
      Math.max(2, sm.localHalfFerro[0]) *
      Math.max(2, sm.localHalfFerro[1]) *
      Math.max(2, sm.localHalfFerro[2]);
    const ringFactor =
      m.shape === 'ring' ? 1 - Math.pow(Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5)), 2) : 1;
    const w = Math.max(1, m.remanenceGauss * volProxy * ringFactor);
    weights.push(w);
    wx += sm.center3D[0] * w;
    wy += sm.center3D[1] * w;
    wz += sm.center3D[2] * w;
    wSum += w;
  }
  if (wSum <= 1e-9) {
    return { center: [0, 0, 0], weights };
  }
  return {
    center: [wx / wSum, wy / wSum, wz / wSum],
    weights,
  };
}

/**
 * Symuluje rzeczywistą dwustanową histerezę czujnika zatrzaskowego Halla WSH416 (B_op = +opGauss, B_rp = -relGauss):
 * - Czujnik po przekroczeniu +B_op zatrzaskuje stan WYSOKI (+1) i PODTRZYMUJE GO w całym obszarze słabego pola
 *   oraz zera (rawS > -B_rp) aż do przekroczenia przeciwnego progu -B_rp, gdzie przełącza się bezpośrednio na stan NISKI (-1).
 * - Analogicznie stan NISKI (-1) podtrzymywany jest dla każdego rawS < +B_op aż do przekroczenia +B_op.
 * - Fizyczna sonda zatrzymuje się na ściance magnesu (sdf <= 0), więc pamięć zatrzasku nie przenika przez lity metal.
 * - Dla skanu dośrodkowego 360° ('radial_p') najazd prowadzony jest promieniowo z zewnątrz ku środkowi układu;
 *   dla skanów tablicowych CT najazd prowadzony jest wzdłuż równoległych płaszczyzn tablicy pomiarowej (X, Y).
 */
function applyBipolarLatchSweep(
  rawScalar: Float32Array,
  volume: OrbitalFieldVolume3D,
  dipoleCenter: [number, number, number],
  mode: OrbitalDetectionMode,
  operateGauss: number,
  releaseGauss?: number
): Float32Array {
  const { dim, halfExtentMm, stepMm, solidSdfMm } = volume;
  const dim2 = dim * dim;
  const opG = Math.max(1.0, operateGauss);
  const relG = Math.max(0.5, releaseGauss !== undefined ? Math.abs(releaseGauss) : opG);
  const [cx0, cy0, cz0] = dipoleCenter;

  // Jednostkowy krok maszyny stanów 2-stanowego zatrzasku WSH416 (0 przed pierwszym wzbudzeniem daleko od magnesu, potem wyłącznie +1 <-> -1)
  const stepWsh416State = (prev: -1 | 0 | 1, rawS: number): -1 | 0 | 1 => {
    if (prev === 1) {
      return rawS <= -relG ? -1 : 1;
    }
    if (prev === -1) {
      return rawS >= opG ? 1 : -1;
    }
    if (rawS >= opG) return 1;
    if (rawS <= -relG) return -1;
    return 0;
  };

  const latchedOutputValue = (state: -1 | 0 | 1, rawS: number): number => {
    if (state === 1) {
      return rawS >= opG ? rawS : opG + 0.32 * Math.max(0, opG - Math.abs(rawS));
    }
    if (state === -1) {
      return rawS <= -opG ? rawS : -opG - 0.32 * Math.max(0, opG - Math.abs(rawS));
    }
    return rawS;
  };

  if (mode !== 'radial_p') {
    // Skanowanie na równoległych tablicach tomografii CT (płaszczyzny X–Y przy ustalonym Z):
    // najazd ręczną sondą z brzegów tablicy ku osi magnesów (z lewej/prawej wzdłuż X oraz z góry/dołu wzdłuż Y), z blokadą na metalu
    const out = new Float32Array(rawScalar.length);
    const ixSplit = Math.max(0, Math.min(dim - 1, Math.round((cx0 + halfExtentMm) / stepMm)));
    const iySplit = Math.max(0, Math.min(dim - 1, Math.round((cy0 + halfExtentMm) / stepMm)));

    const bufX = new Float32Array(dim * dim);
    const bufY = new Float32Array(dim * dim);

    for (let iz = 0; iz < dim; iz++) {
      const sliceOff = iz * dim2;
      bufX.fill(0);
      bufY.fill(0);

      // Najazd poziomy wzdłuż linii skanowania X na tablicy CT (z lewej ku środkowi oraz z prawej ku środkowi)
      for (let iy = 0; iy < dim; iy++) {
        const rowOff = iy * dim;
        let stL: -1 | 0 | 1 = 0;
        for (let ix = 0; ix <= ixSplit; ix++) {
          const vIdx = sliceOff + rowOff + ix;
          const rawS = rawScalar[vIdx];
          if (solidSdfMm[vIdx] <= 0) {
            stL = 0;
            bufX[rowOff + ix] = rawS;
          } else {
            stL = stepWsh416State(stL, rawS);
            bufX[rowOff + ix] = latchedOutputValue(stL, rawS);
          }
        }
        let stR: -1 | 0 | 1 = 0;
        for (let ix = dim - 1; ix > ixSplit; ix--) {
          const vIdx = sliceOff + rowOff + ix;
          const rawS = rawScalar[vIdx];
          if (solidSdfMm[vIdx] <= 0) {
            stR = 0;
            bufX[rowOff + ix] = rawS;
          } else {
            stR = stepWsh416State(stR, rawS);
            bufX[rowOff + ix] = latchedOutputValue(stR, rawS);
          }
        }
      }

      // Najazd pionowy wzdłuż kolumn Y na tablicy CT (z dołu ku środkowi oraz z góry ku środkowi)
      for (let ix = 0; ix < dim; ix++) {
        let stB: -1 | 0 | 1 = 0;
        for (let iy = 0; iy <= iySplit; iy++) {
          const vIdx = sliceOff + iy * dim + ix;
          const rawS = rawScalar[vIdx];
          if (solidSdfMm[vIdx] <= 0) {
            stB = 0;
            bufY[iy * dim + ix] = rawS;
          } else {
            stB = stepWsh416State(stB, rawS);
            bufY[iy * dim + ix] = latchedOutputValue(stB, rawS);
          }
        }
        let stT: -1 | 0 | 1 = 0;
        for (let iy = dim - 1; iy > iySplit; iy--) {
          const vIdx = sliceOff + iy * dim + ix;
          const rawS = rawScalar[vIdx];
          if (solidSdfMm[vIdx] <= 0) {
            stT = 0;
            bufY[iy * dim + ix] = rawS;
          } else {
            stT = stepWsh416State(stT, rawS);
            bufY[iy * dim + ix] = latchedOutputValue(stT, rawS);
          }
        }
      }

      for (let iy = 0; iy < dim; iy++) {
        const yMm = -halfExtentMm + iy * stepMm - cy0;
        for (let ix = 0; ix < dim; ix++) {
          const vIdx = sliceOff + iy * dim + ix;
          const rawS = rawScalar[vIdx];
          if (solidSdfMm[vIdx] <= 0 || Math.abs(rawS) >= opG) {
            out[vIdx] = rawS;
            continue;
          }
          const xMm = -halfExtentMm + ix * stepMm - cx0;
          const axW = xMm * xMm;
          const ayW = yMm * yMm;
          const wDen = axW + ayW;
          const vx = bufX[iy * dim + ix];
          const vy = bufY[iy * dim + ix];
          out[vIdx] = wDen > 1e-6 ? (axW * vx + ayW * vy) / wDen : 0.5 * (vx + vy);
        }
      }
    }
    return out;
  }

  const sampleRawAndSdf = (x: number, y: number, z: number, outPair: Float64Array): boolean => {
    const fx = (x + halfExtentMm) / stepMm;
    const fy = (y + halfExtentMm) / stepMm;
    const fz = (z + halfExtentMm) / stepMm;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= dim - 1 || fy >= dim - 1 || fz >= dim - 1) {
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

    outPair[0] =
      rawScalar[i000] * w000 + rawScalar[i100] * w100 + rawScalar[i010] * w010 + rawScalar[i110] * w110 +
      rawScalar[i001] * w001 + rawScalar[i101] * w101 + rawScalar[i011] * w011 + rawScalar[i111] * w111;
    outPair[1] =
      solidSdfMm[i000] * w000 + solidSdfMm[i100] * w100 + solidSdfMm[i010] * w010 + solidSdfMm[i110] * w110 +
      solidSdfMm[i001] * w001 + solidSdfMm[i101] * w101 + solidSdfMm[i011] * w011 + solidSdfMm[i111] * w111;
    return true;
  };

  // Sferyczna tablica promieni najazdu dośrodkowego wokół środka dipolowego (nEl x nAz x nR)
  const nEl = 56;
  const nAz = 112;
  const nR = 60;
  const rMax = halfExtentMm * 1.62;
  const dr = rMax / (nR - 1);
  const sphBuf = new Float32Array(nEl * nAz * nR);
  const tmpPair = new Float64Array(2);

  for (let iEl = 0; iEl < nEl; iEl++) {
    const el = -0.5 * Math.PI + (Math.PI * iEl) / (nEl - 1);
    const cosEl = Math.cos(el);
    const sinEl = Math.sin(el);

    for (let iAz = 0; iAz < nAz; iAz++) {
      const az = -Math.PI + (2 * Math.PI * iAz) / nAz;
      const dx = cosEl * Math.cos(az);
      const dy = sinEl;
      const dz = cosEl * Math.sin(az);
      const rayOff = (iEl * nAz + iAz) * nR;

      let latchState: -1 | 0 | 1 = 0;
      for (let ir = nR - 1; ir >= 0; ir--) {
        const r = ir * dr;
        const px = cx0 + r * dx;
        const py = cy0 + r * dy;
        const pz = cz0 + r * dz;
        if (!sampleRawAndSdf(px, py, pz, tmpPair)) {
          sphBuf[rayOff + ir] = 0;
          continue;
        }
        const rawS = tmpPair[0];
        const sdf = tmpPair[1];
        if (sdf <= 0) {
          latchState = 0;
          sphBuf[rayOff + ir] = rawS;
          continue;
        }
        latchState = stepWsh416State(latchState, rawS);
        sphBuf[rayOff + ir] = latchedOutputValue(latchState, rawS);
      }
    }
  }

  const out = new Float32Array(rawScalar.length);
  const solidCollarMm = Math.min(1.1, Math.max(0.55, stepMm * 0.42));
  let idx = 0;
  for (let iz = 0; iz < dim; iz++) {
    const z = -halfExtentMm + iz * stepMm;
    for (let iy = 0; iy < dim; iy++) {
      const y = -halfExtentMm + iy * stepMm;
      for (let ix = 0; ix < dim; ix++, idx++) {
        const sdf = solidSdfMm[idx];
        if (sdf <= -solidCollarMm) {
          out[idx] = 0;
          continue;
        }
        const rx = -halfExtentMm + ix * stepMm - cx0;
        const ry = y - cy0;
        const rz = z - cz0;
        const r = Math.hypot(rx, ry, rz);
        if (r < 1e-4 || sdf <= 0 || Math.abs(rawScalar[idx]) >= opG) {
          out[idx] = rawScalar[idx];
          continue;
        }

        const el = Math.asin(Math.max(-1, Math.min(1, ry / r)));
        const az = Math.atan2(rz, rx);

        const fEl = Math.max(0, Math.min(nEl - 1.0001, ((el + 0.5 * Math.PI) / Math.PI) * (nEl - 1)));
        let fAz = ((az + Math.PI) / (2 * Math.PI)) * nAz;
        if (fAz < 0) fAz += nAz;
        if (fAz >= nAz) fAz -= nAz;
        const fR = Math.max(0, Math.min(nR - 1.0001, r / dr));

        const iEl0 = Math.floor(fEl);
        const iEl1 = Math.min(nEl - 1, iEl0 + 1);
        const tEl = fEl - iEl0;

        const iAz0 = Math.floor(fAz) % nAz;
        const iAz1 = (iAz0 + 1) % nAz;
        const tAz = fAz - Math.floor(fAz);

        const iR0 = Math.floor(fR);
        const iR1 = Math.min(nR - 1, iR0 + 1);
        const tR = fR - iR0;

        const s00 =
          sphBuf[(iEl0 * nAz + iAz0) * nR + iR0] * (1 - tR) +
          sphBuf[(iEl0 * nAz + iAz0) * nR + iR1] * tR;
        const s10 =
          sphBuf[(iEl0 * nAz + iAz1) * nR + iR0] * (1 - tR) +
          sphBuf[(iEl0 * nAz + iAz1) * nR + iR1] * tR;
        const s01 =
          sphBuf[(iEl1 * nAz + iAz0) * nR + iR0] * (1 - tR) +
          sphBuf[(iEl1 * nAz + iAz0) * nR + iR1] * tR;
        const s11 =
          sphBuf[(iEl1 * nAz + iAz1) * nR + iR0] * (1 - tR) +
          sphBuf[(iEl1 * nAz + iAz1) * nR + iR1] * tR;

        const sEl0 = s00 * (1 - tAz) + s10 * tAz;
        const sEl1 = s01 * (1 - tAz) + s11 * tAz;
        out[idx] = sEl0 * (1 - tEl) + sEl1 * tEl;
      }
    }
  }
  return out;
}

/**
 * Rzutuje zbuforowane pole wektorowe 3D na skalarny sygnał S(r) (w gausach).
 */
export function projectVolumeToScalarField(
  volume: OrbitalFieldVolume3D,
  mode: OrbitalDetectionMode,
  customAzimuthDeg = 0,
  customElevationDeg = 45,
  tiltDeg = 0,
  scanOptions?: {
    centripetalGeometry?: CentripetalScanGeometry;
    sensorResponse?: HallSensorResponseMode;
    latchOperateGauss?: number;
    latchReleaseGauss?: number;
  }
): { scalarField: Float32Array; sensorAxis3D: [number, number, number] } {
  const { dim, halfExtentMm, stepMm, bx, by, bz, sceneMagnets } = volume;
  const total = dim * dim * dim;
  const rawField = new Float32Array(total);
  const sensorAxis3D = resolveSensorAxis3D(
    volume,
    mode,
    customAzimuthDeg,
    customElevationDeg,
    tiltDeg
  );

  const { center: dipCenter, weights: dipWeights } = computeDipoleWeightedCenter3D(volume);
  const [cx0, cy0, cz0] = dipCenter;

  if (mode === 'intrinsic_3d') {
    // Sprawdź, czy układ tworzy rzeczywisty zamknięty pierścień przestrzenny 2D (np. 12-segmentowy pierścień skośny),
    // a NIE jednowymiarową listwę liniową (jak 9-kostkowy szyk Halbacha, który mimo dwuosiowych momentów dipolowych leży na jednej prostej!).
    let isPlanarAzimuthalRing = false;
    if (sceneMagnets.length >= 6) {
      let t00 = 0;
      let t01 = 0;
      let t02 = 0;
      let t11 = 0;
      let t12 = 0;
      let t22 = 0;
      let c00 = 0;
      let c01 = 0;
      let c02 = 0;
      let c11 = 0;
      let c12 = 0;
      let c22 = 0;
      let wSum = 0;
      let rMin = Infinity;
      let rMax = 0;
      let rSum = 0;
      for (let m = 0; m < sceneMagnets.length; m++) {
        const [dx, dy, dz] = sceneMagnets[m].dipoleAxis3D;
        const [mx, my, mz] = sceneMagnets[m].center3D;
        const w = dipWeights[m] ?? 1;
        t00 += w * dx * dx;
        t01 += w * dx * dy;
        t02 += w * dx * dz;
        t11 += w * dy * dy;
        t12 += w * dy * dz;
        t22 += w * dz * dz;

        const rx = mx - cx0;
        const ry = my - cy0;
        const rz = mz - cz0;
        const rDist = Math.hypot(rx, ry, rz);
        if (rDist < rMin) rMin = rDist;
        if (rDist > rMax) rMax = rDist;
        rSum += rDist;
        wSum += w;
        c00 += w * rx * rx;
        c01 += w * rx * ry;
        c02 += w * rx * rz;
        c11 += w * ry * ry;
        c12 += w * ry * rz;
        c22 += w * rz * rz;
      }
      const eig = dominantSymmetricEigenvector3(t00, t01, t02, t11, t12, t22);
      const spatialEig = dominantSymmetricEigenvector3(c00, c01, c02, c11, c12, c22);
      const rMean = sceneMagnets.length > 0 ? rSum / sceneMagnets.length : 0;
      const isSpatialClosedRing =
        wSum > 0 &&
        rMean >= 10 &&
        spatialEig.lambdaSecond > 0.45 * spatialEig.lambdaMax &&
        (rMax - rMin) / Math.max(1e-3, rMean) < 0.35;
      if (isSpatialClosedRing && eig.lambdaSecond > 0.72 * eig.lambdaMax) {
        isPlanarAzimuthalRing = true;
      }
    }

    let ringRMean = 0;
    if (isPlanarAzimuthalRing) {
      for (let m = 0; m < sceneMagnets.length; m++) {
        const mc = sceneMagnets[m].center3D;
        ringRMean += Math.hypot(mc[0] - cx0, mc[1] - cy0, mc[2] - cz0);
      }
      ringRMean /= Math.max(1, sceneMagnets.length);

      // Rzut na lokalne pole kierunków dipolowych poszczególnych segmentów z gładką regularyzacją w pobliżu osi symetrii (ρ -> 0),
      // eliminującą numeryczne znoszenie się momentów 0/0 w środku otworu pierścienia
      const ringAxis = computeAssemblyToroidalAxis3D(volume);
      const rInner = Math.max(2.5, ringRMean * 0.1);
      const rOuter = Math.max(rInner + 3.0, ringRMean * 0.36);

      let idx = 0;
      for (let iz = 0; iz < dim; iz++) {
        const z = -halfExtentMm + iz * stepMm;
        for (let iy = 0; iy < dim; iy++) {
          const y = -halfExtentMm + iy * stepMm;
          for (let ix = 0; ix < dim; ix++, idx++) {
            const x = -halfExtentMm + ix * stepMm;
            const rxC = x - cx0;
            const ryC = y - cy0;
            const rzC = z - cz0;
            const zAx = rxC * ringAxis[0] + ryC * ringAxis[1] + rzC * ringAxis[2];
            const rho = Math.hypot(
              rxC - zAx * ringAxis[0],
              ryC - zAx * ringAxis[1],
              rzC - zAx * ringAxis[2]
            );
            const tRhoRaw = Math.max(0, Math.min(1, (rho - rInner) / (rOuter - rInner)));
            const rhoBlend = tRhoRaw * tRhoRaw * (3 - 2 * tRhoRaw);

            let ux = 0;
            let uy = 0;
            let uz = 0;
            for (let m = 0; m < sceneMagnets.length; m++) {
              const mc = sceneMagnets[m].center3D;
              const md = sceneMagnets[m].dipoleAxis3D;
              const dx = x - mc[0];
              const dy = y - mc[1];
              const dz = z - mc[2];
              const d2 = dx * dx + dy * dy + dz * dz + 36.0;
              const w = (dipWeights[m] ?? 1) / (d2 * d2);
              ux += md[0] * w;
              uy += md[1] * w;
              uz += md[2] * w;
            }
            const uLen = Math.hypot(ux, uy, uz);
            let dirX = ringAxis[0];
            let dirY = ringAxis[1];
            let dirZ = ringAxis[2];
            if (uLen > 1e-8 && rhoBlend > 1e-4) {
              const sx = ux / uLen;
              const sy = uy / uLen;
              const sz = uz / uLen;
              dirX = ringAxis[0] * (1 - rhoBlend) + sx * rhoBlend;
              dirY = ringAxis[1] * (1 - rhoBlend) + sy * rhoBlend;
              dirZ = ringAxis[2] * (1 - rhoBlend) + sz * rhoBlend;
              const dLen = Math.hypot(dirX, dirY, dirZ) || 1;
              dirX /= dLen;
              dirY /= dLen;
              dirZ /= dLen;
            }
            rawField[idx] = bx[idx] * dirX + by[idx] * dirY + bz[idx] * dirZ;
          }
        }
      }
    } else {
      // Własna główna oś magnetyczna układu — obraca się w przestrzeni sztywno razem z magnesami
      const [ux, uy, uz] = volume.primaryAxis3D;
      for (let i = 0; i < total; i++) {
        rawField[i] = bx[i] * ux + by[i] * uy + bz[i] * uz;
      }
    }
  } else if (mode === 'vector_3axis') {
    for (let i = 0; i < total; i++) {
      rawField[i] = Math.hypot(bx[i], by[i], bz[i]);
    }
  } else if (mode === 'azimuthal_phi') {
    let [ax, ay, az] = sensorAxis3D;
    if (Math.abs(tiltDeg) > 1e-5) {
      const tiltRad = (tiltDeg * Math.PI) / 180.0;
      const cosT = Math.cos(tiltRad);
      const sinT = Math.sin(tiltRad);
      const rx = ax * cosT - ay * sinT;
      const ry = ax * sinT + ay * cosT;
      ax = rx;
      ay = ry;
    }
    let idx = 0;
    for (let iz = 0; iz < dim; iz++) {
      const z = -halfExtentMm + iz * stepMm;
      for (let iy = 0; iy < dim; iy++) {
        const y = -halfExtentMm + iy * stepMm;
        for (let ix = 0; ix < dim; ix++, idx++) {
          const x = -halfExtentMm + ix * stepMm;
          const dx = x - cx0;
          const dy = y - cy0;
          const dz = z - cz0;
          const zAx = dx * ax + dy * ay + dz * az;
          const rx = dx - zAx * ax;
          const ry = dy - zAx * ay;
          const rz = dz - zAx * az;
          const rho = Math.hypot(rx, ry, rz);
          if (rho < 1e-3) {
            rawField[idx] = 0;
            continue;
          }
          // Kierunek styczny obwodowy e_φ = (a × r_⊥) / ρ wokół osi obrotu układu
          const ePhiX = (ay * rz - az * ry) / rho;
          const ePhiY = (az * rx - ax * rz) / rho;
          const ePhiZ = (ax * ry - ay * rx) / rho;
          rawField[idx] = bx[idx] * ePhiX + by[idx] * ePhiY + bz[idx] * ePhiZ;
        }
      }
    }
  } else if (mode === 'radial_p') {
    const geom = scanOptions?.centripetalGeometry ?? 'spherical_center';
    const hasTilt = Math.abs(tiltDeg) > 1e-5;
    const tiltRad = (tiltDeg * Math.PI) / 180.0;
    const cosT = Math.cos(tiltRad);
    const sinT = Math.sin(tiltRad);

    let idx = 0;
    for (let iz = 0; iz < dim; iz++) {
      const z = -halfExtentMm + iz * stepMm;
      for (let iy = 0; iy < dim; iy++) {
        const y = -halfExtentMm + iy * stepMm;
        for (let ix = 0; ix < dim; ix++, idx++) {
          const x = -halfExtentMm + ix * stepMm;
          let ux = 0;
          let uy = 0;
          let uz = 0;

          if (geom === 'planar_ct_board') {
            // Dośrodkowe prowadzenie sondy 360° płasko na równoległych tablicach tomografii CT (płaszczyzny X–Y)
            const dx = x - cx0;
            const dy = y - cy0;
            const rXY = Math.hypot(dx, dy);
            if (rXY >= 1e-4) {
              ux = dx / rXY;
              uy = dy / rXY;
            }
          } else if (geom === 'multicenter_dipole' && sceneMagnets.length > 1) {
            let sx = 0;
            let sy = 0;
            let sz = 0;
            for (let m = 0; m < sceneMagnets.length; m++) {
              const mc = sceneMagnets[m].center3D;
              const dx = x - mc[0];
              const dy = y - mc[1];
              const dz = z - mc[2];
              const d2 = dx * dx + dy * dy + dz * dz + 9.0;
              const invD3 = dipWeights[m] / (d2 * Math.sqrt(d2));
              sx += dx * invD3;
              sy += dy * invD3;
              sz += dz * invD3;
            }
            const sLen = Math.hypot(sx, sy, sz);
            if (sLen >= 1e-8) {
              ux = sx / sLen;
              uy = sy / sLen;
              uz = sz / sLen;
            }
          } else {
            const dx = x - cx0;
            const dy = y - cy0;
            const dz = z - cz0;
            const r = Math.hypot(dx, dy, dz);
            if (r >= 1e-4) {
              ux = dx / r;
              uy = dy / r;
              uz = dz / r;
            }
          }

          if (ux === 0 && uy === 0 && uz === 0) {
            rawField[idx] = 0;
            continue;
          }

          if (hasTilt) {
            const rx = ux * cosT - uy * sinT;
            const ry = ux * sinT + uy * cosT;
            ux = rx;
            uy = ry;
          }

          rawField[idx] = bx[idx] * ux + by[idx] * uy + bz[idx] * uz;
        }
      }
    }
  } else {
    const [ux, uy, uz] = sensorAxis3D;
    for (let i = 0; i < total; i++) {
      rawField[i] = bx[i] * ux + by[i] * uy + bz[i] * uz;
    }
  }

  const scalarField =
    scanOptions?.sensorResponse === 'bipolar_latch_sweep'
      ? applyBipolarLatchSweep(
          rawField,
          volume,
          dipCenter,
          mode,
          scanOptions?.latchOperateGauss ?? 25,
          scanOptions?.latchReleaseGauss
        )
      : rawField;

  return { scalarField, sensorAxis3D };
}

// Definicja 12 krawędzi sześcianu zgodna z tablicami edgeTable / triTable z Three.js MarchingCubes.js:
// Wierzchołki lokalne sześcianu:
//   0:(0,0,0), 1:(1,0,0), 2:(0,1,0), 3:(1,1,0), 4:(0,0,1), 5:(1,0,1), 6:(0,1,1), 7:(1,1,1)
// Uwaga na kolejność bitów w Three.js MarchingCubes.js (linie 246-253):
//   c0=(0,0,0)->bit 1, c1=(1,0,0)->bit 2, c3=(1,1,0)->bit 4, c2=(0,1,0)->bit 8,
//   c4=(0,0,1)->bit 16, c5=(1,0,1)->bit 32, c7=(1,1,1)->bit 64, c6=(0,1,1)->bit 128.
// Krawędzie 0..11 łączą pary z tego zestawu:
const MC_EDGE_ENDPOINTS: ReadonlyArray<[number, number, number, number, number, number, number]> = [
  // [dxA, dyA, dzA, dxB, dyB, dzB, axisDir (0=X, 1=Y, 2=Z)]
  [0, 0, 0, 1, 0, 0, 0], // e0: (0,0,0)-(1,0,0)
  [1, 0, 0, 1, 1, 0, 1], // e1: (1,0,0)-(1,1,0)
  [0, 1, 0, 1, 1, 0, 0], // e2: (0,1,0)-(1,1,0)
  [0, 0, 0, 0, 1, 0, 1], // e3: (0,0,0)-(0,1,0)
  [0, 0, 1, 1, 0, 1, 0], // e4: (0,0,1)-(1,0,1)
  [1, 0, 1, 1, 1, 1, 1], // e5: (1,0,1)-(1,1,1)
  [0, 1, 1, 1, 1, 1, 0], // e6: (0,1,1)-(1,1,1)
  [0, 0, 1, 0, 1, 1, 1], // e7: (0,0,1)-(0,1,1)
  [0, 0, 0, 0, 0, 1, 2], // e8: (0,0,0)-(0,0,1)
  [1, 0, 0, 1, 0, 1, 2], // e9: (1,0,0)-(1,0,1)
  [1, 1, 0, 1, 1, 1, 2], // e10: (1,1,0)-(1,1,1)
  [0, 1, 0, 0, 1, 1, 2], // e11: (0,1,0)-(0,1,1)
];

/**
 * Wyciąga gładką, zespawaną po krawędziach siatkę trójkątów izopowierzchni { field * sign >= isoLevel }
 * z analitycznymi normalnymi z gradientu pola skalarnego (dającymi lustrzaną gładkość powłok 3D).
 */
export function extractSignedIsosurfaceMesh(
  scalarField: Float32Array,
  dim: number,
  halfExtentMm: number,
  isoLevelGauss: number,
  polaritySign: 1 | -1
): IndexedIsosurfaceMeshData {
  const stepMm = (2 * halfExtentMm) / (dim - 1);
  const dim2 = dim * dim;
  const iso = Math.max(0.25, isoLevelGauss);

  const sampleSigned = (idx: number) => scalarField[idx] * polaritySign;

  const sampleGradient = (ix: number, iy: number, iz: number, out: Float32Array, off: number) => {
    const xm = ix > 0 ? ix - 1 : 0;
    const xp = ix < dim - 1 ? ix + 1 : dim - 1;
    const ym = iy > 0 ? iy - 1 : 0;
    const yp = iy < dim - 1 ? iy + 1 : dim - 1;
    const zm = iz > 0 ? iz - 1 : 0;
    const zp = iz < dim - 1 ? iz + 1 : dim - 1;

    const baseYZ = iz * dim2 + iy * dim;
    const gx = (sampleSigned(baseYZ + xp) - sampleSigned(baseYZ + xm)) / ((xp - xm) * stepMm);
    const gy =
      (sampleSigned(iz * dim2 + yp * dim + ix) - sampleSigned(iz * dim2 + ym * dim + ix)) /
      ((yp - ym) * stepMm);
    const gz =
      (sampleSigned(zp * dim2 + iy * dim + ix) - sampleSigned(zm * dim2 + iy * dim + ix)) /
      ((zp - zm) * stepMm);

    // Normalna skierowana na zewnątrz bąbla { val >= iso }, czyli w stronę malejących wartości (-grad)
    out[off] = -gx;
    out[off + 1] = -gy;
    out[off + 2] = -gz;
  };

  // Spawanie wierzchołków leżących na tych samych krawędziach siatki: klucz = (baseVoxelIdx * 3 + axisDir)
  const edgeVertexMap = new Int32Array(dim * dim * dim * 3);
  edgeVertexMap.fill(-1);

  const posList: number[] = [];
  const normList: number[] = [];
  const idxList: number[] = [];
  const gradA = new Float32Array(3);
  const gradB = new Float32Array(3);
  const edgeVertIndices = new Int32Array(12);

  // Wymuś domknięcie na brzegach sześcianu (1 woksel od ścianki), gdyby bardzo niski próg dotknął granicy
  const valAt = (ix: number, iy: number, iz: number): number => {
    if (ix === 0 || iy === 0 || iz === 0 || ix === dim - 1 || iy === dim - 1 || iz === dim - 1) {
      return 0;
    }
    return scalarField[iz * dim2 + iy * dim + ix] * polaritySign;
  };

  for (let iz = 0; iz < dim - 1; iz++) {
    for (let iy = 0; iy < dim - 1; iy++) {
      for (let ix = 0; ix < dim - 1; ix++) {
        const f000 = valAt(ix, iy, iz);
        const f100 = valAt(ix + 1, iy, iz);
        const f010 = valAt(ix, iy + 1, iz);
        const f110 = valAt(ix + 1, iy + 1, iz);
        const f001 = valAt(ix, iy, iz + 1);
        const f101 = valAt(ix + 1, iy, iz + 1);
        const f011 = valAt(ix, iy + 1, iz + 1);
        const f111 = valAt(ix + 1, iy + 1, iz + 1);

        let cubeIndex = 0;
        if (f000 < iso) cubeIndex |= 1;
        if (f100 < iso) cubeIndex |= 2;
        if (f110 < iso) cubeIndex |= 4;
        if (f010 < iso) cubeIndex |= 8;
        if (f001 < iso) cubeIndex |= 16;
        if (f101 < iso) cubeIndex |= 32;
        if (f111 < iso) cubeIndex |= 64;
        if (f011 < iso) cubeIndex |= 128;

        const bits = edgeTable[cubeIndex];
        if (bits === 0) continue;

        for (let e = 0; e < 12; e++) {
          if ((bits & (1 << e)) === 0) continue;
          const ep = MC_EDGE_ENDPOINTS[e];
          const ax = ix + ep[0];
          const ay = iy + ep[1];
          const az = iz + ep[2];
          const edgeKey = (az * dim2 + ay * dim + ax) * 3 + ep[6];

          let vIdx = edgeVertexMap[edgeKey];
          if (vIdx === -1) {
            const bxi = ix + ep[3];
            const byi = iy + ep[4];
            const bzi = iz + ep[5];

            const va = valAt(ax, ay, az);
            const vb = valAt(bxi, byi, bzi);
            const denom = vb - va;
            const mu = Math.abs(denom) > 1e-7 ? Math.max(0, Math.min(1, (iso - va) / denom)) : 0.5;

            const px = -halfExtentMm + (ax + mu * (bxi - ax)) * stepMm;
            const py = -halfExtentMm + (ay + mu * (byi - ay)) * stepMm;
            const pz = -halfExtentMm + (az + mu * (bzi - az)) * stepMm;

            sampleGradient(ax, ay, az, gradA, 0);
            sampleGradient(bxi, byi, bzi, gradB, 0);
            let nx = gradA[0] + mu * (gradB[0] - gradA[0]);
            let ny = gradA[1] + mu * (gradB[1] - gradA[1]);
            let nz = gradA[2] + mu * (gradB[2] - gradA[2]);
            const nLen = Math.hypot(nx, ny, nz);
            if (nLen > 1e-8) {
              nx /= nLen;
              ny /= nLen;
              nz /= nLen;
            } else {
              nx = 0;
              ny = 1;
              nz = 0;
            }

            vIdx = posList.length / 3;
            posList.push(px, py, pz);
            normList.push(nx, ny, nz);
            edgeVertexMap[edgeKey] = vIdx;
          }
          edgeVertIndices[e] = vIdx;
        }

        const rowOffset = cubeIndex * 16;
        for (let t = 0; t < 16; t += 3) {
          const e0 = triTable[rowOffset + t];
          if (e0 === -1) break;
          const e1 = triTable[rowOffset + t + 1];
          const e2 = triTable[rowOffset + t + 2];
          idxList.push(edgeVertIndices[e0], edgeVertIndices[e1], edgeVertIndices[e2]);
        }
      }
    }
  }

  return {
    positions: new Float32Array(posList),
    normals: new Float32Array(normList),
    indices: new Uint32Array(idxList),
    vertexCount: posList.length / 3,
    triangleCount: idxList.length / 3,
  };
}

/**
 * Wyciąga białe obrysy warstw tomograficznych CT (Marching Squares 2D na stosie równoległych przekrojów
 * oraz dwóch głównych płaszczyznach osiowych, dokładnie jak na Ryc. 55, 57, 61, 199, 214, 226 u Salcuniego).
 */
export function extractTomographicSliceContours(
  scalarField: Float32Array,
  dim: number,
  halfExtentMm: number,
  isoLevelGauss: number,
  polaritySign: 1 | -1,
  parallelSliceCount = 15,
  includeMeridianRibs = true
): Float32Array {
  const stepMm = (2 * halfExtentMm) / (dim - 1);
  const dim2 = dim * dim;
  const iso = Math.max(0.25, isoLevelGauss);
  const segs: number[] = [];

  const sampleTrilinearSigned = (xMm: number, yMm: number, zMm: number): number => {
    const fx = (xMm + halfExtentMm) / stepMm;
    const fy = (yMm + halfExtentMm) / stepMm;
    const fz = (zMm + halfExtentMm) / stepMm;
    if (fx <= 0.5 || fy <= 0.5 || fz <= 0.5 || fx >= dim - 1.5 || fy >= dim - 1.5 || fz >= dim - 1.5) {
      return 0;
    }
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const ty = fy - iy;
    const tz = fz - iz;

    const c000 = scalarField[iz * dim2 + iy * dim + ix];
    const c100 = scalarField[iz * dim2 + iy * dim + ix + 1];
    const c010 = scalarField[iz * dim2 + (iy + 1) * dim + ix];
    const c110 = scalarField[iz * dim2 + (iy + 1) * dim + ix + 1];
    const c001 = scalarField[(iz + 1) * dim2 + iy * dim + ix];
    const c101 = scalarField[(iz + 1) * dim2 + iy * dim + ix + 1];
    const c011 = scalarField[(iz + 1) * dim2 + (iy + 1) * dim + ix];
    const c111 = scalarField[(iz + 1) * dim2 + (iy + 1) * dim + ix + 1];

    const c00 = c000 * (1 - tx) + c100 * tx;
    const c10 = c010 * (1 - tx) + c110 * tx;
    const c01 = c001 * (1 - tx) + c101 * tx;
    const c11 = c011 * (1 - tx) + c111 * tx;
    const c0 = c00 * (1 - ty) + c10 * ty;
    const c1 = c01 * (1 - ty) + c11 * ty;
    return (c0 * (1 - tz) + c1 * tz) * polaritySign;
  };

  const gridN = Math.max(84, dim + 32);
  const gridStep = (2 * halfExtentMm) / (gridN - 1);
  const sliceBuf = new Float32Array(gridN * gridN);

  const tracePlane = (mapUVTo3D: (uMm: number, vMm: number) => [number, number, number]) => {
    for (let j = 0; j < gridN; j++) {
      const vMm = -halfExtentMm + j * gridStep;
      for (let i = 0; i < gridN; i++) {
        const uMm = -halfExtentMm + i * gridStep;
        const [x, y, z] = mapUVTo3D(uMm, vMm);
        sliceBuf[j * gridN + i] = sampleTrilinearSigned(x, y, z);
      }
    }

    for (let j = 0; j < gridN - 1; j++) {
      const v0 = -halfExtentMm + j * gridStep;
      const v1 = v0 + gridStep;
      for (let i = 0; i < gridN - 1; i++) {
        const u0 = -halfExtentMm + i * gridStep;
        const u1 = u0 + gridStep;

        const f00 = sliceBuf[j * gridN + i];
        const f10 = sliceBuf[j * gridN + i + 1];
        const f11 = sliceBuf[(j + 1) * gridN + i + 1];
        const f01 = sliceBuf[(j + 1) * gridN + i];

        let mask = 0;
        if (f00 >= iso) mask |= 1;
        if (f10 >= iso) mask |= 2;
        if (f11 >= iso) mask |= 4;
        if (f01 >= iso) mask |= 8;
        if (mask === 0 || mask === 15) continue;

        const interp = (fa: number, fb: number) => {
          const d = fb - fa;
          return Math.abs(d) > 1e-7 ? Math.max(0, Math.min(1, (iso - fa) / d)) : 0.5;
        };

        const edgePt = (edgeId: number): [number, number, number] => {
          if (edgeId === 0) return mapUVTo3D(u0 + interp(f00, f10) * gridStep, v0);
          if (edgeId === 1) return mapUVTo3D(u1, v0 + interp(f10, f11) * gridStep);
          if (edgeId === 2) return mapUVTo3D(u0 + interp(f01, f11) * gridStep, v1);
          return mapUVTo3D(u0, v0 + interp(f00, f01) * gridStep);
        };

        const pushSeg = (eA: number, eB: number) => {
          const a = edgePt(eA);
          const b = edgePt(eB);
          segs.push(a[0], a[1], a[2], b[0], b[1], b[2]);
        };

        switch (mask) {
          case 1:
          case 14:
            pushSeg(3, 0);
            break;
          case 2:
          case 13:
            pushSeg(0, 1);
            break;
          case 3:
          case 12:
            pushSeg(3, 1);
            break;
          case 4:
          case 11:
            pushSeg(1, 2);
            break;
          case 5:
            pushSeg(3, 2);
            pushSeg(0, 1);
            break;
          case 6:
          case 9:
            pushSeg(0, 2);
            break;
          case 7:
          case 8:
            pushSeg(3, 2);
            break;
          case 10:
            pushSeg(3, 0);
            pushSeg(1, 2);
            break;
        }
      }
    }
  };

  // Stos równoległych skanów CT wzdłuż osi głębokości Z
  const count = Math.max(5, parallelSliceCount);
  const span = halfExtentMm * 0.88;
  for (let k = 0; k < count; k++) {
    const zSlice = count === 1 ? 0 : -span + (2 * span * k) / (count - 1);
    tracePlane((u, v) => [u, v, zSlice]);
  }
  if (includeMeridianRibs) {
    tracePlane((u, v) => [0, v, u]);
    tracePlane((u, v) => [u, 0, v]);
  }

  return new Float32Array(segs);
}

/**
 * Buduje wypełnione półprzezroczyste płyty warstw tomografii CT (stos równoległych tablic dynamicznych 2D
 * złożonych w przestrzeni 3D dokładnie tak jak na ilustracjach Salcuniego ze str. 213, 230, 232, 236, 238 i 245).
 */
export function extractTomographicSlicePlates(
  scalarField: Float32Array,
  dim: number,
  halfExtentMm: number,
  isoLevelGauss: number,
  polaritySign: 1 | -1,
  parallelSliceCount = 19
): IndexedIsosurfaceMeshData {
  const stepMm = (2 * halfExtentMm) / (dim - 1);
  const dim2 = dim * dim;
  const iso = Math.max(0.25, isoLevelGauss);

  const sampleTrilinearSigned = (xMm: number, yMm: number, zMm: number): number => {
    const fx = (xMm + halfExtentMm) / stepMm;
    const fy = (yMm + halfExtentMm) / stepMm;
    const fz = (zMm + halfExtentMm) / stepMm;
    if (fx <= 0.5 || fy <= 0.5 || fz <= 0.5 || fx >= dim - 1.5 || fy >= dim - 1.5 || fz >= dim - 1.5) {
      return 0;
    }
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const ty = fy - iy;
    const tz = fz - iz;

    const c000 = scalarField[iz * dim2 + iy * dim + ix];
    const c100 = scalarField[iz * dim2 + iy * dim + ix + 1];
    const c010 = scalarField[iz * dim2 + (iy + 1) * dim + ix];
    const c110 = scalarField[iz * dim2 + (iy + 1) * dim + ix + 1];
    const c001 = scalarField[(iz + 1) * dim2 + iy * dim + ix];
    const c101 = scalarField[(iz + 1) * dim2 + iy * dim + ix + 1];
    const c011 = scalarField[(iz + 1) * dim2 + (iy + 1) * dim + ix];
    const c111 = scalarField[(iz + 1) * dim2 + (iy + 1) * dim + ix + 1];

    const c00 = c000 * (1 - tx) + c100 * tx;
    const c10 = c010 * (1 - tx) + c110 * tx;
    const c01 = c001 * (1 - tx) + c101 * tx;
    const c11 = c011 * (1 - tx) + c111 * tx;
    const c0 = c00 * (1 - ty) + c10 * ty;
    const c1 = c01 * (1 - ty) + c11 * ty;
    return (c0 * (1 - tz) + c1 * tz) * polaritySign;
  };

  const gridN = Math.max(80, dim + 28);
  const gridStep = (2 * halfExtentMm) / (gridN - 1);
  const sliceBuf = new Float32Array(gridN * gridN);

  const posList: number[] = [];
  const normList: number[] = [];
  const idxList: number[] = [];

  const pushPolygonFan = (pts: Array<[number, number]>, zMm: number) => {
    if (pts.length < 3) return;
    const baseIdx = posList.length / 3;
    for (let k = 0; k < pts.length; k++) {
      posList.push(pts[k][0], pts[k][1], zMm);
      normList.push(0, 0, 1);
    }
    for (let t = 1; t < pts.length - 1; t++) {
      idxList.push(baseIdx, baseIdx + t, baseIdx + t + 1);
    }
  };

  const count = Math.max(5, parallelSliceCount);
  const span = halfExtentMm * 0.88;

  for (let k = 0; k < count; k++) {
    const zSlice = count === 1 ? 0 : -span + (2 * span * k) / (count - 1);

    for (let j = 0; j < gridN; j++) {
      const vMm = -halfExtentMm + j * gridStep;
      for (let i = 0; i < gridN; i++) {
        const uMm = -halfExtentMm + i * gridStep;
        sliceBuf[j * gridN + i] = sampleTrilinearSigned(uMm, vMm, zSlice);
      }
    }

    for (let j = 0; j < gridN - 1; j++) {
      const v0 = -halfExtentMm + j * gridStep;
      const v1 = v0 + gridStep;
      for (let i = 0; i < gridN - 1; i++) {
        const u0 = -halfExtentMm + i * gridStep;
        const u1 = u0 + gridStep;

        const f00 = sliceBuf[j * gridN + i];
        const f10 = sliceBuf[j * gridN + i + 1];
        const f11 = sliceBuf[(j + 1) * gridN + i + 1];
        const f01 = sliceBuf[(j + 1) * gridN + i];

        let mask = 0;
        if (f00 >= iso) mask |= 1;
        if (f10 >= iso) mask |= 2;
        if (f11 >= iso) mask |= 4;
        if (f01 >= iso) mask |= 8;
        if (mask === 0) continue;

        if (mask === 15) {
          const b = posList.length / 3;
          posList.push(u0, v0, zSlice, u1, v0, zSlice, u1, v1, zSlice, u0, v1, zSlice);
          normList.push(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1);
          idxList.push(b, b + 1, b + 2, b, b + 2, b + 3);
          continue;
        }

        const interp = (fa: number, fb: number) => {
          const d = fb - fa;
          return Math.abs(d) > 1e-7 ? Math.max(0, Math.min(1, (iso - fa) / d)) : 0.5;
        };

        const e0: [number, number] = [u0 + interp(f00, f10) * gridStep, v0];
        const e1: [number, number] = [u1, v0 + interp(f10, f11) * gridStep];
        const e2: [number, number] = [u0 + interp(f01, f11) * gridStep, v1];
        const e3: [number, number] = [u0, v0 + interp(f00, f01) * gridStep];

        // Zbierz wielokąt części komórki { f >= iso } w kolejności obiegowej wokół komórki
        const poly: Array<[number, number]> = [];
        if (f00 >= iso) poly.push([u0, v0]);
        if ((f00 >= iso) !== (f10 >= iso)) poly.push(e0);
        if (f10 >= iso) poly.push([u1, v0]);
        if ((f10 >= iso) !== (f11 >= iso)) poly.push(e1);
        if (f11 >= iso) poly.push([u1, v1]);
        if ((f11 >= iso) !== (f01 >= iso)) poly.push(e2);
        if (f01 >= iso) poly.push([u0, v1]);
        if ((f01 >= iso) !== (f00 >= iso)) poly.push(e3);

        if (mask === 5) {
          pushPolygonFan([[u0, v0], e0, e3], zSlice);
          pushPolygonFan([[u1, v1], e2, e1], zSlice);
        } else if (mask === 10) {
          pushPolygonFan([[u1, v0], e1, e0], zSlice);
          pushPolygonFan([[u0, v1], e3, e2], zSlice);
        } else {
          pushPolygonFan(poly, zSlice);
        }
      }
    }
  }

  return {
    positions: new Float32Array(posList),
    normals: new Float32Array(normList),
    indices: new Uint32Array(idxList),
    vertexCount: posList.length / 3,
    triangleCount: idxList.length / 3,
  };
}

/**
 * Śledzi ciągłe zamknięte linie przepływu pola magnetycznego 3D wychodzące z biegunów północnych,
 * zataczające pętle w przestrzeni i wracające do biegunów południowych.
 * Linie te są wewnętrzną cechą samego magnesu: obracają się sztywno razem z magnesem,
 * pokazując naocznie, dlaczego pochylenie pętli względem stołu zmienia kształt bąbli wznoszących i opadających.
 */
export function extractMagneticStreamlines3D(
  volume: OrbitalFieldVolume3D
): MagneticStreamlines3DData {
  const { dim, halfExtentMm, stepMm, bx, by, bz, solidSdfMm, sceneMagnets } = volume;
  if (sceneMagnets.length === 0) {
    return {
      positions: new Float32Array(0),
      colors: new Float32Array(0),
      segmentCount: 0,
    };
  }

  const dim2 = dim * dim;
  const bound = halfExtentMm * 0.94;
  const ds = Math.max(0.9, stepMm * 0.52);

  const sampleVec = (x: number, y: number, z: number, out: Float64Array): boolean => {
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

  const seeds: Array<[number, number, number]> = [];
  const azCount = sceneMagnets.length <= 1 ? 10 : sceneMagnets.length <= 2 ? 8 : 6;
  const radialMultipliers = sceneMagnets.length <= 2 ? [1.45, 2.35, 3.45] : [1.6, 2.7];

  for (let mIdx = 0; mIdx < sceneMagnets.length; mIdx++) {
    const item = sceneMagnets[mIdx];
    const [cx, cy, cz] = item.center3D;
    const [mx, my, mz] = item.dipoleAxis3D;

    // Baza ortonormalna prostopadła do osi dipola magnesu
    let ux = 0;
    let uy = 0;
    let uz = 1;
    if (Math.abs(mz) > 0.85) {
      ux = 1;
      uy = 0;
      uz = 0;
    }
    let e1x = my * uz - mz * uy;
    let e1y = mz * ux - mx * uz;
    let e1z = mx * uy - my * ux;
    const e1Len = Math.hypot(e1x, e1y, e1z) || 1;
    e1x /= e1Len;
    e1y /= e1Len;
    e1z /= e1Len;

    const e2x = my * e1z - mz * e1y;
    const e2y = mz * e1x - mx * e1z;
    const e2z = mx * e1y - my * e1x;

    const rBase = Math.max(
      4.5,
      Math.max(item.localHalfFerro[0], item.localHalfFerro[1], item.localHalfFerro[2])
    );

    for (let rIdx = 0; rIdx < radialMultipliers.length; rIdx++) {
      const rad = rBase * radialMultipliers[rIdx];
      for (let k = 0; k < azCount; k++) {
        const phi = (2 * Math.PI * k) / azCount + rIdx * 0.31;
        const c = Math.cos(phi);
        const s = Math.sin(phi);
        seeds.push([
          cx + rad * (c * e1x + s * e2x),
          cy + rad * (c * e1y + s * e2y),
          cz + rad * (c * e1z + s * e2z),
        ]);
      }
    }

    // Dwie linie osiowe z samego środka obu biegunów
    const poleDist = rBase + Math.max(2.2, stepMm * 1.1);
    seeds.push([cx + mx * poleDist, cy + my * poleDist, cz + mz * poleDist]);
    seeds.push([cx - mx * poleDist, cy - my * poleDist, cz - mz * poleDist]);

    // Dla pierścienia dodaj linię w samym środku powietrznego otworu!
    if (item.magnet.shape === 'ring') {
      seeds.push([cx, cy, cz]);
    }
  }

  const posOut: number[] = [];
  const colOut: number[] = [];
  const samp = new Float64Array(4);
  const sampMid = new Float64Array(4);

  const traceHalf = (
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
      if (!sampleVec(px, py, pz, samp)) break;
      if (samp[3] <= 0.32) break;
      const bLen = Math.hypot(samp[0], samp[1], samp[2]);
      if (bLen < 1.1) break;

      const vx = (samp[0] / bLen) * dirSign;
      const vy = (samp[1] / bLen) * dirSign;
      const vz = (samp[2] / bLen) * dirSign;

      const mx = px + vx * ds * 0.5;
      const my = py + vy * ds * 0.5;
      const mz = pz + vz * ds * 0.5;
      if (!sampleVec(mx, my, mz, sampMid)) break;
      const midLen = Math.hypot(sampMid[0], sampMid[1], sampMid[2]);
      if (midLen < 1.1) break;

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

  for (let sIdx = 0; sIdx < seeds.length; sIdx++) {
    const [sx, sy, sz] = seeds[sIdx];
    if (!sampleVec(sx, sy, sz, samp)) continue;
    if (samp[3] <= 0.45) continue;
    if (Math.hypot(samp[0], samp[1], samp[2]) < 1.5) continue;

    const backPts = traceHalf(sx, sy, sz, -1, 95);
    const fwdPts = traceHalf(sx, sy, sz, 1, 95);

    const chain: Array<[number, number, number]> = [];
    for (let i = backPts.length - 1; i >= 0; i--) {
      chain.push(backPts[i]);
    }
    chain.push([sx, sy, sz]);
    for (let i = 0; i < fwdPts.length; i++) {
      chain.push(fwdPts[i]);
    }

    if (chain.length < 4) continue;
    const invTotal = 1 / Math.max(1, chain.length - 1);

    for (let i = 0; i < chain.length - 1; i++) {
      const a = chain[i];
      const b = chain[i + 1];
      posOut.push(a[0], a[1], a[2], b[0], b[1], b[2]);

      // Subtelny gradient wzdłuż strugi od ciepłego złota przy wypływie z bieguna N
      // przez jasną kość słoniową na łuku równikowym po chłodny srebrzysty błękit przy wpływie do S
      const tA = i * invTotal;
      const tB = (i + 1) * invTotal;
      colOut.push(
        1.0 - 0.22 * tA,
        0.93 - 0.06 * Math.abs(tA - 0.5),
        0.66 + 0.32 * tA,
        1.0 - 0.22 * tB,
        0.93 - 0.06 * Math.abs(tB - 0.5),
        0.66 + 0.32 * tB
      );
    }
  }

  return {
    positions: new Float32Array(posOut),
    colors: new Float32Array(colOut),
    segmentCount: posOut.length / 6,
  };
}

/**
 * Pełna ekstrakcja geometrii 3D Orbitali Magnetycznych z gotowej objętości pola B(X, Y, Z).
 */
export function extractOrbitalGeometry3D(
  volume: OrbitalFieldVolume3D,
  options: {
    detectionMode?: OrbitalDetectionMode;
    centripetalGeometry?: CentripetalScanGeometry;
    sensorResponse?: HallSensorResponseMode;
    latchOperateGauss?: number;
    latchReleaseGauss?: number;
    thresholdGauss: number;
    tiltDeg?: number;
    customAzimuthDeg?: number;
    customElevationDeg?: number;
    sliceCount?: number;
    includeTomographyContours?: boolean;
    includeTomographyPlates?: boolean;
  }
): OrbitalExtractedGeometry3D {
  const mode = options.detectionMode ?? 'table_vertical';
  const { scalarField, sensorAxis3D } = projectVolumeToScalarField(
    volume,
    mode,
    options.customAzimuthDeg ?? 0,
    options.customElevationDeg ?? 45,
    options.tiltDeg ?? 0,
    {
      centripetalGeometry: options.centripetalGeometry,
      sensorResponse: options.sensorResponse,
      latchOperateGauss: options.latchOperateGauss ?? options.thresholdGauss,
      latchReleaseGauss: options.latchReleaseGauss,
    }
  );

  const th = Math.max(1, options.thresholdGauss);
  const positiveMesh = extractSignedIsosurfaceMesh(
    scalarField,
    volume.dim,
    volume.halfExtentMm,
    th,
    1
  );
  const negativeMesh = extractSignedIsosurfaceMesh(
    scalarField,
    volume.dim,
    volume.halfExtentMm,
    th,
    -1
  );

  const wantContours = options.includeTomographyContours !== false;
  const wantPlates = options.includeTomographyPlates === true;
  const sc = options.sliceCount ?? (wantPlates ? 19 : 15);
  const includeRibs = !wantPlates;

  const positiveSliceSegments = wantContours
    ? extractTomographicSliceContours(scalarField, volume.dim, volume.halfExtentMm, th, 1, sc, includeRibs)
    : new Float32Array(0);
  const negativeSliceSegments = wantContours
    ? extractTomographicSliceContours(scalarField, volume.dim, volume.halfExtentMm, th, -1, sc, includeRibs)
    : new Float32Array(0);

  const emptyMesh: IndexedIsosurfaceMeshData = {
    positions: new Float32Array(0),
    normals: new Float32Array(0),
    indices: new Uint32Array(0),
    vertexCount: 0,
    triangleCount: 0,
  };

  const positiveTomographyPlates = wantPlates
    ? extractTomographicSlicePlates(scalarField, volume.dim, volume.halfExtentMm, th, 1, sc)
    : emptyMesh;
  const negativeTomographyPlates = wantPlates
    ? extractTomographicSlicePlates(scalarField, volume.dim, volume.halfExtentMm, th, -1, sc)
    : emptyMesh;

  return {
    sensorAxis3D,
    scalarField,
    positiveMesh,
    negativeMesh,
    positiveSliceSegments,
    negativeSliceSegments,
    positiveTomographyPlates,
    negativeTomographyPlates,
  };
}

/**
 * Generuje teksturę RGBA ruchomej tafli skanera zawieszonej w przestrzeni 3D:
 * - 'hall_board': dwubiegunowa tablica czujnika Halla Salcuniego (czerwone i niebieskie strefy z białym obrysem progu)
 * - 'ferrocell_lens': optyczna symulacja przekroju Soczewki Ferrocell (36 białych diod obwodowych, jasne wstęgi
 *   poziomego przepływu i ciemne gardziele pionowego przebicia dokładnie tam, gdzie płaty 3D przebijają taflę!)
 */
export function computeScannerSliceTextureRGBA(
  volume: OrbitalFieldVolume3D,
  scalarField: Float32Array,
  options: {
    mode: 'hall_board' | 'ferrocell_lens' | 'green_film';
    axis: ScannerPlaneAxis;
    offsetMm: number;
    sliceTiltDeg?: number;
    lightingMode?: ScannerLightingMode;
    thresholdGauss: number;
    texSize?: number;
  }
): { rgba: Uint8Array; size: number } {
  const size = options.texSize ?? 192;
  const rgba = new Uint8Array(size * size * 4);
  const { dim, halfExtentMm, stepMm, bx, by, bz, solidSdfMm } = volume;
  const dim2 = dim * dim;
  const clampedOffset = Math.max(-halfExtentMm * 0.96, Math.min(halfExtentMm * 0.96, options.offsetMm));
  const th = Math.max(1, options.thresholdGauss);
  const tiltRad = ((options.sliceTiltDeg ?? 0) * Math.PI) / 180.0;
  const cosTilt = Math.cos(tiltRad);
  const sinTilt = Math.sin(tiltRad);
  const lightingMode = options.lightingMode ?? 'white';

  // Baza ortonormalna (eU, eV, eN) tafli przekroju w przestrzeni 3D z uwzględnieniem pochylenia tafli sliceTiltDeg
  let eUx = 1, eUy = 0, eUz = 0;
  let eVx = 0, eVy = 1, eVz = 0;
  let eNx = 0, eNy = 0, eNz = 1;
  let cPx = 0, cPy = 0, cPz = 0;

  if (options.axis === 'z') {
    // Obrót tafli wokół osi X (eU): eV = (0, cos, sin), eN = (0, -sin, cos)
    eUx = 1; eUy = 0; eUz = 0;
    eVx = 0; eVy = cosTilt; eVz = sinTilt;
    eNx = 0; eNy = -sinTilt; eNz = cosTilt;
    cPz = clampedOffset;
  } else if (options.axis === 'y') {
    // Płaszczyzna pozioma pochylana wokół osi X: w PlaneGeometry po rotateX(pi/2 + tilt):
    // lokalne +X -> (1,0,0), lokalne +Y -> (0, -sinTilt, cosTilt), normalna +Z -> (0, -cosTilt, -sinTilt) lub zgodnie z Three.js Euler('XYZ'):
    // Dla Euler(pi/2 + tilt, 0, 0): R_x(pi/2 + tilt) daje:
    //   eU = (1, 0, 0), eV = (0, -sinTilt, cosTilt), eN = (0, -cosTilt, -sinTilt)
    eUx = 1; eUy = 0; eUz = 0;
    eVx = 0; eVy = -sinTilt; eVz = cosTilt;
    eNx = 0; eNy = -cosTilt; eNz = -sinTilt;
    cPy = clampedOffset;
  } else {
    // Płaszczyzna boczna X: Euler(0, -pi/2, tilt) -> R_y(-pi/2) * R_z(tilt)
    // Kolumny R_y(-pi/2) = [[0,0,-1],[0,1,0],[1,0,0]] pomnożone przez R_z(tilt):
    //   eU = (0, sinTilt, cosTilt), eV = (0, cosTilt, -sinTilt), eN = (-1, 0, 0) — pochylmy normalną wokół osi Z:
    //   Euler(0, -pi/2 + tilt, 0)? Lepiej pochylać przekrój boczny względem pionu (obrót wokół osi Z przed R_y? Nie: R_z(tilt) * R_y(-pi/2)):
    //   Weźmy prosty Euler('ZYX') lub obrót wokół osi Z świata: eU = (0, 0, 1), eV = (-sinTilt, cosTilt, 0), eN = (-cosTilt, -sinTilt, 0)!
    eUx = 0; eUy = 0; eUz = 1;
    eVx = -sinTilt; eVy = cosTilt; eVz = 0;
    eNx = -cosTilt; eNy = -sinTilt; eNz = 0;
    cPx = clampedOffset;
  }

  const mapPlaneTo3D = (uMm: number, vMm: number, outPt: Float64Array) => {
    outPt[0] = cPx + uMm * eUx + vMm * eVx;
    outPt[1] = cPy + uMm * eUy + vMm * eVy;
    outPt[2] = cPz + uMm * eUz + vMm * eVz;
  };

  const sampleVecAndScalar = (
    xMm: number,
    yMm: number,
    zMm: number,
    out: Float64Array
  ) => {
    const fx = (xMm + halfExtentMm) / stepMm;
    const fy = (yMm + halfExtentMm) / stepMm;
    const fz = (zMm + halfExtentMm) / stepMm;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= dim - 1 || fy >= dim - 1 || fz >= dim - 1) {
      out[0] = 0;
      out[1] = 0;
      out[2] = 0;
      out[3] = 0;
      out[4] = 999;
      return;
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
      scalarField[i000] * w000 + scalarField[i100] * w100 + scalarField[i010] * w010 + scalarField[i110] * w110 +
      scalarField[i001] * w001 + scalarField[i101] * w101 + scalarField[i011] * w011 + scalarField[i111] * w111;
    out[4] =
      solidSdfMm[i000] * w000 + solidSdfMm[i100] * w100 + solidSdfMm[i010] * w010 + solidSdfMm[i110] * w110 +
      solidSdfMm[i001] * w001 + solidSdfMm[i101] * w101 + solidSdfMm[i011] * w011 + solidSdfMm[i111] * w111;
  };

  const samp = new Float64Array(5);
  const pt3 = new Float64Array(3);
  const discR = halfExtentMm * 0.96;

  if (options.mode === 'hall_board') {
    const sGrid = new Float32Array(size * size);
    const sdfGrid = new Float32Array(size * size);

    for (let row = 0; row < size; row++) {
      const vMm = -halfExtentMm + ((2 * halfExtentMm) * row) / (size - 1);
      for (let col = 0; col < size; col++) {
        const uMm = -halfExtentMm + ((2 * halfExtentMm) * col) / (size - 1);
        mapPlaneTo3D(uMm, vMm, pt3);
        sampleVecAndScalar(pt3[0], pt3[1], pt3[2], samp);
        const idx2 = row * size + col;
        sGrid[idx2] = samp[3];
        sdfGrid[idx2] = samp[4];
      }
    }

    for (let row = 0; row < size; row++) {
      const vMm = -halfExtentMm + ((2 * halfExtentMm) * row) / (size - 1);
      const rm = row > 0 ? row - 1 : 0;
      const rp = row < size - 1 ? row + 1 : size - 1;

      for (let col = 0; col < size; col++) {
        const uMm = -halfExtentMm + ((2 * halfExtentMm) * col) / (size - 1);
        const cm = col > 0 ? col - 1 : 0;
        const cp = col < size - 1 ? col + 1 : size - 1;
        const idx2 = row * size + col;
        const pIdx = idx2 * 4;

        const sdf = sdfGrid[idx2];
        if (sdf < 0) {
          rgba[pIdx] = 182;
          rgba[pIdx + 1] = 192;
          rgba[pIdx + 2] = 208;
          rgba[pIdx + 3] = 215;
          continue;
        }

        const sVal = sGrid[idx2];
        const absS = Math.abs(sVal);
        const dsdx = (Math.abs(sGrid[row * size + cp]) - Math.abs(sGrid[row * size + cm])) / Math.max(1, cp - cm);
        const dsdy = (Math.abs(sGrid[rp * size + col]) - Math.abs(sGrid[rm * size + col])) / Math.max(1, rp - rm);
        const gradPx = Math.max(0.35, Math.hypot(dsdx, dsdy));

        const signedPx = (absS - th) / gradPx;

        const gridLine =
          Math.abs(uMm / 15 - Math.round(uMm / 15)) < 0.024 ||
          Math.abs(vMm / 15 - Math.round(vMm / 15)) < 0.024;
        const bgBase = gridLine ? 54 : 16;
        let r = bgBase;
        let g = bgBase + 8;
        let b = bgBase + 20;
        let a = gridLine ? 88 : 40;

        const fillCov = Math.max(0, Math.min(1, signedPx + 0.65));
        const rimCov = Math.max(0, 1 - Math.abs(signedPx) / 1.35);

        if (fillCov > 0) {
          const sat = Math.min(1, 0.48 + 0.52 * Math.log1p(Math.max(0, absS - th) / th));
          const lobeR = sVal >= 0 ? Math.round(195 + 55 * sat) : Math.round(28 + 18 * (1 - sat));
          const lobeG = sVal >= 0 ? Math.round(30 + 18 * (1 - sat)) : Math.round(84 + 38 * sat);
          const lobeB = sVal >= 0 ? Math.round(42 + 16 * (1 - sat)) : Math.round(212 + 42 * sat);
          const lobeA = Math.round(170 + 48 * sat);

          r = Math.round(r + (lobeR - r) * fillCov);
          g = Math.round(g + (lobeG - g) * fillCov);
          b = Math.round(b + (lobeB - b) * fillCov);
          a = Math.round(a + (lobeA - a) * fillCov);
        }

        if (rimCov > 0) {
          const w = rimCov * rimCov * (3 - 2 * rimCov);
          r = Math.round(r + (248 - r) * w);
          g = Math.round(g + (250 - g) * w);
          b = Math.round(b + (255 - b) * w);
          a = Math.round(a + (242 - a) * w);
        }

        rgba[pIdx] = r;
        rgba[pIdx + 1] = g;
        rgba[pIdx + 2] = b;
        rgba[pIdx + 3] = a;
      }
    }

    return { rgba, size };
  }

  // Pomocnicza funkcja dokładnego (niezamaskowanego kołnierzem izopowierzchni) pola B tuż przy ściance magnesu
  const evalUnmaskedAirField3D = (x3: number, y3: number, z3: number, out3: Float64Array) => {
    const Xf = x3 + volume.origin3D[0];
    const Yf = -(z3 + volume.origin3D[2]);
    const Zf = y3 + volume.origin3D[1];
    let bxf = 0;
    let byf = 0;
    let bzf = 0;
    for (let mIdx = 0; mIdx < volume.sceneMagnets.length; mIdx++) {
      const sm = volume.sceneMagnets[mIdx];
      const cx = sm.center3D[0] + volume.origin3D[0];
      const cy = -(sm.center3D[2] + volume.origin3D[2]);
      const cz = sm.center3D[1] + volume.origin3D[1];
      const c = evalMagnetAt3DCenter(Xf, Yf, Zf, cx, cy, cz, sm.magnet);
      bxf += c.bx;
      byf += c.by;
      bzf += c.bz;
    }
    out3[0] = bxf;
    out3[1] = bzf;
    out3[2] = -byf;
  };
  const exactB3 = new Float64Array(3);

  if (options.mode === 'green_film') {
    // Zielona folia magnetyczna z mikro-płatkami niklu w zawiesinie olejowej (Distinti, rozdz. 8, Ryc. 8-13 i 8-14):
    // - Gdy wektor B leży stycznie do powierzchni folii (bPar >> |bn|), płaskie płatki ustawiają się równolegle do folii
    //   i odbijają światło jak jasne, metaliczno-szmaragdowe lustro (jasna linia równika / płaszczyzny bezwładności).
    // - Gdy wektor B przebija folię prostopadle (|bn| >> bPar), płatki stają sztorcem i światło wpada w głębokie
    //   szczeliny między nimi, dając ciemny oliwkowo-czarny pas nad biegunami.
    for (let row = 0; row < size; row++) {
      const vMm = -halfExtentMm + ((2 * halfExtentMm) * row) / (size - 1);
      for (let col = 0; col < size; col++) {
        const uMm = -halfExtentMm + ((2 * halfExtentMm) * col) / (size - 1);
        const pIdx = (row * size + col) * 4;
        mapPlaneTo3D(uMm, vMm, pt3);
        sampleVecAndScalar(pt3[0], pt3[1], pt3[2], samp);

        const sdf = samp[4];
        if (sdf < -0.25) {
          rgba[pIdx] = 148;
          rgba[pIdx + 1] = 163;
          rgba[pIdx + 2] = 184;
          rgba[pIdx + 3] = 225;
          continue;
        }

        let bvx = samp[0];
        let bvy = samp[1];
        let bvz = samp[2];
        if (sdf < stepMm * 1.35) {
          evalUnmaskedAirField3D(pt3[0], pt3[1], pt3[2], exactB3);
          bvx = exactB3[0];
          bvy = exactB3[1];
          bvz = exactB3[2];
        }

        const bu = bvx * eUx + bvy * eUy + bvz * eUz;
        const bv = bvx * eVx + bvy * eVy + bvz * eVz;
        const bn = bvx * eNx + bvy * eNy + bvz * eNz;

        const bPar = Math.hypot(bu, bv);
        const bMag = Math.hypot(bPar, bn);
        const align = (bMag * bMag) / (bMag * bMag + 22 * 22);
        const cos2Tangent = bMag > 1e-4 ? (bPar * bPar) / (bMag * bMag) : 0.5;
        const specularFlake = Math.pow(cos2Tangent, 1.85);
        const reflect = (1 - align) * 0.44 + align * (0.06 + 0.94 * specularFlake);

        const grain = 0.96 + 0.04 * Math.sin(uMm * 3.7 + vMm * 2.9) * Math.cos(uMm * 2.3 - vMm * 4.1);
        const lum = Math.max(0.03, Math.min(1, reflect * grain));

        const r = Math.round(14 + 148 * Math.pow(lum, 1.35));
        const g = Math.round(32 + 214 * Math.pow(lum, 0.92));
        const b = Math.round(18 + 122 * Math.pow(lum, 1.45));
        const border =
          row <= 1 || col <= 1 || row >= size - 2 || col >= size - 2;

        rgba[pIdx] = border ? 74 : r;
        rgba[pIdx + 1] = border ? 222 : g;
        rgba[pIdx + 2] = border ? 128 : b;
        rgba[pIdx + 3] = border ? 235 : Math.round(196 + 44 * align);
      }
    }

    return { rgba, size };
  }

  // Tryb 'ferrocell_lens': 36 diod na obwodzie kołowej tafli (białych lub naprzemiennych R-G-B jak w Soczewce Ferrocell)
  const ledCount = 36;
  const ledCos = new Float64Array(ledCount);
  const ledSin = new Float64Array(ledCount);
  const ledR = new Float64Array(ledCount);
  const ledG = new Float64Array(ledCount);
  const ledB = new Float64Array(ledCount);

  for (let k = 0; k < ledCount; k++) {
    const a = (2 * Math.PI * k) / ledCount;
    ledCos[k] = Math.cos(a);
    ledSin[k] = Math.sin(a);
    if (lightingMode === 'tricolor') {
      // Trzy ciągłe łuki barwne po 120° (czerwony, zielony, niebieski) spójnie z pierścieniem trójbarwnym w Soczewce
      const ch = Math.floor((k * 3) / ledCount) % 3;
      if (ch === 0) {
        ledR[k] = 1.0; ledG[k] = 0.16; ledB[k] = 0.14;
      } else if (ch === 1) {
        ledR[k] = 0.14; ledG[k] = 0.96; ledB[k] = 0.30;
      } else {
        ledR[k] = 0.18; ledG[k] = 0.46; ledB[k] = 1.0;
      }
    } else {
      ledR[k] = 1.03;
      ledG[k] = 0.95;
      ledB[k] = 0.80;
    }
  }

  const nFilm = 1.47;
  const obsDistMm = 220.0;

  for (let row = 0; row < size; row++) {
    const vMm = -halfExtentMm + ((2 * halfExtentMm) * row) / (size - 1);
    for (let col = 0; col < size; col++) {
      const uMm = -halfExtentMm + ((2 * halfExtentMm) * col) / (size - 1);
      const pIdx = (row * size + col) * 4;

      const rPlane = Math.hypot(uMm, vMm);
      if (rPlane > discR) {
        rgba[pIdx] = 0;
        rgba[pIdx + 1] = 0;
        rgba[pIdx + 2] = 0;
        rgba[pIdx + 3] = 0;
        continue;
      }

      mapPlaneTo3D(uMm, vMm, pt3);
      sampleVecAndScalar(pt3[0], pt3[1], pt3[2], samp);
      const sdf = samp[4];

      let bvx = samp[0];
      let bvy = samp[1];
      let bvz = samp[2];
      if (sdf >= -0.4 && sdf < stepMm * 1.35) {
        evalUnmaskedAirField3D(pt3[0], pt3[1], pt3[2], exactB3);
        bvx = exactB3[0];
        bvy = exactB3[1];
        bvz = exactB3[2];
      }

      const bu = bvx * eUx + bvy * eUy + bvz * eUz;
      const bv = bvx * eVx + bvy * eVy + bvz * eVz;
      const bn = bvx * eNx + bvy * eNy + bvz * eNz;

      const bMag = Math.hypot(bu, bv, bn);
      const kappaZ = computeFerrocellStericKappaZ(bMag, 0.42);
      const bEffU = bu;
      const bEffV = bv;
      const bEffN = bn * kappaZ * 0.30;
      const bEffLen = Math.hypot(bEffU, bEffV, bEffN);

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let totalInt = 0;

      if (bEffLen > 0.15 && sdf >= -0.4) {
        const tU = bEffU / bEffLen;
        const tV = bEffV / bEffLen;
        const tN = bEffN / bEffLen;
        const sin2Zenith = Math.max(0, 1 - tN * tN);
        const chainOrder = (bMag * bMag) / (bMag * bMag + 45 * 45);
        const zenithGate = Math.max(0, Math.min(1, (sin2Zenith - 0.006) / 0.134));
        const align = chainOrder * zenithGate * zenithGate * (3 - 2 * zenithGate);
        const normScale = align / (ledCount * 0.092);

        // Promień obserwatora po załamaniu na górnej tafli szkła (z korektą znaku R_hat - I_hat i normalizacją dwusiecznej)
        const ru = (-uMm / obsDistMm) / nFilm;
        const rv = (-vMm / obsDistMm) / nFilm;
        const rn = Math.sqrt(Math.max(0.02, 1 - ru * ru - rv * rv));

        for (let k = 0; k < ledCount; k++) {
          const lu = discR * ledCos[k];
          const lv = discR * ledSin[k];
          const [iu, iv, iN] = refractRimAirToFilm3D(lu, lv, -1.2, uMm, vMm, nFilm, false, discR);
          const duR = ru - iu;
          const dvR = rv - iv;
          const dnR = rn - iN;
          const dRLen = Math.hypot(duR, dvR, dnR) || 1;
          const coneDot = (duR * tU + dvR * tV + dnR * tN) / dRLen;
          const w = Math.exp(-(coneDot * coneDot) / (2 * 0.042 * 0.042)) * normScale;
          sumR += w * ledR[k];
          sumG += w * ledG[k];
          sumB += w * ledB[k];
        }
        totalInt = Math.max(sumR, sumG, sumB);
      }

      const absBn = Math.abs(bn);
      const rimGlow = rPlane > discR * 0.965 ? 0.55 : 0;
      const frost = 0.048 * (1 - 0.78 * Math.max(0, Math.min(1, (absBn - 140) / 340)));
      const outR = Math.pow(Math.min(1, frost + sumR * 0.92 + rimGlow), 1 / 2.05);
      const outG = Math.pow(Math.min(1, frost + sumG * 0.92 + rimGlow * 0.95), 1 / 2.05);
      const outB = Math.pow(Math.min(1, frost * 1.25 + sumB * 0.92 + rimGlow * 0.88), 1 / 2.05);

      rgba[pIdx] = Math.round(255 * Math.min(1, outR));
      rgba[pIdx + 1] = Math.round(255 * Math.min(1, outG));
      rgba[pIdx + 2] = Math.round(255 * Math.min(1, outB));
      rgba[pIdx + 3] = rPlane > discR * 0.985 ? 245 : Math.round(188 + 62 * Math.min(1, totalInt));
    }
  }

  return { rgba, size };
}

/**
 * Pełny zestaw 14 wzorcowych układów przestrzennych z książki Marsio Salcuniego „Orbitale magnetyczne”.
 * Każdy układ ma wiernie odwzorowaną geometrię brył, właściwy odstęp powietrzny (bez przenikania brył)
 * oraz odpowiadający doświadczeniu kierunek detekcji czujnika Halla.
 */
function buildSeamlessMultipolarHorseshoe3D(prefix: string): FerroMagnet[] {
  const archR = 13.5;
  const archY0 = 1.0;
  const archSegments = 7;
  const halfChord = Number((archR * Math.sin(Math.PI / (2 * archSegments)) + 0.35).toFixed(2));
  const list: FerroMagnet[] = [
    {
      id: `${prefix}-leg-l`,
      shape: 'cuboid',
      x: -archR,
      y: -7.0,
      angleDeg: 90,
      orientation: 'sideways',
      polaritySign: 1,
      remanenceGauss: 8000,
      sizeMm: 8.0,
      thicknessMm: 3.4,
      innerRatio: 0.5,
    },
  ];
  const archPolarities: Array<1 | -1> = [1, 1, -1, -1, -1, 1, 1];
  for (let k = 0; k < archSegments; k++) {
    const th = Math.PI - ((k + 0.5) * Math.PI) / archSegments;
    const x = Number((archR * Math.cos(th)).toFixed(2));
    const y = Number((archY0 + archR * Math.sin(th)).toFixed(2));
    const tanDeg = (((th * 180) / Math.PI - 90) % 360 + 360) % 360;
    list.push({
      id: `${prefix}-arch-${k + 1}`,
      shape: 'cuboid',
      x,
      y,
      angleDeg: Number(tanDeg.toFixed(1)),
      orientation: 'sideways',
      polaritySign: archPolarities[k],
      remanenceGauss: 7500,
      sizeMm: halfChord,
      thicknessMm: 3.3,
      innerRatio: 0.5,
    });
  }
  list.push({
    id: `${prefix}-leg-r`,
    shape: 'cuboid',
    x: archR,
    y: -7.0,
    angleDeg: 270,
    orientation: 'sideways',
    polaritySign: 1,
    remanenceGauss: 8000,
    sizeMm: 8.0,
    thicknessMm: 3.4,
    innerRatio: 0.5,
  });
  return list;
}

export const SALCUNI_ORBITAL_PRESETS: SalcuniOrbitalPreset[] = [
  {
    id: 'salcuni_d_parallel',
    title: 'Pojedyncza kostka pionowo — dwa bąble i pierścień równikowy',
    bookRef: 'Ryc. 55, str. 42 i 199',
    description:
      'Kostka stoi pionowo biegunem północnym w górę, a czujnik mierzy wzdłuż osi biegunów: nad i pod biegunami powstają czerwone bąble, a na równiku zamyka się niebieski pierścień powrotny.',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 30,
    magnets: [
      {
        id: 'sal-d-cube',
        shape: 'cube',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 8,
        thicknessMm: 8,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'salcuni_d_clover',
    title: 'Pojedyncza kostka płasko na stole — czterolistna koniczyna',
    bookRef: 'Ryc. 57, str. 43 i 202',
    description:
      'Ten sam sześcian położony płasko na boku (pomiar prostopadły do osi biegunów): pętle pola wznoszące się i opadające po obu stronach magnesu tworzą cztery skośne płaty koniczyny.',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 26,
    magnets: [
      {
        id: 'sal-d4-cube',
        shape: 'cube',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 8,
        thicknessMm: 8,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'salcuni_tilted_edge',
    title: 'Kostka pochylona pod kątem 45° — pęknięcie pierścienia równikowego',
    bookRef: 'Ryc. 19, str. 39',
    description:
      'Sześcian oparty na krawędzi pod kątem czterdziestu pięciu stopni względem kierunku detekcji: pierścień równikowy pęka i zaczyna przechodzić w dwa dominujące oraz dwa mniejsze skośne płaty.',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 28,
    magnets: [
      {
        id: 'sal-edge-cube',
        shape: 'cube',
        x: 0,
        y: 0,
        angleDeg: 90,
        orientation: 'polar',
        edgeOn: true,
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 8,
        thicknessMm: 8,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'salcuni_p_single',
    title: 'Pojedyncza kostka (skan dośrodkowy) — dwupłatowy orbital',
    bookRef: 'Ryc. 20 i 59, str. 44 i 206',
    description:
      'Skanowanie dośrodkowe ze wszystkich stron ku środkowi pojedynczego magnesu: pierścień równikowy znika, a pole dzieli się na dwie szerokie, spłaszczone czasze nad biegunem północnym i południowym.',
    recommendedDetection: 'radial_p',
    recommendedThresholdGauss: 28,
    magnets: [
      {
        id: 'sal-p-cube',
        shape: 'cube',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 8,
        thicknessMm: 8,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'salcuni_f_six_lobe',
    title: 'Dwie kostki w przyciąganiu bocznym — orbital sześciopłatowy',
    bookRef: 'Ryc. 61, str. 45, 61 i 210',
    description:
      'Dwie złączone ściankami kostki o przeciwnie skierowanych biegunach mierzone równolegle do osi: strumień spinający sąsiednie bieguny rozdziela przestrzeń na sześć naprzemiennych płatów.',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 26,
    magnets: [
      {
        id: 'sal-f-left',
        shape: 'cube',
        x: -8,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 8,
        thicknessMm: 8,
        innerRatio: 0.5,
      },
      {
        id: 'sal-f-right',
        shape: 'cube',
        x: 8,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: -1,
        remanenceGauss: 9500,
        sizeMm: 8,
        thicknessMm: 8,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'salcuni_f_eight_lobe',
    title: 'Dwie kostki płasko w przyciąganiu bocznym — orbital ośmiopłatowy',
    bookRef: 'Ryc. 67, str. 48, 62 i 218',
    description:
      'Dwie złączone kostki położone płasko w przyciąganiu bocznym i mierzone od góry prostopadle do dłuższego boku układu: w ośmiu narożach przestrzeni wyrasta osiem symetrycznych płatów.',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 24,
    magnets: [
      {
        id: 'sal-f8-left',
        shape: 'cube',
        x: -8,
        y: 0,
        angleDeg: 0,
        orientation: 'diametric',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 8,
        thicknessMm: 8,
        innerRatio: 0.5,
      },
      {
        id: 'sal-f8-right',
        shape: 'cube',
        x: 8,
        y: 0,
        angleDeg: 0,
        orientation: 'diametric',
        polaritySign: -1,
        remanenceGauss: 9500,
        sizeMm: 8,
        thicknessMm: 8,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'salcuni_repulsion_double_torus',
    title: 'Dwa magnesy sklejone w odpychaniu — dwa pierścienie i małe czapki',
    bookRef: 'Ryc. 65, str. 47, 60 i 216',
    description:
      'Dwa magnesy złączone jednoimiennymi biegunami w płaszczyźnie środkowej wypychają strumień promieniowo na zewnątrz, tworząc dwa rozszczepione pierścienie oraz niewielkie bąble na końcach.',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 28,
    magnets: [
      {
        id: 'sal-rep-bot',
        shape: 'cylinder',
        x: 0,
        y: 0,
        z: -8,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: -1,
        remanenceGauss: 9000,
        sizeMm: 8,
        thicknessMm: 8,
        innerRatio: 0.5,
      },
      {
        id: 'sal-rep-top',
        shape: 'cylinder',
        x: 0,
        y: 0,
        z: 8,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 9000,
        sizeMm: 8,
        thicknessMm: 8,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'salcuni_d_eight_lobe_gap',
    title: 'Przyciąganie dwóch kostek z odstępem 2 cm (skan poprzeczny) — cztery duże i cztery małe płaty',
    bookRef: 'Ryc. 63, str. 46, 59 i 222',
    description:
      'Dwie kostki zwrócone ku sobie w przyciąganiu osiowym wzdłuż X przez dokładnie dwucentymetrową szczelinę powietrzną (20 mm) przy pomiarze poprzecznym: cztery wielkie płaty na zewnątrz i cztery drobne płaty w szczelinie.',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 26,
    magnets: [
      {
        id: 'sal-gap8-left',
        shape: 'cube',
        x: -17,
        y: 0,
        z: 0,
        angleDeg: 0,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 7,
        thicknessMm: 7,
        innerRatio: 0.5,
      },
      {
        id: 'sal-gap8-right',
        shape: 'cube',
        x: 17,
        y: 0,
        z: 0,
        angleDeg: 0,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 7,
        thicknessMm: 7,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'salcuni_p_mushroom_gap',
    title: 'Przyciąganie z odstępem 3 cm (skan dośrodkowy) — czteropłatowy grzybek',
    bookRef: 'Ryc. 69, str. 49, 57 i 224',
    description:
      'Dwa magnesy w przyciąganiu osiowym oddalone o dokładnie trzy centymetry (30 mm szczeliny powietrznej) i skanowane dośrodkowo ku środkowi szczeliny: dwie rozległe zewnętrzne czasze oraz dwa przeciwstawne kołnierze wewnętrzne.',
    recommendedDetection: 'radial_p',
    recommendedThresholdGauss: 28,
    magnets: [
      {
        id: 'sal-mush-bot',
        shape: 'cuboid',
        x: 0,
        y: 0,
        z: -20,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 9,
        thicknessMm: 5.5,
        heightMm: 5.0,
        innerRatio: 0.5,
      },
      {
        id: 'sal-mush-top',
        shape: 'cuboid',
        x: 0,
        y: 0,
        z: 20,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 9,
        thicknessMm: 5.5,
        heightMm: 5.0,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'salcuni_s_concentric',
    title: 'Układ współśrodkowy trzech magnesów — zagnieżdżone powłoki matrioszki',
    bookRef: 'Ryc. 71, str. 50 i 55',
    description:
      'Centralny walec otoczony dwoma coraz większymi pierścieniami o naprzemiennie odwracanych biegunach tworzy wzdłuż osi zagnieżdżone w sobie kopuły o kolejno zmieniającym się znaku.',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 24,
    magnets: [
      {
        id: 'sal-s-core',
        shape: 'cylinder',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 10500,
        sizeMm: 5.5,
        thicknessMm: 6,
        innerRatio: 0.5,
      },
      {
        id: 'sal-s-ring1',
        shape: 'ring',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: -1,
        remanenceGauss: 9500,
        sizeMm: 16,
        thicknessMm: 5.5,
        innerRatio: 0.56,
      },
      {
        id: 'sal-s-ring2',
        shape: 'ring',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 9875,
        sizeMm: 30,
        thicknessMm: 5,
        innerRatio: 0.66,
      },
    ],
  },
  {
    id: 'salcuni_ring_226',
    title: 'Magnes pierścieniowy — odwrócenie bieguna w otworze',
    bookRef: 'Str. 226 i 228',
    description:
      'Pierścień mierzony równolegle do osi: oprócz głównych bąbli nad i pod pierścieniem oraz zewnętrznego pierścienia powrotnego, wewnątrz powietrznego otworu zamyka się rdzeń o przeciwnym znaku.',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 34,
    magnets: [
      {
        id: 'sal-ring-main',
        shape: 'ring',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 8000,
        sizeMm: 26,
        thicknessMm: 8,
        innerRatio: 0.58,
      },
    ],
  },
  {
    id: 'salcuni_bar_230',
    title: 'Magnes sztabkowy z sześciu kostek — rozciągnięty torus równikowy',
    bookRef: 'Str. 230 i 232',
    description:
      'Sześć połączonych szeregowo kostek tworzy długi magnes sztabkowy z szerokim niebieskim rękawem powrotnym wokół tułowia oraz dwoma czerwonymi bąblami na biegunach końcowych.',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 28,
    magnets: [-35, -21, -7, 7, 21, 35].map((zPos, idx) => ({
      id: `sal-bar-${idx + 1}`,
      shape: 'cube' as const,
      x: 0,
      y: 0,
      z: zPos,
      angleDeg: 0,
      orientation: 'polar' as const,
      polaritySign: 1 as const,
      remanenceGauss: 9000,
      sizeMm: 7,
      thicknessMm: 7,
      innerRatio: 0.5,
    })),
  },
  {
    id: 'salcuni_horseshoe_236',
    title: 'Podkowa klasyczna dipolowa — dwa ramiona ze zworą łukową',
    bookRef: 'Str. 234 (porównanie podkowy klasycznej)',
    description:
      'Klasyczna podkowa dipolowa ze zworą zamykającą strumień: detekcja wzdłuż linii biegunów ujawnia dwa zewnętrzne płaty biegunowe i mostek w szczelinie, a wzdłuż ramion — cztery płaty.',
    recommendedDetection: 'horizontal_x',
    recommendedThresholdGauss: 28,
    magnets: [
      {
        id: 'sal-horse-main',
        shape: 'horseshoe',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 8750,
        sizeMm: 13,
        thicknessMm: 8,
        innerRatio: 0.5,
        hasArchYoke: true,
      },
    ],
  },
  {
    id: 'salcuni_horseshoe_multipolar_235',
    title: 'Podkowa wielobiegunowa z aktywnym łukiem — cztery strefy w prześwicie',
    bookRef: 'Str. 140–143 (Ryc. 87–89) oraz str. 235–238',
    description:
      'Komercyjna podkowa z bezszczelinowym, wielobiegunowo namagnesowanym łukiem opisywana przez Salcuniego: oprócz końcówek N i S sam wygięty łuk wnosi dodatkowe bieguny tworzące czterostrefowy układ w prześwicie.',
    recommendedDetection: 'horizontal_z',
    recommendedThresholdGauss: 26,
    magnets: buildSeamlessMultipolarHorseshoe3D('sal-mu'),
  },
  {
    id: 'salcuni_halbach_243',
    title: 'Dziewięciosegmentowy szyk Halbacha — pięć płatów po stronie wzmocnionej',
    bookRef: 'Str. 243 do 245',
    description:
      'Dziewięć stykających się kostek obracanych kolejno o dziewięćdziesiąt stopni spina strumień od spodu wewnątrz metalu i wyrzuca pięć wysokich płatów ze skrzydłami po górnej stronie szyku.',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 30,
    magnets: [
      { id: 'sal-hal-1', x: -44, orientation: 'polar' as const, angleDeg: 0, polaritySign: 1 as const },
      { id: 'sal-hal-2', x: -33, orientation: 'sideways' as const, angleDeg: 180, polaritySign: 1 as const },
      { id: 'sal-hal-3', x: -22, orientation: 'polar' as const, angleDeg: 0, polaritySign: -1 as const },
      { id: 'sal-hal-4', x: -11, orientation: 'sideways' as const, angleDeg: 0, polaritySign: 1 as const },
      { id: 'sal-hal-5', x: 0, orientation: 'polar' as const, angleDeg: 0, polaritySign: 1 as const },
      { id: 'sal-hal-6', x: 11, orientation: 'sideways' as const, angleDeg: 180, polaritySign: 1 as const },
      { id: 'sal-hal-7', x: 22, orientation: 'polar' as const, angleDeg: 0, polaritySign: -1 as const },
      { id: 'sal-hal-8', x: 33, orientation: 'sideways' as const, angleDeg: 0, polaritySign: 1 as const },
      { id: 'sal-hal-9', x: 44, orientation: 'polar' as const, angleDeg: 0, polaritySign: 1 as const },
    ].map((cfg) => ({
      id: cfg.id,
      shape: 'cube' as const,
      x: cfg.x,
      y: 0,
      angleDeg: cfg.angleDeg,
      orientation: cfg.orientation,
      polaritySign: cfg.polaritySign,
      remanenceGauss: 8750,
      sizeMm: 5.5,
      thicknessMm: 5.5,
      innerRatio: 0.5,
    })),
  },
];

export interface ToroidalPhysicalPreset {
  id: string;
  shortTitle: string;
  supportsGapControl: boolean;
  supportsPolarityToggle: boolean;
  defaultPolarityMode?: 'attract' | 'repel';
  recommendedDetection: OrbitalDetectionMode;
  recommendedThresholdGauss: number;
  magnets: FerroMagnet[];
}

/**
 * Zwięzła, niezduplikowana lista fizycznych układów magnesów.
 */
export const TOROIDAL_3D_PRESETS: ToroidalPhysicalPreset[] = [
  {
    id: 'cube_single',
    shortTitle: 'Kostka pojedyncza',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 30,
    magnets: SALCUNI_ORBITAL_PRESETS[0].magnets,
  },
  {
    id: 'cylinder_single',
    shortTitle: 'Walec osiowy',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 30,
    magnets: [
      {
        id: 'tor-cyl-1',
        shape: 'cylinder',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 9750,
        sizeMm: 10,
        thicknessMm: 9,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'ring_hollow',
    shortTitle: 'Pierścień z otworem',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 34,
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_ring_226')!.magnets,
  },
  {
    id: 'horseshoe_u',
    shortTitle: 'Podkowa klasyczna U',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    recommendedDetection: 'horizontal_x',
    recommendedThresholdGauss: 28,
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_horseshoe_236')!.magnets,
  },
  {
    id: 'horseshoe_multipolar_u',
    shortTitle: 'Podkowa wielobiegunowa U',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    recommendedDetection: 'horizontal_z',
    recommendedThresholdGauss: 26,
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_horseshoe_multipolar_235')!.magnets,
  },
  {
    id: 'bar_long',
    shortTitle: 'Sztabka długa',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 28,
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_bar_230')!.magnets,
  },
  {
    id: 'pair_axial_gap',
    shortTitle: 'Para osiowa (szczelina 2 cm)',
    supportsGapControl: true,
    supportsPolarityToggle: true,
    defaultPolarityMode: 'attract',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 28,
    magnets: [
      {
        id: 'tor-ax-bot',
        shape: 'cylinder',
        x: 0,
        y: 0,
        z: -17.5,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 9,
        thicknessMm: 7.5,
        innerRatio: 0.5,
      },
      {
        id: 'tor-ax-top',
        shape: 'cylinder',
        x: 0,
        y: 0,
        z: 17.5,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 9,
        thicknessMm: 7.5,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'repulsion_axial',
    shortTitle: 'Odpychanie osiowe (S–S)',
    supportsGapControl: true,
    supportsPolarityToggle: true,
    defaultPolarityMode: 'repel',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 28,
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_repulsion_double_torus')!.magnets,
  },
  {
    id: 'pair_side_by_side',
    shortTitle: 'Para boczna kostek',
    supportsGapControl: true,
    supportsPolarityToggle: true,
    defaultPolarityMode: 'attract',
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 26,
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_f_six_lobe')!.magnets,
  },
  {
    id: 'concentric_three',
    shortTitle: 'Trzy współśrodkowe',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 24,
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_s_concentric')!.magnets,
  },
  {
    id: 'halbach_nine',
    shortTitle: 'Szyk Halbacha (9×)',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 30,
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_halbach_243')!.magnets,
  },
  {
    id: 'skewed_ring_12',
    shortTitle: 'Pierścień skośny 12× płytek 10×10×1 mm (12°)',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    recommendedDetection: 'table_vertical',
    recommendedThresholdGauss: 30,
    magnets: Array.from({ length: 12 }, (_, idx) => {
      const phiDeg = idx * 30;
      const phiRad = (phiDeg * Math.PI) / 180;
      const ringR = 24;
      return {
        id: `tor-skew12-${idx + 1}`,
        shape: 'cuboid' as const,
        x: Number((ringR * Math.cos(phiRad)).toFixed(2)),
        y: Number((ringR * Math.sin(phiRad)).toFixed(2)),
        angleDeg: (phiDeg + 12) % 360,
        orientation: 'diametric' as const,
        polaritySign: 1 as const,
        remanenceGauss: 13200,
        sizeMm: 5.0,
        thicknessMm: 0.5,
        heightMm: 5.0,
        innerRatio: 0.5,
      };
    }),
  },
];

function verticalHalfExtentMm(m: FerroMagnet): number {
  if (m.shape === 'cube') return Math.max(3, m.sizeMm);
  if (m.shape === 'cuboid') {
    return m.heightMm !== undefined ? Math.max(0.4, m.heightMm) : Math.max(2.5, m.thicknessMm * 0.9);
  }
  return Math.max(2, m.thicknessMm);
}

/**
 * Modyfikuje na żywo odstęp powietrzny oraz tryb przyciągania (N–S) / odpychania (N–N) dla par magnesów,
 * pilnując minimalnego styku ścianek tak, aby bryły nigdy w siebie nie wnikały.
 */
export function applyMultiMagnetVariation(
  magnets: FerroMagnet[],
  gapDeltaMm: number,
  polarityOverride: 'preset' | 'attract' | 'repel' = 'preset'
): FerroMagnet[] {
  if (magnets.length < 2) return magnets;

  const out = magnets.map((m) => ({ ...m }));

  if (out.length === 2) {
    const m0 = out[0];
    const m1 = out[1];
    const z0 = m0.z ?? 0;
    const z1 = m1.z ?? 0;
    const dx = m1.x - m0.x;
    const dy = m1.y - m0.y;
    const dz = z1 - z0;
    const dist = Math.hypot(dx, dy, dz);

    if (dist > 0.5) {
      const ux = dx / dist;
      const uy = dy / dist;
      const uz = dz / dist;
      const isAxialVertical = Math.abs(uz) > 0.7;

      const half0 = isAxialVertical ? verticalHalfExtentMm(m0) : Math.max(2, m0.sizeMm);
      const half1 = isAxialVertical ? verticalHalfExtentMm(m1) : Math.max(2, m1.sizeMm);
      const minCenterDist = half0 + half1 + 0.1;
      const nextDist = Math.max(minCenterDist, dist + gapDeltaMm);

      const midX = 0.5 * (m0.x + m1.x);
      const midY = 0.5 * (m0.y + m1.y);
      const midZ = 0.5 * (z0 + z1);

      m0.x = midX - 0.5 * nextDist * ux;
      m0.y = midY - 0.5 * nextDist * uy;
      m0.z = midZ - 0.5 * nextDist * uz;

      m1.x = midX + 0.5 * nextDist * ux;
      m1.y = midY + 0.5 * nextDist * uy;
      m1.z = midZ + 0.5 * nextDist * uz;

      if (polarityOverride !== 'preset') {
        const [d0x, d0y, d0z] = getMagnetDipoleAxis3D(m0);
        const [d1bx, d1by, d1bz] = getMagnetDipoleAxis3D({ ...m1, polaritySign: 1 });
        const sep3x = ux;
        const sep3y = uz;
        const sep3z = -uy;
        const dot0 = d0x * sep3x + d0y * sep3y + d0z * sep3z;
        const alignment = Math.abs(dot0);

        if (alignment > 0.65) {
          const dot1Pos = d1bx * sep3x + d1by * sep3y + d1bz * sep3z;
          const attractSign: 1 | -1 = dot0 * dot1Pos >= 0 ? 1 : -1;
          m1.polaritySign = polarityOverride === 'attract' ? attractSign : (-attractSign as 1 | -1);
        } else {
          const parDotPos = d0x * d1bx + d0y * d1by + d0z * d1bz;
          const attractSign: 1 | -1 = parDotPos >= 0 ? -1 : 1;
          m1.polaritySign = polarityOverride === 'attract' ? attractSign : (-attractSign as 1 | -1);
        }
      }
    }
  }

  return out;
}
