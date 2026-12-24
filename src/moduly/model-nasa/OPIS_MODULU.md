# Moduł Model NASA (`src/moduly/model-nasa/`)

Moduł opcjonalny obsługujący zakładkę `Model NASA` — porównawczy symulator zaćmień Słońca i Księżyca, rzeczywistej trajektorii Księżyca z wielomianów Czebyszewa, widoku z obserwatora na Księżyc oraz pełnego Układu Słonecznego (31 obiektów fizycznych i dwa pasy planetoid).

## Pliki w module
- `wejscie.tsx` — punkt wejścia ładowany leniwie przez `ladowarkaModulow.tsx`.
- `SymulatorZacmienNasa.tsx` — panel sterowania, wspólny zegar, katalogi zaćmień Słońca i Księżyca (1901–2100), przełącznik czystej geometrii kontra pięć łat katalogowych oraz przeliczanie pełnej obwiedni zaćmienia.
- `ScenaUkladuSlonecznego.tsx` — główna scena 3D z pięcioma kamerami (Glob i Zaćmienie Słońca, Księżyc i Zaćmienie Księżyca z pustą tuleją refrakcyjną, czarnym rdzeniem, stożkiem przecięcia oraz porównawczym pierścieniem czystego cienia Ziemi 0 km obok aktywnej łaty katalogowej z `optykaTuleiZacmienia.ts`, Układ Ziemia–Księżyc z trajektorią DE440 i tarczą Zodiaku zsynchronizowaną z kosmogramem: Słońce, Księżyc, Średnia Lilith z Seleną w opozycji 180°, Prawdziwa Lilith, węzły oraz czerwone symbole retrogradacji `℞`, Układ Słoneczny z 31 obiektami i pasami planetoid, Widok z Obserwatora na Księżyc ze światłem popielatym i lokalnym horyzontem).
- `obwiedniaZacmieniaNaGlobie.ts` — obliczenia pełnej mapy przebiegu pojedynczego zaćmienia Słońca na obracającej się elipsoidzie Ziemi bezpośrednio z geometrii stożków cienia i półcienia (granica 0%, izolinie 20%–80%, pas centralny z owalami co 30 minut, linie godzin maksimum UTC oraz pętle wschodu i zachodu Słońca).
- `planetyIPasyUkladuSlonecznego.ts` — pełny katalog 31 obiektów z lokalnych baz binarnych `de440_1900_2100.bin` i `small_bodies_1900_2100.bin` (Słońce, 8 planet, Księżyc, 12 planet karłowatych i obiektów za Neptunem, 4 planetoidy pasa głównego, 4 centaury oraz 99942 Apophis), siatka płaszczyzny ekliptyki w jednostkach astronomicznych oraz przestrzenny Pas Główny Planetoid i Pas Kuipera.
- `OknoDokumentacjiNasa.tsx` — opis założeń modelu porównawczego oraz zestawienie czystej geometrii trzech brył z korektami katalogowymi.
- `programyCieniowania/cieniowanieAtmosfery.ts` — wielowarstwowy program cieniujący pełnej atmosfery Ziemi w skali 1:1 (0–115 km: troposfera, stratosfera z warstwą ozonową, mezosfera oraz cienka poświata górna przy linii Kármána) z tłumieniem w cieniu Księżyca.
- `programyCieniowania/cieniowanieZacmieniaZiemi.ts` — cieniowanie globu Ziemi, chwilowego koła cienia i siatki współrzędnych.
