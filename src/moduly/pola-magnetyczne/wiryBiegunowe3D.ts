/**
 * Moduł fizyki i geometrii 3D dla zakładki „Wiry Biegunowe 3D” (klatka pomiarowa X, Y, Z).
 *
 * Układ współrzędnych modułu jest ściśle kartezjański Z-up (w milimetrach):
 *   - +X: oś pozioma w prawo-przód,
 *   - +Y: oś pozioma w głąb-prawo,
 *   - +Z: oś pionowa pionowo w górę (główna oś biegunowa stojącego magnesu),
 *   - Z = 0: pozioma płaszczyzna odniesienia z siatką milimetrową przechodząca przez środek układu.
 *
 * Dla każdego z 6 kształtów magnesów (kostka, sztabka, walec, pierścień z otworem, kula, podkowa U)
 * oraz dowolnych układów wielomagnesowych wyznaczamy w formie zamkniętej:
 *   1. Pełne pole indukcji B(r) = H(r) + M(r) (ciągłe w powietrzu i wewnątrz litego metalu),
 *   2. Skalarny potencjał magnetyczny Phi_m(r), spełniający H = -grad(Phi_m),
 *   3. Wektorowy potencjał magnetyczny A(r) w cechowaniu Coulomba (rot A = B, div A = 0),
 *   4. Odległość ze znakiem d_Omega(r) od powierzchni litego metalu (d_Omega < 0 w metalu, > 0 w powietrzu),
 *   5. Niezmiennik stożka lejów biegunowych I_pol(r) = (B · grad|B|)^2 / (|B|^2 |grad|B||^2).
 */

import {
  FerroMagnet,
  Magnet3DBounds,
  Magnet3DPlacement,
  bulirschCel,
  createStandardFerroMagnet,
  evalMagnetAt3DCenter,
  getMagnet3DBounds,
} from './fizykaSoczewki';
import {
  SALCUNI_ORBITAL_PRESETS,
  TOROIDAL_3D_PRESETS,
  singleMagnetSolidSdfFerroMm,
} from './orbitaleMagnetyczne3D';

export type VortexTwistModel = 'counter_polar' | 'chiral_hopfion' | 'meridional';

export interface PolarVortexPreset {
  id: string;
  title: string;
  subtitle: string;
  supportsGapControl: boolean;
  supportsPolarityToggle: boolean;
  defaultPolarityMode?: 'attract' | 'repel';
  magnets: FerroMagnet[];
}

/**
 * Kompletny zestaw fizycznych kształtów i układów wielomagnesowych do badania wirów biegunowych w klatce X, Y, Z.
 */
export const POLAR_VORTEX_PRESETS: PolarVortexPreset[] = [
  {
    id: 'cube_single',
    title: 'Kostka pojedyncza (pionowo N / S)',
    subtitle: 'Stojący sześcian z osią biegunową wzdłuż +Z i płaszczyzną równowagi na Z = 0',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    magnets: TOROIDAL_3D_PRESETS.find((p) => p.id === 'cube_single')!.magnets,
  },
  {
    id: 'cube_edge_45',
    title: 'Kostka na krawędzi 45° (układ skośny)',
    subtitle: 'Sześcian pochylony o 45° — pochylone leje biegunowe i ukośna płaszczyzna równowagi',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    magnets: [
      {
        ...TOROIDAL_3D_PRESETS.find((p) => p.id === 'cube_single')!.magnets[0],
        id: 'vort-cube-45',
        edgeOn: true,
      },
    ],
  },
  {
    id: 'cylinder_single',
    title: 'Walec osiowy (pionowo N / S)',
    subtitle: 'Czysta symetria obrotowa wokół pionowej osi Z i gładka klepsydra biegunowa',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    magnets: TOROIDAL_3D_PRESETS.find((p) => p.id === 'cylinder_single')!.magnets,
  },
  {
    id: 'cylinder_diametric',
    title: 'Walec poprzeczny (bieguny na bokach)',
    subtitle: 'Walec stojący w osi Z, ale namagnesowany poprzecznie przez średnicę wzdłuż osi Y',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    magnets: [
      {
        ...TOROIDAL_3D_PRESETS.find((p) => p.id === 'cylinder_single')!.magnets[0],
        id: 'vort-cyl-dia',
        orientation: 'diametric',
      },
    ],
  },
  {
    id: 'ring_hollow',
    title: 'Pierścień z otworem (przeciwskrętny rdzeń)',
    subtitle: 'Otwór centralny odwraca znak potencjału wektorowego i tworzy wewnętrzny wir przeciwbieżny',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    magnets: TOROIDAL_3D_PRESETS.find((p) => p.id === 'ring_hollow')!.magnets,
  },
  {
    id: 'ring_diametric',
    title: 'Pierścień poprzeczny (dwuosiowy)',
    subtitle: 'Pierścień namagnesowany przez średnicę z poprzecznym kanałem strumienia w otworze',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    magnets: [
      {
        ...TOROIDAL_3D_PRESETS.find((p) => p.id === 'ring_hollow')!.magnets[0],
        id: 'vort-ring-dia',
        orientation: 'diametric',
      },
    ],
  },
  {
    id: 'sphere_single',
    title: 'Kula magnetyczna (dipol kulisty)',
    subtitle: 'Jednorodnie namagnesowana kula z wzorcowym stożkiem biegunowym 54,7°',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    magnets: [
      {
        ...createStandardFerroMagnet('sphere', 0, 0, 0, 'vort-sphere-1'),
        orientation: 'polar',
        sizeMm: 10,
        thicknessMm: 10,
        remanenceGauss: 10200,
      },
    ],
  },
  {
    id: 'bar_long',
    title: 'Sztabka długa (szeroki rękaw równikowy)',
    subtitle: 'Wydłużona kolumna magnetyczna z odsuniętymi lejami N / S i długim płaszczem powrotnym',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    magnets: TOROIDAL_3D_PRESETS.find((p) => p.id === 'bar_long')!.magnets,
  },
  {
    id: 'horseshoe_u',
    title: 'Podkowa klasyczna U (dwa ramiona ze zworą)',
    subtitle: 'Dwa sąsiednie leje N i S spięte mostem strumienia nad szczeliną i powrotem w stalowym łuku',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    magnets: TOROIDAL_3D_PRESETS.find((p) => p.id === 'horseshoe_u')!.magnets,
  },
  {
    id: 'horseshoe_multipolar_u',
    title: 'Podkowa wielobiegunowa U (aktywny łuk)',
    subtitle: 'Dziewięciosegmentowy łuk z wielostrefowym rozkładem strumienia w prześwicie',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    magnets: TOROIDAL_3D_PRESETS.find((p) => p.id === 'horseshoe_multipolar_u')!.magnets,
  },
  {
    id: 'pair_axial_gap',
    title: 'Para osiowa N–S (przyciąganie przez szczelinę)',
    subtitle: 'Dwa współosiowe magnesy spięte wspólnym tunelem wirowym przechodzącym przez Z = 0',
    supportsGapControl: true,
    supportsPolarityToggle: true,
    defaultPolarityMode: 'attract',
    magnets: TOROIDAL_3D_PRESETS.find((p) => p.id === 'pair_axial_gap')!.magnets,
  },
  {
    id: 'repulsion_axial',
    title: 'Odpychanie osiowe S–S (zderzenie dwóch wirów)',
    subtitle: 'Dwa przeciwbieżne wiry zderzają się na płaszczyźnie Z = 0 i rozpryskują promieniowo na zewnątrz',
    supportsGapControl: true,
    supportsPolarityToggle: true,
    defaultPolarityMode: 'repel',
    magnets: TOROIDAL_3D_PRESETS.find((p) => p.id === 'repulsion_axial')!.magnets,
  },
  {
    id: 'pair_side_by_side',
    title: 'Para boczna kostek obok siebie',
    subtitle: 'Dwie równoległe kostki sprzężone bocznymi łukami wirowymi nad i pod płaszczyzną Z = 0',
    supportsGapControl: true,
    supportsPolarityToggle: true,
    defaultPolarityMode: 'attract',
    magnets: TOROIDAL_3D_PRESETS.find((p) => p.id === 'pair_side_by_side')!.magnets,
  },
  {
    id: 'concentric_three',
    title: 'Trzy współśrodkowe magnesy (matrioszka)',
    subtitle: 'Centralny walec i dwa naprzemienne pierścienie z kolejno odwracanymi strefami wirowania',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    magnets: SALCUNI_ORBITAL_PRESETS.find((p) => p.id === 'salcuni_s_concentric')!.magnets,
  },
  {
    id: 'halbach_nine',
    title: 'Szyk liniowy Halbacha (9 segmentów)',
    subtitle: 'Jednostronne wzmocnienie kopuł wirowych po jednej stronie i wygaszenie po przeciwnej',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    magnets: TOROIDAL_3D_PRESETS.find((p) => p.id === 'halbach_nine')!.magnets,
  },
  {
    id: 'skewed_ring_12',
    title: 'Pierścień skośny 12× płytek (kąt 12°)',
    subtitle: 'Układ o rzeczywistym magnetostatycznym skręcie obwodowym widocznym nawet bez skrętu modelowego',
    supportsGapControl: false,
    supportsPolarityToggle: false,
    magnets: TOROIDAL_3D_PRESETS.find((p) => p.id === 'skewed_ring_12')!.magnets,
  },
];

export interface CenteredMagnetPlacementZUp {
  magnet: FerroMagnet;
  /** Środek bryły w układzie klatki Z-up (X, Y, Z) w mm */
  centerZUp: [number, number, number];
  /** Surowe położenie w układzie Ferrocell przed odjęciem środka układu */
  ferroPlacement: Magnet3DPlacement;
  /** Jednostkowy kierunek osi dipolowej (od S do N) w układzie Z-up (X, Y, Z) */
  dipoleAxisZUp: [number, number, number];
  /** Kąt obrotu wokół pionowej osi +Z w radianach */
  yawRadZUp: number;
  bounds: Magnet3DBounds;
}

export interface PolarVortexVolumeZUp {
  dim: number;
  halfExtentMm: number;
  stepMm: number;
  /** Przesunięcie środka surowego układu Ferrocell do środka (0, 0, 0) klatki Z-up */
  rawCenterOffset: [number, number, number];
  bx: Float32Array;
  by: Float32Array;
  bz: Float32Array;
  bMag: Float32Array;
  phiM: Float32Array;
  polarityChi: Float32Array;
  ax: Float32Array;
  ay: Float32Array;
  az: Float32Array;
  solidSdfMm: Float32Array;
  polarZoneInvariant: Float32Array;
  placements: CenteredMagnetPlacementZUp[];
  maxAirFieldGauss: number;
  phiRefGaussMm: number;
}

export interface SampledVortexRibbonCurveZUp {
  points: Float32Array;
  tangents: Float32Array;
  polarityChi: Float32Array;
  solidSdf: Float32Array;
  cumLengths: Float32Array;
  pointCount: number;
  closed: boolean;
  totalLengthMm: number;
  phaseOffset: number;
  nextCurveIndex: number;
  prevCurveIndex: number;
}

export interface AnimatedRibbonMeshDataZUp {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  arcU: Float32Array;
  phaseOffsets: Float32Array;
  indices: Uint32Array;
  vertexCount: number;
  triangleCount: number;
}

export interface PoleSpinIndicatorZUp {
  id: string;
  centerZUp: [number, number, number];
  normalZUp: [number, number, number];
  radiusMm: number;
  /** +1 = obrót przeciwnie do ruchu wskazówek zegara patrząc wzdłuż normalZUp, -1 = zgodnie, 0 = brak skrętu */
  spinSign: 1 | -1 | 0;
  poleKind: 'north' | 'south' | 'bore';
}

export interface PolarVortexSystemZUp {
  curves: SampledVortexRibbonCurveZUp[];
  ribbonMesh: AnimatedRibbonMeshDataZUp;
  spinIndicators: PoleSpinIndicatorZUp[];
  closedLoopCount: number;
}

export interface VortexVectorLattice3DZUp {
  positionsZUp: Float32Array;
  directionsZUp: Float32Array;
  polarityChi: Float32Array;
  fieldStrengthNorm: Float32Array;
  swirlRatio: Float32Array;
  count: number;
}

export type ConjugateLoopFamilyId = 'polar_funnel' | 'toroidal_waist' | 'coupling_core';
export type ConjugateHemisphereId = 'north' | 'south' | 'shared';

export interface ConjugateDirectedCurveZUp {
  family: ConjugateLoopFamilyId;
  hemisphere: ConjugateHemisphereId;
  /** Kolejne węzły (X, Y, Z) zamkniętego włókna 3D ułożone zgodnie z fizycznym zwrotem obiegu */
  points: Float32Array;
  tangents: Float32Array;
  /** Płynne barwy fizycznych faz obiegu wzdłuż włókna (złoty wyrzut -> turkusowy nawrót -> rubinowy lej) */
  colorsRgb: Float32Array;
  /** Skumulowana długość łuku [0 .. totalLengthMm] dla ciągłego obiegu impulsów bez urywania w przestrzeni */
  cumLengths: Float32Array;
  pointCount: number;
  totalLengthMm: number;
  phaseOffset: number;
  closed: true;
  /** Indeks następnego i poprzedniego zwoju w zamkniętym obwodzie hipotrochoidalnym (ciągłość C^2 przez u = 1 -> 0) */
  nextCurveIndex: number;
  prevCurveIndex: number;
  /** Środek bezwładności (punkt zerowy) macierzystego portalu magnesu do płynnego rozwarstwiania powłok objętościowych */
  anchorCenter: [number, number, number];
}

export interface ConjugateDoubleVortexSystemZUp {
  curves: ConjugateDirectedCurveZUp[];
  northFunnelMesh: AnimatedRibbonMeshDataZUp;
  southFunnelMesh: AnimatedRibbonMeshDataZUp;
  northWaistMesh: AnimatedRibbonMeshDataZUp;
  southWaistMesh: AnimatedRibbonMeshDataZUp;
  couplingCoreMesh: AnimatedRibbonMeshDataZUp;
  fulcrumPointsZUp: Array<[number, number, number]>;
  closedLoopCount: number;
}

/** Dokładny poziom niezmiennika I_pol = 49/57 na magicznym stożku dipolowym cos^2(theta) = 1/3 (~54.74°) */
export const POLAR_CONE_INVARIANT_LEVEL = 49 / 57;

const HORSESHOE_ARCH_BRICKS = 12;
const HORSESHOE_YOKE_COUPLING_ETA = 0.88;

function safeLogSumLocal(u: number, perp2: number, r: number): number {
  const eps = 1e-9;
  if (u >= 0) {
    return Math.log(Math.max(eps, u + r));
  }
  const denom = r - u;
  if (denom < eps || perp2 < eps * eps) {
    return Math.log(eps);
  }
  return Math.log(Math.max(eps, perp2 / denom));
}

function rotXYPair(x: number, y: number, cosA: number, sinA: number): [number, number] {
  return [x * cosA - y * sinA, x * sinA + y * cosA];
}

/**
 * Potencjał skalarny jednostkowego prostokątnego arkusza ładunku (sigma = +1)
 * rozpiętego na [-h1, +h1] x [-h2, +h2] w odległości prostopadłej w od arkusza.
 */
function evalRectSheetUnitPotential(
  u: number,
  v: number,
  w: number,
  h1: number,
  h2: number
): number {
  const w2 = w * w;
  const wSafe = w > -1e-9 && w < 1e-9 ? (w >= 0 ? 1e-9 : -1e-9) : w;
  let sum = 0;

  for (let iu = 0; iu < 2; iu++) {
    const su = iu === 0 ? -1 : 1;
    const du = u - su * h1;
    const du2 = du * du;
    const du2w2 = du2 + w2;
    for (let iv = 0; iv < 2; iv++) {
      const sv = iv === 0 ? -1 : 1;
      const dv = v - sv * h2;
      const dv2 = dv * dv;
      const sgn = su * sv;
      const r2 = du2w2 + dv2;
      const r = r2 > 1e-24 ? Math.sqrt(r2) : 1e-12;

      const term1 = du * safeLogSumLocal(dv, du2w2, r);
      const term2 = dv * safeLogSumLocal(du, dv2 + w2, r);
      const term3 = -w * Math.atan((du * dv) / (wSafe * r));
      sum += sgn * (term1 + term2 + term3);
    }
  }

  return sum / (4.0 * Math.PI);
}

/**
 * Wektor pola newtonowskiego G_box(x, y, z) = -grad(U_box) jednorodnego prostopadłościanu [-a, a] x [-b, b] x [-c, c].
 * Z jednego wektora G otrzymujemy jednocześnie:
 *   Phi_m = M · G_box   oraz   A = M x G_box  (div A = 0, rot A = B = H + M).
 */
function evalBoxNewtonGInto(
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
  outG: Float64Array
): void {
  outG[0] =
    evalRectSheetUnitPotential(y, z, x - a, b, c) -
    evalRectSheetUnitPotential(y, z, x + a, b, c);
  outG[1] =
    evalRectSheetUnitPotential(z, x, y - b, c, a) -
    evalRectSheetUnitPotential(z, x, y + b, c, a);
  outG[2] =
    evalRectSheetUnitPotential(x, y, z - c, a, b) -
    evalRectSheetUnitPotential(x, y, z + c, a, b);
}

/**
 * Potencjał skalarny jednostkowo naładowanego krążka kołowego (sigma = +1) o promieniu R
 * w odległości osiowej w i promieniowej rho, wyprowadzony z twierdzenia Eulera o funkcjach jednorodnych
 * i całek eliptycznych Bulirscha cel.
 */
function evalDiskUnitPotentialCel(rho: number, w: number, R: number): number {
  const R2 = R * R;
  const absW = Math.abs(w);
  if (rho < 1e-7) {
    return 0.5 * (Math.sqrt(R2 + w * w) - absW);
  }

  const sumR = rho + R;
  const diffR = R - rho;
  const sumR2 = sumR * sumR;
  const diffR2 = diffR * diffR;
  const A = Math.sqrt(w * w + sumR2);
  const kc = Math.max(1e-8, Math.sqrt((w * w + diffR2) / (w * w + sumR2)));

  const hRhoDisk = -(R / (Math.PI * A)) * bulirschCel(kc, 1.0, 1.0, -1.0);
  const gamma = diffR / sumR;
  const gamma2 = gamma * gamma;

  let termW = 0;
  if (absW > 1e-12) {
    const celBz =
      gamma2 > 1e-22
        ? bulirschCel(kc, gamma2, 1.0, gamma)
        : bulirschCel(kc, 1.0, 1.0, 1.0);
    const slabHalf = gamma2 <= 1e-22 ? 0.25 : rho < R ? 0.5 : 0.0;
    const hZDisk = Math.sign(w) * slabHalf - ((R * w) / (Math.PI * sumR * A)) * celBz;
    termW = -w * hZDisk;
  }

  const termR = (R2 / (Math.PI * A)) * bulirschCel(kc, 1.0, 1.0, 1.0);
  return -rho * hRhoDisk + termW + termR;
}

/**
 * Wektor pola newtonowskiego G_cyl(x, y, z) = -grad(U_cyl) jednorodnego walca o promieniu R i półdługości L wzdłuż osi z.
 * G_rho odpowiada jednocześnie potencjałowi wektorowemu A_phi cewki walcowej, a G_z różnicy potencjałów dwóch krążków.
 */
function evalCylinderNewtonGInto(
  x: number,
  y: number,
  z: number,
  R: number,
  L: number,
  outG: Float64Array
): void {
  const rho2 = x * x + y * y;
  const rho = Math.sqrt(rho2);
  const zp = z + L;
  const zm = z - L;
  const R2 = R * R;

  let gRho = 0;
  if (rho >= 1e-7) {
    const sumR = rho + R;
    const diffR = rho - R;
    const sumR2 = sumR * sumR;
    const diffR2 = diffR * diffR;
    const gamma2 = diffR2 / sumR2;

    const evalCapHp = (zv: number): number => {
      if (Math.abs(zv) < 1e-12) return 0;
      const z2 = zv * zv;
      const A = Math.sqrt(z2 + sumR2);
      const kc = Math.max(1e-8, Math.sqrt((z2 + diffR2) / (z2 + sumR2)));
      const cel1 = bulirschCel(kc, 1.0, 1.0, 1.0);
      const celPerp2 = bulirschCel(kc, 1.0, sumR2, diffR2);
      const termPoleHp =
        gamma2 > 1e-22 ? -diffR2 * bulirschCel(kc, gamma2, 1.0, 1.0) : 0.0;
      return -(zv / (4.0 * Math.PI * A * rho2)) * (termPoleHp + 2.0 * (rho2 + R2) * cel1 - celPerp2);
    };

    const hp1 = evalCapHp(zp) - evalCapHp(zm);
    gRho = -rho * hp1;
  }

  if (rho >= 1e-7) {
    const invRho = 1.0 / rho;
    outG[0] = gRho * x * invRho;
    outG[1] = gRho * y * invRho;
  } else {
    outG[0] = 0;
    outG[1] = 0;
  }
  outG[2] = evalDiskUnitPotentialCel(rho, zm, R) - evalDiskUnitPotentialCel(rho, zp, R);
}

/**
 * Wektor pola newtonowskiego G_sphere(x, y, z) jednorodnej kuli o promieniu R.
 */
function evalSphereNewtonGInto(
  x: number,
  y: number,
  z: number,
  R: number,
  outG: Float64Array
): void {
  const r2 = x * x + y * y + z * z;
  const R2 = R * R;
  const scale = r2 <= R2 ? 1.0 / 3.0 : (R2 * R) / (3.0 * r2 * Math.sqrt(r2));
  outG[0] = x * scale;
  outG[1] = y * scale;
  outG[2] = z * scale;
}

const _gTmpA = new Float64Array(3);
const _gTmpB = new Float64Array(3);

/**
 * Oblicza w jednym przebiegu dokładne pole B = (Bx, By, Bz), potencjał skalarny Phi_m
 * oraz bezźródłowy potencjał wektorowy A = (Ax, Ay, Az) pojedynczego magnesu o środku (cx, cy, cz)
 * w prawoskrętnym układzie Z-up (X, Y, Z).
 *
 * out7: [Bx, By, Bz, Phi_m, Ax, Ay, Az]
 */
export function evalSingleMagnetFullZUpInto(
  X: number,
  Y: number,
  Z: number,
  cx: number,
  cy: number,
  cz: number,
  m: FerroMagnet,
  out7: Float64Array
): void {
  const bExact = evalMagnetAt3DCenter(X, Y, Z, cx, cy, cz, m);
  out7[0] = bExact.bx;
  out7[1] = bExact.by;
  out7[2] = bExact.bz;

  const physYawRad = (-m.angleDeg * Math.PI) / 180.0;
  const cosYaw = Math.cos(physYawRad);
  const sinYaw = Math.sin(physYawRad);

  const dx = X - cx;
  const dy = Y - cy;
  const zLoc = Z - cz;
  const xLoc = dx * cosYaw + dy * sinYaw;
  const yLoc = -dx * sinYaw + dy * cosYaw;
  const M0 = m.remanenceGauss * m.polaritySign;

  if (m.shape === 'cylinder') {
    const R = Math.max(2, m.sizeMm);
    const L = Math.max(2, m.thicknessMm);
    let phi = 0;
    let axLoc = 0;
    let ayLoc = 0;
    let azLoc = 0;

    if (m.orientation === 'polar') {
      evalCylinderNewtonGInto(xLoc, yLoc, zLoc, R, L, _gTmpA);
      // M_loc = (0, 0, M0)
      phi = M0 * _gTmpA[2];
      axLoc = -M0 * _gTmpA[1];
      ayLoc = M0 * _gTmpA[0];
      azLoc = 0;
    } else if (m.orientation === 'diametric') {
      evalCylinderNewtonGInto(xLoc, yLoc, zLoc, R, L, _gTmpA);
      // M_loc = (0, M0, 0)
      phi = M0 * _gTmpA[1];
      axLoc = M0 * _gTmpA[2];
      ayLoc = 0;
      azLoc = -M0 * _gTmpA[0];
    } else {
      // sideways: (x', y', z') = (-zLoc, yLoc, xLoc), G_loc = (G'_z, G'_y, -G'_x), M_loc = (M0, 0, 0)
      evalCylinderNewtonGInto(-zLoc, yLoc, xLoc, R, L, _gTmpA);
      const gxLoc = _gTmpA[2];
      const gyLoc = _gTmpA[1];
      const gzLoc = -_gTmpA[0];
      phi = M0 * gxLoc;
      axLoc = 0;
      ayLoc = -M0 * gzLoc;
      azLoc = M0 * gyLoc;
    }

    const [axW, ayW] = rotXYPair(axLoc, ayLoc, cosYaw, sinYaw);
    out7[3] = phi;
    out7[4] = axW;
    out7[5] = ayW;
    out7[6] = azLoc;
    return;
  }

  if (m.shape === 'ring') {
    const rOut = Math.max(4, m.sizeMm);
    const ratio = Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
    const rIn = rOut * ratio;
    const L = Math.max(2, m.thicknessMm);
    let phi = 0;
    let axLoc = 0;
    let ayLoc = 0;
    let azLoc = 0;

    if (m.orientation === 'polar') {
      evalCylinderNewtonGInto(xLoc, yLoc, zLoc, rOut, L, _gTmpA);
      evalCylinderNewtonGInto(xLoc, yLoc, zLoc, rIn, L, _gTmpB);
      const gx = _gTmpA[0] - _gTmpB[0];
      const gy = _gTmpA[1] - _gTmpB[1];
      const gz = _gTmpA[2] - _gTmpB[2];
      phi = M0 * gz;
      axLoc = -M0 * gy;
      ayLoc = M0 * gx;
    } else if (m.orientation === 'diametric') {
      evalCylinderNewtonGInto(xLoc, yLoc, zLoc, rOut, L, _gTmpA);
      evalCylinderNewtonGInto(xLoc, yLoc, zLoc, rIn, L, _gTmpB);
      const gx = _gTmpA[0] - _gTmpB[0];
      const gy = _gTmpA[1] - _gTmpB[1];
      const gz = _gTmpA[2] - _gTmpB[2];
      phi = M0 * gy;
      axLoc = M0 * gz;
      azLoc = -M0 * gx;
    } else {
      evalCylinderNewtonGInto(-zLoc, yLoc, xLoc, rOut, L, _gTmpA);
      evalCylinderNewtonGInto(-zLoc, yLoc, xLoc, rIn, L, _gTmpB);
      const gxLoc = _gTmpA[2] - _gTmpB[2];
      const gyLoc = _gTmpA[1] - _gTmpB[1];
      const gzLoc = -(_gTmpA[0] - _gTmpB[0]);
      phi = M0 * gxLoc;
      ayLoc = -M0 * gzLoc;
      azLoc = M0 * gyLoc;
    }

    const [axW, ayW] = rotXYPair(axLoc, ayLoc, cosYaw, sinYaw);
    out7[3] = phi;
    out7[4] = axW;
    out7[5] = ayW;
    out7[6] = azLoc;
    return;
  }

  if (m.shape === 'cuboid' || m.shape === 'cube') {
    const a = Math.max(0.5, m.sizeMm);
    const b = m.shape === 'cube' ? a : Math.max(0.4, m.thicknessMm);
    const c =
      m.shape === 'cube'
        ? a
        : m.heightMm !== undefined
          ? Math.max(0.4, m.heightMm)
          : Math.max(2.5, m.thicknessMm * 0.9);

    const mx = m.orientation === 'sideways' ? M0 : 0;
    const my = m.orientation === 'diametric' ? M0 : 0;
    const mz = m.orientation === 'polar' ? M0 : 0;

    let phi = 0;
    let axLoc = 0;
    let ayLoc = 0;
    let azLoc = 0;

    if (!m.edgeOn) {
      evalBoxNewtonGInto(xLoc, yLoc, zLoc, a, b, c, _gTmpA);
      phi = mx * _gTmpA[0] + my * _gTmpA[1] + mz * _gTmpA[2];
      axLoc = my * _gTmpA[2] - mz * _gTmpA[1];
      ayLoc = mz * _gTmpA[0] - mx * _gTmpA[2];
      azLoc = mx * _gTmpA[1] - my * _gTmpA[0];
    } else if (m.orientation === 'diametric') {
      const xB = (xLoc + zLoc) * Math.SQRT1_2;
      const zB = (-xLoc + zLoc) * Math.SQRT1_2;
      evalBoxNewtonGInto(xB, yLoc, zB, a, b, c, _gTmpA);
      // M_B = (0, M0, 0)
      phi = M0 * _gTmpA[1];
      const axB = M0 * _gTmpA[2];
      const azB = -M0 * _gTmpA[0];
      axLoc = (axB - azB) * Math.SQRT1_2;
      ayLoc = 0;
      azLoc = (axB + azB) * Math.SQRT1_2;
    } else {
      const yB = (yLoc + zLoc) * Math.SQRT1_2;
      const zB = (-yLoc + zLoc) * Math.SQRT1_2;
      evalBoxNewtonGInto(xLoc, yB, zB, a, b, c, _gTmpA);
      // M_B = (mx, 0, mz)
      phi = mx * _gTmpA[0] + mz * _gTmpA[2];
      const axB = -mz * _gTmpA[1];
      const ayB = mz * _gTmpA[0] - mx * _gTmpA[2];
      const azB = mx * _gTmpA[1];
      axLoc = axB;
      ayLoc = (ayB - azB) * Math.SQRT1_2;
      azLoc = (ayB + azB) * Math.SQRT1_2;
    }

    const [axW, ayW] = rotXYPair(axLoc, ayLoc, cosYaw, sinYaw);
    out7[3] = phi;
    out7[4] = axW;
    out7[5] = ayW;
    out7[6] = azLoc;
    return;
  }

  if (m.shape === 'sphere') {
    const R = Math.max(2, m.sizeMm);
    const mx = m.orientation === 'sideways' ? M0 : 0;
    const my = m.orientation === 'diametric' ? M0 : 0;
    const mz = m.orientation === 'polar' ? M0 : 0;
    evalSphereNewtonGInto(xLoc, yLoc, zLoc, R, _gTmpA);
    const phi = mx * _gTmpA[0] + my * _gTmpA[1] + mz * _gTmpA[2];
    const axLoc = my * _gTmpA[2] - mz * _gTmpA[1];
    const ayLoc = mz * _gTmpA[0] - mx * _gTmpA[2];
    const azLoc = mx * _gTmpA[1] - my * _gTmpA[0];
    const [axW, ayW] = rotXYPair(axLoc, ayLoc, cosYaw, sinYaw);
    out7[3] = phi;
    out7[4] = axW;
    out7[5] = ayW;
    out7[6] = azLoc;
    return;
  }

  // shape === 'horseshoe'
  const dHalfSep = Math.max(6, m.sizeMm);
  const wHalf = Math.max(2, m.thicknessMm * 0.55);
  const legHalf = Math.max(12, dHalfSep * 1.15) * 0.5;
  const includeArch = m.hasArchYoke !== false;
  const effEta = includeArch ? HORSESHOE_YOKE_COUPLING_ETA : 0.0;

  let p: number;
  let q: number;
  let r: number;
  if (m.orientation === 'sideways') {
    p = yLoc;
    q = xLoc;
    r = zLoc;
  } else if (m.orientation === 'diametric') {
    p = xLoc;
    q = yLoc;
    r = zLoc;
  } else {
    p = xLoc;
    q = zLoc;
    r = yLoc;
  }

  // 1. Dokładny potencjał skalarny Phi_m z 4 płaskich arkuszy biegunowych (-grad Phi_m === H === B - M)
  let phi =
    M0 * evalRectSheetUnitPotential(r, p - dHalfSep, q - legHalf, wHalf, wHalf) -
    M0 * evalRectSheetUnitPotential(r, p + dHalfSep, q - legHalf, wHalf, wHalf);
  const backLeakSigma = (1.0 - effEta) * M0;
  if (Math.abs(backLeakSigma) > 1e-9) {
    phi +=
      -backLeakSigma * evalRectSheetUnitPotential(r, p - dHalfSep, q + legHalf, wHalf, wHalf) +
      backLeakSigma * evalRectSheetUnitPotential(r, p + dHalfSep, q + legHalf, wHalf, wHalf);
  }

  // 2. Bezźródłowy potencjał wektorowy A (div A === 0) ze złożenia dwóch prostych ramion i 12 stycznych segmentów jarzma,
  //    obliczany zawsze przez iloczyn wektorowy M_loc x G_loc w prawoskrętnym układzie (xLoc, yLoc, zLoc).
  const mapPqrToXyz = (vp: number, vq: number, vr: number): [number, number, number] => {
    if (m.orientation === 'sideways') return [vq, vp, vr];
    if (m.orientation === 'diametric') return [vp, vq, vr];
    return [vp, vr, vq];
  };

  let axLoc = 0;
  let ayLoc = 0;
  let azLoc = 0;

  const accumulatePqrBlockA = (
    dp: number,
    dq: number,
    dr: number,
    hp: number,
    hq: number,
    hr: number,
    mp: number,
    mq: number,
    cosB = 1,
    sinB = 0
  ) => {
    const uLoc = dp * cosB + dq * sinB;
    const vLoc = -dp * sinB + dq * cosB;
    evalBoxNewtonGInto(uLoc, vLoc, dr, hp, hq, hr, _gTmpA);
    const gp = _gTmpA[0] * cosB - _gTmpA[1] * sinB;
    const gq = _gTmpA[0] * sinB + _gTmpA[1] * cosB;
    const gr = _gTmpA[2];

    const [gxL, gyL, gzL] = mapPqrToXyz(gp, gq, gr);
    const [mxL, myL, mzL] = mapPqrToXyz(mp, mq, 0);
    axLoc += myL * gzL - mzL * gyL;
    ayLoc += mzL * gxL - mxL * gzL;
    azLoc += mxL * gyL - myL * gxL;
  };

  // Prawe ramię (+M0 wzdłuż +q) i lewe ramię (-M0 wzdłuż +q)
  accumulatePqrBlockA(p - dHalfSep, q, r, wHalf, legHalf, wHalf, 0, M0);
  accumulatePqrBlockA(p + dHalfSep, q, r, wHalf, legHalf, wHalf, 0, -M0);

  if (includeArch) {
    const mArch = M0 * effEta;
    const segHalfArc = (dHalfSep * Math.PI) / (2 * HORSESHOE_ARCH_BRICKS);
    for (let j = 0; j < HORSESHOE_ARCH_BRICKS; j++) {
      const beta = ((j + 0.5) * Math.PI) / HORSESHOE_ARCH_BRICKS;
      const cosB = Math.cos(beta);
      const sinB = Math.sin(beta);
      const pj = -dHalfSep * cosB;
      const qj = -legHalf - dHalfSep * sinB;
      // Kierunek promieniowy segmentu: (-cosB, -sinB), styczny kierunek namagnesowania: (+sinB, -cosB)
      // Obrót lokalny klocka tak, aby oś u leżała wzdłuż promienia (cosA = -cosB, sinA = -sinB),
      // a oś v wzdłuż stycznej (+sinB, -cosB):
      accumulatePqrBlockA(
        p - pj,
        q - qj,
        r,
        wHalf,
        segHalfArc,
        wHalf,
        sinB * mArch,
        -cosB * mArch,
        -cosB,
        -sinB
      );
    }
  }

  const [axW, ayW] = rotXYPair(axLoc, ayLoc, cosYaw, sinYaw);
  out7[3] = phi;
  out7[4] = axW;
  out7[5] = ayW;
  out7[6] = azLoc;
}

/**
 * Jednostkowa oś dipolowa magnesu (od S do N) w układzie Z-up (X, Y, Z).
 */
export function getMagnetDipoleAxisZUp(m: FerroMagnet): [number, number, number] {
  const s = m.polaritySign >= 0 ? 1 : -1;
  const yawRad = (-m.angleDeg * Math.PI) / 180.0;
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);

  let lx = 0;
  let ly = 0;
  let lz = 0;
  if (m.shape === 'horseshoe') {
    // Dla podkowy główny kierunek mostu biegunowego wskazuje od S do N między ramionami
    if (m.orientation === 'sideways') {
      ly = s;
    } else {
      lx = s;
    }
  } else if (m.orientation === 'polar') {
    if (m.edgeOn && (m.shape === 'cube' || m.shape === 'cuboid')) {
      ly = -s * Math.SQRT1_2;
      lz = s * Math.SQRT1_2;
    } else {
      lz = s;
    }
  } else if (m.orientation === 'sideways') {
    lx = s;
  } else {
    // diametric
    if (m.edgeOn && (m.shape === 'cube' || m.shape === 'cuboid')) {
      ly = s;
    } else {
      ly = s;
    }
  }

  const wx = lx * cosY - ly * sinY;
  const wy = lx * sinY + ly * cosY;
  const wz = lz;
  const len = Math.hypot(wx, wy, wz) || 1;
  return [wx / len, wy / len, wz / len];
}

/**
 * Wyznacza wyśrodkowane w punkcie (0, 0, 0) położenia wszystkich magnesów w klatce Z-up
 * oraz odpowiedni półwymiar klatki pomiarowej [-H, +H]^3 (zaokrąglony do czytelnego kroku 5 mm).
 */
export function layoutCenteredMagnetsZUp(magnets: FerroMagnet[]): {
  placements: CenteredMagnetPlacementZUp[];
  rawCenterOffset: [number, number, number];
  recommendedHalfExtentMm: number;
} {
  if (magnets.length === 0) {
    return {
      placements: [],
      rawCenterOffset: [0, 0, 0],
      recommendedHalfExtentMm: 40,
    };
  }

  const rawPlacements: Magnet3DPlacement[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let maxBodySpan = 0;

  for (let i = 0; i < magnets.length; i++) {
    const m = magnets[i];
    const b = getMagnet3DBounds(m);
    const cx = m.x;
    const cy = -m.y;
    const cz = m.z ?? 0;

    const xMinW = cx - b.worldHalfX;
    const xMaxW = cx + b.worldHalfX;
    const yMinW = cy - b.worldHalfY;
    const yMaxW = cy + b.worldHalfY;
    const zMinW = cz + b.zMinLoc;
    const zMaxW = cz + b.zMaxLoc;

    if (xMinW < minX) minX = xMinW;
    if (xMaxW > maxX) maxX = xMaxW;
    if (yMinW < minY) minY = yMinW;
    if (yMaxW > maxY) maxY = yMaxW;
    if (zMinW < minZ) minZ = zMinW;
    if (zMaxW > maxZ) maxZ = zMaxW;

    const singleSpan = Math.max(b.worldHalfX, b.worldHalfY, 0.5 * (b.zMaxLoc - b.zMinLoc));
    if (singleSpan > maxBodySpan) maxBodySpan = singleSpan;

    rawPlacements.push({
      cx,
      cy,
      cz,
      xMinW,
      xMaxW,
      yMinW,
      yMaxW,
      zMinW,
      zMaxW,
      bounds: b,
    });
  }

  const offX = 0.5 * (minX + maxX);
  const offY = 0.5 * (minY + maxY);
  const offZ = 0.5 * (minZ + maxZ);
  const rawCenterOffset: [number, number, number] = [offX, offY, offZ];

  const assemblyHalfSpan = 0.5 * Math.max(maxX - minX, maxY - minY, maxZ - minZ);
  const rawTargetHalf = Math.max(
    45,
    assemblyHalfSpan * 2.25 + Math.max(18, maxBodySpan * 1.15)
  );
  const recommendedHalfExtentMm = Math.min(130, Math.ceil(rawTargetHalf / 5) * 5);

  const placements: CenteredMagnetPlacementZUp[] = magnets.map((m, idx) => {
    const raw = rawPlacements[idx];
    const cx = raw.cx - offX;
    const cy = raw.cy - offY;
    const cz = raw.cz - offZ;
    const shiftedFerro: Magnet3DPlacement = {
      ...raw,
      cx,
      cy,
      cz,
      xMinW: raw.xMinW - offX,
      xMaxW: raw.xMaxW - offX,
      yMinW: raw.yMinW - offY,
      yMaxW: raw.yMaxW + 0 - offY,
      zMinW: raw.zMinW - offZ,
      zMaxW: raw.zMaxW - offZ,
    };
    return {
      magnet: m,
      centerZUp: [cx, cy, cz],
      ferroPlacement: shiftedFerro,
      dipoleAxisZUp: getMagnetDipoleAxisZUp(m),
      yawRadZUp: (-m.angleDeg * Math.PI) / 180.0,
      bounds: raw.bounds,
    };
  });

  return {
    placements,
    rawCenterOffset,
    recommendedHalfExtentMm,
  };
}

/**
 * Odległość ze znakiem d_Omega(X, Y, Z) w klatce Z-up od powierzchni litego metalu całego układu (< 0 w metalu, > 0 w powietrzu).
 */
export function evalAssemblySolidSdfZUpMm(
  X: number,
  Y: number,
  Z: number,
  placements: CenteredMagnetPlacementZUp[]
): number {
  let dMin = 9999;
  for (let i = 0; i < placements.length; i++) {
    const d = singleMagnetSolidSdfFerroMm(
      X,
      Y,
      Z,
      placements[i].ferroPlacement,
      placements[i].magnet
    );
    if (d < dMin) dMin = d;
  }
  return dMin;
}

const _evalVoxelTmp = new Float64Array(7);

/**
 * Oblicza pełną siatkę 3D (B, Phi_m, chi_Phi, A, d_Omega, I_pol) w klatce Z-up [-H, +H]^3.
 */
export function computePolarVortexVolumeZUp(
  magnets: FerroMagnet[],
  options?: {
    dim?: number;
    halfExtentMm?: number;
  }
): PolarVortexVolumeZUp {
  const dim = Math.max(22, Math.min(64, Math.round(options?.dim ?? 44)));
  const { placements, rawCenterOffset, recommendedHalfExtentMm } = layoutCenteredMagnetsZUp(magnets);
  const halfExtentMm = options?.halfExtentMm ?? recommendedHalfExtentMm;
  const stepMm = (2 * halfExtentMm) / (dim - 1);
  const totalVoxels = dim * dim * dim;

  const bx = new Float32Array(totalVoxels);
  const by = new Float32Array(totalVoxels);
  const bz = new Float32Array(totalVoxels);
  const bMag = new Float32Array(totalVoxels);
  const phiM = new Float32Array(totalVoxels);
  const polarityChi = new Float32Array(totalVoxels);
  const ax = new Float32Array(totalVoxels);
  const ay = new Float32Array(totalVoxels);
  const az = new Float32Array(totalVoxels);
  const solidSdfMm = new Float32Array(totalVoxels);
  const polarZoneInvariant = new Float32Array(totalVoxels);

  if (placements.length === 0) {
    solidSdfMm.fill(999);
    return {
      dim,
      halfExtentMm,
      stepMm,
      rawCenterOffset,
      bx,
      by,
      bz,
      bMag,
      phiM,
      polarityChi,
      ax,
      ay,
      az,
      solidSdfMm,
      polarZoneInvariant,
      placements,
      maxAirFieldGauss: 1,
      phiRefGaussMm: 100,
    };
  }

  let maxAirB = 1.0;
  let nearAirPhiSqSum = 0;
  let nearAirPhiCount = 0;
  let maxAbsAirPhi = 1.0;

  let idx = 0;
  for (let iz = 0; iz < dim; iz++) {
    const Z = -halfExtentMm + iz * stepMm;
    for (let iy = 0; iy < dim; iy++) {
      const Y = -halfExtentMm + iy * stepMm;
      for (let ix = 0; ix < dim; ix++) {
        const X = -halfExtentMm + ix * stepMm;

        let sumBx = 0;
        let sumBy = 0;
        let sumBz = 0;
        let sumPhi = 0;
        let sumAx = 0;
        let sumAy = 0;
        let sumAz = 0;
        let dMin = 9999;

        for (let mIdx = 0; mIdx < placements.length; mIdx++) {
          const pl = placements[mIdx];
          evalSingleMagnetFullZUpInto(
            X,
            Y,
            Z,
            pl.centerZUp[0],
            pl.centerZUp[1],
            pl.centerZUp[2],
            pl.magnet,
            _evalVoxelTmp
          );
          sumBx += _evalVoxelTmp[0];
          sumBy += _evalVoxelTmp[1];
          sumBz += _evalVoxelTmp[2];
          sumPhi += _evalVoxelTmp[3];
          sumAx += _evalVoxelTmp[4];
          sumAy += _evalVoxelTmp[5];
          sumAz += _evalVoxelTmp[6];

          const d = singleMagnetSolidSdfFerroMm(X, Y, Z, pl.ferroPlacement, pl.magnet);
          if (d < dMin) dMin = d;
        }

        const mag = Math.hypot(sumBx, sumBy, sumBz);
        bx[idx] = sumBx;
        by[idx] = sumBy;
        bz[idx] = sumBz;
        bMag[idx] = mag;
        phiM[idx] = sumPhi;
        ax[idx] = sumAx;
        ay[idx] = sumAy;
        az[idx] = sumAz;
        solidSdfMm[idx] = dMin;

        if (dMin > 0.35) {
          if (mag > maxAirB) maxAirB = mag;
          const absPhi = Math.abs(sumPhi);
          if (absPhi > maxAbsAirPhi) maxAbsAirPhi = absPhi;
          if (dMin < halfExtentMm * 0.45) {
            nearAirPhiSqSum += sumPhi * sumPhi;
            nearAirPhiCount++;
          }
        }
        idx++;
      }
    }
  }

  const rmsPhi =
    nearAirPhiCount > 0 ? Math.sqrt(nearAirPhiSqSum / nearAirPhiCount) : maxAbsAirPhi * 0.35;
  const phiRefGaussMm = Math.max(12.0, rmsPhi * 0.85, maxAbsAirPhi * 0.14);
  const invPhiRef = 1.0 / phiRefGaussMm;

  for (let i = 0; i < totalVoxels; i++) {
    polarityChi[i] = Math.tanh(phiM[i] * invPhiRef);
  }

  // Wyznaczenie niezmiennika stożka biegunowego I_pol = (B · grad|B|)^2 / (|B|^2 |grad|B||^2)
  const dim2 = dim * dim;
  for (let iz = 0; iz < dim; iz++) {
    const zm = iz > 0 ? iz - 1 : 0;
    const zp = iz < dim - 1 ? iz + 1 : dim - 1;
    const invDz = 1.0 / ((zp - zm) * stepMm);

    for (let iy = 0; iy < dim; iy++) {
      const ym = iy > 0 ? iy - 1 : 0;
      const yp = iy < dim - 1 ? iy + 1 : dim - 1;
      const invDy = 1.0 / ((yp - ym) * stepMm);

      for (let ix = 0; ix < dim; ix++) {
        const vIdx = iz * dim2 + iy * dim + ix;
        if (solidSdfMm[vIdx] < -stepMm * 0.6) {
          polarZoneInvariant[vIdx] = 0;
          continue;
        }
        const xm = ix > 0 ? ix - 1 : 0;
        const xp = ix < dim - 1 ? ix + 1 : dim - 1;
        const invDx = 1.0 / ((xp - xm) * stepMm);

        const gx = (bMag[iz * dim2 + iy * dim + xp] - bMag[iz * dim2 + iy * dim + xm]) * invDx;
        const gy = (bMag[iz * dim2 + yp * dim + ix] - bMag[iz * dim2 + ym * dim + ix]) * invDy;
        const gz = (bMag[zp * dim2 + iy * dim + ix] - bMag[zm * dim2 + iy * dim + ix]) * invDz;

        const gLen2 = gx * gx + gy * gy + gz * gz;
        const bLen = bMag[vIdx];
        if (bLen > 1e-4 && gLen2 > 1e-8) {
          const dot = bx[vIdx] * gx + by[vIdx] * gy + bz[vIdx] * gz;
          polarZoneInvariant[vIdx] = Math.min(1.0, (dot * dot) / (bLen * bLen * gLen2));
        } else {
          polarZoneInvariant[vIdx] = 0;
        }
      }
    }
  }

  return {
    dim,
    halfExtentMm,
    stepMm,
    rawCenterOffset,
    bx,
    by,
    bz,
    bMag,
    phiM,
    polarityChi,
    ax,
    ay,
    az,
    solidSdfMm,
    polarZoneInvariant,
    placements,
    maxAirFieldGauss: maxAirB,
    phiRefGaussMm,
  };
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Trójliniowe próbkowanie siatki Z-up w dowolnym punkcie (X, Y, Z).
 * out8: [Bx, By, Bz, Ax, Ay, Az, polarityChi, solidSdfMm]
 */
function sampleVolumeTrilinearInto(
  vol: PolarVortexVolumeZUp,
  X: number,
  Y: number,
  Z: number,
  out8: Float64Array
): boolean {
  const { dim, halfExtentMm, stepMm } = vol;
  if (
    Math.abs(X) > halfExtentMm ||
    Math.abs(Y) > halfExtentMm ||
    Math.abs(Z) > halfExtentMm
  ) {
    return false;
  }

  const fx = Math.max(0, Math.min(dim - 1.0001, (X + halfExtentMm) / stepMm));
  const fy = Math.max(0, Math.min(dim - 1.0001, (Y + halfExtentMm) / stepMm));
  const fz = Math.max(0, Math.min(dim - 1.0001, (Z + halfExtentMm) / stepMm));

  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const iz = Math.floor(fz);
  const tx = fx - ix;
  const ty = fy - iy;
  const tz = fz - iz;
  const omtX = 1 - tx;
  const omtY = 1 - ty;
  const omtZ = 1 - tz;

  const dim2 = dim * dim;
  const i000 = iz * dim2 + iy * dim + ix;
  const i100 = i000 + 1;
  const i010 = i000 + dim;
  const i110 = i010 + 1;
  const i001 = i000 + dim2;
  const i101 = i001 + 1;
  const i011 = i001 + dim;
  const i111 = i011 + 1;

  const w000 = omtX * omtY * omtZ;
  const w100 = tx * omtY * omtZ;
  const w010 = omtX * ty * omtZ;
  const w110 = tx * ty * omtZ;
  const w001 = omtX * omtY * tz;
  const w101 = tx * omtY * tz;
  const w011 = omtX * ty * tz;
  const w111 = tx * ty * tz;

  const interp = (arr: Float32Array): number =>
    arr[i000] * w000 +
    arr[i100] * w100 +
    arr[i010] * w010 +
    arr[i110] * w110 +
    arr[i001] * w001 +
    arr[i101] * w101 +
    arr[i011] * w011 +
    arr[i111] * w111;

  out8[0] = interp(vol.bx);
  out8[1] = interp(vol.by);
  out8[2] = interp(vol.bz);
  out8[3] = interp(vol.ax);
  out8[4] = interp(vol.ay);
  out8[5] = interp(vol.az);
  out8[6] = interp(vol.polarityChi);
  out8[7] = interp(vol.solidSdfMm);
  return true;
}

/**
 * Wyznacza jednostkowy wektor kierunkowy pola wirowego V(r) / |V(r)| w zadanym reżimie:
 *   - 'meridional': czysty kierunek indukcji B / |B| (Omega_mode = 0),
 *   - 'counter_polar': podwójny hiperboloidalny wir przeciwbieżny N / S (zmiana znaku chi_Phi przez Phi_m = 0),
 *   - 'chiral_hopfion': jednoskrętny wir toroidalno-poloidalny (stała skrętność 3D po obu stronach równika).
 */
export function evalNormalizedVortexTangentAtSampleInto(
  bxVal: number,
  byVal: number,
  bzVal: number,
  axVal: number,
  ayVal: number,
  azVal: number,
  chiVal: number,
  sdfMm: number,
  collarMm: number,
  twistModel: VortexTwistModel,
  swirlKappa: number,
  chiralitySign: 1 | -1,
  out3: Float64Array
): boolean {
  const bLen = Math.hypot(bxVal, byVal, bzVal);
  if (bLen < 1e-4) return false;

  const tBx = bxVal / bLen;
  const tBy = byVal / bLen;
  const tBz = bzVal / bLen;

  if (twistModel === 'meridional' || swirlKappa <= 1e-5 || sdfMm <= 0) {
    out3[0] = tBx;
    out3[1] = tBy;
    out3[2] = tBz;
    return true;
  }

  // Składowa potencjału wektorowego A prostopadła do lokalnego wektora B
  const aDotB = axVal * tBx + ayVal * tBy + azVal * tBz;
  const aPerpX = axVal - aDotB * tBx;
  const aPerpY = ayVal - aDotB * tBy;
  const aPerpZ = azVal - aDotB * tBz;
  const aPerpLen = Math.hypot(aPerpX, aPerpY, aPerpZ);

  if (aPerpLen < 1e-5) {
    out3[0] = tBx;
    out3[1] = tBy;
    out3[2] = tBz;
    return true;
  }

  const tAx = aPerpX / aPerpLen;
  const tAy = aPerpY / aPerpLen;
  const tAz = aPerpZ / aPerpLen;

  const gAir = smoothstep01(0.0, collarMm, sdfMm);
  const omega =
    twistModel === 'counter_polar'
      ? chiralitySign * chiVal
      : chiralitySign;
  const swirlWeight = swirlKappa * gAir * omega;

  const vx = tBx + swirlWeight * tAx;
  const vy = tBy + swirlWeight * tAy;
  const vz = tBz + swirlWeight * tAz;
  const vLen = Math.hypot(vx, vy, vz);
  if (vLen < 1e-6) return false;

  out3[0] = vx / vLen;
  out3[1] = vy / vLen;
  out3[2] = vz / vLen;
  return true;
}

const _velSample8 = new Float64Array(8);
const _velDir3 = new Float64Array(3);

/**
 * Szybki, bezalokacyjny próbnik pola prędkości wirowej V(X, Y, Z) w klatce Z-up do animacji
 * żywego strumienia komet 3D, przekroju poziomego Z oraz sieci kompasów 3D.
 * out6: [Vx, Vy, Vz, polarityChi, solidSdfMm, bMagGauss]
 */
export function samplePolarVortexVelocityZUpInto(
  vol: PolarVortexVolumeZUp,
  X: number,
  Y: number,
  Z: number,
  twistModel: VortexTwistModel,
  swirlKappa: number,
  chiralitySign: 1 | -1,
  out6: Float64Array
): boolean {
  if (!sampleVolumeTrilinearInto(vol, X, Y, Z, _velSample8)) return false;
  const collarMm = Math.max(0.65, vol.stepMm * 0.65);
  const ok = evalNormalizedVortexTangentAtSampleInto(
    _velSample8[0],
    _velSample8[1],
    _velSample8[2],
    _velSample8[3],
    _velSample8[4],
    _velSample8[5],
    _velSample8[6],
    _velSample8[7],
    collarMm,
    twistModel,
    swirlKappa,
    chiralitySign,
    _velDir3
  );
  if (!ok) return false;
  out6[0] = _velDir3[0];
  out6[1] = _velDir3[1];
  out6[2] = _velDir3[2];
  out6[3] = _velSample8[6];
  out6[4] = _velSample8[7];
  out6[5] = Math.hypot(_velSample8[0], _velSample8[1], _velSample8[2]);
  return true;
}

function buildOrthonormalBasisZUp(
  nx: number,
  ny: number,
  nz: number
): { u: [number, number, number]; v: [number, number, number] } {
  const refX = Math.abs(nz) < 0.85 ? 0 : 1;
  const refY = 0;
  const refZ = Math.abs(nz) < 0.85 ? 1 : 0;

  let ux = ny * refZ - nz * refY;
  let uy = nz * refX - nx * refZ;
  let uz = nx * refY - ny * refX;
  const uLen = Math.hypot(ux, uy, uz) || 1;
  ux /= uLen;
  uy /= uLen;
  uz /= uLen;

  const vx = ny * uz - nz * uy;
  const vy = nz * ux - nx * uz;
  const vz = nx * uy - ny * ux;
  return { u: [ux, uy, uz], v: [vx, vy, vz] };
}

/**
 * Generuje deterministyczną pulę stratyfikowanych punktów startowych dla żywego strumienia komet 3D,
 * pokrywającą zarówno zamknięty płaszcz toroidalny, strome leje biegunowe N i S,
 * jak i otwór centralny pierścienia oraz szczeliny międzybiegunowe.
 */
export function buildVortexStreamAnchorPoolZUp(
  vol: PolarVortexVolumeZUp,
  targetCount = 420
): Float32Array {
  const { placements, halfExtentMm } = vol;
  const pts: number[] = [];
  if (placements.length === 0) {
    return new Float32Array(0);
  }

  const limit = halfExtentMm * 0.84;
  const pushIfInside = (x: number, y: number, z: number) => {
    if (Math.abs(x) <= limit && Math.abs(y) <= limit && Math.abs(z) <= limit) {
      pts.push(x, y, z);
    }
  };

  // 1. Punkty na powłokach równikowych oraz w koronach biegunowych każdego magnesu (lub całego stosu)
  const stride = Math.max(1, Math.floor(placements.length / 8));
  for (let mIdx = 0; mIdx < placements.length; mIdx += stride) {
    const pl = placements[mIdx];
    const m = pl.magnet;
    const dAxis = pl.dipoleAxisZUp;
    const { u, v } = buildOrthonormalBasisZUp(dAxis[0], dAxis[1], dAxis[2]);

    const perpRad = Math.max(
      3.5,
      Math.max(pl.bounds.localHalfX, pl.bounds.localHalfY, pl.bounds.localHalfZ) * 0.88
    );
    const poleExtent =
      Math.abs(dAxis[0]) * pl.bounds.localHalfX +
      Math.abs(dAxis[1]) * pl.bounds.localHalfY +
      Math.abs(dAxis[2]) * pl.bounds.localHalfZ;

    // Powłoki równikowe (gwarantujące pełny opływ płaszcza toroidalnego wokół bryły)
    const eqRadii = [perpRad * 1.28, perpRad * 1.72, perpRad * 2.28, perpRad * 2.9];
    for (let rIdx = 0; rIdx < eqRadii.length; rIdx++) {
      const rShell = eqRadii[rIdx];
      if (rShell > halfExtentMm * 0.78) continue;
      const nAz = placements.length === 1 ? 24 : 12;
      for (let k = 0; k < nAz; k++) {
        const phi = (2 * Math.PI * k) / nAz + rIdx * 0.39;
        const c = Math.cos(phi);
        const s = Math.sin(phi);
        const zJitter = ((k % 3) - 1) * Math.min(4.0, poleExtent * 0.35);
        pushIfInside(
          pl.centerZUp[0] + dAxis[0] * zJitter + (u[0] * c + v[0] * s) * rShell,
          pl.centerZUp[1] + dAxis[1] * zJitter + (u[1] * c + v[1] * s) * rShell,
          pl.centerZUp[2] + dAxis[2] * zJitter + (u[2] * c + v[2] * s) * rShell
        );
      }
    }

    // Korony lejów biegunowych N (+dAxis) oraz S (-dAxis)
    for (const poleSign of [1, -1] as const) {
      for (let ring = 0; ring < 3; ring++) {
        const lift = poleExtent + 1.4 + ring * Math.max(2.6, poleExtent * 0.36);
        const rCrown = perpRad * (0.28 + 0.34 * ring);
        const nAz = placements.length === 1 ? 18 : 8;
        for (let k = 0; k < nAz; k++) {
          const phi = (2 * Math.PI * k) / nAz + ring * 0.52 + (poleSign < 0 ? 0.26 : 0);
          const c = Math.cos(phi);
          const s = Math.sin(phi);
          pushIfInside(
            pl.centerZUp[0] + poleSign * dAxis[0] * lift + (u[0] * c + v[0] * s) * rCrown,
            pl.centerZUp[1] + poleSign * dAxis[1] * lift + (u[1] * c + v[1] * s) * rCrown,
            pl.centerZUp[2] + poleSign * dAxis[2] * lift + (u[2] * c + v[2] * s) * rCrown
          );
        }
      }
    }

    // Dodatkowe zagęszczenie w otworze centralnym pierścienia (przeciwskrętny rdzeń!)
    if (m.shape === 'ring') {
      const rOut = Math.max(4, m.sizeMm);
      const rIn = rOut * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
      for (const rFrac of [0.32, 0.65]) {
        const rBore = Math.max(1.2, rIn * rFrac);
        for (let k = 0; k < 14; k++) {
          const phi = (2 * Math.PI * k) / 14 + rFrac;
          const c = Math.cos(phi);
          const s = Math.sin(phi);
          const zOff = ((k % 3) - 1) * (m.thicknessMm * 0.55);
          pushIfInside(
            pl.centerZUp[0] + dAxis[0] * zOff + (u[0] * c + v[0] * s) * rBore,
            pl.centerZUp[1] + dAxis[1] * zOff + (u[1] * c + v[1] * s) * rBore,
            pl.centerZUp[2] + dAxis[2] * zOff + (u[2] * c + v[2] * s) * rBore
          );
        }
      }
    }
  }

  // Uzupełnij równomierną spiralą złotego kąta w klatce, jeśli potrzeba więcej kotwic
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  let extraIdx = 0;
  while (pts.length / 3 < targetCount && extraIdx < targetCount * 2) {
    extraIdx++;
    const t = (extraIdx + 0.5) / (targetCount * 1.2);
    const z = (1 - 2 * ((t * 1.7) % 1)) * halfExtentMm * 0.72;
    const r = (0.18 + 0.62 * Math.sqrt((t * 3.1) % 1)) * halfExtentMm;
    const phi = extraIdx * goldenAngle;
    pushIfInside(r * Math.cos(phi), r * Math.sin(phi), z);
  }

  return new Float32Array(pts);
}

/**
 * Rozmieszcza symetryczne punkty startowe domkniętych włókien szkieletowych na powłokach równikowych
 * (oraz w otworze pierścienia i prześwicie podkowy/pary), tak aby pętle zamykały się w 100% wewnątrz klatki
 * bez wychodzenia poza sufit/podłogę i bez uciętych kolców.
 */
interface GroupedVortexSeedZUp {
  pos: [number, number, number];
  groupId: number;
}

/**
 * Rozmieszcza symetryczne grupy punktów startowych domkniętych włókien szkieletowych na powłokach równikowych
 * (oraz w otworze pierścienia i prześwicie podkowy/pary), tak aby pętle zamykały się czysto po jednym pełnym
 * obiegu poloidalnym wewnątrz rdzenia magnesu bez podwójnego nawijania i bez uciętych końcówek w powietrzu.
 */
function buildVortexRibbonSeedsZUp(vol: PolarVortexVolumeZUp): GroupedVortexSeedZUp[] {
  const { placements, halfExtentMm } = vol;
  const seeds: GroupedVortexSeedZUp[] = [];
  if (placements.length === 0) return seeds;
  let nextGroupId = 0;

  // Wykryj długą kolumnę współliniową (np. sztabka z 6 kostek)
  let isCollinearStack = placements.length >= 4;
  if (isCollinearStack) {
    const d0 = placements[0].dipoleAxisZUp;
    for (let i = 1; i < placements.length; i++) {
      const di = placements[i].dipoleAxisZUp;
      const dot = d0[0] * di[0] + d0[1] * di[1] + d0[2] * di[2];
      const cx = placements[i].centerZUp[0] - placements[0].centerZUp[0];
      const cy = placements[i].centerZUp[1] - placements[0].centerZUp[1];
      const cz = placements[i].centerZUp[2] - placements[0].centerZUp[2];
      const crossLen = Math.hypot(
        cy * d0[2] - cz * d0[1],
        cz * d0[0] - cx * d0[2],
        cx * d0[1] - cy * d0[0]
      );
      if (dot < 0.92 || crossLen > 2.5) {
        isCollinearStack = false;
        break;
      }
    }
  }

  if (isCollinearStack) {
    const dAxis = placements[0].dipoleAxisZUp;
    const { u, v } = buildOrthonormalBasisZUp(dAxis[0], dAxis[1], dAxis[2]);
    const rBase = Math.max(4.0, Math.min(placements[0].bounds.localHalfX, placements[0].bounds.localHalfY));
    const r1 = Math.min(halfExtentMm * 0.42, rBase * 2.0);
    const r2 = Math.min(halfExtentMm * 0.64, rBase * 3.05);

    const g1 = nextGroupId++;
    for (let k = 0; k < 8; k++) {
      const phi = (2 * Math.PI * k) / 8;
      seeds.push({
        pos: [
          (u[0] * Math.cos(phi) + v[0] * Math.sin(phi)) * r1,
          (u[1] * Math.cos(phi) + v[1] * Math.sin(phi)) * r1,
          (u[2] * Math.cos(phi) + v[2] * Math.sin(phi)) * r1,
        ],
        groupId: g1,
      });
    }
    const g2 = nextGroupId++;
    for (let k = 0; k < 8; k++) {
      const phi = (2 * Math.PI * k) / 8 + Math.PI / 8;
      seeds.push({
        pos: [
          (u[0] * Math.cos(phi) + v[0] * Math.sin(phi)) * r2,
          (u[1] * Math.cos(phi) + v[1] * Math.sin(phi)) * r2,
          (u[2] * Math.cos(phi) + v[2] * Math.sin(phi)) * r2,
        ],
        groupId: g2,
      });
    }
    return seeds;
  }

  if (placements.length === 1) {
    const pl = placements[0];
    const m = pl.magnet;

    if (m.shape === 'ring' && m.orientation !== 'diametric') {
      const rOut = Math.max(4, m.sizeMm);
      const ratio = Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
      const rIn = rOut * ratio;
      const dAxis: [number, number, number] =
        m.orientation === 'sideways'
          ? [Math.cos(pl.yawRadZUp), Math.sin(pl.yawRadZUp), 0]
          : [0, 0, 1];
      const { u, v } = buildOrthonormalBasisZUp(dAxis[0], dAxis[1], dAxis[2]);

      const rMantle1 = Math.min(halfExtentMm * 0.58, rOut * 1.32);
      const rMantle2 = Math.min(halfExtentMm * 0.74, rOut * 1.66);
      const gM1 = nextGroupId++;
      for (let k = 0; k < 8; k++) {
        const phi = (2 * Math.PI * k) / 8;
        const c = Math.cos(phi);
        const s = Math.sin(phi);
        seeds.push({
          pos: [
            pl.centerZUp[0] + (u[0] * c + v[0] * s) * rMantle1,
            pl.centerZUp[1] + (u[1] * c + v[1] * s) * rMantle1,
            pl.centerZUp[2] + (u[2] * c + v[2] * s) * rMantle1,
          ],
          groupId: gM1,
        });
      }
      const gM2 = nextGroupId++;
      for (let k = 0; k < 6; k++) {
        const phi = (2 * Math.PI * k) / 6 + Math.PI / 6;
        const c = Math.cos(phi);
        const s = Math.sin(phi);
        seeds.push({
          pos: [
            pl.centerZUp[0] + (u[0] * c + v[0] * s) * rMantle2,
            pl.centerZUp[1] + (u[1] * c + v[1] * s) * rMantle2,
            pl.centerZUp[2] + (u[2] * c + v[2] * s) * rMantle2,
          ],
          groupId: gM2,
        });
      }

      const rBore = Math.max(1.8, rIn * 0.56);
      const gBore = nextGroupId++;
      for (let k = 0; k < 6; k++) {
        const phi = (2 * Math.PI * k) / 6 + Math.PI / 12;
        const c = Math.cos(phi);
        const s = Math.sin(phi);
        seeds.push({
          pos: [
            pl.centerZUp[0] + (u[0] * c + v[0] * s) * rBore,
            pl.centerZUp[1] + (u[1] * c + v[1] * s) * rBore,
            pl.centerZUp[2] + (u[2] * c + v[2] * s) * rBore,
          ],
          groupId: gBore,
        });
      }
      return seeds;
    }

    if (m.shape === 'horseshoe') {
      const dHalfSep = Math.max(6, m.sizeMm);
      const wHalf = Math.max(2, m.thicknessMm * 0.55);
      const legHalf = Math.max(12, dHalfSep * 1.15) * 0.5;
      const cosY = Math.cos(pl.yawRadZUp);
      const sinY = Math.sin(pl.yawRadZUp);

      const localToWorld = (lx: number, ly: number, lz: number): [number, number, number] => [
        pl.centerZUp[0] + lx * cosY - ly * sinY,
        pl.centerZUp[1] + lx * sinY + ly * cosY,
        pl.centerZUp[2] + lz,
      ];

      const gHorse = nextGroupId++;
      for (let k = 0; k < 12; k++) {
        const phi = (2 * Math.PI * k) / 12;
        const rad = Math.max(3.2, dHalfSep * 0.50) * (k % 2 === 0 ? 0.60 : 0.96);
        const yOff = Math.sin(phi) * rad;
        const hLift = legHalf + 3.4 + Math.cos(phi) * Math.max(1.4, wHalf * 0.52);
        const pos =
          m.orientation === 'sideways'
            ? localToWorld(hLift, 0, yOff)
            : m.orientation === 'diametric'
              ? localToWorld(0, hLift, yOff)
              : localToWorld(0, yOff, hLift);
        seeds.push({ pos, groupId: gHorse });
      }
      return seeds;
    }

    const dAxis = pl.dipoleAxisZUp;
    const { u, v } = buildOrthonormalBasisZUp(dAxis[0], dAxis[1], dAxis[2]);
    const rBodyPerp = Math.max(
      4.5,
      Math.max(
        Math.min(pl.bounds.localHalfX, pl.bounds.localHalfY),
        Math.min(pl.bounds.localHalfY, pl.bounds.localHalfZ),
        Math.min(pl.bounds.localHalfX, pl.bounds.localHalfZ)
      )
    );

    const rInnerShell = Math.min(halfExtentMm * 0.46, rBodyPerp * 1.50);
    const rOuterShell = Math.min(halfExtentMm * 0.66, rBodyPerp * 2.18);

    const gIn = nextGroupId++;
    for (let k = 0; k < 8; k++) {
      const phi = (2 * Math.PI * k) / 8;
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      seeds.push({
        pos: [
          pl.centerZUp[0] + (u[0] * c + v[0] * s) * rInnerShell,
          pl.centerZUp[1] + (u[1] * c + v[1] * s) * rInnerShell,
          pl.centerZUp[2] + (u[2] * c + v[2] * s) * rInnerShell,
        ],
        groupId: gIn,
      });
    }
    const gOut = nextGroupId++;
    for (let k = 0; k < 8; k++) {
      const phi = (2 * Math.PI * k) / 8 + Math.PI / 8;
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      seeds.push({
        pos: [
          pl.centerZUp[0] + (u[0] * c + v[0] * s) * rOuterShell,
          pl.centerZUp[1] + (u[1] * c + v[1] * s) * rOuterShell,
          pl.centerZUp[2] + (u[2] * c + v[2] * s) * rOuterShell,
        ],
        groupId: gOut,
      });
    }
    return seeds;
  }

  if (placements.length === 2) {
    const p0 = placements[0];
    const p1 = placements[1];
    const sepX = p1.centerZUp[0] - p0.centerZUp[0];
    const sepY = p1.centerZUp[1] - p0.centerZUp[1];
    const sepZ = p1.centerZUp[2] - p0.centerZUp[2];
    const sepDist = Math.hypot(sepX, sepY, sepZ);

    if (sepDist > 1e-3 && p0.magnet.shape !== 'horseshoe' && p1.magnet.shape !== 'horseshoe') {
      const dirX = sepX / sepDist;
      const dirY = sepY / sepDist;
      const dirZ = sepZ / sepDist;
      const dot0 = p0.dipoleAxisZUp[0] * dirX + p0.dipoleAxisZUp[1] * dirY + p0.dipoleAxisZUp[2] * dirZ;
      const dot1 = p1.dipoleAxisZUp[0] * dirX + p1.dipoleAxisZUp[1] * dirY + p1.dipoleAxisZUp[2] * dirZ;
      const mDot =
        p0.dipoleAxisZUp[0] * p1.dipoleAxisZUp[0] +
        p0.dipoleAxisZUp[1] * p1.dipoleAxisZUp[1] +
        p0.dipoleAxisZUp[2] * p1.dipoleAxisZUp[2];
      const midX = 0.5 * (p0.centerZUp[0] + p1.centerZUp[0]);
      const midY = 0.5 * (p0.centerZUp[1] + p1.centerZUp[1]);
      const midZ = 0.5 * (p0.centerZUp[2] + p1.centerZUp[2]);
      const rBody = Math.max(4.0, Math.max(p0.bounds.localHalfX, p0.bounds.localHalfY));

      // 1. Para współosiowa przyciągająca N–S: wspólne powłoki równikowe wokół środka pary
      if (dot0 * dot1 > 0.55 && Math.abs(dot0) > 0.75) {
        const dAxis = p0.dipoleAxisZUp;
        const { u, v } = buildOrthonormalBasisZUp(dAxis[0], dAxis[1], dAxis[2]);
        const r1 = Math.min(halfExtentMm * 0.44, rBody * 1.52);
        const r2 = Math.min(halfExtentMm * 0.66, rBody * 2.24);
        const gA = nextGroupId++;
        for (let k = 0; k < 8; k++) {
          const phi = (2 * Math.PI * k) / 8;
          const c = Math.cos(phi);
          const s = Math.sin(phi);
          seeds.push({
            pos: [
              midX + (u[0] * c + v[0] * s) * r1,
              midY + (u[1] * c + v[1] * s) * r1,
              midZ + (u[2] * c + v[2] * s) * r1,
            ],
            groupId: gA,
          });
        }
        const gB = nextGroupId++;
        for (let k = 0; k < 8; k++) {
          const phi = (2 * Math.PI * k) / 8 + Math.PI / 8;
          const c = Math.cos(phi);
          const s = Math.sin(phi);
          seeds.push({
            pos: [
              midX + (u[0] * c + v[0] * s) * r2,
              midY + (u[1] * c + v[1] * s) * r2,
              midZ + (u[2] * c + v[2] * s) * r2,
            ],
            groupId: gB,
          });
        }
        return seeds;
      }

      // 2. Para współosiowa odpychająca S–S lub N–N: osobna zamknięta powłoka wokół każdego magnesu
      if (dot0 * dot1 < -0.55 && Math.abs(dot0) > 0.75) {
        for (let mIdx = 0; mIdx < 2; mIdx++) {
          const pl = placements[mIdx];
          const dAxis = pl.dipoleAxisZUp;
          const { u, v } = buildOrthonormalBasisZUp(dAxis[0], dAxis[1], dAxis[2]);
          const rEq = Math.min(halfExtentMm * 0.50, rBody * 1.52);
          const gM = nextGroupId++;
          for (let k = 0; k < 8; k++) {
            const phi = (2 * Math.PI * k) / 8 + mIdx * (Math.PI / 8);
            const c = Math.cos(phi);
            const s = Math.sin(phi);
            seeds.push({
              pos: [
                pl.centerZUp[0] + (u[0] * c + v[0] * s) * rEq,
                pl.centerZUp[1] + (u[1] * c + v[1] * s) * rEq,
                pl.centerZUp[2] + (u[2] * c + v[2] * s) * rEq,
              ],
              groupId: gM,
            });
          }
        }
        return seeds;
      }

      // 3. Para boczna antyrównoległa (np. kostki obok siebie N / S): mosty sprzężenia między biegunami + pętle boczne
      if (Math.abs(dot0) < 0.42 && Math.abs(dot1) < 0.42 && mDot < -0.55) {
        const ax = p0.dipoleAxisZUp;
        let tx = ax[1] * dirZ - ax[2] * dirY;
        let ty = ax[2] * dirX - ax[0] * dirZ;
        let tz = ax[0] * dirY - ax[1] * dirX;
        const tLen = Math.hypot(tx, ty, tz) || 1;
        tx /= tLen;
        ty /= tLen;
        tz /= tLen;
        const poleHalf = Math.max(
          3.5,
          Math.abs(ax[0]) * p0.bounds.localHalfX +
            Math.abs(ax[1]) * p0.bounds.localHalfY +
            Math.abs(ax[2]) * p0.bounds.localHalfZ
        );

        const gBridge = nextGroupId++;
        for (let k = 0; k < 8; k++) {
          const ang = (2 * Math.PI * k) / 8;
          const lat = Math.sin(ang) * rBody * 0.72;
          const lift = poleHalf + Math.max(3.5, rBody * 0.85) + Math.cos(ang) * rBody * 0.34;
          seeds.push({
            pos: [
              midX + ax[0] * lift + tx * lat,
              midY + ax[1] * lift + ty * lat,
              midZ + ax[2] * lift + tz * lat,
            ],
            groupId: gBridge,
          });
        }

        for (let mIdx = 0; mIdx < 2; mIdx++) {
          const pl = placements[mIdx];
          const outSign = mIdx === 0 ? -1 : 1;
          const rFlank = Math.min(halfExtentMm * 0.36, rBody * 1.38);
          const gFlank = nextGroupId++;
          for (let k = -2; k <= 2; k++) {
            const a = k * 0.36;
            const ca = Math.cos(a);
            const sa = Math.sin(a);
            const rx = (outSign * dirX * ca + tx * sa) * rFlank;
            const ry = (outSign * dirY * ca + ty * sa) * rFlank;
            const rz = (outSign * dirZ * ca + tz * sa) * rFlank;
            seeds.push({
              pos: [pl.centerZUp[0] + rx, pl.centerZUp[1] + ry, pl.centerZUp[2] + rz],
              groupId: gFlank,
            });
          }
        }
        return seeds;
      }
    }
  }

  if (placements.length <= 3) {
    const perMag = placements.length === 2 ? 7 : 6;
    for (let mIdx = 0; mIdx < placements.length; mIdx++) {
      const pl = placements[mIdx];
      const m = pl.magnet;
      const dAxis = pl.dipoleAxisZUp;
      const { u, v } = buildOrthonormalBasisZUp(dAxis[0], dAxis[1], dAxis[2]);

      let rEqSeed: number;
      if (m.shape === 'ring') {
        const rOut = Math.max(4, m.sizeMm);
        rEqSeed = Math.min(halfExtentMm * 0.64, rOut * 1.26);
      } else {
        const rBody = Math.max(4.0, Math.max(pl.bounds.localHalfX, pl.bounds.localHalfY));
        rEqSeed = Math.min(halfExtentMm * 0.56, rBody * 1.50);
      }

      const gM = nextGroupId++;
      for (let k = 0; k < perMag; k++) {
        const phi = (2 * Math.PI * k) / perMag + mIdx * 0.42;
        const c = Math.cos(phi);
        const s = Math.sin(phi);
        seeds.push({
          pos: [
            pl.centerZUp[0] + (u[0] * c + v[0] * s) * rEqSeed,
            pl.centerZUp[1] + (u[1] * c + v[1] * s) * rEqSeed,
            pl.centerZUp[2] + (u[2] * c + v[2] * s) * rEqSeed,
          ],
          groupId: gM,
        });
      }
    }
    return seeds;
  }

  // Wielo-segmentowe szyki (szyk Halbacha 9x, pierścień skośny 12x, podkowa wielobiegunowa 9x)
  const stride = Math.max(1, Math.ceil(placements.length / 14));
  const gArrA = nextGroupId++;
  const gArrB = nextGroupId++;
  for (let mIdx = 0; mIdx < placements.length; mIdx += stride) {
    const pl = placements[mIdx];
    const dAxis = pl.dipoleAxisZUp;
    const { u, v } = buildOrthonormalBasisZUp(dAxis[0], dAxis[1], dAxis[2]);
    const poleExtent =
      Math.abs(dAxis[0]) * pl.bounds.localHalfX +
      Math.abs(dAxis[1]) * pl.bounds.localHalfY +
      Math.abs(dAxis[2]) * pl.bounds.localHalfZ;
    const offPerp = Math.max(1.8, Math.max(pl.bounds.localHalfX, pl.bounds.localHalfZ) * 0.85);
    const crownDist = poleExtent + 2.2;

    seeds.push({
      pos: [
        pl.centerZUp[0] + dAxis[0] * crownDist + v[0] * offPerp * 0.5,
        pl.centerZUp[1] + dAxis[1] * crownDist + v[1] * offPerp * 0.5,
        pl.centerZUp[2] + dAxis[2] * crownDist + v[2] * offPerp * 0.5,
      ],
      groupId: gArrA,
    });
    if (placements.length <= 9) {
      seeds.push({
        pos: [
          pl.centerZUp[0] + u[0] * (offPerp * 1.55),
          pl.centerZUp[1] + u[1] * (offPerp * 1.55),
          pl.centerZUp[2] + u[2] * (offPerp * 1.55),
        ],
        groupId: gArrB,
      });
    }
  }
  return seeds;
}

const _sTmp = new Float64Array(8);
const _k1 = new Float64Array(3);
const _k2 = new Float64Array(3);
const _k3 = new Float64Array(3);
const _k4 = new Float64Array(3);

interface ProvisionalVortexCurveZUp {
  groupId: number;
  startCoreMagIdx: number;
  endCoreMagIdx: number;
  selfClosed: boolean;
  pts: Array<[number, number, number, number, number, number, number, number]>;
  phaseOffset: number;
}

function findInteriorMagnetAndAxialCoordZUp(
  px: number,
  py: number,
  pz: number,
  placements: CenteredMagnetPlacementZUp[]
): { magIdx: number; axialMm: number } | null {
  let bestIdx = -1;
  let bestSdf = -0.04;
  for (let i = 0; i < placements.length; i++) {
    const pl = placements[i];
    const d = singleMagnetSolidSdfFerroMm(px, py, pz, pl.ferroPlacement, pl.magnet);
    if (d < bestSdf) {
      bestSdf = d;
      bestIdx = i;
    }
  }
  if (bestIdx < 0) return null;
  const pl = placements[bestIdx];
  const m = pl.magnet;
  if (m.shape === 'horseshoe') {
    if (m.hasArchYoke === false) return null;
    const dx = px - pl.centerZUp[0];
    const dy = py - pl.centerZUp[1];
    const zLoc = pz - pl.centerZUp[2];
    const cosY = Math.cos(pl.yawRadZUp);
    const sinY = Math.sin(pl.yawRadZUp);
    const xLoc = dx * cosY + dy * sinY;
    const yLoc = -dx * sinY + dy * cosY;
    const p = m.orientation === 'sideways' ? yLoc : xLoc;
    const q = m.orientation === 'sideways' ? xLoc : m.orientation === 'diametric' ? yLoc : zLoc;
    if (q > 0) return null;
    return { magIdx: bestIdx, axialMm: p * (m.polaritySign >= 0 ? 1 : -1) };
  }
  const axialMm =
    (px - pl.centerZUp[0]) * pl.dipoleAxisZUp[0] +
    (py - pl.centerZUp[1]) * pl.dipoleAxisZUp[1] +
    (pz - pl.centerZUp[2]) * pl.dipoleAxisZUp[2];
  return { magIdx: bestIdx, axialMm };
}

/**
 * Całkuje pojedynczy pełny obieg linii prądu pola wirowego V(r) metodą RK4 od przekroju środkowego rdzenia
 * (po stronie N), przez przestrzeń zewnętrzną od N do S, aż do powrotu na przekrój środkowy tego samego rdzenia
 * po stronie S — bez podwójnego nawijania kłębowiska i bez wiszących końcówek w powietrzu.
 */
function traceProvisionalVortexCurveZUp(
  vol: PolarVortexVolumeZUp,
  groupedSeed: GroupedVortexSeedZUp,
  twistModel: VortexTwistModel,
  swirlKappa: number,
  chiralitySign: 1 | -1,
  phaseOffset: number
): ProvisionalVortexCurveZUp | null {
  const seed = groupedSeed.pos;
  const ds = Math.max(0.75, vol.stepMm * 0.42);
  const collarMm = Math.max(0.65, vol.stepMm * 0.65);
  const boundLimit = vol.halfExtentMm - vol.stepMm * 0.55;
  const broadInteriorSdf = Math.max(1.2, vol.stepMm * 0.95);
  const maxBwdSteps = 250;

  const evalDir = (px: number, py: number, pz: number, dirSign: 1 | -1, out3: Float64Array): boolean => {
    if (
      Math.abs(px) > boundLimit ||
      Math.abs(py) > boundLimit ||
      Math.abs(pz) > boundLimit
    ) {
      return false;
    }
    if (!sampleVolumeTrilinearInto(vol, px, py, pz, _sTmp)) return false;
    const ok = evalNormalizedVortexTangentAtSampleInto(
      _sTmp[0],
      _sTmp[1],
      _sTmp[2],
      _sTmp[3],
      _sTmp[4],
      _sTmp[5],
      _sTmp[6],
      _sTmp[7],
      collarMm,
      twistModel,
      swirlKappa,
      chiralitySign,
      out3
    );
    if (!ok) return false;
    if (dirSign < 0) {
      out3[0] = -out3[0];
      out3[1] = -out3[1];
      out3[2] = -out3[2];
    }
    return true;
  };

  if (!evalDir(seed[0], seed[1], seed[2], 1, _k1)) return null;
  const seedTan: [number, number, number] = [_k1[0], _k1[1], _k1[2]];
  sampleVolumeTrilinearInto(vol, seed[0], seed[1], seed[2], _sTmp);
  const seedChi = _sTmp[6];
  const seedExactSdf = evalAssemblySolidSdfZUpMm(seed[0], seed[1], seed[2], vol.placements);

  // 1. Całkowanie wstecz (-V, ku biegunowi N i do płaszczyzny środkowej rdzenia magnesu źródłowego)
  const bwdPts: Array<[number, number, number, number, number, number, number, number]> = [];
  let px = seed[0];
  let py = seed[1];
  let pz = seed[2];
  let startCoreMagIdx = -1;
  let prevBwdMag = -1;
  let prevBwdAxial = 0;

  for (let step = 0; step < maxBwdSteps; step++) {
    if (!evalDir(px, py, pz, -1, _k1)) break;
    const h2 = 0.5 * ds;
    if (!evalDir(px + h2 * _k1[0], py + h2 * _k1[1], pz + h2 * _k1[2], -1, _k2)) break;
    if (!evalDir(px + h2 * _k2[0], py + h2 * _k2[1], pz + h2 * _k2[2], -1, _k3)) break;
    if (!evalDir(px + ds * _k3[0], py + ds * _k3[1], pz + ds * _k3[2], -1, _k4)) break;

    const dx = (ds / 6.0) * (_k1[0] + 2 * _k2[0] + 2 * _k3[0] + _k4[0]);
    const dy = (ds / 6.0) * (_k1[1] + 2 * _k2[1] + 2 * _k3[1] + _k4[1]);
    const dz = (ds / 6.0) * (_k1[2] + 2 * _k2[2] + 2 * _k3[2] + _k4[2]);
    const dLen = Math.hypot(dx, dy, dz);
    if (dLen < ds * 0.15) break;

    const prevX = px;
    const prevY = py;
    const prevZ = pz;
    px += dx;
    py += dy;
    pz += dz;
    if (!sampleVolumeTrilinearInto(vol, px, py, pz, _sTmp)) break;

    const tx = -dx / dLen;
    const ty = -dy / dLen;
    const tz = -dz / dLen;
    const curChi = _sTmp[6];
    let curSdf = _sTmp[7];

    if (seedExactSdf > 0 && curSdf < broadInteriorSdf) {
      const hit = findInteriorMagnetAndAxialCoordZUp(px, py, pz, vol.placements);
      if (hit) {
        curSdf = Math.min(curSdf, -0.6);
        if (prevBwdMag === hit.magIdx && prevBwdAxial > 0 && hit.axialMm <= 0) {
          const frac = prevBwdAxial / Math.max(1e-6, prevBwdAxial - hit.axialMm);
          const cx = prevX + (px - prevX) * frac;
          const cy = prevY + (py - prevY) * frac;
          const cz = prevZ + (pz - prevZ) * frac;
          sampleVolumeTrilinearInto(vol, cx, cy, cz, _sTmp);
          bwdPts.push([cx, cy, cz, tx, ty, tz, _sTmp[6], Math.min(_sTmp[7], -0.8)]);
          startCoreMagIdx = hit.magIdx;
          break;
        }
        prevBwdMag = hit.magIdx;
        prevBwdAxial = hit.axialMm;
      } else {
        prevBwdMag = -1;
      }
    } else {
      prevBwdMag = -1;
    }

    bwdPts.push([px, py, pz, tx, ty, tz, curChi, curSdf]);
  }

  bwdPts.reverse();
  const startRefPt =
    bwdPts.length > 0
      ? bwdPts[0]
      : [seed[0], seed[1], seed[2], seedTan[0], seedTan[1], seedTan[2], seedChi, seedExactSdf];

  // 2. Całkowanie wprzód (+V, ku biegunowi S i z powrotem przez rdzeń na płaszczyznę środkową magnesu startowego)
  const fwdPts: Array<[number, number, number, number, number, number, number, number]> = [];
  px = seed[0];
  py = seed[1];
  pz = seed[2];
  let visitedInterior = seedExactSdf < 0;
  let visitedFarAir = seedExactSdf > 2.0;
  let selfClosed = false;
  let endCoreMagIdx = -1;
  let prevFwdMag = -1;
  let prevFwdAxial = 0;
  let partnerCrossings = 0;
  const closeRadius = Math.max(2.6, ds * 2.5);
  const maxFwdSteps = startCoreMagIdx >= 0 ? 500 : 280;

  for (let step = 0; step < maxFwdSteps; step++) {
    if (!evalDir(px, py, pz, 1, _k1)) break;
    const h2 = 0.5 * ds;
    if (!evalDir(px + h2 * _k1[0], py + h2 * _k1[1], pz + h2 * _k1[2], 1, _k2)) break;
    if (!evalDir(px + h2 * _k2[0], py + h2 * _k2[1], pz + h2 * _k2[2], 1, _k3)) break;
    if (!evalDir(px + ds * _k3[0], py + ds * _k3[1], pz + ds * _k3[2], 1, _k4)) break;

    const dx = (ds / 6.0) * (_k1[0] + 2 * _k2[0] + 2 * _k3[0] + _k4[0]);
    const dy = (ds / 6.0) * (_k1[1] + 2 * _k2[1] + 2 * _k3[1] + _k4[1]);
    const dz = (ds / 6.0) * (_k1[2] + 2 * _k2[2] + 2 * _k3[2] + _k4[2]);
    const dLen = Math.hypot(dx, dy, dz);
    if (dLen < ds * 0.15) break;

    const prevX = px;
    const prevY = py;
    const prevZ = pz;
    px += dx;
    py += dy;
    pz += dz;
    if (!sampleVolumeTrilinearInto(vol, px, py, pz, _sTmp)) break;

    const curChi = _sTmp[6];
    let curSdf = _sTmp[7];
    if (curSdf > 2.0) visitedFarAir = true;

    const tx = dx / dLen;
    const ty = dy / dLen;
    const tz = dz / dLen;

    if (curSdf < broadInteriorSdf) {
      const hit = findInteriorMagnetAndAxialCoordZUp(px, py, pz, vol.placements);
      if (hit) {
        visitedInterior = true;
        curSdf = Math.min(curSdf, -0.6);
        if (startCoreMagIdx >= 0 && hit.magIdx === startCoreMagIdx) {
          if (prevFwdMag === startCoreMagIdx && prevFwdAxial < 0 && hit.axialMm >= 0) {
            const frac = -prevFwdAxial / Math.max(1e-6, hit.axialMm - prevFwdAxial);
            const cx = prevX + (px - prevX) * frac;
            const cy = prevY + (py - prevY) * frac;
            const cz = prevZ + (pz - prevZ) * frac;
            sampleVolumeTrilinearInto(vol, cx, cy, cz, _sTmp);
            fwdPts.push([cx, cy, cz, tx, ty, tz, _sTmp[6], Math.min(_sTmp[7], -0.8)]);
            endCoreMagIdx = startCoreMagIdx;
            break;
          }
        } else if (prevFwdMag === hit.magIdx && prevFwdAxial < 0 && hit.axialMm >= 0) {
          partnerCrossings++;
          if (partnerCrossings >= 2) {
            fwdPts.push([px, py, pz, tx, ty, tz, curChi, curSdf]);
            break;
          }
        }
        prevFwdMag = hit.magIdx;
        prevFwdAxial = hit.axialMm;
      } else {
        prevFwdMag = -1;
      }
    } else {
      prevFwdMag = -1;
    }

    fwdPts.push([px, py, pz, tx, ty, tz, curChi, curSdf]);

    if (startCoreMagIdx < 0 && step > 18 && visitedInterior && visitedFarAir) {
      const distToStart = Math.hypot(
        px - startRefPt[0],
        py - startRefPt[1],
        pz - startRefPt[2]
      );
      const align = tx * startRefPt[3] + ty * startRefPt[4] + tz * startRefPt[5];
      if (distToStart < closeRadius && align > 0.45) {
        selfClosed = true;
        break;
      }
    }
  }

  const combined: Array<[number, number, number, number, number, number, number, number]> = [
    ...bwdPts,
    [seed[0], seed[1], seed[2], seedTan[0], seedTan[1], seedTan[2], seedChi, seedExactSdf],
    ...fwdPts,
  ];

  if (combined.length < 12) return null;

  let rawLen = 0;
  for (let k = 1; k < combined.length; k++) {
    rawLen += Math.hypot(
      combined[k][0] - combined[k - 1][0],
      combined[k][1] - combined[k - 1][1],
      combined[k][2] - combined[k - 1][2]
    );
  }
  if (rawLen < 14.0) return null;

  return {
    groupId: groupedSeed.groupId,
    startCoreMagIdx,
    endCoreMagIdx,
    selfClosed,
    pts: combined,
    phaseOffset,
  };
}

function resampleVortexPolylineUniform(
  rawPts: Array<[number, number, number, number, number, number, number, number]>,
  maxNodes: number
): Array<[number, number, number, number, number, number, number, number]> {
  const n = rawPts.length;
  if (n <= maxNodes) return rawPts;

  const cum = new Float64Array(n);
  let total = 0;
  for (let i = 1; i < n; i++) {
    total += Math.hypot(
      rawPts[i][0] - rawPts[i - 1][0],
      rawPts[i][1] - rawPts[i - 1][1],
      rawPts[i][2] - rawPts[i - 1][2]
    );
    cum[i] = total;
  }
  if (total <= 1e-6) return rawPts.slice(0, maxNodes);

  const out: Array<[number, number, number, number, number, number, number, number]> = new Array(
    maxNodes
  );
  out[0] = [...rawPts[0]];
  out[maxNodes - 1] = [...rawPts[n - 1]];

  let lo = 0;
  for (let k = 1; k < maxNodes - 1; k++) {
    const target = (total * k) / (maxNodes - 1);
    while (lo < n - 2 && cum[lo + 1] < target) {
      lo++;
    }
    const seg = Math.max(1e-6, cum[lo + 1] - cum[lo]);
    const t = Math.max(0, Math.min(1, (target - cum[lo]) / seg));
    const omt = 1 - t;
    const p0 = rawPts[lo];
    const p1 = rawPts[lo + 1];
    let tx = p0[3] * omt + p1[3] * t;
    let ty = p0[4] * omt + p1[4] * t;
    let tz = p0[5] * omt + p1[5] * t;
    const tL = Math.hypot(tx, ty, tz) || 1;
    tx /= tL;
    ty /= tL;
    tz /= tL;
    out[k] = [
      p0[0] * omt + p1[0] * t,
      p0[1] * omt + p1[1] * t,
      p0[2] * omt + p1[2] * t,
      tx,
      ty,
      tz,
      p0[6] * omt + p1[6] * t,
      p0[7] * omt + p1[7] * t,
    ];
  }
  return out;
}

/**
 * Domyka grupy symetrycznych włókien N -> S przechodzących przez płaszczyznę środkową tego samego rdzenia
 * (zarówno w trybie południkowym i przeciwskrętnym k -> k, jak i w trybie jednoskrętnym k -> kNext),
 * zapewniając gładkie zszycie C^1/C^2 wewnątrz metalu i zero otwartych kikutów w przestrzeni.
 */
function finalizeProvisionalVortexCurvesZUp(
  provList: ProvisionalVortexCurveZUp[],
  placements: CenteredMagnetPlacementZUp[]
): SampledVortexRibbonCurveZUp[] {
  const count = provList.length;
  if (count === 0) return [];

  for (let i = 0; i < count; i++) {
    provList[i].pts = resampleVortexPolylineUniform(provList[i].pts, 108);
  }

  const nextMap = new Int32Array(count);
  const prevMap = new Int32Array(count);
  const isClosedArr = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    nextMap[i] = i;
    prevMap[i] = i;
  }

  // Grupuj krzywe kończące się na tym samym przekroju rdzenia (groupId + startCoreMagIdx)
  const buckets = new Map<string, number[]>();
  for (let i = 0; i < count; i++) {
    const pr = provList[i];
    if (pr.startCoreMagIdx >= 0 && pr.endCoreMagIdx === pr.startCoreMagIdx) {
      const key = `${pr.groupId}:${pr.startCoreMagIdx}`;
      let arr = buckets.get(key);
      if (!arr) {
        arr = [];
        buckets.set(key, arr);
      }
      arr.push(i);
    } else if (pr.selfClosed) {
      isClosedArr[i] = 1;
    }
  }

  for (const indices of buckets.values()) {
    const m = indices.length;
    const pl = placements[provList[indices[0]].startCoreMagIdx];
    const maxBodyR = Math.max(
      4.5,
      Math.max(pl.bounds.localHalfX, pl.bounds.localHalfY, pl.bounds.localHalfZ)
    );
    const matchTolMm = Math.max(5.5, maxBodyR * 1.25);

    let bestShift = -1;
    let bestShiftMaxD = Infinity;
    let bestShiftSumD = Infinity;
    for (let sh = 0; sh < m; sh++) {
      let sumD = 0;
      let maxD = 0;
      for (let a = 0; a < m; a++) {
        const cFrom = provList[indices[a]].pts;
        const cTo = provList[indices[(a + sh) % m]].pts;
        const pEnd = cFrom[cFrom.length - 1];
        const pStart = cTo[0];
        const d = Math.hypot(pEnd[0] - pStart[0], pEnd[1] - pStart[1], pEnd[2] - pStart[2]);
        sumD += d;
        if (d > maxD) maxD = d;
      }
      if (maxD <= matchTolMm && sumD < bestShiftSumD) {
        bestShiftSumD = sumD;
        bestShiftMaxD = maxD;
        bestShift = sh;
      }
    }

    if (bestShift >= 0 && bestShiftMaxD <= matchTolMm) {
      for (let a = 0; a < m; a++) {
        const idxFrom = indices[a];
        const idxTo = indices[(a + bestShift) % m];
        nextMap[idxFrom] = idxTo;
        prevMap[idxTo] = idxFrom;
        isClosedArr[idxFrom] = 1;
      }
    } else {
      const usedTarget = new Uint8Array(m);
      const pairs: Array<{ a: number; b: number; d: number }> = [];
      for (let a = 0; a < m; a++) {
        const cFrom = provList[indices[a]].pts;
        const pEnd = cFrom[cFrom.length - 1];
        for (let b = 0; b < m; b++) {
          const cTo = provList[indices[b]].pts;
          const pStart = cTo[0];
          const d = Math.hypot(pEnd[0] - pStart[0], pEnd[1] - pStart[1], pEnd[2] - pStart[2]);
          pairs.push({ a, b, d });
        }
      }
      pairs.sort((p, q) => p.d - q.d);
      const assignedFrom = new Uint8Array(m);
      for (const pair of pairs) {
        if (pair.d > matchTolMm) break;
        if (assignedFrom[pair.a] || usedTarget[pair.b]) continue;
        assignedFrom[pair.a] = 1;
        usedTarget[pair.b] = 1;
        const idxFrom = indices[pair.a];
        const idxTo = indices[pair.b];
        nextMap[idxFrom] = idxTo;
        prevMap[idxTo] = idxFrom;
        isClosedArr[idxFrom] = 1;
      }
    }
  }

  // Wygładź końcowy odcinek wewnątrz rdzenia tak, by węzeł końcowy pokrywał się dokładnie z węzłem 0 następnego zwoju
  for (let i = 0; i < count; i++) {
    if (!isClosedArr[i]) continue;
    const pts = provList[i].pts;
    const targetStart = provList[nextMap[i]].pts[0];
    const errX = targetStart[0] - pts[pts.length - 1][0];
    const errY = targetStart[1] - pts[pts.length - 1][1];
    const errZ = targetStart[2] - pts[pts.length - 1][2];

    const blendLen = Math.min(12, Math.max(4, Math.floor(pts.length * 0.16)));
    for (let b = 0; b < blendLen; b++) {
      const idx = pts.length - blendLen + b;
      const t = (b + 1) / blendLen;
      const w = t * t * (3 - 2 * t);
      pts[idx][0] += errX * w;
      pts[idx][1] += errY * w;
      pts[idx][2] += errZ * w;
    }
    pts[pts.length - 1][6] = targetStart[6];
    pts[pts.length - 1][7] = targetStart[7];
  }

  const outCurves: SampledVortexRibbonCurveZUp[] = [];
  for (let i = 0; i < count; i++) {
    const pr = provList[i];
    const pts = pr.pts;
    const n = pts.length;
    const closed = isClosedArr[i] === 1;
    const points = new Float32Array(n * 3);
    const tangents = new Float32Array(n * 3);
    const polarityChi = new Float32Array(n);
    const solidSdf = new Float32Array(n);
    const cumLengths = new Float32Array(n);
    let totalLen = 0;

    for (let k = 0; k < n; k++) {
      const p = pts[k];
      points[k * 3] = p[0];
      points[k * 3 + 1] = p[1];
      points[k * 3 + 2] = p[2];
      polarityChi[k] = p[6];
      solidSdf[k] = p[7];
      if (k > 0) {
        totalLen += Math.hypot(
          p[0] - pts[k - 1][0],
          p[1] - pts[k - 1][1],
          p[2] - pts[k - 1][2]
        );
      }
      cumLengths[k] = totalLen;
    }

    const prevPts = provList[prevMap[i]].pts;
    const nextPts = provList[nextMap[i]].pts;

    for (let k = 0; k < n; k++) {
      let prevX: number;
      let prevY: number;
      let prevZ: number;
      if (k === 0) {
        if (closed && prevPts.length >= 2) {
          const pPrev = prevPts[prevPts.length - 2];
          prevX = pPrev[0];
          prevY = pPrev[1];
          prevZ = pPrev[2];
        } else {
          prevX = pts[0][0];
          prevY = pts[0][1];
          prevZ = pts[0][2];
        }
      } else {
        prevX = pts[k - 1][0];
        prevY = pts[k - 1][1];
        prevZ = pts[k - 1][2];
      }

      let nextX: number;
      let nextY: number;
      let nextZ: number;
      if (k === n - 1) {
        if (closed && nextPts.length >= 2) {
          const pNext = nextPts[1];
          nextX = pNext[0];
          nextY = pNext[1];
          nextZ = pNext[2];
        } else {
          nextX = pts[n - 1][0];
          nextY = pts[n - 1][1];
          nextZ = pts[n - 1][2];
        }
      } else {
        nextX = pts[k + 1][0];
        nextY = pts[k + 1][1];
        nextZ = pts[k + 1][2];
      }

      let tx = nextX - prevX;
      let ty = nextY - prevY;
      let tz = nextZ - prevZ;
      const tLen = Math.hypot(tx, ty, tz);
      if (tLen > 1e-6) {
        tx /= tLen;
        ty /= tLen;
        tz /= tLen;
      } else {
        tx = pts[k][3];
        ty = pts[k][4];
        tz = pts[k][5];
      }
      tangents[k * 3] = tx;
      tangents[k * 3 + 1] = ty;
      tangents[k * 3 + 2] = tz;
    }

    outCurves.push({
      points,
      tangents,
      polarityChi,
      solidSdf,
      cumLengths,
      pointCount: n,
      closed,
      totalLengthMm: Math.max(1e-3, totalLen),
      phaseOffset: pr.phaseOffset,
      nextCurveIndex: closed ? nextMap[i] : i,
      prevCurveIndex: closed ? prevMap[i] : i,
    });
  }

  return outCurves;
}

export function mapVortexZoneColorInto(
  chi: number,
  sdfMm: number,
  outRgb: Float32Array,
  off: number
): void {
  // Wewnątrz litego metalu magnesu: ciepły złoty strumień domykający B = H + M od S do N
  const metalFactor = 1.0 - smoothstep01(-0.85, 0.35, sdfMm);

  let airR: number;
  let airG: number;
  let airB: number;

  if (chi >= 0) {
    // Przejście od szmaragdowego turkusu równika (#2dd4bf) do rubinowej czerwieni bieguna N (#f43f5e)
    const t = Math.min(1, Math.pow(chi, 0.76));
    airR = 0.176 * (1 - t) + 0.965 * t;
    airG = 0.831 * (1 - t) + 0.245 * t;
    airB = 0.749 * (1 - t) + 0.375 * t;
  } else {
    // Przejście od szmaragdowego turkusu równika (#2dd4bf) do szafirowego błękitu bieguna S (#3b82f6)
    const t = Math.min(1, Math.pow(-chi, 0.76));
    airR = 0.176 * (1 - t) + 0.235 * t;
    airG = 0.831 * (1 - t) + 0.525 * t;
    airB = 0.749 * (1 - t) + 0.985 * t;
  }

  outRgb[off] = airR * (1 - metalFactor) + 0.988 * metalFactor;
  outRgb[off + 1] = airG * (1 - metalFactor) + 0.765 * metalFactor;
  outRgb[off + 2] = airB * (1 - metalFactor) + 0.165 * metalFactor;
}

/**
 * Buduje smukłe, gładkie okrągłe włókna cylindryczne (8-kątny przekrój rurowy prowadzony ramieniem Bishopa)
 * zamiast szerokich, płaskich wstęg, z pełnym wygaszeniem promienia do zera przy otwartych końcach i ścianach klatki.
 */
function buildCylindricalFilamentMeshZUp(
  curves: SampledVortexRibbonCurveZUp[],
  radiusMm: number,
  halfExtentMm: number
): AnimatedRibbonMeshDataZUp {
  const RADIAL_SIDES = 8;
  let totalRings = 0;
  let totalQuads = 0;
  for (const c of curves) {
    totalRings += c.pointCount;
    totalQuads += (c.pointCount - 1) * RADIAL_SIDES;
  }

  const vertexCount = totalRings * RADIAL_SIDES;
  const triangleCount = totalQuads * 2;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const arcU = new Float32Array(vertexCount);
  const phaseOffsets = new Float32Array(vertexCount);
  const indices = new Uint32Array(triangleCount * 3);

  const cosTab = new Float32Array(RADIAL_SIDES);
  const sinTab = new Float32Array(RADIAL_SIDES);
  for (let s = 0; s < RADIAL_SIDES; s++) {
    const ang = (2 * Math.PI * s) / RADIAL_SIDES;
    cosTab[s] = Math.cos(ang);
    sinTab[s] = Math.sin(ang);
  }

  const rgbTmp = new Float32Array(3);
  let vCursor = 0;
  let iCursor = 0;

  for (const curve of curves) {
    const n = curve.pointCount;
    const pts = curve.points;
    const tans = curve.tangents;

    const t0x = tans[0];
    const t0y = tans[1];
    const t0z = tans[2];
    const basis0 = buildOrthonormalBasisZUp(t0x, t0y, t0z);
    let nx = basis0.u[0];
    let ny = basis0.u[1];
    let nz = basis0.u[2];

    let accLen = 0;
    const baseRingVertex = vCursor;

    for (let i = 0; i < n; i++) {
      const tx = tans[i * 3];
      const ty = tans[i * 3 + 1];
      const tz = tans[i * 3 + 2];

      if (i > 0) {
        accLen += Math.hypot(
          pts[i * 3] - pts[(i - 1) * 3],
          pts[i * 3 + 1] - pts[(i - 1) * 3 + 1],
          pts[i * 3 + 2] - pts[(i - 1) * 3 + 2]
        );
        const nDotT = nx * tx + ny * ty + nz * tz;
        nx -= nDotT * tx;
        ny -= nDotT * ty;
        nz -= nDotT * tz;
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen > 1e-6) {
          nx /= nLen;
          ny /= nLen;
          nz /= nLen;
        }
      }

      let bx = ty * nz - tz * ny;
      let by = tz * nx - tx * nz;
      let bz = tx * ny - ty * nx;
      const bLen = Math.hypot(bx, by, bz) || 1;
      bx /= bLen;
      by /= bLen;
      bz /= bLen;

      const px = pts[i * 3];
      const py = pts[i * 3 + 1];
      const pz = pts[i * 3 + 2];

      const uNorm = accLen / Math.max(1e-3, curve.totalLengthMm);
      const endTaper = curve.closed
        ? 1.0
        : Math.min(smoothstep01(0.0, 0.16, uNorm), smoothstep01(0.0, 0.16, 1.0 - uNorm));
      const maxCoord = Math.max(Math.abs(px), Math.abs(py), Math.abs(pz));
      const cageMarginFade = 1.0 - smoothstep01(halfExtentMm * 0.84, halfExtentMm * 0.96, maxCoord);
      const interiorScale = 0.72 + 0.28 * smoothstep01(-0.8, 0.6, curve.solidSdf[i]);
      const rLocal = radiusMm * endTaper * cageMarginFade * interiorScale;

      mapVortexZoneColorInto(curve.polarityChi[i], curve.solidSdf[i], rgbTmp, 0);

      for (let s = 0; s < RADIAL_SIDES; s++) {
        const c = cosTab[s];
        const sn = sinTab[s];
        const rnx = nx * c + bx * sn;
        const rny = ny * c + by * sn;
        const rnz = nz * c + bz * sn;

        const v3 = (vCursor + s) * 3;
        positions[v3] = px + rnx * rLocal;
        positions[v3 + 1] = py + rny * rLocal;
        positions[v3 + 2] = pz + rnz * rLocal;

        normals[v3] = rnx;
        normals[v3 + 1] = rny;
        normals[v3 + 2] = rnz;

        colors[v3] = rgbTmp[0];
        colors[v3 + 1] = rgbTmp[1];
        colors[v3 + 2] = rgbTmp[2];

        arcU[vCursor + s] = uNorm;
        phaseOffsets[vCursor + s] = curve.phaseOffset;
      }

      vCursor += RADIAL_SIDES;
    }

    for (let i = 0; i < n - 1; i++) {
      const r0 = baseRingVertex + i * RADIAL_SIDES;
      const r1 = r0 + RADIAL_SIDES;
      for (let s = 0; s < RADIAL_SIDES; s++) {
        const nextS = (s + 1) % RADIAL_SIDES;
        const a = r0 + s;
        const b = r0 + nextS;
        const c = r1 + nextS;
        const d = r1 + s;

        indices[iCursor++] = a;
        indices[iCursor++] = c;
        indices[iCursor++] = b;

        indices[iCursor++] = a;
        indices[iCursor++] = d;
        indices[iCursor++] = c;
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
    vertexCount,
    triangleCount,
  };
}

/**
 * Mierzy bezpośrednio na polu wektorowym V(r) rzeczywisty zwrot obrotu wiru nad każdym biegunem
 * (oraz wewnątrz otworu pierścienia), umieszczając smukłe tarcze kierunkowe wysoko w czystej strefie nad biegunami.
 */
export function detectPoleSpinIndicatorsZUp(
  vol: PolarVortexVolumeZUp,
  twistModel: VortexTwistModel,
  swirlKappa: number,
  chiralitySign: 1 | -1
): PoleSpinIndicatorZUp[] {
  const { placements } = vol;
  if (placements.length === 0) return [];
  const collarMm = Math.max(0.65, vol.stepMm * 0.65);
  const dirTmp = new Float64Array(3);
  const indicators: PoleSpinIndicatorZUp[] = [];

  const measureSpinAroundAxis = (
    cx: number,
    cy: number,
    cz: number,
    nx: number,
    ny: number,
    nz: number,
    radiusMm: number
  ): 1 | -1 | 0 => {
    const { u, v } = buildOrthonormalBasisZUp(nx, ny, nz);
    let angSum = 0;
    let validSamples = 0;
    const nSamples = 16;

    for (let k = 0; k < nSamples; k++) {
      const phi = (2 * Math.PI * k) / nSamples;
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      const rx = (u[0] * c + v[0] * s) * radiusMm;
      const ry = (u[1] * c + v[1] * s) * radiusMm;
      const rz = (u[2] * c + v[2] * s) * radiusMm;

      if (!sampleVolumeTrilinearInto(vol, cx + rx, cy + ry, cz + rz, _sTmp)) continue;
      if (
        !evalNormalizedVortexTangentAtSampleInto(
          _sTmp[0],
          _sTmp[1],
          _sTmp[2],
          _sTmp[3],
          _sTmp[4],
          _sTmp[5],
          _sTmp[6],
          _sTmp[7],
          collarMm,
          twistModel,
          swirlKappa,
          chiralitySign,
          dirTmp
        )
      ) {
        continue;
      }

      const ePhiX = -u[0] * s + v[0] * c;
      const ePhiY = -u[1] * s + v[1] * c;
      const ePhiZ = -u[2] * s + v[2] * c;
      angSum += dirTmp[0] * ePhiX + dirTmp[1] * ePhiY + dirTmp[2] * ePhiZ;
      validSamples++;
    }

    if (validSamples === 0) return 0;
    const meanPhi = angSum / validSamples;
    if (Math.abs(meanPhi) < 0.04) return 0;
    return meanPhi > 0 ? 1 : -1;
  };

  if (placements.length === 1) {
    const pl = placements[0];
    const m = pl.magnet;

    if (m.shape === 'horseshoe') {
      const dHalfSep = Math.max(6, m.sizeMm);
      const wHalf = Math.max(2, m.thicknessMm * 0.55);
      const legHalf = Math.max(12, dHalfSep * 1.15) * 0.5;
      const cosY = Math.cos(pl.yawRadZUp);
      const sinY = Math.sin(pl.yawRadZUp);
      const toW = (lx: number, ly: number, lz: number): [number, number, number] => [
        pl.centerZUp[0] + lx * cosY - ly * sinY,
        pl.centerZUp[1] + lx * sinY + ly * cosY,
        pl.centerZUp[2] + lz,
      ];
      const rotDir = (lx: number, ly: number, lz: number): [number, number, number] => [
        lx * cosY - ly * sinY,
        lx * sinY + ly * cosY,
        lz,
      ];

      const lift = Math.min(vol.halfExtentMm * 0.68, legHalf + 8.5);
      const rRing = Math.max(4.4, wHalf * 1.45);
      let nCenter: [number, number, number];
      let sCenter: [number, number, number];
      let outNormal: [number, number, number];

      if (m.orientation === 'sideways') {
        nCenter = toW(lift, dHalfSep * m.polaritySign, 0);
        sCenter = toW(lift, -dHalfSep * m.polaritySign, 0);
        outNormal = rotDir(1, 0, 0);
      } else if (m.orientation === 'diametric') {
        nCenter = toW(dHalfSep * m.polaritySign, lift, 0);
        sCenter = toW(-dHalfSep * m.polaritySign, lift, 0);
        outNormal = rotDir(0, 1, 0);
      } else {
        nCenter = toW(dHalfSep * m.polaritySign, 0, lift);
        sCenter = toW(-dHalfSep * m.polaritySign, 0, lift);
        outNormal = [0, 0, 1];
      }

      indicators.push({
        id: 'horse-north',
        centerZUp: nCenter,
        normalZUp: outNormal,
        radiusMm: rRing,
        spinSign: measureSpinAroundAxis(
          nCenter[0],
          nCenter[1],
          nCenter[2],
          outNormal[0],
          outNormal[1],
          outNormal[2],
          rRing
        ),
        poleKind: 'north',
      });
      indicators.push({
        id: 'horse-south',
        centerZUp: sCenter,
        normalZUp: outNormal,
        radiusMm: rRing,
        spinSign: measureSpinAroundAxis(
          sCenter[0],
          sCenter[1],
          sCenter[2],
          outNormal[0],
          outNormal[1],
          outNormal[2],
          rRing
        ),
        poleKind: 'south',
      });
      return indicators;
    }

    const dAxis = pl.dipoleAxisZUp;
    const poleExtent =
      Math.abs(dAxis[0]) * pl.bounds.localHalfX +
      Math.abs(dAxis[1]) * pl.bounds.localHalfY +
      Math.abs(dAxis[2]) * pl.bounds.localHalfZ;
    const lift = Math.min(
      vol.halfExtentMm * 0.66,
      poleExtent + Math.max(10.5, (vol.halfExtentMm - poleExtent) * 0.36)
    );

    if (m.shape === 'ring' && m.orientation !== 'diametric') {
      const rOut = Math.max(4, m.sizeMm);
      const rIn = rOut * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
      const rMid = 0.5 * (rIn + rOut) * 1.12;
      const rBore = Math.max(2.6, rIn * 0.55);

      const nPos: [number, number, number] = [
        pl.centerZUp[0] + dAxis[0] * lift,
        pl.centerZUp[1] + dAxis[1] * lift,
        pl.centerZUp[2] + dAxis[2] * lift,
      ];
      const sPos: [number, number, number] = [
        pl.centerZUp[0] - dAxis[0] * lift,
        pl.centerZUp[1] - dAxis[1] * lift,
        pl.centerZUp[2] - dAxis[2] * lift,
      ];

      indicators.push({
        id: 'ring-outer-north',
        centerZUp: nPos,
        normalZUp: dAxis,
        radiusMm: rMid,
        spinSign: measureSpinAroundAxis(nPos[0], nPos[1], nPos[2], dAxis[0], dAxis[1], dAxis[2], rMid),
        poleKind: 'north',
      });
      indicators.push({
        id: 'ring-outer-south',
        centerZUp: sPos,
        normalZUp: dAxis,
        radiusMm: rMid,
        spinSign: measureSpinAroundAxis(sPos[0], sPos[1], sPos[2], dAxis[0], dAxis[1], dAxis[2], rMid),
        poleKind: 'south',
      });
      indicators.push({
        id: 'ring-bore-core',
        centerZUp: [pl.centerZUp[0], pl.centerZUp[1], pl.centerZUp[2]],
        normalZUp: dAxis,
        radiusMm: rBore,
        spinSign: measureSpinAroundAxis(
          pl.centerZUp[0],
          pl.centerZUp[1],
          pl.centerZUp[2],
          dAxis[0],
          dAxis[1],
          dAxis[2],
          rBore
        ),
        poleKind: 'bore',
      });
      return indicators;
    }

    const rRing = Math.max(
      7.5,
      Math.min(22.0, Math.max(pl.bounds.localHalfX, pl.bounds.localHalfY) * 1.25)
    );
    const nPos: [number, number, number] = [
      pl.centerZUp[0] + dAxis[0] * lift,
      pl.centerZUp[1] + dAxis[1] * lift,
      pl.centerZUp[2] + dAxis[2] * lift,
    ];
    const sPos: [number, number, number] = [
      pl.centerZUp[0] - dAxis[0] * lift,
      pl.centerZUp[1] - dAxis[1] * lift,
      pl.centerZUp[2] - dAxis[2] * lift,
    ];

    indicators.push({
      id: 'single-north',
      centerZUp: nPos,
      normalZUp: dAxis,
      radiusMm: rRing,
      spinSign: measureSpinAroundAxis(nPos[0], nPos[1], nPos[2], dAxis[0], dAxis[1], dAxis[2], rRing),
      poleKind: 'north',
    });
    indicators.push({
      id: 'single-south',
      centerZUp: sPos,
      normalZUp: dAxis,
      radiusMm: rRing,
      spinSign: measureSpinAroundAxis(sPos[0], sPos[1], sPos[2], dAxis[0], dAxis[1], dAxis[2], rRing),
      poleKind: 'south',
    });
    return indicators;
  }

  if (placements.length === 2) {
    for (let i = 0; i < 2; i++) {
      const pl = placements[i];
      const dAxis = pl.dipoleAxisZUp;
      const poleExtent =
        Math.abs(dAxis[0]) * pl.bounds.localHalfX +
        Math.abs(dAxis[1]) * pl.bounds.localHalfY +
        Math.abs(dAxis[2]) * pl.bounds.localHalfZ;
      const rRing = Math.max(6.2, Math.min(18.0, Math.max(pl.bounds.localHalfX, pl.bounds.localHalfY) * 1.15));

      const other = placements[1 - i];
      const outVecX = pl.centerZUp[0] - other.centerZUp[0];
      const outVecY = pl.centerZUp[1] - other.centerZUp[1];
      const outVecZ = pl.centerZUp[2] - other.centerZUp[2];
      const dotOut = outVecX * dAxis[0] + outVecY * dAxis[1] + outVecZ * dAxis[2];
      const isAxialPair =
        Math.abs(dotOut) > 0.6 * Math.max(1e-3, Math.hypot(outVecX, outVecY, outVecZ));

      if (isAxialPair) {
        const signOut = dotOut >= 0 ? 1 : -1;
        const liftOut = poleExtent + 8.5;
        const pos: [number, number, number] = [
          pl.centerZUp[0] + signOut * dAxis[0] * liftOut,
          pl.centerZUp[1] + signOut * dAxis[1] * liftOut,
          pl.centerZUp[2] + signOut * dAxis[2] * liftOut,
        ];
        indicators.push({
          id: `pair-outer-${i}`,
          centerZUp: pos,
          normalZUp: [0, 0, 1],
          radiusMm: rRing,
          spinSign: measureSpinAroundAxis(pos[0], pos[1], pos[2], 0, 0, 1, rRing),
          poleKind: signOut > 0 ? 'north' : 'south',
        });
      } else {
        const isVerticalSidePair = Math.abs(dAxis[2]) > 0.5;
        const signTop: 1 | -1 = isVerticalSidePair ? (dAxis[2] >= 0 ? 1 : -1) : 1;
        const outAxis: [number, number, number] = isVerticalSidePair
          ? [0, 0, 1]
          : dAxis;
        const posTop: [number, number, number] = [
          pl.centerZUp[0] + signTop * dAxis[0] * (poleExtent + 8.5),
          pl.centerZUp[1] + signTop * dAxis[1] * (poleExtent + 8.5),
          pl.centerZUp[2] + signTop * dAxis[2] * (poleExtent + 8.5),
        ];
        indicators.push({
          id: `pair-side-top-${i}`,
          centerZUp: posTop,
          normalZUp: outAxis,
          radiusMm: rRing,
          spinSign: measureSpinAroundAxis(
            posTop[0],
            posTop[1],
            posTop[2],
            outAxis[0],
            outAxis[1],
            outAxis[2],
            rRing
          ),
          poleKind: signTop > 0 ? 'north' : 'south',
        });
      }
    }
    return indicators;
  }

  let maxZ = 6;
  let minZ = -6;
  for (const pl of placements) {
    if (pl.ferroPlacement.zMaxW > maxZ) maxZ = pl.ferroPlacement.zMaxW;
    if (pl.ferroPlacement.zMinW < minZ) minZ = pl.ferroPlacement.zMinW;
  }
  const rGlobal = Math.min(28, Math.max(10, vol.halfExtentMm * 0.30));
  const topZ = Math.min(vol.halfExtentMm * 0.74, maxZ + 8.5);
  const botZ = Math.max(-vol.halfExtentMm * 0.74, minZ - 8.5);

  indicators.push({
    id: 'assembly-top',
    centerZUp: [0, 0, topZ],
    normalZUp: [0, 0, 1],
    radiusMm: rGlobal,
    spinSign: measureSpinAroundAxis(0, 0, topZ, 0, 0, 1, rGlobal),
    poleKind: 'north',
  });
  indicators.push({
    id: 'assembly-bottom',
    centerZUp: [0, 0, botZ],
    normalZUp: [0, 0, 1],
    radiusMm: rGlobal,
    spinSign: measureSpinAroundAxis(0, 0, botZ, 0, 0, 1, rGlobal),
    poleKind: 'south',
  });
  return indicators;
}

/**
 * Główna funkcja generująca układ domkniętych włókien prowadzących oraz pierścieni zwrotu N / S
 * w klatce pomiarowej X, Y, Z.
 */
export function buildPolarVortexSystemZUp(
  vol: PolarVortexVolumeZUp,
  options?: {
    twistModel?: VortexTwistModel;
    swirlKappa?: number;
    chiralitySign?: 1 | -1;
  }
): PolarVortexSystemZUp {
  const twistModel = options?.twistModel ?? 'chiral_hopfion';
  const swirlKappa = options?.swirlKappa ?? 1.05;
  const chiralitySign = options?.chiralitySign ?? 1;

  const seeds = buildVortexRibbonSeedsZUp(vol);
  const provisional: ProvisionalVortexCurveZUp[] = [];

  for (let i = 0; i < seeds.length; i++) {
    const phase = (i * 0.61803398875) % 1.0;
    const pr = traceProvisionalVortexCurveZUp(
      vol,
      seeds[i],
      twistModel,
      swirlKappa,
      chiralitySign,
      phase
    );
    if (pr) {
      provisional.push(pr);
    }
  }

  const curves = finalizeProvisionalVortexCurvesZUp(provisional, vol.placements);
  let closedLoopCount = 0;
  for (const c of curves) {
    if (c.closed) closedLoopCount++;
  }

  const filamentRadiusMm = Math.max(0.20, Math.min(0.36, vol.halfExtentMm * 0.0050));
  const ribbonMesh = buildCylindricalFilamentMeshZUp(curves, filamentRadiusMm, vol.halfExtentMm);
  const spinIndicators = detectPoleSpinIndicatorsZUp(vol, twistModel, swirlKappa, chiralitySign);

  return {
    curves,
    ribbonMesh,
    spinIndicators,
    closedLoopCount,
  };
}

/**
 * Próbkuje położenie (X, Y, Z), jednostkową styczną (Tx, Ty, Tz), polarność chi oraz odległość od metalu sdf
 * na włóknie obiegu N -> S dla dowolnego parametru uNorm (z gładkim przejściem przez obwód zamknięty k -> nextCurveIndex).
 * out8: [X, Y, Z, Tx, Ty, Tz, chi, sdf]
 */
export function sampleVortexRibbonCurveAtUInto(
  curve: SampledVortexRibbonCurveZUp,
  uNorm: number,
  out8: Float64Array,
  allCurves?: SampledVortexRibbonCurveZUp[]
): void {
  let activeCurve = curve;
  let u = uNorm;

  if (activeCurve.closed && allCurves && allCurves.length > 0 && (u < 0 || u > 1)) {
    let safety = 0;
    while (u < 0 && safety < 8) {
      u += 1.0;
      activeCurve = allCurves[activeCurve.prevCurveIndex] ?? activeCurve;
      safety++;
    }
    while (u > 1.0 && safety < 8) {
      u -= 1.0;
      activeCurve = allCurves[activeCurve.nextCurveIndex] ?? activeCurve;
      safety++;
    }
  }
  u = activeCurve.closed ? ((u % 1.0) + 1.0) % 1.0 : Math.max(0, Math.min(1, u));

  const n = activeCurve.pointCount;
  if (n === 0) {
    out8.fill(0);
    return;
  }
  if (n === 1 || activeCurve.totalLengthMm <= 1e-6) {
    out8[0] = activeCurve.points[0];
    out8[1] = activeCurve.points[1];
    out8[2] = activeCurve.points[2];
    out8[3] = activeCurve.tangents[0];
    out8[4] = activeCurve.tangents[1];
    out8[5] = activeCurve.tangents[2];
    out8[6] = activeCurve.polarityChi[0];
    out8[7] = activeCurve.solidSdf[0];
    return;
  }

  const targetLen = u * activeCurve.totalLengthMm;
  const cum = activeCurve.cumLengths;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= targetLen) lo = mid;
    else hi = mid;
  }

  const segLen = Math.max(1e-6, cum[hi] - cum[lo]);
  const t = Math.max(0, Math.min(1, (targetLen - cum[lo]) / segLen));
  const omt = 1 - t;
  const i0 = lo * 3;
  const i1 = hi * 3;

  out8[0] = activeCurve.points[i0] * omt + activeCurve.points[i1] * t;
  out8[1] = activeCurve.points[i0 + 1] * omt + activeCurve.points[i1 + 1] * t;
  out8[2] = activeCurve.points[i0 + 2] * omt + activeCurve.points[i1 + 2] * t;

  const tx = activeCurve.tangents[i0] * omt + activeCurve.tangents[i1] * t;
  const ty = activeCurve.tangents[i0 + 1] * omt + activeCurve.tangents[i1 + 1] * t;
  const tz = activeCurve.tangents[i0 + 2] * omt + activeCurve.tangents[i1 + 2] * t;
  const tL = Math.hypot(tx, ty, tz) || 1;
  out8[3] = tx / tL;
  out8[4] = ty / tL;
  out8[5] = tz / tL;
  out8[6] = activeCurve.polarityChi[lo] * omt + activeCurve.polarityChi[hi] * t;
  out8[7] = activeCurve.solidSdf[lo] * omt + activeCurve.solidSdf[hi] * t;
}

/**
 * Buduje uporządkowaną przestrzenną sieć igieł wektorowych 3D wokół magnesu (włącznie z otworem pierścienia)
 * dla trybu „Igły wektora”.
 */
export function sampleVortexVectorLattice3DZUp(
  vol: PolarVortexVolumeZUp,
  twistModel: VortexTwistModel,
  swirlKappa: number,
  chiralitySign: 1 | -1
): VortexVectorLattice3DZUp {
  const H = vol.halfExtentMm;
  const posList: number[] = [];
  const dirList: number[] = [];
  const chiList: number[] = [];
  const strList: number[] = [];
  const swirlList: number[] = [];

  const out6 = new Float64Array(6);
  const outPureB = new Float64Array(6);
  const refB = Math.max(25.0, vol.maxAirFieldGauss * 0.16);
  const minB = Math.max(1.0, vol.maxAirFieldGauss * 0.001);

  const tryPushLatticePoint = (X: number, Y: number, Z: number, minClearMm: number) => {
    if (
      !samplePolarVortexVelocityZUpInto(
        vol,
        X,
        Y,
        Z,
        twistModel,
        swirlKappa,
        chiralitySign,
        out6
      )
    ) {
      return;
    }
    if (out6[4] < minClearMm) return;
    if (out6[5] < minB) return;

    samplePolarVortexVelocityZUpInto(vol, X, Y, Z, 'meridional', 0, 1, outPureB);
    const dotBM =
      out6[0] * outPureB[0] + out6[1] * outPureB[1] + out6[2] * outPureB[2];
    const swirlComponent = Math.sqrt(Math.max(0, 1 - dotBM * dotBM));

    posList.push(X, Y, Z);
    dirList.push(out6[0], out6[1], out6[2]);
    chiList.push(out6[3]);
    strList.push(Math.min(1.0, Math.pow(out6[5] / refB, 0.32)));
    swirlList.push(swirlComponent);
  };

  const zLevels = 7;
  const ringCount = 3;
  const rMin = Math.max(4.5, H * 0.14);
  const rMax = H * 0.78;

  for (let iz = 0; iz < zLevels; iz++) {
    const zFrac = zLevels > 1 ? -0.76 + (1.52 * iz) / (zLevels - 1) : 0;
    const Z = zFrac * H;

    for (let ir = 0; ir < ringCount; ir++) {
      const tR = ringCount > 1 ? ir / (ringCount - 1) : 0;
      const r = rMin + (rMax - rMin) * Math.pow(tR, 1.05);
      const nAz = ir === 0 ? 8 : ir === 1 ? 12 : 16;
      const phiOff = (iz * 0.26 + ir * 0.39) % (2 * Math.PI);

      for (let k = 0; k < nAz; k++) {
        const phi = (2 * Math.PI * k) / nAz + phiOff;
        tryPushLatticePoint(r * Math.cos(phi), r * Math.sin(phi), Z, 2.2);
      }
    }
  }

  // Dodatkowe pierścienie igieł wewnątrz otworu centralnego pierścienia (ukazujące przeciwskrętny rdzeń!)
  for (const pl of vol.placements) {
    const m = pl.magnet;
    if (m.shape === 'ring' && m.orientation !== 'diametric') {
      const rOut = Math.max(4, m.sizeMm);
      const rIn = rOut * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
      if (rIn > 3.2) {
        const dAxis = pl.dipoleAxisZUp;
        const { u, v } = buildOrthonormalBasisZUp(dAxis[0], dAxis[1], dAxis[2]);
        const rBore = Math.max(1.6, rIn * 0.48);
        const hSpan = Math.min(H * 0.58, m.thicknessMm * 1.45 + 6.0);
        for (let iz = -2; iz <= 2; iz++) {
          const zAx = (iz / 2) * hSpan;
          for (let k = 0; k < 6; k++) {
            const phi = (2 * Math.PI * k) / 6 + iz * 0.32;
            const c = Math.cos(phi);
            const s = Math.sin(phi);
            tryPushLatticePoint(
              pl.centerZUp[0] + dAxis[0] * zAx + (u[0] * c + v[0] * s) * rBore,
              pl.centerZUp[1] + dAxis[1] * zAx + (u[1] * c + v[1] * s) * rBore,
              pl.centerZUp[2] + dAxis[2] * zAx + (u[2] * c + v[2] * s) * rBore,
              0.9
            );
          }
        }
      }
    }
  }

  return {
    positionsZUp: new Float32Array(posList),
    directionsZUp: new Float32Array(dirList),
    polarityChi: new Float32Array(chiList),
    fieldStrengthNorm: new Float32Array(strList),
    swirlRatio: new Float32Array(swirlList),
    count: chiList.length,
  };
}

/**
 * Próbkuje położenie (X, Y, Z), jednostkową styczną (Tx, Ty, Tz) oraz opcjonalnie barwę (R, G, B)
 * na zamkniętej krzywej dwuwiru dla dowolnego parametru uNorm (automatyczne zawijanie okresowe przez obwód!).
 * out6: [X, Y, Z, Tx, Ty, Tz]
 */
export function sampleConjugateCurveAtUInto(
  curve: ConjugateDirectedCurveZUp,
  uNorm: number,
  out6: Float64Array,
  allCurves?: ConjugateDirectedCurveZUp[],
  outRgb3?: Float32Array
): void {
  let activeCurve = curve;
  let u = uNorm;

  if (allCurves && allCurves.length > 0 && (!Number.isFinite(u) || u < 0 || u > 1)) {
    let safety = 0;
    while (u < 0 && safety < 8) {
      u += 1.0;
      activeCurve = allCurves[activeCurve.prevCurveIndex] ?? activeCurve;
      safety++;
    }
    while (u > 1.0 && safety < 8) {
      u -= 1.0;
      activeCurve = allCurves[activeCurve.nextCurveIndex] ?? activeCurve;
      safety++;
    }
  }
  u = ((u % 1.0) + 1.0) % 1.0;

  const n = activeCurve.pointCount;
  if (n === 0) {
    out6.fill(0);
    if (outRgb3) {
      outRgb3[0] = 1;
      outRgb3[1] = 1;
      outRgb3[2] = 1;
    }
    return;
  }
  if (n === 1 || activeCurve.totalLengthMm <= 1e-6) {
    out6[0] = activeCurve.points[0];
    out6[1] = activeCurve.points[1];
    out6[2] = activeCurve.points[2];
    out6[3] = activeCurve.tangents[0];
    out6[4] = activeCurve.tangents[1];
    out6[5] = activeCurve.tangents[2];
    if (outRgb3) {
      outRgb3[0] = activeCurve.colorsRgb[0];
      outRgb3[1] = activeCurve.colorsRgb[1];
      outRgb3[2] = activeCurve.colorsRgb[2];
    }
    return;
  }

  const targetLen = u * activeCurve.totalLengthMm;
  const cum = activeCurve.cumLengths;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= targetLen) lo = mid;
    else hi = mid;
  }

  const segLen = Math.max(1e-6, cum[hi] - cum[lo]);
  const t = Math.max(0, Math.min(1, (targetLen - cum[lo]) / segLen));
  const omt = 1 - t;
  const i0 = lo * 3;
  const i1 = hi * 3;

  out6[0] = activeCurve.points[i0] * omt + activeCurve.points[i1] * t;
  out6[1] = activeCurve.points[i0 + 1] * omt + activeCurve.points[i1 + 1] * t;
  out6[2] = activeCurve.points[i0 + 2] * omt + activeCurve.points[i1 + 2] * t;

  const tx = activeCurve.tangents[i0] * omt + activeCurve.tangents[i1] * t;
  const ty = activeCurve.tangents[i0 + 1] * omt + activeCurve.tangents[i1 + 1] * t;
  const tz = activeCurve.tangents[i0 + 2] * omt + activeCurve.tangents[i1 + 2] * t;
  const tL = Math.hypot(tx, ty, tz) || 1;
  out6[3] = tx / tL;
  out6[4] = ty / tL;
  out6[5] = tz / tL;

  if (outRgb3) {
    outRgb3[0] = activeCurve.colorsRgb[i0] * omt + activeCurve.colorsRgb[i1] * t;
    outRgb3[1] = activeCurve.colorsRgb[i0 + 1] * omt + activeCurve.colorsRgb[i1 + 1] * t;
    outRgb3[2] = activeCurve.colorsRgb[i0 + 2] * omt + activeCurve.colorsRgb[i1 + 2] * t;
  }
}

const _shellCenterTmp6 = new Float64Array(6);
const _shellPrevTmp6 = new Float64Array(6);
const _shellNextTmp6 = new Float64Array(6);

function evalConjugateShellDisplacedPointInto(
  curve: ConjugateDirectedCurveZUp,
  uRaw: number,
  allCurves: ConjugateDirectedCurveZUp[],
  effDelta: number,
  boundLim: number,
  outPos3: Float64Array,
  sampleBuf6: Float64Array,
  outRgb3?: Float32Array
): void {
  sampleConjugateCurveAtUInto(curve, uRaw, sampleBuf6, allCurves, outRgb3);
  const uWrapped = ((uRaw % 1.0) + 1.0) % 1.0;
  // Obwiednia zeruje się gładko w u = 0 i u = 1 (gardziel punktu zerowego / płaszczyzna bezwładności),
  // dzięki czemu wszystkie zagnieżdżone powłoki objętościowe płynnie zbiegają się w oku leja bez uskoku C^1!
  const env = Math.sin(Math.PI * uWrapped);
  const scale = 1.0 + effDelta * env;
  const cx = curve.anchorCenter[0];
  const cy = curve.anchorCenter[1];
  const cz = curve.anchorCenter[2];

  let px = cx + (sampleBuf6[0] - cx) * scale;
  let py = cy + (sampleBuf6[1] - cy) * scale;
  let pz = cz + (sampleBuf6[2] - cz) * scale;

  const maxC = Math.max(Math.abs(px), Math.abs(py), Math.abs(pz));
  if (maxC > boundLim && maxC > 1e-6) {
    const sc = boundLim / maxC;
    px *= sc;
    py *= sc;
    pz *= sc;
  }
  outPos3[0] = px;
  outPos3[1] = py;
  outPos3[2] = pz;
}

const _shellPosPrev3 = new Float64Array(3);
const _shellPosMid3 = new Float64Array(3);
const _shellPosNext3 = new Float64Array(3);

/**
 * Bezalokacyjny próbnik zagnieżdżonej powłoki objętościowej dwuwiru sprzężonego Wheelera.
 * Rozwarstwia zamknięte pętle leja hiperboloidalnego i płaszcza toroidalnego w głąb przestrzeni 3D
 * z zachowaniem dokładnego zwrotu stycznej (centralna różnica na powłoce) i zbieżności w oku punktu zerowego.
 * out6: [X, Y, Z, Tx, Ty, Tz]
 */
export function sampleConjugateVolumetricShellAtUInto(
  curve: ConjugateDirectedCurveZUp,
  uRaw: number,
  shellDelta: number,
  halfExtentMm: number,
  allCurves: ConjugateDirectedCurveZUp[],
  out6: Float64Array,
  outRgb3?: Float32Array
): void {
  const effDelta =
    curve.family === 'coupling_core' ? shellDelta * 0.25 : shellDelta;

  if (Math.abs(effDelta) < 1e-4) {
    sampleConjugateCurveAtUInto(curve, uRaw, out6, allCurves, outRgb3);
    return;
  }

  const boundLim = halfExtentMm * 0.90;
  const eps = 0.0045;
  evalConjugateShellDisplacedPointInto(
    curve,
    uRaw,
    allCurves,
    effDelta,
    boundLim,
    _shellPosMid3,
    _shellCenterTmp6,
    outRgb3
  );
  evalConjugateShellDisplacedPointInto(
    curve,
    uRaw - eps,
    allCurves,
    effDelta,
    boundLim,
    _shellPosPrev3,
    _shellPrevTmp6
  );
  evalConjugateShellDisplacedPointInto(
    curve,
    uRaw + eps,
    allCurves,
    effDelta,
    boundLim,
    _shellPosNext3,
    _shellNextTmp6
  );

  out6[0] = _shellPosMid3[0];
  out6[1] = _shellPosMid3[1];
  out6[2] = _shellPosMid3[2];

  const tx = _shellPosNext3[0] - _shellPosPrev3[0];
  const ty = _shellPosNext3[1] - _shellPosPrev3[1];
  const tz = _shellPosNext3[2] - _shellPosPrev3[2];
  const tL = Math.hypot(tx, ty, tz);
  if (tL > 1e-6) {
    out6[3] = tx / tL;
    out6[4] = ty / tL;
    out6[5] = tz / tL;
  } else {
    out6[3] = _shellCenterTmp6[3];
    out6[4] = _shellCenterTmp6[4];
    out6[5] = _shellCenterTmp6[5];
  }
}

/**
 * Ewaluacja zamkniętej, okresowej krzywej B-sklejanej 3. stopnia (gwarantowana ciągłość C^2 na całym obwodzie,
 * włącznie z punktem domknięcia u = 0 === 1, oraz ścisłe zawieranie w otoczce wypukłej węzłów kontrolnych).
 */
function evalPeriodicCubicBSpline2D(
  ctrlR: readonly number[],
  ctrlZ: readonly number[],
  u01: number,
  outRZ: [number, number]
): void {
  const m = ctrlR.length;
  const uWrapped = ((u01 % 1.0) + 1.0) % 1.0;
  const scaled = uWrapped * m;
  const seg = Math.floor(scaled) % m;
  const t = scaled - Math.floor(scaled);
  const t2 = t * t;
  const t3 = t2 * t;
  const omt = 1 - t;

  const b0 = (omt * omt * omt) / 6.0;
  const b1 = (3.0 * t3 - 6.0 * t2 + 4.0) / 6.0;
  const b2 = (-3.0 * t3 + 3.0 * t2 + 3.0 * t + 1.0) / 6.0;
  const b3 = t3 / 6.0;

  const i0 = (seg + m - 1) % m;
  const i1 = seg;
  const i2 = (seg + 1) % m;
  const i3 = (seg + 2) % m;

  outRZ[0] = b0 * ctrlR[i0] + b1 * ctrlR[i1] + b2 * ctrlR[i2] + b3 * ctrlR[i3];
  outRZ[1] = b0 * ctrlZ[i0] + b1 * ctrlZ[i1] + b2 * ctrlZ[i2] + b3 * ctrlZ[i3];
}

function evalPeriodicCubicBSpline3D(
  ctrlPts: ReadonlyArray<[number, number, number]>,
  u01: number,
  outXYZ: [number, number, number]
): void {
  const m = ctrlPts.length;
  const uWrapped = ((u01 % 1.0) + 1.0) % 1.0;
  const scaled = uWrapped * m;
  const seg = Math.floor(scaled) % m;
  const t = scaled - Math.floor(scaled);
  const t2 = t * t;
  const t3 = t2 * t;
  const omt = 1 - t;

  const b0 = (omt * omt * omt) / 6.0;
  const b1 = (3.0 * t3 - 6.0 * t2 + 4.0) / 6.0;
  const b2 = (-3.0 * t3 + 3.0 * t2 + 3.0 * t + 1.0) / 6.0;
  const b3 = t3 / 6.0;

  const p0 = ctrlPts[(seg + m - 1) % m];
  const p1 = ctrlPts[seg];
  const p2 = ctrlPts[(seg + 1) % m];
  const p3 = ctrlPts[(seg + 2) % m];

  outXYZ[0] = b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0];
  outXYZ[1] = b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1];
  outXYZ[2] = b0 * p0[2] + b1 * p1[2] + b2 * p2[2] + b3 * p3[2];
}

/**
 * Ciągłe, okresowe barwienie czerwono-niebieskie wzdłuż zamkniętej pętli biegunowej:
 *   - zNorm > 0 (strefa bieguna północnego): żywa czerwień (szkarłat / karmin),
 *   - zNorm ≈ 0 (pas równikowy prądu krawędziowego i punkt zerowy): gładkie przejście czerwieni w błękit,
 *   - zNorm < 0 (strefa bieguna południowego): żywy błękit i kobalt.
 */
function evalConjugateAxialColorInto(
  family: ConjugateLoopFamilyId,
  zNorm: number,
  u01: number,
  outRgb: [number, number, number]
): void {
  const u = ((u01 % 1.0) + 1.0) % 1.0;
  const ang = 2.0 * Math.PI * u;
  // Gładka faza barwy oparta o rzeczywiste położenie osiowe wzdłuż osi dipola (+N czerwony -> 0 przejście -> -S niebieski)
  const wSouth = 0.5 - 0.5 * Math.tanh(zNorm * 1.55);
  const outerLift = 0.5 - 0.5 * Math.cos(ang); // lekko jaśniejsze na zewnętrznym płaszczu niż głęboko w rdzeniu
  const isFunnel = family === 'polar_funnel';

  const northR = isFunnel ? 0.99 : 0.94;
  const northG = isFunnel ? 0.21 : 0.15;
  const northB = isFunnel ? 0.28 : 0.22;

  const southR = isFunnel ? 0.20 : 0.14;
  const southG = isFunnel ? 0.54 : 0.44;
  const southB = isFunnel ? 1.00 : 0.96;

  outRgb[0] = Math.min(1.0, northR * (1 - wSouth) + southR * wSouth + 0.04 * outerLift);
  outRgb[1] = Math.min(1.0, northG * (1 - wSouth) + southG * wSouth + 0.08 * outerLift);
  outRgb[2] = Math.min(1.0, northB * (1 - wSouth) + southB * wSouth + 0.04 * outerLift);
}

function evalConjugateLoopPhaseColorInto(
  family: ConjugateLoopFamilyId,
  hemisphere: ConjugateHemisphereId,
  u01: number,
  outRgb: [number, number, number]
): void {
  const u = ((u01 % 1.0) + 1.0) % 1.0;
  const ang = 2.0 * Math.PI * u;
  if (family === 'coupling_core' || hemisphere === 'shared') {
    const zPseudo = Math.sin(ang) * 1.4;
    evalConjugateAxialColorInto(family, zPseudo, u, outRgb);
    return;
  }
  const zSign = hemisphere === 'north' ? 1.35 : -1.35;
  evalConjugateAxialColorInto(family, zSign, u, outRgb);
}

/**
 * Finalizuje grupę N symetrycznych zwojów zamkniętego obwodu hipotrochoidalnego,
 * wyznaczając dokładne styczne okresowe C^2 przez złącza k -> nextK bez żadnego uskoku!
 */
function finalizeClosedConjugateLobeGroup(
  family: ConjugateLoopFamilyId,
  hemisphere: ConjugateHemisphereId,
  rawLobesCoords: number[][],
  rawLobesColors: number[][],
  stepMSigned: number,
  targetAllCurves: ConjugateDirectedCurveZUp[],
  targetSubsetCurves: ConjugateDirectedCurveZUp[],
  phaseSeedStart: number,
  anchorCenter: [number, number, number]
): number {
  const N = rawLobesCoords.length;
  if (N === 0) return phaseSeedStart;

  const baseIdx = targetAllCurves.length;
  const provisional: ConjugateDirectedCurveZUp[] = [];
  let pSeed = phaseSeedStart;

  for (let k = 0; k < N; k++) {
    const coords = rawLobesCoords[k];
    const cols = rawLobesColors[k];
    const n = Math.floor(coords.length / 3);
    const points = new Float32Array(coords);
    const colorsRgb = new Float32Array(cols);
    const tangents = new Float32Array(n * 3);
    const cumLengths = new Float32Array(n);

    let totalLen = 0;
    cumLengths[0] = 0;
    for (let i = 1; i < n; i++) {
      totalLen += Math.hypot(
        points[i * 3] - points[(i - 1) * 3],
        points[i * 3 + 1] - points[(i - 1) * 3 + 1],
        points[i * 3 + 2] - points[(i - 1) * 3 + 2]
      );
      cumLengths[i] = totalLen;
    }

    const kNext = (((k + stepMSigned) % N) + N) % N;
    const kPrev = (((k - stepMSigned) % N) + N) % N;

    provisional.push({
      family,
      hemisphere,
      points,
      tangents,
      colorsRgb,
      cumLengths,
      pointCount: n,
      totalLengthMm: Math.max(1e-3, totalLen),
      phaseOffset: ((pSeed++ * 0.61803398875) % 1.0),
      closed: true,
      nextCurveIndex: baseIdx + kNext,
      prevCurveIndex: baseIdx + kPrev,
      anchorCenter,
    });
  }

  // Wyznacz okresowe styczne centralne z uwzględnieniem sąsiednich zwojów kPrev (węzeł n-2) i kNext (węzeł 1),
  // ponieważ węzeł (n-1) zwoju k pokrywa się z węzłem 0 zwoju kNext!
  for (let k = 0; k < N; k++) {
    const cur = provisional[k];
    const prevCurve = provisional[(cur.prevCurveIndex - baseIdx + N) % N];
    const nextCurve = provisional[(cur.nextCurveIndex - baseIdx + N) % N];
    const n = cur.pointCount;

    for (let i = 0; i < n; i++) {
      let prevX: number;
      let prevY: number;
      let prevZ: number;
      if (i === 0) {
        const ip = Math.max(0, prevCurve.pointCount - 2) * 3;
        prevX = prevCurve.points[ip];
        prevY = prevCurve.points[ip + 1];
        prevZ = prevCurve.points[ip + 2];
      } else {
        const ip = (i - 1) * 3;
        prevX = cur.points[ip];
        prevY = cur.points[ip + 1];
        prevZ = cur.points[ip + 2];
      }

      let nextX: number;
      let nextY: number;
      let nextZ: number;
      if (i === n - 1) {
        const inx = Math.min(nextCurve.pointCount - 1, 1) * 3;
        nextX = nextCurve.points[inx];
        nextY = nextCurve.points[inx + 1];
        nextZ = nextCurve.points[inx + 2];
      } else {
        const inx = (i + 1) * 3;
        nextX = cur.points[inx];
        nextY = cur.points[inx + 1];
        nextZ = cur.points[inx + 2];
      }

      const tx = nextX - prevX;
      const ty = nextY - prevY;
      const tz = nextZ - prevZ;
      const tL = Math.hypot(tx, ty, tz) || 1;
      cur.tangents[i * 3] = tx / tL;
      cur.tangents[i * 3 + 1] = ty / tL;
      cur.tangents[i * 3 + 2] = tz / tL;
    }

    targetAllCurves.push(cur);
    targetSubsetCurves.push(cur);
  }

  return pSeed;
}

/**
 * Buduje gładkie, w 100% zamknięte cylindryczne rurki 3D bez zwężanych ślepych końców!
 * Każde włókno ma pełny przekrój na całym zamkniętym obwodzie (endTaper === 1.0).
 */
function buildClosedConjugateFilamentMeshZUp(
  curves: ConjugateDirectedCurveZUp[],
  radiusMm: number,
  halfExtentMm: number
): AnimatedRibbonMeshDataZUp {
  const RADIAL_SIDES = 7;
  let totalRings = 0;
  let totalQuads = 0;
  for (const c of curves) {
    totalRings += c.pointCount;
    totalQuads += Math.max(0, c.pointCount - 1) * RADIAL_SIDES;
  }

  const vertexCount = totalRings * RADIAL_SIDES;
  const triangleCount = totalQuads * 2;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const colors = new Float32Array(vertexCount * 3);
  const arcU = new Float32Array(vertexCount);
  const phaseOffsets = new Float32Array(vertexCount);
  const indices = new Uint32Array(triangleCount * 3);

  const cosTab = new Float32Array(RADIAL_SIDES);
  const sinTab = new Float32Array(RADIAL_SIDES);
  for (let s = 0; s < RADIAL_SIDES; s++) {
    const ang = (2 * Math.PI * s) / RADIAL_SIDES;
    cosTab[s] = Math.cos(ang);
    sinTab[s] = Math.sin(ang);
  }

  let vCursor = 0;
  let iCursor = 0;

  for (const curve of curves) {
    const n = curve.pointCount;
    if (n < 2) continue;
    const pts = curve.points;
    const tans = curve.tangents;
    const cols = curve.colorsRgb;
    const basis0 = buildOrthonormalBasisZUp(tans[0], tans[1], tans[2]);
    let nx = basis0.u[0];
    let ny = basis0.u[1];
    let nz = basis0.u[2];
    const baseRingVertex = vCursor;

    for (let i = 0; i < n; i++) {
      const tx = tans[i * 3];
      const ty = tans[i * 3 + 1];
      const tz = tans[i * 3 + 2];

      if (i > 0) {
        const nDotT = nx * tx + ny * ty + nz * tz;
        nx -= nDotT * tx;
        ny -= nDotT * ty;
        nz -= nDotT * tz;
        const nL = Math.hypot(nx, ny, nz);
        if (nL > 1e-6) {
          nx /= nL;
          ny /= nL;
          nz /= nL;
        }
      }

      let bx = ty * nz - tz * ny;
      let by = tz * nx - tx * nz;
      let bz = tx * ny - ty * nx;
      const bL = Math.hypot(bx, by, bz) || 1;
      bx /= bL;
      by /= bL;
      bz /= bL;

      const px = pts[i * 3];
      const py = pts[i * 3 + 1];
      const pz = pts[i * 3 + 2];

      const uNorm = curve.cumLengths[i] / Math.max(1e-3, curve.totalLengthMm);
      const maxC = Math.max(Math.abs(px), Math.abs(py), Math.abs(pz));
      const cageFade = 1.0 - smoothstep01(halfExtentMm * 0.88, halfExtentMm * 0.97, maxC);
      const rLocal = radiusMm * Math.max(0.25, cageFade);

      const cR = cols[i * 3];
      const cG = cols[i * 3 + 1];
      const cB = cols[i * 3 + 2];

      for (let s = 0; s < RADIAL_SIDES; s++) {
        const c = cosTab[s];
        const sn = sinTab[s];
        const rnx = nx * c + bx * sn;
        const rny = ny * c + by * sn;
        const rnz = nz * c + bz * sn;

        const v3 = (vCursor + s) * 3;
        positions[v3] = px + rnx * rLocal;
        positions[v3 + 1] = py + rny * rLocal;
        positions[v3 + 2] = pz + rnz * rLocal;

        normals[v3] = rnx;
        normals[v3 + 1] = rny;
        normals[v3 + 2] = rnz;

        colors[v3] = cR;
        colors[v3 + 1] = cG;
        colors[v3 + 2] = cB;

        arcU[vCursor + s] = uNorm;
        phaseOffsets[vCursor + s] = curve.phaseOffset;
      }

      vCursor += RADIAL_SIDES;
    }

    for (let i = 0; i < n - 1; i++) {
      const r0 = baseRingVertex + i * RADIAL_SIDES;
      const r1 = r0 + RADIAL_SIDES;
      for (let s = 0; s < RADIAL_SIDES; s++) {
        const nextS = (s + 1) % RADIAL_SIDES;
        const a = r0 + s;
        const b = r0 + nextS;
        const c = r1 + nextS;
        const d = r1 + s;

        indices[iCursor++] = a;
        indices[iCursor++] = c;
        indices[iCursor++] = b;

        indices[iCursor++] = a;
        indices[iCursor++] = d;
        indices[iCursor++] = c;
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
    vertexCount,
    triangleCount,
  };
}

interface ConjugatePortalFrameZUp {
  placementIndex: number;
  center: [number, number, number];
  mAxis: [number, number, number];
  uAxis: [number, number, number];
  vAxis: [number, number, number];
  poleHalfLenMm: number;
  ruMm: number;
  rvMm: number;
  rBoreMm: number;
  isRectangularPole: boolean;
  isHorseshoeLeg: boolean;
  horseshoePoleSign?: 1 | -1;
  horseshoeArchCenter?: [number, number, number];
  horseshoePartnerCenter?: [number, number, number];
}

function extractConjugatePortalFramesZUp(
  placements: CenteredMagnetPlacementZUp[]
): ConjugatePortalFrameZUp[] {
  const frames: ConjugatePortalFrameZUp[] = [];

  for (let pIdx = 0; pIdx < placements.length; pIdx++) {
    const pl = placements[pIdx];
    const m = pl.magnet;
    const cosY = Math.cos(pl.yawRadZUp);
    const sinY = Math.sin(pl.yawRadZUp);
    const rotYaw = (lx: number, ly: number, lz: number): [number, number, number] => [
      lx * cosY - ly * sinY,
      lx * sinY + ly * cosY,
      lz,
    ];

    if (m.shape === 'horseshoe') {
      const dHalfSep = Math.max(6, m.sizeMm);
      const wHalf = Math.max(2, m.thicknessMm * 0.55);
      const legHalf = Math.max(12, dHalfSep * 1.15) * 0.5;
      const pSign = m.polaritySign >= 0 ? 1 : -1;

      const legCentersWorld: Array<[number, number, number]> = [];
      const legConfigs: Array<{
        legSide: 1 | -1;
        poleKindSign: 1 | -1;
        outDirLocal: [number, number, number];
        uLocal: [number, number, number];
        vLocal: [number, number, number];
        archLocal: [number, number, number];
      }> = [];

      for (const legSide of [1, -1] as const) {
        const poleKindSign = (legSide * pSign) as 1 | -1;
        let legCenterLocal: [number, number, number];
        let outDirLocal: [number, number, number];
        let uLocal: [number, number, number];
        let vLocal: [number, number, number];
        let archLocal: [number, number, number];

        if (m.orientation === 'sideways') {
          legCenterLocal = [0, legSide * dHalfSep, 0];
          outDirLocal = [1, 0, 0];
          uLocal = [0, 1, 0];
          vLocal = [0, 0, 1];
          archLocal = [-legHalf - dHalfSep * 0.75, 0, 0];
        } else if (m.orientation === 'diametric') {
          legCenterLocal = [legSide * dHalfSep, 0, 0];
          outDirLocal = [0, 1, 0];
          uLocal = [1, 0, 0];
          vLocal = [0, 0, 1];
          archLocal = [0, -legHalf - dHalfSep * 0.75, 0];
        } else {
          legCenterLocal = [legSide * dHalfSep, 0, 0];
          outDirLocal = [0, 0, 1];
          uLocal = [1, 0, 0];
          vLocal = [0, 1, 0];
          archLocal = [0, 0, -legHalf - dHalfSep * 0.75];
        }

        const cOff = rotYaw(legCenterLocal[0], legCenterLocal[1], legCenterLocal[2]);
        legCentersWorld.push([
          pl.centerZUp[0] + cOff[0],
          pl.centerZUp[1] + cOff[1],
          pl.centerZUp[2] + cOff[2],
        ]);
        legConfigs.push({
          legSide,
          poleKindSign,
          outDirLocal,
          uLocal,
          vLocal,
          archLocal,
        });
      }

      for (let li = 0; li < 2; li++) {
        const cfg = legConfigs[li];
        const aOff = rotYaw(cfg.archLocal[0], cfg.archLocal[1], cfg.archLocal[2]);
        frames.push({
          placementIndex: pIdx,
          center: legCentersWorld[li],
          mAxis: rotYaw(cfg.outDirLocal[0], cfg.outDirLocal[1], cfg.outDirLocal[2]),
          uAxis: rotYaw(cfg.uLocal[0], cfg.uLocal[1], cfg.uLocal[2]),
          vAxis: rotYaw(cfg.vLocal[0], cfg.vLocal[1], cfg.vLocal[2]),
          poleHalfLenMm: legHalf,
          ruMm: wHalf,
          rvMm: wHalf,
          rBoreMm: 0,
          isRectangularPole: true,
          isHorseshoeLeg: true,
          horseshoePoleSign: cfg.poleKindSign,
          horseshoeArchCenter: [
            pl.centerZUp[0] + aOff[0],
            pl.centerZUp[1] + aOff[1],
            pl.centerZUp[2] + aOff[2],
          ],
          horseshoePartnerCenter: legCentersWorld[1 - li],
        });
      }
      continue;
    }

    const mAxis = pl.dipoleAxisZUp;
    const basis = buildOrthonormalBasisZUp(mAxis[0], mAxis[1], mAxis[2]);

    if (m.shape === 'ring' || m.shape === 'cylinder') {
      const rOut = Math.max(m.shape === 'ring' ? 4 : 2, m.sizeMm);
      const rIn =
        m.shape === 'ring' ? rOut * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5)) : 0;
      const L = Math.max(2, m.thicknessMm);
      if (m.orientation === 'diametric') {
        frames.push({
          placementIndex: pIdx,
          center: pl.centerZUp,
          mAxis,
          uAxis: basis.u,
          vAxis: basis.v,
          poleHalfLenMm: rOut,
          ruMm: rOut * 0.85,
          rvMm: L,
          rBoreMm: 0,
          isRectangularPole: false,
          isHorseshoeLeg: false,
        });
      } else {
        frames.push({
          placementIndex: pIdx,
          center: pl.centerZUp,
          mAxis,
          uAxis: basis.u,
          vAxis: basis.v,
          poleHalfLenMm: L,
          ruMm: rOut,
          rvMm: rOut,
          rBoreMm: rIn,
          isRectangularPole: false,
          isHorseshoeLeg: false,
        });
      }
      continue;
    }

    if (m.shape === 'sphere') {
      const R = Math.max(2, m.sizeMm);
      frames.push({
        placementIndex: pIdx,
        center: pl.centerZUp,
        mAxis,
        uAxis: basis.u,
        vAxis: basis.v,
        poleHalfLenMm: R * 0.86,
        ruMm: R * 0.88,
        rvMm: R * 0.88,
        rBoreMm: 0,
        isRectangularPole: false,
        isHorseshoeLeg: false,
      });
      continue;
    }

    // Kostka lub prostopadłościan (również pochylony o 45° na krawędzi — wyrównujemy osie uAxis i vAxis z krawędziami lica!)
    const a = m.shape === 'cube' ? Math.max(3, m.sizeMm) : Math.max(0.5, m.sizeMm);
    const b = m.shape === 'cube' ? a : Math.max(0.4, m.thicknessMm);
    const c =
      m.shape === 'cube'
        ? a
        : m.heightMm !== undefined
          ? Math.max(0.4, m.heightMm)
          : Math.max(2.5, m.thicknessMm * 0.9);

    let poleHalf = c;
    let ru = a;
    let rv = b;
    let uLocal: [number, number, number] = [1, 0, 0];
    let vLocal: [number, number, number] = [0, 1, 0];

    if (m.orientation === 'sideways') {
      poleHalf = a;
      ru = b;
      rv = c;
      uLocal = [0, 1, 0];
      vLocal = [0, 0, 1];
    } else if (m.orientation === 'diametric') {
      poleHalf = b;
      ru = a;
      rv = c;
      uLocal = [1, 0, 0];
      vLocal = [0, 0, 1];
    }

    if (m.edgeOn) {
      const s45 = Math.SQRT1_2;
      const tiltVec = (v3: [number, number, number]): [number, number, number] =>
        m.orientation === 'diametric'
          ? [v3[0] * s45 - v3[2] * s45, v3[1], v3[0] * s45 + v3[2] * s45]
          : [v3[0], v3[1] * s45 - v3[2] * s45, v3[1] * s45 + v3[2] * s45];
      uLocal = tiltVec(uLocal);
      vLocal = tiltVec(vLocal);
    }

    let uWorld = rotYaw(uLocal[0], uLocal[1], uLocal[2]);
    const uDotM = uWorld[0] * mAxis[0] + uWorld[1] * mAxis[1] + uWorld[2] * mAxis[2];
    uWorld = [
      uWorld[0] - uDotM * mAxis[0],
      uWorld[1] - uDotM * mAxis[1],
      uWorld[2] - uDotM * mAxis[2],
    ];
    const uLen = Math.hypot(uWorld[0], uWorld[1], uWorld[2]);
    const finalU: [number, number, number] =
      uLen > 1e-4 ? [uWorld[0] / uLen, uWorld[1] / uLen, uWorld[2] / uLen] : basis.u;
    const finalV: [number, number, number] = [
      mAxis[1] * finalU[2] - mAxis[2] * finalU[1],
      mAxis[2] * finalU[0] - mAxis[0] * finalU[2],
      mAxis[0] * finalU[1] - mAxis[1] * finalU[0],
    ];

    frames.push({
      placementIndex: pIdx,
      center: pl.centerZUp,
      mAxis,
      uAxis: finalU,
      vAxis: finalV,
      poleHalfLenMm: poleHalf,
      ruMm: Math.max(2.2, ru),
      rvMm: Math.max(2.2, rv),
      rBoreMm: 0,
      isRectangularPole: true,
      isHorseshoeLeg: false,
    });
  }

  return frames;
}

/**
 * Buduje w 100% zamknięty, ciągły przestrzennie sprzężony układ dwuwirowy (hipotrochoida toroidalno-hiperboloidalna 3D)
 * wokół nieruchomego magnesu lub wielomagnesowego układu w klatce X, Y, Z — BEZ żadnych płaskich tafli 2D
 * i BEZ żadnych urwanych w przestrzeni drutów:
 *   1. Pętle leja biegunowego (Cell 1): wyrzut odśrodkowy z obrzeża bieguna -> korona kielicha ->
 *      stromy lej hiperboloidalny zasysający w centralnym oku bieguna prosto do punktu zerowego.
 *   2. Pętle płaszcza i przewężenia (Cell 2): rozrzut odśrodkowy z krawędzi bieguna -> szeroki łuk toroidalny ->
 *      odbicie nad przestrzennym przewężeniem równowagi i dośrodkowy spływ ku punktowi zerowemu.
 *   3. Przeciwskrętne wrzeciono otworu centralnego (dla pierścienia) oraz zamknięte mosty sprzężenia (dla podkowy i par N–S).
 */
export function buildConjugateDoubleVortexSystemZUp(
  vol: PolarVortexVolumeZUp,
  options?: {
    twistModel?: VortexTwistModel;
    swirlKappa?: number;
    chiralitySign?: 1 | -1;
  }
): ConjugateDoubleVortexSystemZUp {
  const twistModel = options?.twistModel ?? 'counter_polar';
  const swirlKappa = options?.swirlKappa ?? 1.05;
  const chiralitySign = options?.chiralitySign ?? 1;

  const H = vol.halfExtentMm;
  const boundLim = H * 0.90;
  const frames = extractConjugatePortalFramesZUp(vol.placements);

  const allCurves: ConjugateDirectedCurveZUp[] = [];
  const northFunnelCurves: ConjugateDirectedCurveZUp[] = [];
  const southFunnelCurves: ConjugateDirectedCurveZUp[] = [];
  const northWaistCurves: ConjugateDirectedCurveZUp[] = [];
  const southWaistCurves: ConjugateDirectedCurveZUp[] = [];
  const couplingCoreCurves: ConjugateDirectedCurveZUp[] = [];
  const fulcrumPointsZUp: Array<[number, number, number]> = [];

  const hasTwist = twistModel !== 'meridional' && swirlKappa > 1e-4;
  const nFrames = Math.max(1, frames.length);
  const isDenseArray = nFrames >= 4;

  // Liczba symetrycznych zwojów na każdy biegun: dla 1 bryły 14 zwojów leja + 14 zwojów płaszcza na biegun
  // tworzy w widoku +Z Góra dokładną 28-ramienną siatkę hipotrochoidalną z czystym, ciemnym okiem leja w środku!
  const nLobesPerCell = nFrames === 1 ? 14 : nFrames <= 3 ? 9 : Math.max(3, Math.round(24 / nFrames));
  const samplesPerClosedLobe = isDenseArray ? 60 : 88;

  // Liczba sektorów nawinięcia spiralnego na pełny obieg poloidalny:
  // dla domyślnego swirlKappa = 1.05 daje pełny obrót złotego spinu (~334° przy 14 zwojach, NWD(13,14)=1)
  // zamiast prostoliniowych cięciw południkowych, bez blokowania wielozwojowej helisy przy wyższym swirlKappa!
  const rawStepM = hasTwist
    ? Math.max(1, Math.round(nLobesPerCell * swirlKappa * 0.885))
    : 0;
  const stepM =
    hasTwist && nLobesPerCell > 2 && rawStepM % nLobesPerCell === 0
      ? rawStepM + 1
      : rawStepM;

  const s8 = new Float64Array(8);
  const rzTmp: [number, number] = [0, 0];
  const xyzTmp: [number, number, number] = [0, 0, 0];
  const rgbTmp: [number, number, number] = [1, 1, 1];
  let phaseSeed = 0;

  const clampInsideCage = (pt: [number, number, number]): [number, number, number] => {
    const maxCoord = Math.max(Math.abs(pt[0]), Math.abs(pt[1]), Math.abs(pt[2]));
    if (maxCoord <= boundLim) return pt;
    const sc = boundLim / maxCoord;
    return [pt[0] * sc, pt[1] * sc, pt[2] * sc];
  };

  // Mierzy rzeczywisty prześwit osiowy przed licem bieguna w polu 3D i odróżnia przyciąganie N–S od zderzenia biegunów jednoimiennych S–S / N–N
  const probeAxialClearanceMm = (
    faceX: number,
    faceY: number,
    faceZ: number,
    outX: number,
    outY: number,
    outZ: number,
    poleMagSign: 1 | -1,
    selfPlacementIndex: number
  ): {
    crownClearMm: number;
    isRepelledCushion: boolean;
    hitPartnerGapMm: number | null;
    hitPartnerRelation: 'attract' | 'repel' | 'neutral' | null;
  } => {
    const maxProbe = H * 0.84;
    const ds = Math.max(0.8, vol.stepMm * 0.55);
    let hitRepel = false;
    let hitPartner: number | null = null;
    let hitRelation: 'attract' | 'repel' | 'neutral' | null = null;
    let safeDist = 2.0;

    // 1. Dokładne sprawdzenie analitycznego odstępu od innej bryły magnesu naprzeciwko lica (wykrywa również styk 0.0 mm przy S–S / N–N!)
    if (vol.placements.length > 1) {
      for (let d = 0.25; d <= maxProbe; d += d < 6.0 ? 0.55 : ds) {
        const px = faceX + outX * d;
        const py = faceY + outY * d;
        const pz = faceZ + outZ * d;
        let hitOtherIdx = -1;
        let minOtherSdf = 9999;
        for (let oIdx = 0; oIdx < vol.placements.length; oIdx++) {
          if (oIdx === selfPlacementIndex) continue;
          const oPl = vol.placements[oIdx];
          const dSdf = singleMagnetSolidSdfFerroMm(px, py, pz, oPl.ferroPlacement, oPl.magnet);
          if (dSdf < minOtherSdf) {
            minOtherSdf = dSdf;
            hitOtherIdx = oIdx;
          }
        }
        if (hitOtherIdx >= 0 && minOtherSdf < 0.35) {
          const exactGap = Math.max(0, d + minOtherSdf);
          const dOther = vol.placements[hitOtherIdx].dipoleAxisZUp;
          const alignWithPole =
            poleMagSign * (dOther[0] * outX + dOther[1] * outY + dOther[2] * outZ);
          hitPartner = exactGap;
          hitRelation =
            alignWithPole > 0.25 ? 'attract' : alignWithPole < -0.25 ? 'repel' : 'neutral';
          if (hitRelation === 'repel') {
            hitRepel = true;
            safeDist = Math.max(0.95, exactGap * 0.46);
          } else {
            safeDist = Math.max(1.8, exactGap * 0.46);
          }
          break;
        }
      }
    }

    // 2. Jeśli nie trafiono na bezpośrednią bryłę naprzeciwko (lub szczelina jest szeroka), zmierz zasięg do płaszczyzny zerowego potencjału i ściany klatki
    if (hitPartner === null) {
      for (let d = 1.4; d <= maxProbe; d += ds) {
        const px = faceX + outX * d;
        const py = faceY + outY * d;
        const pz = faceZ + outZ * d;
        if (Math.abs(px) > boundLim * 0.96 || Math.abs(py) > boundLim * 0.96 || Math.abs(pz) > boundLim * 0.96) {
          safeDist = d;
          break;
        }
        if (!sampleVolumeTrilinearInto(vol, px, py, pz, s8)) {
          safeDist = d;
          break;
        }
        if (d > 1.8 && poleMagSign * s8[6] <= 0.01) {
          hitRepel = true;
          safeDist = d * 0.80;
          break;
        }
        safeDist = d;
      }
    }

    return {
      crownClearMm: hitRelation === 'repel' ? Math.max(0.95, safeDist) : Math.max(2.2, safeDist),
      isRepelledCushion: hitRepel,
      hitPartnerGapMm: hitPartner,
      hitPartnerRelation: hitRelation,
    };
  };

  for (let fIdx = 0; fIdx < frames.length; fIdx++) {
    const fr = frames[fIdx];
    const [cx, cy, cz] = fr.center;
    const [mx, my, mz] = fr.mAxis;
    const [ux, uy, uz] = fr.uAxis;
    const [vx, vy, vz] = fr.vAxis;
    const L = fr.poleHalfLenMm;
    const rMean = 0.5 * (fr.ruMm + fr.rvMm);
    const boreFrac = fr.rBoreMm > 0 ? Math.min(0.82, fr.rBoreMm / Math.max(1e-3, rMean)) : 0;

    if (!fr.isHorseshoeLeg && !isDenseArray) {
      fulcrumPointsZUp.push([cx, cy, cz]);
    }

    // Wykryj sąsiednie bryły stojące obok w kierunku bocznym (np. para boczna kostek, W3, W5, W6, W7),
    // aby płaszcz równikowy nie przebijał litego metalu sąsiada
    const lateralWalls: Array<{
      dirU: number;
      dirV: number;
      dm: number;
      zSpanMm: number;
      maxReachNorm: number;
    }> = [];
    if (!fr.isHorseshoeLeg && frames.length > 1) {
      for (let oIdx = 0; oIdx < frames.length; oIdx++) {
        if (oIdx === fIdx) continue;
        const oFr = frames[oIdx];
        if (oFr.isHorseshoeLeg || oFr.placementIndex === fr.placementIndex) continue;
        const dx = oFr.center[0] - cx;
        const dy = oFr.center[1] - cy;
        const dz = oFr.center[2] - cz;
        const du = dx * ux + dy * uy + dz * uz;
        const dv = dx * vx + dy * vy + dz * vz;
        const dm = dx * mx + dy * my + dz * mz;
        const perpDist = Math.hypot(du, dv);
        const rOther = 0.5 * (oFr.ruMm + oFr.rvMm);
        const zOverlapLim = L + oFr.poleHalfLenMm + 5.0;
        // Wyklucza współosiowe pierścienie współśrodkowe (perpDist ~ 0), działa tylko na sąsiadów stojących obok
        if (Math.abs(dm) < zOverlapLim && perpDist > Math.max(rMean, rOther) * 0.85) {
          const surfaceGap = Math.max(0, perpDist - rMean - rOther);
          const clearMm = (rMean + 0.45 * surfaceGap) * 0.95;
          lateralWalls.push({
            dirU: du / perpDist,
            dirV: dv / perpDist,
            dm,
            zSpanMm: Math.max(L, oFr.poleHalfLenMm) + 2.5,
            maxReachNorm: Math.max(0.92, clearMm / Math.max(1e-3, rMean)),
          });
        }
      }
    }

    // Przekształcenie (rhoNorm, phi, zLocMm) -> punkt 3D z zachowaniem prostokątnego obrysu przy licu oraz bocznego odstępu od sąsiadów
    const portalLocalToWorld = (
      rhoNorm: number,
      phi: number,
      zLocMm: number
    ): [number, number, number] => {
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      let sqGain = 1.0;
      if (fr.isRectangularPole) {
        const axialProx = 1.0 - smoothstep01(L * 1.15, L * 1.95, Math.abs(zLocMm));
        const eyeFade = smoothstep01(0.20, 0.52, rhoNorm);
        const outerRound = 1.0 - smoothstep01(1.15, 2.05, rhoNorm);
        const rectW = axialProx * eyeFade * outerRound * 0.82;
        if (rectW > 1e-3) {
          const l4 = Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s), 4), 0.25);
          const rawSq = 1.0 / Math.max(0.7, l4);
          sqGain = 1.0 + rectW * (rawSq - 1.0);
        }
      }

      let effScale = rhoNorm * sqGain;
      if (lateralWalls.length > 0) {
        for (let wIdx = 0; wIdx < lateralWalls.length; wIdx++) {
          const lw = lateralWalls[wIdx];
          const cosDir = c * lw.dirU + s * lw.dirV;
          if (cosDir > 0.05 && effScale > lw.maxReachNorm) {
            const azW = cosDir * cosDir;
            const axW = 1.0 - smoothstep01(lw.zSpanMm * 0.82, lw.zSpanMm * 1.48, Math.abs(zLocMm - lw.dm));
            const wWall = azW * axW;
            if (wWall > 1e-3) {
              const capped = lw.maxReachNorm + 0.14 * Math.tanh((effScale - lw.maxReachNorm) / 0.38);
              effScale = effScale + wWall * (capped - effScale);
            }
          }
        }
      }

      const dU = effScale * c * fr.ruMm;
      const dV = effScale * s * fr.rvMm;
      return clampInsideCage([
        cx + ux * dU + vx * dV + mx * zLocMm,
        cy + uy * dU + vy * dV + my * zLocMm,
        cz + uz * dU + vz * dV + mz * zLocMm,
      ]);
    };

    const rhoPinch = boreFrac > 0 ? boreFrac + 0.14 * (1 - boreFrac) : 0.078;
    const rhoEye = boreFrac > 0 ? boreFrac + 0.28 * (1 - boreFrac) : 0.265;
    const rhoRimInner = boreFrac > 0 ? boreFrac + 0.78 * (1 - boreFrac) : 0.86;
    const rhoRimOuter = boreFrac > 0 ? boreFrac + 0.92 * (1 - boreFrac) : 0.96;
    const radialRoomNorm = Math.max(1.45, (boundLim * 0.90) / Math.max(2.0, rMean));
    const desiredCrown = Math.max(9.5, rMean * 2.15);

    if (fr.isHorseshoeLeg) {
      // Ramię podkowy ma tylko jedno wolne lico (most główny N -> S buduje KOMÓRKA 3B)
      const poleMagSign: 1 | -1 = fr.horseshoePoleSign ?? 1;
      const hemiId: ConjugateHemisphereId = poleMagSign > 0 ? 'north' : 'south';
      const probe = probeAxialClearanceMm(
        cx + mx * L,
        cy + my * L,
        cz + mz * L,
        mx,
        my,
        mz,
        poleMagSign,
        fr.placementIndex
      );
      const hCrown = Math.min(probe.crownClearMm * 0.88, desiredCrown);
      const rTorusNorm = Math.min(radialRoomNorm, 2.35);
      const legSpin: 1 | -1 | 0 = !hasTwist ? 0 : chiralitySign;
      const deltaPhiLeg = (legSpin * 2.0 * Math.PI * stepM) / nLobesPerCell;
      const spinIntensity = Math.min(1.35, Math.abs(deltaPhiLeg) / (2.0 * Math.PI));
      const throatSwirlMod = legSpin * 0.24 * spinIntensity;

      const cLegRho = [
        rhoPinch * 0.75,
        0.46 * (rhoPinch + rhoRimInner),
        rhoRimInner,
        Math.min(rTorusNorm * 0.88, rhoRimInner + 0.92),
        Math.min(rTorusNorm * 0.95, rhoRimInner + 1.18),
        Math.min(rTorusNorm * 0.60, rhoEye + 0.85),
        rhoEye + 0.14,
        rhoEye * 0.65,
      ];
      const cLegZ = [
        0.02 * L,
        0.40 * L,
        1.00 * L,
        L + 0.34 * hCrown,
        L + 0.78 * hCrown,
        L + 1.02 * hCrown,
        L + 0.40 * hCrown,
        0.22 * L,
      ];

      const rawLegCoords: number[][] = [];
      const rawLegCols: number[][] = [];
      const phiShiftLeg = poleMagSign < 0 ? Math.PI / nLobesPerCell : 0;

      for (let k = 0; k < nLobesPerCell; k++) {
        const phi0 = (2 * Math.PI * k) / nLobesPerCell + phiShiftLeg;
        const pts: number[] = [];
        const cols: number[] = [];
        for (let s = 0; s <= samplesPerClosedLobe; s++) {
          const uRaw = s / samplesPerClosedLobe;
          // Dla ramienia N (wypływ z lica) idziemy uRaw, dla S (wpływ do lica) odwracamy kierunek obiegu
          const uEval = poleMagSign > 0 ? uRaw : 1.0 - uRaw;
          evalPeriodicCubicBSpline2D(cLegRho, cLegZ, uEval, rzTmp);
          const phi =
            phi0 + deltaPhiLeg * uRaw + throatSwirlMod * Math.sin(2 * Math.PI * uRaw);
          const pW = portalLocalToWorld(rzTmp[0], phi, rzTmp[1]);
          pts.push(pW[0], pW[1], pW[2]);
          evalConjugateAxialColorInto('polar_funnel', poleMagSign * 1.4, uRaw, rgbTmp);
          cols.push(rgbTmp[0], rgbTmp[1], rgbTmp[2]);
        }
        rawLegCoords.push(pts);
        rawLegCols.push(cols);
      }

      phaseSeed = finalizeClosedConjugateLobeGroup(
        'polar_funnel',
        hemiId,
        rawLegCoords,
        rawLegCols,
        legSpin * stepM,
        allCurves,
        hemiId === 'north' ? northFunnelCurves : southFunnelCurves,
        phaseSeed,
        [cx, cy, cz]
      );
    } else {
      // Pełny, ciągły obieg biegunowy wokół równikowego prądu krawędziowego (Distinti Rozdz. 8, Rys. 8-10):
      // rdzeń (-S -> 0 -> +N) -> wypływ z bieguna północnego (czerwony) -> ciągły łuk zewnętrzny przez równik
      // -> wpływ do bieguna południowego (niebieski) -> powrót przez przewężenie punktu zerowego do północy.
      const probeN = probeAxialClearanceMm(
        cx + mx * L,
        cy + my * L,
        cz + mz * L,
        mx,
        my,
        mz,
        1,
        fr.placementIndex
      );
      const probeS = probeAxialClearanceMm(
        cx - mx * L,
        cy - my * L,
        cz - mz * L,
        -mx,
        -my,
        -mz,
        -1,
        fr.placementIndex
      );

      const isCloseRepelN =
        probeN.hitPartnerRelation === 'repel' &&
        probeN.hitPartnerGapMm !== null &&
        probeN.hitPartnerGapMm < 18.0;
      const isCloseRepelS =
        probeS.hitPartnerRelation === 'repel' &&
        probeS.hitPartnerGapMm !== null &&
        probeS.hitPartnerGapMm < 18.0;
      const isTightAttractN =
        probeN.hitPartnerRelation === 'attract' &&
        probeN.hitPartnerGapMm !== null &&
        probeN.hitPartnerGapMm < 3.2;
      const isTightAttractS =
        probeS.hitPartnerRelation === 'attract' &&
        probeS.hitPartnerGapMm !== null &&
        probeS.hitPartnerGapMm < 3.2;

      const hCrownN = isCloseRepelN
        ? Math.min(desiredCrown, Math.max(0.85, (probeN.hitPartnerGapMm ?? 0) * 0.44 + 0.85))
        : isTightAttractN
          ? Math.max(1.4, Math.min(desiredCrown * 0.34, (probeN.hitPartnerGapMm ?? 0) * 0.45 + 1.2))
          : Math.min(probeN.crownClearMm * 0.90, desiredCrown);
      const hCrownS = isCloseRepelS
        ? Math.min(desiredCrown, Math.max(0.85, (probeS.hitPartnerGapMm ?? 0) * 0.44 + 0.85))
        : isTightAttractS
          ? Math.max(1.4, Math.min(desiredCrown * 0.34, (probeS.hitPartnerGapMm ?? 0) * 0.45 + 1.2))
          : Math.min(probeS.crownClearMm * 0.90, desiredCrown);

      const repelSplashN = isCloseRepelN ? 0.56 : 0;
      const repelSplashS = isCloseRepelS ? 0.56 : 0;
      const maxRepelSplash = Math.max(repelSplashN, repelSplashS);
      const baseTorusNorm =
        isCloseRepelN || isCloseRepelS
          ? 2.94
          : probeN.isRepelledCushion || probeS.isRepelledCushion
            ? 2.78
            : 2.54;
      const rTorusNorm = Math.min(radialRoomNorm, baseTorusNorm);

      // Jednolity kierunek wirowania prądu krawędziowego Distintiego (widziany od N kręci się w lewo,
      // widziany od S kręci się w prawo — naturalna przeciwskrętność obu biegunów od czoła oraz
      // skrzyżowana siatka spiralna w rzucie z góry bez zderzających się przeciwnych strzałek na tym samym biegunie!)
      const edgeSpin: 1 | -1 | 0 = !hasTwist ? 0 : chiralitySign;
      const isCounterPolarTwist = hasTwist && twistModel === 'counter_polar';
      const deltaPhiTotal = (edgeSpin * 2.0 * Math.PI * stepM) / nLobesPerCell;
      const spinIntensity = Math.min(1.35, Math.abs(deltaPhiTotal) / (2.0 * Math.PI));
      const throatSwirlMod = edgeSpin * 0.26 * spinIntensity;
      // W trybie counter_polar gładka okresowa inwersja skrętu na równiku (z zachowaniem pełnego przelotu N -> S!)
      const counterPolarHarmonic = edgeSpin * Math.max(1.45, Math.abs(deltaPhiTotal) * 0.46);

      const stepMSignedClosed = !hasTwist ? 0 : isCounterPolarTwist ? 0 : edgeSpin * stepM;
      const evalPhiStep = (u: number, pitchScale = 1.0): number => {
        if (!hasTwist) return 0;
        if (isCounterPolarTwist) {
          // dPhi/du ~ +sin(2*pi*u): w całej półkuli N (0 < u < 0.5) skręt jest dodatni, na równiku (u = 0.5) płynnie zawraca,
          // a w całej półkuli S (0.5 < u < 1) skręt jest ujemny przy idealnym domknięciu C^2 w rdzeniu (u = 0 i 1)
          return counterPolarHarmonic * pitchScale * 0.5 * (1.0 - Math.cos(2 * Math.PI * u));
        }
        return deltaPhiTotal * u + throatSwirlMod * pitchScale * Math.sin(2 * Math.PI * u);
      };

      // --- KOMÓRKA 1: WEWNĘTRZNE PĘTLE LEJA BIEGUNOWEGO / KLEPSYDRY (ciągły przelot N -> równik -> S -> rdzeń) ---
      const innerEqR = Math.min(rTorusNorm * 0.78, rhoRimInner + 0.90 + maxRepelSplash * 0.62);
      const innerCrownNR = Math.min(rTorusNorm * 0.72, rhoRimInner + 0.74 + repelSplashN * 0.55);
      const innerCrownSR = Math.min(rTorusNorm * 0.72, rhoRimInner + 0.74 + repelSplashS * 0.55);
      const c1Rho = [
        boreFrac > 0 ? rhoPinch : rhoPinch * 0.62,
        rhoEye * 0.90,
        rhoRimInner * 0.92,
        innerCrownNR,
        Math.min(rTorusNorm * 0.80, innerEqR * 1.02),
        innerEqR,
        Math.min(rTorusNorm * 0.80, innerEqR * 1.02),
        innerCrownSR,
        rhoRimInner * 0.92,
        rhoEye * 0.90,
      ];
      const c1Z = [
        0.0,
        0.58 * L,
        L + 0.34 * hCrownN,
        L + (isCloseRepelN ? 0.88 : 0.96) * hCrownN,
        0.46 * L,
        0.0,
        -0.46 * L,
        -(L + (isCloseRepelS ? 0.88 : 0.96) * hCrownS),
        -(L + 0.34 * hCrownS),
        -0.58 * L,
      ];

      const rawC1Coords: number[][] = [];
      const rawC1Cols: number[][] = [];
      for (let k = 0; k < nLobesPerCell; k++) {
        const phi0 = (2 * Math.PI * k) / nLobesPerCell;
        const pts: number[] = [];
        const cols: number[] = [];
        for (let s = 0; s <= samplesPerClosedLobe; s++) {
          const u = s / samplesPerClosedLobe;
          evalPeriodicCubicBSpline2D(c1Rho, c1Z, u, rzTmp);
          const phi = phi0 + evalPhiStep(u, 1.0);
          const pW = portalLocalToWorld(rzTmp[0], phi, rzTmp[1]);
          pts.push(pW[0], pW[1], pW[2]);
          evalConjugateAxialColorInto('polar_funnel', rzTmp[1] / Math.max(1e-3, L), u, rgbTmp);
          cols.push(rgbTmp[0], rgbTmp[1], rgbTmp[2]);
        }
        rawC1Coords.push(pts);
        rawC1Cols.push(cols);
      }

      // Wewnętrzne zwoje klepsydry trafiają do obu wiader widoczności (parzyste / nieparzyste) przy zachowaniu pełnej ciągłości łańcucha
      const funnelStartIdx = allCurves.length;
      phaseSeed = finalizeClosedConjugateLobeGroup(
        'polar_funnel',
        'shared',
        rawC1Coords,
        rawC1Cols,
        stepMSignedClosed,
        allCurves,
        northFunnelCurves,
        phaseSeed,
        [cx, cy, cz]
      );
      // Połowę zwojów przekierowujemy do southFunnelCurves wyłącznie dla równowagi siatki (obie grupy płyną ciągle N -> S!)
      for (let k = 0; k < nLobesPerCell; k++) {
        const curve = allCurves[funnelStartIdx + k];
        if (k % 2 === 1) {
          southFunnelCurves.push(curve);
        }
      }
      // Usuń nieparzyste z northFunnelCurves, żeby nic nie rysowało się podwójnie
      if (nLobesPerCell > 1) {
        const keepCount = northFunnelCurves.length - nLobesPerCell;
        const keptEven: ConjugateDirectedCurveZUp[] = [];
        for (let k = 0; k < nLobesPerCell; k++) {
          if (k % 2 === 0) keptEven.push(allCurves[funnelStartIdx + k]);
        }
        northFunnelCurves.length = keepCount;
        for (let i = 0; i < keptEven.length; i++) northFunnelCurves.push(keptEven[i]);
      }

      // --- KOMÓRKA 2: ZEWNĘTRZNY PŁASZCZ TOROIDALNY OKRĄŻAJĄCY PRĄD RÓWNIKOWY (ciągły przelot N -> równik -> S -> rdzeń) ---
      const outerEqR = rTorusNorm * 1.04;
      const outerCrownNR = Math.min(rTorusNorm * 0.96, rhoRimOuter + 1.05 + repelSplashN * 0.72);
      const outerCrownSR = Math.min(rTorusNorm * 0.96, rhoRimOuter + 1.05 + repelSplashS * 0.72);
      const c2Rho = [
        boreFrac > 0 ? rhoPinch * 1.12 : rhoPinch * 1.18,
        Math.max(rhoEye * 1.12, boreFrac > 0 ? boreFrac + 0.34 * (1 - boreFrac) : 0.36),
        rhoRimOuter,
        outerCrownNR,
        rTorusNorm * 1.02,
        outerEqR,
        rTorusNorm * 1.02,
        outerCrownSR,
        rhoRimOuter,
        Math.max(rhoEye * 1.12, boreFrac > 0 ? boreFrac + 0.34 * (1 - boreFrac) : 0.36),
      ];
      const c2Z = [
        0.0,
        0.54 * L,
        L + 0.24 * hCrownN,
        L + (isCloseRepelN ? 0.78 : 0.84) * hCrownN,
        0.56 * L,
        0.0,
        -0.56 * L,
        -(L + (isCloseRepelS ? 0.78 : 0.84) * hCrownS),
        -(L + 0.24 * hCrownS),
        -0.54 * L,
      ];

      const rawC2Coords: number[][] = [];
      const rawC2Cols: number[][] = [];
      const phiOff2 = Math.PI / nLobesPerCell;
      for (let k = 0; k < nLobesPerCell; k++) {
        const phi0 = (2 * Math.PI * k) / nLobesPerCell + phiOff2;
        const pts: number[] = [];
        const cols: number[] = [];
        for (let s = 0; s <= samplesPerClosedLobe; s++) {
          const u = s / samplesPerClosedLobe;
          evalPeriodicCubicBSpline2D(c2Rho, c2Z, u, rzTmp);
          const phi = phi0 + evalPhiStep(u, 0.88);
          const pW = portalLocalToWorld(rzTmp[0], phi, rzTmp[1]);
          pts.push(pW[0], pW[1], pW[2]);
          evalConjugateAxialColorInto('toroidal_waist', rzTmp[1] / Math.max(1e-3, L), u, rgbTmp);
          cols.push(rgbTmp[0], rgbTmp[1], rgbTmp[2]);
        }
        rawC2Coords.push(pts);
        rawC2Cols.push(cols);
      }

      const waistStartIdx = allCurves.length;
      phaseSeed = finalizeClosedConjugateLobeGroup(
        'toroidal_waist',
        'shared',
        rawC2Coords,
        rawC2Cols,
        stepMSignedClosed,
        allCurves,
        northWaistCurves,
        phaseSeed,
        [cx, cy, cz]
      );
      for (let k = 0; k < nLobesPerCell; k++) {
        const curve = allCurves[waistStartIdx + k];
        if (k % 2 === 1) {
          southWaistCurves.push(curve);
        }
      }
      if (nLobesPerCell > 1) {
        const keepCount = northWaistCurves.length - nLobesPerCell;
        const keptEven: ConjugateDirectedCurveZUp[] = [];
        for (let k = 0; k < nLobesPerCell; k++) {
          if (k % 2 === 0) keptEven.push(allCurves[waistStartIdx + k]);
        }
        northWaistCurves.length = keepCount;
        for (let i = 0; i < keptEven.length; i++) northWaistCurves.push(keptEven[i]);
      }
    }

    // --- KOMÓRKA 3A: PRZECIWSKRĘTNY ZAMKNIĘTY WIR W OTWORZE CENTRALNYM PIERŚCIENIA (Distinti Rys. 8-3 i 8-5) ---
    // Wewnątrz litej ścianki pierścienia przepływ idzie od S do N, przelewa się przez wewnętrzną krawędź bieguna N
    // i spływa W DÓŁ przez pusty otwór centralny z N do S z PRZECIWNYM zwrotem skrętu względem płaszcza zewnętrznego!
    if (fr.rBoreMm > 1.2) {
      const nBore = nFrames === 1 ? 10 : 6;
      const boreSpinSign: 1 | -1 | 0 = hasTwist ? (-chiralitySign as 1 | -1) : 0;
      const rawStepMBore = hasTwist ? Math.max(1, Math.round(nBore * swirlKappa * 0.86)) : 0;
      const stepMBore =
        hasTwist && nBore > 2 && rawStepMBore % nBore === 0 ? rawStepMBore + 1 : rawStepMBore;
      const deltaPhiBore = (boreSpinSign * 2 * Math.PI * stepMBore) / nBore;

      const rBoreAxis = fr.rBoreMm * 0.24;
      const rBoreBelly = fr.rBoreMm * 0.72;
      const rWallReturn = fr.rBoreMm + (rMean - fr.rBoreMm) * 0.34;
      const zBoreCrown = Math.min(boundLim * 0.78, L * 1.48);

      // u=0..0.5: w górę w ściance (S -> N), przejście nad krawędzią N; u=0.5..1.0: w dół w otworze (N -> S)
      const boreCtrlR = [
        rWallReturn,
        rWallReturn,
        rBoreBelly * 0.86,
        rBoreAxis,
        rBoreAxis,
        rBoreAxis,
        rBoreBelly * 0.86,
        rWallReturn,
      ];
      const boreCtrlZ = [
        0,
        L * 0.88,
        zBoreCrown,
        L * 0.55,
        0,
        -L * 0.55,
        -zBoreCrown,
        -L * 0.88,
      ];

      const rawBoreCoords: number[][] = [];
      const rawBoreCols: number[][] = [];

      for (let k = 0; k < nBore; k++) {
        const phi0 = (2 * Math.PI * k) / nBore;
        const pts: number[] = [];
        const cols: number[] = [];
        for (let s = 0; s <= samplesPerClosedLobe; s++) {
          const u = s / samplesPerClosedLobe;
          evalPeriodicCubicBSpline2D(boreCtrlR, boreCtrlZ, u, rzTmp);
          const phi = phi0 + deltaPhiBore * u;
          const c = Math.cos(phi);
          const sn = Math.sin(phi);
          const pW = clampInsideCage([
            cx + (ux * c + vx * sn) * rzTmp[0] + mx * rzTmp[1],
            cy + (uy * c + vy * sn) * rzTmp[0] + my * rzTmp[1],
            cz + (uz * c + vz * sn) * rzTmp[0] + mz * rzTmp[1],
          ]);
          pts.push(pW[0], pW[1], pW[2]);
          evalConjugateAxialColorInto('coupling_core', rzTmp[1] / Math.max(1e-3, L), u, rgbTmp);
          cols.push(rgbTmp[0], rgbTmp[1], rgbTmp[2]);
        }
        rawBoreCoords.push(pts);
        rawBoreCols.push(cols);
      }

      phaseSeed = finalizeClosedConjugateLobeGroup(
        'coupling_core',
        'shared',
        rawBoreCoords,
        rawBoreCols,
        boreSpinSign * stepMBore,
        allCurves,
        couplingCoreCurves,
        phaseSeed,
        [cx, cy, cz]
      );
    }

    // --- KOMÓRKA 3B: ZAMKNIĘTE MOSTY SPRZĘŻENIA MIĘDZY RAMIONAMI N i S PODKOWY U ---
    if (
      fr.isHorseshoeLeg &&
      fr.horseshoePoleSign === 1 &&
      fr.horseshoePartnerCenter &&
      fr.horseshoeArchCenter
    ) {
      const cN = fr.center;
      const cS = fr.horseshoePartnerCenter;
      const cArch = fr.horseshoeArchCenter;
      const midGap: [number, number, number] = [
        0.5 * (cN[0] + cS[0]),
        0.5 * (cN[1] + cS[1]),
        0.5 * (cN[2] + cS[2]),
      ];
      const nBridge = 8;
      const bridgeR = Math.max(2.0, rMean * 0.78);
      const rawBridgeCoords: number[][] = [];
      const rawBridgeCols: number[][] = [];

      const rawBridgeStepM = hasTwist ? Math.max(1, Math.round(nBridge * swirlKappa * 0.62)) : 0;
      const bridgeStepM =
        hasTwist && rawBridgeStepM % nBridge === 0 ? rawBridgeStepM + 1 : rawBridgeStepM;
      const bridgeSpinSigned = (hasTwist ? chiralitySign : 0) * bridgeStepM;
      const dAngBridge = (2.0 * Math.PI * bridgeSpinSigned) / nBridge;

      for (let k = 0; k < nBridge; k++) {
        const ang0 = (2 * Math.PI * k) / nBridge;
        const pts: number[] = [];
        const cols: number[] = [];
        for (let s = 0; s <= samplesPerClosedLobe; s++) {
          const u = s / samplesPerClosedLobe;
          const ang = ang0 + dAngBridge * u;
          const c = Math.cos(ang);
          const sn = Math.sin(ang);
          const offX = (ux * c + vx * sn) * bridgeR;
          const offY = (uy * c + vy * sn) * bridgeR;
          const offZ = (uz * c + vz * sn) * bridgeR;
          const liftCrown = L + Math.max(5.5, rMean * 2.4) + sn * bridgeR * 0.55;
          const ctrl3: Array<[number, number, number]> = [
            clampInsideCage([cN[0] + offX * 0.45, cN[1] + offY * 0.45, cN[2] + offZ * 0.45]),
            clampInsideCage([
              cN[0] + mx * (L * 1.05) + offX * 0.85,
              cN[1] + my * (L * 1.05) + offY * 0.85,
              cN[2] + mz * (L * 1.05) + offZ * 0.85,
            ]),
            clampInsideCage([
              midGap[0] + mx * liftCrown + vx * sn * bridgeR * 1.45,
              midGap[1] + my * liftCrown + vy * sn * bridgeR * 1.45,
              midGap[2] + mz * liftCrown + vz * sn * bridgeR * 1.45,
            ]),
            clampInsideCage([
              cS[0] + mx * (L * 1.05) + offX * 0.35,
              cS[1] + my * (L * 1.05) + offY * 0.35,
              cS[2] + mz * (L * 1.05) + offZ * 0.35,
            ]),
            clampInsideCage([cS[0] + offX * 0.25, cS[1] + offY * 0.25, cS[2] + offZ * 0.25]),
            clampInsideCage([
              cArch[0] + offX * 0.35,
              cArch[1] + offY * 0.35,
              cArch[2] + offZ * 0.35,
            ]),
          ];
          evalPeriodicCubicBSpline3D(ctrl3, u, xyzTmp);
          pts.push(xyzTmp[0], xyzTmp[1], xyzTmp[2]);
          evalConjugateLoopPhaseColorInto('coupling_core', 'shared', u, rgbTmp);
          cols.push(rgbTmp[0], rgbTmp[1], rgbTmp[2]);
        }
        rawBridgeCoords.push(pts);
        rawBridgeCols.push(cols);
      }

      phaseSeed = finalizeClosedConjugateLobeGroup(
        'coupling_core',
        'shared',
        rawBridgeCoords,
        rawBridgeCols,
        bridgeSpinSigned,
        allCurves,
        couplingCoreCurves,
        phaseSeed,
        midGap
      );
    }
  }

  // --- KOMÓRKA 3C: ZAMKNIĘTA WSPÓLNA POWŁOKA PRZYCIĄGANIA (VOIDANCE) DLA PARY MAGNESÓW N–S ---
  if (frames.length === 2 && !frames[0].isHorseshoeLeg && !frames[1].isHorseshoeLeg) {
    const f0 = frames[0];
    const f1 = frames[1];
    const sepX = f1.center[0] - f0.center[0];
    const sepY = f1.center[1] - f0.center[1];
    const sepZ = f1.center[2] - f0.center[2];
    const sepDist = Math.hypot(sepX, sepY, sepZ);

    if (sepDist > 1e-3) {
      const dirX = sepX / sepDist;
      const dirY = sepY / sepDist;
      const dirZ = sepZ / sepDist;
      const dot0 = f0.mAxis[0] * dirX + f0.mAxis[1] * dirY + f0.mAxis[2] * dirZ;
      const dot1 = f1.mAxis[0] * dirX + f1.mAxis[1] * dirY + f1.mAxis[2] * dirZ;

      const mDot =
        f0.mAxis[0] * f1.mAxis[0] +
        f0.mAxis[1] * f1.mAxis[1] +
        f0.mAxis[2] * f1.mAxis[2];
      const midX = 0.5 * (f0.center[0] + f1.center[0]);
      const midY = 0.5 * (f0.center[1] + f1.center[1]);
      const midZ = 0.5 * (f0.center[2] + f1.center[2]);

      // 1. Przyciąganie współosiowe N–S: oba momenty dipolowe skierowane zgodnie wzdłuż osi łączącej środki!
      if (dot0 * dot1 > 0.55 && Math.abs(dot0) > 0.75) {
        const nShared = 10;
        const alignSign = dot0 > 0 ? 1 : -1;
        const fSource = alignSign > 0 ? f0 : f1;
        const fSink = alignSign > 0 ? f1 : f0;
        const axX = fSource.mAxis[0];
        const axY = fSource.mAxis[1];
        const axZ = fSource.mAxis[2];
        const uAx = fSource.uAxis;
        const vAx = fSource.vAxis;
        const rBase = 0.5 * (fSource.ruMm + fSource.rvMm);
        const rBridgeOuter = Math.min(boundLim * 0.84, rBase * 2.45);

        fulcrumPointsZUp.push([midX, midY, midZ]);

        const rawStepMShared = hasTwist ? Math.max(1, Math.round(nShared * swirlKappa * 0.84)) : 0;
        const stepMShared =
          hasTwist && nShared > 2 && rawStepMShared % nShared === 0 ? rawStepMShared + 1 : rawStepMShared;
        const spinShared: 1 | -1 | 0 = hasTwist ? chiralitySign : 0;
        const dPhiShared = (spinShared * 2 * Math.PI * stepMShared) / nShared;

        const rawSharedCoords: number[][] = [];
        const rawSharedCols: number[][] = [];

        for (let k = 0; k < nShared; k++) {
          const phi0 = (2 * Math.PI * k) / nShared;
          const pts: number[] = [];
          const cols: number[] = [];

          const halfSpan = 0.5 * sepDist;
          const crownOut = Math.min(boundLim * 0.84, halfSpan + fSink.poleHalfLenMm + rBase * 1.45);
          const sharedR = [
            rBase * 0.30,
            rBase * 0.72,
            rBase * 0.30,
            rBase * 0.86,
            rBridgeOuter,
            rBridgeOuter * 0.92,
            rBase * 0.24,
            rBase * 0.14,
          ];
          const sharedZ = [
            -halfSpan,
            0,
            halfSpan,
            halfSpan + fSink.poleHalfLenMm,
            halfSpan * 0.45,
            -halfSpan * 0.45,
            -crownOut,
            -(halfSpan + fSource.poleHalfLenMm * 0.55),
          ];

          for (let s = 0; s <= samplesPerClosedLobe; s++) {
            const u = s / samplesPerClosedLobe;
            evalPeriodicCubicBSpline2D(sharedR, sharedZ, u, rzTmp);
            const phi = phi0 + dPhiShared * u;
            const c = Math.cos(phi);
            const sn = Math.sin(phi);
            const pW = clampInsideCage([
              midX + (uAx[0] * c + vAx[0] * sn) * rzTmp[0] + axX * rzTmp[1],
              midY + (uAx[1] * c + vAx[1] * sn) * rzTmp[0] + axY * rzTmp[1],
              midZ + (uAx[2] * c + vAx[2] * sn) * rzTmp[0] + axZ * rzTmp[1],
            ]);
            pts.push(pW[0], pW[1], pW[2]);
            evalConjugateAxialColorInto(
              'coupling_core',
              rzTmp[1] / Math.max(1e-3, halfSpan * 0.65),
              u,
              rgbTmp
            );
            cols.push(rgbTmp[0], rgbTmp[1], rgbTmp[2]);
          }

          rawSharedCoords.push(pts);
          rawSharedCols.push(cols);
        }

        phaseSeed = finalizeClosedConjugateLobeGroup(
          'coupling_core',
          'shared',
          rawSharedCoords,
          rawSharedCols,
          spinShared * stepMShared,
          allCurves,
          couplingCoreCurves,
          phaseSeed,
          [midX, midY, midZ]
        );
      } else if (dot0 * dot1 < -0.55 && Math.abs(dot0) > 0.75) {
        // 2. Odpychanie współosiowe S–S lub N–N: centralny punkt siodłowy zderzenia obu wirów na płaszczyźnie równowagi
        fulcrumPointsZUp.push([midX, midY, midZ]);
      } else if (Math.abs(dot0) < 0.35 && Math.abs(dot1) < 0.35 && mDot < -0.55) {
        // 3. Para boczna antyrównoległa (np. kostki obok siebie N/S lub dwa walce W3):
        //    zamknięte boczne łuki sprzężenia spinające górną parę biegunów N -> S oraz dolną parę biegunów N -> S!
        fulcrumPointsZUp.push([midX, midY, midZ]);

        const axX = f0.mAxis[0];
        const axY = f0.mAxis[1];
        const axZ = f0.mAxis[2];
        // Wersor poprzeczny prostopadły zarówno do osi dipolowej, jak i do linii łączącej oba środki
        let tx = axY * dirZ - axZ * dirY;
        let ty = axZ * dirX - axX * dirZ;
        let tz = axX * dirY - axY * dirX;
        const tLen = Math.hypot(tx, ty, tz) || 1;
        tx /= tLen;
        ty /= tLen;
        tz /= tLen;

        const rBase = 0.5 * (f0.ruMm + f0.rvMm);
        const L0 = f0.poleHalfLenMm;
        const L1 = f1.poleHalfLenMm;
        const nArch = 8;
        const rawLatCoords: number[][] = [];
        const rawLatCols: number[][] = [];

        for (let k = 0; k < nArch; k++) {
          const ang = (2 * Math.PI * k) / nArch;
          const sn = Math.sin(ang);
          const cs = Math.cos(ang);
          const latSpread = sn * rBase * 0.72;
          const archHeight = Math.max(5.5, rBase * 1.45) + cs * rBase * 0.36;
          const twistSkew = hasTwist ? chiralitySign * cs * rBase * 0.32 : 0;

          const off0X = tx * (latSpread + twistSkew);
          const off0Y = ty * (latSpread + twistSkew);
          const off0Z = tz * (latSpread + twistSkew);
          const off1X = tx * (latSpread - twistSkew);
          const off1Y = ty * (latSpread - twistSkew);
          const off1Z = tz * (latSpread - twistSkew);

          const ctrlLat: Array<[number, number, number]> = [
            clampInsideCage([
              f0.center[0] + off0X * 0.45,
              f0.center[1] + off0Y * 0.45,
              f0.center[2] + off0Z * 0.45,
            ]),
            clampInsideCage([
              f0.center[0] + axX * (L0 * 1.04) + off0X * 0.78,
              f0.center[1] + axY * (L0 * 1.04) + off0Y * 0.78,
              f0.center[2] + axZ * (L0 * 1.04) + off0Z * 0.78,
            ]),
            clampInsideCage([
              midX + axX * (Math.max(L0, L1) + archHeight) + tx * latSpread * 1.28,
              midY + axY * (Math.max(L0, L1) + archHeight) + ty * latSpread * 1.28,
              midZ + axZ * (Math.max(L0, L1) + archHeight) + tz * latSpread * 1.28,
            ]),
            clampInsideCage([
              f1.center[0] + axX * (L1 * 1.04) + off1X * 0.78,
              f1.center[1] + axY * (L1 * 1.04) + off1Y * 0.78,
              f1.center[2] + axZ * (L1 * 1.04) + off1Z * 0.78,
            ]),
            clampInsideCage([
              f1.center[0] + off1X * 0.45,
              f1.center[1] + off1Y * 0.45,
              f1.center[2] + off1Z * 0.45,
            ]),
            clampInsideCage([
              f1.center[0] - axX * (L1 * 1.04) + off1X * 0.78,
              f1.center[1] - axY * (L1 * 1.04) + off1Y * 0.78,
              f1.center[2] - axZ * (L1 * 1.04) + off1Z * 0.78,
            ]),
            clampInsideCage([
              midX - axX * (Math.max(L0, L1) + archHeight) + tx * latSpread * 1.28,
              midY - axY * (Math.max(L0, L1) + archHeight) + ty * latSpread * 1.28,
              midZ - axZ * (Math.max(L0, L1) + archHeight) + tz * latSpread * 1.28,
            ]),
            clampInsideCage([
              f0.center[0] - axX * (L0 * 1.04) + off0X * 0.78,
              f0.center[1] - axY * (L0 * 1.04) + off0Y * 0.78,
              f0.center[2] - axZ * (L0 * 1.04) + off0Z * 0.78,
            ]),
          ];

          const pts: number[] = [];
          const cols: number[] = [];
          for (let s = 0; s <= samplesPerClosedLobe; s++) {
            const u = s / samplesPerClosedLobe;
            evalPeriodicCubicBSpline3D(ctrlLat, u, xyzTmp);
            pts.push(xyzTmp[0], xyzTmp[1], xyzTmp[2]);
            evalConjugateLoopPhaseColorInto('coupling_core', 'shared', u, rgbTmp);
            cols.push(rgbTmp[0], rgbTmp[1], rgbTmp[2]);
          }
          rawLatCoords.push(pts);
          rawLatCols.push(cols);
        }

        phaseSeed = finalizeClosedConjugateLobeGroup(
          'coupling_core',
          'shared',
          rawLatCoords,
          rawLatCols,
          0,
          allCurves,
          couplingCoreCurves,
          phaseSeed,
          [midX, midY, midZ]
        );
      }
    }
  }

  const baseRad = Math.max(0.17, Math.min(0.28, H * 0.0044));

  const northFunnelMesh = buildClosedConjugateFilamentMeshZUp(northFunnelCurves, baseRad * 1.02, H);
  const southFunnelMesh = buildClosedConjugateFilamentMeshZUp(southFunnelCurves, baseRad * 1.02, H);
  const northWaistMesh = buildClosedConjugateFilamentMeshZUp(northWaistCurves, baseRad * 0.94, H);
  const southWaistMesh = buildClosedConjugateFilamentMeshZUp(southWaistCurves, baseRad * 0.94, H);
  const couplingCoreMesh = buildClosedConjugateFilamentMeshZUp(couplingCoreCurves, baseRad * 0.96, H);

  return {
    curves: allCurves,
    northFunnelMesh,
    southFunnelMesh,
    northWaistMesh,
    southWaistMesh,
    couplingCoreMesh,
    fulcrumPointsZUp,
    closedLoopCount: allCurves.length,
  };
}


