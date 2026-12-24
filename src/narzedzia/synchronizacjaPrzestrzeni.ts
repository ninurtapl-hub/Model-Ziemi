import {
  AnalysisSubTabId,
  WorkspaceTabId,
  normalizujPodzakladkeAnalizy,
  normalizujZakladke,
} from './preferencjeAutostartu';

export const STORAGE_KEY_LIVE_SESSION = 'kosmogram_live_session_v1';

export interface LiveWorkspaceSession {
  dateIso?: string;
  activeTab?: WorkspaceTabId;
  cityName?: string;
  lat?: number;
  lon?: number;
  wheelOrientation?: 'ascendant' | 'natural';
  wheelRotationOffset?: number;
  showMainAxes?: boolean;
  showCrossedChords?: boolean;
  showHermeticLots?: boolean;
  selectedPlanetId?: string | null;
  activeChartSlot?: 1 | 2 | 3 | 4;
  analysisSubTab?: AnalysisSubTabId;
  simSpeed?: number;
  simDirection?: 1 | -1;
  simStepUnit?: 'minute' | 'hour' | 'day';
  isSimulating?: boolean;
}

export interface RemoteWorkspacePatchDetail {
  clientId?: string;
  patch?: Record<string, string | null>;
  clear?: boolean;
}

let cachedSession: LiveWorkspaceSession | null = null;
let lastSerialized = '';

export function isMirrorView(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).__IS_MIRROR_VIEW__);
}

export function isReadonlyMirror(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).__IS_READONLY_MIRROR__);
}

function normalizujSesje(parsed: Record<string, unknown>): LiveWorkspaceSession {
  const wynik = { ...parsed } as LiveWorkspaceSession;
  if (parsed.activeTab !== undefined) {
    wynik.activeTab = normalizujZakladke(parsed.activeTab, 'podzielony');
  }
  if (parsed.analysisSubTab !== undefined) {
    wynik.analysisSubTab = normalizujPodzakladkeAnalizy(parsed.analysisSubTab, 'odczyty');
  }
  return wynik;
}

export function loadLiveWorkspaceSession(forceReload = false): LiveWorkspaceSession | null {
  if (cachedSession && !forceReload) return cachedSession;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_LIVE_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      cachedSession = normalizujSesje(parsed as Record<string, unknown>);
      lastSerialized = raw;
      return cachedSession;
    }
  } catch {
    // Ignorujemy błąd odczytu sesji
  }
  return null;
}

export function updateLiveWorkspaceSession(partial: Partial<LiveWorkspaceSession>): void {
  if (isReadonlyMirror()) return;
  const base = loadLiveWorkspaceSession() ?? {};
  const next: LiveWorkspaceSession = { ...base, ...partial };
  cachedSession = next;
  try {
    const serialized = JSON.stringify(next);
    if (serialized === lastSerialized) return;
    lastSerialized = serialized;
    localStorage.setItem(STORAGE_KEY_LIVE_SESSION, serialized);
  } catch {
    // Ignorujemy błąd zapisu
  }
}

export function subscribeRemoteWorkspacePatch(
  handler: (detail: RemoteWorkspacePatchDetail) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (evt: Event) => {
    const custom = evt as CustomEvent<RemoteWorkspacePatchDetail>;
    if (!custom.detail) return;
    if (
      custom.detail.clear ||
      (custom.detail.patch && STORAGE_KEY_LIVE_SESSION in custom.detail.patch)
    ) {
      cachedSession = null;
      lastSerialized = '';
      loadLiveWorkspaceSession(true);
    }
    handler(custom.detail);
  };
  window.addEventListener('workspace-remote-patch', listener);
  return () => window.removeEventListener('workspace-remote-patch', listener);
}
