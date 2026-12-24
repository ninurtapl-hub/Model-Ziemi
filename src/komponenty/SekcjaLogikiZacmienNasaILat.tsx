import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CircleDot,
  Compass,
  Flame,
  Layers,
  Moon,
  Search,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import * as Astronomy from 'astronomy-engine';
import {
  EARTH_RADIUS_KM,
  MEAN_MOON_DIST_KM,
  MOON_COM_COF_OFFSET_KM,
  MOON_LOLA_COM_RADIUS_KM,
  MOON_RADIUS_KM,
  MOON_SECAT5_PEN_RADIUS_KM,
  MOON_VALLEY_RADIUS_KM,
  SUN_AUWERS_1891_RADIUS_KM,
  SUN_FLASH_SPECTRUM_RADIUS_KM,
  SUN_PHOTOSPHERE_IAU2015_KM,
  SUN_RADIUS_KM,
  computeEclipsePatchComparison,
  computeEphemerisSnapshot,
  getFixedEarthOrbitPosKm,
} from '../astronomia/efemerydy';
import {
  ensureDe440KernelLoaded,
  isDe440KernelReady,
  subscribeDe440Kernel,
} from '../astronomia/jadroDe440';
import { SchematyAtmosferyIZacmien } from './SchematyAtmosferyIZacmien';

type PresetSpan = 'MOON_ORBIT' | 'SYNODIC_MONTH' | 'EARTH_YEAR' | 'CUSTOM';

interface PythagoreanPiStep {
  step: number;
  sides: number;
  chordLen: number;
  apothem: number;
  lowerBoundPi: number;
  upperBoundPi: number;
  gapWidth: number;
}

/**
 * Wylicza ciąg dolnych i górnych ograniczeń stosunku obwodu koła do średnicy
 * wyłącznie za pomocą twierdzenia Pitagorasa (same pierwiastki kwadratowe,
 * zero odwołań do gotowej stałej Math.PI i zero funkcji trygonometrycznych).
 * Punkt wyjścia: sześciokąt foremny wpisany w koło jednostkowe (bok = 1).
 */
function computePurePythagoreanPiTable(maxDoublings = 24): PythagoreanPiStep[] {
  const rows: PythagoreanPiStep[] = [];
  let sides = 6;
  let sSq = 1.0;

  for (let step = 0; step <= maxDoublings; step++) {
    const chordLen = Math.sqrt(sSq);
    const apothem = Math.sqrt(Math.max(0.0, 1.0 - 0.25 * sSq));
    const tangentSide = chordLen / Math.max(1e-15, apothem);
    const lowerBoundPi = 0.5 * sides * chordLen;
    const upperBoundPi = 0.5 * sides * tangentSide;

    rows.push({
      step,
      sides,
      chordLen,
      apothem,
      lowerBoundPi,
      upperBoundPi,
      gapWidth: upperBoundPi - lowerBoundPi,
    });

    sSq = sSq / (2.0 + Math.sqrt(Math.max(0.0, 4.0 - sSq)));
    sides *= 2;
  }

  return rows;
}

/**
 * Buduje wierzchołki wielokąta foremnego wpisanego w koło jednostkowe
 * wyłącznie przez geometryczne połowienie cięciw (bez sin, cos i bez Math.PI).
 */
function buildUnitPolygonVerticesPure(doublings: number): Array<[number, number]> {
  const halfSqrt3 = 0.5 * Math.sqrt(3.0);
  let pts: Array<[number, number]> = [
    [0.0, 1.0],
    [halfSqrt3, 0.5],
    [halfSqrt3, -0.5],
    [0.0, -1.0],
    [-halfSqrt3, -0.5],
    [-halfSqrt3, 0.5],
  ];

  const safeSteps = Math.max(0, Math.min(6, doublings));
  for (let s = 0; s < safeSteps; s++) {
    const next: Array<[number, number]> = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      next.push(a);
      const mx = a[0] + b[0];
      const my = a[1] + b[1];
      const len = Math.hypot(mx, my) || 1.0;
      next.push([mx / len, my / len]);
    }
    pts = next;
  }

  return pts;
}

function toDateInputStr(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

const PHI_GOLDEN = 0.5 * (1.0 + Math.sqrt(5.0));
const SQRT_PHI = Math.sqrt(PHI_GOLDEN);
const PI_GOLDEN_4_OVER_SQRT_PHI = 4.0 / SQRT_PHI;
const PI_TEST_3144 = 3.144;

export interface NasaEclipsePureAndPatchesLogicSectionProps {
  onOpenLightOptics?: () => void;
  onOpenLunar200Years?: () => void;
}

export const NasaEclipsePureAndPatchesLogicSection: React.FC<
  NasaEclipsePureAndPatchesLogicSectionProps
> = ({ onOpenLightOptics, onOpenLunar200Years }) => {
  // Ładowanie wielomianów Czebyszewa serii 440 również przy bezpośrednim otwarciu działu Logika
  const [de440Tick, setDe440Tick] = useState<number>(() => (isDe440KernelReady() ? 1 : 0));

  useEffect(() => {
    const unsub = subscribeDe440Kernel(() => {
      setDe440Tick((t) => t + 1);
    });
    void ensureDe440KernelLoaded();
    return unsub;
  }, []);

  // Stan Laboratorium Liczby Pi i Spirali Przestrzennej
  const [piStepIdx, setPiStepIdx] = useState<number>(4);
  const [showKeplerSquareOverlay, setShowKeplerSquareOverlay] = useState<boolean>(true);
  const [helixPreset, setHelixPreset] = useState<
    'FLAT_0' | 'SPIRAL_3144' | 'GOLDEN_SPIRAL' | 'SUN_GALACTIC_220' | 'SUN_CMB_370'
  >('GOLDEN_SPIRAL');

  // Stan Kalkulatora Pięciu Łat oraz Przedziału Dat (Od – Do)
  const [refDateStr, setRefDateStr] = useState<string>('2026-08-12');
  const [refTimeUtcStr, setRefTimeUtcStr] = useState<string>('17:46');
  const [preset, setPreset] = useState<PresetSpan>('EARTH_YEAR');
  const [customStartStr, setCustomStartStr] = useState<string>('2026-01-01');
  const [customEndStr, setCustomEndStr] = useState<string>('2027-01-01');

  const referenceDate = useMemo(() => {
    const parsed = Date.parse(`${refDateStr}T${refTimeUtcStr || '12:00'}:00Z`);
    return Number.isNaN(parsed) ? new Date('2026-08-12T17:46:00Z') : new Date(parsed);
  }, [refDateStr, refTimeUtcStr]);

  const piTable = useMemo(() => computePurePythagoreanPiTable(24), []);
  const activePiStep = piTable[Math.max(0, Math.min(piTable.length - 1, piStepIdx))];
  const convergedPi = piTable[piTable.length - 1].lowerBoundPi;

  const circleVertices = useMemo(
    () => buildUnitPolygonVerticesPure(Math.min(6, piStepIdx)),
    [piStepIdx]
  );

  const { startDate, endDate, spanDays } = useMemo(() => {
    if (preset === 'MOON_ORBIT') {
      const s = new Date(referenceDate.getTime());
      const e = new Date(referenceDate.getTime() + 27.321661 * 86400000);
      return { startDate: s, endDate: e, spanDays: 27.321661 };
    }
    if (preset === 'SYNODIC_MONTH') {
      const s = new Date(referenceDate.getTime());
      const e = new Date(referenceDate.getTime() + 29.530589 * 86400000);
      return { startDate: s, endDate: e, spanDays: 29.530589 };
    }
    if (preset === 'EARTH_YEAR') {
      const s = new Date(referenceDate.getTime());
      const e = new Date(referenceDate.getTime() + 365.256363 * 86400000);
      return { startDate: s, endDate: e, spanDays: 365.256363 };
    }
    const parsedS = Date.parse(`${customStartStr}T00:00:00Z`);
    const parsedE = Date.parse(`${customEndStr}T00:00:00Z`);
    const sMs = Number.isNaN(parsedS) ? referenceDate.getTime() : parsedS;
    const eMs = Number.isNaN(parsedE) || parsedE <= sMs ? sMs + 30 * 86400000 : parsedE;
    return {
      startDate: new Date(sMs),
      endDate: new Date(eMs),
      spanDays: (eMs - sMs) / 86400000,
    };
  }, [preset, referenceDate, customStartStr, customEndStr]);

  const livePatchAudit = useMemo(
    () => computeEclipsePatchComparison(referenceDate),
    [referenceDate, de440Tick]
  );

  const spanAudit = useMemo(() => {
    const sampleCount = 96;
    const startMs = startDate.getTime();
    const endMs = endDate.getTime();
    const stepMs = (endMs - startMs) / sampleCount;

    let minEarthOrbitErrorKm = Infinity;
    let maxEarthOrbitErrorKm = -Infinity;
    let sumEarthOrbitErrorKm = 0;

    let minEarthVerticalKm = Infinity;
    let maxEarthVerticalKm = -Infinity;

    let minMoonEllipseErrorKm = Infinity;
    let maxMoonEllipseErrorKm = -Infinity;
    let sumMoonEllipseErrorKm = 0;

    let minMoonDistKm = Infinity;
    let maxMoonDistKm = -Infinity;

    let minShadowConeLenKm = Infinity;
    let maxShadowConeLenKm = -Infinity;

    let minShadowShortfallKm = Infinity;
    let maxShadowShortfallKm = -Infinity;
    let shortfallSamplesCount = 0;

    const meanEcc = 0.054900489;
    const fixedSemiLatusKm = MEAN_MOON_DIST_KM * (1 - meanEcc * meanEcc);

    for (let i = 0; i <= sampleCount; i++) {
      const tMs = startMs + i * stepMs;
      const d = new Date(tMs);
      const snap = computeEphemerisSnapshot(d, undefined, undefined, undefined, false);

      const lambdaEarthRad = (snap.earthHelioLonDeg * convergedPi) / 180.0;
      const fixedEarthKm = getFixedEarthOrbitPosKm(lambdaEarthRad);
      const earthErrKm = snap.earthHelioKm.distanceTo(fixedEarthKm);
      if (earthErrKm < minEarthOrbitErrorKm) minEarthOrbitErrorKm = earthErrKm;
      if (earthErrKm > maxEarthOrbitErrorKm) maxEarthOrbitErrorKm = earthErrKm;
      sumEarthOrbitErrorKm += earthErrKm;

      const astroTime = Astronomy.MakeTime(d);
      const sunEcl = Astronomy.SunPosition(astroTime);
      const earthLatRad = (-sunEcl.elat * convergedPi) / 180.0;
      const vertKm = Math.sin(earthLatRad) * snap.sunDistanceKm;
      if (vertKm < minEarthVerticalKm) minEarthVerticalKm = vertKm;
      if (vertKm > maxEarthVerticalKm) maxEarthVerticalKm = vertKm;

      const moonDirUnit = snap.moonGeoEqKm.clone().normalize();
      const cosToApogee = Math.max(-1, Math.min(1, moonDirUnit.dot(snap.meanLilithDirEq)));
      const pureKeplerMoonDistKm = fixedSemiLatusKm / (1 - meanEcc * cosToApogee);
      const moonRadialErrKm = snap.moonDistanceKm - pureKeplerMoonDistKm;

      if (moonRadialErrKm < minMoonEllipseErrorKm) minMoonEllipseErrorKm = moonRadialErrKm;
      if (moonRadialErrKm > maxMoonEllipseErrorKm) maxMoonEllipseErrorKm = moonRadialErrKm;
      sumMoonEllipseErrorKm += Math.abs(moonRadialErrKm);

      if (snap.moonDistanceKm < minMoonDistKm) minMoonDistKm = snap.moonDistanceKm;
      if (snap.moonDistanceKm > maxMoonDistKm) maxMoonDistKm = snap.moonDistanceKm;

      const dSmKm = snap.moonGeoEqKm.distanceTo(snap.sunGeoEqKm);
      const sinF2 = (SUN_RADIUS_KM - MOON_RADIUS_KM) / Math.max(1.0, dSmKm);
      const coneLenKm = MOON_RADIUS_KM / Math.max(1e-9, sinF2);
      if (coneLenKm < minShadowConeLenKm) minShadowConeLenKm = coneLenKm;
      if (coneLenKm > maxShadowConeLenKm) maxShadowConeLenKm = coneLenKm;

      const surfaceDistFromMoonKm = snap.moonDistanceKm - EARTH_RADIUS_KM;
      const shortfallKm = surfaceDistFromMoonKm - coneLenKm;
      if (shortfallKm < minShadowShortfallKm) minShadowShortfallKm = shortfallKm;
      if (shortfallKm > maxShadowShortfallKm) maxShadowShortfallKm = shortfallKm;
      if (shortfallKm > 0) {
        shortfallSamplesCount++;
      }
    }

    const snapStart = computeEphemerisSnapshot(startDate, undefined, undefined, undefined, false);
    const snapAfterMoonOrbit = computeEphemerisSnapshot(
      new Date(startMs + 27.321661 * 86400000),
      undefined,
      undefined,
      undefined,
      false
    );
    const snapAfterEarthYear = computeEphemerisSnapshot(
      new Date(startMs + 365.256363 * 86400000),
      undefined,
      undefined,
      undefined,
      false
    );

    const moonLoopGapKm = snapStart.moonGeoEqKm.distanceTo(snapAfterMoonOrbit.moonGeoEqKm);
    const earthLoopGapKm = snapStart.earthHelioKm.distanceTo(snapAfterEarthYear.earthHelioKm);
    const sunTravelIgnoredKm = spanDays * 86400 * 220;

    return {
      minEarthOrbitErrorKm: Math.round(minEarthOrbitErrorKm),
      maxEarthOrbitErrorKm: Math.round(maxEarthOrbitErrorKm),
      avgEarthOrbitErrorKm: Math.round(sumEarthOrbitErrorKm / (sampleCount + 1)),
      minEarthVerticalKm: Math.round(minEarthVerticalKm),
      maxEarthVerticalKm: Math.round(maxEarthVerticalKm),
      earthLoopGapKm: Math.round(earthLoopGapKm),

      minMoonEllipseErrorKm: Math.round(minMoonEllipseErrorKm),
      maxMoonEllipseErrorKm: Math.round(maxMoonEllipseErrorKm),
      avgMoonEllipseErrorKm: Math.round(sumMoonEllipseErrorKm / (sampleCount + 1)),
      minMoonDistKm: Math.round(minMoonDistKm),
      maxMoonDistKm: Math.round(maxMoonDistKm),
      moonLoopGapKm: Math.round(moonLoopGapKm),

      minShadowConeLenKm: Math.round(minShadowConeLenKm),
      maxShadowConeLenKm: Math.round(maxShadowConeLenKm),
      minShadowShortfallKm: Math.round(minShadowShortfallKm),
      maxShadowShortfallKm: Math.round(maxShadowShortfallKm),
      shortfallPercent: Math.round((shortfallSamplesCount / (sampleCount + 1)) * 100),
      sunTravelIgnoredKm: Math.round(sunTravelIgnoredKm),
    };
  }, [startDate, endDate, spanDays, convergedPi, de440Tick]);

  // Geometria Schematu 1 (Wielkie Koło 420 × 420)
  const cx = 210;
  const cy = 210;
  const R = 144;

  const inscribedPointsSvg = circleVertices
    .map(([ux, uy]) => `${(cx + ux * R).toFixed(2)},${(cy - uy * R).toFixed(2)}`)
    .join(' ');

  const circumscribedPointsSvg = circleVertices
    .map((u, idx) => {
      const v = circleVertices[(idx + 1) % circleVertices.length];
      const denom = Math.max(0.25, 1.0 + u[0] * v[0] + u[1] * v[1]);
      const tx = (u[0] + v[0]) / denom;
      const ty = (u[1] + v[1]) / denom;
      return `${(cx + tx * R).toFixed(2)},${(cy - ty * R).toFixed(2)}`;
    })
    .join(' ');

  const keplerBasePx = R / PHI_GOLDEN;
  const keplerHeightPx = R / SQRT_PHI;
  const goldenSquareHalfSidePx = R / SQRT_PHI;

  // Geometria Schematu 2 (Lupa Krawędziowa)
  const loupeMinVal = Math.min(3.136, activePiStep.lowerBoundPi - 0.0015);
  const loupeMaxVal = Math.max(3.148, Math.min(3.48, activePiStep.upperBoundPi + 0.0018));
  const mapValToLoupeY = (val: number): number => {
    const t = (val - loupeMinVal) / Math.max(1e-9, loupeMaxVal - loupeMinVal);
    return 365 - Math.max(0, Math.min(1, t)) * 300;
  };

  const yLower = mapValToLoupeY(activePiStep.lowerBoundPi);
  const yTrueCircle = mapValToLoupeY(convergedPi);
  const yUpper = mapValToLoupeY(activePiStep.upperBoundPi);
  const y3144 = mapValToLoupeY(PI_TEST_3144);
  const yGoldenPi = mapValToLoupeY(PI_GOLDEN_4_OVER_SQRT_PHI);
  const isGoldenExcludedByOuterPolygon = activePiStep.upperBoundPi < PI_TEST_3144;

  // Obliczenia dla Schematu 3 (Spirala Przestrzenna i Ucieczka Słońca)
  const earthOrbitalSpeedKmS = 29.7847;
  const vRatioHelix =
    helixPreset === 'FLAT_0'
      ? 0.0
      : helixPreset === 'SPIRAL_3144'
      ? Math.sqrt((PI_TEST_3144 / convergedPi) ** 2 - 1.0)
      : helixPreset === 'GOLDEN_SPIRAL'
      ? Math.sqrt((PI_GOLDEN_4_OVER_SQRT_PHI / convergedPi) ** 2 - 1.0)
      : helixPreset === 'SUN_GALACTIC_220'
      ? 220.0 / earthOrbitalSpeedKmS
      : 369.82 / earthOrbitalSpeedKmS;

  const effectiveHelixPi = convergedPi * Math.sqrt(1.0 + vRatioHelix * vRatioHelix);
  const pitchOverRadius = 2.0 * convergedPi * vRatioHelix;
  const helixClimbDeg = (Math.atan(vRatioHelix) * 180.0) / convergedPi;
  const sunSpeedKmS = vRatioHelix * earthOrbitalSpeedKmS;
  const sunFleeDuringLight499sKm = sunSpeedKmS * 499.005;
  const systemFleeDuringMoonShadow128sKm = sunSpeedKmS * 1.2822;

  const helixDisplayPitchPx =
    helixPreset === 'FLAT_0'
      ? 0
      : helixPreset === 'SPIRAL_3144'
      ? 54
      : helixPreset === 'GOLDEN_SPIRAL'
      ? 64
      : helixPreset === 'SUN_GALACTIC_220'
      ? 185
      : 215;

  const flatRing3dPts: string[] = [];
  const spiralHelix3dPts: string[] = [];
  const baseStartY = 305;
  const rx3d = 128;
  const ry3d = 46;
  const steps3d = 96;
  for (let i = 0; i <= steps3d; i++) {
    const frac = i / steps3d;
    const ang = frac * 2.0 * convergedPi;
    const px = 210 + rx3d * Math.cos(ang);
    const pyFlat = baseStartY + ry3d * Math.sin(ang);
    const pyHelix = pyFlat - frac * helixDisplayPitchPx;
    flatRing3dPts.push(`${px.toFixed(1)},${pyFlat.toFixed(1)}`);
    spiralHelix3dPts.push(`${px.toFixed(1)},${pyHelix.toFixed(1)}`);
  }

  return (
    <div className="flex flex-col gap-5 text-slate-200">
      {/* Nagłówek sekcji */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border border-emerald-500/40 shadow-xl space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-emerald-300 text-xs font-bold uppercase tracking-wider">
            <Layers className="w-4 h-4 shrink-0" />
            <span>Dokumentacja, Sprzeczności Logiczne i Laboratorium Modułu Zaćmień (1900–2100)</span>
          </div>
          <span
            className={`px-2 py-0.5 rounded-md text-[10px] font-mono border ${
              de440Tick > 0
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-950/60 border-amber-500/40 text-amber-300'
            }`}
          >
            {de440Tick > 0 ? 'Tablice serii 440 aktywne' : 'Wczytywanie tablic serii 440...'}
          </span>
        </div>
        <h2 className="text-lg sm:text-xl font-bold text-white leading-snug">
          Czysta Geometria Trzech Brył, Seria Pięciu Łat, Sprzeczności Logiczne oraz Schematy Liczby Pi i Spirali
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Kompletny rejestr w jednym miejscu: opis zmian w przestrzennym module zaćmień, źródła danych pomiarowych,
          wykaz pięciu sztucznych łat stosowanych w oficjalnych katalogach, pełna statystyka dziewięciuset dziewięciu
          zaćmień z lat 1901–2100, analiza sprzeczności logicznych modelu konsensusu (w tym elastycznej maty
          zakrzywionej czasoprzestrzeni kontra Słońca przyspawanego nieruchomo w punkcie zerowym), a także interaktywne
          laboratorium liczby Pi, spirali przestrzennej oraz pomiaru niedomknięcia orbit i stożka cienia.
        </p>
        {onOpenLunar200Years && (
          <div className="pt-1">
            <button
              type="button"
              onClick={onOpenLunar200Years}
              className="px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/60 text-indigo-200 text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Moon className="w-3.5 h-3.5 text-rose-300" />
              <span>
                Otwórz rozszerzony audyt: Zaćmienia Księżyca (200 lat), Lód Mezosfery, Magnetosfera i Droga Księżyca →
              </span>
            </button>
          </div>
        )}
      </div>

      {/* ZESTAW PIĘCIU INTERAKTYWNYCH SCHEMATÓW: WARSTWY ATMOSFERY, 4 TYPY ZAĆMIEŃ SŁOŃCA, PUSTA TULEJA REFRAKCJI, 3 TYPY ZAĆMIEŃ KSIĘŻYCA I ORBITA 1:1 */}
      <SchematyAtmosferyIZacmien />

      {/* CZĘŚĆ I: CO ZOSTAŁO WPROWADZONE I NAPRAWIONE */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-sky-500/35 space-y-3.5">
        <div className="flex items-center gap-2 text-sky-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2">
          <Compass className="w-4 h-4 shrink-0" />
          <span>1. Co Zostało Wprowadzone i Naprawione w Module Zaćmień</span>
        </div>

        <ul className="space-y-2.5 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <li className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <strong className="text-sky-200">
              Dwustuletnie tablice wielomianów Czebyszewa serii 440 zamiast szeregu z 1954 roku:
            </strong>{' '}
            W miejsce dawnego, przybliżonego silnika analitycznego opartego na teorii Księżyca Browna
            z 1954 roku (dającego rozrzut osi cienia rzędu kilku kilometrów) podpięto bezpośredni czytnik
            dwustuletnich współczynników wielomianów Czebyszewa serii 440 na lata 1900–2100 dla Słońca,
            wspólnego środka masy układu Ziemia–Księżyc, Księżyca, Merkurego i Wenus. Obliczenia uwzględniają
            zarówno poprawkę relatywistycznej skali czasu dynamicznego, jak i dwukrokowe opóźnienie biegu
            światła od Słońca i Księżyca, a prędkości brył wyliczane są ze ścisłej pochodnej wielomianów
            zamiast różnic skończonych.
          </li>

          <li className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <strong className="text-sky-200">
              Pełny rejestr 794 rzeczywistych pomiarów obrotu Ziemi bez zgadywanej paraboli:
            </strong>{' '}
            Dawne przybliżenie odcinkowe co dziesięć lat zastąpiono gęstym rejestrem siedmiuset
            dziewięćdziesięciu czterech bezpośrednich pomiarów różnicy między czasem dynamicznym a fizycznym
            obrotem Ziemi od połowy 1899 roku do szesnastego listopada 2026 roku (ostatni pomiar wynosi
            69,2546 sekundy). Po listopadzie 2026 roku czysta geometria nie dopisuje żadnej zmyślonej paraboli,
            lecz zatrzymuje ostatni zmierzony stan obrotu i jawnie wyświetla w sekundach oraz kilometrach
            rosnące pasmo losowej niepewności obrotu Ziemi według modelu Hubera.
          </li>

          <li className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <strong className="text-sky-200">
              Kąt obrotu globusa wyliczany wprost z fizycznego czasu obrotu Ziemi:
            </strong>{' '}
            Usunięto podawanie administracyjnego czasu cywilnego do wzoru na kąt gwiazdowy południka
            zerowego. Kąt obrotu Ziemi jest teraz wyznaczany bezpośrednio z fizycznego czasu obrotu Ziemi,
            dzięki czemu położenie kontynentów pod stożkiem cienia jest całkowicie odporne na planowane od
            maja 2027 roku zniesienie sekund przestępnych oraz rozszerzenie dopuszczalnego rozjazdu czasu
            cywilnego.
          </li>

          <li className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <strong className="text-sky-200">
              Jedna spójna spłaszczona elipsoida Ziemi dla obu rodzajów zaćmień:
            </strong>{' '}
            Zlikwidowano dotychczasową sprzeczność, w której Ziemia podczas zaćmienia Słońca była spłaszczoną
            elipsoidą, a kilkanaście dni później podczas zaćmienia Księżyca zamieniała się w idealną kulę
            powiększoną o sztuczny mnożnik. Ta sama elipsoida o promieniu równikowym 6378,1366 km i biegunowym
            6356,7519 km (bez żadnej dopisanej ściany atmosferycznej, warstwa równa zero kilometrów) służy
            teraz zarówno do przecięcia z osią cienia Księżyca, jak i do rzucania na tarczę Księżyca
            autentycznie spłaszczonego, sezonowo nachylonego cienia eliptycznego (spłaszczenie cienia na
            orbicie Księżyca rzędu jednej dwieście czternastej).
          </li>

          <li className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <strong className="text-sky-200">
              Jeden stały promień Księżyca i jeden stały promień fotosfery Słońca bez mieszania w cieniowaniu:
            </strong>{' '}
            W programie cieniującym powierzchnię Ziemi wyłączono płynne mieszanie dwóch różnych promieni
            Księżyca między środkiem cienia a brzegiem półcienia. W domyślnym czystym rdzeniu Księżyc ma
            wszędzie jeden fizyczny promień 1737,151 km, a Słońce ma jeden fizyczny promień fotosfery
            695 700,0 km.
          </li>

          <li className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <strong className="text-sky-200">
              Otwarta, niedomykająca się trajektoria Księżyca w przestrzeni:
            </strong>{' '}
            Zamiast sztucznie zamkniętej pętli rysującej pozorną elipsę wokół Ziemi scena przestrzenna
            wykreśla rzeczywistą, otwartą drogę Księżyca z jednego pełnego obiegu gwiazdowego (27,321661 doby)
            wraz ze złotym odcinkiem pokazującym fizyczną lukę niedomknięcia toru wynoszącą kilka tysięcy
            kilometrów po każdym miesiącu.
          </li>

          <li className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
            <strong className="text-sky-200">
              Naprawa błędów katalogowych i rachunkowych wykrytych podczas weryfikacji:
            </strong>{' '}
            Naprawiono odwrócone przypisanie węzła wstępującego i zstępującego we wszystkich czterystu
            pięćdziesięciu siedmiu zaćmieniach Księżyca z lat 1901–2100 (cykle Saros parzyste wypadają
            w węźle wstępującym, a nieparzyste w zstępującym), skorygowano przesunięcie licznika lunacji,
            zastąpiono zmyślony wzór archiwalnej poprawki zegarowej z lat osiemdziesiątych prawdziwą krzywą
            z publikacji z 1987 roku (55,3 sekundy w 1986 roku oraz 88,0 sekundy dla zaćmienia z dwunastego
            sierpnia 2026 roku), powiązano chwilowe apogeum z rzeczywistym wektorem mimośrodu orbity
            Księżyca oraz poprawiono błędny znak trzydziestego trzeciego wyrazu południowego postoju Księżyca.
          </li>
        </ul>
      </section>

      {/* CZĘŚĆ II: NA JAKIEJ PODSTAWIE ŹRÓDŁOWEJ I POMIAROWEJ */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-emerald-500/35 space-y-3.5">
        <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2">
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>2. Na Jakiej Podstawie Źródłowej i Pomiarowej Oparto Parametry</span>
        </div>

        <ul className="space-y-2 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <li>
            • <strong className="text-emerald-200">Położenia i prędkości ciał (1900–2100):</strong>{' '}
            oficjalny zbiór współczynników wielomianów Czebyszewa serii 440 opracowany w układzie odniesienia
            dalekich radioźródeł pozagalaktycznych i dopasowany do pięćdziesięciu lat pomiarów czasu przelotu
            impulsów laserowych do odbłyśników na Księżycu (rozrzut resztowy rzędu trzynastu milimetrów).
          </li>
          <li>
            • <strong className="text-emerald-200">Rzeczywisty obrót Ziemi (1900–2026) i rozrzut przyszły:</strong>{' '}
            historyczne tablice zakryć gwiazd przez Księżyc oraz miesięczne i dobowe szeregi pomiarowe
            Obserwatorium Marynarki Wojennej Stanów Zjednoczonych i Międzynarodowej Służby Ruchu Obrotowego
            Ziemi (pomiary interferometrii radiowej długich baz prowadzone w Obserwatorium Paryskim do
            listopada 2026 roku), a dla lat przyszłych stochastyczny model błądzenia losowego długości doby
            opublikowany przez Hubera w 2006 roku.
          </li>
          <li>
            • <strong className="text-emerald-200">Wymiary geometryczne Ziemi:</strong>{' '}
            konwencje geodezyjne Międzynarodowej Służby Ruchu Obrotowego Ziemi z 2010 roku — promień równikowy
            6378,1366 km, odwrotność spłaszczenia 298,25642 (promień biegunowy 6356,751858 km), grubość
            dodatkowej ściany atmosferycznej w czystym modelu równa zero kilometrów.
          </li>
          <li>
            • <strong className="text-emerald-200">Wymiary geometryczne Księżyca:</strong>{' '}
            globalny model wysokościowy wyznaczony z niemal siedmiu miliardów pomiarów księżycowego
            wysokościomierza laserowego — średni fizyczny promień bryły wokół środka masy równy 1737,151 km
            (przy przesunięciu środka figury geometrycznej względem środka masy o 1,935 km oraz obrocie osi
            głównych bezwładności o około 875 metrów).
          </li>
          <li>
            • <strong className="text-emerald-200">Wymiary geometryczne Słońca:</strong>{' '}
            uchwała trzecia grupy roboczej Międzynarodowej Unii Astronomicznej z 2015 roku — nominalny promień
            fotosfery słonecznej na głębokości optycznej Rosselanda równej dwie trzecie wynoszący dokładnie
            695 700,0 km (co na jednostkowej odległości odpowiada kątowi 959,231 sekundy łuku, w odróżnieniu
            od dziewiętnastowiecznej stałej heliometrycznej Auwersa z 1891 roku równej 695 989,25 km).
          </li>
          <li>
            • <strong className="text-emerald-200">Dokumentacja porównawcza łat i algorytmów:</strong>{' '}
            raport badawczy <em>Fizyczno-Geometryczny Model Zaćmień 1900–2100</em>, publikacja kanonu zaćmień
            z 1987 roku, kanony pięciu tysiącleci zaćmień Słońca i Księżyca z lat 2006–2009, analiza ponad
            dwudziestu dwóch tysięcy czasów zakryć kraterów księżycowych Heralda i Sinnotta z 2014 roku,
            pomiary profilu krawędzi Słońca z lat 2015–2024 oraz oba wydania księgi <em>Algorytmy Astronomiczne</em>{' '}
            Jeana Meeusa (rozdziały od czterdziestego siódmego do pięćdziesiątego piątego).
          </li>
        </ul>
      </section>

      {/* CZĘŚĆ III: JAK TO DZIAŁA */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-cyan-500/35 space-y-3.5">
        <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2">
          <SlidersHorizontal className="w-4 h-4 shrink-0" />
          <span>3. Jak Działa Czysta Geometria Trzech Brył i Przełącznik Porównawczy</span>
        </div>

        <div className="space-y-2.5 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <p>
            <strong className="text-cyan-200">Domyślny rdzeń bez łat (Tryb 1 — Czysta Geometria):</strong>{' '}
            Po uruchomieniu modułu zaćmień scena działa w stu procentach na surowej geometrii trzech brył.
            Dla wybranej chwili zegara czytnik wielomianów serii 440 wyznacza za pomocą schematu Clenshawa
            wektory położeń i prędkości Słońca, Ziemi oraz Księżyca, przenosi je przez ścisłą macierz precesji
            i nutacji do chwilowego układu równikowego daty, a następnie obraca spłaszczoną elipsoidę Ziemi
            o kąt gwiazdowy obliczony bezpośrednio z pomiarowego czasu obrotu Ziemi.
          </p>
          <p>
            <strong className="text-cyan-200">Stożki styczne bez mnożników dopasowujących:</strong>{' '}
            Między kulą Słońca (695 700,0 km) a kulą Księżyca (1737,151 km) prowadzone są wyłącznie proste
            styczne zewnętrzne (wyznaczające stożek cienia całkowitego oraz przedłużony stożek obrączkowy)
            i styczne wewnętrzne (wyznaczające stożek półcienia). Oś i pobocznica stożka przecinają spłaszczoną
            elipsoidę Ziemi, a pełna pochodna czasowa punktu przecięcia z uwzględnieniem prędkości orbitalnej
            Księżyca i prędkości liniowej obracającej się powierzchni Ziemi daje rzeczywistą szerokość pasa
            oraz czas trwania fazy centralnej. Analogicznie w czasie pełni Słońce oświetla tę samą spłaszczoną,
            pochyloną sezonowo elipsoidę Ziemi bez żadnej dodatkowej warstwy wysokościowej, rzucając na tarczę
            Księżyca eliptyczny przekrój cienia i półcienia.
          </p>
          <p>
            <strong className="text-cyan-200">Żywe laboratorium klajstrowania w panelu bocznym:</strong>{' '}
            W lewym panelu modułu znajduje się przełącznik <em>Tryb Fizyczny i Łaty Katalogowe</em>. Pozwala on
            jednym kliknięciem przełączać całą scenę przestrzenną, ślad pasa centralnego na globie oraz
            cieniowanie między Czystą Geometrią (zero łat), Gołym Równym Obrotem bez tabeli zegara, Łatami
            Katalogu z 2006 roku oraz Współczesnymi Łatami Pomiarowymi, a także włączać i wyłączać każdą z
            pięciu łat pojedynczo. Pod przyciskami wyświetlany jest na żywo rachunek różnicowy pokazujący
            dokładnie, ile kilometrów i ile sekund dokłada każda łata w wybranym zaćmieniu.
          </p>
        </div>
      </section>

      {/* CZĘŚĆ IV: SZCZEGÓŁOWY WYKAZ 5 SZTUCZNYCH ŁAT */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-amber-500/40 space-y-3.5">
        <div className="flex items-center gap-2 text-amber-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2">
          <Sun className="w-4 h-4 shrink-0 text-amber-400" />
          <Moon className="w-4 h-4 shrink-0 text-rose-400" />
          <span>4. Szczegółowy Wykaz Pięciu Sztucznych Łat w Oficjalnych Modelach Zaćmień</span>
        </div>

        <div className="space-y-3 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <div className="p-3.5 rounded-xl bg-rose-950/20 border border-rose-500/35 space-y-1.5">
            <div className="font-bold text-rose-300">
              Łata pierwsza — Sztuczna ściana mezosferyczna Ziemi i zamiana elipsoidy w kulę przy zaćmieniach Księżyca
            </div>
            <p>
              Gdy podczas pełni oświetli się czystą geometryczną bryłę spłaszczonej Ziemi, rzucany przez nią
              cień na orbicie Księżyca ma promień o blisko dwa procent (około 87 kilometrów) mniejszy niż
              cień rejestrowany w teleskopowych pomiarach momentów wejścia kraterów księżycowych w mrok —
              każdy kontakt rozjeżdża się z czystą geometrią o około osiemdziesiąt pięć do dziewięćdziesięciu
              sekund, a pełny czas fazy całkowitej jest krótszy o około trzy minuty.
            </p>
            <p>
              Aby ukryć ten niedobór, oficjalne katalogi najpierw porzucają spłaszczoną elipsoidę Ziemi na
              rzecz zastępczej kuli o promieniu z szerokości czterdziestu pięciu stopni (gubiąc rzeczywiste
              spłaszczenie cienia rzędu kilkunastu kilometrów między równikiem a osią biegunową), a następnie
              sztucznie pompują cień jedną z trzech ręcznych reguł: dziewiętnastowiecznym mnożnikiem
              Chauveneta powiększającym cały stożek o jedną pięćdziesiątą (co przy okazji błędnie rozdyma
              półcień aż o dziewięćdziesiąt trzy sekundy), regułą Danjona z kanonu 2006 powiększającą Ziemię
              o jedną osiemdziesiątą piątą (około 75 kilometrów — co w zaćmieniach z 2022 i 2025 roku nadal
              dawało cień za krótki o dwanaście kilometrów i trzydzieści sześć sekund) albo współczesną
              pojęciową ścianą Heralda i Sinnotta doklejającą do Ziemi całkowicie nieprzezroczystą skorupę na
              wysokości 86,9 kilometra w mezosferze. Nawet po tym zabiegu w pomiarach kraterów pozostaje
              dziesięciokilometrowa asymetria między wejściem w cień (warstwa 80,0 km) a wyjściem z cienia
              (warstwa 90,4 km), którą autorzy katalogów tłumaczą złudzeniem wzrokowym obserwatorów.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/35 space-y-1.5">
            <div className="font-bold text-amber-300">
              Łata druga — Pompowanie promienia Słońca o kilkaset kilometrów pod szerokość pasa cienia
            </div>
            <p>
              Nominalny, fizyczny promień fotosfery Słońca ustalony uchwałą z 2015 roku wynosi 695 700,0 km
              (kąt 959,231 sekundy łuku). Jeżeli jednak podstawi się tę fizyczną wartość do czystej geometrii
              stożka, wyliczony pas zaćmienia całkowitego na Ziemi wychodzi zauważalnie szerszy i dłuższy
              niż pas mierzony przez obserwatorów rozstawionych na granicy cienia.
            </p>
            <p>
              Z tego powodu oficjalne kanony zaćmień odrzuciły nominalny promień fotosfery i zachowały starą
              stałą heliometryczną Auwersa z 1891 roku równą 695 989,25 km (narzut plus 289,25 km, kąt
              959,63 sekundy łuku). Gdy podczas zaćmienia całkowitego z ósmego kwietnia 2024 roku w miejscowości
              Gunter w Teksasie okazało się, że wewnątrz tak wyliczonej granicy pasa cienia Słońce wcale nie
              zgasło całkowicie, lecz przez pięćdziesiąt sekund świeciły jasne perły Baily’ego, we współczesnych
              opracowaniach zaproponowano kolejne powiększenie obliczeniowego promienia Słońca do poziomu tak
              zwanego widma błyskowego: od 696 221 do 696 246 km (narzut plus 521 do 546 km nad fotosferę),
              co sztucznie ścina pas cienia całkowitego o kolejne półtora do dwóch kilometrów na każdej krawędzi.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-purple-950/20 border border-purple-500/35 space-y-1.5">
            <div className="font-bold text-purple-300">
              Łata trzecia — Dwa różne promienie tego samego Księżyca naraz i przesunięcie środka figury
            </div>
            <p>
              Altimetria laserowa z sond orbitalnych wyznaczyła średni fizyczny promień Księżyca wokół jego
              środka masy na 1737,151 km, ujawniając jednocześnie, że środek geometrycznej sylwetki Księżyca
              jest przesunięty względem środka masy (po którym biegnie orbita grawitacyjna) o 1,935 km, a
              układ osi głównych jest obrócony względem osi średniej Ziemi o około 875 metrów.
            </p>
            <p>
              Mimo to oficjalny kanon zaćmień Słońca z 2006 roku nie używa jednej bryły Księżyca, lecz w trakcie
              tego samego zaćmienia podstawia dwa sprzeczne promienie jednocześnie: większy promień 1737,966 km
              (lub 1738,091 km) do liczenia kontaktów zewnętrznych półcienia oraz ścięty promień dolinowy
              1736,646 km do liczenia pasa cienia całkowitego. Ten skok promienia o 1,32 do 1,45 km skraca
              fazę całkowitą o ponad cztery sekundy, zwęża pas cienia o blisko trzy kilometry i ratuje
              katalogowe zaćmienia stykowe przed zmianą typu z obrączkowego na całkowite, a w dawnym cieniowaniu
              komputerowym wymagał ukrytego mieszania obu promieni między pikselami.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/35 space-y-1.5">
            <div className="font-bold text-emerald-300">
              Łata czwarta — Tłumienie hipotetycznego ciekłego jądra Księżyca w tablicach ruchu orbitalnego
            </div>
            <p>
              Współczesne numeryczne tablice wielomianów serii 440 osiągają centymetrową zgodność ze
              współczesnymi pomiarami odbić wiązki laserowej od Księżyca tylko dlatego, że do równań ruchu
              obrotowego i orbitalnego dopisano dodatkowy człon dyssypacji energii — tarcie lepkie na granicy
              między płaszczem a hipotetycznym płynnym jądrem Księżyca wraz z opóźnieniem pływów.
            </p>
            <p>
              Kiedy ten sam model próbowano scałkować na przestrzeni wielu tysiącleci wstecz przy budowie
              rozszerzonej serii 441, człon tarcia płynnego jądra okazał się niestabilny numerycznie i zaczął
              rosnąć bez ograniczeń, przez co twórcy tablic musieli go ręcznie wyłączyć — co natychmiast
              wywołuje narastający dryf położenia Księżyca w dawnych epokach historycznych.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-sky-950/20 border border-sky-500/35 space-y-1.5">
            <div className="font-bold text-sky-300">
              Łata piąta — Zgadywane parabole nieprzewidywalnego obrotu Ziemi i rozjazd pasów na mapach
            </div>
            <p>
              Żaden model grawitacyjny nie potrafi wyliczyć z wyprzedzeniem faktycznego kąta obrotu Ziemi,
              ponieważ długość doby zmienia się nieregularnie wskutek przepływów w jądrze, oceanach i atmosferze.
              Bez dopisania zewnętrznej, spisanej po fakcie z obserwacji tabeli poprawki zegarowej pas cienia
              ucieka na wschód lub zachód o dziesiątki i setki kilometrów.
            </p>
            <p>
              Z kolei próby łatania przyszłości gładkimi parabolami regularnie zawodzą: publikacja z 1987 roku
              wpisała dla zaćmienia z dwunastego sierpnia 2026 roku poprawkę 88,0 sekundy, a kanon z 2006 roku
              około 75,1–75,5 sekundy, podczas gdy rzeczywisty pomiar z 2026 roku wynosi około 69,2 sekundy.
              Oznacza to błąd odpowiednio niemal dziewiętnastu sekund oraz sześciu sekund i przesunięcie całego
              pasa cienia na powierzchni Ziemi o blisko trzy kilometry na wschód względem map z 2006 roku (oraz
              ponad osiem kilometrów na równiku względem map z 1987 roku). Dla roku 2100 nieusuwalna losowa
              niepewność obrotu Ziemi w modelu Hubera sięga plus i minus 33,1 sekundy, czyli ponad piętnastu
              kilometrów przy jednym odchylu standardowym i trzydziestu jeden kilometrów przy dwóch odchylach.
            </p>
          </div>
        </div>
      </section>

      {/* CZĘŚĆ V: PEŁNA STATYSTYKA BADANIA ZGODNOŚCI I ROZBIEŻNOŚCI (909 ZAĆMIEŃ 1901–2100) */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-rose-500/40 space-y-3.5">
        <div className="flex items-center gap-2 text-rose-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2">
          <Layers className="w-4 h-4 shrink-0 text-rose-400" />
          <span>
            5. Wyniki Badania Statystycznego Zgodności i Rozbieżności Czystego Modelu (909 Zaćmień 1901–2100)
          </span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          Badanie przeprowadzono bezpośrednio na silniku aplikacji dla wszystkich czterystu pięćdziesięciu dwóch
          zaćmień Słońca oraz czterystu pięćdziesięciu siedmiu zaćmień Księżyca z lat 1901–2100, rozdzielając
          okres rzeczywistych pomiarów obrotu Ziemi (od 1901 roku do listopada 2026 roku: 284 zaćmienia Słońca
          i 288 zaćmień Księżyca) od okresu przyszłego (od grudnia 2026 roku do 2100 roku: 168 zaćmień Słońca
          i 169 zaćmień Księżyca), w którym oficjalne katalogi posługują się niezweryfikowaną parabolą obrotu.
        </p>

        <ul className="space-y-2.5 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <li className="p-3 rounded-xl bg-slate-900/85 border border-slate-800">
            <strong className="text-emerald-300">
              Kontrola dokładności samej osi geometrycznej w przestrzeni (wielomiany serii 440):
            </strong>{' '}
            Na całej próbie dziewięciuset dziewięciu zjawisk odległość osi stożka od środka Ziemi zgadza się
            z tablicami katalogowymi ze średnią różnicą zaledwie trzydziestu metrów dla zaćmień Słońca (mediana
            zero metrów) oraz sześćdziesięciu jeden metrów dla zaćmień Księżyca, co odpowiada granicy zaokrąglenia
            czterech miejsc po przecinku w drukowanych kanonach. Dowodzi to, że sam rachunek orbitalny w silniku
            nie wnosi żadnego błędu własnego, a wszystkie poniższe rozbieżności wynikają wyłącznie z odrzucenia
            sztucznych łat.
          </li>

          <li className="p-3 rounded-xl bg-slate-900/85 border border-slate-800">
            <strong className="text-amber-300">
              Zaćmienia Słońca bez zewnętrznej tabeli zegarowej (goły równy obrót Ziemi):
            </strong>{' '}
            Spośród 452 zaćmień Słońca oś stożka przecina powierzchnię Ziemi z niezerową szerokością pasa
            w 286 zjawiskach (180 do listopada 2026 roku i 106 po 2026 roku), natomiast pozostałe 166 zjawisk
            to 155 zaćmień wyłącznie częściowych mijających Ziemię osią w przestrzeni oraz 11 ślizgowych zjawisk
            polarnych. Bez ręcznej tabeli poprawki obrotu Ziemi, w tej samej chwili czasu zegarowego co katalog,
            w progu dziesięciu kilometrów mieści się zaledwie 6 z 286 centralnych zaćmień Słońca (około dwa
            procent — wyłącznie z pierwszych lat dwudziestego wieku, gdy poprawka zegarowa przechodziła przez
            zero), a 280 z 286 pudłuje średnio o 71,35 km (mediana 61,43 km, maksymalnie 213,36 km). Nawet po
            przesunięciu momentu maksimum o brakującą poprawkę sam obrót globusa przesuwa mapę pasa w okresie
            zmierzonym 1901–2026 średnio o 15,96 km (maksymalnie 34,48 km), a w całym dwustuleciu średnio o
            27,54 km (maksymalnie 94,09 km).
          </li>

          <li className="p-3 rounded-xl bg-slate-900/85 border border-slate-800">
            <strong className="text-amber-300">
              Zaćmienia Słońca w czystej geometrii trzech brył z pomiarowym obrotem Ziemi (szerokość, czas i typ):
            </strong>{' '}
            Po podpięciu prawdziwego zmierzonego obrotu Ziemi, ale przy zachowaniu czystych fizycznych wymiarów
            brył (fotosfera Słońca 695 700,0 km i jedna bryła Księżyca 1737,151 km bez łaty Auwersa, bez widma
            błyskowego i bez dolinowego ścinania Księżyca), w progu jednego kilometra szerokości pasa oraz jednej
            sekundy czasu trwania czysta geometria trafia 0 ze 135 zaćmień całkowitych (zero procent zgodności).
            We wszystkich 135 zaćmieniach całkowitych pas cienia w czystym modelu jest systematycznie szerszy
            średnio o 3,79 km względem oficjalnego katalogu z 2006 roku (od 2 do 15 km) oraz o 3,96 km względem
            współczesnych pomiarów krawędziowych widma błyskowego (od 2 do 13 km; aż 105 ze 135 zjawisk przekracza
            dwa kilometry różnicy), a faza całkowita trwa dłużej średnio o 3,45 sekundy względem katalogu i
            3,65 sekundy względem pomiarów widma błyskowego (od 2,3 do 4,7 sekundy). We wszystkich 138
            zaćmieniach obrączkowych pas obrączkowy jest w czystym modelu węższy średnio o 3,49 km (do 15 km),
            a faza obrączkowa krótsza średnio o 4,50 sekundy (do 6,3 sekundy). Dodatkowo dwa katalogowe
            zaćmienia obrączkowe (trzeciego stycznia 1927 roku oraz dziewiątego maja 1948 roku) oraz wszystkie
            trzynaście zaćmień mieszanych zamieniają się w maksimum w pełne zaćmienia całkowite.
          </li>

          <li className="p-3 rounded-xl bg-slate-900/85 border border-slate-800">
            <strong className="text-sky-300">
              Błędy samych oficjalnych katalogów w prognozie obrotu Ziemi (2006–2026 oraz przyszłość 2027–2100):
            </strong>{' '}
            Na próbie 29 centralnych zaćmień Słońca z lat 2006–2026 (od chwili wydania kanonu z 2006 roku do
            listopada 2026 roku) parabola katalogu z 2006 roku rozminęła się z faktycznym zmierzonym obrotem
            Ziemi średnio o 2,07 sekundy, a w 2026 roku aż o 5,88 sekundy (przesuwając oficjalne trasy cienia
            do 5,74 km). Starszy katalog z 1987 roku na próbie 87 zaćmień z lat 1987–2026 pomylił obrót Ziemi
            średnio o 6,32 sekundy, a w 2026 roku aż o 18,82 sekundy. W okresie przyszłym 2027–2100 (106
            centralnych zaćmień Słońca) rozbieżność między ostatnim zmierzonym obrotem Ziemi a zgadywaną parabolą
            katalogu z 2006 roku wynosi średnio 22,19 km (maksymalnie 62,41 km), przy czym sama nieusuwalna
            losowa niepewność obrotu Ziemi według Hubera sięga na tej próbie ponad piętnastu kilometrów przy
            jednym odchylu standardowym i ponad trzydziestu kilometrów przy dwóch odchylach.
          </li>

          <li className="p-3 rounded-xl bg-slate-900/85 border border-slate-800">
            <strong className="text-rose-300">
              Zaćmienia Księżyca w czystej geometrii trzech brył (0 na 288 trafień czasu trwania i 20 zmian typu):
            </strong>{' '}
            W próbie wszystkich 457 zaćmień Księżyca usunięcie sztucznej ściany mezosferycznej Ziemi zmniejsza
            promień cienia całkowitego na orbicie Księżyca w każdym jednym zjawisku średnio o 85,80 km względem
            empirycznego cienia wyznaczonego z czasów zakryć kraterów (oraz o 81,66 km względem katalogu Danjona),
            obniżając magnitudę cienia średnio o 0,0247. Skutkiem tego spośród wszystkich 166 zaćmień całkowitych
            oraz wszystkich 288 zaćmień cieniowych (całkowitych i częściowych łącznie) czysta geometria
            spłaszczonej Ziemi nie trafia w obserwowany czas trwania nawet w szerokim progu dwóch minut w ani
            jednym przypadku — wynik wynosi 0 na 166 oraz 0 na 288 (zero procent zgodności). Faza całkowita jest
            w czystym modelu zawsze za krótka średnio o 321,1 sekundy, czyli prawie pięć i pół minuty względem
            pomiarów kraterowych (od 168 sekund aż do 1368 sekund, czyli blisko dwudziestu trzech minut różnicy),
            a pełna faza częściowa cieniowa jest krótsza średnio o 297,7 sekundy (aż do 2136 sekund, czyli ponad
            trzydziestu pięciu minut niedoboru). Jednocześnie aż 20 z 457 zaćmień Księżyca zmienia w czystej
            geometrii swój rodzaj: osiem katalogowych zaćmień całkowitych spada do częściowych (między innymi
            w latach 1917, 1927, 1936, 2003, 2015 i 2021), sześć częściowych traci kontakt z cieniem całkowitym
            i staje się wyłącznie półcieniowymi, a sześć płytkich półcieniowych całkowicie mija geometryczny
            półcień Ziemi. Co istotne, nawet sam oficjalny katalog z 2009 roku (używający kuli 45 stopni z regułą
            Danjona 1/85) rozmija się z pomiarami kraterów średnio o 4,13 km w promieniu i zaniża czas fazy
            całkowitej średnio o 18,9 sekundy (maksymalnie o 132 sekundy).
          </li>
        </ul>
      </section>

      {/* CZĘŚĆ VI: SPRZECZNOŚCI LOGICZNE I FIZYCZNE MODELU KONSENSUSU */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-fuchsia-500/45 space-y-4">
        <div className="flex items-center gap-2 text-fuchsia-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>6. Sprzeczności Logiczne i Fizyczne Modelu Konsensusu</span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          Poza samą serią pięciu sztucznych łat nakładanych na wymiary brył i zegar obrotu, zestawienie opowieści
          podręcznikowej z kodem, na którym naprawdę pracują oficjalne obliczenia zaćmień, odsłania szereg
          wewnętrznych sprzeczności logicznych i geometrycznych.
        </p>

        {/* SCHEMAT PORÓWNAWCZY: ELASTYCZNA MATA CZASOPRZESTRZENI KONTRA NIERUCHOME SŁOŃCE W (0,0,0) */}
        <div className="p-3.5 rounded-xl bg-[#070A12] border border-fuchsia-500/30 flex flex-col items-center gap-2">
          <div className="w-full flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-200">
            <span>
              Schemat Sprzeczności: Elastyczna Mata Zakrzywionej Czasoprzestrzeni kontra Nieruchome Słońce w (0, 0, 0)
            </span>
            <span className="font-mono text-[10px] text-fuchsia-300">
              Obraz podręcznikowy kontra rzeczywisty silnik obliczeniowy
            </span>
          </div>

          <svg
            viewBox="0 0 820 270"
            className="w-full max-w-[820px] h-auto rounded-lg bg-[#05070D] border border-slate-800/90"
          >
            {/* Rozdzielenie na dwa panele */}
            <line x1="410" y1="14" x2="410" y2="256" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="5 4" />

            {/* LEWY PANEL: ELASTYCZNA MATA (TRAMPOLINA) OGÓLNEJ TEORII WZGLĘDNOŚCI */}
            <text x="205" y="26" fill="#f0abfc" fontSize="11" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              A. OBRAZ PODRĘCZNIKOWY: ELASTYCZNA MATA
            </text>

            {/* Siatka rozciągniętej elastycznej maty uginającej się w dół */}
            <path
              d="M 30 92 Q 125 94 162 128 Q 186 168 205 186 Q 224 168 248 128 Q 285 94 380 92"
              fill="none"
              stroke="#a855f7"
              strokeWidth="2"
            />
            <path
              d="M 45 112 Q 130 114 168 148 Q 188 184 205 202 Q 222 184 242 148 Q 280 114 365 112"
              fill="none"
              stroke="#7e22ce"
              strokeWidth="1.2"
              opacity="0.75"
            />
            <path
              d="M 65 76 Q 138 78 168 110 Q 188 144 205 162 Q 222 144 242 110 Q 272 78 345 76"
              fill="none"
              stroke="#7e22ce"
              strokeWidth="1.2"
              opacity="0.75"
            />
            {/* Linie poprzeczne lejka */}
            <ellipse cx="205" cy="136" rx="48" ry="12" fill="none" stroke="#c084fc" strokeWidth="1" opacity="0.6" />
            <ellipse cx="205" cy="164" rx="26" ry="7" fill="none" stroke="#c084fc" strokeWidth="1" opacity="0.7" />

            {/* Ciężka kula Słońca w dołku maty */}
            <circle cx="205" cy="132" r="22" fill="#f59e0b" stroke="#fde68a" strokeWidth="1.5" />
            <text x="205" y="136" fill="#0f172a" fontSize="9.5" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              Słońce
            </text>

            {/* Mała kulka Ziemi staczająca się po płaskim lejku */}
            <circle cx="114" cy="99" r="8" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.2" />
            <path d="M 124 103 Q 145 110 156 122" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 2" />
            <text x="95" y="84" fill="#7dd3fc" fontSize="9" fontFamily="monospace" textAnchor="middle">
              Kulka (Ziemia)
            </text>

            {/* Strzałka w dół — błędne koło grawitacji pod matą */}
            <line x1="205" y1="194" x2="205" y2="226" stroke="#f43f5e" strokeWidth="2.4" />
            <polygon points="205,235 199,224 211,224" fill="#f43f5e" />
            <text x="205" y="250" fill="#fda4af" fontSize="9.5" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              BŁĘDNE KOŁO: mata ugina się w dół dzięki grawitacji pod nią!
            </text>
            <text x="205" y="54" fill="#cbd5e1" fontSize="9" fontFamily="monospace" textAnchor="middle">
              Płaska tkanina zamiast objętości + zakrzywienie lejka
            </text>

            {/* PRAWY PANEL: SILNIK ZAĆMIEŃ — SŁOŃCE PRZYSPAWANE W (0,0,0) KONTRA LOT 220 KM/S */}
            <text x="615" y="26" fill="#fcd34d" fontSize="11" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              B. SILNIK ZAĆMIEŃ: SŁOŃCE NIERUCHOME W (0, 0, 0)
            </text>

            {/* Płaska siatka euklidesowa (0,0,0) */}
            <ellipse cx="555" cy="182" rx="95" ry="34" fill="none" stroke="#475569" strokeWidth="1.5" strokeDasharray="4 3" />
            <line x1="445" y1="182" x2="665" y2="182" stroke="#1e293b" strokeWidth="1" />
            <line x1="555" y1="138" x2="555" y2="224" stroke="#1e293b" strokeWidth="1" />

            {/* Przyspawane Słońce w (0, 0, 0) */}
            <circle cx="555" cy="182" r="14" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
            <text x="555" y="230" fill="#cbd5e1" fontSize="9" fontFamily="monospace" textAnchor="middle">
              Słońce przyspawane (0, 0, 0)
            </text>

            {/* Zadeklarowany wektor lotu Słońca 220 km/s (ignorowany przez silnik) */}
            <line x1="567" y1="173" x2="718" y2="85" stroke="#f43f5e" strokeWidth="2.2" strokeDasharray="6 4" />
            <polygon points="726,80 714,81 719,91" fill="#f43f5e" />
            <circle cx="734" cy="76" r="9" fill="none" stroke="#fbbf24" strokeWidth="1.8" strokeDasharray="2 2" />
            <text x="698" y="48" fill="#fde68a" fontSize="9" fontFamily="monospace" textAnchor="middle">
              Deklarowany lot: 220 lub 369,8 km/s
            </text>

            {/* Liczby ignorowanej ucieczki */}
            <rect x="434" y="54" width="184" height="58" rx="6" fill="#0f172a" stroke="#334155" strokeWidth="1" />
            <text x="442" y="70" fill="#fca5a5" fontSize="8.8" fontWeight="bold" fontFamily="monospace">
              IGNOROWANE W OBLICZENIACH:
            </text>
            <text x="442" y="84" fill="#e2e8f0" fontSize="8.6" fontFamily="monospace">
              • 499 s światła: 109 781 km
            </text>
            <text x="442" y="98" fill="#e2e8f0" fontSize="8.6" fontFamily="monospace">
              • 1,28 s cienia: 282,1 km
            </text>

            <text x="615" y="250" fill="#fde68a" fontSize="9.5" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              Płaska siatka euklidesowa bez śruby i bez ruchu Słońca!
            </text>
          </svg>
        </div>

        <div className="space-y-3 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <div className="p-3.5 rounded-xl bg-fuchsia-950/20 border border-fuchsia-500/35 space-y-1.5">
            <div className="font-bold text-fuchsia-300">
              Sprzeczność 1 — Elastyczna mata zakrzywionej czasoprzestrzeni kontra Słońce przyspawane nieruchomo w punkcie (0, 0, 0)
            </div>
            <p>
              Ogólna Teoria Względności odrzuca klasyczne przyciąganie na odległość i twierdzi, że przyczyną
              ruchu planet jest zakrzywienie czasoprzestrzeni przez masę. Powszechna wizualizacja tego
              zjawiska pokazuje rozciągniętą elastyczną matę, na której ciężka kula ugina tkaninę w dół, a
              mniejsze kulki toczą się po powstałym lejku. Ten obraz kryje w sobie podwójny błąd logiczny:
              po pierwsze jest to <strong className="text-white">błędne koło przyczynowe</strong>, ponieważ
              kula na macie ugina tkaninę w dół i ściąga mniejsze kulki wyłącznie dlatego, że pod matą działa
              ziemskie ciążenie — tłumaczy się więc grawitację za pomocą samej grawitacji; po drugie spłaszcza
              się całą przestrzeń do dwuwymiarowej płachty z wyróżnionym kierunkiem w dół zamiast spójnego
              ośrodka objętościowego.
            </p>
            <p>
              Co więcej, ta sama astronomia głosi równocześnie, że Słońce wcale nie spoczywa w leju, lecz
              pędzi po torze galaktycznym z prędkością około 220 km/s (a względem mikrofalowego promieniowania
              tła aż 369,8 km/s), ciągnąc cały układ po otwartej śrubie przestrzennej. Mimo tej deklaracji
              cały praktyczny silnik zaćmień i tablic efemerydalnych{' '}
              <strong className="text-amber-200">
                przyspawuje środek Słońca całkowicie nieruchomo w punkcie zerowym (0, 0, 0)
              </strong>{' '}
              na płaskiej siatce euklidesowej. W żadnym równaniu zaćmienia nie wylicza się tego, że w ciągu
              499 sekund biegu światła ze Słońca do Ziemi samo Słońce ucieka z miejsca emisji o 109 781 km
              (lub 184 542 km względem promieniowania tła), ani tego, że w ciągu 1,282 sekundy przelotu cienia
              z Księżyca na powierzchnię Ziemi cały układ Ziemia–Księżyc przesuwa się w przestrzeni o 282,1 km
              (lub 474,2 km — czyli więcej niż wynosi cała szerokość pasa zaćmienia całkowitego!).
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/35 space-y-1.5">
            <div className="font-bold text-amber-300">
              Sprzeczność 2 — Deklarowana zakrzywiona czasoprzestrzeń i śrubowy lot kontra płaska kartka ze stałą 3,14159
            </div>
            <p>
              W zakrzywionej geometrii i w otwartym ruchu śrubowym zamknięte koło ze szkolnej kartki w ogóle
              nie istnieje: w dodatniej krzywiźnie kuli stosunek obwodu do średnicy jest zawsze mniejszy niż
              3,14159, w ujemnej krzywiźnie rozprężającego się leja rośnie powyżej 3,14159 (osiągając 3,14460551),
              a w otwartej helisie Słońca lecącego z prędkością 220 km/s stosunek długości jednego zwoju do
              średnicy orbity skacze aż do 23,4166. Tymczasem cały aparat rachunkowy oficjalnych zaćmień
              pozostaje przywiązany wyłącznie do płaskiej kartki z liczbą 3,14159265 — a próba podstawienia
              do tego silnika wartości spiralnej 3,144 natychmiast go rozbija (przesunięcie obrotu Ziemi
              o 30,71 km w każdej dobie, opóźnienie nowiów o 32,59 minuty w każdym miesiącu i wzrost błędu
              pasa zaćmień Słońca z 4,04 km do 5,32–5,59 km).
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-rose-950/20 border border-rose-500/35 space-y-1.5">
            <div className="font-bold text-rose-300">
              Sprzeczność 3 — Jedna Ziemia, ale dwa sprzeczne kształty i wymiary w odstępie czternastu dni
            </div>
            <p>
              Podczas zaćmienia Słońca (w nowiu) oficjalne kanony traktują Ziemię jako twardą, spłaszczoną
              elipsoidę (promień równikowy 6378,14 km, biegunowy 6356,75 km) z zerową grubością atmosfery.
              Zaledwie dwa tygodnie później (w pełni, podczas zaćmienia Księżyca) ta sama Ziemia przestaje
              być elipsoidą i zamienia się w kulę ze średniej szerokości czterdziestu pięciu stopni,
              otoczoną całkowicie nieprzezroczystą ścianą na wysokości od 75 do 86,9 km w rozrzedzonej
              mezosferze — choć tamtejsze powietrze jest dziesiątki tysięcy razy rzadsze niż przy gruncie,
              a między wejściem w cień (80,0 km) i wyjściem z cienia (90,4 km) pozostaje niewyjaśniona
              różnica 10,4 km zrzucana na złudzenie wzrokowe obserwatorów.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-purple-950/20 border border-purple-500/35 space-y-1.5">
            <div className="font-bold text-purple-300">
              Sprzeczność 4 — Jeden Księżyc o dwóch różnych promieniach naraz oraz uciekające ciekłe jądro
            </div>
            <p>
              W trakcie jednego zaćmienia Słońca oficjalne tablice przypisują tej samej bryle Księżyca
              jednocześnie dwa różne promienie: 1737,966 km dla krawędzi półcienia i 1736,646 km dla krawędzi
              cienia całkowitego (skok o 1,32 km na jednej bryle w tej samej sekundzie), podczas gdy pomiary
              laserowe wskazują jedną bryłę 1737,151 km ze środkiem geometrycznym przesuniętym względem środka
              masy o 1,935 km. Z kolei wielomiany serii 440 utrzymują zgodność z laserem dzięki dopisanemu
              tłumieniu hipotetycznego ciekłego jądra — które jednak przy całkowaniu wstecz w serii 441 staje
              się numerycznie rozbieżne i musi zostać ręcznie wyłączone.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-sky-950/20 border border-sky-500/35 space-y-1.5">
            <div className="font-bold text-sky-300">
              Sprzeczność 5 — Pompowanie promienia Słońca ponad fotosferę i nieprzewidywalny obrót Ziemi
            </div>
            <p>
              Oficjalne kanony odrzucają wyznaczony fizycznie promień fotosfery Słońca (695 700 km) i sztucznie
              zawyżają Słońce o 289,25 km (stała Auwersa z 1891 roku), a po nieudanej granicy pasa w Teksasie
              z 2024 roku aż o 521 do 546 km (widmo błyskowe), aby zwęzić zbyt szeroki stożek cienia.
              Jednocześnie żadne równanie grawitacyjne nie wyznacza przyszłego kąta obrotu Ziemi — bez
              spisywanych po fakcie tabel zegarowych tylko 6 z 286 centralnych zaćmień Słońca trafia w pas
              w progu dziesięciu kilometrów, a prognozy z 1987 i 2006 roku przestrzeliły rok 2026 odpowiednio
              o 18,82 sekundy oraz 5,88 sekundy.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/35 space-y-1.5">
            <div className="font-bold text-emerald-300">
              Sprzeczność 6 — Ponad połowa czasu bez kontaktu stożka z Ziemią i zerowa trafialność gołej geometrii
            </div>
            <p>
              W czystej geometrii trzech brył przez ponad połowę badanego okresu stożek cienia całkowitego
              Księżyca kończy się w przestrzeni kosmicznej przed dolotem do powierzchni Ziemi. Natomiast w
              samych momentach zaćmień usunięcie pięciu łat znosi trafialność czystej geometrii dokładnie do
              zera procent: 0 ze 135 zaćmień całkowitych Słońca (w progu 1 km i 1 s) oraz 0 z 288 zaćmień
              cieniowych Księżyca (nawet w szerokim progu dwóch minut, z niedoborem do blisko dwudziestu trzech
              minut i zmianą rodzaju w 20 zaćmieniach).
            </p>
          </div>
        </div>
      </section>

      {/* CZĘŚĆ VII: INTERAKTYWNE LABORATORIUM LICZBY PI NA WIELKIM KOLE, SPIRALI I LOTU SŁOŃCA */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-emerald-500/40 space-y-4">
        <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2">
          <CircleDot className="w-4 h-4 shrink-0" />
          <span>7. Interaktywne Laboratorium Liczby Pi na Wielkim Kole, Spirali Przestrzennej i Lotu Słońca</span>
        </div>

        {/* Panel sterowania liczbą boków wielokątów wpisanych i opisanych */}
        <div className="p-3.5 rounded-xl bg-[#070A12] border border-emerald-500/35 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-emerald-300">
                Czysty dowód geometryczny z twierdzenia Pitagorasa (zero gotowych funkcji kołowych)
              </div>
              <p className="text-slate-300 mt-0.5 leading-relaxed">
                Koło o średnicy równej 1 zamykamy w kleszczach dwóch wielokątów foremnych: turkusowy
                wielokąt wpisany biegnie po cięciwach wewnątrz koła (jego obwód jest zawsze mniejszy
                od obwodu koła), a złoty wielokąt opisany otacza koło po stycznych od zewnątrz (jego
                obwód jest zawsze większy od obwodu koła).
              </p>
            </div>

            <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-amber-200 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={showKeplerSquareOverlay}
                onChange={(e) => setShowKeplerSquareOverlay(e.target.checked)}
                className="accent-amber-400"
              />
              <span>Pokaż Trójkąt Keplera i Kwadrat Złotej Proporcji (3,1446055)</span>
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-mono text-slate-400 mr-1">Liczba boków:</span>
              {[
                { idx: 0, label: '6 boków' },
                { idx: 1, label: '12 boków' },
                { idx: 2, label: '24 boki' },
                { idx: 3, label: '48 boków' },
                { idx: 4, label: '96 boków (Archimedes)' },
                { idx: 6, label: '384 boki' },
                { idx: 10, label: '6 144 boki' },
                { idx: 24, label: '100 663 296 boków' },
              ].map((btn) => (
                <button
                  key={btn.idx}
                  type="button"
                  onClick={() => setPiStepIdx(btn.idx)}
                  className={`px-2 py-1 rounded text-[11px] font-mono border cursor-pointer transition-colors ${
                    piStepIdx === btn.idx
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={24}
                step={1}
                value={piStepIdx}
                onChange={(e) => setPiStepIdx(Number(e.target.value))}
                className="flex-1 accent-emerald-400 cursor-pointer"
              />
              <span className="font-mono text-xs text-emerald-300 font-bold shrink-0">
                {activePiStep.sides.toLocaleString('pl-PL')} boków
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 font-mono text-[11px]">
            <div className="p-2.5 rounded-lg bg-cyan-950/25 border border-cyan-500/35">
              <div className="text-cyan-300 font-bold">Dolna granica (wielokąt wpisany):</div>
              <div className="text-base text-white font-bold mt-0.5">
                {activePiStep.lowerBoundPi.toFixed(12)}
              </div>
              <div className="text-slate-400 text-[10px]">
                Cięciwy wewnątrz koła — obwód koła musi być większy
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-700">
              <div className="text-emerald-300 font-bold">Granica zbieżna (100,6 mln boków):</div>
              <div className="text-base text-emerald-200 font-bold mt-0.5">
                {convergedPi.toFixed(12)}
              </div>
              <div className="text-slate-400 text-[10px]">
                Szerokość szczeliny błędu: {activePiStep.gapWidth.toExponential(3)}
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-amber-950/25 border border-amber-500/40">
              <div className="text-amber-300 font-bold">Górna granica (wielokąt opisany):</div>
              <div className="text-base text-white font-bold mt-0.5">
                {activePiStep.upperBoundPi.toFixed(12)}
              </div>
              <div className="text-slate-400 text-[10px]">
                Styczne na zewnątrz — obwód koła musi być mniejszy!
              </div>
            </div>
          </div>

          <div
            className={`p-2.5 rounded-lg border text-xs leading-relaxed ${
              isGoldenExcludedByOuterPolygon
                ? 'bg-rose-950/25 border-rose-500/45 text-rose-100'
                : 'bg-slate-900/90 border-slate-700 text-slate-200'
            }`}
          >
            {isGoldenExcludedByOuterPolygon ? (
              <>
                <strong className="text-rose-300">
                  Rozstrzygnięcie geometryczne przy {activePiStep.sides.toLocaleString('pl-PL')} bokach:
                </strong>{' '}
                Zewnętrzny wielokąt opisany, który w całości otacza koło od zewnątrz, ma obwód równy{' '}
                <span className="font-mono font-bold text-amber-300">
                  {activePiStep.upperBoundPi.toFixed(8)}
                </span>{' '}
                średnicy. Jest on już <strong>krótszy</strong> zarówno od wartości{' '}
                <span className="font-mono font-bold text-rose-300">3,14400000</span>, jak i od
                wartości wynikającej ze złotej proporcji{' '}
                <span className="font-mono font-bold text-rose-300">
                  {PI_GOLDEN_4_OVER_SQRT_PHI.toFixed(8)}
                </span>
                . Ponieważ na płaskiej płaszczyźnie wypukła krzywa zamknięta wewnątrz wielokąta
                stycznego nie może być dłuższa od otaczającego ją obrysu zewnętrznego, obwód płaskiego
                koła jest ściśle równy 3,141592653590 średnicy.
              </>
            ) : (
              <>
                Przy małej liczbie boków ({activePiStep.sides}) naroża zewnętrznego wielokąta
                opisanego wystają jeszcze daleko poza koło ({activePiStep.upperBoundPi.toFixed(6)}),
                więc wartość 3,1446055 mieści się jeszcze wewnątrz grubych widełek. Przesuń suwak na{' '}
                <strong className="text-emerald-300">96 boków lub więcej</strong>, aby zobaczyć moment
                zamknięcia zewnętrznej granicy poniżej 3,144.
              </>
            )}
          </div>
        </div>

        {/* SCHEMAT 1 I SCHEMAT 2 OBOK SIEBIE */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl bg-[#070A12] border border-slate-800 flex flex-col items-center gap-2">
            <div className="w-full flex items-center justify-between text-xs font-bold text-slate-200">
              <span>Schemat 1: Wielkie Koło, Wielokąty i Kwadrat Trójkąta Keplera</span>
              <span className="font-mono text-[10px] text-emerald-300">R = 1 · Średnica = 2</span>
            </div>

            <svg
              viewBox="0 0 420 420"
              className="w-full max-w-[420px] h-auto rounded-lg bg-[#05070D] border border-slate-800/90"
            >
              <line x1="24" y1={cy} x2="396" y2={cy} stroke="#1e293b" strokeWidth="1" />
              <line x1={cx} y1="24" x2={cx} y2="396" stroke="#1e293b" strokeWidth="1" />

              {showKeplerSquareOverlay && (
                <g>
                  <rect
                    x={cx - goldenSquareHalfSidePx}
                    y={cy - goldenSquareHalfSidePx}
                    width={goldenSquareHalfSidePx * 2}
                    height={goldenSquareHalfSidePx * 2}
                    fill="none"
                    stroke="#f43f5e"
                    strokeWidth="1.4"
                    strokeDasharray="5 4"
                    opacity="0.85"
                  />
                  <polygon
                    points={`${cx},${cy} ${cx + keplerBasePx},${cy} ${cx + keplerBasePx},${
                      cy - keplerHeightPx
                    }`}
                    fill="rgba(244, 63, 94, 0.12)"
                    stroke="#fb7185"
                    strokeWidth="1.5"
                  />
                  <text
                    x={cx + keplerBasePx * 0.48}
                    y={cy + 13}
                    fill="#fda4af"
                    fontSize="9.5"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    1/φ
                  </text>
                  <text
                    x={cx + keplerBasePx - 6}
                    y={cy - keplerHeightPx * 0.42}
                    fill="#fda4af"
                    fontSize="9.5"
                    fontFamily="monospace"
                    textAnchor="end"
                  >
                    1/√φ (pół boku kwadratu)
                  </text>
                </g>
              )}


              <polygon
                points={circumscribedPointsSvg}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1.7"
                opacity="0.95"
              />
              <circle cx={cx} cy={cy} r={R} fill="none" stroke="#f8fafc" strokeWidth="1.8" />
              <polygon
                points={inscribedPointsSvg}
                fill="rgba(6, 182, 212, 0.06)"
                stroke="#22d3ee"
                strokeWidth="1.5"
              />

              <rect
                x={cx - 26}
                y={cy - R - 16}
                width={52}
                height={32}
                rx={4}
                fill="none"
                stroke="#34d399"
                strokeWidth="1.3"
                strokeDasharray="3 2"
              />
              <text
                x={cx}
                y={cy - R - 21}
                fill="#6ee7b7"
                fontSize="9.5"
                fontFamily="monospace"
                textAnchor="middle"
              >
                Okno Lupy →
              </text>
              <circle cx={cx} cy={cy} r={3} fill="#38bdf8" />
            </svg>

            <div className="w-full flex flex-wrap items-center justify-center gap-3 text-[10px] font-mono text-slate-300">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-cyan-400 inline-block" /> Wpisany (od wewnątrz)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-white inline-block" /> Łuk koła
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-0.5 bg-amber-400 inline-block" /> Opisany (od zewnątrz)
              </span>
              {showKeplerSquareOverlay && (
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-0.5 bg-rose-400 inline-block" /> Kwadrat 4/√φ (3,14461)
                </span>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#070A12] border border-slate-800 flex flex-col items-center gap-2">
            <div className="w-full flex items-center justify-between text-xs font-bold text-slate-200">
              <span className="flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-emerald-400" />
                <span>Schemat 2: Lupa Krawędzi — Zaciskanie Widełek Obwód / Średnica</span>
              </span>
              <span className="font-mono text-[10px] text-amber-300">
                {activePiStep.sides >= 96 ? 'Zewnętrzny obrys < 3,144!' : 'Zwiększ boki do 96'}
              </span>
            </div>

            <svg
              viewBox="0 0 420 420"
              className="w-full max-w-[420px] h-auto rounded-lg bg-[#05070D] border border-slate-800/90"
            >
              <rect
                x="30"
                y={yTrueCircle}
                width="360"
                height={Math.max(0, 385 - yTrueCircle)}
                fill="rgba(14, 165, 233, 0.06)"
              />
              <rect
                x="30"
                y={Math.min(yUpper, yLower)}
                width="360"
                height={Math.max(1.5, Math.abs(yLower - yUpper))}
                fill="rgba(16, 185, 129, 0.13)"
              />

              <line
                x1="30"
                y1={yGoldenPi}
                x2="390"
                y2={yGoldenPi}
                stroke="#f43f5e"
                strokeWidth="1.8"
                strokeDasharray="6 4"
              />
              <text
                x="36"
                y={Math.max(18, yGoldenPi - 5)}
                fill="#fda4af"
                fontSize="10"
                fontFamily="monospace"
              >
                Złoty obwód 4/√φ = 3,14460551
              </text>

              <line
                x1="30"
                y1={y3144}
                x2="390"
                y2={y3144}
                stroke="#fb7185"
                strokeWidth="1.2"
                strokeDasharray="2 3"
              />
              <text
                x="255"
                y={Math.min(395, y3144 + 12)}
                fill="#fecdd3"
                fontSize="9.5"
                fontFamily="monospace"
              >
                Poziom 3,14400000
              </text>

              <line x1="30" y1={yUpper} x2="390" y2={yUpper} stroke="#f59e0b" strokeWidth="2.2" />
              <text
                x="36"
                y={Math.max(28, yUpper - 6)}
                fill="#fcd34d"
                fontSize="10"
                fontFamily="monospace"
              >
                Zewnętrzny wielokąt opisany: {activePiStep.upperBoundPi.toFixed(8)}
              </text>

              <line x1="30" y1={yTrueCircle} x2="390" y2={yTrueCircle} stroke="#ffffff" strokeWidth="2.0" />
              <text
                x="230"
                y={yTrueCircle - 5}
                fill="#f8fafc"
                fontSize="10"
                fontFamily="monospace"
              >
                Koło: 3,14159265
              </text>

              <line x1="30" y1={yLower} x2="390" y2={yLower} stroke="#22d3ee" strokeWidth="2.2" />
              <text
                x="36"
                y={Math.min(398, yLower + 14)}
                fill="#67e8f9"
                fontSize="10"
                fontFamily="monospace"
              >
                Wewnętrzny wielokąt wpisany: {activePiStep.lowerBoundPi.toFixed(8)}
              </text>
            </svg>

            <div className="text-[11px] text-slate-300 leading-relaxed px-1">
              Zielony pas pokazuje jedyny przedział, w którym może leżeć prawdziwy obwód koła na płaskiej
              kartce. Od 96 boków wzwyż cały zielony pas leży poniżej linii 3,1440 oraz 3,1446055.
            </div>
          </div>
        </div>

        {/* SCHEMAT 3: SPIRALA PRZESTRZENNA, ZAKRZYWIONY LEJ POLA I LOT SŁOŃCA */}
        <div className="p-4 rounded-xl bg-[#070A12] border border-amber-500/45 space-y-3.5 text-xs">
          <div className="space-y-1">
            <div className="text-sm font-bold text-amber-300">
              Płaska Kartka kontra Spirala Przestrzenna, Zakrzywione Pole i Uciekające Słońce
            </div>
            <p className="text-slate-300 leading-relaxed">
              Dowód Archimedesa powyżej dotyczy wyłącznie nieruchomego, zamkniętego kółka na płaskiej
              kartce. W rzeczywistości występują dwa zjawiska, których płaska kartka i nieruchomy punkt
              zerowy w modelu konsensusu w ogóle nie uwzględniają:{' '}
              <strong className="text-white">otwarty ruch śrubowy (spirala) oraz zakrzywienie przestrzeni pola</strong>,
              a także <strong className="text-amber-200">ruch postępowy samego Słońca</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'FLAT_0', label: '1. Płaska kartka (Słońce stoi: 3,141593)' },
                { id: 'SPIRAL_3144', label: '2. Spirala 3,144000 (skok 24,6% R)' },
                { id: 'GOLDEN_SPIRAL', label: '3. Złota Spirala i Lej 4/√φ (3,144606)' },
                { id: 'SUN_GALACTIC_220', label: '4. Lot Słońca 220 km/s (Galaktyka)' },
                { id: 'SUN_CMB_370', label: '5. Lot Słońca 369,8 km/s (Tło kosmiczne)' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setHelixPreset(m.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono border cursor-pointer transition-colors ${
                  helixPreset === m.id
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
            <div className="p-3 rounded-xl bg-[#05070D] border border-slate-800 flex flex-col items-center gap-2">
              <div className="w-full flex items-center justify-between text-xs font-bold text-slate-200">
                <span>Schemat 3: Zwój Spirali i Ucieczka Słońca z Punktu (0, 0, 0)</span>
                <span className="font-mono text-[10px] text-amber-300">
                  Droga / Średnica = {effectiveHelixPi.toFixed(6)}
                </span>
              </div>

              <svg
                viewBox="0 0 420 380"
                className="w-full max-w-[420px] h-auto rounded-lg bg-[#05070D] border border-slate-800/90"
              >
                <line
                  x1="210"
                  y1="345"
                  x2="210"
                  y2="32"
                  stroke="#f59e0b"
                  strokeWidth="1.6"
                  strokeDasharray="5 4"
                />
                <polygon points="210,22 205,34 215,34" fill="#f59e0b" />
                <text x="218" y="34" fill="#fcd34d" fontSize="9.5" fontFamily="monospace">
                  Oś lotu Słońca ({sunSpeedKmS.toFixed(1)} km/s)
                </text>

                <polyline
                  points={flatRing3dPts.join(' ')}
                  fill="none"
                  stroke="#64748b"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                <circle cx="210" cy={baseStartY} r="5" fill="#475569" />
                <text x="220" y={baseStartY + 4} fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
                  Słońce przyspawane w (0,0,0)
                </text>

                {helixDisplayPitchPx > 0 && (
                  <>
                    <circle cx="210" cy={baseStartY - helixDisplayPitchPx} r="7" fill="#fbbf24" />
                    <text
                      x="222"
                      y={baseStartY - helixDisplayPitchPx + 4}
                      fill="#fde68a"
                      fontSize="9.5"
                      fontFamily="monospace"
                    >
                      Słońce po skoku H = {(pitchOverRadius * 100).toFixed(1)}% R
                    </text>
                  </>
                )}

                <polyline
                  points={spiralHelix3dPts.join(' ')}
                  fill="none"
                  stroke="#f43f5e"
                  strokeWidth="2.4"
                />

                {helixDisplayPitchPx > 0 && (
                  <>
                    <line
                      x1={210 + rx3d}
                      y1={baseStartY}
                      x2={210 + rx3d}
                      y2={baseStartY - helixDisplayPitchPx}
                      stroke="#22d3ee"
                      strokeWidth="1.8"
                      strokeDasharray="3 2"
                    />
                    <circle cx={210 + rx3d} cy={baseStartY} r="3.5" fill="#22d3ee" />
                    <circle
                      cx={210 + rx3d}
                      cy={baseStartY - helixDisplayPitchPx}
                      r="3.5"
                      fill="#f43f5e"
                    />
                    <text
                      x={210 + rx3d - 8}
                      y={baseStartY - helixDisplayPitchPx * 0.5}
                      fill="#67e8f9"
                      fontSize="9.5"
                      fontFamily="monospace"
                      textAnchor="end"
                    >
                      Skok śruby H (kąt {helixClimbDeg.toFixed(2)}°)
                    </text>
                  </>
                )}
              </svg>
            </div>

            <div className="space-y-2.5 font-mono text-[11px] text-slate-200">
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                <div className="text-rose-300 font-bold">
                  1. Kiedy spirala lub zakrzywiona przestrzeń daje dokładnie 3,144 i 3,14460551:
                </div>
                <p className="text-slate-300 leading-relaxed">
                  • <strong className="text-white">Na otwartej spirali (helisie):</strong> Gdy środek
                  układu przesuwa się w osi o skok równy{' '}
                  <span className="text-amber-300 font-bold">27,52% promienia</span> na jeden obieg
                  (kąt wzniosu śruby <span className="text-amber-300 font-bold">2,508 stopnia</span>),
                  stosunek rozwiniętej drogi jednego zwoju do średnicy poprzecznej wynosi dokładnie{' '}
                  <span className="text-rose-300 font-bold">3,144605511030 (4/√φ)</span>, a przy skoku{' '}
                  <span className="text-amber-300 font-bold">24,60% promienia</span> (kąt{' '}
                  <span className="text-amber-300 font-bold">2,242 stopnia</span>) wynosi dokładnie{' '}
                  <span className="text-rose-300 font-bold">3,14400000</span>.
                </p>
                <p className="text-slate-300 leading-relaxed">
                  • <strong className="text-white">W zakrzywionej przestrzeni leja (ujemna krzywizna pola):</strong>{' '}
                  Na powierzchni o ujemnej krzywiźnie (jak lej hiperboliczny lub rozprężająca się ku
                  brzegom matryca nad dyskiem) obwód rośnie szybciej niż promień i przy stosunku
                  promienia do skali krzywizny równym <span className="text-cyan-300 font-bold">0,07588</span>{' '}
                  osiąga dokładnie <span className="text-rose-300 font-bold">3,144605511030</span>{' '}
                  średnicy (podczas gdy na dodatnio wygiętej kuli jest zawsze mniejszy od 3,14159).
                </p>
              </div>

              <div className="p-2.5 rounded-lg bg-amber-950/20 border border-amber-500/35 space-y-1">
                <div className="text-amber-300 font-bold">
                  2. Czego nie liczy model konsensusu, przyspawując Słońce w (0, 0, 0):
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Dla wybranego trybu prędkość postępowa Słońca wynosi{' '}
                  <span className="text-white font-bold">{sunSpeedKmS.toFixed(1)} km/s</span>, a
                  stosunek rzeczywistej drogi śrubowej Ziemi do średnicy jej orbity skacze do{' '}
                  <span className="text-amber-300 font-bold">{effectiveHelixPi.toFixed(4)}</span>:
                </p>
                <p className="text-slate-300 leading-relaxed">
                  • W ciągu <strong className="text-white">499 sekund</strong> (czas biegu światła ze
                  Słońca do Ziemi) samo Słońce ucieka z punktu emisji o{' '}
                  <span className="text-amber-300 font-bold">
                    {Math.round(sunFleeDuringLight499sKm).toLocaleString('pl-PL')} km
                  </span>{' '}
                  ({(sunFleeDuringLight499sKm / EARTH_RADIUS_KM).toFixed(1)} promieni Ziemi).
                </p>
                <p className="text-slate-300 leading-relaxed">
                  • W ciągu <strong className="text-white">1,282 sekundy</strong> (czas przelotu
                  cienia od Księżyca do gruntu Ziemi) cały układ Ziemia–Księżyc przesuwa się w
                  przestrzeni o{' '}
                  <span className="text-rose-300 font-bold">
                    {systemFleeDuringMoonShadow128sKm.toFixed(1)} km
                  </span>{' '}
                  (przy 220 km/s to 282,1 km, a przy 369,8 km/s aż 474,2 km — czyli cała szerokość
                  pasa zaćmienia całkowitego!). Model ze Słońcem przyspawanym w (0, 0, 0) całkowicie
                  wymazuje ten ruch, zakładając brak ośrodka w przestrzeni.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CZĘŚĆ VIII: INTERAKTYWNY RACHUNEK RÓŻNICOWY PIĘCIU ŁAT I POMIAR NIEDOMKNIĘCIA ORBIT (OD – DO) */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-amber-500/40 space-y-4">
        <div className="flex items-center gap-2 text-amber-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2">
          <Compass className="w-4 h-4 shrink-0" />
          <span>8. Interaktywny Rachunek Różnicowy Pięciu Łat oraz Pomiar Niedomknięcia Orbit i Stożka (Od – Do)</span>
        </div>

        {/* Wybór daty odniesienia do rachunku różnicowego */}
        <div className="p-3 rounded-xl border border-slate-800 bg-[#0D1322] flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400 uppercase text-[11px] mr-1">Chwila pomiaru:</span>
            {[
              { label: '2026-08-12 (Zaćmienie Słońca)', d: '2026-08-12', t: '17:46' },
              { label: '2026-03-03 (Zaćmienie Księżyca)', d: '2026-03-03', t: '11:34' },
              { label: '2024-04-08 (Teksas)', d: '2024-04-08', t: '18:18' },
              { label: 'Dzisiaj', d: toDateInputStr(new Date()), t: '12:00' },
            ].map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => {
                  setRefDateStr(q.d);
                  setRefTimeUtcStr(q.t);
                }}
                className={`px-2 py-1 rounded border cursor-pointer text-[11px] ${
                  refDateStr === q.d
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-cyan-400" />
            <input
              type="date"
              value={refDateStr}
              onChange={(e) => setRefDateStr(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-cyan-300"
            />
            <input
              type="time"
              value={refTimeUtcStr}
              onChange={(e) => setRefTimeUtcStr(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-cyan-300"
            />
          </div>
        </div>

        {/* Żywy rachunek różnicowy pięciu łat */}
        <div className="border border-cyan-500/40 bg-cyan-950/10 p-3.5 rounded-xl space-y-2.5">
          <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs uppercase">
            <Layers className="w-4 h-4 shrink-0" />
            <span>
              Rachunek Różnicowy Pięciu Łat na Wybranej Dacie ({toDateInputStr(referenceDate)} · {refTimeUtcStr})
            </span>
          </div>
          <ul className="space-y-2 font-mono text-[11px] text-slate-200">
            <li className="bg-slate-900/85 border border-slate-800 p-2.5 rounded-lg">
              <span className="text-rose-300 font-bold">
                Łata 1 — Sztuczna ściana mezosferyczna Ziemi w zaćmieniach Księżyca:
              </span>
              <div className="text-slate-300 mt-0.5">
                Czysta spłaszczona elipsoida Ziemi daje na orbicie Księżyca cień o promieniu{' '}
                <span className="text-emerald-300 font-bold">
                  {livePatchAudit.pureLunar.earthUmbraRadiusAtMoonKm.toFixed(1)} km
                </span>
                . Katalogowa kula 45 stopni z regułą Danjona 1/85 powiększa go do{' '}
                <span className="text-sky-300 font-semibold">
                  {livePatchAudit.danjonCatalogLunar.earthUmbraRadiusAtMoonKm.toFixed(1)} km
                </span>
                , a ściana Heralda i Sinnotta (+86,9 km wysokości) do{' '}
                <span className="text-rose-300 font-bold">
                  {livePatchAudit.heraldMesosphereLunar.earthUmbraRadiusAtMoonKm.toFixed(1)} km
                </span>{' '}
                (narzut +{livePatchAudit.lunarUmbraDiffHeraldVsPureKm.toFixed(1)} km, zmiana czasu fazy
                całkowitej o {livePatchAudit.lunarTotalDurDiffHeraldVsPureSec >= 0 ? '+' : ''}
                {livePatchAudit.lunarTotalDurDiffHeraldVsPureSec} s).
              </div>
            </li>

            <li className="bg-slate-900/85 border border-slate-800 p-2.5 rounded-lg">
              <span className="text-amber-300 font-bold">
                Łata 2 — Pompowanie promienia Słońca pod szerokość pasa cienia:
              </span>
              <div className="text-slate-300 mt-0.5">
                Czysta fotosfera{' '}
                <span className="text-emerald-300 font-bold">
                  {SUN_PHOTOSPHERE_IAU2015_KM.toLocaleString('pl-PL')} km
                </span>{' '}
                kontra stała Auwersa z 1891 r.{' '}
                <span className="text-sky-300 font-semibold">
                  {SUN_AUWERS_1891_RADIUS_KM.toLocaleString('pl-PL')} km
                </span>{' '}
                (+289,25 km) oraz widmo błyskowe{' '}
                <span className="text-rose-300 font-bold">
                  {SUN_FLASH_SPECTRUM_RADIUS_KM.toLocaleString('pl-PL')} km
                </span>{' '}
                (+521 km). Zmiana szerokości pasa dla wybranej chwili:{' '}
                <span className="text-amber-300 font-bold">
                  {livePatchAudit.solarWidthDiffCatalogVsPureKm >= 0 ? '+' : ''}
                  {livePatchAudit.solarWidthDiffCatalogVsPureKm} km
                </span>{' '}
                (katalog) oraz{' '}
                <span className="text-rose-300 font-bold">
                  {livePatchAudit.solarWidthDiffFlashVsPureKm >= 0 ? '+' : ''}
                  {livePatchAudit.solarWidthDiffFlashVsPureKm} km
                </span>{' '}
                (widmo błyskowe).
              </div>
            </li>

            <li className="bg-slate-900/85 border border-slate-800 p-2.5 rounded-lg">
              <span className="text-fuchsia-300 font-bold">
                Łata 3 — Podwójny promień Księżyca i przesunięcie środka figury:
              </span>
              <div className="text-slate-300 mt-0.5">
                Jedna bryła z pomiaru laserowego{' '}
                <span className="text-emerald-300 font-bold">
                  {MOON_LOLA_COM_RADIUS_KM.toFixed(3)} km
                </span>{' '}
                (przesunięcie figury względem środka masy {MOON_COM_COF_OFFSET_KM.toFixed(3)} km) kontra dwa
                różne promienie w tym samym zaćmieniu: półcień {MOON_SECAT5_PEN_RADIUS_KM.toFixed(3)} km i
                cień całkowity {MOON_VALLEY_RADIUS_KM.toFixed(3)} km (skok o{' '}
                {(MOON_SECAT5_PEN_RADIUS_KM - MOON_VALLEY_RADIUS_KM).toFixed(3)} km).
              </div>
            </li>

            <li className="bg-slate-900/85 border border-slate-800 p-2.5 rounded-lg">
              <span className="text-emerald-300 font-bold">
                Łata 4 — Tłumienie ciekłego jądra Księżyca i przeskok tablic ruchu:
              </span>
              <div className="text-slate-300 mt-0.5">
                Różnica położenia Księżyca w przestrzeni między wielomianami serii 440 (z członem tarcia
                płynnego jądra wyłączanym w serii 441) a szeregiem analitycznym Browna z 1954 roku wynosi w
                tej chwili{' '}
                <span className="text-cyan-300 font-bold">
                  {livePatchAudit.de440VsBrownMoonDiffKm.toFixed(2)} km
                </span>
                .
              </div>
            </li>

            <li className="bg-slate-900/85 border border-slate-800 p-2.5 rounded-lg">
              <span className="text-sky-300 font-bold">
                Łata 5 — Parabole obrotu Ziemi kontra rejestr pomiarowy:
              </span>
              <div className="text-slate-300 mt-0.5">
                Rejestr pomiarowy:{' '}
                <span className="text-emerald-300 font-bold">
                  {livePatchAudit.measuredDeltaTSec.toFixed(2)} s
                </span>{' '}
                · Katalog 2006: {livePatchAudit.cat2006DeltaTSec.toFixed(2)} s (przesunięcie{' '}
                {Math.abs(livePatchAudit.cat2006EastWestShiftKm).toFixed(2)} km) · Publikacja 1987:{' '}
                {livePatchAudit.rp1987DeltaTSec.toFixed(1)} s · Bez tabeli zegara: przesunięcie{' '}
                <span className="text-rose-300 font-bold">
                  {Math.abs(livePatchAudit.zeroDeltaTEastWestShiftKm).toFixed(1)} km
                </span>
                {livePatchAudit.isFutureDate
                  ? ` · Niepewność losowa Hubera: ±${livePatchAudit.huber1SigmaSec.toFixed(1)} s (±${livePatchAudit.huber1SigmaKm.toFixed(1)} km / ±${livePatchAudit.huber2SigmaKm.toFixed(1)} km).`
                  : '.'}
              </div>
            </li>
          </ul>
        </div>

        {/* Pomiar przedziału dat (Od – Do) */}
        <div className="p-3 rounded-xl border border-slate-800 bg-[#0D1322] flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400 uppercase text-[11px] mr-1">Badany przedział:</span>
            {(
              [
                { id: 'MOON_ORBIT', label: '1 Obieg Księżyca (27,32 d)' },
                { id: 'SYNODIC_MONTH', label: 'Od Nowiu do Nowiu (29,53 d)' },
                { id: 'EARTH_YEAR', label: '1 Rok Ziemi (365,26 d)' },
                { id: 'CUSTOM', label: 'Własny zakres (Od – Do)' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  preset === p.id
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {preset === 'CUSTOM' ? (
            <div className="flex flex-wrap items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-slate-400">Od:</span>
              <input
                type="date"
                value={customStartStr}
                onChange={(e) => setCustomStartStr(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-cyan-300"
              />
              <span className="text-slate-400">Do:</span>
              <input
                type="date"
                value={customEndStr}
                onChange={(e) => setCustomEndStr(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-cyan-300"
              />
            </div>
          ) : (
            <div className="text-[11px] text-slate-300">
              Zakres: <span className="text-cyan-300 font-semibold">{toDateInputStr(startDate)}</span> →{' '}
              <span className="text-cyan-300 font-semibold">{toDateInputStr(endDate)}</span> (
              {spanDays.toFixed(2)} doby)
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-slate-800 bg-[#07090E] rounded-xl p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-sky-400 font-bold text-xs uppercase">
              <Compass className="w-4 h-4 shrink-0" />
              <span>Niedomknięcie i Odchyłki Toru Ziemi</span>
            </div>
            <ul className="space-y-1.5 font-mono text-[11px] text-slate-300">
              <li>
                • Odchyłka Ziemi od stałej elipsy odniesienia:{' '}
                <span className="text-cyan-300 font-bold">
                  od {spanAudit.minEarthOrbitErrorKm.toLocaleString('pl-PL')} km do{' '}
                  {spanAudit.maxEarthOrbitErrorKm.toLocaleString('pl-PL')} km
                </span>{' '}
                (średnio {spanAudit.avgEarthOrbitErrorKm.toLocaleString('pl-PL')} km).
              </li>
              <li>
                • Wychylenie pionowe Ziemi względem płaszczyzny średniej:{' '}
                <span className="text-amber-300">
                  od {spanAudit.minEarthVerticalKm.toLocaleString('pl-PL')} km do +
                  {spanAudit.maxEarthVerticalKm.toLocaleString('pl-PL')} km
                </span>
                .
              </li>
              <li>
                • <strong className="text-rose-300">Luka po pełnym roku gwiazdowym:</strong> Ziemia nie wraca
                w punkt początkowy o{' '}
                <span className="text-rose-400 font-bold">
                  {spanAudit.earthLoopGapKm.toLocaleString('pl-PL')} km
                </span>
                .
              </li>
            </ul>
          </div>

          <div className="border border-slate-800 bg-[#07090E] rounded-xl p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-fuchsia-400 font-bold text-xs uppercase">
              <Moon className="w-4 h-4 shrink-0" />
              <span>Niedomknięcie i Rozrzut Toru Księżyca</span>
            </div>
            <ul className="space-y-1.5 font-mono text-[11px] text-slate-300">
              <li>
                • Odchyłka Księżyca od pojedynczej stałej elipsy:{' '}
                <span className="text-fuchsia-300 font-bold">
                  od {spanAudit.minMoonEllipseErrorKm.toLocaleString('pl-PL')} km do +
                  {spanAudit.maxMoonEllipseErrorKm.toLocaleString('pl-PL')} km
                </span>
                .
              </li>
              <li>
                • Zakres odległości Ziemia–Księżyc w badanym okresie:{' '}
                <span className="text-white font-semibold">
                  od {spanAudit.minMoonDistKm.toLocaleString('pl-PL')} km do{' '}
                  {spanAudit.maxMoonDistKm.toLocaleString('pl-PL')} km
                </span>
                .
              </li>
              <li>
                • <strong className="text-rose-300">Luka po 1 obiegu gwiazdowym (27,32 d):</strong> tor
                Księżyca pozostaje otwarty o{' '}
                <span className="text-rose-400 font-bold">
                  {spanAudit.moonLoopGapKm.toLocaleString('pl-PL')} km
                </span>
                .
              </li>
            </ul>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="border border-rose-500/40 bg-rose-950/15 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-rose-300 font-bold text-xs uppercase">
              <Flame className="w-4 h-4 shrink-0" />
              <span>Zasięg Czystego Stożka Cienia Księżyca</span>
            </div>
            <ul className="space-y-1.5 font-mono text-[11px] text-slate-200">
              <li>
                • Długość geometrycznego stożka cienia Księżyca (Słońce 695 700 km, Księżyc 1737,151 km):{' '}
                <span className="text-amber-300 font-bold">
                  od {spanAudit.minShadowConeLenKm.toLocaleString('pl-PL')} km do{' '}
                  {spanAudit.maxShadowConeLenKm.toLocaleString('pl-PL')} km
                </span>
                .
              </li>
              <li>
                • Odległość od środka Księżyca do powierzchni Ziemi:{' '}
                <span className="text-cyan-300 font-bold">
                  od {(spanAudit.minMoonDistKm - Math.round(EARTH_RADIUS_KM)).toLocaleString('pl-PL')} km do{' '}
                  {(spanAudit.maxMoonDistKm - Math.round(EARTH_RADIUS_KM)).toLocaleString('pl-PL')} km
                </span>
                .
              </li>
              <li>
                • Udział czasu, przez który stożek cienia całkowitego kończy się w przestrzeni przed dolotem
                do Ziemi:{' '}
                <span className="text-rose-300 font-bold">{spanAudit.shortfallPercent}% badanego okresu</span>.
              </li>
            </ul>
          </div>

          <div className="border border-amber-500/35 bg-amber-950/15 rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-xs uppercase">
              <Sun className="w-4 h-4 shrink-0" />
              <span>Założenie Nieruchomego Słońca w Punkcie (0, 0, 0)</span>
            </div>
            <p className="font-mono text-[11px] text-slate-200 leading-relaxed">
              W całym silniku efemeryd środek Słońca spoczywa nieruchomo w punkcie zerowym, podczas gdy przy
              deklarowanej w astronomii prędkości postępowej około 220 km/s w ciągu {spanDays.toFixed(1)} doby
              układ przemieszcza się o{' '}
              <span className="text-amber-300 font-bold">
                {spanAudit.sunTravelIgnoredKm.toLocaleString('pl-PL')} km
              </span>{' '}
              po otwartej śrubie przestrzennej — a przy prędkości względem tła kosmicznego (369,8 km/s) aż o{' '}
              <span className="text-rose-300 font-bold">
                {Math.round(spanDays * 86400 * 369.82).toLocaleString('pl-PL')} km
              </span>
              .
            </p>
          </div>
        </div>
      </section>

      {/* SEKCJA FUNDAMENTOWA Z OBU DOKUMENTÓW BAZOWYCH: BRAK ORBITY WĘZŁÓW, PARALAKSA SFERY NIEBIESKIEJ I SKALA CZASU PO 2027 */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-emerald-500/40 space-y-4">
        <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2">
          <BookOpen className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>
            Wnioski Konstrukcyjne z Dokumentów Fundamentowych: Węzły Kierunkowe, Geocentryczna Sfera Niebieska i Cezura UTC 2027
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs text-slate-300 leading-relaxed">
          <div className="p-3.5 rounded-xl bg-[#070A12] border border-emerald-500/30 space-y-2">
            <div className="font-bold text-emerald-300 uppercase text-[11px] tracking-wide">
              1. Węzły to oś kierunkowa, a nie osobna orbita bryłowa
            </div>
            <p>
              Zgodnie z Rozdziałem 3 <em>Specyfikacji Obliczeń Astronomiczno-Astrologicznych</em> Węzeł
              Północny i Południowy nie posiadają własnej promieniowej trajektorii przestrzennej: są wyznaczane
              wyłącznie jako <strong className="text-white">kierunkowa linia przecięcia</strong> chwilowej
              płaszczyzny momentu pędu Księżyca z płaszczyzną ekliptyki (<span className="font-mono text-emerald-300">β = 0°</span>),
              cofająca się wstecznie w cyklu <span className="font-mono text-emerald-300">18,61 roku</span>{' '}
              (<span className="font-mono">-0,05295°/dobę</span>).
            </p>
            <p>
              Ponieważ miesiąc smoczy między dwoma przebiciami ekliptyki (<span className="font-mono text-sky-300">27,2122 doby</span>,
              liczonymi metodą Brenta dla <span className="font-mono">β(t) = 0</span>) jest krótszy od obiegu
              gwiazdowego (<span className="font-mono text-sky-300">27,3217 doby</span>), a linia apsyd wędruje
              naprzód w cyklu <span className="font-mono">8,85 roku</span>, rzeczywista droga Księżyca w przestrzeni
              jest zawsze otwartą spiralą, a zielony okrąg ekliptyki pełni wyłącznie rolę koła odniesienia płaszczyzny{' '}
              <span className="font-mono">β = 0°</span>.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#070A12] border border-sky-500/30 space-y-2">
            <div className="font-bold text-sky-300 uppercase text-[11px] tracking-wide">
              2. Geocentryczna Sfera Niebieska kontra pinezka na powierzchni globu
            </div>
            <p>
              Geocentryczna sfera niebieska (wyśrodkowana w centrum Ziemi, na której klasycznie definiuje się
              Równik Niebieski, Horyzont Astronomiczny oraz sześć biegunów osi lokalnych{' '}
              <span className="font-mono text-sky-200">MC/IC, ASC/DSC, VTX/AVTX</span>) rozbiega się z rzeczywistym
              promieniem wzroku obserwatora stojącego w pinezce GPS na elipsoidzie{' '}
              <span className="font-mono">a = 6378,137 km</span>.
            </p>
            <p>
              Dla bliskiego Księżyca (<span className="font-mono">~60 R⊕</span>) przesunięcie oka ze środka globu na
              jego powierzchnię odchyla pozorny kierunek tarczy Księżyca aż o{' '}
              <strong className="text-amber-300">~1° paralaksy poziomej (57′–61′)</strong>, przesuwa rzeźbę gór i
              dolin na krawędzi Księżyca o około <span className="font-mono text-amber-300">30 km</span> (libracja
              topocentryczna), a bliskie puste ognisko elipsy (<span className="font-mono">2·a·e ≈ 42 000 km</span>)
              oddziela kątowo od apogeum (<span className="font-mono">~405 000 km</span>) aż o{' '}
              <strong className="text-rose-300">8,7°</strong>.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#070A12] border border-amber-500/30 space-y-2">
            <div className="font-bold text-amber-300 uppercase text-[11px] tracking-wide">
              3. Rozdział zegara orbitalnego TT/TDB od obrotu Ziemi UT1 po maju 2027
            </div>
            <p>
              Jak wykazano w Rozdziale 2 <em>Fizyczno-Geometrycznego Modelu Zaćmień 1900–2100</em>, decyzja
              Konferencji Generalnej Miar (CGPM/BIPM) znosi sekundy przestępne w cywilnym czasie{' '}
              <span className="font-mono text-white">UTC</span> ze skutkiem od{' '}
              <strong className="text-amber-300">20 maja 2027 roku</strong>, powiększając dopuszczalny rozjazd{' '}
              <span className="font-mono">|UT1 − UTC|</span> z <span className="font-mono">0,9 s</span> do{' '}
              <span className="font-mono">3600 s</span>.
            </p>
            <p>
              Każda <span className="font-mono text-white">1 sekunda</span> rozbieżności kąta obrotu Ziemi{' '}
              <span className="font-mono">ΔT = TT − UT1</span> obraca glob pod stożkiem cienia o{' '}
              <span className="font-mono text-cyan-300">465,10 m</span> na równiku oraz o{' '}
              <span className="font-mono text-cyan-300">285,47 m</span> na szerokości Warszawy (
              <span className="font-mono">52,23°</span>), a sam zrealizowany błąd katalogowej paraboli z 2006 roku
              osiągnął we wrześniu 2026 roku już <strong className="text-rose-300">5,89–6,31 sekundy</strong> (około{' '}
              <span className="font-mono">2,8 km</span> przesunięcia pasa na równiku).
            </p>
          </div>
        </div>
      </section>

      {onOpenLightOptics && (
        <div className="p-4 rounded-2xl bg-slate-950 border border-rose-500/35 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-rose-200">
              Ciąg dalszy działu Optyka i Zgrzyty Teorii
            </div>
            <p className="text-[11px] text-slate-400 m-0">
              Przejdź do zestawienia ośrodków materialnych, wniosków z książki o soczewce magnetycznej (z przyciskami do eksperymentów w dziale Pola Magnetyczne) oraz katalogu 32 wątków OTW.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenLightOptics}
            className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/70 text-rose-100 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
          >
            Otwórz: Światło, Ośrodki i Katalog OTW →
          </button>
        </div>
      )}
    </div>
  );
};
