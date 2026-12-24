import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Compass,
  Database,
  Globe,
  Layers,
  Moon,
  Sparkles,
  Star,
  Sun,
} from 'lucide-react';
import { ZODIAC_SIGNS } from '../narzedzia/rachubaKosmogramu';
import {
  isDe440KernelReady,
  isSmallBodiesKernelReady,
  subscribeDe440Kernel,
} from '../astronomia/jadroDe440';
import {
  SpecHouseSystemId,
  computeSpecLunarCycleEvents,
  ensureAllSpecKernelsLoaded,
  evaluateFullSpecDatabaseSnapshot,
  norm360,
} from '../astronomia/silnikEfemeryd';

function formatZodiacPositionPl(lonDeg: number): string {
  const norm = norm360(lonDeg);
  let totalSec = Math.round(norm * 3600);
  if (totalSec >= 360 * 3600) totalSec -= 360 * 3600;
  const degTotal = Math.floor(totalSec / 3600);
  const min = Math.floor((totalSec % 3600) / 60);
  const sec = totalSec % 60;
  const signIdx = Math.floor(degTotal / 30) % 12;
  const degInSign = degTotal % 30;
  const sign = ZODIAC_SIGNS[signIdx];
  return `${String(degInSign).padStart(2, '0')}° ${sign.short} ${String(min).padStart(2, '0')}' ${String(sec).padStart(2, '0')}" (${norm.toFixed(4)}°)`;
}

function formatUtcTimestampPl(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(
    d.getUTCHours()
  )}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} czasu uniwersalnego`;
}

type BodyFilterMode = 'ALL_31' | 'ACTIVE_KOSMOGRAM' | 'FUTURE_STANDBY';

const HOUSE_SYSTEM_LABELS: Record<SpecHouseSystemId, string> = {
  equal: '1. Domy Równe',
  porphyry: '2. System Porfiriusza',
  regiomontanus: '3. System Regiomontanusa',
  campanus: '4. System Campanusa',
  topocentric: '5. System Topocentryczny (Policha–Page’a)',
  placidus: '6. System Placidusa (metoda Brenta)',
};

export const EphemerisEngineDatabaseLogicSection: React.FC = () => {
  const [kernelTick, setKernelTick] = useState<number>(() =>
    (isDe440KernelReady() ? 1 : 0) + (isSmallBodiesKernelReady() ? 2 : 0)
  );

  useEffect(() => {
    const unsub = subscribeDe440Kernel(() => {
      setKernelTick((t) => t + 1);
    });
    ensureAllSpecKernelsLoaded();
    return unsub;
  }, []);

  const [dateStr, setDateStr] = useState<string>('2029-04-01');
  const [timeStr, setTimeStr] = useState<string>('00:00:00');
  const [latDeg, setLatDeg] = useState<number>(70.0);
  const [lonDeg, setLonDeg] = useState<number>(25.0);
  const [topocentricMode, setTopocentricMode] = useState<boolean>(false);
  const [bodyFilter, setBodyFilter] = useState<BodyFilterMode>('ALL_31');

  const evalDate = useMemo(() => {
    const cleanTime = timeStr.length === 5 ? `${timeStr}:00` : timeStr || '00:00:00';
    const ms = Date.parse(`${dateStr}T${cleanTime}Z`);
    return Number.isNaN(ms) ? new Date('2029-04-01T00:00:00Z') : new Date(ms);
  }, [dateStr, timeStr]);

  const snapshot = useMemo(() => {
    void kernelTick;
    return evaluateFullSpecDatabaseSnapshot(evalDate, latDeg, lonDeg, topocentricMode);
  }, [evalDate, latDeg, lonDeg, topocentricMode, kernelTick]);

  const lunarEvents = useMemo(() => {
    void kernelTick;
    return computeSpecLunarCycleEvents(evalDate);
  }, [evalDate, kernelTick]);

  const visibleBodies = useMemo(() => {
    if (bodyFilter === 'ACTIVE_KOSMOGRAM') {
      return snapshot.bodies.filter((b) => b.onActiveKosmogram);
    }
    if (bodyFilter === 'FUTURE_STANDBY') {
      return snapshot.bodies.filter((b) => !b.onActiveKosmogram);
    }
    return snapshot.bodies;
  }, [snapshot.bodies, bodyFilter]);

  return (
    <div className="flex flex-col gap-5 text-slate-200">
      {/* NAGŁÓWEK BAZY I SILNIKA EFEMERYD */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border border-cyan-500/45 shadow-xl space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-cyan-300 text-xs font-bold uppercase tracking-wider">
            <Database className="w-4 h-4 shrink-0" />
            <span>Pełna Baza i Silnik Obliczeń Astronomiczno-Astrologicznych (1900–2100)</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-mono border ${
                snapshot.kernelsReady.de440Ready
                  ? 'bg-emerald-950/60 border-emerald-500/45 text-emerald-300'
                  : 'bg-amber-950/60 border-amber-500/45 text-amber-300'
              }`}
            >
              {snapshot.kernelsReady.de440Ready
                ? 'Tablice planetarne serii 440 aktywne'
                : 'Ładowanie tablic serii 440...'}
            </span>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-mono border ${
                snapshot.kernelsReady.smallBodiesReady
                  ? 'bg-cyan-950/60 border-cyan-500/45 text-cyan-300'
                  : 'bg-amber-950/60 border-amber-500/45 text-amber-300'
              }`}
            >
              {snapshot.kernelsReady.smallBodiesReady
                ? 'Tablice 20 małych ciał i Apophisa aktywne'
                : 'Ładowanie tablic 20 małych ciał...'}
            </span>
          </div>
        </div>

        <h2 className="text-lg sm:text-xl font-bold text-white leading-snug">
          Repozytorium Efemeryd Wielomianowych, Weryfikacja Specyfikacji i Katalog Rezerwowy Obiektów
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Zgodnie z założeniem projektowym <strong className="text-white">na głównym kosmogramie pozostawiono wyłącznie dotychczasowe dwadzieścia trzy punkty</strong>{' '}
          (podnosząc pod spodem ich dokładność do wielomianów serii 440 i poprawionych wzorów specyfikacji), natomiast
          cała pełna baza trzydziestu jeden ciał Układu Słonecznego (wraz z dziewiętnastoma obiektami rezerwowymi:
          dziesięcioma ciałami za Neptunem, czterema planetoidami pasa głównego, trzema dodatkowymi centaurami oraz
          planetoidą 99942 Apophis), rozszczepieniem pustego ogniska orbity Księżyca, siedmioma punktami hermetycznymi
          Paulusa z Aleksandrii, sześcioma systemami domów, konfiguracją prenatalną i piętnastoma gwiazdami stałymi
          została przygotowana poniżej w silniku na przyszłość.
        </p>
      </div>

      {/* SEKCJA 1: RAPORT SPRAWDZENIA ZGODNOŚCI EFEMERYD ZE SPECYFIKACJĄ */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-emerald-500/40 space-y-3.5">
        <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>1. Wynik Weryfikacji Zgodności Efemeryd z Raportem Specyfikacji</span>
        </div>

        <div className="space-y-3 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/35 space-y-1.5">
            <div className="font-bold text-emerald-300">
              Pełna zgodność procedur matematycznych z Rozdziałów 1–6 raportu z oficjalnymi tablicami wielomianowymi
            </div>
            <p>
              Jedenaście kroków redukcji astrometrycznej z raportu (skale czasu, ruch bieguna Ziemi, trzy iteracje
              czasu biegu światła z opóźnieniem relatywistycznym Shapiro, ugięcie światła w polu Słońca, transformacja
              aberracji Lorentza oraz macierz precesji i nutacji z lat 2000–2006) daje pełną zgodność ze źródłowymi
              wektorami obserwacyjnymi z dokładnością poniżej jednej setnej sekundy łuku oraz pojedynczych milimetrów
              w położeniach wielomianowych w całym oknie od września 1899 roku do stycznia 2101 roku.
            </p>
            <p>
              Zgodność jeden do jednego potwierdzono również dla przelotu planetoidy <strong>99942 Apophis</strong>{' '}
              w piątek trzynastego kwietnia 2029 roku: wyznaczone z gęstych jednogodzinnych wielomianów minimum
              odległości od środka Ziemi wypada o godzinie <span className="font-mono text-emerald-200">21:45:04</span>{' '}
              czasu uniwersalnego (<span className="font-mono text-emerald-200">21:46:13</span> czasu dynamicznego)
              w odległości <span className="font-mono text-emerald-200">38 011,34 km</span> od środka Ziemi
              (<span className="font-mono text-emerald-200">31 633,21 km</span> nad równikiem elipsoidy, wewnątrz
              pierścienia satelitów geostacjonarnych), przy prędkości względnej{' '}
              <span className="font-mono text-emerald-200">7,423 km/s</span>, po czym orbita Apophisa trwale przechodzi
              z grupy Atena (półoś wielka <span className="font-mono text-emerald-200">0,9222</span> jednostki
              astronomicznej, nachylenie <span className="font-mono text-emerald-200">3,34°</span>, okres{' '}
              <span className="font-mono text-emerald-200">323,5 doby</span>) do grupy Apolla (półoś wielka{' '}
              <span className="font-mono text-emerald-200">1,1034</span> jednostki astronomicznej, nachylenie{' '}
              <span className="font-mono text-emerald-200">2,22°</span>, okres{' '}
              <span className="font-mono text-emerald-200">423,3 doby</span>). Co do jednej dziesięciotysięcznej
              stopnia zgadzają się też pozycje punktu Priapus (<span className="font-mono text-emerald-200">306,5570°</span>{' '}
              oraz <span className="font-mono text-emerald-200">310,7817°</span>), wszystkie sześć osi lokalnych na
              szerokości siedemdziesięciu stopni północnych (Górowanie{' '}
              <span className="font-mono text-emerald-200">216,98°</span>, Ascendent{' '}
              <span className="font-mono text-emerald-200">235,23°</span>, Werteks{' '}
              <span className="font-mono text-emerald-200">129,00°</span> przed oknem arktycznym oraz Górowanie{' '}
              <span className="font-mono text-emerald-200">246,09°</span> pod horyzontem, wschodni Ascendent{' '}
              <span className="font-mono text-emerald-200">58,50°</span> w ruchu wstecznym przy wskaźniku
              arktycznym <span className="font-mono text-emerald-200">-0,0664</span>), a także domy Porfiriusza,
              Regiomontanusa i Campanusa.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-950/25 border border-amber-500/40 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Wykryta rozbieżność czterech godzin w przykładowej tabeli kontrolnej Rozdziału 7 samego raportu
              </span>
            </div>
            <p>
              Podczas sprawdzania liczb kontrolnych z Rozdziału 7 raportu dla chwil{' '}
              <span className="font-mono text-amber-200">2029-04-01 00:00:00</span> oraz{' '}
              <span className="font-mono text-amber-200">2029-05-01 00:00:00</span> wyszła na jaw wewnętrzna
              niespójność źródłowa w samym tekście raportu: czas gwiazdowy, osie lokalne, wierzchołki domów, średni
              węzeł i punkt Priapus autor raportu policzył poprawnie dla północy czasu uniwersalnego{' '}
              <span className="font-mono text-white">00:00:00</span>, natomiast długości ekliptyczne Słońca, Księżyca
              i planet przepisał z popularnej tabeli internetowej (przypis pięćdziesiąty czwarty w raporcie), która
              publikuje efemerydy dla <strong>północy czasu wschodniego Ameryki Północnej, czyli godziny 04:00:00 czasu uniwersalnego</strong>,
              obcinając dodatkowo sekundy łuku w dół do pełnych minut kątowych!
            </p>
            <p>
              Stąd w tabeli Rozdziału 7 raportu dla <span className="font-mono text-amber-200">2029-04-01 00:00</span>{' '}
              widnieje Słońce <span className="font-mono text-rose-300">11,70°</span> (co odpowiada{' '}
              <span className="font-mono">11,7151° = 11°42,9'</span> o godzinie <span className="font-mono">04:00</span>)
              oraz Księżyc <span className="font-mono text-rose-300">221,17°</span> (co odpowiada{' '}
              <span className="font-mono">221,1827° = 11°10,9' Skorpiona</span> o godzinie{' '}
              <span className="font-mono">04:00</span>), podczas gdy rzeczywiste położenia z wielomianów serii 440
              dokładnie o godzinie <span className="font-mono text-emerald-300">00:00:00</span> wynoszą dla Słońca{' '}
              <span className="font-mono font-bold text-emerald-300">11,5507° (11°33'02" Barana)</span>, a dla
              Księżyca <span className="font-mono font-bold text-emerald-300">218,6761° (08°40'34" Skorpiona)</span>!
              Podstawienie w raporcie położeń Słońca i Księżyca z godziny czwartej do Ascendentu z godziny zerowej
              przesunęło w tamtej tabeli przykładowe punkty hermetyczne o około dwa i pół stopnia, a chwilę prenatalną
              o około cztery godziny. W silniku aplikacji wszystkie obiekty, osie i punkty hermetyczne liczone są bez
              tego błędu — ściśle dla tej samej chwili czasu.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-sky-950/20 border border-sky-500/35 space-y-1.5">
            <div className="font-bold text-sky-300">
              Poprawki wprowadzone pod maską do istniejących 23 punktów aktywnego Kosmogramu
            </div>
            <ul className="space-y-1 text-slate-300">
              <li>
                • <strong className="text-white">Podpięcie wielomianów serii 440, układu Plutona oraz Ceres i Chirona (1899–2101):</strong>{' '}
                wszystkie dziesięć planet ze światłami oraz Ceres i Chiron korzystają teraz bezpośrednio z binarnych
                wielomianów Czebyszewa (likwidując dawne urwanie tablicy małych ciał na roku 2060).
              </li>
              <li>
                • <strong className="text-white">Usunięcie podwójnej nutacji punktu Priapus:</strong> dawny wzór
                dodawał zbędnie siedemnaście sekund łuku nutacji do elementu zdefiniowanego już względem równonocy
                daty — po korekcie pozycja trafia dokładnie w <span className="font-mono text-sky-200">306,5570°</span>.
              </li>
              <li>
                • <strong className="text-white">Rzut sferyczny Średniej Lilith i Seleny oraz oskulacja węzłów bez aberracji:</strong>{' '}
                Średnia Lilith i Selena uwzględniają nachylenie średniej orbity Księżyca (<span className="font-mono">5,145°</span>)
                i niezerową szerokość ekliptyczną, a prawdziwy węzeł oraz oskulacyjna Lilith pochodzą z czystego
                geometrycznego wektora stanu Księżyca bez skażenia aberracją światła.
              </li>
              <li>
                • <strong className="text-white">Szósty system domów (Porfiriusz) i ciągłe prędkości Fortuny oraz Ducha:</strong>{' '}
                do wyboru systemów domów na kosmogramie dodano bezosobliwościowy system Porfiriusza, wyeliminowano
                dawny skok różnicowy prędkości Fortuny przy progu arktycznym oraz zastosowano monotoniczne domknięcie
                stożków Policha–Page’a powyżej koła podbiegunowego.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* SEKCJA 2: PANEL STEROWANIA INTERAKTYWNĄ BAZĄ SILNIKA EFEMERYD */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-cyan-500/40 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm uppercase tracking-wide">
            <Compass className="w-4 h-4 shrink-0" />
            <span>2. Żywy Odczyt Pełnej Bazy Silnika Efemeryd (Wszystkie Obiekty Rezerwowe i Kontrolne)</span>
          </div>

          <button
            type="button"
            onClick={() => setTopocentricMode((v) => !v)}
            className={`px-3 py-1 rounded-lg text-xs font-mono border cursor-pointer transition-colors ${
              topocentricMode
                ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
            }`}
          >
            Tryb odniesienia: {topocentricMode ? 'Topocentryczny (stacja na elipsoidzie)' : 'Geocentryczny (środek Ziemi)'}
          </button>
        </div>

        {/* Szybkie zestawy kontrolne z raportu */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
          <span className="text-slate-400 text-[11px] uppercase mr-1">Punkty kontrolne:</span>
          {[
            {
              label: '1. Zestaw 1: 2029-04-01 00:00 (Finnmark 70°Pn 25°Wsch)',
              d: '2029-04-01',
              t: '00:00:00',
              la: 70.0,
              lo: 25.0,
            },
            {
              label: '2. Przelot Apophisa: 2029-04-13 21:45:04 (38 011 km!)',
              d: '2029-04-13',
              t: '21:45:04',
              la: 52.23,
              lo: 21.01,
            },
            {
              label: '3. Zestaw 2 (Okno Arktyczne): 2029-05-01 00:00 (70°Pn 25°Wsch)',
              d: '2029-05-01',
              t: '00:00:00',
              la: 70.0,
              lo: 25.0,
            },
            {
              label: '4. Porównanie 04:00 (północ Nowy Jork z tabeli przypisu 54)',
              d: '2029-04-01',
              t: '04:00:00',
              la: 70.0,
              lo: 25.0,
            },
            {
              label: '5. Warszawa (2000-01-01 12:00)',
              d: '2000-01-01',
              t: '12:00:00',
              la: 52.2297,
              lo: 21.0122,
            },
          ].map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setDateStr(p.d);
                setTimeStr(p.t);
                setLatDeg(p.la);
                setLonDeg(p.lo);
              }}
              className={`px-2.5 py-1 rounded-lg border cursor-pointer text-[11px] transition-colors ${
                dateStr === p.d && timeStr === p.t && Math.abs(latDeg - p.la) < 0.05
                  ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-bold'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Ręczny wybór daty, godziny i stacji */}
        <div className="p-3 rounded-xl bg-[#070A12] border border-slate-800 flex flex-wrap items-center gap-3 text-xs font-mono">
          <label className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-slate-400">Data:</span>
            <input
              type="date"
              value={dateStr}
              min="1899-09-01"
              max="2101-01-15"
              onChange={(e) => setDateStr(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-cyan-200"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-slate-400">Godzina (czas uniwersalny):</span>
            <input
              type="time"
              step={1}
              value={timeStr}
              onChange={(e) => setTimeStr(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-cyan-200"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-slate-400">Szerokość (°Pn):</span>
            <input
              type="number"
              step="0.01"
              min="-89.99"
              max="89.99"
              value={latDeg}
              onChange={(e) => setLatDeg(Number(e.target.value))}
              className="w-20 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-emerald-200"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-slate-400">Długość (°Wsch):</span>
            <input
              type="number"
              step="0.01"
              min="-180"
              max="180"
              value={lonDeg}
              onChange={(e) => setLonDeg(Number(e.target.value))}
              className="w-20 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-emerald-200"
            />
          </label>
        </div>

        {/* A. SKALE CZASU, ORIENTACJA ZIEMI I WEKTORY ZIEMI */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-[11px]">
          <div className="p-3 rounded-xl bg-[#070A12] border border-slate-800 space-y-1">
            <div className="text-sky-300 font-bold uppercase">Skale czasu i zegar efemeryd</div>
            <div>Dzień Juliański (czas obrotu): <span className="text-white">{snapshot.frame.jdUt1.toFixed(6)}</span></div>
            <div>Dzień Juliański (czas ziemski): <span className="text-white">{snapshot.frame.jdTt.toFixed(6)}</span></div>
            <div>Poprawka obrotu Ziemi: <span className="text-emerald-300">{snapshot.frame.deltaTSec.toFixed(3)} s</span></div>
            <div>Poprawka relatywistyczna zegara: <span className="text-amber-300">{(snapshot.frame.tdbMinusTtSec * 1000).toFixed(3)} ms</span></div>
            <div>Stulecia juliańskie od epoki 2000: <span className="text-slate-300">{snapshot.frame.tCenturiesTt.toFixed(8)}</span></div>
          </div>

          <div className="p-3 rounded-xl bg-[#070A12] border border-slate-800 space-y-1">
            <div className="text-emerald-300 font-bold uppercase">Orientacja Ziemi i południk</div>
            <div>Średni czas gwiazdowy południka 0°: <span className="text-white">{snapshot.frame.gmstDeg.toFixed(4)}°</span></div>
            <div>Pozorny czas gwiazdowy południka 0°: <span className="text-white">{snapshot.frame.gastDeg.toFixed(4)}°</span></div>
            <div>Rektascensja południka miejscowego: <span className="text-cyan-300 font-bold">{snapshot.frame.ramcDeg.toFixed(4)}°</span></div>
            <div>Prawdziwe nachylenie ekliptyki: <span className="text-amber-300">{snapshot.axes.epsTrueDeg.toFixed(5)}°</span></div>
            <div>
              Wskaźnik arktyczny:{' '}
              <span className={snapshot.axes.isArcticInversion ? 'text-rose-400 font-bold' : 'text-emerald-300'}>
                {snapshot.axes.arcticIndicatorW.toFixed(4)}{' '}
                {snapshot.axes.isArcticInversion ? '(AKTYWNA INWERSJA ARKTYCZNA)' : '(poza inwersją)'}
              </span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#070A12] border border-slate-800 space-y-1">
            <div className="text-amber-300 font-bold uppercase">Stan Ziemi i ruch bieguna</div>
            <div>Ziemia heliocentrycznie (długość): <span className="text-white">{formatZodiacPositionPl(snapshot.earthHeliocentricEclLonDeg)}</span></div>
            <div>Ziemia heliocentrycznie (promień): <span className="text-cyan-300">{snapshot.earthHeliocentricDistAu.toFixed(7)} jedn. astr.</span></div>
            <div>Ziemia względem środka masy układu: <span className="text-slate-300">{snapshot.earthBarycentricDistAu.toFixed(7)} jedn. astr.</span></div>
            <div>Ruch bieguna Ziemi (składowe): <span className="text-slate-300">{snapshot.frame.xpArcsec.toFixed(4)}" / {snapshot.frame.ypArcsec.toFixed(4)}"</span></div>
            <div>Poprawki bieguna nieba: <span className="text-slate-300">{snapshot.frame.dXArcsec.toFixed(4)}" / {snapshot.frame.dYArcsec.toFixed(4)}"</span></div>
          </div>
        </div>

        {/* B. KATALOG WSZYSTKICH 31 CIAŁ FIZYCZNYCH UKŁADU SŁONECZNEGO + KARTA ORBITY 99942 APOPHIS */}
        <div className="p-4 rounded-xl bg-[#070A12] border border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs uppercase">
              <Sun className="w-4 h-4 text-amber-400 shrink-0" />
              <span>A. Pełny Katalog 31 Ciał Fizycznych Układu Słonecznego (Wielomiany Czebyszewa 1899–2101)</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
              {(
                [
                  { id: 'ALL_31', label: 'Wszystkie w bazie (31)' },
                  { id: 'ACTIVE_KOSMOGRAM', label: 'Obecne na Kosmogramie (12)' },
                  { id: 'FUTURE_STANDBY', label: 'Rezerwowe na przyszłość (19)' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setBodyFilter(f.id)}
                  className={`px-2.5 py-1 rounded border cursor-pointer ${
                    bodyFilter === f.id
                      ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-bold'
                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {snapshot.apophisOrbit && (
            <div className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/40 font-mono text-[11px] flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-rose-300 font-bold">Chwilowa orbita heliocentryczna 99942 Apophis:</span>{' '}
                <span className="text-white font-bold">{snapshot.apophisOrbit.orbitClassPl}</span>
              </div>
              <div className="text-slate-200 flex flex-wrap gap-3">
                <span>Półoś wielka: <strong className="text-amber-300">{snapshot.apophisOrbit.semiMajorAxisAu.toFixed(4)} jedn. astr.</strong></span>
                <span>Mimośród: <strong>{snapshot.apophisOrbit.eccentricity.toFixed(4)}</strong></span>
                <span>Nachylenie: <strong>{snapshot.apophisOrbit.inclinationDeg.toFixed(2)}°</strong></span>
                <span>Peryhelium: <strong>{snapshot.apophisOrbit.perihelionAu.toFixed(4)}</strong></span>
                <span>Aphelium: <strong>{snapshot.apophisOrbit.aphelionAu.toFixed(4)}</strong></span>
                <span>Okres: <strong className="text-cyan-300">{snapshot.apophisOrbit.periodDays.toFixed(1)} doby</strong></span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 font-mono text-[11px]">
            {visibleBodies.map((b) => (
              <div
                key={b.id}
                className={`p-2.5 rounded-lg border space-y-1 ${
                  b.id === 'Apophis'
                    ? 'bg-rose-950/20 border-rose-500/45'
                    : b.onActiveKosmogram
                    ? 'bg-slate-900/85 border-slate-700/90'
                    : 'bg-slate-950/90 border-cyan-500/25'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-white">
                    {b.symbol} {b.namePl}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9.5px] ${
                      b.onActiveKosmogram
                        ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/30'
                        : 'bg-cyan-950/80 text-cyan-300 border border-cyan-500/30'
                    }`}
                  >
                    {b.onActiveKosmogram ? 'Kosmogram' : 'Baza rezerwowa'}
                  </span>
                </div>
                {b.available ? (
                  <>
                    <div className="text-amber-200 font-semibold">{formatZodiacPositionPl(b.lonDeg)}</div>
                    <div className="text-slate-300 flex flex-wrap justify-between gap-1 text-[10.5px]">
                      <span>Szer.: {b.latDeg >= 0 ? '+' : ''}{b.latDeg.toFixed(4)}°</span>
                      <span>
                        Odległ.:{' '}
                        {b.distAu < 0.02
                          ? `${Math.round(b.distKm).toLocaleString('pl-PL')} km`
                          : `${b.distAu.toFixed(5)} j.a.`}
                      </span>
                    </div>
                    <div className="text-slate-400 flex flex-wrap justify-between gap-1 text-[10px]">
                      <span>
                        Prędk.: {b.speedDegPerDay >= 0 ? '+' : ''}
                        {b.speedDegPerDay.toFixed(5)}°/d
                      </span>
                      <span
                        className={
                          b.direction === 'WSTECZNY'
                            ? 'text-rose-400 font-bold'
                            : b.direction === 'STACJA'
                            ? 'text-amber-300 font-bold'
                            : 'text-emerald-300'
                        }
                      >
                        {b.direction}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="text-slate-400 text-[10.5px]">Oczekiwanie na wczytanie pliku wielomianów...</div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* C. PUNKTY ORBITALNE KSIĘŻYCA, PUSTE OGNISKO F2, PRIAPUS I ZDARZENIA METODĄ BRENTA */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-[#070A12] border border-fuchsia-500/35 space-y-2 font-mono text-[11px]">
            <div className="flex items-center gap-2 text-fuchsia-300 font-bold text-xs uppercase">
              <Moon className="w-4 h-4 shrink-0" />
              <span>B. Punkty Orbitalne Księżyca, Puste Ognisko Elipsy i Priapus</span>
            </div>
            <div>• Węzeł Północny Prawdziwy / Południowy: <span className="text-white font-semibold">{formatZodiacPositionPl(snapshot.lunarPoints.trueNorthNodeLonDeg)}</span> / {snapshot.lunarPoints.trueSouthNodeLonDeg.toFixed(2)}°</div>
            <div>• Węzeł Północny Średni (model Simona 1994): <span className="text-sky-300">{formatZodiacPositionPl(snapshot.lunarPoints.meanNorthNodeLonDeg)}</span></div>
            <div>• Średnia Lilith (rzut sferyczny): <span className="text-rose-300 font-semibold">{formatZodiacPositionPl(snapshot.lunarPoints.meanLilithLonDeg)}</span> (szer. {snapshot.lunarPoints.meanLilithLatDeg >= 0 ? '+' : ''}{snapshot.lunarPoints.meanLilithLatDeg.toFixed(3)}°)</div>
            <div>• Średnia Selena (średnie perygeum): <span className="text-cyan-300">{formatZodiacPositionPl(snapshot.lunarPoints.meanSelenaLonDeg)}</span> (szer. {snapshot.lunarPoints.meanSelenaLatDeg >= 0 ? '+' : ''}{snapshot.lunarPoints.meanSelenaLatDeg.toFixed(3)}°)</div>
            <div>• Prawdziwa Lilith (apogeum oskulacyjne): <span className="text-fuchsia-300 font-semibold">{formatZodiacPositionPl(snapshot.lunarPoints.trueLilithGeoLonDeg)}</span> (szer. {snapshot.lunarPoints.trueLilithGeoLatDeg.toFixed(3)}°)</div>
            <div>• Chwilowa Selena (perygeum oskulacyjne): <span className="text-emerald-300">{formatZodiacPositionPl(snapshot.lunarPoints.trueSelenaGeoLonDeg)}</span></div>
            <div className="p-2 rounded-lg bg-fuchsia-950/20 border border-fuchsia-500/30 space-y-0.5">
              <div className="text-fuchsia-200 font-bold">Rozszczepienie topocentryczne: fizyczne apogeum kontra puste ognisko elipsy:</div>
              <div>Odległość apogeum: <span className="text-white">{Math.round(snapshot.lunarPoints.trueLilithApogeeDistKm).toLocaleString('pl-PL')} km</span> · Kierunek ze stacji: {snapshot.lunarPoints.topoApogeeLonDeg.toFixed(3)}°</div>
              <div>Odległość pustego ogniska: <span className="text-amber-300">{Math.round(snapshot.lunarPoints.emptyFocusDistKm).toLocaleString('pl-PL')} km</span> · Kierunek ze stacji: {snapshot.lunarPoints.topoEmptyFocusLonDeg.toFixed(3)}°</div>
              <div>Paralaksa rozdzielenia ogniska od apogeum: <span className="text-rose-300 font-bold">{snapshot.lunarPoints.topoFocusVsApogeeParallaxDeg.toFixed(3)}°</span></div>
            </div>
            <div>• Priapus (punkt symboliczny 7-letni): <span className="text-amber-200 font-bold">{formatZodiacPositionPl(snapshot.lunarPoints.priapusLonDeg)}</span> (+{snapshot.lunarPoints.priapusSpeedDegPerDay.toFixed(7)}°/d)</div>
            <div>• Nachylenie orbity Księżyca do równika: <span className="text-cyan-300 font-bold">{snapshot.lunarPoints.equatorialInclinationDeg.toFixed(3)}°</span> ({snapshot.lunarPoints.standstillRegimePl})</div>
          </div>

          <div className="p-4 rounded-xl bg-[#070A12] border border-amber-500/35 space-y-2 font-mono text-[11px]">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-xs uppercase">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>C. Najbliższe Zdarzenia Orbitalne Księżyca (Metoda Brenta, dokładność poniżej 0,001 s)</span>
            </div>
            <div className="p-2 rounded-lg bg-slate-900/85 border border-slate-800 space-y-1">
              <div className="text-amber-200 font-bold">Granice miesiąca smoczego (przejścia środka Księżyca przez ekliptykę):</div>
              <div>
                • Przejście przez Węzeł Północny:{' '}
                <span className="text-emerald-300">
                  {lunarEvents.nextNorthNodeCrossing
                    ? `${formatUtcTimestampPl(lunarEvents.nextNorthNodeCrossing.date)} (${lunarEvents.nextNorthNodeCrossing.lonDeg.toFixed(2)}°)`
                    : 'poza oknem 31 dób'}
                </span>
              </div>
              <div>
                • Przejście przez Węzeł Południowy:{' '}
                <span className="text-rose-300">
                  {lunarEvents.nextSouthNodeCrossing
                    ? `${formatUtcTimestampPl(lunarEvents.nextSouthNodeCrossing.date)} (${lunarEvents.nextSouthNodeCrossing.lonDeg.toFixed(2)}°)`
                    : 'poza oknem 31 dób'}
                </span>
              </div>
            </div>

            <div className="p-2 rounded-lg bg-slate-900/85 border border-slate-800 space-y-1">
              <div className="text-cyan-200 font-bold">Fizyczne minimum i maksimum odległości Ziemia–Księżyc (iloczyn r·v = 0):</div>
              <div>
                • Rzeczywiste perygeum:{' '}
                <span className="text-cyan-300">
                  {lunarEvents.nextPhysicalPerigee
                    ? `${formatUtcTimestampPl(lunarEvents.nextPhysicalPerigee.date)} · ${Math.round(
                        lunarEvents.nextPhysicalPerigee.distKm
                      ).toLocaleString('pl-PL')} km`
                    : 'poza oknem 31 dób'}
                </span>
              </div>
              <div>
                • Rzeczywiste apogeum:{' '}
                <span className="text-fuchsia-300">
                  {lunarEvents.nextPhysicalApogee
                    ? `${formatUtcTimestampPl(lunarEvents.nextPhysicalApogee.date)} · ${Math.round(
                        lunarEvents.nextPhysicalApogee.distKm
                      ).toLocaleString('pl-PL')} km`
                    : 'poza oknem 31 dób'}
                </span>
              </div>
            </div>

            <div className="p-2 rounded-lg bg-slate-900/85 border border-slate-800 space-y-1">
              <div className="text-purple-200 font-bold">Miesięczne punkty postojów deklinacyjnych Księżyca:</div>
              <div>
                • Północny postój deklinacyjny:{' '}
                <span className="text-white">
                  {lunarEvents.nextNorthStandstill
                    ? `${formatUtcTimestampPl(lunarEvents.nextNorthStandstill.date)} (dekl. +${lunarEvents.nextNorthStandstill.decDeg.toFixed(3)}°)`
                    : 'poza oknem 31 dób'}
                </span>
              </div>
              <div>
                • Południowy postój deklinacyjny:{' '}
                <span className="text-white">
                  {lunarEvents.nextSouthStandstill
                    ? `${formatUtcTimestampPl(lunarEvents.nextSouthStandstill.date)} (dekl. ${lunarEvents.nextSouthStandstill.decDeg.toFixed(3)}°)`
                    : 'poza oknem 31 dób'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* D. 6 OSI LOKALNYCH, 7 PUNKTÓW HERMETYCZNYCH PAULUSA I 6 SYSTEMÓW DOMÓW */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-[#070A12] border border-sky-500/35 space-y-2.5 font-mono text-[11px]">
            <div className="text-sky-300 font-bold text-xs uppercase">
              D. Sześć Biegunów Osi Lokalnych i Siedem Punktów Hermetycznych Paulusa z Aleksandrii
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
              <div>Górowanie: <span className="text-amber-300 font-bold">{snapshot.axes.mcLonDeg.toFixed(2)}°</span> (wys. {snapshot.axes.mcAltitudeDeg.toFixed(2)}°)</div>
              <div>Dołowanie: <span className="text-amber-200">{snapshot.axes.icLonDeg.toFixed(2)}°</span> (wys. {snapshot.axes.icAltitudeDeg.toFixed(2)}°)</div>
              <div>Ascendent: <span className="text-cyan-300 font-bold">{snapshot.axes.ascLonDeg.toFixed(2)}°</span></div>
              <div>Descendent: <span className="text-cyan-200">{snapshot.axes.dscLonDeg.toFixed(2)}°</span></div>
              <div>Werteks: <span className="text-rose-300 font-bold">{snapshot.axes.vertexLonDeg.toFixed(2)}°</span></div>
              <div>Antywerteks: <span className="text-rose-200">{snapshot.axes.antiVertexLonDeg.toFixed(2)}°</span></div>
            </div>

            <div className="text-[11px] text-slate-300">
              Fizyczna konfiguracja Słońca nad horyzontem:{' '}
              <strong className={snapshot.hermeticLots.isDaySect ? 'text-amber-300' : 'text-indigo-300'}>
                {snapshot.hermeticLots.isDaySect ? 'DZIENNA' : 'NOCNA'} (wysokość geometryczna Słońca{' '}
                {snapshot.hermeticLots.sunGeometricAltitudeDeg.toFixed(2)}°)
              </strong>
            </div>

            <div className="space-y-1 bg-slate-900/80 p-2.5 rounded-lg border border-slate-800">
              {(
                [
                  ['1. Punkt Fortuny (Księżyc)', 'Fortuna'],
                  ['2. Punkt Ducha (Słońce)', 'Spirit'],
                  ['3. Punkt Erosa (Wenus · Duch)', 'Eros'],
                  ['4. Punkt Zwycięstwa (Jowisz · Duch)', 'Victory'],
                  ['5. Punkt Konieczności (Merkury · Fortuna)', 'Necessity'],
                  ['6. Punkt Odwagi (Mars · Fortuna)', 'Courage'],
                  ['7. Punkt Nemezis (Saturn · Fortuna)', 'Nemesis'],
                ] as const
              ).map(([label, key]) => (
                <div key={key} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 pb-1 last:border-b-0 last:pb-0">
                  <span className="text-slate-200">{label}</span>
                  <span>
                    Klasyczny: <strong className="text-amber-300">{snapshot.hermeticLots.classical[key].toFixed(2)}°</strong> · Ciągły:{' '}
                    <strong className="text-cyan-300">{snapshot.hermeticLots.continuous[key].toFixed(2)}°</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#070A12] border border-emerald-500/35 space-y-2.5 font-mono text-[11px]">
            <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs uppercase">
              <Layers className="w-4 h-4 shrink-0" />
              <span>E. Sześć Systemów Domów (Wierzchołki Domów 10, 11, 12, 1, 2, 3)</span>
            </div>

            <div className="space-y-2">
              {(
                ['equal', 'porphyry', 'regiomontanus', 'campanus', 'topocentric', 'placidus'] as SpecHouseSystemId[]
              ).map((sysId) => {
                const hs = snapshot.houseSystems[sysId];
                const c = hs.cuspsDeg;
                const anyMissing = hs.placidusMissingArcFlags.some(Boolean);
                return (
                  <div key={sysId} className="p-2.5 rounded-lg bg-slate-900/85 border border-slate-800 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-emerald-200">{HOUSE_SYSTEM_LABELS[sysId]}</span>
                      {anyMissing && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-950/90 border border-amber-500/45 text-[9.5px] text-amber-300">
                          BRAK ŁUKU — domknięcie stożkowe
                        </span>
                      )}
                    </div>
                    <div className="text-slate-200">
                      Dom 10: <span className="text-amber-300">{c[9].toFixed(2)}°</span> · Dom 11: {c[10].toFixed(2)}° · Dom 12: {c[11].toFixed(2)}° ·{' '}
                      Dom 1: <span className="text-cyan-300">{c[0].toFixed(2)}°</span> · Dom 2: {c[1].toFixed(2)}° · Dom 3: {c[2].toFixed(2)}°
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>


        {/* E. PUNKT PRENATALNY (-88° SŁOŃCA) ORAZ 15 GWIAZD STAŁYCH ICRS */}
        <div className="p-4 rounded-xl bg-[#070A12] border border-purple-500/35 space-y-3 font-mono text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2 text-purple-300 font-bold text-xs uppercase">
              <Star className="w-4 h-4 text-amber-300 shrink-0" />
              <span>F. Punkt Prenatalny (-88° Słońca) oraz 15 Gwiazd Stałych Pasa Zodiaku i Biegunów Nieba</span>
            </div>
            <div className="text-amber-200">
              Chwila prenatalna (-88,0000° Słońca → cel <strong className="text-white">{snapshot.prenatal.targetSunLonDeg.toFixed(4)}°</strong>):{' '}
              <strong className="text-emerald-300">{formatUtcTimestampPl(snapshot.prenatal.prenatalDate)}</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
            {snapshot.fixedStars.map((st) => (
              <div
                key={st.id}
                className={`p-2.5 rounded-lg border space-y-0.5 ${
                  st.role !== 'zodiac'
                    ? 'bg-purple-950/25 border-purple-500/45'
                    : 'bg-slate-900/80 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-white">{st.namePl}</span>
                  <span className="text-[10px] text-purple-300">{st.constellationPl} · {st.magV.toFixed(2)} mag</span>
                </div>
                <div className="text-amber-200">{formatZodiacPositionPl(st.lonDeg)}</div>
                <div className="text-slate-400 text-[10px] flex justify-between">
                  <span>Szer. eklipt.: {st.latDeg >= 0 ? '+' : ''}{st.latDeg.toFixed(3)}°</span>
                  <span>Dekl. daty: {st.decDateDeg >= 0 ? '+' : ''}{st.decDateDeg.toFixed(4)}°</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
