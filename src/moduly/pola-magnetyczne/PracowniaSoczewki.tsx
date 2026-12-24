import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  FerroMagnet,
  FerroMagnetShape,
  MagnetOrientationMode,
  FerroOpticsConfig,
  FerroOpticalMode,
  FerroLedColorId,
  FerroWorkspaceLayout,
  FerroAxisId,
  FerroAxisSide,
  FerroViewPlane,
  FERRO_EXPERIMENT_PRESETS,
  computeFerroFieldGrid,
  computeSalcuniDecompositionOptics,
  createStandardFerroMagnet,
  getFerroViewPlane,
  getMagnet3DBounds,
  resolveMagnetDragInteraction,
} from './fizykaSoczewki';
import { FerrocellCanvas } from './PlotnoSoczewki';
import { Trash2, RotateCcw, FlipHorizontal, Magnet } from 'lucide-react';
import {
  STORAGE_KEYS,
  loadPersistedState,
  savePersistedState,
} from './zapisStanuWarsztatu';
import type { ZlecenieEksperymentuMagnetycznego } from '../../narzedzia/nawigacjaWarsztatu';

const SHAPES: Array<{ id: FerroMagnetShape; label: string }> = [
  { id: 'cylinder', label: 'Walec' },
  { id: 'ring', label: 'Pierścień' },
  { id: 'cuboid', label: 'Sztabka' },
  { id: 'cube', label: 'Sześcian' },
  { id: 'horseshoe', label: 'Podkowa U' },
  { id: 'sphere', label: 'Kulka' },
];

const PANEL_LED_SWATCHES: Array<{ id: FerroLedColorId; label: string; hex: string }> = [
  { id: 'white', label: 'Biała', hex: '#F8FAFC' },
  { id: 'amber_red', label: 'Bursztynowo-czerwona', hex: '#F95718' },
  { id: 'red', label: 'Czerwona', hex: '#EF4444' },
  { id: 'yellow', label: 'Żółta', hex: '#EAB308' },
  { id: 'green', label: 'Zielona', hex: '#22C55E' },
  { id: 'blue', label: 'Niebieska', hex: '#3B82F6' },
  { id: 'wheeler_rgb', label: 'Trójbarwny pierścień (czerwony-zielony-niebieski)', hex: 'wheeler_rgb' },
  { id: 'rainbow', label: 'Pełna tęcza widmowa po obwodzie', hex: 'rainbow' },
];

type ShutterSide = 'top' | 'right' | 'bottom' | 'left';

function WorkspaceLayoutIcon({ layout }: { layout: FerroWorkspaceLayout }) {
  if (layout === 'single') {
    return (
      <svg viewBox="0 0 24 24" className="w-4.5 h-4.5" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="7.2" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="12" cy="12" r="1.6" fill="currentColor" fillOpacity="0.65" />
      </svg>
    );
  }
  if (layout === 'ortho_2') {
    return (
      <svg viewBox="0 0 24 24" className="w-4.5 h-4.5" fill="none" aria-hidden="true">
        <rect x="2.5" y="6" width="8.2" height="12" rx="1.6" stroke="currentColor" strokeWidth="1.4" />
        <rect x="13.3" y="6" width="8.2" height="12" rx="1.6" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="6.6" cy="12" r="2.2" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.1" />
        <line x1="15.3" y1="12" x2="19.5" y2="12" stroke="currentColor" strokeOpacity="0.7" strokeWidth="1.2" />
      </svg>
    );
  }
  if (layout === 'ortho_3') {
    return (
      <svg viewBox="0 0 24 24" className="w-4.5 h-4.5" fill="none" aria-hidden="true">
        <path
          d="M12 3.5 L19.5 7.8 V16.2 L12 20.5 L4.5 16.2 V7.8 Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M12 12 V20.5 M12 12 L19.5 7.8 M12 12 L4.5 7.8"
          stroke="currentColor"
          strokeOpacity="0.72"
          strokeWidth="1.25"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-4.5 h-4.5" fill="none" aria-hidden="true">
      <rect x="2" y="6.5" width="5.6" height="11" rx="1.2" stroke="currentColor" strokeWidth="1.25" />
      <rect x="9.2" y="6.5" width="5.6" height="11" rx="1.2" stroke="currentColor" strokeWidth="1.25" />
      <rect x="16.4" y="6.5" width="5.6" height="11" rx="1.2" stroke="currentColor" strokeWidth="1.25" />
      <line x1="3.4" y1="8.2" x2="6.2" y2="8.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
      <line x1="20.4" y1="9.4" x2="20.4" y2="14.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function MirrorBackingIcon() {
  return (
    <svg viewBox="0 0 22 20" className="w-4.5 h-4" fill="none" aria-hidden="true">
      <line x1="2.5" y1="14.5" x2="19.5" y2="14.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <line x1="5" y1="17.2" x2="7.2" y2="14.8" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.1" />
      <line x1="10" y1="17.2" x2="12.2" y2="14.8" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.1" />
      <line x1="15" y1="17.2" x2="17.2" y2="14.8" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.1" />
      <path
        d="M4.5 6.2 L11 13.5 L17.5 6.2"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 4.2 L11 8.4 L14.5 4.2"
        stroke="currentColor"
        strokeOpacity="0.6"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function LightingButtonIcon({
  kind,
  isVerticalStrip,
}: {
  kind:
    | 'ring'
    | 'square_under'
    | 'point_under'
    | 'strip'
    | 'crossed'
    | 'directional'
    | 'polarized';
  isVerticalStrip?: boolean;
}) {
  if (kind === 'ring') {
    const pts = Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return [12 + 7.8 * Math.cos(a), 12 + 7.8 * Math.sin(a)];
    });
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="7.8" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.1" />
        {pts.map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r="1.35" fill="currentColor" />
        ))}
      </svg>
    );
  }
  if (kind === 'square_under') {
    const coords = [-4.6, 0, 4.6];
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <rect
          x="5.5"
          y="5.5"
          width="13"
          height="13"
          rx="1"
          stroke="currentColor"
          strokeOpacity="0.82"
          strokeWidth="1.35"
        />
        {coords.map((d, idx) => (
          <React.Fragment key={idx}>
            <circle cx={12 + d} cy={2.9} r="1.1" fill="currentColor" />
            <circle cx={21.1} cy={12 + d} r="1.1" fill="currentColor" />
            <circle cx={12 + d} cy={21.1} r="1.1" fill="currentColor" />
            <circle cx={2.9} cy={12 + d} r="1.1" fill="currentColor" />
          </React.Fragment>
        ))}
      </svg>
    );
  }
  if (kind === 'point_under') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="7.8" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.15" />
        <circle cx="12" cy="12" r="4.3" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.05" strokeDasharray="1.8 1.8" />
        <circle cx="12" cy="12" r="2.0" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'strip') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.2" />
        {isVerticalStrip ? (
          <line x1="12" y1="6" x2="12" y2="18" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
        ) : (
          <line x1="6" y1="12" x2="18" y2="12" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
        )}
      </svg>
    );
  }
  if (kind === 'crossed') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.2" />
        <line x1="6.2" y1="12" x2="17.8" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <line x1="12" y1="6.2" x2="12" y2="17.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'directional') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
        <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.2" />
        <line x1="18.2" y1="6.5" x2="18.2" y2="17.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <path
          d="M15.8 12 L9.5 12 M15.2 8.8 L10.6 10.6 M15.2 15.2 L10.6 13.4"
          stroke="currentColor"
          strokeOpacity="0.72"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" strokeOpacity="0.38" strokeWidth="1.2" />
      <path d="M12 4.5 V19.5 M4.5 12 H19.5" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="8.3" cy="8.3" r="1.4" fill="currentColor" fillOpacity="0.65" />
      <circle cx="15.7" cy="15.7" r="1.4" fill="currentColor" fillOpacity="0.65" />
    </svg>
  );
}

function DiodeShutterIcon({ side }: { side: ShutterSide }) {
  return (
    <svg viewBox="0 0 20 20" className="w-4 h-4" fill="none" aria-hidden="true">
      <rect x="3.5" y="3.5" width="13" height="13" rx="2.5" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
      {side === 'top' && (
        <line x1="5.5" y1="3.5" x2="14.5" y2="3.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      )}
      {side === 'right' && (
        <line x1="16.5" y1="5.5" x2="16.5" y2="14.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      )}
      {side === 'bottom' && (
        <line x1="5.5" y1="16.5" x2="14.5" y2="16.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      )}
      {side === 'left' && (
        <line x1="3.5" y1="5.5" x2="3.5" y2="14.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      )}
    </svg>
  );
}

function ShapeSvgIcon({ shape }: { shape: FerroMagnetShape }) {
  if (shape === 'cylinder') {
    return (
      <svg viewBox="0 0 28 24" className="w-5 h-4.5" fill="none" aria-hidden="true">
        <circle cx="14" cy="12" r="7.2" fill="#EF4444" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="14" cy="12" r="1.7" fill="currentColor" />
      </svg>
    );
  }
  if (shape === 'ring') {
    return (
      <svg viewBox="0 0 28 24" className="w-5 h-4.5" fill="none" aria-hidden="true">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M14 19.8 A7.8 7.8 0 1 0 14 4.2 A7.8 7.8 0 1 0 14 19.8 Z M14 15.8 A3.8 3.8 0 1 1 14 8.2 A3.8 3.8 0 1 1 14 15.8 Z"
          fill="#38BDF8"
          fillOpacity="0.32"
        />
        <circle cx="14" cy="12" r="7.8" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="14" cy="12" r="3.8" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    );
  }
  if (shape === 'cuboid') {
    return (
      <svg viewBox="0 0 28 24" className="w-5 h-4.5" fill="none" aria-hidden="true">
        <rect x="3.5" y="7" width="10.5" height="10" fill="#2563EB" fillOpacity="0.65" />
        <rect x="14" y="7" width="10.5" height="10" fill="#EF4444" fillOpacity="0.65" />
        <rect x="3.5" y="7" width="21" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  if (shape === 'cube') {
    return (
      <svg viewBox="0 0 28 24" className="w-5 h-4.5" fill="none" aria-hidden="true">
        <rect x="7" y="5" width="7" height="14" fill="#2563EB" fillOpacity="0.65" />
        <rect x="14" y="5" width="7" height="14" fill="#EF4444" fillOpacity="0.65" />
        <rect x="7" y="5" width="14" height="14" rx="1.4" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    );
  }
  if (shape === 'sphere') {
    return (
      <svg viewBox="0 0 28 24" className="w-5 h-4.5" fill="none" aria-hidden="true">
        <path
          d="M14 4.5 A7.5 7.5 0 0 0 14 19.5 A3.2 7.5 0 0 1 14 4.5 Z"
          fill="#2563EB"
          fillOpacity="0.72"
        />
        <path
          d="M14 4.5 A7.5 7.5 0 0 1 14 19.5 A3.2 7.5 0 0 0 14 4.5 Z"
          fill="#EF4444"
          fillOpacity="0.72"
        />
        <circle cx="14" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.55" />
        <circle cx="11.2" cy="9.1" r="1.4" fill="#FFFFFF" fillOpacity="0.55" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 24" className="w-5 h-4.5" fill="none" aria-hidden="true">
      <path
        d="M6.2 4.8 V12.2 A7.8 7.8 0 0 0 14 20 V16.2 A4 4 0 0 1 10 12.2 V4.8 Z"
        fill="#2563EB"
        fillOpacity="0.7"
      />
      <path
        d="M21.8 4.8 V12.2 A7.8 7.8 0 0 1 14 20 V16.2 A4 4 0 0 0 18 12.2 V4.8 Z"
        fill="#EF4444"
        fillOpacity="0.7"
      />
      <path
        d="M6.2 4.8 V12.2 A7.8 7.8 0 0 0 21.8 12.2 V4.8 H18 V12.2 A4 4 0 0 1 10 12.2 V4.8 Z"
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const EMPTY_GRID = computeFerroFieldGrid([], true, 16, 16, 'circle', 'xy');

const DEFAULT_FERRO_OPTICS: FerroOpticsConfig = {
  mode: 'darkfield_ring',
  lensShape: 'circle',
  colorId: 'white',
  stripOffsetMm: 0,
  directionalAngleDeg: 0,
  directionalSectorDeg: 42,
  polarizerAngleDeg: 0,
  sharpness: 1.0,
  exposure: 1.15,
  observerHeightMm: 200,
  ledCount: 36,
  onGlass: true,
  mirrorBacked: false,
  glassMilkiness: 0,
  ringShutters: {
    top: true,
    right: true,
    bottom: true,
    left: true,
  },
  filmRefractiveIndex: 1.47,
  filmConfinement: 0.42,
  critFieldGauss: 0.85,
  helicalFieldTwist: 0,
  faradayGyrotropy: 0,
  braggDispersion: 0,
};

type FerroAxisSidesMap = Record<FerroAxisId, FerroAxisSide>;

const PERSISTED_FERRO_SCHEMA_VERSION = 6;

interface PersistedFerrocellState {
  schemaVersion?: number;
  magnets: FerroMagnet[];
  selectedMagnetId: string | null;
  activePresetId: string;
  workspaceLayout: FerroWorkspaceLayout;
  optics: FerroOpticsConfig;
  snapEnabled: boolean;
  axisSides?: FerroAxisSidesMap;
}

export interface FerrocellWorkspaceProps {
  sharedMagnets?: FerroMagnet[] | null;
  sharedPresetId?: string | null;
  sharedTransferRevision?: number;
  onSharedMagnetsChange?: (magnets: FerroMagnet[], activePresetId: string) => void;
  externalExperimentRequest?: ZlecenieEksperymentuMagnetycznego | null;
}

export const FerrocellWorkspace: React.FC<FerrocellWorkspaceProps> = ({
  sharedMagnets,
  sharedPresetId,
  sharedTransferRevision = 0,
  onSharedMagnetsChange,
  externalExperimentRequest,
}) => {
  const initialSaved = useMemo(() => {
    const raw = loadPersistedState<PersistedFerrocellState>(STORAGE_KEYS.ferrocell);
    return raw?.schemaVersion === PERSISTED_FERRO_SCHEMA_VERSION ? raw : null;
  }, []);

  const [magnets, setMagnets] = useState<FerroMagnet[]>(() =>
    Array.isArray(sharedMagnets) && sharedMagnets.length > 0
      ? sharedMagnets.map((m) => ({ ...m }))
      : Array.isArray(initialSaved?.magnets)
        ? initialSaved.magnets.map((m) => ({ ...m }))
        : FERRO_EXPERIMENT_PRESETS[0].magnets.map((m) => ({ ...m }))
  );
  const [selectedMagnetId, setSelectedMagnetId] = useState<string | null>(() => {
    if (Array.isArray(sharedMagnets) && sharedMagnets.length > 0) {
      return sharedMagnets.length === 1 ? sharedMagnets[0].id : null;
    }
    if (initialSaved && 'selectedMagnetId' in initialSaved) {
      return initialSaved.selectedMagnetId ?? null;
    }
    return FERRO_EXPERIMENT_PRESETS[0].magnets[0].id;
  });
  const [activePresetId, setActivePresetId] = useState<string>(() =>
    typeof sharedPresetId === 'string' && sharedPresetId.length > 0
      ? sharedPresetId
      : typeof initialSaved?.activePresetId === 'string'
        ? initialSaved.activePresetId
        : FERRO_EXPERIMENT_PRESETS[0].id
  );
  const lastAppliedTransferRevRef = useRef<number>(sharedTransferRevision);

  useEffect(() => {
    if (
      sharedTransferRevision !== lastAppliedTransferRevRef.current &&
      Array.isArray(sharedMagnets)
    ) {
      lastAppliedTransferRevRef.current = sharedTransferRevision;
      setMagnets(sharedMagnets.map((m) => ({ ...m })));
      setSelectedMagnetId(sharedMagnets.length === 1 ? sharedMagnets[0].id : null);
      if (typeof sharedPresetId === 'string' && sharedPresetId.length > 0) {
        setActivePresetId(sharedPresetId);
      }
    }
  }, [sharedMagnets, sharedPresetId, sharedTransferRevision]);

  const [workspaceLayout, setWorkspaceLayout] = useState<FerroWorkspaceLayout>(() =>
    initialSaved?.workspaceLayout === 'single' ||
    initialSaved?.workspaceLayout === 'ortho_2' ||
    initialSaved?.workspaceLayout === 'ortho_3' ||
    initialSaved?.workspaceLayout === 'salcuni_3'
      ? initialSaved.workspaceLayout
      : 'single'
  );

  const [optics, setOptics] = useState<FerroOpticsConfig>(() => {
    const savedColor = initialSaved?.optics?.colorId;
    const safeColorId: FerroLedColorId = savedColor ?? DEFAULT_FERRO_OPTICS.colorId;
    const savedMilk = initialSaved?.optics?.glassMilkiness;
    return {
      ...DEFAULT_FERRO_OPTICS,
      ...(initialSaved?.optics ?? {}),
      colorId: safeColorId,
      glassMilkiness:
        typeof savedMilk === 'number' && Number.isFinite(savedMilk)
          ? Math.max(0, Math.min(1, savedMilk))
          : 0,
      ringShutters: {
        ...DEFAULT_FERRO_OPTICS.ringShutters!,
        ...(initialSaved?.optics?.ringShutters ?? {}),
      },
    };
  });

  const [snapEnabled, setSnapEnabled] = useState<boolean>(() =>
    typeof initialSaved?.snapEnabled === 'boolean' ? initialSaved.snapEnabled : true
  );

  const [axisSides, setAxisSides] = useState<FerroAxisSidesMap>(() => ({
    x: initialSaved?.axisSides?.x === -1 ? -1 : 1,
    y: initialSaved?.axisSides?.y === -1 ? -1 : 1,
    z: initialSaved?.axisSides?.z === -1 ? -1 : 1,
  }));

  const [pendingShape, setPendingShape] = useState<FerroMagnetShape | null>(null);

  const flipAxisSide = useCallback((axis: FerroAxisId) => {
    setAxisSides((prev) => ({
      ...prev,
      [axis]: (prev[axis] === 1 ? -1 : 1) as FerroAxisSide,
    }));
  }, []);

  useEffect(() => {
    savePersistedState<PersistedFerrocellState>(STORAGE_KEYS.ferrocell, {
      schemaVersion: PERSISTED_FERRO_SCHEMA_VERSION,
      magnets,
      selectedMagnetId,
      activePresetId,
      workspaceLayout,
      optics,
      snapEnabled,
      axisSides,
    });
    onSharedMagnetsChange?.(magnets, activePresetId);
  }, [
    magnets,
    selectedMagnetId,
    activePresetId,
    workspaceLayout,
    optics,
    snapEnabled,
    axisSides,
    onSharedMagnetsChange,
  ]);

  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isSliding, setIsSliding] = useState<boolean>(false);
  const sliderTimerRef = useRef<number | null>(null);

  const pulseSliding = useCallback(() => {
    setIsSliding(true);
    if (sliderTimerRef.current !== null) {
      window.clearTimeout(sliderTimerRef.current);
    }
    sliderTimerRef.current = window.setTimeout(() => {
      sliderTimerRef.current = null;
      setIsSliding(false);
    }, 110);
  }, []);

  useEffect(() => {
    return () => {
      if (sliderTimerRef.current !== null) {
        window.clearTimeout(sliderTimerRef.current);
      }
    };
  }, []);

  const isInteractive = isDragging || isSliding;
  const gridRes = useMemo(() => {
    if (workspaceLayout === 'ortho_3') return isInteractive ? 76 : 136;
    if (workspaceLayout === 'ortho_2') return isInteractive ? 84 : 156;
    if (workspaceLayout === 'salcuni_3') return isInteractive ? 92 : 180;
    return isInteractive ? 96 : 196;
  }, [workspaceLayout, isInteractive]);

  const lensShape = optics.lensShape ?? 'circle';

  const planeX = useMemo(() => getFerroViewPlane('x', axisSides.x), [axisSides.x]);
  const planeY = useMemo(() => getFerroViewPlane('y', axisSides.y), [axisSides.y]);
  const planeZ = useMemo(() => getFerroViewPlane('z', axisSides.z), [axisSides.z]);

  const gridZ = useMemo(
    () => computeFerroFieldGrid(magnets, optics.onGlass, gridRes, gridRes, lensShape, planeZ),
    [magnets, optics.onGlass, gridRes, lensShape, planeZ]
  );

  const needsX = workspaceLayout === 'ortho_2' || workspaceLayout === 'ortho_3';
  const gridX = useMemo(
    () =>
      needsX
        ? computeFerroFieldGrid(magnets, optics.onGlass, gridRes, gridRes, lensShape, planeX)
        : EMPTY_GRID,
    [needsX, magnets, optics.onGlass, gridRes, lensShape, planeX]
  );

  const needsY = workspaceLayout === 'ortho_3';
  const gridY = useMemo(
    () =>
      needsY
        ? computeFerroFieldGrid(magnets, optics.onGlass, gridRes, gridRes, lensShape, planeY)
        : EMPTY_GRID,
    [needsY, magnets, optics.onGlass, gridRes, lensShape, planeY]
  );

  const salcuniOptics = useMemo(
    () =>
      workspaceLayout === 'salcuni_3'
        ? computeSalcuniDecompositionOptics(magnets, selectedMagnetId, optics, planeZ)
        : null,
    [workspaceLayout, magnets, selectedMagnetId, optics, planeZ]
  );

  const selectedMagnet = useMemo(
    () => magnets.find((m) => m.id === selectedMagnetId) ?? null,
    [magnets, selectedMagnetId]
  );

  const updateOptics = (patch: Partial<FerroOpticsConfig>) => {
    setOptics((prev) => ({ ...prev, ...patch }));
  };

  const toggleShutter = (side: ShutterSide) => {
    setOptics((prev) => {
      const cur = prev.ringShutters ?? {
        top: true,
        right: true,
        bottom: true,
        left: true,
      };
      return {
        ...prev,
        ringShutters: {
          ...cur,
          [side]: !cur[side],
        },
      };
    });
  };

  const lastHandledExternalTimestampRef = useRef<number>(0);

  useEffect(() => {
    if (
      !externalExperimentRequest ||
      externalExperimentRequest.podzakladka !== 'soczewka' ||
      externalExperimentRequest.znacznikCzasu === lastHandledExternalTimestampRef.current
    ) {
      return;
    }
    lastHandledExternalTimestampRef.current = externalExperimentRequest.znacznikCzasu;

    if (externalExperimentRequest.presetId) {
      const preset = FERRO_EXPERIMENT_PRESETS.find(
        (p) => p.id === externalExperimentRequest.presetId
      );
      if (preset) {
        const cloned = preset.magnets.map((m) => ({ ...m }));
        setPendingShape(null);
        setActivePresetId(preset.id);
        setMagnets(cloned);
        setSelectedMagnetId(cloned.length === 1 ? cloned[0].id : null);
        setOptics((prev) => {
          const recColor = preset.recommendedOptics?.colorId;
          const safeRecColor =
            recColor ?? (preset.group === 'wheeler' ? 'amber_red' : prev.colorId);
          return {
            ...prev,
            mode:
              externalExperimentRequest.trybOptycznySoczewki ??
              preset.recommendedOptics?.mode ??
              preset.recommendedMode ??
              'darkfield_ring',
            lensShape: preset.recommendedOptics?.lensShape ?? prev.lensShape,
            colorId: safeRecColor,
            onGlass:
              preset.recommendedOptics?.onGlass !== undefined
                ? preset.recommendedOptics.onGlass
                : prev.onGlass,
            mirrorBacked:
              externalExperimentRequest.lustroPodSpodem !== undefined
                ? externalExperimentRequest.lustroPodSpodem
                : preset.recommendedOptics?.mirrorBacked ?? false,
            observerTiltDeg:
              externalExperimentRequest.katObserwatoraSoczewkiDeg !== undefined
                ? externalExperimentRequest.katObserwatoraSoczewkiDeg
                : prev.observerTiltDeg ?? 0,
            showMobiusInversionOverlay:
              externalExperimentRequest.nakladkaInwersjiMobiusa !== undefined
                ? externalExperimentRequest.nakladkaInwersjiMobiusa
                : prev.showMobiusInversionOverlay ?? false,
          };
        });
        return;
      }
    }

    if (
      externalExperimentRequest.trybOptycznySoczewki !== undefined ||
      externalExperimentRequest.lustroPodSpodem !== undefined ||
      externalExperimentRequest.katObserwatoraSoczewkiDeg !== undefined ||
      externalExperimentRequest.nakladkaInwersjiMobiusa !== undefined
    ) {
      setOptics((prev) => ({
        ...prev,
        ...(externalExperimentRequest.trybOptycznySoczewki
          ? { mode: externalExperimentRequest.trybOptycznySoczewki }
          : {}),
        ...(externalExperimentRequest.lustroPodSpodem !== undefined
          ? { mirrorBacked: externalExperimentRequest.lustroPodSpodem }
          : {}),
        ...(externalExperimentRequest.katObserwatoraSoczewkiDeg !== undefined
          ? { observerTiltDeg: externalExperimentRequest.katObserwatoraSoczewkiDeg }
          : {}),
        ...(externalExperimentRequest.nakladkaInwersjiMobiusa !== undefined
          ? { showMobiusInversionOverlay: externalExperimentRequest.nakladkaInwersjiMobiusa }
          : {}),
      }));
    }
  }, [externalExperimentRequest]);

  const handleSelectPreset = (presetId: string) => {
    const preset = FERRO_EXPERIMENT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const cloned = preset.magnets.map((m) => ({ ...m }));
    setPendingShape(null);
    setActivePresetId(preset.id);
    setMagnets(cloned);
    // Dla układów wielomagnesowych pozostawiamy brak pojedynczego zaznaczenia, aby rozkład 3 kierunków światła liczył oś symetrii całego zespołu
    setSelectedMagnetId(cloned.length === 1 ? cloned[0].id : null);
    setOptics((prev) => {
      const recColor = preset.recommendedOptics?.colorId;
      const safeRecColor =
        recColor ?? (preset.group === 'wheeler' ? 'amber_red' : prev.colorId);
      return {
        ...prev,
        mode: preset.recommendedOptics?.mode ?? preset.recommendedMode ?? 'darkfield_ring',
        lensShape: preset.recommendedOptics?.lensShape ?? prev.lensShape,
        colorId: safeRecColor,
        onGlass:
          preset.recommendedOptics?.onGlass !== undefined
            ? preset.recommendedOptics.onGlass
            : true,
        helicalFieldTwist:
          preset.recommendedOptics?.helicalFieldTwist !== undefined
            ? preset.recommendedOptics.helicalFieldTwist
            : preset.group === 'wheeler'
              ? 0.25
              : 0,
        ringShutters: { top: true, right: true, bottom: true, left: true },
        ledActiveMask: undefined,
      };
    });
  };

  const handleUpdateMagnet = (id: string, patch: Partial<FerroMagnet>) => {
    setActivePresetId('custom');
    setMagnets((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const handlePlacePendingShape = useCallback(
    (shape: FerroMagnetShape, uMm: number, vScreenMm: number, plane: FerroViewPlane) => {
      const refZ =
        selectedMagnet?.z ??
        (magnets.length > 0 ? magnets[magnets.length - 1].z ?? 0 : 0);

      if (plane === 'xy' || plane === 'xy_back') {
        const rawX = plane === 'xy_back' ? -uMm : uMm;
        const rawY = vScreenMm;
        const newMag = createStandardFerroMagnet(
          shape,
          Math.round(rawX * 10) / 10,
          Math.round(rawY * 10) / 10,
          refZ
        );
        const resolved = resolveMagnetDragInteraction(
          [...magnets, newMag],
          newMag.id,
          rawX,
          rawY,
          snapEnabled,
          lensShape,
          refZ
        );
        setActivePresetId('custom');
        setMagnets(resolved);
        setSelectedMagnetId(newMag.id);
        setPendingShape(null);
        return;
      }

      const prevMaxHz = magnets.reduce(
        (acc, item) => Math.max(acc, getMagnet3DBounds(item).localHalfZ),
        0
      );
      const probeBounds = getMagnet3DBounds(createStandardFerroMagnet(shape, 0, 0, 0));
      const maxHzAfter = Math.max(prevMaxHz, probeBounds.localHalfZ);
      const baseCzOffset = maxHzAfter - probeBounds.localHalfZ;

      if (plane === 'xz' || plane === 'zy') {
        const uFrontDir = plane === 'xz' ? 1 : -1;
        const nextY = Math.max(-82, Math.min(82, Math.round(vScreenMm * 10) / 10));
        let nextZ = Math.max(
          -75,
          Math.min(75, Math.round((uFrontDir * uMm - baseCzOffset) * 10) / 10)
        );
        if (Math.abs(nextZ) <= 0.5) nextZ = 0;
        const refX = selectedMagnet?.x ?? 0;
        const newMag = createStandardFerroMagnet(shape, refX, nextY, nextZ);
        const resolved = resolveMagnetDragInteraction(
          [...magnets, newMag],
          newMag.id,
          refX,
          nextY,
          snapEnabled,
          lensShape,
          nextZ
        );
        setActivePresetId('custom');
        setMagnets(resolved);
        setSelectedMagnetId(newMag.id);
        setPendingShape(null);
        return;
      }

      const sideSign = plane === 'yx_top' ? 1 : -1;
      const nextX = Math.max(-82, Math.min(82, Math.round(uMm * 10) / 10));
      let nextZ = Math.max(
        -75,
        Math.min(75, Math.round((sideSign * vScreenMm - baseCzOffset) * 10) / 10)
      );
      if (Math.abs(nextZ) <= 0.5) nextZ = 0;
      const refY = selectedMagnet?.y ?? 0;
      const newMag = createStandardFerroMagnet(shape, nextX, refY, nextZ);
      const resolved = resolveMagnetDragInteraction(
        [...magnets, newMag],
        newMag.id,
        nextX,
        refY,
        snapEnabled,
        lensShape,
        nextZ
      );
      setActivePresetId('custom');
      setMagnets(resolved);
      setSelectedMagnetId(newMag.id);
      setPendingShape(null);
    },
    [lensShape, magnets, selectedMagnet, snapEnabled]
  );

  const handleCancelPendingShape = useCallback(() => {
    setPendingShape(null);
  }, []);

  const handleSetMagnetsFromCanvas = useCallback((next: FerroMagnet[]) => {
    setActivePresetId('custom');
    setMagnets(next);
  }, []);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedMagnetId) return;
    setActivePresetId('custom');
    setMagnets((prev) => prev.filter((m) => m.id !== selectedMagnetId));
    setSelectedMagnetId(null);
    setIsDragging(false);
  }, [selectedMagnetId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'Escape' && pendingShape) {
        e.preventDefault();
        setPendingShape(null);
        return;
      }
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      if (!selectedMagnetId) return;

      const el = e.target as HTMLElement | null;
      if (el) {
        if (el.tagName === 'TEXTAREA' || el.isContentEditable) return;
        if (
          el.tagName === 'INPUT' &&
          (el as HTMLInputElement).type !== 'range' &&
          (el as HTMLInputElement).type !== 'button' &&
          (el as HTMLInputElement).type !== 'checkbox'
        ) {
          return;
        }
      }

      e.preventDefault();
      handleDeleteSelected();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedMagnetId, pendingShape, handleDeleteSelected]);

  const isSingleStrip =
    optics.mode === 'darkfield_strip_h' || optics.mode === 'darkfield_strip_v';
  const isStripMode = isSingleStrip || optics.mode === 'darkfield_crossed';
  const shutters = optics.ringShutters ?? {
    top: true,
    right: true,
    bottom: true,
    left: true,
  };
  const mirrorOn = Boolean(optics.mirrorBacked);

  const handleSelectStrip = () => {
    if (optics.mode === 'darkfield_strip_h') {
      updateOptics({ mode: 'darkfield_strip_v' as FerroOpticalMode });
    } else {
      updateOptics({ mode: 'darkfield_strip_h' as FerroOpticalMode });
    }
  };

  const mirrorButton = (
    <button
      type="button"
      aria-pressed={mirrorOn}
      aria-label="Lustro pod soczewką: wielokrotne odbicia wstęg w głąb"
      title={
        mirrorOn
          ? 'Lustro pod soczewką: WŁ. (głębokie wtórne odbicia wstęg)'
          : 'Lustro pod soczewką: WYŁ.'
      }
      onClick={() => updateOptics({ mirrorBacked: !mirrorOn })}
      className={`h-8 rounded-lg px-2 flex items-center justify-center border transition shrink-0 ${
        mirrorOn
          ? 'bg-amber-500/20 border-amber-400/80 text-amber-200'
          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
      }`}
    >
      <MirrorBackingIcon />
    </button>
  );

  const onGlassToggleButton = (
    <button
      type="button"
      aria-pressed={optics.onGlass}
      aria-label={
        optics.onGlass
          ? 'Magnes na szkle (widoczny zarys magnesu)'
          : 'Magnes pod szkłem (ukryty zarys, ciemna plama nad biegunem)'
      }
      title={
        optics.onGlass
          ? 'Magnes na szkle — widoczny zarys magnesów (kliknij, aby przełożyć pod szkło)'
          : 'Magnes pod szkłem — ukryty zarys i ciemna plama nad biegunem (kliknij, aby położyć na szkle)'
      }
      onClick={() => updateOptics({ onGlass: !optics.onGlass })}
      className={`h-8 px-3 rounded-lg border text-xs font-medium flex items-center gap-2 transition ${
        optics.onGlass
          ? 'bg-sky-500/20 border-sky-400 text-sky-100'
          : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-sky-400/70 hover:text-white'
      }`}
    >
      <svg viewBox="0 0 24 20" className="w-5 h-4 shrink-0" fill="none" aria-hidden="true">
        {optics.onGlass ? (
          <>
            <rect x="4.5" y="4" width="7.5" height="6.5" fill="#3B82F6" fillOpacity="0.8" />
            <rect x="12" y="4" width="7.5" height="6.5" fill="#EF4444" fillOpacity="0.8" />
            <rect x="4.5" y="4" width="15" height="6.5" rx="1" stroke="currentColor" strokeWidth="1.25" />
            <line x1="2" y1="13.5" x2="22" y2="13.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          </>
        ) : (
          <>
            <line x1="2" y1="7.2" x2="22" y2="7.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            <rect
              x="4.5"
              y="10.2"
              width="15"
              height="6.5"
              rx="1"
              stroke="currentColor"
              strokeOpacity="0.75"
              strokeWidth="1.25"
              strokeDasharray="2.2 1.8"
            />
          </>
        )}
      </svg>
      <span>{optics.onGlass ? 'Magnes na szkle' : 'Magnes pod szkłem'}</span>
    </button>
  );

  const snapToggleButton = (
    <button
      type="button"
      aria-pressed={snapEnabled}
      aria-label="Oddziaływanie magnesów: przyciąganie N–S i odpychanie N–N"
      title={
        snapEnabled
          ? 'Oddziaływanie magnesów (przyciąganie N–S i odpychanie N–N): WŁ.'
          : 'Oddziaływanie magnesów: WYŁ. (swobodne przesuwanie)'
      }
      onClick={() => setSnapEnabled((s) => !s)}
      className={`h-8 px-3 rounded-lg border text-xs font-medium flex items-center gap-2 transition ${
        snapEnabled
          ? 'bg-emerald-500/20 border-emerald-400/85 text-emerald-100'
          : 'bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200'
      }`}
    >
      <Magnet className="w-3.5 h-3.5 shrink-0" />
      <span>{snapEnabled ? 'Oddziaływanie: WŁ.' : 'Oddziaływanie: WYŁ.'}</span>
    </button>
  );

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col lg:flex-row items-stretch gap-3 p-2.5 overflow-y-auto lg:overflow-hidden">
      {/* SCENA GŁÓWNA: Pojedyncza soczewka (oś Z), 2 prostopadłe soczewki (Z i X), 3 prostopadłe soczewki (X, Y, Z) lub rozkład 3 kierunków światła */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5">
        {workspaceLayout !== 'single' && (
          <div className="w-full flex items-center justify-between gap-2 px-1 shrink-0">
            {onGlassToggleButton}
            {snapToggleButton}
          </div>
        )}

        {workspaceLayout === 'single' && (
          <FerrocellCanvas
            magnets={magnets}
            selectedMagnetId={selectedMagnetId}
            onSelectMagnet={setSelectedMagnetId}
            onUpdateMagnet={handleUpdateMagnet}
            onSetMagnets={handleSetMagnetsFromCanvas}
            onInteractionChange={setIsDragging}
            grid={gridZ}
            optics={optics}
            snapEnabled={snapEnabled}
            plane={planeZ}
            axisLabel="Z"
            sideFlipped={axisSides.z === -1}
            onFlipSide={() => flipAxisSide('z')}
            headerLeft={onGlassToggleButton}
            headerRight={snapToggleButton}
            pendingShape={pendingShape}
            onPlacePendingShape={handlePlacePendingShape}
            onCancelPendingShape={handleCancelPendingShape}
          />
        )}

        {workspaceLayout === 'ortho_2' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full h-full min-h-0 items-center justify-items-center">
            <FerrocellCanvas
              magnets={magnets}
              selectedMagnetId={selectedMagnetId}
              onSelectMagnet={setSelectedMagnetId}
              onUpdateMagnet={handleUpdateMagnet}
              onSetMagnets={handleSetMagnetsFromCanvas}
              onInteractionChange={setIsDragging}
              grid={gridZ}
              optics={optics}
              snapEnabled={snapEnabled}
              plane={planeZ}
              axisLabel="Z"
              sideFlipped={axisSides.z === -1}
              onFlipSide={() => flipAxisSide('z')}
              pendingShape={pendingShape}
              onPlacePendingShape={handlePlacePendingShape}
              onCancelPendingShape={handleCancelPendingShape}
              compact
            />
            <FerrocellCanvas
              magnets={magnets}
              selectedMagnetId={selectedMagnetId}
              onSelectMagnet={setSelectedMagnetId}
              onUpdateMagnet={handleUpdateMagnet}
              onSetMagnets={handleSetMagnetsFromCanvas}
              onInteractionChange={setIsDragging}
              grid={gridX}
              optics={optics}
              snapEnabled={snapEnabled}
              plane={planeX}
              axisLabel="X"
              sideFlipped={axisSides.x === -1}
              onFlipSide={() => flipAxisSide('x')}
              pendingShape={pendingShape}
              onPlacePendingShape={handlePlacePendingShape}
              onCancelPendingShape={handleCancelPendingShape}
              compact
            />
          </div>
        )}

        {workspaceLayout === 'ortho_3' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 w-full h-full min-h-0 items-center justify-items-center">
            <FerrocellCanvas
              magnets={magnets}
              selectedMagnetId={selectedMagnetId}
              onSelectMagnet={setSelectedMagnetId}
              onUpdateMagnet={handleUpdateMagnet}
              onSetMagnets={handleSetMagnetsFromCanvas}
              onInteractionChange={setIsDragging}
              grid={gridX}
              optics={optics}
              snapEnabled={snapEnabled}
              plane={planeX}
              axisLabel="X"
              sideFlipped={axisSides.x === -1}
              onFlipSide={() => flipAxisSide('x')}
              pendingShape={pendingShape}
              onPlacePendingShape={handlePlacePendingShape}
              onCancelPendingShape={handleCancelPendingShape}
              compact
            />
            <FerrocellCanvas
              magnets={magnets}
              selectedMagnetId={selectedMagnetId}
              onSelectMagnet={setSelectedMagnetId}
              onUpdateMagnet={handleUpdateMagnet}
              onSetMagnets={handleSetMagnetsFromCanvas}
              onInteractionChange={setIsDragging}
              grid={gridY}
              optics={optics}
              snapEnabled={snapEnabled}
              plane={planeY}
              axisLabel="Y"
              sideFlipped={axisSides.y === -1}
              onFlipSide={() => flipAxisSide('y')}
              pendingShape={pendingShape}
              onPlacePendingShape={handlePlacePendingShape}
              onCancelPendingShape={handleCancelPendingShape}
              compact
            />
            <FerrocellCanvas
              magnets={magnets}
              selectedMagnetId={selectedMagnetId}
              onSelectMagnet={setSelectedMagnetId}
              onUpdateMagnet={handleUpdateMagnet}
              onSetMagnets={handleSetMagnetsFromCanvas}
              onInteractionChange={setIsDragging}
              grid={gridZ}
              optics={optics}
              snapEnabled={snapEnabled}
              plane={planeZ}
              axisLabel="Z"
              sideFlipped={axisSides.z === -1}
              onFlipSide={() => flipAxisSide('z')}
              pendingShape={pendingShape}
              onPlacePendingShape={handlePlacePendingShape}
              onCancelPendingShape={handleCancelPendingShape}
              compact
            />
          </div>
        )}

        {workspaceLayout === 'salcuni_3' && salcuniOptics && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 w-full h-full min-h-0 items-center justify-items-center">
            <FerrocellCanvas
              magnets={magnets}
              selectedMagnetId={selectedMagnetId}
              onSelectMagnet={setSelectedMagnetId}
              onUpdateMagnet={handleUpdateMagnet}
              onSetMagnets={handleSetMagnetsFromCanvas}
              onInteractionChange={setIsDragging}
              grid={gridZ}
              optics={salcuniOptics.parallel}
              snapEnabled={snapEnabled}
              plane={planeZ}
              axisLabel="Z"
              sideFlipped={axisSides.z === -1}
              onFlipSide={() => flipAxisSide('z')}
              pendingShape={pendingShape}
              onPlacePendingShape={handlePlacePendingShape}
              onCancelPendingShape={handleCancelPendingShape}
              caption="Światło równolegle do osi"
              compact
            />
            <FerrocellCanvas
              magnets={magnets}
              selectedMagnetId={selectedMagnetId}
              onSelectMagnet={setSelectedMagnetId}
              onUpdateMagnet={handleUpdateMagnet}
              onSetMagnets={handleSetMagnetsFromCanvas}
              onInteractionChange={setIsDragging}
              grid={gridZ}
              optics={salcuniOptics.full}
              snapEnabled={snapEnabled}
              plane={planeZ}
              axisLabel="Z"
              sideFlipped={axisSides.z === -1}
              onFlipSide={() => flipAxisSide('z')}
              pendingShape={pendingShape}
              onPlacePendingShape={handlePlacePendingShape}
              onCancelPendingShape={handleCancelPendingShape}
              caption="Światło ze wszystkich stron"
              compact
            />
            <FerrocellCanvas
              magnets={magnets}
              selectedMagnetId={selectedMagnetId}
              onSelectMagnet={setSelectedMagnetId}
              onUpdateMagnet={handleUpdateMagnet}
              onSetMagnets={handleSetMagnetsFromCanvas}
              onInteractionChange={setIsDragging}
              grid={gridZ}
              optics={salcuniOptics.perpendicular}
              snapEnabled={snapEnabled}
              plane={planeZ}
              axisLabel="Z"
              sideFlipped={axisSides.z === -1}
              onFlipSide={() => flipAxisSide('z')}
              pendingShape={pendingShape}
              onPlacePendingShape={handlePlacePendingShape}
              onCancelPendingShape={handleCancelPendingShape}
              caption="Światło prostopadle do osi"
              compact
            />
          </div>
        )}
      </div>

      {/* PRAWY PANEL IKONOWY */}
      <aside className="w-full lg:w-64 shrink-0 bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col gap-3 lg:overflow-y-auto">
        {/* 0. Przełącznik układu soczewek (1 soczewka Z / 2 soczewki Z i X / 3 soczewki X, Y, Z / rozkład 3 kierunków światła) */}
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              {
                id: 'single' as FerroWorkspaceLayout,
                label: 'Pojedyncza soczewka (oś Z)',
              },
              {
                id: 'ortho_2' as FerroWorkspaceLayout,
                label: 'Dwie prostopadłe soczewki (osie Z i X)',
              },
              {
                id: 'ortho_3' as FerroWorkspaceLayout,
                label: 'Trzy prostopadłe soczewki (osie X, Y, Z)',
              },
              {
                id: 'salcuni_3' as FerroWorkspaceLayout,
                label: 'Rozkład kierunków światła: równolegle do osi, pełne i prostopadle do osi',
              },
            ]
          ).map((item) => {
            const active = workspaceLayout === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                aria-label={item.label}
                title={item.label}
                onClick={() => setWorkspaceLayout(item.id)}
                className={`h-8 rounded-lg flex items-center justify-center border transition ${
                  active
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-100'
                }`}
              >
                <WorkspaceLayoutIcon layout={item.id} />
              </button>
            );
          })}
        </div>

        {/* 0B. Wybór gotowego układu badawczego */}
        <div className="pt-2 border-t border-slate-800">
          <label htmlFor="preset-select" className="sr-only">
            Wybierz gotowy układ badawczy
          </label>
          <select
            id="preset-select"
            value={activePresetId}
            onChange={(e) => {
              if (e.target.value !== 'custom') {
                handleSelectPreset(e.target.value);
              }
            }}
            title="Gotowe układy badawcze"
            className="w-full h-8 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-sky-400 focus:outline-none px-2 text-xs text-slate-200 truncate"
          >
            {activePresetId === 'custom' && (
              <option value="custom">Własny układ na stole</option>
            )}
            <optgroup label="Układy podstawowe i wielobiegunowe">
              {FERRO_EXPERIMENT_PRESETS.filter((p) => p.group !== 'wheeler').map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </optgroup>
            <optgroup label="Układy specyficzne Kena Wheelera">
              {FERRO_EXPERIMENT_PRESETS.filter((p) => p.group === 'wheeler').map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        {/* 1. Oświetlenie, wybór kształtu soczewki, barwy diod, przesłony oraz lustro pod soczewką */}
        <div className="pt-2.5 border-t border-slate-800 space-y-2">
          <div className="grid grid-cols-7 gap-1">
            <button
              type="button"
              aria-label="Okrągła soczewka — oświetlenie po obwodzie"
              title="Okrągła soczewka — oświetlenie po obwodzie"
              onClick={() => updateOptics({ mode: 'darkfield_ring', lensShape: 'circle' })}
              className={`h-9 rounded-lg flex items-center justify-center border transition ${
                optics.mode === 'darkfield_ring' && lensShape === 'circle'
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-100'
              }`}
            >
              <LightingButtonIcon kind="ring" />
            </button>

            <button
              type="button"
              aria-label="Kwadratowa soczewka — światło po 4 bokach od dołu"
              title="Kwadratowa soczewka — światło po 4 bokach od dołu"
              onClick={() => updateOptics({ mode: 'darkfield_ring', lensShape: 'square' })}
              className={`h-9 rounded-lg flex items-center justify-center border transition ${
                optics.mode === 'darkfield_ring' && lensShape === 'square'
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-100'
              }`}
            >
              <LightingButtonIcon kind="square_under" />
            </button>

            <button
              type="button"
              aria-label="Punktowe źródło pod środkiem soczewki — test horocyklu"
              title="Punktowe źródło pod środkiem soczewki — pojedyncza dioda centralna (horocykl)"
              onClick={() => updateOptics({ mode: 'point_center_under' })}
              className={`h-9 rounded-lg flex items-center justify-center border transition ${
                optics.mode === 'point_center_under'
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-100'
              }`}
            >
              <LightingButtonIcon kind="point_under" />
            </button>

            <button
              type="button"
              aria-label="Pojedynczy pasek świetlny"
              title="Pojedynczy pasek świetlny (kliknij ponownie, aby obrócić pion/poziom)"
              onClick={handleSelectStrip}
              className={`h-9 rounded-lg flex items-center justify-center border transition ${
                isSingleStrip
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-100'
              }`}
            >
              <LightingButtonIcon
                kind="strip"
                isVerticalStrip={optics.mode === 'darkfield_strip_v'}
              />
            </button>

            <button
              type="button"
              aria-label="Paski świetlne na krzyż"
              title="Paski świetlne na krzyż"
              onClick={() => updateOptics({ mode: 'darkfield_crossed' })}
              className={`h-9 rounded-lg flex items-center justify-center border transition ${
                optics.mode === 'darkfield_crossed'
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-100'
              }`}
            >
              <LightingButtonIcon kind="crossed" />
            </button>

            <button
              type="button"
              aria-label="Światło kierunkowe z boku"
              title="Światło kierunkowe z boku"
              onClick={() => updateOptics({ mode: 'darkfield_directional' })}
              className={`h-9 rounded-lg flex items-center justify-center border transition ${
                optics.mode === 'darkfield_directional'
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-100'
              }`}
            >
              <LightingButtonIcon kind="directional" />
            </button>

            <button
              type="button"
              aria-label="Skrzyżowane polaryzatory"
              title="Skrzyżowane polaryzatory"
              onClick={() => updateOptics({ mode: 'polarized_crossed' })}
              className={`h-9 rounded-lg flex items-center justify-center border transition ${
                optics.mode === 'polarized_crossed'
                  ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-100'
              }`}
            >
              <LightingButtonIcon kind="polarized" />
            </button>
          </div>

          {optics.mode === 'darkfield_ring' ? (
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  { side: 'top' as ShutterSide, label: 'Przesłona diod: górny bok' },
                  { side: 'right' as ShutterSide, label: 'Przesłona diod: prawy bok' },
                  { side: 'bottom' as ShutterSide, label: 'Przesłona diod: dolny bok' },
                  { side: 'left' as ShutterSide, label: 'Przesłona diod: lewy bok' },
                ]
              ).map(({ side, label }) => {
                const isOn = shutters[side];
                return (
                  <button
                    key={side}
                    type="button"
                    aria-pressed={isOn}
                    aria-label={label}
                    title={label}
                    onClick={() => toggleShutter(side)}
                    className={`h-8 rounded-lg flex items-center justify-center border transition ${
                      isOn
                        ? 'bg-sky-500/15 border-sky-400/75 text-sky-200'
                        : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700 hover:text-slate-300'
                    }`}
                  >
                    <DiodeShutterIcon side={side} />
                  </button>
                );
              })}
              {mirrorButton}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {mirrorButton}

              {(isStripMode || optics.mode === 'point_center_under') && (
                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-sky-300">
                    <label htmlFor="strip-pos-range" className="sr-only">
                      {optics.mode === 'point_center_under'
                        ? 'Przesunięcie punktowej diody pod soczewką'
                        : 'Przesunięcie paska świetlnego'}
                    </label>
                    <span>↔</span>
                    <span>
                      {optics.stripOffsetMm >= 0 ? '+' : ''}
                      {optics.stripOffsetMm} mm
                    </span>
                  </div>
                  <input
                    id="strip-pos-range"
                    type="range"
                    min={-80}
                    max={80}
                    step={1}
                    value={optics.stripOffsetMm}
                    onChange={(e) => updateOptics({ stripOffsetMm: Number(e.target.value) })}
                    className="w-full accent-sky-400"
                  />
                </div>
              )}

              {optics.mode === 'darkfield_directional' && (
                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-sky-300">
                    <label htmlFor="dir-angle-range" className="sr-only">
                      Kąt oświetlenia bocznego
                    </label>
                    <span>⟳</span>
                    <span>{optics.directionalAngleDeg}°</span>
                  </div>
                  <input
                    id="dir-angle-range"
                    type="range"
                    min={0}
                    max={355}
                    step={5}
                    value={optics.directionalAngleDeg}
                    onChange={(e) => updateOptics({ directionalAngleDeg: Number(e.target.value) })}
                    className="w-full accent-sky-400"
                  />
                </div>
              )}

              {optics.mode === 'polarized_crossed' && (
                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-sky-300">
                    <label htmlFor="pol-angle-range" className="sr-only">
                      Kąt polaryzatorów
                    </label>
                    <span>✚</span>
                    <span>{optics.polarizerAngleDeg}°</span>
                  </div>
                  <input
                    id="pol-angle-range"
                    type="range"
                    min={0}
                    max={180}
                    step={1}
                    value={optics.polarizerAngleDeg}
                    onChange={(e) => updateOptics({ polarizerAngleDeg: Number(e.target.value) })}
                    className="w-full accent-sky-400"
                  />
                </div>
              )}
            </div>
          )}

          {/* Pochylanie kąta obserwatora nad pojedynczym źródłem punktowym (Rys. 8 i 10 artykułu) */}
          {optics.mode === 'point_center_under' && (
            <div className="space-y-1.5 pt-1 border-t border-slate-800/70">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 font-medium">
                  Kąt patrzenia obserwatora (Rys. 10)
                </span>
                <span className="font-mono text-amber-300">
                  {Math.round(optics.observerTiltDeg ?? 0)}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={77}
                step={1}
                value={optics.observerTiltDeg ?? 0}
                onChange={(e) => updateOptics({ observerTiltDeg: Number(e.target.value) })}
                className="w-full accent-amber-400"
              />
              <div className="grid grid-cols-5 gap-1">
                {[
                  { deg: 2, label: '2°' },
                  { deg: 18, label: '18°' },
                  { deg: 31, label: '31°' },
                  { deg: 53, label: '53°' },
                  { deg: 73, label: '73°' },
                ].map((pt) => (
                  <button
                    key={pt.deg}
                    type="button"
                    onClick={() => updateOptics({ observerTiltDeg: pt.deg })}
                    className={`py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                      Math.round(optics.observerTiltDeg ?? 0) === pt.deg
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {pt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Wygaszanie środkowych diod listwy świetlnej (Rys. 13a-d artykułu o horocyklach) */}
          {isSingleStrip && (
            <div className="space-y-1 pt-1 border-t border-slate-800/70">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">Wygaszenie środka listwy (Rys. 13)</span>
                <span className="font-mono text-sky-300">
                  {optics.stripInnerBlankCount ?? 0} diod
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={14}
                step={2}
                value={optics.stripInnerBlankCount ?? 0}
                onChange={(e) =>
                  updateOptics({ stripInnerBlankCount: Number(e.target.value) })
                }
                className="w-full accent-sky-400"
              />
            </div>
          )}

          {/* Wybór barwy diod obwodowych */}
          <div className="grid grid-cols-8 gap-1 pt-0.5">
            {PANEL_LED_SWATCHES.map((sw) => {
              const active = optics.colorId === sw.id;
              return (
                <button
                  key={sw.id}
                  type="button"
                  aria-pressed={active}
                  aria-label={`Barwa oświetlenia: ${sw.label}`}
                  title={`Barwa oświetlenia: ${sw.label}`}
                  onClick={() => updateOptics({ colorId: sw.id })}
                  className={`h-6 rounded-md border flex items-center justify-center transition ${
                    active
                      ? 'border-sky-300 ring-1 ring-sky-400 bg-slate-900'
                      : 'border-slate-800 bg-slate-950 hover:border-slate-600'
                  }`}
                >
                  {sw.id === 'wheeler_rgb' ? (
                    <svg viewBox="0 0 18 18" className="w-3.5 h-3.5" aria-hidden="true">
                      <path d="M9 2 A7 7 0 0 1 15.06 12.5 L9 9 Z" fill="#EF4444" />
                      <path d="M15.06 12.5 A7 7 0 0 1 2.94 12.5 L9 9 Z" fill="#22C55E" />
                      <path d="M2.94 12.5 A7 7 0 0 1 9 2 L9 9 Z" fill="#3B82F6" />
                      <circle cx="9" cy="9" r="2.6" fill="#020617" />
                    </svg>
                  ) : sw.id === 'rainbow' ? (
                    <svg viewBox="0 0 18 18" className="w-3.5 h-3.5" aria-hidden="true">
                      <circle cx="9" cy="9" r="5.6" fill="none" stroke="#EF4444" strokeWidth="2.2" strokeDasharray="6 30" strokeDashoffset="0" />
                      <circle cx="9" cy="9" r="5.6" fill="none" stroke="#EAB308" strokeWidth="2.2" strokeDasharray="6 30" strokeDashoffset="-6" />
                      <circle cx="9" cy="9" r="5.6" fill="none" stroke="#22C55E" strokeWidth="2.2" strokeDasharray="6 30" strokeDashoffset="-12" />
                      <circle cx="9" cy="9" r="5.6" fill="none" stroke="#38BDF8" strokeWidth="2.2" strokeDasharray="6 30" strokeDashoffset="-18" />
                      <circle cx="9" cy="9" r="5.6" fill="none" stroke="#A855F7" strokeWidth="2.2" strokeDasharray="12 24" strokeDashoffset="-24" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" aria-hidden="true">
                      <circle cx="8" cy="8" r="5.2" fill={sw.hex} />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tryby porównawcze optyki i skrętności (model klasyczny = 0 vs hipotezy skrętu, Faradaya i dyspersji) */}
          <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400">
                Tryby porównawcze
              </span>
              {((optics.helicalFieldTwist ?? 0) !== 0 ||
                (optics.faradayGyrotropy ?? 0) !== 0 ||
                (optics.braggDispersion ?? 0) !== 0 ||
                (optics.glassMilkiness ?? 0) !== 0) && (
                <button
                  type="button"
                  onClick={() =>
                    updateOptics({
                      helicalFieldTwist: 0,
                      faradayGyrotropy: 0,
                      braggDispersion: 0,
                      glassMilkiness: 0,
                    })
                  }
                  className="text-[11px] font-medium text-sky-300 hover:text-sky-200 transition-colors"
                >
                  Zeruj
                </button>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="helical-twist-slider" className="text-slate-400">
                  Skręt śrubowy pola
                </label>
                <span className="font-mono tabular-nums text-sky-300">
                  {(optics.helicalFieldTwist ?? 0) > 0 ? '+' : ''}
                  {(optics.helicalFieldTwist ?? 0).toFixed(2)}
                </span>
              </div>
              <input
                id="helical-twist-slider"
                type="range"
                min={-0.8}
                max={0.8}
                step={0.05}
                value={optics.helicalFieldTwist ?? 0}
                onChange={(e) => updateOptics({ helicalFieldTwist: Number(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </div>

            {optics.mode === 'polarized_crossed' ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="faraday-gyro-slider" className="text-slate-400">
                    Gyrotropia N/S (polaryzacja)
                  </label>
                  <span className="font-mono tabular-nums text-sky-300">
                    {(optics.faradayGyrotropy ?? 0) > 0 ? '+' : ''}
                    {(optics.faradayGyrotropy ?? 0).toFixed(2)}
                  </span>
                </div>
                <input
                  id="faraday-gyro-slider"
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={optics.faradayGyrotropy ?? 0}
                  onChange={(e) => updateOptics({ faradayGyrotropy: Number(e.target.value) })}
                  className="w-full accent-sky-400"
                />
              </div>
            ) : (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="bragg-disp-slider" className="text-slate-400">
                    Dyspersja barw ugięcia
                  </label>
                  <span className="font-mono tabular-nums text-sky-300">
                    {Math.round((optics.braggDispersion ?? 0) * 100)}%
                  </span>
                </div>
                <input
                  id="bragg-disp-slider"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={optics.braggDispersion ?? 0}
                  onChange={(e) => updateOptics({ braggDispersion: Number(e.target.value) })}
                  className="w-full accent-sky-400"
                />
              </div>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="glass-milk-slider" className="text-slate-400">
                  Zmatowienie tafli szkła
                </label>
                <span className="font-mono tabular-nums text-sky-300">
                  {Math.round((optics.glassMilkiness ?? 0) * 100)}%
                </span>
              </div>
              <input
                id="glass-milk-slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={optics.glassMilkiness ?? 0}
                onChange={(e) => updateOptics({ glassMilkiness: Number(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </div>

            {/* Rozcieńczenie zawiesiny (Rys. 4-5 pracy z 2025 r.) i nakładka inwersji Möbiusa (Rys. 12 i 14) */}
            <div className="space-y-1.5 pt-1 border-t border-slate-800/60">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Rozcieńczenie cieczy (2025)</span>
                <span className="font-mono text-amber-300">
                  {(optics.fluidDilutionRatio ?? 2.5) < 0.4
                    ? '1:0 (gęsta)'
                    : (optics.fluidDilutionRatio ?? 2.5) < 1.6
                      ? '1:1'
                      : '2:5 (optymalna)'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { val: 0, label: '1:0' },
                  { val: 1.0, label: '1:1' },
                  { val: 2.5, label: '2:5' },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => updateOptics({ fluidDilutionRatio: opt.val })}
                    className={`py-1 rounded border text-[10.5px] font-mono cursor-pointer ${
                      Math.abs((optics.fluidDilutionRatio ?? 2.5) - opt.val) < 0.35
                        ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-pressed={Boolean(optics.showMobiusInversionOverlay)}
                onClick={() =>
                  updateOptics({
                    showMobiusInversionOverlay: !optics.showMobiusInversionOverlay,
                  })
                }
                className={`w-full py-1.5 px-2 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                  optics.showMobiusInversionOverlay
                    ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Nakładka inwersji Möbiusa (Rys. 12 i 14):{' '}
                {optics.showMobiusInversionOverlay ? 'WŁ.' : 'WYŁ.'}
              </button>
            </div>
          </div>
        </div>

        {/* 2. Wybór nowego magnesu na kursor (6 kształtów: walec, pierścień, sztabka, sześcian, podkowa U, kulka) */}
        <div className="pt-2.5 border-t border-slate-800 grid grid-cols-6 gap-1">
          {SHAPES.map((sh) => {
            const isArmed = pendingShape === sh.id;
            return (
              <button
                key={sh.id}
                type="button"
                aria-pressed={isArmed}
                aria-label={`Wybierz na kursor: ${sh.label}`}
                title={
                  isArmed
                    ? `Wybrano: ${sh.label} — kliknij na soczewce, aby postawić (ponowne kliknięcie anuluje)`
                    : `Weź na kursor: ${sh.label} i kliknij miejsce na soczewce`
                }
                onClick={() =>
                  setPendingShape((prev) => (prev === sh.id ? null : sh.id))
                }
                className={`h-9 rounded-lg border flex items-center justify-center transition ${
                  isArmed
                    ? 'bg-sky-500/20 border-sky-400 text-sky-100 ring-1 ring-sky-400/50'
                    : 'bg-slate-950 hover:bg-slate-800 border-slate-800 hover:border-slate-600 text-slate-200'
                }`}
              >
                <ShapeSvgIcon shape={sh.id} />
              </button>
            );
          })}
        </div>

        {/* 4. Zaznaczony magnes: bieguny X / Y / Z, krawędź 45°, rozmiar, obrót i położenie pionowe w osi Z */}
        {selectedMagnet && (
          <div className="pt-2.5 border-t border-slate-800 space-y-2">
            <div className="flex items-center gap-1">
              {(
                [
                  {
                    axis: 'X',
                    mode: 'sideways' as MagnetOrientationMode,
                    label: 'Biegun skierowany wzdłuż osi X',
                  },
                  {
                    axis: 'Y',
                    mode: 'diametric' as MagnetOrientationMode,
                    label: 'Biegun skierowany wzdłuż osi Y',
                  },
                  {
                    axis: 'Z',
                    mode: 'polar' as MagnetOrientationMode,
                    label: 'Biegun skierowany wzdłuż osi Z',
                  },
                ]
              ).map((opt) => (
                <button
                  key={opt.axis}
                  type="button"
                  aria-label={opt.label}
                  title={opt.label}
                  onClick={() =>
                    handleUpdateMagnet(selectedMagnet.id, { orientation: opt.mode })
                  }
                  className={`flex-1 h-8 rounded-lg border font-mono text-xs font-bold flex items-center justify-center transition ${
                    selectedMagnet.orientation === opt.mode
                      ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.axis}
                </button>
              ))}

              {(selectedMagnet.shape === 'cube' || selectedMagnet.shape === 'cuboid') && (
                <button
                  type="button"
                  aria-pressed={Boolean(selectedMagnet.edgeOn)}
                  aria-label="Ustawienie na krawędzi pod kątem 45 stopni do szkła"
                  title={
                    selectedMagnet.edgeOn
                      ? selectedMagnet.orientation === 'polar'
                        ? 'Krawędź biegunowa 45° w szybę: WŁ. (biegun pochylony 45° ku soczewce)'
                        : 'Krawędź równikowa 45° przy szkle: WŁ. (płaszczyzna bezwładności, oś biegunów poziomo)'
                      : 'Ustawienie płasko ścianką do szkła (kliknij, aby postawić na krawędzi 45°)'
                  }
                  onClick={() =>
                    handleUpdateMagnet(selectedMagnet.id, {
                      edgeOn: !selectedMagnet.edgeOn,
                    })
                  }
                  className={`w-8 h-8 rounded-lg border font-mono text-xs font-bold flex items-center justify-center shrink-0 transition ${
                    selectedMagnet.edgeOn
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  ◇
                </button>
              )}

              {selectedMagnet.shape === 'horseshoe' && (
                <button
                  type="button"
                  aria-pressed={selectedMagnet.hasArchYoke !== false}
                  aria-label="Przełącz dolny łuk podkowy U"
                  title={
                    selectedMagnet.hasArchYoke !== false
                      ? 'Łuk podkowy U: WŁ.'
                      : 'Łuk podkowy U: WYŁ.'
                  }
                  onClick={() =>
                    handleUpdateMagnet(selectedMagnet.id, {
                      hasArchYoke: selectedMagnet.hasArchYoke === false,
                    })
                  }
                  className={`w-8 h-8 rounded-lg border font-mono text-xs font-bold flex items-center justify-center shrink-0 transition ${
                    selectedMagnet.hasArchYoke !== false
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-slate-950 border-slate-800 text-slate-500'
                  }`}
                >
                  U
                </button>
              )}

              <button
                type="button"
                aria-label="Odwróć bieguny N i S"
                title="Odwróć bieguny N ↔ S"
                onClick={() =>
                  handleUpdateMagnet(selectedMagnet.id, {
                    polaritySign: (selectedMagnet.polaritySign * -1) as 1 | -1,
                  })
                }
                className="w-8 h-8 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-sky-300 flex items-center justify-center shrink-0 transition"
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                aria-label="Usuń zaznaczony magnes"
                title="Usuń zaznaczony magnes"
                onClick={() => {
                  setActivePresetId('custom');
                  handleDeleteSelected();
                }}
                className="w-8 h-8 rounded-lg bg-red-950/60 hover:bg-red-900/80 border border-red-800/70 text-red-200 flex items-center justify-center shrink-0 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {(selectedMagnet.shape === 'cube' || selectedMagnet.shape === 'cuboid') && (
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  aria-pressed={!selectedMagnet.edgeOn}
                  title="Ścianką płasko do tafli szkła"
                  onClick={() =>
                    handleUpdateMagnet(selectedMagnet.id, { edgeOn: false })
                  }
                  className={`h-7 rounded-lg border text-[11px] font-medium transition ${
                    !selectedMagnet.edgeOn
                      ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Płasko
                </button>
                <button
                  type="button"
                  aria-pressed={
                    Boolean(selectedMagnet.edgeOn) && selectedMagnet.orientation !== 'polar'
                  }
                  title="Krawędź równikowa przy szkle — oś biegunów poziomo, ostra płaszczyzna bezwładności pośrodku"
                  onClick={() =>
                    handleUpdateMagnet(selectedMagnet.id, {
                      edgeOn: true,
                      orientation:
                        selectedMagnet.orientation === 'polar'
                          ? 'sideways'
                          : selectedMagnet.orientation,
                    })
                  }
                  className={`h-7 rounded-lg border text-[11px] font-medium transition ${
                    selectedMagnet.edgeOn && selectedMagnet.orientation !== 'polar'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  ◇ Równik
                </button>
                <button
                  type="button"
                  aria-pressed={
                    Boolean(selectedMagnet.edgeOn) && selectedMagnet.orientation === 'polar'
                  }
                  title="Krawędź biegunowa pochylona 45° w szybę — stożek wiru i łuk równika (zgodnie z klatką przestrzenną)"
                  onClick={() =>
                    handleUpdateMagnet(selectedMagnet.id, {
                      edgeOn: true,
                      orientation: 'polar',
                    })
                  }
                  className={`h-7 rounded-lg border text-[11px] font-medium transition ${
                    selectedMagnet.edgeOn && selectedMagnet.orientation === 'polar'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  ∠45° Biegun
                </button>
              </div>
            )}

            <div className="space-y-2 pt-0.5">
              {selectedMagnet.shape === 'ring' && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="ring-hole-slider"
                    className="text-xs text-slate-400 shrink-0"
                    title="Średnica otworu pierścienia"
                  >
                    ◎
                  </label>
                  <input
                    id="ring-hole-slider"
                    type="range"
                    min={0.25}
                    max={0.78}
                    step={0.02}
                    value={selectedMagnet.innerRatio}
                    onChange={(e) => {
                      pulseSliding();
                      handleUpdateMagnet(selectedMagnet.id, {
                        innerRatio: Number(e.target.value),
                      });
                    }}
                    className="flex-1 min-w-0 accent-sky-400"
                  />
                  <span className="w-11 text-right font-mono tabular-nums text-[11px] text-sky-300">
                    {Math.round(selectedMagnet.innerRatio * 100)}%
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2">
                <label
                  htmlFor="size-slider"
                  className="text-xs text-slate-400 shrink-0"
                  title="Rozmiar magnesu (mm)"
                >
                  ⇔
                </label>
                <input
                  id="size-slider"
                  type="range"
                  min={4}
                  max={40}
                  step={1}
                  value={selectedMagnet.sizeMm}
                  onChange={(e) => {
                    pulseSliding();
                    const nextSize = Number(e.target.value);
                    const nextThickness =
                      selectedMagnet.shape === 'cylinder'
                        ? Math.max(3.5, Math.round(nextSize * 1.06 * 2) / 2)
                        : selectedMagnet.shape === 'ring'
                        ? Math.max(3, Math.round(nextSize * 0.35 * 2) / 2)
                        : selectedMagnet.shape === 'cube' || selectedMagnet.shape === 'sphere'
                        ? nextSize
                        : selectedMagnet.shape === 'cuboid'
                        ? Math.max(3, Math.round(nextSize * 0.42 * 2) / 2)
                        : Math.max(4, Math.round(nextSize * 0.68 * 2) / 2);
                    handleUpdateMagnet(selectedMagnet.id, {
                      sizeMm: nextSize,
                      thicknessMm: nextThickness,
                    });
                  }}
                  className="flex-1 min-w-0 accent-slate-400"
                />
                <span className="w-11 text-right font-mono tabular-nums text-[11px] text-slate-300">
                  {selectedMagnet.sizeMm}mm
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Wyzeruj kąt obrotu"
                  title="Obrót magnesu (kliknij, aby wyzerować)"
                  onClick={() => handleUpdateMagnet(selectedMagnet.id, { angleDeg: 0 })}
                  className="text-slate-400 hover:text-white shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <label htmlFor="angle-slider" className="sr-only">
                  Kąt obrotu magnesu
                </label>
                <input
                  id="angle-slider"
                  type="range"
                  min={0}
                  max={355}
                  step={5}
                  value={selectedMagnet.angleDeg}
                  onChange={(e) => {
                    pulseSliding();
                    handleUpdateMagnet(selectedMagnet.id, {
                      angleDeg: Number(e.target.value),
                    });
                  }}
                  className="flex-1 min-w-0 accent-slate-400"
                />
                <span className="w-11 text-right font-mono tabular-nums text-[11px] text-slate-300">
                  {selectedMagnet.angleDeg}°
                </span>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="remanence-slider"
                  className="text-[11px] font-mono text-slate-400 shrink-0"
                  title="Remanencja materiałowa magnesu Br (G)"
                >
                  Br
                </label>
                <input
                  id="remanence-slider"
                  type="range"
                  min={1000}
                  max={14500}
                  step={100}
                  value={Math.max(1000, Math.min(14500, Math.round(selectedMagnet.remanenceGauss)))}
                  onChange={(e) => {
                    pulseSliding();
                    handleUpdateMagnet(selectedMagnet.id, {
                      remanenceGauss: Number(e.target.value),
                    });
                  }}
                  className="flex-1 min-w-0 accent-sky-400"
                />
                <span className="w-14 text-right font-mono tabular-nums text-[11px] text-sky-300">
                  {Math.round(selectedMagnet.remanenceGauss)}G
                </span>
              </div>

              {(workspaceLayout === 'ortho_2' ||
                workspaceLayout === 'ortho_3' ||
                magnets.length > 1) && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Wyzeruj głębokość względem przedniej tafli"
                    title="Głębokość magnesu względem przedniej tafli (kliknij, aby wyzerować 0 mm)"
                    onClick={() => handleUpdateMagnet(selectedMagnet.id, { z: 0 })}
                    className="text-xs font-mono text-slate-400 hover:text-white shrink-0 w-3.5 text-center"
                  >
                    ↕
                  </button>
                  <label htmlFor="z-depth-slider" className="sr-only">
                    Głębokość magnesu względem przedniej tafli
                  </label>
                  <input
                    id="z-depth-slider"
                    type="range"
                    min={-75}
                    max={75}
                    step={0.5}
                    value={Math.max(-75, Math.min(75, selectedMagnet.z ?? 0))}
                    onChange={(e) => {
                      pulseSliding();
                      handleUpdateMagnet(selectedMagnet.id, {
                        z: Number(e.target.value),
                      });
                    }}
                    className="flex-1 min-w-0 accent-slate-400"
                  />
                  <span className="w-11 text-right font-mono tabular-nums text-[11px] text-slate-300">
                    {(selectedMagnet.z ?? 0) > 0 ? '+' : ''}
                    {Number((selectedMagnet.z ?? 0).toFixed(1))}mm
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Duży przycisk czyszczenia całego stołu na samym dole panelu */}
        <div className="mt-auto pt-2.5 border-t border-slate-800">
          <button
            type="button"
            aria-label="Usuń wszystko"
            title="Usuń wszystkie magnesy ze stołu"
            onClick={() => {
              setPendingShape(null);
              setActivePresetId('custom');
              setMagnets([]);
              setSelectedMagnetId(null);
            }}
            className="w-full h-10 rounded-lg bg-red-950/50 hover:bg-red-900/75 border border-red-800/75 hover:border-red-500 text-red-200 hover:text-white text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <Trash2 className="w-4 h-4" />
            <span>Usuń wszystko</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
