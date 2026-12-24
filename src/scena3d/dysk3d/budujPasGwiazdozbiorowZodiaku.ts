import * as THREE from 'three';
import { M3_CONFIG, M3Config } from '../../narzedzia/odwzorowanieTrojdzielneKerra';
import {
  ZODIAC_CONSTELLATIONS_J2000,
  j2000EqToEclipticDeg,
} from '../../dane/katalogGwiazdozbiorowZodiaku';
import { ccwVecXZ, getCCWAngle } from './wspolneDysku3D';

export const ZODIAC_BELT_ART_URL =
  './dokumentacja-wzorce/pas-zodiaku-gwiazdozbiory.png';

const MAX_BELT_LAT_DEG = 19.5;
const DEG2RAD = Math.PI / 180;
/**
 * Sztywny obrót dopasowujący wszystkie 12 gwiazdozbiorów J2000 (z zachowaniem rzeczywistej
 * geometrii względnej gwiazd) dokładnie do ich 30° sektorów znaków na płaskiej obręczy Zodiaku
 * (0°–30° Baran, ..., 210°–240° Skorpion, 240°–270° Strzelec, 270°–300° Koziorożec itd.).
 */
const ZODIAC_RING_LOCK_OFFSET_DEG = -27.0;

let cachedOuterTexture: THREE.CanvasTexture | null = null;
let cachedInnerTexture: THREE.CanvasTexture | null = null;
let cachedStarSpriteTexture: THREE.CanvasTexture | null = null;
let beltArtImageStarted = false;
let beltArtImageLoaded: HTMLImageElement | null = null;
const beltArtListeners: Array<(img: HTMLImageElement) => void> = [];

function onBeltArtImageReady(cb: (img: HTMLImageElement) => void): void {
  if (beltArtImageLoaded) {
    cb(beltArtImageLoaded);
    return;
  }
  beltArtListeners.push(cb);
  if (beltArtImageStarted || typeof Image === 'undefined') return;
  beltArtImageStarted = true;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    beltArtImageLoaded = img;
    while (beltArtListeners.length > 0) {
      const fn = beltArtListeners.shift();
      fn?.(img);
    }
  };
  let triedRootFallback = false;
  img.onerror = () => {
    if (!triedRootFallback) {
      triedRootFallback = true;
      img.src = '/dokumentacja-wzorce/pas-zodiaku-gwiazdozbiory.png';
    }
  };
  img.src = ZODIAC_BELT_ART_URL;
}

function getStarGlowSpriteTexture(): THREE.CanvasTexture {
  if (cachedStarSpriteTexture) return cachedStarSpriteTexture;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.22, 'rgba(235, 246, 255, 0.92)');
    grad.addColorStop(0.5, 'rgba(147, 197, 253, 0.34)');
    grad.addColorStop(1, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.sharedCache = true;
  tex.needsUpdate = true;
  cachedStarSpriteTexture = tex;
  return tex;
}

function paintSmokedBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, maxAlpha: number): void {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, 'rgba(3, 6, 14, 0)');
  grad.addColorStop(0.14, `rgba(3, 6, 14, ${(maxAlpha * 0.78).toFixed(3)})`);
  grad.addColorStop(0.32, `rgba(3, 6, 14, ${(maxAlpha * 0.94).toFixed(3)})`);
  grad.addColorStop(0.5, `rgba(2, 5, 12, ${maxAlpha.toFixed(3)})`);
  grad.addColorStop(0.68, `rgba(3, 6, 14, ${(maxAlpha * 0.94).toFixed(3)})`);
  grad.addColorStop(0.86, `rgba(3, 6, 14, ${(maxAlpha * 0.78).toFixed(3)})`);
  grad.addColorStop(1.0, 'rgba(3, 6, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
}

function paintConstellationLabelsOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mirrorEachLabelX = false
): void {
  const lonToX = (lon: number) => (((lon % 360) + 360) % 360 / 360) * w;
  const latToY = (lat: number) => ((MAX_BELT_LAT_DEG - lat) / (2 * MAX_BELT_LAT_DEG)) * h;

  const drawTextAt = (text: string, x: number, y: number) => {
    if (!mirrorEachLabelX) {
      ctx.fillText(text, x, y);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(-1, 1);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const con of ZODIAC_CONSTELLATIONS_J2000) {
    const cx = lonToX(con.labelLonJ2000);
    const cy = latToY(con.labelLatJ2000);

    // Monochromatyczny symbol i nazwa gwiazdozbioru w stylu Stellarium (bez kolorowych ramek)
    ctx.font = '600 25px "Inter", "Segoe UI Symbol", system-ui, sans-serif';
    ctx.shadowColor = 'rgba(2, 6, 16, 0.96)';
    ctx.shadowBlur = 7;
    ctx.fillStyle = mirrorEachLabelX
      ? 'rgba(147, 197, 253, 0.86)'
      : 'rgba(165, 212, 255, 0.96)';
    drawTextAt(`${con.symbol} ${con.namePl}`, cx, cy);

    // Etykiety głównych gwiazd orientacyjnych (Aldebaran, Regulus, Spika, Antares itd.)
    ctx.font = '500 17px "Inter", system-ui, sans-serif';
    for (const s of con.stars) {
      if (!s.labelPl) continue;
      const { lonDeg, latDeg } = j2000EqToEclipticDeg(s.raDeg, s.decDeg);
      if (Math.abs(latDeg) > MAX_BELT_LAT_DEG - 1.5) continue;
      const sx = lonToX(lonDeg);
      const sy = latToY(latDeg) + 17;
      ctx.fillStyle = mirrorEachLabelX
        ? 'rgba(226, 232, 240, 0.78)'
        : 'rgba(236, 244, 255, 0.90)';
      drawTextAt(s.labelPl, sx, sy);
    }
  }
  ctx.restore();
}

function createBeltCanvasTexture(
  maxAnisotropy: number,
  isInnerBackSide: boolean
): THREE.CanvasTexture {
  const w = 4096;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    paintSmokedBackdrop(ctx, w, h, isInnerBackSide ? 0.74 : 0.84);
    paintConstellationLabelsOnCanvas(ctx, w, h, isInnerBackSide);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(16, maxAnisotropy);
  tex.userData.sharedCache = true;
  tex.needsUpdate = true;

  onBeltArtImageReady((img) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.filter = isInnerBackSide
      ? 'brightness(1.14) contrast(1.06)'
      : 'brightness(1.26) contrast(1.12)';
    ctx.drawImage(img, 0, 0, w, h);
    ctx.restore();
    paintConstellationLabelsOnCanvas(ctx, w, h, isInnerBackSide);
    tex.needsUpdate = true;
  });

  return tex;
}

function getZodiacBeltOuterTexture(maxAnisotropy: number): THREE.CanvasTexture {
  if (!cachedOuterTexture) {
    cachedOuterTexture = createBeltCanvasTexture(maxAnisotropy, false);
  }
  return cachedOuterTexture;
}

function getZodiacBeltInnerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  if (!cachedInnerTexture) {
    cachedInnerTexture = createBeltCanvasTexture(maxAnisotropy, true);
  }
  return cachedInnerTexture;
}

export interface BuildZodiacConstellationBeltOptions {
  tiltQuat: THREE.Quaternion;
  horoscopeTiltQuat: THREE.Quaternion;
  currentDate?: Date;
  maxAnisotropy?: number;
  cfg?: M3Config;
}

/**
 * Buduje zakrzywiony pas gwiazdozbiorów Zodiaku oplatający skórę środkowej bańki (M3_CONFIG)
 * i stojący prostopadle do płaskiej obręczy Zodiaku (horoscopeTiltQuat):
 * - przyciemniona, miękko wygaszana wstęga tła z monochromatycznymi rysunkami 12 gwiazdozbiorów (styl Stellarium),
 * - wszystkie 12 gwiazdozbiorów (z zachowaniem rzeczywistej geometrii gwiazd) zgrane 1:1 ze znakami na obręczy,
 * - wektorowe linie konstelacji, punkty gwiazd o realnej jasności oraz podziałki 12 sektorów co 30°.
 */
export function buildZodiacConstellationBelt({
  tiltQuat,
  horoscopeTiltQuat,
  currentDate,
  maxAnisotropy = 8,
  cfg = M3_CONFIG,
}: BuildZodiacConstellationBeltOptions): THREE.Group {
  void currentDate;
  const group = new THREE.Group();
  const invTiltQuat = tiltQuat.clone().invert();

  const _tmpLocal = new THREE.Vector3();
  const rtSqMinusRcSq = cfg.rT * cfg.rT - cfg.RT * cfg.RT;

  const projectEclipticOntoMiddleBubble = (
    lonTropicalDeg: number,
    latDeg: number,
    radialScale = 0.996
  ): THREE.Vector3 => {
    const beta = latDeg * DEG2RAD;
    const cosB = Math.cos(beta);
    const sinB = Math.sin(beta);
    const dirWorld = ccwVecXZ(cosB, getCCWAngle(lonTropicalDeg), sinB)
      .applyQuaternion(horoscopeTiltQuat)
      .normalize();

    _tmpLocal.copy(dirWorld).applyQuaternion(invTiltQuat);
    const cosLat = Math.hypot(_tmpLocal.x, _tmpLocal.z);
    const disc = Math.max(0, cfg.RT * cfg.RT * cosLat * cosLat + rtSqMinusRcSq);
    const tSurface = cfg.RT * cosLat + Math.sqrt(disc);
    return dirWorld.multiplyScalar(tSurface * radialScale);
  };

  // 1. Zakrzywiona siatka wstęgi oplatającej środkową bańkę (±19,5° prostopadle do obręczy Zodiaku)
  const uSegs = 144;
  const bSegs = 16;
  const vertCount = (uSegs + 1) * (bSegs + 1);
  const posArr = new Float32Array(vertCount * 3);
  const uvArr = new Float32Array(vertCount * 2);
  const idxArr: number[] = [];

  let vPtr = 0;
  let uvPtr = 0;
  for (let iu = 0; iu <= uSegs; iu++) {
    const uFrac = iu / uSegs;
    const lonAligned = uFrac * 360 + ZODIAC_RING_LOCK_OFFSET_DEG;
    for (let ib = 0; ib <= bSegs; ib++) {
      const bFrac = ib / bSegs;
      const latDeg = MAX_BELT_LAT_DEG * (1 - 2 * bFrac);
      const pt = projectEclipticOntoMiddleBubble(lonAligned, latDeg, 0.996);
      posArr[vPtr++] = pt.x;
      posArr[vPtr++] = pt.y;
      posArr[vPtr++] = pt.z;

      uvArr[uvPtr++] = uFrac;
      uvArr[uvPtr++] = 1 - bFrac;
    }
  }

  for (let iu = 0; iu < uSegs; iu++) {
    for (let ib = 0; ib < bSegs; ib++) {
      const a = iu * (bSegs + 1) + ib;
      const b = (iu + 1) * (bSegs + 1) + ib;
      const c = (iu + 1) * (bSegs + 1) + (ib + 1);
      const d = iu * (bSegs + 1) + (ib + 1);
      // Normale skierowane na zewnątrz (FrontSide)
      idxArr.push(a, d, b, b, d, c);
    }
  }

  const bandGeo = new THREE.BufferGeometry();
  bandGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  bandGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  bandGeo.setIndex(idxArr);

  // Wewnętrzna strona (BackSide: ta sama grafika 4K z pre-odbitymi napisami, więc od środka i przez bańkę wszystko czyta się normalnie od lewej do prawej)
  const innerBandMesh = new THREE.Mesh(
    bandGeo,
    new THREE.MeshBasicMaterial({
      map: getZodiacBeltInnerTexture(maxAnisotropy),
      transparent: true,
      opacity: 0.86,
      side: THREE.BackSide,
      depthWrite: false,
    })
  );
  innerBandMesh.renderOrder = 2;
  group.add(innerBandMesh);

  // Zewnętrzna strona (FrontSide: ciemna wstęga + monochromatyczne rysunki gwiazdozbiorów + polskie nazwy)
  const outerBandMesh = new THREE.Mesh(
    bandGeo,
    new THREE.MeshBasicMaterial({
      map: getZodiacBeltOuterTexture(maxAnisotropy),
      transparent: true,
      opacity: 0.98,
      side: THREE.FrontSide,
      depthWrite: false,
    })
  );
  outerBandMesh.renderOrder = 4;
  group.add(outerBandMesh);

  // 2. Subtelna przerywana oś ekliptyki (β = 0°) oraz krawędzie pasa (±17,4°) i 12 podziałek co 30°
  const eclipticPts: THREE.Vector3[] = [];
  const upperRimPts: THREE.Vector3[] = [];
  const lowerRimPts: THREE.Vector3[] = [];
  const rimSteps = 144;
  for (let i = 0; i <= rimSteps; i++) {
    const lon = (i / rimSteps) * 360;
    eclipticPts.push(projectEclipticOntoMiddleBubble(lon, 0, 0.998));
    upperRimPts.push(projectEclipticOntoMiddleBubble(lon, 17.4, 0.997));
    lowerRimPts.push(projectEclipticOntoMiddleBubble(lon, -17.4, 0.997));
  }

  const eclipticLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(eclipticPts),
    new THREE.LineDashedMaterial({
      color: 0xfbbf24,
      dashSize: 0.55,
      gapSize: 0.45,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  eclipticLine.computeLineDistances();
  eclipticLine.renderOrder = 5;

  const rimMat = new THREE.LineBasicMaterial({
    color: 0x64748b,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const upperRimLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(upperRimPts), rimMat);
  upperRimLine.renderOrder = 5;
  const lowerRimLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(lowerRimPts), rimMat);
  lowerRimLine.renderOrder = 5;
  group.add(eclipticLine, upperRimLine, lowerRimLine);

  // 12 pionowych przegród znaków Zodiaku (co 30° dokładnie nad granicami znaków na płaskiej obręczy)
  const sectorDivCoords: number[] = [];
  for (let s = 0; s < 12; s++) {
    const lonBound = s * 30;
    const divSteps = 12;
    let prev = projectEclipticOntoMiddleBubble(lonBound, -17.4, 0.998);
    for (let k = 1; k <= divSteps; k++) {
      const lat = -17.4 + (34.8 * k) / divSteps;
      const curr = projectEclipticOntoMiddleBubble(lonBound, lat, 0.998);
      sectorDivCoords.push(prev.x, prev.y, prev.z, curr.x, curr.y, curr.z);
      prev = curr;
    }
  }

  const sectorDivGeo = new THREE.BufferGeometry();
  sectorDivGeo.setAttribute('position', new THREE.Float32BufferAttribute(sectorDivCoords, 3));
  const sectorDivLines = new THREE.LineSegments(
    sectorDivGeo,
    new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    })
  );
  sectorDivLines.renderOrder = 5;
  group.add(sectorDivLines);

  // 3. Wektorowe linie konstelacji (błękit Stellarium) oraz gwiazdy zgrane 1:1 ze znakami na obręczy
  const edgeCoords: number[] = [];
  const brightStarPos: number[] = [];
  const brightStarCol: number[] = [];
  const normalStarPos: number[] = [];
  const normalStarCol: number[] = [];
  const tmpColor = new THREE.Color();

  for (const con of ZODIAC_CONSTELLATIONS_J2000) {
    const starCoords = new Map<string, { lon: number; lat: number }>();

    for (const s of con.stars) {
      const { lonDeg, latDeg } = j2000EqToEclipticDeg(s.raDeg, s.decDeg);
      const clampedLat = THREE.MathUtils.clamp(latDeg, -MAX_BELT_LAT_DEG + 0.4, MAX_BELT_LAT_DEG - 0.4);
      const lonAligned = lonDeg + ZODIAC_RING_LOCK_OFFSET_DEG;
      starCoords.set(s.id, { lon: lonAligned, lat: clampedLat });

      const pt = projectEclipticOntoMiddleBubble(lonAligned, clampedLat, 1.000);
      tmpColor.set(s.color || '#e0f2fe');
      if (s.mag <= 2.1) {
        brightStarPos.push(pt.x, pt.y, pt.z);
        brightStarCol.push(tmpColor.r, tmpColor.g, tmpColor.b);
      } else {
        normalStarPos.push(pt.x, pt.y, pt.z);
        normalStarCol.push(tmpColor.r, tmpColor.g, tmpColor.b);
      }
    }

    for (const [idA, idB] of con.edges) {
      const a = starCoords.get(idA);
      const b = starCoords.get(idB);
      if (!a || !b) continue;

      let dLon = b.lon - a.lon;
      if (dLon > 180) dLon -= 360;
      if (dLon < -180) dLon += 360;

      const subSegs = 4;
      let prevPt = projectEclipticOntoMiddleBubble(a.lon, a.lat, 0.999);
      for (let step = 1; step <= subSegs; step++) {
        const t = step / subSegs;
        const curPt = projectEclipticOntoMiddleBubble(
          a.lon + dLon * t,
          a.lat + (b.lat - a.lat) * t,
          0.999
        );
        edgeCoords.push(prevPt.x, prevPt.y, prevPt.z, curPt.x, curPt.y, curPt.z);
        prevPt = curPt;
      }
    }
  }

  if (edgeCoords.length > 0) {
    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgeCoords, 3));
    const edgeLines = new THREE.LineSegments(
      edgeGeo,
      new THREE.LineBasicMaterial({
        color: 0x6b8cff,
        transparent: true,
        opacity: 0.74,
        depthWrite: false,
      })
    );
    edgeLines.renderOrder = 6;
    group.add(edgeLines);
  }

  const starTex = getStarGlowSpriteTexture();

  if (normalStarPos.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(normalStarPos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(normalStarCol, 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: starTex,
        size: 0.56,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    pts.renderOrder = 7;
    group.add(pts);
  }

  if (brightStarPos.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(brightStarPos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(brightStarCol, 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: starTex,
        size: 1.08,
        sizeAttenuation: true,
        vertexColors: true,
        transparent: true,
        opacity: 1.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    pts.renderOrder = 8;
    group.add(pts);
  }

  return group;
}
