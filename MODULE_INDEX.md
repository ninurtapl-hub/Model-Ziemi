# Indeks Modułów — Model Ziemi

Krótka książka adresowa projektu. Otwieraj tylko pliki należące do działu, nad którym pracujesz.

## 1. Główna Baza (zawsze aktywna)
- **Powłoka i zegar wspólny:** `src/glowny.tsx`, `src/style.css`, `src/Aplikacja.tsx`, `src/AplikacjaKosmogramu.tsx`, `src/komponenty/GornyPasekNawigacji.tsx`, `src/komponenty/SterowanieCzasemIMiejscem.tsx`, `src/komponenty/CyfrowyZegarSloneczny.tsx`, `src/komponenty/OknoZarzadzaniaModulami.tsx`, `src/narzedzia/preferencjeAutostartu.ts`, `src/narzedzia/synchronizacjaPrzestrzeni.ts`
- **Silnik astronomiczny i astrologia:** `src/narzedzia/rachubaKosmogramu.ts`, `src/typy/astrologia.ts`, `src/astronomia/` (`efemerydy.ts`, `jadroDe440.ts`, `silnikEfemeryd.ts`, `silnikZacmienSlonca.ts`, `silnikZacmienKsiezyca.ts`, `cyklKsiezycowyMeeusa.ts`)
- **Pojedynczy Kosmogram 2D:** `src/komponenty/KoloKosmogramu.tsx`, `src/komponenty/ZakladkaZacmienKosmogramu.tsx`, `src/komponenty/ZnakAstrologiczny.tsx`
- **Główny Dysk 3D:**
  - Kontener i panele: `src/komponenty/PrzestrzennyDysk3D.tsx`, `src/komponenty/SzufladaBadawczaNieba.tsx`, `src/komponenty/MobilnyDolnyLewyDok.tsx`, `src/scena3d/dysk3d/PaneleNakladekDysku3D.tsx`
  - Ramka i pomocniki: `src/scena3d/dysk3d/wspolneDysku3D.ts`, `src/scena3d/dysk3d/obliczKlatkeDysku3D.ts`, `src/scena3d/dysk3d/pomocnikiTrzyD.ts`
  - Bryły 3D (`src/scena3d/dysk3d/bryly/`): `budujTorusyRogowe.ts` korzystający ze `staleBryl.ts`, `torusWrzecionowyWerteksu.ts`, `hiperbolaWheelera.ts`, `torusZwrotnikowySercaZiemi.ts`
  - Osie i domy 3D (`src/scena3d/dysk3d/osie/`): `prostopadleOsieTrzechBryl.ts` korzystający z `osRogowaAscendentu.ts`, `osWrzecionaWerteksu.ts`, `osHiperboliGorowania.ts`, `pomocnikiOsi.ts`
  - Pozostałe budownicze sceny: `budujZodiakIDomy.ts`, `budujPasGwiazdozbiorowZodiaku.ts`, `budujPlanetyIOrbity.ts`, `budujOptykeSwiatlaDysku.ts`, `budujFortuneIWlasneCieciwy.ts`, `budujStozkiZacmienNasa.ts`
  - Silniki fizyki i geometrii w `src/narzedzia/`: `wysokosciLeja.ts`, `stalePrzekrojuZlotegoPodzialu.ts`, `odwzorowanieTrojdzielneKerra.ts`, `geometriaWrzecionaTrojdzielnego.ts`, `sledzeniePromieniToroidalnych.ts`, `optykaHoryzontuDysku.ts`, `optykaZacmienDysku.ts`, `dokladnyCienZacmieniaNaDysku.ts`, `silnikFalPoddyskowych.ts`, `profilAtmosfery.ts`, `teksturaDyskuZiemi.ts`, `slownikModelu.ts`
- **Logika i Dziennik:** `src/komponenty/WidokLogikiPrzyczynowej.tsx`, `src/komponenty/SekcjaDziennikaProjektu.tsx`, `src/komponenty/WidokWymiarowGeometrii.tsx`, `src/komponenty/SekcjaLogikiBazyEfemeryd.tsx`, `src/komponenty/SekcjaLogikiZacmienNasaILat.tsx`, `src/komponenty/SekcjaLogikiWrzecionaTrojdzielnego.tsx`, `src/komponenty/SekcjaLogikiFalRzekIWiatrow.tsx`, `src/narzedzia/tekstyDokumentacji.ts`

## 2. Statyczne katalogi danych (`src/dane/` — nie czytać rutynowo)
- `src/dane/katalogZacmienSlonca1901_2100.ts`
- `src/dane/katalogZacmienKsiezyca1901_2100.ts`
- `src/dane/daneOrientacjiZiemiIGwiazd.ts`
- `src/dane/pomiaryDeltaT.ts`
- `src/dane/katalogGwiazdozbiorowZodiaku.ts`
- `src/dane/jasneGwiazdy.ts`

## 3. Siedem Dużych Działów Opcjonalnych (`src/moduly/`)
Rejestr i leniwe ładowanie: `src/moduly/manifestModulow.ts`, `src/moduly/ladowarkaModulow.tsx`. Każdy dział uruchamia się przez własny plik `wejscie.tsx`.
- **Kosmogramy** (`src/moduly/kosmogramy/`, zakładki: `Łączenie`, `Tarcze ×2`, `Tarcze ×4`, `Astrolabium`) — pracownia łączenia punktów, wielokrotne tarcze porównawcze i trójwymiarowe Astrolabium.
- **Globus 3D** (`src/moduly/globus-3d/`, zakładka: `2D + Glob 3D`) — klasyczny Globus 3D i sfera niebieska z dwunastoma domami.
- **Analizy i Projekt Człowieka** (`src/moduly/analiza/`, zakładki: `Analiza`, `Siatka i Pozycje`) — odczyty i numerologia, siatka aspektów, lista pozycji planet, żywioły i jakości oraz Projekt Człowieka.
- **Promienie Słoneczne i Cień** (`src/moduly/promienie-sloneczne/`, zakładka: `Promienie Słoneczne i Cień`) — trójwymiarowy symulator promieni Jacobiego oraz pracownie ośmiu słupów, analemmy i Antarktydy.
- **Studio Torusów** (`src/moduly/studio-torusow/`, zakładka: `Torus`) — współosiowe torusy dysku, studio podwójnego torusa w złotej proporcji, widok dwubiegunowy i wrzeciono trójdzielne.
- **Pola Magnetyczne i Wiry** (`src/moduly/pola-magnetyczne/`, zakładka: `Pola Magnetyczne`) — soczewka z zawiesiną magnetyczną, przestrzenne orbitale i hopfiony, wiry biegunowe w klatce pomiarowej, ława laserowa, szkło prążkowane oraz matryca izolinii.
- **Model NASA** (`src/moduly/model-nasa/`, zakładka: `Model NASA`) — symulator zaćmień Słońca i Księżyca 3D, pełna obwiednia pojedynczego zaćmienia na globie (`obwiedniaZacmieniaNaGlobie.ts`), widok Księżyca z pozycji obserwatora, pełny Układ Słoneczny z 31 obiektami i dwoma pasami planetoid (`planetyIPasyUkladuSlonecznego.ts`), programy cieniowania oraz okno dokumentacji.

## 4. Narzędzia paczek i strażnik granic (`skrypty/`)
- `skrypty/sprawdz-granice-modulow.mjs` — kontrola szczelności granic między modułami
- `skrypty/eksportuj-modul.mjs` — eksport lekkiej paczki dla Głównej Bazy lub wybranego działu
- `skrypty/importuj-modul.mjs` — bezpieczne wgrywanie poprawionego modułu
- `skrypty/normalizuj-date-przestrzeni.mjs` — ustawienie domyślnej daty startowej w stanie przestrzeni roboczej
- `skrypty/narzedziaZip.mjs` — obsługa archiwów roboczych
