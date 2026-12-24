import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  PatternedSurfaceKind,
  LampLayoutMode,
  LampColorPaletteMode,
  BackLampSource,
  ObserverEye3D,
  RibbedGlassConfig,
  RIBBED_PLATE_HALF_EXTENT_MM,
  SURFACE_KIND_SPECS,
  RIBBED_GLASS_PRESETS,
  buildLampSourcesForLayout,
  projectLampToGlassPlane,
  renderPatternedGlassBuffer,
  traceTubeCrossSectionRays,
  RibbedGlassWebGLRenderer,
} from './fizykaSzklaPrazkowanego';
import { Play, Pause, RotateCcw, RefreshCw, MoveVertical, Droplets } from 'lucide-react';
import {
  STORAGE_KEYS,
  loadPersistedState,
  savePersistedState,
} from './zapisStanuWarsztatu';
import type { ZlecenieEksperymentuMagnetycznego } from '../../narzedzia/nawigacjaWarsztatu';

const BUFFER_RES = 261;
const GLASS_CANVAS_PX = 840;
const PERSISTED_RIBBED_SCHEMA_VERSION = 6;

const FIXED_GROOVE_OVERLAY_STRENGTH = 1.0;
const FIXED_EXPOSURE = 1.0;

function rgbToCss(rgb: [number, number, number], alpha = 1): string {
  const r = Math.round(Math.max(0, Math.min(1, rgb[0])) * 255);
  const g = Math.round(Math.max(0, Math.min(1, rgb[1])) * 255);
  const b = Math.round(Math.max(0, Math.min(1, rgb[2])) * 255);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface PersistedRibbedGlassState {
  schemaVersion?: number;
  activePresetId: string;
  surfaceKind: PatternedSurfaceKind;
  plateAngleDeg: number;
  grooveSigma: number;
  lateralSpread: number;
  lampLayout: LampLayoutMode;
  colorMode: LampColorPaletteMode;
  lamps: BackLampSource[];
  lampDepthMm: number;
  milkiness?: number;
  eye: ObserverEye3D;
  autoHeadSway: boolean;
}

const SurfacePatternIcon: React.FC<{ kind: PatternedSurfaceKind }> = ({ kind }) => {
  if (kind === 'ribbed_tubes') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <line x1="4" y1="6" x2="20" y2="6" />
        <line x1="4" y1="10" x2="20" y2="10" />
        <line x1="4" y1="14" x2="20" y2="14" />
        <line x1="4" y1="18" x2="20" y2="18" />
      </svg>
    );
  }
  if (kind === 'crossed_90') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <line x1="4" y1="8" x2="20" y2="8" />
        <line x1="4" y1="16" x2="20" y2="16" />
        <line x1="8" y1="4" x2="8" y2="20" />
        <line x1="16" y1="4" x2="16" y2="20" />
      </svg>
    );
  }
  if (kind === 'triple_60') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <line x1="4" y1="12" x2="20" y2="12" />
        <line x1="8" y1="5.1" x2="16" y2="18.9" />
        <line x1="16" y1="5.1" x2="8" y2="18.9" />
      </svg>
    );
  }
  if (kind === 'stamped_hex') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
        <polygon points="12,3.5 19,7.5 19,16.5 12,20.5 5,16.5 5,7.5" />
        <polygon points="12,8 15.5,10 15.5,14 12,16 8.5,14 8.5,10" opacity="0.65" />
      </svg>
    );
  }
  if (kind === 'circular_scratches') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.5">
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="12" cy="12" r="5.3" />
        <circle cx="12" cy="12" r="2.2" />
      </svg>
    );
  }
  if (kind === 'radial_grooves') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
        <line x1="12" y1="3.5" x2="12" y2="8.5" />
        <line x1="12" y1="15.5" x2="12" y2="20.5" />
        <line x1="3.5" y1="12" x2="8.5" y2="12" />
        <line x1="15.5" y1="12" x2="20.5" y2="12" />
        <line x1="6" y1="6" x2="9.4" y2="9.4" />
        <line x1="14.6" y1="14.6" x2="18" y2="18" />
        <line x1="18" y1="6" x2="14.6" y2="9.4" />
        <line x1="9.4" y1="14.6" x2="6" y2="18" />
      </svg>
    );
  }
  // grooved_rainbow_disc
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.4" opacity="0.8" />
      <circle cx="12" cy="12" r="2.4" stroke="currentColor" strokeWidth="1.3" opacity="0.7" />
      <path d="M12 5.2 A6.8 6.8 0 0 1 18.2 9.2" stroke="#EF4444" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M18.6 10.6 A6.8 6.8 0 0 1 16.8 16.8" stroke="#22C55E" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M15.4 17.9 A6.8 6.8 0 0 1 8.6 17.9" stroke="#38BDF8" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
};

const LampLayoutIcon: React.FC<{ layout: LampLayoutMode }> = ({ layout }) => {
  if (layout === 'single') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
        <circle cx="12" cy="12" r="3.4" />
      </svg>
    );
  }
  if (layout === 'pair') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
        <circle cx="8" cy="12" r="2.7" />
        <circle cx="16" cy="12" r="2.7" />
      </svg>
    );
  }
  if (layout === 'quad_210a') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
        <circle cx="8" cy="8" r="2.3" />
        <circle cx="16" cy="8" r="2.3" />
        <circle cx="8" cy="16" r="2.3" />
        <circle cx="16" cy="16" r="2.3" />
      </svg>
    );
  }
  // ring_18
  const dots = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return [12 + Math.cos(a) * 7.2, 12 + Math.sin(a) * 7.2];
  });
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
      {dots.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="1.25" />
      ))}
    </svg>
  );
};

export interface RibbedGlassWorkspaceProps {
  externalExperimentRequest?: ZlecenieEksperymentuMagnetycznego | null;
}

export const RibbedGlassWorkspace: React.FC<RibbedGlassWorkspaceProps> = ({
  externalExperimentRequest,
}) => {
  const initialPreset = RIBBED_GLASS_PRESETS[0];
  const initialSaved = useMemo(() => {
    const raw = loadPersistedState<PersistedRibbedGlassState>(STORAGE_KEYS.ribbedGlass);
    return raw?.schemaVersion === PERSISTED_RIBBED_SCHEMA_VERSION ? raw : null;
  }, []);

  const [activePresetId, setActivePresetId] = useState<string>(
    () => initialSaved?.activePresetId ?? initialPreset.id
  );
  const [surfaceKind, setSurfaceKind] = useState<PatternedSurfaceKind>(
    () => initialSaved?.surfaceKind ?? initialPreset.surfaceKind
  );
  const [plateAngleDeg, setPlateAngleDeg] = useState<number>(
    () => initialSaved?.plateAngleDeg ?? initialPreset.plateAngleDeg
  );
  const [grooveSigma, setGrooveSigma] = useState<number>(
    () => initialSaved?.grooveSigma ?? initialPreset.grooveSigma
  );
  const [lateralSpread, setLateralSpread] = useState<number>(
    () => initialSaved?.lateralSpread ?? initialPreset.lateralSpread
  );
  const [lampLayout, setLampLayout] = useState<LampLayoutMode>(
    () => initialSaved?.lampLayout ?? initialPreset.lampLayout
  );
  const [colorMode, setColorMode] = useState<LampColorPaletteMode>(
    () => initialSaved?.colorMode ?? initialPreset.colorMode
  );
  const [lamps, setLamps] = useState<BackLampSource[]>(() =>
    Array.isArray(initialSaved?.lamps) && initialSaved.lamps.length > 0
      ? initialSaved.lamps.map((l) => ({ ...l, rgb: [...l.rgb] as [number, number, number] }))
      : buildLampSourcesForLayout(initialPreset.lampLayout, initialPreset.colorMode)
  );
  const [lampDepthMm, setLampDepthMm] = useState<number>(
    () => initialSaved?.lampDepthMm ?? initialPreset.lampDepthMm
  );
  const [milkiness, setMilkiness] = useState<number>(() =>
    typeof initialSaved?.milkiness === 'number'
      ? Math.max(0, Math.min(1, initialSaved.milkiness))
      : initialPreset.milkiness ?? 0.35
  );
  const [eye, setEye] = useState<ObserverEye3D>(() =>
    initialSaved?.eye ? { ...initialSaved.eye } : { ...initialPreset.eye }
  );
  const [autoHeadSway, setAutoHeadSway] = useState<boolean>(() =>
    typeof initialSaved?.autoHeadSway === 'boolean'
      ? initialSaved.autoHeadSway
      : Boolean(initialPreset.autoHeadSway)
  );

  // Podczas płynnej animacji kołysania głową (60 kl./s) pomijamy synchroniczny zapis JSON do localStorage w każdej klatce
  useEffect(() => {
    if (autoHeadSway) return;
    savePersistedState<PersistedRibbedGlassState>(STORAGE_KEYS.ribbedGlass, {
      schemaVersion: PERSISTED_RIBBED_SCHEMA_VERSION,
      activePresetId,
      surfaceKind,
      plateAngleDeg,
      grooveSigma,
      lateralSpread,
      lampLayout,
      colorMode,
      lamps,
      lampDepthMm,
      milkiness,
      eye,
      autoHeadSway,
    });
  }, [
    activePresetId,
    surfaceKind,
    plateAngleDeg,
    grooveSigma,
    lateralSpread,
    lampLayout,
    colorMode,
    lamps,
    lampDepthMm,
    milkiness,
    eye,
    autoHeadSway,
  ]);

  const glassCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const parallaxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tubeRayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const webglRendererRef = useRef<RibbedGlassWebGLRenderer | null>(null);
  const webglInitTriedRef = useRef<boolean>(false);

  const glassDragStateRef = useRef<
    | { mode: 'lamp'; lampId: string }
    | { mode: 'eye'; startClientX: number; startClientY: number; startEyeX: number; startEyeY: number }
    | null
  >(null);
  const parallaxDragRef = useRef<boolean>(false);

  // Płynne kołysanie głową obserwatora lewo–prawo
  useEffect(() => {
    if (!autoHeadSway) return;
    let rafId = 0;
    const t0 = performance.now();
    const basePhase = Math.asin(Math.max(-1, Math.min(1, eye.xMm / 64)));

    const step = (now: number) => {
      const elapsedSec = (now - t0) / 1000;
      const nextX = Number((64 * Math.sin(basePhase + elapsedSec * 1.25)).toFixed(1));
      setEye((prev) => ({ ...prev, xMm: nextX }));
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [autoHeadSway]);

  const handleApplyPreset = useCallback((presetId: string) => {
    const found = RIBBED_GLASS_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePresetId(found.id);
    setSurfaceKind(found.surfaceKind);
    setPlateAngleDeg(found.plateAngleDeg);
    setGrooveSigma(found.grooveSigma);
    setLateralSpread(found.lateralSpread);
    setLampLayout(found.lampLayout);
    setColorMode(found.colorMode);
    setLamps(buildLampSourcesForLayout(found.lampLayout, found.colorMode));
    setLampDepthMm(found.lampDepthMm);
    setMilkiness(found.milkiness ?? 0.35);
    setEye({ ...found.eye });
    setAutoHeadSway(Boolean(found.autoHeadSway));
  }, []);

  const lastHandledExternalTimestampRef = useRef<number>(0);

  useEffect(() => {
    if (
      !externalExperimentRequest ||
      externalExperimentRequest.podzakladka !== 'szklo-prazkowane' ||
      externalExperimentRequest.znacznikCzasu === lastHandledExternalTimestampRef.current
    ) {
      return;
    }
    lastHandledExternalTimestampRef.current = externalExperimentRequest.znacznikCzasu;
    if (externalExperimentRequest.presetId) {
      handleApplyPreset(externalExperimentRequest.presetId);
    }
  }, [externalExperimentRequest, handleApplyPreset]);

  const handleSelectLampLayout = (nextLayout: LampLayoutMode) => {
    setActivePresetId('custom');
    setLampLayout(nextLayout);
    setLamps(buildLampSourcesForLayout(nextLayout, colorMode));
  };

  const handleSelectColorMode = (nextColorMode: LampColorPaletteMode) => {
    setActivePresetId('custom');
    setColorMode(nextColorMode);
    setLamps((prev) => {
      const templated = buildLampSourcesForLayout(lampLayout, nextColorMode);
      if (templated.length !== prev.length) return templated;
      return prev.map((lamp, idx) => ({
        ...lamp,
        rgb: templated[idx].rgb,
      }));
    });
  };

  const glassConfig: RibbedGlassConfig = useMemo(
    () => ({
      surfaceKind,
      plateAngleDeg,
      grooveSigma,
      lateralSpread,
      lampDepthMm,
      eye,
      lamps,
      grooveOverlayStrength: FIXED_GROOVE_OVERLAY_STRENGTH,
      milkiness,
      exposure: FIXED_EXPOSURE,
    }),
    [surfaceKind, plateAngleDeg, grooveSigma, lateralSpread, lampDepthMm, eye, lamps, milkiness]
  );

  const projectedLamps = useMemo(
    () => lamps.map((lamp) => projectLampToGlassPlane(lamp, lampDepthMm, eye)),
    [lamps, lampDepthMm, eye]
  );

  useEffect(() => {
    return () => {
      webglRendererRef.current?.dispose();
      webglRendererRef.current = null;
    };
  }, []);

  // 1. Renderowanie głównego widoku przez prążkowaną szybę (natywny WebGL2 840x840 z automatycznym zapasem CPU 2D)
  useEffect(() => {
    const canvas = glassCanvasRef.current;
    if (!canvas) return;

    if (!webglInitTriedRef.current) {
      webglInitTriedRef.current = true;
      const glRenderer = new RibbedGlassWebGLRenderer(canvas);
      if (glRenderer.isAvailable) {
        webglRendererRef.current = glRenderer;
      } else {
        glRenderer.dispose();
      }
    }

    if (webglRendererRef.current?.render(glassConfig, RIBBED_PLATE_HALF_EXTENT_MM)) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!offscreenCanvasRef.current) {
      const off = document.createElement('canvas');
      off.width = BUFFER_RES;
      off.height = BUFFER_RES;
      offscreenCanvasRef.current = off;
    }
    const offCanvas = offscreenCanvasRef.current;
    const offCtx = offCanvas.getContext('2d');
    if (!offCtx) return;

    const rgba = renderPatternedGlassBuffer(
      BUFFER_RES,
      BUFFER_RES,
      glassConfig,
      RIBBED_PLATE_HALF_EXTENT_MM
    );
    const imgData = new ImageData(new Uint8ClampedArray(rgba), BUFFER_RES, BUFFER_RES);
    offCtx.putImageData(imgData, 0, 0);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(offCanvas, 0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
    ctx.restore();
  }, [glassConfig]);

  // 1B. Renderowanie przekroju kołowego pojedynczego szklanego prążka (Rys. 2.10A / 3.2c)
  useEffect(() => {
    const canvas = tubeRayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, w, h);

    const refLampX = lamps[0]?.xMm ?? 0;
    const incDeg = Math.max(
      -26,
      Math.min(
        26,
        (Math.atan2(eye.xMm - refLampX, Math.max(40, eye.zMm + lampDepthMm)) * 180) / Math.PI
      )
    );
    const rays = traceTubeCrossSectionRays(incDeg, 1.52, 9);

    const cx = w * 0.48;
    const cy = h * 0.52;
    const rPx = Math.min(w, h) * 0.27;
    const toPx = (pt: [number, number]): [number, number] => [
      cx + pt[0] * rPx,
      cy + pt[1] * rPx,
    ];

    // Przekrój kołowy prążka / rurki szklanej (n = 1.52)
    const glassGrad = ctx.createRadialGradient(cx - rPx * 0.25, cy - rPx * 0.25, 2, cx, cy, rPx);
    glassGrad.addColorStop(0, `rgba(125, 211, 252, ${(0.22 + milkiness * 0.24).toFixed(2)})`);
    glassGrad.addColorStop(1, `rgba(14, 116, 144, ${(0.14 + milkiness * 0.16).toFixed(2)})`);
    ctx.fillStyle = glassGrad;
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const lampColor = lamps[0]?.rgb ?? [1.0, 0.92, 0.78];
    for (const ray of rays) {
      const pStart = toPx(ray.incomingStart);
      const pEntry = toPx(ray.entryPoint);
      const pExit = toPx(ray.exitPoint);
      const pEnd = toPx(ray.outgoingEnd);

      ctx.strokeStyle = rgbToCss(lampColor, 0.55 * ray.transmittedWeight);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(pStart[0], pStart[1]);
      ctx.lineTo(pEntry[0], pEntry[1]);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(pEntry[0], pEntry[1]);
      ctx.lineTo(pExit[0], pExit[1]);
      ctx.stroke();

      ctx.strokeStyle = rgbToCss(lampColor, 0.88 * ray.transmittedWeight);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pExit[0], pExit[1]);
      ctx.lineTo(pEnd[0], pEnd[1]);
      ctx.stroke();

      if (ray.internalBouncePoint && ray.internalBounceExitEnd) {
        const pBounce = toPx(ray.internalBouncePoint);
        const pBounceOut = toPx(ray.internalBounceExitEnd);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(pExit[0], pExit[1]);
        ctx.lineTo(pBounce[0], pBounce[1]);
        ctx.lineTo(pBounceOut[0], pBounceOut[1]);
        ctx.stroke();
      }
    }

    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.font = '500 10.5px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Lampka ->', 10, 16);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('-> Wachlarz do oka', w - 10, 16);
  }, [eye.xMm, eye.zMm, lampDepthMm, lamps, milkiness]);

  // 2. Renderowanie rzutu z góry: Lampki (z < 0) -> Szyba (z = 0) -> Ruchome Oko (z > 0)
  useEffect(() => {
    const canvas = parallaxCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, w, h);

    // Siatka tła
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.42)';
    ctx.lineWidth = 1;
    for (let gx = 40; gx < w; gx += 45) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 36; gy < h; gy += 45) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    const centerX = w * 0.5;
    const glassY = Math.round(h * 0.42);
    const xScale = (w * 0.78) / (2 * RIBBED_PLATE_HALF_EXTENT_MM);
    const zLampToPx = (zDepthMm: number) =>
      Math.max(28, glassY - (zDepthMm / 180) * (glassY - 30));
    const zEyeToPx = (zEyeMm: number) =>
      Math.min(h - 32, glassY + (zEyeMm / 340) * (h - glassY - 36));

    const toPxX = (xMm: number) => centerX + xMm * xScale;

    // Oś środkowa stanowiska (x = 0)
    ctx.save();
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(centerX, 16);
    ctx.lineTo(centerX, h - 16);
    ctx.stroke();
    ctx.restore();

    const lampY = zLampToPx(lampDepthMm);
    const eyeX = toPxX(eye.xMm);
    const eyeY = zEyeToPx(eye.zMm);

    const displayLamps = lamps.length <= 4 ? lamps : [lamps[0], lamps[9]];
    if (Math.abs(eye.xMm) > 3 && displayLamps.length > 0) {
      const refLamp = displayLamps[0];
      const refProj = projectLampToGlassPlane(refLamp, lampDepthMm, {
        xMm: 0,
        yMm: 0,
        zMm: eye.zMm,
      });
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(toPxX(refLamp.xMm), lampY);
      ctx.lineTo(toPxX(refProj.xMm), glassY);
      ctx.lineTo(centerX, eyeY);
      ctx.stroke();
      ctx.restore();
    }

    displayLamps.forEach((lamp) => {
      const proj = projectLampToGlassPlane(lamp, lampDepthMm, eye);
      const lPxX = toPxX(lamp.xMm);
      const pPxX = toPxX(proj.xMm);

      for (const offsetMm of [-22, -11, 11, 22]) {
        const ribX = proj.xMm + offsetMm;
        if (Math.abs(ribX) > RIBBED_PLATE_HALF_EXTENT_MM - 4) continue;
        const rPxX = toPxX(ribX);
        ctx.save();
        ctx.strokeStyle = rgbToCss(lamp.rgb, 0.19);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(lPxX, lampY);
        ctx.lineTo(rPxX, glassY);
        ctx.lineTo(eyeX, eyeY);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = rgbToCss(lamp.rgb, 0.9);
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(lPxX, lampY);
      ctx.lineTo(pPxX, glassY);
      ctx.lineTo(eyeX, eyeY);
      ctx.stroke();

      ctx.fillStyle = rgbToCss(lamp.rgb, 1);
      ctx.beginPath();
      ctx.arc(pPxX, glassY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Tafla prążkowanego szkła (z = 0)
    const plateLeft = toPxX(-RIBBED_PLATE_HALF_EXTENT_MM);
    const plateRight = toPxX(RIBBED_PLATE_HALF_EXTENT_MM);
    ctx.save();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
    ctx.lineWidth = 1.4;
    ctx.fillRect(plateLeft, glassY - 4, plateRight - plateLeft, 8);
    ctx.beginPath();
    const ribStepPx = 10;
    for (let rx = plateLeft + 5; rx <= plateRight - 5; rx += ribStepPx) {
      ctx.moveTo(rx - 4, glassY + 4);
      ctx.arc(rx, glassY + 4, 4, Math.PI, 0, true);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(plateLeft, glassY - 4);
    ctx.lineTo(plateRight, glassY - 4);
    ctx.stroke();
    ctx.restore();

    // Lampki za szybą (z < 0)
    displayLamps.forEach((lamp) => {
      const lx = toPxX(lamp.xMm);
      const grad = ctx.createRadialGradient(lx, lampY, 1, lx, lampY, 13);
      grad.addColorStop(0, rgbToCss(lamp.rgb, 0.95));
      grad.addColorStop(0.5, rgbToCss(lamp.rgb, 0.35));
      grad.addColorStop(1, rgbToCss(lamp.rgb, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lx, lampY, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = rgbToCss(lamp.rgb, 1);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(lx, lampY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Przesuwalny symbol oka obserwatora przed szybą (z > 0)
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plateLeft + 12, eyeY);
    ctx.lineTo(plateRight - 12, eyeY);
    ctx.stroke();

    ctx.fillStyle = 'rgba(14, 165, 233, 0.2)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(eyeX, eyeY + 8, 16, Math.PI * 1.18, Math.PI * 1.82);
    ctx.arc(eyeX, eyeY - 12, 16, Math.PI * 0.18, Math.PI * 0.82);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(eyeX, eyeY - 2, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(eyeX, eyeY - 3, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
    ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Lampki (${Math.round(lampDepthMm)} mm)`, 12, 20);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.88)';
    ctx.fillText('Szyba', 12, glassY - 10);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(
      `Oko: ${eye.xMm > 0 ? '+' : ''}${Math.round(eye.xMm)} mm`,
      12,
      h - 12
    );
  }, [lamps, lampDepthMm, eye]);

  // Obsługa myszy / dotyku na głównym widoku szyby (przeciąganie lampek lub przesuwanie głowy obserwatora)
  const clientToGlassMm = (
    canvas: HTMLCanvasElement,
    clientX: number,
    clientY: number
  ): [number, number] => {
    const rect = canvas.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(1, rect.width);
    const ny = (clientY - rect.top) / Math.max(1, rect.height);
    const xMm = (nx * 2 - 1) * RIBBED_PLATE_HALF_EXTENT_MM;
    const yMm = (1 - ny * 2) * RIBBED_PLATE_HALF_EXTENT_MM;
    return [xMm, yMm];
  };

  const handleGlassPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = glassCanvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const [clickX, clickY] = clientToGlassMm(canvas, e.clientX, e.clientY);

    if (lamps.length <= 4) {
      let closestId: string | null = null;
      let closestDist = 16;
      for (const pLamp of projectedLamps) {
        const d = Math.hypot(clickX - pLamp.xMm, clickY - pLamp.yMm);
        if (d < closestDist) {
          closestDist = d;
          closestId = pLamp.id;
        }
      }
      if (closestId) {
        setActivePresetId('custom');
        glassDragStateRef.current = { mode: 'lamp', lampId: closestId };
        return;
      }
    }

    setAutoHeadSway(false);
    setActivePresetId('custom');
    glassDragStateRef.current = {
      mode: 'eye',
      startClientX: e.clientX,
      startClientY: e.clientY,
      startEyeX: eye.xMm,
      startEyeY: eye.yMm,
    };
  };

  const handleGlassPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = glassDragStateRef.current;
    const canvas = glassCanvasRef.current;
    if (!drag || !canvas) return;

    if (drag.mode === 'lamp') {
      const [targetProjX, targetProjY] = clientToGlassMm(
        canvas,
        e.clientX,
        e.clientY
      );
      const dO = Math.max(20, eye.zMm);
      const dL = Math.max(5, lampDepthMm);
      const nextLampX = Math.max(
        -86,
        Math.min(86, ((dO + dL) * targetProjX - dL * eye.xMm) / dO)
      );
      const nextLampY = Math.max(
        -86,
        Math.min(86, ((dO + dL) * targetProjY - dL * eye.yMm) / dO)
      );
      setLamps((prev) =>
        prev.map((l) =>
          l.id === drag.lampId
            ? {
                ...l,
                xMm: Number(nextLampX.toFixed(1)),
                yMm: Number(nextLampY.toFixed(1)),
              }
            : l
        )
      );
    } else {
      const rect = canvas.getBoundingClientRect();
      const mmPerClientPxX =
        (2 * RIBBED_PLATE_HALF_EXTENT_MM) / Math.max(1, rect.width);
      const mmPerClientPxY =
        (2 * RIBBED_PLATE_HALF_EXTENT_MM) / Math.max(1, rect.height);
      const dxMm = (e.clientX - drag.startClientX) * mmPerClientPxX * 1.15;
      const dyMm = -(e.clientY - drag.startClientY) * mmPerClientPxY * 1.15;
      const nextEyeX = Math.max(-85, Math.min(85, drag.startEyeX + dxMm));
      const nextEyeY = Math.max(-85, Math.min(85, drag.startEyeY + dyMm));
      setEye((prev) => ({
        ...prev,
        xMm: Number(nextEyeX.toFixed(1)),
        yMm: Number(nextEyeY.toFixed(1)),
      }));
    }
  };

  const handleGlassPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = glassCanvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    glassDragStateRef.current = null;
  };

  // Bezpośrednie przeciąganie oka obserwatora na rzucie z góry
  const updateEyeFromParallaxCanvas = (
    canvas: HTMLCanvasElement,
    clientX: number,
    clientY: number
  ) => {
    const rect = canvas.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(1, rect.width);
    const ny = (clientY - rect.top) / Math.max(1, rect.height);
    const xMm = Math.max(
      -85,
      Math.min(85, ((nx - 0.5) / 0.78) * (2 * RIBBED_PLATE_HALF_EXTENT_MM))
    );

    const glassRatio = 0.42;
    let nextZ = eye.zMm;
    if (ny > glassRatio + 0.06) {
      const normZ = (ny - glassRatio) / (1 - glassRatio - 0.08);
      nextZ = Math.max(90, Math.min(320, Math.round(normZ * 340)));
    }

    setAutoHeadSway(false);
    setActivePresetId('custom');
    setEye((prev) => ({
      ...prev,
      xMm: Number(xMm.toFixed(1)),
      zMm: nextZ,
    }));
  };

  const primaryApparentShiftMm = useMemo(() => {
    if (lamps.length === 0 || projectedLamps.length === 0) return 0;
    return projectedLamps[0].xMm - lamps[0].xMm;
  }, [lamps, projectedLamps]);

  const isRotatableSurface =
    surfaceKind === 'ribbed_tubes' ||
    surfaceKind === 'crossed_90' ||
    surfaceKind === 'triple_60' ||
    surfaceKind === 'stamped_hex';

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col lg:flex-row items-stretch gap-3 p-3 overflow-y-auto lg:overflow-hidden bg-slate-950 text-slate-100">
      {/* STREFA DOŚWIADCZALNA: Szyba + Rzut z góry */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.85fr)] gap-4 items-center justify-items-center">
        {/* Panel 1: Widok przez szybę */}
        <div className="w-full h-full min-h-[360px] flex flex-col items-center justify-center gap-1.5">
          <div className="w-full max-w-[min(880px,calc(100cqh-102px))] flex items-center justify-between text-xs text-slate-300 font-medium px-1">
            <span>Szyba</span>
            <span className="font-mono text-[11px] text-sky-300 tabular-nums whitespace-nowrap">
              Oko: {eye.xMm > 0 ? '+' : ''}
              {Math.round(eye.xMm)} mm
            </span>
          </div>

          <div className="relative aspect-square w-full max-w-[min(880px,calc(100cqh-102px))] bg-slate-950 border border-slate-800/90 rounded-2xl overflow-hidden flex items-center justify-center">
            <canvas
              ref={glassCanvasRef}
              data-testid="ribbed-glass-observer-canvas"
              width={GLASS_CANVAS_PX}
              height={GLASS_CANVAS_PX}
              onPointerDown={handleGlassPointerDown}
              onPointerMove={handleGlassPointerMove}
              onPointerUp={handleGlassPointerUp}
              onPointerCancel={handleGlassPointerUp}
              className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
            />
          </div>
        </div>

        {/* Panel 2: Rzut z góry (ruch oka obserwatora) */}
        <div className="w-full h-full min-h-[260px] flex flex-col items-center justify-center gap-1.5">
          <div className="w-full max-w-[460px] flex items-center justify-between text-xs text-slate-300 font-medium px-1">
            <span>Rzut z góry</span>
            <span className="font-mono text-[11px] text-amber-300 tabular-nums whitespace-nowrap">
              Smuga: {primaryApparentShiftMm > 0 ? '+' : ''}
              {primaryApparentShiftMm.toFixed(1)} mm
            </span>
          </div>

          <div className="w-full max-w-[460px] aspect-[4/3] max-h-[calc(100cqh-118px)] bg-slate-950 border border-slate-800/90 rounded-2xl overflow-hidden">
            <canvas
              ref={parallaxCanvasRef}
              data-testid="ribbed-glass-parallax-canvas"
              width={540}
              height={405}
              onPointerDown={(e) => {
                const c = parallaxCanvasRef.current;
                if (!c) return;
                c.setPointerCapture(e.pointerId);
                parallaxDragRef.current = true;
                updateEyeFromParallaxCanvas(c, e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (!parallaxDragRef.current || !parallaxCanvasRef.current) return;
                updateEyeFromParallaxCanvas(
                  parallaxCanvasRef.current,
                  e.clientX,
                  e.clientY
                );
              }}
              onPointerUp={(e) => {
                const c = parallaxCanvasRef.current;
                if (c && c.hasPointerCapture(e.pointerId)) {
                  c.releasePointerCapture(e.pointerId);
                }
                parallaxDragRef.current = false;
              }}
              className="w-full h-full block cursor-ew-resize touch-none"
            />
          </div>

          <div className="w-full max-w-[460px] flex items-center justify-between text-xs text-slate-300 font-medium px-1 pt-1">
            <span>Przekrój pojedynczego prążka (załamanie promieni)</span>
            <span className="font-mono text-[11px] text-sky-300 tabular-nums">n = 1,52</span>
          </div>
          <div className="w-full max-w-[460px] h-[142px] shrink-0 bg-slate-950 border border-slate-800/90 rounded-xl overflow-hidden">
            <canvas
              ref={tubeRayCanvasRef}
              data-testid="ribbed-glass-tube-ray-canvas"
              width={460}
              height={142}
              className="w-full h-full block"
            />
          </div>
        </div>
      </div>

      {/* KOMPAKTOWY PRAWY PANEL IKONOWY */}
      <aside className="w-full lg:w-64 shrink-0 bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col gap-3">
        {/* 1. Wybór gotowego doświadczenia */}
        <select
          aria-label="Wybór doświadczenia ze szkłem prążkowanym"
          value={activePresetId}
          onChange={(e) => {
            if (e.target.value !== 'custom') {
              handleApplyPreset(e.target.value);
            }
          }}
          className="w-full h-9 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-sky-400 focus:outline-none px-2.5 text-xs text-slate-200 truncate"
        >
          {activePresetId === 'custom' && (
            <option value="custom">Własny układ szyby</option>
          )}
          {RIBBED_GLASS_PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.title}
            </option>
          ))}
        </select>

        {/* 2. Kołysanie głową i wyśrodkowanie oka */}
        <div className="pt-2.5 border-t border-slate-800 flex items-center gap-1.5">
          <button
            type="button"
            aria-pressed={autoHeadSway}
            title={autoHeadSway ? 'Zatrzymaj kołysanie głową' : 'Kołysz głową lewo–prawo'}
            onClick={() => setAutoHeadSway((prev) => !prev)}
            className={`flex-1 h-10 rounded-lg border flex items-center justify-center gap-2 text-xs font-semibold transition whitespace-nowrap ${
              autoHeadSway
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-slate-950 border-slate-800 text-slate-200 hover:bg-slate-800'
            }`}
          >
            {autoHeadSway ? (
              <>
                <Pause className="w-4 h-4" />
                Zatrzymaj
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Kołysz głową
              </>
            )}
          </button>

          <button
            type="button"
            aria-label="Wyśrodkuj oko obserwatora"
            title="Wyśrodkuj oko obserwatora"
            onClick={() => {
              setAutoHeadSway(false);
              setEye((prev) => ({ ...prev, xMm: 0, yMm: 0 }));
            }}
            className="w-10 h-10 shrink-0 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* 3. Rodzaj szyby / układu rowków — czyste ikony */}
        <div className="pt-2.5 border-t border-slate-800 space-y-2">
          <div className="grid grid-cols-4 gap-1.5">
            {SURFACE_KIND_SPECS.map((spec) => {
              const active = surfaceKind === spec.id;
              return (
                <button
                  key={spec.id}
                  type="button"
                  aria-pressed={active}
                  aria-label={spec.shortLabel}
                  title={spec.fullLabel}
                  onClick={() => {
                    setActivePresetId('custom');
                    setSurfaceKind(spec.id);
                  }}
                  className={`h-10 rounded-lg border flex items-center justify-center transition ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                  }`}
                >
                  <SurfacePatternIcon kind={spec.id} />
                </button>
              );
            })}
          </div>

          {isRotatableSurface && (
            <div className="flex items-center gap-2 pt-0.5" title="Obrót rowków szyby">
              <RefreshCw className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="range"
                aria-label="Obrót rowków szyby"
                min={0}
                max={180}
                step={1}
                value={plateAngleDeg}
                onChange={(e) => {
                  setActivePresetId('custom');
                  setPlateAngleDeg(Number(e.target.value));
                }}
                className="flex-1 accent-sky-400"
              />
              <span className="font-mono text-[11px] text-sky-300 tabular-nums w-8 text-right shrink-0">
                {Math.round(plateAngleDeg)}°
              </span>
            </div>
          )}
        </div>

        {/* 4. Lampki za szybą — układ, barwa i głębokość */}
        <div className="pt-2.5 border-t border-slate-800 space-y-2">
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'single', title: '1 lampka' },
                { id: 'pair', title: '2 lampki' },
                { id: 'quad_210a', title: '4 lampki' },
                { id: 'ring_18', title: 'Wianuszek 18 lampek' },
              ] as Array<{ id: LampLayoutMode; title: string }>
            ).map((item) => {
              const active = lampLayout === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  aria-label={item.title}
                  title={item.title}
                  onClick={() => handleSelectLampLayout(item.id)}
                  className={`h-10 rounded-lg border flex items-center justify-center transition ${
                    active
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                  }`}
                >
                  <LampLayoutIcon layout={item.id} />
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              aria-pressed={colorMode === 'warm_white'}
              aria-label="Ciepła biel"
              title="Ciepła biel"
              onClick={() => handleSelectColorMode('warm_white')}
              className={`h-10 rounded-lg border flex items-center justify-center transition ${
                colorMode === 'warm_white'
                  ? 'bg-sky-500/20 border-sky-400'
                  : 'bg-slate-950 border-slate-800 hover:bg-slate-800'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-amber-100 border border-white/80 shadow-[0_0_8px_rgba(254,243,199,0.7)]" />
            </button>

            <button
              type="button"
              aria-pressed={colorMode === 'multicolor'}
              aria-label="Cztery barwy"
              title="Cztery barwy"
              onClick={() => handleSelectColorMode('multicolor')}
              className={`h-10 rounded-lg border flex items-center justify-center transition ${
                colorMode === 'multicolor'
                  ? 'bg-emerald-500/20 border-emerald-400'
                  : 'bg-slate-950 border-slate-800 hover:bg-slate-800'
              }`}
            >
              <span className="grid grid-cols-2 gap-0.5">
                <span className="w-2 h-2 rounded-full bg-red-500" />
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="w-2 h-2 rounded-full bg-sky-400" />
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 pt-0.5" title="Głębokość lampek za szybą">
            <MoveVertical className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <input
              type="range"
              aria-label="Głębokość lampek za szybą"
              min={10}
              max={175}
              step={1}
              value={lampDepthMm}
              onChange={(e) => {
                setActivePresetId('custom');
                setLampDepthMm(Number(e.target.value));
              }}
              className="flex-1 accent-amber-400"
            />
            <span className="font-mono text-[11px] text-amber-300 tabular-nums w-11 text-right shrink-0">
              {Math.round(lampDepthMm)} mm
            </span>
          </div>

          <div className="flex items-center gap-2 pt-0.5" title="Zmatowienie szyby (mleczność szkła)">
            <Droplets className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <input
              type="range"
              aria-label="Zmatowienie szyby"
              min={0}
              max={100}
              step={1}
              value={Math.round(milkiness * 100)}
              onChange={(e) => {
                setActivePresetId('custom');
                setMilkiness(Number(e.target.value) / 100);
              }}
              className="flex-1 accent-sky-400"
            />
            <span className="font-mono text-[11px] text-sky-200 tabular-nums w-11 text-right shrink-0">
              {Math.round(milkiness * 100)}%
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
};
