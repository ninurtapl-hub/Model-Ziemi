import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Clock,
  Compass,
  Layers,
  Menu,
  Moon,
  Radio,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import {
  DeltaTMode,
  SuneclEclipseRecord,
  getFullEclipseCanon,
  getNasaRegionDescription,
} from '../../astronomia/silnikZacmienSlonca';
import {
  getFullLunarEclipseCanon,
  LunarEclipseRecord,
} from '../../astronomia/silnikZacmienKsiezyca';
import {
  EarthShadowAtmoPatch,
  EclipsePhysicsConfig,
  EclipsePhysicsPreset,
  MoonRadiusPatchMode,
  PURE_BARE_PHYSICS_CONFIG,
  SunRadiusPatchMode,
  computeEclipsePatchComparison,
  computeEphemerisSnapshot,
  findAdjacentFullMoon,
  findAdjacentNewMoon,
  getPhysicsConfigForPreset,
} from '../../astronomia/efemerydy';
import {
  ensureDe440KernelLoaded,
  ensureSmallBodiesKernelLoaded,
  isDe440KernelReady,
  isSmallBodiesKernelReady,
  subscribeDe440Kernel,
} from '../../astronomia/jadroDe440';
import { ensureAllSpecKernelsLoaded } from '../../astronomia/silnikEfemeryd';
import {
  FullEclipseGlobeEnvelopeData,
  computeFullSolarEclipseGlobeEnvelope,
} from './obwiedniaZacmieniaNaGlobie';
import {
  CameraFocusMode,
  NasaRightDrawerId,
  SolarSystemViewport,
  ViewportVisibilityConfig,
} from './ScenaUkladuSlonecznego';
import { NasaDocumentModal } from './OknoDokumentacjiNasa';
import { DateTimeLocationControls } from '../../komponenty/SterowanieCzasemIMiejscem';
import { DigitalSolarClock } from '../../komponenty/CyfrowyZegarSloneczny';
import { getPolandLocalDate } from '../../narzedzia/rachubaKosmogramu';
import {
  STORAGE_KEY_LIVE_SESSION,
  loadLiveWorkspaceSession,
  subscribeRemoteWorkspacePatch,
  updateLiveWorkspaceSession,
} from '../../narzedzia/synchronizacjaPrzestrzeni';
import {
  WorkspaceTabId,
  useAutostartPrefs,
  updateAutostartPrefs,
  useSmartDoubleClickHandler,
} from '../../narzedzia/preferencjeAutostartu';
import {
  TopWorkspaceNavBar,
  AutostartCornerPin,
  getAppViewportWidth,
} from '../../komponenty/GornyPasekNawigacji';

interface EclipseSimulatorAppProps {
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
  isRealTimeLive?: boolean;
  setIsRealTimeLive?: React.Dispatch<React.SetStateAction<boolean>>;
  activeTab?: WorkspaceTabId;
  onSelectTab?: (tab: WorkspaceTabId) => void;
}

export default function EclipseSimulatorApp({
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
  isRealTimeLive = false,
  setIsRealTimeLive,
  activeTab = 'zacmienia-nasa',
  onSelectTab,
}: EclipseSimulatorAppProps) {
  const autostartPrefs = useAutostartPrefs();
  const handleSmartClick = useSmartDoubleClickHandler();
  const fullCanon = useMemo(() => getFullEclipseCanon(), []);
  const fullLunarCanon = useMemo(() => getFullLunarEclipseCanon(), []);

  // Wspólna lokalizacja zsynchronizowana z głównym modelem (pinezka na globie + sfera niebieska)
  const initialSession = useMemo(() => loadLiveWorkspaceSession(), []);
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
  const suppressNextSessionWriteRef = useRef<boolean>(false);

  useEffect(() => {
    if (suppressNextSessionWriteRef.current) {
      suppressNextSessionWriteRef.current = false;
      return;
    }
    updateLiveWorkspaceSession({ cityName, lat, lon });
  }, [cityName, lat, lon]);

  useEffect(() => {
    return subscribeRemoteWorkspacePatch((detail) => {
      if (!detail.patch || !(STORAGE_KEY_LIVE_SESSION in detail.patch)) return;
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
    });
  }, []);

  const [activeRightDrawer, setActiveRightDrawer] = useState<NasaRightDrawerId>(null);
  const handleSelectRightDrawer = (next: NasaRightDrawerId) => {
    if (next === 'solar-catalog') setCatalogKind('SOLAR');
    if (next === 'lunar-catalog') setCatalogKind('LUNAR');
    setActiveRightDrawer(next);
  };

  // Wspólny licznik czasu (w milisekundach UTC) sterowany z głównego zegara aplikacji
  const simTimeMs = currentDate.getTime();

  const setSimTimeMs = (updater: number | ((prevMs: number) => number)) => {
    setIsRealTimeLive?.(false);
    setCurrentDate((prevDate) => {
      const nextMs = typeof updater === 'function' ? updater(prevDate.getTime()) : updater;
      return new Date(nextMs);
    });
  };

  // Najbliższe zaćmienie Słońca względem bieżącej daty zegara
  const nearestSolarEclipse = useMemo(() => {
    let best = fullCanon[0];
    let bestDiff = Infinity;
    const targetMs = currentDate.getTime();
    for (const e of fullCanon) {
      const eMs = Date.UTC(e.year, e.month - 1, e.day, e.hourUT, e.minuteUT, e.secondUT);
      const diff = Math.abs(eMs - targetMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = e;
      }
    }
    return best;
  }, [fullCanon, currentDate]);

  // Najbliższe zaćmienie Księżyca względem bieżącej daty zegara
  const nearestLunarEclipse = useMemo(() => {
    let best = fullLunarCanon[0];
    let bestDiff = Infinity;
    const targetMs = currentDate.getTime();
    for (const e of fullLunarCanon) {
      const eMs = Date.UTC(e.year, e.month - 1, e.day, e.hourUT, e.minuteUT, e.secondUT);
      const diff = Math.abs(eMs - targetMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = e;
      }
    }
    return best;
  }, [fullLunarCanon, currentDate]);

  const initialLunarPeakMs = Date.UTC(
    nearestLunarEclipse.year,
    nearestLunarEclipse.month - 1,
    nearestLunarEclipse.day,
    nearestLunarEclipse.hourUT,
    nearestLunarEclipse.minuteUT,
    nearestLunarEclipse.secondUT
  );
  const initialSolarPeakMs = Date.UTC(
    nearestSolarEclipse.year,
    nearestSolarEclipse.month - 1,
    nearestSolarEclipse.day,
    nearestSolarEclipse.hourUT,
    nearestSolarEclipse.minuteUT,
    nearestSolarEclipse.secondUT
  );
  const startInLunarMode =
    Math.abs(simTimeMs - initialLunarPeakMs) <= 18 * 3600000 &&
    Math.abs(simTimeMs - initialLunarPeakMs) < Math.abs(simTimeMs - initialSolarPeakMs);

  const [catalogKind, setCatalogKind] = useState<'SOLAR' | 'LUNAR'>(
    startInLunarMode ? 'LUNAR' : 'SOLAR'
  );
  const [selectedEclipse, setSelectedEclipse] = useState<SuneclEclipseRecord>(nearestSolarEclipse);
  const [selectedLunarEclipse, setSelectedLunarEclipse] =
    useState<LunarEclipseRecord>(nearestLunarEclipse);
  const [cameraFocusKey, setCameraFocusKey] = useState<string>('initial-sync');

  // Filtr rodzaju zaćmień w jednolitej bazie 1901–2100
  const [eclipseKindFilter, setEclipseKindFilter] = useState<'CENTRAL' | 'TOTAL' | 'ALL'>(
    'CENTRAL'
  );
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Przełącznik sekcji na telefonie
  const [mobileSection, setMobileSection] = useState<'canvas' | 'controls'>('canvas');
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

  // Kamera oraz widoczność warstw 3D
  const [cameraMode, setCameraMode] = useState<CameraFocusMode>(
    startInLunarMode ? 'MOON_ECLIPSE' : 'EARTH_SHADOW'
  );
  const [visibility, setVisibility] = useState<ViewportVisibilityConfig>(() => ({
    showShadowCones3D: true,
    showMoonShadow: autostartPrefs.eclipseLayers.showMoonShadow,
    showEarthShadow: autostartPrefs.eclipseLayers.showEarthShadow,
    showBeamsFromSun: autostartPrefs.eclipseLayers.showBeamsFromSun,
    showIsoContours: autostartPrefs.eclipseLayers.showIsoContours,
    showCentralPath: autostartPrefs.eclipseLayers.showCentralPath,
    showLunarNodes: autostartPrefs.eclipseLayers.showLunarNodes,
    showAtmosphere: autostartPrefs.eclipseLayers.showAtmosphere,
    showMagnetosphere: autostartPrefs.eclipseLayers.showMagnetosphere,
    showGraticule: autostartPrefs.eclipseLayers.showGraticule,
    showClouds: true,
    showOrbitsAndLabels: true,
    showLabels: autostartPrefs.eclipseLayers.showLabels,
    showLilith: autostartPrefs.eclipseLayers.showLilith,
    showCelestialSphere: autostartPrefs.eclipseLayers.showCelestialSphere,
  }));

  const [isNasaModalOpen, setIsNasaModalOpen] = useState<boolean>(false);

  // Ładowanie wielomianów Czebyszewa serii 440 (1900–2100) oraz tryb czystej geometrii kontra łaty
  const [de440Tick, setDe440Tick] = useState<number>(() =>
    (isDe440KernelReady() ? 1 : 0) + (isSmallBodiesKernelReady() ? 1 : 0)
  );
  const [physicsPreset, setPhysicsPreset] = useState<EclipsePhysicsPreset>('PURE_BARE');
  const [physicsConfig, setPhysicsConfig] = useState<EclipsePhysicsConfig>(() => ({
    ...PURE_BARE_PHYSICS_CONFIG,
  }));
  const [showCustomPatches, setShowCustomPatches] = useState<boolean>(false);

  useEffect(() => {
    void ensureDe440KernelLoaded();
    void ensureSmallBodiesKernelLoaded();
    void ensureAllSpecKernelsLoaded();
    return subscribeDe440Kernel(() => {
      setDe440Tick((v) => v + 1);
    });
  }, []);

  const handleSelectPhysicsPreset = (nextPreset: EclipsePhysicsPreset) => {
    setPhysicsPreset(nextPreset);
    if (nextPreset !== 'CUSTOM') {
      setPhysicsConfig(getPhysicsConfigForPreset(nextPreset));
    }
  };

  const updateCustomPhysicsField = <K extends keyof EclipsePhysicsConfig>(
    key: K,
    val: EclipsePhysicsConfig[K]
  ) => {
    setPhysicsPreset('CUSTOM');
    setPhysicsConfig((prev) => ({ ...prev, [key]: val }));
  };

  // Znacznik czasu maksimum wybranego zaćmienia
  const bookmarkEclipseTimeMs = useMemo(() => {
    if (catalogKind === 'LUNAR') {
      return Date.UTC(
        selectedLunarEclipse.year,
        selectedLunarEclipse.month - 1,
        selectedLunarEclipse.day,
        selectedLunarEclipse.hourUT,
        selectedLunarEclipse.minuteUT,
        selectedLunarEclipse.secondUT
      );
    }
    return Date.UTC(
      selectedEclipse.year,
      selectedEclipse.month - 1,
      selectedEclipse.day,
      selectedEclipse.hourUT,
      selectedEclipse.minuteUT,
      selectedEclipse.secondUT
    );
  }, [catalogKind, selectedEclipse, selectedLunarEclipse]);

  const offsetMinutesFromBookmark = (simTimeMs - bookmarkEclipseTimeMs) / 60000;

  // Efemerydy 1:1 obliczane z bieżącej daty zegara i aktywnego zestawu parametrów brył
  const ephemeris = useMemo(() => {
    void de440Tick;
    return computeEphemerisSnapshot(currentDate, undefined, undefined, physicsConfig);
  }, [currentDate, physicsConfig, de440Tick]);

  // Zestawienie różnicowe Czystej Geometrii Trzech Brył z pięcioma łatami katalogowymi
  const patchReport = useMemo(() => {
    void de440Tick;
    return computeEclipsePatchComparison(currentDate);
  }, [currentDate, de440Tick]);

  // Pełna obwiednia i linie przebiegu pojedynczego zaćmienia Słońca na globie (czysta geometria z aktywnego physicsConfig)
  const nearestSolarPeakTimeMs = Date.UTC(
    nearestSolarEclipse.year,
    nearestSolarEclipse.month - 1,
    nearestSolarEclipse.day,
    nearestSolarEclipse.hourUT,
    nearestSolarEclipse.minuteUT,
    nearestSolarEclipse.secondUT
  );
  const isWithinSolarEnvelopeWindow = Math.abs(simTimeMs - nearestSolarPeakTimeMs) <= 14 * 3600000;
  const activeSolarEnvelopeAnchorMs = isWithinSolarEnvelopeWindow ? nearestSolarPeakTimeMs : 0;

  const fullEclipseEnvelope = useMemo<FullEclipseGlobeEnvelopeData | null>(() => {
    void de440Tick;
    if (!visibility.showCentralPath || activeSolarEnvelopeAnchorMs === 0) {
      return null;
    }
    return computeFullSolarEclipseGlobeEnvelope(
      new Date(activeSolarEnvelopeAnchorMs),
      undefined,
      physicsConfig
    );
  }, [visibility.showCentralPath, activeSolarEnvelopeAnchorMs, physicsConfig, de440Tick]);

  // Automatyczna synchronizacja wyróżnionego zaćmienia przy ruchu wspólnego zegara
  useEffect(() => {
    if (selectedEclipse.id !== nearestSolarEclipse.id) {
      setSelectedEclipse(nearestSolarEclipse);
    }
    if (selectedLunarEclipse.id !== nearestLunarEclipse.id) {
      setSelectedLunarEclipse(nearestLunarEclipse);
    }
  }, [
    nearestSolarEclipse,
    nearestLunarEclipse,
    selectedEclipse.id,
    selectedLunarEclipse.id,
  ]);

  // Filtrowana lista zaćmień Słońca (jedna pełna baza 1901–2100)
  const filteredEclipses = useMemo(() => {
    return fullCanon.filter((e) => {
      if (eclipseKindFilter === 'CENTRAL' && e.type === 'P') {
        return false;
      }
      if (eclipseKindFilter === 'TOTAL' && e.type !== 'T' && e.type !== 'A/T') {
        return false;
      }
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const region = getNasaRegionDescription(e.id)?.toLowerCase() || '';
        const matchDate =
          e.id.toLowerCase().includes(q) ||
          e.formattedDate.toLowerCase().includes(q) ||
          e.typeLabel.toLowerCase().includes(q) ||
          String(e.saros || '').includes(q) ||
          region.includes(q);
        if (!matchDate) return false;
      }
      return true;
    });
  }, [fullCanon, eclipseKindFilter, searchQuery]);

  // Filtrowana lista zaćmień Księżyca (jedna pełna baza 1901–2100)
  const filteredLunarEclipses = useMemo(() => {
    return fullLunarCanon.filter((e) => {
      if (eclipseKindFilter === 'CENTRAL' && e.type === 'N') {
        return false;
      }
      if (eclipseKindFilter === 'TOTAL' && e.type !== 'T') {
        return false;
      }
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchDate =
          e.id.toLowerCase().includes(q) ||
          e.formattedDate.toLowerCase().includes(q) ||
          String(e.saros || '').includes(q) ||
          e.regionDescription.toLowerCase().includes(q) ||
          e.typeLabel.toLowerCase().includes(q);
        if (!matchDate) return false;
      }
      return true;
    });
  }, [fullLunarCanon, eclipseKindFilter, searchQuery]);

  const handleSelectEclipse = (ecl: SuneclEclipseRecord) => {
    setIsSimulating(false);
    setCatalogKind('SOLAR');
    setSelectedEclipse(ecl);
    const targetMs = Date.UTC(
      ecl.year,
      ecl.month - 1,
      ecl.day,
      ecl.hourUT,
      ecl.minuteUT,
      ecl.secondUT
    );
    setSimTimeMs(targetMs);

    const snapAtPeak = computeEphemerisSnapshot(
      new Date(targetMs),
      undefined,
      undefined,
      physicsConfig,
      false
    );
    const targetLat =
      snapAtPeak.shadow.hasPenumbraOnEarth && Number.isFinite(snapAtPeak.shadow.latDeg)
        ? Number(snapAtPeak.shadow.latDeg.toFixed(2))
        : ecl.latDeg;
    const targetLon =
      snapAtPeak.shadow.hasPenumbraOnEarth && Number.isFinite(snapAtPeak.shadow.lonDeg)
        ? Number(snapAtPeak.shadow.lonDeg.toFixed(2))
        : ecl.lonDeg;
    if (targetLat !== undefined && targetLon !== undefined) {
      setLat(targetLat);
      setLon(targetLon);
      const reg = getNasaRegionDescription(ecl.id);
      const shortReg = reg
        ? reg.split(',')[0].replace(/\(.*\)/, '').trim()
        : 'Zaćmienie Słońca';
      setCityName(`${shortReg} (${ecl.id})`);
    }

    if (cameraMode === 'MOON_ECLIPSE') {
      setCameraMode('EARTH_SHADOW');
    }
    setCameraFocusKey(`solar-${ecl.id}-${targetMs}`);
    if (getAppViewportWidth() < 1024) {
      setMobileSection('canvas');
    }
  };

  const handleSelectLunarEclipse = (ecl: LunarEclipseRecord) => {
    setIsSimulating(false);
    setCatalogKind('LUNAR');
    setSelectedLunarEclipse(ecl);
    const targetMs = Date.UTC(
      ecl.year,
      ecl.month - 1,
      ecl.day,
      ecl.hourUT,
      ecl.minuteUT,
      ecl.secondUT
    );
    setSimTimeMs(targetMs);

    const snapAtPeak = computeEphemerisSnapshot(
      new Date(targetMs),
      undefined,
      undefined,
      physicsConfig,
      false
    );
    const targetLat = Number.isFinite(snapAtPeak.lunarShadow.subLunarLatDeg)
      ? snapAtPeak.lunarShadow.subLunarLatDeg
      : ecl.subLunarLatDeg;
    const targetLon = Number.isFinite(snapAtPeak.lunarShadow.subLunarLonDeg)
      ? snapAtPeak.lunarShadow.subLunarLonDeg
      : ecl.subLunarLonDeg;
    if (Number.isFinite(targetLat) && Number.isFinite(targetLon)) {
      setLat(targetLat);
      setLon(targetLon);
      const shortReg = ecl.regionDescription
        ? ecl.regionDescription.split(',')[0].replace(/\(.*\)/, '').trim()
        : 'Zenit Księżyca';
      setCityName(`${shortReg} (${ecl.id})`);
    }

    if (cameraMode === 'EARTH_SHADOW') {
      setCameraMode('MOON_ECLIPSE');
    }
    setCameraFocusKey(`lunar-${ecl.id}-${targetMs}`);
    if (getAppViewportWidth() < 1024) {
      setMobileSection('canvas');
    }
  };

  const handleStepNewMoon = (dir: 1 | -1) => {
    setIsSimulating(false);
    const targetDate = findAdjacentNewMoon(new Date(simTimeMs), dir, physicsConfig);
    setSimTimeMs(targetDate.getTime());
    setCameraFocusKey(`nm-${targetDate.getTime()}`);
  };

  const handleStepFullMoon = (dir: 1 | -1) => {
    setIsSimulating(false);
    const targetDate = findAdjacentFullMoon(new Date(simTimeMs), dir, physicsConfig);
    setSimTimeMs(targetDate.getTime());
    setCameraFocusKey(`fm-${targetDate.getTime()}`);
  };

  const getSolarRecordTimeMs = (e: SuneclEclipseRecord) =>
    Date.UTC(e.year, e.month - 1, e.day, e.hourUT, e.minuteUT, e.secondUT);

  const getLunarRecordTimeMs = (e: LunarEclipseRecord) =>
    Date.UTC(e.year, e.month - 1, e.day, e.hourUT, e.minuteUT, e.secondUT);

  const handleStepSolarEclipse = (dir: 1 | -1) => {
    setIsSimulating(false);
    const marginMs = 6 * 3600000;
    if (dir === 1) {
      const next = fullCanon.find((e) => getSolarRecordTimeMs(e) > simTimeMs + marginMs);
      if (next) handleSelectEclipse(next);
    } else {
      for (let i = fullCanon.length - 1; i >= 0; i--) {
        if (getSolarRecordTimeMs(fullCanon[i]) < simTimeMs - marginMs) {
          handleSelectEclipse(fullCanon[i]);
          break;
        }
      }
    }
  };

  const handleStepLunarEclipse = (dir: 1 | -1) => {
    setIsSimulating(false);
    const marginMs = 6 * 3600000;
    if (dir === 1) {
      const next = fullLunarCanon.find((e) => getLunarRecordTimeMs(e) > simTimeMs + marginMs);
      if (next) handleSelectLunarEclipse(next);
    } else {
      for (let i = fullLunarCanon.length - 1; i >= 0; i--) {
        if (getLunarRecordTimeMs(fullLunarCanon[i]) < simTimeMs - marginMs) {
          handleSelectLunarEclipse(fullLunarCanon[i]);
          break;
        }
      }
    }
  };

  const handleStepAnyEclipse = (dir: 1 | -1) => {
    setIsSimulating(false);
    const marginMs = 6 * 3600000;
    if (dir === 1) {
      const nextSol = fullCanon.find((e) => getSolarRecordTimeMs(e) > simTimeMs + marginMs);
      const nextLun = fullLunarCanon.find((e) => getLunarRecordTimeMs(e) > simTimeMs + marginMs);
      if (nextSol && nextLun) {
        if (getSolarRecordTimeMs(nextSol) <= getLunarRecordTimeMs(nextLun)) {
          handleSelectEclipse(nextSol);
        } else {
          handleSelectLunarEclipse(nextLun);
        }
      } else if (nextSol) {
        handleSelectEclipse(nextSol);
      } else if (nextLun) {
        handleSelectLunarEclipse(nextLun);
      }
    } else {
      let prevSol: SuneclEclipseRecord | null = null;
      let prevLun: LunarEclipseRecord | null = null;
      for (let i = fullCanon.length - 1; i >= 0; i--) {
        if (getSolarRecordTimeMs(fullCanon[i]) < simTimeMs - marginMs) {
          prevSol = fullCanon[i];
          break;
        }
      }
      for (let i = fullLunarCanon.length - 1; i >= 0; i--) {
        if (getLunarRecordTimeMs(fullLunarCanon[i]) < simTimeMs - marginMs) {
          prevLun = fullLunarCanon[i];
          break;
        }
      }
      if (prevSol && prevLun) {
        if (getSolarRecordTimeMs(prevSol) >= getLunarRecordTimeMs(prevLun)) {
          handleSelectEclipse(prevSol);
        } else {
          handleSelectLunarEclipse(prevLun);
        }
      } else if (prevSol) {
        handleSelectEclipse(prevSol);
      } else if (prevLun) {
        handleSelectLunarEclipse(prevLun);
      }
    }
  };

  const toggleLayer = (key: keyof ViewportVisibilityConfig) => {
    setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const setLayerValue = (key: keyof ViewportVisibilityConfig, val: boolean) => {
    setVisibility((prev) => ({ ...prev, [key]: val }));
  };

  const handleSyncNow = () => {
    setIsSimulating(false);
    setIsRealTimeLive?.(true);
    const now = new Date();
    setCurrentDate(now);
    setCameraFocusKey(`now-${now.getTime()}`);
  };

  const formatPolandDateTime = (d: Date) => {
    const pl = getPolandLocalDate(d);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(pl.getUTCDate())}.${pad(pl.getUTCMonth() + 1)}.${pl.getUTCFullYear()} · ${pad(
      pl.getUTCHours()
    )}:${pad(pl.getUTCMinutes())}:${pad(pl.getUTCSeconds())} PL`;
  };

  const regionSummary = getNasaRegionDescription(selectedEclipse.id);
  const isNearActiveBookmark = Math.abs(offsetMinutesFromBookmark) <= 180;

  // Rozwijane szufladki prawego pionowego menu (Katalog Zaćmień Słońca / Księżyca z suwakiem fazy oraz Tryb Fizyczny i Łaty Katalogowe)
  const rightMenuDrawers = (
    <>
      {(activeRightDrawer === 'solar-catalog' || activeRightDrawer === 'lunar-catalog') && (
        <div className="absolute inset-x-2 top-2 bottom-14 lg:inset-x-auto lg:top-2 lg:bottom-auto lg:max-h-[calc(100%-1rem)] lg:right-12 z-30 lg:w-[400px] xl:w-[430px] bg-slate-950/95 border border-slate-800 rounded-2xl p-3 shadow-2xl flex flex-col gap-2.5 overflow-y-auto custom-scrollbar pointer-events-auto">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2 shrink-0">
            <span className="font-bold text-amber-300 flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Katalog Zaćmień i Przebieg Fazy (1901–2100)</span>
            </span>
            <button
              type="button"
              onClick={() => setActiveRightDrawer(null)}
              className="px-2 py-0.5 rounded bg-slate-800/80 text-slate-300 hover:text-white cursor-pointer text-xs"
              title="Zamknij katalog zaćmień"
            >
              ✕
            </button>
          </div>

          {/* Skoki syzygijne i precyzyjny suwak przebiegu zaćmienia (±180 min) */}
          <div className="bg-slate-900/75 rounded-xl p-2.5 border border-slate-800/90 space-y-2 shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Skoki syzygijne i przebieg fazy
              </span>
              <span className="text-[10px] font-mono text-slate-300">
                γ = {ephemeris.shadow.gammaEr >= 0 ? '+' : ''}
                {ephemeris.shadow.gammaEr.toFixed(3)} R⊕
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                onClick={() => handleStepNewMoon(-1)}
                className="py-1 px-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-amber-300 text-[10px] font-semibold cursor-pointer transition-colors text-center"
                title="Skocz do poprzedniego Nowiu Księżyca"
              >
                ◄ Nów
              </button>
              <button
                type="button"
                onClick={() => handleStepNewMoon(1)}
                className="py-1 px-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-amber-300 text-[10px] font-semibold cursor-pointer transition-colors text-center"
                title="Skocz do następnego Nowiu Księżyca"
              >
                Nów ►
              </button>
              <button
                type="button"
                onClick={() => handleStepFullMoon(-1)}
                className="py-1 px-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-rose-300 text-[10px] font-semibold cursor-pointer transition-colors text-center"
                title="Skocz do poprzedniej Pełni Księżyca"
              >
                ◄ Pełnia
              </button>
              <button
                type="button"
                onClick={() => handleStepFullMoon(1)}
                className="py-1 px-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-rose-300 text-[10px] font-semibold cursor-pointer transition-colors text-center"
                title="Skocz do następnej Pełni Księżyca"
              >
                Pełnia ►
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1">
              <button
                type="button"
                onClick={() => handleStepSolarEclipse(-1)}
                className="py-1 px-1 rounded-lg bg-amber-950/35 hover:bg-amber-900/45 border border-amber-500/35 text-amber-200 text-[10px] font-semibold cursor-pointer transition-colors text-center"
                title="Skocz do poprzedniego zaćmienia Słońca (1901–2100)"
              >
                ◄ Zaćm. ☀
              </button>
              <button
                type="button"
                onClick={() => handleStepSolarEclipse(1)}
                className="py-1 px-1 rounded-lg bg-amber-950/35 hover:bg-amber-900/45 border border-amber-500/35 text-amber-200 text-[10px] font-semibold cursor-pointer transition-colors text-center"
                title="Skocz do następnego zaćmienia Słońca (1901–2100)"
              >
                Zaćm. ☀ ►
              </button>
              <button
                type="button"
                onClick={() => handleStepLunarEclipse(-1)}
                className="py-1 px-1 rounded-lg bg-rose-950/35 hover:bg-rose-900/45 border border-rose-500/35 text-rose-200 text-[10px] font-semibold cursor-pointer transition-colors text-center"
                title="Skocz do poprzedniego zaćmienia Księżyca (1901–2100)"
              >
                ◄ Zaćm. ☾
              </button>
              <button
                type="button"
                onClick={() => handleStepLunarEclipse(1)}
                className="py-1 px-1 rounded-lg bg-rose-950/35 hover:bg-rose-900/45 border border-rose-500/35 text-rose-200 text-[10px] font-semibold cursor-pointer transition-colors text-center"
                title="Skocz do następnego zaćmienia Księżyca (1901–2100)"
              >
                Zaćm. ☾ ►
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => handleStepAnyEclipse(-1)}
                className="py-1 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-sky-500/30 text-sky-300 text-[10px] font-semibold cursor-pointer transition-colors text-center"
              >
                ◄ Poprzednie (☀/☾)
              </button>
              <button
                type="button"
                onClick={() => handleStepAnyEclipse(1)}
                className="py-1 px-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-sky-500/30 text-sky-300 text-[10px] font-semibold cursor-pointer transition-colors text-center"
              >
                Następne (☀/☾) ►
              </button>
            </div>

            <div className="pt-1 border-t border-slate-800/70 space-y-1.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-slate-400">
                  Oś zaćmienia (
                  {catalogKind === 'SOLAR'
                    ? selectedEclipse.formattedDate
                    : selectedLunarEclipse.formattedDate}
                  ):
                </span>
                <span className="font-mono font-semibold text-sky-400">
                  {isNearActiveBookmark
                    ? `${offsetMinutesFromBookmark >= 0 ? '+' : ''}${offsetMinutesFromBookmark.toFixed(1)} min`
                    : 'Poza oknem ±3h'}
                </span>
              </div>

              <input
                type="range"
                min={-180}
                max={180}
                step={0.25}
                value={Math.max(-180, Math.min(180, offsetMinutesFromBookmark))}
                onChange={(e) => {
                  setIsSimulating(false);
                  setSimTimeMs(bookmarkEclipseTimeMs + parseFloat(e.target.value) * 60000);
                }}
                className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
              />

              <div className="grid grid-cols-5 gap-1">
                {[
                  { label: 'P1 (-150m)', min: -150 },
                  { label: 'U1 (-60m)', min: -60 },
                  { label: 'Maksimum', min: 0 },
                  { label: 'U4 (+60m)', min: 60 },
                  { label: 'P4 (+150m)', min: 150 },
                ].map((pt) => (
                  <button
                    key={pt.label}
                    type="button"
                    onClick={() => {
                      setIsSimulating(false);
                      setSimTimeMs(bookmarkEclipseTimeMs + pt.min * 60000);
                    }}
                    className={`py-1 px-1 rounded text-[9px] font-mono border cursor-pointer transition-colors ${
                      Math.abs(offsetMinutesFromBookmark - pt.min) < 3
                        ? 'bg-sky-500/20 border-sky-500/60 text-sky-300 font-bold'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {pt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Przełącznik Słońce / Księżyc + Lista zaćmień */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setCatalogKind('SOLAR');
                  setActiveRightDrawer('solar-catalog');
                }}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  catalogKind === 'SOLAR'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Zaćmienia Słońca</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCatalogKind('LUNAR');
                  setActiveRightDrawer('lunar-catalog');
                }}
                className={`py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${

                  catalogKind === 'LUNAR'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Zaćmienia Księżyca</span>
              </button>
            </div>

            {catalogKind === 'SOLAR' ? (
              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white font-mono">
                      {selectedEclipse.formattedDate}
                    </span>
                    <span className="text-[11px] font-mono text-amber-300">
                      {selectedEclipse.formattedTimeUT} UT
                    </span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                      selectedEclipse.type === 'T'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : selectedEclipse.type === 'A'
                        ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                        : selectedEclipse.type === 'A/T'
                        ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                        : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    }`}
                  >
                    {selectedEclipse.typeLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-slate-300">
                  <span>
                    Saros {selectedEclipse.saros}
                    {selectedEclipse.pathWidthKm && selectedEclipse.pathWidthKm > 0
                      ? ` · Pas ${selectedEclipse.pathWidthKm} km`
                      : ''}
                    {selectedEclipse.centralDurationFormatted &&
                    selectedEclipse.centralDurationFormatted !== '-'
                      ? ` · ${selectedEclipse.centralDurationFormatted}`
                      : ''}
                  </span>
                  {selectedEclipse.latDeg !== undefined && selectedEclipse.lonDeg !== undefined ? (
                    <button
                      type="button"
                      onClick={() => {
                        const liveLat =
                          ephemeris.shadow.hasPenumbraOnEarth &&
                          Number.isFinite(ephemeris.shadow.latDeg)
                            ? Number(ephemeris.shadow.latDeg.toFixed(2))
                            : selectedEclipse.latDeg!;
                        const liveLon =
                          ephemeris.shadow.hasPenumbraOnEarth &&
                          Number.isFinite(ephemeris.shadow.lonDeg)
                            ? Number(ephemeris.shadow.lonDeg.toFixed(2))
                            : selectedEclipse.lonDeg!;
                        setLat(liveLat);
                        setLon(liveLon);
                        setCityName(`Maks. ${selectedEclipse.formattedDate}`);
                        setCameraFocusKey(`pin-solar-${Date.now()}`);
                      }}
                      title="Przenieś czerwoną pinezkę na globie dokładnie w punkt maksimum tego zaćmienia"
                      className="px-1.5 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 cursor-pointer transition-colors"
                    >
                      📍 {selectedEclipse.latFormatted}, {selectedEclipse.lonFormatted}
                    </button>
                  ) : null}
                </div>
                {regionSummary && (
                  <div className="text-[10px] text-slate-400 truncate">{regionSummary}</div>
                )}
              </div>
            ) : (
              <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white font-mono">
                      {selectedLunarEclipse.formattedDate}
                    </span>
                    <span className="text-[11px] font-mono text-rose-300">
                      {selectedLunarEclipse.formattedTimeUT} UT
                    </span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                      selectedLunarEclipse.type === 'T'
                        ? 'bg-rose-500/25 text-rose-300 border border-rose-500/40'
                        : selectedLunarEclipse.type === 'P'
                        ? 'bg-orange-500/25 text-orange-300 border border-orange-500/40'
                        : 'bg-purple-500/25 text-purple-300 border border-purple-500/40'
                    }`}
                  >
                    {selectedLunarEclipse.typeLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-slate-300">
                  <span>
                    Saros {selectedLunarEclipse.saros} · Mag{' '}
                    {ephemeris.lunarShadow.umbralMagnitude.toFixed(2)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setLat(selectedLunarEclipse.subLunarLatDeg);
                      setLon(selectedLunarEclipse.subLunarLonDeg);
                      setCityName(`Zenit ☾ ${selectedLunarEclipse.formattedDate}`);
                      setCameraFocusKey(`pin-lunar-${Date.now()}`);
                    }}
                    title="Przenieś czerwoną pinezkę na globie dokładnie pod zenit Księżyca w maksimum zaćmienia"
                    className="px-1.5 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 cursor-pointer transition-colors"
                  >
                    📍 {selectedLunarEclipse.latFormatted}, {selectedLunarEclipse.lonFormatted}
                  </button>
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {selectedLunarEclipse.regionDescription}
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={() => setEclipseKindFilter('CENTRAL')}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer transition-colors ${
                  eclipseKindFilter === 'CENTRAL'
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {catalogKind === 'SOLAR' ? 'Centralne' : 'Cieniowe'}
              </button>
              <button
                type="button"
                onClick={() => setEclipseKindFilter('TOTAL')}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer transition-colors ${
                  eclipseKindFilter === 'TOTAL'
                    ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Całkowite
              </button>
              <button
                type="button"
                onClick={() => setEclipseKindFilter('ALL')}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold border cursor-pointer transition-colors ${
                  eclipseKindFilter === 'ALL'
                    ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Wszystkie ({catalogKind === 'SOLAR' ? fullCanon.length : fullLunarCanon.length})
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Szukaj daty, roku, Saros (np. 1954, 2026, Polska)..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
              />
            </div>

            <div className="max-h-[290px] overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
              {catalogKind === 'SOLAR'
                ? filteredEclipses.map((ecl) => {
                    const isSelected = ecl.id === selectedEclipse.id;
                    const region = getNasaRegionDescription(ecl.id);
                    return (
                      <button
                        key={ecl.id}
                        type="button"
                        onClick={() => handleSelectEclipse(ecl)}
                        className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                          isSelected
                            ? 'bg-amber-500/15 border-amber-400/70 shadow-sm'
                            : 'bg-slate-900/70 hover:bg-slate-800/80 border-slate-800/90'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="text-xs font-bold text-white font-mono">
                              {ecl.formattedDate}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">
                              {ecl.formattedTimeUT} UT
                            </span>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                              ecl.type === 'T'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : ecl.type === 'A'
                                ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                                : ecl.type === 'A/T'
                                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                                : 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                            }`}
                          >
                            {ecl.typeLabel}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                          <span>
                            Saros {ecl.saros} · γ {ecl.gamma >= 0 ? '+' : ''}
                            {ecl.gamma.toFixed(3)}
                            {ecl.pathWidthKm && ecl.pathWidthKm > 0
                              ? ` · ${ecl.pathWidthKm} km`
                              : ` · Mag ${ecl.magnitude.toFixed(2)}`}
                            {ecl.centralDurationFormatted && ecl.centralDurationFormatted !== '-'
                              ? ` · ${ecl.centralDurationFormatted}`
                              : ''}
                          </span>
                          {ecl.latFormatted && ecl.lonFormatted && (
                            <span className="text-amber-300">
                              {ecl.latFormatted}, {ecl.lonFormatted}
                            </span>
                          )}
                        </div>

                        {region && (
                          <div className="text-[10px] text-slate-400 truncate">{region}</div>
                        )}
                      </button>
                    );
                  })
                : filteredLunarEclipses.map((ecl) => {
                    const isSelected = ecl.id === selectedLunarEclipse.id;
                    return (
                      <button
                        key={ecl.id}
                        type="button"
                        onClick={() => handleSelectLunarEclipse(ecl)}
                        className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                          isSelected
                            ? 'bg-rose-500/15 border-rose-400/70 shadow-sm'
                            : 'bg-slate-900/70 hover:bg-slate-800/80 border-slate-800/90'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Calendar className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            <span className="text-xs font-bold text-white font-mono">
                              {ecl.formattedDate}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">
                              {ecl.formattedTimeUT} UT
                            </span>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                              ecl.type === 'T'
                                ? 'bg-rose-500/25 text-rose-300 border border-rose-500/40'
                                : ecl.type === 'P'
                                ? 'bg-orange-500/20 text-orange-300 border border-orange-500/40'
                                : 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                            }`}
                          >
                            {ecl.typeLabel}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                          <span>
                            Saros {ecl.saros} · γ {ecl.gamma >= 0 ? '+' : ''}
                            {ecl.gamma.toFixed(3)} · Mag{' '}
                            {ecl.umbralMagnitude > 0
                              ? ecl.umbralMagnitude.toFixed(2)
                              : ecl.penumbralMagnitude.toFixed(2)}
                          </span>
                          <span className="text-rose-300">
                            {ecl.latFormatted}, {ecl.lonFormatted}
                          </span>
                        </div>

                        <div className="text-[10px] text-slate-400 truncate">
                          {ecl.regionDescription}
                        </div>
                      </button>
                    );
                  })}
            </div>
          </div>
        </div>
      )}

      {activeRightDrawer === 'patches' && (
        <div className="absolute inset-x-2 top-2 bottom-14 lg:inset-x-auto lg:top-2 lg:bottom-auto lg:max-h-[calc(100%-1rem)] lg:right-12 z-30 lg:w-[390px] xl:w-[420px] bg-slate-950/95 border border-emerald-500/40 rounded-2xl p-3.5 shadow-2xl flex flex-col gap-2.5 overflow-y-auto custom-scrollbar pointer-events-auto">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Tryb Fizyczny i Łaty Katalogowe</span>
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border ${
                  ephemeris.activeEphemerisEngine === 'DE440'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                }`}
              >
                {ephemeris.activeEphemerisEngine === 'DE440'
                  ? 'Wielomiany 440'
                  : 'Szereg Browna'}
              </span>
              <button
                type="button"
                onClick={() => setActiveRightDrawer(null)}
                className="px-2 py-0.5 rounded bg-slate-800/80 text-slate-300 hover:text-white cursor-pointer text-xs"
                title="Zamknij panel łat katalogowych"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => handleSelectPhysicsPreset('PURE_BARE')}
              className={`py-1.5 px-2 rounded-lg text-[10px] font-semibold border text-left cursor-pointer transition-colors ${
                physicsPreset === 'PURE_BARE'
                  ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
              title="Domyślna czysta geometria trzech brył: elipsoida Ziemi bez ściany atmosferycznej, jeden promień Księżyca 1737,151 km, fotosfera Słońca 695 700 km, pomiarowy obrót Ziemi"
            >
              1. Czysta Geometria (0 łat)
            </button>
            <button
              type="button"
              onClick={() => handleSelectPhysicsPreset('ZERO_ROTATION_TABLE')}
              className={`py-1.5 px-2 rounded-lg text-[10px] font-semibold border text-left cursor-pointer transition-colors ${
                physicsPreset === 'ZERO_ROTATION_TABLE'
                  ? 'bg-rose-500/20 border-rose-400/70 text-rose-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
              title="Czysta geometria trzech brył przy równym obrocie Ziemi bez zewnętrznej tabeli poprawki zegarowej (ΔT = 0 s)"
            >
              2. Bez Tabeli Zegara (0 s)
            </button>
            <button
              type="button"
              onClick={() => handleSelectPhysicsPreset('NASA_CATALOG_2006')}
              className={`py-1.5 px-2 rounded-lg text-[10px] font-semibold border text-left cursor-pointer transition-colors ${
                physicsPreset === 'NASA_CATALOG_2006'
                  ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
              title="Oficjalne łaty kanonu z 2006 roku: podwójny promień Księżyca k1/k2, Słońce Auwersa +289,25 km, kula Ziemi 45° z regułą Danjona 1/85 i parabola zegarowa"
            >
              3. Łaty Katalogu 2006
            </button>
            <button
              type="button"
              onClick={() => handleSelectPhysicsPreset('MODERN_PATCHED')}
              className={`py-1.5 px-2 rounded-lg text-[10px] font-semibold border text-left cursor-pointer transition-colors ${
                physicsPreset === 'MODERN_PATCHED'
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-200'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
              title="Współczesne łaty dopasowane wstecznie do obserwacji: Słońce widma błyskowego +521 km, ściana mezosferyczna Ziemi +86,9 km i przesunięcie figury Księżyca 1,935 km"
            >
              4. Współczesne Łaty (+521/+87 km)
            </button>
          </div>

          <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800/90 space-y-1 text-[10px] font-mono text-slate-300">
            {catalogKind === 'SOLAR' ? (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-400">Pas cienia (0 łat / kat. / +521 km):</span>
                  <span className="text-white font-semibold">
                    {patchReport.pureSolar.pathWidthKm} / {patchReport.catalog2006Solar.pathWidthKm}{' '}
                    / {patchReport.modernFlashSolar.pathWidthKm} km
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Czas centralny (0 łat / kat. / +521):</span>
                  <span className="text-amber-300 font-semibold">
                    {patchReport.pureSolar.centralDurationSec.toFixed(1)} /{' '}
                    {patchReport.catalog2006Solar.centralDurationSec.toFixed(1)} /{' '}
                    {patchReport.modernFlashSolar.centralDurationSec.toFixed(1)} s
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between">
                  <span className="text-slate-400">Cień ⊕ (0 łat / Danjon / +86,9 km):</span>
                  <span className="text-white font-semibold">
                    {patchReport.pureLunar.earthUmbraRadiusAtMoonKm.toFixed(0)} /{' '}
                    {patchReport.danjonCatalogLunar.earthUmbraRadiusAtMoonKm.toFixed(0)} /{' '}
                    {patchReport.heraldMesosphereLunar.earthUmbraRadiusAtMoonKm.toFixed(0)} km
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Narzut ściany +86,9 km w fazie całk.:</span>
                  <span className="text-rose-300 font-semibold">
                    {patchReport.lunarTotalDurDiffHeraldVsPureSec >= 0 ? '+' : ''}
                    {patchReport.lunarTotalDurDiffHeraldVsPureSec} s (+
                    {patchReport.lunarUmbraDiffHeraldVsPureKm.toFixed(1)} km)
                  </span>
                </div>
              </>
            )}
            <div className="flex justify-between">
              <span className="text-slate-400">Przesunięcie z tabeli ΔT (kat. / bez ΔT):</span>
              <span className="text-sky-300 font-semibold">
                {Math.abs(patchReport.cat2006EastWestShiftKm).toFixed(1)} km /{' '}
                {Math.abs(patchReport.zeroDeltaTEastWestShiftKm).toFixed(1)} km
              </span>
            </div>
            {patchReport.isFutureDate && (
              <div className="flex justify-between text-amber-300">
                <span>Niepewność obrotu po XI 2026 (1σ / 2σ):</span>
                <span className="font-semibold">
                  ±{patchReport.huber1SigmaKm.toFixed(1)} / ±{patchReport.huber2SigmaKm.toFixed(1)}{' '}
                  km
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => setShowCustomPatches((v) => !v)}
              className="flex-1 py-1 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-semibold text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <SlidersHorizontal className="w-3 h-3 text-cyan-400" />
              <span>
                {showCustomPatches ? 'Zwiń ręczne przełączniki 5 łat' : 'Ręczne przełączniki 5 łat'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setIsNasaModalOpen(true)}
              className="py-1 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-semibold text-sky-300 cursor-pointer transition-colors"
              title="Otwórz pełne zestawienie porównawcze czystej geometrii i łat"
            >
              Pełny raport
            </button>
          </div>

          {showCustomPatches && (
            <div className="pt-2 border-t border-slate-800/80 space-y-2 text-[10px]">
              <div className="space-y-0.5">
                <label className="text-slate-400 block">1. Źródło położeń orbitalnych:</label>
                <select
                  value={physicsConfig.ephemerisSource}
                  onChange={(e) =>
                    updateCustomPhysicsField(
                      'ephemerisSource',
                      e.target.value as 'DE440' | 'BROWN_1954'
                    )
                  }
                  className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200"
                >
                  <option value="DE440">Wielomiany Czebyszewa serii 440 (1900–2100)</option>
                  <option value="BROWN_1954">Szereg analityczny Browna z 1954 roku</option>
                </select>
              </div>

              <div className="space-y-0.5">
                <label className="text-slate-400 block">2. Obrót Ziemi (poprawka ΔT):</label>
                <select
                  value={physicsConfig.deltaTMode}
                  onChange={(e) =>
                    updateCustomPhysicsField('deltaTMode', e.target.value as DeltaTMode)
                  }
                  className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200"
                >
                  <option value="OBSERVED_IERS">
                    Rejestr pomiarowy do XI 2026 (bez zgadywanej paraboli)
                  </option>
                  <option value="ZERO_DELTA_T">Goły równy obrót bez tabeli zegara (0,0 s)</option>
                  <option value="NASA_SECAT5_OFFICIAL">
                    Parabola katalogu zaćmień z 2006 roku
                  </option>
                  <option value="NASA_1986_EXTRAPOLATED">
                    Archiwalna parabola z publikacji 1987
                  </option>
                </select>
              </div>

              <div className="space-y-0.5">
                <label className="text-slate-400 block">3. Promień tarczy Słońca:</label>
                <select
                  value={physicsConfig.sunRadiusMode}
                  onChange={(e) =>
                    updateCustomPhysicsField(
                      'sunRadiusMode',
                      e.target.value as SunRadiusPatchMode
                    )
                  }
                  className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200"
                >
                  <option value="PURE_IAU2015_695700">
                    Czysta fotosfera (695 700,0 km · bez narzutu)
                  </option>
                  <option value="AUWERS_1891_695989">
                    Łata Auwersa z 1891 r. (695 989,25 km · +289,25 km)
                  </option>
                  <option value="FLASH_SPECTRUM_696221">
                    Łata widma błyskowego (696 221,0 km · +521,0 km)
                  </option>
                </select>
              </div>

              <div className="space-y-0.5">
                <label className="text-slate-400 block">4. Bryła i promień Księżyca:</label>
                <select
                  value={physicsConfig.moonRadiusMode}
                  onChange={(e) =>
                    updateCustomPhysicsField(
                      'moonRadiusMode',
                      e.target.value as MoonRadiusPatchMode
                    )
                  }
                  className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200"
                >
                  <option value="PURE_LOLA_1737_151">
                    Jedna spójna bryła z pomiaru laserowego (1737,151 km)
                  </option>
                  <option value="DUAL_CATALOG_K1_K2">
                    Łata dwóch promieni naraz k1/k2 (1737,966 / 1736,646 km)
                  </option>
                  <option value="IAU_1982_1738_091">
                    Dawny promień średni z 1982 r. (1738,091 km)
                  </option>
                </select>
                <label className="flex items-center gap-1.5 pt-1 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={physicsConfig.applyMoonComCofShift}
                    onChange={(e) =>
                      updateCustomPhysicsField('applyMoonComCofShift', e.target.checked)
                    }
                    className="accent-amber-400"
                  />
                  <span>Łata przesunięcia środka figury Księżyca (+1,935 km)</span>
                </label>
              </div>

              <div className="space-y-1">
                <label className="text-slate-400 block">
                  5. Bryła i ściana cienia Ziemi na Księżycu:
                </label>
                <select
                  value={physicsConfig.earthShapeInLunarShadow}
                  onChange={(e) =>
                    updateCustomPhysicsField(
                      'earthShapeInLunarShadow',
                      e.target.value as 'OBLATE_ELLIPSOID' | 'SPHERE_45_DEG'
                    )
                  }
                  className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200"
                >
                  <option value="OBLATE_ELLIPSOID">
                    Spłaszczona elipsoida Ziemi (spójna z zaćmieniami Słońca)
                  </option>
                  <option value="SPHERE_45_DEG">
                    Łata kuli ze średniego promienia 45° (bez spłaszczenia)
                  </option>
                </select>
                <select
                  value={physicsConfig.earthShadowAtmoPatch}
                  onChange={(e) =>
                    updateCustomPhysicsField(
                      'earthShadowAtmoPatch',
                      e.target.value as EarthShadowAtmoPatch
                    )
                  }
                  className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-1 text-slate-200"
                >
                  <option value="NONE_0KM">Czysta bryła Ziemi (warstwa 0,0 km)</option>
                  <option value="DANJON_1_85">
                    Łata katalogowa Danjona 1/85 (+75 km do promienia)
                  </option>
                  <option value="CHAUVENET_1_50">
                    Dawna łata Chauveneta 1/50 (mnożnik stożka 1,02)
                  </option>
                  <option value="HERALD_86_9KM">
                    Ściana mezosferyczna Heralda i Sinnotta (+86,9 km)
                  </option>
                </select>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );

  return (
    <div className="h-full w-full bg-[#0a0c10] text-slate-200 flex flex-col lg:flex-row overflow-hidden font-sans select-none">
      {/* PASEK MOBILNY GÓRNY */}
      <div
        ref={mobileTopMenuRef}
        className="lg:hidden relative flex flex-col bg-slate-950 border-b border-slate-800 shrink-0 z-40"
      >
        <div className="px-2.5 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow shrink-0">
              <Compass className="w-4 h-4 text-white" />
            </div>
            <div className="truncate">
              <span className="text-xs font-bold text-white tracking-tight block leading-tight truncate">
                Zaćmienia NASA
              </span>
              <span className="text-[10px] text-slate-400 font-mono block leading-tight truncate">
                {cityName} · {formatPolandDateTime(currentDate)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="mobile-live-btn"
              aria-label="Zegar czasu bieżącego (TERAZ)"
              aria-pressed={isRealTimeLive}
              onClick={() =>
                handleSmartClick(
                  'nasa-live-clock-mobile',
                  () => {
                    if (isRealTimeLive) {
                      setIsRealTimeLive?.(false);
                    } else {
                      handleSyncNow();
                    }
                  },
                  () => {
                    const nextLive = !autostartPrefs.liveClock;
                    if (nextLive) {
                      handleSyncNow();
                    } else {
                      setIsRealTimeLive?.(false);
                    }
                    updateAutostartPrefs(
                      (prev) => ({
                        ...prev,
                        liveClock: nextLive,
                      }),
                      {
                        label: 'Zegar: Na żywo (TERAZ)',
                        enabled: nextLive,
                      }
                    );
                  }
                )
              }
              className={`relative w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                isRealTimeLive
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
              title="Synchronizuj z czasem rzeczywistym (Dwuklik: ustaw w autostarcie)"
            >
              <AutostartCornerPin active={autostartPrefs.liveClock} />
              <Radio className={`w-4 h-4 ${isRealTimeLive ? 'animate-pulse text-emerald-400' : ''}`} />
            </button>

            <button
              type="button"
              data-testid="mobile-controls-btn"
              aria-label="Panel czasu i katalogu zaćmień"
              aria-pressed={mobileSection === 'controls'}
              onClick={() => {
                setIsMobileMenuOpen(false);
                setMobileSection((s) => (s === 'controls' ? 'canvas' : 'controls'));
              }}
              title={mobileSection === 'controls' ? 'Pokaż widok 3D' : 'Pokaż panel czasu i katalogu'}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                mobileSection === 'controls'
                  ? 'bg-sky-500/25 text-sky-200 border-sky-400/80'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
              }`}
            >
              <Clock className="w-4 h-4" />
            </button>

            {onSelectTab && (
              <button
                type="button"
                data-testid="mobile-menu-toggle"
                aria-label={isMobileMenuOpen ? 'Zwiń menu zakładek' : 'Rozwiń menu zakładek'}
                aria-expanded={isMobileMenuOpen}
                onClick={() => setIsMobileMenuOpen((prev) => !prev)}
                title={isMobileMenuOpen ? 'Zwiń menu zakładek' : 'Rozwiń menu zakładek'}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                  isMobileMenuOpen
                    ? 'bg-sky-500/25 text-sky-200 border-sky-400/80'
                    : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                }`}
              >
                {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {onSelectTab && isMobileMenuOpen && (
          <div
            data-testid="mobile-top-menu-drawer"
            className="absolute right-2 top-full mt-1.5 z-50 animate-menu-slide-down"
          >
            <TopWorkspaceNavBar
              activeTab={activeTab}
              onSelectTab={(nextTab) => {
                const shouldClose = nextTab !== activeTab || mobileSection === 'controls';
                setMobileSection('canvas');
                onSelectTab(nextTab);
                if (shouldClose) setIsMobileMenuOpen(false);
              }}
              verticalMobile
            />
          </div>
        )}
      </div>

      {/* LEWY PANEL BOCZNY: GŁÓWNY ZEGAR + CYFROWY ZEGAR SŁONECZNY */}
      <aside
        className={`${
          mobileSection === 'controls' ? 'flex flex-1 min-h-0' : 'hidden'
        } lg:flex lg:flex-initial w-full lg:w-[410px] lg:min-w-[410px] xl:w-[460px] xl:min-w-[460px] bg-slate-900/95 border-r border-slate-800 flex-col lg:h-full z-20 shadow-2xl overflow-hidden`}
      >
        <div className="hidden lg:flex px-4 py-3 border-b border-slate-800 items-center justify-between bg-slate-950/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-sky-500/20">
              <Compass className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white leading-tight">
                Zaćmienia NASA
              </h1>
              <p className="text-[10px] text-slate-400 uppercase tracking-widest">
                Wspólny Zegar i Katalog 1901–2100
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              handleSmartClick(
                'nasa-live-clock-desktop',
                () => {
                  if (isRealTimeLive) {
                    setIsRealTimeLive?.(false);
                  } else {
                    handleSyncNow();
                  }
                },
                () => {
                  const nextLive = !autostartPrefs.liveClock;
                  if (nextLive) {
                    handleSyncNow();
                  } else {
                    setIsRealTimeLive?.(false);
                  }
                  updateAutostartPrefs(
                    (prev) => ({
                      ...prev,
                      liveClock: nextLive,
                    }),
                    {
                      label: 'Zegar: Na żywo (TERAZ)',
                      enabled: nextLive,
                    }
                  );
                }
              )
            }
            className={`relative px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${
              isRealTimeLive
                ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300 shadow-sm shadow-emerald-500/20'
                : 'bg-slate-800/80 hover:bg-slate-700 text-sky-400 border-slate-700'
            }`}
            title="Synchronizuj z czasem rzeczywistym (Dwuklik: ustaw w autostarcie)"
          >
            <AutostartCornerPin active={autostartPrefs.liveClock} />
            <Radio className={`w-3 h-3 ${isRealTimeLive ? 'animate-pulse text-emerald-400' : ''}`} />
            <span>{isRealTimeLive ? 'NA ŻYWO (TERAZ)' : 'TERAZ'}</span>
          </button>
        </div>

        <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar">
          <div className="p-1.5 sm:px-2.5 sm:py-1.5 border-b border-slate-800 shrink-0">
            <DateTimeLocationControls
              currentDate={currentDate}
              cityName={cityName}
              lat={lat}
              lon={lon}
              hideNumerology
              isSimulating={isSimulating}
              simSpeed={simSpeed}
              simDirection={simDirection}
              simStepUnit={simStepUnit}
              onSimSpeedChange={(speed) => setSimSpeed(speed)}
              onSimStepUnitChange={(unit) => setSimStepUnit?.(unit)}
              onToggleSimDirection={() => setSimDirection?.((d) => (d === 1 ? -1 : 1))}
              isRealTimeLive={isRealTimeLive}
              onToggleRealTimeLive={() => {
                if (isRealTimeLive) {
                  setIsRealTimeLive?.(false);
                } else {
                  handleSyncNow();
                }
              }}
              onDateTimeChange={(newDate) => {
                setIsRealTimeLive?.(false);
                const jumpedFar =
                  Math.abs(newDate.getTime() - currentDate.getTime()) > 12 * 3600000;
                setCurrentDate(newDate);
                if (jumpedFar) {
                  setCameraFocusKey(`date-${newDate.getTime()}`);
                }
              }}
              onSetNow={handleSyncNow}
              onStartSimulation={(speed) => {
                if (speed !== undefined) setSimSpeed(speed);
                setIsRealTimeLive?.(false);
                setIsSimulating(true);
              }}
              onStopSimulation={() => setIsSimulating(false)}
              onCitySearch={(nextCity) => setCityName(nextCity)}
              onManualCoordsChange={(nextLat, nextLon) => {
                setLat(nextLat);
                setLon(nextLon);
              }}
            />
          </div>

          <div className="p-1.5 sm:px-2.5 sm:py-1.5 shrink-0">
            <DigitalSolarClock
              currentDate={currentDate}
              lat={lat}
              lon={lon}
              cityName={cityName}
              isSimulating={isSimulating}
              onSelectSolarTime={(newDate) => {
                setIsRealTimeLive?.(false);
                setCurrentDate(newDate);
              }}
              onSelectEclipse={(eclipseDateUTC, eLat, eLon, label) => {
                setIsRealTimeLive?.(false);
                setIsSimulating(false);
                setCurrentDate(eclipseDateUTC);
                if (eLat !== undefined && eLon !== undefined) {
                  setLat(eLat);
                  setLon(eLon);
                  if (label) setCityName(label);
                }
                setCameraFocusKey(`solar-clock-ecl-${eclipseDateUTC.getTime()}`);
                if (getAppViewportWidth() < 1024) {
                  setMobileSection('canvas');
                }
              }}
            />
          </div>
        </div>
      </aside>

      {/* PRAWA CZĘŚĆ: SCENA 3D */}
      <main
        className={`${
          mobileSection === 'canvas' ? 'flex' : 'hidden lg:flex'
        } flex-1 flex-col h-full bg-[#07090e] overflow-hidden relative`}
      >
        <div className="hidden lg:flex h-11 px-4 bg-slate-950/95 border-b border-slate-800 items-center justify-between gap-3 shrink-0 z-20">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold text-slate-200 tracking-tight whitespace-nowrap">
              Model NASA 3D — Zaćmienia, Księżyc i Układ Słoneczny (31 obiektów)
            </span>
            <span className="text-slate-700 hidden xl:inline">|</span>
            <span className="text-[11px] font-mono text-slate-400 hidden xl:inline truncate">
              {cityName} ({lat.toFixed(2)}°, {lon.toFixed(2)}°) ·
            </span>
            <span className="text-xs font-mono text-sky-400 truncate">
              {formatPolandDateTime(currentDate)}
            </span>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            {onSelectTab && (
              <TopWorkspaceNavBar activeTab={activeTab} onSelectTab={onSelectTab} />
            )}
          </div>
        </div>

        <div className="flex-1 relative min-h-0">
          <SolarSystemViewport
            selectedEclipseId={cameraFocusKey}
            ephemeris={ephemeris}
            fullEclipseEnvelope={fullEclipseEnvelope}
            cameraMode={cameraMode}
            onCameraModeChange={setCameraMode}
            visibility={visibility}
            onToggleLayer={toggleLayer}
            onSetLayer={setLayerValue}
            onOpenNasaModal={() => setIsNasaModalOpen(true)}
            observerLat={lat}
            observerLon={lon}
            observerCityName={cityName}
            activeRightDrawer={activeRightDrawer}
            onSelectRightDrawer={handleSelectRightDrawer}
            rightDrawerOverlay={rightMenuDrawers}
          />
        </div>
      </main>

      {/* Okno Dokumentacji Katalogu NASA */}
      <NasaDocumentModal
        isOpen={isNasaModalOpen}
        onClose={() => setIsNasaModalOpen(false)}
        selectedEclipse={selectedEclipse}
        selectedLunarEclipse={selectedLunarEclipse}
        catalogKind={catalogKind}
        liveEphemeris={ephemeris}
        patchReport={patchReport}
      />
    </div>
  );
}
