import { useState, useEffect, useRef } from 'react';
import { Monitor, RotateCw, Smartphone } from 'lucide-react';
import KosmogramApp from './AplikacjaKosmogramu';
import { adjustDateTimeSegment, getUTCFromPolandLocal } from './narzedzia/rachubaKosmogramu';
import { ensureAllSpecKernelsLoaded } from './astronomia/silnikEfemeryd';
import { WorkspaceTabId, getAutostartPrefs, useAutostartPrefs } from './narzedzia/preferencjeAutostartu';
import {
  ZDARZENIE_OTWORZ_EKSPERYMENT_MAGNETYCZNY,
  ZDARZENIE_POWROT_DO_LOGIKI,
} from './narzedzia/nawigacjaWarsztatu';
import {
  APP_VIEWPORT_SHELL_ID,
  AutostartToastBanner,
  MOBILE_PREVIEW_TOGGLE_EVENT,
  MODULES_MANAGER_OPEN_EVENT,
} from './komponenty/GornyPasekNawigacji';
import { ModulesManagerModal } from './komponenty/OknoZarzadzaniaModulami';
import { getOptionalModuleForTab } from './moduly/manifestModulow';
import { ModuleHost, isModuleEnabledAndInstalled } from './moduly/ladowarkaModulow';
import {
  STORAGE_KEY_LIVE_SESSION,
  isMirrorView,
  loadLiveWorkspaceSession,
  subscribeRemoteWorkspacePatch,
  updateLiveWorkspaceSession,
} from './narzedzia/synchronizacjaPrzestrzeni';

const MOBILE_PREVIEW_PRESETS = [
  { id: 'iphone' as const, label: 'iPhone 14', w: 390, h: 844 },
  { id: 'android' as const, label: 'Android', w: 360, h: 800 },
  { id: 'max' as const, label: 'Duży ekran', w: 430, h: 932 },
];

type MobilePresetId = (typeof MOBILE_PREVIEW_PRESETS)[number]['id'];

export default function App() {
  const initialPrefs = getAutostartPrefs();
  const autostartPrefs = useAutostartPrefs();
  const initialSession = loadLiveWorkspaceSession();

  const [modulesModalOpen, setModulesModalOpen] = useState<boolean>(false);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState<boolean>(false);
  const [mobilePresetId, setMobilePresetId] = useState<MobilePresetId>('iphone');
  const [mobileLandscape, setMobileLandscape] = useState<boolean>(false);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  const isMobileLayout = mobilePreviewOpen || viewportSize.w < 1024;

  const [activeTab, setActiveTab] = useState<WorkspaceTabId>(() => {
    const startOnMobile = typeof window !== 'undefined' && window.innerWidth < 1024;
    const candidate =
      isMirrorView() && initialSession?.activeTab
        ? initialSession.activeTab
        : startOnMobile
          ? initialPrefs.mobileStartupTab
          : initialPrefs.startupTab;
    const modId = getOptionalModuleForTab(candidate);
    if (modId && !isModuleEnabledAndInstalled(modId, initialPrefs.enabledModules)) {
      return startOnMobile ? 'dysk-3d' : 'podzielony';
    }
    return candidate;
  });
  const activeTabRef = useRef<WorkspaceTabId>(activeTab);
  activeTabRef.current = activeTab;
  const desktopTabBeforeMobileRef = useRef<WorkspaceTabId | null>(null);

  useEffect(() => {
    const handleOpenModules = () => setModulesModalOpen(true);
    const handleOpenMagneticExperiment = () => setActiveTab('magnetyzm');
    const handleReturnToLogic = () => setActiveTab('logika');
    window.addEventListener(MODULES_MANAGER_OPEN_EVENT, handleOpenModules);
    window.addEventListener(
      ZDARZENIE_OTWORZ_EKSPERYMENT_MAGNETYCZNY,
      handleOpenMagneticExperiment
    );
    window.addEventListener(ZDARZENIE_POWROT_DO_LOGIKI, handleReturnToLogic);
    return () => {
      window.removeEventListener(MODULES_MANAGER_OPEN_EVENT, handleOpenModules);
      window.removeEventListener(
        ZDARZENIE_OTWORZ_EKSPERYMENT_MAGNETYCZNY,
        handleOpenMagneticExperiment
      );
      window.removeEventListener(ZDARZENIE_POWROT_DO_LOGIKI, handleReturnToLogic);
    };
  }, []);

  useEffect(() => {
    const modId = getOptionalModuleForTab(activeTab);
    if (modId && !isModuleEnabledAndInstalled(modId, autostartPrefs.enabledModules)) {
      setActiveTab(isMobileLayout ? 'dysk-3d' : 'podzielony');
    }
  }, [activeTab, autostartPrefs.enabledModules, isMobileLayout]);

  useEffect(() => {
    void ensureAllSpecKernelsLoaded();
  }, []);

  // Jeden wspólny zegar główny dla wszystkich modeli (przywraca ostatnią ustawioną datę i godzinę po odświeżeniu, chyba że w autostarcie włączono czas bieżący)
  const [currentDate, setCurrentDate] = useState<Date>(() => {
    if (initialPrefs.liveClock && !isMirrorView()) return new Date();
    if (initialSession?.dateIso) {
      const parsed = new Date(initialSession.dateIso);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return getUTCFromPolandLocal(2000, 1, 1, 12, 0);
  });

  // Wspólny stan kręcenia czasem (symulacji ciągłej) oraz czasu rzeczywistego
  // simSpeed oznacza rzeczywiste minuty symulacji na 1 sekundę zegarową (od 1 min/s do 43200 min/s = 30 dni/s)
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simSpeed, setSimSpeed] = useState<number>(() =>
    typeof initialSession?.simSpeed === 'number' && Number.isFinite(initialSession.simSpeed)
      ? initialSession.simSpeed
      : 30
  );
  const [simDirection, setSimDirection] = useState<1 | -1>(() =>
    initialSession?.simDirection === -1 ? -1 : 1
  );
  const [simStepUnit, setSimStepUnit] = useState<'minute' | 'hour' | 'day'>(() =>
    initialSession?.simStepUnit === 'hour' || initialSession?.simStepUnit === 'day'
      ? initialSession.simStepUnit
      : 'minute'
  );
  const [isRealTimeLive, setIsRealTimeLive] = useState<boolean>(() =>
    isMirrorView() ? false : initialPrefs.liveClock
  );

  const currentDateRef = useRef<Date>(currentDate);
  currentDateRef.current = currentDate;
  const isSimulatingRef = useRef<boolean>(isSimulating);
  isSimulatingRef.current = isSimulating;
  const simSpeedRef = useRef<number>(simSpeed);
  simSpeedRef.current = simSpeed;
  const simDirectionRef = useRef<1 | -1>(simDirection);
  simDirectionRef.current = simDirection;
  const simStepUnitRef = useRef<'minute' | 'hour' | 'day'>(simStepUnit);
  simStepUnitRef.current = simStepUnit;
  // Flaga blokująca odsyłanie echa sesji po odebraniu zdalnej aktualizacji (zapobiega samoczynnemu zatrzymywaniu zegara)
  const suppressNextSessionBroadcastRef = useRef<boolean>(false);
  const recentBroadcastTimestampsRef = useRef<number[]>([]);

  const recordBroadcastTimestamp = (iso: string) => {
    const ms = new Date(iso).getTime();
    if (!Number.isFinite(ms)) return;
    const arr = recentBroadcastTimestampsRef.current;
    arr.push(ms);
    if (arr.length > 16) arr.splice(0, arr.length - 16);
  };

  const closeMobilePreview = () => {
    setMobilePreviewOpen(false);
    if (desktopTabBeforeMobileRef.current) {
      setActiveTab(desktopTabBeforeMobileRef.current);
      desktopTabBeforeMobileRef.current = null;
    }
  };

  // Przełącznik podglądu telefonu (bez iframe — pełne @container app 390×844 / 360×800 / 430×932)
  useEffect(() => {
    const handleToggleMobilePreview = () => {
      setMobilePreviewOpen((prev) => {
        if (!prev) {
          desktopTabBeforeMobileRef.current = activeTabRef.current;
          setActiveTab(getAutostartPrefs().mobileStartupTab);
          return true;
        }
        if (desktopTabBeforeMobileRef.current) {
          setActiveTab(desktopTabBeforeMobileRef.current);
          desktopTabBeforeMobileRef.current = null;
        }
        return false;
      });
    };
    window.addEventListener(MOBILE_PREVIEW_TOGGLE_EVENT, handleToggleMobilePreview);
    return () => {
      window.removeEventListener(MOBILE_PREVIEW_TOGGLE_EVENT, handleToggleMobilePreview);
    };
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  useEffect(() => {
    if (!mobilePreviewOpen) return;
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') closeMobilePreview();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobilePreviewOpen]);

  // Powiadom sceny WebGL/SVG o zmianie rozmiaru ramki telefonu
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [mobilePreviewOpen, mobilePresetId, mobileLandscape]);

  // Zapis bieżącej daty i zakładki na serwerze (bez obciążania klatek w trakcie symulacji i bez echa po zdalnej paczce)
  useEffect(() => {
    if (isSimulating) return;
    if (suppressNextSessionBroadcastRef.current) {
      suppressNextSessionBroadcastRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      if (isSimulatingRef.current || suppressNextSessionBroadcastRef.current) {
        suppressNextSessionBroadcastRef.current = false;
        return;
      }
      const iso = currentDate.toISOString();
      recordBroadcastTimestamp(iso);
      updateLiveWorkspaceSession({
        dateIso: iso,
        activeTab,
        simSpeed,
        simDirection,
        simStepUnit,
        isSimulating: false,
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [currentDate, activeTab, simSpeed, simDirection, simStepUnit, isSimulating]);

  useEffect(() => {
    if (!isSimulating) return;
    const initIso = currentDateRef.current.toISOString();
    recordBroadcastTimestamp(initIso);
    updateLiveWorkspaceSession({ dateIso: initIso, isSimulating: true, activeTab });
    const id = window.setInterval(() => {
      if (!isSimulatingRef.current) return;
      const iso = currentDateRef.current.toISOString();
      recordBroadcastTimestamp(iso);
      updateLiveWorkspaceSession({
        dateIso: iso,
        activeTab,
        simSpeed: simSpeedRef.current,
        simDirection: simDirectionRef.current,
        simStepUnit: simStepUnitRef.current,
        isSimulating: true,
      });
    }, 1800);
    return () => window.clearInterval(id);
  }, [isSimulating, activeTab]);

  useEffect(() => {
    const flushDate = () => {
      const iso = currentDateRef.current.toISOString();
      recordBroadcastTimestamp(iso);
      updateLiveWorkspaceSession({
        dateIso: iso,
      });
    };
    window.addEventListener('pagehide', flushDate);
    window.addEventListener('beforeunload', flushDate);
    return () => {
      window.removeEventListener('pagehide', flushDate);
      window.removeEventListener('beforeunload', flushDate);
    };
  }, []);

  // Odbiór zmian na żywo (dwukierunkowa synchronizacja użytkownik <-> agent bez przerywania aktywnego zegara echem z innych kart)
  useEffect(() => {
    return subscribeRemoteWorkspacePatch((detail) => {
      if (!detail.patch || !(STORAGE_KEY_LIVE_SESSION in detail.patch)) return;
      const remote = loadLiveWorkspaceSession(true);
      if (!remote) return;

      const isFromAgent = detail.clientId === 'agent';
      let appliedRemoteChange = false;

      if (remote.dateIso) {
        const nextDate = new Date(remote.dateIso);
        const nextMs = nextDate.getTime();
        const isEchoOfOwnBroadcast =
          Number.isFinite(nextMs) &&
          recentBroadcastTimestampsRef.current.some((ts) => Math.abs(ts - nextMs) < 1500);
        // Jeśli ta karta aktualnie napędza zegar, nie pozwalamy pasywnemu echu z innej karty przerwać symulacji
        const ignoreStalePeerWhileSimulating =
          isSimulatingRef.current && !isFromAgent && (isEchoOfOwnBroadcast || remote.isSimulating !== true);

        if (
          !Number.isNaN(nextMs) &&
          nextMs !== currentDateRef.current.getTime() &&
          !ignoreStalePeerWhileSimulating
        ) {
          appliedRemoteChange = true;
          suppressNextSessionBroadcastRef.current = true;
          setIsRealTimeLive(false);
          if (!remote.isSimulating || isFromAgent) {
            setIsSimulating(false);
          }
          setCurrentDate(nextDate);
        }
      }
      if (remote.activeTab && (isMirrorView() || isFromAgent)) {
        appliedRemoteChange = true;
        suppressNextSessionBroadcastRef.current = true;
        setActiveTab(remote.activeTab);
      }
      if (
        typeof remote.simSpeed === 'number' &&
        Number.isFinite(remote.simSpeed) &&
        remote.simSpeed !== simSpeedRef.current
      ) {
        appliedRemoteChange = true;
        suppressNextSessionBroadcastRef.current = true;
        setSimSpeed(remote.simSpeed);
      }
      if (
        (remote.simDirection === 1 || remote.simDirection === -1) &&
        remote.simDirection !== simDirectionRef.current
      ) {
        appliedRemoteChange = true;
        suppressNextSessionBroadcastRef.current = true;
        setSimDirection(remote.simDirection);
      }
      if (
        (remote.simStepUnit === 'minute' ||
          remote.simStepUnit === 'hour' ||
          remote.simStepUnit === 'day') &&
        remote.simStepUnit !== simStepUnitRef.current
      ) {
        appliedRemoteChange = true;
        suppressNextSessionBroadcastRef.current = true;
        setSimStepUnit(remote.simStepUnit);
      }
      if (appliedRemoteChange) {
        suppressNextSessionBroadcastRef.current = true;
      }
    });
  }, []);

  // Obsługa trybu czasu rzeczywistego
  useEffect(() => {
    if (!isRealTimeLive) return;
    const id = window.setInterval(() => {
      setCurrentDate(new Date());
    }, 1000);
    return () => clearInterval(id);
  }, [isRealTimeLive]);

  // Płynna pętla kręcenia datą zsynchronizowana z klatkami ekranu (bez restartu pętli przy przesuwaniu suwaka prędkości)
  useEffect(() => {
    if (!isSimulating) return;
    let lastTime = performance.now();
    let stepAccumulator = 0;
    let lastUnit: 'minute' | 'hour' | 'day' = simStepUnitRef.current;
    let frameId = 0;

    const tick = (now: number) => {
      const elapsedMs = now - lastTime;
      lastTime = now;
      if (elapsedMs > 0) {
        const dtSec = Math.min(elapsedMs / 1000, 0.05);
        const unit = simStepUnitRef.current;
        if (unit !== lastUnit) {
          stepAccumulator = 0;
          lastUnit = unit;
        }
        if (unit === 'day') {
          const daysPerSec = simSpeedRef.current / 1440;
          stepAccumulator += dtSec * daysPerSec;
          const wholeDays = Math.floor(stepAccumulator);
          if (wholeDays >= 1) {
            stepAccumulator -= wholeDays;
            const signedDays = wholeDays * simDirectionRef.current;
            setCurrentDate((prev) => adjustDateTimeSegment(prev, 'day', signedDays));
          }
        } else if (unit === 'hour') {
          const hoursPerSec = simSpeedRef.current / 60;
          stepAccumulator += dtSec * hoursPerSec;
          const wholeHours = Math.floor(stepAccumulator);
          if (wholeHours >= 1) {
            stepAccumulator -= wholeHours;
            const signedHours = wholeHours * simDirectionRef.current;
            setCurrentDate((prev) => adjustDateTimeSegment(prev, 'hour', signedHours));
          }
        } else {
          stepAccumulator = 0;
          const deltaMs = dtSec * simSpeedRef.current * simDirectionRef.current * 60000;
          if (deltaMs !== 0) {
            setCurrentDate((prev) => new Date(prev.getTime() + deltaMs));
          }
        }
      }
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [isSimulating]);

  const appTree = (
    <>
      <AutostartToastBanner />
      <ModulesManagerModal
        isOpen={modulesModalOpen}
        onClose={() => setModulesModalOpen(false)}
      />
      {activeTab === 'torus' ? (
        <ModuleHost
          moduleId="studio-torusow"
          onReturnToBase={() => setActiveTab(isMobileLayout ? 'dysk-3d' : 'podzielony')}
          componentProps={{
            currentDate,
            setCurrentDate,
            isSimulating,
            setIsSimulating,
            simSpeed,
            setSimSpeed,
            simDirection,
            setSimDirection,
            isRealTimeLive,
            setIsRealTimeLive,
            activeTab,
            onSelectTab: setActiveTab,
            onSwitchToKosmogram: () => setActiveTab('podzielony'),
          }}
        />
      ) : activeTab === 'magnetyzm' ? (
        <ModuleHost
          moduleId="pola-magnetyczne"
          onReturnToBase={() => setActiveTab(isMobileLayout ? 'dysk-3d' : 'podzielony')}
          componentProps={{
            activeTab,
            onSelectTab: setActiveTab,
            onSwitchToKosmogram: () => setActiveTab('podzielony'),
          }}
        />
      ) : activeTab === 'zacmienia-nasa' ? (
        <ModuleHost
          moduleId="model-nasa"
          onReturnToBase={() => setActiveTab(isMobileLayout ? 'dysk-3d' : 'podzielony')}
          componentProps={{
            currentDate,
            setCurrentDate,
            isSimulating,
            setIsSimulating,
            simSpeed,
            setSimSpeed,
            simDirection,
            setSimDirection,
            simStepUnit,
            setSimStepUnit,
            isRealTimeLive,
            setIsRealTimeLive,
            activeTab,
            onSelectTab: setActiveTab,
          }}
        />
      ) : (
        <KosmogramApp
          currentDate={currentDate}
          setCurrentDate={setCurrentDate}
          isSimulating={isSimulating}
          setIsSimulating={setIsSimulating}
          simSpeed={simSpeed}
          setSimSpeed={setSimSpeed}
          simDirection={simDirection}
          setSimDirection={setSimDirection}
          simStepUnit={simStepUnit}
          setSimStepUnit={setSimStepUnit}
          isRealTimeLive={isRealTimeLive}
          setIsRealTimeLive={setIsRealTimeLive}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onSwitchToEclipseSim={
            isModuleEnabledAndInstalled('model-nasa', autostartPrefs.enabledModules)
              ? () => setActiveTab('zacmienia-nasa')
              : undefined
          }
          isMobileLayout={isMobileLayout}
        />
      )}
    </>
  );

  if (mobilePreviewOpen) {
    const preset =
      MOBILE_PREVIEW_PRESETS.find((p) => p.id === mobilePresetId) ?? MOBILE_PREVIEW_PRESETS[0];
    const screenW = mobileLandscape ? preset.h : preset.w;
    const screenH = mobileLandscape ? preset.w : preset.h;
    const bezelPad = 24;
    const availW = Math.max(240, viewportSize.w - 32);
    const availH = Math.max(240, viewportSize.h - 76);
    const fitScale = Math.min(1, availW / (screenW + bezelPad), availH / (screenH + bezelPad));

    return (
      <div
        data-testid="mobile-preview-shell"
        className="flex flex-col h-[100dvh] w-full bg-[#03050a] text-slate-100 overflow-hidden select-none"
      >
        <header className="min-h-12 px-3 py-1.5 bg-slate-950/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0 z-30">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 whitespace-nowrap">
              <Smartphone className="w-4 h-4 shrink-0" />
              <span>Podgląd telefonu</span>
            </span>
            <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
              {screenW}×{screenH} px{fitScale < 0.99 ? ` (${Math.round(fitScale * 100)}%)` : ''}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-0.5 bg-slate-900 border border-slate-800 p-0.5 rounded-xl">
              {MOBILE_PREVIEW_PRESETS.map((p) => {
                const isActive = p.id === mobilePresetId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    data-testid={`mobile-preset-${p.id}`}
                    onClick={() => setMobilePresetId(p.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                      isActive
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/70'
                        : 'text-slate-400 border-transparent hover:text-white'
                    }`}
                  >
                    {p.label} ({p.w}×{p.h})
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="mobile-preview-rotate"
              onClick={() => setMobileLandscape((v) => !v)}
              title="Obróć telefon między pionem a poziomem"
              className={`h-8 px-2.5 rounded-xl text-[11px] font-semibold border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                mobileLandscape
                  ? 'bg-sky-500/25 text-sky-200 border-sky-400/80'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white hover:border-slate-600'
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{mobileLandscape ? 'Poziomo' : 'Pionowo'}</span>
            </button>

            <button
              type="button"
              data-testid="mobile-preview-close"
              onClick={closeMobilePreview}
              className="h-8 px-3 rounded-xl text-xs font-bold bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/70 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Powrót do komputera</span>
            </button>
          </div>
        </header>

        <div className="flex-1 min-h-0 flex items-center justify-center p-3 overflow-hidden bg-[radial-gradient(circle_at_center,_#0d1526_0%,_#03050a_100%)]">
          <div
            style={{
              width: `${(screenW + bezelPad) * fitScale}px`,
              height: `${(screenH + bezelPad) * fitScale}px`,
            }}
            className="relative flex items-center justify-center shrink-0"
          >
            <div
              style={{
                width: `${screenW + bezelPad}px`,
                height: `${screenH + bezelPad}px`,
                transform: `scale(${fitScale})`,
                transformOrigin: 'center center',
              }}
              className="p-3 rounded-[38px] bg-slate-900 border-[2px] border-slate-700/90 shadow-[0_24px_80px_rgba(0,0,0,0.85),0_0_0_1px_rgba(148,163,184,0.16)] flex items-center justify-center relative"
            >
              <div
                id={APP_VIEWPORT_SHELL_ID}
                data-testid="mobile-preview-screen"
                style={{
                  width: `${screenW}px`,
                  height: `${screenH}px`,
                  transform: 'translateZ(0)',
                }}
                className="app-viewport-container relative rounded-[26px] overflow-hidden bg-[#05070a] ring-1 ring-slate-800"
              >
                {appTree}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      id={APP_VIEWPORT_SHELL_ID}
      className="app-viewport-container relative w-full h-[100dvh] overflow-hidden"
    >
      {appTree}
    </div>
  );
}
