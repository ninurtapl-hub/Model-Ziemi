import * as Astronomy from 'astronomy-engine';
import {
  HDCenterId,
  HDEnergyType,
  HDAuthority,
  HDDefinitionType,
  HDActivation,
  HDChannelDef,
  HDChannelActive,
  HDCenterState,
  HDCalculationResult,
} from './typyProjektuCzlowieka';
import {
  ZODIAC_SIGNS,
  calculateMeanNorthNodeLon,
  getTopocentricEclipticLon,
} from '../../narzedzia/rachubaKosmogramu';
import {
  solveExactPrenatalSunDate,
} from '../../astronomia/silnikEfemeryd';
import {
  isDe440KernelReady,
} from '../../astronomia/jadroDe440';

export const RAVE_MANDALA_GATES: number[] = [
  41, 19, 13, 49, 30, 55, 37, 63, 22, 36, 25, 17, 21, 51, 42, 3,
  27, 24, 2, 23, 8, 20, 16, 35, 45, 12, 15, 52, 39, 53, 62, 56,
  31, 33, 7, 4, 29, 59, 40, 64, 47, 6, 46, 18, 48, 57, 32, 50,
  28, 44, 1, 43, 14, 34, 9, 5, 26, 11, 10, 58, 38, 54, 61, 60,
];

export const MANDALA_START_DEG = 302.0; // 02°00' Wodnika

export interface GateInfo {
  gate: number;
  nameIChing: string;
  namePl: string;
  archetype: string;
  center: HDCenterId;
  centerPl: string;
  quarterPl: string;
  descriptionPl: string;
}

export const GATES_DATABASE: Record<number, GateInfo> = {
  1: { gate: 1, nameIChing: 'Twórczy Impuls', namePl: 'Ekspresja Siebie', archetype: 'Artysta', center: 'g', centerPl: 'Centrum G', quarterPl: 'Inicjacji', descriptionPl: 'Potrzeba unikalnej ekspresji twórczej, podążanie własną drogą bez kopiowania innych.' },
  2: { gate: 2, nameIChing: 'Przyjmujący', namePl: 'Kierunek Wyższy', archetype: 'Kompas', center: 'g', centerPl: 'Centrum G', quarterPl: 'Mutacji', descriptionPl: 'Wewnętrzny kompas istnienia, przyjmowanie życiowego przewodnictwa i intuicja drogi.' },
  3: { gate: 3, nameIChing: 'Początkowa Trudność', namePl: 'Porządkowanie Chaosu', archetype: 'Innowator', center: 'sacral', centerPl: 'Centrum Sakralne', quarterPl: 'Inicjacji', descriptionPl: 'Przekształcanie chaosu w nowy, działający porządek i mutacja schematów.' },
  4: { gate: 4, nameIChing: 'Młodzieńcza Głupota', namePl: 'Odpowiedzi & Wzorce', archetype: 'Myśliciel', center: 'ajna', centerPl: 'Ajna', quarterPl: 'Formy', descriptionPl: 'Poszukiwanie logicznych rozwiązań, formułowanie hipotez i odpowiedzi na pytania.' },
  5: { gate: 5, nameIChing: 'Czekanie', namePl: 'Stały Rytm', archetype: 'Strażnik Czasu', center: 'sacral', centerPl: 'Centrum Sakralne', quarterPl: 'Formy', descriptionPl: 'Naturalne nawyki, szacunek dla wewnętrznego rytmu dnia i cierpliwość organicznego wzrostu.' },
  6: { gate: 6, nameIChing: 'Konflikt', namePl: 'Tarcie & Intymność', archetype: 'Dyplomata', center: 'solar', centerPl: 'Splot Słoneczny', quarterPl: 'Więzi', descriptionPl: 'Zarządzanie granicami emocjonalnymi, filtrowanie bliskości i dojrzałość w relacjach.' },
  7: { gate: 7, nameIChing: 'Armia', namePl: 'Rola w Przywództwie', archetype: 'Przewodnik', center: 'g', centerPl: 'Centrum G', quarterPl: 'Formy', descriptionPl: 'Demokratyczne przywództwo z tylnego siedzenia, wskazywanie drogi społeczności.' },
  8: { gate: 8, nameIChing: 'Trzymanie Razem', namePl: 'Wkład w Społeczność', archetype: 'Promotor', center: 'throat', centerPl: 'Gardło', quarterPl: 'Formy', descriptionPl: 'Manifestowanie własnego przykładu, promowanie wartościowych dzieł i innowacji.' },
  9: { gate: 9, nameIChing: 'Moc Małego', namePl: 'Skupienie na Detalu', archetype: 'Mikroskop', center: 'sacral', centerPl: 'Centrum Sakralne', quarterPl: 'Mutacji', descriptionPl: 'Zdolność do wielogodzinnej koncentracji i doskonalenia najmniejszych szczegółów.' },
  10: { gate: 10, nameIChing: 'Kroczenie', namePl: 'Miłość do Siebie', archetype: 'Autentyk', center: 'g', centerPl: 'Centrum G', quarterPl: 'Mutacji', descriptionPl: 'Podstawa samoregulacji: wierność własnej naturze bez względu na osądy z zewnątrz.' },
  11: { gate: 11, nameIChing: 'Pokój', namePl: 'Świat Idei', archetype: 'Wizjoner', center: 'ajna', centerPl: 'Ajna', quarterPl: 'Inicjacji', descriptionPl: 'Niewyczerpany strumień koncepcji, opowieści i filozoficznych inspiracji.' },
  12: { gate: 12, nameIChing: 'Zastój', namePl: 'Ostrożność & Artyzm', archetype: 'Poeta', center: 'throat', centerPl: 'Gardło', quarterPl: 'Więzi', descriptionPl: 'Przekaz w odpowiednim nastroju, wyczucie pauzy i artystyczna wrażliwość mowy.' },
  13: { gate: 13, nameIChing: 'Wspólnota Ludzi', namePl: 'Słuchacz Tajemnic', archetype: 'Kronikarz', center: 'g', centerPl: 'Centrum G', quarterPl: 'Inicjacji', descriptionPl: 'Magnes na ludzkie sekrety, zdolność do uważnego słuchania bez oceniania.' },
  14: { gate: 14, nameIChing: 'Posiadanie w Obfitości', namePl: 'Moc Zasobów', archetype: 'Klucznik', center: 'sacral', centerPl: 'Centrum Sakralne', quarterPl: 'Formy', descriptionPl: 'Energia do generowania bogactwa i zasobów poprzez pasję i rzetelną pracę.' },
  15: { gate: 15, nameIChing: 'Umiar', namePl: 'Miłość do Ludzkości', archetype: 'Kameleon', center: 'g', centerPl: 'Centrum G', quarterPl: 'Więzi', descriptionPl: 'Akceptacja skrajności, elastyczność w rytmie życia i szacunek dla wszelkiej różnorodności.' },
  16: { gate: 16, nameIChing: 'Entuzjazm', namePl: 'Umiejętności & Mistrzostwo', archetype: 'Wirtuoz', center: 'throat', centerPl: 'Gardło', quarterPl: 'Inicjacji', descriptionPl: 'Szlifowanie talentu poprzez powtarzalną praktykę, pasję i sceniczny entuzjazm.' },
  17: { gate: 17, nameIChing: 'Podążanie', namePl: 'Opinie & Struktura', archetype: 'Architekt Myśli', center: 'ajna', centerPl: 'Ajna', quarterPl: 'Inicjacji', descriptionPl: 'Budowanie spójnych struktur logicznych i obiektywnych perspektyw na przyszłość.' },
  18: { gate: 18, nameIChing: 'Naprawa Poprzedniego', namePl: 'Korekta & Doskonalenie', archetype: 'Krytyk Doskonałości', center: 'spleen', centerPl: 'Śledziona', quarterPl: 'Więzi', descriptionPl: 'Wrodzone oko do błędów, instynktowna potrzeba naprawiania wadliwych systemów.' },
  19: { gate: 19, nameIChing: 'Zbliżanie Się', namePl: 'Więź & Potrzeby', archetype: 'Empata Plemienny', center: 'root', centerPl: 'Centrum Korzenia', quarterPl: 'Inicjacji', descriptionPl: 'Wrażliwość na dotyk, głód, dach nad głową i potrzeby wspólnoty.' },
  20: { gate: 20, nameIChing: 'Kontemplacja', namePl: 'Obecność Teraz', archetype: 'Mnich', center: 'throat', centerPl: 'Gardło', quarterPl: 'Formy', descriptionPl: 'Działanie i mowa wyłącznie w chwili obecnej, bez projekcji przeszłości ani przyszłości.' },
  21: { gate: 21, nameIChing: 'Przegryzanie', namePl: 'Kontrola Zasobów', archetype: 'Zarządca', center: 'heart', centerPl: 'Centrum Serca / Ego', quarterPl: 'Inicjacji', descriptionPl: 'Potrzeba kontroli nad własnym czasem, budżetem i środowiskiem pracy.' },
  22: { gate: 22, nameIChing: 'Wdzięk', namePl: 'Otwartość Emocjonalna', archetype: 'Czarodziej', center: 'solar', centerPl: 'Splot Słoneczny', quarterPl: 'Inicjacji', descriptionPl: 'Wpływ przez urok osobisty, wrażliwość na muzykę i nastroje społeczne.' },
  23: { gate: 23, nameIChing: 'Rozpad', namePl: 'Asymilacja & Upraszczanie', archetype: 'Tłumacz Geniuszu', center: 'throat', centerPl: 'Gardło', quarterPl: 'Inicjacji', descriptionPl: 'Sprowadzanie skomplikowanych koncepcji do prostych, zrozumiałych słów.' },
  24: { gate: 24, nameIChing: 'Powrót', namePl: 'Racjonalizacja', archetype: 'Odnowiciel', center: 'ajna', centerPl: 'Ajna', quarterPl: 'Inicjacji', descriptionPl: 'Przeżuwanie myśli w ciszy w poszukiwaniu olśnienia i nowego zrozumienia.' },
  25: { gate: 25, nameIChing: 'Niewinność', namePl: 'Uniwersalna Miłość', archetype: 'Czysty Duch', center: 'g', centerPl: 'Centrum G', quarterPl: 'Inicjacji', descriptionPl: 'Bezwarunkowa akceptacja życia, zachowanie dziecięcej ufności pomimo życiowych ran.' },
  26: { gate: 26, nameIChing: 'Wielka Siła Poskromienia', namePl: 'Sprzedawca Marzeń', archetype: 'Dyplomata Handlowy', center: 'heart', centerPl: 'Centrum Serca / Ego', quarterPl: 'Mutacji', descriptionPl: 'Perswazja, maksymalne rezultaty przy minimalnym nakładzie energii.' },
  27: { gate: 27, nameIChing: 'Żywienie', namePl: 'Opiekuńczość', archetype: 'Żywiciel', center: 'sacral', centerPl: 'Centrum Sakralne', quarterPl: 'Inicjacji', descriptionPl: 'Instynkt karmienia, troski o słabszych i dzielenia się energią witalną.' },
  28: { gate: 28, nameIChing: 'Wielki Nadmiar', namePl: 'Gracz o Sens', archetype: 'Poszukiwacz Głębi', center: 'spleen', centerPl: 'Śledziona', quarterPl: 'Więzi', descriptionPl: 'Gotowość do podejmowania ryzyka, by odnaleźć to, co w życiu naprawdę ma sens.' },
  29: { gate: 29, nameIChing: 'Zgłębianie Otchłani', namePl: 'Mówienie TAK', archetype: 'Zdecydowany', center: 'sacral', centerPl: 'Centrum Sakralne', quarterPl: 'Więzi', descriptionPl: 'Całkowite oddanie się doświadczeniu bez kalkulowania i rezerwy.' },
  30: { gate: 30, nameIChing: 'Przylegający Ogień', namePl: 'Ogień Pragnienia', archetype: 'Marzyciel', center: 'solar', centerPl: 'Splot Słoneczny', quarterPl: 'Inicjacji', descriptionPl: 'Paliwo pragnień emocjonalnych, tęsknota za nowym doświadczeniem i akceptacja losu.' },
  31: { gate: 31, nameIChing: 'Wzajemne Oddziaływanie', namePl: 'Głos Przywódcy', archetype: 'Rzecznik', center: 'throat', centerPl: 'Gardło', quarterPl: 'Formy', descriptionPl: 'Przewodzenie przez słuchanie woli grupy: "Prowadzę, ponieważ mnie wybraliście".' },
  32: { gate: 32, nameIChing: 'Ciągłość', namePl: 'Ciągłość & Trwałość', archetype: 'Rewident', center: 'spleen', centerPl: 'Śledziona', quarterPl: 'Więzi', descriptionPl: 'Rozpoznawanie, co ma trwałą wartość rynkową i społeczną, a co skazane jest na upadek.' },
  33: { gate: 33, nameIChing: 'Odwrót', namePl: 'Prywatność & Refleksja', archetype: 'Świadek Historii', center: 'throat', centerPl: 'Gardło', quarterPl: 'Formy', descriptionPl: 'Potrzeba wycofania się w samotność, aby przekształcić doświadczenia w mądrość.' },
  34: { gate: 34, nameIChing: 'Siła Wielkiego', namePl: 'Czysta Siła', archetype: 'Dynamit', center: 'sacral', centerPl: 'Centrum Sakralne', quarterPl: 'Mutacji', descriptionPl: 'Czysta, niespożyta moc fizyczna i witalna dostępna w odpowiedzi na impuls.' },
  35: { gate: 35, nameIChing: 'Postęp', namePl: 'Kolekcjoner Przeżyć', archetype: 'Podróżnik', center: 'throat', centerPl: 'Gardło', quarterPl: 'Formy', descriptionPl: 'Pęd ku nowym doświadczeniom: "Spróbowałem tego, wiem jak to smakuje".' },
  36: { gate: 36, nameIChing: 'Zaciemnienie Światła', namePl: 'Kryzys & Przełom', archetype: 'Ratownik Emocjonalny', center: 'solar', centerPl: 'Splot Słoneczny', quarterPl: 'Inicjacji', descriptionPl: 'Nawigowanie przez niepewność i kryzysy uczuciowe, transformacja lęku w mądrość.' },
  37: { gate: 37, nameIChing: 'Rodzina', namePl: 'Pakt Przyjaźni', archetype: 'Gospodarz', center: 'solar', centerPl: 'Splot Słoneczny', quarterPl: 'Inicjacji', descriptionPl: 'Ciepło domowe, lojalność, zaufanie i sprawiedliwy podział obowiązków.' },
  38: { gate: 38, nameIChing: 'Opozycja', namePl: 'Wojownik o Wartości', archetype: 'Obrońca', center: 'root', centerPl: 'Centrum Korzenia', quarterPl: 'Mutacji', descriptionPl: 'Upór i gotowość do walki o to, co uważa za sprawiedliwe i warte zachodu.' },
  39: { gate: 39, nameIChing: 'Przeszkoda', namePl: 'Prowokacja Ducha', archetype: 'Katalizator', center: 'root', centerPl: 'Centrum Korzenia', quarterPl: 'Więzi', descriptionPl: 'Prowokowanie innych do ujawnienia ich autentycznego nastroju i wartości.' },
  40: { gate: 40, nameIChing: 'Wyzwolenie', namePl: 'Samotność & Odpoczynek', archetype: 'Dostawca', center: 'heart', centerPl: 'Centrum Serca / Ego', quarterPl: 'Więzi', descriptionPl: 'Ciężka praca dla dobra grupy w zamian za szacunek i święty spokój.' },
  41: { gate: 41, nameIChing: 'Zmniejszenie', namePl: 'Inicjacja Wyobraźni', archetype: 'Zarzewie', center: 'root', centerPl: 'Centrum Korzenia', quarterPl: 'Inicjacji', descriptionPl: 'Kosmiczny kod startowy: marzenia, tęsknoty i nasiona przyszłych doświadczeń.' },
  42: { gate: 42, nameIChing: 'Zwiększenie', namePl: 'Domykanie Cykli', archetype: 'Finalizator', center: 'sacral', centerPl: 'Centrum Sakralne', quarterPl: 'Inicjacji', descriptionPl: 'Doprowadzanie projektów i etapów życiowych do dojrzałego końca.' },
  43: { gate: 43, nameIChing: 'Przełom', namePl: 'Geniusz i Wgląd', archetype: 'Innowator Myśli', center: 'ajna', centerPl: 'Ajna', quarterPl: 'Więzi', descriptionPl: 'Niespodziewane błyski wiedzy: zdolność do słyszenia własnej prawdy mimo szumu.' },
  44: { gate: 44, nameIChing: 'Spotkanie', namePl: 'Węch do Ludzi', archetype: 'Rekruter', center: 'spleen', centerPl: 'Śledziona', quarterPl: 'Więzi', descriptionPl: 'Instynktowne wyczuwanie potencjału drugiego człowieka i współpraca plemienna.' },
  45: { gate: 45, nameIChing: 'Gromadzenie', namePl: 'Władca Skarbca', archetype: 'Król / Królowa', center: 'throat', centerPl: 'Gardło', quarterPl: 'Formy', descriptionPl: 'Głos zarządzający zasobami stada: "Ja posiadam, ja rozdzielam".' },
  46: { gate: 46, nameIChing: 'Wznoszenie w Górę', namePl: 'Cud Ciała', archetype: 'Szczęściarz', center: 'g', centerPl: 'Centrum G', quarterPl: 'Więzi', descriptionPl: 'Miłość do fizycznego ciała, wdzięczność za życie i znajdowanie się we właściwym miejscu.' },
  47: { gate: 47, nameIChing: 'Uciemiężenie', namePl: 'Zrozumienie Przeszłości', archetype: 'Alchemik Sensu', center: 'ajna', centerPl: 'Ajna', quarterPl: 'Więzi', descriptionPl: 'Przekuwanie dawnych trudności i wspomnień w uniwersalną mądrość.' },
  48: { gate: 48, nameIChing: 'Studnia', namePl: 'Głębia Wiedzy', archetype: 'Ekspert', center: 'spleen', centerPl: 'Śledziona', quarterPl: 'Więzi', descriptionPl: 'Nieprzebrane zasoby wiedzy i talentu, czekające na właściwe narzędzia i okazję.' },
  49: { gate: 49, nameIChing: 'Rewolucja', namePl: 'Zasady & Odrzucenie', archetype: 'Reformator', center: 'solar', centerPl: 'Splot Słoneczny', quarterPl: 'Inicjacji', descriptionPl: 'Etyka, ustalanie nieprzekraczalnych zasad i bezwzględne odrzucenie fałszu.' },
  50: { gate: 50, nameIChing: 'Kocioł', namePl: 'Prawa i Wartości', archetype: 'Prawodawca', center: 'spleen', centerPl: 'Śledziona', quarterPl: 'Więzi', descriptionPl: 'Ustanawianie kodeksów moralnych chroniących najsłabszych w grupie.' },
  51: { gate: 51, nameIChing: 'Pobudzający', namePl: 'Szok & Inicjacja', archetype: 'Iskra Przebudzenia', center: 'heart', centerPl: 'Centrum Serca / Ego', quarterPl: 'Inicjacji', descriptionPl: 'Odporność na wstrząsy losowe i odwaga do bycia pierwszym w nieznanym.' },
  52: { gate: 52, nameIChing: 'Uspokojenie Góry', namePl: 'Nieruchoma Góra', archetype: 'Mędrzec w Ciszy', center: 'root', centerPl: 'Centrum Korzenia', quarterPl: 'Formy', descriptionPl: 'Zdolność do trwania w bezruchu i skupieniu, dopóki nie nadejdzie właściwy moment.' },
  53: { gate: 53, nameIChing: 'Rozwój Stopniowy', namePl: 'Nowe Początki', archetype: 'Inicjator', center: 'root', centerPl: 'Centrum Korzenia', quarterPl: 'Formy', descriptionPl: 'Presja rozpoczynania nowych rozdziałów, projektów i podróży życiowych.' },
  54: { gate: 54, nameIChing: 'Poślubiająca Dziewica', namePl: 'Ambicja Wznoszenia', archetype: 'Aspirujący', center: 'root', centerPl: 'Centrum Korzenia', quarterPl: 'Mutacji', descriptionPl: 'Pęd do awansu społecznego, materialnego i duchowego uznania.' },
  55: { gate: 55, nameIChing: 'Obfitość', namePl: 'Duch Emocji', archetype: 'Mistyk Nastroju', center: 'solar', centerPl: 'Splot Słoneczny', quarterPl: 'Inicjacji', descriptionPl: 'Pojęcie obfitości jako stanu ducha, zmienność emocjonalna od ekstazy do melancholii.' },
  56: { gate: 56, nameIChing: 'Wędrowiec', namePl: 'Bajarz & Przekaz', archetype: 'Gawędziarz', center: 'throat', centerPl: 'Gardło', quarterPl: 'Formy', descriptionPl: 'Pobudzanie wyobraźni innych poprzez barwne anegdoty i metafory.' },
  57: { gate: 57, nameIChing: 'Łagodny Wiatr', namePl: 'Czysta Intuicja', archetype: 'Radar', center: 'spleen', centerPl: 'Śledziona', quarterPl: 'Więzi', descriptionPl: 'Najczystszy słuch intuicyjny, wychwytywanie najsubtelniejszych drgań prawdy.' },
  58: { gate: 58, nameIChing: 'Radosny', namePl: 'Witalność Poprawy', archetype: 'Optymista Życia', center: 'root', centerPl: 'Centrum Korzenia', quarterPl: 'Mutacji', descriptionPl: 'Radość życia i wrodzony wigor do udoskonalania otaczającego świata.' },
  59: { gate: 59, nameIChing: 'Rozproszenie', namePl: 'Przełamywanie Barier', archetype: 'Magnes Bliskości', center: 'sacral', centerPl: 'Centrum Sakralne', quarterPl: 'Więzi', descriptionPl: 'Zdolność do natychmiastowego topnienia lodów i budowania głębokiej intymności.' },
  60: { gate: 60, nameIChing: 'Ograniczenie', namePl: 'Akceptacja Granic', archetype: 'Alchemik Barier', center: 'root', centerPl: 'Centrum Korzenia', quarterPl: 'Mutacji', descriptionPl: 'Kreatywność rozkwitająca w ramach ścisłych ograniczeń i nieprzewidywalna mutacja.' },
  61: { gate: 61, nameIChing: 'Wewnętrzna Prawda', namePl: 'Tajemnica Kosmosu', archetype: 'Filozof Bytu', center: 'head', centerPl: 'Centrum Głowy', quarterPl: 'Mutacji', descriptionPl: 'Presja poznania niepoznawalnego, zachwyt tajemnicami wszechświata.' },
  62: { gate: 62, nameIChing: 'Przewaga Małego', namePl: 'Precyzja Detalu', archetype: 'Naukowiec', center: 'throat', centerPl: 'Gardło', quarterPl: 'Formy', descriptionPl: 'Nazywanie rzeczy po imieniu, porządkowanie faktów i analityczna jasność.' },
  63: { gate: 63, nameIChing: 'Po Dopełnieniu', namePl: 'Pytania & Wątpliwości', archetype: 'Sceptyk', center: 'head', centerPl: 'Centrum Głowy', quarterPl: 'Inicjacji', descriptionPl: 'Inspiracja płynąca ze zdrowego sceptycyzmu i dociekania logicznych dowodów.' },
  64: { gate: 64, nameIChing: 'Przed Dopełnieniem', namePl: 'Kalejdoskop Obrazów', archetype: 'Wizjoner Marzeń', center: 'head', centerPl: 'Centrum Głowy', quarterPl: 'Więzi', descriptionPl: 'Głowa pełna obrazów i wspomnień, które czekają na ułożenie w logiczną opowieść.' },
};

export const HD_CHANNELS: HDChannelDef[] = [
  { id: '64-47', gate1: 64, gate2: 47, center1: 'head', center2: 'ajna', name: 'Abstraction', namePl: 'Abstrakcja', circuit: 'Collective', descriptionPl: 'Przetwarzanie wspomnień i doświadczeń w zrozumiałe obrazy i sens życiowy.' },
  { id: '61-24', gate1: 61, gate2: 24, center1: 'head', center2: 'ajna', name: 'Awareness', namePl: 'Świadomość', circuit: 'Individual', descriptionPl: 'Myśliciel poszukujący wewnętrznej prawdy, błyski inspiracji w ciszy.' },
  { id: '63-4', gate1: 63, gate2: 4, center1: 'head', center2: 'ajna', name: 'Logic', namePl: 'Logika', circuit: 'Collective', descriptionPl: 'Logiczny sceptycyzm, testowanie hipotez i formułowanie niezawodnych wzorców.' },
  { id: '17-62', gate1: 17, gate2: 62, center1: 'ajna', center2: 'throat', name: 'Acceptance', namePl: 'Akceptacja', circuit: 'Collective', descriptionPl: 'Organizator: ubieranie logicznych opinii w precyzyjne plany i słowa.' },
  { id: '43-23', gate1: 43, gate2: 23, center1: 'ajna', center2: 'throat', name: 'Structuring', namePl: 'Wgląd (Geniusz / Szaleństwo)', circuit: 'Individual', descriptionPl: 'Unikalne olśnienia; zdolność do upraszczania tego, co niezrozumiałe dla innych.' },
  { id: '11-56', gate1: 11, gate2: 56, center1: 'ajna', center2: 'throat', name: 'Curiosity', namePl: 'Ciekawość', circuit: 'Collective', descriptionPl: 'Poszukiwacz i gawędziarz: dzielenie się ideami i barwnymi opowieściami.' },
  { id: '7-31', gate1: 7, gate2: 31, center1: 'g', center2: 'throat', name: 'The Alpha', namePl: 'Alfa (Przywództwo)', circuit: 'Collective', descriptionPl: 'Naturalne przywództwo z nadania grupy, wyznaczanie wspólnego kierunku.' },
  { id: '1-8', gate1: 1, gate2: 8, center1: 'g', center2: 'throat', name: 'Inspiration', namePl: 'Inspiracja', circuit: 'Individual', descriptionPl: 'Twórczy wzorzec: inspirowanie świata poprzez autentyczne bycie sobą.' },
  { id: '13-33', gate1: 13, gate2: 33, center1: 'g', center2: 'throat', name: 'The Prodigal', namePl: 'Marnotrawny Syn (Świadek)', circuit: 'Collective', descriptionPl: 'Pamięć zbiorowa: wysłuchiwanie ludzkich losów i wyciąganie lekcji z historii.' },
  { id: '10-20', gate1: 10, gate2: 20, center1: 'g', center2: 'throat', name: 'Awakening', namePl: 'Przebudzenie', circuit: 'Individual', descriptionPl: 'Miłość do życia i autentyczność manifestowane bezkompromisowo tu i teraz.' },
  { id: '25-51', gate1: 25, gate2: 51, center1: 'g', center2: 'heart', name: 'Initiation', namePl: 'Inicjacja', circuit: 'Individual', descriptionPl: 'Skok w nieznane: odwaga do przekraczania własnych granic i duchowa próba.' },
  { id: '10-34', gate1: 10, gate2: 34, center1: 'g', center2: 'sacral', name: 'Exploration', namePl: 'Eksploracja', circuit: 'Individual', descriptionPl: 'Życie w zgodzie z własną naturą zasilane potężną siłą witalną.' },
  { id: '10-57', gate1: 10, gate2: 57, center1: 'g', center2: 'spleen', name: 'Perfected Form', namePl: 'Doskonała Forma', circuit: 'Individual', descriptionPl: 'Intuicja przetrwania i wrodzone wyczucie harmonii oraz bezpieczeństwa.' },
  { id: '20-34', gate1: 20, gate2: 34, center1: 'throat', center2: 'sacral', name: 'Charisma', namePl: 'Charyzma', circuit: 'Individual', descriptionPl: 'Działanie w odpowiedzi: natychmiastowa manifestacja energii życiowej w czyn.' },
  { id: '20-57', gate1: 20, gate2: 57, center1: 'throat', center2: 'spleen', name: 'The Brainwave', namePl: 'Impuls Przyszłości', circuit: 'Individual', descriptionPl: 'Błyskawiczne wyrażanie intuicji w ułamku sekundy, dar ocalenia.' },
  { id: '34-57', gate1: 34, gate2: 57, center1: 'sacral', center2: 'spleen', name: 'Power', namePl: 'Moc Przetrwania', circuit: 'Individual', descriptionPl: 'Pierwotna inteligencja ciała: intuicyjna siła chroniąca życie.' },
  { id: '2-14', gate1: 2, gate2: 14, center1: 'g', center2: 'sacral', name: 'The Beat', namePl: 'Alchemik (Klucznik)', circuit: 'Individual', descriptionPl: 'Zarządzanie zasobami i energią ku wyższemu celowi i dobrobytowi.' },
  { id: '15-5', gate1: 15, gate2: 5, center1: 'g', center2: 'sacral', name: 'Rhythm', namePl: 'Rytm (Przepływ Życia)', circuit: 'Collective', descriptionPl: 'Dostrojenie do uniwersalnych praw natury, cykli kosmosu i pór roku.' },
  { id: '46-29', gate1: 46, gate2: 29, center1: 'g', center2: 'sacral', name: 'Discovery', namePl: 'Odkrycie', circuit: 'Collective', descriptionPl: 'Sukces poprzez pełne oddanie się procesowi bez kalkulowania wyniku.' },
  { id: '21-45', gate1: 21, gate2: 45, center1: 'heart', center2: 'throat', name: 'Money', namePl: 'Pieniądze (Linia Materii)', circuit: 'Tribal', descriptionPl: 'Zarządzanie majątkiem, biznesem i dobrobytem wspólnoty plemiennej.' },
  { id: '26-44', gate1: 26, gate2: 44, center1: 'heart', center2: 'spleen', name: 'Surrender', namePl: 'Poddanie (Nadawca)', circuit: 'Tribal', descriptionPl: 'Marketing plemienny: wyczuwanie potrzeb ludzi i przekonywanie do wartości.' },
  { id: '40-37', gate1: 40, gate2: 37, center1: 'heart', center2: 'solar', name: 'Community', namePl: 'Wspólnota', circuit: 'Tribal', descriptionPl: 'Więź serca: pakt rodzinny, wzajemne wsparcie i lojalność plemienna.' },
  { id: '36-35', gate1: 36, gate2: 35, center1: 'solar', center2: 'throat', name: 'Transitoriness', namePl: 'Przejście (Doświadczenie)', circuit: 'Collective', descriptionPl: 'Kolekcjoner życiowych doświadczeń, przełamywanie nudy i kryzysów.' },
  { id: '22-12', gate1: 22, gate2: 12, center1: 'solar', center2: 'throat', name: 'Openness', namePl: 'Otwartość (Głos Emocji)', circuit: 'Individual', descriptionPl: 'Ekspresja uczuć w odpowiednim nastroju, poezja, muzyka i magnetyzm.' },
  { id: '59-6', gate1: 59, gate2: 6, center1: 'sacral', center2: 'solar', name: 'Mating', namePl: 'Więź (Płodność)', circuit: 'Tribal', descriptionPl: 'Intymność, przełamywanie barier obcości i tworzenie nowego życia/projektów.' },
  { id: '27-50', gate1: 27, gate2: 50, center1: 'sacral', center2: 'spleen', name: 'Preservation', namePl: 'Ochrona & Opieka', circuit: 'Tribal', descriptionPl: 'Opieka nad potomstwem i słabszymi, przekazywanie trwałych wartości moralnych.' },
  { id: '16-48', gate1: 16, gate2: 48, center1: 'throat', center2: 'spleen', name: 'The Wavelength', namePl: 'Fale (Mistrzostwo)', circuit: 'Collective', descriptionPl: 'Głęboki talent techniczny połączony z pasją i entuzjazmem wykonania.' },
  { id: '42-53', gate1: 42, gate2: 53, center1: 'sacral', center2: 'root', name: 'Maturation', namePl: 'Dojrzewanie', circuit: 'Collective', descriptionPl: 'Naturalne cykle: rozpoczynanie, rozwijanie i zamykanie etapów w życiu.' },
  { id: '3-60', gate1: 3, gate2: 60, center1: 'sacral', center2: 'root', name: 'Mutation', namePl: 'Mutacja', circuit: 'Individual', descriptionPl: 'Impuls ewolucyjny: innowacja rodząca się z ograniczeń i chaosu.' },
  { id: '9-52', gate1: 9, gate2: 52, center1: 'sacral', center2: 'root', name: 'Concentration', namePl: 'Koncentracja', circuit: 'Collective', descriptionPl: 'Skupienie na kluczowym punkcie: determinacja do ukończenia dzieła.' },
  { id: '49-19', gate1: 49, gate2: 19, center1: 'solar', center2: 'root', name: 'Synthesis', namePl: 'Synteza', circuit: 'Tribal', descriptionPl: 'Wrażliwość na potrzeby stada: szacunek dla natury, jedzenia i zasad.' },
  { id: '55-39', gate1: 55, gate2: 39, center1: 'solar', center2: 'root', name: 'Emoting', namePl: 'Nastroje (Duch Emocji)', circuit: 'Individual', descriptionPl: 'Głęboka fala nastrojów: od melancholii po twórczy zachwyt duchem.' },
  { id: '30-41', gate1: 30, gate2: 41, center1: 'solar', center2: 'root', name: 'Recognition', namePl: 'Uznanie (Marzenia)', circuit: 'Collective', descriptionPl: 'Ogień pragnienia: podążanie za wielką wizją i nowym ludzkim doświadczeniem.' },
  { id: '18-58', gate1: 18, gate2: 58, center1: 'spleen', center2: 'root', name: 'Judgment', namePl: 'Sąd (Doskonalenie)', circuit: 'Collective', descriptionPl: 'Witalna pasja naprawiania świata i radość z ulepszania schematów.' },
  { id: '28-38', gate1: 28, gate2: 38, center1: 'spleen', center2: 'root', name: 'Struggle', namePl: 'Walka o Sens', circuit: 'Individual', descriptionPl: 'Odwaga do zmagania się z przeciwnościami w imię tego, co naprawdę ważne.' },
  { id: '32-54', gate1: 32, gate2: 54, center1: 'spleen', center2: 'root', name: 'Transformation', namePl: 'Transformacja', circuit: 'Tribal', descriptionPl: 'Ambicja: przekształcanie wysiłku w trwały sukces materialny i uznanie.' },
];

export const CENTER_METADATA: Record<
  HDCenterId,
  {
    namePl: string;
    subtitlePl: string;
    defaultColor: string;
    gates: number[];
    isMotor: boolean;
    themePl: string;
    notSelfThemePl: string;
    definedDescPl: string;
    openDescPl: string;
  }
> = {
  head: {
    namePl: 'Centrum Głowy',
    subtitlePl: 'Presja Mentalna & Inspiracja',
    defaultColor: '#eab308',
    gates: [64, 61, 63],
    isMotor: false,
    themePl: 'Pytania, wątpliwości, inspiracja myślowa',
    notSelfThemePl: 'Próbowanie odpowiadać na pytania wszystkich wokół',
    definedDescPl: 'Stały, wewnętrzny sposób generowania pytań i inspiracji. Myślisz o tym, co interesuje Ciebie.',
    openDescPl: 'Otwarta głowa: odbierasz i wzmacniasz myśli innych ludzi. Mądrość polega na wiedzy, które pytania są warte uwagi, a które nie należą do Ciebie.',
  },
  ajna: {
    namePl: 'Centrum Ajna',
    subtitlePl: 'Świadomość Mentalna & Przetwarzanie',
    defaultColor: '#22c55e',
    gates: [47, 24, 4, 17, 43, 11],
    isMotor: false,
    themePl: 'Koncepcje, teorie, opinie i interpretacja',
    notSelfThemePl: 'Próbowanie przekonać wszystkich, że ma się pewność',
    definedDescPl: 'Ustalony sposób przetwarzania informacji i budowania opinii. Niezawodny proces badawczy.',
    openDescPl: 'Elastyczny, wielowymiarowy umysł. Nie musisz mieć sztywnego zdania – Twoją siłą jest widzenie sytuacji z wielu różnych perspektyw.',
  },
  throat: {
    namePl: 'Centrum Gardła',
    subtitlePl: 'Manifestacja, Mowa & Działanie',
    defaultColor: '#d97706',
    gates: [62, 23, 56, 35, 12, 45, 33, 8, 31, 20, 16],
    isMotor: false,
    themePl: 'Głos, komunikacja, materializacja myśli w czyn',
    notSelfThemePl: 'Próbowanie przyciągać uwagę na siłę poprzez gadatliwość',
    definedDescPl: 'Stały, rozpoznawalny głos i styl manifestacji. Twoje słowa niosą konkretny ciężar gatunkowy.',
    openDescPl: 'Kameleon komunikacyjny: Twój głos dostosowuje się do odbiorcy. Największą moc zyskujesz, gdy mówisz dopiero wtedy, gdy zostaniesz zapytany.',
  },
  g: {
    namePl: 'Centrum G',
    subtitlePl: 'Tożsamość, Miłość & Kierunek',
    defaultColor: '#eab308',
    gates: [1, 13, 25, 46, 2, 15, 10, 7],
    isMotor: false,
    themePl: 'Poczucie kim jestem, dokąd zmierzam i uniwersalna miłość',
    notSelfThemePl: 'Obsesyjne szukanie miłości i swojego kierunku w życiu',
    definedDescPl: 'Głęboko zakotwiczone poczucie własnego "Ja". Wiesz, kim jesteś i w naturalny sposób przyciągasz właściwe środowisko.',
    openDescPl: 'Płynna tożsamość: jesteś zwierciadłem dla miejsc i ludzi. Jeśli czujesz się dobrze w danym miejscu, to jesteś z właściwymi ludźmi.',
  },
  heart: {
    namePl: 'Centrum Serca / Ego',
    subtitlePl: 'Wola, Wartość & Materia (Motor)',
    defaultColor: '#ef4444',
    gates: [21, 51, 26, 40],
    isMotor: true,
    themePl: 'Siła woli, obietnice, poczucie własnej wartości, rywalizacja',
    notSelfThemePl: 'Ciągłe udowadnianie swojej wartości i składanie obietnic bez pokrycia',
    definedDescPl: 'Silna wola i zdolność do dotrzymywania obietnic. Naturalny szacunek dla materii i odpoczynku.',
    openDescPl: 'Nie masz nic do udowodnienia! Twoja wartość jest wrodzona. Nie składaj wiążących obietnic opartych na presji woli.',
  },
  solar: {
    namePl: 'Splot Słoneczny',
    subtitlePl: 'Świadomość Emocjonalna (Motor)',
    defaultColor: '#f97316',
    gates: [36, 22, 37, 6, 49, 55, 30],
    isMotor: true,
    themePl: 'Fale nastrojów, pasja, pożądanie, wrażliwość uczuciowa',
    notSelfThemePl: 'Unikanie konfrontacji i prawdy z lęku przed odrzuceniem',
    definedDescPl: 'Doświadczasz stałej fali emocjonalnej (od uniesienia po melancholię). Twój autorytet wymaga czasu – "prześpij się z decyzją".',
    openDescPl: 'Jesteś emocjonalnym sejsmografem: wyczuwasz nastroje innych mocniej niż oni sami. Pamiętaj: emocje w pokoju nie należą do Ciebie.',
  },
  spleen: {
    namePl: 'Centrum Śledziony',
    subtitlePl: 'Instynkt, Zdrowie & Intuicja Teraz',
    defaultColor: '#b45309',
    gates: [48, 57, 44, 50, 32, 28, 18],
    isMotor: false,
    themePl: 'Czyste przetrwanie, odporność, instynkt chwili',
    notSelfThemePl: 'Trzymanie się kurczowo rzeczy, ludzi i nawyków, które Ci nie służą',
    definedDescPl: 'Niezawodna intuicja ciała reagująca w ułamku sekundy. Wrodzone poczucie dobrego samopoczucia.',
    openDescPl: 'Wysoka wrażliwość na zdrowie, toksyny i aurę otoczenia. Uczysz się puszczać to, co przestało być dla Ciebie zdrowe.',
  },
  sacral: {
    namePl: 'Centrum Sakralne',
    subtitlePl: 'Witalność & Siła Twórcza (Motor)',
    defaultColor: '#ef4444',
    gates: [5, 14, 29, 59, 9, 3, 42, 27, 34],
    isMotor: true,
    themePl: 'Energia do pracy, kreacji, seksualności i regeneracji',
    notSelfThemePl: 'Niewiedza kiedy powiedzieć "dość" i doprowadzanie się do wypalenia',
    definedDescPl: 'Niewyczerpane źródło energii życiowej, o ile robisz to, co kochasz i na co Twoje ciało odpowiedziało "Aha!".',
    openDescPl: 'Nie jesteś stworzony do pracy od 9 do 17 w stałym reżimie. Twoją rolą jest mądre zarządzanie energią innych i odpoczynek.',
  },
  root: {
    namePl: 'Centrum Korzenia',
    subtitlePl: 'Presja Stresu & Napęd Adrenaliny (Motor)',
    defaultColor: '#78350f',
    gates: [58, 38, 54, 53, 60, 52, 19, 39, 41],
    isMotor: true,
    themePl: 'Adrenalina, tempo życia, radzenie sobie z presją terminów',
    notSelfThemePl: 'Ciągły pośpiech i próba uwolnienia się od presji za wszelką cenę',
    definedDescPl: 'Odporność na stres i stały napęd do radzenia sobie z wyzwaniami świata materialnego.',
    openDescPl: 'Wchłaniasz presję i pośpiech otoczenia. Zwolnij – presja świata nie oznacza, że musisz natychmiast biec.',
  },
};

export const PROFILES_DATABASE: Record<string, { namePl: string; descPl: string }> = {
  '1/3': { namePl: 'Badacz / Męczennik (Eksperymentator)', descPl: 'Potrzebujesz głębokiego fundamentu wiedzy i bezpośredniego testowania teorii w praktyce poprzez próby i błędy.' },
  '1/4': { namePl: 'Badacz / Oportunista', descPl: 'Solidna podbudowa teoretyczna, którą dzielisz się z zaufanym kręgiem przyjaciół i bliskich.' },
  '2/4': { namePl: 'Pustelnik / Oportunista', descPl: 'Naturalne, wrodzone talenty ujawniające się, gdy zaufani ludzie wzywają Cię z Twojej samotni do działania.' },
  '2/5': { namePl: 'Pustelnik / Heretyk', descPl: 'Wrodzony geniusz połączony z umiejętnością dostarczania praktycznych, uniwersalnych rozwiązań w sytuacjach kryzysowych.' },
  '3/5': { namePl: 'Męczennik / Heretyk', descPl: 'Mistrz uczenia się na błędach: wiesz, co nie działa i potrafisz zaoferować światu działające, rewolucyjne rozwiązania.' },
  '3/6': { namePl: 'Męczennik / Wzór do Naśladowania', descPl: 'Pierwsza połowa życia pełna burzliwych prób i błędów, która po 30-tce i 50-tce przekształca się w głębię wzorca.' },
  '4/6': { namePl: 'Oportunista / Wzór do Naśladowania', descPl: 'Wpływ poprzez serdeczne relacje i autentyczny przykład życia na wysokim poziomie etycznym.' },
  '4/1': { namePl: 'Oportunista / Badacz (Rzadka Trajektoria)', descPl: 'Niezwykle stała, geometryczna ścieżka losu: most łączący głębokie badania z siecią przyjaciół.' },
  '5/1': { namePl: 'Heretyk / Badacz', descPl: 'Uniwersalny wybawiciel w kryzysach: ludzie projektują na Ciebie nadzieje, a Ty ratujesz ich dzięki solidnym faktom i wiedzy.' },
  '5/2': { namePl: 'Heretyk / Pustelnik', descPl: 'Samowystarczalny geniusz, który woli spokój, dopóki świat nie zawoła go po praktyczne, nowatorskie wyjście z impasu.' },
  '6/2': { namePl: 'Wzór do Naśladowania / Pustelnik', descPl: 'Mędrzec na dachu: naturalny autorytet, który z dystansu obserwuje świat i dzieli się bezcenną perspektywą.' },
  '6/3': { namePl: 'Wzór do Naśladowania / Męczennik', descPl: 'Wieczny odkrywca i wzór autentyczności, który nie boi się zaczynać od nowa, by stale ewoluować.' },
};

export function calculateGateAndLine(lon: number): {
  gate: number;
  line: number;
  color: number;
  tone: number;
  exactDegInGate: number;
} {
  const normLon = ((lon % 360) + 360) % 360;
  const offset = ((normLon - MANDALA_START_DEG) % 360 + 360) % 360;
  const gateSpan = 360 / 64;
  const lineSpan = gateSpan / 6;
  const colorSpan = lineSpan / 6;
  const toneSpan = colorSpan / 6;

  const gateIndex = Math.floor(offset / gateSpan) % 64;
  const gate = RAVE_MANDALA_GATES[gateIndex];
  const inGate = offset % gateSpan;
  const line = Math.min(6, Math.max(1, Math.floor(inGate / lineSpan) + 1));
  const inLine = inGate % lineSpan;
  const color = Math.min(6, Math.max(1, Math.floor(inLine / colorSpan) + 1));
  const inColor = inLine % colorSpan;
  const tone = Math.min(6, Math.max(1, Math.floor(inColor / toneSpan) + 1));

  return {
    gate,
    line,
    color,
    tone,
    exactDegInGate: inGate,
  };
}

export function findDesignDate(birthDate: Date, natalSunLon: number, lat: number, lon: number): Date {
  if (isDe440KernelReady()) {
    return solveExactPrenatalSunDate(birthDate).prenatalDate;
  }
  const safeLat = Math.max(-89.99, Math.min(89.99, Number.isFinite(lat) ? lat : 0));
  const safeLon = Math.max(-180, Math.min(180, Number.isFinite(lon) ? lon : 0));
  const targetLon = ((natalSunLon - 88.0) % 360 + 360) % 360;
  let tMin = birthDate.getTime() - 93 * 86400000;
  let tMax = birthDate.getTime() - 85 * 86400000;

  for (let iter = 0; iter < 45; iter++) {
    const tMid = (tMin + tMax) / 2;
    const midLon = getTopocentricEclipticLon(Astronomy.Body.Sun, new Date(tMid), safeLat, safeLon);
    let diff = midLon - targetLon;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    if (Math.abs(diff) < 0.00001) {
      return new Date(tMid);
    }
    if (diff < 0) {
      tMin = tMid;
    } else {
      tMax = tMid;
    }
  }
  return new Date((tMin + tMax) / 2);
}

function formatSignAndDeg(lon: number): { signName: string; formatted: string } {
  const deg = Math.floor(lon);
  const min = Math.floor((lon - deg) * 60);
  const signIdx = Math.floor(deg / 30) % 12;
  const sign = ZODIAC_SIGNS[signIdx];
  const degInSign = deg % 30;
  return {
    signName: sign.name,
    formatted: `${degInSign}° ${sign.short} ${min.toString().padStart(2, '0')}'`,
  };
}

function generateActivationsForDate(
  dateObj: Date,
  lat: number,
  lon: number,
  prefix: string
): HDActivation[] {
  const sunLon = getTopocentricEclipticLon(Astronomy.Body.Sun, dateObj, lat, lon);
  const earthLon = (sunLon + 180) % 360;
  const moonLon = getTopocentricEclipticLon(Astronomy.Body.Moon, dateObj, lat, lon);
  const nodeLon = calculateMeanNorthNodeLon(dateObj);
  const southNodeLon = (nodeLon + 180) % 360;
  const mercLon = getTopocentricEclipticLon(Astronomy.Body.Mercury, dateObj, lat, lon);
  const venLon = getTopocentricEclipticLon(Astronomy.Body.Venus, dateObj, lat, lon);
  const marsLon = getTopocentricEclipticLon(Astronomy.Body.Mars, dateObj, lat, lon);
  const jupLon = getTopocentricEclipticLon(Astronomy.Body.Jupiter, dateObj, lat, lon);
  const satLon = getTopocentricEclipticLon(Astronomy.Body.Saturn, dateObj, lat, lon);
  const uraLon = getTopocentricEclipticLon(Astronomy.Body.Uranus, dateObj, lat, lon);
  const nepLon = getTopocentricEclipticLon(Astronomy.Body.Neptune, dateObj, lat, lon);
  const pluLon = getTopocentricEclipticLon(Astronomy.Body.Pluto, dateObj, lat, lon);

  const rawList: { id: string; name: string; symbol: string; lon: number }[] = [
    { id: 'Sun', name: 'Słońce', symbol: '☉', lon: sunLon },
    { id: 'Earth', name: 'Ziemia', symbol: '⊕', lon: earthLon },
    { id: 'Moon', name: 'Księżyc', symbol: '☽', lon: moonLon },
    { id: 'NorthNode', name: 'Węzeł Północny', symbol: '☊', lon: nodeLon },
    { id: 'SouthNode', name: 'Węzeł Południowy', symbol: '☋', lon: southNodeLon },
    { id: 'Mercury', name: 'Merkury', symbol: '☿', lon: mercLon },
    { id: 'Venus', name: 'Wenus', symbol: '♀', lon: venLon },
    { id: 'Mars', name: 'Mars', symbol: '♂', lon: marsLon },
    { id: 'Jupiter', name: 'Jowisz', symbol: '♃', lon: jupLon },
    { id: 'Saturn', name: 'Saturn', symbol: '♄', lon: satLon },
    { id: 'Uranus', name: 'Uran', symbol: '♅', lon: uraLon },
    { id: 'Neptune', name: 'Neptun', symbol: '♆', lon: nepLon },
    { id: 'Pluto', name: 'Pluton', symbol: '♇', lon: pluLon },
  ];

  return rawList.map((item) => {
    const gl = calculateGateAndLine(item.lon);
    const s = formatSignAndDeg(item.lon);
    return {
      planetId: `${prefix}_${item.id}`,
      planetName: item.name,
      symbol: item.symbol,
      gate: gl.gate,
      line: gl.line,
      color: gl.color,
      tone: gl.tone,
      lon: item.lon,
      signName: s.signName,
      formattedZodiac: s.formatted,
    };
  });
}

export function calculateHumanDesign(
  birthDate: Date,
  lat: number,
  lon: number
): HDCalculationResult {
  const personalityActivations = generateActivationsForDate(birthDate, lat, lon, 'pers');
  const pSun = personalityActivations[0];
  const pEarth = personalityActivations[1];

  const designDate = findDesignDate(birthDate, pSun.lon, lat, lon);
  const designActivations = generateActivationsForDate(designDate, lat, lon, 'des');
  const dSun = designActivations[0];
  const dEarth = designActivations[1];

  const personalityGates = new Map<number, number>();
  personalityActivations.forEach((a) => personalityGates.set(a.gate, a.line));
  const designGates = new Map<number, number>();
  designActivations.forEach((a) => designGates.set(a.gate, a.line));
  const allActiveGates = new Set<number>([
    ...personalityGates.keys(),
    ...designGates.keys(),
  ]);

  const evaluatedChannels: HDChannelActive[] = HD_CHANNELS.map((ch) => {
    const g1InPers = personalityGates.has(ch.gate1);
    const g1InDes = designGates.has(ch.gate1);
    const g2InPers = personalityGates.has(ch.gate2);
    const g2InDes = designGates.has(ch.gate2);
    const g1Active = g1InPers || g1InDes;
    const g2Active = g2InPers || g2InDes;
    const isFullyActive = g1Active && g2Active;
    return {
      ...ch,
      isFullyActive,
      gate1Personality: g1InPers,
      gate1Design: g1InDes,
      gate2Personality: g2InPers,
      gate2Design: g2InDes,
    };
  });
  const activeChannels = evaluatedChannels.filter((ch) => ch.isFullyActive);

  const definedCenters = new Set<HDCenterId>();
  activeChannels.forEach((ch) => {
    definedCenters.add(ch.center1);
    definedCenters.add(ch.center2);
  });

  const centers: Record<HDCenterId, HDCenterState> = {} as any;
  (Object.keys(CENTER_METADATA) as HDCenterId[]).forEach((cid) => {
    const meta = CENTER_METADATA[cid];
    const isDef = definedCenters.has(cid);
    const activeInCenter = meta.gates
      .filter((g) => allActiveGates.has(g))
      .map((g) => ({
        gate: g,
        inPersonality: personalityGates.has(g),
        inDesign: designGates.has(g),
        lines: {
          personality: personalityGates.get(g),
          design: designGates.get(g),
        },
      }));
    centers[cid] = {
      id: cid,
      namePl: meta.namePl,
      subtitlePl: meta.subtitlePl,
      isDefined: isDef,
      color: isDef ? meta.defaultColor : 'transparent',
      gates: meta.gates,
      activeGates: activeInCenter,
      themePl: meta.themePl,
      notSelfThemePl: meta.notSelfThemePl,
      definedDescPl: meta.definedDescPl,
      openDescPl: meta.openDescPl,
    };
  });

  const adj = new Map<HDCenterId, Set<HDCenterId>>();
  (Object.keys(CENTER_METADATA) as HDCenterId[]).forEach((cid) => adj.set(cid, new Set()));
  activeChannels.forEach((ch) => {
    adj.get(ch.center1)?.add(ch.center2);
    adj.get(ch.center2)?.add(ch.center1);
  });

  const reachesThroat = (startId: HDCenterId): boolean => {
    if (!definedCenters.has(startId) || !definedCenters.has('throat')) return false;
    if (startId === 'throat') return true;
    const visited = new Set<HDCenterId>([startId]);
    const queue: HDCenterId[] = [startId];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur === 'throat') return true;
      for (const next of adj.get(cur) || []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    return false;
  };

  const isSacralDefined = definedCenters.has('sacral');
  const isHeartMotorToThroat = definedCenters.has('heart') && reachesThroat('heart');
  const isSolarMotorToThroat = definedCenters.has('solar') && reachesThroat('solar');
  const isRootMotorToThroat = definedCenters.has('root') && reachesThroat('root');

  const isSacralMotorToThroat = isSacralDefined && reachesThroat('sacral');
  const anyMotorToThroat =
    isHeartMotorToThroat || isSolarMotorToThroat || isRootMotorToThroat || isSacralMotorToThroat;

  let type: HDEnergyType = 'Projector';
  let typePl = 'Projektor';
  let strategyPl = 'Czekaj na zaproszenie i rozpoznanie';
  let notSelfThemePl = 'Gorycz (Rozgoryczenie)';
  let signaturePl = 'Sukces';

  if (definedCenters.size === 0) {
    type = 'Reflector';
    typePl = 'Reflektor';
    strategyPl = 'Czekaj pełen cykl księżycowy (28.5 dnia)';
    notSelfThemePl = 'Rozczarowanie';
    signaturePl = 'Zaskoczenie & Zachwyt';
  } else if (isSacralDefined) {
    if (anyMotorToThroat) {
      type = 'Manifesting Generator';
      typePl = 'Manifestujący Generator';
      strategyPl = 'Odpowiadaj na impulsy życia i informuj przed działaniem';
      notSelfThemePl = 'Frustracja i Złość';
      signaturePl = 'Satysfakcja & Spokój';
    } else {
      type = 'Generator';
      typePl = 'Generator';
      strategyPl = 'Czekaj na odpowiedź z brzucha (nie inicjuj z głowy)';
      notSelfThemePl = 'Frustracja';
      signaturePl = 'Satysfakcja';
    }
  } else if (anyMotorToThroat) {
    type = 'Manifestor';
    typePl = 'Manifestor';
    strategyPl = 'Informuj tych, na których wpłynie Twoje działanie';
    notSelfThemePl = 'Złość (Gniew)';
    signaturePl = 'Spokój';
  } else {
    type = 'Projector';
    typePl = 'Projektor';
    strategyPl = 'Czekaj na rozpoznanie i formalne zaproszenie';
    notSelfThemePl = 'Gorycz (Poczucie niedocenienia)';
    signaturePl = 'Sukces i Uznanie';
  }

  let authority: HDAuthority = 'Mental';
  let authorityPl = 'Mentalny / Środowiskowy';
  if (definedCenters.has('solar')) {
    authority = 'Emotional';
    authorityPl = 'Emocjonalny (Fala Splotu Słonecznego)';
  } else if (definedCenters.has('sacral')) {
    authority = 'Sacral';
    authorityPl = 'Sakralny (Dźwięk i Odpowiedź z Brzucha)';
  } else if (definedCenters.has('spleen')) {
    authority = 'Splenic';
    authorityPl = 'Śledzionowy (Intuicja Chwili)';
  } else if (definedCenters.has('heart')) {
    if (reachesThroat('heart')) {
      authority = 'Ego Manifested';
      authorityPl = 'Ego Manifestowane (Głos Serca)';
    } else {
      authority = 'Ego Projected';
      authorityPl = 'Ego Projektowane (Wartość Serca)';
    }
  } else if (definedCenters.has('g') && reachesThroat('g')) {
    authority = 'Self-Projected';
    authorityPl = 'Samoprojektowany (Głos Tożsamości G)';
  } else if (definedCenters.size === 0) {
    authority = 'Lunar';
    authorityPl = 'Księżycowy (Cykl Lunarny 28 Dni)';
  } else {
    authority = 'Mental';
    authorityPl = 'Mentalny (Otoczenie jako Tablica Rezonansowa)';
  }

  const profileKey = `${pSun.line}/${dSun.line}`;
  const profileInfo = PROFILES_DATABASE[profileKey] || {
    namePl: `Profil ${profileKey}`,
    descPl: 'Unikalna dynamika świadomości i ciała.',
  };

  let definition: HDDefinitionType = 'Single Definition';
  let definitionPl = 'Definicja Pojedyncza (Jeden obwód)';
  if (definedCenters.size === 0) {
    definition = 'No Definition';
    definitionPl = 'Brak Definicji (Wszystkie centra otwarte)';
  } else {
    const visited = new Set<HDCenterId>();
    let componentsCount = 0;
    for (const cid of definedCenters) {
      if (!visited.has(cid)) {
        componentsCount++;
        const q: HDCenterId[] = [cid];
        visited.add(cid);
        while (q.length > 0) {
          const cur = q.shift()!;
          for (const neighbor of adj.get(cur) || []) {
            if (definedCenters.has(neighbor) && !visited.has(neighbor)) {
              visited.add(neighbor);
              q.push(neighbor);
            }
          }
        }
      }
    }
    if (componentsCount === 1) {
      definition = 'Single Definition';
      definitionPl = 'Definicja Pojedyncza (Zintegrowany obwód)';
    } else if (componentsCount === 2) {
      definition = 'Split Definition';
      definitionPl = 'Definicja Rozszczepiona (Dwa oddzielne obwody)';
    } else if (componentsCount === 3) {
      definition = 'Triple Split';
      definitionPl = 'Potrójnie Rozszczepiona (Trzy obwody)';
    } else {
      definition = 'Quadruple Split';
      definitionPl = 'Poczwórnie Rozszczepiona (Cztery obwody)';
    }
  }

  const isRightAngle = ['1/3', '1/4', '2/4', '2/5', '3/5', '3/6', '4/6'].includes(profileKey);
  const isJuxtaposition = profileKey === '4/1';
  const crossGeometry = isRightAngle
    ? 'Prawokątny'
    : isJuxtaposition
    ? 'Justapozycja'
    : 'Lewokątny';
  const gateSunInfo = GATES_DATABASE[pSun.gate];
  const incarnationCrossPl = `${crossGeometry} Krzyż ${gateSunInfo?.namePl || `Bramy ${pSun.gate}`} (${pSun.gate}/${pEarth.gate} | ${dSun.gate}/${dEarth.gate})`;

  return {
    birthDate,
    designDate,
    type,
    typePl,
    strategyPl,
    authority,
    authorityPl,
    profile: profileKey,
    profileNamePl: profileInfo.namePl,
    definition,
    definitionPl,
    notSelfThemePl,
    signaturePl,
    incarnationCrossPl,
    personalityActivations,
    designActivations,
    centers,
    channels: evaluatedChannels,
    definedCenterCount: definedCenters.size,
    activeChannelCount: activeChannels.length,
  };
}
