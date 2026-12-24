import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Droplets,
  Eye,
  Layers,
  MapPin,
  Orbit,
  Ruler,
  Scale,
  Sparkles,
} from 'lucide-react';
import {
  GLEASON_DISK_DIAMETER_KM,
  GLEASON_HOLE_RADIUS_KM,
  GLEASON_MAX_RADIUS_KM,
  decToGoldenDiskRadius,
} from '../narzedzia/teksturaDyskuZiemi';
import {
  GREEN_TORUS_MAJOR_R,
  GREEN_TORUS_TUBE_R,
  HOURGLASS_APEX_Y,
  HOURGLASS_NECK_Y,
  LILITH_CORRIDOR_R,
  LILITH_CORRIDOR_Y_SWING,
  MOON_CORRIDOR_R_MID,
  MOON_CORRIDOR_R_SWING,
  MOON_CORRIDOR_Y_MID,
  MOON_CORRIDOR_Y_SWING,
  OBLIQUITY_DEG,
  R_EARTH_DISK,
  SUN_CORRIDOR_R_MID,
  SUN_CORRIDOR_R_SWING,
  SUN_CORRIDOR_Y_MID,
  SUN_CORRIDOR_Y_SWING,
} from '../narzedzia/wysokosciLeja';
import { SUB_DISK_CORE_BASE_Y } from '../narzedzia/slownikModelu';

export interface GeometryDimensionsViewProps {
  lat: number;
  lon: number;
  cityName: string;
  onSelectLocation?: (lat: number, lon: number, label: string) => void;
  onJumpTo3D?: () => void;
  embeddedInLogic?: boolean;
}

interface ReferenceParallelZone {
  id: string;
  shortLabel: string;
  name: string;
  lat: number;
  lon: number;
  roleNote: string;
}

const KM_PER_SCENE_UNIT = GLEASON_MAX_RADIUS_KM / R_EARTH_DISK; // 2 354,705882 km na 1 jedn. sceny
const SCENE_UNITS_PER_1000_KM = 1000 / KM_PER_SCENE_UNIT; // 0,4246815 jedn. na 1 000 km
const KM_PER_DEG_MERIDIAN = GLEASON_MAX_RADIUS_KM / 180; // 111,194444 km na 1°
const UNITS_PER_DEG_MERIDIAN = R_EARTH_DISK / 180; // 0,04722222 jedn. na 1°
const EQUATOR_RADIUS_KM = GLEASON_MAX_RADIUS_KM * 0.5; // 10 007,50 km
const SUB_ICE_CHALICE_RADIUS_KM = 445; // Podlodowy Kielich Elektromagnetyczny (do 86° Pn.)
const PHI_GOLDEN = (1 + Math.sqrt(5)) / 2; // 1,6180339887
const INV_PHI = 1 / PHI_GOLDEN; // 0,6180339887
const INV_PHI2 = INV_PHI * INV_PHI; // 0,3819660113
const INV_PHI3 = INV_PHI2 * INV_PHI; // 0,2360679775
const INV_PHI4 = INV_PHI2 * INV_PHI2; // 0,1458980338
const R_PHI1_SPHERE = R_EARTH_DISK * PHI_GOLDEN; // 13,7533 jedn. (32 384,96 km)
const R_PHI2_SPINDLE = R_EARTH_DISK * PHI_GOLDEN * PHI_GOLDEN; // 22,2533 jedn. (52 399,96 km)
const R_PHI3_ERGOSPHERE = R_PHI2_SPINDLE * PHI_GOLDEN; // 36,0066 jedn. (84 784,92 km)
const R_CENTRAL_HORN_TORUS = 3.6966;
const GOLDEN_SCALED_DISK_RADIUS_KM = 5212.64 / INV_PHI3; // 22 081,10 km (średnica 44 162,20 km przy zachowaniu pasa 5 212,64 km)
const STANDARD_GRAVITY_MS2 = 9.80665;

const REFERENCE_ZONES: ReferenceParallelZone[] = [
  {
    id: 'eye',
    shortLabel: 'Oko Północy · 89,46° Pn.',
    name: 'Otwarte Oko Osi Północnej (60 km)',
    lat: 89.46,
    lon: 0,
    roleNote: 'Krawędź centralnego otworu osi północnej (promień 0–60 km, średnica 120 km, obwód 377 km)',
  },
  {
    id: 'chalice',
    shortLabel: 'Kielich · 86,00° Pn.',
    name: 'Podlodowy Kielich Wirowo-Elektromagnetyczny (445 km)',
    lat: 86.0,
    lon: 0,
    roleNote: 'Gardziel otwartych linii pola i prądów zorzowych pod pakiem lodowym (60–445 km, 4° od osi)',
  },
  {
    id: 'greenland',
    shortLabel: 'Grenlandia Pn. · 83,66° Pn.',
    name: 'Granica Najbliższego Stałego Lądu (północny kraniec Grenlandii)',
    lat: 83.66,
    lon: -34.0,
    roleNote: 'Granica czystego arktycznego basenu lodowo-wodnego wokół osi (promień 705 km, średnica 1 410 km)',
  },
  {
    id: 'arctic',
    shortLabel: 'Koło Podb. Pn. · 66,56° Pn.',
    name: 'Koło Podbiegunowe Północne',
    lat: 90 - OBLIQUITY_DEG,
    lon: 0,
    roleNote: 'Granica dnia i nocy polarnej na północy oraz otwarta gardziel wrzeciona zewnętrznego (1,1069 jedn.)',
  },
  {
    id: 'warsaw',
    shortLabel: 'Warszawa · 52,23° Pn.',
    name: 'Warszawa (punkt odniesienia w Polsce)',
    lat: 52.2297,
    lon: 21.0122,
    roleNote: 'Punkt kontrolny w Polsce (wydłużenie obwodowe 1,076×; dla pełnego 52,00° Pn. w generatorze r = 4 225 km i obwód 24 645 km)',
  },
  {
    id: 'poland52',
    shortLabel: 'Pas Polski · 52,00° Pn.',
    name: 'Równoleżnik 52° Pn. (linia Poznań – Warszawa z generatora mapy)',
    lat: 52.0,
    lon: 19.0,
    roleNote: 'Wiersz kontrolny z generatora kartograficznego: promień 4 225 km, obwód rysunkowy 26 549 km, w terenie 24 645 km',
  },
  {
    id: 'cancer',
    shortLabel: 'Zwrotnik Raka · 23,44° Pn.',
    name: 'Zwrotnik Raka (przesilenie letnie Słońca)',
    lat: OBLIQUITY_DEG,
    lon: 0,
    roleNote: 'Północny zwrot korytarza Słońca (21.06 — najwyższe piętro +3,88 jedn. / +9 136 km; styk wrzeciona Werteksu z torusem rogowym na Złotym Dysku)',
  },
  {
    id: 'equator',
    shortLabel: 'Równik · 0,00°',
    name: 'Równik Ziemi (połowa promienia tarczy)',
    lat: 0.0,
    lon: 0,
    roleNote: 'Dokładna połowa promienia tarczy (4,2500 jedn. / 10 007,50 km) — talia równikowego wrzeciona Werteksu i środek rampy Słońca (+2,40 jedn. / +5 651 km)',
  },
  {
    id: 'capricorn',
    shortLabel: 'Zwrotnik Koziorożca · 23,44° Pd.',
    name: 'Zwrotnik Koziorożca (przesilenie zimowe Słońca)',
    lat: -OBLIQUITY_DEG,
    lon: 0,
    roleNote: 'Południowy zwrot korytarza Słońca (21.12 — najniższe piętro +0,92 jedn. / +2 166 km, o 6 970 km niżej niż latem; obwód lokalny identyczny jak na Raku)',
  },
  {
    id: 'australia',
    shortLabel: 'Australia · 33,00° Pd.',
    name: 'Pas Australii (linia Perth – Sydney)',
    lat: -33.0,
    lon: 151.21,
    roleNote: 'Wydłużenie metra obwodowego 2,56× (8 360 km rysunkowych na rozpiętości kontynentu mieści się w 3 290 lokalnych kilometrach drogowych)',
  },
  {
    id: 'horn',
    shortLabel: 'Przylądek Horn · 56,00° Pd.',
    name: 'Przylądek Horn (południowy kraniec Ameryki Południowej)',
    lat: -56.0,
    lon: -67.27,
    roleNote: 'Kraniec lądów przed Prądem Okołoantarktycznym — korytarz dalekich przelotów południowych (wydłużenie obwodowe 4,56×)',
  },
  {
    id: 'antarctic_circle',
    shortLabel: 'Koło Podb. Pd. · 66,56° Pd.',
    name: 'Koło Podbiegunowe Południowe',
    lat: -(90 - OBLIQUITY_DEG),
    lon: 0,
    roleNote: 'Próg antarktycznego kanału falowodowego i wejście zewnętrznej kopuły trzeciej potęgi złotego podziału (obwód lokalny 15 923 km jak na Kole Podb. Pn.)',
  },
  {
    id: 'antarctic_rim',
    shortLabel: 'Korona Antarktydy · 90,00° Pd.',
    name: 'Korona Horyzontu na obrzeżu Antarktydy',
    lat: -90.0,
    lon: 0,
    roleNote: 'Zewnętrzny rant wklęsłej misy (promień 20 015 km / 8,50 jedn., wznios wody +108,61 km przy stałym przyspieszeniu i +108,65 km przy zmiennym ciągu)',
  },
];

function fmtInt(value: number): string {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
}

function fmtDec(value: number, digits = 2): string {
  const fixed = value.toFixed(digits);
  const [intPart, decPart] = fixed.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  return decPart ? `${grouped},${decPart}` : grouped;
}

/**
 * Zmienny ciąg pionowy od środka arktycznego (9,832 m/s²), przez pas równika (9,780 m/s²), po obrzeże południowe (9,825 m/s²).
 */
export function getVerticalPullMS2(rKm: number): number {
  if (rKm <= EQUATOR_RADIUS_KM) {
    const u = Math.max(0, Math.min(1, rKm / EQUATOR_RADIUS_KM));
    const bell = Math.sin(u * Math.PI * 0.5);
    return 9.832 - (9.832 - 9.78) * bell * bell;
  }
  const uSouth = Math.max(0, Math.min(1, (rKm - EQUATOR_RADIUS_KM) / EQUATOR_RADIUS_KM));
  const bellSouth = Math.sin(uSouth * Math.PI * 0.5);
  return 9.78 + (9.825 - 9.78) * bellSouth * bellSouth;
}

/** Okres obrotu gwiazdowego: 23 h 56 min 04,0905 s = 86 164,0905 s */
const SIDEREAL_ROTATION_SEC = 86164.0905;
const SIDEREAL_OMEGA_RAD_S = (2 * Math.PI) / SIDEREAL_ROTATION_SEC;
const SIDEREAL_OMEGA_SQ = SIDEREAL_OMEGA_RAD_S * SIDEREAL_OMEGA_RAD_S;

/**
 * Całkuje profil wklęsłej misy hydrostatycznej dz/dr = ω² · r / g(r) ze zmiennym ciągiem pionowym getVerticalPullMS2(rKm)
 * przy obrocie gwiazdowym 23 h 56 min 04,0905 s.
 */
export function computeHydrostaticDishRiseKm(rTargetKm: number): number {
  const rClamped = Math.max(0, Math.min(GLEASON_MAX_RADIUS_KM, rTargetKm));
  if (rClamped <= 1e-6) return 0;
  const N_STEPS = 64;
  const drKm = rClamped / N_STEPS;
  let sumKm = 0;
  for (let i = 0; i < N_STEPS; i++) {
    const rA = i * drKm;
    const rB = (i + 1) * drKm;
    const rM = 0.5 * (rA + rB);
    const fA = (SIDEREAL_OMEGA_SQ * (rA * 1000)) / getVerticalPullMS2(rA);
    const fM = (SIDEREAL_OMEGA_SQ * (rM * 1000)) / getVerticalPullMS2(rM);
    const fB = (SIDEREAL_OMEGA_SQ * (rB * 1000)) / getVerticalPullMS2(rB);
    sumKm += (drKm / 6) * (fA + 4 * fM + fB);
  }
  return sumKm;
}

/**
 * Zamknięty wzór paraboliczny z Generatora Kartograficznego przy stałym przyspieszeniu odniesienia 9,80665 m/s²
 * (daje dokładnie +1,84 km na 66,56° Pn., +27,15 km na Równiku, +82,16 km na 66,56° Pd. i +108,61 km na rancie).
 */
function computeUniformGravityDishRiseKm(rTargetKm: number): number {
  const rMeters = Math.max(0, Math.min(GLEASON_MAX_RADIUS_KM, rTargetKm)) * 1000;
  return (0.5 * SIDEREAL_OMEGA_SQ * rMeters * rMeters) / STANDARD_GRAVITY_MS2 / 1000;
}

function evaluateParallelMetrics(latDeg: number) {
  const clampedLat = Math.max(-90, Math.min(90, latDeg));
  const rFrac = (90 - clampedLat) / 180; // 0..1 w siatce liniowej
  const rKm = rFrac * GLEASON_MAX_RADIUS_KM;
  const dMapKm = rKm * 2;
  const rUnits = rFrac * R_EARTH_DISK;

  const localG = getVerticalPullMS2(rKm);
  const waterRiseKm = computeHydrostaticDishRiseKm(rKm);
  const waterRiseUniformKm = computeUniformGravityDishRiseKm(rKm);
  const airChordKm = Math.hypot(rKm, waterRiseUniformKm);

  const slopeTan = (SIDEREAL_OMEGA_SQ * (rKm * 1000)) / localG;
  const slopeDeg = (Math.atan(slopeTan) * 180) / Math.PI;
  const slopeMetersPerKm = slopeTan * 1000;

  const drawingCircKm = 2 * Math.PI * rKm;
  const latRad = (clampedLat * Math.PI) / 180;
  const cosLat = Math.max(0, Math.cos(latRad));
  const localTerrainCircKm = GLEASON_DISK_DIAMETER_KM * cosLat;
  const meterStretchFactor =
    localTerrainCircKm > 25 ? drawingCircKm / localTerrainCircKm : null;

  // Szerokość pojedynczej piętnastostopniowej strefy czasowej (1 godzina zegarowa = 1/24 obwodu)
  const timeZone15DrawingKm = drawingCircKm / 24;
  const timeZone15LocalKm = localTerrainCircKm / 24;

  // Pozycja tego samego równoleżnika po nieliniowym przekształceniu Złotego Dysku (operator Padégo)
  const phiFrac = decToGoldenDiskRadius(clampedLat, 1.0);
  const phiRadiusSameDiskKm = phiFrac * GLEASON_MAX_RADIUS_KM;
  const phiRadiusUnits = phiFrac * R_EARTH_DISK;
  const phiDeltaKm = phiRadiusSameDiskKm - rKm;
  const phiRadiusScaled44kKm = phiFrac * GOLDEN_SCALED_DISK_RADIUS_KM;

  // Wysokość sklepienia wewnętrznego turkusowego torusa rogowego (4,25 × 4,25) nad tym równoleżnikiem
  const drTorus = rUnits - GREEN_TORUS_MAJOR_R;
  const sqTorus = GREEN_TORUS_TUBE_R * GREEN_TORUS_TUBE_R - drTorus * drTorus;
  const greenTorusCeilUnits = sqTorus > 0 ? Math.sqrt(sqTorus) : 0;
  const greenTorusCeilKm = greenTorusCeilUnits * KM_PER_SCENE_UNIT;

  return {
    latDeg: clampedLat,
    rFrac,
    rKm,
    dMapKm,
    rUnits,
    waterRiseKm,
    waterRiseUniformKm,
    airChordKm,
    slopeDeg,
    slopeMetersPerKm,
    drawingCircKm,
    localTerrainCircKm,
    meterStretchFactor,
    timeZone15DrawingKm,
    timeZone15LocalKm,
    phiFrac,
    phiRadiusSameDiskKm,
    phiRadiusUnits,
    phiDeltaKm,
    phiRadiusScaled44kKm,
    localG,
    greenTorusCeilUnits,
    greenTorusCeilKm,
  };
}

export function GeometryDimensionsView({
  lat: appLat,
  lon: appLon,
  cityName,
  onSelectLocation,
  onJumpTo3D,
  embeddedInLogic = false,
}: GeometryDimensionsViewProps) {
  const [dishModelMode, setDishModelMode] = useState<'uniform_10861' | 'variable_10865'>('uniform_10861');

  const activeMetrics = useMemo(() => evaluateParallelMetrics(appLat), [appLat]);
  const equatorMetrics = useMemo(() => evaluateParallelMetrics(0), []);
  const cancerMetrics = useMemo(() => evaluateParallelMetrics(OBLIQUITY_DEG), []);
  const capricornMetrics = useMemo(() => evaluateParallelMetrics(-OBLIQUITY_DEG), []);
  const arcticMetrics = useMemo(() => evaluateParallelMetrics(90 - OBLIQUITY_DEG), []);
  const antarcticMetrics = useMemo(() => evaluateParallelMetrics(-(90 - OBLIQUITY_DEG)), []);
  const rimMetrics = useMemo(() => evaluateParallelMetrics(-90), []);

  const allZonesData = useMemo(
    () => REFERENCE_ZONES.map((zone) => ({ zone, metrics: evaluateParallelMetrics(zone.lat) })),
    []
  );

  const pickRise = (m: ReturnType<typeof evaluateParallelMetrics>) =>
    dishModelMode === 'uniform_10861' ? m.waterRiseUniformKm : m.waterRiseKm;

  const crossSection = useMemo(() => {
    const W = 820;
    const cx = W / 2;
    const halfSpanPx = 350;
    const baseY = 178;
    const visualMaxRisePx = 94;

    const holePx = Math.max(4, (GLEASON_HOLE_RADIUS_KM / GLEASON_MAX_RADIUS_KM) * halfSpanPx);
    const chalicePx = Math.max(
      holePx + 10,
      (SUB_ICE_CHALICE_RADIUS_KM / GLEASON_MAX_RADIUS_KM) * halfSpanPx
    );

    const maxHydroRiseKm = Math.max(
      1e-3,
      dishModelMode === 'uniform_10861' ? rimMetrics.waterRiseUniformKm : rimMetrics.waterRiseKm
    );
    const evalRise = (r: number) =>
      dishModelMode === 'uniform_10861'
        ? computeUniformGravityDishRiseKm(r)
        : computeHydrostaticDishRiseKm(r);

    const buildParabolaSide = (dir: 1 | -1, yOffsetPx = 0) => {
      const pts: string[] = [];
      const N = 48;
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        const rKm =
          GLEASON_HOLE_RADIUS_KM + u * (GLEASON_MAX_RADIUS_KM - GLEASON_HOLE_RADIUS_KM);
        const frac = rKm / GLEASON_MAX_RADIUS_KM;
        const riseFrac = evalRise(rKm) / maxHydroRiseKm;
        const x = cx + dir * frac * halfSpanPx;
        const y = baseY + yOffsetPx - riseFrac * visualMaxRisePx;
        pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      return pts.join(' ');
    };

    const eqFrac = 0.5;
    const eqY = baseY - (evalRise(EQUATOR_RADIUS_KM) / maxHydroRiseKm) * visualMaxRisePx;

    const cancerFrac = cancerMetrics.rFrac;
    const cancerY = baseY - (evalRise(cancerMetrics.rKm) / maxHydroRiseKm) * visualMaxRisePx;

    const capFrac = capricornMetrics.rFrac;
    const capY = baseY - (evalRise(capricornMetrics.rKm) / maxHydroRiseKm) * visualMaxRisePx;

    const activeFrac = activeMetrics.rFrac;
    const activeY = baseY - (evalRise(activeMetrics.rKm) / maxHydroRiseKm) * visualMaxRisePx;

    return {
      cx,
      halfSpanPx,
      baseY,
      visualMaxRisePx,
      holePx,
      chalicePx,
      leftDishPath: buildParabolaSide(-1, 0),
      rightDishPath: buildParabolaSide(1, 0),
      leftWaterPath: buildParabolaSide(-1, -5),
      rightWaterPath: buildParabolaSide(1, -5),
      eqLeftX: cx - eqFrac * halfSpanPx,
      eqRightX: cx + eqFrac * halfSpanPx,
      eqY,
      cancerRightX: cx + cancerFrac * halfSpanPx,
      cancerY,
      capRightX: cx + capFrac * halfSpanPx,
      capY,
      activeLeftX: cx - activeFrac * halfSpanPx,
      activeRightX: cx + activeFrac * halfSpanPx,
      activeY,
    };
  }, [
    activeMetrics.rFrac,
    activeMetrics.rKm,
    cancerMetrics.rFrac,
    cancerMetrics.rKm,
    capricornMetrics.rFrac,
    capricornMetrics.rKm,
    dishModelMode,
    rimMetrics.waterRiseKm,
    rimMetrics.waterRiseUniformKm,
  ]);

  const content = (
    <div className={embeddedInLogic ? 'space-y-6 pb-8' : 'max-w-7xl mx-auto space-y-6 pb-12'}>
      {/* NAGŁÓWEK DZIAŁU WYMIARÓW, ZWROTNIKÓW I PRZELICZNIKÓW */}
      <section className="p-5 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border border-indigo-500/45 shadow-xl flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 max-w-4xl">
          <div className="flex items-center gap-2 text-xs font-mono text-indigo-300 uppercase tracking-wide">
            <Ruler className="w-4 h-4 shrink-0" />
            <span>
              Kompletna Księga Wymiarów, Zwrotników, Przeliczników Skali i Złotego Podziału (1 : 1)
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Wymiary Wklęsłego Dysku Ziemi, Obliczenia Zwrotników, Bryły Polowe i Diagnostyka Mapy
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed m-0">
            Pełne zestawienie i porównanie wszystkich miar z{' '}
            <strong className="text-teal-300">Generatora Kartograficznego Wklęsłego Dysku Ziemi</strong>,
            silnika przestrzennego aplikacji oraz raportu{' '}
            <strong className="text-indigo-200">
              Audyt Matematyczno-Fizyczny Symulatora Optycznego
            </strong>
            : promień całkowity <strong className="font-mono text-white">20 015,00 km</strong> (
            <strong className="font-mono text-cyan-300">8,5000 jedn.</strong>), średnica{' '}
            <strong className="font-mono text-white">40 030,00 km</strong> (
            <strong className="font-mono text-cyan-300">17,0000 jedn.</strong>), stały krok południkowy{' '}
            <strong className="font-mono text-amber-300">111,1944 km na 1°</strong>, policzone do końca
            parametry obu zwrotników i kół podbiegunowych, porównanie rzutów kulistej sfery ze złotym
            podziałem oraz wszystkie brakujące przeliczniki optyczne i atmosferyczne.
          </p>
        </div>

        {onJumpTo3D && (
          <button
            type="button"
            onClick={onJumpTo3D}
            className="px-4 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/50 text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Compass className="w-4 h-4 text-cyan-300" />
            <span>Pokaż na Dysku Przestrzennym ({cityName})</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        )}
      </section>

      {/* SEKCJA 1: WSZYSTKIE STAŁE BAZOWE I PRZELICZNIKI JEDNOSTEK MODELU */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-cyan-500/35 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm uppercase tracking-wide">
            <Scale className="w-4 h-4 shrink-0" />
            <span>1. Główne Stałe Wymiarowe i Przeliczniki Jednostek Sceny na Kilometry</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
            <span className="text-slate-400">Wariant całki wzniosu misy:</span>
            <button
              type="button"
              onClick={() => setDishModelMode('uniform_10861')}
              className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                dishModelMode === 'uniform_10861'
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-bold'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              Stałe 9,80665 m/s² (+108,61 km — Generator Mapy)
            </button>
            <button
              type="button"
              onClick={() => setDishModelMode('variable_10865')}
              className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                dishModelMode === 'variable_10865'
                  ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-bold'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              Zmienne g(r) 9,832..9,780..9,825 m/s² (+108,65 km)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div className="bg-slate-900/85 border border-slate-800 rounded-xl p-4 space-y-1.5">
            <div className="text-[11px] font-mono text-cyan-400 uppercase">
              1 · Przelicznik Jednostki Sceny
            </div>
            <div className="text-lg font-mono font-bold text-white">
              1 jedn. = {fmtDec(KM_PER_SCENE_UNIT, 4)} km
            </div>
            <div className="text-xs font-mono text-cyan-200">
              1 000 km = {fmtDec(SCENE_UNITS_PER_1000_KM, 6)} jedn.
            </div>
            <p className="text-[11px] text-slate-400 leading-snug pt-1 m-0">
              Promień tarczy: 8,5000 jedn. = 20 015,00 km · Średnica: 17,0000 jedn. = 40 030,00 km · Obwód rantu: 53,4071 jedn. = 125 758,0 km.
            </p>
          </div>

          <div className="bg-slate-900/85 border border-slate-800 rounded-xl p-4 space-y-1.5">
            <div className="text-[11px] font-mono text-amber-400 uppercase">
              2 · Krok Południkowy (Północ–Południe)
            </div>
            <div className="text-lg font-mono font-bold text-amber-300">
              1° = {fmtDec(KM_PER_DEG_MERIDIAN, 4)} km
            </div>
            <div className="text-xs font-mono text-slate-300">
              1° = {fmtDec(UNITS_PER_DEG_MERIDIAN, 6)} jedn. · 1&apos; = 1,8532 km · 1&quot; = 30,89 m
            </div>
            <p className="text-[11px] text-slate-400 leading-snug pt-1 m-0">
              W siatce równoodległościowej krok północ–południe jest stały od Oka Północy do Korony Antarktydy; Równik leży w połowie (10 007,50 km = 4,2500 jedn.).
            </p>
          </div>

          <div className="bg-slate-900/85 border border-slate-800 rounded-xl p-4 space-y-1.5">
            <div className="text-[11px] font-mono text-emerald-400 uppercase">
              3 · Obrót Gwiazdowy i Misa Oceanów
            </div>
            <div className="text-lg font-mono font-bold text-emerald-300">
              +{fmtDec(pickRise(rimMetrics), 2)} km na rancie
            </div>
            <div className="text-xs font-mono text-slate-300">
              0,04612 jedn. · Równik: +{fmtDec(pickRise(equatorMetrics), 2)} km · Korona lodu: +{fmtDec(pickRise(rimMetrics) + 4.5, 2)} km
            </div>
            <p className="text-[11px] text-slate-400 leading-snug pt-1 m-0">
              Okres gwiazdowy 23 h 56 min 04,0905 s (86 164,0905 s, prędkość kątowa 0,0000729212 rad/s). Różnica między stałym a zmiennym g(r) wynosi zaledwie 40 m na 20 015 km!
            </p>
          </div>

          <div className="bg-slate-900/85 border border-slate-800 rounded-xl p-4 space-y-1.5">
            <div className="text-[11px] font-mono text-sky-400 uppercase">
              4 · Dwustopniowa Oś Północna
            </div>
            <div className="text-lg font-mono font-bold text-sky-300">
              Oko 60 km · Kielich 445 km
            </div>
            <div className="text-xs font-mono text-slate-300">
              0,0255 jedn. (89,46° Pn.) · 0,1890 jedn. (86,00° Pn.)
            </div>
            <p className="text-[11px] text-slate-400 leading-snug pt-1 m-0">
              Otwarte Oko Północy (Ø 120 km, obwód 377 km), Podlodowy Kielich (Ø 890 km, obwód 2 795 km) oraz pierwszy stały ląd Grenlandii na 705 km (83,66° Pn.).
            </p>
          </div>
        </div>
      </section>

      {/* SEKCJA 2: PRZEKRÓJ POPRZECZNY MISY + PEŁNY ODCZYT DLA BIEŻĄCEGO MIEJSCA */}
      <section className="bg-slate-950/95 border border-slate-800 rounded-2xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-cyan-400 flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5" />
              <span>
                2. Przekrój Poprzeczny Wklęsłej Misy ze Znacznikami Zwrotników (23,44° Pn. / 0° / 23,44° Pd.)
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
              Aktywne miejsce z lewego panelu:{' '}
              <span className="text-cyan-300 font-mono">
                {cityName} ({fmtDec(Math.abs(appLat), 2)}° {appLat >= 0 ? 'Pn.' : 'Pd.'},{' '}
                {fmtDec(Math.abs(appLon), 2)}° {appLon >= 0 ? 'Wsch.' : 'Zach.'})
              </span>
            </h3>
          </div>

          <div className="text-xs font-mono text-emerald-300 font-semibold">
            ● Równowaga hydrostatyczna: pion i niwelator w każdym porcie wskazują poziom 0,00 m
          </div>
        </div>

        <div className="bg-[#060911] border border-slate-800 rounded-xl p-4">
          <svg viewBox="0 0 820 236" className="w-full h-auto max-h-[260px]">
            <line
              x1={crossSection.cx}
              y1={12}
              x2={crossSection.cx}
              y2={218}
              stroke="#38bdf8"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text x={crossSection.cx + 7} y={22} fill="#7dd3fc" fontSize="10" fontFamily="monospace">
              Oś Północna (obrót 86 164,09 s · ciąg na osi 9,832 m/s²)
            </text>

            <line
              x1={crossSection.cx - crossSection.halfSpanPx - 12}
              y1={crossSection.baseY}
              x2={crossSection.cx - crossSection.holePx}
              y2={crossSection.baseY}
              stroke="#1e293b"
              strokeWidth="1"
            />
            <line
              x1={crossSection.cx + crossSection.holePx}
              y1={crossSection.baseY}
              x2={crossSection.cx + crossSection.halfSpanPx + 12}
              y2={crossSection.baseY}
              stroke="#1e293b"
              strokeWidth="1"
            />

            <line
              x1={crossSection.cx - crossSection.holePx}
              y1={crossSection.baseY - 15}
              x2={crossSection.cx - crossSection.holePx}
              y2={crossSection.baseY + 18}
              stroke="#38bdf8"
              strokeWidth="1.8"
            />
            <line
              x1={crossSection.cx + crossSection.holePx}
              y1={crossSection.baseY - 15}
              x2={crossSection.cx + crossSection.holePx}
              y2={crossSection.baseY + 18}
              stroke="#38bdf8"
              strokeWidth="1.8"
            />
            <text
              x={crossSection.cx}
              y={crossSection.baseY + 31}
              textAnchor="middle"
              fill="#67e8f9"
              fontSize="9.5"
              fontFamily="monospace"
            >
              Otwarte Oko Północy (60 km · Ø 120 km) oraz Podlodowy Kielich (445 km · do 86° Pn.)
            </text>

            <path
              d={crossSection.leftWaterPath}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2.4"
              strokeOpacity="0.88"
            />
            <path
              d={crossSection.rightWaterPath}
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2.4"
              strokeOpacity="0.88"
            />

            <path d={crossSection.leftDishPath} fill="none" stroke="#e2e8f0" strokeWidth="3.4" />
            <path d={crossSection.rightDishPath} fill="none" stroke="#e2e8f0" strokeWidth="3.4" />

            <path
              d={`M ${crossSection.cx - crossSection.chalicePx} ${crossSection.baseY - 2} L ${crossSection.cx - crossSection.holePx} ${crossSection.baseY - 14} L ${crossSection.cx - crossSection.holePx} ${crossSection.baseY}`}
              fill="rgba(56, 189, 248, 0.22)"
              stroke="#38bdf8"
              strokeWidth="1.8"
            />
            <path
              d={`M ${crossSection.cx + crossSection.chalicePx} ${crossSection.baseY - 2} L ${crossSection.cx + crossSection.holePx} ${crossSection.baseY - 14} L ${crossSection.cx + crossSection.holePx} ${crossSection.baseY}`}
              fill="rgba(56, 189, 248, 0.22)"
              stroke="#38bdf8"
              strokeWidth="1.8"
            />

            <line
              x1={crossSection.cx - crossSection.halfSpanPx}
              y1={crossSection.baseY - crossSection.visualMaxRisePx}
              x2={crossSection.cx - crossSection.halfSpanPx}
              y2={crossSection.baseY - crossSection.visualMaxRisePx - 16}
              stroke="#f8fafc"
              strokeWidth="4"
            />
            <line
              x1={crossSection.cx + crossSection.halfSpanPx}
              y1={crossSection.baseY - crossSection.visualMaxRisePx}
              x2={crossSection.cx + crossSection.halfSpanPx}
              y2={crossSection.baseY - crossSection.visualMaxRisePx - 16}
              stroke="#f8fafc"
              strokeWidth="4"
            />

            {/* Znacznik Zwrotnika Raka (7 401 km, +14,85 km) */}
            <circle cx={crossSection.cancerRightX} cy={crossSection.cancerY} r="3.5" fill="#fde047" />
            <text
              x={crossSection.cancerRightX}
              y={crossSection.cancerY - 8}
              textAnchor="middle"
              fill="#fef08a"
              fontSize="8.8"
              fontFamily="monospace"
            >
              Rak 7 401 km (+{fmtDec(pickRise(cancerMetrics), 2)} km)
            </text>

            {/* Znacznik Równika (10 007,5 km, +27,15 km) */}
            <circle cx={crossSection.eqLeftX} cy={crossSection.eqY} r="4" fill="#f59e0b" />
            <circle cx={crossSection.eqRightX} cy={crossSection.eqY} r="4" fill="#f59e0b" />
            <text
              x={crossSection.eqRightX}
              y={crossSection.eqY + 15}
              textAnchor="middle"
              fill="#fcd34d"
              fontSize="9.2"
              fontFamily="monospace"
            >
              Równik 10 007,5 km (+{fmtDec(pickRise(equatorMetrics), 2)} km)
            </text>

            {/* Znacznik Zwrotnika Koziorożca (12 614 km, +43,14 / +43,21 km) */}
            <circle cx={crossSection.capRightX} cy={crossSection.capY} r="3.5" fill="#fb923c" />
            <text
              x={crossSection.capRightX + 6}
              y={crossSection.capY - 8}
              textAnchor="middle"
              fill="#fdba74"
              fontSize="8.8"
              fontFamily="monospace"
            >
              Kozior. 12 614 km (+{fmtDec(pickRise(capricornMetrics), 2)} km)
            </text>

            {/* Aktywny punkt z lewego panelu */}
            <circle
              cx={crossSection.activeRightX}
              cy={crossSection.activeY}
              r="5.5"
              fill="#22d3ee"
              stroke="#083344"
              strokeWidth="1.6"
            />
            <circle
              cx={crossSection.activeLeftX}
              cy={crossSection.activeY}
              r="5.5"
              fill="#22d3ee"
              stroke="#083344"
              strokeWidth="1.6"
            />
            <text
              x={crossSection.activeLeftX}
              y={Math.max(24, crossSection.activeY - 11)}
              textAnchor="middle"
              fill="#67e8f9"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="monospace"
            >
              {cityName} ({fmtInt(activeMetrics.rKm)} km · +{fmtDec(pickRise(activeMetrics), 2)} km)
            </text>

            <text
              x={crossSection.cx + crossSection.halfSpanPx + 6}
              y={crossSection.baseY - crossSection.visualMaxRisePx - 20}
              textAnchor="end"
              fill="#67e8f9"
              fontSize="9.5"
              fontFamily="monospace"
            >
              Rant 20 015 km: Lustro +{fmtDec(pickRise(rimMetrics), 2)} km · Lód +{fmtDec(pickRise(rimMetrics) + 4.5, 2)} km
            </text>
          </svg>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div className="bg-slate-900/90 border border-cyan-500/35 rounded-lg p-3.5 space-y-1">
            <div className="text-[11px] font-mono text-cyan-400">
              Promień i cięciwa powietrzna ({cityName})
            </div>
            <div className="text-lg font-mono font-bold text-white">
              {fmtDec(activeMetrics.rKm, 2)} km
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              Scena: {fmtDec(activeMetrics.rUnits, 4)} jedn. · Cięciwa: {fmtDec(activeMetrics.airChordKm, 2)} km
            </div>
          </div>

          <div className="bg-slate-900/90 border border-emerald-500/35 rounded-lg p-3.5 space-y-1">
            <div className="text-[11px] font-mono text-emerald-400">
              Wznios i nachylenie misy w tym miejscu
            </div>
            <div className="text-lg font-mono font-bold text-emerald-300">
              +{fmtDec(pickRise(activeMetrics), 2)} km
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              Kąt: {fmtDec(activeMetrics.slopeDeg, 3)}° ({fmtDec(activeMetrics.slopeMetersPerKm, 2)} m/km) · g: {fmtDec(activeMetrics.localG, 3)} m/s²
            </div>
          </div>

          <div className="bg-slate-900/90 border border-amber-500/35 rounded-lg p-3.5 space-y-1">
            <div className="text-[11px] font-mono text-amber-400">
              Obwód równoleżnika (tarcza / teren)
            </div>
            <div className="text-lg font-mono font-bold text-amber-300">
              {fmtInt(activeMetrics.drawingCircKm)} km
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              W terenie: {fmtInt(activeMetrics.localTerrainCircKm)} km (metr{' '}
              {activeMetrics.meterStretchFactor !== null
                ? `${fmtDec(activeMetrics.meterStretchFactor, 3)}×`
                : 'rozciągnięty ku ∞'}
              )
            </div>
          </div>

          <div className="bg-slate-900/90 border border-purple-500/35 rounded-lg p-3.5 space-y-1">
            <div className="text-[11px] font-mono text-purple-300">
              1 strefa czasowa (15° = 1 h) oraz sklepienie torusa
            </div>
            <div className="text-lg font-mono font-bold text-purple-200">
              {fmtDec(activeMetrics.timeZone15LocalKm, 1)} km lok.
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              Na rysunku: {fmtDec(activeMetrics.timeZone15DrawingKm, 1)} km · Sklepienie 4,25: +{fmtInt(activeMetrics.greenTorusCeilKm)} km
            </div>
          </div>
        </div>
      </section>

      {/* SEKCJA 3: POLICZONE DO KOŃCA WARTOŚCI OBU ZWROTNIKÓW I KÓŁ PODBIEGUNOWYCH + PEŁNY PROFIL 13 STREF */}
      <section className="bg-slate-950/95 border border-amber-500/40 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <div className="text-xs font-mono text-amber-300 uppercase">
              3. Policzone do końca parametry Zwrotników i Kół Podbiegunowych oraz Profil 13 Stref Równoleżnikowych
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
              Uzupełnione wzniosy misy, nachylenia, cięciwy, strefy godzinowe (15°) i wysokości Słońca nad zwrotnikami
            </h3>
          </div>
          <div className="text-xs font-mono text-slate-400">
            Kliknij dowolną strefę, aby ustawić ją jako aktywny punkt obserwacji
          </div>
        </div>

        {/* Podsumowanie 5 głównych kół słonecznych z uzupełnionymi brakami z pliku tekstowego */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
          <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/40 space-y-1.5">
            <div className="font-bold text-amber-300 text-[13px]">
              Zwrotnik Raka (23,4393° Pn. · Przesilenie Letnie)
            </div>
            <div>• Promień liniowy: <strong className="text-white">{fmtDec(cancerMetrics.rKm, 2)} km</strong> ({fmtDec(cancerMetrics.rUnits, 4)} jedn. · ułamek 0,36978)</div>
            <div>• Średnica koła na mapie: <strong className="text-white">{fmtDec(cancerMetrics.dMapKm, 2)} km</strong> (cięciwa powietrzna {fmtDec(cancerMetrics.airChordKm, 2)} km)</div>
            <div>• Wznios misy (brakujący w pliku): <strong className="text-emerald-300">+{fmtDec(cancerMetrics.waterRiseUniformKm, 2)} km</strong> (zmienne g: +{fmtDec(cancerMetrics.waterRiseKm, 2)} km)</div>
            <div>• Nachylenie zbocza misy: <strong className="text-cyan-300">{fmtDec(cancerMetrics.slopeDeg, 3)}°</strong> ({fmtDec(cancerMetrics.slopeMetersPerKm, 2)} m/km · g {fmtDec(cancerMetrics.localG, 3)} m/s²)</div>
            <div>• Obwód rysunkowy / w terenie: <strong>{fmtDec(cancerMetrics.drawingCircKm, 1)} km</strong> / <strong className="text-amber-200">{fmtDec(cancerMetrics.localTerrainCircKm, 1)} km</strong> (metr {fmtDec(cancerMetrics.meterStretchFactor ?? 1, 4)}×)</div>
            <div>• Szerokość 1 strefy 15° (1 h): rysunek <strong>{fmtDec(cancerMetrics.timeZone15DrawingKm, 1)} km</strong> → teren <strong className="text-white">{fmtDec(cancerMetrics.timeZone15LocalKm, 1)} km</strong></div>
            <div>• Słońce w zenicie (21.06): wys. <strong className="text-amber-300">+3,8800 jedn. (+9 136,3 km)</strong> · rdzeń ogniska 0,533°: <strong>85,0 km</strong></div>
          </div>

          <div className="p-3.5 rounded-xl bg-sky-950/20 border border-sky-500/40 space-y-1.5">
            <div className="font-bold text-sky-300 text-[13px]">
              Równik Ziemi (0,0000° · Równonoce Wiosenna i Jesienna)
            </div>
            <div>• Promień liniowy i złoty: <strong className="text-white">{fmtDec(equatorMetrics.rKm, 2)} km</strong> ({fmtDec(equatorMetrics.rUnits, 4)} jedn. · dokładnie 0,50000)</div>
            <div>• Średnica koła na mapie: <strong className="text-white">{fmtDec(equatorMetrics.dMapKm, 2)} km</strong> (cięciwa {fmtDec(equatorMetrics.airChordKm, 2)} km, +36,8 m)</div>
            <div>• Wznios misy: <strong className="text-emerald-300">+{fmtDec(equatorMetrics.waterRiseUniformKm, 2)} km</strong> (zmienne g: +{fmtDec(equatorMetrics.waterRiseKm, 2)} km)</div>
            <div>• Nachylenie zbocza misy: <strong className="text-cyan-300">{fmtDec(equatorMetrics.slopeDeg, 3)}°</strong> ({fmtDec(equatorMetrics.slopeMetersPerKm, 2)} m/km · g {fmtDec(equatorMetrics.localG, 3)} m/s²)</div>
            <div>• Obwód rysunkowy / w terenie: <strong>{fmtDec(equatorMetrics.drawingCircKm, 1)} km</strong> / <strong className="text-sky-200">{fmtDec(equatorMetrics.localTerrainCircKm, 1)} km</strong> (metr π/2 = {fmtDec(equatorMetrics.meterStretchFactor ?? 1, 4)}×)</div>
            <div>• Szerokość 1 strefy 15° (1 h): rysunek <strong>{fmtDec(equatorMetrics.timeZone15DrawingKm, 1)} km</strong> → teren <strong className="text-white">{fmtDec(equatorMetrics.timeZone15LocalKm, 1)} km</strong> (maksimum!)</div>
            <div>• Słońce w zenicie (20.03 / 22.09): wys. <strong className="text-sky-300">+2,4000 jedn. (+5 651,3 km)</strong> · rdzeń ogniska 0,533°: <strong>52,6 km</strong></div>
          </div>

          <div className="p-3.5 rounded-xl bg-rose-950/20 border border-rose-500/40 space-y-1.5">
            <div className="font-bold text-rose-300 text-[13px]">
              Zwrotnik Koziorożca (23,4393° Pd. · Przesilenie Zimowe)
            </div>
            <div>• Promień liniowy: <strong className="text-white">{fmtDec(capricornMetrics.rKm, 2)} km</strong> ({fmtDec(capricornMetrics.rUnits, 4)} jedn. · ułamek 0,63022)</div>
            <div>• Średnica koła na mapie: <strong className="text-white">{fmtDec(capricornMetrics.dMapKm, 2)} km</strong> (cięciwa powietrzna {fmtDec(capricornMetrics.airChordKm, 2)} km)</div>
            <div>• Wznios misy (brakujący w pliku): <strong className="text-emerald-300">+{fmtDec(capricornMetrics.waterRiseUniformKm, 2)} km</strong> (zmienne g: +{fmtDec(capricornMetrics.waterRiseKm, 2)} km)</div>
            <div>• Nachylenie zbocza misy: <strong className="text-cyan-300">{fmtDec(capricornMetrics.slopeDeg, 3)}°</strong> ({fmtDec(capricornMetrics.slopeMetersPerKm, 2)} m/km · g {fmtDec(capricornMetrics.localG, 3)} m/s²)</div>
            <div>• Obwód rysunkowy / w terenie: <strong>{fmtDec(capricornMetrics.drawingCircKm, 1)} km</strong> / <strong className="text-rose-200">{fmtDec(capricornMetrics.localTerrainCircKm, 1)} km</strong> (metr {fmtDec(capricornMetrics.meterStretchFactor ?? 1, 4)}×)</div>
            <div>• Szerokość 1 strefy 15° (1 h): rysunek <strong>{fmtDec(capricornMetrics.timeZone15DrawingKm, 1)} km</strong> → teren <strong className="text-white">{fmtDec(capricornMetrics.timeZone15LocalKm, 1)} km</strong> (jak na Raku!)</div>
            <div>• Słońce w zenicie (21.12): wys. <strong className="text-rose-300">+0,9200 jedn. (+2 166,3 km)</strong> · rdzeń ogniska 0,533°: <strong>20,2 km</strong></div>
          </div>
        </div>

        {/* Lista wszystkich 13 stref referencyjnych */}
        <div className="space-y-2 pt-1">
          {allZonesData.map(({ zone, metrics }) => {
            const isSelected = Math.abs(appLat - zone.lat) < 0.11;
            const isEquator = Math.abs(zone.lat) < 0.01;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => {
                  if (onSelectLocation) {
                    const safeLat = Math.max(-90, Math.min(90, zone.lat));
                    onSelectLocation(safeLat, zone.lon, zone.name);
                  }
                }}
                className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer flex flex-col xl:flex-row xl:items-center justify-between gap-3 ${
                  isSelected
                    ? 'bg-cyan-500/15 border-cyan-400/70 text-white'
                    : isEquator
                    ? 'bg-amber-500/10 border-amber-500/35 hover:border-amber-400/60 text-slate-100'
                    : 'bg-slate-900/75 border-slate-800 hover:border-slate-700 text-slate-200'
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <MapPin
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected
                          ? 'text-cyan-300'
                          : isEquator
                          ? 'text-amber-300'
                          : 'text-slate-400'
                      }`}
                    />
                    <span className="text-sm font-bold text-white">{zone.name}</span>
                    <span className="text-xs font-mono text-cyan-300">
                      ({fmtDec(Math.abs(zone.lat), 2)}°{' '}
                      {zone.lat > 0 ? 'Pn.' : zone.lat < 0 ? 'Pd.' : 'Równik'})
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 pl-5">{zone.roleNote}</div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono tabular-nums text-xs shrink-0 pt-2 xl:pt-0 border-t xl:border-t-0 border-slate-800/80">
                  <div className="bg-slate-950/90 border border-slate-800/90 rounded-lg px-2.5 py-1.5">
                    <div className="text-[10px] text-slate-400">Promień / Średnica</div>
                    <div className="font-bold text-white">{fmtInt(metrics.rKm)} km</div>
                    <div className="text-[10px] text-cyan-300">
                      {fmtDec(metrics.rUnits, 3)} jedn. · Ø {fmtInt(metrics.dMapKm)}
                    </div>
                  </div>

                  <div className="bg-slate-950/90 border border-slate-800/90 rounded-lg px-2.5 py-1.5">
                    <div className="text-[10px] text-slate-400">Wznios i spadek</div>
                    <div className="font-bold text-emerald-300">
                      +{fmtDec(pickRise(metrics), 2)} km
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {fmtDec(metrics.slopeDeg, 2)}° · {fmtDec(metrics.slopeMetersPerKm, 2)} m/km
                    </div>
                  </div>

                  <div className="bg-slate-950/90 border border-slate-800/90 rounded-lg px-2.5 py-1.5">
                    <div className="text-[10px] text-slate-400">Obwód na tarczy</div>
                    <div className="font-bold text-amber-200">
                      {fmtInt(metrics.drawingCircKm)} km
                    </div>
                    <div className="text-[10px] text-slate-400">
                      g = {fmtDec(metrics.localG, 3)} m/s²
                    </div>
                  </div>

                  <div className="bg-slate-950/90 border border-slate-800/90 rounded-lg px-2.5 py-1.5">
                    <div className="text-[10px] text-slate-400">Obwód w terenie</div>
                    <div className="font-bold text-white">
                      {fmtInt(metrics.localTerrainCircKm)} km
                    </div>
                    <div className="text-[10px] text-amber-300">
                      metr{' '}
                      {metrics.meterStretchFactor !== null
                        ? `${fmtDec(metrics.meterStretchFactor, 2)}×`
                        : '∞'}
                    </div>
                  </div>

                  <div className="bg-slate-950/90 border border-slate-800/90 rounded-lg px-2.5 py-1.5 col-span-2 sm:col-span-1">
                    <div className="text-[10px] text-slate-400">Strefa 15° / Złoty φ</div>
                    <div className="font-bold text-purple-200">
                      {fmtInt(metrics.timeZone15LocalKm)} km/h
                    </div>
                    <div className="text-[10px] text-indigo-300">
                      φ: {fmtInt(metrics.phiRadiusSameDiskKm)} km ({metrics.phiDeltaKm >= 0 ? '+' : ''}
                      {fmtInt(metrics.phiDeltaKm)})
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SEKCJA 4: BADANIE PRZEŁOŻENIA ZWROTNIKÓW Z KULISTEJ SFERY NA PŁASKI DYSK KONTRA ZŁOTY PODZIAŁ (PHI) I WERDYKT DLA MAPY */}
      <section className="bg-slate-950/95 border border-indigo-500/45 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2 text-indigo-300 font-bold text-sm uppercase tracking-wide border-b border-slate-800 pb-2.5">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>
            4. Badanie Przełożenia Zwrotników z Kulistej Sfery (23,4393°) na Płaski Dysk kontra Złote Proporcje (φ = 1,618034) i Diagnostyka Mapy
          </span>
        </div>

        <div className="space-y-3 text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          <div className="p-4 rounded-xl bg-indigo-950/25 border border-indigo-500/40 space-y-2">
            <div className="font-bold text-indigo-200 text-sm">
              Czy z bezpośredniego przełożenia standardowych zwrotników kulistej sfery (23,4393° oraz 66,5607°) na płaski dysk wychodzą dokładnie złote proporcje?
            </div>
            <p className="m-0">
              <strong className="text-white">Nie wychodzą dokładnie z żadnego klasycznego rzutu geometrycznego sfery</strong>{' '}
              — rzut liniowy równoodległościowy zbliża się do złotych ułamków na około dwa do pięciu procent
              (różnica wynosi dokładnie <strong className="text-amber-300">243,87 km</strong> na obu zwrotnikach oraz{' '}
              <strong className="text-amber-300">313,83 km</strong> na obu kołach podbiegunowych przy tarczy 20 015 km),
              lecz między obiema geometriami istnieje nieusuwalna różnica algebraiczna:
            </p>
            <ul className="space-y-1.5 pl-4 m-0">
              <li>
                • <strong className="text-amber-200">Rzut liniowy równoodległościowy (stałe 111,194 km na 1°, Generator Kartograficzny i mapa 1280×1280):</strong>{' '}
                Koło Podbiegunowe Północne leży na ułamku <span className="font-mono text-white">0,13022</span> promienia tarczy
                (2 606,32 km = 1,1069 jedn.) zamiast złotego ułamka czwartej potęgi{' '}
                <span className="font-mono text-indigo-200">0,14590</span> (2 920,15 km = 1,2401 jedn.); Zwrotnik Raka leży na{' '}
                <span className="font-mono text-white">0,36978</span> (7 401,18 km = 3,1431 jedn.) zamiast złotego kwadratu odwrotności{' '}
                <span className="font-mono text-indigo-200">0,38197</span> (7 645,05 km = 3,2467 jedn.); Równik w obu siatkach leży
                identycznie na <span className="font-mono text-emerald-300">0,50000</span> (10 007,50 km = 4,2500 jedn.); Zwrotnik
                Koziorożca leży na <span className="font-mono text-white">0,63022</span> (12 613,82 km = 5,3569 jedn.) zamiast złotej
                odwrotności <span className="font-mono text-indigo-200">0,61803</span> (12 369,95 km = 5,2533 jedn.); a Koło
                Podbiegunowe Południowe na <span className="font-mono text-white">0,86978</span> (17 408,68 km = 7,3931 jedn.) zamiast{' '}
                <span className="font-mono text-indigo-200">0,85410</span> (17 094,85 km = 7,2599 jedn.). Stosunek promienia Zwrotnika
                Koziorożca do Zwrotnika Raka w rzucie liniowym wynosi <strong className="text-rose-300">1,70430</strong> zamiast złotej
                liczby <strong className="text-emerald-300">1,61803</strong> (odchyłka 5,33 procent), stosunek całego Rantu do Zwrotnika
                Koziorożca wynosi <strong className="text-rose-300">1,58675</strong> zamiast <strong className="text-emerald-300">1,61803</strong>{' '}
                (odchyłka 1,93 procent), a pas międzyzwrotnikowy zajmuje <span className="font-mono text-white">0,26044</span> promienia
                (5 212,64 km) zamiast złotej trzeciej potęgi odwrotności <span className="font-mono text-indigo-200">0,23607</span>{' '}
                (4 724,90 km przy tarczy 20 015 km — różnica 487,74 km, czyli 10,3 procent szerokości strefy międzyzwrotnikowej).
              </li>
              <li>
                • <strong className="text-cyan-200">Dlaczego kula nie może dać liniowo obu złotych stref naraz:</strong> na kulistej
                sferze odległość kątowa zwrotnika od równika (23,4393°) oraz odległość koła podbiegunowego od bieguna (90° minus
                66,5607° daje 23,4393°) są sobie tożsamościowo równe. Tymczasem w ciągu złotego podziału odległość złotego zwrotnika od
                równika wynosi <span className="font-mono">0,50000 − 0,38197 = 0,11803</span> promienia tarczy (co odpowiadałoby
                liniowo nachyleniu <strong className="text-white">21,2461°</strong> — dokładnie równemu kątowi żyromagnetycznemu Kena
                Wheelera!), podczas gdy odległość złotego koła podbiegunowego od bieguna wynosi{' '}
                <span className="font-mono">0,14590</span> promienia tarczy (co odpowiadałoby liniowo szerokości 63,7384°, czyli
                nachyleniu <strong className="text-white">26,2616°</strong>!). Obie te odległości różnią się w złotym podziale o czynnik
                1,23607.
              </li>
              <li>
                • <strong className="text-purple-200">Pozostałe klasyczne rzuty kartograficzne sfery na płaszczyznę:</strong> w rzucie
                stereograficznym (klasyczne astrolabium rzutowane z bieguna południowego na równik) promień rośnie z tangensem połowy
                odległości biegunowej, przez co stosunek Koziorożca do Równika i Równika do Raka wynosi 1,52349, stosunek Koziorożca do
                Raka aż <strong className="text-rose-300">2,32103</strong>, a biegun południowy ucieka w nieskończoność. W rzucie
                wiernopowierzchniowym Lamberta Równik przesuwa się aż na <span className="font-mono">0,70711</span> promienia tarczy
                (zamiast połowy 0,50000), a stosunek zwrotników wynosi 1,52349. Z kolei rzut perspektywiczny z punktu osiowego
                oddalonego o 1,6850 promienia kuli daje wprawdzie stosunek Koziorożca do Raka równy dokładnie 1,61803, ale za Kołem
                Podbiegunowym Południowym zawija obraz z powrotem do środka (biegun południowy ląduje w zerze zamiast na obrzeżu).
              </li>
              <li>
                • <strong className="text-emerald-200">Jak powstaje Złoty Dysk w module optycznym aplikacji:</strong> dokładne złote
                położenia zwrotników i kół podbiegunowych uzyskuje się wyłącznie przez nieliniowy operator wymierny Padégo
                (<span className="font-mono">decToGoldenDiskRadius</span>), który celowo ściska i rozciąga krok południkowy: przy
                tarczy 20 015 km jeden stopień przy biegunie ma 127,29 km (o 14,48 procent więcej), a w pasie międzyzwrotnikowym
                średnio 100,79 km (zwężając pas międzyzwrotnikowy z 5 212,64 km do 4 724,90 km), natomiast przy zachowaniu terenowej
                szerokości pasa międzyzwrotnikowego 5 212,64 km cała tarcza Złotego Dysku powiększa promień do{' '}
                <strong className="text-white">22 081,10 km</strong> i średnicę do <strong className="text-white">44 162,20 km</strong>.
              </li>
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/40 space-y-2">
            <div className="flex items-center gap-2 font-bold text-emerald-300 text-sm">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Werdykt pomiarowy: czy trzeba poprawiać obecną mapę płaskiego dysku (1280×1280)?
              </span>
            </div>
            <p className="m-0">
              <strong className="text-white">
                Samego pliku obrazu mapy z Generatora Kartograficznego nie należy przerysowywać ani poprawiać
              </strong>{' '}
              — bezpośredni pomiar pikseli obrazu (środek tarczy w punkcie 639,5 na 639,5 oraz promień rantu 630,5 piksela) wykazuje
              wzorcową dokładność wszystkich wrysowanych na nim okręgów w siatce liniowej 20 015 km: Kielich 86° Pn. leży na 14 pikselu
              (ułamek 0,0222), Koło Podbiegunowe Północne na 82 pikselu (0,1301), równoleżnik 45° Pn. na 157,5 pikselu (0,2500),
              Zwrotnik Raka na 233 pikselu (0,3698), żółty Równik dokładnie w połowie na 315 pikselu (0,5000), Zwrotnik Koziorożca na
              397 pikselu (0,6302), równoleżnik 45° Pd. na 472,5 pikselu (0,7500), a Koło Podbiegunowe Południowe na 548 pikselu
              (0,8698). Siatka ta utrzymuje stały krok 111,194 km na stopień, zgodność z czterdziestoma linijkami kalibracyjnymi oraz
              mnożnik obwodowy odwrotności cosinusa szerokości.
            </p>
            <p className="m-0">
              <strong className="text-amber-200">Co natomiast różni poszczególne widoki w aplikacji:</strong> w module{' '}
              <strong>Promienie Słoneczne i Cień</strong> funkcja <span className="font-mono">createGoldenEarthTexture</span> już teraz
              automatycznie przekształca w locie piksele tej mapy operatorem Padégo na Złoty Dysk, dzięki czemu lądy i wrysowane linie
              zwrotników przesuwają się o 243,9 km dokładnie pod złote torusy (3,2467 i 5,2533 jedn.). Z kolei w głównym widoku{' '}
              <strong>Dysk Przestrzenny</strong> mapa, znacznik obserwatora oraz tory Słońca i Księżyca pracują w oryginalnej siatce
              liniowej (3,1431 i 5,3569 jedn. — Słońce w przesileniach stoi dokładnie nad przerywanymi liniami zwrotników na mapie!),
              podczas gdy nakładane pomocniczo kolorowe bryły złotego podziału (żółty donat Serca Ziemi 3,2467 i 5,2533 jedn. oraz
              donaty podbiegunowe 1,2401 i 7,2599 jedn.) pokazują siatkę złotą przesuniętą względem linii na mapie o 243,9 km na
              zwrotnikach i 313,8 km na kołach podbiegunowych.
            </p>
          </div>
        </div>
      </section>

      {/* SEKCJA 5: KOMPLETNY WYKAZ BRAKUJĄCYCH WYMIARÓW PRZESTRZENNYCH, PRZECIĘĆ BRYŁ I PRZELICZNIKÓW OPTYCZNO-ATMOSFERYCZNYCH Z AUDYTU */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-slate-950/95 border border-teal-500/35 rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center gap-2 text-teal-300 font-bold text-xs uppercase tracking-wide border-b border-slate-800 pb-2">
            <Orbit className="w-4 h-4 shrink-0" />
            <span>
              5A. Bryły Polowe, Trzy Wrzeciona Refrakcyjne i Punkty Przecięć z Audytu Przestrzennego
            </span>
          </div>

          <div className="space-y-2.5 font-mono text-xs text-slate-300">
            <div className="p-3 rounded-xl bg-slate-900/85 border border-slate-800 space-y-1">
              <div className="text-teal-300 font-bold">Trzy współosiowe wrzeciona granic strefowych komory:</div>
              <div>1. Równikowe wrzeciono Werteksu: talia <strong className="text-white">4,2500 jedn. (10 007,5 km)</strong> · szczyty osiowe <strong className="text-cyan-300">±7,6454 jedn. (±18 002,6 km)</strong> (promień łuku 9,0016 jedn., środek −4,7516 jedn.)</div>
              <div>2. Zielone wrzeciono środkowego torusa rantu dysku: talia <strong className="text-white">8,5000 jedn. (20 015,0 km)</strong> · szczyty osiowe <strong className="text-cyan-300">±13,7533 jedn. (±32 385,0 km)</strong> (promień łuku 15,3766 jedn., środek −6,8766 jedn.)</div>
              <div>3. Fioletowe wrzeciono ostatniego torusa rantu dysku: talia <strong className="text-white">8,5000 jedn. (20 015,0 km)</strong> · szczyty osiowe <strong className="text-cyan-300">±17,4945 jedn. (±41 194,3 km)</strong> (promień łuku 22,2533 jedn., środek −13,7533 jedn.)</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/85 border border-slate-800 space-y-1">
              <div className="text-amber-300 font-bold">Powłoki Złotego Podziału (1 : φ : φ² : φ³) i Wrzeciono Zewnętrzne:</div>
              <div>• Centralny zielony torus rogowy: <strong className="text-white">4,2500 × 4,2500 jedn.</strong> (10 007,5 km · styczny w osi 0)</div>
              <div>• Biała Kula Sfery Niebieskiej (φ¹): <strong className="text-white">{fmtDec(R_PHI1_SPHERE, 4)} jedn. ({fmtInt(R_PHI1_SPHERE * KM_PER_SCENE_UNIT)} km)</strong></div>
              <div>• Środkowe wrzeciono (φ²): <strong className="text-white">{fmtDec(R_PHI2_SPINDLE, 4)} jedn. ({fmtInt(R_PHI2_SPINDLE * KM_PER_SCENE_UNIT)} km)</strong></div>
              <div>• Obręcz Horoskopu (nachylona o 23,44°): <strong className="text-amber-200">24,225..26,755 jedn. (57 043..63 000 km)</strong></div>
              <div>• Kopuła Ergosfery (φ³): <strong className="text-fuchsia-300">{fmtDec(R_PHI3_ERGOSPHERE, 4)} jedn. ({fmtInt(R_PHI3_ERGOSPHERE * KM_PER_SCENE_UNIT)} km)</strong></div>
              <div>• Kielich planet zewnętrznych i szerokiej hiperboli: Mars <strong>+15,70 jedn. (36 969 km)</strong> · gardziel Ceres i ogniska Gwiazd Biegunowych <strong>r = 1,2401 jedn. na ±{fmtDec(HOURGLASS_NECK_Y, 2)} jedn. (±41 194 km)</strong> · kołnierz korony fioletowego torusa i hiperboli <strong>r = 16,1237 jedn. na ±{fmtDec(HOURGLASS_APEX_Y, 2)} jedn. (±52 102 km)</strong></div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/85 border border-slate-800 space-y-1">
              <div className="text-rose-300 font-bold">Ścisłe przecięcia południkowe brył i rampa Słońca oraz Księżyca:</div>
              <div>• Styk wrzeciona Werteksu z torusem rogowym: <strong className="text-white">r = 3,2467 jedn. (7 645,1 km), y = ±4,1299 jedn. (±9 724,7 km)</strong> — dokładny promień Złotego Zwrotnika Raka (+588 km nad letnim Słońcem)</div>
              <div>• Węzeł Serca Ziemi (styk torusa rogowego z niebieskim donatem): <strong className="text-rose-200">r = 0,3780 jedn. (890,1 km), y = −1,7522 jedn. (−4 125,9 km)</strong>; żółty torus zwrotnikowy (rura 2,0191 jedn. = 4 754,4 km, grzbiet nad równikiem +0,2669 jedn. = +628,5 km) kotwiczy oba Złote Zwrotniki (3,2467 i 5,2533 jedn.)</div>
              <div>• Dlaczego Słońce zimą idzie po rampie stożka, a nie po wrzecionie Werteksu: wrzeciono Werteksu nie przekracza 4,2500 jedn. (nawet po przechyle o kąt Wheelera 21,2461° sięga najwyżej <strong>4,5730 jedn. = 10 768,1 km</strong>, zostawiając lukę 1 602–1 846 km do Zwrotnika Koziorożca). Rampa Słońca ma nachylenie <strong>55,95°</strong> na Złotym Dysku (<strong>53,21°</strong> liniowo) i spadek wysokości <strong>2,9600 jedn. = 6 969,9 km</strong> (od +9 136,3 km do +2 166,3 km; przy wariancie pełnych 23,44° spadek wynosiłby 3,6852 jedn. = 8 677,6 km)</div>
              <div>• Piętro Księżyca (cykl 18,613 roku, miesiąc smoczy 27,2122 d): wys. <strong>+{fmtDec(MOON_CORRIDOR_Y_MID - MOON_CORRIDOR_Y_SWING, 2)}..+{fmtDec(MOON_CORRIDOR_Y_MID + MOON_CORRIDOR_Y_SWING, 2)} jedn. (1 177..4 568 km)</strong> · Mały Postój (±18,134°): <strong>3,3937..5,1063 jedn. (7 991..12 024 km)</strong> · Wielki Postój (±28,725°): <strong>{fmtDec(MOON_CORRIDOR_R_MID - MOON_CORRIDOR_R_SWING, 4)}..{fmtDec(MOON_CORRIDOR_R_MID + MOON_CORRIDOR_R_SWING, 4)} jedn. (6 813..13 202 km)</strong> · rdzeń ogniska 0,533°: <strong>11,0..42,5 km</strong></div>
              <div>• Układ poddyskowy: Serce Ziemi <strong>y = {fmtDec(SUB_DISK_CORE_BASE_Y, 2)} jedn. (−5 298 km)</strong> · opaska bizmutowa <strong>r = 1,68 jedn. (3 956 km)</strong> · rozeta 4 oczek węzłów <strong>r = 2,95 jedn. (6 946 km)</strong> · pętla Lilith–Selena <strong>r = {fmtDec(LILITH_CORRIDOR_R, 2)} jedn., y = {fmtDec(SUB_DISK_CORE_BASE_Y - LILITH_CORRIDOR_Y_SWING, 2)}..{fmtDec(SUB_DISK_CORE_BASE_Y + LILITH_CORRIDOR_Y_SWING, 2)} jedn. (−6 829..−3 768 km)</strong> · kolumna Fortuny i Ducha <strong>±2,125 jedn. (±5 004 km)</strong></div>
            </div>
          </div>
        </div>

        <div className="bg-slate-950/95 border border-purple-500/35 rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center gap-2 text-purple-300 font-bold text-xs uppercase tracking-wide border-b border-slate-800 pb-2">
            <Eye className="w-4 h-4 shrink-0" />
            <span>
              5B. Przeliczniki Optyczne, Kopuła Obserwatora, Warstwy Atmosfery, Loty Południowe i Kable
            </span>
          </div>

          <div className="space-y-2.5 font-mono text-xs text-slate-300">
            <div className="p-3 rounded-xl bg-slate-900/85 border border-slate-800 space-y-1">
              <div className="text-purple-300 font-bold">Kopuła osobista obserwatora kontra fizyczny horyzont warstw atmosfery:</div>
              <div>• Kopuła wizualizacyjna w scenie: <strong className="text-white">1,9500 jedn. = 4 591,7 km</strong> (znacznik Słońca/Księżyca 0,085 jedn. = Ø 400,3 km jest powiększony 9,37× względem kąta 0,533°)</div>
              <div>• Fizyczny zasięg horyzontu optycznego Bouguera (zastępczy promień refrakcyjny 7 686 km): wzrok na wys. 1,7 m → <strong>5,2 km</strong> · podstawa chmur kłębiastych (2 km) → <strong>178 km</strong> · samolot przelotowy i tropopauza nad Warszawą (11,0–11,5 km; na równiku 17,5 km, nad biegunem 7,8 km) → <strong className="text-cyan-300">409–418 km</strong> (dwaj obserwatorzy widzący ten sam samolot na przeciwległych horyzontach stoją w odległości <strong>818,8 km</strong>, co w Warszawie daje 818,8 km północ–południe i 881,3 km rysunkowych wschód–zachód)</div>
              <div>• Wyższe warstwy: szczyt stężenia ozonu (20,5 km nad Warszawą, 27 km na równiku) → <strong>560 km</strong> · strop ozonosfery (40 km) → <strong>782 km</strong> · poświata mezosferyczna (65–82 km) → <strong>1 000–1 120 km</strong></div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/85 border border-slate-800 space-y-1">
              <div className="text-sky-300 font-bold">Bilans refrakcji atmosferycznej i geodezyjnego ugięcia komorowego:</div>
              <div>• Ozonosfera na 22 km (relacja Kramersa–Kroniga z pasm Hartleya, Hugginsa i Chappuis): przyrost współczynnika załamania <strong>0,00000000041</strong> → maksymalne ugięcie horyzontalne zaledwie <strong className="text-amber-300">0,00124&quot;</strong></div>
              <div>• Suche powietrze przy gruncie (skala wykładnicza 8,5 km, przyrost współczynnika <strong>0,0002926</strong>): refrakcja na horyzoncie <strong className="text-white">34,01&apos; (0,567°)</strong>, stała szerokość pozioma tarczy Słońca <strong>31,98&apos;</strong> oraz gładkie spłaszczenie pionowe <strong>15,01%</strong> na wysokości 0,50° (27,19&apos;) i <strong>17,56%</strong> na linii horyzontu 0,00° (26,37&apos;)</div>
              <div>• Komorowy ośrodek gradientowy Randersa–Finslera (brak punktów przegięcia pionowego): główne ugięcie o <strong>20°–75°</strong> zachodzi na wysokościach <strong className="text-emerald-300">0,35..1,85 jedn. (820..4 350 km)</strong> przy skali pionowej 2,80 jedn. (6 593 km), rdzeniu wiru północnego 0,25..0,45 jedn. (590..1 060 km) oraz antarktycznym kanale brzegowym w korytarzu wrzecion <strong className="text-cyan-300">7,26..8,50 jedn. (17 095..20 015 km)</strong></div>
              <div>• Stała wygaszania komórki magnetooptycznej (nachylenie mikro-igieł magnetytu pod kątem 45°): dokładny stosunek <strong className="text-fuchsia-300">(√17 − 3) / 2 = 0,5615528</strong> głębokości dipola</div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/85 border border-slate-800 space-y-1">
              <div className="text-emerald-300 font-bold">Przeliczniki tras południowych, stref czasowych i kabli podmorskich (Części 5–6 pliku):</div>
              <div>• Szerokość 1 strefy czasowej (15° = 1 h): Oko Północy <strong>15,7 km</strong> → Koło Podb. Pn. <strong>663,5 km</strong> (rys. 682,3 km) → Warszawa <strong>1 021,6 km</strong> (rys. 1 099,5 km) → Równik <strong>1 667,9 km</strong> (rys. 2 620,0 km) → Sydney 33,87° Pd. <strong>1 384,9 km</strong> (rys. 3 605,9 km, metr 2,60×) → McMurdo 77,85° Pd. <strong>351,0 km</strong> (rys. 4 886,2 km, metr 13,92×)</div>
              <div>• Trasy kontrolne półkuli południowej (prędkość przelotowa 800–900 lokalnych km/h zamiast pozornych 1 700–2 038 km/h rysunkowych): Sydney – Santiago <strong>11 340 km lok.</strong> (12,6 h; cięciwa rysunkowa 25 679 km, łuk południowy 39 438 km rysunkowych) · Sydney – Johannesburg <strong>11 023–11 044 km lok.</strong> (13,8 h; cięciwa 23 457 km) · São Paulo – Johannesburg <strong>7 439 km lok.</strong> (8,7 h; cięciwa 15 492 km)</div>
              <div>• Kable podmorskie: Fortaleza (Brazylia) – Luanda (Angola) długość włókna ze szpuli <strong>6 165 km</strong> i czas powrotu impulsu w szkle <strong className="text-amber-300">61,65 ms</strong> (0,010 ms/km w obie strony; surowa cięciwa rysunkowa 9 390–9 650 km) · Sydney – Auckland przez Morze Tasmana <strong>2 161 km lok.</strong> i czas powrotu <strong>22–35 ms</strong> (cięciwa rysunkowa 5 689 km, mnożnik 2,63×). Siatka z mnożnikiem odwrotności cosinusa ma dodatnią krzywiznę wewnętrzną Gaussa równą sferze o promieniu 6 371 km.</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );

  if (embeddedInLogic) {
    return content;
  }

  return (
    <div className="w-full h-full overflow-y-auto bg-[#07090e] text-slate-100 p-4 sm:p-6 lg:p-8">
      {content}
    </div>
  );
}
