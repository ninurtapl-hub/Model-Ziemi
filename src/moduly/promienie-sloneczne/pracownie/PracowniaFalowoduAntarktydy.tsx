import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Compass, ArrowRight, Sun, Snowflake, RotateCcw, Clock } from 'lucide-react';
import {
  CONCAVE_DISK_MAP_URL,
  projectGleasonDiskPolar,
} from '../../../narzedzia/teksturaDyskuZiemi';
import {
  SOLAR_HORIZON_GEO_DEG,
  buildDiskAscDscTerminatorBranches,
  computeTopocentricCompassAzimuthDeg,
} from '../../../narzedzia/optykaHoryzontuDysku';
import {
  OBLIQUITY_DEG,
  R_EARTH_DISK,
  SUN_CORRIDOR_Y_MID,
  SUN_CORRIDOR_Y_SWING,
} from '../../../narzedzia/wysokosciLeja';
import {
  buildTopocentricArrivalUnitWorld,
  computeObserverDiskWorldAndBasis,
} from '../silnikPromieniJacobiego';
import { getSharedPlebanskiRayTracer } from '../../../narzedzia/sledzeniePromieniToroidalnych';
import { getSurfaceY } from '../../../scena3d/dysk3d/wspolneDysku3D';
import {
  computeAntarcticPolarSweep,
  evalSunTopocentric,
  paintAntarcticPolarOpticalOverlay,
  formatHourClock,
  formatPolishDeg,
  formatPolishNum,
  formatCardinalPolish,
  normalizeLonDeg,
} from '../obliczeniaDoswiadczenCienia';

interface AntarcticWaveguideLabProps {
  lat: number;
  lon: number;
  cityName: string;
  currentDate: Date;
  onSelectLocation: (lat: number, lon: number, cityName: string) => void;
  onDateTimeChange?: (newDate: Date) => void;
  onJumpTo3D: () => void;
}

const POLE_HEIGHT_M = 1.5;
type RightViewMode = 'snow_shadow' | 'sky_dome';

const ANTARCTIC_PRESETS = [
  { latAbs: 85, label: '85° Pd. Płaskowyż', note: 'Niemal kołowy pierścień 360°' },
  { latAbs: 80, label: '80° Pd. Lodowiec Union', note: 'Miejsce nagrań 24h Słońca' },
  { latAbs: 74, label: '74° Pd. Wybrzeże Rossa', note: 'Niskie Słońce o północy' },
  { latAbs: 89, label: '89° Pd. Korona Rantu', note: 'Równy obieg 360° wokół słupka' },
];

export const AntarcticWaveguideLab: React.FC<AntarcticWaveguideLabProps> = ({
  lat,
  lon,
  cityName,
  currentDate,
  onSelectLocation,
  onDateTimeChange,
  onJumpTo3D,
}) => {
  const [rightMode, setRightMode] = useState<RightViewMode>('snow_shadow');

  const mapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapImageRef = useRef<HTMLImageElement | null>(null);
  const [mapLoaded, setMapLoaded] = useState<boolean>(false);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Ładowanie mapy wklęsłego dysku Ziemi (1280x1280)
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      mapImageRef.current = img;
      setMapLoaded(true);
    };
    img.src = CONCAVE_DISK_MAP_URL;
  }, []);

  useEffect(() => {
    if (!mapLoaded || !mapCanvasRef.current || !mapImageRef.current) return;
    const canvas = mapCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = canvas.width;
    const half = size / 2;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(mapImageRef.current, 10, 10, 1260, 1260, 0, 0, size, size);
    ctx.restore();
  }, [mapLoaded]);

  const year = currentDate.getUTCFullYear();
  const month = currentDate.getUTCMonth() + 1;
  const day = currentDate.getUTCDate();
  const hourUtc =
    currentDate.getUTCHours() +
    currentDate.getUTCMinutes() / 60 +
    currentDate.getUTCSeconds() / 3600;

  // Jeśli w lewym panelu wybrane jest miejsce w strefie antarktycznej (<= -60°), używamy go bezpośrednio;
  // w przeciwnym razie prezentujemy stację odniesienia 85° Pd. na tym samym południku (z szybkim przełączeniem w pasku).
  const isAntarcticActive = lat <= -60;
  const obsLatDeg = isAntarcticActive ? lat : -85;
  const obsLonDeg = isAntarcticActive ? lon : 0;
  const antarcticLatAbs = Math.round(Math.abs(obsLatDeg) * 10) / 10;
  const activeStationLabel = isAntarcticActive
    ? `${cityName || 'Stacja Antarktydy'} (${formatPolishNum(antarcticLatAbs, 1)}° Pd.)`
    : `Stacja odniesienia 85° Pd. (aktywne w panelu: ${cityName || 'Punkt'})`;

  const setQuickDateUtc = (targetMonth: number, targetDay: number, targetHourUtc?: number) => {
    if (!onDateTimeChange) return;
    const h = targetHourUtc !== undefined ? targetHourUtc : hourUtc;
    const wholeH = Math.floor(h);
    const mins = Math.round((h - wholeH) * 60);
    onDateTimeChange(new Date(Date.UTC(year, targetMonth - 1, targetDay, wholeH, mins, 0)));
  };

  const curSample = useMemo(
    () => evalSunTopocentric(currentDate, obsLatDeg, obsLonDeg),
    [currentDate, obsLatDeg, obsLonDeg]
  );

  const isSouthernSummer = curSample.decDeg < -5;
  const seasonMode: 'december' | 'june' = isSouthernSummer ? 'december' : 'june';

  const sweepData = useMemo(
    () => computeAntarcticPolarSweep(year, month, day, obsLatDeg, obsLonDeg, POLE_HEIGHT_M),
    [year, month, day, obsLatDeg, obsLonDeg]
  );

  // Malowanie optycznej nakładki dnia/nocy z wyraźnym kołowym pierścieniem 360° wokół rantu Antarktydy
  useEffect(() => {
    if (!overlayCanvasRef.current) return;
    paintAntarcticPolarOpticalOverlay(
      overlayCanvasRef.current,
      curSample.decDeg,
      curSample.geoLonDeg
    );
  }, [curSample.decDeg, curSample.geoLonDeg]);

  // LEWA SCENA: DYSK ZIEMI + KOŁOWY ŚWIATŁOWÓD BRZEGOWY 360° (480 x 480)
  const DISK_SVG = 480;
  const DISK_C = DISK_SVG / 2;
  const DISK_R = 212;

  const projectToSvg = (latDeg: number, lonDeg: number) => {
    const { r, angleRad } = projectGleasonDiskPolar(latDeg, lonDeg, DISK_R);
    return {
      x: DISK_C + r * Math.sin(angleRad),
      y: DISK_C + r * Math.cos(angleRad),
    };
  };

  const terminatorPaths = useMemo(() => {
    const branches = buildDiskAscDscTerminatorBranches(
      curSample.decDeg,
      curSample.geoLonDeg,
      SOLAR_HORIZON_GEO_DEG,
      DISK_R,
      () => 0,
      0,
      140
    );
    const toPath = (pts: Array<{ x: number; z: number }>) =>
      pts
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${(DISK_C + p.x).toFixed(1)} ${(DISK_C + p.z).toFixed(1)}`)
        .join(' ');
    return {
      asc: toPath(branches.ascLocalPoints),
      dsc: toPath(branches.dscLocalPoints),
    };
  }, [curSample.decDeg, curSample.geoLonDeg]);

  const sunDiskPt = projectToSvg(curSample.decDeg, curSample.geoLonDeg);
  const obsDiskPt = projectToSvg(obsLatDeg, obsLonDeg);

  // Promienie kołowego pasa dnia polarnego 360° na Antarktydzie (66,56° Pd. .. 90° Pd.)
  const rAntarcticCirclePx = ((90 - -66.56) / 180) * DISK_R;
  const rWaveguideCorePx = ((90 - -86.2) / 180) * DISK_R;

  /**
   * Rzuty prawdziwych trójwymiarowych geodezyjnych BVP (ToroidalPlebanskiRayTracer) na tarczę dysku:
   * - promień ze Słońca zakrzywia się w konforemnym polu optycznym Bouguera–Plebańskiego wzdłuż kołowego
   *   kanału brzegowego Antarktydy i trafia w stację pod dokładnym topocentrycznym azymutem curSample.azDeg,
   * - w pobliżu północy lokalnej (|dLon| >= 156°) prezentuje symetryczny dublet soczewkowania po obu łukach rantu.
   */
  const waveguidePaths = useMemo(() => {
    if (!curSample.visible) return [];
    const tracer = getSharedPlebanskiRayTracer(R_EARTH_DISK);
    const localSurf = (r: number) => getSurfaceY(r, 1.0);
    const scaleToSvg = DISK_R / R_EARTH_DISK;

    const rSun3D = ((90 - curSample.decDeg) / 180) * R_EARTH_DISK;
    const ySun3D = Math.max(
      0.45,
      SUN_CORRIDOR_Y_MID + (curSample.decDeg / OBLIQUITY_DEG) * SUN_CORRIDOR_Y_SWING
    );
    const aSun = (curSample.geoLonDeg * Math.PI) / 180;
    const sunWorld = new THREE.Vector3(rSun3D * Math.sin(aSun), ySun3D, rSun3D * Math.cos(aSun));

    const obsInfo = computeObserverDiskWorldAndBasis(obsLatDeg, obsLonDeg, 0, false, 1.0, 0.003);
    const dLon = normalizeLonDeg(curSample.geoLonDeg - obsLonDeg);
    const absDLon = Math.abs(dLon);

    const traceBranchToSvgPath = (branchSign: 1 | -1, azDegForBranch: number): string => {
      const arr = buildTopocentricArrivalUnitWorld(
        obsInfo.eNorth,
        obsInfo.eEast,
        azDegForBranch,
        Math.max(0.35, curSample.altDeg)
      );
      const curve = tracer.traceSourceToObserverGeodesic({
        sourceWorld: sunWorld,
        targetWorld: obsInfo.worldPos,
        arrivalFromSourceWorld: arr,
        diskCenterWorld: new THREE.Vector3(0, 0, 0),
        diskRotYRad: 0,
        getLocalSurfaceY: localSurf,
        samples: 44,
        rimBranchSign: branchSign,
      });
      const pts = curve.getPoints(68);
      return pts
        .map((p, idx) => {
          const sx = DISK_C + p.x * scaleToSvg;
          const sy = DISK_C + p.z * scaleToSvg;
          return `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
        })
        .join(' ');
    };

    if (absDLon >= 156) {
      const devFromSouth = Math.max(1.2, Math.abs(180 - curSample.azDeg));
      return [
        traceBranchToSvgPath(1, 180 - devFromSouth),
        traceBranchToSvgPath(-1, 180 + devFromSouth),
      ];
    }
    return [traceBranchToSvgPath(dLon >= 0 ? 1 : -1, curSample.azDeg)];
  }, [curSample, obsLatDeg, obsLonDeg]);

  // Dodatkowe włókna geodezyjne BVP pokazujące rozchodzenie się światła do pierścienia rantu Antarktydy 360° w grudniu
  const rimFanRays = useMemo(() => {
    if (seasonMode !== 'december') return [];
    const tracer = getSharedPlebanskiRayTracer(R_EARTH_DISK);
    const localSurf = (r: number) => getSurfaceY(r, 1.0);
    const scaleToSvg = DISK_R / R_EARTH_DISK;

    const rSun3D = ((90 - curSample.decDeg) / 180) * R_EARTH_DISK;
    const ySun3D = Math.max(
      0.45,
      SUN_CORRIDOR_Y_MID + (curSample.decDeg / OBLIQUITY_DEG) * SUN_CORRIDOR_Y_SWING
    );
    const aSun = (curSample.geoLonDeg * Math.PI) / 180;
    const sunWorld = new THREE.Vector3(rSun3D * Math.sin(aSun), ySun3D, rSun3D * Math.cos(aSun));
    const decRad = (curSample.decDeg * Math.PI) / 180;

    const offsets = [-95, -60, -28, 0, 28, 60, 95];
    return offsets.map((off) => {
      const targetLat = -88.8;
      const targetLon = curSample.geoLonDeg + off;
      const tgtInfo = computeObserverDiskWorldAndBasis(targetLat, targetLon, 0, false, 1.0, 0.003);
      const az = computeTopocentricCompassAzimuthDeg(
        targetLat,
        targetLon,
        curSample.decDeg,
        curSample.geoLonDeg
      );
      const latR = (targetLat * Math.PI) / 180;
      const sinAlt =
        Math.sin(latR) * Math.sin(decRad) +
        Math.cos(latR) * Math.cos(decRad) * Math.cos((-off * Math.PI) / 180);
      const alt = Math.max(0.5, (Math.asin(THREE.MathUtils.clamp(sinAlt, -1, 1)) * 180) / Math.PI);
      const arr = buildTopocentricArrivalUnitWorld(tgtInfo.eNorth, tgtInfo.eEast, az, alt);
      const curve = tracer.traceSourceToObserverGeodesic({
        sourceWorld: sunWorld,
        targetWorld: tgtInfo.worldPos,
        arrivalFromSourceWorld: arr,
        diskCenterWorld: new THREE.Vector3(0, 0, 0),
        diskRotYRad: 0,
        getLocalSurfaceY: localSurf,
        samples: 34,
        rimBranchSign: off >= 0 ? -1 : 1,
      });
      return curve
        .getPoints(44)
        .map((p, idx) => {
          const sx = DISK_C + p.x * scaleToSvg;
          const sy = DISK_C + p.z * scaleToSvg;
          return `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
        })
        .join(' ');
    });
  }, [seasonMode, curSample.decDeg, curSample.geoLonDeg]);

  // PRAWA SCENA: ŚNIEŻNY PLAC 360° ALBO KOPUŁA NIEBA 360° (460 x 460)
  const SNOW_SIZE = 460;
  const SCX = SNOW_SIZE / 2;
  const SCY = SNOW_SIZE / 2;
  const SNOW_R = 182;

  const maxShadowLoopM = useMemo(() => {
    const cap = Math.min(18, Math.max(4.5, sweepData.maxShadowM));
    return cap * 1.15;
  }, [sweepData.maxShadowM]);

  const snowScale = SNOW_R / maxShadowLoopM;
  const shadowToSnowXY = (eastM: number, northM: number) => {
    const r = Math.hypot(eastM, northM);
    const scaleClamp = r > maxShadowLoopM * 0.97 ? (maxShadowLoopM * 0.97) / r : 1;
    return {
      x: SCX + eastM * scaleClamp * snowScale,
      y: SCY - northM * scaleClamp * snowScale,
    };
  };

  const full360ShadowPath = useMemo(() => {
    const segs: string[] = [];
    let drawing = false;
    for (const p of sweepData.samples) {
      if (!p.visible) {
        drawing = false;
        continue;
      }
      const pt = shadowToSnowXY(p.eastM, p.northM);
      segs.push(`${drawing ? 'L' : 'M'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`);
      drawing = true;
    }
    return segs.join(' ');
  }, [sweepData.samples, maxShadowLoopM]);

  const hourlyRingDots = useMemo(() => {
    const list: Array<{
      hour: number;
      isMajor: boolean;
      pt: { x: number; y: number };
      skyPt: { x: number; y: number };
    }> = [];
    for (let h = 0; h < 24; h++) {
      const sample = sweepData.samples.find((s) => Math.abs(s.hourUtc - h) < 0.09);
      if (!sample) continue;
      const pt = shadowToSnowXY(sample.eastM, sample.northM);
      const zRad = ((90 - Math.max(-15, sample.altDeg)) / 90) * SNOW_R;
      const azR = (sample.azDeg * Math.PI) / 180;
      const skyPt = {
        x: SCX + zRad * Math.sin(azR),
        y: SCY - zRad * Math.cos(azR),
      };
      if (sample.visible || rightMode === 'sky_dome') {
        list.push({ hour: h, isMajor: h % 3 === 0, pt, skyPt });
      }
    }
    return list;
  }, [sweepData.samples, maxShadowLoopM, rightMode]);

  const sky360Path = useMemo(() => {
    return sweepData.samples
      .map((p, i) => {
        const zRad = ((90 - Math.max(-12, p.altDeg)) / 90) * SNOW_R;
        const azR = (p.azDeg * Math.PI) / 180;
        const x = SCX + zRad * Math.sin(azR);
        const y = SCY - zRad * Math.cos(azR);
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [sweepData.samples]);

  const curShadowLenM =
    curSample.shadowPerMeter !== null ? curSample.shadowPerMeter * POLE_HEIGHT_M : 0;
  const curShRad = (curSample.shadowAzDeg * Math.PI) / 180;
  const curSnowTip = shadowToSnowXY(
    curShadowLenM * Math.sin(curShRad),
    curShadowLenM * Math.cos(curShRad)
  );
  const curSunAzRad = (curSample.azDeg * Math.PI) / 180;
  const curSnowSunEdge = {
    x: SCX + Math.sin(curSunAzRad) * (SNOW_R + 14),
    y: SCY - Math.cos(curSunAzRad) * (SNOW_R + 14),
  };

  const curSkyR = ((90 - Math.max(-12, curSample.altDeg)) / 90) * SNOW_R;
  const curSkyPt = {
    x: SCX + curSkyR * Math.sin(curSunAzRad),
    y: SCY - curSkyR * Math.cos(curSunAzRad),
  };

  const shadowRadialDesc = useMemo(() => {
    if (!curSample.visible) return 'Noc polarna — brak cienia na śniegu';
    const az = curSample.shadowAzDeg;
    if (az < 45 || az >= 315) return 'Do środka dysku (ku Otwartemu Oku Północy)';
    if (az >= 135 && az < 225) return 'Na zewnątrz dysku (ku rantowi Antarktydy)';
    if (az >= 45 && az < 135) return 'Stycznie wzdłuż rantu na Wschód';
    return 'Stycznie wzdłuż rantu na Zachód';
  }, [curSample.visible, curSample.shadowAzDeg]);

  return (
    <div className="space-y-4">
      {/* Pasek synchronizacji z lewym panelem: aktywna stacja i data/czas (bez dublujących suwaków) */}
      <div className="bg-[#090d16] border border-slate-800 rounded-lg p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-cyan-500/15 border border-cyan-500/40 text-cyan-200 font-semibold">
              <Compass className="w-3.5 h-3.5 text-cyan-300" />
              {activeStationLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#05070a] border border-slate-800 text-amber-200 font-mono">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              {String(day).padStart(2, '0')}.{String(month).padStart(2, '0')}.{year} ·{' '}
              {formatHourClock(hourUtc)} UTC
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono text-slate-400 mr-1">Stacje Antarktydy:</span>
            {ANTARCTIC_PRESETS.map((pr) => {
              const isSelected = isAntarcticActive && Math.abs(antarcticLatAbs - pr.latAbs) < 0.8;
              return (
                <button
                  key={pr.latAbs}
                  onClick={() => onSelectLocation(-pr.latAbs, 0, pr.label)}
                  title={pr.note}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                    isSelected
                      ? 'bg-cyan-500/15 text-cyan-200 border-cyan-500/50'
                      : 'bg-[#05070a] text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {pr.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono text-slate-400 mr-1">Szybka data:</span>
            <button
              onClick={() => setQuickDateUtc(12, 21)}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                month === 12 && Math.abs(day - 21) <= 2
                  ? 'bg-amber-500/15 text-amber-200 border-amber-500/50'
                  : 'bg-[#0c1220] text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              21.12 — Dzień polarny 360° na Antarktydzie
            </button>
            <button
              onClick={() => setQuickDateUtc(6, 21)}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                month === 6 && Math.abs(day - 21) <= 2
                  ? 'bg-indigo-500/20 text-indigo-200 border-indigo-500/50'
                  : 'bg-[#0c1220] text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              21.06 — Noc polarna na Antarktydzie (kontrast)
            </button>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[11px] font-mono text-slate-400 mr-1">Godzina UTC:</span>
            {[0, 6, 12, 18].map((h) => (
              <button
                key={h}
                onClick={() => setQuickDateUtc(month, day, h)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono border transition-colors whitespace-nowrap shrink-0 ${
                  Math.abs(hourUtc - h) < 0.35
                    ? 'bg-amber-500/15 text-amber-200 border-amber-500/50'
                    : 'bg-[#090d16] text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {String(h).padStart(2, '0')}:00
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Podwójna scena pomiarowa */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        {/* LEWA SCENA: DYSK ZIEMI Z KOŁOWYM PIERŚCIENIEM 360° WOKÓŁ RANTU */}
        <div className="bg-[#090d16] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Dysk Ziemi: kołowy pierścień 360° i światłowód brzegowy rantu
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {seasonMode === 'december'
                  ? 'Złoty pierścień między 66,6° Pd. a 90° Pd. jest dokładnym kołem dookoła całego rantu.'
                  : 'W czerwcu kołowy pierścień 24h przenosi się do środka nad Arktykę (66,6° Pn. – 90° Pn.).'}
              </p>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-amber-300 shrink-0">
              {String(day).padStart(2, '0')}.{String(month).padStart(2, '0')} · {formatHourClock(hourUtc)}
            </span>
          </div>

          <div className="p-3 bg-[#05070a] flex justify-center">
            <div className="relative w-full max-w-[460px] aspect-square">
              <canvas
                ref={mapCanvasRef}
                width={512}
                height={512}
                className="absolute inset-0 w-full h-full rounded-full"
                style={{
                  transform: `scale(${(DISK_R * 2) / DISK_SVG})`,
                }}
              />
              <canvas
                ref={overlayCanvasRef}
                width={320}
                height={320}
                className="absolute inset-0 w-full h-full rounded-full pointer-events-none"
                style={{
                  transform: `scale(${(DISK_R * 2) / DISK_SVG})`,
                }}
              />

              <svg
                viewBox={`0 0 ${DISK_SVG} ${DISK_SVG}`}
                className="absolute inset-0 w-full h-full block select-none"
                role="img"
                aria-label="Mapa dysku Ziemi z kołowym 360-stopniowym pierścieniem dnia polarnego wokół rantu Antarktydy"
              >
                {/* Kołowy pas światłowodu brzegowego Antarktydy (66,56° Pd. -> 90° Pd.) */}
                {seasonMode === 'december' && (
                  <g>
                    <circle
                      cx={DISK_C}
                      cy={DISK_C}
                      r={0.5 * (rAntarcticCirclePx + DISK_R)}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth={DISK_R - rAntarcticCirclePx}
                      opacity="0.16"
                    />
                    <circle
                      cx={DISK_C}
                      cy={DISK_C}
                      r={rWaveguideCorePx}
                      fill="none"
                      stroke="#fde047"
                      strokeWidth="1.2"
                      strokeDasharray="3 5"
                      opacity="0.6"
                    />
                  </g>
                )}

                {/* Równoleżniki konstrukcyjne */}
                {[
                  { lat: 66.56, col: '#38bdf8', op: 0.4, dash: '3 4' },
                  { lat: 23.44, col: '#f59e0b', op: 0.35, dash: '3 4' },
                  { lat: 0, col: '#94a3b8', op: 0.35, dash: '2 4' },
                  { lat: -23.44, col: '#fbbf24', op: 0.55, dash: '4 3' },
                  { lat: -66.56, col: '#fde047', op: 0.72, dash: '5 3' },
                  { lat: -90, col: '#e2e8f0', op: 0.85, dash: '' },
                ].map((ring) => {
                  const rPx = ((90 - ring.lat) / 180) * DISK_R;
                  return (
                    <circle
                      key={ring.lat}
                      cx={DISK_C}
                      cy={DISK_C}
                      r={rPx}
                      fill="none"
                      stroke={ring.col}
                      strokeWidth={ring.lat === -90 ? 1.8 : 1}
                      strokeDasharray={ring.dash || undefined}
                      opacity={ring.op}
                    />
                  );
                })}

                <circle
                  cx={DISK_C}
                  cy={DISK_C}
                  r="4.5"
                  fill="#020617"
                  stroke="#38bdf8"
                  strokeWidth="1.5"
                />

                {/* Wachlarz promieni zasilających rant Antarktydy po stronie dziennej */}
                {rimFanRays.map((d, i) => (
                  <path
                    key={`fan-${i}`}
                    d={d}
                    fill="none"
                    stroke="#fde047"
                    strokeWidth="1"
                    opacity="0.28"
                  />
                ))}

                {/* Gałęzie terminatora ASC i DSC (granica ciemnej wyspy nocy w głębi dysku) */}
                {terminatorPaths.asc && (
                  <path
                    d={terminatorPaths.asc}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="1.9"
                    opacity="0.88"
                  />
                )}
                {terminatorPaths.dsc && (
                  <path
                    d={terminatorPaths.dsc}
                    fill="none"
                    stroke="#fb923c"
                    strokeWidth="1.9"
                    opacity="0.88"
                  />
                )}

                {/* Kołowe łuki światłowodu brzegowego biegnące po samym rancie Antarktydy do stacji */}
                {waveguidePaths.map((d, idx) => (
                  <g key={`wg-${idx}`}>
                    <path
                      d={d}
                      fill="none"
                      stroke="#fde047"
                      strokeWidth="5.5"
                      opacity="0.2"
                      strokeLinecap="round"
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="2.3"
                      strokeDasharray="6 4"
                      strokeLinecap="round"
                    />
                  </g>
                ))}

                {/* Słońce nad dyskiem */}
                <circle cx={sunDiskPt.x} cy={sunDiskPt.y} r="14" fill="#fbbf24" opacity="0.26" />
                <circle
                  cx={sunDiskPt.x}
                  cy={sunDiskPt.y}
                  r="6.2"
                  fill="#fde047"
                  stroke="#f59e0b"
                  strokeWidth="1.8"
                />

                {/* Stacja badawcza na Antarktydzie (południk 0° na dole) */}
                <circle cx={obsDiskPt.x} cy={obsDiskPt.y} r="8" fill="#06b6d4" opacity="0.3" />
                <circle
                  cx={obsDiskPt.x}
                  cy={obsDiskPt.y}
                  r="4.4"
                  fill="#22d3ee"
                  stroke="#f8fafc"
                  strokeWidth="1.5"
                />
                <text
                  x={obsDiskPt.x + 10}
                  y={obsDiskPt.y + 3}
                  fill="#e0f2fe"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  Stacja {antarcticLatAbs}° Pd.
                </text>

                <text
                  x={DISK_C}
                  y="16"
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="9.5"
                  fontFamily="monospace"
                >
                  Południk 180° (Słońce o 00:00)
                </text>
                <text
                  x={DISK_C}
                  y={DISK_SVG - 8}
                  textAnchor="middle"
                  fill="#fde047"
                  fontSize="9.5"
                  fontFamily="monospace"
                >
                  Kołowy pierścień dnia polarnego 360° (66,6° Pd. – 90° Pd.)
                </text>
              </svg>
            </div>
          </div>

          <div className="px-4 py-2.5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-0.5 bg-amber-400" />
              Kołowy kanał światłowodu brzegowego (po okręgu rantu)
            </span>
            <span className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <span className="inline-block w-2.5 h-0.5 bg-sky-400" />
                Ascendent
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block w-2.5 h-0.5 bg-orange-400" />
                Descendent
              </span>
            </span>
          </div>
        </div>

        {/* PRAWA SCENA: PĘTLA CIENIA 360° NA ŚNIEGU + KOPUŁA NIEBA 360° */}
        <div className="space-y-4">
          <div className="bg-[#090d16] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Stacja {antarcticLatAbs}° Pd. — pełny obrót 360° (przeciwnie do zegara)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Orientacja zgodna z mapą po lewej: Północ (do środka dysku) u góry, Rant u dołu
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1 bg-[#05070a] p-1 rounded border border-slate-800 max-w-full">
                <button
                  onClick={() => setRightMode('snow_shadow')}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    rightMode === 'snow_shadow'
                      ? 'bg-cyan-500/20 text-cyan-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Cień na śniegu (m)
                </button>
                <button
                  onClick={() => setRightMode('sky_dome')}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    rightMode === 'sky_dome'
                      ? 'bg-amber-500/20 text-amber-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Kopuła nieba (°)
                </button>
              </div>
            </div>

            <div className="p-3 bg-[#05070a] flex justify-center">
              <svg
                viewBox={`0 0 ${SNOW_SIZE} ${SNOW_SIZE}`}
                className="w-full max-w-[440px] h-auto block select-none"
                role="img"
                aria-label="Dookolny pierścień cienia 360 stopni i kopuła nieba na stacji antarktycznej"
              >
                <circle
                  cx={SCX}
                  cy={SCY}
                  r={SNOW_R}
                  fill="#0a1220"
                  stroke={rightMode === 'sky_dome' ? '#f59e0b' : '#1e293b'}
                  strokeWidth="1.6"
                />

                {/* Koncentryczne okręgi pomiarowe (metry na śniegu lub stopnie wysokości na kopule nieba) */}
                {[0.333, 0.666].map((frac, idx) => {
                  const rad = SNOW_R * frac;
                  const lbl =
                    rightMode === 'snow_shadow'
                      ? `${formatPolishNum(maxShadowLoopM * frac, 1)} m`
                      : `${idx === 0 ? '60°' : '30°'}`;
                  return (
                    <g key={frac}>
                      <circle
                        cx={SCX}
                        cy={SCY}
                        r={rad}
                        fill="none"
                        stroke="#1e293b"
                        strokeWidth="0.9"
                        strokeDasharray="3 4"
                      />
                      <text
                        x={SCX + 5}
                        y={SCY - rad + 11}
                        fill="#475569"
                        fontSize="8.8"
                        fontFamily="monospace"
                      >
                        {lbl}
                      </text>
                    </g>
                  );
                })}

                <line
                  x1={SCX}
                  y1={SCY - SNOW_R}
                  x2={SCX}
                  y2={SCY + SNOW_R}
                  stroke="#334155"
                  strokeWidth="1"
                />
                <line
                  x1={SCX - SNOW_R}
                  y1={SCY}
                  x2={SCX + SNOW_R}
                  y2={SCY}
                  stroke="#334155"
                  strokeWidth="1"
                />

                <text
                  x={SCX}
                  y={SCY - SNOW_R - 11}
                  textAnchor="middle"
                  fill="#38bdf8"
                  fontSize="10"
                  fontWeight="700"
                >
                  PÓŁNOC (0° · do środka dysku)
                </text>
                <text
                  x={SCX}
                  y={SCY + SNOW_R + 20}
                  textAnchor="middle"
                  fill="#fde047"
                  fontSize="10"
                  fontWeight="700"
                >
                  POŁUDNIE (180° · od strony rantu Antarktydy)
                </text>
                <text
                  x={SCX - SNOW_R - 8}
                  y={SCY + 4}
                  textAnchor="end"
                  fill="#94a3b8"
                  fontSize="9.5"
                  fontWeight="700"
                >
                  ZACH.
                </text>
                <text
                  x={SCX + SNOW_R + 8}
                  y={SCY + 4}
                  textAnchor="start"
                  fill="#94a3b8"
                  fontSize="9.5"
                  fontWeight="700"
                >
                  WSCH.
                </text>

                {rightMode === 'snow_shadow' ? (
                  <g>
                    {/* Pełna zamknięta pętla 360° końca cienia słupka */}
                    {full360ShadowPath && (
                      <path
                        d={full360ShadowPath}
                        fill="rgba(34, 211, 238, 0.08)"
                        stroke="#22d3ee"
                        strokeWidth="2.4"
                      />
                    )}

                    {/* 24 punkty godzinowe wzdłuż pierścienia 360° */}
                    {hourlyRingDots.map((hd) => (
                      <g key={hd.hour}>
                        <circle
                          cx={hd.pt.x}
                          cy={hd.pt.y}
                          r={hd.isMajor ? 3.2 : 1.7}
                          fill={hd.isMajor ? '#e2e8f0' : '#38bdf8'}
                          opacity={hd.isMajor ? 0.95 : 0.6}
                        />
                        {hd.isMajor && (
                          <text
                            x={hd.pt.x + (hd.pt.x > SCX + 6 ? 7 : hd.pt.x < SCX - 6 ? -7 : 0)}
                            y={hd.pt.y + (hd.pt.y > SCY + 6 ? 12 : hd.pt.y < SCY - 6 ? -6 : 4)}
                            textAnchor={
                              hd.pt.x > SCX + 6 ? 'start' : hd.pt.x < SCX - 6 ? 'end' : 'middle'
                            }
                            fill="#cbd5e1"
                            fontSize="9"
                            fontFamily="monospace"
                          >
                            {String(hd.hour).padStart(2, '0')}h
                          </text>
                        )}
                      </g>
                    ))}

                    {curSample.visible ? (
                      <g>
                        <line
                          x1={curSnowSunEdge.x}
                          y1={curSnowSunEdge.y}
                          x2={SCX}
                          y2={SCY}
                          stroke="#fbbf24"
                          strokeWidth="1.6"
                          strokeDasharray="4 3"
                          opacity="0.8"
                        />
                        <circle
                          cx={curSnowSunEdge.x}
                          cy={curSnowSunEdge.y}
                          r="6.2"
                          fill="#fde047"
                          stroke="#f59e0b"
                          strokeWidth="1.6"
                        />
                        <line
                          x1={SCX}
                          y1={SCY}
                          x2={curSnowTip.x}
                          y2={curSnowTip.y}
                          stroke="#020617"
                          strokeWidth="8"
                          strokeLinecap="round"
                        />
                        <line
                          x1={SCX}
                          y1={SCY}
                          x2={curSnowTip.x}
                          y2={curSnowTip.y}
                          stroke="#22d3ee"
                          strokeWidth="3.4"
                          strokeLinecap="round"
                        />
                        <circle
                          cx={curSnowTip.x}
                          cy={curSnowTip.y}
                          r="4.8"
                          fill="#22d3ee"
                          stroke="#f8fafc"
                          strokeWidth="1.5"
                        />
                      </g>
                    ) : (
                      <text
                        x={SCX}
                        y={SCY - 26}
                        textAnchor="middle"
                        fill="#818cf8"
                        fontSize="11"
                        fontFamily="monospace"
                      >
                        NOC POLARNA (BRAK CIENIA PRZEZ 24h)
                      </text>
                    )}

                    {/* Pionowy słupek 1,5 m w samym środku śnieżnego placu */}
                    <circle
                      cx={SCX}
                      cy={SCY}
                      r="5.5"
                      fill="#f8fafc"
                      stroke="#0f172a"
                      strokeWidth="1.8"
                    />
                    <circle cx={SCX} cy={SCY} r="2" fill="#f59e0b" />
                  </g>
                ) : (
                  /* TRYB B: KOPUŁA NIEBA 360° NAD STACJĄ (Zenit 90° w środku, Horyzont 0° na obwodzie) */
                  <g>
                    <path
                      d={sky360Path}
                      fill="none"
                      stroke={seasonMode === 'december' ? '#fde047' : '#818cf8'}
                      strokeWidth="2.3"
                      strokeDasharray={seasonMode === 'december' ? undefined : '4 4'}
                    />
                    {hourlyRingDots
                      .filter((d) => d.isMajor)
                      .map((hd) => (
                        <g key={`sky-${hd.hour}`}>
                          <circle cx={hd.skyPt.x} cy={hd.skyPt.y} r="3" fill="#fbbf24" />
                          <text
                            x={hd.skyPt.x + (hd.skyPt.x >= SCX ? 6 : -6)}
                            y={hd.skyPt.y + 3}
                            textAnchor={hd.skyPt.x >= SCX ? 'start' : 'end'}
                            fill="#fde047"
                            fontSize="8.8"
                            fontFamily="monospace"
                          >
                            {String(hd.hour).padStart(2, '0')}h
                          </text>
                        </g>
                      ))}

                    <circle cx={curSkyPt.x} cy={curSkyPt.y} r="11" fill="#fbbf24" opacity="0.25" />
                    <circle
                      cx={curSkyPt.x}
                      cy={curSkyPt.y}
                      r="6"
                      fill={curSample.visible ? '#fde047' : '#6366f1'}
                      stroke="#f8fafc"
                      strokeWidth="1.5"
                    />
                    <circle cx={SCX} cy={SCY} r="3" fill="#94a3b8" />
                    <text
                      x={SCX + 6}
                      y={SCY + 4}
                      fill="#94a3b8"
                      fontSize="8.5"
                      fontFamily="monospace"
                    >
                      Zenit 90°
                    </text>
                  </g>
                )}
              </svg>
            </div>
          </div>

          {/* Karta pomiarowa i objaśnienie mechaniki światłowodu brzegowego */}
          <div className="bg-[#090d16] border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-[#05070a] border border-slate-800 rounded p-2.5">
                <div className="text-[10px] font-mono uppercase text-slate-400">Wysokość Słońca</div>
                <div className="text-lg font-mono font-semibold tabular-nums text-amber-300 mt-0.5">
                  {formatPolishDeg(curSample.altDeg, 1)}
                </div>
                <div className="text-[10px] font-mono tabular-nums text-slate-500">
                  {formatPolishDeg(sweepData.minAltDeg, 1)} .. {formatPolishDeg(sweepData.maxAltDeg, 1)}
                </div>
              </div>

              <div className="bg-[#05070a] border border-slate-800 rounded p-2.5">
                <div className="text-[10px] font-mono uppercase text-slate-400">Nadbieg światła</div>
                <div className="text-sm font-mono font-semibold tabular-nums text-slate-100 mt-1">
                  {formatCardinalPolish(curSample.azDeg)} ({Math.round(curSample.azDeg)}°)
                </div>
                <div className="text-[10px] font-mono text-cyan-400 mt-0.5 flex items-center gap-1">
                  <RotateCcw className="w-3 h-3" />
                  Cień: {Math.round(curSample.shadowAzDeg)}°
                </div>
              </div>

              <div className="bg-[#05070a] border border-slate-800 rounded p-2.5">
                <div className="text-[10px] font-mono uppercase text-slate-400">Długość cienia</div>
                <div className="text-lg font-mono font-semibold tabular-nums text-cyan-300 mt-0.5">
                  {curSample.visible ? `${formatPolishNum(curShadowLenM, 2)} m` : '—'}
                </div>
                <div className="text-[10px] font-mono text-slate-500">
                  {sweepData.isFull360PolarDay
                    ? `${formatPolishNum(sweepData.minShadowM, 1)}..${formatPolishNum(sweepData.maxShadowM, 1)} m`
                    : 'słupek 1,5 m'}
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-300 bg-[#0c1220] border border-slate-800 rounded p-3 leading-relaxed space-y-1.5">
              <div className="font-semibold text-cyan-300 flex items-center gap-1.5">
                {seasonMode === 'december' ? (
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <Snowflake className="w-3.5 h-3.5 text-indigo-300" />
                )}
                Zwrot cienia teraz: {shadowRadialDesc}
              </div>
              {seasonMode === 'december' ? (
                <p>
                  Gdy w grudniu Słońce schodzi nisko pod zewnętrzne zbocze turkusowego torusa nad
                  Zwrotnik Koziorożca, pas między 66,6° Pd. a rantem 90° Pd. zamyka się w kołowy
                  pierścień dnia polarnego dookoła całej tarczy. Światło prowadzone po okręgu
                  zewnętrznej ścianki torusa dociera o północy (00:00) od strony rantu (z Południa)
                  i kieruje cień do środka dysku (na Północ), a w południe (12:00) świeci z Północy
                  i kieruje cień ku rantowi. Im bliżej korony rantu (85°–89° Pd.), tym bardziej
                  pętla cienia zbliża się do równego koła wokół słupka.
                </p>
              ) : (
                <p>
                  W czerwcu Słońce krąży wysoko nad Zwrotnikiem Raka przy centralnym lejku, więc
                  kołowy pierścień 24-godzinnego światła zamyka się wokół Arktyki, a cała strefa
                  Antarktydy pozostaje poza zasięgiem ugiętych promieni w całodobowej nocy.
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  onSelectLocation(obsLatDeg, obsLonDeg, `Antarktyda (${antarcticLatAbs}° Pd.)`)
                }
                className="flex-1 px-3 py-1.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
              >
                <Compass className="w-3.5 h-3.5" />
                Ustaw stację Antarktydy
              </button>
              <button
                onClick={() => {
                  onSelectLocation(obsLatDeg, obsLonDeg, `Antarktyda (${antarcticLatAbs}° Pd.)`);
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
