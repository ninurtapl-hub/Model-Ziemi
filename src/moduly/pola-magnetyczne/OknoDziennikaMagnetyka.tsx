import { useEffect, useState } from 'react';
import { BookOpen, X, Copy, Check, Download, ExternalLink } from 'lucide-react';

export interface JournalSectionItem {
  title: string;
  detail: string;
}

export const MAGNETYK_WORKSHOP_LINKS = [
  {
    role: 'Kierownik — główny model astronawigacyjny i księga Logiki',
    url: 'https://model-astrologiczny1.ai.studio',
  },
  {
    role: 'Geodeta — generator kartograficzny wklęsłego dysku Ziemi',
    url: 'https://generator-kartograficzny-wkl-s-ego-dysku-ziemi.ai.studio',
  },
  {
    role: 'Magnetyk — symulator pól magnetycznych, optyki i wirów ośrodka',
    url: 'https://maglab-2d-3d-symulator-pl-magnetycznych-i-izolin.ai.studio',
  },
];

export const CURRENT_ASSUMPTIONS: JournalSectionItem[] = [
  {
    title: 'Biegunowość przepływu w ciągłej matrycy',
    detail:
      'Czerwony biegun oznacza źródło wypływu i tłoczenia ciśnienia w ośrodek (biegun dodatni), natomiast niebieski biegun oznacza strefę zasysania i odpływu dośrodkowego (biegun ujemny). Przestrzeń między źródłami traktujemy jako ciągłą, sprężystą matrycę przenoszącą napięcie i skręt wirowy.',
  },
  {
    title: 'Płaszczyzna równowagi bezwładnościowej zamiast zderzania kul',
    detail:
      'Między biegunami tworzy się jasna strefa zerowego gradientu poprzecznego (ściana bezwładności dielektrycznej), badana równolegle na stole zawiesiny magnetycznej, na ławie laserowej, na szkle prążkowanym oraz w przestrzennych splotach toroidalnych.',
  },
  {
    title: 'Roboczy bilans ciśnień układu słoneczno-ziemskiego',
    detail:
      'Wspólnie z modelem Kierownika testujemy hipotezę roboczą, w której górne ruchome ogniska (Słońce wraz z Wenus i Merkurym) działają jak dodatnie źródła tłoczące bez własnego bieguna ujemnego, a poddyskowe Serce Ziemi (Priapus) pod Otwartym Okiem Północy stanowi główny biegun ujemny zasysający ośrodek w dół i utrzymujący otwartą gardziel wirową.',
  },
  {
    title: 'Monopole z kanałów rozpadu jądrowego',
    detail:
      'Badamy powiązanie asymetrii parzystości i skrętności emisji w przemianach jądrowych (przemiana beta minus, beta plus, wychwyt elektronu, kaskady alfa oraz samorzutne rozszczepienie) z trwałym jednobiegunowym wypływem lub zasysaniem pola.',
  },
];

export const RECENT_CHANGES: JournalSectionItem[] = [
  {
    title: 'Wpięcie warsztatu Magnetyka jako siódmego działu w Modelu Ziemi',
    detail:
      'Połączono pełne laboratorium pól magnetycznych, optyki zawiesiny i wirów przestrzennych z główną aplikacją jako niezależny moduł Pola Magnetyczne (src/moduly/pola-magnetyczne/), oczyszczono martwy kod i w pełni spolszczono wszystkie nazwy plików oraz napisy.',
  },
  {
    title: 'Ujednolicenie znaków biegunów i barw na Matrycy Podstawowej',
    detail:
      'Odwrócono i wyrównano konwencję wszystkich magnesów (punktowych pionowych, okrągłych i sztabkowych) tak, aby kolor czerwony zawsze oznaczał wypływ dodatni, a niebieski zasysanie ujemne, z pełnym nasyceniem barwnych pasm.',
  },
  {
    title: 'Dwukrotne poszerzenie stołu Matrycy Podstawowej w poziomie',
    detail:
      'Rozszerzono obszar roboczy matrycy płaskiej do proporcji dwa do jednego (czterysta na dwieście milimetrów, siatka pięćset dwadzieścia na dwieście sześćdziesiąt węzłów), aby swobodnie układać wielobiegunowe łańcuchy i przekroje misy.',
  },
  {
    title: 'Stabilizacja płótna w obu modułach przestrzennych',
    detail:
      'Usunięto zapętlenie powiadomień obserwatora rozmiaru w widokach przestrzennych orbitali oraz wirów biegunowych poprzez oddzielenie rozmiaru bufora rysowania od stylów ramki i synchronizację z klatką odświeżania.',
  },
  {
    title: 'Przekazanie pięciu hipotez roboczych o Księżycu i gardzielach do Logiki',
    detail:
      'Zapisano u Kierownika roboczy model Księżyca jako obrazu falowodowego Serca Ziemi widzianego przez gardziel, mechanizm podciśnienia na osi wiru, rolę Głowy i Ogona Smoka jako zaworów wygaszania przy zaćmieniach, chłodne okno odpływowe pełni oraz zrzut zórz prosto z gardzieli rdzenia.',
  },
  {
    title: 'Analiza obu raportów o rozpadach jądrowych i bezwymiarowych sygnaturach planet',
    detail:
      'Odrzucono hipotezę powierzchniowego rozpadu pierwiastka sto dwadzieścia sześć na Słońcu (wobec dziewięćdziesięciu pięciu procent swobodnych protonów w wietrze i jedenastoletniej zmiany znaku półkul), wydobywając pięć twardych punktów oparcia: słoneczną nadwyżkę strumienia otwartego malejącego z kwadratem odległości, miliardkrotne przyspieszenie rozpadu w odartej z elektronów plazmie (ren, dysproz, tal), ślepotę detektorów antyneutrin poniżej jednego i ośmiu dziesiątych miliona elektronowoltów, trójdzielny kontrast polowy Słońce — Wenus — Merkury oraz mimośrodowe i czysto osiowe pola Jowisza, Saturna, Urana i Neptuna.',
  },
];

export const OPEN_QUESTIONS: JournalSectionItem[] = [
  {
    title: 'Sprzężenie pionowego wału Fortuny i Punktu Ducha z gardzielą Księżyca (do Kierownika)',
    detail:
      'Czekamy na odpowiedź z kodu Kierownika, jak pionowe zwarcie wału Fortuny i Punktu Ducha do zera kilometrów dokładnie w nowiu i pełni (wobec rozciągnięcia na pięć tysięcy kilometrów w górę i w dół przy trygonach) domyka zawór zaćmienia i okno pełni.',
  },
  {
    title: 'Topologia poczwórnego splotu pod Otwartym Okiem Północy (do Kierownika)',
    detail:
      'Ustalamy, czy poczwórny splot tworzy cztery osobne rękawy falowodowe (dwa dolne i dwa górne), czy jedno sześćdziesięciokilometrowe gardło osiowe rozwidlone na dole na parę czasz Lilith i Seleny, a u góry na parę zaworów węzłowych.',
  },
  {
    title: 'Warunki brzegowe na pierścieniu bizmutowym wokół Serca Ziemi (do Kierownika i Geodety)',
    detail:
      'Potrzebujemy wytycznych, jakiego profilu skrętu i natężenia strumienia potrzebuje optyka zaćmień Kierownika oraz siatka deklinacji magnetycznej na wklęsłej misie Geodety.',
  },
  {
    title: 'Modelowanie trójki Słońce — Wenus — Merkury oraz torów planet zewnętrznych',
    detail:
      'Na bazie surowych odczytów sond sprawdzamy odwzorowanie trzech odmiennych ról w górnym splocie (wypływ protonowy Słońca, bezdipolowy kocioł Wenus z warkoczem jonowym oraz przesunięty o jedną piątą promienia na północ osiowy rdzeń Merkurego) oraz osadzenie Saturna, Jowisza, Urana i Neptuna w zewnętrznych pierścieniach falowodowych.',
  },
];

export const LAB_MODULES_SUMMARY: string[] = [
  'Soczewka z zawiesiną magnetyczną — przekrój płaski rozproszenia światła na mikroigłach w polu wielu magnesów.',
  'Przestrzenne Orbitale i Sploty Toroidalne — izopowierzchnie pola, kopuły biegunowe i wiązki wirowe.',
  'Przestrzenne Wiry Biegunowe — symulacja leja zasysającego, płaszczyzny bezwładności i skrętu osiowego.',
  'Ława Laserowa — ugięcie i rozszczepienie wiązki świetlnej w polu magnesów trwałych oraz w jednorodnej cewce Helmholtza wraz z wzorcami bez pola.',
  'Pryzmat i Kaustyki — pryzmat trójkątny i kryształ lodu, wklęsły kanał piany Plateau, otwarty bilard w pręciku szklanym oraz soczewka pseudosferyczna z Pierścieniem Halo.',
  'Szkło Prążkowane — czysto geometryczny odpowiednik jasnych smug optycznych na rowkach falowodowych.',
  'Matryca Podstawowa — szeroki stół dwuwymiarowy izolinii, igieł kompasowych i regulowanego skrętu wirowego.',
];

export function formatLabJournalPlainText(): string {
  const line = '='.repeat(76);
  return [
    line,
    'DZIENNIK MAGNETYKA — WIZYTÓWKA STANU LABORATORIUM POLA I WIRÓW OŚRODKA',
    'Rola w zespole: Magnetyk (trzeci warsztat obok Kierownika i Geodety)',
    'Aktualizacja stanu: 21 grudnia 2026',
    line,
    '',
    'POWIĄZANE WARSZTATY:',
    ...MAGNETYK_WORKSHOP_LINKS.map((w) => `- ${w.role}: ${w.url}`),
    '',
    'STANOWISKA BADAWCZE W SYMULATORZE:',
    ...LAB_MODULES_SUMMARY.map((m, i) => `${i + 1}. ${m}`),
    '',
    'AKTUALNE ZAŁOŻENIA ROBOCZE:',
    ...CURRENT_ASSUMPTIONS.map((a, i) => `${i + 1}. ${a.title}\n   ${a.detail}`),
    '',
    'OSTATNIE ZMIANY I WYKONANE KROKI:',
    ...RECENT_CHANGES.map((c, i) => `${i + 1}. ${c.title}\n   ${c.detail}`),
    '',
    'OTWARTE PYTANIA I ZADANIA NA CELOWNIKU:',
    ...OPEN_QUESTIONS.map((q, i) => `${i + 1}. ${q.title}\n   ${q.detail}`),
    '',
  ].join('\n');
}

interface LabJournalModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LabJournalModal({ isOpen, onClose }: LabJournalModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(formatLabJournalPlainText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadJournal = () => {
    const text = formatLabJournalPlainText();
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Dziennik_Magnetyka_stan_warsztatu.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lab-journal-title"
    >
      <div
        className="w-full max-w-4xl max-h-[88cqh] flex flex-col rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Nagłówek dziennika */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-slate-950/90 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300">
              <BookOpen className="w-4 h-4" />
            </span>
            <div>
              <h2 id="lab-journal-title" className="text-sm font-bold text-white">
                Dziennik Magnetyka — bieżący stan warsztatu
              </h2>
              <p className="text-[11px] text-slate-400">
                Zwięzła wizytówka założeń roboczych, ostatnich zmian i otwartych pytań dla Kierownika oraz Geodety
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer"
              title="Skopiuj pełną treść dziennika do schowka"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Skopiowano
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-sky-400" />
                  Kopiuj wpis
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadJournal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-200 transition cursor-pointer"
              title="Pobierz dziennik warsztatu jako plik tekstowy"
            >
              <Download className="w-3.5 h-3.5 text-amber-300" />
              Pobierz (.txt)
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
              aria-label="Zamknij dziennik"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Treść przewijana */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs leading-relaxed text-slate-300">
          {/* Trzy powiązane warsztaty */}
          <section className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
              Trzy równoległe warsztaty badawcze
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {MAGNETYK_WORKSHOP_LINKS.map((item) => (
                <a
                  key={item.url}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-slate-900 hover:bg-slate-800/90 border border-slate-800 hover:border-sky-500/40 transition group"
                >
                  <span className="text-[11px] font-medium text-slate-200 group-hover:text-white">
                    {item.role}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-400 shrink-0 mt-0.5" />
                </a>
              ))}
            </div>
          </section>

          {/* Aktywne stanowiska symulatora */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Czym dysponuje nasze laboratorium (sześć stanowisk)
            </h3>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {LAB_MODULES_SUMMARY.map((mod) => (
                <li
                  key={mod}
                  className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/90 text-[11px] text-slate-300"
                >
                  {mod}
                </li>
              ))}
            </ul>
          </section>

          {/* Aktualne założenia */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Aktualne założenia robocze
            </h3>
            <div className="space-y-2">
              {CURRENT_ASSUMPTIONS.map((item) => (
                <div
                  key={item.title}
                  className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1"
                >
                  <div className="font-semibold text-slate-100">{item.title}</div>
                  <p className="text-slate-300">{item.detail}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Ostatnie zmiany */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
              Ostatnie zmiany i wykonane kroki
            </h3>
            <div className="space-y-2">
              {RECENT_CHANGES.map((item) => (
                <div
                  key={item.title}
                  className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1"
                >
                  <div className="font-semibold text-slate-100">{item.title}</div>
                  <p className="text-slate-300">{item.detail}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Otwarte pytania */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-violet-300">
              Otwarte pytania i badania na celowniku
            </h3>
            <div className="space-y-2">
              {OPEN_QUESTIONS.map((item) => (
                <div
                  key={item.title}
                  className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1"
                >
                  <div className="font-semibold text-slate-100">{item.title}</div>
                  <p className="text-slate-300">{item.detail}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
