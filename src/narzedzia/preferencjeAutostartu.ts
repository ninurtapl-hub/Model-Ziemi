import { useState, useEffect, useRef, useCallback } from 'react';
import {
  DEFAULT_ENABLED_MODULES,
  type EnabledModulesMap,
  type OptionalModuleId,
} from '../moduly/manifestModulow';

export type WorkspaceTabId =
  | 'podzielony'
  | 'dysk-3d'
  | 'laczenie'
  | 'tarcze-2'
  | 'tarcze-4'
  | 'siatka'
  | 'dysk-i-globus'
  | 'astrolabium'
  | 'analiza'
  | 'promienie'
  | 'torus'
  | 'magnetyzm'
  | 'zacmienia-nasa'
  | 'logika';

export type AnalysisSubTabId = 'odczyty' | 'siatka' | 'zywioly' | 'projekt-czlowieka';

export type Dysk3DDrawerId =
  | 'zacmienie-slonca'
  | 'zacmienie-ksiezyca'
  | 'badania'
  | null;

const MAPA_STARYCH_ZAKLADEK: Record<string, WorkspaceTabId> = {
  split: 'podzielony',
  '3d': 'dysk-3d',
  connect: 'laczenie',
  'wheels-2': 'tarcze-2',
  'wheels-4': 'tarcze-4',
  astrolabe: 'astrolabium',
  'split-globe': 'dysk-i-globus',
  ai: 'analiza',
  grid: 'analiza',
  siatka: 'analiza',
  shadows: 'promienie',
  toroidal: 'torus',
  maglab: 'magnetyzm',
  'pola-magnetyczne': 'magnetyzm',
  eclipse: 'zacmienia-nasa',
  info: 'logika',
  geometry: 'logika',
};

const POPRAWNE_ZAKLADKI = new Set<WorkspaceTabId>([
  'podzielony',
  'dysk-3d',
  'laczenie',
  'tarcze-2',
  'tarcze-4',
  'siatka',
  'dysk-i-globus',
  'astrolabium',
  'analiza',
  'promienie',
  'torus',
  'magnetyzm',
  'zacmienia-nasa',
  'logika',
]);

export function normalizujZakladke(
  rawTab: unknown,
  domyslna: WorkspaceTabId = 'podzielony'
): WorkspaceTabId {
  if (typeof rawTab !== 'string') return domyslna;
  if (rawTab in MAPA_STARYCH_ZAKLADEK) return MAPA_STARYCH_ZAKLADEK[rawTab];
  if (POPRAWNE_ZAKLADKI.has(rawTab as WorkspaceTabId)) return rawTab as WorkspaceTabId;
  return domyslna;
}

const MAPA_STARYCH_PODZAKLADEK_ANALIZY: Record<string, AnalysisSubTabId> = {
  readings: 'odczyty',
  grid: 'siatka',
  elements: 'zywioly',
  hd: 'projekt-czlowieka',
};

const POPRAWNE_PODZAKLADKI_ANALIZY = new Set<AnalysisSubTabId>([
  'odczyty',
  'siatka',
  'zywioly',
  'projekt-czlowieka',
]);

export function normalizujPodzakladkeAnalizy(
  rawSub: unknown,
  domyslna: AnalysisSubTabId = 'odczyty'
): AnalysisSubTabId {
  if (typeof rawSub !== 'string') return domyslna;
  if (rawSub in MAPA_STARYCH_PODZAKLADEK_ANALIZY) {
    return MAPA_STARYCH_PODZAKLADEK_ANALIZY[rawSub];
  }
  if (POPRAWNE_PODZAKLADKI_ANALIZY.has(rawSub as AnalysisSubTabId)) {
    return rawSub as AnalysisSubTabId;
  }
  return domyslna;
}

const MAPA_STARYCH_SZUFLAD: Record<string, Exclude<Dysk3DDrawerId, null>> = {
  'solar-eclipse': 'zacmienie-slonca',
  'lunar-eclipse': 'zacmienie-ksiezyca',
  research: 'badania',
};

export function normalizujSzufladeDysku3D(rawDrawer: unknown): Dysk3DDrawerId {
  if (typeof rawDrawer !== 'string') return null;
  if (rawDrawer in MAPA_STARYCH_SZUFLAD) return MAPA_STARYCH_SZUFLAD[rawDrawer];
  if (
    rawDrawer === 'zacmienie-slonca' ||
    rawDrawer === 'zacmienie-ksiezyca' ||
    rawDrawer === 'badania'
  ) {
    return rawDrawer;
  }
  return null;
}

const MAPA_STARYCH_MODULOW: Record<string, OptionalModuleId> = {
  'extra-charts': 'kosmogramy',
  'globe-3d': 'globus-3d',
  analysis: 'analiza',
  'solar-ray-labs': 'promienie-sloneczne',
  'toroidal-studio': 'studio-torusow',
  maglab: 'pola-magnetyczne',
  'magnetic-lab': 'pola-magnetyczne',
  'nasa-eclipse': 'model-nasa',
};

export function normalizujWlaczoneModuly(rawMap: unknown): EnabledModulesMap {
  const wynik: EnabledModulesMap = { ...DEFAULT_ENABLED_MODULES };
  if (!rawMap || typeof rawMap !== 'object') return wynik;
  const obj = rawMap as Record<string, unknown>;
  for (const [klucz, wartosc] of Object.entries(obj)) {
    if (typeof wartosc !== 'boolean') continue;
    const docelowy = (MAPA_STARYCH_MODULOW[klucz] ?? klucz) as OptionalModuleId;
    if (docelowy in wynik) {
      wynik[docelowy] = wartosc;
    }
  }
  return wynik;
}

export interface Dysk3DLayersPrefs {
  /** Wklęsła czasza sferyczna Misy Apoloniusza 3–4–5 (-4 724,90 km) kontra płytka paraboloida obrotu 24h (-108,61 km). */
  profilMisyApoloniusza: boolean;
  /** Złota siatka promieniowa mapy Padégo (φ) kontra liniowa siatka równoodległościowa Gleasona. */
  zlotaSiatkaMapyPhi: boolean;
  lightBendingOptics: boolean;
  ozonosphere: boolean;
  diskReferenceLines: boolean;
  dielectricSpindle: boolean;
  threeToruses: boolean;
  kerrToroidBubble: boolean;
  outerErgosphere: boolean;
  goldenIntertropicalTorus: boolean;
  outerReturnTorus: boolean;
  goldenHorizonTorus: boolean;
  /** Bryła I — torus rogowy ASC–DSC (sama bryła). */
  solidAscTorus: boolean;
  /** Bryła II — torus wrzecionowy Werteksu (sama bryła). */
  solidVertexTorus: boolean;
  /** Bryła III — hiperboloida Wheelera MC–IC (sama bryła). */
  solidMcIcHyperbola: boolean;
  /** Kolorowe torusy: czerwony (górny), niebieski (dolny), mały żółty (Serce Ziemi). */
  polarColorDonuts: boolean;
  trilobeReuleauxMode: boolean;
  polarSightlines: boolean;
  milkyWayRing: boolean;
  orbitRings: boolean;
  upperWankelTrace: boolean;
  outerRetrogradeLoops: boolean;
  zodiacRing: boolean;
  zodiacConstellationBelt: boolean;
  houseLunes: boolean;
  houseDegreeDial: boolean;
  mainAxes: boolean;
  axisAngles: boolean;
  spindleShell: boolean;
  intersectionConstruction: boolean;
  epsilonCircle: boolean;
  planets: boolean;
  subDiskEngine: boolean;
  moonProjectionBeam: boolean;
  nasaMoonShadowCone: boolean;
  nasaEarthShadowCone: boolean;
  nasaSunBeams: boolean;
  asteroidBelts: boolean;
  planetLabels: boolean;
}

export interface TorusLayersPrefs {
  fourToruses: boolean;
  hyperboloidSpindle: boolean;
  windCells: boolean;
  ozonosphere: boolean;
  dayNightOverlay: boolean;
  diskReferenceLines: boolean;
  curvedRays: boolean;
  shadowProjection: boolean;
}

export interface EclipseLayersPrefs {
  showMoonShadow: boolean;
  showEarthShadow: boolean;
  showBeamsFromSun: boolean;
  showIsoContours: boolean;
  showCentralPath: boolean;
  showLunarNodes: boolean;
  showAtmosphere: boolean;
  showMagnetosphere: boolean;
  showGraticule: boolean;
  showLilith: boolean;
  showCelestialSphere: boolean;
  showLabels: boolean;
}

export interface DualPolarLayersPrefs {
  showDielectricSpindle: boolean;
  showKerrToroidBubble: boolean;
  showOuterErgosphere: boolean;
  showNorthTorus: boolean;
  showGoldenIntertropicalTorus: boolean;
  showTrilobeReuleauxMode: boolean;
  showMilkyWayRing: boolean;
  showLightAndTerminator: boolean;
  showDiskReferenceLines: boolean;
  showIonosphereAndFlow: boolean;
  showOuterSpindlePlanets: boolean;
  showOrbitRings: boolean;
  showOuterRetrogradeLoops: boolean;
  showMoonBeam: boolean;
  showHoroscopeRing: boolean;
  showHouseDegreeDial: boolean;
  showSpindleShell: boolean;
  showPlanetLabels: boolean;
}

export type RaySimCameraPreset = '1' | '2' | '3' | '4';

export interface RaySimLayersPrefs {
  greenRimSpindle: boolean;
  southPolarSpindle: boolean;
  vertexSpindle: boolean;
  hornTorus: boolean;
  upperRedTorus: boolean;
  lowerBlueTorus: boolean;
  yellowHeartTorus: boolean;
  showZodiacDial: boolean;
  showMainAxes: boolean;
  showDialBadges: boolean;
  showDayFountain: boolean;
  showObserverDome: boolean;
  showDiurnalHourlyFan: boolean;
  showNightEscapeArcs: boolean;
  showStarKaleidoscope: boolean;
  showStraightChordContrast: boolean;
  showEclipseCones: boolean;
}

export interface AutostartPrefs {
  startupTab: WorkspaceTabId;
  mobileStartupTab: WorkspaceTabId;
  showTopNavLabels: boolean;
  showMobilePreviewButton: boolean;
  analysisSubTab: AnalysisSubTabId;
  liveClock: boolean;
  showHermeticLots: boolean;
  dysk3dCamera: '1' | '2' | '3';
  dysk3dPolarCentered: boolean;
  dysk3dDrawer: Dysk3DDrawerId;
  dysk3dLayers: Dysk3DLayersPrefs;
  mobileDysk3dLayers: Dysk3DLayersPrefs;
  torusLayers: TorusLayersPrefs;
  dualPolarLayers: DualPolarLayersPrefs;
  eclipseLayers: EclipseLayersPrefs;
  raySimCamera: RaySimCameraPreset;
  raySimLayers: RaySimLayersPrefs;
  enabledModules: EnabledModulesMap;
}

const STORAGE_KEY_AUTOSTART = 'kosmogram_autostart_prefs_v1';

export const MOBILE_DEFAULT_DYSK3D_LAYERS: Dysk3DLayersPrefs = {
  profilMisyApoloniusza: true,
  zlotaSiatkaMapyPhi: true,
  lightBendingOptics: true,
  ozonosphere: false,
  diskReferenceLines: false,
  dielectricSpindle: true,
  threeToruses: true,
  kerrToroidBubble: true,
  outerErgosphere: true,
  goldenIntertropicalTorus: false,
  outerReturnTorus: false,
  goldenHorizonTorus: false,
  solidAscTorus: true,
  solidVertexTorus: true,
  solidMcIcHyperbola: true,
  polarColorDonuts: true,
  trilobeReuleauxMode: false,
  polarSightlines: false,
  milkyWayRing: false,
  orbitRings: false,
  upperWankelTrace: false,
  outerRetrogradeLoops: false,
  zodiacRing: true,
  zodiacConstellationBelt: true,
  houseLunes: true,
  houseDegreeDial: true,
  mainAxes: true,
  axisAngles: false,
  spindleShell: false,
  intersectionConstruction: false,
  epsilonCircle: true,
  planets: true,
  subDiskEngine: false,
  moonProjectionBeam: false,
  nasaMoonShadowCone: false,
  nasaEarthShadowCone: false,
  nasaSunBeams: false,
  asteroidBelts: false,
  planetLabels: true,
};

export const DEFAULT_AUTOSTART_PREFS: AutostartPrefs = {
  startupTab: 'podzielony',
  mobileStartupTab: 'dysk-3d',
  showTopNavLabels: false,
  showMobilePreviewButton: false,
  analysisSubTab: 'odczyty',
  liveClock: false,
  showHermeticLots: false,
  dysk3dCamera: '1',
  dysk3dPolarCentered: true,
  dysk3dDrawer: null,
  dysk3dLayers: {
    profilMisyApoloniusza: true,
    zlotaSiatkaMapyPhi: true,
    lightBendingOptics: true,
    ozonosphere: true,
    diskReferenceLines: false,
    dielectricSpindle: true,
    threeToruses: true,
    kerrToroidBubble: true,
    outerErgosphere: true,
    goldenIntertropicalTorus: false,
    outerReturnTorus: false,
    goldenHorizonTorus: false,
    solidAscTorus: true,
    solidVertexTorus: true,
    solidMcIcHyperbola: true,
    polarColorDonuts: true,
    trilobeReuleauxMode: false,
    polarSightlines: false,
    milkyWayRing: true,
    orbitRings: false,
    upperWankelTrace: true,
    outerRetrogradeLoops: true,
    zodiacRing: true,
    zodiacConstellationBelt: true,
    houseLunes: true,
    houseDegreeDial: true,
    mainAxes: true,
    axisAngles: false,
    spindleShell: false,
    intersectionConstruction: false,
    epsilonCircle: true,
    planets: true,
    subDiskEngine: true,
    moonProjectionBeam: true,
    nasaMoonShadowCone: false,
    nasaEarthShadowCone: false,
    nasaSunBeams: false,
    asteroidBelts: true,
    planetLabels: false,
  },
  mobileDysk3dLayers: { ...MOBILE_DEFAULT_DYSK3D_LAYERS },
  torusLayers: {
    fourToruses: true,
    hyperboloidSpindle: true,
    windCells: true,
    ozonosphere: true,
    dayNightOverlay: true,
    diskReferenceLines: false,
    curvedRays: true,
    shadowProjection: true,
  },
  dualPolarLayers: {
    showDielectricSpindle: true,
    showKerrToroidBubble: true,
    showOuterErgosphere: true,
    showNorthTorus: true,
    showGoldenIntertropicalTorus: false,
    showTrilobeReuleauxMode: false,
    showMilkyWayRing: true,
    showLightAndTerminator: true,
    showDiskReferenceLines: false,
    showIonosphereAndFlow: true,
    showOuterSpindlePlanets: true,
    showOrbitRings: false,
    showOuterRetrogradeLoops: true,
    showMoonBeam: true,
    showHoroscopeRing: true,
    showHouseDegreeDial: true,
    showSpindleShell: false,
    showPlanetLabels: false,
  },
  eclipseLayers: {
    showMoonShadow: true,
    showEarthShadow: false,
    showBeamsFromSun: true,
    showIsoContours: true,
    showCentralPath: true,
    showLunarNodes: true,
    showAtmosphere: true,
    showMagnetosphere: true,
    showGraticule: true,
    showLilith: false,
    showCelestialSphere: false,
    showLabels: false,
  },
  raySimCamera: '1',
  raySimLayers: {
    greenRimSpindle: true,
    southPolarSpindle: true,
    vertexSpindle: true,
    hornTorus: true,
    upperRedTorus: true,
    lowerBlueTorus: true,
    yellowHeartTorus: true,
    showZodiacDial: true,
    showMainAxes: true,
    showDialBadges: true,
    showDayFountain: true,
    showObserverDome: true,
    showDiurnalHourlyFan: true,
    showNightEscapeArcs: true,
    showStarKaleidoscope: false,
    showStraightChordContrast: false,
    showEclipseCones: true,
  },
  enabledModules: { ...DEFAULT_ENABLED_MODULES },
};

export interface AutostartToastMessage {
  id: number;
  label: string;
  enabled: boolean;
}

type PrefsListener = (prefs: AutostartPrefs) => void;
type ToastListener = (msg: AutostartToastMessage) => void;

const prefsListeners = new Set<PrefsListener>();
const toastListeners = new Set<ToastListener>();
let toastCounter = 1;

function mergeAutostartPrefs(parsed: any): AutostartPrefs {
  if (!parsed || typeof parsed !== 'object') return DEFAULT_AUTOSTART_PREFS;
  const rawDysk = parsed.dysk3dLayers && typeof parsed.dysk3dLayers === 'object' ? parsed.dysk3dLayers : {};
  const rawMobileDysk =
    parsed.mobileDysk3dLayers && typeof parsed.mobileDysk3dLayers === 'object'
      ? parsed.mobileDysk3dLayers
      : {};
  const rawDual = parsed.dualPolarLayers && typeof parsed.dualPolarLayers === 'object' ? parsed.dualPolarLayers : {};
  const hasKerrSchema = typeof rawDysk.kerrToroidBubble === 'boolean';
  const hasOuterErgoSchema = typeof rawDysk.outerErgosphere === 'boolean';
  const hasKerrDualSchema = typeof rawDual.showKerrToroidBubble === 'boolean';
  const sanitizedDrawer = normalizujSzufladeDysku3D(parsed.dysk3dDrawer);

  const rawWasGridTab =
    parsed.startupTab === 'grid' ||
    parsed.mobileStartupTab === 'grid' ||
    parsed.startupTab === 'siatka' ||
    parsed.mobileStartupTab === 'siatka';
  const sanitizedAnalysisSubTab = normalizujPodzakladkeAnalizy(
    parsed.analysisSubTab,
    rawWasGridTab ? 'siatka' : DEFAULT_AUTOSTART_PREFS.analysisSubTab
  );

  return {
    ...DEFAULT_AUTOSTART_PREFS,
    ...parsed,
    startupTab: normalizujZakladke(parsed.startupTab, DEFAULT_AUTOSTART_PREFS.startupTab),
    mobileStartupTab: normalizujZakladke(parsed.mobileStartupTab, DEFAULT_AUTOSTART_PREFS.mobileStartupTab),
    analysisSubTab: sanitizedAnalysisSubTab,
    dysk3dDrawer: sanitizedDrawer,
    showMobilePreviewButton:
      typeof parsed.showMobilePreviewButton === 'boolean'
        ? parsed.showMobilePreviewButton
        : false,
    showHermeticLots: typeof parsed.showHermeticLots === 'boolean' ? parsed.showHermeticLots : false,
    dysk3dLayers: {
      ...DEFAULT_AUTOSTART_PREFS.dysk3dLayers,
      ...rawDysk,
      profilMisyApoloniusza:
        typeof rawDysk.profilMisyApoloniusza === 'boolean' ? rawDysk.profilMisyApoloniusza : true,
      zlotaSiatkaMapyPhi:
        typeof rawDysk.zlotaSiatkaMapyPhi === 'boolean' ? rawDysk.zlotaSiatkaMapyPhi : true,
      diskReferenceLines:
        typeof rawDysk.diskReferenceLines === 'boolean' ? rawDysk.diskReferenceLines : false,
      zodiacConstellationBelt:
        typeof rawDysk.zodiacConstellationBelt === 'boolean'
          ? rawDysk.zodiacConstellationBelt
          : true,
      mainAxes: typeof rawDysk.mainAxes === 'boolean' ? rawDysk.mainAxes : true,
      nasaMoonShadowCone:
        typeof rawDysk.nasaMoonShadowCone === 'boolean'
          ? rawDysk.nasaMoonShadowCone
          : false,
      nasaEarthShadowCone:
        typeof rawDysk.nasaEarthShadowCone === 'boolean'
          ? rawDysk.nasaEarthShadowCone
          : false,
      nasaSunBeams:
        typeof rawDysk.nasaSunBeams === 'boolean'
          ? rawDysk.nasaSunBeams
          : false,
      kerrToroidBubble: hasKerrSchema ? rawDysk.kerrToroidBubble : true,
      outerErgosphere: hasOuterErgoSchema ? rawDysk.outerErgosphere : true,
      goldenHorizonTorus: false,
      goldenIntertropicalTorus: false,
      outerReturnTorus: false,
      trilobeReuleauxMode:
        typeof rawDysk.trilobeReuleauxMode === 'boolean' ? rawDysk.trilobeReuleauxMode : false,
      ...(hasKerrSchema
        ? {}
        : {
            polarSightlines: true,
            milkyWayRing: true,
            outerRetrogradeLoops: true,
            asteroidBelts: true,
          }),
    },
    mobileDysk3dLayers: {
      ...MOBILE_DEFAULT_DYSK3D_LAYERS,
      ...rawMobileDysk,
      profilMisyApoloniusza:
        typeof rawMobileDysk.profilMisyApoloniusza === 'boolean'
          ? rawMobileDysk.profilMisyApoloniusza
          : true,
      zlotaSiatkaMapyPhi:
        typeof rawMobileDysk.zlotaSiatkaMapyPhi === 'boolean'
          ? rawMobileDysk.zlotaSiatkaMapyPhi
          : true,
      goldenHorizonTorus: false,
      goldenIntertropicalTorus: false,
      outerReturnTorus: false,
      trilobeReuleauxMode:
        typeof rawMobileDysk.trilobeReuleauxMode === 'boolean'
          ? rawMobileDysk.trilobeReuleauxMode
          : false,
    },
    torusLayers: {
      ...DEFAULT_AUTOSTART_PREFS.torusLayers,
      ...(parsed.torusLayers || {}),
      diskReferenceLines:
        typeof parsed?.torusLayers?.diskReferenceLines === 'boolean'
          ? parsed.torusLayers.diskReferenceLines
          : false,
    },
    dualPolarLayers: {
      ...DEFAULT_AUTOSTART_PREFS.dualPolarLayers,
      ...rawDual,
      showDiskReferenceLines:
        typeof rawDual.showDiskReferenceLines === 'boolean'
          ? rawDual.showDiskReferenceLines
          : false,
      showTrilobeReuleauxMode:
        typeof rawDual.showTrilobeReuleauxMode === 'boolean'
          ? rawDual.showTrilobeReuleauxMode
          : false,
      ...(hasKerrDualSchema
        ? {}
        : {
            showDielectricSpindle: true,
            showKerrToroidBubble: true,
            showOuterErgosphere: true,
            showGoldenIntertropicalTorus: false,
            showOrbitRings: false,
            showOuterSpindlePlanets: true,
            showOuterRetrogradeLoops: true,
            showMilkyWayRing: true,
            showMoonBeam: true,
            showHouseDegreeDial: true,
            showSpindleShell: false,
          }),
    },
    eclipseLayers: {
      ...DEFAULT_AUTOSTART_PREFS.eclipseLayers,
      ...(parsed.eclipseLayers || {}),
    },
    raySimCamera:
      parsed.raySimCamera === '1' ||
      parsed.raySimCamera === '2' ||
      parsed.raySimCamera === '3' ||
      parsed.raySimCamera === '4'
        ? parsed.raySimCamera
        : DEFAULT_AUTOSTART_PREFS.raySimCamera,
    raySimLayers: {
      ...DEFAULT_AUTOSTART_PREFS.raySimLayers,
      ...(parsed.raySimLayers && typeof parsed.raySimLayers === 'object' ? parsed.raySimLayers : {}),
    },
    enabledModules: normalizujWlaczoneModuly(parsed.enabledModules),
  };
}

export function loadAutostartPrefs(): AutostartPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AUTOSTART);
    if (raw) {
      return mergeAutostartPrefs(JSON.parse(raw));
    }
  } catch {
    // Brak dostępu do localStorage — używamy kopii serwerowej poniżej
  }
  try {
    const serverInjected = (window as any).__AUTOSTART_PREFS__;
    if (serverInjected && typeof serverInjected === 'object') {
      return mergeAutostartPrefs(serverInjected);
    }
  } catch {
    // Ignorujemy brak obiektu window
  }
  return DEFAULT_AUTOSTART_PREFS;
}

let currentPrefsCache: AutostartPrefs | null = null;

export function getAutostartPrefs(): AutostartPrefs {
  if (!currentPrefsCache) {
    currentPrefsCache = loadAutostartPrefs();
  }
  return currentPrefsCache;
}

export function updateAutostartPrefs(
  updater: (prev: AutostartPrefs) => AutostartPrefs,
  toastInfo?: { label: string; enabled: boolean }
): AutostartPrefs {
  const prev = getAutostartPrefs();
  const next = updater(prev);
  currentPrefsCache = next;
  try {
    localStorage.setItem(STORAGE_KEY_AUTOSTART, JSON.stringify(next));
  } catch {
    // Ignorujemy błąd zapisu w trybie prywatnym
  }
  try {
    if (typeof window !== 'undefined') {
      (window as any).__AUTOSTART_PREFS__ = next;
      fetch('/api/autostart-prefs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // Ignorujemy błąd sieciowy zapisu serwerowego
  }
  prefsListeners.forEach((fn) => fn(next));
  if (toastInfo) {
    const msg: AutostartToastMessage = {
      id: toastCounter++,
      label: toastInfo.label,
      enabled: toastInfo.enabled,
    };
    toastListeners.forEach((fn) => fn(msg));
  }
  return next;
}

if (typeof window !== 'undefined') {
  window.addEventListener('workspace-remote-patch', (evt: Event) => {
    const detail = (evt as CustomEvent).detail;
    if (
      detail?.clear ||
      (detail?.patch && STORAGE_KEY_AUTOSTART in detail.patch)
    ) {
      currentPrefsCache = loadAutostartPrefs();
      prefsListeners.forEach((fn) => fn(currentPrefsCache!));
    }
  });
}

export function useAutostartPrefs(): AutostartPrefs {
  const [prefs, setPrefs] = useState<AutostartPrefs>(() => getAutostartPrefs());

  useEffect(() => {
    const listener: PrefsListener = (next) => setPrefs(next);
    prefsListeners.add(listener);
    return () => {
      prefsListeners.delete(listener);
    };
  }, []);

  return prefs;
}

export function useAutostartToast(): AutostartToastMessage | null {
  const [toast, setToast] = useState<AutostartToastMessage | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const listener: ToastListener = (msg) => {
      setToast(msg);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setToast((curr) => (curr?.id === msg.id ? null : curr));
      }, 2100);
    };
    toastListeners.add(listener);
    return () => {
      toastListeners.delete(listener);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  return toast;
}

/**
 * Obsługuje pojedyncze kliknięcie (natychmiastowa akcja w bieżącej sesji)
 * oraz szybkie podwójne kliknięcie (< 420 ms — podpięcie lub odpięcie opcji z autostartu).
 */
export function useSmartDoubleClickHandler() {
  const lastClickRef = useRef<Record<string, number>>({});

  return useCallback(
    (key: string, onSingleClick: () => void, onDoubleClick: () => void) => {
      const now = performance.now();
      const prev = lastClickRef.current[key] || 0;
      if (now - prev < 420) {
        lastClickRef.current[key] = 0;
        onDoubleClick();
      } else {
        lastClickRef.current[key] = now;
        onSingleClick();
      }
    },
    []
  );
}
