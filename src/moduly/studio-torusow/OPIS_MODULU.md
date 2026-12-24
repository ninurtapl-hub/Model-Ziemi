# Moduł Studio Torusów (`studio-torusow`)

Samodzielny dział opcjonalny w `src/moduly/studio-torusow/`, obsługujący zakładkę `Torus`.

## Zawartość modułu
- `wejscie.tsx` — punkt wejścia ładowany leniwie przez `src/moduly/ladowarkaModulow.tsx`.
- `SymulatorToroidalny.tsx` — główny widok symulatora toroidalnego z przełącznikiem widoków i strefowymi komórkami cyrkulacji.
- `WidokStudiaPodwojnegoTorusa.tsx` — studio Podwójnego Torusa w złotej proporcji z podglądem przestrzennym i edytorem przekroju.
- `EdytorPrzekrojuPodwojnegoTorusa2D.tsx` — interaktywny edytor przekroju okręgów i hiperboloidy.
- `ScenaPodwojnegoTorusa3D.tsx` — scena przestrzenna 3D oraz przekrój płaszczyzny zerowej.
- `WidokDwubiegunowegoTorusaRogowego.tsx` — widok Układu Dwubiegunowego z połączonymi torusami rogowymi.
- `WidokWrzecionaTrojdzielnego3D.tsx` — przestrzenny widok Wrzeciona Trójdzielnego 3D.
- `WidokDwochMisIKorby3D.tsx` — przestrzenny silnik dwóch wklęsłych mis Ziemi na wale korbowym wokół Serca Ziemi, z trzema bryłami osi i przekładnią trójki z czwórką.
- `WidokStojanaZOsiS.tsx` — dwupanelowy ruchomy schemat bujającego się w trzydziestu sześciu stopniach układu z Krzyżem Przecięcia Hiperboli (Punktem Odbicia) w centrum, Pulsarem (Sercem Ziemi) zawieszonym nad krzyżem, równymi kołami Torusów Ascendentu od biegunów do krawędzi misek, pełnymi równymi kołami Torusa Wrzeciona Werteksu o wysokim szpicu oraz stożkową spiralą Słońca wspinającą się w górę i schodzącą w dół.
- `modelPodwojnegoTorusa.ts` oraz `modelTorusowStrefowych.ts` — obliczenia geometrii podwójnego torusa oraz sześciu komórek cyrkulacji wiatrów.

## Granice zależności
- Moduł korzysta wyłącznie ze wspólnych zasobów Głównej Bazy (`src/narzedzia/`, `src/astronomia/`, `src/scena3d/`, `src/komponenty/`, `src/typy/`).
- Moduł nie pobiera plików z żadnego innego katalogu w `src/moduly/`.
