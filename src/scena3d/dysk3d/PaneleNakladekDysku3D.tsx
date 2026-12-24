import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Compass,
  Crosshair,
  Disc,
  Layers,
  Moon,
  Ruler,
  Sun,
  Video,
} from 'lucide-react';
import { CelestialPosition } from '../../typy/astrologia';
import {
  AutostartPrefs,
  Dysk3DDrawerId,
  Dysk3DLayersPrefs,
} from '../../narzedzia/preferencjeAutostartu';
import {
  CelestialResearchSnapshot,
  ScaleBenchmarkMode,
} from '../../narzedzia/obliczeniaBadawczeNieba';
import { DEFAULT_PLANET_HEIGHTS } from '../../narzedzia/wysokosciLeja';
import { AutostartCornerPin } from '../../komponenty/GornyPasekNawigacji';
import { CelestialResearchDrawerContent } from '../../komponenty/SzufladaBadawczaNieba';
import { KosmogramEclipseTab } from '../../komponenty/ZakladkaZacmienKosmogramu';
import {
  loadSavedPlanetHeights,
  persistPlanetHeights,
} from './wspolneDysku3D';

export interface Disk3DLayerIconMeta {
  key: keyof Dysk3DLayersPrefs;
  autostartLabel: string;
  title: string;
  compactTextButton?: boolean;
  icon: React.ReactNode;
}

export const DISK3D_LAYER_ICON_ITEMS: Disk3DLayerIconMeta[] = [
  {
    key: 'threeToruses',
    autostartLabel: 'Torus Turkusowy dysku Ziemi',
    title:
      'Torus Turkusowy — Magnetyczny Torus Rogowy Dysku Ziemi (4,25 × 4,25) współosiowy z wrzecionem na Otwartym Oku Północy (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <ellipse cx="12" cy="12" rx="9.5" ry="6.5" />
        <path d="M7.8 11.2 C9.6 13.6, 14.4 13.6, 16.2 11.2" />
        <path d="M9.4 12.2 C10.8 10.7, 13.2 10.7, 14.6 12.2" />
        <ellipse cx="12" cy="12" rx="4.2" ry="6.5" opacity="0.55" />
      </svg>
    ),
  },
  {
    key: 'houseLunes',
    autostartLabel: 'Osie i linie 12 domów (wrzeciono i bańka)',
    title:
      'Osie i linie 12 domów z kosmogramu 2D tworzące wrzeciono i środkową bańkę równych okręgów (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <path d="M12 3 C7 8, 7 16, 12 21 C17 16, 17 8, 12 3 Z" />
        <path d="M5 2.5 Q12 6.5 19 2.5" opacity="0.65" />
        <path d="M5 21.5 Q12 17.5 19 21.5" opacity="0.65" />
        <line x1="12" y1="2" x2="12" y2="22" opacity="0.55" />
      </svg>
    ),
  },
  {
    key: 'kerrToroidBubble',
    autostartLabel: 'Środkowa bańka równych kół (poziom Horoskopu)',
    title:
      'Środkowa Bańka Równych Kół (Warstwa 2 na poziomie Koła Horoskopu 23,44°) pochylająca się dynamicznie z obserwatorem (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <path d="M12 3.2 C16.5 3.2, 20.6 7.8, 19.6 13.5 C18.8 18.2, 15.6 20.4, 12 20.4 C8.4 20.4, 5.2 18.2, 4.4 13.5 C3.4 7.8, 7.5 3.2, 12 3.2 Z" />
        <path d="M12 7.2 C13.8 9.8, 13.8 14.2, 12 16.8 C10.2 14.2, 10.2 9.8, 12 7.2 Z" opacity="0.7" />
      </svg>
    ),
  },
  {
    key: 'outerErgosphere',
    autostartLabel: '3. Kopuła — Zewnętrzna Ergosfera (φ³)',
    title:
      '3. Kopuła — Ostatni Zewnętrzny Fioletowy Torus w złotym podziale φ³ (równe okręgi rury 8,50·φ² = 22,25 od Rantu Dysku Ziemi 8,50 przez gardziel ±17,49 do równika 8,50·φ³ = 36,01) (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <circle cx="9.2" cy="12" r="6.8" />
        <circle cx="14.8" cy="12" r="6.8" />
      </svg>
    ),
  },
  {
    key: 'goldenHorizonTorus',
    autostartLabel: 'Układ Złotego Podziału (φ): 3 Bryły Ortogonalne i Hiperboloida Wheelera',
    title:
      'Układ Złotego Podziału (φ): Torus Rogowy ASC–DSC (4,25×4,25), Równikowy Torus Wrzecionowy z „Cytryną” VX–AVX (4,75×9,00), Klepsydrowata Hiperboloida Kena Wheelera MC–IC (±36°/±18°), Donaty Biegunowe i Węzeł Serca Ziemi (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    compactTextButton: true,
    icon: <span className="text-[11px] font-serif font-bold leading-none">φ</span>,
  },
  {
    key: 'solidAscTorus',
    autostartLabel: 'Bryła I · Torus ASC–DSC (sama bryła)',
    title:
      'Bryła I — Torus Rogowy horyzontu ASC–DSC (4,25 × 4,25). Wyłącza tylko bryłę torusa, oś ASC–DSC zostaje (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    compactTextButton: true,
    icon: <span className="text-[9px] font-bold leading-none text-teal-300">ASC</span>,
  },
  {
    key: 'solidVertexTorus',
    autostartLabel: 'Bryła II · Torus Werteksu VX (sama bryła)',
    title:
      'Bryła II — Torus Wrzecionowy Werteksu z równikową cytryną (4,75 × 9,00). Wyłącza tylko bryłę torusa, oś VX–AVX zostaje (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    compactTextButton: true,
    icon: <span className="text-[9px] font-bold leading-none text-rose-300">VX</span>,
  },
  {
    key: 'solidMcIcHyperbola',
    autostartLabel: 'Bryła III · Szeroka Hiperbola MC–IC (sama bryła)',
    title:
      'Bryła III — Szeroka Hiperboloida Wheelera MC–IC (talia na Złotym Kole Podbiegunowym Pn. 1,24, stożek asymptotyczny ±36° przez Biegun, kołnierz ±22,13 na koronie fioletowego torusa). Wyłącza tylko bryłę hiperboli, oś MC–IC i tarcze zostają (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    compactTextButton: true,
    icon: <span className="text-[8px] font-bold leading-none text-yellow-300">MC·IC</span>,
  },
  {
    key: 'polarColorDonuts',
    autostartLabel: 'Kolorowe torusy (czerwony, niebieski, mały żółty)',
    title:
      'Kolorowe torusy złotego podziału: czerwony donat górny, niebieski donat dolny i mały żółty torus Serca Ziemi (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.8" className="w-3.5 h-3.5">
        <ellipse cx="12" cy="6" rx="7" ry="2.6" stroke="#fb7185" />
        <ellipse cx="12" cy="12" rx="3.6" ry="1.6" stroke="#fde047" />
        <ellipse cx="12" cy="18" rx="7" ry="2.6" stroke="#60a5fa" />
      </svg>
    ),
  },
  {
    key: 'trilobeReuleauxMode',
    autostartLabel: 'Trójdzielna wnęka Reuleaux (m = 3)',
    title:
      'Trójdzielne wrzeciono stałej szerokości Reuleaux (m = 3, det J > 0) z dyfeomorfizmem promieni świetlnych w złotym podziale φ² (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    compactTextButton: true,
    icon: <span className="text-[9px] font-mono font-bold leading-none text-fuchsia-300">m=3</span>,
  },
  {
    key: 'spindleShell',
    autostartLabel: 'Błony powłok domów i torusów',
    title:
      'Półprzezroczyste Błony: Powłoka 12 Komór Wrzeciona Domów oraz Powłoki Torusów (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <circle cx="12" cy="3" r="1.4" />
        <circle cx="12" cy="21" r="1.4" />
        <path d="M12 4.4 C3.5 9.2, 20.5 14.8, 12 19.6" />
        <path d="M12 4.4 C17.5 9.2, 6.5 14.8, 12 19.6" />
      </svg>
    ),
  },
  {
    key: 'milkyWayRing',
    autostartLabel: 'Pierścień Drogi Mlecznej i Okno Leja',
    title:
      'Pierścień Drogi Mlecznej i Okno Leja: zawinięty pas galaktyczny nachylony o sześćdziesiąt stopni do szlaku Zodiaku z ciemną szczeliną równikową, Obłokami Magellana i przejrzystym oknem biegunowym (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <ellipse cx="12" cy="12" rx="10" ry="4.4" transform="rotate(-32 12 12)" />
        <line x1="4" y1="16.8" x2="20" y2="7.2" strokeDasharray="2 2" opacity="0.7" />
        <circle cx="8" cy="18.5" r="1.1" fill="currentColor" />
      </svg>
    ),
  },
  {
    key: 'planets',
    autostartLabel: 'Planety',
    title: 'Planety (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <circle cx="12" cy="12" r="5" />
        <ellipse cx="12" cy="12" rx="10.5" ry="3.8" transform="rotate(-24 12 12)" />
      </svg>
    ),
  },
  {
    key: 'epsilonCircle',
    autostartLabel: 'Korytarze Słońca i Księżyca',
    title:
      'Korytarze Zodiaku Słońca (±23,44°) oraz dynamicznej orbity miesiąca smoczego Księżyca i 4 progów postojów (±18,13°..±28,73°, cykl 18,61 r.) (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <circle cx="12" cy="12" r="9" opacity="0.45" />
        <ellipse cx="12" cy="8.5" rx="6.2" ry="2.2" />
        <circle cx="17.2" cy="9.6" r="1.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    key: 'orbitRings',
    autostartLabel: 'Stożkowy lej orbit',
    title: 'Stożkowy Lej Orbit (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: <Disc className="w-3.5 h-3.5" />,
  },
  {
    key: 'upperWankelTrace',
    autostartLabel: 'Górna wstęga Wankla Merkurego i rozeta Wenus',
    title:
      'Górna Wstęga Rocznego Śladu Słońce–Merkury–Wenus: trzy pętle retrogradacji Merkurego co około 120° oraz rozeta Wenus w górnym torusie (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <circle cx="12" cy="12" r="9.2" opacity="0.4" />
        <circle cx="12" cy="5.8" r="1.9" />
        <circle cx="6.6" cy="15.1" r="1.9" />
        <circle cx="17.4" cy="15.1" r="1.9" />
        <path d="M12 7.7 C9.8 9.2, 8.2 11.8, 8.2 13.8" />
        <path d="M8.4 15.8 C10.8 16.8, 13.2 16.8, 15.6 15.8" />
        <path d="M15.8 13.8 C15.8 11.8, 14.2 9.2, 12 7.7" />
      </svg>
    ),
  },
  {
    key: 'outerRetrogradeLoops',
    autostartLabel: 'Pętle Retrogradacji planet w leju',
    title:
      'Pętle Retrogradacji planet zewnętrznych na ścianie pochylanego leja: zbliżenie do osi w opozycji do Słońca dla Marsa, Ceres, Chirona oraz planet od Jowisza do Plutona (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <path d="M3 17 C8 16, 14 7, 11 5 C8 3, 8 13, 21 8" />
        <circle cx="10.5" cy="6.2" r="1.5" fill="currentColor" />
      </svg>
    ),
  },
  {
    key: 'asteroidBelts',
    autostartLabel: 'Pasy Planetoid i zacisk gardzieli',
    title:
      'Pasy Planetoid: Pas Główny zaciskający gardziel wrzeciona wokół Ceres oraz Pas Kuipera przy kołnierzu leja (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <circle cx="12" cy="12" r="8.5" strokeDasharray="1.2 3.4" />
        <circle cx="12" cy="12" r="5.2" strokeDasharray="0.8 3.2" opacity="0.75" />
      </svg>
    ),
  },
  {
    key: 'moonProjectionBeam',
    autostartLabel: 'Wiązka projekcyjna Księżyca',
    title:
      'Wiązka projekcyjna Księżyca pod dysk przez środek układu (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <circle cx="17.5" cy="5.5" r="2.5" />
        <circle cx="6.5" cy="18.5" r="2.5" opacity="0.55" />
        <line x1="15.5" y1="7.8" x2="8.5" y2="16.2" strokeDasharray="2.2 2" />
        <ellipse cx="12" cy="12" rx="8.5" ry="2.2" opacity="0.55" />
      </svg>
    ),
  },
  {
    key: 'zodiacRing',
    autostartLabel: 'Pierścień zodiaku',
    title: 'Nieruchomy Pierścień Zodiaku (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: <Compass className="w-3.5 h-3.5" />,
  },
  {
    key: 'zodiacConstellationBelt',
    autostartLabel: 'Pas gwiazdozbiorów Zodiaku (środkowa bańka)',
    title:
      'Zakrzywiony pas gwiazdozbiorów Zodiaku oplatający środkową bańkę (prostopadły do obręczy Zodiaku, zgrany ze znakami na obręczy) (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <path d="M3.5 8.5 Q12 4.5 20.5 8.5" opacity="0.65" />
        <path d="M3.5 15.5 Q12 19.5 20.5 15.5" opacity="0.65" />
        <polyline points="6 12.2 10 9.8 14.2 13.4 18.2 10.6" />
        <circle cx="6" cy="12.2" r="1.15" fill="currentColor" />
        <circle cx="10" cy="9.8" r="1.25" fill="currentColor" />
        <circle cx="14.2" cy="13.4" r="1.15" fill="currentColor" />
        <circle cx="18.2" cy="10.6" r="1.25" fill="currentColor" />
      </svg>
    ),
  },
  {
    key: 'houseDegreeDial',
    autostartLabel: 'Tarcza stopni domów i planet',
    title: 'Tarcza ze stopniami wokół okręgu domów (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="5.5" opacity="0.65" />
        <line x1="12" y1="3" x2="12" y2="6.5" />
        <line x1="12" y1="17.5" x2="12" y2="21" />
        <line x1="3" y1="12" x2="6.5" y2="12" />
        <line x1="17.5" y1="12" x2="21" y2="12" />
      </svg>
    ),
  },
  {
    key: 'mainAxes',
    autostartLabel: 'Osie główne MC, ASC, VX (3D)',
    title:
      'Osie główne w 3D: MC–IC, ASC–DSC oraz VX–AVX przecinające się w środku obserwatora (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <line x1="12" y1="2.5" x2="12" y2="21.5" />
        <polyline points="9.8 5 12 2.5 14.2 5" />
        <line x1="2.5" y1="12" x2="21.5" y2="12" />
        <polyline points="5 9.8 2.5 12 5 14.2" />
        <line x1="5.2" y1="18.8" x2="18.8" y2="5.2" strokeDasharray="2 1.8" opacity="0.85" />
        <circle cx="12" cy="12" r="1.7" fill="currentColor" />
      </svg>
    ),
  },
  {
    key: 'axisAngles',
    autostartLabel: 'Zakrzywione włókno zenitu i węzły',
    title:
      'Zakrzywione optyczne włókno promienia zenitalnego łączące punkt obserwatora na dysku Ziemi z węzłem Zenitu na wewnętrznym wrzecionie m = 3 (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <polyline points="20 19 5 19 16 5" />
        <path d="M12.5 19 A 7.5 7.5 0 0 0 10.2 12.4" />
      </svg>
    ),
  },
  {
    key: 'intersectionConstruction',
    autostartLabel: 'Konstrukcja osi przecięć i Fortuny',
    title:
      'Konstrukcja Osi Przecięć, Fortuny i Punktu Ducha na scenie przestrzennej i tarczy płaskiej (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: <Crosshair className="w-3.5 h-3.5" />,
  },
  {
    key: 'lightBendingOptics',
    autostartLabel: 'Optyka promieni świetlnych',
    title:
      'Optyka Promieni Świetlnych w Ośrodku: Plama Dnia i Nocy oraz Zakrzywione Promienie (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <circle cx="6" cy="6" r="2.5" />
        <path d="M8 7.5 C12 12, 15 15.5, 21 15.5" />
        <path d="M16 15.5 C18.5 15.5, 20 13, 21.5 9.5" />
        <line x1="3" y1="18" x2="21" y2="18" strokeDasharray="2 2" />
      </svg>
    ),
  },
  {
    key: 'ozonosphere',
    autostartLabel: 'Troposfera i Ozonosfera',
    title: 'Troposfera i Ozonosfera w naturalnej skali (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <path d="M3 15 Q12 10 21 15" />
        <path d="M3 18.5 Q12 13.5 21 18.5" opacity="0.65" />
        <polyline points="6 5 11.5 12.5 17.5 6.5" />
        <line x1="11.5" y1="12.5" x2="14.5" y2="19.5" strokeDasharray="1.8 1.8" />
      </svg>
    ),
  },
  {
    key: 'diskReferenceLines',
    autostartLabel: 'Linie zwrotników, równika i progów Księżyca',
    title:
      'Pomocnicze okręgi równika, zwrotników, kół podbiegunowych oraz przerywanych progów postojów Księżyca na tarczy dysku (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <circle cx="12" cy="12" r="9" strokeDasharray="2.2 2" />
        <circle cx="12" cy="12" r="5.8" />
        <circle cx="12" cy="12" r="2.6" strokeDasharray="1.8 1.8" />
      </svg>
    ),
  },
  {
    key: 'profilMisyApoloniusza',
    autostartLabel: 'Misa Apoloniusza 3–4–5 (zagłębienie 4 724,9 km)',
    title:
      'Profil Wklęsłej Misy Ziemi: WŁ = sferyczna Misa Apoloniusza o złotym zagłębieniu 4 724,90 km i kącie 3–4–5 · WYŁ = płytka tarcza obrotu dobowego 108,61 km (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <path d="M3 7 C6.5 16.5, 17.5 16.5, 21 7" />
        <line x1="3" y1="7" x2="21" y2="7" strokeDasharray="2 2" opacity="0.65" />
        <circle cx="12" cy="18.5" r="1.8" fill="currentColor" />
      </svg>
    ),
  },
  {
    key: 'zlotaSiatkaMapyPhi',
    autostartLabel: 'Złota Siatka Mapy Ziemi (φ)',
    title:
      'Siatka Promieniowa Mapy, Szpilki Obserwatora i Zaćmień: WŁ = Złota Siatka Mapy φ zgodna z bryłami pola (0,00 km rozjazdu na zwrotnikach i kołach podbiegunowych) · WYŁ = liniowa siatka równoodległościowa (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="5.56" strokeDasharray="2 1.6" />
        <circle cx="12" cy="12" r="3.44" />
        <line x1="12" y1="3" x2="12" y2="21" opacity="0.65" />
      </svg>
    ),
  },
  {
    key: 'subDiskEngine',
    autostartLabel: 'Centralny Pulsar, Dwie Misy z Bizmutem i Splot 4 Oczek',
    title:
      'Układ Poddyskowy: Centralny Pulsar (Serce Ziemi, siedmioletni Priapus) umieszczony symetrycznie między dwiema bliskimi misami z dennymi czapami bizmutowymi, półksiężyce Lilith i Seleny oraz splot czterech oczek węzłów z filarami obu mis (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <path d="M4 6 C8 10.5, 16 10.5, 20 6" />
        <path d="M4 18 C8 13.5, 16 13.5, 20 18" />
        <circle cx="12" cy="12" r="2.3" />
      </svg>
    ),
  },
  {
    key: 'nasaMoonShadowCone',
    autostartLabel: 'Stożek cienia Księżyca (NASA: żółta Umbra + cyjanowa Penumbra)',
    title:
      'Stożki cienia Księżyca z modelu NASA — prostoliniowa żółta Umbra, pomarańczowa Antumbra, cyjanowa Penumbra i ślad na dysku (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <circle cx="6.5" cy="12" r="2.6" fill="currentColor" fillOpacity="0.25" />
        <polygon points="8.6 9.8 20.5 12 8.6 14.2" fill="currentColor" fillOpacity="0.22" />
        <line x1="8.6" y1="9.8" x2="21" y2="5.5" strokeDasharray="2 1.8" opacity="0.7" />
        <line x1="8.6" y1="14.2" x2="21" y2="18.5" strokeDasharray="2 1.8" opacity="0.7" />
      </svg>
    ),
  },
  {
    key: 'nasaSunBeams',
    autostartLabel: 'Wiązki promieni od Słońca (stożek Słońce → Księżyc)',
    title:
      'Stożek promieni biegnący prosto od tarczy Słońca do Księżyca (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <circle cx="5" cy="12" r="2.5" />
        <line x1="8" y1="10.5" x2="21" y2="6" />
        <line x1="8" y1="12" x2="21" y2="12" />
        <line x1="8" y1="13.5" x2="21" y2="18" />
      </svg>
    ),
  },
  {
    key: 'planetLabels',
    autostartLabel: 'Wszystkie etykiety na scenie (Aa)',
    title: 'Wszystkie etykiety na scenie i tarczach: planety, stopnie, osie i domy (Klik: WŁ/WYŁ · Dwuklik: autostart)',
    compactTextButton: true,
    icon: 'Aa',
  },
];

const LAYER_META_BY_KEY = new Map<keyof Dysk3DLayersPrefs, Disk3DLayerIconMeta>(
  DISK3D_LAYER_ICON_ITEMS.map((item) => [item.key, item])
);

export interface Disk3DDrawerIconMeta {
  id: Exclude<Dysk3DDrawerId, null>;
  autostartLabel: string;
  title: string;
  icon: React.ReactNode;
}

export const DISK3D_DRAWER_ICON_ITEMS: Disk3DDrawerIconMeta[] = [
  {
    id: 'zacmienie-slonca',
    autostartLabel: 'Katalog zaćmień Słońca',
    title: 'Katalog Zaćmień Słońca (Klik: otwórz/zamknij · Dwuklik: autostart)',
    icon: <Sun className="w-3.5 h-3.5" />,
  },
  {
    id: 'zacmienie-ksiezyca',
    autostartLabel: 'Katalog zaćmień Księżyca',
    title: 'Katalog Zaćmień Księżyca (Klik: otwórz/zamknij · Dwuklik: autostart)',
    icon: <Moon className="w-3.5 h-3.5" />,
  },
  {
    id: 'badania',
    autostartLabel: 'Panel badawczy',
    title:
      'Panel Badawczy: Oczko Fortuny, rzut pod dysk i kilometry (Klik: otwórz/zamknij · Dwuklik: autostart)',
    icon: <Ruler className="w-3.5 h-3.5" />,
  },
];

export const DISK3D_CAMERA_ITEMS = [
  {
    num: '1' as const,
    label: 'Kamera 1 (Widok boczny)',
    title: 'Kamera 1: Swobodny widok z boku na dysk, tarcze i osie (Dwuklik: autostart)',
  },
  {
    num: '2' as const,
    label: 'Kamera 2 (Widok kosmogramu 1:1)',
    title:
      'Kamera 2: Prostopadły widok 1:1 na pochyloną Obręcz Horoskopu (23,44°) z zachowaniem orientacji tarczy kosmogramu 2D i skalą co do sekundy łuku na obu półkulach (Dwuklik: autostart)',
  },
  {
    num: '3' as const,
    label: 'Kamera 3 (Śledź Jądro / Serce Ziemi)',
    title:
      'Kamera 3: Śledź Jądro / Serce Ziemi — środek obrotu przyklejony do siedmioletniego rdzenia pod dyskiem z pełną swobodą obracania myszką i przybliżania kółkiem (Dwuklik: autostart)',
  },
];

type SideFlyoutGroupId =
  | 'camera'
  | 'toruses'
  | 'planets'
  | 'cosmogram'
  | 'optics'
  | 'eclipses';

interface LayerGroupSpec {
  id: Exclude<SideFlyoutGroupId, 'camera' | 'eclipses'>;
  title: string;
  ariaLabel: string;
  keys: Array<keyof Dysk3DLayersPrefs>;
  icon: React.ReactNode;
}

const LAYER_GROUPS: LayerGroupSpec[] = [
  {
    id: 'toruses',
    ariaLabel: 'Torusy i kopuły',
    title: 'Torusy, wrzeciono, kopuły, układ złotego podziału (φ) i Droga Mleczna (Klik: rozwiń warstwy)',
    keys: [
      'threeToruses',
      'houseLunes',
      'kerrToroidBubble',
      'outerErgosphere',
      'goldenHorizonTorus',
      'solidAscTorus',
      'solidVertexTorus',
      'solidMcIcHyperbola',
      'polarColorDonuts',
      'trilobeReuleauxMode',
      'spindleShell',
      'milkyWayRing',
    ],
    icon: LAYER_META_BY_KEY.get('threeToruses')!.icon,
  },
  {
    id: 'cosmogram',
    ariaLabel: 'Kosmogram i osie',
    title:
      'Pierścień Zodiaku, pas gwiazdozbiorów, osie główne, włókno zenitu i konstrukcja Fortuny (Klik: rozwiń warstwy)',
    keys: [
      'zodiacRing',
      'zodiacConstellationBelt',
      'mainAxes',
      'axisAngles',
      'intersectionConstruction',
    ],
    icon: <Compass className="w-3.5 h-3.5" />,
  },
  {
    id: 'planets',
    ariaLabel: 'Planety i orbity',
    title: 'Planety, korytarze, lej orbit, pętle retrogradacji i pasy planetoid (Klik: rozwiń warstwy)',
    keys: [
      'planets',
      'epsilonCircle',
      'orbitRings',
      'upperWankelTrace',
      'outerRetrogradeLoops',
      'asteroidBelts',
      'moonProjectionBeam',
    ],
    icon: LAYER_META_BY_KEY.get('planets')!.icon,
  },
  {
    id: 'optics',
    ariaLabel: 'Optyka i dysk Ziemi',
    title: 'Profil Misy Apoloniusza 3–4–5, Złota Siatka Mapy φ, optyka promieni, atmosfera i dwumiskowy układ z Pulsarem (Klik: rozwiń warstwy)',
    keys: [
      'profilMisyApoloniusza',
      'zlotaSiatkaMapyPhi',
      'lightBendingOptics',
      'ozonosphere',
      'diskReferenceLines',
      'subDiskEngine',
    ],
    icon: LAYER_META_BY_KEY.get('lightBendingOptics')!.icon,
  },
];

const ECLIPSE_DRAWER_ITEMS = DISK3D_DRAWER_ICON_ITEMS.filter(
  (d) => d.id === 'zacmienie-slonca' || d.id === 'zacmienie-ksiezyca'
);
const RESEARCH_DRAWER_ITEM = DISK3D_DRAWER_ICON_ITEMS.find((d) => d.id === 'badania')!;
const LABELS_LAYER_ITEM = LAYER_META_BY_KEY.get('planetLabels')!;

const SKY_ACTIVE_BTN_CLASS =
  'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_8px_rgba(56,189,248,0.22)]';
const SKY_OPEN_GROUP_CLASS =
  'bg-sky-500/35 text-sky-100 border-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.3)]';
const INACTIVE_BTN_CLASS =
  'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600';

export function useDisk3DPlanetHeights(
  positions: CelestialPosition[],
  externalHeights?: Record<string, number>,
  externalUpdateHeight?: (id: string, newH: number) => void,
  externalShiftAllHeights?: (delta: number) => void,
  externalApplyHeightPreset?: (
    preset: 'flat' | 'stepped' | 'level5' | 'level10' | 'default'
  ) => void
) {
  const [internalHeights, setInternalHeights] =
    useState<Record<string, number>>(loadSavedPlanetHeights);
  const planetHeights = externalHeights || internalHeights;

  const updatePlanetHeight = (id: string, newH: number) => {
    const clamped = Math.max(-30, Math.min(50, Math.round(newH * 10) / 10));
    if (externalUpdateHeight) return externalUpdateHeight(id, clamped);
    setInternalHeights((prev) => {
      const updated = { ...prev, [id]: clamped };
      persistPlanetHeights(updated);
      return updated;
    });
  };

  const handleShiftAllHeights = (delta: number) => {
    if (externalShiftAllHeights) return externalShiftAllHeights(delta);
    setInternalHeights((prev) => {
      const updated: Record<string, number> = {};
      Object.entries(prev).forEach(([k, v]) => {
        updated[k] = Math.max(-30, Math.min(50, Math.round((v + delta) * 10) / 10));
      });
      persistPlanetHeights(updated);
      return updated;
    });
  };

  const handleApplyHeightPreset = (
    preset: 'flat' | 'stepped' | 'level5' | 'level10' | 'default'
  ) => {
    if (externalApplyHeightPreset) return externalApplyHeightPreset(preset);
    const next: Record<string, number> = {};
    if (preset === 'default' || preset === 'stepped') {
      Object.assign(next, DEFAULT_PLANET_HEIGHTS);
    } else {
      const val = preset === 'flat' ? 0.0 : preset === 'level5' ? 5.0 : 10.0;
      positions.forEach((p) => {
        next[p.id] = val;
      });
    }
    setInternalHeights(next);
    persistPlanetHeights(next);
  };

  return {
    planetHeights,
    updatePlanetHeight,
    handleShiftAllHeights,
    handleApplyHeightPreset,
  };
}


export interface Disk3DSideIconBarProps {
  activeCameraPreset: '1' | '2' | '3';
  layers: Dysk3DLayersPrefs;
  activeDrawer: Dysk3DDrawerId;
  autostartPrefs: AutostartPrefs;
  autostartLayers?: Dysk3DLayersPrefs;
  onCameraPress: (camNum: '1' | '2' | '3', label: string) => void;
  onLayerPress: (layerKey: keyof Dysk3DLayersPrefs, label: string) => void;
  onDrawerPress: (drawerId: Exclude<Dysk3DDrawerId, null>, label: string) => void;
}

export const Disk3DSideIconBar: React.FC<Disk3DSideIconBarProps> = ({
  activeCameraPreset,
  layers,
  activeDrawer,
  autostartPrefs,
  autostartLayers,
  onCameraPress,
  onLayerPress,
  onDrawerPress,
}) => {
  const effectiveAutostartLayers = autostartLayers ?? autostartPrefs.dysk3dLayers;
  const [openGroup, setOpenGroup] = useState<SideFlyoutGroupId | null>(null);
  const [isMobileBarOpen, setIsMobileBarOpen] = useState<boolean>(false);
  const barRef = useRef<HTMLDivElement | null>(null);
  const mobileBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openGroup && !isMobileBarOpen) return;
    const handleOutsidePointerDown = (ev: PointerEvent) => {
      const target = ev.target as Node;
      const insideDesktop = barRef.current?.contains(target) ?? false;
      const insideMobile = mobileBarRef.current?.contains(target) ?? false;
      if (!insideDesktop && !insideMobile) {
        setOpenGroup(null);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (openGroup) {
          setOpenGroup(null);
        } else if (isMobileBarOpen) {
          setIsMobileBarOpen(false);
        }
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openGroup, isMobileBarOpen]);

  useEffect(() => {
    if (activeDrawer !== null) {
      setOpenGroup(null);
      setIsMobileBarOpen(false);
    }
  }, [activeDrawer]);

  const toggleGroup = (groupId: SideFlyoutGroupId) => {
    setOpenGroup((prev) => (prev === groupId ? null : groupId));
  };

  const isLayerHighlighted = (key: keyof Dysk3DLayersPrefs): boolean => {
    if (key === 'spindleShell') {
      return (
        layers.spindleShell &&
        (layers.houseLunes ||
          layers.threeToruses ||
          layers.kerrToroidBubble ||
          layers.outerErgosphere)
      );
    }
    if (key === 'moonProjectionBeam') {
      return layers.moonProjectionBeam && layers.planets;
    }
    return Boolean(layers[key]);
  };

  const isCameraGroupOpen = openGroup === 'camera';
  const isEclipseDrawerOpen =
    activeDrawer === 'zacmienie-slonca' || activeDrawer === 'zacmienie-ksiezyca';
  const isEclipseGroupOpen = openGroup === 'eclipses';

  return (
    <>
      {/* WERSJA KOMPUTEROWA (>= lg): pionowy pasek boczny po prawej stronie */}
      <div
        ref={barRef}
        data-testid="disk-side-icon-bar"
        className="hidden lg:flex absolute right-2.5 top-1/2 -translate-y-1/2 z-30 flex-col items-center gap-1.5 bg-slate-950/90 border border-slate-800 p-1.5 rounded-2xl shadow-2xl pointer-events-auto"
      >
        {/* 1. Kamera (ikona kamery → po kliknięciu wysuwają się opcje 1, 2, 3) */}
        <div className="relative flex items-center justify-center">
          <button
            type="button"
            data-testid="disk-group-camera"
            aria-label="Kamera 3D"
            aria-expanded={isCameraGroupOpen}
            onClick={() => toggleGroup('camera')}
            className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
              isCameraGroupOpen
                ? SKY_OPEN_GROUP_CLASS
                : activeCameraPreset !== '1'
                  ? SKY_ACTIVE_BTN_CLASS
                  : INACTIVE_BTN_CLASS
            }`}
            title={`Kamera 3D — aktywna Kamera ${activeCameraPreset} (Klik: wybierz 1, 2, 3)`}
          >
            <Video className="w-3.5 h-3.5" />
            <span className="pointer-events-none absolute bottom-0 right-0.5 text-[8px] leading-none font-mono font-bold text-sky-300">
              {activeCameraPreset}
            </span>
          </button>

          {isCameraGroupOpen && (
            <div
              data-testid="disk-flyout-camera"
              className="absolute right-full mr-1.5 top-1/2 -translate-y-1/2 z-40 flex flex-wrap justify-end w-max max-w-[calc(100cqw-3.5rem)] items-center gap-1 bg-slate-950/95 border border-sky-500/40 px-1.5 py-1 rounded-xl shadow-2xl"
            >
              {DISK3D_CAMERA_ITEMS.map((cam) => {
                const isActive = activeCameraPreset === cam.num;
                return (
                  <button
                    key={`cam-${cam.num}`}
                    type="button"
                    data-testid={`disk-camera-${cam.num}`}
                    aria-label={cam.label}
                    aria-pressed={isActive}
                    onClick={() => onCameraPress(cam.num, cam.label)}
                    className={`relative w-7 h-7 rounded-lg text-[11px] font-mono font-bold flex items-center justify-center cursor-pointer border transition-colors ${
                      isActive ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                    }`}
                    title={cam.title}
                  >
                    <AutostartCornerPin active={autostartPrefs.dysk3dCamera === cam.num} />
                    {cam.num}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="w-5 h-px bg-slate-800 my-0.5" />

        {/* 2–5. Logiczne grupy warstw 3D */}
        {LAYER_GROUPS.map((group) => {
          const isOpen = openGroup === group.id;
          const hasAnyActive = group.keys.some((key) => isLayerHighlighted(key));
          return (
            <div key={group.id} className="relative flex items-center justify-center">
              <button
                type="button"
                data-testid={`disk-group-${group.id}`}
                aria-label={group.ariaLabel}
                aria-expanded={isOpen}
                onClick={() => toggleGroup(group.id)}
                className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
                  isOpen
                    ? SKY_OPEN_GROUP_CLASS
                    : hasAnyActive
                      ? SKY_ACTIVE_BTN_CLASS
                      : INACTIVE_BTN_CLASS
                }`}
                title={group.title}
              >
                {group.icon}
              </button>

              {isOpen && (
                <div
                  data-testid={`disk-flyout-${group.id}`}
                  className="absolute right-full mr-1.5 top-1/2 -translate-y-1/2 z-40 flex flex-wrap justify-end w-max max-w-[calc(100cqw-3.5rem)] items-center gap-1 bg-slate-950/95 border border-sky-500/40 px-1.5 py-1 rounded-xl shadow-2xl"
                >
                  {group.keys.map((key) => {
                    const item = LAYER_META_BY_KEY.get(key);
                    if (!item) return null;
                    const isHighlighted = isLayerHighlighted(item.key);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        data-testid={`disk-layer-${item.key}`}
                        aria-label={item.autostartLabel}
                        aria-pressed={isHighlighted}
                        onClick={() => onLayerPress(item.key, item.autostartLabel)}
                        className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
                          isHighlighted ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                        }`}
                        title={item.title}
                      >
                        <AutostartCornerPin active={effectiveAutostartLayers[item.key]} />
                        {item.icon}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        <div className="w-5 h-px bg-slate-800 my-0.5" />

        {/* 6. Zaćmienia (Katalogi + Stożki NASA: Cień Księżyca i Wiązki Słońca) */}
        <div className="relative flex items-center justify-center">
          <button
            type="button"
            data-testid="disk-group-eclipses"
            aria-label="Zaćmienia i stożki cienia NASA"
            aria-expanded={isEclipseGroupOpen}
            onClick={() => toggleGroup('eclipses')}
            className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
              isEclipseGroupOpen
                ? SKY_OPEN_GROUP_CLASS
                : isEclipseDrawerOpen || layers.nasaMoonShadowCone
                  ? SKY_ACTIVE_BTN_CLASS
                  : INACTIVE_BTN_CLASS
            }`}
            title="Zaćmienia Słońca i Księżyca oraz stożek cienia Księżyca (Klik: rozwiń)"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-3.5 h-3.5"
            >
              <circle cx="10" cy="12" r="6" />
              <circle cx="14.5" cy="12" r="5" fill="currentColor" fillOpacity="0.22" />
            </svg>
          </button>

          {isEclipseGroupOpen && (
            <div
              data-testid="disk-flyout-eclipses"
              className="absolute right-full mr-1.5 top-1/2 -translate-y-1/2 z-40 flex flex-wrap justify-end w-max max-w-[calc(100cqw-3.5rem)] items-center gap-1 bg-slate-950/95 border border-sky-500/40 px-1.5 py-1 rounded-xl shadow-2xl"
            >
              {ECLIPSE_DRAWER_ITEMS.map((drawer) => {
                const isActive = activeDrawer === drawer.id;
                return (
                  <button
                    key={drawer.id}
                    type="button"
                    data-testid={`disk-drawer-${drawer.id}`}
                    aria-label={drawer.autostartLabel}
                    aria-pressed={isActive}
                    onClick={() => onDrawerPress(drawer.id, drawer.autostartLabel)}
                    className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
                      isActive ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                    }`}
                    title={drawer.title}
                  >
                    <AutostartCornerPin active={autostartPrefs.dysk3dDrawer === drawer.id} />
                    {drawer.icon}
                  </button>
                );
              })}

              <div className="w-px h-5 bg-slate-700/80 mx-0.5" />

              {(['nasaMoonShadowCone', 'nasaSunBeams'] as const).map((layerKey) => {
                const item = LAYER_META_BY_KEY.get(layerKey);
                if (!item) return null;
                const isHighlighted = isLayerHighlighted(layerKey);
                return (
                  <button
                    key={layerKey}
                    type="button"
                    data-testid={`disk-layer-${layerKey}`}
                    aria-label={item.autostartLabel}
                    aria-pressed={isHighlighted}
                    onClick={() => onLayerPress(layerKey, item.autostartLabel)}
                    className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
                      isHighlighted ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                    }`}
                    title={item.title}
                  >
                    <AutostartCornerPin active={effectiveAutostartLayers[layerKey]} />
                    {item.icon}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 7. Panel badawczy */}
        <button
          type="button"
          data-testid={`disk-drawer-${RESEARCH_DRAWER_ITEM.id}`}
          aria-label={RESEARCH_DRAWER_ITEM.autostartLabel}
          aria-pressed={activeDrawer === RESEARCH_DRAWER_ITEM.id}
          onClick={() => {
            setOpenGroup(null);
            onDrawerPress(RESEARCH_DRAWER_ITEM.id, RESEARCH_DRAWER_ITEM.autostartLabel);
          }}
          className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
            activeDrawer === RESEARCH_DRAWER_ITEM.id ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
          }`}
          title={RESEARCH_DRAWER_ITEM.title}
        >
          <AutostartCornerPin active={autostartPrefs.dysk3dDrawer === RESEARCH_DRAWER_ITEM.id} />
          {RESEARCH_DRAWER_ITEM.icon}
        </button>

        <div className="w-5 h-px bg-slate-800 my-0.5" />

        {/* 8. Etykiety (Aa) — zawsze na samym końcu paska */}
        <button
          type="button"
          data-testid={`disk-layer-${LABELS_LAYER_ITEM.key}`}
          aria-label={LABELS_LAYER_ITEM.autostartLabel}
          aria-pressed={isLayerHighlighted(LABELS_LAYER_ITEM.key)}
          onClick={() => {
            setOpenGroup(null);
            onLayerPress(LABELS_LAYER_ITEM.key, LABELS_LAYER_ITEM.autostartLabel);
          }}
          className={`relative w-7 h-6 rounded-lg text-[10px] font-mono font-bold flex items-center justify-center cursor-pointer border transition-colors ${
            isLayerHighlighted(LABELS_LAYER_ITEM.key) ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
          }`}
          title={LABELS_LAYER_ITEM.title}
        >
          <AutostartCornerPin active={effectiveAutostartLayers[LABELS_LAYER_ITEM.key]} />
          {LABELS_LAYER_ITEM.icon}
        </button>
      </div>

      {/* WERSJA MOBILNA (< lg): menu wyciągane z dołu po lewej w górę (podgrupy w prawo) */}
      <div
        ref={mobileBarRef}
        data-testid="disk-bottom-menu-container"
        className="lg:hidden absolute left-2 bottom-2 z-30 flex flex-col items-start gap-1.5 pointer-events-none"
      >
        {isMobileBarOpen && (
          <div
            data-testid="disk-mobile-bottom-sheet"
            className="pointer-events-auto flex flex-col items-center gap-1 bg-slate-950/95 border border-slate-700/90 p-1 rounded-2xl shadow-2xl animate-disk-slide-up"
          >
            {/* 1. Kamera */}
            <div className="relative flex items-center justify-center">
              <button
                type="button"
                data-testid="disk-mobile-group-camera"
                aria-label="Kamera 3D"
                aria-expanded={isCameraGroupOpen}
                onClick={() => toggleGroup('camera')}
                className={`relative w-7 h-7 rounded-lg flex items-center justify-center shrink-0 cursor-pointer border transition-colors ${
                  isCameraGroupOpen
                    ? SKY_OPEN_GROUP_CLASS
                    : activeCameraPreset !== '1'
                      ? SKY_ACTIVE_BTN_CLASS
                      : INACTIVE_BTN_CLASS
                }`}
                title={`Kamera 3D — aktywna Kamera ${activeCameraPreset}`}
              >
                <Video className="w-3.5 h-3.5" />
                <span className="pointer-events-none absolute bottom-0 right-0.5 text-[8px] leading-none font-mono font-bold text-sky-300">
                  {activeCameraPreset}
                </span>
              </button>

              {isCameraGroupOpen && (
                <div
                  data-testid="disk-mobile-flyout-camera"
                  className="absolute left-full ml-1.5 top-1/2 -translate-y-1/2 z-40 flex flex-wrap justify-start w-max max-w-[calc(100cqw-4.25rem)] items-center gap-1 bg-slate-950/95 border border-sky-500/40 px-1.5 py-1 rounded-xl shadow-2xl"
                >
                  {DISK3D_CAMERA_ITEMS.map((cam) => {
                    const isActive = activeCameraPreset === cam.num;
                    return (
                      <button
                        key={`mob-cam-${cam.num}`}
                        type="button"
                        data-testid={`disk-mobile-camera-${cam.num}`}
                        aria-label={cam.label}
                        aria-pressed={isActive}
                        onClick={() => onCameraPress(cam.num, cam.label)}
                        className={`relative w-7 h-7 rounded-lg text-[11px] font-mono font-bold flex items-center justify-center cursor-pointer border transition-colors ${
                          isActive ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                        }`}
                        title={cam.title}
                      >
                        <AutostartCornerPin active={autostartPrefs.dysk3dCamera === cam.num} />
                        {cam.num}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="w-5 h-px bg-slate-800 my-0.5" />

            {/* 2–5. Logiczne grupy warstw 3D (podgrupy wysuwają się w prawo) */}
            {LAYER_GROUPS.map((group) => {
              const isOpen = openGroup === group.id;
              const hasAnyActive = group.keys.some((key) => isLayerHighlighted(key));
              return (
                <div key={`mob-${group.id}`} className="relative flex items-center justify-center">
                  <button
                    type="button"
                    data-testid={`disk-mobile-group-${group.id}`}
                    aria-label={group.ariaLabel}
                    aria-expanded={isOpen}
                    onClick={() => toggleGroup(group.id)}
                    className={`relative w-7 h-7 rounded-lg flex items-center justify-center shrink-0 cursor-pointer border transition-colors ${
                      isOpen
                        ? SKY_OPEN_GROUP_CLASS
                        : hasAnyActive
                          ? SKY_ACTIVE_BTN_CLASS
                          : INACTIVE_BTN_CLASS
                    }`}
                    title={group.title}
                  >
                    {group.icon}
                  </button>

                  {isOpen && (
                    <div
                      data-testid={`disk-mobile-flyout-${group.id}`}
                      className="absolute left-full ml-1.5 top-1/2 -translate-y-1/2 z-40 flex flex-wrap justify-start w-max max-w-[calc(100cqw-4.25rem)] items-center gap-1 bg-slate-950/95 border border-sky-500/40 px-1.5 py-1 rounded-xl shadow-2xl"
                    >
                      {group.keys.map((key) => {
                        const item = LAYER_META_BY_KEY.get(key);
                        if (!item) return null;
                        const isHighlighted = isLayerHighlighted(item.key);
                        return (
                          <button
                            key={`mob-layer-${item.key}`}
                            type="button"
                            data-testid={`disk-mobile-layer-${item.key}`}
                            aria-label={item.autostartLabel}
                            aria-pressed={isHighlighted}
                            onClick={() => onLayerPress(item.key, item.autostartLabel)}
                            className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
                              isHighlighted ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                            }`}
                            title={item.title}
                          >
                            <AutostartCornerPin active={effectiveAutostartLayers[item.key]} />
                            {item.icon}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            <div className="w-5 h-px bg-slate-800 my-0.5" />

            {/* 6. Zaćmienia */}
            <div className="relative flex items-center justify-center">
              <button
                type="button"
                data-testid="disk-mobile-group-eclipses"
                aria-label="Zaćmienia i stożki cienia NASA"
                aria-expanded={isEclipseGroupOpen}
                onClick={() => toggleGroup('eclipses')}
                className={`relative w-7 h-7 rounded-lg flex items-center justify-center shrink-0 cursor-pointer border transition-colors ${
                  isEclipseGroupOpen
                    ? SKY_OPEN_GROUP_CLASS
                    : isEclipseDrawerOpen || layers.nasaMoonShadowCone
                      ? SKY_ACTIVE_BTN_CLASS
                      : INACTIVE_BTN_CLASS
                }`}
                title="Zaćmienia Słońca i Księżyca oraz stożek cienia NASA"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-3.5 h-3.5"
                >
                  <circle cx="10" cy="12" r="6" />
                  <circle cx="14.5" cy="12" r="5" fill="currentColor" fillOpacity="0.22" />
                </svg>
              </button>

              {isEclipseGroupOpen && (
                <div
                  data-testid="disk-mobile-flyout-eclipses"
                  className="absolute left-full ml-1.5 top-1/2 -translate-y-1/2 z-40 flex flex-wrap justify-start w-max max-w-[calc(100cqw-4.25rem)] items-center gap-1 bg-slate-950/95 border border-sky-500/40 px-1.5 py-1 rounded-xl shadow-2xl"
                >
                  {ECLIPSE_DRAWER_ITEMS.map((drawer) => {
                    const isActive = activeDrawer === drawer.id;
                    return (
                      <button
                        key={`mob-drawer-${drawer.id}`}
                        type="button"
                        data-testid={`disk-mobile-drawer-${drawer.id}`}
                        aria-label={drawer.autostartLabel}
                        aria-pressed={isActive}
                        onClick={() => onDrawerPress(drawer.id, drawer.autostartLabel)}
                        className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
                          isActive ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                        }`}
                        title={drawer.title}
                      >
                        <AutostartCornerPin active={autostartPrefs.dysk3dDrawer === drawer.id} />
                        {drawer.icon}
                      </button>
                    );
                  })}

                  <div className="w-px h-5 bg-slate-700/80 mx-0.5" />

                  {(['nasaMoonShadowCone', 'nasaSunBeams'] as const).map((layerKey) => {
                    const item = LAYER_META_BY_KEY.get(layerKey);
                    if (!item) return null;
                    const isHighlighted = isLayerHighlighted(layerKey);
                    return (
                      <button
                        key={`mob-layer-${layerKey}`}
                        type="button"
                        data-testid={`disk-mobile-layer-${layerKey}`}
                        aria-label={item.autostartLabel}
                        aria-pressed={isHighlighted}
                        onClick={() => onLayerPress(layerKey, item.autostartLabel)}
                        className={`relative w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
                          isHighlighted ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
                        }`}
                        title={item.title}
                      >
                        <AutostartCornerPin active={effectiveAutostartLayers[layerKey]} />
                        {item.icon}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 7. Panel badawczy */}
            <button
              type="button"
              data-testid={`disk-mobile-drawer-${RESEARCH_DRAWER_ITEM.id}`}
              aria-label={RESEARCH_DRAWER_ITEM.autostartLabel}
              aria-pressed={activeDrawer === RESEARCH_DRAWER_ITEM.id}
              onClick={() => {
                setOpenGroup(null);
                onDrawerPress(RESEARCH_DRAWER_ITEM.id, RESEARCH_DRAWER_ITEM.autostartLabel);
              }}
              className={`relative w-7 h-7 rounded-lg flex items-center justify-center shrink-0 cursor-pointer border transition-colors ${
                activeDrawer === RESEARCH_DRAWER_ITEM.id ? SKY_ACTIVE_BTN_CLASS : INACTIVE_BTN_CLASS
              }`}
              title={RESEARCH_DRAWER_ITEM.title}
            >
              <AutostartCornerPin active={autostartPrefs.dysk3dDrawer === RESEARCH_DRAWER_ITEM.id} />
              {RESEARCH_DRAWER_ITEM.icon}
            </button>

            <div className="w-5 h-px bg-slate-800 my-0.5" />

            {/* 8. Etykiety (Aa) */}
            <button
              type="button"
              data-testid={`disk-mobile-layer-${LABELS_LAYER_ITEM.key}`}
              aria-label={LABELS_LAYER_ITEM.autostartLabel}
              aria-pressed={isLayerHighlighted(LABELS_LAYER_ITEM.key)}
              onClick={() => {
                setOpenGroup(null);
                onLayerPress(LABELS_LAYER_ITEM.key, LABELS_LAYER_ITEM.autostartLabel);
              }}
              className={`relative w-7 h-6 rounded-lg text-[10px] font-mono font-bold flex items-center justify-center shrink-0 cursor-pointer border transition-colors ${
                isLayerHighlighted(LABELS_LAYER_ITEM.key)
                  ? SKY_ACTIVE_BTN_CLASS
                  : INACTIVE_BTN_CLASS
              }`}
              title={LABELS_LAYER_ITEM.title}
            >
              <AutostartCornerPin active={effectiveAutostartLayers[LABELS_LAYER_ITEM.key]} />
              {LABELS_LAYER_ITEM.icon}
            </button>
          </div>
        )}

        {/* Przycisk wyciągania / zwijania w lewym dolnym rogu */}
        <button
          type="button"
          data-testid="disk-mobile-menu-trigger"
          aria-label={isMobileBarOpen ? 'Zwiń menu warstw 3D' : 'Wysuń menu warstw 3D'}
          aria-expanded={isMobileBarOpen}
          title={isMobileBarOpen ? 'Zwiń menu warstw 3D' : 'Wysuń menu warstw i kamery 3D'}
          onClick={() => {
            if (isMobileBarOpen) setOpenGroup(null);
            setIsMobileBarOpen((v) => !v);
          }}
          className={`pointer-events-auto w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 shadow-lg transition-colors cursor-pointer ${
            isMobileBarOpen
              ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_10px_rgba(56,189,248,0.25)]'
              : 'bg-slate-950/90 text-sky-300 border-slate-700/80 hover:bg-slate-900 hover:border-sky-400/70'
          }`}
        >
          {isMobileBarOpen ? <ChevronDown className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
        </button>
      </div>
    </>
  );
};

export interface Disk3DDrawerOverlayProps {
  activeDrawer: Dysk3DDrawerId;
  onCloseDrawer: () => void;
  currentDate: Date;
  onSelectEclipse?: (
    dateUTC: Date,
    lat?: number,
    lon?: number,
    locationLabel?: string
  ) => void;
  onJumpToDate?: (
    dateUTC: Date,
    lat?: number,
    lon?: number,
    locationLabel?: string
  ) => void;
  onSwitchToEclipseSim?: () => void;
  researchSnapshot: CelestialResearchSnapshot | null;
  showFourthPoint: boolean;
  onToggleFourthPoint: () => void;
  showSubDiskBeam: boolean;
  onToggleSubDiskBeam: () => void;
  showDiskReferenceLines?: boolean;
  onToggleDiskReferenceLines?: () => void;
  scaleMode: ScaleBenchmarkMode;
  onChangeScaleMode: (mode: ScaleBenchmarkMode) => void;
  onEnsureFortunaVisible: () => void;
  onOpenShadowExperiments?: () => void;
}

export const Disk3DDrawerOverlay: React.FC<Disk3DDrawerOverlayProps> = ({
  activeDrawer,
  onCloseDrawer,
  currentDate,
  onSelectEclipse,
  onJumpToDate,
  onSwitchToEclipseSim,
  researchSnapshot,
  showFourthPoint,
  onToggleFourthPoint,
  showSubDiskBeam,
  onToggleSubDiskBeam,
  showDiskReferenceLines,
  onToggleDiskReferenceLines,
  scaleMode,
  onChangeScaleMode,
  onEnsureFortunaVisible,
  onOpenShadowExperiments,
}) => {
  if (activeDrawer === null) return null;

  return (
    <div className="absolute inset-x-2 top-2 bottom-11 lg:inset-x-auto lg:top-2 lg:right-12 lg:bottom-2 z-30 lg:w-[375px] bg-slate-950/95 border border-slate-800 rounded-2xl p-3 shadow-2xl overflow-y-auto overscroll-contain flex flex-col gap-3 text-xs text-slate-200 pointer-events-auto">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2 shrink-0">
        {activeDrawer === 'zacmienie-slonca' && (
          <span className="font-bold text-sky-300 flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5 text-sky-400" />
            <span>Zaćmienia Słońca</span>
          </span>
        )}
        {activeDrawer === 'zacmienie-ksiezyca' && (
          <span className="font-bold text-sky-300 flex items-center gap-1.5">
            <Moon className="w-3.5 h-3.5 text-sky-400" />
            <span>Zaćmienia Księżyca</span>
          </span>
        )}
        {activeDrawer === 'badania' && (
          <span className="font-bold text-sky-300 flex items-center gap-1.5">
            <Ruler className="w-3.5 h-3.5 text-sky-400" />
            <span>Badania: Oczko ⊗ · Miara · Księżyc 18,61 r.</span>
          </span>
        )}
        <button
          onClick={onCloseDrawer}
          className="px-2 py-0.5 rounded bg-slate-800/80 text-slate-300 hover:text-white cursor-pointer"
          title="Zamknij panel"
        >
          ✕
        </button>
      </div>

      {activeDrawer === 'zacmienie-slonca' && (
        <KosmogramEclipseTab
          currentDate={currentDate}
          forcedKind="solar"
          onSelectEclipse={(dateUTC, eLat, eLon, label) => {
            onSelectEclipse?.(dateUTC, eLat, eLon, label);
          }}
          onSwitchToEclipseSim={onSwitchToEclipseSim}
        />
      )}

      {activeDrawer === 'zacmienie-ksiezyca' && (
        <KosmogramEclipseTab
          currentDate={currentDate}
          forcedKind="lunar"
          onSelectEclipse={(dateUTC, eLat, eLon, label) => {
            onSelectEclipse?.(dateUTC, eLat, eLon, label);
          }}
          onSwitchToEclipseSim={onSwitchToEclipseSim}
        />
      )}

      {activeDrawer === 'badania' && researchSnapshot && (
        <CelestialResearchDrawerContent
          snapshot={researchSnapshot}
          currentDate={currentDate}
          onJumpToDate={onJumpToDate ?? onSelectEclipse}
          showFourthPoint={showFourthPoint}
          onToggleFourthPoint={onToggleFourthPoint}
          showSubDiskBeam={showSubDiskBeam}
          onToggleSubDiskBeam={onToggleSubDiskBeam}
          showDiskReferenceLines={showDiskReferenceLines}
          onToggleDiskReferenceLines={onToggleDiskReferenceLines}
          scaleMode={scaleMode}
          onChangeScaleMode={onChangeScaleMode}
          onEnsureFortunaVisible={onEnsureFortunaVisible}
          onOpenShadowExperiments={onOpenShadowExperiments}
        />
      )}
    </div>
  );
};
