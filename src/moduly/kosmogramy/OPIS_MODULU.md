# Dział: Kosmogramy i Astrolabium (`src/moduly/kosmogramy/`)

Pracownia łączenia punktów na tarczy kosmogramu, widoki porównawcze tarcz oraz przestrzenne Astrolabium z tympanem i pająkiem gwiazd.

## Pliki w dziale

- `wejscie.tsx` — punkt wejścia dla trybów `Łączenie` i `Astrolabium`.
- `PanelLaczeniaPunktow.tsx` — panel kreatora własnych cięciw, oczek przecięć i osi symetrii.
- `WidokAstrolabium3D.tsx` — przestrzenny widok Astrolabium.
- `geometriaAstrolabium.ts` — obliczenia rzutowe i siatka Astrolabium.

## Granice

Dział korzysta wyłącznie ze wspólnych narzędzi w `src/narzedzia/`, danych w `src/dane/` oraz typów w `src/typy/`. Nie pobiera plików z innych działów w `src/moduly/`.
