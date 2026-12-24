import { getAutostartPrefs, updateAutostartPrefs } from './preferencjeAutostartu';

export type PodzakladkaMagnetycznaId =
  | 'soczewka'
  | 'orbitale-3d'
  | 'wiry-biegunowe-3d'
  | 'lawa-laserowa'
  | 'pryzmat-i-kaustyki'
  | 'szklo-prazkowane'
  | 'matryca-podstawowa';

export type TrybOptycznySoczewkiSkok =
  | 'darkfield_ring'
  | 'polarized_crossed'
  | 'point_center_under'
  | 'darkfield_strip_h';

export type StanowiskoPryzmatuSkok =
  | 'pryzmat_dyspersja'
  | 'kanal_plateau'
  | 'bilard_cylindryczny'
  | 'soczewka_pseudosferyczna';

export interface ZlecenieEksperymentuMagnetycznego {
  podzakladka: PodzakladkaMagnetycznaId;
  presetId?: string;
  trybOptycznySoczewki?: TrybOptycznySoczewkiSkok;
  lustroPodSpodem?: boolean;
  stanowiskoPryzmatu?: StanowiskoPryzmatuSkok;
  presetPryzmatuId?: string;
  trybLawyLaserowej?: 'ferrocell_bench' | 'reference_structures';
  zrodloPolaLaserowego?: 'permanent_magnets' | 'helmholtz_coil';
  wzorzecOdnoszenia?: 'soap_foam' | 'chatoyant_fibers' | 'compact_disc';
  podwzorzecWlokien?:
    | 'parallel_tubes'
    | 'triple_grid_60'
    | 'stamped_glass_hex'
    | 'stamped_glass_rect'
    | 'glass_cylinder_rod';
  katObserwatoraSoczewkiDeg?: number;
  nakladkaInwersjiMobiusa?: boolean;
  zrodloPowrotu?: 'logika';
  podzakladkaLogiki?: string;
  znacznikCzasu: number;
}

export const ZDARZENIE_OTWORZ_EKSPERYMENT_MAGNETYCZNY =
  'kosmogram:otworz-eksperyment-magnetyczny';
export const ZDARZENIE_POWROT_DO_LOGIKI = 'kosmogram:powrot-do-logiki';

const KLUCZ_OCZEKUJACEGO_EKSPERYMENTU = 'kosmogram_cel_eksperymentu_magnetycznego_v1';
const KLUCZ_POWROTU_DO_LOGIKI = 'kosmogram_powrot_do_logiki_v1';

const POPRAWNE_PODZAKLADKI_MAGNETYCZNE: readonly PodzakladkaMagnetycznaId[] = [
  'soczewka',
  'orbitale-3d',
  'wiry-biegunowe-3d',
  'lawa-laserowa',
  'pryzmat-i-kaustyki',
  'szklo-prazkowane',
  'matryca-podstawowa',
];

export function otworzEksperymentWPolachMagnetycznych(
  opcje: Omit<ZlecenieEksperymentuMagnetycznego, 'znacznikCzasu'>
): void {
  const prefs = getAutostartPrefs();
  if (!prefs.enabledModules['pola-magnetyczne']) {
    updateAutostartPrefs((prev) => ({
      ...prev,
      enabledModules: {
        ...prev.enabledModules,
        'pola-magnetyczne': true,
      },
    }));
  }

  const zlecenie: ZlecenieEksperymentuMagnetycznego = {
    ...opcje,
    znacznikCzasu: Date.now(),
  };

  try {
    sessionStorage.setItem(KLUCZ_OCZEKUJACEGO_EKSPERYMENTU, JSON.stringify(zlecenie));
    if (opcje.zrodloPowrotu === 'logika') {
      sessionStorage.setItem(
        KLUCZ_POWROTU_DO_LOGIKI,
        JSON.stringify({
          podzakladkaLogiki: opcje.podzakladkaLogiki ?? 'swiatlo-osrodki-otw',
          znacznikCzasu: zlecenie.znacznikCzasu,
        })
      );
    }
  } catch {
    // Ignorujemy brak dostępu do sessionStorage
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<ZlecenieEksperymentuMagnetycznego>(
        ZDARZENIE_OTWORZ_EKSPERYMENT_MAGNETYCZNY,
        { detail: zlecenie }
      )
    );
  }
}

export function pobierzICzyscOczekujacyEksperymentMagnetyczny(): ZlecenieEksperymentuMagnetycznego | null {
  try {
    const raw = sessionStorage.getItem(KLUCZ_OCZEKUJACEGO_EKSPERYMENTU);
    if (!raw) return null;
    sessionStorage.removeItem(KLUCZ_OCZEKUJACEGO_EKSPERYMENTU);
    const parsed = JSON.parse(raw) as Partial<ZlecenieEksperymentuMagnetycznego>;
    if (
      parsed &&
      typeof parsed.podzakladka === 'string' &&
      POPRAWNE_PODZAKLADKI_MAGNETYCZNE.includes(
        parsed.podzakladka as PodzakladkaMagnetycznaId
      )
    ) {
      return {
        podzakladka: parsed.podzakladka as PodzakladkaMagnetycznaId,
        presetId: typeof parsed.presetId === 'string' ? parsed.presetId : undefined,
        trybOptycznySoczewki: parsed.trybOptycznySoczewki,
        lustroPodSpodem:
          typeof parsed.lustroPodSpodem === 'boolean' ? parsed.lustroPodSpodem : undefined,
        stanowiskoPryzmatu: parsed.stanowiskoPryzmatu,
        presetPryzmatuId:
          typeof parsed.presetPryzmatuId === 'string' ? parsed.presetPryzmatuId : undefined,
        trybLawyLaserowej: parsed.trybLawyLaserowej,
        zrodloPolaLaserowego: parsed.zrodloPolaLaserowego,
        wzorzecOdnoszenia: parsed.wzorzecOdnoszenia,
        podwzorzecWlokien: parsed.podwzorzecWlokien,
        katObserwatoraSoczewkiDeg:
          typeof parsed.katObserwatoraSoczewkiDeg === 'number'
            ? parsed.katObserwatoraSoczewkiDeg
            : undefined,
        nakladkaInwersjiMobiusa:
          typeof parsed.nakladkaInwersjiMobiusa === 'boolean'
            ? parsed.nakladkaInwersjiMobiusa
            : undefined,
        zrodloPowrotu: parsed.zrodloPowrotu === 'logika' ? 'logika' : undefined,
        podzakladkaLogiki:
          typeof parsed.podzakladkaLogiki === 'string'
            ? parsed.podzakladkaLogiki
            : undefined,
        znacznikCzasu:
          typeof parsed.znacznikCzasu === 'number' ? parsed.znacznikCzasu : Date.now(),
      };
    }
  } catch {
    // Ignorujemy błędny zapis
  }
  return null;
}

export function czyJestPowrotDoLogiki(): { podzakladkaLogiki: string } | null {
  try {
    const raw = sessionStorage.getItem(KLUCZ_POWROTU_DO_LOGIKI);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { podzakladkaLogiki?: string };
    if (parsed && typeof parsed.podzakladkaLogiki === 'string') {
      return { podzakladkaLogiki: parsed.podzakladkaLogiki };
    }
  } catch {
    // Ignorujemy błąd odczytu
  }
  return null;
}

export function wyczyscPowrotDoLogiki(): void {
  try {
    sessionStorage.removeItem(KLUCZ_POWROTU_DO_LOGIKI);
  } catch {
    // Ignorujemy błąd zapisu
  }
}

export function wrocZPolMagnetycznychDoLogiki(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ZDARZENIE_POWROT_DO_LOGIKI));
  }
}

export function pobierzICzyscDocelowaPodzakladkeLogiki(): string | null {
  try {
    const raw = sessionStorage.getItem(KLUCZ_POWROTU_DO_LOGIKI);
    if (!raw) return null;
    sessionStorage.removeItem(KLUCZ_POWROTU_DO_LOGIKI);
    const parsed = JSON.parse(raw) as { podzakladkaLogiki?: string };
    if (parsed && typeof parsed.podzakladkaLogiki === 'string') {
      return parsed.podzakladkaLogiki;
    }
  } catch {
    // Ignorujemy błąd odczytu
  }
  return null;
}
