/**
 * Wspólny, zweryfikowany numerycznie silnik optyki atmosferycznej Ziemi podczas zaćmień Księżyca
 * oraz obserwacji tarczy Słońca z powierzchni Ziemi.
 *
 * Wszystkie kąty ugięcia ślizgowego, rozszczepienia barwnego i odległości ogniskowania pochodzą
 * z bezpośredniego całkowania sferycznego niezmiennika refrakcyjnego Bouguera na siedmiowarstwowym
 * profilu atmosfery wzorcowej (15°C przy poziomie morza, ciśnienie 1013,25 hPa, spadek temperatury
 * -6,5 K/km w troposferze, inwersja ozonowa w stratosferze i minimum w mezopauzie) sprzężonym
 * z dyspersyjnym równaniem Ciddora dla zakresu widzialnego 400–700 nm.
 *
 * Moduł zasila jednocześnie trójwymiarową scenę w dziale Model NASA oraz interaktywne schematy 2D
 * w zakładce Logika, eliminując jakąkolwiek rozbieżność kątów, ognisk i łat katalogowych.
 */

export type TrybLatyCieniaZiemi = 'CZYSTA_0KM' | 'DANJON_75KM' | 'HERALD_86_9KM';

export type TrybDroznosciTerminatora = 'CZYSTY_0KM' | 'CHMURY_5KM' | 'WULKAN_12KM';

export interface WierszOptykiWysokosci {
  wysokoscKm: number;
  gestoscKgM3: number;
  przyrostWspolczynnika550: number;
  refrakcjaPojedyncza550Min: number;
  ugiecieDwukrotne650Min: number;
  ugiecieDwukrotne550Min: number;
  ugiecieDwukrotne490Min: number;
  rozszczepienie400Do700Sek: number;
  koniecCzarnegoRdzeniaTysKm: number;
  ogniskoSrodkaSloncaTysKm: number;
  promienNaKsiezycuBrzegKm: number;
}

/** Stałe geometryczne układu Słońce – Ziemia – Księżyc (zgodne z efemerydy.ts) */
export const OPTYKA_R_ZIEMI_EQ_KM = 6378.1366;
export const OPTYKA_R_ZIEMI_45_KM = 6367.449;
export const OPTYKA_R_SLONCA_KM = 695700.0;
export const OPTYKA_R_KSIEZYCA_KM = 1737.151;
export const OPTYKA_D_SLONCE_ZIEMIA_KM = 149597870.7;
export const OPTYKA_D_ZIEMIA_KSIEZYC_KM = 384400.0;

/** Zbieżność geometryczna promieni zewnętrznego brzegu Słońca na krawędzi Ziemi: 15,84 minuty kątowej */
export const ZBIEZNOSC_BRZEGU_SLONCA_MIN = 15.84;
export const TAN_ZBIEZNOSC_BRZEGU_SLONCA =
  (OPTYKA_R_SLONCA_KM - OPTYKA_R_ZIEMI_EQ_KM) / OPTYKA_D_SLONCE_ZIEMIA_KM;
export const TAN_ROZBIEZNOSC_POLCIENIA =
  (OPTYKA_R_SLONCA_KM + OPTYKA_R_ZIEMI_EQ_KM) / OPTYKA_D_SLONCE_ZIEMIA_KM;

/** Kąty dwukrotnego ugięcia przelotowego (2 * R_h) ze ścisłej całki Bouguera (atmosfera wzorcowa 15°C) */
export const UGIECIE_2X_0KM_CZERWIEN_MIN = 65.68; // przy chłodnym horyzoncie morskim 10°C dochodzi do 68,8'
export const UGIECIE_2X_2KM_CZERWIEN_MIN = 54.59;
export const UGIECIE_2X_5KM_CZERWIEN_MIN = 40.90;
export const UGIECIE_2X_10KM_MIEDZ_MIN = 24.60;
export const UGIECIE_2X_12KM_TROPOPAUZA_MIN = 19.79;
export const UGIECIE_2X_15KM_STRATO_MIN = 12.22;
export const UGIECIE_2X_20KM_OZON_MIN = 5.62;
export const UGIECIE_2X_25KM_OZON_SZCZYT_MIN = 2.50;
export const UGIECIE_2X_30KM_OZON_MIN = 1.14;
export const UGIECIE_2X_35KM_OZON_GORA_MIN = 0.52; // 31 sekund kątowych
export const UGIECIE_2X_50KM_STRATOPAUZA_MIN = 0.06; // 3,6 sekundy kątowej

/** Parametry fizyczne warstwy kryształków lodu w mezopauzie (80–87 km) oraz asymetrii zmierzch/świt */
export const MEZOSFERA_LOD_DOL_KM = 80.0;
export const MEZOSFERA_LOD_SRODEK_KM = 83.5;
export const MEZOSFERA_LOD_GORA_KM = 87.0;
export const MEZOSFERA_CIECIWA_STYCZNA_KM = 601.5;
export const MEZOSFERA_WZMOCNIENIE_CHAPMANA = 85.9;
export const HERALD_WEJSCIE_ZMIERZCH_KM = 80.0;
export const HERALD_SREDNIA_SCIANA_KM = 86.9;
export const HERALD_WYJSCIE_SWIT_KM = 90.4;
export const HALO_LODOWE_22_STOPNIE = 21.7;
export const HALO_LODOWE_46_STOPNI = 45.3;

/** Pełna zweryfikowana tablica wysokościowa 0 – 100 km */
export const TABLICA_OPTYKI_WYSOKOSCI: readonly WierszOptykiWysokosci[] = [
  {
    wysokoscKm: 0,
    gestoscKgM3: 1.225,
    przyrostWspolczynnika550: 2.78e-4,
    refrakcjaPojedyncza550Min: 33.03,
    ugiecieDwukrotne650Min: 65.68,
    ugiecieDwukrotne550Min: 66.07,
    ugiecieDwukrotne490Min: 66.43,
    rozszczepienie400Do700Sek: 107.9,
    koniecCzarnegoRdzeniaTysKm: 268.9,
    ogniskoSrodkaSloncaTysKm: 333.8,
    promienNaKsiezycuBrzegKm: -2739,
  },
  {
    wysokoscKm: 2,
    gestoscKgM3: 1.007,
    przyrostWspolczynnika550: 2.28e-4,
    refrakcjaPojedyncza550Min: 27.45,
    ugiecieDwukrotne650Min: 54.59,
    ugiecieDwukrotne550Min: 54.91,
    ugiecieDwukrotne490Min: 55.21,
    rozszczepienie400Do700Sek: 88.5,
    koniecCzarnegoRdzeniaTysKm: 311.4,
    ogniskoSrodkaSloncaTysKm: 401.8,
    promienNaKsiezycuBrzegKm: -1496,
  },
  {
    wysokoscKm: 5,
    gestoscKgM3: 0.736,
    przyrostWspolczynnika550: 1.67e-4,
    refrakcjaPojedyncza550Min: 20.57,
    ugiecieDwukrotne650Min: 40.90,
    ugiecieDwukrotne550Min: 41.13,
    ugiecieDwukrotne490Min: 41.35,
    rozszczepienie400Do700Sek: 65.3,
    koniecCzarnegoRdzeniaTysKm: 386.7,
    ogniskoSrodkaSloncaTysKm: 536.5,
    promienNaKsiezycuBrzegKm: 38,
  },
  {
    wysokoscKm: 10,
    gestoscKgM3: 0.414,
    przyrostWspolczynnika550: 9.38e-5,
    refrakcjaPojedyncza550Min: 12.37,
    ugiecieDwukrotne650Min: 24.60,
    ugiecieDwukrotne550Min: 24.74,
    ugiecieDwukrotne490Min: 24.87,
    rozszczepienie400Do700Sek: 38.5,
    koniecCzarnegoRdzeniaTysKm: 543.0,
    ogniskoSrodkaSloncaTysKm: 892.6,
    promienNaKsiezycuBrzegKm: 1866,
  },
  {
    wysokoscKm: 12,
    gestoscKgM3: 0.312,
    przyrostWspolczynnika550: 7.07e-5,
    refrakcjaPojedyncza550Min: 9.95,
    ugiecieDwukrotne650Min: 19.79,
    ugiecieDwukrotne550Min: 19.90,
    ugiecieDwukrotne490Min: 20.01,
    rozszczepienie400Do700Sek: 30.9,
    koniecCzarnegoRdzeniaTysKm: 616.5,
    ogniskoSrodkaSloncaTysKm: 1109.9,
    promienNaKsiezycuBrzegKm: 2406,
  },
  {
    wysokoscKm: 15,
    gestoscKgM3: 0.195,
    przyrostWspolczynnika550: 4.42e-5,
    refrakcjaPojedyncza550Min: 6.14,
    ugiecieDwukrotne650Min: 12.22,
    ugiecieDwukrotne550Min: 12.28,
    ugiecieDwukrotne490Min: 12.35,
    rozszczepienie400Do700Sek: 18.8,
    koniecCzarnegoRdzeniaTysKm: 783.3,
    ogniskoSrodkaSloncaTysKm: 1799.1,
    promienNaKsiezycuBrzegKm: 3256,
  },
  {
    wysokoscKm: 20,
    gestoscKgM3: 0.0889,
    przyrostWspolczynnika550: 2.02e-5,
    refrakcjaPojedyncza550Min: 2.80,
    ugiecieDwukrotne650Min: 5.56,
    ugiecieDwukrotne550Min: 5.59,
    ugiecieDwukrotne490Min: 5.62,
    rozszczepienie400Do700Sek: 8.5,
    koniecCzarnegoRdzeniaTysKm: 1027.7,
    ogniskoSrodkaSloncaTysKm: 3955.1,
    promienNaKsiezycuBrzegKm: 4005,
  },
  {
    wysokoscKm: 25,
    gestoscKgM3: 0.0401,
    przyrostWspolczynnika550: 9.09e-6,
    refrakcjaPojedyncza550Min: 1.24,
    ugiecieDwukrotne650Min: 2.47,
    ugiecieDwukrotne550Min: 2.49,
    ugiecieDwukrotne490Min: 2.50,
    rozszczepienie400Do700Sek: 3.8,
    koniecCzarnegoRdzeniaTysKm: 1201.9,
    ogniskoSrodkaSloncaTysKm: 8896.1,
    promienNaKsiezycuBrzegKm: 4355,
  },
  {
    wysokoscKm: 30,
    gestoscKgM3: 0.0184,
    przyrostWspolczynnika550: 4.18e-6,
    refrakcjaPojedyncza550Min: 0.57,
    ugiecieDwukrotne650Min: 1.12,
    ugiecieDwukrotne550Min: 1.13,
    ugiecieDwukrotne490Min: 1.14,
    rozszczepienie400Do700Sek: 1.7,
    koniecCzarnegoRdzeniaTysKm: 1298.6,
    ogniskoSrodkaSloncaTysKm: 19601.6,
    promienNaKsiezycuBrzegKm: 4511,
  },
  {
    wysokoscKm: 35,
    gestoscKgM3: 0.00846,
    przyrostWspolczynnika550: 1.92e-6,
    refrakcjaPojedyncza550Min: 0.26,
    ugiecieDwukrotne650Min: 0.51,
    ugiecieDwukrotne550Min: 0.52,
    ugiecieDwukrotne490Min: 0.52,
    rozszczepienie400Do700Sek: 0.8,
    koniecCzarnegoRdzeniaTysKm: 1348.1,
    ogniskoSrodkaSloncaTysKm: 42971.7,
    promienNaKsiezycuBrzegKm: 4585,
  },
  {
    wysokoscKm: 50,
    gestoscKgM3: 0.00103,
    przyrostWspolczynnika550: 2.33e-7,
    refrakcjaPojedyncza550Min: 0.03,
    ugiecieDwukrotne650Min: 0.06,
    ugiecieDwukrotne550Min: 0.06,
    ugiecieDwukrotne490Min: 0.06,
    rozszczepienie400Do700Sek: 0.1,
    koniecCzarnegoRdzeniaTysKm: 1390.1,
    ogniskoSrodkaSloncaTysKm: 395140.9,
    promienNaKsiezycuBrzegKm: 4651,
  },
  {
    wysokoscKm: 75,
    gestoscKgM3: 3.99e-5,
    przyrostWspolczynnika550: 9.05e-9,
    refrakcjaPojedyncza550Min: 0.0,
    ugiecieDwukrotne650Min: 0.0,
    ugiecieDwukrotne550Min: 0.0,
    ugiecieDwukrotne490Min: 0.0,
    rozszczepienie400Do700Sek: 0.0,
    koniecCzarnegoRdzeniaTysKm: 1400.3,
    ogniskoSrodkaSloncaTysKm: Infinity,
    promienNaKsiezycuBrzegKm: 4682,
  },
  {
    wysokoscKm: 86.9,
    gestoscKgM3: 5.91e-6,
    przyrostWspolczynnika550: 1.34e-9,
    refrakcjaPojedyncza550Min: 0.0,
    ugiecieDwukrotne650Min: 0.0,
    ugiecieDwukrotne550Min: 0.0,
    ugiecieDwukrotne490Min: 0.0,
    rozszczepienie400Do700Sek: 0.0,
    koniecCzarnegoRdzeniaTysKm: 1403.0,
    ogniskoSrodkaSloncaTysKm: Infinity,
    promienNaKsiezycuBrzegKm: 4694,
  },
];

export interface SpecyfikacjaDroznosciTerminatora {
  id: TrybDroznosciTerminatora;
  etykietaPrzycisku: string;
  etykietaDanjona: string;
  minWysokoscPrzeswituKm: number;
  maxUgiecieDwukrotneMin: number;
  katZamknieciaRdzeniaMin: number;
  koniecCzarnegoRdzeniaTysKm: number;
  ogniskoSrodkaSloncaTysKm: number;
  opisFizyczny: string;
}

export const PROFILE_DROZNOSCI_TERMINATORA: Record<
  TrybDroznosciTerminatora,
  SpecyfikacjaDroznosciTerminatora
> = {
  CZYSTY_0KM: {
    id: 'CZYSTY_0KM',
    etykietaPrzycisku: '1. Czysty horyzont od 0 km (jasne L=4)',
    etykietaDanjona: 'Skala Danjona L = 3..4 (jasna miedź)',
    minWysokoscPrzeswituKm: 0,
    maxUgiecieDwukrotneMin: UGIECIE_2X_0KM_CZERWIEN_MIN, // 65,7' (w 10°C nad chłodnym morzem do 68,8')
    katZamknieciaRdzeniaMin: UGIECIE_2X_0KM_CZERWIEN_MIN + ZBIEZNOSC_BRZEGU_SLONCA_MIN, // 81,5'
    koniecCzarnegoRdzeniaTysKm: 269, // (w 10°C nad morzem 259 tys. km)
    ogniskoSrodkaSloncaTysKm: 334, // (w 10°C nad morzem 319 tys. km)
    opisFizyczny:
      'Przy bezchmurnym pierścieniu świtu i zmierzchu najniższe promienie (0–2 km, dwukrotne ugięcie 65,7 minuty w atmosferze wzorcowej 15°C oraz do 68,8 minuty nad chłodnym oceanem 10°C; łącznie ze zbieżnością brzegu Słońca 81,5–84,6 minuty) zamykają całkowicie czarny rdzeń cienia już na 269 tys. km (259 tys. km dla 10°C), a środek tarczy Słońca ogniskuje się na 334 tys. km — wyraźnie PRZED Księżycem (384,4 tys. km). Powstaje rozbieżny stożek przecięcia (klepsydra), w którym czerwone światło z całego obwodu Ziemi nakłada się na tarczę Księżyca.',
  },
  CHMURY_5KM: {
    id: 'CHMURY_5KM',
    etykietaPrzycisku: '2. Chmury blokują 0–5 km (typowe L=2)',
    etykietaDanjona: 'Skala Danjona L = 2 (rdzawy środek)',
    minWysokoscPrzeswituKm: 5,
    maxUgiecieDwukrotneMin: UGIECIE_2X_5KM_CZERWIEN_MIN, // 40,9'
    katZamknieciaRdzeniaMin: UGIECIE_2X_5KM_CZERWIEN_MIN + ZBIEZNOSC_BRZEGU_SLONCA_MIN, // 56,7'
    koniecCzarnegoRdzeniaTysKm: 387,
    ogniskoSrodkaSloncaTysKm: 537,
    opisFizyczny:
      'Typowy pas chmur w dolnej troposferze odcina najmocniej zginane światło z warstw 0–5 km. Najniższe promienie przemykające nad chmurami (~5 km) uginają się dwukrotnie już tylko o 40,9 minuty, przez co wierzchołek czarnego stożka odsuwa się na 387 tys. km (niemal dokładnie na orbitę Księżyca!), a ognisko środka Słońca ucieka na 537 tys. km za Księżyc. Stożek przecięcia przed Księżycem zanika.',
  },
  WULKAN_12KM: {
    id: 'WULKAN_12KM',
    etykietaPrzycisku: '3. Chmury wysokie / pył 0–12 km (ciemne L=0)',
    etykietaDanjona: 'Skala Danjona L = 0..1 (czarny środek, np. Pinatubo)',
    minWysokoscPrzeswituKm: 12,
    maxUgiecieDwukrotneMin: UGIECIE_2X_12KM_TROPOPAUZA_MIN, // 19,8'
    katZamknieciaRdzeniaMin: UGIECIE_2X_12KM_TROPOPAUZA_MIN + ZBIEZNOSC_BRZEGU_SLONCA_MIN, // 35,6'
    koniecCzarnegoRdzeniaTysKm: 617,
    ogniskoSrodkaSloncaTysKm: 1110,
    opisFizyczny:
      'Wysokie chmury lodowe lub stratosferyczny pył wulkaniczny blokują światło aż do tropopauzy (~12 km). Wyższe warstwy (>12 km) uginają promienie najwyżej o 19,8 minuty, co wypycha zamknięcie czarnego rdzenia aż na 617 tys. km (a ognisko środka Słońca na 1 110 tys. km) — DALEKO ZA KSIĘŻYC! Przed Księżycem nie tworzy się żaden stożek przecięcia: tuleja na orbicie Księżyca ma w środku czarną dziurę o promieniu ponad 2 400 km.',
  },
};

export interface SpecyfikacjaLatyKatalogowej {
  id: TrybLatyCieniaZiemi;
  etykietaKrotka: string;
  dodatkowaScianaKm: number;
  promienCieniaNaKsiezycuKm: number;
  dlugoscStozkaTysKm: number;
  opisLaty: string;
}

export const PROFILE_LAT_CIENIA_ZIEMI: Record<TrybLatyCieniaZiemi, SpecyfikacjaLatyKatalogowej> = {
  CZYSTA_0KM: {
    id: 'CZYSTA_0KM',
    etykietaKrotka: '1. Czysta bryła Ziemi (0 km łaty → R = 4 607 km)',
    dodatkowaScianaKm: 0,
    promienCieniaNaKsiezycuKm: 4606.9,
    dlugoscStozkaTysKm: 1384.2,
    opisLaty:
      'Surowy geometryczny cień równikowy spłaszczonej Ziemi (6 378,14 km) bez dopisywania czarnej ściany w powietrzu. W testach na 288 zaćmieniach cieniowych z lat 1901–2100 taki czysty cień jest zawsze za mały względem obserwowanych momentów wejścia kraterów w mrok (faza całkowita krótsza średnio o 5,4 minuty, a 20 zaćmień zmienia swój typ).',
  },
  DANJON_75KM: {
    id: 'DANJON_75KM',
    etykietaKrotka: '2. Łata katalogu NASA Danjona 1/85 (+75 km → R = 4 671 km)',
    dodatkowaScianaKm: 74.9,
    promienCieniaNaKsiezycuKm: 4671.3,
    dlugoscStozkaTysKm: 1398.3,
    opisLaty:
      'Oficjalna reguła kanonów NASA (Espenak 2009): zamienia spłaszczoną elipsoidę Ziemi w kulę ze średniego promienia 45° (6 367,45 km) i dokleja do niej całkowicie nieprzezroczysty czarny kołnierz o grubości 1/85 promienia (+74,9 km w mezosferze, gdzie powietrze ma gęstość 30 tysięcy razy mniejszą niż przy gruncie i zero ugięcia światła!).',
  },
  HERALD_86_9KM: {
    id: 'HERALD_86_9KM',
    etykietaKrotka: '3. Ściana mezosferyczna Heralda–Sinnotta (+86,9 km → R = 4 694 km)',
    dodatkowaScianaKm: 86.9,
    promienCieniaNaKsiezycuKm: 4694.0,
    dlugoscStozkaTysKm: 1403.2,
    opisLaty:
      'Współczesna łata katalogowa (Herald i Sinnott 2014, wyznaczona z 22 539 zakryć kraterów): traktuje Ziemię tak, jakby aż do wysokości 86,9 km w niemal pustej mezopauzie (n - 1 = 0,0000000013, zero refrakcji) wisiała czarna, nieprzezroczysta ściana poszerzająca promień cienia o +87 km (+174 km na średnicy). Autorzy zrzucają tę ścianę oraz 10,4 km asymetrii wejście/wyjście na złudzenie kontrastu w oku obserwatora.',
  },
};

export interface PrzekrojTuleiZacmieniaKm {
  odlegloscKm: number;
  rCzarnyRdzenKm: number;
  rStozekPrzecieciaBrzegKm: number;
  rStozekPrzecieciaSrodekKm: number;
  rMiedz10Km: number;
  rStrato20Km: number;
  rTurkusWew30Km: number;
  rTurkusZew35Km: number;
  rCzystyCienZiemiKm: number;
  rCienZLatamiKm: number;
  rPolcienKm: number;
}

function minutyNaTangens(minutyKatowe: number): number {
  return Math.tan(((minutyKatowe / 60.0) * Math.PI) / 180.0);
}

/**
 * Wylicza dokładne promienie (w kilometrach) wszystkich warstw tulei refrakcyjnej,
 * czarnego rdzenia braku światła, rozbieżnego stożka przecięcia oraz czystego i łatango cienia
 * Ziemi w zadanej odległości za Ziemią.
 */
export function obliczPrzekrojTuleiZacmieniaKm(
  odlegloscTysKm: number,
  droznosc: TrybDroznosciTerminatora = 'CZYSTY_0KM',
  lata: TrybLatyCieniaZiemi = 'CZYSTA_0KM'
): PrzekrojTuleiZacmieniaKm {
  const dKm = Math.max(0, odlegloscTysKm * 1000.0);
  const specDroznosc = PROFILE_DROZNOSCI_TERMINATORA[droznosc];
  const specLata = PROFILE_LAT_CIENIA_ZIEMI[lata];

  const rStartMinKm = OPTYKA_R_ZIEMI_EQ_KM + specDroznosc.minWysokoscPrzeswituKm;
  const tanDarkInner = minutyNaTangens(specDroznosc.katZamknieciaRdzeniaMin);
  const tanCenterFocus = minutyNaTangens(specDroznosc.maxUgiecieDwukrotneMin);

  const zDarkApexKm = rStartMinKm / tanDarkInner;
  const zCenterFocusKm = rStartMinKm / tanCenterFocus;

  const rCzarnyRdzenKm = dKm < zDarkApexKm ? rStartMinKm - dKm * tanDarkInner : 0;

  const rCzystyCienZiemiKm = Math.max(
    0,
    OPTYKA_R_ZIEMI_EQ_KM - dKm * TAN_ZBIEZNOSC_BRZEGU_SLONCA
  );

  const rZiemiaZLatamiStartKm =
    lata === 'DANJON_75KM'
      ? OPTYKA_R_ZIEMI_45_KM * (86.0 / 85.0)
      : OPTYKA_R_ZIEMI_EQ_KM + specLata.dodatkowaScianaKm;
  const tanF2Lata = (OPTYKA_R_SLONCA_KM - rZiemiaZLatamiStartKm) / OPTYKA_D_SLONCE_ZIEMIA_KM;
  const rCienZLatamiKm = Math.max(0, rZiemiaZLatamiStartKm - dKm * tanF2Lata);

  const rMiedz10Km = Math.max(
    0,
    OPTYKA_R_ZIEMI_EQ_KM +
      10.0 -
      dKm * minutyNaTangens(UGIECIE_2X_10KM_MIEDZ_MIN + ZBIEZNOSC_BRZEGU_SLONCA_MIN)
  );
  const rStrato20Km = Math.max(
    0,
    OPTYKA_R_ZIEMI_EQ_KM +
      20.0 -
      dKm * minutyNaTangens(UGIECIE_2X_20KM_OZON_MIN + ZBIEZNOSC_BRZEGU_SLONCA_MIN)
  );
  const rTurkusWew30Km = Math.max(
    0,
    OPTYKA_R_ZIEMI_EQ_KM +
      30.0 -
      dKm * minutyNaTangens(UGIECIE_2X_30KM_OZON_MIN + ZBIEZNOSC_BRZEGU_SLONCA_MIN)
  );
  const rTurkusZew35Km = Math.max(
    0,
    OPTYKA_R_ZIEMI_EQ_KM +
      35.0 -
      dKm * minutyNaTangens(UGIECIE_2X_35KM_OZON_GORA_MIN + ZBIEZNOSC_BRZEGU_SLONCA_MIN)
  );

  // Po minięciu wierzchołka czarnego rdzenia promienie z przeciwległej krawędzi Ziemi rozchodzą się w stożek przecięcia
  const rStozekPrzecieciaBrzegKm =
    dKm > zDarkApexKm ? Math.min(rStrato20Km, (dKm - zDarkApexKm) * tanDarkInner) : 0;
  const rStozekPrzecieciaSrodekKm =
    dKm > zCenterFocusKm ? Math.min(rStrato20Km, (dKm - zCenterFocusKm) * tanCenterFocus) : 0;

  const rPolcienKm = OPTYKA_R_ZIEMI_EQ_KM + dKm * TAN_ROZBIEZNOSC_POLCIENIA;

  return {
    odlegloscKm: dKm,
    rCzarnyRdzenKm,
    rStozekPrzecieciaBrzegKm,
    rStozekPrzecieciaSrodekKm,
    rMiedz10Km,
    rStrato20Km,
    rTurkusWew30Km,
    rTurkusZew35Km,
    rCzystyCienZiemiKm,
    rCienZLatamiKm,
    rPolcienKm,
  };
}

export interface WierszTarczySloncaSnella {
  wysokoscDolnegoBrzeguStopnie: number;
  masaPowietrzaBemporada: number;
  refrakcjaMinuty: number;
  refrakcjaStopnie: number;
  pozornaWysokoscTarczyMin: number;
  pozornaSzerokoscTarczyMin: number;
  splaszczeniePionoweProcent: number;
}

/** Zweryfikowany profil pozornej tarczy Słońca (31,98') z całki Bouguera od zenitu do horyzontu */
export const TABLICA_TARCZY_SLONCA_OD_ZENITU: readonly WierszTarczySloncaSnella[] = [
  {
    wysokoscDolnegoBrzeguStopnie: 89.0,
    masaPowietrzaBemporada: 1.0,
    refrakcjaMinuty: 0.02,
    refrakcjaStopnie: 0.0003,
    pozornaWysokoscTarczyMin: 31.97,
    pozornaSzerokoscTarczyMin: 31.98,
    splaszczeniePionoweProcent: 0.03,
  },
  {
    wysokoscDolnegoBrzeguStopnie: 60.0,
    masaPowietrzaBemporada: 1.15,
    refrakcjaMinuty: 0.55,
    refrakcjaStopnie: 0.0092, // ~0,01 stopnia!
    pozornaWysokoscTarczyMin: 31.97,
    pozornaSzerokoscTarczyMin: 31.98,
    splaszczeniePionoweProcent: 0.04,
  },
  {
    wysokoscDolnegoBrzeguStopnie: 45.0,
    masaPowietrzaBemporada: 1.41,
    refrakcjaMinuty: 0.95,
    refrakcjaStopnie: 0.0159,
    pozornaWysokoscTarczyMin: 31.96,
    pozornaSzerokoscTarczyMin: 31.98,
    splaszczeniePionoweProcent: 0.05,
  },
  {
    wysokoscDolnegoBrzeguStopnie: 30.0,
    masaPowietrzaBemporada: 2.0,
    refrakcjaMinuty: 1.65,
    refrakcjaStopnie: 0.0274,
    pozornaWysokoscTarczyMin: 31.95,
    pozornaSzerokoscTarczyMin: 31.98,
    splaszczeniePionoweProcent: 0.11,
  },
  {
    wysokoscDolnegoBrzeguStopnie: 15.0,
    masaPowietrzaBemporada: 3.82,
    refrakcjaMinuty: 3.50,
    refrakcjaStopnie: 0.0584,
    pozornaWysokoscTarczyMin: 31.86,
    pozornaSzerokoscTarczyMin: 31.98,
    splaszczeniePionoweProcent: 0.38,
  },
  {
    wysokoscDolnegoBrzeguStopnie: 5.0,
    masaPowietrzaBemporada: 10.3,
    refrakcjaMinuty: 9.67,
    refrakcjaStopnie: 0.1611,
    pozornaWysokoscTarczyMin: 31.22,
    pozornaSzerokoscTarczyMin: 31.98,
    splaszczeniePionoweProcent: 2.36,
  },
  {
    wysokoscDolnegoBrzeguStopnie: 2.0,
    masaPowietrzaBemporada: 19.8,
    refrakcjaMinuty: 17.79,
    refrakcjaStopnie: 0.2965,
    pozornaWysokoscTarczyMin: 29.93,
    pozornaSzerokoscTarczyMin: 31.98,
    splaszczeniePionoweProcent: 6.42,
  },
  {
    wysokoscDolnegoBrzeguStopnie: 0.5,
    masaPowietrzaBemporada: 31.0,
    refrakcjaMinuty: 27.67,
    refrakcjaStopnie: 0.4611,
    pozornaWysokoscTarczyMin: 28.10,
    pozornaSzerokoscTarczyMin: 31.98,
    splaszczeniePionoweProcent: 12.14,
  },
  {
    wysokoscDolnegoBrzeguStopnie: 0.0,
    masaPowietrzaBemporada: 38.2,
    refrakcjaMinuty: 33.03,
    refrakcjaStopnie: 0.5505,
    pozornaWysokoscTarczyMin: 27.08,
    pozornaSzerokoscTarczyMin: 31.98,
    splaszczeniePionoweProcent: 15.33,
  },
];
