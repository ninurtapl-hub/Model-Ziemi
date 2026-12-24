import * as THREE from 'three';
import * as topojson from 'topojson-client';
// @ts-ignore - pliki JSON biblioteki world-atlas
import land50m from 'world-atlas/land-50m.json';
// @ts-ignore - pliki JSON biblioteki world-atlas
import countries50m from 'world-atlas/countries-50m.json';

export interface EarthTextureBundle {
  dayMap: THREE.Texture;
  nightAndSpecMap: THREE.CanvasTexture;
  cloudsMap: THREE.CanvasTexture;
}

/**
 * Generuje zestaw tekstur równokątnych Ziemi wysokiej rozdzielczości (4096x2048)
 * na podstawie kartografii wektorowej Natural Earth 1:50m (kontynenty, wyspy, jeziora,
 * granice państw, rzeźba biomów, batymetria oceanów i nocne światła miast),
 * z opcjonalnym doładowaniem mapy satelitarnej NASA Blue Marble po połączeniu z siecią.
 */
export function createEarthTextures(
  onTextureUpdated?: () => void
): EarthTextureBundle {
  const width = 4096;
  const height = 2048;

  // 1. Płótno mapy dziennej (kartografia Natural Earth 50m + cieniowanie biomów)
  const dayCanvas = document.createElement('canvas');
  dayCanvas.width = width;
  dayCanvas.height = height;
  const ctx = dayCanvas.getContext('2d')!;

  // Gradient batymetrii głębokich oceanów
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0.0, '#0c223d');
  oceanGrad.addColorStop(0.15, '#071b34');
  oceanGrad.addColorStop(0.5, '#05162c');
  oceanGrad.addColorStop(0.85, '#071b34');
  oceanGrad.addColorStop(1.0, '#0c223d');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Płótno mapy odbić i świateł nocnych (R = maska wody, G = światła miast, B = linia brzegowa)
  const specCanvas = document.createElement('canvas');
  specCanvas.width = 2048;
  specCanvas.height = 1024;
  const specCtx = specCanvas.getContext('2d')!;
  // Ocean: R=255 (woda=1), G=0 (brak świateł nocnych), B=0
  specCtx.fillStyle = 'rgb(255, 0, 0)';
  specCtx.fillRect(0, 0, specCanvas.width, specCanvas.height);

  interface UnwrappedRing {
    pts: [number, number][];
    minLon: number;
    maxLon: number;
    minLat: number;
    maxLat: number;
    avgLat: number;
    netSpanDeg: number;
  }

  const unwrapGeoRing = (ring: number[][], refCenterLon?: number): UnwrappedRing | null => {
    if (!ring || ring.length < 3) return null;
    let uLon = ring[0][0];
    while (uLon > 180) uLon -= 360;
    while (uLon < -180) uLon += 360;

    const pts: [number, number][] = [[uLon, ring[0][1]]];
    let minLon = uLon;
    let maxLon = uLon;
    let minLat = ring[0][1];
    let maxLat = ring[0][1];
    let latSum = ring[0][1];

    for (let i = 1; i < ring.length; i++) {
      let lon = ring[i][0];
      const lat = ring[i][1];
      while (lon - uLon > 180) lon -= 360;
      while (lon - uLon < -180) lon += 360;
      uLon = lon;
      pts.push([uLon, lat]);
      if (uLon < minLon) minLon = uLon;
      if (uLon > maxLon) maxLon = uLon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      latSum += lat;
    }

    const netSpanDeg = pts[pts.length - 1][0] - pts[0][0];

    // Wyrównanie pierścieni otworów do tego samego arkusza 360° co pierścień zewnętrzny
    if (refCenterLon !== undefined && Math.abs(netSpanDeg) <= 180) {
      const midLon = 0.5 * (minLon + maxLon);
      const shiftTurns = Math.round((refCenterLon - midLon) / 360);
      if (shiftTurns !== 0) {
        const delta = shiftTurns * 360;
        for (let i = 0; i < pts.length; i++) {
          pts[i][0] += delta;
        }
        minLon += delta;
        maxLon += delta;
      }
    }

    return {
      pts,
      minLon,
      maxLon,
      minLat,
      maxLat,
      avgLat: latSum / pts.length,
      netSpanDeg,
    };
  };

  // Rysuje pojedynczy wielokąt GeoJSON (pierścień zewnętrzny + otwory wewnętrzne, przejścia przez 180° i czapę polarną Antarktydy)
  const renderGeoPolygon = (
    targetCtx: CanvasRenderingContext2D,
    rings: number[][][],
    w: number,
    h: number,
    fill: boolean,
    stroke: boolean
  ) => {
    if (!rings || rings.length === 0) return;

    const unwrappedRings: UnwrappedRing[] = [];
    for (let rIdx = 0; rIdx < rings.length; rIdx++) {
      const refCenter =
        unwrappedRings.length > 0
          ? 0.5 * (unwrappedRings[0].minLon + unwrappedRings[0].maxLon)
          : undefined;
      const ur = unwrapGeoRing(rings[rIdx], refCenter);
      if (ur) unwrappedRings.push(ur);
    }
    if (unwrappedRings.length === 0) return;

    const hasPolarRing = unwrappedRings.some((ur) => Math.abs(ur.netSpanDeg) > 180);
    if (hasPolarRing) {
      // Wielokąt czapy polarnej (Antarktyda): pominięcie zdegenerowanych pierścieni 90° i domknięcie linii brzegowej do krawędzi bieguna
      for (const ur of unwrappedRings) {
        if (Math.abs(ur.maxLat - ur.minLat) < 1e-3 && Math.abs(ur.minLat) > 89.9) {
          continue;
        }
        const kMin = Math.floor((-180 - ur.maxLon) / 360) + 1;
        const kMax = Math.ceil((180 - ur.minLon) / 360) - 1;
        const poleY = ur.avgLat < 0 ? h : 0;

        for (let k = kMin; k <= kMax; k++) {
          const lonShift = k * 360;
          if (fill) {
            targetCtx.beginPath();
            const firstX = ((ur.pts[0][0] + lonShift + 180) / 360) * w;
            const firstY = ((90 - ur.pts[0][1]) / 180) * h;
            targetCtx.moveTo(firstX, firstY);
            for (let i = 1; i < ur.pts.length; i++) {
              const x = ((ur.pts[i][0] + lonShift + 180) / 360) * w;
              const y = ((90 - ur.pts[i][1]) / 180) * h;
              targetCtx.lineTo(x, y);
            }
            const lastX = ((ur.pts[ur.pts.length - 1][0] + lonShift + 180) / 360) * w;
            targetCtx.lineTo(lastX, poleY);
            targetCtx.lineTo(firstX, poleY);
            targetCtx.closePath();
            targetCtx.fill();
          }
          if (stroke) {
            targetCtx.beginPath();
            targetCtx.moveTo(
              ((ur.pts[0][0] + lonShift + 180) / 360) * w,
              ((90 - ur.pts[0][1]) / 180) * h
            );
            for (let i = 1; i < ur.pts.length; i++) {
              targetCtx.lineTo(
                ((ur.pts[i][0] + lonShift + 180) / 360) * w,
                ((90 - ur.pts[i][1]) / 180) * h
              );
            }
            targetCtx.stroke();
          }
        }
      }
      return;
    }

    // Standardowy zamknięty wielokąt: rysowanie obrysu i otworów jedną ścieżką złożoną
    const ext = unwrappedRings[0];
    const kMin = Math.floor((-180 - ext.maxLon) / 360) + 1;
    const kMax = Math.ceil((180 - ext.minLon) / 360) - 1;

    for (let k = kMin; k <= kMax; k++) {
      const lonShift = k * 360;
      targetCtx.beginPath();
      for (const ur of unwrappedRings) {
        targetCtx.moveTo(
          ((ur.pts[0][0] + lonShift + 180) / 360) * w,
          ((90 - ur.pts[0][1]) / 180) * h
        );
        for (let i = 1; i < ur.pts.length; i++) {
          targetCtx.lineTo(
            ((ur.pts[i][0] + lonShift + 180) / 360) * w,
            ((90 - ur.pts[i][1]) / 180) * h
          );
        }
        targetCtx.closePath();
      }
      if (fill) targetCtx.fill('evenodd');
      if (stroke) targetCtx.stroke();
    }
  };

  const renderGeoFeatureCollection = (
    targetCtx: CanvasRenderingContext2D,
    geo: any,
    w: number,
    h: number,
    fill: boolean,
    stroke: boolean
  ) => {
    const features = geo.type === 'FeatureCollection' ? geo.features : [geo];
    for (const feat of features) {
      const geom = feat.geometry || feat;
      if (!geom) continue;
      if (geom.type === 'Polygon') {
        renderGeoPolygon(targetCtx, geom.coordinates, w, h, fill, stroke);
      } else if (geom.type === 'MultiPolygon') {
        for (const poly of geom.coordinates) {
          renderGeoPolygon(targetCtx, poly, w, h, fill, stroke);
        }
      }
    }
  };

  try {
    const landGeo = topojson.feature(land50m as any, (land50m as any).objects.land);
    const countriesGeo = topojson.feature(
      countries50m as any,
      (countries50m as any).objects.countries
    );

    // Poświata szelfu kontynentalnego na mapie dziennej
    ctx.save();
    ctx.strokeStyle = 'rgba(14, 116, 144, 0.35)';
    ctx.lineWidth = 6;
    renderGeoFeatureCollection(ctx, landGeo, width, height, false, true);
    ctx.restore();

    // Gradient biomów lądowych zależny od szerokości geograficznej
    const landGrad = ctx.createLinearGradient(0, 0, 0, height);
    landGrad.addColorStop(0.0, '#e2e8f0'); // Lód Arktyki
    landGrad.addColorStop(0.11, '#94a3b8'); // Tundra
    landGrad.addColorStop(0.18, '#2d4c3e'); // Tajga
    landGrad.addColorStop(0.26, '#36593b'); // Strefa umiarkowana północna
    landGrad.addColorStop(0.36, '#8c7a53'); // Strefa podzwrotnikowa i pustynie
    landGrad.addColorStop(0.47, '#2d5738'); // Lasy równikowe
    landGrad.addColorStop(0.53, '#2d5738');
    landGrad.addColorStop(0.64, '#7c6b46'); // Stepy i pustynie półkuli południowej
    landGrad.addColorStop(0.76, '#3a5a40'); // Strefa umiarkowana południowa
    landGrad.addColorStop(0.88, '#cbd5e1'); // Strefa subantarktyczna
    landGrad.addColorStop(1.0, '#f1f5f9'); // Lądolód Antarktydy

    ctx.fillStyle = landGrad;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.2;
    renderGeoFeatureCollection(ctx, landGeo, width, height, true, true);

    // Subtelne granice państw
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)';
    ctx.lineWidth = 0.85;
    renderGeoFeatureCollection(ctx, countriesGeo, width, height, false, true);
    ctx.restore();

    // Wyraźna linia brzegowa
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1.1;
    renderGeoFeatureCollection(ctx, landGeo, width, height, false, true);
    ctx.restore();

    // Aktualizacja mapy odbić: ląd ma R=0 (brak lustra wody)
    specCtx.fillStyle = 'rgb(0, 0, 40)';
    renderGeoFeatureCollection(
      specCtx,
      landGeo,
      specCanvas.width,
      specCanvas.height,
      true,
      false
    );
  } catch (err) {
    console.warn('Błąd awaryjnego rysowania kontynentów:', err);
  }

  // Skupiska świateł głównych metropolii na kanale nocnym (kanał zielony specCanvas)
  const majorHubs: [number, number, number][] = [
    // [długość, szerokość, promień]
    [21.0, 52.2, 16], // Warszawa / Polska
    [19.9, 50.0, 14], // Kraków / Śląsk
    [13.4, 52.5, 18], // Berlin
    [2.3, 48.8, 22], // Paryż
    [-0.1, 51.5, 24], // Londyn
    [-3.7, 40.4, 18], // Madryt
    [12.5, 41.9, 18], // Rzym
    [29.0, 41.0, 20], // Stambuł
    [37.6, 55.7, 24], // Moskwa
    [31.2, 30.0, 22], // Kair / Nil
    [-74.0, 40.7, 28], // Nowy Jork
    [-87.6, 41.8, 22], // Chicago
    [-118.2, 34.0, 24], // Los Angeles
    [-99.1, 19.4, 22], // Meksyk
    [-46.6, -23.5, 22], // Sao Paulo
    [-58.4, -34.6, 20], // Buenos Aires
    [139.7, 35.7, 28], // Tokio
    [121.5, 31.2, 28], // Szanghaj
    [116.4, 39.9, 26], // Pekin
    [114.1, 22.3, 24], // Hongkong
    [77.2, 28.6, 26], // Delhi
    [72.8, 19.0, 24], // Mumbaj
    [103.8, 1.3, 18], // Singapur
    [151.2, -33.8, 18], // Sydney
    [28.0, -26.2, 18], // Johannesburg
  ];

  specCtx.save();
  specCtx.globalCompositeOperation = 'lighter';
  for (const [lon, lat, rad] of majorHubs) {
    const sx = ((lon + 180) / 360) * specCanvas.width;
    const sy = ((90 - lat) / 180) * specCanvas.height;
    const g = specCtx.createRadialGradient(sx, sy, 0, sx, sy, rad);
    g.addColorStop(0, 'rgba(0, 240, 0, 0.95)');
    g.addColorStop(0.4, 'rgba(0, 140, 0, 0.45)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    specCtx.fillStyle = g;
    specCtx.beginPath();
    specCtx.arc(sx, sy, rad, 0, Math.PI * 2);
    specCtx.fill();
  }
  specCtx.restore();

  const dayMap = new THREE.CanvasTexture(dayCanvas);
  dayMap.colorSpace = THREE.SRGBColorSpace;
  dayMap.anisotropy = 8;
  dayMap.wrapS = THREE.RepeatWrapping;
  dayMap.wrapT = THREE.ClampToEdgeWrapping;

  const nightAndSpecMap = new THREE.CanvasTexture(specCanvas);
  nightAndSpecMap.wrapS = THREE.RepeatWrapping;
  nightAndSpecMap.wrapT = THREE.ClampToEdgeWrapping;

  // 3. Proceduralna tekstura pasm chmur atmosferycznych
  const cloudsCanvas = document.createElement('canvas');
  cloudsCanvas.width = 1024;
  cloudsCanvas.height = 512;
  const cCtx = cloudsCanvas.getContext('2d')!;
  cCtx.clearRect(0, 0, 1024, 512);

  for (let i = 0; i < 420; i++) {
    const latBias = (Math.random() - 0.5) * 155;
    const lon = (Math.random() - 0.5) * 360;
    const x = ((lon + 180) / 360) * 1024;
    const y = ((90 - latBias) / 180) * 512;
    const rx = 18 + Math.random() * 55;
    const ry = 4 + Math.random() * 14;
    const alpha = 0.04 + Math.random() * 0.09;
    const grad = cCtx.createRadialGradient(x, y, 0, x, y, rx);
    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    cCtx.fillStyle = grad;
    cCtx.save();
    cCtx.translate(x, y);
    cCtx.scale(1, ry / rx);
    cCtx.beginPath();
    cCtx.arc(0, 0, rx, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();
  }

  const cloudsMap = new THREE.CanvasTexture(cloudsCanvas);
  cloudsMap.wrapS = THREE.RepeatWrapping;
  cloudsMap.wrapT = THREE.ClampToEdgeWrapping;

  // Próba doładowania obrazu satelitarnego NASA Blue Marble z nałożeniem wyraźnych granic wektorowych
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      ctx.drawImage(img, 0, 0, width, height);
      const landGeo = topojson.feature(land50m as any, (land50m as any).objects.land);
      const countriesGeo = topojson.feature(
        countries50m as any,
        (countries50m as any).objects.countries
      );
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 0.9;
      renderGeoFeatureCollection(ctx, countriesGeo, width, height, false, true);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.lineWidth = 1.1;
      renderGeoFeatureCollection(ctx, landGeo, width, height, false, true);
      ctx.restore();
      dayMap.needsUpdate = true;
      onTextureUpdated?.();
    } catch {
      // Pozostawienie mapy wektorowej w razie błędu dostępu CORS
    }
  };
  img.src = 'https://unpkg.com/three-globe@2.31.1/example/img/earth-blue-marble.jpg';

  return {
    dayMap,
    nightAndSpecMap,
    cloudsMap,
  };
}
