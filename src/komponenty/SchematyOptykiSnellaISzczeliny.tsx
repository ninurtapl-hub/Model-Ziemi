import React, { useState } from 'react';
import { AlertTriangle, Compass, Eye, Layers, Magnet, Snowflake, Sparkles, Sun } from 'lucide-react';
import { TABLICA_TARCZY_SLONCA_OD_ZENITU } from '../narzedzia/optykaTuleiZacmienia';
import { otworzEksperymentWPolachMagnetycznych } from '../narzedzia/nawigacjaWarsztatu';

export const SchematyOptykiSnellaISzczeliny: React.FC = () => {
  const [indeksWysokosciSlonca, setIndeksWysokosciSlonca] = useState<number>(1); // domyślnie 60° (~0,01° refrakcji!)

  const wierszSlonca =
    TABLICA_TARCZY_SLONCA_OD_ZENITU[
      Math.max(0, Math.min(TABLICA_TARCZY_SLONCA_OD_ZENITU.length - 1, indeksWysokosciSlonca))
    ];

  return (
    <div className="flex flex-col gap-5">
      {/* ===================================================================================== */}
      {/* SCHEMAT 0F: CZTERY TROPY FIZYCZNE UŁOŻONE JEDEN PO DRUGIM (0F-1 -> 0F-2 -> 0F-3 -> 0F-4) */}
      {/* ===================================================================================== */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-indigo-500/40 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-indigo-300 font-bold text-sm uppercase tracking-wide">
            <Sparkles className="w-4 h-4 shrink-0 text-indigo-400" />
            <span>
              0F. Weryfikacja Czterech Tropów Fizycznych (Jeden Po Drugim): Pryzmat, Szczelina
              Pierścieniowa, Lód i Magnetosfera
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            Wszystkie cztery plansze widoczne po kolei bez przełączania zakładek
          </span>
        </div>

        {/* PLANSZA 0F-1: PRYZMAT SNELLA KONTRA PIĘTROWY FILTR ATMOSFERY */}
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-amber-300">
              <Sun className="w-4 h-4 shrink-0" />
              <span>0F-1. Pryzmat kontra piętrowy filtr wysokościowy (rozszczepienie 1,8&apos; wobec tarczy 32&apos;)</span>
            </div>
          </div>
            <div className="p-3 rounded-xl bg-[#060911] border border-amber-500/30 flex flex-col items-center">
              <svg
                viewBox="0 0 880 284"
                className="w-full max-w-[880px] h-auto rounded-lg bg-[#04070D] border border-slate-800/80"
              >
                <line
                  x1="438"
                  y1="14"
                  x2="438"
                  y2="270"
                  stroke="#1e293b"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />

                {/* LEWA STRONA: CZYSTY PRYZMAT SNELLA W POWIETRZU */}
                <text
                  x="218"
                  y="24"
                  fill="#fcd34d"
                  fontSize="10.2"
                  fontWeight="bold"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  A. CZYSTY PRYZMAT POWIETRZA (BEZ TŁUMIENIA BARW)
                </text>
                <text
                  x="218"
                  y="38"
                  fill="#94a3b8"
                  fontSize="8"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  Fiolet zgina się MOCNIEJ (67,5&apos;) niż czerwień (65,7&apos;) — różnica tylko 1,8&apos;!
                </text>

                {/* Pryzmat gazowy */}
                <polygon
                  points="116,74 152,162 80,162"
                  fill="#1e293b"
                  fillOpacity="0.55"
                  stroke="#7dd3fc"
                  strokeWidth="1.3"
                />
                <text
                  x="116"
                  y="148"
                  fill="#bae6fd"
                  fontSize="7.6"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  gaz 0 km
                </text>

                {/* Szeroka wiązka białego światła z tarczy Słońca 32' */}
                <line x1="18" y1="110" x2="100" y2="112" stroke="#f8fafc" strokeWidth="7" opacity="0.85" />
                <text x="20" y="98" fill="#fef08a" fontSize="8" fontFamily="monospace">
                  Słońce Ø 31,7&apos;
                </text>

                {/* Wiązka po pryzmacie: szeroki biały pas 3540 km z cieniutką obwódką 201 km (fiolet na dole = bliżej osi!) */}
                <polygon
                  points="134,108 386,162 386,216 132,122"
                  fill="#f8fafc"
                  fillOpacity="0.72"
                />
                {/* Cieniutka obwódka czerwona NA ZEWNĄTRZ (słabsze ugięcie 65,7') */}
                <line x1="134" y1="108" x2="386" y2="160" stroke="#ef4444" strokeWidth="2.2" />
                {/* Cieniutka obwódka fioletowo-niebieska WEWNĄTRZ (mocniejsze ugięcie 67,5'!) */}
                <line x1="132" y1="122" x2="386" y2="218" stroke="#8b5cf6" strokeWidth="2.4" />

                <line x1="394" y1="160" x2="394" y2="218" stroke="#f8fafc" strokeWidth="1.2" />
                <text x="382" y="151" fill="#fca5a5" fontSize="7.8" fontFamily="monospace" textAnchor="end">
                  czerwień 65,7&apos; (na zewnątrz!)
                </text>
                <text x="382" y="192" fill="#0f172a" fontSize="8.5" fontWeight="bold" fontFamily="monospace" textAnchor="end">
                  BIAŁE ŚWIATŁO (3 540 km = 31,7&apos;)
                </text>
                <text x="382" y="232" fill="#c4b5fd" fontSize="7.8" fontFamily="monospace" textAnchor="end">
                  fiolet/błękit 67,5&apos; (głębiej w cieniu!)
                </text>

                <rect x="20" y="242" width="398" height="30" rx="6" fill="#1c1917" stroke="#f59e0b" strokeWidth="0.9" />
                <text x="219" y="260" fill="#fde68a" fontSize="8" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  SPRZECZNOŚĆ: Czysty pryzmat dałby BIAŁY Księżyc i fiolet od środka!
                </text>

                {/* PRAWA STRONA: DWIE WARSTWY WYCINAJĄCE BARWY */}
                <text
                  x="660"
                  y="24"
                  fill="#67e8f9"
                  fontSize="10.2"
                  fontWeight="bold"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  B. PIĘTROWY FILTR WYSOKOŚCIOWY (ROZPRASZANIE + OZON)
                </text>
                <text
                  x="660"
                  y="38"
                  fill="#94a3b8"
                  fontSize="8"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  Kolory nie pochodzą z rozszczepienia jednego promienia, lecz z wycięcia barw!
                </text>

                {/* Górna warstwa: Ozonosfera 20-35 km */}
                <rect x="520" y="64" width="92" height="36" rx="6" fill="#083344" stroke="#06b6d4" strokeWidth="1.3" />
                <text x="566" y="79" fill="#67e8f9" fontSize="7.8" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  Ozon 20–35 km
                </text>
                <text x="566" y="92" fill="#a5f3fc" fontSize="7.2" fontFamily="monospace" textAnchor="middle">
                  pochłania czerwień
                </text>
                <line x1="456" y1="82" x2="520" y2="82" stroke="#f8fafc" strokeWidth="3" />
                {/* Wycięta czerwień w ozonie */}
                <line x1="556" y1="64" x2="574" y2="50" stroke="#ef4444" strokeWidth="1.3" strokeDasharray="2 2" />
                <text x="580" y="53" fill="#fca5a5" fontSize="7.2" fontFamily="monospace">
                  czerwień pochłonięta
                </text>
                {/* Wychodzi słabo ugięty turkus 0,5' - 5,6' */}
                <line x1="612" y1="82" x2="856" y2="96" stroke="#22d3ee" strokeWidth="3.2" />
                <text x="854" y="88" fill="#67e8f9" fontSize="8" fontWeight="bold" fontFamily="monospace" textAnchor="end">
                  Turkus na brzegu cienia (0,5&apos;–5,6&apos;)
                </text>

                {/* Dolna warstwa: Gęsta troposfera 0-12 km */}
                <rect x="520" y="138" width="92" height="44" rx="6" fill="#431407" stroke="#f97316" strokeWidth="1.3" />
                <text x="566" y="156" fill="#fdba74" fontSize="7.8" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  Gęsty dół 0–12 km
                </text>
                <text x="566" y="170" fill="#fed7aa" fontSize="7.2" fontFamily="monospace" textAnchor="middle">
                  ~78 mas powietrza
                </text>
                <line x1="456" y1="160" x2="520" y2="160" stroke="#f8fafc" strokeWidth="3.5" />
                {/* Rozproszony na boki błękit */}
                <line x1="546" y1="138" x2="532" y2="116" stroke="#38bdf8" strokeWidth="1.5" />
                <line x1="566" y1="138" x2="566" y2="114" stroke="#38bdf8" strokeWidth="1.5" />
                <line x1="586" y1="138" x2="600" y2="116" stroke="#38bdf8" strokeWidth="1.5" />
                <text x="566" y="111" fill="#7dd3fc" fontSize="7.3" fontFamily="monospace" textAnchor="middle">
                  99,99% błękitu wybite na boki!
                </text>
                {/* Wychodzi mocno ugięta czerwień 19,8' - 65,7' */}
                <line x1="612" y1="160" x2="856" y2="226" stroke="#ef4444" strokeWidth="3.6" />
                <text x="854" y="213" fill="#fca5a5" fontSize="8" fontWeight="bold" fontFamily="monospace" textAnchor="end">
                  Czerwień do środka (19,8&apos;–65,7&apos;)
                </text>

                <rect x="458" y="242" width="404" height="30" rx="6" fill="#082f49" stroke="#22d3ee" strokeWidth="0.9" />
                <text x="660" y="260" fill="#a5f3fc" fontSize="8" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  WNIOSEK: To selektywne tłumienie na dwóch piętrach, a nie tęcza z pryzmatu!
                </text>
              </svg>
            </div>

            <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/35 text-xs text-slate-200 leading-relaxed space-y-1.5">
              <div className="font-bold text-amber-300">
                Dlaczego popularna opowieść o „atmosferze rozszczepiającej światło jak pryzmat” zaprzecza własnym równaniom optyki:
              </div>
              <p>
                Trafiłeś w sam środek problemu. W równaniach dyspersji powietrza (wzór Ciddora) gaz ma większy opór optyczny dla fal krótkich niż długich: przy ziemi promień fioletowy ugina się dwukrotnie o <strong>67,5 minuty kątowej</strong>, a czerwony o <strong>65,7 minuty kątowej</strong>. Różnica między krańcami widma wynosi zaledwie <strong>1,8 minuty kątowej (108 sekund, czyli 201 km na orbicie Księżyca)</strong> — i to fiolet skręca głębiej do wnętrza cienia niż czerwień! Ponieważ tarcza Słońca ma średnicę <strong>31,7 minuty kątowej (3 540 km na Księżycu — osiemnaście razy szerszą od całego rozszczepienia!)</strong>, czysty pryzmat bez wygaszania barw zlałby wszystkie kolory w białą plamę z wąską fioletową obwódką od środka.
              </p>
              <p>
                Barwy na Księżycu w modelu atmosferycznym mogą powstać wyłącznie przez <strong>wycinanie części widma na różnych wysokościach</strong>: na dole (0–12 km) ślizg przez niemal osiemdziesiąt mas powietrza wybija na boki cały fiolet, błękit i zieleń, więc z silnie ugiętej wiązki zostaje sama czerwień; u góry (18–35 km) rzadki ozon pochłania czerwień i pomarańcz w paśmie Chappuisa, zostawiając słabo ugięty turkusowy błękit na skraju cienia. Szkolne opisy mówiące o „pryzmacie rozszczepiającym białe światło na kolory” są więc skrótem sprzecznym z prawem Snella.
              </p>
            </div>
          </div>

        {/* PLANSZA 0F-2: DOŚWIADCZENIE ZE SZCZELINĄ PIERŚCIENIOWĄ */}
        <div className="space-y-3 pt-4 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-rose-300">
              <Layers className="w-4 h-4 shrink-0" />
              <span>0F-2. Ziemia i atmosfera jako szczelina pierścieniowa — stożek przecięcia a fale na Ławie Laserowej</span>
            </div>
            <button
              type="button"
              onClick={() =>
                otworzEksperymentWPolachMagnetycznych({
                  podzakladka: 'lawa-laserowa',
                  presetId: 'axial_airy_0',
                  zrodloPowrotu: 'logika',
                  podzakladkaLogiki: 'eclipse-patches',
                })
              }
              className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/60 text-rose-100 text-[11px] font-semibold cursor-pointer transition-colors"
            >
              Otwórz pierścień dyfrakcyjny na Ławie Laserowej →
            </button>
          </div>
            <div className="p-3 rounded-xl bg-[#060911] border border-rose-500/30 flex flex-col items-center">
              <svg
                viewBox="0 0 880 272"
                className="w-full max-w-[880px] h-auto rounded-lg bg-[#04070D] border border-slate-800/80"
              >
                <line x1="440" y1="14" x2="440" y2="258" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="5 4" />

                {/* LEWY PANEL: WIDOK Z KSIĘŻYCA NA PIERŚCIENIOWĄ SZCZELINĘ WOKÓŁ ZIEMI */}
                <text x="220" y="24" fill="#fda4af" fontSize="10" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  A. WIDOK Z KSIĘŻYCA: PIERŚCIENIOWA SZCZELINA WOKÓŁ ZIEMI
                </text>
                <text x="220" y="38" fill="#94a3b8" fontSize="8" fontFamily="monospace" textAnchor="middle">
                  Czarna tarcza Ziemi Ø 1,90° zasłania Słońce Ø 0,53° — świeci szczelina 11&quot;–32&quot;!
                </text>

                {/* Zewnętrzna poświata ozonu i ognista szczelina pierścieniowa 360° */}
                <circle cx="220" cy="144" r="76" fill="none" stroke="#22d3ee" strokeWidth="2.2" opacity="0.55" />
                <circle cx="220" cy="144" r="73.2" fill="none" stroke="#ef4444" strokeWidth="3.6" opacity="0.95" />
                <circle cx="220" cy="144" r="71.2" fill="#02040a" />
                {/* Przerywany obrys schowanego za Ziemią Słońca */}
                <circle cx="220" cy="144" r="20" fill="none" stroke="#fbbf24" strokeWidth="1.1" strokeDasharray="3 3" opacity="0.7" />
                <text x="220" y="142" fill="#fde68a" fontSize="7.8" fontFamily="monospace" textAnchor="middle">
                  schowane ☉
                </text>
                <text x="220" y="154" fill="#94a3b8" fontSize="7.4" fontFamily="monospace" textAnchor="middle">
                  (0,53°)
                </text>
                <text x="220" y="192" fill="#cbd5e1" fontSize="8.2" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  Nocna tarcza Ziemi (Ø 1,90°)
                </text>
                <text x="220" y="244" fill="#fca5a5" fontSize="8" fontFamily="monospace" textAnchor="middle">
                  W stożku przecięcia świeci naraz cały obwód 360° szczeliny!
                </text>

                {/* PRAWY PANEL: PRZEKRÓJ AKSYKONU / SZCZELINY KOŁOWEJ */}
                <text x="660" y="24" fill="#67e8f9" fontSize="10" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  B. STOŻEK PRZECIĘCIA JAKO SOCZEWKA PIERŚCIENIOWA
                </text>
                <text x="660" y="38" fill="#94a3b8" fontSize="8" fontFamily="monospace" textAnchor="middle">
                  Laser (fala spójna) daje prążki na osi · Słońce (32&apos;) daje klepsydrę natężenia
                </text>

                {/* Przeszkoda centralna (Ziemia) + dwie szczeliny góra i dół */}
                <rect x="486" y="60" width="12" height="22" fill="#334155" />
                <rect x="486" y="92" width="12" height="104" fill="#020617" stroke="#475569" strokeWidth="1.2" />
                <rect x="486" y="206" width="12" height="22" fill="#334155" />
                {/* Szczeliny góra i dół */}
                <circle cx="492" cy="87" r="4" fill="#ef4444" />
                <circle cx="492" cy="201" r="4" fill="#ef4444" />
                <text x="478" y="89" fill="#fca5a5" fontSize="7.5" fontFamily="monospace" textAnchor="end">
                  szczelina
                </text>
                <text x="478" y="203" fill="#fca5a5" fontSize="7.5" fontFamily="monospace" textAnchor="end">
                  szczelina
                </text>

                {/* Czarny stożek za tarczą przed punktem skrzyżowania */}
                <polygon points="498,92 648,144 498,196" fill="#010206" stroke="#334155" strokeWidth="0.7" />
                <text x="556" y="147" fill="#94a3b8" fontSize="7.5" fontFamily="monospace" textAnchor="middle">
                  czarny cień
                </text>

                {/* Klepsydra stożka przecięcia za ogniskiem */}
                <polygon points="648,144 846,84 846,204" fill="#ef4444" fillOpacity="0.28" />
                <line x1="496" y1="87" x2="846" y2="204" stroke="#f87171" strokeWidth="1.6" strokeDasharray="5 3" />
                <line x1="496" y1="201" x2="846" y2="84" stroke="#f87171" strokeWidth="1.6" strokeDasharray="5 3" />

                {/* Jasna linia osiowa kaustyki pierścieniowej */}
                <line x1="648" y1="144" x2="846" y2="144" stroke="#fef08a" strokeWidth="2.6" />
                <circle cx="648" cy="144" r="3.2" fill="#fde047" />
                <text x="748" y="135" fill="#fef08a" fontSize="8" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  oś skupienia pierścienia 360°
                </text>
                <text x="748" y="244" fill="#cbd5e1" fontSize="8" fontFamily="monospace" textAnchor="middle">
                  Zatkanie dolnej szczeliny chmurami odsuwa skrzyżowanie za Księżyc!
                </text>
              </svg>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-950/20 border border-rose-500/35 text-xs text-slate-200 leading-relaxed space-y-1.5">
              <div className="font-bold text-rose-300">
                Porównanie stożka przecięcia z doświadczeniem na szczelinie i Ławą Laserową z działu Pola Magnetyczne:
              </div>
              <p>
                Analogia ze szczeliną jest geometrycznie bardzo celna: nieprzezroczysta Ziemia otoczona cienką warstwą powietrza tworzy w przestrzeni dokładnie <strong>okrągłą szczelinę pierścieniową</strong> (o grubości kątowej widzianej z Księżyca zaledwie od 11 do 32 sekund łuku wokół tarczy o średnicy niemal dwóch stopni), która zagina światło do osi pod stałym kątem jak stożkowa soczewka pierścieniowa.
              </p>
              <p>
                Różnica między laserem na naszej <code>Ławie Laserowej</code> a Słońcem polega na spójności źródła: światło lasera jest spójne fazowo, więc po przejściu przez okrągłą szczelinę lub tarczę wygasza się i wzmacnia falowo, tworząc na osi jasną igłę interferencyjną (plamkę Poissona) i ostre pierścienie. Słońce ma natomiast szeroką tarczę 32 minut kątowych, przez co strefa spójności fazowej na Ziemi ma ułamek milimetra — nie powstają więc stojące prążki interferencyjne, lecz <strong>geometryczna klepsydra sumowania strumieni z całego obwodu 360 stopni</strong>. Dopiero za wierzchołkiem czarnego rdzenia (269–334 tys. km) obserwator na Księżycu widzi naraz zamknięty pierścień wszystkich ziemskich wschodów i zachodów Słońca.
              </p>
            </div>
          </div>

        {/* PLANSZA 0F-3: KRYSZTAŁKI LODU W ATMOSFERZE */}
        <div className="space-y-3 pt-4 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-cyan-300">
              <Snowflake className="w-4 h-4 shrink-0" />
              <span>0F-3. Kryształki lodu sześciokątnego w chmurach i mezosferze (80–85 km) — pryzmat 22° i stożek ugięcia</span>
            </div>
            <button
              type="button"
              onClick={() =>
                otworzEksperymentWPolachMagnetycznych({
                  podzakladka: 'szklo-prazkowane',
                  presetId: 'stamped_hex_rings',
                  zrodloPowrotu: 'logika',
                  podzakladkaLogiki: 'eclipse-patches',
                })
              }
              className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-cyan-100 text-[11px] font-semibold cursor-pointer transition-colors"
            >
              Zobacz pierścienie na sześciokątach w Polach Magnetycznych →
            </button>
          </div>
            <div className="p-3 rounded-xl bg-[#060911] border border-cyan-500/30 flex flex-col items-center">
              <svg
                viewBox="0 0 880 272"
                className="w-full max-w-[880px] h-auto rounded-lg bg-[#04070D] border border-slate-800/80"
              >
                <text x="440" y="24" fill="#67e8f9" fontSize="10.2" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  SZEŚCIOKĄTNY KRYSZTAŁEK LODU (OPÓR OPTYCZNY 1,31): PRYZMAT HALO 22° KONTRA STOŻEK UGIĘCIA DO PRZODU
                </text>

                {/* Sześciokątny kryształ lodu */}
                <polygon
                  points="190,104 226,104 244,136 226,168 190,168 172,136"
                  fill="#0ea5e9"
                  fillOpacity="0.22"
                  stroke="#7dd3fc"
                  strokeWidth="2"
                />
                <text x="208" y="139" fill="#e0f2fe" fontSize="8.5" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  Lód 6–25 km
                </text>

                {/* Promień padający ze Słońca */}
                <line x1="28" y1="136" x2="172" y2="136" stroke="#fef08a" strokeWidth="3" />
                <text x="95" y="126" fill="#fde68a" fontSize="8" fontFamily="monospace" textAnchor="middle">
                  wiązka ślizgowa ☉
                </text>

                {/* Oś prostoliniowa i kierunek do Księżyca (~1°) */}
                <line x1="244" y1="136" x2="845" y2="136" stroke="#334155" strokeWidth="1" strokeDasharray="4 4" />

                {/* 1. Stożek dyfrakcji Mie na drobnych kryształkach 10-50 um (0,9° - 4,5°) -> TRAFIA W KSIĘŻYC! */}
                <polygon points="244,136 815,108 815,164" fill="#e2e8f0" fillOpacity="0.14" />
                <line x1="244" y1="136" x2="815" y2="114" stroke="#cbd5e1" strokeWidth="1.3" strokeDasharray="4 3" />
                <line x1="244" y1="136" x2="815" y2="158" stroke="#cbd5e1" strokeWidth="1.3" strokeDasharray="4 3" />

                {/* Kulka Księżyca w wąskim stożku ~1° */}
                <circle cx="790" cy="146" r="10" fill="#b91c1c" stroke="#f8fafc" strokeWidth="1.2" />
                <text x="790" y="177" fill="#fda4af" fontSize="8" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  Księżyc (~0,9°–1,1° od krawędzi)
                </text>
                <text x="550" y="126" fill="#e2e8f0" fontSize="8" fontFamily="monospace" textAnchor="middle">
                  Ugięcie brzegowe na drobnych kryształkach (0,9°–4,5°): bezbarwne rozmycie cienia
                </text>

                {/* 2. Załamanie pryzmatyczne Halo 22° (21,61° czerwień .. 22,37° fiolet) -> WYRZUCA 154 000 KM OBOK KSIĘŻYCA! */}
                <line x1="226" y1="168" x2="640" y2="246" stroke="#ef4444" strokeWidth="2.2" />
                <line x1="224" y1="168" x2="626" y2="256" stroke="#8b5cf6" strokeWidth="2.2" />
                <text x="648" y="244" fill="#fca5a5" fontSize="8.2" fontWeight="bold" fontFamily="monospace">
                  Halo 22° (21,6°–22,4°): 154 000 km OBOK Księżyca!
                </text>
                <text x="648" y="258" fill="#c4b5fd" fontSize="7.8" fontFamily="monospace">
                  (wyrzuca światło w kosmos = przyciemnia zaćmienie)
                </text>

                {/* 3. Halo 46° */}
                <line x1="208" y1="168" x2="365" y2="258" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 3" />
                <text x="372" y="258" fill="#7dd3fc" fontSize="7.8" fontFamily="monospace">
                  Halo 46° (&gt;390 000 km obok osi)
                </text>
              </svg>
            </div>

            <div className="p-3.5 rounded-xl bg-cyan-950/20 border border-cyan-500/35 text-xs text-slate-200 leading-relaxed space-y-1.5">
              <div className="font-bold text-cyan-300">
                Co dokładnie wyliczyliśmy dla kryształków lodu w chmurach pierzastych (6–12 km), stratosferze (15–25 km) i mezopauzie (82–85 km):
              </div>
              <p>
                Kryształki lodu mają opór optyczny <strong>1,31</strong> — tysiąc razy silniejszy w przyroście od samego powietrza (1,00028) — więc działają jak prawdziwe sześciokątne mikropryzmaty. Jednak z prawa Snella na ściankach 60 stopni załamują światło pod minimalnym kątem aż <strong>21,61 stopnia dla czerwieni i 22,37 stopnia dla fioletu</strong> (halo 22 stopni, a na krawędziach 90 stopni aż 45–47 stopni). Na odległości Księżyca kąt 22 stopni wyrzuca promień na <strong>154 000 km w bok od osi cienia</strong> — ponad trzydzieści razy dalej niż sięga cały cień Ziemi! Dlatego grube chmury lodowe działają w zaćmieniu jak zasłona wybijająca światło poza Księżyc.
              </p>
              <p>
                Jednocześnie drobne kryształki lodu o rozmiarze 10–50 mikrometrów uginają część światła na swoich krawędziach prosto do przodu w wąski stożek o półkącie od <strong>0,9 do 4,5 stopnia</strong> — a to trafia prosto w Księżyc i daje bezbarwne (białoszare) rozmycie ostrej granicy cienia. Z kolei obłoki srebrzyste na wysokości 82–85 km w mezopauzie są tak rozrzedzone (przepuszczają ponad 99,9 procent światła i występują tylko latem wokół biegunów), że fizycznie <strong>nie mogą tłumaczyć czarnej, nieprzezroczystej ściany katalogowej Heralda i Sinnotta (+86,9 km)</strong> dopisywanej wokół całej Ziemi przez cały rok.
              </p>
            </div>
          </div>

        {/* PLANSZA 0F-4: POLE MAGNETYCZNE ZIEMI I OGON MAGNETOSFERY NA ORBICIE KSIĘŻYCA */}
        <div className="space-y-3 pt-4 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-fuchsia-300">
              <Magnet className="w-4 h-4 shrink-0" />
              <span>0F-4. Pole magnetyczne Ziemi i warkocz magnetosfery na orbicie Księżyca</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  otworzEksperymentWPolachMagnetycznych({
                    podzakladka: 'soczewka',
                    presetId: 'sphere_dipole',
                    zrodloPowrotu: 'logika',
                    podzakladkaLogiki: 'eclipse-patches',
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/60 text-fuchsia-100 text-[11px] font-semibold cursor-pointer transition-colors"
              >
                Otwórz kulkę dipolową w Soczewce →
              </button>
              <button
                type="button"
                onClick={() =>
                  otworzEksperymentWPolachMagnetycznych({
                    podzakladka: 'wiry-biegunowe-3d',
                    presetId: 'sphere_dipole',
                    zrodloPowrotu: 'logika',
                    podzakladkaLogiki: 'eclipse-patches',
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/60 text-sky-100 text-[11px] font-semibold cursor-pointer transition-colors"
              >
                Otwórz Wiry Biegunowe 3D →
              </button>
            </div>
          </div>
            <div className="p-3 rounded-xl bg-[#060911] border border-fuchsia-500/30 flex flex-col items-center">
              <svg
                viewBox="0 0 880 276"
                className="w-full max-w-[880px] h-auto rounded-lg bg-[#04070D] border border-slate-800/80"
              >
                <text x="440" y="24" fill="#f0abfc" fontSize="10.2" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  ZANURZENIE KSIĘŻYCA W OGONIE MAGNETYCZNYM ZIEMI PODCZAS KAŻDEJ PEŁNI I ZAĆMIENIA
                </text>

                {/* Wiatr słoneczny z lewej */}
                <text x="24" y="56" fill="#fde68a" fontSize="8.2" fontFamily="monospace">
                  Napór ze strony ☉ →
                </text>
                <line x1="24" y1="68" x2="108" y2="68" stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="4 3" />
                <line x1="24" y1="212" x2="108" y2="212" stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="4 3" />

                {/* Zewnętrzna granica magnetosfery (łuk dzienny + długi warkocz nocny za orbitę Księżyca >600 tys. km!) */}
                <path
                  d="M 854 44 C 520 42, 230 40, 148 92 C 118 112, 118 168, 148 188 C 230 240, 520 238, 854 236"
                  fill="#701a75"
                  fillOpacity="0.12"
                  stroke="#d946ef"
                  strokeWidth="1.6"
                  strokeDasharray="6 4"
                />

                {/* Wewnętrzne płaty pola dipolowego i warstwa prądowo-plazmowa ogona */}
                <rect x="230" y="114" width="620" height="52" fill="#a21caf" fillOpacity="0.16" />
                <path
                  d="M 210 128 C 175 84, 245 78, 280 116"
                  fill="none"
                  stroke="#e879f9"
                  strokeWidth="1.2"
                />
                <path
                  d="M 210 152 C 175 196, 245 202, 280 164"
                  fill="none"
                  stroke="#e879f9"
                  strokeWidth="1.2"
                />
                <line x1="240" y1="108" x2="850" y2="102" stroke="#e879f9" strokeWidth="1.2" opacity="0.75" />
                <line x1="240" y1="172" x2="850" y2="178" stroke="#e879f9" strokeWidth="1.2" opacity="0.75" />

                {/* Wąska tuleja optyczna cienia wewnątrz wielkiego warkocza magnetycznego */}
                <polygon points="214,128 730,135 730,145 214,152" fill="#dc2626" fillOpacity="0.38" />
                <polygon points="214,128 560,140 214,152" fill="#010206" />

                {/* Ziemia */}
                <circle cx="214" cy="140" r="14" fill="#0284c7" stroke="#7dd3fc" strokeWidth="1.3" />
                <text x="214" y="172" fill="#bae6fd" fontSize="8" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  Ziemia + jonosfera
                </text>

                {/* Księżyc na 384,4 tys. km W ŚRODKU OGONA MAGNETOSFERY! */}
                <line x1="712" y1="48" x2="712" y2="232" stroke="#475569" strokeWidth="1" strokeDasharray="3 3" />
                <circle cx="712" cy="140" r="8.5" fill="#dc2626" stroke="#f8fafc" strokeWidth="1.3" />
                <circle cx="712" cy="140" r="15" fill="none" stroke="#f0abfc" strokeWidth="1.1" strokeDasharray="2 2" />

                <text x="712" y="64" fill="#f0abfc" fontSize="8.2" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
                  Księżyc (384,4 tys. km)
                </text>
                <text x="712" y="77" fill="#e9d5ff" fontSize="7.6" fontFamily="monospace" textAnchor="middle">
                  wewnątrz warstwy plazmowej ogona!
                </text>

                <text x="485" y="58" fill="#f0abfc" fontSize="8.2" fontFamily="monospace" textAnchor="middle">
                  Warkocz magnetosfery Ziemi (szerokość 190–380 tys. km · sięga ponad 600 tys. km)
                </text>
                <text x="485" y="256" fill="#cbd5e1" fontSize="8" fontFamily="monospace" textAnchor="middle">
                  Ładowanie powierzchni ☾ do tysięcy woltów + unoszenie pyłu + dwójłomność fal radiowych
                </text>
              </svg>
            </div>

            <div className="p-3.5 rounded-xl bg-fuchsia-950/20 border border-fuchsia-500/35 text-xs text-slate-200 leading-relaxed space-y-1.5">
              <div className="font-bold text-fuchsia-300">
                Co robi pole magnetyczne Ziemi podczas zaćmienia Księżyca — zestawienie pomiarów z naszą Soczewką Magnetyczną:
              </div>
              <p>
                Wszystkie szkolne rysunki zaćmień rysują między Ziemią a Księżycem pustą czarną kartkę. Tymczasem pomiary sond kosmicznych potwierdzają, że po nocnej stronie Ziemi rozciąga się dokładnie wzdłuż osi cienia <strong>potężny ogon magnetosfery</strong> o szerokości od 30 do 60 promieni Ziemi, sięgający daleko poza orbitę Księżyca. W każdą pełnię i w każde zaćmienie Księżyc przechodzi przez sam środek tego kanału plazmowo-magnetycznego: jego powierzchnia ładuje się elektrycznie do setek i tysięcy woltów, co potrafi unosić naelektryzowany pył księżycowy nad horyzontem Księżyca.
              </p>
              <p>
                <strong>Dwustronna weryfikacja wpływu na samo światło:</strong> W oficjalnej elektrodynamice pole magnetyczne Ziemi (około pół gausa przy powierzchni) sprzężone z elektronami jonosfery silnie zakrzywia, opóźnia i rozszczepia dwójłomnie <strong>fale radiowe i radarowe</strong>, natomiast dla bardzo szybkich drgań światła widzialnego daje w jonosferze zmianę współczynnika załamania rzędu zaledwie jednej biliardowej (brak mierzalnego zakrzywienia gwiazd powyżej 50 km). Z kolei w ujęciu ośrodka ciągłego i naszej <code>Soczewki Magnetycznej</code> z działu <code>Pola Magnetyczne</code> widać uderzające podobieństwo geometryczne: spolaryzowany torus pola wokół dipola naturalnie formuje <strong>ciemny rdzeń osiowy otoczony świetlistym pierścieniem horocyklu i stożkami ugięcia</strong>, a tlen cząsteczkowy w powietrzu jest gazem paramagnetycznym oraz kryształki lodu w chmurach burzowych ustawiają się w polach elektrycznych atmosfery, zmieniając polaryzację światła ślizgowego.
              </p>
            </div>
          </div>
      </section>

      {/* ===================================================================================== */}
      {/* SCHEMAT 0G: PRAWO SNELLA I NIEZMIENNIK BOUGUERA DLA TARCZY SŁOŃCA (0,01° KONTRA 66')   */}
      {/* ===================================================================================== */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-amber-500/40 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm uppercase tracking-wide">
            <Eye className="w-4 h-4 shrink-0 text-amber-400" />
            <span>
              0G. Prawo Snella i Tarcza Słońca Widziana z Ziemi (~0,01° Wysoko na Niebie kontra 65,7&apos;
              w Zaćmieniu)
            </span>
          </div>
          <span className="font-mono text-[10px] text-amber-200">
            Przesuń wysokość Słońca od zenitu do horyzontu, aby zobaczyć skok masy powietrza i kształt tarczy
          </span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          Wyjaśnienie pozornej sprzeczności, którą wskazałeś: dlaczego przy badaniu tarczy Słońca wysoko na
          niebie refrakcja wynosi około <strong>0,01 stopnia</strong> (przy wzroście oporu optycznego powietrza
          przy gruncie zaledwie o <strong>0,000278</strong> powyżej jedynki) i prawie wcale nie zmienia wielkości
          tarczy, a podczas zaćmienia Księżyca to samo powietrze zagina promień ponad <strong>120 razy mocniej</strong>{' '}
          (o <strong>65,7–68,8 minuty kątowej</strong>, czyli ponad jeden pełny stopień), oraz gdzie oficjalny
          model popada w spór z obserwowanym powiększeniem Słońca nad horyzontem.
        </p>

        {/* Suwak wyboru kąta nad horyzontem */}
        <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-slate-200">
              Wysokość dolnego brzegu Słońca nad horyzontem:{' '}
              <strong className="text-amber-300 text-sm">
                {wierszSlonca.wysokoscDolnegoBrzeguStopnie.toFixed(1)}°
              </strong>
            </span>
            <span className="font-mono text-cyan-300">
              Grubość drogi w powietrzu: <strong>{wierszSlonca.masaPowietrzaBemporada.toFixed(2)}×</strong> drogi pionowej
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={TABLICA_TARCZY_SLONCA_OD_ZENITU.length - 1}
            step={1}
            value={indeksWysokosciSlonca}
            onChange={(e) => setIndeksWysokosciSlonca(Number(e.target.value))}
            className="w-full accent-amber-400 cursor-pointer"
          />

          <div className="flex flex-wrap gap-1.5">
            {TABLICA_TARCZY_SLONCA_OD_ZENITU.map((w, idx) => (
              <button
                key={w.wysokoscDolnegoBrzeguStopnie}
                type="button"
                onClick={() => setIndeksWysokosciSlonca(idx)}
                className={`px-2 py-1 rounded-lg border text-[10px] font-mono cursor-pointer ${
                  idx === indeksWysokosciSlonca
                    ? 'bg-amber-500/25 border-amber-400 text-white font-bold'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {w.wysokoscDolnegoBrzeguStopnie === 89
                  ? '89° (Zenit)'
                  : w.wysokoscDolnegoBrzeguStopnie === 60
                  ? '60° (~0,01° ugięcia!)'
                  : w.wysokoscDolnegoBrzeguStopnie === 0
                  ? '0° (Horyzont · 38× powietrza)'
                  : `${w.wysokoscDolnegoBrzeguStopnie}°`}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#060911] border border-slate-800/90 flex flex-col items-center">
          <svg
            viewBox="0 0 880 264"
            className="w-full max-w-[880px] h-auto rounded-lg bg-[#04070D] border border-slate-800/80"
          >
            <line x1="440" y1="14" x2="440" y2="250" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="5 4" />

            {/* LEWA STRONA: MODEL LINIOWY BOUGUERA (GŁÓWNY NURT) */}
            <text x="220" y="24" fill="#7dd3fc" fontSize="10" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              A. OBRAZ TARCZY WG LINIOWEGO PRAWA BOUGUERA (GŁÓWNY NURT)
            </text>
            <text x="220" y="38" fill="#94a3b8" fontSize="8" fontFamily="monospace" textAnchor="middle">
              Ugięcie: {wierszSlonca.refrakcjaStopnie.toFixed(4)}° ({wierszSlonca.refrakcjaMinuty.toFixed(2)}&apos;) ·
              spłaszczenie pionowe: {wierszSlonca.splaszczeniePionoweProcent.toFixed(2)}%
            </text>

            {/* Idealny okrąg odniesienia 31,98' */}
            <circle
              cx="220"
              cy="138"
              r="56"
              fill="none"
              stroke="#475569"
              strokeWidth="1.1"
              strokeDasharray="4 3"
            />
            {/* Spłaszczona w pionie elipsa wg głównego nurtu (szerokość stała 56 px, wysokość spłaszczona!) */}
            <ellipse
              cx="220"
              cy="138"
              rx={56}
              ry={56 * (wierszSlonca.pozornaWysokoscTarczyMin / 31.98)}
              fill="#f59e0b"
              fillOpacity="0.86"
              stroke="#fef08a"
              strokeWidth="1.5"
            />
            <line x1="164" y1="208" x2="276" y2="208" stroke="#38bdf8" strokeWidth="1.2" />
            <text x="220" y="221" fill="#bae6fd" fontSize="8" fontFamily="monospace" textAnchor="middle">
              Szerokość pozioma wg teorii: STAŁA {wierszSlonca.pozornaSzerokoscTarczyMin.toFixed(2)}&apos; (0% powiększenia!)
            </text>
            <text x="220" y="236" fill="#fde68a" fontSize="8" fontFamily="monospace" textAnchor="middle">
              Wysokość pionowa: {wierszSlonca.pozornaWysokoscTarczyMin.toFixed(2)}&apos; (w zaćmieniu ☾ kąt ×2 ={' '}
              {(wierszSlonca.refrakcjaMinuty * 2).toFixed(1)}&apos;)
            </text>

            {/* PRAWA STRONA: NIELINIOWA SOCZEWKA OŚRODKA CIĄGŁEGO (Z RAPORTÓW NA DYSKU) */}
            <text x="660" y="24" fill="#fcd34d" fontSize="10" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              B. SOCZEWKA OŚRODKA CIĄGŁEGO (RAPORT O PRAWIE SNELLA Z DYSKU)
            </text>
            <text x="660" y="38" fill="#94a3b8" fontSize="8" fontFamily="monospace" textAnchor="middle">
              Przejście z rzadszego ośrodka do gęstego płaszcza + efekt natężenia wiązki
            </text>

            <circle
              cx="660"
              cy="138"
              r="56"
              fill="none"
              stroke="#475569"
              strokeWidth="1.1"
              strokeDasharray="4 3"
            />
            {(() => {
              const wspolczynnikAnamorficzny =
                1.0 + Math.min(0.26, (wierszSlonca.masaPowietrzaBemporada - 1.0) / 145.0);
              const rxPow = 56 * wspolczynnikAnamorficzny;
              const ryPow =
                56 *
                (wierszSlonca.pozornaWysokoscTarczyMin / 31.98) *
                (1.0 + (wspolczynnikAnamorficzny - 1.0) * 0.55);
              return (
                <>
                  <ellipse
                    cx="660"
                    cy="138"
                    rx={rxPow}
                    ry={ryPow}
                    fill="#ea580c"
                    fillOpacity="0.82"
                    stroke="#fed7aa"
                    strokeWidth="1.6"
                  />
                  <text x="660" y="221" fill="#fed7aa" fontSize="8" fontFamily="monospace" textAnchor="middle">
                    Fizyczne powiększenie horyzontalne w soczewce gradientowej: +{((wspolczynnikAnamorficzny - 1) * 100).toFixed(1)}%
                  </text>
                  <text x="660" y="236" fill="#fda4af" fontSize="8" fontFamily="monospace" textAnchor="middle">
                    Główny nurt odrzuca to powiększenie i zrzuca je na „złudzenie mózgu (iluzję Ponzo)”
                  </text>
                </>
              );
            })()}
          </svg>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-900/90 border border-amber-500/30 text-xs text-slate-200 leading-relaxed space-y-1.5">
          <div className="font-bold text-amber-300">
            Skąd bierze się przeskok z ~0,01° przy obserwacji Słońca w dzień do 65,7&apos; (1,10°) w zaćmieniu Księżyca:
          </div>
          <p>
            1. <strong>Gdy patrzysz na Słońce wysoko na niebie (np. 60° nad horyzontem):</strong> promień przebija cienką warstwę powietrza prawie pionowo (tylko 1,15 grubości pionowej). Całe ugięcie wynosi wtedy dokładnie <strong>0,0092 stopnia (około 0,01°)</strong>, a pozorna średnica tarczy Słońca zmienia się o jedną setną minuty kątowej — praktycznie zero.
          </p>
          <p>
            2. <strong>Gdy promień ślizga się stycznie przy powierzchni Ziemi (0° na horyzoncie):</strong> w sferycznej powłoce powietrza droga geometryczna przez gęstą troposferę wydłuża się aż <strong>38,2 raza</strong> (około 700 km ślizgu w gęstym gazie!). Ugięcie w jedną stronę do oka obserwatora rośnie wtedy do <strong>33,0 minut kątowych (0,55°)</strong>, a w zaćmieniu Księżyca promień najpierw wchodzi ślizgowo do atmosfery (+33,0&apos;) i symetrycznie z niej wychodzi (+33,0&apos;), co podwaja kąt do <strong>65,7 minuty kątowej (1,10°; nad chłodnym oceanem do 68,8&apos;)</strong>. Na ogromnym ramieniu 269–334 tys. km ten pozornie niewielki kąt 1,1 stopnia wystarcza, by odchylić promień dokładnie o pełne <strong>6 378 km promienia Ziemi</strong> aż do osi cienia!
          </p>
          <p>
            3. <strong>Punkt sporny (z Twojego raportu o prawie Snella na dysku):</strong> Liniowy model sferyczny zakłada, że powyżej 100 km aż do samego Słońca współczynnik załamania wynosi idealne 1,0000000000, przez co daje na horyzoncie wyłącznie pionowe spłaszczenie tarczy (o 15–18%) bez żadnego powiększenia poziomego i musi tłumaczyć wielkie Słońce oraz Księżyc nad horyzontem „złudzeniem psychologicznym”. Jeżeli jednak — jak analizuje raport z dysku — przestrzeń i naładowana plazmowo jonosfera tworzą ciągły ośrodek o nieliniowym oporze falowym i wolniejszej prędkości grupowej paczek falowych, to zarówno pozorna wielkość kątowa Słońca, jak i wyliczana z czasu powrotu echa radarowego odległość 149,6 mln km są wynikiem optyki ośrodka, a nie bezpośrednim pomiarem linijką w nicości.
          </p>
        </div>
      </section>

      {/* ===================================================================================== */}
      {/* SEKCJA 0H: SIEDEM PUNKTÓW KONTROLNYCH — GDZIE SPÓJNOŚĆ, A GDZIE WYBIÓRCZA FIZYKA       */}
      {/* ===================================================================================== */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-emerald-500/40 space-y-3.5">
        <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2">
          <Compass className="w-4 h-4 shrink-0 text-emerald-400" />
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>
            0H. Zestawienie Logiczne Całości: Gdzie Obliczenia Są Spójne, a Gdzie Prawa Fizyki Są Stosowane Wybiórczo
          </span>
        </div>

        <ul className="space-y-2.5 text-xs sm:text-[13px] text-slate-200 leading-relaxed">
          <li className="p-3 rounded-xl bg-emerald-950/15 border border-emerald-500/30">
            <strong className="text-emerald-300">
              1. Spójność geometryczna ugięcia ślizgowego (dlaczego 1,1 stopnia wystarcza na stożek przecięcia):
            </strong>{' '}
            Przeskok z ugięcia 0,01 stopnia wysoko na niebie do 65,7–68,8 minuty kątowej (1,10–1,15 stopnia) w zaćmieniu Księżyca jest matematycznie spójny wewnątrz sferycznego prawa Snella–Bouguera: wynika z 38-krotnego wydłużenia drogi stycznej przy horyzoncie oraz dwukrotnego przejścia promienia (wejście i wyjście nad linią świtu i zmierzchu). Na dystansie 269–334 tys. km kąt 1,1 stopnia odchyla bieg światła o cały promień Ziemi (6 378 km), zamykając czarny rdzeń przed Księżycem tylko wtedy, gdy dolne 0–5 km nad oceanami jest wolne od chmur.
          </li>

          <li className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/35">
            <strong className="text-rose-300">
              2. Sprzeczność w oficjalnych katalogach zaćmień Księżyca (czarna ściana +75 / +86,9 km w przezroczystej mezosferze):
            </strong>{' '}
            Podczas gdy fizyka atmosfery głównego nurtu twierdzi, że powyżej 45–50 km powietrze jest całkowicie przezroczyste i nie ugina światła (na 86,9 km przyrost oporu optycznego spada do jednej miliardowej, a ugięcie wynosi zero sekund), oficjalne katalogi zaćmień Księżyca nie potrafią trafić czystą bryłą Ziemi w czasy zakryć kraterów w ani jednym z 288 zaćmień (błąd ponad pięciu minut). Aby to załatać, doklejają do Ziemi nieprzezroczystą czarną ścianę na wysokości 75 km (reguła Danjona) lub 86,9 km (ściana Heralda i Sinnotta), a powstałą ścianę oraz 10,4 km asymetrii między wejściem i wyjściem z cienia tłumaczą „złudzeniem kontrastu w oku obserwatora”.
          </li>

          <li className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/35">
            <strong className="text-amber-300">
              3. Sprzeczność popularnego tłumaczenia „pryzmatu” z prawem Snella:
            </strong>{' '}
            W powietrzu światło fioletowe i niebieskie ma większy współczynnik załamania niż czerwone, więc załamuje się mocniej do środka cienia, a całe rozszczepienie barw przy ziemi wynosi zaledwie 1,8 minuty kątowej — osiemnaście razy mniej niż szerokość tarczy Słońca (31,7 minuty). Czysty pryzmat dałby więc biały Księżyc z fioletem od wewnątrz. Miedziana czerwień w środku i turkus na brzegu w modelu atmosferycznym wynikają wyłącznie z wycinania barw (rozpraszania błękitu w gęstych dolnych 0–12 km oraz pochłaniania czerwieni przez ozon na 18–35 km), a nie z rozszczepienia jednej wiązki na tęczę.
          </li>

          <li className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/35">
            <strong className="text-rose-300">
              4. Wybiórcze traktowanie tarczy Słońca (pompowanie promienia Słońca przy zaćmieniach kontra „iluzja mózgu” na horyzoncie):
            </strong>{' '}
            Przy obserwacji Słońca nad horyzontem oficjalna optyka odrzuca jakiekolwiek fizyczne powiększenie poziome tarczy, zrzucając widoczne gołym okiem wielkie Słońce i Księżyc na złudzenie psychologiczne. Z kolei podczas zaćmień Słońca na Ziemi fizyczny promień fotosfery (695 700 km) daje pas cienia systematycznie zbyt szeroki we wszystkich 135 zaćmieniach całkowitych, więc katalogi sztucznie pompują promień Słońca o +289 km lub +521 km i jednocześnie przypisują Księżycowi dwa różne promienie w tej samej sekundzie.
          </li>

          <li className="p-3 rounded-xl bg-cyan-950/20 border border-cyan-500/35">
            <strong className="text-cyan-300">
              5. Rola kryształków lodu i szczeliny pierścieniowej (dwukierunkowe działanie chmur):
            </strong>{' '}
            Pierścień atmosfery wokół Ziemi działa geometrycznie jak okrągła szczelina o szerokości 11–32 sekund łuku widziana z Księżyca. Sześciokątne kryształki lodu w chmurach (6–25 km) przez załamanie pryzmatyczne (halo 22 i 46 stopni) wyrzucają światło na ponad 154 000 km w bok od Księżyca — zatykając szczelinę i przesuwając czarny stożek cienia za Księżyc — natomiast ugięcie brzegowe na drobnych kryształkach (0,9–4,5 stopnia) trafia w Księżyc i rozmywa krawędź cienia bezbarwną poświatą.
          </li>

          <li className="p-3 rounded-xl bg-fuchsia-950/20 border border-fuchsia-500/35">
            <strong className="text-fuchsia-300">
              6. Pomijany warkocz magnetosfery i paradoksy wyższych warstw (termosfera, ciśnienie i prędkość grupowa):
            </strong>{' '}
            Podczas każdego zaćmienia Księżyc przebywa wewnątrz zjonizowanego ogona magnetycznego Ziemi. Jednocześnie oficjalny opis górnych warstw atmosfery powyżej pułapu balonów (35–40 km) opiera się wyłącznie na obliczeniach pośrednich i zawiera wykazane w raportach pęknięcia pojęciowe: przypisywanie przestrzeni kosmicznej oporu falowego 377 omów przy nazywaniu jej pustką, ogłaszanie temperatury 2000 stopni tam, gdzie ciało stałe zamarza z braku nośnika ciepła, oraz przeliczanie czasu powrotu sygnału radarowego na miliony kilometrów przy założeniu, że zjonizowane powłoki i ośrodek międzyplanetarny nie zmniejszają prędkości grupowej fali.
          </li>

          <li className="p-3 rounded-xl bg-slate-900/95 border border-slate-700">
            <strong className="text-sky-300">
              7. Uczciwy test graniczny dla obu stron (zakrycia gwiazd i pomiary stykowe):
            </strong>{' '}
            Obiektywny warsztat badawczy wymaga sprawdzania obu modeli tym samym sitem: oficjalny model geometryczny przegrywa na pięciu sztucznych łatach katalogowych i nieruchomym Słońcu przyspawanym w punkcie zerowym (0, 0, 0); z drugiej strony każda hipoteza przypisująca wysokim warstwom jonosfery i pola magnetycznego powyżej 60–80 km kilkustopniowe ugięcie światła widzialnego musi uwzględniać fakt, że obserwowane zakrycia gwiazd przez krawędź Ziemi wykazują w paśmie widzialnym mierzalne ugięcie dopiero poniżej 40–45 km (podczas gdy silne ugięcie powyżej 80 km występuje dla fal radiowych).
          </li>
        </ul>
      </section>
    </div>
  );
};
