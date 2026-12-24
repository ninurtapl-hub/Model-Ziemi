import * as THREE from 'three';

export const CONCAVE_DISK_MAP_URL =
  './dokumentacja-wzorce/mapa-wklesly-dysk-ziemi-1280x1280.png';

// Parametry mapy Wklęsłego Dysku Ziemi (stały krok południkowy 1° = 111,194 km, D = 40 030 km, R = 20 015 km)
export const GLEASON_DISK_DIAMETER_KM = 40030;
export const GLEASON_MAX_RADIUS_KM = 20015;
// Otwarte Oko Osi Północnej: 0..60 km promienia (średnica 120 km), dalej 60..445 km Podlodowy Kielich Elektromagnetyczny
export const GLEASON_HOLE_FRAC = 60 / 20015; // ~0,002998 (r = 60 km, Ø = 120 km)
export const GLEASON_HOLE_RADIUS_KM = 60;
// Wysokość równowagi hydrostatycznej lustra oceanu na obrzeżu Antarktydy (20 015 km) przy obrocie 24h: +108,61 km
export const GLEASON_EQ_RIM_WATER_KM = 108.61;

// Kanoniczny Złoty Podział oraz stałe operatora bijektywnego M_φ (Średnica Dysku = φ, 44 162,20 km)
export const GOLDEN_PHI = (1 + Math.sqrt(5)) / 2;
const GOLDEN_M_A = 1.144801486057573;
const GOLDEN_M_B = -0.042741954728596;
const GOLDEN_M_C = 0.102059531328977; // A + B === 1 + C

/**
 * Bezstratny operator bijektywny M_φ: odwzorowuje deklinację / szerokość Sfery Niebieskiej δ ∈ [-90°, +90°]
 * na promień ρ ∈ [0, rDisk] Złotej Płaszczyzny Bezwładności (Średnica = φ, Ø = 1 na Zwrotniku Koziorożca).
 */
export function decToGoldenDiskRadius(decDeg: number, rDisk = 8.5): number {
  const clamped = Math.max(-90, Math.min(90, Number.isFinite(decDeg) ? decDeg : 0));
  const w = Math.tan((clamped * 0.5 * Math.PI) / 180);
  const w2 = w * w;
  const eta = (w * (GOLDEN_M_A + GOLDEN_M_B * w2)) / (1 + GOLDEN_M_C * w2);
  return rDisk * 0.5 * (1 - eta);
}

/**
 * Operator odwrotny M_φ⁻¹: odzyskuje kąt deklinacji / szerokości δ ∈ [-90°, +90°] z pozycji promieniowej ρ
 * na Złotej Płaszczyźnie Bezwładności z błędem powrotnym <= 2,05e-10 sekundy łuku.
 */
export function goldenDiskRadiusToDec(rho: number, rDisk = 8.5): number {
  const xNorm = Math.max(0, Math.min(1, rho / Math.max(1e-9, rDisk)));
  const eta = 1 - 2 * xNorm;
  if (Math.abs(eta) >= 1 - 1e-15) {
    return eta >= 0 ? 90 : -90;
  }
  let w = Math.max(-1, Math.min(1, eta / GOLDEN_M_A));
  for (let it = 0; it < 5; it++) {
    const w2 = w * w;
    const den = 1 + GOLDEN_M_C * w2;
    const f = (w * (GOLDEN_M_A + GOLDEN_M_B * w2)) / den - eta;
    const df =
      (GOLDEN_M_A +
        (3 * GOLDEN_M_B - GOLDEN_M_A * GOLDEN_M_C) * w2 +
        GOLDEN_M_B * GOLDEN_M_C * w2 * w2) /
      (den * den);
    w -= f / df;
  }
  return (2 * Math.atan(w) * 180) / Math.PI;
}

/**
 * Zwraca złotą średnicę Ø = (ρ / rDisk) · φ dla dowolnego promienia ρ na Płaszczyźnie Bezwładności.
 */
export function diskRadiusToGoldenDiameter(rho: number, rDisk = 8.5): number {
  return (rho / Math.max(1e-9, rDisk)) * GOLDEN_PHI;
}

/**
 * Odwzorowanie biegunowe Złotego Dysku (M_φ) zachowujące zgodność kątową południków z mapą 1280×1280.
 */
export function projectGoldenDiskPolar(
  lat: number,
  lon: number,
  maxR: number
): { r: number; angleRad: number } {
  return {
    r: decToGoldenDiskRadius(lat, maxR),
    angleRad: (lon * Math.PI) / 180,
  };
}

let cachedGleasonTexture: THREE.CanvasTexture | null = null;
let cachedGoldenTexture: THREE.CanvasTexture | null = null;
let gleasonImageReady = false;
const gleasonReadyListeners: Array<(canvas: HTMLCanvasElement) => void> = [];

/**
 * Odwzorowanie promieniowo-kątowe tarczy zgodne w 100% z siatką mapy 1280×1280:
 * - 90° Pn. (środek osi północnej): r = 0
 * - 66,56° Pn. (Koło Podbiegunowe Północne): r = (23,44 / 180) * maxR (2 606 km)
 * - 23,44° Pn. (Zwrotnik Raka): r = (66,56 / 180) * maxR (7 401 km)
 * - 0° (Równik): r = 0,5 * maxR (dokładnie połowa promienia tarczy = 10 007,5 km)
 * - 23,44° Pd. (Zwrotnik Koziorożca): r = (113,44 / 180) * maxR (12 614 km)
 * - 66,56° Pd. (Koło Podbiegunowe Południowe): r = (156,56 / 180) * maxR (17 409 km)
 * - 90° Pd. (Korona Horyzontu na obrzeżu Antarktydy): r = maxR (20 015 km)
 * - 0° południk zerowy skierowany na godzinę 6:00 (+Z), długości wschodnie przeciwnie do wskazówek zegara (+X).
 */
export function projectGleasonDiskPolar(
  lat: number,
  lon: number,
  maxR: number
): { r: number; angleRad: number } {
  const clampedLat = Math.max(-90, Math.min(90, lat));
  return {
    r: ((90 - clampedLat) / 180) * maxR,
    angleRad: (lon * Math.PI) / 180,
  };
}

/**
 * Ładuje i kalibruje docelową mapę Wklęsłego Dysku Ziemi 1280×1280:
 * - wycina dokładną tarczę dysku (x=10, y=10, szer.=1260, wys.=1260; środek 640,640; R=630 px -> 640 px)
 *   z maską kołową eliminującą przezroczyste narożniki poza obrysem Antarktydy,
 * - zachowuje w pełni widoczny Podlodowy Kielich Elektromagnetyczny (60..445 km) i wycina w samym środku
 *   jedynie Otwarte Oko Osi Północnej (promień 60 km, czyli ~1,92 px na tarczy 1280×1280).
 */
export function createGleasonEarthTexture(): THREE.CanvasTexture {
  if (cachedGleasonTexture) {
    return cachedGleasonTexture;
  }

  const texSize = 1280;
  const center = texSize / 2;
  const canvas = document.createElement('canvas');
  canvas.width = texSize;
  canvas.height = texSize;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#040d22';
    ctx.fillRect(0, 0, texSize, texSize);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  texture.userData.sharedCache = true;
  texture.needsUpdate = true;
  cachedGleasonTexture = texture;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (!ctx) return;

    // Jasne podbicie krawędzi zewnętrznej pod antyaliasing korony Antarktydy
    ctx.clearRect(0, 0, texSize, texSize);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(center, center, center, 0, Math.PI * 2);
    ctx.fill();

    // Dokładne wpasowanie tarczy 1260×1260 (od piksela 10 do 1270) w pełny okrąg tekstury 1280×1280
    ctx.save();
    ctx.beginPath();
    ctx.arc(center, center, center, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(img, 10, 10, 1260, 1260, 0, 0, texSize, texSize);
    ctx.restore();

    // Otwarte Oko Osi Północnej (r = 60 km -> ~1,92 px) w samym środku osi
    const holePx = GLEASON_HOLE_FRAC * center;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(center, center, holePx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    texture.needsUpdate = true;
    gleasonImageReady = true;
    while (gleasonReadyListeners.length > 0) {
      const fn = gleasonReadyListeners.shift();
      if (fn) fn(canvas);
    }
  };
  let retryCount = 0;
  const maxRetries = 3;
  const scheduleRetry = () => {
    if (gleasonImageReady || retryCount >= maxRetries) return;
    retryCount += 1;
    const nextUrl =
      retryCount % 2 === 1
        ? '/dokumentacja-wzorce/mapa-wklesly-dysk-ziemi-1280x1280.png'
        : CONCAVE_DISK_MAP_URL;
    window.setTimeout(() => {
      if (!gleasonImageReady) {
        img.src = nextUrl;
      }
    }, retryCount * 750);
  };
  img.onerror = scheduleRetry;
  img.onabort = scheduleRetry;
  img.src = CONCAVE_DISK_MAP_URL;

  return texture;
}

/**
 * Tworzy i buforuje wariant tekstury lądów 1280×1280 przekształcony promieniowo operatorem Złotego Dysku M_φ,
 * dzięki czemu kontury kontynentów, szpilka GPS obserwatora i maska dnia/nocy pokrywają się co do kilometra.
 */
export function createGoldenEarthTexture(): THREE.CanvasTexture {
  if (cachedGoldenTexture) {
    return cachedGoldenTexture;
  }

  const baseTex = createGleasonEarthTexture();
  const size = 1024;
  const half = size * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#040d22';
    ctx.fillRect(0, 0, size, size);
  }

  const outTex = new THREE.CanvasTexture(canvas);
  outTex.colorSpace = THREE.SRGBColorSpace;
  outTex.anisotropy = 16;
  outTex.userData.sharedCache = true;
  outTex.needsUpdate = true;
  cachedGoldenTexture = outTex;

  const warpFromGleasonCanvas = (srcCanvas: HTMLCanvasElement) => {
    if (!ctx || srcCanvas.width < 64) return;
    const srcCtx = srcCanvas.getContext('2d');
    if (!srcCtx) return;
    const srcW = srcCanvas.width;
    const srcHalf = srcW * 0.5;
    const srcData = srcCtx.getImageData(0, 0, srcW, srcW).data;
    const dstImg = ctx.createImageData(size, size);
    const dstData = dstImg.data;

    const lutSize = 2048;
    const rGoldenToGleason = new Float32Array(lutSize + 1);
    for (let k = 0; k <= lutSize; k++) {
      const rGoldNorm = k / lutSize;
      const latDeg = goldenDiskRadiusToDec(rGoldNorm, 1.0);
      rGoldenToGleason[k] = (90.0 - latDeg) / 180.0;
    }

    for (let py = 0; py < size; py++) {
      const dy = (py - half) / half;
      for (let px = 0; px < size; px++) {
        const dx = (px - half) / half;
        const rNorm = Math.hypot(dx, dy);
        const dIdx = (py * size + px) * 4;
        if (rNorm > 1.0 || rNorm < GLEASON_HOLE_FRAC) {
          dstData[dIdx + 3] = 0;
          continue;
        }
        const fLut = rNorm * lutSize;
        const i0 = Math.min(lutSize, Math.floor(fLut));
        const i1 = Math.min(lutSize, i0 + 1);
        const rGleason =
          rGoldenToGleason[i0] + (rGoldenToGleason[i1] - rGoldenToGleason[i0]) * (fLut - i0);
        const scale = rNorm > 1e-7 ? rGleason / rNorm : 1.0;
        const sx = Math.min(srcW - 1, Math.max(0, Math.round(srcHalf + dx * scale * srcHalf)));
        const sy = Math.min(srcW - 1, Math.max(0, Math.round(srcHalf + dy * scale * srcHalf)));
        const sIdx = (sy * srcW + sx) * 4;
        dstData[dIdx] = srcData[sIdx];
        dstData[dIdx + 1] = srcData[sIdx + 1];
        dstData[dIdx + 2] = srcData[sIdx + 2];
        dstData[dIdx + 3] = srcData[sIdx + 3];
      }
    }

    ctx.putImageData(dstImg, 0, 0);
    outTex.needsUpdate = true;
  };

  if (gleasonImageReady && baseTex.image) {
    warpFromGleasonCanvas(baseTex.image as HTMLCanvasElement);
  } else {
    gleasonReadyListeners.push(warpFromGleasonCanvas);
  }

  return outTex;
}
