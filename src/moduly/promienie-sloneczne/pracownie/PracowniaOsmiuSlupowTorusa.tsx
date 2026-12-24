import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Eye, Compass, Layers, Sun, ArrowRight } from 'lucide-react';
import {
  R_EARTH_DISK,
  GREEN_TORUS_MAJOR_R,
  GREEN_TORUS_TUBE_R,
  SUN_CORRIDOR_R_MID,
  SUN_CORRIDOR_R_SWING,
  SUN_CORRIDOR_Y_MID,
  SUN_CORRIDOR_Y_SWING,
} from '../../../narzedzia/wysokosciLeja';
import { getSharedPlebanskiRayTracer } from '../../../narzedzia/sledzeniePromieniToroidalnych';
import { getSurfaceY } from '../../../scena3d/dysk3d/wspolneDysku3D';
import {
  ShadowSeasonId,
  DEFAULT_STRAIGHT_SUN_HEIGHT_KM,
  computeSevenPillarsMeridian,
  evalSunTopocentric,
  latToDiskR,
  formatPolishDeg,
  formatPolishNum,
} from '../obliczeniaDoswiadczenCienia';

export type OpticalMode = 'torus' | 'straight' | 'both';
type CrossSectionScope = 'meridian_zoom' | 'full_horn_torus';

interface SevenPillarsTorusLabProps {
  currentDate: Date;
  lat: number;
  lon: number;
  cityName: string;
  onSelectLocation: (lat: number, lon: number, cityName: string) => void;
  onDateTimeChange?: (newDate: Date) => void;
  onJumpTo3D: () => void;
}

const SEASON_SHORTCUTS: Array<{ id: Exclude<ShadowSeasonId, 'live'>; month: number; day: number; label: string }> = [
  { id: 'summer', month: 6, day: 21, label: '21.06 Przesilenie Letnie' },
  { id: 'equinox', month: 3, day: 20, label: '20.03 Równonoc' },
  { id: 'winter', month: 12, day: 21, label: '21.12 Przesilenie Zimowe' },
];

export const SevenPillarsTorusLab: React.FC<SevenPillarsTorusLabProps> = ({
  currentDate,
  lat,
  lon,
  cityName,
  onSelectLocation,
  onDateTimeChange,
  onJumpTo3D,
}) => {
  const [opticalMode, setOpticalMode] = React.useState<OpticalMode>('both');
  const [sectionScope, setSectionScope] = React.useState<CrossSectionScope>('full_horn_torus');

  const data = useMemo(
    () => computeSevenPillarsMeridian(currentDate, DEFAULT_STRAIGHT_SUN_HEIGHT_KM),
    [currentDate]
  );

  const selectedPillar = useMemo(() => {
    const diskR = latToDiskR(lat);
    const deltaLatDeg = data.sunDecDeg - lat;
    const signedDistKm = deltaLatDeg * 111.194;
    const absDistKm = Math.abs(signedDistKm);
    const straightAltDeg =
      absDistKm < 1e-3
        ? 90
        : (Math.atan2(DEFAULT_STRAIGHT_SUN_HEIGHT_KM, absDistKm) * 180) / Math.PI;
    const straightShadowM = absDistKm / DEFAULT_STRAIGHT_SUN_HEIGHT_KM;

    const noonTopo = evalSunTopocentric(currentDate, lat, data.sunGeoLonDeg);
    const liveTopo = evalSunTopocentric(currentDate, lat, lon);

    let shadowDirSign: -1 | 0 | 1 = 0;
    if (Math.abs(deltaLatDeg) < 0.2) {
      shadowDirSign = 0;
    } else if (deltaLatDeg < 0) {
      shadowDirSign = -1;
    } else {
      shadowDirSign = 1;
    }

    const torusAltDeg = noonTopo.altDeg;
    const straightErrorDeg = straightAltDeg - Math.max(0, torusAltDeg);
    const matchedPreset = data.pillars.find((p) => Math.abs(p.latDeg - lat) < 0.25);

    return {
      id: matchedPreset?.id ?? 'active_place',
      label: cityName,
      shortLabel: `${formatPolishDeg(Math.abs(lat), 1)} ${lat >= 0 ? 'Pn.' : 'Pd.'}`,
      region: 'Wybrane miejsce',
      latDeg: lat,
      diskR,
      signedDistKm,
      straightAltDeg,
      straightShadowM,
      torusAltDeg,
      torusShadowM: noonTopo.shadowPerMeter,
      inDaylight: noonTopo.visible,
      shadowDirSign,
      straightErrorDeg,
      liveAltDeg: liveTopo.altDeg,
      liveShadowM: liveTopo.shadowPerMeter,
      liveInDaylight: liveTopo.visible,
    };
  }, [lat, lon, cityName, currentDate, data]);

  // GEOMETRIA GŁÓWNEGO PRZEKROJU SVG (980 x 490)
  const SVG_W = 980;
  const SVG_H = 490;
  const isFull = sectionScope === 'full_horn_torus';

  const GROUND_Y = isFull ? 326 : 386;
  const ORIGIN_X = isFull ? SVG_W / 2 : 66;
  const SCALE_X = isFull ? 50.5 : 100.5;
  const SCALE_Y = isFull ? 50.5 : 70.0;

  const rToX = (signedR: number) => ORIGIN_X + signedR * SCALE_X;
  const yToSvg = (y: number) => GROUND_Y - y * SCALE_Y;

  const sunTorusX = rToX(data.sunCorridorR);
  const sunTorusY = yToSvg(data.sunCorridorY);

  const sunStraightX = rToX(data.sunSubSolarDiskR);
  const sunStraightY = yToSvg(data.straightSunHeightDisk);

  // Ścieżka górnej kopuły turkusowego torusa na prawej półpłaszczyźnie (dla trybu zbliżenia)
  const zoomTorusDomePath = useMemo(() => {
    const pts: string[] = [];
    const steps = 96;
    for (let i = 0; i <= steps; i++) {
      const r = (i / steps) * R_EARTH_DISK;
      const dr = r - GREEN_TORUS_MAJOR_R;
      const y = Math.sqrt(Math.max(0, GREEN_TORUS_TUBE_R * GREEN_TORUS_TUBE_R - dr * dr));
      pts.push(`${i === 0 ? 'M' : 'L'} ${rToX(r).toFixed(1)} ${yToSvg(y).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [isFull]);

  const zoomOzonePath = useMemo(() => {
    const pts: string[] = [];
    const steps = 80;
    for (let i = 0; i <= steps; i++) {
      const r = 0.18 + (i / steps) * 8.14;
      const norm = (r - 4.25) / 4.1;
      const y = 3.55 * Math.sqrt(Math.max(0, 1 - norm * norm));
      pts.push(`${i === 0 ? 'M' : 'L'} ${rToX(r).toFixed(1)} ${yToSvg(y).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [isFull]);

  // Linie pola magnetyczno-dielektrycznego
  const ferroFieldLoops = useMemo(() => {
    const radii = [1.45, 2.35, 3.25, 4.25];
    return radii.map((rad) => ({
      rad,
      rPxX: rad * SCALE_X,
      rPxY: rad * SCALE_Y,
      rightCx: rToX(rad),
      leftCx: rToX(-rad),
      cy: GROUND_Y,
    }));
  }, [isFull, SCALE_X, SCALE_Y, ORIGIN_X, GROUND_Y]);

  // Buduje rzeczywisty rzut południkowy promienia geodezyjnego BVP (ToroidalPlebanskiRayTracer)
  const buildCurvedTorusRay = (
    targetX: number,
    targetY: number,
    arrivalAltDeg: number,
    rayComesFromRight: boolean
  ): string => {
    const dx = targetX - sunTorusX;
    if (Math.abs(dx) < 4 || arrivalAltDeg > 89.2) {
      return `M ${sunTorusX.toFixed(1)} ${sunTorusY.toFixed(1)} L ${targetX.toFixed(1)} ${targetY.toFixed(1)}`;
    }
    const targetSignedR = THREE.MathUtils.clamp(
      (targetX - ORIGIN_X) / SCALE_X,
      -R_EARTH_DISK,
      R_EARTH_DISK
    );
    const tracer = getSharedPlebanskiRayTracer(R_EARTH_DISK);
    const localSurf = (r: number) => getSurfaceY(r, 1.0);
    const sourceWorld = new THREE.Vector3(0, data.sunCorridorY, data.sunCorridorR);
    const targetAbsR = Math.min(R_EARTH_DISK, Math.abs(targetSignedR));
    const targetSurfY = localSurf(targetAbsR);
    const targetWorld = new THREE.Vector3(0, targetSurfY + 0.002, targetSignedR);

    const altRad = (Math.max(0.4, arrivalAltDeg) * Math.PI) / 180;
    const zSign = rayComesFromRight ? 1 : -1;
    const arrivalFromSourceWorld = new THREE.Vector3(
      0,
      Math.sin(altRad),
      zSign * Math.cos(altRad)
    );

    const curve = tracer.traceSourceToObserverGeodesic({
      sourceWorld,
      targetWorld,
      arrivalFromSourceWorld,
      diskCenterWorld: new THREE.Vector3(0, 0, 0),
      diskRotYRad: 0,
      getLocalSurfaceY: localSurf,
      samples: 36,
    });

    const sampleCount = 42;
    const pts = curve.getPoints(sampleCount);
    const cmds: string[] = [`M ${sunTorusX.toFixed(1)} ${sunTorusY.toFixed(1)}`];
    for (let i = 1; i < sampleCount; i++) {
      const p = pts[i];
      const sR = p.z;
      const surfP = localSurf(Math.min(R_EARTH_DISK, Math.abs(sR)));
      const tNorm = i / sampleCount;
      const hAboveGround = Math.max(0.002, p.y - tNorm * (surfP + 0.002));
      cmds.push(`L ${rToX(sR).toFixed(1)} ${yToSvg(hAboveGround).toFixed(1)}`);
    }
    cmds.push(`L ${targetX.toFixed(1)} ${targetY.toFixed(1)}`);
    return cmds.join(' ');
  };

  // Promień graniczny 0° (styczny w punkcie horyzontu ASC/DSC) i odrywający się w górę nad strefą nocy
  const buildHorizonLiftRay = (horizonSignedR: number, dirSign: -1 | 1): string => {
    const tracer = getSharedPlebanskiRayTracer(R_EARTH_DISK);
    const localSurf = (r: number) => getSurfaceY(r, 1.0);
    const sourceWorld = new THREE.Vector3(0, data.sunCorridorY, data.sunCorridorR);

    const effSignedR =
      Math.abs(horizonSignedR) < 0.04
        ? dirSign * 0.04
        : THREE.MathUtils.clamp(horizonSignedR, -R_EARTH_DISK * 0.996, R_EARTH_DISK * 0.996);
    const absR = Math.min(R_EARTH_DISK * 0.996, Math.abs(effSignedR));
    const grazeLatDeg = 90.0 - (absR / R_EARTH_DISK) * 180.0;
    const grazeLonDeg = effSignedR >= 0 ? 0.0 : 180.0;
    const grazeSurfY = localSurf(absR);
    const grazeWorld = new THREE.Vector3(0, grazeSurfY + 0.002, effSignedR);

    const sunIsToRight = data.sunCorridorR >= effSignedR;
    const grazeAltRad = (0.35 * Math.PI) / 180;
    const grazeArrivalFromSourceWorld = new THREE.Vector3(
      0,
      Math.sin(grazeAltRad),
      (sunIsToRight ? 1 : -1) * Math.cos(grazeAltRad)
    );

    const azAwayDeg = effSignedR >= 0 ? (dirSign < 0 ? 0.0 : 180.0) : dirSign < 0 ? 180.0 : 0.0;
    const minSignedBound = isFull ? -R_EARTH_DISK : 0.04;
    const maxSignedBound = R_EARTH_DISK;
    const availSpan =
      dirSign < 0
        ? Math.max(0, effSignedR - minSignedBound)
        : Math.max(0, maxSignedBound - effSignedR);

    const { toGrazeCurve, escapePoints } = tracer.traceNightTerminatorGrazeAndEscape({
      sourceWorld,
      grazeWorld,
      grazeLatDeg,
      grazeLonDeg,
      grazeArrivalFromSourceWorld,
      azAwayDeg,
      escapeArcLenUnits: Math.max(0.6, availSpan * 1.15),
      diskCenterWorld: new THREE.Vector3(0, 0, 0),
      diskRotYRad: 0,
      getLocalSurfaceY: localSurf,
    });

    const grazePts = toGrazeCurve.getPoints(32);
    const cmds: string[] = [`M ${sunTorusX.toFixed(1)} ${sunTorusY.toFixed(1)}`];
    for (let i = 1; i < grazePts.length; i++) {
      const p = grazePts[i];
      const sR = p.z;
      const surfP = localSurf(Math.min(R_EARTH_DISK, Math.abs(sR)));
      const tNorm = i / (grazePts.length - 1);
      const hAbove = Math.max(0.002, p.y - tNorm * (surfP + 0.002));
      cmds.push(`L ${rToX(sR).toFixed(1)} ${yToSvg(hAbove).toFixed(1)}`);
    }

    if (availSpan >= 0.18 && escapePoints.length >= 2) {
      for (let j = 1; j < escapePoints.length; j++) {
        const ep = escapePoints[j];
        const rawSR = ep.z;
        const clampedSR = THREE.MathUtils.clamp(rawSR, minSignedBound, maxSignedBound);
        const surfE = localSurf(Math.min(R_EARTH_DISK, Math.abs(clampedSR)));
        const hEsc = Math.max(0.01, ep.y - surfE);
        cmds.push(`L ${rToX(clampedSR).toFixed(1)} ${yToSvg(hEsc).toFixed(1)}`);
        if (rawSR <= minSignedBound || rawSR >= maxSignedBound) {
          break;
        }
      }
    }

    return cmds.join(' ');
  };

  const cancerSunX = rToX(SUN_CORRIDOR_R_MID - SUN_CORRIDOR_R_SWING);
  const cancerSunY = yToSvg(SUN_CORRIDOR_Y_MID + SUN_CORRIDOR_Y_SWING);
  const capricornSunX = rToX(SUN_CORRIDOR_R_MID + SUN_CORRIDOR_R_SWING);
  const capricornSunY = yToSvg(SUN_CORRIDOR_Y_MID - SUN_CORRIDOR_Y_SWING);

  // POWIĘKSZONY KĄTOMIERZ WYBRANEGO SŁUPA (300 x 168) W PRAWEJ KOLUMNIE
  const PRO_W = 300;
  const PRO_H = 168;
  const PRO_GY = 138;
  const PRO_PX = 128;
  const PRO_PILLAR_H = 62;

  const torusShPx =
    selectedPillar.torusShadowM !== null
      ? Math.min(148, selectedPillar.torusShadowM * PRO_PILLAR_H)
      : 0;
  const straightShPx = Math.min(148, selectedPillar.straightShadowM * PRO_PILLAR_H);
  const shDir = selectedPillar.shadowDirSign === 0 ? 1 : selectedPillar.shadowDirSign;

  const torusAltRad = (Math.max(0.5, selectedPillar.torusAltDeg) * Math.PI) / 180;
  const straightAltRad = (Math.max(0.5, selectedPillar.straightAltDeg) * Math.PI) / 180;

  const handleApplySeasonShortcut = (month: number, day: number) => {
    if (!onDateTimeChange) return;
    const year = currentDate.getUTCFullYear();
    const noonUtcHours = 12 - lon / 15;
    const nextDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0) + noonUtcHours * 3600_000);
    onDateTimeChange(nextDate);
  };

  return (
    <div className="space-y-4">
      {/* Pasek sterowania skrótami daty na zegarze głównym, skalą przekroju i trybem optyki */}
      <div className="bg-[#090d16] border border-slate-800 rounded-lg p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono text-slate-400 mr-1">
              Szybka data (12:00 w {cityName}):
            </span>
            {SEASON_SHORTCUTS.map((opt) => {
              const isMatch =
                currentDate.getUTCMonth() + 1 === opt.month &&
                Math.abs(currentDate.getUTCDate() - opt.day) <= 1;
              return (
                <button
                  key={opt.id}
                  onClick={() => handleApplySeasonShortcut(opt.month, opt.day)}
                  className={`px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 border cursor-pointer ${
                    isMatch
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/50'
                      : 'bg-[#0c1220] text-slate-400 border-slate-800 hover:text-slate-200 hover:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 max-w-full">
            {/* Przełącznik skali przekroju */}
            <div className="flex flex-wrap items-center gap-1 bg-[#05070a] p-1 rounded border border-slate-800 max-w-full">
              <button
                onClick={() => setSectionScope('full_horn_torus')}
                className={`px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sectionScope === 'full_horn_torus'
                    ? 'bg-teal-500/20 text-teal-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Pełny Torus Rogowy (12:00 + 00:00)
              </button>
              <button
                onClick={() => setSectionScope('meridian_zoom')}
                className={`px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sectionScope === 'meridian_zoom'
                    ? 'bg-teal-500/20 text-teal-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Zbliżenie 8 Słupów (12:00)
              </button>
            </div>

            {/* Przełącznik mechanizmu biegu światła */}
            <div className="flex flex-wrap items-center gap-1 bg-[#05070a] p-1 rounded border border-slate-800 max-w-full">
              <button
                onClick={() => setOpticalMode('torus')}
                className={`px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  opticalMode === 'torus'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Soczewka Torusa
              </button>
              <button
                onClick={() => setOpticalMode('straight')}
                className={`px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  opticalMode === 'straight'
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Proste kreski (6 337 km)
              </button>
              <button
                onClick={() => setOpticalMode('both')}
                className={`px-2 sm:px-2.5 py-1 rounded text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  opticalMode === 'both'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Oba naraz
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Główny układ: Przekrój południkowy po lewej + Kątomierz i lista 8 słupów po prawej */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-4 items-start">
        <div className="bg-[#090d16] border border-slate-800 rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                {isFull
                  ? 'Przekrój Torusa Rogowego (4,25 × 4,25): południk dzienny 12:00 i nocny 00:00 naraz'
                  : 'Zbliżenie południka dziennego 12:00: szereg 8 pionowych słupów od Arktyki po Antarktydę'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isFull
                  ? 'Dwa równe koła styczne w Otwartym Oku Północy (str. 36 i 57 Serca-Ziemi). Kliknij dowolny słup po prawej stronie, aby zbadać jego kąty.'
                  : 'Kliknij dowolny z 8 słupów, aby porównać rzeczywisty kąt z soczewki torusa z prostą kreską w pustce.'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-mono tabular-nums text-slate-400">
              <span>
                Deklinacja:{' '}
                <strong className="text-amber-300">{formatPolishDeg(data.sunDecDeg, 2)}</strong>
              </span>
              <span>
                Pozycja w torusie:{' '}
                <strong className="text-cyan-300">
                  r {formatPolishNum(data.sunCorridorR, 2)} · Y +{formatPolishNum(data.sunCorridorY, 2)}
                </strong>
              </span>
            </div>
          </div>

          <div className="p-2 bg-[#05070a]">
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Przekrój południkowy torusa rogowego i ośmiu słupów pomiarowych"
            >
              <defs>
                <radialGradient id="sunLensGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#fef08a" stopOpacity="0.95" />
                  <stop offset="45%" stopColor="#f59e0b" stopOpacity="0.42" />
                  <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="ozoneChamberGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.13" />
                  <stop offset="60%" stopColor="#0e7490" stopOpacity="0.04" />
                  <stop offset="100%" stopColor="#020617" stopOpacity="0" />
                </linearGradient>
                <clipPath id="upperChamberClip">
                  <rect x="0" y="0" width={SVG_W} height={GROUND_Y} />
                </clipPath>
              </defs>

              {/* Poziome linie siatki wysokości wewnątrz torusa */}
              {[1, 2, 3, 4].map((lvl) => {
                const gy = yToSvg(lvl);
                if (gy < 18) return null;
                return (
                  <g key={lvl}>
                    <line
                      x1={isFull ? rToX(-R_EARTH_DISK) : rToX(0)}
                      y1={gy}
                      x2={rToX(R_EARTH_DISK)}
                      y2={gy}
                      stroke="#1e293b"
                      strokeWidth="0.7"
                      strokeDasharray="3 5"
                    />
                    <text
                      x={(isFull ? rToX(-R_EARTH_DISK) : rToX(0)) - 7}
                      y={gy + 3}
                      textAnchor="end"
                      fill="#475569"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      +{lvl},0
                    </text>
                  </g>
                );
              })}

              {/* GEOMETRIA KOMORY TORUSA (PEŁNY PRZEKRÓJ DWA KOŁA vs ZBLIŻENIE) */}
              {isFull ? (
                <g>
                  {/* Zewnętrzny łuk wielkiego żółtego torusa obserwatora */}
                  <path
                    d={`M ${rToX(-R_EARTH_DISK).toFixed(1)} ${GROUND_Y} A ${(R_EARTH_DISK * SCALE_X).toFixed(1)} ${(R_EARTH_DISK * SCALE_Y).toFixed(1)} 0 0 1 ${rToX(R_EARTH_DISK).toFixed(1)} ${GROUND_Y}`}
                    fill="none"
                    stroke="#eab308"
                    strokeWidth="1.2"
                    strokeDasharray="5 5"
                    opacity="0.32"
                  />
                  <text
                    x={ORIGIN_X}
                    y={yToSvg(5.42)}
                    textAnchor="middle"
                    fill="#eab308"
                    fontSize="9.5"
                    opacity="0.65"
                  >
                    Zewnętrzna kopuła pola (8,50 × 8,50 — „rogówka” układu optycznego)
                  </text>

                  {/* Dwa pełne styczne koła turkusowego torusa rogowego */}
                  <circle
                    cx={rToX(-GREEN_TORUS_MAJOR_R)}
                    cy={GROUND_Y}
                    r={GREEN_TORUS_TUBE_R * SCALE_X}
                    fill="url(#ozoneChamberGrad)"
                    stroke="#14b8a6"
                    strokeWidth="1.8"
                    opacity="0.78"
                  />
                  <circle
                    cx={rToX(GREEN_TORUS_MAJOR_R)}
                    cy={GROUND_Y}
                    r={GREEN_TORUS_TUBE_R * SCALE_X}
                    fill="url(#ozoneChamberGrad)"
                    stroke="#14b8a6"
                    strokeWidth="1.8"
                    opacity="0.78"
                  />

                  {/* Włókna pola magnetyczno-dielektrycznego */}
                  <g clipPath="url(#upperChamberClip)" opacity="0.24">
                    {ferroFieldLoops.slice(0, 3).map((fl) => (
                      <React.Fragment key={fl.rad}>
                        <ellipse
                          cx={fl.rightCx}
                          cy={fl.cy}
                          rx={fl.rPxX}
                          ry={fl.rPxY}
                          fill="none"
                          stroke="#22d3ee"
                          strokeWidth="0.9"
                          strokeDasharray="3 4"
                        />
                        <ellipse
                          cx={fl.leftCx}
                          cy={fl.cy}
                          rx={fl.rPxX}
                          ry={fl.rPxY}
                          fill="none"
                          stroke="#22d3ee"
                          strokeWidth="0.9"
                          strokeDasharray="3 4"
                        />
                      </React.Fragment>
                    ))}
                  </g>

                  {/* Centralny lejek / oś wirowa Otwartego Oka Północy */}
                  <line
                    x1={ORIGIN_X}
                    y1={28}
                    x2={ORIGIN_X}
                    y2={SVG_H - 18}
                    stroke="#38bdf8"
                    strokeWidth="1.4"
                    strokeDasharray="4 3"
                    opacity="0.65"
                  />

                  {/* Podpisy obu połówek przekroju */}
                  <text
                    x={rToX(-4.25)}
                    y={yToSvg(4.48)}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="10"
                    fontWeight="600"
                  >
                    POŁUDNIK PRZECIWLEGŁY (00:00 PÓŁNOC)
                  </text>
                  <text
                    x={rToX(4.25)}
                    y={yToSvg(4.48)}
                    textAnchor="middle"
                    fill="#2dd4bf"
                    fontSize="10"
                    fontWeight="600"
                  >
                    POŁUDNIK PODSŁONECZNY (12:00 POŁUDNIE)
                  </text>

                  {/* Ciemny pas nocy na gruncie lewej półkuli 00:00 */}
                  {(() => {
                    const darkStartR =
                      data.midnightPolarSouthR !== null ? -data.midnightPolarSouthR : -R_EARTH_DISK;
                    const darkEndR =
                      data.midnightPolarNorthR !== null ? -data.midnightPolarNorthR : 0;
                    const x1 = rToX(darkStartR);
                    const x2 = rToX(darkEndR);
                    return (
                      <rect
                        x={Math.min(x1, x2)}
                        y={GROUND_Y - 10}
                        width={Math.max(0, Math.abs(x2 - x1))}
                        height={20}
                        fill="#020617"
                        opacity="0.88"
                      />
                    );
                  })()}
                </g>
              ) : (
                <g>
                  <path
                    d={`${zoomOzonePath} L ${rToX(8.32).toFixed(1)} ${GROUND_Y} L ${rToX(0.18).toFixed(1)} ${GROUND_Y} Z`}
                    fill="url(#ozoneChamberGrad)"
                  />
                  <path
                    d={zoomOzonePath}
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="1.2"
                    strokeDasharray="5 4"
                    opacity="0.45"
                  />
                  <path
                    d={zoomTorusDomePath}
                    fill="none"
                    stroke="#14b8a6"
                    strokeWidth="2.1"
                    opacity="0.78"
                  />
                  <text
                    x={rToX(4.25)}
                    y={yToSvg(4.4)}
                    textAnchor="middle"
                    fill="#2dd4bf"
                    fontSize="10.5"
                    fontWeight="600"
                  >
                    Sklepienie turkusowego torusa dysku (4,25 × 4,25) i soczewka ozonosfery
                  </text>
                </g>
              )}

              {/* Strefy nocy na południku dziennym (12:00) */}
              {data.noonHorizonNorthR !== null && (
                <rect
                  x={rToX(0)}
                  y={GROUND_Y - 10}
                  width={Math.max(0, rToX(data.noonHorizonNorthR) - rToX(0))}
                  height={20}
                  fill="#020617"
                  opacity="0.88"
                />
              )}
              {data.noonHorizonSouthR !== null && (
                <rect
                  x={rToX(data.noonHorizonSouthR)}
                  y={GROUND_Y - 10}
                  width={Math.max(0, rToX(R_EARTH_DISK) - rToX(data.noonHorizonSouthR))}
                  height={20}
                  fill="#020617"
                  opacity="0.88"
                />
              )}

              {/* Roczna ukośna szyna Słońca między Rakiem a Koziorożcem */}
              <line
                x1={cancerSunX}
                y1={cancerSunY}
                x2={capricornSunX}
                y2={capricornSunY}
                stroke="#fbbf24"
                strokeWidth="1.5"
                strokeDasharray="4 3"
                opacity="0.58"
              />
              <circle cx={cancerSunX} cy={cancerSunY} r="3" fill="#fbbf24" opacity="0.7" />
              <circle cx={capricornSunX} cy={capricornSunY} r="3" fill="#fbbf24" opacity="0.7" />

              {/* Płaszczyzna bezwładności dysku Ziemi */}
              <line
                x1={isFull ? rToX(-R_EARTH_DISK) : rToX(0)}
                y1={GROUND_Y}
                x2={rToX(R_EARTH_DISK)}
                y2={GROUND_Y}
                stroke="#64748b"
                strokeWidth="2.2"
              />

              {/* Znaczniki krańcowe dysku */}
              <circle cx={ORIGIN_X} cy={GROUND_Y} r="4.5" fill="#020617" stroke="#38bdf8" strokeWidth="2" />
              <text
                x={ORIGIN_X}
                y={GROUND_Y + (isFull ? 24 : 30)}
                textAnchor="middle"
                fill="#38bdf8"
                fontSize="9.5"
                fontWeight="600"
              >
                90° Pn. (Oko Północy)
              </text>

              <line
                x1={rToX(R_EARTH_DISK)}
                y1={GROUND_Y - 12}
                x2={rToX(R_EARTH_DISK)}
                y2={GROUND_Y + 12}
                stroke="#cbd5e1"
                strokeWidth="2"
              />
              <text
                x={rToX(R_EARTH_DISK)}
                y={GROUND_Y + (isFull ? 24 : 30)}
                textAnchor="end"
                fill="#cbd5e1"
                fontSize="9.5"
              >
                90° Pd. (Rant)
              </text>

              {isFull && (
                <g>
                  <line
                    x1={rToX(-R_EARTH_DISK)}
                    y1={GROUND_Y - 12}
                    x2={rToX(-R_EARTH_DISK)}
                    y2={GROUND_Y + 12}
                    stroke="#cbd5e1"
                    strokeWidth="2"
                  />
                  <text
                    x={rToX(-R_EARTH_DISK)}
                    y={GROUND_Y + 24}
                    textAnchor="start"
                    fill="#94a3b8"
                    fontSize="9.5"
                  >
                    90° Pd. (00:00)
                  </text>
                </g>
              )}

              {/* 1. PROSTE KRESKI W PUSTCE (pokazujące brak nocy i błąd kąta) */}
              {(opticalMode === 'straight' || opticalMode === 'both') && (
                <g>
                  {data.pillars.map((pillar) => {
                    const px = rToX(pillar.diskR);
                    const isSelected = pillar.id === selectedPillar.id;
                    return (
                      <line
                        key={`str-${pillar.id}`}
                        x1={sunStraightX}
                        y1={sunStraightY}
                        x2={px}
                        y2={GROUND_Y}
                        stroke="#fb7185"
                        strokeWidth={isSelected ? 2.1 : 1.05}
                        strokeDasharray="5 4"
                        opacity={isSelected ? 0.92 : 0.36}
                      />
                    );
                  })}

                  {isFull &&
                    data.midnightChecks.map((mc) => (
                      <line
                        key={`str-mid-${mc.id}`}
                        x1={sunStraightX}
                        y1={sunStraightY}
                        x2={rToX(-mc.diskR)}
                        y2={GROUND_Y}
                        stroke="#fb7185"
                        strokeWidth="1"
                        strokeDasharray="3 5"
                        opacity="0.28"
                      />
                    ))}

                  <circle
                    cx={sunStraightX}
                    cy={sunStraightY}
                    r="5.5"
                    fill="#05070a"
                    stroke="#fb7185"
                    strokeWidth="1.8"
                  />
                  <text
                    x={sunStraightX}
                    y={sunStraightY - 9}
                    textAnchor="middle"
                    fill="#fda4af"
                    fontSize="9"
                    fontFamily="monospace"
                  >
                    Proste ({DEFAULT_STRAIGHT_SUN_HEIGHT_KM} km)
                  </text>
                </g>
              )}

              {/* 2. SOCZEWKA TORUSA I OZONOSFERY (ugięte łuki i odcięcie 0°) */}
              {(opticalMode === 'torus' || opticalMode === 'both') && (
                <g>
                  {/* Ugięte promienie do oświetlonych słupów na południku 12:00 */}
                  {data.pillars.map((pillar) => {
                    if (!pillar.inDaylight) return null;
                    const px = rToX(pillar.diskR);
                    const isSelected = pillar.id === selectedPillar.id;
                    const comesFromRight = pillar.latDeg > data.sunDecDeg;
                    const dPath = buildCurvedTorusRay(
                      px,
                      GROUND_Y,
                      pillar.torusAltDeg,
                      comesFromRight
                    );
                    return (
                      <path
                        key={`tor-${pillar.id}`}
                        d={dPath}
                        fill="none"
                        stroke={isSelected ? '#fbbf24' : '#38bdf8'}
                        strokeWidth={isSelected ? 2.5 : 1.3}
                        opacity={isSelected ? 0.98 : 0.56}
                      />
                    );
                  })}

                  {/* Dodatkowy promień i słupek dla dowolnego miejsca z lewego panelu, jeśli leży pomiędzy 8 stacjami */}
                  {selectedPillar.id === 'active_place' && selectedPillar.inDaylight && (
                    <path
                      d={buildCurvedTorusRay(
                        rToX(selectedPillar.diskR),
                        GROUND_Y,
                        selectedPillar.torusAltDeg,
                        selectedPillar.latDeg > data.sunDecDeg
                      )}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="2.6"
                      opacity="0.98"
                    />
                  )}

                  {/* W pełnym przekroju: promienie przechodzące przez gardziel nad Arktykę 00:00 w czerwcu */}
                  {isFull &&
                    data.midnightChecks.map((mc) => {
                      if (!mc.inDaylight || mc.latDeg < 0) return null;
                      const mx = rToX(-mc.diskR);
                      const dPath = buildCurvedTorusRay(mx, GROUND_Y, mc.altDeg, true);
                      return (
                        <path
                          key={`tor-mid-${mc.id}`}
                          d={dPath}
                          fill="none"
                          stroke="#fde047"
                          strokeWidth="1.5"
                          opacity="0.72"
                        />
                      );
                    })}

                  {/* Promień graniczny 0° odrywający się w górę nad strefą nocy */}
                  {data.noonHorizonNorthR !== null && (
                    <path
                      d={buildHorizonLiftRay(data.noonHorizonNorthR, -1)}
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="1.9"
                      strokeDasharray="6 3"
                      opacity="0.9"
                    />
                  )}
                  {data.noonHorizonSouthR !== null && (
                    <path
                      d={buildHorizonLiftRay(data.noonHorizonSouthR, 1)}
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="1.9"
                      strokeDasharray="6 3"
                      opacity="0.9"
                    />
                  )}
                  {isFull && data.midnightPolarNorthR !== null && (
                    <path
                      d={buildHorizonLiftRay(-data.midnightPolarNorthR, -1)}
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="1.9"
                      strokeDasharray="6 3"
                      opacity="0.9"
                    />
                  )}
                  {isFull && data.noonHorizonNorthR === null && data.midnightPolarNorthR === null && (
                    <path
                      d={buildHorizonLiftRay(0, -1)}
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="1.9"
                      strokeDasharray="6 3"
                      opacity="0.9"
                    />
                  )}

                  {/* Słońce w korytarzu turkusowego torusa */}
                  <circle cx={sunTorusX} cy={sunTorusY} r="22" fill="url(#sunLensGlow)" />
                  <circle
                    cx={sunTorusX}
                    cy={sunTorusY}
                    r="7.5"
                    fill="#fde047"
                    stroke="#f59e0b"
                    strokeWidth="2"
                  />
                </g>
              )}

              {/* Słupki kontrolne po nocnej stronie 00:00 (gdy włączony pełny przekrój) */}
              {isFull &&
                data.midnightChecks.map((mc) => {
                  const mx = rToX(-mc.diskR);
                  return (
                    <g key={mc.id}>
                      <line
                        x1={mx}
                        y1={GROUND_Y}
                        x2={mx}
                        y2={GROUND_Y - 18}
                        stroke={mc.inDaylight ? '#fde047' : '#475569'}
                        strokeWidth="2"
                      />
                      <circle
                        cx={mx}
                        cy={GROUND_Y - 18}
                        r="2.4"
                        fill={mc.inDaylight ? '#fde047' : '#334155'}
                      />
                      <text
                        x={mx}
                        y={GROUND_Y + 42}
                        textAnchor="middle"
                        fill={mc.inDaylight ? '#fde047' : '#64748b'}
                        fontSize="8.5"
                        fontFamily="monospace"
                      >
                        {mc.latDeg >= 0 ? `${Math.round(mc.latDeg)}°Pn` : `${Math.round(Math.abs(mc.latDeg))}°Pd`}
                      </text>
                      <text
                        x={mx}
                        y={GROUND_Y + 53}
                        textAnchor="middle"
                        fill={mc.inDaylight ? '#fbbf24' : '#475569'}
                        fontSize="8"
                        fontFamily="monospace"
                      >
                        {mc.inDaylight ? formatPolishDeg(mc.altDeg, 0) : 'NOC'}
                      </text>
                    </g>
                  );
                })}

              {/* 8 GŁÓWNYCH SŁUPÓW POMIAROWYCH NA POŁUDNIKU 12:00 */}
              {data.pillars.map((pillar, idx) => {
                const px = rToX(pillar.diskR);
                const isSelected = pillar.id === selectedPillar.id;
                const pillarH = isFull ? 22 : 28;
                const maxVisSh = isFull ? 36 : 58;
                const shScale = isFull ? 14 : 22;

                const torusShadowPx =
                  pillar.torusShadowM !== null
                    ? Math.min(maxVisSh, pillar.torusShadowM * shScale)
                    : 0;
                const straightShadowPx = Math.min(maxVisSh, pillar.straightShadowM * shScale);

                const showTorusSh =
                  (opticalMode === 'torus' || opticalMode === 'both') &&
                  pillar.inDaylight &&
                  torusShadowPx > 1;
                const showStraightSh =
                  (opticalMode === 'straight' || opticalMode === 'both') && straightShadowPx > 1;

                const staggerRow = idx % 2 === 1 ? 24 : 0;
                const baseLabelY = GROUND_Y + (isFull ? 42 : 44) + staggerRow;

                return (
                  <g
                    key={pillar.id}
                    onClick={() => onSelectLocation(pillar.latDeg, lon, pillar.label)}
                    className="cursor-pointer"
                  >
                    {showStraightSh && pillar.shadowDirSign !== 0 && (
                      <line
                        x1={px}
                        y1={GROUND_Y + 4}
                        x2={px + pillar.shadowDirSign * straightShadowPx}
                        y2={GROUND_Y + 4}
                        stroke="#fb7185"
                        strokeWidth={isSelected ? 3.2 : 2}
                        strokeLinecap="round"
                        opacity="0.85"
                      />
                    )}

                    {showTorusSh && pillar.shadowDirSign !== 0 && (
                      <line
                        x1={px}
                        y1={GROUND_Y}
                        x2={px + pillar.shadowDirSign * torusShadowPx}
                        y2={GROUND_Y}
                        stroke={isSelected ? '#fbbf24' : '#38bdf8'}
                        strokeWidth={isSelected ? 4.2 : 2.8}
                        strokeLinecap="round"
                      />
                    )}

                    {/* Pionowy słup */}
                    <line
                      x1={px}
                      y1={GROUND_Y}
                      x2={px}
                      y2={GROUND_Y - pillarH}
                      stroke={
                        isSelected ? '#f8fafc' : pillar.inDaylight ? '#cbd5e1' : '#64748b'
                      }
                      strokeWidth={isSelected ? 3.2 : 2}
                    />
                    <circle
                      cx={px}
                      cy={GROUND_Y - pillarH}
                      r={isSelected ? 3.8 : 2.3}
                      fill={
                        isSelected ? '#fbbf24' : pillar.inDaylight ? '#38bdf8' : '#475569'
                      }
                    />

                    {/* Delikatna pionowa linia prowadząca do podpisu na niższym piętrze */}
                    <line
                      x1={px}
                      y1={GROUND_Y + 7}
                      x2={px}
                      y2={baseLabelY - 11}
                      stroke={isSelected ? '#fbbf24' : '#1e293b'}
                      strokeWidth="0.8"
                    />

                    <rect
                      x={px - (isFull ? 13 : 18)}
                      y={GROUND_Y - 38}
                      width={isFull ? 26 : 36}
                      height="112"
                      fill="transparent"
                    />

                    <text
                      x={px}
                      y={baseLabelY}
                      textAnchor="middle"
                      fill={isSelected ? '#fde047' : '#cbd5e1'}
                      fontSize={isFull ? '8.8' : '9.8'}
                      fontWeight={isSelected ? '700' : '500'}
                    >
                      {pillar.shortLabel}
                    </text>
                    <text
                      x={px}
                      y={baseLabelY + 11}
                      textAnchor="middle"
                      fill={
                        !pillar.inDaylight
                          ? '#818cf8'
                          : isSelected
                            ? '#fbbf24'
                            : '#94a3b8'
                      }
                      fontSize="8.5"
                      fontFamily="monospace"
                    >
                      {pillar.inDaylight ? formatPolishDeg(pillar.torusAltDeg, 1) : 'NOC'}
                    </text>
                  </g>
                );
              })}

              {/* Legenda w lewym górnym narożniku */}
              <g transform="translate(16, 14)">
                <rect
                  x="0"
                  y="0"
                  width="244"
                  height="62"
                  rx="4"
                  fill="#090d16"
                  stroke="#1e293b"
                  strokeWidth="1"
                  opacity="0.94"
                />
                <line x1="10" y1="17" x2="32" y2="17" stroke="#38bdf8" strokeWidth="2.2" />
                <text x="40" y="20" fill="#cbd5e1" fontSize="9.5">
                  Soczewka torusa (zgodna z każdym słupem)
                </text>
                <line
                  x1="10"
                  y1="34"
                  x2="32"
                  y2="34"
                  stroke="#fb7185"
                  strokeWidth="1.7"
                  strokeDasharray="4 3"
                />
                <text x="40" y="37" fill="#fda4af" fontSize="9.5">
                  Proste kreski (rozjazd + brak nocy)
                </text>
                <line
                  x1="10"
                  y1="50"
                  x2="32"
                  y2="50"
                  stroke="#22d3ee"
                  strokeWidth="1.8"
                  strokeDasharray="5 3"
                />
                <text x="40" y="53" fill="#67e8f9" fontSize="9.5">
                  Promień styczny 0° — odcięcie nocy
                </text>
              </g>
            </svg>
          </div>
        </div>

        {/* PRAWA KOLUMNA: POWIĘKSZONY KĄTOMIERZ WYBRANEGO SŁUPA + LISTA 8 SŁUPÓW */}
        <div className="space-y-3.5">
          <div className="bg-[#090d16] border border-slate-800 rounded-lg p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-400">
                  Powiększenie gnomonu 1,00 m · Wybrane miejsce z lewego panelu
                </div>
                <h3 className="text-sm font-semibold text-slate-100 mt-0.5">
                  {selectedPillar.label} ({selectedPillar.shortLabel})
                </h3>
              </div>
              <span
                className={`text-xs font-mono font-semibold shrink-0 ${
                  selectedPillar.liveInDaylight ? 'text-amber-300' : 'text-indigo-300'
                }`}
              >
                {selectedPillar.liveInDaylight ? '● DZIEŃ' : '● NOC'}
              </span>
            </div>

            {/* Kątomierz wybranego słupa w skali geometrycznej */}
            <div className="bg-[#05070a] border border-slate-800 rounded p-2">
              <svg
                viewBox={`0 0 ${PRO_W} ${PRO_H}`}
                className="w-full h-auto block select-none"
                role="img"
                aria-label="Powiększony trójkąt cienia dla wybranego słupa o wysokości 1 metra"
              >
                <line
                  x1="12"
                  y1={PRO_GY}
                  x2={PRO_W - 12}
                  y2={PRO_GY}
                  stroke="#475569"
                  strokeWidth="2"
                />
                {/* Pionowy słup 1,00 m */}
                <line
                  x1={PRO_PX}
                  y1={PRO_GY}
                  x2={PRO_PX}
                  y2={PRO_GY - PRO_PILLAR_H}
                  stroke="#f8fafc"
                  strokeWidth="3.2"
                />
                <circle cx={PRO_PX} cy={PRO_GY - PRO_PILLAR_H} r="3.5" fill="#fbbf24" />
                <text
                  x={PRO_PX - shDir * 10}
                  y={PRO_GY - PRO_PILLAR_H * 0.5}
                  textAnchor={shDir > 0 ? 'end' : 'start'}
                  fill="#94a3b8"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  1,00 m
                </text>

                {/* Kreska prostoliniowa i jej cień */}
                {(opticalMode === 'straight' || opticalMode === 'both') && (
                  <g>
                    <line
                      x1={PRO_PX - shDir * Math.cos(straightAltRad) * 68}
                      y1={PRO_GY - PRO_PILLAR_H - Math.sin(straightAltRad) * 68}
                      x2={PRO_PX + shDir * straightShPx}
                      y2={PRO_GY}
                      stroke="#fb7185"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                    />
                    <line
                      x1={PRO_PX}
                      y1={PRO_GY + 5}
                      x2={PRO_PX + shDir * straightShPx}
                      y2={PRO_GY + 5}
                      stroke="#fb7185"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </g>
                )}

                {/* Promień z soczewki torusa i rzeczywisty cień */}
                {(opticalMode === 'torus' || opticalMode === 'both') &&
                  (selectedPillar.inDaylight ? (
                    <g>
                      <line
                        x1={PRO_PX - shDir * Math.cos(torusAltRad) * 74}
                        y1={PRO_GY - PRO_PILLAR_H - Math.sin(torusAltRad) * 74}
                        x2={PRO_PX + shDir * torusShPx}
                        y2={PRO_GY}
                        stroke="#38bdf8"
                        strokeWidth="1.8"
                      />
                      <line
                        x1={PRO_PX}
                        y1={PRO_GY}
                        x2={PRO_PX + shDir * torusShPx}
                        y2={PRO_GY}
                        stroke="#fbbf24"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />
                    </g>
                  ) : (
                    <text
                      x={PRO_W / 2}
                      y={34}
                      textAnchor="middle"
                      fill="#67e8f9"
                      fontSize="9.5"
                      fontFamily="monospace"
                    >
                      Łuk torusa przelatuje ponad słupem (brak cienia)
                    </text>
                  ))}

                <text x="14" y={PRO_H - 7} fill="#64748b" fontSize="8.5" fontFamily="monospace">
                  ← ku Północy
                </text>
                <text
                  x={PRO_W - 14}
                  y={PRO_H - 7}
                  textAnchor="end"
                  fill="#64748b"
                  fontSize="8.5"
                  fontFamily="monospace"
                >
                  ku Antarktydzie →
                </text>
              </svg>
            </div>

            {/* Bieżący kąt dla wybranej godziny i miejsca z lewego panelu */}
            <div className="bg-[#05070a] border border-cyan-500/35 rounded p-2.5 flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase font-mono text-cyan-300">
                  Kąt w wybranej godzinie ({cityName})
                </div>
                <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                  Promień na dysku: r = {formatPolishNum(selectedPillar.diskR, 2)} jedn.
                </div>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-base font-bold text-amber-300">
                  {selectedPillar.liveInDaylight
                    ? formatPolishDeg(selectedPillar.liveAltDeg, 1)
                    : `Noc (${formatPolishDeg(selectedPillar.liveAltDeg, 1)})`}
                </div>
                <div className="text-[11px] text-slate-400">
                  {selectedPillar.liveShadowM !== null
                    ? `Cień 1m: ${formatPolishNum(selectedPillar.liveShadowM, 2)} m`
                    : 'Brak cienia'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="bg-[#05070a] border border-slate-800 rounded p-2.5">
                <div className="text-[10px] uppercase font-mono text-cyan-400">
                  Soczewka torusa (12:00)
                </div>
                <div className="text-lg font-mono font-semibold tabular-nums text-slate-100 mt-0.5">
                  {selectedPillar.inDaylight
                    ? formatPolishDeg(selectedPillar.torusAltDeg, 1)
                    : 'Noc (<0°)'}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-400">
                  {selectedPillar.torusShadowM !== null
                    ? `Cień: ${formatPolishNum(selectedPillar.torusShadowM, 2)} m`
                    : 'Brak cienia'}
                </div>
              </div>

              <div className="bg-[#05070a] border border-slate-800 rounded p-2.5">
                <div className="text-[10px] uppercase font-mono text-rose-400">
                  Proste kreski (6 337 km)
                </div>
                <div className="text-lg font-mono font-semibold tabular-nums text-rose-300 mt-0.5">
                  {formatPolishDeg(selectedPillar.straightAltDeg, 1)}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-400">
                  Cień: {formatPolishNum(selectedPillar.straightShadowM, 2)} m
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onJumpTo3D}
                className="w-full px-3 py-1.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-200 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
                Pokaż to miejsce na Dysku 3D
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Lista wszystkich 8 słupów z rozjazdem kątowym */}
          <div className="bg-[#090d16] border border-slate-800 rounded-lg overflow-hidden">
            <div className="px-3 py-2 border-b border-slate-800 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-400">
              <span>8 stacji południka (kliknij, aby ustawić)</span>
              <span>Pomiar / Proste (błąd)</span>
            </div>
            <div className="divide-y divide-slate-800/70">
              {data.pillars.map((p) => {
                const active = Math.abs(p.latDeg - lat) < 0.25;
                const errAbs = Math.abs(p.straightErrorDeg);
                return (
                  <button
                    key={p.id}
                    onClick={() => onSelectLocation(p.latDeg, lon, p.label)}
                    className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      active ? 'bg-amber-500/12' : 'hover:bg-slate-900/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-medium truncate ${
                          active ? 'text-amber-200' : 'text-slate-200'
                        }`}
                      >
                        {p.label}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500">{p.shortLabel}</div>
                    </div>
                    <div className="text-right font-mono tabular-nums text-[11px] shrink-0">
                      <span className={p.inDaylight ? 'text-cyan-300' : 'text-indigo-400'}>
                        {p.inDaylight ? formatPolishDeg(p.torusAltDeg, 1) : 'NOC'}
                      </span>
                      <span className="text-slate-600 mx-1">/</span>
                      <span className="text-rose-400">{formatPolishDeg(p.straightAltDeg, 1)}</span>
                      <span
                        className={`ml-1.5 text-[10px] ${
                          errAbs < 1.2 ? 'text-emerald-400' : 'text-rose-400/80'
                        }`}
                      >
                        ({p.straightErrorDeg >= 0 ? '+' : ''}
                        {formatPolishDeg(p.straightErrorDeg, 1)})
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Zwięzłe podsumowanie mechaniki soczewki torusa */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-[#090d16] border border-slate-800 rounded-lg p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 mb-1">
            <Sun className="w-3.5 h-3.5" />
            Pułapka dwóch słupów Eratostenesa
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Dla samej pary Asuan – Aleksandria sztywna wysokość 6 337 km daje niemal zerowy błąd przy
            prostych kreskach. Wystarczy jednak dostawić kolejne słupy w Polsce, Norwegii i
            Australii, by zobaczyć, że model prostych kresek w pustce rozjeżdża się na całej tarczy
            i nie daje strefy nocy.
          </p>
        </div>

        <div className="bg-[#090d16] border border-slate-800 rounded-lg p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300 mb-1">
            <Eye className="w-3.5 h-3.5" />
            Soczewka gałki ocznej i ogniwa ferromagnetycznego
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Wewnątrz dwóch stycznych kół turkusowego torusa (4,25 × 4,25) oraz gęstszej przy gruncie
            ozonosfery światło biegnie po gładkich łukach polowych, tak jak włókna świetlne w
            ogniwie ferromagnetycznym. Kąt padania obniża się z odległością dokładnie według pomiaru.
          </p>
        </div>

        <div className="bg-[#090d16] border border-slate-800 rounded-lg p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-teal-300 mb-1">
            <Layers className="w-3.5 h-3.5" />
            Dzień polarny w Arktyce i pełna noc niżej
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            W pełnym przekroju torusa widać naraz obie strony osi: w czerwcu promień przechodzi nad
            gardzielą Oka Północy na stronę 00:00 do Norwegii (70° Pn.), po czym na granicy 66,6° Pn.
            kładzie się płasko i odrywa w górę, zostawiając Polskę i Równik w pełnej nocy.
          </p>
        </div>
      </div>
    </div>
  );
};
