import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Columns2,
  Grid,
  Globe,
  Sparkles,
  Sun,
  Pin,
  PinOff,
  Waypoints,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Smartphone,
  Blocks,
  Magnet,
} from 'lucide-react';
import {
  WorkspaceTabId,
  useAutostartPrefs,
  updateAutostartPrefs,
  useSmartDoubleClickHandler,
  useAutostartToast,
} from '../narzedzia/preferencjeAutostartu';
import { getOptionalModuleForTab } from '../moduly/manifestModulow';
import { isModuleEnabledAndInstalled } from '../moduly/ladowarkaModulow';

export const MOBILE_PREVIEW_TOGGLE_EVENT = 'kosmogram-toggle-mobile-preview';
export const MODULES_MANAGER_OPEN_EVENT = 'kosmogram-open-modules-manager';
export const APP_VIEWPORT_SHELL_ID = 'app-viewport-shell';

export function getAppViewportWidth(): number {
  if (typeof window === 'undefined') return 1280;
  const el = document.getElementById(APP_VIEWPORT_SHELL_ID);
  return el && el.clientWidth > 0 ? el.clientWidth : window.innerWidth;
}

export interface WorkspaceTabSpec {
  id: WorkspaceTabId;
  label: string;
  desc: string;
  renderIcon: (className?: string) => React.ReactNode;
}

export const WORKSPACE_TABS: WorkspaceTabSpec[] = [
  {
    id: 'podzielony',
    label: '2D + Dysk 3D',
    desc: 'Podzielony widok: Kosmogram 2D oraz przestrzenny Dysk 3D',
    renderIcon: (cls = 'w-4 h-4') => <Columns2 className={cls} />,
  },
  {
    id: 'dysk-3d',
    label: 'Dysk 3D',
    desc: 'Pełnoekranowy widok przestrzennego Dysku 3D',
    renderIcon: (cls = 'w-4 h-4') => (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cls}
      >
        <ellipse cx="12" cy="15.5" rx="9" ry="4" />
        <path d="M5 15.5 A 7.5 8.5 0 0 1 19 15.5" opacity="0.7" />
        <line x1="12" y1="4.5" x2="12" y2="15.5" />
        <circle cx="12" cy="15.5" r="1.4" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: 'laczenie',
    label: 'Łączenie',
    desc: 'Kosmogram oraz pracownia łączenia punktów, lista połączeń i geometria koła',
    renderIcon: (cls = 'w-4 h-4') => <Waypoints className={cls} />,
  },
  {
    id: 'tarcze-2',
    label: 'Tarcze ×2',
    desc: 'Dwie tarcze Kosmogramu obok siebie — jednoczesne porównanie 2 kosmogramów',
    renderIcon: (cls = 'w-4 h-4') => (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cls}
      >
        <line x1="12" y1="2.5" x2="12" y2="21.5" opacity="0.5" />
        <circle cx="6.2" cy="12" r="4.3" />
        <circle cx="6.2" cy="12" r="1.2" fill="currentColor" stroke="none" />
        <circle cx="17.8" cy="12" r="4.3" />
        <circle cx="17.8" cy="12" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    id: 'tarcze-4',
    label: 'Tarcze ×4',
    desc: 'Cztery tarcze Kosmogramu podzielone na krzyż (kosmogramy 1, 2, 3, 4)',
    renderIcon: (cls = 'w-4 h-4') => (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cls}
      >
        <line x1="12" y1="2" x2="12" y2="22" opacity="0.55" />
        <line x1="2" y1="12" x2="22" y2="12" opacity="0.55" />
        <circle cx="6.4" cy="6.4" r="3.4" />
        <circle cx="17.6" cy="6.4" r="3.4" />
        <circle cx="6.4" cy="17.6" r="3.4" />
        <circle cx="17.6" cy="17.6" r="3.4" />
      </svg>
    ),
  },
  {
    id: 'siatka',
    label: 'Siatka i Pozycje',
    desc: 'Kosmogram wraz z siatką aspektów i listą pozycji planet (w zakładce Analiza)',
    renderIcon: (cls = 'w-4 h-4') => <Grid className={cls} />,
  },
  {
    id: 'dysk-i-globus',
    label: '2D + Glob 3D',
    desc: 'Kosmogram oraz sfera niebieska z horyzontem i 12 domami',
    renderIcon: (cls = 'w-4 h-4') => <Globe className={cls} />,
  },
  {
    id: 'astrolabium',
    label: 'Astrolabium',
    desc: 'Widok podzielony: Kosmogram obok analogowego Astrolabium do bezpośredniego porównania',
    renderIcon: (cls = 'w-4 h-4') => (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cls}
      >
        <circle cx="12" cy="13" r="8.5" />
        <circle cx="12" cy="11" r="4.8" />
        <path d="M10 3.2 a 2 2 0 1 1 4 0" />
        <line x1="6.5" y1="17.5" x2="17.5" y2="8.5" />
      </svg>
    ),
  },
  {
    id: 'analiza',
    label: 'Analiza',
    desc: 'Odczyt kosmogramu, siatka aspektów i pozycje, numerologia, żywioły oraz Projekt Człowieka',
    renderIcon: (cls = 'w-4 h-4') => <Sparkles className={cls} />,
  },
  {
    id: 'promienie',
    label: 'Promienie Słoneczne i Cień',
    desc: 'Trójwymiarowy symulator promieni słonecznych, osobistej kopuły horyzontu, transportu Jacobiego i doświadczeń cienia',
    renderIcon: (cls = 'w-4 h-4') => (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cls}
      >
        <circle cx="6.5" cy="6" r="2.2" />
        <line x1="13" y1="9.5" x2="13" y2="19" strokeWidth="2.3" />
        <line x1="4" y1="19" x2="21" y2="19" />
        <line x1="8.8" y1="7.4" x2="19.5" y2="19" strokeDasharray="2 2" opacity="0.8" />
      </svg>
    ),
  },
  {
    id: 'torus',
    label: 'Torus',
    desc: 'Współosiowe Torusy Dysku, 6 komórek wiatrów, pełny Model złotego podziału oraz Wrzeciono',
    renderIcon: (cls = 'w-4 h-4') => (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cls}
      >
        <ellipse cx="7.5" cy="12" rx="4.5" ry="6.5" />
        <ellipse cx="16.5" cy="12" rx="4.5" ry="6.5" />
        <line x1="12" y1="4" x2="12" y2="20" opacity="0.65" />
      </svg>
    ),
  },
  {
    id: 'magnetyzm',
    label: 'Pola Magnetyczne',
    desc: 'Laboratorium pól magnetycznych: soczewka magnetyczna, orbitale 3D, wiry biegunowe, ława laserowa, szkło prążkowane i matryca izolinii',
    renderIcon: (cls = 'w-4 h-4') => <Magnet className={cls} />,
  },
  {
    id: 'zacmienia-nasa',
    label: 'Model NASA',
    desc: 'Symulator Zaćmień według katalogu i geometrii stożków cienia',
    renderIcon: (cls = 'w-4 h-4') => <Sun className={cls} />,
  },
  {
    id: 'logika',
    label: 'Logika',
    desc: 'Logika przyczynowo-skutkowa, wymiary dysku, zwrotniki i przeliczniki, seria łat zaćmień oraz baza efemeryd',
    renderIcon: (cls = 'w-4 h-4') => (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cls}
      >
        <circle cx="12" cy="12" r="9.2" />
        <line x1="12" y1="11" x2="12" y2="16.5" strokeWidth="2.3" />
        <circle cx="12" cy="7.6" r="1.15" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
];

const WORKSPACE_TAB_MAP = new Map<WorkspaceTabId, WorkspaceTabSpec>(
  WORKSPACE_TABS.map((t) => [t.id, t])
);

const KOSMOGRAM_GROUP_TAB_IDS: WorkspaceTabId[] = [
  'laczenie',
  'tarcze-2',
  'tarcze-4',
  'astrolabium',
];

const KOSMOGRAM_GROUP_TABS: WorkspaceTabSpec[] = KOSMOGRAM_GROUP_TAB_IDS.map(
  (id) => WORKSPACE_TAB_MAP.get(id)!
);

type TopNavEntry =
  | { kind: 'tab'; tab: WorkspaceTabSpec }
  | { kind: 'kosmogram-group' };

const TOP_NAV_ENTRIES: TopNavEntry[] = [
  { kind: 'tab', tab: WORKSPACE_TAB_MAP.get('podzielony')! },
  { kind: 'tab', tab: WORKSPACE_TAB_MAP.get('dysk-3d')! },
  { kind: 'kosmogram-group' },
  { kind: 'tab', tab: WORKSPACE_TAB_MAP.get('dysk-i-globus')! },
  { kind: 'tab', tab: WORKSPACE_TAB_MAP.get('analiza')! },
  { kind: 'tab', tab: WORKSPACE_TAB_MAP.get('promienie')! },
  { kind: 'tab', tab: WORKSPACE_TAB_MAP.get('torus')! },
  { kind: 'tab', tab: WORKSPACE_TAB_MAP.get('magnetyzm')! },
  { kind: 'tab', tab: WORKSPACE_TAB_MAP.get('zacmienia-nasa')! },
  { kind: 'tab', tab: WORKSPACE_TAB_MAP.get('logika')! },
];

function renderKosmogramGroupIcon(cls = 'w-3.5 h-3.5 shrink-0') {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cls}
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4.5" opacity="0.7" />
      <line x1="12" y1="3" x2="12" y2="7.5" />
      <line x1="12" y1="16.5" x2="12" y2="21" />
      <line x1="3" y1="12" x2="7.5" y2="12" />
      <line x1="16.5" y1="12" x2="21" y2="12" />
    </svg>
  );
}

export function getWorkspaceTabLabel(id: WorkspaceTabId): string {
  return WORKSPACE_TABS.find((t) => t.id === id)?.label || 'Widok';
}

/**
 * Dyskretny narożny znacznik pokazujący, że dana ikona lub opcja jest podpięta do autostartu.
 */
export const AutostartCornerPin: React.FC<{ active: boolean }> = ({ active }) => {
  if (!active) return null;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_4px_rgba(251,191,36,0.85)]"
    />
  );
};

/**
 * Pływający komunikat potwierdzający podpięcie lub odpięcie ikony z autostartu po szybkim dwukliku.
 */
export const AutostartToastBanner: React.FC = () => {
  const toast = useAutostartToast();
  if (!toast) return null;

  return (
    <div className="fixed top-12 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
      <div
        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 shadow-xl ${
          toast.enabled
            ? 'bg-slate-950/95 border-amber-400/70 text-amber-200'
            : 'bg-slate-950/95 border-slate-600 text-slate-200'
        }`}
      >
        {toast.enabled ? (
          <Pin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        ) : (
          <PinOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        )}
        <span>
          {toast.enabled ? 'Podpięto do autostartu:' : 'Odpięto z autostartu:'}{' '}
          <strong className="text-white">{toast.label}</strong>
        </span>
      </div>
    </div>
  );
};

interface TopWorkspaceNavBarProps {
  activeTab: WorkspaceTabId;
  onSelectTab: (tab: WorkspaceTabId) => void;
  compactMobile?: boolean;
  verticalMobile?: boolean;
}

export const TopWorkspaceNavBar: React.FC<TopWorkspaceNavBarProps> = ({
  activeTab,
  onSelectTab,
  compactMobile = false,
  verticalMobile = false,
}) => {
  const prefs = useAutostartPrefs();
  const handleSmartClick = useSmartDoubleClickHandler();
  const [hoveredItem, setHoveredItem] = useState<
    WorkspaceTabId | 'kosmogram-group' | 'modules-manager' | 'mobile-preview' | null
  >(null);
  const [isKosmogramMenuOpen, setIsKosmogramMenuOpen] = useState(false);

  const visibleNavEntries = TOP_NAV_ENTRIES.filter((entry) => {
    if (entry.kind === 'kosmogram-group') {
      return isModuleEnabledAndInstalled('kosmogramy', prefs.enabledModules);
    }
    const modId = getOptionalModuleForTab(entry.tab.id);
    return !modId || isModuleEnabledAndInstalled(modId, prefs.enabledModules);
  });

  const navRootRef = useRef<HTMLDivElement | null>(null);
  const scrollStripRef = useRef<HTMLDivElement | null>(null);
  const activeTabBtnRef = useRef<HTMLButtonElement | null>(null);
  const kosmogramBtnRef = useRef<HTMLButtonElement | null>(null);
  const [flyoutOffsetLeft, setFlyoutOffsetLeft] = useState<number | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const showLabels = false;
  const isScrollableStrip = !verticalMobile && compactMobile;
  const showMobilePreviewBtn = !verticalMobile && prefs.showMobilePreviewButton === true;
  const isMobileAutostartScope = (compactMobile || verticalMobile) && getAppViewportWidth() < 1024;
  const currentStartupTab = isMobileAutostartScope ? prefs.mobileStartupTab : prefs.startupTab;

  const activeKosmogramSubTab =
    KOSMOGRAM_GROUP_TABS.find((t) => t.id === activeTab) || null;
  const isKosmogramGroupActive = Boolean(activeKosmogramSubTab);
  const isKosmogramGroupAutostart = KOSMOGRAM_GROUP_TAB_IDS.includes(currentStartupTab);
  const effectiveActiveTab: WorkspaceTabId = activeTab === 'siatka' ? 'analiza' : activeTab;

  const updateFlyoutPosition = useCallback(() => {
    const rootEl = navRootRef.current;
    const btnEl = kosmogramBtnRef.current;
    if (!rootEl || !btnEl) {
      setFlyoutOffsetLeft(null);
      return;
    }
    const rootRect = rootEl.getBoundingClientRect();
    const btnRect = btnEl.getBoundingClientRect();
    const desiredCenter = btnRect.left - rootRect.left + btnRect.width * 0.5;
    setFlyoutOffsetLeft(Math.max(12, desiredCenter));
  }, []);

  useEffect(() => {
    if (!isKosmogramMenuOpen) return;
    if (!verticalMobile) updateFlyoutPosition();

    const handlePointerDown = (e: PointerEvent) => {
      if (navRootRef.current && !navRootRef.current.contains(e.target as Node)) {
        setIsKosmogramMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsKosmogramMenuOpen(false);
    };
    const handleResize = () => {
      if (!verticalMobile) updateFlyoutPosition();
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [isKosmogramMenuOpen, verticalMobile, updateFlyoutPosition]);

  const updateScrollIndicators = useCallback(() => {
    const el = scrollStripRef.current;
    if (!el || !isScrollableStrip) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollLeft(el.scrollLeft > 3);
    setCanScrollRight(maxScroll > 3 && el.scrollLeft < maxScroll - 3);
  }, [isScrollableStrip]);

  useEffect(() => {
    const el = scrollStripRef.current;
    if (!el || !isScrollableStrip) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const centerActiveTab = () => {
      const activeBtn = activeTabBtnRef.current;
      if (activeBtn && el.clientWidth > 0) {
        const targetLeft =
          activeBtn.offsetLeft - el.clientWidth * 0.5 + activeBtn.offsetWidth * 0.5;
        el.scrollTo({ left: Math.max(0, targetLeft), behavior: 'auto' });
      }
      updateScrollIndicators();
    };
    centerActiveTab();
    const rafId = window.requestAnimationFrame(centerActiveTab);
    const onScroll = () => {
      updateScrollIndicators();
      if (isKosmogramMenuOpen) updateFlyoutPosition();
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(() => updateScrollIndicators());
    ro.observe(el);
    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, [activeTab, isScrollableStrip, updateScrollIndicators, isKosmogramMenuOpen, updateFlyoutPosition]);

  const nudgeScroll = (dir: -1 | 1) => {
    const el = scrollStripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 150, behavior: 'smooth' });
  };

  const onTabPress = (tab: WorkspaceTabSpec) => {
    setIsKosmogramMenuOpen(false);
    handleSmartClick(
      `top-tab-${tab.id}`,
      () => {
        onSelectTab(tab.id);
      },
      () => {
        onSelectTab(tab.id);
        const alreadyPinned = currentStartupTab === tab.id;
        if (isMobileAutostartScope) {
          if (alreadyPinned && tab.id !== 'dysk-3d') {
            updateAutostartPrefs(
              (prev) => ({ ...prev, mobileStartupTab: 'dysk-3d' }),
              { label: `${tab.label} (mobilny)`, enabled: false }
            );
          } else {
            updateAutostartPrefs(
              (prev) => ({ ...prev, mobileStartupTab: tab.id }),
              { label: `${tab.label} (mobilny)`, enabled: true }
            );
          }
        } else if (alreadyPinned && tab.id !== 'podzielony') {
          updateAutostartPrefs(
            (prev) => ({ ...prev, startupTab: 'podzielony' }),
            { label: tab.label, enabled: false }
          );
        } else {
          updateAutostartPrefs(
            (prev) => ({ ...prev, startupTab: tab.id }),
            { label: tab.label, enabled: true }
          );
        }
      }
    );
  };

  const hoveredSpec =
    hoveredItem &&
    hoveredItem !== 'kosmogram-group' &&
    hoveredItem !== 'modules-manager' &&
    hoveredItem !== 'mobile-preview'
      ? WORKSPACE_TABS.find((t) => t.id === hoveredItem) || null
      : null;

  if (verticalMobile) {
    return (
      <div
        ref={navRootRef}
        className="flex flex-col items-center gap-1 bg-slate-950/95 border border-slate-700/90 p-1 rounded-2xl shadow-2xl max-h-[calc(100cqh-5rem)] overflow-y-auto overscroll-y-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {visibleNavEntries.map((entry) => {
          if (entry.kind === 'kosmogram-group') {
            return (
              <div key="kosmogram-group" className="flex flex-col gap-1 items-stretch">
                <button
                  type="button"
                  data-testid="top-mobile-group-kosmogramy"
                  aria-label="Kosmogramy (Łączenie, Tarcze ×2, Tarcze ×4, Astrolabium)"
                  aria-expanded={isKosmogramMenuOpen}
                  onClick={() => setIsKosmogramMenuOpen((v) => !v)}
                  title="Kosmogramy: Łączenie, Tarcze ×2, Tarcze ×4 oraz Astrolabium (Klik: rozwiń)"
                  className={`relative w-8 h-8 justify-center rounded-lg text-xs font-semibold flex items-center transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    isKosmogramMenuOpen
                      ? 'bg-sky-500/35 text-sky-100 border-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.28)]'
                      : isKosmogramGroupActive
                        ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_10px_rgba(56,189,248,0.18)]'
                        : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
                  }`}
                >
                  <AutostartCornerPin active={isKosmogramGroupAutostart} />
                  <span className="flex items-center gap-2 min-w-0">
                    {activeKosmogramSubTab
                      ? activeKosmogramSubTab.renderIcon('w-3.5 h-3.5 shrink-0')
                      : renderKosmogramGroupIcon('w-3.5 h-3.5 shrink-0')}
                  </span>
                  <ChevronDown
                    className={`pointer-events-none absolute bottom-0 right-0.5 w-2.5 h-2.5 text-sky-300 transition-transform ${
                      isKosmogramMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {isKosmogramMenuOpen && (
                  <div
                    data-testid="top-mobile-flyout-kosmogramy"
                    className="flex flex-col gap-1 p-1 rounded-xl bg-slate-900/95 border border-sky-500/40"
                  >
                    {KOSMOGRAM_GROUP_TABS.map((subTab) => {
                      const isSubActive = activeTab === subTab.id;
                      const isSubAuto = currentStartupTab === subTab.id;
                      return (
                        <button
                          key={subTab.id}
                          type="button"
                          data-testid={`top-mobile-tab-${subTab.id}`}
                          onClick={() => onTabPress(subTab)}
                          title={`${subTab.label} — ${subTab.desc} (Dwuklik: autostart WŁ/WYŁ)`}
                          className={`relative w-7 h-7 justify-center rounded-lg text-xs font-semibold flex items-center transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                            isSubActive
                              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80'
                              : 'bg-slate-950/90 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white'
                          }`}
                        >
                          <AutostartCornerPin active={isSubAuto} />
                          {subTab.renderIcon('w-3.5 h-3.5 shrink-0')}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          const { tab } = entry;
          const isActive = effectiveActiveTab === tab.id;
          const isAutostart = currentStartupTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`top-mobile-tab-${tab.id}`}
              onClick={() => onTabPress(tab)}
              title={`${tab.label} — ${tab.desc} (Dwuklik: autostart WŁ/WYŁ)`}
              className={`relative w-8 h-8 justify-center rounded-lg text-xs font-semibold flex items-center transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                isActive
                  ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_10px_rgba(56,189,248,0.18)]'
                  : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
              }`}
            >
              <AutostartCornerPin active={isAutostart} />
              {tab.renderIcon('w-3.5 h-3.5 shrink-0')}
            </button>
          );
        })}

        <div className="w-5 h-px bg-slate-800 my-0.5 shrink-0" />

        <button
          type="button"
          data-testid="open-modules-manager-mobile"
          onClick={() => {
            setIsKosmogramMenuOpen(false);
            window.dispatchEvent(new CustomEvent(MODULES_MANAGER_OPEN_EVENT));
          }}
          title="Moduły — włączaj/wyłączaj działy, podgląd telefonu oraz pobieraj paczki"
          className="relative w-8 h-7 justify-center rounded-lg text-xs font-semibold flex items-center transition-colors cursor-pointer shrink-0 border bg-amber-500/15 text-amber-200 border-amber-500/40 hover:bg-amber-500/25"
        >
          <Blocks className="w-3.5 h-3.5 shrink-0" />
        </button>
      </div>
    );
  }

  return (
    <div
      ref={navRootRef}
      className={`relative flex items-center max-w-full ${
        isScrollableStrip ? 'min-w-0' : 'shrink-0'
      }`}
    >
      <div className="flex items-center gap-0.5 sm:gap-1 bg-slate-900/90 border border-slate-800 p-0.5 rounded-xl min-w-0 max-w-full">
        {isScrollableStrip && canScrollLeft && (
          <button
            type="button"
            aria-label="Przewiń zakładki w lewo"
            onClick={() => nudgeScroll(-1)}
            className="w-5 h-7 rounded-lg bg-slate-950/90 border border-slate-700/80 text-sky-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}

        <div
          ref={scrollStripRef}
          className={`relative flex items-center gap-0.5 sm:gap-1 ${
            isScrollableStrip
              ? 'overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0'
              : 'shrink-0'
          }`}
        >
          {visibleNavEntries.map((entry) => {
            if (entry.kind === 'kosmogram-group') {
              return (
                <button
                  key="kosmogram-group"
                  ref={(node) => {
                    kosmogramBtnRef.current = node;
                    if (isKosmogramGroupActive) activeTabBtnRef.current = node;
                  }}
                  type="button"
                  data-testid="top-group-kosmogramy"
                  aria-label="Kosmogramy (Łączenie, Tarcze ×2, Tarcze ×4, Astrolabium)"
                  aria-expanded={isKosmogramMenuOpen}
                  onClick={() => {
                    setIsKosmogramMenuOpen((prev) => !prev);
                  }}
                  onMouseEnter={() => setHoveredItem('kosmogram-group')}
                  onMouseLeave={() =>
                    setHoveredItem((curr) => (curr === 'kosmogram-group' ? null : curr))
                  }
                  title="Kosmogramy — Łączenie, Tarcze ×2, Tarcze ×4 oraz Astrolabium (Klik: rozwiń)"
                  className={`relative ${
                    showLabels ? 'h-7 px-2 gap-1.5' : 'w-7 h-7'
                  } rounded-lg text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                    isKosmogramMenuOpen
                      ? 'bg-sky-500/35 text-sky-100 border-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.28)]'
                      : isKosmogramGroupActive
                        ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_10px_rgba(56,189,248,0.18)]'
                        : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
                  }`}
                >
                  <AutostartCornerPin active={isKosmogramGroupAutostart} />
                  {activeKosmogramSubTab
                    ? activeKosmogramSubTab.renderIcon('w-3.5 h-3.5 shrink-0')
                    : renderKosmogramGroupIcon('w-3.5 h-3.5 shrink-0')}
                  {showLabels ? (
                    <>
                      <span>
                        {activeKosmogramSubTab ? activeKosmogramSubTab.label : 'Kosmogramy'}
                      </span>
                      <ChevronDown
                        className={`w-3 h-3 shrink-0 text-sky-300 transition-transform ${
                          isKosmogramMenuOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </>
                  ) : (
                    <ChevronDown
                      className={`pointer-events-none absolute bottom-0 right-0 w-2.5 h-2.5 text-sky-300 transition-transform ${
                        isKosmogramMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  )}
                </button>
              );
            }

            const { tab } = entry;
            const isActive = effectiveActiveTab === tab.id;
            const isAutostart = currentStartupTab === tab.id;

            return (
              <button
                key={tab.id}
                ref={isActive ? activeTabBtnRef : undefined}
                type="button"
                data-testid={`top-tab-${tab.id}`}
                onClick={() => onTabPress(tab)}
                onMouseEnter={() => setHoveredItem(tab.id)}
                onMouseLeave={() => setHoveredItem((curr) => (curr === tab.id ? null : curr))}
                title={`${tab.label} — ${tab.desc} (Dwuklik: autostart WŁ/WYŁ)`}
                className={`relative ${
                  showLabels ? 'h-7 px-2 gap-1.5' : 'w-7 h-7'
                } rounded-lg text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                  isActive
                    ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_10px_rgba(56,189,248,0.18)]'
                    : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
                }`}
              >
                <AutostartCornerPin active={isAutostart} />
                {tab.renderIcon('w-3.5 h-3.5 shrink-0')}
                {showLabels && <span>{tab.label}</span>}
              </button>
            );
          })}
        </div>

        {isScrollableStrip && canScrollRight && (
          <button
            type="button"
            aria-label="Przewiń zakładki w prawo"
            onClick={() => nudgeScroll(1)}
            className="w-5 h-7 rounded-lg bg-slate-950/90 border border-slate-700/80 text-sky-300 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}

        <div className="w-px h-4 bg-slate-800 mx-0.5 shrink-0" />

        <button
          type="button"
          data-testid="open-modules-manager"
          aria-label="Moduły aplikacji"
          onClick={() => {
            setIsKosmogramMenuOpen(false);
            window.dispatchEvent(new CustomEvent(MODULES_MANAGER_OPEN_EVENT));
          }}
          onMouseEnter={() => setHoveredItem('modules-manager')}
          onMouseLeave={() =>
            setHoveredItem((curr) => (curr === 'modules-manager' ? null : curr))
          }
          title="Moduły — włączaj/wyłączaj działy, podgląd telefonu oraz pobieraj paczki i kod"
          className="relative w-7 h-7 rounded-lg text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer whitespace-nowrap shrink-0 border bg-amber-500/15 text-amber-200 border-amber-500/40 hover:bg-amber-500/25 hover:text-amber-100 hover:border-amber-400/70"
        >
          <Blocks className="w-3.5 h-3.5 shrink-0" />
        </button>

        {showMobilePreviewBtn && (
          <button
            type="button"
            data-testid="toggle-mobile-preview"
            aria-label="Podgląd wersji mobilnej (Telefon)"
            onClick={() => {
              setIsKosmogramMenuOpen(false);
              window.dispatchEvent(new CustomEvent(MOBILE_PREVIEW_TOGGLE_EVENT));
            }}
            onMouseEnter={() => setHoveredItem('mobile-preview')}
            onMouseLeave={() =>
              setHoveredItem((curr) => (curr === 'mobile-preview' ? null : curr))
            }
            title="Podgląd wersji mobilnej (ramka telefonu 390×844)"
            className="hidden lg:flex relative w-7 h-7 rounded-lg items-center justify-center transition-colors cursor-pointer shrink-0 border bg-slate-950/85 text-emerald-300 border-slate-800 hover:bg-emerald-500/20 hover:text-emerald-200 hover:border-emerald-400/70"
          >
            <Smartphone className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Wysuwane podmenu zakładki Kosmogramy (renderowane poza przewijanym paskiem, żeby nigdy się nie przycinało) */}
      {isKosmogramMenuOpen && (
        <div
          data-testid="top-flyout-kosmogramy"
          style={
            flyoutOffsetLeft !== null && !compactMobile
              ? { left: `${flyoutOffsetLeft}px`, transform: 'translateX(-50%)' }
              : { right: 0 }
          }
          className="absolute top-full mt-1.5 z-50 flex flex-wrap items-center gap-1 bg-slate-950/95 border border-sky-500/45 p-1.5 rounded-xl shadow-2xl w-max max-w-[calc(100vw-1rem)]"
        >
          {KOSMOGRAM_GROUP_TABS.map((subTab) => {
            const isSubActive = activeTab === subTab.id;
            const isSubAuto = currentStartupTab === subTab.id;
            return (
              <button
                key={subTab.id}
                type="button"
                data-testid={`top-tab-${subTab.id}`}
                onClick={() => onTabPress(subTab)}
                title={`${subTab.label} — ${subTab.desc} (Dwuklik: autostart WŁ/WYŁ)`}
                className={`relative h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
                  isSubActive
                    ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.2)]'
                    : 'bg-slate-900/90 text-slate-200 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
                }`}
              >
                <AutostartCornerPin active={isSubAuto} />
                {subTab.renderIcon('w-3.5 h-3.5 shrink-0')}
                <span>{subTab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Natychmiastowy dymek z nazwą zakładki i statusem autostartu (na komputerze, gdy podmenu jest zamknięte) */}
      {!compactMobile && !isKosmogramMenuOpen && hoveredItem === 'kosmogram-group' && (
        <div className="hidden lg:flex pointer-events-none absolute right-0 top-full mt-1.5 z-50 px-2.5 py-1.5 rounded-lg bg-slate-950/95 border border-slate-700 text-xs text-slate-200 shadow-xl items-center gap-2 whitespace-nowrap">
          <span className="font-bold text-sky-300">Kosmogramy</span>
          <span className="text-slate-500">·</span>
          <span className="text-[11px] text-slate-300">
            Łączenie punktów, Tarcze ×2, Tarcze ×4 oraz Astrolabium obok kosmogramu
          </span>
        </div>
      )}

      {!compactMobile && !isKosmogramMenuOpen && hoveredSpec && (
        <div className="hidden lg:flex pointer-events-none absolute right-0 top-full mt-1.5 z-50 px-2.5 py-1.5 rounded-lg bg-slate-950/95 border border-slate-700 text-xs text-slate-200 shadow-xl items-center gap-2 whitespace-nowrap">
          <span className="font-bold text-sky-300">{hoveredSpec.label}</span>
          <span className="text-slate-500">·</span>
          <span className="text-[11px] text-slate-300">{hoveredSpec.desc}</span>
          <span className="text-slate-500">·</span>
          <span className="text-[10px] font-mono text-amber-300/90">
            {prefs.startupTab === hoveredSpec.id
              ? 'Autostart WŁ (2× klik odepnie)'
              : '2× klik: autostart'}
          </span>
        </div>
      )}

      {!compactMobile && !isKosmogramMenuOpen && hoveredItem === 'modules-manager' && (
        <div className="hidden lg:flex pointer-events-none absolute right-0 top-full mt-1.5 z-50 px-2.5 py-1.5 rounded-lg bg-slate-950/95 border border-amber-500/50 text-xs text-slate-200 shadow-xl items-center gap-2 whitespace-nowrap">
          <span className="font-bold text-amber-300">Moduły</span>
          <span className="text-slate-500">·</span>
          <span className="text-[11px] text-slate-300">
            Działami, podglądem telefonu oraz paczkami i kodem zarządzasz w tym oknie
          </span>
        </div>
      )}

      {!isKosmogramMenuOpen && hoveredItem === 'mobile-preview' && (
        <div className="hidden lg:flex pointer-events-none absolute right-0 top-full mt-1.5 z-50 px-2.5 py-1.5 rounded-lg bg-slate-950/95 border border-emerald-500/50 text-xs text-slate-200 shadow-xl items-center gap-2 whitespace-nowrap">
          <span className="font-bold text-emerald-300">Podgląd telefonu (390×844)</span>
          <span className="text-slate-500">·</span>
          <span className="text-[11px] text-slate-300">
            Sprawdź rzeczywisty wygląd mobilny w ramce smartfona bez zwężania okna
          </span>
        </div>
      )}
    </div>
  );
};
