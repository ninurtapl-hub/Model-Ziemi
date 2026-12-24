# Model Ziemi — Aplikacja Badawcza i Kosmogram

Interaktywna aplikacja do badania geometrii wklęsłego dysku Ziemi, kosmogramu płaskiego i przestrzennego, optyki promieni słonecznych, układów toroidalnych oraz zaćmień Słońca i Księżyca.

## Uruchomienie lokalne

1. Najprostszy sposób w systemie Windows: uruchom plik `Uruchom_Model_Astrologiczny.bat` z katalogu nadrzędnego. Skrypt automatycznie uruchomi serwer lokalny, przebuduje pakiet produkcyjny po zmianach w kodzie i otworzy aplikację pod adresem `http://localhost:3000`.
2. Uruchomienie ręczne z katalogu `MODEL-ASTROLOGICZNY`:
   - instalacja zależności: `npm install`
   - uruchomienie serwera: `npm run dev`
   - sprawdzenie granic modułów i typów: `npm run lint`
   - ręczne zbudowanie wersji produkcyjnej: `npm run build`

## Układ katalogów projektu

- `src/glowny.tsx`, `src/Aplikacja.tsx`, `src/AplikacjaKosmogramu.tsx` — punkt startowy i główna powłoka aplikacji ze wspólnym zegarem.
- `src/komponenty/` — widoki Głównej Bazy (Kosmogram 2D, Przestrzenny Dysk 3D, górny pasek zakładek, zegar słoneczny, okno modułów oraz dział Logika z Dziennikiem Projektu).
- `src/scena3d/` — silniki budujące scenę przestrzenną Dysku 3D, trzy bryły osiowe, osie domów, planety, pas gwiazdozbiorów i optykę światła.
- `src/astronomia/` i `src/dane/` — silnik efemeryd i statyczne katalogi zaćmień oraz gwiazd.
- `src/narzedzia/` i `src/typy/` — obliczenia geometrii, optyki, preferencje autostartu i synchronizacja przestrzeni roboczej.
- `src/moduly/` — siedem niezależnych działów opcjonalnych (`kosmogramy`, `globus-3d`, `analiza`, `promienie-sloneczne`, `studio-torusow`, `pola-magnetyczne`, `model-nasa`).
- `skrypty/` — narzędzia eksportu, importu i kontroli granic modułów.
- `AGENTS.md` oraz `.agents/skills/` — główne instrukcje badawcze i przewodniki robocze dla modeli w środowisku Antigravity.
