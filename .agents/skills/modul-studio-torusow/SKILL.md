---
name: modul-studio-torusow
description: Praca nad modułem Studio Torusów: Podwójny Torus w złotej proporcji, edytor przekroju 2D, Układ Dwubiegunowy, Torusy Strefowe (sześć komórek wiatrów) oraz Wrzeciono Trójdzielne 3D.
---

# Praca nad modułem Studio Torusów

## Zakres plików modułu
Wszystkie widoki tego działu znajdują się w `src/moduly/studio-torusow/`:
- `wejscie.tsx`, `SymulatorToroidalny.tsx` — powłoka i przełącznik widoków zakładki Torus
- `WidokStudiaPodwojnegoTorusa.tsx`, `EdytorPrzekrojuPodwojnegoTorusa2D.tsx`, `ScenaPodwojnegoTorusa3D.tsx`, `modelPodwojnegoTorusa.ts`
- `WidokDwubiegunowegoTorusaRogowego.tsx`, `WidokWrzecionaTrojdzielnego3D.tsx`, `modelTorusowStrefowych.ts`

## Pliki współdzielone z Bazą (nie duplikować)
- `src/narzedzia/stalePrzekrojuZlotegoPodzialu.ts`
- `src/narzedzia/geometriaWrzecionaTrojdzielnego.ts`
- `src/narzedzia/odwzorowanieTrojdzielneKerra.ts`

## Zasady
- Nie pobieraj niczego z innych folderów w `src/moduly/`.
