/**
 * @fileoverview Kanoniczny słownik pojęć architektonicznych oraz głównych stałych skali
 * modelu przestrzennego Wklęsłego Dysku Ziemi, Współosiowego Wrzeciona Dielektrycznego
 * oraz Biegunowych i Strefowych Torusów Pola.
 *
 * Plik stanowi centralny punkt odniesienia terminologicznego i wymiarowego dla modułów
 * obliczeniowych płaskich i przestrzennych (`rachubaKosmogramu.ts`, `wysokosciLeja.ts`,
 * `silnikFalPoddyskowych.ts`, `obliczeniaBadawczeNieba.ts`, `modelTorusowStrefowych.ts`).
 *
 * ============================================================================
 * KANONICZNA KONWENCJA PUNKTÓW KSIĘŻYCOWYCH W KODZIE PROJEKTU
 * ============================================================================
 * Nazwy `Lilith`, `Selena` oraz `Priapus` mają w tym projekcie ściśle przypisane role
 * geometryczne i efemerydalne, które różnią się od części potocznych konwencji programów
 * astrologicznych (gdzie „Priapus” bywa nazwą perygeum, a „Selena” cyklem siedmioletnim).
 * W całym kodzie tej aplikacji obowiązuje wyłącznie poniższe przypisanie:
 *
 * 1. `Lilith` (⚸) — średnie apogeum Księżyca (cykl 8,85 roku, przyrost 40,6790° na rok
 *    według teorii Chapronta z poprawką nutacyjną).
 *    Rola w modelu przestrzennym: biegun zasysający i ściskający poddyskową pętlę dipola
 *    księżycowego na promieniu 4,25 jednostki oraz głębokości od −2,90 do −1,60 jednostki
 *    pod tarczą Ziemi; oś ta pracuje wyłącznie w dolnej komorze turkusowego torusa i jest
 *    całkowicie niezależna od mechanizmu zaćmień Słońca oraz Księżyca.
 *
 * 2. `Selena` (⯝) — w tym modelu fizyczny biegun położony dokładnie o 180° naprzeciw `Lilith`,
 *    czyli średnie perygeum Księżyca (cykl 8,85 roku).
 *    Rola w modelu przestrzennym: biegun wypychający i rozprężający poddyskową pętlę dipola
 *    księżycowego na przeciwległym końcu okręgu o promieniu 4,25 jednostki (głębokość
 *    od −2,90 do −1,60 jednostki); podobnie jak `Lilith`, nie ma żadnego związku
 *    z zaćmieniami Słońca ani Księżyca.
 *
 * 3. `Priapus` (⯟) — w tym modelu jednostajny siedmioletni cykl efemerydalny
 *    (około 51,4286° na rok, z poprawką nutacyjną).
 *    Rola w modelu przestrzennym: faza napędzająca obrót południkowy oraz siedmioletnią
 *    asymetryczną pulsację pionową centralnego Rdzenia Poddyskowego („Serca Ziemi”,
 *    kroplowej bryły Legendre’a w osi Otwartego Oka Północy na głębokości bazowej
 *    −2,25 jednostki).
 */

// ============================================================================
// 1. GŁÓWNE STAŁE WYMIAROWE DYSKU ZIEMI I PRZELICZNIKI SKALI (JEDNOSTKI <-> KM)
// ============================================================================

/** Promień Wklęsłego Dysku Ziemi w jednostkach sceny przestrzennej (od Oka Północy 90° Pn. do rantu Antarktydy 90° Pd.). */
export const R_EARTH_DISK = 8.5;

/** Pełna średnica Wklęsłego Dysku Ziemi w jednostkach sceny przestrzennej (dwa promienie po 8,50 dają 17,00 jednostek). */
export const EARTH_DISK_DIAMETER_UNITS = R_EARTH_DISK * 2; // 17.0

/** Fizyczny promień południkowy Wklęsłego Dysku Ziemi w kilometrach (od 90° Pn. do 90° Pd.). */
export const DISK_RADIUS_KM = 20015.0;

/** Fizyczna średnica całkowita Wklęsłego Dysku Ziemi w kilometrach (40 030 km). */
export const DISK_DIAMETER_KM = 40030.0;

/** Dokładny przelicznik kilometrów przypadających na jedną jednostkę sceny przestrzennej (około 2354,705882 km na jednostkę). */
export const KM_PER_SCENE_UNIT = DISK_RADIUS_KM / R_EARTH_DISK;

/** Zaokrąglony przelicznik skali do opisów dokumentacyjnych (jedna jednostka to około 2354,706 km). */
export const KM_PER_SCENE_UNIT_APPROX = 2354.706;

/** Stały krok południkowy na tarczy dysku w kilometrach na jeden stopień szerokości geograficznej (około 111,1944 km na stopień). */
export const KM_PER_DEG_MERIDIAN = DISK_RADIUS_KM / 180.0;

/** Promień Otwartego Oka Północy w samym centrum Arktyki (od 90° Pn. do 89,46° Pn.) w kilometrach. */
export const NORTH_OPEN_EYE_RADIUS_KM = 60.0;

/** Wznios równowagi hydrostatycznej lustra oceanu na obrzeżu Antarktydy (90° Pd.) w kilometrach. */
export const ANTARCTIC_HYDROSTATIC_RIM_KM = 108.61;

/** Kanoniczne średnie nachylenie ekliptyki J2000 (23°26'21,448" = 23,4392911°) wspólne dla całego repozytorium. */
export const OBLIQUITY_DEG = 23.4392911;
export const OBLIQUITY_RAD = (OBLIQUITY_DEG * Math.PI) / 180;

/** Kanoniczne potęgi i odwrotności Złotego Podziału φ = (1 + √5) / 2. */
export const PHI = (1 + Math.sqrt(5)) / 2;
export const PHI2 = PHI * PHI;
export const PHI3 = PHI2 * PHI;
export const INV_PHI = 1 / PHI;
export const INV_PHI2 = 1 / PHI2;
export const INV_PHI3 = 1 / PHI3;
export const INV_PHI4 = INV_PHI2 * INV_PHI2;

// ============================================================================
// 2. ZAGNIEŻDŻONE TORUSY POLA ORAZ TARCZA ZODIAKU (ARCHIWUM STAŁYCH ZGODNOŚCI)
// ============================================================================

/** Promień główny i promień rury bazowego turkusowego torusa dysku Ziemi w skali referencyjnej (4,25 jednostki, czyli 10 007,5 km). */
export const R_TURQUOISE_DISK_TORUS = 4.25;

/** Całkowita średnica zewnętrzna bazowego turkusowego torusa rogowego (17,00 jednostek, czyli 40 030 km). */
export const TURQUOISE_DISK_TORUS_DIAMETER = R_TURQUOISE_DISK_TORUS * 4; // 17.0

/** Referencyjna jednostka promienia kopuły w dawnej konstrukcji toczenia 1 : 2 (zachowana dla zgodności modułów pomocniczych). */
export const R_GOLDEN_OBSERVER_TORUS = 8.5;

/** Referencyjna średnica dawnej kopuły zewnętrznej 1 : 2 (34,00 jednostki; zastąpionej współosiową kopułą φ³ o równiku 36,01). */
export const GOLDEN_OBSERVER_TORUS_DIAMETER = R_GOLDEN_OBSERVER_TORUS * 4; // 34.0

/** Historyczny parametr zasięgu promienia dysku (8,50 jedn.); we współczesnej scenie dysk obraca się współosiowo w (0, 0, 0). */
export const FULL_DISK_ECCENTRICITY_UNITS = R_EARTH_DISK; // 8.5

/** Referencyjny promień sfery bazowej (17,00 jedn.); aktywna nachylona Obręcz Horoskopu ma promień wewnętrzny 24,225 jedn. */
export const R_ZODIAC_DIAL_INNER = 17.0;

/** Historyczny parametr pasa bazowego (19,53 jedn.); aktywna zewnętrzna krawędź pasa 12 znaków Obręczy Horoskopu sięga 26,755 jedn. */
export const R_ZODIAC_DIAL_SIGN_BAND_OUTER = 19.53;

/** Referencyjna wysokość sfery bazowej (17,00 jedn.); ognisko Gwiazdy Polarnej na prostym wrzecionie leży na +15,79 jedn. */
export const SKY_APEX_Y = 17.0;

// ============================================================================
// 3. STAŁE GEOMETRII PODDYSKOWEJ ORAZ PIONOWEJ OSI SKOKU FAZY SYNODYCZNEJ
// ============================================================================

/** Głębokość bazowa środka kroplowego Rdzenia Poddyskowego („Serca Ziemi”) umieszczonego symetrycznie między dnem Górnej Misy Apoloniusza (−2,0066 jedn.) a dnem Dolnej Misy (−4,4868 jedn.) w złotym odstępie gardzieli R/φ⁴ (~1,2401 jedn.): −3,2467 jednostki. */
export const SUB_DISK_CORE_BASE_Y = -(INV_PHI3 + INV_PHI4) * R_EARTH_DISK;

/** Promień pochylonej pętli poddyskowego dipola Lilith–Selena wewnątrz komory między obiema misami (4,25 jednostki). */
export const SUB_DISK_DIPOLE_LOOP_R = R_TURQUOISE_DISK_TORUS; // 4.25

/** Promień dennej czapy diamagnetycznej z bizmutu wbudowanej bezpośrednio w dna obu bliskich mis wokół osi gardzieli (R · 1/φ⁴ ≈ 1,240133 jednostki, czyli 2 920,15 km). */
export const DIAMAGNETIC_BISMUTH_RING_R = R_EARTH_DISK * INV_PHI4;

/** Promień zewnętrznych wierzchołków poddyskowej rozety węzłowej (cztery pętle węzłów księżycowych o złotym zasięgu R · (1/2 − 1/φ⁴) ≈ 3,009867 jednostki). */
export const SUB_DISK_NODAL_ROSETTE_TIP_R = R_EARTH_DISK * (0.5 - INV_PHI4);

/** Maksymalna amplituda pionowej osi skoku fazy synodycznej Fortuny (⊗) i Punktu Ducha (⦶) w trygonach 120° oraz 240° (±2,125 jednostki). */
export const SYNODIC_PHASE_AXIS_MAX_JUMP_UNITS = 2.125;

// ============================================================================
// 4. SŁOWNIK PUNKTÓW KSIĘŻYCOWYCH I POJĘĆ GEOMETRYCZNYCH MODELU
// ============================================================================

export interface LunarPointConventionEntry {
  readonly id: 'Lilith' | 'Selena' | 'Priapus';
  readonly symbol: string;
  readonly astronomicalDefinitionPl: string;
  readonly ephemerisFormulaSummary: string;
  readonly cycleYears: number;
  readonly spatialRoleInModelPl: string;
}

/**
 * Jawny słownik konwencji trzech punktów księżycowych i rdzeniowych używanych w obliczeniach
 * `rachubaKosmogramu.ts`, `silnikFalPoddyskowych.ts` oraz `obliczeniaBadawczeNieba.ts`.
 */
export const LUNAR_POINTS_GLOSSARY: Readonly<Record<'Lilith' | 'Selena' | 'Priapus', LunarPointConventionEntry>> = {
  Lilith: {
    id: 'Lilith',
    symbol: '⚸',
    astronomicalDefinitionPl:
      'Średnie apogeum Księżyca według teorii Chapronta z poprawką nutacyjną.',
    ephemerisFormulaSummary:
      'Długość początkowa 263,353243° w epoce odniesienia oraz przyrost 4069,0137111° na stulecie juliańskie z poprawką nutacyjną.',
    cycleYears: 8.85,
    spatialRoleInModelPl:
      'Biegun zasysający i ściskający poddyskową pętlę dipola księżycowego na promieniu 4,25 jednostki (głębokość od −2,90 do −1,60 jednostki), całkowicie niezależny od zaćmień Słońca i Księżyca.',
  },
  Selena: {
    id: 'Selena',
    symbol: '⯝',
    astronomicalDefinitionPl:
      'Fizyczny biegun położony dokładnie o 180° naprzeciw Lilith, czyli średnie perygeum Księżyca w tym modelu.',
    ephemerisFormulaSummary:
      'Długość średniej Lilith przesunięta dokładnie o 180° na pełnym kole 360°.',
    cycleYears: 8.85,
    spatialRoleInModelPl:
      'Biegun wypychający i rozprężający poddyskową pętlę dipola księżycowego na przeciwległym końcu okręgu o promieniu 4,25 jednostki (głębokość od −2,90 do −1,60 jednostki), całkowicie niezależny od zaćmień Słońca i Księżyca.',
  },
  Priapus: {
    id: 'Priapus',
    symbol: '⯟',
    astronomicalDefinitionPl:
      'Jednostajny siedmioletni cykl efemerydalny z poprawką nutacyjną.',
    ephemerisFormulaSummary:
      'Długość początkowa 242,2205555° w epoce odniesienia oraz jednostajny przyrost 5143,5418158° na stulecie juliańskie z poprawką nutacyjną.',
    cycleYears: 7.0,
    spatialRoleInModelPl:
      'Faza sterująca siedmioletnią pionową pulsacją o amplitudzie 0,24 jednostki oraz obrotem własnym centralnego kroplowego Rdzenia Poddyskowego („Serca Ziemi” na głębokości bazowej −2,25 jednostki).',
  },
} as const;

/**
 * Kanoniczne odpowiedniki geometryczne zastępujące dawne robocze metafory warsztatowe w kodzie.
 */
export const CANONICAL_GEOMETRY_TERMS = {
  synodicPhaseAxis: {
    symbolPair: '⊗ / ⦶',
    technicalNamePl: 'Pionowa oś skoku fazy synodycznej (±2,125 jednostki)',
    midpointNamePl: 'Środek mostka fazowego na płaszczyźnie tarczy (poziom zerowy)',
    descriptionPl:
      'Bezosobliwościowa kolumna rozpięta między dolnym położeniem Fortuny (⊗) a górnym położeniem Punktu Ducha (⦶), przecinająca płaszczyznę tarczy w środku mostka fazowego na poziomie zerowym; osiąga ±2,125 jednostki w trygonach 120° i 240° oraz zero w nowiu i pełni.',
  },
  subDiskNodalRosette: {
    technicalNamePl:
      'Dwumiskowa klepsydra z centralnym Pulsarem (Sercem Ziemi), dennymi czapami bizmutowymi w obu misach (promień R/φ⁴ ≈ 1,2401 jedn.) oraz poddyskową rozetą czterech oczek węzłowych i filarami obu mis',
    descriptionPl:
      'Centralny kroplowy Pulsar zawieszony symetrycznie między dnem Górnej Misy Ziemi a wypukłym dnem bliskiej Dolnej Misy (w obu misach spoczywa denna czapa z diamagnetycznego bizmutu o promieniu 1,2401 jednostki), otoczony dwiema prostopadłymi ósemkami węzłowymi o zasięgu 3,0099 jednostki z zamkniętą cyrkulacją co 173,31 doby i filarami spinającymi obie misy.',
  },
  upperCompanionEpitrochoid: {
    technicalNamePl:
      'Roczna epitrochoida Merkurego (trzy pętle ruchu wstecznego co około 120°) i rozeta Wenus wokół Słońca w górnym torusie',
    descriptionPl:
      'Przestrzenny ślad roczny (±182,625 doby) planet wewnętrznych krążących wokół wędrującego Słońca w górnej komorze turkusowego torusa o promieniu głównym 4,25 jednostki.',
  },
} as const;
