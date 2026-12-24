---
name: modul-promienie-3d
description: Praca nad modułem Promienie Słoneczne i Cień, w tym symulatorem promieni 3D z silnikiem Jacobiego oraz pracowniami ośmiu słupów, analemmy i Antarktydy.
---

# Praca nad modułem Promienie Słoneczne i Cień

## Zakres plików modułu
Wszystkie pliki tego działu leżą w `src/moduly/promienie-sloneczne/`:
- `wejscie.tsx` — punkt wejścia ładowany przez ładowarkę modułów
- `WidokDoswiadczenCienia.tsx` — główny przełącznik podzakładek pracowni
- `pracownie/SymulatorOptykiPromieni3D.tsx` — trójwymiarowy symulator promieni i kopuły horyzontu
- `pracownie/zodiakITorusyPromieni.ts` — tarcze zodiaku i torusy w symulatorze promieni
- `pracownie/PracowniaOsmiuSlupowTorusa.tsx` (pracownia ośmiu słupów), `pracownie/PracowniaAnalemmyObelisku.tsx`, `pracownie/PracowniaFalowoduAntarktydy.tsx`
- `silnikPromieniJacobiego.ts`, `obliczeniaDoswiadczenCienia.ts`

## Zasady
- Jasne gwiazdy pobieraj wyłącznie z `src/dane/jasneGwiazdy.ts` (nigdy z `src/moduly/kosmogramy/`).
- Nie pobieraj żadnych plików z pozostałych pięciu folderów w `src/moduly/`.
