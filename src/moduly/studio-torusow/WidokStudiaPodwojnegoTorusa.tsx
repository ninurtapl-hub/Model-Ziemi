import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Circle,
  Columns2,
  Compass,
  Disc,
  Eye,
  EyeOff,
  Globe,
  Hourglass,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  SquareSplitHorizontal,
  X,
} from 'lucide-react';
import {
  DiskParallelMappingMode,
  DiskShapeMode,
  DoubleTorusStudioState,
  GoldenTorusCircle,
  HyperboloidConfig,
  HyperboloidPresetId,
  PresetId,
  STORAGE_KEY_DOUBLE_TORUS_GOLDEN,
  createHyperboloidPreset,
  createPresetStudioState,
  formatPl,
  resolvePurpleSpindleGeometry,
} from './modelPodwojnegoTorusa';
import { CameraPreset3D, DoubleTorus3DViewport } from './ScenaPodwojnegoTorusa3D';
import { DoubleTorusGoldenEditor2D } from './EdytorPrzekrojuPodwojnegoTorusa2D';

type StudioLayoutMode = '3d' | 'editor' | 'split' | 'slice-z0';
const SESSION_KEY_DOUBLE_TORUS_LAYOUT = 'model_ziemi_uklad_studia_torusow';

function loadInitialLayoutMode(): StudioLayoutMode {
  if (typeof window === 'undefined') return '3d';
  try {
    const saved = window.sessionStorage.getItem(SESSION_KEY_DOUBLE_TORUS_LAYOUT);
    if (saved === '3d' || saved === 'editor' || saved === 'split' || saved === 'slice-z0') {
      return saved;
    }
  } catch {
    // ignoruj blokady pamięci sesji
  }
  return 'editor';
}

function loadInitialStudioState(): DoubleTorusStudioState {
  if (typeof window === 'undefined') return createPresetStudioState('golden-double');
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_DOUBLE_TORUS_GOLDEN);
    if (!raw) return createPresetStudioState('golden-double');
    const parsed = JSON.parse(raw) as Partial<DoubleTorusStudioState>;
    if (!parsed || !Array.isArray(parsed.circles) || parsed.circles.length === 0) {
      return createPresetStudioState('golden-double');
    }
    const base = createPresetStudioState(
      parsed.preset === 'reference-html' || parsed.preset === 'pure-phi' ? parsed.preset : 'golden-double',
    );
    const validShape: DiskShapeMode =
      parsed.diskShapeMode === 'arc-bowl' || parsed.diskShapeMode === 'arc-raw' || parsed.diskShapeMode === 'flat'
        ? parsed.diskShapeMode
        : 'arc-bowl';
    const validMapping: DiskParallelMappingMode =
      parsed.diskParallelMapping === 'both' ||
      parsed.diskParallelMapping === 'surface' ||
      parsed.diskParallelMapping === 'map'
        ? parsed.diskParallelMapping
        : 'both';
    return {
      ...base,
      ...parsed,
      diskShapeMode: validShape,
      diskParallelMapping: validMapping,
      circles: parsed.circles,
      hyperboloid: parsed.hyperboloid ? { ...base.hyperboloid, ...parsed.hyperboloid } : base.hyperboloid,
    };
  } catch {
    return createPresetStudioState('golden-double');
  }
}

export const DoubleTorusGoldenStudioView: React.FC = () => {
  const [studioState, setStudioState] = useState<DoubleTorusStudioState>(loadInitialStudioState);
  const [undoStack, setUndoStack] = useState<GoldenTorusCircle[][]>([]);
  const [layoutMode, setLayoutMode] = useState<StudioLayoutMode>(loadInitialLayoutMode);
  const [selectedCircleId, setSelectedCircleId] = useState<string | null>(null);
  const [autoRotate, setAutoRotate] = useState(false);
  const [cameraCommand, setCameraCommand] = useState<{ preset: CameraPreset3D; seq: number } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(SESSION_KEY_DOUBLE_TORUS_LAYOUT, layoutMode);
    } catch {
      // ignoruj błędy pamięci sesji
    }
  }, [layoutMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_DOUBLE_TORUS_GOLDEN, JSON.stringify(studioState));
    } catch {
      // ignoruj błędy limitu pamięci
    }
  }, [studioState]);

  const handleUpdateCircles = useCallback(
    (updater: (prev: GoldenTorusCircle[]) => GoldenTorusCircle[], pushUndo = false) => {
      setStudioState((prev) => {
        if (pushUndo) {
          setUndoStack((hist) => [...hist.slice(-24), prev.circles]);
        }
        return { ...prev, circles: updater(prev.circles) };
      });
    },
    [],
  );

  const handleUpdateHyperboloid = useCallback(
    (updater: (prev: HyperboloidConfig) => HyperboloidConfig) => {
      setStudioState((prev) => ({ ...prev, hyperboloid: updater(prev.hyperboloid) }));
    },
    [],
  );

  const handleApplyHyperboloidPreset = useCallback((mode: Exclude<HyperboloidPresetId, 'custom'>) => {
    setStudioState((prev) => ({
      ...prev,
      hyperboloid: {
        ...createHyperboloidPreset(mode),
        heightNorm: prev.hyperboloid.heightNorm,
      },
    }));
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((hist) => {
      if (hist.length === 0) return hist;
      const last = hist[hist.length - 1];
      setStudioState((prev) => ({ ...prev, circles: last }));
      return hist.slice(0, -1);
    });
  }, []);

  const handleApplyPreset = useCallback((preset: PresetId) => {
    setStudioState((prev) => {
      setUndoStack((hist) => [...hist.slice(-24), prev.circles]);
      const next = createPresetStudioState(preset);
      return {
        ...next,
        diskShapeMode: prev.diskShapeMode,
        diskParallelMapping: prev.diskParallelMapping,
        cutaway180: prev.cutaway180,
        showStars: prev.showStars,
        surfaceOpacity: prev.surfaceOpacity,
        wireOpacity: prev.wireOpacity,
      };
    });
    setSelectedCircleId(null);
  }, []);

  const handleResetAll = useCallback(() => {
    setStudioState((prev) => {
      setUndoStack((hist) => [...hist.slice(-24), prev.circles]);
      return createPresetStudioState(prev.preset);
    });
    setSelectedCircleId(null);
  }, []);

  const handleToggleOption = useCallback(
    (
      key:
        | 'showDiskParallels'
        | 'showKerrGoldenPartitions'
        | 'showPhiScale'
        | 'showInnerHorizon'
        | 'showOuterHorizon',
    ) => {
      setStudioState((prev) => ({ ...prev, [key]: !prev[key] }));
    },
    [],
  );

  const handleToggleCircleVisibility = useCallback((id: string) => {
    setStudioState((prev) => ({
      ...prev,
      circles: prev.circles.map((c) => (c.id === id ? { ...c, visible: !c.visible } : c)),
    }));
  }, []);

  const handleSetDiskShapeMode = useCallback((mode: DiskShapeMode) => {
    setStudioState((prev) => ({ ...prev, diskShapeMode: mode, showDisk: true }));
  }, []);

  const handleSetDiskParallelMapping = useCallback((mapping: DiskParallelMappingMode) => {
    setStudioState((prev) => ({ ...prev, diskParallelMapping: mapping, showDisk: true }));
  }, []);

  const triggerCamera = useCallback((preset: CameraPreset3D) => {
    setCameraCommand((prev) => ({ preset, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const spindleGeom = resolvePurpleSpindleGeometry(studioState.circles, studioState.diskShapeMode);
  const show3D = layoutMode === '3d' || layoutMode === 'split' || layoutMode === 'slice-z0';
  const show2D = layoutMode === 'editor' || layoutMode === 'split';

  return (
    <div
      data-testid="double-torus-golden-studio"
      className="flex-1 flex flex-col min-h-0 bg-[#04070d] text-slate-100 overflow-hidden relative"
    >
      {/* KOMPAKTOWY PASEK TRYBÓW I KAMERY */}
      <div className="h-10 px-2.5 bg-slate-950/90 border-b border-slate-800/80 flex items-center justify-between gap-2 shrink-0 z-30">
        <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-0.5 rounded-xl overflow-x-auto [scrollbar-width:none]">
          {(
            [
              { id: '3d', label: 'Widok 3D', icon: Box },
              { id: 'editor', label: 'Edytor φ', icon: Compass },
              { id: 'split', label: 'Podział 3D + 2D', icon: Columns2 },
              { id: 'slice-z0', label: 'Przekrój Z = 0', icon: SquareSplitHorizontal },
            ] as Array<{ id: StudioLayoutMode; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((item) => {
            const Icon = item.icon;
            const active = layoutMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`double-torus-mode-${item.id}`}
                onClick={() => setLayoutMode(item.id)}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-sky-500/25 text-sky-200 border border-sky-400/75'
                    : 'text-slate-400 hover:text-white border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {show3D && layoutMode !== 'slice-z0' && (
            <div className="hidden md:flex items-center gap-0.5 bg-slate-900 border border-slate-800 p-0.5 rounded-xl">
              {(
                [
                  { id: 'full', label: 'Całość' },
                  { id: 'side', label: 'Z boku' },
                  { id: 'top', label: 'Z góry' },
                  { id: 'core', label: 'Wnętrze' },
                ] as Array<{ id: CameraPreset3D; label: string }>
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => triggerCamera(c.id)}
                  className="h-6 px-2 rounded-lg text-[10.5px] font-semibold text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}

          {show3D && (
            <>
              <button
                type="button"
                onClick={() => setStudioState((p) => ({ ...p, cutaway180: !p.cutaway180 }))}
                title="Przekrój 180°: otwiera bryły torusów i hiperboloidę na pół"
                className={`h-7 px-2.5 rounded-xl text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                  studioState.cutaway180
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">180°</span>
              </button>

              {layoutMode !== 'slice-z0' && (
                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  title={autoRotate ? 'Zatrzymaj obrót kamery' : 'Włącz płynny obrót kamery'}
                  className={`h-7 w-7 rounded-xl border flex items-center justify-center cursor-pointer ${
                    autoRotate
                      ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
              )}
            </>
          )}

          {!show2D && (
            <>
              <div className="hidden lg:flex items-center gap-0.5 bg-slate-900 border border-slate-800 p-0.5 rounded-xl">
                {(
                  [
                    { id: 'arc-bowl', label: 'Łuk wrzeciona' },
                    { id: 'arc-raw', label: 'Łuk 1:1' },
                    { id: 'flat', label: 'Płaski' },
                  ] as Array<{ id: DiskShapeMode; label: string }>
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => handleSetDiskShapeMode(d.id)}
                    className={`h-6 px-2 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                      studioState.diskShapeMode === d.id
                        ? 'bg-purple-500/25 text-purple-200 border border-purple-400/70'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <div className="hidden sm:flex items-center gap-0.5 bg-slate-900 border border-slate-800 p-0.5 rounded-xl">
                {(
                  [
                    { id: 'golden-double', label: 'Złoty φ' },
                    { id: 'reference-html', label: 'Plik' },
                    { id: 'pure-phi', label: 'Seria φ' },
                  ] as Array<{ id: PresetId; label: string }>
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleApplyPreset(p.id)}
                    className={`h-6 px-2 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                      studioState.preset === p.id
                        ? 'bg-amber-500/20 text-amber-200 border border-amber-400/60'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </>
          )}

          <button
            type="button"
            onClick={handleResetAll}
            title="Przywróć domyślne parametry bieżącego układu"
            className="h-7 w-7 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* OBSZAR ROBOCZY */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {show3D && (
          <div
            className={`relative min-h-0 ${
              layoutMode === 'split' ? 'w-1/2 border-r border-slate-800/90' : 'w-full'
            } h-full`}
          >
            <DoubleTorus3DViewport
              state={studioState}
              viewportMode={layoutMode === 'slice-z0' ? 'slice-z0' : '3d'}
              selectedCircleId={selectedCircleId}
              autoRotate={autoRotate}
              cameraCommand={cameraCommand}
            />
            {layoutMode !== 'split' && (
              <div className="absolute bottom-2.5 left-3 z-10 pointer-events-none px-2.5 py-1 rounded-lg bg-slate-950/75 border border-slate-800/80 text-[10.5px] text-slate-300 flex flex-wrap items-center gap-x-2">
                <span className="text-amber-200 font-semibold">
                  {studioState.diskShapeMode === 'flat'
                    ? 'Dysk płaski: R = 1 (20 015 km) · Ø = 2'
                    : `Wklęsły łuk wrzeciona (90°): R = ${formatPl(spindleGeom.xRim, 3)} · dno Y = ${formatPl(spindleGeom.yBottom, 3)} · łuk = ${formatPl(spindleGeom.arcLengthNorm, 3)}`}
                </span>
                {studioState.hyperboloid.visible && (
                  <>
                    <span className="text-slate-600">|</span>
                    <span className="text-cyan-300 font-semibold">
                      Hiperbola: {formatPl(studioState.hyperboloid.halfConeDeg * 2, 1)}° /{' '}
                      {formatPl(180 - studioState.hyperboloid.halfConeDeg * 2, 1)}°
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {show2D && (
          <div className={`relative min-h-0 ${layoutMode === 'split' ? 'w-1/2' : 'w-full'} h-full`}>
            <DoubleTorusGoldenEditor2D
              state={studioState}
              selectedCircleId={selectedCircleId}
              onSelectCircle={setSelectedCircleId}
              onUpdateCircles={handleUpdateCircles}
              onUpdateHyperboloid={handleUpdateHyperboloid}
              onApplyHyperboloidPreset={handleApplyHyperboloidPreset}
              onApplyPreset={handleApplyPreset}
              onSetDiskShapeMode={handleSetDiskShapeMode}
              onSetDiskParallelMapping={handleSetDiskParallelMapping}
              onToggleOption={handleToggleOption}
              canUndo={undoStack.length > 0}
              onUndo={handleUndo}
            />
          </div>
        )}

        {/* KOMPAKTOWY PRAWY PASEK IKON WARSTW */}
        <div
          data-testid="double-torus-layer-rail"
          className="absolute right-2 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-1 p-1 rounded-2xl bg-slate-950/90 border border-slate-800/90 backdrop-blur-md shadow-2xl max-h-[calc(100%-1.5rem)] overflow-y-auto [scrollbar-width:none]"
        >
          {/* Hiperboloida */}
          <button
            type="button"
            onClick={() =>
              setStudioState((p) => ({
                ...p,
                hyperboloid: { ...p.hyperboloid, visible: !p.hyperboloid.visible },
              }))
            }
            title={`Hiperboloida i kąty (${formatPl(studioState.hyperboloid.halfConeDeg * 2, 1)}° / ${formatPl(180 - studioState.hyperboloid.halfConeDeg * 2, 1)}°)`}
            className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${
              studioState.hyperboloid.visible
                ? 'bg-cyan-500/20 border-cyan-400/75 text-cyan-200'
                : 'bg-slate-950/60 border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            <Hourglass className="w-4 h-4" />
          </button>

          <div className="w-5 h-px bg-slate-800 my-0.5" />

          {/* Warstwy okręgów / torusów */}
          {studioState.circles.map((c) => {
            const isSel = c.id === selectedCircleId;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => handleToggleCircleVisibility(c.id)}
                onDoubleClick={() => setSelectedCircleId(c.id)}
                title={`${c.name} — r = ${formatPl(c.r, 3)}, Ø = ${formatPl(2 * c.r, 3)} (klik: pokaż/ukryj, 2× klik: zaznacz)`}
                className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-all cursor-pointer relative ${
                  c.visible
                    ? isSel
                      ? 'bg-slate-800 border-white/80 shadow-md'
                      : 'bg-slate-900/90 border-slate-700/80 hover:border-slate-500'
                    : 'bg-slate-950/60 border-slate-800/60 opacity-40 hover:opacity-75'
                }`}
              >
                <Circle
                  className="w-4 h-4"
                  style={{ color: c.wireColor, fill: c.visible ? `${c.color}33` : 'none' }}
                />
                {!c.visible && <EyeOff className="w-2.5 h-2.5 text-slate-400 absolute bottom-0.5 right-0.5" />}
              </button>
            );
          })}

          <div className="w-5 h-px bg-slate-800 my-0.5" />

          {/* Dysk Ziemi */}
          <button
            type="button"
            onClick={() => setStudioState((p) => ({ ...p, showDisk: !p.showDisk }))}
            title="Dysk Ziemi (R = 1, Ø = 2, zwrotniki i koła podbiegunowe)"
            className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${
              studioState.showDisk
                ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                : 'bg-slate-950/60 border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            <Disc className="w-4 h-4" />
          </button>

          {/* Opcjonalna elipsoida wewnętrznego horyzontu Kerra */}
          <button
            type="button"
            onClick={() => setStudioState((p) => ({ ...p, showInnerHorizon: !p.showInnerHorizon }))}
            title="Opcjonalna elipsoida wewnętrznego horyzontu Kerra"
            className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${
              studioState.showInnerHorizon
                ? 'bg-slate-200/15 border-slate-300/70 text-slate-100'
                : 'bg-slate-950/60 border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            <Globe className="w-4 h-4" />
          </button>

          {/* Opcjonalna elipsoida zewnętrznego horyzontu Kerra */}
          <button
            type="button"
            onClick={() => setStudioState((p) => ({ ...p, showOuterHorizon: !p.showOuterHorizon }))}
            title="Opcjonalna elipsoida zewnętrznego horyzontu Kerra"
            className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${
              studioState.showOuterHorizon
                ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                : 'bg-slate-950/60 border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            <Orbit className="w-4 h-4" />
          </button>

          {/* Gwiazdy */}
          <button
            type="button"
            onClick={() => setStudioState((p) => ({ ...p, showStars: !p.showStars }))}
            title="Tło gwiazd"
            className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${
              studioState.showStars
                ? 'bg-indigo-500/20 border-indigo-400/60 text-indigo-200'
                : 'bg-slate-950/60 border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            <Sparkles className="w-4 h-4" />
          </button>

          <div className="w-5 h-px bg-slate-800 my-0.5" />

          {/* Lekki panel warstw, kątów hiperboli i krycia */}
          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            title="Warstwy, hiperbola i przezroczystość"
            className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer ${
              settingsOpen
                ? 'bg-sky-500/25 border-sky-400/80 text-sky-200'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>

        {/* LEKKI, SCHOWANY DOMYŚLNIE PANEL WARSTW, HIPERBOLI I KRYCIA */}
        {settingsOpen && (
          <div className="absolute right-14 top-1/2 -translate-y-1/2 z-30 w-68 rounded-2xl bg-slate-950/95 border border-slate-800 p-3 shadow-2xl backdrop-blur-md space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-200">
                Warstwy i hiperbola
              </span>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Kształt dysku i odwzorowanie równoleżników */}
            <div className="space-y-1.5 pb-2 border-b border-slate-800 text-[11px]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-purple-300">
                Dysk z wrzeciona fioletowego torusa
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'arc-bowl', label: 'Łuk (R = 1)' },
                    { id: 'arc-raw', label: 'Łuk 1:1' },
                    { id: 'flat', label: 'Płaski' },
                  ] as Array<{ id: DiskShapeMode; label: string }>
                ).map((dm) => (
                  <button
                    key={dm.id}
                    type="button"
                    onClick={() => handleSetDiskShapeMode(dm.id)}
                    className={`py-1 px-1.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                      studioState.diskShapeMode === dm.id
                        ? 'bg-purple-500/25 border-purple-400/70 text-purple-100'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {dm.label}
                  </button>
                ))}
              </div>
              {studioState.diskShapeMode !== 'flat' && (
                <div className="grid grid-cols-3 gap-1 pt-0.5">
                  {(
                    [
                      { id: 'both', label: 'Mapa + Łuk' },
                      { id: 'surface', label: 'Powierzchnia' },
                      { id: 'map', label: 'Z mapy |X|' },
                    ] as Array<{ id: DiskParallelMappingMode; label: string }>
                  ).map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => handleSetDiskParallelMapping(pm.id)}
                      className={`py-1 px-1 rounded-lg border text-[9.5px] font-bold cursor-pointer ${
                        studioState.diskParallelMapping === pm.id
                          ? 'bg-amber-500/20 border-amber-400/70 text-amber-100'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {pm.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Szybkie tryby hiperboli */}
            <div className="space-y-1.5 pb-2 border-b border-slate-800 text-[11px]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                Kąty hiperboloidy
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'wheeler', label: 'Wheeler 72°' },
                    { id: 'kerr-kepler', label: 'Kerr 76,3°' },
                    { id: 'ecliptic', label: 'Eklip. 46,9°' },
                  ] as Array<{ id: Exclude<HyperboloidPresetId, 'custom'>; label: string }>
                ).map((hp) => (
                  <button
                    key={hp.id}
                    type="button"
                    onClick={() => handleApplyHyperboloidPreset(hp.id)}
                    className={`py-1 px-1.5 rounded-lg border text-[10px] font-bold cursor-pointer ${
                      studioState.hyperboloid.visible && studioState.hyperboloid.mode === hp.id
                        ? 'bg-cyan-500/20 border-cyan-400/70 text-cyan-100'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {hp.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between pt-0.5 text-slate-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={studioState.hyperboloid.showAsymptotes}
                    onChange={(e) =>
                      handleUpdateHyperboloid((p) => ({ ...p, showAsymptotes: e.target.checked }))
                    }
                    className="accent-amber-400 cursor-pointer"
                  />
                  <span>Asymptoty X</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={studioState.hyperboloid.showInnerFunnel}
                    onChange={(e) =>
                      handleUpdateHyperboloid((p) => ({ ...p, showInnerFunnel: e.target.checked }))
                    }
                    className="accent-sky-400 cursor-pointer"
                  />
                  <span>Lej ±18°</span>
                </label>
              </div>
            </div>

            <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
              {studioState.circles.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg border text-[11px] ${
                    c.id === selectedCircleId
                      ? 'bg-slate-800/90 border-slate-600 text-white'
                      : 'bg-slate-900/60 border-slate-800/80 text-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCircleId(c.id)}
                    className="flex items-center gap-1.5 min-w-0 text-left flex-1 cursor-pointer"
                  >
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.wireColor }} />
                    <span className="truncate">{c.name}</span>
                  </button>
                  <span className="font-mono text-[10px] text-slate-400 shrink-0">Ø {formatPl(2 * c.r, 2)}</span>
                  <button
                    type="button"
                    onClick={() => handleToggleCircleVisibility(c.id)}
                    className="text-slate-400 hover:text-white cursor-pointer shrink-0"
                  >
                    {c.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 opacity-45" />}
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-800 text-[11px]">
              <label className="block space-y-1">
                <div className="flex justify-between text-slate-300">
                  <span>Krycie powłok</span>
                  <span className="font-mono text-sky-300">{Math.round(studioState.surfaceOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.75}
                  step={0.05}
                  value={studioState.surfaceOpacity}
                  onChange={(e) =>
                    setStudioState((p) => ({ ...p, surfaceOpacity: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex justify-between text-slate-300">
                  <span>Jasność siatki</span>
                  <span className="font-mono text-purple-300">{Math.round(studioState.wireOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={0.85}
                  step={0.05}
                  value={studioState.wireOpacity}
                  onChange={(e) =>
                    setStudioState((p) => ({ ...p, wireOpacity: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-purple-400 cursor-pointer"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
