import type { WorkspaceTabId } from '../narzedzia/preferencjeAutostartu';

/**
 * Siedem dużych działów opcjonalnych (dokładek) wpinanych w Główną Bazę aplikacji.
 * Główna Baza (Zegar + GPS + Efemerydy + Kosmogram 2D + Dysk 3D + Logika z Dziennikiem)
 * jest ZAWSZE aktywna i nigdy nie znika.
 */
export type OptionalModuleId =
  | 'kosmogramy'
  | 'globus-3d'
  | 'analiza'
  | 'promienie-sloneczne'
  | 'studio-torusow'
  | 'pola-magnetyczne'
  | 'model-nasa';

export type ExportTargetId = 'tylko-baza' | OptionalModuleId;

export type EnabledModulesMap = Record<OptionalModuleId, boolean>;

export const OPTIONAL_MODULE_IDS: readonly OptionalModuleId[] = [
  'kosmogramy',
  'globus-3d',
  'analiza',
  'promienie-sloneczne',
  'studio-torusow',
  'pola-magnetyczne',
  'model-nasa',
] as const;

export const DEFAULT_ENABLED_MODULES: EnabledModulesMap = {
  'kosmogramy': true,
  'globus-3d': true,
  'analiza': true,
  'promienie-sloneczne': true,
  'studio-torusow': true,
  'pola-magnetyczne': true,
  'model-nasa': true,
};

export interface OptionalModuleSpec {
  id: OptionalModuleId;
  titlePl: string;
  shortLabelPl: string;
  descriptionPl: string;
  tabs: readonly WorkspaceTabId[];
  dirPath: string;
  accentClass: string;
}

export const OPTIONAL_MODULE_SPECS: readonly OptionalModuleSpec[] = [
  {
    id: 'kosmogramy',
    titlePl: 'Kosmogramy dodatkowe i Astrolabium',
    shortLabelPl: 'Kosmogramy',
    descriptionPl:
      'Pracownia łączenia punktów, podwójna i poczwórna tarcza porównawcza oraz trójwymiarowe Astrolabium.',
    tabs: ['laczenie', 'tarcze-2', 'tarcze-4', 'astrolabium'],
    dirPath: 'src/moduly/kosmogramy',
    accentClass: 'text-sky-300 border-sky-500/40 bg-sky-500/10',
  },
  {
    id: 'globus-3d',
    titlePl: 'Globus 3D',
    shortLabelPl: 'Globus 3D',
    descriptionPl:
      'Widok porównawczy kosmogramu obok klasycznej sfery niebieskiej z horyzontem i dwunastoma domami.',
    tabs: ['dysk-i-globus'],
    dirPath: 'src/moduly/globus-3d',
    accentClass: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10',
  },
  {
    id: 'analiza',
    titlePl: 'Analiza i Projekt Człowieka',
    shortLabelPl: 'Analiza',
    descriptionPl:
      'Odczyty i numerologia, siatka aspektów, tabela pozycji, żywioły i jakości oraz Projekt Człowieka.',
    tabs: ['analiza', 'siatka'],
    dirPath: 'src/moduly/analiza',
    accentClass: 'text-violet-300 border-violet-500/40 bg-violet-500/10',
  },
  {
    id: 'promienie-sloneczne',
    titlePl: 'Promienie Słoneczne i Cień',
    shortLabelPl: 'Promienie',
    descriptionPl:
      'Przestrzenny symulator promieni słonecznych z silnikiem Jacobiego oraz pracownie ośmiu słupów, analemmy i Antarktydy.',
    tabs: ['promienie'],
    dirPath: 'src/moduly/promienie-sloneczne',
    accentClass: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
  },
  {
    id: 'studio-torusow',
    titlePl: 'Studio Torusów',
    shortLabelPl: 'Torus',
    descriptionPl:
      'Współosiowe torusy dysku, studio podwójnego torusa w złotej proporcji, układ dwubiegunowy i wrzeciono trójdzielne.',
    tabs: ['torus'],
    dirPath: 'src/moduly/studio-torusow',
    accentClass: 'text-rose-300 border-rose-500/40 bg-rose-500/10',
  },
  {
    id: 'pola-magnetyczne',
    titlePl: 'Pola Magnetyczne i Wiry',
    shortLabelPl: 'Magnetyzm',
    descriptionPl:
      'Soczewka z zawiesiną magnetyczną, przestrzenne orbitale i hopfiony, wiry biegunowe w klatce pomiarowej, ława laserowa, szkło prążkowane oraz matryca izolinii.',
    tabs: ['magnetyzm'],
    dirPath: 'src/moduly/pola-magnetyczne',
    accentClass: 'text-fuchsia-300 border-fuchsia-500/40 bg-fuchsia-500/10',
  },
  {
    id: 'model-nasa',
    titlePl: 'Model NASA',
    shortLabelPl: 'Model NASA',
    descriptionPl:
      'Symulator zaćmień Słońca i Księżyca z pełną mapą przebiegu zaćmienia na globie, widokiem Księżyca z pozycji obserwatora oraz całym Układem Słonecznym (31 obiektów i dwa pasy planetoid).',
    tabs: ['zacmienia-nasa'],
    dirPath: 'src/moduly/model-nasa',
    accentClass: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/10',
  },
] as const;

export const OPTIONAL_MODULE_BY_ID: Record<OptionalModuleId, OptionalModuleSpec> =
  OPTIONAL_MODULE_SPECS.reduce(
    (acc, spec) => {
      acc[spec.id] = spec;
      return acc;
    },
    {} as Record<OptionalModuleId, OptionalModuleSpec>
  );

export function getOptionalModuleForTab(tabId: WorkspaceTabId): OptionalModuleId | null {
  for (const spec of OPTIONAL_MODULE_SPECS) {
    if (spec.tabs.includes(tabId)) return spec.id;
  }
  return null;
}

export function isBaseWorkspaceTab(tabId: WorkspaceTabId): boolean {
  return tabId === 'podzielony' || tabId === 'dysk-3d' || tabId === 'logika';
}
