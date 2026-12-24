import * as THREE from 'three';
import {
  INV_PHI4,
  OBLIQUITY_DEG,
  OBLIQUITY_RAD,
  PHI,
  PHI2,
  R_EARTH_DISK,
  R_GOLDEN_OBSERVER_TORUS,
  R_TURQUOISE_DISK_TORUS,
  R_ZODIAC_DIAL_INNER,
  SUB_DISK_CORE_BASE_Y,
} from './slownikModelu';

export { OBLIQUITY_DEG, OBLIQUITY_RAD, R_EARTH_DISK };

export const PLANET_METADATA: Record<string, { tierName: string; color: string; symbol: string }> = {
  Sun: { tierName: 'Słońce (komora wrzeciona i torusa — promień od 3,14 do 5,36 między zwrotnikami, zimą około 7000 km niżej)', color: '#fbbf24', symbol: '☉' },
  Moon: { tierName: 'Księżyc (miesiąc smoczy 27,21 d, cykl węzłów 18,61 r. — punkt zero na Równiku 4,25; Mały Postój ±18,13°: r 3,39–5,11 wewnątrz Słońca ↔ Wielki Postój ±28,73°: r 2,89–5,61 poza Słońcem)', color: '#93c5fd', symbol: '☽' },
  Mercury: { tierName: 'Merkury (pętla o promieniu 0,60 w płaszczyźnie drogi Słońca, nachylenie 7,0°)', color: '#a78bfa', symbol: '☿' },
  Venus: { tierName: 'Wenus (pętla o promieniu 1,05 w płaszczyźnie drogi Słońca, nachylenie 3,4°)', color: '#34d399', symbol: '♀' },
  Mars: { tierName: 'Mars (komora górnego fioletowego wrzeciona nad wierzchołkiem turkusowego torusa i pod gardzielą — pętla opozycji)', color: '#f87171', symbol: '♂' },
  Jupiter: { tierName: 'Jowisz (górny kielich fioletowego torusa i szerokiej hiperboli nad gardzielą — pętla opozycji)', color: '#fb923c', symbol: '♃' },
  Saturn: { tierName: 'Saturn (górny kielich fioletowego torusa i szerokiej hiperboli nad gardzielą — pętla opozycji)', color: '#facc15', symbol: '♄' },
  Ceres: { tierName: 'Ceres (środek Pasa Planetoid — osiowy przekaźnik w samym przewężeniu ostatniego fioletowego torusa przy Gwieździe Polarnej)', color: '#f59e0b', symbol: '⚳' },
  Chiron: { tierName: 'Chiron (środkowa strefa górnego kielicha fioletowego torusa i szerokiej hiperboli)', color: '#2dd4bf', symbol: '⚷' },
  Uranus: { tierName: 'Uran (wyższa strefa górnego kielicha fioletowego torusa przy przecięciu z lejem osiowym)', color: '#38bdf8', symbol: '♅' },
  Neptune: { tierName: 'Neptun (górny lej fioletowego torusa przechodzący w kołnierz szerokiej hiperboli)', color: '#818cf8', symbol: '♆' },
  Pluto: { tierName: 'Pluton (szczytowy pas górnego leja hiperboli i korony ostatniego fioletowego torusa)', color: '#c084fc', symbol: '♇' },
  Node: { tierName: 'Węzeł Północny (na górnej pętli Księżyca z efemeryd — cykl regresji 18,61 roku)', color: '#cbd5e1', symbol: '☊' },
  SouthNode: { tierName: 'Węzeł Południowy (na poddyskowej pętli Księżyca, lustrzanie 180°)', color: '#94a3b8', symbol: '☋' },
  Lilith: { tierName: 'Czarny Księżyc (Lilith — pochylona pętla rdzenia poddyskowego o promieniu 4,25, głębokość od 1,60 do 2,90 pod dyskiem)', color: '#e879f9', symbol: '⚸' },
  TrueLilith: { tierName: 'Prawdziwa Lilith (oscylująca oś apogeum Księżyca — cykl 8,85 roku)', color: '#d946ef', symbol: '⚸ᵀ' },
  Selena: { tierName: 'Biały Księżyc (Selena — przeciwny biegun perygeum o promieniu 4,25, głębokość od 1,60 do 2,90 pod dyskiem)', color: '#38bdf8', symbol: '⯝' },
  Vertex: { tierName: 'Werteks (przecięcie pierwszego koła wierzchołkowego z Zodiakiem)', color: '#f43f5e', symbol: '☩' },
  Fortuna: { tierName: 'Fortuna (Punkt Szczęścia — przecięcie cięciw Słońce–Księżyc–Wschód)', color: '#10b981', symbol: '⊗' },
  Spirit: { tierName: 'Punkt Ducha (lustrzany bliźniak Fortuny względem osi Wschodu)', color: '#e879f9', symbol: '⦶' },
};

export const LUNAR_INCLINATION_DEG = 5.1454;
export const LUNAR_MAX_DEC_DEG = OBLIQUITY_DEG + LUNAR_INCLINATION_DEG;
export const LUNAR_MAX_STANDSTILL_DEC_DEG = 28.725;
export const LUNAR_MIN_STANDSTILL_DEC_DEG = 18.134;
export const LUNAR_DRACONIC_MONTH_DAYS = 27.212220817;
export const LUNAR_NODAL_CYCLE_YEARS = 18.612958;
export const LUNAR_SIDEREAL_MONTH_DAYS = 27.321661;
export const LUNAR_SYNODIC_MONTH_DAYS = 29.530589;
export const METONIC_CYCLE_YEARS = 19;
export const MEAN_LUNAR_DISTANCE_KM = 384399.0;
export const MEAN_LUNAR_DISTANCE_AU = MEAN_LUNAR_DISTANCE_KM / 149597870.7;
export const MARS_MAX_DEC_DEG = 26.0;

export const R_ARCTIC_CIRCLE = (OBLIQUITY_DEG / 180) * R_EARTH_DISK;
export const R_LUNAR_DEC_SWING = (LUNAR_MAX_STANDSTILL_DEC_DEG / 180) * R_EARTH_DISK;
export const R_LUNAR_MINOR_DEC_SWING = (LUNAR_MIN_STANDSTILL_DEC_DEG / 180) * R_EARTH_DISK;
export const R_EQUATOR_CIRCLE = 0.5 * R_EARTH_DISK;
export const R_TROPIC_CANCER = R_EQUATOR_CIRCLE - R_ARCTIC_CIRCLE;
export const R_TROPIC_CAPRICORN = R_EQUATOR_CIRCLE + R_ARCTIC_CIRCLE;
export const R_LUNAR_NORTH_STANDSTILL = R_EQUATOR_CIRCLE - R_LUNAR_DEC_SWING;
export const R_LUNAR_SOUTH_STANDSTILL = R_EQUATOR_CIRCLE + R_LUNAR_DEC_SWING;
export const R_LUNAR_MINOR_NORTH_STANDSTILL = R_EQUATOR_CIRCLE - R_LUNAR_MINOR_DEC_SWING;
export const R_LUNAR_MINOR_SOUTH_STANDSTILL = R_EQUATOR_CIRCLE + R_LUNAR_MINOR_DEC_SWING;
export const R_ANTARCTIC_CIRCLE = R_EARTH_DISK - R_ARCTIC_CIRCLE;
export const GOLDEN_INTERTROPICAL_MAJOR_R = R_EQUATOR_CIRCLE;
export const GOLDEN_INTERTROPICAL_TUBE_R = R_ARCTIC_CIRCLE;
export const R_SPINDLE_EQUATOR = R_EARTH_DISK;
export const R_SPINDLE_THROAT = R_EARTH_DISK * INV_PHI4;
export const R_CERES_PINCH_ORBIT = 0.45;

export const GREEN_TORUS_MAJOR_R = R_TURQUOISE_DISK_TORUS;
export const GREEN_TORUS_TUBE_R = R_TURQUOISE_DISK_TORUS;
export const YELLOW_TORUS_MAJOR_R = R_GOLDEN_OBSERVER_TORUS;
export const YELLOW_TORUS_TUBE_RX = R_GOLDEN_OBSERVER_TORUS;
export const YELLOW_TORUS_TUBE_RY = R_GOLDEN_OBSERVER_TORUS;

export const SUN_CORRIDOR_R_MID = R_EQUATOR_CIRCLE;
export const SUN_CORRIDOR_R_SWING = R_ARCTIC_CIRCLE;
export const SUN_CORRIDOR_Y_MID = 2.4;
export const SUN_CORRIDOR_Y_SWING = 1.48;
export const SUN_ORBIT_PLANE_TILT_RAD = Math.atan2(SUN_CORRIDOR_Y_SWING, SUN_CORRIDOR_R_MID);

export const MERCURY_SUN_LOOP_RADIUS = 0.6;
export const VENUS_SUN_LOOP_RADIUS = 1.05;
export const MERCURY_ORBIT_INCL_DEG = 7.005;
export const VENUS_ORBIT_INCL_DEG = 3.395;
export const MERCURY_ASC_NODE_DEG = 48.331;
export const VENUS_ASC_NODE_DEG = 76.68;
export const COMPANION_GREEN_CLEARANCE = 0.16;

export const MOON_CORRIDOR_R_MID = R_EQUATOR_CIRCLE;
export const MOON_CORRIDOR_R_SWING = R_LUNAR_DEC_SWING;
export const MOON_CORRIDOR_Y_MID = 1.22;
export const MOON_CORRIDOR_Y_SWING = 0.72;
export const R_LUNAR_DOME = 6.2;
export const R_LILITH_DOME = 5.55;
export const LILITH_CORRIDOR_R = GREEN_TORUS_MAJOR_R;
export const LILITH_CORRIDOR_Y_SWING = 0.65;

export function eclipticToEquatorialRaDeg(lonDeg: number, eclLatDeg = 0): number {
  const lam = (lonDeg * Math.PI) / 180;
  const bet = (eclLatDeg * Math.PI) / 180;
  const cosB = Math.cos(bet);
  const sinB = Math.sin(bet);
  const xEq = cosB * Math.cos(lam);
  const yEq = Math.cos(OBLIQUITY_RAD) * cosB * Math.sin(lam) - Math.sin(OBLIQUITY_RAD) * sinB;
  return (((Math.atan2(yEq, xEq) * 180) / Math.PI) % 360 + 360) % 360;
}

export function getGreenTorusSurfaceY(rH: number): number {
  const dr = rH - GREEN_TORUS_MAJOR_R;
  const sq = GREEN_TORUS_TUBE_R * GREEN_TORUS_TUBE_R - dr * dr;
  return sq > 0 ? Math.sqrt(sq) : 0;
}

export function getSunCorridorCoords(
  decDeg: number,
  manualDeltaY = 0
): { r: number; y: number; s: number } {
  const clampedDec = THREE.MathUtils.clamp(decDeg, -OBLIQUITY_DEG, OBLIQUITY_DEG);
  const s = THREE.MathUtils.clamp(clampedDec / OBLIQUITY_DEG, -1, 1);
  return {
    r: SUN_CORRIDOR_R_MID - s * SUN_CORRIDOR_R_SWING,
    y: SUN_CORRIDOR_Y_MID + s * SUN_CORRIDOR_Y_SWING + manualDeltaY,
    s,
  };
}

export function computeCompanionLoopAnglePhi(
  bodyId: string,
  bodyLonDeg: number,
  sunLonDeg: number,
  distanceAU: number | undefined,
  sunDistAU: number,
  isRetro = false
): number {
  const maxElongDeg = bodyId === 'Mercury' ? 27.8 : 46.8;
  const deltaLonDeg = ((((bodyLonDeg - sunLonDeg) % 360) + 540) % 360) - 180;
  const deltaLonRad = (deltaLonDeg * Math.PI) / 180;

  if (distanceAU !== undefined && Number.isFinite(distanceAU) && distanceAU > 0.05) {
    const xRel = distanceAU * Math.cos(deltaLonRad) - sunDistAU;
    const yRel = distanceAU * Math.sin(deltaLonRad);
    return Math.atan2(yRel, xRel);
  }

  const sinPhi = THREE.MathUtils.clamp(
    Math.sin(deltaLonRad) / Math.sin((maxElongDeg * Math.PI) / 180),
    -1,
    1
  );
  const cosMag = Math.sqrt(Math.max(0, 1 - sinPhi * sinPhi));
  return Math.atan2(sinPhi, isRetro ? -cosMag : cosMag);
}

export function evalSunCompanionLoopPoint(
  bodyId: string,
  tRad: number,
  sunLonDeg: number,
  sunCenterX: number,
  sunCenterY: number,
  sunCenterZ: number,
  diskCenterX: number,
  diskCenterZ: number,
  manualDeltaY = 0,
  outVec?: THREE.Vector3
): THREE.Vector3 {
  const isMercury = bodyId === 'Mercury';
  const rLoop = isMercury ? MERCURY_SUN_LOOP_RADIUS : VENUS_SUN_LOOP_RADIUS;
  const inclRad = ((isMercury ? MERCURY_ORBIT_INCL_DEG : VENUS_ORBIT_INCL_DEG) * Math.PI) / 180;
  const nodeRad = ((isMercury ? MERCURY_ASC_NODE_DEG : VENUS_ASC_NODE_DEG) * Math.PI) / 180;
  const sunAng = (((sunLonDeg % 360) + 360) % 360) * (Math.PI / 180);

  const sinPlane = Math.sin(SUN_ORBIT_PLANE_TILT_RAD);
  const cosPlane = Math.cos(SUN_ORBIT_PLANE_TILT_RAD);
  const cosNode = Math.cos(nodeRad);
  const sinNode = Math.sin(nodeRad);
  const cosIncl = Math.cos(inclRad);
  const sinIncl = Math.sin(inclRad);

  const ax = cosNode;
  const ay = sinNode * sinPlane;
  const az = -sinNode * cosPlane;

  const bx = -sinNode * cosIncl;
  const by = cosNode * sinPlane * cosIncl + sinIncl * cosPlane;
  const bz = -cosNode * cosPlane * cosIncl + sinIncl * sinPlane;

  const u = sunAng + tRad - nodeRad;
  const cu = Math.cos(u);
  const su = Math.sin(u);

  const px = sunCenterX + rLoop * (cu * ax + su * bx);
  const pz = sunCenterZ + rLoop * (cu * az + su * bz);
  let py = sunCenterY + manualDeltaY + rLoop * (cu * ay + su * by);

  if (Math.abs(manualDeltaY) <= 1.2) {
    const ptR = Math.hypot(px - diskCenterX, pz - diskCenterZ);
    const greenCeil = getGreenTorusSurfaceY(ptR);
    if (greenCeil > 0.6) {
      const maxInsideY = greenCeil - COMPANION_GREEN_CLEARANCE + Math.max(0, manualDeltaY);
      const minAboveAtmoY = 0.42 + Math.min(0, manualDeltaY);
      py = THREE.MathUtils.clamp(py, minAboveAtmoY, maxInsideY);
    }
  }

  if (outVec) {
    return outVec.set(px, py, pz);
  }
  return new THREE.Vector3(px, py, pz);
}

export function getLunarCorridorCoords(
  decDeg: number,
  eclLatDeg?: number,
  manualDeltaY = 0,
  distanceAU?: number
): { r: number; y: number; s: number } {
  const safeDec = THREE.MathUtils.clamp(decDeg, -29.2, 29.2);
  const s = safeDec / LUNAR_MAX_STANDSTILL_DEC_DEG;
  const rGleason = R_EQUATOR_CIRCLE - (safeDec / 180) * R_EARTH_DISK;

  const distDelta =
    distanceAU !== undefined && Number.isFinite(distanceAU) && distanceAU > 0.0015
      ? THREE.MathUtils.clamp(distanceAU / MEAN_LUNAR_DISTANCE_AU - 1, -0.09, 0.09)
      : 0;

  const eclLatDeltaY =
    eclLatDeg !== undefined
      ? THREE.MathUtils.clamp(eclLatDeg, -5.5, 5.5) * 0.022
      : 0;

  const baseY = MOON_CORRIDOR_Y_MID + s * MOON_CORRIDOR_Y_SWING + eclLatDeltaY;
  return {
    r: rGleason,
    y: baseY * (1 + 0.55 * distDelta) + manualDeltaY,
    s: THREE.MathUtils.clamp(s, -1, 1),
  };
}

export function getLilithCorridorCoords(
  decDeg: number,
  manualDeltaY = 0
): { r: number; y: number; s: number } {
  const decRad = (THREE.MathUtils.clamp(decDeg, -OBLIQUITY_DEG, OBLIQUITY_DEG) * Math.PI) / 180;
  const s = THREE.MathUtils.clamp(Math.sin(decRad) / Math.sin(OBLIQUITY_RAD), -1, 1);
  return {
    r: LILITH_CORRIDOR_R,
    y: SUB_DISK_CORE_BASE_Y - s * LILITH_CORRIDOR_Y_SWING + manualDeltaY,
    s,
  };
}

export const R_OBSERVER_SPHERE = R_ZODIAC_DIAL_INNER;
export const R_HOROSCOPE_IN = R_ZODIAC_DIAL_INNER;
export const R_OBSERVER_ZODIAC_OUTER = 30.9;

export const PURPLE_ERGO_RC = R_EARTH_DISK * PHI;
export const PURPLE_ERGO_RTUBE = R_EARTH_DISK * PHI2;
export const PURPLE_ERGO_PINCH_Y = Math.sqrt(
  Math.max(0, PURPLE_ERGO_RTUBE * PURPLE_ERGO_RTUBE - PURPLE_ERGO_RC * PURPLE_ERGO_RC)
);

export const WHEELER_WIDE_TAN_36 = Math.tan((36 * Math.PI) / 180);
export const WHEELER_WIDE_WAIST_A = R_SPINDLE_THROAT;
export const WHEELER_WIDE_FLARE_B = WHEELER_WIDE_WAIST_A / WHEELER_WIDE_TAN_36;

export const WHEELER_PURPLE_CROWN_DOCK_Y = (() => {
  let lo = PURPLE_ERGO_PINCH_Y;
  let hi = PURPLE_ERGO_RTUBE;
  for (let i = 0; i < 64; i++) {
    const mid = 0.5 * (lo + hi);
    const rHyp =
      WHEELER_WIDE_WAIST_A *
      Math.sqrt(1 + (mid / WHEELER_WIDE_FLARE_B) * (mid / WHEELER_WIDE_FLARE_B));
    const rPurpCrest =
      PURPLE_ERGO_RC + Math.sqrt(Math.max(0, PURPLE_ERGO_RTUBE * PURPLE_ERGO_RTUBE - mid * mid));
    if (rHyp < rPurpCrest) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
})();

export const WHEELER_PURPLE_CROWN_DOCK_R =
  WHEELER_WIDE_WAIST_A *
  Math.sqrt(
    1 +
      (WHEELER_PURPLE_CROWN_DOCK_Y / WHEELER_WIDE_FLARE_B) *
        (WHEELER_PURPLE_CROWN_DOCK_Y / WHEELER_WIDE_FLARE_B)
  );

export const HOURGLASS_NECK_Y = PURPLE_ERGO_PINCH_Y;
export const HOURGLASS_APEX_Y = WHEELER_PURPLE_CROWN_DOCK_Y;
export const HOURGLASS_HORN_FLARE_EXP = 1.55;
export const MAX_OBSERVER_SHAFT_OFFSET_AT_NECK = 0;

export const SPINDLE_TORUS_MAJOR_R = PURPLE_ERGO_RC;
export const SPINDLE_TORUS_TUBE_R = PURPLE_ERGO_RTUBE;
export const SPINDLE_POLARIS_APEX_Y = PURPLE_ERGO_PINCH_Y;

export function getSpindleSliceCenterXZ(
  _yVal: number,
  _gpsHorizX = 0,
  _gpsHorizZ = 0,
  diskCenterX = 0,
  diskCenterZ = 0
): { x: number; z: number; shaftX: number; shaftZ: number } {
  return {
    x: diskCenterX,
    z: diskCenterZ,
    shaftX: diskCenterX,
    shaftZ: diskCenterZ,
  };
}

export function getSpindleTorusProfile(yVal: number): number {
  const absT = THREE.MathUtils.clamp(Math.abs(yVal) / HOURGLASS_NECK_Y, 0, 1);
  const yEff = absT * HOURGLASS_NECK_Y;
  const rTorus = Math.max(
    R_SPINDLE_THROAT,
    Math.sqrt(Math.max(0, SPINDLE_TORUS_TUBE_R * SPINDLE_TORUS_TUBE_R - yEff * yEff)) -
      SPINDLE_TORUS_MAJOR_R
  );
  return rTorus / R_SPINDLE_EQUATOR;
}

const SOLAR_DOME_BODIES = new Set(['Sun']);
const SUN_COMPANION_BODIES = new Set(['Mercury', 'Venus']);
const LUNAR_UPPER_DOME_BODIES = new Set(['Moon', 'Node']);
const LUNAR_LOWER_DOME_BODIES = new Set(['SouthNode']);
const LILITH_LOWER_DOME_BODIES = new Set(['Lilith', 'TrueLilith', 'Selena']);
const OUTER_CHALICE_DEC_BODIES = new Set([
  'Ceres',
  'Jupiter',
  'Saturn',
  'Chiron',
  'Uranus',
  'Neptune',
  'Pluto',
]);

export function isSunCompanionBody(id: string): boolean {
  return SUN_COMPANION_BODIES.has(id);
}

export function isLunarDomeBody(id: string): boolean {
  return LUNAR_UPPER_DOME_BODIES.has(id) || LUNAR_LOWER_DOME_BODIES.has(id);
}

export function isLilithDomeBody(id: string): boolean {
  return LILITH_LOWER_DOME_BODIES.has(id);
}

export function isSphereDomeBody(id: string): boolean {
  return (
    SOLAR_DOME_BODIES.has(id) ||
    LUNAR_UPPER_DOME_BODIES.has(id) ||
    LUNAR_LOWER_DOME_BODIES.has(id) ||
    LILITH_LOWER_DOME_BODIES.has(id)
  );
}

export function getDomeRadiusForBody(id: string): number {
  if (isLunarDomeBody(id)) return R_LUNAR_DOME;
  if (isLilithDomeBody(id)) return R_LILITH_DOME;
  return R_SPINDLE_EQUATOR;
}

export const SUN_EQUINOX_Y = SUN_CORRIDOR_Y_MID;
export const MOON_BASE_Y = MOON_CORRIDOR_Y_MID;
export const LILITH_BASE_Y = SUB_DISK_CORE_BASE_Y;
export const MARS_DEC_Y_SWING = 0.35;
export const OUTER_DEC_Y_SWING = 0.22;

export const STORAGE_KEY_HEIGHTS = 'celestial_3d_planet_heights_torus_v23';

export const DEFAULT_PLANET_HEIGHTS: Record<string, number> = {
  Lilith: LILITH_BASE_Y,
  TrueLilith: LILITH_BASE_Y,
  Selena: LILITH_BASE_Y,
  SouthNode: -MOON_BASE_Y,
  Fortuna: 0.0,
  Spirit: 0.0,
  Vertex: 0.0,
  Moon: MOON_BASE_Y,
  Node: MOON_BASE_Y,
  Sun: SUN_EQUINOX_Y,
  Mercury: SUN_EQUINOX_Y,
  Venus: SUN_EQUINOX_Y,
  Mars: 15.7,
  Ceres: HOURGLASS_NECK_Y,
  Jupiter: 18.75,
  Saturn: 19.7,
  Chiron: 20.5,
  Uranus: 21.1641,
  Neptune: 21.75,
  Pluto: 22.14,
};

export function getEffectivePlanetHeight(
  id: string,
  rawH: number,
  decVal = 0,
  eclLatVal?: number
): number {
  if (id === 'Sun') {
    const manualDelta = rawH - (DEFAULT_PLANET_HEIGHTS.Sun ?? SUN_EQUINOX_Y);
    return getSunCorridorCoords(decVal, manualDelta).y;
  }
  if (id === 'Mercury' || id === 'Venus') {
    const manualDelta = rawH - (DEFAULT_PLANET_HEIGHTS[id] ?? SUN_EQUINOX_Y);
    const compBase = getSunCorridorCoords(decVal, 0);
    const latOffset =
      eclLatVal !== undefined ? THREE.MathUtils.clamp(eclLatVal, -9, 9) * 0.015 : 0;
    const rawY = compBase.y + latOffset + manualDelta;
    if (Math.abs(manualDelta) <= 1.2) {
      const maxInsideY =
        getGreenTorusSurfaceY(compBase.r) - COMPANION_GREEN_CLEARANCE + Math.max(0, manualDelta);
      return THREE.MathUtils.clamp(rawY, 0.42 + Math.min(0, manualDelta), maxInsideY);
    }
    return rawY;
  }
  if (id === 'Moon') {
    const manualDelta = rawH - (DEFAULT_PLANET_HEIGHTS.Moon ?? MOON_BASE_Y);
    return getLunarCorridorCoords(decVal, eclLatVal, manualDelta).y;
  }
  if (id === 'Node') {
    const manualDelta = rawH - (DEFAULT_PLANET_HEIGHTS.Node ?? MOON_BASE_Y);
    return getLunarCorridorCoords(decVal, 0, manualDelta).y;
  }
  if (id === 'SouthNode') {
    const manualDelta = rawH - (DEFAULT_PLANET_HEIGHTS.SouthNode ?? -MOON_BASE_Y);
    const mirrorUpperY = getLunarCorridorCoords(-decVal, 0, 0).y;
    return -mirrorUpperY + manualDelta;
  }
  if (id === 'Lilith' || id === 'TrueLilith' || id === 'Selena') {
    const manualDelta = rawH - (DEFAULT_PLANET_HEIGHTS[id] ?? LILITH_BASE_Y);
    return getLilithCorridorCoords(decVal, manualDelta).y;
  }
  if (id === 'Mars' || OUTER_CHALICE_DEC_BODIES.has(id)) {
    return rawH;
  }
  return rawH;
}

export function evalUpperPurpleHyperbolaChaliceRadius(absY: number): number {
  const y = Math.abs(absY);
  if (y <= HOURGLASS_NECK_Y) {
    return Math.max(
      0.35,
      Math.sqrt(Math.max(0, PURPLE_ERGO_RTUBE * PURPLE_ERGO_RTUBE - y * y)) - PURPLE_ERGO_RC
    );
  }
  if (y <= PURPLE_ERGO_RTUBE) {
    return (
      PURPLE_ERGO_RC -
      Math.sqrt(Math.max(0, PURPLE_ERGO_RTUBE * PURPLE_ERGO_RTUBE - y * y))
    );
  }
  return (
    WHEELER_WIDE_WAIST_A *
    Math.sqrt(1 + (y / WHEELER_WIDE_FLARE_B) * (y / WHEELER_WIDE_FLARE_B))
  );
}

export function evalPurpleChaliceToHyperbolaArch(uNorm: number): { yAbs: number; r: number } {
  const u = THREE.MathUtils.clamp(uNorm, 0, 1);
  const betaPinch = Math.acos(-PURPLE_ERGO_RC / PURPLE_ERGO_RTUBE);
  const betaDock = Math.asin(Math.min(1, WHEELER_PURPLE_CROWN_DOCK_Y / PURPLE_ERGO_RTUBE));
  const beta = betaPinch + u * (betaDock - betaPinch);
  return {
    r: Math.max(0, PURPLE_ERGO_RC + PURPLE_ERGO_RTUBE * Math.cos(beta)),
    yAbs: PURPLE_ERGO_RTUBE * Math.sin(beta),
  };
}

export function getFunnelOrbitRadius(
  id: string,
  decVal = 0,
  effectiveY?: number,
  eclLatVal?: number
): number {
  const defaultRaw = DEFAULT_PLANET_HEIGHTS[id] ?? SUN_EQUINOX_Y;
  const y =
    effectiveY !== undefined
      ? effectiveY
      : getEffectivePlanetHeight(id, defaultRaw, decVal, eclLatVal);

  if (id === 'Mercury') return MERCURY_SUN_LOOP_RADIUS;
  if (id === 'Venus') return VENUS_SUN_LOOP_RADIUS;

  if (id === 'Sun') {
    return getSunCorridorCoords(decVal, 0).r;
  }
  if (id === 'Moon') {
    return getLunarCorridorCoords(decVal, eclLatVal, 0).r;
  }
  if (id === 'Node') {
    return getLunarCorridorCoords(decVal, 0, 0).r;
  }
  if (id === 'SouthNode') {
    return getLunarCorridorCoords(-decVal, 0, 0).r;
  }

  const absY = Math.abs(y);

  if (isLilithDomeBody(id)) {
    return getLilithCorridorCoords(decVal, 0).r;
  }

  if (id === 'Ceres' || Math.abs(absY - HOURGLASS_NECK_Y) < 0.05) {
    return R_SPINDLE_THROAT;
  }

  if (absY < HOURGLASS_NECK_Y) {
    return Math.max(
      0.35,
      Math.sqrt(Math.max(0, PURPLE_ERGO_RTUBE * PURPLE_ERGO_RTUBE - absY * absY)) - PURPLE_ERGO_RC
    );
  }

  return evalUpperPurpleHyperbolaChaliceRadius(absY);
}
