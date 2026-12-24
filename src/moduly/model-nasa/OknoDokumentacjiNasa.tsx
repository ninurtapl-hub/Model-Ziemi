import React, { useMemo } from 'react';
import { BookOpen, Layers, Moon, Sun, X } from 'lucide-react';
import {
  computeDeltaTLongitudinalShiftKm,
  getNasaRegionDescription,
  SuneclEclipseRecord,
} from '../../astronomia/silnikZacmienSlonca';
import { LunarEclipseRecord } from '../../astronomia/silnikZacmienKsiezyca';
import {
  EARTH_POLAR_RADIUS_KM,
  EARTH_RADIUS_KM,
  EclipsePatchComparisonReport,
  EphemerisSnapshot,
  computeEclipsePatchComparison,
} from '../../astronomia/efemerydy';

interface NasaDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedEclipse: SuneclEclipseRecord;
  selectedLunarEclipse?: LunarEclipseRecord;
  catalogKind?: 'SOLAR' | 'LUNAR';
  liveEphemeris: EphemerisSnapshot;
  patchReport?: EclipsePatchComparisonReport;
}

function formatDurationMinSec(sec: number): string {
  if (sec <= 0) return 'Brak fazy centralnej';
  const rounded = Math.round(sec);
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s (${sec.toFixed(1)} s)`;
}

function describeActiveModePl(snap: EphemerisSnapshot): string {
  const cfg = snap.physicsConfig;
  const isPure =
    cfg.ephemerisSource === 'DE440' &&
    cfg.deltaTMode === 'OBSERVED_IERS' &&
    cfg.earthShapeInLunarShadow === 'OBLATE_ELLIPSOID' &&
    cfg.earthShadowAtmoPatch === 'NONE_0KM' &&
    cfg.moonRadiusMode === 'PURE_LOLA_1737_151' &&
    !cfg.applyMoonComCofShift &&
    cfg.sunRadiusMode === 'PURE_IAU2015_695700';

  if (isPure) {
    return 'Czysta Geometria Trzech Brył (zero łat katalogowych)';
  }
  if (cfg.deltaTMode === 'ZERO_DELTA_T') {
    return 'Goły Równy Obrót Ziemi (bez tabeli poprawki zegarowej)';
  }
  if (
    cfg.moonRadiusMode === 'DUAL_CATALOG_K1_K2' &&
    cfg.sunRadiusMode === 'AUWERS_1891_695989'
  ) {
    return 'Tryb z Łatami Katalogu 2006 (podwójny Księżyc + Słońce Auwersa + kula 45° Danjona)';
  }
  if (
    cfg.sunRadiusMode === 'FLASH_SPECTRUM_696221' ||
    cfg.earthShadowAtmoPatch === 'HERALD_86_9KM'
  ) {
    return 'Tryb Współczesnych Łat Pomiarowych (+521 km Słońca + 86,9 km ściany mezosfery)';
  }
  return 'Własna kombinacja przełączników łat';
}

export const NasaDocumentModal: React.FC<NasaDocumentModalProps> = ({
  isOpen,
  onClose,
  selectedEclipse,
  selectedLunarEclipse,
  catalogKind = 'SOLAR',
  liveEphemeris,
  patchReport,
}) => {
  const report = useMemo(
    () => patchReport ?? computeEclipsePatchComparison(liveEphemeris.dateUTC),
    [patchReport, liveEphemeris.dateUTC]
  );

  if (!isOpen) return null;

  const isLunarView = catalogKind === 'LUNAR' && Boolean(selectedLunarEclipse);
  const regionDesc = isLunarView
    ? selectedLunarEclipse?.regionDescription
    : getNasaRegionDescription(selectedEclipse.id);
  const isAnnular = liveEphemeris.shadow.umbraRadiusKm < 0;

  const activeYear = isLunarView
    ? selectedLunarEclipse!.year
    : selectedEclipse.year;
  const hasArchival1987 = activeYear >= 1986 && activeYear <= 2035;
  const rp1987DeltaT = isLunarView
    ? report.rp1987DeltaTSec
    : selectedEclipse.deltaTNasa1986;
  const rp1987ErrorSec = rp1987DeltaT - report.measuredDeltaTSec;
  const refLat = isLunarView
    ? liveEphemeris.lunarShadow.subLunarLatDeg
    : selectedEclipse.latDeg ?? liveEphemeris.shadow.latDeg;
  const rp1987Shift = computeDeltaTLongitudinalShiftKm(rp1987ErrorSec, refLat);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="bg-[#0B0E17] border border-slate-700 w-full max-w-3xl max-h-[92vh] flex flex-col shadow-2xl rounded-xl overflow-hidden">
        <div className="h-12 px-4 border-b border-slate-800 flex items-center justify-between bg-[#07090E] shrink-0">
          <div className="flex items-center gap-3">
            <BookOpen className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-semibold tracking-wide text-slate-100">
              Zestawienie Pomiarowe: Czysta Geometria Trzech Brył kontra Łaty Katalogowe
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 bg-[#090D16]">
          <div className="space-y-1">
            <div className="text-xs font-mono text-emerald-400">
              Aktywny tryb sceny: {describeActiveModePl(liveEphemeris)}
            </div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              {isLunarView ? (
                <>
                  <Moon className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>
                    {selectedLunarEclipse!.formattedDate} — Zaćmienie Księżyca (
                    {selectedLunarEclipse!.typeLabel})
                  </span>
                </>
              ) : (
                <>
                  <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    {selectedEclipse.formattedDate} — Zaćmienie Słońca (
                    {selectedEclipse.typeLabel})
                  </span>
                </>
              )}
            </h3>
            {regionDesc && (
              <p className="text-xs text-slate-300">
                Obszar widoczności: <span className="text-amber-300">{regionDesc}</span>
              </p>
            )}
          </div>

          {/* 1. Czas, Obrót Ziemi i Niepewność Prognozy */}
          <div className="border border-slate-800 bg-[#07090E] rounded-lg p-3.5 space-y-2.5 text-xs font-mono tabular-nums">
            <div className="text-cyan-400 border-b border-slate-800 pb-1.5 font-bold">
              1. Obrót Ziemi, Poprawka Zegarowa ΔT i Przesunięcie Pasa na Globie
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Czas maksimum w katalogu:</span>
                <span className="text-cyan-300 font-semibold">
                  {isLunarView
                    ? selectedLunarEclipse!.formattedTimeUT
                    : selectedEclipse.formattedTimeUT}{' '}
                  UT
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Silnik położeń orbitalnych:</span>
                <span className="text-emerald-300 font-semibold">
                  {liveEphemeris.activeEphemerisEngine === 'DE440'
                    ? 'Wielomiany Czebyszewa serii 440 (1900–2100)'
                    : 'Szereg analityczny Browna (1954)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Rejestr pomiarowy obrotu Ziemi (do XI 2026):</span>
                <span className="text-emerald-400 font-semibold">
                  {report.measuredDeltaTSec.toFixed(2)} s
                  {report.isFutureDate ? ' (zamrożony ostatni pomiar bez zgadywanej paraboli)' : ''}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Parabola katalogu z 2006 roku:</span>
                <span className="text-slate-200 font-semibold text-right">
                  {report.cat2006DeltaTSec.toFixed(2)} s (różnica{' '}
                  {report.cat2006DeltaTErrorSec >= 0 ? '+' : ''}
                  {report.cat2006DeltaTErrorSec.toFixed(2)} s → przesunięcie{' '}
                  {Math.abs(report.cat2006EastWestShiftKm).toFixed(2)} km)
                </span>
              </div>
              {hasArchival1987 && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Archiwalna parabola z publikacji 1987:</span>
                  <span className="text-amber-300 font-semibold text-right">
                    {rp1987DeltaT.toFixed(1)} s (odchyłka{' '}
                    {rp1987ErrorSec >= 0 ? '+' : ''}
                    {rp1987ErrorSec.toFixed(1)} s → przesunięcie{' '}
                    {Math.abs(rp1987Shift.shiftEastWestKm).toFixed(2)} km)
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Przesunięcie przy braku tabeli zegara (0 s):</span>
                <span className="text-rose-300 font-semibold text-right">
                  {Math.abs(report.zeroDeltaTEastWestShiftKm).toFixed(1)} km wzdłuż równoleżnika
                </span>
              </div>
              {report.isFutureDate && (
                <div className="p-2 rounded bg-amber-950/30 border border-amber-500/40 text-amber-200 text-[11px] leading-relaxed">
                  Data wykracza poza ostatni pomiar obrotu Ziemi z listopada 2026 roku. Zgodnie z
                  modelem błądzenia losowego Hubera nieusuwalna niepewność obrotu Ziemi wynosi tutaj
                  ±{report.huber1SigmaSec.toFixed(1)} s (jeden odchyl standardowy: ±
                  {report.huber1SigmaKm.toFixed(1)} km; dwa odchyle: ±
                  {report.huber2SigmaKm.toFixed(1)} km przesunięcia pasa).
                </div>
              )}
            </div>
          </div>

          {/* 2. Bieżąca Geometria w Aktywnym Trybie Sceny */}
          <div className="border border-slate-800 bg-[#07090E] rounded-lg p-3.5 space-y-2.5 text-xs font-mono tabular-nums">
            <div className="text-cyan-400 border-b border-slate-800 pb-1.5 font-bold">
              2. Bieżące Parametry Brył i Stożka Cienia na Scenie
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Elipsoida Ziemi (równik / biegun):</span>
                <span className="text-slate-200">
                  {EARTH_RADIUS_KM.toFixed(4)} km / {EARTH_POLAR_RADIUS_KM.toFixed(4)} km
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Aktywny promień Słońca:</span>
                <span className="text-amber-300 font-semibold">
                  {liveEphemeris.activeSunRadiusKm.toFixed(2)} km
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Aktywny promień Księżyca (cień / półcień):</span>
                <span className="text-slate-100 font-semibold">
                  {liveEphemeris.activeMoonUmbraRadiusKm.toFixed(3)} km /{' '}
                  {liveEphemeris.activeMoonPenumbraRadiusKm.toFixed(3)} km
                </span>
              </div>

              {!isLunarView ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Odległość osi cienia od środka Ziemi (γ):</span>
                    <span className="text-white font-semibold">
                      {liveEphemeris.shadow.gammaEr.toFixed(4)} R⊕ (katalog:{' '}
                      {selectedEclipse.gamma.toFixed(4)} R⊕)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Współrzędne osi cienia (bieżące / katalog):</span>
                    <span className="text-cyan-300 font-semibold">
                      {Math.abs(liveEphemeris.shadow.latDeg).toFixed(2)}°
                      {liveEphemeris.shadow.latDeg >= 0 ? 'N' : 'S'},{' '}
                      {Math.abs(liveEphemeris.shadow.lonDeg).toFixed(2)}°
                      {liveEphemeris.shadow.lonDeg >= 0 ? 'E' : 'W'} (kat.{' '}
                      {selectedEclipse.latFormatted}, {selectedEclipse.lonFormatted})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">
                      {isAnnular
                        ? 'Szerokość pasa obrączkowego:'
                        : 'Szerokość pasa cienia całkowitego:'}
                    </span>
                    <span className="text-amber-300 font-semibold">
                      {liveEphemeris.shadow.pathWidthKm > 0
                        ? `${liveEphemeris.shadow.pathWidthKm} km`
                        : 'Brak pasa centralnego'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Czas trwania fazy centralnej:</span>
                    <span className="text-amber-200 font-semibold">
                      {formatDurationMinSec(liveEphemeris.shadow.centralDurationSec)}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Węzeł orbity Księżyca (Saros {selectedLunarEclipse!.saros}):</span>
                    <span className="text-emerald-300 font-semibold">
                      {selectedLunarEclipse!.activeNode === 'ASCENDING'
                        ? '☊ Węzeł Wstępujący (Saros parzysty)'
                        : '☋ Węzeł Zstępujący (Saros nieparzysty)'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Odległość środka Księżyca od osi cienia Ziemi (γ):</span>
                    <span className="text-white font-semibold">
                      {liveEphemeris.lunarShadow.gammaEr.toFixed(4)} R⊕ (katalog:{' '}
                      {selectedLunarEclipse!.gamma.toFixed(4)} R⊕)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Promień cienia Ziemi na orbicie Księżyca (równik / biegun):</span>
                    <span className="text-rose-300 font-semibold">
                      {(liveEphemeris.lunarShadow.earthUmbraEqRadiusEr * EARTH_RADIUS_KM).toFixed(1)}{' '}
                      km /{' '}
                      {(liveEphemeris.lunarShadow.earthUmbraPolRadiusEr * EARTH_RADIUS_KM).toFixed(1)}{' '}
                      km
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Magnituda cienia całkowitego / półcieniowa:</span>
                    <span className="text-rose-200 font-semibold">
                      {liveEphemeris.lunarShadow.umbralMagnitude.toFixed(4)} /{' '}
                      {liveEphemeris.lunarShadow.penumbralMagnitude.toFixed(4)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 3. Rachunek Różnicowy Łat (Czysta Geometria vs Łaty) */}
          <div className="border border-amber-500/35 bg-[#07090E] rounded-lg p-3.5 space-y-2.5 text-xs font-mono tabular-nums">
            <div className="text-amber-300 border-b border-slate-800 pb-1.5 font-bold flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>
                3. Ile Kilometrów i Sekund Zmieniają Sztuczne Łaty w Tym Momencie
              </span>
            </div>

            {!isLunarView ? (
              <ul className="space-y-2 text-[11px]">
                <li className="p-2 rounded bg-emerald-950/20 border border-emerald-500/30">
                  <div className="text-emerald-300 font-bold">
                    Wariant A — Czysta Geometria Trzech Brył (Słońce 695 700 km · Księżyc 1737,151 km):
                  </div>
                  <div className="text-slate-200 mt-0.5">
                    Szerokość pasa: <span className="font-bold">{report.pureSolar.pathWidthKm} km</span>{' '}
                    · Czas centralny:{' '}
                    <span className="font-bold">
                      {formatDurationMinSec(report.pureSolar.centralDurationSec)}
                    </span>{' '}
                    · Magnituda: {report.pureSolar.eclipseMagnitude.toFixed(4)}
                  </div>
                </li>
                <li className="p-2 rounded bg-slate-900/90 border border-slate-800">
                  <div className="text-sky-300 font-bold">
                    Wariant B — Łaty Katalogu 2006 (Słońce Auwersa +289,25 km · podwójny Księżyc k1/k2):
                  </div>
                  <div className="text-slate-200 mt-0.5">
                    Szerokość pasa:{' '}
                    <span className="font-bold">{report.catalog2006Solar.pathWidthKm} km</span> (różnica{' '}
                    <span className="text-amber-300 font-bold">
                      {report.solarWidthDiffCatalogVsPureKm >= 0 ? '+' : ''}
                      {report.solarWidthDiffCatalogVsPureKm} km
                    </span>
                    ) · Czas centralny:{' '}
                    <span className="font-bold">
                      {formatDurationMinSec(report.catalog2006Solar.centralDurationSec)}
                    </span>{' '}
                    ({report.solarDurDiffCatalogVsPureSec >= 0 ? '+' : ''}
                    {report.solarDurDiffCatalogVsPureSec.toFixed(1)} s)
                  </div>
                </li>
                <li className="p-2 rounded bg-slate-900/90 border border-slate-800">
                  <div className="text-amber-300 font-bold">
                    Wariant C — Współczesne Łaty Pomiarowe (Słońce widma błyskowego +521 km · przesunięcie figury Księżyca 1,935 km):
                  </div>
                  <div className="text-slate-200 mt-0.5">
                    Szerokość pasa:{' '}
                    <span className="font-bold">{report.modernFlashSolar.pathWidthKm} km</span> (różnica{' '}
                    <span className="text-rose-300 font-bold">
                      {report.solarWidthDiffFlashVsPureKm >= 0 ? '+' : ''}
                      {report.solarWidthDiffFlashVsPureKm} km
                    </span>
                    ) · Czas centralny:{' '}
                    <span className="font-bold">
                      {formatDurationMinSec(report.modernFlashSolar.centralDurationSec)}
                    </span>{' '}
                    ({report.solarDurDiffFlashVsPureSec >= 0 ? '+' : ''}
                    {report.solarDurDiffFlashVsPureSec.toFixed(1)} s)
                  </div>
                </li>
              </ul>
            ) : (
              <ul className="space-y-2 text-[11px]">
                <li className="p-2 rounded bg-emerald-950/20 border border-emerald-500/30">
                  <div className="text-emerald-300 font-bold">
                    Wariant A — Czysta Elipsoida Ziemi (warstwa 0 km · spłaszczenie rzeczywiste):
                  </div>
                  <div className="text-slate-200 mt-0.5">
                    Promień cienia w kierunku Księżyca:{' '}
                    <span className="font-bold">
                      {report.pureLunar.earthUmbraRadiusAtMoonKm.toFixed(1)} km
                    </span>{' '}
                    · Magnituda cienia: {report.pureLunar.umbralMagnitude.toFixed(4)} · Pełna faza
                    całkowita:{' '}
                    <span className="font-bold">
                      {(report.pureLunar.semiDurationTotalMin * 2).toFixed(1)} min
                    </span>
                  </div>
                </li>
                <li className="p-2 rounded bg-slate-900/90 border border-slate-800">
                  <div className="text-sky-300 font-bold">
                    Wariant B — Katalogowa Łata Kuli 45° i Reguły Danjona 1/85 (~75 km narzutu):
                  </div>
                  <div className="text-slate-200 mt-0.5">
                    Promień cienia:{' '}
                    <span className="font-bold">
                      {report.danjonCatalogLunar.earthUmbraRadiusAtMoonKm.toFixed(1)} km
                    </span>{' '}
                    · Magnituda: {report.danjonCatalogLunar.umbralMagnitude.toFixed(4)} · Pełna faza
                    całkowita:{' '}
                    <span className="font-bold">
                      {(report.danjonCatalogLunar.semiDurationTotalMin * 2).toFixed(1)} min
                    </span>
                  </div>
                </li>
                <li className="p-2 rounded bg-slate-900/90 border border-slate-800">
                  <div className="text-purple-300 font-bold">
                    Wariant C — Dawna Łata Chauveneta 1/50 (mnożnik stożka 1,02 — nadmiar półcienia ~93 s):
                  </div>
                  <div className="text-slate-200 mt-0.5">
                    Promień cienia:{' '}
                    <span className="font-bold">
                      {report.chauvenetLunar.earthUmbraRadiusAtMoonKm.toFixed(1)} km
                    </span>{' '}
                    · Promień półcienia:{' '}
                    {report.chauvenetLunar.earthPenumbraRadiusAtMoonKm.toFixed(1)} km · Magnituda:{' '}
                    {report.chauvenetLunar.umbralMagnitude.toFixed(4)}
                  </div>
                </li>
                <li className="p-2 rounded bg-slate-900/90 border border-slate-800">
                  <div className="text-rose-300 font-bold">
                    Wariant D — Ściana Mezosferyczna Heralda i Sinnotta (+86,9 km do elipsoidy):
                  </div>
                  <div className="text-slate-200 mt-0.5">
                    Promień cienia:{' '}
                    <span className="font-bold">
                      {report.heraldMesosphereLunar.earthUmbraRadiusAtMoonKm.toFixed(1)} km
                    </span>{' '}
                    (powiększenie o{' '}
                    <span className="text-rose-300 font-bold">
                      +{report.lunarUmbraDiffHeraldVsPureKm.toFixed(1)} km
                    </span>{' '}
                    względem gołej bryły Ziemi) · Zmiana czasu fazy całkowitej:{' '}
                    <span className="text-amber-300 font-bold">
                      {report.lunarTotalDurDiffHeraldVsPureSec >= 0 ? '+' : ''}
                      {report.lunarTotalDurDiffHeraldVsPureSec} s
                    </span>{' '}
                    względem czystej bryły ({report.lunarTotalDurDiffHeraldVsDanjonSec >= 0 ? '+' : ''}
                    {report.lunarTotalDurDiffHeraldVsDanjonSec} s względem katalogu Danjona)
                  </div>
                </li>
              </ul>
            )}
          </div>

          {/* 4. Odległości i niedomknięcie orbity */}
          <div className="border border-slate-800 bg-[#07090E] rounded-lg p-3.5 space-y-2 text-xs font-mono tabular-nums">
            <div className="text-emerald-400 border-b border-slate-800 pb-1.5 font-bold">
              4. Odległości i Niedomknięcie Toru Księżyca w Przestrzeni
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">Odległość Ziemia–Księżyc:</span>
                <span className="text-slate-100 font-bold">
                  {Math.round(liveEphemeris.moonDistanceKm).toLocaleString('pl-PL')} km
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Odległość Ziemia–Słońce:</span>
                <span className="text-amber-300 font-bold">
                  {Math.round(liveEphemeris.sunDistanceKm).toLocaleString('pl-PL')} km
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Niedomknięcie 1 obiegu gwiazdowego Księżyca (27,32 d):</span>
                <span className="text-amber-300 font-bold">
                  {Math.round(liveEphemeris.moonOpenOrbitGapKm).toLocaleString('pl-PL')} km
                </span>
              </div>
              {report.de440VsBrownMoonDiffKm > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-400">
                    Rozbieżność pozycji Księżyca (wielomiany 440 kontra szereg Browna 1954):
                  </span>
                  <span className="text-cyan-300 font-bold">
                    {report.de440VsBrownMoonDiffKm.toFixed(2)} km
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
