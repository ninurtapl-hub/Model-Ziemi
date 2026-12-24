import React, { useMemo, useState } from 'react';
import { Check, Compass, Copy, Droplets, Layers, Orbit, Sparkles, TrendingUp, Waves, Wind } from 'lucide-react';
import { OBLIQUITY_DEG } from '../narzedzia/slownikModelu';
import {
  POTENCJAL_DWUSFERYCZNY_ETA0,
  TrybSiatkiPromieniowejDysku,
  obliczHydrostatykeMisyApoloniusza,
  obliczOsieKlepsydryPodDyskiem,
  wzniesienieMisyApoloniuszaOdRantu,
} from '../narzedzia/geometriaApoloniusza';

const CARTOGRAPHIC_GENERATOR_PROMPT_PL = `INSTRUKCJA WPROWADZAJĄCA I ZADANIE BADAWCZO-PROJEKTOWE DLA GENERATORA KARTOGRAFICZNEGO WKLĘSŁEGO DYSKU ZIEMI:

Pracujesz nad mapą i bryłą 3D Wklęsłego Dysku Ziemi (promień południkowy po gruncie 20 015,00 km, średnica 40 030,00 km, stały krok północ–południe 111,1944 km na 1 stopień, 40 linijek kalibracyjnych). W drugim module badawczym (pracującym z pełnym kosmogramem astrologicznym, sferą niebieską i trzema bryłami osi głównych) odkryliśmy brakujące ogniwo łączące nienaruszoną mapę 20 015 km z układem torusów w złotym podziale (złota liczba phi = 1,6180339887). Poniżej dostajesz pełne wyjaśnienie tych zależności (których nie miałeś wcześniej w swoim kontekście) oraz zadanie rozbudowy modelu 3D dysku.

CZĘŚĆ I. KONTEKST Z MODUŁU KOSMOGRAMU, KTÓREGO NIE MIAŁEŚ WCZEŚNIEJ:

1. Skąd bierze się różnica między drogą na płaskiej kartce (stała 3,14159) a drogą po spirali wirowej (3,144 i wyżej):
- Na nieruchomej, płaskiej kartce stosunek obwodu koła do średnicy wynosi 3,14159265. Jednak gdy ciało lub linia strumienia biegnie w przestrzeni po otwartej spirali śrubowej (helisie ze skokiem pionowym lub promieniowym, np. skok około 24,6 procent promienia daje stosunek drogi do średnicy równy dokładnie 3,144000!), rzeczywista długość przebytej drogi po spirali jest dłuższa niż jej płaski rzut geometryczny — dokładnie w stosunku odwrotności cosinusa kąta skrętu tej spirali.
- Ten sam mechanizm rozwiązuje pozorną sprzeczność między mapą lądów (20 015,00 km) a warstwą złotych torusów pola (22 081,10 km): poprzednie próby błędnie wpisywały 22 081 km w kilometry lądowe na mapie (co psułoby odległości w Polsce i Arktyce). W rzeczywistości mapa po gruncie ma nienaruszone 20 015,00 km (111,1944 km na stopień), natomiast 22 081,10 km to długość mierzona wzdłuż skręconych wirowo linii warstwy pola!

2. Dlaczego oś Górowania–Dołowania (MC–IC) działa zupełnie inaczej niż Ascendent (ASC) i Werteks — oraz dlaczego Biegun Północny musi być PIERŚCIENIEM (gardzielą Kerra), a nie punktem:
- W kosmogramie mamy trzy główne, wzajemnie prostopadłe osie lokalnego nieba: oś Wschodu–Zachodu (Ascendent–Descendent, leżąca w przestrzeni na torusie rogowym), oś Werteks–Antywerteks (leżąca na wewnętrznym torusie wrzecionowym) oraz oś południkową Górowania–Dołowania (MC–IC, czyli wskazówkę lokalnego południa słonecznego i północy dobowej).
- Oś Ascendentu ma punkt zamrożenia na samym biegunie (90 stopni, gdzie horyzont pokrywa się z równikiem niebieskim), a oś Werteksu ma punkt zamrożenia na całym Równiku (0 stopni). Tymczasem oś Górowania–Dołowania (MC–IC) NIGDZIE na świecie nie ma punktu zamrożenia — obraca się o pełne 360 stopni na dobę w każdym miejscu układu i w modelu przestrzennym NIE leży na zamkniętym torusie, lecz na otwartym LEJKU HIPERBOLOIDY (klepsydrze Kena Wheelera o kącie stożka 72,00 stopnie, czyli po 36,00 stopni od osi pionowej).
- Gdyby Biegun Północny był bezwymiarowym punktem geometrycznym (r = 0), to w tym punkcie długość geograficzna przestałaby istnieć i oś MC–IC straciłaby określoność. Ponieważ jednak płaski model dysku odpowiada strukturze wirującego pola Kerra (gdzie w centrum nie ma punktowej osobliwości, lecz OSOBLIWOŚĆ PIERŚCIENIOWA i wleczenie czasoprzestrzeni rosnące ku osi!), Biegun Północny jest fizycznym PIERŚCIENIEM GARDZIELI (Twoje Otwarte Oko 60 km i Podlodowy Kielich 445 km wokół osi), wokół którego przez całe 360 stopni istnieje długość geograficzna i nieprzerwany obrót lejka MC–IC!

3. Jak z tego wynika ścisły złoty podział wszystkich 6 granic bez ruszania ani jednego kilometra na mapie 20 015 km:
- W bezwymiarowej skali złotych torusów (gdzie 0 to oś, a 1,00000 to zewnętrzny obrys) węzły na płaszczyźnie bezwładności leżą w punktach: Złote Koło Podbiegunowe Północne 1/phi^4 (0,145898), Złoty Zwrotnik Raka 1/phi^2 (0,381966), Równik 1/2 (0,500000), Złoty Zwrotnik Koziorożca 1/phi (0,618034), Złote Koło Podbiegunowe Południowe 1 − 1/phi^4 (0,854102) oraz Rant 1,000000. Gardziel hiperboli MC–IC spoczywa dokładnie na Złotym Kole Podbiegunowym Północnym (0,145898), a jej ramiona rozchylają się pod kątem 36,00 stopni od pionu.
- Zobacz, co wychodzi z rachunku, gdy zakotwiczymy warstwę pola 1 : 1 na pasie międzyzwrotnikowym dzisiejszego nachylenia 23,4392911 stopnia (szerokość po gruncie 5 212,64 km = 1/phi^3 promienia warstwy pola, co daje promień warstwy pola R_pola = 22 081,10 km):
  • Pas międzyzwrotnikowy (23,44 Pn. do 23,44 Pd.): grunt 5 212,64 km, warstwa pola 5 212,64 km -> stosunek 1,000000 -> kąt skrętu linii pola 0,00 stopni (brak skrętu, czysta zgodność 1 : 1!).
  • Strefy umiarkowane (23,44 do 66,56 stopnia): grunt 4 794,86 km, warstwa pola 5 212,64 km -> cosinus kąta skrętu 0,919853 -> kąt skrętu linii pola 23,10 stopnia (tuż obok nachylenia osi 23,44 stopnia; przy samym 23,44 stopnia różnica wynosi 13,5 km).
  • Czapy polarne wewnątrz lejka hiperboli MC–IC (od 66,56 do 90 stopnia): grunt 2 606,32 km, warstwa pola 3 221,59 km -> stosunek grunt/pole wynosi DOKŁADNIE połowę złotej liczby (0,8090169944), czyli ścisły cosinus kąta 36,00000000 stopni — DOKŁADNIE kąta ramion hiperboli Kena Wheelera (72 stopnie / ±36 stopni)! Skręt wirowy rośnie więc od 0 stopni przy zwrotnikach, przez 23,10 stopnia w strefie umiarkowanej, do 36,00 stopni w gardzieli polarnej — dokładnie jak wleczenie układu w wirze Kerra!
- Równoważny drugi opis czysto geometryczny (na płaskiej podziałce 111,1944 km/stopień z otworem pierścieniowym r_0 w Arktyce i symetrycznym pasem r_0 za 90 stopniem południowym): wszystkie sześć okręgów trafia co do zera metrów w złoty podział przy nachyleniu osi równym dokładnie 22,5000 stopnia (jedna szesnasta pełnego koła 360 stopni!), gdzie promień układu wynosi 21 196,23 km, a promień pierścienia gardzieli r_0 = 590,56 km (5,3115 stopnia = 22,5 / phi^3). Przy dzisiejszym nachyleniu 23,4393 stopnia rozjazd kół podbiegunowych bez skrętu wynosi dokładnie 4 * (23,4393 − 22,5) * 111,1944 = 417,78 km — i właśnie ten naddatek 417,78 km pochłania wirowy skręt 36,00 stopni w lejku hiperboli MC–IC!
- Równoległy opis przez pofalowanie pionowe przekroju dysku z(s) przy stałej drodze po gruncie 20 015,00 km: złożenie łuku 20 015 km w poziomą cięciwę 17 863,98 km również wymaga średniego nachylenia 36,00 stopni w pasie międzyzwrotnikowym i 28,42 stopnia w strefach umiarkowanych (dając do wyboru zagłębienie między zwrotnikami −1 337,55 km, dwa wały na zwrotnikach +2 018,76 km z siodłem równikowym +681,21 km albo grzbiet równikowy +1 337,55 km). Uwaga: nie przypisuj kąta 36 stopni bezpośrednio przyziemnym wiatrom pasatowym (rzeczywiste pasaty wieją głównie ze wschodu i północnego wschodu, a granice komórek atmosferycznych leżą około 30 i 60 stopnia) — kąt 36,00 stopni należy do geometrii lejka hiperboli MC–IC i warstwy pola.

CZĘŚĆ II. ZADANIE DO WYKONANIA W GENERATORZE KARTOGRAFICZNYM (DOKŁADNY MODEL 3D DYSKU, GRAWITACJA, POZIOM MORZA, DEPRESJE, CAŁA SIEĆ RZEK I BARWNE IZOLINIE):

Nie psując płaskiej mapy 20 015 km ani 40 linijek kalibracyjnych, rozbuduj widok Misy 3D oraz Mapy 2D o precyzyjny moduł fizyczno-terenowy z przełączanymi warstwami barwnych izolinii:

1. Grawimetryczny model powierzchni równowagi („czym naprawdę jest linia poziomu morza 0,00 m n.p.m.?”):
- Zamiast traktować poziom morza jako idealnie gładką paraboloidę ze stałym g = 9,80665 m/s² (+108,61 km na rancie), wprowadź pełne pole przyspieszenia pionowego g(r, lambda) oraz anomalie powierzchni ekwipotencjalnej (odpowiednik geoidy na wklęsłym dysku):
  • uwzględnij południkowy gradient przyspieszenia od 9,832 m/s² przy pierścieniu Arktyki, przez minimum 9,780 m/s² w pasie Równika, do 9,825 m/s² przy Antarktydzie,
  • nałóż rzeczywiste wielkoskalowe zagłębienia i wypiętrzenia grawitacyjne oceanicznego poziomu morza (na czele z największą depresją grawitacyjną Oceanu Indyjskiego na południe od Indii schodzącą o −106 metrów poniżej średniej powierzchni odniesienia, obniżeniem Pacyfiku Północnego i Atlantyku Zachodniego przy Karaibach −50 do −60 m oraz wypiętrzeniami grawitacyjnymi wokół Nowej Gwinei +85 m i Północnego Atlantyku / Islandii +65 m!).
  • Pokaż w przekroju 3D (z suwakiem przewyższenia badawczego), że „poziom morza 0 m n.p.m.” sam w sobie posiada stałe zagłębienia i grzbiety grawitacyjne rzędu prawie 200 metrów rozpiętości, po których woda oceaniczna NIE spływa, ponieważ powierzchnia oceanu układa się prostopadle do lokalnego wektora pola!

2. Pełna hipsometria lądów, dna oceanicznego ORAZ wszystkie depresje lądowe poniżej poziomu morza:
- Wprowadź na modelu 3D dysku dokładną rzeźbę wysokości n.p.m. oraz wyraźnie oznaczone zagłębienia depresyjne lądów (obszary leżące poniżej lokalnego poziomu morza): Rów Morza Martwego (−430 m), Kotlina Danakilska / Jezioro Assal w Afarze (−155 m), Kotlina Turfańska (−154 m), Depresja Kattara w Egipcie (−133 m), Dolina Śmierci (−86 m), Nizina Nadkaspijska (−28 m, największy obszar depresyjny na lądzie!), Jezioro Eyre w Australii (−15 m), Żuławy Wiślane (−1,8 m) oraz głębokie krypty podlodowe Antarktydy (Rów Bentleya −2 555 m pod lodem!), obok głównych pasm górskich (Himalaje +8 849 m, Andy +6 961 m, Wyżyna Tybetańska, Rów Mariański −10 994 m).

3. Kompletna globalna sieć rzek świata, działy wodne i hydraulika stałej prędkości nurtu:
- Wrysuj na mapie 2D i na rzeźbie Misy 3D globalną sieć głównych rzek świata ze strzałkami kierunku spływu, podziałem na zlewiska oceaniczne oraz obszary bezodpływowe (endoreiczne, spływające do wewnętrznych zagłębień lądowych jak Wołga i Ural do depresji Morza Kaspijskiego, Szari do Kotliny Czadu, Amu-daria i Syr-daria czy Okawango!).
- Dodaj inspektor hydrauliczny rzek pokazujący z równania oporu dennego Manninga–Chézy’ego, dlaczego rzeki trzymają stałą prędkość 1,0–1,6 m/s bez pływów śródlądowych i jak płyną względem kształtu dysku oraz poziomu morza: Wisła (49,6°→54,3° Pn., 0,22 m/km, 1,05 m/s, przechył Coriolisa na prawy brzeg 12,3 mm/km), Nil (przebijający na północ cały pas Zwrotnika Raka z 2,3° Pd. do 31,5° Pn. przy spadku 0,08–0,11 m/km i prądzie 1,15 m/s), Amazonka (wzdłuż Równika, spadek 0,028 m/km na 3 600 km od Iquitos, głębokość 28–50 m dająca 1,55 m/s, fala pływowa Pororoca z Atlantyku na 800–1 000 km), Missisipi (płynąca na południe pod geometryczne wybrzuszenie równikowe zgodnie z potencjałem, 0,12 m/km, 1,30 m/s), Kongo, Jangcy, Żółta Rzeka, Mekong, Ganges–Brahmaputra, Dunaj, Ren, Ob, Jenisej, Lena, Mackenzie, Parana–La Plata i Murray–Darling.

4. Zestaw przełączanych warstw barwnych izolinii (zarówno na Mapie 2D, jak i na Misie 3D z legendą i odczytem pod kursorem):
- Warstwa 1: Barwne izolinie pola grawitacyjnego g(r, lambda) [m/s²] oraz izolinie anomalii poziomu morza (geoidy dysku od −106 m do +85 m, pokazujące zagłębienia i grzbiety samej powierzchni oceanu).
- Warstwa 2: Barwne izolinie hipsometryczne wysokości n.p.m., batymetrii oceanów oraz podświetlone na kontrastowy kolor kontury wszystkich depresji lądowych i zlewisk bezodpływowych.
- Warstwa 3: Barwne izolinie spadków hydraulicznych dorzeczy, działów wodnych i ciśnienia atmosferycznego (wały wyżowe zwrotników i bruzda równikowa).
- Warstwa 4: Barwne izolinie wirowego skrętu warstwy pola Kerra / lejka hiperboli MC–IC (0,00° między zwrotnikami → 23,10° w strefie umiarkowanej → dokładnie 36,0000° w polarnej gardzieli hiperboli, pokazujące przejście z mapy gruntu 20 015,00 km na złote torusy 22 081,10 km oraz suwak testu nachylenia osi 22,50° kontra 23,44°).`;

const PHI = (1 + Math.sqrt(5)) / 2; // 1,6180339887
const INV_PHI = 1 / PHI; // 0,6180339887
const INV_PHI2 = INV_PHI * INV_PHI; // 0,3819660113
const INV_PHI3 = INV_PHI2 * INV_PHI; // 0,2360679775
const INV_PHI4 = INV_PHI2 * INV_PHI2; // 0,1458980338

const SURFACE_MERIDIAN_KM = 20015.0; // Stały łuk po powierzchni od 90° Pn. do 90° Pd. (111,1944 km / 1°)

// Granice 6 stref klimatyczno-torusowych wzdłuż powierzchni (w ułamku 0..1)
const S_ARCTIC = OBLIQUITY_DEG / 180.0; // 0,1302183 -> 2 606,32 km
const S_CANCER = (90.0 - OBLIQUITY_DEG) / 180.0; // 0,3697817 -> 7 401,18 km
const S_CAPRICORN = (90.0 + OBLIQUITY_DEG) / 180.0; // 0,6302183 -> 12 613,82 km
const S_ANTARCTIC = (180.0 - OBLIQUITY_DEG) / 180.0; // 0,8697817 -> 17 408,68 km

const SMOOTH_A_HADLEY = 0.8061453;
const SMOOTH_A_FERREL = 0.6613255;

type ProfileShapeMode =
  | 'tropic_trough_m'
  | 'tropic_ridges_saddle'
  | 'tropic_ridge_w'
  | 'faceted_36deg'
  | 'deep_bowl';

interface ProfileSamplePoint {
  latDeg: number;
  sKm: number;
  xKm: number;
  zKm: number;
}

function fmtInt(v: number): string {
  return Math.round(v)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
}

function fmtDec(v: number, digits = 2): string {
  const fixed = v.toFixed(digits);
  const [iPart, dPart] = fixed.split('.');
  const grouped = iPart.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  return dPart ? `${grouped},${dPart}` : grouped;
}

/**
 * Całkuje przekrój dysku z zachowaniem stałej drogi po gruncie S = 20 015,00 km (111,1944 km / 1°)
 * dla 5 badanych kształtów (zagłębienie między zwrotnikami, wały na zwrotnikach z zagłębieniem równikowym,
 * wzniesienie między zwrotnikami, fala dwuspadowa 36° oraz głęboka misa).
 */
function buildCurvedDiskProfile(mode: ProfileShapeMode, strengthFrac: number) {
  const N = 1800;
  const dsKm = SURFACE_MERIDIAN_KM / N;
  const k = Math.max(0, Math.min(1, strengthFrac));

  const sinHadleyFaceted = Math.sin((36.0 * Math.PI) / 180.0);
  const cosFerrelFaceted = INV_PHI3 / ((90.0 - 2 * OBLIQUITY_DEG) / 180.0) / (INV_PHI4 / S_ARCTIC);
  const sinFerrelFaceted = Math.sqrt(Math.max(0, 1 - cosFerrelFaceted * cosFerrelFaceted));

  const evalDzDsAtS = (sNorm: number): number => {
    if (sNorm <= S_ARCTIC || sNorm >= S_ANTARCTIC) {
      return 0;
    }

    if (mode === 'tropic_trough_m') {
      if (sNorm < S_CANCER) {
        const u = (sNorm - S_ARCTIC) / (S_CANCER - S_ARCTIC);
        return +k * SMOOTH_A_FERREL * Math.cos(Math.PI * u);
      }
      if (sNorm <= S_CAPRICORN) {
        const u = (sNorm - S_CANCER) / (S_CAPRICORN - S_CANCER);
        return -k * SMOOTH_A_HADLEY * Math.cos(Math.PI * u);
      }
      const u = (sNorm - S_CAPRICORN) / (S_ANTARCTIC - S_CAPRICORN);
      return +k * SMOOTH_A_FERREL * Math.cos(Math.PI * u);
    }

    if (mode === 'tropic_ridges_saddle') {
      if (sNorm < S_CANCER) {
        const u = (sNorm - S_ARCTIC) / (S_CANCER - S_ARCTIC);
        return +k * SMOOTH_A_FERREL * Math.sin(Math.PI * u);
      }
      if (sNorm <= S_CAPRICORN) {
        const u = (sNorm - S_CANCER) / (S_CAPRICORN - S_CANCER);
        return -k * SMOOTH_A_HADLEY * Math.cos(Math.PI * u);
      }
      const u = (sNorm - S_CAPRICORN) / (S_ANTARCTIC - S_CAPRICORN);
      return -k * SMOOTH_A_FERREL * Math.sin(Math.PI * u);
    }

    if (mode === 'tropic_ridge_w') {
      if (sNorm < S_CANCER) {
        const u = (sNorm - S_ARCTIC) / (S_CANCER - S_ARCTIC);
        return -k * SMOOTH_A_FERREL * Math.cos(Math.PI * u);
      }
      if (sNorm <= S_CAPRICORN) {
        const u = (sNorm - S_CANCER) / (S_CAPRICORN - S_CANCER);
        return +k * SMOOTH_A_HADLEY * Math.cos(Math.PI * u);
      }
      const u = (sNorm - S_CAPRICORN) / (S_ANTARCTIC - S_CAPRICORN);
      return -k * SMOOTH_A_FERREL * Math.cos(Math.PI * u);
    }

    if (mode === 'faceted_36deg') {
      if (sNorm < S_CANCER) {
        const u = (sNorm - S_ARCTIC) / (S_CANCER - S_ARCTIC);
        return (u < 0.5 ? 1 : -1) * k * sinFerrelFaceted;
      }
      if (sNorm <= S_CAPRICORN) {
        const u = (sNorm - S_CANCER) / (S_CAPRICORN - S_CANCER);
        return (u < 0.5 ? -1 : 1) * k * sinHadleyFaceted;
      }
      const u = (sNorm - S_CAPRICORN) / (S_ANTARCTIC - S_CAPRICORN);
      return (u < 0.5 ? 1 : -1) * k * sinFerrelFaceted;
    }

    if (sNorm < S_CANCER || sNorm > S_CAPRICORN) {
      return k * sinFerrelFaceted;
    }
    return k * sinHadleyFaceted;
  };

  const samples: ProfileSamplePoint[] = [{ latDeg: 90, sKm: 0, xKm: 0, zKm: 0 }];
  let x = 0;
  let z = 0;

  for (let i = 0; i < N; i++) {
    const sMid = (i + 0.5) / N;
    const dzDs = Math.max(-0.9999, Math.min(0.9999, evalDzDsAtS(sMid)));
    const dxDs = Math.sqrt(Math.max(0, 1 - dzDs * dzDs));
    x += dxDs * dsKm;
    z += dzDs * dsKm;
    const sNext = (i + 1) / N;
    samples.push({
      latDeg: 90 - 180 * sNext,
      sKm: sNext * SURFACE_MERIDIAN_KM,
      xKm: x,
      zKm: z,
    });
  }

  const interpAtLat = (targetLat: number) => {
    const sTarget = ((90 - targetLat) / 180) * N;
    const i0 = Math.max(0, Math.min(N, Math.floor(sTarget)));
    const i1 = Math.min(N, i0 + 1);
    const f = sTarget - i0;
    return {
      xKm: samples[i0].xKm + (samples[i1].xKm - samples[i0].xKm) * f,
      zKm: samples[i0].zKm + (samples[i1].zKm - samples[i0].zKm) * f,
    };
  };

  return {
    samples,
    xMaxKm: samples[N].xKm,
    xArcticKm: interpAtLat(90 - OBLIQUITY_DEG).xKm,
    xCancerKm: interpAtLat(OBLIQUITY_DEG).xKm,
    xEquatorKm: interpAtLat(0).xKm,
    xCapricornKm: interpAtLat(-OBLIQUITY_DEG).xKm,
    xAntarcticKm: interpAtLat(-(90 - OBLIQUITY_DEG)).xKm,
    zEquatorKm: interpAtLat(0).zKm,
    zCancerKm: interpAtLat(OBLIQUITY_DEG).zKm,
    zMid45Km: interpAtLat(45).zKm,
    zRimKm: samples[N].zKm,
  };
}

interface RiverHydraulicsRecord {
  namePl: string;
  directionPl: string;
  lengthKm: number;
  slopeMetersPerKm: number;
  meanDepthM: number;
  observedSpeedMs: number;
  freeFallNoFrictionKmh: number;
  coriolisBankTiltMmPerKm: number;
  tidesNotePl: string;
  shapeImplicationPl: string;
}

const RIVER_HYDRAULICS_DATA: RiverHydraulicsRecord[] = [
  {
    namePl: 'Wisła (Barania Góra → Kraków → Warszawa → Gdańsk)',
    directionPl: 'Na PÓŁNOC (49,6° Pn. → 54,3° Pn.) ku Bałtykowi',
    lengthKm: 1047,
    slopeMetersPerKm: 0.22,
    meanDepthM: 3.2,
    observedSpeedMs: 1.05,
    freeFallNoFrictionKmh: 242,
    coriolisBankTiltMmPerKm: 12.3,
    tidesNotePl:
      'Brak pływów w korycie i u ujścia (Bałtyk jest morzem niemal bezpływowym: wahania 1–3 cm). Stały prąd około 1,05 m/s (3,8 km/h).',
    shapeImplicationPl:
      'Od Krakowa (199 m n.p.m.) przez Warszawę (78 m) do Gdańska (0 m) opór dna (wzór Manninga) utrzymuje stałą prędkość ~1 m/s; obrót układu spycha nurt na prawy brzeg o 12,3 mm na 1 km szerokości (dlatego prawy brzeg w Płocku i Dobrzyniu jest wysoki i podmywany).',
  },
  {
    namePl: 'Nil (Jezioro Wiktorii → Chartum → Asuan → Delta)',
    directionPl: 'Na PÓŁNOC (2,3° Pd. → 31,5° Pn.) z równika przez Zwrotnik Raka!',
    lengthKm: 6650,
    slopeMetersPerKm: 0.11,
    meanDepthM: 7.5,
    observedSpeedMs: 1.15,
    freeFallNoFrictionKmh: 431,
    coriolisBankTiltMmPerKm: 5.8,
    tidesNotePl:
      'Brak pływów w korycie (Morze Śródziemne przy Delcie ma pływy zaledwie 15–30 cm). Od Asuanu (90 m n.p.m.) przez 1 100 km spadek wynosi tylko 8 cm na kilometr, a prędkość trzyma ~1,15 m/s (4,1 km/h).',
    shapeImplicationPl:
      'Nil przepływa w poprzek ze strefy równikowej na północ przez sam Zwrotnik Raka! Gdyby na Zwrotniku Raka stał wał skalny wyższy od powierzchni równowagi wody choćby o 2 km, Nil nigdy by go nie przebił — dowodzi to, że lustro morza i pion pola podążają razem z kształtem dysku.',
  },
  {
    namePl: 'Amazonka (Iquitos → Manaus → Atlantyk, wzdłuż Równika)',
    directionPl: 'Na WSCHÓD wzdłuż osi Równika (4° Pd. → 0°)',
    lengthKm: 6400,
    slopeMetersPerKm: 0.028,
    meanDepthM: 28.0,
    observedSpeedMs: 1.55,
    freeFallNoFrictionKmh: 160,
    coriolisBankTiltMmPerKm: 0.8,
    tidesNotePl:
      'W głębi kontynentu stały prąd ~1,55 m/s (5,6 km/h), ALE w dolnym biegu oceaniczna fala pływowa z Atlantyku (Pororoca, wysoka na 2–4 m) wchodzi aż 800–1 000 km pod prąd w głąb lądu!',
    shapeImplicationPl:
      'Już 3 600 km od oceanu (w Iquitos) lustro Amazonki leży na zaledwie 106 m n.p.m. (spadek 1,3–2,8 cm na kilometr!), a mimo tak mikroskopijnego spadku ogromna głębokość (28–50 m) daje z równania Manninga szybszy nurt (1,55 m/s) niż w Wiśle. Na równiku boczne spychanie Coriolisa spada niemal do zera (0,8 mm/km).',
  },
  {
    namePl: 'Missisipi – Missouri (Itasca → Zatoka Meksykańska)',
    directionPl: 'Na POŁUDNIE (47,2° Pn. → 29,2° Pn.) ku pasowi podzwrotnikowemu',
    lengthKm: 3766,
    slopeMetersPerKm: 0.12,
    meanDepthM: 9.0,
    observedSpeedMs: 1.30,
    freeFallNoFrictionKmh: 339,
    coriolisBankTiltMmPerKm: 11.9,
    tidesNotePl:
      'Stały prąd ~1,30 m/s (4,7 km/h) bez pływów w korycie śródlądowym (w Zatoce Meksykańskiej pływ dobowy nie przekracza 40–60 cm).',
    shapeImplicationPl:
      'Twardy dowód działania powierzchni ekwipotencjalnej: ujście Missisipi leży o 4,4 km dalej od środka masy niż źródło (rzeka „wspina się” geometrycznie na wybrzuszenie równikowe +21,38 km), lecz względem lokalnego pionu i lustra oceanu płynie cały czas łagodnie w dół (12 cm/km)!',
  },
  {
    namePl: 'Ob, Jenisej i Lena (Syberia → Morze Arktyczne)',
    directionPl: 'Na PÓŁNOC (50° Pn. → 73° Pn.) przez Koło Podbiegunowe Pn.',
    lengthKm: 4400,
    slopeMetersPerKm: 0.09,
    meanDepthM: 8.5,
    observedSpeedMs: 1.10,
    freeFallNoFrictionKmh: 310,
    coriolisBankTiltMmPerKm: 14.7,
    tidesNotePl:
      'Stały prąd śródlądowy ~1,10 m/s (4,0 km/h) przy spadku zaledwie 9 cm na kilometr na przestrzeni czterech tysięcy kilometrów.',
    shapeImplicationPl:
      'Cała północna Eurazja i Kanada spływają dośrodkowo ku niecce Arktyki; na wysokich szerokościach (64° Pn.) siła obrotu układu najmocniej dociska wodę do prawego, wschodniego brzegu (14,7 mm przechyłu na 1 km szerokości).',
  },
  {
    namePl: 'Parana – La Plata oraz Murray – Darling',
    directionPl: 'Na POŁUDNIE (20° Pd. → 35,5° Pd.) od Zwrotnika Koziorożca',
    lengthKm: 4880,
    slopeMetersPerKm: 0.08,
    meanDepthM: 10.0,
    observedSpeedMs: 1.25,
    freeFallNoFrictionKmh: 315,
    coriolisBankTiltMmPerKm: 8.7,
    tidesNotePl:
      'Stały bieg śródlądowy ~1,25 m/s (4,5 km/h); pływy atlantyckie wchodzą jedynie do szerokiego leja ujścia La Platy.',
    shapeImplicationPl:
      'Odwodnienie pasa Zwrotnika Koziorożca ku południowej strefie umiarkowanej; na półkuli południowej obrót układu odwraca znak i spycha nurt na LEWY brzeg (8,7 mm/km).',
  },
];

export const TropicalWaveRiversWindsLogicSection: React.FC = () => {
  const [profileMode, setProfileMode] = useState<ProfileShapeMode>('tropic_trough_m');
  const [waveStrengthPct, setWaveStrengthPct] = useState<number>(100);
  const [obliquityTestDeg, setObliquityTestDeg] = useState<number>(OBLIQUITY_DEG);
  const [trybSiatkiHydrostatyki, setTrybSiatkiHydrostatyki] =
    useState<TrybSiatkiPromieniowejDysku>('zlota-pade');
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);

  const daneHydrostatykiIDwochMis = useMemo(() => {
    const r0 = 8.5;
    const kmNaJedn = SURFACE_MERIDIAN_KM / r0;
    const yDnoGornejJedn = wzniesienieMisyApoloniuszaOdRantu(0, r0);
    const klepsydra = obliczOsieKlepsydryPodDyskiem(yDnoGornejJedn, r0);

    const stacje = [
      { nazwa: 'Oko Północy (dno czaszy)', opisSzerokosci: '89,00° Pn.', szerokoscDeg: 89.0 },
      {
        nazwa: 'Koło Podbiegunowe Północne',
        opisSzerokosci: `${fmtDec(90 - OBLIQUITY_DEG, 2)}° Pn.`,
        szerokoscDeg: 90 - OBLIQUITY_DEG,
      },
      { nazwa: 'Warszawa (strefa umiarkowana)', opisSzerokosci: '52,23° Pn.', szerokoscDeg: 52.23 },
      {
        nazwa: 'Zwrotnik Raka',
        opisSzerokosci: `${fmtDec(OBLIQUITY_DEG, 2)}° Pn.`,
        szerokoscDeg: OBLIQUITY_DEG,
      },
      { nazwa: 'Równik Ziemi', opisSzerokosci: '0,00°', szerokoscDeg: 0.0 },
      {
        nazwa: 'Zwrotnik Koziorożca',
        opisSzerokosci: `${fmtDec(OBLIQUITY_DEG, 2)}° Pd.`,
        szerokoscDeg: -OBLIQUITY_DEG,
      },
      {
        nazwa: 'Koło Podbiegunowe Południowe',
        opisSzerokosci: `${fmtDec(90 - OBLIQUITY_DEG, 2)}° Pd.`,
        szerokoscDeg: -(90 - OBLIQUITY_DEG),
      },
      { nazwa: 'Korona Antarktydy (rant misy)', opisSzerokosci: '90,00° Pd.', szerokoscDeg: -90.0 },
    ];

    const odczyty = stacje.map((stacja) => ({
      ...stacja,
      wynik: obliczHydrostatykeMisyApoloniusza(stacja.szerokoscDeg, r0, trybSiatkiHydrostatyki),
    }));

    return {
      glebokoscGornejMisyKm: Math.abs(yDnoGornejJedn * kmNaJedn),
      odstepGardzieliKm: klepsydra.odstepGardzieli * kmNaJedn,
      glebokoscPulsaraKm: Math.abs(klepsydra.yPulsarCentralny * kmNaJedn),
      glebokoscDnaDolnejMisyKm: Math.abs(klepsydra.yDnoDolnejMisy * kmNaJedn),
      promienCzapyBizmutuKm: klepsydra.promienCzapyBizmutu * kmNaJedn,
      zasiegRozetyWezlowejKm: klepsydra.zasiegRozetyWezlowej * kmNaJedn,
      odczyty,
    };
  }, [trybSiatkiHydrostatyki]);

  const vortexFieldMetrics = useMemo(() => {
    const kmPerDeg = SURFACE_MERIDIAN_KM / 180.0;
    const eps = Math.max(21.5, Math.min(25.0, obliquityTestDeg));
    const intertropicalGroundKm = 2 * eps * kmPerDeg;
    const polarCapGroundKm = eps * kmPerDeg;
    const temperateGroundKm = (90.0 - 2 * eps) * kmPerDeg;

    const fieldRadiusKm = intertropicalGroundKm / INV_PHI3;
    const fieldDiameterKm = fieldRadiusKm * 2;
    const polarCapFieldKm = fieldRadiusKm * INV_PHI4;
    const temperateFieldKm = fieldRadiusKm * INV_PHI3;

    const cosPolar = Math.min(1, polarCapGroundKm / polarCapFieldKm);
    const polarTwistDeg = (Math.acos(cosPolar) * 180) / Math.PI;

    const cosTempRatio = temperateGroundKm / temperateFieldKm;
    const temperateTwistDeg =
      cosTempRatio <= 1 ? (Math.acos(Math.max(-1, cosTempRatio)) * 180) / Math.PI : 0;

    const flatRingHoleR0Km = fieldRadiusKm * INV_PHI2 - (90.0 - eps) * kmPerDeg;
    const flatRingHoleDeg = flatRingHoleR0Km / kmPerDeg;
    const polarCircleFlatMismatchKm = (flatRingHoleR0Km + polarCapGroundKm) - polarCapFieldKm;

    return {
      eps,
      intertropicalGroundKm,
      polarCapGroundKm,
      temperateGroundKm,
      fieldRadiusKm,
      fieldDiameterKm,
      polarCapFieldKm,
      temperateFieldKm,
      polarTwistDeg,
      temperateTwistDeg,
      cosTempRatio,
      flatRingHoleR0Km,
      flatRingHoleDeg,
      polarCircleFlatMismatchKm,
    };
  }, [obliquityTestDeg]);

  const handleCopyGeneratorPrompt = async () => {
    try {
      await navigator.clipboard.writeText(CARTOGRAPHIC_GENERATOR_PROMPT_PL);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      // ignoruj błąd schowka
    }
  };

  const prof = useMemo(
    () => buildCurvedDiskProfile(profileMode, waveStrengthPct / 100),
    [profileMode, waveStrengthPct]
  );

  const capToCanRatio = prof.xCapricornKm / Math.max(1, prof.xCancerKm);
  const rimToCapRatio = prof.xMaxKm / Math.max(1, prof.xCapricornKm);
  const fracArctic = prof.xArcticKm / prof.xMaxKm;
  const fracCancer = prof.xCancerKm / prof.xMaxKm;
  const fracEquator = prof.xEquatorKm / prof.xMaxKm;
  const fracCapricorn = prof.xCapricornKm / prof.xMaxKm;
  const fracAntarctic = prof.xAntarcticKm / prof.xMaxKm;

  const cancerErrorFromPhiKm = (fracCancer - INV_PHI2) * prof.xMaxKm;

  const chartData = useMemo(() => {
    const W = 880;
    const H = 375;
    const padL = 74;
    const padR = 36;
    const plotW = W - padL - padR;
    const maxHorizScaleKm = 20400;
    const xToPx = (xKm: number) => padL + (xKm / maxHorizScaleKm) * plotW;

    const isBowl = profileMode === 'deep_bowl';
    const isSaddle = profileMode === 'tropic_ridges_saddle';
    const zeroY = isBowl ? 295 : isSaddle ? 255 : 188;
    const kmPerPxZ = isBowl ? 8000 / 220 : isSaddle ? 2300 / 170 : 1800 / 118;
    const zToPx = (zKm: number) => zeroY - zKm / kmPerPxZ;

    const curvePts = prof.samples.map((p, idx) => {
      const px = xToPx(p.xKm);
      const py = zToPx(p.zKm);
      return `${idx === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`;
    });

    const hydroPts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const rKm = u * SURFACE_MERIDIAN_KM;
      const zHydro = 108.61 * u * u;
      hydroPts.push(`${i === 0 ? 'M' : 'L'} ${xToPx(rKm).toFixed(1)} ${zToPx(zHydro).toFixed(1)}`);
    }

    const interpZAtX = (targetLat: number) => {
      const idx = Math.round(((90 - targetLat) / 180) * (prof.samples.length - 1));
      return prof.samples[Math.max(0, Math.min(prof.samples.length - 1, idx))];
    };

    const keyPins = [
      { label: 'Podb. Pn. (1/φ⁴)', lat: 90 - OBLIQUITY_DEG, goldFrac: INV_PHI4, color: '#38bdf8' },
      { label: 'Rak (1/φ²)', lat: OBLIQUITY_DEG, goldFrac: INV_PHI2, color: '#facc15' },
      { label: 'Równik (1/2)', lat: 0, goldFrac: 0.5, color: '#34d399' },
      { label: 'Koziorożec (1/φ)', lat: -OBLIQUITY_DEG, goldFrac: INV_PHI, color: '#fb923c' },
      { label: 'Podb. Pd. (1−1/φ⁴)', lat: -(90 - OBLIQUITY_DEG), goldFrac: 1 - INV_PHI4, color: '#f472b6' },
      { label: 'Rant (1,0)', lat: -90, goldFrac: 1.0, color: '#a78bfa' },
    ].map((kp) => {
      const pt = interpZAtX(kp.lat);
      return {
        ...kp,
        pt,
        px: xToPx(pt.xKm),
        py: zToPx(pt.zKm),
        goldPx: xToPx(kp.goldFrac * prof.xMaxKm),
      };
    });

    return {
      W,
      H,
      padL,
      zeroY,
      xToPx,
      zToPx,
      curvePath: curvePts.join(' '),
      hydroPath: hydroPts.join(' '),
      keyPins,
    };
  }, [prof, profileMode]);

  return (
    <div className="flex flex-col gap-5 text-slate-200">
      {/* NAGŁÓWEK LABORATORIUM KSZTAŁTU DYSKU, RZEK I PASATÓW */}
      <section className="p-5 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border border-amber-500/45 shadow-xl space-y-2.5">
        <div className="flex items-center gap-2 text-amber-300 text-xs font-mono font-bold uppercase tracking-wider">
          <Waves className="w-4 h-4 shrink-0" />
          <span>
            Laboratorium Przekrojów Dysku, Prędkości Rzek Świata i Sześciu Komórek Wiatrów (φ)
          </span>
        </div>
        <h2 className="text-lg sm:text-2xl font-bold text-white leading-snug">
          Zagłębienie między zwrotnikami, wzniesienie między zwrotnikami, stały prąd rzek (Wisła, Nil, Amazonka) oraz spirala pasatów 36°
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed m-0">
          Przeliczyliśmy wszystkie warianty bez naciągania: zachowujemy{' '}
          <strong className="text-white">
            stałą drogę po gruncie 20 015,00 km od osi północnej do rantu (111,1944 km na każdy 1° szerokości)
          </strong>{' '}
          i sprawdzamy każde możliwe wygięcie przekroju dysku (zarówno{' '}
          <strong className="text-cyan-300">zagłębienie między zwrotnikami</strong>, jak i{' '}
          <strong className="text-amber-300">wały na obu zwrotnikach z siodłem równikowym</strong> oraz{' '}
          <strong className="text-emerald-300">wzniesienie międzyzwrotnikowe</strong>), zestawiając je z hydrauliką stałej prędkości
          wody w rzekach (Wisła, Nil, Amazonka, Missisipi, Jenisej, Parana) oraz ze skośną spiralą wiatrów pasatowych.
        </p>
      </section>

      {/* SEKCJA 1: TOŻSAMOŚĆ ALGEBRAICZNA 36,000000° I SYMETRIA ZNAKU (+dz / -dz) */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-emerald-500/45 space-y-3">
        <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>
            1. Dwa ścisłe wyniki matematyczne: kąt 36,000000° w pasie międzyzwrotnikowym oraz równoważność zagłębienia i wzniesienia
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 text-xs leading-relaxed">
          <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/35 space-y-1.5">
            <div className="font-bold text-emerald-200">
              Dokładny cosinus 36,000000° między zwrotnikami a równikiem
            </div>
            <p className="text-slate-300 m-0">
              Po ziemi odległość z Bieguna do Koła Podbiegunowego (<strong className="text-white">2 606,32 km</strong>) jest identyczna
              jak ze Zwrotnika Raka do Równika (<strong className="text-white">2 606,32 km</strong>). W złotych torusach strefa
              biegunowa ma ułamek <span className="font-mono text-sky-300">0,145898</span> promienia poziomego, a połówka pasa
              międzyzwrotnikowego <span className="font-mono text-amber-300">0,118034</span>. Iloraz tych dwóch złotych ułamków daje{' '}
              <strong className="text-emerald-300">0,8090169944 — czyli połowę φ i dokładny cosinus 36,00000000°</strong> (kąt złotego
              trójkąta i stożka Kena Wheelera bez żadnego przybliżenia!).
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-cyan-950/20 border border-cyan-500/35 space-y-1.5">
            <div className="font-bold text-cyan-200">
              Zagłębienie i wzniesienie dają ten sam złoty rzut!
            </div>
            <p className="text-slate-300 m-0">
              W twierdzeniu Pitagorasa skrócenie poziome cięciwy zależy od <strong className="text-white">kwadratu nachylenia</strong>{' '}
              zbocza, więc nie zależy od znaku góra czy dół! Oznacza to, że zarówno{' '}
              <strong className="text-cyan-300">zagłębienie między zwrotnikami (−1 337,6 km na Równiku)</strong>, jak i{' '}
              <strong className="text-amber-300">dwa wały na zwrotnikach (+2 018,8 km) z zagłębieniem równikowym pomiędzy nimi</strong>{' '}
              oraz <strong className="text-emerald-300">wzniesienie równikowe (+1 337,6 km)</strong> składają łuk 20 015,00 km w
              poziomą cięciwę <strong className="text-white">17 863,98 km</strong> (średnica 35 727,95 km) i trafiają co do zera we
              wszystkie złote torusy!
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/35 space-y-1.5">
            <div className="font-bold text-amber-200">
              Co jeszcze potrafi drobniejsza fala wielokrotna
            </div>
            <p className="text-slate-300 m-0">
              Jeżeli to samo średnie nachylenie (<strong className="text-white">36,00°</strong> między zwrotnikami i{' '}
              <strong className="text-white">28,42°</strong> w strefach umiarkowanych) rozłoży się nie na jeden wielki łuk, lecz na{' '}
              <strong className="text-amber-300">N drobniejszych fal lub zwojów wirowych</strong>, to wymagana wysokość pojedynczej fali
              maleje dokładnie <strong>N-krotnie</strong>, a rzut poziomy nadal skraca się w tym samym stosunku i trafia dokładnie w
              złoty podział!
            </p>
          </div>
        </div>
      </section>

      {/* SEKCJA 2: INTERAKTYWNY SYMULATOR 5 KSZTAŁTÓW PRZEKROJU DYSKU */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-indigo-500/40 space-y-4">
        <div className="flex flex-col gap-2.5 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 text-indigo-300 font-bold text-sm uppercase tracking-wide">
            <TrendingUp className="w-4 h-4 shrink-0" />
            <span>
              2. Interaktywny Wykres 5 Możliwych Kształtów Przekroju Dysku (przełączaj warianty i badaj suwakiem)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
            {(
              [
                {
                  id: 'tropic_trough_m',
                  label: '1. Zagłębienie między zwrotnikami (Niecka −1 338 km, grzbiety 45° +1 009 km)',
                },
                {
                  id: 'tropic_ridges_saddle',
                  label: '2. Wały na obu Zwrotnikach (+2 019 km) i zagłębienie Równika (+681 km)',
                },
                {
                  id: 'tropic_ridge_w',
                  label: '3. Wzniesienie między zwrotnikami (+1 338 km) i doliny 45° (−1 009 km)',
                },
                {
                  id: 'faceted_36deg',
                  label: '4. Ostra fala 36,00° (niecka równikowa −1 532 km) i 28,42°',
                },
                {
                  id: 'deep_bowl',
                  label: '5. Głęboka misa jednokierunkowa (+7 628 km na rancie)',
                },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setProfileMode(m.id)}
                className={`px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                  profileMode === m.id
                    ? 'bg-indigo-500/25 border-indigo-400 text-indigo-100 font-bold'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Suwak natężenia wygięcia */}
        <div className="p-3.5 rounded-xl bg-slate-900/85 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs font-mono">
          <div className="space-y-1 flex-1">
            <div className="flex items-center justify-between">
              <span className="text-amber-200 font-bold">
                Stopień wygięcia przekroju (droga po powierzchni zawsze stała = 20 015,00 km):
              </span>
              <span className="text-emerald-300 font-bold text-sm">{waveStrengthPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={waveStrengthPct}
              onChange={(e) => setWaveStrengthPct(Number(e.target.value))}
              className="w-full accent-emerald-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>0% — Płaska tarcza 20 015 km (Koziorożec ÷ Rak = 1,70430)</span>
              <span>100% — Złożenie w dokładny złoty podział torusów (Koziorożec ÷ Rak = 1,61803 = φ!)</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 shrink-0">
            <div className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800">
              <div className="text-[10px] text-slate-400">Promień poziomy torusów</div>
              <div className="text-sm font-bold text-white">{fmtDec(prof.xMaxKm, 1)} km</div>
              <div className="text-[10px] text-cyan-300">Po gruncie: 20 015,0 km</div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800">
              <div className="text-[10px] text-slate-400">Koziorożec ÷ Rak</div>
              <div
                className={`text-sm font-bold ${
                  Math.abs(capToCanRatio - PHI) < 0.001 ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {fmtDec(capToCanRatio, 5)}
              </div>
              <div className="text-[10px] text-slate-400">Cel φ: 1,61803</div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 col-span-2 sm:col-span-1">
              <div className="text-[10px] text-slate-400">Odchyłka zwrotnika od φ</div>
              <div
                className={`text-sm font-bold ${
                  Math.abs(cancerErrorFromPhiKm) < 1.5 ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {cancerErrorFromPhiKm >= 0 ? '+' : ''}
                {fmtDec(cancerErrorFromPhiKm, 1)} km
              </div>
              <div className="text-[10px] text-slate-400">Rant ÷ Kozior.: {fmtDec(rimToCapRatio, 4)}</div>
            </div>
          </div>
        </div>

        {/* Wykres przekroju */}
        <div className="bg-[#060912] border border-slate-800 rounded-xl p-3.5">
          <svg viewBox={`0 0 ${chartData.W} ${chartData.H}`} className="w-full h-auto">
            <line
              x1={chartData.padL}
              y1={chartData.zeroY}
              x2={chartData.W - 24}
              y2={chartData.zeroY}
              stroke="#334155"
              strokeWidth="1.2"
              strokeDasharray="5 4"
            />
            <text
              x={chartData.padL - 8}
              y={chartData.zeroY + 4}
              textAnchor="end"
              fill="#94a3b8"
              fontSize="10"
              fontFamily="monospace"
            >
              0 km
            </text>

            <line
              x1={chartData.padL}
              y1={20}
              x2={chartData.padL}
              y2={chartData.H - 48}
              stroke="#38bdf8"
              strokeWidth="1.4"
            />
            <text x={chartData.padL + 6} y={28} fill="#7dd3fc" fontSize="10" fontFamily="monospace">
              Oś Północna (90° Pn. · 0 km)
            </text>

            <path
              d={chartData.hydroPath}
              fill="none"
              stroke="#64748b"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />

            <text
              x={chartData.xToPx(20015) - 6}
              y={chartData.zToPx(108.61) - 7}
              textAnchor="end"
              fill="#94a3b8"
              fontSize="9"
              fontFamily="monospace"
            >
              Zwykła misa +108,6 km (20 015 km)
            </text>

            {chartData.keyPins.map((kp) => (
              <g key={kp.label}>
                <line
                  x1={kp.px}
                  y1={kp.py}
                  x2={kp.px}
                  y2={chartData.H - 48}
                  stroke={kp.color}
                  strokeWidth="1.1"
                  strokeOpacity="0.45"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={kp.goldPx}
                  cy={chartData.H - 48}
                  r="4.2"
                  fill="none"
                  stroke={kp.color}
                  strokeWidth="1.5"
                />
                <text
                  x={kp.px}
                  y={chartData.H - 32}
                  textAnchor="middle"
                  fill={kp.color}
                  fontSize="8.8"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {kp.label}
                </text>
                <text
                  x={kp.px}
                  y={chartData.H - 20}
                  textAnchor="middle"
                  fill="#cbd5e1"
                  fontSize="8.3"
                  fontFamily="monospace"
                >
                  {fmtInt(kp.pt.xKm)} km
                </text>
              </g>
            ))}

            <line
              x1={chartData.padL}
              y1={chartData.H - 48}
              x2={chartData.xToPx(prof.xMaxKm)}
              y2={chartData.H - 48}
              stroke="#e2e8f0"
              strokeWidth="2"
            />

            <path d={chartData.curvePath} fill="none" stroke="#22d3ee" strokeWidth="3.2" />

            {chartData.keyPins.map((kp) => (
              <g key={`pt-${kp.label}`}>
                <circle
                  cx={kp.px}
                  cy={kp.py}
                  r="4.8"
                  fill={kp.color}
                  stroke="#020617"
                  strokeWidth="1.5"
                />
                <text
                  x={kp.px}
                  y={kp.pt.zKm >= 0 ? kp.py - 10 : kp.py + 16}
                  textAnchor="middle"
                  fill={kp.color}
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {kp.pt.zKm >= 0 ? '+' : ''}
                  {fmtInt(kp.pt.zKm)} km
                </text>
              </g>
            ))}

            {profileMode !== 'deep_bowl' && profileMode !== 'tropic_ridges_saddle' && waveStrengthPct > 10 && (
              <>
                <text
                  x={chartData.xToPx(prof.xMaxKm * 0.264)}
                  y={
                    prof.zMid45Km >= 0
                      ? chartData.zToPx(prof.zMid45Km) - 8
                      : chartData.zToPx(prof.zMid45Km) + 15
                  }
                  textAnchor="middle"
                  fill="#38bdf8"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  45° Pn. ({prof.zMid45Km >= 0 ? '+' : ''}
                  {fmtInt(prof.zMid45Km)} km)
                </text>
                <text
                  x={chartData.xToPx(prof.xMaxKm * 0.736)}
                  y={
                    prof.zMid45Km >= 0
                      ? chartData.zToPx(prof.zMid45Km) - 8
                      : chartData.zToPx(prof.zMid45Km) + 15
                  }
                  textAnchor="middle"
                  fill="#38bdf8"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  45° Pd. ({prof.zMid45Km >= 0 ? '+' : ''}
                  {fmtInt(prof.zMid45Km)} km)
                </text>
              </>
            )}
          </svg>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5 font-mono text-[11px]">
          {[
            { name: 'Koło Podb. Pn. (66,56°)', cur: fracArctic, goldLbl: '1/φ⁴ = 0,14590' },
            { name: 'Zwrotnik Raka (23,44°)', cur: fracCancer, goldLbl: '1/φ² = 0,38197' },
            { name: 'Równik Ziemi (0,00°)', cur: fracEquator, goldLbl: '1/2 = 0,50000' },
            { name: 'Zwr. Koziorożca (−23,44°)', cur: fracCapricorn, goldLbl: '1/φ = 0,61803' },
            { name: 'Koło Podb. Pd. (−66,56°)', cur: fracAntarctic, goldLbl: '1−1/φ⁴ = 0,85410' },
          ].map((item) => (
            <div key={item.name} className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-0.5">
              <div className="text-slate-300 font-bold text-[10.5px]">{item.name}</div>
              <div className="text-emerald-300 font-bold">Rzut: {fmtDec(item.cur, 5)}</div>
              <div className="text-slate-400 text-[10px]">Złoty cel: {item.goldLbl}</div>
            </div>
          ))}
        </div>
      </section>

      {/* SEKCJA 3: HYDRAULIKA STAŁEJ PRĘDKOŚCI WODY W RZEKACH (WISŁA, NIL, AMAZONKA) I BRAK PŁYWÓW ŚRÓDLĄDOWYCH */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-cyan-500/40 space-y-4">
        <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2.5">
          <Droplets className="w-4 h-4 shrink-0" />
          <span>
            3. Hydraulika Stałej Prędkości Wody w Rzekach (Wisła, Nil, Amazonka, Missisipi) i Zagadnienie Pływów
          </span>
        </div>

        <div className="p-4 rounded-xl bg-cyan-950/20 border border-cyan-500/35 space-y-2 text-xs sm:text-[13px] text-slate-200 leading-relaxed">
          <div className="font-bold text-cyan-200 text-sm">
            Co wynika z faktu, że wielkie rzeki utrzymują niemal stałą prędkość (1,0 do 1,6 m/s) i nie mają własnych pływów w głębi lądu?
          </div>
          <p className="m-0">
            Trafiłeś w bardzo ważny test fizyczny! Gdyby woda spływała z gór jak kamień bez równowagi oporu dennego, to z wysokości
            Krakowa (199 m n.p.m.) <strong className="text-white">Wisła</strong> wpadałaby do Gdańska z prędkością{' '}
            <strong className="text-rose-300">242 km/h</strong>, <strong className="text-white">Nil</strong> z Jeziora Wiktorii (1 135 m)
            pędziłby w Kairze <strong className="text-rose-300">431 km/h</strong>, a <strong className="text-white">Amazonka</strong> na
            samych ostatnich 3 600 km z Iquitos (106 m n.p.m.) osiągnęłaby <strong className="text-rose-300">160 km/h</strong>. W
            rzeczywistości wszystkie te rzeki trzymają spokojne, niemal stałe{' '}
            <strong className="text-emerald-300">1,0 do 1,6 m/s (3,8 do 5,6 km/h)</strong> dzięki równowadze hydraulicznej
            Manninga–Chézy’ego: w dolnym biegu spadek koryta maleje dziesięciokrotnie (w Amazonce aż do{' '}
            <strong className="text-white">1,3–2,8 centymetra na kilometr</strong>!), ale głębokość rzeki rośnie z dwóch metrów do
            trzydziestu–pięćdziesięciu metrów, co zmniejsza tarcie o dno dokładnie w tym samym stosunku.
          </p>
          <p className="m-0">
            <strong className="text-amber-200">Kluczowy wniosek dla kształtu dysku (zagłębienia lub wzniesienia między zwrotnikami):</strong>{' '}
            woda w rzece <strong>nie reaguje na sam geometryczny kształt podłoża w przestrzeni</strong>, lecz wyłącznie na różnicę
            wysokości względem <strong className="text-white">lokalnej powierzchni równowagi pola</strong> (powierzchni prostopadłej do
            wypadkowego ciągu pionowego i siły odśrodkowej). Dlatego <strong className="text-white">Missisipi</strong> płynie spokojnie
            1,30 m/s na południe, mimo że jej ujście leży o 4,4 km dalej od środka masy niż źródło (wspina się na równikowe wybrzuszenie
            +21,38 km), a <strong className="text-white">Nil</strong> przepływa spokojnie 1,15 m/s z równika na północ wprost przez
            Zwrotnik Raka! Gdyby zagłębienie lub wał między zwrotnikami na 1 338 km był tylko „górą lub rowem ze skały” przy pionowym
            ciążeniu, Nil musiałby płynąć pod ścianę o nachyleniu 36 stopni, a wszystkie oceany spłynęłyby w całości do zagłębienia. Aby
            rzeki trzymały stałe 1,1 m/s na tak pofalowanym podłożu, sam lokalny pion pola musiałby odchylać się razem z falą o 28–36
            stopni (co jednak przesunęłoby również zenit gwiazd na libelli o 28–36 stopni!).
          </p>
        </div>

        {/* Karty 6 rzek świata z obliczonymi parametrami hydraulicznymi */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 text-xs">
          {RIVER_HYDRAULICS_DATA.map((rv) => (
            <div key={rv.namePl} className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1.5">
              <div className="font-bold text-white text-[12.5px]">{rv.namePl}</div>
              <div className="font-mono text-[10.5px] text-amber-300">{rv.directionPl}</div>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[10.5px] bg-slate-950/85 p-2 rounded-lg border border-slate-800">
                <div>
                  Prędkość nurtu:{' '}
                  <strong className="text-emerald-300">
                    {fmtDec(rv.observedSpeedMs, 2)} m/s ({fmtDec(rv.observedSpeedMs * 3.6, 1)} km/h)
                  </strong>
                </div>
                <div>
                  Spadek koryta: <strong className="text-cyan-200">{fmtDec(rv.slopeMetersPerKm, 3)} m/km</strong>
                </div>
                <div>
                  Śr. głębokość: <strong className="text-white">{fmtDec(rv.meanDepthM, 1)} m</strong>
                </div>
                <div>
                  Przechył na brzeg: <strong className="text-purple-200">{fmtDec(rv.coriolisBankTiltMmPerKm, 1)} mm/km</strong>
                </div>
              </div>
              <p className="text-[11px] text-sky-200/90 leading-snug m-0">{rv.tidesNotePl}</p>
              <p className="text-[11px] text-slate-300 leading-relaxed m-0">{rv.shapeImplicationPl}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SEKCJA 4: WARSTWA POLA WIROWEGO KERRA (22 081 KM NAD MAPĄ 20 015 KM), PIERŚCIEŃ BIEGUNA, LEJEK HIPERBOLI MC–IC (36°) I SUWAK NACHYLENIA OSI */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-purple-500/45 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 text-purple-300 font-bold text-sm uppercase tracking-wide">
            <Orbit className="w-4 h-4 shrink-0" />
            <span>
              4. Warstwa Pola Wirowego Kerra (22 081 km nad mapą 20 015 km), Pierścień Bieguna, Lejek Hiperboli Górowania i Suwak Osi (22,5° ↔ 23,44°)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setObliquityTestDeg(22.5)}
              className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                Math.abs(obliquityTestDeg - 22.5) < 0.01
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-bold'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              22,5000° (1/16 koła — zero rozjazdu na płasko!)
            </button>
            <button
              type="button"
              onClick={() => setObliquityTestDeg(OBLIQUITY_DEG)}
              className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                Math.abs(obliquityTestDeg - OBLIQUITY_DEG) < 0.01
                  ? 'bg-purple-500/25 border-purple-400 text-purple-200 font-bold'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              23,4393° (dzisiejsza oś — skręt 36° w lejku!)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 text-xs leading-relaxed">
          <div className="p-3.5 rounded-xl bg-purple-950/20 border border-purple-500/35 space-y-1.5">
            <div className="font-bold text-purple-200">
              Pierścień Bieguna (osobliwość Kerra) i dlaczego oś Górowania nigdzie nie staje
            </div>
            <p className="text-slate-300 m-0">
              Oś Wschodu–Zachodu zamiera na biegunie (90°), a oś Werteksu zamiera na Równiku (0°). Tymczasem oś południkowa{' '}
              <strong className="text-white">Górowania–Dołowania</strong> obraca się wszędzie i nie spoczywa na zamkniętym torusie,
              lecz na otwartym <strong className="text-purple-300">lejku hiperboloidy Kena Wheelera</strong> (gardziel dokładnie na
              Złotym Kole Podbiegunowym <span className="font-mono">0,14590</span>, ramiona pod kątem <strong className="text-white">36,00°</strong>{' '}
              od pionu!). Gdyby biegun był punktem zerowym, długość geograficzna przestałaby tam istnieć; w wirze Kerra biegun jest{' '}
              <strong className="text-cyan-300">pierścieniem gardzieli</strong>, wokół którego przez całe 360° istnieje długość i obrót
              południka.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/35 space-y-1.5">
            <div className="font-bold text-emerald-200">
              Powrót 22 081 km jako drogi po spirali pola (analogia do 3,144!)
            </div>
            <p className="text-slate-300 m-0">
              Mapa lądów pod spodem zachowuje nienaruszone <strong className="text-white">20 015,00 km</strong> i stałe{' '}
              <strong className="text-white">111,1944 km na 1°</strong>. Natomiast warstwa złotych torusów jest mierzona wzdłuż
              skręconych wirowo linii pola (dokładnie jak droga po spirali ze stałą <span className="font-mono text-amber-200">3,144</span>{' '}
              jest dłuższa od rzutu na płaską kartkę <span className="font-mono">3,14159</span>): między zwrotnikami skręt wynosi{' '}
              <strong className="text-emerald-300">0,00°</strong> (zgodność 1 : 1), w strefach umiarkowanych{' '}
              <strong className="text-sky-300">{fmtDec(vortexFieldMetrics.temperateTwistDeg, 2)}°</strong>, a wewnątrz polarnego lejka
              hiperboli zawsze <strong className="text-amber-300">dokładnie 36,0000°</strong> — co daje promień warstwy pola{' '}
              <strong className="text-white">{fmtDec(vortexFieldMetrics.fieldRadiusKm, 1)} km</strong>!
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/35 space-y-1.5">
            <div className="font-bold text-amber-200">
              Punkt domknięcia płaskiego na 22,50° oraz uczciwe zastrzeżenia
            </div>
            <p className="text-slate-300 m-0">
              Bez skrętu w strefie umiarkowanej (z samym pierścieniem gardzieli{' '}
              <strong className="text-white">{fmtDec(vortexFieldMetrics.flatRingHoleR0Km, 1)} km</strong> w Arktyce i pasem za 90° Pd.)
              wszystkie sześć okręgów zamyka się co do metra na płasko przy nachyleniu dokładnie{' '}
              <strong className="text-emerald-300">22,5000°</strong> (jedna szesnasta koła, pierścień 590,6 km = 5,31°). Zaznaczamy
              uczciwie: tożsamość cosinusa 36° z połową złotej liczby wynika z samej geometrii pięciokąta, a w strefie umiarkowanej dla
              23,44° kąt skrętu 23,10° leży tuż obok nachylenia osi (przy samym 23,44° zostaje 13,5 km różnicy).
            </p>
          </div>
        </div>

        {/* Suwak nachylenia osi 22,00° .. 24,50° */}
        <div className="p-3.5 rounded-xl bg-slate-900/85 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs font-mono">
          <div className="space-y-1 flex-1">
            <div className="flex items-center justify-between">
              <span className="text-purple-200 font-bold">
                Badane nachylenie osi ekliptyki (cykl wahania ok. 22,1° – 24,5°):
              </span>
              <span className="text-amber-300 font-bold text-sm">{fmtDec(vortexFieldMetrics.eps, 4)}°</span>
            </div>
            <input
              type="range"
              min={22.0}
              max={24.5}
              step={0.01}
              value={obliquityTestDeg}
              onChange={(e) => setObliquityTestDeg(Number(e.target.value))}
              className="w-full accent-purple-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>22,10° (minimum cyklu)</span>
              <span>22,50° (1/16 koła — rozjazd płaski 0,0 km!)</span>
              <span>23,44° (dzisiaj — R pola 22 081 km)</span>
              <span>24,50° (maksimum)</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 shrink-0">
            <div className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800">
              <div className="text-[10px] text-slate-400">Promień warstwy pola</div>
              <div className="text-sm font-bold text-white">{fmtDec(vortexFieldMetrics.fieldRadiusKm, 1)} km</div>
              <div className="text-[10px] text-emerald-300">Mapa gruntu: 20 015,0 km</div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800">
              <div className="text-[10px] text-slate-400">Skręt: Zwrot. / Umiark. / Lejek</div>
              <div className="text-sm font-bold text-cyan-300">
                0° / {fmtDec(vortexFieldMetrics.temperateTwistDeg, 1)}° / 36,0°
              </div>
              <div className="text-[10px] text-slate-400">Wleczenie Kerra ku osi</div>
            </div>
            <div className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 col-span-2 sm:col-span-1">
              <div className="text-[10px] text-slate-400">Rozjazd płaski bez skrętu</div>
              <div
                className={`text-sm font-bold ${
                  Math.abs(vortexFieldMetrics.polarCircleFlatMismatchKm) < 1.5
                    ? 'text-emerald-300'
                    : 'text-amber-300'
                }`}
              >
                {vortexFieldMetrics.polarCircleFlatMismatchKm >= 0 ? '+' : ''}
                {fmtDec(vortexFieldMetrics.polarCircleFlatMismatchKm, 1)} km
              </div>
              <div className="text-[10px] text-slate-400">
                Pierścień r₀: {fmtDec(vortexFieldMetrics.flatRingHoleR0Km, 1)} km
              </div>
            </div>
          </div>
        </div>

        {/* Schemat SVG: Warstwa Pola Wirowego 22 081 km i Lejek Hiperboli MC-IC nad Mapą Gruntu 20 015 km */}
        <div className="bg-[#060912] border border-slate-800 rounded-xl p-3.5">
          <svg viewBox="0 0 880 232" className="w-full h-auto">
            <text x="440" y="19" textAnchor="middle" fill="#d8b4fe" fontSize="10.8" fontWeight="700" fontFamily="monospace">
              PIERŚCIEŃ GARDZIELI BIEGUNA (KERR), LEJEK HIPERBOLI GÓROWANIA (STOŻEK 72° / ±36°) I SKRĘT WARSTWY POLA NAD MAPĄ 20 015 KM
            </text>

            {/* Lejek hiperboli w centrum (x = 440, gardziel +/- 76 px = Koło Podbiegunowe 1/phi^4) */}
            <ellipse cx="440" cy="148" rx="28" ry="8" fill="rgba(56, 189, 248, 0.2)" stroke="#38bdf8" strokeWidth="1.8" />
            <text x="440" y="172" textAnchor="middle" fill="#67e8f9" fontSize="8.8" fontWeight="700" fontFamily="monospace">
              PIERŚCIEŃ GARDZIELI 360° (OŚ GÓROWANIA NIGDZIE NIE STAJE)
            </text>

            {/* Ramiona hiperboli MC-IC pod kątem 36° od pionu (obejmujące całą Czapę Polarną do Złotego Koła Podbiegunowego!) */}
            <path d="M 336 32 Q 362 96 348 148" fill="none" stroke="#c084fc" strokeWidth="2.4" />
            <path d="M 544 32 Q 518 96 532 148" fill="none" stroke="#c084fc" strokeWidth="2.4" />
            <line x1="440" y1="148" x2="336" y2="32" stroke="#facc15" strokeWidth="1.2" strokeDasharray="4 3" />
            <line x1="440" y1="148" x2="544" y2="32" stroke="#facc15" strokeWidth="1.2" strokeDasharray="4 3" />
            <text x="440" y="48" textAnchor="middle" fill="#fde047" fontSize="9.2" fontWeight="700" fontFamily="monospace">
              Lejek Hiperboli Górowania: stożek 72,00° (±36,00°)
            </text>

            {/* Prawa i lewa połowa warstw: u góry skręcona warstwa pola (22 081 km), na dole prosta mapa gruntu (20 015 km) */}
            <line x1="60" y1="148" x2="820" y2="148" stroke="#e2e8f0" strokeWidth="2.2" />

            {/* Strefy skrętu po prawej stronie od osi (440 -> 810) */}
            <rect x="468" y="92" width="64" height="44" rx="7" fill="rgba(192, 132, 252, 0.16)" stroke="#c084fc" strokeWidth="1.3" />
            <text x="500" y="109" textAnchor="middle" fill="#e9d5ff" fontSize="8.5" fontWeight="700" fontFamily="monospace">
              Czapa Polarna
            </text>
            <text x="500" y="124" textAnchor="middle" fill="#fde047" fontSize="8.8" fontWeight="700" fontFamily="monospace">
              skręt 36,00°
            </text>

            <rect x="538" y="92" width="96" height="44" rx="7" fill="rgba(56, 189, 248, 0.14)" stroke="#38bdf8" strokeWidth="1.3" />
            <text x="586" y="109" textAnchor="middle" fill="#bae6fd" fontSize="8.5" fontWeight="700" fontFamily="monospace">
              Pas Umiarkowany
            </text>
            <text x="586" y="124" textAnchor="middle" fill="#7dd3fc" fontSize="8.8" fontWeight="700" fontFamily="monospace">
              skręt {fmtDec(vortexFieldMetrics.temperateTwistDeg, 2)}°
            </text>

            <rect x="640" y="92" width="96" height="44" rx="7" fill="rgba(52, 211, 153, 0.15)" stroke="#34d399" strokeWidth="1.3" />
            <text x="688" y="109" textAnchor="middle" fill="#a7f3d0" fontSize="8.5" fontWeight="700" fontFamily="monospace">
              Pas Zwrotników
            </text>
            <text x="688" y="124" textAnchor="middle" fill="#6ee7b7" fontSize="8.8" fontWeight="700" fontFamily="monospace">
              skręt 0,00° (1:1)
            </text>

            <rect x="742" y="92" width="74" height="44" rx="7" fill="rgba(192, 132, 252, 0.16)" stroke="#c084fc" strokeWidth="1.3" />
            <text x="779" y="109" textAnchor="middle" fill="#e9d5ff" fontSize="8.5" fontWeight="700" fontFamily="monospace">
              Rant Pd.
            </text>
            <text x="779" y="124" textAnchor="middle" fill="#fde047" fontSize="8.8" fontWeight="700" fontFamily="monospace">
              skręt 36,00°
            </text>

            {/* Symetryczne podsumowanie po lewej stronie osi */}
            <rect x="64" y="92" width="276" height="44" rx="8" fill="#0f172a" stroke="#475569" strokeWidth="1.2" />
            <text x="202" y="110" textAnchor="middle" fill="#f8fafc" fontSize="9" fontWeight="700" fontFamily="monospace">
              Warstwa Torusów Pola (po spirali): R = {fmtInt(vortexFieldMetrics.fieldRadiusKm)} km
            </text>
            <text x="202" y="125" textAnchor="middle" fill="#6ee7b7" fontSize="8.8" fontFamily="monospace">
              Mapa Lądów (po gruncie): R = 20 015 km (111,194 km / 1°)
            </text>

            <text x="440" y="200" textAnchor="middle" fill="#cbd5e1" fontSize="9.1" fontFamily="monospace">
              Wewnątrz lejka hiperboli (od Koła Podbiegunowego do Pierścienia Bieguna): 2 606,3 km gruntu ÷ cos(36,00°) = 3 221,6 km pola
            </text>
            <text x="440" y="216" textAnchor="middle" fill="#fde68a" fontSize="9.1" fontFamily="monospace">
              Wszystkie 6 granic (1/φ⁴ · 1/φ² · 1/2 · 1/φ · 1−1/φ⁴ · 1) trafia w złoty podział bez deformacji żadnego kilometra na mapie!
            </text>
          </svg>
        </div>
      </section>

      {/* SEKCJA 5: SZEŚĆ KOMÓREK WIATRÓW I KOREKTA METEOROLOGICZNA PASATÓW */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-amber-500/40 space-y-4">
        <div className="flex items-center gap-2 text-amber-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2.5">
          <Wind className="w-4 h-4 shrink-0" />
          <span>
            5. Sześć Komórek Wiatrów i Rozkład Ciśnienia Atmosferycznego (Uściślenie Pomiarowe dla Pasatów)
          </span>
        </div>

        <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/40 space-y-2 text-xs sm:text-[13px] text-slate-200 leading-relaxed">
          <div className="flex items-center gap-2 font-bold text-emerald-300 text-sm">
            <Layers className="w-4 h-4 shrink-0" />
            <span>
              Rozdzielenie faktów pomiarowych w atmosferze i rzekach od geometrii warstwy pola
            </span>
          </div>
          <p className="m-0">
            1. <strong className="text-white">Rozkład ciśnień w atmosferze ma kształt dwóch wałów wyżowych z zagłębieniem równikowym pomiędzy nimi (Wariant 2 z wykresu przekrojów):</strong>{' '}
            w strefach podzwrotnikowych (około 25°–32° Pn. i Pd.) stoją dwa wały wysokiego ciśnienia, pomiędzy nimi wzdłuż Równika biegnie
            równikowa bruzda niskiego ciśnienia (do której spływają pasaty i monsuny), a na zewnątrz ciśnienie opada ku subpolarnym bruzdom
            niżowym około 60°–66°.
          </p>
          <p className="m-0">
            2. <strong className="text-amber-200">Uczciwe uściślenie dla przyziemnych pasatów:</strong> rzeczywiste wiatry pasatowe przy
            powierzchni oceanów wieją głównie ze wschodu i północnego wschodu (lub południowego wschodu), czyli bardziej równoleżnikowo niż
            pod stałym kątem 36°, a granice komórek Hadleya i Ferrela przesuwają się sezonowo wokół 30° i 60°, a nie sztywno na 23,44° i
            66,56°. Dlatego dokładny kąt <strong className="text-white">36,0000°</strong> należy przypisywać{' '}
            <strong className="text-purple-200">ramionom lejka hiperboli Górowania (72° / ±36°) i wirowemu skrętowi warstwy pola w czapie polarnej</strong>,
            a nie bezpośrednio kierunkowi przyziemnego wiatru.
          </p>
          <p className="m-0">
            3. <strong className="text-cyan-200">Rzeki i poziom morza:</strong> stała prędkość wody w Wiśle (1,05 m/s), Nilu (1,15 m/s) i
            Amazonce (1,55 m/s) potwierdza, że oceany i koryta rzek układają się wzdłuż powierzchni ekwipotencjalnej pola (która sama posiada
            regionalne zagłębienia i wypiętrzenia grawitacyjne rzędu od −106 m na Oceanie Indyjskim do +85 m wokół Nowej Gwinei), podczas gdy
            mapa lądów zachowuje <strong className="text-white">20 015,00 km</strong> pod warstwą złotych torusów{' '}
            <strong className="text-white">22 081,10 km</strong>.
          </p>
        </div>
      </section>

      {/* SEKCJA 6: RÓWNOWAGA HYDROSTATYCZNA MISY APOLONIUSZA I CENTRALNY PULSAR MIĘDZY DWIEMA MISAMI Z BIZMUTEM */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-cyan-500/45 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm uppercase tracking-wide">
            <Droplets className="w-4 h-4 shrink-0" />
            <span>
              6. Równowaga Hydrostatyczna Misy Apoloniusza i Centralny Pulsar między Dwiema Misami z Bizmutem
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTrybSiatkiHydrostatyki('zlota-pade')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                trybSiatkiHydrostatyki === 'zlota-pade'
                  ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              Złota Siatka Mapy
            </button>
            <button
              type="button"
              onClick={() => setTrybSiatkiHydrostatyki('liniowa-gleasona')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                trybSiatkiHydrostatyki === 'liniowa-gleasona'
                  ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              Siatka równoodległościowa
            </button>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-cyan-950/20 border border-cyan-500/35 space-y-2.5 text-xs sm:text-[13px] text-slate-200 leading-relaxed">
          <p className="m-0">
            <strong className="text-white">Dlaczego ocean nie spływa do Oka Północy po zboczu głębokiej misy:</strong>{' '}
            gdyby pod misą działało zwykłe, pionowe pole skierowane wszędzie jednakowo w dół jak w pochylonej miednicy na stole,
            woda natychmiast zjechałaby z rantu Antarktydy na dno czaszy. W dwubiegunowej klepsydrze matrycy napięcie rozkłada się jednak
            pomiędzy górnym a dolnym ogniskiem wrzeciona. Czasza Misy Apoloniusza o głębokości{' '}
            <strong className="text-cyan-200">{fmtDec(daneHydrostatykiIDwochMis.glebokoscGornejMisyKm, 2)} km</strong>{' '}
            jest dokładną powierzchnią jednakowego napięcia polowego (stały poziom potencjału{' '}
            <strong className="text-amber-200">{fmtDec(POTENCJAL_DWUSFERYCZNY_ETA0, 8)}</strong>{' '}
            na każdym równoleżniku). Lokalny pion stoi w każdym miejscu prostopadle do zakrzywionej czaszy, więc siła styczna
            popychająca wodę wzdłuż zbocza wynosi zero od Arktyki aż po Antarktydę.
          </p>
          <p className="m-0">
            <strong className="text-emerald-200">Jak łączą się dwie głębokości dysku obecne wcześniej w aplikacji:</strong>{' '}
            głębokość <strong className="text-white">{fmtDec(daneHydrostatykiIDwochMis.glebokoscGornejMisyKm, 2)} km</strong>{' '}
            to nośny kształt samej czaszy wynikający ze złotego podziału i trójkąta trzy–cztery–pięć, natomiast dawne{' '}
            <strong className="text-white">108,61 km</strong> na tarczy rysunkowej (odpowiadające{' '}
            <strong className="text-white">11,06 km</strong> czystego odpychania odśrodkowego oraz{' '}
            <strong className="text-white">21,38 km</strong> pełnego wybrzuszenia równikowego w pomiarach terenowych)
            to delikatna poduszka dobowego obrotu odkładana prostopadle ponad powierzchnię równowagi.
          </p>
          <p className="m-0">
            <strong className="text-amber-200">Pojedynczy Pulsar pomiędzy dwiema misami z dennym bizmutem:</strong>{' '}
            w układzie poddyskowym nie ma już żadnej osobnej, wiszącej w powietrzu opaski z bizmutu. Diamagnetyczny bizmut
            tworzy dwie denne czapy polarne o promieniu{' '}
            <strong className="text-white">{fmtDec(daneHydrostatykiIDwochMis.promienCzapyBizmutuKm, 2)} km</strong>{' '}
            wbudowane bezpośrednio w dno Górnej Misy oraz w wypukłe dno bliskiej Dolnej Misy. Pomiędzy nimi, w równym odstępie{' '}
            <strong className="text-white">{fmtDec(daneHydrostatykiIDwochMis.odstepGardzieliKm, 2)} km</strong>{' '}
            od każdego dna (czyli{' '}
            <strong className="text-cyan-200">{fmtDec(daneHydrostatykiIDwochMis.glebokoscPulsaraKm, 2)} km</strong>{' '}
            poniżej płaszczyzny rantu Górnej Misy, przy dnie Dolnej Misy na poziomie{' '}
            <strong className="text-white">{fmtDec(daneHydrostatykiIDwochMis.glebokoscDnaDolnejMisyKm, 2)} km</strong>),
            pracuje centralny Pulsar (Serce Ziemi) spięty ze splotem czterech oczek węzłowych o zasięgu{' '}
            <strong className="text-white">{fmtDec(daneHydrostatykiIDwochMis.zasiegRozetyWezlowejKm, 2)} km</strong>.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {daneHydrostatykiIDwochMis.odczyty.map((rekord) => {
            const w = rekord.wynik;
            return (
              <div
                key={rekord.nazwa}
                className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1.5 text-xs text-slate-300"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-800/90 pb-1">
                  <span className="font-bold text-slate-100">{rekord.nazwa}</span>
                  <span className="font-mono text-amber-300">{rekord.opisSzerokosci}</span>
                </div>
                <ul className="list-disc pl-4 space-y-0.5 m-0 leading-relaxed">
                  <li>
                    Promień poziomy na misie:{' '}
                    <strong className="text-white">{fmtDec(w.promienKm, 2)} km</strong>{' '}
                    ({fmtDec(w.promienJedn, 4)} jedn. sceny)
                  </li>
                  <li>
                    Położenie na czaszy względem rantu:{' '}
                    <strong className="text-cyan-200">{fmtDec(w.glebokoscStrukturalnaKm, 2)} km</strong>,
                    nachylenie ścianki <strong className="text-white">{fmtDec(w.katNachyleniaZboczaDeg, 3)}°</strong>
                  </li>
                  <li>
                    Poziom potencjału dwubiegunowego:{' '}
                    <strong className="text-emerald-300">{fmtDec(w.potencjalDwusferycznyEta, 8)}</strong>,
                    siła spływu stycznego{' '}
                    <strong className="text-emerald-300">{fmtDec(Math.abs(w.resztaSilyStycznej), 12)}</strong>
                  </li>
                  <li>
                    Poduszka obrotu dobowego: na tarczy{' '}
                    <strong className="text-sky-200">{fmtDec(w.wzniosObrotuTarczyKm, 2)} km</strong>,
                    wybrzuszenie terenowe{' '}
                    <strong className="text-amber-200">{fmtDec(w.wybrzuszenieClairautaWgs84Km, 2)} km</strong>
                  </li>
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* SEKCJA 7: GOTOWE POLECENIE DO SKOPIOWANIA DLA MODELU GENERATORA KARTOGRAFICZNEGO */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-sky-500/45 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 text-sky-300 font-bold text-sm uppercase tracking-wide">
            <Compass className="w-4 h-4 shrink-0" />
            <span>7. Pełne Polecenie i Wyjaśnienie dla Modelu Generatora Kartograficznego (3D, Grawitacja, Depresje, Rzeki i Izolinie)</span>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyGeneratorPrompt()}
            className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/60 text-sky-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedPrompt ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-300" />
                <span className="text-emerald-200">Skopiowano polecenie!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Kopiuj polecenie dla Generatora Mapy</span>
              </>
            )}
          </button>
        </div>
        <pre className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs text-slate-200 whitespace-pre-wrap font-mono leading-relaxed m-0">
          {CARTOGRAPHIC_GENERATOR_PROMPT_PL}
        </pre>
      </section>
    </div>
  );
};
