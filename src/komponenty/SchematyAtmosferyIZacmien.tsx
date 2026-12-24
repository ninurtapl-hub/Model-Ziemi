import React, { useEffect, useState } from 'react';
import { Cloud, Eye, Layers, Moon, Pause, Play, RotateCcw, Ruler, ShieldAlert, Sun } from 'lucide-react';
import {
  PROFILE_DROZNOSCI_TERMINATORA,
  PROFILE_LAT_CIENIA_ZIEMI,
  TrybDroznosciTerminatora,
  TrybLatyCieniaZiemi,
  obliczPrzekrojTuleiZacmieniaKm,
} from '../narzedzia/optykaTuleiZacmienia';
import { SchematyOptykiSnellaISzczeliny } from './SchematyOptykiSnellaISzczeliny';

type AtmoLayerId = 'TROPO' | 'STRATO' | 'MEZO' | 'TERMO';
type SolarEclipseType = 'TOTAL' | 'ANNULAR' | 'HYBRID' | 'PARTIAL';
type LunarEclipseType = 'TOTAL' | 'PARTIAL' | 'PENUMBRAL';
type LunarSideMotionMode = 'MOON_MOVES' | 'EARTH_MOVES';

interface AtmoLayerSpec {
  id: AtmoLayerId;
  name: string;
  rangeKm: string;
  massShare: string;
  refractionAngle: string;
  opticalRole: string;
  shadowPatchNote: string;
  accentHex: string;
  bandBgClass: string;
}

const ATMO_LAYERS: AtmoLayerSpec[] = [
  {
    id: 'TROPO',
    name: '1. Troposfera (warstwa pogodowa, chmury lodowe i soczewka czerwieni)',
    rangeKm: '0 – 12 km (8 km nad biegunami, 17 km nad równikiem)',
    massShare: 'około 79% całej masy powietrza oraz 99% pary wodnej, chmur wodnych i pierzastych chmur lodowych (6–12 km)',
    refractionAngle:
      'dwukrotne ugięcie przelotowe (atmosfera wzorcowa 15°C): 65,7 minuty przy 0 km (nad chłodnym morzem 10°C do 68,8 minuty) · 54,6 minuty na 2 km · 40,9 minuty na 5 km · 24,6 minuty na 10 km · 19,8 minuty na 12 km',
    opticalRole:
      'Gęsty gaz na stycznej drodze około 700 km (~78 mas powietrza w przelocie dwustronnym) wybija rozpraszaniem na boki ponad 99,99% fioletu, błękitu i zieleni. Przebija się długofalowa czerwień i miedź, która ugina się najsilniej ku osi cienia i przy czystym horyzoncie domyka czarny rdzeń (269 tys. km w profilu 15°C / 259 tys. km nad chłodnym morzem 10°C), tworząc przed Księżycem stożek przecięcia. Samo pryzmatyczne rozszczepienie barw przy ziemi różni fiolet od czerwieni zaledwie o 108 sekund kątowych (1,8 minuty), lecz błękit z tej warstwy zostaje całkowicie wycięty przez rozpraszanie.',
    shadowPatchNote:
      'Gdy pas chmur (0–5 km) lub wysokie chmury lodowe i pył wulkaniczny (0–12 km, załamujące światło w halo 22° na 154 tys. km obok Księżyca) zablokują tę warstwę, zamknięcie czarnego rdzenia ucieka na 387–617 tys. km i stożek przecięcia przed Księżycem znika!',
    accentHex: '#ef4444',
    bandBgClass: 'border-red-500/50 bg-red-950/25',
  },
  {
    id: 'STRATO',
    name: '2. Stratosfera i Ozonosfera (pasmo Chappuisa i turkusowy brzeg)',
    rangeKm: '12 – 50 km (maksimum warstwy ozonowej: 18 – 35 km, szczyt na 25 km)',
    massShare: 'około 20,9% masy powietrza (łącznie od 0 do 35 km mieści się ponad 99% gazu; na 15–25 km lokalnie polarne chmury lodowe)',
    refractionAngle:
      'dwukrotne ugięcie przelotowe: 19,8 minuty na 12 km · 12,2 minuty na 15 km · 5,6 minuty na 20 km · 2,5 minuty na 25 km · 1,14 minuty na 30 km · 0,52 minuty (31 sekund) na 35 km · 3,6 sekundy na 50 km',
    opticalRole:
      'Z orbity widoczna jako czysty szafirowy pas ponad chmurami. Podczas zaćmienia Księżyca światło na wysokości 20–35 km omija chmury i gęste rozpraszanie troposferyczne, ale przechodzi przez pasmo pochłaniania Chappuisa w ozonie, które wycina barwę czerwoną, pomarańczową i żółtą, przepuszczając chłodny turkusowy błękit. Małe ugięcie (0,5–5,6 minuty kątowej, przy rozszczepieniu barw poniżej 8,5 sekundy) układa ten turkusowy strumień na wysokości 4 005–4 585 km od osi — tuż pod czystą granicą geometrycznego cienia Ziemi (4 607 km).',
    shadowPatchNote:
      'Około 35–45 km kończy się zauważalne soczewkowanie światła widzialnego w atmosferze — wyżej promienie biegną już praktycznie prostoliniowo.',
    accentHex: '#06b6d4',
    bandBgClass: 'border-cyan-500/50 bg-cyan-950/25',
  },
  {
    id: 'MEZO',
    name: '3. Mezosfera (obłoki srebrzyste i sztuczne łaty cienia katalogów)',
    rangeKm: '50 – 87 km',
    massShare: 'poniżej 0,1% masy gazu (na 86,9 km gęstość jest ponad 200 tysięcy razy mniejsza niż przy gruncie)',
    refractionAngle:
      '3,6 sekundy kątowej na 50 km · poniżej 0,1 sekundy na 75 km · 0,02 sekundy na 86,9 km (zero soczewkowania)',
    opticalRole:
      'Najchłodniejsza warstwa atmosfery, w której spalają się drobne meteory, a latem wokół biegunów na wysokości 82–85 km powstają bardzo cienkie lodowe obłoki srebrzyste (przepuszczające ponad 99,9% światła). W widoku z orbity błękit stratosfery przechodzi tu płynnie w ciemny granat i czerń przestrzeni kosmicznej.',
    shadowPatchNote:
      'SPRZECZNOŚĆ KATALOGOWA: Mimo że gaz na 75–87 km jest całkowicie przezroczysty i nie ugina światła (0,00 minuty), oficjalne katalogi zaćmień Księżyca doklejają właśnie tutaj nieprzezroczystą czarną ścianę do promienia Ziemi: reguła Danjona (+75 km → cień 4 671 km) oraz ściana Heralda i Sinnotta z 2014 roku (+86,9 km → cień 4 694 km), aby poszerzyć zbyt mały geometryczny cień Ziemi o blisko dwa procent (+5,4 minuty trwania fazy całkowitej).',
    accentHex: '#818cf8',
    bandBgClass: 'border-indigo-500/50 bg-indigo-950/25',
  },
  {
    id: 'TERMO',
    name: '4. Mezopauza, Linia Kármána (100 km), Jonosfera i Dolna Termosfera',
    rangeKm: '87 – 130+ km (stacja orbitalna krąży wyżej: 370 – 460 km)',
    massShare: 'poniżej jednej tysięcznej procenta masy powietrza (obszar zjonizowanej plazmy jonosferycznej)',
    refractionAngle: 'zero dla światła widzialnego (silna refrakcja i dwójłomność magnetyczna występuje tu dla fal radiowych i radarowych)',
    opticalRole:
      'W tej rozrzedzonej, naładowanej elektrycznie strefie powstaje widoczna na nocnych zdjęciach orbitalnych poświata górnej atmosfery: cienka złotawa warstwa wzbudzonego sodu na wysokości 87–98 km oraz zielonkawa poświata tlenu atomowego w okolicach 110–130 km (a także zorze polarne). Powyżej 40 km brak bezpośrednich pomiarów balonowych — publikowane temperatury rzędu 1500–2000°C są przeliczeniem prędkości pojedynczych jonów, w którym zwykły termometr zamarza.',
    shadowPatchNote:
      'Warstwa przezroczysta dla światła widzialnego, tworząca zewnętrzne domknięcie pełnej atmosfery (0–115 km) na globie 3D w dziale Model NASA.',
    accentHex: '#34d399',
    bandBgClass: 'border-emerald-500/50 bg-emerald-950/25',
  },
];

interface SolarDiagramSpec {
  id: SolarEclipseType;
  badge: string;
  title: string;
  distLabel: string;
  moonCx: number;
  caption: string;
  accentColor: string;
}

const SOLAR_DIAGRAMS: SolarDiagramSpec[] = [
  {
    id: 'TOTAL',
    badge: 'TYP 1 · ZAĆMIENIE PEŁNE (CAŁKOWITE)',
    title: 'Księżyc zjeżdża z góry w dół blisko Ziemi (~363 300 km) — czarny stożek omiata glob',
    distLabel: '~363 300 km',
    moonCx: 526,
    caption:
      'Obserwuj zjazd Księżyca z góry w dół: przy małej odległości od Ziemi czarny stożek pełnego braku światła sięga powierzchni Ziemi. Uwaga na łatę katalogową: czysta bryła Słońca (695 700 km) i Księżyca (1737,15 km) daje pas cienia systematycznie szerszy średnio o 3,8 km od pomiarów terenowych, więc oficjalne kanony pompują promień Słońca o +289 lub +521 km i ścinają Księżyc do dolin (1736,65 km).',
    accentColor: '#34d399',
  },
  {
    id: 'ANNULAR',
    badge: 'TYP 2 · ZAĆMIENIE OBRĄCZKOWE',
    title: 'Księżyc zjeżdża z góry w dół daleko od Ziemi (~405 500 km) — stożek nie sięga globu',
    distLabel: '~405 500 km',
    moonCx: 448,
    caption:
      'Przez cały ruch Księżyca z góry w dół czarny stożek kończy się w przestrzeni przed Ziemią (przez ponad połowę roku stożek cienia Księżyca w ogóle nie dolatuje do Ziemi). Gdy Księżyc przecina linię wzroku obserwatora, jego tarcza jest mniejsza od Słońca i zostawia wokół siebie jasną obrączkę.',
    accentColor: '#fbbf24',
  },
  {
    id: 'HYBRID',
    badge: 'TYP 3 · ZAĆMIENIE HYBRYDOWE (OBRĄCZKOWO-PEŁNE-OBRĄCZKOWE)',
    title: 'Odległość graniczna (~376 500 km) — góra i dół globu widzą obrączkę, środek łapie pełny cień!',
    distLabel: '~376 500 km',
    moonCx: 493.5,
    caption:
      'W ruchu z góry w dół widać mechanizm zaćmienia hybrydowego: przy wejściu i zejściu zakrzywiona powierzchnia Ziemi ucieka w prawo i szpic czarnego stożka jej nie sięga (widać obrączkę). Przy przejściu przez środek wybrzuszenie globu wystaje o 6 378 km bliżej i wchodzi w czarny stożek. Bez sztucznej łaty podwójnego promienia Księżyca wszystkie 13 katalogowych zaćmień hybrydowych z lat 1901–2100 zamienia się w maksimum w pełne.',
    accentColor: '#38bdf8',
  },
  {
    id: 'PARTIAL',
    badge: 'TYP 4 · ZAĆMIENIE CZĘŚCIOWE (MIMOŚRODOWE)',
    title: 'Tor Księżyca przesunięty ku biegunowi — czarny stożek przelatuje nad globem w przestrzeń',
    distLabel: '~384 400 km',
    moonCx: 492,
    caption:
      'Księżyc przechodzi obok węzła orbity po wyższym torze: czarny stożek pełnego zasłonięcia mija górną krawędź kuli Ziemi w przestrzeni kosmicznej, a po oświetlonej półkuli globu przesuwa się wyłącznie strefa półcienia (częściowego nadgryzienia tarczy Słońca).',
    accentColor: '#c084fc',
  },
];

function clampVal(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function evalLineYAtX(x0: number, y0: number, x1: number, y1: number, targetX: number): number {
  const dx = x1 - x0;
  if (Math.abs(dx) < 1e-6) return y1;
  return y0 + ((targetX - x0) / dx) * (y1 - y0);
}

function computeExactTwoCircleTangents(
  x1: number,
  y1: number,
  r1: number,
  x2: number,
  y2: number,
  r2: number
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const d = Math.max(r1 + r2 + 2, Math.hypot(dx, dy));
  const theta = Math.atan2(dy, dx);
  const ux = Math.cos(theta);
  const uy = Math.sin(theta);

  const alphaExt = Math.asin(clampVal((r1 - r2) / d, -0.98, 0.98));
  const phiExtTop = theta - Math.PI * 0.5 + alphaExt;
  const phiExtBot = theta + Math.PI * 0.5 - alphaExt;

  const extSunTop = { x: x1 + r1 * Math.cos(phiExtTop), y: y1 + r1 * Math.sin(phiExtTop) };
  const extBodyTop = { x: x2 + r2 * Math.cos(phiExtTop), y: y2 + r2 * Math.sin(phiExtTop) };
  const extSunBot = { x: x1 + r1 * Math.cos(phiExtBot), y: y1 + r1 * Math.sin(phiExtBot) };
  const extBodyBot = { x: x2 + r2 * Math.cos(phiExtBot), y: y2 + r2 * Math.sin(phiExtBot) };

  const apexDistFromBody = (r2 * d) / Math.max(0.5, r1 - r2);
  const apex = { x: x2 + ux * apexDistFromBody, y: y2 + uy * apexDistFromBody };

  const alphaInt = Math.asin(clampVal((r1 + r2) / d, -0.98, 0.98));
  const phiIntTop = theta - Math.PI * 0.5 - alphaInt;
  const phiIntBot = theta + Math.PI * 0.5 + alphaInt;

  const nTopX = Math.cos(phiIntTop);
  const nTopY = Math.sin(phiIntTop);
  const intBodyTop = { x: x2 + r2 * nTopX, y: y2 + r2 * nTopY };
  const intSunBot = { x: x1 - r1 * nTopX, y: y1 - r1 * nTopY };

  const nBotX = Math.cos(phiIntBot);
  const nBotY = Math.sin(phiIntBot);
  const intBodyBot = { x: x2 + r2 * nBotX, y: y2 + r2 * nBotY };
  const intSunTop = { x: x1 - r1 * nBotX, y: y1 - r1 * nBotY };

  return {
    theta,
    ux,
    uy,
    extSunTop,
    extBodyTop,
    extSunBot,
    extBodyBot,
    apex,
    intSunBot,
    intBodyTop,
    intSunTop,
    intBodyBot,
  };
}

function checkUmbraTouchesEarthCurvature(
  moonX: number,
  moonY: number,
  apexX: number,
  apexY: number,
  earthCx: number,
  earthCy: number,
  earthR: number
): { touches: boolean; hitX: number; hitY: number; depthPx: number } {
  const vx = apexX - moonX;
  const vy = apexY - moonY;
  const segLen = Math.hypot(vx, vy);
  if (segLen < 1e-5) {
    return { touches: false, hitX: earthCx - earthR, hitY: earthCy, depthPx: 0 };
  }
  const dx = vx / segLen;
  const dy = vy / segLen;
  const fx = moonX - earthCx;
  const fy = moonY - earthCy;

  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - earthR * earthR;
  const disc = b * b - 4 * c;
  if (disc < 0) {
    return { touches: false, hitX: earthCx - earthR, hitY: earthCy, depthPx: 0 };
  }
  const tHit = (-b - Math.sqrt(disc)) * 0.5;
  if (tHit < 0 || tHit > segLen) {
    return { touches: false, hitX: earthCx - earthR, hitY: earthCy, depthPx: 0 };
  }
  return {
    touches: true,
    hitX: moonX + dx * tHit,
    hitY: moonY + dy * tHit,
    depthPx: segLen - tHit,
  };
}

export const SchematyAtmosferyIZacmien: React.FC = () => {
  const [selectedLayer, setSelectedLayer] = useState<AtmoLayerId>('STRATO');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [transitPos, setTransitPos] = useState<number>(-0.85);
  const [lunarSideMode, setLunarSideMode] = useState<LunarSideMotionMode>('MOON_MOVES');
  const [clarityPreset, setClarityPreset] = useState<TrybDroznosciTerminatora>('CZYSTY_0KM');
  const [lataPreset, setLataPreset] = useState<TrybLatyCieniaZiemi>('DANJON_75KM');
  const [sliceDistThousandKm, setSliceDistThousandKm] = useState<number>(384);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;
      setTransitPos((prev) => {
        const next = prev + dt * 0.24;
        return next > 1.0 ? -1.0 : next;
      });
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const clarity = PROFILE_DROZNOSCI_TERMINATORA[clarityPreset];
  const specLaty = PROFILE_LAT_CIENIA_ZIEMI[lataPreset];

  // ==================== GEOMETRIA SCHEMATU 0C OPARTA NA WSPÓLNYM SILNIKU ====================
  const lSunCx = 72;
  const lAxisCy = 152;
  const lSunR = 44;
  const lEarthCx = 264;
  const lEarthR = 32; // odpowiada 6 378,14 km w osi poprzecznej schematu poglądowego 0C
  const pxPerKm0C = lEarthR / 6378.1366;

  const darkCoreApexKm = clarity.koniecCzarnegoRdzeniaTysKm;
  const centerFocusKm = clarity.ogniskoSrodkaSloncaTysKm;

  const lEarthDynamicCy =
    lunarSideMode === 'EARTH_MOVES' ? lAxisCy + transitPos * 54 : lAxisCy;
  const lMoonDynamicCy =
    lunarSideMode === 'MOON_MOVES' ? lAxisCy + transitPos * 84 : lAxisCy;

  const earthTangents = computeExactTwoCircleTangents(
    lSunCx,
    lAxisCy,
    lSunR,
    lEarthCx,
    lEarthDynamicCy,
    lEarthR
  );

  // Przeliczenie dokładnych kilometrów ze wspólnego silnika na piksele osi poprzecznej schematu 0C
  const evalSleeveRadiiPx = (thousandKm: number) => {
    const p = obliczPrzekrojTuleiZacmieniaKm(thousandKm, clarityPreset, lataPreset);
    return {
      rDarkCore: p.rCzarnyRdzenKm * pxPerKm0C,
      rCrossedCone: p.rStozekPrzecieciaBrzegKm * pxPerKm0C,
      rAmberIn: p.rMiedz10Km * pxPerKm0C,
      rTurquoiseIn: Math.min(p.rStrato20Km, p.rTurkusWew30Km - 320) * pxPerKm0C,
      rTurquoiseOut: p.rTurkusZew35Km * pxPerKm0C,
      rPureBareUmbra: p.rCzystyCienZiemiKm * pxPerKm0C,
      rPatchedUmbra: p.rCienZLatamiKm * pxPerKm0C,
      rPenumbra: p.rPolcienKm * pxPerKm0C,
    };
  };

  const sliceInfo = evalSleeveRadiiPx(sliceDistThousandKm);
  const moonOrbitKm = obliczPrzekrojTuleiZacmieniaKm(384.4, clarityPreset, lataPreset);
  const moonOrbitRadii = evalSleeveRadiiPx(384.4);

  // ==================== GEOMETRIA SCHEMATU 0D (3 TYPY ZAĆMIEŃ KSIĘŻYCA) ====================
  const crossScale = 72 / moonOrbitKm.rPolcienKm;
  const rPen3 = moonOrbitKm.rPolcienKm * crossScale;
  const rPureUmb3 = moonOrbitKm.rCzystyCienZiemiKm * crossScale;
  const rPatchedUmb3 = moonOrbitKm.rCienZLatamiKm * crossScale;
  const rTurqOut3 = moonOrbitKm.rTurkusZew35Km * crossScale;
  const rTurqIn3 = moonOrbitKm.rStrato20Km * crossScale;
  const rMiedz3 = moonOrbitKm.rMiedz10Km * crossScale;
  const rDarkCoreOnMoon3 = moonOrbitKm.rCzarnyRdzenKm * crossScale;
  const rMoon3 = 1737.151 * crossScale;

  return (
    <div className="flex flex-col gap-5">
      {/* ===================================================================================== */}
      {/* WSPÓLNY PASEK STEROWANIA RUCHEM Z GÓRY W DÓŁ (AUTOMAT + RĘCZNY SUWAK PRZEBIEGU)       */}
      {/* ===================================================================================== */}
      <div className="p-3.5 rounded-2xl bg-slate-950/95 border border-emerald-500/45 shadow-lg flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className={`px-3 py-1.5 rounded-xl border font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              isPlaying
                ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                : 'bg-amber-500/20 border-amber-400/70 text-amber-200'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Wstrzymaj ruch z góry w dół' : 'Odtwórz ruch z góry w dół'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setTransitPos(0);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-mono flex items-center gap-1 cursor-pointer"
            title="Ustaw ciała dokładnie na osi maksimum zaćmienia"
          >
            <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
            <span>Ustaw maksimum (środek)</span>
          </button>
        </div>

        <div className="flex-1 min-w-[230px] flex items-center gap-2.5">
          <span className="font-mono text-[11px] text-slate-400 shrink-0">Góra (wejście)</span>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.005}
            value={transitPos}
            onChange={(e) => {
              setIsPlaying(false);
              setTransitPos(Number(e.target.value));
            }}
            className="flex-1 accent-emerald-400 cursor-pointer"
          />
          <span className="font-mono text-[11px] text-slate-400 shrink-0">Dół (wyjście)</span>
        </div>
      </div>

      {/* ===================================================================================== */}
      {/* SCHEMAT 0A: GLOB ZIEMI I PEŁNY PRZEKRÓJ WARSTW ATMOSFERY (ROZWINIĘTY + SKALA 1:1)     */}
      {/* ===================================================================================== */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-cyan-500/35 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm uppercase tracking-wide">
            <Layers className="w-4 h-4 shrink-0 text-cyan-400" />
            <span>0A. Glob Ziemi i Warstwy Optyczne Atmosfery (0 – 130 km · Wspólne Kąty z Modelem 3D)</span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            Kliknij warstwę na rysunku lub przycisku, aby sprawdzić jej ugięcie, rozszczepienie i rolę
          </span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          Pełny profil atmosfery ziemskiej zsynchronizowany jednym silnikiem z działem{' '}
          <code>Model NASA</code>: cała optyka uginająca i filtrująca światło widzialne mieści się w
          dolnych <strong>0 – 35 km</strong> (ponad 99% masy gazu; dwukrotne ugięcie od{' '}
          <strong>65,7 minuty</strong> przy 0 km w profilu wzorcowym 15°C — do <strong>68,8 minuty</strong>{' '}
          nad chłodnym morzem 10°C — do <strong>0,52 minuty</strong> na 35 km), sztuczne łaty katalogowe
          poszerzające cień Ziemi (<strong>+75 km</strong> Danjona i <strong>+86,9 km</strong> Heralda–Sinnotta)
          wiszą w przezroczystej mezosferze o zerowym ugięciu, a pełna poświata na globie 3D sięga{' '}
          <strong>100 – 115 km</strong>.
        </p>

        <div className="p-3 rounded-xl bg-[#060911] border border-slate-800/90 flex flex-col items-center">
          <svg
            viewBox="0 0 880 378"
            className="w-full max-w-[880px] h-auto rounded-lg bg-[#04070D] border border-slate-800/80"
          >
            <defs>
              <radialGradient id="atmoEarthBody" cx="50%" cy="100%" r="75%">
                <stop offset="0%" stopColor="#1d4ed8" />
                <stop offset="65%" stopColor="#0f172a" />
                <stop offset="100%" stopColor="#020617" />
              </radialGradient>
              <linearGradient id="atmoTropoGrad" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#f97316" stopOpacity="0.52" />
                <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.46" />
                <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.34" />
              </linearGradient>
              <linearGradient id="atmoStratoGrad" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#0284c7" stopOpacity="0.36" />
                <stop offset="55%" stopColor="#06b6d4" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#1e3a8a" stopOpacity="0.18" />
              </linearGradient>
              <linearGradient id="atmoMezoGrad" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stopColor="#1e3a8a" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#312e81" stopOpacity="0.05" />
              </linearGradient>
            </defs>

            <text x="24" y="22" fill="#7dd3fc" fontSize="11" fontWeight="bold" fontFamily="monospace">
              A. PRZEKRÓJ ROZWINIĘTY WARSTW (0 – 130 KM) I BIEG PROMIENI ŚLIZGOWYCH
            </text>
            <text x="24" y="35" fill="#94a3b8" fontSize="7.8" fontFamily="monospace">
              Uwaga skali: wysokość warstw i kąty zakrzywienia powiększone poglądowo (65,7&apos; to w rzeczywistości 1,10°)
            </text>

            <path
              d="M 42 194 A 545 545 0 0 1 518 194 L 496 232 A 495 495 0 0 0 64 232 Z"
              fill="#10b981"
              fillOpacity={selectedLayer === 'TERMO' ? 0.16 : 0.06}
              stroke="#34d399"
              strokeWidth={selectedLayer === 'TERMO' ? 1.8 : 0.8}
              strokeDasharray="4 3"
              className="cursor-pointer"
              onClick={() => setSelectedLayer('TERMO')}
            />
            <path
              d="M 52 212 A 520 520 0 0 1 508 212"
              fill="none"
              stroke="#34d399"
              strokeWidth="1.6"
              strokeOpacity="0.7"
              className="cursor-pointer"
              onClick={() => setSelectedLayer('TERMO')}
            />

            <path
              d="M 64 232 A 495 495 0 0 1 496 232 L 474 274 A 442 442 0 0 0 86 274 Z"
              fill="url(#atmoMezoGrad)"
              stroke="#818cf8"
              strokeWidth={selectedLayer === 'MEZO' ? 1.8 : 0.9}
              className="cursor-pointer"
              onClick={() => setSelectedLayer('MEZO')}
            />
            {/* Sztuczna ściana łaty katalogowej 75 / 86,9 km + obłoki srebrzyste 82-85 km */}
            <path
              d="M 70 242 A 480 480 0 0 1 490 242"
              fill="none"
              stroke="#f43f5e"
              strokeWidth="1.5"
              strokeDasharray="5 3"
              opacity="0.92"
              className="cursor-pointer"
              onClick={() => setSelectedLayer('MEZO')}
            />

            <path
              d="M 86 274 A 442 442 0 0 1 474 274 L 452 318 A 390 390 0 0 0 108 318 Z"
              fill="url(#atmoStratoGrad)"
              stroke="#06b6d4"
              strokeWidth={selectedLayer === 'STRATO' ? 2.0 : 1.0}
              className="cursor-pointer"
              onClick={() => setSelectedLayer('STRATO')}
            />
            <path
              d="M 96 295 A 416 416 0 0 1 464 295"
              fill="none"
              stroke="#22d3ee"
              strokeWidth="6"
              strokeOpacity="0.24"
              className="cursor-pointer"
              onClick={() => setSelectedLayer('STRATO')}
            />

            <path
              d="M 108 318 A 390 390 0 0 1 452 318 L 436 350 A 355 355 0 0 0 124 350 Z"
              fill="url(#atmoTropoGrad)"
              stroke="#f97316"
              strokeWidth={selectedLayer === 'TROPO' ? 2.1 : 1.1}
              className="cursor-pointer"
              onClick={() => setSelectedLayer('TROPO')}
            />

            <path
              d="M 124 350 A 355 355 0 0 1 436 350 L 436 366 L 124 366 Z"
              fill="url(#atmoEarthBody)"
              stroke="#7dd3fc"
              strokeWidth="1.5"
            />
            <text x="280" y="352" fill="#e2e8f0" fontSize="9.8" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              Powierzchnia Ziemi i Oceanu (0 km · R = 6 378,14 km)
            </text>

            {/* Promień 75-100 km: zero ugięcia + zaznaczona łata katalogowa */}
            <line x1="20" y1="162" x2="545" y2="162" stroke="#94a3b8" strokeWidth="1.1" strokeDasharray="3 3" opacity="0.7" />
            <text x="26" y="156" fill="#fda4af" fontSize="7.9" fontWeight="bold" fontFamily="monospace">
              75 / 86,9 km: 0,00&apos; ugięcia — tutaj katalogi NASA wstawiają czarną łatę cienia!
            </text>

            {/* Promień 20-35 km: ozonosfera */}
            <path d="M 20 212 L 265 212 Q 355 213 545 230" fill="none" stroke="#22d3ee" strokeWidth="2" />
            <text x="346" y="210" fill="#67e8f9" fontSize="8.1" fontWeight="bold" fontFamily="monospace">
              Ozon 20–35 km: turkus (0,52&apos;–5,6&apos; · rozszczep &lt;9&quot;)
            </text>

            {/* Promień 10-12 km: górna troposfera / tropopauza + chmury lodowe */}
            <path d="M 20 251 L 260 251 Q 355 256 545 295" fill="none" stroke="#fb923c" strokeWidth="2.1" />
            <text x="334" y="272" fill="#fdba74" fontSize="8.1" fontWeight="bold" fontFamily="monospace">
              10–12 km (+lód halo 22°): miedź (19,8&apos;–24,6&apos;)
            </text>

            {/* Promień 0-5 km: głęboka czerwień */}
            <path d="M 20 280 L 252 280 Q 345 292 542 352" fill="none" stroke="#ef4444" strokeWidth="2.4" />
            <line x1="230" y1="280" x2="216" y2="264" stroke="#38bdf8" strokeWidth="1.2" opacity="0.85" />
            <line x1="248" y1="281" x2="242" y2="263" stroke="#38bdf8" strokeWidth="1.2" opacity="0.85" />
            <text x="122" y="260" fill="#7dd3fc" fontSize="7.6" fontFamily="monospace">
              wybicie błękitu (~78 mas)
            </text>
            <text x="332" y="334" fill="#fca5a5" fontSize="8.2" fontWeight="bold" fontFamily="monospace">
              0–5 km: czerwień (40,9&apos;–65,7&apos; · 10°C: do 68,8&apos;)
            </text>

            <text x="280" y="308" fill="#fed7aa" fontSize="8.3" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              TROPOSFERA: 0 – 12 km (79% masy · chmury i lód 6–12 km)
            </text>
            <text x="280" y="265" fill="#a5f3fc" fontSize="8.3" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              STRATOSFERA I OZON: 12 – 50 km (20,9% masy · 19,8&apos; → 3,6&quot;)
            </text>
            <text x="280" y="224" fill="#c7d2fe" fontSize="8.1" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              MEZOSFERA: 50 – 87 km (&lt;0,1% · obłoki 83 km · łaty 75 / 86,9 km)
            </text>
            <text x="280" y="183" fill="#6ee7b7" fontSize="8.0" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              87 – 130 km: POŚWIATA SODU I TLENU · JONOSFERA · LINIA KÁRMÁNA
            </text>

            <line x1="564" y1="16" x2="564" y2="362" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="5 4" />

            <text x="580" y="24" fill="#fcd34d" fontSize="11" fontWeight="bold" fontFamily="monospace">
              B. TA SAMA ATMOSFERA W SKALI 1:1
            </text>
            <text x="580" y="38" fill="#94a3b8" fontSize="8.2" fontFamily="monospace">
              Glob R = 6 378 km → warstwa 35 km to 0,55% R⊕
            </text>

            <circle cx="722" cy="168" r="92" fill="url(#atmoEarthBody)" stroke="#38bdf8" strokeWidth="0.9" />
            <circle cx="722" cy="168" r="92.50" fill="none" stroke="#22d3ee" strokeWidth="0.9" />
            <circle cx="722" cy="168" r="93.25" fill="none" stroke="#f43f5e" strokeWidth="0.9" strokeDasharray="3 2" />
            <circle cx="722" cy="168" r="93.66" fill="none" stroke="#34d399" strokeWidth="0.7" opacity="0.65" />

            <text x="722" y="166" fill="#e2e8f0" fontSize="9.5" fontWeight="bold" fontFamily="monospace" textAnchor="middle">
              Ziemia 1:1
            </text>
            <text x="722" y="179" fill="#94a3b8" fontSize="8" fontFamily="monospace" textAnchor="middle">
              R = 6 378 km
            </text>

            <rect x="580" y="278" width="284" height="86" rx="6" fill="#090E1A" stroke="#1e293b" />
            <text x="590" y="295" fill="#fb923c" fontSize="8.1" fontFamily="monospace">
              • 0–12 km (0,19% R⊕): czerwień 19,8&apos;–65,7&apos;
            </text>
            <text x="590" y="311" fill="#22d3ee" fontSize="8.1" fontFamily="monospace">
              • 20–35 km (0,55% R⊕): turkus ozonu 0,52&apos;–5,6&apos;
            </text>
            <text x="590" y="327" fill="#fda4af" fontSize="8.1" fontFamily="monospace">
              • 75 / 86,9 km (1,36% R⊕): sztuczna czarna łata!
            </text>
            <text x="590" y="343" fill="#6ee7b7" fontSize="8.1" fontFamily="monospace">
              • 100–115 km (1,80% R⊕): poświata górna w 3D
            </text>
          </svg>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {ATMO_LAYERS.map((layer) => {
            const highlighted = layer.id === selectedLayer;
            return (
              <div
                key={layer.id}
                onClick={() => setSelectedLayer(layer.id)}
                className={`p-3.5 rounded-xl border space-y-1.5 text-xs transition-all cursor-pointer ${
                  layer.bandBgClass
                } ${highlighted ? 'ring-1 ring-white/40 shadow-lg' : 'opacity-95 hover:opacity-100'}`}
              >
                <div className="font-bold text-sm" style={{ color: layer.accentHex }}>
                  {layer.name} — {layer.rangeKm}
                </div>
                <div className="text-slate-200">
                  <span className="text-slate-400 font-mono">Udział masy gazu:</span> {layer.massShare}
                </div>
                <div className="text-slate-200">
                  <span className="text-slate-400 font-mono">Ugięcie promienia:</span>{' '}
                  <span className="font-semibold text-amber-200">{layer.refractionAngle}</span>
                </div>
                <p className="text-slate-200 leading-relaxed pt-0.5 m-0">{layer.opticalRole}</p>
                <p className="text-slate-300/95 italic text-[11px] pt-0.5 m-0">{layer.shadowPatchNote}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ===================================================================================== */}
      {/* SCHEMAT 0B: CZTERY RUCHOME SCHEMATY ZAĆMIEŃ SŁOŃCA (RUCH KSIĘŻYCA Z GÓRY W DÓŁ!)       */}
      {/* ===================================================================================== */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-amber-500/35 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm uppercase tracking-wide">
            <Sun className="w-4 h-4 shrink-0 text-amber-400" />
            <span>
              0B. Cztery Ruchome Schematy Zaćmień Słońca — Przejście Księżyca z Góry w Dół Przed Ziemią
            </span>
          </div>
          <span className="font-mono text-[10px] text-emerald-300">
            Księżyc przesuwa się w pionie z góry w dół · stożek cienia i widok tarczy reagują na żywo
          </span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          Księżyc wędruje w 2D <strong>z góry w dół</strong> przed oświetloną półkulą Ziemi, przecinając
          bieg promieni słonecznych. Pamiętaj o wykrytej w module rozbieżności katalogowej: w czystej
          geometrii trzech brył (Słońce 695 700 km, jedna bryła Księżyca 1737,151 km) stożek daje
          szerokość i czas trwania odbiegające od pomiarów terenowych w <strong>100% zaćmień całkowitych</strong>,
          dlatego oficjalne kanony pompują w obliczeniach Słońce (+289 lub +521 km) i stosują dwa różne
          promienie Księżyca jednocześnie.
        </p>

        <div className="flex flex-col gap-3.5">
          {SOLAR_DIAGRAMS.map((spec) => {
            const sunCx = 80;
            const sunCy = 118;
            const sunR = 46;
            const earthCx = 714;
            const earthCy = 118;
            const earthR = 36;
            const moonR = 12.6;

            const moonDynamicCy =
              spec.id === 'PARTIAL'
                ? sunCy - 36 + transitPos * 18
                : sunCy + transitPos * 38;

            const tang = computeExactTwoCircleTangents(
              sunCx,
              sunCy,
              sunR,
              spec.moonCx,
              moonDynamicCy,
              moonR
            );

            const hitInfo = checkUmbraTouchesEarthCurvature(
              spec.moonCx,
              moonDynamicCy,
              tang.apex.x,
              tang.apex.y,
              earthCx,
              earthCy,
              earthR
            );

            const farRightX = 760;
            const penTopAtFarY = evalLineYAtX(
              tang.intSunBot.x,
              tang.intSunBot.y,
              tang.intBodyTop.x,
              tang.intBodyTop.y,
              farRightX
            );
            const penBotAtFarY = evalLineYAtX(
              tang.intSunTop.x,
              tang.intSunTop.y,
              tang.intBodyBot.x,
              tang.intBodyBot.y,
              farRightX
            );

            const extTopAtFarY = evalLineYAtX(
              tang.extSunTop.x,
              tang.extSunTop.y,
              tang.extBodyTop.x,
              tang.extBodyTop.y,
              farRightX
            );
            const extBotAtFarY = evalLineYAtX(
              tang.extSunBot.x,
              tang.extSunBot.y,
              tang.extBodyBot.x,
              tang.extBodyBot.y,
              farRightX
            );

            const maskId = `earthOpaqueMask_${spec.id}`;

            const viewCx = 817;
            const viewCy = 90;
            const sunAppR = 18.4;
            const moonAppR =
              spec.id === 'TOTAL'
                ? 19.9
                : spec.id === 'ANNULAR'
                ? 15.0
                : spec.id === 'HYBRID'
                ? hitInfo.touches
                  ? 18.9
                  : 17.5
                : 17.8;

            const moonViewDy =
              spec.id === 'PARTIAL' ? -16 + transitPos * 10 : transitPos * 33;
            const moonViewDx = spec.id === 'PARTIAL' ? 8 + transitPos * 14 : 0;
            const centerSep = Math.hypot(moonViewDx, moonViewDy);
            const isCurrentlyTotalInView =
              moonAppR >= sunAppR && centerSep <= moonAppR - sunAppR + 0.6;
            const isCurrentlyAnnularInView =
              moonAppR < sunAppR && centerSep <= sunAppR - moonAppR + 0.8;
            const isAnyOverlapInView = centerSep < sunAppR + moonAppR;

            return (
              <div
                key={spec.id}
                className="p-3 rounded-xl bg-[#060911] border border-slate-800/95 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <span
                    className="text-xs font-mono font-bold uppercase tracking-wide"
                    style={{ color: spec.accentColor }}
                  >
                    {spec.badge}
                  </span>
                  <span className="text-[11px] text-slate-300 font-medium">{spec.title}</span>
                </div>

                <svg
                  viewBox="0 0 880 234"
                  className="w-full max-w-[880px] h-auto rounded-lg bg-[#04070D] border border-slate-800/80 mx-auto"
                >
                  <defs>
                    <radialGradient id={`sunG_${spec.id}`} cx="45%" cy="45%" r="55%">
                      <stop offset="0%" stopColor="#fef9c3" />
                      <stop offset="65%" stopColor="#f59e0b" />
                      <stop offset="100%" stopColor="#b45309" />
                    </radialGradient>
                    <radialGradient id={`earthG_${spec.id}`} cx="30%" cy="45%" r="70%">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="60%" stopColor="#0284c7" />
                      <stop offset="100%" stopColor="#0f172a" />
                    </radialGradient>
                    <mask id={maskId}>
                      <rect x="0" y="0" width="762" height="234" fill="white" />
                      <circle cx={earthCx} cy={earthCy} r={earthR - 0.4} fill="black" />
                      <rect
                        x={earthCx}
                        y={earthCy - earthR}
                        width={764 - earthCx}
                        height={earthR * 2}
                        fill="black"
                      />
                    </mask>
                  </defs>

                  <line
                    x1="18"
                    y1={earthCy}
                    x2="758"
                    y2={earthCy}
                    stroke="#1e293b"
                    strokeWidth="1"
                    strokeDasharray="5 4"
                  />

                  <line
                    x1={spec.moonCx}
                    y1="26"
                    x2={spec.moonCx}
                    y2="178"
                    stroke="#334155"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <polygon
                    points={`${spec.moonCx},183 ${spec.moonCx - 3.5},175 ${spec.moonCx + 3.5},175`}
                    fill="#64748b"
                  />
                  <text
                    x={spec.moonCx}
                    y="19"
                    fill="#94a3b8"
                    fontSize="7.6"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    ↓ tor ruchu ☾
                  </text>

                  <g mask={`url(#${maskId})`}>
                    <polygon
                      points={`${tang.intBodyTop.x},${tang.intBodyTop.y} ${farRightX},${penTopAtFarY} ${farRightX},${penBotAtFarY} ${tang.intBodyBot.x},${tang.intBodyBot.y}`}
                      fill="#38bdf8"
                      fillOpacity="0.085"
                    />
                    <line
                      x1={tang.intSunBot.x}
                      y1={tang.intSunBot.y}
                      x2={farRightX}
                      y2={penTopAtFarY}
                      stroke="#38bdf8"
                      strokeWidth="1.05"
                      strokeDasharray="5 4"
                      opacity="0.65"
                    />
                    <line
                      x1={tang.intSunTop.x}
                      y1={tang.intSunTop.y}
                      x2={farRightX}
                      y2={penBotAtFarY}
                      stroke="#38bdf8"
                      strokeWidth="1.05"
                      strokeDasharray="5 4"
                      opacity="0.65"
                    />

                    <polygon
                      points={`${tang.apex.x},${tang.apex.y} ${farRightX},${extBotAtFarY} ${farRightX},${extTopAtFarY}`}
                      fill="#f59e0b"
                      fillOpacity="0.11"
                    />
                    <line
                      x1={tang.extSunTop.x}
                      y1={tang.extSunTop.y}
                      x2={farRightX}
                      y2={extTopAtFarY}
                      stroke="#fbbf24"
                      strokeWidth="1.25"
                      opacity="0.86"
                    />
                    <line
                      x1={tang.extSunBot.x}
                      y1={tang.extSunBot.y}
                      x2={farRightX}
                      y2={extBotAtFarY}
                      stroke="#fbbf24"
                      strokeWidth="1.25"
                      opacity="0.86"
                    />
                    <polygon
                      points={`${tang.extBodyTop.x},${tang.extBodyTop.y} ${tang.apex.x},${tang.apex.y} ${tang.extBodyBot.x},${tang.extBodyBot.y}`}
                      fill="#010206"
                      fillOpacity="0.97"
                      stroke="#334155"
                      strokeWidth="0.55"
                    />
                  </g>

                  <circle
                    cx={sunCx}
                    cy={sunCy}
                    r={sunR}
                    fill={`url(#sunG_${spec.id})`}
                    stroke="#fde68a"
                    strokeWidth="1.4"
                  />
                  <text
                    x={sunCx}
                    y={sunCy - 2}
                    fill="#0f172a"
                    fontSize="10.5"
                    fontWeight="bold"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    Słońce
                  </text>
                  <text
                    x={sunCx}
                    y={sunCy + 10}
                    fill="#0f172a"
                    fontSize="7.8"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    R = 695 700 km
                  </text>

                  <g transform={`translate(${spec.moonCx}, ${moonDynamicCy})`}>
                    <circle cx="0" cy="0" r={moonR} fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1" />
                    <path
                      d={`M 0 ${-moonR} A ${moonR} ${moonR} 0 0 1 0 ${moonR} Z`}
                      fill="#020617"
                    />
                  </g>

                  <circle
                    cx={earthCx}
                    cy={earthCy}
                    r={earthR + 1}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="0.9"
                    opacity="0.55"
                  />
                  <circle
                    cx={earthCx}
                    cy={earthCy}
                    r={earthR}
                    fill={`url(#earthG_${spec.id})`}
                    stroke="#7dd3fc"
                    strokeWidth="1.2"
                  />
                  <path
                    d={`M ${earthCx} ${earthCy - earthR} A ${earthR} ${earthR} 0 0 1 ${earthCx} ${earthCy + earthR} Z`}
                    fill="#020617"
                    fillOpacity="0.84"
                  />

                  {hitInfo.touches && (
                    <circle
                      cx={hitInfo.hitX + 1.2}
                      cy={hitInfo.hitY}
                      r={clampVal(1.6 + hitInfo.depthPx * 0.14, 1.8, 4.8)}
                      fill="#000000"
                      stroke="#34d399"
                      strokeWidth="1.1"
                    />
                  )}

                  {spec.id === 'HYBRID' && (
                    <text
                      x={earthCx}
                      y={earthCy - earthR - 9}
                      fill={hitInfo.touches ? '#34d399' : '#fbbf24'}
                      fontSize="8"
                      fontWeight="bold"
                      fontFamily="monospace"
                      textAnchor="middle"
                    >
                      {hitInfo.touches
                        ? '● TERAZ NA WYBRZUSZENIU: PEŁNE!'
                        : '◎ TERAZ NA KRZYWIŹNIE: OBRĄCZKA'}
                    </text>
                  )}

                  <line x1={sunCx} y1="210" x2={earthCx} y2="210" stroke="#475569" strokeWidth="1" />
                  <line x1={sunCx} y1="205" x2={sunCx} y2="215" stroke="#475569" strokeWidth="1" />
                  <line x1={earthCx} y1="205" x2={earthCx} y2="215" stroke="#475569" strokeWidth="1" />
                  <text
                    x="335"
                    y="223"
                    fill="#94a3b8"
                    fontSize="8"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    Pełna oś Słońce–Ziemia: śr. 149,6 mln km (1 j.a.)
                  </text>

                  <line
                    x1={spec.moonCx}
                    y1="193"
                    x2={earthCx}
                    y2="193"
                    stroke={spec.accentColor}
                    strokeWidth="1.1"
                  />
                  <line
                    x1={spec.moonCx}
                    y1="188"
                    x2={spec.moonCx}
                    y2="198"
                    stroke={spec.accentColor}
                    strokeWidth="1.1"
                  />
                  <line
                    x1={earthCx}
                    y1="188"
                    x2={earthCx}
                    y2="198"
                    stroke={spec.accentColor}
                    strokeWidth="1.1"
                  />
                  <text
                    x={(spec.moonCx + earthCx) * 0.5}
                    y="187"
                    fill={spec.accentColor}
                    fontSize="8"
                    fontWeight="bold"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    Księżyc–Ziemia: {spec.distLabel}
                  </text>

                  <rect x="766" y="18" width="102" height="154" rx="8" fill="#090E1A" stroke="#334155" />
                  <text
                    x={viewCx}
                    y="34"
                    fill="#fde68a"
                    fontSize="8"
                    fontWeight="bold"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    WIDOK Z ZIEMI
                  </text>

                  {isCurrentlyTotalInView && (
                    <>
                      <circle cx={viewCx} cy={viewCy} r="27" fill="#fef08a" fillOpacity="0.16" />
                      <circle cx={viewCx} cy={viewCy} r="22.5" fill="#fde68a" fillOpacity="0.32" />
                    </>
                  )}

                  <circle cx={viewCx} cy={viewCy} r={sunAppR} fill={`url(#sunG_${spec.id})`} />
                  <circle
                    cx={viewCx + moonViewDx}
                    cy={viewCy + moonViewDy}
                    r={moonAppR}
                    fill="#04070D"
                    stroke={isCurrentlyTotalInView ? '#f8fafc' : '#1e293b'}
                    strokeWidth="0.7"
                  />

                  <text
                    x={viewCx}
                    y="156"
                    fill={
                      isCurrentlyTotalInView
                        ? '#34d399'
                        : isCurrentlyAnnularInView
                        ? '#fbbf24'
                        : isAnyOverlapInView
                        ? '#7dd3fc'
                        : '#64748b'
                    }
                    fontSize="7.6"
                    fontWeight="bold"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {isCurrentlyTotalInView
                      ? 'Faza pełna!'
                      : isCurrentlyAnnularInView
                      ? 'Obrączka ognia!'
                      : isAnyOverlapInView
                      ? 'Faza częściowa'
                      : 'Poza tarczą ☉'}
                  </text>
                </svg>

                <p className="text-[11px] text-slate-300 leading-relaxed px-1">{spec.caption}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ===================================================================================== */}
      {/* SCHEMAT 0C: ZAĆMIENIE KSIĘŻYCA — STOŻEK PRZECIĘCIA, CHMURY I SZTUCZNA ŁATA KATALOGOWA  */}
      {/* ===================================================================================== */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-rose-500/35 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-rose-300 font-bold text-sm uppercase tracking-wide">
            <Moon className="w-4 h-4 shrink-0 text-rose-400" />
            <span>
              0C. Zaćmienie Księżyca — Stożek Przecięcia, Chmury oraz Sztuczna Łata Katalogowa (+75 / +86,9 km)
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setLunarSideMode('MOON_MOVES')}
              className={`px-2.5 py-1 rounded-lg border text-[10px] font-mono cursor-pointer ${
                lunarSideMode === 'MOON_MOVES'
                  ? 'bg-rose-500/25 border-rose-400 text-white font-bold'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              Ruch Księżyca z góry w dół
            </button>
            <button
              type="button"
              onClick={() => setLunarSideMode('EARTH_MOVES')}
              className={`px-2.5 py-1 rounded-lg border text-[10px] font-mono cursor-pointer ${
                lunarSideMode === 'EARTH_MOVES'
                  ? 'bg-cyan-500/25 border-cyan-400 text-white font-bold'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              Ruch Ziemi (z tuleją) z góry w dół
            </button>
          </div>
        </div>

        {/* 1. PRZEŁĄCZNIK DROŻNOŚCI ATMOSFERY */}
        <div className="p-3 rounded-xl bg-slate-900/90 border border-rose-500/30 space-y-2 text-xs">
          <div className="flex items-center gap-2 text-amber-200 font-bold">
            <Cloud className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              1. Drożność dolnej atmosfery (czy przed Księżycem tworzy się stożek przecięcia?):
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(['CZYSTY_0KM', 'CHMURY_5KM', 'WULKAN_12KM'] as const).map((pid) => {
              const p = PROFILE_DROZNOSCI_TERMINATORA[pid];
              const active = clarityPreset === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => setClarityPreset(pid)}
                  className={`px-3 py-2 rounded-xl border text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-rose-500/20 border-rose-400 text-white shadow-md'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className="text-[11px] font-bold text-rose-200">{p.etykietaPrzycisku}</div>
                  <div className="text-[10px] font-mono text-slate-300 mt-0.5">
                    {p.etykietaDanjona} · rdzeń {p.koniecCzarnegoRdzeniaTysKm} tys. km
                  </div>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-200 leading-relaxed pt-0.5">{clarity.opisFizyczny}</p>
        </div>

        {/* 2. PRZEŁĄCZNIK SZTUCZNEJ ŁATY KATALOGOWEJ CIENIA ZIEMI (WPROST ZE SCENY 3D!) */}
        <div className="p-3 rounded-xl bg-slate-900/90 border border-emerald-500/35 space-y-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-300 font-bold">
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
            <span>
              2. Sztuczna łata katalogowa cienia Ziemi w mezosferze (zgodna z pierścieniami w dziale Model NASA):
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(['CZYSTA_0KM', 'DANJON_75KM', 'HERALD_86_9KM'] as const).map((lid) => {
              const l = PROFILE_LAT_CIENIA_ZIEMI[lid];
              const active = lataPreset === lid;
              return (
                <button
                  key={lid}
                  type="button"
                  onClick={() => setLataPreset(lid)}
                  className={`px-3 py-2 rounded-xl border text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-md'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className="text-[11px] font-bold text-emerald-200">{l.etykietaKrotka}</div>
                  <div className="text-[10px] font-mono text-slate-300 mt-0.5">
                    Stożek: {(l.dlugoscStozkaTysKm / 1000).toFixed(3)} mln km · ściana +{l.dodatkowaScianaKm} km
                  </div>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-200 leading-relaxed pt-0.5">{specLaty.opisLaty}</p>
        </div>

        <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-wrap items-center gap-3 text-xs">
          <span className="font-mono text-slate-300 shrink-0">
            Miejsce przekroju rury po prawej:{' '}
            <strong className="text-cyan-300">{sliceDistThousandKm} tys. km</strong>
          </span>
          <input
            type="range"
            min={60}
            max={415}
            step={2}
            value={sliceDistThousandKm}
            onChange={(e) => setSliceDistThousandKm(Number(e.target.value))}
            className="flex-1 min-w-[180px] accent-cyan-400 cursor-pointer"
          />
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: '140 tys. (pusta tuleja)', val: 140 },
              { label: '269 tys. (koniec czerni 0 km)', val: 269 },
              { label: '384 tys. (orbita ☾)', val: 384 },
            ].map((p) => (
              <button
                key={p.val}
                type="button"
                onClick={() => setSliceDistThousandKm(p.val)}
                className={`px-2 py-1 rounded-lg border text-[10px] font-mono cursor-pointer ${
                  Math.abs(sliceDistThousandKm - p.val) <= 6
                    ? 'bg-cyan-500/25 border-cyan-400 text-white'
                    : 'bg-slate-950 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#060911] border border-slate-800/90 flex flex-col items-center">
          <svg
            viewBox="0 0 880 324"
            className="w-full max-w-[880px] h-auto rounded-lg bg-[#04070D] border border-slate-800/80"
          >
            <defs>
              <radialGradient id="sleeveSunG" cx="45%" cy="45%" r="55%">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="65%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#b45309" />
              </radialGradient>
              <radialGradient id="sleeveEarthG" cx="30%" cy="45%" r="70%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="60%" stopColor="#0284c7" />
                <stop offset="100%" stopColor="#0f172a" />
              </radialGradient>
              <clipPath id="lunarLongitudinalPane">
                <rect x="0" y="0" width="674" height="324" />
              </clipPath>
            </defs>

            {(() => {
              const spanPx = 398;
              const distAtEnd = 425;
              const lenScale = spanPx / distAtEnd;
              const ux = earthTangents.ux;
              const uy = earthTangents.uy;
              const nx = -uy;
              const ny = ux;

              const axisPt = (dThousandKm: number, offsetPerpPx = 0) => {
                const s = dThousandKm * lenScale;
                return {
                  x: lEarthCx + ux * s + nx * offsetPerpPx,
                  y: lEarthDynamicCy + uy * s + ny * offsetPerpPx,
                };
              };

              const pEndCenter = axisPt(distAtEnd, 0);
              const pDarkApex = axisPt(darkCoreApexKm, 0);
              const pFocusCenter = axisPt(centerFocusKm, 0);
              const xMoon = lEarthCx + 384.4 * lenScale;
              const xSlice = lEarthCx + sliceDistThousandKm * lenScale;

              const rEnd = evalSleeveRadiiPx(distAtEnd);

              const eTop = axisPt(0, -lEarthR);
              const eBot = axisPt(0, lEarthR);
              const eTopMid = axisPt(0, -(lEarthR + 1.0));
              const eBotMid = axisPt(0, lEarthR + 1.0);
              const eTopOut = axisPt(0, -(lEarthR + 1.9));
              const eBotOut = axisPt(0, lEarthR + 1.9);

              // Obrys sztucznej łaty katalogowej (+75 / +86,9 km, powiększony poglądowo o +2,8 px dla widoczności obok czystej linii szmaragdowej)
              const patchExtraVisPx =
                lataPreset === 'CZYSTA_0KM'
                  ? 0
                  : lataPreset === 'DANJON_75KM'
                  ? 2.8
                  : 3.4;
              const ePatchTop = axisPt(0, -(lEarthR + patchExtraVisPx));
              const ePatchBot = axisPt(0, lEarthR + patchExtraVisPx);
              const endPureTop = axisPt(distAtEnd, -rEnd.rPureBareUmbra);
              const endPureBot = axisPt(distAtEnd, rEnd.rPureBareUmbra);
              const endPatchTop = axisPt(distAtEnd, -(rEnd.rPureBareUmbra + patchExtraVisPx));
              const endPatchBot = axisPt(distAtEnd, rEnd.rPureBareUmbra + patchExtraVisPx);

              const endAmbTop = axisPt(distAtEnd, -rEnd.rAmberIn);
              const endAmbBot = axisPt(distAtEnd, rEnd.rAmberIn);
              const endTurqInTop = axisPt(distAtEnd, -rEnd.rTurquoiseIn);
              const endTurqInBot = axisPt(distAtEnd, rEnd.rTurquoiseIn);
              const endTurqOutTop = axisPt(distAtEnd, -rEnd.rTurquoiseOut);
              const endTurqOutBot = axisPt(distAtEnd, rEnd.rTurquoiseOut);

              const endCrossTop = axisPt(distAtEnd, -rEnd.rCrossedCone);
              const endCrossBot = axisPt(distAtEnd, rEnd.rCrossedCone);

              const xFarPen = 668;
              const penTopFarY = evalLineYAtX(
                earthTangents.intSunBot.x,
                earthTangents.intSunBot.y,
                earthTangents.intBodyTop.x,
                earthTangents.intBodyTop.y,
                xFarPen
              );
              const penBotFarY = evalLineYAtX(
                earthTangents.intSunTop.x,
                earthTangents.intSunTop.y,
                earthTangents.intBodyBot.x,
                earthTangents.intBodyBot.y,
                xFarPen
              );

              const axisYAtMoon = evalLineYAtX(
                lEarthCx,
                lEarthDynamicCy,
                pEndCenter.x,
                pEndCenter.y,
                xMoon
              );
              const moonOffsetFromShadowAxisPx = Math.abs(lMoonDynamicCy - axisYAtMoon);
              const moonLiveFill =
                moonOffsetFromShadowAxisPx < moonOrbitRadii.rDarkCore
                  ? '#090d16'
                  : moonOffsetFromShadowAxisPx <= moonOrbitRadii.rTurquoiseIn - 1.5
                  ? clarityPreset === 'CZYSTY_0KM'
                    ? '#dc2626'
                    : '#7f1d1d'
                  : moonOffsetFromShadowAxisPx <= moonOrbitRadii.rTurquoiseOut + 1.2
                  ? '#0891b2'
                  : moonOffsetFromShadowAxisPx <= moonOrbitRadii.rPureBareUmbra + patchExtraVisPx
                  ? '#be123c'
                  : moonOffsetFromShadowAxisPx <= moonOrbitRadii.rPenumbra
                  ? '#94a3b8'
                  : '#f1f5f9';

              const axisYAtSlice = evalLineYAtX(
                lEarthCx,
                lEarthDynamicCy,
                pEndCenter.x,
                pEndCenter.y,
                xSlice
              );
              const moonRelInSliceY =
                Math.abs(sliceDistThousandKm - 384.4) < 28
                  ? (lMoonDynamicCy - axisYAtSlice) * 1.45
                  : null;

              return (
                <>
                  <g clipPath="url(#lunarLongitudinalPane)">
                    {/* Półcień */}
                    <polygon
                      points={`${earthTangents.intBodyTop.x},${earthTangents.intBodyTop.y} ${xFarPen},${penTopFarY} ${xFarPen},${penBotFarY} ${earthTangents.intBodyBot.x},${earthTangents.intBodyBot.y}`}
                      fill="#94a3b8"
                      fillOpacity="0.06"
                    />
                    <line
                      x1={earthTangents.intSunBot.x}
                      y1={earthTangents.intSunBot.y}
                      x2={xFarPen}
                      y2={penTopFarY}
                      stroke="#94a3b8"
                      strokeWidth="1"
                      strokeDasharray="5 4"
                      opacity="0.5"
                    />
                    <line
                      x1={earthTangents.intSunTop.x}
                      y1={earthTangents.intSunTop.y}
                      x2={xFarPen}
                      y2={penBotFarY}
                      stroke="#94a3b8"
                      strokeWidth="1"
                      strokeDasharray="5 4"
                      opacity="0.5"
                    />

                    {/* Oś cienia Ziemi */}
                    <line
                      x1={lSunCx}
                      y1={lAxisCy}
                      x2={pEndCenter.x}
                      y2={pEndCenter.y}
                      stroke="#1e293b"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />

                    {/* 0. SZTUCZNY KOŁNIERZ ŁATY KATALOGOWEJ (+75 / +86,9 km) NA ZEWNĄTRZ CZYSTEGO CIENIA ZIEMI */}
                    {patchExtraVisPx > 0 && (
                      <>
                        <polygon
                          points={`${ePatchTop.x},${ePatchTop.y} ${endPatchTop.x},${endPatchTop.y} ${endPureTop.x},${endPureTop.y} ${eTop.x},${eTop.y}`}
                          fill="#f43f5e"
                          fillOpacity="0.28"
                        />
                        <polygon
                          points={`${eBot.x},${eBot.y} ${endPureBot.x},${endPureBot.y} ${endPatchBot.x},${endPatchBot.y} ${ePatchBot.x},${ePatchBot.y}`}
                          fill="#f43f5e"
                          fillOpacity="0.28"
                        />
                        <line
                          x1={ePatchTop.x}
                          y1={ePatchTop.y}
                          x2={endPatchTop.x}
                          y2={endPatchTop.y}
                          stroke="#f43f5e"
                          strokeWidth="1.3"
                          strokeDasharray="4 2"
                        />
                        <line
                          x1={ePatchBot.x}
                          y1={ePatchBot.y}
                          x2={endPatchBot.x}
                          y2={endPatchBot.y}
                          stroke="#f43f5e"
                          strokeWidth="1.3"
                          strokeDasharray="4 2"
                        />
                      </>
                    )}

                    {/* Szmaragdowa granica CZYSTEGO cienia gołej Ziemi 0 km (dokładnie jak w 3D!) */}
                    <line
                      x1={eTop.x}
                      y1={eTop.y}
                      x2={endPureTop.x}
                      y2={endPureTop.y}
                      stroke="#34d399"
                      strokeWidth="1.05"
                      strokeDasharray="3 3"
                      opacity="0.85"
                    />
                    <line
                      x1={eBot.x}
                      y1={eBot.y}
                      x2={endPureBot.x}
                      y2={endPureBot.y}
                      stroke="#34d399"
                      strokeWidth="1.05"
                      strokeDasharray="3 3"
                      opacity="0.85"
                    />

                    {/* 1. TULEJA CZERWONA (warstwa zbieżna przed ogniskiem) */}
                    <polygon
                      points={`${eTop.x},${eTop.y} ${endAmbTop.x},${endAmbTop.y} ${endAmbBot.x},${endAmbBot.y} ${eBot.x},${eBot.y}`}
                      fill="#dc2626"
                      fillOpacity="0.24"
                    />

                    {/* 1B. STOŻEK PRZECIĘCIA (KLEPSYDRA!) */}
                    {darkCoreApexKm < distAtEnd && (
                      <>
                        <polygon
                          points={`${pDarkApex.x},${pDarkApex.y} ${endCrossTop.x},${endCrossTop.y} ${endCrossBot.x},${endCrossBot.y}`}
                          fill="#ef4444"
                          fillOpacity="0.34"
                        />
                        <line
                          x1={eTop.x}
                          y1={eTop.y}
                          x2={endCrossBot.x}
                          y2={endCrossBot.y}
                          stroke="#f87171"
                          strokeWidth="1.35"
                          strokeDasharray="5 3"
                          opacity="0.92"
                        />
                        <line
                          x1={eBot.x}
                          y1={eBot.y}
                          x2={endCrossTop.x}
                          y2={endCrossTop.y}
                          stroke="#f87171"
                          strokeWidth="1.35"
                          strokeDasharray="5 3"
                          opacity="0.92"
                        />
                      </>
                    )}

                    {/* 2. ŚCIANKA BURSZTYNOWA TULEI (10–20 km) */}
                    <polygon
                      points={`${eTopMid.x},${eTopMid.y} ${endTurqInTop.x},${endTurqInTop.y} ${endAmbTop.x},${endAmbTop.y} ${eTop.x},${eTop.y}`}
                      fill="#f59e0b"
                      fillOpacity="0.44"
                    />
                    <polygon
                      points={`${eBot.x},${eBot.y} ${endAmbBot.x},${endAmbBot.y} ${endTurqInBot.x},${endTurqInBot.y} ${eBotMid.x},${eBotMid.y}`}
                      fill="#f59e0b"
                      fillOpacity="0.44"
                    />

                    {/* 3. ŚCIANKA TURKUSOWA OZONU (20–35 km) */}
                    <polygon
                      points={`${eTopOut.x},${eTopOut.y} ${endTurqOutTop.x},${endTurqOutTop.y} ${endTurqInTop.x},${endTurqInTop.y} ${eTopMid.x},${eTopMid.y}`}
                      fill="#06b6d4"
                      fillOpacity="0.82"
                    />
                    <polygon
                      points={`${eBotMid.x},${eBotMid.y} ${endTurqInBot.x},${endTurqInBot.y} ${endTurqOutBot.x},${endTurqOutBot.y} ${eBotOut.x},${eBotOut.y}`}
                      fill="#06b6d4"
                      fillOpacity="0.82"
                    />

                    {/* 4. CZARNY STOŻEK RDZENIA CIENIA ZA ZIEMIĄ */}
                    <polygon
                      points={`${eTop.x},${eTop.y} ${pDarkApex.x},${pDarkApex.y} ${eBot.x},${eBot.y}`}
                      fill="#010206"
                    />

                    <text
                      x={Math.min(460, (lEarthCx + pDarkApex.x) * 0.5)}
                      y={(lEarthDynamicCy + pDarkApex.y) * 0.5 + 3}
                      fill="#94a3b8"
                      fontSize="7.6"
                      fontWeight="bold"
                      fontFamily="monospace"
                      textAnchor="middle"
                    >
                      CZARNY RDZEŃ ({darkCoreApexKm} tys. km)
                    </text>

                    {darkCoreApexKm < 375 && (
                      <text
                        x={(pDarkApex.x + xMoon) * 0.5 + 4}
                        y={lAxisCy + 43}
                        fill="#fca5a5"
                        fontSize="7.7"
                        fontWeight="bold"
                        fontFamily="monospace"
                        textAnchor="middle"
                      >
                        ↑ stożek przecięcia (klepsydra)
                      </text>
                    )}

                    {pDarkApex.x < 668 && (
                      <circle cx={pDarkApex.x} cy={pDarkApex.y} r="2.6" fill="#ef4444" />
                    )}
                    {pFocusCenter.x < 668 && (
                      <circle cx={pFocusCenter.x} cy={pFocusCenter.y} r="2.4" fill="#fb923c" />
                    )}
                  </g>

                  {/* Tor ruchu pionowego z góry w dół */}
                  {lunarSideMode === 'MOON_MOVES' ? (
                    <>
                      <line
                        x1={xMoon}
                        y1="36"
                        x2={xMoon}
                        y2="274"
                        stroke="#475569"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                      <polygon
                        points={`${xMoon},280 ${xMoon - 3.5},272 ${xMoon + 3.5},272`}
                        fill="#94a3b8"
                      />
                    </>
                  ) : (
                    <>
                      <line
                        x1={lEarthCx}
                        y1="44"
                        x2={lEarthCx}
                        y2="268"
                        stroke="#38bdf8"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                      <polygon
                        points={`${lEarthCx},274 ${lEarthCx - 3.5},266 ${lEarthCx + 3.5},266`}
                        fill="#38bdf8"
                      />
                    </>
                  )}

                  <circle
                    cx={xMoon}
                    cy={lMoonDynamicCy}
                    r="8.2"
                    fill={moonLiveFill}
                    stroke="#f8fafc"
                    strokeWidth="1"
                  />
                  <text
                    x={xMoon}
                    y="27"
                    fill="#fda4af"
                    fontSize="8"
                    fontWeight="bold"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    ↓ Księżyc (384,4 tys. km)
                  </text>

                  <line x1={xSlice} y1="42" x2={xSlice} y2="272" stroke="#38bdf8" strokeWidth="1.5" />
                  <text
                    x={xSlice}
                    y="296"
                    fill="#7dd3fc"
                    fontSize="8"
                    fontWeight="bold"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    Przekrój: {sliceDistThousandKm} tys. km
                  </text>

                  <circle
                    cx={lSunCx}
                    cy={lAxisCy}
                    r={lSunR}
                    fill="url(#sleeveSunG)"
                    stroke="#fde68a"
                    strokeWidth="1.4"
                  />
                  <text
                    x={lSunCx}
                    y={lAxisCy + 3}
                    fill="#0f172a"
                    fontSize="10.5"
                    fontWeight="bold"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    Słońce
                  </text>

                  <g transform={`translate(${lEarthCx}, ${lEarthDynamicCy})`}>
                    {patchExtraVisPx > 0 && (
                      <circle
                        cx="0"
                        cy="0"
                        r={lEarthR + patchExtraVisPx}
                        fill="none"
                        stroke="#f43f5e"
                        strokeWidth="1.3"
                        strokeDasharray="3 2"
                      />
                    )}
                    <circle
                      cx="0"
                      cy="0"
                      r={lEarthR + 1.4}
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="1.3"
                      opacity="0.85"
                    />
                    <circle
                      cx="0"
                      cy="0"
                      r={lEarthR}
                      fill="url(#sleeveEarthG)"
                      stroke="#7dd3fc"
                      strokeWidth="1.2"
                    />
                    <path d={`M 0 ${-lEarthR} A ${lEarthR} ${lEarthR} 0 0 1 0 ${lEarthR} Z`} fill="#020617" />
                  </g>

                  {/* PRAWA KARTA: PRZEKRÓJ POPRZECZNY TULEI + ŁATA KATALOGOWA */}
                  <rect x="680" y="14" width="188" height="296" rx="10" fill="#080D18" stroke="#1e293b" />
                  <text
                    x="774"
                    y="32"
                    fill="#7dd3fc"
                    fontSize="9"
                    fontWeight="bold"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    PRZEKRÓJ POPRZECZNY RURY
                  </text>
                  <text
                    x="774"
                    y="45"
                    fill="#94a3b8"
                    fontSize="8"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {sliceDistThousandKm} tys. km za Ziemią
                  </text>

                  <circle
                    cx="774"
                    cy="146"
                    r={Math.min(78, sliceInfo.rPenumbra * 1.15)}
                    fill="#cbd5e1"
                    fillOpacity="0.08"
                    stroke="#64748b"
                    strokeWidth="0.9"
                    strokeDasharray="3 3"
                  />

                  {/* Sztuczny kołnierz łaty katalogowej (+75 / +86,9 km) */}
                  {patchExtraVisPx > 0 && (
                    <circle
                      cx="774"
                      cy="146"
                      r={(sliceInfo.rPureBareUmbra + patchExtraVisPx) * 1.45}
                      fill="#9f1239"
                      fillOpacity="0.45"
                      stroke="#f43f5e"
                      strokeWidth="1.3"
                      strokeDasharray="3 2"
                    />
                  )}

                  {/* Czysty cień gołej Ziemi 0 km (szmaragdowy pierścień jak w 3D!) */}
                  <circle
                    cx="774"
                    cy="146"
                    r={sliceInfo.rPureBareUmbra * 1.45}
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="1.1"
                  />

                  <circle
                    cx="774"
                    cy="146"
                    r={sliceInfo.rTurquoiseOut * 1.45}
                    fill="#06b6d4"
                    fillOpacity="0.82"
                  />
                  <circle
                    cx="774"
                    cy="146"
                    r={sliceInfo.rTurquoiseIn * 1.45}
                    fill="#d97706"
                    fillOpacity="0.88"
                  />
                  <circle cx="774" cy="146" r={sliceInfo.rAmberIn * 1.45} fill="#991b1b" />
                  {sliceInfo.rCrossedCone > 0.5 && (
                    <circle
                      cx="774"
                      cy="146"
                      r={sliceInfo.rCrossedCone * 1.45}
                      fill="#dc2626"
                      fillOpacity="0.85"
                      stroke="#fca5a5"
                      strokeWidth="0.7"
                      strokeDasharray="2 2"
                    />
                  )}
                  {sliceInfo.rDarkCore > 0.4 && (
                    <circle
                      cx="774"
                      cy="146"
                      r={sliceInfo.rDarkCore * 1.45}
                      fill="#010206"
                      stroke="#450a0a"
                      strokeWidth="0.8"
                    />
                  )}

                  {moonRelInSliceY !== null && Math.abs(moonRelInSliceY) < 92 && (
                    <circle
                      cx="774"
                      cy={146 + moonRelInSliceY}
                      r="11.5"
                      fill={moonLiveFill}
                      stroke="#ffffff"
                      strokeWidth="1.1"
                    />
                  )}

                  <text
                    x="774"
                    y="246"
                    fill="#e2e8f0"
                    fontSize="7.7"
                    fontWeight="bold"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {sliceInfo.rDarkCore > 0.4
                      ? 'Pusta tuleja (czarny środek)'
                      : 'Stożek przecięcia w środku'}
                  </text>
                  <text
                    x="774"
                    y="260"
                    fill="#34d399"
                    fontSize="7.3"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    Zielony: czysta ⊕ (4 607 km)
                  </text>
                  <text
                    x="774"
                    y="274"
                    fill="#fda4af"
                    fontSize="7.3"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    {lataPreset === 'CZYSTA_0KM'
                      ? 'Łata wyłączona (0 km ściany)'
                      : `Różowy: łata +${specLaty.dodatkowaScianaKm} km (${specLaty.promienCieniaNaKsiezycuKm.toFixed(0)} km)`}
                  </text>
                  <text
                    x="774"
                    y="288"
                    fill="#22d3ee"
                    fontSize="7.3"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    Turkus: ozon 20–35 km
                  </text>
                </>
              );
            })()}
          </svg>
        </div>
      </section>

      {/* ===================================================================================== */}
      {/* SCHEMAT 0C-1:1 — TEN SAM ODCINEK ZIEMIA–KSIĘŻYC W CZYSTEJ SKALI PROPORCJI 1:1!        */}
      {/* ===================================================================================== */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-emerald-500/35 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm uppercase tracking-wide">
            <Ruler className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>
              0C-1:1. Zaćmienie Księżyca w Prawdziwej Skali 1:1 Wielkości i Odległości (Ziemia – Księżyc)
            </span>
          </div>
          <span className="font-mono text-[10px] text-emerald-300">
            1 piksel = 485 km w pionie i w poziomie · Słońce świeci 350 ekranów z lewej
          </span>
        </div>

        <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
          Ten sam układ Ziemia – Księżyc (drożność:{' '}
          <strong className="text-rose-200">{clarity.etykietaPrzycisku}</strong> · łata:{' '}
          <strong className="text-emerald-200">{specLaty.etykietaKrotka}</strong>) bez ściskania osi: Ziemia ma{' '}
          <strong>26,3 piksela</strong> średnicy (12 756 km), a Księżyc oddalony o <strong>793 piksele</strong>{' '}
          ma <strong>7,2 piksela</strong> średnicy (3 474 km). Zobacz w skali 1:1, że ugięcie o 1,10 stopnia to
          wcale nie gwałtowny zakręt, lecz smukła igła potrzebująca aż {darkCoreApexKm} tys. km, aby dojść do osi!
        </p>

        <div className="p-3 rounded-xl bg-[#060911] border border-slate-800/90 flex flex-col items-center">
          <svg
            viewBox="0 0 880 152"
            className="w-full max-w-[880px] h-auto rounded-lg bg-[#04070D] border border-slate-800/80"
          >
            {(() => {
              const pxPerThousandKm = 2.06185; // 1 px = 485 km
              const eCx = 42;
              const eCy = 76;
              const rEarthPx = 6.3781366 * pxPerThousandKm;
              const rMoonPx = 1.737151 * pxPerThousandKm;
              const xMoon1to1 = eCx + 384.4 * pxPerThousandKm;
              const xRightEdge = 872;
              const distRightThousandKm = (xRightEdge - eCx) / pxPerThousandKm;

              const rightSliceKm = obliczPrzekrojTuleiZacmieniaKm(
                distRightThousandKm,
                clarityPreset,
                lataPreset
              );
              const rPureAtRightPx = (rightSliceKm.rCzystyCienZiemiKm / 1000) * pxPerThousandKm;
              const rPatchAtRightPx = (rightSliceKm.rCienZLatamiKm / 1000) * pxPerThousandKm;
              const rPenAtRightPx = (rightSliceKm.rPolcienKm / 1000) * pxPerThousandKm;
              const crossHalfAtRightPx =
                (rightSliceKm.rStozekPrzecieciaBrzegKm / 1000) * pxPerThousandKm;

              const xDarkApex1to1 = eCx + darkCoreApexKm * pxPerThousandKm;
              const xCenterFocus1to1 = eCx + centerFocusKm * pxPerThousandKm;

              const moonDynamicY1to1 = eCy + transitPos * 32;
              const dyFromAxis = Math.abs(moonDynamicY1to1 - eCy);
              const rDarkAtMoon1to1 = (moonOrbitKm.rCzarnyRdzenKm / 1000) * pxPerThousandKm;
              const rUmbAtMoon1to1 = (moonOrbitKm.rCienZLatamiKm / 1000) * pxPerThousandKm;
              const rPenAtMoon1to1 = (moonOrbitKm.rPolcienKm / 1000) * pxPerThousandKm;

              const moonFill1to1 =
                dyFromAxis < rDarkAtMoon1to1
                  ? '#090d16'
                  : dyFromAxis <= rUmbAtMoon1to1 - 0.9
                  ? clarityPreset === 'CZYSTY_0KM'
                    ? '#dc2626'
                    : '#7f1d1d'
                  : dyFromAxis <= rUmbAtMoon1to1 + 0.8
                  ? '#06b6d4'
                  : dyFromAxis <= rPenAtMoon1to1
                  ? '#94a3b8'
                  : '#f1f5f9';

              return (
                <>
                  <polygon
                    points={`${eCx},${eCy - rEarthPx} ${xRightEdge},${eCy - rPenAtRightPx} ${xRightEdge},${eCy + rPenAtRightPx} ${eCx},${eCy + rEarthPx}`}
                    fill="#cbd5e1"
                    fillOpacity="0.07"
                  />
                  <line
                    x1={eCx}
                    y1={eCy - rEarthPx}
                    x2={xRightEdge}
                    y2={eCy - rPenAtRightPx}
                    stroke="#64748b"
                    strokeWidth="0.8"
                    strokeDasharray="4 3"
                  />
                  <line
                    x1={eCx}
                    y1={eCy + rEarthPx}
                    x2={xRightEdge}
                    y2={eCy + rPenAtRightPx}
                    stroke="#64748b"
                    strokeWidth="0.8"
                    strokeDasharray="4 3"
                  />

                  <polygon
                    points={`${eCx},${eCy - rEarthPx} ${xRightEdge},${eCy - rPureAtRightPx} ${xRightEdge},${eCy + rPureAtRightPx} ${eCx},${eCy + rEarthPx}`}
                    fill="#b91c1c"
                    fillOpacity="0.32"
                  />

                  {lataPreset !== 'CZYSTA_0KM' && (
                    <>
                      <line
                        x1={eCx}
                        y1={eCy - rEarthPx - 0.35}
                        x2={xRightEdge}
                        y2={eCy - rPatchAtRightPx}
                        stroke="#f43f5e"
                        strokeWidth="0.9"
                        strokeDasharray="3 2"
                      />
                      <line
                        x1={eCx}
                        y1={eCy + rEarthPx + 0.35}
                        x2={xRightEdge}
                        y2={eCy + rPatchAtRightPx}
                        stroke="#f43f5e"
                        strokeWidth="0.9"
                        strokeDasharray="3 2"
                      />
                    </>
                  )}

                  <line
                    x1={eCx}
                    y1={eCy - rEarthPx}
                    x2={xRightEdge}
                    y2={eCy - rPureAtRightPx}
                    stroke="#22d3ee"
                    strokeWidth="1.1"
                  />
                  <line
                    x1={eCx}
                    y1={eCy + rEarthPx}
                    x2={xRightEdge}
                    y2={eCy + rPureAtRightPx}
                    stroke="#22d3ee"
                    strokeWidth="1.1"
                  />

                  {xDarkApex1to1 < xRightEdge && (
                    <>
                      <polygon
                        points={`${xDarkApex1to1},${eCy} ${xRightEdge},${eCy - crossHalfAtRightPx} ${xRightEdge},${eCy + crossHalfAtRightPx}`}
                        fill="#ef4444"
                        fillOpacity="0.38"
                      />
                      <line
                        x1={eCx}
                        y1={eCy - rEarthPx}
                        x2={xRightEdge}
                        y2={eCy + crossHalfAtRightPx}
                        stroke="#f87171"
                        strokeWidth="0.9"
                        strokeDasharray="4 3"
                      />
                      <line
                        x1={eCx}
                        y1={eCy + rEarthPx}
                        x2={xRightEdge}
                        y2={eCy - crossHalfAtRightPx}
                        stroke="#f87171"
                        strokeWidth="0.9"
                        strokeDasharray="4 3"
                      />
                    </>
                  )}

                  <polygon
                    points={
                      xDarkApex1to1 <= xRightEdge
                        ? `${eCx},${eCy - rEarthPx} ${xDarkApex1to1},${eCy} ${eCx},${eCy + rEarthPx}`
                        : `${eCx},${eCy - rEarthPx} ${xRightEdge},${eCy - (rightSliceKm.rCzarnyRdzenKm / 1000) * pxPerThousandKm} ${xRightEdge},${eCy + (rightSliceKm.rCzarnyRdzenKm / 1000) * pxPerThousandKm} ${eCx},${eCy + rEarthPx}`
                    }
                    fill="#010206"
                  />

                  {xDarkApex1to1 < xRightEdge && (
                    <>
                      <circle cx={xDarkApex1to1} cy={eCy} r="2" fill="#ef4444" />
                      <text
                        x={xDarkApex1to1}
                        y="24"
                        fill="#fca5a5"
                        fontSize="7.6"
                        fontFamily="monospace"
                        textAnchor="middle"
                      >
                        koniec czerni: {darkCoreApexKm} tys. km (81,5&apos;)
                      </text>
                      <line
                        x1={xDarkApex1to1}
                        y1="28"
                        x2={xDarkApex1to1}
                        y2={eCy - 3}
                        stroke="#ef4444"
                        strokeWidth="0.7"
                        strokeDasharray="2 2"
                      />
                    </>
                  )}
                  {xCenterFocus1to1 < xRightEdge && (
                    <circle cx={xCenterFocus1to1} cy={eCy} r="1.8" fill="#fb923c" />
                  )}

                  <circle
                    cx={eCx}
                    cy={eCy}
                    r={rEarthPx}
                    fill="url(#sleeveEarthG)"
                    stroke="#38bdf8"
                    strokeWidth="0.9"
                  />
                  <path
                    d={`M ${eCx} ${eCy - rEarthPx} A ${rEarthPx} ${rEarthPx} 0 0 1 ${eCx} ${eCy + rEarthPx} Z`}
                    fill="#020617"
                  />
                  <text
                    x={eCx}
                    y={eCy - rEarthPx - 7}
                    fill="#7dd3fc"
                    fontSize="8"
                    fontWeight="bold"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    Ziemia 1:1
                  </text>

                  <line
                    x1={xMoon1to1}
                    y1="16"
                    x2={xMoon1to1}
                    y2="134"
                    stroke="#475569"
                    strokeWidth="0.8"
                    strokeDasharray="3 2"
                  />
                  <circle
                    cx={xMoon1to1}
                    cy={moonDynamicY1to1}
                    r={rMoonPx}
                    fill={moonFill1to1}
                    stroke="#f8fafc"
                    strokeWidth="0.8"
                  />
                  <text
                    x={xMoon1to1 - 6}
                    y="15"
                    fill="#e2e8f0"
                    fontSize="7.8"
                    fontWeight="bold"
                    fontFamily="monospace"
                    textAnchor="end"
                  >
                    Księżyc 1:1 (384,4 tys. km) ↓
                  </text>

                  {[0, 100, 200, 300, 384.4].map((dKm) => {
                    const tx = eCx + dKm * pxPerThousandKm;
                    return (
                      <g key={dKm}>
                        <line x1={tx} y1="136" x2={tx} y2="141" stroke="#64748b" strokeWidth="1" />
                        <text
                          x={tx}
                          y="149"
                          fill="#94a3b8"
                          fontSize="7.3"
                          fontFamily="monospace"
                          textAnchor="middle"
                        >
                          {dKm === 0 ? '0 km' : `${dKm} tys.`}
                        </text>
                      </g>
                    );
                  })}
                  <line x1={eCx} y1="138.5" x2={xMoon1to1} y2="138.5" stroke="#475569" strokeWidth="0.8" />
                </>
              );
            })()}
          </svg>
        </div>
      </section>

      {/* ===================================================================================== */}
      {/* SCHEMAT 0D: TRZY OSOBNE RUCHOME SCHEMATY ZAĆMIEŃ KSIĘŻYCA (ZJAZD Z GÓRY W DÓŁ!)       */}
      {/* ===================================================================================== */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-purple-500/35 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-purple-300 font-bold text-sm uppercase tracking-wide">
            <Eye className="w-4 h-4 shrink-0 text-purple-400" />
            <span>
              0D. Trzy Typy Zaćmień Księżyca — Przekrój Czystego Cienia (4 607 km) kontra Sztuczna Łata ({specLaty.promienCieniaNaKsiezycuKm.toFixed(0)} km)
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            Zielony okrąg: czysta ⊕ (0 km) · Różowy przerywany: wybrana łata katalogowa
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(
            [
              {
                id: 'TOTAL' as LunarEclipseType,
                badge: '1. PEŁNE (CAŁKOWITE)',
                offsetX: 10,
                accent: '#fca5a5',
                desc: 'Księżyc zjeżdża z góry w dół przez środek tulei. Bez sztucznej łaty katalogowej (+75 / +86,9 km) 8 oficjalnych zaćmień całkowitych z lat 1901–2100 spada do częściowych, a czas fazy całkowitej kurczy się średnio o 5,4 minuty.',
              },
              {
                id: 'PARTIAL' as LunarEclipseType,
                badge: '2. CZĘŚCIOWE',
                offsetX: rPureUmb3 - rMoon3 * 0.08,
                accent: '#67e8f9',
                desc: 'Tor Księżyca zahacza o krawędź cienia: zwróć uwagę na pas między zieloną granicą czystej Ziemi (4 607 km) a różową przerywaną granicą sztucznej ściany z mezosfery (4 671 / 4 694 km) — 6 katalogowych zaćmień częściowych wypada w nim zupełnie z cienia!',
              },
              {
                id: 'PENUMBRAL' as LunarEclipseType,
                badge: '3. PÓŁCIENIOWE',
                offsetX: rPatchedUmb3 + rMoon3 + 8,
                accent: '#cbd5e1',
                desc: 'Tor Księżyca mija miedzianą tuleję cienia i przecina z góry w dół wyłącznie pierścień półcienia — tarcza lekko szarzeje od strony cienia Ziemi.',
              },
            ] as const
          ).map((card) => {
            const crossCx = 130;
            const crossCy = 94;
            const moonPosX = crossCx + card.offsetX;
            const moonPosY = crossCy + transitPos * 68;

            const zoomFactor = 32 / rMoon3;
            const shadowRelZoomX = (crossCx - moonPosX) * zoomFactor;
            const shadowRelZoomY = (crossCy - moonPosY) * zoomFactor;
            const rPenZoom = rPen3 * zoomFactor;
            const rPatchedUmbZoom = rPatchedUmb3 * zoomFactor;
            const rPureUmbZoom = rPureUmb3 * zoomFactor;
            const rTurqOutZoom = rTurqOut3 * zoomFactor;
            const rTurqInZoom = rTurqIn3 * zoomFactor;
            const rMiedzZoom = rMiedz3 * zoomFactor;
            const rDarkZoom = rDarkCoreOnMoon3 * zoomFactor;
            const zoomClipId = `zoomMoonClip_${card.id}`;

            return (
              <div
                key={card.id}
                className="p-3 rounded-xl bg-[#060911] border border-slate-800/95 flex flex-col gap-2"
              >
                <div className="text-xs font-mono font-bold tracking-wide" style={{ color: card.accent }}>
                  {card.badge}
                </div>

                <svg
                  viewBox="0 0 260 292"
                  className="w-full h-auto rounded-lg bg-[#04070D] border border-slate-800/80"
                >
                  <defs>
                    <clipPath id={`topMoonClip_${card.id}`}>
                      <circle cx={moonPosX} cy={moonPosY} r={rMoon3} />
                    </clipPath>
                    <clipPath id={zoomClipId}>
                      <circle cx="130" cy="242" r="32" />
                    </clipPath>
                  </defs>

                  <circle
                    cx={crossCx}
                    cy={crossCy}
                    r={rPen3}
                    fill="#e2e8f0"
                    fillOpacity="0.08"
                    stroke="#64748b"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />

                  {/* Kołnierz sztucznej łaty katalogowej */}
                  {lataPreset !== 'CZYSTA_0KM' && (
                    <circle
                      cx={crossCx}
                      cy={crossCy}
                      r={rPatchedUmb3}
                      fill="#9f1239"
                      fillOpacity="0.38"
                      stroke="#f43f5e"
                      strokeWidth="1.1"
                      strokeDasharray="3 2"
                    />
                  )}

                  <circle cx={crossCx} cy={crossCy} r={rTurqOut3} fill="#06b6d4" fillOpacity="0.58" />
                  <circle cx={crossCx} cy={crossCy} r={rTurqIn3} fill="#b45309" fillOpacity="0.55" />
                  <circle cx={crossCx} cy={crossCy} r={Math.max(2, rMiedz3)} fill="#7f1d1d" fillOpacity="0.9" />
                  {rDarkCoreOnMoon3 > 0.6 && (
                    <circle cx={crossCx} cy={crossCy} r={rDarkCoreOnMoon3} fill="#02040a" />
                  )}
                  <circle
                    cx={crossCx}
                    cy={crossCy}
                    r={rPureUmb3}
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="0.9"
                  />

                  <line
                    x1={moonPosX}
                    y1="14"
                    x2={moonPosX}
                    y2="174"
                    stroke="#38bdf8"
                    strokeWidth="0.9"
                    strokeDasharray="4 3"
                    opacity="0.72"
                  />
                  <polygon
                    points={`${moonPosX},178 ${moonPosX - 3},171 ${moonPosX + 3},171`}
                    fill="#38bdf8"
                  />

                  <circle cx={moonPosX} cy={moonPosY} r={rMoon3} fill="#e2e8f0" />
                  <g clipPath={`url(#topMoonClip_${card.id})`}>
                    <circle cx={crossCx} cy={crossCy} r={rPen3} fill="#64748b" fillOpacity="0.38" />
                    {lataPreset !== 'CZYSTA_0KM' && (
                      <circle cx={crossCx} cy={crossCy} r={rPatchedUmb3} fill="#4c0519" fillOpacity="0.82" />
                    )}
                    <circle cx={crossCx} cy={crossCy} r={rTurqOut3} fill="#06b6d4" fillOpacity="0.82" />
                    <circle cx={crossCx} cy={crossCy} r={rTurqIn3} fill="#b45309" fillOpacity="0.88" />
                    <circle cx={crossCx} cy={crossCy} r={Math.max(2, rMiedz3)} fill="#881337" />
                    {rDarkCoreOnMoon3 > 0.6 && (
                      <circle cx={crossCx} cy={crossCy} r={rDarkCoreOnMoon3} fill="#05070e" />
                    )}
                  </g>
                  <circle
                    cx={moonPosX}
                    cy={moonPosY}
                    r={rMoon3}
                    fill="none"
                    stroke="#f8fafc"
                    strokeWidth="0.9"
                  />

                  <line x1="20" y1="184" x2="240" y2="184" stroke="#1e293b" strokeWidth="1" />
                  <text
                    x="130"
                    y="199"
                    fill="#94a3b8"
                    fontSize="8"
                    fontWeight="bold"
                    fontFamily="monospace"
                    textAnchor="middle"
                  >
                    ŻYWY WIDOK TARCZY KSIĘŻYCA:
                  </text>

                  <circle cx="130" cy="242" r="32" fill="#f1f5f9" />
                  <g clipPath={`url(#${zoomClipId})`}>
                    <circle
                      cx={130 + shadowRelZoomX}
                      cy={242 + shadowRelZoomY}
                      r={rPenZoom}
                      fill="#475569"
                      fillOpacity="0.42"
                    />
                    {lataPreset !== 'CZYSTA_0KM' && (
                      <circle
                        cx={130 + shadowRelZoomX}
                        cy={242 + shadowRelZoomY}
                        r={rPatchedUmbZoom}
                        fill="#3f0919"
                        fillOpacity="0.84"
                      />
                    )}
                    <circle
                      cx={130 + shadowRelZoomX}
                      cy={242 + shadowRelZoomY}
                      r={rTurqOutZoom}
                      fill="#06b6d4"
                      fillOpacity="0.82"
                    />
                    <circle
                      cx={130 + shadowRelZoomX}
                      cy={242 + shadowRelZoomY}
                      r={Math.max(1, rTurqInZoom)}
                      fill="#b45309"
                      fillOpacity="0.85"
                    />
                    <circle
                      cx={130 + shadowRelZoomX}
                      cy={242 + shadowRelZoomY}
                      r={Math.max(1, rMiedzZoom)}
                      fill="#7f1d1d"
                    />
                    {rDarkZoom > 1.2 && (
                      <circle
                        cx={130 + shadowRelZoomX}
                        cy={242 + shadowRelZoomY}
                        r={rDarkZoom}
                        fill="#05070e"
                      />
                    )}
                    <circle
                      cx={130 + shadowRelZoomX}
                      cy={242 + shadowRelZoomY}
                      r={rPureUmbZoom}
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="0.9"
                      strokeDasharray="3 2"
                    />
                  </g>
                  <circle cx="130" cy="242" r="32" fill="none" stroke="#cbd5e1" strokeWidth="1.1" />
                </svg>

                <p className="text-[11px] text-slate-300 leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ===================================================================================== */}
      {/* SCHEMAT 0E: RZECZYWISTY KSZTAŁT ORBITY KSIĘŻYCA (SKALA 1:1) ORAZ OBIE LILITH I SELENA  */}
      {/* ===================================================================================== */}
      <section className="p-5 rounded-2xl bg-slate-950/95 border border-fuchsia-500/35 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-fuchsia-300 font-bold text-sm uppercase tracking-wide">
            <Moon className="w-4 h-4 shrink-0 text-fuchsia-400" />
            <span>0E. Rzeczywisty Mimośród Orbity Księżyca (Skala 1:1) — Obie Lilith i Selena</span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            Bez spłaszczania elipsy w cygaro: mimośród 0,0549 daje kształt niemal kołowy
          </span>
        </div>

        <div className="p-3 rounded-xl bg-[#060911] border border-slate-800/90 flex flex-col items-center">
          <svg
            viewBox="0 0 880 230"
            className="w-full max-w-[880px] h-auto rounded-lg bg-[#04070D] border border-slate-800/80"
          >
            <text
              x="195"
              y="22"
              fill="#7dd3fc"
              fontSize="10"
              fontWeight="bold"
              fontFamily="monospace"
              textAnchor="middle"
            >
              A. PRAWDZIWY KSZTAŁT ORBITY KSIĘŻYCA (SKALA 1:1)
            </text>

            <circle
              cx="195"
              cy="122"
              r="84"
              fill="none"
              stroke="#334155"
              strokeWidth="0.9"
              strokeDasharray="3 3"
            />
            <ellipse cx="195" cy="122" rx="84" ry="83.87" fill="none" stroke="#38bdf8" strokeWidth="1.8" />

            <line
              x1="111"
              y1="122"
              x2="279"
              y2="122"
              stroke="#f43f5e"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />

            <circle cx="190.4" cy="122" r="3" fill="none" stroke="#fbbf24" strokeWidth="1.3" />
            <circle cx="199.6" cy="122" r="4.2" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1" />

            <circle cx="111" cy="122" r="4.5" fill="#f43f5e" />
            <circle cx="279" cy="122" r="4.5" fill="#38bdf8" />
            <circle cx="116" cy="100" r="4.2" fill="#d946ef" />
            <line
              x1="199.6"
              y1="122"
              x2="116"
              y2="100"
              stroke="#d946ef"
              strokeWidth="1.1"
              strokeDasharray="3 2"
            />

            <text
              x="104"
              y="125"
              fill="#fda4af"
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="monospace"
              textAnchor="end"
            >
              ⚸ Średnia Lilith
            </text>
            <text
              x="108"
              y="95"
              fill="#f0abfc"
              fontSize="8.3"
              fontWeight="bold"
              fontFamily="monospace"
              textAnchor="end"
            >
              ⚸ᵀ Prawdziwa Lilith
            </text>
            <text x="286" y="125" fill="#7dd3fc" fontSize="8.5" fontWeight="bold" fontFamily="monospace">
              Selena (opozycja 180°)
            </text>
            <text x="195" y="220" fill="#94a3b8" fontSize="7.8" fontFamily="monospace" textAnchor="middle">
              Różnica półosi wynosi tylko 0,15% — orbita to niemal koło przesunięte o 21,1 tys. km
            </text>

            <line x1="418" y1="16" x2="418" y2="216" stroke="#1e293b" strokeWidth="1.5" strokeDasharray="5 4" />

            <text
              x="648"
              y="22"
              fill="#f0abfc"
              fontSize="10"
              fontWeight="bold"
              fontFamily="monospace"
              textAnchor="middle"
            >
              B. LUPA ŚRODKA UKŁADU I SYNCHRONIZACJA Z KOSMOGRAMEM
            </text>

            <rect x="438" y="36" width="420" height="178" rx="8" fill="#080D18" stroke="#1e293b" />
            <line
              x1="460"
              y1="88"
              x2="835"
              y2="88"
              stroke="#f43f5e"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />

            <circle cx="555" cy="88" r="5.5" fill="none" stroke="#fbbf24" strokeWidth="1.8" />
            <text x="555" y="72" fill="#fde047" fontSize="8.2" fontFamily="monospace" textAnchor="middle">
              Puste ognisko
            </text>

            <circle cx="645" cy="88" r="2.8" fill="#94a3b8" />
            <text x="645" y="106" fill="#94a3b8" fontSize="7.8" fontFamily="monospace" textAnchor="middle">
              Środek koła
            </text>

            <circle cx="735" cy="88" r="8" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.3" />
            <text
              x="735"
              y="70"
              fill="#7dd3fc"
              fontSize="8.5"
              fontWeight="bold"
              fontFamily="monospace"
              textAnchor="middle"
            >
              Ziemia (⊕)
            </text>

            <line x1="555" y1="118" x2="735" y2="118" stroke="#fbbf24" strokeWidth="1" />
            <line x1="555" y1="113" x2="555" y2="123" stroke="#fbbf24" strokeWidth="1" />
            <line x1="735" y1="113" x2="735" y2="123" stroke="#fbbf24" strokeWidth="1" />
            <text x="645" y="131" fill="#fde68a" fontSize="8" fontFamily="monospace" textAnchor="middle">
              Odstęp Ziemia – puste ognisko: śr. 42,2 tys. km (2 × 21,1 tys. km)
            </text>

            <text x="454" y="156" fill="#fda4af" fontSize="8.2" fontFamily="monospace">
              • ⚸ Średnia Lilith i Selena: zawsze dokładnie 180° naprzeciw siebie przez ⊕
            </text>
            <text x="454" y="174" fill="#f0abfc" fontSize="8.2" fontFamily="monospace">
              • ⚸ᵀ Prawdziwa Lilith: chwilowy kierunek apogeum (waha się i bywa wsteczna ℞)
            </text>
            <text x="454" y="192" fill="#6ee7b7" fontSize="8.2" fontFamily="monospace">
              • ☊ / ☋ Węzły Księżycowe: przecięcie z ekliptyką zsynchronizowane z kosmogramem
            </text>
          </svg>
        </div>
      </section>

      {/* ===================================================================================== */}
      {/* SCHEMATY 0F, 0G, 0H: PRYZMAT, SZCZELINA, LÓD, POLE MAGNETYCZNE, SNELL I PARADOKSY       */}
      {/* ===================================================================================== */}
      <SchematyOptykiSnellaISzczeliny />
    </div>
  );
};
