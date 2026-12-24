import React from 'react';
import {
  AlertTriangle,
  Compass,
  Layers,
  Magnet,
  Moon,
  Snowflake,
  Sparkles,
} from 'lucide-react';
import { otworzEksperymentWPolachMagnetycznych } from '../narzedzia/nawigacjaWarsztatu';

export interface SekcjaLogikiKsiezyca200LatProps {
  onOpenEclipsePatches?: () => void;
  onOpenJournal?: () => void;
}

type RodzajStempla =
  | 'PODWAZA'
  | 'DO_ZBADANIA'
  | 'ZIELONO_ZOLTY'
  | 'ZEGAR_NEUTRALNY'
  | 'UWIARYGADNIA';

const STYL_STEMPLA: Record<
  RodzajStempla,
  {
    karta: string;
    naglowek: string;
    odznakaNumeru: string;
    obramowanie: string;
    etykieta: string;
    kolorEtykiety: string;
  }
> = {
  PODWAZA: {
    karta: 'p-3.5 rounded-xl bg-rose-950/25 border border-rose-500/45 space-y-2',
    naglowek: 'text-rose-200',
    odznakaNumeru: 'bg-rose-500/20 border-rose-400/55 text-rose-200',
    obramowanie: 'bg-rose-950/55 border-rose-500/65 text-rose-100',
    etykieta: '🔴 STEMPEL: PODWAŻA SPÓJNOŚĆ KONSENSUSU',
    kolorEtykiety: 'text-rose-300',
  },
  DO_ZBADANIA: {
    karta: 'p-3.5 rounded-xl bg-amber-950/25 border border-amber-500/45 space-y-2',
    naglowek: 'text-amber-200',
    odznakaNumeru: 'bg-amber-500/20 border-amber-400/55 text-amber-200',
    obramowanie: 'bg-amber-950/50 border-amber-500/65 text-amber-100',
    etykieta: '🟡 STEMPEL: DO GŁĘBSZEGO ZBADANIA',
    kolorEtykiety: 'text-amber-300',
  },
  ZIELONO_ZOLTY: {
    karta:
      'p-4 rounded-xl bg-gradient-to-r from-emerald-950/40 via-amber-950/35 to-slate-900/95 border-2 border-amber-400/70 space-y-2',
    naglowek: 'text-emerald-200',
    odznakaNumeru: 'bg-emerald-500/20 border-amber-400/70 text-emerald-200',
    obramowanie:
      'bg-gradient-to-r from-emerald-950/60 via-amber-950/55 to-slate-900 border border-emerald-400/65 text-amber-50',
    etykieta: '🟢🟡 STEMPEL: POMIAR LOKALNY DZIAŁA, ALE NIE PRZESĄDZA FUNDAMENTÓW — WAŻNA ZAGADKA',
    kolorEtykiety: 'text-emerald-300',
  },
  ZEGAR_NEUTRALNY: {
    karta: 'p-3.5 rounded-xl bg-slate-900/85 border border-slate-700/85 space-y-2',
    naglowek: 'text-slate-200',
    odznakaNumeru: 'bg-slate-800 border-slate-600/80 text-slate-200',
    obramowanie: 'bg-slate-950/85 border-slate-600/75 text-slate-200',
    etykieta: '⚪ STEMPEL: DOPASOWANY ZEGAR OBSERWOWANYCH CYKLI / LOKALNA OPTYKA LUB RZUT',
    kolorEtykiety: 'text-slate-300',
  },
  UWIARYGADNIA: {
    karta: 'p-3.5 rounded-xl bg-emerald-950/25 border border-emerald-500/45 space-y-2',
    naglowek: 'text-emerald-200',
    odznakaNumeru: 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200',
    obramowanie: 'bg-emerald-950/50 border-emerald-500/65 text-emerald-100',
    etykieta: '🟢 STEMPEL: UWIARYGADNIA OFICJALNY KONSENSUS',
    kolorEtykiety: 'text-emerald-300',
  },
};

const StempelPodPunktem: React.FC<{
  rodzaj: RodzajStempla;
  uzasadnienie: string;
}> = ({ rodzaj, uzasadnienie }) => {
  const s = STYL_STEMPLA[rodzaj];
  return (
    <div className={`mt-2.5 px-3 py-2 rounded-lg border text-xs leading-relaxed ${s.obramowanie}`}>
      <span className={`font-bold uppercase tracking-wide block sm:inline ${s.kolorEtykiety}`}>
        {s.etykieta}:
      </span>{' '}
      <span>{uzasadnienie}</span>
    </div>
  );
};

const KartaPunktuAudytu: React.FC<{
  numer: number;
  tytul: string;
  rodzaj: RodzajStempla;
  uzasadnienieStempla: string;
  children: React.ReactNode;
}> = ({ numer, tytul, rodzaj, uzasadnienieStempla, children }) => {
  const s = STYL_STEMPLA[rodzaj];
  return (
    <li className={s.karta}>
      <div className="space-y-1.5">
        <div className="flex items-start gap-2">
          <span
            className={`px-2 py-0.5 rounded-md border font-mono text-[11px] font-bold shrink-0 mt-0.5 ${s.odznakaNumeru}`}
          >
            {numer}.
          </span>
          <strong className={`${s.naglowek} leading-snug`}>{tytul}</strong>
        </div>
        <div className="text-slate-200/95 leading-relaxed">{children}</div>
      </div>
      <StempelPodPunktem rodzaj={rodzaj} uzasadnienie={uzasadnienieStempla} />
    </li>
  );
};

export const SekcjaLogikiKsiezyca200Lat: React.FC<SekcjaLogikiKsiezyca200LatProps> = ({
  onOpenEclipsePatches,
  onOpenJournal,
}) => {
  return (
    <div className="flex flex-col gap-5 text-slate-200">
      {/* NAGŁÓWEK OPRACOWANIA */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border border-indigo-500/45 shadow-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-indigo-300 text-xs font-bold uppercase tracking-wider">
            <Moon className="w-4 h-4 shrink-0 text-rose-400" />
            <span>
              Audyt Zaćmień Księżyca (1901–2100), Lodu Mezosfery, Magnetosfery oraz Drogi Księżyca
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onOpenEclipsePatches && (
              <button
                type="button"
                onClick={onOpenEclipsePatches}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-[11px] font-semibold cursor-pointer transition-colors"
              >
                Przejdź do: Zaćmienia, Atmosfera i 5 Łat
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                otworzEksperymentWPolachMagnetycznych({
                  podzakladka: 'soczewka',
                  trybOptycznySoczewki: 'darkfield_ring',
                  zrodloPowrotu: 'logika',
                  podzakladkaLogiki: 'ksiezyc-200lat-droga',
                })
              }
              className="px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/50 text-indigo-200 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Magnet className="w-3.5 h-3.5" />
              <span>Otwórz Soczewkę Magnetyczną w Polach Magnetycznych</span>
            </button>
          </div>
        </div>

        <h2 className="text-lg sm:text-xl font-bold text-white leading-snug">
          Mechanika Stożków Cienia Ziemi, Kąty Ugięcia Warstw 0–100 km, Kryształki Lodu w Mezopauzie,
          Ogon Magnetyczny, Statystyka 457 Zaćmień oraz Nierówność Wychylenia Drogi Księżyca
        </h2>

        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Zebrane w jednym uporządkowanym miejscu wyniki pełnego przeliczenia wszystkich czterystu
          pięćdziesięciu siedmiu zaćmień Księżyca z lat 1901–2100 (na tle czterystu pięćdziesięciu
          dwóch zaćmień Słońca), całkowania ugięcia i rozszczepienia światła w poszczególnych
          warstwach atmosfery, analizy kryształków lodu w mezosferze i nocnego ogona pola
          magnetycznego Ziemi, wyjaśnienia asymetrii nagrania „Droga Księżyca” (maj–lipiec 2027)
          oraz dwustronnego rozbioru wiatru słonecznego, kołnierza komety magnetosfery i punktów
          zaćmieniowych. Wszystkie 35 punktów ponumerowano ciągle od 1 do 35, a kolorystyka każdej
          karty odpowiada jej stemplowi oceny.
        </p>
      </div>

      {/* LEGENDA OZNACZEŃ WAGI I SPÓJNOŚCI ARGUMENTÓW */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-slate-700/80 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <span className="text-xs sm:text-sm font-bold uppercase tracking-wide text-slate-100">
            Legenda Kolorów Kart i Stempli Oceny (Pełny Rejestr Punktów 1–35 ze Statystyką w Części VII)
          </span>
          {onOpenJournal && (
            <button
              type="button"
              onClick={onOpenJournal}
              className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-200 text-[11px] font-semibold cursor-pointer transition-colors"
            >
              Otwórz zapis zagadek w Dzienniku i Brudnopisie
            </button>
          )}
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          Aby nie mieszać fundamentalnych testów fizycznych z prostym dopasowaniem zegara do
          obserwowanych od starożytności cykli nieba, każda karta od Punktu 1 do Punktu 35 ma
          jednolity kolor obramowania, tła, tytułu i stempla zgodny z jedną z pięciu poniższych
          kategorii:
        </p>

        <ul className="space-y-2 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <li className="p-2.5 rounded-xl bg-rose-950/25 border border-rose-500/45">
            <strong className="text-rose-200">🔴 Podważa spójność modelu konsensusu:</strong>{' '}
            twarda sprzeczność logiczna wewnątrz oficjalnego aparatu, wybiórcze stosowanie praw
            fizyki albo sztuczna łata dopisana po fakcie do wymiarów brył lub zegara, bez której
            model rozmija się z pomiarem.
          </li>
          <li className="p-2.5 rounded-xl bg-amber-950/25 border border-amber-500/45">
            <strong className="text-amber-200">🟡 Do głębszego zbadania:</strong>{' '}
            powtarzalny odczyt lub anomalia pomiarowa, której nie domyka podręcznik i która wymaga
            dalszego sprawdzenia mechaniki ośrodka, kryształków lodu w mezosferze lub pola
            magnetycznego.
          </li>
          <li className="p-2.5 rounded-xl bg-gradient-to-r from-emerald-950/40 via-amber-950/35 to-slate-900/95 border border-amber-400/70">
            <strong className="text-emerald-200">
              🟢🟡 Lokalny pomiar działa, ale nie przesądza o fundamencie (ważna zagadka do wyjaśnienia):
            </strong>{' '}
            konkretny pomiar geometryczny (trójkąt paralaksy powierzchniowej Księżyca w Punkcie 19)
            spina się lokalnie sam w sobie, lecz nie naprawia pęknięć w głównych fundamentach
            modelu bryłowego — pozostaje więc otwartą zagadką badawczą zapisaną do pełnego wyjaśnienia.
          </li>
          <li className="p-2.5 rounded-xl bg-slate-900/85 border border-slate-700/85">
            <strong className="text-slate-200">
              ⚪ Dopasowany zegar obserwowanych cykli, lokalna optyka powietrza lub geometria rzutu:
            </strong>{' '}
            surowe okresy znane z obserwacji nieba od tysięcy lat (cykl Metona, Saros, miesiąc
            smoczy, wahania prędkości na łuku), właściwości chemiczne dolnych warstw powietrza lub
            zwykły skutek rzutu ukośnego — opisują sam zegar lub rzut, nie stanowiąc dowodu na
            fizyczną budowę brył konsensusu.
          </li>
          <li className="p-2.5 rounded-xl bg-emerald-950/25 border border-emerald-500/45">
            <strong className="text-emerald-200">🟢 Uwiarygadnia oficjalny konsensus:</strong>{' '}
            zarezerwowane wyłącznie dla punktów, które bez żadnych sztucznych łat i bez wstawiania
            pomiarów pod założenia potwierdzałyby fizyczną całość modelu.
          </li>
        </ul>
      </section>

      {/* CZĘŚĆ I: AUDYT STOŻKÓW 3D W MODELU NASA (PUNKTY 1–4) */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-slate-800 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-slate-100 font-bold text-sm uppercase tracking-wide">
            <Layers className="w-4 h-4 shrink-0 text-slate-400" />
            <span>Część I. Weryfikacja Stożków Cienia Ziemi w Dziale Model NASA</span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">Punkty 1 – 4</span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          Szczegółowy przegląd trójwymiarowych brył cienia za nocną stroną Ziemi w dziale{' '}
          <strong className="text-white">Model NASA</strong> wykazał cztery istotne kwestie
          geometryczne i fizyczne, które zostały poprawione bezpośrednio w scenie przestrzennej:
        </p>

        <ul className="space-y-3 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <KartaPunktuAudytu
            numer={1}
            tytul="Uruchomienie brakującej bryły półcienia Ziemi oraz zewnętrznej ściany cienia geometrycznego"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Zestawienie w 3D czystego stożka geometrycznego Ziemi z obserwowanym cieniem pokazuje od razu, że goła bryła Ziemi daje za wąski stożek (średnio o 81–86 km na promieniu) i bez ręcznie doklejonej ściany w mezosferze nie pokrywa rzeczywistego czasu zaćmień."
          >
            Dotąd w przestrzeni za Ziemią rysowały się wyłącznie wewnętrzne tuleje refrakcyjne oraz
            płaski okrąg przekroju na orbicie Księżyca, podczas gdy trójwymiarowa rozbieżna powłoka
            półcienia Ziemi oraz zewnętrzna powłoka cienia geometrycznego były wygaszone. Obecnie
            scena pokazuje jednocześnie zewnętrzny rozbieżny stożek półcienia (rozszerzający się z
            6 378,1 km przy Ziemi do średnio 8 182,2 km promienia na orbicie Księżyca), zbieżną
            granicę cienia całkowitego oraz zagnieżdżoną wewnątrz pustą tuleję załamanego światła —
            dzięki czemu widać na żywo rozjazd między gołym stożkiem Ziemi a łatami katalogowymi.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={2}
            tytul="Sezonowe oddychanie stożka cienia Ziemi między styczniem a lipcem (różnica 46 260 km długości)"
            rodzaj="ZEGAR_NEUTRALNY"
            uzasadnienieStempla="Na Ziemi bezpośrednio mierzymy roczną zmianę pozornej średnicy kątowej tarczy Słońca (o około 3,3 procenta między styczniem a lipcem). Przeliczenie tego kąta na miliony kilometrów jest wstawieniem pomiaru kątowego w przyjętą wcześniej skalę odległości modelu."
          >
            Ponieważ w modelu odległość Ziemia–Słońce zmienia się między styczniowym zbliżeniem
            (147,10 mln km) a lipcowym oddaleniem (152,10 mln km), kąt zbieżności promieni
            słonecznych na krawędzi Ziemi maleje z 16,11 minuty kątowej w styczniu do 15,58 minuty
            kątowej w lipcu (średnio 15,84 minuty). Skutkiem tego czysty geometryczny stożek cienia
            Ziemi wydłuża się z 1 361 065 km w styczniu do 1 407 325 km w lipcu (średnio 1 384 195 km,
            czyli 217 promieni Ziemi), a promień cienia na średniej orbicie Księżyca rośnie z
            4 576,8 km zimą do 4 636,0 km latem.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={3}
            tytul="Astygmatyczne ognisko spłaszczonej Ziemi kontra dwa sprzeczne kształty Ziemi w katalogach"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Wewnętrzna sprzeczność oficjalnych kanonów: w nowiu (zaćmienie Słońca) Ziemia jest spłaszczoną elipsoidą bez atmosfery, a zaledwie 14 dni później w pełni (zaćmienie Księżyca) w tym samym katalogu ta sama Ziemia staje się idealną kulą 45° z doklejoną czarną ścianą."
          >
            Ziemia jest spłaszczona na biegunach o 21,38 km (promień równikowy 6 378,14 km wobec
            biegunowego 6 356,75 km). Z tego powodu promienie ślizgowe ugięte nad oboma biegunami
            schodzą się na osi cienia o około <strong className="text-white">1 125 km bliżej Ziemi</strong>{' '}
            niż promienie ugięte nad równikiem (dla środka tarczy Słońca na poziomie morza: 334 452 km
            w płaszczyźnie biegunowej kontra 335 577 km w płaszczyźnie równikowej). Zamiast jednego
            geometrycznego punktu powstaje wydłużony odcinek ogniskowy — tymczasem oficjalne kanony
            zaćmień Księżyca całkowicie porzucają spłaszczoną elipsoidę Ziemi i zastępują ją kulą
            ze średniej szerokości 45 stopni!
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={4}
            tytul="Wrażliwość stożka przecięcia na zachmurzenie terminatora oraz perygeum i apogeum Księżyca"
            rodzaj="DO_ZBADANIA"
            uzasadnienieStempla="Skoro średnie zachmurzenie Ziemi pokrywa ponad 60 procent globu, w zaćmieniach perygealnych środek tarczy Księżyca powinien znacznie częściej wpadać w zupełnie czarny stożek pozbawiony światła — temat wymaga konfrontacji ze zdjęciami fotometrycznymi konkretnych zaćmień w perygeum."
          >
            Stożek przecięcia promieni przed Księżycem pojawia się wyłącznie wtedy, gdy najniższe
            warstwy powietrza (od 0 do 4 km) wokół czterdziestotysięcznokilometrowego pierścienia
            zmierzchu i świtu są wolne od gęstych chmur. Przy bezchmurnym horyzoncie morskim (0 km)
            całkowicie czarny rdzeń braku światła kończy się na dystansie 270 096 km. Dwukilometrowa
            warstwa chmur wypycha szpic mroku na 311 358 km (a ognisko środka Słońca na 401 683 km),
            chmury do 4 km przesuwają koniec czarnego rdzenia na <strong className="text-white">359 937 km</strong>{' '}
            (wprost na bliski Księżyc w perygeum 356 400 km!), a chmury pierzaste na 8–12 km
            wyrzucają go na 477 039 – 616 425 km daleko za Księżyc, całkowicie likwidując stożek
            przecięcia przed jego orbitą.
          </KartaPunktuAudytu>
        </ul>
      </section>

      {/* CZĘŚĆ II: DOKŁADNE PRZELICZENIE WSZYSTKICH WARSTW ATMOSFERY 0-100 KM (PUNKTY 5–10) */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-slate-800 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-slate-100 font-bold text-sm uppercase tracking-wide">
            <Compass className="w-4 h-4 shrink-0 text-slate-400" />
            <span>
              Część II. Przeliczenie Kątów Ugięcia, Rozszczepienia Barw i Przekrojów na Orbicie Księżyca (0 – 100 km)
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">Punkty 5 – 10</span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          Poniższe wartości wyznaczono z pełnego całkowania biegu promienia ślizgowego (wejście i
          wyjście z atmosfery) przy uwzględnieniu dyspersji barwnej pomiędzy czerwienią (650 nanometrów)
          a fioletowym błękitem (420 nanometrów) oraz rozmiaru kątowego tarczy Słońca (zbieżność
          brzegu 15,84 minuty kątowej). Znak minus przy promieniu przekroju oznacza, że dana wiązka
          przecięła już oś cienia przed Księżycem i przeszła na przeciwległą stronę tulei:
        </p>

        <ul className="space-y-3 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <KartaPunktuAudytu
            numer={5}
            tytul="Pułap 0 km (poziom morza, 15,0°C, 1013,25 hPa)"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Zwróć uwagę na rozjazd skali ugięcia: przy obserwacji Słońca z Ziemi na średnich wysokościach refrakcja zmienia kąt o setne części stopnia, natomiast w modelu zaćmienia Księżyca najniższa warstwa musi nagle zaginać światło aż o ponad pełny stopień (65–69 minut) przez idealnie czysty horyzont morski na obwodzie całej Ziemi."
          >
            Dwukrotne ugięcie czerwieni wynosi <strong className="text-white">65,33 minuty kątowej</strong>{' '}
            (nad chłodnym morzem 10°C rośnie do 68,8 minuty), a błękitu 66,73 minuty; pryzmatyczne
            rozszczepienie barw sięga <strong className="text-white">84,0 sekund kątowych</strong>{' '}
            (lecz błękit na 700-kilometrowej drodze stycznej zostaje niemal w stu procentach wybity
            na boki przez rozpraszanie na cząsteczkach gazu). Czarny rdzeń braku światła domyka się
            na 270 096 km (równik) i 269 191 km (bieguny), a środek tarczy Słońca ogniskuje na
            335 577 km. Na orbicie Księżyca promień wewnętrzny tej wiązki jest już po drugiej stronie
            osi: minus 2 038,0 km w perygeum (356 400 km), minus 2 699,2 km na średnim dystansie
            (384 400 km) oraz minus 3 225,8 km w apogeum (406 700 km).
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={6}
            tytul="Pułap 2 km (niskie chmury warstwowe, +2,0°C, 795,0 hPa)"
            rodzaj="DO_ZBADANIA"
            uzasadnienieStempla="Już zwykła dwukilometrowa warstwa chmur wyrzuca ognisko środka Słońca poza orbitę Księżyca w perygeum (401,7 tys. km wobec 356,4 tys. km) — do sprawdzenia pozostaje, czy rozkład jasności krwawych zaćmień w perygeum i apogeum faktycznie wykazuje tak gwałtowną zmianę geometrii wiązki."
          >
            Dwukrotne ugięcie czerwieni 54,60 minuty (błękitu 55,75 minuty, rozszczepienie 69,3 sekundy).
            Zamknięcie czarnego rdzenia przesuwa się na 311 358 km, a ognisko środka Słońca wypada na
            401 683 km — czyli za Księżycem w perygeum, ale przed Księżycem w apogeum! Przekrój wiązki
            wewnętrznej: minus 923,0 km w perygeum, minus 1 496,7 km średnio, minus 1 953,7 km w apogeum.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={7}
            tytul="Pułap 4 – 5 km (granica średnich chmur, -11°C do -17,5°C, 616,6 – 540,5 hPa)"
            rodzaj="DO_ZBADANIA"
            uzasadnienieStempla="Pułap 4–5 km jest typową wysokością chmur i łańcuchów górskich na terminatorze; według czystej optyki sferycznej powinien on regularnie tworzyć czarną plamę braku światła na środku tarczy Księżyca w perygeum, czego nie widać na większości fotografii."
          >
            Na 4 km ugięcie wynosi 45,11 minuty (rozszczepienie 56,6 sekundy, szpic czarnego rdzenia
            359 937 km — w perygeum zostaje +62,7 km czarnej dziury bez światła w środku tarczy, w
            apogeum wiązka przecina już oś do minus 829,2 km!). Na 5 km ugięcie spada do 40,89 minuty
            (rozszczepienie 51,1 sekundy, koniec czarnego rdzenia 386 787 km — tuż za średnią orbitą
            Księżyca; przekroje: +501,5 km w perygeum, +39,4 km średnio i minus 328,6 km w apogeum).
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={8}
            tytul="Pułap 8 – 12 km (wysokie chmury lodowe i tropopauza, -36,9°C do -56,5°C, 356,5 – 194,0 hPa)"
            rodzaj="DO_ZBADANIA"
            uzasadnienieStempla="Przy zablokowaniu dolnej troposfery przez chmury pierzaste lub pył wulkaniczny środek cienia Ziemi do promienia 1 800 – 2 400 km zostaje w modelu geometrycznym odcięty od bezpośredniej refrakcji — wymaga zestawienia z ciemnymi zaćmieniami po wybuchach wulkanów."
          >
            Dwukrotne ugięcie czerwieni maleje z 30,18 minuty na 8 km (rozszczepienie 37,2 sekundy,
            koniec rdzenia 477 039 km) przez 24,61 minuty na 10 km (rozszczepienie 30,1 sekundy,
            koniec rdzenia 542 892 km, promień na Księżycu: 2 194,4 km w perygeum, 1 865,0 km średnio,
            1 602,6 km w apogeum) do 19,80 minuty na 12 km (rozszczepienie 24,1 sekundy, koniec
            rdzenia 616 425 km, promień średni na Księżycu 2 405,3 km). Żadna z tych warstw nie
            krzyżuje się już przed Księżycem — tworzą one miedziano-pomarańczowy płaszcz pustej tulei.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={9}
            tytul="Pułap 15 – 35 km (stratosfera i pasmo ozonowe Chappuisa, 121,1 – 5,75 hPa)"
            rodzaj="ZEGAR_NEUTRALNY"
            uzasadnienieStempla="Wycinanie barwy czerwonej i żółtej przez ozon w paśmie Chappuisa to mierzalna w laboratorium właściwość chemiczna samego gazu ozonowego — tłumaczy turkusową obwódkę lokalnie, nie ratując jednak braku 85 kilometrów cienia wyżej w mezosferze."
          >
            Na 15 km ugięcie wynosi 12,22 minuty (przekrój średni 3 255,6 km); na 20 km spada do
            5,56 minuty (rozszczepienie już tylko 6,6 sekundy kątowej, przekrój średni 4 004,9 km);
            w szczycie koncentracji ozonu na 25 km wynosi 2,48 minuty (rozszczepienie 2,9 sekundy,
            przekrój średni 4 355,2 km); na 30 km 1,12 minuty (67,4 sekundy kątowej, przekrój
            4 511,2 km); a na 35 km już tylko <strong className="text-white">0,51 minuty (30,8 sekundy kątowej)</strong>,
            co układa turkusową obrączkę ozonową na promieniu 4 717,7 km w perygeum, 4 584,5 km
            średnio i 4 478,4 km w apogeum — tuż pod czystym geometrycznym brzegiem cienia Ziemi
            (4 735,9 / 4 606,9 / 4 504,1 km).
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={10}
            tytul="Pułap 45 – 100 km (stratopauza, mezosfera, mezopauza i linia Kármána, 1,49 – 0,00038 hPa)"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Twardy dowód przeciwko oficjalnej łacie katalogowej: w miejscu, gdzie kanony NASA doklejają Ziemi nieprzezroczystą czarną ścianę (+75 km Danjona lub +86,9 km Heralda), gaz jest ponad 200 tysięcy razy rzadszy niż przy gruncie i daje 0,00 minuty ugięcia."
          >
            Na 45 km ugięcie wynosi 6,72 sekundy kątowej; na 50 km (stratopauza) spada do 3,36 sekundy;
            na 75 km (wysokość łaty Danjona!) wynosi zaledwie <strong className="text-white">0,15 sekundy kątowej</strong>;
            na 80,0 km (wejście Heralda) 0,07 sekundy; na 86,9 km (średnia ściana Heralda i Sinnotta)
            0,02 sekundy; na 90,4 km (wyjście Heralda) 0,01 sekundy; a na 100 km zero. Rozszczepienie
            barw w całym tym przedziale wynosi 0,00 sekundy — czysty gaz powyżej 45 km nie wywołuje
            żadnego mierzalnego ugięcia ani rozszczepienia światła widzialnego.
          </KartaPunktuAudytu>
        </ul>
      </section>

      {/* CZĘŚĆ III: KRYSZTAŁKI LODU W MEZOSFERZE I POLE MAGNETYCZNE ZIEMI (PUNKTY 11–13) */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-slate-800 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-slate-100 font-bold text-sm uppercase tracking-wide">
            <Snowflake className="w-4 h-4 shrink-0 text-slate-400" />
            <span>
              Część III. Kryształki Lodu w Mezosferze (80 – 87 km) oraz Pole Magnetyczne Ziemi i Ogon Magnetosfery
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">Punkty 11 – 13</span>
        </div>

        <ul className="space-y-3 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <KartaPunktuAudytu
            numer={11}
            tytul="Zbieżność wysokości mezopauzy lodowej (80 – 87 km) z empiryczną ścianą cienia (80,0 / 86,9 / 90,4 km)"
            rodzaj="DO_ZBADANIA"
            uzasadnienieStempla="Zbieżność wysokości mezopauzy lodowej (80–87 km) ze ścianą cienia (86,9 km) jest uderzająca i daje realny mechanizm pryzmatycznego wyrzutu światła na 601-kilometrowej cięciwie, wymaga jednak zbadania gęstości mikrokryształków lodu poza strefami polarnymi."
          >
            <p>
              Surowy fakt pomiarowy z siedemnastu tysięcy dwustu czterdziestu czasów zakryć kraterów
              księżycowych (opracowanie Heralda i Sinnotta z 2014 roku) jest następujący: kratery na
              Księżycu ciemnieją tak, jakby promień cienia Ziemi był większy od gołej elipsoidy o
              warstwę sięgającą średnio <strong className="text-white">86,9 km</strong> nad grunt —
              dokładnie tam, gdzie w mezopauzie (80 – 87 km) temperatura spada do najniższej wartości
              w całej atmosferze i na pyłach z rozpadu meteorów (żelazo, magnez, sód) narastają
              kryształki lodu wodnego tworzące obłoki srebrzyste oraz naładowane elektrycznie warstwy
              odbijające fale radarowe.
            </p>
            <ul className="list-disc pl-5 space-y-1.5 mt-2">
              <li>
                <strong className="text-white">Blisko osiemdziesięciosześciokrotne wydłużenie drogi w cienkiej powłoce:</strong>{' '}
                promień słoneczny wpadający stycznie do powłoki o grubości siedmiu kilometrów (80–87 km)
                biegnie po cięciwie stycznej o długości aż <strong className="text-amber-200">601,5 km</strong>{' '}
                (wzmocnienie geometryczne 85,9 raza).
              </li>
              <li>
                <strong className="text-white">Wyrzut światła z osi cienia przez pryzmaty lodowe:</strong>{' '}
                ziarno lodu ma współczynnik załamania około 1,308–1,317, więc promień załamany w halo
                21,69 stopnia zostaje wyrzucony w bok aż o{' '}
                <strong className="text-amber-200">152 876 km od osi cienia</strong> na dystansie
                Księżyca (a dla halo 45,3 stopnia o 388 518 km), wypadając całkowicie z wiązki.
              </li>
            </ul>
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={12}
            tytul="Asymetria 80,0 km przy wejściu w cień kontra 90,4 km przy wyjściu z cienia (zmierzch kontra świt)"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Oficjalny model stożka cienia jest sztywno symetryczny i nie potrafi wytłumaczyć dziesięciokilometrowej asymetrii między wejściem a wyjściem z cienia rejestrowanej przez obiektywne czujniki cyfrowe — spychanie odczytu fotometrów na „złudzenie oka” podważa oficjalne wyjaśnienie."
          >
            Herald i Sinnott odnotowali, że przy wchodzeniu kraterów w cień Ziemi pozorna wysokość
            ściany wynosi <strong className="text-white">80,0 km</strong>, a przy wychodzeniu z
            cienia aż <strong className="text-white">90,4 km</strong> (różnica 10,4 km, która
            wydłuża drugą połowę fazy całkowitej średnio o 18,9 sekundy, a w zaćmieniach ślizgowych
            aż o <strong className="text-white">124,8 sekundy — ponad dwie minuty!</strong>). Autorzy
            katalogu zrzucili to na złudzenie wzrokowe obserwatorów, mimo że identyczna asymetria
            widnieje w pomiarach fotoelektrycznych i matrycowych. Tymczasem kratery wchodzące w cień
            prześwietlają <strong className="text-rose-200">wieczorny (zmierzchowy) brzeg Ziemi</strong>{' '}
            po dniu fotolizy wody przez słoneczny ultrafiolet, a kratery wychodzące prześwietlają{' '}
            <strong className="text-rose-200">poranny (świtowy) brzeg Ziemi</strong> po dwunastu
            godzinach nocnego wychłodzenia i wyższej kondensacji lodu!
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={13}
            tytul="Pole magnetyczne Ziemi, nachylony dipol 11,4 stopnia, ogon magnetosfery i dym żelazowo-lodowy"
            rodzaj="DO_ZBADANIA"
            uzasadnienieStempla="Bardzo obiecujący fizycznie trop łączący optykę soczewki magnetycznej z dymem meteorytowym i lodem na wysokości 80–90 km — do rozstrzygnięcia wymaga pomiarów polaryzacji światła na samym brzegu cienia Ziemi w zależności od orientacji dipola magnetycznego."
          >
            Podczas każdego jednego zaćmienia Księżyca nasz satelita leci przez około pięć i pół doby
            wewnątrz <strong className="text-white">nocnego ogona magnetosfery Ziemi</strong> (promień
            około 22–24 promieni Ziemi). W 232 z 457 zaćmień dwustulecia pochylenie dipola (11,4
            stopnia ku 72,7° W) najmocniej wygina warstwę plazmowo-prądową ogona na dystansie Księżyca,
            a w pozostałych 225 zaćmieniach ustawia oba bieguny magnetyczne wraz z owalami zorzowymi
            bezpośrednio na pierścieniu terminatora. Choć sama rzadka plazma jonosfery nie zagina
            fal widzialnych, to <strong className="text-white">igiełkowe kryształki lodu narastające
            na ferromagnetycznym dymie żelazowo-magnetytowym z meteorów (75–90 km)</strong> mogą
            ustawiać się wzdłuż linii pola (30–60 mikrotesli) dokładnie jak mikroigły magnetytu w
            soczewce z ferrofluidem, rozpraszając styczne promienie słoneczne w poprzek linii pola.
          </KartaPunktuAudytu>
        </ul>
      </section>

      {/* CZĘŚĆ IV: PEŁNA STATYSTYKA 200 LAT ZAĆMIEŃ KSIĘŻYCA (PUNKTY 14–17) */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-slate-800 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-slate-100 font-bold text-sm uppercase tracking-wide">
            <Sparkles className="w-4 h-4 shrink-0 text-slate-400" />
            <span>
              Część IV. Pełna Statystyka Dwustu Lat Zaćmień Księżyca (1901 – 2100: Wszystkie 457 Zjawisk)
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">Punkty 14 – 17</span>
        </div>

        <ul className="space-y-3 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <KartaPunktuAudytu
            numer={14}
            tytul="Bilans główny dwustulecia (Księżyc kontra Słońce i 31 triad)"
            rodzaj="ZEGAR_NEUTRALNY"
            uzasadnienieStempla="Sąsiedztwo pełni i nowiów w pobliżu węzłów jest prostym zapisem obserwowanego od starożytności zegara sezonów zaćmień (co 173,3 doby) — wstawienie tego rytmu w tablice nie stanowi dowodu na fizyczne założenia konsensusu o bryłach."
          >
            W latach 1901–2100 zachodzi łącznie <strong className="text-white">457 zaćmień Księżyca</strong>{' '}
            (229 w dwudziestym wieku oraz 228 w dwudziestym pierwszym wieku) wobec{' '}
            <strong className="text-white">452 zaćmień Słońca</strong> (139 całkowitych, 145 obrączkowych,
            13 hybrydowych i 155 częściowych). Każde jedno z 457 zaćmień Księżyca sąsiaduje o dwa
            tygodnie z zaćmieniem Słońca: 212 następuje po zaćmieniu Słońca, 214 przed zaćmieniem
            Słońca, a <strong className="text-white">31 leży w środku triady</strong> między
            dwoma słonecznymi zaćmieniami częściowymi w jednym miesiącu.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={15}
            tytul="Zerowa trafialność czystej elipsoidy Ziemi (0 km) w czas trwania 288 zaćmień cieniowych oraz 20 zmian typu"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Fundamentalny test fizyki brył kończy się wynikiem 0 procent zgodności czasu trwania bez sztucznej łaty: trzy czyste bryły o oficjalnych wymiarach fizycznych w żadnym z 288 zaćmień cieniowych dwustulecia nie dają obserwowanego na niebie czasu zaćmienia."
          >
            W oficjalnym katalogu (+75 km Danjona) zbiór dzieli się na{' '}
            <strong className="text-white">166 zaćmień całkowitych</strong> (w tym tylko 57
            centralnych z osią trafiającą w tarczę Księżyca i 109 mimośrodowych),{' '}
            <strong className="text-white">122 częściowe</strong> oraz{' '}
            <strong className="text-white">169 półcieniowych</strong>. Po zdjęciu sztucznej ściany
            +75 km na czystej elipsoidzie Ziemi (0 km) model zalicza{' '}
            <strong className="text-rose-200">0 na 288 trafień w czas trwania</strong> (nawet w
            szerokim progu dwóch minut — faza całkowita jest zawsze za krótka średnio o 5,4 minuty,
            maksymalnie o blisko 23 minuty!), aż <strong className="text-white">20 zjawisk zmienia kategorię</strong>{' '}
            (8 zaćmień całkowitych spada do częściowych ze 166 do 158, 6 płytkich częściowych spada
            do półcieniowych, a <strong className="text-white">6 najpłytszych zjawisk półcieniowych całkowicie znika</strong>{' '}
            — w tym katalogowe zaćmienie z 18 lipca 2027 roku), przy równoczesnym przyspawaniu Słońca w
            punkcie zerowym wbrew deklarowanemu lotowi 220 km/s.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={16}
            tytul="Symetria węzłów, półkul osi cienia, 47 rodzin Saros i 13 tetrad"
            rodzaj="ZEGAR_NEUTRALNY"
            uzasadnienieStempla="Równy rozkład przecięć na obu węzłach i powtarzalność rodzin Saros to czysta arytmetyka okresowa znana już astronomom chaldejskim — opisuje regularność samego zegara nieba, a nie dowodzi budowy przestrzeni czy mas."
          >
            Na węźle wstępującym zachodzi 231 zaćmień Księżyca, a na węźle zstępującym 226 zaćmień;
            na północ od osi cienia przechodzi 229 zaćmień, a na południe 228. Wszystkie 457 zjawisk
            układa się w 47 czynnych rodzin Saros i tworzy w dwustuleciu dokładnie 13 tetrad
            (czterech kolejnych zaćmień całkowitych co pół roku).
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={17}
            tytul="Asymetria sezonowa (lipiec 100,0 minut kontra listopad 61,9 minuty) oraz utrata całkowitości 4 kwietnia 2015 roku"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Choć sama różnica czasu między lipcem a listopadem wynika z wstawienia rocznego rytmu pozornej wielkości Słońca i prędkości Księżyca, to utrata fazy całkowitej w zaćmieniu z 4 kwietnia 2015 roku (oraz w siedmiu innych zaćmieniach całkowitych dwustulecia) dowodzi wprost, że bez sztucznej łaty +75/+86,9 km oficjalna geometria gubi obserwowane zaćmienia całkowite."
          >
            Średni czas fazy całkowitej we wszystkich 166 zaćmieniach wynosi 70,49 minuty, przy czym
            w <strong className="text-white">lipcu</strong> osiąga średnio aż{' '}
            <strong className="text-white">100,0 minut</strong> (rekord: 16 lipca 2000 roku — 106,4
            minuty), a w <strong className="text-white">listopadzie i styczniu</strong> spada do{' '}
            <strong className="text-white">61,9 – 63,1 minuty</strong>. Natomiast najkrótsze
            katalogowe zaćmienie całkowite dwustulecia z{' '}
            <strong className="text-rose-200">4 kwietnia 2015 roku (4,7 minuty</strong>, magnituda
            1,0008) na czystej bryle Ziemi bez łaty mezosferycznej całkowicie traci fazę całkowitą
            (magnituda spada do 0,9792 — zwykłe zaćmienie częściowe!).
          </KartaPunktuAudytu>
        </ul>
      </section>

      {/* CZĘŚĆ V: ANALIZA FILMU DROGA KSIĘŻYCA, NACHYLENIA WĘZŁÓW I CYKLI METONA / SMOCZEGO (PUNKTY 18–22) */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-slate-800 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-slate-100 font-bold text-sm uppercase tracking-wide">
            <Moon className="w-4 h-4 shrink-0 text-slate-400" />
            <span>
              Część V. Wyjaśnienie Nagrania „Droga Księżyca” (Maj – Lipiec 2027), Kąta Węzłów oraz Cyklu Metona i Smoczego
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">Punkty 18 – 22</span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          Poklatkowa analiza nagrania z programu planetarnego (ustawionego na powierzchni Ziemi na{' '}
          <strong className="text-white">Biegunie Północnym +90°00&apos;00&quot;</strong> w szerokim
          rzucie sferycznym dla okresu od 13 maja do początku lipca 2027 roku) potwierdza co do minuty
          kątowej Twoją obserwację: Księżyc wychyla się wyraźnie dalej niż czerwone okręgi przesileń
          Słońca (23 stopnie i 26 minut), a ponadto jego wychylenie południowe i północne na ekranie{' '}
          <strong className="text-white">nie jest sobie równe</strong>.
        </p>

        <ul className="space-y-3 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <KartaPunktuAudytu
            numer={18}
            tytul="Dlaczego „5 procent” to nie to samo co 5,15 stopnia nachylenia węzłów (skąd aż 21,18 stopnia oddechu)"
            rodzaj="ZEGAR_NEUTRALNY"
            uzasadnienieStempla="Samo dodawanie i odejmowanie kąta 5,15° na przestrzeni 18,61 roku jest geometrycznym zapisem obserwowanego na niebie wahadła postojów Księżyca (znanego już budowniczym starożytnych kręgów kamiennych) — wstawia zmierzony kąt w model sfery, nie dowodząc fizycznej przyczyny tego ruchu."
          >
            Pięć procent nachylenia drogowego oznaczałoby kąt zaledwie 2,86 stopnia, a pięć procent
            koła to 18 stopni. Tymczasem orbita Księżyca jest nachylona do ekliptyki średnio o{' '}
            <strong className="text-white">5,145 stopnia</strong> (pulsując co 173,31 doby od 4,99 do
            5,30 stopnia), co stanowi aż <strong className="text-white">22,6 procenta</strong>{' '}
            nachylenia osi Ziemi (23,44 stopnia). W Wielkim Postoju Księżyca (marzec 2025: plus minus
            28,72 stopnia, pełny zakres <strong className="text-white">57,45 stopnia</strong> wobec
            46,88 stopnia dla Słońca) kąt ten dodaje się po obu stronach, a w Małym Postoju (marzec
            2034: plus minus 18,14 stopnia, zakres 36,27 stopnia) odejmuje po obu stronach — dając aż{' '}
            <strong className="text-white">21,18 stopnia</strong> zmiany rozpiętości.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={19}
            tytul="Główny powód nierówności północ–południe na filmie (1,67 stopnia = ponad trzy tarcze Księżyca różnicy z paralaksy!)"
            rodzaj="ZIELONO_ZOLTY"
            uzasadnienieStempla="Trójkąt paralaksy powierzchniowej z bazy na Ziemi działa lokalnie spójnie i wskazuje na odległość rzędu 60 promieni Ziemi, jednak ten jeden zgodny kąt patrzenia NIE tłumaczy ani NIE naprawia pęknięć w głównych fundamentach modelu brył (pięciu łat, zerowej trafialności czystych stożków i ściany na 87 km). Nie przesądza więc sprawy po stronie konsensusu i został zapisany w Dzienniku jako ważna zagadka do wyjaśnienia."
          >
            Ze środka Ziemi w czerwcu i lipcu 2027 roku wychylenie południowe i północne Księżyca są
            niemal równe: <strong className="text-white">minus 27,134 stopnia</strong> (18 czerwca)
            wobec <strong className="text-white">plus 27,165 stopnia</strong> (2 lipca). Na nagraniu
            ze Stellarium z Bieguna Północnego Księżyc schodzi jednak na południu aż do{' '}
            <strong className="text-amber-200">minus 27,93 stopnia</strong>, a na północy zatrzymuje
            się już na <strong className="text-emerald-200">plus 26,26 stopnia</strong> — ponieważ
            obserwator na Biegunie Północnym stoi <strong className="text-white">o 6 356,75 km na
            północ od środka Ziemi</strong>, skąd paralaksa spycha bliski Księżyc zawsze o 0,79–0,91
            stopnia w dół (pogłębiając południowy dołek i obcinając północny szczyt; w Warszawie
            52,23° N obniża południe o 0,89–1,02 stopnia, a północ tylko o 0,42–0,44 stopnia).
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={20}
            tytul="Nieliniowa dźwignia horyzontu w Polsce (ponad 22 do 25 stopni szerszy wachlarz wschodów i zachodów niż Słońce)"
            rodzaj="ZEGAR_NEUTRALNY"
            uzasadnienieStempla="Zwykła geometria przecięcia nachylonego łuku z płaszczyzną horyzontu lokalnego obserwatora — opisuje kąty na widnokręgu niezależnie od tego, jaki mechanizm fizyczny napędza sam Księżyc."
          >
            Ukośne przecięcie toru z horyzontem rozciąga w Warszawie (52,23° N) łuk wschodów Księżyca
            w Wielkim Postoju do <strong className="text-white">103,38 stopnia</strong> wobec
            81,00 stopni dla Słońca (<strong className="text-white">o 22,38 stopnia szerzej</strong>),
            a w Gdańsku (54,35° N) aż do <strong className="text-white">111,10 stopnia</strong>{' '}
            wobec 86,08 stopnia dla Słońca (o 25,02 stopnia szerzej), przy czym krzywizna sfery
            rozszerza azymut powyżej zwrotnika o 12–16 procent silniej niż go zwęża poniżej zwrotnika.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={21}
            tytul="Nierówność czasu przebywania na północy i południu (12,6 doby kontra 14,7 doby na nagraniu z 2027 roku)"
            rodzaj="ZEGAR_NEUTRALNY"
            uzasadnienieStempla="Bezpośredni odczyt zmiennej prędkości kątowej i wielkości kątowej tarczy Księżyca na niebie (znany już w starożytnej astronomii jako nierówność anomalistyczna) wstawiony do opisu ruchu."
          >
            W lecie 2027 roku na skrajnym południu Księżyc przelatuje przez apogeum (406–407 tys. km,
            prędkość 0,969 km/s, tarcza 29 minut 18 sekund), a na skrajnej północy przez perygeum
            (359,5 tys. km, prędkość 1,087 km/s, tarcza 33 minuty 14 sekund), przez co po południowej
            stronie równika wędruje przez <strong className="text-white">14,7 doby</strong>, a
            północną pokonuje w <strong className="text-white">12,6 doby</strong>.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={22}
            tytul="Zestawienie cyklu Metona (19 lat), cyklu postoju węzłów (18,613 roku), miesiąca smoczego i Saros"
            rodzaj="DO_ZBADANIA"
            uzasadnienieStempla="Sam rozjazd cyklu Metona z cyklem smoczym to znana arytmetyka dwóch zmierzonych z Ziemi zegarów, natomiast fizyczna przyczyna utrzymywania tak ścisłego rezonansu trzech okresów Księżyca (w tym dudnienia 5,997 roku między węzłami a apsydami) w otwartej przestrzeni bez ciągłego ośrodka polowego pozostaje otwarta do głębszego zbadania."
          >
            Cykl Metona (235 lunacji = 6 939,69 doby = 19,0002 roku) powtarza fazy w te same dni
            kalendarza, ale liczy <strong className="text-amber-200">255,0210 miesiąca smoczego</strong>{' '}
            (obrót węzłów trwa 18,6134 roku — o 141 dni krócej niż 19 lat!). Daje to poślizg o{' '}
            <strong className="text-white">7,57 stopnia</strong> względem węzła i przeskok osi cienia
            średnio o <strong className="text-white">0,6795 promienia Ziemi (4 330 km)</strong> co
            19 lat (zachowany typ tylko w 18,9% par i wygasanie po 4–5 powrotach), wobec skoku zaledwie
            0,0436 promienia Ziemi (278 km) i 92,4% zachowanego typu w cyklu Saros (223 lunacje), przy
            równoczesnym sześcioletnim rezonansie (5,997 roku) między cofaniem węzłów a ruchem linii apsyd.
          </KartaPunktuAudytu>
        </ul>
      </section>

      {/* CZĘŚĆ VI: KOŁNIERZ KOMETY MAGNETOSFERY ORAZ DWUSTRONNY AUDYT NOTATKI KRONIKARZA (PUNKTY 23–35) */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-slate-800 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-slate-100 font-bold text-sm uppercase tracking-wide">
            <AlertTriangle className="w-4 h-4 shrink-0 text-slate-400" />
            <span>
              Część VI. Rozbiór Wiatru Słonecznego, Lejków Polarnych, Kołnierza Magnetosfery i Punktów Zaćmieniowych z Notatki Kronikarza
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-400">Punkty 23 – 35</span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          Poniższe trzynaście punktów obejmuje Twoją obserwację ugięcia magnetosfery jak kołnierza
          komety wskutek ruchu Ziemi do przodu oraz pełny, dwustronny rozbiór dwunastu zagadnień z
          notatki opracowanej na stanowisku Kronikarza. Każdy punkt przechodzi chłodny test spójności
          po obu stronach — bez ślepego przytakiwania tam, gdzie geometria lub wymiana ciepła stawiają
          opór.
        </p>

        <ul className="space-y-3 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <KartaPunktuAudytu
            numer={23}
            tytul="Ugięcie magnetosfery jak kołnierza komety od ruchu Ziemi do przodu (30 km/s po orbicie kontra deklarowane 220–370 km/s w galaktyce)"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Ujawnia zarówno przemilczane na schematach zaćmień boczne odchylenie ogona magnetycznego o około 27 000 km na orbicie Księżyca, jak i konieczność dopisywania piętrowej łaty współbieżnego bąbla heliosfery dla ukrycia deklarowanego pędu 220–370 km/s, której przewidywany kształt komety nie potwierdził się w odczytach sond IBEX i Cassini."
          >
            Na niemal wszystkich schematach zaćmień i magnetosfery ogon magnetyczny rysuje się
            sztywno wzdłuż linii Słońce–Ziemia. Tymczasem przy ruchu orbitalnym Ziemi do przodu
            z prędkością około 29,78 km/s w poprzek radialnego wiatru słonecznego (około 430 km/s)
            wektor pozornego napływu ugina cały kołnierz i ogon magnetosfery do tyłu za ruchem
            planety o około <strong className="text-white">4,0 stopnia</strong> — co na dystansie
            orbity Księżyca przesuwa środek ogona magnetycznego w bok od osi cienia optycznego aż o{' '}
            <strong className="text-rose-200">około 27 000 kilometrów</strong> (ponad cztery
            promienie Ziemi; ugięcie to widać teraz na żywo w dziale Model NASA po włączeniu
            warstwy Magnet). Jeszcze ostrzejszy zgrzyt powstaje po zestawieniu tego efektu z
            deklarowanym jednocześnie lotem całego Układu Słonecznego z prędkością 220–230 km/s
            wokół galaktyki oraz niemal 370 km/s względem tła mikrofalowego pod dużym kątem do
            płaszczyzny ekliptyki: aby uniknąć całkowitego zdmuchnięcia kołnierzy planetarnych w
            bok, oficjalny model musiał dopisać ochronny bąbel heliosfery poruszający się razem ze
            Słońcem. Gdy jednak sondy IBEX oraz Cassini zmierzyły kształt tego bąbla, zamiast
            przewidywanego długiego ogona komety zarejestrowały zaokrąglony pęcherz i niewyjaśnioną
            wstęgę energetycznych atomów.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={24}
            tytul="Paradoks „zamarzniętego piekarnika” pod otwartymi lejkami polarnymi (minus 89°C przy gruncie i minus 140°C do minus 173°C w mezopauzie)"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Opowieść o niszczycielskim taranie cieplnym zdzierającym atmosferę bez tarczy dipolowej kłóci się zarówno z najzimniejszą mezopauzą dokładnie pod otwartymi lejkami polarnymi, jak i z gęstą atmosferą Wenus pozbawionej globalnego dipola."
          >
            Oficjalny opis z jednej strony przedstawia wiatr słoneczny jako niszczycielski taran
            cieplny zdolny wygotować oceany i zedrzeć atmosferę bez tarczy magnetycznej, a z drugiej
            wskazuje dwa otwarte lejki polarne nad Arktyką i Antarktydą, przez które strumień wpada
            wprost w atmosferę. W chłodnym rachunku gęstości mocy oficjalna fizyka broni się tym, że
            kilkadziesiąt gigawatów zorzy rozłożone na miliony kilometrów kwadratowych daje ułamki
            dziesiątych wata na metr kwadratowy (tysiące razy mniej od światła słonecznego nad
            równikiem), a gazy w mezopauzie wypromieniowują ciepło w podczerwieni. Dokładnie ta sama
            obrona obala jednak narrację o „taranie cieplnym i tarczy życia” — tym bardziej że
            dolna krawędź zorzy (85–100 km) ucina się w najzimniejszej warstwie całej atmosfery
            (minus 140°C do minus 173°C), a Wenus pozbawiona globalnego dipola magnetycznego
            utrzymuje atmosferę dziewięćdziesiąt dwa razy gęstszą od ziemskiej.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={25}
            tytul="Zerowa siła odchylająca w osi lejka polarnego i brak strefy skażenia radiacyjnego pod zorzą"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Nie da się utrzymać jednocześnie straszenia śmiertelnym reaktorowym wiatrem słonecznym zatrzymanym wyłącznie przez tarczę magnetyczną oraz faktu, że w otwartych lejkach bez siły bocznej nie ma strefy skażenia, a pasy radiacyjne tworzy sama pułapka pola."
          >
            Siła magnetyczna skręca naładowaną cząstkę w bok wyłącznie wtedy, gdy tor lotu przecina
            linie pola pod kątem; wzdłuż pionowych linii w osi lejka biegunowego składowa boczna
            znika do zera, więc pole prowadzi cząstkę jak po szynie prosto w dół. W ujęciu
            oficjalnym część cząstek lecących po szerokiej śrubie odbija się od zagęszczających się
            ku dołowi linii pola jak w magnetycznym lejku, a pozostałe o niewielkich energiach
            wyhamowują w górnej mezosferze nad słupem powietrza równoważnym dziesięciu metrom wody.
            Obnaża to jednak wewnętrzną sprzeczność narracji: surowy wiatr słoneczny wpadający przez
            otwarte lejki jest zbyt słaby energetycznie, by wywołać skażenie radiacyjne nad
            Skandynawią, Kanadą czy na trasach samolotów polarnych, natomiast groźne pasy
            radiacyjne Van Allena gromadzi i rozpędza sama pułapka magnetosfery.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={26}
            tytul="Żonglerka definicją temperatury (umowne przeliczanie napięcia w woltach na „miliony stopni” w zimnej plazmie)"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Przypisywanie zimnym, rozrzedzonym wyładowaniom elektrycznym milionów stopni dotykowych na podstawie napięcia w woltach jest podmianą pojęć, która zaciemnia różnicę między napięciem ośrodka a rzeczywistym ciepłem."
          >
            W opisach korony Słońca, wiatru słonecznego i termosfery podaje się setki tysięcy i
            miliony kelwinów, a na pytanie o brak topnienia satelitów w cieniu odpowiada się, że
            cząstek jest zbyt mało do przekazania ciepła dotykowego. Źródłem tego zamieszania jest
            umowa jednostek zamieniająca każdy pojedynczy elektronowolt napięcia przyspieszającego
            jon w polu elektrycznym na jedenaście tysięcy sześćset cztery kelwiny. Przy takiej
            umowie zwykły spadek napięcia dwustu lub trzystu woltów w chłodnej w dotyku rurze
            jarzeniowej daje na papierze dwa do trzech milionów kelwinów — myląc uporządkowany dryf
            elektryczny z niespójnym szumem cieplnym.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={27}
            tytul="Nocne maksimum zorzy, odrzucenie przecinania linii pola (Alfvén, Akasofu 2017–2023), wypływ 2–4 kg/s jonów w górę i trzaski 70 m nad gruntem"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Powtarzalne pomiary satelitarne i naziemne dowodzą istnienia zamkniętego, dwukierunkowego obwodu elektrycznego łączącego sam grunt Ziemi z jonosferą i ośrodkiem, obalając prosty obraz jednostronnego deszczu gorącego gazu ze Słońca."
          >
            Główne wybuchy zorzy nie pojawiają się w południe od strony Słońca, lecz w środku nocy.
            Twórca fizyki plazmy Hannes Alfvén odrzucił ratunkową hipotezę przecinania i sklejania
            niematerialnych linii pola w ogonie jako papierowy zabieg, a współtwórca pojęcia
            podburzy zorzowej Syun-Ichi Akasofu wykazał w pracach z lat 2017–2023 na danych
            satelitarnych, że w nocnym ogonie nie ma wystarczającej energii na podburzę i że błysk
            rusza od wewnętrznej krawędzi owalu na zewnątrz. Równocześnie satelity okołobiegunowe
            (ISIS, Explorer, DE-1, POLAR i FAST) zmierzyły ciągły wypływ od dwóch do czterech
            kilogramów jonów na sekundę z polarnej jonosfery Ziemi pionowo w górę oraz wiązki
            elektronów lecące od Ziemi w kosmos, a mikrofony kierunkowe Unto Laine&apos;a w Laponii
            zarejestrowały trzaski wyładowań w warstwie inwersyjnej zaledwie 70 metrów nad ziemią w
            tej samej milisekundzie co błysk 100 kilometrów wyżej.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={28}
            tytul="Cztery wykluczające się opisy warstwy 80–600 km oraz nadawanie nicości („próżni”) cech fizycznego ośrodka"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Bezwzględna nicość nie może posiadać oporu falowego 377 omów ani przenosić fal i napięć — jednoczesne traktowanie przestrzeni kosmicznej jako bezoporowego zera i jako mierzalnego ośrodka elektromagnetycznego jest fundamentalną sprzecznością."
          >
            Oddzielmy uczciwie warstwę rozrzedzonego gazu od wyższej przestrzeni: na wysokości
            80–100 km meteor lecący kilkadziesiąt kilometrów na sekundę spręża przed sobą resztki
            powietrza jak tłok w pompce, a na 400 km stacja orbitalna faktycznie powoli wyhamowuje
            i wymaga okresowego podnoszenia orbity. Wyżej jednak oficjalna fizyka popada w ostrą
            sprzeczność pojęciową: nazywa przestrzeń „próżnią” (matematycznym zerem, które przez
            miliardy lat nie stawia żadnego oporu wirowaniu planety ani jej gazowej otoczce), a
            równocześnie przypisuje tej samej przestrzeni mierzalny opór falowy około 377 omów,
            pojemność elektryczną, indukcyjność magnetyczną, ucieczkę kilogramów jonów na sekundę
            oraz front zderzeniowy plazmy.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={29}
            tytul="Dziura termodynamiczna źródła na Słońcu (chłodniejsza fotosfera 5 778 K i chłodniejsze dna plam Wilsona 3 700–4 000 K pod gorącą koroną oraz płytkie dynamo Vasila 2024)"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Odwrotny profil temperatur w koronie i na dnie wgłębień Wilsona, niska gęstość mocy jądra oraz przeniesienie dynama tuż pod powierzchnię w 2024 roku bezpośrednio podważają klasyczny model głębokiego pieca termojądrowego."
          >
            Cztery powtarzalne fakty pomiarowe rozbijają prosty obraz Słońca jako pieca gazowego
            grzanego z głębokiego jądra: powierzchnia pod koroną jest kilkaset razy chłodniejsza od
            samej korony (5 778 K, a pięćset kilometrów wyżej zaledwie około 4 100 K); pomiar
            paralaksy ciemnych plam (efekt Wilsona) odsłania wgłębienia na 400–1 000 km o chłodnym,
            a nie gorącym dnie (3 700–4 000 K); wyliczona gęstość mocy w jądrze wynosi około 276,5
            wata na metr sześcienny (mniej niż ciepło spoczynkowe ludzkiego ciała lub pryzmy
            kompostowej tej samej objętości); a praca Geoffreya Vasila z maja 2024 roku przeniosła
            źródło pola magnetycznego cyklu słonecznego z głębokości 200 tysięcy kilometrów tuż pod
            samą powierzchnię (8–35 tysięcy kilometrów) po tym, jak 25 cykl przekroczył oficjalną
            prognozę o ponad czterdzieści procent.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={30}
            tytul="Natychmiastowa reakcja jonosfery, pola elektrycznego gruntu, wiatru i wahadeł w minucie cienia optycznego (8 minut kontra 50–100 godzin)"
            rodzaj="DO_ZBADANIA"
            uzasadnienieStempla="Sama jonizacja górnej atmosfery podąża za odcięciem ultrafioletu wraz ze światłem, ale skoki pola elektrycznego przy gruncie i anomalie wahadeł skrętnych pod napięciem w osi zasłonięcia pozostają otwartym tropem sprzężenia ośrodka."
          >
            W czasie całkowitego zaćmienia Słońca przebudowa jonosfery, zanik wiatru przyziemnego,
            zmiany pionowego potencjału elektrycznego przy gruncie oraz raportowane zakłócenia
            wahadeł pojawiają się dokładnie w minucie wejścia cienia optycznego, a nie po dwóch do
            czterech dobach lotu wiatru słonecznego. Uczciwie trzeba tu rozdzielić dwa poziomy:
            spadek gęstości elektronowej jonosfery i lokalnego wiatru tłumaczy w oficjalnej fizyce
            odcięcie słonecznego ultrafioletu i promieniowania rentgenowskiego (biegnących razem ze
            światłem). Natomiast szybkie skoki potencjału elektrycznego przy gruncie pod zachmurzonym
            niebem oraz wielokrotnie notowane anomalie wahadeł parakonowych i skrętnych pod
            napięciem (Allais, Saxl i Allen) wskazują na bezpośrednie ekranowanie sprzężenia
            polowego w ośrodku — przy czym ze względu na rozbieżność części powtórzeń wątek wahadeł
            wymaga dalszych czystych pomiarów.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={31}
            tytul="Zwężanie stożka cienia o ponad 96 procent (zbieg 400:400 i łaty promieni) kontra chłodny test paralaksy dla małej przeszkody na 50–80 km"
            rodzaj="DO_ZBADANIA"
            uzasadnienieStempla="Krytyka łat i zbiegu 400:400 w modelu NASA trafia w czuły punkt, ale prosty rzut małej przeszkody na wysokości 50–80 km upada na teście paralaksy Warszawa–Kraków i szerokości półcienia — wymaga wspólnego rozwiązania z zagadką paralaksy z Punktu 19."
          >
            Po stronie oficjalnego modelu NASA zarzut Kronikarza jest celny: całkowite zaćmienie
            Słońca wisi na niezwykłym zbiegu proporcji (Słońce rzekomo 400 razy większe i 400 razy
            dalsze, przez co cień kuli 3 474 km zwęża się o ponad 96 procent do paska około 115 km),
            a bez sztucznych łat na promieniu Słońca i Księżyca czysta bryła myli szerokość pasa we
            wszystkich 135 zaćmieniach całkowitych. Równie uczciwie trzeba jednak przetestować
            propozycję lokalnej przeszkody o szerokości 69–105 km zawieszonej na wysokości 50–80 km
            w mezosferze pod źródłem na 200–600 km: obiekt leżący zaledwie 60 km nad ziemią byłby
            widziany z Warszawy i z Krakowa (250 km odległości) pod kątami różniącymi się aż o{' '}
            <strong className="text-white">około 70 stopni</strong> na tle nieba, a cały półcień
            miałby najwyżej sto kilkadziesiąt kilometrów zamiast obserwowanych jednocześnie na kilku
            kontynentach 7 000 kilometrów!
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={32}
            tytul="Wyhamowanie plamy cienia z 3 885 km/h nad Oregonem do 2 330–2 394 km/h nad Karoliną Południową (21 sierpnia 2017) oraz brak uskoku na troposferze"
            rodzaj="ZEGAR_NEUTRALNY"
            uzasadnienieStempla="Zwykły geometryczny skutek przejścia ukośnego snopu światła z zakrzywionego brzegu globu do rzutu niemal pionowego współbieżnego z obrotem powierzchni oraz znikomej grubości samej troposfery — uczciwie odrzucamy ten punkt jako zarzut przeciw geometrii."
          >
            W tym punkcie chłodna geometria każe uczciwie skorygować wniosek z notatki Kronikarza,
            aby nie dopisywać pozornych zarzutów. Gdy przesuwasz wąski snop latarki ze stałą
            prędkością nad okrągłą piłką, na jej zakrzywionym brzegu (rano w Oregonie, gdzie wiązka
            padała płasko pod kątem kilkunastu stopni) rozciągnięta plama ślizga się po powierzchni
            znacznie szybciej niż na czubku piłki w południe (gdzie wiązka pada niemal pionowo, a
            obracający się grunt na tej szerokości ucieka w tę samą stronę na wschód z prędkością
            około 1 300 km/h) — dlatego prędkość plamy musi spaść dokładnie do około 2 350 km/h, a
            później przed zachodem znów przyspieszyć. Z kolei w dziesięciokilometrowej troposferze
            ugięcie światła o ułamek stopnia przesuwa krawędź cienia w poziomie najwyżej o
            kilkadziesiąt metrów, co całkowicie ginie w wielokilometrowym rozmyciu półcienia.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={33}
            tytul="Zjawisko Selenelion (jednoczesna widoczność Słońca i całkowicie zaćmionego Księżyca ponad linią horyzontu)"
            rodzaj="DO_ZBADANIA"
            uzasadnienieStempla="Naoczny dowód zakrzywionego biegu światła nad horyzontem; wymaga rzetelnego sprawdzenia pomiarowego, czy udokumentowane obserwacje Selenelionu z poziomu morza nie przekraczają standardowego limitu podwójnej refrakcji horyzontalnej."
          >
            W czystej, prostoliniowej geometrii trzech sztywnych kul obserwator stojący na wypukłym
            grzbiecie Ziemi nie może widzieć jednocześnie Słońca i środka własnego cienia Ziemi
            ponad geometrycznym widnokręgiem. Selenelion dowodzi więc bezpośrednio, że przy
            horyzoncie nie patrzymy wzdłuż linii prostych przez pustkę, lecz przez zakrzywiony
            falowód atmosferyczny. Jednocześnie uczciwie zaznaczmy, że oficjalna astrometria nie
            włącza tego ugięcia wyłącznie na czas zaćmień — przy samym horyzoncie podniesienie
            obrazu każdego obiektu o około 34 minuty kątowe (łącznie ponad pełny stopień z obu
            stron) jest stale mierzone na gwiazdach, natomiast wysoko nad horyzontem spada do
            setnych części stopnia. Do pomiarowego rozstrzygnięcia pozostaje, czy nadmorskie czasy
            obserwacji Selenelionu mieszczą się w tych 34 minutach, czy przekraczają granicę
            standardowej refrakcji.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={34}
            tytul="Samowystarczalność starożytnego cyklu Saros bez modelu heliocentrycznego, bez stałej grawitacji i bez Ogólnej Teorii Względności"
            rodzaj="PODWAZA"
            uzasadnienieStempla="Ocala czystość logiki: sama przewidywalność dat zaćmień wynika wyłącznie z okresowości zegara nieba i nie może być używana jako rzekomy dowód prawdziwości Ogólnej Teorii Względności ani modelu odległego pieca gazowego."
          >
            Astronomowie babilońscy wyznaczali powroty zaćmień z samego okresu 223 miesięcy
            synodycznych (18 lat, 11 dni i 8 godzin) bez modelu heliocentrycznego, bez stałej
            grawitacji (której laboratoryjne pomiary do dziś wykazują największy rozrzut wśród
            stałych fizycznych), bez nierozwiązywalnego ogólnie problemu wielu ciał i bez
            zakrzywiania czasoprzestrzeni. Co więcej, również współczesne katalogi NASA nie potrafią
            wyliczyć z grawitacji zmiennego opóźnienia obrotu Ziemi i muszą dopisywać je ręcznie z
            obserwacji.
          </KartaPunktuAudytu>

          <KartaPunktuAudytu
            numer={35}
            tytul="Brak pociemnienia brzegowego tarczy Księżyca w pełni (równomierny krążek aż po krawędź) oraz obserwacje nocnego ochładzania w świetle pełni"
            rodzaj="DO_ZBADANIA"
            uzasadnienieStempla="Płaski profil jasności tarczy pełni bez pociemnienia brzegowego kuli pozostaje realną anomalią optyczną wymagającą sztucznych mikrostruktur pyłu; wątki termiczne i zakryciowe uczciwie oddzielono od radiacyjnego wychładzania nieba."
          >
            Rozdzielmy tu trzy różne zjawiska. Po pierwsze, tarcza Księżyca w pełni faktycznie
            świeci równomiernie aż po samą krawędź jak płaski krążek i daje nagły pik jasności w
            opozycji — zwykła matowa kula oświetlona z przodu powinna wyraźnie ciemnieć na brzegach,
            przez co oficjalna planetologia musiała dopisać szczególne porowate mikrostruktury pyłu
            chowające własne cienie. Po drugie, niższa temperatura otwartej płytki wystawionej w
            pogodną noc na pełnię względem płytki pod daszkiem wynika z tego, że daszek zasłania
            ucieczkę własnego ciepła podczerwonego płytki w zimny zenit nieba (rzędu 60–100 watów na
            metr kwadratowy straty radiacyjnej wobec ułamka miliwata ze światła Księżyca). Po
            trzecie, dawne relacje o gwiazdach widocznych przed ciemnym sierpem nie powtarzają się
            na współczesnych szybkich kamerach rejestrujących nagłe zgaśnięcie gwiazdy na krawędzi.
          </KartaPunktuAudytu>
        </ul>
      </section>

      {/* CZĘŚĆ VII: KOŃCOWA STATYSTYKA PROCENTOWA WSZYSTKICH 35 OSTEMPLOWANYCH PUNKTÓW AUDYTU */}
      <section className="p-5 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border-2 border-indigo-500/55 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 text-indigo-200 font-bold text-sm uppercase tracking-wide">
            <Sparkles className="w-4 h-4 shrink-0 text-amber-300" />
            <span>
              Część VII. Końcowa Statystyka Procentowa Wszystkich 35 Ostemplowanych Punktów Audytu (Punkty 1–35)
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-md bg-indigo-950/70 border border-indigo-400/45 text-indigo-200 font-mono text-[11px]">
            Łącznie przebadano: 35 punktów
          </span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          Poniżej zestawiono pełny bilans wszystkich trzydziestu pięciu pojedynczo ostemplowanych
          punktów od 1 do 35 w dwóch uczciwych przekrojach: najpierw dla całego rejestru 35 punktów,
          a następnie w przekroju czysto fizycznym po odłożeniu na bok 8 neutralnych punktów
          zegarowych i rzutowych (⚪), które nie rozstrzygają budowy fizycznej układu.
        </p>

        {/* PRZEKRÓJ A: CAŁY REJESTR 35 PUNKTÓW */}
        <div className="space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-200">
            A. Rozkład całego rejestru (wszystkie 35 ostemplowanych punktów):
          </div>

          <div className="space-y-2 text-xs">
            <div className="p-3 rounded-xl bg-rose-950/35 border border-rose-500/50 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-rose-200">
                  🔴 Podważa spójność modelu konsensusu: 15 z 35 punktów
                </strong>
                <span className="font-mono font-bold text-rose-300 text-sm">42,9% (42,86%)</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                <div className="h-full bg-rose-500 rounded-full" style={{ width: '42.86%' }} />
              </div>
              <div className="text-[11px] text-rose-100/85">
                Punkty: 1, 3, 5, 10, 12, 15, 17, 23, 24, 25, 26, 27, 28, 29, 34.
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/50 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-amber-200">
                  🟡 Do głębszego zbadania: 11 z 35 punktów
                </strong>
                <span className="font-mono font-bold text-amber-300 text-sm">31,4% (31,43%)</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                <div className="h-full bg-amber-400 rounded-full" style={{ width: '31.43%' }} />
              </div>
              <div className="text-[11px] text-amber-100/85">
                Punkty: 4, 6, 7, 8, 11, 13, 22, 30, 31, 33, 35.
              </div>
            </div>

            <div className="p-3 rounded-xl bg-gradient-to-r from-emerald-950/35 via-amber-950/30 to-slate-900 border border-amber-400/60 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-emerald-200">
                  🟢🟡 Pomiar lokalny działa, ale nie przesądza fundamentów (ważna zagadka): 1 z 35 punktów
                </strong>
                <span className="font-mono font-bold text-emerald-300 text-sm">2,9% (2,86%)</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-amber-400 rounded-full"
                  style={{ width: '2.86%' }}
                />
              </div>
              <div className="text-[11px] text-amber-100/85">
                Punkt 19: trójkąt paralaksy powierzchniowej Księżyca z nagrania „Droga Księżyca” —
                zapisany w Dzienniku do wyjaśnienia razem z Punktem 31.
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-700 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-slate-200">
                  ⚪ Neutralny zegar cykli, geometria rzutu lub lokalna chemia powietrza: 8 z 35 punktów
                </strong>
                <span className="font-mono font-bold text-slate-300 text-sm">22,9% (22,86%)</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden">
                <div className="h-full bg-slate-400 rounded-full" style={{ width: '22.86%' }} />
              </div>
              <div className="text-[11px] text-slate-400">
                Punkty: 2, 9, 14, 16, 18, 20, 21, 32 (w tym uczciwie skorygowany Punkt 32 z notatki
                Kronikarza o prędkości cienia między Oregonem a Karoliną Południową).
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-950/15 border border-emerald-500/35 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-emerald-300">
                  🟢 Uwiarygadnia oficjalny konsensus bez łat i bez wstawiania pomiarów pod założenia: 0 z 35 punktów
                </strong>
                <span className="font-mono font-bold text-emerald-400 text-sm">0,0% (0,00%)</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: '0%' }} />
              </div>
            </div>
          </div>
        </div>

        {/* PRZEKRÓJ B: 27 MERYTORYCZNYCH TESTÓW FIZYCZNYCH */}
        <div className="p-4 rounded-xl bg-slate-950/90 border border-indigo-400/40 space-y-2 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <div className="font-bold text-indigo-200 uppercase tracking-wide text-xs">
            B. Przekrój czysto fizyczny po odjęciu 8 neutralnych punktów zegarowych i rzutowych (27 testów fundamentów):
          </div>
          <ul className="space-y-1.5 list-disc pl-5">
            <li>
              <strong className="text-rose-300">🔴 Podważa spójność modelu konsensusu:</strong>{' '}
              <strong className="text-white">15 z 27 testów — 55,6%</strong> (55,56%).
            </li>
            <li>
              <strong className="text-amber-300">🟡 Do głębszego zbadania:</strong>{' '}
              <strong className="text-white">11 z 27 testów — 40,7%</strong> (40,74%).
            </li>
            <li>
              <strong className="text-emerald-300">
                🟢🟡 Lokalny pomiar kątowy bez rozstrzygnięcia fundamentów (zagadka paralaksy — Punkt 19):
              </strong>{' '}
              <strong className="text-white">1 z 27 testów — 3,7%</strong> (3,70%).
            </li>
            <li>
              <strong className="text-emerald-400">🟢 Bezwarunkowe potwierdzenie konsensusu:</strong>{' '}
              <strong className="text-white">0 z 27 testów — 0,0%</strong> (0,00%).
            </li>
          </ul>
        </div>

        {/* PRZEKRÓJ C: WERYFIKACJA KRZYŻOWA W ZEWNĘTRZNYM AUDYCIE OBLICZENIOWYM */}
        <div className="p-4 rounded-xl bg-slate-950/90 border border-cyan-500/40 space-y-2.5 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <div className="font-bold text-cyan-200 uppercase tracking-wide text-xs">
            C. Weryfikacja krzyżowa w zewnętrznym audycie obliczeniowym (niezależne przeliczenie silnika i literatury):
          </div>
          <ul className="space-y-1.5 list-disc pl-5">
            <li>
              <strong className="text-white">Potwierdzenie naszego silnika efemeryd i zerowej trafialności czystych brył:</strong>{' '}
              niezależne przeliczenie wielomianów Czebyszewa DE440, łańcucha obrotowego Ziemi oraz osi stożków cienia wykazało średnią zgodność osi cienia z kanonami NASA rzędu{' '}
              <strong className="text-cyan-200">30 metrów dla Słońca</strong> oraz{' '}
              <strong className="text-cyan-200">61 metrów dla Księżyca</strong> w pełnej próbie 909 zaćmień dwustulecia, przy jednoczesnym pełnym potwierdzeniu wyniku{' '}
              <strong className="text-rose-300">0 na 135</strong> trafień dla czystych zaćmień Słońca oraz{' '}
              <strong className="text-rose-300">0 na 288</strong> trafień dla czystych zaćmień Księżyca bez łat.
            </li>
            <li>
              <strong className="text-white">Brak fizycznej ściany cienia w mezopauzie na 86,9 km:</strong>{' '}
              scałkowanie stycznej drogi światła w mezopauzie nad strefą równikową i zwrotnikową wykazało, że gaz i pył meteorowy zatrzymują na wysokości 86,9 km jedynie{' '}
              <strong className="text-rose-300">0,00485 procent światła</strong> (przepuszczalność 99,99515 procent), a w letnich polarnych obłokach srebrzystych około 0,99 procent (szczytowo 9,33 procent na 82,5 km). Bez niefizycznego mnożnika ponad dwadzieścia tysięcy razy mezopauza nie stanowi żadnej nieprzezroczystej przesłony.
            </li>
            <li>
              <strong className="text-white">Zgodność 30 na 35 stempli i wynik po pięciu korektach audytora:</strong>{' '}
              audytor utrzymał bez zmian 30 naszych ocen, a po pięciu przesunięciach (Punkty 5, 12, 22, 23 i 33 — wskazując m.in. różnicę w zbiorze Heralda i Sinnotta między wzrokowymi kontaktami krawędzi 80,0 i 90,4 km a pomiarami kraterów wewnętrznych 88,2 i 84,7 km oraz zapas refrakcji horyzontalnej w zjawisku Selenelion) uzyskał rozkład:{' '}
              <strong className="text-rose-300">34,3% (12/35) podważa</strong>,{' '}
              <strong className="text-amber-300">31,4% (11/35) do zbadania</strong>,{' '}
              <strong className="text-emerald-300">2,9% (1/35) zagadka paralaksy</strong>,{' '}
              <strong className="text-slate-200">31,4% (11/35) zegar neutralny</strong> oraz{' '}
              <strong className="text-emerald-400">0,0% (0/35) bezwarunkowego potwierdzenia</strong>{' '}
              (w przekroju 24 testów fizycznych: równe <strong className="text-rose-300">50,0% podważa</strong> i nadal <strong className="text-emerald-400">0,0% potwierdza bez łat</strong>).
            </li>
            <li>
              <strong className="text-white">Kontrpropozycja fizyczna audytu oraz wykryta poprawka kodu 3D:</strong>{' '}
              audyt zaproponował zastąpienie kul o ostrej krawędzi ciągłym przenoszeniem światła — stycznym patrzeniem w krawędź fotosfery Słońca sięgającą o około 521 km wyżej niż promień pionowy w zestawieniu z jedną siatką rzeźby Księżyca oraz wygaszaniem wąskiego na 46,6 sekundy łuku rąbka tarczy Słońca przez dolne 0–30 km chmur i ozonu. Nadal wymaga to jednak doświadczalnej fotometrii matrycowej w paśmie ozonu i polarymetrii obwódki cienia względem osi dipola magnetycznego, której błąd przesunięcia o 90 stopni wyłapany przez audyt został od razu naprawiony w scenie 3D.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
};
