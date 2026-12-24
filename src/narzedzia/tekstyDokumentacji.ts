/**
 * Zbiorczy moduł obszernych bloków tekstowych, wytycznych metodologicznych,
 * sekcji opisu mapy Wklęsłego Dysku Ziemi (40 030 km), eksporterów TXT/HTML
 * oraz instrukcji badawczej symulatora toroidalnego.
 *
 * Wydzielony z komponentów interfejsu i scen 3D (`WidokLogikiPrzyczynowej.tsx`,
 * `SymulatorToroidalny.tsx`) w celu oddzielenia warstwy treści
 * dokumentacyjnej od logiki obliczeniowej i renderowania.
 */

export interface CausalInstructionRule {
  id: string;
  category: string;
  title: string;
  body: string;
  enabled: boolean;
  userEdited?: boolean;
}

export interface ConcaveDiskMapSection {
  partLabel: string;
  title: string;
  bullets: string[];
}

export const DEFAULT_CAUSAL_RULES: CausalInstructionRule[] = [
  {
    id: 'rule-1-method',
    category: '01. Warsztat analityczny',
    title: 'Dosłowne czytanie geometrii i oddzielanie surowego pomiaru od interpretacji',
    body:
      'Nie opieraj analizy na odruchach z danych treningowych ani nie podmieniaj badanego układu na podręcznikowy globus ziemski. Czytaj dosłownie każdy wykreślony odcinek, kąt i punkt przecięcia. Zawsze oddzielaj surowy pomiar (kąt, czas górowania, wysokość nad horyzontem) od dopisanych do niego założeń geometrycznych.',
    enabled: true,
  },
  {
    id: 'rule-2-language',
    category: '02. Język i pojęcia fizyczne',
    title: 'Czysta polszczyzna, mechanika ciągłego ośrodka, zakaz wzorów i zakaz tabel',
    body:
      'Pisz wyłącznie po polsku, prosto i rzeczowo, bez obcojęzycznych wtrąceń, bez wzorów symbolicznych w tekście, bez pustych ozdobników i bez tabel — nie twórz ani nie stosuj żadnych tabel. Każde zjawisko tłumacz na namacalny mechanizm geometryczny i polowo-ośrodkowy. Nicości nigdy nie przypisuj oporu falowego, pojemności ani ciśnienia — do opisu aktywnej tkanki przenoszącej fale i oddziaływania używaj pojęć matryca wodorowa, ośrodek lub przestrzeń kosmiczna.',
    enabled: true,
  },
  {
    id: 'rule-3-eccentric-disk-horoscope',
    category: '03. Współosiowy Dysk Ziemi (20 015 km / 8,50), Nachylona Obręcz Horoskopu (24,225) i Kopuła Złotego Podziału (36,01)',
    title: 'Dysk Ziemi obraca się współosiowo w środku układu wokół prostego pionowego wrzeciona wewnątrz Obręczy Horoskopu',
    body:
      'Wklęsły dysk Ziemi o promieniu 20 015,0 km i średnicy 40 030,0 km (8,50 jedn. sceny, gdzie jedna jednostka odpowiada 2 354,71 km; kończący się na rancie Antarktydy 90° Pd., bez dodatkowych lądów za rantem) spoczywa współosiowo dokładnie w środku układu i wykonuje jednostajny obrót gwiazdowy (360,9856° na dobę) wokół prostego, pionowego wrzeciona w osi Bieguna Północnego. Na zewnątrz środkowego turkusowego torusa rozciąga się kołowa Obręcz Horoskopu o promieniu wewnętrznym 24,225 jedn. (57 042,7 km; podziałka kątowa sięga 25,105 jedn., a pas dwunastu równych znaków po 30° sięga 26,755 jedn.), nachylona dokładnie o 23,44° wokół osi równonocy (0° Barana do 0° Wagi). Całość zamyka zewnętrzna fioletowa Kopuła Ergosfery o rurze w drugiej potędze złotego podziału (22,25 jedn.) zakotwiczona wewnętrznym wrzecionem bezpośrednio na rancie dysku Ziemi (8,50 jedn.) i rozpięta na równiku aż do trzeciej potęgi złotego podziału (36,01 jedn. / 84 785,0 km, ze skrzyżowaniem na osi pionowej na wysokości plus i minus 17,49 jedn.). Czerwona szpilka obserwatora obraca się wraz z powierzchnią dysku na wybranej szerokości i długości geograficznej.',
    enabled: true,
  },
  {
    id: 'rule-4-axis-sphere-cam2-equator',
    category: '04. Proste Wrzeciono Biegunowe, Łukowe Osie Obserwatora przez Punkt Położenia oraz Zenit Optyczny (0°–180°)',
    title: 'Brak wyginania wrzeciona i jazdy dysku — trzy osie główne biegną przez punkt obserwatora i wyginają się w łuk na Obręcz Horoskopu',
    body:
      'Odrzucono dawne przesuwanie dysku pod obserwatora oraz wyginanie głównego wrzeciona. Pionowe wrzeciono, lej planet i powłoki pola stoją stale prosto w osi Bieguna Północnego w środku układu, natomiast czerwony znacznik obserwatora obraca się razem z powierzchnią dysku na wybranej szerokości i długości geograficznej. Trzy główne osie kosmogramu (Górowanie–Dołowanie, Wschód–Zachód oraz Werteks–Antywerteks) przechodzą bezpośrednio po powierzchni przez punkt położenia obserwatora na Ziemi i wyginają się w przestrzenne łuki trafiające z dokładnością co do minuty w odpowiednie stopnie zewnętrznej Obręczy Horoskopu (24,225 jedn.) — dokładnie tak jak na płaskiej tarczy kosmogramu dla każdej miejscowości świata. Jednocześnie w zakrzywionym falowodzie optycznym pozorny zenit dochodzącej wiązki światła obraca się płynnie od 0° w Otwartym Oku Północy, przez 37,77° w Warszawie i 90° na Równiku, aż do 180° na obrzeżu Antarktydy. Pod układ obserwatora podpięte są sfery dwunastu domów oraz Kamera 2.',
    enabled: true,
  },
  {
    id: 'rule-5-dual-polar-horn-toruses',
    category: '05. Architektura Torusów i Białej Kuli w Złotym Podziale (1 : 1,618 : 2,618 : 4,236), Węzeł Asymetrii (−1,75 / próg −1,59) i Hiperboloida',
    title: 'Biała Kula Sfery Niebieskiej (13,75), trzy torusy wrzecionowe, zielony torus rogowy, trzy donaty z węzłem −1,75 (próg dipola −1,59) i hiperboloida',
    body:
      'Pełną architekturę pola, pracującą spójnie w trybie Złotego Podziału (skala bazowa dysku 4,25 jedn.) oraz na głównym Dysku 3D (skala 8,50 jedn., dokładny przelicznik jeden do dwóch), tworzą współgrające powierzchnie z czystych siatek liniowych bez mlecznych błon:\n• Biała Kula pierwszego złotego podziału (Wewnętrzna Sfera Niebieska): kulista powłoka o promieniu równym pierwszej potędze złotego podziału (13,75 jedn. / 32 385 km), przecięta na pół przez płaszczyznę dysku wzdłuż Równika Niebieskiego i idealnie styczna na obu biegunach osiowych (plus i minus 13,75 jedn.) do węzłów samoprzecięcia środkowego turkusowego wrzeciona.\n• Trzy współosiowe torusy wrzecionowe: wewnętrzne wrzeciono Werteksu przechodzące przez Równik (4,25 jedn.), środkowe turkusowe wrzeciono drugiej potęgi złotego podziału przechodzące przez zewnętrzny rant dysku (8,50 jedn., rozpięte na równiku do 22,25 jedn. i przecinające oś dokładnie na wysokościach plus i minus 13,75 jedn.) oraz zewnętrzne fioletowe wrzeciono trzeciej potęgi złotego podziału przechodzące RÓWNIEŻ dokładnie przez zewnętrzny rant dysku (8,50 jedn., rozpięte na równiku do 36,01 jedn. ze skrzyżowaniem osiowym na wysokościach plus i minus 17,49 jedn.).\n• Jeden centralny torus rogowy: zielony torus o zerowym otworze wewnętrznym (promień główny równy promieniowi rury 4,25 jedn.), łączący środek osi północnej bezpośrednio z rantem dysku Ziemi (8,50 jedn.) przez Równik (4,25 jedn.).\n• Trzy donaty pierścieniowe i węzeł asymetrii (−1,75 jedn.): górny czerwony oraz dolny niebieski donat biegunowy (przechodzące jednocześnie przez oba Złote Koła Podbiegunowe 1,24 i 7,26 jedn. oraz styczne od wewnątrz do turkusowego wrzeciona) i przesunięty pod dysk żółty donat zwrotnikowy osadzony na głębokości geometrycznego węzła przecięcia zielonego torusa rogowego z dolnym niebieskim donatem (−1,75 jedn. / −4 126 km pod dyskiem, powyżej środka kroplowego rdzenia Serca Ziemi spoczywającego na −2,25 jedn. / −5 298 km); żółty donat przebija płaszczyznę dysku dokładnie na obu Złotych Zwrotnikach (3,25 i 5,25 jedn.), trwale łamiąc symetrię góra–dół.\n• Szeroka hiperboloida przeciwprzestrzeni Kena Wheelera: zakotwiczona talią na Złotym Kole Podbiegunowym Północnym (1,24 jedn.) ze stożkiem asymptotycznym siedemdziesięciu dwóch stopni (po trzydzieści sześć stopni od pionu) przechodzącym przez sam Biegun Północny i dokującym bezpośrednio na górnej oraz dolnej koronie ostatniego fioletowego torusa (wysokość plus i minus 22,13 jedn., promień 16,12 jedn.).',
    enabled: true,
  },
  {
    id: 'rule-6-inner-dome-outer-chalices',
    category: '06. Piętra w Wewnętrznej Komorze, Dynamiczna Orbita Księżyca, Przewężenie z Ceres (15,00), Górny Lej i Pętle Opozycji',
    title: 'Rozwarstwienie wysokościowe: Słońce (+0,92 do +3,88), dynamiczny Księżyc (±18,13° do ±28,73° w cyklu 18,613 r.), przekaźnik Ceres i dwie gwiazdy biegunowe',
    body:
      'Zamiast płaskich poziomych kółek wszystkie ciała biegną po rzeczywistych, pochylonych szynach 360° wokół pionowej osi środka Dysku Ziemi, rozdzielonych na piętra wewnątrz dolnej komory oraz współosiowe piętro wrzeciona i górnego leja wysoko ponad nią:\n• Górne piętro słoneczne między zwrotnikami: Słońce wędruje w ciągu roku współosiowo w Złotym Słonecznym Torusie Międzyzwrotnikowym od promienia 7 401 km (3,143 jedn., Zwrotnik Raka) i wysokości +9 136 km (+3,88 jedn., wysoko i wolno w przesileniu letnim 0° Raka), przez promień 10 007,5 km (4,250 jedn., Równik) i wysokość +5 651 km (+2,40 jedn. w równonocach), aż do promienia 12 614 km (5,357 jedn., Zwrotnik Koziorożca) i wysokości +2 166 km (+0,92 jedn. w przesileniu zimowym 0° Koziorożca, czyli zimą o blisko siedem tysięcy kilometrów niżej niż latem). Wokół wędrującego Słońca krążą Merkury (promień pętli 0,60 jedn., nachylenie własne 7,005°, roczna trójlistna epitrochoida z trzema pętlami co około 120°) oraz Wenus (promień pętli 1,05 jedn., nachylenie własne 3,395°, pięciokrotna rozeta).\n• Dynamiczne piętro księżycowe (cykl smoczy 18,613 roku): orbita Księżyca nie jest sztywna ani zawsze szersza od drogi Słońca — każdy miesiąc smoczy wykreśla własną dynamiczną ścieżkę sterowaną cofaniem się węzłów (okres 18,613 roku, czyli 6 798,38 doby). Maksymalne wychylenie płynnie oddycha między Małym Postojem (±18,13°, promień od 3,394 do 5,106 jedn., czyli 7 992–12 023 km — węziej niż zwrotniki Słońca) a Wielkim Postojem (±28,73°, promień od 2,894 do 5,606 jedn., czyli 6 814–13 201 km — szeroko poza zwrotnikami Słońca), na wysokości od +0,50 do +1,94 jedn. (środek +1,22 jedn. nad Równikiem), co odpowiada jednostajnej precesji węzłów wokół osi nachylonej o 23,44° z kwadrupolowym odkształceniem pływowym.\n• Komora poddyskowa: lustrzany Księżyc źródłowy i Węzeł Południowy (−0,50 do −1,94 jedn.) spięte z górnym Księżycem i Węzłem Północnym osią otworkową przez środek Otwartego Oka Północy, a niżej wspólna pochylona pętla poddyskowego dipola pola o promieniu 10 007,5 km (4,25 jedn.) na głębokości od −3 767,5 km do −6 828,6 km (−1,60 do −2,90 jedn., zaczynająca się tuż pod węzłem asymetrii −1,59 jedn. i otaczająca środek kroplowego Serca Ziemi na −5 298,1 km / −2,25 jedn.), pracująca wyłącznie jako dipol apogeum–perygeum całkowicie niezależnie od zaćmień.\n• Współosiowe Wrzeciono Fioletowego Torusa, Przewężenie Pasa Planetoid z Ceres, Górny Kielich z Szeroką Hiperbolą i Dwie Gwiazdy Biegunowe: pionowo nad środkiem Dysku Ziemi w górnej komorze fioletowego wrzeciona (ponad wierzchołkiem turkusowego torusa +13,75 jedn. i pod przewężeniem fioletowego torusa) krąży Mars na wysokości 36 969 km (+15,70 jedn.); dokładnie w przewężeniu osiowym ostatniego fioletowego torusa na wysokości +41 194 km (+17,49 jedn.) Pas Planetoid ściska gardziel do złotego promienia Koła Podbiegunowego Północnego (1,2401 jedn.), a w jej środku pracuje Ceres jako osiowy przekaźnik energii ku górnemu kielichowi. Powyżej Ceres otwiera się gładko aż do korony fioletowego torusa i szerokiej hiperboli na wysokości +52 102 km (+22,13 jedn., promień kołnierza 16,12 jedn.) górny lej planet zewnętrznych niosący kolejno Jowisza (+18,55 jedn.), Saturna (+19,35), Chirona (+20,10), Urana (+20,78), Neptuna (+21,26), Plutona (+21,85) oraz Pas Kuipera. Podczas opozycji ze Słońcem wszystkie te ciała zbliżają się ku osi leja i wykreślają przestrzenne pętle ruchu wstecznego (retrogradacji). W obu sprzężonych ogniskach samoprzecięcia fioletowego torusa świecą symetrycznie dwie gwiazdy biegunowe: na górze Gwiazda Polarna (+17,49 jedn. / +41 194 km) oraz na dole pod środkiem dysku Polaris Australis (−17,49 jedn. / −41 194 km).',
    enabled: true,
  },
  {
    id: 'rule-7-concave-disk-map-metrics',
    category: '07. Logika miar Mapy Wklęsłego Dysku Ziemi (40 030 km) i dwubarierowa misa oceaniczna',
    title: 'Misa hydrostatyczna (+108,61 km), wał przy Oku Północy (60 km, +2,95 km), niecka Kielicha (445 km) i wydłużenie metra',
    body:
      'Mapa Wklęsłego Dysku Ziemi (1280×1280, średnica 40 030,0 km, promień od osi północnej do korony Antarktydy 20 015,0 km) ma stały krok południkowy 111,194 km na każdy 1° szerokości na całej tarczy. W przekroju pionowym powierzchnia oceanów tworzy dwubarierową misę równowagi hydrostatyczno-diamagnetycznej przy obrocie dobowym: na krawędzi Otwartego Oka Osi Północnej (promień 60,0 km, 89,46° Pn., obwód 377 km) odpychanie pola przy gardzieli utrzymuje wał wodno-lodowy o wzniosie +2,95 km chroniący przed wlewaniem się Oceanu Arktycznego do otworu, za nim na granicy Podlodowego Kielicha Elektromagnetycznego (promień 445,0 km, 86,00° Pn.) leży kołowa niecka spoczynkowa o minimum +0,107 km (107 m), a dalej ku brzegom siła odśrodkowa unosi lustro oceanu parabolicznie przez +1,84 km na Kole Podbiegunowym Pn. (2 606 km), +27,15 km na Równiku (10 007,5 km) i +82,16 km na Kole Podbiegunowym Pd. (17 409 km) aż po +108,61 km na obrzeżu Antarktydy (20 015 km). W kierunku wschód–zachód wraz z wachlarzowym rozchodzeniem się południków rozpręża się matryca wodorowa, wydłużając lokalny metr obwodowy: 1,0000× w Oku Północy, 1,03× na Kole Podbiegunowym Pn., 1,08× w Polsce (52° Pn.), 1,5708× na Równiku (62 879 km rysunkowych daje 40 030 km w terenie), 2,55–2,60× na szerokości Australii (8 360 km rysunkowych Perth–Sydney daje 3 290 km drogowych) oraz 6,87× na Kole Podbiegunowym Południowym.',
    enabled: true,
  },
  {
    id: 'rule-8-diurnal-clockwork',
    category: '08. Zegarowa zgodność Płaskiego Kosmogramu i Kamery 2',
    title: 'Minutowa dokładność czterech chwil doby dla Słońca i Księżyca',
    body:
      'Płaski Kosmogram Babiloński i zsynchronizowany z nim widok Kamery 2 zachowują minutową zgodność czterech węzłowych chwil doby dla Słońca i Księżyca w każdym miejscu i dniu roku: Wschód pokrywa się z lewym ramieniem osi horyzontu (ASC), Górowanie ze strzałką górnego południka (MC), Zachód z prawym ramieniem horyzontu (DSC), a Dołowanie (przejście ciała po okręgu zwrotnika na najdalszy łuk po przeciwnej stronie osi północnej) z dolną strzałką południka (IC).',
    enabled: true,
  },
  {
    id: 'rule-9-asc-mc-dsc-light-optics',
    category: '09. Optyka transformacyjna wnęki i geodezyjne promienie światła przez osie ASC – MC – DSC',
    title: 'Rzeczywisty zasięg światła na dysku, geodezyjne całkowane numerycznie w ośrodku sferoidalnym, stała tarcza 0,533° i próg horyzontu −0,833°',
    body:
      'Związek między położeniem fizycznego Słońca lub Księżyca nad współosiowym dyskiem a ich znacznikiem na nachylonej o 23,44° Obręczy Horoskopu (promień wewnętrzny 24,225 jedn. / 57 042,7 km) wynika wprost z geodezyjnej optyki wirującej wnęki: światło nie biegnie po prostej z linijki, lecz podąża po łukach geodezyjnych wyliczanych bezpośrednio przez ścisłe całkowanie numeryczne czwartego rzędu w anizotropowej optyce transformacyjnej opartej na spłaszczonych współrzędnych sferoidalnych wokół płaskiego dysku. Takie odwzorowanie zapewnia pełną izotropię kierunkową przy powierzchni bez deformacji gwiazdozbiorów, stałą średnicę kątową Słońca i Księżyca wynoszącą około pół stopnia (0,533°) dzięki promieniowej kompresji przestrzeni optycznej oraz naturalny próg pozornego horyzontu na minus 0,833° wynikający z wykładniczej warstwy ugięcia przy ziemi. Zamiast sztucznego stożka z latarki zasięg światła wyznacza warunek lokalnego horyzontu: promienie docierają tam, gdzie ciało stoi nad lokalną osią Wschód–Zachód, dzieląc granicę na czystą gałąź wschodzącą i zachodzącą. Przy wschodzie i zachodzie wiązki kładą się płasko stycznie wzdłuż osi Wschodu i Zachodu, w górowaniu schodzą w płaszczyźnie południka pod rzeczywistą wysokością, a po stycznej nad terminatorem zawracają łagodnie ku górze ponad strefą nocy.',
    enabled: true,
  },
  {
    id: 'rule-10-smooth-clock-synced-views',
    category: '10. Synchronizacja widoków Przestrzeni Dysku i Torusa oraz płynny zegar symulacji',
    title: 'Wspólna mechanika wszystkich scen przestrzennych, przekroje 180° i płynny suwak prędkości do 30 dni/s',
    body:
      'Wszystkie sceny przestrzenne — widok Przestrzeni Dysku oraz zakładka Torus z podwidokami Układu Dwu-biegunowego, Torusów Strefowych i Modelu 3D w Złotym Podziale — pracują na spójnej skali wymiarów i mechaniki (dysk Ziemi o promieniu 20 015,0 km / 8,50 jedn., Biała Kula Sfery Niebieskiej 13,75 jedn., środkowe wrzeciono 22,25 jedn., zewnętrzna kopuła 36,01 jedn., Złoty Słoneczny Torus Międzyzwrotnikowy, pionowe wrzeciono z przewężeniem Ceres na 15,00 jedn., projekcja otworkowa Księżyca i Węzłów przez Otwarte Oko, zasięg dnia i nocy z gałęziami ASC/DSC oraz zakrzywione falowody światła Słońca, Księżyca i obu gwiazd biegunowych). Symulator czasu obraca się całkowicie płynnie w każdej klatce (bez skoków co sekundę), z możliwością zmiany kierunku biegu czasu (+ / −) oraz logarytmicznym suwakiem prędkości od 1 minuty na sekundę aż po 30 dni na sekundę — pozwala to w kilka sekund sprawdzić zarówno obrót dobowy i wschody w miastach, jak i roczne wędrowanie Słońca między zwrotnikami, ruch Węzłów Księżycowych oraz pętle opozycji planet zewnętrznych w leju.',
    enabled: true,
  },
  {
    id: 'rule-11-subdisk-core-fortuna-spirit-column',
    category: '11. Dwubiegunowy Dipol Poddyskowy (r = 10 007,5 km), Gardziel Węzłów i Ciągły Wał Fazowy Fortuny i Ducha (±5 003,8 km)',
    title: 'Dipol pola pod dyskiem (poniżej węzła −1,59 wokół rdzenia −5 298 km), dudnienie 5,9970 r. z osią Węzłów oraz wał Fortuny i Ducha na Obręczy Horoskopu',
    body:
      'W oficjalnej astronomii tak zwana Lilith jest wyłącznie sztucznym, pustym punktem geometrycznym w próżni (pustym apogeum bez żadnego ciała fizycznego). W układzie toroidalnym nazwy Lilith (⚸ — biegun zasysający) oraz Selena (⯝ — biegun wypychający, dokładnie 180° naprzeciw) nie oznaczają żadnej osobnej bryły, lecz służą jako robocze znaczniki kierunku poddyskowego dipola magnetyczno-dielektrycznego wirującego w dolnej komorze na pochylonej pętli o promieniu 10 007,5 km (4,25 jedn.) na głębokości od −3 767,5 km do −6 828,6 km (−1,60 do −2,90 jedn., zaczynającej się pod węzłem asymetrii −1,59 jedn. i otaczającej środek kroplowego Serca Ziemi na −5 298,1 km / −2,25 jedn.). Oś ta jest całkowicie niezależna od zaćmień Słońca i Księżyca. Chwilowa oś dipola faluje o ±15,43° w rytmie 31,81 dnia i ±9,63° w rytmie półrocznym Słońca (205,89 dnia; pełny zakres −30,32° do +30,83°), cofając się wstecznie przez 55,79% czasu, a jej średni bieg prosty (+40,6790°/rok, okres 8,85 roku) z cofającą się centralną Gardzielą Węzłów (☊–☋, −19,3512°/rok, okres 18,60 roku) tworzy cykl dudnienia (+60,0302°/rok): zrównanie osi co 2,9985 roku (1 095,18 doby) i pełny obieg co 5,9970 roku (2 190,35 doby), zgodny z sześcioletnim wahaniem długości doby i fal skrętnych płynnego jądra. Na nachylonej o 23,44° Obręczy Horoskopu (promień wewnętrzny 57 042,7 km / 24,225 jedn. wokół środka 0, 0, 0) ciągłe gałęzie fazowe Fortuny i Punktu Ducha pracują bez przeskoku o wschodzie i zachodzie Słońca: turkusowe oczko ⊗ schodzi pionowo w dół bezpośrednio pod przecięciem turkusowych cięciw, fioletowe oczko ⦶ unosi się pionowo nad przecięciem fioletowych cięciw, a łączący je przestrzenny złoty wał przechodzi przez żółtą kulkę równowagi (●) na płaszczyźnie tarczy (0 km skoku w nów i pełnię, ±1 902,5 km przy mniejszym złotym podziale 63,4°, ±3 857,8 km w kwadrach 90°/270°, ±4 985,6 km przy większym złotym podziale 116,6° oraz pełny skok ±5 003,8 km / ±2,125 jedn. i rozpięcie całkowite 10 007,5 km w trygonach 120° i 240°).',
    enabled: true,
  },
  {
    id: 'rule-12-armillary-observer-axis-and-rings',
    category: '12. Osie Obserwatora, Przecięcie na Lokalnej Kopule i Jednostajny Obrót Gwiazdowy',
    title: 'Brak płaskich prętów przez środek, lokalny zenit obserwatora i ścisły czas gwiazdowy południka bez błędu ±2,47°',
    body:
      'Zapis ustaleń potwierdzonych dla wszystkich stref szerokości (od Bieguna Południowego przez Zwrotniki i Równik po Biegun Północny):\n• Przebieg trzech osi głównych i ich właściwe przecięcie na kopule: płaski kosmogram rysuje osie Górowania–Dołowania, Wschodu–Zachodu oraz Werteksu–Antywerteksu jako proste kreski wyłącznie dlatego, że patrzy z góry wzdłuż lokalnego pionu obserwatora (Zenit–Nadir) i rzutuje sferyczną kopułę na płaszczyznę. W przestrzeni trzy wzajemnie prostopadłe płaszczyzny obserwatora (Horyzont, Południk lokalny i Pierwszy Wertykał) kotwiczą się w punkcie położenia obserwatora na dysku, unoszą się w górę na Wewnętrzną Sferę Niebieską (Białą Kulę 13,75 jedn.) i wyznaczają na zewnętrznej Obręczy Horoskopu (24,225 jedn. / 57 042,7 km) dokładne stopnie Górowania, Ascendentu i Werteksu ze stuprocentową zgodnością z płaskim kosmogramem.\n• Spójność rzutu w Kamerze 2: patrząc wzdłuż osobistej osi Zenit–Nadir przechodzącej przez punkt położenia obserwatora, koło południka lokalnego składa się w prostą oś odniesienia przechodzącą przez biegun, a koła Horyzontu i Pierwszego Wertykału odwzorowują geometrię sfery armilarnej dla każdej miejscowości.\n• Jednostajny obrót gwiazdowy i przeliczenie równikowe bez pływania o ±2,47°: ruch dobowy pomiędzy tarczą Ziemi a niebem jest napędzany bezpośrednio czasem gwiazdowym południka (360,9856° na dobę) wokół osi północnej zamiast surowej długości zodiakalnej Górowania — eliminuje to pozorne chybotanie azymutu między tarczą poziomą a nachyloną o 23,44° Obręczą Horoskopu sięgające plus i minus 2,47° (861,6 km na obrzeżu dysku), a w strefach podbiegunowych południk zachowuje ciągłość bez fałszywego przeskoku o 180°.',
    enabled: true,
  },
  {
    id: 'rule-13-analog-astrolabe-360',
    category: '13. Analogowe Astrolabium Mosiężne 360° (Pająk, Reguła i Alidada)',
    title: 'Czysty przyrząd mechaniczny 360° bez cyfrowych łatek, sztucznych kulek i rzymskich godzin na obręczy',
    body:
      'Trójwymiarowy model astrolabium odwzorowuje rzeczywisty dawny przyrząd mosiężny bez sztucznych nakładek komputerowych (bez wiszących etykiet, świecących kulek na grotach gwiazd, cyfrowego celownika Słońca i drucianych sfer):\n• Główna obręcz przednia 360° i mimośrodowe koło Zodiaku na Pająku: zewnętrzny rant Matki ma wygrawerowaną pełną podziałkę kątową od 10 do 360 stopni (co 1°, 5° i 10° zgodnie z ruchem wskazówek zegara od górnej kreski pod Tronem, zamiast rzymskich godzin). Mimośrodowy pierścień Zodiaku na ażurowym Pająku dzieli się na dwanaście znaków po 30° (podziałki 10, 20, 30 w każdym znaku, łącznie 360°), a gwiazdy stałe wskazują płaskie, kute groty mosiężne.\n• Dwuramienna Reguła przednia i Alidada tylna z przeskokiem osiowym: oba wskaźniki mają klasyczną postać dwuramienną z przeskokiem w piaście środkowej, dzięki czemu jedna ciągła, ostra krawędź odczytowa biegnie dokładnie przez geometryczny środek sworznia na obie strony tarczy, pozwalając wprost odczytywać stopień Zodiaku, wysokość na siatce almukantaratów, datę kalendarową oraz kąt na obręczy 360°.',
    enabled: true,
  },
  {
    id: 'rule-14-pendant-subdisk-heart-and-upper-wankel',
    category: '14. Żelazno-Magnetytowe Serce Ziemi (7-letni Priapus, r = 1 295 km), Opaska z Bizmutu (3 956 km), Splot 4 Oczek (6 946 km) i Wankel',
    title: 'Architektura poddyskowa w kilometrach na wzór srebrnego wisiora, obieg Węzłów góra–dół (173,31 d) i rezonans 41,85 roku',
    body:
      'Podział ról między dolnym silnikiem poddyskowym a górnym układem słonecznym wewnątrz turkusowego torusa (promień 10 007,5 km / 4,25 jedn.):\n• Żelazno-magnetytowe Serce Ziemi (7-letni Priapus ⯟) i Szyjka Klepsydry Wirowej: w samym centrum pod Otwartym Okiem Bieguna Północnego na głębokości bazowej −5 298,1 km (−2,25 jedn.) pracuje gładka kroplowa bryła stałej szerokości o promieniu bazowym 1 295,1 km (0,55 jedn.; górna czasza 2 072,1 km, dolny koniuszek 518,0 km) ze strzałką skierowaną pionowo w dół, wykonująca asymetryczną 7-letnią pulsację pionową o amplitudzie ±565,1 km (±0,24 jedn.) i obrót zgodnie z cyklem Priapusa (51,4286°/rok, okres 7,0000 lat = 2 556,75 doby, dający z sześcioletnim dudnieniem Węzeł–Lilith 5,9970 roku pełny okres zestrojenia fazowego 41,85 roku). Szczyt Serca łączy się z Otwartym Okiem Północy (promień 60 km) gładką szyjką klepsydry wirowej oplecioną czterema spiralnymi włóknami.\n• Ciągła Opaska z Bizmutu (360°, promień 3 955,9 km) oraz Półksiężyce Lilith i Seleny: dolny koniuszek Serca otacza symetrycznie na głębokości −6 145,8 km jeden ciągły, srebrzysto-błękitny pierścień diamagnetyczny z bizmutu o promieniu głównym 3 955,9 km (1,68 jedn., przekrój rury 150,7 km), który odpycha pole równomiernie z każdej strony i utrzymuje Serce w osi. Po obu bokach Serca (wewnątrz opaski, na osi dipola 8,85 roku) pracują dwa zwrócone na zewnątrz półksiężyce połączone gładkimi wstęgami strumienia Hermite’a z biegunami Lilith (zasysanie) i Seleny (wypychanie) na ich pochylonej pętli poddyskowej o promieniu 10 007,5 km.\n• Splot 4 Oczek Węzłów (dwie przeplecione ósemki pod kątem 90°, szpice na promieniu 6 946,4 km / 2,95 jedn.), 4 Poziome Gniazda i 4 Filary: wokół Opaski z Bizmutu i Serca oplatają się dwa węzły ósemkowe obracające się z fazą Węzłów Księżycowych (18,60 roku). Pierwszy węzeł (0° i 180°) tworzy dwa pełne kanały przelotowe łączące dół z górą przez cztery małe poziome gniazda wirowe równoległe do dysku (dwa w dolnych oczkach i dwa na górnej warstwie Księżyca w punktach ☊ i ☋), ze zmianą kierunku cyrkulacji co sezon zaćmieniowy (173,31 doby). Drugi węzeł (90° i 270° — Brzuchy Smoka) wysyła w górę cztery symetryczne łuki filarowe zakończone płaskimi pierścieniami oporowymi podpierającymi od spodu płytę dysku Ziemi.\n• Kamera 3 („Śledź Jądro / Serce Ziemi”) oraz Górny Wankel Merkurego i Rozeta Wenus: przycisk Kamery 3 przykleja środek obrotu widoku bezpośrednio do pulsującego Serca Ziemi przy pełnej swobodzie obrotu myszką i przybliżania. Na górnym piętrze Słońca roczny ślad Merkurego (±182,6 dnia wokół bieżącej daty) wykreśla naturalną trójlistną obwiednię silnika Wankla z trzema pętlami wstecznymi co około 120°, a ślad Wenus gładką rozetę złotego podziału.',
    enabled: true,
  },
  {
    id: 'rule-16-zero-match-inference',
    category: '16. Wniosek z 0% Zgodności Oficjalnego Modelu — Zakaz Tłumaczenia Mechaniki Tarczy Pojęciami Niedziałającego Globusa',
    title: 'Zasada samochodu bez kół: odrzucenie podręcznikowych protez i składanie właściwego modelu wyłącznie z surowych zależności tarczy i kopuły',
    body: [
      'Wniosek badawczy wynikający bezpośrednio ze statystyki kanonu zaćmień (punkt 15):',
      '• Czego dowodzi wynik 0 na 452 (0,0% zgodności): skoro czysta geometria obracającego się ze stałą prędkością globusa oraz stałych elips Ziemi i Księżyca nie trafia samodzielnie ani jednego zaćmienia w całym dwustuleciu (w 66,4% nie daje nawet styku stożka cienia całkowitego z bryłą, a w pozostałych 152 przypadkach pudłuje bez wyjątku o setki lub tysiące kilometrów), to Ziemia i jej otoczenie nie mogą być szkolnym układem kulisto-eliptycznym. To, że katalog NASA zgadza się z obserwacjami dopiero po nałożeniu czterech warstw ręcznych łat (kilkuset wyrazów odkształcających tor Księżyca, ręcznej tabeli zwalniania obrotu Ziemi spisanej z dawnych obserwacji, spłaszczenia biegunów i dwóch różnych promieni Księżyca), nie potwierdza prawdziwości globusa — pokazuje jedynie, że do błędnej bryły doklejono po fakcie matematyczne protezy przepisane z realnych cykli nieba.',
      '• Zasada samochodu bez kół: jeżeli z samochodu zdejmie się koła, to mimo sprawnego silnika, kierownicy i skrzyni biegów ten samochód nie pojedzie. Tak samo model geometryczny, który po zdjęciu dopisanych po fakcie łat nie trafia ani jednego zjawiska (0%), nie jedzie i nie może być używany jako narzędzie wyjaśniające.',
      '• Zakaz przemycania pojęć z modelu globusa: tłumaczenie zjawisk widocznych na kosmogramie wyuczonymi pojęciami z niedziałającego modelu (np. podręcznikową płaszczyzną obiegu kulistej Ziemi wokół Słońca) jest błędem błędnego koła i sabotuje badanie. W klasycznych źródłach o Sferze Niebieskiej słowo ekliptyka oznacza wyłącznie widomy szlak Słońca na tle nachylonego o 23,44° koła Zodiaku (360°) względem Równika Niebieskiego (płaszczyzny dysku), przecinający trzy lokalne koła obserwatora (ASC–DSC, MC–IC, VX–AVX), Węzły (☊–☋) oraz cięciwy fazowe Fortuny i Punktu Ducha.',
      '• Właściwy cel badania: celem nie jest jałowe obalanie oficjalnej wersji ani spór ze szkolnymi definicjami, lecz odkrycie i złożenie właściwego, działającego mechanizmu świata wyłącznie z twardych elementów — mierzalnych kątów, rytmów czasu, zbieżności osi na tarczy i kopule, układów cięciw i rzeczywistych obserwacji nieba.',
    ].join('\n'),
    enabled: true,
  },
  {
    id: 'rule-17-droga-swiatla-gwiazda-plancka-zacmienia',
    category: '17. Droga Światła, Spadająca Gwiazda Plancka, Powłoki Optyczne i Magnetooptyczne Zaćmienia Przestrzenne',
    title: 'Zawijanie pola wokół dysku ciągniętego przez Serce Ziemi, skala ognisk 0,53°, trzy reżimy falowodu i lej wygaszenia bez zmiennej bryły',
    body: [
      'Złożenie mechaniki przyciągania, zakrzywionej drogi światła oraz przestrzennych zaćmień Słońca i Księżyca na wklęsłym dysku Ziemi:',
      '• Spadająca Gwiazda Plancka i zawijanie pola wokół dysku: żelazno-magnetytowe Serce Ziemi zawieszone pod Otwartym Okiem Północy na głębokości −5 298,1 km (promień bazowy 1 295,1 km, kroplowy koniuszek zwrócony pionowo w dół) działa jak wirująca Gwiazda Plancka spadająca nieustannie przez gęsty kondensat wodorowy. Ruch ten pociąga za sobą płytę dysku Ziemi jako materialną płaszczyznę bezwładności (dlatego ciążenie dociska nas pionowo w dół ku płycie), a wypychane spod jądra ósemkowe kanały strumienia opływają zewnętrzną krawędź Antarktydy na promieniu 20 015 km, zawijają się ponad powierzchnię dysku w czaszę komory wewnętrznej (10 007,5 km) i wkręcają z powrotem w centralną gardziel Otwartego Oka Północy (promień 60 km) pomiędzy dwoma przeciwbieżnymi prądami krawędziowymi pierścienia.',
      '• Powłoki Złotego Podziału jako Horyzont Optyczny i rzeczywista skala pół stopnia (0,53°): Biała Kula Wewnętrznej Sfery Niebieskiej (13,75 jedn. / 32 385 km), nachylona o 23,44° Obręcz Horoskopu (36,01 jedn. / 57 042,7 km) oraz zewnętrzna Kopuła Ergosfery (36,01 jedn. / 84 785 km) nie są ścianami z kamienia, lecz kolejnymi horyzontami optycznymi pola, na których wzrok obserwatora odczytuje styczny kierunek nadchodzącego promienia, podczas gdy Równik Niebieski pokrywa się z poziomą płaszczyzną bezwładności współosiowego dysku. W skali modelu (1 jedn. odpowiada 2 354,71 km) pozorna tarcza 0,53° (32 minuty kątowe) oznacza w komorze wewnętrznej zwarte jądro ogniskowe Słońca o średnicy od 38,3 km zimą do 69,0 km latem (średnio 53,7 km) oraz ognisko Księżyca o średnicy od 14,2 km do 27,4 km (średnio 20,8 km), natomiast rzutowana wzdłuż stycznej linii wzroku na Białą Kulę daje pozorny krąg o średnicy 301 km, a na Obręcz Horoskopu krąg o średnicy 530 km.',
      '• Zakrzywiona Droga Światła w trzech reżimach oraz względny czas i metr: zwykłe ugięcie gazowe ku dołowi spłaszcza tarczę przy horyzoncie i nie potrafi sprowadzić wysokiego Słońca poniżej linii wzroku. W spolaryzowanej matrycy wodorowej światło biegnie prostopadle do lokalnych włókien pola po wygiętych ku górze łukach horocyklicznych, których pozorny zenit optyczny obraca się płynnie od 0° w Oku Północy przez 90° na Równiku do 180° na rancie Antarktydy — równoważąc obwodowe wydłużenie lokalnego metra i utrzymując stałą tarczę 0,53° oraz względny czas słoneczny każdego południka. Nad dyskiem pracują trzy płynnie połączone reżimy: gardziel arktyczna przy Otwartym Oku, łuk czaszy torusa nad strefami umiarkowanymi i zwrotnikami oraz brzegowy falowód rantu Antarktydy, który w grudniu prowadzi światło po zewnętrznym obrzeżu 90° Pd. (dzięki czemu cień zaćmienia z 4 grudnia 2021 roku wchodzi na Antarktydę pod obserwowanym azymutem południowo-wschodnim 114,8° od strony rantu, omijając pogrążoną w nocy Arktykę).',
      '• Zaćmienia Słońca i Krwawy Księżyc w węźle Zodiaku: gdy ognisko Słońca i ognisko Księżyca zrównują się w węźle na szlaku Zodiaku, powstaje wąski osiowy stożek wygaszenia (w zależności od wzajemnej wysokości domykający się na powierzchni dysku jako pas cienia całkowitego, w powietrzu tuż nad dyskiem jako jasna obrączka albo na styk jako zaćmienie hybrydowe). Podczas pełni w węźle wygaszenie i przesilenie sprzężenia samego ogniska Księżyca widoczne jest jednocześnie z całej nocnej strefy dysku jako miedzianoczerwona tarcza Krwawego Księżyca — również przy poziomych zaćmieniach, gdy zakrzywione łuki falowodu utrzymują oba światła jednocześnie nisko nad horyzontem.',
    ].join('\n'),
    enabled: true,
  },
  {
    id: 'rule-18-krzywoliniowa-optyka-wheelera-i-pierscien-drogi-mlecznej',
    category: '18. Krzywoliniowa Optyka Falowodowa Kena Wheelera, Dwie Gwiazdy Biegunowe i Pierścień Drogi Mlecznej',
    title: 'Brak prostych linii we wszechświecie, zenity Gwiazdy Polarnej i Polaris Australis za osłoną brzegową oraz pierścień galaktyczny',
    body: [
      'Złożenie krzywoliniowej optyki pola dielektryczno-magnetycznego Kena Wheelera z dwubiegunowym falowodem gwiazd biegunowych oraz zawiniętym obrazem głębokiego kosmosu:',
      '• Brak prostych linii we wszechświecie: zgodnie z mechaniką pola Kena Wheelera proste linie we wszechświecie w ogóle nie istnieją — każde zaburzenie ośrodka, strumień magnetyczny oraz prowadzona przez niego wiązka światła podążają po zakrzywionych torach poloidalnych przecinających prostopadle kolejne powłoki toroidalne przeciwprzestrzeni i matrycy wodorowej. W miarę oddalania się obserwatora od środka tarczy ku jej obrzeżu lokalny zenit optyczny obraca się płynnie od zera stopni w Otwartym Oku Północy, przez dziewięćdziesiąt stopni na Równiku, aż po pełne sto osiemdziesiąt stopni na rancie Antarktydy.',
      '• Północny falowód Gwiazdy Polarnej oraz południowy falowód brzegowy za osłoną 9,18 jedn.: od położenia obserwatora na dysku Ziemi biegną dwa zakrzywione falowody wzroku o przeciwnej skrętności. Północna wiązka wznosi się ze skrętem przeciwnym do ruchu wskazówek zegara w górę gardzieli wrzeciona prosto do Gwiazdy Polarnej (+17,49 jedn. / +41 194 km), dzięki czemu na biegunie północnym stoi ona pionowo w zenicie, a wokół niej niebo obraca się odwrotnie do wskazówek zegara. Południowa wiązka owija się gładko o sto osiemdziesiąt stopni poza krawędzią dysku na promieniu osłony brzegowej 9,18 jedn. (21 616 km) ze skrętem zgodnym z ruchem wskazówek zegara ku dolnemu ognisku wrzeciona, w którym spoczywa Polaris Australis (−17,49 jedn. / −41 194 km) — wyjaśnia to wprost, dlaczego obserwatorzy na wszystkich południkach południowych wokół Antarktydy patrzą ku jednemu wspólnemu biegunowi południowemu z obrotem nieba zgodnym ze wskazówkami zegara, bez przebijania stałej płyty dysku Ziemi.',
      '• Zawinięty pod kątem sześćdziesięciu stopni Pierścień Drogi Mlecznej i Okno Leja: nachylony pod kątem sześćdziesięciu stopni względem szlaku Zodiaku (z węzłami na pograniczu Bliźniąt i Byka oraz Strzelca i Skorpiona) Pierścień Drogi Mlecznej otacza układ dokładnie jak zawinięty pierścień akrecyjny opisywany dla obserwatora zapadającego się w głąb leja, w pełnej zgodności z szerokokątnymi zrzutami nieba oraz stożkowym oknem obserwowalnego wszechświata. Wzdłuż równikowej płaszczyzny bezwładności (odpowiadającej pasmu wygaszenia w soczewce magnetooptycznej u Kena Wheelera) biegnie ciemny pas pyłowej przesłony, który zasłania centrum naszej Galaktyki, podczas gdy w południowej czaszy widoczne są Obłoki Magellana, a przez przejrzyste biegunowe okna leja otwiera się daleki wgląd w odległe galaktyki.',
    ].join('\n'),
    enabled: true,
  },
  {
    id: 'rule-19-strefowe-torusy-wiatrow-progi-domow-i-odrzucone-zaulki',
    category: '19. Sześć Przeciwbieżnych Komórek Wiatrów (3 + 3), Progi Domów Kosmogramu i Odrzucone Ślepe Zaułki',
    title: 'Sześć zazębionych komórek cyrkulacji nad dyskiem z ruchomą strefą zbieżności pasatów, progi zwrotnikowe i rejestr odrzuconych błędów',
    body: [
      'Współosiowe osadzenie sześciu przeciwbieżnych komórek cyrkulacji bezpośrednio nad tarczą Ziemi (promień 8,50 jedn. / 20 015,0 km), powiązanie z ruchomą strefą zbieżności pasatów i progami kosmogramu oraz rejestr odrzuconych błędów:',
      '• Sześć przeciwbieżnych komórek cyrkulacji troposferycznej (trzy na północy i trzy na południu): dawny sprzeczny układ pięciu stycznych torusów zastąpiono spójnym hydrodynamicznie układem sześciu zazębionych jak koła zębate komórek po obu stronach równika: Komórka Polarna Północna (90° Pn. – 60° Pn., wschodnie wiatry podbiegunowe), Komórka Umiarkowana Ferrela Północna (60° Pn. – 30° Pn., wiatry zachodnie), Komórka Zwrotnikowa Hadleya Północna (30° Pn. – równikowa strefa zbieżności, pasaty północno-wschodnie), Komórka Zwrotnikowa Hadleya Południowa (strefa zbieżności – 30° Pd., pasaty południowo-wschodnie), Komórka Umiarkowana Ferrela Południowa (30° Pd. – 60° Pd., ryczące wiatry zachodnie) oraz Komórka Polarna Południowa (60° Pd. – 90° Pd., wschodnie wiatry obrzeża). Układ napędza gładka funkcja prądu wirowego ze śrubowym skrętem Coriolisa, mieści się w całości wyłącznie nad powierzchnią dysku (do wysokości 0,68 jedn.) bez wystawania za zewnętrzny rant Antarktydy (8,50 jedn.) i oddycha sezonowo wraz z równikową strefą zbieżności pasatów podążającą za rocznym ruchem Słońca.',
      '• Zasada czytelności (pojedyncze ujęcia) oraz progi osi i domów kosmogramu: widoki strefowe i pola głównego pozwalają włączać pojedyncze, przejrzyste ujęcia tematyczne bez nakładania zbędnych warstw. Na dysku Równik (0°) wyznacza strefę zbieżności i blokadę osi Werteksu, ściany obu Zwrotników (23,44° Pn. i 23,44° Pd.) wyzwalają przeskok Werteksu przy przejściu Słońca przez zenit, a oba Koła Podbiegunowe (66,56° Pn. i 66,56° Pd.) odwracają oś Ascendent–Descendent o sto osiemdziesiąt stopni i przełączają podział dwunastu domów na stabilny system Regiomontanusa.',
      '• Jawnie odrzucone ślepe zaułki badawcze: w toku weryfikacji wykluczono i odrzucono błędne rozwiązania robocze — odrzucono mimośrodowe przesuwanie i toczenie dysku Ziemi pod obserwatora wraz z wyginaniem pionowego wrzeciona, odrzucono sztywną pojedynczą orbitę Księżyca traktowaną błędnie jako zawsze szersza od pasa zwrotników, odrzucono nieparzysty układ pięciu stycznych torusów wiatrowych ścinających się na granicach i wystających za brzeg dysku, odrzucono mleczne półprzezroczyste błony oraz sztuczne przerywane linie na głównych torusach, odrzucono sztuczne odkształcanie głównych torusów i wrzeciona w obracający się w rytmie dobowym trójkąt Reuleaux z trzema wirami satelitarnymi oraz traktowanie bryły Reuleaux jako wewnętrznego horyzontu pod dyskiem, odrzucono niestabilne dwupunktowe podparcie rdzenia, odrzucono tłumaczenie zachodów zwykłym ugięciem gazowym w dół lub wielokrotnym odbiciem od sztywnej kopuły, a także odrzucono wszelkie próby łączenia poddyskowej osi Lilith–Selena lub siedmioletnich cykli pomocniczych z zaćmieniami Słońca i Księżyca.',
    ].join('\n'),
    enabled: true,
  },
  {
    id: 'rule-20-wewnetrzna-sfera-niebieska-oktanty-270-i-zenit-lokalny',
    category: '20. Wewnętrzna Sfera Niebieska (Biała Kula 13,75), Osiem Oktantów 270° i Osobisty Zenit Obserwatora',
    title: 'Trzy prostopadłe koła obserwatora wycinające oktanty 270° na kopule, punkty spoczynkowe osi oraz granica gwiazd stałych na 36,01 jedn.',
    body: [
      'Rozstrzygnięcie geometrii trzech osi głównych kosmogramu, trójkątów sferycznych dwieście siedemdziesiąt stopni oraz warstw kopuły na podstawie źródeł astronomii sferycznej i audytu optyki:',
      '• Biała Kula pierwszego złotego podziału jako Wewnętrzna Sfera Niebieska: wszystkie klasyczne systemy domów i osi opisują wewnętrzną kopułę nieba rozpiętą wokół obserwatora, a nie powierzchnię zewnętrznego globusa. W architekturze złotego podziału naturalnym nośnikiem tej kopuły jest Biała Kula o promieniu równym pierwszej potędze złotego podziału (13,75 jedn. / 32 385 km), przecięta przez płaszczyznę dysku dokładnie wzdłuż Równika Niebieskiego i styczna na biegunach (plus i minus 13,75 jedn.) do węzłów samoprzecięcia środkowego turkusowego wrzeciona — dzięki temu wewnętrzne wrzeciono dwunastu domów i zewnętrzna czasza torusa odpowiadają sobie wzajemnie bez załamywania kątów.',
      '• Prawdziwe pochodzenie trójkąta 270° (osiem potrójnie prostokątnych oktantów kopuły): trzy główne koła lokalnego nieba — Horyzont, Południk lokalny oraz pionowy Pierwszy Wertykał (wschód–zenit–zachód) — przecinają się na kopule pod kątami prostymi (dziewięćdziesiąt stopni w każdym narożu), dzieląc całą Sferę Niebieską na osiem przystających trójkątów krzywoliniowych o sumie kątów równej dwieście siedemdziesiąt stopni. Pochylone o 23,44° koło Zodiaku przecina te trzy prostopadłe koła dokładnie w punktach Górowania (MC), Wschodu (ASC) oraz Werteksu (VX). Natomiast jedynym rzeczywistym dynamicznym śladem trójpłatowym w układzie jest roczna obwiednia Merkurego wokół wędrującego Słońca (trzy pętle ruchu wstecznego co około sto dwadzieścia stopni).',
      '• Dlaczego ASC i VX mają punkty zamrożenia, a MC obraca się zawsze: oś Wschód–Zachód (ASC–DSC) i oś Werteks–Antywerteks (VX–AVX) są ze sobą ściśle sprzężone dopełnieniem szerokości geograficznej (Werteks na danej szerokości zachowuje się jak Ascendent na szerokości dopełniającej do dziewięćdziesięciu stopni). Dlatego w środku bieguna północnego i na obrzeżu południowym (90°) płaszczyzna Horyzontu pokrywa się z Równikiem Niebieskim i oś ASC–DSC zamiera nieruchomo w punktach równonocy, a wzdłuż całego okręgu Równika (0°) pionowy Pierwszy Wertykał pokrywa się z Równikiem Niebieskim i zamiera oś VX–AVX. Z kolei oś Górowania–Dołowania (MC–IC) jest bezpośrednią wskazówką lokalnego południka słonecznego i gwiazdowego — obraca się o pełne trzysta sześćdziesiąt stopni na dobę na każdej szerokości świata i z samej definicji czasu dobowego nie ma nigdzie punktu spoczynkowego.',
      '• Osobisty Zenit każdego obserwatora oraz zewnętrzna granica gwiazd stałych (36,01 jedn.): zenit nie jest wspólnym biegunem północnym dysku — każdy obserwator ma swój własny, osobisty pion (oś Zenit–Nadir) przechodzący pionowo przez jego położenie na dysku ku jego lokalnemu szczytowi kopuły, a płaski kosmogram stanowi dokładny widok wzdłuż tej osi w sam środek przecięcia jego trzech kół. Środkowe wrzeciono (22,25 jedn.) zamyka zewnętrzny kielich planetarny do Plutona, natomiast właściwa sfera dalekich gwiazd stałych (w której dobowa paralaksa boczna obserwatora zanika poniżej tysięcznych części sekundy łuku) zaczyna się na zewnętrznej Kopule Ergosfery trzeciej potęgi złotego podziału (36,01 jedn. / 84 785 km).',
    ].join('\n'),
    enabled: true,
  },
  {
    id: 'rule-21-kerr-wheeler-grawitacja-unifikacja',
    category: '21. Zbieżność Wiru Kerra, Mechaniki Pola Kena Wheelera oraz Fizycznej Przyczyny Grawitacji',
    title: 'Jedna maszyna geometryczna w opisie relatywistycznym i polowym, porównanie wykresów Wheelera z przekrojem torusów oraz ciążenie jako drenaż dielektryczny',
    body: [
      'Złożenie geometrii wirującego leja Kerra, mechaniki pola dielektryczno-magnetycznego Kena Wheelera oraz fizycznej przyczyny ciążenia na płaskim dysku:',
      '• Jedna maszyna geometryczna w dwóch językach: wykazano ścisłą zbieżność między wielowarstwową geometrią wirującego leja Kerra a modelem pola magnetyczno-dielektrycznego Kena Wheelera. W opisie relatywistycznym dla określonych wartości spinu horyzonty, granica ergosfery i rozkład masy układają się naturalnie w ciąg pierwszej, drugiej i trzeciej potęgi złotego podziału (1,618 / 2,618 / 4,236) wokół płaskiego dysku osobliwości pierścieniowej oraz stożkowych hiperboloid stałego kąta. W opisie ciśnieniowym Wheelera dokładnie tę samą strukturę tworzy pozioma płaszczyzna bezwładności (nazywana przez niego wprost dyskiem akrecyjnym), centralny odpływ przeciwprzestrzenny w samym rdzeniu (określany w jego pracach o budowie atomu wprost mianem czarnej dziury) oraz sprzężona klepsydra hiperboloidy z płaszczem torusa magnetycznego domykającym całkowity bilans ciśnień na trzeciej potędze złotego podziału.',
      '• Zestawienie wykresów Kena Wheelera z przekrojem naszych torusów: cztery mimośrodowe, styczne od wewnątrz okręgi na rysunkach Wheelera przedstawiają widok z góry na biegun służący do wykreślania spiralnej rozety linii pola widocznej pod soczewką magnetooptyczną, natomiast nasze styczne okręgi budują przekrój boczny powłok. W przekroju bocznym u Wheelera wewnętrzny rdzeń wewnątrz zagnieżdżonych powłok wrzecionowych ma postać ostrego dwustożka opartego na krawędzi dysku, właściwa gardziel hiperboloidy zaciska się wąsko w samym centrum tarczy na osi Bieguna Północnego i rozchyla pod kątem złotych trójkątów (pełny kąt rozwarcia lejka osiemdziesiąt pięć stopni wynikający z kąta precesji), a boczne płaty pola przyjmują kształt niesymetrycznych kropel spłaszczonych przy równiku i wbijających się z boku w płaszczyznę dysku.',
      '• Fizyczna przyczyna grawitacji i pionu na płaskim dysku: grawitacja nie jest osobną czwartą siłą przyrody, zakrzywianiem pustki ani przyciąganiem masy przez masę, lecz niespolaryzowanym, dośrodkowym zasysaniem dielektrycznym — wypadkowym spadkiem ciśnienia wytwarzanym w kondensacie wodorowym przez chaotycznie zorientowane wiry atomowe materii. Ponieważ powrotne strumienie niskiego ciśnienia wielkiego torusa schodzą się z góry i z dołu dokładnie w poziomej płaszczyźnie bezwładności, gęsta materia oraz woda oceanów są dociskane prostopadle do powierzchni dysku na całej jego szerokości bez potrzeby umieszczania pod spodem kulistej bryły. Gdyby jednak górna i dolna półkula torusa były idealnie symetryczne, na samej płaszczyźnie równikowej panowałby stan nieważkości bez wyróżnionego dołu — stały wektor ciążenia skierowany pionowo w dół pod tarczę Ziemi oraz żyroskopowe odchylenie osi magnetycznej i precesja wynikają bezpośrednio ze złamania symetrii góra–dół przez przesunięty pod dysk węzeł asymetrii złotego podziału (−1,59 jedn.) oraz poddyskowy rdzeń odpływu dielektrycznego (Serce Ziemi na −2,25 jedn.).',
    ].join('\n'),
    enabled: true,
  },
  {
    id: 'rule-22-czysty-model-zacmien-trzech-bryl-i-wykaz-5-lat',
    category: '22. Moduł Zaćmień Słońca i Księżyca (1900–2100): Czysta Geometria Trzech Brył, Podstawy Pomiarowe i Wykaz Pięciu Łat',
    title: 'Domyślny rdzeń czystej geometrii trzech brył bez łat, wielomiany Czebyszewa serii 440, pomiarowy rejestr obrotu Ziemi oraz laboratorium pięciu łat katalogowych',
    body: [
      'Pełna dokumentacja przebudowy modułu przestrzennego zaćmień Słońca i Księżyca — co zostało wprowadzone, na jakiej podstawie źródłowej, jak działa czysty mechanizm geometryczny oraz jakie sztuczne łaty stosują oficjalne kanony zaćmień:',
      '• 1. Co zostało wprowadzone i naprawione w module zaćmień: dawny silnik oparty na uproszczonym szeregu analitycznym Browna z 1954 roku zastąpiono dwustuletnimi tablicami wielomianów Czebyszewa serii 440 dla Słońca, wspólnego środka masy układu Ziemia–Księżyc, Księżyca, Merkurego i Wenus na lata 1900–2100 wraz z poprawką czasu opóźnienia biegu światła i relatywistyczną skalą czasu dynamicznego. Dawne dziesięcioletnie przybliżenie obrotu Ziemi zastąpiono kompletnym rejestrem siedmiuset dziewięćdziesięciu czterech bezpośrednich pomiarów obrotu Ziemi od 1900 roku do listopada 2026 roku bez doklejania zgadywanej paraboli na przyszłe dziesięciolecia, dodając dla dat po listopadzie 2026 roku pasmo nieusuwalnej niepewności losowej Hubera, a kąt obrotu globusa uniezależniono od administracyjnej zmiany sekund przestępnych poprzez wyliczanie go wprost z fizycznego czasu obrotu Ziemi. Usunięto sprzeczność kształtu Ziemi (dawniej spłaszczona elipsoida w zaćmieniach Słońca i uśredniona kula w zaćmieniach Księżyca) — jedna spłaszczona elipsoida Ziemi o promieniu równikowym 6378,1366 km i biegunowym 6356,7519 km rzuca teraz na Księżyc autentycznie spłaszczony cień eliptyczny bez sztucznej atmosferycznej nadbudówki. Usunięto mieszanie dwóch różnych promieni Księżyca między sąsiednimi punktami obrazu w programie cieniującym globus — domyślnie cały model używa jednej fizycznej bryły Księżyca o promieniu 1737,151 km oraz czystej fotosfery Słońca o promieniu 695 700,0 km. Zamiast sztucznie domkniętej pętli wykreślono w przestrzeni rzeczywistą, otwartą trajektorię Księżyca z jednego pełnego obiegu gwiazdowego (27,32 doby) wraz z widoczną luką niedomknięcia sięgającą tysięcy kilometrów. Naprawiono także odwrócone oznaczenie węzła wstępującego i zstępującego we wszystkich czterystu pięćdziesięciu siedmiu zaćmieniach Księżyca, przesunięty numer lunacji, zmyśloną wartość archiwalnej poprawki zegarowej z publikacji z 1987 roku oraz błędny znak trzydziestego trzeciego współczynnika południowego postoju Księżyca.',
      '• 2. Na jakiej podstawie źródłowej i pomiarowej oparto model: położenia i prędkości brył pochodzą z oficjalnego pliku binarnego wielomianów Czebyszewa serii 440 dopasowanego do pomiarów czasu powrotu impulsów laserowych odbijanych od odbłyśników na Księżycu z dokładnością rzędu trzynastu milimetrów. Rejestr obrotu Ziemi pochodzi z historycznych i miesięcznych szeregów pomiarowych Obserwatorium Marynarki Wojennej Stanów Zjednoczonych oraz codziennych pomiarów interferometrii radiowej długich baz prowadzonych przez Międzynarodową Służbę Ruchu Obrotowego Ziemi w Obserwatorium Paryskim, natomiast oszacowanie rozrzutu przyszłego obrotu Ziemi pochodzi ze stochastycznego modelu błądzenia losowego Hubera z 2006 roku. Wymiary brył przyjęto ściśle według pomiarowych standardów odniesienia bez narzutów zaćmieniowych: elipsoida Ziemi ze standardu konwencji geodezyjnych z 2010 roku (odwrotność spłaszczenia 298,25642, warstwa cienia równa zero kilometrów), średni promień bryły Księżyca wokół środka masy z niemal siedmiu miliardów pomiarów księżycowego wysokościomierza laserowego (1737,151 km, przy przesunięciu środka figury geometrycznej względem środka masy o 1,935 km) oraz nominalny promień fotosfery Słońca na głębokości optycznej dwóch trzecich według uchwały Międzynarodowej Unii Astronomicznej z 2015 roku (695 700,0 km, co daje na średniej odległości kąt 959,231 sekundy łuku). Cały podział na czystą geometrię i nakładki oparto na ustaleniach raportu badawczego Fizyczno-Geometryczny Model Zaćmień 1900–2100 oraz na weryfikacji rozdziałów od czterdziestego siódmego do pięćdziesiątego piątego dzieła Algorytmy Astronomiczne Jeana Meeusa i publikacji z 1987 i 2006 roku.',
      '• 3. Jak działa czysta geometria trzech brył i laboratorium porównawcze: w trybie domyślnym silnik bierze w wybranej chwili czasu położenia i wektory prędkości trzech brył w równiku chwilowym daty, obraca elipsoidę Ziemi o rzeczywisty kąt gwiazdowy wynikający wyłącznie z pomiarowego czasu obrotu Ziemi i prowadzi proste styczne zewnętrzne oraz wewnętrzne między kulą Słońca a kulą Księżyca (dla zaćmień Słońca) oraz między kulą Słońca a spłaszczoną, sezonowo nachyloną elipsoidą Ziemi (dla zaćmień Księżyca). Przecięcie osi i pobocznicy stożka z elipsoidą Ziemi wyznacza bez żadnych mnożników korygujących szerokość pasa cienia, czas trwania fazy centralnej z pełnej pochodnej prędkości plamy cienia po obracającej się powierzchni oraz oświetlenie każdego punktu globusa i tarczy Księżyca. Obok czystego rdzenia dodano w bocznym panelu przełącznik porównawczy, który pozwala jednym kliknięciem włączyć lub wyłączyć każdą z pięciu łat katalogowych i na żywo odczytać w kilometrach oraz sekundach, o ile sztuczne klajstrowanie zmienia wynik czystej geometrii.',
      '• 4. Wykaz pięciu sztucznych łat katalogowych odsłanianych przez moduł: (Pierwsza łata — mezosferyczna ściana cienia Ziemi w zaćmieniach Księżyca) czysta spłaszczona elipsoida Ziemi daje na orbicie Księżyca cień o prawie dwa procent mniejszy niż wynika ze zmierzonych czasów wejścia cienia w kratery, co powoduje rozjazd każdego kontaktu o około osiemdziesiąt pięć do dziewięćdziesięciu sekund; aby to załatać, katalogi zastępują spłaszczoną Ziemię kulą ze średniego promienia czterdziestu pięciu stopni i powiększają cień starą regułą Chauveneta o jedną pięćdziesiątą (co zawyża półcień aż o dziewięćdziesiąt trzy sekundy), regułą Danjona o jedną osiemdziesiątą piątą (narzut około siedemdziesięciu pięciu kilometrów, wciąż za mały o dwanaście kilometrów i trzydzieści sześć sekund w zaćmieniach z lat 2022 i 2025) albo współczesną pojęciową ścianą mezosferyczną Heralda i Sinnotta zawieszoną na wysokości 86,9 km nad Ziemią (przy czym między wejściem a wyjściem z cienia pozostaje niewyjaśniona asymetria rzędu dziesięciu kilometrów zrzucana na złudzenie wzrokowe obserwatorów). (Druga łata — pompowanie promienia Słońca pod szerokość pasa cienia) przy fizycznej fotosferze 695 700 km teoretyczny pas zaćmienia całkowitego na Ziemi jest zbyt szeroki względem obserwacji terenowych, dlatego kanony z 2006 roku utrzymują zawyżoną dziewiętnastowieczną stałą heliometryczną Auwersa z 1891 roku równą 695 989,25 km (narzut 289,25 km), a ponieważ podczas zaćmienia z ósmego kwietnia 2024 roku w miejscowości Gunter w Teksasie wewnątrz katalogowej granicy cienia przez całe pięćdziesiąt sekund świeciły perły Baily’ego, współczesne publikacje pompują promień Słońca dalej do poziomu widma błyskowego 696 221–696 246 km (narzut 521 do 546 km), ścinając pas cienia o półtora do dwóch kilometrów na każdej krawędzi. (Trzecia łata — podwójny promień Księżyca i przesunięcie środka figury) oficjalny kanon zaćmień Słońca odrzuca jedną bryłę Księżyca i w tym samym zaćmieniu stosuje jednocześnie większy promień 1737,966 km (lub 1738,091 km) dla półcienia oraz mniejszy promień dolinowy 1736,646 km dla cienia całkowitego — przeskok o 1,32 do 1,45 km zmieniający czas trwania o ponad cztery sekundy i szerokość pasa o prawie trzy kilometry — mimo że pomiary laserowe wykazują jedną bryłę 1737,151 km, której środek geometryczny jest przesunięty względem środka masy o 1,935 km, a oś główna obrócona o około osiemset siedemdziesiąt pięć metrów. (Czwarta łata — tłumienie płynnego jądra Księżyca w tablicach ruchu) aby wielomiany serii 440 zgadzały się z odbiciami laserowymi na poziomie centymetra, wprowadzono w nich sztuczny człon tarcia na granicy hipotetycznego ciekłego jądra i płaszcza Księżyca; przy całkowaniu wstecz na tysiąclecia w serii 441 człon ten staje się niestabilny numerycznie i musiał zostać wyłączony, ujawniając dryf pozycji. (Piąta łata — zgadywane parabole nieprzewidywalnego obrotu Ziemi) publikacja z 1987 roku zakładała dla zaćmienia z dwunastego sierpnia 2026 roku poprawkę obrotu równą 88,0 s, a kanon z 2006 roku 75,1–75,5 s, podczas gdy rzeczywiste pomiary z 2026 roku wynoszą około 69,2 s (błąd odpowiednio niemal dziewiętnastu sekund oraz sześciu sekund, przesuwający pas cienia o blisko trzy kilometry na wschód), a dla końca dwudziestego pierwszego wieku niepewność losowa Hubera sięga trzydziestu trzech sekund czasu, czyli piętnastu do trzydziestu jeden kilometrów przesunięcia pasa na równiku.',
      '• 5. Statystyka zgodności i rozbieżności czystego modelu trzech brył na całej próbie 909 zaćmień (1901–2100, w tym 572 zjawiska w epoce zmierzonego obrotu Ziemi do listopada 2026 roku oraz 337 zjawisk po listopadzie 2026 roku): sama oś geometryczna stożka z wielomianów serii 440 zgadza się z katalogami ze średnią różnicą zaledwie trzydziestu metrów dla 452 zaćmień Słońca i sześćdziesięciu jeden metrów dla 457 zaćmień Księżyca. Jednak po zdjęciu sztucznych łat: (a) bez zewnętrznej tabeli zegarowej obrotu Ziemi w tej samej chwili czasu zegarowego w progu dziesięciu kilometrów trafia tylko 6 z 286 centralnych zaćmień Słońca (dwa procent), a pozostałe 280 pudłuje średnio o 71,35 km (maksymalnie 213,36 km); (b) nawet po podpięciu prawdziwego pomiarowego obrotu Ziemi czysta geometria (Słońce 695 700 km, Księżyc 1737,151 km) w progu jednego kilometra szerokości i jednej sekundy czasu trwania trafia 0 ze 135 zaćmień całkowitych Słońca (zero procent zgodności — pas jest w każdym przypadku szerszy średnio o 3,79 km od katalogu i 3,96 km od widma błyskowego, maksymalnie o 15 km, a faza całkowita dłuższa średnio o 3,65 s; dwa katalogowe zaćmienia obrączkowe z 1927 i 1948 roku oraz trzynaście mieszanych stają się w maksimum całkowitymi); (c) sam katalog z 2006 roku na odcinku 2006–2026 pomylił już obrót Ziemi do 5,88 s (do 5,74 km przesunięcia trasy), katalog z 1987 roku do 18,82 s, a w latach 2027–2100 zgadywana parabola katalogu odbiega od ostatniego pomiaru średnio o 22,19 km (do 62,41 km) przy losowej niepewności Hubera przekraczającej piętnaście do trzydziestu kilometrów; (d) w 457 zaćmieniach Księżyca czysta spłaszczona elipsoida Ziemi bez ściany 86,9 km daje promień cienia mniejszy w każdym zjawisku średnio o 85,80 km od pomiarów zakryć kraterów, przez co w progu nawet dwóch minut czasu trwania trafia 0 ze 166 zaćmień całkowitych i 0 z 288 zaćmień cieniowych (zero procent zgodności — faza całkowita jest krótsza średnio o 321,1 s, maksymalnie o 1368 s, a częściowa średnio o 297,7 s, maksymalnie o 2136 s), a 20 z 457 zaćmień Księżyca zmienia sam swój rodzaj (osiem całkowitych spada do częściowych, sześć częściowych do półcieniowych, a sześć półcieniowych traci kontakt z półcieniem).',
      '• 6. Sprzeczności logiczne i geometryczne modelu konsensusu oraz porównanie płaskiej kartki ze spiralą przestrzenną: (1) Elastyczna mata zakrzywionej czasoprzestrzeni kontra Słońce przyspawane nieruchomo w punkcie zerowym — Ogólna Teoria Względności wyjaśnia grawitację uginaniem czasoprzestrzeni obrazowanym jako rozciągnięta elastyczna mata z ciężką kulą pośrodku i mniejszymi kulkami toczącymi się po lejku, co stanowi błędne koło przyczynowe (kulki staczają się w dołek na macie wyłącznie dlatego, że w laboratorium działa pod nią grawitacja Ziemi) oraz redukcję objętości do płaskiej tkaniny; jednocześnie w tej samej astronomii Słońce ma pędzić z prędkością 220 km/s przez Galaktykę (lub 369,8 km/s względem promieniowania tła), lecz cały silnik efemeryd i zaćmień w ogóle tego nie liczy, przyspawując Słońce nieruchomo w punkcie (0, 0, 0) i ignorując ucieczkę Słońca o 109 781 km (lub 184 542 km) podczas 499 sekund biegu światła oraz przesunięcie układu Ziemia–Księżyc o 282,1 km (lub 474,2 km) w ciągu 1,282 sekundy przelotu cienia z Księżyca na Ziemię. (2) Płaska kartka ze stałą 3,14159 kontra zakrzywiona przestrzeń i ruch śrubowy — czysty dowód pitagorejski zamyka obwód nieruchomego, płaskiego koła w granicy 3,141592653590 (już przy 96 bokach zewnętrzny wielokąt opisany spada do 3,14271460), natomiast na otwartej spirali śrubowej (skok 24,60 procent promienia daje dokładnie 3,144000, a skok 27,52 procent promienia daje 3,14460551) lub w ujemnej krzywiźnie leja stosunek drogi do średnicy rośnie powyżej 3,14159, a przy locie Słońca 220 km/s skacze aż do 23,4166; mimo to cały rachunek zaćmień działa wyłącznie na płaskiej kartce i rozsypuje się po podstawieniu 3,144 (dryf południka 30,71 km na dobę, rozjazd nowiu o 32,59 minuty w miesiącu). (3) Jedna Ziemia o dwóch sprzecznych kształtach w tym samym miesiącu — twarda spłaszczona elipsoida bez atmosfery w zaćmieniu Słońca i napompowana o 75 do 86,9 km kula w zaćmieniu Księżyca czternaście dni później, z dziesięciokilometrową asymetrią wejścia i wyjścia z cienia tłumaczoną złudzeniem oka. (4) Jeden Księżyc o dwóch różnych promieniach naraz (skok o 1,32 km między półcieniem a cieniem w tej samej sekundzie), przesunięcie środka figury względem środka masy o 1,935 km oraz człon tarcia hipotetycznego ciekłego jądra wyłączany w tablicach serii 441 z powodu niestabilności numerycznej. (5) Pompowanie promienia Słońca o 289 do 546 km nad fotosferę w połączeniu z nieprzewidywalnym obrotem Ziemi oraz faktem, że przez ponad połowę czasu czysty stożek cienia Księżyca w ogóle nie dolatuje do powierzchni Ziemi.',
    ].join('\n'),
    enabled: true,
  },
  {
    id: 'rule-23-baza-i-silnik-efemeryd-1900-2100',
    category: '23. Pełna Baza i Silnik Obliczeń Astronomiczno-Astrologicznych (1900–2100) oraz Katalog Rezerwowy Obiektów',
    title: 'Weryfikacja raportu specyfikacji, jedenaście kroków redukcji astrometrycznej, trzydzieści jeden ciał wielomianowych z przelotem Apophisa w 2029 roku oraz zachowanie dwudziestu trzech punktów aktywnego Kosmogramu',
    body: [
      'Dokumentacja weryfikacji raportu Specyfikacja Obliczeń Astronomiczno-Astrologicznych oraz architektury pełnej bazy silnika efemeryd przygotowanej w dziale Logika na lata 1900–2100:',
      '• 1. Wynik weryfikacji zgodności raportu z oficjalnymi tablicami wielomianowymi: procedury matematyczne z pierwszych sześciu rozdziałów raportu (skale czasu z ciągłą sklejaną poprawką obrotu Ziemi, ruch bieguna i poprawki bieguna nieba, trzy iteracje czasu biegu światła z opóźnieniem relatywistycznym Shapiro, ugięcie światła w polu Słońca, aberracja relatywistyczna Lorentza oraz macierz precesji i nutacji z lat 2000–2006) wykazują pełną zgodność z wektorami obserwacyjnymi poniżej jednej setnej sekundy łuku w całym przedziale od września 1899 roku do stycznia 2101 roku. Potwierdzono również pełną zgodność przelotu planetoidy 99942 Apophis w dniu trzynastego kwietnia 2029 roku o godzinie 21:45:04 czasu uniwersalnego (minimum odległości 38 011,34 km od środka Ziemi, czyli 31 633,21 km nad równikiem elipsoidy przy prędkości 7,423 km/s, z trwałym przejściem orbity z grupy Atena o półosi 0,9222 jednostki astronomicznej i okresie 323,5 doby do grupy Apolla o półosi 1,1034 jednostki astronomicznej i okresie 423,3 doby). Jednocześnie wykryto wewnętrzną rozbieżność czterech godzin w przykładowej tabeli kontrolnej siódmego rozdziału samego raportu dla dat pierwszego kwietnia i pierwszego maja 2029 roku o godzinie zerowej: czas gwiazdowy, sześć osi lokalnych, wierzchołki domów, średni węzeł i punkt Priapus autor raportu policzył dla godziny zerowej czasu uniwersalnego, lecz długości Słońca, Księżyca i planet przepisał z popularnej tabeli internetowej publikującej pozycje dla północy czasu wschodniego Ameryki Północnej (godziny czwartej czasu uniwersalnego) z obcięciem sekund łuku w dół do pełnych minut kątowych (stąd w tabeli raportu Słońce 11,70 stopnia i Księżyc 221,17 stopnia zamiast rzeczywistych wartości z godziny zerowej równych 11,5507 stopnia dla Słońca i 218,6761 stopnia dla Księżyca, co przesunęło tamte przykładowe punkty hermetyczne o około dwa i pół stopnia, a chwilę prenatalną o około cztery godziny).',
      '• 2. Podział między aktywnym Kosmogramem (23 punkty) a pełną bazą rezerwową w dziale Logika: na głównym kole i w tabelach Kosmogramu pozostawiono wyłącznie dotychczasowe dwadzieścia trzy punkty, nie zaśmiecając wykresu nowymi obiektami, ale podnosząc pod spodem dokładność wszystkich dwudziestu trzech punktów do pełnych tablic wielomianów Czebyszewa serii 440 oraz tablic małych ciał na lata 1899–2101 (usunięto dawne urwanie tablic Ceres i Chirona na roku 2060, skorygowano podwójną nutację punktu Priapus o siedemnaście sekund łuku, wprowadzono rzut sferyczny Średniej Lilith i Seleny z orbity nachylonej o 5,145 stopnia, wyliczono oskulacyjny węzeł prawdziwy i apogeum Księżyca z czystego wektora stanu bez skażenia aberracją światła, dodano do wyboru szósty system domów Porfiriusza oraz wyeliminowano skok różnicowy prędkości Fortuny i Ducha w pobliżu progu arktycznego).',
      '• 3. Zawartość pełnej bazy silnika efemeryd przygotowanej na przyszłość w podzakładce Baza i Silnik Efemeryd: repozytorium obejmuje wszystkie trzydzieści jeden ciał fizycznych Układu Słonecznego (Słońce, Księżyc, osiem planet z poprawką ruchu środka Plutona wokół środka masy układu Pluton–Charon o 2131,45 km, pięć planetoid pasa głównego Ceres, Pallas, Juno, Westa i Hygiea, dziesięć obiektów za Neptunem Eris, Haumea, Makemake, Gonggong, Quaoar, Sedna, Orkus, Salacia, Waruna i Iksjon, cztery centaury Chiron, Folus, Nessus i Chariklo oraz trójodcinkowe gęste wielomiany planetoidy 99942 Apophis z jednogodzinnym krokiem wokół przelotu w kwietniu 2029 roku), pełny zestaw punktów księżycowych z topocentrycznym rozszczepieniem fizycznego apogeum i pustego ogniska elipsy oraz wyszukiwaniem metodą Brenta przejść przez węzły, perygeum, apogeum i miesięcznych postojów deklinacyjnych, sześć biegunów osi lokalnych z jawnym wskaźnikiem inwersji arktycznej, siedem punktów hermetycznych Paulusa z Aleksandrii w wariancie klasycznym i ciągłym, sześć systemów domów z monotonicznym domknięciem stożkowym powyżej koła podbiegunowego, dokładne wyznaczanie punktu prenatalnego cofniętego o osiemdziesiąt osiem stopni ruchu Słońca oraz trójwymiarową redukcję piętnastu gwiazd stałych pasa Zodiaku i obu biegunów nieba.',
    ].join('\n'),
    enabled: true,
  },
  {
    id: 'rule-24-wymiary-zwrotniki-przeliczniki-i-zloty-podzial-mapy',
    category: '24. Księga Wymiarów, Zwrotników, Przeliczników Skali oraz Porównanie Rzutów Sfery ze Złotym Podziałem',
    title: 'Policzone do końca miary zwrotników i misy hydrostatycznej, przeliczniki sceny i optyki atmosferycznej oraz rozstrzygnięcie relacji między sferą 23,44° a Złotym Dyskiem i mapą 1280×1280',
    body: [
      'Pełne zestawienie wymiarów, przeliczników skali oraz wyników badania zwrotników na podstawie porównania Generatora Kartograficznego Wklęsłego Dysku Ziemi, modułu wymiarów aplikacji oraz raportu Audyt Matematyczno-Fizyczny Symulatora Optycznego:',
      '• 1. Główne przeliczniki skali i dwa warianty całki misy hydrostatycznej: promień całkowity dysku wynosi 8,5000 jednostki sceny, czyli 20 015,00 km (średnica 17,0000 jednostki, czyli 40 030,00 km; obwód rysunkowy rantu 53,4071 jednostki, czyli 125 758,0 km). Jedna jednostka sceny odpowiada dokładnie 2 354,7059 km (odwrotnie 1 000 km to 0,4246815 jednostki), a w siatce równoodległościowej jeden stopień południka ma stałe 111,1944 km (0,047222 jednostki; jedna minuta łuku 1,8532 km; jedna sekunda łuku 30,89 m). Przy okresie obrotu gwiazdowego 23 godziny 56 minut 04,0905 sekundy (86 164,0905 s) zamknięty wzór paraboliczny Generatora Kartograficznego ze stałym przyspieszeniem odniesienia 9,80665 m/s² daje wzniosy +1,84 km na Kole Podbiegunowym Północnym, +14,85 km na Zwrotniku Raka, +27,15 km na Równiku (cięciwa powietrzna 10 007,54 km, dłuższa o 36,8 m), +43,14 km na Zwrotniku Koziorożca, +82,16 km na Kole Podbiegunowym Południowym oraz +108,61 km (0,04612 jednostki) na Koronie Antarktydy, natomiast całkowanie ze zmiennym ciągiem pionowym od 9,832 m/s² na osi północnej przez 9,780 m/s² na Równiku do 9,825 m/s² na rancie daje odpowiednio +1,84 km, +14,85 km, +27,18 km, +43,21 km, +82,25 km oraz +108,65 km (różnica obu wariantów nie przekracza czterdziestu do dziewięćdziesięciu metrów na dystansie dwudziestu tysięcy kilometrów).',
      '• 2. Policzone do końca parametry obu zwrotników, Równika i kół podbiegunowych na płaskiej tarczy liniowej: (a) Koło Podbiegunowe Północne (66,5607° Pn.) — promień 2 606,32 km (1,1069 jednostki, ułamek 0,13022), średnica 5 212,64 km, wznios +1,84 km, nachylenie zbocza 0,081 stopnia (1,41 m/km), obwód rysunkowy 16 376,0 km, obwód w terenie 15 923,0 km (wydłużenie metra 1,0284 raza), szerokość jednej piętnastostopniowej strefy czasowej 682,3 km na rysunku i 663,5 km w terenie; (b) Zwrotnik Raka (23,4393° Pn.) — promień 7 401,18 km (3,1431 jednostki, ułamek 0,36978), średnica 14 802,36 km, cięciwa powietrzna 7 401,19 km, wznios +14,85 km, nachylenie zbocza 0,230 stopnia (4,02 m/km), obwód rysunkowy 46 503,0 km, obwód w terenie 36 726,8 km (wydłużenie metra 1,2662 raza), szerokość jednej strefy czasowej 1 937,6 km na rysunku i 1 530,3 km w terenie, wysokość zenitalnego Słońca w przesileniu letnim +3,8800 jednostki (+9 136,3 km, fizyczna średnica rdzenia ogniska dla tarczy 0,533 stopnia równa 85,0 km); (c) Równik (0,0000°) — promień 10 007,50 km (4,2500 jednostki, dokładnie 0,50000), średnica 20 015,00 km, wznios +27,15 do +27,18 km, nachylenie 0,312 stopnia (5,44 m/km), obwód rysunkowy 62 879,0 km, obwód w terenie 40 030,0 km (wydłużenie metra 1,5708 raza), szerokość jednej strefy czasowej 2 620,0 km na rysunku i maksymalne 1 667,9 km w terenie, wysokość Słońca w równonocy +2,4000 jednostki (+5 651,3 km, rdzeń ogniska 52,6 km); (d) Zwrotnik Koziorożca (23,4393° Pd.) — promień 12 613,82 km (5,3569 jednostki, ułamek 0,63022), średnica 25 227,64 km, cięciwa powietrzna 12 613,89 km, wznios +43,14 do +43,21 km, nachylenie 0,393 stopnia (6,85 m/km), obwód rysunkowy 79 255,0 km, obwód w terenie 36 726,8 km (identyczny jak na Zwrotniku Raka przy wydłużeniu metra 2,1580 raza), szerokość jednej strefy czasowej 3 302,3 km na rysunku i symetryczne 1 530,3 km w terenie, wysokość Słońca w przesileniu zimowym +0,9200 jednostki (+2 166,3 km, spadek względem lata o 2,9600 jednostki, czyli 6 969,9 km; rdzeń ogniska 20,2 km); (e) Koło Podbiegunowe Południowe (66,5607° Pd.) — promień 17 408,68 km (7,3931 jednostki, ułamek 0,86978), średnica 34 817,36 km, wznios +82,16 do +82,25 km, nachylenie 0,540 stopnia (9,43 m/km), obwód rysunkowy 109 382,0 km, obwód w terenie 15 923,0 km (wydłużenie metra 6,8694 raza), szerokość jednej strefy czasowej 4 557,6 km na rysunku i 663,5 km w terenie.',
      '• 3. Badanie przełożenia standardowych zwrotników z kulistej sfery (23,4393°) na płaski dysk kontra złote proporcje (1,618034) oraz werdykt dla mapy 1280×1280: z żadnego klasycznego rzutu geometrycznego kulistej sfery o nachyleniu 23,4393 stopnia na pełny płaski dysk nie wychodzą samoistnie dokładne złote proporcje. W rzucie liniowym równoodległościowym stosunek promienia Zwrotnika Koziorożca do Zwrotnika Raka wynosi 1,70430 zamiast 1,61803 (różnica 5,33 procent), stosunek rantu do Zwrotnika Koziorożca wynosi 1,58675 zamiast 1,61803 (różnica 1,93 procent), promienie zwrotników odbiegają od złotych ułamków (0,38197 oraz 0,61803, czyli 7 645,05 km i 12 369,95 km) dokładnie o 243,87 km (0,1036 jednostki), a promienie kół podbiegunowych odbiegają od złotych ułamków (0,14590 oraz 0,85410, czyli 2 920,15 km i 17 094,85 km) dokładnie o 313,83 km (0,1333 jednostki). Wynika to stąd, że na kuli odległość zwrotnika od równika i koła podbiegunowego od bieguna jest tym samym kątem 23,4393 stopnia, podczas gdy w złotym podziale odległość złotego zwrotnika od równika (0,11803 promienia) odpowiada liniowo kątowi 21,2461 stopnia (kąt żyromagnetyczny Kena Wheelera), a odległość złotego koła podbiegunowego od bieguna (0,14590 promienia) odpowiada liniowo kątowi 26,2616 stopnia. Rzut stereograficzny daje stosunek zwrotników 2,32103 i wysyła biegun południowy w nieskończoność, rzut wiernopowierzchniowy Lamberta wypycha równik na 0,70711 promienia tarczy, a rzut perspektywiczny z odległości 1,6850 promienia kuli zawija południową strefę podbiegunową z powrotem do zera. Złoty Dysk w symulatorze optycznym powstaje więc wyłącznie przez nieliniowy operator wymierny Padégo, który nagina krok południkowy (od 127,29 km na stopień przy biegunie do 100,79 km w pasie międzyzwrotnikowym przy tarczy 20 015 km, albo powiększa średnicę tarczy do 44 162,20 km przy zachowaniu pasa 5 212,64 km). Bezpośredni pomiar pikseli obecnej mapy 1280×1280 potwierdza jej wzorcową dokładność w siatce liniowej 20 015 km (środek 639,5; promień 630,5 piksela; okręgi dokładnie na 14, 82, 157,5, 233, 315, 397, 472,5 i 548 pikselu), dlatego samego pliku obrazu mapy nie należy przerabiać — dla modułu promieni słonecznych jest on już dynamicznie przekształcany w locie operatorem Padégo.',
      '• 4. Brakujące wymiary przestrzenne brył polowych i przeliczniki optyczno-atmosferyczne z audytu: trzy współosiowe wrzeciona strefowe mają talie na Równiku 4,2500 jednostki (10 007,5 km, szczyty osiowe ±7,6454 jednostki, czyli ±18 002,6 km), na Złotym Kole Podbiegunowym Południowym 7,2599 jednostki (17 094,9 km, szczyty ±16,3160 jednostki, czyli ±38 419,4 km) oraz na rancie 8,5000 jednostki (20 015,0 km, szczyty ±13,7533 jednostki, czyli ±32 385,0 km). Równikowe wrzeciono Werteksu przecina torus rogowy dokładnie nad Złotym Zwrotnikiem Raka (promień 3,2467 jednostki = 7 645,1 km, wysokość ±4,1299 jednostki = ±9 724,7 km), a styk torusa rogowego z dolnym niebieskim donatem tworzy Węzeł Serca Ziemi (promień 0,3780 jednostki = 890,1 km, głębokość −1,7522 jednostki = −4 125,9 km) kotwiczący żółty torus zwrotnikowy (rura 2,0191 jednostki = 4 754,4 km); ponieważ jednak wrzeciono Werteksu nie przekracza promienia 4,2500 jednostki (a po przechyle o 21,2461 stopnia sięga najwyżej 4,5730 jednostki = 10 768,1 km), zimowe zejście Słońca do Zwrotnika Koziorożca odbywa się po prostokreślnej rampie stożka ściętego (nachylenie 55,95 stopnia na Złotym Dysku i 53,21 stopnia liniowo). Wizualna kopuła osobista obserwatora ma w scenie 1,9500 jednostki (4 591,7 km), podczas gdy fizyczny horyzont optyczny Bouguera w atmosferze sięga 5,2 km przy gruncie, 178 km dla podstawy chmur (2 km), 409–418 km dla samolotu przelotowego na 11 km (separacja dwóch obserwatorów widzących ten sam samolot na przeciwległych horyzontach wynosi 818,8 km), 560–782 km dla ozonosfery (20,5–40 km) oraz 1 000–1 120 km dla poświaty mezosfery (65–82 km). Sama ozonosfera na 22 km ugina światło widzialne maksymalnie o 0,00124 sekundy łuku, suche powietrze przy ziemi daje refrakcję 34,01 minuty łuku oraz spłaszczenie pionowe tarczy Słońca o 15,01 procent na wysokości pół stopnia i 17,56 procent na horyzoncie, natomiast główne ugięcie geodezyjne w komorze (20 do 75 stopni) przypada na piętro 0,35 do 1,85 jednostki (820 do 4 350 km) z kanałem brzegowym Antarktydy między wrzecionami 7,26 i 8,50 jednostki (17 095 do 20 015 km), przy stałej wygaszania komórki magnetooptycznej równej 0,5615528 głębokości dipola.',
      '• 5. Badanie pofalowania przekroju dysku, hydrauliki rzek świata, pierścienia gardzieli Kerra oraz wirowego skrętu 36,00° w lejku hiperboli Górowania: przy zachowaniu niezmienionej drogi po gruncie 20 015,00 km (stałe 111,1944 km na stopień) iloraz złotego ułamka połowy pasa międzyzwrotnikowego (0,118034) do złotego ułamka strefy biegunowej (0,145898) wynosi tożsamościowo połowę złotej liczby, czyli 0,8090169944 — dokładny cosinus kąta 36,00000000 stopni (połowy stożka 72 stopni hiperboli Kena Wheelera). Złożenie łuku gruntu 20 015,00 km w poziomą cięciwę 17 863,98 km (średnica 35 727,95 km) daje ten sam złoty rzut zarówno dla zagłębienia między zwrotnikami (−1 337,6 km na Równiku i grzbiety +1 009,4 km na 45°), dwóch wałów na obu zwrotnikach (+2 018,8 km) z siodłowym zagłębieniem równikowym (+681,2 km, odpowiadającym rozkładowi ciśnienia atmosferycznego: dwa wały wyżowe i bruzda równikowa), jak i wzniesienia równikowego (+1 337,6 km). Analiza hydrauliczna rzek świata (Wisła 1,05 m/s przy spadku 0,22 m/km i bezpływowym Bałtyku; Nil 1,15 m/s przy spadku 0,11 m/km przecinający Zwrotnik Raka; Amazonka 1,55 m/s przy spadku 0,028 m/km z falą pływową oceanu na 800–1 000 km; Missisipi 1,30 m/s wspinająca się o 4,4 km na wybrzuszenie równikowe +21,38 km; Ob i Jenisej 1,10 m/s z przechyłem Coriolisa 14,7 mm/km na prawy brzeg) wykazuje, że rzeki i oceany płyną wzdłuż powierzchni ekwipotencjalnej pola. Z kolei w modelu wiru Kerra Biegun Północny nie jest martwym punktem, lecz pierścieniem gardzieli (osobliwością pierścieniową, wokół której przez 360 stopni istnieje długość geograficzna, dzięki czemu oś Górowania–Dołowania spoczywająca na lejku hiperboli nigdzie nie ma punktu zamrożenia, w odróżnieniu od Ascendentu zamierającego na biegunie i Werteksu na Równiku). Gdy warstwa złotych torusów jest mierzona wzdłuż skręconych wirowo linii pola (jak droga 3,144 na spirali ponad płaskim kołem 3,14159), skręt wynosi 0,00 stopni między zwrotnikami (zgodność 1 : 1), 23,10 stopnia w strefach umiarkowanych (blisko nachylenia osi 23,44 stopnia; przy równym 23,44 stopnia różnica wynosi 13,5 km) oraz dokładnie 36,0000 stopni wewnątrz polarnego lejka hiperboli Górowania — co daje promień warstwy pola równy 22 081,10 km nad nienaruszoną mapą lądów 20 015,00 km! Równoważnie w opisie czysto płaskim z pierścieniem gardzieli w Arktyce i pasem za 90° Pd. wszystkie sześć okręgów zamyka się co do metra bez skrętu przy nachyleniu osi równym dokładnie 22,5000 stopnia (jedna szesnasta pełnego koła, pierścień 590,56 km = 5,3115 stopnia), a przy dzisiejszym 23,4393 stopnia rozjazd 417,78 km pochłania właśnie skręt 36,00 stopni w lejku hiperboli (przy czym kąt 36 stopni należy przypisywać geometrii lejka hiperboli i warstwy pola, a nie przyziemnym pasatom wiejącym głównie równoleżnikowo przy granicach komórek około 30 i 60 stopnia).',
    ].join('\n'),
    enabled: true,
  },
];

export const CONCAVE_DISK_MAP_SECTIONS: ConcaveDiskMapSection[] = [
  {
    partLabel: 'Część 1',
    title: 'Fundament geometryczny i fizyczny mapy — bezszwowa tarcza, misa hydrostatyczna i dwustopniowa oś północna',
    bullets: [
      'Bezszwowa tarcza zegarowa wewnątrz wirującego pola: Mapa przedstawia cały świat jako ciągłą, okrągłą tarczę ze środkiem na osi północnej oraz zewnętrzną koroną horyzontu na obrzeżu Antarktydy. Wszystkie południki biegną od środka ku brzegom prosto jak szprychy koła — kąt na tarczy odpowiada bezpośrednio długości geograficznej bez sztucznych rozcięć oceanów ani uskoków lądów, w pełnej zgodności z dwudziestoczterogodzinnym zegarem słonecznym (15 stopni obrotu na godzinę) i wszystkimi 120 strefami czasowymi świata.',
      'Wklęsła misa hydrostatyczna (+108,61 km na obrzeżu): W przekroju pionowym powierzchnia oceanów nie jest płaską deską ani wypukłą kulą, lecz łagodną, wklęsłą czaszą równowagi hydrostatycznej. Przy jednym obrocie gwiazdowym układu (23 h 56 min 04,09 s) siła odśrodkowa unosi lustro wody od środka ku zewnętrznym brzegom o 27,15 km na Równiku (nachylenie 0,31 stopnia, czyli 5,44 m/km) i łącznie o 108,61 km na obrzeżu Antarktydy (nachylenie 0,62 stopnia, czyli 10,83 m/km; w wariancie ze zmiennym ciągiem pionowym +108,65 km). Góry i rowy oceaniczne spoczywają na tej czaszy w naturalnej skali jeden do jednego (Czomolungma +8,85 km ponad lustro wody, Aconcagua +6,96 km, Rów Mariański −10,99 km poniżej lustra wody).',
      'Otwarte Oko Osi Północnej (promień 0–60 km, średnica 120 km): Obejmuje sam środek Arktyki (pół stopnia od osi, od 90° do 89,46° Pn., 0,0255 jednostki sceny, obwód krawędzi 377 km). Mieści się wewnątrz martwego pola większości satelitów obserwujących lód morski i poza korytarzami zwykłych lotów pasażerskich.',
      'Podlodowy Kielich Wirowo-Elektromagnetyczny (promień 60–445 km, średnica 890 km, do 86° Pn.): Sięga na cztery stopnie z każdej strony osi (0,1890 jednostki sceny, zgodnie z szesnastowiecznym opisem Gerarda Merkatora). Od góry jest przykryty dryfującym, popękanym pakiem lodowym ze szczelinami otwartej wody (połyniami), a pod wodą i w jonosferze stanowi główną gardziel otwartych linii pola magnetycznego, pionowych prądów milionów amperów oraz wypływu jonów wodoru zasilających zorze polarne. Najbliższy stały ląd (północny kraniec Grenlandii, 83,66° Pn.) leży na promieniu 705 km (0,2994 jednostki, średnica czystego basenu lodowo-wodnego 1 410 km).',
    ],
  },
  {
    partLabel: 'Część 2',
    title: 'Dokładne wymiary modelu i zwrotników — od Oka Osi Północnej (0 km) po Koronę Antarktydy (20 015 km)',
    bullets: [
      'Wymiary główne całej tarczy i przelicznik jednostek sceny: Średnica całkowita 40 030,00 km (17,0000 jednostek) · Promień całkowity od osi północnej do korony Antarktydy 20 015,00 km (8,5000 jednostek; 1 jednostka sceny = 2 354,7059 km) · Stały krok południkowy (kierunek północ–południe) 111,1944 km (0,047222 jednostki) na każdy 1 stopień szerokości, niezmienny od samego środka aż po obrzeże Antarktydy.',
      'Otwarte Oko Osi Północnej (90°–89,46° Pn.): promień 60,05 km (0,0255 jedn.) · średnica 120,1 km · wznios misy poniżej 0,01 km · obwód krawędzi 377,3 km · szerokość 1 strefy czasowej (15°) 15,7 km.',
      'Podlodowy Kielich Elektromagnetyczny (do 86,00° Pn.): promień 444,78 km (0,1889 jedn.) · średnica 889,6 km · wznios misy +0,05 km (0,24 m/km) · obwód rysunkowy 2 794,6 km · rzeczywisty obwód w metrze lokalnym 2 792,4 km · szerokość 1 strefy czasowej 116,3 km.',
      'Granica najbliższego stałego lądu — północny kraniec Grenlandii (83,66° Pn.): promień 704,97 km (0,2994 jedn.) · średnica 1 409,9 km · wznios misy +0,13 km (0,38 m/km) · obwód rysunkowy 4 429,5 km · obwód w metrze lokalnym 4 420,4 km · szerokość 1 strefy czasowej 184,2 km.',
      'Koło Podbiegunowe Północne (66,5607° Pn.): promień 2 606,32 km (1,1069 jedn.; na Złotym Dysku 2 920,15 km = 1,2401 jedn., różnica +313,83 km) · średnica na mapie 5 212,64 km · wznios lustra misy +1,84 km (nachylenie 0,081°, czyli 1,41 m/km) · wydłużenie metra obwodowego 1,0284× · obwód rysunkowy 16 376,0 km · rzeczywisty obwód w lokalnych kilometrach 15 923,0 km · szerokość 1 strefy czasowej (15°): 682,3 km rysunkowych i 663,5 km w terenie.',
      'Szerokość Polski — linia Poznań–Warszawa (52,00° Pn.; dla Warszawy 52,23° Pn. promień 4 199,8 km i obwód lokalny 24 518,1 km): promień 4 225,39 km (1,7944 jedn.) · średnica na mapie 8 450,78 km · wznios misy +4,83 km (nachylenie 0,131°, czyli 2,29 m/km) · wydłużenie metra obwodowego 1,0773× · obwód rysunkowy 26 548,9 km · rzeczywisty obwód w lokalnych kilometrach 24 644,9 km · szerokość 1 strefy czasowej: 1 106,2 km rysunkowych i 1 026,9 km w terenie (1 021,6 km w Warszawie).',
      'Zwrotnik Raka (23,4393° Pn.): promień 7 401,18 km (3,1431 jedn.; na Złotym Dysku 7 645,05 km = 3,2467 jedn., różnica +243,87 km) · średnica na mapie 14 802,36 km · cięciwa powietrzna 7 401,19 km · wznios lustra misy +14,85 km (nachylenie 0,230°, czyli 4,02 m/km) · wydłużenie metra obwodowego 1,2662× · obwód rysunkowy 46 503,0 km · rzeczywisty obwód w lokalnych kilometrach 36 726,8 km · szerokość 1 strefy czasowej: 1 937,6 km rysunkowych i 1 530,3 km w terenie · wysokość Słońca w przesileniu letnim +3,8800 jedn. (+9 136,3 km).',
      'Równik (0,0000° — dokładnie połowa promienia tarczy w obu siatkach): promień 10 007,50 km (4,2500 jedn.; prosta cięciwa z uwzględnieniem wzniosu misy +27,15 km ma 10 007,54 km, czyli tylko o 36,8 m więcej) · średnica koła równika 20 015,00 km · nachylenie misy 0,312° (5,44 m/km) · wydłużenie metra obwodowego π/2 = 1,5708× · obwód rysunkowy na tarczy 62 879,0 km · rzeczywisty obwód zmierzony w terenie lokalnym metrem 40 030,0 km · szerokość 1 strefy czasowej: 2 620,0 km rysunkowych i maksymalne 1 667,9 km w terenie · wysokość Słońca w równonocy +2,4000 jedn. (+5 651,3 km).',
      'Zwrotnik Koziorożca (23,4393° Pd.): promień 12 613,82 km (5,3569 jedn.; na Złotym Dysku 12 369,95 km = 5,2533 jedn., różnica −243,87 km) · średnica na mapie 25 227,64 km · cięciwa powietrzna 12 613,89 km · wznios lustra misy +43,14 km (+43,21 km przy zmiennym ciągu; nachylenie 0,393°, czyli 6,85 m/km) · wydłużenie metra obwodowego 2,1580× · obwód rysunkowy 79 255,0 km · rzeczywisty obwód w lokalnych kilometrach 36 726,8 km (dokładnie taki sam w lokalnych miarach jak na Zwrotniku Raka!) · szerokość 1 strefy czasowej: 3 302,3 km rysunkowych i symetryczne 1 530,3 km w terenie · wysokość Słońca w przesileniu zimowym +0,9200 jedn. (+2 166,3 km, spadek o 6 969,9 km względem lata).',
      'Szerokość Australii — pas Perth–Sydney (33,00° Pd.): promień 13 676,92 km (5,8083 jedn.) · średnica na mapie 27 353,8 km · wznios misy +50,72 do +50,80 km (nachylenie 0,425°, czyli 7,43 m/km) · wydłużenie metra obwodowego 2,5597× · obwód rysunkowy 85 934,6 km · rzeczywisty obwód w lokalnych kilometrach 33 572,0 km · szerokość 1 strefy czasowej: 3 580,6 km rysunkowych i 1 398,8 km w terenie (w samym Sydney 33,87° Pd.: 3 605,9 km rysunkowych i 1 384,9 km w terenie).',
      'Przylądek Horn (56,00° Pd.): promień 16 234,39 km (6,8944 jedn.) · średnica na mapie 32 468,8 km · wznios misy +71,45 do +71,55 km (nachylenie 0,504°, czyli 8,80 m/km) · wydłużenie metra obwodowego 4,5569× · obwód rysunkowy 102 003,7 km · rzeczywisty obwód w lokalnych kilometrach 22 384,5 km · szerokość 1 strefy czasowej: 4 250,2 km rysunkowych i 932,7 km w terenie.',
      'Koło Podbiegunowe Południowe (66,5607° Pd.): promień 17 408,68 km (7,3931 jedn.; na Złotym Dysku 17 094,85 km = 7,2599 jedn., różnica −313,83 km) · średnica na mapie 34 817,36 km · wznios lustra misy +82,16 do +82,25 km (nachylenie 0,540°, czyli 9,43 m/km) · wydłużenie metra obwodowego 6,8694× · obwód rysunkowy 109 382,0 km · rzeczywisty obwód w lokalnych kilometrach 15 923,0 km (dokładnie taki sam w lokalnych miarach jak na Kole Podbiegunowym Północnym!) · szerokość 1 strefy czasowej: 4 557,6 km rysunkowych i 663,5 km w terenie.',
      'Korona Horyzontu na obrzeżu Antarktydy (90,00° Pd.): promień 20 015,00 km (8,5000 jedn.) · średnica 40 030,00 km · wznios lustra wody +108,61 km (+108,65 km przy zmiennym ciągu; nachylenie 0,621°, czyli 10,83 m/km) · obwód rysunkowy zewnętrznego rantu 125 758,0 km, podczas gdy w polu toroidalnym lokalny metr obwodowy rozciąga się ku nieskończoności, a lokalny obwód domyka się do zera.',
    ],
  },
  {
    partLabel: 'Część 3',
    title: 'Dlaczego metr wydłuża się za równikiem — rozwiązanie zagadki Australii i południowych tras lotniczych',
    bullets: [
      'Kierunkowe rozprężenie matrycy (stały promień kontra rozciągnięty obwód): Wzdłuż południków (północ–południe) poruszasz się prostopadle do kręgów obrotu, więc gęstość podziałki jest stała i każdy stopień ma 111,2 km. Natomiast idąc na wschód lub zachód, poruszasz się po okręgach rozchodzących się na tarczy coraz szerzej jak wachlarz — wraz z rozejściem korytarzy w kierunku obwodowym rozpręża się sama ciągła matryca wodorowa.',
      'Dlaczego miernik na miejscu nie wykrywa tego rozciągnięcia bezpośrednio: Stalowa taśma, koło samochodu, kadłub samolotu, impuls w światłowodzie oraz sam wzorzec metra (zdefiniowany od 1983 roku przez drogę światła w ułamku sekundy) składają się z atomów i fal zanurzonych w tej samej lokalnej matrycy. Gdy w kierunku wschód–zachód rozpręża się sam ośrodek przenoszący fale świetlne i wiązania atomowe, lokalna miarka wydłuża się w kierunku wschód–zachód dokładnie w tym samym stosunku.',
      'Rozwiązanie zagadki „wyciągniętej Australii”: Patrząc z góry na całą mapę, oko przykłada do całej tarczy sztywną miarkę ze środka bieguna północnego. Na promieniu ponad 13 600 km Australia zajmuje około 35 stopni między Perth a Sydney, co daje ponad 8 360 km szerokości rysunkowej. Jednak na tej szerokości lokalny metr obwodowy jest fizycznie dłuższy 2,54–2,55 raza od metra północ–południe: każdy lokalny kilometr mieści w sobie ponad dwa i pół kilometra rysunkowego. Podzielenie 8 360 km rysunkowych przez 2,54 daje w odczycie drogomierza i czasu przelotu dokładnie 3 290 km — tyle, ile widnieje na australijskich tablicach drogowych!',
      'Fizyczna przyczyna łukowych lotów bliżej Antarktydy: Nie trzeba zginać oceanów w kulę o promieniu 6 371 km, aby zgadzały się odległości na południu — kulisty globus jest jedynie rachunkowym zapisem zachowania lokalnej miarki w rozprężonej obwodowo matrycy. Lecąc z Sydney do Santiago lub Johannesburga łukiem odchylonym bardziej na południe (bliżej Antarktydy), samolot wchodzi w strefę, gdzie lokalny metr obwodowy jest trzy- lub czterokrotnie dłuższy, dzięki czemu pokonuje trasę w mniejszej liczbie lokalnych kilometrów i w krótszym czasie niż po prostej kresce rysunkowej bliżej równika.',
    ],
  },
  {
    partLabel: 'Część 4',
    title: 'Trójtorowa linijka odległości, strefy barwne wydłużenia metra oraz sześciowarstwowy masyw litosfery',
    bullets: [
      'Trzy równoległe wielkości w linijce pomiarowej: (1) Surowy wymiar środkowy — geometryczna długość prostej kreski na tarczy mierzona niezmiennym metrem z osi północnej; (2) Prosta cięciwa w metrze lokalnym — odcinek dzielony na setki małych kroków, gdzie składowa północ–południe brana jest jeden do jednego, a składowa wschód–zachód dzielona przez lokalny mnożnik wydłużenia metra na danym promieniu; (3) Najkrótszy korytarz w lokalnym metrze — naturalny tor o najmniejszej sumie lokalnych kilometrów, pokrywający się na wszystkich 40 odcinkach kontrolnych świata (w tym w Australii, na Morzu Tasmana, w Ameryce Południowej i Cieśninie Drake’a) z pomiarami w terenie.',
      'Skala barwna wydłużenia metra obwodowego na tarczy: Zieleń wokół Arktyki: 1,00× w środku do 1,03× na Kole Podbiegunowym Północnym · Błękit w Europie i Polsce (52° Pn.): 1,08× (8 procent wydłużenia) · Cyjan (30° Pn.): 1,25× · Złoty na Równiku (0°, promień 10 007,5 km): 1,57× · Jasny pomarańcz (około 19° Pd.): 2,00× · Ciemny pomarańcz na szerokości Australii, Południowej Afryki i Chile (33° Pd.): 2,55× · Róż na 52° Pd.: 4,00× oraz na Kole Podbiegunowym Południowym (66,56° Pd.): 6,87× · Fiolet w głębi Antarktydy (77° Pd.): 12,0×, rosnąc dalej ku zewnętrznej koronie horyzontu na 20 015 km.',
      'Warstwa płyt tektonicznych, sfer magmy i sześciowarstwowy masyw skalny: Tarcza obejmuje pełną sieć granic płyt tektonicznych (z ciągłym przejściem Grzbietu Gakkela z kielicha Arktyki w Grzbiet Śródatlantycki), Pacyficzny Pierścień Ognia, dwanaście głębokich pióropuszy magmowych oraz ogniska sejsmiczne do 670 km w głąb, osadzone na sześciu warstwach litosfery i płaszcza (od granitowych kratonów i tarczy bazaltowej z kolumnami ciekłego metalu i siecią tellurową, przez poro-sprężysty amortyzator oliwinowy i strefę przejściową z ringwoodytem, aż po dolny pancerz z bridgmanitu).',
    ],
  },
  {
    partLabel: 'Część 5',
    title: 'Loty samolotów nad tarczą, prędkość dźwięku, udokumentowane lądowania awaryjne i zwężanie 24 stref czasowych',
    bullets: [
      'Prędkość przelotowa na południu bez przekraczania bariery dźwięku: Zestawienie 10 międzykontynentalnych lotów testowych (w tym Sydney–Santiago: 11 340 km lokalnych w 12,6 h wobec cięciwy rysunkowej 25 679 km i łuku południowego 39 438 km rysunkowych; Sydney–Johannesburg: 11 023–11 044 km lokalnych w 13,8 h wobec cięciwy 23 457 km; São Paulo–Johannesburg: 7 439 km lokalnych w 8,7 h wobec cięciwy 15 492 km) pokazuje, że w metryce lokalnego metra samolot leci ze zwykłą prędkością poddźwiękową 800–900 lokalnych kilometrów na godzinę zamiast pozornych 1 700–2 038 rysunkowych kilometrów na godzinę, ponieważ w rozprężonym obwodowo kanale w tym samym stosunku skaluje się lokalny krok fali oraz prędkość dźwięku w powietrzu.',
      'Przyczyna wygięcia korytarzy ku Antarktydzie i różnicy czasu wschód–zachód: Prosta cięciwa rysunkowa z Sydney do Santiago przecina strefę krótszego metra bliżej równika (około 15 720 lokalnych kilometrów), natomiast zejście łukiem na południe w pas trzy- i czterokrotnie dłuższego metra skraca dystans do 11 340 lokalnych kilometrów; stały wschodni strumień górnej troposfery nad południowym pierścieniem daje przy tym około 12 h 30 min lotu z Sydney do Santiago wobec 14 h 10 min w drodze powrotnej (oraz do 2 h 35 min różnicy na trasie Sydney–Johannesburg).',
      'Lądowania awaryjne dalekich rejsów na prostych cięciwach północy: Udokumentowane przymusowe zejścia samolotów (Nowe Delhi – San Francisco z lądowaniem w Krasnojarsku w lipcu 2024 roku oraz w Magadanie w czerwcu 2023 roku, Tajpej – Los Angeles w Anchorage w październiku 2015 roku, Zurych – Los Angeles na Ziemi Baffina w lutym 2017 roku, Hongkong – Los Angeles w Aleutach w lipcu 2015 roku, Paryż – Los Angeles na Labradorze we wrześniu 2017 roku) leżą bezpośrednio na prostych cięciwach łączących lotnisko startu z celem na płaskiej tarczy dysku.',
      'Zwężanie szerokości dwudziestu czterech stref czasowych za równikiem: Piętnastostopniowy wycinek jednej godziny rozszerza się na rysunku tarczy od 1 099,5 km w Warszawie i 2 620,0 km na Równiku do 3 605,9 km w Sydney i 4 886,2 km w McMurdo na Antarktydzie (77,85° Pd.), lecz po podzieleniu przez lokalne wydłużenie metra obwodowego rzeczywista szerokość jednej strefy godzinowej rośnie od 15,7 km przy Oku Północy i 1 021,6 km w Warszawie do maksimum 1 667,9 km na Równiku, po czym zwęża się symetrycznie do 1 384,9 km w Sydney oraz 351,0 km w McMurdo.',
    ],
  },
  {
    partLabel: 'Część 6',
    title: 'Kable podmorskie, czas powrotu impulsu w szkle, zegary atomowe i krzywizna wewnętrzna siatki',
    bullets: [
      'Południowe kable światłowodowe i czas powrotu impulsu: Południowoatlantycki kabel światłowodowy z Fortalezy w Brazylii do Luandy w Angoli ma fizyczną długość włókna ze szpuli równą 6 165 km oraz zmierzony czas powrotu impulsu w szkle krzemionkowym równy 61,65 milisekundy (0,010 ms/km w obie strony, wobec surowej cięciwy rysunkowej 9 390–9 650 km), a kable przez Morze Tasmana z Sydney do Auckland (2 161 km lokalnych wobec cięciwy rysunkowej 5 689 km przy mnożniku 2,63×) wykazują czas powrotu 22–35 milisekund.',
      'Wspólny takt zegarów atomowych na wszystkich szerokościach: Zgodność czasów przelotu samolotów i impulsów świetlnych na południu zachodzi przy jednej, wspólnej częstotliwości taktowania zegarów atomowych w Warszawie, Fortalezie i Sydney bez lokalnego zwalniania lub przyspieszania chodu czasu — zmienia się wyłącznie obwodowy współczynnik metryczny podłoża.',
      'Równoważność matematyczna z dodatnią krzywizną Gaussa oraz wymóg anizotropii ośrodka: Podzielenie składowej obwodowej elementu długości na dysku przez mnożnik rozprężenia metra daje tensor metryczny o stałej dodatniej krzywiźnie wewnętrznej Gaussa równej odwrotności kwadratu promienia 6 371 km (izometryczny zapis geometrii sferycznej we współrzędnych biegunowych). Interpretacja tej samej siatki jako płaskiego podłoża materialnego wymaga natomiast ośrodka polowego, w którym wiązania atomowe i długość fali w rdzeniu światłowodu odkształcają się obwodowo bez naprężeń ścinających przy zmianie azymutu.',
    ],
  },
];

export function buildCausalRulesPlainText(rules: CausalInstructionRule[]): string {
  const active = rules.filter((r) => r.enabled);
  const lines: string[] = [
    'WYTYCZNE METODOLOGICZNE I LOGIKA PRZYCZYNOWO-SKUTKOWA UKŁADU',
    '============================================================',
    '',
  ];
  active.forEach((r, idx) => {
    lines.push(`[${idx + 1}] ${r.category} — ${r.title}`);
    lines.push(r.body.trim());
    lines.push('');
  });
  lines.push('INSTRUKCJA KALIBRACYJNA I OPIS LOGIKI MODELU „WKLĘSŁY DYSK ZIEMI” (MAPA 1280×1280)');
  lines.push('----------------------------------------------------------------------------------');
  lines.push('Plik mapy w aplikacji: /dokumentacja-wzorce/mapa-wklesly-dysk-ziemi-1280x1280.png');
  CONCAVE_DISK_MAP_SECTIONS.forEach((sec) => {
    lines.push(`${sec.partLabel}: ${sec.title}`);
    sec.bullets.forEach((b) => lines.push(`• ${b}`));
    lines.push('');
  });
  return lines.join('\n');
}

export type ArchitectureDiagramId =
  | 'torus1to2'
  | 'cam2Armillary'
  | 'skyApexAxisFan'
  | 'subDiskHeartRosette'
  | 'kerrDiamondShells'
  | 'hydrostaticBowlMeter';

const CAUSAL_DIAGRAM_SVGS: Record<
  ArchitectureDiagramId,
  { viewBox: string; body: string }
> = {
  torus1to2: {
    viewBox: '0 0 920 460',
    body: `
        <line x1="28" y1="225" x2="892" y2="225" stroke="#1e293b" stroke-width="1.3" />
        <line x1="460" y1="20" x2="460" y2="440" stroke="#475569" stroke-width="1.2" stroke-dasharray="5 4" />
        <!-- Zewnętrzne fioletowe wrzeciono (trzecia potęga złotego podziału: 36,01 jedn.) -->
        <circle cx="338.8" cy="225" r="183.8" fill="none" stroke="#818cf8" stroke-width="2" opacity="0.88" />
        <circle cx="581.2" cy="225" r="183.8" fill="none" stroke="#818cf8" stroke-width="2" opacity="0.88" />
        <!-- Środkowe turkusowe wrzeciono (druga potęga złotego podziału: 22,25 jedn.) -->
        <circle cx="401.8" cy="225" r="130.2" fill="none" stroke="#2dd4bf" stroke-width="1.9" opacity="0.88" />
        <circle cx="518.2" cy="225" r="130.2" fill="none" stroke="#2dd4bf" stroke-width="1.9" opacity="0.88" />
        <!-- Biała Kula pierwszego złotego podziału (13,75 jedn., styczna na biegunach ±13,75 do turkusowego wrzeciona) -->
        <circle cx="460" cy="225" r="116.5" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-dasharray="5 3" opacity="0.88" />
        <!-- Wewnętrzne białe wrzeciono (połowa złotego podziału, przez Równik) -->
        <circle cx="430.9" cy="225" r="65.1" fill="none" stroke="#e2e8f0" stroke-width="1.35" opacity="0.72" />
        <circle cx="489.1" cy="225" r="65.1" fill="none" stroke="#e2e8f0" stroke-width="1.35" opacity="0.72" />
        <!-- Hiperboloida przeciwprzestrzeni Kena Wheelera -->
        <polyline points="512.2,65 505.8,105 500.7,145 497.2,185 496.0,225 497.2,265 500.7,305 505.8,345 512.2,385" fill="none" stroke="#f472b6" stroke-width="1.7" stroke-dasharray="4 3" opacity="0.85" />
        <polyline points="407.8,65 414.2,105 419.3,145 422.8,185 424.0,225 422.8,265 419.3,305 414.2,345 407.8,385" fill="none" stroke="#f472b6" stroke-width="1.7" stroke-dasharray="4 3" opacity="0.85" />
        <!-- Nachylona o 23,44° Obręcz Horoskopu (24,225 jedn.) -->
        <line x1="271.7" y1="306.6" x2="648.3" y2="143.4" stroke="#fbbf24" stroke-width="2" stroke-dasharray="6 4" opacity="0.85" />
        <circle cx="271.7" cy="306.6" r="4" fill="#fbbf24" />
        <circle cx="648.3" cy="143.4" r="4" fill="#fbbf24" />
        <!-- Górny czerwony i dolny niebieski donat biegunowy (przez oba 66,56°) -->
        <circle cx="424" cy="204.3" r="33.7" fill="none" stroke="#fb7185" stroke-width="1.5" opacity="0.9" />
        <circle cx="496" cy="204.3" r="33.7" fill="none" stroke="#fb7185" stroke-width="1.5" opacity="0.9" />
        <circle cx="424" cy="245.7" r="33.7" fill="none" stroke="#38bdf8" stroke-width="1.5" opacity="0.9" />
        <circle cx="496" cy="245.7" r="33.7" fill="none" stroke="#38bdf8" stroke-width="1.5" opacity="0.9" />
        <!-- Centralny zielony torus rogowy (0° <-> 66,56° Pd.) -->
        <circle cx="428.7" cy="225" r="31.3" fill="none" stroke="#4ade80" stroke-width="1.8" opacity="0.95" />
        <circle cx="491.3" cy="225" r="31.3" fill="none" stroke="#4ade80" stroke-width="1.8" opacity="0.95" />
        <!-- Żółty donat zwrotnikowy przesunięty w dół na głębokość węzła asymetrii (−1,75 jedn., nad progiem dipola −1,59) -->
        <circle cx="424" cy="238.5" r="16.4" fill="none" stroke="#facc15" stroke-width="2" />
        <circle cx="496" cy="238.5" r="16.4" fill="none" stroke="#facc15" stroke-width="2" />
        <!-- Współosiowy Dysk Ziemi w (0, 0, 0) o promieniu 8,50 jedn. -->
        <line x1="388" y1="225" x2="532" y2="225" stroke="#34d399" stroke-width="3.6" />
        <circle cx="388" cy="225" r="3.4" fill="#34d399" />
        <circle cx="532" cy="225" r="3.4" fill="#34d399" />
        <!-- Węzeł asymetrii pod dyskiem (−1,75 jedn.) i Gwiazdy Biegunowe (±17,49 jedn.) -->
        <circle cx="460" cy="238.5" r="3.8" fill="#fb7185" stroke="#ffffff" stroke-width="1" />
        <circle cx="460" cy="91.5" r="4" fill="#fef08a" stroke="#f59e0b" stroke-width="1.2" />
        <circle cx="460" cy="358.5" r="4" fill="#bae6fd" stroke="#38bdf8" stroke-width="1.2" />
        <circle cx="460" cy="225" r="3.5" fill="#ffffff" />
        <!-- Podpisy i linie naprowadzające po bokach -->
        <text x="460" y="32" text-anchor="middle" fill="#fef08a" font-size="10.4" font-weight="700">Współosiowe Wrzeciono Złotego Podziału wokół środka dysku (0, 0, 0)</text>
        <text x="460" y="54" text-anchor="middle" fill="#a5b4fc" font-size="9.2" font-weight="700">Skrzyżowanie fioletowego torusa i Gwiazda Polarna (±17,49) · Styk Białej Kuli i turkusu (±13,75)</text>
        <text x="26" y="88" fill="#a5b4fc" font-size="9.6" font-weight="700">Zewnętrzna Kopuła (fiolet)</text>
        <text x="26" y="102" fill="#cbd5e1" font-size="8.8">równik 36,01 · styk na rancie 8,50</text>
        <line x1="168" y1="95" x2="215" y2="112" stroke="#818cf8" stroke-width="1.1" opacity="0.8" />
        <text x="26" y="148" fill="#2dd4bf" font-size="9.6" font-weight="700">Środkowe wrzeciono (turkus)</text>
        <text x="26" y="162" fill="#cbd5e1" font-size="8.8">równik 22,25 · obejmuje dysk 8,50</text>
        <line x1="176" y1="155" x2="294" y2="165" stroke="#2dd4bf" stroke-width="1.1" opacity="0.8" />
        <text x="26" y="218" fill="#4ade80" font-size="9.6" font-weight="700">Centralny Torus Rogowy (zieleń)</text>
        <text x="26" y="232" fill="#cbd5e1" font-size="8.8">jedyny bez otworu (0° ↔ 66,56° Pd.)</text>
        <line x1="184" y1="224" x2="398" y2="224" stroke="#4ade80" stroke-width="1.1" opacity="0.8" />
        <text x="26" y="286" fill="#fb7185" font-size="9.6" font-weight="700">3 Donaty i Węzeł Asymetrii (−1,75 / −1,59)</text>
        <text x="26" y="300" fill="#cbd5e1" font-size="8.8">czerwony/niebieski (66,56°) + żółty (23,44°)</text>
        <line x1="188" y1="292" x2="455" y2="241" stroke="#fb7185" stroke-width="1.1" opacity="0.85" />
        <text x="692" y="132" fill="#fbbf24" font-size="9.6" font-weight="700">Obręcz Horoskopu (24,225)</text>
        <text x="692" y="146" fill="#cbd5e1" font-size="8.8">nachylona o 23,44° (styk co 30°)</text>
        <line x1="686" y1="140" x2="648" y2="143" stroke="#fbbf24" stroke-width="1.1" opacity="0.85" />
        <text x="692" y="176" fill="#ffffff" font-size="9.6" font-weight="700">Biała Kula Sfery Niebieskiej (13,75)</text>
        <text x="692" y="190" fill="#cbd5e1" font-size="8.8">styczna do węzłów osiowych ±13,75</text>
        <line x1="686" y1="182" x2="564" y2="173" stroke="#ffffff" stroke-width="1.1" stroke-dasharray="3 2" opacity="0.8" />
        <text x="692" y="226" fill="#f472b6" font-size="9.6" font-weight="700">Hiperboloida Przeciwprzestrzeni</text>
        <text x="692" y="240" fill="#cbd5e1" font-size="8.8">kielich osiowy w złotym podziale</text>
        <line x1="686" y1="232" x2="498" y2="225" stroke="#f472b6" stroke-width="1.1" stroke-dasharray="3 2" opacity="0.7" />
        <text x="692" y="286" fill="#6ee7b7" font-size="9.6" font-weight="700">Współosiowy Dysk Ziemi (8,50)</text>
        <text x="692" y="300" fill="#cbd5e1" font-size="8.8">Równik Niebieski w (0,0,0)</text>
        <line x1="686" y1="292" x2="532" y2="228" stroke="#34d399" stroke-width="1.1" opacity="0.85" />
        <text x="460" y="378" text-anchor="middle" fill="#bae6fd" font-size="9">Polaris Australis i dolne skrzyżowanie fioletowej kopuły (−17,49)</text>
        <text x="460" y="438" text-anchor="middle" fill="#cbd5e1" font-size="9.8">Spójny układ Złotego Podziału (1 : 1,618 : 2,618 : 4,236): Biała Kula (13,75), 3 torusy wrzecionowe, 1 zielony rogowy, 3 donaty i hiperboloida</text>`,
  },
  cam2Armillary: {
    viewBox: '0 0 540 420',
    body: `
          <circle cx="270" cy="210" r="170" fill="#0b1120" stroke="#f59e0b" stroke-width="2" />
          <circle cx="270" cy="210" r="148" fill="#060a12" stroke="#fbbf24" stroke-width="1.8" />
          <circle cx="270" cy="284" r="82" fill="none" stroke="#94a3b8" stroke-width="1.2" />
          <circle cx="270" cy="284" r="74" fill="#064e3b" fill-opacity="0.3" stroke="#34d399" stroke-width="2.2" />
          <circle cx="270" cy="284" r="37" fill="none" stroke="#fde047" stroke-width="1.1" stroke-dasharray="3 3" />
          <path d="M 122 210 Q 270 132 418 210" fill="none" stroke="#38bdf8" stroke-width="2.2" />
          <path d="M 122 210 Q 270 288 418 210" fill="none" stroke="#0ea5e9" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.7" />
          <line x1="94" y1="210" x2="122" y2="210" stroke="#38bdf8" stroke-width="2.4" />
          <line x1="418" y1="210" x2="446" y2="210" stroke="#38bdf8" stroke-width="2.4" />
          <path d="M 165 105 Q 296 196 375 315" fill="none" stroke="#fb7185" stroke-width="2.1" />
          <line x1="149" y1="89" x2="165" y2="105" stroke="#fb7185" stroke-width="2.4" />
          <line x1="375" y1="315" x2="391" y2="331" stroke="#fb7185" stroke-width="2.4" />
          <line x1="270" y1="28" x2="270" y2="210" stroke="#facc15" stroke-width="2.4" />
          <line x1="270" y1="358" x2="270" y2="392" stroke="#f59e0b" stroke-width="2.4" />
          <line x1="270" y1="210" x2="270" y2="358" stroke="#fde047" stroke-width="1.3" stroke-dasharray="3 3" opacity="0.75" />
          <circle cx="270" cy="210" r="4" fill="#fde047" />
          <circle cx="270" cy="256" r="4.8" fill="#ef4444" stroke="#ffffff" stroke-width="1.5" />
          <circle cx="270" cy="284" r="3.8" fill="#2dd4bf" />
          <text x="88" y="214" text-anchor="end" fill="#7dd3fc" font-size="9.8" font-weight="700">ASC (grot)</text>
          <text x="452" y="214" fill="#7dd3fc" font-size="9.8" font-weight="700">DSC (grot)</text>
          <text x="144" y="84" text-anchor="end" fill="#fda4af" font-size="9.8" font-weight="700">AVX</text>
          <text x="396" y="340" fill="#fda4af" font-size="9.8" font-weight="700">VX</text>
          <text x="270" y="20" text-anchor="middle" fill="#fde047" font-size="10.2" font-weight="700">Półpłaska oś Górowania poza dyskiem (do Zodiaku)</text>
          <text x="282" y="260" fill="#fecaca" font-size="9.2" font-weight="700">Obserwator na dysku</text>
          <text x="280" y="290" fill="#5eead4" font-size="9">90° Pn.</text>
          <text x="270" y="410" text-anchor="middle" fill="#cbd5e1" font-size="9.3">Brak prostych prętów w środku — koła ASC i VX tworzą czyste łuki jak w sferze armilarnej</text>`,
  },
  skyApexAxisFan: {
    viewBox: '0 0 540 420',
    body: `
          <!-- Pionowe wrzeciono stojące prosto w osi Bieguna Północnego (0, 0, 0) -->
          <line x1="225" y1="48" x2="225" y2="386" stroke="#2dd4bf" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.8" />
          <path d="M 225 58 Q 302 142 293 225 Q 302 308 225 392" fill="none" stroke="#14b8a6" stroke-width="1.3" stroke-dasharray="3 3" opacity="0.55" />
          <path d="M 225 58 Q 148 142 157 225 Q 148 308 225 392" fill="none" stroke="#14b8a6" stroke-width="1.3" stroke-dasharray="3 3" opacity="0.55" />
          <!-- Nachylona o 23,44° Obręcz Horoskopu (24,225 jedn.) wokół środka (0, 0, 0) -->
          <g transform="rotate(-11 225 225)">
            <ellipse cx="225" cy="225" rx="194" ry="52" fill="#0b1120" fill-opacity="0.35" stroke="#fbbf24" stroke-width="2" />
            <ellipse cx="225" cy="225" rx="182" ry="47" fill="none" stroke="#f59e0b" stroke-width="1" stroke-dasharray="3 3" opacity="0.7" />
          </g>
          <!-- Współosiowy Dysk Ziemi w (0, 0, 0) -->
          <ellipse cx="225" cy="225" rx="68" ry="20" fill="#064e3b" fill-opacity="0.45" stroke="#34d399" stroke-width="2.4" />
          <circle cx="225" cy="225" r="3.4" fill="#2dd4bf" />
          <!-- Łukowe 3 osie główne przechodzące przez pozycję obserwatora na Dysku Ziemi -->
          <path d="M 412 188 Q 320 206 258 229 Q 152 252 38 262" fill="none" stroke="#facc15" stroke-width="2.3" />
          <path d="M 64 176 Q 154 205 258 229 Q 340 245 408 232" fill="none" stroke="#38bdf8" stroke-width="2.1" />
          <path d="M 102 154 Q 186 196 258 229 Q 308 258 346 292" fill="none" stroke="#fb7185" stroke-width="1.9" />
          <!-- Punkty węzłowe na Obręczy Horoskopu i punkt obserwatora -->
          <circle cx="412" cy="188" r="4" fill="#facc15" />
          <circle cx="38" cy="262" r="4" fill="#facc15" />
          <circle cx="64" cy="176" r="3.8" fill="#38bdf8" />
          <circle cx="408" cy="232" r="3.8" fill="#38bdf8" />
          <circle cx="102" cy="154" r="3.6" fill="#fb7185" />
          <circle cx="346" cy="292" r="3.6" fill="#fb7185" />
          <circle cx="258" cy="229" r="5" fill="#ef4444" stroke="#ffffff" stroke-width="1.5" />
          <circle cx="225" cy="58" r="4.5" fill="#fef08a" stroke="#f59e0b" stroke-width="1.5" />
          <circle cx="225" cy="392" r="4.5" fill="#bae6fd" stroke="#38bdf8" stroke-width="1.5" />
          <!-- Podpisy i legenda zenitu optycznego -->
          <text x="225" y="28" text-anchor="middle" fill="#fef08a" font-size="10.2" font-weight="700">Proste Wrzeciono w (0, 0, 0) i Łukowe Osie przez Obserwatora</text>
          <text x="234" y="61" fill="#fde047" font-size="9" font-weight="700">Gwiazda Polarna (+17,49)</text>
          <text x="234" y="395" fill="#bae6fd" font-size="9" font-weight="700">Polaris Australis (−17,49)</text>
          <text x="419" y="191" fill="#fde047" font-size="9.2" font-weight="700">MC</text>
          <text x="28" y="266" text-anchor="end" fill="#fde047" font-size="9.2" font-weight="700">IC</text>
          <text x="56" y="175" text-anchor="end" fill="#7dd3fc" font-size="9.2" font-weight="700">ASC</text>
          <text x="415" y="236" fill="#7dd3fc" font-size="9.2" font-weight="700">DSC</text>
          <text x="95" y="150" text-anchor="end" fill="#fda4af" font-size="9">VX</text>
          <text x="353" y="300" fill="#fda4af" font-size="9">AVX</text>
          <text x="268" y="224" fill="#fecaca" font-size="8.8" font-weight="700">Obserwator GPS</text>
          <text x="348" y="68" fill="#5eead4" font-size="9.2" font-weight="700">Obrót zenitu wiązki światła:</text>
          <text x="348" y="83" fill="#cbd5e1" font-size="8.7">• Oko Północy (90° Pn.): 0,00°</text>
          <text x="348" y="97" fill="#fde047" font-size="8.7">• Warszawa (52,23° Pn.): 37,77°</text>
          <text x="348" y="111" fill="#fdba74" font-size="8.7">• Równik (0,00°): 90,00°</text>
          <text x="348" y="125" fill="#7dd3fc" font-size="8.7">• Rant Antarktydy (90° Pd.): 180,00°</text>
          <text x="270" y="411" text-anchor="middle" fill="#cbd5e1" font-size="9.1">Zero wyginania wrzeciona: dysk obraca się współosiowo, a osie zakrzywiają się na Obręcz Horoskopu (24,225)</text>`,
  },
  subDiskHeartRosette: {
    viewBox: '0 0 540 420',
    body: `
          <path d="M 270 62 C 335 120, 335 300, 270 358 C 205 300, 205 120, 270 62 Z" fill="none" stroke="#f59e0b" stroke-width="2.4" />
          <path d="M 122 210 C 180 145, 360 145, 418 210 C 360 275, 180 275, 122 210 Z" fill="none" stroke="#38bdf8" stroke-width="2.4" />
          <circle cx="270" cy="210" r="88" fill="none" stroke="#93c5fd" stroke-width="6" opacity="0.88" />
          <circle cx="270" cy="210" r="88" fill="none" stroke="#e2e8f0" stroke-width="1.6" />
          <path d="M 222 170 A 48 48 0 0 0 222 250 A 38 44 0 0 1 222 170 Z" fill="#f43f5e" fill-opacity="0.35" stroke="#fb7185" stroke-width="2" />
          <path d="M 318 170 A 48 48 0 0 1 318 250 A 38 44 0 0 0 318 170 Z" fill="#38bdf8" fill-opacity="0.35" stroke="#7dd3fc" stroke-width="2" />
          <path d="M 52 210 C 110 185, 155 225, 204 210" fill="none" stroke="#fb7185" stroke-width="2.2" stroke-dasharray="4 3" />
          <path d="M 336 210 C 385 195, 430 235, 488 210" fill="none" stroke="#7dd3fc" stroke-width="2.2" stroke-dasharray="4 3" />
          <circle cx="52" cy="210" r="5.5" fill="#f43f5e" />
          <circle cx="488" cy="210" r="5.5" fill="#bae6fd" />
          <circle cx="270" cy="210" r="34" fill="#1e293b" stroke="#f8fafc" stroke-width="2.4" />
          <line x1="270" y1="190" x2="270" y2="232" stroke="#ffffff" stroke-width="2.6" />
          <polygon points="263,226 277,226 270,239" fill="#ffffff" />
          <circle cx="270" cy="68" r="10" fill="#090d16" stroke="#fde047" stroke-width="2.2" />
          <circle cx="270" cy="352" r="10" fill="#090d16" stroke="#fde047" stroke-width="2.2" />
          <circle cx="128" cy="210" r="9" fill="#090d16" stroke="#38bdf8" stroke-width="2" />
          <circle cx="412" cy="210" r="9" fill="#090d16" stroke="#38bdf8" stroke-width="2" />
          <text x="270" y="25" text-anchor="middle" fill="#fde047" font-size="10.2" font-weight="700">Splot 4 Oczek Węzłów (☊ / ☋ + 4 Filary Brzuchów Smoka) wokół Opaski z Bizmutu</text>
          <text x="270" y="49" text-anchor="middle" fill="#fde047" font-size="9">Oczko Węzła Północnego ☊ (0° · gniazdo przelotowe góra–dół)</text>
          <text x="270" y="378" text-anchor="middle" fill="#fde047" font-size="9">Oczko Węzła Południowego ☋ (180° · zmiana obiegu co 173,31 dnia)</text>
          <text x="52" y="196" text-anchor="middle" fill="#fda4af" font-size="9.2" font-weight="700">Lilith ⚸ (zasysanie)</text>
          <text x="488" y="196" text-anchor="middle" fill="#bae6fd" font-size="9.2" font-weight="700">Selena ⯝ (wypychanie)</text>
          <text x="270" y="262" text-anchor="middle" fill="#ffffff" font-size="9.2" font-weight="700">Serce Ziemi · Priapus ⯟ (7 lat)</text>
          <text x="270" y="314" text-anchor="middle" fill="#93c5fd" font-size="9" font-weight="700">Ciągła Opaska z Bizmutu 360° (R = 1,68)</text>
          <text x="270" y="408" text-anchor="middle" fill="#cbd5e1" font-size="9.1">Kamera 3 śledzi środek Serca Ziemi; 4 łuki z oczek 90°/270° podpierają od spodu płytę dysku</text>`,
  },
  kerrDiamondShells: {
    viewBox: '0 0 540 420',
    body: `
          <ellipse cx="270" cy="205" rx="236" ry="158" fill="#818cf8" fill-opacity="0.14" stroke="#a5b4fc" stroke-width="2.2" />
          <path d="M 205 56 Q 270 92 335 56" fill="none" stroke="#a5b4fc" stroke-width="2" />
          <path d="M 205 354 Q 270 318 335 354" fill="none" stroke="#a5b4fc" stroke-width="2" />
          <ellipse cx="270" cy="205" rx="174" ry="132" fill="#38bdf8" fill-opacity="0.16" stroke="#38bdf8" stroke-width="2.2" />
          <ellipse cx="270" cy="205" rx="146" ry="102" fill="#475569" fill-opacity="0.28" stroke="#94a3b8" stroke-width="1.8" />
          <polygon points="270,103 386,205 270,307 154,205" fill="#e11d48" fill-opacity="0.34" stroke="#fb7185" stroke-width="2.4" />
          <ellipse cx="270" cy="205" rx="116" ry="14" fill="#f43f5e" fill-opacity="0.65" stroke="#fecdd3" stroke-width="2.4" />
          <line x1="270" y1="36" x2="270" y2="374" stroke="#fde047" stroke-width="1.5" stroke-dasharray="4 3" />
          <text x="270" y="24" text-anchor="middle" fill="#fde047" font-size="10.2" font-weight="700">Przekrój Wiru Kerra: Płaski Dysk w Centrum, Diament 3 Osi i 3 Okręgi w Złotym Podziale</text>
          <text x="270" y="209" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="700">1. Płaski Dysk (Osobliwość Pierścieniowa)</text>
          <text x="270" y="152" text-anchor="middle" fill="#fecdd3" font-size="9.1" font-weight="700">Diament 3 Osi (MC / ASC / VX)</text>
          <text x="270" y="328" text-anchor="middle" fill="#7dd3fc" font-size="9.1" font-weight="700">2. Środkowy Okrąg Horyzontu (Tłok Zodiaku)</text>
          <text x="270" y="388" text-anchor="middle" fill="#c7d2fe" font-size="9.1" font-weight="700">3. Zewnętrzny Okrąg Ergosfery (Stojan 24h) + Dwa Leje Biegunowe</text>
          <text x="270" y="408" text-anchor="middle" fill="#cbd5e1" font-size="9">Zatrzask sześcioramiennej klatki trzech osi w nagraniu tworzy dokładnie przekrój czerwonego diamentu wokół płaskiego dysku</text>`,
  },
  hydrostaticBowlMeter: {
    viewBox: '0 0 540 420',
    body: `
        <text x="270" y="24" text-anchor="middle" fill="#5eead4" font-size="10.5" font-weight="700">1. Przekrój pionowy misy równowagi hydrostatycznej oceanów (obrót dobowy 24 godz.)</text>
        <line x1="34" y1="148" x2="506" y2="148" stroke="#334155" stroke-width="1.2" stroke-dasharray="4 4" />
        <line x1="270" y1="42" x2="270" y2="172" stroke="#38bdf8" stroke-width="1.6" stroke-dasharray="3 3" />
        <path d="M 38 84 Q 270 212 502 84" fill="none" stroke="#38bdf8" stroke-width="3" />
        <ellipse cx="270" cy="148" rx="16" ry="5" fill="#0ea5e9" fill-opacity="0.28" stroke="#7dd3fc" stroke-width="1.4" />
        <circle cx="270" cy="148" r="3.5" fill="#020617" stroke="#fde047" stroke-width="1.5" />
        <line x1="388" y1="132" x2="388" y2="148" stroke="#fbbf24" stroke-width="1.8" />
        <circle cx="388" cy="132" r="3.5" fill="#fbbf24" />
        <line x1="502" y1="84" x2="502" y2="148" stroke="#34d399" stroke-width="2" />
        <circle cx="502" cy="84" r="4" fill="#34d399" />
        <line x1="38" y1="84" x2="38" y2="148" stroke="#34d399" stroke-width="2" />
        <circle cx="38" cy="84" r="4" fill="#34d399" />
        <text x="270" y="54" text-anchor="middle" fill="#fde047" font-size="9.3" font-weight="700">Oko Osi (60 km) i Podlodowy Kielich (445 km)</text>
        <text x="388" y="121" text-anchor="middle" fill="#fde047" font-size="9" font-weight="700">Równik (10 007,5 km): wznios +27,15 km</text>
        <text x="498" y="73" text-anchor="end" fill="#6ee7b7" font-size="9.3" font-weight="700">Korona Antarktydy (20 015 km): +108,61 km</text>
        <text x="42" y="73" fill="#6ee7b7" font-size="9.3" font-weight="700">Obrzeże 90° Pd.: +108,61 km</text>
        <text x="270" y="166" text-anchor="middle" fill="#94a3b8" font-size="8.8">Stały krok północ–południe: 111,194 km na każdy 1° szerokości na całej tarczy</text>
        <line x1="24" y1="186" x2="516" y2="186" stroke="#1e293b" stroke-width="1.2" />
        <text x="270" y="206" text-anchor="middle" fill="#fbbf24" font-size="10.5" font-weight="700">2. Kierunkowe wydłużenie lokalnego metra obwodowego (wschód–zachód) wraz z promieniem</text>
        <circle cx="135" cy="314" r="92" fill="#0b1120" stroke="#c084fc" stroke-width="2" />
        <circle cx="135" cy="314" r="80" fill="none" stroke="#f472b6" stroke-width="1.5" stroke-dasharray="3 3" />
        <circle cx="135" cy="314" r="63" fill="none" stroke="#fb923c" stroke-width="1.8" />
        <circle cx="135" cy="314" r="46" fill="none" stroke="#facc15" stroke-width="2" />
        <circle cx="135" cy="314" r="19.4" fill="none" stroke="#38bdf8" stroke-width="1.6" />
        <circle cx="135" cy="314" r="4" fill="#34d399" />
        <line x1="135" y1="314" x2="227" y2="314" stroke="#475569" stroke-width="1" />
        <line x1="135" y1="314" x2="214.7" y2="268" stroke="#475569" stroke-width="1" />
        <line x1="135" y1="314" x2="214.7" y2="360" stroke="#475569" stroke-width="1" />
        <path d="M 189.6 282.5 A 63 63 0 0 1 189.6 345.5" fill="none" stroke="#fb923c" stroke-width="4" />
        <text x="135" y="415" text-anchor="middle" fill="#cbd5e1" font-size="8.6">Wachlarz południków na tarczy</text>
        <text x="248" y="236" fill="#6ee7b7" font-size="9.2" font-weight="700">• Oś Północna – Koło Podbieg. Pn.: od 1,00× do 1,03×</text>
        <text x="248" y="256" fill="#7dd3fc" font-size="9.2" font-weight="700">• Polska (52° Pn., promień 4 225 km): metr dłuższy 1,08×</text>
        <text x="248" y="276" fill="#fde047" font-size="9.2" font-weight="700">• Równik (0°, promień 10 007,5 km): metr dłuższy 1,57×</text>
        <text x="256" y="290" fill="#cbd5e1" font-size="8.6">(62 879 km rysunkowych odpowiada 40 030 km w terenie)</text>
        <text x="248" y="311" fill="#fdba74" font-size="9.2" font-weight="700">• Australia (33° Pd., promień 13 677 km): metr dłuższy 2,55×</text>
        <text x="256" y="325" fill="#cbd5e1" font-size="8.6">(Perth–Sydney: 8 360 km rysunkowych daje 3 290 km drogowych!)</text>
        <text x="248" y="346" fill="#f9a8d4" font-size="9.2" font-weight="700">• Koło Podbieg. Pd. (66,56° Pd.): metr dłuższy 6,87×</text>
        <text x="256" y="360" fill="#cbd5e1" font-size="8.6">(109 384 km rysunkowych daje 15 921 km — jak na 66,56° Pn.!)</text>
        <text x="248" y="382" fill="#d8b4fe" font-size="9.2" font-weight="700">• Głąb Antarktydy (77° Pd.): 12,0× ku Koronie 20 015 km</text>`,
  },
};

export function renderArchitectureDiagramSvg(
  id: ArchitectureDiagramId,
  classAttr?: string
): string {
  const { viewBox, body } = CAUSAL_DIAGRAM_SVGS[id];
  const cls = classAttr ? ` class="${classAttr}"` : '';
  return `<svg viewBox="${viewBox}"${cls} xmlns="http://www.w3.org/2000/svg">${body}\n      </svg>`;
}

export type RuleBodyBlock =
  | { kind: 'text'; text: string }
  | { kind: 'list'; items: string[] };

export function parseRuleBodyBlocks(body: string): RuleBodyBlock[] {
  const lines = body.split('\n');
  const blocks: RuleBodyBlock[] = [];
  let textBuf: string[] = [];
  let pipeBuf: string[] = [];

  const flushText = () => {
    const joined = textBuf.join('\n').trim();
    if (joined) {
      blocks.push({ kind: 'text', text: joined });
    }
    textBuf = [];
  };

  const flushPipeRowsAsList = () => {
    if (pipeBuf.length === 0) return;
    const parseRow = (line: string): string[] => {
      let trimmed = line.trim();
      if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
      if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
      return trimmed.split('|').map((cell) => cell.trim());
    };
    const isSeparatorRow = (cells: string[]): boolean =>
      cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));

    const parsedRows = pipeBuf.map(parseRow).filter((cells) => cells.length > 0);
    if (parsedRows.length >= 2) {
      const headers = parsedRows[0];
      const dataRows = parsedRows.slice(1).filter((r) => !isSeparatorRow(r));
      const items = dataRows.map((row) =>
        row
          .map((cell, idx) => (headers[idx] ? `${headers[idx]}: ${cell}` : cell))
          .filter(Boolean)
          .join(' · ')
      );
      if (items.length > 0) {
        blocks.push({ kind: 'list', items });
      }
    } else {
      textBuf.push(...pipeBuf);
    }
    pipeBuf = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('|') && trimmed.includes('|', 1)) {
      if (textBuf.length > 0) flushText();
      pipeBuf.push(trimmed);
    } else {
      if (pipeBuf.length > 0) flushPipeRowsAsList();
      textBuf.push(line);
    }
  }
  if (pipeBuf.length > 0) flushPipeRowsAsList();
  if (textBuf.length > 0) flushText();

  return blocks;
}

export function buildCausalRulesAndDrawingsHtml(rules: CausalInstructionRule[]): string {
  const esc = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const renderBodyHtml = (body: string) =>
    parseRuleBodyBlocks(body)
      .map((blk) => {
        if (blk.kind === 'text') {
          return `<p class="body-text">${esc(blk.text).replace(/\n/g, '<br/>')}</p>`;
        }
        const lis = blk.items.map((item) => `<li>${esc(item)}</li>`).join('\n              ');
        return `<ul>${lis}</ul>`;
      })
      .join('\n        ');

  const active = rules.filter((r) => r.enabled);
  const rulesHtml = active
    .map(
      (r, idx) => `
      <article class="card">
        <div class="card-head">
          <span class="cat">[${idx + 1}] ${esc(r.category)}</span>
          <h3>${esc(r.title)}</h3>
        </div>
        <div class="rule-blocks">
          ${renderBodyHtml(r.body)}
        </div>
      </article>`
    )
    .join('\n');

  const mapSectionsHtml = CONCAVE_DISK_MAP_SECTIONS.map(
    (sec) => `
      <article class="card teal-card">
        <div class="card-head">
          <span class="cat teal">${esc(sec.partLabel)}</span>
          <h3>${esc(sec.title)}</h3>
        </div>
        <ul>
          ${sec.bullets.map((b) => `<li>${esc(b)}</li>`).join('\n          ')}
        </ul>
      </article>`
  ).join('\n');

  return `<!doctype html>
<html lang="pl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Wytyczne Metodologiczne, Logika i Schematy Architektury Dysku</title>
  <style>
    :root { color-scheme: dark; }
    body {
      margin: 0;
      padding: 24px 16px 48px;
      background: #05070a;
      color: #e2e8f0;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.55;
    }
    .wrap { max-width: 1040px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }
    h1 { font-size: 20px; color: #f8fafc; margin: 0 0 6px; }
    h2 { font-size: 16px; color: #fcd34d; margin: 18px 0 6px; border-bottom: 1px solid #1e293b; padding-bottom: 6px; }
    h3 { font-size: 14px; color: #f1f5f9; margin: 0; }
    .sub { font-size: 12.5px; color: #94a3b8; margin: 0; }
    .card {
      background: #090d16;
      border: 1px solid #1e293b;
      border-radius: 12px;
      padding: 14px 16px;
    }
    .teal-card { border-color: rgba(20, 184, 166, 0.4); }
    .amber-card { border-color: rgba(245, 158, 11, 0.45); }
    .card-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; margin-bottom: 8px; }
    .cat { font-family: ui-monospace, monospace; font-size: 12px; color: #38bdf8; font-weight: 700; }
    .cat.teal { color: #5eead4; }
    .cat.amber { color: #fcd34d; }
    .rule-blocks { display: flex; flex-direction: column; gap: 10px; }
    .body-text { font-size: 13px; color: #cbd5e1; margin: 0; }
    ul { margin: 6px 0 0; padding-left: 20px; font-size: 13px; color: #cbd5e1; }
    li { margin-bottom: 6px; }
    svg { width: 100%; height: auto; border-radius: 10px; background: #060a12; border: 1px solid #1e293b; display: block; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="card">
      <h1>WYTYCZNE METODOLOGICZNE, LOGIKA PRZYCZYNOWO-SKUTKOWA I RYSUNKI ARCHITEKTURY DYSKU</h1>
      <p class="sub">Samowystarczalny dokument badawczy z kompletem wytycznych oraz 6 wbudowanymi schematami wektorowymi (czytelny bezpośrednio dla przeglądarki oraz modeli sztucznej inteligencji).</p>
    </header>

    <h2>CZĘŚĆ I: Zestaw Wytycznych Geometrycznych i Warsztatowych (${active.length})</h2>
    ${rulesHtml}

    <h2>CZĘŚĆ II: Rysunki i Schematy Wektorowe Architektury Przestrzennej</h2>

    <section class="card amber-card">
      <div class="card-head">
        <span class="cat amber">Schemat 1</span>
        <h3>Współosiowe Torusy Złotego Podziału (1 : 1,618 : 2,618 : 4,236), Biała Kula (13,75), Zielony Torus Rogowy i 3 Donaty</h3>
      </div>
      <p class="body-text">Współosiowy Dysk Ziemi (promień 20 015 km / średnica 40 030 km / 8,50 jedn.) w środku układu przecinający Białą Kulę Wewnętrznej Sfery Niebieskiej (13,75 jedn.) wzdłuż Równika Niebieskiego, wewnątrz środkowego wrzeciona (22,25 jedn.), nachylonej o 23,44° Obręczy Horoskopu (24,225 jedn.) i zewnętrznej Kopuły Ergosfery (36,01 jedn.), wraz z centralnym zielonym torusem rogowym, górnym czerwonym i dolnym niebieskim donatem biegunowym (66,56°), przesuniętym pod dysk żółtym donatem zwrotnikowym w węźle asymetrii (−1,75 jedn. / próg dipola −1,59, nad rdzeniem Serca Ziemi −2,25 jedn.) oraz hiperboloidą przeciwprzestrzeni.</p>
      ${renderArchitectureDiagramSvg('torus1to2')}
    </section>

    <section class="card amber-card">
      <div class="card-head">
        <span class="cat amber">Schemat 2</span>
        <h3>Proste Wrzeciono w (0, 0, 0), Łukowe Osie przez Obserwatora i Płynny Obrót Zenitu Wiązki (0°–180°)</h3>
      </div>
      ${renderArchitectureDiagramSvg('skyApexAxisFan')}
    </section>

    <section class="card amber-card">
      <div class="card-head">
        <span class="cat amber">Schemat 3</span>
        <h3>Rzut Sfery Armilarnej w Kamerze 2 wzdłuż Osobistego Pionu Obserwatora</h3>
      </div>
      ${renderArchitectureDiagramSvg('cam2Armillary')}
    </section>

    <section class="card amber-card">
      <div class="card-head">
        <span class="cat amber">Schemat 4</span>
        <h3>Silnik Poddyskowy: Serce Ziemi (Priapus), Opaska z Bizmutu, Półksiężyce Dipola i Splot 4 Oczek Węzłów</h3>
      </div>
      ${renderArchitectureDiagramSvg('subDiskHeartRosette')}
    </section>

    <section class="card amber-card">
      <div class="card-head">
        <span class="cat amber">Schemat 5</span>
        <h3>Przekrój Wiru Kerra: Płaski Dysk, Diament Trzech Osi i Powłoki Złotego Podziału</h3>
      </div>
      ${renderArchitectureDiagramSvg('kerrDiamondShells')}
    </section>

    <section class="card teal-card">
      <div class="card-head">
        <span class="cat teal">Schemat 6</span>
        <h3>Przekrój Misy Hydrostatycznej (+108,61 km, Oko 60 km i Kielich 445 km) oraz Strefy Wydłużenia Metra Obwodowego</h3>
      </div>
      ${renderArchitectureDiagramSvg('hydrostaticBowlMeter')}
    </section>

    <h2>CZĘŚĆ III: Instrukcja Kalibracyjna i Opis Logiki Miar Modelu „Wklęsły Dysk Ziemi” (40 030 km)</h2>
    ${mapSectionsHtml}
  </div>
</body>
</html>`;
}
