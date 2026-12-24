import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Code2,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  ANIMATION_1_C3_FRAMES_DEG,
  CHART1_PHI_PRESETS,
  CHART2_PHI_PRESETS,
  CONSTRUCTION_A_SPEC,
  CONSTRUCTION_B_SPEC,
  CONSTRUCTION_C_SPEC,
  D_ST,
  EPS_DEG,
  EPS_RAD,
  ETA_FAMILY_PRESETS,
  HOPF_CORE_MAX,
  HOPF_CORE_MIN,
  HOPF_R1,
  HOPF_R2,
  HOPF_R_FIB,
  OCTANT_SYMMETRIC_PHI_DEG,
  PC,
  POLAR_THRESHOLD_DEG,
  R_ST,
  SQRT2,
  TORUS_BASE_SPEC,
  UX,
  UY,
  type Vec3,
  applyUncompensatedCavityDistortion,
  buildSegmentedPhasePath,
  computeEtaFamilyState,
  computeSolidCrossSection,
  computeThreeAxesAnglesDeg,
  cross3,
  degToRad,
  dot3,
  evalCyclidInnerOuter,
  evalEtaAngleSumDeg,
  formatPl,
  getBifurcationExcursionsDeg,
  norm3,
  projectS2ToR2,
  radToDeg,
  rotate2D,
} from '../narzedzia/geometriaWrzecionaTrojdzielnego';

const GENERATOR_3D_CONFIG_JSON = JSON.stringify(
  {
    torus_base: {
      R_major: TORUS_BASE_SPEC.R_major,
      r_minor: TORUS_BASE_SPEC.r_minor,
      r_spindle_equator: TORUS_BASE_SPEC.r_spindle_equator,
      r_outer_equator: TORUS_BASE_SPEC.r_outer_equator,
      z_poles_single: 1.6125,
    },
    construction_A_support_function: {
      harmonic_m: CONSTRUCTION_A_SPEC.harmonic_m,
      kappa_inner: CONSTRUCTION_A_SPEC.kappa_inner,
      kappa_outer: CONSTRUCTION_A_SPEC.kappa_outer,
      kappa_convexity_limit: CONSTRUCTION_A_SPEC.kappa_convexity_limit,
      constant_caliper_width: CONSTRUCTION_A_SPEC.constant_caliper_width,
      presets: CONSTRUCTION_A_SPEC.presets.map((p) => ({
        label: p.label,
        rot_deg: p.rot_deg,
        kappa: p.kappa,
        helical_twist_tau: p.helical_twist_tau,
        slice_x_pos: p.slice_x_pos,
        slice_x_neg: p.slice_x_neg,
      })),
    },
    construction_B_three_eccentric_spindle_tori_LSE: {
      azimuths_deg: CONSTRUCTION_B_SPEC.azimuths_deg,
      eccentricity_e: 0.5774,
      smoothing_beta: CONSTRUCTION_B_SPEC.smoothing_beta,
      z_poles_intersection: 1.1588,
      equatorial_radii_every_30_deg: CONSTRUCTION_B_SPEC.equatorial_radii_every_30_deg,
      caliper_width_x: CONSTRUCTION_B_SPEC.caliper_width_x,
    },
    construction_C_six_dupin_cyclide_patches_G1: {
      triangle_side_d: CONSTRUCTION_C_SPEC.triangle_side_d,
      corner_fillet_delta: CONSTRUCTION_C_SPEC.corner_fillet_delta,
      wide_patch_radius: CONSTRUCTION_C_SPEC.wide_patch_radius,
      narrow_patch_radius: CONSTRUCTION_C_SPEC.narrow_patch_radius,
      constant_caliper_width: CONSTRUCTION_C_SPEC.constant_caliper_width,
    },
  },
  null,
  2
);

export const TrilobeSpindleOpticsLogicSection: React.FC = () => {
  // --------------------------------------------------------------------------
  // STAN SEKCJI 2: ANIMACJA 1 (OBRÓT BRYŁY 3D + KONSTRUKCJE A, B, C)
  // --------------------------------------------------------------------------
  const [activeConstruction, setActiveConstruction] = useState<'A' | 'B' | 'C'>('A');
  const [kappa, setKappa] = useState<number>(0.1);
  const [solidPhaseDeg, setSolidPhaseDeg] = useState<number>(0);
  const [isSolidAnimating, setIsSolidAnimating] = useState<boolean>(false);
  const [helicalTwist, setHelicalTwist] = useState<number>(0);
  const [betaLse, setBetaLse] = useState<number>(12.0);
  const [rotorHarmonic5, setRotorHarmonic5] = useState<number>(0);
  const [pearAsymmetry3, setPearAsymmetry3] = useState<number>(0);
  const [showGeneratorJson, setShowGeneratorJson] = useState<boolean>(false);

  // --------------------------------------------------------------------------
  // STAN SEKCJI 3A: WYKRES 1 (RZUT STEREOGRAFICZNY 270° + HOPF w = 0)
  // --------------------------------------------------------------------------
  const [chart1PhiDeg, setChart1PhiDeg] = useState<number>(35.0);
  const [chart1AlphaDeg, setChart1AlphaDeg] = useState<number>(25);
  const [isAlphaAnimating, setIsAlphaAnimating] = useState<boolean>(false);

  const [showCoreLayer, setShowCoreLayer] = useState<boolean>(true);
  const [showHorizonLayer, setShowHorizonLayer] = useState<boolean>(true);
  const [showMeridianLayer, setShowMeridianLayer] = useState<boolean>(true);
  const [showPrimeVerticalLayer, setShowPrimeVerticalLayer] = useState<boolean>(true);
  const [showInclinedCircleLayer, setShowInclinedCircleLayer] = useState<boolean>(true);
  const [showHopfVillarceauLayer, setShowHopfVillarceauLayer] = useState<boolean>(true);

  // --------------------------------------------------------------------------
  // STAN SEKCJI 3B: ANIMACJA 2 (RODZINA 3 OKRĘGÓW CO 120°, η = R_c / d)
  // --------------------------------------------------------------------------
  const [etaValue, setEtaValue] = useState<number>(1 / SQRT2); // domyślnie 0,7071 (270°)
  const [isEtaAnimating, setIsEtaAnimating] = useState<boolean>(false);
  const etaAnimDirRef = useRef<1 | -1>(1);
  const [showFourthCircleSec3, setShowFourthCircleSec3] = useState<boolean>(true);
  const [showFamilyCirclesSec3, setShowFamilyCirclesSec3] = useState<boolean>(true);
  const [sec3FitAllCircles, setSec3FitAllCircles] = useState<boolean>(false);
  const [sec3ThetaDeg, setSec3ThetaDeg] = useState<number>(25);

  // --------------------------------------------------------------------------
  // STAN SEKCJI 4: WYKRES 2 (BIFURKACJA 23,44° / 66,56° + NIESKOMPENSOWANA WNĘKA)
  // --------------------------------------------------------------------------
  const [chart2PhiDeg, setChart2PhiDeg] = useState<number>(15.0);
  const [chart2InspectAlpha, setChart2InspectAlpha] = useState<number | null>(null);
  const [showUncompensatedOverlay, setShowUncompensatedOverlay] = useState<boolean>(false);
  const [uncompensatedWallAmpDeg, setUncompensatedWallAmpDeg] = useState<number>(7.5);
  const [uncompensatedVortexDriftDeg, setUncompensatedVortexDriftDeg] = useState<number>(8.0);

  // Pętla animacji 1: ciągły obrót C3 (0° -> 120° -> ...)
  useEffect(() => {
    if (!isSolidAnimating) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setSolidPhaseDeg((prev) => (prev + dt * 36) % 360);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isSolidAnimating]);

  // Pętla animacji fazy α Wykresu 1
  useEffect(() => {
    if (!isAlphaAnimating) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setChart1AlphaDeg((prev) => (prev + dt * 32) % 360);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isAlphaAnimating]);

  // Pętla animacji 2: parametr rodziny kół η = R_c / d w [0,7071 ; 1,5000]
  useEffect(() => {
    if (!isEtaAnimating) return;
    let raf = 0;
    let last = performance.now();
    const minEta = 1 / SQRT2;
    const maxEta = 1.5;
    let current = etaValue < minEta - 0.005 || etaValue > maxEta + 0.005 ? minEta : etaValue;
    let dir: 1 | -1 = current >= maxEta - 0.005 ? -1 : etaAnimDirRef.current;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      current += dir * dt * 0.24;
      if (current >= maxEta) {
        current = maxEta;
        dir = -1;
      } else if (current <= minEta) {
        current = minEta;
        dir = 1;
      }
      etaAnimDirRef.current = dir;
      setEtaValue(current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isEtaAnimating]);

  // --------------------------------------------------------------------------
  // GEOMETRIA ANIMACJI 1 (RZUT XY Z SUWMIARKĄ + PRZEKRÓJ BOCZNY XZ y = 0)
  // --------------------------------------------------------------------------
  const anim1SvgData = useMemo(() => {
    const res = computeSolidCrossSection({
      construction: activeConstruction,
      phaseDeg: solidPhaseDeg,
      kappa,
      helicalTwist,
      betaLse,
      rotorHarmonic5,
      pearAsymmetry3,
    });

    const w = 310;
    const h = 300;

    const spanTop = 1.42;
    const cxTop = w / 2;
    const cyTop = h / 2;
    const scaleTop = (Math.min(w, h) * 0.44) / spanTop;
    const mapTopX = (x: number) => cxTop + x * scaleTop;
    const mapTopY = (y: number) => cyTop - y * scaleTop;

    const spanSideX = 2.95;
    const spanSideZ = 2.15;
    const cxSide = w / 2;
    const cySide = h / 2;
    const scaleSide = Math.min((w * 0.45) / spanSideX, (h * 0.44) / spanSideZ);
    const mapSideX = (x: number) => cxSide + x * scaleSide;
    const mapSideZ = (z: number) => cySide - z * scaleSide;

    const toPoly = (pts: Array<{ x: number; y: number }>, mx: (v: number) => number, my: (v: number) => number) =>
      pts.map((p) => `${mx(p.x).toFixed(2)},${my(p.y).toFixed(2)}`).join(' ');

    const toPath = (pts: Array<{ x: number; y: number }>, mx: (v: number) => number, my: (v: number) => number) =>
      pts
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${mx(p.x).toFixed(2)} ${my(p.y).toFixed(2)}`)
        .join(' ');

    return {
      res,
      w,
      h,
      cxTop,
      cyTop,
      mapTopX,
      mapTopY,
      cxSide,
      cySide,
      mapSideX,
      mapSideZ,
      topInnerPoly: toPoly(res.topInner, mapTopX, mapTopY),
      topOuterPoly: toPoly(res.topOuter, mapTopX, mapTopY),
      topComponentPaths: res.topComponentCircles.map((c) => toPath(c, mapTopX, mapTopY) + ' Z'),
      sideSpindlePoly: toPoly(res.sideSpindle, mapSideX, mapSideZ),
      sideCenterlinePath: toPath(res.sideCenterline, mapSideX, mapSideZ),
      sideRightLobePoly: toPoly(res.sideRightLobe, mapSideX, mapSideZ),
      sideLeftLobePoly: toPoly(res.sideLeftLobe, mapSideX, mapSideZ),
      caliperLeftSvgX: mapTopX(res.caliperLeftX),
      caliperRightSvgX: mapTopX(res.caliperRightX),
      caliperYMin: mapTopY(1.28),
      caliperYMax: mapTopY(-1.28),
      sideEqPosSvgX: mapSideX(res.slicePosEqX),
      sideEqNegSvgX: mapSideX(res.sliceNegEqX),
      polePosSvgY: mapSideZ(res.poleZ),
      poleNegSvgY: mapSideZ(-res.poleZ),
    };
  }, [
    activeConstruction,
    solidPhaseDeg,
    kappa,
    helicalTwist,
    betaLse,
    rotorHarmonic5,
    pearAsymmetry3,
  ]);

  // --------------------------------------------------------------------------
  // OBLICZENIA WYKRESU 1 PANEL 1: RZUT STEREOGRAFICZNY S² -> R² (TRÓJKĄT 270°)
  // --------------------------------------------------------------------------
  const chart1Panel1 = useMemo(() => {
    const viewSpan = 3.6;
    const svgSize = 440;
    const cx = svgSize / 2;
    const cy = svgSize / 2;
    const pxPerUnit = (svgSize * 0.46) / viewSpan;
    const mapU = (u: number) => cx + u * pxPerUnit;
    const mapV = (v: number) => cy - v * pxPerUnit;

    const baseCircles = [
      { id: 'H', label: 'H (Horyzont · 0°)', azimuthDeg: 0, color: '#38bdf8' },
      { id: 'M', label: 'M (Południk · 120°)', azimuthDeg: 120, color: '#ec4899' },
      { id: 'PV', label: 'PV (I wertykał · 240°)', azimuthDeg: 240, color: '#f59e0b' },
    ].map((spec) => {
      const az = degToRad(spec.azimuthDeg);
      const cu = D_ST * Math.cos(az);
      const cv = D_ST * Math.sin(az);
      return {
        ...spec,
        cu,
        cv,
        svgCx: mapU(cu),
        svgCy: mapV(cv),
        svgR: R_ST * pxPerUnit,
      };
    });

    const arcSamples = 36;
    const corePoints: Array<{ u: number; v: number }> = [];
    const pushArc = (fn: (t: number) => Vec3) => {
      for (let i = 0; i <= arcSamples; i++) {
        const t = (i / arcSamples) * (Math.PI / 2);
        const proj = projectS2ToR2(fn(t));
        if (proj) corePoints.push({ u: proj.u, v: proj.v });
      }
    };
    pushArc((t) => [Math.cos(t), Math.sin(t), 0]);
    pushArc((t) => [0, Math.cos(t), Math.sin(t)]);
    pushArc((t) => [Math.sin(t), 0, Math.cos(t)]);

    const corePathD = corePoints
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapU(pt.u).toFixed(2)} ${mapV(pt.v).toFixed(2)}`)
      .join(' ')
      .concat(' Z');

    const phi = degToRad(chart1PhiDeg);
    const alpha = degToRad(chart1AlphaDeg);
    const nE: Vec3 = [
      Math.cos(EPS_RAD) * Math.sin(phi) - Math.sin(EPS_RAD) * Math.cos(phi) * Math.sin(alpha),
      Math.sin(EPS_RAD) * Math.cos(alpha),
      Math.cos(EPS_RAD) * Math.cos(phi) + Math.sin(EPS_RAD) * Math.sin(phi) * Math.sin(alpha),
    ];

    const nu = dot3(nE, UX);
    const nv = dot3(nE, UY);
    const nz = dot3(nE, PC);
    const isLineDegenerate = Math.abs(nz) < 2e-3;
    const eCenterU = isLineDegenerate ? 0 : nu / nz;
    const eCenterV = isLineDegenerate ? 0 : nv / nz;
    const eRadius = isLineDegenerate ? Infinity : 1 / Math.abs(nz);

    const dirLen = Math.max(1e-6, Math.hypot(nu, nv));
    const tx = -nv / dirLen;
    const ty = nu / dirLen;
    const lineSpan = viewSpan * 1.3;

    const basisAxes: Array<{ id: string; vec: Vec3; color: string }> = [
      { id: 'H', vec: [1, 0, 0], color: '#38bdf8' },
      { id: 'M', vec: [0, 1, 0], color: '#ec4899' },
      { id: 'PV', vec: [0, 0, 1], color: '#f59e0b' },
    ];

    const nodes: Array<{
      key: string;
      axisId: string;
      color: string;
      u: number;
      v: number;
      svgX: number;
      svgY: number;
    }> = [];

    for (const axis of basisAxes) {
      const cVec = cross3(nE, axis.vec);
      const nrm = norm3(cVec);
      if (nrm < 1e-5) continue;
      const unitP: Vec3 = [cVec[0] / nrm, cVec[1] / nrm, cVec[2] / nrm];
      for (const sign of [1, -1] as const) {
        const pSigned: Vec3 = [unitP[0] * sign, unitP[1] * sign, unitP[2] * sign];
        const proj = projectS2ToR2(pSigned);
        if (!proj) continue;
        if (Math.abs(proj.u) <= viewSpan * 0.98 && Math.abs(proj.v) <= viewSpan * 0.98) {
          nodes.push({
            key: `${axis.id}-${sign > 0 ? 'p' : 'm'}`,
            axisId: axis.id,
            color: axis.color,
            u: proj.u,
            v: proj.v,
            svgX: mapU(proj.u),
            svgY: mapV(proj.v),
          });
        }
      }
    }

    return {
      svgSize,
      cx,
      cy,
      pxPerUnit,
      viewSpan,
      mapU,
      mapV,
      baseCircles,
      corePathD,
      eCircle: {
        isLineDegenerate,
        svgCx: mapU(eCenterU),
        svgCy: mapV(eCenterV),
        svgR: eRadius * pxPerUnit,
        centerU: eCenterU,
        centerV: eCenterV,
        radius: eRadius,
        nz,
        lineX1: mapU(-tx * lineSpan),
        lineY1: mapV(-ty * lineSpan),
        lineX2: mapU(tx * lineSpan),
        lineY2: mapV(ty * lineSpan),
      },
      nodes,
    };
  }, [chart1PhiDeg, chart1AlphaDeg]);

  // --------------------------------------------------------------------------
  // OBLICZENIA WYKRESU 1 PANEL 2: PRZEKRÓJ RÓWNIKOWY HOPFA (w = 0) + ZBLIŻENIE 10x
  // --------------------------------------------------------------------------
  const chart1Panel2 = useMemo(() => {
    const rotAngles = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3];
    const cyclidMeta = [
      { id: 'C0', label: 'Cyklida C₀ (w = 0)', color: '#38bdf8' },
      { id: 'C1', label: 'Cyklida C₁ (120°)', color: '#ec4899' },
      { id: 'C2', label: 'Cyklida C₂ (240°)', color: '#f59e0b' },
    ];

    const psiSteps = 220;
    const rawInner: Array<{ x: number; y: number }> = [];
    const rawOuter: Array<{ x: number; y: number }> = [];

    for (let i = 0; i <= psiSteps; i++) {
      const psi = (i / psiSteps) * Math.PI * 2;
      const { rIn, rOut } = evalCyclidInnerOuter(psi);
      rawInner.push({ x: rIn * Math.cos(psi), y: rIn * Math.sin(psi) });
      rawOuter.push({ x: rOut * Math.cos(psi), y: rOut * Math.sin(psi) });
    }

    const rawVillarceau: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= psiSteps; i++) {
      const psi = (i / psiSteps) * Math.PI * 2;
      const denom = 1 + HOPF_R2 * Math.sin(psi);
      rawVillarceau.push({
        x: (HOPF_R1 * Math.cos(psi)) / denom,
        y: (HOPF_R1 * Math.sin(psi)) / denom,
      });
    }

    const coreSamples = 240;
    const corePts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= coreSamples; i++) {
      const phi = (i / coreSamples) * Math.PI * 2;
      let rMin = Infinity;
      for (const a of rotAngles) {
        const { rIn } = evalCyclidInnerOuter(phi - a);
        if (rIn < rMin) rMin = rIn;
      }
      corePts.push({ x: rMin * Math.cos(phi), y: rMin * Math.sin(phi) });
    }

    const buildWindow = (size: number, span: number) => {
      const cx = size / 2;
      const cy = size / 2;
      const pxPerUnit = (size * 0.45) / span;
      const toSvg = (pts: Array<{ x: number; y: number }>, rot: number) =>
        pts
          .map((p, idx) => {
            const rp = rotate2D(p.x, p.y, rot);
            return `${idx === 0 ? 'M' : 'L'} ${(cx + rp.x * pxPerUnit).toFixed(2)} ${(
              cy -
              rp.y * pxPerUnit
            ).toFixed(2)}`;
          })
          .join(' ') + ' Z';

      return {
        size,
        cx,
        cy,
        pxPerUnit,
        span,
        cyclids: cyclidMeta.map((meta, k) => ({
          ...meta,
          innerPath: toSvg(rawInner, rotAngles[k]),
          outerPath: toSvg(rawOuter, rotAngles[k]),
          villarceauPath: toSvg(rawVillarceau, rotAngles[k]),
        })),
        corePath: toSvg(corePts, 0),
      };
    };

    return {
      fullView: buildWindow(340, 7.2),
      zoomView: buildWindow(340, 0.72),
    };
  }, []);

  // --------------------------------------------------------------------------
  // OBLICZENIA SEKCJI 3B: RZUT KONFOREMNY S² → R² (STR. 17 RAPORTU 2) + RODZINA η = R_c / d
  // --------------------------------------------------------------------------
  const anim2EtaData = useMemo(() => {
    const state = computeEtaFamilyState(etaValue, OCTANT_SYMMETRIC_PHI_DEG, sec3ThetaDeg);
    const size = 440;
    const viewSpan = sec3FitAllCircles
      ? Math.max(4.25, state.circleRadiusRc + D_ST + 0.4)
      : 4.25;
    const cx = size / 2;
    const cy = size / 2;
    const scale = (size * 0.46) / viewSpan;
    const mapU = (u: number) => cx + u * scale;
    const mapV = (v: number) => cy - v * scale;

    const toClosedPath = (pts: Array<{ x: number; y: number }>) =>
      pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapU(p.x).toFixed(2)} ${mapV(p.y).toFixed(2)}`)
        .join(' ') + ' Z';

    const octant270Path = toClosedPath(state.octant270Points);
    const corePath = toClosedPath(state.intersectionPoints);
    const octantRightAnglesSvg = state.octantRightAngles.map((tri) =>
      tri.map((p) => `${mapU(p.x).toFixed(2)},${mapV(p.y).toFixed(2)}`).join(' ')
    );

    const gridTicks =
      viewSpan <= 4.5 ? [-3, -2, -1, 0, 1, 2, 3] : [-6, -4, -2, 0, 2, 4, 6];

    const fc = state.fourthCircle;
    const dirLen = Math.max(1e-6, Math.hypot(fc.nu, fc.nv));
    const tx = -fc.nv / dirLen;
    const ty = fc.nu / dirLen;
    const lineSpan = viewSpan * 1.3;
    const fourthLabelX = fc.cx + fc.r * 0.68;
    const fourthLabelY = fc.cy - fc.r * 0.72;

    const cW = 760;
    const cH = 260;
    const padL = 54;
    const padR = 26;
    const padT = 22;
    const padB = 44;
    const pW = cW - padL - padR;
    const pH = cH - padT - padB;
    const etaMin = 0.58;
    const etaMax = 2.03;
    const angMin = 180;
    const angMax = 490;
    const mapEtaX = (e: number) => padL + ((e - etaMin) / (etaMax - etaMin)) * pW;
    const mapAngY = (a: number) => padT + (1 - (a - angMin) / (angMax - angMin)) * pH;

    const curvePts: string[] = [];
    for (let i = 0; i <= 160; i++) {
      const e = etaMin + (i / 160) * (etaMax - etaMin);
      const { sumDeg } = evalEtaAngleSumDeg(e);
      curvePts.push(
        `${i === 0 ? 'M' : 'L'} ${mapEtaX(e).toFixed(2)} ${mapAngY(sumDeg).toFixed(2)}`
      );
    }

    const currX = mapEtaX(state.eta);
    const currY = mapAngY(state.angleSumDeg);
    const boxW = 148;
    const boxH = 38;
    const boxX = currX + 14 + boxW <= cW - padR ? currX + 12 : currX - boxW - 12;
    const boxY = Math.max(padT + 4, Math.min(padT + pH - boxH - 4, currY - 52));

    const milestones = [
      { eta: 1 / SQRT2, deg: 270, label: '270°' },
      { eta: 1.0, deg: 360, label: '360°' },
      { eta: 1.2, deg: evalEtaAngleSumDeg(1.2).sumDeg, label: '392,25°' },
      { eta: 1.5, deg: evalEtaAngleSumDeg(1.5).sumDeg, label: '423,17°' },
      { eta: 2.0, deg: evalEtaAngleSumDeg(2.0).sumDeg, label: '453,13°' },
    ].map((m) => ({
      ...m,
      x: mapEtaX(m.eta),
      y: mapAngY(m.deg),
    }));

    return {
      state,
      size,
      viewSpan,
      gridTicks,
      cx,
      cy,
      scale,
      mapU,
      mapV,
      octant270Path,
      octantRightAnglesSvg,
      corePath,
      verticesSvg: state.vertices.map((v) => ({
        ...v,
        svgX: mapU(v.x),
        svgY: mapV(v.y),
      })),
      baseCirclesSvg: state.baseCircles.map((c) => ({
        ...c,
        svgCx: mapU(c.cx),
        svgCy: mapV(c.cy),
        svgR: c.r * scale,
      })),
      familyCirclesSvg: state.familyCircles.map((c) => ({
        ...c,
        svgCx: mapU(c.cx),
        svgCy: mapV(c.cy),
        svgR: c.r * scale,
      })),
      fourthSvg: {
        isLineDegenerate: fc.isLineDegenerate,
        svgCx: mapU(fc.cx),
        svgCy: mapV(fc.cy),
        svgR: fc.r * scale,
        lineX1: mapU(-tx * lineSpan),
        lineY1: mapV(-ty * lineSpan),
        lineX2: mapU(tx * lineSpan),
        lineY2: mapV(ty * lineSpan),
        labelX: mapU(fourthLabelX),
        labelY: mapV(fourthLabelY),
      },
      fourthNodesSvg: fc.nodes.map((nd) => ({
        ...nd,
        svgX: mapU(nd.u),
        svgY: mapV(nd.v),
      })),
      anglePlot: {
        cW,
        cH,
        padL,
        padR,
        padT,
        padB,
        pW,
        pH,
        etaMin,
        etaMax,
        mapEtaX,
        mapAngY,
        curvePath: curvePts.join(' '),
        milestones,
        currentPt: { x: currX, y: currY },
        readoutBox: { x: boxX, y: boxY, w: boxW, h: boxH },
      },
    };
  }, [etaValue, sec3ThetaDeg, sec3FitAllCircles]);

  const handleAnglePlotPointer = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const { cW, padL, pW, etaMin, etaMax } = anim2EtaData.anglePlot;
    const svgX = ((e.clientX - rect.left) / rect.width) * cW;
    const frac = (svgX - padL) / pW;
    if (frac < 0 || frac > 1) return;
    if (isEtaAnimating) setIsEtaAnimating(false);
    setEtaValue(
      Math.max(0.6, Math.min(2.0, Math.round((etaMin + frac * (etaMax - etaMin)) * 1000) / 1000))
    );
  };

  // --------------------------------------------------------------------------
  // OBLICZENIA WYKRESU 2: BIFURKACJA (0°–90°) ORAZ TRAJEKTORIE FAZOWE λ(α)
  // --------------------------------------------------------------------------
  const chart2Geometry = useMemo(() => {
    const width = 760;
    const padL = 56;
    const padR = 26;
    const plotW = width - padL - padR;

    const p1H = 270;
    const p1PadT = 22;
    const p1PadB = 34;
    const p1PlotH = p1H - p1PadT - p1PadB;
    const mapPhiX = (phiDeg: number) => padL + (phiDeg / 90) * plotW;
    const mapDegY1 = (deg: number) => p1PadT + (1 - deg / 180) * p1PlotH;

    const sinEps = Math.sin(EPS_RAD);
    const pvLibPts: string[] = [];
    for (let i = 0; i <= 120; i++) {
      const phiDeg = (i / 120) * EPS_DEG;
      const val = radToDeg(Math.asin(Math.min(1, Math.sin(degToRad(phiDeg)) / sinEps)));
      pvLibPts.push(
        `${i === 0 ? 'M' : 'L'} ${mapPhiX(phiDeg).toFixed(2)} ${mapDegY1(val).toFixed(2)}`
      );
    }
    const pvFullPath = `M ${mapPhiX(EPS_DEG).toFixed(2)} ${mapDegY1(180).toFixed(
      2
    )} L ${mapPhiX(90).toFixed(2)} ${mapDegY1(180).toFixed(2)}`;

    const hFullPath = `M ${mapPhiX(0).toFixed(2)} ${mapDegY1(180).toFixed(
      2
    )} L ${mapPhiX(POLAR_THRESHOLD_DEG).toFixed(2)} ${mapDegY1(180).toFixed(2)}`;
    const hLibPts: string[] = [];
    for (let i = 0; i <= 120; i++) {
      const phiDeg = POLAR_THRESHOLD_DEG + (i / 120) * (90 - POLAR_THRESHOLD_DEG);
      const val = radToDeg(Math.asin(Math.min(1, Math.cos(degToRad(phiDeg)) / sinEps)));
      hLibPts.push(
        `${i === 0 ? 'M' : 'L'} ${mapPhiX(phiDeg).toFixed(2)} ${mapDegY1(val).toFixed(2)}`
      );
    }

    const currentExcursion = getBifurcationExcursionsDeg(chart2PhiDeg);

    const p2H = 290;
    const p2PadT = 22;
    const p2PadB = 34;
    const p2PlotH = p2H - p2PadT - p2PadB;
    const mapAlphaX = (alphaDeg: number) => padL + (alphaDeg / 360) * plotW;
    const mapLambdaY2 = (lamDeg: number) => p2PadT + ((90 - lamDeg) / 180) * p2PlotH;

    const alphaSamples = 360;
    const pvSamples: Array<{ x: number; yDeg: number }> = [];
    const hSamples: Array<{ x: number; yDeg: number }> = [];
    const mSamples: Array<{ x: number; yDeg: number }> = [];
    const pvUncompSamples: Array<{ x: number; yDeg: number }> = [];
    const hUncompSamples: Array<{ x: number; yDeg: number }> = [];
    const mUncompSamples: Array<{ x: number; yDeg: number }> = [];

    for (let i = 0; i <= alphaSamples; i++) {
      const a = (i / alphaSamples) * 360;
      const { lambdaPV, lambdaH, lambdaM } = computeThreeAxesAnglesDeg(chart2PhiDeg, a);
      pvSamples.push({ x: a, yDeg: lambdaPV });
      hSamples.push({ x: a, yDeg: lambdaH });
      mSamples.push({ x: a, yDeg: lambdaM });
      pvUncompSamples.push({
        x: a,
        yDeg: applyUncompensatedCavityDistortion(
          lambdaPV,
          uncompensatedWallAmpDeg,
          uncompensatedVortexDriftDeg
        ),
      });
      hUncompSamples.push({
        x: a,
        yDeg: applyUncompensatedCavityDistortion(
          lambdaH,
          uncompensatedWallAmpDeg,
          uncompensatedVortexDriftDeg
        ),
      });
      mUncompSamples.push({
        x: a,
        yDeg: applyUncompensatedCavityDistortion(
          lambdaM,
          uncompensatedWallAmpDeg,
          uncompensatedVortexDriftDeg
        ),
      });
    }

    const turningPoints: Array<{
      key: string;
      axis: 'PV' | 'H';
      alphaDeg: number;
      lambdaDeg: number;
      color: string;
      svgX: number;
      svgY: number;
    }> = [];

    const tanEps = Math.tan(EPS_RAD);
    const phiRad = degToRad(chart2PhiDeg);

    if (chart2PhiDeg > 0.05 && chart2PhiDeg < EPS_DEG - 0.05) {
      const ratio = Math.min(0.999999, Math.tan(phiRad) / tanEps);
      const a1 = radToDeg(Math.asin(ratio));
      const a2 = 180 - a1;
      for (const [idx, aVal] of [a1, a2].entries()) {
        const { lambdaPV } = computeThreeAxesAnglesDeg(chart2PhiDeg, aVal);
        turningPoints.push({
          key: `pv-turn-${idx}`,
          axis: 'PV',
          alphaDeg: aVal,
          lambdaDeg: lambdaPV,
          color: '#38bdf8',
          svgX: mapAlphaX(aVal),
          svgY: mapLambdaY2(lambdaPV),
        });
      }
    }

    if (chart2PhiDeg > POLAR_THRESHOLD_DEG + 0.05 && chart2PhiDeg < 89.95) {
      const cotPhi = 1 / Math.tan(phiRad);
      const ratio = Math.max(-0.999999, -cotPhi / tanEps);
      const baseAsin = radToDeg(Math.asin(ratio));
      const a1 = 180 - baseAsin;
      const a2 = 360 + baseAsin;
      for (const [idx, aVal] of [a1, a2].entries()) {
        const { lambdaH } = computeThreeAxesAnglesDeg(chart2PhiDeg, aVal);
        turningPoints.push({
          key: `h-turn-${idx}`,

          axis: 'H',
          alphaDeg: aVal,
          lambdaDeg: lambdaH,
          color: '#ec4899',
          svgX: mapAlphaX(aVal),
          svgY: mapLambdaY2(lambdaH),
        });
      }
    }

    return {
      width,
      padL,
      padR,
      plotW,
      p1H,
      p1PadT,
      p1PadB,
      p1PlotH,
      mapPhiX,
      mapDegY1,
      pvLibPath: pvLibPts.join(' '),
      pvFullPath,
      hFullPath,
      hLibPath: hLibPts.join(' '),
      currentExcursion,
      p2H,
      p2PadT,
      p2PadB,
      p2PlotH,
      mapAlphaX,
      mapLambdaY2,
      pvPhasePath: buildSegmentedPhasePath(pvSamples, mapAlphaX, mapLambdaY2),
      hPhasePath: buildSegmentedPhasePath(hSamples, mapAlphaX, mapLambdaY2),
      mPhasePath: buildSegmentedPhasePath(mSamples, mapAlphaX, mapLambdaY2),
      pvUncompPath: buildSegmentedPhasePath(pvUncompSamples, mapAlphaX, mapLambdaY2),
      hUncompPath: buildSegmentedPhasePath(hUncompSamples, mapAlphaX, mapLambdaY2),
      mUncompPath: buildSegmentedPhasePath(mUncompSamples, mapAlphaX, mapLambdaY2),
      turningPoints,
    };
  }, [chart2PhiDeg, uncompensatedWallAmpDeg, uncompensatedVortexDriftDeg]);

  const handleBifurcationPointer = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.buttons !== 1 && e.type === 'mousemove') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * chart2Geometry.width;
    const frac = (svgX - chart2Geometry.padL) / chart2Geometry.plotW;
    const nextPhi = Math.max(0, Math.min(90, Math.round(frac * 90 * 100) / 100));
    setChart2PhiDeg(nextPhi);
  };

  const handleTrajectoryHover = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * chart2Geometry.width;
    const frac = (svgX - chart2Geometry.padL) / chart2Geometry.plotW;
    if (frac < 0 || frac > 1) {
      setChart2InspectAlpha(null);
      return;
    }
    setChart2InspectAlpha(Math.round(frac * 360));
  };

  const inspectedAngles = useMemo(() => {
    if (chart2InspectAlpha === null) return null;
    return {
      alpha: chart2InspectAlpha,
      ...computeThreeAxesAnglesDeg(chart2PhiDeg, chart2InspectAlpha),
    };
  }, [chart2PhiDeg, chart2InspectAlpha]);

  return (
    <div className="flex flex-col gap-5">
      {/* NAGŁÓWEK SYNTETYCZNY RAPORTU 1 ORAZ RAPORTU 2 */}
      <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-purple-500/40 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-300 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-purple-200 m-0">
              Trójdzielne Opływowe Wnęki Wrzecionowe, Cyklidy Dupina i Optyka Transformacyjna (Raport 1 i Raport 2)
            </h2>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-purple-500/15 border border-purple-400/40 text-[11px] font-mono text-purple-200">
            Mod m = 3 · Trójkąt 270° ↔ Reuleaux 360° · Brak Villarceau na R &lt; r · Progi 23,44° / 66,56°
          </span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed m-0">
          Pełna synteza obu raportów badawczych łącząca <strong className="text-sky-200">soczewkowo-wrzecionowy przekrój południkowy z otaczającymi płatami toroidalnymi</strong> i <strong className="text-amber-200">opływową, pozbawioną ostrych krawędzi potrójną symetrię wygładzonego trójkąta Reuleaux w rzucie równikowym z góry</strong>. Nowy materiał z Raportu 2 rozszerza klasyfikację o czarne dziury w wirujących wszechświatach (KBHSU), bezhoryzontowe geony, hopfiony z warkoczy skyrmionowych oraz kubicznych magnetyków chiralnych, ścisłe porównanie trzech konstrukcji 3D (w tym sześciołukowego sklejenia cyklid Dupina i wygładzenia Log-Sum-Exp), ciągłe przejście rodziny trzech kół od oktantu 270° do trójkąta Reuleaux 360°, algebraiczny dowód wykluczający (No-Go) istnienie okręgów Villarceau na osiowosymetrycznym torusie wrzecionowym oraz deformacje fazowe w nieskompensowanej wnęce z weryfikacją czterech publikacji naukowych.
        </p>
      </div>

      {/* ===================================================================== */}
      {/* SEKCJA 1: RZUT RÓWNIKOWY m = 0 VS m = 3 W FIZYCE WIRÓW (RAPORT 1 + 2)  */}
      {/* ===================================================================== */}
      <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-sky-300 shrink-0" />
          <h3 className="text-xs sm:text-sm font-bold text-sky-200 m-0">
            1. Rzut równikowy kontra przekrój południkowy: kiedy wir zachowuje koło (m = 0), a kiedy wyłania symetrię trójdzielną (m = 3)?
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2">
            <div className="font-bold text-slate-200 flex items-center justify-between gap-2">
              <span>Układy o przekroju wrzecionowym, lecz ściśle kołowym rzucie z góry (m = 0)</span>
              <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-300">
                Symetria U(1)
              </span>
            </div>
            <ul className="list-disc pl-4 space-y-1.5 text-slate-300 leading-relaxed m-0">
              <li>
                <strong className="text-white">Kerr, Kerr–Newman, Kerr–Melvin, Ernst–Wild i KBHSU (transformacja Ehlersa):</strong> w wirujących wszechświatach KBHSU sprzężenie spin–spin odrywa pierścienie fotonowe od płaszczyzny równika i łamie symetrię północ–południe w przekroju bocznym, a w polach skośnych Karasa–Kopáčka–Kovářa grawitomagnetyzm skręca linie pola próbnego — jednak w każdym dokładnym stacjonarnym rozwiązaniu osiowosymetrycznym obrys równikowy z góry pozostaje idealnym okręgiem (m = 0).
              </li>
              <li>
                <strong className="text-white">Zdeformowane horyzonty Weyla z momentem oktupolowym (l = 3, m = 0):</strong> trzecia harmonika osiowa nadaje przekrojowi bocznemu wyraźny asymetryczny kształt gruszkowaty (złamana symetria góra–dół), ale obrót krzywej południkowej wokół osi daje z góry czysty okrąg.
              </li>
              <li>
                <strong className="text-white">Podstawowy hopfion (ładunek Q_H = 1) i pojedynczy mod zespolonych Q-chmur (Proca/skalarnych):</strong> część rzeczywista pola tworzy trzy płaty fazy, lecz moduł zespolony skleja się z częścią urojoną w osiowosymetryczny tensor energii-pędu bez emisji fal.
              </li>
            </ul>
          </div>

          <div className="p-3.5 rounded-xl bg-purple-950/20 border border-purple-500/35 space-y-2">
            <div className="font-bold text-purple-200 flex items-center justify-between gap-2">
              <span>Układy o autentycznej gładkiej symetrii trójdzielnej (m = 3) i wrzecionie z boku</span>
              <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/40 text-[10px] font-mono text-purple-200">
                Mod m = 3 · D₃ₕ / C₃
              </span>
            </div>
            <ul className="list-disc pl-4 space-y-1.5 text-slate-300 leading-relaxed m-0">
              <li>
                <strong className="text-amber-200">Czarne rezonatory i bezhoryzontowe solitony grawitacyjne — geony (Dias–Santos–Way):</strong> dla m = 3 w AdS₄ łamią osobno czas i obrót, zachowując pojedynczy helikalny wektor Killinga χ = ∂_t + Ω_H ∂_φ; choć twierdzenie Greena–Hollandsa–Ishibashiego–Walda i symulacje Cheslera–Lowe’a wykazują ich wtórną niestabilność superradiacyjną ku kaskadzie wyższych modów. Rzeczywiste (aksjonowe) chmury m = 3 w przeciwieństwie do zespolonych tworzą fizycznie trójdzielną gęstość energii wokół ergosfery.
              </li>
              <li>
                <strong className="text-sky-200">Pływowe deformacje oktupolowe wirujących horyzontów (Poisson–O’Sullivan–Hughes, Ashtekar–Prasad):</strong> zewnętrzne pole z niezerowym oktupolem krętu J₃ (l = 3, m = 3) moduluje krzywiznę Ricciego horyzontu w rytmie co 120° we współwirującym układzie.
              </li>
              <li>
                <strong className="text-emerald-200">Wiry kwadrupolowe cieczy, plazmy Malmberga–Penninga i MHD tokamaków (NSTX / M3D-C1):</strong> centralny lej wrzecionowy otoczony trzema satelitami przeciwnej cyrkulacji (Γ₀ = −3Γ_s, Vatistas, Crowdy) oraz wyspy magnetyczne m = 3, n = 2 ściskające rdzeń do opływowego trójkąta.
              </li>
              <li>
                <strong className="text-purple-200">Trójkąty wirów BEC, sploty nadciekłego ³He oraz hopfiony z warkoczy skyrmionowych (σ₁³, (σ₂σ₁)³) i kubicznego FeGe wzdłuż osi [111]:</strong> swobodnie wirujący węzeł trójlistny relaksuje wprost do obrysu zaokrąglonego trójkąta Reuleaux, a anizotropia krystaliczna w osi [111] obniża symetrię kołową pierścienia hopfionowego do trójkrotnej grupy 3m.
              </li>
            </ul>
          </div>
        </div>

        {/* =================================================================== */}
        {/* SEKCJA 2: ANIMACJA 1 (OBRÓT BRYŁY 3D, SUWMIARKA w = 2.00) + KONSTR. */}
        {/* =================================================================== */}
        <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs sm:text-sm font-bold text-amber-200">
                2. Animacja obrotu bryły 3D (Sekcja 2): Rzut z góry XY ze suwmiarką stałej szerokości oraz przekrój boczny XZ (Konstrukcje A, B, C)
              </div>
              <p className="text-[11px] text-slate-400 m-0 mt-0.5">
                Dokładne odwzorowanie animacji C₃ (0° → 120°) dla bazy R = 0,8, r = 1,8 (bieguny ±1,6125), porównanie trzech ścisłych konstrukcji gładkich oraz mechanizm łamania symetrii lewo–prawo i góra–dół.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([
                { id: 'A', label: 'Konstrukcja A · Podparcie C∞ (w = 2,00)' },
                { id: 'B', label: 'Konstrukcja B · Log-Sum-Exp (β = 12, w = 1,13)' },
                { id: 'C', label: 'Konstrukcja C · 6 Płatów Cyklid Dupina (G¹)' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveConstruction(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                    activeConstruction === tab.id
                      ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Kontrolki Animacji 1 i Presety JSON */}
            <div className="lg:col-span-5 space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-200 font-semibold">
                    Faza obrotu bryły C₃:
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sky-300 tabular-nums">
                      {Math.round(solidPhaseDeg)}°
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsSolidAnimating((v) => !v)}
                      className={`px-2.5 py-0.5 rounded border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                        isSolidAnimating
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      }`}
                    >
                      {isSolidAnimating ? (
                        <>
                          <Pause className="w-3 h-3" />
                          <span>Pauza</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3" />
                          <span>Animuj C₃</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={1}
                  value={solidPhaseDeg}
                  onChange={(e) => {
                    setIsSolidAnimating(false);
                    setSolidPhaseDeg(parseFloat(e.target.value));
                  }}
                  className="w-full accent-sky-400 cursor-pointer"
                />

                {/* Klatki okresowe C3 (0°, 30°, 60°, 90°, 120°) */}
                <div className="flex flex-wrap gap-1.5">
                  {ANIMATION_1_C3_FRAMES_DEG.map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => {
                        setIsSolidAnimating(false);
                        setSolidPhaseDeg(deg);
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer ${
                        Math.round(solidPhaseDeg) === deg
                          ? 'bg-sky-500/25 border-sky-400 text-sky-200 font-bold'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>

                {/* 4 Presety z JSON konfiguracji Konstrukcji A */}
                <div className="pt-1.5 border-t border-slate-800/80 space-y-1.5">
                  <div className="text-[11px] text-slate-400 font-semibold">
                    Presety z konfiguracji JSON (Sekcja 2):
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CONSTRUCTION_A_SPEC.presets.map((p) => {
                      const active =
                        activeConstruction === 'A' &&
                        Math.abs(solidPhaseDeg - p.rot_deg) < 1 &&
                        Math.abs(helicalTwist - p.helical_twist_tau) < 0.05;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setIsSolidAnimating(false);
                            setActiveConstruction('A');
                            setKappa(p.kappa);
                            setSolidPhaseDeg(p.rot_deg);
                            setHelicalTwist(p.helical_twist_tau);
                            setRotorHarmonic5(0);
                            setPearAsymmetry3(0);
                          }}
                          className={`px-2 py-1 rounded text-[10.5px] font-semibold border text-left cursor-pointer transition-colors ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Suwaki specyficzne dla wybranej konstrukcji i łamania symetrii */}
                {activeConstruction === 'A' && (
                  <>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-slate-300 font-semibold">
                        Amplituda trójdzielności κ (limit &lt; 0,125):
                      </span>
                      <span className="font-mono font-bold text-amber-300">{formatPl(kappa, 3)}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.124}
                      step={0.002}
                      value={kappa}
                      onChange={(e) => setKappa(parseFloat(e.target.value))}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </>
                )}

                {activeConstruction === 'B' && (
                  <>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-slate-300 font-semibold">
                        Parametr wygładzania Log-Sum-Exp β:
                      </span>
                      <span className="font-mono font-bold text-cyan-300">{formatPl(betaLse, 1)}</span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={40}
                      step={0.5}
                      value={betaLse}
                      onChange={(e) => setBetaLse(parseFloat(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </>
                )}

                <div className="flex items-center justify-between pt-1">
                  <span className="text-slate-300 font-semibold">
                    Skręcenie helikalne τ (łamanie góra–dół, D₃):
                  </span>
                  <span className="font-mono font-bold text-purple-300">
                    {formatPl(helicalTwist, 2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1.5}
                  max={1.5}
                  step={0.05}
                  value={helicalTwist}
                  onChange={(e) => setHelicalTwist(parseFloat(e.target.value))}
                  className="w-full accent-purple-400 cursor-pointer"
                />

                {activeConstruction === 'A' && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <div className="flex justify-between text-[10.5px] text-slate-400">
                        <span>5. harmonika wirnika ε₅:</span>
                        <span className="font-mono text-pink-300">{formatPl(rotorHarmonic5, 3)}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.035}
                        step={0.001}
                        value={rotorHarmonic5}
                        onChange={(e) => setRotorHarmonic5(parseFloat(e.target.value))}
                        className="w-full accent-pink-400 cursor-pointer"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10.5px] text-slate-400">
                        <span>Kroplowość Weyla a₃:</span>
                        <span className="font-mono text-emerald-300">{formatPl(pearAsymmetry3, 2)}</span>
                      </div>
                      <input
                        type="range"
                        min={-0.35}
                        max={0.35}
                        step={0.01}
                        value={pearAsymmetry3}
                        onChange={(e) => setPearAsymmetry3(parseFloat(e.target.value))}
                        className="w-full accent-emerald-400 cursor-pointer"
                      />
                    </div>
                  </div>
                )}

                {/* Odczyt suwmiarki i cięcia y = 0 na żywo */}
                <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 gap-1.5 text-[11px] font-mono tabular-nums text-slate-300">
                  <div>
                    Suwmiarka X: <strong className="text-rose-300">[{formatPl(anim1SvgData.res.caliperLeftX, 3)} ; +{formatPl(anim1SvgData.res.caliperRightX, 3)}]</strong>
                  </div>
                  <div>
                    Szerokość stała w: <strong className="text-emerald-300">{formatPl(anim1SvgData.res.caliperWidth, 4)}</strong>
                  </div>
                  <div>
                    Cięcie XZ (y=0): <strong className="text-sky-300">{formatPl(anim1SvgData.res.sliceNegEqX, 4)} / +{formatPl(anim1SvgData.res.slicePosEqX, 4)}</strong>
                  </div>
                  <div>
                    Bieguny ±z: <strong className="text-amber-300">±{formatPl(anim1SvgData.res.poleZ, 4)}</strong>
                  </div>
                </div>
              </div>

              {/* Karta szczegółów wybranej konstrukcji */}
              {activeConstruction === 'A' && (
                <div className="p-3.5 rounded-lg bg-amber-950/15 border border-amber-500/35 space-y-1.5 leading-relaxed text-slate-300">
                  <div className="font-bold text-amber-200">
                    Konstrukcja A: Analityczna funkcja podparcia Minkowskiego klasy C∞
                  </div>
                  <p className="m-0">
                    Rozwinięcie Fouriera h_in(z, φ) = r_sp(z)[1 + κ cos 3φ] zachowuje dokładną stałą szerokość suwmiarkową w = 2,00 na każdym kącie obrotu, a w cięciu pionowym y = 0 po jednej stronie osi leży naroże (+1,10 przy 0°), zaś po przeciwnej spłaszczony bok (−0,90). Przy φ₀ = 30° cięcie jest chwilowo symetryczne (±0,9616), a przy 60° następuje zamiana lewo–prawo (oscylacja z częstością 3Ω). Skręcenie helikalne τ = 0,90 wygina oś środków wrzeciona w kształt litery S (grupa chiralna D₃), harmonika ε₅ pochyla naroża w łopatki wirnika (C₃ₕ), a wyraz a₃ daje profil kroplowy Weyla (C₃ᵥ).
                  </p>
                </div>
              )}

              {activeConstruction === 'B' && (
                <div className="p-3.5 rounded-lg bg-sky-950/15 border border-sky-500/35 space-y-1.5 leading-relaxed text-slate-300">
                  <div className="font-bold text-sky-200">
                    Konstrukcja B: Znormalizowane spajanie Log-Sum-Exp trzech wrzecion (e = 0,5774, β = 12,0)
                  </div>
                  <p className="m-0">
                    Regularyzacja części wspólnej trzech torusów wrzecionowych przesuniętych o e = (r − R)/√3 ≈ 0,5774 (identycznej z geometrią robota Delta o zerowej platformie) usuwa ostre żebra południkowe klasy C⁰. Dla β = 12,0 promienie równikowe co 30° wynoszą naprzemiennie 0,6162 i 0,5140 (szerokość suwmiarkowa w_x = 1,1301), a wspólne bieguny przecięcia leżą na wysokości z_± = ±1,1588.
                  </p>
                </div>
              )}

              {activeConstruction === 'C' && (
                <div className="p-3.5 rounded-lg bg-purple-950/20 border border-purple-500/40 space-y-1.5 leading-relaxed text-slate-300">
                  <div className="font-bold text-purple-200">
                    Konstrukcja C (Raport 2): Sześć płatów wrzecionowych cyklid Dupina klasy G¹/C¹
                  </div>
                  <p className="m-0">
                    Naprzemienne sklejenie trzech szerokich płatów wrzecionowych o promieniu d + δ = 1,70 z trzema wąskimi płatami narożnymi o promieniu δ = 0,30 wzdłuż wspólnych kołowych linii krzywizny znosi wszystkie ostre krawędzie: rzut z góry tworzy dokładny sześciołukowy wygładzony trójkąt Reuleaux o ścisłej stałej szerokości 2,00, a w przekroju bocznym każdy profil jest dokładnym łukiem kołowym cyklidy wrzecionowej (skok krzywizny na 6 szwach wyklucza jednak klasę C²).
                  </p>
                </div>
              )}
            </div>

            {/* Podwójne okno animacji 1: Rzut z góry XY + Przekrój boczny XZ (y = 0) */}
            <div className="lg:col-span-7 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Panel XY */}
                <div className="p-3 rounded-lg bg-[#04070d] border border-slate-800 flex flex-col items-center gap-1.5">
                  <div className="text-[11px] font-bold text-slate-200 text-center">
                    Rzut z góry XY + czerwona suwmiarka stałej szerokości
                  </div>
                  <svg viewBox={`0 0 ${anim1SvgData.w} ${anim1SvgData.h}`} className="w-full max-w-[300px] h-auto">
                    {[-1, -0.5, 0, 0.5, 1].map((t) => (
                      <React.Fragment key={t}>
                        <line
                          x1={anim1SvgData.mapTopX(t)}
                          y1={12}
                          x2={anim1SvgData.mapTopX(t)}
                          y2={anim1SvgData.h - 12}
                          stroke={t === 0 ? '#334155' : '#0f172a'}
                          strokeWidth="1"
                        />
                        <line
                          x1={12}
                          y1={anim1SvgData.mapTopY(t)}
                          x2={anim1SvgData.w - 12}
                          y2={anim1SvgData.mapTopY(t)}
                          stroke={t === 0 ? '#334155' : '#0f172a'}
                          strokeWidth="1"
                        />
                      </React.Fragment>
                    ))}

                    {/* Opcjonalne 3 okręgi składowe w Konstr. B */}
                    {anim1SvgData.topComponentPaths.map((p, idx) => (
                      <path
                        key={idx}
                        d={p}
                        fill="none"
                        stroke="#475569"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                        opacity="0.7"
                      />
                    ))}

                    {/* Wygładzony trójkąt Reuleaux XY */}
                    <polygon
                      points={anim1SvgData.topInnerPoly}
                      fill="#2563eb"
                      fillOpacity="0.26"
                      stroke="#3b82f6"
                      strokeWidth="2.5"
                    />

                    {/* Suwmiarka stałej szerokości (czerwona przerywana z JSON 1) */}
                    <line
                      x1={anim1SvgData.caliperLeftSvgX}
                      y1={anim1SvgData.caliperYMin}
                      x2={anim1SvgData.caliperLeftSvgX}
                      y2={anim1SvgData.caliperYMax}
                      stroke="#dc2626"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                    />
                    <line
                      x1={anim1SvgData.caliperRightSvgX}
                      y1={anim1SvgData.caliperYMin}
                      x2={anim1SvgData.caliperRightSvgX}
                      y2={anim1SvgData.caliperYMax}
                      stroke="#dc2626"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                    />
                    <circle cx={anim1SvgData.cxTop} cy={anim1SvgData.cyTop} r="2.6" fill="#fef08a" />
                    <text x={anim1SvgData.cxTop} y={24} textAnchor="middle" fill="#f87171" fontSize="10" fontWeight="700">
                      w = {formatPl(anim1SvgData.res.caliperWidth, 2)} (stała suwmiarka)
                    </text>
                    <text x={14} y={anim1SvgData.h - 10} fill="#93c5fd" fontSize="9.5">
                      x: {formatPl(anim1SvgData.res.caliperLeftX, 2)} … +{formatPl(anim1SvgData.res.caliperRightX, 2)}
                    </text>
                  </svg>
                </div>

                {/* Panel XZ */}
                <div className="p-3 rounded-lg bg-[#04070d] border border-slate-800 flex flex-col items-center gap-1.5">
                  <div className="text-[11px] font-bold text-slate-200 text-center">
                    Przekrój boczny XZ (y = 0) · płaty toroidalne i wrzeciono
                  </div>
                  <svg viewBox={`0 0 ${anim1SvgData.w} ${anim1SvgData.h}`} className="w-full max-w-[300px] h-auto">
                    {[-2, -1, 0, 1, 2].map((tx) => (
                      <line
                        key={`vx-${tx}`}
                        x1={anim1SvgData.mapSideX(tx)}
                        y1={12}
                        x2={anim1SvgData.mapSideX(tx)}
                        y2={anim1SvgData.h - 12}
                        stroke={tx === 0 ? '#334155' : '#0f172a'}
                        strokeWidth="1"
                      />
                    ))}
                    {[-1.5, 0, 1.5].map((tz) => (
                      <line
                        key={`hz-${tz}`}
                        x1={12}
                        y1={anim1SvgData.mapSideZ(tz)}
                        x2={anim1SvgData.w - 12}
                        y2={anim1SvgData.mapSideZ(tz)}
                        stroke={tz === 0 ? '#334155' : '#0f172a'}
                        strokeWidth="1"
                      />
                    ))}

                    {/* Otaczające płaty toroidalne (kropkowane z JSON 1) */}
                    <polygon
                      points={anim1SvgData.sideRightLobePoly}
                      fill="#64748b"
                      fillOpacity="0.08"
                      stroke="#94a3b8"
                      strokeWidth="1.6"
                      strokeDasharray="3 3"
                    />
                    <polygon
                      points={anim1SvgData.sideLeftLobePoly}
                      fill="#64748b"
                      fillOpacity="0.08"
                      stroke="#94a3b8"
                      strokeWidth="1.6"
                      strokeDasharray="3 3"
                    />

                    {/* Centralne wrzeciono w przekroju XZ */}
                    <polygon
                      points={anim1SvgData.sideSpindlePoly}
                      fill="#1d4ed8"
                      fillOpacity="0.30"
                      stroke="#38bdf8"
                      strokeWidth="2.4"
                    />

                    {/* Esowata linia środków przy skręceniu helikalnym */}
                    <path
                      d={anim1SvgData.sideCenterlinePath}
                      fill="none"
                      stroke={Math.abs(helicalTwist) > 0.02 ? '#fbbf24' : '#475569'}
                      strokeWidth={Math.abs(helicalTwist) > 0.02 ? '2' : '1'}
                      strokeDasharray="4 3"
                    />

                    <circle cx={anim1SvgData.cxSide} cy={anim1SvgData.polePosSvgY} r="3" fill="#fef08a" />
                    <circle cx={anim1SvgData.cxSide} cy={anim1SvgData.poleNegSvgY} r="3" fill="#7dd3fc" />
                    <circle cx={anim1SvgData.sideEqPosSvgX} cy={anim1SvgData.cySide} r="3.4" fill="#38bdf8" />
                    <circle cx={anim1SvgData.sideEqNegSvgX} cy={anim1SvgData.cySide} r="3.4" fill="#fb7185" />

                    <text x={anim1SvgData.cxSide + 8} y={24} fill="#fef08a" fontSize="9.5" fontWeight="700">
                      z = ±{formatPl(anim1SvgData.res.poleZ, 3)}
                    </text>
                    <text x={14} y={anim1SvgData.h - 10} fill="#cbd5e1" fontSize="9.5">
                      Prawy: +{formatPl(anim1SvgData.res.slicePosEqX, 4)} · Lewy: {formatPl(anim1SvgData.res.sliceNegEqX, 4)}
                    </text>
                  </svg>
                </div>
              </div>

              {/* Podgląd zwijany konfiguracji JSON parametrów 3D z żądania użytkownika */}
              <div className="rounded-lg bg-slate-950 border border-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowGeneratorJson((v) => !v)}
                  className="w-full px-3.5 py-2 flex items-center justify-between text-[11px] font-semibold text-slate-300 hover:bg-slate-900 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Code2 className="w-3.5 h-3.5 text-amber-300" />
                    <span>Konfiguracja JSON generatora 3D (Konstrukcje A, B i C — parametry liczbowe do Three.js / WebGL)</span>
                  </span>
                  {showGeneratorJson ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
                {showGeneratorJson && (
                  <pre className="p-3 border-t border-slate-800 text-[10.5px] font-mono text-amber-100/90 overflow-x-auto max-h-64 m-0 leading-relaxed bg-[#04070d]">
                    {GENERATOR_3D_CONFIG_JSON}
                  </pre>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SEKCJA 3A: WYKRES 1 (RZUT STEREOGRAFICZNY 270° + HOPF w = 0)         */}
      {/* ===================================================================== */}
      <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-sky-500/40 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-sky-300 shrink-0" />
              <h3 className="text-xs sm:text-sm font-bold text-sky-200 m-0">
                3A. Wykres 1: Rzut stereograficzny i rozwłóknienie Hopfa trójkąta sferycznego 270°
              </h3>
            </div>
            <p className="text-[11px] text-slate-400 m-0 mt-1">
              Trzy wzajemnie prostopadłe koła wielkie (Horyzont, Południk, Pierwszy wertykał) przechodzą w trzy mimośrodowe okręgi co 120°, a w rozwłóknieniu Hopfa podnoszą się do trzech cyklid Dupina przecinających się wzdłuż włókien Villarceau.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setChart1PhiDeg(35.0);
              setChart1AlphaDeg(25);
              setIsAlphaAnimating(false);
            }}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Domyślne (35°, 25°)</span>
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-3">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">
                  Szerokość obserwatora φ:
                </span>
                <span className="font-mono font-bold text-sky-300">
                  {formatPl(chart1PhiDeg, 2)}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={90}
                step={0.01}
                value={chart1PhiDeg}
                onChange={(e) => setChart1PhiDeg(parseFloat(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
              />
              <div className="flex flex-wrap gap-1.5">
                {CHART1_PHI_PRESETS.map((preset) => {
                  const active = Math.abs(chart1PhiDeg - preset) < 0.05;
                  const lbl =
                    preset === 0
                      ? '0° Równik'
                      : preset === 90
                        ? '90° Biegun'
                        : `${formatPl(preset, preset % 1 === 0 ? 0 : 2)}°`;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setChart1PhiDeg(preset)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer transition-colors ${
                        active
                          ? 'bg-sky-500/25 border-sky-400 text-sky-200 font-bold'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">
                  Faza obrotu α (obrót układu):
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-cyan-300">
                    {Math.round(chart1AlphaDeg)}°
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsAlphaAnimating((v) => !v)}
                    className={`px-2 py-0.5 rounded border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                      isAlphaAnimating
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    }`}
                  >
                    {isAlphaAnimating ? (
                      <>
                        <Pause className="w-3 h-3" />
                        <span>Pauza</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        <span>Obracaj α</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={chart1AlphaDeg}
                onChange={(e) => {
                  setIsAlphaAnimating(false);
                  setChart1AlphaDeg(parseFloat(e.target.value));
                }}
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="flex flex-wrap gap-1.5">
                {[0, 25, 90, 180, 270].map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => {
                      setIsAlphaAnimating(false);
                      setChart1AlphaDeg(a);
                    }}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer ${
                      Math.round(chart1AlphaDeg) === a
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-bold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {a}°
                  </button>
                ))}
              </div>
            </div>
          </div>


          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-800/80">
            {[
              {
                label: 'Trójkąt 270° / rdzeń 3D',
                active: showCoreLayer,
                toggle: () => setShowCoreLayer((v) => !v),
                cls: 'border-slate-400/70 text-slate-100 bg-slate-800/80',
              },
              {
                label: 'Horyzont (H, C₀)',
                active: showHorizonLayer,
                toggle: () => setShowHorizonLayer((v) => !v),
                cls: 'border-sky-400/70 text-sky-200 bg-sky-500/20',
              },
              {
                label: 'Południk (M, C₁)',
                active: showMeridianLayer,
                toggle: () => setShowMeridianLayer((v) => !v),
                cls: 'border-pink-400/70 text-pink-200 bg-pink-500/20',
              },
              {
                label: 'I wertykał (PV, C₂)',
                active: showPrimeVerticalLayer,
                toggle: () => setShowPrimeVerticalLayer((v) => !v),
                cls: 'border-amber-400/70 text-amber-200 bg-amber-500/20',
              },
              {
                label: 'Koło 23,44° (E) i węzły',
                active: showInclinedCircleLayer,
                toggle: () => setShowInclinedCircleLayer((v) => !v),
                cls: 'border-cyan-400/70 text-cyan-200 bg-cyan-500/20',
              },
              {
                label: 'Koła Hopfa–Villarceau',
                active: showHopfVillarceauLayer,
                toggle: () => setShowHopfVillarceauLayer((v) => !v),
                cls: 'border-purple-400/70 text-purple-200 bg-purple-500/20',
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.toggle}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold border flex items-center gap-1 cursor-pointer transition-colors ${
                  item.active
                    ? item.cls
                    : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
                }`}
              >
                {item.active ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* PANEL 1: RZUT STEREOGRAFICZNY */}
        <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs sm:text-sm font-bold text-slate-100">
              Panel 1: Symetryczny rzut stereograficzny S² → R² (trójkąt krzywoliniowy 90° + 90° + 90° = 270°)
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              R_st = √3 ≈ 1,7321 · D_st = √2 ≈ 1,4142 · rozstaw 120°
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-8 flex justify-center bg-[#04070d] rounded-xl border border-slate-800/90 p-2">
              <svg
                viewBox={`0 0 ${chart1Panel1.svgSize} ${chart1Panel1.svgSize}`}
                className="w-full max-w-[460px] h-auto"
              >
                <defs>
                  <clipPath id="stereo-clip-box">
                    <rect
                      x="8"
                      y="8"
                      width={chart1Panel1.svgSize - 16}
                      height={chart1Panel1.svgSize - 16}
                      rx="8"
                    />
                  </clipPath>
                </defs>

                <g clipPath="url(#stereo-clip-box)">
                  {[-3, -2, -1, 0, 1, 2, 3].map((tick) => (
                    <React.Fragment key={tick}>
                      <line
                        x1={chart1Panel1.mapU(tick)}
                        y1={8}
                        x2={chart1Panel1.mapU(tick)}
                        y2={chart1Panel1.svgSize - 8}
                        stroke={tick === 0 ? '#334155' : '#0f172a'}
                        strokeWidth={tick === 0 ? 1.2 : 1}
                      />
                      <line
                        x1={8}
                        y1={chart1Panel1.mapV(tick)}
                        x2={chart1Panel1.svgSize - 8}
                        y2={chart1Panel1.mapV(tick)}
                        stroke={tick === 0 ? '#334155' : '#0f172a'}
                        strokeWidth={tick === 0 ? 1.2 : 1}
                      />
                    </React.Fragment>
                  ))}

                  <circle
                    cx={chart1Panel1.cx}
                    cy={chart1Panel1.cy}
                    r={1 * chart1Panel1.pxPerUnit}
                    fill="none"
                    stroke="#475569"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />

                  {showCoreLayer && (
                    <path
                      d={chart1Panel1.corePathD}
                      fill="#94a3b8"
                      fillOpacity="0.2"
                      stroke="#f8fafc"
                      strokeWidth="2.2"
                    />
                  )}

                  {chart1Panel1.baseCircles.map((c) => {
                    const visible =
                      (c.id === 'H' && showHorizonLayer) ||
                      (c.id === 'M' && showMeridianLayer) ||
                      (c.id === 'PV' && showPrimeVerticalLayer);
                    if (!visible) return null;
                    return (
                      <g key={c.id}>
                        <circle
                          cx={c.svgCx}
                          cy={c.svgCy}
                          r={c.svgR}
                          fill="none"
                          stroke={c.color}
                          strokeWidth="2"
                        />
                        <circle cx={c.svgCx} cy={c.svgCy} r="3" fill={c.color} />
                        <text
                          x={c.svgCx + 6}
                          y={c.svgCy - 5}
                          fill={c.color}
                          fontSize="10"
                          fontWeight="600"
                        >
                          {c.id}
                        </text>
                      </g>
                    );
                  })}

                  {showInclinedCircleLayer && (
                    <>
                      {chart1Panel1.eCircle.isLineDegenerate ? (
                        <line
                          x1={chart1Panel1.eCircle.lineX1}
                          y1={chart1Panel1.eCircle.lineY1}
                          x2={chart1Panel1.eCircle.lineX2}
                          y2={chart1Panel1.eCircle.lineY2}
                          stroke="#22d3ee"
                          strokeWidth="2"
                          strokeDasharray="6 4"
                        />
                      ) : (
                        <circle
                          cx={chart1Panel1.eCircle.svgCx}
                          cy={chart1Panel1.eCircle.svgCy}
                          r={chart1Panel1.eCircle.svgR}
                          fill="none"
                          stroke="#22d3ee"
                          strokeWidth="2"
                          strokeDasharray="6 4"
                        />
                      )}

                      {chart1Panel1.nodes.map((nd) => (
                        <g key={nd.key}>
                          <circle
                            cx={nd.svgX}
                            cy={nd.svgY}
                            r="4.2"
                            fill="#05070a"
                            stroke={nd.color}
                            strokeWidth="2"
                          />
                        </g>
                      ))}
                    </>
                  )}

                  <circle cx={chart1Panel1.cx} cy={chart1Panel1.cy} r="2.5" fill="#e2e8f0" />
                  {showCoreLayer && (
                    <text
                      x={chart1Panel1.cx}
                      y={chart1Panel1.cy - 6}
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="10.5"
                      fontWeight="700"
                    >
                      270°
                    </text>
                  )}
                </g>

                <text x="16" y="22" fill="#94a3b8" fontSize="10">
                  u, v (rzut z antypodu środka oktantu)
                </text>
              </svg>
            </div>

            <div className="lg:col-span-4 space-y-2.5 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="font-bold text-slate-100">Niezmienniki konforemne</div>
                <div className="text-slate-300 space-y-1 font-mono tabular-nums text-[11px]">
                  <div>Promień trzech kół bazowych: √3 ≈ 1,7321</div>
                  <div>Mimośród środków co 120°: √2 ≈ 1,4142</div>
                  <div>Tożsamość kół wielkich: R² − D² = 3 − 2 = 1</div>
                  <div>Stosunek R_st / d: 1 / √2 ≈ 0,7071</div>
                  <div>Promień wierzchołków rdzenia: (√6 − √2)/2 ≈ 0,5176</div>
                  <div>Suma kątów trójkąta: 3 × 90° = 270°</div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-cyan-950/20 border border-cyan-500/35 space-y-1.5">
                <div className="font-bold text-cyan-200">
                  Bieżące koło wielkie nachylone o 23,44° (E)
                </div>
                <div className="text-slate-300 space-y-1 font-mono tabular-nums text-[11px]">
                  <div>
                    Składowa na oś rzutu (nz):{' '}
                    <strong className="text-white">{formatPl(chart1Panel1.eCircle.nz, 4)}</strong>
                  </div>
                  <div>
                    Promień rzutu (1 / |nz|):{' '}
                    <strong className="text-cyan-300">
                      {chart1Panel1.eCircle.isLineDegenerate
                        ? '∞ (prosta przez środek)'
                        : formatPl(chart1Panel1.eCircle.radius, 3)}
                    </strong>
                  </div>
                  <div>
                    Widoczne węzły przecięć na wykresie:{' '}
                    <strong className="text-amber-200">{chart1Panel1.nodes.length} / 6</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* PANEL 2: PODNIESIENIE HOPFA */}
        <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs sm:text-sm font-bold text-slate-100">
              Panel 2: Podniesienie Hopfa S³ → R³ — przekrój równikowy (w = 0) trzech cyklid Dupina C₀, C₁, C₂
            </div>
            <span className="text-[11px] font-mono text-purple-200">
              Rdzeń trójdzielny R ∈ [0,1551 ; 0,2435] · Koła Hopfa–Villarceau R_fib ≈ 2,1753
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-3 rounded-xl bg-[#04070d] border border-slate-800/90 flex flex-col items-center gap-2">
              <div className="text-[11px] font-semibold text-slate-200">
                Pełny przekrój równikowy trzech cyklid co 120° (skala pełnych płatów)
              </div>
              <svg
                viewBox={`0 0 ${chart1Panel2.fullView.size} ${chart1Panel2.fullView.size}`}
                className="w-full max-w-[330px] h-auto"
              >
                <line
                  x1="10"
                  y1={chart1Panel2.fullView.cy}
                  x2={chart1Panel2.fullView.size - 10}
                  y2={chart1Panel2.fullView.cy}
                  stroke="#1e293b"
                  strokeWidth="1"
                />
                <line
                  x1={chart1Panel2.fullView.cx}
                  y1="10"
                  x2={chart1Panel2.fullView.cx}
                  y2={chart1Panel2.fullView.size - 10}
                  stroke="#1e293b"
                  strokeWidth="1"
                />

                {chart1Panel2.fullView.cyclids.map((cyc, k) => {
                  const vis =
                    (k === 0 && showHorizonLayer) ||
                    (k === 1 && showMeridianLayer) ||
                    (k === 2 && showPrimeVerticalLayer);
                  return (
                    <React.Fragment key={cyc.id}>
                      {vis && (
                        <>
                          <path
                            d={cyc.outerPath}
                            fill={cyc.color}
                            fillOpacity="0.06"
                            stroke={cyc.color}
                            strokeWidth="1.6"
                          />
                          <path
                            d={cyc.innerPath}
                            fill="none"
                            stroke={cyc.color}
                            strokeWidth="1.2"
                            opacity="0.7"
                          />
                        </>
                      )}
                      {showHopfVillarceauLayer && (
                        <path
                          d={cyc.villarceauPath}
                          fill="none"
                          stroke="#c084fc"
                          strokeWidth="1.25"
                          strokeDasharray="4 3"
                          opacity="0.85"
                        />
                      )}
                    </React.Fragment>
                  );
                })}

                {showCoreLayer && (
                  <path
                    d={chart1Panel2.fullView.corePath}
                    fill="#38bdf8"
                    fillOpacity="0.45"
                    stroke="#f8fafc"
                    strokeWidth="1.4"
                  />
                )}

                <rect
                  x={chart1Panel2.fullView.cx - 0.72 * chart1Panel2.fullView.pxPerUnit}
                  y={chart1Panel2.fullView.cy - 0.72 * chart1Panel2.fullView.pxPerUnit}
                  width={1.44 * chart1Panel2.fullView.pxPerUnit}
                  height={1.44 * chart1Panel2.fullView.pxPerUnit}
                  fill="none"
                  stroke="#94a3b8"
                  strokeDasharray="2 2"
                  strokeWidth="1"
                />
              </svg>
            </div>

            <div className="p-3 rounded-xl bg-[#04070d] border border-purple-500/35 flex flex-col items-center gap-2">
              <div className="text-[11px] font-semibold text-purple-200">
                Zbliżenie 10× wokół osi pionowej w: trójdzielny rdzeń centralny i styk włókien Villarceau
              </div>
              <svg
                viewBox={`0 0 ${chart1Panel2.zoomView.size} ${chart1Panel2.zoomView.size}`}
                className="w-full max-w-[330px] h-auto"
              >
                <defs>
                  <clipPath id="hopf-zoom-clip">
                    <rect
                      x="8"
                      y="8"
                      width={chart1Panel2.zoomView.size - 16}
                      height={chart1Panel2.zoomView.size - 16}
                      rx="6"
                    />
                  </clipPath>
                </defs>
                <g clipPath="url(#hopf-zoom-clip)">
                  <line
                    x1="8"
                    y1={chart1Panel2.zoomView.cy}
                    x2={chart1Panel2.zoomView.size - 8}
                    y2={chart1Panel2.zoomView.cy}
                    stroke="#1e293b"
                    strokeWidth="1"
                  />
                  <line
                    x1={chart1Panel2.zoomView.cx}
                    y1="8"
                    x2={chart1Panel2.zoomView.cx}
                    y2={chart1Panel2.zoomView.size - 8}
                    stroke="#1e293b"
                    strokeWidth="1"
                  />

                  {chart1Panel2.zoomView.cyclids.map((cyc, k) => {
                    const vis =
                      (k === 0 && showHorizonLayer) ||
                      (k === 1 && showMeridianLayer) ||
                      (k === 2 && showPrimeVerticalLayer);
                    return (
                      <React.Fragment key={cyc.id}>
                        {vis && (
                          <path
                            d={cyc.innerPath}
                            fill="none"
                            stroke={cyc.color}
                            strokeWidth="2"
                          />
                        )}
                        {showHopfVillarceauLayer && (
                          <path
                            d={cyc.villarceauPath}
                            fill="none"
                            stroke="#c084fc"
                            strokeWidth="1.6"
                            strokeDasharray="5 3"
                          />
                        )}
                      </React.Fragment>
                    );
                  })}

                  {showCoreLayer && (
                    <path
                      d={chart1Panel2.zoomView.corePath}
                      fill="#38bdf8"
                      fillOpacity="0.28"
                      stroke="#f8fafc"
                      strokeWidth="2.2"
                    />
                  )}

                  <circle cx={chart1Panel2.zoomView.cx} cy={chart1Panel2.zoomView.cy} r="3" fill="#fef08a" />
                  <text
                    x={chart1Panel2.zoomView.cx + 8}
                    y={chart1Panel2.zoomView.cy - 6}
                    fill="#fef08a"
                    fontSize="10.5"
                    fontWeight="700"
                  >
                    Oś w
                  </text>
                </g>
              </svg>

              <div className="w-full p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 text-[11px] font-mono tabular-nums text-slate-300 flex flex-wrap gap-x-4 gap-y-1 justify-center">
                <span>
                  Promień min. boku: <strong className="text-sky-300">{formatPl(HOPF_CORE_MIN, 4)}</strong>
                </span>
                <span>
                  Promień naroża: <strong className="text-amber-300">{formatPl(HOPF_CORE_MAX, 4)}</strong>
                </span>
                <span>
                  Koła Villarceau 3D: <strong className="text-purple-300">R_fib ≈ {formatPl(HOPF_R_FIB, 4)}</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SEKCJA 3B: APLIKACJA ZE STR. 17 RAPORTU 2 (OKTANT 270° <-> REULEAUX)  */}
      {/* ===================================================================== */}
      <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-emerald-300 shrink-0" />
              <h3 className="text-xs sm:text-sm font-bold text-emerald-200 m-0">
                3B. Rzut stereograficzny trzech ortogonalnych kół wielkich tworzy trzy mimośrodowe okręgi co 120° z rodziny Reuleaux
              </h3>
            </div>
            <p className="text-[11px] text-slate-400 m-0 mt-1">
              Oba układy należą do jednej rodziny kół o środkach O₁, O₂, O₃ rozstawionych co 120° (e = √2 ≈ 1,4142, bok d = √6 ≈ 2,4495). Dla R_c / d = 0,7071 otrzymujemy konforemny rzut oktantu 270° (3 × 90°), dla 1,0000 wierzchołki trafiają dokładnie w O₁, O₂, O₃ (trójkąt Reuleaux 360°), a wyższe wartości przechodzą w zaokrąglony rdzeń wiru (&gt; 360°).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowFourthCircleSec3((v) => !v)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                showFourthCircleSec3
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              {showFourthCircleSec3 ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>Pierścień 23,44°</span>
            </button>
            <button
              type="button"
              onClick={() => setShowFamilyCirclesSec3((v) => !v)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                showFamilyCirclesSec3
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              {showFamilyCirclesSec3 ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span>3 okręgi R_c</span>
            </button>
            <button
              type="button"
              onClick={() => setSec3FitAllCircles((v) => !v)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                sec3FitAllCircles
                  ? 'bg-purple-500/20 border-purple-400/60 text-purple-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              {sec3FitAllCircles ? 'Skala 1:1' : 'Pełny kadr R_c'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsEtaAnimating(false);
                setEtaValue(1 / SQRT2);
                setSec3ThetaDeg(25);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset (270°)</span>
            </button>
          </div>
        </div>

        {/* PANEL A · RZUT KONFOREMNY ZE SFERY JEDNOSTKOWEJ (SKALA 1:1) + LEGENDA (STR. 17) */}
        <div className="p-3.5 rounded-xl bg-slate-900/50 border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold tracking-wide text-slate-200 uppercase">
                PANEL A · RZUT KONFOREMNY ZE SFERY JEDNOSTKOWEJ (SKALA 1:1)
              </div>
              <div className="text-[11px] text-slate-400">
                Wycentrowanie na środku oktantu sferycznego · przecięcia pod kątem 90° · nałożony kontur rodziny R_c / d
              </div>
            </div>
            <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
              R_c / d = {formatPl(anim2EtaData.state.eta, 4)} · α = {formatPl(anim2EtaData.state.cornerAngleDeg, 2)}° · 3α = {formatPl(anim2EtaData.state.angleSumDeg, 2)}°
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            {/* Lewa kolumna: 1:1 SVG rzutu konforemnego */}
            <div className="lg:col-span-7 flex justify-center bg-[#04070d] rounded-xl border border-slate-800/90 p-2">
              <svg
                viewBox={`0 0 ${anim2EtaData.size} ${anim2EtaData.size}`}
                className="w-full max-w-[440px] h-auto"
              >
                <defs>
                  <clipPath id="eta-family-clip">
                    <rect
                      x="8"
                      y="8"
                      width={anim2EtaData.size - 16}
                      height={anim2EtaData.size - 16}
                      rx="8"
                    />
                  </clipPath>
                </defs>

                <g clipPath="url(#eta-family-clip)">
                  {/* Siatka współrzędnych i osie u, v */}
                  {anim2EtaData.gridTicks.map((t) => (
                    <React.Fragment key={`grid-${t}`}>
                      <line
                        x1={anim2EtaData.mapU(t)}
                        y1={8}
                        x2={anim2EtaData.mapU(t)}
                        y2={anim2EtaData.size - 8}
                        stroke={t === 0 ? '#334155' : '#0f172a'}
                        strokeWidth={t === 0 ? 1.2 : 1}
                      />
                      <line
                        x1={8}
                        y1={anim2EtaData.mapV(t)}
                        x2={anim2EtaData.size - 8}
                        y2={anim2EtaData.mapV(t)}
                        stroke={t === 0 ? '#334155' : '#0f172a'}
                        strokeWidth={t === 0 ? 1.2 : 1}
                      />
                      {t !== 0 && (
                        <>
                          <text
                            x={anim2EtaData.mapU(t)}
                            y={anim2EtaData.cy + 12}
                            textAnchor="middle"
                            fill="#64748b"
                            fontSize="8.5"
                          >
                            {t}
                          </text>
                          <text
                            x={anim2EtaData.cx - 8}
                            y={anim2EtaData.mapV(t) + 3}
                            textAnchor="end"
                            fill="#64748b"
                            fontSize="8.5"
                          >
                            {t}
                          </text>
                        </>
                      )}
                    </React.Fragment>
                  ))}

                  <text x={anim2EtaData.size - 16} y={anim2EtaData.cy - 6} textAnchor="end" fill="#94a3b8" fontSize="10" fontStyle="italic">
                    u
                  </text>
                  <text x={anim2EtaData.cx + 8} y={20} fill="#94a3b8" fontSize="10" fontStyle="italic">
                    v
                  </text>

                  {/* Równik rzutu stereograficznego R = 1 */}
                  <circle
                    cx={anim2EtaData.cx}
                    cy={anim2EtaData.cy}
                    r={1 * anim2EtaData.scale}
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={anim2EtaData.mapU(0.76)}
                    y={anim2EtaData.mapV(0.84)}
                    fill="#94a3b8"
                    fontSize="9"
                    fontWeight="600"
                  >
                    R = 1
                  </text>

                  {/* 3 bazowe okręgi konforemne O₁, O₂, O₃ (R_c = √3 ≈ 1,7321) */}
                  {anim2EtaData.baseCirclesSvg.map((c) => (
                    <g key={`base-${c.id}`}>
                      <circle
                        cx={c.svgCx}
                        cy={c.svgCy}
                        r={c.svgR}
                        fill="none"
                        stroke={c.strokeHex}
                        strokeWidth="2.1"
                      />
                      <circle cx={c.svgCx} cy={c.svgCy} r="3.4" fill={c.strokeHex} />
                    </g>
                  ))}

                  {/* Podpisy O₁/O₂/O₃ oraz Horyzont / Południk / I wertykał bez kolizji */}
                  <text
                    x={anim2EtaData.baseCirclesSvg[0].svgCx + 6}
                    y={anim2EtaData.baseCirclesSvg[0].svgCy - 6}
                    fill="#60a5fa"
                    fontSize="10"
                    fontWeight="700"
                  >
                    O₁
                  </text>
                  <text
                    x={anim2EtaData.baseCirclesSvg[1].svgCx - 16}
                    y={anim2EtaData.baseCirclesSvg[1].svgCy - 6}
                    fill="#f472b6"
                    fontSize="10"
                    fontWeight="700"
                  >
                    O₂
                  </text>
                  <text
                    x={anim2EtaData.baseCirclesSvg[2].svgCx - 16}
                    y={anim2EtaData.baseCirclesSvg[2].svgCy + 14}
                    fill="#fb923c"
                    fontSize="10"
                    fontWeight="700"
                  >
                    O₃
                  </text>

                  <text
                    x={anim2EtaData.mapU(2.65)}
                    y={anim2EtaData.mapV(1.48)}
                    fill="#60a5fa"
                    fontSize="10"
                    fontWeight="700"
                  >
                    Horyzont
                  </text>
                  <text
                    x={anim2EtaData.mapU(-2.05)}
                    y={anim2EtaData.mapV(3.06)}
                    textAnchor="middle"
                    fill="#f472b6"
                    fontSize="10"
                    fontWeight="700"
                  >
                    Południk
                  </text>
                  <text
                    x={anim2EtaData.mapU(-2.55)}
                    y={anim2EtaData.mapV(-2.85)}
                    textAnchor="middle"
                    fill="#fb923c"
                    fontSize="10"
                    fontWeight="700"
                  >
                    I wertykał
                  </text>

                  {/* Dynamiczne 3 okręgi rodziny R_c = η · d (przerywane, gdy η ≠ 0,7071) */}
                  {showFamilyCirclesSec3 &&
                    Math.abs(anim2EtaData.state.eta - 1 / SQRT2) > 0.006 &&
                    anim2EtaData.familyCirclesSvg.map((c) => (
                      <circle
                        key={`fam-${c.id}`}
                        cx={c.svgCx}
                        cy={c.svgCy}
                        r={c.svgR}
                        fill="none"
                        stroke={c.strokeHex}
                        strokeOpacity="0.48"
                        strokeWidth="1.4"
                        strokeDasharray="5 4"
                      />
                    ))}

                  {/* Bazowy oktant 270° + trzy dokładne znaczniki kąta prostego 90° */}
                  <path
                    d={anim2EtaData.octant270Path}
                    fill="#94a3b8"
                    fillOpacity="0.14"
                    stroke="#e2e8f0"
                    strokeWidth="1.6"
                  />
                  {anim2EtaData.octantRightAnglesSvg.map((pts, idx) => (
                    <polyline
                      key={`ra-${idx}`}
                      points={pts}
                      fill="none"
                      stroke="#cbd5e1"
                      strokeWidth="1.2"
                    />
                  ))}

                  {/* Szmaragdowy nałożony kontur części wspólnej dla wybranego η = R_c / d */}
                  <path
                    d={anim2EtaData.corePath}
                    fill="#10b981"
                    fillOpacity="0.22"
                    stroke="#10b981"
                    strokeWidth="2.6"
                  />

                  {/* Podkreślone 3 wierzchołki konturu (przy η = 1,000 trafiają w O₁, O₂, O₃) */}
                  {anim2EtaData.verticesSvg.map((v) => (
                    <circle
                      key={v.id}
                      cx={v.svgX}
                      cy={v.svgY}
                      r="3.4"
                      fill="#10b981"
                      stroke="#ecfdf5"
                      strokeWidth="1.3"
                    />
                  ))}

                  {/* 4. koło wielkie nachylone o 23,44° + 6 węzłów przecięć z O₁, O₂, O₃ */}
                  {showFourthCircleSec3 && (
                    <>
                      {anim2EtaData.fourthSvg.isLineDegenerate ? (
                        <line
                          x1={anim2EtaData.fourthSvg.lineX1}
                          y1={anim2EtaData.fourthSvg.lineY1}
                          x2={anim2EtaData.fourthSvg.lineX2}
                          y2={anim2EtaData.fourthSvg.lineY2}
                          stroke="#06b6d4"
                          strokeWidth="2"
                          strokeDasharray="6 4"
                        />
                      ) : (
                        <circle
                          cx={anim2EtaData.fourthSvg.svgCx}
                          cy={anim2EtaData.fourthSvg.svgCy}
                          r={anim2EtaData.fourthSvg.svgR}
                          fill="none"
                          stroke="#06b6d4"
                          strokeWidth="2"
                          strokeDasharray="6 4"
                        />
                      )}

                      {anim2EtaData.fourthNodesSvg.map((nd) => (
                        <circle
                          key={nd.key}
                          cx={nd.svgX}
                          cy={nd.svgY}
                          r="4.2"
                          fill={nd.color}
                          stroke="#05070a"
                          strokeWidth="1.5"
                        />

                      ))}

                      {!anim2EtaData.fourthSvg.isLineDegenerate && (
                        <text
                          x={anim2EtaData.fourthSvg.labelX}
                          y={anim2EtaData.fourthSvg.labelY}
                          fill="#22d3ee"
                          fontSize="9.5"
                          fontWeight="700"
                        >
                          Pierścień 23,44°
                        </text>
                      )}
                    </>
                  )}

                  {/* Środek (0,0) i etykieta 270° */}
                  <circle cx={anim2EtaData.cx} cy={anim2EtaData.cy} r="2.4" fill="#f8fafc" />
                  <text
                    x={anim2EtaData.cx}
                    y={anim2EtaData.cy - 8}
                    textAnchor="middle"
                    fill="#f8fafc"
                    fontSize="10"
                    fontWeight="700"
                  >
                    270°
                  </text>
                </g>

                {/* Odznaka aktywnego konturu nałożonego */}
                <rect
                  x="14"
                  y="14"
                  width="150"
                  height="22"
                  rx="5"
                  fill="#09131f"
                  fillOpacity="0.88"
                  stroke="#10b981"
                  strokeOpacity="0.6"
                />
                <text x="22" y="29" fill="#6ee7b7" fontSize="9.5" fontWeight="700">
                  Kontur 3α = {formatPl(anim2EtaData.state.angleSumDeg, 2)}°
                </text>
              </svg>
            </div>

            {/* Prawa kolumna: Parametry rzutu konforemnego i kompletna legenda (str. 17 Raportu 2) */}
            <div className="lg:col-span-5 space-y-2.5 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="font-bold text-slate-100">Parametry rzutu konforemnego</div>
                <div className="text-[11px] font-mono tabular-nums text-slate-300 space-y-0.5">
                  <div>Promień kół bazowych: R_c = √3 ≈ 1,7321</div>
                  <div>Rozstaw środków: d = √6 ≈ 2,4495 (co 120°)</div>
                </div>

                <div className="pt-2 border-t border-slate-800/80 space-y-1.5 text-[11px]">
                  <div className="flex items-start gap-2">
                    <span className="w-3.5 h-0.5 bg-blue-500 mt-2 shrink-0" />
                    <div>
                      <div className="font-semibold text-blue-300">O₁ · Okrąg Horyzontu (0°)</div>
                      <div className="text-slate-400 font-mono text-[10.5px]">środek (1,4142; 0) · R = 1,7321</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-3.5 h-0.5 bg-pink-500 mt-2 shrink-0" />
                    <div>
                      <div className="font-semibold text-pink-300">O₂ · Okrąg Południka (120°)</div>
                      <div className="text-slate-400 font-mono text-[10.5px]">środek (−0,7071; 1,2247) · R = 1,7321</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-3.5 h-0.5 bg-orange-500 mt-2 shrink-0" />
                    <div>
                      <div className="font-semibold text-orange-300">O₃ · Pierwszy Wertykał (240°)</div>
                      <div className="text-slate-400 font-mono text-[10.5px]">środek (−0,7071; −1,2247) · R = 1,7321</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2 pt-0.5">
                    <span className="w-3.5 h-0.5 border-t-2 border-dashed border-cyan-400 mt-2 shrink-0" />
                    <div>
                      <div className="font-semibold text-cyan-300">Koło wielkie nachylone o 23,44°</div>
                      <div className="text-slate-400 font-mono text-[10.5px]">
                        φ = 35,26°, θ = {sec3ThetaDeg}° · {anim2EtaData.fourthNodesSvg.length} / 6 węzłów (3 pary)
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-3.5 h-0.5 border-t border-dotted border-slate-400 mt-2 shrink-0" />
                    <div className="text-slate-300">
                      Równik rzutu stereograficznego (okrąg jednostkowy R = 1 w (0; 0))
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-3 h-3 rounded-sm border border-slate-200 bg-slate-400/20 mt-0.5 shrink-0" />
                    <div className="text-slate-200 font-semibold">
                      Część wspólna (0,7071): 3 × 90° = 270°
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-3 h-3 rounded-sm border-2 border-emerald-400 bg-emerald-500/25 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-emerald-300 font-semibold">
                        Nałożony kontur rodziny R_c / d
                      </div>
                      <div className="text-slate-400 text-[10.5px]">
                        Dla R_c / d = 1,0000 wierzchołki trafiają dokładnie w O₁, O₂, O₃.
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Regulacja fazy azymutalnej θ dla 4. koła 23,44° */}
              <div className="p-3 rounded-xl bg-cyan-950/20 border border-cyan-500/30 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-cyan-200">
                    Kąt obrotu θ (4. koło 23,44°):
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-cyan-300">{sec3ThetaDeg}°</span>
                    {sec3ThetaDeg !== 25 && (
                      <button
                        type="button"
                        onClick={() => setSec3ThetaDeg(25)}
                        className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-300 cursor-pointer"
                      >
                        25°
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={1}
                  value={sec3ThetaDeg}
                  onChange={(e) => setSec3ThetaDeg(parseInt(e.target.value, 10))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* PASEK STEROWANIA η = R_c / d + PLAY/PAUZA + PRESETY */}
        <div className="p-3.5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-200">
                Stosunek R_c / d =
              </span>
              <span className="font-mono font-bold text-sky-300 text-sm tabular-nums">
                {formatPl(etaValue, 4)}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 font-mono text-[11px] text-amber-300 tabular-nums">
                Wierzchołek α: {formatPl(anim2EtaData.state.cornerAngleDeg, 2)}°
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 font-mono text-[11px] text-emerald-300 tabular-nums">
                Suma 3α: {formatPl(anim2EtaData.state.angleSumDeg, 2)}°
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsEtaAnimating(false);
                  setEtaValue(1 / SQRT2);
                }}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  Math.abs(etaValue - 1 / SQRT2) < 0.015
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-slate-950 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                Oktant 270° (0,7071)
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEtaAnimating(false);
                  setEtaValue(1.0);
                }}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  Math.abs(etaValue - 1.0) < 0.015
                    ? 'bg-pink-500/20 border-pink-400 text-pink-200'
                    : 'bg-slate-950 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                Reuleaux 360° (1,0000)
              </button>
              <button
                type="button"
                onClick={() => setIsEtaAnimating((v) => !v)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                  isEtaAnimating
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                    : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                }`}
              >
                {isEtaAnimating ? (
                  <>
                    <Pause className="w-3 h-3" />
                    <span>Pauza</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3" />
                    <span>Play przejście</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <input
            type="range"
            min={0.6}
            max={2.0}
            step={0.001}
            value={etaValue}
            onChange={(e) => {
              setIsEtaAnimating(false);
              setEtaValue(parseFloat(e.target.value));
            }}
            className="w-full accent-sky-400 cursor-pointer"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {ETA_FAMILY_PRESETS.map((preset) => {
                const active = Math.abs(etaValue - preset.eta) < 0.012;
                return (
                  <button
                    key={preset.shortLabel}
                    type="button"
                    onClick={() => {
                      setIsEtaAnimating(false);
                      setEtaValue(preset.eta);
                    }}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer transition-colors ${
                      active
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-bold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {preset.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2 text-[11px] font-mono tabular-nums text-slate-300">
              <span>
                Promień R_c = <strong className="text-white">{formatPl(anim2EtaData.state.circleRadiusRc, 4)}</strong>
              </span>
              <span>·</span>
              <span>
                Wierzchołek x_v = <strong className="text-emerald-300">{formatPl(anim2EtaData.state.vertexRadiusUv, 4)}</strong> (x_v/e = {formatPl(anim2EtaData.state.vertexRatioOverE, 4)})
              </span>
            </div>
          </div>
        </div>

        {/* PANEL B · PRZEJŚCIE GEOMETRYCZNE RODZINY TRZECH KÓŁ CO 120° (PEŁNA SZEROKOŚĆ, HOVER LIVE) */}
        <div className="p-3.5 rounded-xl bg-[#04070d] border border-slate-800 space-y-2">
          <div>
            <div className="text-[11px] font-bold tracking-wide text-slate-200 uppercase">
              PANEL B · PRZEJŚCIE GEOMETRYCZNE RODZINY TRZECH KÓŁ CO 120°
            </div>
            <div className="text-[11px] text-slate-400">
              Najedź kursorem na wykres lub użyj suwaka, aby porównać kontur części wspólnej
            </div>
          </div>

          <svg
            viewBox={`0 0 ${anim2EtaData.anglePlot.cW} ${anim2EtaData.anglePlot.cH}`}
            onMouseDown={handleAnglePlotPointer}
            onMouseMove={handleAnglePlotPointer}
            className="w-full h-auto cursor-ew-resize select-none"
          >
            {/* Linie siatki Y: 180°, 270°, 360°, 420°, 480° */}
            {[180, 270, 360, 420, 480].map((deg) => (
              <g key={`y-${deg}`}>
                <line
                  x1={anim2EtaData.anglePlot.padL}
                  y1={anim2EtaData.anglePlot.mapAngY(deg)}
                  x2={anim2EtaData.anglePlot.cW - anim2EtaData.anglePlot.padR}
                  y2={anim2EtaData.anglePlot.mapAngY(deg)}
                  stroke={deg === 270 || deg === 360 ? '#475569' : '#1e293b'}
                  strokeWidth={deg === 270 || deg === 360 ? 1.2 : 1}
                  strokeDasharray={deg === 270 || deg === 360 ? '4 4' : undefined}
                />
                <text
                  x={anim2EtaData.anglePlot.padL - 8}
                  y={anim2EtaData.anglePlot.mapAngY(deg) + 3.5}
                  textAnchor="end"
                  fill={deg === 360 ? '#f472b6' : deg === 270 ? '#fb923c' : '#94a3b8'}
                  fontSize="10"
                  fontWeight={deg === 270 || deg === 360 ? '700' : '400'}
                >
                  {deg}°
                </text>
              </g>
            ))}

            {/* Linie siatki X: 0,6 · 0,7071 · 0,8 · 1,0 · 1,2 · 1,4 · 1,6 · 1,8 · 2,0 */}
            {[0.6, 0.7071, 0.8, 1.0, 1.2, 1.4, 1.6, 1.8, 2.0].map((tick) => {
              const isKey = tick === 0.7071 || tick === 1.0;
              return (
                <g key={`x-${tick}`}>
                  <line
                    x1={anim2EtaData.anglePlot.mapEtaX(tick)}
                    y1={anim2EtaData.anglePlot.padT}
                    x2={anim2EtaData.anglePlot.mapEtaX(tick)}
                    y2={anim2EtaData.anglePlot.padT + anim2EtaData.anglePlot.pH}
                    stroke={isKey ? '#334155' : '#1e293b'}
                    strokeWidth="1"
                    strokeDasharray={isKey ? '4 4' : undefined}
                  />
                  <text
                    x={anim2EtaData.anglePlot.mapEtaX(tick)}
                    y={anim2EtaData.anglePlot.padT + anim2EtaData.anglePlot.pH + 16}
                    textAnchor="middle"
                    fill={tick === 0.7071 ? '#fb923c' : tick === 1.0 ? '#f472b6' : '#94a3b8'}
                    fontSize="9.5"
                    fontWeight={isKey ? '700' : '400'}
                  >
                    {tick === 0.7071 ? '0,7071' : formatPl(tick, 1)}
                  </text>
                </g>
              );
            })}

            {/* Krzywa główna 3α(η) */}
            <path
              d={anim2EtaData.anglePlot.curvePath}
              fill="none"
              stroke="#3b82f6"
              strokeWidth="2.8"
            />

            {/* Punkt 0,7071 · Oktant sferyczny (270°) */}
            <circle
              cx={anim2EtaData.anglePlot.milestones[0].x}
              cy={anim2EtaData.anglePlot.milestones[0].y}
              r="5"
              fill="#f97316"
              stroke="#f8fafc"
              strokeWidth="1.5"
            />
            <text
              x={anim2EtaData.anglePlot.milestones[0].x + 10}
              y={anim2EtaData.anglePlot.milestones[0].y + 18}
              fill="#fdba74"
              fontSize="10"
              fontWeight="700"
            >
              Oktant sferyczny (270°)
            </text>
            <text
              x={anim2EtaData.anglePlot.milestones[0].x + 10}
              y={anim2EtaData.anglePlot.milestones[0].y + 31}
              fill="#94a3b8"
              fontSize="9"
              fontFamily="monospace"
            >
              R_c/d = 0,7071 · 3 × 90°
            </text>

            {/* Punkt 1,0000 · Trójkąt Reuleaux (360°) */}
            <circle
              cx={anim2EtaData.anglePlot.milestones[1].x}
              cy={anim2EtaData.anglePlot.milestones[1].y}
              r="5"
              fill="#ec4899"
              stroke="#f8fafc"
              strokeWidth="1.5"
            />
            <text
              x={anim2EtaData.anglePlot.milestones[1].x + 10}
              y={anim2EtaData.anglePlot.milestones[1].y + 15}
              fill="#f9a8d4"
              fontSize="10"
              fontWeight="700"
            >
              Trójkąt Reuleaux (360°)
            </text>
            <text
              x={anim2EtaData.anglePlot.milestones[1].x + 10}
              y={anim2EtaData.anglePlot.milestones[1].y + 28}
              fill="#94a3b8"
              fontSize="9"
              fontFamily="monospace"
            >
              R_c/d = 1,0000 · 3 × 120°
            </text>

            {/* Punkty 392,25°, 423,17°, 453,13° */}
            {anim2EtaData.anglePlot.milestones.slice(2).map((m, i) => (
              <g key={`ms-${m.label}`}>
                <circle cx={m.x} cy={m.y} r="3.5" fill="#93c5fd" stroke="#0f172a" strokeWidth="1.2" />
                <text
                  x={i === 2 ? m.x - 6 : m.x}
                  y={m.y - 8}
                  textAnchor={i === 2 ? 'end' : 'middle'}
                  fill="#cbd5e1"
                  fontSize="9.5"
                  fontWeight="600"
                >
                  {m.label}
                </text>
              </g>
            ))}

            <text
              x={anim2EtaData.anglePlot.mapEtaX(1.66)}
              y={anim2EtaData.anglePlot.mapAngY(376)}
              fill="#7dd3fc"
              fontSize="10"
              fontWeight="600"
            >
              Wygładzony obrys (&gt;360°)
            </text>

            {/* Aktywny znacznik R_c / d */}
            <line
              x1={anim2EtaData.anglePlot.currentPt.x}
              y1={anim2EtaData.anglePlot.padT}
              x2={anim2EtaData.anglePlot.currentPt.x}
              y2={anim2EtaData.anglePlot.padT + anim2EtaData.anglePlot.pH}
              stroke="#10b981"
              strokeWidth="1.3"
              strokeDasharray="3 3"
            />
            <circle
              cx={anim2EtaData.anglePlot.currentPt.x}
              cy={anim2EtaData.anglePlot.currentPt.y}
              r="5.5"
              fill="#10b981"
              stroke="#ffffff"
              strokeWidth="2"
            />

            {/* Pływająca ramka odczytu */}
            <rect
              x={anim2EtaData.anglePlot.readoutBox.x}
              y={anim2EtaData.anglePlot.readoutBox.y}
              width={anim2EtaData.anglePlot.readoutBox.w}
              height={anim2EtaData.anglePlot.readoutBox.h}
              rx="6"
              fill="#0f172a"
              fillOpacity="0.92"
              stroke="#334155"
            />
            <text
              x={anim2EtaData.anglePlot.readoutBox.x + 8}
              y={anim2EtaData.anglePlot.readoutBox.y + 15}
              fill="#f8fafc"
              fontSize="10"
              fontWeight="700"
              fontFamily="monospace"
            >
              R_c/d = {formatPl(anim2EtaData.state.eta, 4)}
            </text>
            <text
              x={anim2EtaData.anglePlot.readoutBox.x + 8}
              y={anim2EtaData.anglePlot.readoutBox.y + 29}
              fill="#6ee7b7"
              fontSize="9.5"
              fontFamily="monospace"
            >
              α = {formatPl(anim2EtaData.state.cornerAngleDeg, 2)}° · 3α = {formatPl(anim2EtaData.state.angleSumDeg, 2)}°
            </text>

            <text
              x={anim2EtaData.anglePlot.padL + anim2EtaData.anglePlot.pW / 2}
              y={anim2EtaData.anglePlot.cH - 8}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="10"
            >
              Stosunek promienia koła do boku trójkąta środków (R_c / d)
            </text>
          </svg>
        </div>

        {/* Etapy rodziny η = Rc/d ORAZ dwa dowody wykluczające No-Go z Rozdziału 3 Raportu 2 (BEZ TABEL!) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-emerald-950/15 border border-emerald-500/30 space-y-1.5">
            <div className="font-bold text-emerald-200">
              Przegląd geometryczny rodziny trzech okręgów co 120° (Raport 2, Rozdział 3)
            </div>
            <ul className="list-disc pl-4 space-y-1 text-slate-300 leading-relaxed m-0">
              <li>
                <strong className="text-sky-200">η = 1/√2 ≈ 0,7071 (x_v/e = 0,3660):</strong> kąty 90,00°, suma <strong>270,00°</strong> — ścisły rzut stereograficzny oktantu trzech ortogonalnych kół wielkich H, M, PV na S².
              </li>
              <li>
                <strong className="text-amber-200">η = 1,0000 (x_v/e = 1,0000):</strong> kąty 120,00°, suma <strong>360,00°</strong> — klasyczny <strong>trójkąt Reuleaux</strong> o stałej szerokości i rzut ściany sferycznego czworościanu Schwarza.
              </li>
              <li>
                <strong className="text-slate-100">η = 1,2000 → 1,5000 (x_v/e = 1,3894 → 1,9495):</strong> rozwartokątna soczewka (392,25°) przechodząca w silnie zaokrąglony rdzeń trójdzielny (423,17°) odpowiadający obrysowi wiru kwadrupolowego.
              </li>
              <li>
                <strong className="text-purple-200">Suma Minkowskiego (trójkąt Reuleaux + koło δ):</strong> gładkość klasy C¹ (kąt 180°, brak ostrych naroży) i dokładna stała szerokość d + 2δ w sześciołukowej obwiedni.
              </li>
            </ul>
          </div>

          <div className="p-3.5 rounded-xl bg-rose-950/15 border border-rose-500/35 space-y-1.5">
            <div className="font-bold text-rose-200 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>Dwa twierdzenia wykluczające (No-Go) z Rozdziału 3 Raportu 2</span>
            </div>
            <ul className="list-disc pl-4 space-y-1.5 text-slate-300 leading-relaxed m-0">
              <li>
                <strong className="text-white">Brak rzeczywistych skośnych okręgów Villarceau na torusie wrzecionowym (0 &lt; R &lt; r):</strong> płaszczyzna podwójnie styczna wymaga sin ψ = r / R, co dla r &gt; R nie ma rozwiązań rzeczywistych. Konstrukcja sfer Villarceau i orto-okręgów Odehnala sprowadza się do stożkowej o wyznaczniku det M = −64 R⁴ a² r², która rozpada się na dwie płaszczyzny sieczne wyłącznie dla zwykłych równoleżników (a = 0). Przeniesienie splecionych włókien Hopfa na bryłę z wrzecionem wymaga <strong>pozaosiowej inwersji sferycznej torusa pierścieniowego z środkiem inwersji wewnątrz rury (R₀ − r₀ &lt; x₀ &lt; R₀ + r₀)</strong> — daje to nieosiowosymetryczną <strong>wrzecionową cyklidę Dupina</strong> z dokładnymi euklidesowymi okręgami Villarceau owiniętymi wokół wrzeciona.
              </li>
              <li>
                <strong className="text-amber-200">Ograniczenie sztywnej kinematyki mechanicznej C₃ podczas obrotu dobowego:</strong> na jednej ustalonej pozycji triada (H, M, PV) ma symetrię C₃ wokół środka oktantu P_c. Jednak przy obrocie dobowym α układ wiruje wokół osi biegunowej, do której trzy płaszczyzny mają różne nachylenia (0, sin φ, cos φ). Poza szczególną szerokością φ ≈ 35,26° sztywnie obracające się trzy płaty C₃ jedynie przesuwają fazy o 120° i nie mogą zatrzymać jednej osi przy pełnym obrocie dwóch pozostałych bez nośnika optycznego.
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SEKCJA 4A: WYKRES 2 (BIFURKACJA 23,44° / 66,56° + NIESKOMPENSOWANA)   */}
      {/* ===================================================================== */}
      <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-amber-500/40 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <h3 className="text-xs sm:text-sm font-bold text-amber-200 m-0">
                4A. Wykres 2: Kinematyka trzech osi przecięć z pierścieniem nachylonym o 23,44° oraz efekt nieskompensowanej wnęki m = 3
              </h3>
            </div>
            <p className="text-[11px] text-slate-400 m-0 mt-1">
              Dualna zamiana blokady węzłowej między Pierwszym Wertykałem (poniżej 23,44°) a Horyzontem (powyżej 66,56°), bezspoczynkowy ruch Południka w całym zakresie oraz opcjonalny podgląd odchyłek m = 3 i dryfu wirowego bez pełnej kompensacji tensorowej.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setChart2PhiDeg(15.0);
              setShowUncompensatedOverlay(false);
            }}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Domyślne (15°)</span>
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-200">
              Szerokość efektywna obserwatora φ (kliknij lub przeciągnij na diagramie bifurkacji):
            </span>
            <span className="font-mono font-bold text-amber-300 text-sm">
              φ = {formatPl(chart2PhiDeg, 2)}°
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={90}
            step={0.01}
            value={chart2PhiDeg}
            onChange={(e) => setChart2PhiDeg(parseFloat(e.target.value))}
            className="w-full accent-amber-400 cursor-pointer"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {CHART2_PHI_PRESETS.map((preset) => {
                const active = Math.abs(chart2PhiDeg - preset) < 0.05;
                const lbl =
                  preset === 0
                    ? '0° Równik'
                    : preset === 23.44
                      ? '23,44° Próg I'
                      : preset === 66.56
                        ? '66,56° Próg II'
                        : preset === 90
                          ? '90° Biegun'
                          : `${preset}°`;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setChart2PhiDeg(preset)}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono border cursor-pointer transition-colors ${
                      active
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2 text-[11px] font-mono tabular-nums">
              <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-sky-200">
                PV: {chart2PhiDeg < EPS_DEG - 1e-4 ? `libracja ±${formatPl(chart2Geometry.currentExcursion.pvDeg, 2)}°` : 'pełny obieg 180°'}
              </span>
              <span className="px-2 py-0.5 rounded bg-pink-500/15 border border-pink-400/40 text-pink-200">
                H: {chart2PhiDeg > POLAR_THRESHOLD_DEG + 1e-4 ? `libracja ±${formatPl(chart2Geometry.currentExcursion.hDeg, 2)}°` : 'pełny obieg 180°'}
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-emerald-200">
                M: pełny obieg 180°
              </span>
            </div>
          </div>

          {/* Przełącznik podglądu nieskompensowanej wnęki m = 3 + dryf wirowy */}
          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <label className="flex items-center gap-2 text-slate-200 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={showUncompensatedOverlay}
                onChange={(e) => setShowUncompensatedOverlay(e.target.checked)}
                className="accent-purple-400 cursor-pointer"
              />
              <span>
                Pokaż odchyłki w nieskompensowanej wnęce m = 3 (modulacja δλ₃ ∝ κ sin 3λ + dryf wirowy Aharonova–Bohma / Lensego–Thirringa)
              </span>
            </label>
            {showUncompensatedOverlay && (
              <div className="flex flex-wrap items-center gap-3 text-slate-300">
                <label className="flex items-center gap-1.5">
                  <span>Harmonika δλ₃: {formatPl(uncompensatedWallAmpDeg, 1)}°</span>
                  <input
                    type="range"
                    min={0}
                    max={15}
                    step={0.5}
                    value={uncompensatedWallAmpDeg}
                    onChange={(e) => setUncompensatedWallAmpDeg(parseFloat(e.target.value))}
                    className="w-20 accent-purple-400 cursor-pointer"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span>Dryf węzłów: +{formatPl(uncompensatedVortexDriftDeg, 1)}°</span>
                  <input
                    type="range"
                    min={-18}
                    max={18}
                    step={0.5}
                    value={uncompensatedVortexDriftDeg}
                    onChange={(e) => setUncompensatedVortexDriftDeg(parseFloat(e.target.value))}
                    className="w-20 accent-cyan-400 cursor-pointer"
                  />
                </label>
              </div>
            )}
          </div>
          <div className="text-[11px] text-amber-200/90 font-semibold">
            Aktywny reżim: {chart2Geometry.currentExcursion.zoneLabel}
          </div>
        </div>

        {/* PANEL 1: DIAGRAM BIFURKACJI */}
        <div className="p-3.5 rounded-xl bg-[#04070d] border border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-100">
              Panel 1: Bifurkacja maksymalnego wychylenia od węzła 0°/180° w funkcji szerokości φ (0°–90°)
            </div>
            <div className="flex flex-wrap gap-3 text-[11px]">
              <span className="flex items-center gap-1 text-sky-300">
                <span className="w-3 h-0.5 bg-sky-400 inline-block" /> Pierwszy wertykał (PV)
              </span>
              <span className="flex items-center gap-1 text-pink-300">
                <span className="w-3 h-0.5 bg-pink-400 inline-block" /> Horyzont (H)
              </span>
              <span className="flex items-center gap-1 text-emerald-300">
                <span className="w-3 h-0.5 bg-emerald-400 inline-block" /> Południk lokalny (M)
              </span>
            </div>
          </div>

          <svg
            viewBox={`0 0 ${chart2Geometry.width} ${chart2Geometry.p1H}`}
            onMouseDown={handleBifurcationPointer}
            onMouseMove={handleBifurcationPointer}
            className="w-full h-auto cursor-ew-resize select-none"
          >
            <rect
              x={chart2Geometry.mapPhiX(0)}
              y={chart2Geometry.p1PadT}
              width={chart2Geometry.mapPhiX(EPS_DEG) - chart2Geometry.mapPhiX(0)}
              height={chart2Geometry.p1PlotH}
              fill="#0ea5e9"
              fillOpacity="0.09"
            />
            <rect
              x={chart2Geometry.mapPhiX(EPS_DEG)}
              y={chart2Geometry.p1PadT}
              width={chart2Geometry.mapPhiX(POLAR_THRESHOLD_DEG) - chart2Geometry.mapPhiX(EPS_DEG)}
              height={chart2Geometry.p1PlotH}
              fill="#64748b"
              fillOpacity="0.06"
            />
            <rect
              x={chart2Geometry.mapPhiX(POLAR_THRESHOLD_DEG)}
              y={chart2Geometry.p1PadT}
              width={chart2Geometry.mapPhiX(90) - chart2Geometry.mapPhiX(POLAR_THRESHOLD_DEG)}
              height={chart2Geometry.p1PlotH}
              fill="#ec4899"
              fillOpacity="0.09"
            />

            {[0, 45, 90, 135, 180].map((deg) => (
              <g key={deg}>
                <line
                  x1={chart2Geometry.padL}
                  y1={chart2Geometry.mapDegY1(deg)}
                  x2={chart2Geometry.width - chart2Geometry.padR}
                  y2={chart2Geometry.mapDegY1(deg)}
                  stroke="#1e293b"
                  strokeWidth="1"
                />
                <text
                  x={chart2Geometry.padL - 8}
                  y={chart2Geometry.mapDegY1(deg) + 3.5}
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="10"
                >
                  {deg}°
                </text>
              </g>
            ))}

            {[0, 15, 23.44, 45, 66.56, 80, 90].map((xVal) => {
              const isThreshold = xVal === 23.44 || xVal === 66.56;
              return (
                <g key={xVal}>
                  <line
                    x1={chart2Geometry.mapPhiX(xVal)}
                    y1={chart2Geometry.p1PadT}
                    x2={chart2Geometry.mapPhiX(xVal)}
                    y2={chart2Geometry.p1PadT + chart2Geometry.p1PlotH}
                    stroke={isThreshold ? '#f59e0b' : '#1e293b'}
                    strokeWidth={isThreshold ? 1.4 : 1}
                    strokeDasharray={isThreshold ? '5 4' : undefined}
                  />
                  <text
                    x={chart2Geometry.mapPhiX(xVal)}
                    y={chart2Geometry.p1H - 10}
                    textAnchor="middle"
                    fill={isThreshold ? '#fbbf24' : '#94a3b8'}
                    fontSize="10"
                    fontWeight={isThreshold ? '700' : '400'}
                  >
                    {formatPl(xVal, xVal % 1 === 0 ? 0 : 2)}°
                  </text>
                </g>
              );
            })}

            <text
              x={(chart2Geometry.mapPhiX(0) + chart2Geometry.mapPhiX(EPS_DEG)) / 2}
              y={14}
              textAnchor="middle"
              fill="#7dd3fc"
              fontSize="10"
              fontWeight="600"
            >
              Strefa równikowa (blokada PV)
            </text>
            <text
              x={(chart2Geometry.mapPhiX(EPS_DEG) + chart2Geometry.mapPhiX(POLAR_THRESHOLD_DEG)) / 2}
              y={14}
              textAnchor="middle"
              fill="#cbd5e1"
              fontSize="10"
              fontWeight="600"
            >
              Strefa przejściowa (pełny obieg 3 osi)
            </text>
            <text
              x={(chart2Geometry.mapPhiX(POLAR_THRESHOLD_DEG) + chart2Geometry.mapPhiX(90)) / 2}
              y={14}
              textAnchor="middle"
              fill="#f9a8d4"
              fontSize="10"
              fontWeight="600"
            >
              Strefa biegunowa (blokada H)
            </text>

            <line
              x1={chart2Geometry.mapPhiX(0)}
              y1={chart2Geometry.mapDegY1(180)}

              x2={chart2Geometry.mapPhiX(90)}
              y2={chart2Geometry.mapDegY1(180)}
              stroke="#34d399"
              strokeWidth="2.4"
              strokeDasharray="6 3"
            />

            <path d={chart2Geometry.hFullPath} fill="none" stroke="#ec4899" strokeWidth="2.6" />
            <path d={chart2Geometry.hLibPath} fill="none" stroke="#ec4899" strokeWidth="2.8" />
            <line
              x1={chart2Geometry.mapPhiX(POLAR_THRESHOLD_DEG)}
              y1={chart2Geometry.mapDegY1(90)}
              x2={chart2Geometry.mapPhiX(POLAR_THRESHOLD_DEG)}
              y2={chart2Geometry.mapDegY1(180)}
              stroke="#ec4899"
              strokeWidth="1.4"
              strokeDasharray="3 3"
            />

            <path d={chart2Geometry.pvLibPath} fill="none" stroke="#38bdf8" strokeWidth="2.8" />
            <path d={chart2Geometry.pvFullPath} fill="none" stroke="#38bdf8" strokeWidth="2.6" />
            <line
              x1={chart2Geometry.mapPhiX(EPS_DEG)}
              y1={chart2Geometry.mapDegY1(90)}
              x2={chart2Geometry.mapPhiX(EPS_DEG)}
              y2={chart2Geometry.mapDegY1(180)}
              stroke="#38bdf8"
              strokeWidth="1.4"
              strokeDasharray="3 3"
            />

            <circle
              cx={chart2Geometry.mapPhiX(EPS_DEG)}
              cy={chart2Geometry.mapDegY1(90)}
              r="4"
              fill="#05070a"
              stroke="#38bdf8"
              strokeWidth="2"
            />
            <circle
              cx={chart2Geometry.mapPhiX(POLAR_THRESHOLD_DEG)}
              cy={chart2Geometry.mapDegY1(90)}
              r="4"
              fill="#05070a"
              stroke="#ec4899"
              strokeWidth="2"
            />

            <line
              x1={chart2Geometry.mapPhiX(chart2PhiDeg)}
              y1={chart2Geometry.p1PadT}
              x2={chart2Geometry.mapPhiX(chart2PhiDeg)}
              y2={chart2Geometry.p1PadT + chart2Geometry.p1PlotH}
              stroke="#f8fafc"
              strokeWidth="1.6"
            />
            <circle
              cx={chart2Geometry.mapPhiX(chart2PhiDeg)}
              cy={chart2Geometry.mapDegY1(chart2Geometry.currentExcursion.pvDeg)}
              r="4.5"
              fill="#38bdf8"
              stroke="#05070a"
              strokeWidth="1.5"
            />
            <circle
              cx={chart2Geometry.mapPhiX(chart2PhiDeg)}
              cy={chart2Geometry.mapDegY1(chart2Geometry.currentExcursion.hDeg)}
              r="4.5"
              fill="#ec4899"
              stroke="#05070a"
              strokeWidth="1.5"
            />
            <circle
              cx={chart2Geometry.mapPhiX(chart2PhiDeg)}
              cy={chart2Geometry.mapDegY1(180)}
              r="4"
              fill="#34d399"
              stroke="#05070a"
              strokeWidth="1.5"
            />
          </svg>
        </div>

        {/* PANEL 2: TRAJEKTORIE FAZOWE λ(α) */}
        <div className="p-3.5 rounded-xl bg-[#04070d] border border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-100">
              Panel 2: Trajektorie fazowe λ(α) w pełnym cyklu obrotu (0°–360° · zakres rzutowy −90° do +90°)
            </div>
            {inspectedAngles ? (
              <div className="text-[11px] font-mono tabular-nums text-slate-200">
                α = {inspectedAngles.alpha}° · PV:{' '}
                <strong className="text-sky-300">{formatPl(inspectedAngles.lambdaPV, 1)}°</strong> · H:{' '}
                <strong className="text-pink-300">{formatPl(inspectedAngles.lambdaH, 1)}°</strong> · M:{' '}
                <strong className="text-emerald-300">{formatPl(inspectedAngles.lambdaM, 1)}°</strong>
              </div>
            ) : (
              <span className="text-[11px] text-slate-400">
                Najedź kursorem na wykres, aby odczytać dokładne kąty w dowolnej fazie α
              </span>
            )}
          </div>

          <svg
            viewBox={`0 0 ${chart2Geometry.width} ${chart2Geometry.p2H}`}
            onMouseMove={handleTrajectoryHover}
            onMouseLeave={() => setChart2InspectAlpha(null)}
            className="w-full h-auto"
          >
            {[-90, -45, 0, 45, 90].map((lam) => (
              <g key={lam}>
                <line
                  x1={chart2Geometry.padL}
                  y1={chart2Geometry.mapLambdaY2(lam)}
                  x2={chart2Geometry.width - chart2Geometry.padR}
                  y2={chart2Geometry.mapLambdaY2(lam)}
                  stroke={lam === 0 ? '#475569' : '#1e293b'}
                  strokeWidth={lam === 0 ? 1.3 : 1}
                  strokeDasharray={lam === 0 ? '5 4' : undefined}
                />
                <text
                  x={chart2Geometry.padL - 8}
                  y={chart2Geometry.mapLambdaY2(lam) + 3.5}
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="10"
                >
                  {lam > 0 ? `+${lam}°` : `${lam}°`}
                </text>
              </g>
            ))}

            {[0, 45, 90, 135, 180, 225, 270, 315, 360].map((a) => (
              <g key={a}>
                <line
                  x1={chart2Geometry.mapAlphaX(a)}
                  y1={chart2Geometry.p2PadT}
                  x2={chart2Geometry.mapAlphaX(a)}
                  y2={chart2Geometry.p2PadT + chart2Geometry.p2PlotH}
                  stroke="#1e293b"
                  strokeWidth="1"
                />
                <text
                  x={chart2Geometry.mapAlphaX(a)}
                  y={chart2Geometry.p2H - 10}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="10"
                >
                  {a}°
                </text>
              </g>
            ))}

            {/* Krzywe skompensowane (czysta optyka transformacyjna) */}
            <path d={chart2Geometry.mPhasePath} fill="none" stroke="#34d399" strokeWidth="2.2" />
            <path d={chart2Geometry.hPhasePath} fill="none" stroke="#ec4899" strokeWidth="2.4" />
            <path d={chart2Geometry.pvPhasePath} fill="none" stroke="#38bdf8" strokeWidth="2.5" />

            {/* Krzywe zniekształcone przy braku pełnej kompensacji (δλ₃ + dryf Lensego–Thirringa) */}
            {showUncompensatedOverlay && (
              <>
                <path
                  d={chart2Geometry.mUncompPath}
                  fill="none"
                  stroke="#6ee7b7"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                  opacity="0.85"
                />
                <path
                  d={chart2Geometry.hUncompPath}
                  fill="none"
                  stroke="#f9a8d4"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                  opacity="0.85"
                />
                <path
                  d={chart2Geometry.pvUncompPath}
                  fill="none"
                  stroke="#a78bfa"
                  strokeWidth="1.8"
                  strokeDasharray="4 3"
                  opacity="0.95"
                />
              </>
            )}

            {chart2Geometry.turningPoints.map((tp) => (
              <g key={tp.key}>
                <circle
                  cx={tp.svgX}
                  cy={tp.svgY}
                  r="4.6"
                  fill="#05070a"
                  stroke={tp.color}
                  strokeWidth="2.2"
                />
                <text
                  x={tp.svgX}
                  y={tp.lambdaDeg >= 0 ? tp.svgY - 9 : tp.svgY + 15}
                  textAnchor="middle"
                  fill={tp.color}
                  fontSize="10"
                  fontWeight="700"
                >
                  {tp.lambdaDeg >= 0 ? `+${formatPl(tp.lambdaDeg, 2)}°` : `${formatPl(tp.lambdaDeg, 2)}°`}
                </text>
              </g>
            ))}

            {inspectedAngles && (
              <line
                x1={chart2Geometry.mapAlphaX(inspectedAngles.alpha)}
                y1={chart2Geometry.p2PadT}
                x2={chart2Geometry.mapAlphaX(inspectedAngles.alpha)}
                y2={chart2Geometry.p2PadT + chart2Geometry.p2PlotH}
                stroke="#e2e8f0"
                strokeWidth="1.1"
                strokeDasharray="3 3"
              />
            )}

            <text
              x={chart2Geometry.width - chart2Geometry.padR - 4}
              y={chart2Geometry.mapLambdaY2(0) - 6}
              textAnchor="end"
              fill="#64748b"
              fontSize="9.5"
            >
              Linia węzłów 0°/180° (λ = 0°)
            </text>
          </svg>
        </div>

        {/* Karty stref kinematycznych */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-sky-950/20 border border-sky-500/35 space-y-1.5">
            <div className="font-bold text-sky-200">Strefa równikowa (0° ≤ φ &lt; 23,44°)</div>
            <p className="text-slate-300 leading-relaxed m-0">
              Dokładnie na równiku (0°) oś Pierwszego Wertykału leży trwale zablokowana w węzłach 0°/180°. W całym pasie poniżej 23,44° wykonuje wahadłową librację wokół węzłów o maksymalnej amplitudzie ±12,66° (na 5°), ±25,88° (10°), ±40,59° (15°) i ±59,29° (20°).
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/75 border border-slate-700 space-y-1.5">
            <div className="font-bold text-amber-200">Progi bifurkacji 23,44° i 66,56° oraz strefa pośrednia</div>
            <p className="text-slate-300 leading-relaxed m-0">
              Na progu zwrotnikowym 23,44° normalna Pierwszego Wertykału pokrywa się chwilowo z normalną pierścienia — amplituda sięga ±90° i przeskakuje o 180° w pełny obrót. Na progu 66,56° lokalny zenit pokrywa się z normalną pierścienia, łamiąc ruch Horyzontu z pełnego obrotu w librację.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-pink-950/20 border border-pink-500/35 space-y-1.5">
            <div className="font-bold text-pink-200">Strefa biegunowa (66,56° &lt; φ ≤ 90°) i Południk</div>
            <p className="text-slate-300 leading-relaxed m-0">
              Powyżej 66,56° Horyzont wchodzi w dualną librację wokół 0°/180° i na biegunie (90°) blokuje się trwale w węzłach, podczas gdy PV krąży o 360°. Południk (M) ma pochodną ściśle dodatnią w przedziale [0,9175 ; 1,0900] na każdej szerokości i nigdy nie ma punktu spoczynku.
            </p>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* SEKCJA 4B: WERYFIKACJA 4 WSKAZANYCH PRAC NAUKOWYCH (RAPORT 1 + 2)     */}
      {/* ===================================================================== */}
      <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-4">
        <div className="space-y-1">
          <h3 className="text-xs sm:text-sm font-bold text-emerald-200 m-0">
            4B. Optyka transformacyjna, wleczenie wirowe ADM / QRG oraz dokładna weryfikacja czterech prac naukowych
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed m-0">
            Pozorne sklepienie nieba wewnątrz wnęki wrzecionowej nie jest rzutem prostoliniowym geometrycznej ściany, lecz lokalną sferą kierunków dochodzących promieni świetlnych (S² z metryką optyczną g_opt). Poniższe cztery sprawdzone publikacje — w tym praca nr 4 wskazana bezpośrednio w Raporcie 2 — rozstrzygają granice między pełnym ośrodkiem bi-anizotropowym, profilem GRIN i refrakcyjnym wleczeniem wirowym Lensego–Thirringa.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {/* Źródło 1: Leonhardt & Philbin 2006 */}
          <div className="p-4 rounded-xl bg-slate-900/75 border border-slate-800 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-[10px] font-mono text-sky-200">
                  Źródło 1 · 2006
                </span>
                <span className="text-[10px] font-mono text-slate-400">New J. Phys. 8, 247</span>
              </div>
              <div className="font-bold text-slate-100 leading-snug">
                Ulf Leonhardt, Thomas G. Philbin — „General relativity in electrical engineering”
              </div>
              <p className="text-slate-300 leading-relaxed m-0">
                Fundament optyki transformacyjnej Plebańskiego–Tamma: dowolna zakrzywiona czasoprzestrzeń lub transformacja współrzędnych Φ: B³ → Ω_cav w równaniach Maxwella jest ściśle równoważna płaskiej przestrzeni wypełnionej impedancyjnie dopasowanym ośrodkiem bi-anizotropowym o jednakowych tensorach przenikalności εⁱʲ = μⁱʲ = (det DΦ)⁻¹ (DΦ)δ(DΦ)ᵀ i wektorze magnetoelektrycznym w = −g₀/g₀₀ proporcjonalnym do prędkości unoszenia ruchomego dielektryka.
              </p>
              <p className="text-slate-400 leading-relaxed m-0">
                <strong className="text-sky-200">Wniosek dla modelu wnęki:</strong> przenosząc wirtualną kulę jednostkową ze szlakiem 23,44° do wnętrza gładkiej trójdzielnej wnęki wrzecionowej przez gładki dyfeomorfizm, zakrzywione promienie są obrazami prostych cięciw — obserwator odtwarza dokładne kąty sfery kierunków na każdej szerokości całkowicie bez udziału kulistej kopuły.
              </p>
            </div>
            <a
              href="https://www.researchgate.net/publication/1854798_General_relativity_in_electrical_engineering"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sky-300 hover:text-sky-200 underline underline-offset-2"
            >
              <span>Sprawdź publikację (ResearchGate · DOI 10.1088/1367-2630/8/10/247)</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>

          {/* Źródło 2: Tinguely & Turner 2020 */}
          <div className="p-4 rounded-xl bg-slate-900/75 border border-slate-800 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-[10px] font-mono text-amber-200">
                  Źródło 2 · 2020 · [105]
                </span>
                <span className="text-[10px] font-mono text-slate-400">Commun. Phys. 3, 120</span>
              </div>
              <div className="font-bold text-slate-100 leading-snug">
                R. A. Tinguely, Andrew P. Turner (MIT) — „Optical analogues to the equatorial Kerr–Newman black hole”
              </div>
              <p className="text-slate-300 leading-relaxed m-0">
                Autorzy skonstruowali zarówno ścisły analog bi-anizotropowy metryki równikowej Kerra–Newmana (odtwarzający tory promieni, polaryzację i asymetryczne unoszenie światła przez wirujący układ poprzez sprzężenie magnetoelektryczne), jak i uproszczony skalarny profil gradientowego współczynnika załamania n(r) odtwarzający trajektorie dla wybranego parametru zderzenia w jednej płaszczyźnie.
              </p>
              <p className="text-slate-400 leading-relaxed m-0">
                <strong className="text-amber-200">Weryfikacja ograniczeń z Raportu 2:</strong> efektywny skalarny indeks załamania w równikowej metryce Kerra zależy od momentu pędu promienia (inny dla orbit współbieżnych i przeciwbieżnych) i napotyka osobliwość w punkcie zawrócenia na brzegu ergosfery. Zastąpienie pełnego ośrodka bi-anizotropowego prostym profilem gradientowym bez kompensacji kształtu wnęki znosi ścisłą niezależność od polaryzacji oraz wprowadza trójdzielną modulację kątową ściany m = 3 poza osią symetrii.
              </p>
            </div>
            <a
              href="https://www.researchgate.net/publication/342667931_Optical_analogues_to_the_equatorial_Kerr-Newman_black_hole"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-2"
            >
              <span>Sprawdź publikację (ResearchGate · DOI 10.1038/s42005-020-0384-5)</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>

          {/* Źródło 3: Erkul & Leonhardt 2026 */}
          <div className="p-4 rounded-xl bg-slate-900/75 border border-slate-800 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-mono text-emerald-200">
                  Źródło 3 · 2026 · [106–107]
                </span>
                <span className="text-[10px] font-mono text-slate-400">EPL 154(1), 16003 (ae58cf)</span>
              </div>
              <div className="font-bold text-slate-100 leading-snug">
                Eren Erberk Erkul, Ulf Leonhardt (Weizmann Institute) — „Einstein's equations in electromagnetic media”
              </div>
              <p className="text-slate-300 leading-relaxed m-0">
                Praca przenosi statyczną optykę Plebańskiego–Tamma na pełny dynamiczny formalizm 3+1 ADM (Arnowitta–Desera–Misnera): przestrzenny tensor metryczny warstwy Δ_ij tworzy bezpośrednio tensor przenikalności εⁱʲ = μⁱʲ = √γ γⁱʲ / α, funkcja upływu α daje czynnik konforemny, natomiast wektor przesunięcia βⁱ przechodzi wprost w magnetoelektryczne wleczenie ośrodka (efektywną prędkość wirowego unoszenia światła u_i, spełniającą w ośrodku u = −∇Φ dla potencjałów parabolicznych).
              </p>
              <p className="text-slate-400 leading-relaxed m-0">
                <strong className="text-emerald-200">Dowód 3D dla wnęki wrzecionowej:</strong> w przeciwieństwie do powierzchni 2D, które zawsze są lokalnie konforemnie płaskie, o konforemnej płaskości trójwymiarowej przestrzeni optycznej decyduje zanikanie tensora Cottona C_ij. Ogólna trójdzielna wnęka wrzecionowa nie ma zerowego tensora Cottona przy czysto skalarnym n(r) — ścisłe odtworzenie sfery kierunków bez paralaksy wymaga pełnego tensora przenikalności wraz z wirowym wektorem przesunięcia ADM.
              </p>
            </div>
            <a
              href="https://academic.oup.com/epl/article/154/1/ae58cf/8766538"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 underline underline-offset-2"
            >
              <span>Sprawdź publikację (Europhysics Letters / Oxford Academic · arXiv:2508.11300)</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>

          {/* Źródło 4: Graeme Heald 2026 */}
          <div className="p-4 rounded-xl bg-slate-900/75 border border-purple-500/40 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-400/40 text-[10px] font-mono text-purple-200">
                  Źródło 4 · 2026 · [108]
                </span>
                <span className="text-[10px] font-mono text-slate-400">QRG Model · RG 408696973</span>
              </div>
              <div className="font-bold text-slate-100 leading-snug">
                Graeme Heald (2026) — „QRG Derivation of the Lense-Thirring Effect and a Solution to the 'Horizon Paradox'”
              </div>
              <p className="text-slate-300 leading-relaxed m-0">
                Publikacja modelu <em>Quantum Refractive Gravity (QRG)</em> wyprowadza efekt Lensego–Thirringa na płaskim tle euklidesowym R³ i uniwersalnym czasie bez zakrzywionej czasoprzestrzeni: masa polaryzuje ośrodek kwantowy do wykładniczego profilu współczynnika załamania n(r) = exp(2GM/(rc²)) ≈ 1 + 2GM/(rc²), a jej obrót indukuje azymutalny dryf Fresnela–Fizeau z grawitomagnetycznym potencjałem wektorowym A(r) = (2G / c² r³)(J × r) — w granicy słabego pola (1PN) matematycznie równoważny OTW dla precesji węzłów satelitów LARES-2/LAGEOS (61,328 mas/rok) oraz orbity gwiazdy S301 wokół Sgr A*. „Paradoks horyzontu” rozwiązuje przez zastąpienie osobliwości i jednostronnego horyzontu skończoną granicą <strong>całkowitego nasycenia refrakcyjnego</strong> (związaną z limitem kreacji par Schwingera), gdzie gwałtowny skok impedancji optycznej −ρ c² ∇n wyhamowuje opadanie radialne i kolimuje wypływ w postaci dżetów biegunowych.
              </p>
              <p className="text-slate-400 leading-relaxed m-0">
                <strong className="text-purple-200">Znaczenie i rozgraniczenie dla naszej wnęki:</strong> choć model QRG należy do literatury alternatywnej wobec głównego nurtu OTW, dostarcza cennego mechanizmu pomocniczego — skalarny profil n(r) sprzężony z wirowym unoszeniem azymutalnym wyjaśnia <strong>sam kierunkowy dryf węzłów (optyczny efekt Aharonova–Bohma / Lensego–Thirringa)</strong> na tle euklidesowym. Zarazem potwierdza wniosek Raportu 2: bez anizotropowej kompensacji kształtu z prac [105–107] sam izotropowy gradient n(r) w trójdzielnej wnęce zachowuje słabą trzecią harmonikę kątową ściany δλ₃ ∝ κ sin 3θ oraz dwójłomność przy granicy nasycenia.
              </p>
            </div>
            <a
              href="https://www.researchgate.net/publication/408696973_QRG_Derivation_of_the_Lense-Thirring_Effect_and_a_Solution_to_the_'Horizon_Paradox'"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-purple-300 hover:text-purple-200 underline underline-offset-2"
            >
              <span>Sprawdź publikację (ResearchGate · DOI 10.13140/RG.2.2.30692.74889)</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>
        </div>

        {/* =================================================================== */}
        {/* SYNTETYCZNE ROZGRANICZENIE Z RAPORTU 2 (UDOWODNIONE / NO-GO / HIPOT.) */}
        {/* =================================================================== */}
        <div className="pt-2 space-y-2.5">
          <div className="text-xs sm:text-sm font-bold text-slate-100">
            5. Syntetyczne rozgraniczenie ustaleń Raportu 2: własności udowodnione, twierdzenia wykluczające (No-Go) oraz hipotezy warunkowe
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
              <div className="font-bold text-sky-200">
                I. Morfologia m = 3 z góry i wrzeciono z boku w fizyce wirów
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-300 leading-relaxed m-0">
                <li><strong className="text-emerald-300">Udowodnione:</strong> występuje w czarnych rezonatorach i geonach (m = 3 w AdS), pływowych deformacjach oktupolowych, wirach kwadrupolowych cieczy i plazmy z 3 satelitami, wyspach MHD (NSTX) oraz hopfionach trójlistnych i kubicznych FeGe [111].</li>
                <li><strong className="text-rose-300">Wykluczone (No-Go):</strong> stacjonarne rozwiązania osiowosymetryczne (Kerr–Melvin, Ernst–Wild, KBHSU, oktupolowy horyzont Weyla) mają z góry zawsze idealny okrąg (m = 0), a czarne rezonatory ulegają wtórnej niestabilności superradiacyjnej.</li>
                <li><strong className="text-amber-200">Hipoteza warunkowa:</strong> trwała stacjonarna trójdzielność samej ergosfery w asymptotycznie płaskiej przestrzeni bez źródeł pływowych i emisji fal nie ma dotąd ścisłego potwierdzenia w rozwiązaniach OTW.</li>
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
              <div className="font-bold text-amber-200">
                II. Gładka bryła 3D (wrzeciono z boku, wygładzony trójkąt Reuleaux z góry)
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-300 leading-relaxed m-0">
                <li><strong className="text-emerald-300">Udowodnione:</strong> Konstrukcja A (κ &lt; 0,125) oraz regularyzacja Log-Sum-Exp Konstrukcji B dają powierzchnię analityczną C∞ poza biegunami, asymetryczną w cięciu pionowym y = 0 o oscylacji 3Ω przy stałej suwmiarkowej szerokości 2,00; skręcenie helikalne τ daje chiralną śrubę S-kształtną D₃.</li>
                <li><strong className="text-rose-300">Wykluczone (No-Go):</strong> surowe przecięcie 3 torusów ma ostre żebra (klasa C⁰), zaś sześciołukowe sklejenie 6 płatów cyklid Dupina (Konstrukcja C) ma skok krzywizny na 6 szwach (tylko G¹/C¹, brak C²).</li>
                <li><strong className="text-amber-200">Warunek modelowy:</strong> przybliżenie obrysu fizycznego wiru krzywą o ścisłej stałej szerokości jest ścisłe w pierwszym rzędzie Fouriera (wyższe harmoniki parzyste m = 2, 4, 6 naruszają warunek stałej szerokości).</li>
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
              <div className="font-bold text-purple-200">
                III. Trójkąt sferyczny 270°, trzy okręgi 120° i rozwłóknienie Hopfa
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-300 leading-relaxed m-0">
                <li><strong className="text-emerald-300">Udowodnione:</strong> rzut stereograficzny ze środka oktantu zamienia 3 ortogonalne koła wielkie na 3 mimośrodowe okręgi co 120° o η = 1/√2 (z tej samej rodziny co trójkąt Reuleaux dla η = 1,0); pozaosiowa inwersja torusa pierścieniowego daje wrzecionową cyklidę Dupina niosącą okręgi Villarceau.</li>
                <li><strong className="text-rose-300">Wykluczone (No-Go):</strong> na osiowosymetrycznym torusie wrzecionowym (R &lt; r) skośne okręgi Villarceau nie istnieją w dziedzinie rzeczywistej (det M = −64 R⁴ a² r² wymusza a = 0); sztywnie wirująca bryła C₃ nie odtwarza dobowej blokady pojedynczej osi poza φ ≈ 35,26°.</li>
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
              <div className="font-bold text-emerald-200">
                IV. Optyka wnęki niekulistej a kinematyka trzech osi na pierścieniu 23,44°
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-300 leading-relaxed m-0">
                <li><strong className="text-emerald-300">Udowodnione:</strong> bi-anizotropowy lub anizotropowy ośrodek transformacyjny Plebańskiego–Tamma wewnątrz trójdzielnej wnęki odtwarza bez kulistej powłoki wszystkie 4 własności kinematyczne (blokady 0°/180° na równiku i biegunie, brak spoczynku Południka oraz progi 23,44° i 66,56°).</li>
                <li><strong className="text-rose-300">Wykluczone (No-Go):</strong> prosty izotropowy gradient n(r) lub sam wir optyczny nie chroni dokładnych progów 23,44° / 66,56° bez kompensacji tensora Cottona (pozostawia modulację δλ₃ i dryf węzłów), a pełny szerokopasmowy metamateriał 3D stanowi wyzwanie laboratoryjne aproksymowane w praktyce powłokami GRIN.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
