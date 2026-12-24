/**
 * Silnik obliczeniowy pracowni „Pryzmat i Kaustyki” w module Pola Magnetyczne.
 * Obejmuje cztery stanowiska:
 * 1. Pryzmat trójkątny, kryształ lodu (60° i 90°) oraz układ dwóch pryzmatów (dyspersja, czoła falowe, całkowite odbicie wewnętrzne).
 * 2. Wklęsły pryzmat hiperboliczny — trójkątny kanał piany Plateau (kaustyki nieprzyosiowe i ogniska odbite).
 * 3. Pręcik szklany jako otwarty bilard optyczny — wielokąty gwiaździste Fareya, tęcza Kartezjusza i ukośny stożek 3D.
 * 4. Soczewka o ujemnej krzywiźnie („nóżka kieliszka” — pseudosfera) i przejście dwóch łuków w pełny Pierścień Halo.
 */

export type StanowiskoPryzmatuId =
  | 'pryzmat_dyspersja'
  | 'kanal_plateau'
  | 'bilard_cylindryczny'
  | 'soczewka_pseudosferyczna';

export type OsrodekPryzmatuId =
  | 'powietrze'
  | 'lod'
  | 'woda'
  | 'zawiesina'
  | 'szklo_bk7'
  | 'szklo_flint'
  | 'diament'
  | 'kondensat';

export interface PasmoWidmowe {
  id: string;
  nazwa: string;
  dlugoscFaliNm: number;
  kolorHex: string;
}

export const PASMA_WIDMOWE: PasmoWidmowe[] = [
  { id: 'czerwien', nazwa: 'Czerwień', dlugoscFaliNm: 660, kolorHex: '#ef4444' },
  { id: 'pomarancz', nazwa: 'Pomarańcz', dlugoscFaliNm: 610, kolorHex: '#f97316' },
  { id: 'zolc', nazwa: 'Żółć', dlugoscFaliNm: 580, kolorHex: '#eab308' },
  { id: 'zielen', nazwa: 'Zieleń', dlugoscFaliNm: 532, kolorHex: '#22c55e' },
  { id: 'turkus', nazwa: 'Turkus', dlugoscFaliNm: 490, kolorHex: '#06b6d4' },
  { id: 'blekit', nazwa: 'Błękit', dlugoscFaliNm: 450, kolorHex: '#3b82f6' },
  { id: 'fiolet', nazwa: 'Fiolet', dlugoscFaliNm: 405, kolorHex: '#a855f7' },
];

export const PREDKOSC_SWIATLA_ODNIESIENIA_KMS = 299792.458;

export interface SpecyfikacjaOsrodka {
  id: OsrodekPryzmatuId;
  nazwa: string;
  krotkaNazwa: string;
  /** Współczynnik załamania przy czerwieni 660 nm */
  nCzerwien: number;
  /** Współczynnik załamania przy zieleni 532 nm */
  nZielen: number;
  /** Współczynnik załamania przy fiolecie 405 nm */
  nFiolet: number;
  /** Prędkość grupowa paczki światła w km/s (dla kondensatu 0.017 km/s = 17 m/s) */
  predkoscGrupowaKmS: number;
  /** Kolor wypełnienia bryły na schemacie */
  barwaSzkla: string;
  /** Krótki opis mechanizmu w ośrodku */
  opisFizyczny: string;
}

export const OSRODKI_PRYZMATU: SpecyfikacjaOsrodka[] = [
  {
    id: 'powietrze',
    nazwa: 'Powietrze przy powierzchni Ziemi',
    krotkaNazwa: 'Powietrze',
    nCzerwien: 1.000275,
    nZielen: 1.000278,
    nFiolet: 1.000283,
    predkoscGrupowaKmS: 299707,
    barwaSzkla: 'rgba(125, 211, 252, 0.14)',
    opisFizyczny:
      'Gęsty gaz przy ziemi spowalnia falę świetlną o ponad 83 kilometry na sekundę względem przestrzeni kosmicznej, tworząc słabe załamanie w jednorodnej bryle.',
  },
  {
    id: 'lod',
    nazwa: 'Kryształ lodu sześciokątnego (halo 22° i 46°)',
    krotkaNazwa: 'Lód',
    nCzerwien: 1.3078,
    nZielen: 1.3091,
    nFiolet: 1.317,
    predkoscGrupowaKmS: 226500,
    barwaSzkla: 'rgba(186, 230, 253, 0.24)',
    opisFizyczny:
      'Naturalny kryształ lodu z chmur i mezosfery. Ścianki nachylone pod kątem 60 stopni dają minimum odchylenia około 22 stopni, a krawędzie proste 90 stopni około 46 stopni.',
  },
  {
    id: 'woda',
    nazwa: 'Czysta woda i kanał piany mydlanej',
    krotkaNazwa: 'Woda / Piana',
    nCzerwien: 1.3312,
    nZielen: 1.333,
    nFiolet: 1.3428,
    predkoscGrupowaKmS: 221400,
    barwaSzkla: 'rgba(56, 189, 248, 0.24)',
    opisFizyczny:
      'W wodzie i kanałach piany Plateau światło zwalnia o jedną czwartą, długość fali ulega ściśnięciu, a kąt graniczny całkowitego odbicia wewnętrznego wynosi 48,6 stopnia.',
  },
  {
    id: 'zawiesina',
    nazwa: 'Zawiesina magnetytowa w oleju mineralnym',
    krotkaNazwa: 'Zawiesina',
    nCzerwien: 1.462,
    nZielen: 1.47,
    nFiolet: 1.488,
    predkoscGrupowaKmS: 199500,
    barwaSzkla: 'rgba(245, 158, 11, 0.22)',
    opisFizyczny:
      'Nośnik olejowy soczewki z zawiesiną magnetyczną. Silniejszy opór ośrodka obniża prędkość poniżej 204 tysięcy kilometrów na sekundę i wyraźnie rozdziela czerwień od fioletu.',
  },
  {
    id: 'szklo_bk7',
    nazwa: 'Szkło optyczne koronowe',
    krotkaNazwa: 'Szkło lekkie',
    nCzerwien: 1.514,
    nZielen: 1.519,
    nFiolet: 1.531,
    predkoscGrupowaKmS: 193800,
    barwaSzkla: 'rgba(148, 163, 184, 0.25)',
    opisFizyczny:
      'Standardowe szkło pręcików cylindrycznych i soczewek laboratoryjnych. Łączy wysoką przejrzystość z wyraźnym kątem granicznym uwięzienia około 41 stopni.',
  },
  {
    id: 'szklo_flint',
    nazwa: 'Ciężkie szkło ołowiowe rozszczepiające',
    krotkaNazwa: 'Szkło ciężkie',
    nCzerwien: 1.612,
    nZielen: 1.622,
    nFiolet: 1.652,
    predkoscGrupowaKmS: 178500,
    barwaSzkla: 'rgba(168, 85, 247, 0.22)',
    opisFizyczny:
      'Ciężkie szkło optyczne z silną dyspersją: fiolet napotyka wyraźnie większy opór polaryzacyjny niż czerwień i skręca znacznie mocniej, rozkładając wiązkę na szeroką tęczę.',
  },
  {
    id: 'diament',
    nazwa: 'Diament krystaliczny (gęsta sieć węglowa)',
    krotkaNazwa: 'Diament',
    nCzerwien: 2.41,
    nZielen: 2.419,
    nFiolet: 2.465,
    predkoscGrupowaKmS: 114000,
    barwaSzkla: 'rgba(236, 72, 153, 0.22)',
    opisFizyczny:
      'Bardzo gęsta sieć węglowa hamuje falę świetlną niemal dwa i pół raza i zamyka kąt graniczny ucieczki do zaledwie 24,4 stopnia, zatrzymując większość promieni wewnątrz bryły.',
  },
  {
    id: 'kondensat',
    nazwa: 'Ultrazimny kondensat atomów sodu',
    krotkaNazwa: 'Kondensat sodu',
    nCzerwien: 1.0001,
    nZielen: 1.0001,
    nFiolet: 1.0001,
    predkoscGrupowaKmS: 0.017,
    barwaSzkla: 'rgba(16, 185, 129, 0.24)',
    opisFizyczny:
      'W chmurze ultrazimnego sodu prędkość grupowa paczki światła spada do 17 metrów na sekundę (tempo roweru), choć czoło fali niemal nie załamuje się na brzegu chmury.',
  },
];

export function pobierzOsrodek(id: OsrodekPryzmatuId): SpecyfikacjaOsrodka {
  return OSRODKI_PRYZMATU.find((o) => o.id === id) ?? OSRODKI_PRYZMATU[5];
}

/**
 * Interpoluje współczynnik załamania wybranego ośrodka dla dowolnej długości fali w zakresie 405–660 nm
 * przy użyciu gładkiej zależności dyspersyjnej względem odwrotności kwadratu długości fali.
 */
export function obliczWspolczynnikZalamania(
  osrodek: SpecyfikacjaOsrodka,
  dlugoscFaliNm: number
): number {
  const wl = Math.max(380, Math.min(700, dlugoscFaliNm));
  const inv2 = 1 / (wl * wl);
  const invR2 = 1 / (660 * 660);
  const invG2 = 1 / (532 * 532);
  const invV2 = 1 / (405 * 405);

  if (wl >= 532) {
    const t = (inv2 - invR2) / (invG2 - invR2);
    return osrodek.nCzerwien + t * (osrodek.nZielen - osrodek.nCzerwien);
  }
  const t = (inv2 - invG2) / (invV2 - invG2);
  return osrodek.nZielen + t * (osrodek.nFiolet - osrodek.nZielen);
}

export function obliczKatGranicznyStopnie(n: number): number {
  if (n <= 1.00001) return 90;
  return (Math.asin(Math.min(1, 1 / n)) * 180) / Math.PI;
}

export interface Punkt2D {
  x: number;
  y: number;
}

export interface OdcinekPromienia {
  od: Punkt2D;
  do: Punkt2D;
  kolorHex: string;
  jasnosc: number;
  wewnatrzOsrodka: boolean;
  typ: 'padajacy' | 'wewnetrzny' | 'wyjsciowy' | 'odbity' | 'uwieziony';
}

export interface TrafienieEkranu {
  yEkranu: number;
  kolorHex: string;
  nazwaBarwy: string;
  dlugoscFaliNm: number;
  odchylenieDeg: number;
  jasnosc: number;
  uwiezionyWewnatrz: boolean;
}

export interface WynikPryzmatu {
  wierzcholkiPryzmatu1: [Punkt2D, Punkt2D, Punkt2D];
  wierzcholkiPryzmatu2: [Punkt2D, Punkt2D, Punkt2D] | null;
  odcinki: OdcinekPromienia[];
  trafieniaEkranu: TrafienieEkranu[];
  odchylenieCzerwienDeg: number | null;
  odchylenieFioletDeg: number | null;
  szerokoscWidmaDeg: number;
  czyCalkowiteOdbicie: boolean;
  katGranicznyDeg: number;
  predkoscCzerwienKmS: number;
  predkoscFioletKmS: number;
  xEkranu: number;
}

function norm2(x: number, y: number): Punkt2D {
  const len = Math.hypot(x, y);
  if (len < 1e-12) return { x: 1, y: 0 };
  return { x: x / len, y: y / len };
}

function dot2(a: Punkt2D, b: Punkt2D): number {
  return a.x * b.x + a.y * b.y;
}

function odbij2(d: Punkt2D, n: Punkt2D): Punkt2D {
  const dn = dot2(d, n);
  return norm2(d.x - 2 * dn * n.x, d.y - 2 * dn * n.y);
}

/**
 * Załamanie promienia 2D na granicy ośrodków n1 -> n2.
 * Normalna `n` musi być skierowana w stronę ośrodka, z którego promień nadbiega (dot(d, n) <= 0).
 */
function zalam2(
  d: Punkt2D,
  n: Punkt2D,
  n1: number,
  n2: number
): { kierunek: Punkt2D | null; wspolczynnikOdbicia: number } {
  const cosI = Math.max(0, Math.min(1, -dot2(d, n)));
  const eta = n1 / n2;
  const sinT2 = eta * eta * (1 - cosI * cosI);
  if (sinT2 >= 0.99995) {
    return { kierunek: null, wspolczynnikOdbicia: 1 };
  }
  const cosT = Math.sqrt(Math.max(0, 1 - sinT2));
  const rx = eta * d.x + (eta * cosI - cosT) * n.x;
  const ry = eta * d.y + (eta * cosI - cosT) * n.y;

  // Uśredniony współczynnik odbicia Fresnela dla światła niespolaryzowanego
  const rs = (n1 * cosI - n2 * cosT) / Math.max(1e-6, n1 * cosI + n2 * cosT);
  const rp = (n1 * cosT - n2 * cosI) / Math.max(1e-6, n1 * cosT + n2 * cosI);
  const R = Math.max(0, Math.min(1, 0.5 * (rs * rs + rp * rp)));

  return { kierunek: norm2(rx, ry), wspolczynnikOdbicia: R };
}

function przecieciePromieniaZOdcinkiem(
  p: Punkt2D,
  d: Punkt2D,
  a: Punkt2D,
  b: Punkt2D
): { t: number; punkt: Punkt2D; normalna: Punkt2D } | null {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const denom = d.x * vy - d.y * vx;
  if (Math.abs(denom) < 1e-9) return null;
  const dx = a.x - p.x;
  const dy = a.y - p.y;
  const t = (dx * vy - dy * vx) / denom;
  const u = (dx * d.y - dy * d.x) / denom;
  if (t <= 1e-4 || u < -1e-4 || u > 1.0001) return null;

  let nx = -vy;
  let ny = vx;
  const nLen = Math.hypot(nx, ny);
  if (nLen < 1e-9) return null;
  nx /= nLen;
  ny /= nLen;
  if (d.x * nx + d.y * ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  return {
    t,
    punkt: { x: p.x + t * d.x, y: p.y + t * d.y },
    normalna: { x: nx, y: ny },
  };
}

function najblizszePrzeciecieZWielokatem(
  p: Punkt2D,
  d: Punkt2D,
  wierzcholki: Punkt2D[]
): { t: number; punkt: Punkt2D; normalna: Punkt2D; indeksScianki: number } | null {
  let best: { t: number; punkt: Punkt2D; normalna: Punkt2D; indeksScianki: number } | null = null;
  for (let i = 0; i < wierzcholki.length; i++) {
    const a = wierzcholki[i];
    const b = wierzcholki[(i + 1) % wierzcholki.length];
    const hit = przecieciePromieniaZOdcinkiem(p, d, a, b);
    if (hit && (!best || hit.t < best.t)) {
      best = { ...hit, indeksScianki: i };
    }
  }
  return best;
}

/**
 * Stanowisko 1: Śledzenie wiązki wielobarwnej lub laserowej przez pryzmat trójkątny
 * (opcjonalnie z drugim odwróconym pryzmatem skupiającym widmo z powrotem).
 */
export function obliczStanowiskoPryzmatu(params: {
  osrodekId: OsrodekPryzmatuId;
  katLamiacyDeg: number;
  katPadaniaDeg: number;
  trybSwiatla: 'biale' | 'laser';
  dlugoscLaseraNm: number;
  drugiPryzmatNewtona: boolean;
  odlegloscEkranu: number;
}): WynikPryzmatu {
  const osrodek = pobierzOsrodek(params.osrodekId);
  const apexRad = (Math.max(20, Math.min(95, params.katLamiacyDeg)) * Math.PI) / 180;
  const halfApex = apexRad * 0.5;

  // Układ współrzędnych płótna w jednostkach znormalizowanych [-1.4..+1.4] x [-0.95..+0.95]
  const cx1 = params.drugiPryzmatNewtona ? -0.34 : -0.18;
  const h = 0.72;
  const halfBase = h * Math.tan(halfApex);
  const yTop = -0.38;
  const yBot = yTop + h;

  const p1Top: Punkt2D = { x: cx1, y: yTop };
  const p1Right: Punkt2D = { x: cx1 + halfBase, y: yBot };
  const p1Left: Punkt2D = { x: cx1 - halfBase, y: yBot };
  const wierzcholkiPryzmatu1: [Punkt2D, Punkt2D, Punkt2D] = [p1Top, p1Right, p1Left];

  let wierzcholkiPryzmatu2: [Punkt2D, Punkt2D, Punkt2D] | null = null;
  if (params.drugiPryzmatNewtona) {
    const cx2 = 0.24;
    const y2Bot = 0.44;
    const y2Top = y2Bot - h;
    wierzcholkiPryzmatu2 = [
      { x: cx2, y: y2Bot },
      { x: cx2 - halfBase, y: y2Top },
      { x: cx2 + halfBase, y: y2Top },
    ];
  }

  // Punkt trafienia na lewej ściance (p1Left -> p1Top) w połowie wysokości
  const hitTarget: Punkt2D = {
    x: 0.48 * p1Left.x + 0.52 * p1Top.x,
    y: 0.48 * p1Left.y + 0.52 * p1Top.y,
  };

  // Normalna zewnętrzna lewej ścianki (skierowana w lewo-górę)
  const leftEdge = norm2(p1Top.x - p1Left.x, p1Top.y - p1Left.y);
  let leftNormal = { x: -leftEdge.y, y: leftEdge.x };
  if (leftNormal.x > 0) {
    leftNormal = { x: -leftNormal.x, y: -leftNormal.y };
  }
  const normalAngle = Math.atan2(leftNormal.y, leftNormal.x);
  const incRad = (Math.max(-72, Math.min(72, params.katPadaniaDeg)) * Math.PI) / 180;
  // Kierunek biegu wiązki padającej (w stronę ścianki)
  const dirInAngle = normalAngle + Math.PI + incRad;
  const dIn = norm2(Math.cos(dirInAngle), Math.sin(dirInAngle));
  const startPt: Punkt2D = {
    x: hitTarget.x - dIn.x * 1.15,
    y: hitTarget.y - dIn.y * 1.15,
  };

  const xEkranu = Math.max(0.62, Math.min(1.24, 0.55 + params.odlegloscEkranu * 0.65));

  const aktywnePasma: PasmoWidmowe[] =
    params.trybSwiatla === 'biale'
      ? PASMA_WIDMOWE
      : [
          {
            id: 'laser',
            nazwa: `Laser ${Math.round(params.dlugoscLaseraNm)} nm`,
            dlugoscFaliNm: params.dlugoscLaseraNm,
            kolorHex: dlugoscFaliNaKolorHex(params.dlugoscLaseraNm),
          },
        ];

  const odcinki: OdcinekPromienia[] = [];
  const trafieniaEkranu: TrafienieEkranu[] = [];
  let odchylenieCzerwienDeg: number | null = null;
  let odchylenieFioletDeg: number | null = null;
  let czyCalkowiteOdbicie = false;

  // Wspólna wiązka wejściowa
  const firstHit = najblizszePrzeciecieZWielokatem(startPt, dIn, wierzcholkiPryzmatu1);
  if (firstHit) {
    odcinki.push({
      od: startPt,
      do: firstHit.punkt,
      kolorHex: params.trybSwiatla === 'biale' ? '#f8fafc' : aktywnePasma[0].kolorHex,
      jasnosc: 1.0,
      wewnatrzOsrodka: false,
      typ: 'padajacy',
    });

    // Słabe odbicie Fresnela od pierwszej ścianki
    const dRefl0 = odbij2(dIn, firstHit.normalna);
    odcinki.push({
      od: firstHit.punkt,
      do: { x: firstHit.punkt.x + dRefl0.x * 0.52, y: firstHit.punkt.y + dRefl0.y * 0.52 },
      kolorHex: params.trybSwiatla === 'biale' ? '#cbd5e1' : aktywnePasma[0].kolorHex,
      jasnosc: 0.24,
      wewnatrzOsrodka: false,
      typ: 'odbity',
    });
  }

  for (let i = 0; i < aktywnePasma.length; i++) {
    const pasmo = aktywnePasma[i];
    const nMat = obliczWspolczynnikZalamania(osrodek, pasmo.dlugoscFaliNm);
    if (!firstHit) continue;

    const wejscie = zalam2(dIn, firstHit.normalna, 1.0, nMat);
    if (!wejscie.kierunek) continue;

    let currPt = firstHit.punkt;
    let currDir = wejscie.kierunek;
    let uwieziony = false;
    let wyjscieZ1: { punkt: Punkt2D; kierunek: Punkt2D } | null = null;

    // Maksymalnie 4 odbicia wewnętrzne w pierwszym pryzmacie (dla diamentu i kątów granicznych)
    for (let bounce = 0; bounce < 4; bounce++) {
      const nextHit = najblizszePrzeciecieZWielokatem(currPt, currDir, wierzcholkiPryzmatu1);
      if (!nextHit) break;

      odcinki.push({
        od: currPt,
        do: nextHit.punkt,
        kolorHex: pasmo.kolorHex,
        jasnosc: bounce === 0 ? 0.92 : 0.65,
        wewnatrzOsrodka: true,
        typ: bounce === 0 ? 'wewnetrzny' : 'uwieziony',
      });

      const wyjscie = zalam2(currDir, nextHit.normalna, nMat, 1.0);
      if (!wyjscie.kierunek) {
        uwieziony = true;
        czyCalkowiteOdbicie = true;
        currPt = nextHit.punkt;
        currDir = odbij2(currDir, nextHit.normalna);
        continue;
      }

      wyjscieZ1 = { punkt: nextHit.punkt, kierunek: wyjscie.kierunek };
      break;
    }

    if (!wyjscieZ1) {
      trafieniaEkranu.push({
        yEkranu: 0,
        kolorHex: pasmo.kolorHex,
        nazwaBarwy: pasmo.nazwa,
        dlugoscFaliNm: pasmo.dlugoscFaliNm,
        odchylenieDeg: 0,
        jasnosc: 0,
        uwiezionyWewnatrz: true,
      });
      continue;
    }

    let finalPt = wyjscieZ1.punkt;
    let finalDir = wyjscieZ1.kierunek;

    // Opcjonalny drugi odwrócony pryzmat Newtona
    if (wierzcholkiPryzmatu2) {
      const hit2In = najblizszePrzeciecieZWielokatem(finalPt, finalDir, wierzcholkiPryzmatu2);
      if (hit2In) {
        odcinki.push({
          od: finalPt,
          do: hit2In.punkt,
          kolorHex: pasmo.kolorHex,
          jasnosc: 0.9,
          wewnatrzOsrodka: false,
          typ: 'wyjsciowy',
        });
        const in2 = zalam2(finalDir, hit2In.normalna, 1.0, nMat);
        if (in2.kierunek) {
          const hit2Out = najblizszePrzeciecieZWielokatem(
            hit2In.punkt,
            in2.kierunek,
            wierzcholkiPryzmatu2
          );
          if (hit2Out) {
            odcinki.push({
              od: hit2In.punkt,
              do: hit2Out.punkt,
              kolorHex: pasmo.kolorHex,
              jasnosc: 0.86,
              wewnatrzOsrodka: true,
              typ: 'wewnetrzny',
            });
            const out2 = zalam2(in2.kierunek, hit2Out.normalna, nMat, 1.0);
            if (out2.kierunek) {
              finalPt = hit2Out.punkt;
              finalDir = out2.kierunek;
            }
          }
        }
      }
    }

    // Rzutowanie promienia wyjściowego do ekranu x = xEkranu
    const tScr = finalDir.x > 0.05 ? (xEkranu - finalPt.x) / finalDir.x : 1.1;
    const tDraw = Math.max(0.12, Math.min(1.6, tScr));
    const endPt: Punkt2D = {
      x: finalPt.x + finalDir.x * tDraw,
      y: finalPt.y + finalDir.y * tDraw,
    };

    odcinki.push({
      od: finalPt,
      do: endPt,
      kolorHex: pasmo.kolorHex,
      jasnosc: uwieziony ? 0.65 : 0.95,
      wewnatrzOsrodka: false,
      typ: 'wyjsciowy',
    });

    const cosDev = Math.max(-1, Math.min(1, dot2(dIn, finalDir)));
    const devDeg = (Math.acos(cosDev) * 180) / Math.PI;
    if (pasmo.id === 'czerwien' || aktywnePasma.length === 1) {
      odchylenieCzerwienDeg = devDeg;
    }
    if (pasmo.id === 'fiolet' || aktywnePasma.length === 1) {
      odchylenieFioletDeg = devDeg;
    }

    trafieniaEkranu.push({
      yEkranu: endPt.y,
      kolorHex: pasmo.kolorHex,
      nazwaBarwy: pasmo.nazwa,
      dlugoscFaliNm: pasmo.dlugoscFaliNm,
      odchylenieDeg: devDeg,
      jasnosc: finalDir.x > 0.05 ? 1.0 : 0.2,
      uwiezionyWewnatrz: false,
    });
  }

  const szerokoscWidmaDeg =
    odchylenieCzerwienDeg !== null && odchylenieFioletDeg !== null
      ? Math.abs(odchylenieFioletDeg - odchylenieCzerwienDeg)
      : 0;

  return {
    wierzcholkiPryzmatu1,
    wierzcholkiPryzmatu2,
    odcinki,
    trafieniaEkranu,
    odchylenieCzerwienDeg,
    odchylenieFioletDeg,
    szerokoscWidmaDeg,
    czyCalkowiteOdbicie,
    katGranicznyDeg: obliczKatGranicznyStopnie(osrodek.nZielen),
    predkoscCzerwienKmS: PREDKOSC_SWIATLA_ODNIESIENIA_KMS / osrodek.nCzerwien,
    predkoscFioletKmS: PREDKOSC_SWIATLA_ODNIESIENIA_KMS / osrodek.nFiolet,
    xEkranu,
  };
}

export interface OkragBaniPlateau {
  cx: number;
  cy: number;
  r: number;
}

export interface WynikKanaluPlateau {
  banki: [OkragBaniPlateau, OkragBaniPlateau, OkragBaniPlateau];
  promienWpisany: number;
  odcinki: OdcinekPromienia[];
  katyWyjsciaDeg: number[];
  katyOdbicDeg: number[];
}

function przecieciePromieniaZOkregiem(
  p: Punkt2D,
  d: Punkt2D,
  cx: number,
  cy: number,
  r: number
): number[] {
  const ox = p.x - cx;
  const oy = p.y - cy;
  const b = ox * d.x + oy * d.y;
  const c = ox * ox + oy * oy - r * r;
  const disc = b * b - c;
  if (disc < 0) return [];
  const s = Math.sqrt(disc);
  const res: number[] = [];
  const t1 = -b - s;
  const t2 = -b + s;
  if (t1 > 1e-4) res.push(t1);
  if (t2 > 1e-4) res.push(t2);
  return res;
}

/**
 * Stanowisko 2: Wklęsły pryzmat hiperboliczny — trójkątny kanał piany Plateau
 * (Rys. 3.2c książki Tufaile'a oraz Rys. 2–3 artykułu condensedmatter-06-00030.pdf).
 * Obszar cieczy leży w szczelinie pomiędzy trzema stycznymi bańkami powietrza.
 */
export function obliczStanowiskoKanaluPlateau(params: {
  osrodekId: OsrodekPryzmatuId;
  obrotKanaluDeg: number;
  liczbaPromieni: number;
  dlugoscLaseraNm: number;
}): WynikKanaluPlateau {
  const osrodek = pobierzOsrodek(params.osrodekId);
  const nMat = Math.max(1.12, obliczWspolczynnikZalamania(osrodek, params.dlugoscLaseraNm));
  const kolor = dlugoscFaliNaKolorHex(params.dlugoscLaseraNm);

  const rBubble = 0.58;
  // Środki trzech baniek powietrza stykających się wokół trójkątnego kanału cieczowego
  const distCenter = (2 * rBubble) / Math.sqrt(3) + 0.015;
  const rotRad = (params.obrotKanaluDeg * Math.PI) / 180;
  const banki: [OkragBaniPlateau, OkragBaniPlateau, OkragBaniPlateau] = [0, 1, 2].map((k) => {
    const ang = rotRad + (k * 2 * Math.PI) / 3 + Math.PI / 6;
    return {
      cx: distCenter * Math.cos(ang),
      cy: distCenter * Math.sin(ang),
      r: rBubble,
    };
  }) as [OkragBaniPlateau, OkragBaniPlateau, OkragBaniPlateau];

  const promienZewn = distCenter * 0.62;
  const czyWewnatrzKanalu = (pt: Punkt2D): boolean => {
    if (Math.hypot(pt.x, pt.y) > promienZewn) return false;
    for (let k = 0; k < 3; k++) {
      const b = banki[k];
      if (Math.hypot(pt.x - b.cx, pt.y - b.cy) < b.r - 1e-4) return false;
    }
    return true;
  };

  const znajdzScianke = (
    p: Punkt2D,
    d: Punkt2D
  ): { t: number; punkt: Punkt2D; normalnaDoPowietrza: Punkt2D } | null => {
    let best: { t: number; punkt: Punkt2D; normalnaDoPowietrza: Punkt2D } | null = null;
    for (let k = 0; k < 3; k++) {
      const b = banki[k];
      const ts = przecieciePromieniaZOkregiem(p, d, b.cx, b.cy, b.r);
      for (let j = 0; j < ts.length; j++) {
        const t = ts[j];
        const pt = { x: p.x + t * d.x, y: p.y + t * d.y };
        if (Math.hypot(pt.x, pt.y) > promienZewn + 0.04) continue;
        // Normalna skierowana z cieczy do wnętrza bańki powietrza
        const nPow = norm2(b.cx - pt.x, b.cy - pt.y);
        if (!best || t < best.t) {
          best = { t, punkt: pt, normalnaDoPowietrza: nPow };
        }
      }
    }
    return best;
  };

  const odcinki: OdcinekPromienia[] = [];
  const katyWyjsciaDeg: number[] = [];
  const katyOdbicDeg: number[] = [];
  const count = Math.max(9, Math.min(37, Math.round(params.liczbaPromieni)));
  const ySpan = 0.34;

  for (let i = 0; i < count; i++) {
    const frac = count === 1 ? 0 : -1 + (2 * i) / (count - 1);
    const startPt: Punkt2D = { x: -1.15, y: frac * ySpan };
    const dIn: Punkt2D = { x: 1, y: 0 };

    // Szukamy pierwszego wejścia w kanał cieczowy
    const hitIn = znajdzScianke(startPt, dIn);
    if (!hitIn) {
      odcinki.push({
        od: startPt,
        do: { x: 1.15, y: startPt.y },
        kolorHex: kolor,
        jasnosc: 0.25,
        wewnatrzOsrodka: false,
        typ: 'padajacy',
      });
      continue;
    }

    // Sprawdźmy, czy punkt tuż za przecięciem leży w cieczy
    const probeIn = {
      x: hitIn.punkt.x + dIn.x * 0.004,
      y: hitIn.punkt.y + dIn.y * 0.004,
    };
    if (!czyWewnatrzKanalu(probeIn)) {
      odcinki.push({
        od: startPt,
        do: { x: 1.15, y: startPt.y },
        kolorHex: kolor,
        jasnosc: 0.22,
        wewnatrzOsrodka: false,
        typ: 'padajacy',
      });
      continue;
    }

    odcinki.push({
      od: startPt,
      do: hitIn.punkt,
      kolorHex: kolor,
      jasnosc: 0.8,
      wewnatrzOsrodka: false,
      typ: 'padajacy',
    });

    // Normalna skierowana przeciwnie do promienia padającego
    let nWej = hitIn.normalnaDoPowietrza;
    if (dot2(dIn, nWej) > 0) nWej = { x: -nWej.x, y: -nWej.y };

    // Odbicie zewnętrzne od wklęsłej ścianki (tworzy „słońca poboczne lasera” — laser dogs)
    const dReflExt = odbij2(dIn, nWej);
    odcinki.push({
      od: hitIn.punkt,
      do: { x: hitIn.punkt.x + dReflExt.x * 0.85, y: hitIn.punkt.y + dReflExt.y * 0.85 },
      kolorHex: '#fde047',
      jasnosc: 0.45,
      wewnatrzOsrodka: false,
      typ: 'odbity',
    });
    katyOdbicDeg.push((Math.atan2(dReflExt.y, dReflExt.x) * 180) / Math.PI);

    const zalamWej = zalam2(dIn, nWej, 1.0, nMat);
    if (!zalamWej.kierunek) continue;

    let currPt = hitIn.punkt;
    let currDir = zalamWej.kierunek;

    for (let step = 0; step < 3; step++) {
      const hitOut = znajdzScianke(currPt, currDir);
      if (!hitOut) {
        odcinki.push({
          od: currPt,
          do: { x: currPt.x + currDir.x * 0.9, y: currPt.y + currDir.y * 0.9 },
          kolorHex: kolor,
          jasnosc: 0.72,
          wewnatrzOsrodka: false,
          typ: 'wyjsciowy',
        });
        katyWyjsciaDeg.push((Math.atan2(currDir.y, currDir.x) * 180) / Math.PI);
        break;
      }

      odcinki.push({
        od: currPt,
        do: hitOut.punkt,
        kolorHex: kolor,
        jasnosc: 0.92,
        wewnatrzOsrodka: true,
        typ: 'wewnetrzny',
      });

      let nWyl = hitOut.normalnaDoPowietrza;
      if (dot2(currDir, nWyl) > 0) nWyl = { x: -nWyl.x, y: -nWyl.y };

      const zalamWyl = zalam2(currDir, nWyl, nMat, 1.0);
      if (!zalamWyl.kierunek) {
        currPt = hitOut.punkt;
        currDir = odbij2(currDir, nWyl);
        continue;
      }

      const dOut = zalamWyl.kierunek;
      odcinki.push({
        od: hitOut.punkt,
        do: { x: hitOut.punkt.x + dOut.x * 0.95, y: hitOut.punkt.y + dOut.y * 0.95 },
        kolorHex: kolor,
        jasnosc: 0.88,
        wewnatrzOsrodka: false,
        typ: 'wyjsciowy',
      });
      katyWyjsciaDeg.push((Math.atan2(dOut.y, dOut.x) * 180) / Math.PI);
      break;
    }
  }

  return {
    banki,
    promienWpisany: distCenter - rBubble,
    odcinki,
    katyWyjsciaDeg,
    katyOdbicDeg,
  };
}

export interface WynikBilarduCylindrycznego {
  polosX: number;
  polosY: number;
  odcinki: OdcinekPromienia[];
  etykietaWielokata: string;
  katObrotuCieciwyDeg: number;
  katStozka3DDeg: number;
  punktyKaustyki: Punkt2D[];
}

function przecieciePromieniaZElipsa(
  p: Punkt2D,
  d: Punkt2D,
  rx: number,
  ry: number
): { t: number; punkt: Punkt2D; normalnaZewn: Punkt2D } | null {
  const px = p.x / rx;
  const py = p.y / ry;
  const dx = d.x / rx;
  const dy = d.y / ry;
  const a = dx * dx + dy * dy;
  const b = 2 * (px * dx + py * dy);
  const c = px * px + py * py - 1;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const t1 = (-b - s) / (2 * a);
  const t2 = (-b + s) / (2 * a);
  const t = t1 > 1e-4 ? t1 : t2 > 1e-4 ? t2 : -1;
  if (t <= 1e-4) return null;
  const pt = { x: p.x + t * d.x, y: p.y + t * d.y };
  const nOut = norm2(pt.x / (rx * rx), pt.y / (ry * ry));
  return { t, punkt: pt, normalnaZewn: nOut };
}

/**
 * Stanowisko 3: Pręcik szklany jako otwarty bilard optyczny i wielokąty gwiaździste Fareya
 * (Halo Dynamics Rys. 2–5 oraz condensedmatter-06-00030.pdf Rys. 16a–c).
 */
export function obliczStanowiskoBilardu(params: {
  osrodekId: OsrodekPryzmatuId;
  parametrTrafieniaB: number;
  liczbaOdbicK: number;
  splaszczenieElipsy: number;
  pochylenieUkosne3DDeg: number;
  trybPekPromieni: boolean;
  dlugoscLaseraNm: number;
}): WynikBilarduCylindrycznego {
  const osrodek = pobierzOsrodek(params.osrodekId);
  const nMat = Math.max(1.12, obliczWspolczynnikZalamania(osrodek, params.dlugoscLaseraNm));
  const kolor = dlugoscFaliNaKolorHex(params.dlugoscLaseraNm);

  const polosX = 0.54;
  const polosY = polosX * (1 - Math.max(0, Math.min(0.32, params.splaszczenieElipsy)));
  const maxK = Math.max(1, Math.min(12, Math.round(params.liczbaOdbicK)));

  const odcinki: OdcinekPromienia[] = [];
  const punktyKaustyki: Punkt2D[] = [];

  const bList = params.trybPekPromieni
    ? Array.from({ length: 15 }, (_, idx) => -0.92 + (1.84 * idx) / 14)
    : [Math.max(-0.97, Math.min(0.97, params.parametrTrafieniaB))];

  let katObrotuCieciwyDeg = 0;

  for (let bi = 0; bi < bList.length; bi++) {
    const bVal = bList[bi];
    const yStart = bVal * polosY;
    const startPt: Punkt2D = { x: -1.18, y: yStart };
    const dIn: Punkt2D = { x: 1, y: 0 };

    const hit0 = przecieciePromieniaZElipsa(startPt, dIn, polosX, polosY);
    if (!hit0) continue;

    odcinki.push({
      od: startPt,
      do: hit0.punkt,
      kolorHex: kolor,
      jasnosc: params.trybPekPromieni ? 0.52 : 0.95,
      wewnatrzOsrodka: false,
      typ: 'padajacy',
    });

    // Odbicie zewnętrzne R0
    let nIn = hit0.normalnaZewn;
    if (dot2(dIn, nIn) > 0) nIn = { x: -nIn.x, y: -nIn.y };
    const dRefl0 = odbij2(dIn, nIn);
    odcinki.push({
      od: hit0.punkt,
      do: { x: hit0.punkt.x + dRefl0.x * 0.55, y: hit0.punkt.y + dRefl0.y * 0.55 },
      kolorHex: '#94a3b8',
      jasnosc: params.trybPekPromieni ? 0.2 : 0.42,
      wewnatrzOsrodka: false,
      typ: 'odbity',
    });

    const wej = zalam2(dIn, nIn, 1.0, nMat);
    if (!wej.kierunek) continue;

    let currPt = hit0.punkt;
    let currDir = wej.kierunek;
    let jasnoscWewn = params.trybPekPromieni ? 0.58 : 0.95;

    for (let k = 0; k < maxK; k++) {
      const nextHit = przecieciePromieniaZElipsa(currPt, currDir, polosX, polosY);
      if (!nextHit) break;

      if (bi === 0 && k === 0) {
        const ang1 = Math.atan2(currPt.y, currPt.x);
        const ang2 = Math.atan2(nextHit.punkt.y, nextHit.punkt.x);
        let dAng = Math.abs(ang2 - ang1);
        if (dAng > Math.PI) dAng = 2 * Math.PI - dAng;
        katObrotuCieciwyDeg = (dAng * 180) / Math.PI;
      }

      odcinki.push({
        od: currPt,
        do: nextHit.punkt,
        kolorHex: kolor,
        jasnosc: jasnoscWewn,
        wewnatrzOsrodka: true,
        typ: 'wewnetrzny',
      });

      // Środek cięciwy przybliża obwiednię kaustyczną wewnątrz pręcika
      punktyKaustyki.push({
        x: 0.5 * (currPt.x + nextHit.punkt.x),
        y: 0.5 * (currPt.y + nextHit.punkt.y),
      });

      // Normalna skierowana do wnętrza cylindra
      let nWew = { x: -nextHit.normalnaZewn.x, y: -nextHit.normalnaZewn.y };
      if (dot2(currDir, nWew) > 0) nWew = { x: -nWew.x, y: -nWew.y };

      const wyj = zalam2(currDir, nWew, nMat, 1.0);
      if (wyj.kierunek && (!params.trybPekPromieni || k <= 2)) {
        odcinki.push({
          od: nextHit.punkt,
          do: {
            x: nextHit.punkt.x + wyj.kierunek.x * 0.72,
            y: nextHit.punkt.y + wyj.kierunek.y * 0.72,
          },
          kolorHex: k === 1 ? '#fde047' : kolor,
          jasnosc: Math.max(0.18, jasnoscWewn * (k === 1 ? 0.85 : 0.45)),
          wewnatrzOsrodka: false,
          typ: 'wyjsciowy',
        });
      }

      currPt = nextHit.punkt;
      currDir = odbij2(currDir, nWew);
      jasnoscWewn *= 0.86;
    }
  }

  // Klasyfikacja wielokąta gwiaździstego Fareya na podstawie kąta kroku cięciwy
  let etykietaWielokata = 'Orbita otwarta (nieokresowa)';
  const ratio = katObrotuCieciwyDeg / 360;
  if (Math.abs(ratio - 0.5) < 0.025) etykietaWielokata = 'Średnica (okres 2 — odbicie zwrotne)';
  else if (Math.abs(ratio - 1 / 3) < 0.022) etykietaWielokata = 'Trójkąt równoboczny (okres 3)';
  else if (Math.abs(ratio - 0.25) < 0.02) etykietaWielokata = 'Kwadrat wpisany (okres 4)';
  else if (Math.abs(ratio - 0.4) < 0.02) etykietaWielokata = 'Gwiazda pięcioramienna Fareya (2 na 5)';
  else if (Math.abs(ratio - 0.2) < 0.018) etykietaWielokata = 'Pięciokąt foremny (1 na 5)';
  else if (Math.abs(ratio - 2 / 7) < 0.016) etykietaWielokata = 'Gwiazda siedmioramienna (2 na 7)';
  else if (Math.abs(ratio - 3 / 7) < 0.016) etykietaWielokata = 'Gwiazda siedmioramienna (3 na 7)';
  else if (Math.abs(ratio - 3 / 8) < 0.015) etykietaWielokata = 'Gwiazda ośmioramienna (3 na 8)';

  return {
    polosX,
    polosY,
    odcinki,
    etykietaWielokata,
    katObrotuCieciwyDeg,
    katStozka3DDeg: Math.max(0, Math.min(65, params.pochylenieUkosne3DDeg)),
    punktyKaustyki,
  };
}

export interface WynikSoczewkiPseudosferycznej {
  profilGorny: Punkt2D[];
  profilDolny: Punkt2D[];
  odcinki: OdcinekPromienia[];
  /** Punkty świetlne obrazu obserwatora w układzie [-1..+1] x [-1..+1] (dwa łuki -> Pierścień Halo) */
  punktyObrazuHalo: Array<{ x: number; y: number; jasnosc: number }>;
  /** Zniekształcone trzy równoległe linie pod soczewką (inwersja Möbiusa z Rys. 6c Halo Dynamics) */
  linieSiatkiMobiusa: Array<Punkt2D[]>;
  promienPierscieniaHalo: number;
  czyZamknietyPierscien: boolean;
}

/**
 * Stanowisko 4: Soczewka pseudosferyczna o ujemnej krzywiźnie („nóżka kieliszka” — Halo Dynamics Rys. 6–8).
 * Pokazuje rozwidlenie widłowe dwóch łuków świetlnych w pełny Pierścień Halo (optyczny odpowiednik
 * Pierścienia Einsteina uzyskany czystym załamaniem w szkle, bez zakrzywiania czasoprzestrzeni).
 */
export function obliczStanowiskoPseudosfery(params: {
  osrodekId: OsrodekPryzmatuId;
  przesuniecieZrodlaB: number;
  silaKrzywizny: number;
  dlugoscLaseraNm: number;
}): WynikSoczewkiPseudosferycznej {
  const osrodek = pobierzOsrodek(params.osrodekId);
  const nMat = Math.max(1.2, obliczWspolczynnikZalamania(osrodek, params.dlugoscLaseraNm));
  const kolor = dlugoscFaliNaKolorHex(params.dlugoscLaseraNm);

  const sila = Math.max(0.45, Math.min(1.6, params.silaKrzywizny));
  const rLens = 0.64;
  // Profil grubości soczewki o ujemnej krzywiźnie (cienki brzeg, stromo rosnąca nóżka w centrum)
  const gruboscWPromieniu = (rAbs: number): number => {
    const u = Math.max(0.06, Math.min(1, rAbs / rLens));
    return 0.05 + 0.32 * sila * Math.pow(1 - u, 2.2) / (0.28 + u);
  };

  const profilGorny: Punkt2D[] = [];
  const profilDolny: Punkt2D[] = [];
  for (let i = 0; i <= 40; i++) {
    const y = -rLens + (2 * rLens * i) / 40;
    const th = gruboscWPromieniu(Math.abs(y));
    profilGorny.push({ x: -0.05 - th * 0.85, y });
    profilDolny.push({ x: 0.05, y });
  }

  const odcinki: OdcinekPromienia[] = [];
  const bOff = Math.max(-1.1, Math.min(1.1, params.przesuniecieZrodlaB));
  const srcPt: Punkt2D = { x: -1.12, y: bOff * 0.42 };
  const xObs = 1.05;

  // Promień Einsteina / Halo wynika ze siły ugięcia (n - 1) * sila
  const rHalo = Math.max(0.22, Math.min(0.68, 0.34 * (nMat - 1) * sila * 1.45));

  for (let i = 0; i < 19; i++) {
    const yLens = -0.58 + (1.16 * i) / 18;
    if (Math.abs(yLens) < 0.045) continue;
    const xFront = -0.05 - gruboscWPromieniu(Math.abs(yLens)) * 0.85;
    const ptFront: Punkt2D = { x: xFront, y: yLens };
    const ptBack: Punkt2D = { x: 0.05, y: yLens };

    odcinki.push({
      od: srcPt,
      do: ptFront,
      kolorHex: kolor,
      jasnosc: 0.5,
      wewnatrzOsrodka: false,
      typ: 'padajacy',
    });

    // Kąt ugięcia rośnie odwrotnie do odległości od osi (jak w stopce kieliszka z Halo Dynamics równ. 6)
    const signY = yLens >= 0 ? 1 : -1;
    const deflection = signY * ((rHalo * rHalo) / (Math.abs(yLens) + 0.06)) * 0.68;
    const dIn = norm2(ptFront.x - srcPt.x, ptFront.y - srcPt.y);
    const dMid = norm2(dIn.x, dIn.y - deflection * 0.45);
    const ptBackReal: Punkt2D = {
      x: 0.05,
      y: ptFront.y + (0.05 - ptFront.x) * (dMid.y / Math.max(0.2, dMid.x)),
    };

    odcinki.push({
      od: ptFront,
      do: ptBackReal,
      kolorHex: kolor,
      jasnosc: 0.82,
      wewnatrzOsrodka: true,
      typ: 'wewnetrzny',
    });

    const dOut = norm2(dIn.x, dIn.y - deflection);
    const tEnd = (xObs - ptBackReal.x) / Math.max(0.15, dOut.x);
    odcinki.push({
      od: ptBackReal,
      do: { x: xObs, y: ptBackReal.y + dOut.y * tEnd },
      kolorHex: kolor,
      jasnosc: 0.88,
      wewnatrzOsrodka: false,
      typ: 'wyjsciowy',
    });
  }

  // Dwuwymiarowy widok dla obserwatora patrzącego przez stopkę kieliszka na źródło przesunięte o bOff
  const punktyObrazuHalo: Array<{ x: number; y: number; jasnosc: number }> = [];
  const rSrc = 0.075;
  const betaX = bOff * 0.58;
  const gridN = 44;
  for (let iy = 0; iy < gridN; iy++) {
    const ty = -0.95 + (1.9 * iy) / (gridN - 1);
    for (let ix = 0; ix < gridN; ix++) {
      const tx = -0.95 + (1.9 * ix) / (gridN - 1);
      const r = Math.hypot(tx, ty);
      if (r < 0.07 || r > 0.94) continue;
      // Równanie soczewkowania dla profilu pseudosferycznego: odwzorowanie promieniowe 1/r
      const shift = (rHalo * rHalo) / (r + 0.015);
      const sx = tx * (1 - shift / r);
      const sy = ty * (1 - shift / r);
      const d2 = (sx - betaX) * (sx - betaX) + sy * sy;
      const intensity = Math.exp(-d2 / (2 * rSrc * rSrc));
      if (intensity > 0.08) {
        punktyObrazuHalo.push({ x: tx, y: ty, jasnosc: Math.min(1, intensity) });
      }
    }
  }

  // Trzy równoległe linie tła zniekształcone przez soczewkę pseudosferyczną (Rys. 6c Halo Dynamics)
  const linieSiatkiMobiusa: Array<Punkt2D[]> = [];
  const lineOffsets = [-0.36, 0, 0.36];
  for (let li = 0; li < lineOffsets.length; li++) {
    const y0 = lineOffsets[li] + bOff * 0.25;
    const pts: Punkt2D[] = [];
    for (let s = 0; s <= 48; s++) {
      const x = -0.92 + (1.84 * s) / 48;
      const r = Math.hypot(x, y0);
      const factor = r > 0.06 ? 1 + (rHalo * rHalo) / (r * r + 0.06) : 1;
      const mx = Math.max(-0.95, Math.min(0.95, x * Math.min(1.85, factor)));
      const my = Math.max(-0.95, Math.min(0.95, y0 * Math.min(1.85, factor)));
      pts.push({ x: mx, y: my });
    }
    linieSiatkiMobiusa.push(pts);
  }

  return {
    profilGorny,
    profilDolny,
    odcinki,
    punktyObrazuHalo,
    linieSiatkiMobiusa,
    promienPierscieniaHalo: rHalo,
    czyZamknietyPierscien: Math.abs(bOff) < 0.09,
  };
}

export function dlugoscFaliNaKolorHex(nm: number): string {
  if (nm >= 630) return '#ef4444';
  if (nm >= 595) return '#f97316';
  if (nm >= 565) return '#eab308';
  if (nm >= 510) return '#22c55e';
  if (nm >= 475) return '#06b6d4';
  if (nm >= 430) return '#3b82f6';
  return '#a855f7';
}

export interface ScenariuszPryzmatu {
  id: string;
  etykieta: string;
  stanowisko: StanowiskoPryzmatuId;
  osrodekId: OsrodekPryzmatuId;
  katLamiacyDeg?: number;
  katPadaniaDeg?: number;
  trybSwiatla?: 'biale' | 'laser';
  dlugoscLaseraNm?: number;
  drugiPryzmatNewtona?: boolean;
  obrotKanaluDeg?: number;
  parametrTrafieniaB?: number;
  liczbaOdbicK?: number;
  splaszczenieElipsy?: number;
  pochylenieUkosne3DDeg?: number;
  trybPekPromieni?: boolean;
  przesuniecieZrodlaB?: number;
  opis: string;
}

export const SCENARIUSZE_PRYZMATU: ScenariuszPryzmatu[] = [
  {
    id: 'pryzmat_flint_60',
    etykieta: '1. Pryzmat ciężkie szkło 60°',
    stanowisko: 'pryzmat_dyspersja',
    osrodekId: 'szklo_flint',
    katLamiacyDeg: 60,
    katPadaniaDeg: 50,
    trybSwiatla: 'biale',
    drugiPryzmatNewtona: false,
    opis: 'Klasyczne rozszczepienie białej wiązki w ciężkim szkle optycznym — fiolet zwalnia mocniej od czerwieni i odchyla się wyraźnie dalej.',
  },
  {
    id: 'krysztal_lodu_60',
    etykieta: '2. Kryształ lodu 60° (halo 22°)',
    stanowisko: 'pryzmat_dyspersja',
    osrodekId: 'lod',
    katLamiacyDeg: 60,
    katPadaniaDeg: 41,
    trybSwiatla: 'biale',
    drugiPryzmatNewtona: false,
    opis: 'Sześciokątny kryształ lodu z chmur pierzastych i mezosfery. Przy kącie łamiącym 60 stopni czerwień i fiolet tworzą wewnętrzną krawędź halo około 22 stopni.',
  },
  {
    id: 'diament_uwiezienie',
    etykieta: '3. Diament — uwięzienie promienia',
    stanowisko: 'pryzmat_dyspersja',
    osrodekId: 'diament',
    katLamiacyDeg: 60,
    katPadaniaDeg: 28,
    trybSwiatla: 'biale',
    drugiPryzmatNewtona: false,
    opis: 'W gęstej sieci węglowej diamentu kąt graniczny ucieczki spada do 24,4 stopnia, dlatego promień ulega całkowitemu odbiciu wewnętrznemu na drugiej ściance.',
  },
  {
    id: 'dwa_pryzmaty_newtona',
    etykieta: '4. Dwa pryzmaty — złożenie barw',
    stanowisko: 'pryzmat_dyspersja',
    osrodekId: 'szklo_flint',
    katLamiacyDeg: 58,
    katPadaniaDeg: 48,
    trybSwiatla: 'biale',
    drugiPryzmatNewtona: true,
    opis: 'Drugi odwrócony pryzmat z tego samego szkła prostuje rozszczepiony wachlarz barw do biegu równoległego, sprawdzając odwracalność dyspersji.',
  },
  {
    id: 'kanal_plateau_fig32',
    etykieta: '5. Wklęsły kanał piany Plateau',
    stanowisko: 'kanal_plateau',
    osrodekId: 'woda',
    obrotKanaluDeg: 18,
    dlugoscLaseraNm: 532,
    opis: 'Trójkątny wklęsły pryzmat cieczowy z Rys. 3.2c książki Tufaile’a: odbicia zewnętrzne tworzą jasne ogniska poboczne, a załamanie wygina wiązkę w kaustyki.',
  },
  {
    id: 'bilard_gwiazda_fareya',
    etykieta: '6. Bilard w pręciku — gwiazda 2/5',
    stanowisko: 'bilard_cylindryczny',
    osrodekId: 'szklo_bk7',
    parametrTrafieniaB: 0.48,
    liczbaOdbicK: 8,
    splaszczenieElipsy: 0,
    pochylenieUkosne3DDeg: 0,
    trybPekPromieni: false,
    dlugoscLaseraNm: 532,
    opis: 'Wiązka lasera w przekroju szklanego pręcika tworzy okresowy wielokąt gwiaździsty Fareya z pracy o dynamice halo.',
  },
  {
    id: 'precik_ukosny_stozek',
    etykieta: '7. Ukośny pręcik — stożek 3D (Rys. 16)',
    stanowisko: 'bilard_cylindryczny',
    osrodekId: 'szklo_bk7',
    parametrTrafieniaB: 0.62,
    liczbaOdbicK: 6,
    splaszczenieElipsy: 0.08,
    pochylenieUkosne3DDeg: 32,
    trybPekPromieni: true,
    dlugoscLaseraNm: 650,
    opis: 'Czerwony laser padający ukośnie na pręcik szklany (Rys. 16 artykułu o horocyklach): wielokrotne odbicia wewnętrzne rozkładają wiązkę na przestrzenny stożek.',
  },
  {
    id: 'pseudosfera_pierscien_halo',
    etykieta: '8. Nóżka kieliszka — Pierścień Halo',
    stanowisko: 'soczewka_pseudosferyczna',
    osrodekId: 'szklo_bk7',
    przesuniecieZrodlaB: 0.0,
    dlugoscLaseraNm: 580,
    opis: 'Soczewka o ujemnej krzywiźnie (stopka kieliszka do wina): przy wyśrodkowaniu źródła dwa osobne łuki zlewają się w pełny Pierścień Halo czystym załamaniem w szkle.',
  },
];
