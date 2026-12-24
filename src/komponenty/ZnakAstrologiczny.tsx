import React from 'react';

/**
 * Rysuje na płótnie 2D symbol Werteksu (krzyż z rozwidlonymi na zewnątrz widełkami Y na wszystkich 4 końcach).
 */
export function drawVertexCross2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  lineWidth = 1.65
): void {
  const arm = radius * 0.56;
  const forkLen = radius * 0.44;
  const forkSpread = radius * 0.4;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  // Główny krzyż wewnętrzny
  ctx.moveTo(cx, cy - arm);
  ctx.lineTo(cx, cy + arm);
  ctx.moveTo(cx - arm, cy);
  ctx.lineTo(cx + arm, cy);

  // Górne widełki (otwarte na zewnątrz w górę)
  ctx.moveTo(cx - forkSpread, cy - arm - forkLen);
  ctx.lineTo(cx, cy - arm);
  ctx.lineTo(cx + forkSpread, cy - arm - forkLen);

  // Dolne widełki (otwarte na zewnątrz w dół)
  ctx.moveTo(cx - forkSpread, cy + arm + forkLen);
  ctx.lineTo(cx, cy + arm);
  ctx.lineTo(cx + forkSpread, cy + arm + forkLen);

  // Lewe widełki (otwarte na zewnątrz w lewo)
  ctx.moveTo(cx - arm - forkLen, cy - forkSpread);
  ctx.lineTo(cx - arm, cy);
  ctx.lineTo(cx - arm - forkLen, cy + forkSpread);

  // Prawe widełki (otwarte na zewnątrz w prawo)
  ctx.moveTo(cx + arm + forkLen, cy - forkSpread);
  ctx.lineTo(cx + arm, cy);
  ctx.lineTo(cx + arm + forkLen, cy + forkSpread);

  ctx.stroke();
  ctx.restore();
}

/**
 * Rysuje na płótnie 2D symbol Anty-Werteksu (krzyż zakończony 4 grotami strzałek skierowanymi na zewnątrz).
 */
export function drawAntiVertexCross2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  lineWidth = 1.65
): void {
  const tip = radius * 0.96;
  const barbLen = radius * 0.42;
  const barbSpread = radius * 0.38;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  // Główny krzyż do samych czubków grotów
  ctx.moveTo(cx, cy - tip);
  ctx.lineTo(cx, cy + tip);
  ctx.moveTo(cx - tip, cy);
  ctx.lineTo(cx + tip, cy);

  // Górny grot (skierowany w górę)
  ctx.moveTo(cx - barbSpread, cy - tip + barbLen);
  ctx.lineTo(cx, cy - tip);
  ctx.lineTo(cx + barbSpread, cy - tip + barbLen);

  // Dolny grot (skierowany w dół)
  ctx.moveTo(cx - barbSpread, cy + tip - barbLen);
  ctx.lineTo(cx, cy + tip);
  ctx.lineTo(cx + barbSpread, cy + tip - barbLen);

  // Lewy grot (skierowany w lewo)
  ctx.moveTo(cx - tip + barbLen, cy - barbSpread);
  ctx.lineTo(cx - tip, cy);
  ctx.lineTo(cx - tip + barbLen, cy + barbSpread);

  // Prawy grot (skierowany w prawo)
  ctx.moveTo(cx + tip - barbLen, cy - barbSpread);
  ctx.lineTo(cx + tip, cy);
  ctx.lineTo(cx + tip - barbLen, cy + barbSpread);

  ctx.stroke();
  ctx.restore();
}

/**
 * Rysuje na końcu przedłużonej osi grot strzałki (na czubku docelowym) oraz widełkową lotkę (na końcu przeciwnym).
 */
export function drawExtendedAxisTipAndTail2D(
  ctx: CanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  tipAngleRad: number,
  tailX: number,
  tailY: number,
  tailAngleRad: number,
  color: string,
  lineWidth = 2.0,
  headSize = 10.5
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Grot strzałki skierowany na zewnątrz na końcu głównym (tip)
  const spread = Math.PI / 5.5;
  ctx.beginPath();
  ctx.moveTo(
    tipX - headSize * Math.cos(tipAngleRad - spread),
    tipY - headSize * Math.sin(tipAngleRad - spread)
  );
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(
    tipX - headSize * Math.cos(tipAngleRad + spread),
    tipY - headSize * Math.sin(tipAngleRad + spread)
  );
  ctx.stroke();

  // Widełki (lotka rozwidlona na zewnątrz) na końcu przeciwnym (tail)
  const tailFork = headSize * 0.88;
  ctx.beginPath();
  ctx.moveTo(
    tailX + tailFork * Math.cos(tailAngleRad - spread),
    tailY + tailFork * Math.sin(tailAngleRad - spread)
  );
  ctx.lineTo(tailX, tailY);
  ctx.lineTo(
    tailX + tailFork * Math.cos(tailAngleRad + spread),
    tailY + tailFork * Math.sin(tailAngleRad + spread)
  );
  ctx.stroke();
  ctx.restore();
}

/**
 * Rysuje na płótnie 2D symbol Punktu Szczęścia / Fortuny (koło ze skośnym krzyżem ⊗).
 */
export function drawFortunaGlyph2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  lineWidth = 1.6
): void {
  const diag = radius * 0.68;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - diag, cy - diag);
  ctx.lineTo(cx + diag, cy + diag);
  ctx.moveTo(cx + diag, cy - diag);
  ctx.lineTo(cx - diag, cy + diag);
  ctx.stroke();
  ctx.restore();
}

/**
 * Rysuje na płótnie 2D symbol Punktu Ducha (koło z pionową osią ⦶).
 */
export function drawSpiritGlyph2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  lineWidth = 1.6
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius);
  ctx.lineTo(cx, cy + radius);
  ctx.stroke();
  ctx.restore();
}

/**
 * Rysuje na płótnie 2D symbol Priapusa (sierp Księżyca z grotem strzałki skierowanym pionowo w dół).
 */
export function drawPriapusGlyph2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
  lineWidth = 1.65
): void {
  const s = radius / 10;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Sierp Księżyca otwarty w prawą-górną stronę
  ctx.beginPath();
  ctx.arc(cx - 1.1 * s, cy - 3.6 * s, 5.4 * s, 0.22 * Math.PI, 1.55 * Math.PI, false);
  ctx.arc(cx + 1.3 * s, cy - 4.5 * s, 4.45 * s, 1.42 * Math.PI, 0.34 * Math.PI, true);
  ctx.closePath();
  ctx.fill();

  // Pionowy trzon strzałki wychodzący z dolnego brzucha sierpa
  const stemX = cx - 0.9 * s;
  ctx.lineWidth = Math.max(1.4, lineWidth * 1.15);
  ctx.beginPath();
  ctx.moveTo(stemX, cy + 1.2 * s);
  ctx.lineTo(stemX, cy + 6.8 * s);
  ctx.stroke();

  // Grot strzałki skierowany pionowo w dół
  ctx.beginPath();
  ctx.moveTo(stemX, cy + 10.6 * s);
  ctx.lineTo(stemX - 4.1 * s, cy + 4.8 * s);
  ctx.lineTo(stemX, cy + 6.1 * s);
  ctx.lineTo(stemX + 4.1 * s, cy + 4.8 * s);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Rysuje na płótnie 2D medalion jednego z 5 Punktów Hermetycznych Paulusa z Aleksandrii (Er, Zw, Kn, Od, Nm).
 */
export function drawHermeticLotGlyph2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  shortLabel: string,
  color: string,
  radius = 8.0
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = color;
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  ctx.font = '700 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shortLabel, cx, cy + 0.5);
  ctx.restore();
}

interface AstroGlyphProps {
  id: string;
  symbol: string;
  className?: string;
  sizePx?: number;
}

/**
 * Uniwersalny komponent wektorowy dla symboli ciał i punktów w interfejsie (Vertex, Anty-Vertex, Fortuna, Punkt Ducha, Selena, Priapus).
 */
export const AstroGlyph: React.FC<AstroGlyphProps> = ({
  id,
  symbol,
  className = '',
  sizePx = 15,
}) => {
  if (id === 'Vertex') {
    return (
      <svg
        width={sizePx}
        height={sizePx}
        viewBox="-12 -12 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`inline-block align-middle shrink-0 ${className}`}
        aria-label="Vertex"
      >
        <line x1="0" y1="-6.2" x2="0" y2="6.2" />
        <line x1="-6.2" y1="0" x2="6.2" y2="0" />
        <polyline points="-4.2,-10.8 0,-6.2 4.2,-10.8" />
        <polyline points="-4.2,10.8 0,6.2 4.2,10.8" />
        <polyline points="-10.8,-4.2 -6.2,0 -10.8,4.2" />
        <polyline points="10.8,-4.2 6.2,0 10.8,4.2" />
      </svg>
    );
  }

  if (id === 'AntiVertex') {
    return (
      <svg
        width={sizePx}
        height={sizePx}
        viewBox="-12 -12 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`inline-block align-middle shrink-0 ${className}`}
        aria-label="Anty-Vertex"
      >
        <line x1="0" y1="-10.6" x2="0" y2="10.6" />
        <line x1="-10.6" y1="0" x2="10.6" y2="0" />
        <polyline points="-4.1,-6.1 0,-10.6 4.1,-6.1" />
        <polyline points="-4.1,6.1 0,10.6 4.1,6.1" />
        <polyline points="-6.1,-4.1 -10.6,0 -6.1,4.1" />
        <polyline points="6.1,-4.1 10.6,0 6.1,4.1" />
      </svg>
    );
  }

  if (id === 'Fortuna') {
    return (
      <svg
        width={sizePx}
        height={sizePx}
        viewBox="-12 -12 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.0"
        strokeLinecap="round"
        className={`inline-block align-middle shrink-0 ${className}`}
        aria-label="Punkt Szczęścia"
      >
        <circle cx="0" cy="0" r="9.0" />
        <line x1="-6.2" y1="-6.2" x2="6.2" y2="6.2" />
        <line x1="6.2" y1="-6.2" x2="-6.2" y2="6.2" />
      </svg>
    );
  }

  if (id === 'Spirit') {
    return (
      <svg
        width={sizePx}
        height={sizePx}
        viewBox="-12 -12 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.0"
        strokeLinecap="round"
        className={`inline-block align-middle shrink-0 ${className}`}
        aria-label="Punkt Ducha"
      >
        <circle cx="0" cy="0" r="9.0" />
        <line x1="0" y1="-9.0" x2="0" y2="9.0" />
      </svg>
    );
  }

  if (id === 'Priapus') {
    return (
      <svg
        width={sizePx}
        height={sizePx}
        viewBox="-12 -12 24 24"
        fill="currentColor"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`inline-block align-middle shrink-0 ${className}`}
        aria-label="Priapus"
      >
        <path
          d="M 0.1,-9.5 A 5.8,5.8 0 1,0 4.6,-0.9 A 4.7,4.7 0 1,1 0.1,-9.5 Z"
          strokeWidth="0.4"
        />
        <line x1="-0.9" y1="1.2" x2="-0.9" y2="6.8" strokeWidth="2.2" />
        <polygon points="-0.9,10.8 -5.1,4.8 -0.9,6.2 3.3,4.8" strokeWidth="0.4" />
      </svg>
    );
  }

  if (id === 'Selena') {
    return <span className={`inline-block -scale-x-100 ${className}`}>⚸</span>;
  }

  if (id.startsWith('Lot')) {
    return (
      <svg
        width={sizePx + 2}
        height={sizePx + 2}
        viewBox="-12 -12 24 24"
        className={`inline-block align-middle shrink-0 ${className}`}
        aria-label={id}
      >
        <circle cx="0" cy="0" r="10.2" fill="rgba(2, 6, 23, 0.9)" stroke="currentColor" strokeWidth="1.6" />
        <text
          x="0"
          y="0.8"
          textAnchor="middle"
          dominantBaseline="middle"
          fill="currentColor"
          fontSize="10.5"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          {symbol}
        </text>
      </svg>
    );
  }

  return <span className={className}>{symbol}</span>;
};
