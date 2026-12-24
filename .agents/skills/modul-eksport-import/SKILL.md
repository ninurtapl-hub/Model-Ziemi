---
name: modul-eksport-import
description: Eksportowanie lekkich samodzielnych paczek archiwalnych lub tekstowych dla Głównej Bazy albo jednego wybranego modułu oraz bezpieczne wgrywanie gotowych modułów z powrotem do pełnej aplikacji.
---

# Eksport i Import Modułów (Paczki Robocze)

## Z interfejsu aplikacji (bez terminala)
1. Kliknij bursztynową ikonę **Moduły** na końcu górnego paska aplikacji.
2. Na górnym pasku okna znajdziesz szybkie układy (`Baza`, `3D`, `Wszystkie`), przełącznik podglądu telefonu (`Telefon`) oraz przycisk **Wgraj** (import paczki z aktualizacją wyłącznie wybranego modułu w `src/moduly/<nazwa>/`).
3. Na pasku **Baza** i na każdym z sześciu kafelków masz szybkie przyciski pobierania archiwum roboczego oraz zwięzłego pliku tekstowego z kotwicami wyszukiwania.
4. Na dolnym pasku **Kod** pobierzesz paczki pod głębokie badania, pełny kod w częściach oraz pojedynczy plik zbiorczy.

## Z linii poleceń (opcjonalnie)
- Eksport: `npm run module:export -- <tylko-baza|kosmogramy|globus-3d|analiza|promienie-sloneczne|studio-torusow|model-nasa> [sciezka.zip]`
- Import: `npm run module:import -- <sciezka.zip>`
- Kontrola granic: `npm run check:boundaries`
