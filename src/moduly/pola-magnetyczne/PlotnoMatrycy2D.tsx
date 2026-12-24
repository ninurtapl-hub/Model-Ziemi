import React, { useEffect, useRef, useCallback } from 'react';
import {
  MagnetItem,
  MatrixFieldGrid,
  ContourSegment,
  SurfaceRenderStyle,
} from './poleMagnetyczne2D';

export type MatrixPlacementType =
  | 'rect_right'
  | 'rect_up'
  | 'circle_ns'
  | 'z_red'
  | 'z_blue';

interface Canvas2DProps {
  magnets: MagnetItem[];
  selectedMagnetId: string | null;
  onSelectMagnet: (id: string | null) => void;
  onUpdateMagnet: (id: string, patch: Partial<MagnetItem>) => void;
  grid: MatrixFieldGrid;
  levels: number[];
  segments: ContourSegment[];
  surfaceStyle: SurfaceRenderStyle;
  pendingMagnetType?: MatrixPlacementType | null;
  onPlacePendingMagnet?: (type: MatrixPlacementType, xMm: number, yMm: number) => void;
  onCancelPendingMagnet?: () => void;
}

const LOGICAL_HEIGHT = 800;
const LOGICAL_WIDTH = 1600;
const RENDER_SCALE = 1.5;
const BACKING_WIDTH = Math.round(LOGICAL_WIDTH * RENDER_SCALE);
const BACKING_HEIGHT = Math.round(LOGICAL_HEIGHT * RENDER_SCALE);

/**
 * Wyznacza barwę piksela w matrycy dla trybu kolorowych pasm izolinii.
 */
function computeUnifiedPixelRGB(
  bandIdx: number,
  totalBands: number,
  polarity: number
): [number, number, number] {
  const safeBands = Math.max(2, totalBands);
  const uBand = Math.max(0, Math.min(1, bandIdx / (safeBands - 1)));
  const zebra = bandIdx % 2 === 0 ? 1.06 : 0.94;

  const redWeight = Math.max(0, polarity);
  const blueWeight = Math.max(0, -polarity);
  const neutralBridge = 1 - Math.min(1, Math.abs(polarity) * 1.15);

  const baseR = 14 + uBand * (36 + redWeight * 182 + neutralBridge * 16);
  const baseG = 18 + uBand * (50 + neutralBridge * 105 + blueWeight * 52 + redWeight * 24);
  const baseB = 38 + uBand * (64 + blueWeight * 170 + neutralBridge * 72);

  return [
    Math.min(255, Math.round(baseR * zebra)),
    Math.min(255, Math.round(baseG * zebra)),
    Math.min(255, Math.round(baseB * zebra)),
  ];
}

export const Canvas2D: React.FC<Canvas2DProps> = ({
  magnets,
  selectedMagnetId,
  onSelectMagnet,
  onUpdateMagnet,
  grid,
  levels,
  segments,
  surfaceStyle,
  pendingMagnetType = null,
  onPlacePendingMagnet,
  onCancelPendingMagnet,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tempBandCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoverCoordsRef = useRef<{ px: number; py: number } | null>(null);
  const draggingRef = useRef<{
    id: string;
    mode: 'move' | 'rotate';
    offsetX: number;
    offsetY: number;
  } | null>(null);

  useEffect(() => {
    const drag = draggingRef.current;
    if (drag && !magnets.some((m) => m.id === drag.id)) {
      draggingRef.current = null;
    }
  }, [magnets]);

  const worldToCanvas = useCallback(
    (xMm: number, yMm: number, width: number, height: number): [number, number] => {
      const px = ((xMm - grid.minX) / (grid.maxX - grid.minX)) * width;
      const py = ((yMm - grid.minY) / (grid.maxY - grid.minY)) * height;
      return [px, py];
    },
    [grid.minX, grid.maxX, grid.minY, grid.maxY]
  );

  const canvasToWorld = useCallback(
    (px: number, py: number, width: number, height: number): [number, number] => {
      const xMm = grid.minX + (px / width) * (grid.maxX - grid.minX);
      const yMm = grid.minY + (py / height) * (grid.maxY - grid.minY);
      return [xMm, yMm];
    },
    [grid.minX, grid.maxX, grid.minY, grid.maxY]
  );

  const renderScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = LOGICAL_WIDTH;
    const height = LOGICAL_HEIGHT;
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);

    // 1. Tło stołu: kolorowe pasma izolinii albo głęboki granat
    if (surfaceStyle === 'colored_bands' && levels.length >= 2) {
      const offCols = grid.cols;
      const offRows = grid.rows;
      const imgData = ctx.createImageData(offCols, offRows);
      const data = imgData.data;
      const logArr = grid.logMag;
      const polArr = grid.polarityBalance;
      const nLev = levels.length;

      for (let i = 0; i < logArr.length; i++) {
        const val = logArr[i];
        let lo = 0;
        let hi = nLev - 1;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          if (val >= levels[mid]) {
            lo = mid + 1;
          } else {
            hi = mid - 1;
          }
        }
        const bandIdx = Math.max(0, Math.min(nLev - 1, lo));
        const [r, g, b] = computeUnifiedPixelRGB(bandIdx, nLev, polArr[i]);
        const p = i * 4;
        data[p] = r;
        data[p + 1] = g;
        data[p + 2] = b;
        data[p + 3] = 255;
      }

      if (!tempBandCanvasRef.current) {
        tempBandCanvasRef.current = document.createElement('canvas');
      }
      const tempCanvas = tempBandCanvasRef.current;
      if (tempCanvas.width !== offCols || tempCanvas.height !== offRows) {
        tempCanvas.width = offCols;
        tempCanvas.height = offRows;
      }
      const tempCtx = tempCanvas.getContext('2d');
      if (tempCtx) {
        tempCtx.putImageData(imgData, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(tempCanvas, 0, 0, width, height);
      }
    } else {
      ctx.fillStyle = '#141428';
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Izolinie matrycy rysowane pod igłami kompasowymi
    if (segments.length > 0) {
      ctx.beginPath();
      for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        const [x1, y1] = worldToCanvas(s.x1, s.y1, width, height);
        const [x2, y2] = worldToCanvas(s.x2, s.y2, width, height);
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }

      ctx.strokeStyle =
        surfaceStyle === 'playmagnet_white'
          ? 'rgba(235, 236, 245, 0.88)'
          : 'rgba(255, 255, 255, 0.76)';
      ctx.lineWidth = 0.55;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // 3. Igły kompasowe rysowane nad izoliniami na równomiernej siatce 44x22
    if (magnets.length > 0 && grid.cols >= 2 && grid.rows >= 2) {
      const needleCountY = 22;
      const needleCountX = Math.round(needleCountY * (width / height));
      const needleHalfLen = 8.0;
      const headLen = 4.8;
      const barbAngle = 0.50;
      const maxColIdx = grid.cols - 1;
      const maxRowIdx = grid.rows - 1;

      const tailColor =
        surfaceStyle === 'playmagnet_white' ? '#1E90FF' : '#38BDF8';
      const headColor =
        surfaceStyle === 'playmagnet_white' ? '#FF0000' : '#FF3B3B';

      ctx.lineWidth = 1.15;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const bluePath = new Path2D();
      const redPath = new Path2D();

      for (let r = 0; r < needleCountY; r++) {
        const v = (r + 0.5) / needleCountY;
        const yMm = grid.minY + v * (grid.maxY - grid.minY);
        const fy = v * maxRowIdx;
        const r0 = Math.min(maxRowIdx - 1, Math.max(0, Math.floor(fy)));
        const ty = fy - r0;
        const row0 = r0 * grid.cols;
        const row1 = (r0 + 1) * grid.cols;

        for (let c = 0; c < needleCountX; c++) {
          const u = (c + 0.5) / needleCountX;
          const xMm = grid.minX + u * (grid.maxX - grid.minX);
          const fx = u * maxColIdx;
          const c0 = Math.min(maxColIdx - 1, Math.max(0, Math.floor(fx)));
          const tx = fx - c0;

          const i00 = row0 + c0;
          const i10 = i00 + 1;
          const i01 = row1 + c0;
          const i11 = i01 + 1;

          const vx0 = grid.vx[i00] + (grid.vx[i10] - grid.vx[i00]) * tx;
          const vx1 = grid.vx[i01] + (grid.vx[i11] - grid.vx[i01]) * tx;
          const vx = vx0 + (vx1 - vx0) * ty;

          const vy0 = grid.vy[i00] + (grid.vy[i10] - grid.vy[i00]) * tx;
          const vy1 = grid.vy[i01] + (grid.vy[i11] - grid.vy[i01]) * tx;
          const vy = vy0 + (vy1 - vy0) * ty;

          const speed = Math.hypot(vx, vy);
          if (speed < 1e-9) continue;

          const [cx, cy] = worldToCanvas(xMm, yMm, width, height);
          const ux = vx / speed;
          const uy = vy / speed;

          const tailX = cx - ux * needleHalfLen;
          const tailY = cy - uy * needleHalfLen;
          const tipX = cx + ux * needleHalfLen;
          const tipY = cy + uy * needleHalfLen;

          bluePath.moveTo(tailX, tailY);
          bluePath.lineTo(cx, cy);

          redPath.moveTo(cx, cy);
          redPath.lineTo(tipX, tipY);

          const angle = Math.atan2(uy, ux);
          redPath.moveTo(
            tipX - headLen * Math.cos(angle - barbAngle),
            tipY - headLen * Math.sin(angle - barbAngle)
          );
          redPath.lineTo(tipX, tipY);
          redPath.lineTo(
            tipX - headLen * Math.cos(angle + barbAngle),
            tipY - headLen * Math.sin(angle + barbAngle)
          );
        }
      }

      ctx.strokeStyle = tailColor;
      ctx.stroke(bluePath);

      ctx.strokeStyle = headColor;
      ctx.stroke(redPath);
    }

    // 4. Wyraziste znaczniki magnesów na stole
    for (let i = 0; i < magnets.length; i++) {
      const m = magnets[i];
      const isSelected = m.id === selectedMagnetId;
      const [cx, cy] = worldToCanvas(m.x, m.y, width, height);

      ctx.save();
      ctx.translate(cx, cy);

      if (m.kind === 'rect_ns') {
        const rad = (m.angleDeg * Math.PI) / 180;
        ctx.rotate(rad);

        const rectW = 26;
        const rectH = 12;
        const halfW = rectW / 2;
        const halfH = rectH / 2;

        if (isSelected) {
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.8;
          ctx.strokeRect(-halfW - 3, -halfH - 3, rectW + 6, rectH + 6);
        }

        // Niebieska połówka S (-X)
        ctx.fillStyle = '#002BFF';
        ctx.fillRect(-halfW, -halfH, halfW, rectH);

        // Czerwona połówka N (+X)
        ctx.fillStyle = '#FF0000';
        ctx.fillRect(0, -halfH, halfW, rectH);

        // Linia podziału biegunów
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(0, -halfH);
        ctx.lineTo(0, halfH);
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-halfW, -halfH, rectW, rectH);

        if (isSelected) {
          const handleDist = halfW + 12;
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(halfW, 0);
          ctx.lineTo(handleDist, 0);
          ctx.stroke();

          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(handleDist, 0, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (m.kind === 'circle_ns') {
        const rad = (m.angleDeg * Math.PI) / 180;
        ctx.rotate(rad);

        const radius = 9.0;

        if (isSelected) {
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, radius + 3.5, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Lewa półkula: niebieski biegun S (-X)
        ctx.fillStyle = '#002BFF';
        ctx.beginPath();
        ctx.arc(0, 0, radius, Math.PI * 0.5, Math.PI * 1.5);
        ctx.closePath();
        ctx.fill();

        // Prawa półkula: czerwony biegun N (+X)
        ctx.fillStyle = '#FF0000';
        ctx.beginPath();
        ctx.arc(0, 0, radius, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.closePath();
        ctx.fill();

        // Linia podziału biegunów
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(0, -radius);
        ctx.lineTo(0, radius);
        ctx.stroke();

        // Biała obwódka okręgu
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();

        if (isSelected) {
          const handleDist = radius + 12;
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(radius, 0);
          ctx.lineTo(handleDist, 0);
          ctx.stroke();

          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(handleDist, 0, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Pionowy magnes w osi Z: czerwone lub niebieskie koło z białą obwódką
        const isRedIn = m.verticalPole === 'RED_IN';
        const radius = 7.2;

        if (isSelected) {
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, radius + 3.8, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = isRedIn ? '#FF0000' : '#0000FF';
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.75;
        ctx.stroke();
      }

      ctx.restore();
    }
  }, [
    grid,
    levels,
    magnets,
    segments,
    selectedMagnetId,
    surfaceStyle,
    worldToCanvas,
  ]);

  useEffect(() => {
    renderScene();
  }, [renderScene]);

  const renderCursorOverlay = useCallback(() => {
    const overlay = overlayCanvasRef.current;
    if (!overlay) return;
    const ctx = overlay.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    if (!pendingMagnetType || !hoverCoordsRef.current) return;

    const { px, py } = hoverCoordsRef.current;
    ctx.save();
    ctx.translate(px, py);

    // Delikatny celownik wokół kursora-magnesu
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = 0.94;
    if (pendingMagnetType === 'rect_right' || pendingMagnetType === 'rect_up') {
      if (pendingMagnetType === 'rect_up') {
        ctx.rotate(-Math.PI * 0.5);
      }
      const rectW = 26;
      const rectH = 12;
      const halfW = rectW / 2;
      const halfH = rectH / 2;

      ctx.fillStyle = '#002BFF';
      ctx.fillRect(-halfW, -halfH, halfW, rectH);
      ctx.fillStyle = '#FF0000';
      ctx.fillRect(0, -halfH, halfW, rectH);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0, -halfH);
      ctx.lineTo(0, halfH);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-halfW, -halfH, rectW, rectH);
    } else if (pendingMagnetType === 'circle_ns') {
      const radius = 9.0;
      ctx.fillStyle = '#002BFF';
      ctx.beginPath();
      ctx.arc(0, 0, radius, Math.PI * 0.5, Math.PI * 1.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FF0000';
      ctx.beginPath();
      ctx.arc(0, 0, radius, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(0, -radius);
      ctx.lineTo(0, radius);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const radius = 7.2;
      ctx.fillStyle = pendingMagnetType === 'z_red' ? '#FF0000' : '#0000FF';
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.75;
      ctx.stroke();
    }

    ctx.restore();
  }, [pendingMagnetType]);

  useEffect(() => {
    if (!pendingMagnetType) {
      hoverCoordsRef.current = null;
    }
    renderCursorOverlay();
  }, [pendingMagnetType, renderCursorOverlay]);

  const getPointerWorldCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { xMm: 0, yMm: 0, px: 0, py: 0 };
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * LOGICAL_WIDTH;
    const py = ((e.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT;
    const [xMm, yMm] = canvasToWorld(px, py, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    return { xMm, yMm, px, py };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { xMm, yMm, px, py } = getPointerWorldCoords(e);

    if (pendingMagnetType) {
      if (e.button === 2) {
        hoverCoordsRef.current = null;
        renderCursorOverlay();
        onCancelPendingMagnet?.();
        return;
      }
      const clampedX = Math.max(grid.minX + 4, Math.min(grid.maxX - 4, xMm));
      const clampedY = Math.max(grid.minY + 4, Math.min(grid.maxY - 4, yMm));
      const snappedX = Math.round(clampedX * 2) / 2;
      const snappedY = Math.round(clampedY * 2) / 2;
      hoverCoordsRef.current = null;
      renderCursorOverlay();
      onPlacePendingMagnet?.(pendingMagnetType, snappedX, snappedY);
      return;
    }

    // Sprawdzenie uchwytu obrotu dla zaznaczonego dipola płaskiego
    if (selectedMagnetId) {
      const sel = magnets.find((m) => m.id === selectedMagnetId);
      if (sel && (sel.kind === 'rect_ns' || sel.kind === 'circle_ns')) {
        const [cx, cy] = worldToCanvas(sel.x, sel.y, LOGICAL_WIDTH, LOGICAL_HEIGHT);
        const halfW = sel.kind === 'circle_ns' ? 9 : 13;
        const handleDist = halfW + 12;
        const rad = (sel.angleDeg * Math.PI) / 180;
        const hx = cx + Math.cos(rad) * handleDist;
        const hy = cy + Math.sin(rad) * handleDist;
        if (Math.hypot(px - hx, py - hy) <= 12) {
          draggingRef.current = { id: sel.id, mode: 'rotate', offsetX: 0, offsetY: 0 };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }
    }

    // Wybór klikniętego magnesu od najwyższej warstwy
    for (let i = magnets.length - 1; i >= 0; i--) {
      const m = magnets[i];
      if (Math.hypot(xMm - m.x, yMm - m.y) <= 9.5) {
        onSelectMagnet(m.id);
        draggingRef.current = {
          id: m.id,
          mode: 'move',
          offsetX: xMm - m.x,
          offsetY: yMm - m.y,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    onSelectMagnet(null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pendingMagnetType) {
      const { px, py } = getPointerWorldCoords(e);
      hoverCoordsRef.current = { px, py };
      renderCursorOverlay();
      return;
    }

    const drag = draggingRef.current;
    if (!drag) return;

    const { xMm, yMm } = getPointerWorldCoords(e);

    if (drag.mode === 'move') {
      const clampedX = Math.max(grid.minX + 4, Math.min(grid.maxX - 4, xMm - drag.offsetX));
      const clampedY = Math.max(grid.minY + 4, Math.min(grid.maxY - 4, yMm - drag.offsetY));
      onUpdateMagnet(drag.id, {
        x: Math.round(clampedX * 2) / 2,
        y: Math.round(clampedY * 2) / 2,
      });
    } else if (drag.mode === 'rotate') {
      const target = magnets.find((m) => m.id === drag.id);
      if (target) {
        const angleRad = Math.atan2(yMm - target.y, xMm - target.x);
        let deg = Math.round((angleRad * 180) / Math.PI);
        if (deg < 0) deg += 360;
        onUpdateMagnet(drag.id, { angleDeg: deg });
      }
    }
  };

  const handlePointerLeave = () => {
    if (hoverCoordsRef.current) {
      hoverCoordsRef.current = null;
      renderCursorOverlay();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingRef.current) {
      draggingRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Bezpieczne zwolnienie uchwytu wskaźnika
      }
    }
  };

  return (
    <div className="relative aspect-[2/1] w-full max-w-[min(100%,calc((100cqh-84px)*2))] mx-auto bg-[#141428] rounded-xl border border-slate-800 overflow-hidden shadow-2xl">
      <canvas
        ref={canvasRef}
        width={BACKING_WIDTH}
        height={BACKING_HEIGHT}
        className="w-full h-full block"
      />
      <canvas
        ref={overlayCanvasRef}
        width={BACKING_WIDTH}
        height={BACKING_HEIGHT}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerUp={handlePointerUp}
        onContextMenu={(e) => {
          if (pendingMagnetType) {
            e.preventDefault();
            hoverCoordsRef.current = null;
            renderCursorOverlay();
            onCancelPendingMagnet?.();
          }
        }}
        className={`absolute inset-0 w-full h-full block touch-none ${
          pendingMagnetType ? 'cursor-none' : 'cursor-grab active:cursor-grabbing'
        }`}
      />
    </div>
  );
};
