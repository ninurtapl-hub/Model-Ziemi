import React, { useState, useEffect, useRef } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Database,
  Download,
  Edit3,
  FileText,
  Layers,
  Magnet,
  Map as MapIcon,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Rainbow,
  RotateCcw,
  Ruler,
  Save,
  Scale,
  Sparkles,
  Trash2,
  Waves,
} from 'lucide-react';

import {
  type ArchitectureDiagramId,
  type CausalInstructionRule,
  DEFAULT_CAUSAL_RULES,
  CONCAVE_DISK_MAP_SECTIONS,
  buildCausalRulesPlainText,
  buildCausalRulesAndDrawingsHtml,
  parseRuleBodyBlocks,
  renderArchitectureDiagramSvg,
} from '../narzedzia/tekstyDokumentacji';
import { TrilobeSpindleOpticsLogicSection } from './SekcjaLogikiWrzecionaTrojdzielnego';
import { SekcjaLogikiKerraWheeleraIMisy } from './SekcjaLogikiKerraWheeleraIMisy';
import { NasaEclipsePureAndPatchesLogicSection } from './SekcjaLogikiZacmienNasaILat';
import { SekcjaLogikiKsiezyca200Lat } from './SekcjaLogikiKsiezyca200Lat';
import { SekcjaLogikiSwiatlaIOsrodkow } from './SekcjaLogikiSwiatlaIOsrodkow';
import { EphemerisEngineDatabaseLogicSection } from './SekcjaLogikiBazyEfemeryd';
import { GeometryDimensionsView } from './WidokWymiarowGeometrii';
import { TropicalWaveRiversWindsLogicSection } from './SekcjaLogikiFalRzekIWiatrow';
import { ProjectJournalLogicSection } from './SekcjaDziennikaProjektu';
import { SekcjaProtokoluHipotetycznego } from './SekcjaProtokoluHipotetycznego';
import { pobierzCalyDzialLogikaJakoHtml } from './eksportCalejLogikiHtml';
import { triggerTextBlobDownload } from '../narzedzia/pobieranieKoduZrodlowego';
import {
  otworzEksperymentWPolachMagnetycznych,
  pobierzICzyscDocelowaPodzakladkeLogiki,
} from '../narzedzia/nawigacjaWarsztatu';

export type { CausalInstructionRule };

const VectorDiagram: React.FC<{
  id: ArchitectureDiagramId;
  className: string;
}> = ({ id, className }) => (
  <div
    className="contents"
    dangerouslySetInnerHTML={{
      __html: renderArchitectureDiagramSvg(id, className),
    }}
  />
);

const STORAGE_KEY_CAUSAL_RULES = 'kosmogram_causal_logic_rules_v15';
const STORAGE_KEY_DELETED_RULE_IDS = 'kosmogram_causal_deleted_rule_ids_v15';
const LEGACY_STORAGE_KEYS_CAUSAL_RULES = [
  'kosmogram_causal_logic_rules_v14',
  'kosmogram_causal_logic_rules_v13',
];

function loadDeletedRuleIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DELETED_RULE_IDS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadCausalRules(): CausalInstructionRule[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CAUSAL_RULES);
    if (!raw) {
      for (const legacyKey of LEGACY_STORAGE_KEYS_CAUSAL_RULES) {
        const legacyRaw = localStorage.getItem(legacyKey);
        if (!legacyRaw) continue;
        try {
          const legacyParsed: CausalInstructionRule[] = JSON.parse(legacyRaw);
          if (Array.isArray(legacyParsed)) {
            const customLegacy = legacyParsed.filter(
              (r) => r && typeof r.id === 'string' && r.id.startsWith('custom-')
            );
            if (customLegacy.length > 0) {
              return [...DEFAULT_CAUSAL_RULES, ...customLegacy];
            }
          }
        } catch {
          // Ignoruj błędny starszy zapis
        }
      }
      return DEFAULT_CAUSAL_RULES;
    }
    const parsed: CausalInstructionRule[] = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_CAUSAL_RULES;
    }
    const deletedIds = new Set(loadDeletedRuleIds());
    const retiredIds = new Set([
      'rule-15-nasa-eclipse-canon-151-audit',
      'rule-16-lunar-eclipse-audit-visibility-and-diamond',
      'rule-20-trojdzielne-wrzeciona-cyklidy-i-optyka-transformacyjna',
    ]);
    const defaultsById = new Map(DEFAULT_CAUSAL_RULES.map((d) => [d.id, d]));
    const syncedParsed = parsed
      .filter((r) => !deletedIds.has(r.id) && !retiredIds.has(r.id))
      .map((r) => {
        const latestDef = defaultsById.get(r.id);
        if (latestDef && !r.userEdited) {
          return {
            ...latestDef,
            enabled: typeof r.enabled === 'boolean' ? r.enabled : latestDef.enabled,
          };
        }
        return r;
      });
    const existingIds = new Set(syncedParsed.map((r) => r.id));
    const missingDefaults = DEFAULT_CAUSAL_RULES.filter(
      (def) => !existingIds.has(def.id) && !deletedIds.has(def.id)
    );
    if (missingDefaults.length === 0) {
      return syncedParsed;
    }
    const merged = [...syncedParsed];
    for (const missingDef of missingDefaults) {
      const defIdx = DEFAULT_CAUSAL_RULES.findIndex((d) => d.id === missingDef.id);
      let insertAt = merged.length;
      for (let nextIdx = defIdx + 1; nextIdx < DEFAULT_CAUSAL_RULES.length; nextIdx++) {
        const anchorPos = merged.findIndex((m) => m.id === DEFAULT_CAUSAL_RULES[nextIdx].id);
        if (anchorPos !== -1) {
          insertAt = anchorPos;
          break;
        }
      }
      merged.splice(insertAt, 0, missingDef);
    }
    return merged;
  } catch {
    return DEFAULT_CAUSAL_RULES;
  }
}

interface CausalLogicInfoViewProps {
  lat?: number;
  lon?: number;
  cityName?: string;
  onSelectLocation?: (lat: number, lon: number, label: string) => void;
  onJumpToDysk3D?: () => void;
  onSelectEquatorPreset?: () => void;
}

export const CausalLogicInfoView: React.FC<CausalLogicInfoViewProps> = ({
  lat = 52.2297,
  lon = 21.0122,
  cityName = 'Warszawa',
  onSelectLocation,
  onJumpToDysk3D,
  onSelectEquatorPreset,
}) => {
  type LogicSubTabId =
    | 'protokol-zeznan'
    | 'rules'
    | 'journal'
    | 'sphere-geometry'
    | 'concave-disk-map'
    | 'dimensions'
    | 'tropical-wave-rivers'
    | 'trilobe-spindle'
    | 'misa-kerra-hiperbola'
    | 'eclipse-patches'
    | 'ksiezyc-200lat-droga'
    | 'swiatlo-osrodki-otw'
    | 'ephemeris-db';

  const POPRAWNE_PODZAKLADKI_LOGIKI: readonly LogicSubTabId[] = [
    'protokol-zeznan',
    'rules',
    'journal',
    'sphere-geometry',
    'concave-disk-map',
    'dimensions',
    'tropical-wave-rivers',
    'trilobe-spindle',
    'misa-kerra-hiperbola',
    'eclipse-patches',
    'ksiezyc-200lat-droga',
    'swiatlo-osrodki-otw',
    'ephemeris-db',
  ];

  const [subTab, setSubTab] = useState<LogicSubTabId>(() => {
    const cel = pobierzICzyscDocelowaPodzakladkeLogiki();
    if (cel && POPRAWNE_PODZAKLADKI_LOGIKI.includes(cel as LogicSubTabId)) {
      return cel as LogicSubTabId;
    }
    return 'protokol-zeznan';
  });
  const [czyMenuRozwiniete, setCzyMenuRozwiniete] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true
  );
  const [rules, setRules] = useState<CausalInstructionRule[]>(() => loadCausalRules());
  const [deletedRuleIds, setDeletedRuleIds] = useState<string[]>(() => loadDeletedRuleIds());
  const [copiedBanner, setCopiedBanner] = useState<boolean>(false);
  const [czyTrwaEksportCalejLogiki, setCzyTrwaEksportCalejLogiki] = useState<boolean>(false);
  const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState<boolean>(false);
  const downloadMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isDownloadMenuOpen) return;
    const handlePointerDownOutside = (e: MouseEvent) => {
      if (downloadMenuRef.current && !downloadMenuRef.current.contains(e.target as Node)) {
        setIsDownloadMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDownOutside);
    return () => document.removeEventListener('mousedown', handlePointerDownOutside);
  }, [isDownloadMenuOpen]);

  // Edycja pojedynczej wytycznej lub dodawanie nowej
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftCategory, setDraftCategory] = useState<string>('');
  const [draftTitle, setDraftTitle] = useState<string>('');
  const [draftBody, setDraftBody] = useState<string>('');

  const [isAddingNew, setIsAddingNew] = useState<boolean>(false);
  const [newCategory, setNewCategory] = useState<string>('15. Ustalenie robocze');
  const [newTitle, setNewTitle] = useState<string>('');
  const [newBody, setNewBody] = useState<string>('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CAUSAL_RULES, JSON.stringify(rules));
    } catch {
      // Ignoruj błąd zapisu
    }
  }, [rules]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DELETED_RULE_IDS, JSON.stringify(deletedRuleIds));
    } catch {
      // Ignoruj błąd zapisu
    }
  }, [deletedRuleIds]);

  const formatRulesAsPlainText = (): string => buildCausalRulesPlainText(rules);

  const handleCopyAll = async () => {
    const text = formatRulesAsPlainText();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBanner(true);
      window.setTimeout(() => setCopiedBanner(false), 2200);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedBanner(true);
      window.setTimeout(() => setCopiedBanner(false), 2200);
    }
  };

  const handleDownloadTxt = () => {
    triggerTextBlobDownload(
      'wytyczne-architektura-i-logika-dysku.txt',
      formatRulesAsPlainText(),
      'text/plain;charset=utf-8'
    );
  };

  const formatRulesAndDrawingsAsHtml = (): string => buildCausalRulesAndDrawingsHtml(rules);

  const handleDownloadHtml = () => {
    triggerTextBlobDownload(
      'wytyczne-i-rysunki-architektury-dysku.html',
      formatRulesAndDrawingsAsHtml(),
      'text/html;charset=utf-8'
    );
  };

  const obsluzPobranieCalejLogikiHtml = async () => {
    if (czyTrwaEksportCalejLogiki) return;
    setCzyTrwaEksportCalejLogiki(true);
    try {
      await pobierzCalyDzialLogikaJakoHtml({
        wytyczne: rules,
        lat,
        lon,
        cityName,
      });
    } finally {
      setCzyTrwaEksportCalejLogiki(false);
    }
  };

  const startEdit = (rule: CausalInstructionRule) => {
    setEditingId(rule.id);
    setDraftCategory(rule.category);
    setDraftTitle(rule.title);
    setDraftBody(rule.body);
  };

  const saveEdit = (id: string) => {
    if (!draftTitle.trim() || !draftBody.trim()) return;
    setRules((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              category: draftCategory.trim() || 'Wytyczna',
              title: draftTitle.trim(),
              body: draftBody.trim(),
              userEdited: true,
            }
          : r
      )
    );
    setEditingId(null);
  };

  const handleAddRule = () => {
    if (!newTitle.trim() || !newBody.trim()) return;
    const created: CausalInstructionRule = {
      id: `custom-${Date.now()}`,
      category: newCategory.trim() || 'Ustalenie robocze',
      title: newTitle.trim(),
      body: newBody.trim(),
      enabled: true,
    };
    setRules((prev) => [...prev, created]);
    setNewTitle('');
    setNewBody('');
    setIsAddingNew(false);
  };

  const handleDeleteRule = (id: string) => {
    setRules((prev) => prev.filter((item) => item.id !== id));
    setDeletedRuleIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleResetDefaults = () => {
    setDeletedRuleIds([]);
    setRules(DEFAULT_CAUSAL_RULES);
  };

  const moveRule = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= rules.length) return;
    setRules((prev) => {
      const copy = [...prev];
      const temp = copy[idx];
      copy[idx] = copy[target];
      copy[target] = temp;
      return copy;
    });
  };

  type GrupaLogikiId = 'warsztat' | 'geometria' | 'optyka' | 'efemerydy';

  const GRUPY_LOGIKI: Array<{ id: GrupaLogikiId; nazwa: string }> = [
    { id: 'warsztat', nazwa: 'I. Warsztat i Pamięć' },
    { id: 'geometria', nazwa: 'II. Geometria Dysku' },
    { id: 'optyka', nazwa: 'III. Optyka i Zaćmienia' },
    { id: 'efemerydy', nazwa: 'IV. Rachuba Efemeryd' },
  ];

  const subTabItems: Array<{
    id: LogicSubTabId;
    grupa: GrupaLogikiId;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    activeClass: string;
    titleClass: string;
    badge?: number;
    testId?: string;
  }> = [
    {
      id: 'protokol-zeznan',
      grupa: 'warsztat',
      label: 'Nowy Dziennik — Protokół Hipotez',
      shortLabel: 'Protokół Hipotez',
      icon: <Scale className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/80 shadow-[0_0_12px_rgba(16,185,129,0.28)]',
      titleClass: 'text-emerald-200',
      testId: 'logic-subtab-hypothesis-protocol',
    },
    {
      id: 'rules',
      grupa: 'warsztat',
      label: `Wytyczne Układu (${rules.length})`,
      shortLabel: 'Wytyczne',
      icon: <FileText className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_12px_rgba(56,189,248,0.28)]',
      titleClass: 'text-sky-200',
      badge: rules.length,
    },
    {
      id: 'journal',
      grupa: 'warsztat',
      label: 'Dziennik i Brudnopis',
      shortLabel: 'Dziennik',
      icon: <BookOpen className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-amber-500/25 text-amber-200 border-amber-400/80 shadow-[0_0_12px_rgba(245,158,11,0.28)]',
      titleClass: 'text-amber-200',
      testId: 'logic-subtab-journal',
    },
    {
      id: 'sphere-geometry',
      grupa: 'geometria',
      label: 'Architektura 3D i Torusy (φ)',
      shortLabel: 'Architektura 3D',
      icon: <Compass className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-amber-500/25 text-amber-200 border-amber-400/80 shadow-[0_0_12px_rgba(245,158,11,0.28)]',
      titleClass: 'text-amber-200',
    },
    {
      id: 'concave-disk-map',
      grupa: 'geometria',
      label: 'Mapa i Miary Dysku',
      shortLabel: 'Mapa Dysku',
      icon: <MapIcon className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-teal-500/25 text-teal-200 border-teal-400/80 shadow-[0_0_12px_rgba(45,212,191,0.28)]',
      titleClass: 'text-teal-200',
    },
    {
      id: 'dimensions',
      grupa: 'geometria',
      label: 'Wymiary i Przeliczniki',
      shortLabel: 'Wymiary',
      icon: <Ruler className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-indigo-500/25 text-indigo-200 border-indigo-400/80 shadow-[0_0_12px_rgba(129,140,248,0.28)]',
      titleClass: 'text-indigo-200',
    },
    {
      id: 'tropical-wave-rivers',
      grupa: 'geometria',
      label: 'Fala Zwrotników, Rzeki i Pasaty (φ)',
      shortLabel: 'Fala i rzeki',
      icon: <Waves className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-amber-500/25 text-amber-200 border-amber-400/80 shadow-[0_0_12px_rgba(245,158,11,0.28)]',
      titleClass: 'text-amber-200',
    },
    {
      id: 'trilobe-spindle',
      grupa: 'geometria',
      label: 'Trójdzielne Wrzeciona i Optyka',
      shortLabel: 'Wrzeciona',
      icon: <Sparkles className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-purple-500/25 text-purple-200 border-purple-400/80 shadow-[0_0_12px_rgba(192,132,252,0.28)]',
      titleClass: 'text-purple-200',
    },
    {
      id: 'misa-kerra-hiperbola',
      grupa: 'geometria',
      label: 'Misa Kerra, Hiperbola 36° i Misy LaPointa',
      shortLabel: 'Misa Kerra 36°',
      icon: <Magnet className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-rose-500/25 text-rose-200 border-rose-400/80 shadow-[0_0_12px_rgba(244,63,94,0.28)]',
      titleClass: 'text-rose-200',
      testId: 'logic-subtab-kerr-bowl',
    },
    {
      id: 'eclipse-patches',
      grupa: 'optyka',
      label: 'Zaćmienia, Atmosfera i 5 Łat',
      shortLabel: 'Zaćmienia i 5 łat',
      icon: <Layers className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/80 shadow-[0_0_12px_rgba(52,211,153,0.28)]',
      titleClass: 'text-emerald-200',
    },
    {
      id: 'ksiezyc-200lat-droga',
      grupa: 'optyka',
      label: 'Księżyc 200 Lat, Lód, Pole i Droga',
      shortLabel: 'Księżyc 200 lat',
      icon: <Moon className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-indigo-500/25 text-indigo-200 border-indigo-400/80 shadow-[0_0_12px_rgba(129,140,248,0.28)]',
      titleClass: 'text-indigo-200',
      testId: 'logic-subtab-lunar-200y',
    },
    {
      id: 'swiatlo-osrodki-otw',
      grupa: 'optyka',
      label: 'Światło, Ośrodki i Katalog OTW',
      shortLabel: 'Światło i OTW',
      icon: <Rainbow className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-rose-500/25 text-rose-200 border-rose-400/80 shadow-[0_0_12px_rgba(251,113,133,0.28)]',
      titleClass: 'text-rose-200',
      testId: 'logic-subtab-light-optics',
    },
    {
      id: 'ephemeris-db',
      grupa: 'efemerydy',
      label: 'Baza i Silnik Efemeryd',
      shortLabel: 'Baza Efemeryd',
      icon: <Database className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/80 shadow-[0_0_12px_rgba(34,211,238,0.28)]',
      titleClass: 'text-cyan-200',
    },
  ];

  const activeTabItem = subTabItems.find((item) => item.id === subTab) || subTabItems[0];
  const activeGroupItem =
    GRUPY_LOGIKI.find((g) => g.id === activeTabItem.grupa) || GRUPY_LOGIKI[0];

  return (
    <div className="w-full h-full flex flex-col sm:flex-row overflow-hidden bg-[#05070a] text-slate-200">
      {/* Posegregowany boczny spis działów Logiki (4 grupy tematyczne; zwijany do paska ikon) */}
      <aside
        aria-label="Sekcje działu Logika"
        className={`relative z-30 flex flex-row sm:flex-col gap-1.5 px-2 py-1.5 sm:py-2.5 bg-slate-950/95 border-b sm:border-b-0 sm:border-r border-slate-800 overflow-x-auto sm:overflow-y-auto shrink-0 transition-all ${
          czyMenuRozwiniete ? 'sm:w-56 sm:px-2.5' : 'sm:w-14 sm:px-2 sm:items-center'
        }`}
      >
        <div
          className={`hidden sm:flex items-center pb-1.5 mb-0.5 border-b border-slate-800/90 ${
            czyMenuRozwiniete ? 'justify-between px-1' : 'justify-center w-full'
          }`}
        >
          {czyMenuRozwiniete && (
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Spis działu Logika
            </span>
          )}
          <button
            type="button"
            onClick={() => setCzyMenuRozwiniete((v) => !v)}
            title={czyMenuRozwiniete ? 'Zwiń spis do ikon' : 'Rozwiń pełny spis działów'}
            aria-label={czyMenuRozwiniete ? 'Zwiń spis do ikon' : 'Rozwiń pełny spis działów'}
            className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            {czyMenuRozwiniete ? (
              <PanelLeftClose className="w-3.5 h-3.5" />
            ) : (
              <PanelLeftOpen className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {GRUPY_LOGIKI.map((grupa, gIdx) => {
          const items = subTabItems.filter((item) => item.grupa === grupa.id);
          return (
            <div
              key={grupa.id}
              className={`flex flex-row sm:flex-col gap-1 shrink-0 ${
                gIdx > 0
                  ? 'pl-1.5 ml-0.5 border-l border-slate-800 sm:pl-0 sm:ml-0 sm:border-l-0 sm:pt-1.5 sm:mt-0.5 sm:border-t sm:border-slate-800/80'
                  : ''
              }`}
            >
              {czyMenuRozwiniete && (
                <div className="hidden sm:block px-1.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {grupa.nazwa}
                </div>
              )}
              {items.map((item) => {
                const isActive = subTab === item.id;
                return (
                  <div key={item.id} className="relative group shrink-0">
                    <button
                      type="button"
                      data-testid={item.testId}
                      onClick={() => setSubTab(item.id)}
                      title={`${grupa.nazwa} — ${item.label}`}
                      aria-label={item.label}
                      aria-pressed={isActive}
                      className={`relative rounded-xl flex items-center transition-colors cursor-pointer border ${
                        czyMenuRozwiniete
                          ? 'w-10 h-10 justify-center sm:w-full sm:h-auto sm:px-2.5 sm:py-2 sm:justify-start sm:gap-2'
                          : 'w-10 h-10 justify-center'
                      } ${
                        isActive
                          ? item.activeClass
                          : 'bg-slate-900/85 text-slate-400 border-slate-800/90 hover:bg-slate-800 hover:text-white hover:border-slate-600'
                      }`}
                    >
                      {item.icon}
                      {czyMenuRozwiniete && (
                        <span className="hidden sm:inline text-xs font-semibold truncate text-left">
                          {item.shortLabel}
                        </span>
                      )}
                      {typeof item.badge === 'number' && (
                        <span
                          className={
                            czyMenuRozwiniete
                              ? 'absolute -top-1 -right-1 sm:static sm:ml-auto min-w-[18px] h-[16px] px-1 rounded-full bg-slate-950 border border-sky-400/70 text-[9px] leading-none font-mono font-bold text-sky-200 flex items-center justify-center'
                              : 'absolute -top-1 -right-1 min-w-[18px] h-[16px] px-1 rounded-full bg-slate-950 border border-sky-400/70 text-[9px] leading-none font-mono font-bold text-sky-200 flex items-center justify-center'
                          }
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                    {!czyMenuRozwiniete && (
                      <span className="pointer-events-none hidden sm:group-hover:flex items-center absolute left-full top-1/2 -translate-y-1/2 ml-2.5 px-2.5 py-1.5 rounded-lg bg-slate-950/98 border border-slate-700/90 shadow-xl text-xs font-semibold text-slate-100 whitespace-nowrap z-50 backdrop-blur-md">
                        {grupa.nazwa} · {item.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </aside>

      {/* Główna kolumna treści z cienkim paskiem tytułu i eksportu */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        <div className="px-3 sm:px-5 py-2 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`shrink-0 ${activeTabItem.titleClass}`}>{activeTabItem.icon}</span>
            <span className="hidden md:inline text-[10px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">
              {activeGroupItem.nazwa} ·
            </span>
            <h1 className="text-xs sm:text-sm font-bold text-slate-100 truncate m-0">
              {activeTabItem.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 ml-auto shrink-0">
          <button
            type="button"
            data-testid="logic-export-full-html-btn"
            onClick={obsluzPobranieCalejLogikiHtml}
            disabled={czyTrwaEksportCalejLogiki}
            className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-60 border border-emerald-400/70 text-emerald-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            title="Pobierz cały dział Logika (wszystkie 13 podzakładek, rysunki i zdjęcia) jako jeden samowystarczalny plik .html"
          >
            <Download className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>
              {czyTrwaEksportCalejLogiki ? 'Składanie HTML...' : 'Pobierz całą Logikę (.html)'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopyAll}
            className="hidden sm:flex px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/60 text-sky-200 text-xs font-semibold items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            title="Skopiuj aktywne wytyczne i opis miar dysku"
          >
            {copiedBanner ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-300" />
                <span className="text-emerald-200">Skopiowano całość</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Kopiuj wytyczne</span>
              </>
            )}
          </button>

          <div ref={downloadMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsDownloadMenuOpen((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                isDownloadMenuOpen
                  ? 'bg-emerald-500/25 border-emerald-400/80 text-emerald-100'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200 hover:text-white'
              }`}
              title="Dodatkowe opcje pobierania wytycznych"
            >
              <span>Więcej</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  isDownloadMenuOpen ? 'rotate-180 text-emerald-300' : ''
                }`}
              />
            </button>

            {isDownloadMenuOpen && (
              <div className="absolute right-0 top-full mt-1.5 w-64 rounded-xl bg-slate-950/98 border border-slate-700/90 shadow-2xl p-2 z-50 flex flex-col gap-1.5 backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => {
                    setIsDownloadMenuOpen(false);
                    void obsluzPobranieCalejLogikiHtml();
                  }}
                  disabled={czyTrwaEksportCalejLogiki}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 text-emerald-100 text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors text-left"
                  title="Pobierz wszystkie 13 podzakładek działu Logika ze spisem treści, schematami i zdjęciami w jednym pliku .html"
                >
                  <span className="flex items-center gap-2">
                    <Download className="w-3.5 h-3.5 shrink-0 text-emerald-300" />
                    <span>Cały dział Logika (13 sekcji)</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-500/50 text-[10px] font-mono text-emerald-200">
                    .html
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsDownloadMenuOpen(false);
                    handleDownloadHtml();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/40 text-purple-200 text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors text-left"
                  title="Pobierz lekki plik .html zawierający wyłącznie wytyczne oraz 2 wbudowane rysunki wektorowe"
                >
                  <span className="flex items-center gap-2">
                    <Download className="w-3.5 h-3.5 shrink-0 text-purple-300" />
                    <span>Tylko Wytyczne + Rysunki</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-purple-950/80 border border-purple-500/40 text-[10px] font-mono text-purple-200">
                    .html
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsDownloadMenuOpen(false);
                    handleDownloadTxt();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors text-left"
                  title="Zapisz aktywne wytyczne i opis miar dysku do pliku tekstowego"
                >
                  <span className="flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 shrink-0 text-sky-300" />
                    <span>Sam tekst wytycznych</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-[10px] font-mono text-slate-300">
                    .txt
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>


      {/* Przewijana treść wybranej podzakładki */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-5 lg:p-6">
        <div className="max-w-5xl mx-auto flex flex-col gap-5">
          {subTab === 'rules' && (
            <>
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-sm sm:text-base font-bold text-slate-100">
                    Aktualne Założenia Geometryczne i Warsztatowe Układu
                  </h2>
                  <p className="text-xs text-slate-400 leading-relaxed m-0">
                    Uporządkowany zestaw bieżących ustaleń opisujących współosiowy dysk Ziemi z prostym wrzecionem, Wewnętrzną Sferę Niebieską (Białą Kulę 13,75 jedn.) z oktantami 270° i osobistym zenitem obserwatora, architekturę torusów w złotym podziale z węzłem asymetrii (−1,59 jedn.) i rdzeniem Serca Ziemi (−2,25 jedn.), dynamiczne miesiące smocze Księżyca, sześć komórek wiatrów, geodezyjną optykę transformacyjną oraz zbieżność wiru Kerra i mechaniki pola Wheelera.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsAddingNew((v) => !v)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Dodaj wytyczną</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetDefaults}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-200 text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Przywróć pełny zestaw wytycznych bazowych"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">Zestaw bazowy</span>
                  </button>
                </div>
              </div>

              {isAddingNew && (
                <div className="p-4 rounded-xl bg-slate-900/90 border border-amber-400/50 flex flex-col gap-3">
                  <div className="text-xs font-bold text-amber-300">
                    Nowa zasada przyczynowo-skutkowa lub geometryczna dla modelu
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      placeholder="Dział (np. 09. Optyka ośrodka)"
                      className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                    />
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Krótki tytuł ustalenia"
                      className="sm:col-span-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <textarea
                    rows={4}
                    value={newBody}
                    onChange={(e) => setNewBody(e.target.value)}
                    placeholder="Wpisz dokładną treść instrukcji, ciąg przyczynowo-skutkowy lub ograniczenie projektowe..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 leading-relaxed focus:outline-none focus:border-amber-400"
                  />
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingNew(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 cursor-pointer"
                    >
                      Anuluj
                    </button>
                    <button
                      type="button"
                      onClick={handleAddRule}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500/25 hover:bg-amber-500/35 border border-amber-400/70 text-amber-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Zapisz wytyczną</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-3">
                {rules.map((rule, idx) => {
                  const isEditing = editingId === rule.id;
                  const isArchitectureRule =
                    rule.id === 'rule-3-eccentric-disk-horoscope' ||
                    rule.id === 'rule-4-axis-sphere-cam2-equator' ||
                    rule.id === 'rule-5-dual-polar-horn-toruses' ||
                    rule.id === 'rule-6-inner-dome-outer-chalices' ||
                    rule.id === 'rule-9-asc-mc-dsc-light-optics' ||
                    rule.id === 'rule-11-subdisk-core-fortuna-spirit-column' ||
                    rule.id === 'rule-12-armillary-observer-axis-and-rings' ||
                    rule.id === 'rule-13-analog-astrolabe-360' ||
                    rule.id === 'rule-20-wewnetrzna-sfera-niebieska-oktanty-270-i-zenit-lokalny';
                  const isConcaveMapRule = rule.id === 'rule-7-concave-disk-map-metrics';
                  const isOpticsRule = rule.id === 'rule-9-asc-mc-dsc-light-optics';
                  const isCelestialSphereRule =
                    rule.id === 'rule-20-wewnetrzna-sfera-niebieska-oktanty-270-i-zenit-lokalny';
                  const isUnificationRule =
                    rule.id === 'rule-21-kerr-wheeler-grawitacja-unifikacja';
                  return (
                    <div
                      key={rule.id}
                      className={`p-4 rounded-xl border transition-colors ${
                        !rule.enabled
                          ? 'bg-slate-950/40 border-slate-900 opacity-60'
                          : isUnificationRule
                            ? 'bg-rose-950/20 border-rose-500/45'
                            : isCelestialSphereRule
                              ? 'bg-sky-950/25 border-sky-400/50'
                              : isOpticsRule
                                ? 'bg-emerald-950/20 border-emerald-500/45'
                                : isArchitectureRule
                                  ? 'bg-amber-950/15 border-amber-500/40'
                                  : isConcaveMapRule
                                    ? 'bg-teal-950/20 border-teal-500/45'
                                    : 'bg-slate-950/90 border-slate-800'
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex flex-col gap-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={draftCategory}
                              onChange={(e) => setDraftCategory(e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-sky-300 focus:outline-none focus:border-sky-400"
                            />
                            <input
                              type="text"
                              value={draftTitle}
                              onChange={(e) => setDraftTitle(e.target.value)}
                              className="sm:col-span-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-white focus:outline-none focus:border-sky-400"
                            />
                          </div>
                          <textarea
                            rows={5}
                            value={draftBody}
                            onChange={(e) => setDraftBody(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 leading-relaxed focus:outline-none focus:border-sky-400"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-300 cursor-pointer"
                            >
                              Anuluj
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEdit(rule.id)}
                              className="px-3 py-1 rounded-lg bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/70 text-sky-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>Zapisz zmiany</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono tabular-nums text-sky-300">
                                {rule.category}
                              </span>
                              <span aria-hidden="true" className="text-slate-600">
                                ·
                              </span>
                              <h3 className="text-xs sm:text-sm font-bold text-slate-100 m-0">
                                {rule.title}
                              </h3>
                            </div>

                            <div className="flex items-center gap-1 ml-auto">
                              <label className="flex items-center gap-1.5 text-[11px] text-slate-400 mr-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={rule.enabled}
                                  onChange={() =>
                                    setRules((prev) =>
                                      prev.map((item) =>
                                        item.id === rule.id
                                          ? { ...item, enabled: !item.enabled }
                                          : item
                                      )
                                    )
                                  }
                                  className="accent-sky-400 cursor-pointer"
                                />
                                <span>Aktywna</span>
                              </label>

                              <button
                                type="button"
                                onClick={() => moveRule(idx, -1)}
                                disabled={idx === 0}
                                className="p-1 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 border border-slate-800 text-slate-300 cursor-pointer"
                                title="Przesuń wyżej"
                              >
                                <ChevronUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveRule(idx, 1)}
                                disabled={idx === rules.length - 1}
                                className="p-1 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30 border border-slate-800 text-slate-300 cursor-pointer"
                                title="Przesuń niżej"
                              >
                                <ChevronDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => startEdit(rule)}
                                className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-sky-300 cursor-pointer"
                                title="Edytuj treść wytycznej"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteRule(rule.id)}
                                className="p-1 rounded bg-slate-900 hover:bg-rose-950/60 border border-slate-800 text-rose-400 cursor-pointer"
                                title="Usuń wytyczną"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-col gap-2.5">
                            {parseRuleBodyBlocks(rule.body).map((blk, blkIdx) =>
                              blk.kind === 'text' ? (
                                <p
                                  key={blkIdx}
                                  className="text-xs text-slate-300 leading-relaxed m-0 whitespace-pre-line"
                                >
                                  {blk.text}
                                </p>
                              ) : (
                                <ul
                                  key={blkIdx}
                                  className="list-disc pl-5 space-y-1.5 text-xs text-slate-300 leading-relaxed m-0"
                                >
                                  {blk.items.map((item, itemIdx) => (
                                    <li key={itemIdx}>{item}</li>
                                  ))}
                                </ul>
                              )
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {isArchitectureRule && (
                              <button
                                type="button"
                                onClick={() => setSubTab('sphere-geometry')}
                                className="px-2.5 py-1 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-[11px] font-semibold cursor-pointer"
                              >
                                Zobacz schematy Architektury 3D i Torusów (φ) →
                              </button>
                            )}

                            {isConcaveMapRule && (
                              <button
                                type="button"
                                onClick={() => setSubTab('concave-disk-map')}
                                className="px-2.5 py-1 rounded-md bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/50 text-teal-200 text-[11px] font-semibold cursor-pointer"
                              >
                                Otwórz pełny opis Mapy i Miar Wklęsłego Dysku Ziemi →
                              </button>
                            )}

                            {(rule.id === 'rule-22-czysty-model-zacmien-trzech-bryl-i-wykaz-5-lat' ||
                              rule.id === 'rule-16-zero-match-inference') && (
                              <button
                                type="button"
                                onClick={() => setSubTab('eclipse-patches')}
                                className="px-2.5 py-1 rounded-md bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-[11px] font-semibold cursor-pointer"
                              >
                                Otwórz schematy Zaćmień, Atmosfery i 5 Łat →
                              </button>
                            )}

                            {(rule.id === 'rule-9-asc-mc-dsc-light-optics' ||
                              rule.id === 'rule-17-droga-swiatla-gwiazda-plancka-zacmienia' ||
                              rule.id === 'rule-18-krzywoliniowa-optyka-wheelera-i-pierscien-drogi-mlecznej' ||
                              isUnificationRule) && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setSubTab('swiatlo-osrodki-otw')}
                                  className="px-2.5 py-1 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-[11px] font-semibold cursor-pointer"
                                >
                                  Otwórz: Światło, Ośrodki i Katalog OTW →
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    otworzEksperymentWPolachMagnetycznych({
                                      podzakladka: 'soczewka',
                                      presetId: isUnificationRule
                                        ? 'wheeler_cube_edge_on'
                                        : 'polar_cylinder_single',
                                      zrodloPowrotu: 'logika',
                                      podzakladkaLogiki: 'rules',
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-md bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/50 text-fuchsia-200 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Magnet className="w-3 h-3" />
                                  <span>Sprawdź w Soczewce Magnetycznej →</span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {subTab === 'concave-disk-map' && (
            <div className="flex flex-col gap-5">
              {/* Nagłówek działu Mapy i Miar Wklęsłego Dysku Ziemi */}
              <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-teal-300 m-0">
                    Instrukcja Kalibracyjna i Opis Logiki Miar Modelu „Wklęsły Dysk Ziemi” (Mapa 1280×1280)
                  </h2>
                  {onJumpToDysk3D && (
                    <button
                      type="button"
                      onClick={onJumpToDysk3D}
                      className="px-3 py-1.5 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/60 text-teal-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Zobacz aktywną mapę na Dysku 3D →
                    </button>
                  )}
                </div>
                <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed m-0">
                  Poniższa dokumentacja wyjaśnia pełną logikę geometryczną, fizyczną i pomiarową aktualnej mapy Wklęsłego Dysku Ziemi osadzonej w aplikacji (<span className="font-mono text-teal-300">1280×1280</span>, tarcza <span className="font-mono text-amber-300">40 030 km</span> średnicy i <span className="font-mono text-amber-300">20 015 km</span> promienia). Wyznaczanie położeń geograficznych w aplikacji działa bez najmniejszych zarzutów właśnie dlatego, że stały krok południkowy (<span className="font-mono text-sky-300">111,194 km na 1°</span>) jest niezmienny na całej tarczy, natomiast pozorne „rozciągnięcie” południa na rysunku wynika z obwodowego rozprężenia matrycy i takiego samego wydłużenia lokalnej miarki.
                </p>
              </div>

              {/* Podgląd nowej mapy 1280x1280 oraz schemat przekroju misy hydrostatycznej i stref wydłużenia metra */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-100">
                      Aktualna mapa Dysku Ziemi (1280×1280 · siatka, granice, tektonika)
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-teal-300">
                      Średnica: 40 030 km · Promień: 20 015 km
                    </span>
                  </div>
                  <div className="rounded-lg bg-[#040914] border border-slate-800/80 p-2 flex items-center justify-center">
                    <img
                      src="./dokumentacja-wzorce/mapa-wklesly-dysk-ziemi-1280x1280.png"
                      alt="Mapa Wklęsłego Dysku Ziemi 1280x1280"
                      referrerPolicy="no-referrer"
                      className="w-full max-w-[420px] h-auto rounded-full"
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed m-0">
                    Południk zerowy (0°) skierowany pionowo w dół na godzinę szóstą; długości wschodnie biegną przeciwnie do ruchu wskazówek zegara (Europa, Azja, Australia po prawej), a żółty okrąg Równika leży dokładnie w połowie promienia tarczy (10 007,5 km od osi północnej).
                  </p>
                </div>

                {/* Schemat przekroju misy hydrostatycznej + stref wydłużenia metra obwodowego */}
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col gap-2.5">
                  <div className="text-xs font-bold text-slate-100">
                    Przekrój Misy Hydrostatycznej (+108,61 km) oraz Strefy Wydłużenia Metra Obwodowego
                  </div>
                  <VectorDiagram
                    id="hydrostaticBowlMeter"
                    className="w-full h-auto rounded-lg bg-[#070b13] border border-slate-800/80"
                  />
                </div>
              </div>

              {/* Pełne 4 części instrukcji kalibracyjnej Mapy Wklęsłego Dysku Ziemi */}
              <div className="flex flex-col gap-3.5">
                {CONCAVE_DISK_MAP_SECTIONS.map((sec) => (
                  <div
                    key={sec.partLabel}
                    className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold text-teal-300">
                        {sec.partLabel}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <h3 className="text-xs sm:text-sm font-bold text-slate-100 m-0">
                        {sec.title}
                      </h3>
                    </div>
                    <ul className="list-disc pl-5 space-y-2 text-xs text-slate-300 leading-relaxed m-0">
                      {sec.bullets.map((item, bIdx) => (
                        <li key={bIdx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {subTab === 'sphere-geometry' && (
            <div className="flex flex-col gap-5">
              {/* Nagłówek aktualnej architektury 3D */}
              <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-amber-300 m-0">
                    Aktualna Architektura 3D — Współosiowy Dysk Ziemi (8,50), Obręcz Horoskopu (24,225) i Torusy Złotego Podziału (φ)
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    {onSelectEquatorPreset && onJumpToDysk3D && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectEquatorPreset();
                          onJumpToDysk3D();
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/60 text-emerald-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Ustaw 4 • Równik w Dysku 3D →
                      </button>
                    )}
                    {onJumpToDysk3D && (
                      <button
                        type="button"
                        onClick={onJumpToDysk3D}
                        className="px-3 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/60 text-sky-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Widok Dysk 3D →
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed m-0">
                  Zestawienie faktycznej geometrii działającej obecnie w aplikacji: wklęsły dysk Ziemi o promieniu <span className="font-mono text-emerald-300">8,50</span> spoczywa współosiowo w środku układu (<span className="font-mono text-sky-300">0, 0, 0</span>) wokół prostego pionowego wrzeciona, przecinając <strong className="text-white">Białą Kulę Wewnętrznej Sfery Niebieskiej</strong> (<span className="font-mono text-slate-200">13,75</span>) wzdłuż Równika Niebieskiego, wewnątrz środkowego wrzeciona (<span className="font-mono text-teal-300">22,25</span>), nachylonej o <span className="font-mono text-amber-200">23,44°</span> <strong className="text-amber-200">Obręczy Horoskopu</strong> (<span className="font-mono text-amber-300">24,225–26,755</span>) oraz zewnętrznej kopuły gwiazd stałych w trzeciej potędze złotego podziału (<span className="font-mono text-purple-300">36,01</span>). Trzy główne osie (<strong className="text-amber-200">MC–IC</strong>, <strong className="text-sky-300">ASC–DSC</strong> i <strong className="text-rose-300">VX–AVX</strong>) kotwiczą się w punkcie położenia obserwatora na dysku, a architekturę wewnętrzną spaja zielony torus rogowy, donaty biegunowe (66,56°), żółty donat zwrotnikowy w węźle asymetrii (<span className="font-mono text-rose-200">−1,59</span>, nad rdzeniem <strong className="text-rose-300">Serca Ziemi</strong> <span className="font-mono text-rose-200">−2,25</span>) oraz hiperboloida przeciwprzestrzeni.
                </p>
              </div>

              {/* SCHEMAT 1 (NA CAŁĄ SZEROKOŚĆ): WSPÓŁOSIOWE TORUSY ZŁOTEGO PODZIAŁU, BIAŁA KULA I WĘZEŁ ASYMETRII */}
              <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-amber-500/40 flex flex-col gap-3">
                <div className="space-y-1">
                  <div className="text-xs sm:text-sm font-bold text-amber-300">
                    Schemat 1: Współosiowe Torusy Złotego Podziału (1 : 1,618 : 2,618 : 4,236), Biała Kula (13,75), Zielony Torus Rogowy i 3 Donaty
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed m-0">
                    Współosiowy Dysk Ziemi (<span className="font-mono text-emerald-300">8,50</span>) spoczywa w centrum otoczony <strong className="text-white">Białą Kulą Sfery Niebieskiej</strong> (<span className="font-mono text-slate-200">13,75</span>, styczną do węzłów osiowych <span className="font-mono text-teal-200">±13,75</span>), trzema torusami wrzecionowymi (białym pół-φ, turkusowym <span className="font-mono text-teal-300">22,25</span> oraz fioletową kopułą φ³ o równiku <span className="font-mono text-purple-300">36,01</span> wchodzącą na 66,56° Pd.), zielonym torusem rogowym (<span className="font-mono text-emerald-300">0° ↔ 66,56° Pd.</span>), dwoma donatami biegunowymi (66,56° Pn./Pd.) oraz przesuniętym pod dysk żółtym donatem zwrotnikowym w węźle asymetrii (<span className="font-mono text-rose-200">−1,59 jedn.</span>, nad rdzeniem <strong className="text-rose-300">Serca Ziemi</strong> <span className="font-mono text-rose-200">−2,25 jedn.</span>).
                  </p>
                </div>

                <VectorDiagram
                  id="torus1to2"
                  className="w-full h-auto rounded-xl bg-[#060a12] border border-slate-800"
                />
              </div>

              {/* SCHEMAT 2: PROSTE WRZECIONO I ŁUKOWE OSIE PRZEZ OBSERWATORA */}
              <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-sky-500/35 flex flex-col gap-3">
                <div className="space-y-1">
                  <div className="text-xs sm:text-sm font-bold text-sky-300">
                    Schemat 2: Proste Wrzeciono w (0, 0, 0), Łukowe Osie przez Obserwatora i Obrót Zenitu Wiązki (0°–180°)
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed m-0">
                    Dysk Ziemi obraca się współosiowo bez wyginania pionowego wrzeciona; trzy główne osie lokalnego nieba (MC–IC, ASC–DSC, VX–AVX) przechodzą bezpośrednio przez położenie obserwatora na dysku i trafiają na zewnętrzną Obręcz Horoskopu (24,225 jedn.), a pozorny zenit światła obraca się płynnie od 0° w Oku Północy przez 90° na Równiku po 180° na rancie Antarktydy.
                  </p>
                </div>
                <VectorDiagram
                  id="skyApexAxisFan"
                  className="w-full max-w-[680px] mx-auto h-auto rounded-xl bg-[#060a12] border border-slate-800"
                />
              </div>

              {/* SCHEMAT 3: SFERA ARMILARNA W KAMERZE 2 */}
              <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-indigo-500/35 flex flex-col gap-3">
                <div className="space-y-1">
                  <div className="text-xs sm:text-sm font-bold text-indigo-300">
                    Schemat 3: Rzut Sfery Armilarnej w Kamerze 2 wzdłuż Osobistego Pionu Obserwatora
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed m-0">
                    Widok wzdłuż lokalnej osi Zenit–Nadir obserwatora: koło południka składa się w prostą oś Górowania–Dołowania, a koła Horyzontu (ASC–DSC) oraz Pierwszego Wertykału (VX–AVX) tworzą czyste łuki armilarne przecinające Zodiak dokładnie w stopniach kosmogramu 2D.
                  </p>
                </div>
                <VectorDiagram
                  id="cam2Armillary"
                  className="w-full max-w-[680px] mx-auto h-auto rounded-xl bg-[#060a12] border border-slate-800"
                />
              </div>

              {/* SCHEMAT 4: SILNIK PODDYSKOWY — SERCE ZIEMI, OPASKA Z BIZMUTU I SPLOT 4 OCZEK WĘZŁÓW */}
              <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-rose-500/35 flex flex-col gap-3">
                <div className="space-y-1">
                  <div className="text-xs sm:text-sm font-bold text-rose-300">
                    Schemat 4: Silnik Poddyskowy — Serce Ziemi (Priapus), Opaska z Bizmutu i Splot 4 Oczek Węzłów
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed m-0">
                    Kroplowe Serce Ziemi (−5 298 km / −2,25 jedn., cykl 7 lat) stabilizowane ciągłym pierścieniem z bizmutu (3 956 km), otoczone dwoma półksiężycami dipola Lilith–Selena (cykl 8,85 roku) oraz przeplecionym splotem czterech oczek Węzłów Księżycowych (cykl 18,60 roku, zmiana obiegu co 173,31 doby).
                  </p>
                </div>
                <VectorDiagram
                  id="subDiskHeartRosette"
                  className="w-full max-w-[680px] mx-auto h-auto rounded-xl bg-[#060a12] border border-slate-800"
                />
              </div>

              {/* SCHEMAT 5: PRZEKRÓJ WIRU KERRA I DIAMENT TRZECH OSI */}
              <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-purple-500/35 flex flex-col gap-3">
                <div className="space-y-1">
                  <div className="text-xs sm:text-sm font-bold text-purple-300">
                    Schemat 5: Przekrój Wiru Kerra — Płaski Dysk, Diament Trzech Osi i Trzy Powłoki Złotego Podziału
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed m-0">
                    Zbieżność opisu wirującego leja Kerra oraz mechaniki pola Kena Wheelera: płaski dysk w płaszczyźnie bezwładności, centralny diament klatki trzech osi oraz trzy zagnieżdżone powłoki złotego podziału z dwoma lejami biegunowymi.
                  </p>
                </div>
                <VectorDiagram
                  id="kerrDiamondShells"
                  className="w-full max-w-[680px] mx-auto h-auto rounded-xl bg-[#060a12] border border-slate-800"
                />
              </div>
            </div>
          )}
          {subTab === 'protokol-zeznan' && <SekcjaProtokoluHipotetycznego />}
          {subTab === 'journal' && <ProjectJournalLogicSection />}
          {subTab === 'dimensions' && (
            <GeometryDimensionsView
              lat={lat}
              lon={lon}
              cityName={cityName}
              onSelectLocation={onSelectLocation}
              onJumpTo3D={onJumpToDysk3D}
              embeddedInLogic
            />
          )}
          {subTab === 'tropical-wave-rivers' && <TropicalWaveRiversWindsLogicSection />}
          {subTab === 'trilobe-spindle' && <TrilobeSpindleOpticsLogicSection />}
          {subTab === 'misa-kerra-hiperbola' && (
            <SekcjaLogikiKerraWheeleraIMisy onJumpToDysk3D={onJumpToDysk3D} />
          )}
          {subTab === 'eclipse-patches' && (
            <NasaEclipsePureAndPatchesLogicSection
              onOpenLightOptics={() => setSubTab('swiatlo-osrodki-otw')}
              onOpenLunar200Years={() => setSubTab('ksiezyc-200lat-droga')}
            />
          )}
          {subTab === 'ksiezyc-200lat-droga' && (
            <SekcjaLogikiKsiezyca200Lat
              onOpenEclipsePatches={() => setSubTab('eclipse-patches')}
              onOpenJournal={() => setSubTab('journal')}
            />
          )}
          {subTab === 'swiatlo-osrodki-otw' && (
            <SekcjaLogikiSwiatlaIOsrodkow
              onOpenEclipseSection={() => setSubTab('eclipse-patches')}
            />
          )}
          {subTab === 'ephemeris-db' && <EphemerisEngineDatabaseLogicSection />}
        </div>
      </div>
      </div>
    </div>
  );
};
