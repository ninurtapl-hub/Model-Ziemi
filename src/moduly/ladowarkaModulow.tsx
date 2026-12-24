import React, { Suspense } from 'react';
import {
  OPTIONAL_MODULE_BY_ID,
  OPTIONAL_MODULE_IDS,
  type EnabledModulesMap,
  type OptionalModuleId,
} from './manifestModulow';

type AnyModuleComponent = React.ComponentType<any>;
type ModuleEntryImporter = () => Promise<{ default: AnyModuleComponent }>;

/**
 * Dynamiczne odkrywanie obecnych w projekcie dokładek przez import.meta.glob.
 * Dzięki temu w lekkiej wyeksportowanej paczce (.zip) brak folderu innego modułu
 * nie powoduje żadnego błędu kompilacji ani uruchomienia aplikacji.
 */
const MODULE_ENTRY_IMPORTERS = import.meta.glob<{ default: AnyModuleComponent }>(
  './*/wejscie.tsx'
) as Record<string, ModuleEntryImporter>;

const lazyCache = new Map<OptionalModuleId, React.LazyExoticComponent<AnyModuleComponent>>();
const STALE_CHUNK_RELOAD_KEY = 'kosmogram_stale_chunk_reload_at';

function isChunkLoadError(err: unknown): boolean {
  const msg = String((err as { message?: unknown })?.message || err || '');
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('ChunkLoadError')
  );
}

export function isModuleInstalled(id: OptionalModuleId): boolean {
  return typeof MODULE_ENTRY_IMPORTERS[`./${id}/wejscie.tsx`] === 'function';
}

export function getInstalledOptionalModules(): OptionalModuleId[] {
  return OPTIONAL_MODULE_IDS.filter((id) => isModuleInstalled(id));
}

export function isModuleEnabledAndInstalled(
  id: OptionalModuleId,
  enabledMap?: Partial<EnabledModulesMap>
): boolean {
  if (!isModuleInstalled(id)) return false;
  if (!enabledMap) return true;
  return enabledMap[id] !== false;
}

export function clearLazyModuleCache(id: OptionalModuleId): void {
  lazyCache.delete(id);
}

export function getLazyModuleEntry(
  id: OptionalModuleId
): React.LazyExoticComponent<AnyModuleComponent> | null {
  const importer = MODULE_ENTRY_IMPORTERS[`./${id}/wejscie.tsx`];
  if (!importer) return null;
  let cached = lazyCache.get(id);
  if (!cached) {
    cached = React.lazy(() =>
      importer().catch((err) => {
        lazyCache.delete(id);
        if (isChunkLoadError(err) && typeof window !== 'undefined') {
          try {
            const lastReload = Number(window.sessionStorage.getItem(STALE_CHUNK_RELOAD_KEY) || '0');
            if (!Number.isFinite(lastReload) || Date.now() - lastReload > 15_000) {
              window.sessionStorage.setItem(STALE_CHUNK_RELOAD_KEY, String(Date.now()));
              window.location.reload();
              return new Promise<never>(() => {});
            }
          } catch {
            // Jeśli sessionStorage jest zablokowany, pokaż standardowy komunikat błędu
          }
        }
        throw err;
      })
    );
    lazyCache.set(id, cached);
  }
  return cached;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class ModuleErrorBoundary extends React.Component<
  {
    moduleTitle: string;
    onRetry?: () => void;
    onReturnToBase?: () => void;
    children: React.ReactNode;
  },
  ModuleErrorBoundaryState
> {
  constructor(props: {
    moduleTitle: string;
    onRetry?: () => void;
    onReturnToBase?: () => void;
    children: React.ReactNode;
  }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ModuleErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Nieoczekiwany błąd renderowania modułu.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center p-6 bg-[#05070a] text-slate-200">
          <div className="max-w-md w-full rounded-2xl border border-rose-500/40 bg-slate-950/95 p-5 shadow-2xl space-y-3">
            <h3 className="text-sm font-bold text-rose-300">
              Problem w dziale: {this.props.moduleTitle}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {this.state.errorMessage}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  this.props.onRetry?.();
                  this.setState({ hasError: false, errorMessage: '' });
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
              >
                Spróbuj ponownie
              </button>
              {this.props.onReturnToBase && (
                <button
                  type="button"
                  onClick={this.props.onReturnToBase}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/20 border border-sky-400/60 text-sky-200 hover:bg-sky-500/30 cursor-pointer"
                >
                  Wróć do Dysku 3D
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export interface ModuleHostProps {
  moduleId: OptionalModuleId;
  componentProps: Record<string, unknown>;
  onReturnToBase?: () => void;
}

export const ModuleHost: React.FC<ModuleHostProps> = ({
  moduleId,
  componentProps,
  onReturnToBase,
}) => {
  const spec = OPTIONAL_MODULE_BY_ID[moduleId];
  const LazyComp = getLazyModuleEntry(moduleId);

  if (!LazyComp) {
    return (
      <div className="w-full h-full flex items-center justify-center p-6 bg-[#05070a] text-slate-200">
        <div className="max-w-md w-full rounded-2xl border border-slate-700 bg-slate-950/95 p-5 shadow-2xl space-y-3 text-center">
          <h3 className="text-sm font-bold text-sky-300">
            Dział niedostępny w tej lekkiej paczce
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed">
            Dział <strong className="text-slate-200">{spec.titlePl}</strong> nie został dołączony
            do tego wyeksportowanego pakietu roboczego.
          </p>
          {onReturnToBase && (
            <button
              type="button"
              onClick={onReturnToBase}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/20 border border-sky-400/60 text-sky-200 hover:bg-sky-500/30 cursor-pointer"
            >
              Przejdź do Głównej Bazy
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <ModuleErrorBoundary
      key={moduleId}
      moduleTitle={spec.titlePl}
      onRetry={() => clearLazyModuleCache(moduleId)}
      onReturnToBase={onReturnToBase}
    >
      <Suspense
        fallback={
          <div className="w-full h-full flex items-center justify-center bg-[#05070a] text-slate-300">
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-slate-800 bg-slate-950/90 text-xs font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse" />
              <span>Ładowanie działu: {spec.titlePl}…</span>
            </div>
          </div>
        }
      >
        <LazyComp {...componentProps} />
      </Suspense>
    </ModuleErrorBoundary>
  );
};
