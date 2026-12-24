/**
 * Fizyczno-matematyczny silnik magnetostatyki brył 3D, oddziaływania biegunów (przyciąganie N–S
 * bez szczeliny oraz odpychanie jednoimienne N–N / S–S) i optyki cienkiej warstwy zawiesiny
 * magnetytowej dla płaskiej Wirtualnej Soczewki Ferrocell (2D).
 */

export type FerroMagnetShape = 'cylinder' | 'ring' | 'cuboid' | 'cube' | 'horseshoe' | 'sphere';

export type MagnetOrientationMode =
  | 'polar'     // oś namagnesowania prostopadle do tafli szkła (biegun skierowany w szybę)
  | 'sideways'  // magnes położony na boku (namagnesowany równolegle wzdłuż szyby)
  | 'diametric'; // namagnesowanie poprzeczne przez średnicę / szerokość

export type FerroLensShape = 'circle' | 'square';

/** Sześć płaszczyzn obserwacji soczewki wokół układu magnesów w 3D: po dwie przeciwne strony (+ i -) dla każdej z osi X, Y, Z */
export type FerroAxisId = 'x' | 'y' | 'z';
export type FerroAxisSide = 1 | -1;
export type FerroViewPlane = 'xy' | 'xy_back' | 'xz' | 'zy' | 'yx_top' | 'yx_bottom';

export function getFerroViewPlane(axis: FerroAxisId, side: FerroAxisSide): FerroViewPlane {
  if (axis === 'x') return side === 1 ? 'zy' : 'xz';
  if (axis === 'y') return side === 1 ? 'yx_top' : 'yx_bottom';
  return side === 1 ? 'xy' : 'xy_back';
}

/** Układ stanowiska badawczego: pojedyncza soczewka, 2 soczewki, 3 soczewki X/Y/Z lub rozkład 3 kierunków światła Salcuniego */
export type FerroWorkspaceLayout = 'single' | 'ortho_2' | 'ortho_3' | 'salcuni_3';

export type FerroOpticalMode =
  | 'darkfield_ring'        // oświetlenie po obwodzie (36 diod w kole lub po 4 bokach od dołu)
  | 'darkfield_strip_h'     // pasek świetlny poziomy
  | 'darkfield_strip_v'     // pasek świetlny pionowy
  | 'darkfield_crossed'     // paski świetlne na krzyż
  | 'darkfield_directional' // światło kierunkowe z jednego boku
  | 'point_center_under'    // pojedyncze centralne źródło punktowe pod soczewką (horocykl theta Tufaile / Markoulakisa)
  | 'polarized_crossed';    // skrzyżowane polaryzatory (Ferrolens)

export type FerroLedColorId =
  | 'red'
  | 'orange'
  | 'yellow'
  | 'green'
  | 'cyan'
  | 'blue'
  | 'violet'
  | 'white'
  | 'rainbow'
  | 'amber_red'
  | 'wheeler_rgb';

export interface FerroLedColorSpec {
  id: FerroLedColorId;
  label: string;
  wavelengthNm: number;
  swatchHex: string;
  rgbLinear: [number, number, number];
}

export const FERRO_LED_COLORS: FerroLedColorSpec[] = [
  { id: 'red', label: 'Czerwona', wavelengthNm: 650, swatchHex: '#EF4444', rgbLinear: [1.0, 0.14, 0.08] },
  { id: 'orange', label: 'Pomarańczowa', wavelengthNm: 605, swatchHex: '#F97316', rgbLinear: [1.0, 0.44, 0.06] },
  { id: 'yellow', label: 'Żółta', wavelengthNm: 580, swatchHex: '#EAB308', rgbLinear: [1.0, 0.84, 0.12] },
  { id: 'green', label: 'Zielona', wavelengthNm: 532, swatchHex: '#22C55E', rgbLinear: [0.16, 0.96, 0.28] },
  { id: 'cyan', label: 'Błękitna', wavelengthNm: 495, swatchHex: '#06B6D4', rgbLinear: [0.08, 0.84, 0.98] },
  { id: 'blue', label: 'Niebieska', wavelengthNm: 455, swatchHex: '#3B82F6', rgbLinear: [0.18, 0.42, 1.0] },
  { id: 'violet', label: 'Fioletowa', wavelengthNm: 410, swatchHex: '#A855F7', rgbLinear: [0.62, 0.22, 1.0] },
  { id: 'white', label: 'Biała', wavelengthNm: 555, swatchHex: '#F8FAFC', rgbLinear: [1.0, 0.88, 0.68] },
  { id: 'rainbow', label: 'Tęcza', wavelengthNm: 550, swatchHex: 'rainbow', rgbLinear: [1.0, 0.9, 0.8] },
  { id: 'amber_red', label: 'Bursztynowo-czerwona', wavelengthNm: 618, swatchHex: '#F95718', rgbLinear: [1.0, 0.25, 0.035] },
  { id: 'wheeler_rgb', label: 'Trójbarwna R-G-B', wavelengthNm: 550, swatchHex: 'wheeler_rgb', rgbLinear: [1.0, 0.92, 0.86] },
];

export interface FerroMagnet {
  id: string;
  shape: FerroMagnetShape;
  /** Położenie środka na okrągłej tafli soczewki w mm: [-100, +100] */
  x: number;
  y: number;
  /** Przesunięcie pionowe w osi Z w mm (0 = spoczywa bezpośrednio przy tafli poziomej, ujemne = odsunięty w dół) */
  z?: number;
  /** Kąt obrotu na płaszczyźnie ekranu w stopniach [0..360) */
  angleDeg: number;
  /** Sposób ułożenia magnesu względem tafli szkła */
  orientation: MagnetOrientationMode;
  /** Zwrot biegunów (+1 lub -1) */
  polaritySign: 1 | -1;
  /** Siła namagnesowania (remanencja materiału Br) w gausach (np. 2000 – 14500 G) */
  remanenceGauss: number;
  /** Podstawowy wymiar (promień walca/pierścienia, półdługość sztabki, półkrawędź sześcianu, półrozstaw podkowy) w mm */
  sizeMm: number;
  /** Drugi wymiar (półwysokość walca/pierścienia, półszerokość sztabki, przekrój ramienia podkowy) w mm */
  thicknessMm: number;
  /** Opcjonalna jawna półwysokość prostopadłościanu w osi Z w mm (np. 5.0 mm dla pionowych płytek 10×10×1 mm) */
  heightMm?: number;
  /** Wewnętrzny promień otworu pierścienia (ułamek 0.25..0.80 promienia zewnętrznego) */
  innerRatio: number;
  /** Dla podkowy U: czy dolny łuk łączy oba ramiona */
  hasArchYoke?: boolean;
  /** Dla sześcianu i sztabki: ustawienie krawędzią pod kątem 45° do tafli szkła (układ Kena Wheelera) */
  edgeOn?: boolean;
}

export interface FerroOpticsConfig {
  mode: FerroOpticalMode;
  /** Kształt tafli soczewki: okrągła z diodami na obwodzie lub kwadratowa z oświetleniem po 4 bokach od dołu */
  lensShape?: FerroLensShape;
  colorId: FerroLedColorId;
  /** Przesunięcie paska świetlnego w mm [-85..+85] */
  stripOffsetMm: number;
  /** Kąt oświetlenia kierunkowego w stopniach [0..360) */
  directionalAngleDeg: number;
  /** Szerokość sektora kierunkowego w stopniach */
  directionalSectorDeg: number;
  /** Kąt osi polaryzatora w stopniach [0..180) */
  polarizerAngleDeg: number;
  /** Stałe skalibrowane parametry optyczne warstwy (sharpness=1.0, exposure=1.15, observerHeightMm=200) */
  sharpness: number;
  exposure: number;
  observerHeightMm: number;
  ledCount: number;
  /** Czy magnesy leżą bezpośrednio na szkle (true = widoczne zarysy, brak czarnych plamek pod spodem), czy pod soczewką (false = ukryte pod szkłem, czarne plamy nad biegunami) */
  onGlass: boolean;
  /** Czy pod dolną szybą soczewki znajduje się płaskie lustro tworzące głębokie wtórne odbicia wstęg (Tufaile Rozdz. 2e) */
  mirrorBacked?: boolean;
  /** Przesłony 4 ćwiartek / 4 boków diod na obwodzie soczewki (góra, prawo, dół, lewo) */
  ringShutters?: {
    top: boolean;
    right: boolean;
    bottom: boolean;
    left: boolean;
  };
  /** Opcjonalna maska aktywności poszczególnych diod obwodowych (dla płynnego rozkładu kierunków światła Salcuniego) */
  ledActiveMask?: boolean[];
  /** Stopień mleczności / półmatowości tafli szkła soczewki (0 = ciemnia, ~0.56 = mleczna szyba) */
  glassMilkiness?: number;
  /** Współczynnik załamania zawiesiny i szkła komory Hele-Shawa (domyślnie 1.47) */
  filmRefractiveIndex?: number;
  /** Współczynnik sterylnego ograniczenia wychylenia pionowego łańcuchów w szczelinie 10 um (domyślnie 0.42) */
  filmConfinement?: number;
  /** Progowa indukcja uporządkowania kolumn magnetytowych w gausach (domyślnie 0.85 G) */
  critFieldGauss?: number;
  /** Badawczy skręt śrubowy pola [-0.35..+0.35] do porównania modelu czysto optycznego z hipotezą chiralną */
  helicalFieldTwist?: number;
  /** Gyrotropia Faradaya i magnetyczny dichroizm kołowy (asymetria N/S w świetle spolaryzowanym) [0..1] */
  faradayGyrotropy?: number;
  /** Dyspersja chromatyczna siatki Bragga kolumn magnetytowych [0..1] */
  braggDispersion?: number;
  /** Kąt pochylenia obserwatora względem normalnej do tafli [0..78°] (Rys. 8 i Rys. 10 artykułu o horocyklach) */
  observerTiltDeg?: number;
  /** Azymut pochylenia obserwatora [0..360°] (domyślnie 90° — wzdłuż osi pionowej) */
  observerAzimuthDeg?: number;
  /** Liczba wygaszonych środkowych diod listwy świetlnej [0..14] (Rys. 13a-d artykułu o horocyklach) */
  stripInnerBlankCount?: number;
  /** Nakładka geometryczna inwersji sferycznej Möbiusa na płótnie soczewki (Rys. 9, 12 i 14) */
  showMobiusInversionOverlay?: boolean;
  /** Stopień rozcieńczenia zawiesiny (0 = 1:0 nierozcieńczony, 1 = 1:1, 2.5 = optymalny 2:5 z pracy z 2025 r.) */
  fluidDilutionRatio?: number;
}

export interface FerroFieldGrid {
  cols: number;
  rows: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  packedRGBA: Float32Array;
  maxB: number;
}

export interface FerroExperimentPreset {
  id: string;
  title: string;
  group?: 'standard' | 'wheeler';
  recommendedMode?: FerroOpticalMode;
  recommendedOptics?: Partial<FerroOpticsConfig>;
  magnets: FerroMagnet[];
}

/** Promień okrągłej oprawy diod soczewki Ferrocell w mm */
export const FERROCELL_RADIUS_MM = 95.5;

/** Półbok kwadratowej tafli szkła soczewki Ferrocell w mm (oraz odsunięcie dolnych listew diodowych pod ramką) */
export const FERROCELL_HALF_SIDE_MM = 91.5;
export const FERROCELL_SQUARE_LED_OFFSET_MM = 95.8;
export const FERROCELL_SQUARE_UNDER_Z_MM = -7.2;

/** Fizyczna grubość pojedynczej szyby komory Hele-Shawa w mm (tryb na szkle) oraz odsunięcie pod obudową */
export const FERROCELL_GLASS_GAP_MM = 1.35;
export const FERROCELL_UNDER_GAP_MM = 6.2;

/** Domyślne, standardowe wymiary poszczególnych kształtów magnesów na stole soczewki */
export const FERRO_STANDARD_SHAPE_DIMS: Record<
  FerroMagnetShape,
  { sizeMm: number; thicknessMm: number; innerRatio: number }
> = {
  cylinder: { sizeMm: 6, thicknessMm: 6.5, innerRatio: 0.5 },
  ring: { sizeMm: 32, thicknessMm: 11, innerRatio: 0.7 },
  cuboid: { sizeMm: 8, thicknessMm: 3.5, innerRatio: 0.5 },
  cube: { sizeMm: 7, thicknessMm: 7, innerRatio: 0.5 },
  horseshoe: { sizeMm: 11, thicknessMm: 7.5, innerRatio: 0.5 },
  sphere: { sizeMm: 8, thicknessMm: 8, innerRatio: 0.5 },
};

/**
 * Wspólna funkcja równowagi magnetyczno-sterycznej mikroigieł magnetytu (~4.3 um) w komorze Hele-Shawa (~10 um),
 * zależna wyłącznie od lokalnej wartości indukcji |B| w warstwie cieczy oraz jawnego ograniczenia komory.
 */
export function computeFerrocellStericKappaZ(
  bMagGauss: number,
  filmConfinement = 0.42
): number {
  const b2 = bMagGauss * bMagGauss;
  const torqueSat = b2 / (b2 + 95.0 * 95.0);
  const conf = Math.max(0.05, filmConfinement);
  const kappaMax = 0.22 * (conf / 0.42);
  return 0.04 + (kappaMax - 0.04) * torqueSat;
}

/**
 * Biegunowo-zależny skręt śrubowy składowej stycznej pola w warstwie filmu soczewki:
 * mnoży kąt skrętu przez nieparzysty znak potencjału biegunowego `poleSign` [-1..+1],
 * dzięki czemu odwrócenie bieguna magnesu (N <-> S, B -> -B, poleSign -> -poleSign)
 * fizycznie odwraca kierunek zawijania się wstęg wiru (lustrzana skrętność prawo <-> lewo),
 * zamiast dawać ten sam bezgłowy kąt linii.
 */
export function applyHelicalFieldTwistXY(
  bx: number,
  by: number,
  bz: number,
  helicalFieldTwist: number,
  poleSign?: number
): [number, number] {
  const helTwist = Math.max(-1.0, Math.min(1.0, helicalFieldTwist));
  if (helTwist === 0) {
    return [bx, by];
  }
  const bMag = Math.hypot(bx, by, bz);
  const twistRatio = 0.35 + 0.65 * (Math.abs(bz) / Math.max(bMag, 1.0));
  const pSign =
    poleSign !== undefined
      ? Math.max(-1.0, Math.min(1.0, poleSign))
      : bz / (Math.abs(bz) + 0.12 * bMag + 1.0);
  const signedTwist = helTwist * pSign * twistRatio;
  return [bx - signedTwist * by, by + signedTwist * bx];
}

/**
 * Wspólna krzywa wydajności rozpraszania Mie i transmisji submikronowych aglomeratów magnetytu (Tufaile 2025):
 * silniejsze pochłanianie pasm krótkich (<480 nm) oraz lokalne maksimum rozpraszania Mie wokół zieleni (~532–555 nm)
 * przewyższające czerwień (650 nm).
 */
export function computeMagnetiteMieEfficiency(
  wavelengthNm: number,
  bNorm = 0.6
): number {
  const shortAbs = Math.max(0, Math.min(1, (wavelengthNm - 405.0) / 115.0));
  const baseTrans = 0.68 + 0.25 * (shortAbs * shortAbs * (3.0 - 2.0 * shortAbs));
  const dGreen = (wavelengthNm - 538.0) / 58.0;
  const miePeak = 0.12 * Math.exp(-dGreen * dGreen);
  const sat = Math.max(0, Math.min(1, bNorm));
  return (1.0 - sat * 0.25) + sat * 0.25 * ((baseTrans + miePeak) / 0.95);
}

export function createStandardFerroMagnet(
  shape: FerroMagnetShape,
  x: number,
  y: number,
  z = 0,
  id?: string
): FerroMagnet {
  const magId = id ?? `fmag-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const std = FERRO_STANDARD_SHAPE_DIMS[shape];
  if (shape === 'ring') {
    return {
      id: magId,
      shape: 'ring',
      x,
      y,
      z,
      angleDeg: 0,
      orientation: 'polar',
      polaritySign: 1,
      remanenceGauss: 7000,
      sizeMm: std.sizeMm,
      thicknessMm: std.thicknessMm,
      innerRatio: std.innerRatio,
    };
  }
  if (shape === 'cuboid') {
    return {
      id: magId,
      shape: 'cuboid',
      x,
      y,
      z,
      angleDeg: 0,
      orientation: 'sideways',
      polaritySign: 1,
      remanenceGauss: 6500,
      sizeMm: std.sizeMm,
      thicknessMm: std.thicknessMm,
      innerRatio: std.innerRatio,
    };
  }
  if (shape === 'cube') {
    return {
      id: magId,
      shape: 'cube',
      x,
      y,
      z,
      angleDeg: 0,
      orientation: 'sideways',
      polaritySign: 1,
      remanenceGauss: 8500,
      sizeMm: std.sizeMm,
      thicknessMm: std.thicknessMm,
      innerRatio: std.innerRatio,
      edgeOn: false,
    };
  }
  if (shape === 'horseshoe') {
    return {
      id: magId,
      shape: 'horseshoe',
      x,
      y,
      z,
      angleDeg: 0,
      orientation: 'diametric',
      polaritySign: 1,
      remanenceGauss: 7000,
      sizeMm: std.sizeMm,
      thicknessMm: std.thicknessMm,
      innerRatio: std.innerRatio,
      hasArchYoke: true,
    };
  }
  if (shape === 'sphere') {
    return {
      id: magId,
      shape: 'sphere',
      x,
      y,
      z,
      angleDeg: 0,
      orientation: 'sideways',
      polaritySign: 1,
      remanenceGauss: 8500,
      sizeMm: std.sizeMm,
      thicknessMm: std.thicknessMm,
      innerRatio: std.innerRatio,
    };
  }
  return {
    id: magId,
    shape: 'cylinder',
    x,
    y,
    z,
    angleDeg: 0,
    orientation: 'polar',
    polaritySign: 1,
    remanenceGauss: 7000,
    sizeMm: std.sizeMm,
    thicknessMm: std.thicknessMm,
    innerRatio: std.innerRatio,
  };
}

/**
 * Uogólniona zupełna całka eliptyczna Bulirscha cel(kc, p, c, s) (1969).
 */
export function bulirschCel(
  kcInput: number,
  pInput: number,
  cInput: number,
  sInput: number
): number {
  if (kcInput === 0) return 0;
  let kc = Math.abs(kcInput);
  let p = pInput;
  let c = cInput;
  let s = sInput;
  let em = 1.0;

  if (p > 0) {
    p = Math.sqrt(p);
    s = s / p;
  } else {
    let f = kc * kc;
    let q = 1.0 - f;
    const g = 1.0 - p;
    if (Math.abs(g) < 1e-14) return 0;
    f -= p;
    q *= s - c * p;
    p = Math.sqrt(Math.max(0, f / g));
    if (p < 1e-14) return 0;
    c = (c - s) / g;
    s = -q / (g * g * p) + c * p;
  }

  for (let iter = 0; iter < 24; iter++) {
    const f = c;
    c += s / p;
    const g = (kc * em) / p;
    s = 2.0 * (s + f * g);
    p = g + p;
    const gOldEm = em;
    em = kc + em;
    if (Math.abs(gOldEm - kc) <= gOldEm * 1e-11) {
      break;
    }
    kc = 2.0 * Math.sqrt(Math.max(0, kc * gOldEm));
  }

  return (Math.PI * 0.5 * (s + c * em)) / (em * (em + p));
}

function safeLogSum(u: number, perp2: number, r: number): number {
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

/**
 * Dokładne pole 3D prostopadłościanu o półwymiarach (a, b, c) i namagnesowaniu (Mx, My, Mz).
 * Gdy dwie sztabki stykają się różnoimiennie ze szczeliną 0.0 mm, ich wspólna ścianka redukuje się
 * matematycznie do zera (tworzą jedną ciągłą sztabkę bez żadnej czarnej plamki na łączeniu).
 */
export function evalCuboidLocal(
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
  mx: number,
  my: number,
  mz: number
): { bx: number; by: number; bz: number } {
  let nxx = 0;
  let nyy = 0;
  let nzz = 0;
  let nxy = 0;
  let nxz = 0;
  let nyz = 0;

  const signs = [-1, 1];
  for (let ix = 0; ix < 2; ix++) {
    const sx = signs[ix];
    const dx = x - sx * a;
    for (let iy = 0; iy < 2; iy++) {
      const sy = signs[iy];
      const dy = y - sy * b;
      for (let iz = 0; iz < 2; iz++) {
        const sz = signs[iz];
        const dz = z - sz * c;
        const sgn = sx * sy * sz;

        const r2 = dx * dx + dy * dy + dz * dz + 1e-8;
        const r = Math.sqrt(r2);

        const dxSafe = Math.abs(dx) < 1e-8 ? (dx >= 0 ? 1e-8 : -1e-8) : dx;
        const dySafe = Math.abs(dy) < 1e-8 ? (dy >= 0 ? 1e-8 : -1e-8) : dy;
        const dzSafe = Math.abs(dz) < 1e-8 ? (dz >= 0 ? 1e-8 : -1e-8) : dz;

        nxx -= sgn * Math.atan((dy * dz) / (dxSafe * r));
        nyy -= sgn * Math.atan((dz * dx) / (dySafe * r));
        nzz -= sgn * Math.atan((dx * dy) / (dzSafe * r));

        nxy += sgn * safeLogSum(dz, dx * dx + dy * dy, r);
        nxz += sgn * safeLogSum(dy, dx * dx + dz * dz, r);
        nyz += sgn * safeLogSum(dx, dy * dy + dz * dz, r);
      }
    }
  }

  const inv4Pi = 1.0 / (4.0 * Math.PI);
  nxx *= inv4Pi;
  nyy *= inv4Pi;
  nzz *= inv4Pi;
  nxy *= inv4Pi;
  nxz *= inv4Pi;
  nyz *= inv4Pi;

  const hx = -(nxx * mx + nxy * my + nxz * mz);
  const hy = -(nxy * mx + nyy * my + nyz * mz);
  const hz = -(nxz * mx + nyz * my + nzz * mz);

  const inside = Math.abs(x) < a && Math.abs(y) < b && Math.abs(z) < c;
  return {
    bx: hx + (inside ? mx : 0),
    by: hy + (inside ? my : 0),
    bz: hz + (inside ? mz : 0),
  };
}

/**
 * Dokładne pole 3D walca namagnesowanego wzdłuż osi Z (Derby & Olbert 2010).
 */
export function evalCylinderAxialLocal(
  x: number,
  y: number,
  z: number,
  radius: number,
  halfLen: number,
  mz: number
): { bx: number; by: number; bz: number } {
  const rho = Math.hypot(x, y);
  const zp = z + halfLen;
  const zm = z - halfLen;

  let bRho = 0;
  let bz = 0;

  if (rho < 1e-6) {
    bz =
      0.5 *
      mz *
      (zp / Math.sqrt(zp * zp + radius * radius) -
        zm / Math.sqrt(zm * zm + radius * radius));
  } else {
    const sumR = rho + radius;
    const diffR = radius - rho;
    const sumR2 = sumR * sumR;
    const diffR2 = diffR * diffR;

    const alphaP = 1.0 / Math.sqrt(zp * zp + sumR2);
    const alphaM = 1.0 / Math.sqrt(zm * zm + sumR2);
    const betaP = zp * alphaP;
    const betaM = zm * alphaM;
    const gamma = diffR / sumR;
    const gamma2 = gamma * gamma;

    const kp = Math.max(1e-7, Math.sqrt((zp * zp + diffR2) / (zp * zp + sumR2)));
    const km = Math.max(1e-7, Math.sqrt((zm * zm + diffR2) / (zm * zm + sumR2)));

    bRho =
      ((mz * radius) / Math.PI) *
      (alphaP * bulirschCel(kp, 1.0, 1.0, -1.0) -
        alphaM * bulirschCel(km, 1.0, 1.0, -1.0));

    let celBzP: number;
    let celBzM: number;
    if (gamma2 > 1e-22) {
      celBzP = bulirschCel(kp, gamma2, 1.0, gamma);
      celBzM = bulirschCel(km, gamma2, 1.0, gamma);
    } else {
      const wallInwardSign = rho < radius ? 1.0 : -1.0;
      celBzP = bulirschCel(kp, 1.0, 1.0, 1.0) + wallInwardSign * (Math.PI / (2.0 * kp));
      celBzM = bulirschCel(km, 1.0, 1.0, 1.0) + wallInwardSign * (Math.PI / (2.0 * km));
    }

    bz =
      ((mz * radius) / (Math.PI * sumR)) *
      (betaP * celBzP - betaM * celBzM);
  }

  if (rho < 1e-6) {
    return { bx: 0, by: 0, bz };
  }
  return {
    bx: (bRho * x) / rho,
    by: (bRho * y) / rho,
    bz,
  };
}

const DIA_CAP_P = new Float64Array(3);
const DIA_CAP_M = new Float64Array(3);
const DIA_CEL_TMP = new Float64Array(3);

function evalDiametricCapCelInto(
  zv: number,
  rho: number,
  rho2: number,
  radius: number,
  R2: number,
  sumR: number,
  diffR: number,
  sumR2: number,
  diffR2: number,
  gamma2: number,
  wallSign: number,
  outCap: Float64Array
): void {
  const absZ = Math.abs(zv);
  if (absZ < 1e-12) {
    const kc0 = Math.max(1e-7, Math.abs(diffR) / sumR);
    outCap[0] = 0;
    outCap[1] = 0;
    outCap[2] = -(radius / (Math.PI * sumR)) * bulirschCel(kc0, 1.0, -1.0, 1.0);
    return;
  }

  const z2 = zv * zv;
  const A = Math.sqrt(z2 + sumR2);
  const kc = Math.max(1e-7, Math.sqrt((z2 + diffR2) / (z2 + sumR2)));
  const cel1 = bulirschCel(kc, 1.0, 1.0, 1.0);
  const celPerp2 = bulirschCel(kc, 1.0, sumR2, diffR2);

  let termPoleHp: number;
  let termPoleHr: number;
  if (gamma2 > 1e-22) {
    const celPole = bulirschCel(kc, gamma2, 1.0, 1.0);
    termPoleHp = -diffR2 * celPole;
    termPoleHr = (rho2 + R2) * (diffR / sumR) * celPole;
  } else {
    termPoleHp = 0.0;
    termPoleHr = wallSign * Math.PI * R2 * (A / absZ);
  }

  const kZ = zv / (4.0 * Math.PI * A * rho2);
  outCap[0] = kZ * (termPoleHr + 2.0 * R2 * cel1 - celPerp2);
  outCap[1] = -kZ * (termPoleHp + 2.0 * (rho2 + R2) * cel1 - celPerp2);
  outCap[2] = -(radius / (Math.PI * A)) * bulirschCel(kc, 1.0, -1.0, 1.0);
}

/**
 * Zamknięty wzór analityczny 3D walca namagnesowanego poprzecznie przez średnicę (Mx, My, 0)
 * oparty bezpośrednio na całkach eliptycznych Bulirscha cel (eliminuje dyskretyzację kątową i eps2).
 */
export function evalCylinderDiametricCelInto(
  x: number,
  y: number,
  z: number,
  radius: number,
  halfLen: number,
  mx: number,
  my: number,
  out: Float64Array
): void {
  const rho2 = x * x + y * y;
  const rho = Math.sqrt(rho2);
  const zp = z + halfLen;
  const zm = z - halfLen;
  const R2 = radius * radius;
  const inside = rho2 < R2 && Math.abs(z) < halfLen;

  if (rho < 1e-7) {
    const hr0 = -0.25 * (zp / Math.sqrt(R2 + zp * zp) - zm / Math.sqrt(R2 + zm * zm));
    out[0] = mx * hr0 + (inside ? mx : 0);
    out[1] = my * hr0 + (inside ? my : 0);
    out[2] = 0;
    return;
  }

  const sumR = rho + radius;
  const diffR = rho - radius;
  const sumR2 = sumR * sumR;
  const diffR2 = diffR * diffR;
  const gamma2 = diffR2 / sumR2;
  const wallSign = rho >= radius ? 1.0 : -1.0;

  evalDiametricCapCelInto(zp, rho, rho2, radius, R2, sumR, diffR, sumR2, diffR2, gamma2, wallSign, DIA_CAP_P);
  evalDiametricCapCelInto(zm, rho, rho2, radius, R2, sumR, diffR, sumR2, diffR2, gamma2, wallSign, DIA_CAP_M);

  const hr1 = DIA_CAP_P[0] - DIA_CAP_M[0];
  const hp1 = DIA_CAP_P[1] - DIA_CAP_M[1];
  const hz1 = DIA_CAP_P[2] - DIA_CAP_M[2];

  const invRho = 1.0 / rho;
  const ux = x * invRho;
  const uy = y * invRho;
  const mRad = mx * ux + my * uy;
  const mPhi = -mx * uy + my * ux;
  const hRho = hr1 * mRad;
  const hPhi = hp1 * mPhi;

  out[0] = hRho * ux - hPhi * uy + (inside ? mx : 0);
  out[1] = hRho * uy + hPhi * ux + (inside ? my : 0);
  out[2] = hz1 * mRad;
}

export function evalCylinderDiametricLocal(
  x: number,
  y: number,
  z: number,
  radius: number,
  halfLen: number,
  mx: number,
  my: number
): { bx: number; by: number; bz: number } {
  evalCylinderDiametricCelInto(x, y, z, radius, halfLen, mx, my, DIA_CEL_TMP);
  return {
    bx: DIA_CEL_TMP[0],
    by: DIA_CEL_TMP[1],
    bz: DIA_CEL_TMP[2],
  };
}

/**
 * Dokładne zamknięte wyrażenie analityczne pola 3D płaskiego prostokątnego arkusza ładunku
 * biegunowego sigma na przekroju [-h1, +h1] x [-h2, +h2] prostopadłym do wybranej osi ('x' | 'y' | 'z').
 * Dla ciągłego półkolistego jarzma podkowy U o stałym namagnesowaniu stycznym dywergencja
 * wewnątrz łuku i ładunki na ściankach bocznych są tożsamościowo równe zeru, a podstawy ramion
 * znoszą się z końcami łuku bez schodkowych artefaktów wielokątnych.
 */
function evalRectPoleSheetInto(
  x: number,
  y: number,
  z: number,
  axis: 'x' | 'y' | 'z',
  n0: number,
  h1: number,
  h2: number,
  sigma: number,
  out: Float64Array
): void {
  let u: number;
  let v: number;
  let w: number;
  if (axis === 'z') {
    u = x;
    v = y;
    w = z - n0;
  } else if (axis === 'x') {
    u = y;
    v = z;
    w = x - n0;
  } else {
    u = z;
    v = x;
    w = y - n0;
  }

  const w2 = w * w;
  const wSafe = w > -1e-8 && w < 1e-8 ? (w >= 0 ? 1e-8 : -1e-8) : w;
  let sumU = 0;
  let sumV = 0;
  let sumW = 0;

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
      sumU -= sgn * safeLogSum(dv, du2w2, r);
      sumV -= sgn * safeLogSum(du, dv2 + w2, r);
      sumW += sgn * Math.atan((du * dv) / (wSafe * r));
    }
  }

  const k = sigma / (4.0 * Math.PI);
  const bU = sumU * k;
  const bV = sumV * k;
  const bW = sumW * k;

  if (axis === 'z') {
    out[0] = bU;
    out[1] = bV;
    out[2] = bW;
  } else if (axis === 'x') {
    out[0] = bW;
    out[1] = bU;
    out[2] = bV;
  } else {
    out[0] = bV;
    out[1] = bW;
    out[2] = bU;
  }
}

const SHEET_TMP = new Float64Array(3);

/**
 * Dokładne pole 3D jednorodnie namagnesowanej kuli o promieniu R:
 * - wewnątrz kuli (r <= R): B = (2/3) * M
 * - na zewnątrz kuli (r > R): dokładne pole dipola kulistego B(r) = (R^3 / (3 * r^5)) * (3 * (M·r) * r - r^2 * M)
 */
function evalSphereLocalInto(
  x: number,
  y: number,
  z: number,
  R: number,
  mx: number,
  my: number,
  mz: number,
  out: Float64Array
): void {
  const r2 = x * x + y * y + z * z;
  const R2 = R * R;
  if (r2 <= R2) {
    const twoThirds = 2.0 / 3.0;
    out[0] = mx * twoThirds;
    out[1] = my * twoThirds;
    out[2] = mz * twoThirds;
    return;
  }
  const r = Math.sqrt(r2);
  const scale = (R2 * R) / (3.0 * r2 * r2 * r);
  const mDotR3 = 3.0 * (mx * x + my * y + mz * z);
  out[0] = scale * (mDotR3 * x - r2 * mx);
  out[1] = scale * (mDotR3 * y - r2 * my);
  out[2] = scale * (mDotR3 * z - r2 * mz);
}

function rotXY(x: number, y: number, cosA: number, sinA: number): [number, number] {
  return [x * cosA - y * sinA, x * sinA + y * cosA];
}

const HORSESHOE_OUT_TMP = new Float64Array(3);

/**
 * Ściśle bezźródłowy (div B = 0 tożsamościowo w całej przestrzeni powietrza i metalu) i gładki model podkowy klasycznej U:
 * dla ciągłego półkolistego jarzma o stałym namagnesowaniu stycznym M_arch * e_theta zachodzi tożsamościowo
 * div(M_arch * e_theta) = 0 wewnątrz całego łuku oraz M_arch · n = 0 na wszystkich zakrzywionych i płaskich ściankach bocznych!
 * Pole demagnetyzujące H = -grad Phi_m pochodzi więc ściśle z czterech płaskich prostokątnych arkuszy biegunowych
 * na czubkach i nasadach ramion (bez wielokątnych ząbków na łuku i bez zmiękczonych dipoli punktowych),
 * a wewnątrz metalu ramion i półkolistego jarzma dodawane jest dokładne lokalne namagnesowanie B = H + M.
 */
function evalHorseshoeLocalInto(
  xLoc: number,
  yLoc: number,
  zLoc: number,
  m: FerroMagnet,
  M0: number,
  outXYZ: Float64Array,
  yokeCouplingEta = 0.88
): void {
  const dHalfSep = Math.max(6, m.sizeMm);
  const wHalf = Math.max(2, m.thicknessMm * 0.55);
  const legHalf = Math.max(12, dHalfSep * 1.15) * 0.5;
  const includeArch = m.hasArchYoke !== false;
  const effEta = includeArch ? yokeCouplingEta : 0.0;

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

  let hp = 0;
  let hq = 0;
  let hr = 0;

  // 1. Czołowy biegun N prawego ramienia (p = +dHalfSep, q = +legHalf, sigma = +M0)
  evalRectPoleSheetInto(r, p - dHalfSep, q, 'z', legHalf, wHalf, wHalf, M0, SHEET_TMP);
  hr += SHEET_TMP[0];
  hp += SHEET_TMP[1];
  hq += SHEET_TMP[2];

  // 2. Czołowy biegun S lewego ramienia (p = -dHalfSep, q = +legHalf, sigma = -M0)
  evalRectPoleSheetInto(r, p + dHalfSep, q, 'z', legHalf, wHalf, wHalf, -M0, SHEET_TMP);
  hr += SHEET_TMP[0];
  hp += SHEET_TMP[1];
  hq += SHEET_TMP[2];

  // 3. Resztkowy strumień rozproszenia na styku nasad ramion z półkolistym jarzmem (q = -legHalf, suma ładunków === 0)
  const backLeakSigma = (1.0 - effEta) * M0;
  if (Math.abs(backLeakSigma) > 1e-9) {
    evalRectPoleSheetInto(r, p - dHalfSep, q, 'z', -legHalf, wHalf, wHalf, -backLeakSigma, SHEET_TMP);
    hr += SHEET_TMP[0];
    hp += SHEET_TMP[1];
    hq += SHEET_TMP[2];

    evalRectPoleSheetInto(r, p + dHalfSep, q, 'z', -legHalf, wHalf, wHalf, backLeakSigma, SHEET_TMP);
    hr += SHEET_TMP[0];
    hp += SHEET_TMP[1];
    hq += SHEET_TMP[2];
  }

  // 4. Dokładne wnętrze B = H + M wewnątrz litego metalu ramion i gładkiego półkolistego jarzma (div M_arch === 0)
  if (Math.abs(r) <= wHalf) {
    if (Math.abs(q) <= legHalf) {
      if (Math.abs(p - dHalfSep) <= wHalf) {
        hq += M0;
      } else if (Math.abs(p + dHalfSep) <= wHalf) {
        hq -= M0;
      }
    } else if (includeArch && q < -legHalf) {
      const dq = q + legHalf;
      const rho = Math.hypot(p, dq);
      if (rho > 1e-6 && Math.abs(rho - dHalfSep) <= wHalf) {
        const mArch = M0 * effEta;
        hp += (-dq / rho) * mArch;
        hq += (p / rho) * mArch;
      }
    }
  }

  if (m.orientation === 'sideways') {
    outXYZ[0] = hq;
    outXYZ[1] = hp;
    outXYZ[2] = hr;
  } else if (m.orientation === 'diametric') {
    outXYZ[0] = hp;
    outXYZ[1] = hq;
    outXYZ[2] = hr;
  } else {
    outXYZ[0] = hp;
    outXYZ[1] = hr;
    outXYZ[2] = hq;
  }
}

export function evalSingleFerroMagnet3D(
  X: number,
  Y: number,
  Z: number,
  m: FerroMagnet,
  zGapMm = FERROCELL_GLASS_GAP_MM
): { bx: number; by: number; bz: number } {
  const centerX = m.x;
  const centerY = -m.y;
  const physYawRad = (-m.angleDeg * Math.PI) / 180.0;
  const cosYaw = Math.cos(physYawRad);
  const sinYaw = Math.sin(physYawRad);

  const dx = X - centerX;
  const dy = Y - centerY;
  const [xLoc, yLoc] = rotXY(dx, dy, cosYaw, -sinYaw);

  const M0 = m.remanenceGauss * m.polaritySign;
  const gap = Math.max(0.2, zGapMm);

  if (m.shape === 'cylinder') {
    const R = Math.max(2, m.sizeMm);
    const L = Math.max(2, m.thicknessMm);
    if (m.orientation === 'polar') {
      const zCenter = -gap - L;
      const res = evalCylinderAxialLocal(xLoc, yLoc, Z - zCenter, R, L, M0);
      const [bxW, byW] = rotXY(res.bx, res.by, cosYaw, sinYaw);
      return { bx: bxW, by: byW, bz: res.bz };
    }
    if (m.orientation === 'diametric') {
      const zCenter = -gap - L;
      const res = evalCylinderDiametricLocal(xLoc, yLoc, Z - zCenter, R, L, 0, M0);
      const [bxW, byW] = rotXY(res.bx, res.by, cosYaw, sinYaw);
      return { bx: bxW, by: byW, bz: res.bz };
    }
    const zCenter = -gap - R;
    const zRel = Z - zCenter;
    const resCyl = evalCylinderAxialLocal(-zRel, yLoc, xLoc, R, L, M0);
    const [bxW, byW] = rotXY(resCyl.bz, resCyl.by, cosYaw, sinYaw);
    return { bx: bxW, by: byW, bz: -resCyl.bx };
  }

  if (m.shape === 'ring') {
    const rOut = Math.max(4, m.sizeMm);
    const ratio = Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
    const rIn = rOut * ratio;
    const L = Math.max(2, m.thicknessMm);

    if (m.orientation === 'polar') {
      const zCenter = -gap - L;
      const zLoc = Z - zCenter;
      const outer = evalCylinderAxialLocal(xLoc, yLoc, zLoc, rOut, L, M0);
      const inner = evalCylinderAxialLocal(xLoc, yLoc, zLoc, rIn, L, M0);
      const [bxW, byW] = rotXY(outer.bx - inner.bx, outer.by - inner.by, cosYaw, sinYaw);
      return { bx: bxW, by: byW, bz: outer.bz - inner.bz };
    }

    if (m.orientation === 'diametric') {
      const zCenter = -gap - L;
      const zLoc = Z - zCenter;
      const outer = evalCylinderDiametricLocal(xLoc, yLoc, zLoc, rOut, L, 0, M0);
      const inner = evalCylinderDiametricLocal(xLoc, yLoc, zLoc, rIn, L, 0, M0);
      const [bxW, byW] = rotXY(outer.bx - inner.bx, outer.by - inner.by, cosYaw, sinYaw);
      return { bx: bxW, by: byW, bz: outer.bz - inner.bz };
    }

    const zCenter = -gap - rOut;
    const zRel = Z - zCenter;
    const outer = evalCylinderAxialLocal(-zRel, yLoc, xLoc, rOut, L, M0);
    const inner = evalCylinderAxialLocal(-zRel, yLoc, xLoc, rIn, L, M0);
    const [bxW, byW] = rotXY(outer.bz - inner.bz, outer.by - inner.by, cosYaw, sinYaw);
    return { bx: bxW, by: byW, bz: -(outer.bx - inner.bx) };
  }

  if (m.shape === 'cuboid' || m.shape === 'cube') {
    const b3d = getMagnet3DBounds(m);
    const zCenter = -gap - b3d.localHalfZ;
    const res = evalBoxExactLocal(xLoc, yLoc, Z - zCenter, m, M0);
    const [bxW, byW] = rotXY(res.bx, res.by, cosYaw, sinYaw);
    return { bx: bxW, by: byW, bz: res.bz };
  }

  if (m.shape === 'sphere') {
    const R = Math.max(2, m.sizeMm);
    const zCenter = -gap - R;
    const mx = m.orientation === 'sideways' ? M0 : 0;
    const my = m.orientation === 'diametric' ? M0 : 0;
    const mz = m.orientation === 'polar' ? M0 : 0;
    evalSphereLocalInto(xLoc, yLoc, Z - zCenter, R, mx, my, mz, SHEET_TMP);
    const [bxW, byW] = rotXY(SHEET_TMP[0], SHEET_TMP[1], cosYaw, sinYaw);
    return { bx: bxW, by: byW, bz: SHEET_TMP[2] };
  }

  const dHalfSep = Math.max(6, m.sizeMm);
  const wHalf = Math.max(2, m.thicknessMm * 0.55);
  const legLen = Math.max(12, dHalfSep * 1.15);
  const zCenter = m.orientation === 'polar' ? -gap - legLen * 0.5 : -gap - wHalf;
  evalHorseshoeLocalInto(xLoc, yLoc, Z - zCenter, m, M0, HORSESHOE_OUT_TMP);
  const [bxW, byW] = rotXY(HORSESHOE_OUT_TMP[0], HORSESHOE_OUT_TMP[1], cosYaw, sinYaw);
  return { bx: bxW, by: byW, bz: HORSESHOE_OUT_TMP[2] };
}

export interface Magnet3DBounds {
  localHalfX: number;
  localHalfY: number;
  localHalfZ: number;
  xMinLoc: number;
  xMaxLoc: number;
  yMinLoc: number;
  yMaxLoc: number;
  zMinLoc: number;
  zMaxLoc: number;
  worldHalfX: number;
  worldHalfY: number;
}

/**
 * Pełne wymiary bryły 3D magnesu w jego lokalnym układzie (xLoc, yLoc, zLoc) oraz
 * obwiednia po obrocie o angleDeg w przestrzeni (X, Y, Z).
 */
export function getMagnet3DBounds(m: FerroMagnet): Magnet3DBounds {
  let localHalfX: number;
  let localHalfY: number;
  let localHalfZ: number;
  let archMinusX = 0;
  let archMinusY = 0;
  let archMinusZ = 0;

  if (m.shape === 'cylinder' || m.shape === 'ring') {
    const R = Math.max(m.shape === 'ring' ? 4 : 2, m.sizeMm);
    const L = Math.max(2, m.thicknessMm);
    if (m.orientation === 'sideways') {
      localHalfX = L;
      localHalfY = R;
      localHalfZ = R;
    } else {
      localHalfX = R;
      localHalfY = R;
      localHalfZ = L;
    }
  } else if (m.shape === 'cuboid' || m.shape === 'cube') {
    const a = Math.max(0.5, m.sizeMm);
    const b = m.shape === 'cube' ? a : Math.max(0.4, m.thicknessMm);
    const c =
      m.shape === 'cube'
        ? a
        : m.heightMm !== undefined
          ? Math.max(0.4, m.heightMm)
          : Math.max(2.5, m.thicknessMm * 0.9);
    if (m.edgeOn) {
      if (m.orientation === 'diametric') {
        localHalfX = (a + c) * Math.SQRT1_2;
        localHalfY = b;
        localHalfZ = (a + c) * Math.SQRT1_2;
      } else {
        localHalfX = a;
        localHalfY = (b + c) * Math.SQRT1_2;
        localHalfZ = (b + c) * Math.SQRT1_2;
      }
    } else {
      localHalfX = a;
      localHalfY = b;
      localHalfZ = c;
    }
  } else if (m.shape === 'sphere') {
    const R = Math.max(2, m.sizeMm);
    localHalfX = R;
    localHalfY = R;
    localHalfZ = R;
  } else {
    const d = Math.max(6, m.sizeMm);
    const w = Math.max(2, m.thicknessMm * 0.55);
    const legLen = Math.max(12, d * 1.15);
    const archSpan = m.hasArchYoke !== false ? d + w : 0;
    if (m.orientation === 'sideways') {
      localHalfX = legLen * 0.5;
      localHalfY = d + w;
      localHalfZ = w;
      archMinusX = archSpan;
    } else if (m.orientation === 'diametric') {
      localHalfX = d + w;
      localHalfY = legLen * 0.5;
      localHalfZ = w;
      archMinusY = archSpan;
    } else {
      localHalfX = d + w;
      localHalfY = w;
      localHalfZ = legLen * 0.5;
      archMinusZ = archSpan;
    }
  }

  const xMinLoc = -localHalfX - archMinusX;
  const xMaxLoc = localHalfX;
  const yMinLoc = -localHalfY - archMinusY;
  const yMaxLoc = localHalfY;
  const zMinLoc = -localHalfZ - archMinusZ;
  const zMaxLoc = localHalfZ;

  const physYawRad = (-m.angleDeg * Math.PI) / 180.0;
  const cosYaw = Math.cos(physYawRad);
  const sinYaw = Math.sin(physYawRad);
  const c = Math.abs(cosYaw);
  const s = Math.abs(sinYaw);

  let worldHalfX: number;
  let worldHalfY: number;

  if (
    m.shape === 'sphere' ||
    ((m.shape === 'cylinder' || m.shape === 'ring') && m.orientation !== 'sideways')
  ) {
    // Kula oraz stojący walec/pierścień mają przekrój kołowy o promieniu R niezależnie od kąta obrotu
    worldHalfX = localHalfX;
    worldHalfY = localHalfY;
  } else {
    const maxAbsXLoc = Math.max(Math.abs(xMinLoc), Math.abs(xMaxLoc));
    const maxAbsYLoc = Math.max(Math.abs(yMinLoc), Math.abs(yMaxLoc));
    worldHalfX = maxAbsXLoc * c + maxAbsYLoc * s;
    worldHalfY = maxAbsXLoc * s + maxAbsYLoc * c;
  }

  return {
    localHalfX,
    localHalfY,
    localHalfZ,
    xMinLoc,
    xMaxLoc,
    yMinLoc,
    yMaxLoc,
    zMinLoc,
    zMaxLoc,
    worldHalfX,
    worldHalfY,
  };
}

export interface Magnet3DPlacement {
  cx: number;
  cy: number;
  cz: number;
  xMinW: number;
  xMaxW: number;
  yMinW: number;
  yMaxW: number;
  zMinW: number;
  zMaxW: number;
  bounds: Magnet3DBounds;
}

export interface FerroAssembly3DLayout {
  placements: Magnet3DPlacement[];
  zSheetMm: number;
  zBackSheetMm: number;
  yTopSheetMm: number;
  ySheetMm: number;
  xSheetMm: number;
  xLeftSheetMm: number;
  gapMm: number;
}

/**
 * Dokładna funkcja podparcia (zasięg powierzchni zakrzywionej lub wielościennej bryły 3D)
 * wzdłuż jednostkowego kierunku poziomego (nx, ny) w układzie świata. Eliminuje pozorne narożniki
 * prostokątnej ramki przy obrocie okrągłych walców, pierścieni oraz półkolistego łuku podkowy U.
 */
function evalHorizontalSupportMm(
  m: FerroMagnet,
  b: Magnet3DBounds,
  cosYaw: number,
  sinYaw: number,
  nx: number,
  ny: number
): number {
  if (
    m.shape === 'sphere' ||
    ((m.shape === 'cylinder' || m.shape === 'ring') && m.orientation !== 'sideways')
  ) {
    return b.localHalfX;
  }

  const nxLoc = nx * cosYaw + ny * sinYaw;
  const nyLoc = -nx * sinYaw + ny * cosYaw;

  if ((m.shape === 'cylinder' || m.shape === 'ring') && m.orientation === 'sideways') {
    return b.localHalfX * Math.abs(nxLoc) + b.localHalfY * Math.abs(nyLoc);
  }

  if (m.shape === 'cuboid' || m.shape === 'cube') {
    return b.localHalfX * Math.abs(nxLoc) + b.localHalfY * Math.abs(nyLoc);
  }

  // shape === 'horseshoe' — półkoliste jarzmo wystaje wyłącznie po stronie grzbietu (nxLoc < 0 lub nyLoc < 0),
  // natomiast po stronie otwartych biegunów (nxLoc >= 0 lub nyLoc >= 0) styk wyznaczają same czubki ramion!
  const hasArch = m.hasArchYoke !== false;
  if (m.orientation === 'sideways') {
    const legHalf = b.localHalfX;
    const rArch = b.localHalfY;
    if (hasArch && nxLoc < 0) {
      return -legHalf * nxLoc + rArch;
    }
    return legHalf * Math.abs(nxLoc) + rArch * Math.abs(nyLoc);
  }
  if (m.orientation === 'diametric') {
    const rArch = b.localHalfX;
    const legHalf = b.localHalfY;
    if (hasArch && nyLoc < 0) {
      return -legHalf * nyLoc + rArch;
    }
    return rArch * Math.abs(nxLoc) + legHalf * Math.abs(nyLoc);
  }

  return b.localHalfX * Math.abs(nxLoc) + b.localHalfY * Math.abs(nyLoc);
}

/**
 * Wyznacza spójne położenie wszystkich magnesów w przestrzeni 3D (X = lewo/prawo ekranu,
 * Y = dół/góra monitora, Z = w głąb / do widza) oraz położenie trzech stycznych tafli soczewki:
 * - xy (widok główny z przodu): Z = zSheetMm (styczna z przodu +Z do najbliższego magnesu)
 * - xz (widok pionowy z lewego boku): X = xLeftSheetMm (styczna z lewej -X do skrajnego lewego magnesu)
 * - zy (widok pionowy z prawego boku): X = xSheetMm (styczna z prawej +X do skrajnego prawego magnesu)
 * Wszystkie trzy tafle dzielą tę samą pionową oś monitora Y, więc ruch obiektu w górę/dół na ekranie
 * przesuwa go identycznie w górę/dół na wszystkich trzech soczewkach jednocześnie.
 */
export function getAssembly3DLayout(
  magnets: FerroMagnet[],
  onGlass: boolean
): FerroAssembly3DLayout {
  const gapMm = onGlass ? FERROCELL_GLASS_GAP_MM : FERROCELL_UNDER_GAP_MM;
  if (magnets.length === 0) {
    return {
      placements: [],
      zSheetMm: gapMm,
      zBackSheetMm: -gapMm,
      yTopSheetMm: gapMm,
      ySheetMm: -gapMm,
      xSheetMm: gapMm,
      xLeftSheetMm: -gapMm,
      gapMm,
    };
  }

  const boundsList = magnets.map(getMagnet3DBounds);
  let maxHz = 0;
  for (let i = 0; i < boundsList.length; i++) {
    if (boundsList[i].localHalfZ > maxHz) maxHz = boundsList[i].localHalfZ;
  }

  let highestTopZ = -Infinity;
  let lowestBottomZ = Infinity;
  let highestTopY = -Infinity;
  let frontMostY = Infinity;
  let rightMostX = -Infinity;
  let leftMostX = Infinity;

  const placements: Magnet3DPlacement[] = new Array(magnets.length);
  for (let i = 0; i < magnets.length; i++) {
    const m = magnets[i];
    const b = boundsList[i];
    const cx = m.x;
    const cy = -m.y;
    const cz = maxHz - b.localHalfZ + (m.z ?? 0);

    const physYawRad = (-m.angleDeg * Math.PI) / 180.0;
    const cosYaw = Math.cos(physYawRad);
    const sinYaw = Math.sin(physYawRad);

    const xMaxW = cx + evalHorizontalSupportMm(m, b, cosYaw, sinYaw, 1, 0);
    const xMinW = cx - evalHorizontalSupportMm(m, b, cosYaw, sinYaw, -1, 0);
    const yMaxW = cy + evalHorizontalSupportMm(m, b, cosYaw, sinYaw, 0, 1);
    const yMinW = cy - evalHorizontalSupportMm(m, b, cosYaw, sinYaw, 0, -1);
    const zMinW = cz + b.zMinLoc;
    const zMaxW = cz + b.zMaxLoc;

    if (yMaxW > highestTopY) highestTopY = yMaxW;
    if (yMinW < frontMostY) frontMostY = yMinW;
    if (xMaxW > rightMostX) rightMostX = xMaxW;
    if (xMinW < leftMostX) leftMostX = xMinW;
    if (zMaxW > highestTopZ) highestTopZ = zMaxW;
    if (zMinW < lowestBottomZ) lowestBottomZ = zMinW;

    placements[i] = {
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
    };
  }

  return {
    placements,
    zSheetMm: highestTopZ + gapMm,
    zBackSheetMm: lowestBottomZ - gapMm,
    yTopSheetMm: highestTopY + gapMm,
    ySheetMm: frontMostY - gapMm,
    xSheetMm: rightMostX + gapMm,
    xLeftSheetMm: leftMostX - gapMm,
    gapMm,
  };
}

/**
 * Dokładne pole 3D pojedynczego magnesu o środku bryły w (cx, cy, cz) liczone w punkcie świata (X, Y, Z).
 */
export function evalMagnetAt3DCenter(
  X: number,
  Y: number,
  Z: number,
  cx: number,
  cy: number,
  cz: number,
  m: FerroMagnet
): { bx: number; by: number; bz: number } {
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
    if (m.orientation === 'polar') {
      const res = evalCylinderAxialLocal(xLoc, yLoc, zLoc, R, L, M0);
      const [bxW, byW] = rotXY(res.bx, res.by, cosYaw, sinYaw);
      return { bx: bxW, by: byW, bz: res.bz };
    }
    if (m.orientation === 'diametric') {
      const res = evalCylinderDiametricLocal(xLoc, yLoc, zLoc, R, L, 0, M0);
      const [bxW, byW] = rotXY(res.bx, res.by, cosYaw, sinYaw);
      return { bx: bxW, by: byW, bz: res.bz };
    }
    const resCyl = evalCylinderAxialLocal(-zLoc, yLoc, xLoc, R, L, M0);
    const [bxW, byW] = rotXY(resCyl.bz, resCyl.by, cosYaw, sinYaw);
    return { bx: bxW, by: byW, bz: -resCyl.bx };
  }

  if (m.shape === 'ring') {
    const rOut = Math.max(4, m.sizeMm);
    const ratio = Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
    const rIn = rOut * ratio;
    const L = Math.max(2, m.thicknessMm);

    if (m.orientation === 'polar') {
      const outer = evalCylinderAxialLocal(xLoc, yLoc, zLoc, rOut, L, M0);
      const inner = evalCylinderAxialLocal(xLoc, yLoc, zLoc, rIn, L, M0);
      const [bxW, byW] = rotXY(outer.bx - inner.bx, outer.by - inner.by, cosYaw, sinYaw);
      return { bx: bxW, by: byW, bz: outer.bz - inner.bz };
    }
    if (m.orientation === 'diametric') {
      const outer = evalCylinderDiametricLocal(xLoc, yLoc, zLoc, rOut, L, 0, M0);
      const inner = evalCylinderDiametricLocal(xLoc, yLoc, zLoc, rIn, L, 0, M0);
      const [bxW, byW] = rotXY(outer.bx - inner.bx, outer.by - inner.by, cosYaw, sinYaw);
      return { bx: bxW, by: byW, bz: outer.bz - inner.bz };
    }
    const outer = evalCylinderAxialLocal(-zLoc, yLoc, xLoc, rOut, L, M0);
    const inner = evalCylinderAxialLocal(-zLoc, yLoc, xLoc, rIn, L, M0);
    const [bxW, byW] = rotXY(outer.bz - inner.bz, outer.by - inner.by, cosYaw, sinYaw);
    return { bx: bxW, by: byW, bz: -(outer.bx - inner.bx) };
  }

  if (m.shape === 'cuboid' || m.shape === 'cube') {
    const res = evalBoxExactLocal(xLoc, yLoc, zLoc, m, M0);
    const [bxW, byW] = rotXY(res.bx, res.by, cosYaw, sinYaw);
    return { bx: bxW, by: byW, bz: res.bz };
  }

  if (m.shape === 'sphere') {
    const R = Math.max(2, m.sizeMm);
    const mx = m.orientation === 'sideways' ? M0 : 0;
    const my = m.orientation === 'diametric' ? M0 : 0;
    const mz = m.orientation === 'polar' ? M0 : 0;
    evalSphereLocalInto(xLoc, yLoc, zLoc, R, mx, my, mz, SHEET_TMP);
    const [bxW, byW] = rotXY(SHEET_TMP[0], SHEET_TMP[1], cosYaw, sinYaw);
    return { bx: bxW, by: byW, bz: SHEET_TMP[2] };
  }

  evalHorseshoeLocalInto(xLoc, yLoc, zLoc, m, M0, HORSESHOE_OUT_TMP);
  const [bxW, byW] = rotXY(HORSESHOE_OUT_TMP[0], HORSESHOE_OUT_TMP[1], cosYaw, sinYaw);
  return { bx: bxW, by: byW, bz: HORSESHOE_OUT_TMP[2] };
}

export function sampleFerroFieldAtMm(
  uMm: number,
  vScreenMm: number,
  magnets: FerroMagnet[],
  onGlass = true,
  plane: FerroViewPlane = 'xy'
): { bx: number; by: number; bz: number; bParallel: number; bTotal: number; poleSign: number } {
  const layout = getAssembly3DLayout(magnets, onGlass);
  const u = uMm;
  const vUp = -vScreenMm;

  let X: number;
  let Y: number;
  let Z: number;
  if (plane === 'xy') {
    X = u;
    Y = vUp;
    Z = layout.zSheetMm;
  } else if (plane === 'xy_back') {
    X = -u;
    Y = vUp;
    Z = layout.zBackSheetMm;
  } else if (plane === 'xz') {
    X = layout.xLeftSheetMm;
    Y = vUp;
    Z = u;
  } else if (plane === 'zy') {
    X = layout.xSheetMm;
    Y = vUp;
    Z = -u;
  } else if (plane === 'yx_top') {
    X = u;
    Y = layout.yTopSheetMm;
    Z = -vUp;
  } else {
    X = u;
    Y = layout.ySheetMm;
    Z = vUp;
  }

  let bxW = 0;
  let byW = 0;
  let bzW = 0;

  for (let i = 0; i < magnets.length; i++) {
    const pl = layout.placements[i];
    const c = evalMagnetAt3DCenter(X, Y, Z, pl.cx, pl.cy, pl.cz, magnets[i]);
    bxW += c.bx;
    byW += c.by;
    bzW += c.bz;
  }

  let bx: number;
  let by: number;
  let bz: number;
  if (plane === 'xy') {
    bx = bxW;
    by = byW;
    bz = bzW;
  } else if (plane === 'xy_back') {
    bx = -bxW;
    by = byW;
    bz = -bzW;
  } else if (plane === 'xz') {
    bx = bzW;
    by = byW;
    bz = -bxW;
  } else if (plane === 'zy') {
    bx = -bzW;
    by = byW;
    bz = bxW;
  } else if (plane === 'yx_top') {
    bx = bxW;
    by = -bzW;
    bz = byW;
  } else {
    bx = bxW;
    by = bzW;
    bz = -byW;
  }

  const poleSamples = buildFastPoleSignSamples(magnets, layout);
  const poleSign = evalPoleSignFromSamples(X, Y, Z, poleSamples);

  const bParallel = Math.hypot(bx, by);
  const bTotal = Math.hypot(bParallel, bz);
  return { bx, by, bz, bParallel, bTotal, poleSign };
}

const FAST_OUT = new Float64Array(3);
const INV_4_PI = 1.0 / (4.0 * Math.PI);

/**
 * Dokładne pole 3D sztabki lub sześcianu z opcjonalnym obrotem bryły o 45° na krawędź (układ Kena Wheelera).
 */
function evalBoxExactLocal(
  xLoc: number,
  yLoc: number,
  zLoc: number,
  m: FerroMagnet,
  M0: number
): { bx: number; by: number; bz: number } {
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

  if (!m.edgeOn) {
    return evalCuboidLocal(xLoc, yLoc, zLoc, a, b, c, mx, my, mz);
  }

  if (m.orientation === 'diametric') {
    const xB = (xLoc + zLoc) * Math.SQRT1_2;
    const zB = (-xLoc + zLoc) * Math.SQRT1_2;
    const res = evalCuboidLocal(xB, yLoc, zB, a, b, c, 0, M0, 0);
    return {
      bx: (res.bx - res.bz) * Math.SQRT1_2,
      by: res.by,
      bz: (res.bx + res.bz) * Math.SQRT1_2,
    };
  }

  const yB = (yLoc + zLoc) * Math.SQRT1_2;
  const zB = (-yLoc + zLoc) * Math.SQRT1_2;
  const res = evalCuboidLocal(xLoc, yB, zB, a, b, c, mx, 0, mz);
  return {
    bx: res.bx,
    by: (res.by - res.bz) * Math.SQRT1_2,
    bz: (res.by + res.bz) * Math.SQRT1_2,
  };
}

function evalBoxFastInto(
  xLoc: number,
  yLoc: number,
  zLoc: number,
  a: number,
  b: number,
  c: number,
  mx: number,
  my: number,
  mz: number,
  edgeOn: boolean,
  isDiametric: boolean
): void {
  if (!edgeOn) {
    evalCuboidFastInto(xLoc, yLoc, zLoc, a, b, c, mx, my, mz);
    return;
  }
  if (isDiametric) {
    const xB = (xLoc + zLoc) * Math.SQRT1_2;
    const zB = (-xLoc + zLoc) * Math.SQRT1_2;
    evalCuboidFastInto(xB, yLoc, zB, a, b, c, 0, my, 0);
    const bxB = FAST_OUT[0];
    const bzB = FAST_OUT[2];
    FAST_OUT[0] = (bxB - bzB) * Math.SQRT1_2;
    FAST_OUT[2] = (bxB + bzB) * Math.SQRT1_2;
    return;
  }
  const yB = (yLoc + zLoc) * Math.SQRT1_2;
  const zB = (-yLoc + zLoc) * Math.SQRT1_2;
  evalCuboidFastInto(xLoc, yB, zB, a, b, c, mx, 0, mz);
  const byB = FAST_OUT[1];
  const bzB = FAST_OUT[2];
  FAST_OUT[1] = (byB - bzB) * Math.SQRT1_2;
  FAST_OUT[2] = (byB + bzB) * Math.SQRT1_2;
}

/**
 * Bez-alokacyjna wersja evalCuboidLocal zapisująca wynik do FAST_OUT (bx, by, bz).
 * Dla punktów odległych od bryły (> 6 * maxDim) przełącza się na dokładny wzór dipola objętościowego.
 */
function evalCuboidFastInto(
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
  mx: number,
  my: number,
  mz: number
): void {
  const maxDim = a > b ? (a > c ? a : c) : b > c ? b : c;
  const r2Center = x * x + y * y + z * z;
  const farInner = 7.0 * maxDim;
  const farOuter = 10.0 * maxDim;
  if (r2Center > farOuter * farOuter) {
    const invR = 1.0 / Math.sqrt(r2Center);
    const invR2 = 1.0 / r2Center;
    const invR3 = invR * invR2;
    const volOver4Pi = (2.0 * a * b * c) / Math.PI;
    const pmx = mx * volOver4Pi;
    const pmy = my * volOver4Pi;
    const pmz = mz * volOver4Pi;
    const dot3 = 3.0 * (pmx * x + pmy * y + pmz * z) * invR2;
    FAST_OUT[0] = (dot3 * x - pmx) * invR3;
    FAST_OUT[1] = (dot3 * y - pmy) * invR3;
    FAST_OUT[2] = (dot3 * z - pmz) * invR3;
    return;
  }

  let nxx = 0;
  let nyy = 0;
  let nzz = 0;
  let nxy = 0;
  let nxz = 0;
  let nyz = 0;

  for (let ix = 0; ix < 2; ix++) {
    const sx = ix === 0 ? -1 : 1;
    const dx = x - sx * a;
    const dx2 = dx * dx;
    const dxSafe = dx > -1e-8 && dx < 1e-8 ? (dx >= 0 ? 1e-8 : -1e-8) : dx;
    for (let iy = 0; iy < 2; iy++) {
      const sy = iy === 0 ? -1 : 1;
      const dy = y - sy * b;
      const dy2 = dy * dy;
      const dySafe = dy > -1e-8 && dy < 1e-8 ? (dy >= 0 ? 1e-8 : -1e-8) : dy;
      const dx2dy2 = dx2 + dy2;
      const sxy = sx * sy;
      for (let iz = 0; iz < 2; iz++) {
        const sz = iz === 0 ? -1 : 1;
        const dz = z - sz * c;
        const dz2 = dz * dz;
        const sgn = sxy * sz;
        const r = Math.sqrt(dx2dy2 + dz2 + 1e-8);
        const dzSafe = dz > -1e-8 && dz < 1e-8 ? (dz >= 0 ? 1e-8 : -1e-8) : dz;

        if (mx !== 0) {
          nxx -= sgn * Math.atan((dy * dz) / (dxSafe * r));
          nxy += sgn * safeLogSum(dz, dx2dy2, r);
          nxz += sgn * safeLogSum(dy, dx2 + dz2, r);
        }
        if (my !== 0) {
          nyy -= sgn * Math.atan((dz * dx) / (dySafe * r));
          if (mx === 0) {
            nxy += sgn * safeLogSum(dz, dx2dy2, r);
          }
          nyz += sgn * safeLogSum(dx, dy2 + dz2, r);
        }
        if (mz !== 0) {
          nzz -= sgn * Math.atan((dx * dy) / (dzSafe * r));
          if (mx === 0) {
            nxz += sgn * safeLogSum(dy, dx2 + dz2, r);
          }
          if (my === 0) {
            nyz += sgn * safeLogSum(dx, dy2 + dz2, r);
          }
        }
      }
    }
  }

  nxx *= INV_4_PI;
  nyy *= INV_4_PI;
  nzz *= INV_4_PI;
  nxy *= INV_4_PI;
  nxz *= INV_4_PI;
  nyz *= INV_4_PI;

  const inside = Math.abs(x) < a && Math.abs(y) < b && Math.abs(z) < c;
  const bxExact = -(nxx * mx + nxy * my + nxz * mz) + (inside ? mx : 0);
  const byExact = -(nxy * mx + nyy * my + nyz * mz) + (inside ? my : 0);
  const bzExact = -(nxz * mx + nyz * my + nzz * mz) + (inside ? mz : 0);

  if (r2Center > farInner * farInner) {
    const rDist = Math.sqrt(r2Center);
    const u = (rDist - farInner) / (farOuter - farInner);
    const w = u * u * (3.0 - 2.0 * u);
    const invR2 = 1.0 / r2Center;
    const invR3 = invR2 / rDist;
    const volOver4Pi = (2.0 * a * b * c) / Math.PI;
    const pmx = mx * volOver4Pi;
    const pmy = my * volOver4Pi;
    const pmz = mz * volOver4Pi;
    const dot3 = 3.0 * (pmx * x + pmy * y + pmz * z) * invR2;
    FAST_OUT[0] = bxExact + ((dot3 * x - pmx) * invR3 - bxExact) * w;
    FAST_OUT[1] = byExact + ((dot3 * y - pmy) * invR3 - byExact) * w;
    FAST_OUT[2] = bzExact + ((dot3 * z - pmz) * invR3 - bzExact) * w;
    return;
  }

  FAST_OUT[0] = bxExact;
  FAST_OUT[1] = byExact;
  FAST_OUT[2] = bzExact;
}

// Stałe tablice pomocnicze dla 1D radialnych LUT-ów walców i pierścieni (0..50 mm co 0.25 mm + 50..290 mm co 2 mm)
const LUT_INNER_COUNT = 200;
const LUT_INNER_MAX = 50.0;
const LUT_INNER_STEP = LUT_INNER_MAX / LUT_INNER_COUNT; // 0.25 mm
const LUT_OUTER_COUNT = 120;
const LUT_OUTER_STEP = 2.0; // 50..290 mm
const LUT_TOTAL = LUT_INNER_COUNT + LUT_OUTER_COUNT + 1;

const LUT_BRHO = new Float64Array(LUT_TOTAL);
const LUT_BPHI = new Float64Array(LUT_TOTAL);
const LUT_BZ = new Float64Array(LUT_TOTAL);

function lutIndexToRho(idx: number): number {
  if (idx <= LUT_INNER_COUNT) {
    return idx * LUT_INNER_STEP;
  }
  return LUT_INNER_MAX + (idx - LUT_INNER_COUNT) * LUT_OUTER_STEP;
}

function sampleLutFloat(arr: Float64Array, rho: number): number {
  if (rho <= LUT_INNER_MAX) {
    const f = rho * (1.0 / LUT_INNER_STEP);
    const i = f | 0;
    if (i >= LUT_INNER_COUNT) return arr[LUT_INNER_COUNT];
    const t = f - i;
    return arr[i] + (arr[i + 1] - arr[i]) * t;
  }
  const f = LUT_INNER_COUNT + (rho - LUT_INNER_MAX) * (1.0 / LUT_OUTER_STEP);
  const i = f | 0;
  if (i >= LUT_TOTAL - 1) return arr[LUT_TOTAL - 1];
  const t = f - i;
  return arr[i] + (arr[i + 1] - arr[i]) * t;
}

function accumulateMagnetToGrid(
  packedRGBA: Float32Array,
  cols: number,
  rows: number,
  minX: number,
  dxStep: number,
  minY: number,
  dyStep: number,
  m: FerroMagnet,
  zGap: number,
  lensShape: FerroLensShape
): void {
  const centerX = m.x;
  const centerY = -m.y;
  const physYawRad = (-m.angleDeg * Math.PI) / 180.0;
  const cosYaw = Math.cos(physYawRad);
  const sinYaw = Math.sin(physYawRad);
  const M0 = m.remanenceGauss * m.polaritySign;
  const gap = Math.max(0.2, zGap);
  const isSquare = lensShape === 'square';
  const cullR2 = (FERROCELL_RADIUS_MM + 3.0) * (FERROCELL_RADIUS_MM + 3.0);
  const cullHalf = FERROCELL_HALF_SIDE_MM + 3.5;

  // 1. WALEC lub PIERŚCIEŃ w osi Z (polar) — pełna symetria osiowa 1D LUT (60x szybciej, dokładność ~0.001%)
  if ((m.shape === 'cylinder' || m.shape === 'ring') && m.orientation === 'polar') {
    const rOut = Math.max(m.shape === 'ring' ? 4 : 2, m.sizeMm);
    const rIn =
      m.shape === 'ring'
        ? rOut * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5))
        : 0;
    const L = Math.max(2, m.thicknessMm);
    const zRel = gap + L;

    for (let k = 0; k < LUT_TOTAL; k++) {
      const rho = lutIndexToRho(k);
      const outer = evalCylinderAxialLocal(rho, 0, zRel, rOut, L, M0);
      if (rIn > 0) {
        const inner = evalCylinderAxialLocal(rho, 0, zRel, rIn, L, M0);
        LUT_BRHO[k] = outer.bx - inner.bx;
        LUT_BZ[k] = outer.bz - inner.bz;
      } else {
        LUT_BRHO[k] = outer.bx;
        LUT_BZ[k] = outer.bz;
      }
    }

    for (let r = 0; r < rows; r++) {
      const Y = -(minY + r * dyStep);
      if (isSquare && Math.abs(Y) > cullHalf) continue;
      const dy = Y - centerY;
      const y2 = Y * Y;
      const rowOff = r * cols;
      for (let c = 0; c < cols; c++) {
        const X = minX + c * dxStep;
        if (isSquare ? Math.abs(X) > cullHalf : X * X + y2 > cullR2) continue;
        const dx = X - centerX;
        const rho = Math.hypot(dx, dy);
        const p = (rowOff + c) * 4;
        if (rho > 1e-6) {
          const bRho = sampleLutFloat(LUT_BRHO, rho);
          const invRho = 1.0 / rho;
          packedRGBA[p] += bRho * dx * invRho;
          packedRGBA[p + 1] += bRho * dy * invRho;
        }
        packedRGBA[p + 2] += sampleLutFloat(LUT_BZ, rho);
      }
    }
    return;
  }

  // 2. WALEC lub PIERŚCIEŃ w osi Y (diametric) — dokładna 1. harmoniczna cylindryczna 1D LUT (80x szybciej)
  if ((m.shape === 'cylinder' || m.shape === 'ring') && m.orientation === 'diametric') {
    const rOut = Math.max(m.shape === 'ring' ? 4 : 2, m.sizeMm);
    const rIn =
      m.shape === 'ring'
        ? rOut * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5))
        : 0;
    const L = Math.max(2, m.thicknessMm);
    const zRel = gap + L;

    for (let k = 0; k < LUT_TOTAL; k++) {
      const rho = lutIndexToRho(k);
      const outY = evalCylinderDiametricLocal(0, rho, zRel, rOut, L, 0, M0);
      const outX = evalCylinderDiametricLocal(rho, 0, zRel, rOut, L, 0, M0);
      if (rIn > 0) {
        const inY = evalCylinderDiametricLocal(0, rho, zRel, rIn, L, 0, M0);
        const inX = evalCylinderDiametricLocal(rho, 0, zRel, rIn, L, 0, M0);
        LUT_BRHO[k] = outY.by - inY.by;
        LUT_BPHI[k] = outX.by - inX.by;
        LUT_BZ[k] = outY.bz - inY.bz;
      } else {
        LUT_BRHO[k] = outY.by;
        LUT_BPHI[k] = outX.by;
        LUT_BZ[k] = outY.bz;
      }
    }

    for (let r = 0; r < rows; r++) {
      const Y = -(minY + r * dyStep);
      if (isSquare && Math.abs(Y) > cullHalf) continue;
      const dy = Y - centerY;
      const y2 = Y * Y;
      const rowOff = r * cols;
      for (let c = 0; c < cols; c++) {
        const X = minX + c * dxStep;
        if (isSquare ? Math.abs(X) > cullHalf : X * X + y2 > cullR2) continue;
        const dx = X - centerX;
        const xLoc = dx * cosYaw + dy * sinYaw;
        const yLoc = -dx * sinYaw + dy * cosYaw;
        const rho = Math.hypot(xLoc, yLoc);
        const p = (rowOff + c) * 4;
        if (rho < 1e-6) {
          const by0 = LUT_BRHO[0];
          packedRGBA[p] += -by0 * sinYaw;
          packedRGBA[p + 1] += by0 * cosYaw;
          packedRGBA[p + 2] += LUT_BZ[0];
        } else {
          const invRho = 1.0 / rho;
          const cp = xLoc * invRho;
          const sp = yLoc * invRho;
          const br1 = sampleLutFloat(LUT_BRHO, rho);
          const bp1 = sampleLutFloat(LUT_BPHI, rho);
          const bz1 = sampleLutFloat(LUT_BZ, rho);
          const bxLoc = (br1 - bp1) * sp * cp;
          const byLoc = br1 * sp * sp + bp1 * cp * cp;
          packedRGBA[p] += bxLoc * cosYaw - byLoc * sinYaw;
          packedRGBA[p + 1] += bxLoc * sinYaw + byLoc * cosYaw;
          packedRGBA[p + 2] += bz1 * sp;
        }
      }
    }
    return;
  }

  // 3. WALEC lub PIERŚCIEŃ na boku (sideways / oś X) z przyspieszeniem dalekiego pola dipolowego
  if (m.shape === 'cylinder' || m.shape === 'ring') {
    const rOut = Math.max(m.shape === 'ring' ? 4 : 2, m.sizeMm);
    const rIn =
      m.shape === 'ring'
        ? rOut * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5))
        : 0;
    const L = Math.max(2, m.thicknessMm);
    const zRel = gap + rOut;
    const maxDim = rOut > L ? rOut : L;
    const farInner = 7.0 * maxDim;
    const farOuter = 10.0 * maxDim;
    const farInner2 = farInner * farInner;
    const farOuter2 = farOuter * farOuter;
    const volOver4Pi = 0.5 * (rOut * rOut - rIn * rIn) * L;
    const pmx = M0 * volOver4Pi;

    for (let r = 0; r < rows; r++) {
      const Y = -(minY + r * dyStep);
      if (isSquare && Math.abs(Y) > cullHalf) continue;
      const dy = Y - centerY;
      const y2 = Y * Y;
      const rowOff = r * cols;
      for (let c = 0; c < cols; c++) {
        const X = minX + c * dxStep;
        if (isSquare ? Math.abs(X) > cullHalf : X * X + y2 > cullR2) continue;
        const dx = X - centerX;
        const xLoc = dx * cosYaw + dy * sinYaw;
        const yLoc = -dx * sinYaw + dy * cosYaw;
        const p = (rowOff + c) * 4;
        const r2 = xLoc * xLoc + yLoc * yLoc + zRel * zRel;
        let bxLoc: number;
        let byLoc: number;
        let bzLoc: number;

        if (r2 > farOuter2) {
          const invR = 1.0 / Math.sqrt(r2);
          const invR2 = 1.0 / r2;
          const invR3 = invR * invR2;
          const dot3 = 3.0 * pmx * xLoc * invR2;
          bxLoc = (dot3 * xLoc - pmx) * invR3;
          byLoc = dot3 * yLoc * invR3;
          bzLoc = dot3 * zRel * invR3;
        } else {
          const outer = evalCylinderAxialLocal(-zRel, yLoc, xLoc, rOut, L, M0);
          if (rIn > 0) {
            const inner = evalCylinderAxialLocal(-zRel, yLoc, xLoc, rIn, L, M0);
            bxLoc = outer.bz - inner.bz;
            byLoc = outer.by - inner.by;
            bzLoc = -(outer.bx - inner.bx);
          } else {
            bxLoc = outer.bz;
            byLoc = outer.by;
            bzLoc = -outer.bx;
          }
          if (r2 > farInner2) {
            const rDist = Math.sqrt(r2);
            const u = (rDist - farInner) / (farOuter - farInner);
            const w = u * u * (3.0 - 2.0 * u);
            const invR2 = 1.0 / r2;
            const invR3 = invR2 / rDist;
            const dot3 = 3.0 * pmx * xLoc * invR2;
            bxLoc += ((dot3 * xLoc - pmx) * invR3 - bxLoc) * w;
            byLoc += (dot3 * yLoc * invR3 - byLoc) * w;
            bzLoc += (dot3 * zRel * invR3 - bzLoc) * w;
          }
        }
        packedRGBA[p] += bxLoc * cosYaw - byLoc * sinYaw;
        packedRGBA[p + 1] += bxLoc * sinYaw + byLoc * cosYaw;
        packedRGBA[p + 2] += bzLoc;
      }
    }
    return;
  }

  // 4. SZTABKA LUB SZEŚCIAN (cuboid / cube, w tym ustawienie krawędzią 45°)
  if (m.shape === 'cuboid' || m.shape === 'cube') {
    const halfLen = Math.max(0.5, m.sizeMm);
    const halfWid = m.shape === 'cube' ? halfLen : Math.max(0.4, m.thicknessMm);
    const halfH =
      m.shape === 'cube'
        ? halfLen
        : m.heightMm !== undefined
          ? Math.max(0.4, m.heightMm)
          : Math.max(2.5, m.thicknessMm * 0.9);
    const edgeOn = Boolean(m.edgeOn);
    const isDiametric = m.orientation === 'diametric';
    const localHalfZ = edgeOn
      ? (isDiametric ? halfLen + halfH : halfWid + halfH) * Math.SQRT1_2
      : halfH;
    const zRel = gap + localHalfZ;
    const mx = m.orientation === 'sideways' ? M0 : 0;
    const my = isDiametric ? M0 : 0;
    const mz = m.orientation === 'polar' ? M0 : 0;

    for (let r = 0; r < rows; r++) {
      const Y = -(minY + r * dyStep);
      if (isSquare && Math.abs(Y) > cullHalf) continue;
      const dy = Y - centerY;
      const y2 = Y * Y;
      const rowOff = r * cols;
      for (let c = 0; c < cols; c++) {
        const X = minX + c * dxStep;
        if (isSquare ? Math.abs(X) > cullHalf : X * X + y2 > cullR2) continue;
        const dx = X - centerX;
        const xLoc = dx * cosYaw + dy * sinYaw;
        const yLoc = -dx * sinYaw + dy * cosYaw;
        evalBoxFastInto(xLoc, yLoc, zRel, halfLen, halfWid, halfH, mx, my, mz, edgeOn, isDiametric);
        const bxLoc = FAST_OUT[0];
        const byLoc = FAST_OUT[1];
        const p = (rowOff + c) * 4;
        packedRGBA[p] += bxLoc * cosYaw - byLoc * sinYaw;
        packedRGBA[p + 1] += bxLoc * sinYaw + byLoc * cosYaw;
        packedRGBA[p + 2] += FAST_OUT[2];
      }
    }
    return;
  }

  // 4B. KULKA DIPOLOWA (sphere) — dokładne pole jednorodnie namagnesowanej kuli w całej przestrzeni 3D
  if (m.shape === 'sphere') {
    const R = Math.max(2, m.sizeMm);
    const zRel = gap + R;
    const mx = m.orientation === 'sideways' ? M0 : 0;
    const my = m.orientation === 'diametric' ? M0 : 0;
    const mz = m.orientation === 'polar' ? M0 : 0;

    for (let r = 0; r < rows; r++) {
      const Y = -(minY + r * dyStep);
      if (isSquare && Math.abs(Y) > cullHalf) continue;
      const dy = Y - centerY;
      const y2 = Y * Y;
      const rowOff = r * cols;
      for (let c = 0; c < cols; c++) {
        const X = minX + c * dxStep;
        if (isSquare ? Math.abs(X) > cullHalf : X * X + y2 > cullR2) continue;
        const dx = X - centerX;
        const xLoc = dx * cosYaw + dy * sinYaw;
        const yLoc = -dx * sinYaw + dy * cosYaw;
        evalSphereLocalInto(xLoc, yLoc, zRel, R, mx, my, mz, FAST_OUT);
        const bxLoc = FAST_OUT[0];
        const byLoc = FAST_OUT[1];
        const p = (rowOff + c) * 4;
        packedRGBA[p] += bxLoc * cosYaw - byLoc * sinYaw;
        packedRGBA[p + 1] += bxLoc * sinYaw + byLoc * cosYaw;
        packedRGBA[p + 2] += FAST_OUT[2];
      }
    }
    return;
  }

  const dHalfSep = Math.max(6, m.sizeMm);
  const wHalf = Math.max(2, m.thicknessMm * 0.55);
  const legHalf = Math.max(12, dHalfSep * 1.15) * 0.5;
  const zRel = gap + (m.orientation === 'polar' ? legHalf : wHalf);

  for (let r = 0; r < rows; r++) {
    const Y = -(minY + r * dyStep);
    if (isSquare && Math.abs(Y) > cullHalf) continue;
    const dy = Y - centerY;
    const y2 = Y * Y;
    const rowOff = r * cols;
    for (let c = 0; c < cols; c++) {
      const X = minX + c * dxStep;
      if (isSquare ? Math.abs(X) > cullHalf : X * X + y2 > cullR2) continue;
      const dx = X - centerX;
      const xLoc = dx * cosYaw + dy * sinYaw;
      const yLoc = -dx * sinYaw + dy * cosYaw;
      evalHorseshoeLocalInto(xLoc, yLoc, zRel, m, M0, HORSESHOE_OUT_TMP);
      const bxAcc = HORSESHOE_OUT_TMP[0];
      const byAcc = HORSESHOE_OUT_TMP[1];
      const p = (rowOff + c) * 4;
      packedRGBA[p] += bxAcc * cosYaw - byAcc * sinYaw;
      packedRGBA[p + 1] += bxAcc * sinYaw + byAcc * cosYaw;
      packedRGBA[p + 2] += HORSESHOE_OUT_TMP[2];
    }
  }
}

function evalCylinderAxialFastInto(
  x: number,
  y: number,
  z: number,
  radius: number,
  halfLen: number,
  mz: number,
  out: Float64Array
): void {
  const maxDim = radius > halfLen ? radius : halfLen;
  const r2 = x * x + y * y + z * z;
  const farInner = 7.0 * maxDim;
  const farOuter = 10.0 * maxDim;
  if (r2 > farOuter * farOuter) {
    const invR = 1.0 / Math.sqrt(r2);
    const invR2 = 1.0 / r2;
    const invR3 = invR * invR2;
    const pmz = mz * 0.5 * radius * radius * halfLen;
    const dot3 = 3.0 * pmz * z * invR2;
    out[0] = dot3 * x * invR3;
    out[1] = dot3 * y * invR3;
    out[2] = (dot3 * z - pmz) * invR3;
    return;
  }

  const rho = Math.hypot(x, y);
  const zp = z + halfLen;
  const zm = z - halfLen;

  let bxE: number;
  let byE: number;
  let bzE: number;

  if (rho < 1e-6) {
    bxE = 0;
    byE = 0;
    bzE =
      0.5 *
      mz *
      (zp / Math.sqrt(zp * zp + radius * radius) -
        zm / Math.sqrt(zm * zm + radius * radius));
  } else {
    const sumR = rho + radius;
    const diffR = radius - rho;
    const sumR2 = sumR * sumR;
    const diffR2 = diffR * diffR;

    const alphaP = 1.0 / Math.sqrt(zp * zp + sumR2);
    const alphaM = 1.0 / Math.sqrt(zm * zm + sumR2);
    const betaP = zp * alphaP;
    const betaM = zm * alphaM;
    const gamma = diffR / sumR;
    const gamma2 = gamma * gamma;

    const kp = Math.max(1e-7, Math.sqrt((zp * zp + diffR2) / (zp * zp + sumR2)));
    const km = Math.max(1e-7, Math.sqrt((zm * zm + diffR2) / (zm * zm + sumR2)));

    const bRho =
      ((mz * radius) / Math.PI) *
      (alphaP * bulirschCel(kp, 1.0, 1.0, -1.0) -
        alphaM * bulirschCel(km, 1.0, 1.0, -1.0));

    let celBzP: number;
    let celBzM: number;
    if (gamma2 > 1e-22) {
      celBzP = bulirschCel(kp, gamma2, 1.0, gamma);
      celBzM = bulirschCel(km, gamma2, 1.0, gamma);
    } else {
      const wallInwardSign = rho < radius ? 1.0 : -1.0;
      celBzP = bulirschCel(kp, 1.0, 1.0, 1.0) + wallInwardSign * (Math.PI / (2.0 * kp));
      celBzM = bulirschCel(km, 1.0, 1.0, 1.0) + wallInwardSign * (Math.PI / (2.0 * km));
    }

    bzE =
      ((mz * radius) / (Math.PI * sumR)) *
      (betaP * celBzP - betaM * celBzM);

    const invRho = 1.0 / rho;
    bxE = bRho * x * invRho;
    byE = bRho * y * invRho;
  }

  if (r2 > farInner * farInner) {
    const rDist = Math.sqrt(r2);
    const u = (rDist - farInner) / (farOuter - farInner);
    const w = u * u * (3.0 - 2.0 * u);
    const invR2 = 1.0 / r2;
    const invR3 = invR2 / rDist;
    const pmz = mz * 0.5 * radius * radius * halfLen;
    const dot3 = 3.0 * pmz * z * invR2;
    out[0] = bxE + (dot3 * x * invR3 - bxE) * w;
    out[1] = byE + (dot3 * y * invR3 - byE) * w;
    out[2] = bzE + ((dot3 * z - pmz) * invR3 - bzE) * w;
    return;
  }

  out[0] = bxE;
  out[1] = byE;
  out[2] = bzE;
}

const FAST_INNER = new Float64Array(3);

/**
 * Szybkie, bez-alokacyjne akumulowanie pola 3D dowolnego magnesu na płaszczyźnie bocznej xz lub zy.
 */
function accumulateMagnetToSidePlane3D(
  packedRGBA: Float32Array,
  cols: number,
  rows: number,
  minU: number,
  duStep: number,
  minVScreen: number,
  dvStep: number,
  m: FerroMagnet,
  cx: number,
  cy: number,
  cz: number,
  sheetCoordMm: number,
  plane: Exclude<FerroViewPlane, 'xy'>,
  lensShape: FerroLensShape
): void {
  const physYawRad = (-m.angleDeg * Math.PI) / 180.0;
  const cosYaw = Math.cos(physYawRad);
  const sinYaw = Math.sin(physYawRad);
  const M0 = m.remanenceGauss * m.polaritySign;
  const isSquare = lensShape === 'square';
  const cullR2 = (FERROCELL_RADIUS_MM + 3.0) * (FERROCELL_RADIUS_MM + 3.0);
  const cullHalf = FERROCELL_HALF_SIDE_MM + 3.5;

  const isCylOrRing = m.shape === 'cylinder' || m.shape === 'ring';
  const rOut = isCylOrRing ? Math.max(m.shape === 'ring' ? 4 : 2, m.sizeMm) : 0;
  const rIn =
    m.shape === 'ring'
      ? rOut * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5))
      : 0;
  const cylHalfLen = isCylOrRing ? Math.max(2, m.thicknessMm) : 0;

  if (plane === 'xy_back' && isCylOrRing && m.orientation === 'polar') {
    const zLocConst = sheetCoordMm - cz;
    for (let k = 0; k < LUT_TOTAL; k++) {
      const rho = lutIndexToRho(k);
      const outer = evalCylinderAxialLocal(rho, 0, zLocConst, rOut, cylHalfLen, M0);
      if (rIn > 0) {
        const inner = evalCylinderAxialLocal(rho, 0, zLocConst, rIn, cylHalfLen, M0);
        LUT_BRHO[k] = outer.bx - inner.bx;
        LUT_BZ[k] = outer.bz - inner.bz;
      } else {
        LUT_BRHO[k] = outer.bx;
        LUT_BZ[k] = outer.bz;
      }
    }
    for (let r = 0; r < rows; r++) {
      const vUp = -(minVScreen + r * dvStep);
      if (isSquare && Math.abs(vUp) > cullHalf) continue;
      const dy = vUp - cy;
      const v2 = vUp * vUp;
      const rowOff = r * cols;
      for (let c = 0; c < cols; c++) {
        const u = minU + c * duStep;
        if (isSquare ? Math.abs(u) > cullHalf : u * u + v2 > cullR2) continue;
        const dx = -u - cx;
        const rho = Math.hypot(dx, dy);
        const p = (rowOff + c) * 4;
        if (rho > 1e-6) {
          const bRho = sampleLutFloat(LUT_BRHO, rho);
          const invRho = 1.0 / rho;
          packedRGBA[p] += -(bRho * dx * invRho);
          packedRGBA[p + 1] += bRho * dy * invRho;
        }
        packedRGBA[p + 2] += -sampleLutFloat(LUT_BZ, rho);
      }
    }
    return;
  }

  if (plane === 'xy_back' && isCylOrRing && m.orientation === 'diametric') {
    const zLocConst = sheetCoordMm - cz;
    for (let k = 0; k < LUT_TOTAL; k++) {
      const rho = lutIndexToRho(k);
      const outY = evalCylinderDiametricLocal(0, rho, zLocConst, rOut, cylHalfLen, 0, M0);
      const outX = evalCylinderDiametricLocal(rho, 0, zLocConst, rOut, cylHalfLen, 0, M0);
      if (rIn > 0) {
        const inY = evalCylinderDiametricLocal(0, rho, zLocConst, rIn, cylHalfLen, 0, M0);
        const inX = evalCylinderDiametricLocal(rho, 0, zLocConst, rIn, cylHalfLen, 0, M0);
        LUT_BRHO[k] = outY.by - inY.by;
        LUT_BPHI[k] = outX.by - inX.by;
        LUT_BZ[k] = outY.bz - inY.bz;
      } else {
        LUT_BRHO[k] = outY.by;
        LUT_BPHI[k] = outX.by;
        LUT_BZ[k] = outY.bz;
      }
    }
    for (let r = 0; r < rows; r++) {
      const vUp = -(minVScreen + r * dvStep);
      if (isSquare && Math.abs(vUp) > cullHalf) continue;
      const dy = vUp - cy;
      const v2 = vUp * vUp;
      const rowOff = r * cols;
      for (let c = 0; c < cols; c++) {
        const u = minU + c * duStep;
        if (isSquare ? Math.abs(u) > cullHalf : u * u + v2 > cullR2) continue;
        const dx = -u - cx;
        const xLoc = dx * cosYaw + dy * sinYaw;
        const yLoc = -dx * sinYaw + dy * cosYaw;
        const rho = Math.hypot(xLoc, yLoc);
        const p = (rowOff + c) * 4;
        if (rho < 1e-6) {
          const by0 = LUT_BRHO[0];
          packedRGBA[p] += by0 * sinYaw;
          packedRGBA[p + 1] += by0 * cosYaw;
          packedRGBA[p + 2] += -LUT_BZ[0];
        } else {
          const invRho = 1.0 / rho;
          const cp = xLoc * invRho;
          const sp = yLoc * invRho;
          const br1 = sampleLutFloat(LUT_BRHO, rho);
          const bp1 = sampleLutFloat(LUT_BPHI, rho);
          const bz1 = sampleLutFloat(LUT_BZ, rho);
          const bxLoc = (br1 - bp1) * sp * cp;
          const byLoc = br1 * sp * sp + bp1 * cp * cp;
          packedRGBA[p] += -(bxLoc * cosYaw - byLoc * sinYaw);
          packedRGBA[p + 1] += bxLoc * sinYaw + byLoc * cosYaw;
          packedRGBA[p + 2] += -(bz1 * sp);
        }
      }
    }
    return;
  }

  const isBox = m.shape === 'cuboid' || m.shape === 'cube';
  const cubHalfLen = isBox ? Math.max(0.5, m.sizeMm) : 0;
  const cubHalfWid = m.shape === 'cube' ? cubHalfLen : m.shape === 'cuboid' ? Math.max(0.4, m.thicknessMm) : 0;
  const cubHalfH =
    m.shape === 'cube'
      ? cubHalfLen
      : m.shape === 'cuboid'
        ? m.heightMm !== undefined
          ? Math.max(0.4, m.heightMm)
          : Math.max(2.5, m.thicknessMm * 0.9)
        : 0;
  const boxEdgeOn = isBox && Boolean(m.edgeOn);
  const boxIsDia = m.orientation === 'diametric';

  const isSphere = m.shape === 'sphere';
  const sphereR = isSphere ? Math.max(2, m.sizeMm) : 0;

  for (let r = 0; r < rows; r++) {
    const vUp = -(minVScreen + r * dvStep);
    if (isSquare && Math.abs(vUp) > cullHalf) continue;
    const v2 = vUp * vUp;
    const rowOff = r * cols;

    for (let c = 0; c < cols; c++) {
      const u = minU + c * duStep;
      if (isSquare ? Math.abs(u) > cullHalf : u * u + v2 > cullR2) continue;

      let X: number;
      let Y: number;
      let Z: number;
      if (plane === 'xz') {
        X = sheetCoordMm;
        Y = vUp;
        Z = u;
      } else if (plane === 'zy') {
        X = sheetCoordMm;
        Y = vUp;
        Z = -u;
      } else if (plane === 'yx_top') {
        X = u;
        Y = sheetCoordMm;
        Z = -vUp;
      } else if (plane === 'yx_bottom') {
        X = u;
        Y = sheetCoordMm;
        Z = vUp;
      } else {
        X = -u;
        Y = vUp;
        Z = sheetCoordMm;
      }

      const dx = X - cx;
      const dy = Y - cy;
      const xLoc = dx * cosYaw + dy * sinYaw;
      const yLoc = -dx * sinYaw + dy * cosYaw;
      const zLoc = Z - cz;

      let bxLoc: number;
      let byLoc: number;
      let bzLoc: number;

      if (isCylOrRing) {
        if (m.orientation === 'polar') {
          evalCylinderAxialFastInto(xLoc, yLoc, zLoc, rOut, cylHalfLen, M0, FAST_OUT);
          bxLoc = FAST_OUT[0];
          byLoc = FAST_OUT[1];
          bzLoc = FAST_OUT[2];
          if (rIn > 0) {
            evalCylinderAxialFastInto(xLoc, yLoc, zLoc, rIn, cylHalfLen, M0, FAST_INNER);
            bxLoc -= FAST_INNER[0];
            byLoc -= FAST_INNER[1];
            bzLoc -= FAST_INNER[2];
          }
        } else if (m.orientation === 'diametric') {
          evalCylinderDiametricCelInto(xLoc, yLoc, zLoc, rOut, cylHalfLen, 0, M0, FAST_OUT);
          bxLoc = FAST_OUT[0];
          byLoc = FAST_OUT[1];
          bzLoc = FAST_OUT[2];
          if (rIn > 0) {
            evalCylinderDiametricCelInto(xLoc, yLoc, zLoc, rIn, cylHalfLen, 0, M0, FAST_INNER);
            bxLoc -= FAST_INNER[0];
            byLoc -= FAST_INNER[1];
            bzLoc -= FAST_INNER[2];
          }
        } else {
          evalCylinderAxialFastInto(-zLoc, yLoc, xLoc, rOut, cylHalfLen, M0, FAST_OUT);
          bxLoc = FAST_OUT[2];
          byLoc = FAST_OUT[1];
          bzLoc = -FAST_OUT[0];
          if (rIn > 0) {
            evalCylinderAxialFastInto(-zLoc, yLoc, xLoc, rIn, cylHalfLen, M0, FAST_INNER);
            bxLoc -= FAST_INNER[2];
            byLoc -= FAST_INNER[1];
            bzLoc += FAST_INNER[0];
          }
        }
      } else if (isBox) {
        const mx = m.orientation === 'sideways' ? M0 : 0;
        const my = boxIsDia ? M0 : 0;
        const mz = m.orientation === 'polar' ? M0 : 0;
        evalBoxFastInto(xLoc, yLoc, zLoc, cubHalfLen, cubHalfWid, cubHalfH, mx, my, mz, boxEdgeOn, boxIsDia);
        bxLoc = FAST_OUT[0];
        byLoc = FAST_OUT[1];
        bzLoc = FAST_OUT[2];
      } else if (isSphere) {
        const mx = m.orientation === 'sideways' ? M0 : 0;
        const my = boxIsDia ? M0 : 0;
        const mz = m.orientation === 'polar' ? M0 : 0;
        evalSphereLocalInto(xLoc, yLoc, zLoc, sphereR, mx, my, mz, FAST_OUT);
        bxLoc = FAST_OUT[0];
        byLoc = FAST_OUT[1];
        bzLoc = FAST_OUT[2];
      } else {
        evalHorseshoeLocalInto(xLoc, yLoc, zLoc, m, M0, HORSESHOE_OUT_TMP);
        bxLoc = HORSESHOE_OUT_TMP[0];
        byLoc = HORSESHOE_OUT_TMP[1];
        bzLoc = HORSESHOE_OUT_TMP[2];
      }

      const bxW = bxLoc * cosYaw - byLoc * sinYaw;
      const byW = bxLoc * sinYaw + byLoc * cosYaw;
      const bzW = bzLoc;

      const p = (rowOff + c) * 4;
      if (plane === 'xz') {
        packedRGBA[p] += bzW;
        packedRGBA[p + 1] += byW;
        packedRGBA[p + 2] += -bxW;
      } else if (plane === 'zy') {
        packedRGBA[p] += -bzW;
        packedRGBA[p + 1] += byW;
        packedRGBA[p + 2] += bxW;
      } else if (plane === 'yx_top') {
        packedRGBA[p] += bxW;
        packedRGBA[p + 1] += -bzW;
        packedRGBA[p + 2] += byW;
      } else if (plane === 'yx_bottom') {
        packedRGBA[p] += bxW;
        packedRGBA[p + 1] += bzW;
        packedRGBA[p + 2] += -byW;
      } else {
        packedRGBA[p] += -bxW;
        packedRGBA[p + 1] += byW;
        packedRGBA[p + 2] += -bzW;
      }
    }
  }
}

interface FastPoleSignSamples {
  count: number;
  xs: Float64Array;
  ys: Float64Array;
  zs: Float64Array;
  mxs: Float64Array;
  mys: Float64Array;
  mzs: Float64Array;
  mAbs: Float64Array;
}

function buildFastPoleSignSamples(
  magnets: FerroMagnet[],
  layout: FerroAssembly3DLayout
): FastPoleSignSamples {
  let cap = 0;
  for (let i = 0; i < magnets.length; i++) {
    const sh = magnets[i].shape;
    cap += sh === 'ring' ? 4 : sh === 'horseshoe' ? 2 : 1;
  }
  const xs = new Float64Array(cap);
  const ys = new Float64Array(cap);
  const zs = new Float64Array(cap);
  const mxs = new Float64Array(cap);
  const mys = new Float64Array(cap);
  const mzs = new Float64Array(cap);
  const mAbs = new Float64Array(cap);
  let n = 0;

  for (let i = 0; i < magnets.length; i++) {
    const m = magnets[i];
    const pl = layout.placements[i];
    const b = pl.bounds;
    const physYawRad = (-m.angleDeg * Math.PI) / 180.0;
    const cosYaw = Math.cos(physYawRad);
    const sinYaw = Math.sin(physYawRad);
    const M0 = m.remanenceGauss * m.polaritySign;

    const pushSample = (
      xL: number,
      yL: number,
      zL: number,
      mxL: number,
      myL: number,
      mzL: number
    ) => {
      xs[n] = pl.cx + xL * cosYaw - yL * sinYaw;
      ys[n] = pl.cy + xL * sinYaw + yL * cosYaw;
      zs[n] = pl.cz + zL;
      const mxW = mxL * cosYaw - myL * sinYaw;
      const myW = mxL * sinYaw + myL * cosYaw;
      const mzW = mzL;
      mxs[n] = mxW;
      mys[n] = myW;
      mzs[n] = mzW;
      mAbs[n] = Math.hypot(mxW, myW, mzW);
      n++;
    };

    if (m.shape === 'horseshoe') {
      const d = Math.max(6, m.sizeMm);
      const w = Math.max(2, m.thicknessMm * 0.55);
      const legHalf = Math.max(12, d * 1.15) * 0.5;
      const armMom = M0 * (2 * w) * (2 * w) * (2 * legHalf);
      for (const side of [-1, 1] as const) {
        const pPos = side * d;
        if (m.orientation === 'sideways') {
          pushSample(0, pPos, 0, side * armMom, 0, 0);
        } else if (m.orientation === 'diametric') {
          pushSample(pPos, 0, 0, 0, side * armMom, 0);
        } else {
          pushSample(pPos, 0, 0, 0, 0, side * armMom);
        }
      }
      continue;
    }

    let mxL = m.orientation === 'sideways' ? M0 : 0;
    let myL = m.orientation === 'diametric' ? M0 : 0;
    let mzL = m.orientation === 'polar' ? M0 : 0;
    if ((m.shape === 'cuboid' || m.shape === 'cube') && m.edgeOn && m.orientation !== 'diametric') {
      const byRot = -mzL * Math.SQRT1_2;
      const bzRot = mzL * Math.SQRT1_2;
      myL = byRot;
      mzL = bzRot;
    }

    if (m.shape === 'ring') {
      const rOut = Math.max(4, m.sizeMm);
      const ratio = Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
      const rIn = rOut * ratio;
      const rMid = 0.5 * (rOut + rIn);
      const L = Math.max(2, m.thicknessMm);
      const wRing = (Math.PI * (rOut * rOut - rIn * rIn) * (2 * L)) * 0.25;
      const offsets: ReadonlyArray<[number, number]> = [
        [rMid, 0],
        [0, rMid],
        [-rMid, 0],
        [0, -rMid],
      ];
      for (let k = 0; k < 4; k++) {
        const u1 = offsets[k][0];
        const u2 = offsets[k][1];
        if (m.orientation === 'sideways') {
          pushSample(0, u1, u2, mxL * wRing, myL * wRing, mzL * wRing);
        } else {
          pushSample(u1, u2, 0, mxL * wRing, myL * wRing, mzL * wRing);
        }
      }
      continue;
    }

    let vol = 8 * b.localHalfX * b.localHalfY * b.localHalfZ;
    if (m.shape === 'sphere') {
      const R = Math.max(2, m.sizeMm);
      vol = (4 / 3) * Math.PI * R * R * R;
    } else if (m.shape === 'cylinder') {
      const R = Math.max(2, m.sizeMm);
      const L = Math.max(2, m.thicknessMm);
      vol = Math.PI * R * R * (2 * L);
    }
    pushSample(0, 0, 0, mxL * vol, myL * vol, mzL * vol);
  }

  return { count: n, xs, ys, zs, mxs, mys, mzs, mAbs };
}

function evalPoleSignFromSamples(
  X: number,
  Y: number,
  Z: number,
  samples: FastPoleSignSamples
): number {
  let num = 0;
  let den = 0;
  const { count, xs, ys, zs, mxs, mys, mzs, mAbs } = samples;
  for (let s = 0; s < count; s++) {
    const rx = X - xs[s];
    const ry = Y - ys[s];
    const rz = Z - zs[s];
    const r2 = rx * rx + ry * ry + rz * rz + 1.0;
    const invR = 1.0 / Math.sqrt(r2);
    const invR3 = invR / r2;
    const invR4 = invR3 * invR;
    num += (mxs[s] * rx + mys[s] * ry + mzs[s] * rz) * invR4;
    den += mAbs[s] * invR3;
  }
  if (den <= 1e-12) return 0;
  const q = (2.8 * num) / den;
  return q / Math.sqrt(1.0 + q * q);
}

export function computeFerroFieldGrid(
  magnets: FerroMagnet[],
  onGlass: boolean,
  cols = 196,
  rows = 196,
  lensShape: FerroLensShape = 'circle',
  plane: FerroViewPlane = 'xy'
): FerroFieldGrid {
  const minX = -100;
  const maxX = 100;
  const minY = -100;
  const maxY = 100;

  const packedRGBA = new Float32Array(cols * rows * 4);
  if (magnets.length === 0) {
    return { cols, rows, minX, maxX, minY, maxY, packedRGBA, maxB: 1 };
  }

  const layout = getAssembly3DLayout(magnets, onGlass);
  const dxStep = (maxX - minX) / (cols - 1);
  const dyStep = (maxY - minY) / (rows - 1);
  const sheetCoordMm =
    plane === 'xy'
      ? layout.zSheetMm
      : plane === 'xz'
        ? layout.xLeftSheetMm
        : plane === 'zy'
          ? layout.xSheetMm
          : plane === 'yx_top'
            ? layout.yTopSheetMm
            : plane === 'yx_bottom'
              ? layout.ySheetMm
              : layout.zBackSheetMm;

  if (plane === 'xy') {
    for (let i = 0; i < magnets.length; i++) {
      const pl = layout.placements[i];
      const effGap = layout.zSheetMm - (pl.cz + pl.bounds.localHalfZ);
      accumulateMagnetToGrid(
        packedRGBA,
        cols,
        rows,
        minX,
        dxStep,
        minY,
        dyStep,
        magnets[i],
        effGap,
        lensShape
      );
    }
  } else {
    for (let i = 0; i < magnets.length; i++) {
      const pl = layout.placements[i];
      accumulateMagnetToSidePlane3D(
        packedRGBA,
        cols,
        rows,
        minX,
        dxStep,
        minY,
        dyStep,
        magnets[i],
        pl.cx,
        pl.cy,
        pl.cz,
        sheetCoordMm,
        plane,
        lensShape
      );
    }
  }

  const poleSamples = buildFastPoleSignSamples(magnets, layout);
  const isSquare = lensShape === 'square';
  const cullHalf = FERROCELL_HALF_SIDE_MM + 4.5;
  const cullR2 = (FERROCELL_RADIUS_MM + 4.5) * (FERROCELL_RADIUS_MM + 4.5);

  let maxB2 = 1e-6;
  for (let r = 0; r < rows; r++) {
    const vUp = -(minY + r * dyStep);
    const vOut = isSquare && Math.abs(vUp) > cullHalf;
    const v2 = vUp * vUp;
    const rowOff = r * cols;

    for (let c = 0; c < cols; c++) {
      const p = (rowOff + c) * 4;
      const bx = packedRGBA[p];
      const by = packedRGBA[p + 1];
      const bz = packedRGBA[p + 2];
      const m2 = bx * bx + by * by + bz * bz;
      if (m2 > maxB2) maxB2 = m2;

      if (vOut) continue;
      const u = minX + c * dxStep;
      if (isSquare ? Math.abs(u) > cullHalf : u * u + v2 > cullR2) continue;

      let X: number;
      let Y: number;
      let Z: number;
      if (plane === 'xy') {
        X = u;
        Y = vUp;
        Z = sheetCoordMm;
      } else if (plane === 'xz') {
        X = sheetCoordMm;
        Y = vUp;
        Z = u;
      } else if (plane === 'zy') {
        X = sheetCoordMm;
        Y = vUp;
        Z = -u;
      } else if (plane === 'yx_top') {
        X = u;
        Y = sheetCoordMm;
        Z = -vUp;
      } else if (plane === 'yx_bottom') {
        X = u;
        Y = sheetCoordMm;
        Z = vUp;
      } else {
        X = -u;
        Y = vUp;
        Z = sheetCoordMm;
      }
      packedRGBA[p + 3] = evalPoleSignFromSamples(X, Y, Z, poleSamples);
    }
  }

  return { cols, rows, minX, maxX, minY, maxY, packedRGBA, maxB: Math.sqrt(maxB2) };
}

export interface SalcuniDecompositionOptics {
  /** Kąt głównej osi magnetycznej układu na ekranie w stopniach [0..360), gdzie 0° = prawo, 90° = dół, 270° = góra */
  axisDegScreen: number;
  parallel: FerroOpticsConfig;
  full: FerroOpticsConfig;
  perpendicular: FerroOpticsConfig;
}

interface PerimeterDiodeGeom {
  x: number;
  y: number;
  z: number;
  side: 'top' | 'right' | 'bottom' | 'left';
}

function buildPerimeterDiodeCoords(countInput: number, isSquare: boolean): PerimeterDiodeGeom[] {
  const count = Math.max(16, Math.min(72, Math.round(countInput)));
  const diodes: PerimeterDiodeGeom[] = [];

  if (isSquare) {
    const perSide = Math.max(4, Math.round(count / 4));
    const span = FERROCELL_HALF_SIDE_MM * 0.88;
    const off = FERROCELL_SQUARE_LED_OFFSET_MM;
    const zUnder = FERROCELL_SQUARE_UNDER_Z_MM;

    const pushSide = (
      side: 'top' | 'right' | 'bottom' | 'left',
      coordAt: (pos: number) => { x: number; y: number }
    ) => {
      for (let m = 0; m < perSide; m++) {
        const u = perSide === 1 ? 0 : -span + (2.0 * span * m) / (perSide - 1);
        const { x, y } = coordAt(u);
        diodes.push({ x, y, z: zUnder, side });
      }
    };

    pushSide('top', (u) => ({ x: u, y: off }));
    pushSide('right', (u) => ({ x: off, y: -u }));
    pushSide('bottom', (u) => ({ x: -u, y: -off }));
    pushSide('left', (u) => ({ x: -off, y: u }));
    return diodes;
  }

  for (let k = 0; k < count; k++) {
    const ang = (2.0 * Math.PI * k) / count;
    const deg = (((ang * 180.0) / Math.PI) % 360 + 360) % 360;
    let side: 'top' | 'right' | 'bottom' | 'left' = 'right';
    if (deg >= 45 && deg < 135) {
      side = 'top';
    } else if (deg >= 135 && deg < 225) {
      side = 'left';
    } else if (deg >= 225 && deg < 315) {
      side = 'bottom';
    }
    diodes.push({
      x: FERROCELL_RADIUS_MM * Math.cos(ang),
      y: FERROCELL_RADIUS_MM * Math.sin(ang),
      z: 1.2,
      side,
    });
  }
  return diodes;
}

/**
 * Wyznacza fizyczną oś magnetyczną S -> N wybranego magnesu lub wielomagnesowego układu
 * na danej płaszczyźnie (xy, xz, zy) i buduje trzy zsynchronizowane konfiguracje oświetlenia
 * według doświadczeń Marsio Salcuniego (Orbitale magnetyczne, rozdz. 21):
 * 1. parallel — światło rzucane równolegle z obu stron wzdłuż osi magnetycznej
 * 2. full — pełne oświetlenie ze wszystkich kierunków obwodu (superpozycja obu składowych)
 * 3. perpendicular — światło rzucane prostopadle z obu boków w poprzek osi magnetycznej
 */
export function computeSalcuniDecompositionOptics(
  magnets: FerroMagnet[],
  selectedMagnetId: string | null,
  baseOptics: FerroOpticsConfig,
  plane: FerroViewPlane = 'xy'
): SalcuniDecompositionOptics {
  const layout = getAssembly3DLayout(magnets, baseOptics.onGlass);

  const magnetAxis3D = (m: FerroMagnet): [number, number, number] => {
    const physYawRad = (-m.angleDeg * Math.PI) / 180.0;
    const cosYaw = Math.cos(physYawRad);
    const sinYaw = Math.sin(physYawRad);
    const s = m.polaritySign;

    if (m.shape === 'horseshoe') {
      if (m.orientation === 'sideways') {
        return [-sinYaw * s, cosYaw * s, 0];
      }
      return [cosYaw * s, sinYaw * s, 0];
    }
    if (m.orientation === 'polar') {
      if ((m.shape === 'cuboid' || m.shape === 'cube') && m.edgeOn) {
        return [sinYaw * s * Math.SQRT1_2, -cosYaw * s * Math.SQRT1_2, s * Math.SQRT1_2];
      }
      return [0, 0, s];
    }
    if (m.orientation === 'diametric') {
      return [-sinYaw * s, cosYaw * s, 0];
    }
    return [cosYaw * s, sinYaw * s, 0];
  };

  const projectToScreen = (vx: number, vy: number, vz: number): [number, number] => {
    if (plane === 'xy') {
      return [vx, -vy];
    }
    if (plane === 'xy_back') {
      return [-vx, -vy];
    }
    if (plane === 'xz') {
      return [vz, -vy];
    }
    if (plane === 'zy') {
      return [-vz, -vy];
    }
    if (plane === 'yx_top') {
      return [vx, vz];
    }
    return [vx, -vz];
  };

  let ax = 0;
  let ayScreen = 0;
  let targetU = 0;
  let targetVScreen = 0;

  const primaryIdx = selectedMagnetId
    ? magnets.findIndex((m) => m.id === selectedMagnetId)
    : magnets.length === 1
      ? 0
      : -1;
  const primary = primaryIdx >= 0 ? magnets[primaryIdx] : null;

  if (primary && primaryIdx >= 0) {
    const [vx, vy, vz] = magnetAxis3D(primary);
    [ax, ayScreen] = projectToScreen(vx, vy, vz);
    const pl = layout.placements[primaryIdx];
    [targetU, targetVScreen] = projectToScreen(pl.cx, pl.cy, pl.cz);
  }

  if (Math.hypot(ax, ayScreen) < 1e-3 && magnets.length > 1) {
    let sumU = 0;
    let sumV = 0;
    let totW = 0;
    let netAxU = 0;
    let netAxV = 0;
    for (let i = 0; i < magnets.length; i++) {
      const pl = layout.placements[i];
      const [pu, pv] = projectToScreen(pl.cx, pl.cy, pl.cz);
      const w = magnets[i].remanenceGauss;
      sumU += pu * w;
      sumV += pv * w;
      totW += w;
      const [mvx, mvy, mvz] = magnetAxis3D(magnets[i]);
      const [pAxU, pAxV] = projectToScreen(mvx, mvy, mvz);
      netAxU += pAxU * w;
      netAxV += pAxV * w;
    }
    const meanU = totW > 0 ? sumU / totW : 0;
    const meanV = totW > 0 ? sumV / totW : 0;
    targetU = meanU;
    targetVScreen = meanV;

    let dipU = 0;
    let dipV = 0;
    let covUU = 0;
    let covVV = 0;
    let covUV = 0;
    for (let i = 0; i < magnets.length; i++) {
      const pl = layout.placements[i];
      const [pu, pv] = projectToScreen(pl.cx, pl.cy, pl.cz);
      const du = pu - meanU;
      const dv = pv - meanV;
      const q = magnets[i].polaritySign * magnets[i].remanenceGauss;
      dipU += q * du;
      dipV += q * dv;
      covUU += du * du;
      covVV += dv * dv;
      covUV += du * dv;
    }
    if (totW > 0 && Math.hypot(netAxU, netAxV) > 0.08 * totW) {
      ax = netAxU;
      ayScreen = netAxV;
    } else if (Math.hypot(covUU - covVV, 2 * covUV) > 1e-2) {
      const theta = 0.5 * Math.atan2(2 * covUV, covUU - covVV);
      ax = Math.cos(theta);
      ayScreen = Math.sin(theta);
    } else if (Math.hypot(dipU, dipV) > 1e-2) {
      ax = dipU;
      ayScreen = dipV;
    }
  }

  // Dla pojedynczego magnesu polarnego na płaszczyźnie xy podążaj za kątem obrotu jego bryły (np. obracanej sztabki)
  if (Math.hypot(ax, ayScreen) < 1e-3 && primary) {
    const rad = (primary.angleDeg * Math.PI) / 180.0;
    ax = Math.cos(rad);
    ayScreen = Math.sin(rad);
  }

  if (Math.hypot(ax, ayScreen) < 1e-3) {
    ax = 0;
    ayScreen = -1;
  }

  const axisNorm = Math.hypot(ax, ayScreen);
  const axisUnitU = ax / axisNorm;
  const axisUnitVScreen = ayScreen / axisNorm;

  const rawDeg = (Math.atan2(axisUnitVScreen, axisUnitU) * 180) / Math.PI;
  const axisDegScreen = ((rawDeg % 360) + 360) % 360;

  if (baseOptics.mode === 'polarized_crossed') {
    const axisPol = axisDegScreen % 180;
    return {
      axisDegScreen,
      parallel: { ...baseOptics, polarizerAngleDeg: Math.round(axisPol) % 180 },
      full: { ...baseOptics },
      perpendicular: { ...baseOptics, polarizerAngleDeg: Math.round(axisPol + 45) % 180 },
    };
  }

  if (baseOptics.mode === 'point_center_under') {
    return {
      axisDegScreen,
      parallel: { ...baseOptics, stripOffsetMm: -24 },
      full: { ...baseOptics, stripOffsetMm: 0 },
      perpendicular: { ...baseOptics, stripOffsetMm: 24 },
    };
  }

  if (
    baseOptics.mode === 'darkfield_strip_h' ||
    baseOptics.mode === 'darkfield_strip_v' ||
    baseOptics.mode === 'darkfield_crossed'
  ) {
    const isMostlyHorizontal = Math.abs(axisUnitU) >= Math.abs(axisUnitVScreen);
    return {
      axisDegScreen,
      parallel: {
        ...baseOptics,
        mode: isMostlyHorizontal ? 'darkfield_strip_h' : 'darkfield_strip_v',
      },
      full: {
        ...baseOptics,
        mode: 'darkfield_crossed',
      },
      perpendicular: {
        ...baseOptics,
        mode: isMostlyHorizontal ? 'darkfield_strip_v' : 'darkfield_strip_h',
      },
    };
  }

  // Dokładny dwubiegunowy podział 36 fizycznych diod obwodowych na wiązki równoległe (cos^2 >= 0.5)
  // oraz prostopadłe (cos^2 < 0.5) względem osi i bieżącego położenia magnesu — bez skoków jasności przy obrocie i przesuwaniu
  const isSquare = baseOptics.lensShape === 'square';
  const diodes = buildPerimeterDiodeCoords(baseOptics.ledCount, isSquare);

  // Łagodne ograniczenie punktu odniesienia wewnątrz tafli, aby tuż przy ramce nie degenerować kąta pojedynczej diody
  let refX = targetU;
  let refY = -targetVScreen;
  const maxRef = isSquare ? 68 : 70;
  const refR = Math.hypot(refX, refY);
  if (refR > maxRef) {
    refX = (refX / refR) * maxRef;
    refY = (refY / refR) * maxRef;
  }

  const mxPhys = axisUnitU;
  const myPhys = -axisUnitVScreen;
  const parallelMask: boolean[] = new Array(diodes.length);
  const perpMask: boolean[] = new Array(diodes.length);

  for (let k = 0; k < diodes.length; k++) {
    const d = diodes[k];
    const rx = refX - d.x;
    const ry = refY - d.y;
    const rLen = Math.hypot(rx, ry);
    if (rLen < 1e-6) {
      parallelMask[k] = true;
      perpMask[k] = false;
      continue;
    }
    const dot = (rx * mxPhys + ry * myPhys) / rLen;
    const isParallel = dot * dot >= 0.5 - 1e-9;
    parallelMask[k] = isParallel;
    perpMask[k] = !isParallel;
  }

  const allShuttersOpen = { top: true, right: true, bottom: true, left: true };

  return {
    axisDegScreen,
    parallel: {
      ...baseOptics,
      mode: 'darkfield_ring',
      ringShutters: allShuttersOpen,
      ledActiveMask: parallelMask,
    },
    full: {
      ...baseOptics,
      mode: 'darkfield_ring',
      ringShutters: allShuttersOpen,
      ledActiveMask: undefined,
    },
    perpendicular: {
      ...baseOptics,
      mode: 'darkfield_ring',
      ringShutters: allShuttersOpen,
      ledActiveMask: perpMask,
    },
  };
}

export interface LedEmitterSource {
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
  wavelengthNm: number;
  active?: boolean;
}

const SEVEN_RAINBOW_SPECS = FERRO_LED_COLORS.slice(0, 7);

const WHEELER_RGB_TRIAD: Array<{ rgbLinear: [number, number, number]; wavelengthNm: number }> = [
  { rgbLinear: [1.0, 0.12, 0.06], wavelengthNm: 650 },
  { rgbLinear: [0.14, 0.96, 0.24], wavelengthNm: 532 },
  { rgbLinear: [0.16, 0.42, 1.0], wavelengthNm: 455 },
];

export function buildLedSources(config: FerroOpticsConfig): LedEmitterSource[] {
  const sources: LedEmitterSource[] = [];
  const count = Math.max(16, Math.min(72, Math.round(config.ledCount)));
  const colorSpec =
    FERRO_LED_COLORS.find((c) => c.id === config.colorId) ?? FERRO_LED_COLORS[7];

  const pickColor = (index: number, total: number) => {
    if (config.colorId === 'wheeler_rgb') {
      // Trzy ciągłe sektory obwodowe po 120° (czerwony, zielony, niebieski) zamiast przeplatania co jedną diodę
      const safeTotal = Math.max(3, total);
      const normIdx = ((index % safeTotal) + safeTotal) % safeTotal;
      const sectorIdx = Math.min(2, Math.floor((normIdx / safeTotal) * 3));
      const c = WHEELER_RGB_TRIAD[sectorIdx];
      return {
        r: c.rgbLinear[0],
        g: c.rgbLinear[1],
        b: c.rgbLinear[2],
        wavelengthNm: c.wavelengthNm,
      };
    }
    if (config.colorId !== 'rainbow') {
      return {
        r: colorSpec.rgbLinear[0],
        g: colorSpec.rgbLinear[1],
        b: colorSpec.rgbLinear[2],
        wavelengthNm: colorSpec.wavelengthNm,
      };
    }
    const idx = Math.floor(((index % total) / Math.max(1, total)) * SEVEN_RAINBOW_SPECS.length);
    const c = SEVEN_RAINBOW_SPECS[idx % SEVEN_RAINBOW_SPECS.length];
    return {
      r: c.rgbLinear[0],
      g: c.rgbLinear[1],
      b: c.rgbLinear[2],
      wavelengthNm: c.wavelengthNm,
    };
  };

  const isSquare = config.lensShape === 'square';
  const R_RING = FERROCELL_RADIUS_MM;
  const H_SQ_GLASS = FERROCELL_HALF_SIDE_MM;

  if (config.mode === 'darkfield_ring') {
    const shutters = config.ringShutters ?? {
      top: true,
      right: true,
      bottom: true,
      left: true,
    };
    const mask = config.ledActiveMask;
    const diodes = buildPerimeterDiodeCoords(count, isSquare);

    for (let k = 0; k < diodes.length; k++) {
      const d = diodes[k];
      const shutterOpen = shutters[d.side];
      const maskOpen = mask ? Boolean(mask[k]) : true;
      const isLit = shutterOpen && maskOpen;
      const col = pickColor(k, diodes.length);
      sources.push({
        x: d.x,
        y: d.y,
        z: d.z,
        r: isLit ? col.r : 0,
        g: isLit ? col.g : 0,
        b: isLit ? col.b : 0,
        wavelengthNm: col.wavelengthNm,
        active: isLit,
      });
    }
    return sources;
  }

  if (config.mode === 'darkfield_directional') {
    const dirCount = Math.max(21, Math.min(31, Math.round(count * 0.7)));
    const centerRad = (-config.directionalAngleDeg * Math.PI) / 180.0;
    const halfSpanDeg = Math.max(43, config.directionalSectorDeg * 0.5);
    const halfSpanRad = (halfSpanDeg * Math.PI) / 180.0;

    for (let k = 0; k < dirCount; k++) {
      const t = dirCount <= 1 ? 0 : -1 + (2 * k) / (dirCount - 1);
      const ang = centerRad + t * halfSpanRad;
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      let xPos: number;
      let yPos: number;
      let zPos: number;

      if (isSquare) {
        const maxComp = Math.max(1e-6, Math.max(Math.abs(dx), Math.abs(dy)));
        const scale = FERROCELL_SQUARE_LED_OFFSET_MM / maxComp;
        xPos = dx * scale;
        yPos = dy * scale;
        zPos = FERROCELL_SQUARE_UNDER_Z_MM;
      } else {
        xPos = R_RING * dx;
        yPos = R_RING * dy;
        zPos = -1.6;
      }

      const col = pickColor(k, dirCount);
      sources.push({
        x: xPos,
        y: yPos,
        z: zPos,
        r: col.r,
        g: col.g,
        b: col.b,
        wavelengthNm: col.wavelengthNm,
        active: true,
      });
    }
    return sources;
  }

  if (config.mode === 'darkfield_strip_h') {
    const yStrip = -config.stripOffsetMm;
    const chordHalf = isSquare
      ? H_SQ_GLASS
      : Math.sqrt(Math.max(100, R_RING * R_RING - yStrip * yStrip));
    const blankHalf = Math.max(0, Math.min(14, Math.round(config.stripInnerBlankCount ?? 0))) * 0.5;
    const midIdx = (count - 1) * 0.5;
    for (let k = 0; k < count; k++) {
      const xPos = -chordHalf + (2 * chordHalf * k) / (count - 1);
      const isBlanked = blankHalf > 0 && Math.abs(k - midIdx) < blankHalf;
      const col = pickColor(k, count);
      sources.push({
        x: xPos,
        y: yStrip,
        z: -2.2,
        r: isBlanked ? 0 : col.r,
        g: isBlanked ? 0 : col.g,
        b: isBlanked ? 0 : col.b,
        wavelengthNm: col.wavelengthNm,
        active: !isBlanked,
      });
    }
    return sources;
  }

  if (config.mode === 'darkfield_strip_v') {
    const xStrip = config.stripOffsetMm;
    const chordHalf = isSquare
      ? H_SQ_GLASS
      : Math.sqrt(Math.max(100, R_RING * R_RING - xStrip * xStrip));
    const blankHalf = Math.max(0, Math.min(14, Math.round(config.stripInnerBlankCount ?? 0))) * 0.5;
    const midIdx = (count - 1) * 0.5;
    for (let k = 0; k < count; k++) {
      const yPos = -chordHalf + (2 * chordHalf * k) / (count - 1);
      const isBlanked = blankHalf > 0 && Math.abs(k - midIdx) < blankHalf;
      const col = pickColor(k, count);
      sources.push({
        x: xStrip,
        y: yPos,
        z: -2.2,
        r: isBlanked ? 0 : col.r,
        g: isBlanked ? 0 : col.g,
        b: isBlanked ? 0 : col.b,
        wavelengthNm: col.wavelengthNm,
        active: !isBlanked,
      });
    }
    return sources;
  }

  if (config.mode === 'darkfield_crossed') {
    const armCount = count;
    const off = config.stripOffsetMm;
    const chordHalf = isSquare
      ? H_SQ_GLASS
      : Math.sqrt(Math.max(100, R_RING * R_RING - off * off));
    for (let k = 0; k < armCount; k++) {
      const pos = -chordHalf + (2 * chordHalf * k) / (armCount - 1);
      const colH = pickColor(k, armCount);
      sources.push({ x: pos, y: -off, z: -2.2, ...colH });
    }
    for (let k = 0; k < armCount; k++) {
      const pos = -chordHalf + (2 * chordHalf * k) / (armCount - 1);
      const colV =
        config.colorId === 'rainbow'
          ? pickColor(k + 3, armCount)
          : config.colorId === 'wheeler_rgb'
            ? pickColor(k + Math.max(1, Math.floor(armCount / 3)), armCount)
            : pickColor(k, armCount);
      sources.push({ x: off, y: pos, z: -2.2, ...colV });
    }
    return sources;
  }

  if (config.mode === 'point_center_under') {
    sources.push({
      x: config.stripOffsetMm * 0.5,
      y: 0,
      z: -10.0,
      r: colorSpec.rgbLinear[0],
      g: colorSpec.rgbLinear[1],
      b: colorSpec.rgbLinear[2],
      wavelengthNm: colorSpec.wavelengthNm,
      active: true,
    });
    return sources;
  }

  return sources;
}

export function getMagnetFootprintHalfExtents(m: FerroMagnet): { halfX: number; halfY: number } {
  if (m.shape === 'cylinder') {
    if (m.orientation === 'sideways') {
      return { halfX: Math.max(2, m.thicknessMm), halfY: Math.max(2, m.sizeMm) };
    }
    return { halfX: Math.max(2, m.sizeMm), halfY: Math.max(2, m.sizeMm) };
  }
  if (m.shape === 'ring') {
    if (m.orientation === 'sideways') {
      return { halfX: Math.max(2, m.thicknessMm), halfY: Math.max(4, m.sizeMm) };
    }
    return { halfX: Math.max(4, m.sizeMm), halfY: Math.max(4, m.sizeMm) };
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
    if (m.edgeOn) {
      if (m.orientation === 'diametric') {
        return { halfX: (a + c) * Math.SQRT1_2, halfY: b };
      }
      return { halfX: a, halfY: (b + c) * Math.SQRT1_2 };
    }
    return { halfX: a, halfY: b };
  }
  if (m.shape === 'sphere') {
    return { halfX: Math.max(2, m.sizeMm), halfY: Math.max(2, m.sizeMm) };
  }
  const d = Math.max(6, m.sizeMm);
  const w = Math.max(2, m.thicknessMm * 0.55);
  const legLen = Math.max(12, d * 1.15);
  if (m.orientation === 'sideways') {
    return { halfX: legLen * 0.5, halfY: d + w };
  }
  if (m.orientation === 'diametric') {
    return { halfX: d + w, halfY: legLen * 0.5 };
  }
  return { halfX: d + w, halfY: w };
}

interface DipoleSample3D {
  X: number;
  Y: number;
  Z: number;
  mx: number;
  my: number;
  mz: number;
}

function buildMagnet3DDipoleSamples(
  m: FerroMagnet,
  pl: Magnet3DPlacement
): DipoleSample3D[] {
  const physYawRad = (-m.angleDeg * Math.PI) / 180.0;
  const cosYaw = Math.cos(physYawRad);
  const sinYaw = Math.sin(physYawRad);
  const M0 = m.remanenceGauss * m.polaritySign;
  const b = pl.bounds;
  const samples: DipoleSample3D[] = [];

  const toWorld = (xL: number, yL: number, zL: number): [number, number, number] => [
    pl.cx + xL * cosYaw - yL * sinYaw,
    pl.cy + xL * sinYaw + yL * cosYaw,
    pl.cz + zL,
  ];
  const vecToWorld = (vxL: number, vyL: number, vzL: number): [number, number, number] => [
    vxL * cosYaw - vyL * sinYaw,
    vxL * sinYaw + vyL * cosYaw,
    vzL,
  ];

  if (m.shape === 'horseshoe') {
    const d = Math.max(6, m.sizeMm);
    const w = Math.max(2, m.thicknessMm * 0.55);
    const legHalf = Math.max(12, d * 1.15) * 0.5;
    const armVol = (2 * w) * (2 * w) * (2 * legHalf);
    const qValues = [-0.55 * legHalf, 0.55 * legHalf];
    const wSample = (M0 * armVol) / qValues.length;
    for (const qPos of qValues) {
      for (const side of [-1, 1] as const) {
        const pPos = side * d;
        const mSign = side; // +1 arm carries +M0 along +q, -1 arm carries -M0 along +q
        let xL: number;
        let yL: number;
        let zL: number;
        let mxL = 0;
        let myL = 0;
        let mzL = 0;
        if (m.orientation === 'sideways') {
          xL = qPos;
          yL = pPos;
          zL = 0;
          mxL = mSign * wSample;
        } else if (m.orientation === 'diametric') {
          xL = pPos;
          yL = qPos;
          zL = 0;
          myL = mSign * wSample;
        } else {
          xL = pPos;
          yL = 0;
          zL = qPos;
          mzL = mSign * wSample;
        }
        const [X, Y, Z] = toWorld(xL, yL, zL);
        const [mx, my, mz] = vecToWorld(mxL, myL, mzL);
        samples.push({ X, Y, Z, mx, my, mz });
      }
    }
    return samples;
  }

  let mxL = m.orientation === 'sideways' ? M0 : 0;
  let myL = m.orientation === 'diametric' ? M0 : 0;
  let mzL = m.orientation === 'polar' ? M0 : 0;
  if ((m.shape === 'cuboid' || m.shape === 'cube') && m.edgeOn) {
    if (m.orientation === 'diametric') {
      mxL = 0;
      myL = M0;
      mzL = 0;
    } else {
      const byRot = (0 - mzL) * Math.SQRT1_2;
      const bzRot = (0 + mzL) * Math.SQRT1_2;
      myL = byRot;
      mzL = bzRot;
    }
  }

  if (m.shape === 'ring') {
    const rOut = Math.max(4, m.sizeMm);
    const ratio = Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
    const rIn = rOut * ratio;
    const rMid = 0.5 * (rOut + rIn);
    const L = Math.max(2, m.thicknessMm);
    const vol = Math.PI * (rOut * rOut - rIn * rIn) * (2 * L);
    const nAz = 6;
    const zPts = [-0.577 * L, 0.577 * L];
    const weight = vol / (nAz * zPts.length);
    const [mx, my, mz] = vecToWorld(mxL * weight, myL * weight, mzL * weight);
    for (let k = 0; k < nAz; k++) {
      const ang = (2 * Math.PI * k) / nAz;
      const u1 = rMid * Math.cos(ang);
      const u2 = rMid * Math.sin(ang);
      for (const zOff of zPts) {
        const [xL, yL, zL] =
          m.orientation === 'sideways' ? [zOff, u1, u2] : [u1, u2, zOff];
        const [X, Y, Z] = toWorld(xL, yL, zL);
        samples.push({ X, Y, Z, mx, my, mz });
      }
    }
    return samples;
  }

  let vol = 8 * b.localHalfX * b.localHalfY * b.localHalfZ;
  if (m.shape === 'sphere') {
    const R = Math.max(2, m.sizeMm);
    vol = (4 / 3) * Math.PI * R * R * R;
  } else if (m.shape === 'cylinder') {
    const R = Math.max(2, m.sizeMm);
    const L = Math.max(2, m.thicknessMm);
    vol = Math.PI * R * R * (2 * L);
  }

  const g = 0.52;
  const weight = vol / 8.0;
  const [mx, my, mz] = vecToWorld(mxL * weight, myL * weight, mzL * weight);
  for (const sx of [-g, g]) {
    for (const sy of [-g, g]) {
      for (const sz of [-g, g]) {
        const [X, Y, Z] = toWorld(
          sx * b.localHalfX,
          sy * b.localHalfY,
          sz * b.localHalfZ
        );
        samples.push({ X, Y, Z, mx, my, mz });
      }
    }
  }
  return samples;
}

/**
 * Rzeczywista magnetostatyczna energia oddziaływania dwóch brył 3D:
 * U = - integral M_b(r) · B_a(r) dV liczona we współrzędnych 3D z getAssembly3DLayout
 * (uwzględnia różnice grubości cz, remanencję, objętość oraz odwrócony strumień w otworze pierścienia).
 * Wartość ujemna (< 0) oznacza przyciąganie, dodatnia (> 0) — odpychanie.
 */
export function computePairPoleEnergy(
  a: FerroMagnet,
  b: FerroMagnet,
  referenceAssembly?: FerroMagnet[]
): number {
  const pairList =
    referenceAssembly && referenceAssembly.length >= 2 ? referenceAssembly : [a, b];
  const layout = getAssembly3DLayout(pairList, true);
  let idxA = pairList.findIndex((m) => m.id === a.id);
  let idxB = pairList.findIndex((m) => m.id === b.id);
  let plA: Magnet3DPlacement;
  let plB: Magnet3DPlacement;
  if (idxA >= 0 && idxB >= 0) {
    plA = {
      ...layout.placements[idxA],
      cx: a.x,
      cy: -a.y,
    };
    plB = {
      ...layout.placements[idxB],
      cx: b.x,
      cy: -b.y,
    };
  } else {
    const subLayout = getAssembly3DLayout([a, b], true);
    idxA = 0;
    idxB = 1;
    plA = subLayout.placements[0];
    plB = subLayout.placements[1];
  }

  const samplesB = buildMagnet3DDipoleSamples(b, plB);
  let uAB = 0;
  for (let i = 0; i < samplesB.length; i++) {
    const s = samplesB[i];
    const fieldA = evalMagnetAt3DCenter(s.X, s.Y, s.Z, plA.cx, plA.cy, plA.cz, a);
    uAB -= s.mx * fieldA.bx + s.my * fieldA.by + s.mz * fieldA.bz;
  }

  const samplesA = buildMagnet3DDipoleSamples(a, plA);
  let uBA = 0;
  for (let i = 0; i < samplesA.length; i++) {
    const s = samplesA[i];
    const fieldB = evalMagnetAt3DCenter(s.X, s.Y, s.Z, plB.cx, plB.cy, plB.cz, b);
    uBA -= s.mx * fieldB.bx + s.my * fieldB.by + s.mz * fieldB.bz;
  }

  // Normalizacja do skali porównywalnej ze starymi progami (rzędu ~10^-3..10^2) bez gubienia znaku ani proporcji momentów
  return 0.5 * (uAB + uBA) * 1e-8;
}

function roundMm(val: number): number {
  return Math.round(val * 10) / 10;
}

/**
 * Wyznacza dokładną odległość styku (0.0 mm szczeliny) dwóch brył wzdłuż jednostkowego wektora
 * stołu (dirTableX, dirTableY) skierowanego od magnesu `fromMag` ku magnesowi `toMag`,
 * z uwzględnieniem kątów obrotu OBU brył oraz otwartego prześwitu między ramionami podkowy U.
 */
function computePairHorizontalContactDistMm(
  fromMag: FerroMagnet,
  boundsFrom: Magnet3DBounds,
  toMag: FerroMagnet,
  boundsTo: Magnet3DBounds,
  dirTableX: number,
  dirTableY: number
): number {
  // Przejście z wektora na stole (x, y_down) na układ świata 3D (X = x, Y = -y_down)
  const wx = dirTableX;
  const wy = -dirTableY;

  const yawFrom = (-fromMag.angleDeg * Math.PI) / 180.0;
  const rFrom = evalHorizontalSupportMm(
    fromMag,
    boundsFrom,
    Math.cos(yawFrom),
    Math.sin(yawFrom),
    wx,
    wy
  );

  const yawTo = (-toMag.angleDeg * Math.PI) / 180.0;
  const rTo = evalHorizontalSupportMm(
    toMag,
    boundsTo,
    Math.cos(yawTo),
    Math.sin(yawTo),
    -wx,
    -wy
  );

  return rFrom + rTo;
}

/**
 * Sprawdza, czy mała bryła mieści się bez kolizji wewnątrz otwartego prześwitu między ramionami
 * leżącej podkowy U (eliminuje pozorną barierę powietrzną przed otwartymi ramionami N i S).
 */
function isInsideHorseshoeOpenMouthClear(
  horseshoe: FerroMagnet,
  other: FerroMagnet,
  boundsOther: Magnet3DBounds
): boolean {
  if (horseshoe.shape !== 'horseshoe' || horseshoe.orientation === 'polar') return false;
  const d = Math.max(6, horseshoe.sizeMm);
  const w = Math.max(2, horseshoe.thicknessMm * 0.55);
  const legHalf = Math.max(12, d * 1.15) * 0.5;
  const innerClearHalf = d - w;
  if (innerClearHalf <= 1.0) return false;

  const dxW = other.x - horseshoe.x;
  const dyW = -other.y - -horseshoe.y;
  const yawH = (-horseshoe.angleDeg * Math.PI) / 180.0;
  const cosH = Math.cos(yawH);
  const sinH = Math.sin(yawH);
  const xLoc = dxW * cosH + dyW * sinH;
  const yLoc = -dxW * sinH + dyW * cosH;

  const p = horseshoe.orientation === 'sideways' ? yLoc : xLoc;
  const q = horseshoe.orientation === 'sideways' ? xLoc : yLoc;

  // Kierunek poprzeczny p i wzdłużny q w układzie świata dla sprawdzenia promienia podparcia drugiej bryły
  const pWorldX = horseshoe.orientation === 'sideways' ? -sinH : cosH;
  const pWorldY = horseshoe.orientation === 'sideways' ? cosH : sinH;
  const qWorldX = horseshoe.orientation === 'sideways' ? cosH : -sinH;
  const qWorldY = horseshoe.orientation === 'sideways' ? sinH : cosH;

  const yawO = (-other.angleDeg * Math.PI) / 180.0;
  const cosO = Math.cos(yawO);
  const sinO = Math.sin(yawO);
  const rOtherP = evalHorizontalSupportMm(other, boundsOther, cosO, sinO, pWorldX, pWorldY);
  const rOtherQ = evalHorizontalSupportMm(other, boundsOther, cosO, sinO, -qWorldX, -qWorldY);

  const hasArch = horseshoe.hasArchYoke !== false;
  const backFloorQ = hasArch ? -legHalf + rOtherQ : -Infinity;
  return Math.abs(p) + rOtherP <= innerClearHalf - 0.1 && q >= backFloorQ && q <= legHalf + rOtherQ + 2.0;
}

/**
 * Fizyczne rozwiązywanie położenia przeciąganego magnesu oraz jego sąsiadów w 3D:
 * 1. Przeciwne bieguny (energia < 0) na tym samym poziomie Z dokują ze ZEROWĄ szczeliną (0.0 mm)
 *    z dokładnym obrotem półwymiarów obu brył.
 * 2. Jednoimienne bieguny czołowe (energia > 0) odpychają sąsiada z poduszką magnetyczną (~9.5 mm).
 * 3. Mały magnes w otworze dużego pierścienia centruje się tylko przy ujemnej energii oddziaływania
 *    z odwróconym strumieniem powrotnym w otworze.
 * 4. Obsługuje również ruch w osi Z (rzuty boczne i górny/dolny yx_top, yx_bottom) bez przenikania brył.
 */
export function resolveMagnetDragInteraction(
  magnets: FerroMagnet[],
  movingId: string,
  rawX: number,
  rawY: number,
  interactionEnabled = true,
  lensShape: FerroLensShape = 'circle',
  rawZ?: number
): FerroMagnet[] {
  const idx = magnets.findIndex((m) => m.id === movingId);
  if (idx < 0) return magnets;

  const isSquare = lensShape === 'square';
  const maxSqCoord = 82;

  const clampArena = (x: number, y: number): [number, number] => {
    if (isSquare) {
      return [
        Math.max(-maxSqCoord, Math.min(maxSqCoord, x)),
        Math.max(-maxSqCoord, Math.min(maxSqCoord, y)),
      ];
    }
    const r = Math.hypot(x, y);
    const maxR = 84;
    if (r <= maxR) return [x, y];
    return [(x / r) * maxR, (y / r) * maxR];
  };

  const [mx, my] = clampArena(rawX, rawY);
  const updated = magnets.map((m) => ({ ...m }));
  const moving = updated[idx];
  const prevZ = moving.z ?? 0;
  if (rawZ !== undefined) {
    moving.z = Math.max(-55, Math.min(0, roundMm(rawZ)));
  }

  if (!interactionEnabled || updated.length <= 1) {
    moving.x = roundMm(mx);
    moving.y = roundMm(my);
    return updated;
  }

  moving.x = mx;
  moving.y = my;

  const boundsList = updated.map(getMagnet3DBounds);
  let maxHz = 0;
  for (let i = 0; i < boundsList.length; i++) {
    if (boundsList[i].localHalfZ > maxHz) maxHz = boundsList[i].localHalfZ;
  }
  const getZInterval = (mItem: FerroMagnet, bItem: Magnet3DBounds): [number, number] => {
    const cz = maxHz - bItem.localHalfZ + (mItem.z ?? 0);
    return [cz + bItem.zMinLoc, cz + bItem.zMaxLoc];
  };
  const sharesVerticalLevel = (otherIdx: number): boolean => {
    const [zMinM, zMaxM] = getZInterval(moving, boundsList[idx]);
    const [zMinO, zMaxO] = getZInterval(updated[otherIdx], boundsList[otherIdx]);
    return zMaxM > zMinO + 0.15 && zMaxO > zMinM + 0.15;
  };

  const extM = getMagnetFootprintHalfExtents(moving);
  const boundsM = boundsList[idx];
  let snappedToAttraction = false;
  let bestSnapDist = 4.2;
  let snapX = moving.x;
  let snapY = moving.y;
  let snapAngle = moving.angleDeg;

  const getMaxHorizRadius = (mag: FerroMagnet, ext: { halfX: number; halfY: number }): number =>
    mag.shape === 'sphere' ||
    ((mag.shape === 'cylinder' || mag.shape === 'ring') && mag.orientation !== 'sideways')
      ? ext.halfX
      : Math.hypot(ext.halfX, ext.halfY);

  const getUprightRingHoleRadius = (mag: FerroMagnet): number => {
    if (mag.shape !== 'ring' || mag.orientation === 'sideways') return 0;
    const rOut = Math.max(4, mag.sizeMm);
    return rOut * Math.max(0.2, Math.min(0.82, mag.innerRatio || 0.5));
  };

  for (let i = 0; i < updated.length; i++) {
    if (i === idx || !sharesVerticalLevel(i)) continue;
    const o = updated[i];
    const extO = getMagnetFootprintHalfExtents(o);
    const boundsO = boundsList[i];

    // Współosiowe osadzanie małego magnesu w otworze dużego pierścienia — tylko gdy energia w otworze < 0!
    const holeO = getUprightRingHoleRadius(o);
    const rMaxM = getMaxHorizRadius(moving, extM);
    const holeM = getUprightRingHoleRadius(moving);
    const rMaxO = getMaxHorizRadius(o, extO);
    if (
      (holeO > 0 && rMaxM <= holeO - 0.8) ||
      (holeM > 0 && rMaxO <= holeM - 0.8)
    ) {
      const centerDist = Math.hypot(mx - o.x, my - o.y);
      if (centerDist < 3.6 && centerDist < bestSnapDist) {
        const probeCenter: FerroMagnet = { ...moving, x: o.x, y: o.y };
        if (computePairPoleEnergy(probeCenter, o, updated) < -1e-6) {
          bestSnapDist = centerDist;
          snapX = o.x;
          snapY = o.y;
          snappedToAttraction = true;
        }
      }
      continue;
    }

    const radO = (o.angleDeg * Math.PI) / 180;
    const ux = Math.cos(radO);
    const uy = Math.sin(radO);
    const nx = -uy;
    const ny = ux;

    const dirsTable: Array<[number, number]> = [
      [ux, uy],
      [-ux, -uy],
      [nx, ny],
      [-nx, -ny],
    ];

    // Dodatkowe kotwice bezpośrednio na obu otwartych czubkach ramion podkowy U
    const candidateAnchors: Array<[number, number]> = [];
    for (const [dtx, dty] of dirsTable) {
      const touchDist = computePairHorizontalContactDistMm(o, boundsO, moving, boundsM, dtx, dty);
      candidateAnchors.push([o.x + dtx * touchDist, o.y + dty * touchDist]);
    }
    if (o.shape === 'horseshoe' && o.orientation !== 'polar') {
      const d = Math.max(6, o.sizeMm);
      const legHalf = Math.max(12, d * 1.15) * 0.5;
      // W układzie stołu (x, y_down): przy angleDeg=0 i diametric czubki leżą w y_down = -legHalf (tj. Y_world = +legHalf) i x = ±d
      const tipDirX = o.orientation === 'sideways' ? ux : -nx;
      const tipDirY = o.orientation === 'sideways' ? uy : -ny;
      const sepDirX = o.orientation === 'sideways' ? nx : ux;
      const sepDirY = o.orientation === 'sideways' ? ny : uy;
      const rMovTip = evalHorizontalSupportMm(
        moving,
        boundsM,
        Math.cos((-moving.angleDeg * Math.PI) / 180),
        Math.sin((-moving.angleDeg * Math.PI) / 180),
        -tipDirX,
        tipDirY
      );
      for (const side of [-1, 1]) {
        candidateAnchors.push([
          o.x + sepDirX * (side * d) + tipDirX * (legHalf + rMovTip),
          o.y + sepDirY * (side * d) + tipDirY * (legHalf + rMovTip),
        ]);
      }
    }

    for (let a = 0; a < candidateAnchors.length; a++) {
      const [ax, ay] = candidateAnchors[a];
      const d = Math.hypot(mx - ax, my - ay);
      if (d < bestSnapDist) {
        const probe: FerroMagnet = { ...moving, x: ax, y: ay };
        if (computePairPoleEnergy(probe, o, updated) < -1e-6) {
          bestSnapDist = d;
          snapX = ax;
          snapY = ay;
          snappedToAttraction = true;
          const diff = (((moving.angleDeg - o.angleDeg) % 90) + 90) % 90;
          if (diff <= 7 || diff >= 83) {
            const kQuarterTurns = Math.round((moving.angleDeg - o.angleDeg) / 90);
            snapAngle = (((o.angleDeg + kQuarterTurns * 90) % 360) + 360) % 360;
          }
        }
      }
    }
  }

  if (snappedToAttraction && rawZ === undefined) {
    moving.x = roundMm(snapX);
    moving.y = roundMm(snapY);
    moving.angleDeg = snapAngle;
    return updated;
  }

  const REPEL_CUSHION_MM = 9.5;
  const isVerticalDrag = rawZ !== undefined && Math.abs((moving.z ?? 0) - prevZ) > 0.05 && Math.hypot(mx - magnets[idx].x, my - magnets[idx].y) < 0.05;

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < updated.length; i++) {
      if (i === idx || !sharesVerticalLevel(i)) continue;
      const o = updated[i];
      const extO = getMagnetFootprintHalfExtents(o);
      const boundsO = boundsList[i];

      if (
        isInsideHorseshoeOpenMouthClear(o, moving, boundsM) ||
        isInsideHorseshoeOpenMouthClear(moving, o, boundsO)
      ) {
        continue;
      }

      const holeO = getUprightRingHoleRadius(o);
      const rMaxM = getMaxHorizRadius(moving, extM);
      const holeM = getUprightRingHoleRadius(moving);
      const rMaxO = getMaxHorizRadius(o, extO);
      const fitsInsideHole =
        (holeO > 0 && rMaxM <= holeO - 0.8) ||
        (holeM > 0 && rMaxO <= holeM - 0.8);

      let dx = o.x - moving.x;
      let dy = o.y - moving.y;
      const rawDist = Math.hypot(dx, dy);

      if (fitsInsideHole) {
        const activeHole = holeO > 0 && rMaxM <= holeO - 0.8 ? holeO : holeM;
        const activeOuter = holeO > 0 && rMaxM <= holeO - 0.8 ? Math.max(4, o.sizeMm) : Math.max(4, moving.sizeMm);
        const activeInnerBody = holeO > 0 && rMaxM <= holeO - 0.8 ? rMaxM : rMaxO;
        const maxHoleClearDist = activeHole - activeInnerBody;
        const minOutsideClearDist = activeOuter + activeInnerBody;
        if (rawDist <= maxHoleClearDist) {
          const holeEnergy = computePairPoleEnergy(moving, o, updated);
          if (holeEnergy > 1e-6 && maxHoleClearDist > 0.5) {
            // Odpychanie w otworze pierścienia: wypycha mały magnes ku ściance wewnętrznej zamiast kleić w środku
            const dirOutX = rawDist > 1e-3 ? -dx / rawDist : 1;
            const dirOutY = rawDist > 1e-3 ? -dy / rawDist : 0;
            const targetR = Math.max(rawDist, Math.min(maxHoleClearDist, 0.72 * maxHoleClearDist));
            moving.x = o.x + dirOutX * targetR;
            moving.y = o.y + dirOutY * targetR;
          }
          continue;
        }
        if (rawDist >= minOutsideClearDist) {
          continue;
        }
        const dirHoleX = rawDist > 1e-3 ? dx / rawDist : 1;
        const dirHoleY = rawDist > 1e-3 ? dy / rawDist : 0;
        const wallMid = 0.5 * (maxHoleClearDist + minOutsideClearDist);
        const targetDist = rawDist < wallMid ? maxHoleClearDist : minOutsideClearDist;
        const [bx, by] = clampArena(
          o.x - dirHoleX * targetDist,
          o.y - dirHoleY * targetDist
        );
        moving.x = bx;
        moving.y = by;
        continue;
      }

      let dist = rawDist;
      if (dist < 1e-3) {
        dx = 1;
        dy = 0;
        dist = 1;
      }
      const dirX = dx / dist; // od moving ku o
      const dirY = dy / dist;

      const contactDist = computePairHorizontalContactDistMm(
        moving,
        boundsM,
        o,
        boundsO,
        dirX,
        dirY
      );

      // Jeśli użytkownik przesuwa bryłę wyłącznie w osi Z (np. na widoku xz / zy / yx_top) i bryły nakładają się w poziomie, zatrzymaj Z na ściance!
      if (isVerticalDrag && dist < contactDist - 0.1) {
        const [zMinM, zMaxM] = getZInterval(moving, boundsM);
        const [zMinO, zMaxO] = getZInterval(o, boundsO);
        const zCenterM = 0.5 * (zMinM + zMaxM);
        const zCenterO = 0.5 * (zMinO + zMaxO);
        const curZ = moving.z ?? 0;
        if (zCenterM >= zCenterO) {
          const neededShift = zMaxO - zMinM + 0.05;
          moving.z = Math.min(0, roundMm(curZ + neededShift));
        } else {
          const neededShift = zMaxM - zMinO + 0.05;
          moving.z = Math.max(-55, roundMm(curZ - neededShift));
        }
        if (!sharesVerticalLevel(i)) continue;
      }

      const bothUprightPolar =
        moving.orientation === 'polar' &&
        o.orientation === 'polar' &&
        moving.shape !== 'horseshoe' &&
        o.shape !== 'horseshoe';
      const energy = computePairPoleEnergy(moving, o, updated);

      if (energy > 1e-6 && !bothUprightPolar && rawZ === undefined) {
        const minAllowedDist = contactDist + REPEL_CUSHION_MM;
        if (dist < minAllowedDist) {
          const push = minAllowedDist - dist;
          const [pushedOx, pushedOy] = clampArena(o.x + dirX * push, o.y + dirY * push);
          o.x = roundMm(pushedOx);
          o.y = roundMm(pushedOy);

          const remDx = moving.x - o.x;
          const remDy = moving.y - o.y;
          const remDist = Math.hypot(remDx, remDy);
          const hardMin = contactDist + REPEL_CUSHION_MM * 0.85;
          if (remDist < hardMin && remDist > 1e-3) {
            const back = hardMin - remDist;
            const [bx, by] = clampArena(
              moving.x + (remDx / remDist) * back,
              moving.y + (remDy / remDist) * back
            );
            moving.x = bx;
            moving.y = by;
          }
        }
      } else {
        const minClearance = bothUprightPolar && energy > 1e-6 ? contactDist + 1.2 : contactDist;
        if (dist < minClearance) {
          const back = minClearance - dist;
          const [bx, by] = clampArena(moving.x - dirX * back, moving.y - dirY * back);
          moving.x = bx;
          moving.y = by;
        }
      }
    }
  }

  moving.x = roundMm(moving.x);
  moving.y = roundMm(moving.y);
  return updated;
}

/**
 * Zachowana funkcja pomocnicza dla zgodności z testami dokowania.
 */
export function snapMagnetToNeighbors(
  moving: FerroMagnet,
  targetX: number,
  targetY: number,
  others: FerroMagnet[]
): { x: number; y: number; snapped: boolean } {
  const list = [...others.filter((o) => o.id !== moving.id), { ...moving, x: targetX, y: targetY }];
  const res = resolveMagnetDragInteraction(list, moving.id, targetX, targetY, true);
  const out = res.find((m) => m.id === moving.id)!;
  const snapped = Math.hypot(out.x - targetX, out.y - targetY) > 0.6;
  return { x: out.x, y: out.y, snapped };
}

function buildMultipolarHorseshoeMagnets(prefix: string): FerroMagnet[] {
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
  // Gęsty, bezszczelinowy łuk wielobiegunowy (7 stycznych segmentów z odwróceniem biegunowości w koronie — Ryc. 87–89)
  const archPolarities: Array<1 | -1> = [1, 1, -1, -1, -1, 1, 1];
  for (let k = 0; k < archSegments; k++) {
    const th = Math.PI - ((k + 0.5) * Math.PI) / archSegments; // od pi (-X) przez pi/2 (+Y_down) do 0 (+X)
    const x = Number((archR * Math.cos(th)).toFixed(2));
    const y = Number((archY0 + archR * Math.sin(th)).toFixed(2));
    // Styczna wzdłuż łuku od lewego ramienia ku prawemu w układzie ekranu (x, y_down): (-sin(th), cos(th)) -> thDeg - 90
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

export const FERRO_EXPERIMENT_PRESETS: FerroExperimentPreset[] = [
  {
    id: 'polar_cylinder_single',
    title: '1. Walec polarny (biegun do szyby)',
    recommendedMode: 'darkfield_ring',
    magnets: [
      {
        id: 'm-cyl-1',
        shape: 'cylinder',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 7000,
        sizeMm: 6,
        thicknessMm: 6.5,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'sideways_bar_dipole',
    title: '2. Sztabka na boku (dipol płaski)',
    recommendedMode: 'darkfield_ring',
    magnets: [
      {
        id: 'm-bar-1',
        shape: 'cuboid',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 7000,
        sizeMm: 8,
        thicknessMm: 3.5,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'ring_axial_hollow',
    title: '3. Pierścień — bieguny wzdłuż osi',
    recommendedMode: 'darkfield_ring',
    magnets: [
      {
        id: 'm-ring-ax',
        shape: 'ring',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 7500,
        sizeMm: 32,
        thicknessMm: 11,
        innerRatio: 0.7,
      },
    ],
  },
  {
    id: 'ring_diametric_hollow',
    title: '4. Pierścień — bieguny w poprzek',
    recommendedMode: 'polarized_crossed',
    magnets: [
      {
        id: 'm-ring-dia',
        shape: 'ring',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'diametric',
        polaritySign: 1,
        remanenceGauss: 7500,
        sizeMm: 32,
        thicknessMm: 11,
        innerRatio: 0.7,
      },
    ],
  },
  {
    id: 'horseshoe_classic_u',
    title: '5. Podkowa klasyczna U (dipolowa)',
    recommendedMode: 'darkfield_ring',
    magnets: [
      {
        id: 'm-u-1',
        shape: 'horseshoe',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'diametric',
        polaritySign: 1,
        remanenceGauss: 7000,
        sizeMm: 11,
        thicknessMm: 7.5,
        innerRatio: 0.5,
        hasArchYoke: true,
      },
    ],
  },
  {
    id: 'horseshoe_multipolar_u',
    title: '5b. Podkowa wielobiegunowa U (aktywny łuk — Ryc. 87–89)',
    recommendedMode: 'darkfield_ring',
    magnets: buildMultipolarHorseshoeMagnets('m-mu'),
  },
  {
    id: 'combine_along_attract_ns',
    title: '6. Wzdłuż: złączone N–S (przyciąganie)',
    recommendedMode: 'darkfield_ring',
    magnets: [
      {
        id: 'c-ns-1',
        shape: 'cuboid',
        x: -8,
        y: 0,
        angleDeg: 0,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 6500,
        sizeMm: 8,
        thicknessMm: 3.5,
        innerRatio: 0.5,
      },
      {
        id: 'c-ns-2',
        shape: 'cuboid',
        x: 8,
        y: 0,
        angleDeg: 0,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 6500,
        sizeMm: 8,
        thicknessMm: 3.5,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'combine_along_repel_nn',
    title: '7. Wzdłuż: odpychanie N–N (ściana między biegunami)',
    recommendedMode: 'darkfield_ring',
    magnets: [
      {
        id: 'c-nn-1',
        shape: 'cuboid',
        x: -14,
        y: 0,
        angleDeg: 0,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 6750,
        sizeMm: 8,
        thicknessMm: 3.5,
        innerRatio: 0.5,
      },
      {
        id: 'c-nn-2',
        shape: 'cuboid',
        x: 14,
        y: 0,
        angleDeg: 180,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 6750,
        sizeMm: 8,
        thicknessMm: 3.5,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'combine_across_side_by_side',
    title: '8. W poprzek: złączone bokami N–S',
    recommendedMode: 'darkfield_ring',
    magnets: [
      {
        id: 'c-side-1',
        shape: 'cuboid',
        x: 0,
        y: -3.5,
        angleDeg: 0,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 6500,
        sizeMm: 8,
        thicknessMm: 3.5,
        innerRatio: 0.5,
      },
      {
        id: 'c-side-2',
        shape: 'cuboid',
        x: 0,
        y: 3.5,
        angleDeg: 180,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 6500,
        sizeMm: 8,
        thicknessMm: 3.5,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'asymmetric_900_200_apollonius',
    title: '9. Para niesymetryczna 9500 G + 2125 G',
    recommendedMode: 'darkfield_ring',
    magnets: [
      {
        id: 'm-900',
        shape: 'cylinder',
        x: -18,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 7.5,
        thicknessMm: 8,
        innerRatio: 0.5,
      },
      {
        id: 'm-200',
        shape: 'cylinder',
        x: 20,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: -1,
        remanenceGauss: 2125,
        sizeMm: 5,
        thicknessMm: 5.5,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'tripolar_triangle_nnn',
    title: '10. Trójkąt jednoimienny N–N–N',
    recommendedMode: 'darkfield_ring',
    magnets: [
      {
        id: 'tri-1',
        shape: 'cylinder',
        x: 0,
        y: -24,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 6500,
        sizeMm: 6,
        thicknessMm: 6.5,
        innerRatio: 0.5,
      },
      {
        id: 'tri-2',
        shape: 'cylinder',
        x: -21,
        y: 12,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 6500,
        sizeMm: 6,
        thicknessMm: 6.5,
        innerRatio: 0.5,
      },
      {
        id: 'tri-3',
        shape: 'cylinder',
        x: 21,
        y: 12,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 6500,
        sizeMm: 6,
        thicknessMm: 6.5,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'tetrapolar_quadrupole_cross',
    title: '11. Układ czterobiegunowy N–S–N–S',
    recommendedMode: 'darkfield_ring',
    magnets: [
      {
        id: 'quad-1',
        shape: 'cylinder',
        x: -20,
        y: -20,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 6500,
        sizeMm: 6,
        thicknessMm: 6.5,
        innerRatio: 0.5,
      },
      {
        id: 'quad-2',
        shape: 'cylinder',
        x: 20,
        y: -20,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: -1,
        remanenceGauss: 6500,
        sizeMm: 6,
        thicknessMm: 6.5,
        innerRatio: 0.5,
      },
      {
        id: 'quad-3',
        shape: 'cylinder',
        x: 20,
        y: 20,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 6500,
        sizeMm: 6,
        thicknessMm: 6.5,
        innerRatio: 0.5,
      },
      {
        id: 'quad-4',
        shape: 'cylinder',
        x: -20,
        y: 20,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: -1,
        remanenceGauss: 6500,
        sizeMm: 6,
        thicknessMm: 6.5,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'hexapolar_6_discs',
    title: '12. Układ sześciobiegunowy (6 krążków)',
    recommendedMode: 'darkfield_ring',
    magnets: Array.from({ length: 6 }, (_, idx) => {
      const ang = (idx * Math.PI) / 3;
      return {
        id: `hex-${idx + 1}`,
        shape: 'cylinder' as const,
        x: Math.round(Math.cos(ang) * 30 * 2) / 2,
        y: Math.round(Math.sin(ang) * 30 * 2) / 2,
        angleDeg: 0,
        orientation: 'polar' as const,
        polaritySign: (idx % 2 === 0 ? 1 : -1) as 1 | -1,
        remanenceGauss: 6500,
        sizeMm: 6,
        thicknessMm: 6.5,
        innerRatio: 0.5,
      };
    }),
  },
  {
    id: 'halbach_linear_array',
    title: '13. Szyk jednokierunkowy Halbacha',
    recommendedMode: 'darkfield_ring',
    magnets: [
      {
        id: 'hal-1',
        shape: 'cube',
        x: -28,
        y: 0,
        angleDeg: 270,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 7000,
        sizeMm: 7,
        thicknessMm: 7,
        innerRatio: 0.5,
      },
      {
        id: 'hal-2',
        shape: 'cube',
        x: -14,
        y: 0,
        angleDeg: 0,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 7000,
        sizeMm: 7,
        thicknessMm: 7,
        innerRatio: 0.5,
      },
      {
        id: 'hal-3',
        shape: 'cube',
        x: 0,
        y: 0,
        angleDeg: 90,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 7000,
        sizeMm: 7,
        thicknessMm: 7,
        innerRatio: 0.5,
      },
      {
        id: 'hal-4',
        shape: 'cube',
        x: 14,
        y: 0,
        angleDeg: 180,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 7000,
        sizeMm: 7,
        thicknessMm: 7,
        innerRatio: 0.5,
      },
      {
        id: 'hal-5',
        shape: 'cube',
        x: 28,
        y: 0,
        angleDeg: 270,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 7000,
        sizeMm: 7,
        thicknessMm: 7,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'sphere_dipole',
    title: '14. Kulka dipolowa (dipol kulisty)',
    recommendedMode: 'darkfield_ring',
    magnets: [
      {
        id: 'm-sphere-1',
        shape: 'sphere',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 8500,
        sizeMm: 8,
        thicknessMm: 8,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'markoulakis_12_skewed_ring',
    title: '15. Pierścień skośny 12× płytek 10×10×1 mm (Markoulakis 2018)',
    recommendedMode: 'darkfield_ring',
    recommendedOptics: {
      mode: 'darkfield_ring',
      lensShape: 'circle',
      colorId: 'amber_red',
      onGlass: true,
    },
    magnets: Array.from({ length: 12 }, (_, idx) => {
      const phiDeg = idx * 30;
      const phiRad = (phiDeg * Math.PI) / 180;
      const ringR = 24;
      return {
        id: `skew12-${idx + 1}`,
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
  {
    id: 'wheeler_cube_edge_on',
    title: 'W1. Sześcian na krawędzi równikowej pod szkłem (płaszczyzna bezwładności)',
    group: 'wheeler',
    recommendedMode: 'darkfield_ring',
    recommendedOptics: {
      mode: 'darkfield_ring',
      lensShape: 'circle',
      colorId: 'amber_red',
      onGlass: false,
      helicalFieldTwist: 0.25,
    },
    magnets: [
      {
        id: 'wh-cube-edge',
        shape: 'cube',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'sideways',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 7,
        thicknessMm: 7,
        innerRatio: 0.5,
        edgeOn: true,
      },
    ],
  },
  {
    id: 'wheeler_cube_rgb_dissection',
    title: 'W2. Sześcian pochylony krawędzią biegunową 45° w pierścieniu trójbarwnym',
    group: 'wheeler',
    recommendedMode: 'darkfield_ring',
    recommendedOptics: {
      mode: 'darkfield_ring',
      lensShape: 'circle',
      colorId: 'wheeler_rgb',
      onGlass: false,
      helicalFieldTwist: 0.25,
    },
    magnets: [
      {
        id: 'wh-cube-rgb',
        shape: 'cube',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 9500,
        sizeMm: 7,
        thicknessMm: 7,
        innerRatio: 0.5,
        edgeOn: true,
      },
    ],
  },
  {
    id: 'wheeler_two_cylinders_nonpolar',
    title: 'W3. Dwa walce złączone bokami (gwiazda wygaszenia)',
    group: 'wheeler',
    recommendedMode: 'darkfield_ring',
    recommendedOptics: {
      mode: 'darkfield_ring',
      lensShape: 'circle',
      colorId: 'yellow',
      onGlass: false,
      helicalFieldTwist: 0.25,
    },
    magnets: [
      {
        id: 'wh-cyl-l',
        shape: 'cylinder',
        x: -6,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 8500,
        sizeMm: 6,
        thicknessMm: 6.5,
        innerRatio: 0.5,
      },
      {
        id: 'wh-cyl-r',
        shape: 'cylinder',
        x: 6,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: -1,
        remanenceGauss: 8500,
        sizeMm: 6,
        thicknessMm: 6.5,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'wheeler_cylinder_in_ring',
    title: 'W4. Walec osadzony w otworze dużego pierścienia',
    group: 'wheeler',
    recommendedMode: 'darkfield_ring',
    recommendedOptics: {
      mode: 'darkfield_ring',
      lensShape: 'circle',
      colorId: 'amber_red',
      onGlass: false,
      helicalFieldTwist: 0.25,
    },
    magnets: [
      {
        id: 'wh-outer-ring',
        shape: 'ring',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 6000,
        sizeMm: 32,
        thicknessMm: 11,
        innerRatio: 0.7,
      },
      {
        id: 'wh-inner-cyl',
        shape: 'cylinder',
        x: 0,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: -1,
        remanenceGauss: 8500,
        sizeMm: 6,
        thicknessMm: 6.5,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'wheeler_two_rings_repulsion',
    title: 'W5. Dwa pierścienie w odpychaniu jednoimiennym',
    group: 'wheeler',
    recommendedMode: 'darkfield_ring',
    recommendedOptics: {
      mode: 'darkfield_ring',
      lensShape: 'circle',
      colorId: 'amber_red',
      onGlass: false,
      helicalFieldTwist: 0.25,
    },
    magnets: [
      {
        id: 'wh-ring-1',
        shape: 'ring',
        x: -36,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 7000,
        sizeMm: 32,
        thicknessMm: 11,
        innerRatio: 0.7,
      },
      {
        id: 'wh-ring-2',
        shape: 'ring',
        x: 36,
        y: 0,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 7000,
        sizeMm: 32,
        thicknessMm: 11,
        innerRatio: 0.7,
      },
    ],
  },
  {
    id: 'wheeler_three_rings_compression',
    title: 'W6. Trzy pierścienie ściskające pole w trójkącie',
    group: 'wheeler',
    recommendedMode: 'darkfield_ring',
    recommendedOptics: {
      mode: 'darkfield_ring',
      lensShape: 'circle',
      colorId: 'amber_red',
      onGlass: false,
      helicalFieldTwist: 0.25,
    },
    magnets: [
      {
        id: 'wh-tri-r1',
        shape: 'ring',
        x: 0,
        y: -39,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 7000,
        sizeMm: 32,
        thicknessMm: 11,
        innerRatio: 0.7,
      },
      {
        id: 'wh-tri-r2',
        shape: 'ring',
        x: -34,
        y: 20,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 7000,
        sizeMm: 32,
        thicknessMm: 11,
        innerRatio: 0.7,
      },
      {
        id: 'wh-tri-r3',
        shape: 'ring',
        x: 34,
        y: 20,
        angleDeg: 0,
        orientation: 'polar',
        polaritySign: 1,
        remanenceGauss: 7000,
        sizeMm: 32,
        thicknessMm: 11,
        innerRatio: 0.7,
      },
    ],
  },
  {
    id: 'wheeler_three_cubes_inversion',
    title: 'W7. Trzy sześciany z odwróconym środkowym (punkty inwersji)',
    group: 'wheeler',
    recommendedMode: 'darkfield_ring',
    recommendedOptics: {
      mode: 'darkfield_ring',
      lensShape: 'circle',
      colorId: 'amber_red',
      onGlass: false,
      helicalFieldTwist: 0.25,
    },
    magnets: [
      {
        id: 'wh-c3-1',
        shape: 'cube',
        x: -18,
        y: 0,
        angleDeg: 0,
        orientation: 'diametric',
        polaritySign: 1,
        remanenceGauss: 8000,
        sizeMm: 7,
        thicknessMm: 7,
        innerRatio: 0.5,
      },
      {
        id: 'wh-c3-2',
        shape: 'cube',
        x: 0,
        y: 0,
        angleDeg: 180,
        orientation: 'diametric',
        polaritySign: 1,
        remanenceGauss: 8000,
        sizeMm: 7,
        thicknessMm: 7,
        innerRatio: 0.5,
      },
      {
        id: 'wh-c3-3',
        shape: 'cube',
        x: 18,
        y: 0,
        angleDeg: 0,
        orientation: 'diametric',
        polaritySign: 1,
        remanenceGauss: 8000,
        sizeMm: 7,
        thicknessMm: 7,
        innerRatio: 0.5,
      },
    ],
  },
  {
    id: 'tufaile_12_magnets_fig1',
    title: 'T1. Układ 12 magnesów z Rys. 1 artykułu o horocyklach (komórki świetlne)',
    group: 'standard',
    recommendedMode: 'darkfield_ring',
    recommendedOptics: {
      mode: 'darkfield_ring',
      lensShape: 'circle',
      colorId: 'white',
      onGlass: false,
    },
    magnets: [
      ...Array.from({ length: 8 }, (_, k) => {
        const ang = (k * Math.PI) / 4;
        return {
          id: `t12-out-${k + 1}`,
          shape: 'cylinder' as const,
          x: Math.round(46 * Math.cos(ang) * 10) / 10,
          y: Math.round(46 * Math.sin(ang) * 10) / 10,
          angleDeg: 0,
          orientation: 'polar' as const,
          polaritySign: (k % 2 === 0 ? 1 : -1) as 1 | -1,
          remanenceGauss: 7800,
          sizeMm: 6,
          thicknessMm: 6.5,
          innerRatio: 0.5,
        };
      }),
      ...Array.from({ length: 4 }, (_, k) => {
        const ang = (k * Math.PI) / 2 + Math.PI / 4;
        return {
          id: `t12-in-${k + 1}`,
          shape: 'cylinder' as const,
          x: Math.round(20 * Math.cos(ang) * 10) / 10,
          y: Math.round(20 * Math.sin(ang) * 10) / 10,
          angleDeg: 0,
          orientation: 'polar' as const,
          polaritySign: (k % 2 === 0 ? -1 : 1) as 1 | -1,
          remanenceGauss: 8200,
          sizeMm: 6,
          thicknessMm: 6.5,
          innerRatio: 0.5,
        };
      }),
    ],
  },
  {
    id: 'tufaile_sextupole_ellipse_2023',
    title: 'T2. Sześciobiegun na elipsie — rozszczepienie izogir (Rys. 11 pracy z 2023 r.)',
    group: 'standard',
    recommendedMode: 'polarized_crossed',
    recommendedOptics: {
      mode: 'polarized_crossed',
      lensShape: 'circle',
      colorId: 'amber_red',
      onGlass: false,
    },
    magnets: Array.from({ length: 6 }, (_, k) => {
      const ang = (k * Math.PI) / 3;
      return {
        id: `t6-el-${k + 1}`,
        shape: 'cylinder' as const,
        x: Math.round(28 * Math.cos(ang) * 10) / 10,
        y: Math.round(42 * Math.sin(ang) * 10) / 10,
        angleDeg: 0,
        orientation: 'polar' as const,
        polaritySign: (k % 2 === 0 ? 1 : -1) as 1 | -1,
        remanenceGauss: 8500,
        sizeMm: 6.5,
        thicknessMm: 6.5,
        innerRatio: 0.5,
      };
    }),
  },
];
