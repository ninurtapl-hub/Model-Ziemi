import React, { useEffect, useRef, useCallback } from 'react';
import {
  FerroMagnet,
  FerroMagnetShape,
  FerroFieldGrid,
  FerroOpticsConfig,
  FerroLensShape,
  FerroViewPlane,
  FERRO_LED_COLORS,
  FERROCELL_RADIUS_MM,
  FERROCELL_HALF_SIDE_MM,
  FERROCELL_SQUARE_LED_OFFSET_MM,
  buildLedSources,
  createStandardFerroMagnet,
  resolveMagnetDragInteraction,
  getMagnetFootprintHalfExtents,
  getMagnet3DBounds,
  getAssembly3DLayout,
} from './fizykaSoczewki';
import { createFerrocellRenderer, FerroWebGLHandle } from './rendererSoczewki';

export interface LaserProbeOverlay {
  xMm: number;
  yMm: number;
  colorHex: string;
  coreHex: string;
  inPlaneNeedleAngleDeg?: number;
  chainAlignment?: number;
  beamTiltDeg?: number;
  beamAzimuthDeg?: number;
  hideLeds?: boolean;
  isBlocked?: boolean;
  onMoveProbe: (xMm: number, yMm: number) => void;
}

interface FerrocellCanvasProps {
  magnets: FerroMagnet[];
  selectedMagnetId: string | null;
  onSelectMagnet: (id: string | null) => void;
  onUpdateMagnet: (id: string, patch: Partial<FerroMagnet>) => void;
  onSetMagnets: (next: FerroMagnet[]) => void;
  onInteractionChange?: (active: boolean) => void;
  grid: FerroFieldGrid;
  optics: FerroOpticsConfig;
  snapEnabled: boolean;
  plane?: FerroViewPlane;
  caption?: string;
  axisLabel?: string;
  sideFlipped?: boolean;
  onFlipSide?: () => void;
  pendingShape?: FerroMagnetShape | null;
  onPlacePendingShape?: (
    shape: FerroMagnetShape,
    uMm: number,
    vScreenMm: number,
    plane: FerroViewPlane
  ) => void;
  onCancelPendingShape?: () => void;
  compact?: boolean;
  maxSizeClass?: string;
  headerLeft?: React.ReactNode;
  headerRight?: React.ReactNode;
  laserProbe?: LaserProbeOverlay;
}

type LateralViewPlane = 'xz' | 'zy' | 'yx_top' | 'yx_bottom';

interface SideProjectedBox {
  id: string;
  index: number;
  magnet: FerroMagnet;
  isPreview?: boolean;
  uCenterMm: number;
  vScreenCenterMm: number;
  baseCzOffsetMm: number;
  uMinHitMm: number;
  uMaxHitMm: number;
  vMinHitMm: number;
  vMaxHitMm: number;
  halfWMm: number;
  halfHMm: number;
  depthFromSheetMm: number;
  cosYaw: number;
  sinYaw: number;
}

function isLateralPlane(plane: FerroViewPlane): plane is LateralViewPlane {
  return plane === 'xz' || plane === 'zy' || plane === 'yx_top' || plane === 'yx_bottom';
}

function computeSideProjectedBoxes(
  magnets: FerroMagnet[],
  onGlass: boolean,
  plane: LateralViewPlane
): { boxes: SideProjectedBox[]; zSheetMm: number } {
  const layout = getAssembly3DLayout(magnets, onGlass);
  const boxes: SideProjectedBox[] = [];
  const isYAxis = plane === 'yx_top' || plane === 'yx_bottom';
  const sideSign = plane === 'zy' || plane === 'yx_top' ? 1 : -1;
  const uFrontDir = -sideSign;

  let maxHz = 0;
  for (let i = 0; i < layout.placements.length; i++) {
    if (layout.placements[i].bounds.localHalfZ > maxHz) {
      maxHz = layout.placements[i].bounds.localHalfZ;
    }
  }

  for (let i = 0; i < magnets.length; i++) {
    const m = magnets[i];
    const pl = layout.placements[i];
    const physYawRad = (-m.angleDeg * Math.PI) / 180.0;
    const rawCos = Math.cos(physYawRad);
    const rawSin = Math.sin(physYawRad);
    const cosYaw = isYAxis ? rawSin : rawCos;
    const sinYaw = isYAxis ? -rawCos : rawSin;

    const baseCzOffsetMm = maxHz - pl.bounds.localHalfZ;
    const uCenterMm = isYAxis ? pl.cx : uFrontDir * pl.cz;
    const vScreenCenterMm = isYAxis ? sideSign * pl.cz : -pl.cy;
    const depthFromSheetMm =
      plane === 'xz'
        ? Math.max(0, pl.xMinW - (layout.xLeftSheetMm + layout.gapMm))
        : plane === 'zy'
          ? Math.max(0, layout.xSheetMm - layout.gapMm - pl.xMaxW)
          : plane === 'yx_top'
            ? Math.max(0, layout.yTopSheetMm - layout.gapMm - pl.yMaxW)
            : Math.max(0, pl.yMinW - (layout.ySheetMm + layout.gapMm));

    const uMinHitMm = isYAxis ? pl.xMinW : plane === 'xz' ? pl.zMinW : -pl.zMaxW;
    const uMaxHitMm = isYAxis ? pl.xMaxW : plane === 'xz' ? pl.zMaxW : -pl.zMinW;
    const vMinHitMm = isYAxis ? (sideSign > 0 ? pl.zMinW : -pl.zMaxW) : -pl.yMaxW;
    const vMaxHitMm = isYAxis ? (sideSign > 0 ? pl.zMaxW : -pl.zMinW) : -pl.yMinW;

    const halfWMm = Math.max(
      2.5,
      Math.max(Math.abs(uMaxHitMm - uCenterMm), Math.abs(uCenterMm - uMinHitMm))
    );
    const halfHMm = Math.max(
      2.5,
      Math.max(Math.abs(vMaxHitMm - vScreenCenterMm), Math.abs(vScreenCenterMm - vMinHitMm))
    );

    boxes.push({
      id: m.id,
      index: i,
      magnet: m,
      uCenterMm,
      vScreenCenterMm,
      baseCzOffsetMm,
      uMinHitMm,
      uMaxHitMm,
      vMinHitMm,
      vMaxHitMm,
      halfWMm,
      halfHMm,
      depthFromSheetMm,
      cosYaw,
      sinYaw,
    });
  }

  return { boxes, zSheetMm: layout.zSheetMm };
}

export const FerrocellCanvas: React.FC<FerrocellCanvasProps> = ({
  magnets,
  selectedMagnetId,
  onSelectMagnet,
  onUpdateMagnet,
  onSetMagnets,
  onInteractionChange,
  grid,
  optics,
  snapEnabled,
  plane = 'xy',
  caption,
  axisLabel,
  sideFlipped = false,
  onFlipSide,
  pendingShape = null,
  onPlacePendingShape,
  onCancelPendingShape,
  compact = false,
  maxSizeClass,
  headerLeft,
  headerRight,
  laserProbe,
}) => {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<FerroWebGLHandle | null>(null);
  const magnetsRef = useRef<FerroMagnet[]>(magnets);
  const snapEnabledRef = useRef<boolean>(snapEnabled);
  const lensShapeRef = useRef<FerroLensShape>(optics.lensShape ?? 'circle');
  const planeRef = useRef<FerroViewPlane>(plane);
  const onGlassRef = useRef<boolean>(optics.onGlass);
  const laserProbeRef = useRef<LaserProbeOverlay | undefined>(laserProbe);
  const hoverWorldRef = useRef<{ xMm: number; yMm: number } | null>(null);
  magnetsRef.current = magnets;
  snapEnabledRef.current = snapEnabled;
  lensShapeRef.current = optics.lensShape ?? 'circle';
  planeRef.current = plane;
  onGlassRef.current = optics.onGlass;
  laserProbeRef.current = laserProbe;

  const draggingRef = useRef<{
    id: string;
    mode: 'move' | 'rotate' | 'laser_probe';
    offsetX: number;
    offsetY: number;
    baseCzOffset?: number;
  } | null>(null);
  const pendingCoordsRef = useRef<{ xMm: number; yMm: number } | null>(null);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = glCanvasRef.current;
    if (!canvas) return;
    const handle = createFerrocellRenderer(canvas);
    rendererRef.current = handle;
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      handle.dispose();
      rendererRef.current = null;
    };
  }, []);

  useEffect(() => {
    const drag = draggingRef.current;
    if (
      drag &&
      drag.mode !== 'laser_probe' &&
      !magnets.some((m) => m.id === drag.id)
    ) {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      draggingRef.current = null;
      pendingCoordsRef.current = null;
      onInteractionChange?.(false);
    }
  }, [magnets, onInteractionChange]);

  useEffect(() => {
    if (!rendererRef.current) return;
    rendererRef.current.render(grid, optics);
  }, [grid, optics]);

  const worldToPx = useCallback((xMm: number, yMm: number, w: number, h: number): [number, number] => {
    return [((xMm + 100) / 200) * w, ((yMm + 100) / 200) * h];
  }, []);

  const pxToWorld = useCallback((px: number, py: number, w: number, h: number): [number, number] => {
    return [-100 + (px / w) * 200, -100 + (py / h) * 200];
  }, []);

  const renderOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const mmToPx = w / 200;
    const isSquare = optics.lensShape === 'square';
    const ringRadiusPx = FERROCELL_RADIUS_MM * mmToPx;
    const halfSidePx = FERROCELL_HALF_SIDE_MM * mmToPx;

    // 1. Oprawa tafli soczewki (okrągła lub kwadratowa z podświetleniem od dołu)
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (isSquare) {
      const rCorner = 2.0 * mmToPx;
      ctx.roundRect(
        w * 0.5 - halfSidePx,
        h * 0.5 - halfSidePx,
        halfSidePx * 2,
        halfSidePx * 2,
        rCorner
      );
    } else {
      ctx.arc(w * 0.5, h * 0.5, ringRadiusPx, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.restore();

    // 2. Diody rozmieszczone wokół soczewki (w okręgu R=95.5 mm albo po 4 bokach kwadratu od dołu)
    const ringCount = Math.max(16, Math.min(72, Math.round(optics.ledCount)));
    const spec = FERRO_LED_COLORS.find((c) => c.id === optics.colorId) ?? FERRO_LED_COLORS[7];

    if (!laserProbe?.hideLeds) {
      ctx.save();
      if (optics.mode !== 'darkfield_ring') {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.30)';
        if (isSquare) {
          const perSide = Math.max(4, Math.round(ringCount / 4));
          const span = FERROCELL_HALF_SIDE_MM * 0.88;
          const off = FERROCELL_SQUARE_LED_OFFSET_MM;
          const drawDimDot = (xMm: number, yMm: number) => {
            const [lx, ly] = worldToPx(xMm, yMm, w, h);
            ctx.beginPath();
            ctx.arc(lx, ly, 2.2, 0, Math.PI * 2);
            ctx.fill();
          };
          for (let m = 0; m < perSide; m++) {
            const u = perSide === 1 ? 0 : -span + (2 * span * m) / (perSide - 1);
            drawDimDot(u, -off);
            drawDimDot(off, u);
            drawDimDot(-u, off);
            drawDimDot(-off, -u);
          }
        } else {
          for (let k = 0; k < ringCount; k++) {
            const ang = (2.0 * Math.PI * k) / ringCount;
            const xMm = FERROCELL_RADIUS_MM * Math.cos(ang);
            const yMm = -FERROCELL_RADIUS_MM * Math.sin(ang);
            const [lx, ly] = worldToPx(xMm, yMm, w, h);
            ctx.beginPath();
            ctx.arc(lx, ly, 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (optics.mode === 'polarized_crossed') {
        ctx.save();
        ctx.translate(54, 54);
        const rad = (optics.polarizerAngleDeg * Math.PI) / 180;
        ctx.rotate(rad);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.lineTo(14, 0);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(0, 14);
        ctx.stroke();
        ctx.restore();
      } else if (optics.mode === 'point_center_under') {
        const leds = buildLedSources(optics);
        const s0 = leds[0];
        if (s0) {
          const [lx, ly] = worldToPx(s0.x, -s0.y, w, h);
          const dotHex =
            optics.colorId === 'rainbow' || optics.colorId === 'wheeler_rgb'
              ? `rgb(${Math.round(s0.r * 255)}, ${Math.round(s0.g * 255)}, ${Math.round(s0.b * 255)})`
              : spec.swatchHex;

          ctx.save();
          ctx.strokeStyle = dotHex;
          ctx.lineWidth = 1.2;
          ctx.setLineDash([2.5, 2.5]);
          ctx.beginPath();
          ctx.arc(lx, ly, 7.5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.shadowColor = dotHex;
          ctx.shadowBlur = 9;
          ctx.fillStyle = dotHex;
          ctx.beginPath();
          ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else {
        const leds = buildLedSources(optics);
        for (let k = 0; k < leds.length; k++) {
          const s = leds[k];
          const xMm = s.x;
          const yMm = -s.y;
          const [lx, ly] = worldToPx(xMm, yMm, w, h);

          if (s.active === false) {
            ctx.shadowBlur = 0;
            ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
            ctx.beginPath();
            ctx.arc(lx, ly, 2.3, 0, Math.PI * 2);
            ctx.fill();
            continue;
          }

          const dotHex =
            optics.colorId === 'rainbow' || optics.colorId === 'wheeler_rgb'
              ? `rgb(${Math.round(s.r * 255)}, ${Math.round(s.g * 255)}, ${Math.round(s.b * 255)})`
              : spec.swatchHex;

          ctx.shadowColor = dotHex;
          ctx.shadowBlur = 6;
          ctx.fillStyle = dotHex;
          ctx.beginPath();
          ctx.arc(lx, ly, 2.9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.shadowBlur = 0;
      }
      ctx.restore();
    }

    const drawLaserProbeCrosshair = () => {
      if (!laserProbe) return;
      const [px, py] = worldToPx(laserProbe.xMm, laserProbe.yMm, w, h);
      ctx.save();

      // Kierunek ułożenia mikroigieł w cieczy pod plamką lasera
      if ((laserProbe.chainAlignment ?? 0) > 0.06 && laserProbe.inPlaneNeedleAngleDeg !== undefined) {
        const needleRad = (laserProbe.inPlaneNeedleAngleDeg * Math.PI) / 180;
        const barHalf = 19;
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 2.5]);
        ctx.beginPath();
        ctx.moveTo(px - Math.cos(needleRad) * barHalf, py - Math.sin(needleRad) * barHalf);
        ctx.lineTo(px + Math.cos(needleRad) * barHalf, py + Math.sin(needleRad) * barHalf);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Strzałka pochylenia padającej wiązki, gdy laser świeci pod skosem (beamTiltDeg > 0)
      if ((laserProbe.beamTiltDeg ?? 0) > 0.5) {
        const azRad = ((laserProbe.beamAzimuthDeg ?? 0) * Math.PI) / 180;
        const dirX = Math.cos(azRad);
        const dirY = -Math.sin(azRad);
        const tailLen = 14 + (laserProbe.beamTiltDeg ?? 0) * 0.45;
        const startX = px - dirX * tailLen;
        const startY = py - dirY * tailLen;

        ctx.strokeStyle = laserProbe.colorHex;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(px - dirX * 7, py - dirY * 7);
        ctx.stroke();
      }

      // Pierścień celownika lasera (bursztynowy znak blokady, gdy promień trafia w lity metal magnesu)
      const blocked = Boolean(laserProbe.isBlocked);
      ctx.strokeStyle = blocked ? '#F59E0B' : 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = blocked ? 1.75 : 1.35;
      ctx.beginPath();
      ctx.arc(px, py, 11.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(px - 16.5, py);
      ctx.lineTo(px - 7.5, py);
      ctx.moveTo(px + 7.5, py);
      ctx.lineTo(px + 16.5, py);
      ctx.moveTo(px, py - 16.5);
      ctx.lineTo(px, py - 7.5);
      ctx.moveTo(px, py + 7.5);
      ctx.lineTo(px, py + 16.5);
      ctx.stroke();

      if (blocked) {
        // Przekreślenie plamki i czytelny znacznik zatrzymania promienia na nieprzezroczystym metalu
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(px - 7.5, py - 7.5);
        ctx.lineTo(px + 7.5, py + 7.5);
        ctx.moveTo(px + 7.5, py - 7.5);
        ctx.lineTo(px - 7.5, py + 7.5);
        ctx.stroke();

        ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = '#FCD34D';
        ctx.fillText('ZASŁONIĘTE METALEM', px, py - 17);
      } else {
        // Jaskrawa plamka wiązki lasera przechodzącej przez szkło
        const glow = ctx.createRadialGradient(px, py, 0.5, px, py, 13);
        glow.addColorStop(0, laserProbe.coreHex);
        glow.addColorStop(0.32, laserProbe.colorHex);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, 13, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = laserProbe.coreHex;
        ctx.beginPath();
        ctx.arc(px, py, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    if (laserProbe?.hideLeds) {
      // Subtelne osie pomocnicze ciemni na tafli soczewki, ułatwiające celowanie w środek i obrzeże bieguna
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
      ctx.lineWidth = 1;
      for (const rGuideMm of [30, 60]) {
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, rGuideMm * mmToPx, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - ringRadiusPx, h * 0.5);
      ctx.lineTo(w * 0.5 + ringRadiusPx, h * 0.5);
      ctx.moveTo(w * 0.5, h * 0.5 - ringRadiusPx);
      ctx.lineTo(w * 0.5, h * 0.5 + ringRadiusPx);
      ctx.stroke();
      ctx.restore();
    }

    const showRealOutlines = optics.onGlass || Boolean(laserProbe);
    const activeHover = pendingShape ? hoverWorldRef.current : null;
    if (!showRealOutlines && !activeHover) {
      return;
    }

    // 3A. Rzuty boczne 3D osi X (zy / xz) oraz osi Y (yx_top / yx_bottom)
    if (isLateralPlane(plane)) {
      const isYAxis = plane === 'yx_top' || plane === 'yx_bottom';
      const sideSign = plane === 'zy' || plane === 'yx_top' ? 1 : -1;
      const uFrontDir = -sideSign;
      const { boxes, zSheetMm } = showRealOutlines
        ? computeSideProjectedBoxes(magnets, optics.onGlass, plane)
        : { boxes: [] as SideProjectedBox[], zSheetMm: 0 };

      if (showRealOutlines) {
        const halfSpanMm = isSquare ? FERROCELL_HALF_SIDE_MM - 4 : FERROCELL_RADIUS_MM * 0.86;
        if (isYAxis) {
          const [, sheetPy] = worldToPx(0, sideSign * zSheetMm, w, h);
          const [lineX0] = worldToPx(-halfSpanMm, 0, w, h);
          const [lineX1] = worldToPx(halfSpanMm, 0, w, h);
          if (sheetPy > 16 && sheetPy < h - 16) {
            ctx.save();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
            ctx.lineWidth = 1.1;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.moveTo(lineX0, sheetPy);
            ctx.lineTo(lineX1, sheetPy);
            ctx.stroke();
            ctx.restore();
          }
        } else {
          const [sheetPx] = worldToPx(uFrontDir * zSheetMm, 0, w, h);
          const [, lineY0] = worldToPx(0, -halfSpanMm, w, h);
          const [, lineY1] = worldToPx(0, halfSpanMm, w, h);
          if (sheetPx > 16 && sheetPx < w - 16) {
            ctx.save();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
            ctx.lineWidth = 1.1;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.moveTo(sheetPx, lineY0);
            ctx.lineTo(sheetPx, lineY1);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      const sorted = [...boxes].sort((a, b) => b.depthFromSheetMm - a.depthFromSheetMm);
      if (pendingShape && activeHover) {
        const previewMag = createStandardFerroMagnet(
          pendingShape,
          isYAxis ? activeHover.xMm : 0,
          isYAxis ? 0 : activeHover.yMm,
          0,
          '__pending_preview__'
        );
        const b3d = getMagnet3DBounds(previewMag);
        sorted.push({
          id: previewMag.id,
          index: -1,
          magnet: previewMag,
          isPreview: true,
          uCenterMm: activeHover.xMm,
          vScreenCenterMm: activeHover.yMm,
          baseCzOffsetMm: 0,
          uMinHitMm: activeHover.xMm - b3d.localHalfX,
          uMaxHitMm: activeHover.xMm + b3d.localHalfX,
          vMinHitMm: activeHover.yMm - b3d.localHalfZ,
          vMaxHitMm: activeHover.yMm + b3d.localHalfZ,
          halfWMm: b3d.localHalfX,
          halfHMm: b3d.localHalfZ,
          depthFromSheetMm: 0,
          cosYaw: isYAxis ? 0 : 1,
          sinYaw: isYAxis ? -1 : 0,
        });
      }

      for (let idx = 0; idx < sorted.length; idx++) {
        const box = sorted[idx];
        const m = box.magnet;
        const isSel = Boolean(box.isPreview) || m.id === selectedMagnetId;
        const [cx, cy] = worldToPx(box.uCenterMm, box.vScreenCenterMm, w, h);
        const { cosYaw, sinYaw } = box;

        const fade = box.isPreview
          ? 0.94
          : Math.max(0.42, 1 / (1 + 0.012 * box.depthFromSheetMm));
        const northFill = `rgba(239, 68, 68, ${(0.29 * fade).toFixed(3)})`;
        const southFill = `rgba(37, 99, 235, ${(0.29 * fade).toFixed(3)})`;
        const northStroke = `rgba(252, 165, 165, ${(0.88 * fade).toFixed(3)})`;
        const southStroke = `rgba(147, 197, 253, ${(0.88 * fade).toFixed(3)})`;
        const neutralStroke = `rgba(248, 250, 252, ${(0.78 * fade).toFixed(3)})`;

        const s = m.polaritySign;
        const topIsNorth = s > 0;

        ctx.save();
        ctx.translate(cx, cy);
        if (isYAxis) {
          ctx.rotate(-Math.PI * 0.5);
        }

        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const labelColor = `rgba(255, 255, 255, ${(0.92 * fade).toFixed(3)})`;
        const drawSideText = (txt: string, lx: number, ly: number) => {
          if (!isYAxis) {
            ctx.fillText(txt, lx, ly);
          } else {
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(Math.PI * 0.5);
            ctx.fillText(txt, 0, 0);
            ctx.restore();
          }
        };

        if ((m.shape === 'cylinder' || m.shape === 'ring') && m.orientation === 'sideways') {
          // Walec lub pierścień o osi lokalnej xLoc: dla 0° pokazuje kołową tarczę bieguna zwróconego do boku,
          // dla 90° pionowy profil pobocznicy zgodny z ruchem góra-dół na przedniej soczewce
          const rOutMm = Math.max(m.shape === 'ring' ? 4 : 2, m.sizeMm);
          const halfLenMm = Math.max(2, m.thicknessMm);
          const rOutPx = rOutMm * mmToPx;
          const rInPx =
            m.shape === 'ring'
              ? rOutPx * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5))
              : 0;
          const halfLenPx = halfLenMm * mmToPx;

          const vCapN = s * halfLenPx * -sinYaw;
          const vCapS = -vCapN;
          const nCapInFront = s * sideSign * cosYaw >= 0;
          const vFront = nCapInFront ? vCapN : vCapS;
          const vBack = -vFront;
          const frontIsNorth = nCapInFront;
          const backIsNorth = !frontIsNorth;

          const ryOut = rOutPx * Math.abs(cosYaw);
          const ryIn = rInPx * Math.abs(cosYaw);
          const barrelSpan = Math.abs(vFront - vBack);

          const drawFrontPoleDisk = (vCenter: number) => {
            if (ryOut < 0.45) return;
            ctx.fillStyle = frontIsNorth
              ? `rgba(239, 68, 68, ${(0.36 * fade).toFixed(3)})`
              : `rgba(37, 99, 235, ${(0.36 * fade).toFixed(3)})`;
            ctx.beginPath();
            ctx.ellipse(0, vCenter, rOutPx, ryOut, 0, 0, Math.PI * 2, false);
            if (rInPx > 0) {
              ctx.ellipse(0, vCenter, rInPx, Math.max(0.3, ryIn), 0, 0, Math.PI * 2, true);
            }
            ctx.fill();

            ctx.strokeStyle = isSel ? '#38BDF8' : frontIsNorth ? northStroke : southStroke;
            ctx.lineWidth = isSel ? 2.1 : 1.35;
            ctx.beginPath();
            ctx.ellipse(0, vCenter, rOutPx, ryOut, 0, 0, Math.PI * 2);
            ctx.stroke();

            if (rInPx > 0) {
              ctx.strokeStyle = frontIsNorth ? southStroke : northStroke;
              ctx.lineWidth = 1.15;
              ctx.setLineDash([3, 3]);
              ctx.beginPath();
              ctx.ellipse(0, vCenter, rInPx, Math.max(0.3, ryIn), 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.setLineDash([]);
            }
          };

          if (barrelSpan < 0.8) {
            drawFrontPoleDisk(0);
            ctx.fillStyle = labelColor;
            drawSideText(frontIsNorth ? 'N' : 'S', 0, rInPx > 0 ? -(ryOut + ryIn) * 0.5 : 0);
          } else if (ryOut < 0.55) {
            const backTop = Math.min(vBack, 0);
            const frontTop = Math.min(0, vFront);
            const halfSpan = Math.abs(vFront);

            ctx.fillStyle = backIsNorth ? northFill : southFill;
            ctx.fillRect(-rOutPx, backTop, rOutPx * 2, halfSpan);
            ctx.fillStyle = frontIsNorth ? northFill : southFill;
            ctx.fillRect(-rOutPx, frontTop, rOutPx * 2, halfSpan);

            const cylGrad = ctx.createLinearGradient(-rOutPx, 0, rOutPx, 0);
            cylGrad.addColorStop(0, `rgba(15, 23, 42, ${(0.22 * fade).toFixed(3)})`);
            cylGrad.addColorStop(0.45, `rgba(255, 255, 255, ${(0.11 * fade).toFixed(3)})`);
            cylGrad.addColorStop(1, `rgba(15, 23, 42, ${(0.24 * fade).toFixed(3)})`);
            ctx.fillStyle = cylGrad;
            ctx.fillRect(-rOutPx, -halfSpan, rOutPx * 2, halfSpan * 2);

            if (rInPx > 0) {
              ctx.strokeStyle = `rgba(226, 232, 240, ${(0.5 * fade).toFixed(3)})`;
              ctx.lineWidth = 1.05;
              ctx.setLineDash([3, 3]);
              ctx.beginPath();
              ctx.moveTo(-rInPx, -halfSpan);
              ctx.lineTo(-rInPx, halfSpan);
              ctx.moveTo(rInPx, -halfSpan);
              ctx.lineTo(rInPx, halfSpan);
              ctx.stroke();
              ctx.setLineDash([]);
            }

            ctx.strokeStyle = `rgba(248, 250, 252, ${(0.5 * fade).toFixed(3)})`;
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.moveTo(-rOutPx, 0);
            ctx.lineTo(rOutPx, 0);
            ctx.stroke();

            ctx.strokeStyle = isSel ? '#38BDF8' : neutralStroke;
            ctx.lineWidth = isSel ? 2.1 : 1.25;
            ctx.strokeRect(-rOutPx, -halfSpan, rOutPx * 2, halfSpan * 2);

            ctx.fillStyle = labelColor;
            if (halfSpan >= 9) {
              drawSideText(backIsNorth ? 'N' : 'S', 0, vBack * 0.52);
              drawSideText(frontIsNorth ? 'N' : 'S', 0, vFront * 0.52);
            }
          } else {
            const dirToFront = vFront >= vBack ? 1 : -1;

            const fillBarrelBand = (vStart: number, vEnd: number, isNorthHalf: boolean) => {
              ctx.fillStyle = isNorthHalf ? northFill : southFill;
              ctx.beginPath();
              if (dirToFront > 0) {
                ctx.ellipse(0, vStart, rOutPx, ryOut, 0, Math.PI, Math.PI * 2, false);
                ctx.lineTo(rOutPx, vEnd);
                ctx.ellipse(0, vEnd, rOutPx, ryOut, 0, Math.PI * 2, Math.PI, true);
              } else {
                ctx.ellipse(0, vStart, rOutPx, ryOut, 0, 0, Math.PI, false);
                ctx.lineTo(-rOutPx, vEnd);
                ctx.ellipse(0, vEnd, rOutPx, ryOut, 0, Math.PI, 0, true);
              }
              ctx.closePath();
              ctx.fill();
            };

            fillBarrelBand(vBack, 0, backIsNorth);
            fillBarrelBand(0, vFront, frontIsNorth);

            ctx.save();
            ctx.beginPath();
            if (dirToFront > 0) {
              ctx.ellipse(0, vBack, rOutPx, ryOut, 0, Math.PI, Math.PI * 2, false);
              ctx.lineTo(rOutPx, vFront);
              ctx.ellipse(0, vFront, rOutPx, ryOut, 0, Math.PI * 2, Math.PI, true);
            } else {
              ctx.ellipse(0, vBack, rOutPx, ryOut, 0, 0, Math.PI, false);
              ctx.lineTo(-rOutPx, vFront);
              ctx.ellipse(0, vFront, rOutPx, ryOut, 0, Math.PI, 0, true);
            }
            ctx.closePath();
            ctx.clip();
            const cylGrad = ctx.createLinearGradient(-rOutPx, 0, rOutPx, 0);
            cylGrad.addColorStop(0, `rgba(15, 23, 42, ${(0.22 * fade).toFixed(3)})`);
            cylGrad.addColorStop(0.46, `rgba(255, 255, 255, ${(0.1 * fade).toFixed(3)})`);
            cylGrad.addColorStop(1, `rgba(15, 23, 42, ${(0.24 * fade).toFixed(3)})`);
            ctx.fillStyle = cylGrad;
            const vMinAll = Math.min(vBack, vFront) - ryOut - 2;
            const vMaxAll = Math.max(vBack, vFront) + ryOut + 2;
            ctx.fillRect(-rOutPx, vMinAll, rOutPx * 2, vMaxAll - vMinAll);
            ctx.restore();

            ctx.strokeStyle = `rgba(248, 250, 252, ${(0.48 * fade).toFixed(3)})`;
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            if (dirToFront > 0) {
              ctx.ellipse(0, 0, rOutPx, ryOut, 0, Math.PI, Math.PI * 2, false);
            } else {
              ctx.ellipse(0, 0, rOutPx, ryOut, 0, 0, Math.PI, false);
            }
            ctx.stroke();

            ctx.strokeStyle = isSel ? '#38BDF8' : neutralStroke;
            ctx.lineWidth = isSel ? 2.1 : 1.25;
            ctx.beginPath();
            if (dirToFront > 0) {
              ctx.moveTo(-rOutPx, vFront);
              ctx.lineTo(-rOutPx, vBack);
              ctx.ellipse(0, vBack, rOutPx, ryOut, 0, Math.PI, Math.PI * 2, false);
              ctx.lineTo(rOutPx, vFront);
            } else {
              ctx.moveTo(rOutPx, vFront);
              ctx.lineTo(rOutPx, vBack);
              ctx.ellipse(0, vBack, rOutPx, ryOut, 0, 0, Math.PI, false);
              ctx.lineTo(-rOutPx, vFront);
            }
            ctx.stroke();

            drawFrontPoleDisk(vFront);

            ctx.fillStyle = labelColor;
            if (ryOut >= 5.5) {
              drawSideText(
                frontIsNorth ? 'N' : 'S',
                0,
                vFront + (rInPx > 0 ? -(ryOut + ryIn) * 0.5 : 0)
              );
            } else if (Math.abs(vFront) >= 8) {
              drawSideText(frontIsNorth ? 'N' : 'S', 0, 0.5 * vFront - dirToFront * ryOut * 0.5);
            }
            if (Math.abs(vBack) >= 11) {
              drawSideText(backIsNorth ? 'N' : 'S', 0, 0.5 * vBack - dirToFront * ryOut);
            }
          }
        } else if ((m.shape === 'cylinder' || m.shape === 'ring') && m.orientation === 'diametric') {
          const rOutPx = Math.max(m.shape === 'ring' ? 4 : 2, m.sizeMm) * mmToPx;
          const halfWPx = Math.max(2, m.thicknessMm) * mmToPx;
          const rInPx =
            m.shape === 'ring'
              ? rOutPx * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5))
              : 0;

          const pVertDown = s * -cosYaw;
          const pNorm = s * (-sideSign * sinYaw);

          const paintCylHorizShade = () => {
            const cylGrad = ctx.createLinearGradient(0, -rOutPx, 0, rOutPx);
            cylGrad.addColorStop(0, `rgba(15, 23, 42, ${(0.22 * fade).toFixed(3)})`);
            cylGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(0.09 * fade).toFixed(3)})`);
            cylGrad.addColorStop(1, `rgba(15, 23, 42, ${(0.22 * fade).toFixed(3)})`);
            ctx.fillStyle = cylGrad;
            ctx.fillRect(-halfWPx, -rOutPx, halfWPx * 2, rOutPx * 2);
          };

          if (Math.abs(pVertDown) < 1e-4) {
            const faceIsNorth = pNorm >= 0;
            ctx.fillStyle = faceIsNorth ? northFill : southFill;
            ctx.fillRect(-halfWPx, -rOutPx, halfWPx * 2, rOutPx * 2);
            paintCylHorizShade();
            ctx.strokeStyle = isSel ? '#38BDF8' : faceIsNorth ? northStroke : southStroke;
            ctx.lineWidth = isSel ? 2.1 : 1.3;
            ctx.strokeRect(-halfWPx, -rOutPx, halfWPx * 2, rOutPx * 2);
            ctx.fillStyle = labelColor;
            drawSideText(faceIsNorth ? 'N' : 'S', 0, 0);
          } else {
            const topHalfIsNorth = pVertDown < 0;
            const vDivPx = Math.max(
              -rOutPx,
              Math.min(rOutPx, rOutPx * pNorm * (topHalfIsNorth ? 1 : -1))
            );
            const topH = vDivPx + rOutPx;
            const botH = rOutPx - vDivPx;

            if (topH > 0.2) {
              ctx.fillStyle = topHalfIsNorth ? northFill : southFill;
              ctx.fillRect(-halfWPx, -rOutPx, halfWPx * 2, topH);
            }
            if (botH > 0.2) {
              ctx.fillStyle = topHalfIsNorth ? southFill : northFill;
              ctx.fillRect(-halfWPx, vDivPx, halfWPx * 2, botH);
            }
            paintCylHorizShade();

            if (topH > 1.5 && botH > 1.5) {
              ctx.strokeStyle = `rgba(248, 250, 252, ${(0.5 * fade).toFixed(3)})`;
              ctx.lineWidth = 1.05;
              ctx.beginPath();
              ctx.moveTo(-halfWPx, vDivPx);
              ctx.lineTo(halfWPx, vDivPx);
              ctx.stroke();
            }

            ctx.strokeStyle = isSel ? '#38BDF8' : neutralStroke;
            ctx.lineWidth = isSel ? 2.1 : 1.25;
            ctx.strokeRect(-halfWPx, -rOutPx, halfWPx * 2, rOutPx * 2);

            ctx.fillStyle = labelColor;
            if (topH >= 10) {
              drawSideText(topHalfIsNorth ? 'N' : 'S', 0, -rOutPx + topH * 0.5);
            }
            if (botH >= 10) {
              drawSideText(topHalfIsNorth ? 'S' : 'N', 0, vDivPx + botH * 0.5);
            }
          }

          if (rInPx > 0) {
            ctx.strokeStyle = `rgba(226, 232, 240, ${(0.52 * fade).toFixed(3)})`;
            ctx.lineWidth = 1.05;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(-halfWPx, -rInPx);
            ctx.lineTo(halfWPx, -rInPx);
            ctx.moveTo(-halfWPx, rInPx);
            ctx.lineTo(halfWPx, rInPx);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        } else if ((m.shape === 'cylinder' || m.shape === 'ring') && m.orientation === 'polar') {
          // Walec lub pierścień namagnesowany osiowo wzdłuż Z: oś walca leży poziomo w stronę przedniej tafli
          const rOutPx = Math.max(m.shape === 'ring' ? 4 : 2, m.sizeMm) * mmToPx;
          const halfWPx = Math.max(2, m.thicknessMm) * mmToPx;
          const rightIsNorth = s * uFrontDir > 0;

          ctx.fillStyle = rightIsNorth ? southFill : northFill;
          ctx.fillRect(-halfWPx, -rOutPx, halfWPx, rOutPx * 2);
          ctx.fillStyle = rightIsNorth ? northFill : southFill;
          ctx.fillRect(0, -rOutPx, halfWPx, rOutPx * 2);

          const cylGrad = ctx.createLinearGradient(0, -rOutPx, 0, rOutPx);
          cylGrad.addColorStop(0, `rgba(15, 23, 42, ${(0.22 * fade).toFixed(3)})`);
          cylGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(0.09 * fade).toFixed(3)})`);
          cylGrad.addColorStop(1, `rgba(15, 23, 42, ${(0.22 * fade).toFixed(3)})`);
          ctx.fillStyle = cylGrad;
          ctx.fillRect(-halfWPx, -rOutPx, halfWPx * 2, rOutPx * 2);

          ctx.strokeStyle = `rgba(248, 250, 252, ${(0.48 * fade).toFixed(3)})`;
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          ctx.moveTo(0, -rOutPx);
          ctx.lineTo(0, rOutPx);
          ctx.stroke();

          ctx.strokeStyle = isSel ? '#38BDF8' : neutralStroke;
          ctx.lineWidth = isSel ? 2.1 : 1.25;
          ctx.strokeRect(-halfWPx, -rOutPx, halfWPx * 2, rOutPx * 2);

          if (m.shape === 'ring') {
            const rInPx =
              rOutPx * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
            ctx.strokeStyle = `rgba(226, 232, 240, ${(0.55 * fade).toFixed(3)})`;
            ctx.lineWidth = 1.1;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(-halfWPx, -rInPx);
            ctx.lineTo(halfWPx, -rInPx);
            ctx.moveTo(-halfWPx, rInPx);
            ctx.lineTo(halfWPx, rInPx);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          ctx.fillStyle = labelColor;
          const offU = Math.max(4.5, halfWPx * 0.52);
          if (halfWPx >= 5.5) {
            drawSideText(rightIsNorth ? 'S' : 'N', -offU, 0);
            drawSideText(rightIsNorth ? 'N' : 'S', offU, 0);
          }
        } else if (m.shape === 'cuboid' || m.shape === 'cube') {
          // Dokładny wielościenny rzut 3D sztabki oraz sześcianu (płasko oraz na krawędzi 45°) dla dowolnej osi X / Y / Z i kąta 0..360°
          const aMm = m.shape === 'cube' ? Math.max(3, m.sizeMm) : Math.max(0.5, m.sizeMm);
          const bMm = m.shape === 'cube' ? aMm : Math.max(0.4, m.thicknessMm);
          const cMm =
            m.shape === 'cube'
              ? aMm
              : m.heightMm !== undefined
                ? Math.max(0.4, m.heightMm)
                : Math.max(2.5, m.thicknessMm * 0.9);
          const isEdge = Boolean(m.edgeOn);
          const isDia = m.orientation === 'diametric';

          const projectBodyVec = (xB: number, yB: number, zB: number): [number, number, number] => {
            let xLoc = xB;
            let yLoc = yB;
            let zLoc = zB;
            if (isEdge) {
              if (isDia) {
                xLoc = (xB - zB) * Math.SQRT1_2;
                zLoc = (xB + zB) * Math.SQRT1_2;
              } else {
                yLoc = (yB - zB) * Math.SQRT1_2;
                zLoc = (yB + zB) * Math.SQRT1_2;
              }
            }
            const dX = xLoc * cosYaw - yLoc * sinYaw;
            const dY = xLoc * sinYaw + yLoc * cosYaw;
            return [uFrontDir * zLoc * mmToPx, -dY * mmToPx, sideSign * dX];
          };

          const projectBodyNormal = (nxB: number, nyB: number, nzB: number): number => {
            let nxLoc = nxB;
            let nyLoc = nyB;
            if (isEdge) {
              if (isDia) {
                nxLoc = (nxB - nzB) * Math.SQRT1_2;
              } else {
                nyLoc = (nyB - nzB) * Math.SQRT1_2;
              }
            }
            return sideSign * (nxLoc * cosYaw - nyLoc * sinYaw);
          };

          interface BoxHalfQuad {
            normal: [number, number, number];
            verts: Array<[number, number, number]>;
            isNorth: boolean;
          }

          const quads: BoxHalfQuad[] = [];
          const posNorth = s > 0;

          if (m.orientation === 'sideways') {
            quads.push(
              {
                normal: [1, 0, 0],
                verts: [
                  [aMm, -bMm, -cMm],
                  [aMm, bMm, -cMm],
                  [aMm, bMm, cMm],
                  [aMm, -bMm, cMm],
                ],
                isNorth: posNorth,
              },
              {
                normal: [-1, 0, 0],
                verts: [
                  [-aMm, -bMm, cMm],
                  [-aMm, bMm, cMm],
                  [-aMm, bMm, -cMm],
                  [-aMm, -bMm, -cMm],
                ],
                isNorth: !posNorth,
              },
              {
                normal: [0, 1, 0],
                verts: [
                  [0, bMm, -cMm],
                  [aMm, bMm, -cMm],
                  [aMm, bMm, cMm],
                  [0, bMm, cMm],
                ],
                isNorth: posNorth,
              },
              {
                normal: [0, 1, 0],
                verts: [
                  [-aMm, bMm, -cMm],
                  [0, bMm, -cMm],
                  [0, bMm, cMm],
                  [-aMm, bMm, cMm],
                ],
                isNorth: !posNorth,
              },
              {
                normal: [0, -1, 0],
                verts: [
                  [0, -bMm, cMm],
                  [aMm, -bMm, cMm],
                  [aMm, -bMm, -cMm],
                  [0, -bMm, -cMm],
                ],
                isNorth: posNorth,
              },
              {
                normal: [0, -1, 0],
                verts: [
                  [-aMm, -bMm, cMm],
                  [0, -bMm, cMm],
                  [0, -bMm, -cMm],
                  [-aMm, -bMm, -cMm],
                ],
                isNorth: !posNorth,
              },
              {
                normal: [0, 0, 1],
                verts: [
                  [0, -bMm, cMm],
                  [0, bMm, cMm],
                  [aMm, bMm, cMm],
                  [aMm, -bMm, cMm],
                ],
                isNorth: posNorth,
              },
              {
                normal: [0, 0, 1],
                verts: [
                  [-aMm, -bMm, cMm],
                  [-aMm, bMm, cMm],
                  [0, bMm, cMm],
                  [0, -bMm, cMm],
                ],
                isNorth: !posNorth,
              },
              {
                normal: [0, 0, -1],
                verts: [
                  [0, -bMm, -cMm],
                  [aMm, -bMm, -cMm],
                  [aMm, bMm, -cMm],
                  [0, bMm, -cMm],
                ],
                isNorth: posNorth,
              },
              {
                normal: [0, 0, -1],
                verts: [
                  [-aMm, -bMm, -cMm],
                  [0, -bMm, -cMm],
                  [0, bMm, -cMm],
                  [-aMm, bMm, -cMm],
                ],
                isNorth: !posNorth,
              }
            );
          } else if (m.orientation === 'diametric') {
            quads.push(
              {
                normal: [0, 1, 0],
                verts: [
                  [-aMm, bMm, -cMm],
                  [aMm, bMm, -cMm],
                  [aMm, bMm, cMm],
                  [-aMm, bMm, cMm],
                ],
                isNorth: posNorth,
              },
              {
                normal: [0, -1, 0],
                verts: [
                  [-aMm, -bMm, cMm],
                  [aMm, -bMm, cMm],
                  [aMm, -bMm, -cMm],
                  [-aMm, -bMm, -cMm],
                ],
                isNorth: !posNorth,
              },
              {
                normal: [1, 0, 0],
                verts: [
                  [aMm, 0, -cMm],
                  [aMm, bMm, -cMm],
                  [aMm, bMm, cMm],
                  [aMm, 0, cMm],
                ],
                isNorth: posNorth,
              },
              {
                normal: [1, 0, 0],
                verts: [
                  [aMm, -bMm, -cMm],
                  [aMm, 0, -cMm],
                  [aMm, 0, cMm],
                  [aMm, -bMm, cMm],
                ],
                isNorth: !posNorth,
              },
              {
                normal: [-1, 0, 0],
                verts: [
                  [-aMm, 0, cMm],
                  [-aMm, bMm, cMm],
                  [-aMm, bMm, -cMm],
                  [-aMm, 0, -cMm],
                ],
                isNorth: posNorth,
              },
              {
                normal: [-1, 0, 0],
                verts: [
                  [-aMm, -bMm, cMm],
                  [-aMm, 0, cMm],
                  [-aMm, 0, -cMm],
                  [-aMm, -bMm, -cMm],
                ],
                isNorth: !posNorth,
              },
              {
                normal: [0, 0, 1],
                verts: [
                  [-aMm, 0, cMm],
                  [-aMm, bMm, cMm],
                  [aMm, bMm, cMm],
                  [aMm, 0, cMm],
                ],
                isNorth: posNorth,
              },
              {
                normal: [0, 0, 1],
                verts: [
                  [-aMm, -bMm, cMm],
                  [-aMm, 0, cMm],
                  [aMm, 0, cMm],
                  [aMm, -bMm, cMm],
                ],
                isNorth: !posNorth,
              },
              {
                normal: [0, 0, -1],
                verts: [
                  [-aMm, 0, -cMm],
                  [aMm, 0, -cMm],
                  [aMm, bMm, -cMm],
                  [-aMm, bMm, -cMm],
                ],
                isNorth: posNorth,
              },
              {
                normal: [0, 0, -1],
                verts: [
                  [-aMm, -bMm, -cMm],
                  [aMm, -bMm, -cMm],
                  [aMm, 0, -cMm],
                  [-aMm, 0, -cMm],
                ],
                isNorth: !posNorth,
              }
            );
          } else {
            quads.push(
              {
                normal: [0, 0, 1],
                verts: [
                  [-aMm, -bMm, cMm],
                  [-aMm, bMm, cMm],
                  [aMm, bMm, cMm],
                  [aMm, -bMm, cMm],
                ],
                isNorth: posNorth,
              },
              {
                normal: [0, 0, -1],
                verts: [
                  [-aMm, -bMm, -cMm],
                  [aMm, -bMm, -cMm],
                  [aMm, bMm, -cMm],
                  [-aMm, bMm, -cMm],
                ],
                isNorth: !posNorth,
              },
              {
                normal: [1, 0, 0],
                verts: [
                  [aMm, -bMm, 0],
                  [aMm, bMm, 0],
                  [aMm, bMm, cMm],
                  [aMm, -bMm, cMm],
                ],
                isNorth: posNorth,
              },
              {
                normal: [1, 0, 0],
                verts: [
                  [aMm, -bMm, -cMm],
                  [aMm, bMm, -cMm],
                  [aMm, bMm, 0],
                  [aMm, -bMm, 0],
                ],
                isNorth: !posNorth,
              },
              {
                normal: [-1, 0, 0],
                verts: [
                  [-aMm, -bMm, cMm],
                  [-aMm, bMm, cMm],
                  [-aMm, bMm, 0],
                  [-aMm, -bMm, 0],
                ],
                isNorth: posNorth,
              },
              {
                normal: [-1, 0, 0],
                verts: [
                  [-aMm, -bMm, 0],
                  [-aMm, bMm, 0],
                  [-aMm, bMm, -cMm],
                  [-aMm, -bMm, -cMm],
                ],
                isNorth: !posNorth,
              },
              {
                normal: [0, 1, 0],
                verts: [
                  [-aMm, bMm, 0],
                  [aMm, bMm, 0],
                  [aMm, bMm, cMm],
                  [-aMm, bMm, cMm],
                ],
                isNorth: posNorth,
              },
              {
                normal: [0, 1, 0],
                verts: [
                  [-aMm, bMm, -cMm],
                  [aMm, bMm, -cMm],
                  [aMm, bMm, 0],
                  [-aMm, bMm, 0],
                ],
                isNorth: !posNorth,
              },
              {
                normal: [0, -1, 0],
                verts: [
                  [-aMm, -bMm, cMm],
                  [aMm, -bMm, cMm],
                  [aMm, -bMm, 0],
                  [-aMm, -bMm, 0],
                ],
                isNorth: posNorth,
              },
              {
                normal: [0, -1, 0],
                verts: [
                  [-aMm, -bMm, 0],
                  [aMm, -bMm, 0],
                  [aMm, -bMm, -cMm],
                  [-aMm, -bMm, -cMm],
                ],
                isNorth: !posNorth,
              }
            );
          }

          let nAreaTot = 0;
          let nSumU = 0;
          let nSumV = 0;
          let sAreaTot = 0;
          let sSumU = 0;
          let sSumV = 0;
          const visiblePolys: Array<{ pts: Array<[number, number]>; isNorth: boolean }> = [];

          for (let q = 0; q < quads.length; q++) {
            const quad = quads[q];
            const nFront = projectBodyNormal(quad.normal[0], quad.normal[1], quad.normal[2]);
            if (nFront <= 1e-4) continue;

            const pts: Array<[number, number]> = [];
            let cU = 0;
            let cV = 0;
            for (let k = 0; k < 4; k++) {
              const [pu, pv] = projectBodyVec(
                quad.verts[k][0],
                quad.verts[k][1],
                quad.verts[k][2]
              );
              pts.push([pu, pv]);
              cU += pu * 0.25;
              cV += pv * 0.25;
            }

            let signedArea2 = 0;
            for (let k = 0; k < 4; k++) {
              const nxt = (k + 1) & 3;
              signedArea2 += pts[k][0] * pts[nxt][1] - pts[nxt][0] * pts[k][1];
            }
            const area = Math.abs(signedArea2) * 0.5;
            if (area < 0.5) continue;

            visiblePolys.push({ pts, isNorth: quad.isNorth });
            if (quad.isNorth) {
              nAreaTot += area;
              nSumU += cU * area;
              nSumV += cV * area;
            } else {
              sAreaTot += area;
              sSumU += cU * area;
              sSumV += cV * area;
            }
          }

          for (let p = 0; p < visiblePolys.length; p++) {
            const poly = visiblePolys[p];
            ctx.fillStyle = poly.isNorth ? northFill : southFill;
            ctx.beginPath();
            ctx.moveTo(poly.pts[0][0], poly.pts[0][1]);
            for (let k = 1; k < poly.pts.length; k++) {
              ctx.lineTo(poly.pts[k][0], poly.pts[k][1]);
            }
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = isSel ? '#38BDF8' : neutralStroke;
            ctx.lineWidth = isSel ? 1.85 : 1.15;
            ctx.stroke();
          }

          ctx.fillStyle = labelColor;
          if (nAreaTot >= 70 && sAreaTot >= 70) {
            drawSideText('N', nSumU / nAreaTot, nSumV / nAreaTot);
            drawSideText('S', sSumU / sAreaTot, sSumV / sAreaTot);
          } else if (nAreaTot > sAreaTot && nAreaTot >= 45) {
            drawSideText('N', nSumU / nAreaTot, nSumV / nAreaTot);
          } else if (sAreaTot >= 45) {
            drawSideText('S', sSumU / sAreaTot, sSumV / sAreaTot);
          }
        } else if (m.shape === 'sphere') {
          const rPx = Math.max(2, m.sizeMm) * mmToPx;
          const mxLoc = m.orientation === 'sideways' ? s : 0;
          const myLoc = m.orientation === 'diametric' ? s : 0;
          const mzLoc = m.orientation === 'polar' ? s : 0;

          const dMx = mxLoc * cosYaw - myLoc * sinYaw;
          const dMy = mxLoc * sinYaw + myLoc * cosYaw;
          const mu = uFrontDir * mzLoc;
          const mv = -dMy;
          const mn = Math.max(-1, Math.min(1, sideSign * dMx));
          const mPar = Math.hypot(mu, mv);

          const paintSphere3DShade = () => {
            const sphGrad = ctx.createRadialGradient(
              -rPx * 0.32,
              -rPx * 0.32,
              rPx * 0.08,
              0,
              0,
              rPx
            );
            sphGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.22 * fade).toFixed(3)})`);
            sphGrad.addColorStop(0.55, `rgba(255, 255, 255, ${(0.03 * fade).toFixed(3)})`);
            sphGrad.addColorStop(1, `rgba(15, 23, 42, ${(0.34 * fade).toFixed(3)})`);
            ctx.fillStyle = sphGrad;
            ctx.beginPath();
            ctx.arc(0, 0, rPx, 0, Math.PI * 2);
            ctx.fill();
          };

          if (mPar < 1e-4) {
            const faceIsNorth = mn >= 0;
            ctx.fillStyle = faceIsNorth ? northFill : southFill;
            ctx.beginPath();
            ctx.arc(0, 0, rPx, 0, Math.PI * 2);
            ctx.fill();
            paintSphere3DShade();

            ctx.strokeStyle = isSel ? '#38BDF8' : faceIsNorth ? northStroke : southStroke;
            ctx.lineWidth = isSel ? 2.1 : 1.3;
            ctx.beginPath();
            ctx.arc(0, 0, rPx, 0, Math.PI * 2);
            ctx.stroke();

            if (rPx >= 7) {
              ctx.fillStyle = labelColor;
              drawSideText(faceIsNorth ? 'N' : 'S', 0, 0);
            }
          } else {
            const phi = Math.atan2(mv, mu);
            ctx.save();
            ctx.rotate(phi);

            // Półkula N (strona +u') ograniczona widocznym południkiem równika 3D
            ctx.fillStyle = northFill;
            ctx.beginPath();
            ctx.arc(0, 0, rPx, -Math.PI * 0.5, Math.PI * 0.5, false);
            for (let k = 1; k <= 20; k++) {
              const t = Math.PI * 0.5 - (Math.PI * k) / 20;
              ctx.lineTo(-mn * rPx * Math.cos(t), rPx * Math.sin(t));
            }
            ctx.closePath();
            ctx.fill();

            // Półkula S (strona -u')
            ctx.fillStyle = southFill;
            ctx.beginPath();
            ctx.arc(0, 0, rPx, Math.PI * 0.5, Math.PI * 1.5, false);
            for (let k = 1; k <= 20; k++) {
              const t = -Math.PI * 0.5 + (Math.PI * k) / 20;
              ctx.lineTo(-mn * rPx * Math.cos(t), rPx * Math.sin(t));
            }
            ctx.closePath();
            ctx.fill();

            // Szew równika na widocznej półkuli
            if (Math.abs(mn) < 0.985) {
              ctx.strokeStyle = `rgba(248, 250, 252, ${(0.52 * fade).toFixed(3)})`;
              ctx.lineWidth = 1.05;
              ctx.beginPath();
              for (let k = 0; k <= 20; k++) {
                const t = -Math.PI * 0.5 + (Math.PI * k) / 20;
                const su = -mn * rPx * Math.cos(t);
                const sv = rPx * Math.sin(t);
                if (k === 0) ctx.moveTo(su, sv);
                else ctx.lineTo(su, sv);
              }
              ctx.stroke();
            }
            ctx.restore();

            paintSphere3DShade();

            ctx.strokeStyle = isSel ? '#38BDF8' : neutralStroke;
            ctx.lineWidth = isSel ? 2.1 : 1.3;
            ctx.beginPath();
            ctx.arc(0, 0, rPx, 0, Math.PI * 2);
            ctx.stroke();

            if (rPx >= 8.5) {
              ctx.fillStyle = labelColor;
              const cosPhi = Math.cos(phi);
              const sinPhi = Math.sin(phi);
              if (1 + mn >= 0.36) {
                const uN = 0.48 * (1 - mn) * rPx;
                drawSideText('N', uN * cosPhi, uN * sinPhi);
              }
              if (1 - mn >= 0.36) {
                const uS = -0.48 * (1 + mn) * rPx;
                drawSideText('S', uS * cosPhi, uS * sinPhi);
              }
            }
          }
        } else {
          // Dokładny rzut 3D jednolitej podkowy U (łuk półkolisty + dwa ramiona) dla wszystkich osi X / Y / Z i dowolnego kąta obrotu
          const dMm = Math.max(6, m.sizeMm);
          const wMm = Math.max(2, m.thicknessMm * 0.55);
          const legHalfMm = Math.max(12, dMm * 1.15) * 0.5;
          const includeArch = m.hasArchYoke !== false;

          // Odwzorowanie z kanonicznego układu podkowy (ramiona wzdłuż +q, rozstaw ±p, grubość ±r) do układu lokalnego magnesu
          const mapCanonPoint = (p: number, q: number, r: number): [number, number, number] => {
            if (m.orientation === 'sideways') return [q, p, r];
            if (m.orientation === 'diametric') return [p, q, r];
            return [p, r, q];
          };

          const projectCanonPt = (p: number, q: number, r: number): [number, number, number] => {
            const [xLoc, yLoc, zLoc] = mapCanonPoint(p, q, r);
            const dX = xLoc * cosYaw - yLoc * sinYaw;
            const dY = xLoc * sinYaw + yLoc * cosYaw;
            return [uFrontDir * zLoc * mmToPx, -dY * mmToPx, sideSign * dX];
          };

          const projectCanonNormal = (np: number, nq: number, nr: number): number => {
            const [nxLoc, nyLoc] = mapCanonPoint(np, nq, nr);
            return sideSign * (nxLoc * cosYaw - nyLoc * sinYaw);
          };

          // Dla sideways ramię p = -dMm to N (s > 0), a dla diametric oraz polar ramię p = +dMm to N (s > 0)
          const posPIsNorth = m.orientation === 'sideways' ? !topIsNorth : topIsNorth;

          interface UTubeRing {
            cp: number;
            cq: number;
            tp: number;
            tq: number;
            np: number;
            nq: number;
          }

          // Ścieżka osi pręta podkowy od czubka p = -dMm, przez półkole wokół (0, -legHalfMm), do czubka p = +dMm
          const makeRing = (cp: number, cq: number, tp: number, tq: number): UTubeRing => ({
            cp,
            cq,
            tp,
            tq,
            np: tq,
            nq: -tp,
          });

          const pushTubeSegmentQuads = (
            rA: UTubeRing,
            rB: UTubeRing,
            isNorth: boolean,
            capStart: boolean,
            capEnd: boolean,
            outQuads: Array<{
              pts: Array<[number, number]>;
              depth: number;
              isNorth: boolean;
              strokeEdges: [boolean, boolean, boolean, boolean];
            }>
          ) => {
            const corners = (rg: UTubeRing): Array<[number, number, number]> => [
              [rg.cp + rg.np * wMm, rg.cq + rg.nq * wMm, wMm],
              [rg.cp - rg.np * wMm, rg.cq - rg.nq * wMm, wMm],
              [rg.cp - rg.np * wMm, rg.cq - rg.nq * wMm, -wMm],
              [rg.cp + rg.np * wMm, rg.cq + rg.nq * wMm, -wMm],
            ];
            const cA = corners(rA);
            const cB = corners(rB);
            const avgNp = 0.5 * (rA.np + rB.np);
            const avgNq = 0.5 * (rA.nq + rB.nq);
            const nLen = Math.hypot(avgNp, avgNq) || 1;
            const nOutP = avgNp / nLen;
            const nOutQ = avgNq / nLen;

            const emitFace = (
              v0: [number, number, number],
              v1: [number, number, number],
              v2: [number, number, number],
              v3: [number, number, number],
              fnP: number,
              fnQ: number,
              fnR: number,
              edges: [boolean, boolean, boolean, boolean]
            ) => {
              if (projectCanonNormal(fnP, fnQ, fnR) <= 1e-4) return;
              const p0 = projectCanonPt(v0[0], v0[1], v0[2]);
              const p1 = projectCanonPt(v1[0], v1[1], v1[2]);
              const p2 = projectCanonPt(v2[0], v2[1], v2[2]);
              const p3 = projectCanonPt(v3[0], v3[1], v3[2]);
              outQuads.push({
                pts: [
                  [p0[0], p0[1]],
                  [p1[0], p1[1]],
                  [p2[0], p2[1]],
                  [p3[0], p3[1]],
                ],
                depth: 0.25 * (p0[2] + p1[2] + p2[2] + p3[2]),
                isNorth,
                strokeEdges: edges,
              });
            };

            // 4 ścianki boczne odcinka pręta (krawędzie poprzeczne rysujemy tylko na czubkach ramion)
            emitFace(cA[0], cB[0], cB[3], cA[3], nOutP, nOutQ, 0, [
              true,
              capEnd,
              true,
              capStart,
            ]);
            emitFace(cA[1], cA[2], cB[2], cB[1], -nOutP, -nOutQ, 0, [
              capStart,
              true,
              capEnd,
              true,
            ]);
            emitFace(cA[0], cA[1], cB[1], cB[0], 0, 0, 1, [capStart, true, capEnd, true]);
            emitFace(cA[3], cB[3], cB[2], cA[2], 0, 0, -1, [true, capEnd, true, capStart]);

            if (capStart) {
              emitFace(cA[0], cA[3], cA[2], cA[1], -rA.tp, -rA.tq, 0, [true, true, true, true]);
            }
            if (capEnd) {
              emitFace(cB[0], cB[1], cB[2], cB[3], rB.tp, rB.tq, 0, [true, true, true, true]);
            }
          };

          const uQuads: Array<{
            pts: Array<[number, number]>;
            depth: number;
            isNorth: boolean;
            strokeEdges: [boolean, boolean, boolean, boolean];
          }> = [];

          // Lewe ramię (p = -dMm): od czubka q = +legHalfMm do nasady łuku q = -legHalfMm
          pushTubeSegmentQuads(
            makeRing(-dMm, legHalfMm, 0, -1),
            makeRing(-dMm, -legHalfMm, 0, -1),
            !posPIsNorth,
            true,
            !includeArch,
            uQuads
          );

          if (includeArch) {
            const ARCH_SEGS = 14;
            for (let k = 0; k < ARCH_SEGS; k++) {
              const a0 = Math.PI + (Math.PI * k) / ARCH_SEGS;
              const a1 = Math.PI + (Math.PI * (k + 1)) / ARCH_SEGS;
              const r0 = makeRing(
                dMm * Math.cos(a0),
                -legHalfMm + dMm * Math.sin(a0),
                -Math.sin(a0),
                Math.cos(a0)
              );
              const r1 = makeRing(
                dMm * Math.cos(a1),
                -legHalfMm + dMm * Math.sin(a1),
                -Math.sin(a1),
                Math.cos(a1)
              );
              const segNorth = k >= ARCH_SEGS / 2 ? posPIsNorth : !posPIsNorth;
              pushTubeSegmentQuads(r0, r1, segNorth, false, false, uQuads);
            }
          }

          // Prawe ramię (p = +dMm): od nasady łuku q = -legHalfMm do czubka q = +legHalfMm
          pushTubeSegmentQuads(
            makeRing(dMm, -legHalfMm, 0, 1),
            makeRing(dMm, legHalfMm, 0, 1),
            posPIsNorth,
            !includeArch,
            true,
            uQuads
          );

          uQuads.sort((a, b) => a.depth - b.depth);

          for (let q = 0; q < uQuads.length; q++) {
            const face = uQuads[q];
            ctx.fillStyle = face.isNorth ? northFill : southFill;
            ctx.beginPath();
            ctx.moveTo(face.pts[0][0], face.pts[0][1]);
            ctx.lineTo(face.pts[1][0], face.pts[1][1]);
            ctx.lineTo(face.pts[2][0], face.pts[2][1]);
            ctx.lineTo(face.pts[3][0], face.pts[3][1]);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = isSel ? '#38BDF8' : neutralStroke;
            ctx.lineWidth = isSel ? 1.8 : 1.15;
            ctx.beginPath();
            for (let e = 0; e < 4; e++) {
              if (!face.strokeEdges[e]) continue;
              const nxt = (e + 1) & 3;
              ctx.moveTo(face.pts[e][0], face.pts[e][1]);
              ctx.lineTo(face.pts[nxt][0], face.pts[nxt][1]);
            }
            ctx.stroke();
          }

          // Etykiety biegunów N i S przy czubkach ramion (w kolejności głębokości)
          const tipNeg = projectCanonPt(-dMm, legHalfMm * 0.48, 0);
          const tipPos = projectCanonPt(dMm, legHalfMm * 0.48, 0);
          ctx.fillStyle = labelColor;
          if (tipNeg[2] <= tipPos[2]) {
            drawSideText(!posPIsNorth ? 'N' : 'S', tipNeg[0], tipNeg[1]);
            drawSideText(posPIsNorth ? 'N' : 'S', tipPos[0], tipPos[1]);
          } else {
            drawSideText(posPIsNorth ? 'N' : 'S', tipPos[0], tipPos[1]);
            drawSideText(!posPIsNorth ? 'N' : 'S', tipNeg[0], tipNeg[1]);
          }
        }

        ctx.restore();
      }
      return;
    }

    // 3B. Widok osi Z: przednia strona (xy, +Z) oraz przeciwna tylna strona (xy_back, -Z)
    const isBackZ = plane === 'xy_back';
    const layoutXY = getAssembly3DLayout(magnets, optics.onGlass);
    const drawEntries: Array<{ m: FerroMagnet; extraGap: number; isPreview?: boolean }> =
      showRealOutlines
        ? magnets
            .map((mag, i) => {
              const pl = layoutXY.placements[i];
              const extraGap = isBackZ
                ? Math.max(0, pl.zMinW - (layoutXY.zBackSheetMm + layoutXY.gapMm))
                : Math.max(0, layoutXY.zSheetMm - pl.zMaxW - layoutXY.gapMm);
              return { m: mag, extraGap };
            })
            .sort((a, b) => b.extraGap - a.extraGap)
        : [];

    if (pendingShape && activeHover) {
      drawEntries.push({
        m: createStandardFerroMagnet(
          pendingShape,
          isBackZ ? -activeHover.xMm : activeHover.xMm,
          activeHover.yMm,
          0,
          '__pending_preview__'
        ),
        extraGap: 0,
        isPreview: true,
      });
    }

    for (let ord = 0; ord < drawEntries.length; ord++) {
      const { m, extraGap, isPreview } = drawEntries[ord];
      const isSel = Boolean(isPreview) || m.id === selectedMagnetId;
      const screenX = isBackZ ? -m.x : m.x;
      const [cx, cy] = worldToPx(screenX, m.y, w, h);
      const rad = (m.angleDeg * Math.PI) / 180;

      const behindGlassFactor = !optics.onGlass && laserProbe && !isPreview ? 0.82 : 1.0;
      const fadeXY = isPreview
        ? 0.94
        : Math.max(0.26, 1 / (1 + 0.055 * extraGap)) * behindGlassFactor;
      const isSubmerged = !isPreview && (extraGap > 2.0 || (!optics.onGlass && Boolean(laserProbe)));

      const northFill = `rgba(239, 68, 68, ${(0.29 * fadeXY).toFixed(3)})`;
      const southFill = `rgba(37, 99, 235, ${(0.29 * fadeXY).toFixed(3)})`;
      const northStroke = `rgba(252, 165, 165, ${(0.88 * fadeXY).toFixed(3)})`;
      const southStroke = `rgba(147, 197, 253, ${(0.88 * fadeXY).toFixed(3)})`;
      const neutralStrokeXY = `rgba(248, 250, 252, ${(0.78 * fadeXY).toFixed(3)})`;

      const topIsNorth = m.polaritySign > 0;
      const polarFaceIsNorth = isBackZ ? !topIsNorth : topIsNorth;
      const primaryFill = polarFaceIsNorth ? northFill : southFill;
      const primaryStroke = polarFaceIsNorth ? northStroke : southStroke;

      ctx.save();
      ctx.translate(cx, cy);
      if (isBackZ) {
        ctx.scale(-1, 1);
      }
      ctx.rotate(rad);
      if (isSubmerged) {
        ctx.setLineDash([4, 3]);
      }

      if (m.shape === 'cylinder') {
        if (m.orientation === 'sideways') {
          const halfLenPx = m.thicknessMm * mmToPx;
          const halfRadPx = m.sizeMm * mmToPx;
          ctx.fillStyle = topIsNorth ? southFill : northFill;
          ctx.fillRect(-halfLenPx, -halfRadPx, halfLenPx, halfRadPx * 2);
          ctx.fillStyle = topIsNorth ? northFill : southFill;
          ctx.fillRect(0, -halfRadPx, halfLenPx, halfRadPx * 2);

          const cylGrad = ctx.createLinearGradient(0, -halfRadPx, 0, halfRadPx);
          cylGrad.addColorStop(0, `rgba(15, 23, 42, ${(0.2 * fadeXY).toFixed(3)})`);
          cylGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(0.1 * fadeXY).toFixed(3)})`);
          cylGrad.addColorStop(1, `rgba(15, 23, 42, ${(0.2 * fadeXY).toFixed(3)})`);
          ctx.fillStyle = cylGrad;
          ctx.fillRect(-halfLenPx, -halfRadPx, halfLenPx * 2, halfRadPx * 2);

          ctx.strokeStyle = `rgba(248, 250, 252, ${(0.48 * fadeXY).toFixed(3)})`;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(0, -halfRadPx);
          ctx.lineTo(0, halfRadPx);
          ctx.stroke();

          ctx.strokeStyle = isSel ? '#38BDF8' : neutralStrokeXY;
          ctx.lineWidth = isSel ? 2.0 : 1.25;
          ctx.strokeRect(-halfLenPx, -halfRadPx, halfLenPx * 2, halfRadPx * 2);
        } else {
          const rPx = m.sizeMm * mmToPx;
          if (m.orientation === 'polar') {
            ctx.fillStyle = primaryFill;
            ctx.beginPath();
            ctx.arc(0, 0, rPx, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = isSel ? '#38BDF8' : primaryStroke;
            ctx.lineWidth = isSel ? 2.2 : 1.4;
            ctx.stroke();
          } else {
            ctx.fillStyle = topIsNorth ? northFill : southFill;
            ctx.beginPath();
            ctx.arc(0, 0, rPx, Math.PI, Math.PI * 2);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = topIsNorth ? southFill : northFill;
            ctx.beginPath();
            ctx.arc(0, 0, rPx, 0, Math.PI);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = `rgba(248, 250, 252, ${(0.48 * fadeXY).toFixed(3)})`;
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(-rPx, 0);
            ctx.lineTo(rPx, 0);
            ctx.stroke();

            ctx.strokeStyle = isSel ? '#38BDF8' : neutralStrokeXY;
            ctx.lineWidth = isSel ? 2.2 : 1.3;
            ctx.beginPath();
            ctx.arc(0, 0, rPx, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      } else if (m.shape === 'ring') {
        const rOutPx = m.sizeMm * mmToPx;
        const rInPx = rOutPx * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));

        if (m.orientation === 'sideways') {
          const halfLenPx = m.thicknessMm * mmToPx;
          ctx.fillStyle = topIsNorth ? southFill : northFill;
          ctx.fillRect(-halfLenPx, -rOutPx, halfLenPx, rOutPx * 2);
          ctx.fillStyle = topIsNorth ? northFill : southFill;
          ctx.fillRect(0, -rOutPx, halfLenPx, rOutPx * 2);

          ctx.strokeStyle = `rgba(248, 250, 252, ${(0.48 * fadeXY).toFixed(3)})`;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(0, -rOutPx);
          ctx.lineTo(0, rOutPx);
          ctx.stroke();

          ctx.strokeStyle = isSel ? '#38BDF8' : neutralStrokeXY;
          ctx.lineWidth = isSel ? 2.0 : 1.3;
          ctx.strokeRect(-halfLenPx, -rOutPx, halfLenPx * 2, rOutPx * 2);
        } else if (m.orientation === 'polar') {
          ctx.fillStyle = primaryFill;
          ctx.beginPath();
          ctx.arc(0, 0, rOutPx, 0, Math.PI * 2, false);
          ctx.arc(0, 0, rInPx, 0, Math.PI * 2, true);
          ctx.fill();

          ctx.strokeStyle = isSel ? '#38BDF8' : primaryStroke;
          ctx.lineWidth = isSel ? 2.2 : 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, rOutPx, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = polarFaceIsNorth ? southStroke : northStroke;
          ctx.lineWidth = 1.25;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(0, 0, rInPx, 0, Math.PI * 2);
          ctx.stroke();
          if (!isSubmerged) ctx.setLineDash([]);
        } else {
          ctx.fillStyle = topIsNorth ? northFill : southFill;
          ctx.beginPath();
          ctx.arc(0, 0, rOutPx, Math.PI, Math.PI * 2, false);
          ctx.arc(0, 0, rInPx, Math.PI * 2, Math.PI, true);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = topIsNorth ? southFill : northFill;
          ctx.beginPath();
          ctx.arc(0, 0, rOutPx, 0, Math.PI, false);
          ctx.arc(0, 0, rInPx, Math.PI, 0, true);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = isSel ? '#38BDF8' : neutralStrokeXY;
          ctx.lineWidth = isSel ? 2.2 : 1.3;
          ctx.beginPath();
          ctx.arc(0, 0, rOutPx, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, rInPx, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (m.shape === 'cuboid' || m.shape === 'cube') {
        const extBox = getMagnetFootprintHalfExtents(m);
        const halfL = extBox.halfX * mmToPx;
        const halfW = extBox.halfY * mmToPx;
        if (m.orientation === 'polar') {
          if (m.edgeOn) {
            // Kostka/sztabka z osią Z postawiona na krawędzi 45°: rzut namagnesowania w płaszczyźnie XY ma składową yLoc = -M0/sqrt(2) niezależną od strony widoku (+Z lub -Z)
            ctx.fillStyle = topIsNorth ? southFill : northFill;
            ctx.fillRect(-halfL, -halfW, halfL * 2, halfW);
            ctx.fillStyle = topIsNorth ? northFill : southFill;
            ctx.fillRect(-halfL, 0, halfL * 2, halfW);
          } else {
            ctx.fillStyle = primaryFill;
            ctx.fillRect(-halfL, -halfW, halfL * 2, halfW * 2);
          }
        } else if (m.orientation === 'diametric') {
          ctx.fillStyle = topIsNorth ? northFill : southFill;
          ctx.fillRect(-halfL, -halfW, halfL * 2, halfW);
          ctx.fillStyle = topIsNorth ? southFill : northFill;
          ctx.fillRect(-halfL, 0, halfL * 2, halfW);
        } else {
          ctx.fillStyle = topIsNorth ? southFill : northFill;
          ctx.fillRect(-halfL, -halfW, halfL, halfW * 2);
          ctx.fillStyle = topIsNorth ? northFill : southFill;
          ctx.fillRect(0, -halfW, halfL, halfW * 2);
        }

        if (m.edgeOn) {
          // Grzbiet krawędzi sześcianu/sztabki zwrócony bezpośrednio ku tafli szkła (45°)
          ctx.strokeStyle = `rgba(254, 240, 138, ${(0.72 * fadeXY).toFixed(3)})`;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          if (m.orientation === 'diametric') {
            ctx.moveTo(0, -halfW);
            ctx.lineTo(0, halfW);
          } else {
            ctx.moveTo(-halfL, 0);
            ctx.lineTo(halfL, 0);
          }
          ctx.stroke();
        }

        ctx.strokeStyle = isSel ? '#38BDF8' : neutralStrokeXY;
        ctx.lineWidth = isSel ? 2.2 : 1.25;
        ctx.strokeRect(-halfL, -halfW, halfL * 2, halfW * 2);
      } else if (m.shape === 'sphere') {
        const rPx = Math.max(2, m.sizeMm) * mmToPx;
        const paintSphereXYShade = () => {
          const sphGrad = ctx.createRadialGradient(
            -rPx * 0.32,
            -rPx * 0.32,
            rPx * 0.08,
            0,
            0,
            rPx
          );
          sphGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.22 * fadeXY).toFixed(3)})`);
          sphGrad.addColorStop(0.55, `rgba(255, 255, 255, ${(0.03 * fadeXY).toFixed(3)})`);
          sphGrad.addColorStop(1, `rgba(15, 23, 42, ${(0.34 * fadeXY).toFixed(3)})`);
          ctx.fillStyle = sphGrad;
          ctx.beginPath();
          ctx.arc(0, 0, rPx, 0, Math.PI * 2);
          ctx.fill();
        };

        if (m.orientation === 'polar') {
          ctx.fillStyle = primaryFill;
          ctx.beginPath();
          ctx.arc(0, 0, rPx, 0, Math.PI * 2);
          ctx.fill();
          paintSphereXYShade();

          ctx.strokeStyle = isSel ? '#38BDF8' : primaryStroke;
          ctx.lineWidth = isSel ? 2.2 : 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, rPx, 0, Math.PI * 2);
          ctx.stroke();
        } else if (m.orientation === 'diametric') {
          ctx.fillStyle = topIsNorth ? northFill : southFill;
          ctx.beginPath();
          ctx.arc(0, 0, rPx, Math.PI, Math.PI * 2);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = topIsNorth ? southFill : northFill;
          ctx.beginPath();
          ctx.arc(0, 0, rPx, 0, Math.PI);
          ctx.closePath();
          ctx.fill();

          paintSphereXYShade();

          ctx.strokeStyle = `rgba(248, 250, 252, ${(0.5 * fadeXY).toFixed(3)})`;
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          ctx.moveTo(-rPx, 0);
          ctx.lineTo(rPx, 0);
          ctx.stroke();

          ctx.strokeStyle = isSel ? '#38BDF8' : neutralStrokeXY;
          ctx.lineWidth = isSel ? 2.2 : 1.3;
          ctx.beginPath();
          ctx.arc(0, 0, rPx, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = topIsNorth ? southFill : northFill;
          ctx.beginPath();
          ctx.arc(0, 0, rPx, Math.PI * 0.5, Math.PI * 1.5);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = topIsNorth ? northFill : southFill;
          ctx.beginPath();
          ctx.arc(0, 0, rPx, -Math.PI * 0.5, Math.PI * 0.5);
          ctx.closePath();
          ctx.fill();

          paintSphereXYShade();

          ctx.strokeStyle = `rgba(248, 250, 252, ${(0.5 * fadeXY).toFixed(3)})`;
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          ctx.moveTo(0, -rPx);
          ctx.lineTo(0, rPx);
          ctx.stroke();

          ctx.strokeStyle = isSel ? '#38BDF8' : neutralStrokeXY;
          ctx.lineWidth = isSel ? 2.2 : 1.3;
          ctx.beginPath();
          ctx.arc(0, 0, rPx, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        const dPx = Math.max(6, m.sizeMm) * mmToPx;
        const wPx = Math.max(2, m.thicknessMm * 0.55) * mmToPx;
        const rOut = dPx + wPx;
        const rIn = Math.max(1.5, dPx - wPx);
        const legHalfPx = Math.max(12, Math.max(6, m.sizeMm) * 1.15) * 0.5 * mmToPx;

        if (m.orientation === 'sideways') {
          if (m.hasArchYoke !== false) {
            // Jednolita bryła U otwarta w prawo (+x): górna połowa (y <= 0) i dolna połowa (y >= 0)
            ctx.fillStyle = topIsNorth ? northFill : southFill;
            ctx.beginPath();
            ctx.moveTo(legHalfPx, -rOut);
            ctx.lineTo(-legHalfPx, -rOut);
            ctx.arc(-legHalfPx, 0, rOut, -Math.PI * 0.5, Math.PI, true);
            ctx.lineTo(-legHalfPx - rIn, 0);
            ctx.arc(-legHalfPx, 0, rIn, Math.PI, -Math.PI * 0.5, false);
            ctx.lineTo(legHalfPx, -rIn);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = topIsNorth ? southFill : northFill;
            ctx.beginPath();
            ctx.moveTo(legHalfPx, rIn);
            ctx.lineTo(-legHalfPx, rIn);
            ctx.arc(-legHalfPx, 0, rIn, Math.PI * 0.5, Math.PI, false);
            ctx.lineTo(-legHalfPx - rOut, 0);
            ctx.arc(-legHalfPx, 0, rOut, Math.PI, Math.PI * 0.5, true);
            ctx.lineTo(legHalfPx, rOut);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = `rgba(248, 250, 252, ${(0.45 * fadeXY).toFixed(3)})`;
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(-legHalfPx - rOut, 0);
            ctx.lineTo(-legHalfPx - rIn, 0);
            ctx.stroke();

            ctx.strokeStyle = isSel ? '#38BDF8' : neutralStrokeXY;
            ctx.lineWidth = isSel ? 2.1 : 1.3;
            ctx.beginPath();
            ctx.moveTo(legHalfPx, -rOut);
            ctx.lineTo(-legHalfPx, -rOut);
            ctx.arc(-legHalfPx, 0, rOut, -Math.PI * 0.5, Math.PI * 0.5, true);
            ctx.lineTo(legHalfPx, rOut);
            ctx.lineTo(legHalfPx, rIn);
            ctx.lineTo(-legHalfPx, rIn);
            ctx.arc(-legHalfPx, 0, rIn, Math.PI * 0.5, -Math.PI * 0.5, false);
            ctx.lineTo(legHalfPx, -rIn);
            ctx.closePath();
            ctx.stroke();
          } else {
            ctx.fillStyle = topIsNorth ? northFill : southFill;
            ctx.fillRect(-legHalfPx, -rOut, legHalfPx * 2, wPx * 2);
            ctx.fillStyle = topIsNorth ? southFill : northFill;
            ctx.fillRect(-legHalfPx, rIn, legHalfPx * 2, wPx * 2);
            ctx.strokeStyle = isSel ? '#38BDF8' : neutralStrokeXY;
            ctx.lineWidth = isSel ? 2.0 : 1.25;
            ctx.strokeRect(-legHalfPx, -rOut, legHalfPx * 2, wPx * 2);
            ctx.strokeRect(-legHalfPx, rIn, legHalfPx * 2, wPx * 2);
          }
        } else if (m.orientation === 'diametric') {
          if (m.hasArchYoke !== false) {
            // Klasyczna jednolita podkowa U otwarta ku górze (-y): lewe ramię + pół łuku (S) oraz prawe ramię + pół łuku (N)
            ctx.fillStyle = topIsNorth ? southFill : northFill;
            ctx.beginPath();
            ctx.moveTo(-rOut, -legHalfPx);
            ctx.lineTo(-rOut, legHalfPx);
            ctx.arc(0, legHalfPx, rOut, Math.PI, Math.PI * 0.5, true);
            ctx.lineTo(0, legHalfPx + rIn);
            ctx.arc(0, legHalfPx, rIn, Math.PI * 0.5, Math.PI, false);
            ctx.lineTo(-rIn, -legHalfPx);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = topIsNorth ? northFill : southFill;
            ctx.beginPath();
            ctx.moveTo(rIn, -legHalfPx);
            ctx.lineTo(rIn, legHalfPx);
            ctx.arc(0, legHalfPx, rIn, 0, Math.PI * 0.5, false);
            ctx.lineTo(0, legHalfPx + rOut);
            ctx.arc(0, legHalfPx, rOut, Math.PI * 0.5, 0, true);
            ctx.lineTo(rOut, -legHalfPx);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = `rgba(248, 250, 252, ${(0.45 * fadeXY).toFixed(3)})`;
            ctx.lineWidth = 1.0;
            ctx.beginPath();
            ctx.moveTo(0, legHalfPx + rIn);
            ctx.lineTo(0, legHalfPx + rOut);
            ctx.stroke();

            ctx.strokeStyle = isSel ? '#38BDF8' : neutralStrokeXY;
            ctx.lineWidth = isSel ? 2.1 : 1.3;
            ctx.beginPath();
            ctx.moveTo(-rOut, -legHalfPx);
            ctx.lineTo(-rOut, legHalfPx);
            ctx.arc(0, legHalfPx, rOut, Math.PI, 0, true);
            ctx.lineTo(rOut, -legHalfPx);
            ctx.lineTo(rIn, -legHalfPx);
            ctx.lineTo(rIn, legHalfPx);
            ctx.arc(0, legHalfPx, rIn, 0, Math.PI, false);
            ctx.lineTo(-rIn, -legHalfPx);
            ctx.closePath();
            ctx.stroke();
          } else {
            ctx.fillStyle = topIsNorth ? southFill : northFill;
            ctx.fillRect(-rOut, -legHalfPx, wPx * 2, legHalfPx * 2);
            ctx.fillStyle = topIsNorth ? northFill : southFill;
            ctx.fillRect(rIn, -legHalfPx, wPx * 2, legHalfPx * 2);
            ctx.strokeStyle = isSel ? '#38BDF8' : neutralStrokeXY;
            ctx.lineWidth = isSel ? 2.0 : 1.25;
            ctx.strokeRect(-rOut, -legHalfPx, wPx * 2, legHalfPx * 2);
            ctx.strokeRect(rIn, -legHalfPx, wPx * 2, legHalfPx * 2);
          }
        } else {
          // Podkowa stojąca obydwoma kwadratowymi czubkami na szkle (oś Z): w głębi widać łączące je jarzmo
          if (m.hasArchYoke !== false) {
            const bridgeH = wPx * 0.72;
            ctx.fillStyle = topIsNorth
              ? `rgba(37, 99, 235, ${(0.16 * fadeXY).toFixed(3)})`
              : `rgba(239, 68, 68, ${(0.16 * fadeXY).toFixed(3)})`;
            ctx.fillRect(-dPx, -bridgeH, dPx, bridgeH * 2);
            ctx.fillStyle = topIsNorth
              ? `rgba(239, 68, 68, ${(0.16 * fadeXY).toFixed(3)})`
              : `rgba(37, 99, 235, ${(0.16 * fadeXY).toFixed(3)})`;
            ctx.fillRect(0, -bridgeH, dPx, bridgeH * 2);

            ctx.strokeStyle = `rgba(148, 163, 184, ${(0.52 * fadeXY).toFixed(3)})`;
            ctx.lineWidth = 1.15;
            ctx.setLineDash([3, 2.5]);
            ctx.strokeRect(-dPx, -bridgeH, dPx * 2, bridgeH * 2);
            if (!isSubmerged) ctx.setLineDash([]);
          }

          ctx.fillStyle = topIsNorth ? southFill : northFill;
          ctx.fillRect(-dPx - wPx, -wPx, wPx * 2, wPx * 2);
          ctx.strokeStyle = isSel ? '#38BDF8' : topIsNorth ? southStroke : northStroke;
          ctx.lineWidth = isSel ? 2.0 : 1.3;
          ctx.strokeRect(-dPx - wPx, -wPx, wPx * 2, wPx * 2);

          ctx.fillStyle = topIsNorth ? northFill : southFill;
          ctx.fillRect(dPx - wPx, -wPx, wPx * 2, wPx * 2);
          ctx.strokeStyle = isSel ? '#38BDF8' : topIsNorth ? northStroke : southStroke;
          ctx.strokeRect(dPx - wPx, -wPx, wPx * 2, wPx * 2);
        }
      }

      ctx.setLineDash([]);
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.92 * fadeXY).toFixed(3)})`;
      const drawXYText = (txt: string, lx: number, ly: number) => {
        if (!isBackZ) {
          ctx.fillText(txt, lx, ly);
        } else {
          ctx.save();
          ctx.translate(lx, ly);
          ctx.scale(-1, 1);
          ctx.fillText(txt, 0, 0);
          ctx.restore();
        }
      };

      if (m.orientation === 'polar' && m.shape === 'ring') {
        const ratio = Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
        const wallMidPx = 0.5 * (1 + ratio) * m.sizeMm * mmToPx;
        drawXYText(polarFaceIsNorth ? 'N' : 'S', 0, -wallMidPx);
      } else if (
        m.orientation === 'polar' &&
        m.edgeOn &&
        (m.shape === 'cube' || m.shape === 'cuboid')
      ) {
        const ext = getMagnetFootprintHalfExtents(m);
        const offY = Math.max(5, ext.halfY * mmToPx * 0.5);
        drawXYText(topIsNorth ? 'S' : 'N', 0, -offY);
        drawXYText(topIsNorth ? 'N' : 'S', 0, offY);
      } else if (m.orientation === 'polar' && m.shape !== 'horseshoe') {
        drawXYText(polarFaceIsNorth ? 'N' : 'S', 0, 0);
      } else if (m.shape === 'horseshoe' && m.orientation === 'diametric') {
        const dPx = Math.max(6, m.sizeMm) * mmToPx;
        const legHalfPx = Math.max(12, Math.max(6, m.sizeMm) * 1.15) * 0.5 * mmToPx;
        drawXYText(topIsNorth ? 'S' : 'N', -dPx, -legHalfPx * 0.36);
        drawXYText(topIsNorth ? 'N' : 'S', dPx, -legHalfPx * 0.36);
      } else if (m.shape === 'horseshoe' && m.orientation === 'polar') {
        const dPx = Math.max(6, m.sizeMm) * mmToPx;
        drawXYText(topIsNorth ? 'S' : 'N', -dPx, 0);
        drawXYText(topIsNorth ? 'N' : 'S', dPx, 0);
      } else if (m.shape === 'horseshoe' && m.orientation === 'sideways') {
        const dPx = Math.max(6, m.sizeMm) * mmToPx;
        const legHalfPx = Math.max(12, Math.max(6, m.sizeMm) * 1.15) * 0.5 * mmToPx;
        drawXYText(topIsNorth ? 'N' : 'S', legHalfPx * 0.36, -dPx);
        drawXYText(topIsNorth ? 'S' : 'N', legHalfPx * 0.36, dPx);
      } else if (m.orientation === 'diametric') {
        const ext = getMagnetFootprintHalfExtents(m);
        const offY =
          m.shape === 'ring'
            ? ((1 + Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5))) * 0.5) * ext.halfY * mmToPx
            : Math.max(5, ext.halfY * mmToPx * 0.5);
        drawXYText(topIsNorth ? 'N' : 'S', 0, -offY);
        drawXYText(topIsNorth ? 'S' : 'N', 0, offY);
      } else {
        const ext = getMagnetFootprintHalfExtents(m);
        const off = Math.max(5, ext.halfX * mmToPx * 0.5);
        drawXYText(topIsNorth ? 'S' : 'N', -off, 0);
        drawXYText(topIsNorth ? 'N' : 'S', off, 0);
      }

      if (isSel && !isPreview) {
        const b3d = getMagnet3DBounds(m);
        const handleAnchorPx = b3d.xMaxLoc * mmToPx;
        const handleDist = handleAnchorPx + 14;
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(handleAnchorPx, 0);
        ctx.lineTo(handleDist, 0);
        ctx.stroke();

        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(handleDist, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // Opcjonalna nakładka inwersji sferycznej Möbiusa (Rys. 9, 12 i 14 artykułu o horocyklach)
    if (optics.showMobiusInversionOverlay && (plane === 'xy' || plane === 'xy_back')) {
      ctx.save();
      const cxPx = ctx.canvas.width * 0.5;
      const cyPx = ctx.canvas.height * 0.5;
      const rUnitPx = 38 * mmToPx;

      // Rodzina koncentrycznych izopotencjałów wokół bieguna (przerywane szare okręgi)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.1;
      for (const frac of [0.45, 0.85, 1.3, 1.8]) {
        ctx.beginPath();
        ctx.arc(cxPx, cyPx, rUnitPx * frac, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Rodzina okręgów horocyklowych stycznych wewnętrznie w centrum (obraz inwersji 1/z z Rys. 12)
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.62)';
      ctx.lineWidth = 1.35;
      const petalCount = 8;
      for (let p = 0; p < petalCount; p++) {
        const ang = (p * 2 * Math.PI) / petalCount;
        const rHoro = rUnitPx * 0.95;
        ctx.beginPath();
        ctx.arc(
          cxPx + Math.cos(ang) * rHoro,
          cyPx + Math.sin(ang) * rHoro,
          rHoro,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }

      ctx.fillStyle = '#7dd3fc';
      ctx.font = '600 10.5px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('Inwersja sferyczna Möbiusa — styczne horocykle (Rys. 12 i 14)', 14, 20);
      ctx.restore();
    }

    drawLaserProbeCrosshair();
  }, [laserProbe, magnets, optics, pendingShape, plane, selectedMagnetId, worldToPx]);

  useEffect(() => {
    renderOverlay();
  }, [renderOverlay]);

  const getPointerCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return { xMm: 0, yMm: 0, px: 0, py: 0 };
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const [xMm, yMm] = pxToWorld(px, py, canvas.width, canvas.height);
    return { xMm, yMm, px, py };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const { xMm, yMm, px, py } = getPointerCoords(e);

    if (pendingShape) {
      if (e.button === 2) {
        onCancelPendingShape?.();
        return;
      }
      if (e.button === 0) {
        hoverWorldRef.current = null;
        onPlacePendingShape?.(pendingShape, xMm, yMm, plane);
        return;
      }
    }

    const mmToPx = canvas.width / 200;

    if (isLateralPlane(plane)) {
      const isYAxis = plane === 'yx_top' || plane === 'yx_bottom';
      const { boxes } = computeSideProjectedBoxes(magnets, optics.onGlass, plane);
      const frontToBack = [...boxes].sort((a, b) => a.depthFromSheetMm - b.depthFromSheetMm);
      for (let k = 0; k < frontToBack.length; k++) {
        const box = frontToBack[k];
        const m = magnets[box.index];
        if (
          xMm >= box.uMinHitMm - 3.5 &&
          xMm <= box.uMaxHitMm + 3.5 &&
          yMm >= box.vMinHitMm - 3.5 &&
          yMm <= box.vMaxHitMm + 3.5
        ) {
          onSelectMagnet(m.id);
          draggingRef.current = {
            id: m.id,
            mode: 'move',
            offsetX: isYAxis ? xMm - m.x : xMm - box.uCenterMm,
            offsetY: isYAxis ? yMm - box.vScreenCenterMm : yMm - m.y,
            baseCzOffset: box.baseCzOffsetMm,
          };
          onInteractionChange?.(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }
      onSelectMagnet(null);
      return;
    }

    const isBackZ = plane === 'xy_back';
    const tableXMm = isBackZ ? -xMm : xMm;

    if (plane === 'xy' && laserProbe) {
      const [lx, ly] = worldToPx(laserProbe.xMm, laserProbe.yMm, canvas.width, canvas.height);
      if (Math.hypot(px - lx, py - ly) <= 17) {
        draggingRef.current = {
          id: '__laser_probe__',
          mode: 'laser_probe',
          offsetX: xMm - laserProbe.xMm,
          offsetY: yMm - laserProbe.yMm,
        };
        onInteractionChange?.(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    if (selectedMagnetId && (optics.onGlass || Boolean(laserProbe))) {
      const sel = magnets.find((m) => m.id === selectedMagnetId);
      if (sel) {
        const selScreenX = isBackZ ? -sel.x : sel.x;
        const [cx, cy] = worldToPx(selScreenX, sel.y, canvas.width, canvas.height);
        const b3d = getMagnet3DBounds(sel);
        const handleDist = b3d.xMaxLoc * mmToPx + 14;
        const rad = (sel.angleDeg * Math.PI) / 180;
        const hx = cx + (isBackZ ? -1 : 1) * Math.cos(rad) * handleDist;
        const hy = cy + Math.sin(rad) * handleDist;
        if (Math.hypot(px - hx, py - hy) <= 12) {
          draggingRef.current = { id: sel.id, mode: 'rotate', offsetX: 0, offsetY: 0 };
          onInteractionChange?.(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }
    }

    const layoutHit = getAssembly3DLayout(magnets, optics.onGlass);
    const hitOrder = magnets
      .map((mag, idx) => {
        const b3d = getMagnet3DBounds(mag);
        const insideHollowRingHole =
          mag.shape === 'ring' &&
          mag.orientation !== 'sideways' &&
          Math.hypot(tableXMm - mag.x, yMm - mag.y) <
            b3d.localHalfX * Math.max(0.2, Math.min(0.82, mag.innerRatio || 0.5)) - 0.8;
        const gap = isBackZ
          ? layoutHit.placements[idx].zMinW - layoutHit.zBackSheetMm
          : layoutHit.zSheetMm - layoutHit.placements[idx].zMaxW;
        return {
          idx,
          holeDefer: insideHollowRingHole ? 1 : 0,
          gap,
        };
      })
      .sort((a, b) => a.holeDefer - b.holeDefer || a.gap - b.gap || b.idx - a.idx);

    for (let hIdx = 0; hIdx < hitOrder.length; hIdx++) {
      const m = magnets[hitOrder[hIdx].idx];
      const b3d = getMagnet3DBounds(m);
      const rad = (-m.angleDeg * Math.PI) / 180;
      const dx = tableXMm - m.x;
      const dy = yMm - m.y;
      const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
      const ly = dx * Math.sin(rad) + dy * Math.cos(rad);

      let hitX =
        m.shape === 'sphere' ||
        ((m.shape === 'cylinder' || m.shape === 'ring') && m.orientation !== 'sideways')
          ? Math.hypot(lx, ly) <= Math.max(7.5, b3d.localHalfX + 2.5)
          : lx >= Math.min(-7, b3d.xMinLoc - 2.5) &&
            lx <= Math.max(7, b3d.xMaxLoc + 2.5) &&
            ly >= Math.min(-7, -b3d.yMaxLoc - 2.5) &&
            ly <= Math.max(7, -b3d.yMinLoc + 2.5);

      if (hitX && laserProbe) {
        if (m.shape === 'ring' && m.orientation !== 'sideways') {
          const rIn =
            Math.max(4, m.sizeMm) * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
          if (Math.hypot(lx, ly) < rIn - 1.2) {
            hitX = false;
          }
        } else if (m.shape === 'horseshoe') {
          const d = Math.max(6, m.sizeMm);
          const wBar = Math.max(2, m.thicknessMm * 0.55);
          const legHalf = Math.max(12, d * 1.15) * 0.5;
          if (
            m.orientation === 'sideways' &&
            Math.abs(ly) < d - wBar - 1.0 &&
            lx > -legHalf + 1.0
          ) {
            hitX = false;
          } else if (
            m.orientation === 'diametric' &&
            Math.abs(lx) < d - wBar - 1.0 &&
            ly < legHalf - 1.0
          ) {
            hitX = false;
          } else if (m.orientation === 'polar') {
            const onPoleFace =
              Math.abs(Math.abs(lx) - d) <= wBar + 1.5 && Math.abs(ly) <= wBar + 1.5;
            const onRearBridge =
              m.hasArchYoke !== false &&
              Math.abs(lx) <= d + wBar &&
              Math.abs(ly) <= wBar + 0.5;
            if (!onPoleFace && !onRearBridge) {
              hitX = false;
            }
          }
        }
      }

      if (hitX) {
        onSelectMagnet(m.id);
        draggingRef.current = {
          id: m.id,
          mode: 'move',
          offsetX: tableXMm - m.x,
          offsetY: yMm - m.y,
        };
        onInteractionChange?.(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    if (plane === 'xy' && laserProbe) {
      const maxR = FERROCELL_RADIUS_MM - 3;
      const rClick = Math.hypot(xMm, yMm);
      if (rClick <= maxR + 6) {
        const clampedX = rClick > maxR ? (xMm / rClick) * maxR : xMm;
        const clampedY = rClick > maxR ? (yMm / rClick) * maxR : yMm;
        laserProbe.onMoveProbe(
          Math.round(clampedX * 10) / 10,
          Math.round(clampedY * 10) / 10
        );
        draggingRef.current = {
          id: '__laser_probe__',
          mode: 'laser_probe',
          offsetX: 0,
          offsetY: 0,
        };
        onInteractionChange?.(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    onSelectMagnet(null);
  };

  const flushPendingPointer = () => {
    rafIdRef.current = null;
    const drag = draggingRef.current;
    const coords = pendingCoordsRef.current;
    if (!drag || !coords) return;
    pendingCoordsRef.current = null;

    if (drag.mode === 'laser_probe') {
      const probe = laserProbeRef.current;
      if (!probe) return;
      const maxR = FERROCELL_RADIUS_MM - 3;
      let nextX = coords.xMm - drag.offsetX;
      let nextY = coords.yMm - drag.offsetY;
      const r = Math.hypot(nextX, nextY);
      if (r > maxR) {
        nextX = (nextX / r) * maxR;
        nextY = (nextY / r) * maxR;
      }
      probe.onMoveProbe(
        Math.round(nextX * 10) / 10,
        Math.round(nextY * 10) / 10
      );
      return;
    }

    const currentList = magnetsRef.current;
    const currentIdx = currentList.findIndex((m) => m.id === drag.id);
    if (currentIdx < 0) return;
    const currentMag = currentList[currentIdx];

    const { xMm, yMm } = coords;
    const activePlane = planeRef.current;

    if (activePlane === 'yx_top' || activePlane === 'yx_bottom') {
      const sideSign = activePlane === 'yx_top' ? 1 : -1;
      const baseCzOffset = drag.baseCzOffset ?? 0;
      const nextX = Math.max(-82, Math.min(82, xMm - drag.offsetX));
      const nextV = Math.max(-78, Math.min(78, yMm - drag.offsetY));
      let nextZ = Math.max(-75, Math.min(75, sideSign * nextV - baseCzOffset));
      if (Math.abs(nextZ) <= 0.5) {
        nextZ = 0;
      }
      const nextMagnets = resolveMagnetDragInteraction(
        currentList,
        drag.id,
        nextX,
        currentMag.y,
        snapEnabledRef.current,
        lensShapeRef.current,
        nextZ
      );
      let changed = nextMagnets.length !== currentList.length;
      if (!changed) {
        for (let i = 0; i < nextMagnets.length; i++) {
          if (
            nextMagnets[i].x !== currentList[i].x ||
            nextMagnets[i].y !== currentList[i].y ||
            (nextMagnets[i].z ?? 0) !== (currentList[i].z ?? 0) ||
            nextMagnets[i].angleDeg !== currentList[i].angleDeg
          ) {
            changed = true;
            break;
          }
        }
      }
      if (changed) {
        onSetMagnets(nextMagnets);
      }
      return;
    }

    if (activePlane === 'xz' || activePlane === 'zy') {
      const uFrontDir = activePlane === 'xz' ? 1 : -1;
      const baseCzOffset = drag.baseCzOffset ?? 0;
      const nextU = Math.max(-78, Math.min(78, xMm - drag.offsetX));
      const nextY = Math.max(-82, Math.min(82, yMm - drag.offsetY));
      let nextZ = Math.max(-75, Math.min(75, uFrontDir * nextU - baseCzOffset));
      if (Math.abs(nextZ) <= 0.5) {
        nextZ = 0;
      }

      const nextMagnets = resolveMagnetDragInteraction(
        currentList,
        drag.id,
        currentMag.x,
        nextY,
        snapEnabledRef.current,
        lensShapeRef.current,
        nextZ
      );
      let changed = nextMagnets.length !== currentList.length;
      if (!changed) {
        for (let i = 0; i < nextMagnets.length; i++) {
          if (
            nextMagnets[i].x !== currentList[i].x ||
            nextMagnets[i].y !== currentList[i].y ||
            (nextMagnets[i].z ?? 0) !== (currentList[i].z ?? 0) ||
            nextMagnets[i].angleDeg !== currentList[i].angleDeg
          ) {
            changed = true;
            break;
          }
        }
      }
      if (changed) {
        onSetMagnets(nextMagnets);
      }
      return;
    }

    const tableX = activePlane === 'xy_back' ? -xMm : xMm;

    if (drag.mode === 'move') {
      const rawX = tableX - drag.offsetX;
      const rawY = yMm - drag.offsetY;
      const nextMagnets = resolveMagnetDragInteraction(
        currentList,
        drag.id,
        rawX,
        rawY,
        snapEnabledRef.current,
        lensShapeRef.current,
        currentMag.z ?? 0
      );
      let changed = nextMagnets.length !== currentList.length;
      if (!changed) {
        for (let i = 0; i < nextMagnets.length; i++) {
          if (
            nextMagnets[i].x !== currentList[i].x ||
            nextMagnets[i].y !== currentList[i].y ||
            (nextMagnets[i].z ?? 0) !== (currentList[i].z ?? 0) ||
            nextMagnets[i].angleDeg !== currentList[i].angleDeg
          ) {
            changed = true;
            break;
          }
        }
      }
      if (changed) {
        onSetMagnets(nextMagnets);
      }
    } else {
      const ang = Math.atan2(yMm - currentMag.y, tableX - currentMag.x);
      let deg = Math.round((ang * 180) / Math.PI);
      if (deg < 0) deg += 360;
      const cardinals = [0, 90, 180, 270, 360];
      for (const c of cardinals) {
        if (Math.abs(deg - c) <= 3) {
          deg = c % 360;
          break;
        }
      }
      if (deg !== currentMag.angleDeg) {
        onUpdateMagnet(drag.id, { angleDeg: deg });
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pendingShape) {
      const { xMm, yMm } = getPointerCoords(e);
      hoverWorldRef.current = { xMm, yMm };
      renderOverlay();
      return;
    }
    if (!draggingRef.current) return;
    const { xMm, yMm } = getPointerCoords(e);
    pendingCoordsRef.current = { xMm, yMm };
    if (rafIdRef.current === null) {
      rafIdRef.current = requestAnimationFrame(flushPendingPointer);
    }
  };

  const handlePointerLeave = () => {
    if (hoverWorldRef.current !== null) {
      hoverWorldRef.current = null;
      renderOverlay();
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
      flushPendingPointer();
    }
    if (draggingRef.current) {
      draggingRef.current = null;
      pendingCoordsRef.current = null;
      onInteractionChange?.(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // bezpieczne zignorowanie
      }
    }
  };

  const canvasPx = compact ? 560 : 720;
  const hasSideSlots = Boolean(headerLeft || headerRight);
  const showHeader = Boolean(axisLabel || caption || onFlipSide || hasSideSlots);
  const resolvedMaxSizeClass =
    maxSizeClass ??
    (compact || showHeader
      ? 'max-w-[min(100%,calc(100cqh-120px))]'
      : 'max-w-[min(100%,calc(100cqh-96px))]');

  const centerHeaderContent = (
    <div className="flex items-center justify-center gap-2 select-none">
      {axisLabel && (
        <span className="font-mono text-sm font-bold text-slate-200 tracking-wider">
          {axisLabel}
        </span>
      )}
      {caption && (
        <span className="text-xs font-medium text-slate-400 tracking-wide whitespace-nowrap">
          {caption}
        </span>
      )}
      {onFlipSide && (
        <button
          type="button"
          aria-pressed={sideFlipped}
          aria-label={`Zmień stronę soczewki${axisLabel ? ` ${axisLabel}` : ''}`}
          title={`Zmień stronę soczewki${axisLabel ? ` (oś ${axisLabel})` : ''}`}
          onClick={onFlipSide}
          className={`h-7 px-2 rounded-md border flex items-center justify-center transition ${
            sideFlipped
              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
              : 'bg-slate-900 border-slate-700/80 text-slate-400 hover:border-sky-400/70 hover:text-slate-100'
          }`}
        >
          <svg
            viewBox="0 0 20 20"
            className={`w-3.5 h-3.5 transition-transform duration-200 ${
              sideFlipped ? 'rotate-180' : ''
            }`}
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4 8.2 A6.2 6.2 0 0 1 15.2 6.4"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
            />
            <path
              d="M13 3.9 L15.6 6.6 L12.4 7.3"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M16 11.8 A6.2 6.2 0 0 1 4.8 13.6"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
            />
            <path
              d="M7 16.1 L4.4 13.4 L7.6 12.7"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
    </div>
  );

  return (
    <div className="flex flex-col items-center justify-center w-full h-full min-h-0 gap-1.5">
      {showHeader &&
        (hasSideSlots ? (
          <div
            className={`w-full ${resolvedMaxSizeClass} mx-auto flex items-center justify-between gap-2 shrink-0 select-none`}
          >
            <div className="flex items-center">{headerLeft}</div>
            {centerHeaderContent}
            <div className="flex items-center">{headerRight}</div>
          </div>
        ) : (
          <div className="flex items-center justify-center shrink-0">{centerHeaderContent}</div>
        ))}
      <div
        className={`relative aspect-square w-full ${resolvedMaxSizeClass} mx-auto bg-slate-950 rounded-2xl border border-slate-800/80 overflow-hidden`}
      >
        <canvas
          ref={glCanvasRef}
          data-testid="ferrocell-optical-canvas"
          width={canvasPx}
          height={canvasPx}
          className="w-full h-full block"
        />
        <canvas
          ref={overlayCanvasRef}
          data-testid="ferrocell-overlay-canvas"
          width={canvasPx}
          height={canvasPx}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onContextMenu={(e) => {
            if (pendingShape) {
              e.preventDefault();
              hoverWorldRef.current = null;
              onCancelPendingShape?.();
            }
          }}
          className={`absolute inset-0 w-full h-full block touch-none ${
            pendingShape ? 'cursor-none' : 'cursor-grab active:cursor-grabbing'
          }`}
        />
      </div>
    </div>
  );
};
