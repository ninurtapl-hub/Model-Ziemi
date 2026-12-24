import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
  calculateAstrologyData,
  getPolandLocalDate,
  getUTCFromPolandLocal,
} from './narzedzia/rachubaKosmogramu';
import { ensureAllSpecKernelsLoaded } from './astronomia/silnikEfemeryd';
import { isDe440KernelReady, isSmallBodiesKernelReady, subscribeDe440Kernel } from './astronomia/jadroDe440';
import { HouseSystem } from './typy/astrologia';
import { CosmicWheel } from './komponenty/KoloKosmogramu';
import { DateTimeLocationControls } from './komponenty/SterowanieCzasemIMiejscem';
import { CelestialSphere3D } from './komponenty/PrzestrzennyDysk3D';
import { DEFAULT_PLANET_HEIGHTS, STORAGE_KEY_HEIGHTS } from './narzedzia/wysokosciLeja';
import { DigitalSolarClock } from './komponenty/CyfrowyZegarSloneczny';
import { CausalLogicInfoView } from './komponenty/WidokLogikiPrzyczynowej';
import { ModuleHost, isModuleEnabledAndInstalled } from './moduly/ladowarkaModulow';
import {
  Clock,
  Radio,
  Menu,
  X,
  Play,
  Pause,
} from 'lucide-react';
import {
  WorkspaceTabId,
  AnalysisSubTabId,
  useAutostartPrefs,
  updateAutostartPrefs,
  useSmartDoubleClickHandler,
} from './narzedzia/preferencjeAutostartu';
import {
  TopWorkspaceNavBar,
  AutostartCornerPin,
  getWorkspaceTabLabel,
} from './komponenty/GornyPasekNawigacji';
import {
  CustomGeometryStorageState,
  STORAGE_KEY_CUSTOM_GEOMETRY,
  loadCustomGeometryState,
  saveCustomGeometryState,
} from './narzedzia/wlasnaGeometriaKola';
import {
  STORAGE_KEY_LIVE_SESSION,
  isMirrorView,
  loadLiveWorkspaceSession,
  subscribeRemoteWorkspacePatch,
  updateLiveWorkspaceSession,
} from './narzedzia/synchronizacjaPrzestrzeni';

export type ChartSlotId = 1 | 2 | 3 | 4;

const CHART_SLOT_IDS: ChartSlotId[] = [1, 2, 3, 4];
const STORAGE_KEY_MULTI_CHARTS = 'kosmogram_multi_chart_slots_v1';

interface ChartSlotSnapshot {
  dateMs: number;
  lat: number;
  lon: number;
  cityName: string;
  wheelOrientation: 'ascendant' | 'natural';
  wheelRotationOffset: number;
  selectedPlanetId: string | null;
}

function formatPolandDateTimeShort(date: Date): { dateStr: string; timeStr: string } {
  const plDate = getPolandLocalDate(date);
  const y = plDate.getUTCFullYear();
  const m = (plDate.getUTCMonth() + 1).toString().padStart(2, '0');
  const d = plDate.getUTCDate().toString().padStart(2, '0');
  const hh = plDate.getUTCHours().toString().padStart(2, '0');
  const mm = plDate.getUTCMinutes().toString().padStart(2, '0');
  return {
    dateStr: `${y}-${m}-${d}`,
    timeStr: `${hh}:${mm}`,
  };
}

function loadInitialChartSlots(initialDate: Date): Record<ChartSlotId, ChartSlotSnapshot> {
  const baseMs = getUTCFromPolandLocal(2000, 1, 1, 12, 0).getTime();
  const defaults: Record<ChartSlotId, ChartSlotSnapshot> = {
    1: {
      dateMs: initialDate.getTime(),
      lat: 52.23,
      lon: 21.01,
      cityName: 'Warszawa',
      wheelOrientation: 'ascendant',
      wheelRotationOffset: 0,
      selectedPlanetId: null,
    },
    2: {
      dateMs: baseMs,
      lat: 52.23,
      lon: 21.01,
      cityName: 'Warszawa',
      wheelOrientation: 'ascendant',
      wheelRotationOffset: 0,
      selectedPlanetId: null,
    },
    3: {
      dateMs: baseMs,
      lat: 52.23,
      lon: 21.01,
      cityName: 'Warszawa',
      wheelOrientation: 'ascendant',
      wheelRotationOffset: 0,
      selectedPlanetId: null,
    },
    4: {
      dateMs: baseMs,
      lat: 52.23,
      lon: 21.01,
      cityName: 'Warszawa',
      wheelOrientation: 'ascendant',
      wheelRotationOffset: 0,
      selectedPlanetId: null,
    },
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MULTI_CHARTS);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    for (const id of CHART_SLOT_IDS) {
      const s = parsed?.[id];
      if (s && typeof s.dateMs === 'number' && Number.isFinite(s.dateMs)) {
        defaults[id] = {
          dateMs: id === 1 ? initialDate.getTime() : s.dateMs,
          lat: typeof s.lat === 'number' && Number.isFinite(s.lat) ? s.lat : 52.23,
          lon: typeof s.lon === 'number' && Number.isFinite(s.lon) ? s.lon : 21.01,
          cityName: typeof s.cityName === 'string' && s.cityName.trim() ? s.cityName : 'Warszawa',
          wheelOrientation: s.wheelOrientation === 'natural' ? 'natural' : 'ascendant',
          wheelRotationOffset:
            typeof s.wheelRotationOffset === 'number' && Number.isFinite(s.wheelRotationOffset)
              ? s.wheelRotationOffset
              : 0,
          selectedPlanetId: typeof s.selectedPlanetId === 'string' ? s.selectedPlanetId : null,
        };
      }
    }
  } catch {
    // Ignorujemy błąd odczytu pamięci podręcznej
  }
  return defaults;
}

interface KosmogramAppProps {
  currentDate: Date;
  setCurrentDate: React.Dispatch<React.SetStateAction<Date>>;
  isSimulating: boolean;
  setIsSimulating: React.Dispatch<React.SetStateAction<boolean>>;
  simSpeed: number;
  setSimSpeed: React.Dispatch<React.SetStateAction<number>>;
  simDirection?: 1 | -1;
  setSimDirection?: React.Dispatch<React.SetStateAction<1 | -1>>;
  simStepUnit?: 'minute' | 'hour' | 'day';
  setSimStepUnit?: React.Dispatch<React.SetStateAction<'minute' | 'hour' | 'day'>>;
  isRealTimeLive: boolean;
  setIsRealTimeLive: React.Dispatch<React.SetStateAction<boolean>>;
  activeTab?: WorkspaceTabId;
  onSelectTab?: (tab: WorkspaceTabId) => void;
  onSwitchToEclipseSim?: () => void;
  isMobileLayout?: boolean;
}

export default function KosmogramApp({
  currentDate,
  setCurrentDate,
  isSimulating,
  setIsSimulating,
  simSpeed,
  setSimSpeed,
  simDirection = 1,
  setSimDirection,
  simStepUnit = 'minute',
  setSimStepUnit,
  isRealTimeLive,
  setIsRealTimeLive,
  activeTab,
  onSelectTab,
  onSwitchToEclipseSim,
  isMobileLayout = false,
}: KosmogramAppProps) {
  const autostartPrefs = useAutostartPrefs();
  const handleSmartClick = useSmartDoubleClickHandler();
  const initialSession = loadLiveWorkspaceSession();

  const [cityName, setCityName] = useState<string>(() =>
    typeof initialSession?.cityName === 'string' && initialSession.cityName.trim()
      ? initialSession.cityName
      : 'Warszawa'
  );
  const [lat, setLat] = useState<number>(() =>
    typeof initialSession?.lat === 'number' && Number.isFinite(initialSession.lat)
      ? initialSession.lat
      : 52.23
  );
  const [lon, setLon] = useState<number>(() =>
    typeof initialSession?.lon === 'number' && Number.isFinite(initialSession.lon)
      ? initialSession.lon
      : 21.01
  );
  const [selectedPlanetId, setSelectedPlanetId] = useState<string | null>(() =>
    typeof initialSession?.selectedPlanetId === 'string' ? initialSession.selectedPlanetId : null
  );
  const [internalViewMode, setInternalViewMode] = useState<WorkspaceTabId>(
    () =>
      isMirrorView() && initialSession?.activeTab
        ? initialSession.activeTab
        : isMobileLayout
          ? autostartPrefs.mobileStartupTab
          : autostartPrefs.startupTab
  );
  const viewMode: WorkspaceTabId = activeTab ?? internalViewMode;
  const setViewMode = useCallback(
    (next: WorkspaceTabId) => {
      if (onSelectTab) {
        onSelectTab(next);
      } else {
        setInternalViewMode(next);
      }
    },
    [onSelectTab]
  );

  const [splitAstrolabeWith2D, setSplitAstrolabeWith2D] = useState<boolean>(true);
  const [analysisSubTab, setAnalysisSubTab] = useState<AnalysisSubTabId>(() =>
    isMirrorView() && initialSession?.analysisSubTab
      ? initialSession.analysisSubTab
      : autostartPrefs.analysisSubTab
  );
  const prevViewModeRef = useRef<WorkspaceTabId>(viewMode);
  useEffect(() => {
    if (viewMode === 'siatka') {
      setAnalysisSubTab('siatka');
      setViewMode('analiza');
    } else if (viewMode === 'astrolabium' && prevViewModeRef.current !== 'astrolabium') {
      setSplitAstrolabeWith2D(true);
    }
    prevViewModeRef.current = viewMode;
  }, [viewMode, setViewMode]);
  const [houseSystem, setHouseSystem] = useState<HouseSystem>('placidus');
  const [ephemKernelTick, setEphemKernelTick] = useState<number>(() =>
    (isDe440KernelReady() ? 1 : 0) + (isSmallBodiesKernelReady() ? 2 : 0)
  );

  useEffect(() => {
    const unsub = subscribeDe440Kernel(() => {
      setEphemKernelTick((t) => t + 1);
    });
    ensureAllSpecKernelsLoaded();
    return unsub;
  }, []);
  const [wheelRotationOffset, setWheelRotationOffset] = useState<number>(() =>
    typeof initialSession?.wheelRotationOffset === 'number' &&
    Number.isFinite(initialSession.wheelRotationOffset)
      ? initialSession.wheelRotationOffset
      : 0
  );
  const [isCam2WheelSynced, setIsCam2WheelSynced] = useState<boolean>(false);
  const [wheelOrientation, setWheelOrientation] = useState<'ascendant' | 'natural'>(() =>
    initialSession?.wheelOrientation === 'natural' ? 'natural' : 'ascendant'
  );

  // Stan 4 niezależnych tarcz kosmogramu (1, 2, 3, 4) oraz minimalistycznego selektora w lewym górnym rogu
  const [activeChartSlot, setActiveChartSlot] = useState<ChartSlotId>(() =>
    initialSession?.activeChartSlot && CHART_SLOT_IDS.includes(initialSession.activeChartSlot)
      ? initialSession.activeChartSlot
      : 1
  );
  const [isSlotPickerOpen, setIsSlotPickerOpen] = useState<boolean>(false);
  const slotPickerContainerRef = useRef<HTMLDivElement | null>(null);
  const mobileSlotPickerRef = useRef<HTMLDivElement | null>(null);
  const [chartSlots, setChartSlots] = useState<Record<ChartSlotId, ChartSlotSnapshot>>(() =>
    loadInitialChartSlots(currentDate)
  );

  // Zamknięcie okienek 1,2,3,4 po kliknięciu poza selektorem
  useEffect(() => {
    if (!isSlotPickerOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        slotPickerContainerRef.current &&
        slotPickerContainerRef.current.contains(target)
      ) {
        return;
      }
      if (mobileSlotPickerRef.current && mobileSlotPickerRef.current.contains(target)) {
        return;
      }
      setIsSlotPickerOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [isSlotPickerOpen]);

  // Synchronizuj zapis aktywnego kosmogramu w tablicy 4 slotów (poza płynną symulacją, aby nie dublować renderów w każdej klatce)
  useEffect(() => {
    if (isSimulating) return;
    setChartSlots((prev) => {
      const cur = prev[activeChartSlot];
      const nextDateMs = currentDate.getTime();
      const deltaMs = cur ? nextDateMs - cur.dateMs : 0;
      const advanceAll = (isSimulating || isRealTimeLive) && deltaMs !== 0;

      if (
        !advanceAll &&
        cur &&
        cur.dateMs === nextDateMs &&
        cur.lat === lat &&
        cur.lon === lon &&
        cur.cityName === cityName &&
        cur.wheelOrientation === wheelOrientation &&
        cur.wheelRotationOffset === wheelRotationOffset &&
        cur.selectedPlanetId === selectedPlanetId
      ) {
        return prev;
      }

      const updated: Record<ChartSlotId, ChartSlotSnapshot> = {
        1:
          activeChartSlot === 1
            ? {
                dateMs: nextDateMs,
                lat,
                lon,
                cityName,
                wheelOrientation,
                wheelRotationOffset,
                selectedPlanetId,
              }
            : advanceAll
            ? { ...prev[1], dateMs: prev[1].dateMs + deltaMs }
            : prev[1],
        2:
          activeChartSlot === 2
            ? {
                dateMs: nextDateMs,
                lat,
                lon,
                cityName,
                wheelOrientation,
                wheelRotationOffset,
                selectedPlanetId,
              }
            : advanceAll
            ? { ...prev[2], dateMs: prev[2].dateMs + deltaMs }
            : prev[2],
        3:
          activeChartSlot === 3
            ? {
                dateMs: nextDateMs,
                lat,
                lon,
                cityName,
                wheelOrientation,
                wheelRotationOffset,
                selectedPlanetId,
              }
            : advanceAll
            ? { ...prev[3], dateMs: prev[3].dateMs + deltaMs }
            : prev[3],
        4:
          activeChartSlot === 4
            ? {
                dateMs: nextDateMs,
                lat,
                lon,
                cityName,
                wheelOrientation,
                wheelRotationOffset,
                selectedPlanetId,
              }
            : advanceAll
            ? { ...prev[4], dateMs: prev[4].dateMs + deltaMs }
            : prev[4],
      };

      if (!isSimulating) {
        try {
          localStorage.setItem(STORAGE_KEY_MULTI_CHARTS, JSON.stringify(updated));
        } catch {
          // Ignorujemy błąd zapisu
        }
      }
      return updated;
    });
  }, [
    activeChartSlot,
    currentDate,
    lat,
    lon,
    cityName,
    wheelOrientation,
    wheelRotationOffset,
    selectedPlanetId,
    isSimulating,
    isRealTimeLive,
  ]);

  const handleSelectChartSlot = useCallback(
    (nextSlot: ChartSlotId) => {
      setIsSlotPickerOpen(false);
      if (nextSlot === activeChartSlot) return;

      const curActive = chartSlots[activeChartSlot];
      const nextDateMs = currentDate.getTime();
      const deltaMs =
        (isSimulating || isRealTimeLive) && curActive ? nextDateMs - curActive.dateMs : 0;

      // Zapisz bieżący stan w dotychczasowym slocie i wczytaj docelowy slot do lewego panelu
      const currentSnapshot: ChartSlotSnapshot = {
        dateMs: nextDateMs,
        lat,
        lon,
        cityName,
        wheelOrientation,
        wheelRotationOffset,
        selectedPlanetId,
      };
      const target = chartSlots[nextSlot];
      const targetDateMs = target ? target.dateMs + deltaMs : nextDateMs;

      setChartSlots((prev) => {
        const updated: Record<ChartSlotId, ChartSlotSnapshot> = {
          1:
            activeChartSlot === 1
              ? currentSnapshot
              : { ...prev[1], dateMs: prev[1].dateMs + deltaMs },
          2:
            activeChartSlot === 2
              ? currentSnapshot
              : { ...prev[2], dateMs: prev[2].dateMs + deltaMs },
          3:
            activeChartSlot === 3
              ? currentSnapshot
              : { ...prev[3], dateMs: prev[3].dateMs + deltaMs },
          4:
            activeChartSlot === 4
              ? currentSnapshot
              : { ...prev[4], dateMs: prev[4].dateMs + deltaMs },
        };
        try {
          localStorage.setItem(STORAGE_KEY_MULTI_CHARTS, JSON.stringify(updated));
        } catch {
          // Ignorujemy błąd zapisu
        }
        return updated;
      });

      setActiveChartSlot(nextSlot);
      if (target) {
        setCurrentDate(new Date(targetDateMs));
        setLat(target.lat);
        setLon(target.lon);
        setCityName(target.cityName);
        setWheelOrientation(target.wheelOrientation);
        setWheelRotationOffset(target.wheelRotationOffset);
        setSelectedPlanetId(target.selectedPlanetId);
      }
    },
    [
      activeChartSlot,
      currentDate,
      lat,
      lon,
      cityName,
      wheelOrientation,
      wheelRotationOffset,
      selectedPlanetId,
      chartSlots,
      isSimulating,
      isRealTimeLive,
      setCurrentDate,
    ]
  );

  // Wspólny stan osi i skrzyżowanych cięciw oraz własnych połączeń punktów (synchronizacja 2D <-> 3D)
  const [showMainAxes, setShowMainAxes] = useState<boolean>(() =>
    typeof initialSession?.showMainAxes === 'boolean' ? initialSession.showMainAxes : true
  );
  const [showCrossedChords, setShowCrossedChords] = useState<boolean>(() =>
    isMirrorView() && typeof initialSession?.showCrossedChords === 'boolean'
      ? initialSession.showCrossedChords
      : isMobileLayout
        ? autostartPrefs.mobileDysk3dLayers.intersectionConstruction
        : autostartPrefs.dysk3dLayers.intersectionConstruction
  );
  const [showHermeticLots, setShowHermeticLots] = useState<boolean>(() =>
    isMirrorView() && typeof initialSession?.showHermeticLots === 'boolean'
      ? initialSession.showHermeticLots
      : autostartPrefs.showHermeticLots
  );
  const [customGeometry, setCustomGeometry] = useState<CustomGeometryStorageState>(() =>
    loadCustomGeometryState()
  );
  const [pendingConnectFromId, setPendingConnectFromId] = useState<string | null>(null);
  const currentDateRef = useRef<Date>(currentDate);
  currentDateRef.current = currentDate;
  const suppressNextSessionWriteRef = useRef<boolean>(false);

  useEffect(() => {
    if (suppressNextSessionWriteRef.current) {
      suppressNextSessionWriteRef.current = false;
      return;
    }
    updateLiveWorkspaceSession({
      cityName,
      lat,
      lon,
      wheelOrientation,
      wheelRotationOffset,
      showMainAxes,
      showCrossedChords,
      showHermeticLots,
      selectedPlanetId,
      activeChartSlot,
      analysisSubTab,
    });
  }, [
    cityName,
    lat,
    lon,
    wheelOrientation,
    wheelRotationOffset,
    showMainAxes,
    showCrossedChords,
    showHermeticLots,
    selectedPlanetId,
    activeChartSlot,
    analysisSubTab,
  ]);

  useEffect(() => {
    return subscribeRemoteWorkspacePatch((detail) => {
      if (detail.clear) {
        setCustomGeometry(loadCustomGeometryState());
        return;
      }
      if (!detail.patch) return;
      if (STORAGE_KEY_CUSTOM_GEOMETRY in detail.patch) {
        setCustomGeometry(loadCustomGeometryState());
      }
      if (STORAGE_KEY_MULTI_CHARTS in detail.patch) {
        setChartSlots(loadInitialChartSlots(currentDateRef.current));
      }
      if (STORAGE_KEY_LIVE_SESSION in detail.patch) {
        const remote = loadLiveWorkspaceSession(true);
        if (!remote) return;
        suppressNextSessionWriteRef.current = true;
        if (typeof remote.cityName === 'string' && remote.cityName.trim()) {
          setCityName(remote.cityName);
        }
        if (typeof remote.lat === 'number' && Number.isFinite(remote.lat)) {
          setLat(remote.lat);
        }
        if (typeof remote.lon === 'number' && Number.isFinite(remote.lon)) {
          setLon(remote.lon);
        }
        if (remote.wheelOrientation === 'ascendant' || remote.wheelOrientation === 'natural') {
          setWheelOrientation(remote.wheelOrientation);
        }
        if (
          typeof remote.wheelRotationOffset === 'number' &&
          Number.isFinite(remote.wheelRotationOffset)
        ) {
          setWheelRotationOffset(remote.wheelRotationOffset);
        }
        if (typeof remote.showMainAxes === 'boolean') {
          setShowMainAxes(remote.showMainAxes);
        }
        if (typeof remote.showCrossedChords === 'boolean') {
          setShowCrossedChords(remote.showCrossedChords);
        }
        if (typeof remote.showHermeticLots === 'boolean') {
          setShowHermeticLots(remote.showHermeticLots);
        }
        if (remote.selectedPlanetId !== undefined) {
          setSelectedPlanetId(remote.selectedPlanetId);
        }
        if (remote.activeChartSlot && CHART_SLOT_IDS.includes(remote.activeChartSlot)) {
          setActiveChartSlot(remote.activeChartSlot);
        }
        if (remote.analysisSubTab) {
          setAnalysisSubTab(remote.analysisSubTab);
        }
      }
    });
  }, []);

  const handleToggleMainAxes = useCallback((next?: boolean) => {
    setShowMainAxes((prev) => (typeof next === 'boolean' ? next : !prev));
  }, []);

  const handleToggleCrossedChords = useCallback((next?: boolean) => {
    setShowCrossedChords((prev) => (typeof next === 'boolean' ? next : !prev));
  }, []);

  const handleToggleHermeticLots = useCallback((next?: boolean) => {
    setShowHermeticLots((prev) => (typeof next === 'boolean' ? next : !prev));
  }, []);

  const handleUpdateCustomGeometry = useCallback(
    (updater: (prev: CustomGeometryStorageState) => CustomGeometryStorageState) => {
      setCustomGeometry((prev) => {
        const next = updater(prev);
        saveCustomGeometryState(next);
        return next;
      });
    },
    []
  );

  const handleApplyPresetDateAndLocation = useCallback(
    (
      dateIsoUtc: string,
      nextLat: number,
      nextLon: number,
      nextCityName: string,
      nextSpeedMinutesPerSec?: number
    ) => {
      setIsRealTimeLive(false);
      setIsSimulating(false);
      setCurrentDate(new Date(dateIsoUtc));
      setLat(nextLat);
      setLon(nextLon);
      setCityName(nextCityName);
      if (typeof nextSpeedMinutesPerSec === 'number' && Number.isFinite(nextSpeedMinutesPerSec)) {
        setSimSpeed(nextSpeedMinutesPerSec);
      }
    },
    [setIsRealTimeLive, setIsSimulating, setCurrentDate, setSimSpeed]
  );

  // Kalibracja wysokości planet i orbit w 3D (zakres -30 do +50)
  const [planetHeights, setPlanetHeights] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_HEIGHTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...DEFAULT_PLANET_HEIGHTS, ...parsed };
      }
    } catch {
      // Ignorujemy uszkodzony wpis pamięci podręcznej
    }
    return DEFAULT_PLANET_HEIGHTS;
  });

  // Synchronizacja przy zmianie wersji schematu wysokości (STORAGE_KEY_HEIGHTS), także podczas przeładowania modułu na żywo:
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_HEIGHTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        setPlanetHeights({ ...DEFAULT_PLANET_HEIGHTS, ...parsed });
        return;
      }
    } catch {
      // Ignorujemy błąd odczytu
    }
    setPlanetHeights(DEFAULT_PLANET_HEIGHTS);
  }, [STORAGE_KEY_HEIGHTS]);

  const updatePlanetHeight = useCallback((id: string, newH: number) => {
    const clamped = Math.max(-30, Math.min(50, Math.round(newH * 10) / 10));
    setPlanetHeights((prev) => {
      const updated = { ...prev, [id]: clamped };
      try {
        localStorage.setItem(STORAGE_KEY_HEIGHTS, JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  }, []);

  const shiftAllHeights = useCallback((delta: number) => {
    setPlanetHeights((prev) => {
      const updated: Record<string, number> = {};
      Object.entries(prev).forEach(([key, val]) => {
        updated[key] = Math.max(-30, Math.min(50, Math.round((val + delta) * 10) / 10));
      });
      try {
        localStorage.setItem(STORAGE_KEY_HEIGHTS, JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
  }, []);

  // Formatowane ciągi daty i czasu
  const { dateStr, timeStr } = useMemo(
    () => formatPolandDateTimeShort(currentDate),
    [currentDate]
  );

  // Główne obliczenia astrologiczne zsynchronizowane dla 2D i 3D
  const calcData = useMemo(() => {
    void ephemKernelTick;
    return calculateAstrologyData(
      currentDate,
      lat,
      lon,
      {},
      dateStr,
      timeStr,
      houseSystem,
      1.0
    );
  }, [currentDate, lat, lon, dateStr, timeStr, houseSystem, ephemKernelTick]);

  // Obsługa trybu czasu bieżącego (pojedynczy klik: przełącz, dwuklik: autostart)
  const toggleRealTimeLive = useCallback(() => {
    setIsRealTimeLive((prev) => {
      const next = !prev;
      if (next) {
        setIsSimulating(false);
        setCurrentDate(new Date());
      }
      return next;
    });
  }, [setIsRealTimeLive, setIsSimulating, setCurrentDate]);

  const handleLiveButtonPress = useCallback(() => {
    handleSmartClick(
      'live-clock-btn',
      () => toggleRealTimeLive(),
      () => {
        const nextAuto = !autostartPrefs.liveClock;
        setIsRealTimeLive(nextAuto);
        if (nextAuto) {
          setIsSimulating(false);
          setCurrentDate(new Date());
        }
        updateAutostartPrefs(
          (prev) => ({ ...prev, liveClock: nextAuto }),
          { label: 'Zegar czasu bieżącego', enabled: nextAuto }
        );
      }
    );
  }, [
    handleSmartClick,
    toggleRealTimeLive,
    autostartPrefs.liveClock,
    setIsRealTimeLive,
    setIsSimulating,
    setCurrentDate,
  ]);

  const handleSetNow = useCallback(() => {
    const now = new Date();
    setCurrentDate(now);
  }, [setCurrentDate]);

  const effectiveWheelRotationOffset = useMemo(() => {
    if (!isCam2WheelSynced) return wheelRotationOffset;
    return 0;
  }, [isCam2WheelSynced, wheelRotationOffset]);

  const handleManualWheelRotation = useCallback((offset: number) => {
    setIsCam2WheelSynced((prev) => (prev ? false : prev));
    setWheelRotationOffset((prev) => (Math.abs(prev - offset) < 1e-4 ? prev : offset));
  }, []);

  // Dane 4 tarcz kosmogramu (1, 2, 3, 4) dla widoków Tarcze ×2 i Tarcze ×4
  const multiWheelComputed = useMemo(() => {
    const result = {} as Record<
      ChartSlotId,
      {
        slotId: ChartSlotId;
        date: Date;
        dateStr: string;
        timeStr: string;
        lat: number;
        lon: number;
        cityName: string;
        wheelOrientation: 'ascendant' | 'natural';
        wheelRotationOffset: number;
        selectedPlanetId: string | null;
        calcData: ReturnType<typeof calculateAstrologyData>;
      }
    >;

    const activeSnap = chartSlots[activeChartSlot];
    const inFlightDeltaMs =
      (isSimulating || isRealTimeLive) && activeSnap
        ? currentDate.getTime() - activeSnap.dateMs
        : 0;

    const isMultiWheelView = viewMode === 'tarcze-2' || viewMode === 'tarcze-4';

    for (const slotId of CHART_SLOT_IDS) {
      if (slotId === activeChartSlot || !isMultiWheelView) {
        result[slotId] = {
          slotId,
          date: currentDate,
          dateStr,
          timeStr,
          lat,
          lon,
          cityName,
          wheelOrientation,
          wheelRotationOffset: effectiveWheelRotationOffset,
          selectedPlanetId,
          calcData,
        };
      } else {
        const snap = chartSlots[slotId];
        const slotDate = new Date(snap.dateMs + inFlightDeltaMs);
        const formatted = formatPolandDateTimeShort(slotDate);
        const slotCalc = calculateAstrologyData(
          slotDate,
          snap.lat,
          snap.lon,
          {},
          formatted.dateStr,
          formatted.timeStr,
          houseSystem,
          1.0
        );
        result[slotId] = {
          slotId,
          date: slotDate,
          dateStr: formatted.dateStr,
          timeStr: formatted.timeStr,
          lat: snap.lat,
          lon: snap.lon,
          cityName: snap.cityName,
          wheelOrientation: snap.wheelOrientation,
          wheelRotationOffset: snap.wheelRotationOffset,
          selectedPlanetId: snap.selectedPlanetId,
          calcData: slotCalc,
        };
      }
    }
    return result;
  }, [
    viewMode,
    activeChartSlot,
    currentDate,
    dateStr,
    timeStr,
    lat,
    lon,
    cityName,
    wheelOrientation,
    effectiveWheelRotationOffset,
    selectedPlanetId,
    calcData,
    chartSlots,
    houseSystem,
    isSimulating,
    isRealTimeLive,
  ]);


  const handleCam2WheelSync = useCallback((synced: boolean, initialOffset?: number) => {
    setIsCam2WheelSynced((prev) => (prev === synced ? prev : synced));
    if (initialOffset !== undefined) {
      setWheelRotationOffset((prev) =>
        Math.abs(prev - initialOffset) < 1e-4 ? prev : initialOffset
      );
    }
  }, []);

  const handleDateTimeChange = useCallback(
    (newDate: Date) => {
      setIsRealTimeLive((prev) => (prev ? false : prev));
      setCurrentDate((prev) => (prev.getTime() === newDate.getTime() ? prev : newDate));
    },
    [setIsRealTimeLive, setCurrentDate]
  );

  const handleLocationChange = useCallback((newLat: number, newLon: number, newCity: string) => {
    setLat(newLat);
    setLon(newLon);
    setCityName(newCity);
  }, []);

  // Obsługa wspólnej symulacji czasu
  const startSimulation = useCallback(
    (speedMinutes?: number) => {
      setIsRealTimeLive(false);
      if (typeof speedMinutes === 'number' && Number.isFinite(speedMinutes)) {
        setSimSpeed(speedMinutes);
      }
      setIsSimulating(true);
    },
    [setIsRealTimeLive, setSimSpeed, setIsSimulating]
  );

  const stopSimulation = useCallback(() => {
    setIsSimulating(false);
  }, [setIsSimulating]);

  const toggleSimDirection = useCallback(() => {
    setSimDirection?.((prev) => (prev === 1 ? -1 : 1));
  }, [setSimDirection]);

  const handleManualCoordsChange = useCallback((newLat: number, newLon: number) => {
    setLat(newLat);
    setLon(newLon);
  }, []);

  const handleCitySearch = useCallback((newCity: string) => {
    setCityName(newCity);
  }, []);

  const applyHeightPreset = useCallback(
    (preset: 'flat' | 'stepped' | 'level5' | 'level10' | 'default') => {
      const next: Record<string, number> = {};
      if (preset === 'default' || preset === 'stepped') {
        Object.assign(next, DEFAULT_PLANET_HEIGHTS);
      } else if (preset === 'flat') {
        calcData.positions.forEach((p) => {
          next[p.id] = 0.0;
        });
      } else if (preset === 'level5') {
        calcData.positions.forEach((p) => {
          next[p.id] = 5.0;
        });
      } else if (preset === 'level10') {
        calcData.positions.forEach((p) => {
          next[p.id] = 10.0;
        });
      }
      setPlanetHeights(next);
      try {
        localStorage.setItem(STORAGE_KEY_HEIGHTS, JSON.stringify(next));
      } catch (e) {}
    },
    [calcData.positions]
  );

  const activePatternName = calcData.patterns[0]?.name;

  // Na urządzeniach mobilnych (< 1024px) pozwalamy przełączać między widokiem wykresów (2D / 3D / 2D+3D) a panelem danych i ustawień
  const [mobileSection, setMobileSection] = useState<'chart' | 'controls'>('chart');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const mobileTopMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const handleOutside = (ev: PointerEvent) => {
      if (mobileTopMenuRef.current && !mobileTopMenuRef.current.contains(ev.target as Node)) {
        setIsMobileMenuOpen(false);
      }
    };
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setIsMobileMenuOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isMobileMenuOpen]);

  const handleSelectEclipse = useCallback(
    (eclipseDateUTC: Date, eLat?: number, eLon?: number, label?: string) => {
      setIsRealTimeLive(false);
      setIsSimulating(false);
      setCurrentDate(eclipseDateUTC);
      if (eLat !== undefined && eLon !== undefined) {
        setLat(eLat);
        setLon(eLon);
        if (label) setCityName(label);
      }
      setMobileSection('chart');
    },
    [setIsRealTimeLive, setIsSimulating, setCurrentDate]
  );

  return (
    <div className="flex flex-col lg:flex-row h-full w-full overflow-hidden bg-[#05070a] text-slate-100">
      {/* MOBILNY PASEK GÓRNY (widoczny tylko na telefonach i tabletach < lg) */}
      <div
        ref={mobileTopMenuRef}
        className="lg:hidden relative flex flex-col bg-slate-950 border-b border-slate-800 shrink-0 z-40"
      >
        <div className="px-2.5 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div ref={mobileSlotPickerRef} className="relative flex items-center shrink-0">
              {!isSlotPickerOpen ? (
                <button
                  type="button"
                  onClick={() => setIsSlotPickerOpen(true)}
                  title={`Obecny kosmogram: ${activeChartSlot} (${cityName} · ${dateStr} ${timeStr}) — kliknij, aby wybrać kosmogram 1, 2, 3 lub 4`}
                  className="w-6 h-6 rounded-md font-mono text-xs font-extrabold flex items-center justify-center bg-sky-500/20 text-sky-300 border border-sky-400/80 shadow-[0_0_10px_rgba(56,189,248,0.25)] hover:bg-sky-500/30 transition-colors cursor-pointer"
                >
                  {activeChartSlot}
                </button>
              ) : (
                <div className="flex items-center gap-1 bg-slate-950 border border-sky-500/50 p-0.5 rounded-lg shadow-xl">
                  {CHART_SLOT_IDS.map((slotId) => {
                    const isCurrent = slotId === activeChartSlot;
                    const info = multiWheelComputed[slotId];
                    return (
                      <button
                        key={slotId}
                        type="button"
                        onClick={() => handleSelectChartSlot(slotId)}
                        title={`Kosmogram ${slotId}: ${info.cityName} · ${info.dateStr} ${info.timeStr}`}
                        className={`w-6 h-6 rounded-md font-mono text-xs font-extrabold flex items-center justify-center border transition-all cursor-pointer ${
                          isCurrent
                            ? 'bg-sky-500/30 text-sky-200 border-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.3)]'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-sky-400/70 hover:text-white'
                        }`}
                      >
                        {slotId}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="truncate">
              <div className="text-xs font-extrabold text-sky-300 leading-none truncate">
                Kosmogram · {getWorkspaceTabLabel(viewMode)}
              </div>
              <div className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                {cityName} · {dateStr} {timeStr}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="mobile-live-btn"
              aria-label="Zegar czasu bieżącego (TERAZ)"
              aria-pressed={isRealTimeLive}
              onClick={handleLiveButtonPress}
              title="Zegar czasu bieżącego (Dwuklik: podepnij lub odepnij z autostartu)"
              className={`relative w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                isRealTimeLive
                  ? 'bg-sky-500/25 text-sky-200 border-sky-400/80'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
              }`}
            >
              <AutostartCornerPin active={autostartPrefs.liveClock} />
              <Radio className={`w-4 h-4 ${isRealTimeLive ? 'animate-pulse text-sky-300' : ''}`} />
            </button>

            <button
              type="button"
              data-testid="mobile-controls-btn"
              aria-label="Panel czasu i miejscowości"
              aria-pressed={mobileSection === 'controls'}
              onClick={() => {
                setIsMobileMenuOpen(false);
                setMobileSection(mobileSection === 'controls' ? 'chart' : 'controls');
              }}
              title="Pokaż lub ukryj panel czasu i miejscowości"
              className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                mobileSection === 'controls'
                  ? 'bg-sky-500/25 text-sky-200 border-sky-400/80'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
              }`}
            >
              <Clock className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="mobile-menu-toggle"
              aria-label={isMobileMenuOpen ? 'Zwiń menu zakładek' : 'Rozwiń menu zakładek'}
              aria-expanded={isMobileMenuOpen}
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              title={isMobileMenuOpen ? 'Zwiń menu zakładek' : 'Rozwiń menu zakładek'}
              className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
                isMobileMenuOpen
                  ? 'bg-sky-500/25 text-sky-200 border-sky-400/80'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
              }`}
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Rozwijane menu zakładek z góry po prawej w dół */}
        {isMobileMenuOpen && (
          <div
            data-testid="mobile-top-menu-drawer"
            className="absolute right-2 top-full mt-1.5 z-50 animate-menu-slide-down"
          >
            <TopWorkspaceNavBar
              activeTab={viewMode}
              onSelectTab={(nextTab) => {
                const shouldClose = nextTab !== viewMode || mobileSection === 'controls';
                setMobileSection('chart');
                setViewMode(nextTab);
                if (shouldClose) setIsMobileMenuOpen(false);
              }}
              verticalMobile
            />
          </div>
        )}
      </div>

      {/* Panel boczny z czasem, miejscowością i zegarem słonecznym */}
      <aside
        className={`${
          mobileSection === 'controls' ? 'flex flex-1' : 'hidden'
        } lg:flex w-full lg:w-[410px] lg:min-w-[410px] xl:w-[460px] xl:min-w-[460px] bg-slate-900/95 border-r border-slate-800 flex-col shadow-[10px_0_30px_rgba(0,0,0,0.5)] z-10 lg:h-full overflow-hidden shrink-0`}
      >
        <div className="hidden lg:flex px-4 py-2.5 bg-slate-950/80 border-b border-slate-800 shrink-0 items-center justify-between">
          <div className="flex items-center gap-2.5">
            {/* Minimalistyczne okienko aktywnego kosmogramu (1 -> po kliknięciu 1, 2, 3, 4) */}
            <div ref={slotPickerContainerRef} className="relative flex items-center shrink-0">
              {!isSlotPickerOpen ? (
                <button
                  type="button"
                  onClick={() => setIsSlotPickerOpen(true)}
                  title={`Obecny kosmogram: ${activeChartSlot} (${cityName} · ${dateStr} ${timeStr}) — kliknij, aby otworzyć wybór 1, 2, 3, 4`}
                  className="w-8 h-8 rounded-lg font-mono text-sm font-extrabold flex items-center justify-center bg-sky-500/20 text-sky-300 border border-sky-400/85 shadow-[0_0_12px_rgba(56,189,248,0.24)] hover:bg-sky-500/30 hover:text-sky-100 transition-all cursor-pointer select-none"
                >
                  {activeChartSlot}
                </button>
              ) : (
                <div className="flex items-center gap-1 bg-slate-950/95 border border-sky-400/60 p-1 rounded-xl shadow-[0_0_20px_rgba(2,132,199,0.28)]">
                  {CHART_SLOT_IDS.map((slotId) => {
                    const isCurrent = slotId === activeChartSlot;
                    const info = multiWheelComputed[slotId];
                    return (
                      <button
                        key={slotId}
                        type="button"
                        onClick={() => handleSelectChartSlot(slotId)}
                        title={`Kosmogram ${slotId}: ${info.cityName} · ${info.dateStr} ${info.timeStr}`}
                        className={`w-7 h-7 rounded-lg font-mono text-xs font-extrabold flex items-center justify-center border transition-all cursor-pointer select-none ${
                          isCurrent
                            ? 'bg-sky-500/30 text-sky-200 border-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.35)]'
                            : 'bg-slate-900/90 text-slate-300 border-slate-700/90 hover:bg-slate-800 hover:border-sky-400/70 hover:text-white'
                        }`}
                      >
                        {slotId}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-100 m-0 tracking-tight leading-none">
                Kosmogram Babiloński
              </h1>
              <div className="text-[10px] text-slate-400 font-mono mt-1 flex items-center gap-1 flex-wrap">
                <span>Rachuba położeń 2D i 3D ·</span>
                <select
                  value={houseSystem}
                  onChange={(e) => setHouseSystem(e.target.value as HouseSystem)}
                  aria-label="System domów horoskopowych"
                  className="bg-transparent text-sky-300 hover:text-sky-200 font-semibold border-b border-slate-700 hover:border-sky-400/70 focus:outline-none cursor-pointer py-0 pr-1"
                >
                  <option value="placidus" className="bg-slate-900 text-slate-100">
                    Domy Placidusa
                  </option>
                  <option value="porphyry" className="bg-slate-900 text-slate-100">
                    Domy Porfiriusza
                  </option>
                  <option value="topocentric" className="bg-slate-900 text-slate-100">
                    Domy Topocentryczne (Polich–Page)
                  </option>
                  <option value="regiomontanus" className="bg-slate-900 text-slate-100">
                    Domy Regiomontanusa
                  </option>
                  <option value="campanus" className="bg-slate-900 text-slate-100">
                    Domy Campanusa
                  </option>
                  <option value="equal" className="bg-slate-900 text-slate-100">
                    Domy Równe
                  </option>
                </select>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLiveButtonPress}
            title="Zegar czasu bieżącego (Dwuklik: podepnij lub odepnij z autostartu)"
            className={`relative px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border flex items-center gap-1.5 transition-colors cursor-pointer ${
              isRealTimeLive
                ? 'bg-sky-500/25 text-sky-200 border-sky-400/80'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <AutostartCornerPin active={autostartPrefs.liveClock} />
            <Radio className="w-3 h-3" />
            <span>TERAZ</span>
          </button>
        </div>

        {/* Lewy panel boczny: Nawigacja Czasu i Miejsca -> Cyfrowy Zegar i Czasy Słoneczne */}
        <div className="flex-1 flex flex-col overflow-y-auto">
          {/* Budka czasu, daty i lokalizacji */}
          <div className="p-1.5 sm:px-2.5 sm:py-1.5 border-b border-slate-800 shrink-0">
            <DateTimeLocationControls
              currentDate={currentDate}
              cityName={cityName}
              lat={lat}
              lon={lon}
              numerology={calcData.numerology}
              hideNumerology
              isSimulating={isSimulating}
              simSpeed={simSpeed}
              simDirection={simDirection}
              simStepUnit={simStepUnit}
              onSimSpeedChange={setSimSpeed}
              onSimStepUnitChange={setSimStepUnit}
              onToggleSimDirection={setSimDirection ? toggleSimDirection : undefined}
              isRealTimeLive={isRealTimeLive}
              onToggleRealTimeLive={toggleRealTimeLive}
              onDateTimeChange={handleDateTimeChange}
              onSetNow={handleSetNow}
              onStartSimulation={startSimulation}
              onStopSimulation={stopSimulation}
              onCitySearch={handleCitySearch}
              onManualCoordsChange={handleManualCoordsChange}
            />
          </div>

          {/* Wizualizacja: Niebieski Zegar Cyfrowy + Data i Dzień Tygodnia + Wschód / Górowanie / Zachód + Fazy i Zaćmienia */}
          <div className="p-1.5 sm:px-2.5 sm:py-1.5 shrink-0">
            <DigitalSolarClock
              currentDate={currentDate}
              lat={lat}
              lon={lon}
              cityName={cityName}
              isSimulating={isSimulating}
              onSelectSolarTime={handleDateTimeChange}
              onSelectEclipse={handleSelectEclipse}
            />
          </div>
        </div>
      </aside>

      {/* Główny obszar widoku (Tarcza 2D + Dysk 3D oraz zakładki działów) */}
      <main
        className={`${
          mobileSection === 'chart' ? 'flex flex-1' : 'hidden'
        } lg:flex flex-1 flex-col h-full overflow-hidden bg-[#05070a] relative`}
      >
        {/* Pasek nagłówkowy z ujednoliconym przełącznikiem zakładek (widoczny na dużych ekranach lg+) */}
        <header className="hidden lg:flex h-11 px-4 bg-slate-950/95 border-b border-slate-800 items-center justify-between gap-4 shrink-0 z-30">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold text-slate-200 whitespace-nowrap shrink-0">
              {getWorkspaceTabLabel(viewMode)}
            </span>
            <span className="text-slate-600 hidden xl:inline">·</span>
            <span className="text-[11px] font-mono tabular-nums text-slate-400 hidden xl:inline truncate">
              {cityName} ({lat.toFixed(2)}°, {lon.toFixed(2)}°) · {dateStr} {timeStr}
            </span>
          </div>

          <TopWorkspaceNavBar activeTab={viewMode} onSelectTab={setViewMode} />
        </header>

        {/* Główny obszar widoku */}
        <div className="flex-1 min-h-0 w-full h-full flex flex-col lg:flex-row overflow-hidden">
          {viewMode === 'promienie' && (
            <ModuleHost
              moduleId="promienie-sloneczne"
              onReturnToBase={() => setViewMode(isMobileLayout ? 'dysk-3d' : 'podzielony')}
              componentProps={{
                positions: calcData.positions,
                currentDate,
                lat,
                lon,
                cityName,
                onSelectLocation: handleLocationChange,
                onDateTimeChange: handleDateTimeChange,
                onJumpTo3D: () => setViewMode('podzielony'),
              }}
            />
          )}

          {viewMode === 'logika' && (
            <div className="w-full h-full flex overflow-hidden">
              <CausalLogicInfoView
                lat={lat}
                lon={lon}
                cityName={cityName}
                onSelectLocation={handleLocationChange}
                onJumpToDysk3D={() => setViewMode('podzielony')}
                onSelectEquatorPreset={() => handleLocationChange(0, 0, '4 • Równik')}
              />
            </div>
          )}

          {(viewMode === 'analiza' || viewMode === 'siatka') && (
            <ModuleHost
              moduleId="analiza"
              onReturnToBase={() => setViewMode(isMobileLayout ? 'dysk-3d' : 'podzielony')}
              componentProps={{
                analysisSubTab,
                setAnalysisSubTab,
                calcData,
                currentDate,
                lat,
                lon,
                cityName,
                dateStr,
                timeStr,
                selectedPlanetId,
                setSelectedPlanetId,
                activePatternName,
                wheelOrientation,
                setWheelOrientation,
                effectiveWheelRotationOffset,
                handleManualWheelRotation,
                showMainAxes,
                handleToggleMainAxes,
                showCrossedChords,
                handleToggleCrossedChords,
                showHermeticLots,
                handleToggleHermeticLots,
                customGeometry,
                handleUpdateCustomGeometry,
              }}
            />
          )}

          {/* WIDOK TARCZE ×2 (2 kosmogramy 2D obok siebie na całym prawym panelu) */}
          {viewMode === 'tarcze-2' && (
            <div className="w-full h-full flex-1 min-h-0 min-w-0 grid grid-cols-1 lg:grid-cols-2 lg:grid-rows-1 bg-[#05070a] overflow-hidden">
              {(activeChartSlot <= 2 ? ([1, 2] as ChartSlotId[]) : ([3, 4] as ChartSlotId[])).map(
                (slotId, idx) => {
                  const slot = multiWheelComputed[slotId];
                  const isSlotActive = slotId === activeChartSlot;
                  return (
                    <div
                      key={slotId}
                      className={`relative flex items-center justify-center overflow-hidden min-h-0 min-w-0 ${
                        idx === 0 ? 'border-b lg:border-b-0 lg:border-r border-slate-800/90' : ''
                      } ${
                        isSlotActive
                          ? 'bg-[radial-gradient(circle_at_center,_#0f1c33_0%,_#05070a_100%)] ring-1 ring-inset ring-sky-400/40'
                          : 'bg-[radial-gradient(circle_at_center,_#0d1424_0%,_#05070a_100%)]'
                      }`}
                    >
                      <CosmicWheel
                        positions={slot.calcData.positions}
                        cusps={slot.calcData.cusps}
                        aspects={slot.calcData.aspects}
                        selectedPlanetId={slot.selectedPlanetId}
                        onSelectPlanet={(planetId) => {
                          if (slotId === activeChartSlot) {
                            setSelectedPlanetId(planetId);
                          } else {
                            setChartSlots((prev) => ({
                              ...prev,
                              [slotId]: { ...prev[slotId], selectedPlanetId: planetId },
                            }));
                          }
                        }}
                        activePatternName={slot.calcData.patterns[0]?.name}
                        wheelOrientation={slot.wheelOrientation}
                        onWheelOrientationChange={(mode) => {
                          if (slotId === activeChartSlot) {
                            setWheelOrientation(mode);
                          } else {
                            setChartSlots((prev) => ({
                              ...prev,
                              [slotId]: { ...prev[slotId], wheelOrientation: mode },
                            }));
                          }
                        }}
                        wheelRotationOffset={slot.wheelRotationOffset}
                        onWheelRotationChange={(offset) => {
                          if (slotId === activeChartSlot) {
                            handleManualWheelRotation(offset);
                          } else {
                            setChartSlots((prev) => ({
                              ...prev,
                              [slotId]: { ...prev[slotId], wheelRotationOffset: offset },
                            }));
                          }
                        }}
                        currentDate={slot.date}
                        lat={slot.lat}
                        lon={slot.lon}
                        cityName={slot.cityName}
                        showAxes={showMainAxes}
                        onToggleAxes={handleToggleMainAxes}
                        showCrossedChords={showCrossedChords}
                        onToggleCrossedChords={handleToggleCrossedChords}
                        showHermeticLots={showHermeticLots}
                        onToggleHermeticLots={handleToggleHermeticLots}
                        customGeometry={customGeometry}
                        onUpdateCustomGeometry={handleUpdateCustomGeometry}
                        chartSlotId={slotId}
                        isActiveSlot={isSlotActive}
                        onActivateSlot={() => handleSelectChartSlot(slotId)}
                        slotLabelSummary={`${slot.cityName} · ${slot.dateStr} ${slot.timeStr}`}
                      />
                    </div>
                  );
                }
              )}
            </div>
          )}

          {/* WIDOK TARCZE ×4 (4 kosmogramy 2D podzielone na krzyż na całym prawym panelu) */}
          {viewMode === 'tarcze-4' && (
            <div className="relative w-full h-full flex-1 min-h-0 min-w-0 grid grid-cols-1 sm:grid-cols-2 sm:grid-rows-2 bg-[#05070a] overflow-hidden">
              {CHART_SLOT_IDS.map((slotId) => {
                const slot = multiWheelComputed[slotId];
                const isSlotActive = slotId === activeChartSlot;
                const borderClasses =
                  slotId === 1
                    ? 'border-b sm:border-r border-slate-800/90'
                    : slotId === 2
                    ? 'border-b border-slate-800/90'
                    : slotId === 3
                    ? 'border-b sm:border-b-0 sm:border-r border-slate-800/90'
                    : '';
                return (
                  <div
                    key={slotId}
                    className={`relative flex items-center justify-center overflow-hidden min-h-0 min-w-0 ${borderClasses} ${
                      isSlotActive
                        ? 'bg-[radial-gradient(circle_at_center,_#0f1c33_0%,_#05070a_100%)] ring-1 ring-inset ring-sky-400/45'
                        : 'bg-[radial-gradient(circle_at_center,_#0c1220_0%,_#05070a_100%)]'
                    }`}
                  >
                    <CosmicWheel
                      positions={slot.calcData.positions}
                      cusps={slot.calcData.cusps}
                      aspects={slot.calcData.aspects}
                      selectedPlanetId={slot.selectedPlanetId}
                      onSelectPlanet={(planetId) => {
                        if (slotId === activeChartSlot) {
                          setSelectedPlanetId(planetId);
                        } else {
                          setChartSlots((prev) => ({
                            ...prev,
                            [slotId]: { ...prev[slotId], selectedPlanetId: planetId },
                          }));
                        }
                      }}
                      activePatternName={slot.calcData.patterns[0]?.name}
                      wheelOrientation={slot.wheelOrientation}
                      onWheelOrientationChange={(mode) => {
                        if (slotId === activeChartSlot) {
                          setWheelOrientation(mode);
                        } else {
                          setChartSlots((prev) => ({
                            ...prev,
                            [slotId]: { ...prev[slotId], wheelOrientation: mode },
                          }));
                        }
                      }}
                      wheelRotationOffset={slot.wheelRotationOffset}
                      onWheelRotationChange={(offset) => {
                        if (slotId === activeChartSlot) {
                          handleManualWheelRotation(offset);
                        } else {
                          setChartSlots((prev) => ({
                            ...prev,
                            [slotId]: { ...prev[slotId], wheelRotationOffset: offset },
                          }));
                        }
                      }}
                      currentDate={slot.date}
                      lat={slot.lat}
                      lon={slot.lon}
                      cityName={slot.cityName}
                      showAxes={showMainAxes}
                      onToggleAxes={handleToggleMainAxes}
                      showCrossedChords={showCrossedChords}
                      onToggleCrossedChords={handleToggleCrossedChords}
                      showHermeticLots={showHermeticLots}
                      onToggleHermeticLots={handleToggleHermeticLots}
                      customGeometry={customGeometry}
                      onUpdateCustomGeometry={handleUpdateCustomGeometry}
                      compactMode
                      chartSlotId={slotId}
                      isActiveSlot={isSlotActive}
                      onActivateSlot={() => handleSelectChartSlot(slotId)}
                      slotLabelSummary={`${slot.cityName} · ${slot.dateStr} ${slot.timeStr}`}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {viewMode !== 'promienie' &&
            viewMode !== 'logika' &&
            viewMode !== 'analiza' &&
            viewMode !== 'siatka' &&
            viewMode !== 'tarcze-2' &&
            viewMode !== 'tarcze-4' &&
            (viewMode === 'dysk-i-globus' ||
              viewMode === 'podzielony' ||
              viewMode === 'laczenie' ||
              (viewMode === 'astrolabium' && splitAstrolabeWith2D)) && (
              <div
                className={`relative flex items-center justify-center bg-[radial-gradient(circle_at_center,_#0f172a_0%,_#05070a_100%)] overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-800/80 ${
                  viewMode === 'laczenie'
                    ? 'w-full h-[46%] min-h-[240px] shrink-0 lg:shrink lg:h-full lg:min-h-0 lg:min-w-0 lg:flex-1 lg:basis-1/2 2xl:flex-none 2xl:w-1/2 2xl:max-w-[1140px]'
                    : 'w-full flex-1 min-h-0 min-w-0 basis-1/2 lg:basis-1/2 lg:h-full 2xl:flex-none 2xl:w-1/2 2xl:max-w-[1140px]'
                }`}
              >
                <CosmicWheel
                  positions={calcData.positions}
                  cusps={calcData.cusps}
                  aspects={calcData.aspects}
                  selectedPlanetId={selectedPlanetId}
                  onSelectPlanet={setSelectedPlanetId}
                  activePatternName={activePatternName}
                  wheelOrientation={wheelOrientation}
                  onWheelOrientationChange={setWheelOrientation}
                  wheelRotationOffset={effectiveWheelRotationOffset}
                  onWheelRotationChange={handleManualWheelRotation}
                  currentDate={currentDate}
                  lat={lat}
                  lon={lon}
                  cityName={cityName}
                  showAxes={showMainAxes}
                  onToggleAxes={handleToggleMainAxes}
                  showCrossedChords={showCrossedChords}
                  onToggleCrossedChords={handleToggleCrossedChords}
                  showHermeticLots={showHermeticLots}
                  onToggleHermeticLots={handleToggleHermeticLots}
                  customGeometry={customGeometry}
                  onUpdateCustomGeometry={handleUpdateCustomGeometry}
                  alwaysConnectMode={viewMode === 'laczenie'}
                  pendingConnectFromId={viewMode === 'laczenie' ? pendingConnectFromId : undefined}
                  onPendingConnectFromIdChange={
                    viewMode === 'laczenie' ? setPendingConnectFromId : undefined
                  }
                />
              </div>
            )}

          {viewMode === 'laczenie' && (
            <ModuleHost
              moduleId="kosmogramy"
              onReturnToBase={() => setViewMode(isMobileLayout ? 'dysk-3d' : 'podzielony')}
              componentProps={{
                mode: 'laczenie',
                calcData,
                currentDate,
                lat,
                lon,
                cityName,
                dateStr,
                timeStr,
                selectedPlanetId,
                setSelectedPlanetId,
                houseSystem,
                splitAstrolabeWith2D,
                onToggleSplitWith2D: () => setSplitAstrolabeWith2D((v) => !v),
                onDateTimeChange: handleDateTimeChange,
                customGeometry,
                onUpdateCustomGeometry: handleUpdateCustomGeometry,
                pendingConnectFromId,
                setPendingConnectFromId,
                showMainAxes,
                onToggleMainAxes: handleToggleMainAxes,
                showCrossedChords,
                onToggleCrossedChords: handleToggleCrossedChords,
                onJumpTo3D: () => setViewMode('podzielony'),
                onApplyPresetDateAndLocation: handleApplyPresetDateAndLocation,
              }}
            />
          )}

          {viewMode === 'dysk-i-globus' && (
            <ModuleHost
              moduleId="globus-3d"
              onReturnToBase={() => setViewMode(isMobileLayout ? 'dysk-3d' : 'podzielony')}
              componentProps={{
                positions: calcData.positions,
                cusps: calcData.cusps,
                aspects: calcData.aspects,
                lat,
                lon,
                cityName,
                currentDate,
                selectedPlanetId,
                onSelectPlanet: setSelectedPlanetId,
                onLocationChange: handleLocationChange,
                houseSystem,
              }}
            />
          )}

          {viewMode === 'astrolabium' && (
            <ModuleHost
              moduleId="kosmogramy"
              onReturnToBase={() => setViewMode(isMobileLayout ? 'dysk-3d' : 'podzielony')}
              componentProps={{
                mode: 'astrolabium',
                calcData,
                currentDate,
                lat,
                lon,
                cityName,
                dateStr,
                timeStr,
                selectedPlanetId,
                setSelectedPlanetId,
                houseSystem,
                splitAstrolabeWith2D,
                onToggleSplitWith2D: () => setSplitAstrolabeWith2D((v) => !v),
                onDateTimeChange: handleDateTimeChange,
                customGeometry,
                onUpdateCustomGeometry: handleUpdateCustomGeometry,
                pendingConnectFromId,
                setPendingConnectFromId,
                showMainAxes,
                onToggleMainAxes: handleToggleMainAxes,
                showCrossedChords,
                onToggleCrossedChords: handleToggleCrossedChords,
                onJumpTo3D: () => setViewMode('podzielony'),
                onApplyPresetDateAndLocation: handleApplyPresetDateAndLocation,
              }}
            />
          )}

          {(viewMode === 'podzielony' || viewMode === 'dysk-3d') && (
            <div
              className={`relative flex items-center justify-center bg-[#05070a] overflow-hidden ${
                viewMode === 'podzielony'
                  ? 'w-full flex-1 min-h-0 min-w-0 basis-1/2 lg:basis-1/2 lg:h-full'
                  : 'w-full h-full flex-1 min-h-0 min-w-0'
              }`}
            >
              <CelestialSphere3D
                positions={calcData.positions}
                cusps={calcData.cusps}
                lat={lat}
                lon={lon}
                currentDate={currentDate}
                selectedPlanetId={selectedPlanetId}
                onSelectPlanet={setSelectedPlanetId}
                onLocationChange={handleLocationChange}
                planetHeights={planetHeights}
                onUpdatePlanetHeight={updatePlanetHeight}
                onShiftAllHeights={shiftAllHeights}
                onApplyHeightPreset={applyHeightPreset}
                wheelRotationOffset={effectiveWheelRotationOffset}
                wheelOrientation={wheelOrientation}
                onWheelRotationChange={setWheelRotationOffset}
                onCam2SyncChange={handleCam2WheelSync}
                onSelectEclipse={handleSelectEclipse}
                onSwitchToEclipseSim={onSwitchToEclipseSim}
                onOpenShadowExperiments={
                  isModuleEnabledAndInstalled('promienie-sloneczne', autostartPrefs.enabledModules)
                    ? () => setViewMode('promienie')
                    : undefined
                }
                houseSystem={houseSystem}
                showMainAxes={showMainAxes}
                showCrossedChords={showCrossedChords}
                onToggleCrossedChords={handleToggleCrossedChords}
                customGeometry={customGeometry}
                isMobileLayout={isMobileLayout}
              />
            </div>
          )}
        </div>

        {/* MOBILNY PASEK NA DOLE WYKRESU — wyłącznie przycisk start/stop z trójkątem (tylko < lg) */}
        <div
          data-testid="mobile-bottom-playbar"
          className="lg:hidden px-2 py-1.5 bg-slate-950/95 border-t border-slate-800 flex items-center justify-center shrink-0 z-30"
        >
          <button
            type="button"
            data-testid="mobile-play-pause-btn"
            aria-label={isSimulating ? 'Zatrzymaj ruch' : 'Uruchom ruch'}
            aria-pressed={isSimulating}
            title={isSimulating ? 'Zatrzymaj symulację' : 'Uruchom symulację'}
            onClick={() => (isSimulating ? stopSimulation() : startSimulation())}
            className={`w-11 h-8 rounded-lg flex items-center justify-center border transition-colors cursor-pointer ${
              isSimulating
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 hover:bg-rose-500/30'
                : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 hover:bg-emerald-500/30'
            }`}
          >
            {isSimulating ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>
        </div>
      </main>
    </div>
  );
}
