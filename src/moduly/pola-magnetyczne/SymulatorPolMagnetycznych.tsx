import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { ArrowLeft, BookOpen, Compass, Menu, Trash2, X } from 'lucide-react';
import {
  MagnetItem,
  SurfaceRenderStyle,
  MAGNET_PRESETS,
  computeUnifiedMatrixGrid,
  buildUnifiedContourLevels,
  extractUnifiedIsolines,
} from './poleMagnetyczne2D';
import { FerroMagnet, FERRO_EXPERIMENT_PRESETS } from './fizykaSoczewki';
import { Canvas2D, MatrixPlacementType } from './PlotnoMatrycy2D';
import { FerrocellWorkspace } from './PracowniaSoczewki';
import { MagneticOrbitals3DWorkspace } from './PracowniaOrbitali3D';
import { PolarVortexBoxWorkspace } from './PracowniaWirowBiegunowych';
import { LaserBenchWorkspace } from './PracowniaLawyLaserowej';
import { PracowniaPryzmatuIKaustyk } from './PracowniaPryzmatuIKaustyk';
import { RibbedGlassWorkspace } from './PracowniaSzklaPrazkowanego';
import { LabJournalModal } from './OknoDziennikaMagnetyka';
import {
  STORAGE_KEYS,
  loadPersistedState,
  savePersistedState,
} from './zapisStanuWarsztatu';
import type { WorkspaceTabId } from '../../narzedzia/preferencjeAutostartu';
import {
  type ZlecenieEksperymentuMagnetycznego,
  ZDARZENIE_OTWORZ_EKSPERYMENT_MAGNETYCZNY,
  czyJestPowrotDoLogiki,
  pobierzICzyscOczekujacyEksperymentMagnetyczny,
  wrocZPolMagnetycznychDoLogiki,
} from '../../narzedzia/nawigacjaWarsztatu';
import { TopWorkspaceNavBar } from '../../komponenty/GornyPasekNawigacji';

type AktywnaZakladkaLaboratorium =
  | 'soczewka'
  | 'orbitale-3d'
  | 'wiry-biegunowe-3d'
  | 'lawa-laserowa'
  | 'pryzmat-i-kaustyki'
  | 'szklo-prazkowane'
  | 'matryca-podstawowa';

const PERSISTED_APP_SCHEMA_VERSION = 6;

const MAPA_STARYCH_PODZAKLADEK: Record<string, AktywnaZakladkaLaboratorium> = {
  ferrocell_2d: 'soczewka',
  orbitals_3d: 'orbitale-3d',
  vortex_box_3d: 'wiry-biegunowe-3d',
  laser_bench: 'lawa-laserowa',
  ribbed_glass: 'szklo-prazkowane',
  basic_matrix: 'matryca-podstawowa',
};

const POPRAWNE_PODZAKLADKI: readonly AktywnaZakladkaLaboratorium[] = [
  'soczewka',
  'orbitale-3d',
  'wiry-biegunowe-3d',
  'lawa-laserowa',
  'pryzmat-i-kaustyki',
  'szklo-prazkowane',
  'matryca-podstawowa',
];

function normalizujPodzakladkeLab(raw: unknown): AktywnaZakladkaLaboratorium {
  if (typeof raw !== 'string') return 'soczewka';
  if (raw in MAPA_STARYCH_PODZAKLADEK) return MAPA_STARYCH_PODZAKLADEK[raw];
  if (POPRAWNE_PODZAKLADKI.includes(raw as AktywnaZakladkaLaboratorium)) {
    return raw as AktywnaZakladkaLaboratorium;
  }
  return 'soczewka';
}

const ZAKLADKI_LABORATORIUM: Array<{
  id: AktywnaZakladkaLaboratorium;
  etykieta: string;
  krotkaEtykieta: string;
}> = [
  { id: 'soczewka', etykieta: 'Soczewka Magnetyczna', krotkaEtykieta: 'Soczewka' },
  { id: 'orbitale-3d', etykieta: 'Orbitale 3D', krotkaEtykieta: 'Orbitale' },
  { id: 'wiry-biegunowe-3d', etykieta: 'Wiry Biegunowe 3D', krotkaEtykieta: 'Wiry 3D' },
  { id: 'lawa-laserowa', etykieta: 'Ława Laserowa', krotkaEtykieta: 'Laser' },
  { id: 'pryzmat-i-kaustyki', etykieta: 'Pryzmat i Kaustyki', krotkaEtykieta: 'Pryzmat' },
  { id: 'szklo-prazkowane', etykieta: 'Szkło Prążkowane', krotkaEtykieta: 'Szkło' },
  { id: 'matryca-podstawowa', etykieta: 'Matryca Podstawowa', krotkaEtykieta: 'Matryca' },
];

interface PersistedAppState {
  schemaVersion?: number;
  activeTab: string;
  magnets: MagnetItem[];
  selectedMagnetId: string | null;
  surfaceStyle: SurfaceRenderStyle;
  matrixPresetId?: string;
  vortexTwist?: number;
}

export interface SymulatorPolMagnetycznychProps {
  activeTab?: WorkspaceTabId;
  onSelectTab?: (tab: WorkspaceTabId) => void;
  onSwitchToKosmogram?: () => void;
}

export default function SymulatorPolMagnetycznych({
  activeTab = 'magnetyzm',
  onSelectTab,
  onSwitchToKosmogram,
}: SymulatorPolMagnetycznychProps) {
  const initialSaved = useMemo(() => {
    const raw = loadPersistedState<PersistedAppState>(STORAGE_KEYS.app);
    return raw?.schemaVersion === PERSISTED_APP_SCHEMA_VERSION ? raw : null;
  }, []);

  const initialFerroSaved = useMemo(() => {
    const raw = loadPersistedState<{
      schemaVersion?: number;
      magnets?: FerroMagnet[];
      activePresetId?: string;
    }>(STORAGE_KEYS.ferrocell);
    return raw?.schemaVersion === PERSISTED_APP_SCHEMA_VERSION ? raw : null;
  }, []);

  const [activeLabTab, setActiveLabTab] = useState<AktywnaZakladkaLaboratorium>(() =>
    normalizujPodzakladkeLab(initialSaved?.activeTab)
  );
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const mobileTopMenuRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (mobileTopMenuRef.current && !mobileTopMenuRef.current.contains(e.target as Node)) {
        setIsMobileMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileMenuOpen(false);
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileMenuOpen]);

  // Współdzielony żywy stół magnesów między Soczewką Magnetyczną, Orbitalami 3D, Wirami i Ławą Laserową
  const [sharedFerroMagnets, setSharedFerroMagnets] = useState<FerroMagnet[]>(() =>
    Array.isArray(initialFerroSaved?.magnets) && initialFerroSaved.magnets.length > 0
      ? initialFerroSaved.magnets.map((m) => ({ ...m }))
      : FERRO_EXPERIMENT_PRESETS[0].magnets.map((m) => ({ ...m }))
  );
  const [sharedFerroPresetId, setSharedFerroPresetId] = useState<string>(() =>
    typeof initialFerroSaved?.activePresetId === 'string' &&
    initialFerroSaved.activePresetId.length > 0
      ? initialFerroSaved.activePresetId
      : FERRO_EXPERIMENT_PRESETS[0].id
  );
  const [sharedTransferRevision, setSharedTransferRevision] = useState<number>(0);

  const handleSharedFerroMagnetsChange = useCallback(
    (nextMagnets: FerroMagnet[], nextPresetId: string) => {
      setSharedFerroMagnets(nextMagnets.map((m) => ({ ...m })));
      setSharedFerroPresetId(nextPresetId);
    },
    []
  );

  // Stan podzakładki Matryca Podstawowa
  const [magnets, setMagnets] = useState<MagnetItem[]>(() =>
    Array.isArray(initialSaved?.magnets)
      ? initialSaved.magnets.map((m) => ({ ...m }))
      : MAGNET_PRESETS[1].magnets.map((m) => ({ ...m }))
  );

  const [matrixPresetId, setMatrixPresetId] = useState<string>(() =>
    typeof initialSaved?.matrixPresetId === 'string'
      ? initialSaved.matrixPresetId
      : MAGNET_PRESETS[1].id
  );

  const [vortexTwist, setVortexTwist] = useState<number>(() =>
    typeof initialSaved?.vortexTwist === 'number' && Number.isFinite(initialSaved.vortexTwist)
      ? Math.max(0, Math.min(0.65, initialSaved.vortexTwist))
      : 0
  );

  const [selectedMagnetId, setSelectedMagnetId] = useState<string | null>(() =>
    initialSaved && 'selectedMagnetId' in initialSaved
      ? initialSaved.selectedMagnetId ?? null
      : MAGNET_PRESETS[1].magnets[0].id
  );

  const [surfaceStyle, setSurfaceStyle] = useState<SurfaceRenderStyle>(() =>
    initialSaved?.surfaceStyle === 'colored_bands' ||
    initialSaved?.surfaceStyle === 'playmagnet_white'
      ? initialSaved.surfaceStyle
      : 'playmagnet_white'
  );

  const [pendingMatrixMagnet, setPendingMatrixMagnet] =
    useState<MatrixPlacementType | null>(null);
  const [isJournalOpen, setIsJournalOpen] = useState<boolean>(false);
  const [zewnetrzneZlecenie, setZewnetrzneZlecenie] =
    useState<ZlecenieEksperymentuMagnetycznego | null>(null);
  const [maPowrotDoLogiki, setMaPowrotDoLogiki] = useState<boolean>(
    () => czyJestPowrotDoLogiki() !== null
  );

  useEffect(() => {
    savePersistedState<PersistedAppState>(STORAGE_KEYS.app, {
      schemaVersion: PERSISTED_APP_SCHEMA_VERSION,
      activeTab: activeLabTab,
      magnets,
      selectedMagnetId,
      surfaceStyle,
      matrixPresetId,
      vortexTwist,
    });
  }, [activeLabTab, magnets, selectedMagnetId, surfaceStyle, matrixPresetId, vortexTwist]);

  const grid = useMemo(() => {
    if (activeLabTab !== 'matryca-podstawowa') return null;
    return computeUnifiedMatrixGrid(magnets, {
      cols: 520,
      rows: 260,
      minX: -200,
      maxX: 200,
      minY: -100,
      maxY: 100,
      vortexTwist,
      ambientDx: 0,
      ambientDy: 0,
    });
  }, [activeLabTab, magnets, vortexTwist]);

  const levels = useMemo(
    () => (grid ? buildUnifiedContourLevels(grid, 40) : []),
    [grid]
  );

  const segments = useMemo(
    () => (grid ? extractUnifiedIsolines(grid, levels) : []),
    [grid, levels]
  );

  const selectedMagnet = useMemo(
    () => magnets.find((m) => m.id === selectedMagnetId) ?? null,
    [magnets, selectedMagnetId]
  );

  const handleSelectMatrixPreset = useCallback((presetId: string) => {
    const found = MAGNET_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    const cloned = found.magnets.map((m) => ({ ...m }));
    setMatrixPresetId(found.id);
    setMagnets(cloned);
    setSelectedMagnetId(cloned.length === 1 ? cloned[0].id : null);
    setVortexTwist(found.defaultVortexTwist ?? 0);
    setPendingMatrixMagnet(null);
  }, []);

  const zastosujZlecenieEksperymentu = useCallback(
    (zlecenie: ZlecenieEksperymentuMagnetycznego) => {
      setActiveLabTab(zlecenie.podzakladka);
      if (zlecenie.zrodloPowrotu === 'logika' || czyJestPowrotDoLogiki() !== null) {
        setMaPowrotDoLogiki(true);
      }
      if (zlecenie.podzakladka === 'matryca-podstawowa' && zlecenie.presetId) {
        handleSelectMatrixPreset(zlecenie.presetId);
        return;
      }
      if (
        (zlecenie.podzakladka === 'orbitale-3d' ||
          zlecenie.podzakladka === 'wiry-biegunowe-3d') &&
        zlecenie.presetId
      ) {
        const found = FERRO_EXPERIMENT_PRESETS.find((p) => p.id === zlecenie.presetId);
        if (found) {
          const cloned = found.magnets.map((m) => ({ ...m }));
          setSharedFerroMagnets(cloned);
          setSharedFerroPresetId(found.id);
          setSharedTransferRevision((rev) => rev + 1);
        }
      }
      setZewnetrzneZlecenie(zlecenie);
    },
    [handleSelectMatrixPreset]
  );

  useEffect(() => {
    const oczekujace = pobierzICzyscOczekujacyEksperymentMagnetyczny();
    if (oczekujace) {
      zastosujZlecenieEksperymentu(oczekujace);
    }
    const obsluzZdarzenie = (evt: Event) => {
      const detail = (evt as CustomEvent<ZlecenieEksperymentuMagnetycznego>).detail;
      pobierzICzyscOczekujacyEksperymentMagnetyczny();
      if (detail && detail.podzakladka) {
        zastosujZlecenieEksperymentu(detail);
      }
    };
    window.addEventListener(ZDARZENIE_OTWORZ_EKSPERYMENT_MAGNETYCZNY, obsluzZdarzenie);
    return () => {
      window.removeEventListener(ZDARZENIE_OTWORZ_EKSPERYMENT_MAGNETYCZNY, obsluzZdarzenie);
    };
  }, [zastosujZlecenieEksperymentu]);

  const handleUpdateMagnet = (id: string, patch: Partial<MagnetItem>) => {
    setMagnets((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    setMatrixPresetId('custom');
  };

  const handleTogglePendingMatrixMagnet = (type: MatrixPlacementType) => {
    setPendingMatrixMagnet((prev) => (prev === type ? null : type));
  };

  const handlePlacePendingMatrixMagnet = useCallback(
    (type: MatrixPlacementType, xMm: number, yMm: number) => {
      const newId = `mag-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      const newMag: MagnetItem =
        type === 'circle_ns'
          ? {
              id: newId,
              kind: 'circle_ns',
              x: xMm,
              y: yMm,
              angleDeg: 0,
              verticalPole: 'RED_IN',
              strength: 0.5,
            }
          : type === 'rect_right' || type === 'rect_up'
            ? {
                id: newId,
                kind: 'rect_ns',
                x: xMm,
                y: yMm,
                angleDeg: type === 'rect_up' ? 270 : 0,
                verticalPole: 'RED_IN',
                strength: 0.5,
              }
            : {
                id: newId,
                kind: 'vertical_z',
                x: xMm,
                y: yMm,
                angleDeg: 0,
                verticalPole: type === 'z_red' ? 'RED_IN' : 'BLUE_OUT',
                strength: 0.5,
              };

      setMagnets((prev) => [...prev, newMag]);
      setSelectedMagnetId(newId);
      setMatrixPresetId('custom');
      setPendingMatrixMagnet(null);
    },
    []
  );

  const handleCancelPendingMatrixMagnet = useCallback(() => {
    setPendingMatrixMagnet(null);
  }, []);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedMagnetId) return;
    setMagnets((prev) => prev.filter((m) => m.id !== selectedMagnetId));
    setSelectedMagnetId(null);
    setMatrixPresetId('custom');
  }, [selectedMagnetId]);

  useEffect(() => {
    if (activeLabTab !== 'matryca-podstawowa') {
      setPendingMatrixMagnet(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === 'Escape' && pendingMatrixMagnet) {
        e.preventDefault();
        setPendingMatrixMagnet(null);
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
  }, [activeLabTab, selectedMagnetId, pendingMatrixMagnet, handleDeleteSelected]);

  const handleClearAll = () => {
    setMagnets([]);
    setSelectedMagnetId(null);
    setMatrixPresetId('custom');
    setPendingMatrixMagnet(null);
  };

  const handleOpenOnFerrocellTable = useCallback((presetMagnets: FerroMagnet[]) => {
    const existingRaw =
      loadPersistedState<Record<string, unknown>>(STORAGE_KEYS.ferrocell) ?? {};
    const existing =
      existingRaw.schemaVersion === PERSISTED_APP_SCHEMA_VERSION ? existingRaw : {};
    const cloned = presetMagnets.map((m) => ({ ...m }));
    savePersistedState(STORAGE_KEYS.ferrocell, {
      ...existing,
      schemaVersion: PERSISTED_APP_SCHEMA_VERSION,
      magnets: cloned,
      selectedMagnetId: cloned.length === 1 ? cloned[0].id : null,
      activePresetId: 'custom',
    });
    setSharedFerroMagnets(cloned);
    setSharedFerroPresetId('custom');
    setSharedTransferRevision((rev) => rev + 1);
    setActiveLabTab('soczewka');
  }, []);

  return (
    <div className="flex flex-col h-full w-full bg-slate-950 text-slate-100 overflow-hidden select-none">
      {/* Górny pasek z przełącznikiem 6 stanowisk laboratorium oraz nawigacją główną Modelu Ziemi */}
      <header
        ref={mobileTopMenuRef}
        className="relative px-2.5 sm:px-3 py-1.5 lg:py-0 lg:h-11 bg-slate-950/95 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1.5 lg:gap-2 shrink-0 z-40"
      >
        <div className="flex items-center justify-between lg:justify-start gap-2 min-w-0">
          <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-0.5 rounded-xl min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {ZAKLADKI_LABORATORIUM.map((tab) => {
              const isActive = activeLabTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`magnetyzm-subtab-${tab.id}`}
                  onClick={() => setActiveLabTab(tab.id)}
                  className={`h-6 px-2 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    isActive
                      ? 'bg-fuchsia-500/25 text-fuchsia-100 border-fuchsia-400/80'
                      : 'text-slate-400 hover:text-white border-transparent'
                  }`}
                >
                  <span className="sm:hidden">{tab.krotkaEtykieta}</span>
                  <span className="hidden sm:inline">{tab.etykieta}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {maPowrotDoLogiki && (
              <button
                type="button"
                onClick={() => wrocZPolMagnetycznychDoLogiki()}
                className="flex items-center gap-1 h-7 px-2.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/60 text-rose-100 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
                title="Wróć dokładnie w to miejsce działu Logika, z którego otwarto eksperyment"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-rose-300" />
                <span>Wróć do Logiki</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsJournalOpen(true)}
              className="flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
              title="Dziennik Magnetyka: aktualne założenia, ostatnie zmiany i otwarte pytania warsztatu"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">Dziennik</span>
            </button>

            <button
              type="button"
              data-testid="mobile-menu-toggle"
              aria-label={isMobileMenuOpen ? 'Zwiń menu zakładek' : 'Rozwiń menu zakładek'}
              aria-expanded={isMobileMenuOpen}
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              title={isMobileMenuOpen ? 'Zwiń menu zakładek' : 'Rozwiń menu zakładek'}
              className={`lg:hidden w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                isMobileMenuOpen
                  ? 'bg-sky-500/25 text-sky-200 border-sky-400/80'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
              }`}
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Komputerowy poziomy pasek zakładek głównej aplikacji (>= lg) */}
        <div className="hidden lg:flex items-center min-w-0 max-w-full">
          {onSelectTab ? (
            <TopWorkspaceNavBar activeTab={activeTab} onSelectTab={onSelectTab} compactMobile />
          ) : (
            <button
              type="button"
              onClick={onSwitchToKosmogram}
              className="h-7 px-2.5 rounded-lg bg-sky-500/25 border border-sky-400/70 text-sky-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Powrót</span>
            </button>
          )}
        </div>

        {/* Mobilne menu zakładek rozwijane w dół (< lg) */}
        {isMobileMenuOpen && (
          <div
            data-testid="mobile-top-menu-drawer"
            className="lg:hidden absolute right-2 top-full mt-1.5 z-50 animate-menu-slide-down"
          >
            {onSelectTab ? (
              <TopWorkspaceNavBar
                activeTab={activeTab}
                onSelectTab={(nextTab) => {
                  const shouldClose = nextTab !== activeTab;
                  onSelectTab(nextTab);
                  if (shouldClose) setIsMobileMenuOpen(false);
                }}
                verticalMobile
              />
            ) : (
              <button
                type="button"
                onClick={onSwitchToKosmogram}
                className="h-8 px-3 rounded-xl bg-slate-950/95 border border-sky-400/70 text-sky-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xl"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Powrót</span>
              </button>
            )}
          </div>
        )}
      </header>

      <LabJournalModal
        isOpen={isJournalOpen}
        onClose={() => setIsJournalOpen(false)}
      />

      {/* Główna przestrzeń robocza aktywnego stanowiska */}
      {activeLabTab === 'soczewka' ? (
        <main className="flex-1 min-h-0 flex overflow-hidden">
          <FerrocellWorkspace
            sharedMagnets={sharedFerroMagnets}
            sharedPresetId={sharedFerroPresetId}
            sharedTransferRevision={sharedTransferRevision}
            onSharedMagnetsChange={handleSharedFerroMagnetsChange}
            externalExperimentRequest={zewnetrzneZlecenie}
          />
        </main>
      ) : activeLabTab === 'orbitale-3d' ? (
        <main className="flex-1 min-h-0 flex overflow-hidden">
          <MagneticOrbitals3DWorkspace
            sharedMagnets={sharedFerroMagnets}
            onOpenOnFerrocellTable={handleOpenOnFerrocellTable}
          />
        </main>
      ) : activeLabTab === 'wiry-biegunowe-3d' ? (
        <main className="flex-1 min-h-0 flex overflow-hidden">
          <PolarVortexBoxWorkspace
            sharedMagnets={sharedFerroMagnets}
            onOpenOnFerrocellTable={handleOpenOnFerrocellTable}
          />
        </main>
      ) : activeLabTab === 'lawa-laserowa' ? (
        <main className="flex-1 min-h-0 flex overflow-hidden">
          <LaserBenchWorkspace
            sharedMagnets={sharedFerroMagnets}
            externalExperimentRequest={zewnetrzneZlecenie}
          />
        </main>
      ) : activeLabTab === 'pryzmat-i-kaustyki' ? (
        <main className="flex-1 min-h-0 flex overflow-hidden">
          <PracowniaPryzmatuIKaustyk externalExperimentRequest={zewnetrzneZlecenie} />
        </main>
      ) : activeLabTab === 'szklo-prazkowane' ? (
        <main className="flex-1 min-h-0 flex overflow-hidden">
          <RibbedGlassWorkspace externalExperimentRequest={zewnetrzneZlecenie} />
        </main>
      ) : (
        <main className="flex-1 min-h-0 flex flex-col lg:flex-row items-center justify-center gap-4 p-3 overflow-y-auto lg:overflow-hidden">
          {/* Scena podstawowa 2D */}
          <div className="flex-1 h-full w-full flex items-center justify-center min-h-0 min-w-0">
            {grid && (
              <Canvas2D
                magnets={magnets}
                selectedMagnetId={selectedMagnetId}
                onSelectMagnet={setSelectedMagnetId}
                onUpdateMagnet={handleUpdateMagnet}
                grid={grid}
                levels={levels}
                segments={segments}
                surfaceStyle={surfaceStyle}
                pendingMagnetType={pendingMatrixMagnet}
                onPlacePendingMagnet={handlePlacePendingMatrixMagnet}
                onCancelPendingMagnet={handleCancelPendingMatrixMagnet}
              />
            )}
          </div>

          {/* Prawy panel sterowania Matrycy Podstawowej */}
          <aside className="w-full lg:w-64 shrink-0 flex flex-col gap-2.5 self-start overflow-y-auto max-h-full">
            {/* 0. Gotowe układy matrycy */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-1.5">
              <span className="text-xs font-bold text-slate-300 block">Gotowy układ</span>
              <select
                value={matrixPresetId}
                onChange={(e) => handleSelectMatrixPreset(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
              >
                <option value="custom">Własny układ na stole</option>
                {MAGNET_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            {/* 1. Magnesy */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">Magnesy</span>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-red-950/60 border border-slate-700 hover:border-red-700/60 text-[11px] text-slate-300 hover:text-red-200 transition cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Wyczyść ({magnets.length})
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  aria-pressed={pendingMatrixMagnet === 'z_red'}
                  onClick={() => handleTogglePendingMatrixMagnet('z_red')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                    pendingMatrixMagnet === 'z_red'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-100 ring-1 ring-sky-400/50'
                      : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-200'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FF0000] border border-white inline-block" />
                  + Czerwony Z
                </button>

                <button
                  type="button"
                  aria-pressed={pendingMatrixMagnet === 'z_blue'}
                  onClick={() => handleTogglePendingMatrixMagnet('z_blue')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                    pendingMatrixMagnet === 'z_blue'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-100 ring-1 ring-sky-400/50'
                      : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-200'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0000FF] border border-white inline-block" />
                  + Niebieski Z
                </button>

                <button
                  type="button"
                  aria-pressed={pendingMatrixMagnet === 'rect_right'}
                  onClick={() => handleTogglePendingMatrixMagnet('rect_right')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                    pendingMatrixMagnet === 'rect_right'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-100 ring-1 ring-sky-400/50'
                      : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-200'
                  }`}
                >
                  <span className="inline-flex w-3.5 h-2 rounded-[1px] overflow-hidden border border-white/90">
                    <span className="w-1/2 h-full bg-[#002BFF]" />
                    <span className="w-1/2 h-full bg-[#FF0000]" />
                  </span>
                  + Poziomy
                </button>

                <button
                  type="button"
                  aria-pressed={pendingMatrixMagnet === 'rect_up'}
                  onClick={() => handleTogglePendingMatrixMagnet('rect_up')}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                    pendingMatrixMagnet === 'rect_up'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-100 ring-1 ring-sky-400/50'
                      : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-200'
                  }`}
                >
                  <span className="inline-flex flex-col w-2 h-3.5 rounded-[1px] overflow-hidden border border-white/90">
                    <span className="w-full h-1/2 bg-[#FF0000]" />
                    <span className="w-full h-1/2 bg-[#002BFF]" />
                  </span>
                  + Pionowy
                </button>

                <button
                  type="button"
                  aria-pressed={pendingMatrixMagnet === 'circle_ns'}
                  onClick={() => handleTogglePendingMatrixMagnet('circle_ns')}
                  className={`col-span-2 flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                    pendingMatrixMagnet === 'circle_ns'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-100 ring-1 ring-sky-400/50'
                      : 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-200'
                  }`}
                >
                  <span className="inline-flex w-3 h-3 rounded-full overflow-hidden border border-white/90">
                    <span className="w-1/2 h-full bg-[#002BFF]" />
                    <span className="w-1/2 h-full bg-[#FF0000]" />
                  </span>
                  + Dipol okrągły
                </button>
              </div>
            </div>

            {/* 2. Izolinie i skręt wirowy */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2.5">
              <span className="text-xs font-bold text-slate-300 block">Izolinie</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setSurfaceStyle('playmagnet_white')}
                  className={`py-1.5 px-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                    surfaceStyle === 'playmagnet_white'
                      ? 'bg-sky-600/25 border-sky-500 text-sky-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Białe
                </button>
                <button
                  type="button"
                  onClick={() => setSurfaceStyle('colored_bands')}
                  className={`py-1.5 px-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                    surfaceStyle === 'colored_bands'
                      ? 'bg-emerald-600/25 border-emerald-500 text-emerald-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Kolorowe
                </button>
              </div>

              <div className="pt-1 border-t border-slate-800">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Skręt wirowy (modelowy):</span>
                  <span className="font-mono font-bold text-sky-300">
                    {Math.round((vortexTwist / 0.65) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.65}
                  step={0.01}
                  value={vortexTwist}
                  onChange={(e) => setVortexTwist(Number(e.target.value))}
                  className="w-full accent-sky-400"
                />
              </div>
            </div>

            {/* 3. Siła magnesu */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">Siła magnesu</span>
                {selectedMagnet && (
                  <button
                    type="button"
                    onClick={handleDeleteSelected}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-950/70 hover:bg-red-900 border border-red-800/70 text-[11px] text-red-200 transition cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Usuń
                  </button>
                )}
              </div>

              {selectedMagnet ? (
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-400">Moc:</span>
                    <span className="font-mono font-bold text-amber-300">
                      {selectedMagnet.strength.toFixed(1)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={4.0}
                    step={0.1}
                    value={selectedMagnet.strength}
                    onChange={(e) =>
                      handleUpdateMagnet(selectedMagnet.id, {
                        strength: Number(e.target.value),
                      })
                    }
                    className="w-full accent-amber-400"
                  />
                </div>
              ) : (
                <div className="text-[11px] text-slate-500 text-center py-1">
                  Kliknij magnes na matrycy
                </div>
              )}
            </div>
          </aside>
        </main>
      )}
    </div>
  );
}
