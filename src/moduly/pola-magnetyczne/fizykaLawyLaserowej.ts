import {
  FerroMagnet,
  FERROCELL_RADIUS_MM,
  sampleFerroFieldAtMm,
  getMagnet3DBounds,
  getAssembly3DLayout,
  computeFerrocellStericKappaZ,
  computeMagnetiteMieEfficiency,
} from './fizykaSoczewki';

/** Parametr swobody komory laserowej (~25 um w doświadczeniu dyfrakcyjnym Tufaile 2021, Ryc. 6–7, kappaZ -> 1.0 dla silnych pól) */
export const LASER_CELL_CONFINEMENT = 1.96;
/** Współczynnik załamania zawiesiny magnetytowej w nośniku olejowym */
export const LASER_FERROFLUID_N = 1.47;

export type LaserWavelengthId = 'red' | 'green' | 'violet' | 'white';

export interface LaserColorSpec {
  id: LaserWavelengthId;
  label: string;
  wavelengthNm: number;
  hex: string;
  coreHex: string;
  rgb: [number, number, number];
  /** Względna wydajność rozpraszania Mie i transmisji przez warstwę magnetytu Fe3O4 (szczyt wokół 532 nm, silne tłumienie 405 nm) */
  magnetiteTransmission: number;
}

export const LASER_COLOR_SPECS: LaserColorSpec[] = [
  {
    id: 'green',
    label: 'Zielony',
    wavelengthNm: 532,
    hex: '#22C55E',
    coreHex: '#DCFCE7',
    rgb: [0.16, 0.98, 0.34],
    magnetiteTransmission: 1.0,
  },
  {
    id: 'red',
    label: 'Czerwony',
    wavelengthNm: 650,
    hex: '#EF4444',
    coreHex: '#FFE4E6',
    rgb: [1.0, 0.18, 0.12],
    magnetiteTransmission: 0.91,
  },
  {
    id: 'violet',
    label: 'Fioletowy',
    wavelengthNm: 405,
    hex: '#A855F7',
    coreHex: '#F3E8FF',
    rgb: [0.66, 0.28, 1.0],
    magnetiteTransmission: 0.72,
  },
  {
    id: 'white',
    label: 'Biały',
    wavelengthNm: 555,
    hex: '#FDE68A',
    coreHex: '#FFFFFF',
    rgb: [1.0, 0.96, 0.9],
    magnetiteTransmission: 0.95,
  },
];

export type ConicRegimeKind =
  | 'zasloniete_magnesem'
  | 'punkt_bez_pola'
  | 'pierscienie_osiowe'
  | 'okrag_okololaserowy'
  | 'elipsa'
  | 'parabola'
  | 'hiperbola'
  | 'prosta_smuga';

export interface LaserConicSamplePoint {
  /** Współrzędna pozioma na płaskim ekranie za soczewką w mm względem środka ławy (0, 0) */
  uMm: number;
  /** Współrzędna pionowa na ekranie w mm (dodatnia w dół płótna, identycznie jak na tafli soczewki) */
  vScreenMm: number;
  /** Kąt azymutalny na pobocznicy stożka Kellera [-pi, +pi] (0 = promień bezpośredni) */
  conePhiRad: number;
  /** Względne natężenie wzdłuż krzywej stożkowej [0..1] */
  intensity: number;
}

export interface ScreenBeamGeometry {
  /** Wersor propagacji wiązki padającej w układzie ławy (+X prawo, +Y góra, +Z w stronę ekranu) */
  uIn: [number, number, number];
  /** Punkt wejścia wiązki w warstwę cieczy na szkle Z = 0: [xMm, yUpMm, 0] */
  p0: [number, number, number];
  /** Środek nieugiętej plamki lasera na płaskim ekranie Z = D_scr (X w mm, prawo) */
  spotXMm: number;
  /** Środek nieugiętej plamki na ekranie Z = D_scr (Y_up w mm, góra) */
  spotYUpMm: number;
  /** Środek nieugiętej plamki w układzie płótna ekranu (dodatnie w dół, spójnie z probeYMm) */
  spotVScreenMm: number;
}

export interface LaserCellSpotAnalysis {
  /** Składowe pola magnetycznego 3D w środku wiązki (w gausach: +X prawo, +Y góra, +Z w stronę ekranu) */
  bx: number;
  by: number;
  bz: number;
  bParallel: number;
  bTotal: number;
  /** Wersor osi mikroigły 3D zorientowany zgodnie z biegiem wiązki (uIn . tHat >= 0) */
  needleUnit3D: [number, number, number];
  /** Geometria biegu wiązki głównej na płaski ekran Z = D_scr */
  beamGeometry: ScreenBeamGeometry;
  /** Stopień uporządkowania łańcuchów magnetytowych A(B) [0..1] */
  chainAlignment: number;
  /** Ułamek energii rozproszonej ze środkowej plamki w stożek ugięcia (do 0.60 w silnym polu) */
  scatteredFraction: number;
  /** Kąt orientacji rzutu mikroigieł na płaszczyznę szkła (w stopniach, dla znacznika na płótnie) */
  inPlaneNeedleAngleDeg: number;
  /** Kąt wychylenia mikroigieł z płaszczyzny szkła w stronę ekranu [0..90°] */
  outOfPlaneTiltDeg: number;
  /** Kąt psi pomiędzy padającym promieniem lasera a trójwymiarową osią mikroigieł [0..90°] */
  beamToNeedleAngleDeg: number;
  /** Wyróżnik przekroju stożka z płaskim ekranem Z = D_scr: delta = sin^2(psi) - b_z^2 (<0 zamknięta, 0 parabola, >0 hiperbola) */
  screenConicDiscriminant: number;
  /** Klasyfikacja figury powstającej na płaskim ekranie */
  regime: ConicRegimeKind;
  regimeLabel: string;
  /** Krótki opis mechanizmu fizycznego dla wybranego punktu */
  mechanismSummary: string;
  /** Jasność bezpośredniej plamki lasera po przejściu przez ciecz */
  centralSpotIntensity: number;
  /** Średni odstęp szczeliny między mikroigłami w mikrometrach a_gap(B) */
  effectiveSlitUm: number;
  /** Średnica pojedynczej mikroigły magnetytowej zmierzona dyfrakcyjnie (~4.3 um) */
  needleDiameterUm: number;
  /** Czy środek wiązki lasera trafia w nieprzezroczysty metal magnesu zamiast w odsłonięte szkło / otwór pierścienia */
  isBlockedByMagnet: boolean;
  /** Identyfikator magnesu fizycznie zasłaniającego wiązkę (lub null, gdy tor optyczny jest wolny) */
  blockingMagnetId: string | null;
  /** Ułamek przekroju wiązki lasera (1.0 mm), który omija lity metal i przechodzi przez soczewkę [0..1] */
  beamTransmissionFraction: number;
  /** Punkty głównej krzywej stożkowej na płaskim ekranie Z = D_scr (do podglądu 3D i testów) */
  primaryArc: LaserConicSamplePoint[];
  /** Punkty wtórnego łuku z odbicia wewnętrznego między szybkami */
  secondaryReflectedArc: LaserConicSamplePoint[];
  /** Promienie kołowych maksimów ugięcia osiowego na ekranie w mm (gdy psi -> 0°) */
  axialRingRadiiMm: Array<{ radiusMm: number; intensity: number }>;
}

export interface LaserBenchConfig {
  /** Położenie celownika wiązki na tafli soczewki w mm [-88..+88] (+X prawo, +Y dół płótna) */
  probeXMm: number;
  probeYMm: number;
  /** Barwa wiązki lasera */
  laserColorId: LaserWavelengthId;
  /** Kąt pochylenia wiązki lasera od normalnej do szyby [0..58°] */
  beamTiltDeg: number;
  /** Kierunek (azymut) pochylenia wiązki [0..360°), 0° = w prawo (+X), 90° = w górę (+Y) */
  beamAzimuthDeg: number;
  /** Odległość płaskiego ekranu rzutowego za soczewką w mm [20..250] */
  screenDistanceMm: number;
  /** Widok łączony: obserwacja z przodu przez soczewkę na rozświetloną plamkę na tylnym ekranie */
  combinedThroughCellView: boolean;
  /** Wtórny słabszy ślad z wielokrotnego odbicia w szkle soczewki */
  showGlassReflectionArc: boolean;
  /** Pomocnicze podświetlenie wianuszka diod wokół soczewki (domyślnie wyłączone w ciemni laserowej) */
  ambientLedRingOn: boolean;
  /** Źródło pola magnetycznego na ławie: magnesy trwałe albo jednorodna cewka Helmholtza 3D */
  fieldSourceMode?: 'permanent_magnets' | 'helmholtz_coil';
  /** Indukcja jednorodnego pola w cewce Helmholtza [0..1000 G] */
  helmholtzFieldGauss?: number;
  /** Kąt między osią wiązki a jednorodnym polem cewki Helmholtza [0..90°] (Rys. 4 i Rys. 6) */
  helmholtzTiltDeg?: number;
  /** Kierunek (azymut) pola w płaszczyźnie tafli dla cewki Helmholtza [0..360°] */
  helmholtzAzimuthDeg?: number;
  /** Przełączany podgląd rzeźby natężenia 3D i przekroju ekranu (Rys. 2, Rys. 7c i Rys. 8c) */
  showIntensityRelief3D?: boolean;
  /** Pozioma przerywana linia odniesienia z pionowej błonki mydlanej (doświadczenie skaczących smug z 2016 r.) */
  soapReferenceLineOn?: boolean;
}

export type ReferenceStructureKind = 'soap_foam' | 'chatoyant_fibers' | 'compact_disc';
export type FiberSampleSubkind =
  | 'parallel_tubes'
  | 'triple_grid_60'
  | 'stamped_glass_hex'
  | 'stamped_glass_rect'
  | 'glass_cylinder_rod';

function dot3(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number
): number {
  return ax * bx + ay * by + az * bz;
}

function cross3(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number
): [number, number, number] {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function normalize3(x: number, y: number, z: number): [number, number, number] {
  const len = Math.hypot(x, y, z);
  if (len < 1e-12) return [0, 0, 1];
  return [x / len, y / len, z / len];
}

/**
 * Wyznacza wektor biegu wiązki padającej `uIn` oraz położenie bezpośredniej plamki
 * na nieruchomym płaskim ekranie ustawionym równolegle za soczewką w płaszczyźnie Z = screenDistanceMm.
 */
export function computeScreenBeamGeometry(
  probeXMm: number,
  probeYMm: number,
  beamTiltDeg: number,
  beamAzimuthDeg: number,
  screenDistanceMm: number
): ScreenBeamGeometry {
  const thetaRad = (Math.max(0, Math.min(62, beamTiltDeg)) * Math.PI) / 180;
  const phiRad = (beamAzimuthDeg * Math.PI) / 180;

  const sinT = Math.sin(thetaRad);
  const cosT = Math.cos(thetaRad);
  const uIn: [number, number, number] = normalize3(
    sinT * Math.cos(phiRad),
    sinT * Math.sin(phiRad),
    cosT
  );

  const x0 = probeXMm;
  const y0Up = -probeYMm;
  const uzSafe = Math.max(0.15, uIn[2]);
  const kFilm = refractAirToSlabRay(uIn, LASER_FERROFLUID_N);
  const slabShiftX = (1.6 * kFilm[0]) / Math.max(0.2, kFilm[2]);
  const slabShiftYUp = (1.6 * kFilm[1]) / Math.max(0.2, kFilm[2]);
  const spotXMm = x0 + slabShiftX + (screenDistanceMm * uIn[0]) / uzSafe;
  const spotYUpMm = y0Up + slabShiftYUp + (screenDistanceMm * uIn[1]) / uzSafe;

  return {
    uIn,
    p0: [x0, y0Up, 0],
    spotXMm,
    spotYUpMm,
    spotVScreenMm: -spotYUpMm,
  };
}

/**
 * Zachowana funkcja pomocnicza kompatybilności dla bazy wiązki.
 */
export function buildBeamScreenBasis(
  beamTiltDeg: number,
  beamAzimuthDeg: number
): {
  kIn: [number, number, number];
  eU: [number, number, number];
  eV: [number, number, number];
} {
  const geom = computeScreenBeamGeometry(0, 0, beamTiltDeg, beamAzimuthDeg, 140);
  return {
    kIn: geom.uIn,
    eU: [1, 0, 0],
    eV: [0, 1, 0],
  };
}

export function refractAirToSlabRay(
  uAir: [number, number, number],
  nSlab: number
): [number, number, number] {
  if (nSlab <= 1.0001) return uAir;
  const invN = 1.0 / nSlab;
  const kx = uAir[0] * invN;
  const ky = uAir[1] * invN;
  const kz = Math.sqrt(Math.max(1e-6, 1.0 - kx * kx - ky * ky));
  return [kx, ky, uAir[2] >= 0 ? kz : -kz];
}

export function refractSlabToAirRay(
  uSlab: [number, number, number],
  nSlab: number
): [number, number, number] | null {
  if (uSlab[2] <= 1e-4) return null;
  if (nSlab <= 1.0001) return uSlab;
  const ux = uSlab[0] * nSlab;
  const uy = uSlab[1] * nSlab;
  const sin2 = ux * ux + uy * uy;
  if (sin2 >= 0.9985) return null; // całkowite wewnętrzne odbicie w tafli szkła
  return [ux, uy, Math.sqrt(1.0 - sin2)];
}

/**
 * Rzutuje pełny trójwymiarowy stożek ugięcia ślizgowego Kellera wokół osi włókna/mikroigły `tHatInput`
 * na nieruchomy płaski ekran równoległy do płytki soczewki (Z = screenDistanceMm),
 * uwzględniając opcjonalne załamanie Snella powietrze -> warstwa cieczy (n_film) -> powietrze.
 */
export function traceConicFiberArcOnScreen(params: {
  tHatInput: [number, number, number];
  kIn: [number, number, number];
  eU?: [number, number, number];
  eV?: [number, number, number];
  probeXMm?: number;
  probeYMm?: number;
  screenDistanceMm: number;
  angularSpreadRad: number;
  strengthWeight: number;
  sampleCount?: number;
  screenClipMm?: number;
  filmRefractiveIndex?: number;
}): {
  thetaDeg: number;
  needleUnit: [number, number, number];
  discriminant: number;
  points: LaserConicSamplePoint[];
} {
  const {
    tHatInput,
    kIn,
    probeXMm = 0,
    probeYMm = 0,
    screenDistanceMm,
    angularSpreadRad,
    strengthWeight,
    sampleCount = 360,
    screenClipMm = 220,
    filmRefractiveIndex = 1.0,
  } = params;

  let [tx, ty, tz] = normalize3(tHatInput[0], tHatInput[1], tHatInput[2]);
  let cosPsi = dot3(kIn[0], kIn[1], kIn[2], tx, ty, tz);
  if (cosPsi < 0) {
    tx = -tx;
    ty = -ty;
    tz = -tz;
    cosPsi = -cosPsi;
  }
  cosPsi = Math.max(0, Math.min(1, cosPsi));
  const psiRad = Math.acos(cosPsi);
  const thetaDeg = (psiRad * 180) / Math.PI;
  const sinPsi = Math.sin(psiRad);

  // Wyróżnik przecięcia stożka ugięcia Kellera (Tufaile 2021, równ. 1–4) z płaskim ekranem Z = D_scr:
  // delta = sin^2(psi) - t_z^2 (< 0 zamknięta pętla, 0 parabola graniczna dla psi = 45°, > 0 otwarta hiperbola)
  const discriminant = sinPsi * sinPsi - tz * tz;

  if (strengthWeight <= 1e-3 || thetaDeg < 1.0) {
    return {
      thetaDeg,
      needleUnit: [tx, ty, tz],
      discriminant,
      points: [],
    };
  }

  // Załamanie Snella w cienkiej warstwie płasko-równoległej (n_film): przesunięcie boczne promienia przy pochylonej wiązce + transmisja Fresnela
  const kFilm = refractAirToSlabRay(kIn, filmRefractiveIndex);
  const slabThicknessMm = filmRefractiveIndex > 1.0001 ? 1.6 : 0;
  const x0 =
    probeXMm +
    (slabThicknessMm > 0 ? (slabThicknessMm * kFilm[0]) / Math.max(0.2, kFilm[2]) : 0);
  const y0Up =
    -probeYMm +
    (slabThicknessMm > 0 ? (slabThicknessMm * kFilm[1]) / Math.max(0.2, kFilm[2]) : 0);
  const fresnelIn =
    filmRefractiveIndex > 1.0001
      ? Math.min(
          1,
          (4 * filmRefractiveIndex * Math.max(0.05, kIn[2]) * Math.max(0.05, kFilm[2])) /
            Math.pow(Math.max(0.05, kIn[2]) + filmRefractiveIndex * Math.max(0.05, kFilm[2]), 2)
        )
      : 1.0;

  // Rozkład Rodriguesa wokół osi mikroigły tHat:
  // u(phi) = cos(psi)*tHat + (kIn - cos(psi)*tHat)*cos(phi) + (tHat x kIn)*sin(phi)
  const kParX = cosPsi * tx;
  const kParY = cosPsi * ty;
  const kParZ = cosPsi * tz;

  const kPerpX = kIn[0] - kParX;
  const kPerpY = kIn[1] - kParY;
  const kPerpZ = kIn[2] - kParZ;

  const [kxX, kxY, kxZ] = cross3(tx, ty, tz, kIn[0], kIn[1], kIn[2]);

  const isClosedLoop = discriminant < -0.02;
  const closedBlend = Math.max(0, Math.min(1, (-discriminant) / 0.25));
  const points: LaserConicSamplePoint[] = [];

  for (let i = 0; i <= sampleCount; i++) {
    const phi = -Math.PI + (2 * Math.PI * i) / sampleCount;
    const cPhi = Math.cos(phi);
    const sPhi = Math.sin(phi);

    const ux = kParX + kPerpX * cPhi + kxX * sPhi;
    const uy = kParY + kPerpY * cPhi + kxY * sPhi;
    const uz = kParZ + kPerpZ * cPhi + kxZ * sPhi;

    if (uz <= 0.025) continue;

    // Czynnik transmisji Fresnela przy wyjściu ugiętego promienia przez płaską taflę szkła do powietrza
    const uFilmExit = refractAirToSlabRay([ux, uy, uz], filmRefractiveIndex);
    const fresnelOut =
      filmRefractiveIndex > 1.0001
        ? Math.min(
            1,
            (4 * filmRefractiveIndex * uz * Math.max(0.05, uFilmExit[2])) /
              Math.pow(uz + filmRefractiveIndex * Math.max(0.05, uFilmExit[2]), 2)
          )
        : 1.0;

    const xScr = x0 + (screenDistanceMm * ux) / uz;
    const yScrUp = y0Up + (screenDistanceMm * uy) / uz;
    const uMm = xScr;
    const vScreenMm = -yScrUp;

    if (Math.abs(uMm) > screenClipMm || Math.abs(vScreenMm) > screenClipMm) {
      continue;
    }

    const cosDeflect = Math.max(-1, Math.min(1, dot3(ux, uy, uz, kIn[0], kIn[1], kIn[2])));
    const qPerp = Math.sqrt(Math.max(0, 2 * (1 - cosDeflect)));

    // Dwa ciemne wygaszenia Airy'ego tuż obok plamki centralnej oraz dwa jasne maksima boczne
    const qNotch = 0.068;
    const airyNotch =
      1.0 - 0.78 * Math.exp(-0.5 * Math.pow((qPerp - qNotch) / (0.36 * qNotch), 2));
    const dogPeak =
      1.0 + 0.65 * Math.exp(-0.5 * Math.pow((qPerp - 2.05 * qNotch) / (0.75 * qNotch), 2));

    const wingDecay = Math.exp(-0.5 * Math.pow(qPerp / Math.max(0.16, angularSpreadRad), 2));
    const loopFloor = isClosedLoop ? closedBlend * (0.34 + 0.14 * cPhi) : 0;

    const intensity = Math.max(
      0,
      Math.min(
        1,
        strengthWeight *
          fresnelIn *
          fresnelOut *
          Math.max(wingDecay, loopFloor) *
          airyNotch *
          dogPeak
      )
    );

    if (intensity > 0.01) {
      points.push({
        uMm,
        vScreenMm,
        conePhiRad: phi,
        intensity,
      });
    }
  }

  return {
    thetaDeg,
    needleUnit: [tx, ty, tz],
    discriminant,
    points,
  };
}

export function classifyConicRegime(
  chainAlignment: number,
  psiDeg: number,
  needleTz: number,
  discriminant: number
): { regime: ConicRegimeKind; label: string; mechanismSummary: string } {
  if (chainAlignment < 0.06) {
    return {
      regime: 'punkt_bez_pola',
      label: 'Skupiona plamka — brak uporządkowanych mikroigieł',
      mechanismSummary:
        'Bez pola magnetycznego drobiny w cieczy drgają bezładnie, więc promień lasera przechodzi na wprost jako pojedyncza kropka.',
    };
  }
  if (psiDeg < 4.5 && Math.abs(needleTz) > 0.985) {
    return {
      regime: 'pierscienie_osiowe',
      label: 'Pierścień dyfrakcyjny — mikroigły ustawione wzdłuż promienia',
      mechanismSummary:
        'Mikroigły celują prosto w stronę ekranu równolegle do wiązki; światło ugina się na ich przekrojach, tworząc ciemną obwódkę i miękką poświatę kołową.',
    };
  }
  if (psiDeg >= 85.0) {
    return {
      regime: 'prosta_smuga',
      label: 'Prosta smuga dwupłatowa — mikroigły prostopadłe do promienia',
      mechanismSummary:
        'Mikroigły leżą prostopadle do wiązki, więc stożek światła otwiera się na płasko i przecina ekran wzdłuż prostej linii prostopadłej do igieł.',
    };
  }
  if (Math.abs(discriminant) <= 0.045) {
    return {
      regime: 'parabola',
      label: 'Parabola graniczna przechodząca przez kropkę lasera',
      mechanismSummary:
        'Jedna tworząca stożka po wyjściu ze szkła biegnie równolegle do ekranu, a płaski ekran przecina stożek dokładnie po krzywej parabolicznej.',
    };
  }
  if (discriminant < -0.045) {
    if (Math.abs(needleTz) >= 0.88 && psiDeg < 26.0) {
      return {
        regime: 'okrag_okololaserowy',
        label: 'Zamknięta pętla okołolaserowa (niemal kołowa elipsa) przez plamkę',
        mechanismSummary:
          'Światło ześlizguje się po lekko pochylonych mikroigłach w wąski stożek skierowany na ekran równoległy do płytki, rysując zamkniętą pętlę o bardzo małym mimośrodzie z kropką lasera na obwodzie.',
      };
    }
    return {
      regime: 'elipsa',
      label: 'Zamknięta elipsa stożkowa przechodząca przez plamkę',
      mechanismSummary:
        'Cały stożek ugiętych promieni trafia w tylny ekran pod skosem, zamykając się w wydłużoną elipsę przechodzącą przez plamkę bezpośrednią.',
    };
  }
  return {
    regime: 'hiperbola',
    label: 'Otwarta gałąź hiperboli przechodząca przez plamkę',
    mechanismSummary:
      'Szeroko rozwarty stożek światła przecina płaski ekran po otwartym łuku hiperbolicznym z dwoma ciemnymi przewężeniami po bokach kropki lasera.',
  };
}

/**
 * Sprawdza w przestrzeni 3D, czy promień lasera trafiający w punkt (x0Mm, y0UpMm, 0) wzdłuż wersora uIn
 * napotyka po drodze nieprzezroczysty metal magnesu neodymowego.
 * - Pełne bryły (walec, sztabka, sześcian) zatrzymują światło w całym swoim obrysie.
 * - Magnes pierścieniowy ('ring') przepuszcza światło swobodnie przez swój otwór przelotowy (r < rIn),
 *   a zatrzymuje je wyłącznie na metalowej ściance (rIn <= r <= rOut).
 * - Podkowa ('horseshoe') przepuszcza światło swobodnie przez pustą szczelinę powietrzną między ramionami N i S.
 */
export function findBlockingOpaqueMagnet3D(
  x0Mm: number,
  y0UpMm: number,
  uIn: [number, number, number],
  magnets: FerroMagnet[],
  onGlass: boolean
): FerroMagnet | null {
  if (magnets.length === 0) return null;
  const layout = getAssembly3DLayout(magnets, onGlass);
  const uzSafe = Math.max(0.15, uIn[2]);

  for (let idx = 0; idx < magnets.length; idx++) {
    const m = magnets[idx];
    const pl = layout.placements[idx];
    const b3d = getMagnet3DBounds(m);

    // Płaszczyzna cieczy leży w Z_sheet = layout.zSheetMm; w układzie ławy płytka jest w Z = 0, więc zBench = zWorld - layout.zSheetMm < 0
    const zCenter = pl.cz - layout.zSheetMm;
    const zMin = pl.zMinW - layout.zSheetMm;
    const zMax = pl.zMaxW - layout.zSheetMm;

    const centerX = m.x;
    const centerY = -m.y;
    const physYawRad = (-m.angleDeg * Math.PI) / 180.0;
    const cosYaw = Math.cos(physYawRad);
    const sinYaw = Math.sin(physYawRad);

    // Próbkujemy odcinek promienia padającego wewnątrz warstwy Z zajmowanej przez bryłę magnesu
    for (let s = 0; s <= 6; s++) {
      const zSample = zMin + (s / 6) * (zMax - zMin);
      const xRay = x0Mm + (uIn[0] / uzSafe) * zSample;
      const yRay = y0UpMm + (uIn[1] / uzSafe) * zSample;

      const dx = xRay - centerX;
      const dy = yRay - centerY;
      const xLoc = dx * cosYaw + dy * sinYaw;
      const yLoc = -dx * sinYaw + dy * cosYaw;
      const zLoc = zSample - zCenter;

      if (m.shape === 'cylinder') {
        const R = Math.max(2, m.sizeMm);
        const L = Math.max(2, m.thicknessMm);
        if (m.orientation === 'sideways') {
          if (Math.abs(xLoc) <= L && yLoc * yLoc + zLoc * zLoc <= R * R) return m;
        } else {
          if (xLoc * xLoc + yLoc * yLoc <= R * R && Math.abs(zLoc) <= L) return m;
        }
      } else if (m.shape === 'ring') {
        const rOut = Math.max(4, m.sizeMm);
        const ratio = Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
        const rIn = rOut * ratio;
        const L = Math.max(2, m.thicknessMm);
        if (m.orientation === 'sideways') {
          const r2 = yLoc * yLoc + zLoc * zLoc;
          if (Math.abs(xLoc) <= L && r2 >= rIn * rIn && r2 <= rOut * rOut) return m;
        } else {
          const r2 = xLoc * xLoc + yLoc * yLoc;
          if (r2 >= rIn * rIn && r2 <= rOut * rOut && Math.abs(zLoc) <= L) return m;
        }
      } else if (m.shape === 'cuboid' || m.shape === 'cube') {
        const a = m.shape === 'cube' ? Math.max(3, m.sizeMm) : Math.max(0.5, m.sizeMm);
        const b = m.shape === 'cube' ? a : Math.max(0.4, m.thicknessMm);
        const c =
          m.shape === 'cube'
            ? a
            : Math.max(0.4, m.heightMm !== undefined ? m.heightMm : m.thicknessMm * 0.9);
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
        } else if (m.shape === 'cuboid' && m.heightMm === undefined) {
          // Zgodność z wymiarami lokalnymi b3d dla standardowych sztabek
          if (
            Math.abs(bx) <= b3d.localHalfX &&
            Math.abs(by) <= b3d.localHalfY &&
            Math.abs(bz) <= b3d.localHalfZ
          ) {
            return m;
          }
          continue;
        }
        if (Math.abs(bx) <= a && Math.abs(by) <= b && Math.abs(bz) <= c) {
          return m;
        }
      } else if (m.shape === 'sphere') {
        const R = Math.max(2, m.sizeMm);
        if (xLoc * xLoc + yLoc * yLoc + zLoc * zLoc <= R * R) {
          return m;
        }
      } else {
        // Podkowa U: metalowe ramiona i półkoliste jarzmo blokują światło, a pusta przestrzeń między biegunami i pod łukiem przepuszcza je swobodnie
        const d = Math.max(6, m.sizeMm);
        const w = Math.max(2, m.thicknessMm * 0.55);
        const legHalf = Math.max(12, d * 1.15) * 0.5;
        const includeArch = m.hasArchYoke !== false;

        if (m.orientation === 'sideways') {
          const hitLeg =
            Math.abs(xLoc) <= legHalf &&
            Math.abs(Math.abs(yLoc) - d) <= w &&
            Math.abs(zLoc) <= w;
          const rArch = Math.hypot(xLoc + legHalf, yLoc);
          const hitArch =
            includeArch &&
            xLoc <= -legHalf &&
            Math.abs(rArch - d) <= w &&
            Math.abs(zLoc) <= w;
          if (hitLeg || hitArch) return m;
        } else if (m.orientation === 'diametric') {
          const hitLeg =
            Math.abs(yLoc) <= legHalf &&
            Math.abs(Math.abs(xLoc) - d) <= w &&
            Math.abs(zLoc) <= w;
          const rArch = Math.hypot(xLoc, yLoc + legHalf);
          const hitArch =
            includeArch &&
            yLoc <= -legHalf &&
            Math.abs(rArch - d) <= w &&
            Math.abs(zLoc) <= w;
          if (hitLeg || hitArch) return m;
        } else {
          // Stojąca podkowa 'polar': środek ciężkości zCenter przesunięty w getMagnet3DBounds o archShift = includeArch ? 0.5*(d+w) : 0
          const archShift = includeArch ? 0.5 * (d + w) : 0;
          const zLegBase = -legHalf + archShift;
          const zPoleFace = legHalf + archShift;
          const hitPoleLegs =
            Math.abs(Math.abs(xLoc) - d) <= w &&
            Math.abs(yLoc) <= w &&
            zLoc >= zLegBase &&
            zLoc <= zPoleFace;
          const rArchPolar = Math.hypot(xLoc, zLoc - zLegBase);
          const hitRearBridge =
            includeArch &&
            zLoc <= zLegBase &&
            Math.abs(rArchPolar - d) <= w &&
            Math.abs(yLoc) <= w;
          if (hitPoleLegs || hitRearBridge) return m;
        }
      }
    }
  }

  return null;
}

export interface LaserQuickScenario {
  id: string;
  shortStepLabel: string;
  title: string;
  magnets: FerroMagnet[];
  probeXMm: number;
  probeYMm: number;
  beamTiltDeg: number;
  beamAzimuthDeg: number;
  screenDistanceMm: number;
  combinedThroughCellView: boolean;
  onGlass: boolean;
  fieldSourceMode?: 'permanent_magnets' | 'helmholtz_coil';
  helmholtzFieldGauss?: number;
  helmholtzTiltDeg?: number;
  helmholtzAzimuthDeg?: number;
  showIntensityRelief3D?: boolean;
  soapReferenceLineOn?: boolean;
}

const POLAR_BENCH_RING: FerroMagnet = {
  id: 'l-ring-polar',
  shape: 'ring',
  x: 0,
  y: 0,
  z: 0,
  angleDeg: 0,
  orientation: 'polar',
  polaritySign: 1,
  remanenceGauss: 12000,
  sizeMm: 28,
  thicknessMm: 18,
  innerRatio: 0.6,
};

const SIDE_POLAR_CYLINDER: FerroMagnet = {
  id: 'l-cyl-side-offset',
  shape: 'cylinder',
  x: -17,
  y: 0,
  z: 0,
  angleDeg: 0,
  orientation: 'polar',
  polaritySign: 1,
  remanenceGauss: 9000,
  sizeMm: 12,
  thicknessMm: 12,
  innerRatio: 0.5,
};

const BELOW_BEAM_BAR: FerroMagnet = {
  id: 'l-bar-below',
  shape: 'cuboid',
  x: 0,
  y: 20,
  z: 0,
  angleDeg: 0,
  orientation: 'sideways',
  polaritySign: 1,
  remanenceGauss: 9500,
  sizeMm: 24,
  thicknessMm: 11,
  innerRatio: 0.5,
};

export const LASER_QUICK_SCENARIOS: LaserQuickScenario[] = [
  {
    id: 'parlaseric_circle_16',
    shortStepLabel: 'Okrąg 16°',
    title: '1. Zamknięta pętla 16° — wiązka przez otwór magnesu pierścieniowego',
    magnets: [{ ...POLAR_BENCH_RING, id: 'l-mag-circle' }],
    probeXMm: 1.7,
    probeYMm: 0,
    beamTiltDeg: 0,
    beamAzimuthDeg: 0,
    screenDistanceMm: 135,
    combinedThroughCellView: false,
    onGlass: true,
  },
  {
    id: 'conic_parabola_45',
    shortStepLabel: 'Parabola 45°',
    title: '2. Parabola graniczna 45° — wiązka bliżej ścianki otworu pierścienia',
    magnets: [{ ...POLAR_BENCH_RING, id: 'l-mag-parabola' }],
    probeXMm: 5.2,
    probeYMm: 0,
    beamTiltDeg: 0,
    beamAzimuthDeg: 0,
    screenDistanceMm: 135,
    combinedThroughCellView: false,
    onGlass: true,
  },
  {
    id: 'conic_hyperbola_65',
    shortStepLabel: 'Hiperbola 65°',
    title: '3. Otwarta hiperbola 65° — szkło obok pełnego walca (z boku wiązki)',
    magnets: [{ ...SIDE_POLAR_CYLINDER, id: 'l-mag-hyperbola', x: -17 }],
    probeXMm: 0,
    probeYMm: 0,
    beamTiltDeg: 0,
    beamAzimuthDeg: 0,
    screenDistanceMm: 135,
    combinedThroughCellView: false,
    onGlass: false,
  },
  {
    id: 'laserdog_straight_90',
    shortStepLabel: 'Smuga 90°',
    title: '4. Prosta smuga 90° — pełna sztabka poniżej wiązki (jak na Ryc. 4a)',
    magnets: [{ ...BELOW_BEAM_BAR, id: 'l-mag-straight' }],
    probeXMm: 0,
    probeYMm: 0,
    beamTiltDeg: 0,
    beamAzimuthDeg: 0,
    screenDistanceMm: 145,
    combinedThroughCellView: false,
    onGlass: true,
  },
  {
    id: 'axial_airy_0',
    shortStepLabel: 'Halo 0°',
    title: '5. Kołowe halo 0° — wiązka w sam środek otworu pierścienia (~480 G)',
    magnets: [{ ...POLAR_BENCH_RING, id: 'l-mag-axial' }],
    probeXMm: 0,
    probeYMm: 0,
    beamTiltDeg: 0,
    beamAzimuthDeg: 0,
    screenDistanceMm: 150,
    combinedThroughCellView: false,
    onGlass: true,
  },
  {
    id: 'no_magnet_spot',
    shortStepLabel: 'Bez pola',
    title: '6. Sama kropka lasera — brak pola magnetycznego (ciecz bez igieł)',
    magnets: [],
    probeXMm: 0,
    probeYMm: 0,
    beamTiltDeg: 0,
    beamAzimuthDeg: 0,
    screenDistanceMm: 140,
    combinedThroughCellView: false,
    onGlass: false,
  },
  {
    id: 'combined_through_cell',
    shortStepLabel: 'Przez szkło',
    title: '7. Widok z przodu przez soczewkę na tylny ekran (magnes obok plamki)',
    magnets: [
      {
        ...SIDE_POLAR_CYLINDER,
        id: 'l-mag-comb',
        x: -14,
        y: 0,
        sizeMm: 12,
      },
    ],
    probeXMm: 12,
    probeYMm: -4,
    beamTiltDeg: 0,
    beamAzimuthDeg: 0,
    screenDistanceMm: 145,
    combinedThroughCellView: true,
    onGlass: false,
  },
  {
    id: 'helmholtz_airy_0_fig7',
    shortStepLabel: 'Cewka 0°',
    title: '8. Cewka Helmholtza 0° (600 G) — krążek Airy’ego i pomiar mikroigły 4,3 µm (Rys. 7)',
    magnets: [],
    probeXMm: 0,
    probeYMm: 0,
    beamTiltDeg: 0,
    beamAzimuthDeg: 0,
    screenDistanceMm: 145,
    combinedThroughCellView: false,
    onGlass: true,
    fieldSourceMode: 'helmholtz_coil',
    helmholtzFieldGauss: 600,
    helmholtzTiltDeg: 0,
    helmholtzAzimuthDeg: 0,
    showIntensityRelief3D: true,
  },
  {
    id: 'helmholtz_airy_loop_10_fig6',
    shortStepLabel: 'Cewka 10°',
    title: '9. Cewka Helmholtza 10° — korona Airy’ego + pętla okołolaserowa (Rys. 6c)',
    magnets: [],
    probeXMm: 0,
    probeYMm: 0,
    beamTiltDeg: 0,
    beamAzimuthDeg: 0,
    screenDistanceMm: 145,
    combinedThroughCellView: false,
    onGlass: true,
    fieldSourceMode: 'helmholtz_coil',
    helmholtzFieldGauss: 600,
    helmholtzTiltDeg: 10,
    helmholtzAzimuthDeg: 0,
  },
  {
    id: 'helmholtz_two_minima_40_fig6',
    shortStepLabel: 'Cewka 40°',
    title: '10. Cewka Helmholtza 40° — dwa ciemne minima i dwa jasne maksima przy plamce (Rys. 6f)',
    magnets: [],
    probeXMm: 0,
    probeYMm: 0,
    beamTiltDeg: 0,
    beamAzimuthDeg: 0,
    screenDistanceMm: 145,
    combinedThroughCellView: false,
    onGlass: true,
    fieldSourceMode: 'helmholtz_coil',
    helmholtzFieldGauss: 650,
    helmholtzTiltDeg: 40,
    helmholtzAzimuthDeg: 0,
  },
  {
    id: 'vanderelli_helmholtz_30mm',
    shortStepLabel: 'Vanderelli',
    title: '11. Soczewkowanie cewką Helmholtza (Vanderelli — ekran 30 mm, 820 G)',
    magnets: [],
    probeXMm: 0,
    probeYMm: 0,
    beamTiltDeg: 0,
    beamAzimuthDeg: 0,
    screenDistanceMm: 30,
    combinedThroughCellView: false,
    onGlass: true,
    fieldSourceMode: 'helmholtz_coil',
    helmholtzFieldGauss: 820,
    helmholtzTiltDeg: 0,
    helmholtzAzimuthDeg: 0,
  },
];

/**
 * Sprawdza, czy cały przekrój wiązki lasera wraz z zapasem `clearanceMm` przechodzi
 * przez odsłoniętą szybę (lub otwór pierścienia / szczelinę podkowy), nie zahaczając o lity metal.
 */
export function isLaserBeamClearOfMagnets(
  probeXMm: number,
  probeYMm: number,
  magnets: FerroMagnet[],
  onGlass: boolean,
  beamTiltDeg = 0,
  beamAzimuthDeg = 0,
  clearanceMm = 1.85
): boolean {
  if (Math.hypot(probeXMm, probeYMm) > FERROCELL_RADIUS_MM - 12) {
    return false;
  }
  if (magnets.length === 0) return true;

  const geom = computeScreenBeamGeometry(
    probeXMm,
    probeYMm,
    beamTiltDeg,
    beamAzimuthDeg,
    135
  );
  if (findBlockingOpaqueMagnet3D(probeXMm, -probeYMm, geom.uIn, magnets, onGlass) !== null) {
    return false;
  }

  const rings = clearanceMm > 1.0 ? [0.85, clearanceMm] : [Math.max(0.45, clearanceMm)];
  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const r = rings[rIdx];
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI) / 4;
      const px = probeXMm + r * Math.cos(ang);
      const py = probeYMm + r * Math.sin(ang);
      if (findBlockingOpaqueMagnet3D(px, -py, geom.uIn, magnets, onGlass) !== null) {
        return false;
      }
    }
  }
  return true;
}

const PROBE_SEARCH_ANGLES_DEG = [
  0, -90, 180, 90, -45, -135, 45, 135, -30, -60, -120, -150, 30, 60, 120, 150,
  15, -15, 75, -75, 105, -105, 165, -165,
];

/**
 * Dobiera optymalny, całkowicie odsłonięty punkt padania wiązki lasera na tafli soczewki
 * dla dowolnego układu magnesów (np. przy wyborze szablonu wielobiegunowego z pełnymi magnesami w środku).
 * Omija zarówno nieprzezroczysty metal magnesów, jak i martwe strefy zerowego pola (np. środek kwadrupola i heksapola).
 */
export function findBestUnblockedLaserProbeForMagnets(
  magnets: FerroMagnet[],
  onGlass: boolean,
  beamTiltDeg = 0,
  beamAzimuthDeg = 0
): { probeXMm: number; probeYMm: number } {
  if (magnets.length === 0) {
    return { probeXMm: 0, probeYMm: 0 };
  }

  let bestX = 0;
  let bestY = 0;
  let bestScore = -1e9;
  let fallbackClearX: number | null = null;
  let fallbackClearY: number | null = null;
  let fallbackMaxB = -1;

  const evaluateCandidate = (cx: number, cy: number) => {
    if (
      !isLaserBeamClearOfMagnets(
        cx,
        cy,
        magnets,
        onGlass,
        beamTiltDeg,
        beamAzimuthDeg,
        1.85
      )
    ) {
      return;
    }

    const f = sampleFerroFieldAtMm(cx, cy, magnets, onGlass, 'xy');
    const b = f.bTotal;
    if (b > fallbackMaxB) {
      fallbackMaxB = b;
      fallbackClearX = cx;
      fallbackClearY = cy;
    }
    if (b < 85) return;

    const align = (b * b) / (b * b + 95 * 95);
    const bBell =
      b < 260 ? b / 260 : b <= 1650 ? 1.0 : Math.max(0.55, 1.0 - (b - 1650) / 3500);
    const kappaZ = computeFerrocellStericKappaZ(b, LASER_CELL_CONFINEMENT);
    const effNeedle = normalize3(f.bx, f.by, f.bz * kappaZ);
    const psiDeg = (Math.acos(Math.min(1, Math.abs(effNeedle[2]))) * 180) / Math.PI;
    const angleBonus = psiDeg >= 12 ? 1.0 : 0.84;
    const dist = Math.hypot(cx, cy);
    const axisBonus = Math.abs(cy) < 0.1 || Math.abs(cx) < 0.1 ? 0.08 : 0;
    const score = align * bBell * angleBonus + axisBonus - dist * 0.0065;

    if (score > bestScore) {
      bestScore = score;
      bestX = cx;
      bestY = cy;
    }
  };

  evaluateCandidate(0, 0);
  for (let r = 2; r <= 72; r += 1.5) {
    for (let aIdx = 0; aIdx < PROBE_SEARCH_ANGLES_DEG.length; aIdx++) {
      const rad = (PROBE_SEARCH_ANGLES_DEG[aIdx] * Math.PI) / 180;
      const cx = Math.round(r * Math.cos(rad) * 2) / 2;
      const cy = Math.round(r * Math.sin(rad) * 2) / 2;
      evaluateCandidate(cx, cy);
    }
  }

  if (bestScore > -1e8) {
    return { probeXMm: bestX, probeYMm: bestY };
  }
  if (fallbackClearX !== null && fallbackClearY !== null) {
    return { probeXMm: fallbackClearX, probeYMm: fallbackClearY };
  }
  return { probeXMm: 0, probeYMm: 0 };
}

/**
 * Pełna analiza fizyczna przejścia wąskiej wiązki lasera przez wybrany punkt soczewki z zawiesiną magnetytową
 * dla płaskiego ekranu ustawionego równolegle za soczewką w odległości `screenDistanceMm`.
 */
export function computeFerrocellLaserSpotAnalysis(
  magnets: FerroMagnet[],
  onGlass: boolean,
  config: LaserBenchConfig
): LaserCellSpotAnalysis {
  const colorSpec =
    LASER_COLOR_SPECS.find((c) => c.id === config.laserColorId) ?? LASER_COLOR_SPECS[0];

  const beamGeometry = computeScreenBeamGeometry(
    config.probeXMm,
    config.probeYMm,
    config.beamTiltDeg,
    config.beamAzimuthDeg,
    config.screenDistanceMm
  );

  const isHelmholtz = config.fieldSourceMode === 'helmholtz_coil';
  const blockingCenterMagnet = isHelmholtz
    ? null
    : findBlockingOpaqueMagnet3D(
        config.probeXMm,
        -config.probeYMm,
        beamGeometry.uIn,
        magnets,
        onGlass
      );
  let unblockedWeight = isHelmholtz ? 1 : 0;
  if (!isHelmholtz) {
    const checkOffsets: Array<[number, number, number]> = [
      [0, 0, 0.44],
      [0.42, 0, 0.14],
      [-0.42, 0, 0.14],
      [0, 0.42, 0.14],
      [0, -0.42, 0.14],
    ];
    for (let k = 0; k < checkOffsets.length; k++) {
      const [ox, oy, wgt] = checkOffsets[k];
      const hitM = findBlockingOpaqueMagnet3D(
        config.probeXMm + ox,
        -(config.probeYMm + oy),
        beamGeometry.uIn,
        magnets,
        onGlass
      );
      if (!hitM) unblockedWeight += wgt;
    }
  }
  const isBlockedByMagnet = blockingCenterMagnet !== null;
  const beamTransmissionFraction = Math.max(0, Math.min(1, unblockedWeight));

  let bx: number;
  let by: number;
  let bz: number;
  let bParallel: number;
  let bTotal: number;
  let rawNeedle: [number, number, number];

  if (isHelmholtz) {
    const bVal = Math.max(0, Math.min(1000, config.helmholtzFieldGauss ?? 600));
    const tiltRad = (Math.max(0, Math.min(90, config.helmholtzTiltDeg ?? 15)) * Math.PI) / 180;
    const azRadH = ((config.helmholtzAzimuthDeg ?? 0) * Math.PI) / 180;
    const sinH = Math.sin(tiltRad);
    const cosH = Math.cos(tiltRad);
    bx = bVal * sinH * Math.cos(azRadH);
    by = bVal * sinH * Math.sin(azRadH);
    bz = bVal * cosH;
    bParallel = Math.hypot(bx, by);
    bTotal = bVal;
    rawNeedle = bVal > 1e-4 ? normalize3(sinH * Math.cos(azRadH), sinH * Math.sin(azRadH), cosH) : [1, 0, 0];
  } else {
    const field = sampleFerroFieldAtMm(
      config.probeXMm,
      config.probeYMm,
      magnets,
      onGlass,
      'xy'
    );
    bx = field.bx;
    by = field.by;
    bz = field.bz;
    bParallel = field.bParallel;
    bTotal = field.bTotal;
    const kappaZ = computeFerrocellStericKappaZ(bTotal, LASER_CELL_CONFINEMENT);
    rawNeedle = bTotal > 1e-4 ? normalize3(bx, by, bz * kappaZ) : [1, 0, 0];
  }

  // Funkcja nasycenia łańcuchów magnetytowych A(B) = B^2 / (B^2 + B_crit^2), B_crit ~ 95 G
  const bCrit = 95;
  const chainAlignment = bTotal < 3.0 ? 0 : (bTotal * bTotal) / (bTotal * bTotal + bCrit * bCrit);
  const scatteredFraction = 0.6 * chainAlignment;

  // Średnica pojedynczej mikroigły (~4.3 um) oraz malejąca ze wzrostem pola szczelina a_gap(B)
  const needleDiameterUm = 4.3;
  const effectiveSlitUm = 12.0 / (1.0 + Math.pow(bTotal / 350.0, 0.85));

  // Na płótnie +Y rośnie w dół, natomiast by z sampleFerroFieldAtMm jest dodatnie w górę (+Y_up)
  const inPlaneNeedleAngleDeg =
    bParallel > 1e-4 ? (Math.atan2(-by, bx) * 180) / Math.PI : 0;
  const outOfPlaneTiltDeg =
    bTotal > 1e-4 ? (Math.asin(Math.min(1, Math.abs(rawNeedle[2]))) * 180) / Math.PI : 0;

  const mieEff = computeMagnetiteMieEfficiency(
    colorSpec.wavelengthNm,
    Math.min(1, bTotal / 1200)
  );
  const effectiveTransmission = colorSpec.magnetiteTransmission * mieEff;

  const lambdaUm = colorSpec.wavelengthNm * 0.001;
  // Kątowa rozciągłość płatów bocznych rośnie z długością fali lambda i ze zwężaniem szczeliny a_gap(B)
  const angularSpreadRad =
    0.15 + 2.35 * (lambdaUm / Math.max(2.2, effectiveSlitUm)) * (0.45 + 0.55 * chainAlignment);

  const traced = traceConicFiberArcOnScreen({
    tHatInput: rawNeedle,
    kIn: beamGeometry.uIn,
    probeXMm: config.probeXMm,
    probeYMm: config.probeYMm,
    screenDistanceMm: config.screenDistanceMm,
    angularSpreadRad,
    strengthWeight: chainAlignment * effectiveTransmission,
    sampleCount: 380,
    filmRefractiveIndex: LASER_FERROFLUID_N,
  });

  // Wtórny, słabszy łuk z dwukrotnego odbicia wewnętrznego między szybkami soczewki (widoczny przy pochylonej wiązce)
  let secondaryReflectedArc: LaserConicSamplePoint[] = [];
  if (
    config.showGlassReflectionArc &&
    chainAlignment > 0.08 &&
    config.beamTiltDeg > 1.5 &&
    traced.thetaDeg < 84
  ) {
    const nGlass = 1.515;
    const glassGapShiftMm =
      3.2 *
      Math.tan(
        Math.asin(Math.sin((config.beamTiltDeg * Math.PI) / 180) / nGlass)
      );
    const azRad = (config.beamAzimuthDeg * Math.PI) / 180;
    const secTraced = traceConicFiberArcOnScreen({
      tHatInput: rawNeedle,
      kIn: beamGeometry.uIn,
      probeXMm: config.probeXMm + glassGapShiftMm * Math.cos(azRad) * 2.4,
      probeYMm: config.probeYMm - glassGapShiftMm * Math.sin(azRad) * 2.4,
      screenDistanceMm: config.screenDistanceMm,
      angularSpreadRad: angularSpreadRad * 0.88,
      strengthWeight: chainAlignment * effectiveTransmission * 0.24,
      sampleCount: 240,
      filmRefractiveIndex: LASER_FERROFLUID_N,
    });
    secondaryReflectedArc = secTraced.points.map((pt, idx) => ({
      ...pt,
      intensity: pt.intensity * (0.7 + 0.3 * Math.cos(pt.conePhiRad * 22.0 + idx * 0.12)),
    }));
  }

  // Dyfrakcja osiowa Airy'ego / Babineta na przekrojach stojących mikroigieł (współistnieje z pętlą stożkową do ok. 22°, Rys. 6a-d)
  const axialRingRadiiMm: Array<{ radiusMm: number; intensity: number }> = [];
  if (chainAlignment > 0.12 && traced.thetaDeg < 22.0) {
    const axialFactor =
      chainAlignment *
      effectiveTransmission *
      Math.exp(-Math.pow(traced.thetaDeg / 13.5, 2));
    // Pierwsze szerokie halo dyfrakcyjne (ok. 1.62 * lambda / d) oraz bardzo delikatny drugi rząd
    const ringMultipliers = [1.62, 2.95];
    const ringWeights = [0.72, 0.18];
    for (let m = 0; m < ringMultipliers.length; m++) {
      const sinAng = (ringMultipliers[m] * lambdaUm) / needleDiameterUm;
      if (sinAng < 0.82) {
        const ang = Math.asin(sinAng);
        const radiusMm = config.screenDistanceMm * Math.tan(ang);
        if (radiusMm > 4.0 && radiusMm < 155) {
          axialRingRadiiMm.push({
            radiusMm,
            intensity: axialFactor * ringWeights[m],
          });
        }
      }
    }
  }

  const centralSpotIntensity = isBlockedByMagnet
    ? 0
    : Math.max(
        0.24,
        effectiveTransmission * (1.0 - scatteredFraction)
      ) * beamTransmissionFraction;

  const classified = classifyConicRegime(
    chainAlignment,
    traced.thetaDeg,
    traced.needleUnit[2],
    traced.discriminant
  );

  const regime: ConicRegimeKind = isBlockedByMagnet
    ? 'zasloniete_magnesem'
    : classified.regime;
  const regimeLabel = isBlockedByMagnet
    ? 'Wiązka zatrzymana przez nieprzezroczysty metal magnesu'
    : classified.label;
  const mechanismSummary = isBlockedByMagnet
    ? 'Magnes neodymowy jest z litego, nieprzezroczystego metalu i fizycznie zasłania wiązkę lasera. Przesuń celownik na odsłonięte szkło tuż obok magnesu (gdzie w ciecz wnika jego pole magnetyczne) albo skieruj promień w pusty otwór w środku magnesu pierścieniowego bądź między ramiona podkowy.'
    : classified.mechanismSummary;

  return {
    bx,
    by,
    bz,
    bParallel,
    bTotal,
    needleUnit3D: traced.needleUnit,
    beamGeometry,
    chainAlignment,
    scatteredFraction,
    inPlaneNeedleAngleDeg,
    outOfPlaneTiltDeg,
    beamToNeedleAngleDeg: traced.thetaDeg,
    screenConicDiscriminant: traced.discriminant,
    regime,
    regimeLabel,
    mechanismSummary,
    centralSpotIntensity,
    effectiveSlitUm,
    needleDiameterUm,
    isBlockedByMagnet,
    blockingMagnetId: blockingCenterMagnet?.id ?? null,
    beamTransmissionFraction,
    primaryArc: isBlockedByMagnet ? [] : traced.points,
    secondaryReflectedArc: isBlockedByMagnet ? [] : secondaryReflectedArc,
    axialRingRadiiMm: isBlockedByMagnet ? [] : axialRingRadiiMm,
  };
}

interface SubBeamSample {
  x0: number;
  y0Up: number;
  spotX: number;
  spotYUp: number;
  weight: number;
  align: number;
  etaScat: number;
  aGapUm: number;
  bNorm: number;
  tx: number;
  ty: number;
  tz: number;
  psiRad: number;
  discriminant: number;
}

const WHITE_LASER_SPECTRAL_BANDS: Array<{
  wavelengthNm: number;
  rgbWeight: [number, number, number];
}> = [
  { wavelengthNm: 640, rgbWeight: [0.98, 0.12, 0.02] },
  { wavelengthNm: 535, rgbWeight: [0.1, 0.96, 0.16] },
  { wavelengthNm: 450, rgbWeight: [0.14, 0.24, 0.98] },
];

// Wiązka diody laserowej o średnicy ok. 1.0 mm (zgodnie z doświadczeniem Tufaile i wsp. 2021, str. 5)
const GAUSS_BEAM_OFFSETS_9: Array<[number, number, number]> = [
  [0, 0, 0.36],
  [0.42, 0, 0.08],
  [-0.42, 0, 0.08],
  [0, 0.42, 0.08],
  [0, -0.42, 0.08],
  [0.3, 0.3, 0.08],
  [-0.3, 0.3, 0.08],
  [0.3, -0.3, 0.08],
  [-0.3, -0.3, 0.08],
];

const GAUSS_BEAM_OFFSETS_5: Array<[number, number, number]> = [
  [0, 0, 0.44],
  [0.4, 0, 0.14],
  [-0.4, 0, 0.14],
  [0, 0.4, 0.14],
  [0, -0.4, 0.14],
];

/**
 * Generuje realistyczny dwuwymiarowy obraz natężenia światła I_screen(X, Y) na płaskim ekranie Z = D_scr
 * z próbkowaniem wiązki lasera o skończonej średnicy (~1.0 mm) w punktach rozkładu Gaussa.
 * Dla białej wiązki ('white') liczy rozpraszanie osobno w trzech pasmach widmowych (640 / 535 / 450 nm),
 * odtwarzając rzeczywistą dyspersję barwną pierścieni Airy'ego i obrzeży stożka, a także wydajność Mie magnetytu.
 */
export function renderFerrocellLaserScreenBuffer(params: {
  outRgba: Uint8ClampedArray;
  resolution: number;
  halfSpanMm: number;
  magnets: FerroMagnet[];
  onGlass: boolean;
  config: LaserBenchConfig;
  fastPreview?: boolean;
  /** Opcjonalna maska cienia magnesu od strony obserwatora (dla widoku łączonego przez soczewkę) */
  occludeFromObserver?: boolean;
}): void {
  const {
    outRgba,
    resolution,
    halfSpanMm,
    magnets,
    onGlass,
    config,
    fastPreview = false,
    occludeFromObserver = false,
  } = params;

  const colorSpec =
    LASER_COLOR_SPECS.find((c) => c.id === config.laserColorId) ?? LASER_COLOR_SPECS[0];
  const isWhitePolychromatic = config.laserColorId === 'white';
  const needleDiameterUm = 4.3;
  const dScr = config.screenDistanceMm;
  const dObs = 220;

  const baseGeom = computeScreenBeamGeometry(
    config.probeXMm,
    config.probeYMm,
    config.beamTiltDeg,
    config.beamAzimuthDeg,
    dScr
  );
  const [uxIn, uyIn, uzIn] = baseGeom.uIn;
  const uzSafe = Math.max(0.15, uzIn);
  const kFilm = refractAirToSlabRay(baseGeom.uIn, LASER_FERROFLUID_N);
  const slabShiftX = (1.6 * kFilm[0]) / Math.max(0.2, kFilm[2]);
  const slabShiftYUp = (1.6 * kFilm[1]) / Math.max(0.2, kFilm[2]);

  const isHelmholtz = config.fieldSourceMode === 'helmholtz_coil';
  const offsets = fastPreview ? GAUSS_BEAM_OFFSETS_5 : GAUSS_BEAM_OFFSETS_9;
  const samples: SubBeamSample[] = [];

  for (let k = 0; k < offsets.length; k++) {
    const [dxMm, dyMm, weight] = offsets[k];
    const pxMm = config.probeXMm + dxMm;
    const pyScreenMm = config.probeYMm + dyMm;
    const x0 = pxMm + slabShiftX;
    const y0Up = -pyScreenMm + slabShiftYUp;

    // Lity metal magnesu zatrzymuje tę część przekroju wiązki lasera, która w niego trafia (nie dotyczy cewki Helmholtza)
    if (
      !isHelmholtz &&
      findBlockingOpaqueMagnet3D(pxMm, -pyScreenMm, baseGeom.uIn, magnets, onGlass) !== null
    ) {
      continue;
    }

    let bTot: number;
    let tx: number;
    let ty: number;
    let tz: number;

    if (isHelmholtz) {
      bTot = Math.max(0, Math.min(1000, config.helmholtzFieldGauss ?? 600));
      const tiltRad = (Math.max(0, Math.min(90, config.helmholtzTiltDeg ?? 15)) * Math.PI) / 180;
      const azRadH = ((config.helmholtzAzimuthDeg ?? 0) * Math.PI) / 180;
      [tx, ty, tz] =
        bTot > 1e-4
          ? normalize3(
              Math.sin(tiltRad) * Math.cos(azRadH),
              Math.sin(tiltRad) * Math.sin(azRadH),
              Math.cos(tiltRad)
            )
          : [1, 0, 0];
    } else {
      const f = sampleFerroFieldAtMm(pxMm, pyScreenMm, magnets, onGlass, 'xy');
      bTot = f.bTotal;
      const kappaZ = computeFerrocellStericKappaZ(bTot, LASER_CELL_CONFINEMENT);
      [tx, ty, tz] =
        bTot > 1e-4 ? normalize3(f.bx, f.by, f.bz * kappaZ) : [1, 0, 0];
    }

    const align = bTot < 3.0 ? 0 : (bTot * bTot) / (bTot * bTot + 95 * 95);
    const etaScat = 0.6 * align;
    const aGapUm = 12.0 / (1.0 + Math.pow(bTot / 350.0, 0.85));

    let cosPsi = uxIn * tx + uyIn * ty + uzIn * tz;
    if (cosPsi < 0) {
      tx = -tx;
      ty = -ty;
      tz = -tz;
      cosPsi = -cosPsi;
    }
    cosPsi = Math.max(0, Math.min(1, cosPsi));
    const psiRad = Math.acos(cosPsi);
    const sinPsi = Math.sin(psiRad);
    const discriminant = sinPsi * sinPsi - tz * tz;

    samples.push({
      x0,
      y0Up,
      spotX: x0 + (dScr * uxIn) / uzSafe,
      spotYUp: y0Up + (dScr * uyIn) / uzSafe,
      weight,
      align,
      etaScat,
      aGapUm,
      bNorm: Math.min(1, bTot / 1200),
      tx,
      ty,
      tz,
      psiRad,
      discriminant,
    });
  }

  // Jeśli cała wiązka została zatrzymana na litym metalu magnesu, ekran w ciemni pozostaje całkowicie ciemny
  if (samples.length === 0) {
    const totalPx = resolution * resolution;
    for (let p = 0; p < totalPx; p++) {
      const idx = p * 4;
      outRgba[idx] = 4;
      outRgba[idx + 1] = 8;
      outRgba[idx + 2] = 18;
      outRgba[idx + 3] = 255;
    }
    return;
  }

  const spectralBands = isWhitePolychromatic
    ? WHITE_LASER_SPECTRAL_BANDS.map((b) => {
        const lUm = b.wavelengthNm * 0.001;
        const qAiry = (1.22 * lUm) / needleDiameterUm;
        const sig = 0.023 * (0.78 + 0.22 * (b.wavelengthNm / 532));
        return {
          wavelengthNm: b.wavelengthNm,
          lambdaUm: lUm,
          qAiryMin: qAiry,
          qConeNotch: 0.52 * qAiry,
          inv2SigmaPsi2: 0.5 / (sig * sig),
          rgb: b.rgbWeight,
        };
      })
    : [
        (() => {
          const lUm = colorSpec.wavelengthNm * 0.001;
          const qAiry = (1.22 * lUm) / needleDiameterUm;
          const sig = 0.023 * (0.78 + 0.22 * (colorSpec.wavelengthNm / 532));
          return {
            wavelengthNm: colorSpec.wavelengthNm,
            lambdaUm: lUm,
            qAiryMin: qAiry,
            qConeNotch: 0.52 * qAiry,
            inv2SigmaPsi2: 0.5 / (sig * sig),
            rgb: colorSpec.rgb,
          };
        })(),
      ];

  const wSpotCore2 = 2.05 * 2.05;
  const wSpotHalo2 = 6.2 * 6.2;

  const hasGhost = config.showGlassReflectionArc && config.beamTiltDeg > 1.5;
  const azRad = (config.beamAzimuthDeg * Math.PI) / 180;
  const ghostShiftMm = hasGhost
    ? 6.5 * Math.sin((config.beamTiltDeg * Math.PI) / 180)
    : 0;
  const ghostDx = ghostShiftMm * Math.cos(azRad);
  const ghostDyUp = ghostShiftMm * Math.sin(azRad);

  const stepMm = (halfSpanMm * 2) / resolution;
  const dScr2 = dScr * dScr;
  const baseTrans = colorSpec.magnetiteTransmission;
  const perspCellScale = dObs / (dObs + dScr);

  for (let j = 0; j < resolution; j++) {
    const vScreenMm = -halfSpanMm + (j + 0.5) * stepMm;
    const yScrUp = -vScreenMm;

    for (let i = 0; i < resolution; i++) {
      const xScr = -halfSpanMm + (i + 0.5) * stepMm;
      const pIdx = (j * resolution + i) * 4;

      if (occludeFromObserver && magnets.length > 0) {
        const xCellPierce = xScr * perspCellScale;
        const yCellUpPierce = yScrUp * perspCellScale;
        const rayToEye = normalize3(xCellPierce, yCellUpPierce, dObs);
        if (
          findBlockingOpaqueMagnet3D(
            xCellPierce,
            yCellUpPierce,
            rayToEye,
            magnets,
            onGlass
          ) !== null
        ) {
          outRgba[pIdx] = 3;
          outRgba[pIdx + 1] = 6;
          outRgba[pIdx + 2] = 14;
          outRgba[pIdx + 3] = 255;
          continue;
        }
      }

      let accR = 0;
      let accG = 0;
      let accB = 0;
      let coreWhiteBoost = 0;

      for (let k = 0; k < samples.length; k++) {
        const s = samples[k];

        // 1. Bezpośrednia nieugięta wiązka lasera na ekranie
        const dSpotX = xScr - s.spotX;
        const dSpotY = yScrUp - s.spotYUp;
        const rSpot2 = dSpotX * dSpotX + dSpotY * dSpotY;

        const directCore = Math.exp((-2.0 * rSpot2) / wSpotCore2);
        const directHalo = 0.22 * Math.exp((-2.0 * rSpot2) / wSpotHalo2);
        const directTerm = (1.0 - s.etaScat * 0.72) * (directCore * 1.45 + directHalo);
        coreWhiteBoost += s.weight * directCore * (1.0 - s.etaScat * 0.45);

        let uxOut = 0;
        let uyOut = 0;
        let uzOut = 1;
        let qPerp = 0;
        let geomFalloff = 1;
        let psiOut = 0;
        if (s.align > 0.015) {
          const rx = xScr - s.x0;
          const ry = yScrUp - s.y0Up;
          const rScr = Math.sqrt(rx * rx + ry * ry + dScr2);
          const invR = 1.0 / rScr;
          uxOut = rx * invR;
          uyOut = ry * invR;
          uzOut = dScr * invR;

          const uFilmOut = refractAirToSlabRay([uxOut, uyOut, uzOut], LASER_FERROFLUID_N);
          const fresnelExit = Math.min(
            1,
            (4 * LASER_FERROFLUID_N * uzOut * Math.max(0.05, uFilmOut[2])) /
              Math.pow(uzOut + LASER_FERROFLUID_N * Math.max(0.05, uFilmOut[2]), 2)
          );

          const cosBeam = Math.max(-1, Math.min(1, uxOut * uxIn + uyOut * uyIn + uzOut * uzIn));
          qPerp = Math.sqrt(Math.max(0, 2.0 * (1.0 - cosBeam)));
          geomFalloff = dScr * invR * fresnelExit;

          const cosNeedle = Math.max(
            -1,
            Math.min(1, uxOut * s.tx + uyOut * s.ty + uzOut * s.tz)
          );
          psiOut = Math.acos(cosNeedle);
        }

        for (let bIdx = 0; bIdx < spectralBands.length; bIdx++) {
          const band = spectralBands[bIdx];
          const mie = computeMagnetiteMieEfficiency(band.wavelengthNm, s.bNorm);
          const trans = baseTrans * mie;

          let scatTerm = 0;
          if (s.align > 0.015) {
            const thetaSpread =
              0.16 +
              2.4 * (band.lambdaUm / Math.max(2.2, s.aGapUm)) * (0.45 + 0.55 * s.align);

            // A. Składowa osiowa Airy'ego / Babineta wokół stojących mikroigieł (współistnieje z pętlą do ~20°, Rys. 6a-d)
            const axialBlend = Math.exp(-Math.pow(s.psiRad / 0.31, 2));
            if (axialBlend > 0.01) {
              const uAiry = qPerp / band.qAiryMin;
              const darkDisk = 1.0 - 0.55 * Math.exp(-0.5 * Math.pow((uAiry - 0.92) / 0.28, 2));
              const ring1 = Math.exp(-0.5 * Math.pow((uAiry - 1.56) / 0.36, 2));
              const ring2 = 0.18 * Math.exp(-0.5 * Math.pow((uAiry - 2.85) / 0.42, 2));
              scatTerm += axialBlend * s.align * 0.72 * darkDisk * (ring1 + ring2) * geomFalloff;
            }

            // B. Stożek ugiętych promieni Kellera (dla psi > 0°)
            const coneActive = 1.0 - 0.85 * Math.exp(-Math.pow(s.psiRad / 0.065, 2));
            if (coneActive > 0.02) {
              const dPsi = psiOut - s.psiRad;
              const coneWall = Math.exp(-dPsi * dPsi * band.inv2SigmaPsi2);

              if (coneWall > 0.004) {
                const dNotch = (qPerp - band.qConeNotch) / (0.36 * band.qConeNotch);
                const darkMinimaDip = 1.0 - 0.88 * Math.exp(-0.5 * dNotch * dNotch);

                const dPeak = (qPerp - 1.98 * band.qConeNotch) / (0.68 * band.qConeNotch);
                const brightMaxima = 1.0 + 0.92 * Math.exp(-0.5 * dPeak * dPeak);

                const wingEnv = Math.exp(
                  -0.5 * Math.pow(qPerp / Math.max(0.14, thetaSpread), 2)
                );

                const closedFloor =
                  s.discriminant < 0
                    ? Math.min(0.42, (-s.discriminant) * 1.15)
                    : 0;

                scatTerm +=
                  coneActive *
                  s.align *
                  0.92 *
                  coneWall *
                  darkMinimaDip *
                  brightMaxima *
                  Math.max(wingEnv, closedFloor) *
                  geomFalloff;
              }
            }

            // C. Opcjonalny słaby ślad z podwójnego odbicia między taflami szkła przy pochylonej wiązce
            if (hasGhost && coneActive > 0.05) {
              const grx = xScr - (s.x0 + ghostDx);
              const gry = yScrUp - (s.y0Up + ghostDyUp);
              const grScr = Math.sqrt(grx * grx + gry * gry + dScr2);
              const gux = grx / grScr;
              const guy = gry / grScr;
              const guz = dScr / grScr;
              const gCosNeedle = Math.max(
                -1,
                Math.min(1, gux * s.tx + guy * s.ty + guz * s.tz)
              );
              const gDPsi = Math.acos(gCosNeedle) - s.psiRad;
              const gWall = Math.exp(-gDPsi * gDPsi * band.inv2SigmaPsi2 * 1.25);
              if (gWall > 0.01) {
                const fringe = 0.65 + 0.35 * Math.cos(qPerp * 95.0);
                scatTerm += 0.16 * s.align * gWall * fringe * geomFalloff;
              }
            }
          }

          const bandVal = s.weight * trans * (directTerm + scatTerm);
          accR += bandVal * band.rgb[0];
          accG += bandVal * band.rgb[1];
          accB += bandVal * band.rgb[2];
        }
      }

      // Nieliniowa kompresja fotograficzna ciemni (zachowująca głęboką czerń tła i dyspersję barwną)
      const mapR = 1.0 - Math.exp(-accR * 1.55);
      const mapG = 1.0 - Math.exp(-accG * 1.55);
      const mapB = 1.0 - Math.exp(-accB * 1.55);
      const peakMapped = Math.max(mapR, mapG, mapB);
      const hotCore = Math.min(1, coreWhiteBoost * 1.15 + Math.max(0, peakMapped - 0.75) * 1.65);

      const rCol = Math.min(1, mapR + hotCore * 0.85);
      const gCol = Math.min(1, mapG + hotCore * 0.85);
      const bCol = Math.min(1, mapB + hotCore * 0.85);

      // Bardzo delikatne tło ekranu ciemni (#040812)
      outRgba[pIdx] = Math.min(255, Math.round(4 + 251 * Math.pow(rCol, 0.88)));
      outRgba[pIdx + 1] = Math.min(255, Math.round(8 + 247 * Math.pow(gCol, 0.88)));
      outRgba[pIdx + 2] = Math.min(255, Math.round(18 + 237 * Math.pow(bCol, 0.88)));
      outRgba[pIdx + 3] = 255;
    }
  }
}

/**
 * Oblicza jasność pozornego pierścienia świetlnego (horocyklu) widocznego bezpośrednio W SOCZEWCE,
 * gdy obserwator patrzy z przodu przez soczewkę na rozświetloną plamkę lasera na tylnym ekranie
 * (doświadczenie Tufaile Ryc. 2.1a-c, str. 42-43 oraz Ryc. 8 artykułu).
 */
export function sampleBacklitHorocycleIntensity(
  cellXMm: number,
  cellYScreenMm: number,
  spotXMm: number,
  spotYScreenMm: number,
  screenDistanceMm: number,
  observerDistanceMm: number,
  bx: number,
  by: number,
  bz: number
): number {
  const rLens = Math.hypot(cellXMm, cellYScreenMm);
  if (rLens > FERROCELL_RADIUS_MM) return 0;

  const bTot = Math.hypot(bx, by, bz);
  if (bTot < 6) return 0;

  const kappaZ = computeFerrocellStericKappaZ(bTot, 0.42);
  const [tx, ty, tz] = normalize3(bx, by, bz * kappaZ);

  const cellYUp = -cellYScreenMm;
  const spotYUp = -spotYScreenMm;

  // Promień ze świecącej kropki na tylnym ekranie (+D_scr) wstecz do punktu w cieczy (0):
  const inVec = normalize3(
    cellXMm - spotXMm,
    cellYUp - spotYUp,
    -screenDistanceMm
  );

  // Promień z punktu w cieczy (0) do oka obserwatora przed soczewką (-observerDistanceMm):
  const outVec = normalize3(-cellXMm, -cellYUp, -observerDistanceMm);

  const hx = inVec[0] - outVec[0];
  const hy = inVec[1] - outVec[1];
  const hz = inVec[2] - outVec[2];
  const hLen = Math.hypot(hx, hy, hz);
  if (hLen < 1e-6) return 1.0;

  const cosMisalign = Math.abs((hx * tx + hy * ty + hz * tz) / hLen);
  const alignFactor = (bTot * bTot) / (bTot * bTot + 90 * 90);

  const sigma = 0.075;
  const ringVal = Math.exp(-0.5 * Math.pow(cosMisalign / sigma, 2));

  const dist3D = Math.hypot(
    cellXMm - spotXMm,
    cellYUp - spotYUp,
    screenDistanceMm
  );
  const falloff = 1.0 / (1.0 + 0.0001 * dist3D * dist3D);

  return alignFactor * ringVal * falloff;
}

export interface SoapPlateauSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Ściśle trójwartościowa (3-regularna) płaska sieć piany mydlanej zgodna z prawem Plateau:
 * każdy z 16 węzłów ma dokładnie stopień 3 (trzy błonki spotykają się pod kątami ~120°, zero węzłów stopnia 4).
 */
export const SOAP_FOAM_SEGMENTS: SoapPlateauSegment[] = (() => {
  const nodes: Array<[number, number]> = [
    [-16, -14], // 0: węzeł potrójny (-16, -14), środek krawędzi 0-1 w (1, -16)
    [18, -18],  // 1
    [28, 6],    // 2
    [8, 30],    // 3
    [-22, 20],  // 4
    [-35, -2],  // 5
    [-24, -48], // 6
    [26, -50],  // 7
    [60, -22],  // 8
    [62, 24],   // 9
    [22, 64],   // 10
    [-34, 58],  // 11
    [-64, 22],  // 12
    [-64, -28], // 13
    [46, 2],    // 14: węzeł rozwidlenia Plateau (2 -> 8, 9)
    [-39, 30],  // 15: węzeł rozwidlenia Plateau (4 -> 11, 12)
  ];

  const edges: Array<[number, number]> = [
    // Środkowy sześciokąt (0-1-2-3-4-5-0)
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 0],
    // Szprychy i trójwartościowe rozwidlenia T1 (każdy węzeł wewnętrzny ma stopień 3)
    [0, 6],
    [1, 7],
    [2, 14],
    [14, 8],
    [14, 9],
    [3, 10],
    [4, 15],
    [15, 11],
    [15, 12],
    [5, 13],
    // Zewnętrzny pierścień 8-węzłowy (6-7-8-9-10-11-12-13-6)
    [6, 7],
    [7, 8],
    [8, 9],
    [9, 10],
    [10, 11],
    [11, 12],
    [12, 13],
    [13, 6],
  ];

  return edges.map(([i, j]) => ({
    x1: nodes[i][0],
    y1: nodes[i][1],
    x2: nodes[j][0],
    y2: nodes[j][1],
  }));
})();

export function findHitSoapChannels(
  probeXMm: number,
  probeYMm: number,
  hitRadiusMm = 5.2
): Array<{ dirX: number; dirY: number; weight: number }> {
  const hits: Array<{ dirX: number; dirY: number; weight: number }> = [];

  for (let i = 0; i < SOAP_FOAM_SEGMENTS.length; i++) {
    const s = SOAP_FOAM_SEGMENTS[i];
    const dx = s.x2 - s.x1;
    const dy = s.y2 - s.y1;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-6) continue;

    const t = Math.max(
      0,
      Math.min(1, ((probeXMm - s.x1) * dx + (probeYMm - s.y1) * dy) / len2)
    );
    const projX = s.x1 + t * dx;
    const projY = s.y1 + t * dy;
    const dist = Math.hypot(probeXMm - projX, probeYMm - projY);

    if (dist <= hitRadiusMm) {
      const len = Math.sqrt(len2);
      const weight = Math.exp(-Math.pow(dist / (hitRadiusMm * 0.58), 2));
      hits.push({
        dirX: dx / len,
        dirY: -dy / len,
        weight,
      });
    }
  }

  return hits;
}
