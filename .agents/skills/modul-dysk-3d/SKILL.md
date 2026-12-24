---
name: modul-dysk-3d
description: Praca nad główną sceną Dysku 3D, trzema bryłami osi (Torus Rogowy Ascendentu, Wrzeciono Werteksu, Hiperbola Wheelera Górowania i Dołowania), planetami, orbitami i optyką na dysku. Użyj, gdy użytkownik prosi o zmiany w Dysku 3D lub jego osiach.
---

# Praca nad Głównym Dyskiem 3D

## Jakie pliki czytać (tylko potrzebne)
- **Kontener i panele:** `src/komponenty/PrzestrzennyDysk3D.tsx`, `src/scena3d/dysk3d/PaneleNakladekDysku3D.tsx`
- **Układ klatki i kamera 2:** `src/scena3d/dysk3d/obliczKlatkeDysku3D.ts`, `src/scena3d/dysk3d/wspolneDysku3D.ts`, `src/scena3d/dysk3d/pomocnikiTrzyD.ts`
- **Bryły 3D (w podkatalogu `src/scena3d/dysk3d/bryly/`):**
  - Stałe i promienie hiperboli: `staleBryl.ts`
  - Torus wrzecionowy Werteksu: `torusWrzecionowyWerteksu.ts`
  - Potrójna i prostopadła hiperboloida Wheelera: `hiperbolaWheelera.ts`
  - Żółty torus Serca Ziemi: `torusZwrotnikowySercaZiemi.ts`
  - Orkiestrator brył: `src/scena3d/dysk3d/budujTorusyRogowe.ts`
- **Osie i 12 domów (w podkatalogu `src/scena3d/dysk3d/osie/`):**
  - Torus rogowy Ascendentu: `osRogowaAscendentu.ts`
  - Czerwone okręgi wrzeciona Werteksu: `osWrzecionaWerteksu.ts`
  - Hiperbola i kołnierze Górowania i Dołowania: `osHiperboliGorowania.ts`
  - Przeguby i znaki Wheelera: `pomocnikiOsi.ts`
  - Montaż osi i domów: `src/scena3d/dysk3d/prostopadleOsieTrzechBryl.ts`
- **Tarcze Zodiaku, Planety i Optyka:** `budujZodiakIDomy.ts`, `budujPasGwiazdozbiorowZodiaku.ts`, `budujPlanetyIOrbity.ts`, `budujOptykeSwiatlaDysku.ts`, `budujFortuneIWlasneCieciwy.ts`, `budujStozkiZacmienNasa.ts`

## Czego nie czytać rutynowo
- Nie czytaj katalogów `src/dane/`, `src/moduly/`, pliku `src/narzedzia/tekstyDokumentacji.ts` ani `src/komponenty/WidokLogikiPrzyczynowej.tsx`.

## Utrwalone ustalenia geometryczne
- Promień dysku wynosi 8,50 jednostki sceny, Równik leży na promieniu 4,25 jednostki.
- **Oś Wschodu i Zachodu:** para czystych okręgów tworzących Torus Rogowy stycznych w Biegunie — nie dodawać ukośnych pętli przekrojowych.
- **Oś Werteksu i Antywerteksu:** dwa pełne czerwone okręgi tworzące torus wrzecionowy przecinające się w równikowym wrzecionie i sięgające zewnętrznego koła — nie przywracać wycofanych dodatkowych pętli biegunowych.
- Po zakończeniu zmian sprawdź wszystkie ścieżki pobierania i eksporty; na lokalnym serwerze `Uruchom_Model_Astrologiczny.bat` przebuduje pakiet przy ponownym uruchomieniu.
