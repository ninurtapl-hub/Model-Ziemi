import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CirclePlus,
  Compass,
  Crosshair,
  FlipVertical2,
  Focus,
  Hourglass,
  Layers,
  Magnet,
  Maximize2,
  Minimize2,
  Ruler,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import { INV_PHI, OBLIQUITY_DEG, PHI } from '../../narzedzia/slownikModelu';
import {
  DISK_AXIS_MARKERS,
  DISK_RADIUS_KM,
  DISK_RADIUS_NORM,
  DiskParallelMappingMode,
  DiskShapeMode,
  DoubleTorusStudioState,
  GoldenTorusCircle,
  HyperboloidConfig,
  HyperboloidPresetId,
  KEPLER_KERR_HALF_DEG,
  KERR_GOLDEN_AXIS_MARKERS,
  PHI_AXIS_MARKERS,
  PresetId,
  SnapPoint2D,
  SpindleParallelMarker,
  WHEELER_CONE_HALF_DEG,
  WHEELER_INNER_FUNNEL_HALF_DEG,
  WHEELER_TROPIC_DEG,
  computeCircleMetrics,
  computeHyperboloidMetrics,
  computeKerrHorizonForCircle,
  computeSpindleDiskParallels,
  evalHyperboloidRhoAtY,
  formatPl,
  getActiveAxisSnapValues,
  resolvePurpleSpindleGeometry,
  sampleRotatedSpindleArcHalf,
  snapCircleTangentToNearest,
  solveMagnetSnapForMove,
  solveMagnetSnapForRadius,
} from './modelPodwojnegoTorusa';

export interface DoubleTorusGoldenEditor2DProps {
  state: DoubleTorusStudioState;
  selectedCircleId: string | null;
  onSelectCircle: (id: string | null) => void;
  onUpdateCircles: (updater: (prev: GoldenTorusCircle[]) => GoldenTorusCircle[], pushUndo?: boolean) => void;
  onUpdateHyperboloid: (updater: (prev: HyperboloidConfig) => HyperboloidConfig) => void;
  onApplyHyperboloidPreset: (mode: Exclude<HyperboloidPresetId, 'custom'>) => void;
  onApplyPreset: (preset: PresetId) => void;
  onSetDiskShapeMode: (mode: DiskShapeMode) => void;
  onSetDiskParallelMapping: (mapping: DiskParallelMappingMode) => void;
  onToggleOption: (
    key:
      | 'showDiskParallels'
      | 'showKerrGoldenPartitions'
      | 'showPhiScale'
      | 'showInnerHorizon'
      | 'showOuterHorizon',
  ) => void;
  canUndo: boolean;
  onUndo: () => void;
}

const CUSTOM_PALETTE = [
  '#818cf8',
  '#2dd4bf',
  '#ef4444',
  '#10b981',
  '#3b82f6',
  '#facc15',
  '#f97316',
  '#e2e8f0',
];

const HYPERBOLA_ANGLE_SNAPS: Array<{ deg: number; label: string }> = [
  { deg: WHEELER_INNER_FUNNEL_HALF_DEG, label: '18° (Lej 36°)' },
  { deg: WHEELER_TROPIC_DEG, label: '21,25° (Kerr–Wheeler)' },
  { deg: OBLIQUITY_DEG, label: '23,44° (Ekliptyka)' },
  { deg: 30, label: '30° (Stożek 60°)' },
  { deg: WHEELER_CONE_HALF_DEG, label: '36° (Wheeler 72° / 108°)' },
  { deg: KEPLER_KERR_HALF_DEG, label: '38,17° (Kerr–Kepler e = φ)' },
  { deg: 45, label: '45° (Prostokątna)' },
  { deg: 90 - KEPLER_KERR_HALF_DEG, label: '51,83° (Kepler)' },
  { deg: 54, label: '54° (Pięciokąt)' },
];

interface ViewBoxCam {
  cx: number;
  cy: number;
  halfH: number;
}

type DragSession =
  | {
      kind: 'pan';
      startClientX: number;
      startClientY: number;
      startCam: ViewBoxCam;
    }
  | {
      kind: 'move';
      circleId: string;
      side: 1 | -1;
      offsetX: number;
      offsetY: number;
      startXc: number;
      startYc: number;
      pushedUndo: boolean;
    }
  | {
      kind: 'resize';
      circleId: string;
      side: 1 | -1;
      pushedUndo: boolean;
    }
  | {
      kind: 'hyperbola-waist';
      side: 1 | -1;
    }
  | {
      kind: 'hyperbola-angle';
      side: 1 | -1;
    };

export const DoubleTorusGoldenEditor2D: React.FC<DoubleTorusGoldenEditor2DProps> = ({
  state,
  selectedCircleId,
  onSelectCircle,
  onUpdateCircles,
  onUpdateHyperboloid,
  onApplyHyperboloidPreset,
  onApplyPreset,
  onSetDiskShapeMode,
  onSetDiskParallelMapping,
  onToggleOption,
  canUndo,
  onUndo,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const [viewportSize, setViewportSize] = useState({ width: 960, height: 640 });
  const [cam, setCam] = useState<ViewBoxCam>({ cx: 0, cy: 0, halfH: 3.15 });
  const [magnetEnabled, setMagnetEnabled] = useState(true);
  const [syncVerticalPairs, setSyncVerticalPairs] = useState(true);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePts, setMeasurePts] = useState<Array<{ x: number; y: number }>>([]);
  const [hoverWorld, setHoverWorld] = useState<{ x: number; y: number } | null>(null);
  const [hoveredSpindleMarker, setHoveredSpindleMarker] = useState<{
    marker: SpindleParallelMarker;
    side: -1 | 1;
  } | null>(null);
  const [snapGuide, setSnapGuide] = useState<SnapPoint2D | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragRef = useRef<DragSession | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setViewportSize({
        width: Math.max(320, el.clientWidth),
        height: Math.max(260, el.clientHeight),
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const aspect = viewportSize.width / Math.max(1, viewportSize.height);
  const halfW = cam.halfH * aspect;
  const pxPerUnit = viewportSize.height / (2 * cam.halfH);
  const unitPerPx = 1 / Math.max(1, pxPerUnit);

  const worldToScreen = useCallback(
    (wx: number, wy: number) => ({
      sx: (wx - (cam.cx - halfW)) * pxPerUnit,
      sy: (cam.cy + cam.halfH - wy) * pxPerUnit,
    }),
    [cam.cx, cam.cy, cam.halfH, halfW, pxPerUnit],
  );

  const clientToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0 };
      const rect = svg.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: cam.cx - halfW + sx * unitPerPx,
        y: cam.cy + cam.halfH - sy * unitPerPx,
      };
    },
    [cam.cx, cam.cy, cam.halfH, halfW, unitPerPx],
  );

  const axisSnaps = useMemo(
    () =>
      getActiveAxisSnapValues(
        state.showDiskParallels,
        state.showPhiScale,
        state.showKerrGoldenPartitions,
      ),
    [state.showDiskParallels, state.showKerrGoldenPartitions, state.showPhiScale],
  );

  const selectedCircle = useMemo(
    () => state.circles.find((c) => c.id === selectedCircleId) ?? null,
    [state.circles, selectedCircleId],
  );

  const selectedMetrics = useMemo(
    () => (selectedCircle ? computeCircleMetrics(selectedCircle) : null),
    [selectedCircle],
  );

  const hyperbolaMetrics = useMemo(
    () => computeHyperboloidMetrics(state.hyperboloid),
    [state.hyperboloid],
  );

  const spindleGeom = useMemo(
    () => resolvePurpleSpindleGeometry(state.circles, state.diskShapeMode),
    [state.circles, state.diskShapeMode],
  );

  const spindleParallels = useMemo(
    () =>
      computeSpindleDiskParallels(
        spindleGeom,
        state.diskShapeMode,
        state.diskParallelMapping,
        state.showDiskParallels,
        state.showKerrGoldenPartitions,
      ),
    [
      spindleGeom,
      state.diskParallelMapping,
      state.diskShapeMode,
      state.showDiskParallels,
      state.showKerrGoldenPartitions,
    ],
  );

  const fitView = useCallback(() => {
    let maxExtent = 2.85;
    for (const c of stateRef.current.circles) {
      if (!c.visible) continue;
      maxExtent = Math.max(maxExtent, Math.abs(c.yc) + c.r, (c.xc + c.r) / Math.max(1.1, aspect));
    }
    setCam({ cx: 0, cy: 0, halfH: Math.min(8.5, Math.max(1.4, maxExtent * 1.18)) });
  }, [aspect]);

  const handleWheel = useCallback(
    (e: React.WheelEvent<SVGSVGElement>) => {
      e.preventDefault();
      const before = clientToWorld(e.clientX, e.clientY);
      const factor = e.deltaY > 0 ? 1.12 : 0.89;
      setCam((prev) => {
        const nextHalfH = Math.max(0.32, Math.min(12.0, prev.halfH * factor));
        const ratio = nextHalfH / prev.halfH;
        return {
          cx: before.x - (before.x - prev.cx) * ratio,
          cy: before.y - (before.y - prev.cy) * ratio,
          halfH: nextHalfH,
        };
      });
    },
    [clientToWorld],
  );

  const snapMeasurePoint = useCallback(
    (pt: { x: number; y: number }) => {
      if (!magnetEnabled) return pt;
      const tol = Math.min(0.06, Math.max(0.008, 12 * unitPerPx));
      let best = pt;
      let bestD = tol;
      for (const a of axisSnaps) {
        const d = Math.hypot(pt.x - a.x, pt.y);
        if (d < bestD) {
          bestD = d;
          best = { x: a.x, y: 0 };
        }
      }
      for (const c of stateRef.current.circles) {
        if (!c.visible) continue;
        for (const side of c.xc > 1e-4 ? [1, -1] : [1]) {
          const d = Math.hypot(pt.x - side * c.xc, pt.y - c.yc);
          if (d < bestD) {
            bestD = d;
            best = { x: side * c.xc, y: c.yc };
          }
        }
      }
      if (stateRef.current.showDisk && stateRef.current.diskShapeMode !== 'flat') {
        const allSpindlePts = [...spindleParallels.surfaceMarkers, ...spindleParallels.mapMarkers];
        for (const m of allSpindlePts) {
          for (const side of m.xAbs > 1e-5 ? [1, -1] : [1]) {
            const wx = side * m.xAbs;
            const d = Math.hypot(pt.x - wx, pt.y - m.y);
            if (d < bestD) {
              bestD = d;
              best = { x: wx, y: m.y };
            }
          }
        }
      }
      return best;
    },
    [axisSnaps, magnetEnabled, spindleParallels.mapMarkers, spindleParallels.surfaceMarkers, unitPerPx],
  );

  const handleBackgroundPointerDown = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      if (e.button !== 0 && e.button !== 1) return;
      if (measureMode && e.button === 0) {
        const w = snapMeasurePoint(clientToWorld(e.clientX, e.clientY));
        setMeasurePts((prev) => (prev.length >= 2 ? [w] : [...prev, w]));
        return;
      }
      if (e.target === svgRef.current) {
        onSelectCircle(null);
      }
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        kind: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startCam: cam,
      };
      setIsDragging(true);
    },
    [cam, clientToWorld, measureMode, onSelectCircle, snapMeasurePoint],
  );

  const handleCirclePointerDown = useCallback(
    (e: React.PointerEvent<SVGElement>, circle: GoldenTorusCircle, side: 1 | -1) => {
      if (measureMode) {
        e.stopPropagation();
        const w = snapMeasurePoint(clientToWorld(e.clientX, e.clientY));
        setMeasurePts((prev) => (prev.length >= 2 ? [w] : [...prev, w]));
        return;
      }
      if (e.button !== 0) return;
      e.stopPropagation();
      svgRef.current?.setPointerCapture(e.pointerId);

      let targetId = circle.id;
      const startXc = circle.xc;
      const startYc = circle.yc;

      if (e.altKey) {
        const newId = `custom-${Date.now()}`;
        const copy: GoldenTorusCircle = {
          ...circle,
          id: newId,
          role: 'custom',
          name: `${circle.name} (kopia)`,
          pairedVerticalId: undefined,
        };
        onUpdateCircles((prev) => [...prev, copy], true);
        targetId = newId;
        onSelectCircle(newId);
      } else {
        onSelectCircle(circle.id);
      }

      const w = clientToWorld(e.clientX, e.clientY);
      const centerX = side * startXc;
      dragRef.current = {
        kind: 'move',
        circleId: targetId,
        side,
        offsetX: w.x - centerX,
        offsetY: w.y - startYc,
        startXc,
        startYc,
        pushedUndo: e.altKey,
      };
      setIsDragging(true);
    },
    [clientToWorld, measureMode, onSelectCircle, onUpdateCircles, snapMeasurePoint],
  );

  const handleResizePointerDown = useCallback(
    (e: React.PointerEvent<SVGElement>, circle: GoldenTorusCircle, side: 1 | -1) => {
      if (e.button !== 0 || measureMode) return;
      e.stopPropagation();
      svgRef.current?.setPointerCapture(e.pointerId);
      onSelectCircle(circle.id);
      dragRef.current = {
        kind: 'resize',
        circleId: circle.id,
        side,
        pushedUndo: false,
      };
      setIsDragging(true);
    },
    [measureMode, onSelectCircle],
  );

  const handleHyperbolaWaistPointerDown = useCallback(
    (e: React.PointerEvent<SVGElement>, side: 1 | -1) => {
      if (e.button !== 0 || measureMode) return;
      e.stopPropagation();
      svgRef.current?.setPointerCapture(e.pointerId);
      dragRef.current = { kind: 'hyperbola-waist', side };
      setIsDragging(true);
    },
    [measureMode],
  );

  const handleHyperbolaAnglePointerDown = useCallback(
    (e: React.PointerEvent<SVGElement>, side: 1 | -1) => {
      if (e.button !== 0 || measureMode) return;
      e.stopPropagation();
      svgRef.current?.setPointerCapture(e.pointerId);
      dragRef.current = { kind: 'hyperbola-angle', side };
      setIsDragging(true);
    },
    [measureMode],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGSVGElement>) => {
      const world = clientToWorld(e.clientX, e.clientY);
      setHoverWorld(world);

      const session = dragRef.current;
      if (!session) return;

      if (session.kind === 'pan') {
        const dx = (e.clientX - session.startClientX) * unitPerPx;
        const dy = (e.clientY - session.startClientY) * unitPerPx;
        setCam({
          cx: session.startCam.cx - dx,
          cy: session.startCam.cy + dy,
          halfH: session.startCam.halfH,
        });
        return;
      }

      const tol = Math.min(0.055, Math.max(0.008, 12 * unitPerPx));

      if (session.kind === 'hyperbola-waist') {
        let nextW = Math.max(0.03, Math.min(2.2, Math.abs(world.x)));
        let guide: SnapPoint2D | null = null;
        if (magnetEnabled) {
          let bestD = tol;
          for (const pt of axisSnaps) {
            if (pt.x <= 0.02) continue;
            const d = Math.abs(nextW - pt.x);
            if (d < bestD) {
              bestD = d;
              nextW = pt.x;
              guide = { x: session.side * pt.x, y: 0, label: `Gardziel → ${pt.label}`, color: pt.color };
            }
          }
        }
        setSnapGuide(guide);
        onUpdateHyperboloid((prev) => ({ ...prev, mode: 'custom', waistR: nextW }));
        return;
      }

      if (session.kind === 'hyperbola-angle') {
        const absX = Math.max(0.02, Math.abs(world.x));
        const absY = Math.max(0.15, Math.abs(world.y));
        let deg = (Math.atan2(absX, absY) * 180) / Math.PI;
        deg = Math.max(8, Math.min(76, deg));
        let guide: SnapPoint2D | null = null;
        if (magnetEnabled) {
          let bestErr = 2.0;
          for (const s of HYPERBOLA_ANGLE_SNAPS) {
            const err = Math.abs(deg - s.deg);
            if (err < bestErr) {
              bestErr = err;
              deg = s.deg;
              const yRef = Math.min(stateRef.current.hyperboloid.heightNorm * 0.72, absY);
              const xRef = yRef * Math.tan((deg * Math.PI) / 180);
              guide = { x: session.side * xRef, y: Math.sign(world.y || 1) * yRef, label: s.label, color: '#fbbf24' };
            }
          }
        }
        setSnapGuide(guide);
        onUpdateHyperboloid((prev) => ({ ...prev, mode: 'custom', halfConeDeg: deg }));
        return;
      }

      const currentCircles = stateRef.current.circles;
      const target = currentCircles.find((c) => c.id === session.circleId);
      if (!target) return;

      if (session.kind === 'move') {
        const rawSignedX = world.x - session.offsetX;
        let rawXc = Math.max(0, session.side * rawSignedX);
        let rawYc = world.y - session.offsetY;

        if (e.shiftKey) {
          if (Math.abs(rawXc - session.startXc) >= Math.abs(rawYc - session.startYc)) {
            rawYc = session.startYc;
          } else {
            rawXc = session.startXc;
          }
        }

        const snapped = magnetEnabled
          ? solveMagnetSnapForMove(rawXc, rawYc, target.r, target.id, currentCircles, axisSnaps, tol)
          : { xc: rawXc, yc: rawYc, r: target.r, guide: null };

        setSnapGuide(
          snapped.guide
            ? { ...snapped.guide, x: session.side * Math.abs(snapped.guide.x) * Math.sign(snapped.guide.x || 1) }
            : null,
        );

        const pushUndo = !session.pushedUndo;
        session.pushedUndo = true;

        onUpdateCircles((prev) => {
          const moved = prev.find((c) => c.id === session.circleId);
          if (!moved) return prev;
          const pairId = syncVerticalPairs ? moved.pairedVerticalId : undefined;
          return prev.map((c) => {
            if (c.id === session.circleId) return { ...c, xc: snapped.xc, yc: snapped.yc };
            if (pairId && c.id === pairId) return { ...c, xc: snapped.xc, yc: -snapped.yc };
            return c;
          });
        }, pushUndo);
        return;
      }

      if (session.kind === 'resize') {
        const cx = session.side * target.xc;
        const rawR = Math.max(0.04, Math.hypot(world.x - cx, world.y - target.yc));
        const snapped = magnetEnabled
          ? solveMagnetSnapForRadius(target.xc, target.yc, rawR, target.id, currentCircles, axisSnaps, tol)
          : { xc: target.xc, yc: target.yc, r: rawR, guide: null };

        setSnapGuide(snapped.guide);

        const pushUndo = !session.pushedUndo;
        session.pushedUndo = true;

        onUpdateCircles((prev) => {
          const resized = prev.find((c) => c.id === session.circleId);
          if (!resized) return prev;
          const pairId = syncVerticalPairs ? resized.pairedVerticalId : undefined;
          return prev.map((c) => {
            if (c.id === session.circleId) return { ...c, r: snapped.r };
            if (pairId && c.id === pairId) return { ...c, r: snapped.r };
            return c;
          });
        }, pushUndo);
      }
    },
    [axisSnaps, clientToWorld, magnetEnabled, onUpdateCircles, onUpdateHyperboloid, syncVerticalPairs, unitPerPx],
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    if (dragRef.current) {
      dragRef.current = null;
      setIsDragging(false);
      setSnapGuide(null);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // już zwolnione
      }
    }
  }, []);

  const handleAddCircle = () => {
    const id = `custom-${Date.now()}`;
    const idx = state.circles.length % CUSTOM_PALETTE.length;
    const color = CUSTOM_PALETTE[idx];
    const baseR = selectedCircle ? selectedCircle.r * INV_PHI : 1.0;
    const next: GoldenTorusCircle = {
      id,
      role: 'custom',
      name: `Okrąg φ (${formatPl(baseR, 3)})`,
      color,
      wireColor: color,
      xc: baseR * INV_PHI,
      yc: 0,
      r: baseR,
      visible: true,
    };
    onUpdateCircles((prev) => [...prev, next], true);
    onSelectCircle(id);
  };

  const handleScaleSelected = (factor: number) => {
    if (!selectedCircle) return;
    onUpdateCircles((prev) => {
      const cur = prev.find((c) => c.id === selectedCircle.id);
      if (!cur) return prev;
      const nextR = Math.max(0.04, Math.min(12, cur.r * factor));
      const pairId = syncVerticalPairs ? cur.pairedVerticalId : undefined;
      return prev.map((c) => {
        if (c.id === cur.id) return { ...c, r: nextR };
        if (pairId && c.id === pairId) return { ...c, r: nextR };
        return c;
      });
    }, true);
  };

  const handleMirrorVertical = () => {
    if (!selectedCircle || Math.abs(selectedCircle.yc) < 1e-4) return;
    const mirrorId = `custom-mirror-${Date.now()}`;
    const mirror: GoldenTorusCircle = {
      ...selectedCircle,
      id: mirrorId,
      role: 'custom',
      name: `${selectedCircle.name} (odbicie)`,
      yc: -selectedCircle.yc,
      pairedVerticalId: selectedCircle.id,
    };
    onUpdateCircles(
      (prev) => [
        ...prev.map((c) => (c.id === selectedCircle.id ? { ...c, pairedVerticalId: mirrorId } : c)),
        mirror,
      ],
      true,
    );
    onSelectCircle(mirrorId);
  };

  const handleTangentSelected = () => {
    if (!selectedCircle) return;
    onUpdateCircles((prev) => {
      const cur = prev.find((c) => c.id === selectedCircle.id);
      if (!cur) return prev;
      const fitted = snapCircleTangentToNearest(cur, prev);
      const pairId = syncVerticalPairs ? cur.pairedVerticalId : undefined;
      return prev.map((c) => {
        if (c.id === cur.id) return fitted;
        if (pairId && c.id === pairId) {
          return { ...c, xc: fitted.xc, yc: -fitted.yc, r: fitted.r };
        }
        return c;
      });
    }, true);
  };

  const handleDeleteSelected = () => {
    if (!selectedCircle) return;
    onUpdateCircles((prev) => prev.filter((c) => c.id !== selectedCircle.id), true);
    onSelectCircle(null);
  };

  const handleCollapseConcentric = () => {
    onUpdateCircles((prev) => prev.map((c) => ({ ...c, xc: 0, yc: 0 })), true);
  };

  const handleExpandGoldenCascade = () => {
    onUpdateCircles((prev) => prev.map((c) => ({ ...c, xc: c.r * INV_PHI, yc: 0 })), true);
  };

  const handleNumericEdit = (field: 'xc' | 'yc' | 'r', raw: string) => {
    if (!selectedCircle) return;
    const parsed = Number(raw.replace(',', '.'));
    if (!Number.isFinite(parsed)) return;
    const clamped =
      field === 'r'
        ? Math.max(0.04, Math.min(12, parsed))
        : field === 'xc'
          ? Math.max(0, Math.min(12, parsed))
          : Math.max(-10, Math.min(10, parsed));

    onUpdateCircles((prev) => {
      const cur = prev.find((c) => c.id === selectedCircle.id);
      if (!cur) return prev;
      const pairId = syncVerticalPairs ? cur.pairedVerticalId : undefined;
      return prev.map((c) => {
        if (c.id === cur.id) return { ...c, [field]: clamped };
        if (pairId && c.id === pairId) {
          if (field === 'yc') return { ...c, yc: -clamped };
          return { ...c, [field]: clamped };
        }
        return c;
      });
    }, true);
  };

  // Inteligentne filtrowanie etykiet na osi (tylko dla płaskiego dysku Y = 0)
  const visibleDiskLabels = useMemo(() => {
    if (!state.showDiskParallels || state.diskShapeMode !== 'flat') return [];
    const minPxGap = 54;
    const placed: Array<{ sx: number; x: number; label: string; color: string }> = [];
    const order = ['disk-rim', 'disk-equator', 'disk-cancer', 'disk-capricorn', 'disk-arctic', 'disk-antarctic', 'disk-pole'];
    const ordered = order
      .map((id) => DISK_AXIS_MARKERS.find((m) => m.id === id))
      .filter((m): m is (typeof DISK_AXIS_MARKERS)[number] => Boolean(m));

    for (const m of ordered) {
      const { sx } = worldToScreen(m.x, 0);
      if (sx < 16 || sx > viewportSize.width - 16) continue;
      if (placed.every((p) => Math.abs(p.sx - sx) >= minPxGap)) {
        placed.push({ sx, x: m.x, label: m.shortLabel, color: m.color });
      }
    }
    return placed;
  }, [state.diskShapeMode, state.showDiskParallels, viewportSize.width, worldToScreen]);

  // Ścieżka SVG jednego łuku wrzeciona obróconego o 90° (wklęsłego dysku od -xRim do +xRim)
  const spindleSvgPaths = useMemo(() => {
    if (!state.showDisk || state.diskShapeMode === 'flat') return null;

    const leftPts = sampleRotatedSpindleArcHalf(spindleGeom, -1, 64).slice().reverse();
    const rightPts = sampleRotatedSpindleArcHalf(spindleGeom, 1, 64).slice(1);
    const all = [...leftPts, ...rightPts];
    const arcD = all
      .map((p, idx) => {
        const s = worldToScreen(p.x, p.y);
        return `${idx === 0 ? 'M' : 'L'}${s.sx.toFixed(1)},${s.sy.toFixed(1)}`;
      })
      .join(' ');

    const rimLeft = worldToScreen(-spindleGeom.xRim, 0);
    const rimRight = worldToScreen(spindleGeom.xRim, 0);
    const arcCenter = worldToScreen(0, spindleGeom.yCenter);
    const poleBottom = worldToScreen(0, spindleGeom.yBottom);
    const fillD = `${arcD} L${rimLeft.sx.toFixed(1)},${rimLeft.sy.toFixed(1)} Z`;

    return { arcD, fillD, rimLeft, rimRight, arcCenter, poleBottom };
  }, [spindleGeom, state.diskShapeMode, state.showDisk, worldToScreen]);

  // Rozmieszczenie czytelnych etykiet wzdłuż poziomego wklęsłego łuku dysku (bez nakładania 2D)
  const visibleSpindleLabels = useMemo(() => {
    if (!state.showDisk || state.diskShapeMode === 'flat') return [];

    interface PlacedSpindleLabel {
      key: string;
      tx: number;
      ty: number;
      ax: number;
      ay: number;
      anchor: 'start' | 'end' | 'middle';
      text: string;
      color: string;
    }

    const result: PlacedSpindleLabel[] = [];

    const priority = (m: SpindleParallelMarker): number => {
      if (Math.abs(m.uFrac - 0.5) < 1e-3) return 0;
      if (m.uFrac <= 1e-4 || m.uFrac >= 1 - 1e-4) return 1;
      if (m.id.includes('cancer') || m.id.includes('capricorn')) return 2;
      if (m.id.includes('arctic') || m.id.includes('antarctic')) return 3;
      if (m.id.includes('phi2') || m.id.includes('phi1')) return 4;
      if (m.id.includes('phi4')) return 5;
      return 6;
    };

    const tryPlace = (
      m: SpindleParallelMarker,
      side: 1 | -1,
      aboveArc: boolean,
      suffix: string,
    ) => {
      const wx = side * m.xAbs;
      const p = worldToScreen(wx, m.y);
      const nxScreen = side * m.nxOut;
      const nyScreen = -m.nyOut;
      const dir = aboveArc ? -1 : 1;
      const distPx = aboveArc ? 19 : 22;
      const tx = p.sx + nxScreen * distPx * dir;
      const ty = p.sy + nyScreen * distPx * dir + 3;

      if (tx < 26 || tx > viewportSize.width - 42 || ty < 38 || ty > viewportSize.height - 34) return;
      if (result.some((r) => Math.abs(r.tx - tx) < 54 && Math.abs(r.ty - ty) < 15)) return;

      result.push({
        key: `lbl-${side}-${aboveArc ? 'top' : 'bot'}-${m.id}`,
        tx,
        ty,
        ax: p.sx,
        ay: p.sy,
        anchor: 'middle',
        text: `${m.shortLabel}${suffix}`,
        color: m.color,
      });
    };

    if (state.diskParallelMapping === 'both') {
      const surfSorted = [...spindleParallels.surfaceMarkers].sort((a, b) => priority(a) - priority(b));
      for (const m of surfSorted) {
        if (m.xAbs < 1e-4) {
          tryPlace(m, 1, false, '');
        } else {
          tryPlace(m, 1, false, ' (pow.)');
        }
      }
      const mapSorted = [...spindleParallels.mapMarkers].sort((a, b) => priority(a) - priority(b));
      for (const m of mapSorted) {
        if (m.xAbs < 1e-4 || m.uFrac >= 1 - 1e-4) continue;
        tryPlace(m, -1, false, ' (mapa)');
      }
    } else if (state.diskParallelMapping === 'surface') {
      const surfSorted = [...spindleParallels.surfaceMarkers].sort((a, b) => priority(a) - priority(b));
      for (const m of surfSorted) {
        tryPlace(m, 1, false, '');
        if (m.xAbs > 1e-4) tryPlace(m, -1, false, '');
      }
    } else {
      const mapSorted = [...spindleParallels.mapMarkers].sort((a, b) => priority(a) - priority(b));
      for (const m of mapSorted) {
        tryPlace(m, 1, false, '');
        if (m.xAbs > 1e-4) tryPlace(m, -1, false, '');
      }
    }

    return result;
  }, [
    spindleParallels.mapMarkers,
    spindleParallels.surfaceMarkers,
    state.diskParallelMapping,
    state.diskShapeMode,
    state.showDisk,
    viewportSize.height,
    viewportSize.width,
    worldToScreen,
  ]);

  const visiblePhiLabels = useMemo(() => {
    if (!state.showPhiScale) return [];
    const minPxGap = 48;
    const placed: Array<{ sx: number; x: number; label: string; color: string }> = [];
    const order = ['phi-0', 'phi-1', 'phi-2', 'phi-3', 'phi-m1', 'phi-m2', 'phi-m3', 'phi-m4'];
    const ordered = order
      .map((id) => PHI_AXIS_MARKERS.find((m) => m.id === id))
      .filter((m): m is (typeof PHI_AXIS_MARKERS)[number] => Boolean(m));

    for (const m of ordered) {
      for (const side of [1, -1] as const) {
        const wx = side * m.x;
        const { sx } = worldToScreen(wx, 0);
        if (sx < 18 || sx > viewportSize.width - 18) continue;
        if (placed.every((p) => Math.abs(p.sx - sx) >= minPxGap)) {
          placed.push({
            sx,
            x: wx,
            label: side < 0 ? `−${m.shortLabel}` : m.shortLabel,
            color: m.color,
          });
        }
      }
    }
    return placed;
  }, [state.showPhiScale, viewportSize.width, worldToScreen]);

  const orderedCircles = useMemo(() => {
    return [...state.circles]
      .filter((c) => c.visible)
      .sort((a, b) => {
        if (a.id === selectedCircleId) return 1;
        if (b.id === selectedCircleId) return -1;
        return b.r - a.r;
      });
  }, [state.circles, selectedCircleId]);

  const innerHorizon = useMemo(() => {
    if (!state.showInnerHorizon) return null;
    const teal = state.circles.find((c) => c.role === 'middle-teal' && c.visible);
    return computeKerrHorizonForCircle(teal, state.innerHorizonKerrLock, state.innerHorizonCustomA);
  }, [state.circles, state.innerHorizonCustomA, state.innerHorizonKerrLock, state.showInnerHorizon]);

  const outerHorizon = useMemo(() => {
    if (!state.showOuterHorizon) return null;
    const purple = state.circles.find((c) => c.role === 'outer-purple' && c.visible);
    return computeKerrHorizonForCircle(purple, true);
  }, [state.circles, state.showOuterHorizon]);

  // Ścieżki SVG gałęzi hiperboli
  const hyperbolaPaths = useMemo(() => {
    if (!state.hyperboloid.visible) return null;
    const h = state.hyperboloid;
    const maxY = Math.max(h.heightNorm, cam.halfH + Math.abs(cam.cy) + 0.5);
    const steps = 84;
    const makeBranch = (side: 1 | -1) => {
      const pts: string[] = [];
      for (let i = 0; i <= steps; i++) {
        const y = -maxY + (i / steps) * 2 * maxY;
        const rho = evalHyperboloidRhoAtY(h.waistR, h.halfConeDeg, y);
        const s = worldToScreen(side * rho, y);
        pts.push(`${i === 0 ? 'M' : 'L'}${s.sx.toFixed(1)},${s.sy.toFixed(1)}`);
      }
      return pts.join(' ');
    };
    const tanT = Math.tan((Math.max(5, Math.min(80, h.halfConeDeg)) * Math.PI) / 180);
    const asymTopR = maxY * tanT;
    const handleY = Math.min(2.05, Math.max(0.75, cam.halfH * 0.58));
    const handleX = handleY * tanT;
    const innerTan = Math.tan((WHEELER_INNER_FUNNEL_HALF_DEG * Math.PI) / 180);
    const innerTopR = maxY * innerTan;
    return {
      rightD: makeBranch(1),
      leftD: makeBranch(-1),
      maxY,
      asymTopR,
      handleX,
      handleY,
      innerTopR,
    };
  }, [cam.cy, cam.halfH, state.hyperboloid, worldToScreen]);

  const axisOrigin = worldToScreen(0, 0);
  const diskLeft = worldToScreen(-DISK_RADIUS_NORM, 0);
  const diskRight = worldToScreen(DISK_RADIUS_NORM, 0);

  return (
    <div
      ref={containerRef}
      data-testid="double-torus-editor-2d"
      className="relative w-full h-full bg-[#04070d] overflow-hidden select-none"
    >
      {/* KOMPAKTOWY GÓRNY PASEK NARZĘDZI EDYTORA φ I HIPERBOLI */}
      <div className="absolute top-2 left-2 right-12 z-20 flex flex-wrap items-center gap-1.5 pointer-events-none">
        {/* 3 uczciwe układy bazowe */}
        <div className="pointer-events-auto flex items-center gap-0.5 bg-slate-950/90 border border-slate-800/90 rounded-xl p-0.5 backdrop-blur-md shadow-xl">
          {(
            [
              { id: 'golden-double', label: 'Złoty Podwójny' },
              { id: 'reference-html', label: 'Układ z pliku' },
              { id: 'pure-phi', label: 'Czysta Seria φ' },
            ] as Array<{ id: PresetId; label: string }>
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              data-testid={`editor-preset-${p.id}`}
              onClick={() => onApplyPreset(p.id)}
              className={`h-7 px-2.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                state.preset === p.id
                  ? 'bg-amber-500/20 text-amber-200 border border-amber-400/70'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Szybki wybór kątów Hiperboli (Wheeler 72°/108°, Kerr–Kepler e=φ, Ekliptyka 23,44°) */}
        <div className="pointer-events-auto flex items-center gap-0.5 bg-slate-950/90 border border-slate-800/90 rounded-xl p-0.5 backdrop-blur-md shadow-xl">
          <button
            type="button"
            onClick={() => onUpdateHyperboloid((prev) => ({ ...prev, visible: !prev.visible }))}
            title="Pokaż / ukryj hiperbolę i jej kąty"
            className={`h-7 px-2 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
              state.hyperboloid.visible
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/70'
                : 'text-slate-400 hover:text-white border border-transparent'
            }`}
          >
            <Hourglass className="w-3.5 h-3.5" />
          </button>
          {(
            [
              { id: 'wheeler', label: 'Wheeler 72°' },
              { id: 'kerr-kepler', label: 'Kerr–Kepler 76,3°' },
              { id: 'ecliptic', label: 'Ekliptyka 46,9°' },
            ] as Array<{ id: Exclude<HyperboloidPresetId, 'custom'>; label: string }>
          ).map((hp) => (
            <button
              key={hp.id}
              type="button"
              data-testid={`hyperbola-preset-${hp.id}`}
              onClick={() => onApplyHyperboloidPreset(hp.id)}
              className={`h-7 px-2 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer ${
                state.hyperboloid.visible && state.hyperboloid.mode === hp.id
                  ? 'bg-cyan-500/25 text-cyan-100 border border-cyan-400/70'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {hp.label}
            </button>
          ))}
        </div>

        {/* Akcje na okręgach */}
        <div className="pointer-events-auto flex items-center gap-1 bg-slate-950/90 border border-slate-800/90 rounded-xl p-1 backdrop-blur-md shadow-xl">
          <button
            type="button"
            onClick={handleAddCircle}
            title="Dodaj nowy okrąg złotej proporcji"
            className="h-6 px-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <CirclePlus className="w-3.5 h-3.5" />
            <span>Okrąg</span>
          </button>
          <button
            type="button"
            disabled={!selectedCircle}
            onClick={() => handleScaleSelected(PHI)}
            title="Pomnóż promień zaznaczonego okręgu przez φ"
            className="h-6 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 border border-slate-700/80 text-purple-200 text-[11px] font-bold cursor-pointer disabled:cursor-not-allowed"
          >
            ×φ
          </button>
          <button
            type="button"
            disabled={!selectedCircle}
            onClick={() => handleScaleSelected(INV_PHI)}
            title="Podziel promień zaznaczonego okręgu przez φ"
            className="h-6 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 border border-slate-700/80 text-purple-200 text-[11px] font-bold cursor-pointer disabled:cursor-not-allowed"
          >
            ÷φ
          </button>
          <button
            type="button"
            disabled={!selectedCircle}
            onClick={handleTangentSelected}
            title="Dociągnij zaznaczony okrąg stycznie (dostyk)"
            className="h-6 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 border border-slate-700/80 text-teal-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
          >
            <Crosshair className="w-3 h-3" />
            <span>Dostyk</span>
          </button>
          <button
            type="button"
            disabled={!selectedCircle || Math.abs(selectedCircle.yc) < 1e-4}
            onClick={handleMirrorVertical}
            title="Symetryczne odbicie pionowe"
            className="h-6 px-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 border border-slate-700/80 text-sky-200 cursor-pointer disabled:cursor-not-allowed"
          >
            <FlipVertical2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!selectedCircle}
            onClick={handleDeleteSelected}
            title="Usuń zaznaczony okrąg"
            className="h-6 px-1.5 rounded-lg bg-slate-900 hover:bg-rose-500/20 disabled:opacity-35 border border-slate-700/80 text-rose-300 cursor-pointer disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Kształt Dysku: Jeden łuk wrzeciona obrócony o 90° (wklęsły dysk) vs Płaski + Mapa vs Powierzchnia */}
        <div className="pointer-events-auto flex items-center gap-0.5 bg-slate-950/90 border border-purple-500/45 rounded-xl p-0.5 backdrop-blur-md shadow-xl">
          {(
            [
              { id: 'arc-bowl', label: 'Wklęsły łuk (R=1)', title: 'Jeden łuk fioletowego wrzeciona obrócony o 90° i wstawiony jako wklęsły dysk od −1 do +1' },
              { id: 'arc-raw', label: 'Łuk 1:1', title: 'Ten sam jeden łuk fioletowego wrzeciona obrócony o 90° w surowej skali 1:1 bez przeskalowania do ±1' },
              { id: 'flat', label: 'Płaski', title: 'Płaska kreska pozioma Y = 0 od −1 do +1 do porównania' },
            ] as Array<{ id: DiskShapeMode; label: string; title: string }>
          ).map((dm) => (
            <button
              key={dm.id}
              type="button"
              data-testid={`disk-shape-${dm.id}`}
              title={dm.title}
              onClick={() => onSetDiskShapeMode(dm.id)}
              className={`h-7 px-2 rounded-lg text-[10.5px] font-bold transition-colors cursor-pointer ${
                state.diskShapeMode === dm.id
                  ? 'bg-purple-500/25 text-purple-100 border border-purple-400/75'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {dm.label}
            </button>
          ))}
          {state.diskShapeMode !== 'flat' && (
            <>
              <div className="w-px h-4 bg-slate-700 mx-0.5" />
              {(
                [
                  { id: 'both', label: 'Mapa + Pow.', title: 'Porównaj naraz rzut z mapy |X| (lewa strona) oraz prawdziwy łuk po powierzchni (prawa strona)' },
                  { id: 'surface', label: 'Powierzchnia', title: 'Równoleżniki odmierzone wzdłuż zakrzywionej powierzchni wrzeciona (stałe km na 1°)' },
                  { id: 'map', label: 'Mapa |X|', title: 'Równoleżniki rzutowane pionowo ze współrzędnej poziomej płaskiej mapy |X|' },
                ] as Array<{ id: DiskParallelMappingMode; label: string; title: string }>
              ).map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  data-testid={`disk-mapping-${pm.id}`}
                  title={pm.title}
                  onClick={() => onSetDiskParallelMapping(pm.id)}
                  className={`h-7 px-2 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer ${
                    state.diskParallelMapping === pm.id
                      ? 'bg-amber-500/25 text-amber-100 border border-amber-400/75'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {pm.label}
                </button>
              ))}
            </>
          )}
        </div>

        {/* Złóż / Kaskada oraz przełączniki siatki osi i narzędzi */}
        <div className="pointer-events-auto flex items-center gap-1 bg-slate-950/90 border border-slate-800/90 rounded-xl p-1 backdrop-blur-md shadow-xl">
          <button
            type="button"
            data-testid="editor-collapse-center"
            onClick={handleCollapseConcentric}
            title="Złóż wszystkie okręgi współśrodkowo na (0, 0)"
            className="h-6 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Minimize2 className="w-3 h-3 text-amber-300" />
            <span>Złóż</span>
          </button>
          <button
            type="button"
            data-testid="editor-expand-cascade"
            onClick={handleExpandGoldenCascade}
            title="Rozsuń wszystkie okręgi w złotą kaskadę wrzecion (X = r / φ)"
            className="h-6 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Maximize2 className="w-3 h-3 text-purple-300" />
            <span>Kaskada φ</span>
          </button>
          <button
            type="button"
            onClick={() => onToggleOption('showDiskParallels')}
            title="Prawdziwe równoleżniki dzisiejsze na Dysku Ziemi (23,44° / 66,56°)"
            className={`h-6 px-2 rounded-lg text-[11px] font-semibold border cursor-pointer ${
              state.showDiskParallels
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Dysk 23,4°
          </button>
          <button
            type="button"
            onClick={() => onToggleOption('showKerrGoldenPartitions')}
            title="Złote podziały Kena Wheelera na wrzecionie i osi (1/φ⁴, 1/φ³ C4, 1/φ² = 21,25°, φ⁻³/², 1/φ = 21,25°, 68,75°)"
            className={`h-6 px-2 rounded-lg text-[11px] font-semibold border cursor-pointer ${
              state.showKerrGoldenPartitions
                ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Złote φ Wheelera
          </button>
          <button
            type="button"
            onClick={() => onToggleOption('showPhiScale')}
            title="Czysta podziałka potęg φ^k na osi"
            className={`h-6 px-2 rounded-lg text-[11px] font-semibold border cursor-pointer ${
              state.showPhiScale
                ? 'bg-purple-500/20 border-purple-400/60 text-purple-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Skala φ
          </button>
          <button
            type="button"
            onClick={() => setMagnetEnabled((v) => !v)}
            title="Magnes przyciągania do osi, kątów hiperboli i stycznych okręgów"
            className={`h-6 px-1.5 rounded-lg border cursor-pointer ${
              magnetEnabled
                ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setMeasureMode((v) => !v);
              setMeasurePts([]);
            }}
            title="Miarka od punktu do punktu"
            className={`h-6 px-1.5 rounded-lg border cursor-pointer ${
              measureMode
                ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setSyncVerticalPairs((v) => !v)}
            title="Synchronizuj parę górnego i dolnego donatu polarnego"
            className={`h-6 px-1.5 rounded-lg border cursor-pointer ${
              syncVerticalPairs
                ? 'bg-teal-500/20 border-teal-400/60 text-teal-200'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Cofnij"
            className="h-6 px-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 border border-slate-800 text-slate-200 cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={fitView}
            title="Dopasuj widok"
            className="h-6 px-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 cursor-pointer"
          >
            <Focus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KOMPAKTOWY ODCZYT KĄTÓW HIPERBOLI I GEOMETRII POŁÓWKI WRZECIONA (POD PASKIEM) */}
      {(state.hyperboloid.visible || (state.showDisk && state.diskShapeMode !== 'flat')) && (
        <div
          data-testid="hyperbola-angles-readout"
          className="absolute top-20 sm:top-12 left-2 z-10 pointer-events-none px-2.5 py-1.5 rounded-xl bg-slate-950/85 border border-cyan-500/35 backdrop-blur-md text-[10.5px] text-slate-200 flex flex-wrap items-center gap-x-3 gap-y-0.5 max-w-[calc(100%-3.5rem)]"
        >
          {state.showDisk && state.diskShapeMode !== 'flat' && (
            <>
              <span className="text-purple-300 font-bold">
                Wklęsły łuk (90°): R = ±{formatPl(spindleGeom.xRim, 3)} · Dno Y = {formatPl(spindleGeom.yBottom, 4)} · r łuku = {formatPl(spindleGeom.rArc, 4)}
              </span>
              <span className="text-amber-200 font-semibold">
                Południk po łuku: {formatPl(spindleGeom.arcLengthNorm, 4)} (×{formatPl(spindleGeom.arcStretchRatio, 3)} wzgl. płaskiej kreski · brzeg {formatPl(spindleGeom.thetaMaxDeg, 2)}°)
              </span>
            </>
          )}
          {state.hyperboloid.visible && (
            <>
              <span className="text-cyan-300 font-bold">
                Stożek: {formatPl(hyperbolaMetrics.fullConeDeg, 1)}° (±{formatPl(hyperbolaMetrics.halfConeDeg, 1)}°)
              </span>
              <span className="text-slate-300 font-mono">
                Klin: {formatPl(hyperbolaMetrics.diskAngleDeg, 1)}° · ρ₀ = {formatPl(hyperbolaMetrics.waistR, 3)}
              </span>
            </>
          )}
        </div>
      )}

      {/* GŁÓWNE PŁÓTNO WEKTOROWE PRZEKROJU */}
      <svg
        ref={svgRef}
        width={viewportSize.width}
        height={viewportSize.height}
        onWheel={handleWheel}
        onPointerDown={handleBackgroundPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={() => {
          setHoverWorld(null);
          if (!dragRef.current) setSnapGuide(null);
        }}
        className={`block w-full h-full ${
          measureMode ? 'cursor-crosshair' : isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Osie główne (X i Y) */}
        <line
          x1={0}
          y1={axisOrigin.sy}
          x2={viewportSize.width}
          y2={axisOrigin.sy}
          stroke="#334155"
          strokeWidth={1}
          strokeDasharray="4 4"
        />
        <line
          x1={axisOrigin.sx}
          y1={0}
          x2={axisOrigin.sx}
          y2={viewportSize.height}
          stroke="#334155"
          strokeWidth={1}
          strokeDasharray="4 4"
        />

        {/* HIPERBOLA, ASYMPTOTY, WEWNĘTRZNY LEJ I ŁUKI KĄTOWE */}
        {state.hyperboloid.visible && hyperbolaPaths && (() => {
          const h = state.hyperboloid;
          const pTL = worldToScreen(-hyperbolaPaths.asymTopR, hyperbolaPaths.maxY);
          const pTR = worldToScreen(hyperbolaPaths.asymTopR, hyperbolaPaths.maxY);
          const pBL = worldToScreen(-hyperbolaPaths.asymTopR, -hyperbolaPaths.maxY);
          const pBR = worldToScreen(hyperbolaPaths.asymTopR, -hyperbolaPaths.maxY);

          // Łuki kątowe w pikselach ekranowych dla idealnej czytelności przy każdym powiększeniu
          const arcConeR = 54;
          const halfRad = (hyperbolaMetrics.halfConeDeg * Math.PI) / 180;
          const coneLeftX = axisOrigin.sx - arcConeR * Math.sin(halfRad);
          const coneRightX = axisOrigin.sx + arcConeR * Math.sin(halfRad);
          const coneTopY = axisOrigin.sy - arcConeR * Math.cos(halfRad);

          const arcSideR = 64;
          const sideTopX = axisOrigin.sx + arcSideR * Math.sin(halfRad);
          const sideTopY = axisOrigin.sy - arcSideR * Math.cos(halfRad);
          const sideBotX = axisOrigin.sx + arcSideR * Math.sin(halfRad);
          const sideBotY = axisOrigin.sy + arcSideR * Math.cos(halfRad);

          const waistRight = worldToScreen(h.waistR, 0);
          const waistLeft = worldToScreen(-h.waistR, 0);
          const angleHandleR = worldToScreen(hyperbolaPaths.handleX, hyperbolaPaths.handleY);
          const angleHandleL = worldToScreen(-hyperbolaPaths.handleX, hyperbolaPaths.handleY);

          return (
            <g>
              {/* Stożek asymptotyczny (linie X) */}
              {h.showAsymptotes && (
                <g style={{ pointerEvents: 'none' }}>
                  <line x1={pBL.sx} y1={pBL.sy} x2={pTR.sx} y2={pTR.sy} stroke="#fbbf24" strokeWidth={1.25} strokeDasharray="6 4" opacity={0.62} />
                  <line x1={pBR.sx} y1={pBR.sy} x2={pTL.sx} y2={pTL.sy} stroke="#fbbf24" strokeWidth={1.25} strokeDasharray="6 4" opacity={0.62} />
                </g>
              )}

              {/* Wewnętrzny lej dośrodkowy (±18°, stożek 36° Wheelera) */}
              {h.showInnerFunnel && (() => {
                const iTL = worldToScreen(-hyperbolaPaths.innerTopR, hyperbolaPaths.maxY);
                const iTR = worldToScreen(hyperbolaPaths.innerTopR, hyperbolaPaths.maxY);
                const iBL = worldToScreen(-hyperbolaPaths.innerTopR, -hyperbolaPaths.maxY);
                const iBR = worldToScreen(hyperbolaPaths.innerTopR, -hyperbolaPaths.maxY);
                return (
                  <g style={{ pointerEvents: 'none' }}>
                    <line x1={iBL.sx} y1={iBL.sy} x2={iTR.sx} y2={iTR.sy} stroke="#38bdf8" strokeWidth={1.1} strokeDasharray="3 4" opacity={0.62} />
                    <line x1={iBR.sx} y1={iBR.sy} x2={iTL.sx} y2={iTL.sy} stroke="#38bdf8" strokeWidth={1.1} strokeDasharray="3 4" opacity={0.62} />
                  </g>
                );
              })()}

              {/* Gałęzie hiperboli */}
              <path d={hyperbolaPaths.rightD} fill="none" stroke="#22d3ee" strokeWidth={2.0} opacity={0.92} style={{ pointerEvents: 'none' }} />
              <path d={hyperbolaPaths.leftD} fill="none" stroke="#22d3ee" strokeWidth={2.0} opacity={0.92} style={{ pointerEvents: 'none' }} />

              {/* Czytelne łuki kątowe i opisy stopni */}
              {h.showAngleArcs && (
                <g style={{ pointerEvents: 'none' }}>
                  {/* Górny łuk kąta stożka biegunowego (2θ) */}
                  <path
                    d={`M ${coneLeftX.toFixed(1)} ${coneTopY.toFixed(1)} A ${arcConeR} ${arcConeR} 0 0 1 ${coneRightX.toFixed(1)} ${coneTopY.toFixed(1)}`}
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth={1.4}
                    opacity={0.85}
                  />
                  <text
                    x={axisOrigin.sx}
                    y={axisOrigin.sy - arcConeR - 6}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontWeight={700}
                    fill="#67e8f9"
                  >
                    {formatPl(hyperbolaMetrics.fullConeDeg, 1)}°
                  </text>

                  {/* Prawy łuk kąta bocznego klina (180° - 2θ) */}
                  <path
                    d={`M ${sideTopX.toFixed(1)} ${sideTopY.toFixed(1)} A ${arcSideR} ${arcSideR} 0 0 1 ${sideBotX.toFixed(1)} ${sideBotY.toFixed(1)}`}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth={1.3}
                    opacity={0.78}
                  />
                  <text
                    x={axisOrigin.sx + arcSideR + 18}
                    y={axisOrigin.sy - 18}
                    textAnchor="start"
                    fontSize={10}
                    fontWeight={700}
                    fill="#fde68a"
                  >
                    {formatPl(hyperbolaMetrics.diskAngleDeg, 1)}°
                  </text>
                  <text
                    x={axisOrigin.sx + arcSideR + 18}
                    y={axisOrigin.sy + 26}
                    textAnchor="start"
                    fontSize={9.5}
                    fontWeight={600}
                    fill="#fbbf24"
                    opacity={0.85}
                  >
                    ({formatPl(hyperbolaMetrics.sideWedgeDeg, 1)}°)
                  </text>
                </g>
              )}

              {/* Interaktywne uchwyty gardzieli hiperboli na dysku (±waistR, 0) */}
              {[
                { pt: waistRight, side: 1 as const },
                { pt: waistLeft, side: -1 as const },
              ].map(({ pt, side }) => (
                <circle
                  key={`hw-${side}`}
                  cx={pt.sx}
                  cy={pt.sy}
                  r={5.8}
                  fill="#22d3ee"
                  stroke="#04070d"
                  strokeWidth={1.6}
                  className="cursor-ew-resize"
                  onPointerDown={(e) => handleHyperbolaWaistPointerDown(e, side)}
                >
                  <title>Przeciągnij w poziomie, aby zmienić gardziel hiperboli</title>
                </circle>
              ))}

              {/* Interaktywne uchwyty kąta otwarcia hiperboli na asymptotach */}
              {[
                { pt: angleHandleR, side: 1 as const },
                { pt: angleHandleL, side: -1 as const },
              ].map(({ pt, side }) => (
                <rect
                  key={`ha-${side}`}
                  x={pt.sx - 5}
                  y={pt.sy - 5}
                  width={10}
                  height={10}
                  rx={2}
                  transform={`rotate(45 ${pt.sx} ${pt.sy})`}
                  fill="#fbbf24"
                  stroke="#04070d"
                  strokeWidth={1.5}
                  className="cursor-pointer"
                  onPointerDown={(e) => handleHyperbolaAnglePointerDown(e, side)}
                >
                  <title>Przeciągnij, aby zmienić kąt otwarcia hiperboli</title>
                </rect>
              ))}
            </g>
          );
        })()}

        {/* Dysk Ziemi: Połówka (lub całość) wrzeciona fioletowego torusa albo płaski odcinek porównawczy */}
        {state.showDisk && state.diskShapeMode === 'flat' && (
          <g>
            <line
              x1={diskLeft.sx}
              y1={diskLeft.sy}
              x2={diskRight.sx}
              y2={diskRight.sy}
              stroke="#fbbf24"
              strokeWidth={3}
              strokeLinecap="round"
            />
            {state.showDiskParallels &&
              DISK_AXIS_MARKERS.map((m) =>
                (m.x === 0 ? [0] : [m.x, -m.x]).map((wx, idx) => {
                  const p = worldToScreen(wx, 0);
                  return (
                    <g key={`${m.id}-${idx}`}>
                      <line x1={p.sx} y1={p.sy - 6} x2={p.sx} y2={p.sy + 3} stroke={m.color} strokeWidth={1.6} />
                      <circle cx={p.sx} cy={p.sy} r={3.1} fill={m.color} />
                    </g>
                  );
                }),
              )}

            {state.showKerrGoldenPartitions &&
              KERR_GOLDEN_AXIS_MARKERS.map((m) =>
                [m.x, -m.x].map((wx, idx) => {
                  const p = worldToScreen(wx, 0);
                  return (
                    <g key={`${m.id}-${idx}`} style={{ pointerEvents: 'none' }}>
                      <line x1={p.sx} y1={p.sy - 10} x2={p.sx} y2={p.sy + 10} stroke={m.color} strokeWidth={1.4} strokeDasharray="2 2" />
                      <circle cx={p.sx} cy={p.sy - 10} r={2.4} fill={m.color} />
                    </g>
                  );
                }),
              )}
          </g>
        )}

        {state.showDisk && state.diskShapeMode !== 'flat' && spindleSvgPaths && (
          <g data-testid="spindle-disk-group-2d">
            {/* Delikatne wypełnienie wklęsłej miski dysku */}
            <path
              d={spindleSvgPaths.fillD}
              fill="rgba(251, 191, 36, 0.055)"
              stroke="none"
              style={{ pointerEvents: 'none' }}
            />

            {/* Przerywana płaska kreska odniesienia Y = 0 (dawny płaski dysk) */}
            <line
              x1={spindleSvgPaths.rimLeft.sx}
              y1={spindleSvgPaths.rimLeft.sy}
              x2={spindleSvgPaths.rimRight.sx}
              y2={spindleSvgPaths.rimRight.sy}
              stroke="#94a3b8"
              strokeWidth={1.15}
              strokeDasharray="4 4"
              opacity={0.45}
              style={{ pointerEvents: 'none' }}
            />

            {/* Ognisko / środek krzywizny obróconego o 90° łuku nad dyskiem (0, +1/√φ) */}
            <g style={{ pointerEvents: 'none' }} opacity={0.62}>
              <line
                x1={spindleSvgPaths.arcCenter.sx}
                y1={spindleSvgPaths.arcCenter.sy}
                x2={spindleSvgPaths.rimRight.sx}
                y2={spindleSvgPaths.rimRight.sy}
                stroke="#c084fc"
                strokeWidth={1}
                strokeDasharray="3 4"
              />
              <line
                x1={spindleSvgPaths.arcCenter.sx}
                y1={spindleSvgPaths.arcCenter.sy}
                x2={spindleSvgPaths.rimLeft.sx}
                y2={spindleSvgPaths.rimLeft.sy}
                stroke="#c084fc"
                strokeWidth={1}
                strokeDasharray="3 4"
              />
              <circle
                cx={spindleSvgPaths.arcCenter.sx}
                cy={spindleSvgPaths.arcCenter.sy}
                r={3.2}
                fill="#c084fc"
              />
            </g>

            {/* Pionowe rzutniki z płaskiej mapy (Y = 0) prosto w dół na wklęsły łuk */}
            {spindleParallels.mapMarkers.map((m) => {
              if (m.xAbs <= 1e-4 || m.uFrac >= 1 - 1e-4) return null;
              return ([-1, 1] as const).map((side) => {
                const topPt = worldToScreen(side * m.xAbs, 0);
                const curvePt = worldToScreen(side * m.xAbs, m.y);
                return (
                  <g key={`drop-map-${m.id}-${side}`} style={{ pointerEvents: 'none' }}>
                    <line
                      x1={topPt.sx}
                      y1={topPt.sy}
                      x2={curvePt.sx}
                      y2={curvePt.sy}
                      stroke={m.color}
                      strokeWidth={1.1}
                      strokeDasharray="3 3"
                      opacity={0.48}
                    />
                    <circle cx={topPt.sx} cy={topPt.sy} r={1.9} fill={m.color} opacity={0.7} />
                  </g>
                );
              });
            })}

            {/* Wklęsły Dysk Ziemi — jeden łuk fioletowego wrzeciona obrócony o 90° */}
            <path
              d={spindleSvgPaths.arcD}
              fill="none"
              stroke="#fbbf24"
              strokeWidth={3.2}
              strokeLinecap="round"
              style={{ pointerEvents: 'none' }}
            />

            {/* Punkty równoleżników WZGLĘDEM MAPY (puste romby rzutowane pionowo z |X|) */}
            {spindleParallels.mapMarkers.map((m) => {
              const sides: Array<-1 | 1> = m.xAbs > 1e-4 ? [-1, 1] : [1];
              return sides.map((side) => {
                const p = worldToScreen(side * m.xAbs, m.y);
                return (
                  <g
                    key={`pt-map-${m.id}-${side}`}
                    className="cursor-pointer"
                    onPointerEnter={() => setHoveredSpindleMarker({ marker: m, side })}
                    onPointerLeave={() => setHoveredSpindleMarker(null)}
                  >
                    <rect
                      x={p.sx - 3.3}
                      y={p.sy - 3.3}
                      width={6.6}
                      height={6.6}
                      rx={1}
                      transform={`rotate(45 ${p.sx} ${p.sy})`}
                      fill="#04070d"
                      stroke={m.color}
                      strokeWidth={1.9}
                    />
                  </g>
                );
              });
            })}

            {/* Punkty równoleżników WZGLĘDEM POWIERZCHNI (pełne kółka z kreską prostopadłą do łuku) */}
            {spindleParallels.surfaceMarkers.map((m) => {
              const sides: Array<-1 | 1> = m.xAbs > 1e-4 ? [-1, 1] : [1];
              return sides.map((side) => {
                const p = worldToScreen(side * m.xAbs, m.y);
                const nxScreen = side * m.nxOut;
                const nyScreen = -m.nyOut;
                return (
                  <g
                    key={`pt-surf-${m.id}-${side}`}
                    className="cursor-pointer"
                    onPointerEnter={() => setHoveredSpindleMarker({ marker: m, side })}
                    onPointerLeave={() => setHoveredSpindleMarker(null)}
                  >
                    <line
                      x1={p.sx - nxScreen * 6}
                      y1={p.sy - nyScreen * 6}
                      x2={p.sx + nxScreen * 6}
                      y2={p.sy + nyScreen * 6}
                      stroke={m.color}
                      strokeWidth={1.8}
                    />
                    <circle
                      cx={p.sx}
                      cy={p.sy}
                      r={m.group === 'wheeler' ? 3.2 : 3.9}
                      fill={m.color}
                      stroke="#04070d"
                      strokeWidth={1.3}
                    />
                  </g>
                );
              });
            })}

            {/* Niekolizyjne etykiety pod wklęsłym łukiem (prawa strona: po powierzchni, lewa: z mapy) */}
            {visibleSpindleLabels.map((lbl) => (
              <g key={lbl.key} style={{ pointerEvents: 'none' }}>
                <line
                  x1={lbl.ax}
                  y1={lbl.ay}
                  x2={lbl.tx}
                  y2={lbl.ty - 5}
                  stroke={lbl.color}
                  strokeWidth={0.9}
                  opacity={0.5}
                />
                <text
                  x={lbl.tx}
                  y={lbl.ty}
                  textAnchor={lbl.anchor}
                  fontSize={9.8}
                  fontWeight={700}
                  fill={lbl.color}
                >
                  {lbl.text}
                </text>
              </g>
            ))}
          </g>
        )}

        {/* Czyste znaczniki potęg φ na osi (pod osią) */}
        {state.showPhiScale &&
          PHI_AXIS_MARKERS.map((m) =>
            [m.x, -m.x].map((wx, idx) => {
              const p = worldToScreen(wx, 0);
              return (
                <g key={`${m.id}-${idx}`}>
                  <line x1={p.sx} y1={p.sy + 3} x2={p.sx} y2={p.sy + 11} stroke={m.color} strokeWidth={1.5} opacity={0.9} />
                  <circle cx={p.sx} cy={p.sy + 11} r={2.2} fill={m.color} opacity={0.9} />
                </g>
              );
            }),
          )}

        {/* Etykiety geograficzne (nad osią, bez nakładania) */}
        {visibleDiskLabels.map((lbl, idx) => (
          <text
            key={`disk-lbl-${idx}`}
            x={lbl.sx}
            y={axisOrigin.sy - 11}
            textAnchor="middle"
            fontSize={10}
            fontWeight={600}
            fill={lbl.color}
            style={{ pointerEvents: 'none' }}
          >
            {lbl.label}
          </text>
        ))}

        {/* Etykiety potęg φ (pod osią, bez nakładania) */}
        {visiblePhiLabels.map((lbl, idx) => (
          <text
            key={`phi-lbl-${idx}`}
            x={lbl.sx}
            y={axisOrigin.sy + 24}
            textAnchor="middle"
            fontSize={10}
            fontWeight={700}
            fill={lbl.color}
            style={{ pointerEvents: 'none' }}
          >
            {lbl.label}
          </text>
        ))}

        {/* Opcjonalne elipsy horyzontów Kerra (domyślnie ukryte) */}
        {innerHorizon && (
          <ellipse
            cx={axisOrigin.sx}
            cy={axisOrigin.sy}
            rx={innerHorizon.A * pxPerUnit}
            ry={innerHorizon.b * pxPerUnit}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={1.2}
            strokeDasharray="6 4"
            opacity={0.72}
            style={{ pointerEvents: 'none' }}
          />
        )}
        {outerHorizon && (
          <ellipse
            cx={axisOrigin.sx}
            cy={axisOrigin.sy}
            rx={outerHorizon.A * pxPerUnit}
            ry={outerHorizon.b * pxPerUnit}
            fill="none"
            stroke="#38bdf8"
            strokeWidth={1.15}
            strokeDasharray="6 4"
            opacity={0.62}
            style={{ pointerEvents: 'none' }}
          />
        )}

        {/* Okręgi przekroju torusów */}
        {orderedCircles.map((circle) => {
          const isSelected = circle.id === selectedCircleId;
          const sides: Array<1 | -1> = circle.xc > 1e-4 ? [-1, 1] : [1];
          const rPx = circle.r * pxPerUnit;

          return (
            <g key={circle.id}>
              {sides.map((side) => {
                const center = worldToScreen(side * circle.xc, circle.yc);
                const topHandle = worldToScreen(side * circle.xc, circle.yc + circle.r);

                return (
                  <g key={`${circle.id}-${side}`}>
                    <circle
                      cx={center.sx}
                      cy={center.sy}
                      r={Math.max(4, rPx)}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      className="cursor-move"
                      onPointerDown={(e) => handleCirclePointerDown(e, circle, side)}
                    />
                    <circle
                      cx={center.sx}
                      cy={center.sy}
                      r={Math.max(2, rPx)}
                      fill={isSelected ? `${circle.color}12` : 'none'}
                      stroke={isSelected ? '#ffffff' : circle.wireColor}
                      strokeWidth={isSelected ? 2.4 : 1.55}
                      opacity={isSelected ? 1 : 0.88}
                      style={{ pointerEvents: 'none' }}
                    />
                    <circle
                      cx={center.sx}
                      cy={center.sy}
                      r={isSelected ? 4.8 : 3.1}
                      fill={isSelected ? '#ffffff' : circle.wireColor}
                      stroke="#04070d"
                      strokeWidth={1.2}
                      className="cursor-move"
                      onPointerDown={(e) => handleCirclePointerDown(e, circle, side)}
                    />
                    {isSelected && (
                      <g>
                        <line
                          x1={center.sx}
                          y1={center.sy}
                          x2={topHandle.sx}
                          y2={topHandle.sy}
                          stroke="#fbbf24"
                          strokeWidth={1.2}
                          strokeDasharray="3 3"
                          style={{ pointerEvents: 'none' }}
                        />
                        <circle
                          cx={topHandle.sx}
                          cy={topHandle.sy}
                          r={6.5}
                          fill="#fbbf24"
                          stroke="#04070d"
                          strokeWidth={1.8}
                          className="cursor-ns-resize"
                          onPointerDown={(e) => handleResizePointerDown(e, circle, side)}
                        />
                      </g>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* Wskaźnik aktywnego przyciągania magnetycznego */}
        {snapGuide && (() => {
          const sp = worldToScreen(snapGuide.x, snapGuide.y);
          return (
            <g style={{ pointerEvents: 'none' }}>
              <circle cx={sp.sx} cy={sp.sy} r={8} fill="none" stroke={snapGuide.color} strokeWidth={1.8} />
              <circle cx={sp.sx} cy={sp.sy} r={3} fill={snapGuide.color} />
              <rect
                x={sp.sx + 10}
                y={sp.sy - 24}
                width={Math.max(96, snapGuide.label.length * 6.5 + 14)}
                height={20}
                rx={6}
                fill="rgba(2, 6, 23, 0.92)"
                stroke={snapGuide.color}
                strokeWidth={1}
              />
              <text x={sp.sx + 17} y={sp.sy - 11} fontSize={10.5} fontWeight={700} fill={snapGuide.color}>
                {snapGuide.label}
              </text>
            </g>
          );
        })()}

        {/* Miarka od punktu do punktu */}
        {measureMode && measurePts.length >= 1 && (() => {
          const p1 = worldToScreen(measurePts[0].x, measurePts[0].y);
          const p2World = measurePts[1] ?? (hoverWorld ? snapMeasurePoint(hoverWorld) : measurePts[0]);
          const p2 = worldToScreen(p2World.x, p2World.y);
          const distR = Math.hypot(p2World.x - measurePts[0].x, p2World.y - measurePts[0].y);
          const distKm = distR * DISK_RADIUS_KM;
          const midX = (p1.sx + p2.sx) / 2;
          const midY = (p1.sy + p2.sy) / 2;
          const label = `${formatPl(distR, 4)} R · ${Math.round(distKm).toLocaleString('pl-PL')} km · ${formatPl(distR / PHI, 3)} φ`;
          return (
            <g style={{ pointerEvents: 'none' }}>
              <line x1={p1.sx} y1={p1.sy} x2={p2.sx} y2={p2.sy} stroke="#34d399" strokeWidth={2} strokeDasharray="5 3" />
              <circle cx={p1.sx} cy={p1.sy} r={4.5} fill="#34d399" />
              <circle cx={p2.sx} cy={p2.sy} r={4.5} fill="#34d399" />
              {distR > 1e-4 && (
                <g>
                  <rect
                    x={midX - 108}
                    y={midY - 26}
                    width={216}
                    height={22}
                    rx={6}
                    fill="rgba(2, 6, 23, 0.94)"
                    stroke="#34d399"
                    strokeWidth={1}
                  />
                  <text x={midX} y={midY - 12} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#a7f3d0">
                    {label}
                  </text>
                </g>
              )}
            </g>
          );
        })()}
      </svg>

      {/* DOLNY LEKKI INSPEKTOR WYBRANEGO OKRĘGU LUB SKRÓCONA LEGENDA */}
      <div className="absolute bottom-2 left-2 right-12 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {selectedCircle && selectedMetrics ? (
          <div
            data-testid="selected-circle-inspector"
            className="pointer-events-auto flex flex-wrap items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-950/92 border border-slate-800/95 backdrop-blur-md shadow-2xl text-[11px]"
          >
            <div className="flex items-center gap-2 pr-2 border-r border-slate-800">
              <span
                className="w-3 h-3 rounded-full shrink-0 border border-white/40"
                style={{ backgroundColor: selectedCircle.wireColor }}
              />
              <div>
                <div className="font-bold text-white leading-tight">{selectedCircle.name}</div>
                <div className="text-[10px] text-slate-400">{selectedMetrics.kindLabelPl}</div>
              </div>
            </div>

            <label className="flex items-center gap-1 text-slate-300">
              <span className="text-slate-400 font-semibold">r</span>
              <input
                type="number"
                step={0.01}
                value={Number(selectedCircle.r.toFixed(4))}
                onChange={(e) => handleNumericEdit('r', e.target.value)}
                className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-200 font-mono text-[11px] focus:outline-none focus:border-amber-400"
              />
            </label>
            <div className="text-slate-200 font-mono">
              <span className="text-slate-400 mr-1">Ø = 2r:</span>
              <strong className="text-emerald-300">{formatPl(selectedMetrics.diameter, 4)}</strong>
              <span className="text-slate-400 ml-1">
                ({Math.round(selectedMetrics.diameterKm).toLocaleString('pl-PL')} km)
              </span>
            </div>
            <label className="flex items-center gap-1 text-slate-300">
              <span className="text-slate-400 font-semibold">X</span>
              <input
                type="number"
                step={0.01}
                value={Number(selectedCircle.xc.toFixed(4))}
                onChange={(e) => handleNumericEdit('xc', e.target.value)}
                className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-sky-200 font-mono text-[11px] focus:outline-none focus:border-sky-400"
              />
            </label>
            <label className="flex items-center gap-1 text-slate-300">
              <span className="text-slate-400 font-semibold">Y</span>
              <input
                type="number"
                step={0.01}
                value={Number(selectedCircle.yc.toFixed(4))}
                onChange={(e) => handleNumericEdit('yc', e.target.value)}
                className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-sky-200 font-mono text-[11px] focus:outline-none focus:border-sky-400"
              />
            </label>
            {selectedMetrics.pinchY !== null && (
              <div className="text-slate-300 font-mono pl-2 border-l border-slate-800">
                <span className="text-slate-400">Wrzeciono: </span>
                <strong className="text-purple-200">{formatPl(selectedMetrics.spindleWidth ?? 0, 3)}</strong>
                <span className="text-slate-500 mx-1">·</span>
                <span className="text-slate-400">Biegun Y: </span>
                <strong className="text-teal-200">{formatPl(selectedMetrics.pinchY, 3)}</strong>
              </div>
            )}
          </div>
        ) : hoveredSpindleMarker ? (
          <div className="pointer-events-auto flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 rounded-xl bg-slate-950/92 border border-purple-400/50 backdrop-blur-md text-[11px] text-slate-200">
            <span className="font-bold" style={{ color: hoveredSpindleMarker.marker.color }}>
              {hoveredSpindleMarker.marker.fullLabel} ({hoveredSpindleMarker.marker.mapping === 'surface' ? 'po powierzchni' : 'rzut z mapy'})
            </span>
            <span className="font-mono text-slate-300">
              |X| = {formatPl(hoveredSpindleMarker.marker.xAbs, 4)} · Y = {formatPl(hoveredSpindleMarker.marker.y, 4)}
            </span>
            <span className="font-mono text-amber-200">
              Łuk od bieguna: {Math.round(hoveredSpindleMarker.marker.surfaceKm).toLocaleString('pl-PL')} km · Promień w poziomie: {Math.round(hoveredSpindleMarker.marker.mapKm).toLocaleString('pl-PL')} km
            </span>
            <span className="font-mono text-cyan-200">
              Nachylenie łuku: {formatPl(hoveredSpindleMarker.marker.slopeDeg, 2)}° · Obwód: {Math.round(hoveredSpindleMarker.marker.ringCircumferenceKm).toLocaleString('pl-PL')} km
            </span>
          </div>
        ) : (
          <div className="pointer-events-auto flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-xl bg-slate-950/85 border border-slate-800/80 backdrop-blur-md text-[11px] text-slate-300">
            <span className="flex items-center gap-1.5 font-semibold text-amber-200">
              <Compass className="w-3.5 h-3.5" />
              {state.diskShapeMode === 'flat'
                ? 'Dysk płaski: R = 1 (20 015 km) · Ø = 2 (40 030 km)'
                : 'Wklęsły łuk wrzeciona (obrócony o 90°): pełne kółko = po powierzchni · pusty romb = rzut z płaskiej mapy |X|'}
            </span>
          </div>
        )}

        {hoverWorld && (
          <div className="pointer-events-none hidden md:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-950/80 border border-slate-800/80 font-mono text-[10px] text-slate-400">
            <Sparkles className="w-3 h-3 text-purple-300" />
            <span>X: {formatPl(hoverWorld.x, 3)}</span>
            <span>Y: {formatPl(hoverWorld.y, 3)}</span>
            <span className="text-slate-500">
              ({Math.round(Math.abs(hoverWorld.x) * DISK_RADIUS_KM).toLocaleString('pl-PL')} km)
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
