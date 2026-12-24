import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Compass,
  RotateCw,
  RotateCcw,
  ArrowRight,
  Sun,
  Calendar,
} from 'lucide-react';
import {
  OBELISK_ZONE_PRESETS,
  ObeliskPoint2D,
  computeObeliskDaySweep,
  computeFullAnalemmaSuite,
  dateToDayOfYearIndex,
  dayOfYearToMonthDay,
  formatHourClock,
  formatPolishDeg,
  formatPolishNum,
  formatCardinalPolish,
} from '../obliczeniaDoswiadczenCienia';

interface ObeliskAnalemmaLabProps {
  currentDate: Date;
  lat: number;
  lon: number;
  cityName: string;
  onSelectLocation: (lat: number, lon: number, cityName: string) => void;
  onDateTimeChange?: (newDate: Date) => void;
  onJumpTo3D: () => void;
}

const OBELISK_HEIGHT_M = 10;
type AnimMode = 'none' | 'day' | 'year';
type AnalemmaDetailTab = 'sky' | 'meridian_floor';

const SEASON_DAY_SHORTCUTS = [
  { label: '20.03 Baran ♈ (Równonoc)', month: 3, day: 20, dayIdx: 78 },
  { label: '21.06 Rak ♋ (Lato)', month: 6, day: 21, dayIdx: 171 },
  { label: '23.09 Waga ♎ (Równonoc)', month: 9, day: 23, dayIdx: 265 },
  { label: '21.12 Koziorożec ♑ (Zima)', month: 12, day: 21, dayIdx: 354 },
];

export const ObeliskAnalemmaLab: React.FC<ObeliskAnalemmaLabProps> = ({
  currentDate,
  lat,
  lon,
  cityName,
  onSelectLocation,
  onDateTimeChange,
  onJumpTo3D,
}) => {
  const [animMode, setAnimMode] = useState<AnimMode>('none');
  const [detailTab, setDetailTab] = useState<AnalemmaDetailTab>('sky');
  const [showSeasonalTracks, setShowSeasonalTracks] = useState<boolean>(true);
  const [showPlazaAnalemma, setShowPlazaAnalemma] = useState<boolean>(true);
  const [magnifyPlazaLoop, setMagnifyPlazaLoop] = useState<boolean>(true);

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);
  const currentDateRef = useRef<Date>(currentDate);
  currentDateRef.current = currentDate;

  // Płynna animacja dobowego cienia (24h) albo rocznego rysowania ósemki (365 dni) bezpośrednio na zegarze głównym
  useEffect(() => {
    if (animMode === 'none' || !onDateTimeChange) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      return;
    }
    lastTsRef.current = performance.now();
    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastTsRef.current) / 1000);
      lastTsRef.current = now;
      if (animMode === 'day') {
        const deltaMs = dtSec * 2.2 * 3600_000;
        onDateTimeChange(new Date(currentDateRef.current.getTime() + deltaMs));
      } else if (animMode === 'year') {
        // Skok dokładnie o pełne doby (24h), aby zachować tę samą godzinę słoneczną podczas kreślenia ósemki
        const daysStep = Math.max(1, Math.round(dtSec * 36));
        onDateTimeChange(new Date(currentDateRef.current.getTime() + daysStep * 86400_000));
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [animMode, onDateTimeChange]);

  const activeZone = useMemo(() => {
    const sideLabel =
      lat > 23.44
        ? 'Na północ od korytarza Słońca (cień w południe na Północ)'
        : lat < -23.44
          ? 'Na południe od korytarza Słońca (cień w południe na Południe)'
          : 'W pasie międzyzwrotnikowym';
    return {
      id: 'active',
      name: cityName,
      shortName: `${cityName} (${formatPolishDeg(Math.abs(lat), 1)} ${lat >= 0 ? 'Pn.' : 'Pd.'})`,
      latDeg: lat,
      lonDeg: lon,
      sideLabel,
    };
  }, [lat, lon, cityName]);

  const year = currentDate.getUTCFullYear();
  const roundedDayIdx = useMemo(() => dateToDayOfYearIndex(currentDate), [currentDate]);
  const solarHour = useMemo(() => {
    const utcH =
      currentDate.getUTCHours() +
      currentDate.getUTCMinutes() / 60 +
      currentDate.getUTCSeconds() / 3600;
    return (((utcH + lon / 15) % 24) + 24) % 24;
  }, [currentDate, lon]);

  const activeCal = useMemo(
    () => dayOfYearToMonthDay(year, roundedDayIdx),
    [year, roundedDayIdx]
  );
  const activeDateLabel = `${String(activeCal.day).padStart(2, '0')}.${String(activeCal.month).padStart(2, '0')}.${year}`;

  const handleSetLocalSolarHour = (targetSolarHour: number) => {
    if (!onDateTimeChange) return;
    setAnimMode('none');
    const y = currentDate.getUTCFullYear();
    const m = currentDate.getUTCMonth();
    const d = currentDate.getUTCDate();
    const utcHours = targetSolarHour - lon / 15;
    onDateTimeChange(new Date(Date.UTC(y, m, d, 0, 0, 0) + utcHours * 3600_000));
  };

  const handleSetSeasonDate = (month: number, day: number) => {
    if (!onDateTimeChange) return;
    setAnimMode('none');
    const y = currentDate.getUTCFullYear();
    const utcHours = solarHour - lon / 15;
    onDateTimeChange(new Date(Date.UTC(y, month - 1, day, 0, 0, 0) + utcHours * 3600_000));
  };

  // Całodzienny ślad wybranego dnia + 3 referencyjne tory sezonowe (Lato 21.06, Równonoc 20.03, Zima 21.12)
  const activeSweep = useMemo(
    () =>
      computeObeliskDaySweep(
        year,
        roundedDayIdx,
        activeZone.latDeg,
        activeZone.lonDeg,
        solarHour,
        OBELISK_HEIGHT_M
      ),
    [year, roundedDayIdx, activeZone, solarHour]
  );

  const summerSweep = useMemo(
    () =>
      computeObeliskDaySweep(
        year,
        171,
        activeZone.latDeg,
        activeZone.lonDeg,
        12,
        OBELISK_HEIGHT_M
      ),
    [year, activeZone]
  );

  const equinoxSweep = useMemo(
    () =>
      computeObeliskDaySweep(
        year,
        78,
        activeZone.latDeg,
        activeZone.lonDeg,
        12,
        OBELISK_HEIGHT_M
      ),
    [year, activeZone]
  );

  const winterSweep = useMemo(
    () =>
      computeObeliskDaySweep(
        year,
        354,
        activeZone.latDeg,
        activeZone.lonDeg,
        12,
        OBELISK_HEIGHT_M
      ),
    [year, activeZone]
  );

  // Pełna 366-punktowa zamknięta analemma (zarówno niebo 12:00, posadzka 12:00, jak i aktywna godzina suwaka)
  const analemmaSuite = useMemo(
    () =>
      computeFullAnalemmaSuite(
        year,
        activeZone.latDeg,
        activeZone.lonDeg,
        solarHour,
        OBELISK_HEIGHT_M
      ),
    [year, activeZone, solarHour]
  );

  const activeDayAnalemma = analemmaSuite[roundedDayIdx] ?? analemmaSuite[0];
  const zodiacMarkers = useMemo(
    () => analemmaSuite.filter((pt) => pt.zodiacMilestone !== undefined),
    [analemmaSuite]
  );

  // GEOMETRIA LEWEGO POLA: PLAC Z OBELISKIEM (520 x 520, styl Placu Św. Piotra)
  const maxPlazaM = useMemo(() => {
    const absLat = Math.abs(activeZone.latDeg);
    if (absLat < 10) return 18;
    if (absLat < 38) return 28;
    if (absLat < 46) return 34;
    if (absLat < 58) return 45;
    return 66;
  }, [activeZone.latDeg]);

  const PLAZA_SIZE = 520;
  const PCX = PLAZA_SIZE / 2;
  const PCY = PLAZA_SIZE / 2;
  const PLAZA_R = 216;
  const mToPx = PLAZA_R / maxPlazaM;

  // Wzmocnienie szerokości splotu Wschód–Zachód wokół osi aktualnej godziny
  const isNearNoon = Math.abs(solarHour - 12) < 0.25;
  const loopSpreadFactor = magnifyPlazaLoop && isNearNoon ? 5.5 : 1.0;

  const toPlazaXY = (eastM: number, northM: number) => ({
    x: PCX + eastM * mToPx,
    y: PCY - northM * mToPx,
  });

  const buildSweepPath = (samples: ObeliskPoint2D[]): string => {
    const segs: string[] = [];
    let drawing = false;
    for (const p of samples) {
      if (!p.visible) {
        drawing = false;
        continue;
      }
      if (Math.hypot(p.eastM, p.northM) > maxPlazaM * 0.99) {
        drawing = false;
        continue;
      }
      const pt = toPlazaXY(p.eastM, p.northM);
      segs.push(`${drawing ? 'L' : 'M'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`);
      drawing = true;
    }
    return segs.join(' ');
  };

  const plazaAnalemmaPath = useMemo(() => {
    const segs: string[] = [];
    let drawing = false;
    for (const p of analemmaSuite) {
      if (!p.hourVisible) {
        drawing = false;
        continue;
      }
      const eScaled = p.hourEastM * loopSpreadFactor;
      const nVal = p.hourNorthM;
      if (Math.hypot(eScaled, nVal) > maxPlazaM * 0.985) {
        drawing = false;
        continue;
      }
      const pt = toPlazaXY(eScaled, nVal);
      segs.push(`${drawing ? 'L' : 'M'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`);
      drawing = true;
    }
    return segs.join(' ');
  }, [analemmaSuite, maxPlazaM, loopSpreadFactor]);

  const cur = activeSweep.current;
  const curClampedLenM = Math.min(cur.shadowLengthM, maxPlazaM * 0.98);
  const curAzRad = (cur.shadowAzDeg * Math.PI) / 180;
  const curTip = toPlazaXY(
    curClampedLenM * Math.sin(curAzRad) * (showPlazaAnalemma && isNearNoon ? loopSpreadFactor : 1),
    curClampedLenM * Math.cos(curAzRad)
  );
  const sunAzRad = (cur.azDeg * Math.PI) / 180;
  const sunEdgePt = {
    x: PCX + Math.sin(sunAzRad) * (PLAZA_R + 14),
    y: PCY - Math.cos(sunAzRad) * (PLAZA_R + 14),
  };

  // GEOMETRIA PRAWEGO POLA A: PIONOWA ÓSEMKA SŁOŃCA NA NIEBIE (460 x 380)
  const ANA_W = 460;
  const ANA_H = 380;
  const ANA_PAD_L = 52;
  const ANA_PAD_R = 32;
  const ANA_PAD_T = 28;
  const ANA_PAD_B = 42;
  const ANA_PW = ANA_W - ANA_PAD_L - ANA_PAD_R;
  const ANA_PH = ANA_H - ANA_PAD_T - ANA_PAD_B;

  const skyBounds = useMemo(() => {
    let minAlt = 90;
    let maxAlt = -90;
    for (const p of analemmaSuite) {
      if (p.noonAltDeg < minAlt) minAlt = p.noonAltDeg;
      if (p.noonAltDeg > maxAlt) maxAlt = p.noonAltDeg;
    }
    const pad = Math.max(4, (maxAlt - minAlt) * 0.1);
    return {
      minAlt: Math.floor(minAlt - pad),
      maxAlt: Math.min(92, Math.ceil(maxAlt + pad)),
    };
  }, [analemmaSuite]);

  const toSkyXY = (eotMin: number, altDeg: number) => {
    // Od -19 min (lewo: Słońce jeszcze przed południkiem) do +19 min (prawo: Słońce już za południkiem)
    const u = (eotMin + 19) / 38;
    const v = (altDeg - skyBounds.minAlt) / Math.max(1, skyBounds.maxAlt - skyBounds.minAlt);
    return {
      x: ANA_PAD_L + u * ANA_PW,
      y: ANA_PAD_T + (1 - v) * ANA_PH,
    };
  };

  const skyAnalemmaPath = useMemo(() => {
    return analemmaSuite
      .map((p, idx) => {
        const pt = toSkyXY(p.eotMinutes, p.noonAltDeg);
        return `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      })
      .join(' ');
  }, [analemmaSuite, skyBounds]);

  // GEOMETRIA PRAWEGO POLA B: LINIA POŁUDNIKOWA GNOMONU NA POSADZCE (460 x 380)
  const floorBounds = useMemo(() => {
    const valid = analemmaSuite.filter(
      (p) => p.noonVisible && Math.hypot(p.noonEastM, p.noonNorthM) < 85
    );
    if (valid.length < 4) {
      return { maxAbsE: 2.5, minN: -10, maxN: 10 };
    }
    let maxAbsE = 0.6;
    let minN = 999;
    let maxN = -999;
    for (const p of valid) {
      const ae = Math.abs(p.noonEastM);
      if (ae > maxAbsE) maxAbsE = ae;
      if (p.noonNorthM < minN) minN = p.noonNorthM;
      if (p.noonNorthM > maxN) maxN = p.noonNorthM;
    }
    const spanN = Math.max(2, maxN - minN);
    return {
      maxAbsE: maxAbsE * 1.28,
      minN: minN - spanN * 0.1,
      maxN: maxN + spanN * 0.1,
    };
  }, [analemmaSuite]);

  const toFloorXY = (eastM: number, northM: number) => {
    const u = (eastM + floorBounds.maxAbsE) / (2 * floorBounds.maxAbsE);
    const v = (northM - floorBounds.minN) / Math.max(0.5, floorBounds.maxN - floorBounds.minN);
    return {
      x: ANA_PAD_L + u * ANA_PW,
      y: ANA_PAD_T + (1 - v) * ANA_PH,
    };
  };

  const floorAnalemmaPath = useMemo(() => {
    const segs: string[] = [];
    let drawing = false;
    for (const p of analemmaSuite) {
      if (!p.noonVisible || Math.hypot(p.noonEastM, p.noonNorthM) >= 85) {
        drawing = false;
        continue;
      }
      const pt = toFloorXY(p.noonEastM, p.noonNorthM);
      segs.push(`${drawing ? 'L' : 'M'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`);
      drawing = true;
    }
    return segs.join(' ');
  }, [analemmaSuite, floorBounds]);

  // Kierunek ruchu cienia na placu
  const sweepBadge = useMemo(() => {
    if (activeSweep.isPolarNight) {
      return { label: 'Noc polarna (brak cienia)', tone: 'text-indigo-300', icon: null };
    }
    if (activeSweep.sweepDirection === 'clockwise') {
      return {
        label: 'Zgodnie z zegarem (Zach. → Pn. → Wsch.)',
        tone: 'text-amber-300',
        icon: 'cw' as const,
      };
    }
    if (activeSweep.sweepDirection === 'counterclockwise') {
      return {
        label: 'Przeciwnie do zegara (Zach. → Pd. → Wsch.)',
        tone: 'text-cyan-300',
        icon: 'ccw' as const,
      };
    }
    return {
      label: 'Przejście przez sam zenit (0,0 m)',
      tone: 'text-emerald-300',
      icon: null,
    };
  }, [activeSweep]);

  return (
    <div className="space-y-4">
      {/* Pasek skrótów miejsca i pór roku zsynchronizowany bezpośrednio z lewym panelem głównym */}
      <div className="bg-[#090d16] border border-slate-800 rounded-lg p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono text-slate-400 mr-1">Szybkie miejsce:</span>
            {OBELISK_ZONE_PRESETS.map((z) => {
              const isMatch = Math.abs(lat - z.latDeg) < 0.25;
              return (
                <button
                  key={z.id}
                  onClick={() => onSelectLocation(z.latDeg, z.lonDeg, z.name)}
                  className={`px-2.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 border cursor-pointer ${
                    isMatch
                      ? 'bg-cyan-500/15 text-cyan-200 border-cyan-500/50'
                      : 'bg-[#0c1220] text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {z.shortName}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {SEASON_DAY_SHORTCUTS.map((sc) => (
              <button
                key={sc.dayIdx}
                onClick={() => handleSetSeasonDate(sc.month, sc.day)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 border cursor-pointer ${
                  Math.abs(roundedDayIdx - sc.dayIdx) <= 1
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/50'
                    : 'bg-[#05070a] text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>
        </div>

        {/* Status zegara słonecznego dla wybranego miejsca + przyciski południa 12:00 i animacji */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            <span className="text-slate-300">
              Miejsce: <strong className="text-cyan-300">{activeZone.shortName}</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-300">
              Data z lewego panelu: <strong className="text-white">{activeDateLabel}</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-300">
              Czas słoneczny miejscowy:{' '}
              <strong className="text-amber-300">{formatHourClock(solarHour)}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => handleSetLocalSolarHour(12)}
              className={`px-2.5 py-1 rounded text-xs font-mono font-medium border transition-colors cursor-pointer ${
                Math.abs(solarHour - 12) < 0.08
                  ? 'bg-amber-500/20 text-amber-200 border-amber-500/50'
                  : 'bg-[#05070a] text-slate-300 border-slate-800 hover:text-white'
              }`}
            >
              Ustaw 12:00 (Górowanie)
            </button>
            <button
              onClick={() => setAnimMode((m) => (m === 'day' ? 'none' : 'day'))}
              className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                animMode === 'day'
                  ? 'bg-amber-500/20 text-amber-200 border-amber-500/50'
                  : 'bg-[#0c1220] text-slate-200 border-slate-700 hover:border-slate-500'
              }`}
            >
              {animMode === 'day' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              Animuj dobę
            </button>
            <button
              onClick={() => setAnimMode((m) => (m === 'year' ? 'none' : 'year'))}
              className={`px-2.5 py-1 rounded text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                animMode === 'year'
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/50'
                  : 'bg-[#0c1220] text-slate-200 border-slate-700 hover:border-slate-500'
              }`}
            >
              {animMode === 'year' ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Calendar className="w-3.5 h-3.5" />
              )}
              Animuj 365 dni
            </button>
          </div>
        </div>
      </div>

      {/* DWA RÓWNORZĘDNE STANOWISKA OBOK SIEBIE: PLAC Z GÓRY + PRECYZYJNA ANALEMMA (NIEBO / POSADZKA) */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.06fr_0.94fr] gap-4 items-start">
        {/* LEWE STANOWISKO: PLAC Z OBELISKIEM (RÓWNONOC, PRZESILENIA, KIERUNEK) */}
        <div className="bg-[#090d16] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Plac z obeliskiem 10 m — {activeZone.name}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {activeDateLabel} · {activeZone.sideLabel}
              </p>
            </div>
            <div className={`text-xs font-mono font-medium flex items-center gap-1.5 ${sweepBadge.tone}`}>
              {sweepBadge.icon === 'cw' && <RotateCw className="w-3.5 h-3.5" />}
              {sweepBadge.icon === 'ccw' && <RotateCcw className="w-3.5 h-3.5" />}
              {sweepBadge.label}
            </div>
          </div>

          <div className="px-4 py-2 bg-[#070b12] border-b border-slate-800/80 flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={showSeasonalTracks}
                onChange={(e) => setShowSeasonalTracks(e.target.checked)}
                className="accent-emerald-400"
              />
              Linia równonocy i hiperbole przesileń
            </label>
            <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={showPlazaAnalemma}
                onChange={(e) => setShowPlazaAnalemma(e.target.checked)}
                className="accent-yellow-400"
              />
              Ósemka 365 dni na placu
            </label>
            {showPlazaAnalemma && isNearNoon && (
              <label className="flex items-center gap-1.5 text-amber-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={magnifyPlazaLoop}
                  onChange={(e) => setMagnifyPlazaLoop(e.target.checked)}
                  className="accent-amber-400"
                />
                Rozszerz splot ósemki ×5,5 na placu
              </label>
            )}
          </div>

          <div className="p-3 bg-[#05070a] flex justify-center">
            <svg
              viewBox={`0 0 ${PLAZA_SIZE} ${PLAZA_SIZE}`}
              className="w-full max-w-[520px] h-auto block select-none"
              role="img"
              aria-label="Widok z góry na kamienny plac z obeliskiem, prostą linię równonocy i tory cienia"
            >
              {/* Płyta kamienna placu z 8 promieniami róży wiatrów */}
              <circle
                cx={PCX}
                cy={PCY}
                r={PLAZA_R}
                fill="#090f1c"
                stroke="#1e293b"
                strokeWidth="1.6"
              />

              {[45, 135].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const dx = Math.cos(rad) * PLAZA_R;
                const dy = Math.sin(rad) * PLAZA_R;
                return (
                  <line
                    key={deg}
                    x1={PCX - dx}
                    y1={PCY - dy}
                    x2={PCX + dx}
                    y2={PCY + dy}
                    stroke="#1e293b"
                    strokeWidth="0.8"
                  />
                );
              })}

              {/* Koncentryczne okręgi odległości w metrach */}
              {[0.25, 0.5, 0.75].map((frac) => {
                const rad = PLAZA_R * frac;
                const meters = Math.round(maxPlazaM * frac);
                return (
                  <g key={frac}>
                    <circle
                      cx={PCX}
                      cy={PCY}
                      r={rad}
                      fill="none"
                      stroke="#1e293b"
                      strokeWidth="0.85"
                      strokeDasharray="3 4"
                    />
                    <text
                      x={PCX + 5}
                      y={PCY - rad + 11}
                      fill="#475569"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {meters} m
                    </text>
                  </g>
                );
              })}

              {/* Mosiężna linia południkowa 12:00 (Północ–Południe) i oś Wschód–Zachód */}
              <line
                x1={PCX}
                y1={PCY - PLAZA_R}
                x2={PCX}
                y2={PCY + PLAZA_R}
                stroke="#475569"
                strokeWidth="1.2"
              />
              <line
                x1={PCX - PLAZA_R}
                y1={PCY}
                x2={PCX + PLAZA_R}
                y2={PCY}
                stroke="#334155"
                strokeWidth="1.1"
              />

              {/* Stałe kierunki świata */}
              <text
                x={PCX}
                y={PCY - PLAZA_R - 11}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="10.5"
                fontWeight="700"
              >
                PÓŁNOC (0° · do środka dysku)
              </text>
              <text
                x={PCX}
                y={PCY + PLAZA_R + 20}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="10.5"
                fontWeight="700"
              >
                POŁUDNIE (180° · do rantu Antarktydy)
              </text>
              <text
                x={PCX - PLAZA_R - 8}
                y={PCY + 4}
                textAnchor="end"
                fill="#94a3b8"
                fontSize="10"
                fontWeight="700"
              >
                ZACH.
              </text>
              <text
                x={PCX + PLAZA_R + 8}
                y={PCY + 4}
                textAnchor="start"
                fill="#94a3b8"
                fontSize="10"
                fontWeight="700"
              >
                WSCH.
              </text>

              {/* Trzy tory sezonowe końca cienia */}
              {showSeasonalTracks && (
                <g>
                  <path
                    d={buildSweepPath(summerSweep.samples)}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                    opacity="0.65"
                  />
                  <path
                    d={buildSweepPath(winterSweep.samples)}
                    fill="none"
                    stroke="#818cf8"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                    opacity="0.65"
                  />
                  {/* Prosta linia równonocy Wschód–Zachód */}
                  <path
                    d={buildSweepPath(equinoxSweep.samples)}
                    fill="none"
                    stroke="#34d399"
                    strokeWidth="2.2"
                    opacity="0.9"
                  />
                </g>
              )}

              {/* Dobowa ścieżka wybranego dnia roku */}
              <path
                d={buildSweepPath(activeSweep.samples)}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.3"
                opacity="0.92"
              />

              {/* 365-dniowa ósemka na posadzce placu dla wybranej godziny */}
              {showPlazaAnalemma && plazaAnalemmaPath && (
                <path
                  d={plazaAnalemmaPath}
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="2.1"
                  opacity="0.95"
                />
              )}

              {/* Promień Słońca i żywy cień obelisku */}
              {cur.visible ? (
                <g>
                  <line
                    x1={sunEdgePt.x}
                    y1={sunEdgePt.y}
                    x2={PCX}
                    y2={PCY}
                    stroke="#fbbf24"
                    strokeWidth="1.5"
                    strokeDasharray="5 4"
                    opacity="0.72"
                  />
                  <circle
                    cx={sunEdgePt.x}
                    cy={sunEdgePt.y}
                    r="6.5"
                    fill="#fde047"
                    stroke="#f59e0b"
                    strokeWidth="1.8"
                  />
                  <line
                    x1={PCX}
                    y1={PCY}
                    x2={curTip.x}
                    y2={curTip.y}
                    stroke="#020617"
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                  <line
                    x1={PCX}
                    y1={PCY}
                    x2={curTip.x}
                    y2={curTip.y}
                    stroke="#38bdf8"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={curTip.x}
                    cy={curTip.y}
                    r="4.8"
                    fill="#38bdf8"
                    stroke="#f8fafc"
                    strokeWidth="1.5"
                  />
                </g>
              ) : (
                <text
                  x={PCX}
                  y={PCY - 24}
                  textAnchor="middle"
                  fill="#818cf8"
                  fontSize="11.5"
                  fontFamily="monospace"
                >
                  NOC (SŁOŃCE PONIŻEJ OSI ASC–DSC)
                </text>
              )}

              {/* Baza pionowego obelisku w środku placu */}
              <polygon
                points={`${PCX},${PCY - 7} ${PCX + 7},${PCY} ${PCX},${PCY + 7} ${PCX - 7},${PCY}`}
                fill="#f8fafc"
                stroke="#0f172a"
                strokeWidth="1.8"
              />
              <circle cx={PCX} cy={PCY} r="2.2" fill="#f59e0b" />
            </svg>
          </div>

          <div className="px-4 py-2.5 border-t border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 bg-emerald-400" />
              20.03 / 23.09 Prosta równonocy
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 bg-amber-400" />
              21.06 Lato
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 bg-indigo-400" />
              21.12 Zima
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 bg-yellow-300" />
              Ósemka 365 dni ({formatHourClock(solarHour)})
            </span>
          </div>
        </div>

        {/* PRAWE STANOWISKO: WYKRES ANALEMMY W DUŻEJ ROZDZIELCZOŚCI + TELEMETRIA */}
        <div className="space-y-4">
          <div className="bg-[#090d16] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Roczna Ósemka (Analemma 365 dni o 12:00)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  12 znaków Zodiaku · mała pętla północna i szeroka pętla południowa
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1 bg-[#05070a] p-1 rounded border border-slate-800 max-w-full">
                <button
                  onClick={() => setDetailTab('sky')}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    detailTab === 'sky'
                      ? 'bg-amber-500/20 text-amber-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Ósemka na Niebie
                </button>
                <button
                  onClick={() => setDetailTab('meridian_floor')}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    detailTab === 'meridian_floor'
                      ? 'bg-cyan-500/20 text-cyan-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Posadzka Gnomonu (m)
                </button>
              </div>
            </div>

            <div className="p-3 bg-[#05070a]">
              {detailTab === 'sky' ? (
                <svg
                  viewBox={`0 0 ${ANA_W} ${ANA_H}`}
                  className="w-full h-auto block select-none"
                  role="img"
                  aria-label="Pionowa ósemka Słońca na niebie: wysokość nad horyzontem kontra równanie czasu w minutach"
                >
                  {/* Siatka pionowa równania czasu (-15, -10, -5, 0, +5, +10, +15 min) */}
                  {[-15, -10, -5, 0, 5, 10, 15].map((mVal) => {
                    const pt = toSkyXY(mVal, skyBounds.minAlt);
                    return (
                      <g key={mVal}>
                        <line
                          x1={pt.x}
                          y1={ANA_PAD_T}
                          x2={pt.x}
                          y2={ANA_H - ANA_PAD_B}
                          stroke={mVal === 0 ? '#475569' : '#1e293b'}
                          strokeWidth={mVal === 0 ? '1.3' : '0.8'}
                          strokeDasharray={mVal === 0 ? undefined : '3 4'}
                        />
                        <text
                          x={pt.x}
                          y={ANA_H - ANA_PAD_B + 15}
                          textAnchor="middle"
                          fill={mVal === 0 ? '#cbd5e1' : '#64748b'}
                          fontSize="9.5"
                          fontFamily="monospace"
                        >
                          {mVal > 0 ? `+${mVal}` : mVal}m
                        </text>
                      </g>
                    );
                  })}

                  {/* Siatka pozioma wysokości Słońca nad horyzontem */}
                  {Array.from({ length: 6 }, (_, idx) => {
                    const altV =
                      skyBounds.minAlt +
                      ((skyBounds.maxAlt - skyBounds.minAlt) * idx) / 5;
                    const pt = toSkyXY(0, altV);
                    return (
                      <g key={idx}>
                        <line
                          x1={ANA_PAD_L}
                          y1={pt.y}
                          x2={ANA_W - ANA_PAD_R}
                          y2={pt.y}
                          stroke="#1e293b"
                          strokeWidth="0.8"
                          strokeDasharray="3 4"
                        />
                        <text
                          x={ANA_PAD_L - 7}
                          y={pt.y + 3}
                          textAnchor="end"
                          fill="#64748b"
                          fontSize="9.5"
                          fontFamily="monospace"
                        >
                          {Math.round(altV)}°
                        </text>
                      </g>
                    );
                  })}

                  {/* Linia horyzontu 0° */}
                  {skyBounds.minAlt < 0 && skyBounds.maxAlt > 0 && (
                    <g>
                      <line
                        x1={ANA_PAD_L}
                        y1={toSkyXY(0, 0).y}
                        x2={ANA_W - ANA_PAD_R}
                        y2={toSkyXY(0, 0).y}
                        stroke="#f43f5e"
                        strokeWidth="1.5"
                        strokeDasharray="5 3"
                      />
                      <text
                        x={ANA_W - ANA_PAD_R - 4}
                        y={toSkyXY(0, 0).y - 5}
                        textAnchor="end"
                        fill="#fda4af"
                        fontSize="9"
                        fontFamily="monospace"
                      >
                        Horyzont 0° (ASC–DSC)
                      </text>
                    </g>
                  )}

                  {/* Linia wysokości równonocy (Równik Niebieski) */}
                  {(() => {
                    const eqAlt = 90 - Math.abs(activeZone.latDeg);
                    if (eqAlt < skyBounds.minAlt || eqAlt > skyBounds.maxAlt) return null;
                    const yEq = toSkyXY(0, eqAlt).y;
                    return (
                      <g>
                        <line
                          x1={ANA_PAD_L}
                          y1={yEq}
                          x2={ANA_W - ANA_PAD_R}
                          y2={yEq}
                          stroke="#34d399"
                          strokeWidth="1.2"
                          strokeDasharray="4 3"
                          opacity="0.7"
                        />
                        <text
                          x={ANA_PAD_L + 6}
                          y={yEq - 5}
                          fill="#6ee7b7"
                          fontSize="9"
                          fontFamily="monospace"
                        >
                          Równik ({formatPolishDeg(eqAlt, 1)})
                        </text>
                      </g>
                    );
                  })()}

                  {/* Główna zamknięta krzywa 365-dniowej ósemki na niebie */}
                  <path
                    d={skyAnalemmaPath}
                    fill="none"
                    stroke="#fde047"
                    strokeWidth="2.5"
                  />

                  {/* 12 wejść Słońca w znaki Zodiaku wzdłuż ósemki */}
                  {zodiacMarkers.map((zm) => {
                    const m = zm.zodiacMilestone!;
                    const pt = toSkyXY(zm.eotMinutes, zm.noonAltDeg);
                    const isCardinal =
                      m.code === 'aries' ||
                      m.code === 'cancer' ||
                      m.code === 'libra' ||
                      m.code === 'capricorn';
                    const offsetLeft = zm.eotMinutes < -0.5;
                    return (
                      <g key={`${m.code}-${zm.dayIndex}`}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isCardinal ? 4.2 : 3}
                          fill={isCardinal ? '#38bdf8' : '#f59e0b'}
                          stroke="#05070a"
                          strokeWidth="1.2"
                        />
                        <text
                          x={pt.x + (offsetLeft ? -7 : 7)}
                          y={pt.y + 3.5}
                          textAnchor={offsetLeft ? 'end' : 'start'}
                          fill={isCardinal ? '#e0f2fe' : '#cbd5e1'}
                          fontSize={isCardinal ? '10' : '9'}
                          fontWeight={isCardinal ? '700' : '500'}
                          fontFamily="monospace"
                        >
                          {m.symbol} {m.shortDate}
                        </text>
                      </g>
                    );
                  })}

                  {/* Aktywny punkt wybranego dnia roku */}
                  {(() => {
                    const curPt = toSkyXY(
                      activeDayAnalemma.eotMinutes,
                      activeDayAnalemma.noonAltDeg
                    );
                    return (
                      <g>
                        <circle cx={curPt.x} cy={curPt.y} r="9" fill="#38bdf8" opacity="0.25" />
                        <circle
                          cx={curPt.x}
                          cy={curPt.y}
                          r="5"
                          fill="#38bdf8"
                          stroke="#f8fafc"
                          strokeWidth="1.8"
                        />
                      </g>
                    );
                  })()}

                  <text
                    x={ANA_PAD_L + ANA_PW / 2}
                    y={ANA_H - 6}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    ← Słońce późni się (Wsch.) · Równanie czasu (min) · Słońce spieszy się (Zach.) →
                  </text>
                </svg>
              ) : (
                /* WIDOK B: POSADZKA POŁUDNIKOWA GNOMONU (powiększenie mosiężnej linii 12:00 w metrach) */
                <svg
                  viewBox={`0 0 ${ANA_W} ${ANA_H}`}
                  className="w-full h-auto block select-none"
                  role="img"
                  aria-label="Powiększona ósemka końca cienia obelisku na posadzce południkowej o godzinie 12:00"
                >
                  {/* Pionowe linie odchylenia Wschód–Zachód w metrach */}
                  {[-0.75, -0.375, 0, 0.375, 0.75].map((frac) => {
                    const eVal = frac * floorBounds.maxAbsE;
                    const pt = toFloorXY(eVal, floorBounds.minN);
                    return (
                      <g key={frac}>
                        <line
                          x1={pt.x}
                          y1={ANA_PAD_T}
                          x2={pt.x}
                          y2={ANA_H - ANA_PAD_B}
                          stroke={frac === 0 ? '#475569' : '#1e293b'}
                          strokeWidth={frac === 0 ? '1.4' : '0.8'}
                          strokeDasharray={frac === 0 ? undefined : '3 4'}
                        />
                        <text
                          x={pt.x}
                          y={ANA_H - ANA_PAD_B + 15}
                          textAnchor="middle"
                          fill={frac === 0 ? '#cbd5e1' : '#64748b'}
                          fontSize="9"
                          fontFamily="monospace"
                        >
                          {eVal >= 0 ? `+${formatPolishNum(eVal, 1)}` : formatPolishNum(eVal, 1)}m
                        </text>
                      </g>
                    );
                  })}

                  {/* Poziome linie odległości Północ–Południe od bazy obelisku */}
                  {Array.from({ length: 6 }, (_, idx) => {
                    const nVal =
                      floorBounds.minN +
                      ((floorBounds.maxN - floorBounds.minN) * idx) / 5;
                    const pt = toFloorXY(0, nVal);
                    return (
                      <g key={idx}>
                        <line
                          x1={ANA_PAD_L}
                          y1={pt.y}
                          x2={ANA_W - ANA_PAD_R}
                          y2={pt.y}
                          stroke={Math.abs(nVal) < 0.2 ? '#34d399' : '#1e293b'}
                          strokeWidth="0.85"
                          strokeDasharray="3 4"
                        />
                        <text
                          x={ANA_PAD_L - 6}
                          y={pt.y + 3}
                          textAnchor="end"
                          fill="#64748b"
                          fontSize="9"
                          fontFamily="monospace"
                        >
                          {formatPolishNum(nVal, 1)}m
                        </text>
                      </g>
                    );
                  })}

                  {/* Zamknięta ósemka końca cienia o 12:00 na posadzce */}
                  <path
                    d={floorAnalemmaPath}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="2.4"
                  />

                  {/* Znaki Zodiaku na posadzce południkowej */}
                  {zodiacMarkers.map((zm) => {
                    if (!zm.noonVisible || Math.hypot(zm.noonEastM, zm.noonNorthM) >= 85) {
                      return null;
                    }
                    const m = zm.zodiacMilestone!;
                    const pt = toFloorXY(zm.noonEastM, zm.noonNorthM);
                    const isCardinal =
                      m.code === 'aries' ||
                      m.code === 'cancer' ||
                      m.code === 'libra' ||
                      m.code === 'capricorn';
                    const leftSide = zm.noonEastM < 0;
                    return (
                      <g key={`fl-${m.code}-${zm.dayIndex}`}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isCardinal ? 4.2 : 3}
                          fill={isCardinal ? '#fde047' : '#34d399'}
                          stroke="#05070a"
                          strokeWidth="1.2"
                        />
                        <text
                          x={pt.x + (leftSide ? -7 : 7)}
                          y={pt.y + 3.5}
                          textAnchor={leftSide ? 'end' : 'start'}
                          fill={isCardinal ? '#fef08a' : '#cbd5e1'}
                          fontSize="9.5"
                          fontFamily="monospace"
                        >
                          {m.symbol} {m.shortDate}
                        </text>
                      </g>
                    );
                  })}

                  {/* Aktywny dzień na posadzce */}
                  {activeDayAnalemma.noonVisible &&
                    Math.hypot(activeDayAnalemma.noonEastM, activeDayAnalemma.noonNorthM) < 85 && (
                      <g>
                        {(() => {
                          const p = toFloorXY(
                            activeDayAnalemma.noonEastM,
                            activeDayAnalemma.noonNorthM
                          );
                          return (
                            <>
                              <circle cx={p.x} cy={p.y} r="9" fill="#fde047" opacity="0.25" />
                              <circle
                                cx={p.x}
                                cy={p.y}
                                r="5"
                                fill="#fde047"
                                stroke="#05070a"
                                strokeWidth="1.6"
                              />
                            </>
                          );
                        })()}
                      </g>
                    )}

                  <text
                    x={ANA_PAD_L + ANA_PW / 2}
                    y={ANA_H - 6}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    ← Odchylenie cienia na Zachód (m) · Linia 12:00 · Odchylenie na Wschód (m) →
                  </text>
                </svg>
              )}
            </div>
          </div>

          {/* Karta pomiarowa i wyjaśnienie jednego kierunku nieba oraz asymetrii obu pętli ósemki */}
          <div className="bg-[#090d16] border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-[#05070a] border border-slate-800 rounded p-2.5">
                <div className="text-[10px] font-mono uppercase text-slate-400">Wysokość Słońca</div>
                <div className="text-lg font-mono font-semibold tabular-nums text-amber-300 mt-0.5">
                  {formatPolishDeg(cur.altDeg, 1)}
                </div>
                <div className="text-[10px] font-mono text-slate-500">
                  o 12:00: {formatPolishDeg(activeDayAnalemma.noonAltDeg, 1)}
                </div>
              </div>

              <div className="bg-[#05070a] border border-slate-800 rounded p-2.5">
                <div className="text-[10px] font-mono uppercase text-slate-400">Długość cienia</div>
                <div className="text-lg font-mono font-semibold tabular-nums text-cyan-300 mt-0.5">
                  {cur.visible
                    ? cur.shadowLengthM > 160
                      ? '>160 m'
                      : `${formatPolishNum(cur.shadowLengthM, 2)} m`
                    : '—'}
                </div>
                <div className="text-[10px] font-mono text-slate-500">obelisk 10,0 m</div>
              </div>

              <div className="bg-[#05070a] border border-slate-800 rounded p-2.5">
                <div className="text-[10px] font-mono uppercase text-slate-400">Równanie czasu</div>
                <div className="text-lg font-mono font-semibold tabular-nums text-emerald-300 mt-0.5">
                  {activeDayAnalemma.eotMinutes >= 0 ? '+' : ''}
                  {formatPolishNum(activeDayAnalemma.eotMinutes, 1)} min
                </div>
                <div className="text-[10px] font-mono text-slate-500">
                  {formatCardinalPolish(cur.shadowAzDeg)} ({Math.round(cur.shadowAzDeg)}°)
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-300 leading-relaxed space-y-1.5 bg-[#0c1220] border border-slate-800 rounded p-3">
              <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5" />
                Skąd bierze się kształt ósemki i pozorna zmiana kierunku w Australii
              </div>
              <p>
                W czerwcu Słońce wznosi się na ciasny, wysoki tor nad Zwrotnikiem Raka (gdzie
                biegnie wolniej — mniejsza górna pętla ósemki na niebie), a w grudniu schodzi nisko
                na szeroki obwód Zwrotnika Koziorożca (gdzie musi pokonać znacznie dłuższą drogę —
                szersza dolna pętla ósemki). Na posadzce rzut przez czubek obelisku odwraca ten
                układ: letnia pętla leży blisko bazy słupa, a zimowa rozciąga się daleko.
              </p>
              <p className="text-slate-400">
                Obelisk nie ma głowy i nigdy się nie obraca: o poranku cień idzie na Zachód, a
                wieczorem na Wschód zarówno w Polsce, jak i w Australii. Zmienia się tylko to, z
                której strony pasa zwrotników stoi słup — w Polsce na północ od Słońca, a w
                Australii na południe.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  onSelectLocation(activeZone.latDeg, activeZone.lonDeg, activeZone.name)
                }
                className="flex-1 px-3 py-1.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
              >
                <Compass className="w-3.5 h-3.5" />
                Ustaw tę strefę w aplikacji
              </button>
              <button
                onClick={() => {
                  onSelectLocation(activeZone.latDeg, activeZone.lonDeg, activeZone.name);
                  onJumpTo3D();
                }}
                className="px-3 py-1.5 rounded bg-[#0c1220] hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium transition-colors flex items-center gap-1"
              >
                Dysk 3D
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
