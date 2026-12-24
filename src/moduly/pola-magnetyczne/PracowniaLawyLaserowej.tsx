import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  FerroMagnet,
  FerroMagnetShape,
  MagnetOrientationMode,
  FerroOpticsConfig,
  FERRO_EXPERIMENT_PRESETS,
  FERROCELL_RADIUS_MM,
  computeFerroFieldGrid,
  createStandardFerroMagnet,
  getMagnetFootprintHalfExtents,
} from './fizykaSoczewki';
import {
  LaserBenchConfig,
  LASER_COLOR_SPECS,
  LASER_QUICK_SCENARIOS,
  ReferenceStructureKind,
  FiberSampleSubkind,
  SOAP_FOAM_SEGMENTS,
  computeScreenBeamGeometry,
  traceConicFiberArcOnScreen,
  computeFerrocellLaserSpotAnalysis,
  renderFerrocellLaserScreenBuffer,
  sampleBacklitHorocycleIntensity,
  findHitSoapChannels,
  findBlockingOpaqueMagnet3D,
  isLaserBeamClearOfMagnets,
  findBestUnblockedLaserProbeForMagnets,
  LaserConicSamplePoint,
  LaserCellSpotAnalysis,
  LaserColorSpec,
} from './fizykaLawyLaserowej';
import { FerrocellCanvas } from './PlotnoSoczewki';
import {
  Trash2,
  RotateCcw,
  FlipHorizontal,
  Magnet,
  Crosshair,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  STORAGE_KEYS,
  loadPersistedState,
  savePersistedState,
} from './zapisStanuWarsztatu';
import type { ZlecenieEksperymentuMagnetycznego } from '../../narzedzia/nawigacjaWarsztatu';

type BenchMainMode = 'ferrocell_bench' | 'reference_structures';
type CompactDiscMedium = 'cd_tracks' | 'magnetic_fluid';

const SHAPES: Array<{ id: FerroMagnetShape; label: string }> = [
  { id: 'cylinder', label: 'Walec' },
  { id: 'ring', label: 'Pierścień' },
  { id: 'cuboid', label: 'Sztabka' },
  { id: 'cube', label: 'Sześcian' },
  { id: 'horseshoe', label: 'Podkowa U' },
  { id: 'sphere', label: 'Kulka' },
];

function ShapeSvgIcon({ shape }: { shape: FerroMagnetShape }) {
  if (shape === 'cylinder') {
    return (
      <svg viewBox="0 0 28 24" className="w-5 h-4.5" fill="none" aria-hidden="true">
        <circle
          cx="14"
          cy="12"
          r="7.2"
          fill="#EF4444"
          fillOpacity="0.35"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <circle cx="14" cy="12" r="1.7" fill="currentColor" />
      </svg>
    );
  }
  if (shape === 'ring') {
    return (
      <svg viewBox="0 0 28 24" className="w-5 h-4.5" fill="none" aria-hidden="true">
        <circle cx="14" cy="12" r="7.8" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="14" cy="12" r="3.8" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    );
  }
  if (shape === 'cuboid') {
    return (
      <svg viewBox="0 0 28 24" className="w-5 h-4.5" fill="none" aria-hidden="true">
        <rect x="3.5" y="7" width="10.5" height="10" fill="#2563EB" fillOpacity="0.65" />
        <rect x="14" y="7" width="10.5" height="10" fill="#EF4444" fillOpacity="0.65" />
        <rect
          x="3.5"
          y="7"
          width="21"
          height="10"
          rx="1.5"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
    );
  }
  if (shape === 'cube') {
    return (
      <svg viewBox="0 0 28 24" className="w-5 h-4.5" fill="none" aria-hidden="true">
        <rect x="7" y="5" width="7" height="14" fill="#2563EB" fillOpacity="0.65" />
        <rect x="14" y="5" width="7" height="14" fill="#EF4444" fillOpacity="0.65" />
        <rect
          x="7"
          y="5"
          width="14"
          height="14"
          rx="1.4"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
    );
  }
  if (shape === 'sphere') {
    return (
      <svg viewBox="0 0 28 24" className="w-5 h-4.5" fill="none" aria-hidden="true">
        <path d="M14 4.5 A7.5 7.5 0 0 0 14 19.5 A3.2 7.5 0 0 1 14 4.5 Z" fill="#2563EB" fillOpacity="0.72" />
        <path d="M14 4.5 A7.5 7.5 0 0 1 14 19.5 A3.2 7.5 0 0 0 14 4.5 Z" fill="#EF4444" fillOpacity="0.72" />
        <circle cx="14" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="11.3" cy="9.2" r="1.4" fill="#FFFFFF" fillOpacity="0.55" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 24" className="w-5 h-4.5" fill="none" aria-hidden="true">
      <path
        d="M7.5 5.5 V13.5 A6.5 6.5 0 0 0 20.5 13.5 V5.5"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="butt"
      />
      <rect x="5.9" y="4.5" width="3.2" height="3.8" fill="#3B82F6" />
      <rect x="18.9" y="4.5" width="3.2" height="3.8" fill="#EF4444" />
    </svg>
  );
}

function wavelengthToRgbCss(nm: number, alpha = 1): string {
  let r = 0;
  let g = 0;
  let b = 0;
  if (nm >= 380 && nm < 440) {
    r = -(nm - 440) / 60;
    b = 1;
  } else if (nm >= 440 && nm < 490) {
    g = (nm - 440) / 50;
    b = 1;
  } else if (nm >= 490 && nm < 510) {
    g = 1;
    b = -(nm - 510) / 20;
  } else if (nm >= 510 && nm < 580) {
    r = (nm - 510) / 70;
    g = 1;
  } else if (nm >= 580 && nm < 645) {
    r = 1;
    g = -(nm - 645) / 65;
  } else if (nm >= 645 && nm <= 750) {
    r = 1;
  }
  return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${alpha})`;
}

function drawGlowingConicPoints(
  ctx: CanvasRenderingContext2D,
  points: LaserConicSamplePoint[],
  mmToPx: number,
  centerPxX: number,
  centerPxY: number,
  rgb: [number, number, number],
  widthScale = 1.0
) {
  if (points.length === 0) return;

  const [cr, cg, cb] = [
    Math.round(rgb[0] * 255),
    Math.round(rgb[1] * 255),
    Math.round(rgb[2] * 255),
  ];

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const x1 = centerPxX + p.uMm * mmToPx;
    const y1 = centerPxY + p.vScreenMm * mmToPx;
    const val = p.intensity;
    if (val <= 0.01) continue;

    const next = i + 1 < points.length ? points[i + 1] : null;
    const canConnect =
      next &&
      Math.abs(next.conePhiRad - p.conePhiRad) < 0.14 &&
      Math.hypot(next.uMm - p.uMm, next.vScreenMm - p.vScreenMm) < 34;

    if (canConnect && next) {
      const x2 = centerPxX + next.uMm * mmToPx;
      const y2 = centerPxY + next.vScreenMm * mmToPx;
      const midI = 0.5 * (val + next.intensity);

      ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${(midI * 0.24).toFixed(3)})`;
      ctx.lineWidth = 11 * widthScale;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${(midI * 0.72).toFixed(3)})`;
      ctx.lineWidth = 4.0 * widthScale;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${(midI * 0.42).toFixed(3)})`;
      ctx.lineWidth = 1.35 * widthScale;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    } else {
      ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${(val * 0.45).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x1, y1, 5.0 * widthScale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawDirectLaserSpot(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  rgb: [number, number, number],
  intensity: number
) {
  const [cr, cg, cb] = [
    Math.round(rgb[0] * 255),
    Math.round(rgb[1] * 255),
    Math.round(rgb[2] * 255),
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const outerR = 17 + 13 * intensity;
  const halo = ctx.createRadialGradient(px, py, 0.5, px, py, outerR);
  halo.addColorStop(
    0,
    `rgba(255, 255, 255, ${Math.min(1, 0.76 + 0.32 * intensity).toFixed(3)})`
  );
  halo.addColorStop(
    0.25,
    `rgba(${cr}, ${cg}, ${cb}, ${Math.min(0.95, 0.55 + 0.4 * intensity).toFixed(3)})`
  );
  halo.addColorStop(0.64, `rgba(${cr}, ${cg}, ${cb}, ${(0.18 * intensity).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(px, py, outerR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(px, py, 3.0 + 1.7 * intensity, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Rysuje dolny przestrzenny schemat ławy optycznej (Wskaźnik laserowy -> Soczewka -> Stożek 3D -> Ekran)
 * oraz okular mikroskopu pokazujący rzeczywiste ułożenie mikroigieł w prześwietlanym punkcie cieczy.
 */
function renderSpatialBenchSchematic(params: {
  canvas: HTMLCanvasElement;
  benchConfig: LaserBenchConfig;
  spotAnalysis: LaserCellSpotAnalysis;
  laserColor: LaserColorSpec;
  magnets: FerroMagnet[];
  onGlass: boolean;
}) {
  const { canvas, benchConfig, spotAnalysis, laserColor, magnets, onGlass } = params;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Tło ławy laboratoryjnej
  ctx.fillStyle = '#040914';
  ctx.fillRect(0, 0, w, h);

  const splitX = Math.round(w * 0.72);

  // Pionowa kreska oddzielająca schemat 3D ławy od okularu mikroskopu
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(splitX, 12);
  ctx.lineTo(splitX, h - 12);
  ctx.stroke();

  // === LEWA STREFIA (72%): PRZESTRZENNY WIDOK 3D ŁAWY OPTYCZNEJ ===
  // Rzut ukośny (izometryczno-perspektywiczny): oś Z biegnie od lewej do prawej,
  // oś X_bench w głąb pod skosem, oś Y_up pionowo w górę.
  const zCellPx = 225;
  const benchCenterY = h * 0.54;
  const dScrMm = benchConfig.screenDistanceMm;
  // Skala osi Z na schemacie: 65..250 mm -> 145..355 px za soczewką
  const zScale = 1.15;
  const zScreenPx = zCellPx + 72 + dScrMm * zScale;

  const project3D = (xMm: number, yUpMm: number, zMm: number): [number, number] => {
    const zPx =
      zMm >= 0
        ? zCellPx + (zMm / Math.max(1, dScrMm)) * (zScreenPx - zCellPx)
        : zCellPx + zMm * 1.15;
    // Skos perspektywiczny dla osi poziomej X płytki i ekranu
    const px = zPx + xMm * 0.34;
    const py = benchCenterY - yUpMm * 0.42 + xMm * 0.14;
    return [px, py];
  };

  // Szyna ławy optycznej u dołu
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(28, h - 22);
  ctx.lineTo(splitX - 24, h - 22);
  ctx.stroke();

  // Podziałka odległości między soczewką a ekranem
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(zCellPx, h - 27);
  ctx.lineTo(zCellPx, h - 17);
  ctx.moveTo(zScreenPx, h - 27);
  ctx.lineTo(zScreenPx, h - 17);
  ctx.stroke();

  ctx.fillStyle = 'rgba(148, 163, 184, 0.78)';
  ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Odległość ekranu: ${dScrMm} mm`, 0.5 * (zCellPx + zScreenPx), h - 8);

  // 1. Płytka szklana Soczewki Ferrocell w Z = 0 (ukośny równoległobok)
  const plateHalf = 86;
  const cTL = project3D(-plateHalf, plateHalf, 0);
  const cTR = project3D(plateHalf, plateHalf, 0);
  const cBR = project3D(plateHalf, -plateHalf, 0);
  const cBL = project3D(-plateHalf, -plateHalf, 0);

  ctx.save();
  ctx.fillStyle = 'rgba(30, 58, 95, 0.22)';
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cTL[0], cTL[1]);
  ctx.lineTo(cTR[0], cTR[1]);
  ctx.lineTo(cBR[0], cBR[1]);
  ctx.lineTo(cBL[0], cBL[1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pomocnicza funkcja rysująca wielokąt 3D w rzucie ławy
  const drawQuad3D = (
    pts3: Array<[number, number, number]>,
    fill: string,
    stroke: string,
    lineW = 1.1
  ) => {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineW;
    ctx.beginPath();
    for (let i = 0; i < pts3.length; i++) {
      const [px, py] = project3D(pts3[i][0], pts3[i][1], pts3[i][2]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  // 1B. Rzeczywiste bryły magnesów na ławie (w ich prawdziwym położeniu 3D względem wiązki lasera!)
  const { p0, uIn, spotXMm, spotYUpMm } = spotAnalysis.beamGeometry;
  const zGapBase = onGlass ? 0.8 : 5.0;
  let frontBlockZMm = -16;

  for (let mIdx = 0; mIdx < magnets.length; mIdx++) {
    const m = magnets[mIdx];
    const mx = Math.max(-78, Math.min(78, m.x));
    const myUp = Math.max(-78, Math.min(78, -m.y));
    const ext = getMagnetFootprintHalfExtents(m);

    if (m.shape === 'ring' && m.orientation !== 'sideways') {
      // Magnes pierścieniowy w przekroju 3D: widać górną i dolną ściankę metalu oraz PUSTY OTWÓR w środku!
      const rOut = Math.min(62, Math.max(6, m.sizeMm));
      const rIn = rOut * Math.max(0.2, Math.min(0.82, m.innerRatio || 0.5));
      const lenZ = Math.min(24, Math.max(6, m.thicknessMm * 1.1));
      const zBack = -zGapBase;
      const zFront = zBack - lenZ;
      if (spotAnalysis.blockingMagnetId === m.id) {
        frontBlockZMm = zFront;
      }

      // Obrys kołowy zewnętrzny i przerywany obrys otworu przelotowego na czole pierścienia
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let k = 0; k <= 40; k++) {
        const a = (k / 40) * Math.PI * 2;
        const [px, py] = project3D(
          mx + rOut * Math.cos(a),
          myUp + rOut * Math.sin(a),
          zBack
        );
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
      ctx.setLineDash([3, 2.5]);
      ctx.beginPath();
      for (let k = 0; k <= 36; k++) {
        const a = (k / 36) * Math.PI * 2;
        const [px, py] = project3D(
          mx + rIn * Math.cos(a),
          myUp + rIn * Math.sin(a),
          zBack
        );
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Górny i dolny przekrój ścianki pierścienia (pomiędzy nimi otwarty kanał powietrzny dla lasera!)
      const zMid = 0.5 * (zFront + zBack);
      for (const sgn of [1, -1]) {
        const yInner = myUp + sgn * rIn;
        const yOuter = myUp + sgn * rOut;
        drawQuad3D(
          [
            [mx, yInner, zFront],
            [mx, yInner, zMid],
            [mx, yOuter, zMid],
            [mx, yOuter, zFront],
          ],
          'rgba(59, 130, 246, 0.34)',
          'rgba(147, 197, 253, 0.72)'
        );
        drawQuad3D(
          [
            [mx, yInner, zMid],
            [mx, yInner, zBack],
            [mx, yOuter, zBack],
            [mx, yOuter, zMid],
          ],
          'rgba(239, 68, 68, 0.34)',
          'rgba(252, 165, 165, 0.72)'
        );
      }
      ctx.restore();
    } else {
      // Lita bryła magnesu (walec, sztabka, sześcian, podkowa) rysowana w jej prawdziwym położeniu (np. obok / poniżej wiązki!)
      const halfY = Math.min(44, Math.max(6, ext.halfY));
      const halfX = Math.min(44, Math.max(6, ext.halfX));
      const lenZ = Math.min(22, Math.max(8, m.thicknessMm * 1.1));
      const zBack = -zGapBase;
      const zFront = zBack - lenZ;
      const zMid = 0.5 * (zFront + zBack);
      if (spotAnalysis.blockingMagnetId === m.id) {
        frontBlockZMm = zFront;
      }

      ctx.save();
      drawQuad3D(
        [
          [mx - halfX * 0.3, myUp - halfY, zFront],
          [mx - halfX * 0.3, myUp - halfY, zMid],
          [mx + halfX * 0.3, myUp + halfY, zMid],
          [mx + halfX * 0.3, myUp + halfY, zFront],
        ],
        'rgba(59, 130, 246, 0.36)',
        'rgba(147, 197, 253, 0.72)'
      );
      drawQuad3D(
        [
          [mx - halfX * 0.3, myUp - halfY, zMid],
          [mx - halfX * 0.3, myUp - halfY, zBack],
          [mx + halfX * 0.3, myUp + halfY, zBack],
          [mx + halfX * 0.3, myUp + halfY, zMid],
        ],
        'rgba(239, 68, 68, 0.36)',
        'rgba(252, 165, 165, 0.72)'
      );

      // Jeśli pełny magnes stoi obok plamki lasera (jak na Ryc. 4a), pokaż łuk pola magnetycznego sięgający w prześwietlane szkło
      const distToBeam = Math.hypot(p0[0] - mx, p0[1] - myUp);
      if (!spotAnalysis.isBlockedByMagnet && distToBeam > 4) {
        const mAnchor = project3D(mx, myUp, zBack);
        const bTarget = project3D(
          Math.max(-68, Math.min(68, p0[0])),
          Math.max(-68, Math.min(68, p0[1])),
          0
        );
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.38)';
        ctx.lineWidth = 1.15;
        ctx.setLineDash([3, 3]);
        for (const curveLift of [-14, 14]) {
          ctx.beginPath();
          ctx.moveTo(mAnchor[0], mAnchor[1]);
          ctx.quadraticCurveTo(
            0.5 * (mAnchor[0] + bTarget[0]) + 10,
            0.5 * (mAnchor[1] + bTarget[1]) + curveLift,
            bTarget[0],
            bTarget[1]
          );
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Soczewka', zCellPx, 17);

  // 2. Płaski ekran rzutowy z tyłu w Z = D_scr
  const scrHalf = 112;
  const sTL = project3D(-scrHalf, scrHalf, dScrMm);
  const sTR = project3D(scrHalf, scrHalf, dScrMm);
  const sBR = project3D(scrHalf, -scrHalf, dScrMm);
  const sBL = project3D(-scrHalf, -scrHalf, dScrMm);

  ctx.save();
  ctx.fillStyle = 'rgba(10, 18, 34, 0.88)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.48)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(sTL[0], sTL[1]);
  ctx.lineTo(sTR[0], sTR[1]);
  ctx.lineTo(sBR[0], sBR[1]);
  ctx.lineTo(sBL[0], sBL[1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = 'rgba(203, 213, 225, 0.85)';
  ctx.fillText('Ekran z tyłu', zScreenPx, 17);

  // 3. Wskaźnik laserowy i padająca wiązka (Z < 0 -> Z = 0, chyba że zatrzymana na czole metalowego magnesu!)
  const clampedP0X = Math.max(-68, Math.min(68, p0[0]));
  const clampedP0Y = Math.max(-68, Math.min(68, p0[1]));
  const hitPx = project3D(clampedP0X, clampedP0Y, 0);
  const uzSafe = Math.max(0.2, uIn[2]);
  const blockX = clampedP0X + (uIn[0] / uzSafe) * frontBlockZMm;
  const blockY = clampedP0Y + (uIn[1] / uzSafe) * frontBlockZMm;
  const blockedStopPx = project3D(blockX, blockY, frontBlockZMm);

  const sourceDistMm = 115;
  const srcX = p0[0] - (uIn[0] / uzSafe) * sourceDistMm;
  const srcY = p0[1] - (uIn[1] / uzSafe) * sourceDistMm;
  const laserTipPx = project3D(
    Math.max(-85, Math.min(85, srcX)),
    Math.max(-85, Math.min(85, srcY)),
    -105
  );

  // Obudowa wskaźnika laserowego
  const beamEndForBody = spotAnalysis.isBlockedByMagnet ? blockedStopPx : hitPx;
  const beamDx = beamEndForBody[0] - laserTipPx[0];
  const beamDy = beamEndForBody[1] - laserTipPx[1];
  const beamAng = Math.atan2(beamDy, beamDx);
  ctx.save();
  ctx.translate(laserTipPx[0], laserTipPx[1]);
  ctx.rotate(beamAng);
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-52, -5.5, 50, 11, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = laserColor.hex;
  ctx.fillRect(-4, -3, 4, 6);
  ctx.restore();

  ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
  ctx.textAlign = 'left';
  ctx.fillText('Laser', 22, 17);

  const [cr, cg, cb] = laserColor.rgb.map((v) => Math.round(v * 255));

  // Padający promień lasera (kończy się na metalu magnesu, jeśli wiązka została zasłonięta!)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, 0.34)`;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(laserTipPx[0], laserTipPx[1]);
  ctx.lineTo(beamEndForBody[0], beamEndForBody[1]);
  ctx.stroke();

  ctx.strokeStyle = laserColor.coreHex;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(laserTipPx[0], laserTipPx[1]);
  ctx.lineTo(beamEndForBody[0], beamEndForBody[1]);
  ctx.stroke();
  ctx.restore();

  if (spotAnalysis.isBlockedByMagnet) {
    // Rozproszony odblask zatrzymanej plamki na metalowej ściance magnesu + brak światła za soczewką
    ctx.save();
    const gBlock = ctx.createRadialGradient(
      blockedStopPx[0],
      blockedStopPx[1],
      0.5,
      blockedStopPx[0],
      blockedStopPx[1],
      9
    );
    gBlock.addColorStop(0, '#FEF08A');
    gBlock.addColorStop(0.45, '#F59E0B');
    gBlock.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gBlock;
    ctx.beginPath();
    ctx.arc(blockedStopPx[0], blockedStopPx[1], 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FCD34D';
    ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      'Promień zatrzymany na metalu magnesu — cień na ekranie',
      0.5 * (zCellPx + zScreenPx),
      benchCenterY
    );
    ctx.restore();
  } else {
    // 4. Przestrzenny stożek ugiętego światła między soczewką a tylnym ekranem
    const clampScr = (v: number) => Math.max(-scrHalf + 6, Math.min(scrHalf - 6, v));
    const directSpotPx = project3D(clampScr(spotXMm), clampScr(spotYUpMm), dScrMm);

    if (spotAnalysis.chainAlignment > 0.06) {
      // Oś mikroigieł przedłużona przerywaną linią w przestrzeń za szkłem
      const [ntx, nty, ntz] = spotAnalysis.needleUnit3D;
      const axisLenMm = Math.min(95, dScrMm * 0.72);
      const axisEndPx = project3D(
        p0[0] + ntx * axisLenMm,
        p0[1] + nty * axisLenMm,
        ntz * axisLenMm
      );

      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(hitPx[0], hitPx[1]);
      ctx.lineTo(axisEndPx[0], axisEndPx[1]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      if (spotAnalysis.primaryArc.length > 4) {
        // Wachlarz promieni tworzących pobocznicę stożka Kellera w 3D
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const step = Math.max(1, Math.floor(spotAnalysis.primaryArc.length / 26));
        for (let i = 0; i < spotAnalysis.primaryArc.length; i += step) {
          const pt = spotAnalysis.primaryArc[i];
          if (Math.abs(pt.uMm) > scrHalf || Math.abs(pt.vScreenMm) > scrHalf) continue;
          const targetPx = project3D(pt.uMm, -pt.vScreenMm, dScrMm);
          ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${(0.09 + 0.16 * pt.intensity).toFixed(3)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(hitPx[0], hitPx[1]);
          ctx.lineTo(targetPx[0], targetPx[1]);
          ctx.stroke();
        }

        // Ślad figury stożkowej bezpośrednio na ukośnym ekranie 3D
        ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, 0.85)`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        let penDown = false;
        for (let i = 0; i < spotAnalysis.primaryArc.length; i += 2) {
          const pt = spotAnalysis.primaryArc[i];
          if (Math.abs(pt.uMm) > scrHalf - 3 || Math.abs(pt.vScreenMm) > scrHalf - 3) {
            penDown = false;
            continue;
          }
          const sp = project3D(pt.uMm, -pt.vScreenMm, dScrMm);
          const prev = i >= 2 ? spotAnalysis.primaryArc[i - 2] : null;
          if (
            !penDown ||
            !prev ||
            Math.hypot(pt.uMm - prev.uMm, pt.vScreenMm - prev.vScreenMm) > 35
          ) {
            ctx.moveTo(sp[0], sp[1]);
            penDown = true;
          } else {
            ctx.lineTo(sp[0], sp[1]);
          }
        }
        ctx.stroke();
        ctx.restore();
      } else if (spotAnalysis.axialRingRadiiMm.length > 0) {
        // Stożek halo Airy'ego przy kącie 0°
        const rHalo = Math.min(scrHalf * 0.7, spotAnalysis.axialRingRadiiMm[0].radiusMm);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const hp = project3D(
            clampScr(spotXMm + rHalo * Math.cos(a)),
            clampScr(spotYUpMm + rHalo * Math.sin(a)),
            dScrMm
          );
          ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, 0.14)`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(hitPx[0], hitPx[1]);
          ctx.lineTo(hp[0], hp[1]);
          ctx.stroke();
        }
        ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, 0.72)`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let k = 0; k <= 40; k++) {
          const a = (k / 40) * Math.PI * 2;
          const hp = project3D(
            clampScr(spotXMm + rHalo * Math.cos(a)),
            clampScr(spotYUpMm + rHalo * Math.sin(a)),
            dScrMm
          );
          if (k === 0) ctx.moveTo(hp[0], hp[1]);
          else ctx.lineTo(hp[0], hp[1]);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // Promień bezpośredni przechodzący na wprost od soczewki do kropki na ekranie
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, 0.48)`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(hitPx[0], hitPx[1]);
    ctx.lineTo(directSpotPx[0], directSpotPx[1]);
    ctx.stroke();

    // Jasna plamka na szkle oraz na tylnym ekranie 3D
    for (const pt of [hitPx, directSpotPx]) {
      const g = ctx.createRadialGradient(pt[0], pt[1], 0.5, pt[0], pt[1], 8);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.4, laserColor.hex);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // === PRAWA STREFA (28%): OKULAR MIKROSKOPU W PUNKCIE WIĄZKI (jak Ryc. 4g-i oraz 6h-k artykułu) ===
  const microZoneCenter = splitX + (w - splitX) * 0.5;
  const microCenterX = splitX + 64;
  const microCenterY = h * 0.53;
  const microR = 46;

  ctx.fillStyle = 'rgba(203, 213, 225, 0.88)';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Mikroigły w plamce lasera', microZoneCenter, 17);

  // Ciepłe bursztynowo-oliwkowe tło cienkiej warstwy oleju z magnetytem pod mikroskopem
  ctx.save();
  ctx.beginPath();
  ctx.arc(microCenterX, microCenterY, microR, 0, Math.PI * 2);
  ctx.clip();

  const oilGrad = ctx.createRadialGradient(
    microCenterX - 8,
    microCenterY - 8,
    4,
    microCenterX,
    microCenterY,
    microR
  );
  oilGrad.addColorStop(0, '#B98948');
  oilGrad.addColorStop(1, '#7C5726');
  ctx.fillStyle = oilGrad;
  ctx.fillRect(microCenterX - microR, microCenterY - microR, microR * 2, microR * 2);

  const align = spotAnalysis.chainAlignment;
  const [tx, ty, tz] = spotAnalysis.needleUnit3D;
  const inPlaneLen = Math.hypot(tx, ty);
  const needleScreenRad = Math.atan2(-ty, tx);

  if (align < 0.06) {
    // Ruchy Browna bez pola: drobny bezładny pył nanocząstek (Ryc. 4g)
    ctx.fillStyle = 'rgba(42, 24, 8, 0.45)';
    for (let k = 0; k < 55; k++) {
      const rx = ((k * 37) % 76) - 38;
      const ry = ((k * 53) % 76) - 38;
      ctx.beginPath();
      ctx.arc(microCenterX + rx, microCenterY + ry, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Uformowane kolumny-mikroigły:
    // gdy stoją wzdłuż wiązki (tz -> 1, psi -> 0°), widać okrągłe przekroje czubków kolumn (Ryc. 6h i 7a);
    // gdy kładą się w płaszczyźnie szkła (inPlaneLen -> 1, psi -> 90°), widać długie równoległe igły (Ryc. 4i)
    const spacingPx = Math.max(5.5, 13.5 - 7.0 * align);
    const halfNeedleLen = 1.6 + 17.5 * inPlaneLen * (0.45 + 0.55 * align);

    ctx.save();
    ctx.translate(microCenterX, microCenterY);
    ctx.rotate(needleScreenRad);
    ctx.strokeStyle = 'rgba(32, 16, 4, 0.82)';
    ctx.fillStyle = 'rgba(32, 16, 4, 0.82)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.0;

    let idx = 0;
    for (let y = -microR; y <= microR; y += spacingPx) {
      for (let x = -microR; x <= microR; x += 26) {
        idx++;
        const jx = ((idx * 19) % 13) - 6.5;
        const jy = ((idx * 29) % 7) - 3.5;
        const cxN = x + jx;
        const cyN = y + jy * 0.45;
        if (inPlaneLen < 0.14) {
          ctx.beginPath();
          ctx.arc(cxN * 0.55, cyN, 1.85, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(cxN - halfNeedleLen, cyN);
          ctx.lineTo(cxN + halfNeedleLen, cyN);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  // Delikatna poświata przechodzącej plamki lasera w środku pola mikroskopu (wygaszona, jeśli metal zasłonił promień)
  if (!spotAnalysis.isBlockedByMagnet) {
    const spotMicro = ctx.createRadialGradient(
      microCenterX,
      microCenterY,
      1,
      microCenterX,
      microCenterY,
      20
    );
    spotMicro.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0.35)`);
    spotMicro.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = spotMicro;
    ctx.beginPath();
    ctx.arc(microCenterX, microCenterY, 20, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.fillRect(microCenterX - microR, microCenterY - microR, microR * 2, microR * 2);
  }
  ctx.restore();

  // Ramka okularu mikroskopu
  ctx.strokeStyle = spotAnalysis.isBlockedByMagnet
    ? 'rgba(245, 158, 11, 0.55)'
    : 'rgba(203, 213, 225, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(microCenterX, microCenterY, microR, 0, Math.PI * 2);
  ctx.stroke();

  // Czytelne parametry liczbowe obok okularu mikroskopu
  const textX = microCenterX + microR + 12;
  ctx.textAlign = 'left';
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillStyle = '#E2E8F0';
  ctx.fillText(`Pole: ${Math.round(spotAnalysis.bTotal)} G`, textX, microCenterY - 22);

  ctx.fillStyle = spotAnalysis.isBlockedByMagnet ? '#FCD34D' : '#7DD3FC';
  ctx.fillText(
    spotAnalysis.isBlockedByMagnet
      ? 'Wiązka: zasłonięta'
      : align < 0.06
      ? 'Igły: brak'
      : `Kąt do wiązki: ${Math.round(spotAnalysis.beamToNeedleAngleDeg)}°`,
    textX,
    microCenterY - 3
  );

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 10.5px "JetBrains Mono", monospace';
  ctx.fillText(
    spotAnalysis.isBlockedByMagnet
      ? 'Cień za magnesem'
      : align < 0.06
      ? 'Ciecz swobodna'
      : `Odstęp: ${spotAnalysis.effectiveSlitUm.toFixed(1)} µm`,
    textX,
    microCenterY + 15
  );
  ctx.fillStyle = '#94A3B8';
  ctx.fillText(
    spotAnalysis.isBlockedByMagnet
      ? 'Omiń lity metal'
      : align < 0.06
      ? '100 µm podgląd'
      : `Grubość: ${spotAnalysis.needleDiameterUm.toFixed(1)} µm`,
    textX,
    microCenterY + 32
  );
}

const DEFAULT_LASER_BENCH_CONFIG: LaserBenchConfig = {
  probeXMm: LASER_QUICK_SCENARIOS[0].probeXMm,
  probeYMm: LASER_QUICK_SCENARIOS[0].probeYMm,
  laserColorId: 'green',
  beamTiltDeg: LASER_QUICK_SCENARIOS[0].beamTiltDeg,
  beamAzimuthDeg: LASER_QUICK_SCENARIOS[0].beamAzimuthDeg,
  screenDistanceMm: LASER_QUICK_SCENARIOS[0].screenDistanceMm,
  combinedThroughCellView: LASER_QUICK_SCENARIOS[0].combinedThroughCellView,
  showGlassReflectionArc: true,
  ambientLedRingOn: false,
  fieldSourceMode: 'permanent_magnets',
  helmholtzFieldGauss: 600,
  helmholtzTiltDeg: 15,
  helmholtzAzimuthDeg: 0,
  showIntensityRelief3D: false,
  soapReferenceLineOn: false,
};

const PERSISTED_LASER_SCHEMA_VERSION = 6;

interface PersistedLaserBenchState {
  schemaVersion?: number;
  benchMode: BenchMainMode;
  showComparisonsPanel: boolean;
  magnets: FerroMagnet[];
  selectedMagnetId: string | null;
  activeScenarioId: string;
  onGlass: boolean;
  snapEnabled: boolean;
  benchConfig: LaserBenchConfig;
  refKind: ReferenceStructureKind;
  fiberSubkind: FiberSampleSubkind;
  fiberRotationDeg: number;
  cdMedium: CompactDiscMedium;
  refProbe: { xMm: number; yMm: number };
}

export interface LaserBenchWorkspaceProps {
  sharedMagnets?: FerroMagnet[] | null;
  externalExperimentRequest?: ZlecenieEksperymentuMagnetycznego | null;
}

export const LaserBenchWorkspace: React.FC<LaserBenchWorkspaceProps> = ({
  sharedMagnets,
  externalExperimentRequest,
}) => {
  const initialSaved = useMemo(() => {
    const raw = loadPersistedState<PersistedLaserBenchState>(STORAGE_KEYS.laserBench);
    return raw?.schemaVersion === PERSISTED_LASER_SCHEMA_VERSION ? raw : null;
  }, []);

  const [benchMode, setBenchMode] = useState<BenchMainMode>(() =>
    initialSaved?.benchMode === 'reference_structures'
      ? 'reference_structures'
      : 'ferrocell_bench'
  );
  const [showComparisonsPanel, setShowComparisonsPanel] = useState<boolean>(() =>
    Boolean(initialSaved?.showComparisonsPanel)
  );

  // Domyślny start: wyraźny zamknięty okrąg okołolaserowy 16° w ciemni (wianuszek diod wyłączony!)
  const [magnets, setMagnets] = useState<FerroMagnet[]>(() =>
    Array.isArray(initialSaved?.magnets)
      ? initialSaved.magnets.map((m) => ({ ...m }))
      : LASER_QUICK_SCENARIOS[0].magnets.map((m) => ({ ...m }))
  );
  const [selectedMagnetId, setSelectedMagnetId] = useState<string | null>(() =>
    initialSaved && 'selectedMagnetId' in initialSaved
      ? initialSaved.selectedMagnetId ?? null
      : LASER_QUICK_SCENARIOS[0].magnets[0]?.id ?? null
  );
  const [activeScenarioId, setActiveScenarioId] = useState<string>(() =>
    typeof initialSaved?.activeScenarioId === 'string'
      ? initialSaved.activeScenarioId
      : LASER_QUICK_SCENARIOS[0].id
  );
  const [onGlass, setOnGlass] = useState<boolean>(() =>
    typeof initialSaved?.onGlass === 'boolean'
      ? initialSaved.onGlass
      : LASER_QUICK_SCENARIOS[0].onGlass
  );
  const [snapEnabled, setSnapEnabled] = useState<boolean>(() =>
    typeof initialSaved?.snapEnabled === 'boolean' ? initialSaved.snapEnabled : true
  );
  const [isInteracting, setIsInteracting] = useState<boolean>(false);

  const [benchConfig, setBenchConfig] = useState<LaserBenchConfig>(() => ({
    ...DEFAULT_LASER_BENCH_CONFIG,
    ...(initialSaved?.benchConfig ?? {}),
  }));

  // Stan układów porównawczych z książki i artykułu (schowanych domyślnie w sekcji rozwijanej)
  const [refKind, setRefKind] = useState<ReferenceStructureKind>(() =>
    initialSaved?.refKind ?? 'soap_foam'
  );
  const [fiberSubkind, setFiberSubkind] = useState<FiberSampleSubkind>(() =>
    initialSaved?.fiberSubkind ?? 'parallel_tubes'
  );
  const [fiberRotationDeg, setFiberRotationDeg] = useState<number>(() =>
    typeof initialSaved?.fiberRotationDeg === 'number'
      ? initialSaved.fiberRotationDeg
      : 20
  );
  const [cdMedium, setCdMedium] = useState<CompactDiscMedium>(() =>
    initialSaved?.cdMedium === 'magnetic_fluid' ? 'magnetic_fluid' : 'cd_tracks'
  );
  const [soapModeFig2, setSoapModeFig2] = useState<boolean>(false);
  const [stampedSphericalSourceMode, setStampedSphericalSourceMode] = useState<boolean>(false);
  const [refProbe, setRefProbe] = useState<{ xMm: number; yMm: number }>(() =>
    initialSaved?.refProbe &&
    typeof initialSaved.refProbe.xMm === 'number' &&
    typeof initialSaved.refProbe.yMm === 'number'
      ? { xMm: initialSaved.refProbe.xMm, yMm: initialSaved.refProbe.yMm }
      : { xMm: 1.0, yMm: -16.0 }
  );

  useEffect(() => {
    savePersistedState<PersistedLaserBenchState>(STORAGE_KEYS.laserBench, {
      schemaVersion: PERSISTED_LASER_SCHEMA_VERSION,
      benchMode,
      showComparisonsPanel,
      magnets,
      selectedMagnetId,
      activeScenarioId,
      onGlass,
      snapEnabled,
      benchConfig,
      refKind,
      fiberSubkind,
      fiberRotationDeg,
      cdMedium,
      refProbe,
    });
  }, [
    benchMode,
    showComparisonsPanel,
    magnets,
    selectedMagnetId,
    activeScenarioId,
    onGlass,
    snapEnabled,
    benchConfig,
    refKind,
    fiberSubkind,
    fiberRotationDeg,
    cdMedium,
    refProbe,
    soapModeFig2,
    stampedSphericalSourceMode,
  ]);

  const screenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const benchSchematicCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const refSampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenFieldCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenHoroCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const refDraggingRef = useRef<boolean>(false);

  const activeLaserColor = useMemo(
    () =>
      LASER_COLOR_SPECS.find((c) => c.id === benchConfig.laserColorId) ??
      LASER_COLOR_SPECS[0],
    [benchConfig.laserColorId]
  );

  const updateBench = useCallback((patch: Partial<LaserBenchConfig>) => {
    setBenchConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  // Siatka pola dla lewego podglądu soczewki potrzebna głównie wtedy, gdy pomocnicze diody lub widok łączony są włączone
  const needDenseCellGrid =
    benchMode === 'ferrocell_bench' &&
    (benchConfig.ambientLedRingOn || benchConfig.combinedThroughCellView);
  const gridRes = !needDenseCellGrid ? 32 : isInteracting ? 92 : 164;
  const gridXY = useMemo(
    () =>
      needDenseCellGrid
        ? computeFerroFieldGrid(magnets, onGlass, gridRes, gridRes, 'circle', 'xy')
        : computeFerroFieldGrid([], onGlass, 16, 16, 'circle', 'xy'),
    [needDenseCellGrid, magnets, onGlass, gridRes]
  );

  const cellOptics: FerroOpticsConfig = useMemo(
    () => ({
      mode: 'darkfield_ring',
      lensShape: 'circle',
      colorId: 'white',
      stripOffsetMm: 0,
      directionalAngleDeg: 0,
      directionalSectorDeg: 42,
      polarizerAngleDeg: 0,
      sharpness: 1.0,
      exposure: benchConfig.ambientLedRingOn ? 0.78 : 0.0,
      observerHeightMm: 200,
      ledCount: 36,
      onGlass,
      mirrorBacked: false,
      glassMilkiness: 0.16,
      ringShutters: { top: true, right: true, bottom: true, left: true },
    }),
    [benchConfig.ambientLedRingOn, onGlass]
  );

  const spotAnalysis = useMemo(
    () => computeFerrocellLaserSpotAnalysis(magnets, onGlass, benchConfig),
    [magnets, onGlass, benchConfig]
  );

  const selectedMagnet = useMemo(
    () => magnets.find((m) => m.id === selectedMagnetId) ?? null,
    [magnets, selectedMagnetId]
  );

  const lastHandledExternalTimestampRef = useRef<number>(0);

  const handleSelectScenario = useCallback(
    (val: string) => {
      setBenchMode('ferrocell_bench');
      if (val === '__live_table__' && Array.isArray(sharedMagnets) && sharedMagnets.length > 0) {
        const cloned = sharedMagnets.map((m) => ({ ...m }));
        const bestProbe = findBestUnblockedLaserProbeForMagnets(cloned, onGlass, 0, 0);
        setActiveScenarioId('__live_table__');
        setMagnets(cloned);
        setSelectedMagnetId(cloned[0]?.id ?? null);
        updateBench({
          probeXMm: bestProbe.probeXMm,
          probeYMm: bestProbe.probeYMm,
          beamTiltDeg: 0,
          beamAzimuthDeg: 0,
          combinedThroughCellView: false,
        });
        return;
      }

      const quick = LASER_QUICK_SCENARIOS.find((s) => s.id === val);
      if (quick) {
        const cloned = quick.magnets.map((m) => ({ ...m }));
        setActiveScenarioId(quick.id);
        setMagnets(cloned);
        setSelectedMagnetId(cloned[0]?.id ?? null);
        setOnGlass(quick.onGlass);
        updateBench({
          probeXMm: quick.probeXMm,
          probeYMm: quick.probeYMm,
          beamTiltDeg: quick.beamTiltDeg,
          beamAzimuthDeg: quick.beamAzimuthDeg,
          screenDistanceMm: quick.screenDistanceMm,
          combinedThroughCellView: quick.combinedThroughCellView,
          fieldSourceMode: quick.fieldSourceMode ?? 'permanent_magnets',
          ...(quick.helmholtzFieldGauss !== undefined
            ? { helmholtzFieldGauss: quick.helmholtzFieldGauss }
            : {}),
          ...(quick.helmholtzTiltDeg !== undefined
            ? { helmholtzTiltDeg: quick.helmholtzTiltDeg }
            : {}),
          ...(quick.helmholtzAzimuthDeg !== undefined
            ? { helmholtzAzimuthDeg: quick.helmholtzAzimuthDeg }
            : {}),
          ...(quick.showIntensityRelief3D !== undefined
            ? { showIntensityRelief3D: quick.showIntensityRelief3D }
            : {}),
          ...(quick.soapReferenceLineOn !== undefined
            ? { soapReferenceLineOn: quick.soapReferenceLineOn }
            : {}),
        });
        return;
      }

      const preset = FERRO_EXPERIMENT_PRESETS.find((p) => p.id === val);
      if (preset) {
        const cloned = preset.magnets.map((m) => ({ ...m }));
        const nextOnGlass =
          preset.recommendedOptics?.onGlass !== undefined
            ? preset.recommendedOptics.onGlass
            : true;
        const bestProbe = findBestUnblockedLaserProbeForMagnets(cloned, nextOnGlass, 0, 0);
        setActiveScenarioId(preset.id);
        setMagnets(cloned);
        setSelectedMagnetId(cloned[0]?.id ?? null);
        setOnGlass(nextOnGlass);
        updateBench({
          probeXMm: bestProbe.probeXMm,
          probeYMm: bestProbe.probeYMm,
          beamTiltDeg: 0,
          beamAzimuthDeg: 0,
          combinedThroughCellView: false,
          fieldSourceMode: 'permanent_magnets',
        });
      }
    },
    [onGlass, sharedMagnets, updateBench]
  );

  useEffect(() => {
    if (
      !externalExperimentRequest ||
      externalExperimentRequest.podzakladka !== 'lawa-laserowa' ||
      externalExperimentRequest.znacznikCzasu === lastHandledExternalTimestampRef.current
    ) {
      return;
    }
    lastHandledExternalTimestampRef.current = externalExperimentRequest.znacznikCzasu;
    if (externalExperimentRequest.trybLawyLaserowej === 'reference_structures') {
      setBenchMode('reference_structures');
      setShowComparisonsPanel(true);
      if (externalExperimentRequest.wzorzecOdnoszenia) {
        setRefKind(externalExperimentRequest.wzorzecOdnoszenia);
      }
      if (externalExperimentRequest.podwzorzecWlokien) {
        setFiberSubkind(externalExperimentRequest.podwzorzecWlokien);
      }
      return;
    }
    if (externalExperimentRequest.zrodloPolaLaserowego === 'helmholtz_coil') {
      setBenchMode('ferrocell_bench');
      updateBench({ fieldSourceMode: 'helmholtz_coil' });
    }
    const pid = externalExperimentRequest.presetId;
    if (!pid) return;
    if (pid === '__ref_soap_foam__') {
      setBenchMode('reference_structures');
      setShowComparisonsPanel(true);
      setRefKind('soap_foam');
      return;
    }
    if (pid === '__ref_glass_rod__') {
      setBenchMode('reference_structures');
      setShowComparisonsPanel(true);
      setRefKind('chatoyant_fibers');
      setFiberSubkind('glass_cylinder_rod');
      return;
    }
    if (pid === '__ref_stamped_rect__') {
      setBenchMode('reference_structures');
      setShowComparisonsPanel(true);
      setRefKind('chatoyant_fibers');
      setFiberSubkind('stamped_glass_rect');
      return;
    }
    if (pid === '__ref_cd_tracks__') {
      setBenchMode('reference_structures');
      setShowComparisonsPanel(true);
      setRefKind('compact_disc');
      setCdMedium('cd_tracks');
      return;
    }
    handleSelectScenario(pid);
  }, [externalExperimentRequest, handleSelectScenario]);

  const handleUpdateMagnet = (id: string, patch: Partial<FerroMagnet>) => {
    setActiveScenarioId('custom');
    setMagnets((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const handleSetMagnets = useCallback((next: FerroMagnet[]) => {
    setActiveScenarioId('custom');
    setMagnets(next);
  }, []);

  const handleAddShape = (shape: FerroMagnetShape) => {
    setBenchMode('ferrocell_bench');
    const id = `lmag-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const base = createStandardFerroMagnet(shape, 0, 0, 0, id);

    const extNew = getMagnetFootprintHalfExtents(base);
    const rNew = Math.max(extNew.halfX, extNew.halfY);
    const px = benchConfig.probeXMm;
    const py = benchConfig.probeYMm;
    const hasOpenCenter = shape === 'ring' || shape === 'horseshoe';
    // Pierścień i podkowę sadzamy wokół plamki lasera (światło przechodzi przez otwór / szczelinę),
    // natomiast pełny metalowy magnes kładziemy tuż obok plamki, by nie zasłonił wiązki od razu
    const sideShift = rNew + 7;
    const candidates: Array<[number, number]> = hasOpenCenter
      ? [
          [px, py],
          [0, 0],
          [32, 0],
          [-32, 0],
          [0, 32],
        ]
      : [
          [px, Math.min(62, py + sideShift)],
          [Math.max(-62, px - sideShift), py],
          [Math.min(62, px + sideShift), py],
          [px, Math.max(-62, py - sideShift)],
          [34, -28],
          [-34, 28],
        ];
    let spawnX = candidates[0][0];
    let spawnY = candidates[0][1];
    for (const [cx, cy] of candidates) {
      const ok = magnets.every((m) => {
        const ex = getMagnetFootprintHalfExtents(m);
        return Math.hypot(cx - m.x, cy - m.y) >= rNew + Math.max(ex.halfX, ex.halfY) + 5;
      });
      if (ok) {
        spawnX = Math.round(cx * 10) / 10;
        spawnY = Math.round(cy * 10) / 10;
        break;
      }
    }

    const created = { ...base, x: spawnX, y: spawnY };
    const nextMagnets = [...magnets, created];
    setActiveScenarioId('custom');
    setMagnets(nextMagnets);
    setSelectedMagnetId(created.id);
    if (
      !isLaserBeamClearOfMagnets(
        benchConfig.probeXMm,
        benchConfig.probeYMm,
        nextMagnets,
        onGlass,
        benchConfig.beamTiltDeg,
        benchConfig.beamAzimuthDeg,
        0.9
      )
    ) {
      const safeProbe = findBestUnblockedLaserProbeForMagnets(
        nextMagnets,
        onGlass,
        benchConfig.beamTiltDeg,
        benchConfig.beamAzimuthDeg
      );
      updateBench({ probeXMm: safeProbe.probeXMm, probeYMm: safeProbe.probeYMm });
    }
  };

  const handleDeleteSelected = useCallback(() => {
    if (!selectedMagnetId) return;
    setActiveScenarioId('custom');
    setMagnets((prev) => prev.filter((m) => m.id !== selectedMagnetId));
    setSelectedMagnetId(null);
  }, [selectedMagnetId]);

  const handleSelectReferenceKind = (kind: ReferenceStructureKind) => {
    setBenchMode('reference_structures');
    setRefKind(kind);
    if (kind === 'soap_foam') {
      setRefProbe({ xMm: 1.0, yMm: -16.0 });
      if (benchConfig.beamTiltDeg < 8) {
        updateBench({ beamTiltDeg: 22, beamAzimuthDeg: 10 });
      }
    } else if (kind === 'chatoyant_fibers') {
      setRefProbe({ xMm: 0, yMm: 0 });
    } else {
      setRefProbe({ xMm: 0, yMm: -42 });
      updateBench({ beamTiltDeg: 0 });
    }
  };

  // Rysowanie dolnego schematu przestrzennego ławy i okularu mikroskopu
  useEffect(() => {
    if (benchMode !== 'ferrocell_bench') return;
    const canvas = benchSchematicCanvasRef.current;
    if (!canvas) return;
    renderSpatialBenchSchematic({
      canvas,
      benchConfig,
      spotAnalysis,
      laserColor: activeLaserColor,
      magnets,
      onGlass,
    });
  }, [benchMode, benchConfig, spotAnalysis, activeLaserColor, magnets, onGlass]);

  // Rysowanie lewego podglądu próbki porównawczej (piana / rurki / płyta)
  useEffect(() => {
    if (benchMode !== 'reference_structures') return;
    const canvas = refSampleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const mmToPx = w / 200;
    const cx = w * 0.5;
    const cy = h * 0.5;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, w, h);

    const rPlate = FERROCELL_RADIUS_MM * mmToPx;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rPlate, 0, Math.PI * 2);
    ctx.clip();

    const glassBg = ctx.createRadialGradient(cx, cy, 10, cx, cy, rPlate);
    glassBg.addColorStop(0, '#0B1325');
    glassBg.addColorStop(1, '#050A14');
    ctx.fillStyle = glassBg;
    ctx.fillRect(0, 0, w, h);

    if (refKind === 'soap_foam') {
      for (const seg of SOAP_FOAM_SEGMENTS) {
        const x1 = cx + seg.x1 * mmToPx;
        const y1 = cy + seg.y1 * mmToPx;
        const x2 = cx + seg.x2 * mmToPx;
        const y2 = cy + seg.y2 * mmToPx;

        ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
        ctx.lineWidth = 7.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    } else if (refKind === 'chatoyant_fibers') {
      const baseRad = (fiberRotationDeg * Math.PI) / 180;
      const drawParallelLayer = (
        angleRad: number,
        stroke: string,
        stepPx: number,
        widthPx: number
      ) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-angleRad);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = widthPx;
        for (let y = -rPlate; y <= rPlate; y += stepPx) {
          ctx.beginPath();
          ctx.moveTo(-rPlate, y);
          ctx.lineTo(rPlate, y);
          ctx.stroke();
        }
        ctx.restore();
      };

      if (fiberSubkind === 'parallel_tubes') {
        drawParallelLayer(baseRad, 'rgba(148, 163, 184, 0.26)', 12, 6.5);
        drawParallelLayer(baseRad, 'rgba(241, 245, 249, 0.65)', 12, 1.4);
      } else if (fiberSubkind === 'triple_grid_60') {
        for (const degOff of [0, 60, 120]) {
          const a = baseRad + (degOff * Math.PI) / 180;
          drawParallelLayer(a, 'rgba(186, 230, 253, 0.34)', 15, 2.2);
        }
      } else if (fiberSubkind === 'stamped_glass_rect') {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-baseRad);
        const step = 28;
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.lineWidth = 1.6;
        for (let x = -rPlate; x <= rPlate; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, -rPlate);
          ctx.lineTo(x, rPlate);
          ctx.stroke();
        }
        for (let y = -rPlate; y <= rPlate; y += step) {
          ctx.beginPath();
          ctx.moveTo(-rPlate, y);
          ctx.lineTo(rPlate, y);
          ctx.stroke();
        }
        ctx.restore();
      } else if (fiberSubkind === 'glass_cylinder_rod') {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-baseRad);
        const rodHalfW = 24;
        const grad = ctx.createLinearGradient(0, -rodHalfW, 0, rodHalfW);
        grad.addColorStop(0, 'rgba(186, 230, 253, 0.12)');
        grad.addColorStop(0.35, 'rgba(224, 242, 254, 0.42)');
        grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0.28)');
        ctx.fillStyle = grad;
        ctx.fillRect(-rPlate, -rodHalfW, rPlate * 2, rodHalfW * 2);
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.8)';
        ctx.lineWidth = 2.0;
        ctx.strokeRect(-rPlate, -rodHalfW, rPlate * 2, rodHalfW * 2);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-baseRad);
        const cell = 22;
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
        ctx.lineWidth = 1.5;
        for (let row = -12; row <= 12; row++) {
          for (let col = -12; col <= 12; col++) {
            const hx = col * cell * 1.5;
            const hy =
              row * cell * Math.sqrt(3) + (col & 1 ? cell * 0.5 * Math.sqrt(3) : 0);
            ctx.beginPath();
            for (let k = 0; k < 6; k++) {
              const ang = (k * Math.PI) / 3;
              const vx = hx + cell * 0.85 * Math.cos(ang);
              const vy = hy + cell * 0.85 * Math.sin(ang);
              if (k === 0) ctx.moveTo(vx, vy);
              else ctx.lineTo(vx, vy);
            }
            ctx.closePath();
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    } else {
      if (cdMedium === 'cd_tracks') {
        for (let r = 42; r < rPlate - 4; r += 6) {
          ctx.strokeStyle = 'rgba(203, 213, 225, 0.22)';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#020617';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        for (let k = 0; k < 220; k++) {
          const r = 24 + ((k * 37) % Math.max(30, Math.floor(rPlate - 28)));
          const a0 = (k * 1.73) % (Math.PI * 2);
          const span = 0.16 + ((k * 13) % 10) * 0.018;
          ctx.strokeStyle = 'rgba(217, 179, 130, 0.28)';
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          ctx.arc(cx, cy, r, a0, a0 + span);
          ctx.stroke();
        }
      }
    }

    ctx.restore();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rPlate, 0, Math.PI * 2);
    ctx.stroke();

    const px = cx + refProbe.xMm * mmToPx;
    const py = cy + refProbe.yMm * mmToPx;

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.88)';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.arc(px, py, 11.5, 0, Math.PI * 2);
    ctx.stroke();

    const glow = ctx.createRadialGradient(px, py, 0.5, px, py, 13);
    glow.addColorStop(0, activeLaserColor.coreHex);
    glow.addColorStop(0.35, activeLaserColor.hex);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, 13, 0, Math.PI * 2);
    ctx.fill();
  }, [
    benchMode,
    refKind,
    fiberSubkind,
    fiberRotationDeg,
    cdMedium,
    refProbe,
    activeLaserColor,
  ]);

  // Rysowanie prawego płaskiego ekranu projekcyjnego (ciągły rozkład 2D światła na ścianie Z = D_scr)
  useEffect(() => {
    const canvas = screenCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const isCombinedCell =
      benchMode === 'ferrocell_bench' && benchConfig.combinedThroughCellView;
    const dObs = 220;
    // W widoku łączonym z przodu przez soczewkę oko w Z = -220 mm patrzy przez okno [-100, +100] mm płytki (Z = 0)
    // na tylny ekran (Z = +D_scr), więc krawędź okna odpowiada na tylnym ekranie zakresowi +-100 * (220 + D_scr) / 220 mm.
    // Dzięki temu plamka bezpośrednia na ekranie pokrywa się geometrycznie 1:1 z wierzchołkiem horocyklu w cieczy.
    const halfSpanMm = isCombinedCell
      ? (100 * (dObs + benchConfig.screenDistanceMm)) / dObs
      : 135;
    const mmToPx = w / (halfSpanMm * 2);
    const centerPxX = w * 0.5;
    const centerPxY = h * 0.5;

    ctx.clearRect(0, 0, w, h);

    if (benchMode === 'ferrocell_bench') {
      // 1. Ciągły dwuwymiarowy rozkład natężenia I_screen(X, Y) z 9-punktowym próbkowaniem Gaussa plamki lasera
      const res = isInteracting ? 148 : 224;
      if (!offscreenFieldCanvasRef.current) {
        offscreenFieldCanvasRef.current = document.createElement('canvas');
      }
      const offCanvas = offscreenFieldCanvasRef.current;
      if (offCanvas.width !== res || offCanvas.height !== res) {
        offCanvas.width = res;
        offCanvas.height = res;
      }
      const offCtx = offCanvas.getContext('2d');
      if (offCtx) {
        const img = offCtx.createImageData(res, res);
        renderFerrocellLaserScreenBuffer({
          outRgba: img.data,
          resolution: res,
          halfSpanMm,
          magnets,
          onGlass,
          config: benchConfig,
          fastPreview: isInteracting,
          occludeFromObserver: isCombinedCell,
        });
        offCtx.putImageData(img, 0, 0);

        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(offCanvas, 0, 0, w, h);
        ctx.restore();
      }

      // 2. W widoku łączonym przez soczewkę nakładamy dodatkowo pozorny pierścień (horocykl) powstający w samej cieczy
      if (
        isCombinedCell &&
        !spotAnalysis.isBlockedByMagnet &&
        spotAnalysis.beamTransmissionFraction > 0.05
      ) {
        const hRes = 128;
        if (!offscreenHoroCanvasRef.current) {
          offscreenHoroCanvasRef.current = document.createElement('canvas');
        }
        const horoCanvas = offscreenHoroCanvasRef.current;
        if (horoCanvas.width !== hRes || horoCanvas.height !== hRes) {
          horoCanvas.width = hRes;
          horoCanvas.height = hRes;
        }
        const hCtx = horoCanvas.getContext('2d');
        if (hCtx) {
          const hImg = hCtx.createImageData(hRes, hRes);
          const data = hImg.data;
          const [lr, lg, lb] = activeLaserColor.rgb;
          const gCols = gridXY.cols;
          const gRows = gridXY.rows;
          const packed = gridXY.packedRGBA;

          for (let j = 0; j < hRes; j++) {
            const cellYMm = -100 + ((j + 0.5) / hRes) * 200;
            const gy = Math.min(
              gRows - 1,
              Math.max(0, Math.floor(((j + 0.5) / hRes) * gRows))
            );
            for (let i = 0; i < hRes; i++) {
              const cellXMm = -100 + ((i + 0.5) / hRes) * 200;
              const rayLen = Math.hypot(cellXMm, -cellYMm, dObs);
              const rayToEye: [number, number, number] = [
                cellXMm / rayLen,
                -cellYMm / rayLen,
                dObs / rayLen,
              ];
              // Lity metal magnesu stojącego przed szybką zasłania światło wracające z tylnego ekranu do oka
              if (
                findBlockingOpaqueMagnet3D(
                  cellXMm,
                  -cellYMm,
                  rayToEye,
                  magnets,
                  onGlass
                ) !== null
              ) {
                continue;
              }
              const gx = Math.min(
                gCols - 1,
                Math.max(0, Math.floor(((i + 0.5) / hRes) * gCols))
              );
              const idxG = (gy * gCols + gx) * 4;
              const val = sampleBacklitHorocycleIntensity(
                cellXMm,
                cellYMm,
                spotAnalysis.beamGeometry.spotXMm,
                spotAnalysis.beamGeometry.spotVScreenMm,
                benchConfig.screenDistanceMm,
                dObs,
                packed[idxG],
                packed[idxG + 1],
                packed[idxG + 2]
              );
              const pIdx = (j * hRes + i) * 4;
              if (val > 0.005) {
                const boost = Math.min(1, val * 1.45);
                data[pIdx] = Math.min(255, Math.round(255 * Math.pow(lr * boost, 0.85)));
                data[pIdx + 1] = Math.min(
                  255,
                  Math.round(255 * Math.pow(lg * boost, 0.85))
                );
                data[pIdx + 2] = Math.min(
                  255,
                  Math.round(255 * Math.pow(lb * boost, 0.85))
                );
                data[pIdx + 3] = Math.min(235, Math.round(boost * 225));
              }
            }
          }
          hCtx.putImageData(hImg, 0, 0);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(horoCanvas, 0, 0, w, h);
          ctx.restore();
        }
      }

      // 3. Delikatna nieruchoma podziałka ściany ekranu + przerywany rzut obrysu soczewki dla czytelnego odniesienia położenia
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(centerPxX, 0);
      ctx.lineTo(centerPxX, h);
      ctx.moveTo(0, centerPxY);
      ctx.lineTo(w, centerPxY);
      ctx.stroke();

      ctx.strokeStyle = isCombinedCell
        ? 'rgba(148, 163, 184, 0.36)'
        : 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = isCombinedCell ? 1.6 : 1.1;
      if (!isCombinedCell) ctx.setLineDash([4, 4]);
      const cellRimPx = isCombinedCell
        ? FERROCELL_RADIUS_MM * (w / 200)
        : FERROCELL_RADIUS_MM * mmToPx;
      ctx.beginPath();
      ctx.arc(centerPxX, centerPxY, cellRimPx, 0, Math.PI * 2);
      ctx.stroke();

      if (spotAnalysis.isBlockedByMagnet) {
        ctx.setLineDash([]);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#FCD34D';
        ctx.fillText(
          'Cień za magnesem — lity metal zatrzymuje wiązkę lasera',
          centerPxX,
          centerPxY - 10
        );
        ctx.font = '500 11.5px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(
          'Kliknij odsłonięte szkło obok magnesu lub pusty otwór pierścienia',
          centerPxX,
          centerPxY + 12
        );
      }

      // Opcjonalna pozioma linia odniesienia z pionowej błonki mydlanej (doświadczenie skaczących smug z 2016 r.)
      if (benchConfig.soapReferenceLineOn) {
        const spotY = centerPxY + spotAnalysis.beamGeometry.spotVScreenMm * mmToPx;
        ctx.setLineDash([7, 7]);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(18, spotY);
        ctx.lineTo(w - 18, spotY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fde047';
        ctx.font = '600 10.5px ui-monospace, SFMono-Regular, monospace';
        ctx.textAlign = 'left';
        ctx.fillText('Linia odniesienia z pionowej błonki mydlanej', 14, Math.max(18, spotY - 9));
      }

      // Opcjonalny podgląd rzeźby natężenia 3D i przekroju ekranu (Rys. 2, Rys. 7c i Rys. 8c)
      if (benchConfig.showIntensityRelief3D && offscreenFieldCanvasRef.current) {
        const srcCanvas = offscreenFieldCanvasRef.current;
        const srcCtx = srcCanvas.getContext('2d');
        if (srcCtx) {
          const sW = srcCanvas.width;
          const sH = srcCanvas.height;
          const pixels = srcCtx.getImageData(0, 0, sW, sH).data;
          const boxW = w * 0.44;
          const boxH = h * 0.30;
          const boxX = w - boxW - 12;
          const boxY = h - boxH - 12;

          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(boxX, boxY, boxW, boxH, 10);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#7dd3fc';
          ctx.font = '600 10px ui-monospace, SFMono-Regular, monospace';
          ctx.textAlign = 'left';
          ctx.fillText('Rzeźba natężenia 3D (Rys. 7c)', boxX + 8, boxY + 14);

          const rows = 16;
          const cols = 28;
          for (let ry = 0; ry < rows; ry++) {
            const fracY = ry / (rows - 1);
            const sy = Math.min(sH - 1, Math.floor(fracY * sH));
            ctx.beginPath();
            for (let rx = 0; rx < cols; rx++) {
              const fracX = rx / (cols - 1);
              const sx = Math.min(sW - 1, Math.floor(fracX * sW));
              const idx = (sy * sW + sx) * 4;
              const lum =
                (0.25 * pixels[idx] + 0.6 * pixels[idx + 1] + 0.15 * pixels[idx + 2]) / 255;
              const px = boxX + 14 + fracX * (boxW - 44) + fracY * 22;
              const py = boxY + boxH - 14 - (1 - fracY) * (boxH * 0.44) - lum * (boxH * 0.38);
              if (rx === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.strokeStyle = `rgba(56, 189, 248, ${(0.28 + 0.55 * fracY).toFixed(2)})`;
            ctx.lineWidth = 1.1;
            ctx.stroke();
          }
        }
      }
      ctx.restore();
      return;
    }

    // === UKŁADY PORÓWNAWCZE NA NIERUCHOMYM PŁASKIM EKRANIE Z = D_scr ===
    const bgGrad = ctx.createRadialGradient(
      centerPxX,
      centerPxY,
      12,
      centerPxX,
      centerPxY,
      w * 0.65
    );
    bgGrad.addColorStop(0, '#070D19');
    bgGrad.addColorStop(1, '#03060E');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(centerPxX, 0);
    ctx.lineTo(centerPxX, h);
    ctx.moveTo(0, centerPxY);
    ctx.lineTo(w, centerPxY);
    ctx.stroke();
    ctx.restore();

    const refBeam = computeScreenBeamGeometry(
      refProbe.xMm,
      refProbe.yMm,
      benchConfig.beamTiltDeg,
      benchConfig.beamAzimuthDeg,
      benchConfig.screenDistanceMm
    );
    const spotPxX = centerPxX + refBeam.spotXMm * mmToPx;
    const spotPxY = centerPxY + refBeam.spotVScreenMm * mmToPx;

    if (refKind === 'soap_foam') {
      if (soapModeFig2) {
        // Doświadczenie Rys. 2 artykułu: pojedynczy powierzchniowy kanał Plateau nachylony o 4°
        // daje rozdzielenie o 8° między plamką przechodzącą a odbitą oraz asymetryczne prążki interferencyjne
        const sepPx = benchConfig.screenDistanceMm * Math.tan((8 * Math.PI) / 180) * mmToPx * 1.45;
        const ldPxX = spotPxX + sepPx;
        const ldPxY = spotPxY;

        const arcFig2 = traceConicFiberArcOnScreen({
          tHatInput: [0.16, 0.12, 0.979],
          kIn: refBeam.uIn,
          probeXMm: refProbe.xMm,
          probeYMm: refProbe.yMm,
          screenDistanceMm: benchConfig.screenDistanceMm,
          angularSpreadRad: 0.55,
          strengthWeight: 0.85,
          sampleCount: 320,
        });
        drawGlowingConicPoints(
          ctx,
          arcFig2.points,
          mmToPx,
          centerPxX,
          centerPxY,
          activeLaserColor.rgb,
          0.85
        );

        // Asymetryczne prążki interferencyjne między plamką przechodzącą a odbitą
        const [cr, cg, cb] = activeLaserColor.rgb.map((v) => Math.round(v * 255));
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let f = 1; f <= 12; f++) {
          const frac = Math.pow(f / 13, 1.35);
          const fx = spotPxX + frac * (ldPxX - spotPxX);
          const alpha = 0.62 * (1 - 0.55 * frac);
          ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(2)})`;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(fx, spotPxY - 14 * (1 - 0.35 * frac));
          ctx.lineTo(fx, spotPxY + 14 * (1 - 0.35 * frac));
          ctx.stroke();
        }
        ctx.restore();
        drawDirectLaserSpot(ctx, spotPxX, spotPxY, activeLaserColor.rgb, 0.95);
        drawDirectLaserSpot(ctx, ldPxX, ldPxY, activeLaserColor.rgb, 0.72);
        ctx.save();
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 10.5px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText('Plamka przechodząca', spotPxX - 42, spotPxY + 26);
        ctx.fillText('Plamka odbita (+8°)', ldPxX - 38, ldPxY + 26);
        ctx.restore();
      } else {
        const hits = findHitSoapChannels(refProbe.xMm, refProbe.yMm);
        for (const hChan of hits) {
          const arc = traceConicFiberArcOnScreen({
            tHatInput: [hChan.dirX * 0.38, hChan.dirY * 0.38, 0.925],
            kIn: refBeam.uIn,
            probeXMm: refProbe.xMm,
            probeYMm: refProbe.yMm,
            screenDistanceMm: benchConfig.screenDistanceMm,
            angularSpreadRad: 0.72,
            strengthWeight: 0.92 * hChan.weight,
            sampleCount: 360,
          });
          drawGlowingConicPoints(
            ctx,
            arc.points,
            mmToPx,
            centerPxX,
            centerPxY,
            activeLaserColor.rgb,
            0.95
          );

          const chanAngle = Math.atan2(-hChan.dirY, hChan.dirX);
          const [cr, cg, cb] = activeLaserColor.rgb.map((v) => Math.round(v * 255));
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const rayAng = chanAngle + Math.PI * 0.5;
          const rayLen = 48 * hChan.weight;
          const grad = ctx.createLinearGradient(
            spotPxX - Math.cos(rayAng) * rayLen,
            spotPxY - Math.sin(rayAng) * rayLen,
            spotPxX + Math.cos(rayAng) * rayLen,
            spotPxY + Math.sin(rayAng) * rayLen
          );
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(
            0.5,
            `rgba(${cr}, ${cg}, ${cb}, ${(0.62 * hChan.weight).toFixed(3)})`
          );
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(
            spotPxX - Math.cos(rayAng) * rayLen,
            spotPxY - Math.sin(rayAng) * rayLen
          );
          ctx.lineTo(
            spotPxX + Math.cos(rayAng) * rayLen,
            spotPxY + Math.sin(rayAng) * rayLen
          );
          ctx.stroke();
          ctx.restore();
        }
        drawDirectLaserSpot(
          ctx,
          spotPxX,
          spotPxY,
          activeLaserColor.rgb,
          hits.length > 0 ? 0.65 : 1.0
        );
      }
    } else if (refKind === 'chatoyant_fibers') {
      const baseRad = (fiberRotationDeg * Math.PI) / 180;
      if (fiberSubkind === 'glass_cylinder_rod') {
        // Rys. 16a-c artykułu: pojedynczy przezroczysty pręcik szklany oświetlony ukośnie tworzy zamknięty stożek
        const tiltRad = (Math.max(8, benchConfig.beamTiltDeg || 24) * Math.PI) / 180;
        const arcRod = traceConicFiberArcOnScreen({
          tHatInput: [
            Math.cos(baseRad) * Math.sin(tiltRad),
            Math.sin(baseRad) * Math.sin(tiltRad),
            Math.cos(tiltRad),
          ],
          kIn: refBeam.uIn,
          probeXMm: refProbe.xMm,
          probeYMm: refProbe.yMm,
          screenDistanceMm: benchConfig.screenDistanceMm,
          angularSpreadRad: 0.85,
          strengthWeight: 0.96,
          sampleCount: 380,
        });
        drawGlowingConicPoints(
          ctx,
          arcRod.points,
          mmToPx,
          centerPxX,
          centerPxY,
          activeLaserColor.rgb,
          1.05
        );
        drawDirectLaserSpot(ctx, spotPxX, spotPxY, activeLaserColor.rgb, 0.88);
      } else {
        const fiberAnglesDeg =
          fiberSubkind === 'parallel_tubes'
            ? [0]
            : fiberSubkind === 'triple_grid_60'
            ? [0, 60, 120]
            : fiberSubkind === 'stamped_glass_rect'
            ? [0, 90]
            : [0, 60, 120];

        for (const offDeg of fiberAnglesDeg) {
          const a = baseRad + (offDeg * Math.PI) / 180;
          const arc = traceConicFiberArcOnScreen({
            tHatInput: [Math.cos(a), Math.sin(a), 0],
            kIn: refBeam.uIn,
            probeXMm: refProbe.xMm,
            probeYMm: refProbe.yMm,
            screenDistanceMm: benchConfig.screenDistanceMm,
            angularSpreadRad:
              fiberSubkind === 'stamped_glass_hex' || fiberSubkind === 'stamped_glass_rect'
                ? 0.42
                : 0.48,
            strengthWeight: stampedSphericalSourceMode ? 0.72 : 0.88,
            sampleCount: 340,
          });
          drawGlowingConicPoints(
            ctx,
            arc.points,
            mmToPx,
            centerPxX,
            centerPxY,
            activeLaserColor.rgb,
            0.95
          );
        }

        if (fiberSubkind === 'stamped_glass_hex' || fiberSubkind === 'stamped_glass_rect') {
          const [cr, cg, cb] = activeLaserColor.rgb.map((v) => Math.round(v * 255));
          const lobes = fiberSubkind === 'stamped_glass_rect' ? 4 : 6;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.translate(spotPxX, spotPxY);
          ctx.rotate(-baseRad + (lobes === 4 ? Math.PI / 4 : 0));
          const rCushion =
            benchConfig.screenDistanceMm *
            (stampedSphericalSourceMode ? 0.42 : 0.34) *
            mmToPx;
          ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${stampedSphericalSourceMode ? 0.62 : 0.45})`;
          ctx.lineWidth = stampedSphericalSourceMode ? 6.5 : 5.0;
          ctx.beginPath();
          for (let s = 0; s <= 180; s++) {
            const ang = (s / 180) * Math.PI * 2;
            const mod =
              lobes === 4
                ? 1 + 0.32 * Math.cos(4 * ang)
                : 1 + 0.22 * Math.cos(6 * ang);
            const px = rCushion * mod * Math.cos(ang);
            const py = rCushion * mod * Math.sin(ang);
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
        drawDirectLaserSpot(ctx, spotPxX, spotPxY, activeLaserColor.rgb, 0.6);
      }
    } else {
      const rHit = Math.hypot(refProbe.xMm, refProbe.yMm);
      const radAngle = rHit > 1 ? Math.atan2(-refProbe.yMm, refProbe.xMm) : 0;
      const tangentX = -Math.sin(radAngle);
      const tangentY = Math.cos(radAngle);

      const arc = traceConicFiberArcOnScreen({
        tHatInput: [tangentX, tangentY, 0],
        kIn: refBeam.uIn,
        probeXMm: refProbe.xMm,
        probeYMm: refProbe.yMm,
        screenDistanceMm: benchConfig.screenDistanceMm,
        angularSpreadRad: 0.65,
        strengthWeight: 0.92,
        sampleCount: 380,
      });

      if (cdMedium === 'magnetic_fluid') {
        drawGlowingConicPoints(
          ctx,
          arc.points,
          mmToPx,
          centerPxX,
          centerPxY,
          activeLaserColor.rgb,
          1.05
        );
      } else {
        const groovePitchUm = 1.6;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawGlowingConicPoints(
          ctx,
          arc.points,
          mmToPx,
          centerPxX,
          centerPxY,
          activeLaserColor.rgb,
          0.25
        );

        const dirScreenAngle = Math.atan2(-tangentY, tangentX) + Math.PI * 0.5;
        const ux = Math.cos(dirScreenAngle);
        const uy = Math.sin(dirScreenAngle);

        if (benchConfig.laserColorId === 'white') {
          for (const order of [-2, -1, 1, 2]) {
            const orderWeight = Math.abs(order) === 1 ? 0.85 : 0.45;
            for (let nm = 405; nm <= 675; nm += 6) {
              const sinThetaM = (Math.abs(order) * (nm * 0.001)) / groovePitchUm;
              if (sinThetaM >= 0.92) continue;
              const thetaM = Math.asin(sinThetaM);
              const distMm =
                Math.sign(order) *
                benchConfig.screenDistanceMm *
                Math.tan(thetaM) *
                0.72;
              const px = spotPxX + ux * distMm * mmToPx;
              const py = spotPxY + uy * distMm * mmToPx;
              ctx.fillStyle = wavelengthToRgbCss(nm, 0.36 * orderWeight);
              ctx.beginPath();
              ctx.arc(px, py, 6.0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        } else {
          const lambdaUm = activeLaserColor.wavelengthNm * 0.001;
          for (const order of [-2, -1, 1, 2]) {
            const sinThetaM = (Math.abs(order) * lambdaUm) / groovePitchUm;
            if (sinThetaM >= 0.94) continue;
            const thetaM = Math.asin(sinThetaM);
            const distMm =
              Math.sign(order) *
              benchConfig.screenDistanceMm *
              Math.tan(thetaM) *
              0.72;
            const px = spotPxX + ux * distMm * mmToPx;
            const py = spotPxY + uy * distMm * mmToPx;
            drawDirectLaserSpot(
              ctx,
              px,
              py,
              activeLaserColor.rgb,
              Math.abs(order) === 1 ? 0.82 : 0.45
            );
          }
        }
        ctx.restore();
      }
      drawDirectLaserSpot(ctx, spotPxX, spotPxY, activeLaserColor.rgb, 0.82);
    }
  }, [
    benchMode,
    benchConfig,
    magnets,
    onGlass,
    isInteracting,
    spotAnalysis,
    activeLaserColor,
    gridXY,
    refKind,
    fiberSubkind,
    fiberRotationDeg,
    cdMedium,
    refProbe,
    soapModeFig2,
    stampedSphericalSourceMode,
  ]);

  const updateRefProbeFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = refSampleCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
    let xMm = -100 + (px / canvas.width) * 200;
    let yMm = -100 + (py / canvas.height) * 200;
    const maxR = FERROCELL_RADIUS_MM - 4;
    const r = Math.hypot(xMm, yMm);
    if (r > maxR) {
      xMm = (xMm / r) * maxR;
      yMm = (yMm / r) * maxR;
    }
    setRefProbe({
      xMm: Math.round(xMm * 10) / 10,
      yMm: Math.round(yMm * 10) / 10,
    });
  };

  const upperSquareMaxClass =
    benchMode === 'ferrocell_bench'
      ? 'max-w-[min(100%,calc(100cqh-304px))]'
      : 'max-w-[min(100%,calc(100cqh-146px))]';

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col lg:flex-row items-stretch gap-3 p-2.5 overflow-y-auto lg:overflow-hidden">
      {/* SCENA GŁÓWNA ŁAWY LASEROWEJ */}
      <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">
        {/* Górny rząd: 1. Widok płytki z celownikiem lasera + 2. Obraz na płaskim ekranie z tyłu */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full flex-1 min-h-0 items-center justify-items-center">
          {benchMode === 'ferrocell_bench' ? (
            <FerrocellCanvas
              magnets={magnets}
              selectedMagnetId={selectedMagnetId}
              onSelectMagnet={setSelectedMagnetId}
              onUpdateMagnet={handleUpdateMagnet}
              onSetMagnets={handleSetMagnets}
              onInteractionChange={setIsInteracting}
              grid={gridXY}
              optics={cellOptics}
              snapEnabled={snapEnabled}
              plane="xy"
              caption="1. Płytka soczewki — kliknij lub przesuń celownik lasera"
              compact
              maxSizeClass={upperSquareMaxClass}
              laserProbe={{
                xMm: benchConfig.probeXMm,
                yMm: benchConfig.probeYMm,
                colorHex: activeLaserColor.hex,
                coreHex: activeLaserColor.coreHex,
                inPlaneNeedleAngleDeg: spotAnalysis.inPlaneNeedleAngleDeg,
                chainAlignment: spotAnalysis.chainAlignment,
                beamTiltDeg: benchConfig.beamTiltDeg,
                beamAzimuthDeg: benchConfig.beamAzimuthDeg,
                hideLeds: !benchConfig.ambientLedRingOn,
                isBlocked: spotAnalysis.isBlockedByMagnet,
                onMoveProbe: (xMm, yMm) => {
                  setActiveScenarioId('custom');
                  updateBench({ probeXMm: xMm, probeYMm: yMm });
                },
              }}
            />
          ) : (
            <div className="flex flex-col items-center justify-center w-full h-full min-h-0 gap-1.5">
              <span className="text-xs font-medium text-slate-400 tracking-wide whitespace-nowrap shrink-0 select-none">
                {refKind === 'soap_foam'
                  ? '1. Piana mydlana między szybkami — najedź plamką na kanalik'
                  : refKind === 'chatoyant_fibers'
                  ? '1. Siatka włókien i rurek na ławie — zjawisko kociego oka'
                  : cdMedium === 'cd_tracks'
                  ? '1. Płyta kompaktowa — równe koncentryczne ścieżki'
                  : '1. Ciecz magnetyczna — nieregularne warstwy mikroigieł'}
              </span>
              <div
                className={`relative aspect-square w-full ${upperSquareMaxClass} mx-auto bg-slate-950 rounded-2xl border border-slate-800/80 overflow-hidden`}
              >
                <canvas
                  ref={refSampleCanvasRef}
                  width={560}
                  height={560}
                  onPointerDown={(e) => {
                    refDraggingRef.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    updateRefProbeFromEvent(e);
                  }}
                  onPointerMove={(e) => {
                    if (!refDraggingRef.current) return;
                    updateRefProbeFromEvent(e);
                  }}
                  onPointerUp={(e) => {
                    refDraggingRef.current = false;
                    try {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    } catch {
                      // bezpieczne zwolnienie
                    }
                  }}
                  onPointerCancel={() => {
                    refDraggingRef.current = false;
                  }}
                  className="w-full h-full block touch-none cursor-crosshair"
                />
              </div>
            </div>
          )}

          {/* PRAWY PŁASKI EKRAN RZUTOWY ZA PRÓBKĄ */}
          <div className="flex flex-col items-center justify-center w-full h-full min-h-0 gap-1.5">
            <span className="text-xs font-medium text-slate-400 tracking-wide whitespace-nowrap shrink-0 select-none">
              {benchMode === 'ferrocell_bench' && benchConfig.combinedThroughCellView
                ? '2. Widok z przodu przez soczewkę na rozświetlony ekran z tyłu'
                : `2. Płaski ekran z tyłu za płytką (odległość ${benchConfig.screenDistanceMm} mm)`}
            </span>
            <div
              className={`relative aspect-square w-full ${upperSquareMaxClass} mx-auto bg-slate-950 rounded-2xl border border-slate-800/80 overflow-hidden`}
            >
              <canvas
                ref={screenCanvasRef}
                data-testid="laser-projection-screen"
                width={560}
                height={560}
                className="w-full h-full block"
              />
              {benchMode === 'ferrocell_bench' && spotAnalysis.isBlockedByMagnet && (
                <div className="pointer-events-none absolute inset-x-4 bottom-4 rounded-lg border border-amber-500/40 bg-slate-950/90 px-3 py-2 text-center text-xs text-amber-200">
                  Wiązka lasera trafia w nieprzezroczysty metal magnesu i nie dociera do ekranu.
                  Przesuń celownik na czyste szkło obok magnesu lub w otwór pierścienia.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Dolny pas (widoczny dla soczewki): 3. Podgląd przestrzenny stożka światła z boku + mikroskop mikroigieł */}
        {benchMode === 'ferrocell_bench' ? (
          <div className="w-full shrink-0 flex flex-col gap-1">
            <div className="w-full h-[156px] bg-slate-950 border border-slate-800/85 rounded-xl overflow-hidden">
              <canvas
                ref={benchSchematicCanvasRef}
                data-testid="laser-spatial-schematic"
                width={960}
                height={180}
                className="w-full h-full block"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs text-slate-400 px-1">
              <span className="text-sky-300 font-medium">{spotAnalysis.regimeLabel}</span>
              <span className="text-slate-400 truncate max-w-full">
                {spotAnalysis.mechanismSummary}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-400 px-2 py-1 shrink-0">
            {refKind === 'soap_foam' && (
              <span>
                Najedź wiązką na pojedynczy kanalik piany, aby zobaczyć okrąg okołolaserowy i pojedynczą smugę prostopadłą do kanalika, albo w potrójny węzeł Plateau (120°), gdzie trzy błonki składają trzy okręgi i sześcioramienną gwiazdę.
              </span>
            )}
            {refKind === 'chatoyant_fibers' && (
              <span>
                Światło rozprasza się zawsze prostopadle do osi rurek i żyłek; pochylenie kąta wiązki wygina prostą smugę kociego oka w łuk stożkowy.
              </span>
            )}
            {refKind === 'compact_disc' && (
              <span>
                Przełącz barwę lasera na białą: stały odstęp ścieżek płyty rozszczepia światło na tęczowe rzędy, a nieregularne warstwy mikroigieł w cieczy dają gładki łuk bez tęczy.
              </span>
            )}
          </div>
        )}
      </div>

      {/* PRAWY PANEL STEROWANIA ŁAWĄ LASEROWĄ */}
      <aside className="w-full lg:w-72 shrink-0 bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col gap-2.5 lg:overflow-y-auto">
        {/* 1. Szybkie kroki kąta mikroigieł (od okręgu i paraboli po prostą smugę i brak pola) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">
              Przekroje stożka światła
            </span>
            {benchMode === 'reference_structures' && (
              <button
                type="button"
                onClick={() => setBenchMode('ferrocell_bench')}
                className="text-[11px] text-sky-300 hover:text-sky-200 font-medium whitespace-nowrap"
              >
                Wróć do soczewki
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1">
            {LASER_QUICK_SCENARIOS.slice(0, 6).map((sc) => {
              const active =
                benchMode === 'ferrocell_bench' && activeScenarioId === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleSelectScenario(sc.id)}
                  className={`py-1.5 px-1.5 rounded-lg border text-[11px] font-semibold transition whitespace-nowrap ${
                    active
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {sc.shortStepLabel}
                </button>
              );
            })}
          </div>

          <select
            id="laser-scenario-select"
            aria-label="Wybór doświadczenia na ławie laserowej"
            value={benchMode === 'ferrocell_bench' ? activeScenarioId : 'custom'}
            onChange={(e) => {
              if (e.target.value !== 'custom') {
                handleSelectScenario(e.target.value);
              }
            }}
            className="w-full h-8 rounded-lg bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-sky-400 focus:outline-none px-2 text-xs text-slate-200 truncate"
          >
            {activeScenarioId === 'custom' && (
              <option value="custom">Własne położenie plamki i magnesów</option>
            )}
            {Array.isArray(sharedMagnets) && sharedMagnets.length > 0 && (
              <option value="__live_table__">
                Układ przeniesiony ze Stołu Soczewki ({sharedMagnets.length})
              </option>
            )}
            <optgroup label="Kroki doświadczenia z laserem">
              {LASER_QUICK_SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.title}
                </option>
              ))}
            </optgroup>
            <optgroup label="Układy wielobiegunowe z laboratorium">
              {FERRO_EXPERIMENT_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        {/* 2. Sterowanie wiązką lasera i ekranem */}
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">Barwa wiązki lasera</span>
            <button
              type="button"
              title="Ustaw celownik w środku płytki (lub tuż obok środkowego pełnego magnesu, jeśli środek jest zasłonięty)"
              onClick={() => {
                if (benchMode === 'ferrocell_bench') {
                  setActiveScenarioId('custom');
                  if (
                    isLaserBeamClearOfMagnets(
                      0,
                      0,
                      magnets,
                      onGlass,
                      benchConfig.beamTiltDeg,
                      benchConfig.beamAzimuthDeg,
                      1.1
                    )
                  ) {
                    updateBench({ probeXMm: 0, probeYMm: 0 });
                  } else {
                    const target = findBestUnblockedLaserProbeForMagnets(
                      magnets,
                      onGlass,
                      benchConfig.beamTiltDeg,
                      benchConfig.beamAzimuthDeg
                    );
                    updateBench({
                      probeXMm: target.probeXMm,
                      probeYMm: target.probeYMm,
                    });
                  }
                } else if (refKind === 'soap_foam') {
                  setRefProbe({ xMm: 1.0, yMm: -16.0 });
                } else if (refKind === 'compact_disc') {
                  setRefProbe({ xMm: 0, yMm: -42 });
                } else {
                  setRefProbe({ xMm: 0, yMm: 0 });
                }
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 transition whitespace-nowrap"
            >
              <Crosshair className="w-3 h-3 text-sky-400" />
              Celuj w środek
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1">
            {LASER_COLOR_SPECS.map((sp) => {
              const active = benchConfig.laserColorId === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateBench({ laserColorId: sp.id })}
                  className={`py-1.5 px-1.5 rounded-lg border flex items-center justify-center gap-1.5 text-[11px] font-semibold transition whitespace-nowrap ${
                    active
                      ? 'bg-slate-800 border-sky-400 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: sp.hex }}
                  />
                  {sp.label}
                </button>
              );
            })}
          </div>

          {/* Odległość tylnego ekranu */}
          <div className="space-y-0.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="screen-dist-slider" className="text-slate-400">
                Odległość ekranu za płytką
              </label>
              <span className="font-mono tabular-nums text-slate-200">
                {benchConfig.screenDistanceMm} mm
              </span>
            </div>
            <input
              id="screen-dist-slider"
              type="range"
              min={20}
              max={250}
              step={5}
              value={benchConfig.screenDistanceMm}
              onChange={(e) =>
                updateBench({ screenDistanceMm: Number(e.target.value) })
              }
              className="w-full accent-sky-400"
            />
          </div>

          {/* Kąt padania wiązki lasera */}
          <div className="space-y-0.5">
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => updateBench({ beamTiltDeg: 0 })}
                title="Kliknij, aby wyprostować wiązkę prostopadle do szyby (0°)"
                className="text-slate-400 hover:text-slate-200 text-left"
              >
                Pochylenie wskaźnika lasera
              </button>
              <span className="font-mono tabular-nums text-sky-300">
                {benchConfig.beamTiltDeg}°
              </span>
            </div>
            <input
              type="range"
              aria-label="Kąt pochylenia wiązki lasera"
              min={0}
              max={52}
              step={1}
              value={benchConfig.beamTiltDeg}
              onChange={(e) => updateBench({ beamTiltDeg: Number(e.target.value) })}
              className="w-full accent-slate-400"
            />
          </div>

          {benchConfig.beamTiltDeg > 0 && (
            <div className="space-y-0.5">
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => updateBench({ beamAzimuthDeg: 0 })}
                  className="text-slate-400 hover:text-slate-200 text-left"
                >
                  Kierunek pochylenia wiązki
                </button>
                <span className="font-mono tabular-nums text-slate-300">
                  {benchConfig.beamAzimuthDeg}°
                </span>
              </div>
              <input
                type="range"
                aria-label="Kierunek pochylenia wiązki"
                min={0}
                max={355}
                step={5}
                value={benchConfig.beamAzimuthDeg}
                onChange={(e) =>
                  updateBench({ beamAzimuthDeg: Number(e.target.value) })
                }
                className="w-full accent-slate-400"
              />
            </div>
          )}

          {benchMode === 'ferrocell_bench' && (
            <div className="space-y-1.5 pt-0.5">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  aria-pressed={benchConfig.ambientLedRingOn}
                  title="W doświadczeniu z laserem diody wokół soczewki są zgaszone; możesz je włączyć pomocniczo, by podejrzeć rozetę pola"
                  onClick={() =>
                    updateBench({ ambientLedRingOn: !benchConfig.ambientLedRingOn })
                  }
                  className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                    benchConfig.ambientLedRingOn
                      ? 'bg-sky-500/15 border-sky-400/70 text-sky-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Diody obwodu: {benchConfig.ambientLedRingOn ? 'WŁ.' : 'WYŁ.'}
                </button>

                <button
                  type="button"
                  aria-pressed={benchConfig.combinedThroughCellView}
                  title="Patrzenie z przodu przez soczewkę na jasną kropkę lasera na tylnym ekranie"
                  onClick={() =>
                    updateBench({
                      combinedThroughCellView: !benchConfig.combinedThroughCellView,
                    })
                  }
                  className={`py-1.5 px-2 rounded-lg border text-[11px] font-medium transition whitespace-nowrap ${
                    benchConfig.combinedThroughCellView
                      ? 'bg-amber-500/20 border-amber-400/80 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Przez szkło: {benchConfig.combinedThroughCellView ? 'WŁ.' : 'WYŁ.'}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  aria-pressed={benchConfig.showGlassReflectionArc}
                  title="Wtórny łuk z wielokrotnego odbicia między szybkami przy pochylonym laserze (Rys. 2.12)"
                  onClick={() =>
                    updateBench({ showGlassReflectionArc: !benchConfig.showGlassReflectionArc })
                  }
                  className={`py-1 px-1.5 rounded-lg border text-[10.5px] font-medium transition whitespace-nowrap ${
                    benchConfig.showGlassReflectionArc
                      ? 'bg-sky-500/15 border-sky-400/70 text-sky-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Odbicie szkła
                </button>
                <button
                  type="button"
                  aria-pressed={Boolean(benchConfig.showIntensityRelief3D)}
                  title="Podgląd rzeźby natężenia 3D ekranu (Rys. 7c i Rys. 8c artykułu)"
                  onClick={() =>
                    updateBench({ showIntensityRelief3D: !benchConfig.showIntensityRelief3D })
                  }
                  className={`py-1 px-1.5 rounded-lg border text-[10.5px] font-medium transition whitespace-nowrap ${
                    benchConfig.showIntensityRelief3D
                      ? 'bg-cyan-500/20 border-cyan-400/75 text-cyan-100'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Rzeźba 3D
                </button>
                <button
                  type="button"
                  aria-pressed={Boolean(benchConfig.soapReferenceLineOn)}
                  title="Pozioma przerywana linia odniesienia z pionowej błonki mydlanej (skaczące smugi z 2016 r.)"
                  onClick={() =>
                    updateBench({ soapReferenceLineOn: !benchConfig.soapReferenceLineOn })
                  }
                  className={`py-1 px-1.5 rounded-lg border text-[10.5px] font-medium transition whitespace-nowrap ${
                    benchConfig.soapReferenceLineOn
                      ? 'bg-amber-500/20 border-amber-400/75 text-amber-100'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Linia błonki
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 3. Źródło pola na ławie: Magnesy trwałe albo jednorodna Cewka Helmholtza 3D */}
        {benchMode === 'ferrocell_bench' && (
          <div className="pt-2 border-t border-slate-800 space-y-2">
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => updateBench({ fieldSourceMode: 'permanent_magnets' })}
                className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold transition ${
                  benchConfig.fieldSourceMode !== 'helmholtz_coil'
                    ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Magnesy trwałe
              </button>
              <button
                type="button"
                onClick={() => updateBench({ fieldSourceMode: 'helmholtz_coil' })}
                className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold transition ${
                  benchConfig.fieldSourceMode === 'helmholtz_coil'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Cewka Helmholtza
              </button>
            </div>

            {benchConfig.fieldSourceMode === 'helmholtz_coil' ? (
              <div className="space-y-2 rounded-lg bg-slate-950/90 border border-amber-500/30 p-2.5">
                <div className="text-[11px] text-amber-200 font-semibold">
                  Jednorodne pole 3D bez zasłaniania wiązki (Rys. 4, 6 i 7)
                </div>

                <div className="space-y-0.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Indukcja cewki</span>
                    <span className="font-mono text-amber-300">
                      {benchConfig.helmholtzFieldGauss ?? 600} G
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1000}
                    step={10}
                    value={benchConfig.helmholtzFieldGauss ?? 600}
                    onChange={(e) =>
                      updateBench({ helmholtzFieldGauss: Number(e.target.value) })
                    }
                    className="w-full accent-amber-400"
                  />
                </div>

                <div className="space-y-0.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Kąt pola względem lasera</span>
                    <span className="font-mono text-sky-300">
                      {benchConfig.helmholtzTiltDeg ?? 15}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={90}
                    step={1}
                    value={benchConfig.helmholtzTiltDeg ?? 15}
                    onChange={(e) =>
                      updateBench({ helmholtzTiltDeg: Number(e.target.value) })
                    }
                    className="w-full accent-sky-400"
                  />
                  <div className="grid grid-cols-6 gap-1 pt-0.5">
                    {[0, 10, 25, 35, 50, 90].map((deg) => (
                      <button
                        key={deg}
                        type="button"
                        onClick={() => updateBench({ helmholtzTiltDeg: deg })}
                        className={`py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                          (benchConfig.helmholtzTiltDeg ?? 15) === deg
                            ? 'bg-sky-500/25 border-sky-400 text-sky-100'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {deg}°
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Obrót kierunku pola</span>
                    <span className="font-mono text-slate-300">
                      {benchConfig.helmholtzAzimuthDeg ?? 0}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={355}
                    step={5}
                    value={benchConfig.helmholtzAzimuthDeg ?? 0}
                    onChange={(e) =>
                      updateBench({ helmholtzAzimuthDeg: Number(e.target.value) })
                    }
                    className="w-full accent-slate-400"
                  />
                </div>

                <div className="text-[10.5px] text-slate-400 leading-snug pt-1 border-t border-slate-800">
                  Pomiar z krążka Airy’ego przy 0°: grubość mikrokolumny magnetytu ok.{' '}
                  <span className="text-emerald-300 font-semibold">
                    {spotAnalysis.needleDiameterUm.toFixed(1)} µm
                  </span>
                  {spotAnalysis.axialRingRadiiMm[0]
                    ? ` (pierwszy pierścień w promieniu ${spotAnalysis.axialRingRadiiMm[0].radiusMm.toFixed(1)} mm na ekranie)`
                    : ''}
                  .
                </div>
              </div>
            ) : (
              <>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">Magnesy przy płytce</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-pressed={onGlass}
                  title={
                    onGlass
                      ? 'Magnes przytknięty bezpośrednio do szyby'
                      : 'Magnes odsunięty o kilka milimetrów za szybę (szersza strefa nachylonych igieł)'
                  }
                  onClick={() => setOnGlass((v) => !v)}
                  className={`px-2 py-0.5 rounded border text-[11px] font-medium transition whitespace-nowrap ${
                    onGlass
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {onGlass ? 'Przy szkle' : 'Odsunięty'}
                </button>
                <button
                  type="button"
                  aria-pressed={snapEnabled}
                  title="Fizyczne łączenie i odpychanie magnesów"
                  onClick={() => setSnapEnabled((s) => !s)}
                  className={`p-1 rounded border transition ${
                    snapEnabled
                      ? 'bg-emerald-500/20 border-emerald-400/80 text-emerald-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <Magnet className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-1">
              {SHAPES.map((sh) => (
                <button
                  key={sh.id}
                  type="button"
                  aria-label={`Dodaj: ${sh.label}`}
                  title={`Dodaj: ${sh.label}`}
                  onClick={() => handleAddShape(sh.id)}
                  className="h-8.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-600 text-slate-200 flex items-center justify-center transition"
                >
                  <ShapeSvgIcon shape={sh.id} />
                </button>
              ))}
              <button
                type="button"
                aria-label="Zdejmij magnesy z ławy"
                title="Zdejmij wszystkie magnesy (sprawdź samą plamkę lasera bez pola)"
                onClick={() => {
                  setActiveScenarioId('custom');
                  setMagnets([]);
                  setSelectedMagnetId(null);
                }}
                className="h-8.5 rounded-lg bg-slate-950 hover:bg-red-950/60 border border-slate-800 hover:border-red-700/70 text-slate-400 hover:text-red-200 flex items-center justify-center transition"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {selectedMagnet && (
              <div className="pt-1.5 space-y-2">
                <div className="flex items-center gap-1">
                  {(
                    [
                      { label: 'Poziomo', mode: 'sideways' as MagnetOrientationMode },
                      { label: 'Pionowo', mode: 'diametric' as MagnetOrientationMode },
                      { label: 'Biegunem', mode: 'polar' as MagnetOrientationMode },
                    ]
                  ).map((opt) => (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() =>
                        handleUpdateMagnet(selectedMagnet.id, { orientation: opt.mode })
                      }
                      className={`flex-1 h-7.5 px-1 rounded-lg border text-[11px] font-semibold flex items-center justify-center transition whitespace-nowrap ${
                        selectedMagnet.orientation === opt.mode
                          ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}

                  <button
                    type="button"
                    title="Odwróć bieguny magnesu"
                    onClick={() =>
                      handleUpdateMagnet(selectedMagnet.id, {
                        polaritySign: (selectedMagnet.polaritySign * -1) as 1 | -1,
                      })
                    }
                    className="w-7.5 h-7.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-sky-300 flex items-center justify-center shrink-0 transition"
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    title="Usuń zaznaczony magnes"
                    onClick={handleDeleteSelected}
                    className="w-7.5 h-7.5 rounded-lg bg-red-950/60 hover:bg-red-900/80 border border-red-800/70 text-red-200 flex items-center justify-center shrink-0 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 shrink-0" title="Remanencja fizyczna magnesu Br">
                    Br
                  </span>
                  <input
                    type="range"
                    aria-label="Remanencja magnesu w gausach"
                    min={1000}
                    max={14500}
                    step={100}
                    value={selectedMagnet.remanenceGauss}
                    onChange={(e) =>
                      handleUpdateMagnet(selectedMagnet.id, {
                        remanenceGauss: Number(e.target.value),
                      })
                    }
                    className="flex-1 min-w-0 accent-amber-400"
                  />
                  <span className="w-13 text-right font-mono tabular-nums text-[11px] text-amber-200">
                    {selectedMagnet.remanenceGauss} G
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    title="Obrót magnesu (kliknij, aby wyzerować)"
                    onClick={() => handleUpdateMagnet(selectedMagnet.id, { angleDeg: 0 })}
                    className="text-slate-400 hover:text-white shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    aria-label="Kąt obrotu magnesu"
                    min={0}
                    max={355}
                    step={5}
                    value={selectedMagnet.angleDeg}
                    onChange={(e) =>
                      handleUpdateMagnet(selectedMagnet.id, {
                        angleDeg: Number(e.target.value),
                      })
                    }
                    className="flex-1 min-w-0 accent-slate-400"
                  />
                  <span className="w-11 text-right font-mono tabular-nums text-[11px] text-slate-300">
                    {selectedMagnet.angleDeg}°
                  </span>
                </div>
              </div>
            )}
              </>
            )}
          </div>
        )}

        {/* 4. Opcjonalna rozwijana sekcja porównań optycznych z artykułu (piana mydlana, żyłki, płyta) */}
        <div className="pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={() => {
              const nextOpen = !showComparisonsPanel;
              setShowComparisonsPanel(nextOpen);
              if (!nextOpen && benchMode === 'reference_structures') {
                setBenchMode('ferrocell_bench');
              }
            }}
            className="w-full flex items-center justify-between text-xs text-slate-400 hover:text-slate-200 py-0.5 transition"
          >
            <span>Porównania z artykułu (piana, żyłki, płyta)</span>
            {showComparisonsPanel ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>

          {showComparisonsPanel && (
            <div className="pt-2 space-y-2">
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'soap_foam' as ReferenceStructureKind, label: 'Piana' },
                    { id: 'chatoyant_fibers' as ReferenceStructureKind, label: 'Żyłki' },
                    { id: 'compact_disc' as ReferenceStructureKind, label: 'Płyta' },
                  ]
                ).map((item) => {
                  const active =
                    benchMode === 'reference_structures' && refKind === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectReferenceKind(item.id)}
                      className={`py-1.5 px-2 rounded-lg border text-xs font-semibold transition whitespace-nowrap ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {benchMode === 'reference_structures' && refKind === 'soap_foam' && (
                <div className="grid grid-cols-2 gap-1 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setSoapModeFig2(false)}
                    className={`py-1 px-1.5 rounded-md border text-[10.5px] font-medium ${
                      !soapModeFig2
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    Węzeł 120° (Rys. 3)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSoapModeFig2(true)}
                    className={`py-1 px-1.5 rounded-md border text-[10.5px] font-medium ${
                      soapModeFig2
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    Kanał 4° (Rys. 2)
                  </button>
                </div>
              )}

              {benchMode === 'reference_structures' && refKind === 'chatoyant_fibers' && (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        { id: 'parallel_tubes' as FiberSampleSubkind, label: 'Rurki równoległe' },
                        { id: 'triple_grid_60' as FiberSampleSubkind, label: 'Siatka 3× (60°)' },
                        { id: 'stamped_glass_hex' as FiberSampleSubkind, label: 'Tłoczone 6-kąt (Rys. 18)' },
                        { id: 'stamped_glass_rect' as FiberSampleSubkind, label: 'Tłoczone 4-kąt (Rys. 18)' },
                        { id: 'glass_cylinder_rod' as FiberSampleSubkind, label: 'Pręcik szklany 3D (Rys. 16)' },
                      ]
                    ).map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setFiberSubkind(sub.id)}
                        className={`py-1 px-1.5 rounded-md border text-[10.5px] font-medium transition whitespace-nowrap ${
                          fiberSubkind === sub.id
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>
                  {(fiberSubkind === 'stamped_glass_hex' ||
                    fiberSubkind === 'stamped_glass_rect') && (
                    <label className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-slate-950 border border-slate-800 text-[10.5px] cursor-pointer">
                      <span className="text-slate-300">Źródło sferyczne za płytką (Rys. 18e–f)</span>
                      <input
                        type="checkbox"
                        checked={stampedSphericalSourceMode}
                        onChange={(e) => setStampedSphericalSourceMode(e.target.checked)}
                        className="accent-amber-400"
                      />
                    </label>
                  )}
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Obrót włókien</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {fiberRotationDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    step={2}
                    value={fiberRotationDeg}
                    onChange={(e) => setFiberRotationDeg(Number(e.target.value))}
                    className="w-full accent-sky-400"
                  />
                </div>
              )}

              {benchMode === 'reference_structures' && refKind === 'compact_disc' && (
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setCdMedium('cd_tracks')}
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold transition whitespace-nowrap ${
                      cdMedium === 'cd_tracks'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Ścieżki płyty
                  </button>
                  <button
                    type="button"
                    onClick={() => setCdMedium('magnetic_fluid')}
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold transition whitespace-nowrap ${
                      cdMedium === 'magnetic_fluid'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Ciecz z igłami
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
