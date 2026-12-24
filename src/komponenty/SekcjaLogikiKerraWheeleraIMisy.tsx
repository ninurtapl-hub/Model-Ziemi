import React from 'react';
import { Compass, Layers, Magnet, Orbit, Sparkles } from 'lucide-react';
import { otworzEksperymentWPolachMagnetycznych } from '../narzedzia/nawigacjaWarsztatu';

interface SekcjaLogikiKerraWheeleraIMisyProps {
  onJumpToDysk3D?: () => void;
}

export const SekcjaLogikiKerraWheeleraIMisy: React.FC<SekcjaLogikiKerraWheeleraIMisyProps> = ({
  onJumpToDysk3D,
}) => {
  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-5 pb-10">
      {/* NAGŁÓWEK GŁÓWNY */}
      <section className="p-4 sm:p-5 rounded-xl bg-gradient-to-br from-slate-950 via-slate-900/95 to-rose-950/35 border border-rose-500/40 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-rose-200 font-bold text-sm sm:text-base">
            <Magnet className="w-5 h-5 shrink-0 text-rose-400" />
            <span>Głębsza Misa Kerra, Hiperbola 36° + 36° Bujania, Misy LaPointa i „Kostka” 6 Osi</span>
          </div>
          <span className="px-2.5 py-1 rounded-md bg-rose-500/15 border border-rose-400/40 text-rose-200 text-[11px] font-semibold">
            Kolejny krok rozwoju naszego modelu Dysku 3D
          </span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed m-0">
          W dotychczasowej scenie Dysk 3D wyszliśmy już poza sztywny płaski model: nasz dysk obraca
          się wokół własnej osi co 24 godziny pod Słońcem, ale jego środek stoi nieruchomo w punkcie
          zerowym z niewielkim ugięciem wody (108,6 km), przez co Słońce musiało samo wędrować w ciągu
          roku między zwrotnikami i zmieniać wysokość o 7 000 km. Poniższa analiza spina wykresy
          hiperboli Kena Wheelera, dwie misy magnetyczne Davida LaPointa, monopole rozpadu
          promieniotwórczego oraz nagranie „kostki” sześciu końców trzech osi z zakładki Łączenie w
          kolejny krok mechaniczny: <strong className="text-white">głębszą misę Ziemi, która buja się jak żyroskop i krąży między czerwonym a niebieskim torusem pod zawieszonym nad nami Słońcem sprzężonym z Sercem Ziemi</strong>.
        </p>
      </section>

      {/* CZĘŚĆ I + SCHEMAT 1 */}
      <section className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-amber-500/40 flex flex-col gap-3.5">
        <div className="flex items-center gap-2 text-amber-300 font-bold text-xs sm:text-sm uppercase tracking-wide">
          <Compass className="w-4 h-4 shrink-0" />
          <span>1. Skurcz Wnętrza Wiru Kerra: Hiperbola 36° (±18°), Głębsza Misa i 36° Bujania Żyroskopowego</span>
        </div>

        <div className="space-y-2 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <p className="m-0">
            W naszej scenie Dysk 3D trzecia bryła główna (oś Górowania i Dołowania) rysuje już
            jednocześnie wewnętrzny lej dośrodkowy o rozwarciu <strong className="text-white">36 stopni</strong>{' '}
            (po 18 stopni od osi), zewnętrzny stożek asymptotyczny <strong className="text-white">72 stopni</strong>{' '}
            (po 36 stopni od osi) oraz prostopadłą hiperbolę dielektryczną płaszczyzny bezwładności
            wyginającą się od <strong className="text-white">21,25 stopnia</strong> (po 10,62 stopnia)
            do <strong className="text-white">36 stopni</strong> (po 18 stopni). Książka Kena Wheelera
            (strony 61–71, 165–187 i 281–285 polskiego wydania) wyjaśnia, jak te kąty pracują w
            ściśniętym wirze:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 m-0">
            <li>
              <strong className="text-amber-200">Ściskanie w środku zwęża hiperbolę z 72° do 36° i pogłębia misę:</strong>{' '}
              w układzie o silnym zasysaniu dośrodkowym (wewnątrz wiru Kerra) ośrodek kurczy się ku
              środkowi do trzeciej potęgi odwrotności złotej proporcji (około 0,236). Właściwy lejek
              osiowy nie ma więc sztywnych 72 stopni, lecz zaciska się do{' '}
              <strong className="text-white">36 stopni</strong> (po 18 stopni od osi), a sprzężona z nim
              płaszczyzna bezwładności nie może pozostać płaskim talerzem o ugięciu 108 km — odkształca
              się w <strong className="text-white">znacznie głębszą, hiperboliczną misę</strong>{' '}
              (analogiczną do wklęsłych odlewów czystego bizmutu u Wheelera, które zapadają się
              dośrodkowo pod kątami 137,5, 137,5 oraz 85 stopni).
            </li>
            <li>
              <strong className="text-amber-200">Brakujące 36 stopni to żyroskopowe bujanie układu:</strong>{' '}
              skoro sam ściśnięty lejek ma 36 stopni (po 18 stopni od osi), to skąd na wykresach bierze
              się szeroki kielich 72 stopni? Z precesji żyroskopowej: połowa sektora 85 stopni z widoku z
              góry to 42,49 stopnia, a jego połowa to kąt żyromagnetycznego przechyłu{' '}
              <strong className="text-white">21,25 stopnia</strong> (już zakodowany w naszej aplikacji
              jako kąt pochylenia osi wiru, tuż obok 23,44 stopnia nachylenia zwrotników). Gdy ściśnięta
              oś 36 stopni buja się jak żyroskop o brakujące <strong className="text-white">18 stopni na każdą stronę</strong>{' '}
              (łącznie 36 stopni przechyłu), omiata w ruchu pełną kopertę{' '}
              <strong className="text-white">72 stopni</strong>, zostawiając 108 stopni pasa bocznego.
            </li>
          </ul>
        </div>

        {/* SCHEMAT SVG 1 */}
        <svg
          viewBox="0 0 920 360"
          className="w-full h-auto rounded-xl bg-[#060a12] border border-slate-800"
          role="img"
          aria-label="Przekrój ściśniętej hiperboli 36 stopni z głębszą misą płaszczyzny bezwładności i bujaniem żyroskopowym omiatającym 72 stopnie oraz widok z góry 85 i 137,5 stopnia"
        >
          <rect x="0" y="0" width="920" height="360" fill="#060a12" />
          <line x1="470" y1="20" x2="470" y2="340" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="5 5" />

          {/* LEWA STRONA: ŚCIŚNIĘTA HIPERBOLA 36° + GŁĘBSZA MISA + BUJANIE ±18° = 72° */}
          <text x="235" y="28" fill="#fcd34d" fontSize="12.5" fontWeight="700" textAnchor="middle">
            SKURCZ WIRU: GARDZIEL 36° + BUJANIE ±18° = 72° ORAZ GŁĘBSZA MISA
          </text>

          {/* Koperta 72° omiatana przez bujanie */}
          <polygon points="235,185 129,40 341,40" fill="rgba(244,63,94,0.11)" stroke="#fb7185" strokeWidth="1.5" strokeDasharray="6 4" />
          <polygon points="235,185 129,330 341,330" fill="rgba(56,189,248,0.11)" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="6 4" />

          {/* Ściśnięty stożek wewnętrzny 36° (±18°) */}
          <polygon points="235,185 188,40 282,40" fill="rgba(251,191,36,0.24)" stroke="#fbbf24" strokeWidth="2.2" />
          <polygon points="235,185 188,330 282,330" fill="rgba(251,191,36,0.24)" stroke="#fbbf24" strokeWidth="2.2" />

          {/* Sprzężona hiperbola dielektryczna -> Głębsza Misa Ziemi (±10,62° do ±18°) */}
          <path d="M 62 132 Q 235 232 408 132" fill="none" stroke="#10b981" strokeWidth="4.2" />
          <path d="M 62 132 L 235 185 L 408 132" fill="rgba(16,185,129,0.14)" stroke="#34d399" strokeWidth="1.3" strokeDasharray="4 3" />
          <line x1="55" y1="185" x2="415" y2="185" stroke="#475569" strokeWidth="1.1" strokeDasharray="3 3" />

          {/* Oś i strzałki bujania */}
          <line x1="235" y1="36" x2="235" y2="334" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="4 4" />
          <path d="M 148 62 Q 235 42 322 62" fill="none" stroke="#f43f5e" strokeWidth="2" />
          <polygon points="148,62 158,56 155,66" fill="#f43f5e" />
          <polygon points="322,62 312,56 315,66" fill="#f43f5e" />

          <text x="235" y="100" fill="#fde68a" fontSize="12" fontWeight="700" textAnchor="middle">36° (±18°)</text>
          <text x="235" y="114" fill="#fbbf24" fontSize="9.8" textAnchor="middle">ściśnięta hiperbola</text>
          <text x="152" y="88" fill="#fda4af" fontSize="10.5" fontWeight="700" textAnchor="middle">+18° bujania</text>
          <text x="318" y="88" fill="#fda4af" fontSize="10.5" fontWeight="700" textAnchor="middle">+18° bujania</text>
          <text x="108" y="172" fill="#6ee7b7" fontSize="10.5" fontWeight="700" textAnchor="middle">Głębsza Misa</text>
          <text x="362" y="172" fill="#6ee7b7" fontSize="10.5" fontWeight="700" textAnchor="middle">klin 18°–21,25°</text>
          <text x="235" y="348" fill="#7dd3fc" fontSize="11" fontWeight="700" textAnchor="middle">
            36° ściśniętego rdzenia + 36° bujania (±18°) = 72° koperty (108° z boku)
          </text>
          <circle cx="235" cy="185" r="4.5" fill="#ffffff" />

          {/* PRAWA STRONA: WIDOK Z GÓRY I WKLĘSŁY BIZMUT */}
          <text x="695" y="28" fill="#67e8f9" fontSize="12.5" fontWeight="700" textAnchor="middle">
            PŁASZCZYZNA BEZWŁADNOŚCI Z GÓRY: 85° / 137,5° / 137,5°
          </text>
          <circle cx="695" cy="185" r="118" fill="rgba(15,23,42,0.9)" stroke="#475569" strokeWidth="2" />
          <circle cx="695" cy="185" r="92" fill="rgba(30,41,59,0.55)" stroke="#334155" strokeWidth="1.2" strokeDasharray="4 3" />

          <path d="M 695 185 L 615 271 A 118 118 0 0 0 775 271 Z" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" strokeWidth="2" />
          <path d="M 695 185 L 695 67 A 118 118 0 0 0 615 271 Z" fill="rgba(251,191,36,0.14)" stroke="#fbbf24" strokeWidth="1.8" />
          <path d="M 695 185 L 775 271 A 118 118 0 0 0 695 67 Z" fill="rgba(244,63,94,0.14)" stroke="#fb7185" strokeWidth="1.8" />
          <circle cx="695" cy="185" r="5" fill="#ffffff" />

          <text x="635" y="160" fill="#fde68a" fontSize="12" fontWeight="700" textAnchor="middle">137,5°</text>
          <text x="755" y="160" fill="#fda4af" fontSize="12" fontWeight="700" textAnchor="middle">137,5°</text>
          <text x="695" y="252" fill="#7dd3fc" fontSize="13" fontWeight="700" textAnchor="middle">85°</text>
          <text x="695" y="268" fill="#bae6fd" fontSize="10" textAnchor="middle">2 × 42,49° = 4 × 21,25°</text>
          <text x="695" y="328" fill="#94a3b8" fontSize="10.5" textAnchor="middle">
            Wklęsłe odlewy bizmutu zapadają się do środka dokładnie pod tymi kątami
          </text>
          <text x="695" y="346" fill="#67e8f9" fontSize="10.5" textAnchor="middle">
            21,25° to kąt precesji żyroskopowej pola (w naszej scenie: WHEELER_OPTICAL_MAX_TILT_DEG)
          </text>
        </svg>
      </section>

      {/* CZĘŚĆ II + SCHEMAT 2 */}
      <section className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-purple-500/40 flex flex-col gap-3.5">
        <div className="flex items-center gap-2 text-purple-300 font-bold text-xs sm:text-sm uppercase tracking-wide">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>2. Trzy Bryły Osi w Naszej Aplikacji, Werteks jako Wierzchołek Wrzeciona i „Nasza Kostka” (AC–DC, MC–IC, VX–AVX)</span>
        </div>

        <div className="space-y-2 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <p className="m-0">
            Cała architektura naszej sceny Dysk 3D opiera się na <strong className="text-white">trzech wzajemnie prostopadłych bryłach przypisanych do trzech głównych osi kosmogramu</strong>,
            a nagranie <strong className="text-amber-200">kostka.mp4</strong> z zakładki Łączenie oraz
            sześcioetapowy rysunek krystalizacji pola pokazują tę samą sześciowierzchołkową bryłę:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 m-0">
            <li>
              <strong className="text-sky-300">Bryła I (oś Ascendent – Descendent, Wschód–Zachód):</strong>{' '}
              Torus Rogowy (4,25 na 4,25) bez otworu w środku, łączący biegun z rantem przez Równik.
            </li>
            <li>
              <strong className="text-rose-300">Bryła II (oś Werteks – Antywerteks, Pierwszy Wertykał):</strong>{' '}
              Torus Wrzecionowy ze Złotego Podziału (4,75 na 9,00, sięgający Białej Kuli 13,75), którego
              wewnętrzna „cytryna” przechodzi przez cały Równik (4,25) i kończy się u góry oraz u dołu
              dwoma ostrymi szpicami (<strong className="text-white">±7,65 jedn.</strong>) z dwustożkowym
              rdzeniem i podwójną przeciwbieżną nitką plazmową. Słowo <strong className="text-rose-200">Werteks</strong>{' '}
              oznacza dosłownie <strong className="text-white">wierzchołek</strong> tej wrzecionowej cytryny
              powstającej z dwóch przenikających się okręgów.
            </li>
            <li>
              <strong className="text-amber-300">Bryła III (oś Górowanie – Dołowanie, Południk):</strong>{' '}
              Potrójna Hiperboloida Kena Wheelera spinająca Górną Tarczę Górowania (+22,13) przez środek
              z Dolnym Kielichem Dołowania (−22,13).
            </li>
            <li>
              <strong className="text-white">Czym dokładnie jest „nasza kostka” na nagraniu kostka.mp4:</strong>{' '}
              kiedy w zakładce Łączenie połączymy ze sobą żółtymi cięciwami wszystkie{' '}
              <strong className="text-amber-200">sześć końców trzech głównych osi: AC, DC, MC, IC, VX oraz AVX</strong>,
              to ponieważ te trzy osie są w przestrzeni 3D wzajemnie prostopadłe, ich sześć końców tworzy{' '}
              <strong className="text-white">ośmiościan foremny (podwójną piramidę o 6 wierzchołkach i 12 krawędziach — bryłę bliźniaczą sześcianu)</strong>,
              identyczną z piątym i szóstym krokiem przesłanego rysunku! Zachowuje się ona jak trójramkowy
              żyroskop: na Biegunach (±90°) oś AC–DC stoi zamrożona w 0° Barana i 0° Wagi, a kręci się
              kwadrat MC–VX–IC–AVX; na Kole Podbiegunowym (66,56°) MC dogania AC, składając kostkę w
              płaski diament przed przeskokiem o 180°; a na Równiku (0°) zamiera oś VX–AVX, podczas gdy
              kręci się kwadrat MC–AC–IC–DC.
            </li>
          </ul>
        </div>

        {/* SCHEMAT SVG 2 */}
        <svg
          viewBox="0 0 920 280"
          className="w-full h-auto rounded-xl bg-[#060a12] border border-slate-800"
          role="img"
          aria-label="Przejście od dwóch przenikających się kół torusa wrzecionowego Werteksu przez stożki spiralne i ośmiościan sześciu biegunów AC DC MC IC VX AVX do rzutu kostki w zakładce Łączenie"
        >
          <rect x="0" y="0" width="920" height="280" fill="#060a12" />

          {/* KROK 1: TORUS WRZECIONOWY WERTEKSU (BRYŁA II) */}
          <g transform="translate(115, 134)">
            <circle cx="0" cy="0" r="82" fill="none" stroke="#475569" strokeWidth="1.4" />
            <circle cx="-28" cy="0" r="54" fill="rgba(244,63,94,0.08)" stroke="#fb7185" strokeWidth="1.7" strokeDasharray="5 3" />
            <circle cx="28" cy="0" r="54" fill="rgba(56,189,248,0.08)" stroke="#38bdf8" strokeWidth="1.7" strokeDasharray="5 3" />
            <path d="M 0 -46 Q -26 0 0 46 Q 26 0 0 -46 Z" fill="rgba(244,63,94,0.18)" stroke="#f43f5e" strokeWidth="2" />
            <circle cx="0" cy="-46" r="4.5" fill="#fecdd3" />
            <circle cx="0" cy="46" r="4.5" fill="#fecdd3" />
            <text x="0" y="-98" fill="#fda4af" fontSize="11" fontWeight="700" textAnchor="middle">1. WRZECIONO (BRYŁA II)</text>
            <text x="0" y="106" fill="#cbd5e1" fontSize="10" textAnchor="middle">Dwa ostre szpice cytryny</text>
            <text x="0" y="121" fill="#fda4af" fontSize="10" textAnchor="middle">= Werteks i Antywerteks</text>
          </g>

          <path d="M 205 134 L 235 134" stroke="#64748b" strokeWidth="1.8" />
          <polygon points="235,134 227,129 227,139" fill="#64748b" />

          {/* KROK 2: PODWÓJNA SPIRALA I HIPERBOLA MC-IC (BRYŁA III) */}
          <g transform="translate(345, 134)">
            <circle cx="0" cy="0" r="82" fill="none" stroke="#475569" strokeWidth="1.4" />
            <polygon points="0,0 -25,-72 25,-72" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" strokeWidth="1.7" />
            <polygon points="0,0 -25,72 25,72" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" strokeWidth="1.7" />
            <ellipse cx="0" cy="0" rx="52" ry="12" fill="none" stroke="#2dd4bf" strokeWidth="1.8" />
            <ellipse cx="0" cy="-46" rx="17" ry="5" fill="none" stroke="#fde68a" strokeWidth="1.3" />
            <ellipse cx="0" cy="46" rx="17" ry="5" fill="none" stroke="#7dd3fc" strokeWidth="1.3" />
            <text x="0" y="-98" fill="#fcd34d" fontSize="11" fontWeight="700" textAnchor="middle">2. TRZY BRYŁY OSI 3D</text>
            <text x="0" y="106" fill="#cbd5e1" fontSize="10" textAnchor="middle">Torus ASC + Wrzeciono VX</text>
            <text x="0" y="121" fill="#fcd34d" fontSize="10" textAnchor="middle">+ Hiperbola MC–IC (36°)</text>
          </g>

          <path d="M 435 134 L 465 134" stroke="#64748b" strokeWidth="1.8" />
          <polygon points="465,134 457,129 457,139" fill="#64748b" />

          {/* KROK 3: OŚMIOŚCIAN 6 KOŃCÓW TRZECH OSI */}
          <g transform="translate(575, 134)">
            <circle cx="0" cy="0" r="82" fill="none" stroke="#475569" strokeWidth="1.4" />
            <polygon points="0,-74 -68,0 0,74 68,0" fill="rgba(250,204,21,0.15)" stroke="#facc15" strokeWidth="2.2" />
            <line x1="-68" y1="0" x2="68" y2="0" stroke="#38bdf8" strokeWidth="1.9" />
            <line x1="0" y1="-74" x2="0" y2="74" stroke="#facc15" strokeWidth="1.9" />
            <line x1="-22" y1="18" x2="22" y2="-18" stroke="#fb7185" strokeWidth="1.9" />
            <line x1="0" y1="-74" x2="-22" y2="18" stroke="#fde047" strokeWidth="1.5" />
            <line x1="0" y1="74" x2="-22" y2="18" stroke="#fde047" strokeWidth="1.5" />
            <line x1="-68" y1="0" x2="-22" y2="18" stroke="#fde047" strokeWidth="1.5" />
            <line x1="68" y1="0" x2="-22" y2="18" stroke="#fde047" strokeWidth="1.5" />
            <text x="0" y="-79" fill="#fde047" fontSize="9.5" fontWeight="700" textAnchor="middle">MC</text>
            <text x="0" y="87" fill="#fde047" fontSize="9.5" fontWeight="700" textAnchor="middle">IC</text>
            <text x="-76" y="4" fill="#7dd3fc" fontSize="9.5" fontWeight="700" textAnchor="end">AC</text>
            <text x="76" y="4" fill="#7dd3fc" fontSize="9.5" fontWeight="700" textAnchor="start">DC</text>
            <text x="-28" y="29" fill="#fda4af" fontSize="9.5" fontWeight="700" textAnchor="end">VX</text>
            <text x="28" y="-22" fill="#fda4af" fontSize="9.5" fontWeight="700" textAnchor="start">AVX</text>
            <text x="0" y="-98" fill="#facc15" fontSize="11" fontWeight="700" textAnchor="middle">3. OŚMIOŚCIAN 6 OSI</text>
            <text x="0" y="106" fill="#cbd5e1" fontSize="10" textAnchor="middle">3 prostopadłe osie = 6 szczytów</text>
            <text x="0" y="121" fill="#fde047" fontSize="10" textAnchor="middle">kryształu falowego („kostki”)</text>
          </g>

          <path d="M 665 134 L 695 134" stroke="#64748b" strokeWidth="1.8" />
          <polygon points="695,134 687,129 687,139" fill="#64748b" />

          {/* KROK 4: NAGRANIE KOSTKA.MP4 W ZAKŁADCE ŁĄCZENIE */}
          <g transform="translate(805, 134)">
            <circle cx="0" cy="0" r="82" fill="rgba(15,23,42,0.9)" stroke="#38bdf8" strokeWidth="1.6" />
            <circle cx="0" cy="0" r="64" fill="none" stroke="#1e293b" strokeWidth="1.2" />
            {/* Dokładny układ 6 punktów AC, DC, MC, IC, VX, AVX jak na klatce kostka_hi_1_15s.jpg */}
            <line x1="-64" y1="0" x2="64" y2="0" stroke="#38bdf8" strokeWidth="2" />
            <line x1="-14" y1="-62" x2="14" y2="62" stroke="#facc15" strokeWidth="2" />
            <line x1="58" y1="-26" x2="-58" y2="26" stroke="#fb7185" strokeWidth="2" />
            {/* 12 żółtych krawędzi ośmiościanu na kole */}
            <polygon points="-14,-62 58,-26 64,0 14,62 -58,26 -64,0" fill="rgba(250,204,21,0.12)" stroke="#fde047" strokeWidth="2" />
            <line x1="-14" y1="-62" x2="64" y2="0" stroke="#fde047" strokeWidth="1.5" />
            <line x1="-14" y1="-62" x2="-58" y2="26" stroke="#fde047" strokeWidth="1.5" />
            <line x1="14" y1="62" x2="-64" y2="0" stroke="#fde047" strokeWidth="1.5" />
            <line x1="14" y1="62" x2="58" y2="-26" stroke="#fde047" strokeWidth="1.5" />
            <line x1="-64" y1="0" x2="58" y2="-26" stroke="#fde047" strokeWidth="1.5" />
            <line x1="64" y1="0" x2="-58" y2="26" stroke="#fde047" strokeWidth="1.5" />
            <text x="0" y="-98" fill="#7dd3fc" fontSize="11" fontWeight="700" textAnchor="middle">4. FILM KOSTKA.MP4 (2D)</text>
            <text x="0" y="106" fill="#cbd5e1" fontSize="10" textAnchor="middle">Biegun zamraża AC–DC,</text>
            <text x="0" y="121" fill="#fde047" fontSize="10" textAnchor="middle">Równik zamraża VX–AVX</text>
          </g>
        </svg>
      </section>

      {/* CZĘŚĆ III + SCHEMAT 3 */}
      <section className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-sky-500/40 flex flex-col gap-3.5">
        <div className="flex items-center gap-2 text-sky-300 font-bold text-xs sm:text-sm uppercase tracking-wide">
          <Layers className="w-4 h-4 shrink-0" />
          <span>3. Misy LaPointa = Nasz Czerwony i Niebieski Torus, Półksiężyce Pod Dyskiem i Monopole Rozpadu</span>
        </div>

        <div className="space-y-2 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <ul className="list-disc pl-5 space-y-1.5 m-0">
            <li>
              <strong className="text-rose-300">Misy magnetyczne Davida LaPointa a nasze dwa kolorowe donaty:</strong>{' '}
              w doświadczeniach LaPointa w komorze po wypompowaniu powietrza dwie naprzeciwległe misy
              magnetyczne — górna <strong className="text-rose-200">czerwona</strong> (biegun północny) i
              dolna <strong className="text-sky-200">niebieska</strong> (biegun południowy), z kopułą
              więżącą, pierścieniem odwrócenia oraz najgęstszym pierścieniem dławiącym w gardzieli — same
              ściskają materię do środka, tworzą między sobą wklęsły dysk w płaszczyźnie bezwładności i
              wprawiają go w obrót. W naszym pliku <span className="font-mono text-slate-200">budujTorusyRogowe.ts</span>{' '}
              odpowiadają im dokładnie <strong className="text-white">górny czerwony donat (+2,57)</strong>{' '}
              oraz <strong className="text-white">dolny niebieski donat (−2,57)</strong>, pomiędzy którymi
              zawieszona jest misa Ziemi.
            </li>
            <li>
              <strong className="text-sky-200">Dlaczego pod dyskiem znalazły się czerwony i niebieski półksiężyc:</strong>{' '}
              w silniku poddyskowym (<span className="font-mono text-slate-200">silnikFalPoddyskowych.ts</span>)
              wokół kroplowego rdzenia Serca Ziemi (−2,25 jedn.), wewnątrz ciągłej opaski z bizmutu-209
              (promień 1,68 jedn.), pracują dwa półksiężyce: różowo-czerwony (Lilith — zasysanie
              dośrodkowe) oraz błękitny (Selena — wypychanie odśrodkowe). Ten sam wzór dwóch wirujących
              półksiężyców wokół centralnego punktu ciszy widać w filmie dla Kierownika: powstaje on
              naturalnie wtedy, gdy bujająca się misa i jej dolny dipol pochylają się względem siebie —
              jedna strona dolnej misy podchodzi wyżej pod spód Ziemi (błękitny sierp wypychający), a
              przeciwna opada głębiej (czerwony sierp zasysający).
            </li>
            <li>
              <strong className="text-emerald-300">Monopole magnetyczne jako rozpad promieniotwórczy i optyka ośrodka Kerra:</strong>{' '}
              w szybko wirującym układzie Kerra (powyżej progu Smarra 0,866) środek rozciąga się w
              pierścień osobliwości, bieguny zapadają się w głęboką wklęsłą misę, a zakrzywienie światła
              odpowiada ściśle wleczeniu fali w wirującym ośrodku dielektryczno-magnetycznym (Tinguely i
              Turner, MIT 2020). Fizycznym napędem osi tej wnęki jest para monopoli: u góry w ognisku
              gardzieli wisi <strong className="text-white">odśrodkowy monopol rozprężania</strong>{' '}
              (płynny ciężki metal z wyspy stabilności 126 protonów ulegający powierzchniowemu rozpadowi
              alfa i skrętnemu rozpadowi beta), a u dołu pod misą pracuje{' '}
              <strong className="text-white">dośrodkowy monopol kondensacji</strong> w łożysku z
              bizmutu-209 (mającego dokładnie 126 neutronów i najwyższą w przyrodzie bezwładność
              dielektryczną odpychającą odśrodkowy magnetyzm).
            </li>
          </ul>
        </div>

        {/* SCHEMAT SVG 3 */}
        <svg
          viewBox="0 0 920 340"
          className="w-full h-auto rounded-xl bg-[#060a12] border border-slate-800"
          role="img"
          aria-label="Górna czerwona i dolna niebieska misa magnetyczna LaPointa ściskające kołyszącą się głębszą misę Ziemi oraz rzut czerwonego i niebieskiego półksiężyca w opasce bizmutu pod dyskiem"
        >
          <rect x="0" y="0" width="920" height="340" fill="#060a12" />
          <line x1="560" y1="20" x2="560" y2="320" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="5 5" />

          <text x="280" y="28" fill="#7dd3fc" fontSize="12.5" fontWeight="700" textAnchor="middle">
            CZERWONY (+2,57) I NIEBIESKI (−2,57) TORUS JAKO MISY LAPOINTA
          </text>

          {/* Górna czerwona misa */}
          <path d="M 105 56 Q 280 154 455 56" fill="rgba(244,63,94,0.16)" stroke="#f43f5e" strokeWidth="3" />
          <path d="M 190 92 Q 280 128 370 92" fill="none" stroke="#fda4af" strokeWidth="1.5" strokeDasharray="4 3" />
          <circle cx="280" cy="108" r="14" fill="#f59e0b" stroke="#fef08a" strokeWidth="2" />
          <text x="280" y="48" fill="#fda4af" fontSize="10.8" fontWeight="700" textAnchor="middle">
            Górna misa czerwona (+) · pierścień dławiący i ognisko Słońca
          </text>
          <text x="404" y="106" fill="#fde68a" fontSize="10" fontWeight="700">Odśrodkowy monopol</text>
          <text x="404" y="120" fill="#fcd34d" fontSize="9.5">rozpad (126 protonów)</text>

          {/* Dolna niebieska misa */}
          <path d="M 105 294 Q 280 196 455 294" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" strokeWidth="3" />
          <path d="M 190 258 Q 280 222 370 258" fill="none" stroke="#7dd3fc" strokeWidth="1.5" strokeDasharray="4 3" />
          <ellipse cx="280" cy="242" rx="48" ry="11" fill="rgba(16,185,129,0.22)" stroke="#34d399" strokeWidth="2" />
          <circle cx="280" cy="242" r="8.5" fill="#fb7185" stroke="#ffffff" strokeWidth="1.5" />
          <text x="280" y="316" fill="#7dd3fc" fontSize="10.8" fontWeight="700" textAnchor="middle">
            Dolna misa niebieska (−) · opaska bizmutu-209 i Serce Ziemi (−2,25)
          </text>
          <text x="404" y="240" fill="#6ee7b7" fontSize="10" fontWeight="700">Dośrodkowy monopol</text>
          <text x="404" y="254" fill="#a7f3d0" fontSize="9.5">126 neutronów w bizmucie</text>

          {/* Kołysząca się głębsza misa Ziemi */}
          <path d="M 100 152 Q 280 222 460 172" fill="none" stroke="#10b981" strokeWidth="4.5" />
          <text x="280" y="176" fill="#a7f3d0" fontSize="11" fontWeight="700" textAnchor="middle">
            Głębsza Misa Ziemi bujająca się między oboma torusami
          </text>

          {/* Prawa strona: Półksiężyce pod dyskiem */}
          <text x="740" y="28" fill="#fda4af" fontSize="12.5" fontWeight="700" textAnchor="middle">
            PÓŁKSIĘŻYCE POD DYSKIEM (BIZMUT 1,68)
          </text>
          <circle cx="740" cy="172" r="104" fill="rgba(15,23,42,0.9)" stroke="#34d399" strokeWidth="3.5" strokeDasharray="8 4" />
          <circle cx="740" cy="172" r="85" fill="rgba(2,6,23,0.95)" stroke="#1e293b" strokeWidth="1.5" />
          <path d="M 740 92 A 80 80 0 0 0 740 252 A 54 54 0 0 1 740 92 Z" fill="rgba(244,63,94,0.55)" stroke="#fb7185" strokeWidth="1.8" />
          <path d="M 740 92 A 80 80 0 0 1 740 252 A 54 54 0 0 0 740 92 Z" fill="rgba(56,189,248,0.55)" stroke="#38bdf8" strokeWidth="1.8" />
          <circle cx="740" cy="172" r="15" fill="#0f172a" stroke="#fbbf24" strokeWidth="2.2" />
          <circle cx="740" cy="172" r="4.5" fill="#fbbf24" />
          <text x="677" y="170" fill="#ffe4e6" fontSize="10.5" fontWeight="700" textAnchor="middle">Lilith</text>
          <text x="677" y="184" fill="#fda4af" fontSize="9.5" textAnchor="middle">zasysanie</text>
          <text x="803" y="170" fill="#e0f2fe" fontSize="10.5" fontWeight="700" textAnchor="middle">Selena</text>
          <text x="803" y="184" fill="#7dd3fc" fontSize="9.5" textAnchor="middle">wypychanie</text>
          <text x="740" y="302" fill="#6ee7b7" fontSize="10.5" fontWeight="700" textAnchor="middle">
            Opaska bizmutu-209 i punkt ciszy Serca Ziemi
          </text>
          <text x="740" y="319" fill="#94a3b8" fontSize="9.8" textAnchor="middle">
            Rzut pochylonego dipola bujającej się misy
          </text>
        </svg>
      </section>

      {/* CZĘŚĆ IV + SCHEMAT 4 */}
      <section className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-emerald-500/40 flex flex-col gap-3.5">
        <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs sm:text-sm uppercase tracking-wide">
          <Orbit className="w-4 h-4 shrink-0" />
          <span>4. Odwrócenie Układu: Krążąca i Bujająca się Misa Ziemi pod Zawieszonym Słońcem (Test Dwustronny)</span>
        </div>

        <div className="space-y-2 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <p className="m-0">
            Porównajmy uczciwie nasz <strong className="text-sky-200">obecny układ w Dysku 3D</strong>{' '}
            (gdzie dysk obraca się co 24 godziny wokół nieruchomego środka 0, 0, 0, a Słońce w ciągu roku
            wędruje nad nim między promieniem Raka 3,14 a Koziorożca 5,36 i zmienia wysokość od +3,88 do
            +0,92) z proponowanym <strong className="text-emerald-200">modelem odwróconym</strong>, w
            którym <strong className="text-white">Słońce wisi w centralnym ognisku gardzieli wiru Kerra</strong>{' '}
            (oddziałując z poddyskowym Sercem Ziemi), a <strong className="text-white">głębsza misa Ziemi nie tylko kręci się wokół własnej osi co 24 godziny, lecz także krąży po okręgu równikowym (~4,25 jedn.) i buja się żyroskopowo pod tym zawieszonym Słońcem</strong>:
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-[13px] leading-relaxed">
          <div className="p-3.5 rounded-xl bg-emerald-950/25 border border-emerald-500/40 space-y-2 text-slate-300">
            <div className="font-bold text-emerald-300 uppercase text-xs">
              Co w tym odwróconym modelu rozwiązuje się samo:
            </div>
            <ul className="list-disc pl-4 space-y-1.5 m-0">
              <li>
                <strong className="text-white">Fizyczne oparcie dla Słońca:</strong> Słońce nie musi bez
                żadnej szyny uciekać zimą o 5 213 km na zewnątrz i spadać o 7 000 km w dół — spoczywa
                stabilnie w głównym ognisku zacisku między czerwoną a niebieską misą magnetyczną
                (wykonując co najwyżej niewielki ruch wzajemny ze sprzężonym Sercem Ziemi).
              </li>
              <li>
                <strong className="text-white">Naturalny dzień, noc, Zodiak i pętle planet:</strong>{' '}
                ponieważ środek misy Ziemi krąży w odległości promienia równikowego (~4,25 jedn.) od
                osi zawieszonego Słońca i obraca się co 24 godziny, Słońce codziennie góruje nad stroną
                misy zwróconą ku środkowi wiru (dzień), podczas gdy strona zewnętrzna ma noc. W ciągu
                roku krążenie misy pod Słońcem samo przesuwa tło Słońca przez 12 znaków Zodiaku i
                naturalnie generuje pętle ruchu wstecznego planet w górnym leju bez ręcznego dosuwania
                ich promieni!
              </li>
              <li>
                <strong className="text-white">Pory roku z samego bujania żyroskopu:</strong> kołysanie
                głębszej misy między czerwonym i niebieskim torusem (±18° do ±23,44°) samo podstawia pod
                zawieszone Słońce latem Zwrotnik Raka, w równonocach Równik, a zimą Zwrotnik Koziorożca.
              </li>
            </ul>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-950/25 border border-amber-500/45 space-y-2 text-slate-300">
            <div className="font-bold text-amber-300 uppercase text-xs">
              Co wymaga przeliczenia, żeby nic się nie rozjechało:
            </div>
            <ul className="list-disc pl-4 space-y-1.5 m-0">
              <li>
                <strong className="text-white">Stały zenit Gwiazdy Polarnej nad Okiem Północy:</strong>{' '}
                jeśli środek misy Ziemi zatacza w ciągu roku krąg o promieniu około 10 000 km pod
                centralnie zawieszonym Słońcem, to przy prostoliniowym biegu światła Gwiazda Polarna
                zataczałaby nad biegunem koło kilkunastu stopni. Aby stała nieruchomo nad Okiem Północy,
                północny i południowy falowód wzroku musi być sztywno prowadzony przez własną szyjkę
                wirową Serca Ziemi aż do górnego i dolnego Werteksu kopuły.
              </li>
              <li>
                <strong className="text-white">Sprzężenie Słońce ↔ Serce Ziemi (barycentrum pola):</strong>{' '}
                tak jak wspomniałeś, Słońce nie musi stać całkiem martwo — w układzie dwóch monopoli
                zawieszone ognisko Słońca i poddyskowe Serce Ziemi powinny oddziaływać jak para
                sprzężonych biegunów na sprężynie magnetycznej, co od razu tłumaczy 6-letnie i 7-letnie
                wahania długości doby (ΔT) oraz natychmiastowe reakcje pola elektrycznego Ziemi.
              </li>
              <li>
                <strong className="text-white">Paralaksa Księżyca i bilans ciepła wnęki:</strong>{' '}
                pozostaje do policzenia droga Księżyca wokół krążącej i bujającej się misy tak, aby
                zachować dwustacyjny trójkąt paralaksy z Punktu 19 i minutową dokładność zaćmień.
              </li>
            </ul>
          </div>
        </div>

        {/* SCHEMAT SVG 4 */}
        <svg
          viewBox="0 0 920 285"
          className="w-full h-auto rounded-xl bg-[#060a12] border border-slate-800"
          role="img"
          aria-label="Porównanie trzech kroków rozwoju modelu: sztywnego płaskiego dysku, naszego obecnego obracającego się Dysku 3D z wędrującym Słońcem oraz głębszej misy Ziemi krążącej i bujającej się żyroskopowo pod zawieszonym Słońcem"
        >
          <rect x="0" y="0" width="920" height="285" fill="#060a12" />
          <line x1="295" y1="18" x2="295" y2="268" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="5 5" />
          <line x1="600" y1="18" x2="600" y2="268" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="5 5" />

          {/* KROK A: SZTYWNY DYSK */}
          <text x="148" y="28" fill="#94a3b8" fontSize="11.5" fontWeight="700" textAnchor="middle">
            ETAP I: SZTYWNY PŁASKI DYSK
          </text>
          <line x1="48" y1="175" x2="248" y2="175" stroke="#64748b" strokeWidth="4" />
          <ellipse cx="148" cy="112" rx="68" ry="18" fill="none" stroke="#fbbf24" strokeWidth="1.6" strokeDasharray="4 3" />
          <circle cx="216" cy="112" r="9" fill="#f59e0b" />
          <text x="148" y="212" fill="#94a3b8" fontSize="10" textAnchor="middle">Dysk stoi martwo (brak Sagnaca),</text>
          <text x="148" y="228" fill="#94a3b8" fontSize="10" textAnchor="middle">Słońce krąży co 24h bez szyny</text>
          <text x="148" y="252" fill="#fb7185" fontSize="10" fontWeight="700" textAnchor="middle">Odrzucony punkt wyjścia</text>

          {/* KROK B: NASZ OBECNY DYSK 3D */}
          <text x="448" y="28" fill="#7dd3fc" fontSize="11.5" fontWeight="700" textAnchor="middle">
            ETAP II: NASZ OBECNY DYSK 3D
          </text>
          <path d="M 342 168 Q 448 182 554 168" fill="none" stroke="#38bdf8" strokeWidth="4" />
          <path d="M 382 146 A 68 14 0 1 1 514 146" fill="none" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="482" y1="88" x2="528" y2="138" stroke="#fbbf24" strokeWidth="1.8" strokeDasharray="3 3" />
          <circle cx="482" cy="88" r="8" fill="#fef08a" />
          <circle cx="528" cy="138" r="8" fill="#f59e0b" />
          <text x="448" y="212" fill="#cbd5e1" fontSize="10" textAnchor="middle">Dysk kręci się co 24h w (0,0,0),</text>
          <text x="448" y="228" fill="#cbd5e1" fontSize="10" textAnchor="middle">ale Słońce musi skakać 7 000 km</text>
          <text x="448" y="252" fill="#7dd3fc" fontSize="10" fontWeight="700" textAnchor="middle">Obecnie działająca scena 3D</text>

          {/* KROK C: GŁĘBSZA MISA KERRA KRĄŻĄCA I BUJAJĄCA SIĘ POD SŁOŃCEM */}
          <text x="760" y="28" fill="#6ee7b7" fontSize="11.5" fontWeight="700" textAnchor="middle">
            ETAP III: BUJAJĄCA MISA KERRA 36°
          </text>
          {/* Centralne zawieszone Słońce w gardzieli 36° */}
          <polygon points="735,92 718,46 752,46" fill="rgba(251,191,36,0.2)" stroke="#fbbf24" strokeWidth="1.4" />
          <circle cx="735" cy="92" r="11" fill="#f59e0b" stroke="#fef08a" strokeWidth="2" />
          {/* Orbita krążenia środka głębszej misy pod Słońcem */}
          <ellipse cx="735" cy="176" rx="64" ry="18" fill="none" stroke="#a7f3d0" strokeWidth="1.3" strokeDasharray="4 3" />
          {/* Głębsza kołysząca się misa Ziemi przesunięta o ~4,25 względem Słońca */}
          <path d="M 702 152 Q 795 208 886 140" fill="none" stroke="#10b981" strokeWidth="4.5" />
          {/* Serce Ziemi pod misą sprzężone ze Słońcem */}
          <circle cx="795" cy="208" r="7.5" fill="#fb7185" stroke="#ffffff" strokeWidth="1.4" />
          <line x1="735" y1="104" x2="795" y2="200" stroke="#f43f5e" strokeWidth="1.6" strokeDasharray="4 3" />
          <text x="760" y="226" fill="#cbd5e1" fontSize="10" textAnchor="middle">Słońce w ognisku sprzężone z Jądrem;</text>
          <text x="760" y="242" fill="#cbd5e1" fontSize="10" textAnchor="middle">misa wiruje 24h, krąży i buja się ±18°</text>
          <text x="760" y="262" fill="#6ee7b7" fontSize="10" fontWeight="700" textAnchor="middle">Nowy kierunek badawczy modelu</text>
        </svg>

        {/* PRZYCISKI PRZEJŚCIA DO PRACOWNI */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() =>
              otworzEksperymentWPolachMagnetycznych({
                podzakladka: 'soczewka',
                zrodloPowrotu: 'logika',
                podzakladkaLogiki: 'misa-kerra-hiperbola',
              })
            }
            className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/55 text-rose-200 text-xs font-semibold cursor-pointer transition-colors"
          >
            Otwórz Soczewkę Magnetyczną (Pola Magnetyczne) →
          </button>
          <button
            type="button"
            onClick={() =>
              otworzEksperymentWPolachMagnetycznych({
                podzakladka: 'wiry-biegunowe-3d',
                zrodloPowrotu: 'logika',
                podzakladkaLogiki: 'misa-kerra-hiperbola',
              })
            }
            className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/55 text-sky-200 text-xs font-semibold cursor-pointer transition-colors"
          >
            Otwórz Wiry Biegunowe 3D (Pola Magnetyczne) →
          </button>
          {onJumpToDysk3D && (
            <button
              type="button"
              onClick={onJumpToDysk3D}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/55 text-emerald-200 text-xs font-semibold cursor-pointer transition-colors"
            >
              Przejdź do widoku Dysk 3D →
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
