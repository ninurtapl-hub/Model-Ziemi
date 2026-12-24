# Moduł: Pola Magnetyczne i Wiry (`pola-magnetyczne`)

Niezależny dział opcjonalny aplikacji **Model Ziemi**, dostępny z górnego paska pod nazwą **Pola Magnetyczne** oraz w oknie zarządzania modułami jako kafelek **Magnetyzm**.

## Zawartość modułu (7 pracowni + Dziennik)

- **Soczewka** (`PracowniaSoczewki.tsx`, `PlotnoSoczewki.tsx`, `fizykaSoczewki.ts`, `rendererSoczewki.ts`) — symulator soczewki ferrofluidowej z podświetleniem pierścieniowym, pochylanym obserwatorem, nakładką inwersji Möbiusa, układami magnesów i mapą natężenia.
- **Orbitale 3D** (`PracowniaOrbitali3D.tsx`, `orbitaleMagnetyczne3D.ts`, `toroidalnyHopfion3D.ts`) — wizualizacja izopowierzchni, orbitali magnetycznych i struktur toroidalnych w przestrzeni 3D.
- **Wiry Biegunowe 3D** (`PracowniaWirowBiegunowych.tsx`, `wiryBiegunowe3D.ts`) — badanie wirów przybiegunowych i powierzchni neutralnej wewnątrz komory 3D.
- **Ława Laserowa** (`PracowniaLawyLaserowej.tsx`, `fizykaLawyLaserowej.ts`) — optyka wiązki laserowej w polu magnesów i cewki Helmholtza, krążki Airy’ego, rzeźba natężenia 3D i wzorce bez pola.
- **Pryzmat i Kaustyki** (`PracowniaPryzmatuIKaustyk.tsx`, `fizykaPryzmatuIKaustyk.ts`) — dyspersja w pryzmacie i krysztale lodu, wklęsły kanał piany Plateau, otwarty bilard w pręciku szklanym oraz soczewka pseudosferyczna z Pierścieniem Halo.
- **Szkło Prążkowane** (`PracowniaSzklaPrazkowanego.tsx`, `fizykaSzklaPrazkowanego.ts`) — analiza ugięcia i prążków świetlnych na szybie o strukturze żeberkowej.
- **Matryca Podstawowa** (`PlotnoMatrycy2D.tsx`, `poleMagnetyczne2D.ts`) — lekki podgląd linii sił i układu wektorów 2D.
- **Dziennik** (`OknoDziennikaMagnetyka.tsx`) — notatki laboratoryjne i wyniki obserwacji badawczych.

## Granice i zasady czystości

- Moduł nie pobiera plików z żadnego innego działu opcjonalnego w `src/moduly/`.
- Eksport kodu źródłowego odbywa się wyłącznie po stronie serwera przez okno **Moduły -> Magnetyzm -> ZIP / TXT** (bez osadzania surowych kopii plików w kodzie przeglądarki).
- Ustawienia pracowni są zapisywane w pamięci przeglądarki przez `zapisStanuWarsztatu.ts`.
