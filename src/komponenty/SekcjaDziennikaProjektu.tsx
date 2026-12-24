import React, { useEffect, useMemo, useState } from 'react';
import {
  Blocks,
  BookOpen,
  Check,
  Copy,
  Download,
  Edit3,
  Plus,
  RotateCcw,
  Save,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { subscribeRemoteWorkspacePatch } from '../narzedzia/synchronizacjaPrzestrzeni';
import { MODULES_MANAGER_OPEN_EVENT } from './GornyPasekNawigacji';

export const STORAGE_KEY_PROJECT_JOURNAL = 'kosmogram_project_journal_v1';
export const STORAGE_KEY_PROJECT_JOURNAL_DELETED_SEEDS = 'kosmogram_project_journal_deleted_seeds_v1';

export type JournalCategory =
  | 'Geometria 3D'
  | 'Efemerydy'
  | 'Optyka'
  | 'Pomysł / Brudnopis'
  | 'Decyzja projektowa';

export interface JournalImageAttachment {
  src: string;
  caption: string;
}

export interface ProjectJournalEntry {
  id: string;
  dateLabel: string;
  category: JournalCategory;
  title: string;
  body: string;
  images?: ReadonlyArray<JournalImageAttachment>;
  isSeed?: boolean;
}

const CATEGORIES: readonly JournalCategory[] = [
  'Geometria 3D',
  'Efemerydy',
  'Optyka',
  'Pomysł / Brudnopis',
  'Decyzja projektowa',
] as const;

const CATEGORY_BADGE_STYLE: Record<JournalCategory, string> = {
  'Geometria 3D': 'bg-sky-500/15 text-sky-200 border-sky-400/40',
  Efemerydy: 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40',
  Optyka: 'bg-amber-500/15 text-amber-200 border-amber-400/40',
  'Pomysł / Brudnopis': 'bg-purple-500/15 text-purple-200 border-purple-400/40',
  'Decyzja projektowa': 'bg-emerald-500/15 text-emerald-200 border-emerald-400/40',
};

const DEFAULT_SEED_ENTRIES: ProjectJournalEntry[] = [
  {
    id: 'seed-wezly-elipsy-i-rozpad-orbity-200-tys-lat-2026-12-22',
    dateLabel: '2026-12-22',
    category: 'Efemerydy',
    title: 'Węzły księżycowe, papierowa fikcja elipsy Keplera i rozpad oficjalnej orbity Ziemi–Księżyca po 200 tysiącach lat',
    body: [
      'Zapis wniosków z analizy ruchu węzłów księżycowych oraz testu wytrzymałości oficjalnych wzorów orbitalnych po przekręceniu zegara symulatora na 3 września 200 000 roku:',
      '',
      '1. Czym są węzły i skąd bierze się ich ruch „raz do tyłu, raz do przodu”:',
      '- Na niebie nie porusza się żaden fizyczny obiekt będący węzłem. Surowy odczyt pokazuje jedynie dwa momenty w miesiącu smoczym (co około 13,6 doby), w których Księżyc przebija pas rocznej drogi Słońca z dołu w górę oraz z góry w dół.',
      '- Księżyc nigdy nie porusza się po zamkniętej elipsie, lecz po otwartej, falującej spirali, która po żadnym okrążeniu nie wraca w ten sam punkt. Oficjalny „Węzeł Prawdziwy” wyznacza się przez przykładanie w każdej sekundzie wyimaginowanej, sztywnej obręczy elipsy (tak zwanej orbity chwilowej) do otwartej fali — dokładnie jak przykładanie prostej deski do grzbietu fali na wodzie.',
      '- Nie istnieje żadna osobna siła pchająca węzeł raz w przód, a raz w tył. W modelu głównego nurtu te skoki i zatrzymania są skutkiem łatania problemu trzech ciał za pomocą około półtora tysiąca dopasowanych fal poprawkowych, gdy dwa razy w roku Słońce staje w linii przecięcia płaszczyzn i wygasza moment skręcający.',
      '',
      '2. Rozpad oficjalnej orbity Ziemi i Księżyca po 200 tysiącach lat (załączone zrzuty ekranu):',
      '- W oficjalnej narracji o czterech i pół miliardach lat historii Ziemi okres 200 tysięcy lat to zaledwie ułamek promila — jedno mrugnięcie oka.',
      '- Tymczasem po ustawieniu daty 3 września 200 000 roku oficjalne szeregi efemerydalne w symulatorze rozrywają rzekomo trwałą elipsę Ziemi i Księżyca w poszarpaną czerwoną harmonijkę przecinającą na wylot tory Wenus, Merkurego i Marsa (a wokół Jowisza rozbijają orbity księżyców w kłąb pętli).',
      '- Dzieje się tak dlatego, że oficjalne wzory katalogowe nie opisują samopodtrzymującego się mechanizmu fizycznego, lecz stanowią lokalną łatę wielomianową z potęgami czasu dopasowaną pod wąskie okno pomiarów. Nawet pełne liczenie samej grawitacji w próżni krok po kroku prowadzi w literaturze do układu chaotycznego i niestabilnego (brak ośrodka stabilizującego oraz paradoks zbyt wczesnego wpadnięcia Księżyca w Ziemię przy cofaniu równań pływowych).',
      '',
      '3. Kontrast z modelem ciągłej matrycy i kołyszącej się misy (punkt wyjścia do dalszych ustaleń):',
      '- W sprężystej klatce ciśnienia między dwoma polami (misy magnetyczne LaPointa oraz żyroskop i krążek bizmutu u Wheelera) żaden ruch nie musi być elipsą Keplera w próżni. Ciało płynie w samostabilizującym się rowku równowagi ciśnień po rozetowej hipotrochoidzie.',
      '- Jedna sprężysta poduszka pola między górnym a dolnym torusem daje jednocześnie powolny odpływ zawiasu węzłów (18,61 roku) oraz drobne pętelki sprężystego kiwania żyroskopu bez rozpadania się układu po tysiącach cykli. Wpis otwarty pod dalsze wnioski Autora.',
    ].join('\n'),
    images: [
      {
        src: '/dokumentacja-wzorce/orbita-ziemi-ksiezyca-rok-200000-blisko.jpg',
        caption: 'Zrzut 1 (03.09.200000, zbliżenie wewnętrznego układu): rozpad wielomianowej orbity Ziemi i Księżyca w czerwoną harmonijkę przecinającą tory Merkurego, Wenus i Marsa oraz rozbite rozety przy Jowiszu.',
      },
      {
        src: '/dokumentacja-wzorce/orbita-ziemi-ksiezyca-rok-200000-calosc.jpg',
        caption: 'Zrzut 2 (03.09.200000, widok szeroki całego układu): zestawienie poszarpanego kłębu w centrum z zewnętrznymi torami Jowisza, Saturna i rozciągniętą pętlą daleką.',
      },
    ],
    isSeed: true,
  },
  {
    id: 'seed-model-kerra-hiperbola-36-bujanie-misy-i-audyt-dr-2026-12-22',
    dateLabel: '2026-12-22',
    category: 'Geometria 3D',
    title: 'Audyt zewnętrzny DR (poprawka dipola 3D) oraz synteza modelu Misy Kerra 36°, mis LaPointa i „kostki”',
    body: [
      'Przeanalizowano zewnętrzny raport audytowy z dysku oraz pełny pakiet materiałów o modelu wiru Kerra, hiperboli Kena Wheelera, misach magnetycznych Davida LaPointa, monopolach rozpadu promieniotwórczego i ośmiościanie „kostki”:',
      '',
      '1. Werdykt zewnętrznego audytu obliczeniowego i poprawki w kodzie:',
      '- Audyt w pełni potwierdził nasz silnik efemeryd (zgodność osi cienia 30 m dla Słońca i 61 m dla Księżyca w 909 zaćmieniach) oraz zerową trafialność czystych brył (0 na 135 dla Słońca i 0 na 288 dla Księżyca).',
      '- Scałkowanie stycznej drogi światła w mezopauzie na 86,9 km nad strefą równikową wykazało tłumienie zaledwie 0,00485 procent (przepuszczalność 99,99515 procent) — brak fizycznej ściany cienia bez mnożnika ponad dwadzieścia tysięcy razy.',
      '- Audyt zgodził się z 30 na 35 naszych stempli, a po 5 korektach uzyskał 34,3 procent (12/35) podważających konsensus (w przekroju 24 testów fizycznych równe 50,0 procent podważa) i nadal 0,0 procent bezwarunkowych potwierdzeń.',
      '- Naprawiono błąd wyłapany w magnetosferaILodMezosfery3D.ts (usunięto nadmiarowe odjęcie 90 stopni w osi dipola geomagnetycznego, przywracając biegun na 72,7° W nad Kanadą) oraz skorygowano w Punkcie 15 liczbę zmian kategorii z 19 na 20.',
      '',
      '2. Model głębszej, bujającej się Misy Kerra (36° + 36° = 72°), trzy bryły osi i „kostka” 6 biegunów:',
      '- W ściśniętym wnętrzu wiru Kerra (str. 283–285 polskiego wydania Kena Wheelera) lejek hiperboli zwęża się z 72° do 36° (po 18° od osi), płaszczyzna bezwładności wygina się w głębszą hiperboliczną misę (jak w naszym hiperbolaWheelera.ts i we wklęsłych odlewach bizmutu 137,5°/137,5°/85°), a brakujące 36° (po 18° żyroskopowego bujania na stronę, tuż obok kąta precesji 21,25° i zwrotników 23,44°) omiata zewnętrzny kielich 72°.',
      '- Trzy główne bryły naszego Dysku 3D odpowiadają trzem prostopadłym osiom kosmogramu: Torus Rogowy (AC–DC), Torus Wrzecionowy z równikową cytryną zakończoną dwoma ostrymi szpicami wrzeciona, czyli Werteksem i Antywerteksem (VX–AVX, ±7,65 jedn.) oraz Hiperboloida Wheelera (MC–IC). Na nagraniu kostka.mp4 z zakładki Łączenie połączone żółtymi liniami 6 końców tych trzech prostopadłych osi (AC, DC, MC, IC, VX, AVX) tworzy dokładnie ośmiościan foremny („naszą kostkę”), który działa jak żyroskop: na Biegunach (±90°) zamraża AC–DC, na Kole Podbiegunowym (66,56°) składa się w diament i przeskakuje o 180°, a na Równiku (0°) zamraża VX–AVX.',
      '- Górny czerwony (+2,57) i dolny niebieski (−2,57) donat w budujTorusyRogowe.ts to dwie misy magnetyczne LaPointa, a czerwony i niebieski półksiężyc (Lilith i Selena) wokół Serca Ziemi (−2,25) wewnątrz opaski bizmutu-209 (1,68) to rzut przekrzywionego, bujającego dipola pod misą.',
      '- Kolejny krok ponad obecny Dysk 3D: zamiast trzymać środek wirującego co 24h dysku sztywno w (0, 0, 0) i kazać Słońcu skakać w ciągu roku między zwrotnikami o 7 000 km, zawieszamy Słońce w centralnym ognisku gardzieli wiru (sprzężone z Sercem Ziemi), a głębsza misa Ziemi wiruje co 24h, krąży pod Słońcem po promieniu równikowym (~4,25) i buja się żyroskopowo między czerwonym a niebieskim torusem (co samo generuje dzień i noc, pory roku, przejście przez 12 znaków Zodiaku i pętle retrogradacji planet, przy konieczności prowadzenia światła Gwiazdy Polarnej przez własną szyjkę wirową Oka Północy).',
    ].join('\n'),
    isSeed: true,
  },
  {
    id: 'seed-notatka-kronikarza-kolnierz-komety-i-statystyka-35-2026-12-22',
    dateLabel: '2026-12-22',
    category: 'Decyzja projektowa',
    title: 'Kołnierz komety magnetosfery w 3D, dwustronny audyt Notatki Kronikarza i końcowa statystyka 35 punktów',
    body: [
      'Domknięto pełny rejestr trzydziestu pięciu pojedynczo ostemplowanych punktów w zakładce Logika (Księżyc 200 Lat, Lód, Pole i Droga) oraz zaktualizowano zasady stanowisk roboczych w instrukcjach projektu:',
      '',
      '1. Kołnierz komety magnetosfery w scenie 3D Model NASA (obserwacja Użytkownika):',
      'Wprowadzono do bryły 3D magnetosfery oraz szufladki Efemerydy z Zegara (1:1) rzeczywiste odchylenie osi nocnego ogona magnetosfery wskutek ruchu orbitalnego Ziemi do przodu (29,78 km/s w poprzek radialnego wiatru 430 km/s). Oś ogona magnetycznego ugina się do tyłu za ruchem Ziemi o około 4,0 stopnia, co na odległości Księżyca przesuwa środek ogona w bok od osi cienia optycznego aż o około 27 000 km (ponad 4,2 promienia Ziemi). Równocześnie opisano zgrzyt z deklarowanym pędem całego układu 220–370 km/s, który ratuje się bąblem heliosfery (bez potwierdzonego długiego ogona komety w odczytach sond IBEX i Cassini).',
      '',
      '2. Dwustronna weryfikacja 12 punktów ze stanowiska Kronikarza (bez ślepego przytakiwania, ciągła numeracja 1–35):',
      '- Potwierdzono i ostemplowano na czerwono (🔴) twarde sprzeczności: kołnierz komety magnetosfery (Punkt 23), zamarznięty piekarnik pod lejkami polarnymi i gęstą atmosferę Wenus bez dipola (Punkt 24), brak strefy skażenia pod lejkami przy pasach radiacyjnych tworzonych przez samą pułapkę (Punkt 25), zamianę woltów na miliony stopni (Punkt 26), nocne maksimum zorzy z wypływem 2–4 kg/s jonów w górę i trzaskami 70 m nad ziemią (Punkt 27), sprzeczność pojęcia bezoporowej „próżni” o oporze falowym 377 omów (Punkt 28), dziurę termodynamiczną źródła na Słońcu i płytkie dynamo Vasila z 2024 roku (Punkt 29) oraz samowystarczalność cyklu Saros bez OTW (Punkt 34).',
      '- Oznaczono do dalszego zbadania (🟡): reakcję w minucie cienia optycznego (Punkt 30), zderzenie łat NASA z chłodnym testem paralaksy Warszawa–Kraków 70 stopni obalającym prostą małą bryłę na wysokości 60 km w mezosferze (Punkt 31 — powiązany z zagadką z Punktu 19), zjawisko Selenelion (Punkt 33) oraz płaski profil jasności tarczy pełni bez pociemnienia brzegowego (Punkt 35, po oddzieleniu ucieczki ciepła w zimny zenit).',
      '- Uczciwie skorygowano i przeniesiono do neutralnej geometrii (⚪) Punkt 32 o wyhamowaniu plamy cienia 21 sierpnia 2017 roku między Oregonem a Karoliną Południową — wynika ono wprost z ukośnego rzutu snopu na zakrzywiony brzeg globu względem rzutu południowego.',
      '',
      '3. Końcowa statystyka procentowa wszystkich 35 punktów:',
      '- Pełny rejestr (35 punktów): 42,9% podważa konsensus (15/35, 🔴), 31,4% do głębszego zbadania (11/35, 🟡), 2,9% ważna zagadka paralaksy lokalnej (1/35, 🟢🟡), 22,9% neutralny zegar lub geometria rzutu (8/35, ⚪), 0,0% bezwarunkowe uwiarygodnienie konsensusu (0/35, 🟢).',
      '- Przekrój czysto fizyczny po wyłączeniu 8 punktów zegarowo-rzutowych (27 testów fundamentów): 55,6% podważa konsensus (15/27), 40,7% do głębszego zbadania (11/27), 3,7% zagadka paralaksy (1/27), 0,0% uwiarygodnia (0/27).',
    ].join('\n'),
    isSeed: true,
  },
  {
    id: 'seed-zagadka-paralaksy-i-rejestr-argumentow-2026-12-21',
    dateLabel: '2026-12-21',
    category: 'Geometria 3D',
    title: 'Ważna zagadka badawcza do wyjaśnienia (🟢🟡 Punkt 19): Paralaksa powierzchniowa Księżyca a pęknięcia fizycznego modelu brył',
    body: [
      'Zapis otwartego problemu badawczego wyznaczonego podczas audytu zaćmień Księżyca z 200 lat i nagrania „Droga Księżyca” (maj–lipiec 2027):',
      '',
      '1. Co pokazuje pomiar kątowy (🟢🟡):',
      'Obserwatorzy rozstawieni na północnej i południowej części Ziemi (w tym kamera na Biegunie Północnym +90° w Stellarium) rejestrują przesunięcie pozornej pozycji Księżyca na tle gwiazd o około 1,6–1,8 stopnia (na filmie z czerwca–lipca 2027 daje to asymetrię -27,93° na południu kontra +26,26° na północy przy niemal równych kątach ze środka Ziemi). W prostej geometrii trójkąta odpowiada to odległości rzędu około 60 promieni Ziemi i wyklucza zawieszenie samego Księżyca bezpośrednio w mezosferze 80 km nad gruntem.',
      '',
      '2. Dlaczego ten punkt ma status 🟢🟡 i NIE przesądza na korzyść konsensusu:',
      'Pojedynczy zgodny trójkąt kątowy nie tłumaczy ani nie ratuje głównych pęknięć fizycznego modelu brył: zerowej trafialności czystych stożków cienia (0 na 288 zaćmień Księżyca i 0 na 135 zaćmień całkowitych Słońca bez łat), dwóch sprzecznych kształtów Ziemi w odstępie 14 dni, dwóch różnych promieni Księżyca w tej samej sekundzie, sztucznej czarnej ściany na wysokości 75–86,9 km przy zerowym ugięciu gazu, asymetrii 80,0 / 90,4 km między zmierzchem a świtem oraz przyspawania Słońca w punkcie (0, 0, 0) wbrew deklarowanemu lotowi po spirali.',
      '',
      '3. Zadanie do rozwiązania w dalszych pracach:',
      'Wyjaśnić spójnie mechanizm obserwowanej paralaksy powierzchniowej Księżyca w połączeniu z optyką ośrodka ciągłego, ugięciem falowodowym oraz rzeczywistą budową stożków cienia bez użycia sztucznych łat katalogowych. Pozostałe rytmy zegarowe (Meton, Saros, miesiąc smoczy, wahania prędkości) oznaczono w Logice jako neutralny zapis obserwowanych cykli (⚪), czekając na dopisanie kolejnych argumentów przed zamknięciem wspólnej statystyki.',
    ].join('\n'),
    isSeed: true,
  },
  {
    id: 'seed-porzadek-logiki-i-optyka-soczewki-2026-12-21',
    dateLabel: '2026-12-21',
    category: 'Optyka',
    title: 'Uporządkowanie działu Logika, ciągły układ schematów zaćmień i wnioski z książki o soczewce magnetycznej',
    body: [
      '1. Porządek i segregacja całego działu Logika (4 grupy tematyczne):',
      '- Grupa I (Warsztat i Pamięć): Wytyczne Układu oraz Dziennik i Brudnopis.',
      '- Grupa II (Geometria i Budowa Dysku): Architektura 3D i Torusy (wszystkie 5 schematów wektorowych jeden pod drugim), Mapa i Miary Dysku, Wymiary i Przeliczniki, Fala Zwrotników i Rzeki oraz Trójdzielne Wrzeciona.',
      '- Grupa III (Optyka, Zaćmienia i Zgrzyty): Zaćmienia, Atmosfera i 5 Łat (wszystkie schematy 0A–0H ułożone jeden po drugim bez wewnętrznych zakładek) oraz Światło, Ośrodki i Katalog OTW.',
      '- Grupa IV (Rachuba i Katalog Ciał): Baza i Silnik Efemeryd.',
      '',
      '2. Bezpośrednie przekierowania z Logiki do żywych eksperymentów w dziale Pola Magnetyczne:',
      'Zamiast rysować w Logice uproszczone schematy 2D, podpięto przyciski otwierające prosto wybrane stanowisko i gotowy układ w dziale Pola Magnetyczne (Soczewka Magnetyczna, Ława Laserowa, Szkło Prążkowane, Wiry Biegunowe 3D, Orbitale 3D, Matryca Podstawowa) wraz z przyciskiem szybkiego powrotu do tego samego miejsca w Logice.',
      '',
      '3. Kluczowe ustalenia z książki Alberto i Adriany Tufaile o soczewce magnetycznej (2021) oraz doświadczeń Vanderellego i Snydera:',
      '- Bez pola magnetycznego zawiesina w cienkiej komorze (10–15 mikrometrów) jest jednorodnym bursztynowym filtrem pochłaniającym błękit; w polu nanocząstki tlenku żelaza sklejają się w mikroigły (~100 mikrometrów) wzdłuż linii pola.',
      '- Jasne łuki (horocykle) powstają ze ślizgowego ugięcia i odbicia stożkowego na mikroigłach (stożki Kellera jak na kanałach Plateau w pianie mydlanej), biegną zawsze prostopadle do linii pola i swobodnie się krzyżują, podczas gdy same linie pola nie przecinają się nigdy.',
      '- Zmiana kąta między wiązką lasera a mikroigłami rysuje pełną rodzinę przekrojów stożkowych (pierścień 0°, okrąg 16°, elipsa, parabola 45°, hiperbola 65°, prosta smuga 90°), a między skrzyżowanymi polaryzatorami pojawia się czterolistny krzyż izogir jak w krysztale kwarcu.',
    ].join('\n'),
    isSeed: true,
  },
  {
    id: 'seed-workshops-sync-2026-12-19',
    dateLabel: '2026-12-19',
    category: 'Decyzja projektowa',
    title: 'Stan lokalny Kierownika, synchronizacja GitHub, DE440 i przegląd audytu',
    body: [
      '1. Środowisko lokalne i uruchomienie:',
      'Projekt działa lokalnie na http://localhost:3000 (instalacja pakietów z obejściem UV_FS_O_FILEMAP dla wirtualnego dysku G: oraz skrypt Uruchom_Model_Astrologiczny.bat).',
      '',
      '2. Synchronizacja z GitHub (ninurtapl-hub/MODEL-ASTROLOGICZNY):',
      'Zdalna gałąź main (commit 66d5d7f „duży commit”) miała identyczną logikę w przeniesionych plikach. Wypchnięto czysty commit 7273ab6 bezpośrednio nad 66d5d7f bez wymuszania historii (99 plików: architektura modułowa, czyste osie ASC/VX, Dziennik, skille i skrypty paczek). Zachowano pliki binarne public/ephemeris/*.bin, .env.example, bun.lock, .autostart-prefs.json i .workspace-state.json.',
      '',
      '3. Aktywacja pełnego silnika DE440 lokalnie:',
      'Skopiowano z GitHuba do public/ephemeris/ pliki de440_1900_2100.bin (15 012 104 B) oraz small_bodies_1900_2100.bin (12 108 736 B) ze zgodnością SHA-256. Po przebudowie dist/ potwierdzono na żywo w zakładce Model NASA aktywny silnik „Wielomiany Czebyszewa 440”.',
      '',
      '4. Rzeczywisty stan wdrożenia audytu w kodzie:',
      'WP1a–d (kompas topocentryczny, konforemna mapa ψ_m ze ścinaniem i skrętem, solver BVP Bouguera i wachlarz słoneczny, promień BVP do wybranej planety), WP2 (trilobeReuleauxMode podpięte pod przełącznik m=3, gładki tilt, kompensacja Kamery 2), WP3 (stożek zaćmień zakotwiczony w WGS-84 bez early-return, pierścień Danjona 1/85) oraz WP4 (getVerticalPullMS2, etykieta 23 h 56 min 04,0905 s, bisekcja/złoty podział w findCurveLayerIntersectionT) są już wdrożone.',
      '',
      '5. Drobne rzeczy zanotowane na później (bez zmian w kodzie):',
      '- PrzestrzennyDysk3D.tsx przekazuje layers.planetLabels zamiast layers.houseDegreeDial.',
      '- GornyPasekNawigacji.tsx wymusza na stałe showLabels = false.',
      '- Podwójne liczenie konturów zaćmienia Słońca (budujStozkiZacmienNasa gridN:120 oraz sekcja 8 budujOptykeSwiatlaDysku gridN:156) i CubicBezierCurve3 w buildContinuousEclipseWaveguideCurves3D.',
      '- WidokWymiarowGeometrii.tsx startuje domyślnie na uniform_10861 (obok jest już variable_10865).',
      '- Nieaktualne komentarze przy kołnierzu górnej hiperboli (+20,40/20,91, r=8,50) względem wyliczeń (+22,13, r≈16,12).',
      '- Część podrzędnych wywołań promieni w budujOptykeSwiatlaDysku.ts nie przekazuje jawnie observerLatDeg i useGoldenPhiRadialMetric.',
      '- W module kosmogramy/wejscie.tsx obsługiwane są laczenie i astrolabium, a tarcze-2/tarcze-4 renderuje AplikacjaKosmogramu.tsx.',
    ].join('\n'),
    isSeed: true,
  },
  {
    id: 'seed-geodeta-magnetyk-reports-2026-12-19',
    dateLabel: '2026-12-19',
    category: 'Pomysł / Brudnopis',
    title: 'Meldunki z 19.12.2026: stan Magnetyka i Geodety oraz wspólne punkty styku',
    body: [
      'Podsumowanie meldunków przekazanych przez Autora przed ułożeniem wspólnego planu:',
      '',
      '1. Magnetyk (MagLab — https://maglab-2d-3d-symulator-p-l-magnetycznych-i-izolin.ai.studio):',
      '- Wdrożony przycisk Dziennik obok eksportu kodu (wizytówka, linki 3 aplikacji, 6 stanowisk, założenia, zmiany, otwarte pytania; dopina się do pobieranych części kodu).',
      '- Rozwinięte 6 stanowisk: poszerzona Matryca Podstawowa (400 × 200 mm, czerwony = wypływ dodatni, niebieski = zasysanie ujemne), oczyszczone Wiry Biegunowe 3D i Orbitale 3D oraz 3 stanowiska optyczne (Soczewka Ferrocell, Ława Laserowa, Szkło Prążkowane).',
      '- Kierunek badań: model przepływowy (górne ogniska dodatnie: Słońce lub Słońce–Wenus–Merkury; dolne jądro ujemne: Serce Ziemi pod Okiem Północy), mostek do optyki Kierownika i misy Geodety oraz fizyczne źródło jednobiegunowej asymetrii w rozpadach.',
      '- W biegu 5-punktowe zapytanie badawcze (asymetria/skrętność kanałów rozpadu, mapa izotopów do Z=126, przyspieszenie rozpadów beta w zjonizowanej plazmie, próg ślepoty detektorów antyneutrin < ~2 MeV, surowe dane sond dla Słońca, Wenus, Merkurego i olbrzymów).',
      '- Przygotowane odpowiedzi z kodu Kierownika (do przekazania): wał Fortuny/Ducha ±2,125 jedn. niezależny od computeEclipseEqualizingImpulse (próg > 0,18); jedna gardziel pod Okiem r=60 km rozgałęziająca się przy pierścieniu bizmutu R=1,68 (y_offset=-0,36) na dipol Lilith–Selena (R=4,25, 8,85 r.) i 4-pętlową rozetę węzłową (R_tip=2,95, 18,613 r., obrót co 173,31 d, 4 filary r=3,15); kontrakt R_DISK=8,50=20 015 km, Y-up, 0° Baran -> +X, 90° Rak -> -Z.',
      '',
      '2. Geodeta (Generator Kartograficzny — https://generator-kartograficzny-wkl-s-ego-dysku-ziemi.ai.studio):',
      '- Dziennik stanu jako pierwsza karta w oknie Dziennik i opis oraz na początku eksportu tekstowego.',
      '- Wersja robocza ponad publikację: czysta linijka tarczy (opcjonalny przelicznik kuli schowany), szablon rombów na 4 głównych południkach (0°/90°E/180°/90°W), odsłonięta rzeźba dna Basenu Arktycznego aż do Oka Północy (60 km), wygładzona Antarktyda i Ziemia Wiktorii/Morze Rossa, szerszy dolny margines i stała podziałka skali.',
      '- Do dokończenia (wstrzymane do ustalenia kolejności): pełna sieć rzek, linia uziemienia lądolodu Antarktydy vs szelfy, jeziora Aralskie/Eyre/Czad, cieńsze granice, poprawki etykiet oraz weryfikacja wzmianki „120 stref czasowych” vs 24 zauważonej w opisie. Nasz kontrakt mapy pod Dysk 3D: południk 0° na godzinie 6:00 (+Z), długości wschodnie CCW, czysta tarcza 4096×4096 px (lub jawny margines).',
      '- 4 raporty źródłowe wniesione do wspólnego stołu: symetria rozchylenia południków i metra obwodowego; brak jednego zera poziomu morza (rozjazd europejskich punktów odniesienia, blisko 3 m stałej topografii oceanów, błędy radarowe koron lasów 15–22 m); trzy różne zegary pływowe (brak wybrzuszenia równikowego, 5 węzłów wirujących wbrew regule Coriolisa, 25 s opóźnienia skały, kołowe ruchy pionu na Biegunie Południowym, 20× silniejszy słoneczny rytm baryczny 12 h); podlodowe podłoże Antarktydy (śr. +46 m, Rów Byrda −2870 m, Denman <−3500 m) i stała asymetria ciężkości >18 mGal (~42 m przesunięcia równowagi z zerem wokół 60°S).',
      '',
      '[Aktualizacja warsztatu: pełny symulator Magnetyka został już trwale wbudowany do tej aplikacji jako siódmy moduł „Pola Magnetyczne”].',
    ].join('\n'),
    isSeed: true,
  },
  {
    id: 'seed-three-workshops-workflow',
    dateLabel: '2026-12-19',
    category: 'Decyzja projektowa',
    title: 'Współpraca trzech warsztatów: Kierownik, Geodeta i Magnetyk',
    body: [
      'Ustalony podział prac między trzema osobnymi projektami koordynowanymi przez Autora:',
      '',
      '1. Kierownik (ten projekt — Główny Model Astronawigacyjny): zegar, efemerydy, Kosmogram 2D, główny Dysk 3D, trzy bryły osi, optyka geodezyjna, zaćmienia oraz Logika z głównym Dziennikiem.',
      '2. Geodeta (Kartografia i Geodezja): https://generator-kartograficzny-wkl-s-ego-dysku-ziemi.ai.studio — Mapa Płaska 2D i Misa 3D na identycznych stałych (40 030 km, wznios misy 108,61 km, Oko Biegunowe 120 km), podkłady fizyczne/polityczne/tektoniczne, 714 kabli podmorskich, loty oraz kalibracja wydłużenia metra.',
      '3. Magnetyk (MagLab — Symulator Pól Magnetycznych): https://maglab-2d-3d-symulator-p-l-magnetycznych-i-izolin.ai.studio — Soczewka Ferrocell (z układami Kena Wheelera), Orbitale 3D, Wiry Biegunowe 3D, Ława Laserowa, Szkło Prążkowane oraz Matryca Podstawowa.',
      '',
      'Zasada komunikacji: przy wymianie danych między warsztatami odpowiedzi dzielimy zawsze na dwie osobne części — najpierw krótkie, proste omówienie dla Autora, a osobno na dole gotową wiadomość do skopiowania i przekazania dalej.',
      '',
      '[Aktualizacja warsztatu: pełny symulator Magnetyka został już trwale wbudowany do tej aplikacji jako siódmy moduł „Pola Magnetyczne”].',
    ].join('\n'),
    isSeed: true,
  },
  {
    id: 'seed-moon-vortex-throats-hypothesis',
    dateLabel: '2026-12-19',
    category: 'Pomysł / Brudnopis',
    title: 'Hipoteza robocza: Księżyc, gardziele wirowe i bilans ciśnień',
    body: [
      'Zestaw roboczych hipotez koncepcyjnych do dalszych testów w symulatorze pola i modelu 3D (bez zmian w działającym silniku kinematyki i zaćmień):',
      '',
      '1. Księżyc jako czołowy obraz falowodowy rdzenia widziany przez gardziel: założenie robocze, że widoczny na niebie Księżyc jest obrazem poddyskowego jądra (Serca Ziemi — Priapusa) oglądanym przez zakrzywiony kanał falowodowy łączący wnętrze i powłokę. W tym ujęciu stała twarz Księżyca wynika ze stałego kierunku podglądu górnej czaszy rdzenia przez wziernik falowodowy, a brak ciemnej sylwetki obok tarczy Słońca tuż przed i po zaćmieniu wynika z przejrzystości nieoświetlonego wlotu gardzieli polowej do chwili przecięcia strumienia słonecznego.',
      '',
      '2. Podtrzymanie otwartej gardzieli bez zakładania materii ujemnej: w ciągłej matrycy pola górne ruchome ogniska (Słońce, potencjalnie w trójdzielnym układzie razem z Wenus i Merkurym) pracują jako dodatnie źródła wypływu tłoczące ciśnienie od góry, natomiast zapadające się pod Otwartym Okiem Północy Serce Ziemi pełni rolę głównego ujemnego bieguna zasysającego napięcie matrycy dośrodkowo w dół. Różnica między górnym tłoczeniem a dolnym zasysaniem utrzymuje na osi wiru trwałe podciśnienie dielektryczne trzymające gardziel otwartą.',
      '',
      '3. Węzły Księżycowe (Głowa i Ogon Smoka) jako zawory spustowe podczas zaćmień: Głowa i Ogon Smoka traktowane są jako górne wloty zaworowe gardzieli. Spotkanie Słońca oraz miesięcznego ogniska Księżyca na zaworze węzła domyka bezpośrednie zwarcie optyczne i polowe z ujemnym jądrem na dole, odprowadzając wiązkę słoneczną w głąb rdzenia i tworząc na powierzchni wąski (~260 km) stożek wygaszania światła oraz lokalne wahnięcie pola i ciśnienia w pasie zaćmienia.',
      '',
      '4. Chłodne światło pełni i mocna poświata nocna: w nowiu wlot kanału stoi po stronie dziennej naprzeciw gorącego promiennika słonecznego, natomiast w pełni (180° po przeciwnej stronie, w zimnej komorze nocnej) otwiera się jako okno odpływowe połączone z zasysającym Sercem Ziemi, wyciągające napięcie cieplne ku górze i wzbudzające jasne, chłodne światło jarzeniowe.',
      '',
      '5. Zorze biegunowe wyrzucane z gardzieli rdzenia: nadmiar ciśnienia z górnych źródeł dodatnich rozładowuje się bezpośrednio przez 60-kilometrowe Otwarte Oko Północy oraz zewnętrzny pierścień falowodu antarktycznego prosto na linii z Sercem Ziemi.',
    ].join('\n'),
    isSeed: true,
  },
  {
    id: 'seed-modular-architecture',
    dateLabel: '2026-12-21',
    category: 'Decyzja projektowa',
    title: 'Podział aplikacji na Główną Bazę i siedem działów dodatkowych',
    body:
      'Główna Baza obejmuje wspólny zegar i lokalizację, bazę efemeryd, pojedynczy Kosmogram 2D, główny silnik Dysku 3D oraz cały dział Logika z Dziennikiem. Pozostałe siedem dużych działów (Kosmogramy dodatkowe i Astrolabium, Globus 3D, Analizy, Promienie Słoneczne i Cień, Studio Torusów, Pola Magnetyczne z sześcioma stanowiskami magnetooptycznymi oraz Model NASA) jest wyizolowanych w osobnych katalogach modułów, leniwie ładowanych i eksportowalnych jako lekkie paczki robocze.',
    isSeed: true,
  },
  {
    id: 'seed-asc-vertex-solids',
    dateLabel: '2026-12-18',
    category: 'Geometria 3D',
    title: 'Trzy bryły osi głównych: Torus Rogowy ASC, Wrzeciono Werteksu i Hiperbola MC–IC',
    body:
      'Oś ASC–DSC opiera się na czystych okręgach tworzących Torusa Rogowego (4,25 × 4,25) obejmującego cały dysk Ziemi od bieguna przez Równik do rantu (8,50). Oś Werteksu (VX–AVX) opiera się wyłącznie na dwóch pełnych czerwonych okręgach tworzących torusa wrzecionowego (4,7516 × 9,0016), przecinających się w równikowym wrzecionie (4,25) i sięgających Koła 2 (13,7533). Usunięto ukośne nadmiarowe pętle oraz okręgi podbiegunowe zaśmiecające widok.',
    isSeed: true,
  },
  {
    id: 'seed-ephemeris-data-isolation',
    dateLabel: '2026-12-18',
    category: 'Efemerydy',
    title: 'Izolacja dużych tablic efemerydalnych i katalogów zaćmień',
    body:
      'Statyczne tablice (katalogi zaćmień NASA 1901–2100, dane IERS Delta-T, gwiazdozbiory zodiaku oraz jasne gwiazdy) przeniesiono do osobnego folderu danych rdzenia. Dzięki temu silniki astronomiczne korzystają z nich bez zmian, a rutynowe prace nad 3D i badania tekstowe nie muszą czytać tysięcy wierszy surowych liczb.',
    isSeed: true,
  },
  {
    id: 'seed-wheeler-hyperbola-todo',
    dateLabel: '2026-12-18',
    category: 'Pomysł / Brudnopis',
    title: 'Dalsze badania: hiperbole Kena Wheelera oraz optyka zaginania światła',
    body:
      'Do dalszego dopracowania w kolejnym kroku: zestawienie szerokiej i prostopadłej hiperboli Wheelera (talia na Złotym Kole Podbiegunowym, stożek 72°/108° oraz wewnętrzny lej 36°) z uginaniem promieni światła w polu toroidalnym i porównanie z lokalnym horyzontem obserwatora.',
    isSeed: true,
  },
];

const DEFAULT_SEED_IDS = new Set(DEFAULT_SEED_ENTRIES.map((s) => s.id));

function loadDeletedSeedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROJECT_JOURNAL_DELETED_SEEDS);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

function saveDeletedSeedIds(ids: Set<string>): void {
  try {
    localStorage.setItem(
      STORAGE_KEY_PROJECT_JOURNAL_DELETED_SEEDS,
      JSON.stringify(Array.from(ids))
    );
  } catch {
    // Ignorujemy błąd zapisu w trybie prywatnym
  }
}

function formatTodayLabel(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

function loadJournalEntries(): ProjectJournalEntry[] {
  const deletedSeeds = loadDeletedSeedIds();
  const activeSeeds = DEFAULT_SEED_ENTRIES.filter((s) => !deletedSeeds.has(s.id));
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROJECT_JOURNAL);
    if (!raw) return activeSeeds;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return activeSeeds;
    const valid = parsed.filter(
      (item): item is ProjectJournalEntry =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.body === 'string'
    );
    if (valid.length === 0) return activeSeeds;
    const seedMap = new Map(DEFAULT_SEED_ENTRIES.map((s) => [s.id, s]));
    const hydratedValid = valid.map((item) => {
      const seedDef = seedMap.get(item.id);
      if (seedDef?.images && (!item.images || item.images.length === 0)) {
        return { ...item, images: seedDef.images };
      }
      return item;
    });
    const existingIds = new Set(hydratedValid.map((e) => e.id));
    const newlyAddedSeeds = activeSeeds.filter((s) => !existingIds.has(s.id));
    return newlyAddedSeeds.length > 0 ? [...newlyAddedSeeds, ...hydratedValid] : hydratedValid;
  } catch {
    return activeSeeds;
  }
}

export const ProjectJournalLogicSection: React.FC = () => {
  const [entries, setEntries] = useState<ProjectJournalEntry[]>(() => loadJournalEntries());
  const [filterCat, setFilterCat] = useState<JournalCategory | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [newCategory, setNewCategory] = useState<JournalCategory>('Pomysł / Brudnopis');
  const [newTitle, setNewTitle] = useState<string>('');
  const [newBody, setNewBody] = useState<string>('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState<JournalCategory>('Pomysł / Brudnopis');
  const [editTitle, setEditTitle] = useState<string>('');
  const [editBody, setEditBody] = useState<string>('');
  const [copiedMd, setCopiedMd] = useState<boolean>(false);
  const [previewImage, setPreviewImage] = useState<JournalImageAttachment | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PROJECT_JOURNAL, JSON.stringify(entries));
    } catch {
      // Ignorujemy błąd zapisu w trybie prywatnym
    }
  }, [entries]);

  useEffect(() => {
    return subscribeRemoteWorkspacePatch((detail) => {
      if (
        detail.clear ||
        (detail.patch &&
          (STORAGE_KEY_PROJECT_JOURNAL in detail.patch ||
            STORAGE_KEY_PROJECT_JOURNAL_DELETED_SEEDS in detail.patch))
      ) {
        setEntries(loadJournalEntries());
      }
    });
  }, []);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filterCat !== 'ALL' && entry.category !== filterCat) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.body.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        entry.dateLabel.toLowerCase().includes(q)
      );
    });
  }, [entries, filterCat, searchQuery]);

  const handleAddEntry = () => {
    if (!newTitle.trim() || !newBody.trim()) return;
    const created: ProjectJournalEntry = {
      id: `note-${Date.now()}`,
      dateLabel: formatTodayLabel(),
      category: newCategory,
      title: newTitle.trim(),
      body: newBody.trim(),
    };
    setEntries((prev) => [created, ...prev]);
    setNewTitle('');
    setNewBody('');
    setIsAdding(false);
  };

  const handleStartEdit = (entry: ProjectJournalEntry) => {
    setEditingId(entry.id);
    setEditCategory(entry.category);
    setEditTitle(entry.title);
    setEditBody(entry.body);
  };

  const handleSaveEdit = () => {
    if (!editingId || !editTitle.trim() || !editBody.trim()) return;
    setEntries((prev) =>
      prev.map((item) =>
        item.id === editingId
          ? {
              ...item,
              category: editCategory,
              title: editTitle.trim(),
              body: editBody.trim(),
            }
          : item
      )
    );
    setEditingId(null);
  };

  const handleDeleteEntry = (id: string) => {
    if (DEFAULT_SEED_IDS.has(id)) {
      const deleted = loadDeletedSeedIds();
      deleted.add(id);
      saveDeletedSeedIds(deleted);
    }
    setEntries((prev) => prev.filter((item) => item.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const handleRestoreSeeds = () => {
    saveDeletedSeedIds(new Set());
    setEntries((prev) => {
      const existingIds = new Set(prev.map((e) => e.id));
      const missing = DEFAULT_SEED_ENTRIES.filter((s) => !existingIds.has(s.id));
      return missing.length > 0 ? [...missing, ...prev] : prev;
    });
  };

  const buildMarkdownExport = () => {
    const lines = [
      '# Dziennik i Brudnopis Projektu — Model Astrologiczny',
      `Wygenerowano: ${formatTodayLabel()}`,
      '',
    ];
    for (const item of entries) {
      lines.push(`## [${item.dateLabel}] (${item.category}) ${item.title}`);
      lines.push('');
      lines.push(item.body);
      if (item.images && item.images.length > 0) {
        lines.push('');
        for (const img of item.images) {
          lines.push(`- Obraz (${img.src}): ${img.caption}`);
        }
      }
      lines.push('');
    }
    return lines.join('\n');
  };

  const handleCopyMarkdown = async () => {
    const md = buildMarkdownExport();
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      window.setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      // Brak dostępu do schowka
    }
  };

  const handleDownloadMarkdown = () => {
    const md = buildMarkdownExport();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dziennik-projektu.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl bg-slate-950 border border-amber-500/35 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-slate-100 m-0">
              Dziennik Odkryć, Decyzji i Brudnopis Roboczy
            </h2>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed m-0">
            Stała pamięć warsztatowa projektu dostępna zawsze w Głównej Bazie. Zapisuj tu nowe wnioski z rozmów,
            ustalenia kątowe, pomysły do zbadania i wyniki testów — wpisy zachowują się automatycznie i można je
            w każdej chwili wyeksportować do pliku tekstowego.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="journal-add-btn"
            onClick={() => setIsAdding((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nowy wpis</span>
          </button>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/50 text-sky-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copiedMd ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedMd ? 'Skopiowano' : 'Kopiuj MD'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-emerald-300" />
            <span>Pobierz .md</span>
          </button>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent(MODULES_MANAGER_OPEN_EVENT))}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-amber-500/20 border border-amber-500/40 text-amber-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            title="Otwórz okno zarządzania modułami i eksportu lekkich paczek"
          >
            <Blocks className="w-3.5 h-3.5" />
            <span>Moduły</span>
          </button>
        </div>
      </div>

      {isAdding && (
        <div
          data-testid="journal-add-form"
          className="p-4 rounded-xl bg-slate-900/95 border border-amber-400/50 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-200">Dodaj nowy wpis do Dziennika</span>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as JournalCategory)}
              className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            data-testid="journal-title-input"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Krótki tytuł wniosku lub pomysłu..."
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
          />

          <textarea
            data-testid="journal-body-input"
            rows={4}
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            placeholder="Opisz dokładnie wniosek, obserwację z symulacji albo wytyczną do kolejnej rozmowy..."
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400 leading-relaxed resize-y"
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="button"
              data-testid="journal-save-btn"
              onClick={handleAddEntry}
              disabled={!newTitle.trim() || !newBody.trim()}
              className="px-3.5 py-1.5 rounded-lg bg-amber-500/25 hover:bg-amber-500/35 disabled:opacity-40 border border-amber-400/70 text-amber-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Zapisz wpis</span>
            </button>
          </div>
        </div>
      )}

      {/* Filtry i wyszukiwarka */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setFilterCat('ALL')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
              filterCat === 'ALL'
                ? 'bg-sky-500/25 text-sky-200 border-sky-400/70'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            Wszystkie ({entries.length})
          </button>
          {CATEGORIES.map((cat) => {
            const count = entries.filter((e) => e.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                  filterCat === cat
                    ? CATEGORY_BADGE_STYLE[cat]
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Szukaj w notatkach..."
              className="pl-8 pr-3 py-1 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-400 w-44 sm:w-56"
            />
          </div>
          <button
            type="button"
            onClick={handleRestoreSeeds}
            title="Przywróć brakujące wpisy bazowe (bez usuwania Twoich własnych notatek)"
            className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Lista wpisów */}
      <div className="space-y-3" data-testid="journal-entries-list">
        {filteredEntries.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-950/70 border border-slate-800 text-center text-xs text-slate-400">
            Brak wpisów spełniających wybrane kryteria.
          </div>
        ) : (
          filteredEntries.map((entry) => {
            const isEditing = editingId === entry.id;
            return (
              <div
                key={entry.id}
                className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-colors space-y-2.5"
              >
                {isEditing ? (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as JournalCategory)}
                        className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs cursor-pointer flex items-center gap-1"
                        >
                          <X className="w-3 h-3" />
                          <span>Anuluj</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveEdit}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 text-xs font-semibold cursor-pointer flex items-center gap-1"
                        >
                          <Save className="w-3 h-3" />
                          <span>Zapisz</span>
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                    <textarea
                      rows={4}
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 leading-relaxed resize-y"
                    />
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${CATEGORY_BADGE_STYLE[entry.category]}`}
                        >
                          <Tag className="w-2.5 h-2.5" />
                          <span>{entry.category}</span>
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {entry.dateLabel}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(entry)}
                          title="Edytuj wpis"
                          className="p-1 rounded-md text-slate-400 hover:text-sky-300 hover:bg-slate-900 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry.id)}
                          title="Usuń wpis"
                          className="p-1 rounded-md text-slate-400 hover:text-rose-300 hover:bg-slate-900 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-sm font-bold text-slate-100 m-0">{entry.title}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line m-0">
                      {entry.body}
                    </p>
                    {entry.images && entry.images.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                        {entry.images.map((img) => (
                          <figure
                            key={img.src}
                            className="m-0 rounded-lg overflow-hidden border border-slate-800 bg-slate-900/70 flex flex-col"
                          >
                            <button
                              type="button"
                              onClick={() => setPreviewImage(img)}
                              title="Kliknij, aby powiększyć zrzut ekranu"
                              className="block w-full bg-black cursor-zoom-in p-0 border-0 overflow-hidden group"
                            >
                              <img
                                src={img.src}
                                alt={img.caption}
                                loading="lazy"
                                className="w-full h-48 sm:h-56 object-contain bg-black group-hover:scale-[1.02] transition-transform"
                              />
                            </button>
                            <figcaption className="px-3 py-2 text-[11px] text-slate-300 leading-snug border-t border-slate-800">
                              {img.caption}
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })
        )}
      </div>

      {previewImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-6xl w-full max-h-[92vh] rounded-xl bg-slate-950 border border-slate-700 overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-200 font-semibold leading-snug">
                {previewImage.caption}
              </span>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Zamknij</span>
              </button>
            </div>
            <div className="p-2 bg-black overflow-auto flex items-center justify-center">
              <img
                src={previewImage.src}
                alt={previewImage.caption}
                className="max-w-full max-h-[80vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
