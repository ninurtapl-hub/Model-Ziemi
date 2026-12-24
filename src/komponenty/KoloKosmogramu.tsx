import React, { useEffect, useRef, useState, useCallback, useMemo, useId } from 'react';
import { CelestialPosition, HouseCusp, ActiveAspect } from '../typy/astrologia';
import { ZODIAC_SIGNS, calculateTopocentricMoonAppearance } from '../narzedzia/rachubaKosmogramu';
import { Sparkles, Compass, Crosshair, ZoomIn, ZoomOut } from 'lucide-react';
import {
  AstroGlyph,
  drawVertexCross2D,
  drawAntiVertexCross2D,
  drawExtendedAxisTipAndTail2D,
  drawFortunaGlyph2D,
  drawSpiritGlyph2D,
  drawPriapusGlyph2D,
  drawHermeticLotGlyph2D,
} from './ZnakAstrologiczny';
import { useAutostartPrefs, updateAutostartPrefs } from '../narzedzia/preferencjeAutostartu';
import { AutostartCornerPin } from './GornyPasekNawigacji';
import {
  CONNECTABLE_POINTS,
  CUSTOM_CHORD_GROUPS,
  CustomGeometryStorageState,
  computeCustomWheelGeometry,
  formatZodiacLonDeg,
  getConnectablePointMeta,
  loadCustomGeometryState,
  resolveConnectablePointLon,
  saveCustomGeometryState,
} from '../narzedzia/wlasnaGeometriaKola';

const STANDARD_CHART_IDS = new Set([
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
  'Chiron',
  'Node',
  'Vertex',
]);

const LOGICAL_SIZE = 910;
const WHEEL_CENTER = LOGICAL_SIZE / 2;

const HERMETIC_LOT_DEFS = CONNECTABLE_POINTS.filter((p) => p.category === 'hermetic_lots');

const HERMETIC_MAJOR_ASPECTS = [
  { name: 'Sekstyl', angle: 60, color: '#38bdf8', orb: 6 },
  { name: 'Kwadratura', angle: 90, color: '#f43f5e', orb: 6 },
  { name: 'Trygon', angle: 120, color: '#34d399', orb: 6 },
  { name: 'Kwinkunks', angle: 150, color: '#a78bfa', orb: 4 },
  { name: 'Opozycja', angle: 180, color: '#fb7185', orb: 6 },
];

function findHouseForLon(lonDeg: number, cusps: HouseCusp[]): number {
  if (!cusps || cusps.length < 12) return 1;
  const normLon = ((lonDeg % 360) + 360) % 360;
  for (let i = 0; i < 12; i++) {
    const start = cusps[i].lon;
    const end = cusps[(i + 1) % 12].lon;
    const span = ((end - start) % 360 + 360) % 360;
    const rel = ((normLon - start) % 360 + 360) % 360;
    if (rel < span) return cusps[i].house;
  }
  return cusps[0]?.house ?? 1;
}

interface CosmicWheelProps {
  positions: CelestialPosition[];
  cusps: HouseCusp[];
  aspects: ActiveAspect[];
  selectedPlanetId: string | null;
  onSelectPlanet: (id: string | null) => void;
  activePatternName?: string;
  wheelOrientation?: 'ascendant' | 'natural';
  onWheelOrientationChange?: (mode: 'ascendant' | 'natural') => void;
  wheelRotationOffset?: number;
  onWheelRotationChange?: (offset: number) => void;
  currentDate?: Date;
  lat?: number;
  lon?: number;
  cityName?: string;
  showAxes?: boolean;
  onToggleAxes?: (next?: boolean) => void;
  showCrossedChords?: boolean;
  onToggleCrossedChords?: (next?: boolean) => void;
  showHermeticLots?: boolean;
  onToggleHermeticLots?: (next?: boolean) => void;
  customGeometry?: CustomGeometryStorageState;
  onUpdateCustomGeometry?: (
    updater: (prev: CustomGeometryStorageState) => CustomGeometryStorageState
  ) => void;
  alwaysConnectMode?: boolean;
  pendingConnectFromId?: string | null;
  onPendingConnectFromIdChange?: (id: string | null) => void;
  compactMode?: boolean;
  chartSlotId?: 1 | 2 | 3 | 4;
  isActiveSlot?: boolean;
  onActivateSlot?: () => void;
  slotLabelSummary?: string;
}

function buildSyntheticPosition(
  id: string,
  name: string,
  symbol: string,
  lonDeg: number,
  color: string,
  house: number,
  category: CelestialPosition['category'] = 'axis'
): CelestialPosition {
  const norm = ((lonDeg % 360) + 360) % 360;
  const signIdx = Math.floor(norm / 30);
  const inSign = norm - signIdx * 30;
  const deg = Math.floor(inSign);
  const minFloat = (inSign - deg) * 60;
  const min = Math.floor(minFloat);
  const sec = Math.floor((minFloat - min) * 60);
  const sign = ZODIAC_SIGNS[signIdx] || ZODIAC_SIGNS[0];
  return {
    id,
    name,
    symbol,
    color,
    category,
    lon: norm,
    rawLon: norm,
    eclLat: 0,
    offset: 0,
    isRetro: false,
    signIndex: signIdx,
    sign,
    degInSign: deg,
    minInSign: min,
    secInSign: sec,
    formattedText: `${deg}° ${sign.symbol} ${min}'`,
    house,
    ra: norm,
    dec: 0,
  };
}

export const CosmicWheel: React.FC<CosmicWheelProps> = ({
  positions,
  cusps,
  aspects,
  selectedPlanetId,
  onSelectPlanet,
  activePatternName,
  wheelOrientation: propsOrientation,
  onWheelOrientationChange,
  wheelRotationOffset: propsRotationOffset,
  onWheelRotationChange,
  currentDate,
  lat,
  lon,
  cityName,
  showAxes: propsShowAxes,
  onToggleAxes,
  showCrossedChords: propsShowCrossedChords,
  onToggleCrossedChords,
  showHermeticLots: propsShowHermeticLots,
  onToggleHermeticLots,
  customGeometry: propsCustomGeometry,
  onUpdateCustomGeometry,
  alwaysConnectMode = false,
  pendingConnectFromId,
  onPendingConnectFromIdChange,
  compactMode = false,
  chartSlotId,
  isActiveSlot = false,
  onActivateSlot,
  slotLabelSummary,
}) => {
  const rawUid = useId().replace(/:/g, '');
  const moonGradId = `moonLitGrad_${rawUid}`;
  const moonMaskId = `moonTopocentricMask_${rawUid}`;
  const moonClipId = `moonSphereClip_${rawUid}`;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredPlanet, setHoveredPlanet] = useState<CelestialPosition | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);

  const [internalOrientation, setInternalOrientation] = useState<'ascendant' | 'natural'>(
    'ascendant'
  );
  const wheelOrientation = propsOrientation ?? internalOrientation;
  const setWheelOrientation = onWheelOrientationChange ?? setInternalOrientation;

  const [internalRotation, setInternalRotation] = useState<number>(0);
  const wheelRotationOffset = propsRotationOffset ?? internalRotation;
  const setWheelRotationOffset = onWheelRotationChange ?? setInternalRotation;

  // Włącznik głównych osi kosmogramu (AC-DC, MC-IC, VX-AVX, Węzły, Lilith-Selena) — zsynchronizowany z 3D
  const [internalShowAxes, setInternalShowAxes] = useState<boolean>(true);
  const showAxes = propsShowAxes ?? internalShowAxes;
  const handleToggleAxes = useCallback(
    (next?: boolean) => {
      if (onToggleAxes) {
        onToggleAxes(next);
      } else {
        setInternalShowAxes((v) => (typeof next === 'boolean' ? next : !v));
      }
    },
    [onToggleAxes]
  );

  // Włącznik skrzyżowanych osi i cięciw Fortuny (⊗) oraz Punktu Ducha (⦶) — zsynchronizowany w 2D i 3D
  const [internalShowCrossedChords, setInternalShowCrossedChords] = useState<boolean>(false);
  const showCrossedChords = propsShowCrossedChords ?? internalShowCrossedChords;
  const handleToggleCrossedChords = useCallback(
    (next?: boolean) => {
      if (onToggleCrossedChords) {
        onToggleCrossedChords(next);
      } else {
        setInternalShowCrossedChords((v) => (typeof next === 'boolean' ? next : !v));
      }
    },
    [onToggleCrossedChords]
  );

  // Włącznik 5 Punktów Hermetycznych Paulusa (Er, Zw, Kn, Od, Nm) na tarczy 2D — domyślnie wyłączone na autostarcie
  const autostartPrefs = useAutostartPrefs();
  const [internalShowHermeticLots, setInternalShowHermeticLots] = useState<boolean>(
    () => autostartPrefs.showHermeticLots
  );
  const showHermeticLots = propsShowHermeticLots ?? internalShowHermeticLots;
  const handleToggleHermeticLots = useCallback(
    (next?: boolean) => {
      if (onToggleHermeticLots) {
        onToggleHermeticLots(next);
      } else {
        setInternalShowHermeticLots((v) => (typeof next === 'boolean' ? next : !v));
      }
    },
    [onToggleHermeticLots]
  );

  const hermeticClickTimerRef = useRef<number | null>(null);
  const handleHermeticButtonClick = useCallback(() => {
    if (hermeticClickTimerRef.current !== null) {
      window.clearTimeout(hermeticClickTimerRef.current);
      hermeticClickTimerRef.current = null;
      const nextAuto = !autostartPrefs.showHermeticLots;
      handleToggleHermeticLots(nextAuto);
      updateAutostartPrefs(
        (prev) => ({ ...prev, showHermeticLots: nextAuto }),
        { label: 'Punkty Hermetyczne na tarczy 2D', enabled: nextAuto }
      );
      return;
    }
    hermeticClickTimerRef.current = window.setTimeout(() => {
      hermeticClickTimerRef.current = null;
      handleToggleHermeticLots();
    }, 220);
  }, [autostartPrefs.showHermeticLots, handleToggleHermeticLots]);

  // Włącznik aspektów rysowanych wewnątrz kosmogramu (domyślnie wyłączone)
  const [showAspects, setShowAspects] = useState<boolean>(false);

  // Stan kreatora własnych połączeń punktów i geometrii
  const [internalCustomGeo, setInternalCustomGeo] = useState<CustomGeometryStorageState>(() =>
    loadCustomGeometryState()
  );
  const customGeo = propsCustomGeometry ?? internalCustomGeo;
  const updateCustomGeo = useCallback(
    (updater: (prev: CustomGeometryStorageState) => CustomGeometryStorageState) => {
      if (onUpdateCustomGeometry) {
        onUpdateCustomGeometry(updater);
      } else {
        setInternalCustomGeo((prev) => {
          const next = updater(prev);
          saveCustomGeometryState(next);
          return next;
        });
      }
    },
    [onUpdateCustomGeometry]
  );

  const connectMode = alwaysConnectMode;
  const [internalPendingFromId, setInternalPendingFromId] = useState<string | null>(null);
  const pendingFromId = onPendingConnectFromIdChange
    ? (pendingConnectFromId ?? null)
    : internalPendingFromId;
  const setPendingFromId = onPendingConnectFromIdChange ?? setInternalPendingFromId;
  const [pointerCanvasPos, setPointerCanvasPos] = useState<{ x: number; y: number } | null>(null);

  const isDraggingRef = useRef(false);
  const isPanningRef = useRef(false);
  const startDragAngleRef = useRef(0);
  const startRotationRef = useRef(0);
  const startPanPointRef = useRef<{ rawX: number; rawY: number; panX: number; panY: number }>({
    rawX: 0,
    rawY: 0,
    panX: 0,
    panY: 0,
  });
  const dragMovedRef = useRef(false);

  // Wektorowe powiększenie (zoom rolką myszy oraz przyciskami) i przesuwanie widoku tarczy 2D
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const zoomStateRef = useRef<{ zoom: number; panX: number; panY: number }>({
    zoom: 1,
    panX: 0,
    panY: 0,
  });
  zoomStateRef.current = { zoom: zoomLevel, panX: panOffset.x, panY: panOffset.y };

  const clampPan = useCallback((px: number, py: number, z: number) => {
    if (z <= 1.01) return { x: 0, y: 0 };
    const maxPan = (z - 1) * 395;
    return {
      x: Math.max(-maxPan, Math.min(maxPan, px)),
      y: Math.max(-maxPan, Math.min(maxPan, py)),
    };
  }, []);

  const applyZoomAtPoint = useCallback(
    (nextZoomRaw: number, focusRawX = WHEEL_CENTER, focusRawY = WHEEL_CENTER) => {
      const nextZoom = Math.max(1, Math.min(4.5, Math.round(nextZoomRaw * 100) / 100));
      const { zoom: curZoom, panX: curPanX, panY: curPanY } = zoomStateRef.current;
      if (nextZoom <= 1.01) {
        if (curZoom === 1 && curPanX === 0 && curPanY === 0) return;
        zoomStateRef.current = { zoom: 1, panX: 0, panY: 0 };
        setZoomLevel(1);
        setPanOffset({ x: 0, y: 0 });
        return;
      }
      if (Math.abs(nextZoom - curZoom) < 0.001) return;
      const lx = (focusRawX - WHEEL_CENTER - curPanX) / curZoom + WHEEL_CENTER;
      const ly = (focusRawY - WHEEL_CENTER - curPanY) / curZoom + WHEEL_CENTER;
      const unclampedX = focusRawX - WHEEL_CENTER - (lx - WHEEL_CENTER) * nextZoom;
      const unclampedY = focusRawY - WHEEL_CENTER - (ly - WHEEL_CENTER) * nextZoom;
      const clamped = clampPan(unclampedX, unclampedY, nextZoom);
      zoomStateRef.current = { zoom: nextZoom, panX: clamped.x, panY: clamped.y };
      setZoomLevel(nextZoom);
      setPanOffset(clamped);
    },
    [clampPan]
  );

  // Obsługa rolki myszy (zoom bezpośrednio w punkt pod kursorem)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = canvas.getBoundingClientRect();
      const fitSide = Math.max(1, Math.min(rect.width, rect.height));
      const rawX = WHEEL_CENTER + (e.clientX - rect.left - rect.width * 0.5) * (LOGICAL_SIZE / fitSide);
      const rawY = WHEEL_CENTER + (e.clientY - rect.top - rect.height * 0.5) * (LOGICAL_SIZE / fitSide);
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      applyZoomAtPoint(zoomStateRef.current.zoom * factor, rawX, rawY);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [applyZoomAtPoint]);

  const planetHitboxes = useRef<
    { id: string; x: number; y: number; r: number; pos: CelestialPosition }[]
  >([]);
  const [wheelSizePx, setWheelSizePx] = useState<number>(340);
  const [canvasViewportPx, setCanvasViewportPx] = useState<{ w: number; h: number }>({
    w: 340,
    h: 340,
  });

  const [visibilityRedrawTick, setVisibilityRedrawTick] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let wasHidden = false;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w <= 0 || h <= 0) {
        wasHidden = true;
        return;
      }
      const recoveredFromHidden = wasHidden;
      wasHidden = false;
      const pad = compactMode ? 8 : w < 1024 ? 12 : 24;
      const vw = Math.max(130, Math.floor(w - pad));
      const vh = Math.max(130, Math.floor(h - pad));
      const nextFit = Math.max(130, Math.floor(Math.min(vw, vh, 1100)));
      setWheelSizePx((prev) => (Math.abs(prev - nextFit) < 1 ? prev : nextFit));
      setCanvasViewportPx((prev) =>
        Math.abs(prev.w - vw) < 1 && Math.abs(prev.h - vh) < 1 ? prev : { w: vw, h: vh }
      );
      if (recoveredFromHidden) {
        setVisibilityRedrawTick((n) => n + 1);
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [compactMode]);

  // Wyliczenie geometrii własnych cięciw, oczek przecięć, osi symetrii i mostków
  const computedCustomGeo = useMemo(
    () =>
      computeCustomWheelGeometry(
        customGeo.chords,
        customGeo.visibleGroups,
        positions
      ),
    [customGeo.chords, customGeo.visibleGroups, positions]
  );

  // Obsługa kliknięcia punktu w trybie łączenia (zarówno z koła 2D, jak i z przycisków szybkiego wyboru)
  const handleConnectPointClick = useCallback(
    (pointId: string) => {
      if (!pendingFromId) {
        setPendingFromId(pointId);
        return;
      }
      if (pendingFromId === pointId) {
        setPendingFromId(null);
        return;
      }
      const fromId = pendingFromId;
      const toId = pointId;

      updateCustomGeo((prev) => {
        const group = prev.activeGroup;
        const existingIdx = prev.chords.findIndex(
          (c) =>
            c.groupId === group &&
            ((c.fromId === fromId && c.toId === toId) ||
              (c.fromId === toId && c.toId === fromId))
        );
        let nextChords = [...prev.chords];
        if (existingIdx >= 0) {
          nextChords.splice(existingIdx, 1);
        } else {
          nextChords.push({
            id: `${group}_${fromId}_${toId}_${Date.now()}`,
            fromId,
            toId,
            groupId: group,
          });
        }
        return {
          ...prev,
          chords: nextChords,
          visibleGroups: {
            ...prev.visibleGroups,
            [group]: true,
          },
        };
      });

      if (customGeo.chainMode) {
        setPendingFromId(toId);
      } else {
        setPendingFromId(null);
      }
    },
    [pendingFromId, customGeo.chainMode, updateCustomGeo, setPendingFromId]
  );

  // Dosłowny wygląd tarczy Księżyca (faza + dokładny kąt nachylenia rogalika/kwadry dla pozycji GPS obserwatora)
  const lunarPhaseInfo = useMemo(() => {
    const refDate = currentDate ?? new Date();
    const obsLat = Number.isFinite(lat) ? (lat as number) : 52.2297;
    const obsLon = Number.isFinite(lon) ? (lon as number) : 21.0122;
    const topo = calculateTopocentricMoonAppearance(refDate, obsLat, obsLon);

    const R = 18;
    const cx = 22;
    const cy = 22;
    const illumFrac = topo.illumFraction;
    const rx = R * Math.abs(2 * illumFrac - 1);

    let litPath = '';
    if (illumFrac > 0.997) {
      litPath = `M ${cx} ${cy - R} A ${R} ${R} 0 1 1 ${cx} ${cy + R} A ${R} ${R} 0 1 1 ${cx} ${cy - R} Z`;
    } else if (illumFrac > 0.003) {
      if (Math.abs(illumFrac - 0.5) < 0.004) {
        litPath = `M ${cx} ${cy - R} A ${R} ${R} 0 0 1 ${cx} ${cy + R} L ${cx} ${cy - R} Z`;
      } else {
        const sweepTerm = illumFrac > 0.5 ? 1 : 0;
        litPath = `M ${cx} ${cy - R} A ${R} ${R} 0 0 1 ${cx} ${cy + R} A ${Math.max(0.05, rx).toFixed(2)} ${R} 0 0 ${sweepTerm} ${cx} ${cy - R} Z`;
      }
    }

    const gradOffsetFactor =
      illumFrac > 0.5
        ? Math.sqrt(Math.max(0, 1 - Math.pow(2 * illumFrac - 1, 2)))
        : 1;
    const gradCxPct = 50 + 22 * gradOffsetFactor;

    return {
      phaseDeg: topo.phaseLonDeg,
      illumPct: topo.illumPercent,
      phaseName: topo.phaseName,
      litPath,
      gradCxPct,
      limbScreenDeg: topo.limbScreenDeg,
      northUpDeg: topo.northUpDeg,
      altitudeDeg: topo.altitudeDeg,
      azimuthDeg: topo.azimuthDeg,
    };
  }, [currentDate, lat, lon]);

  const renderChart = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const cssW = Math.max(wheelSizePx, canvasViewportPx.w);
    const cssH = Math.max(wheelSizePx, canvasViewportPx.h);
    const baseCssScale = wheelSizePx / LOGICAL_SIZE;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const effScale = baseCssScale * dpr * zoomLevel;
    const centerCssX = cssW * 0.5 + panOffset.x * baseCssScale;
    const centerCssY = cssH * 0.5 + panOffset.y * baseCssScale;
    const tx = centerCssX * dpr - WHEEL_CENTER * effScale;
    const ty = centerCssY * dpr - WHEEL_CENTER * effScale;
    ctx.setTransform(effScale, 0, 0, effScale, tx, ty);

    const cx = WHEEL_CENTER;
    const cy = WHEEL_CENTER;

    const rOuter = 318;
    const rZodiacIn = 274;
    const rTickIn = 258;
    const rHouseOut = 150;
    const rHouseIn = 112;
    const rAspectHub = 112;

    const ascLon = positions.find((p) => p.id === 'Asc')?.lon || 0;
    const rotRad = (wheelRotationOffset * Math.PI) / 180;
    const getAng = (lonVal: number) => {
      if (wheelOrientation === 'natural') {
        return ((270 - lonVal) * Math.PI) / 180 - rotRad;
      }
      return ((180 - (lonVal - ascLon)) * Math.PI) / 180 - rotRad;
    };

    // 1. Tło tarczy i miękka poświata
    const gradBg = ctx.createRadialGradient(cx, cy, 28, cx, cy, rOuter + 28);
    gradBg.addColorStop(0, '#0a0f1d');
    gradBg.addColorStop(0.72, '#070b14');
    gradBg.addColorStop(1, 'rgba(3, 5, 8, 0.94)');
    ctx.fillStyle = gradBg;
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter + 24, 0, 2 * Math.PI);
    ctx.fill();

    // 2. Okręgi Zodiaku
    ctx.beginPath();
    ctx.arc(cx, cy, rOuter, 0, 2 * Math.PI);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, rZodiacIn, 0, 2 * Math.PI);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 3. Pas Zodiaku
    for (let i = 0; i < 12; i++) {
      const sign = ZODIAC_SIGNS[i];
      const startAng = getAng(i * 30);
      const endAng = getAng((i + 1) * 30);
      ctx.beginPath();
      ctx.arc(cx, cy, rOuter, startAng, endAng, true);
      ctx.arc(cx, cy, rZodiacIn, endAng, startAng, false);
      ctx.closePath();

      const elemAlpha = i % 2 === 0 ? '0.14' : '0.07';
      ctx.fillStyle = `${sign.elementColor}${Math.round(parseFloat(elemAlpha) * 255)
        .toString(16)
        .padStart(2, '0')}`;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx + rZodiacIn * Math.cos(startAng), cy + rZodiacIn * Math.sin(startAng));
      ctx.lineTo(cx + rOuter * Math.cos(startAng), cy + rOuter * Math.sin(startAng));
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const midAng = getAng(i * 30 + 15);
      const labelR = (rOuter + rZodiacIn) / 2;
      const lx = cx + labelR * Math.cos(midAng);
      const ly = cy + labelR * Math.sin(midAng);

      ctx.save();
      ctx.fillStyle = sign.color;
      ctx.shadowColor = sign.color;
      ctx.shadowBlur = 6;
      ctx.font = '700 15px "Inter", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sign.symbol, lx, ly - 5.5);

      ctx.font = '700 8px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
      ctx.shadowBlur = 0;
      ctx.fillText(sign.short.toUpperCase(), lx, ly + 8.5);
      ctx.restore();
    }

    // 4. Szczegółowa podziałka stopniowa
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rZodiacIn, 0, 2 * Math.PI);
    ctx.arc(cx, cy, rTickIn, 0, 2 * Math.PI, true);
    ctx.closePath();
    ctx.fillStyle = 'rgba(7, 11, 20, 0.92)';
    ctx.fill();

    for (let d = 0; d < 360; d++) {
      const a = getAng(d);
      const isSignBorder = d % 30 === 0;
      const isDecan = d % 10 === 0;
      const isFive = d % 5 === 0;
      const tickLen = isSignBorder ? rZodiacIn - rTickIn : isDecan ? 12.5 : isFive ? 8.8 : 4.6;

      ctx.beginPath();
      ctx.moveTo(cx + rTickIn * Math.cos(a), cy + rTickIn * Math.sin(a));
      ctx.lineTo(cx + (rTickIn + tickLen) * Math.cos(a), cy + (rTickIn + tickLen) * Math.sin(a));
      ctx.strokeStyle = isSignBorder
        ? 'rgba(248, 250, 252, 0.78)'
        : isDecan
        ? 'rgba(241, 245, 249, 0.85)'
        : isFive
        ? 'rgba(203, 213, 225, 0.68)'
        : 'rgba(148, 163, 184, 0.42)';
      ctx.lineWidth = isSignBorder ? 1.35 : isDecan ? 1.2 : isFive ? 0.95 : 0.7;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, rTickIn, 0, 2 * Math.PI);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.restore();

    // 5. Linie szczytów 12 domów (z unikaniem nakładania na sąsiednie osie i etykiety)
    const outerPlacedBoxes: { x: number; y: number; w: number; h: number }[] = [];
    const vxLonForCusp = positions.find((p) => p.id === 'Vertex')?.lon;
    const avxLonForCusp = vxLonForCusp !== undefined ? (vxLonForCusp + 180) % 360 : undefined;

    if (cusps && cusps.length === 12) {
      for (let i = 0; i < 12; i++) {
        const cusp = cusps[i];
        const a = getAng(cusp.lon);
        const isMcIc = i === 9 || i === 3;
        const isAscDsc = i === 0 || i === 6;

        if (!showAxes || (!isMcIc && !isAscDsc)) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(cx + rHouseIn * Math.cos(a), cy + rHouseIn * Math.sin(a));
          ctx.lineTo(cx + rOuter * Math.cos(a), cy + rOuter * Math.sin(a));
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
          ctx.lineWidth = 1.05;
          ctx.stroke();
          ctx.restore();
        }

        if (!isMcIc && !isAscDsc) {
          const degStr = `${cusp.degInSign.toString().padStart(2, '0')}° ${cusp.sign.symbol} ${cusp.minInSign.toString().padStart(2, '0')}'`;
          ctx.save();
          ctx.font = '700 10.2px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const tm = ctx.measureText(degStr);
          const boxW = tm.width + 6;
          const boxH = 14;

          // Odsuń delikatnie kąt etykiety szczytu domu, jeśli pokrywa się z promieniem osi VX lub AVX
          let baseAng = a;
          for (const refAxisLon of [vxLonForCusp, avxLonForCusp]) {
            if (refAxisLon !== undefined) {
              const diff = ((((cusp.lon - refAxisLon) % 360) + 540) % 360) - 180;
              if (Math.abs(diff) < 5.5) {
                const nudgeDeg = diff >= 0 ? 5.8 - diff : -5.8 - diff;
                baseAng = getAng((cusp.lon + nudgeDeg + 360) % 360);
              }
            }
          }

          let chosenX = cx + (rOuter + 16) * Math.cos(baseAng);
          let chosenY = cy + (rOuter + 16) * Math.sin(baseAng);
          const candRadii = [rOuter + 16, rOuter + 30];
          const candAngDelta = [0, -0.055, 0.055];
          outerSearch: for (const rCand of candRadii) {
            for (const dAng of candAngDelta) {
              const cxCand = cx + rCand * Math.cos(baseAng + dAng);
              const cyCand = cy + rCand * Math.sin(baseAng + dAng);
              const collides = outerPlacedBoxes.some(
                (b) =>
                  Math.abs(cxCand - b.x) < (boxW + b.w) * 0.5 + 2 &&
                  Math.abs(cyCand - b.y) < (boxH + b.h) * 0.5 + 2
              );
              if (!collides) {
                chosenX = cxCand;
                chosenY = cyCand;
                break outerSearch;
              }
            }
          }

          outerPlacedBoxes.push({ x: chosenX, y: chosenY, w: boxW, h: boxH });
          ctx.fillStyle = 'rgba(5, 7, 10, 0.94)';
          ctx.fillRect(chosenX - boxW / 2, chosenY - boxH / 2, boxW, boxH);
          ctx.fillStyle = 'rgba(241, 245, 249, 0.96)';
          ctx.fillText(degStr, chosenX, chosenY);
          ctx.restore();
        }
      }
    }

    // 6. Wewnętrzna tarcza domów
    ctx.beginPath();
    ctx.arc(cx, cy, rHouseOut, 0, 2 * Math.PI);
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, rHouseIn, 0, 2 * Math.PI);
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (cusps && cusps.length === 12) {
      for (let i = 0; i < 12; i++) {
        const cusp = cusps[i];
        const nextCusp = cusps[(i + 1) % 12];
        const diff = (nextCusp.lon - cusp.lon + 360) % 360;
        const midLon = (cusp.lon + diff / 2) % 360;
        const midA = getAng(midLon);
        const midR = (rHouseOut + rHouseIn) / 2;
        const isAngular = i === 0 || i === 3 || i === 6 || i === 9;

        const startA = getAng(cusp.lon);
        const endA = getAng(nextCusp.lon);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, rHouseOut, startA, endA, true);
        ctx.arc(cx, cy, rHouseIn, endA, startA, false);
        ctx.closePath();
        ctx.fillStyle = isAngular
          ? 'rgba(30, 41, 59, 0.85)'
          : i % 2 === 0
          ? 'rgba(15, 23, 42, 0.75)'
          : 'rgba(10, 15, 29, 0.75)';
        ctx.fill();
        ctx.restore();

        const nx = cx + midR * Math.cos(midA);
        const ny = cy + midR * Math.sin(midA);
        ctx.save();
        ctx.font = isAngular
          ? '700 12.5px "JetBrains Mono", monospace'
          : '600 11.5px "Inter", sans-serif';
        ctx.fillStyle = isAngular ? '#38bdf8' : 'rgba(226, 232, 240, 0.9)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (isAngular) {
          ctx.shadowBlur = 5;
          ctx.shadowColor = '#38bdf8';
        }
        ctx.fillText((i + 1).toString(), nx, ny);
        ctx.restore();
      }
    }

    // 7. Mandala Aspektów w centrum
    ctx.save();
    const innerGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, rAspectHub);
    innerGrad.addColorStop(0, '#060a14');

    innerGrad.addColorStop(1, '#030509');
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, rAspectHub, 0, 2 * Math.PI);
    ctx.fill();

    if (showAspects) {
      aspects.forEach((it) => {
        if (it.aspect.angle === 0) return;

        const isWheelAspectAngle = it.aspect.type === 'major' || it.aspect.angle === 150;
        if (!isWheelAspectAngle) return;

        const isStandardPair =
          STANDARD_CHART_IDS.has(it.p1.id) && STANDARD_CHART_IDS.has(it.p2.id);

        const isSelected =
          Boolean(selectedPlanetId) &&
          (it.p1.id === selectedPlanetId || it.p2.id === selectedPlanetId);

        if (selectedPlanetId) {
          const otherId = it.p1.id === selectedPlanetId ? it.p2.id : it.p1.id;
          if (!isStandardPair && !(isSelected && STANDARD_CHART_IDS.has(otherId))) return;
        } else {
          if (!isStandardPair) return;
        }

        const p1Ang = getAng(it.p1.lon);
        const p2Ang = getAng(it.p2.lon);

        const x1 = cx + rAspectHub * Math.cos(p1Ang);
        const y1 = cy + rAspectHub * Math.sin(p1Ang);
        const x2 = cx + rAspectHub * Math.cos(p2Ang);
        const y2 = cy + rAspectHub * Math.sin(p2Ang);

        const prec = Math.max(0, 1.0 - it.orbExact / it.aspect.orb);

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);

        if (selectedPlanetId) {
          if (isSelected) {
            ctx.shadowBlur = 6;
            ctx.shadowColor = it.aspect.color;
            ctx.strokeStyle = it.aspect.color;
            ctx.lineWidth = 1.85;
            ctx.globalAlpha = 1.0;
          } else {
            ctx.shadowBlur = 0;
            ctx.strokeStyle = it.aspect.color;
            ctx.lineWidth = 0.95 + prec * 0.3;
            ctx.globalAlpha = 0.32 + prec * 0.12;
          }
        } else {
          ctx.shadowBlur = 0;
          ctx.strokeStyle = it.aspect.color;
          ctx.lineWidth = 1.05 + prec * 0.35;
          ctx.globalAlpha = 0.8 + prec * 0.2;
        }
        ctx.stroke();
      });

      if (selectedPlanetId && selectedPlanetId.startsWith('Lot')) {
        const lotLon = resolveConnectablePointLon(selectedPlanetId, positions);
        if (lotLon !== null) {
          const lotAng = getAng(lotLon);
          const lx = cx + rAspectHub * Math.cos(lotAng);
          const ly = cy + rAspectHub * Math.sin(lotAng);
          positions.forEach((otherPos) => {
            if (!STANDARD_CHART_IDS.has(otherPos.id)) return;
            let diff = Math.abs(lotLon - otherPos.lon) % 360;
            if (diff > 180) diff = 360 - diff;
            for (const asp of HERMETIC_MAJOR_ASPECTS) {
              const orbExact = Math.abs(diff - asp.angle);
              if (orbExact <= asp.orb) {
                const oAng = getAng(otherPos.lon);
                const ox = cx + rAspectHub * Math.cos(oAng);
                const oy = cy + rAspectHub * Math.sin(oAng);
                ctx.beginPath();
                ctx.moveTo(lx, ly);
                ctx.lineTo(ox, oy);
                ctx.shadowBlur = 6;
                ctx.shadowColor = asp.color;
                ctx.strokeStyle = asp.color;
                ctx.lineWidth = 1.75;
                ctx.globalAlpha = 0.95;
                ctx.stroke();
                break;
              }
            }
          });
        }
      }
    }
    ctx.restore();

    // 7B. Przerywane linie biegunowe: Węzły Księżycowe (☊ <-> ☋) oraz Lilith <-> Selena
    const nodePos = positions.find((p) => p.id === 'Node');
    const southNodePos = positions.find((p) => p.id === 'SouthNode');
    const lilithPos = positions.find((p) => p.id === 'Lilith');
    const selenaPos = positions.find((p) => p.id === 'Selena');

    if (showAxes) {
      const rPolarityEnd = rTickIn - 7.5;
      if (nodePos && southNodePos) {
        const aN = getAng(nodePos.lon);
        const aSN = getAng(southNodePos.lon);
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([3, 5]);
        ctx.moveTo(cx + rPolarityEnd * Math.cos(aN), cy + rPolarityEnd * Math.sin(aN));
        ctx.lineTo(cx + rPolarityEnd * Math.cos(aSN), cy + rPolarityEnd * Math.sin(aSN));
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.44)';
        ctx.lineWidth = 1.05;
        ctx.stroke();
        ctx.restore();
      }

      if (lilithPos && selenaPos) {
        const aLil = getAng(lilithPos.lon);
        const aSel = getAng(selenaPos.lon);
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([3, 5]);
        ctx.moveTo(cx + rPolarityEnd * Math.cos(aLil), cy + rPolarityEnd * Math.sin(aLil));
        ctx.lineTo(cx + rPolarityEnd * Math.cos(aSel), cy + rPolarityEnd * Math.sin(aSel));
        ctx.strokeStyle = 'rgba(244, 114, 182, 0.44)';
        ctx.lineWidth = 1.05;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 8. Główne Osie (8A-8C), Skrzyżowane Cięciwy Fortuny i Ducha (8D) oraz Własne Połączenia Punktów (8E)
    const ascPos = positions.find((p) => p.id === 'Asc');
    const mcPos = positions.find((p) => p.id === 'MC');
    const vxAxisPos = positions.find((p) => p.id === 'Vertex');
    const fortAxisPos = positions.find((p) => p.id === 'Fortuna');
    const sunAxisPos = positions.find((p) => p.id === 'Sun');
    const moonAxisPos = positions.find((p) => p.id === 'Moon');

    const hitboxes: { id: string; x: number; y: number; r: number; pos: CelestialPosition }[] = [];

    const rAxisTip = showAxes ? rOuter + 44 : rOuter + 8;

    const drawOuterEndpointBadge = (
      ang: number,
      tagText: string,
      degText: string,
      colorHex: string,
      isHighlighted: boolean,
      glyphMode?: 'vertex' | 'antivertex'
    ): { x: number; y: number } => {
      ctx.save();
      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      const tagW = ctx.measureText(tagText).width;
      const iconExtra = glyphMode ? 14 : 0;
      const topLineW = tagW + iconExtra;

      ctx.font = '700 10.2px "JetBrains Mono", monospace';
      const degW = ctx.measureText(degText).width;
      const boxW = Math.max(topLineW, degW) + 9;
      const boxH = 26;

      const baseR = rAxisTip + (showAxes ? 22 : 18);
      let lx = cx + baseR * Math.cos(ang);
      let ly = cy + baseR * Math.sin(ang);

      const candRadii = [baseR, baseR + 16, baseR + 28];
      const candAngs = [0, -0.08, 0.08, -0.15, 0.15];
      badgeSearch: for (const rCand of candRadii) {
        const clampedR = Math.min(rCand, WHEEL_CENTER - 20);
        for (const dAng of candAngs) {
          const cxCand = cx + clampedR * Math.cos(ang + dAng);
          const cyCand = cy + clampedR * Math.sin(ang + dAng);
          const collides = outerPlacedBoxes.some(
            (b) =>
              Math.abs(cxCand - b.x) < (boxW + b.w) * 0.5 + 3 &&
              Math.abs(cyCand - b.y) < (boxH + b.h) * 0.5 + 3
          );
          if (!collides) {
            lx = cxCand;
            ly = cyCand;
            break badgeSearch;
          }
        }
      }
      outerPlacedBoxes.push({ x: lx, y: ly, w: boxW, h: boxH });

      ctx.fillStyle = isHighlighted ? 'rgba(14, 30, 56, 0.84)' : 'rgba(4, 7, 15, 0.72)';
      ctx.beginPath();
      ctx.roundRect(lx - boxW / 2, ly - boxH / 2, boxW, boxH, 5);
      ctx.fill();

      const topY = ly - 5.8;
      const botY = ly + 6.5;

      if (glyphMode === 'vertex') {
        drawVertexCross2D(ctx, lx - tagW / 2 - 5, topY, 5.4, colorHex, 1.45);
      } else if (glyphMode === 'antivertex') {
        drawAntiVertexCross2D(ctx, lx - tagW / 2 - 5, topY, 5.4, colorHex, 1.45);
      }

      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      ctx.fillStyle = colorHex;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagText, lx + (glyphMode ? 6.5 : 0), topY);

      ctx.font = '700 10.2px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(248, 250, 252, 0.98)';
      ctx.fillText(degText, lx, botY);
      ctx.restore();

      return { x: lx, y: ly };
    };

    const formatSignDeg = (lonDeg: number) => formatZodiacLonDeg(lonDeg);

    // 8A. Oś Horyzontu: AC – DC
    if (ascPos) {
      const dscLon = (ascPos.lon + 180) % 360;
      const dscPos = buildSyntheticPosition('Dsc', 'Descendent (DC)', 'DC', dscLon, '#7dd3fc', 7);
      const isAscSel =
        selectedPlanetId === 'Asc' ||
        hoveredPlanet?.id === 'Asc' ||
        pendingFromId === 'Asc';
      const isDscSel =
        selectedPlanetId === 'Dsc' ||
        hoveredPlanet?.id === 'Dsc' ||
        pendingFromId === 'Dsc';
      const aAsc = getAng(ascPos.lon);
      const aDsc = getAng(dscLon);
      const acColor = isAscSel ? '#7dd3fc' : '#38bdf8';

      if (showAxes) {
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([5, 4]);
        ctx.moveTo(cx + rHouseIn * Math.cos(aDsc), cy + rHouseIn * Math.sin(aDsc));
        ctx.lineTo(cx + rHouseIn * Math.cos(aAsc), cy + rHouseIn * Math.sin(aAsc));
        ctx.strokeStyle = isAscSel ? 'rgba(125, 211, 252, 0.9)' : 'rgba(56, 189, 248, 0.58)';
        ctx.lineWidth = isAscSel ? 1.85 : 1.3;
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(cx + rHouseIn * Math.cos(aDsc), cy + rHouseIn * Math.sin(aDsc));
        ctx.lineTo(cx + rAxisTip * Math.cos(aDsc), cy + rAxisTip * Math.sin(aDsc));
        ctx.moveTo(cx + rHouseIn * Math.cos(aAsc), cy + rHouseIn * Math.sin(aAsc));
        ctx.lineTo(cx + rAxisTip * Math.cos(aAsc), cy + rAxisTip * Math.sin(aAsc));
        ctx.strokeStyle = acColor;
        ctx.lineWidth = isAscSel ? 2.6 : 2.15;
        ctx.shadowBlur = isAscSel ? 8 : 5;
        ctx.shadowColor = '#38bdf8';
        ctx.stroke();
        ctx.restore();

        drawExtendedAxisTipAndTail2D(
          ctx,
          cx + rAxisTip * Math.cos(aAsc),
          cy + rAxisTip * Math.sin(aAsc),
          aAsc,
          cx + rAxisTip * Math.cos(aDsc),
          cy + rAxisTip * Math.sin(aDsc),
          aDsc,
          acColor,
          2.1,
          10.5
        );
      } else {
        // Krótkie znaczniki na zewnętrznej krawędzi Zodiaku gdy długie osie są wyłączone
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx + rOuter * Math.cos(aAsc), cy + rOuter * Math.sin(aAsc));
        ctx.lineTo(cx + (rOuter + 8) * Math.cos(aAsc), cy + (rOuter + 8) * Math.sin(aAsc));
        ctx.moveTo(cx + rOuter * Math.cos(aDsc), cy + rOuter * Math.sin(aDsc));
        ctx.lineTo(cx + (rOuter + 8) * Math.cos(aDsc), cy + (rOuter + 8) * Math.sin(aDsc));
        ctx.strokeStyle = acColor;
        ctx.lineWidth = 2.0;
        ctx.stroke();
        ctx.restore();
      }

      const acHit = drawOuterEndpointBadge(
        aAsc,
        'AC',
        formatSignDeg(ascPos.lon),
        acColor,
        isAscSel
      );
      const dcHit = drawOuterEndpointBadge(
        aDsc,
        'DC',
        formatSignDeg(dscLon),
        '#7dd3fc',
        isDscSel
      );
      hitboxes.push({ id: 'Asc', x: acHit.x, y: acHit.y, r: 18, pos: ascPos });
      hitboxes.push({ id: 'Dsc', x: dcHit.x, y: dcHit.y, r: 18, pos: dscPos });
    }

    // 8B. Oś Południka: MC – IC
    if (mcPos) {
      const icLon = (mcPos.lon + 180) % 360;
      const icPos = buildSyntheticPosition('IC', 'Dołowanie (IC)', 'IC', icLon, '#fde047', 4);
      const isMcSel =
        selectedPlanetId === 'MC' ||
        hoveredPlanet?.id === 'MC' ||
        pendingFromId === 'MC';
      const isIcSel =
        selectedPlanetId === 'IC' ||
        hoveredPlanet?.id === 'IC' ||
        pendingFromId === 'IC';
      const aMc = getAng(mcPos.lon);
      const aIc = getAng(icLon);
      const mcColor = isMcSel ? '#fef08a' : '#facc15';

      if (showAxes) {
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([5, 4]);
        ctx.moveTo(cx + rHouseIn * Math.cos(aIc), cy + rHouseIn * Math.sin(aIc));
        ctx.lineTo(cx + rHouseIn * Math.cos(aMc), cy + rHouseIn * Math.sin(aMc));
        ctx.strokeStyle = isMcSel ? 'rgba(254, 240, 138, 0.9)' : 'rgba(250, 204, 21, 0.58)';
        ctx.lineWidth = isMcSel ? 1.85 : 1.3;
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(cx + rHouseIn * Math.cos(aIc), cy + rHouseIn * Math.sin(aIc));
        ctx.lineTo(cx + rAxisTip * Math.cos(aIc), cy + rAxisTip * Math.sin(aIc));
        ctx.moveTo(cx + rHouseIn * Math.cos(aMc), cy + rHouseIn * Math.sin(aMc));
        ctx.lineTo(cx + rAxisTip * Math.cos(aMc), cy + rAxisTip * Math.sin(aMc));
        ctx.strokeStyle = mcColor;
        ctx.lineWidth = isMcSel ? 2.6 : 2.15;
        ctx.shadowBlur = isMcSel ? 8 : 5;
        ctx.shadowColor = '#facc15';
        ctx.stroke();
        ctx.restore();

        drawExtendedAxisTipAndTail2D(
          ctx,
          cx + rAxisTip * Math.cos(aMc),
          cy + rAxisTip * Math.sin(aMc),
          aMc,
          cx + rAxisTip * Math.cos(aIc),
          cy + rAxisTip * Math.sin(aIc),
          aIc,
          mcColor,
          2.1,
          10.5
        );
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx + rOuter * Math.cos(aMc), cy + rOuter * Math.sin(aMc));
        ctx.lineTo(cx + (rOuter + 8) * Math.cos(aMc), cy + (rOuter + 8) * Math.sin(aMc));
        ctx.moveTo(cx + rOuter * Math.cos(aIc), cy + rOuter * Math.sin(aIc));
        ctx.lineTo(cx + (rOuter + 8) * Math.cos(aIc), cy + (rOuter + 8) * Math.sin(aIc));
        ctx.strokeStyle = mcColor;
        ctx.lineWidth = 2.0;
        ctx.stroke();
        ctx.restore();
      }

      const mcHit = drawOuterEndpointBadge(
        aMc,
        'MC',
        formatSignDeg(mcPos.lon),
        mcColor,
        isMcSel
      );
      const icHit = drawOuterEndpointBadge(
        aIc,
        'IC',
        formatSignDeg(icLon),
        '#fde047',
        isIcSel
      );
      hitboxes.push({ id: 'MC', x: mcHit.x, y: mcHit.y, r: 18, pos: mcPos });
      hitboxes.push({ id: 'IC', x: icHit.x, y: icHit.y, r: 18, pos: icPos });
    }

    // 8C. Oś Werteksu: VX – AVX
    if (vxAxisPos) {
      const avxLon = (vxAxisPos.lon + 180) % 360;
      const avxPos = buildSyntheticPosition(
        'AntiVertex',
        'Anty-Werteks (AVX)',
        'AVX',
        avxLon,
        '#93c5fd',
        1
      );
      const isVxSel =
        selectedPlanetId === 'Vertex' ||
        hoveredPlanet?.id === 'Vertex' ||
        pendingFromId === 'Vertex';
      const isAvxSel =
        selectedPlanetId === 'AntiVertex' ||
        hoveredPlanet?.id === 'AntiVertex' ||
        pendingFromId === 'AntiVertex';
      const aVx = getAng(vxAxisPos.lon);
      const aAvx = getAng(avxLon);
      const vxColor = isVxSel ? '#fda4af' : '#fb7185';

      if (showAxes) {
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([5, 4]);
        ctx.moveTo(cx + rHouseIn * Math.cos(aAvx), cy + rHouseIn * Math.sin(aAvx));
        ctx.lineTo(cx + rHouseIn * Math.cos(aVx), cy + rHouseIn * Math.sin(aVx));
        ctx.strokeStyle = isVxSel ? 'rgba(253, 164, 175, 0.88)' : 'rgba(251, 113, 133, 0.55)';
        ctx.lineWidth = isVxSel ? 1.85 : 1.3;
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(cx + rHouseOut * Math.cos(aAvx), cy + rHouseOut * Math.sin(aAvx));
        ctx.lineTo(cx + rAxisTip * Math.cos(aAvx), cy + rAxisTip * Math.sin(aAvx));
        ctx.moveTo(cx + rHouseOut * Math.cos(aVx), cy + rHouseOut * Math.sin(aVx));
        ctx.lineTo(cx + rAxisTip * Math.cos(aVx), cy + rAxisTip * Math.sin(aVx));
        ctx.strokeStyle = vxColor;
        ctx.lineWidth = isVxSel ? 2.5 : 1.85;
        if (isVxSel) {
          ctx.shadowBlur = 8;
          ctx.shadowColor = vxColor;
        }
        ctx.stroke();
        ctx.restore();

        drawExtendedAxisTipAndTail2D(
          ctx,
          cx + rAxisTip * Math.cos(aAvx),
          cy + rAxisTip * Math.sin(aAvx),
          aAvx,
          cx + rAxisTip * Math.cos(aVx),
          cy + rAxisTip * Math.sin(aVx),
          aVx,
          vxColor,
          1.95,
          10.0
        );
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx + rOuter * Math.cos(aVx), cy + rOuter * Math.sin(aVx));
        ctx.lineTo(cx + (rOuter + 8) * Math.cos(aVx), cy + (rOuter + 8) * Math.sin(aVx));
        ctx.moveTo(cx + rOuter * Math.cos(aAvx), cy + rOuter * Math.sin(aAvx));
        ctx.lineTo(cx + (rOuter + 8) * Math.cos(aAvx), cy + (rOuter + 8) * Math.sin(aAvx));
        ctx.strokeStyle = vxColor;
        ctx.lineWidth = 1.9;
        ctx.stroke();
        ctx.restore();
      }

      const vxHit = drawOuterEndpointBadge(
        aVx,
        'VX',
        formatSignDeg(vxAxisPos.lon),
        vxColor,
        isVxSel,
        'vertex'
      );
      const avxHit = drawOuterEndpointBadge(
        aAvx,
        'AVX',
        formatSignDeg(avxLon),
        '#93c5fd',
        isAvxSel,
        'antivertex'
      );
      hitboxes.push({ id: 'Vertex', x: vxHit.x, y: vxHit.y, r: 18, pos: vxAxisPos });
      hitboxes.push({ id: 'AntiVertex', x: avxHit.x, y: avxHit.y, r: 18, pos: avxPos });
    }

    // 8D. Skrzyżowane osie przecięcia i cięciwy fazowe między Fortuną (⊗), Punktem Ducha (⦶), ASC, Słońcem i Księżycem
    if (showCrossedChords && fortAxisPos && sunAxisPos && moonAxisPos) {
      const isFortSel = selectedPlanetId === 'Fortuna' || hoveredPlanet?.id === 'Fortuna';
      const isSpiritSel = selectedPlanetId === 'Spirit' || hoveredPlanet?.id === 'Spirit';
      const aAsc = getAng(ascLon);
      const aFort = getAng(fortAxisPos.lon);
      const aSun = getAng(sunAxisPos.lon);
      const aMoon = getAng(moonAxisPos.lon);

      const ptOnTick = (ang: number) => ({
        x: cx + rTickIn * Math.cos(ang),
        y: cy + rTickIn * Math.sin(ang),
      });
      const pAsc = ptOnTick(aAsc);
      const pSun = ptOnTick(aSun);
      const pMoon = ptOnTick(aMoon);
      const pFort = ptOnTick(aFort);

      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([3, 4]);
      ctx.moveTo(cx, cy);
      ctx.lineTo(pSun.x, pSun.y);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
      ctx.lineWidth = 1.05;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(pMoon.x, pMoon.y);
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.5)';
      ctx.lineWidth = 1.05;
      ctx.stroke();

      const segCross = (
        u1: { x: number; y: number },
        u2: { x: number; y: number },
        v1: { x: number; y: number },
        v2: { x: number; y: number }
      ) => {
        const dux = u2.x - u1.x;
        const duy = u2.y - u1.y;
        const dvx = v2.x - v1.x;
        const dvy = v2.y - v1.y;
        const den = dux * dvy - duy * dvx;
        if (Math.abs(den) < 1e-5) return null;
        const dx = v1.x - u1.x;
        const dy = v1.y - u1.y;
        const t = (dx * dvy - dy * dvx) / den;
        const s = (dx * duy - dy * dux) / den;
        if (t > 0.002 && t < 0.998 && s > 0.002 && s < 0.998) {
          return { x: u1.x + t * dux, y: u1.y + t * duy };
        }
        return null;
      };

      const spiritPosEntry = positions.find((p) => p.id === 'Spirit');
      const fourthLon = spiritPosEntry
        ? spiritPosEntry.lon
        : (ascLon + sunAxisPos.lon - moonAxisPos.lon + 360) % 360;
      const aFourth = getAng(fourthLon);
      const pFourth = ptOnTick(aFourth);

      const chordPairs: [
        { x: number; y: number },
        { x: number; y: number },
        { x: number; y: number },
        { x: number; y: number }
      ][] = [
        [pAsc, pFort, pSun, pMoon],
        [pAsc, pSun, pMoon, pFort],
        [pAsc, pMoon, pSun, pFort],
      ];

      let primaryHit: { x: number; y: number } | null = null;
      let primaryChords: [
        { x: number; y: number },
        { x: number; y: number },
        { x: number; y: number },
        { x: number; y: number }
      ] | null = null;
      for (const [c1, c2, d1, d2] of chordPairs) {
        const hit = segCross(c1, c2, d1, d2);
        if (hit) {
          primaryHit = hit;
          primaryChords = [c1, c2, d1, d2];
          break;
        }
      }

      const mirrorPairs: [
        { x: number; y: number },
        { x: number; y: number },
        { x: number; y: number },
        { x: number; y: number }
      ][] = [
        [pAsc, pFourth, pSun, pMoon],
        [pAsc, pSun, pMoon, pFourth],
        [pAsc, pMoon, pSun, pFourth],
        [pFort, pFourth, pSun, pMoon],
      ];

      let mirrorHit: { x: number; y: number } | null = null;
      let mirrorChords: [
        { x: number; y: number },
        { x: number; y: number },
        { x: number; y: number },
        { x: number; y: number }
      ] | null = null;
      for (const [m1, m2, n1, n2] of mirrorPairs) {
        const mHit = segCross(m1, m2, n1, n2);
        if (mHit) {
          mirrorHit = mHit;
          mirrorChords = [m1, m2, n1, n2];
          break;
        }
      }

      if (primaryHit) {
        const symAng = Math.atan2(primaryHit.y - cy, primaryHit.x - cx);
        ctx.beginPath();
        ctx.setLineDash([2, 4]);
        ctx.moveTo(cx - rTickIn * Math.cos(symAng), cy - rTickIn * Math.sin(symAng));
        ctx.lineTo(cx + rTickIn * Math.cos(symAng), cy + rTickIn * Math.sin(symAng));
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.36)';
        ctx.lineWidth = 1.05;
        ctx.stroke();
      }

      if (mirrorHit) {
        const mSymAng = Math.atan2(mirrorHit.y - cy, mirrorHit.x - cx);
        ctx.beginPath();
        ctx.setLineDash([2, 4]);
        ctx.moveTo(cx - rTickIn * Math.cos(mSymAng), cy - rTickIn * Math.sin(mSymAng));
        ctx.lineTo(cx + rTickIn * Math.cos(mSymAng), cy + rTickIn * Math.sin(mSymAng));
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.36)';
        ctx.lineWidth = 1.05;
        ctx.stroke();
      }

      ctx.setLineDash([]);

      if (primaryChords) {
        const [c1, c2, d1, d2] = primaryChords;
        ctx.beginPath();
        ctx.moveTo(c1.x, c1.y);
        ctx.lineTo(c2.x, c2.y);
        ctx.moveTo(d1.x, d1.y);
        ctx.lineTo(d2.x, d2.y);
        ctx.strokeStyle = isFortSel ? 'rgba(94, 234, 212, 0.92)' : 'rgba(45, 212, 191, 0.68)';
        ctx.lineWidth = isFortSel ? 1.85 : 1.35;
        ctx.stroke();
      }

      if (mirrorChords) {
        const [m1, m2, n1, n2] = mirrorChords;
        ctx.beginPath();
        ctx.moveTo(m1.x, m1.y);
        ctx.lineTo(m2.x, m2.y);
        ctx.moveTo(n1.x, n1.y);
        ctx.lineTo(n2.x, n2.y);
        ctx.strokeStyle = isSpiritSel ? 'rgba(240, 171, 252, 0.92)' : 'rgba(217, 70, 239, 0.68)';
        ctx.lineWidth = isSpiritSel ? 1.85 : 1.35;
        ctx.stroke();
      }

      if (primaryHit && mirrorHit) {
        const midEyeX = (primaryHit.x + mirrorHit.x) * 0.5;
        const midEyeY = (primaryHit.y + mirrorHit.y) * 0.5;
        ctx.beginPath();
        ctx.moveTo(primaryHit.x, primaryHit.y);
        ctx.lineTo(mirrorHit.x, mirrorHit.y);
        ctx.strokeStyle =
          isFortSel || isSpiritSel
            ? 'rgba(254, 240, 138, 0.92)'
            : 'rgba(250, 204, 21, 0.72)';
        ctx.lineWidth = isFortSel || isSpiritSel ? 1.55 : 1.25;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(midEyeX, midEyeY, isFortSel || isSpiritSel ? 4.2 : 3.6, 0, 2 * Math.PI);
        ctx.fillStyle = '#fef08a';
        ctx.fill();
      }

      if (primaryHit) {
        ctx.beginPath();
        ctx.arc(primaryHit.x, primaryHit.y, isFortSel ? 5.2 : 4.2, 0, 2 * Math.PI);
        ctx.fillStyle = '#042f2e';
        ctx.fill();
        ctx.strokeStyle = '#5eead4';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      if (mirrorHit) {
        ctx.beginPath();
        ctx.arc(mirrorHit.x, mirrorHit.y, isSpiritSel ? 5.2 : 4.2, 0, 2 * Math.PI);
        ctx.fillStyle = '#3b0764';
        ctx.fill();
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      ctx.restore();
    }

    // 8E. Własne połączenia punktów na obręczy Zodiaku (cięciwy, oczka przecięć, osie symetrii i mostek S)
    const ptOnRimAtLon = (lonDeg: number) => {
      const ang = getAng(lonDeg);
      return {
        x: cx + rTickIn * Math.cos(ang),
        y: cy + rTickIn * Math.sin(ang),
        ang,
      };
    };

    if (computedCustomGeo.resolvedChords.length > 0) {
      ctx.save();

      // 1) Przerywane osie symetrii przez środek dla wykrytych oczek przecięć
      if (customGeo.showSymmetryAxes && computedCustomGeo.intersections.length > 0) {
        for (const it of computedCustomGeo.intersections) {
          const p1 = ptOnRimAtLon(it.chord1.fromLon);
          const p2 = ptOnRimAtLon(it.chord1.toLon);
          const ix = (1 - it.t) * p1.x + it.t * p2.x;
          const iy = (1 - it.t) * p1.y + it.t * p2.y;
          const symAng = Math.atan2(iy - cy, ix - cx);

          ctx.beginPath();
          ctx.setLineDash([3, 4]);
          ctx.moveTo(cx - rTickIn * Math.cos(symAng), cy - rTickIn * Math.sin(symAng));
          ctx.lineTo(cx + rTickIn * Math.cos(symAng), cy + rTickIn * Math.sin(symAng));
          ctx.strokeStyle = `${it.color}66`;
          ctx.lineWidth = 1.15;
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      // 2) Rysowanie własnych cięciw użytkownika na obręczy Zodiaku
      for (const rc of computedCustomGeo.resolvedChords) {
        const pFrom = ptOnRimAtLon(rc.fromLon);
        const pTo = ptOnRimAtLon(rc.toLon);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pFrom.x, pFrom.y);
        ctx.lineTo(pTo.x, pTo.y);
        ctx.strokeStyle = rc.groupMeta.color;
        ctx.lineWidth = 2.35;
        ctx.shadowBlur = 8;
        ctx.shadowColor = rc.groupMeta.glowColor;
        ctx.stroke();

        // Kotwice na wierzchołkach cięciwy
        for (const pt of [pFrom, pTo]) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3.8, 0, 2 * Math.PI);
          ctx.fillStyle = rc.groupMeta.color;
          ctx.fill();
          ctx.strokeStyle = '#ffffff88';
          ctx.lineWidth = 1.0;
          ctx.stroke();
        }

        // Opcjonalny środek cięciwy i kąt łuku
        if (customGeo.showChordMidpoints) {
          const mx = (pFrom.x + pTo.x) * 0.5;
          const my = (pFrom.y + pTo.y) * 0.5;
          ctx.beginPath();
          ctx.arc(mx, my, 3.1, 0, 2 * Math.PI);
          ctx.fillStyle = '#0f172a';
          ctx.fill();
          ctx.strokeStyle = rc.groupMeta.glowColor;
          ctx.lineWidth = 1.4;
          ctx.stroke();

          const lbl = `${rc.fromMeta.shortLabel}–${rc.toMeta.shortLabel} ${rc.arcDeg.toFixed(1)}°`;
          ctx.font = '700 8.5px "JetBrains Mono", monospace';
          const tw = ctx.measureText(lbl).width;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
          ctx.fillRect(mx - tw / 2 - 3, my - 15, tw + 6, 11);
          ctx.fillStyle = rc.groupMeta.glowColor;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(lbl, mx, my - 9.5);
        }
        ctx.restore();
      }

      // 3) Mostek równowagi i punkt środkowy S między wykrytymi oczkami przecięć
      if (customGeo.showEyeletBridge && computedCustomGeo.intersections.length >= 2) {
        const eyePts = computedCustomGeo.intersections.map((it) => {
          const p1 = ptOnRimAtLon(it.chord1.fromLon);
          const p2 = ptOnRimAtLon(it.chord1.toLon);
          return {
            x: (1 - it.t) * p1.x + it.t * p2.x,
            y: (1 - it.t) * p1.y + it.t * p2.y,
          };
        });

        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([4, 3]);
        for (let k = 0; k < eyePts.length; k++) {
          const next = eyePts[(k + 1) % eyePts.length];
          if (k === 0) ctx.moveTo(eyePts[k].x, eyePts[k].y);
          ctx.lineTo(next.x, next.y);
          if (eyePts.length === 2) break;
        }
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = 1.65;
        ctx.stroke();
        ctx.setLineDash([]);

        let sx = 0;
        let sy = 0;
        for (const ep of eyePts) {
          sx += ep.x;
          sy += ep.y;
        }
        sx /= eyePts.length;
        sy /= eyePts.length;

        ctx.beginPath();
        ctx.setLineDash([2, 3]);
        ctx.moveTo(cx, cy);
        ctx.lineTo(sx, sy);
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(sx, sy, 5.2, 0, 2 * Math.PI);
        ctx.fillStyle = '#fef08a';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#facc15';
        ctx.fill();
        ctx.strokeStyle = '#422006';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.font = '700 8.5px "JetBrains Mono", monospace';
        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('S', sx + 7.5, sy);
        ctx.restore();
      }

      // 4) Oczka przecięć cięciw (P1, P2, ...)
      if (customGeo.showIntersections && computedCustomGeo.intersections.length > 0) {
        for (const it of computedCustomGeo.intersections) {
          const p1 = ptOnRimAtLon(it.chord1.fromLon);
          const p2 = ptOnRimAtLon(it.chord1.toLon);
          const ix = (1 - it.t) * p1.x + it.t * p2.x;
          const iy = (1 - it.t) * p1.y + it.t * p2.y;

          ctx.save();
          if (it.harmonicTag) {
            ctx.beginPath();
            ctx.arc(ix, iy, 8.8, 0, 2 * Math.PI);
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
            ctx.lineWidth = 1.3;
            ctx.stroke();
          }

          ctx.beginPath();
          ctx.arc(ix, iy, 5.4, 0, 2 * Math.PI);
          ctx.fillStyle = '#020617';
          ctx.fill();
          ctx.strokeStyle = it.color;
          ctx.lineWidth = 2.0;
          ctx.shadowBlur = 8;
          ctx.shadowColor = it.color;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(ix, iy, 2.0, 0, 2 * Math.PI);
          ctx.fillStyle = it.color;
          ctx.fill();

          ctx.shadowBlur = 0;
          const tag = `${it.label} (${it.radiusNorm.toFixed(2)}R)`;
          ctx.font = '700 8.5px "JetBrains Mono", monospace';
          const tw = ctx.measureText(tag).width;
          const bx = ix + 8;
          const by = iy - 10;
          ctx.fillStyle = 'rgba(4, 7, 15, 0.74)';
          ctx.beginPath();
          ctx.roundRect(bx - 2, by - 6, tw + 6, 12, 3);
          ctx.fill();
          ctx.fillStyle = it.color;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(tag, bx + 1, by);
          ctx.restore();
        }
      }

      ctx.restore();
    }

    // 8F. Podgląd aktywnego łączenia na żywo (gdy użytkownik wybrał pierwszy punkt)
    if (connectMode) {
      ctx.save();
      for (const cp of CONNECTABLE_POINTS) {
        const lonVal = resolveConnectablePointLon(cp.id, positions);
        if (lonVal === null) continue;
        const rimPt = ptOnRimAtLon(lonVal);
        const isPending = pendingFromId === cp.id;
        const isHov = hoveredPlanet?.id === cp.id;

        ctx.beginPath();
        ctx.arc(rimPt.x, rimPt.y, isPending ? 5.6 : isHov ? 4.6 : 2.8, 0, 2 * Math.PI);
        ctx.fillStyle = isPending ? '#ffffff' : cp.color;
        if (isPending || isHov) {
          ctx.shadowBlur = 9;
          ctx.shadowColor = cp.color;
        }
        ctx.fill();
      }
      ctx.restore();

      if (pendingFromId) {
        const fromLon = resolveConnectablePointLon(pendingFromId, positions);
        if (fromLon !== null) {
          const pStart = ptOnRimAtLon(fromLon);
          const activeGroupMeta = CUSTOM_CHORD_GROUPS[customGeo.activeGroup];

          ctx.save();
          ctx.beginPath();
          ctx.arc(pStart.x, pStart.y, 9.5, 0, 2 * Math.PI);
          ctx.strokeStyle = activeGroupMeta.glowColor;
          ctx.lineWidth = 2.0;
          ctx.stroke();

          let targetX = pointerCanvasPos?.x ?? pStart.x;
          let targetY = pointerCanvasPos?.y ?? pStart.y;
          let snapLon: number | null = null;

          if (hoveredPlanet && hoveredPlanet.id !== pendingFromId) {
            const hLon = resolveConnectablePointLon(hoveredPlanet.id, positions);
            if (hLon !== null) {
              const pSnap = ptOnRimAtLon(hLon);
              targetX = pSnap.x;
              targetY = pSnap.y;
              snapLon = hLon;
            }
          }

          if (Math.hypot(targetX - pStart.x, targetY - pStart.y) > 4) {
            ctx.beginPath();
            ctx.setLineDash([5, 4]);
            ctx.moveTo(pStart.x, pStart.y);
            ctx.lineTo(targetX, targetY);
            ctx.strokeStyle = activeGroupMeta.glowColor;
            ctx.lineWidth = 2.0;
            ctx.stroke();
            ctx.setLineDash([]);

            if (snapLon !== null && hoveredPlanet) {
              let diff = Math.abs(snapLon - fromLon) % 360;
              if (diff > 180) diff = 360 - diff;
              const fromMeta = getConnectablePointMeta(pendingFromId);
              const toMeta = getConnectablePointMeta(hoveredPlanet.id);
              const previewText = `${fromMeta.shortLabel} ↔ ${toMeta.shortLabel} • łuk ${diff.toFixed(1)}°`;
              const mx = (pStart.x + targetX) * 0.5;
              const my = (pStart.y + targetY) * 0.5;
              ctx.font = '700 9.5px "JetBrains Mono", monospace';
              const tw = ctx.measureText(previewText).width;
              ctx.fillStyle = 'rgba(4, 7, 15, 0.78)';
              ctx.beginPath();
              ctx.roundRect(mx - tw / 2 - 5, my - 10, tw + 10, 20, 5);
              ctx.fill();
              ctx.fillStyle = activeGroupMeta.glowColor;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(previewText, mx, my);
            }
          }
          ctx.restore();
        }
      }
    }

    // Celownik w samym środku
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 17, cy);
    ctx.lineTo(cx + 17, cy);
    ctx.moveTo(cx, cy - 17);
    ctx.lineTo(cx, cy + 17);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.15;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 3.2, 0, 2 * Math.PI);
    ctx.fillStyle = '#38bdf8';
    ctx.shadowBlur = 8;
    ctx.shadowColor = '#38bdf8';
    ctx.fill();

    if (lat !== undefined && lon !== undefined) {
      ctx.font = '600 7.2px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.shadowBlur = 0;
      const latStr = `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}`;
      const lonStr = `${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;
      ctx.fillText(`GPS ${latStr} ${lonStr}`, cx, cy + 16);
      if (cityName) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.fillText(cityName.toUpperCase(), cx, cy - 23);
      }
    }
    ctx.restore();


    // 9. Planety i punkty w pasie wewnętrznym (AC, DC, MC, IC, VX, AVX mają swoje plakietki zewnętrzne)
    const wheelBodies = positions
      .filter((p) => p.id !== 'Asc' && p.id !== 'MC' && p.id !== 'Vertex')
      .map((p) => p);

    if (showHermeticLots) {
      for (const cp of HERMETIC_LOT_DEFS) {
        const lotLon = resolveConnectablePointLon(cp.id, positions);
        if (lotLon === null) continue;
        wheelBodies.push(
          buildSyntheticPosition(
            cp.id,
            cp.label,
            cp.shortLabel,
            lotLon,
            cp.color,
            findHouseForLon(lotLon, cusps),
            'point'
          )
        );
      }
    }

    wheelBodies.sort((a, b) => a.lon - b.lon);

    const displayLons = wheelBodies.map((p) => p.lon);
    const minSepDeg = 6.5;
    if (displayLons.length > 1) {
      for (let iter = 0; iter < 64; iter++) {
        for (let i = 0; i < displayLons.length; i++) {
          const next = (i + 1) % displayLons.length;
          let delta = (((displayLons[next] - displayLons[i]) % 360) + 360) % 360;
          if (delta > 180) delta -= 360;
          if (delta >= 0 && delta < minSepDeg) {
            const push = (minSepDeg - delta) * 0.5;
            displayLons[i] = (displayLons[i] - push + 360) % 360;
            displayLons[next] = (displayLons[next] + push + 360) % 360;
          }
        }
      }
    }

    const sunObj = positions.find((p) => p.id === 'Sun');
    const moonObj = positions.find((p) => p.id === 'Moon');
    const nodeObj = positions.find((p) => p.id === 'Node');
    let isSolarEclipse2D = false;
    let isLunarEclipse2D = false;
    if (sunObj && moonObj && nodeObj) {
      let elong = Math.abs(moonObj.lon - sunObj.lon);
      if (elong > 180) elong = 360 - elong;
      let distAsc = Math.abs(moonObj.lon - nodeObj.lon);
      if (distAsc > 180) distAsc = 360 - distAsc;
      const distDesc = Math.abs(180 - distAsc);
      const minNodeDist = Math.min(distAsc, distDesc);
      if (elong <= 12 && minNodeDist <= 18.5) {
        isSolarEclipse2D = true;
      } else if (elong >= 168 && minNodeDist <= 17.0) {
        isLunarEclipse2D = true;
      }
    }

    const rGlyph = 229;
    // Zarezerwuj prostokąty wszystkich symboli planet, aby żadna etykieta stopni nie weszła na symbol
    const placedInnerBoxes: { x: number; y: number; w: number; h: number }[] = wheelBodies.map(
      (_, i) => {
        const gAng = getAng(displayLons[i]);
        return {
          x: cx + rGlyph * Math.cos(gAng),
          y: cy + rGlyph * Math.sin(gAng),
          w: 22,
          h: 22,
        };
      }
    );

    const degCandidateRadii = [197, 181, 165, 189, 173, 159];
    const degCandidateAngOffsetsRad = [0, -0.032, 0.032, -0.062, 0.062];

    for (let idx = 0; idx < wheelBodies.length; idx++) {
      const pos = wheelBodies[idx];
      const trueAng = getAng(pos.lon);
      const dispAng = getAng(displayLons[idx]);

      const px = cx + rGlyph * Math.cos(dispAng);
      const py = cy + rGlyph * Math.sin(dispAng);

      const isSelected = selectedPlanetId === pos.id || pendingFromId === pos.id;
      const isHovered = hoveredPlanet?.id === pos.id;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx + (rTickIn + 1.5) * Math.cos(trueAng), cy + (rTickIn + 1.5) * Math.sin(trueAng));
      ctx.lineTo(cx + (rTickIn - 6.5) * Math.cos(trueAng), cy + (rTickIn - 6.5) * Math.sin(trueAng));
      ctx.strokeStyle = isSelected ? '#38bdf8' : '#f8fafc';
      ctx.lineWidth = isSelected ? 2.5 : 2.0;
      ctx.lineCap = 'butt';
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + (rTickIn - 7.5) * Math.cos(trueAng), cy + (rTickIn - 7.5) * Math.sin(trueAng));
      ctx.lineTo(cx + (rGlyph + 12) * Math.cos(dispAng), cy + (rGlyph + 12) * Math.sin(dispAng));
      ctx.strokeStyle = isSelected ? 'rgba(56, 189, 248, 0.75)' : `${pos.color}48`;
      ctx.lineWidth = isSelected ? 1.25 : 0.85;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(
        cx + rAspectHub * Math.cos(trueAng),
        cy + rAspectHub * Math.sin(trueAng),
        1.5,
        0,
        2 * Math.PI
      );
      ctx.fillStyle = `${pos.color}90`;
      ctx.fill();
      ctx.restore();

      ctx.save();
      if (pendingFromId === pos.id) {
        ctx.beginPath();
        ctx.arc(px, py, 13.5, 0, 2 * Math.PI);
        ctx.strokeStyle = CUSTOM_CHORD_GROUPS[customGeo.activeGroup].glowColor;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      const glyphColor =
        pos.id === 'Moon' && isLunarEclipse2D
          ? '#fda4af'
          : (pos.id === 'Sun' || pos.id === 'Moon') && isSolarEclipse2D
          ? '#fde047'
          : isSelected
          ? '#ffffff'
          : pos.color;

      ctx.fillStyle = glyphColor;
      ctx.strokeStyle = glyphColor;
      if (isSelected || isHovered) {
        ctx.shadowBlur = 10;
        ctx.shadowColor = pos.color;
      } else {
        ctx.shadowBlur = 4;
        ctx.shadowColor = 'rgba(2, 6, 23, 0.95)';
      }

      if (pos.id === 'Pluto') {
        ctx.save();
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py - 1.5);
        ctx.lineTo(px, py + 7.5);
        ctx.moveTo(px - 4.0, py + 4.2);
        ctx.lineTo(px + 4.0, py + 4.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py - 2.0, 5.0, 0.15 * Math.PI, 0.85 * Math.PI, false);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py - 4.5, 2.4, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.restore();
      } else if (pos.id === 'Fortuna') {
        drawFortunaGlyph2D(ctx, px, py, 6.5, glyphColor, 1.55);
      } else if (pos.id === 'Spirit') {
        drawSpiritGlyph2D(ctx, px, py, 6.5, glyphColor, 1.55);
      } else if (pos.id === 'Vertex') {
        drawVertexCross2D(ctx, px, py, 7.6, glyphColor, 1.65);
      } else if (pos.id === 'Priapus') {
        drawPriapusGlyph2D(ctx, px, py, 8.2, glyphColor, 1.65);
      } else if (pos.id === 'Selena') {
        ctx.save();
        ctx.translate(px, py + 1);
        ctx.scale(-1, 1);
        ctx.font = '700 18px "Inter", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚸', 0, 0);
        ctx.restore();
      } else if (pos.id.startsWith('Lot')) {
        drawHermeticLotGlyph2D(ctx, px, py, pos.symbol, glyphColor, 8.0);
      } else {
        ctx.font = '700 18px "Inter", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pos.symbol, px, py + 1);
      }

      if (pos.isRetro) {
        ctx.save();
        ctx.shadowBlur = 3;
        ctx.shadowColor = 'rgba(2, 6, 23, 0.95)';
        ctx.font = '700 9px "JetBrains Mono", monospace';
        ctx.fillStyle = '#f87171';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('℞', px + 7.0, py - 3.0);
        ctx.restore();
      }

      const degNotation = `${pos.degInSign.toString().padStart(2, '0')}°${pos.minInSign
        .toString()
        .padStart(2, '0')}'`;

      ctx.font = '700 11px "JetBrains Mono", monospace';
      const labelW = ctx.measureText(degNotation).width + 3;
      const labelH = 13.5;

      // Dobierz wolne miejsce dla napisu stopni i minut (3 poziomy promieniowe + ewentualne delikatne odsunięcie kątowe)
      let bestDx = cx + 197 * Math.cos(dispAng);
      let bestDy = cy + 197 * Math.sin(dispAng);
      let bestR = 197;
      let minOverlapScore = Number.POSITIVE_INFINITY;

      degSearch: for (const dAng of degCandidateAngOffsetsRad) {
        const candAng = dispAng + dAng;
        for (const rCand of degCandidateRadii) {
          const candX = cx + rCand * Math.cos(candAng);
          const candY = cy + rCand * Math.sin(candAng);
          let overlapScore = 0;
          for (const b of placedInnerBoxes) {
            const ox = (labelW + b.w) * 0.5 - Math.abs(candX - b.x);
            const oy = (labelH + b.h) * 0.5 - Math.abs(candY - b.y);
            if (ox > 0 && oy > 0) {
              overlapScore += ox * oy;
            }
          }
          if (overlapScore === 0) {
            bestDx = candX;
            bestDy = candY;
            bestR = rCand;
            minOverlapScore = 0;
            break degSearch;
          }
          const penalty = overlapScore + Math.abs(dAng) * 80 + (197 - rCand) * 0.15;
          if (penalty < minOverlapScore) {
            minOverlapScore = penalty;
            bestDx = candX;
            bestDy = candY;
            bestR = rCand;
          }
        }
      }

      placedInnerBoxes.push({ x: bestDx, y: bestDy, w: labelW, h: labelH });

      // Dyskretny łącznik od symbolu planety do jej stopni, gdy etykieta zeszła na głębszy pierścień
      if (bestR < 190) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(
          cx + (rGlyph - 11) * Math.cos(dispAng),
          cy + (rGlyph - 11) * Math.sin(dispAng)
        );
        ctx.lineTo(bestDx, bestDy);
        ctx.strokeStyle = isSelected ? 'rgba(56, 189, 248, 0.55)' : `${pos.color}38`;
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.restore();
      }

      ctx.shadowBlur = 0;
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.94)';
      ctx.lineWidth = 3.0;
      ctx.lineJoin = 'round';
      ctx.strokeText(degNotation, bestDx, bestDy);
      ctx.fillStyle = isSelected ? '#ffffff' : 'rgba(248, 250, 252, 0.98)';
      ctx.fillText(degNotation, bestDx, bestDy);
      ctx.restore();

      hitboxes.push({ id: pos.id, x: px, y: py, r: 14, pos });

      // W trybie łączenia punktów dokładamy również celownik bezpośrednio na obręczy rTickIn
      if (connectMode) {
        hitboxes.push({
          id: pos.id,
          x: cx + rTickIn * Math.cos(trueAng),
          y: cy + rTickIn * Math.sin(trueAng),
          r: 11,
          pos,
        });
      }
    }

    // W trybie łączenia dokładamy celowniki na obręczy rTickIn dla wszystkich biegunów osi oraz punktów łączonych (w tym Punktów Hermetycznych)
    if (connectMode) {
      for (const cp of CONNECTABLE_POINTS) {
        const lonVal = resolveConnectablePointLon(cp.id, positions);
        if (lonVal === null) continue;

        const existingHit = hitboxes.find((h) => h.id === cp.id);
        let targetPos = existingHit?.pos;
        if (!targetPos) {
          const normLon = ((lonVal % 360) + 360) % 360;
          const signIndex = Math.floor(normLon / 30);
          const inSign = normLon - signIndex * 30;
          const degInSign = Math.floor(inSign);
          const minFull = (inSign - degInSign) * 60;
          const minInSign = Math.floor(minFull);
          const secInSign = Math.floor((minFull - minInSign) * 60);
          targetPos = {
            id: cp.id,
            name: cp.label,
            symbol: cp.symbol,
            color: cp.color,
            category: cp.category === 'axes' ? 'axis' : 'point',
            lon: normLon,
            rawLon: normLon,
            eclLat: 0,
            offset: 0,
            isRetro: false,
            signIndex,
            sign: ZODIAC_SIGNS[signIndex],
            degInSign,
            minInSign,
            secInSign,
            formattedText: formatZodiacLonDeg(normLon),
            house: 1,
          };
        }

        const hasRimHit =
          existingHit &&
          cp.category !== 'axes' &&
          cp.category !== 'hermetic_lots';
        if (!hasRimHit) {
          const ang = getAng(lonVal);
          hitboxes.push({
            id: cp.id,
            x: cx + rTickIn * Math.cos(ang),
            y: cy + rTickIn * Math.sin(ang),
            r: cp.category === 'axes' ? 12 : 11,
            pos: targetPos,
          });
        }
      }
    }

    planetHitboxes.current = hitboxes;
  }, [
    positions,
    cusps,
    aspects,
    selectedPlanetId,
    hoveredPlanet,
    wheelOrientation,
    wheelRotationOffset,
    lat,
    lon,
    cityName,
    showAxes,
    showCrossedChords,
    showHermeticLots,
    showAspects,
    wheelSizePx,
    canvasViewportPx,
    computedCustomGeo,
    customGeo,
    connectMode,
    pendingFromId,
    pointerCanvasPos,
    zoomLevel,
    panOffset,
  ]);

  useEffect(() => {
    renderChart();
  }, [renderChart, visibilityRedrawTick]);

  const getLogicalPointerCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return { mx: WHEEL_CENTER, my: WHEEL_CENTER, rawX: WHEEL_CENTER, rawY: WHEEL_CENTER, rect: null };
    }
    const rect = canvas.getBoundingClientRect();
    const fitSide = Math.max(1, Math.min(rect.width, rect.height));
    const rawX = WHEEL_CENTER + (e.clientX - rect.left - rect.width * 0.5) * (LOGICAL_SIZE / fitSide);
    const rawY = WHEEL_CENTER + (e.clientY - rect.top - rect.height * 0.5) * (LOGICAL_SIZE / fitSide);
    const { zoom, panX, panY } = zoomStateRef.current;
    const mx = (rawX - WHEEL_CENTER - panX) / zoom + WHEEL_CENTER;
    const my = (rawY - WHEEL_CENTER - panY) / zoom + WHEEL_CENTER;
    return { mx, my, rawX, rawY, rect };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { mx, my, rawX, rawY, rect } = getLogicalPointerCoords(e);
    if (!rect) return;

    const hitPlanet = planetHitboxes.current.find((item) => {
      const dx = item.x - mx;
      const dy = item.y - my;
      return dx * dx + dy * dy <= item.r * item.r;
    });

    if (hitPlanet) {
      return;
    }

    isDraggingRef.current = true;
    dragMovedRef.current = false;
    const { zoom, panX, panY } = zoomStateRef.current;
    // Gdy tarcza jest przybliżona (zoom > 1), przeciąganie myszą przesuwa widok po stopniach (z klawiszem Shift obraca tarczę)
    if (zoom > 1.01 && !e.shiftKey) {
      isPanningRef.current = true;
      startPanPointRef.current = { rawX, rawY, panX, panY };
    } else {
      isPanningRef.current = false;
      startDragAngleRef.current = Math.atan2(my - WHEEL_CENTER, mx - WHEEL_CENTER);
      startRotationRef.current = wheelRotationOffset;
    }
    try {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { mx, my, rawX, rawY, rect } = getLogicalPointerCoords(e);
    if (!rect) return;

    if (connectMode && pendingFromId) {
      setPointerCanvasPos({ x: mx, y: my });
    }

    if (isDraggingRef.current) {
      if (isPanningRef.current) {
        const dx = rawX - startPanPointRef.current.rawX;
        const dy = rawY - startPanPointRef.current.rawY;
        if (Math.hypot(dx, dy) > 2.5) {
          dragMovedRef.current = true;
        }
        const nextPan = clampPan(
          startPanPointRef.current.panX + dx,
          startPanPointRef.current.panY + dy,
          zoomStateRef.current.zoom
        );
        zoomStateRef.current.panX = nextPan.x;
        zoomStateRef.current.panY = nextPan.y;
        setPanOffset(nextPan);
        return;
      }

      const currentAngle = Math.atan2(my - WHEEL_CENTER, mx - WHEEL_CENTER);
      const diffRad = currentAngle - startDragAngleRef.current;
      const diffDeg = (diffRad * 180) / Math.PI;
      if (Math.abs(diffDeg) > 0.5) {
        dragMovedRef.current = true;
      }
      const newOffset = (((startRotationRef.current - diffDeg) % 360) + 360) % 360;
      setWheelRotationOffset(Math.round(newOffset * 10) / 10);
      return;
    }

    const hitPlanet = planetHitboxes.current.find((item) => {
      const dx = item.x - mx;
      const dy = item.y - my;
      return dx * dx + dy * dy <= item.r * item.r;
    });

    if (hitPlanet) {
      if (hoveredPlanet?.id !== hitPlanet.pos.id) {
        setHoveredPlanet(hitPlanet.pos);
      }
      setHoverPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    } else {
      if (hoveredPlanet !== null) {
        setHoveredPlanet(null);
        setHoverPos(null);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      isPanningRef.current = false;
      try {
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
      if (dragMovedRef.current) {
        return;
      }
    }

    const { mx, my, rect } = getLogicalPointerCoords(e);
    if (!rect) return;

    const hit = planetHitboxes.current.find((item) => {
      const dx = item.x - mx;
      const dy = item.y - my;
      return dx * dx + dy * dy <= item.r * item.r;
    });

    if (connectMode) {
      if (hit) {
        handleConnectPointClick(hit.id);
      } else if (pendingFromId) {
        setPendingFromId(null);
      }
      return;
    }

    if (hit) {
      const selectableId =
        hit.id === 'Dsc'
          ? 'Asc'
          : hit.id === 'IC'
          ? 'MC'
          : hit.id === 'AntiVertex'
          ? 'Vertex'
          : hit.id;
      onSelectPlanet(selectedPlanetId === selectableId ? null : selectableId);
    } else {
      onSelectPlanet(null);
    }
  };

  const handlePointerLeave = () => {
    setPointerCanvasPos(null);
    if (!isDraggingRef.current && hoveredPlanet !== null) {
      setHoveredPlanet(null);
      setHoverPos(null);
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDownCapture={() => {
        if (onActivateSlot && !isActiveSlot) {
          onActivateSlot();
        }
      }}
      className={`relative flex flex-col items-center justify-center w-full h-full min-w-0 min-h-0 overflow-hidden ${
        compactMode ? 'p-1' : 'p-1.5 lg:p-3'
      } select-none`}
    >
      {chartSlotId ? (
        <button
          type="button"
          onClick={() => onActivateSlot?.()}
          title={`Kosmogram ${chartSlotId} (${slotLabelSummary || cityName || ''}) — kliknij, aby sterować tym kosmogramem z lewego panelu`}
          className={`absolute top-1.5 right-1.5 lg:top-2 lg:right-2.5 z-20 flex items-center gap-1.5 px-1.5 py-0.5 rounded-lg border transition-all cursor-pointer ${
            isActiveSlot
              ? 'bg-sky-500/20 border-sky-400/80 text-sky-200 shadow-[0_0_12px_rgba(56,189,248,0.22)]'
              : 'bg-slate-950/85 border-slate-800/90 text-slate-400 hover:border-slate-600 hover:text-slate-200'
          }`}
        >
          <span
            className={`w-5 h-5 rounded-md font-mono text-xs font-extrabold flex items-center justify-center border ${
              isActiveSlot
                ? 'bg-sky-500/30 border-sky-300/80 text-sky-100'
                : 'bg-slate-900 border-slate-700 text-slate-300'
            }`}
          >
            {chartSlotId}
          </span>
          {slotLabelSummary && (
            <span className="hidden sm:inline font-mono text-[10px] tracking-tight truncate max-w-[195px]">
              {slotLabelSummary}
            </span>
          )}
        </button>
      ) : (
        activePatternName &&
        !connectMode && (
          <div className="hidden sm:flex absolute top-2 right-2 lg:top-2.5 lg:right-3 z-20 px-2 py-0.5 bg-slate-950/85 border border-slate-800 rounded-md text-[10.5px] font-medium text-sky-300 items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-sky-400" />
            <span>{activePatternName}</span>
          </div>
        )
      )}

      {/* Pasek ikon w lewym górnym rogu Kosmogramu 2D */}
      <div
        className={`absolute ${
          compactMode ? 'top-1.5 left-1.5 p-0.5 rounded-xl' : 'top-2 left-2 lg:top-2.5 lg:left-2.5 p-1 rounded-2xl'
        } z-20 flex items-center gap-1 bg-slate-950/90 border border-slate-800/80 shadow-2xl`}
      >
        {/* 1. Orientacja koła (Nieruchomy Zodiak / Ascendent) */}
        <button
          type="button"
          onClick={() =>
            setWheelOrientation(wheelOrientation === 'natural' ? 'ascendant' : 'natural')
          }
          title={
            wheelOrientation === 'natural'
              ? 'Nieruchomy Zodiak (kliknij, aby włączyć obrót wg Ascendentu)'
              : 'Obrót wg Ascendentu (kliknij, aby przełączyć na Nieruchomy Zodiak)'
          }
          className={`${
            compactMode ? 'w-6 h-6 rounded-md' : 'w-7 h-7 rounded-lg'
          } flex items-center justify-center cursor-pointer border transition-colors ${
            wheelOrientation === 'natural'
              ? 'bg-amber-500/25 text-amber-300 border-amber-400/60'
              : 'bg-slate-900/80 text-sky-300 border-slate-800 hover:border-slate-700'
          }`}
        >
          <Compass className={compactMode ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        </button>

        {/* 2. Główne osie (AC–DC, MC–IC, VX–AVX, Węzły, Lilith–Selena) w 2D i 3D */}
        <button
          type="button"
          onClick={() => handleToggleAxes()}
          title="Główne osie kosmogramu w 2D i 3D: AC–DC, MC–IC, Werteks–Anty-Werteks, Węzły i Lilith–Selena (WŁ/WYŁ w obu modelach)"
          className={`${
            compactMode ? 'w-6 h-6 rounded-md' : 'w-7 h-7 rounded-lg'
          } flex items-center justify-center cursor-pointer border transition-colors ${
            showAxes
              ? 'bg-emerald-500/25 text-emerald-300 border-emerald-400/60'
              : 'bg-slate-900/80 text-slate-500 border-slate-800 hover:border-slate-700'
          }`}
        >
          <Crosshair className={compactMode ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        </button>

        {/* 3. Aspekty wewnątrz koła 2D */}
        <button
          type="button"
          onClick={() => setShowAspects((v) => !v)}
          title="Aspekty rysowane w środku kosmogramu 2D (WŁ/WYŁ)"
          className={`${
            compactMode ? 'w-6 h-6 rounded-md' : 'w-7 h-7 rounded-lg'
          } flex items-center justify-center cursor-pointer border transition-colors ${
            showAspects
              ? 'bg-purple-500/25 text-purple-300 border-purple-400/60'
              : 'bg-slate-900/80 text-slate-500 border-slate-800 hover:border-slate-700'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={compactMode ? 'w-3 h-3' : 'w-3.5 h-3.5'}
          >
            <circle cx="12" cy="12" r="9" opacity="0.45" />
            <polygon points="12,3.5 19.8,17.2 4.2,17.2" />
            <line x1="4.2" y1="9.2" x2="19.8" y2="9.2" />
            <line x1="4.2" y1="9.2" x2="12" y2="20.5" />
            <line x1="19.8" y1="9.2" x2="12" y2="20.5" />
          </svg>
        </button>

        {/* 4. Ukryj / Pokaż skrzyżowane osie i cięciwy przecięcia (⊗ Fortuna / ⦶ Duch) w obu modelach 2D i 3D */}
        <button
          type="button"
          onClick={() => handleToggleCrossedChords()}
          title="Pokaż / Ukryj skrzyżowane osie i cięciwy przecięcia (Fortuna ⊗ i Punkt Ducha ⦶) jednocześnie w obu modelach 2D i 3D"
          className={`${
            compactMode ? 'w-6 h-6 rounded-md' : 'w-7 h-7 rounded-lg'
          } flex items-center justify-center cursor-pointer border transition-colors ${
            showCrossedChords
              ? 'bg-teal-500/25 text-teal-300 border-teal-400/70 shadow-[0_0_8px_rgba(45,212,191,0.18)]'
              : 'bg-slate-900/80 text-slate-500 border-slate-800 hover:border-slate-700'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={compactMode ? 'w-3 h-3' : 'w-3.5 h-3.5'}
          >
            <circle cx="12" cy="12" r="9" opacity="0.38" />
            <line x1="4.8" y1="6.2" x2="19.2" y2="17.8" />
            <line x1="19.2" y1="6.2" x2="4.8" y2="17.8" />
            <circle cx="12" cy="12" r="2.4" fill="currentColor" />
          </svg>
        </button>

        {/* 5. Opcjonalne Punkty Hermetyczne Paulusa z Aleksandrii (Er, Zw, Kn, Od, Nm) — wyłączone na autostarcie */}
        <button
          type="button"
          onClick={handleHermeticButtonClick}
          title="Punkty Hermetyczne Paulusa na tarczy 2D: Eros (Er), Zwycięstwo (Zw), Konieczność (Kn), Odwaga (Od), Nemezis (Nm) · Klik: WŁ/WYŁ · Dwuklik: autostart"
          aria-pressed={showHermeticLots}
          className={`relative ${
            compactMode ? 'w-6 h-6 rounded-md' : 'w-7 h-7 rounded-lg'
          } flex items-center justify-center cursor-pointer border transition-colors ${
            showHermeticLots
              ? 'bg-pink-500/25 text-pink-300 border-pink-400/70 shadow-[0_0_8px_rgba(244,114,182,0.22)]'
              : 'bg-slate-900/80 text-slate-500 border-slate-800 hover:border-slate-700'
          }`}
        >
          <AutostartCornerPin active={autostartPrefs.showHermeticLots} />
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={compactMode ? 'w-3 h-3' : 'w-3.5 h-3.5'}
          >
            <circle cx="12" cy="12" r="8.2" opacity="0.45" />
            <circle cx="12" cy="4" r="1.4" fill="currentColor" />
            <circle cx="19.6" cy="9.5" r="1.4" fill="currentColor" />
            <circle cx="16.7" cy="18.5" r="1.4" fill="currentColor" />
            <circle cx="7.3" cy="18.5" r="1.4" fill="currentColor" />
            <circle cx="4.4" cy="9.5" r="1.4" fill="currentColor" />
          </svg>
        </button>

        {/* 6. Zoom tarczy 2D (przybliżenie stopni i pozycji — działa też rolka myszy w punkt pod kursorem) */}
        <button
          type="button"
          onClick={() => applyZoomAtPoint(zoomLevel * 1.28)}
          title="Przybliż tarczę kosmogramu 2D, aby odczytać dokładne stopnie (możesz też kręcić rolką myszy nad wybranym miejscem tarczy)"
          className={`${
            compactMode ? 'w-6 h-6 rounded-md' : 'w-7 h-7 rounded-lg'
          } flex items-center justify-center cursor-pointer border transition-colors bg-slate-900/80 text-slate-300 border-slate-800 hover:border-sky-400/60 hover:text-sky-200`}
        >
          <ZoomIn className={compactMode ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        </button>

        {zoomLevel > 1.01 && (
          <>
            <button
              type="button"
              onClick={() => applyZoomAtPoint(zoomLevel / 1.28)}
              title="Oddal tarczę kosmogramu 2D"
              className={`${
                compactMode ? 'w-6 h-6 rounded-md' : 'w-7 h-7 rounded-lg'
              } flex items-center justify-center cursor-pointer border transition-colors bg-slate-900/80 text-slate-300 border-slate-800 hover:border-sky-400/60 hover:text-sky-200`}
            >
              <ZoomOut className={compactMode ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
            </button>
            <button
              type="button"
              onClick={() => applyZoomAtPoint(1)}
              title="Wyzeruj powiększenie do pełnej tarczy (100%)"
              className={`${
                compactMode ? 'h-6 px-1.5 rounded-md text-[10px]' : 'h-7 px-2 rounded-lg text-[11px]'
              } font-mono font-bold flex items-center justify-center cursor-pointer border transition-colors bg-sky-500/20 text-sky-200 border-sky-400/70 hover:bg-sky-500/30`}
            >
              {zoomLevel.toFixed(1)}×
            </button>
          </>
        )}

        {selectedPlanetId && (
          <button
            type="button"
            onClick={() => onSelectPlanet(null)}
            title={`Wyłącz izolację: ${
              positions.find((p) => p.id === selectedPlanetId)?.name ||
              getConnectablePointMeta(selectedPlanetId).label
            }`}
            className={`${
              compactMode ? 'w-6 h-6 rounded-md' : 'w-7 h-7 rounded-lg'
            } flex items-center justify-center cursor-pointer border bg-sky-500/25 text-sky-200 border-sky-400/60 hover:bg-sky-500/35 text-xs font-bold`}
          >
            ✕
          </button>
        )}
      </div>

      {/* Dosłowna tarcza Księżyca dla obserwatora wg daty, godziny i współrzędnych GPS */}
      <div
        className={`absolute ${
          compactMode ? 'bottom-1.5 left-1.5 gap-1.5' : 'bottom-2.5 left-2.5 lg:bottom-3.5 lg:left-3.5 gap-2.5'
        } z-20 flex items-center pointer-events-auto`}
        title={`Widok Księżyca dla obserwatora (${cityName || 'GPS'}): ${lunarPhaseInfo.phaseName} (${lunarPhaseInfo.illumPct}% tarczy) · wysokość ${lunarPhaseInfo.altitudeDeg >= 0 ? '+' : ''}${lunarPhaseInfo.altitudeDeg.toFixed(1)}° · azymut ${lunarPhaseInfo.azimuthDeg.toFixed(0)}°`}
      >
        <svg
          viewBox="0 0 44 44"
          className={`${
            compactMode ? 'w-7 h-7 sm:w-8 sm:h-8' : 'w-10 h-10 sm:w-12 sm:h-12'
          } drop-shadow-[0_0_14px_rgba(226,232,240,0.22)] shrink-0`}
        >
          <defs>
            <radialGradient
              id={moonGradId}
              cx={`${lunarPhaseInfo.gradCxPct.toFixed(1)}%`}
              cy="50%"
              r="68%"
            >
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="62%" stopColor="#dbe4ef" />
              <stop offset="100%" stopColor="#94a3b8" />
            </radialGradient>
            <mask id={moonMaskId}>
              <rect x="0" y="0" width="44" height="44" fill="black" />
              {lunarPhaseInfo.litPath ? (
                <g transform={`rotate(${lunarPhaseInfo.limbScreenDeg.toFixed(2)} 22 22)`}>
                  <path d={lunarPhaseInfo.litPath} fill="white" />
                </g>
              ) : null}
            </mask>
            <clipPath id={moonClipId}>
              <circle cx="22" cy="22" r="18" />
            </clipPath>
          </defs>

          <circle
            cx="22"
            cy="22"
            r="18"
            fill="#0b1120"
            stroke="rgba(148, 163, 184, 0.34)"
            strokeWidth="1.1"
          />
          <g
            clipPath={`url(#${moonClipId})`}
            transform={`rotate(${lunarPhaseInfo.northUpDeg.toFixed(2)} 22 22)`}
          >
            <circle cx="17" cy="16" r="3.4" fill="rgba(30, 41, 59, 0.5)" />
            <circle cx="25.5" cy="17.8" r="2.7" fill="rgba(30, 41, 59, 0.42)" />
            <circle cx="26" cy="24.5" r="4.2" fill="rgba(30, 41, 59, 0.45)" />
            <circle cx="18" cy="28" r="2.5" fill="rgba(30, 41, 59, 0.4)" />
          </g>

          {lunarPhaseInfo.litPath && (
            <g mask={`url(#${moonMaskId})`} clipPath={`url(#${moonClipId})`}>
              <g transform={`rotate(${lunarPhaseInfo.limbScreenDeg.toFixed(2)} 22 22)`}>
                <circle cx="22" cy="22" r="18.4" fill={`url(#${moonGradId})`} />
              </g>
              <g transform={`rotate(${lunarPhaseInfo.northUpDeg.toFixed(2)} 22 22)`}>
                <circle cx="16.5" cy="15.5" r="3.6" fill="rgba(100, 116, 139, 0.24)" />
                <circle cx="25.5" cy="18" r="2.8" fill="rgba(100, 116, 139, 0.2)" />
                <circle cx="26.5" cy="25.5" r="4.4" fill="rgba(100, 116, 139, 0.22)" />
                <circle cx="18" cy="28.5" r="2.7" fill="rgba(100, 116, 139, 0.18)" />
              </g>
            </g>
          )}

          <circle
            cx="22"
            cy="22"
            r="18"
            fill="none"
            stroke="rgba(226, 232, 240, 0.32)"
            strokeWidth="0.9"
          />
        </svg>

        <div className="hidden sm:flex flex-col leading-tight">
          <span className={`${compactMode ? 'text-[10px]' : 'text-[11px]'} font-semibold text-slate-200`}>
            {lunarPhaseInfo.phaseName}
          </span>
          <span className={`${compactMode ? 'text-[9px]' : 'text-[10px]'} font-mono tabular-nums text-slate-400`}>
            {lunarPhaseInfo.illumPct}% tarczy ·{' '}
            {lunarPhaseInfo.altitudeDeg >= 0
              ? `wys. +${Math.round(lunarPhaseInfo.altitudeDeg)}°`
              : `pod horyz. (${Math.round(lunarPhaseInfo.altitudeDeg)}°)`}
          </span>
        </div>
      </div>

      <div className="relative flex-1 w-full h-full min-w-0 min-h-0 overflow-hidden flex items-center justify-center">
        <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
          <canvas
            id={chartSlotId ? `skyMap-${chartSlotId}` : 'skyMap'}
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerLeave}
            className={`block max-w-full max-h-full drop-shadow-[0_0_50px_rgba(0,0,0,0.85)] ${
              connectMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
            }`}
            style={{
              width: `${canvasViewportPx.w}px`,
              height: `${canvasViewportPx.h}px`,
              touchAction: 'none',
            }}
          />
        </div>

        {hoveredPlanet && hoverPos && (
          <div
            className="absolute z-30 pointer-events-none bg-slate-900/95 border border-slate-700/80 shadow-2xl rounded-xl p-2.5 sm:p-3 text-xs text-slate-200 w-52 sm:w-56 transform -translate-x-1/2 -translate-y-full mt-[-10px]"
            style={{
              left: `${Math.max(110, Math.min((containerRef.current?.clientWidth || 360) - 110, hoverPos.x))}px`,
              top: `${Math.max(110, hoverPos.y)}px`,
            }}
          >
            <div className="flex items-center justify-between pb-1.5 border-b border-white/10 mb-1.5">
              <div className="flex items-center gap-2">
                <span
                  className="text-lg font-serif inline-flex items-center"
                  style={{ color: hoveredPlanet.color }}
                >
                  <AstroGlyph id={hoveredPlanet.id} symbol={hoveredPlanet.symbol} sizePx={17} />
                </span>
                <span className="font-bold text-white text-sm">{hoveredPlanet.name}</span>
              </div>
              <span className="font-mono text-[11px] text-sky-400">Dom {hoveredPlanet.house}</span>
            </div>
            <div className="flex items-center justify-between font-mono text-[11px] text-slate-300">
              <span
                className="flex items-center gap-1 font-semibold"
                style={{ color: hoveredPlanet.sign.color }}
              >
                {hoveredPlanet.sign.symbol} {hoveredPlanet.sign.name}
              </span>
              <span>
                {hoveredPlanet.degInSign}° {hoveredPlanet.minInSign}' {hoveredPlanet.secInSign}"
              </span>
            </div>
            {hoveredPlanet.isRetro && (
              <div className="mt-1.5 flex items-center gap-1.5 text-[10.5px] font-mono font-bold text-rose-300 bg-rose-500/15 border border-rose-500/30 px-1.5 py-0.5 rounded">
                <span className="text-white bg-rose-600 px-1 py-0.2 rounded text-[9px]">℞</span>
                <span>Ruch wsteczny (Retrogradacja)</span>
              </div>
            )}
            <div className="mt-2 pt-1 border-t border-white/5 text-[10px] text-slate-400">
              {connectMode
                ? pendingFromId
                  ? `Kliknij, aby połączyć z ${getConnectablePointMeta(pendingFromId).shortLabel}`
                  : 'Kliknij, aby wybrać jako 1. wierzchołek cięciwy'
                : 'Kliknij, aby wyizolować aspekty tej planety.'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
