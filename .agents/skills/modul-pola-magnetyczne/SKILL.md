---
name: modul-pola-magnetyczne
description: Praca nad modułem Pola Magnetyczne i Wiry: Soczewka Magnetyczna, Orbitale 3D i Hopfiony, Wiry Biegunowe 3D w klatce pomiarowej, Ława Laserowa, Pryzmat i Kaustyki, Szkło Prążkowane oraz Matryca Podstawowa.
---

# Praca nad modułem Pola Magnetyczne i Wiry

## Zakres plików modułu
Wszystkie pliki tego niezależnego działu znajdują się w `src/moduly/pola-magnetyczne/`:
- `wejscie.tsx`, `SymulatorPolMagnetycznych.tsx` — punkt wejścia, pasek siedmiu stanowisk, wspólny stół magnesów i wpięcie górnej nawigacji
- `zapisStanuWarsztatu.ts` — zapisywanie układów stołu w pamięci przeglądarki
- `OknoDziennikaMagnetyka.tsx` — okno Dziennika Magnetyka z kopiowaniem i eksportem notatek
- `fizykaSoczewki.ts`, `rendererSoczewki.ts`, `PlotnoSoczewki.tsx`, `PracowniaSoczewki.tsx` — silnik magnetostatyki brył 3D, optyka zawiesiny magnetycznej i stanowisko Soczewki Magnetycznej
- `orbitaleMagnetyczne3D.ts`, `toroidalnyHopfion3D.ts`, `PracowniaOrbitali3D.tsx` — przestrzenne orbitale, tomografia sondy Halla, wiry toroidalne i sploty Hopfiona
- `wiryBiegunowe3D.ts`, `PracowniaWirowBiegunowych.tsx` — przestrzenna klatka pomiarowa wirów biegunowych i dwuwir sprzężony
- `fizykaLawyLaserowej.ts`, `PracowniaLawyLaserowej.tsx` — stożki ugięcia Kellera, cewka Helmholtza 3D, ława optyczna lasera i próbki porównawcze
- `fizykaPryzmatuIKaustyk.ts`, `PracowniaPryzmatuIKaustyk.tsx` — pryzmat trójkątny i kryształ lodu, wklęsły kanał piany Plateau, otwarty bilard w pręciku szklanym oraz soczewka pseudosferyczna z Pierścieniem Halo
- `fizykaSzklaPrazkowanego.ts`, `PracowniaSzklaPrazkowanego.tsx` — prążkowane szkło, ruch paralaksy oka i przekrój załamania na prążku
- `poleMagnetyczne2D.ts`, `PlotnoMatrycy2D.tsx` — szeroka matryca płaska izolinii i igieł kompasowych

## Zasady
- Nie pobieraj niczego z pozostałych sześciu katalogów w `src/moduly/`.
- Jedyne powiązania z Główną Bazą to `TopWorkspaceNavBar` z `../../komponenty/GornyPasekNawigacji` oraz typ `WorkspaceTabId` z `../../narzedzia/preferencjeAutostartu`.
- Używaj wysokości kontenerowych (`100cqh`, `h-full`), aby wszystkie siedem pracowni mieściło się również w `Podglądzie telefonu`.
