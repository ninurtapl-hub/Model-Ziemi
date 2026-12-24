import React, { useEffect, useRef, useState } from 'react';
import {
  Blocks,
  Check,
  Code2,
  Download,
  FileText,
  GitBranch,
  Globe,
  Layers,
  Lock,
  Magnet,
  RefreshCw,
  Smartphone,
  Sparkles,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_ENABLED_MODULES,
  OPTIONAL_MODULE_SPECS,
  type EnabledModulesMap,
  type ExportTargetId,
  type OptionalModuleId,
} from '../moduly/manifestModulow';
import { isModuleInstalled } from '../moduly/ladowarkaModulow';
import {
  updateAutostartPrefs,
  useAutostartPrefs,
} from '../narzedzia/preferencjeAutostartu';
import {
  downloadChunkedSourceParts,
  downloadFullSourceCode,
  downloadModuleTxtUnderLimit,
} from '../narzedzia/pobieranieKoduZrodlowego';

interface ModulesManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const MODULE_VISUAL_STYLE: Record<
  OptionalModuleId,
  {
    activeCard: string;
    activeIconBox: string;
    dot: string;
    icon: React.ReactNode;
  }
> = {
  kosmogramy: {
    activeCard: 'border-sky-400/60 bg-sky-500/10 hover:bg-sky-500/15',
    activeIconBox: 'bg-sky-500/20 text-sky-300 border-sky-400/40 shadow-[0_0_16px_rgba(56,189,248,0.18)]',
    dot: 'bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.9)]',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="4.5" opacity="0.7" />
        <line x1="12" y1="3" x2="12" y2="7.5" />
        <line x1="12" y1="16.5" x2="12" y2="21" />
        <line x1="3" y1="12" x2="7.5" y2="12" />
        <line x1="16.5" y1="12" x2="21" y2="12" />
      </svg>
    ),
  },
  'globus-3d': {
    activeCard: 'border-emerald-400/60 bg-emerald-500/10 hover:bg-emerald-500/15',
    activeIconBox: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40 shadow-[0_0_16px_rgba(52,211,153,0.18)]',
    dot: 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]',
    icon: <Globe className="w-6 h-6" />,
  },
  analiza: {
    activeCard: 'border-violet-400/60 bg-violet-500/10 hover:bg-violet-500/15',
    activeIconBox: 'bg-violet-500/20 text-violet-300 border-violet-400/40 shadow-[0_0_16px_rgba(167,139,250,0.18)]',
    dot: 'bg-violet-400 shadow-[0_0_6px_rgba(167,139,250,0.9)]',
    icon: <Sparkles className="w-6 h-6" />,
  },
  'promienie-sloneczne': {
    activeCard: 'border-amber-400/60 bg-amber-500/10 hover:bg-amber-500/15',
    activeIconBox: 'bg-amber-500/20 text-amber-300 border-amber-400/40 shadow-[0_0_16px_rgba(251,191,36,0.18)]',
    dot: 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.9)]',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
        <circle cx="6.5" cy="6" r="2.2" />
        <line x1="13" y1="9.5" x2="13" y2="19" strokeWidth="2.2" />
        <line x1="4" y1="19" x2="21" y2="19" />
        <line x1="8.8" y1="7.4" x2="19.5" y2="19" strokeDasharray="2 2" opacity="0.85" />
      </svg>
    ),
  },
  'studio-torusow': {
    activeCard: 'border-rose-400/60 bg-rose-500/10 hover:bg-rose-500/15',
    activeIconBox: 'bg-rose-500/20 text-rose-300 border-rose-400/40 shadow-[0_0_16px_rgba(251,113,133,0.18)]',
    dot: 'bg-rose-400 shadow-[0_0_6px_rgba(251,113,133,0.9)]',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
        <ellipse cx="7.5" cy="12" rx="4.5" ry="6.5" />
        <ellipse cx="16.5" cy="12" rx="4.5" ry="6.5" />
        <line x1="12" y1="4" x2="12" y2="20" opacity="0.7" />
      </svg>
    ),
  },
  'pola-magnetyczne': {
    activeCard: 'border-fuchsia-400/60 bg-fuchsia-500/10 hover:bg-fuchsia-500/15',
    activeIconBox: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/40 shadow-[0_0_16px_rgba(232,121,249,0.18)]',
    dot: 'bg-fuchsia-400 shadow-[0_0_6px_rgba(232,121,249,0.9)]',
    icon: <Magnet className="w-6 h-6" />,
  },
  'model-nasa': {
    activeCard: 'border-cyan-400/60 bg-cyan-500/10 hover:bg-cyan-500/15',
    activeIconBox: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40 shadow-[0_0_16px_rgba(34,211,238,0.18)]',
    dot: 'bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.9)]',
    icon: <Sun className="w-6 h-6" />,
  },
};

export const ModulesManagerModal: React.FC<ModulesManagerModalProps> = ({
  isOpen,
  onClose,
}) => {
  const prefs = useAutostartPrefs();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [githubCommitNote, setGithubCommitNote] = useState<string>('');
  const [githubDetail, setGithubDetail] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const enabledMap = prefs.enabledModules || DEFAULT_ENABLED_MODULES;
  const mobilePreviewOn = prefs.showMobilePreviewButton === true;

  const toggleModule = (id: OptionalModuleId, shortLabel: string) => {
    let resolvedNext = true;
    updateAutostartPrefs((prev) => {
      const current = prev.enabledModules?.[id] !== false;
      resolvedNext = !current;
      return {
        ...prev,
        enabledModules: {
          ...DEFAULT_ENABLED_MODULES,
          ...(prev.enabledModules || {}),
          [id]: resolvedNext,
        },
      };
    }, { label: shortLabel, enabled: resolvedNext });
  };

  const toggleMobilePreview = () => {
    updateAutostartPrefs((prev) => {
      const nextVal = !prev.showMobilePreviewButton;
      return { ...prev, showMobilePreviewButton: nextVal };
    });
    setStatusNotice({
      kind: 'ok',
      text: !mobilePreviewOn ? 'Telefon WŁ' : 'Telefon WYŁ',
    });
  };

  const applyPreset = (label: string, map: EnabledModulesMap) => {
    updateAutostartPrefs(
      (prev) => ({
        ...prev,
        enabledModules: { ...map },
      }),
      { label, enabled: true }
    );
    setStatusNotice({ kind: 'ok', text: label });
  };

  const triggerDownload = async (
    endpoint: string,
    fallbackName: string,
    actionKey: string,
    successText: string
  ) => {
    setBusyAction(actionKey);
    setStatusNotice(null);
    try {
      const resp = await fetch(endpoint);
      if (!resp.ok) {
        const errTxt = await resp.text();
        throw new Error(errTxt || `Błąd (${resp.status})`);
      }
      const blob = await resp.blob();
      const cd = resp.headers.get('Content-Disposition') || '';
      const nameMatch = cd.match(/filename="?([^";]+)"?/i);
      const fileName = nameMatch?.[1] || fallbackName;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      setStatusNotice({ kind: 'ok', text: successText });
    } catch (err) {
      setStatusNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Błąd pobierania',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportZip = (target: ExportTargetId, label: string) =>
    triggerDownload(
      `/api/modules/export?target=${encodeURIComponent(target)}`,
      `model-astrologiczny-${target}.zip`,
      `zip:${target}`,
      `ZIP: ${label}`
    );

  const handleExportTxt = async (target: ExportTargetId, label: string) => {
    setBusyAction(`txt:${target}`);
    setStatusNotice(null);
    try {
      const res = await downloadModuleTxtUnderLimit(target, (msg) =>
        setStatusNotice({ kind: 'ok', text: `TXT ${label}: ${msg}` })
      );
      if (!res.ok) {
        setStatusNotice({ kind: 'err', text: res.error || 'Błąd TXT' });
      } else {
        setStatusNotice({
          kind: 'ok',
          text: res.count > 1 ? `TXT ${label}: ${res.count}×.txt` : `TXT: ${label}`,
        });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadCodeParts = async (mode: 'dr' | 'full') => {
    setBusyAction(`code:${mode}`);
    setStatusNotice(null);
    try {
      const res = await downloadChunkedSourceParts(mode, (msg) =>
        setStatusNotice({ kind: 'ok', text: msg })
      );
      if (!res.ok) {
        setStatusNotice({ kind: 'err', text: 'Błąd paczki' });
      } else {
        setStatusNotice({
          kind: 'ok',
          text: `${mode === 'dr' ? 'DR' : 'Pełny'}: ${res.count}×.txt`,
        });
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadSingleCode = async (format: 'html' | 'json') => {
    setBusyAction(`code:${format}`);
    setStatusNotice(null);
    try {
      const ok = await downloadFullSourceCode(format);
      setStatusNotice(
        ok
          ? { kind: 'ok', text: `Kod .${format}` }
          : { kind: 'err', text: 'Błąd pobierania' }
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusyAction('import-zip');
    setStatusNotice(null);
    try {
      const buf = await file.arrayBuffer();
      const resp = await fetch('/api/modules/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/zip',
          'X-Upload-Filename': encodeURIComponent(file.name),
        },
        body: buf,
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || `Błąd (${resp.status})`);
      }
      setStatusNotice({
        kind: 'ok',
        text: data.scope ? `Wgrano: ${data.scope}` : 'Wgrano paczkę',
      });
    } catch (err) {
      setStatusNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Błąd wgrywania',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePushToGitHub = async () => {
    setBusyAction('github-push');
    setStatusNotice(null);
    setGithubDetail(null);
    try {
      const resp = await fetch('/api/github/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: githubCommitNote.trim() }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.ok) {
        throw new Error(data?.error || `Błąd (${resp.status})`);
      }
      if (data.upToDate) {
        setStatusNotice({ kind: 'ok', text: 'GitHub: aktualny' });
        setGithubDetail({
          kind: 'ok',
          text: data.message || 'Brak nowych zmian — repozytorium na GitHubie jest już aktualne.',
        });
      } else {
        setGithubCommitNote('');
        setStatusNotice({
          kind: 'ok',
          text: data.commitHash ? `GitHub: ${data.commitHash}` : 'GitHub: wysłano',
        });
        setGithubDetail({
          kind: 'ok',
          text:
            data.message ||
            `Wysłano na GitHub (${data.branch || 'main'}).`,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Nie udało się wysłać zmian na GitHub.';
      setStatusNotice({ kind: 'err', text: 'Błąd GitHub' });
      setGithubDetail({ kind: 'err', text: msg });
    } finally {
      setBusyAction(null);
    }
  };

  const activeOptionalCount = OPTIONAL_MODULE_SPECS.filter(
    (s) => isModuleInstalled(s.id) && enabledMap[s.id] !== false
  ).length;

  const isBaseOnly = activeOptionalCount === 0;
  const isAllOn = activeOptionalCount === OPTIONAL_MODULE_SPECS.length;
  const isGeoPreset =
    activeOptionalCount === 2 &&
    enabledMap['promienie-sloneczne'] !== false &&
    enabledMap['studio-torusow'] !== false;

  return (
    <div
      data-testid="modules-manager-modal"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-[2px] p-3"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[490px] rounded-2xl border border-slate-700/90 bg-[#070b14]/98 text-slate-100 shadow-2xl overflow-hidden">
        {/* Nagłówek */}
        <div className="px-3.5 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-400/45 flex items-center justify-center text-amber-300 shrink-0">
              <Blocks className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold text-white tracking-tight">Moduły</h2>
            <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-900 border border-slate-700 text-slate-300">
              {activeOptionalCount}/{OPTIONAL_MODULE_SPECS.length}
            </span>
            {statusNotice && (
              <span
                className={`ml-1 px-2 py-0.5 rounded-md text-[10px] font-semibold flex items-center gap-1 border truncate max-w-[180px] ${
                  statusNotice.kind === 'ok'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                }`}
              >
                {statusNotice.kind === 'ok' && <Check className="w-3 h-3 shrink-0" />}
                <span className="truncate">{statusNotice.text}</span>
              </span>
            )}
          </div>

          <button
            type="button"
            data-testid="modules-manager-close"
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Zamknij okno modułów"
            title="Zamknij"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-3 space-y-2.5">
          {/* Pasek szybkich układów + Wgraj ZIP */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 bg-slate-900/90 border border-slate-800 p-0.5 rounded-xl">
              <button
                type="button"
                data-testid="modules-preset-base-only"
                title={`Tylko Główna Baza (wyłącz wszystkie ${OPTIONAL_MODULE_SPECS.length} działów)`}
                onClick={() =>
                  applyPreset('Tylko Główna Baza', {
                    kosmogramy: false,
                    'globus-3d': false,
                    analiza: false,
                    'promienie-sloneczne': false,
                    'studio-torusow': false,
                    'pola-magnetyczne': false,
                    'model-nasa': false,
                  })
                }
                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer border transition-colors ${
                  isBaseOnly
                    ? 'bg-sky-500/25 text-sky-200 border-sky-400/70'
                    : 'text-slate-400 border-transparent hover:text-white hover:bg-slate-800'
                }`}
              >
                <Lock className="w-3 h-3" />
                <span>Baza</span>
              </button>

              <button
                type="button"
                data-testid="modules-preset-geometry"
                title="Baza + Promienie Słoneczne + Studio Torusów"
                onClick={() =>
                  applyPreset('Baza + 3D', {
                    kosmogramy: false,
                    'globus-3d': false,
                    analiza: false,
                    'promienie-sloneczne': true,
                    'studio-torusow': true,
                    'pola-magnetyczne': false,
                    'model-nasa': false,
                  })
                }
                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer border transition-colors ${
                  isGeoPreset
                    ? 'bg-amber-500/25 text-amber-200 border-amber-400/70'
                    : 'text-slate-400 border-transparent hover:text-white hover:bg-slate-800'
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>3D</span>
              </button>

              <button
                type="button"
                data-testid="modules-preset-all"
                title={`Włącz wszystkie ${OPTIONAL_MODULE_SPECS.length} działów`}
                onClick={() =>
                  applyPreset(`Wszystkie (${OPTIONAL_MODULE_SPECS.length})`, DEFAULT_ENABLED_MODULES)
                }
                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer border transition-colors ${
                  isAllOn
                    ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/70'
                    : 'text-slate-400 border-transparent hover:text-white hover:bg-slate-800'
                }`}
              >
                <Blocks className="w-3 h-3" />
                <span>Wszystkie</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="modules-toggle-mobile-preview"
                onClick={toggleMobilePreview}
                title={
                  mobilePreviewOn
                    ? 'Ukryj ikonę podglądu telefonu w górnym pasku'
                    : 'Pokaż ikonę podglądu telefonu w górnym pasku'
                }
                className={`h-8 px-2 rounded-xl text-[11px] font-semibold border flex items-center gap-1 cursor-pointer transition-colors ${
                  mobilePreviewOn
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/60 hover:bg-emerald-500/30'
                    : 'bg-slate-900/90 text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Telefon</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".zip,application/zip"
                className="hidden"
                onChange={handleImportFileChange}
              />
              <button
                type="button"
                data-testid="modules-import-zip"
                disabled={busyAction !== null}
                onClick={() => fileInputRef.current?.click()}
                title="Wgraj poprawioną paczkę modułu (.zip)"
                className="h-8 px-2.5 rounded-xl text-[11px] font-semibold bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/50 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'import-zip' ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>Wgraj</span>
              </button>
            </div>
          </div>

          {/* Kompaktowy pasek Głównej Bazy */}
          <div
            title="Główna Baza (zawsze aktywna): zegar, lokalizacja, efemerydy, Kosmogram 2D, Dysk 3D oraz Logika z Dziennikiem"
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-sky-500/40 bg-sky-500/10"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-sky-500/20 border border-sky-400/45 flex items-center justify-center text-sky-300 shrink-0">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                  <ellipse cx="12" cy="15.5" rx="9" ry="4" />
                  <path d="M5 15.5 A 7.5 8.5 0 0 1 19 15.5" opacity="0.7" />
                  <line x1="12" y1="4.5" x2="12" y2="15.5" />
                  <circle cx="12" cy="15.5" r="1.4" fill="currentColor" />
                </svg>
              </div>
              <span className="text-xs font-bold text-white flex items-center gap-1.5 truncate">
                <span>Baza</span>
                <Lock className="w-3 h-3 text-sky-300/80" />
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="export-zip-base-only"
                disabled={busyAction !== null}
                onClick={() => handleExportZip('tylko-baza', 'Baza')}
                title="Pobierz lekką, samodzielną paczkę samej Bazy (.zip)"
                className="h-7 px-2 rounded-lg text-[10px] font-mono font-bold bg-sky-500/20 hover:bg-sky-500/35 text-sky-100 border border-sky-400/50 flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'zip:tylko-baza' ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <Download className="w-3 h-3" />
                )}
                <span>ZIP</span>
              </button>
              <button
                type="button"
                data-testid="export-txt-base-only"
                disabled={busyAction !== null}
                onClick={() => handleExportTxt('tylko-baza', 'Baza')}
                title="Pobierz lekki plik tekstowy Bazy pod badania (.txt)"
                className="h-7 px-2 rounded-lg text-[10px] font-mono font-bold bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <FileText className="w-3 h-3 text-sky-300" />
                <span>TXT</span>
              </button>
            </div>
          </div>

          {/* Siatka 6 obrazkowych kafelków (kliknięcie kafelka włącza/wyłącza moduł) */}
          <div className="grid grid-cols-3 gap-2">
            {OPTIONAL_MODULE_SPECS.map((spec) => {
              const installed = isModuleInstalled(spec.id);
              const active = installed && enabledMap[spec.id] !== false;
              const visual = MODULE_VISUAL_STYLE[spec.id];

              return (
                <div
                  key={spec.id}
                  data-testid={`module-card-${spec.id}`}
                  className={`relative rounded-xl border p-2 flex flex-col gap-1.5 transition-all ${
                    active
                      ? visual.activeCard
                      : 'bg-slate-950/80 border-slate-800/90 hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    data-testid={`module-toggle-${spec.id}`}
                    disabled={!installed}
                    onClick={() => toggleModule(spec.id, spec.shortLabelPl)}
                    title={
                      !installed
                        ? `${spec.titlePl} — nieobecny w tej paczce`
                        : `${spec.titlePl} — ${spec.descriptionPl} (${active ? 'Klik: ukryj' : 'Klik: pokaż'})`
                    }
                    className="relative w-full flex flex-col items-center gap-1.5 pt-1 pb-0.5 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {/* Dioda stanu w rogu */}
                    <span
                      aria-hidden="true"
                      className={`absolute top-0 right-0 w-2 h-2 rounded-full transition-colors ${
                        active ? visual.dot : 'bg-slate-700 ring-1 ring-slate-600'
                      }`}
                    />

                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center transition-all ${
                        active
                          ? visual.activeIconBox
                          : 'bg-slate-900 text-slate-500 border-slate-800'
                      }`}
                    >
                      {visual.icon}
                    </div>

                    <span
                      className={`text-[11px] font-semibold leading-none text-center truncate w-full ${
                        active ? 'text-white' : 'text-slate-400'
                      }`}
                    >
                      {spec.shortLabelPl}
                    </span>
                  </button>

                  {installed && (
                    <div className="flex items-center gap-1 pt-1 border-t border-slate-800/70">
                      <button
                        type="button"
                        data-testid={`export-zip-${spec.id}`}
                        disabled={busyAction !== null}
                        onClick={() => handleExportZip(spec.id, spec.shortLabelPl)}
                        title={`Pobierz paczkę ZIP: Baza + ${spec.titlePl}`}
                        className="flex-1 h-6 rounded-md text-[10px] font-mono font-semibold bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        {busyAction === `zip:${spec.id}` ? (
                          <RefreshCw className="w-2.5 h-2.5 animate-spin" />
                        ) : (
                          <Download className="w-2.5 h-2.5 text-sky-300" />
                        )}
                        <span>ZIP</span>
                      </button>
                      <button
                        type="button"
                        data-testid={`export-txt-${spec.id}`}
                        disabled={busyAction !== null}
                        onClick={() => handleExportTxt(spec.id, spec.shortLabelPl)}
                        title={`Pobierz tekst TXT: ${spec.titlePl}`}
                        className="flex-1 h-6 rounded-md text-[10px] font-mono font-semibold bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <FileText className="w-2.5 h-2.5 text-amber-300" />
                        <span>TXT</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Kompaktowy pasek pobierania kodu projektu (DR, Pełny ≤900 KB, HTML, JSON) */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-800 bg-slate-950/90">
            <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5 shrink-0">
              <Code2 className="w-3.5 h-3.5 text-cyan-300" />
              <span>Kod</span>
            </span>

            <div className="flex items-center gap-1 flex-wrap justify-end">
              <button
                type="button"
                data-testid="export-code-dr"
                disabled={busyAction !== null}
                onClick={() => {
                  void handleDownloadCodeParts('dr');
                }}
                title="Pobierz paczki badawcze (DR ≤900 KB, bez dużych katalogów danych)"
                className="h-7 px-2 rounded-lg text-[10px] font-mono font-bold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/40 flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                {busyAction === 'code:dr' ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                <span>DR</span>
              </button>

              <button
                type="button"
                data-testid="export-code-full"
                disabled={busyAction !== null}
                onClick={() => {
                  void handleDownloadCodeParts('full');
                }}
                title="Pobierz pełny kod aplikacji podzielony na części ≤900 KB (.txt)"
                className="h-7 px-2 rounded-lg text-[10px] font-mono font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/40 flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                {busyAction === 'code:full' ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <Download className="w-3 h-3" />
                )}
                <span>Pełny</span>
              </button>

              <button
                type="button"
                data-testid="export-code-html"
                disabled={busyAction !== null}
                onClick={() => {
                  void handleDownloadSingleCode('html');
                }}
                title="Pobierz pełny kod źródłowy w jednym pliku HTML"
                className="h-7 px-2 rounded-lg text-[10px] font-mono font-bold bg-slate-900 hover:bg-slate-800 text-sky-200 border border-slate-700 cursor-pointer disabled:opacity-40"
              >
                HTML
              </button>

              <button
                type="button"
                data-testid="export-code-json"
                disabled={busyAction !== null}
                onClick={() => {
                  void handleDownloadSingleCode('json');
                }}
                title="Pobierz pełny kod źródłowy w jednym pliku JSON"
                className="h-7 px-2 rounded-lg text-[10px] font-mono font-bold bg-slate-900 hover:bg-slate-800 text-amber-200 border border-slate-700 cursor-pointer disabled:opacity-40"
              >
                JSON
              </button>
            </div>
          </div>

          {/* Pasek bezpośredniej wysyłki na GitHub (gałąź main) */}
          <div className="px-3 py-2 rounded-xl border border-slate-800 bg-slate-950/90 space-y-1.5">
            <div className="flex items-center gap-1.5">
              <GitBranch className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <input
                type="text"
                data-testid="modules-github-note"
                value={githubCommitNote}
                disabled={busyAction !== null}
                onChange={(e) => setGithubCommitNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && busyAction === null) {
                    void handlePushToGitHub();
                  }
                }}
                placeholder="Opis zmian na GitHub (opcjonalnie)…"
                className="flex-1 min-w-0 h-7 px-2 rounded-lg bg-slate-900 border border-slate-800 focus:border-emerald-500/60 focus:outline-none text-[11px] text-slate-200 placeholder:text-slate-500 disabled:opacity-50"
              />
              <button
                type="button"
                data-testid="modules-github-push"
                disabled={busyAction !== null}
                onClick={() => {
                  void handlePushToGitHub();
                }}
                title="Wyślij bieżący stan aplikacji do repozytorium GitHub (ninurtapl-hub/MODEL-ASTROLOGICZNY, gałąź main)"
                className="h-7 px-2.5 rounded-lg text-[11px] font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
              >
                {busyAction === 'github-push' ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : (
                  <Upload className="w-3 h-3" />
                )}
                <span>{busyAction === 'github-push' ? 'Wysyłanie…' : 'Wyślij na GitHub'}</span>
              </button>
            </div>
            {githubDetail && (
              <div
                className={`text-[10.5px] leading-snug px-2 py-1 rounded-lg border ${
                  githubDetail.kind === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                }`}
              >
                {githubDetail.text}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
