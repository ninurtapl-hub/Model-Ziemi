import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Aperture,
  ArrowLeft,
  ArrowUpRight,
  Compass,
  Eye,
  Flame,
  Layers,
  Lightbulb,
  Magnet,
  Rainbow,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Waves,
} from 'lucide-react';
import { otworzEksperymentWPolachMagnetycznych } from '../narzedzia/nawigacjaWarsztatu';

export interface SekcjaLogikiSwiatlaIOsrodkowProps {
  onOpenEclipseSection?: () => void;
}

interface OsrodekOptyczny {
  id: string;
  nazwa: string;
  krotkaNazwa: string;
  wspolczynnikCzerwien: number;
  wspolczynnikZielen: number;
  wspolczynnikFiolet: number;
  predkoscGrupowaKmS: number;
  predkoscGrupowaOpis: string;
  barwaPaska: string;
  czyKondensat?: boolean;
  opisFizyczny: string;
  zgrzytDogmatu: string;
}

const PREDKOSC_ODNIESIENIA_KM_S = 299792.458;

const OSRODKI_OPTYCZNE: OsrodekOptyczny[] = [
  {
    id: 'matryca',
    nazwa: 'Przestrzeń kosmiczna (matryca o oporze falowym ok. 377 omów)',
    krotkaNazwa: 'Przestrzeń',
    wspolczynnikCzerwien: 1.0,
    wspolczynnikZielen: 1.0,
    wspolczynnikFiolet: 1.0,
    predkoscGrupowaKmS: 299792.5,
    predkoscGrupowaOpis: '299 792,5 km/s (umowny próg z definicji metra z 1983 roku)',
    barwaPaska: '#38bdf8',
    opisFizyczny:
      'Nawet po wypompowaniu powietrza z komory pozostają mierzalne parametry ośrodka: przenikalność elektryczna, magnetyczna oraz opór falowy około 377 omów. W ujęciu ośrodkowym to napięcie i sprężystość matrycy wodorowej wyznaczają lokalny próg prędkości rozchodzenia się fali.',
    zgrzytDogmatu:
      'Od 1983 roku tej wartości nie mierzy się niezależnie, lecz zadekretowano ją poprzez definicję samego metra. Jednokierunkowego przelotu światła bez lustra nigdy nie zmierzono.',
  },
  {
    id: 'powietrze',
    nazwa: 'Powietrze przy powierzchni Ziemi (1013 hPa)',
    krotkaNazwa: 'Powietrze',
    wspolczynnikCzerwien: 1.000275,
    wspolczynnikZielen: 1.000278,
    wspolczynnikFiolet: 1.000283,
    predkoscGrupowaKmS: 299707.0,
    predkoscGrupowaOpis: '299 709,1 km/s (spowolnienie o ok. 83,4 km/s względem przestrzeni)',
    barwaPaska: '#7dd3fc',
    opisFizyczny:
      'Gęsta warstwa azotu i tlenu przy ziemi obniża prędkość fali zielonej o ponad 83 kilometry na sekundę i wprowadza różnicę około 2,4 kilometra na sekundę między czerwienią a fioletem. Pionowy spadek gęstości zakrzywia promień biegnący poziomo w łuk o promieniu około 30 350 kilometrów.',
    zgrzytDogmatu:
      'Główny nurt raz traktuje to ugięcie jako zbyt małe, by powiększyć tarczę Słońca na horyzoncie, a innym razem jako potężną soczewkę ogniskującą wiązkę zaćmienia Księżyca.',
  },
  {
    id: 'lod',
    nazwa: 'Kryształ lodu sześciokątnego (mezosfera i chmury lodowe)',
    krotkaNazwa: 'Lód',
    wspolczynnikCzerwien: 1.3078,
    wspolczynnikZielen: 1.3091,
    wspolczynnikFiolet: 1.317,
    predkoscGrupowaKmS: 226500.0,
    predkoscGrupowaOpis: '229 006,5 km/s fazowo (zwolnienie o ponad 70 780 km/s)',
    barwaPaska: '#bae6fd',
    opisFizyczny:
      'Naturalny kryształ lodu jest dwójłomny i działa jak mikroskopijny graniastosłup. Światło czerwone biegnie w nim o ponad 1 601 kilometrów na sekundę szybciej niż fioletowe. Ścianki nachylone pod kątem 60 stopni odchylają promień o 21,7 do 22,4 stopnia, a krawędzie proste 90 stopni o 45,3 do 47,3 stopnia.',
    zgrzytDogmatu:
      'W mezosferze na wysokości 80–85 kilometrów gładki gaz niemal nie załamuje światła, a mimo to wiszą tam miliardy kryształków lodu tworzących obłoki srebrzyste i naładowane domeny radarowe.',
  },
  {
    id: 'woda',
    nazwa: 'Czysta woda (temperatura 20°C)',
    krotkaNazwa: 'Woda',
    wspolczynnikCzerwien: 1.3312,
    wspolczynnikZielen: 1.333,
    wspolczynnikFiolet: 1.3428,
    predkoscGrupowaKmS: 221400.0,
    predkoscGrupowaOpis: '224 900,6 km/s fazowo, ok. 221 400 km/s grupowo',
    barwaPaska: '#0ea5e9',
    opisFizyczny:
      'W wodzie fala świetlna zwalnia o jedną czwartą, długość fali ulega ściśnięciu przy stałej częstotliwości, a kąt granicznego uwięzienia wewnętrznego wynosi 48,6 stopnia. Po przejściu 200 do 1000 metrów w głąb oceanu światło całkowicie gaśnie. Elektrony pędzące w wodzie szybciej od światła w wodzie wywołują niebieski stożek uderzeniowy Czerenkowa.',
    zgrzytDogmatu:
      'W doświadczeniu Fizeau płynąca woda fizycznie wlecze za sobą falę świetlną, a w teleskopie wodnym Airy’ego zmiana prędkości światła w cieczy nie wymusiła większego pochylenia tubusa względem domniemanego ruchu Ziemi.',
  },
  {
    id: 'zawiesina',
    nazwa: 'Zawiesina magnetyczna w naszej soczewce (olej nośny i tlenek żelaza)',
    krotkaNazwa: 'Zawiesina',
    wspolczynnikCzerwien: 1.462,
    wspolczynnikZielen: 1.47,
    wspolczynnikFiolet: 1.488,
    predkoscGrupowaKmS: 199500.0,
    predkoscGrupowaOpis: '203 940,4 km/s (różnica czerwieni i fioletu 3 583 km/s)',
    barwaPaska: '#f59e0b',
    opisFizyczny:
      'Cienka warstwa około 10 mikrometrów między taflami szkła w naszym dziale Pola Magnetyczne. Pod wpływem magnesu drobiny tlenku żelaza sklejają się w uporządkowane mikrokolumny o średnicy około 4,3 mikrometra, na których światło ześlizguje się w stożki ugięcia i zmienia polaryzację.',
    zgrzytDogmatu:
      'Pokazuje na stole laboratoryjnym, że gwałtowne uginanie, zakrzywianie i tworzenie świetlistych pierścieni nie wymaga żadnego wyginania czterowymiarowej metryki — wystarcza uporządkowany polem magnetycznym ośrodek.',
  },
  {
    id: 'szklo',
    nazwa: 'Ciężkie szkło optyczne (pryzmat rozszczepiający)',
    krotkaNazwa: 'Szkło',
    wspolczynnikCzerwien: 1.612,
    wspolczynnikZielen: 1.62,
    wspolczynnikFiolet: 1.648,
    predkoscGrupowaKmS: 178500.0,
    predkoscGrupowaOpis: '185 057,1 km/s fazowo (różnica barw aż 4 062,6 km/s)',
    barwaPaska: '#a855f7',
    opisFizyczny:
      'W ciężkim szkle fiolet napotyka wyraźnie większy opór polaryzacyjny niż czerwień — różnica prędkości przekracza cztery tysiące kilometrów na sekundę. Pryzmat o kącie łamiącym 60 stopni rozdziela czerwień (47,4 stopnia) od fioletu (51,0 stopni) na pełny wachlarz tęczy.',
    zgrzytDogmatu:
      'Podręcznikowa opowieść o pojedynczych fotonach „pędzących z pełną prędkością między atomami i połykanych po drodze” nie wyjaśnia, dlaczego wiązka nie rozpryskuje się losowo we wszystkie strony, lecz zachowuje spójny kierunek i fazę.',
  },
  {
    id: 'diament',
    nazwa: 'Diament krystaliczny (gęsta sieć węglowa)',
    krotkaNazwa: 'Diament',
    wspolczynnikCzerwien: 2.41,
    wspolczynnikZielen: 2.419,
    wspolczynnikFiolet: 2.465,
    predkoscGrupowaKmS: 114000.0,
    predkoscGrupowaOpis: '123 932,4 km/s fazowo, ok. 114 000 km/s grupowo',
    barwaPaska: '#ec4899',
    opisFizyczny:
      'Gęsto upakowana sieć krystaliczna węgla hamuje światło niemal dwa i pół raza, a kąt granicznego uwięzienia światła wewnątrz kamienia spada do zaledwie 24,4 stopnia. Między barwą czerwoną a fioletową powstaje różnica prędkości 2 775,6 kilometra na sekundę.',
    zgrzytDogmatu:
      'Bezpośredni dowód, że prędkość światła zależy wprost od gęstości i sprężystości polowej nośnika — im większy opór ośrodka, tym silniejsze spowolnienie i ciaśniejsze uwięzienie promieni.',
  },
  {
    id: 'kondensat',
    nazwa: 'Ultrazimny kondensat Bosego–Einsteina atomów sodu (doświadczenie Lene Hau)',
    krotkaNazwa: 'Kondensat sodu',
    wspolczynnikCzerwien: 1.0001,
    wspolczynnikZielen: 1.0001,
    wspolczynnikFiolet: 1.0001,
    predkoscGrupowaKmS: 0.017,
    predkoscGrupowaOpis: '0,017 km/s (17 metrów na sekundę — tempo roweru), a nawet pełne zatrzymanie 0 m/s',
    barwaPaska: '#10b981',
    czyKondensat: true,
    opisFizyczny:
      'W chmurze atomów sodu schłodzonej w pobliżu zera kelwinów zjawisko elektromagnetycznie wzbudzonej przezroczystości tworzy tak strome nachylenie oporu względem częstotliwości, że prędkość grupowa paczki światła spada do 17 metrów na sekundę, impuls ściska się z kilometra do ułamka milimetra, a po wyłączeniu wiązki sterującej zostaje całkowicie zatrzymany i ponownie uwolniony.',
    zgrzytDogmatu:
      'Obnaża różnicę między wyidealizowaną prędkością fazową a rzeczywistą prędkością grupową impulsu. W raportach o mezosferze podnosi się pytanie, czy zimne domeny lodowo-plazmowe nie potrafią podobnie opóźniać sygnałów telemetrycznych, co algorytmy przeliczają automatycznie na zawyżony dystans.',
  },
];

interface KartaSprzecznosci {
  numer: string;
  tytul: string;
  coTwierdziNurt: string;
  gdzieZgrzyt: string;
  odczytLubFakt: string;
}

const OSIEM_SPRZECZNOSCI: KartaSprzecznosci[] = [
  {
    numer: '01',
    tytul: 'Refrakcja „za słaba” dla tarczy Słońca, lecz „potężna” przy zaćmieniu Księżyca',
    coTwierdziNurt:
      'Przy obserwacji dużego Słońca lub Księżyca nad horyzontem podręczniki twierdzą, że refrakcja powietrza nie powiększa tarczy w poziomie, tylko lekko spłaszcza ją w pionie, więc całe zjawisko zrzuca się na złudzenie psychologiczne w mózgu.',
    gdzieZgrzyt:
      'Gdy jednak trzeba wyjaśnić oświetlenie i rozmiar cienia Ziemi na orbicie Księżyca, ta sama atmosfera zamienia się w silną soczewkę zbieżną o podwójnym ugięciu przekraczającym 68 minut kątowych, a katalogi zaćmień dopisują jeszcze 75 do 86,9 kilometra nieprzezroczystej łaty cienia w niemal pustej mezosferze.',
    odczytLubFakt:
      'Przy horyzoncie droga światła przez warstwy powietrza wydłuża się około czterdziestokrotnie, a dolna i górna krawędź tarczy przechodzą przez różne gradienty gęstości i wilgotności.',
  },
  {
    numer: '02',
    tytul: 'Słowo „próżnia” (nicość) obdarzone oporem 377 omów i energią',
    coTwierdziNurt:
      'Przestrzeń kosmiczną nazywa się próżnią, jednocześnie przypisując jej mierzalną pojemność elektryczną, indukcyjność magnetyczną, opór falowy około 377 omów, energię punktu zerowego oraz zdolność do wyginania się pod wpływem masy.',
    gdzieZgrzyt:
      'Nicość nie może mieć pojemności, oporu ani drgań. Rozbieżność między wyliczoną gęstością energii tej „próżni” a obserwacjami kosmologicznymi sięga 120 rzędów wielkości — to największy rozjazd liczbowy w dziejach fizyki.',
    odczytLubFakt:
      'Wypompowana komora w laboratorium wciąż przenosi fale elektromagnetyczne ze skończonym oporem falowym i wykazuje docisk blisko ustawionych płytek metalowych (zjawisko Casimira), co wskazuje na realną, ciągłą matrycę ośrodka.',
  },
  {
    numer: '03',
    tytul: 'Stała prędkość światła zabetonowana definicją metra z 1983 roku',
    coTwierdziNurt:
      'Prędkość światła przedstawia się jako najdokładniej zmierzoną i niezmienną wielkość w przyrodzie, równą dokładnie 299 792 458 metrów na sekundę.',
    gdzieZgrzyt:
      'W 1983 roku zdefiniowano sam metr jako drogę światła w ułamku sekundy. Od tej chwili prędkość światła stała się umową prawną — gdyby światło fizycznie zwolniło, zdefiniowany nim metr skróciłby się w tej samej chwili, ukrywając zmianę. Co więcej, nigdy nie zmierzono prędkości światła w jedną stronę bez lustra.',
    odczytLubFakt:
      'Każdy pomiar w obie strony uśrednia drogę tam i z powrotem; założenie równości obu kierunków jest wyłącznie konwencją synchronizacji zegarów, a nie surowym odczytem przyrządu.',
  },
  {
    numer: '04',
    tytul: '„Zamarzanie w 2000 stopniach” i koniec pomiarów stykowych na 35–40 km',
    coTwierdziNurt:
      'Wykresy atmosfery przypisują termosferze temperaturę od 1500 do 2500 stopni Celsjusza, dodając zarazem, że wystawiona tam dłoń natychmiast by zamarzła.',
    gdzieZgrzyt:
      'Termometry dotykowe na balonach kończą pracę na 35–40 kilometrach, gdzie pęka lateks. Powyżej tej granicy nie ma bezpośredniego pomiaru ciepła — opadające kule wymagają zgadywania temperatury startowej na górze profilu, a satelitarna radiometria dwutlenku węgla przy 15 mikrometrach pracuje poza równowagą zderzeniową i opiera się na wstrzykiwanych bibliotekach modeli.',
    odczytLubFakt:
      'Temperatura jest miarą bezładnego szumu zderzeń gęstego ośrodka. Przeliczanie energii pojedynczych szybkich jonów i wzbudzeń plazmy na tysiące stopni Celsjusza to błąd kategoryzacji pojęć.',
  },
  {
    numer: '05',
    tytul: 'Opóźnienie i ugięcie przy Słońcu: „krzywizna metryki” zamiast optyki plazmy',
    coTwierdziNurt:
      'Przesunięcie położenia gwiazd przy krawędzi Słońca (1919) oraz wydłużenie czasu powrotu sygnału radarowego mijającego Słońce (opóźnienie Shapiro) podaje się jako bezpośredni dowód wyginania czterowymiarowej czasoprzestrzeni.',
    gdzieZgrzyt:
      'Promień światła i sygnał radiowy mijający Słońce nie leci przez nicość, lecz przebija się przez potężną, gorącą, namagnesowaną koronę plazmową o zmiennej gęstości elektronów, która z samej optyki falowej fizycznie zwalnia paczkę grupową i zakrzywia tor fali.',
    odczytLubFakt:
      'Rozdzielenie wkładu plazmy koronalnej od postulowanej krzywizny geometrycznej wymaga założenia z góry dokładnego rozkładu gęstości korony, której nigdy nie dotknięto czujnikiem w pełnym przekroju.',
  },
  {
    numer: '06',
    tytul: 'Foton bez masy, który pcha żagle, ugina się i nie ucieka z czarnej dziury',
    coTwierdziNurt:
      'Foton ma zerową masę spoczynkową, ale przenosi pęd mechaniczny (ciśnienie światła), skręca w polu masy i zostaje uwięziony za horyzontem zdarzeń czarnej dziury.',
    gdzieZgrzyt:
      'Jednocześnie w tej samej teorii zmiana pola grawitacyjnego nie może rozchodzić się szybciej od światła, a mimo to „przyciąganie” masy zamkniętej wewnątrz horyzontu zdarzeń swobodnie wychodzi na zewnątrz i utrzymuje na orbitach okoliczne gwiazdy.',
    odczytLubFakt:
      'Ciśnienie promieniowania jest mierzalnym impulsem falowym przekazywanym powierzchni w ośrodku — zachowaniem typowym dla fali sprężystej, a nie dla bezmasowej kulki lecącej w nicości.',
  },
  {
    numer: '07',
    tytul: 'Globalny obwód elektryczny 250–400 tys. woltów bez zewnętrznego zasilacza',
    coTwierdziNurt:
      'Między górną warstwą jonosfery a powierzchnią Ziemi utrzymuje się stałe napięcie 250 do 400 tysięcy woltów i stały prąd pogody około 2000 amperów. Rolę jedynej baterii przypisuje się tarciu kropelek wody i kryształków lodu w chmurach burzowych.',
    gdzieZgrzyt:
      'Aby w chmurze doszło do rozdzielenia ładunków i zapłonu wyładowania o długości kilkunastu kilometrów, chmura sama wymaga już obecnego pola elektrycznego w atmosferze. Do tego czerwone duszki i błękitne strumienie biją ze szczytów chmur prosto w górę, ku mezosferze, zamiast szukać uziemienia w gruncie.',
    odczytLubFakt:
      'W słoneczny dzień przy gruncie mierzy się stały pionowy gradient napięcia rzędu stu woltów na metr wysokości, a cały układ reaguje natychmiastowo na rozbłyski słoneczne i zaburzenia magnetyczne.',
  },
  {
    numer: '08',
    tytul: 'Przeliczanie opóźnienia czasu na dystans 149,6 mln km bez pełnego oporu ośrodka',
    coTwierdziNurt:
      'Odległość do Wenus i skalę całej jednostki astronomicznej wyznaczono z czasu powrotu echa radarowego, mnożąc połowę czasu przelotu przez stałą prędkość światła z pustki.',
    gdzieZgrzyt:
      'Impuls radarowy jest paczką falową biegnącą z prędkością grupową przez zjonizowaną termosferę, naładowane zimne domeny mezosfery oraz plazmę międzyplanetarną. Każde nieujęte spowolnienie grupowe ośrodka zamienia się w takim rachunku w sztucznie powiększoną odległość geometryczną.',
    odczytLubFakt:
      'Odbiorniki radiowe na Ziemi od dziesięcioleci rejestrują wyraźną zależność czasu dotarcia sygnałów z pulsarów i satelitów od częstotliwości fali — niższe częstotliwości docierają później, bo ośrodek kosmiczny jest dyspersyjny.',
  },
];

type GrupaKataloguId =
  | 'wszystkie'
  | 'interferometria'
  | 'tautologie'
  | 'osrodki'
  | 'ksiezyc'
  | 'horyzont'
  | 'termodynamika'
  | 'elektrodynamika'
  | 'kosmologia';

interface WpisKataloguOtw {
  id: string;
  grupa: Exclude<GrupaKataloguId, 'wszystkie'>;
  punktyZrodlowe: string;
  tytul: string;
  obserwacja: string;
  zgrzytOtw: string;
  watekOsrodkowy: string;
}

const GRUPY_KATALOGU: Array<{ id: GrupaKataloguId; etykieta: string }> = [
  { id: 'wszystkie', etykieta: 'Wszystkie (32)' },
  { id: 'interferometria', etykieta: 'Interferometria' },
  { id: 'tautologie', etykieta: 'Tautologie STW/OTW' },
  { id: 'osrodki', etykieta: 'Optyka ośrodków' },
  { id: 'ksiezyc', etykieta: 'Księżyc i zaćmienia' },
  { id: 'horyzont', etykieta: 'Promienie, lód i woda' },
  { id: 'termodynamika', etykieta: 'Górne warstwy' },
  { id: 'elektrodynamika', etykieta: 'Prądy i wiry' },
  { id: 'kosmologia', etykieta: 'Skala wielka' },
];

const WPISY_KATALOGU_OTW: WpisKataloguOtw[] = [
  // 1. Interferometria
  {
    id: 'k-sagnac',
    grupa: 'interferometria',
    punktyZrodlowe: 'Pkt 44, 209, 357',
    tytul: 'Doświadczenie Sagnaca (1913) i żyroskopy pierścieniowe',
    obserwacja:
      'Dwie wiązki światła wysłane w przeciwnych kierunkach po obwodzie obracającego się pierścienia wracają do detektora w różnym czasie, dając mierzalne przesunięcie prążków interferencyjnych.',
    zgrzytOtw:
      'W układzie obracającym się względna prędkość światła względem biegnącego detektora zachowuje się jak prędkość dodawana i odejmowana od prędkości obrotu, co podważa potoczny obraz jednakowego tempa światła w każdą stronę.',
    watekOsrodkowy:
      'Trzeba dokładnie rozdzielić, czy prążki wykrywają obrót samego pierścienia względem nieruchomej matrycy, czy rotację wirowego ośrodka nad nieruchomym podłożem.',
  },
  {
    id: 'k-mgp',
    grupa: 'interferometria',
    punktyZrodlowe: 'Pkt 213, 214, 357',
    tytul: 'Interferometr Michelsona–Gale’a–Pearsona (1925) oraz pomiary Millera',
    obserwacja:
      'Wielki naziemny interferometr w rurach odpompowanych z powietrza wykrył stałe przesunięcie prążków na osi wschód–zachód, a wieloletnie pomiary Daytona Millera na górze Wilson pokazywały sezonowe wahania rzędu kilku kilometrów na sekundę.',
    zgrzytOtw:
      'Podczas gdy zerowy wynik z 1887 roku uznano za dowód braku nośnika światła, niezerowy wynik rotacyjny z 1925 roku oraz wysokość pomiarów Millera zostały zepchnięte na margines lub objaśnione jako zwykły błąd termiczny.',
    watekOsrodkowy:
      'Porównanie braku wykrycia szybkiego ruchu orbitalnego z wyraźnym sygnałem obrotowym 15 stopni na godzinę pozostaje jednym z najciekawszych punktów styku między optyką a geometrią układu.',
  },
  {
    id: 'k-fizeau',
    grupa: 'interferometria',
    punktyZrodlowe: 'Pkt 212',
    tytul: 'Wleczenie światła w płynącej wodzie (doświadczenie Fizeau)',
    obserwacja:
      'Światło przepuszczone przez strumień płynącej wody biegnie szybciej z prądem cieczy niż pod prąd, wykazując częściowe wleczenie fali przez ruchomy ośrodek.',
    zgrzytOtw:
      'Relatywistyka zastąpiła fizyczny mechanizm wleczenia fali w nośniku czysto matematycznym wzorem na nieliniowe składanie prędkości.',
    watekOsrodkowy:
      'Bezpośrednie potwierdzenie, że ruch materialnego ośrodka zmienia tempo rozchodzenia się fali świetlnej względem laboratorium.',
  },
  {
    id: 'k-airy-gps',
    grupa: 'interferometria',
    punktyZrodlowe: 'Pkt 65, 211, 218, 254',
    tytul: 'Teleskop wodny Airy’ego (1871) oraz poprawka Sagnaca w nawigacji',
    obserwacja:
      'Napełnienie teleskopu wodą spowalniającą światło nie wymagało dodatkowego pochylenia tubusa przy obserwacji aberracji gwiazd; jednocześnie w systemach nawigacji satelitarnej trzeba na stałe wpisywać poprawkę Sagnaca między sygnałem na wschód a sygnałem na zachód.',
    zgrzytOtw:
      'Bez sprzętowej poprawki uwzględniającej różny czas dotarcia fali w stronę wschodnią i zachodnią wskazania położenia rozjechałyby się o dziesiątki metrów w kilka minut.',
    watekOsrodkowy:
      'Zestawienie obu wyników każe pytać, co dokładnie porusza się względem lokalnej matrycy optycznej i na jakiej wysokości zaczyna się ewentualny ślizg warstw.',
  },
  // 2. Tautologie STW/OTW
  {
    id: 'k-metr1983',
    grupa: 'tautologie',
    punktyZrodlowe: 'Pkt 215, 250, 303',
    tytul: 'Prawna definicja metra z 1983 roku jako zamknięte koło',
    obserwacja:
      'Od 1983 roku wzorzec metra nie jest już prętem ani liczbą długości fali kryptonu, lecz częścią drogi przebytej przez światło w ułamku sekundy.',
    zgrzytOtw:
      'Taki zapis usuwa stałość prędkości światła spod kontroli eksperymentalnej: każda rzeczywista zmiana tempa światła automatycznie rozciąga lub skraca samą linijkę pomiarową.',
    watekOsrodkowy:
      'W badaniach zmienności ośrodka trzeba korzystać z niezależnych wzorców materialnych i interferometrii porównawczej różnych pasm częstotliwości.',
  },
  {
    id: 'k-jednokierunkowa',
    grupa: 'tautologie',
    punktyZrodlowe: 'Pkt 210, 304',
    tytul: 'Brak pomiaru jednokierunkowej prędkości światła',
    obserwacja:
      'Wszystkie klasyczne pomiary prędkości światła opierają się na odbiciu od lustra i powrocie do tego samego zegara.',
    zgrzytOtw:
      'Aby zmierzyć przelot w jedną stronę, trzeba zsynchronizować dwa oddalone zegary, co wymaga wysłania sygnału o znanej już prędkości. Równość prędkości w obie strony jest umową, a nie zmierzonym faktem.',
    watekOsrodkowy:
      'Otwiera drogę do badania anizotropii kierunkowej w ośrodku — szczególnie wzdłuż i w poprzek linii ziemskiego pola magnetycznego.',
  },
  {
    id: 'k-dingle',
    grupa: 'tautologie',
    punktyZrodlowe: 'Pkt 136, 195, 238, 242',
    tytul: 'Obustronny paradoks zegarów (zarzut Herberta Dingle’a)',
    obserwacja:
      'Zegary atomowe w ruchu oraz na różnych wysokościach nad ziemią wykazują mierzalne różnice tempa chodu.',
    zgrzytOtw:
      'Jeśli ruch względny jest w pełni symetryczny, każdy z dwóch mijających się obserwatorów musi uznać zegar drugiego za wolniejszy; teorię ratuje się dopiero dopisaniem niesymetrycznego przyspieszenia na zakręcie.',
    watekOsrodkowy:
      'W ujęciu ośrodkowym spowolnienie pracy zegara atomowego wynika ze wzrostu oporu i gęstości pola działającego na drgania atomów, a nie z „wyginania samego pojęcia czasu”.',
  },
  {
    id: 'k-skrocenie',
    grupa: 'tautologie',
    punktyZrodlowe: 'Pkt 24, 79, 191, 236, 301',
    tytul: 'Uprzedmiotowienie czasoprzestrzeni i skrócenie sprzętu bez siły',
    obserwacja:
      'W metalurgii i mechanice ciał stałych żadne ciało nie skraca się ani nie odkształca bez realnego nacisku mechanicznego lub zmiany temperatury.',
    zgrzytOtw:
      'Aby zachować stałość wyniku w równaniach, wprowadzono kurczenie się długości ramion przyrządu w kierunku ruchu oraz wyginanie niematerialnej siatki współrzędnych zwanej czasoprzestrzenią.',
    watekOsrodkowy:
      'Zastąpienie abstrakcyjnej krzywizny współrzędnych fizycznym gradientem gęstości i napięcia ośrodka przywraca zwykły ciąg przyczynowo-skutkowy.',
  },
  // 3. Optyka ośrodków
  {
    id: 'k-pryzmat-diament',
    grupa: 'osrodki',
    punktyZrodlowe: 'Pkt 261, 262, 263, 266, 270',
    tytul: 'Spowolnienie i rozszczepienie w pryzmacie, wodzie i diamencie',
    obserwacja:
      'W wodzie światło zwalnia do 224 900 km/s, w szkle do 185 000 km/s, w diamencie do 123 932 km/s, a różne barwy biegną przez ten sam kryształ z prędkościami różniącymi się o tysiące kilometrów na sekundę.',
    zgrzytOtw:
      'Tłumaczenie, że fotony ciągle lecą ze stałą prędkością między atomami i są tylko chwilowo pochłaniane, nie tłumaczy spójności fazy ani dokładnego kierunku załamania fali.',
    watekOsrodkowy:
      'Zależność prędkości i długości fali od gęstości i budowy ośrodka jest cechą ciągłej fali polaryzacyjnej, a nie bezmasowego pocisku.',
  },
  {
    id: 'k-bec-hau',
    grupa: 'osrodki',
    punktyZrodlowe: 'Pkt 232, 264',
    tytul: 'Zatrzymanie światła w kondensacie Bosego–Einsteina (Lene Hau)',
    obserwacja:
      'W ultrazimnym obłoku atomów sodu paczka świetlna zwalnia do 17 metrów na sekundę, ulega tysiąckrotnemu ściśnięciu przestrzennemu, a nawet zatrzymuje się całkowicie i daje się ponownie wypuścić.',
    zgrzytOtw:
      'Pokazuje drastyczną przepaść między podręcznikowym hasłem o niezmiennym tempie światła a zachowaniem rzeczywistej paczki falowej w silnie dyspersyjnym ośrodku.',
    watekOsrodkowy:
      'Kluczowe odniesienie dla badania chłodnych, naładowanych warstw mezosfery na granicy 80–85 kilometrów.',
  },
  {
    id: 'k-czerenkow-kalcyt',
    grupa: 'osrodki',
    punktyZrodlowe: 'Pkt 229, 265, 268',
    tytul: 'Promieniowanie Czerenkowa oraz dwójłomność kryształów kalcytu i lodu',
    obserwacja:
      'W wodzie reaktorowej szybkie elektrony wyprzedzają falę świetlną, tworząc niebieski stożek uderzeniowy; w kalcycie i lodzie jeden promień rozdziela się na dwa biegi o różnych prędkościach zależnie od polaryzacji.',
    zgrzytOtw:
      'W jednym i tym samym punkcie kryształu światło ma jednocześnie dwie różne prędkości, co dowodzi, że tempo fali dyktuje kierunkowa struktura ośrodka.',
    watekOsrodkowy:
      'W naszym module Pola Magnetyczne analogiczna dwójłomność powstaje w cieczy z mikroigłami natychmiast po przyłożeniu magnesu.',
  },
  {
    id: 'k-magic-nimtz',
    grupa: 'osrodki',
    punktyZrodlowe: 'Pkt 216, 233, 246, 255, 286, 307, 308',
    tytul: 'Opóźnienie rozbłysków gamma (teleskop MAGIC), tunelowanie Nimtza i strefa bliska anten',
    obserwacja:
      'W obserwacji rozbłysku gamma Markarian 501 fotony wyższej energii dotarły około 4 minuty później niż niższej; w doświadczeniach mikrofalowych przez zwężone bariery i w polu bliskim anten faza lub impuls zachowują się niezgodnie z prostym limitem dalekiego pola.',
    zgrzytOtw:
      'Założenie, że cały zakres widma — od kilometrowych fal radiowych po promieniowanie gamma — biegnie przez kosmos z identyczną prędkością bez dyspersji, zderza się z oporem rzeczywistej plazmy.',
    watekOsrodkowy:
      'Wskazuje na potrzebę rozróżnienia rozchodzenia fal poprzecznych, naprężeń pola bliskiego oraz dyspersji ośrodka w zależności od częstotliwości.',
  },
  // 4. Księżyc i zaćmienia
  {
    id: 'k-ksiezyc-brzegi',
    grupa: 'ksiezyc',
    punktyZrodlowe: 'Pkt 1, 3, 7, 10',
    tytul: 'Równomierna jasność tarczy Księżyca w pełni i dzienny błękit tła',
    obserwacja:
      'Księżyc w pełni świeci niemal jednolicie od środka aż po sam brzeg mimo sferycznej krzywizny i ciemnego pyłu regolitowego, a za dnia nieoświetlona część sierpa zlewa się z błękitem nieba zamiast tworzyć ciemny krążek.',
    zgrzytOtw:
      'Zwykła matowa kula oświetlona z jednej strony powinna wyraźnie ciemnieć ku krawędziom; główny nurt tłumaczy to specjalną chropowatością pyłu i jasnym rozpraszaniem atmosfery przed tarczą.',
    watekOsrodkowy:
      'Warto zestawić fotometrię powierzchniową Księżyca z optyką rozproszonej poświaty i falowodowym obrazem rdzenia badanym w Dzienniku Magnetyka.',
  },
  {
    id: 'k-selenelion',
    grupa: 'ksiezyc',
    punktyZrodlowe: 'Pkt 12, 13, 14',
    tytul: 'Zjawisko selenelionu podczas całkowitego zaćmienia Księżyca',
    obserwacja:
      'Podczas części całkowitych zaćmień Księżyca obserwator na horyzoncie widzi jednocześnie nad linią widnokręgu zarówno Słońce, jak i w pełni zaćmiony, czerwony Księżyc.',
    zgrzytOtw:
      'W czystej geometrii prostych promieni bryła Ziemi musiałaby leżeć poniżej prostej łączącej oba ciała; model ratuje to podwójną refrakcją horyzontalną podnoszącą oba obrazy ponad geometryczny horyzont.',
    watekOsrodkowy:
      'Wymaga porównania dokładnej wysokości pozornej obu tarcz z realnym profilem ugięcia dolnych 12 kilometrów troposfery dla konkretnej daty i pogody.',
  },
  {
    id: 'k-dzienne-fazy',
    grupa: 'ksiezyc',
    punktyZrodlowe: 'Pkt 9, 185',
    tytul: 'Pozorny kąt oświetlenia dziennego sierpa Księżyca',
    obserwacja:
      'Gdy Słońce i Księżyc są jednocześnie widoczne na dziennym niebie, oś oświetlonej części sierpa często wydaje się celować wyżej ponad Słońce niż sugeruje prosta kreska na zdjęciu.',
    zgrzytOtw:
      'Model kulisty tłumaczy to rzutem wielkiego koła na sferze niebieskiej (złudzenie nachylenia łuku), podczas gdy na płaskim kadrze kamery linia łącząca oba obiekty bywa wyraźnie rozbieżna.',
    watekOsrodkowy:
      'Do sprawdzenia bezpośrednio w naszej kamerze obserwatora Księżyca w dziale Model NASA oraz w widoku Dysku 3D.',
  },
  {
    id: 'k-allais',
    grupa: 'ksiezyc',
    punktyZrodlowe: 'Pkt 46, 84, 354, 405',
    tytul: 'Efekt Allaisa na wahadłach mechanicznych i nagły spadek wiatru przy zaćmieniu',
    obserwacja:
      'Maurice Allais (1954) i część późniejszych obserwatorów rejestrowała nagłe odchylenia płaszczyzny wahań wahadła parastożkowego w trakcie całkowitych zaćmień Słońca, a meteorolodzy notują szybkie cichnięcie wiatru przy wejściu cienia.',
    zgrzytOtw:
      'Klasyczna grawitacja przewiduje podczas zaćmienia zmiany o wiele rzędów wielkości za małe, by poruszyć wahadło, więc efekt bywa zbywany jako przypadkowy przeciąg lub błąd aparatury.',
    watekOsrodkowy:
      'Spójny z pytaniem o sprzężenie elektromagnetyczne i zmianę ciśnienia ośrodka przy ustawieniu Słońca, Księżyca i Ziemi w jednej linii.',
  },
  // 5. Horyzont, lód i woda
  {
    id: 'k-krepuskularne',
    grupa: 'horyzont',
    punktyZrodlowe: 'Pkt 19, 121, 178, 183, 469',
    tytul: 'Szeroki wachlarz promieni słonecznych przed zachodem i zbieganie po przeciwnej stronie',
    obserwacja:
      'Snopy światła przedzierające się przez szczeliny w chmurach przed zachodem Słońca rozchodzą się pod szerokim kątem w dół, czego nie widać w południe; czasem po przeciwnej stronie nieba zbiegają się ponownie ku widnokręgowi.',
    zgrzytOtw:
      'Oficjalnie uznaje się to wyłącznie za perspektywę równoległych torów kolejowych, pomijając wpływ czterdziestokrotnego wydłużenia drogi światła przez ukośną ozonosferę, aerozole i dyfrakcję na krawędziach chmur.',
    watekOsrodkowy:
      'Kluczowy wątek zgłoszony przez Użytkownika — wymaga sprawdzenia udziału górnego rozszczepienia, ugięcia szczelinowego oraz lokalnej paralaksy.',
  },
  {
    id: 'k-sundogs',
    grupa: 'horyzont',
    punktyZrodlowe: 'Pkt 70, 100',
    tytul: 'Słońca poboczne i pionowe słupy świetlne na kryształkach lodu',
    obserwacja:
      'Płaskie sześciokątne płytki lodu zawieszone w powietrzu tworzą symetryczne plamy po bokach Słońca pod kątem około 22 stopni oraz pionowe świetliste słupy, które przesuwają się razem z obserwatorem.',
    zgrzytOtw:
      'To ten sam mechanizm pryzmatyczny i osobistej paralaksy, który w laboratorium odtwarza nasze Szkło Prążkowane — dowód, jak silnie mikrokryształy lodu przekształcają pozorny obraz źródła światła.',
    watekOsrodkowy:
      'Pozwala bezpośrednio porównać zachowanie kryształków lodu w troposferze (cirrus) i w mezosferze (obłoki srebrzyste 80–85 km).',
  },
  {
    id: 'k-slup-wody',
    grupa: 'horyzont',
    punktyZrodlowe: 'Pkt 148, 187',
    tytul: 'Wąski słup odblasku na wodzie podążający za okiem obserwatora',
    obserwacja:
      'Odbicie Słońca lub Księżyca na pofalowanej tafli morza tworzy prosty, wąski pas świetlny biegnący dokładnie do stóp każdego patrzącego z osobna.',
    zgrzytOtw:
      'Pokazuje, że oko ludzkie nigdy nie widzi „obiektywnego rzutu na nieruchomy ekran”, lecz wyławia wyłącznie te mikropowierzchnie (fale wody, rowki szkła, igły zawiesiny), których kąt odbicia trafia prosto w źrenicę.',
    watekOsrodkowy:
      'Bezpośredni pomost między doświadczeniem z ruchem głowy na Szkle Prążkowanym a obserwacją nieba i horyzontu morskiego.',
  },
  {
    id: 'k-podczerwien',
    grupa: 'horyzont',
    punktyZrodlowe: 'Pkt 48, 49, 179, 180',
    tytul: 'Dalekie ujęcia gór w podczerwieni (400–500 km) i stabilne obrazy za horyzontem',
    obserwacja:
      'Fotografie w bliskiej podczerwieni, która znacznie słabiej ulega rozpraszaniu na cząsteczkach powietrza niż światło niebieskie, rejestrują ostre, nieodwrócone zarysy szczytów oddalonych o kilkaset kilometrów.',
    zgrzytOtw:
      'Zjawisko często objaśnia się wyjątkową inwersją termiczną podnoszącą promień ponad krzywiznę, jednak przy bardzo silnych inwersjach obraz ulega poszarpaniu lub odwróceniu, podczas gdy część ujęć pozostaje spokojna i wyraźna.',
    watekOsrodkowy:
      'Wymaga oddzielenia rzeczywistego zasięgu przejrzystości pasma podczerwonego od granicznych profili temperatury i ciśnienia nad wodą.',
  },
  // 6. Górne warstwy
  {
    id: 'k-gradient-cisnien',
    grupa: 'termodynamika',
    punktyZrodlowe: 'Pkt 31, 118, 168, 422, 431',
    tytul: 'Styk ciśnienia 1013 hPa z rozrzedzoną przestrzenią kosmiczną',
    obserwacja:
      'Ciśnienie powietrza spada wykładniczo wraz z wysokością od 1013 hPa przy ziemi do ułamków paskala w mezosferze, zachowując przy tym wyraźne warstwy inwersyjne (tropopauza, stratopauza, mezopauza).',
    zgrzytOtw:
      'W laboratorium utrzymanie gazu pod ciśnieniem obok wypompowanej komory wymaga fizycznej ścianki; w kosmologii funkcję przegrody pełni wyłącznie równowaga między siłą ciążenia a ruchem cieplnym cząsteczek, mimo że najlżejsze gazy (wodór, hel) wykazują stałą ucieczkę.',
    watekOsrodkowy:
      'Zmusza do porównania klasycznej równowagi hydrostatycznej z rolą pola magnetycznego, powłok plazmowych i zewnętrznego docisku matrycy.',
  },
  {
    id: 'k-termosfera-cieplo',
    grupa: 'termodynamika',
    punktyZrodlowe: 'Pkt 33, 171, 375, 407, 433',
    tytul: 'Termosfera 1500–2500°C po stronie nocnej i brak topnienia powłok',
    obserwacja:
      'Obiekty poruszające się na dużych wysokościach zbudowane z aluminium (topnienie około 660°C) i tworzyw sztucznych nie ulegają stopieniu, mimo że podręczniki przypisują tej warstwie tysiące stopni.',
    zgrzytOtw:
      'Używanie makroskopowego słowa „temperatura” wobec skrajnie rozrzedzonej plazmy wyładowczej i zjonizowanego gazu prowadzi do sprzeczności językowej i fizycznej.',
    watekOsrodkowy:
      'W pełni zgodne z rozróżnieniem na zimną plazmę wyładowczą pod napięciem elektrycznym oraz na właściwy szum cieplny gęstej materii.',
  },
  {
    id: 'k-knudsen',
    grupa: 'termodynamika',
    punktyZrodlowe: 'Raporty z dysku: liczba Knudsena',
    tytul: 'Bariera akustyczna i załamanie mechaniki gazu ciągłego',
    obserwacja:
      'W górnej stratosferze i mezosferze fale dźwiękowe przestają się rozchodzić w górę, zamieniając się w fale zanikające lub prowadzone poziomo w kanałach termicznych.',
    zgrzytOtw:
      'Pokazuje, że już kilkadziesiąt kilometrów nad ziemią kończą się klasyczne równania ciągłego płynu i zaczyna się reżim swobodnych zderzeń oraz zjawisk elektryczno-plazmowych.',
    watekOsrodkowy:
      'Granica przejścia od ośrodka gazowego do zdominowanego przez pole elektromagnetyczne pokrywa się ze strefą obłoków srebrzystych i turbopauzy (85–100 km).',
  },
  {
    id: 'k-nlc-82km',
    grupa: 'termodynamika',
    punktyZrodlowe: 'Pkt 420 + raporty mezosferyczne',
    tytul: 'Świecące w nocy obłoki lodowe mezosfery (80–85 km)',
    obserwacja:
      'Latem na średnich i wysokich szerokościach w głębokim zmierzchu świecą srebrzysto-błękitne obłoki kryształków lodu na wysokości około 82 kilometrów, dając równocześnie wyjątkowo silne echa radarowe.',
    zgrzytOtw:
      'Zestawienie ich wysokości z katalogową łatą cienia Ziemi (75 do 86,9 kilometra) oraz skrajnym mrozem poniżej minus 140 stopni ujawnia, że mezopauza nie jest martwą, jednorodną pustką optyczną.',
    watekOsrodkowy:
      'Warto badać te kryształki jednocześnie jako warstwę soczewkująco-rozpraszającą oraz naładowany ekran plazmowo-lodowy.',
  },
  // 7. Elektrodynamika i wiry
  {
    id: 'k-kondensator',
    grupa: 'elektrodynamika',
    punktyZrodlowe: 'Pkt 392, 393, 394, 442, 443, 446',
    tytul: 'Kondensator Ziemia–Jonosfera i granica przebicia powietrza',
    obserwacja:
      'Czyste powietrze wymaga około trzech milionów woltów na metr do przebicia iskrowego, a mimo to pioruny biją na kilkanaście kilometrów (także poziomo z jasnego nieba) przy stałym polu pogody około 100 woltów na metr.',
    zgrzytOtw:
      'Zwykłe tarcie kropel wody i kryształków lodu ma trudność z wytworzeniem w skali sekundy tak wielkich napięć i całkowitego prądu globalnego bez zewnętrznego pola polaryzującego.',
    watekOsrodkowy:
      'Wskazuje na ciągły, czynny obwód elektryczny między jonosferą a powierzchnią Ziemi zasilany przepływem w przestrzeni.',
  },
  {
    id: 'k-duszki',
    grupa: 'elektrodynamika',
    punktyZrodlowe: 'Pkt 396, 398, 444',
    tytul: 'Czerwone duszki i błękitne strumienie bijące w górę do mezosfery',
    obserwacja:
      'Nad szczytami chmur burzowych rozbłyskują na wysokości 40–90 kilometrów potężne wyładowania plazmowe skierowane pionowo w górę ku jonosferze.',
    zgrzytOtw:
      'Obala obraz burzy jako zjawiska zamkniętego wyłącznie między spodem chmury a gruntem — chmura zachowuje się jak ogniwo pośrednie w pionowym kanale między ziemią a górnym sklepieniem plazmowym.',
    watekOsrodkowy:
      'Łączy zjawiska burzowe bezpośrednio ze strefą mezopauzy (80–90 km), gdzie wiszą naładowane kryształki lodu.',
  },
  {
    id: 'k-schumann',
    grupa: 'elektrodynamika',
    punktyZrodlowe: 'Pkt 400, 447',
    tytul: 'Rezonans fal stojących Schumanna (7,83 herca)',
    obserwacja:
      'Między powierzchnią Ziemi a dolną jonosferą utrzymuje się stały rezonans fal elektromagnetycznych o częstotliwości podstawowej około 7,83 herca i kolejnych wyższych składowych.',
    zgrzytOtw:
      'Utrzymanie wyraźnego rezonansu fal stojących wymaga skutecznej, dobrze odbijającej górnej powłoki przewodzącej na całej rozciągłości układu.',
    watekOsrodkowy:
      'Potwierdza istnienie spójnej wnęki falowodowej między powierzchnią a jonosferą, zdolnej prowadzić fale długie wokół całej Ziemi.',
  },
  {
    id: 'k-soczewkowate-lejki',
    grupa: 'elektrodynamika',
    punktyZrodlowe: 'Pkt 387, 388, 391, 397, 456, 463',
    tytul: 'Chmury soczewkowate, piorun kulisty i zwarte lejki trąb powietrznych',
    obserwacja:
      'Chmury soczewkowate potrafią godzinami stać nieruchomo nad szczytami w silnym wietrze; lejki trąb zachowują ostrą, zwężoną granicę; piorun kulisty unosi się jak spójny węzeł świetlny.',
    zgrzytOtw:
      'Sama bezładna mieszanina ciepłego i zimnego gazu nie wyjaśnia łatwo, dlaczego lejki utrzymują tak ostre ściany bez natychmiastowego rozmycia na boki ani jak stabilizuje się długotrwały plazmoid pioruna kulistego.',
    watekOsrodkowy:
      'Wspólny mianownik z naszym działem Pola Magnetyczne: stabilne węzły fal stojących oraz zaciśnięcia wirowo-elektromagnetyczne.',
  },
  // 8. Kosmologia wielkoskalowa
  {
    id: 'k-ciemna-materia',
    grupa: 'kosmologia',
    punktyZrodlowe: 'Pkt 27, 194, 316, 317, 322, 323',
    tytul: 'Płaskie krzywe rotacji galaktyk i dopisanie 85% ciemnej materii',
    obserwacja:
      'Zewnętrzne rejony galaktyk spiralnych krążą z prędkościami znacznie wyższymi, niż wynikałoby z widocznej masy i praw Keplera.',
    zgrzytOtw:
      'Zamiast zrewidować założenie, że w skali galaktyk rządzi wyłącznie grawitacja punktowych mas w pustce, dopisano do bilansu 85% niewidzialnej, nigdy niewykrytej laboratoryjnie ciemnej materii, która jednocześnie nie zakłóca orbit w naszym układzie.',
    watekOsrodkowy:
      'W mechanice płynów i plazmy płaska krzywa prędkości pojawia się naturalnie w spójnym wirze ośrodka bez potrzeby wymyślania niewidzialnej masy.',
  },
  {
    id: 'k-ciemna-energia',
    grupa: 'kosmologia',
    punktyZrodlowe: 'Pkt 28, 173, 197, 225, 280',
    tytul: 'Ciemna energia, inflacja szybsza od światła i kryzys stałej Hubble’a',
    obserwacja:
      'Pomiary tempa domniemanego rozszerzania oparte na pobliskich obiektach oraz na tle mikrofalowym rozjeżdżają się w sposób trwały, a jednorodność temperatury tła mikrofalowego wymagała komunikacji szybszej niż limit światła.',
    zgrzytOtw:
      'Aby ocalić model, dopisano „inflację” rozciągającą pustkę szybciej od światła oraz „ciemną energię” przyspieszającą ruch bez znanego źródła. To łamanie własnego limitu, by ratować sam limit.',
    watekOsrodkowy:
      'Wskazuje, że przesunięcie ku czerwieni może mieć silny składnik oddziaływania fali z ośrodkiem plazmowym na długiej drodze.',
  },
  {
    id: 'k-arp-redshift',
    grupa: 'kosmologia',
    punktyZrodlowe: 'Pkt 56, 223, 271, 272, 274, 275',
    tytul: 'Mosty materii Haltona Arpa i utrata energii fali w plazmie',
    obserwacja:
      'Obserwacje katalogowe Haltona Arpa wskazują na pary obiektów połączonych wizualnie pasmami materii, a wykazujących skrajnie różne przesunięcia widma ku czerwieni.',
    zgrzytOtw:
      'Jeśli przesunięcie ku czerwieni byłoby wyłącznie miarą prędkości ucieczki i odległości, obiekty fizycznie połączone nie mogłyby leżeć w zupełnie różnych epokach. W dodatku rozciąganie fali w pustce nie wskazuje, gdzie podziewa się utracona energia fotonu.',
    watekOsrodkowy:
      'Rozpraszanie na elektronach plazmy i wewnętrzny stan ośrodka źródła dają fizyczny mechanizm obniżania częstotliwości bez rozszerzania nicości.',
  },
  {
    id: 'k-os-zla',
    grupa: 'kosmologia',
    punktyZrodlowe: 'Pkt 258, 362',
    tytul: 'Anomalia „osi” w tle mikrofalowym zbieżna z płaszczyzną ekliptyki',
    obserwacja:
      'Wielkoskalowe mapy mikrofalowego promieniowania tła ujawniają uporządkowaną asymetrię kierunkową dziwnie zbieżną z płaszczyzną ekliptyki i osią równonocy układu słonecznego.',
    zgrzytOtw:
      'Zderza się wprost z założeniem jednorodności przestrzeni bez wyróżnionego kierunku i podsuwa pytanie, jaka część odbieranego sygnału mikrofalowego pochodzi z lokalnego otoczenia naszego układu.',
    watekOsrodkowy:
      'Zbieżność sygnału mikrofalowego z geometrią lokalnej ekliptyki to otwarty znak zapytania, którego nie wolno zamiatać pod dywan.',
  },
];

/**
 * Oblicza kąt wyjścia i kąt odchylenia promienia przez graniastosłup (pryzmat)
 * o kącie łamiącym apexDeg dla promienia padającego pod kątem incDeg.
 */
function obliczTorPryzmatu(
  incDeg: number,
  apexDeg: number,
  n: number
): {
  r1Deg: number;
  r2Deg: number;
  exitDeg: number;
  devDeg: number;
  uwieziony: boolean;
} {
  const rad = Math.PI / 180;
  const sinR1 = Math.sin(incDeg * rad) / Math.max(1.0, n);
  const r1Deg = Math.asin(Math.max(-0.999, Math.min(0.999, sinR1))) / rad;
  const r2Deg = apexDeg - r1Deg;
  const sinExit = n * Math.sin(r2Deg * rad);
  if (Math.abs(sinExit) >= 0.999) {
    return { r1Deg, r2Deg, exitDeg: 89.5, devDeg: 89.5, uwieziony: true };
  }
  const exitDeg = Math.asin(sinExit) / rad;
  const devDeg = incDeg + exitDeg - apexDeg;
  return { r1Deg, r2Deg, exitDeg, devDeg, uwieziony: false };
}

export const SekcjaLogikiSwiatlaIOsrodkow: React.FC<SekcjaLogikiSwiatlaIOsrodkowProps> = ({
  onOpenEclipseSection,
}) => {
  // Stan Bloku 1: ośrodki i pryzmat
  const [wybranyOsrodekId, setWybranyOsrodekId] = useState<string>('diament');
  const [katPadaniaSt, setKatPadaniaSt] = useState<number>(42);
  const [katPryzmatuSt, setKatPryzmatuSt] = useState<number>(52);

  // Stan Bloku 3: atmosfera, ozonosfera i mezosfera
  const [wysokoscSloncaSt, setWysokoscSloncaSt] = useState<number>(-12);

  // Stan Bloku 5: katalog OTW
  const [wybranaGrupaKatalogu, setWybranaGrupaKatalogu] = useState<GrupaKataloguId>('wszystkie');
  const [szukanaFraza, setSzukanaFraza] = useState<string>('');

  const przewinDoBloku = (idBloku: string) => {
    const el = document.getElementById(idBloku);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const otworzMagnetyzm = (
    podzakladka:
      | 'soczewka'
      | 'orbitale-3d'
      | 'wiry-biegunowe-3d'
      | 'lawa-laserowa'
      | 'szklo-prazkowane'
      | 'matryca-podstawowa',
    presetId?: string,
    opcjeDodatkowe?: {
      trybOptycznySoczewki?: 'darkfield_ring' | 'polarized_crossed' | 'point_center_under' | 'darkfield_strip_h';
      lustroPodSpodem?: boolean;
    }
  ) => {
    otworzEksperymentWPolachMagnetycznych({
      podzakladka,
      presetId,
      ...opcjeDodatkowe,
      zrodloPowrotu: 'logika',
      podzakladkaLogiki: 'swiatlo-osrodki-otw',
    });
  };

  const wybranyOsrodek = useMemo(
    () => OSRODKI_OPTYCZNE.find((o) => o.id === wybranyOsrodekId) || OSRODKI_OPTYCZNE[0],
    [wybranyOsrodekId]
  );

  const wynikiOsrodka = useMemo(() => {
    const vCzerwien = PREDKOSC_ODNIESIENIA_KM_S / wybranyOsrodek.wspolczynnikCzerwien;
    const vZielen = PREDKOSC_ODNIESIENIA_KM_S / wybranyOsrodek.wspolczynnikZielen;
    const vFiolet = PREDKOSC_ODNIESIENIA_KM_S / wybranyOsrodek.wspolczynnikFiolet;
    const roznicaBarw = Math.max(0, vCzerwien - vFiolet);
    const spowolnienie = Math.max(0, PREDKOSC_ODNIESIENIA_KM_S - vZielen);
    const katGraniczny =
      wybranyOsrodek.wspolczynnikZielen > 1.01
        ? (Math.asin(1 / wybranyOsrodek.wspolczynnikZielen) * 180) / Math.PI
        : null;

    const torCzerw = obliczTorPryzmatu(katPadaniaSt, katPryzmatuSt, wybranyOsrodek.wspolczynnikCzerwien);
    const torZiel = obliczTorPryzmatu(katPadaniaSt, katPryzmatuSt, wybranyOsrodek.wspolczynnikZielen);
    const torFiol = obliczTorPryzmatu(katPadaniaSt, katPryzmatuSt, wybranyOsrodek.wspolczynnikFiolet);

    return {
      vCzerwien,
      vZielen,
      vFiolet,
      roznicaBarw,
      spowolnienie,
      katGraniczny,
      torCzerw,
      torZiel,
      torFiol,
    };
  }, [wybranyOsrodek, katPadaniaSt, katPryzmatuSt]);

  const geometriaZmierzchu = useMemo(() => {
    const R = 6371;
    const depresja = Math.max(0, -wysokoscSloncaSt);
    const rad = (depresja * Math.PI) / 180;
    const wysokoscCieniaNadGlowaKm = depresja > 0.01 ? R * (1 / Math.cos(rad) - 1) : 0;
    const masaPowietrza =
      wysokoscSloncaSt >= 5
        ? 1 / Math.sin((wysokoscSloncaSt * Math.PI) / 180)
        : wysokoscSloncaSt >= 0
          ? 10.5 + (5 - wysokoscSloncaSt) * 5.9
          : 40;
    const czyNlcOswietlone = depresja >= 5.5 && depresja <= 17.2;
    const czyWachlarzZachodowy = wysokoscSloncaSt >= -1 && wysokoscSloncaSt <= 14;
    return {
      depresja,
      wysokoscCieniaNadGlowaKm,
      masaPowietrza,
      czyNlcOswietlone,
      czyWachlarzZachodowy,
    };
  }, [wysokoscSloncaSt]);

  const przefiltrowanyKatalog = useMemo(() => {
    const q = szukanaFraza.trim().toLowerCase();
    return WPISY_KATALOGU_OTW.filter((wpis) => {
      if (wybranaGrupaKatalogu !== 'wszystkie' && wpis.grupa !== wybranaGrupaKatalogu) {
        return false;
      }
      if (!q) return true;
      return (
        wpis.tytul.toLowerCase().includes(q) ||
        wpis.obserwacja.toLowerCase().includes(q) ||
        wpis.zgrzytOtw.toLowerCase().includes(q) ||
        wpis.watekOsrodkowy.toLowerCase().includes(q) ||
        wpis.punktyZrodlowe.toLowerCase().includes(q)
      );
    });
  }, [wybranaGrupaKatalogu, szukanaFraza]);

  // Wyliczenie współrzędnych dla schematu pryzmatu w Bloku 1
  const punktyPryzmatu = useMemo(() => {
    const rad = Math.PI / 180;
    const halfA = (katPryzmatuSt * rad) / 2;
    const topX = 240;
    const topY = 42;
    const wys = 148;
    const polPodstawy = wys * Math.tan(halfA);
    const leftBaseX = topX - polPodstawy;
    const rightBaseX = topX + polPodstawy;
    const baseY = topY + wys;

    // Punkt wejścia na lewej ściance w połowie wysokości
    const entryX = (topX + leftBaseX) * 0.52;
    const entryY = (topY + baseY) * 0.52;

    // Normalna do lewej ścianki skierowana na zewnątrz (w lewo i lekko w górę)
    const normalAngleLeft = Math.PI + halfA;
    const incRayAngle = normalAngleLeft - katPadaniaSt * rad;
    const startX = entryX + Math.cos(incRayAngle) * 145;
    const startY = entryY + Math.sin(incRayAngle) * 145;

    const budujPasmo = (n: number, kolor: string, etykieta: string) => {
      const tor = obliczTorPryzmatu(katPadaniaSt, katPryzmatuSt, n);
      // Kierunek wewnątrz pryzmatu (od normalnej wewnętrznej w prawo i w dół)
      const insideAngle = halfA - tor.r1Deg * rad;
      const dx = Math.cos(insideAngle);
      const dy = Math.sin(insideAngle);

      // Przecięcie z prawą ścianką (od topX,topY do rightBaseX,baseY)
      const edgeX = rightBaseX - topX;
      const edgeY = baseY - topY;
      const denom = dx * edgeY - dy * edgeX;
      let t = 78;
      if (Math.abs(denom) > 1e-5) {
        t = ((topX - entryX) * edgeY - (topY - entryY) * edgeX) / denom;
      }
      t = Math.max(25, Math.min(180, t));
      const exitX = entryX + dx * t;
      const exitY = entryY + dy * t;

      // Kierunek po wyjściu z prawej ścianki (normalna zewnętrzna prawej ścianki: -halfA)
      const exitAngle = tor.uwieziony
        ? Math.PI * 0.5 + halfA
        : -halfA + tor.exitDeg * rad;
      const endX = exitX + Math.cos(exitAngle) * 165;
      const endY = exitY + Math.sin(exitAngle) * 165;

      return { exitX, exitY, endX, endY, kolor, etykieta, uwieziony: tor.uwieziony };
    };

    const pasma = [
      budujPasmo(wybranyOsrodek.wspolczynnikCzerwien, '#f87171', 'Czerwień'),
      budujPasmo(
        wybranyOsrodek.wspolczynnikCzerwien * 0.65 + wybranyOsrodek.wspolczynnikZielen * 0.35,
        '#fb923c',
        'Pomarańcz'
      ),
      budujPasmo(wybranyOsrodek.wspolczynnikZielen, '#4ade80', 'Zieleń'),
      budujPasmo(
        wybranyOsrodek.wspolczynnikZielen * 0.5 + wybranyOsrodek.wspolczynnikFiolet * 0.5,
        '#38bdf8',
        'Błękit'
      ),
      budujPasmo(wybranyOsrodek.wspolczynnikFiolet, '#c084fc', 'Fiolet'),
    ];

    return {
      topX,
      topY,
      leftBaseX,
      rightBaseX,
      baseY,
      entryX,
      entryY,
      startX,
      startY,
      pasma,
    };
  }, [katPadaniaSt, katPryzmatuSt, wybranyOsrodek]);

  return (
    <div className="flex flex-col gap-5 text-slate-200">
      {/* Nagłówek i założenie metodologiczne */}
      <div className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-rose-500/35 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-300">
              <Rainbow className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-rose-200 m-0">
                Światło, Optyka Ośrodków, Pole Magnetyczne i Katalog Zgrzytów OTW
              </h2>
              <p className="text-[11px] text-slate-400 m-0">
                Warsztat otwartego zestawienia faktów bez obrony konsensusu i bez narzucania gotowego wyroku
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenEclipseSection && (
              <button
                type="button"
                onClick={onOpenEclipseSection}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Schematy zaćmień, atmosfery i 5 łat</span>
              </button>
            )}
            <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-semibold text-slate-300">
              6 bloków jeden po drugim · 32 wątki z 471 punktów katalogu
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed m-0">
          Ten dział zbiera na jednym stole to, co zostało zmierzone w laboratorium, opisane w książce Alberto i Adriany Tufaile o soczewce magnetycznej (2021) oraz w raportach z dysku: hamowanie i rozszczepienie światła w wodzie, lodzie, szkle, diamencie i kondensacie Bosego–Einsteina, stożkowe uginanie światła na mikroigłach w polu magnetycznym z bezpośrednimi przyciskami otwierającymi gotowe eksperymenty w naszym dziale{' '}
          <strong className="text-amber-200">Pola Magnetyczne</strong>, rolę ozonosfery oraz kryształków lodu w mezosferze, a także wybiórcze stosowanie praw fizyki w modelach Ogólnej i Szczególnej Teorii Względności. Wszystkie sześć bloków ułożono po kolei jeden pod drugim bez ukrywania za zakładkami.
        </p>

        {/* Pasek szybkiego przewijania do nagłówków (bez chowania żadnego bloku) */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {[
            { id: 'blok-swiatlo-1', label: '1. Ośrodki i pryzmat' },
            { id: 'blok-swiatlo-2', label: '2. Książka o soczewce i eksperymenty' },
            { id: 'blok-swiatlo-3', label: '3. Ozon, lód 82 km i zachód' },
            { id: 'blok-swiatlo-4', label: '4. 8 wybiórczych praw' },
            { id: 'blok-swiatlo-5', label: '5. Katalog OTW (32 wątki)' },
            { id: 'blok-swiatlo-6', label: '6. Stół otwartych pytań' },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => przewinDoBloku(btn.id)}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-rose-400/70 hover:bg-rose-500/15 transition-colors cursor-pointer"
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* BLOK 1: OŚRODKI MATERIALNE, SPOWALNIANIE I PRYZMAT */}
      <section
        id="blok-swiatlo-1"
        className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-sky-500/35 space-y-4"
      >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-sky-300 shrink-0" />
              <h3 className="text-sm font-bold text-sky-200 m-0">
                1. Hamowanie, Ugięcie i Rozszczepienie Światła w Ośrodkach Materialnych
              </h3>
            </div>
            <span className="text-[11px] text-slate-400">
              Wybierz ośrodek oraz kąt padania, aby porównać tempo fali i rozrzut barw
            </span>
          </div>

          {/* Wybór jednego z 8 ośrodków */}
          <div className="flex flex-wrap gap-1.5">
            {OSRODKI_OPTYCZNE.map((o) => {
              const active = o.id === wybranyOsrodek.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setWybranyOsrodekId(o.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                      : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                  }`}
                >
                  {o.krotkaNazwa}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            {/* Interaktywny rysunek pryzmatu */}
            <div className="p-3.5 rounded-xl bg-[#060a12] border border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                <span className="font-semibold text-sky-200">
                  Rozszczepienie wiązki w ośrodku: {wybranyOsrodek.krotkaNazwa}
                </span>
                <span>
                  Padanie: <strong className="text-white">{katPadaniaSt}°</strong> · Kąt pryzmatu:{' '}
                  <strong className="text-white">{katPryzmatuSt}°</strong>
                </span>
              </div>

              <svg
                viewBox="0 0 480 220"
                className="w-full h-auto rounded-lg bg-[#03060c] border border-slate-800/80"
                role="img"
                aria-label="Schemat załamania i rozszczepienia światła w wybranym ośrodku"
              >
                {/* Wiązka padająca białego światła */}
                <line
                  x1={punktyPryzmatu.startX}
                  y1={punktyPryzmatu.startY}
                  x2={punktyPryzmatu.entryX}
                  y2={punktyPryzmatu.entryY}
                  stroke="#f8fafc"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                {/* Obrys graniastosłupa */}
                <polygon
                  points={`${punktyPryzmatu.topX},${punktyPryzmatu.topY} ${punktyPryzmatu.leftBaseX},${punktyPryzmatu.baseY} ${punktyPryzmatu.rightBaseX},${punktyPryzmatu.baseY}`}
                  fill={wybranyOsrodek.barwaPaska}
                  fillOpacity="0.14"
                  stroke={wybranyOsrodek.barwaPaska}
                  strokeWidth="1.8"
                />
                {/* Pasma barwne w środku i po wyjściu */}
                {punktyPryzmatu.pasma.map((p) => (
                  <g key={p.etykieta}>
                    <line
                      x1={punktyPryzmatu.entryX}
                      y1={punktyPryzmatu.entryY}
                      x2={p.exitX}
                      y2={p.exitY}
                      stroke={p.kolor}
                      strokeWidth="1.9"
                      strokeOpacity="0.88"
                    />
                    <line
                      x1={p.exitX}
                      y1={p.exitY}
                      x2={p.endX}
                      y2={p.endY}
                      stroke={p.kolor}
                      strokeWidth="2.1"
                      strokeDasharray={p.uwieziony ? '4 3' : undefined}
                      strokeLinecap="round"
                    />
                  </g>
                ))}
                {/* Etykiety opisowe bez wzorów */}
                <text x="14" y="20" fill="#cbd5e1" fontSize="10" fontWeight="600">
                  Biała wiązka padająca
                </text>
                <text x="240" y="206" textAnchor="middle" fill="#94a3b8" fontSize="10">
                  Ośrodek: {wybranyOsrodek.krotkaNazwa} (opór optyczny {wybranyOsrodek.wspolczynnikZielen.toFixed(3)})
                </text>
                <text x="466" y="20" textAnchor="end" fill="#cbd5e1" fontSize="10" fontWeight="600">
                  {wynikiOsrodka.torFiol.uwieziony
                    ? 'Pełne odbicie wewnętrzne (uwięzienie wiązki)'
                    : 'Rozdzielone pasma barwne'}
                </text>
              </svg>

              {/* Suwaki sterujące */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                  <span>Kąt padania wiązki: {katPadaniaSt}°</span>
                  <input
                    type="range"
                    min={15}
                    max={75}
                    step={1}
                    value={katPadaniaSt}
                    onChange={(e) => setKatPadaniaSt(Number(e.target.value))}
                    className="accent-sky-400 cursor-pointer"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-slate-300">
                  <span>Kąt łamiący bryły: {katPryzmatuSt}°</span>
                  <input
                    type="range"
                    min={30}
                    max={65}
                    step={1}
                    value={katPryzmatuSt}
                    onChange={(e) => setKatPryzmatuSt(Number(e.target.value))}
                    className="accent-sky-400 cursor-pointer"
                  />
                </label>
              </div>
            </div>

            {/* Karta odczytów i opisu wybranego ośrodka */}
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="text-xs font-bold text-white">{wybranyOsrodek.nazwa}</div>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-300 m-0">
                  <li>
                    Prędkość fali zielonej (550 nanometrów):{' '}
                    <strong className="text-sky-200">
                      {wybranyOsrodek.czyKondensat
                        ? '17 metrów na sekundę (paczka grupowa) do pełnego zatrzymania 0 m/s'
                        : `${wynikiOsrodka.vZielen.toLocaleString('pl-PL', { maximumFractionDigits: 1 })} km/s`}
                    </strong>
                  </li>
                  <li>
                    Prędkość grupowa paczki falowej:{' '}
                    <strong className="text-emerald-200">{wybranyOsrodek.predkoscGrupowaOpis}</strong>
                  </li>
                  <li>
                    Spadek prędkości względem przestrzeni kosmicznej:{' '}
                    <strong className="text-amber-200">
                      {wybranyOsrodek.czyKondensat
                        ? 'ponad 17 milionów razy wolniej'
                        : `${wynikiOsrodka.spowolnienie.toLocaleString('pl-PL', { maximumFractionDigits: 1 })} km/s`}
                    </strong>
                  </li>
                  <li>
                    Różnica prędkości czerwieni (656 nm) i fioletu (405 nm) w tym samym materiale:{' '}
                    <strong className="text-rose-200">
                      {wybranyOsrodek.czyKondensat
                        ? 'skrajnie stroma zmiana oporu w wąskim oknie częstotliwości'
                        : `${wynikiOsrodka.roznicaBarw.toLocaleString('pl-PL', { maximumFractionDigits: 1 })} km/s`}
                    </strong>
                  </li>
                  <li>
                    Kąt graniczny pełnego odbicia wewnętrznego:{' '}
                    <strong className="text-violet-200">
                      {wynikiOsrodka.katGraniczny
                        ? `${wynikiOsrodka.katGraniczny.toFixed(1)}°`
                        : 'brak (ośrodek odniesienia lub gaz bardzo rzadki)'}
                    </strong>
                  </li>
                </ul>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1.5 text-xs leading-relaxed">
                <div className="font-semibold text-sky-300">Co dzieje się fizycznie w ośrodku</div>
                <p className="text-slate-300 m-0">{wybranyOsrodek.opisFizyczny}</p>
                <div className="font-semibold text-amber-300 pt-1">Gdzie pojawia się zgrzyt z podręcznikowym dogmatem</div>
                <p className="text-slate-300 m-0">{wybranyOsrodek.zgrzytDogmatu}</p>
              </div>
            </div>
          </div>

          {/* Porównawcze paski prędkości dla wszystkich 8 ośrodków (bez tabeli!) */}
          <div className="p-3.5 rounded-xl bg-[#060a12] border border-slate-800 space-y-2">
            <div className="text-xs font-bold text-slate-200">
              Porównanie tempa paczki falowej w ośmiu ośrodkach (od przestrzeni kosmicznej po kondensat Bosego–Einsteina)
            </div>
            <div className="space-y-2">
              {OSRODKI_OPTYCZNE.map((o) => {
                const udzialProc = o.czyKondensat
                  ? 1.5
                  : Math.max(4, Math.min(100, (o.predkoscGrupowaKmS / PREDKOSC_ODNIESIENIA_KM_S) * 100));
                const aktywny = o.id === wybranyOsrodek.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setWybranyOsrodekId(o.id)}
                    className={`w-full text-left p-2 rounded-lg border transition-colors cursor-pointer ${
                      aktywny
                        ? 'bg-slate-900 border-sky-400/70'
                        : 'bg-slate-950/70 border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mb-1">
                      <span className="font-semibold text-slate-100">{o.krotkaNazwa}</span>
                      <span className="text-slate-300">{o.predkoscGrupowaOpis}</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${udzialProc}%`, backgroundColor: o.barwaPaska }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/30 text-xs text-slate-300 leading-relaxed">
            <strong className="text-amber-200">Luka w wymówce o „połykaniu i wypluwaniu fotonu między atomami”:</strong>{' '}
            Gdyby atomy wody lub szkła na moment zatrzymywały pojedynczą kulkę światła, a po ułamku sekundy wyrzucały ją ponownie, emisja zachodziłaby losowo we wszystkich kierunkach — szkło byłoby mleczne i nie istniałaby ostra wiązka załamana ani spójna faza w interferometrze. W doświadczeniu biegnie ciągła fala sprzężona z polaryzacją całego ośrodka, a każdy pomiar radarowy i laserowy rejestruje czas przelotu całej paczki grupowej.
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                otworzEksperymentWPolachMagnetycznych({
                  podzakladka: 'pryzmat-i-kaustyki',
                  presetPryzmatuId: 'pryzmat_flint_60',
                  zrodloPowrotu: 'logika',
                  podzakladkaLogiki: 'swiatlo-osrodki-otw',
                })
              }
              className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/60 text-sky-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Nowa pracownia: Pryzmat i Kaustyki (ciężkie szkło 60°)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() =>
                otworzEksperymentWPolachMagnetycznych({
                  podzakladka: 'pryzmat-i-kaustyki',
                  presetPryzmatuId: 'krysztal_lodu_60',
                  zrodloPowrotu: 'logika',
                  podzakladkaLogiki: 'swiatlo-osrodki-otw',
                })
              }
              className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/45 text-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Kryształ lodu 60° — halo 22°</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() =>
                otworzEksperymentWPolachMagnetycznych({
                  podzakladka: 'pryzmat-i-kaustyki',
                  presetPryzmatuId: 'kanal_plateau_fig32',
                  zrodloPowrotu: 'logika',
                  podzakladkaLogiki: 'swiatlo-osrodki-otw',
                })
              }
              className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Wklęsły kanał piany Plateau (Rys. 3.2c)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() =>
                otworzEksperymentWPolachMagnetycznych({
                  podzakladka: 'pryzmat-i-kaustyki',
                  presetPryzmatuId: 'pseudosfera_pierscien_halo',
                  zrodloPowrotu: 'logika',
                  podzakladkaLogiki: 'swiatlo-osrodki-otw',
                })
              }
              className="px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/45 text-violet-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Soczewka „nóżka kieliszka” — Pierścień Halo</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
      </section>

      {/* BLOK 2: WNIOSKI Z KSIĄŻKI O SOCZEWCE MAGNETYCZNEJ ORAZ PRZEKIEROWANIA DO EKSPERYMENTÓW W DZIALE POLA MAGNETYCZNE */}
      <section
        id="blok-swiatlo-2"
        className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-amber-500/35 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2">
            <Magnet className="w-4 h-4 text-amber-300 shrink-0" />
            <h3 className="text-sm font-bold text-amber-200 m-0">
              2. Jak Naprawdę Zachodzi Uginanie Światła w Soczewce Magnetycznej (Książka Alberto i Adriany Tufaile, 2021) — Bezpośrednie Skróty do Eksperymentów
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">
            Kliknij dowolny guzik, aby otworzyć gotowy, żywy model w dziale Pola Magnetyczne (z przyciskiem powrotu tutaj)
          </span>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed m-0">
          Zamiast rysować tu płaskie uproszczenia, zestawiamy poniżej twarde wnioski fizyczne z książki{' '}
          <strong className="text-amber-200">Alberto i Adriany Tufaile (2021)</strong> oraz z prac laboratoryjnych{' '}
          <strong className="text-white">Timma Vanderellego i Michaela Snydera</strong>. Każdy mechanizm ma obok przyciski, które jednym kliknięciem przenoszą prosto na odpowiedni, ustawiony już eksperyment w dziale{' '}
          <strong className="text-fuchsia-200">Pola Magnetyczne</strong>.
        </p>

        {/* 2A: KOMORA, MIKROIGŁY I HOROCYKLE */}
        <article className="p-4 rounded-xl bg-slate-900/75 border border-amber-500/30 space-y-3">
          <div className="text-xs sm:text-sm font-bold text-amber-200">
            2A. Cienka komora (10–15 µm), samoorganizacja mikroigieł (~100 µm) i dlaczego świetliste łuki przecinają się prostopadle do pola (Rozdziały 1c–1d, 2a–2b, 3 i 5a)
          </div>
          <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
            <p className="m-0">
              Pomiędzy dwiema płaskimi taflami szkła mieści się warstwa lekkiego oleju o grubości zaledwie dziesięciu do piętnastu mikrometrów z zawieszonymi jednodomenowymi drobinami tlenku żelaza poniżej dziesięciu nanometrów, powleczonymi otoczką zapobiegającą trwałemu zlepianiu. Bez magnesu ruchy cieplne (relaksacja Browna i Néela) rozrzucają je bezładnie — ciecz działa jak jednorodny bursztynowy filtr pochłaniający mocniej błękit i przepuszczający głównie pasmo czerwone wokół 640 nanometrów (tłumiąc około 92 procent pełnego strumienia), a wiązka lasera przechodzi na wprost jako jedna kropka. Po zbliżeniu magnesu przyciąganie dipolowe pokonuje szum cieplny i drobiny łączą się odwracalnie w równoległe łańcuchy — mikroigły o grubości kilku mikrometrów i długości około stu mikrometrów ustawione wzdłuż lokalnego pola (przy wielogodzinnym dociśnięciu bardzo silnego magnesu otoczka pęka i zostawia trwały ślad na szkle).
            </p>
            <p className="m-0">
              <strong className="text-white">Sedno mechanizmu uginania:</strong> światło nie płynie wzdłuż samych linii pola magnetycznego. Promienie z diod odbijają się i uginają ślizgowo na bokach mikroigieł, przez co jasne łuki (horocykle) biegną zawsze <strong className="text-amber-200">prostopadle</strong> do lokalnego kierunku pola i zawsze przecinają pozorny obraz źródła światła. Dlatego same linie pola magnetycznego nigdy się nie przecinają, podczas gdy świetliste wstęgi z różnych diod swobodnie się krzyżują, mieszając barwy addytywnie, a nad biegunem ukrytym pod szybą obwiednia wielu elips zostawia w środku ciemną pustkę (którą można odsłonić, zasłaniając część diod). Książka zwraca też uwagę na złudzenie dwóch płaszczyzn (Rozdział 2a): patrząc przez szybę soczewki na tylny ekran, oko widzi naraz łuk zawieszony w samej płaszczyźnie soczewki oraz smugę rzuconą na oddalony ekran.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => otworzMagnetyzm('soczewka', 'polar_cylinder_single')}
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Soczewka: Walec polarny i ciemna pustka nad biegunem</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('soczewka', 'sideways_bar_dipole')}
              className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Soczewka: Sztabka dipolowa i płaszczyzna bezwładności</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('soczewka', 'wheeler_cube_rgb_dissection')}
              className="px-3 py-1.5 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/50 text-fuchsia-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Soczewka: Sześcian Kena Wheelera (pierścień trójbarwny)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('soczewka', 'asymmetric_900_200_apollonius')}
              className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Soczewka: Para niesymetryczna 9500 G + 2125 G</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('soczewka', 'tufaile_12_magnets_fig1')}
              className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/50 text-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Soczewka: Układ 12 magnesów (Rys. 1 artykułu)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() =>
                otworzEksperymentWPolachMagnetycznych({
                  podzakladka: 'soczewka',
                  presetId: 'polar_cylinder_single',
                  trybOptycznySoczewki: 'point_center_under',
                  katObserwatoraSoczewkiDeg: 31,
                  nakladkaInwersjiMobiusa: true,
                  zrodloPowrotu: 'logika',
                  podzakladkaLogiki: 'swiatlo-osrodki-otw',
                })
              }
              className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Pochylany obserwator 2°–77° + inwersja Möbiusa (Rys. 10 i 12)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </article>

        {/* 2B: ŁAWA LASEROWA, STOŻKI KELLERA I CEWKA HELMHOLTZA */}
        <article className="p-4 rounded-xl bg-slate-900/75 border border-emerald-500/30 space-y-3">
          <div className="text-xs sm:text-sm font-bold text-emerald-200">
            2B. Transmisja lasera, stożki ugięcia Kellera, soczewkowanie w cewce Helmholtza i rodzina krzywych stożkowych (Rozdziały 2c, 3a, 3e i badania Vanderellego)
          </div>
          <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
            <p className="m-0">
              Gdy wąska wiązka lasera trafia pod skosem w ułożone polem mikroigły, fala ześlizguje się po ich powierzchni w trójwymiarowy stożek ugięcia Kellera o kącie rozwarcia równym kątowi padania — dokładnie tak samo, jak laser ugina się na trójkątnych kanałach Plateau w pianie mydlanej (Rozdział 3a). Ponieważ w zawiesinie promień przechodzi przez wiele kolejnych warstw mikroigieł o nieregularnych odstępach, nakładanie się ugięć i interferencji zlewa osobne prążki w jedną gładką, ciągłą wstęgę. Wzrost natężenia pola zagęszcza mikroigły, zwęża szczeliny między nimi i rozszerza symetryczne płaty ugięcia po obu stronach plamki, a w świetle odbitym od tafli sama szczelina działa dodatkowo jak cienka wnęka interferencyjna dająca prążki na płatach.
            </p>
            <p className="m-0">
              W doświadczeniu <strong className="text-white">Timma Vanderellego</strong> z cewką Helmholtza (pole równoległe rzędu 840–914 gausów) wiązka zielonego lasera 532 nanometrów rozszerza się w kołowy dysk i pierścień, którego średnica rośnie liniowo wraz z odległością ekranu dokładnie jak za matową szklaną soczewką płasko-wklęsłą. Natomiast pochylanie linii pola i mikroigieł względem wiązki lasera przekształca obraz na ekranie w całą rodzinę przekrojów stożkowych: od kołowego halo na osi (0°), przez zamknięty okrąg okołolaserowy (16°) i elipsę (32°), graniczną parabolę (45°) oraz otwartą hiperbolę (65°), aż po prostą smugę prostopadłą do mikroigieł (90°).
            </p>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => otworzMagnetyzm('lawa-laserowa', 'axial_airy_0')}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/60 text-emerald-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Ława Laserowa: Kołowe halo osiowe 0°</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('lawa-laserowa', 'parlaseric_circle_16')}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/45 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Ława Laserowa: Okrąg okołolaserowy 16°</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('lawa-laserowa', 'conic_parabola_45')}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/45 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Ława Laserowa: Parabola graniczna 45°</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('lawa-laserowa', 'conic_hyperbola_65')}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/45 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Ława Laserowa: Otwarta hiperbola 65°</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('lawa-laserowa', 'laserdog_straight_90')}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/45 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Ława Laserowa: Prosta smuga 90°</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('lawa-laserowa', 'combined_through_cell')}
              className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Ława Laserowa: Dwie płaszczyzny przez szkło (Rozdz. 2a)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('lawa-laserowa', '__ref_soap_foam__')}
              className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/50 text-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Porównanie: Piana mydlana i kanały Plateau (Rozdz. 3a)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('lawa-laserowa', 'helmholtz_airy_0_fig7')}
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Cewka Helmholtza 0°: Krążek Airy’ego 4,3 µm + Rzeźba 3D (Rys. 7)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('lawa-laserowa', 'helmholtz_airy_loop_10_fig6')}
              className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Cewka Helmholtza 10°: Korona Airy’ego + pętla (Rys. 6c)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('lawa-laserowa', 'vanderelli_helmholtz_30mm')}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Soczewkowanie cewką Vanderellego (ekran 30 mm)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('lawa-laserowa', '__ref_stamped_rect__')}
              className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/50 text-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Porównanie: Tłoczone szkło 4-kąt i 6-kąt (Rys. 18)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </article>

        {/* 2C: POLARYZACJA, KRZYŻ IZOGIR I LUSTRO SNYDERA */}
        <article className="p-4 rounded-xl bg-slate-900/75 border border-violet-500/30 space-y-3">
          <div className="text-xs sm:text-sm font-bold text-violet-200">
            2C. Polaryzacja światła, prawo Malusa, krzyż izogir jak w krysztale kwarcu oraz podkład lustrzany Snydera (Rozdziały 2d, 2e i 3f)
          </div>
          <p className="text-xs text-slate-300 leading-relaxed m-0">
            Pomiędzy dwoma skrzyżowanymi polaryzatorami (zgodnie z prawem Malusa) komora bez magnesu całkowicie wygasza białe podświetlenie. Zbliżenie magnesu wzbudza w cieczy dwójłomność liniową (zjawisko Cottona–Moutona), kierunkowy dichroizm i skręt płaszczyzny drgań fali (zjawisko Faradaya): nad pierścieniem lub biegunem polarnym wyłania się ciemny krzyż izogir dzielący obraz na cztery jasne płaty dokładnie tak jak w mikroskopowym badaniu jednoosiowego kryształu kwarcu, a nad dipolem osiem jasnych stref o nierównej jasności. Z kolei podłożenie płaskiego lustra pod dolną szybę (układ Michaela Snydera z Rozdziału 2e) podwaja bieg promieni i odsłania głębokie przestrzenne wstęgi zgodne z warstwicami skalarnego potencjału magnetycznego.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                otworzMagnetyzm('soczewka', 'ring_axial_hollow', {
                  trybOptycznySoczewki: 'polarized_crossed',
                })
              }
              className="px-3 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/60 text-violet-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Skrzyżowane polaryzatory: 4 płaty i krzyż izogir (Rozdz. 2d)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() =>
                otworzMagnetyzm('soczewka', 'sideways_bar_dipole', {
                  trybOptycznySoczewki: 'polarized_crossed',
                })
              }
              className="px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/45 text-violet-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Skrzyżowane polaryzatory: Dipol i 8 jasnych stref</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() =>
                otworzMagnetyzm('soczewka', 'hexapolar_6_discs', {
                  lustroPodSpodem: true,
                })
              }
              className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/50 text-sky-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Soczewka z lustrem Snydera pod szybą (Rozdz. 2e)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </article>

        {/* 2D: SZKŁO PRĄŻKOWANE BEZ POLA MAGNETYCZNEGO I OSOBISTA PARALAKSA */}
        <article className="p-4 rounded-xl bg-slate-900/75 border border-cyan-500/30 space-y-3">
          <div className="text-xs sm:text-sm font-bold text-cyan-200">
            2D. Kontrolny test bez pola magnetycznego: efekt kociego oka, rurki szklane, sześciokąty i wędrówka obrazu za głową widza (Rozdział 2b oraz praca o dynamice halo)
          </div>
          <p className="text-xs text-slate-300 leading-relaxed m-0">
            Aby uczciwie rozdzielić to, co tworzy sama mikrogeometria kanałów, od wpływu magnesu, autorzy książki zestawiają soczewkę ze zwykłym rzędem przezroczystych rurek, potrójną siatką włókien co 60 stopni, szkłem tłoczonym w sześciokąty, płytą o równych rowkach 1,6 mikrometra oraz wygiętą soczewką szklaną w kształcie nóżki kieliszka. Zwykła promieniście porysowana płytka bez kropli zawiesiny rysuje z wianuszka diod identyczną rozetę jak biegun magnesu; przesunięcie głowy widza ciągnie całą smugę po nieruchomej szybie (ta sama osobista paralaksa oka co słup odblasku na wodzie i słońca poboczne na kryształkach lodu); równe rowki 1,6 mikrometra rozszczepiają białą smugę na pasma tęczy (w przeciwieństwie do niejednorodnych odstępów igieł w zawiesinie); a zakrzywiona soczewka o kształcie nóżki kieliszka rozbija światło punktowe na dwa łuki zamykające się na osi w pełny pierścień — geometryczny odpowiednik pierścieni przypisywanych w kosmologii soczewkowaniu grawitacyjnemu.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => otworzMagnetyzm('szklo-prazkowane', 'head_parallax_210e')}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-cyan-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Szkło Prążkowane: Ruch głowy i wędrówka smugi (Rys. 2.10e)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('szklo-prazkowane', 'four_lamps_tubes_210a')}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/45 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Szkło Prążkowane: Cztery lampki za rzędem rurek (Rys. 2.10A)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('szklo-prazkowane', 'triple_grid_star_210cd')}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/45 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Szkło Prążkowane: Potrójna siatka — gwiazda 6× (Rys. 2.10c)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('szklo-prazkowane', 'stamped_hex_rings')}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/45 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Szkło Prążkowane: Tłoczone sześciokąty — pierścienie halo</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('szklo-prazkowane', 'radial_vs_ferrocell')}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/45 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Szkło Prążkowane: Promieniste rysy — rozeta bez pola</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('szklo-prazkowane', 'rainbow_grooved_disc_24a')}
              className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Szkło Prążkowane: Rowki 1,6 µm — tęcza (Rys. 2.4a)</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </article>

        {/* 2E: STANOWISKA PRZESTRZENNE 3D I MATRYCA IZOLINII */}
        <article className="p-4 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2.5">
          <div className="text-xs sm:text-sm font-bold text-slate-100">
            2E. Przejście z płaskiej tafli do bryły przestrzennej 3D i izolinii pola
          </div>
          <p className="text-xs text-slate-300 leading-relaxed m-0">
            Płaska soczewka pokazuje pojedynczy przekrój pola w cienkiej szczelinie szkła. Aby zobaczyć pełną geometrię przestrzenną wirów, powierzchni równego potencjału i skrętu osiowego, przejdź bezpośrednio do trójwymiarowych stanowisk tego samego modułu:
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => otworzMagnetyzm('wiry-biegunowe-3d')}
              className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/60 text-sky-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Wiry Biegunowe 3D w klatce pomiarowej</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('orbitale-3d')}
              className="px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/60 text-indigo-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Orbitale 3D i powierzchnie izopotencjalne</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => otworzMagnetyzm('matryca-podstawowa')}
              className="px-3 py-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Matryca Podstawowa izolinii i skrętu wirowego</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </article>
      </section>

      {/* BLOK 3: OZONOSFERA, KRYSZTAŁKI LODU W MEZOSFERZE I WACHLARZ PRZED ZACHODEM */}
      <section
        id="blok-swiatlo-3"
        className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-cyan-500/35 space-y-4"
      >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4 text-cyan-300 shrink-0" />
              <h3 className="text-sm font-bold text-cyan-200 m-0">
                3. Ozonosfera (15–45 km) jako Rozdzielacz Widma, Kryształki Lodu w Mezosferze (80–85 km) i Wachlarz Promieni Przed Zachodem
              </h3>
            </div>
            <span className="text-[11px] text-slate-400">
              Przesuwaj wysokość Słońca od dnia (+20°) do głębokiego zmierzchu (−18°)
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[#060a12] border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>
                Położenie Słońca względem horyzontu:{' '}
                <strong className="text-cyan-200">
                  {wysokoscSloncaSt > 0
                    ? `+${wysokoscSloncaSt}° nad horyzontem`
                    : wysokoscSloncaSt === 0
                      ? '0° (dokładnie na horyzoncie)'
                      : `${wysokoscSloncaSt}° pod horyzontem`}
                </strong>
              </span>
              <span className="text-slate-300">
                Wydłużenie drogi przez atmosferę:{' '}
                <strong className="text-amber-200">
                  {geometriaZmierzchu.masaPowietrza.toFixed(1)}×
                </strong>
              </span>
            </div>

            <svg
              viewBox="0 0 640 230"
              className="w-full h-auto rounded-lg bg-[#03060c] border border-slate-800/80"
              role="img"
              aria-label="Przekrój warstw atmosfery: troposfera, ozonosfera 15-45 km i kryształki lodu w mezosferze 80-85 km"
            >
              {/* Warstwa mezosfery i obłoków srebrzystych 80-85 km */}
              <rect x="0" y="18" width="640" height="36" fill="#1e3a8a" fillOpacity="0.24" />
              <line x1="0" y1="36" x2="640" y2="36" stroke="#93c5fd" strokeWidth="1.4" strokeDasharray="5 4" />
              {/* Kryształki lodu w mezosferze */}
              {[95, 165, 240, 320, 410, 495, 560].map((cx) => (
                <polygon
                  key={cx}
                  points={`${cx},29 ${cx + 5},33 ${cx + 5},39 ${cx},43 ${cx - 5},39 ${cx - 5},33`}
                  fill={geometriaZmierzchu.czyNlcOswietlone ? '#bae6fd' : '#334155'}
                  stroke={geometriaZmierzchu.czyNlcOswietlone ? '#38bdf8' : '#475569'}
                  strokeWidth="1"
                />
              ))}

              {/* Warstwa ozonosfery 15-45 km */}
              <rect x="0" y="84" width="640" height="46" fill="#0d9488" fillOpacity="0.22" />
              <line x1="0" y1="84" x2="640" y2="84" stroke="#2dd4bf" strokeWidth="1" strokeOpacity="0.5" />
              <line x1="0" y1="130" x2="640" y2="130" stroke="#2dd4bf" strokeWidth="1" strokeOpacity="0.5" />

              {/* Troposfera 0-12 km i chmury */}
              <rect x="0" y="156" width="640" height="42" fill="#92400e" fillOpacity="0.16" />
              <rect x="0" y="198" width="640" height="32" fill="#0f172a" />

              {/* Chmury ze szczelinami dla promieni przed zachodem */}
              <ellipse cx="265" cy="166" rx="34" ry="9" fill="#475569" fillOpacity="0.85" />
              <ellipse cx="355" cy="166" rx="30" ry="8" fill="#475569" fillOpacity="0.85" />
              <ellipse cx="445" cy="166" rx="34" ry="9" fill="#475569" fillOpacity="0.85" />

              {/* Bieg wiązki słonecznej zależny od kąta */}
              {wysokoscSloncaSt >= 0 ? (
                <>
                  {/* Promień wchodzący z góry w ozonosferę i dzielący się na odbity ultrafiolet oraz przechodzące barwy */}
                  <line
                    x1="50"
                    y1={Math.max(12, 118 - wysokoscSloncaSt * 4.5)}
                    x2="230"
                    y2="104"
                    stroke="#fef08a"
                    strokeWidth="3"
                  />
                  {/* Odbite / odcięte pasmo ultrafioletu na górze ozonosfery */}
                  <line x1="230" y1="104" x2="310" y2="52" stroke="#a855f7" strokeWidth="1.8" strokeDasharray="4 3" />
                  {/* Przechodzące rozszczepione pasmo w dół przez szczeliny chmur */}
                  <line x1="230" y1="104" x2="312" y2="166" stroke="#fb923c" strokeWidth="2.4" />
                  <line x1="230" y1="104" x2="400" y2="166" stroke="#38bdf8" strokeWidth="2.1" />
                  {geometriaZmierzchu.czyWachlarzZachodowy && (
                    <>
                      <polygon points="300,166 250,198 338,198" fill="#fbbf24" fillOpacity="0.22" />
                      <polygon points="392,166 365,198 460,198" fill="#fb923c" fillOpacity="0.2" />
                    </>
                  )}
                </>
              ) : (
                <>
                  {/* Promień zmierzchowy nurkujący stycznie przez ozonosferę i uderzający od spodu w kryształki lodu 82 km */}
                  <line x1="22" y1="142" x2="210" y2="106" stroke="#fb923c" strokeWidth="2.6" />
                  <line x1="210" y1="106" x2="410" y2="38" stroke="#38bdf8" strokeWidth="2.6" />
                  <line x1="410" y1="38" x2="545" y2="196" stroke="#bae6fd" strokeWidth="2" strokeDasharray="4 3" />
                </>
              )}

              {/* Obserwator */}
              <circle cx="545" cy="196" r="4.5" fill="#f8fafc" />
              <text x="545" y="216" textAnchor="middle" fill="#cbd5e1" fontSize="9.5" fontWeight="600">
                Obserwator na gruncie
              </text>

              {/* Etykiety warstw */}
              <text x="12" y="30" fill="#bae6fd" fontSize="10" fontWeight="700">
                Mezosfera 80–85 km: kryształki lodu (obłoki srebrzyste i echa radarowe) · Sód 90 km
              </text>
              <text x="12" y="100" fill="#5eead4" fontSize="10" fontWeight="700">
                Ozonosfera 15–45 km: odcięcie ultrafioletu (Hartley, Huggins) i pasmo Chappuisa
              </text>
              <text x="12" y="170" fill="#fcd34d" fontSize="10" fontWeight="700">
                Troposfera 0–12 km: chmury, aerozole i silny gradient gęstości
              </text>
            </svg>

            <label className="flex flex-col gap-1 text-xs text-slate-300">
              <span>Zmień wysokość Słońca (+20° dzień → 0° zachód → −18° głęboki zmierzch):</span>
              <input
                type="range"
                min={-18}
                max={20}
                step={1}
                value={wysokoscSloncaSt}
                onChange={(e) => setWysokoscSloncaSt(Number(e.target.value))}
                className="accent-cyan-400 cursor-pointer"
              />
            </label>

            {/* Podgląd bieżącego stanu geometrycznego */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
                <div className="font-bold text-teal-300">Ozonosfera jako rozdzielacz widma</div>
                <p className="text-slate-300 m-0 leading-relaxed">
                  Skoro ozonosfera zatrzymuje i odcina pasmo ultrafioletu (200–360 nanometrów) oraz wycina żółto-pomarańczowy środek widma (pasmo Chappuisa 450–750 nanometrów), to z samej przyczynowości falowej zmienia opór fazowy i grupowy sąsiednich barw. Dodatkowo ogrzewa stratopauzę od minus 56,5°C do minus 2,5°C, przebudowując cały profil gęstości.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
                <div className="font-bold text-sky-300">Kryształki lodu w mezosferze (80–85 km)</div>
                <p className="text-slate-300 m-0 leading-relaxed">
                  {geometriaZmierzchu.depresja > 0
                    ? `Przy Słońcu ${geometriaZmierzchu.depresja}° pod horyzontem geometryczny cień kuli pionowo nad obserwatorem sięga już ${geometriaZmierzchu.wysokoscCieniaNadGlowaKm.toFixed(1)} kilometra. Aby oświetlić kryształki lodu na 82 kilometrach nisko nad widnokręgiem, światło musi najpierw przejść stycznie przez ozonosferę — stąd ich chłodny, srebrzysto-błękitny blask.`
                    : 'Kryształki lodu na 80–85 kilometrach (temperatura od minus 86°C do minus 143°C) pełnią naraz trzy role: mikropryzmatów i soczewek kierunkowego rozpraszania Mie, naładowanych elektrycznie domen odbijających radar 53,5 megaherca oraz warstwy leżącej dokładnie w strefie katalogowej łaty cienia (75–86,9 kilometra).'}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1">
                <div className="font-bold text-amber-300">Wachlarz promieni przed zachodem Słońca</div>
                <p className="text-slate-300 m-0 leading-relaxed">
                  W południe droga przez warstwy jest najkrótsza (1×) i szerokiego wachlarza pod chmurami nie widać. Dopiero przed zachodem, gdy droga przez ozonosferę, warstwę inwersyjną tropopauzy i aerozole rośnie do 40 razy, promienie rozchodzą się spod chmur szerokim klinem — co stawia otwarte pytanie o udział wielowarstwowego rozszczepienia, ugięcia szczelinowego i osobistej paralaksy wobec samej perspektywy torów kolejowych.
                </p>
              </div>
            </div>
          </div>
      </section>

      {/* BLOK 4: OSIEM WYBIÓRCZYCH PRAW FIZYKI */}
      <section
        id="blok-swiatlo-4"
        className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-rose-500/35 space-y-4"
      >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
            <h3 className="text-sm font-bold text-rose-200 m-0">
              4. Osiem Miejsc Wybiórczego Stosowania Praw Fizyki w Modelu Głównego Nurtu
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {OSIEM_SPRZECZNOSCI.map((k) => (
              <article
                key={k.numer}
                className="p-4 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2 text-xs leading-relaxed"
              >
                <div className="flex items-start gap-2">
                  <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 text-rose-200 font-mono font-bold text-[11px] shrink-0">
                    {k.numer}
                  </span>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-100 m-0">{k.tytul}</h4>
                </div>
                <p className="text-slate-300 m-0">
                  <strong className="text-slate-100">Oficjalny opis:</strong> {k.coTwierdziNurt}
                </p>
                <p className="text-slate-300 m-0">
                  <strong className="text-rose-300">Wewnętrzny zgrzyt:</strong> {k.gdzieZgrzyt}
                </p>
                <p className="text-slate-300 m-0">
                  <strong className="text-emerald-300">Surowy odczyt lub fakt:</strong> {k.odczytLubFakt}
                </p>
              </article>
            ))}
          </div>
      </section>

      {/* BLOK 5: KATALOG ANOMALII Z PLIKU LISTA ABSURDÓW OTW */}
      <section
        id="blok-swiatlo-5"
        className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-violet-500/35 space-y-4"
      >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-violet-300 shrink-0" />
              <h3 className="text-sm font-bold text-violet-200 m-0">
                5. Przegląd Tematyczny z Katalogu „Lista Absurdów OTW” (32 Wątki Główne z 471 Punktów)
              </h3>
            </div>
            <span className="text-[11px] text-slate-400">
              Wyświetlane karty: {przefiltrowanyKatalog.length} z {WPISY_KATALOGU_OTW.length}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={szukanaFraza}
                onChange={(e) => setSzukanaFraza(e.target.value)}
                placeholder="Szukaj po słowie kluczowym (np. Sagnac, Fizeau, pryzmat, mezosfera, Księżyc, Czerenkow)..."
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {GRUPY_KATALOGU.map((g) => {
              const active = wybranaGrupaKatalogu === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setWybranaGrupaKatalogu(g.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                    active
                      ? 'bg-violet-500/25 border-violet-400 text-violet-100'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {g.etykieta}
                </button>
              );
            })}
          </div>

          {przefiltrowanyKatalog.length === 0 ? (
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-400">
              Brak kart pasujących do wpisanej frazy. Wyczyść pole wyszukiwania lub przełącz grupę na „Wszystkie”.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {przefiltrowanyKatalog.map((wpis) => (
                <article
                  key={wpis.id}
                  className="p-3.5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-1.5 text-xs leading-relaxed"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-violet-100 m-0">{wpis.tytul}</h4>
                    <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-[10px] font-mono text-slate-300 shrink-0">
                      {wpis.punktyZrodlowe}
                    </span>
                  </div>
                  <p className="text-slate-300 m-0">
                    <strong className="text-sky-300">Obserwacja / doświadczenie:</strong> {wpis.obserwacja}
                  </p>
                  <p className="text-slate-300 m-0">
                    <strong className="text-rose-300">Zgrzyt w OTW i konsensusie:</strong> {wpis.zgrzytOtw}
                  </p>
                  <p className="text-slate-300 m-0">
                    <strong className="text-amber-300">Wątek do sprawdzenia:</strong> {wpis.watekOsrodkowy}
                  </p>
                </article>
              ))}
            </div>
          )}
      </section>

      {/* BLOK 6: STÓŁ OTWARTYCH PYTAŃ BEZ PRZEDWCZESNEGO WYROKOWANIA */}
      <section
        id="blok-swiatlo-6"
        className="p-4 sm:p-5 rounded-2xl bg-slate-950 border border-emerald-500/35 space-y-4"
      >
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-emerald-300 shrink-0" />
            <h3 className="text-sm font-bold text-emerald-200 m-0">
              6. Podsumowanie Warsztatowe — Co Leży na Stole i Co Pozostaje Otwarte
            </h3>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 text-xs leading-relaxed">
            <div className="p-4 rounded-xl bg-slate-900/80 border border-emerald-500/30 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                <Aperture className="w-4 h-4 shrink-0" />
                <span>Twarde fakty z laboratorium</span>
              </div>
              <ul className="list-disc pl-4 space-y-1.5 text-slate-300 m-0">
                <li>
                  Światło fizycznie zwalnia, skręca polaryzację i rozszczepia się na barwy w każdym ośrodku: od powietrza i lodu (229 007 km/s), przez wodę i zawiesinę magnetyczną (203 940 km/s), po diament (123 932 km/s) i kondensat Bosego–Einsteina (17 m/s aż do 0 m/s).
                </li>
                <li>
                  W naszym dziale Pola Magnetyczne jedna wiązka lasera na mikroigłach w polu magnetycznym rysuje okręgi, elipsy, parabole i hiperbole, a zwykłe szkło prążkowane tworzy smugi i pierścienie wędrujące za okiem obserwatora.
                </li>
                <li>
                  Ozonosfera (15–45 km) i kryształki lodu w mezosferze (80–85 km) wraz z warstwą sodu (90 km) są realnymi piętrami filtrującymi, rozszczepiającymi i odbijającymi fale.
                </li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-rose-500/30 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-rose-300">
                <Flame className="w-4 h-4 shrink-0" />
                <span>Miejsca pęknięć w opisie oficjalnym</span>
              </div>
              <ul className="list-disc pl-4 space-y-1.5 text-slate-300 m-0">
                <li>
                  Definicja metra z 1983 roku zamknęła stałość prędkości światła w pętli prawnej, a jednokierunkowego przelotu światła nigdy nie zmierzono.
                </li>
                <li>
                  Ta sama atmosfera bywa uznawana za zbyt słabą do powiększenia tarczy Słońca na horyzoncie, a jednocześnie wystarczającą do ogniskowania zaćmienia Księżyca z dopisaną łatą cienia 75–86,9 kilometra w mezosferze.
                </li>
                <li>
                  Powyżej 35–40 kilometrów kończą się termometry dotykowe, a dalej operują modele odwrotne i „próżnia” z oporem 377 omów, energią i ciemną materią.
                </li>
              </ul>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-sky-500/30 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-sky-300">
                <Compass className="w-4 h-4 shrink-0" />
                <span>Otwarte pytania do dalszego składania</span>
              </div>
              <ul className="list-disc pl-4 space-y-1.5 text-slate-300 m-0">
                <li>
                  Jak ilościowo połączyć ugięcie gradientowe gazów dolnych, rozszczepienie w ozonosferze oraz rozpraszanie na kryształkach lodu mezosfery w jeden spójny model obrazu Słońca i zmierzchu?
                </li>
                <li>
                  W jakim stopniu pole magnetyczne Ziemi oraz naładowane domeny na 80–90 kilometrach wpływają na bieg i opóźnienie sygnałów radarowych oraz wiązek optycznych?
                </li>
                <li>
                  Jak pogodzić w jednej geometrii osobistą paralaksę falowodową (widoczną na szkle prążkowanym i tafli wody) z powtarzalnymi pomiarami kątów elewacji gwiazd i zaćmień?
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-emerald-300" />
              Wszystkie powyższe mechanizmy można sprawdzać na żywo w zakładkach Pola Magnetyczne, Promienie Słoneczne i Cień oraz Model NASA.
            </span>
            <span className="flex items-center gap-1.5">
              <Waves className="w-3.5 h-3.5 text-sky-300" />
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Dział otwarty na dalsze uzupełnianie
            </span>
          </div>
        </section>
    </div>
  );
};
