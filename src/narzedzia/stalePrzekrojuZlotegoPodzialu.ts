import {
  GLEASON_EQ_RIM_WATER_KM,
  GLEASON_HOLE_FRAC,
  GLEASON_MAX_RADIUS_KM,
} from './teksturaDyskuZiemi';
import {
  INV_PHI,
  INV_PHI2,
  INV_PHI3,
  INV_PHI4,
  OBLIQUITY_DEG,
  PHI,
  PHI2,
  PHI3,
} from './slownikModelu';

export { PHI, INV_PHI, PHI2, PHI3, INV_PHI2, INV_PHI3, INV_PHI4 };

// =====================================================================================
// PODSTAWA PRZEKROJU: PROMIEŃ DYSKU = 1 (8,50 jedn. sceny przestrzennej = 20 015 km)
// Ta sama jednostka co w modelu przestrzennym: torus Ascendentu ma środek na Równiku (0,5)
// i rurę 0,5, czyli jego średnica przekroju to dokładnie promień dysku (Biegun ↔ Rant).
// Punkty geograficzne leżą w równoodległej podziałce mapy (111,19 km na 1 stopień).
// =====================================================================================
export const DISK_RADIUS_KM = GLEASON_MAX_RADIUS_KM; // 20 015 km
export const DISK_MAP_HOLE = GLEASON_HOLE_FRAC; // Otwarte Oko Północy (60 km)
export const DISK_MAP_ARCTIC = OBLIQUITY_DEG / 180; // Koło Podbiegunowe Pn. 66,56° → 0,1302
export const DISK_MAP_CANCER = 0.5 - DISK_MAP_ARCTIC; // Zwrotnik Raka 23,44° Pn. → 0,3698
export const DISK_MAP_EQUATOR = 0.5; // Równik 0° → 0,5000
export const DISK_MAP_CAPRICORN = 0.5 + DISK_MAP_ARCTIC; // Zwrotnik Koziorożca 23,44° Pd. → 0,6302
export const DISK_MAP_ANTARCTIC = 1 - DISK_MAP_ARCTIC; // Koło Podbiegunowe Pd. 66,56° → 0,8698
/** Zagłębienie Bieguna względem Rantu w modelu przestrzennym (powierzchnia równowagi wody: 108,61 km). */
export const DISK_POLE_SAG = GLEASON_EQ_RIM_WATER_KM / GLEASON_MAX_RADIUS_KM; // 0,005426

/** Wysokość powierzchni dysku (Rant na poziomie zero, Biegun najniżej) — ten sam wzór co w modelu przestrzennym. */
export function evalDiskSurfaceY(xAbs: number, exaggeration = 1): number {
  const x = Math.min(1, Math.abs(xAbs));
  return -DISK_POLE_SAG * exaggeration * (1 - x * x);
}

/** Szerokość geograficzna punktu na promieniu dysku (0 = Biegun Pn., 1 = Rant za Antarktydą). */
export function diskRadiusToLatitudeDeg(xAbs: number): number {
  return 90 - 180 * Math.min(1, Math.abs(xAbs));
}

// Dawne pozycje liniowe z globusa 180° (20 015 km) zachowane wyłącznie do opcjonalnego podglądu porównawczego
export const F_POLAR = OBLIQUITY_DEG / 180; // 0.13021833
export const LEGACY_GLOBE_NORTH_POLAR = F_POLAR; // 0.130218
export const LEGACY_GLOBE_TROPIC_CANCER = 0.5 - F_POLAR; // 0.369782
export const LEGACY_GLOBE_TROPIC_CAPRICORN = 0.5 + F_POLAR; // 0.630218
export const LEGACY_GLOBE_SOUTH_POLAR = 1 - F_POLAR; // 0.869782

// WŁAŚCIWE POZYCJE ZŁOTEGO PODZIAŁU NA DYSKU (ŚREDNICA CAŁEGO DYSKU = φ, znormalizowany promień R = 1.0):
export const R_NORTH_POLAR = INV_PHI4; // 0.1458980338
export const R_TROPIC_CANCER = INV_PHI2; // 0.3819660113
export const R_EQUATOR = 0.5; // 0.5000000000
export const R_TROPIC_CAPRICORN = INV_PHI; // 0.6180339887
export const R_SOUTH_POLAR = 1 - INV_PHI4; // 0.8541019662 (= 1/φ + 1/φ³)
export const R_SIXTH_N = 1 / 6;
export const R_SIXTH_S = 5 / 6;

// Rzeczywiste kilometry tarczy Dysku φ zakotwiczone na zmierzonym pasie międzyzwrotnikowym (5 212,64 km)
export const GOLDEN_INTERTROPICAL_BELT_KM = 5212.64;
export const GOLDEN_DISK_RADIUS_KM = GOLDEN_INTERTROPICAL_BELT_KM / INV_PHI3; // ~22 081,10 km
export const GOLDEN_DISK_DIAMETER_KM = GOLDEN_DISK_RADIUS_KM * 2; // ~44 162,20 km

// Bazowe okręgi układu w pełnej zgodności ze złotym podziałem (Średnica Dysku = φ):
export const DEFAULT_TEAL_RC = (PHI2 - 1.0) / 2; // 0.809017 = ½φ
export const DEFAULT_TEAL_RTUBE = (PHI2 + 1.0) / 2; // 1.809017
export const DEFAULT_PURPLE_RC = PHI; // 1.618034
export const DEFAULT_PURPLE_RTUBE = PHI2; // 2.618034
export const DEFAULT_WHITE_SPHERE_R = 1.0;
export const DEFAULT_WHITE_SPINDLE_RC = R_TROPIC_CANCER; // 0.381966 = 1/φ²
export const DEFAULT_WHITE_SPINDLE_RTUBE = INV_PHI; // 0.618034 = 1/φ (Ø = 1)
export const DEFAULT_GREEN_HORN_R = R_EQUATOR; // 0.500000 (Ø = ½φ)

// Czerwony torus Werteksu: wrzeciono przechodzi przez −Równik (−0,5) oraz +Równik (+0,5), zasięg zewnętrzny ±φ
export const DEFAULT_VERTEX_RC = (PHI - R_EQUATOR) / 2; // 0.559017
export const DEFAULT_VERTEX_RTUBE = (PHI + R_EQUATOR) / 2; // 1.059017

// Złote donaty dla symulatora promieni 3D (budujTorusyRogowe.ts · węzły pola 1/φ⁴ i 1 − 1/φ⁴):
export const DEFAULT_POLAR_HALF_CHORD = (R_SOUTH_POLAR - R_NORTH_POLAR) / 2; // 0.354102
export const DEFAULT_POLAR_DONUT_R =
  (DEFAULT_TEAL_RTUBE * DEFAULT_TEAL_RTUBE +
    DEFAULT_POLAR_HALF_CHORD * DEFAULT_POLAR_HALF_CHORD -
    (R_EQUATOR + DEFAULT_TEAL_RC) * (R_EQUATOR + DEFAULT_TEAL_RC)) /
  (2 * DEFAULT_TEAL_RTUBE); // 0.465558
export const DEFAULT_POLAR_DONUT_XC = R_EQUATOR; // 0.500000
export const DEFAULT_POLAR_DONUT_YC = Math.sqrt(
  Math.max(0, DEFAULT_POLAR_DONUT_R * DEFAULT_POLAR_DONUT_R - DEFAULT_POLAR_HALF_CHORD * DEFAULT_POLAR_HALF_CHORD)
); // 0.302252

// Czysta matryca złotego podziału na przekroju płaskiego dysku (Promień Dysku = 1, Średnica Dysku = 2):
export const DISK_POLAR_HALF_CHORD = (R_SOUTH_POLAR - R_NORTH_POLAR) / 2; // 0.354102
export const DISK_POLAR_DONUT_XC = R_EQUATOR; // 0.500000
export const DISK_POLAR_DONUT_YC =
  ((): number => {
    let lo = 0;
    let hi = 2;
    for (let i = 0; i < 64; i++) {
      const mid = 0.5 * (lo + hi);
      const sum = Math.hypot(DISK_POLAR_DONUT_XC + PHI, mid) + Math.hypot(DISK_POLAR_HALF_CHORD, mid);
      if (sum < PHI2) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  })(); // 0.318401
export const DISK_POLAR_DONUT_R = Math.hypot(DISK_POLAR_HALF_CHORD, DISK_POLAR_DONUT_YC); // 0.476201

// Punkt przecięcia dolnego niebieskiego donatu z zielonym torusem rogowym (do przepływu w widoku 3D):
const diskPinkY =
  (DISK_POLAR_HALF_CHORD * DISK_POLAR_HALF_CHORD - DEFAULT_GREEN_HORN_R * DEFAULT_GREEN_HORN_R) /
  (2 * DISK_POLAR_DONUT_YC); // -0.195684
export const DISK_PINK_NODE: [number, number] = [
  R_EQUATOR - Math.sqrt(Math.max(0, DEFAULT_GREEN_HORN_R * DEFAULT_GREEN_HORN_R - diskPinkY * diskPinkY)),
  diskPinkY,
]; // [0.039883, -0.195684]
export const DISK_HEART_YC = 0; // centrycznie na poziomej osi bezwładności (y = 0)
export const DISK_TROPIC_HALF_SPAN = (R_TROPIC_CAPRICORN - R_TROPIC_CANCER) / 2; // 0.118034 = 1/(2φ³), średnica = 1/φ³
export const DISK_YELLOW_R = DISK_TROPIC_HALF_SPAN; // 0.118034 (Ø = 0.236068 = 1/φ³)

function circleIntersections2D(
  x1: number,
  y1: number,
  r1: number,
  x2: number,
  y2: number,
  r2: number
): Array<[number, number]> {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const d = Math.hypot(dx, dy);
  if (d > r1 + r2 + 1e-9 || d < Math.abs(r1 - r2) - 1e-9 || d < 1e-12) return [];
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const xm = x1 + (a * dx) / d;
  const ym = y1 + (a * dy) / d;
  const rx = (-dy * h) / d;
  const ry = (dx * h) / d;
  return [
    [xm + rx, ym + ry],
    [xm - rx, ym - ry],
  ];
}

// Węzeł Serca Ziemi (przecięcie zielonego torusa rogowego z dolnym niebieskim donatem)
// oraz Żółty donat zwrotników przechodzący przez Złoty Zwrotnik Raka (1/φ²) i Koziorożca (1/φ)
const defaultPinkPts = circleIntersections2D(
  DEFAULT_GREEN_HORN_R,
  0,
  DEFAULT_GREEN_HORN_R,
  DEFAULT_POLAR_DONUT_XC,
  -DEFAULT_POLAR_DONUT_YC,
  DEFAULT_POLAR_DONUT_R
);
export const DEFAULT_PINK_NODE: [number, number] =
  defaultPinkPts.sort((a, b) => a[0] - b[0])[0] ?? [0.0445, -0.2061];
export const DEFAULT_HEART_YC = DEFAULT_PINK_NODE[1]; // -0.20614 (pod dyskiem)
export const DEFAULT_TROPIC_HALF_SPAN = (R_TROPIC_CAPRICORN - R_TROPIC_CANCER) / 2; // 0.118034 = 1/(2φ³)
export const DEFAULT_YELLOW_R = Math.hypot(DEFAULT_HEART_YC, DEFAULT_TROPIC_HALF_SPAN); // 0.23754

export const WHEELER_TAN_36 = Math.tan((36 * Math.PI) / 180); // 0.7265425 (stożek 72° / kąt boczny 108°)
export const WHEELER_TAN_18 = Math.tan((18 * Math.PI) / 180); // 0.3249197 (wewnętrzny lej dośrodkowy 36°)
