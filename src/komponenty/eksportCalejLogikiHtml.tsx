import React from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

import {
  type ArchitectureDiagramId,
  type CausalInstructionRule,
  CONCAVE_DISK_MAP_SECTIONS,
  parseRuleBodyBlocks,
  renderArchitectureDiagramSvg,
} from '../narzedzia/tekstyDokumentacji';
import { triggerTextBlobDownload } from '../narzedzia/pobieranieKoduZrodlowego';
import { TrilobeSpindleOpticsLogicSection } from './SekcjaLogikiWrzecionaTrojdzielnego';
import { SekcjaLogikiKerraWheeleraIMisy } from './SekcjaLogikiKerraWheeleraIMisy';
import { NasaEclipsePureAndPatchesLogicSection } from './SekcjaLogikiZacmienNasaILat';
import { SekcjaLogikiKsiezyca200Lat } from './SekcjaLogikiKsiezyca200Lat';
import { SekcjaLogikiSwiatlaIOsrodkow } from './SekcjaLogikiSwiatlaIOsrodkow';
import { EphemerisEngineDatabaseLogicSection } from './SekcjaLogikiBazyEfemeryd';
import { GeometryDimensionsView } from './WidokWymiarowGeometrii';
import { TropicalWaveRiversWindsLogicSection } from './SekcjaLogikiFalRzekIWiatrow';
import { ProjectJournalLogicSection } from './SekcjaDziennikaProjektu';
import { SekcjaProtokoluHipotetycznego } from './SekcjaProtokoluHipotetycznego';

export interface ParametryEksportuCalejLogiki {
  wytyczne: CausalInstructionRule[];
  lat: number;
  lon: number;
  cityName: string;
}

interface DefinicjaSekcjiEksportu {
  id: string;
  numer: number;
  grupa: string;
  tytul: string;
  skrot: string;
}

const SEKCJE_EKSPORTU_LOGIKI: readonly DefinicjaSekcjiEksportu[] = [
  {
    id: 'sekcja-01-protokol-hipotez',
    numer: 1,
    grupa: 'I. Warsztat i Pamięć',
    tytul: 'Nowy Dziennik — Protokół Hipotez',
    skrot: '1. Protokół Hipotez',
  },
  {
    id: 'sekcja-02-wytyczne-ukladu',
    numer: 2,
    grupa: 'I. Warsztat i Pamięć',
    tytul: 'Wytyczne Układu',
    skrot: '2. Wytyczne Układu',
  },
  {
    id: 'sekcja-03-dziennik-projektu',
    numer: 3,
    grupa: 'I. Warsztat i Pamięć',
    tytul: 'Dziennik i Brudnopis',
    skrot: '3. Dziennik i Brudnopis',
  },
  {
    id: 'sekcja-04-architektura-3d',
    numer: 4,
    grupa: 'II. Geometria Dysku',
    tytul: 'Architektura 3D i Torusy Złotego Podziału',
    skrot: '4. Architektura 3D',
  },
  {
    id: 'sekcja-05-mapa-i-miary',
    numer: 5,
    grupa: 'II. Geometria Dysku',
    tytul: 'Mapa i Miary Wklęsłego Dysku Ziemi',
    skrot: '5. Mapa i Miary Dysku',
  },
  {
    id: 'sekcja-06-wymiary-i-przeliczniki',
    numer: 6,
    grupa: 'II. Geometria Dysku',
    tytul: 'Wymiary i Przeliczniki',
    skrot: '6. Wymiary i Przeliczniki',
  },
  {
    id: 'sekcja-07-fala-rzeki-pasaty',
    numer: 7,
    grupa: 'II. Geometria Dysku',
    tytul: 'Fala Zwrotników, Rzeki i Pasaty',
    skrot: '7. Fala, Rzeki i Pasaty',
  },
  {
    id: 'sekcja-08-trojdzielne-wrzeciona',
    numer: 8,
    grupa: 'II. Geometria Dysku',
    tytul: 'Trójdzielne Wrzeciona i Optyka',
    skrot: '8. Trójdzielne Wrzeciona',
  },
  {
    id: 'sekcja-09-misa-kerra-lapoint',
    numer: 9,
    grupa: 'II. Geometria Dysku',
    tytul: 'Misa Kerra, Hiperbola 36° i Misy LaPointa',
    skrot: '9. Misa Kerra i LaPoint',
  },
  {
    id: 'sekcja-10-zacmienia-i-5-lat',
    numer: 10,
    grupa: 'III. Optyka i Zaćmienia',
    tytul: 'Zaćmienia, Atmosfera i 5 Łat Katalogowych',
    skrot: '10. Zaćmienia i 5 Łat',
  },
  {
    id: 'sekcja-11-ksiezyc-200-lat',
    numer: 11,
    grupa: 'III. Optyka i Zaćmienia',
    tytul: 'Księżyc 200 Lat, Lód, Pole i Droga',
    skrot: '11. Księżyc 200 Lat',
  },
  {
    id: 'sekcja-12-swiatlo-i-osrodki',
    numer: 12,
    grupa: 'III. Optyka i Zaćmienia',
    tytul: 'Światło, Ośrodki i Katalog OTW',
    skrot: '12. Światło i Ośrodki',
  },
  {
    id: 'sekcja-13-baza-efemeryd',
    numer: 13,
    grupa: 'IV. Rachuba Efemeryd',
    tytul: 'Baza i Silnik Efemeryd',
    skrot: '13. Baza Efemeryd',
  },
] as const;

const RysunekWektorowyEksportu: React.FC<{
  id: ArchitectureDiagramId;
  className: string;
}> = ({ id, className }) => (
  <div
    className="contents"
    dangerouslySetInnerHTML={{
      __html: renderArchitectureDiagramSvg(id, className),
    }}
  />
);

const WidokPelnegoZestawuLogiki: React.FC<ParametryEksportuCalejLogiki> = ({
  wytyczne,
  lat,
  lon,
  cityName,
}) => {
  return (
    <div className="space-y-8">
      {/* 1. PROTOKÓŁ HIPOTEZ */}
      <article
        id="sekcja-01-protokol-hipotez"
        data-sekcja-logiki="sekcja-01-protokol-hipotez"
        className="sekcja-eksportu-logiki space-y-4"
      >
        <div className="px-4 py-3 rounded-xl bg-slate-900/90 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-mono font-bold">
              Dział 1 / 13
            </span>
            <h2 className="text-sm sm:text-base font-bold text-emerald-200 m-0">
              I. Warsztat i Pamięć · Nowy Dziennik — Protokół Hipotez
            </h2>
          </div>
        </div>
        <SekcjaProtokoluHipotetycznego />
      </article>

      {/* 2. WYTYCZNE UKŁADU */}
      <article
        id="sekcja-02-wytyczne-ukladu"
        data-sekcja-logiki="sekcja-02-wytyczne-ukladu"
        className="sekcja-eksportu-logiki space-y-4"
      >
        <div className="px-4 py-3 rounded-xl bg-slate-900/90 border border-sky-500/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/50 text-sky-200 text-xs font-mono font-bold">
              Dział 2 / 13
            </span>
            <h2 className="text-sm sm:text-base font-bold text-sky-200 m-0">
              I. Warsztat i Pamięć · Wytyczne Układu ({wytyczne.length})
            </h2>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
          <h3 className="text-sm sm:text-base font-bold text-slate-100 m-0">
            Aktualne Założenia Geometryczne i Warsztatowe Układu
          </h3>
          <p className="text-xs text-slate-400 leading-relaxed m-0">
            Pełny wykaz bieżących wytycznych opisujących współosiowy dysk Ziemi z prostym
            wrzecionem, Wewnętrzną Sferę Niebieską, architekturę torusów w złotym podziale z
            rdzeniem Serca Ziemi, miesiące smocze Księżyca, sześć komórek wiatrów, optykę
            ośrodkową oraz zbieżność wiru Kerra i mechaniki pola Wheelera.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          {wytyczne.map((rule) => (
            <div
              key={rule.id}
              className={`p-4 rounded-xl border ${
                !rule.enabled
                  ? 'bg-slate-950/50 border-slate-800 opacity-70'
                  : 'bg-slate-950/95 border-slate-800'
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono tabular-nums text-sky-300">{rule.category}</span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-100 m-0">
                      {rule.title}
                    </h4>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      rule.enabled
                        ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                        : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                  >
                    {rule.enabled ? 'Aktywna' : 'Wyłączona'}
                  </span>
                </div>

                <div className="flex flex-col gap-2.5">
                  {parseRuleBodyBlocks(rule.body).map((blk, blkIdx) =>
                    blk.kind === 'text' ? (
                      <p
                        key={blkIdx}
                        className="text-xs text-slate-300 leading-relaxed m-0 whitespace-pre-line"
                      >
                        {blk.text}
                      </p>
                    ) : (
                      <ul
                        key={blkIdx}
                        className="list-disc pl-5 space-y-1.5 text-xs text-slate-300 leading-relaxed m-0"
                      >
                        {blk.items.map((item, itemIdx) => (
                          <li key={itemIdx}>{item}</li>
                        ))}
                      </ul>
                    )
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </article>

      {/* 3. DZIENNIK I BRUDNOPIS */}
      <article
        id="sekcja-03-dziennik-projektu"
        data-sekcja-logiki="sekcja-03-dziennik-projektu"
        className="sekcja-eksportu-logiki space-y-4"
      >
        <div className="px-4 py-3 rounded-xl bg-slate-900/90 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-mono font-bold">
              Dział 3 / 13
            </span>
            <h2 className="text-sm sm:text-base font-bold text-amber-200 m-0">
              I. Warsztat i Pamięć · Dziennik i Brudnopis
            </h2>
          </div>
        </div>
        <ProjectJournalLogicSection />
      </article>

      {/* 4. ARCHITEKTURA 3D I TORUSY */}
      <article
        id="sekcja-04-architektura-3d"
        data-sekcja-logiki="sekcja-04-architektura-3d"
        className="sekcja-eksportu-logiki space-y-5"
      >
        <div className="px-4 py-3 rounded-xl bg-slate-900/90 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-mono font-bold">
              Dział 4 / 13
            </span>
            <h2 className="text-sm sm:text-base font-bold text-amber-200 m-0">
              II. Geometria Dysku · Architektura 3D i Torusy Złotego Podziału
            </h2>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
          <h3 className="text-sm sm:text-base font-bold text-amber-300 m-0">
            Aktualna Architektura 3D — Współosiowy Dysk Ziemi (8,50), Obręcz Horoskopu (24,225) i
            Torusy Złotego Podziału
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed m-0">
            Zestawienie geometrii działającej w aplikacji: wklęsły dysk Ziemi o promieniu 8,50
            spoczywa współosiowo w środku układu wokół prostego pionowego wrzeciona, przecinając
            Białą Kulę Wewnętrznej Sfery Niebieskiej (13,75) wzdłuż Równika Niebieskiego, wewnątrz
            środkowego wrzeciona (22,25), nachylonej o 23,44° Obręczy Horoskopu (24,225–26,755)
            oraz zewnętrznej kopuły gwiazd stałych (36,01).
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-amber-500/40 flex flex-col gap-3">
          <div className="text-xs sm:text-sm font-bold text-amber-300">
            Schemat 1: Współosiowe Torusy Złotego Podziału (1 : 1,618 : 2,618 : 4,236), Biała Kula
            (13,75), Zielony Torus Rogowy i 3 Donaty
          </div>
          <RysunekWektorowyEksportu
            id="torus1to2"
            className="w-full h-auto rounded-xl bg-[#060a12] border border-slate-800"
          />
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-sky-500/35 flex flex-col gap-3">
          <div className="text-xs sm:text-sm font-bold text-sky-300">
            Schemat 2: Proste Wrzeciono w (0, 0, 0), Łukowe Osie przez Obserwatora i Obrót Zenitu
            Wiązki (0°–180°)
          </div>
          <RysunekWektorowyEksportu
            id="skyApexAxisFan"
            className="w-full max-w-[680px] mx-auto h-auto rounded-xl bg-[#060a12] border border-slate-800"
          />
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-indigo-500/35 flex flex-col gap-3">
          <div className="text-xs sm:text-sm font-bold text-indigo-300">
            Schemat 3: Rzut Sfery Armilarnej w Kamerze 2 wzdłuż Osobistego Pionu Obserwatora
          </div>
          <RysunekWektorowyEksportu
            id="cam2Armillary"
            className="w-full max-w-[680px] mx-auto h-auto rounded-xl bg-[#060a12] border border-slate-800"
          />
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-rose-500/35 flex flex-col gap-3">
          <div className="text-xs sm:text-sm font-bold text-rose-300">
            Schemat 4: Silnik Poddyskowy — Serce Ziemi (Priapus), Opaska z Bizmutu i Splot 4 Oczek
            Węzłów
          </div>
          <RysunekWektorowyEksportu
            id="subDiskHeartRosette"
            className="w-full max-w-[680px] mx-auto h-auto rounded-xl bg-[#060a12] border border-slate-800"
          />
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-purple-500/35 flex flex-col gap-3">
          <div className="text-xs sm:text-sm font-bold text-purple-300">
            Schemat 5: Przekrój Wiru Kerra — Płaski Dysk, Diament Trzech Osi i Trzy Powłoki Złotego
            Podziału
          </div>
          <RysunekWektorowyEksportu
            id="kerrDiamondShells"
            className="w-full max-w-[680px] mx-auto h-auto rounded-xl bg-[#060a12] border border-slate-800"
          />
        </div>
      </article>

      {/* 5. MAPA I MIARY DYSKU */}
      <article
        id="sekcja-05-mapa-i-miary"
        data-sekcja-logiki="sekcja-05-mapa-i-miary"
        className="sekcja-eksportu-logiki space-y-5"
      >
        <div className="px-4 py-3 rounded-xl bg-slate-900/90 border border-teal-500/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-teal-500/20 border border-teal-400/50 text-teal-200 text-xs font-mono font-bold">
              Dział 5 / 13
            </span>
            <h2 className="text-sm sm:text-base font-bold text-teal-200 m-0">
              II. Geometria Dysku · Mapa i Miary Wklęsłego Dysku Ziemi
            </h2>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
          <h3 className="text-sm sm:text-base font-bold text-teal-300 m-0">
            Instrukcja Kalibracyjna i Opis Logiki Miar Modelu „Wklęsły Dysk Ziemi” (Mapa 1280×1280)
          </h3>
          <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed m-0">
            Dokumentacja wyjaśniająca logikę geometryczną, fizyczną i pomiarową mapy Wklęsłego Dysku
            Ziemi osadzonej w aplikacji (1280×1280, tarcza 40 030 km średnicy i 20 015 km
            promienia, stały krok południkowy 111,194 km na 1°).
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-100">
                Aktualna mapa Dysku Ziemi (1280×1280 · siatka, granice, tektonika)
              </span>
              <span className="text-[11px] font-mono tabular-nums text-teal-300">
                Średnica: 40 030 km · Promień: 20 015 km
              </span>
            </div>
            <div className="rounded-lg bg-[#040914] border border-slate-800/80 p-2 flex items-center justify-center">
              <img
                src="/dokumentacja-wzorce/mapa-wklesly-dysk-ziemi-1280x1280.png"
                alt="Mapa Wklęsłego Dysku Ziemi 1280x1280"
                className="w-full max-w-[420px] h-auto rounded-full"
              />
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed m-0">
              Południk zerowy (0°) skierowany pionowo w dół na godzinę szóstą; długości wschodnie
              biegną przeciwnie do ruchu wskazówek zegara, a żółty okrąg Równika leży w połowie
              promienia tarczy (10 007,5 km od osi północnej).
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col gap-2.5">
            <div className="text-xs font-bold text-slate-100">
              Przekrój Misy Hydrostatycznej (+108,61 km) oraz Strefy Wydłużenia Metra Obwodowego
            </div>
            <RysunekWektorowyEksportu
              id="hydrostaticBowlMeter"
              className="w-full h-auto rounded-lg bg-[#070b13] border border-slate-800/80"
            />
          </div>
        </div>

        <div className="flex flex-col gap-3.5">
          {CONCAVE_DISK_MAP_SECTIONS.map((sec) => (
            <div
              key={sec.partLabel}
              className="p-4 sm:p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-bold text-teal-300">{sec.partLabel}</span>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <h4 className="text-xs sm:text-sm font-bold text-slate-100 m-0">{sec.title}</h4>
              </div>
              <ul className="list-disc pl-5 space-y-2 text-xs text-slate-300 leading-relaxed m-0">
                {sec.bullets.map((item, bIdx) => (
                  <li key={bIdx}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </article>

      {/* 6. WYMIARY I PRZELICZNIKI */}
      <article
        id="sekcja-06-wymiary-i-przeliczniki"
        data-sekcja-logiki="sekcja-06-wymiary-i-przeliczniki"
        className="sekcja-eksportu-logiki space-y-4"
      >
        <div className="px-4 py-3 rounded-xl bg-slate-900/90 border border-indigo-500/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 border border-indigo-400/50 text-indigo-200 text-xs font-mono font-bold">
              Dział 6 / 13
            </span>
            <h2 className="text-sm sm:text-base font-bold text-indigo-200 m-0">
              II. Geometria Dysku · Wymiary i Przeliczniki
            </h2>
          </div>
        </div>
        <GeometryDimensionsView lat={lat} lon={lon} cityName={cityName} embeddedInLogic />
      </article>

      {/* 7. FALA ZWROTNIKÓW, RZEKI I PASATY */}
      <article
        id="sekcja-07-fala-rzeki-pasaty"
        data-sekcja-logiki="sekcja-07-fala-rzeki-pasaty"
        className="sekcja-eksportu-logiki space-y-4"
      >
        <div className="px-4 py-3 rounded-xl bg-slate-900/90 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-mono font-bold">
              Dział 7 / 13
            </span>
            <h2 className="text-sm sm:text-base font-bold text-amber-200 m-0">
              II. Geometria Dysku · Fala Zwrotników, Rzeki i Pasaty
            </h2>
          </div>
        </div>
        <TropicalWaveRiversWindsLogicSection />
      </article>

      {/* 8. TRÓJDZIELNE WRZECIONA I OPTYKA */}
      <article
        id="sekcja-08-trojdzielne-wrzeciona"
        data-sekcja-logiki="sekcja-08-trojdzielne-wrzeciona"
        className="sekcja-eksportu-logiki space-y-4"
      >
        <div className="px-4 py-3 rounded-xl bg-slate-900/90 border border-purple-500/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-400/50 text-purple-200 text-xs font-mono font-bold">
              Dział 8 / 13
            </span>
            <h2 className="text-sm sm:text-base font-bold text-purple-200 m-0">
              II. Geometria Dysku · Trójdzielne Wrzeciona i Optyka
            </h2>
          </div>
        </div>
        <TrilobeSpindleOpticsLogicSection />
      </article>

      {/* 9. MISA KERRA, HIPERBOLA 36° I MISY LAPOINTA */}
      <article
        id="sekcja-09-misa-kerra-lapoint"
        data-sekcja-logiki="sekcja-09-misa-kerra-lapoint"
        className="sekcja-eksportu-logiki space-y-4"
      >
        <div className="px-4 py-3 rounded-xl bg-slate-900/90 border border-rose-500/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/50 text-rose-200 text-xs font-mono font-bold">
              Dział 9 / 13
            </span>
            <h2 className="text-sm sm:text-base font-bold text-rose-200 m-0">
              II. Geometria Dysku · Misa Kerra, Hiperbola 36° i Misy LaPointa
            </h2>
          </div>
        </div>
        <SekcjaLogikiKerraWheeleraIMisy />
      </article>

      {/* 10. ZAĆMIENIA, ATMOSFERA I 5 ŁAT */}
      <article
        id="sekcja-10-zacmienia-i-5-lat"
        data-sekcja-logiki="sekcja-10-zacmienia-i-5-lat"
        className="sekcja-eksportu-logiki space-y-4"
      >
        <div className="px-4 py-3 rounded-xl bg-slate-900/90 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-mono font-bold">
              Dział 10 / 13
            </span>
            <h2 className="text-sm sm:text-base font-bold text-emerald-200 m-0">
              III. Optyka i Zaćmienia · Zaćmienia, Atmosfera i 5 Łat Katalogowych
            </h2>
          </div>
        </div>
        <NasaEclipsePureAndPatchesLogicSection />
      </article>

      {/* 11. KSIĘŻYC 200 LAT, LÓD, POLE I DROGA */}
      <article
        id="sekcja-11-ksiezyc-200-lat"
        data-sekcja-logiki="sekcja-11-ksiezyc-200-lat"
        className="sekcja-eksportu-logiki space-y-4"
      >
        <div className="px-4 py-3 rounded-xl bg-slate-900/90 border border-indigo-500/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 border border-indigo-400/50 text-indigo-200 text-xs font-mono font-bold">
              Dział 11 / 13
            </span>
            <h2 className="text-sm sm:text-base font-bold text-indigo-200 m-0">
              III. Optyka i Zaćmienia · Księżyc 200 Lat, Lód, Pole i Droga
            </h2>
          </div>
        </div>
        <SekcjaLogikiKsiezyca200Lat />
      </article>

      {/* 12. ŚWIATŁO, OŚRODKI I KATALOG OTW */}
      <article
        id="sekcja-12-swiatlo-i-osrodki"
        data-sekcja-logiki="sekcja-12-swiatlo-i-osrodki"
        className="sekcja-eksportu-logiki space-y-4"
      >
        <div className="px-4 py-3 rounded-xl bg-slate-900/90 border border-rose-500/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/50 text-rose-200 text-xs font-mono font-bold">
              Dział 12 / 13
            </span>
            <h2 className="text-sm sm:text-base font-bold text-rose-200 m-0">
              III. Optyka i Zaćmienia · Światło, Ośrodki i Katalog OTW
            </h2>
          </div>
        </div>
        <SekcjaLogikiSwiatlaIOsrodkow />
      </article>

      {/* 13. BAZA I SILNIK EFEMERYD */}
      <article
        id="sekcja-13-baza-efemeryd"
        data-sekcja-logiki="sekcja-13-baza-efemeryd"
        className="sekcja-eksportu-logiki space-y-4"
      >
        <div className="px-4 py-3 rounded-xl bg-slate-900/90 border border-cyan-500/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 text-xs font-mono font-bold">
              Dział 13 / 13
            </span>
            <h2 className="text-sm sm:text-base font-bold text-cyan-200 m-0">
              IV. Rachuba Efemeryd · Baza i Silnik Efemeryd
            </h2>
          </div>
        </div>
        <EphemerisEngineDatabaseLogicSection />
      </article>
    </div>
  );
};

async function zbierzAktywneStyleDokumentu(): Promise<string> {
  const blokiCss: string[] = [];

  for (const arkusz of Array.from(document.styleSheets)) {
    try {
      const reguly = Array.from(arkusz.cssRules);
      if (reguly.length > 0) {
        blokiCss.push(reguly.map((r) => r.cssText).join('\n'));
      }
    } catch {
      if (arkusz.href) {
        try {
          const odp = await fetch(arkusz.href);
          if (odp.ok) {
            blokiCss.push(await odp.text());
          }
        } catch {
          // Pomijamy niedostępny zewnętrzny arkusz
        }
      }
    }
  }

  return blokiCss.join('\n\n');
}

function blobNaDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const czytnik = new FileReader();
    czytnik.onloadend = () => {
      if (typeof czytnik.result === 'string') {
        resolve(czytnik.result);
      } else {
        reject(new Error('Brak wyniku odczytu obrazu'));
      }
    };
    czytnik.onerror = () => reject(czytnik.error);
    czytnik.readAsDataURL(blob);
  });
}

async function osadzObrazyJakoDataUrl(korzen: HTMLElement): Promise<void> {
  const obrazy = Array.from(korzen.querySelectorAll('img'));
  if (obrazy.length === 0) return;

  const pamiecObrazow = new Map<string, string>();

  await Promise.all(
    obrazy.map(async (img) => {
      const zrodlo = img.getAttribute('src') || img.src;
      if (!zrodlo || zrodlo.startsWith('data:')) return;

      const pelnyAdres = new URL(zrodlo, window.location.href).href;
      img.removeAttribute('loading');

      if (pamiecObrazow.has(pelnyAdres)) {
        img.setAttribute('src', pamiecObrazow.get(pelnyAdres)!);
        return;
      }

      try {
        const odp = await fetch(pelnyAdres);
        if (!odp.ok) return;
        const blob = await odp.blob();
        const dataUrl = await blobNaDataUrl(blob);
        pamiecObrazow.set(pelnyAdres, dataUrl);
        img.setAttribute('src', dataUrl);
      } catch {
        // W razie błędu zostawiamy adres względny
      }
    })
  );
}

function utrwalKontrolkiIOczyscMartwePrzyciski(korzen: HTMLElement): void {
  for (const pole of Array.from(korzen.querySelectorAll('input'))) {
    if (pole.type === 'checkbox' || pole.type === 'radio') {
      if (pole.checked) {
        pole.setAttribute('checked', 'checked');
      } else {
        pole.removeAttribute('checked');
      }
    } else {
      pole.setAttribute('value', pole.value);
    }
    pole.setAttribute('disabled', 'disabled');
  }

  for (const poleTekstowe of Array.from(korzen.querySelectorAll('textarea'))) {
    poleTekstowe.textContent = poleTekstowe.value;
    poleTekstowe.setAttribute('disabled', 'disabled');
  }

  for (const wybor of Array.from(korzen.querySelectorAll('select'))) {
    const wybranaWartosc = wybor.value;
    for (const opcja of Array.from(wybor.options)) {
      if (opcja.value === wybranaWartosc) {
        opcja.setAttribute('selected', 'selected');
      } else {
        opcja.removeAttribute('selected');
      }
    }
    wybor.setAttribute('disabled', 'disabled');
  }

  const wzorzecUsuwanegoTytulu =
    /^(Edytuj|Usuń|Przesuń|Przywróć|Otwórz okno zarządzania)/i;
  const wzorzecUsuwanegoTekstu =
    /(Dopisz punkt ręcznie|Nowy wpis|Kopiuj protokół|Kopiuj MD|Kopiuj prompt|Pobierz \.md|Moduły|Otwórz Soczewkę|Otwórz Wiry|Przejdź do widoku|Widok Dysk 3D|Sprawdź w Soczewce|→$)/i;

  for (const przycisk of Array.from(korzen.querySelectorAll('button'))) {
    // Jeżeli przycisk opakowuje obrazek (powiększanie zdjęcia), rozpakowujemy sam obrazek
    const wewnetrznyObraz = przycisk.querySelector('img');
    if (wewnetrznyObraz) {
      wewnetrznyObraz.classList.add('obraz-powiekszalny');
      przycisk.replaceWith(wewnetrznyObraz);
      continue;
    }

    const tytul = (przycisk.getAttribute('title') || '').trim();
    const tekst = (przycisk.textContent || '').trim();

    if (
      wzorzecUsuwanegoTytulu.test(tytul) ||
      wzorzecUsuwanegoTekstu.test(tekst) ||
      (!tekst && tytul.length > 0)
    ) {
      przycisk.remove();
      continue;
    }

    przycisk.setAttribute('disabled', 'disabled');
  }
}

function ucieczkaHtml(tekst: string): string {
  return tekst
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function zbudujPelnyDokumentHtml(
  wyrenderowaneWnetrzeHtml: string,
  zebraneStyleCss: string,
  znaczikCzasu: string,
  cityName: string
): string {
  const grupyKolejno = Array.from(new Set(SEKCJE_EKSPORTU_LOGIKI.map((s) => s.grupa)));

  const spisTresciHtml = grupyKolejno
    .map((grupa) => {
      const elementy = SEKCJE_EKSPORTU_LOGIKI.filter((s) => s.grupa === grupa)
        .map(
          (s) =>
            `<button type="button" class="link-spisu" data-cel="${s.id}" title="${ucieczkaHtml(
              s.tytul
            )}">${ucieczkaHtml(s.skrot)}</button>`
        )
        .join('\n');
      return `<div class="grupa-spisu"><div class="naglowek-grupy">${ucieczkaHtml(
        grupa
      )}</div>${elementy}</div>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="pl" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Model Ziemi — Cały Dział Logika (${ucieczkaHtml(znaczikCzasu)})</title>
  <style>
${zebraneStyleCss}

/* Dodatkowy układ samowystarczalnego pliku eksportu Logiki */
html, body {
  margin: 0;
  padding: 0;
  background: #05070a;
  color: #e2e8f0;
  font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
  scroll-behavior: smooth;
}
.powloka-eksportu {
  display: flex;
  min-height: 100vh;
}
.panel-boczny-spisu {
  width: 260px;
  flex-shrink: 0;
  background: #020617;
  border-right: 1px solid #1e293b;
  padding: 14px 12px;
  position: sticky;
  top: 0;
  height: 100vh;
  overflow-y: auto;
  box-sizing: border-box;
}
.tytul-pliku-boczny {
  font-size: 13px;
  font-weight: 800;
  color: #f8fafc;
  margin: 0 0 4px 0;
}
.meta-pliku-boczna {
  font-size: 11px;
  color: #94a3b8;
  margin: 0 0 10px 0;
  line-height: 1.4;
}
.przelacznik-widoku {
  display: flex;
  gap: 6px;
  margin-bottom: 10px;
}
.guzik-trybu {
  flex: 1;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid #334155;
  background: #0f172a;
  color: #cbd5e1;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.guzik-trybu.aktywny {
  background: rgba(16, 185, 129, 0.2);
  border-color: rgba(52, 211, 153, 0.7);
  color: #a7f3d0;
}
.pole-szukania-eksportu {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 9px;
  margin-bottom: 12px;
  border-radius: 8px;
  border: 1px solid #334155;
  background: #090d16;
  color: #f1f5f9;
  font-size: 11.5px;
}
.pole-szukania-eksportu:focus {
  outline: none;
  border-color: #38bdf8;
}
.grupa-spisu {
  margin-bottom: 10px;
}
.naglowek-grupy {
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #64748b;
  padding: 4px 6px;
}
.link-spisu {
  display: block;
  width: 100%;
  text-align: left;
  padding: 6px 8px;
  margin-top: 3px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: #cbd5e1;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.link-spisu:hover {
  background: #0f172a;
  color: #ffffff;
  border-color: #334155;
}
.link-spisu.aktywny {
  background: rgba(56, 189, 248, 0.18);
  border-color: rgba(56, 189, 248, 0.6);
  color: #bae6fd;
}
.kolumna-tresci-eksportu {
  flex: 1;
  min-width: 0;
  padding: 20px 24px 64px 24px;
}
.kontener-wewnetrzny-eksportu {
  max-width: 1060px;
  margin: 0 auto;
}
.sekcja-eksportu-logiki {
  scroll-margin-top: 18px;
  padding-bottom: 24px;
  border-bottom: 1px solid #1e293b;
}
.sekcja-eksportu-logiki.ukryta-sekcja {
  display: none !important;
}
img.obraz-powiekszalny, .sekcja-eksportu-logiki figure img {
  cursor: zoom-in;
}
button[disabled] {
  cursor: default !important;
}
#okno-powiekszenia-obrazu {
  display: none;
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(0, 0, 0, 0.88);
  align-items: center;
  justify-content: center;
  padding: 20px;
}
#okno-powiekszenia-obrazu.widoczne {
  display: flex;
}
#okno-powiekszenia-obrazu img {
  max-width: 95vw;
  max-height: 90vh;
  object-fit: contain;
  border-radius: 10px;
  border: 1px solid #334155;
}
@media (max-width: 900px) {
  .powloka-eksportu {
    flex-direction: column;
  }
  .panel-boczny-spisu {
    width: 100%;
    height: auto;
    position: static;
    border-right: none;
    border-bottom: 1px solid #1e293b;
  }
  .kolumna-tresci-eksportu {
    padding: 14px;
  }
}
@media print {
  .panel-boczny-spisu {
    display: none !important;
  }
  .sekcja-eksportu-logiki.ukryta-sekcja {
    display: block !important;
  }
}
  </style>
</head>
<body>
  <div class="powloka-eksportu">
    <aside class="panel-boczny-spisu" aria-label="Spis treści działu Logika">
      <h1 class="tytul-pliku-boczny">Model Ziemi — Dział Logika</h1>
      <p class="meta-pliku-boczna">
        Zapisano: ${ucieczkaHtml(znaczikCzasu)}<br />
        Punkt odniesienia: ${ucieczkaHtml(cityName)}
      </p>

      <div class="przelacznik-widoku">
        <button type="button" id="tryb-wszystkie" class="guzik-trybu aktywny">Wszystkie (13)</button>
        <button type="button" id="tryb-pojedynczy" class="guzik-trybu">Jedna sekcja</button>
      </div>

      <input
        type="search"
        id="szukaj-w-logice"
        class="pole-szukania-eksportu"
        placeholder="Szukaj hasła w działach..."
      />

      <nav id="nawigacja-spisu">
        ${spisTresciHtml}
      </nav>
    </aside>

    <main class="kolumna-tresci-eksportu">
      <div class="kontener-wewnetrzny-eksportu">
        ${wyrenderowaneWnetrzeHtml}
      </div>
    </main>
  </div>

  <div id="okno-powiekszenia-obrazu" role="dialog" aria-modal="true">
    <img id="obraz-w-oknie" src="" alt="Powiększony podgląd" />
  </div>

  <script>
    (function () {
      var trybPojedynczy = false;
      var aktywneId = 'sekcja-01-protokol-hipotez';
      var guzikWszystkie = document.getElementById('tryb-wszystkie');
      var guzikPojedynczy = document.getElementById('tryb-pojedynczy');
      var poleSzukania = document.getElementById('szukaj-w-logice');
      var linki = Array.prototype.slice.call(document.querySelectorAll('.link-spisu'));
      var sekcje = Array.prototype.slice.call(document.querySelectorAll('.sekcja-eksportu-logiki'));
      var oknoObrazu = document.getElementById('okno-powiekszenia-obrazu');
      var obrazWoknie = document.getElementById('obraz-w-oknie');

      function odswiezWidocznosc() {
        var fraza = (poleSzukania && poleSzukania.value || '').trim().toLowerCase();
        sekcje.forEach(function (sek) {
          var id = sek.getAttribute('data-sekcja-logiki');
          var pasujeTryb = !trybPojedynczy || id === aktywneId;
          var pasujeFraza = !fraza || (sek.textContent || '').toLowerCase().indexOf(fraza) !== -1;
          if (pasujeTryb && pasujeFraza) {
            sek.classList.remove('ukryta-sekcja');
          } else {
            sek.classList.add('ukryta-sekcja');
          }
        });
        linki.forEach(function (lnk) {
          if (lnk.getAttribute('data-cel') === aktywneId) {
            lnk.classList.add('aktywny');
          } else {
            lnk.classList.remove('aktywny');
          }
        });
      }

      linki.forEach(function (lnk) {
        lnk.addEventListener('click', function () {
          var cel = lnk.getAttribute('data-cel');
          if (!cel) return;
          aktywneId = cel;
          odswiezWidocznosc();
          var el = document.getElementById(cel);
          if (el) {
            el.scrollIntoView({ behavior: trybPojedynczy ? 'auto' : 'smooth', block: 'start' });
          }
        });
      });

      if (guzikWszystkie && guzikPojedynczy) {
        guzikWszystkie.addEventListener('click', function () {
          trybPojedynczy = false;
          guzikWszystkie.classList.add('aktywny');
          guzikPojedynczy.classList.remove('aktywny');
          odswiezWidocznosc();
        });
        guzikPojedynczy.addEventListener('click', function () {
          trybPojedynczy = true;
          guzikPojedynczy.classList.add('aktywny');
          guzikWszystkie.classList.remove('aktywny');
          odswiezWidocznosc();
          window.scrollTo(0, 0);
        });
      }

      if (poleSzukania) {
        poleSzukania.addEventListener('input', function () {
          if (trybPojedynczy && poleSzukania.value.trim().length > 0) {
            trybPojedynczy = false;
            if (guzikWszystkie && guzikPojedynczy) {
              guzikWszystkie.classList.add('aktywny');
              guzikPojedynczy.classList.remove('aktywny');
            }
          }
          odswiezWidocznosc();
        });
      }

      document.addEventListener('click', function (ev) {
        var cel = ev.target;
        if (cel && cel.tagName === 'IMG' && cel.closest('.sekcja-eksportu-logiki')) {
          obrazWoknie.src = cel.src;
          obrazWoknie.alt = cel.alt || 'Podgląd obrazu';
          oknoObrazu.classList.add('widoczne');
        }
      });

      if (oknoObrazu) {
        oknoObrazu.addEventListener('click', function () {
          oknoObrazu.classList.remove('widoczne');
          obrazWoknie.src = '';
        });
      }

      odswiezWidocznosc();
    })();
  </script>
</body>
</html>`;
}

export async function pobierzCalyDzialLogikaJakoHtml(
  parametry: ParametryEksportuCalejLogiki
): Promise<void> {
  const kontenerRoboczy = document.createElement('div');
  kontenerRoboczy.setAttribute('aria-hidden', 'true');
  kontenerRoboczy.style.position = 'fixed';
  kontenerRoboczy.style.left = '-99999px';
  kontenerRoboczy.style.top = '0';
  kontenerRoboczy.style.width = '1060px';
  kontenerRoboczy.style.pointerEvents = 'none';
  kontenerRoboczy.style.zIndex = '-1';
  document.body.appendChild(kontenerRoboczy);

  const korzenReact = createRoot(kontenerRoboczy);

  try {
    flushSync(() => {
      korzenReact.render(<WidokPelnegoZestawuLogiki {...parametry} />);
    });

    // Dajemy jedną krótką klatkę na domknięcie efektów w podsekcjach
    await new Promise<void>((resolve) => window.setTimeout(resolve, 60));

    const klonDrzewa = kontenerRoboczy.cloneNode(true) as HTMLElement;
    utrwalKontrolkiIOczyscMartwePrzyciski(klonDrzewa);

    const [zebraneStyleCss] = await Promise.all([
      zbierzAktywneStyleDokumentu(),
      osadzObrazyJakoDataUrl(klonDrzewa),
    ]);

    const teraz = new Date();
    const r = teraz.getFullYear();
    const m = String(teraz.getMonth() + 1).padStart(2, '0');
    const d = String(teraz.getDate()).padStart(2, '0');
    const gg = String(teraz.getHours()).padStart(2, '0');
    const mm = String(teraz.getMinutes()).padStart(2, '0');
    const znaczikCzasu = `${r}-${m}-${d} ${gg}:${mm}`;
    const nazwaPliku = `caly-dzial-logika-${r}-${m}-${d}.html`;

    const pelnyHtml = zbudujPelnyDokumentHtml(
      klonDrzewa.innerHTML,
      zebraneStyleCss,
      znaczikCzasu,
      parametry.cityName
    );

    triggerTextBlobDownload(nazwaPliku, pelnyHtml, 'text/html;charset=utf-8');
  } finally {
    korzenReact.unmount();
    kontenerRoboczy.remove();
  }
}
