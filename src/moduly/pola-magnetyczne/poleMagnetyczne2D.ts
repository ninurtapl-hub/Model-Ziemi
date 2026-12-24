export type MagnetKind = 'rect_ns' | 'circle_ns' | 'vertical_z';

export type VerticalPoleType = 'RED_IN' | 'BLUE_OUT';

export type SurfaceRenderStyle = 'playmagnet_white' | 'colored_bands';

export interface MagnetItem {
  id: string;
  kind: MagnetKind;
  /** Położenie na płaskim stole matrycy w milimetrach (oś Y skierowana w dół zgodnie z płótnem) */
  x: number;
  y: number;
  /** Kąt obrotu w stopniach [0..360) dla płaskich dipoli sztabkowych i okrągłych (od niebieskiego S do czerwonego N) */
  angleDeg: number;
  /** Biegun skierowany w górę dla magnesu pionowego w osi Z ('RED_IN' = czerwony wylot N, 'BLUE_OUT' = niebieski wlot S) */
  verticalPole: VerticalPoleType;
  /** Względny mnożnik siły magnesu (od 0.5x do 4.0x, domyślnie 0.5x) */
  strength: number;
}

export interface MatrixEvalOptions {
  vortexTwist?: number;
  ambientDx?: number;
  ambientDy?: number;
}

export interface PointFieldEvaluation {
  /** Poziomy wektor kierunku (vx, vy) biegnący od bieguna czerwonego (wylot N) do niebieskiego (wlot S) */
  vx: number;
  vy: number;
  logMagnitude: number;
  polarityBalance: number;
}

export interface MatrixFieldGrid {
  cols: number;
  rows: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  vx: Float32Array;
  vy: Float32Array;
  logMag: Float32Array;
  polarityBalance: Float32Array;
  minLogMag: number;
  maxLogMag: number;
}

export interface ContourSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  levelIndex: number;
  levelValue: number;
}

export interface MagnetPreset {
  id: string;
  title: string;
  subtitle: string;
  defaultVortexTwist: number;
  defaultAmbientDx?: number;
  defaultAmbientDy?: number;
  magnets: MagnetItem[];
}

export const MAGNET_PRESETS: MagnetPreset[] = [
  {
    id: 'diagonal_hooks_tab04',
    title: '1. Układ Skośny (Esowate Haczyki)',
    subtitle: 'Dwa magnesy płaskie N–S pod kątem',
    defaultVortexTwist: 0,
    magnets: [
      {
        id: 'p1-m1',
        kind: 'rect_ns',
        x: -46,
        y: -42,
        angleDeg: 180,
        verticalPole: 'RED_IN',
        strength: 0.5,
      },
      {
        id: 'p1-m2',
        kind: 'rect_ns',
        x: 46,
        y: 42,
        angleDeg: 0,
        verticalPole: 'RED_IN',
        strength: 0.5,
      },
    ],
  },
  {
    id: 'vertical_dipole_mac01',
    title: '2. Dipol Pionowy Z (Czerwony + Niebieski)',
    subtitle: 'Dwa punkty w osi Z',
    defaultVortexTwist: 0,
    magnets: [
      {
        id: 'p2-n',
        kind: 'vertical_z',
        x: -45,
        y: 0,
        angleDeg: 0,
        verticalPole: 'RED_IN',
        strength: 0.5,
      },
      {
        id: 'p2-s',
        kind: 'vertical_z',
        x: 45,
        y: 0,
        angleDeg: 0,
        verticalPole: 'BLUE_OUT',
        strength: 0.5,
      },
    ],
  },
];

/**
 * Wyznacza pole dipoli na płaskim stole matrycy w punkcie (px, py).
 */
export function evaluateUnifiedMatrixAtPoint(
  px: number,
  py: number,
  magnets: MagnetItem[],
  options: MatrixEvalOptions = {}
): PointFieldEvaluation {
  const vortexTwist = options.vortexTwist ?? 0;
  const ambientDx = options.ambientDx ?? 0;
  const ambientDy = options.ambientDy ?? 0;

  if (magnets.length === 0) {
    return {
      vx: 0,
      vy: 0,
      logMagnitude: -12,
      polarityBalance: 0,
    };
  }

  let effX = px;
  let effY = py;

  if (vortexTwist > 0.001) {
    let shiftX = 0;
    let shiftY = 0;

    for (let i = 0; i < magnets.length; i++) {
      const m = magnets[i];
      const dx0 = px - m.x;
      const dy0 = py - m.y;
      const dist = Math.sqrt(dx0 * dx0 + dy0 * dy0 + 36.0);
      const rNorm = Math.sqrt(dx0 * dx0 + dy0 * dy0);
      const envelope = (rNorm / (dist + 22.0)) * (38.0 / (dist + 28.0));

      const poleSpin = m.kind === 'vertical_z' ? 1.0 : 0.75;
      const twistAmp = vortexTwist * m.strength * poleSpin * envelope * 0.55;
      if (rNorm > 1e-4) {
        shiftX += (-dy0 / rNorm) * twistAmp * 24.0;
        shiftY += (dx0 / rNorm) * twistAmp * 24.0;
      }
    }

    effX += shiftX;
    effY += shiftY;
  }

  let vx = ambientDx * 0.22;
  let vy = ambientDy * 0.22;
  let isoField = 0;

  let polarityNum = 0;
  let polarityDen = 1e-9;

  const Z_TOP_VERT = Math.sqrt(2.5);
  const Z_BOT_VERT = 180.0;
  const Z_SPHERE = Math.sqrt(2.4);
  const Z_BAR = Math.sqrt(1.5);
  const SCALE = 100000;

  for (let i = 0; i < magnets.length; i++) {
    const m = magnets[i];
    const dx = effX - m.x;
    const dy = effY - m.y;
    const S = m.strength * SCALE;

    if (m.kind === 'vertical_z') {
      // Pionowy biegun w osi Z: czerwony = wypływ dodatni, niebieski = zasysanie ujemne
      const signOut = m.verticalPole === 'RED_IN' ? 1.0 : -1.0;
      const rTop2 = dx * dx + dy * dy + Z_TOP_VERT * Z_TOP_VERT;
      const rTop = Math.sqrt(rTop2);
      const rTop3 = rTop2 * rTop;
      const rBot2 = dx * dx + dy * dy + Z_BOT_VERT * Z_BOT_VERT;
      const rBot = Math.sqrt(rBot2);
      const rBot3 = rBot2 * rBot;

      const qVert = S / Z_TOP_VERT;
      const radialFactor = 1.0 / rTop3 - 1.0 / rBot3;
      const dbx = qVert * signOut * dx * radialFactor;
      const dby = qVert * signOut * dy * radialFactor;
      const dIso = qVert * signOut * (Z_TOP_VERT / rTop3);

      // Opcjonalna bezźródłowa składowa wirowa dla trybu modelowego (lustrzane spirale na biegunie N i S)
      const swirl = vortexTwist * 0.38;
      vx += dbx - (S * swirl * dy) / rTop3;
      vy += dby + (S * swirl * dx) / rTop3;
      isoField += dIso;

      const w = (S / rTop3) * 1.2;
      polarityNum += signOut * w;
      polarityDen += w;
    } else if (m.kind === 'circle_ns') {
      const rad = (m.angleDeg * Math.PI) / 180 + vortexTwist * 0.16;
      const ux = Math.cos(rad);
      const uy = Math.sin(rad);

      const rsph2 = dx * dx + dy * dy + Z_SPHERE * Z_SPHERE;
      const rsph = Math.sqrt(rsph2);
      const rsph3 = rsph2 * rsph;
      const rsph5 = rsph3 * rsph2;
      const dot = ux * dx + uy * dy;

      // Wektor dipola od niebieskiego (-ux) do czerwonego (+ux)
      const mSph = S * 10.3;
      vx += mSph * ((3.0 * dot * dx - rsph2 * ux) / rsph5);
      vy += mSph * ((3.0 * dot * dy - rsph2 * uy) / rsph5);
      isoField += mSph * ((3.0 * Z_SPHERE * dot) / rsph5);

      const wDip = S / rsph3;
      polarityNum += (dot / rsph) * wDip;
      polarityDen += wDip;
    } else {
      const rad = (m.angleDeg * Math.PI) / 180 + vortexTwist * 0.16;
      const ux = Math.cos(rad);
      const uy = Math.sin(rad);

      const poleHalfSep = 1.15;
      const dxs = effX - (m.x - ux * poleHalfSep);
      const dys = effY - (m.y - uy * poleHalfSep);
      const dxn = effX - (m.x + ux * poleHalfSep);
      const dyn = effY - (m.y + uy * poleHalfSep);

      const rs2 = dxs * dxs + dys * dys + Z_BAR * Z_BAR;
      const rn2 = dxn * dxn + dyn * dyn + Z_BAR * Z_BAR;
      const rs = Math.sqrt(rs2);
      const rn = Math.sqrt(rn2);
      const rs3 = rs2 * rs;
      const rn3 = rn2 * rn;

      // Czerwony (+ux) = wypływ dodatni, Niebieski (-ux) = wlot ujemny
      const qBar = (S * 5.06) / Z_BAR;
      vx += qBar * (dxn / rn3 - dxs / rs3);
      vy += qBar * (dyn / rn3 - dys / rs3);
      isoField += qBar * Z_BAR * (1.0 / rn3 - 1.0 / rs3);

      // Znormalizowany balans kolorów identyczny z dipolem okrągłym
      const rBar2 = dx * dx + dy * dy + Z_BAR * Z_BAR;
      const rBar = Math.sqrt(rBar2);
      const rBar3 = rBar2 * rBar;
      const dot = ux * dx + uy * dy;
      const wBar = S / rBar3;
      polarityNum += (dot / rBar) * wBar;
      polarityDen += wBar;
    }
  }

  const magnitude = Math.abs(isoField);
  const logMagnitude = Math.log(Math.max(1e-7, magnitude));
  const polarityBalance = Math.max(-1, Math.min(1, polarityNum / polarityDen));

  return {
    vx,
    vy,
    logMagnitude,
    polarityBalance,
  };
}

/**
 * Oblicza regularną siatkę pola wektorowego i logarytmicznych pasm izolinii na stole 2D.
 */
export function computeUnifiedMatrixGrid(
  magnets: MagnetItem[],
  options: MatrixEvalOptions & {
    cols?: number;
    rows?: number;
    minX?: number;
    maxX?: number;
    minY?: number;
    maxY?: number;
  } = {}
): MatrixFieldGrid {
  const cols = options.cols ?? 160;
  const rows = options.rows ?? 160;
  const minX = options.minX ?? -100;
  const maxX = options.maxX ?? 100;
  const minY = options.minY ?? -100;
  const maxY = options.maxY ?? 100;

  const size = cols * rows;
  const vx = new Float32Array(size);
  const vy = new Float32Array(size);
  const logMag = new Float32Array(size);
  const polarityBalance = new Float32Array(size);

  if (magnets.length === 0) {
    return {
      cols,
      rows,
      minX,
      maxX,
      minY,
      maxY,
      vx,
      vy,
      logMag,
      polarityBalance,
      minLogMag: -5,
      maxLogMag: 5,
    };
  }

  let minLogMag = Infinity;
  let maxLogMag = -Infinity;

  const dx = (maxX - minX) / (cols - 1);
  const dy = (maxY - minY) / (rows - 1);

  for (let r = 0; r < rows; r++) {
    const y = minY + r * dy;
    const rowOff = r * cols;
    for (let c = 0; c < cols; c++) {
      const x = minX + c * dx;
      const idx = rowOff + c;
      const pt = evaluateUnifiedMatrixAtPoint(x, y, magnets, options);

      vx[idx] = pt.vx;
      vy[idx] = pt.vy;
      logMag[idx] = pt.logMagnitude;
      polarityBalance[idx] = pt.polarityBalance;

      if (pt.logMagnitude < minLogMag) minLogMag = pt.logMagnitude;
      if (pt.logMagnitude > maxLogMag) maxLogMag = pt.logMagnitude;
    }
  }

  return {
    cols,
    rows,
    minX,
    maxX,
    minY,
    maxY,
    vx,
    vy,
    logMag,
    polarityBalance,
    minLogMag,
    maxLogMag,
  };
}

/**
 * Wyznacza logarytmiczne poziomy izolinii o równym kroku na całym stole 2D,
 * domykając najgłębsze pasma wzdłuż neutralnej linii równowagi między biegunami.
 */
export function buildUnifiedContourLevels(
  grid: MatrixFieldGrid,
  _numLevels = 32
): number[] {
  if (grid.maxLogMag <= grid.minLogMag) return [];

  const levels: number[] = [];
  const step = 0.53;
  const endVal = grid.maxLogMag - 1.15;
  const minFloor = Math.max(grid.maxLogMag - 17.1, grid.minLogMag + 0.05);
  const startVal = Math.ceil(minFloor / step) * step;

  for (let val = startVal; val <= endVal; val += step) {
    levels.push(val);
  }

  return levels;
}

/**
 * Wydobywa odcinki izolinii metodą kwadratów marszowych z logarytmicznego pola natężenia.
 */
export function extractUnifiedIsolines(
  grid: MatrixFieldGrid,
  levels: number[]
): ContourSegment[] {
  const segments: ContourSegment[] = [];
  if (levels.length === 0) return segments;

  const { cols, rows, minX, maxX, minY, maxY, logMag } = grid;
  const dx = (maxX - minX) / (cols - 1);
  const dy = (maxY - minY) / (rows - 1);

  for (let lIdx = 0; lIdx < levels.length; lIdx++) {
    const iso = levels[lIdx];

    for (let r = 0; r < rows - 1; r++) {
      const y0 = minY + r * dy;
      const y1 = y0 + dy;
      const row0 = r * cols;
      const row1 = (r + 1) * cols;

      for (let c = 0; c < cols - 1; c++) {
        const x0 = minX + c * dx;
        const x1 = x0 + dx;

        const s0 = logMag[row0 + c];
        const s1 = logMag[row0 + c + 1];
        const s2 = logMag[row1 + c + 1];
        const s3 = logMag[row1 + c];

        let mask = 0;
        if (s0 >= iso) mask |= 1;
        if (s1 >= iso) mask |= 2;
        if (s2 >= iso) mask |= 4;
        if (s3 >= iso) mask |= 8;

        if (mask === 0 || mask === 15) continue;

        const interpLog = (a: number, b: number) => {
          const denom = b - a;
          if (Math.abs(denom) < 1e-12) return 0.5;
          return Math.max(0, Math.min(1, (iso - a) / denom));
        };

        const getEdgePoint = (edge: number): [number, number] => {
          switch (edge) {
            case 0:
              return [x0 + interpLog(s0, s1) * dx, y0];
            case 1:
              return [x1, y0 + interpLog(s1, s2) * dy];
            case 2:
              return [x0 + interpLog(s3, s2) * dx, y1];
            default:
              return [x0, y0 + interpLog(s0, s3) * dy];
          }
        };

        const addSeg = (eA: number, eB: number) => {
          const [px1, py1] = getEdgePoint(eA);
          const [px2, py2] = getEdgePoint(eB);
          segments.push({
            x1: px1,
            y1: py1,
            x2: px2,
            y2: py2,
            levelIndex: lIdx,
            levelValue: iso,
          });
        };

        switch (mask) {
          case 1:
          case 14:
            addSeg(3, 0);
            break;
          case 2:
          case 13:
            addSeg(0, 1);
            break;
          case 3:
          case 12:
            addSeg(3, 1);
            break;
          case 4:
          case 11:
            addSeg(1, 2);
            break;
          case 5: {
            const centerVal = 0.25 * (s0 + s1 + s2 + s3);
            if (centerVal >= iso) {
              addSeg(3, 2);
              addSeg(0, 1);
            } else {
              addSeg(3, 0);
              addSeg(1, 2);
            }
            break;
          }
          case 6:
          case 9:
            addSeg(0, 2);
            break;
          case 7:
          case 8:
            addSeg(3, 2);
            break;
          case 10: {
            const centerVal = 0.25 * (s0 + s1 + s2 + s3);
            if (centerVal >= iso) {
              addSeg(3, 0);
              addSeg(1, 2);
            } else {
              addSeg(3, 2);
              addSeg(0, 1);
            }
            break;
          }
        }
      }
    }
  }

  return segments;
}
