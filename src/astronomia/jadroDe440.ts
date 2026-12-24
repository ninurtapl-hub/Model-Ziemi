/**
 * Bezpośredni czytnik numerycznych wielomianów Czebyszewa JPL DE440 oraz małych ciał JPL Horizons / sb441-n16 (1899–2101) w układzie ICRF3 (EQJ).
 * Wczytuje lokalne, wycięte bezstratnie pliki binarne `/ephemeris/de440_1900_2100.bin` oraz `/ephemeris/small_bodies_1900_2100.bin` (IEEE-754 Float64)
 * wygenerowane bezpośrednio z oficjalnych jąder NASA JPL NAIF `de440s.bsp`, `plu060` oraz indywidualnych plików SPK JPL Horizons.
 */

export interface De440Segment {
  target: number;
  center: number;
  ncoeff: number;
  count: number;
  initSec: number;
  intlen: number;
  endSec: number;
  f64: Float64Array;
}

export interface De440StateVecKm {
  pos: [number, number, number];
  vel: [number, number, number];
}

export interface De440EvaluatedSystem {
  tdbMinusTtSec: number;
  sunApparentGeoEqjKm: [number, number, number];
  moonApparentGeoEqjKm: [number, number, number];
  moonGeometricGeoEqjKm: [number, number, number];
  vSunGeoEqjKmPerSec: [number, number, number];
  vMoonGeoEqjKmPerSec: [number, number, number];
  mercuryHelioEqjKm: [number, number, number];
  vMercuryHelioEqjKmPerSec: [number, number, number];
  venusHelioEqjKm: [number, number, number];
  vVenusHelioEqjKmPerSec: [number, number, number];
}

const C_LIGHT_KM_PER_SEC = 299792.458;

let loadedSegments: Map<number, De440Segment> | null = null;
let loadedSmallBodySegments: Map<number, De440Segment[]> | null = null;
let loadedEmrat = 81.30056822149722;
let minCoveredSec = -Infinity;
let maxCoveredSec = Infinity;
let loadingPromise: Promise<boolean> | null = null;
let loadingSmallPromise: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((cb) => cb());
}

export function parseDe440SliceBuffer(buf: ArrayBuffer): boolean {
  if (buf.byteLength < 64) return false;
  const magicBytes = new Uint8Array(buf, 0, 8);
  const magic = String.fromCharCode(...magicBytes);
  if (magic !== 'DE440SL1') return false;

  const dv = new DataView(buf);
  const numSegs = dv.getUint32(8, true);
  const emrat = dv.getFloat64(16, true);
  const map = new Map<number, De440Segment>();

  let tStartMax = -Infinity;
  let tEndMin = Infinity;

  for (let i = 0; i < numSegs; i++) {
    const base = 24 + i * 40;
    const target = dv.getInt32(base, true);
    const center = dv.getInt32(base + 4, true);
    const ncoeff = dv.getInt32(base + 8, true);
    const count = dv.getInt32(base + 12, true);
    const initSec = dv.getFloat64(base + 16, true);
    const intlen = dv.getFloat64(base + 24, true);
    const byteOffset = dv.getUint32(base + 32, true);
    const byteLength = dv.getUint32(base + 36, true);
    if (byteOffset + byteLength > buf.byteLength) return false;

    const alignedBuf =
      byteOffset % 8 === 0
        ? new Float64Array(buf, byteOffset, byteLength / 8)
        : new Float64Array(buf.slice(byteOffset, byteOffset + byteLength));

    const endSec = initSec + count * intlen;
    map.set(target, {
      target,
      center,
      ncoeff,
      count,
      initSec,
      intlen,
      endSec,
      f64: alignedBuf,
    });

    if (initSec > tStartMax) tStartMax = initSec;
    if (endSec < tEndMin) tEndMin = endSec;
  }

  if (!map.has(10) || !map.has(3) || !map.has(301) || !map.has(1) || !map.has(2)) {
    return false;
  }

  loadedSegments = map;
  loadedEmrat = emrat;
  minCoveredSec = tStartMax + 600.0;
  maxCoveredSec = tEndMin - 600.0;
  notifyListeners();
  return true;
}

export function parseSmallBodiesSliceBuffer(buf: ArrayBuffer): boolean {
  if (buf.byteLength < 64) return false;
  const magicBytes = new Uint8Array(buf, 0, 8);
  const magic = String.fromCharCode(...magicBytes);
  if (magic !== 'DE440SL1') return false;

  const dv = new DataView(buf);
  const numSegs = dv.getUint32(8, true);
  const multiMap = new Map<number, De440Segment[]>();

  for (let i = 0; i < numSegs; i++) {
    const base = 24 + i * 40;
    const target = dv.getInt32(base, true);
    const center = dv.getInt32(base + 4, true);
    const ncoeff = dv.getInt32(base + 8, true);
    const count = dv.getInt32(base + 12, true);
    const initSec = dv.getFloat64(base + 16, true);
    const intlen = dv.getFloat64(base + 24, true);
    const byteOffset = dv.getUint32(base + 32, true);
    const byteLength = dv.getUint32(base + 36, true);
    if (byteOffset + byteLength > buf.byteLength) return false;

    const alignedBuf =
      byteOffset % 8 === 0
        ? new Float64Array(buf, byteOffset, byteLength / 8)
        : new Float64Array(buf.slice(byteOffset, byteOffset + byteLength));

    const seg: De440Segment = {
      target,
      center,
      ncoeff,
      count,
      initSec,
      intlen,
      endSec: initSec + count * intlen,
      f64: alignedBuf,
    };

    const list = multiMap.get(target);
    if (list) {
      list.push(seg);
      list.sort((a, b) => a.initSec - b.initSec);
    } else {
      multiMap.set(target, [seg]);
    }
  }

  loadedSmallBodySegments = multiMap;
  notifyListeners();
  return true;
}

export function isDe440KernelReady(): boolean {
  return loadedSegments !== null;
}

export function isSmallBodiesKernelReady(): boolean {
  return loadedSmallBodySegments !== null;
}

export function getLoadedEmrat(): number {
  return loadedEmrat;
}

export function isTtWithinDe440Coverage(ttDaysFromJ2000: number): boolean {
  if (!loadedSegments) return false;
  const tSec = ttDaysFromJ2000 * 86400.0;
  return tSec >= minCoveredSec && tSec <= maxCoveredSec;
}

export function isEtWithinDe440Coverage(etSec: number): boolean {
  if (!loadedSegments) return false;
  return etSec >= minCoveredSec && etSec <= maxCoveredSec;
}

export function subscribeDe440Kernel(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function ensureDe440KernelLoaded(): Promise<boolean> {
  if (loadedSegments) return Promise.resolve(true);
  if (loadingPromise) return loadingPromise;
  if (typeof fetch === 'undefined') return Promise.resolve(false);

  loadingPromise = fetch('/ephemeris/de440_1900_2100.bin')
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((buf) => parseDe440SliceBuffer(buf))
    .catch(() => {
      loadingPromise = null;
      return false;
    });

  return loadingPromise;
}

export function ensureSmallBodiesKernelLoaded(): Promise<boolean> {
  if (loadedSmallBodySegments) return Promise.resolve(true);
  if (loadingSmallPromise) return loadingSmallPromise;
  if (typeof fetch === 'undefined') return Promise.resolve(false);

  loadingSmallPromise = fetch('/ephemeris/small_bodies_1900_2100.bin')
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.arrayBuffer();
    })
    .then((buf) => parseSmallBodiesSliceBuffer(buf))
    .catch(() => {
      loadingSmallPromise = null;
      return false;
    });

  return loadingSmallPromise;
}

function evalChebyshevSegment(seg: De440Segment, tSec: number): De440StateVecKm {
  let idx = Math.floor((tSec - seg.initSec) / seg.intlen);
  if (idx < 0) idx = 0;
  if (idx >= seg.count) idx = seg.count - 1;

  const mid = seg.initSec + (idx + 0.5) * seg.intlen;
  const rad = 0.5 * seg.intlen;
  const s = (tSec - mid) / rad;
  const nc = seg.ncoeff;
  const base = idx * 3 * nc;
  const arr = seg.f64;

  const pos: [number, number, number] = [0, 0, 0];
  const vel: [number, number, number] = [0, 0, 0];

  for (let ax = 0; ax < 3; ax++) {
    const off = base + ax * nc;
    let T0 = 1.0;
    let T1 = s;
    let p = arr[off] + arr[off + 1] * s;
    let dT0 = 0.0;
    let dT1 = 1.0;
    let v = arr[off + 1];

    for (let k = 2; k < nc; k++) {
      const Tk = 2.0 * s * T1 - T0;
      const dTk = 2.0 * T1 + 2.0 * s * dT1 - dT0;
      const ck = arr[off + k];
      p += ck * Tk;
      v += ck * dTk;
      T0 = T1;
      T1 = Tk;
      dT0 = dT1;
      dT1 = dTk;
    }
    pos[ax] = p;
    vel[ax] = v / rad;
  }

  return { pos, vel };
}

/**
 * Odruch kołowy środka masy samego Plutona (kod NAIF 999) wokół Barycentrum Układu Pluton–Charon (kod 9)
 * według elementów efemerydy satelitarnej `plu060.bsp` (M. Brozović 2024, ICRF J2000:
 * półoś A = 2131,45 km, okres 6,38723 d, nachylenie 96,245°, węzeł 223,008°).
 */
function evalPlu060ReflexOffsetKm(etSec: number): De440StateVecKm {
  const deg2rad = Math.PI / 180.0;
  const aKm = 2131.45;
  const inc = 96.2447 * deg2rad;
  const om = 223.008 * deg2rad;
  const nRadSec = 6.5240e-4 * deg2rad;
  const u0 = (314.8931 + 169.2311) * deg2rad;
  const u = u0 + nRadSec * etSec;

  const cu = Math.cos(u);
  const su = Math.sin(u);
  const cOm = Math.cos(om);
  const sOm = Math.sin(om);
  const cInc = Math.cos(inc);
  const sInc = Math.sin(inc);

  const px = aKm * (cOm * cu - sOm * su * cInc);
  const py = aKm * (sOm * cu + cOm * su * cInc);
  const pz = aKm * (su * sInc);

  const vMag = aKm * nRadSec;
  const vx = vMag * (-cOm * su - sOm * cu * cInc);
  const vy = vMag * (-sOm * su + cOm * cu * cInc);
  const vz = vMag * (cu * sInc);

  return {
    pos: [px, py, pz],
    vel: [vx, vy, vz],
  };
}

/**
 * Wyznacza barycentryczny wektor położenia [km] i prędkości [km/s] względem Barycentrum Układu Słonecznego (SSB, kod 0)
 * w układzie ICRF3 (EQJ) dla dowolnego obiektu załadowanego w `de440_1900_2100.bin` lub `small_bodies_1900_2100.bin`.
 */
export function evaluateBarycentricStateAtEtSec(
  naifId: number,
  etSec: number
): De440StateVecKm | null {
  if (!loadedSegments || etSec < minCoveredSec || etSec > maxCoveredSec) {
    return null;
  }

  // Słońce (10) lub barycentra planet (1/199, 2/299, 3, 4/499, 5, 6, 7, 8, 9)
  const mappedPlanetId =
    naifId === 199 ? 1 : naifId === 299 ? 2 : naifId === 499 ? 4 : naifId;

  if (
    mappedPlanetId === 10 ||
    mappedPlanetId === 1 ||
    mappedPlanetId === 2 ||
    mappedPlanetId === 3 ||
    mappedPlanetId === 4 ||
    mappedPlanetId === 5 ||
    mappedPlanetId === 6 ||
    mappedPlanetId === 7 ||
    mappedPlanetId === 8 ||
    mappedPlanetId === 9
  ) {
    const seg = loadedSegments.get(mappedPlanetId);
    return seg ? evalChebyshevSegment(seg, etSec) : null;
  }

  // Środek masy Ziemi (399): r_EMB - r_301 / EMRAT (gdzie seg_301 ma środek w EMB = 3)
  if (naifId === 399) {
    const segEmb = loadedSegments.get(3);
    const seg301 = loadedSegments.get(301);
    if (!segEmb || !seg301) return null;
    const emb = evalChebyshevSegment(segEmb, etSec);
    const mRelEmb = evalChebyshevSegment(seg301, etSec);
    const invE = 1.0 / loadedEmrat;
    return {
      pos: [
        emb.pos[0] - mRelEmb.pos[0] * invE,
        emb.pos[1] - mRelEmb.pos[1] * invE,
        emb.pos[2] - mRelEmb.pos[2] * invE,
      ],
      vel: [
        emb.vel[0] - mRelEmb.vel[0] * invE,
        emb.vel[1] - mRelEmb.vel[1] * invE,
        emb.vel[2] - mRelEmb.vel[2] * invE,
      ],
    };
  }

  // Środek masy Księżyca (301 względem SSB 0): r_EMB + r_301_rel_EMB
  if (naifId === 301) {
    const segEmb = loadedSegments.get(3);
    const seg301 = loadedSegments.get(301);
    if (!segEmb || !seg301) return null;
    const emb = evalChebyshevSegment(segEmb, etSec);
    const mRelEmb = evalChebyshevSegment(seg301, etSec);
    return {
      pos: [
        emb.pos[0] + mRelEmb.pos[0],
        emb.pos[1] + mRelEmb.pos[1],
        emb.pos[2] + mRelEmb.pos[2],
      ],
      vel: [
        emb.vel[0] + mRelEmb.vel[0],
        emb.vel[1] + mRelEmb.vel[1],
        emb.vel[2] + mRelEmb.vel[2],
      ],
    };
  }

  // Środek masy samego Plutona (999 = 9 + plu060)
  if (naifId === 999) {
    const seg9 = loadedSegments.get(9);
    if (!seg9) return null;
    const bary9 = evalChebyshevSegment(seg9, etSec);
    const reflex = evalPlu060ReflexOffsetKm(etSec);
    return {
      pos: [
        bary9.pos[0] + reflex.pos[0],
        bary9.pos[1] + reflex.pos[1],
        bary9.pos[2] + reflex.pos[2],
      ],
      vel: [
        bary9.vel[0] + reflex.vel[0],
        bary9.vel[1] + reflex.vel[1],
        bary9.vel[2] + reflex.vel[2],
      ],
    };
  }

  // Małe ciała (20 obiektów: Ceres..Apophis w `small_bodies_1900_2100.bin`, center = 0 SSB)
  if (loadedSmallBodySegments) {
    const segList = loadedSmallBodySegments.get(naifId);
    if (segList && segList.length > 0) {
      let chosen = segList[segList.length - 1];
      for (let i = 0; i < segList.length; i++) {
        if (etSec <= segList[i].endSec) {
          chosen = segList[i];
          break;
        }
      }
      const st = evalChebyshevSegment(chosen, etSec);
      if (chosen.center === 0) {
        return st;
      }
      if (chosen.center === 10) {
        const sun = loadedSegments.get(10);
        if (!sun) return null;
        const sunSt = evalChebyshevSegment(sun, etSec);
        return {
          pos: [
            sunSt.pos[0] + st.pos[0],
            sunSt.pos[1] + st.pos[1],
            sunSt.pos[2] + st.pos[2],
          ],
          vel: [
            sunSt.vel[0] + st.vel[0],
            sunSt.vel[1] + st.vel[1],
            sunSt.vel[2] + st.vel[2],
          ],
        };
      }
    }
  }

  return null;
}

/**
 * Wyznacza dokładne wektory położenia i analityczne pochodne prędkości Słońca, Księżyca, Ziemi,
 * Merkurego i Wenus bezpośrednio z wielomianów Czebyszewa JPL DE440 w układzie ICRF3 (EQJ),
 * z poprawką relatywistyczną TDB - TT oraz czasem biegu światła między ciałami.
 */
export function evaluateDe440SystemAtTt(ttDaysFromJ2000: number): De440EvaluatedSystem | null {
  if (!loadedSegments || !isTtWithinDe440Coverage(ttDaysFromJ2000)) {
    return null;
  }

  const gRad = ((357.52772 + 0.9856002831 * ttDaysFromJ2000) * Math.PI) / 180.0;
  const tdbMinusTtSec = 0.001657 * Math.sin(gRad) + 0.000022 * Math.sin(2.0 * gRad);
  const tObs = ttDaysFromJ2000 * 86400.0 + tdbMinusTtSec;

  const segSun = loadedSegments.get(10)!;
  const segEmb = loadedSegments.get(3)!;
  const segMoon = loadedSegments.get(301)!;
  const segMerc = loadedSegments.get(1)!;
  const segVenus = loadedSegments.get(2)!;

  const invEmrat = 1.0 / loadedEmrat;
  const embObs = evalChebyshevSegment(segEmb, tObs);
  const mEmbObs = evalChebyshevSegment(segMoon, tObs);
  const sunObs = evalChebyshevSegment(segSun, tObs);

  const rEarth: [number, number, number] = [
    embObs.pos[0] - mEmbObs.pos[0] * invEmrat,
    embObs.pos[1] - mEmbObs.pos[1] * invEmrat,
    embObs.pos[2] - mEmbObs.pos[2] * invEmrat,
  ];
  const vEarth: [number, number, number] = [
    embObs.vel[0] - mEmbObs.vel[0] * invEmrat,
    embObs.vel[1] - mEmbObs.vel[1] * invEmrat,
    embObs.vel[2] - mEmbObs.vel[2] * invEmrat,
  ];

  // Słońce z opóźnieniem biegu światła i aberracją ruchu Ziemi (czas przelotu fotonu ~499 s)
  let tauS = 499.0;
  let sunRet = sunObs;
  for (let it = 0; it < 2; it++) {
    sunRet = evalChebyshevSegment(segSun, tObs - tauS);
    tauS =
      Math.hypot(
        sunRet.pos[0] - rEarth[0],
        sunRet.pos[1] - rEarth[1],
        sunRet.pos[2] - rEarth[2]
      ) / C_LIGHT_KM_PER_SEC;
  }
  const sunApparentGeoEqjKm: [number, number, number] = [
    sunRet.pos[0] - rEarth[0] + tauS * vEarth[0],
    sunRet.pos[1] - rEarth[1] + tauS * vEarth[1],
    sunRet.pos[2] - rEarth[2] + tauS * vEarth[2],
  ];
  const vSunGeoEqjKmPerSec: [number, number, number] = [
    sunRet.vel[0] - vEarth[0],
    sunRet.vel[1] - vEarth[1],
    sunStVel(sunRet.vel[2], vEarth[2]),
  ];

  // Księżyc z czasem biegu światła (~1,28 s) do Ziemi dla promienia zaćmienia Słońca
  let tauM = 1.28;
  let embRetM = embObs;
  let mEmbRetM = mEmbObs;
  for (let it = 0; it < 2; it++) {
    embRetM = evalChebyshevSegment(segEmb, tObs - tauM);
    mEmbRetM = evalChebyshevSegment(segMoon, tObs - tauM);
    const rx = embRetM.pos[0] + mEmbRetM.pos[0] - rEarth[0];
    const ry = embRetM.pos[1] + mEmbRetM.pos[1] - rEarth[1];
    const rz = embRetM.pos[2] + mEmbRetM.pos[2] - rEarth[2];
    tauM = Math.hypot(rx, ry, rz) / C_LIGHT_KM_PER_SEC;
  }
  const moonApparentGeoEqjKm: [number, number, number] = [
    embRetM.pos[0] + mEmbRetM.pos[0] - rEarth[0] + tauM * vEarth[0],
    embRetM.pos[1] + mEmbRetM.pos[1] - rEarth[1] + tauM * vEarth[1],
    embRetM.pos[2] + mEmbRetM.pos[2] - rEarth[2] + tauM * vEarth[2],
  ];

  // Chwilowy geometryczny wektor Ziemia -> Księżyc oraz jego analityczna prędkość
  const moonFactor = 1.0 + invEmrat;
  const moonGeometricGeoEqjKm: [number, number, number] = [
    mEmbObs.pos[0] * moonFactor,
    mEmbObs.pos[1] * moonFactor,
    mEmbObs.pos[2] * moonFactor,
  ];
  const vMoonGeoEqjKmPerSec: [number, number, number] = [
    mEmbObs.vel[0] * moonFactor,
    mEmbObs.vel[1] * moonFactor,
    mEmbObs.vel[2] * moonFactor,
  ];

  // Heliocentryczne położenia i prędkości Merkurego oraz Wenus
  const mercObs = evalChebyshevSegment(segMerc, tObs);
  const venusObs = evalChebyshevSegment(segVenus, tObs);

  const mercuryHelioEqjKm: [number, number, number] = [
    mercObs.pos[0] - sunObs.pos[0],
    mercObs.pos[1] - sunObs.pos[1],
    mercObs.pos[2] - sunObs.pos[2],
  ];
  const vMercuryHelioEqjKmPerSec: [number, number, number] = [
    mercObs.vel[0] - sunObs.vel[0],
    mercObs.vel[1] - sunObs.vel[1],
    mercObs.vel[2] - sunObs.vel[2],
  ];

  const venusHelioEqjKm: [number, number, number] = [
    venusObs.pos[0] - sunObs.pos[0],
    venusObs.pos[1] - sunObs.pos[1],
    venusObs.pos[2] - sunObs.pos[2],
  ];
  const vVenusHelioEqjKmPerSec: [number, number, number] = [
    venusObs.vel[0] - sunObs.vel[0],
    venusObs.vel[1] - sunObs.vel[1],
    venusObs.vel[2] - sunObs.vel[2],
  ];

  return {
    tdbMinusTtSec,
    sunApparentGeoEqjKm,
    moonApparentGeoEqjKm,
    moonGeometricGeoEqjKm,
    vSunGeoEqjKmPerSec,
    vMoonGeoEqjKmPerSec,
    mercuryHelioEqjKm,
    vMercuryHelioEqjKmPerSec,
    venusHelioEqjKm,
    vVenusHelioEqjKmPerSec,
  };
}

function sunStVel(vs: number, ve: number): number {
  return vs - ve;
}
