---
name: modul-logika-dziennik
description: Praca nad działem Logika, Dziennikiem Projektu oraz wytycznymi i opisami. Użyj, gdy użytkownik chce zapisać wnioski, dodać notatkę do Dziennika lub zaktualizować sekcję w zakładce Logika.
---

# Praca nad Logiką i Dziennikiem

## Główne pliki
- `src/komponenty/SekcjaDziennikaProjektu.tsx` — interaktywny Dziennik i Brudnopis (klucz pamięci `kosmogram_project_journal_v1`, eksport do tekstu)
- `src/komponenty/WidokLogikiPrzyczynowej.tsx` — główny kontener zakładek działu Logika
- `src/narzedzia/tekstyDokumentacji.ts` — baza wytycznych i schematów wektorowych (otwieraj tylko przy edycji wytycznych)
- Podsekcje tematyczne w `src/komponenty/`: `WidokWymiarowGeometrii.tsx`, `SekcjaLogikiBazyEfemeryd.tsx`, `SekcjaLogikiZacmienNasaILat.tsx`, `SekcjaLogikiSwiatlaIOsrodkow.tsx`, `SekcjaLogikiWrzecionaTrojdzielnego.tsx`, `SekcjaLogikiFalRzekIWiatrow.tsx`

## Zasady
- Dział Logika wraz z Dziennikiem jest zawsze częścią Głównej Bazy.
- Przy dodawaniu nowych wpisów bazowych do listy początkowej w `SekcjaDziennikaProjektu.tsx` używaj nowych, niepowtarzalnych identyfikatorów, aby nie kolidowały z istniejącymi wpisami ani notatkami użytkownika.
- Nigdy nie usuwaj ani nie skracaj merytorycznych opracowań z sekcji działu Logika.
