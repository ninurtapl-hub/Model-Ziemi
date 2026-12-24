/**
 * Moduł matematyki analitycznej i generatora przekrojów dla:
 * - Raportu 1: Geometria, fizyka i optyka gładkich trójdzielnych wnęk wrzecionowych
 * - Raportu 2: Trójdzielne opływowe wnęki wrzecionowe w czasoprzestrzeniach wirowych,
 *   polach magnetycznych i optyce transformacyjnej sfery obserwatora
 *
 * Zawiera dokładne równania Konstrukcji A (funkcja podparcia C∞),
 * Konstrukcji B (znormalizowane wygładzenie Log-Sum-Exp trzech wrzecion co 120°),
 * Konstrukcji C (6 płatów cyklid Dupina G¹ / pozaosiowa inwersja sferyczna),
 * jednoparametrowej rodziny trzech okręgów co 120° (η = R_c / d od 270° do 360° Reuleaux),
 * rzutu stereograficznego S² -> R² oraz przekroju Hopfa S³ -> R³ (w = 0).
 */

export const EPS_DEG = 23.44;
export const EPS_RAD = (EPS_DEG * Math.PI) / 180;
export const POLAR_THRESHOLD_DEG = 66.56;

export const SQRT2 = Math.SQRT2;
export const SQRT3 = Math.sqrt(3);
export const SQRT6 = Math.sqrt(6);

// Oś środka oktantu sferycznego 270° i baza płaszczyzny stereograficznej
export const PC: [number, number, number] = [1 / SQRT3, 1 / SQRT3, 1 / SQRT3];
export const UX: [number, number, number] = [2 / SQRT6, -1 / SQRT6, -1 / SQRT6];
export const UY: [number, number, number] = [0, 1 / SQRT2, -1 / SQRT2];

export const R_ST = SQRT3; // ~1,7321
export const D_ST = SQRT2; // ~1,4142
export const D_CENTER_TRIANGLE = SQRT6; // d = sqrt(3) * D_ST ~2,4495
export const VERTEX_RADIUS_ST = (SQRT6 - SQRT2) / 2; // ~0,5176
export const OCTANT_SYMMETRIC_PHI_DEG = (Math.asin(1 / Math.sqrt(3)) * 180) / Math.PI; // ~35,2644°

// Parametry rozwłóknienia Hopfa S³ -> R³ (przekrój w = 0)
export const HOPF_R1 = Math.sqrt((1 - 1 / SQRT3) / 2); // ~0,459701
export const HOPF_R2 = Math.sqrt((1 + 1 / SQRT3) / 2); // ~0,888074
export const HOPF_R_FIB = 1 / HOPF_R1; // ~2,175328
export const HOPF_CORE_MIN = 0.155096;
export const HOPF_CORE_MAX = 0.243476;

export const CHART1_PHI_PRESETS = [0, 23.44, 35, 66.56, 90] as const;
export const CHART2_PHI_PRESETS = [0, 15, 23.44, 45, 66.56, 80, 90] as const;

// ----------------------------------------------------------------------------
// KONFIGURACJA BAZOWA BRYŁY 3D (SEKCJA 2 RAPORTU 2 + JSON GENERATORA 3D)
// ----------------------------------------------------------------------------
export const TORUS_BASE_SPEC = {
  R_major: 0.8,
  r_minor: 1.8,
  r_spindle_equator: 1.0,
  r_outer_equator: 2.6,
  z_poles_single: Math.sqrt(1.8 * 1.8 - 0.8 * 0.8), // ~1.6124515
} as const;

export const CONSTRUCTION_A_SPEC = {
  harmonic_m: 3,
  kappa_inner: 0.1,
  kappa_outer: 0.06,
  kappa_convexity_limit: 0.125,
  constant_caliper_width: 2.0,
  presets: [
    {
      id: '0deg',
      label: '0° (naroże po prawej)',
      rot_deg: 0,
      kappa: 0.1,
      helical_twist_tau: 0.0,
      slice_x_pos: 1.1,
      slice_x_neg: -0.9,
    },
    {
      id: '30deg',
      label: '30° (przejście symetryczne)',
      rot_deg: 30,
      kappa: 0.1,
      helical_twist_tau: 0.0,
      slice_x_pos: 0.9616,
      slice_x_neg: -0.9616,
    },
    {
      id: '60deg',
      label: '60° (zamiana lewo–prawo)',
      rot_deg: 60,
      kappa: 0.1,
      helical_twist_tau: 0.0,
      slice_x_pos: 0.9,
      slice_x_neg: -1.1,
    },
    {
      id: 'helix',
      label: 'Helisa S-kształtna (τ = 0,90)',
      rot_deg: 0,
      kappa: 0.1,
      helical_twist_tau: 0.9,
      slice_x_pos: 1.1,
      slice_x_neg: -0.9,
    },
  ] as const,
};

export const CONSTRUCTION_B_SPEC = {
  azimuths_deg: [0, 120, 240] as const,
  eccentricity_e: (TORUS_BASE_SPEC.r_minor - TORUS_BASE_SPEC.R_major) / SQRT3, // 1/sqrt(3) ~0.577350
  smoothing_beta: 12.0,
  z_poles_intersection: Math.sqrt(
    TORUS_BASE_SPEC.r_minor * TORUS_BASE_SPEC.r_minor -
      Math.pow(
        TORUS_BASE_SPEC.R_major + (TORUS_BASE_SPEC.r_minor - TORUS_BASE_SPEC.R_major) / SQRT3,
        2
      )
  ), // ~1.15884
  equatorial_radii_every_30_deg: [
    0.6162, 0.5501, 0.514, 0.5501, 0.6162, 0.5501, 0.514, 0.5501, 0.6162, 0.5501, 0.514, 0.5501,
  ] as const,
  caliper_width_x: 1.1301,
} as const;

export const CONSTRUCTION_C_SPEC = {
  triangle_side_d: 1.4,
  corner_fillet_delta: 0.3,
  wide_patch_radius: 1.7,
  narrow_patch_radius: 0.3,
  constant_caliper_width: 2.0,
} as const;

export const ANIMATION_1_C3_FRAMES_DEG = [0, 30, 60, 90, 120] as const;

export const ETA_FAMILY_PRESETS = [
  {
    eta: 1 / SQRT2,
    label: 'Oktant 270° (0,7071)',
    shortLabel: '0,7071 · 270°',
    desc: 'Dokładny rzut stereograficzny oktantu trzech prostopadłych kół wielkich (90° + 90° + 90° = 270°)',
  },
  {
    eta: 0.85,
    label: 'η = 0,85 (pośredni)',
    shortLabel: '0,85 · 322,8°',
    desc: 'Rozszerzająca się soczewka trójkątna o kątach wewnętrznych 107,60° i sumie 322,81°',
  },
  {
    eta: 1.0,
    label: 'Reuleaux 360° (1,0000)',
    shortLabel: '1,00 · Reuleaux',
    desc: 'Klasyczny trójkąt Reuleaux (wierzchołki trafiają dokładnie w O₁, O₂, O₃; 3 × 120° = 360°)',
  },
  {
    eta: 1.2,
    label: 'η = 1,20 (392,25°)',
    shortLabel: '1,20 · 392,3°',
    desc: 'Rozwartokątna soczewka trójdzielna z trzech przenikających się kół (3 × 130,75° = 392,25°)',
  },
  {
    eta: 1.5,
    label: 'η = 1,50 (423,17°)',
    shortLabel: '1,50 · 423,2°',
    desc: 'Silnie zaokrąglony rdzeń trójdzielny zbliżony do obrysu rdzenia wiru kwadrupolowego (423,17°)',
  },
  {
    eta: 2.0,
    label: 'η = 2,00 (453,13°)',
    shortLabel: '2,00 · 453,1°',
    desc: 'Wygładzony obrys (>360°) o kątach wierzchołkowych 151,04° i sumie 453,13°',
  },
] as const;

// Zachowana stała referencyjna ze specyfikacji Plotly JSON (Sekcja 3)
export const FOURTH_CIRCLE_SEC3 = {
  centerU: -SQRT2 / 2, // ~ -0.707107
  centerV: -3.1,
  radius: Math.sqrt(1 + 0.5 + 3.1 * 3.1), // sqrt(11.11) ~ 3.333167
} as const;

export type Vec3 = [number, number, number];
export type Point2D = { x: number; y: number };

export function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function norm3(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

export function formatPl(val: number, digits = 2): string {
  if (!Number.isFinite(val)) return '0';
  const rounded = Math.abs(val) < 0.5 * Math.pow(10, -digits) ? 0 : val;
  return rounded.toFixed(digits).replace('.', ',');
}

export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function projectS2ToR2(p: Vec3): { u: number; v: number; denom: number } | null {
  const denom = 1 + dot3(p, PC);
  if (denom <= 0.025) return null;
  return {
    u: dot3(p, UX) / denom,
    v: dot3(p, UY) / denom,
    denom,
  };
}

export function evalCyclidInnerOuter(psi: number): { rIn: number; rOut: number } {
  const s = Math.sin(psi);
  const rootTerm = Math.sqrt(2 * s * s + 1);
  const sMinus = 2 * (SQRT2 * s - rootTerm);
  const sPlus = 2 * (SQRT2 * s + rootTerm);
  const rIn = 0.5 * (sMinus + Math.sqrt(sMinus * sMinus + 4));
  const rOut = 0.5 * (sPlus + Math.sqrt(sPlus * sPlus + 4));
  return { rIn, rOut };
}

export function rotate2D(x: number, y: number, angleRad: number): Point2D {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return {
    x: x * c - y * s,
    y: x * s + y * c,
  };
}

// ----------------------------------------------------------------------------
// FUNKCJE PRZEKROJÓW BRYŁY 3D (KONSTRUKCJE A, B, C)
// ----------------------------------------------------------------------------

function evalSupportShapePoint(
  theta: number,
  rotRad: number,
  amp3: number,
  amp5 = 0,
  phase5Rad = Math.PI / 4
): Point2D {
  const thRot = theta - rotRad;
  const h = 1 + amp3 * Math.cos(3 * thRot) + amp5 * Math.cos(5 * thRot - phase5Rad);
  const dh = -3 * amp3 * Math.sin(3 * thRot) - 5 * amp5 * Math.sin(5 * thRot - phase5Rad);
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return {
    x: h * c - dh * s,
    y: h * s + dh * c,
  };
}

/**
 * Rozwiązuje bisekcją dokładne przecięcia obwiedni funkcji podparcia z płaszczyzną y = 0.
 * Dzięki temu dla 30° i κ = 0,10 zwraca dokładnie ±0,9616 zamiast błędnego 1,000.
 */
function solveSupportSliceOnYZero(
  rotRad: number,
  amp3: number,
  amp5 = 0,
  phase5Rad = Math.PI / 4
): { xPos: number; xNeg: number } {
  const bisectTheta = (aStart: number, bStart: number): number => {
    let a = aStart;
    let b = bStart;
    let fa = evalSupportShapePoint(a, rotRad, amp3, amp5, phase5Rad).y;
    for (let iter = 0; iter < 32; iter++) {
      const m = 0.5 * (a + b);
      const fm = evalSupportShapePoint(m, rotRad, amp3, amp5, phase5Rad).y;
      if (Math.abs(fm) < 1e-11) return m;
      if ((fa <= 0 && fm <= 0) || (fa >= 0 && fm >= 0)) {
        a = m;
        fa = fm;
      } else {
        b = m;
      }
    }
    return 0.5 * (a + b);
  };

  const thPos = bisectTheta(-0.85, 0.85);
  const thNeg = bisectTheta(Math.PI - 0.85, Math.PI + 0.85);
  return {
    xPos: evalSupportShapePoint(thPos, rotRad, amp3, amp5, phase5Rad).x,
    xNeg: evalSupportShapePoint(thNeg, rotRad, amp3, amp5, phase5Rad).x,
  };
}

/**
 * Rozwiązuje poziom Log-Sum-Exp Konstrukcji B wzdłuż kierunku φ na wysokości z:
 * F_β(x, y, z) = (1/β) * ln((1/3) * sum_{k=0..2} exp(β * (ρ_k - r_sp(z)))) = 0
 */
function solveLogSumExpRadius(
  phiRad: number,
  rotRad: number,
  rTarget: number,
  beta: number,
  eEcc: number
): number {
  const cosPhi = Math.cos(phiRad);
  const sinPhi = Math.sin(phiRad);
  const cx = [
    eEcc * Math.cos(rotRad),
    eEcc * Math.cos(rotRad + (2 * Math.PI) / 3),
    eEcc * Math.cos(rotRad + (4 * Math.PI) / 3),
  ];
  const cy = [
    eEcc * Math.sin(rotRad),
    eEcc * Math.sin(rotRad + (2 * Math.PI) / 3),
    eEcc * Math.sin(rotRad + (4 * Math.PI) / 3),
  ];

  const evalLse = (r: number): number => {
    const px = r * cosPhi;
    const py = r * sinPhi;
    const vals = [
      Math.hypot(px - cx[0], py - cy[0]) - rTarget,
      Math.hypot(px - cx[1], py - cy[1]) - rTarget,
      Math.hypot(px - cx[2], py - cy[2]) - rTarget,
    ];
    const m = Math.max(vals[0], vals[1], vals[2]);
    const sumExp =
      Math.exp(beta * (vals[0] - m)) +
      Math.exp(beta * (vals[1] - m)) +
      Math.exp(beta * (vals[2] - m));
    return m + Math.log(sumExp / 3) / beta;
  };

  if (rTarget <= eEcc + 1e-5 && evalLse(0) >= 0) return 0;

  let lo = 0;
  let hi = rTarget + eEcc + 0.5;
  for (let i = 0; i < 32; i++) {
    const mid = 0.5 * (lo + hi);
    if (evalLse(mid) > 0) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * Zwraca dokładną krzywą 6-łukową Konstrukcji C (suma Minkowskiego trójkąta Reuleaux + koło δ).
 */
function sampleSixArcReuleaux(
  rotRad: number,
  dSide: number,
  delta: number,
  samplesPerArc = 18
): Point2D[] {
  const aVert = dSide / SQRT3;
  const pts: Point2D[] = [];
  for (let k = 0; k < 3; k++) {
    const thK = rotRad + (k * 2 * Math.PI) / 3;
    const thOpp = rotRad + (((k + 2) % 3) * 2 * Math.PI) / 3;
    const vx = aVert * Math.cos(thK);
    const vy = aVert * Math.sin(thK);
    const ox = aVert * Math.cos(thOpp);
    const oy = aVert * Math.sin(thOpp);

    // Wąski łuk narożny o promieniu δ
    const start1 = thK - Math.PI / 6;
    const end1 = thK + Math.PI / 6;
    for (let i = 0; i < samplesPerArc; i++) {
      const ang = start1 + (i / samplesPerArc) * (end1 - start1);
      pts.push({
        x: vx + delta * Math.cos(ang),
        y: vy + delta * Math.sin(ang),
      });
    }

    // Szeroki łuk boczny o promieniu d + δ (środek w przeciwległym narożu)
    const start2 = thK + Math.PI / 6;
    const end2 = thK + Math.PI / 2;
    const rWide = dSide + delta;
    for (let i = 0; i < samplesPerArc; i++) {
      const ang = start2 + (i / samplesPerArc) * (end2 - start2);
      pts.push({
        x: ox + rWide * Math.cos(ang),
        y: oy + rWide * Math.sin(ang),
      });
    }
  }
  return pts;
}

export interface SolidCrossSectionResult {
  topInner: Point2D[];
  topOuter: Point2D[];
  topComponentCircles: Point2D[][];
  sideSpindle: Point2D[];
  sideCenterline: Point2D[];
  sideRightLobe: Point2D[];
  sideLeftLobe: Point2D[];
  caliperLeftX: number;
  caliperRightX: number;
  caliperWidth: number;
  slicePosEqX: number;
  sliceNegEqX: number;
  poleZ: number;
}

export interface SolidCrossSectionParams {
  construction: 'A' | 'B' | 'C';
  phaseDeg: number;
  kappa: number;
  helicalTwist: number;
  betaLse: number;
  rotorHarmonic5?: number;
  pearAsymmetry3?: number;
}

export function computeSolidCrossSection(
  params: SolidCrossSectionParams
): SolidCrossSectionResult {
  const {
    construction,
    phaseDeg,
    kappa,
    helicalTwist,
    betaLse,
    rotorHarmonic5 = 0,
    pearAsymmetry3 = 0,
  } = params;

  const R0 = TORUS_BASE_SPEC.R_major; // 0.8
  const r0 = TORUS_BASE_SPEC.r_minor; // 1.8
  const H = TORUS_BASE_SPEC.z_poles_single; // ~1.61245
  const rInEq = TORUS_BASE_SPEC.r_spindle_equator; // 1.0
  const rOutEq = TORUS_BASE_SPEC.r_outer_equator; // 2.6
  const rotRad = degToRad(phaseDeg);
  const kappaOut = Math.min(0.115, kappa * 0.6); // przy kappa=0,10 dokładnie 0,06

  if (construction === 'A') {
    const topInner: Point2D[] = [];
    const topOuter: Point2D[] = [];
    const steps = 160;
    for (let i = 0; i <= steps; i++) {
      const th = (i / steps) * Math.PI * 2;
      const pIn = evalSupportShapePoint(th, rotRad, kappa, rotorHarmonic5);
      const pOut = evalSupportShapePoint(th, rotRad, kappaOut, -0.5 * rotorHarmonic5);
      topInner.push({ x: rInEq * pIn.x, y: rInEq * pIn.y });
      topOuter.push({ x: rOutEq * pOut.x, y: rOutEq * pOut.y });
    }

    const eqCaliperR = evalSupportShapePoint(0, rotRad, kappa, rotorHarmonic5).x * rInEq;
    const eqCaliperL = evalSupportShapePoint(Math.PI, rotRad, kappa, rotorHarmonic5).x * rInEq;
    const caliperRightX = Math.max(...topInner.map((p) => p.x));
    const caliperLeftX = Math.min(...topInner.map((p) => p.x));

    // Przekrój boczny XZ (y = 0) przez dokładną bisekcję płaszczyzny y = 0
    const zSteps = 96;
    const rightCurve: Point2D[] = [];
    const leftCurve: Point2D[] = [];
    const sideCenterline: Point2D[] = [];

    for (let i = 0; i <= zSteps; i++) {
      const z = -H + (i / zSteps) * 2 * H;
      const zNorm = z / H;
      const rSpBase = Math.max(0, Math.sqrt(Math.max(0, r0 * r0 - z * z)) - R0);
      const rSp = rSpBase * Math.max(0.25, 1 + pearAsymmetry3 * zNorm);
      const localRot = rotRad + helicalTwist * z;
      const { xPos, xNeg } = solveSupportSliceOnYZero(localRot, kappa, rotorHarmonic5);
      const xr = rSp * xPos;
      const xl = rSp * xNeg;
      rightCurve.push({ x: xr, y: z });
      leftCurve.push({ x: xl, y: z });
      sideCenterline.push({ x: 0.5 * (xr + xl), y: z });
    }

    const sideSpindle = [...rightCurve, ...leftCurve.slice().reverse()];

    // Otaczające płaty toroidalne w przekroju bocznym XZ (y = 0)
    const sliceOutEq = solveSupportSliceOnYZero(rotRad, kappaOut, -0.5 * rotorHarmonic5);
    const scaleOutR = sliceOutEq.xPos;
    const scaleOutL = Math.abs(sliceOutEq.xNeg);
    const sideRightLobe: Point2D[] = [];
    const sideLeftLobe: Point2D[] = [];
    for (let i = 0; i <= 72; i++) {
      const u = (i / 72) * Math.PI * 2;
      const zLobe = r0 * Math.sin(u);
      const baseX = R0 + r0 * Math.cos(u);
      sideRightLobe.push({ x: baseX * scaleOutR, y: zLobe });
      sideLeftLobe.push({ x: -baseX * scaleOutL, y: zLobe });
    }

    const sliceEq = solveSupportSliceOnYZero(rotRad, kappa, rotorHarmonic5);
    return {
      topInner,
      topOuter,
      topComponentCircles: [],
      sideSpindle,
      sideCenterline,
      sideRightLobe,
      sideLeftLobe,
      caliperLeftX: Math.min(caliperLeftX, eqCaliperL),
      caliperRightX: Math.max(caliperRightX, eqCaliperR),
      caliperWidth: caliperRightX - caliperLeftX,
      slicePosEqX: rInEq * sliceEq.xPos,
      sliceNegEqX: rInEq * sliceEq.xNeg,
      poleZ: H,
    };
  }

  if (construction === 'B') {
    const eEcc = CONSTRUCTION_B_SPEC.eccentricity_e;
    const poleZ = CONSTRUCTION_B_SPEC.z_poles_intersection;
    const topInner: Point2D[] = [];
    const topOuter: Point2D[] = [];
    const topComponentCircles: Point2D[][] = [[], [], []];
    const steps = 144;

    for (let i = 0; i <= steps; i++) {
      const phi = (i / steps) * Math.PI * 2;
      const rVal = solveLogSumExpRadius(phi, rotRad, rInEq, betaLse, eEcc);
      topInner.push({ x: rVal * Math.cos(phi), y: rVal * Math.sin(phi) });

      // Zewnętrzna obwiednia trzech przesuniętych torusów (promień rOutEq)
      const rOut = Math.min(
        solveLogSumExpRadius(phi, rotRad, rOutEq, betaLse, eEcc),
        rOutEq + eEcc
      );
      topOuter.push({ x: rOut * Math.cos(phi), y: rOut * Math.sin(phi) });

      for (let k = 0; k < 3; k++) {
        const ak = rotRad + (k * 2 * Math.PI) / 3;
        topComponentCircles[k].push({
          x: eEcc * Math.cos(ak) + rInEq * Math.cos(phi),
          y: eEcc * Math.sin(ak) + rInEq * Math.sin(phi),
        });
      }
    }

    const caliperRightX = Math.max(...topInner.map((p) => p.x));
    const caliperLeftX = Math.min(...topInner.map((p) => p.x));

    // Przekrój boczny XZ (y = 0)
    const zSteps = 84;
    const rightCurve: Point2D[] = [];
    const leftCurve: Point2D[] = [];
    const sideCenterline: Point2D[] = [];

    for (let i = 0; i <= zSteps; i++) {
      const z = -poleZ + (i / zSteps) * 2 * poleZ;
      const rSpZ = Math.max(0, Math.sqrt(Math.max(0, r0 * r0 - z * z)) - R0);
      const localRot = rotRad + helicalTwist * z;
      const xr = solveLogSumExpRadius(0, localRot, rSpZ, betaLse, eEcc);
      const xl = -solveLogSumExpRadius(Math.PI, localRot, rSpZ, betaLse, eEcc);
      rightCurve.push({ x: xr, y: z });
      leftCurve.push({ x: xl, y: z });
      sideCenterline.push({ x: 0.5 * (xr + xl), y: z });
    }

    const sideSpindle = [...rightCurve, ...leftCurve.slice().reverse()];

    const sideRightLobe: Point2D[] = [];
    const sideLeftLobe: Point2D[] = [];
    const eqR = solveLogSumExpRadius(0, rotRad, rInEq, betaLse, eEcc);
    const eqL = solveLogSumExpRadius(Math.PI, rotRad, rInEq, betaLse, eEcc);
    for (let i = 0; i <= 72; i++) {
      const u = (i / 72) * Math.PI * 2;
      const zLobe = r0 * Math.sin(u);
      const xBase = R0 + r0 * Math.cos(u);
      sideRightLobe.push({ x: xBase + eEcc * Math.cos(rotRad) * 0.45, y: zLobe });
      sideLeftLobe.push({ x: -(xBase + eEcc * Math.cos(rotRad + Math.PI) * 0.45), y: zLobe });
    }

    return {
      topInner,
      topOuter,
      topComponentCircles,
      sideSpindle,
      sideCenterline,
      sideRightLobe,
      sideLeftLobe,
      caliperLeftX,
      caliperRightX,
      caliperWidth: caliperRightX - caliperLeftX,
      slicePosEqX: eqR,
      sliceNegEqX: -eqL,
      poleZ,
    };
  }

  // Konstrukcja C: sklejenie 6 płatów wrzecionowych cyklid Dupina klasy G¹ (sześciołukowy trójkąt Reuleaux)
  const dSide = CONSTRUCTION_C_SPEC.triangle_side_d; // 1.40
  const delta = CONSTRUCTION_C_SPEC.corner_fillet_delta; // 0.30
  const topInner = sampleSixArcReuleaux(rotRad, dSide, delta, 20);
  const topOuter = sampleSixArcReuleaux(rotRad, dSide * 1.15, 0.99, 20);

  const caliperRightX = Math.max(...topInner.map((p) => p.x));
  const caliperLeftX = Math.min(...topInner.map((p) => p.x));

  // Wyznacz dokładne przecięcia brzegu 6-łukowego z osią y = 0 do przekroju bocznego XZ
  const findRayXOnYZero = (signDir: 1 | -1, rot: number): number => {
    const poly = sampleSixArcReuleaux(rot, dSide, delta, 24);
    let bestAbsX = 0;
    for (let i = 0; i < poly.length; i++) {
      const p1 = poly[i];
      const p2 = poly[(i + 1) % poly.length];
      if ((p1.y <= 0 && p2.y >= 0) || (p1.y >= 0 && p2.y <= 0)) {
        const dy = p2.y - p1.y;
        const t = Math.abs(dy) < 1e-9 ? 0.5 : -p1.y / dy;
        const xCross = p1.x + t * (p2.x - p1.x);
        if (signDir > 0 && xCross > 0 && xCross > bestAbsX) bestAbsX = xCross;
        if (signDir < 0 && xCross < 0 && -xCross > bestAbsX) bestAbsX = -xCross;
      }
    }
    return signDir * bestAbsX;
  };

  // Przekrój południkowy z dokładnymi łukami kołowymi cyklid Dupina przez (0, ±H) i (x0, 0)
  const zSteps = 84;
  const rightCurve: Point2D[] = [];
  const leftCurve: Point2D[] = [];
  const sideCenterline: Point2D[] = [];
  const eqPosX0 = findRayXOnYZero(1, rotRad);
  const eqNegX0 = findRayXOnYZero(-1, rotRad);

  const evalCircularMeridianX = (z: number, x0Abs: number): number => {
    const cx = (x0Abs * x0Abs - H * H) / (2 * Math.max(0.2, x0Abs));
    const R = x0Abs - cx;
    return Math.max(0, cx + Math.sqrt(Math.max(0, R * R - z * z)));
  };

  for (let i = 0; i <= zSteps; i++) {
    const z = -H + (i / zSteps) * 2 * H;
    const zNorm = z / H;
    const localRot = rotRad + helicalTwist * z;
    const localPos = helicalTwist !== 0 ? findRayXOnYZero(1, localRot) : eqPosX0;
    const localNeg = helicalTwist !== 0 ? findRayXOnYZero(-1, localRot) : eqNegX0;
    const scalePear = Math.max(0.25, 1 + pearAsymmetry3 * zNorm);
    const xr = evalCircularMeridianX(z, Math.abs(localPos)) * scalePear;
    const xl = -evalCircularMeridianX(z, Math.abs(localNeg)) * scalePear;
    rightCurve.push({ x: xr, y: z });
    leftCurve.push({ x: xl, y: z });
    sideCenterline.push({ x: 0.5 * (xr + xl), y: z });
  }

  const sideSpindle = [...rightCurve, ...leftCurve.slice().reverse()];

  const sideRightLobe: Point2D[] = [];
  const sideLeftLobe: Point2D[] = [];
  for (let i = 0; i <= 72; i++) {
    const u = (i / 72) * Math.PI * 2;
    const zLobe = r0 * Math.sin(u);
    const xBase = R0 + r0 * Math.cos(u);
    sideRightLobe.push({ x: xBase * Math.max(0.85, eqPosX0), y: zLobe });
    sideLeftLobe.push({ x: -xBase * Math.max(0.85, Math.abs(eqNegX0)), y: zLobe });
  }

  return {
    topInner,
    topOuter,
    topComponentCircles: [],
    sideSpindle,
    sideCenterline,
    sideRightLobe,
    sideLeftLobe,
    caliperLeftX,
    caliperRightX,
    caliperWidth: caliperRightX - caliperLeftX,
    slicePosEqX: eqPosX0,
    sliceNegEqX: eqNegX0,
    poleZ: H,
  };
}

// ----------------------------------------------------------------------------
// JEDNOPARAMETROWA RODZINA 3 MIMOŚRODOWYCH OKRĘGÓW CO 120° (η = R_c / d)
// Zgodna ze stronami 15–17 Raportu 2 + klatkami Reuleaux
// ----------------------------------------------------------------------------

export interface ConformalBaseCircle {
  id: 'O1' | 'O2' | 'O3';
  shortName: string;
  symbol: string;
  label: string;
  azimuthDeg: number;
  cx: number;
  cy: number;
  r: number;
  color: string;
  strokeHex: string;
}

export interface FourthCircleNodalPoint {
  key: string;
  circleId: 'O1' | 'O2' | 'O3';
  u: number;
  v: number;
  color: string;
}

export interface FourthCircleProjection {
  phiDeg: number;
  thetaDeg: number;
  cx: number;
  cy: number;
  r: number;
  nz: number;
  nu: number;
  nv: number;
  isLineDegenerate: boolean;
  nodes: FourthCircleNodalPoint[];
}

export interface EtaFamilyState {
  eta: number;
  circleRadiusRc: number;
  vertexRadiusUv: number;
  vertexRatioOverE: number;
  cornerAngleDeg: number;
  angleSumDeg: number;
  baseCircles: ConformalBaseCircle[];
  familyCircles: ConformalBaseCircle[];
  octant270Points: Point2D[];
  octantRightAngles: Array<[Point2D, Point2D, Point2D]>;
  intersectionPoints: Point2D[];
  vertices: Array<{ id: string; x: number; y: number }>;
  fourthCircle: FourthCircleProjection;
}

export function computeConformalOctantFourthCircle(
  phiDeg = OCTANT_SYMMETRIC_PHI_DEG,
  thetaDeg = 25
): FourthCircleProjection {
  const phi = degToRad(phiDeg);
  const th = degToRad(thetaDeg);
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const cosTh = Math.cos(th);
  const sinTh = Math.sin(th);

  // Str. 15 Raportu 2: triada obserwatora (H, M, PV) na S²
  const nH: Vec3 = [cosPhi * cosTh, cosPhi * sinTh, sinPhi];
  const nM: Vec3 = [-sinTh, cosTh, 0];
  const nPV: Vec3 = [-sinPhi * cosTh, -sinPhi * sinTh, cosPhi];
  const nEps: Vec3 = [0, -Math.sin(EPS_RAD), Math.cos(EPS_RAD)];

  // Str. 16 Raportu 2: baza stereograficzna wycentrowana na środku oktantu e'_3
  const e3: Vec3 = [
    (nH[0] + nM[0] + nPV[0]) / SQRT3,
    (nH[1] + nM[1] + nPV[1]) / SQRT3,
    (nH[2] + nM[2] + nPV[2]) / SQRT3,
  ];
  const e1: Vec3 = [
    (2 * nH[0] - nM[0] - nPV[0]) / SQRT6,
    (2 * nH[1] - nM[1] - nPV[1]) / SQRT6,
    (2 * nH[2] - nM[2] - nPV[2]) / SQRT6,
  ];
  const e2: Vec3 = [
    (nM[0] - nPV[0]) / SQRT2,
    (nM[1] - nPV[1]) / SQRT2,
    (nM[2] - nPV[2]) / SQRT2,
  ];

  const nu = dot3(nEps, e1);
  const nv = dot3(nEps, e2);
  const nz = dot3(nEps, e3);
  const isLineDegenerate = Math.abs(nz) < 2e-3;
  const cx = isLineDegenerate ? 0 : nu / nz;
  const cy = isLineDegenerate ? 0 : nv / nz;
  const r = isLineDegenerate ? Infinity : 1 / Math.abs(nz);

  const triadMeta: Array<{ circleId: 'O1' | 'O2' | 'O3'; normal: Vec3; color: string }> = [
    { circleId: 'O1', normal: nH, color: '#3b82f6' },
    { circleId: 'O2', normal: nM, color: '#ec4899' },
    { circleId: 'O3', normal: nPV, color: '#f97316' },
  ];

  const nodes: FourthCircleNodalPoint[] = [];
  for (const item of triadMeta) {
    const v = cross3(item.normal, nEps);
    const len = norm3(v);
    if (len < 1e-6) continue;
    for (const sign of [1, -1] as const) {
      const p: Vec3 = [(v[0] * sign) / len, (v[1] * sign) / len, (v[2] * sign) / len];
      const denom = 1 + dot3(p, e3);
      if (denom <= 0.02) continue;
      nodes.push({
        key: `${item.circleId}-${sign > 0 ? 'p' : 'm'}`,
        circleId: item.circleId,
        u: dot3(p, e1) / denom,
        v: dot3(p, e2) / denom,
        color: item.color,
      });
    }
  }

  return {
    phiDeg,
    thetaDeg,
    cx,
    cy,
    r,
    nz,
    nu,
    nv,
    isLineDegenerate,
    nodes,
  };
}

export function evalEtaAngleSumDeg(eta: number): { cornerDeg: number; sumDeg: number } {
  const arg = Math.min(0.999999, Math.max(0, 1 / (2 * Math.max(0.501, eta))));
  const cornerDeg = 180 - 2 * radToDeg(Math.asin(arg));
  return { cornerDeg, sumDeg: 3 * cornerDeg };
}

function buildThreeCircleIntersection(etaVal: number, samplesPerArc = 36): Point2D[] {
  const eta = Math.max(0.58, Math.min(2.1, etaVal));
  const rc = eta * D_CENTER_TRIANGLE;
  const uv = Math.max(0, Math.sqrt(Math.max(0, 6 * eta * eta - 1.5)) - SQRT2 / 2);

  const c2x = D_ST * Math.cos((4 * Math.PI) / 3);
  const c2y = D_ST * Math.sin((4 * Math.PI) / 3);
  const thStart = Math.atan2(0 - c2y, uv - c2x);
  const v1x = uv * Math.cos((2 * Math.PI) / 3);
  const v1y = uv * Math.sin((2 * Math.PI) / 3);
  const thEnd = Math.atan2(v1y - c2y, v1x - c2x);
  let dTh = thEnd - thStart;
  while (dTh < 0) dTh += Math.PI * 2;
  while (dTh > Math.PI * 2) dTh -= Math.PI * 2;

  const pts: Point2D[] = [];
  for (let k = 0; k < 3; k++) {
    const rot = (k * 2 * Math.PI) / 3;
    for (let i = 0; i < samplesPerArc; i++) {
      const ang = thStart + (i / samplesPerArc) * dTh;
      const px = c2x + rc * Math.cos(ang);
      const py = c2y + rc * Math.sin(ang);
      pts.push(rotate2D(px, py, rot));
    }
  }
  return pts;
}

export function computeEtaFamilyState(
  etaRaw: number,
  phiDeg = OCTANT_SYMMETRIC_PHI_DEG,
  thetaDeg = 25
): EtaFamilyState {
  const eta = Math.max(0.58, Math.min(2.05, etaRaw));
  const rc = eta * D_CENTER_TRIANGLE;
  const uv = Math.max(0, Math.sqrt(Math.max(0, 6 * eta * eta - 1.5)) - SQRT2 / 2);
  const { cornerDeg, sumDeg } = evalEtaAngleSumDeg(eta);

  const meta: Array<{
    id: 'O1' | 'O2' | 'O3';
    shortName: string;
    symbol: string;
    label: string;
    azimuthDeg: number;
    color: string;
    strokeHex: string;
  }> = [
    {
      id: 'O1',
      shortName: 'Horyzont',
      symbol: 'O₁',
      label: 'O₁ · Okrąg Horyzontu (0°)',
      azimuthDeg: 0,
      color: '#3b82f6',
      strokeHex: '#3b82f6',
    },
    {
      id: 'O2',
      shortName: 'Południk',
      symbol: 'O₂',
      label: 'O₂ · Okrąg Południka (120°)',
      azimuthDeg: 120,
      color: '#ec4899',
      strokeHex: '#ec4899',
    },
    {
      id: 'O3',
      shortName: 'I wertykał',
      symbol: 'O₃',
      label: 'O₃ · Pierwszy Wertykał (240°)',
      azimuthDeg: 240,
      color: '#f97316',
      strokeHex: '#f97316',
    },
  ];

  const baseCircles: ConformalBaseCircle[] = meta.map((m) => {
    const az = degToRad(m.azimuthDeg);
    return {
      ...m,
      cx: D_ST * Math.cos(az),
      cy: D_ST * Math.sin(az),
      r: R_ST,
    };
  });

  const familyCircles: ConformalBaseCircle[] = baseCircles.map((c) => ({
    ...c,
    r: rc,
  }));

  const octant270Points = buildThreeCircleIntersection(1 / SQRT2, 32);
  const intersectionPoints = buildThreeCircleIntersection(eta, 36);

  // Trzy znaczniki kąta prostego 90° wewnątrz wierzchołków bazowego oktantu 270°
  const sMark = 0.095;
  const v0x = VERTEX_RADIUS_ST;
  const v0y = 0;
  const tUp: Point2D = { x: -1 / SQRT2, y: 1 / SQRT2 };
  const tDown: Point2D = { x: -1 / SQRT2, y: -1 / SQRT2 };
  const p1Base: Point2D = { x: v0x + sMark * tUp.x, y: v0y + sMark * tUp.y };
  const pCornerBase: Point2D = {
    x: v0x + sMark * (tUp.x + tDown.x),
    y: v0y + sMark * (tUp.y + tDown.y),
  };
  const p2Base: Point2D = { x: v0x + sMark * tDown.x, y: v0y + sMark * tDown.y };

  const octantRightAngles: Array<[Point2D, Point2D, Point2D]> = [0, 1, 2].map((k) => {
    const rot = (k * 2 * Math.PI) / 3;
    return [
      rotate2D(p1Base.x, p1Base.y, rot),
      rotate2D(pCornerBase.x, pCornerBase.y, rot),
      rotate2D(p2Base.x, p2Base.y, rot),
    ];
  });

  const vertices = [0, 1, 2].map((k) => {
    const ang = (k * 2 * Math.PI) / 3;
    return {
      id: `V${k + 1}`,
      x: uv * Math.cos(ang),
      y: uv * Math.sin(ang),
    };
  });

  const fourthCircle = computeConformalOctantFourthCircle(phiDeg, thetaDeg);

  return {
    eta,
    circleRadiusRc: rc,
    vertexRadiusUv: uv,
    vertexRatioOverE: uv / D_ST,
    cornerAngleDeg: cornerDeg,
    angleSumDeg: sumDeg,
    baseCircles,
    familyCircles,
    octant270Points,
    octantRightAngles,
    intersectionPoints,
    vertices,
    fourthCircle,
  };
}

// ----------------------------------------------------------------------------
// KINEMATYKA TRZECH OSI NA PIERŚCIENIU NACHYLONYM O 23,44° (RAPORT 1 & 2)
// ----------------------------------------------------------------------------

export function computeThreeAxesAnglesDeg(
  phiDeg: number,
  alphaDeg: number
): { lambdaPV: number; lambdaH: number; lambdaM: number } {
  const phi = degToRad(phiDeg);
  const alpha = degToRad(alphaDeg);
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const sinEps = Math.sin(EPS_RAD);
  const cosEps = Math.cos(EPS_RAD);
  const sinAlpha = Math.sin(alpha);
  const cosAlpha = Math.cos(alpha);

  const yPV = sinPhi * cosAlpha;
  const xPV = sinEps * cosPhi - cosEps * sinPhi * sinAlpha;
  const lambdaPV =
    Math.abs(xPV) < 1e-9
      ? yPV === 0
        ? 0
        : yPV > 0
          ? 90
          : -90
      : radToDeg(Math.atan(yPV / xPV));

  const yH = -cosPhi * cosAlpha;
  const xH = sinEps * sinPhi + cosEps * cosPhi * sinAlpha;
  const lambdaH =
    Math.abs(xH) < 1e-9
      ? yH === 0
        ? 0
        : yH > 0
          ? 90
          : -90
      : radToDeg(Math.atan(yH / xH));

  const lambdaM =
    Math.abs(cosAlpha) < 1e-9
      ? sinAlpha >= 0
        ? 90
        : -90
      : radToDeg(Math.atan(Math.tan(alpha) / cosEps));

  return { lambdaPV, lambdaH, lambdaM };
}

export function wrapProjectiveDeg90(angleDeg: number): number {
  let a = ((angleDeg + 90) % 180 + 180) % 180 - 90;
  if (a === -90 && angleDeg > 0) a = 90;
  return a;
}

export function applyUncompensatedCavityDistortion(
  lambdaDeg: number,
  kappaWallAmpDeg: number,
  vortexDriftDeg: number
): number {
  const mod3 = kappaWallAmpDeg * Math.sin(3 * degToRad(lambdaDeg));
  return wrapProjectiveDeg90(lambdaDeg + vortexDriftDeg + mod3);
}

export function getBifurcationExcursionsDeg(phiDeg: number): {
  pvDeg: number;
  hDeg: number;
  mDeg: number;
  zoneLabel: string;
} {
  const phi = degToRad(phiDeg);
  const sinEps = Math.sin(EPS_RAD);

  let pvDeg = 180;
  if (phiDeg < EPS_DEG - 1e-4) {
    const ratio = Math.min(1, Math.max(0, Math.sin(phi) / sinEps));
    pvDeg = radToDeg(Math.asin(ratio));
  }

  let hDeg = 180;
  if (phiDeg > POLAR_THRESHOLD_DEG + 1e-4) {
    const ratio = Math.min(1, Math.max(0, Math.cos(phi) / sinEps));
    hDeg = radToDeg(Math.asin(ratio));
  }

  let zoneLabel = 'Strefa przejściowa (pełny obieg wszystkich 3 osi)';
  if (phiDeg < 0.05) {
    zoneLabel = 'Równik (0°) — stała blokada Pierwszego Wertykału w węzłach 0°/180°';
  } else if (Math.abs(phiDeg - EPS_DEG) <= 0.12) {
    zoneLabel = 'Próg I (23,44°) — bifurkacja koincydencji Pierwszego Wertykału';
  } else if (phiDeg < EPS_DEG) {
    zoneLabel = 'Strefa równikowa (< 23,44°) — libracja Pierwszego Wertykału wokół 0°/180°';
  } else if (Math.abs(phiDeg - POLAR_THRESHOLD_DEG) <= 0.12) {
    zoneLabel = 'Próg II (66,56°) — bifurkacja koincydencji Horyzontu';
  } else if (phiDeg >= 89.95) {
    zoneLabel = 'Biegun osiowy (90°) — stała blokada Horyzontu w węzłach 0°/180°';
  } else if (phiDeg > POLAR_THRESHOLD_DEG) {
    zoneLabel = 'Strefa biegunowa (> 66,56°) — dualna libracja Horyzontu wokół 0°/180°';
  }

  return { pvDeg, hDeg, mDeg: 180, zoneLabel };
}

export function buildSegmentedPhasePath(
  samples: Array<{ x: number; yDeg: number }>,
  mapX: (x: number) => number,
  mapY: (yDeg: number) => number
): string {
  let d = '';
  let prevY: number | null = null;
  for (let i = 0; i < samples.length; i++) {
    const pt = samples[i];
    const sx = mapX(pt.x);
    const sy = mapY(pt.yDeg);
    if (prevY === null || Math.abs(pt.yDeg - prevY) > 90) {
      d += `M ${sx.toFixed(2)} ${sy.toFixed(2)} `;
    } else {
      d += `L ${sx.toFixed(2)} ${sy.toFixed(2)} `;
    }
    prevY = pt.yDeg;
  }
  return d.trim();
}
