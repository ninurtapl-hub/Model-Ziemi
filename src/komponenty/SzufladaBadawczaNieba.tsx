import React, { useMemo, useState } from 'react';
import {
  CelestialResearchSnapshot,
  ScaleBenchmarkMode,
} from '../narzedzia/obliczeniaBadawczeNieba';
import {
  LUNAR_MAX_STANDSTILL_DEC_DEG,
  LUNAR_MIN_STANDSTILL_DEC_DEG,
  OBLIQUITY_DEG,
  R_EARTH_DISK,
  R_EQUATOR_CIRCLE,
} from '../narzedzia/wysokosciLeja';
import {
  getDraconicLunarOrbitEphemeris,
  jdeToUtcMs,
  meeusLunarNodePassageJDE,
} from '../astronomia/cyklKsiezycowyMeeusa';
import { ArrowDown, ArrowUp, Compass, Eye, Moon } from 'lucide-react';

const fmtPl = (val: number, digits = 0): string =>
  val.toLocaleString('pl-PL', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });

const fmtSignedPl = (val: number, digits = 1): string => {
  const prefix = val >= 0 ? '+' : '';
  return `${prefix}${fmtPl(val, digits)}`;
};

const fmtUtcShort = (ms: number): string => {
  const d = new Date(ms);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mi = String(d.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi} UTC`;
};

const LUNAR_STANDSTILL_PRESETS: Array<{
  id: string;
  label: string;
  subLabel: string;
  isoUtc: string;
  tone: 'major' | 'minor' | 'mid';
}> = [
  {
    id: 'major-2006',
    label: 'Wielki Postój 2006',
    subLabel: '±28,72° · poza zwrotnikami',
    isoUtc: '2006-09-15T12:00:00Z',
    tone: 'major',
  },
  {
    id: 'minor-2015',
    label: 'Mały Postój 2015',
    subLabel: '±18,14° · wewnątrz zwrotników',
    isoUtc: '2015-10-08T12:00:00Z',
    tone: 'minor',
  },
  {
    id: 'major-2025',
    label: 'Wielki Postój 2025',
    subLabel: '±28,72° · poza zwrotnikami',
    isoUtc: '2025-03-07T12:00:00Z',
    tone: 'major',
  },
  {
    id: 'stellarium-2027',
    label: 'Stellarium 2027-06',
    subLabel: '±27,5° · nagranie 90°N',
    isoUtc: '2027-06-05T12:00:00Z',
    tone: 'major',
  },
  {
    id: 'mid-2030',
    label: 'Faza pośrednia 2030',
    subLabel: '±23,44° · na zwrotnikach',
    isoUtc: '2030-01-18T12:00:00Z',
    tone: 'mid',
  },
  {
    id: 'minor-2034',
    label: 'Mały Postój 2034',
    subLabel: '±18,14° · wewnątrz zwrotników',
    isoUtc: '2034-03-20T12:00:00Z',
    tone: 'minor',
  },
];

interface CelestialResearchDrawerContentProps {
  snapshot: CelestialResearchSnapshot;
  currentDate?: Date;
  onJumpToDate?: (
    dateUTC: Date,
    lat?: number,
    lon?: number,
    locationLabel?: string
  ) => void;
  showFourthPoint: boolean;
  onToggleFourthPoint: () => void;
  showSubDiskBeam: boolean;
  onToggleSubDiskBeam: () => void;
  showDiskReferenceLines?: boolean;
  onToggleDiskReferenceLines?: () => void;
  scaleMode: ScaleBenchmarkMode;
  onChangeScaleMode: (m: ScaleBenchmarkMode) => void;
  onEnsureFortunaVisible: () => void;
  onOpenShadowExperiments?: () => void;
}

export const CelestialResearchDrawerContent: React.FC<CelestialResearchDrawerContentProps> = ({
  snapshot,
  currentDate,
  onJumpToDate,
  showFourthPoint,
  onToggleFourthPoint,
  showSubDiskBeam,
  onToggleSubDiskBeam,
  showDiskReferenceLines = false,
  onToggleDiskReferenceLines,
  scaleMode,
  onChangeScaleMode,
  onEnsureFortunaVisible,
  onOpenShadowExperiments,
}) => {
  const [subTab, setSubTab] = useState<'fortuna' | 'kilometers' | 'lunar-cycle'>('fortuna');
  const { fortunaEye, subDiskCore, sun, moon, meter } = snapshot;
  const { column } = fortunaEye;

  const effectiveDateMs = currentDate ? currentDate.getTime() : Date.now();
  const lunarEphemeris = useMemo(
    () => getDraconicLunarOrbitEphemeris(new Date(effectiveDateMs), 96),
    [effectiveDateMs]
  );

  return (
    <div className="flex flex-col gap-3 text-xs text-slate-200">
      {/* Przełącznik trzech działów badawczych */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg shrink-0">
        <button
          type="button"
          data-testid="research-tab-fortuna"
          onClick={() => setSubTab('fortuna')}
          className={`py-1.5 px-1 sm:px-1.5 rounded text-[10px] sm:text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap text-center ${
            subTab === 'fortuna'
              ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Oczko Fortuny ⊗ · Punkt Ducha ⦶ · Rdzeń poddyskowy"
        >
          <span className="sm:hidden">Oczko ⊗</span>
          <span className="hidden sm:inline">Oczko ⊗ · Rdzeń</span>
        </button>
        <button
          type="button"
          data-testid="research-tab-kilometers"
          onClick={() => setSubTab('kilometers')}
          className={`py-1.5 px-1 sm:px-1.5 rounded text-[10px] sm:text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap text-center ${
            subTab === 'kilometers'
              ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Kilometry i gładkie wydłużenie metra falowego"
        >
          <span className="sm:hidden">Miara km</span>
          <span className="hidden sm:inline">Kilometry i Miara</span>
        </button>
        <button
          type="button"
          data-testid="research-tab-lunar-cycle"
          onClick={() => setSubTab('lunar-cycle')}
          className={`py-1.5 px-1 sm:px-1.5 rounded text-[10px] sm:text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap text-center ${
            subTab === 'lunar-cycle'
              ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Miesiąc smoczy Księżyca, 4 progi postojów (18,61 r.) i efemerydy Meeusa rozdz. 50–52"
        >
          <span className="sm:hidden">Księżyc 18,6r</span>
          <span className="hidden sm:inline">Księżyc 18,61 r.</span>
        </button>
      </div>

      {subTab === 'fortuna' ? (
        <div className="flex flex-col gap-3">
          {/* Warstwy pomocnicze na scenie 3D */}
          <div className="p-2.5 bg-slate-900/80 border border-slate-800 rounded-xl flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-emerald-300">
                Widoczność układu fazowego i rdzenia w 3D
              </span>
              <button
                type="button"
                onClick={onEnsureFortunaVisible}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-emerald-300 border border-slate-700 cursor-pointer whitespace-nowrap shrink-0"
              >
                Pokaż w 3D
              </button>
            </div>

            <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-800/80">
              <label className="flex items-center justify-between gap-2 cursor-pointer text-[11px] text-slate-300">
                <span>Cięciwy bliźniacze Punktu Ducha (⦶) na tarczy</span>
                <input
                  type="checkbox"
                  checked={showFourthPoint}
                  onChange={() => {
                    onEnsureFortunaVisible();
                    onToggleFourthPoint();
                  }}
                  className="accent-emerald-400 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between gap-2 cursor-pointer text-[11px] text-slate-300">
                <span>Nitki sprzężenia (⊗ → Rdzeń Lilith–Selena · ⦶ → Księżyc)</span>
                <input
                  type="checkbox"
                  checked={showSubDiskBeam}
                  onChange={() => {
                    onEnsureFortunaVisible();
                    onToggleSubDiskBeam();
                  }}
                  className="accent-emerald-400 cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* SEKCJA 1: PIONOWA OŚ SKOKU FAZY SYNODYCZNEJ (FORTUNA – ŚRODEK MOSTKA FAZOWEGO – PUNKT DUCHA) */}
          <div className="p-2.5 bg-slate-900/80 border border-slate-800 rounded-xl flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-800">
              <span className="font-semibold text-amber-200">
                1. Ciągły Wał Fazowy (⊗ – ● – ⦶) na cięciwach
              </span>
              <span className="font-mono tabular-nums text-[10px] text-slate-400">
                faza: {fmtPl(column.lunarPhaseAngleDeg, 1)}° · bez skoku
              </span>
            </div>

            {/* Wskaźnik kierunku tłoczenia i skoku pionowego ±2,125 jedn. */}
            <div className="p-2 bg-slate-950/90 border border-slate-800/90 rounded-lg flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="flex items-center gap-1 font-semibold text-slate-100">
                  {column.isWaxingPhase ? (
                    <>
                      <ArrowUp className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
                      <span className="text-fuchsia-200">Tłoczenie w górę (⊗ → ● → ⦶)</span>
                    </>
                  ) : (
                    <>
                      <ArrowDown className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                      <span className="text-teal-200">Powrót fazy w dół (⦶ → ● → ⊗)</span>
                    </>
                  )}
                </span>
                <span className="font-mono tabular-nums font-bold text-amber-300">
                  {fmtPl(column.strokeFraction * 100, 1)}% skoku
                </span>
              </div>

              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    column.isWaxingPhase ? 'bg-fuchsia-400' : 'bg-teal-400'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(2, column.strokeFraction * 100))}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] font-mono tabular-nums text-slate-400">
                <span className="text-teal-300 whitespace-nowrap">
                  ⊗ dół: −{fmtPl(column.verticalJumpUnits, 2)} jedn. (−{fmtPl(fortunaEye.verticalJumpKm, 0)} km)
                </span>
                <span className="text-amber-200 whitespace-nowrap">● dysk: 0</span>
                <span className="text-fuchsia-300 whitespace-nowrap">
                  ⦶ góra: +{fmtPl(column.verticalJumpUnits, 2)} jedn. (+{fmtPl(fortunaEye.verticalJumpKm, 0)} km)
                </span>
              </div>
            </div>

            {/* Pomiary liczbowe kolumny */}
            <div className="flex flex-col gap-1 font-mono tabular-nums text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-300">Rozpięcie oczek na kole jednostkowym:</span>
                <span className="font-bold text-slate-100">
                  {fmtPl(column.unitSpread, 3)} / 1,732
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">Skok pionowy (szczyt ±2,125 jedn.):</span>
                <span className="text-amber-200">
                  ±{fmtPl(column.verticalJumpUnits, 3)} jedn. (rozstaw {fmtPl(fortunaEye.totalVerticalSpanKm, 0)} km)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">Żółta kulka od obserwatora (na dysku):</span>
                <span>
                  {fmtPl(column.midpointDiskUnits, 2)} jedn. ({fmtPl(fortunaEye.phaseBridgeMidpointOffsetKm, 0)} km)
                </span>
              </div>

              <div className="flex justify-between gap-2 pt-1 border-t border-slate-800/70">
                <span className="font-sans text-teal-300">⊗ Fortuna (ciągła pod cięciwą):</span>
                <span>{fortunaEye.fortunaSignStr}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-fuchsia-300">⦶ Punkt Ducha (ciągły nad cięciwą):</span>
                <span>{fortunaEye.spiritSignStr}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">Szyna symetrii ⊗ / ⦶ (półobrót):</span>
                <span className="text-[10px]">
                  {fortunaEye.fortunaSymAxisSignStr.split(' ').slice(0, 2).join(' ')} ·{' '}
                  {fortunaEye.spiritSymAxisSignStr.split(' ').slice(0, 2).join(' ')}
                </span>
              </div>
            </div>

            {/* Dobowy tryb pracy i kamień milowy fazy */}
            <div className="p-2 bg-slate-950/80 border border-slate-800/80 rounded-lg flex flex-col gap-1 text-[11px]">
              <div className="font-semibold text-cyan-300">
                Tryb dobowy: {column.diurnalModeLabelPl}
              </div>
              <p className="m-0 text-[10px] text-slate-400 leading-relaxed">
                {column.diurnalModeDetailPl}
              </p>
              <div
                className={`pt-1 mt-0.5 border-t border-slate-800/80 font-semibold ${
                  column.isAtMilestone ? 'text-amber-300' : 'text-slate-300'
                }`}
              >
                {column.isAtMilestone ? 'Aktywny punkt węzłowy: ' : 'Najbliższy próg fazy: '}
                {column.milestoneLabelPl}
              </div>
              <p className="m-0 text-[10px] text-slate-400 leading-relaxed">
                {column.milestoneDetailPl}
              </p>
            </div>
          </div>

          {/* SEKCJA 2: UKRYTY RDZEŃ PODDYSKOWY (CZARNE SŁOŃCE = DIPOL LILITH–SELENA) I GARDZIEL WĘZŁÓW */}
          <div className="p-2.5 bg-slate-900/80 border border-slate-800 rounded-xl flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-800">
              <span className="font-semibold text-rose-300">
                2. Rdzeń Poddyskowy (⚸ Lilith – ⯝ Selena · r = 4,25) i Węzły
              </span>
            </div>

            {/* Oś dwubiegunowa Rdzenia oraz Oś Gardzieli */}
            <div className="flex flex-col gap-1 font-mono tabular-nums text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="font-sans text-rose-300">⚸ Lilith (biegun ssący rdzenia):</span>
                <span>{subDiskCore.meanLilithSignStr}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-sky-200">⯝ Selena (biegun wypychający 180°):</span>
                <span>{subDiskCore.selenaSignStr}</span>
              </div>
              <div className="flex justify-between gap-2 pt-1 border-t border-slate-800/70">
                <span className="font-sans text-amber-200">☊ Węzeł Pn. / ☋ Węzeł Pd. (gardziel):</span>
                <span className="text-[10px]">
                  {subDiskCore.northNodeSignStr.split(' ').slice(0, 2).join(' ')} ↔{' '}
                  {subDiskCore.southNodeSignStr.split(' ').slice(0, 2).join(' ')}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">☽ do gardzieli węzłowej (biegunowość):</span>
                <span className="text-amber-300">
                  {fmtPl(subDiskCore.nodalAxisDistanceDeg, 1)}° (
                  {subDiskCore.nodePolarity > 0 ? '☊ Wstępujący +1' : '☋ Zstępujący −1'})
                </span>
              </div>
            </div>

            {/* Chwilowe wahanie oskulacyjne rdzenia i ruch wsteczny 55,79% */}
            <div className="p-2 bg-slate-950/80 border border-slate-800/80 rounded-lg flex flex-col gap-1 font-mono tabular-nums text-[11px]">
              <div className="font-sans font-semibold text-slate-200">
                Średnia a chwilowa (oskulacyjna) Lilith i hamowanie słoneczne
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">Chwilowa oś ⚸ (odchylenie):</span>
                <span className="text-slate-100">
                  {subDiskCore.oscLilithSignStr.split(' ').slice(0, 2).join(' ')} (
                  {fmtSignedPl(subDiskCore.oscLilithOffsetDeg, 1)}°)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">Fala 31,8 d (15,43°) / 205,9 d (9,63°):</span>
                <span className="text-slate-300">
                  {fmtSignedPl(subDiskCore.monthlyWaveDeg, 1)}° / {fmtSignedPl(subDiskCore.solarWaveDeg, 1)}°
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">Bieg chwilowy osi rdzenia:</span>
                <span
                  className={
                    subDiskCore.isOscLilithRetrograde
                      ? 'text-rose-300 font-semibold'
                      : 'text-emerald-300 font-semibold'
                  }
                >
                  {subDiskCore.isOscLilithRetrograde ? 'Wsteczny ℞' : 'Prosty'} (
                  {fmtSignedPl(subDiskCore.oscLilithSpeedDegPerDay, 2)}°/dobę)
                </span>
              </div>
              <div className="font-sans text-[10px] text-slate-400 pt-0.5 leading-relaxed">
                Zakres pełnego szeregu perturbacyjnego: −30,32° do +30,83° (typowo ±25°). Pole górnego Słońca przez {fmtPl(subDiskCore.retrogradeDutyPercent, 2)}% czasu utrzymuje chwilową oś rdzenia w ruchu wstecznym.
              </div>
            </div>

            {/* Dudnienie 2,9985 / 5,9970 roku z Gardzielą Węzłów oraz sprzężenie z długością doby */}
            <div className="p-2 bg-slate-950/80 border border-slate-800/80 rounded-lg flex flex-col gap-1 font-mono tabular-nums text-[11px]">
              <div className="font-sans font-semibold text-amber-200">
                Dudnienie Węzeł–Lilith (5,9970 r.) i wahanie długości doby
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">Faza sześcioletnia (⯝ − ☊):</span>
                <span className="text-amber-300 font-bold">
                  {fmtPl(subDiskCore.sixYearBeatPhaseDeg, 1)}° ({fmtPl(subDiskCore.sixYearBeatPct, 1)}%)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">Kąt skrzyżowania osi (☊–☋ z ⚸–⯝):</span>
                <span>{fmtPl(subDiskCore.axialIntersectionAngleDeg, 1)}°</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">Półcykl zrównania (2,9985 r.):</span>
                <span>
                  {fmtPl(subDiskCore.threeYearAlignmentPct, 1)}% (za {fmtPl(subDiskCore.daysToNextAxialAlignment, 0)} dni)
                </span>
              </div>
              <div className="font-sans text-[10px] text-slate-300 pt-0.5">
                {subDiskCore.beatStatusLabelPl}
              </div>
              <div className="font-sans text-[10px] text-slate-400 pt-1 border-t border-slate-800/70 leading-relaxed">
                W zapisie zegarów atomowych występuje wyraźne wahanie długości doby o okresie 5,84–5,90 roku i amplitudzie 0,12–0,15 milisekundy (dające po scałkowaniu modulację ±0,045 s w ΔT, przesuniętą o około 90° względem zrywów pola magnetycznego). Odwrócenie wirowania jądra około 2010 roku zaburzyło ten rytm, a po rekordowo krótkiej dobie 5 lipca 2024 (−1,66 ms) letnie minimum 9–10 lipca 2025 osłabło do −1,38 ms na tle fal skrętnych płynnego jądra i sześcioletniego dudnienia Węzeł–Lilith (+60,03°/rok).
              </div>
            </div>
          </div>

          {/* Zwięzłe podsumowanie mechaniki bez wzorów */}
          <div className="p-2.5 bg-slate-950 border border-slate-800 rounded-xl flex flex-col gap-2 leading-relaxed text-[11px] text-slate-300">
            <div className="font-semibold text-amber-300 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>Zgranie cięciw 3D z komorą poddyskową pierwszego torusa</span>
            </div>
            <p className="m-0">
              <strong className="text-emerald-300">1. Wał fazowy dokładnie na przecięciu cięciw:</strong>{' '}
              Turkusowe oczko Fortuny (⊗) schodzi pionowo w dół bezpośrednio pod przecięciem turkusowych cięciw (do −2,125 jedn. w trygonie), a fioletowy Punkt Ducha (⦶) unosi się pionowo nad przecięciem fioletowych cięciw (do +2,125 jedn.). Prosty złoty wał łączący oba punkty przechodzi dokładnie przez żółtą kulkę równowagi na poziomie tarczy i pracuje gładko przez całą dobę bez przeskoku o wschodzie i zachodzie Słońca.
            </p>
            <p className="m-0">
              <strong className="text-rose-300">2. Rdzeń Poddyskowy wewnątrz pierwszego torusa:</strong>{' '}
              Dwubiegunowy rdzeń Lilith–Selena krąży po symetrycznej, wyraźnie nachylonej pętli (promień 4,25, głębokość −1,60 do −2,90) wewnątrz dolnej czaszy pierwszego torusa rogowego, utrzymując swój środek pionowo pod Otwartym Okiem Północy na głębokości −2,25.
            </p>
          </div>
        </div>
      ) : subTab === 'kilometers' ? (
        /* ZAKŁADKA 2: KILOMETRY I MIARA FALOWA */
        <div className="flex flex-col gap-3">
          <div className="p-2.5 bg-slate-900/80 border border-slate-800 rounded-xl flex flex-col gap-2">
            <span className="font-semibold text-cyan-300">
              Wzorzec przeliczania jednostek pierwszego torusa i dysku (R = 8,50)
            </span>
            <div className="grid grid-cols-1 gap-1">
              <button
                type="button"
                onClick={() => onChangeScaleMode('gleason40k')}
                className={`p-2 rounded-lg border text-left cursor-pointer ${
                  scaleMode === 'gleason40k'
                    ? 'bg-cyan-500/15 border-cyan-400/50 text-slate-100'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="font-semibold text-[11px]">
                  Siatka południkowa dysku Ø 40 030 km (1 jedn. = 2 354,71 km)
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Domyślna miara radialna 1:1 (stały krok 111,194 km na 1° od Oka Północy do korony 20 015 km)
                </div>
              </button>
              <button
                type="button"
                onClick={() => onChangeScaleMode('land35k')}
                className={`p-2 rounded-lg border text-left cursor-pointer ${
                  scaleMode === 'land35k'
                    ? 'bg-cyan-500/15 border-cyan-400/50 text-slate-100'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="font-semibold text-[11px]">
                  Skala lądowa bezkolizyjna Ø 35 000 km (1 jedn. = 2 352,94 km)
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  90°N → Równik = 10 000 km · Równik → Przylądek Horn = 6 115 km wg licznika drogowego
                </div>
              </button>
            </div>
          </div>

          {/* Karty odległości Słońca i Księżyca w pierwszym turkusowym torusie (4,25 × 4,25) */}
          {[sun, moon].map((body) => (
            <div
              key={body.id}
              className="p-2.5 bg-slate-900/80 border border-slate-800 rounded-xl flex flex-col gap-1.5 font-mono tabular-nums text-[11px]"
            >
              <div className="flex items-center justify-between font-sans font-bold text-xs pb-1 border-b border-slate-800">
                <span className={body.id === 'Sun' ? 'text-amber-300' : 'text-sky-300'}>
                  {body.symbol} {body.label} w pierwszym torusie
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  wys. kątowa: {fmtPl(body.observedAltDeg, 1)}°
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-300">Rzeczywista odległość 3D (skośna):</span>
                <span className="font-bold text-slate-50">{fmtPl(body.slantDistKm, 0)} km</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">Wysokość ({body.torusLayerLabelPl}):</span>
                <span className="text-cyan-300">
                  {fmtPl(body.domeHeightKm, 0)} km ({fmtPl(body.sceneHeightUnits, 2)} jedn.)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">Promień toru od Oka Północy:</span>
                <span className="text-slate-300">{fmtPl(body.torusRadiusUnits, 2)} jedn.</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">Odległość pozioma od obserwatora:</span>
                <span>{fmtPl(body.groundDistKm, 0)} km</span>
              </div>
              {meter.waveMeterStretchFactor > 1.005 && (
                <div className="flex justify-between gap-2">
                  <span className="font-sans text-amber-200">
                    W mierze falowej (×{fmtPl(meter.waveMeterStretchFactor, 2)}):
                  </span>
                  <span className="text-amber-300">{fmtPl(body.waveApparentSlantKm, 0)} km</span>
                </div>
              )}
              {body.straightRayApparentHeightKm !== null && (
                <div className="flex justify-between gap-2 pt-1 border-t border-slate-800/70">
                  <span className="font-sans text-slate-400">Pozorna wys. z cienia (bez ugięcia):</span>
                  <span className="text-amber-200">{fmtPl(body.straightRayApparentHeightKm, 0)} km</span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="font-sans text-slate-400">Wymagane ugięcie promienia w ośrodku:</span>
                <span className="text-emerald-300">
                  {fmtSignedPl(body.rayBendingDeltaDeg, 1)}°
                </span>
              </div>
            </div>
          ))}

          {/* Gładka diagnostyka rozciągania metra falowego oraz wysokość sklepienia pierwszego torusa */}
          <div className="p-2.5 bg-slate-900/80 border border-slate-800 rounded-xl flex flex-col gap-1.5 font-mono tabular-nums text-[11px]">
            <div className="font-sans font-semibold text-slate-100 pb-1 border-b border-slate-800">
              Gładkie wydłużenie metra falowego na szerokości ({fmtPl(meter.observerLatDeg, 2)}°)
            </div>
            <div className="flex justify-between gap-2">
              <span className="font-sans text-slate-400">Odległość radialna od Oka 90°N:</span>
              <span>
                {fmtPl(meter.observerRadialActiveKm, 0)} km ({fmtPl(meter.observerRadiusUnits, 2)} jedn.)
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="font-sans text-slate-400">Sklepienie pierwszego torusa nad Tobą:</span>
              <span className="text-cyan-300">
                {fmtPl(meter.torus1VaultHeightKm, 0)} km ({fmtPl(meter.torus1VaultHeightUnits, 2)} jedn.)
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="font-sans text-slate-400">Rzeczywisty obwód równoleżnika na dysku:</span>
              <span>{fmtPl(meter.diskParallelCircumferenceKm, 0)} km</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="font-sans text-slate-400">Obwód w lokalnym metrze falowym:</span>
              <span>{fmtPl(meter.wavePhaseCircumferenceKm, 0)} km</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="font-sans text-amber-300">Obwodowe wydłużenie metra falowego:</span>
              <span className="text-amber-300 font-bold">
                ×{fmtPl(meter.waveMeterStretchFactor, 4)}
              </span>
            </div>
            <div className="font-sans text-[10px] text-slate-400 pt-0.5 leading-relaxed">
              Punkty kontrolne: 90°N ×1,0000 · Warszawa (52,23°N) ×1,0763 (≈1,08) · Równik (0°) ×1,5708 · Sydney (33,87°S) ×2,6016 · Koło Podbiegunowe Pd. (66,56°S) ×6,8694
            </div>
            <div className="flex justify-between gap-2 pt-1 border-t border-slate-800/70">
              <span className="font-sans text-slate-400">Tropopauza / Szczyt ozonosfery 1:1:</span>
              <span className="text-sky-300">
                {fmtPl(meter.observerTropopauseKm, 1)} km / {fmtPl(meter.observerOzonePeakKm, 1)} km
              </span>
            </div>
          </div>

          <div className="p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-[11px] text-slate-300 leading-relaxed flex flex-col gap-2">
            <p className="m-0">
              Obrót tarczy dysku sterowany jest ściśle czasem gwiazdowym południka (bez dobowego chybotania ekliptycznego Górowania o ±431 km na Równiku). Gładka funkcja wydłużenia metra falowego rośnie w sposób ciągły od samego Oka Północy (×1,0000), dając w Polsce ×1,08, na Równiku ×1,57, w pasie Australii ×2,55–2,60 oraz ×6,87 na Kole Podbiegunowym Południowym.
            </p>
            {onOpenShadowExperiments && (
              <button
                type="button"
                onClick={onOpenShadowExperiments}
                className="w-full py-2 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 font-semibold cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Otwórz dział Promienie Słoneczne i Cień</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        /* ZAKŁADKA 3: KSIĘŻYC 18,61 R. — DYNAMICZNY MIESIĄC SMOCZY I 4 PROGI POSTOJÓW (MEEUS ROZDZ. 50–52) */
        (() => {
          const { cycleInfo, nodeRegressionDeg } = lunarEphemeris;
          const {
            draconic,
            northStandstill,
            southStandstill,
            nearestPerigee,
            nearestApogee,
            halfSpanDeg,
            standstillFactor,
            widthRelativeToSun,
          } = cycleInfo;

          const northAbsDec = Math.abs(northStandstill.decDeg);
          const southAbsDec = Math.abs(southStandstill.decDeg);
          const rNorthUnits = R_EQUATOR_CIRCLE - (northAbsDec / 180) * R_EARTH_DISK;
          const rSouthUnits = R_EQUATOR_CIRCLE + (southAbsDec / 180) * R_EARTH_DISK;
          const corridorSpanDeg = LUNAR_MAX_STANDSTILL_DEC_DEG - LUNAR_MIN_STANDSTILL_DEC_DEG;
          const tropicPct = Math.max(
            0,
            Math.min(
              100,
              ((OBLIQUITY_DEG - LUNAR_MIN_STANDSTILL_DEC_DEG) / corridorSpanDeg) * 100
            )
          );
          const northPct = Math.max(
            0,
            Math.min(
              100,
              ((northAbsDec - LUNAR_MIN_STANDSTILL_DEC_DEG) / corridorSpanDeg) * 100
            )
          );
          const southPct = Math.max(
            0,
            Math.min(
              100,
              ((southAbsDec - LUNAR_MIN_STANDSTILL_DEC_DEG) / corridorSpanDeg) * 100
            )
          );

          const jumpDraconicStep = (deltaK: number) => {
            if (!onJumpToDate) return;
            const targetK = draconic.draconicIndex + deltaK;
            const sMs = jdeToUtcMs(meeusLunarNodePassageJDE(targetK));
            const eMs = jdeToUtcMs(meeusLunarNodePassageJDE(targetK + 1));
            const keepPhase = Math.max(0.08, Math.min(0.92, draconic.progress));
            onJumpToDate(new Date(sMs + keepPhase * (eMs - sMs)));
          };

          return (
            <div className="flex flex-col gap-3" data-testid="lunar-cycle-research-panel">
              {/* 1. Status szerokości bieżącej orbity względem Zwrotników Słońca (±23,44°) */}
              <div className="p-2.5 bg-slate-900/85 border border-slate-800 rounded-xl flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sky-300 flex items-center gap-1.5">
                    <Moon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span>Cykl węzłów 18,613 r. (Meeus rozdz. 50–52)</span>
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${
                      widthRelativeToSun === 'wider'
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40'
                        : widthRelativeToSun === 'narrower'
                          ? 'bg-sky-500/20 text-sky-200 border-sky-500/40'
                          : 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                    }`}
                  >
                    {widthRelativeToSun === 'wider'
                      ? 'SZERSZA niż Słońce'
                      : widthRelativeToSun === 'narrower'
                        ? 'WĘŻSZA niż Słońce'
                        : 'NA ZWROTNIKACH'}
                  </span>
                </div>
                <div className="flex justify-between gap-2 font-mono tabular-nums text-[11px]">
                  <span className="font-sans text-slate-400">Rozpiętość tego miesiąca:</span>
                  <span className="text-slate-100 font-bold">
                    ±{fmtPl(halfSpanDeg, 2)}° (vs Słońce ±{fmtPl(OBLIQUITY_DEG, 2)}°)
                  </span>
                </div>
                <div className="flex justify-between gap-2 font-mono tabular-nums text-[11px]">
                  <span className="font-sans text-slate-400">Faza korytarza postojów:</span>
                  <span className="text-emerald-300 font-semibold">
                    {fmtPl(standstillFactor * 100, 1)}% (0% Mały ↔ 100% Wielki)
                  </span>
                </div>
                {onToggleDiskReferenceLines && (
                  <label
                    data-testid="lunar-toggle-disk-ref-lines"
                    className="flex items-center justify-between gap-2 pt-1.5 mt-0.5 border-t border-slate-800/80 cursor-pointer text-[11px] text-slate-300"
                  >
                    <span>Linie zwrotników, równika i progów na dysku</span>
                    <input
                      type="checkbox"
                      checked={showDiskReferenceLines}
                      onChange={onToggleDiskReferenceLines}
                      className="accent-emerald-400 cursor-pointer"
                    />
                  </label>
                )}
              </div>

              {/* 2. Bieżący miesiąc smoczy [☊_start .. ☊_koniec] i skok po kolejnych miesiącach */}
              <div className="p-2.5 bg-slate-900/85 border border-slate-800 rounded-xl flex flex-col gap-1.5 font-mono tabular-nums text-[11px]">
                <div className="flex items-center justify-between pb-1 border-b border-slate-800">
                  <span className="font-sans font-semibold text-slate-100">
                    Miesiąc smoczy #{draconic.draconicIndex}
                  </span>
                  <span className="text-[10px] text-amber-300">
                    ΔΩ = −{fmtPl(Math.abs(nodeRegressionDeg), 2)}° / {fmtPl(draconic.durationDays, 3)} d
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="font-sans text-slate-400">☊ Początek (węzeł wst.):</span>
                  <span>{fmtUtcShort(draconic.prevAscNodeMs)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="font-sans text-slate-400">☋ Środek (węzeł zst.):</span>
                  <span className="text-slate-300">{fmtUtcShort(draconic.descNodeMs)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="font-sans text-slate-400">☊ Koniec (domknięcie −1,44°):</span>
                  <span>{fmtUtcShort(draconic.nextAscNodeMs)}</span>
                </div>

                {onJumpToDate && (
                  <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-slate-800/80 font-sans">
                    <button
                      type="button"
                      data-testid="lunar-prev-draconic-btn"
                      onClick={() => jumpDraconicStep(-1)}
                      className="py-1.5 px-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-[10.5px] font-semibold text-sky-200 cursor-pointer"
                    >
                      ◀ Poprz. mies. smoczy
                    </button>
                    <button
                      type="button"
                      data-testid="lunar-next-draconic-btn"
                      onClick={() => jumpDraconicStep(1)}
                      className="py-1.5 px-2 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-[10.5px] font-semibold text-sky-200 cursor-pointer"
                    >
                      Nast. mies. smoczy ▶
                    </button>
                  </div>
                )}
              </div>

              {/* 3. Dwa progi Północne i dwa progi Południowe (Meeus rozdz. 52 / Espenak) */}
              <div className="p-2.5 bg-slate-900/85 border border-slate-800 rounded-xl flex flex-col gap-2.5 font-mono tabular-nums text-[11px]">
                <div className="font-sans font-semibold text-emerald-300 pb-1 border-b border-slate-800">
                  2 progi Północne i 2 progi Południowe (korytarz 10,59°)
                </div>

                {/* Północ */}
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-sans text-emerald-200 font-semibold flex items-center gap-1">
                      <ArrowUp className="w-3 h-3 text-emerald-400" />
                      <span>Górowanie Pn. (▲):</span>
                    </span>
                    <span className="text-emerald-300 font-bold">
                      +{fmtPl(northAbsDec, 3)}° (r = {fmtPl(rNorthUnits, 3)})
                    </span>
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>{fmtUtcShort(northStandstill.utcMs)}</span>
                    <span>skok Δδ: {fmtPl(northStandstill.deltaAbsFromPrevDeg, 3)}°/mies.</span>
                  </div>
                  <div className="relative h-2.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-red-500/90 z-10"
                      style={{ left: `${tropicPct}%` }}
                      title="Zwrotnik Raka +23,44° (czerwona linia przesilenia Słońca)"
                    />
                    <div
                      className="absolute top-0.5 bottom-0.5 w-2 -ml-1 rounded-full bg-emerald-400 shadow z-20"
                      style={{ left: `${northPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[9.5px] font-sans text-slate-400">
                    <span className="text-emerald-400/90">Mały +18,13° (r 3,39)</span>
                    <span className="text-red-400">Zwrotnik +23,44°</span>
                    <span className="text-emerald-300">Wielki +28,73° (r 2,89)</span>
                  </div>
                </div>

                {/* Południe */}
                <div className="flex flex-col gap-1 pt-1.5 border-t border-slate-800/70">
                  <div className="flex justify-between items-center gap-2">
                    <span className="font-sans text-emerald-200 font-semibold flex items-center gap-1">
                      <ArrowDown className="w-3 h-3 text-emerald-400" />
                      <span>Górowanie Pd. (▼):</span>
                    </span>
                    <span className="text-emerald-300 font-bold">
                      −{fmtPl(southAbsDec, 3)}° (r = {fmtPl(rSouthUnits, 3)})
                    </span>
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>{fmtUtcShort(southStandstill.utcMs)}</span>
                    <span>skok Δδ: {fmtPl(southStandstill.deltaAbsFromPrevDeg, 3)}°/mies.</span>
                  </div>
                  <div className="relative h-2.5 rounded-full bg-slate-950 border border-slate-800 overflow-hidden">
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-red-500/90 z-10"
                      style={{ left: `${tropicPct}%` }}
                      title="Zwrotnik Koziorożca −23,44° (czerwona linia przesilenia Słońca)"
                    />
                    <div
                      className="absolute top-0.5 bottom-0.5 w-2 -ml-1 rounded-full bg-emerald-400 shadow z-20"
                      style={{ left: `${southPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[9.5px] font-sans text-slate-400">
                    <span className="text-emerald-400/90">Mały −18,13° (r 5,11)</span>
                    <span className="text-red-400">Zwrotnik −23,44°</span>
                    <span className="text-emerald-300">Wielki −28,73° (r 5,61)</span>
                  </div>
                </div>
              </div>

              {/* 4. Perygeum i Apogeum anomalistyczne (Meeus rozdz. 50) */}
              <div className="p-2.5 bg-slate-900/85 border border-slate-800 rounded-xl flex flex-col gap-1.5 font-mono tabular-nums text-[11px]">
                <div className="font-sans font-semibold text-sky-200 pb-1 border-b border-slate-800">
                  Miesiąc anomalistyczny 27,55 d (Meeus rozdz. 50)
                </div>
                <div className="flex justify-between gap-2">
                  <span className="font-sans text-slate-400">Najbliższe Perygeum:</span>
                  <span className="text-cyan-300 font-semibold">
                    {fmtPl(nearestPerigee.distanceKm, 0)} km (π {fmtPl(nearestPerigee.parallaxArcSec / 60, 2)}&prime;)
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 text-right">
                  {fmtUtcShort(nearestPerigee.utcMs)}
                </div>
                <div className="flex justify-between gap-2 pt-1 border-t border-slate-800/70">
                  <span className="font-sans text-slate-400">Najbliższe Apogeum:</span>
                  <span className="text-indigo-300 font-semibold">
                    {fmtPl(nearestApogee.distanceKm, 0)} km (π {fmtPl(nearestApogee.parallaxArcSec / 60, 2)}&prime;)
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 text-right">
                  {fmtUtcShort(nearestApogee.utcMs)}
                </div>
              </div>

              {/* 5. Nawigator Postojów Księżyca i Bieguna Północnego (Stellarium 90°N) */}
              {onJumpToDate && (
                <div className="p-2.5 bg-slate-950 border border-slate-800 rounded-xl flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-amber-300">
                      Nawigator Postojów (2006–2034)
                    </span>
                    <button
                      type="button"
                      data-testid="lunar-set-north-pole-btn"
                      onClick={() =>
                        onJumpToDate(
                          new Date(effectiveDateMs),
                          90,
                          0,
                          'Biegun Północny (90°N)'
                        )
                      }
                      className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-[10px] font-semibold text-amber-200 cursor-pointer whitespace-nowrap"
                      title="Ustawia obserwatora na 90°N (jak na nagraniu Stellarium droga księżyca)"
                    >
                      Obserwator: 90°N
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {LUNAR_STANDSTILL_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`lunar-preset-${preset.id}`}
                        onClick={() => onJumpToDate(new Date(preset.isoUtc))}
                        className={`p-1.5 rounded-lg border text-left cursor-pointer transition-colors ${
                          preset.tone === 'major'
                            ? 'bg-emerald-950/40 hover:bg-emerald-900/50 border-emerald-500/35 text-emerald-100'
                            : preset.tone === 'minor'
                              ? 'bg-sky-950/40 hover:bg-sky-900/50 border-sky-500/35 text-sky-100'
                              : 'bg-amber-950/40 hover:bg-amber-900/50 border-amber-500/35 text-amber-100'
                        }`}
                      >
                        <div className="font-semibold text-[10.5px] leading-tight">
                          {preset.label}
                        </div>
                        <div className="text-[9.5px] text-slate-400 mt-0.5 leading-tight">
                          {preset.subLabel}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })()
      )}
    </div>
  );
};
