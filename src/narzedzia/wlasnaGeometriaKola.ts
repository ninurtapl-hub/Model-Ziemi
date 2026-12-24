import { CelestialPosition } from '../typy/astrologia';
import { ZODIAC_SIGNS } from './rachubaKosmogramu';

export type CustomChordGroupId =
  | 'A'
  | 'B'
  | 'C'
  | 'D'
  | 'E'
  | 'F'
  | 'G'
  | 'H'
  | 'I'
  | 'J'
  | 'K'
  | 'L'
  | 'M'
  | 'N'
  | 'O'
  | 'P'
  | 'Q';

// Kolejność wyświetlania ułożona płynnie zgodnie z tonacją barw (od ciepłych przez fiolety, błękity i zielenie do neutralnych)
export const CUSTOM_CHORD_GROUP_IDS: CustomChordGroupId[] = [
  'Q', // Jasny Żółty
  'B', // Bursztyn
  'C', // Pomarańcz
  'D', // Czerwień
  'H', // Karmin
  'G', // Fuksja
  'F', // Fiolet
  'E', // Purpura
  'K', // Kobalt
  'J', // Lazur
  'I', // Błękit
  'A', // Turkus
  'M', // Zieleń
  'L', // Limonka
  'N', // Biel
  'O', // Srebro
  'P', // Grafit
];

export interface CustomChordGroupMeta {
  id: CustomChordGroupId;
  name: string;
  colorName: string;
  shortLabel: string;
  swatchColor: string;
  color: string;
  glowColor: string;
  fillDark: string;
}

export const CUSTOM_CHORD_GROUPS: Record<CustomChordGroupId, CustomChordGroupMeta> = {
  A: {
    id: 'A',
    name: 'Turkus (A)',
    colorName: 'Turkus',
    shortLabel: 'A',
    swatchColor: '#00D4B8',
    color: '#00D4B8',
    glowColor: '#2FF5DA',
    fillDark: '#022c28',
  },
  B: {
    id: 'B',
    name: 'Bursztyn (B)',
    colorName: 'Bursztyn',
    shortLabel: 'B',
    swatchColor: '#FBA919',
    color: '#FBA919',
    glowColor: '#FFD05B',
    fillDark: '#3b2104',
  },
  C: {
    id: 'C',
    name: 'Pomarańcz (C)',
    colorName: 'Pomarańcz',
    shortLabel: 'C',
    swatchColor: '#F26522',
    color: '#F26522',
    glowColor: '#FF8C52',
    fillDark: '#3d1305',
  },
  D: {
    id: 'D',
    name: 'Czerwień (D)',
    colorName: 'Czerwień',
    shortLabel: 'D',
    swatchColor: '#E5192E',
    color: '#E5192E',
    glowColor: '#FF4D5E',
    fillDark: '#3d060d',
  },
  E: {
    id: 'E',
    name: 'Purpura (E)',
    colorName: 'Purpura',
    shortLabel: 'E',
    swatchColor: '#633695',
    color: '#7A44B8',
    glowColor: '#A675E8',
    fillDark: '#23103a',
  },
  F: {
    id: 'F',
    name: 'Fiolet (F)',
    colorName: 'Fiolet',
    shortLabel: 'F',
    swatchColor: '#9146B5',
    color: '#9D4EDD',
    glowColor: '#C77DFF',
    fillDark: '#2e1042',
  },
  G: {
    id: 'G',
    name: 'Fuksja (G)',
    colorName: 'Fuksja',
    shortLabel: 'G',
    swatchColor: '#D8127D',
    color: '#E6198B',
    glowColor: '#FF54B0',
    fillDark: '#3d0624',
  },
  H: {
    id: 'H',
    name: 'Karmin (H)',
    colorName: 'Karmin',
    shortLabel: 'H',
    swatchColor: '#CE0555',
    color: '#DE0B60',
    glowColor: '#FF478B',
    fillDark: '#3b0419',
  },
  I: {
    id: 'I',
    name: 'Jasny Błękit (I)',
    colorName: 'Błękit',
    shortLabel: 'I',
    swatchColor: '#38C3F8',
    color: '#38C3F8',
    glowColor: '#7CE8FF',
    fillDark: '#062c3d',
  },
  J: {
    id: 'J',
    name: 'Lazur (J)',
    colorName: 'Lazur',
    shortLabel: 'J',
    swatchColor: '#007BE5',
    color: '#0A85FF',
    glowColor: '#52ACFF',
    fillDark: '#042242',
  },
  K: {
    id: 'K',
    name: 'Kobalt (K)',
    colorName: 'Kobalt',
    shortLabel: 'K',
    swatchColor: '#0052B4',
    color: '#1967D2',
    glowColor: '#5B9BFF',
    fillDark: '#041838',
  },
  L: {
    id: 'L',
    name: 'Limonka (L)',
    colorName: 'Limonka',
    shortLabel: 'L',
    swatchColor: '#77C000',
    color: '#80CE00',
    glowColor: '#A8F028',
    fillDark: '#1c2e02',
  },
  M: {
    id: 'M',
    name: 'Zieleń (M)',
    colorName: 'Zieleń',
    shortLabel: 'M',
    swatchColor: '#00AF4A',
    color: '#00C253',
    glowColor: '#3DF084',
    fillDark: '#022c14',
  },
  N: {
    id: 'N',
    name: 'Biel (N)',
    colorName: 'Biel',
    shortLabel: 'N',
    swatchColor: '#EAECEF',
    color: '#F1F5F9',
    glowColor: '#FFFFFF',
    fillDark: '#1e293b',
  },
  O: {
    id: 'O',
    name: 'Srebro (O)',
    colorName: 'Srebro',
    shortLabel: 'O',
    swatchColor: '#B0B3B8',
    color: '#B0B3B8',
    glowColor: '#DCDEE2',
    fillDark: '#1f2329',
  },
  P: {
    id: 'P',
    name: 'Grafit (P)',
    colorName: 'Grafit',
    shortLabel: 'P',
    swatchColor: '#202226',
    color: '#5C667A',
    glowColor: '#94A3B8',
    fillDark: '#111318',
  },
  Q: {
    id: 'Q',
    name: 'Jasny Żółty (Q)',
    colorName: 'Żółty',
    shortLabel: 'Q',
    swatchColor: '#FFD835',
    color: '#FFE03B',
    glowColor: '#FFF08A',
    fillDark: '#3d3004',
  },
};

export interface ConnectablePointMeta {
  id: string;
  label: string;
  shortLabel: string;
  symbol: string;
  color: string;
  category: 'axes' | 'lights_nodes' | 'hermetic_lots' | 'planets';
}

export const CONNECTABLE_POINTS: ConnectablePointMeta[] = [
  // Osie główne (6 biegunów)
  { id: 'Asc', label: 'Ascendent (Wschód)', shortLabel: 'AC', symbol: 'AC', color: '#38bdf8', category: 'axes' },
  { id: 'Dsc', label: 'Descendent (Zachód)', shortLabel: 'DC', symbol: 'DC', color: '#7dd3fc', category: 'axes' },
  { id: 'MC', label: 'Górowanie (Południk Górny)', shortLabel: 'MC', symbol: 'MC', color: '#facc15', category: 'axes' },
  { id: 'IC', label: 'Dołowanie (Południk Dolny)', shortLabel: 'IC', symbol: 'IC', color: '#fde047', category: 'axes' },
  { id: 'Vertex', label: 'Werteks (Oś Wirowa)', shortLabel: 'VX', symbol: 'VX', color: '#fb7185', category: 'axes' },
  { id: 'AntiVertex', label: 'Anty-Werteks', shortLabel: 'AVX', symbol: 'AVX', color: '#93c5fd', category: 'axes' },

  // Światła, Węzły, Rdzeń i Punkty Przecięć
  { id: 'Sun', label: 'Słońce', shortLabel: '☉', symbol: '☉', color: '#facc15', category: 'lights_nodes' },
  { id: 'Moon', label: 'Księżyc', shortLabel: '☽', symbol: '☽', color: '#93c5fd', category: 'lights_nodes' },
  { id: 'Node', label: 'Węzeł Północny', shortLabel: '☊', symbol: '☊', color: '#fde047', category: 'lights_nodes' },
  { id: 'SouthNode', label: 'Węzeł Południowy', shortLabel: '☋', symbol: '☋', color: '#fb923c', category: 'lights_nodes' },
  { id: 'Lilith', label: 'Lilith (Czarny Księżyc)', shortLabel: '⚸', symbol: '⚸', color: '#f43f5e', category: 'lights_nodes' },
  { id: 'TrueLilith', label: 'True Lilith (Oscylująca)', shortLabel: '⚸ᵀ', symbol: '⚸ᵀ', color: '#d946ef', category: 'lights_nodes' },
  { id: 'Selena', label: 'Selena (Biały Księżyc · 180°)', shortLabel: '⯝', symbol: '⯝', color: '#38bdf8', category: 'lights_nodes' },
  { id: 'Priapus', label: 'Priapus (Efemerydy · 7 lat)', shortLabel: '⯟', symbol: '⯟', color: '#f8fafc', category: 'lights_nodes' },
  { id: 'Fortuna', label: 'Punkt Fortuny', shortLabel: '⊗', symbol: '⊗', color: '#2dd4bf', category: 'lights_nodes' },
  { id: 'Spirit', label: 'Punkt Ducha', shortLabel: '⦶', symbol: '⦶', color: '#e879f9', category: 'lights_nodes' },

  // Pozostałe 5 z 7 Punktów Hermetycznych Paulusa z Aleksandrii (sprzężenia planet z Ascendentem przez Fortunę i Ducha)
  { id: 'LotEros', label: 'Punkt Erosa (Wenus · Duch)', shortLabel: 'Er', symbol: 'Er', color: '#f472b6', category: 'hermetic_lots' },
  { id: 'LotVictory', label: 'Punkt Zwycięstwa (Jowisz · Duch)', shortLabel: 'Zw', symbol: 'Zw', color: '#fb923c', category: 'hermetic_lots' },
  { id: 'LotNecessity', label: 'Punkt Konieczności (Merkury · Fortuna)', shortLabel: 'Kn', symbol: 'Kn', color: '#a3e635', category: 'hermetic_lots' },
  { id: 'LotCourage', label: 'Punkt Odwagi (Mars · Fortuna)', shortLabel: 'Od', symbol: 'Od', color: '#ef4444', category: 'hermetic_lots' },
  { id: 'LotNemesis', label: 'Punkt Nemezis (Saturn · Fortuna)', shortLabel: 'Nm', symbol: 'Nm', color: '#eab308', category: 'hermetic_lots' },

  // Planety
  { id: 'Mercury', label: 'Merkury', shortLabel: '☿', symbol: '☿', color: '#a3e635', category: 'planets' },
  { id: 'Venus', label: 'Wenus', shortLabel: '♀', symbol: '♀', color: '#f472b6', category: 'planets' },
  { id: 'Mars', label: 'Mars', shortLabel: '♂', symbol: '♂', color: '#ef4444', category: 'planets' },
  { id: 'Ceres', label: 'Ceres', shortLabel: '⚳', symbol: '⚳', color: '#84cc16', category: 'planets' },
  { id: 'Jupiter', label: 'Jowisz', shortLabel: '♃', symbol: '♃', color: '#fb923c', category: 'planets' },
  { id: 'Saturn', label: 'Saturn', shortLabel: '♄', symbol: '♄', color: '#eab308', category: 'planets' },
  { id: 'Chiron', label: 'Chiron', shortLabel: '⚷', symbol: '⚷', color: '#22d3ee', category: 'planets' },
  { id: 'Uranus', label: 'Uran', shortLabel: '♅', symbol: '♅', color: '#38bdf8', category: 'planets' },
  { id: 'Neptune', label: 'Neptun', shortLabel: '♆', symbol: '♆', color: '#818cf8', category: 'planets' },
  { id: 'Pluto', label: 'Pluton', shortLabel: '♇', symbol: '♇', color: '#c084fc', category: 'planets' },
];

const VALID_CONNECTABLE_IDS = new Set(CONNECTABLE_POINTS.map((p) => p.id));

export interface CustomChordItem {
  id: string;
  fromId: string;
  toId: string;
  groupId: CustomChordGroupId;
  /** Czy pojedyncze połączenie jest włączone na kole i scenie 3D (domyślnie true). */
  enabled?: boolean;
}

export interface CustomGeometryStorageState {
  chords: CustomChordItem[];
  activeGroup: CustomChordGroupId;
  visibleGroups: Record<CustomChordGroupId, boolean>;
  showIntersections: boolean;
  showSymmetryAxes: boolean;
  showEyeletBridge: boolean;
  showChordMidpoints: boolean;
  chainMode: boolean;
}

export const STORAGE_KEY_CUSTOM_GEOMETRY = 'kosmogram_custom_geometry_v1';

export const DEFAULT_CUSTOM_GEOMETRY_STATE: CustomGeometryStorageState = {
  chords: [],
  activeGroup: 'A',
  visibleGroups: {
    A: true,
    B: true,
    C: true,
    D: true,
    E: true,
    F: true,
    G: true,
    H: true,
    I: true,
    J: true,
    K: true,
    L: true,
    M: true,
    N: true,
    O: true,
    P: true,
    Q: true,
  },
  showIntersections: true,
  showSymmetryAxes: true,
  showEyeletBridge: true,
  showChordMidpoints: false,
  chainMode: false,
};

export function loadCustomGeometryState(): CustomGeometryStorageState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_GEOMETRY);
    if (!raw) return DEFAULT_CUSTOM_GEOMETRY_STATE;
    const parsed = JSON.parse(raw);
    const activeGroup: CustomChordGroupId =
      parsed.activeGroup && parsed.activeGroup in CUSTOM_CHORD_GROUPS
        ? parsed.activeGroup
        : 'A';
    return {
      chords: Array.isArray(parsed.chords)
        ? parsed.chords.filter(
            (c: CustomChordItem) =>
              c &&
              c.groupId in CUSTOM_CHORD_GROUPS &&
              VALID_CONNECTABLE_IDS.has(c.fromId) &&
              VALID_CONNECTABLE_IDS.has(c.toId)
          )
        : [],
      activeGroup,
      visibleGroups: {
        ...DEFAULT_CUSTOM_GEOMETRY_STATE.visibleGroups,
        ...(parsed.visibleGroups || {}),
      },
      showIntersections:
        typeof parsed.showIntersections === 'boolean'
          ? parsed.showIntersections
          : DEFAULT_CUSTOM_GEOMETRY_STATE.showIntersections,
      showSymmetryAxes:
        typeof parsed.showSymmetryAxes === 'boolean'
          ? parsed.showSymmetryAxes
          : DEFAULT_CUSTOM_GEOMETRY_STATE.showSymmetryAxes,
      showEyeletBridge:
        typeof parsed.showEyeletBridge === 'boolean'
          ? parsed.showEyeletBridge
          : DEFAULT_CUSTOM_GEOMETRY_STATE.showEyeletBridge,
      showChordMidpoints:
        typeof parsed.showChordMidpoints === 'boolean'
          ? parsed.showChordMidpoints
          : DEFAULT_CUSTOM_GEOMETRY_STATE.showChordMidpoints,
      chainMode:
        typeof parsed.chainMode === 'boolean'
          ? parsed.chainMode
          : DEFAULT_CUSTOM_GEOMETRY_STATE.chainMode,
    };
  } catch {
    return DEFAULT_CUSTOM_GEOMETRY_STATE;
  }
}

export function saveCustomGeometryState(state: CustomGeometryStorageState): void {
  try {
    localStorage.setItem(STORAGE_KEY_CUSTOM_GEOMETRY, JSON.stringify(state));
  } catch {}
}

export function formatZodiacLonDeg(lonDeg: number): string {
  const norm = ((lonDeg % 360) + 360) % 360;
  const signIdx = Math.floor(norm / 30);
  const inSign = norm - signIdx * 30;
  const deg = Math.floor(inSign);
  const min = Math.floor((inSign - deg) * 60);
  const signSym = ZODIAC_SIGNS[signIdx]?.symbol ?? '';
  return `${deg.toString().padStart(2, '0')}°${signSym}${min.toString().padStart(2, '0')}'`;
}

export function resolveConnectablePointLon(
  pointId: string,
  positions: CelestialPosition[]
): number | null {
  const direct = positions.find((p) => p.id === pointId);
  if (direct) return ((direct.lon % 360) + 360) % 360;

  if (pointId === 'Dsc') {
    const asc = positions.find((p) => p.id === 'Asc');
    return asc ? (asc.lon + 180) % 360 : null;
  }
  if (pointId === 'IC') {
    const mc = positions.find((p) => p.id === 'MC');
    return mc ? (mc.lon + 180) % 360 : null;
  }
  if (pointId === 'AntiVertex') {
    const vx = positions.find((p) => p.id === 'Vertex');
    return vx ? (vx.lon + 180) % 360 : null;
  }

  const getLon = (id: string): number | null => {
    const found = positions.find((p) => p.id === id);
    return found ? ((found.lon % 360) + 360) % 360 : null;
  };
  const asc = getLon('Asc');
  if (asc === null) return null;

  if (pointId === 'LotEros') {
    const venus = getLon('Venus');
    const spirit = getLon('Spirit');
    return venus !== null && spirit !== null ? ((asc + venus - spirit) % 360 + 360) % 360 : null;
  }
  if (pointId === 'LotVictory') {
    const jupiter = getLon('Jupiter');
    const spirit = getLon('Spirit');
    return jupiter !== null && spirit !== null ? ((asc + jupiter - spirit) % 360 + 360) % 360 : null;
  }
  if (pointId === 'LotNecessity') {
    const fortuna = getLon('Fortuna');
    const mercury = getLon('Mercury');
    return fortuna !== null && mercury !== null ? ((asc + fortuna - mercury) % 360 + 360) % 360 : null;
  }
  if (pointId === 'LotCourage') {
    const fortuna = getLon('Fortuna');
    const mars = getLon('Mars');
    return fortuna !== null && mars !== null ? ((asc + fortuna - mars) % 360 + 360) % 360 : null;
  }
  if (pointId === 'LotNemesis') {
    const fortuna = getLon('Fortuna');
    const saturn = getLon('Saturn');
    return fortuna !== null && saturn !== null ? ((asc + fortuna - saturn) % 360 + 360) % 360 : null;
  }

  return null;
}

export function getConnectablePointMeta(pointId: string): ConnectablePointMeta {
  const found = CONNECTABLE_POINTS.find((p) => p.id === pointId);
  if (found) return found;
  return {
    id: pointId,
    label: pointId,
    shortLabel: pointId,
    symbol: pointId,
    color: '#38bdf8',
    category: 'planets',
  };
}

export interface ComputedCustomChord {
  chord: CustomChordItem;
  fromMeta: ConnectablePointMeta;
  toMeta: ConnectablePointMeta;
  fromLon: number;
  toLon: number;
  arcDeg: number;
  chordLengthNorm: number; // długość cięciwy względem średnicy D=2R: sin(łuk/2) (0..1)
  midpointRadiusNorm: number; // odległość środka cięciwy od centrum względem promienia R: cos(łuk/2) (0..1)
  midpointLon: number;
  groupMeta: CustomChordGroupMeta;
}

export interface ComputedChordIntersection {
  id: string;
  label: string; // P1, P2, ...
  chord1: ComputedCustomChord;
  chord2: ComputedCustomChord;
  t: number; // parametr wzdłuż cięciwy 1 (0..1)
  s: number; // parametr wzdłuż cięciwy 2 (0..1)
  radiusNorm: number; // odległość od środka koła r/R (0..1)
  lonDeg: number; // długość zodiakalna oczka przecięcia (0..360)
  formattedLon: string;
  crossingAngleDeg: number; // kąt przecięcia cięciw (0..90°)
  harmonicTag: string | null;
  color: string;
}

export interface ComputedEyeletBridgeSummary {
  eyelet1: ComputedChordIntersection;
  eyelet2: ComputedChordIntersection;
  spanNorm: number; // odległość między oczkami względem promienia R
  midpointRadiusNorm: number; // odległość środka mostka od centrum r/R
  midpointLonDeg: number;
  midpointFormattedLon: string;
  bridgeAngleLonDeg: number;
}

export interface ComputedCustomWheelGeometry {
  resolvedChords: ComputedCustomChord[];
  intersections: ComputedChordIntersection[];
  primaryBridge: ComputedEyeletBridgeSummary | null;
  centroid: {
    radiusNorm: number;
    lonDeg: number;
    formattedLon: string;
    tWeights: { lonA: number; lonB: number; t: number }[];
  } | null;
}

export function computeCustomWheelGeometry(
  chords: CustomChordItem[],
  visibleGroups: Record<CustomChordGroupId, boolean>,
  positions: CelestialPosition[]
): ComputedCustomWheelGeometry {
  const resolvedChords: ComputedCustomChord[] = [];

  for (const ch of chords) {
    if (!visibleGroups[ch.groupId] || ch.enabled === false) continue;
    const fromLon = resolveConnectablePointLon(ch.fromId, positions);
    const toLon = resolveConnectablePointLon(ch.toId, positions);
    if (fromLon === null || toLon === null) continue;

    let diff = Math.abs(toLon - fromLon) % 360;
    if (diff > 180) diff = 360 - diff;
    if (diff < 0.05) continue;

    const halfRad = ((diff * 0.5) * Math.PI) / 180;
    const chordLengthNorm = Math.sin(halfRad);
    const midpointRadiusNorm = Math.cos(halfRad);

    const a1 = (fromLon * Math.PI) / 180;
    const a2 = (toLon * Math.PI) / 180;
    const mx = (Math.cos(a1) + Math.cos(a2)) * 0.5;
    const my = (Math.sin(a1) + Math.sin(a2)) * 0.5;
    const midpointLon =
      Math.hypot(mx, my) > 1e-6
        ? ((Math.atan2(my, mx) * 180) / Math.PI + 360) % 360
        : (fromLon + 90) % 360;

    resolvedChords.push({
      chord: ch,
      fromMeta: getConnectablePointMeta(ch.fromId),
      toMeta: getConnectablePointMeta(ch.toId),
      fromLon,
      toLon,
      arcDeg: diff,
      chordLengthNorm,
      midpointRadiusNorm,
      midpointLon,
      groupMeta: CUSTOM_CHORD_GROUPS[ch.groupId],
    });
  }

  const intersections: ComputedChordIntersection[] = [];
  let pCounter = 1;

  for (let i = 0; i < resolvedChords.length; i++) {
    const c1 = resolvedChords[i];
    const a1 = (c1.fromLon * Math.PI) / 180;
    const a2 = (c1.toLon * Math.PI) / 180;
    const u1x = Math.cos(a1);
    const u1y = Math.sin(a1);
    const u2x = Math.cos(a2);
    const u2y = Math.sin(a2);
    const dux = u2x - u1x;
    const duy = u2y - u1y;

    for (let j = i + 1; j < resolvedChords.length; j++) {
      const c2 = resolvedChords[j];
      // Pomijamy cięciwy o wspólnym wierzchołku na obręczy
      if (
        c1.chord.fromId === c2.chord.fromId ||
        c1.chord.fromId === c2.chord.toId ||
        c1.chord.toId === c2.chord.fromId ||
        c1.chord.toId === c2.chord.toId
      ) {
        continue;
      }

      const b1 = (c2.fromLon * Math.PI) / 180;
      const b2 = (c2.toLon * Math.PI) / 180;
      const v1x = Math.cos(b1);
      const v1y = Math.sin(b1);
      const v2x = Math.cos(b2);
      const v2y = Math.sin(b2);
      const dvx = v2x - v1x;
      const dvy = v2y - v1y;

      const den = dux * dvy - duy * dvx;
      if (Math.abs(den) < 1e-6) continue;

      const dx = v1x - u1x;
      const dy = v1y - u1y;
      const t = (dx * dvy - dy * dvx) / den;
      const s = (dx * duy - dy * dux) / den;

      if (t > 0.002 && t < 0.998 && s > 0.002 && s < 0.998) {
        const ix = u1x + t * dux;
        const iy = u1y + t * duy;
        const radiusNorm = Math.min(1, Math.hypot(ix, iy));
        const lonDeg =
          radiusNorm > 1e-5 ? ((Math.atan2(iy, ix) * 180) / Math.PI + 360) % 360 : 0;

        // Kąt przecięcia cięciw (0..90°)
        const len1 = Math.hypot(dux, duy);
        const len2 = Math.hypot(dvx, dvy);
        let crossingAngleDeg = 0;
        if (len1 > 1e-6 && len2 > 1e-6) {
          const cosAng = Math.min(1, Math.abs((dux * dvx + duy * dvy) / (len1 * len2)));
          crossingAngleDeg = (Math.acos(cosAng) * 180) / Math.PI;
        }

        const tags: string[] = [];
        if (radiusNorm < 0.04) {
          tags.push('Środek koła ~0,000 R');
        } else if (Math.abs(radiusNorm - 0.309) < 0.022) {
          tags.push('Bikwintyl ~0,309 R');
        } else if (Math.abs(radiusNorm - 0.382) < 0.025) {
          tags.push('Złoty podział² ~0,382 R');
        } else if (Math.abs(radiusNorm - 0.5) < 0.025) {
          tags.push('Połowa promienia ~0,500 R');
        } else if (Math.abs(radiusNorm - 0.577) < 0.022) {
          tags.push('Sześciokąt gwiaździsty ~0,577 R');
        } else if (Math.abs(radiusNorm - 0.618) < 0.025) {
          tags.push('Złoty podział ~0,618 R');
        } else if (Math.abs(radiusNorm - 0.707) < 0.025) {
          tags.push('Przekątna kwadratu ~0,707 R');
        } else if (Math.abs(radiusNorm - 0.809) < 0.022) {
          tags.push('Kwintyl ~0,809 R');
        } else if (Math.abs(radiusNorm - 0.866) < 0.025) {
          tags.push('Trójkąt równoboczny ~0,866 R');
        }

        if (crossingAngleDeg >= 87.5) {
          tags.push('Kąt prosty ~90°');
        } else if (Math.abs(crossingAngleDeg - 72) < 2.2) {
          tags.push('Kąt 72° (Kwintyl)');
        } else if (Math.abs(crossingAngleDeg - 60) < 2.2) {
          tags.push('Kąt 60°');
        } else if (Math.abs(crossingAngleDeg - 54) < 2.0) {
          tags.push('Kąt 54°');
        } else if (Math.abs(crossingAngleDeg - 45) < 2.0) {
          tags.push('Kąt 45° (Ośmiokąt)');
        } else if (Math.abs(crossingAngleDeg - 36) < 2.0) {
          tags.push('Kąt 36° (Decyl)');
        } else if (Math.abs(crossingAngleDeg - 30) < 2.0) {
          tags.push('Kąt 30° (Dwunastokąt)');
        } else if (Math.abs(crossingAngleDeg - 18) < 1.8) {
          tags.push('Kąt 18° (Wigintyl)');
        }

        const label = `P${pCounter++}`;
        const color =
          c1.chord.groupId === c2.chord.groupId ? c1.groupMeta.glowColor : '#fef08a';

        intersections.push({
          id: `${c1.chord.id}__x__${c2.chord.id}`,
          label,
          chord1: c1,
          chord2: c2,
          t,
          s,
          radiusNorm,
          lonDeg,
          formattedLon: formatZodiacLonDeg(lonDeg),
          crossingAngleDeg,
          harmonicTag: tags.length > 0 ? tags.join(' • ') : null,
          color,
        });
      }
    }
  }

  let primaryBridge: ComputedEyeletBridgeSummary | null = null;
  if (intersections.length >= 2) {
    const e1 = intersections[0];
    const e2 = intersections[1];
    const r1 = e1.radiusNorm;
    const a1 = (e1.lonDeg * Math.PI) / 180;
    const r2 = e2.radiusNorm;
    const a2 = (e2.lonDeg * Math.PI) / 180;

    const x1 = r1 * Math.cos(a1);
    const y1 = r1 * Math.sin(a1);
    const x2 = r2 * Math.cos(a2);
    const y2 = r2 * Math.sin(a2);

    const spanNorm = Math.hypot(x2 - x1, y2 - y1);
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    const midpointRadiusNorm = Math.hypot(mx, my);
    const midpointLonDeg =
      midpointRadiusNorm > 1e-5 ? ((Math.atan2(my, mx) * 180) / Math.PI + 360) % 360 : 0;
    const bridgeAngleLonDeg =
      spanNorm > 1e-5 ? ((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 360) % 360 : 0;

    primaryBridge = {
      eyelet1: e1,
      eyelet2: e2,
      spanNorm,
      midpointRadiusNorm,
      midpointLonDeg,
      midpointFormattedLon: formatZodiacLonDeg(midpointLonDeg),
      bridgeAngleLonDeg,
    };
  }

  let centroid: ComputedCustomWheelGeometry['centroid'] = null;
  if (intersections.length >= 2) {
    let sx = 0;
    let sy = 0;
    for (const it of intersections) {
      const ang = (it.lonDeg * Math.PI) / 180;
      sx += it.radiusNorm * Math.cos(ang);
      sy += it.radiusNorm * Math.sin(ang);
    }
    sx /= intersections.length;
    sy /= intersections.length;
    const radiusNorm = Math.hypot(sx, sy);
    const lonDeg = radiusNorm > 1e-5 ? ((Math.atan2(sy, sx) * 180) / Math.PI + 360) % 360 : 0;
    centroid = {
      radiusNorm,
      lonDeg,
      formattedLon: formatZodiacLonDeg(lonDeg),
      tWeights: intersections.map((it) => ({
        lonA: it.chord1.fromLon,
        lonB: it.chord1.toLon,
        t: it.t,
      })),
    };
  }

  return {
    resolvedChords,
    intersections,
    primaryBridge,
    centroid,
  };
}

export type LiveAstroPatternId =
  | 'dual_crossed_rectangles'
  | 'hermetic_mirror_trapezoids'
  | 'paulus_seven_lots'
  | 'three_great_circles_johndro'
  | 'ptolemy_antiscia_live'
  | 'solar_retrograde_gates';

export interface LiveAstroPatternResult {
  activeGroup: CustomChordGroupId;
  chords: CustomChordItem[];
  summaryPl: string;
}

function norm360Geo(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function minArcGeo(a: number, b: number): number {
  const d = Math.abs(norm360Geo(a) - norm360Geo(b)) % 360;
  return d > 180 ? 360 - d : d;
}

function sortIdsByLon(ids: string[], positions: CelestialPosition[]): string[] {
  return ids
    .map((id) => ({ id, lon: resolveConnectablePointLon(id, positions) }))
    .filter((x): x is { id: string; lon: number } => x.lon !== null)
    .sort((a, b) => a.lon - b.lon)
    .map((x) => x.id);
}

export function buildLiveAstrologicalSourcePattern(
  patternId: LiveAstroPatternId,
  positions: CelestialPosition[]
): LiveAstroPatternResult {
  const chords: CustomChordItem[] = [];

  if (patternId === 'dual_crossed_rectangles') {
    const outerRect = sortIdsByLon(['Asc', 'Sun', 'Dsc', 'Moon'], positions);
    outerRect.forEach((id, idx) => {
      const nxt = outerRect[(idx + 1) % outerRect.length];
      chords.push({ id: `live_dcr_a_${idx}`, fromId: id, toId: nxt, groupId: 'A' });
    });
    chords.push(
      { id: 'live_dcr_i1', fromId: 'Asc', toId: 'Dsc', groupId: 'I' },
      { id: 'live_dcr_i2', fromId: 'Sun', toId: 'Moon', groupId: 'I' },
      { id: 'live_dcr_a_f', fromId: 'Sun', toId: 'Fortuna', groupId: 'A' },
      { id: 'live_dcr_a_s', fromId: 'Moon', toId: 'Spirit', groupId: 'A' }
    );

    const innerRect = sortIdsByLon(['Node', 'Lilith', 'SouthNode', 'Selena'], positions);
    innerRect.forEach((id, idx) => {
      const nxt = innerRect[(idx + 1) % innerRect.length];
      chords.push({ id: `live_dcr_g_${idx}`, fromId: id, toId: nxt, groupId: 'G' });
    });
    chords.push(
      { id: 'live_dcr_h1', fromId: 'Node', toId: 'SouthNode', groupId: 'H' },
      { id: 'live_dcr_h2', fromId: 'Lilith', toId: 'Selena', groupId: 'H' }
    );

    return {
      activeGroup: 'A',
      chords,
      summaryPl:
        'Dwa sprzężone prostokąty przekątne: obwód i przekątne Świateł oraz osi Wschód–Zachód z Fortuną i Duchem, nałożone na prostokąt Węzłów i osi Lilith–Selena.',
    };
  }

  if (patternId === 'hermetic_mirror_trapezoids') {
    chords.push(
      { id: 'live_hmt_a1', fromId: 'Asc', toId: 'Moon', groupId: 'A' },
      { id: 'live_hmt_a2', fromId: 'Sun', toId: 'Fortuna', groupId: 'A' },
      { id: 'live_hmt_i1', fromId: 'Asc', toId: 'Fortuna', groupId: 'I' },
      { id: 'live_hmt_i2', fromId: 'Moon', toId: 'Sun', groupId: 'I' },
      { id: 'live_hmt_f1', fromId: 'Asc', toId: 'Sun', groupId: 'F' },
      { id: 'live_hmt_f2', fromId: 'Moon', toId: 'Spirit', groupId: 'F' },
      { id: 'live_hmt_q1', fromId: 'Asc', toId: 'Dsc', groupId: 'Q' },
      { id: 'live_hmt_q2', fromId: 'Fortuna', toId: 'Spirit', groupId: 'Q' }
    );
    return {
      activeGroup: 'A',
      chords,
      summaryPl:
        'Równoległe trapezy symetrii Fortuny (Ascendent–Księżyc równoległe do Słońce–Fortuna) i Ducha (Ascendent–Słońce równoległe do Księżyc–Duch) na wspólnej osi symetrii.',
    };
  }

  if (patternId === 'paulus_seven_lots') {
    chords.push(
      { id: 'live_p7_q1', fromId: 'Asc', toId: 'Dsc', groupId: 'Q' },
      { id: 'live_p7_q2', fromId: 'Fortuna', toId: 'Spirit', groupId: 'Q' },
      { id: 'live_p7_g1', fromId: 'Asc', toId: 'Spirit', groupId: 'G' },
      { id: 'live_p7_g2', fromId: 'Venus', toId: 'LotEros', groupId: 'G' },
      { id: 'live_p7_g3', fromId: 'Jupiter', toId: 'LotVictory', groupId: 'G' },
      { id: 'live_p7_a1', fromId: 'Asc', toId: 'Mercury', groupId: 'A' },
      { id: 'live_p7_a2', fromId: 'Fortuna', toId: 'LotNecessity', groupId: 'A' },
      { id: 'live_p7_b1', fromId: 'Asc', toId: 'Mars', groupId: 'B' },
      { id: 'live_p7_b2', fromId: 'Fortuna', toId: 'LotCourage', groupId: 'B' },
      { id: 'live_p7_c1', fromId: 'Asc', toId: 'Saturn', groupId: 'C' },
      { id: 'live_p7_c2', fromId: 'Fortuna', toId: 'LotNemesis', groupId: 'C' }
    );
    return {
      activeGroup: 'G',
      chords,
      summaryPl:
        'Siedem Punktów Hermetycznych Paulusa z Aleksandrii: Wenus i Jowisz sprzężone przez Ducha (Eros, Zwycięstwo) oraz Merkury, Mars i Saturn przez Fortunę (Konieczność, Odwaga, Nemezis).',
    };
  }

  if (patternId === 'three_great_circles_johndro') {
    const hexPts = sortIdsByLon(
      ['Asc', 'Dsc', 'MC', 'IC', 'Vertex', 'AntiVertex'],
      positions
    );
    hexPts.forEach((id, idx) => {
      const nxt = hexPts[(idx + 1) % hexPts.length];
      chords.push({ id: `live_tgc_i_${idx}`, fromId: id, toId: nxt, groupId: 'I' });
    });
    chords.push(
      { id: 'live_tgc_a1', fromId: 'Asc', toId: 'Dsc', groupId: 'A' },
      { id: 'live_tgc_q1', fromId: 'MC', toId: 'IC', groupId: 'Q' },
      { id: 'live_tgc_d1', fromId: 'Vertex', toId: 'AntiVertex', groupId: 'D' }
    );
    return {
      activeGroup: 'I',
      chords,
      summaryPl:
        'Trzy prostopadłe wielkie koła obserwatora (Horyzont, Południk i Pierwszy Wertykał Johndro) wpisane w sześciokąt obwodowy na bieżącym kole Zodiaku.',
    };
  }

  if (patternId === 'ptolemy_antiscia_live') {
    const pool = [
      'Sun',
      'Moon',
      'Mercury',
      'Venus',
      'Mars',
      'Ceres',
      'Jupiter',
      'Saturn',
      'Chiron',
      'Uranus',
      'Neptune',
      'Pluto',
      'Node',
      'SouthNode',
      'Lilith',
      'Selena',
      'Fortuna',
      'Spirit',
      'Asc',
      'MC',
      'Vertex',
    ];
    const resolved = pool
      .map((id) => ({ id, lon: resolveConnectablePointLon(id, positions) }))
      .filter((x): x is { id: string; lon: number } => x.lon !== null);

    interface MirrorCand {
      a: string;
      b: string;
      err: number;
      kind: 'antiscia' | 'contra';
    }
    const collectPairs = (maxOrb: number): { sol: MirrorCand[]; eq: MirrorCand[] } => {
      const cands: MirrorCand[] = [];
      for (let i = 0; i < resolved.length; i++) {
        for (let j = i + 1; j < resolved.length; j++) {
          const p1 = resolved[i];
          const p2 = resolved[j];
          if (minArcGeo(p1.lon, p2.lon) < 10) continue;
          const sum = norm360Geo(p1.lon + p2.lon);
          const errSol = minArcGeo(sum, 180);
          const errEq = minArcGeo(sum, 0);
          if (errSol <= maxOrb) cands.push({ a: p1.id, b: p2.id, err: errSol, kind: 'antiscia' });
          if (errEq <= maxOrb) cands.push({ a: p1.id, b: p2.id, err: errEq, kind: 'contra' });
        }
      }
      cands.sort((x, y) => x.err - y.err);
      const sol: MirrorCand[] = [];
      const eq: MirrorCand[] = [];
      const usedSol = new Set<string>();
      const usedEq = new Set<string>();
      for (const c of cands) {
        if (c.kind === 'antiscia' && !usedSol.has(c.a) && !usedSol.has(c.b)) {
          sol.push(c);
          usedSol.add(c.a);
          usedSol.add(c.b);
        } else if (c.kind === 'contra' && !usedEq.has(c.a) && !usedEq.has(c.b)) {
          eq.push(c);
          usedEq.add(c.a);
          usedEq.add(c.b);
        }
      }
      return { sol, eq };
    };

    let pairs = collectPairs(3.2);
    if (pairs.sol.length + pairs.eq.length < 2) {
      pairs = collectPairs(5.5);
    }
    pairs.sol.forEach((p, idx) => {
      chords.push({ id: `live_ant_sol_${idx}`, fromId: p.a, toId: p.b, groupId: 'I' });
    });
    pairs.eq.forEach((p, idx) => {
      chords.push({ id: `live_ant_eq_${idx}`, fromId: p.a, toId: p.b, groupId: 'B' });
    });

    return {
      activeGroup: pairs.sol.length > 0 ? 'I' : 'B',
      chords,
      summaryPl:
        'Antyscjony (lustro osi przesileń o równej deklinacji — Błękit) i Kontrantyscjony (lustro osi równonocy — Bursztyn) według Księgi Pierwszej Czworoksięgu Ptolemeusza.',
    };
  }

  // solar_retrograde_gates
  const planetIds = [
    'Mercury',
    'Venus',
    'Mars',
    'Ceres',
    'Jupiter',
    'Saturn',
    'Chiron',
    'Uranus',
    'Neptune',
    'Pluto',
  ];
  const sunLon = resolveConnectablePointLon('Sun', positions) ?? 0;
  const retroPlanets = positions.filter((p) => planetIds.includes(p.id) && p.isRetro);

  const selectedRetro =
    retroPlanets.length > 0
      ? retroPlanets
      : positions.filter((p) => {
          if (!['Mars', 'Ceres', 'Jupiter', 'Saturn', 'Chiron', 'Uranus', 'Neptune', 'Pluto'].includes(p.id)) {
            return false;
          }
          const arc = minArcGeo(sunLon, p.lon);
          return arc >= 115 && arc <= 180;
        });

  selectedRetro.forEach((p, idx) => {
    const isInner = p.id === 'Mercury' || p.id === 'Venus';
    chords.push({
      id: `live_ret_s_${idx}`,
      fromId: 'Sun',
      toId: p.id,
      groupId: isInner ? 'Q' : 'D',
    });
  });

  if (selectedRetro.length >= 2) {
    const ordered = sortIdsByLon(
      selectedRetro.map((p) => p.id),
      positions
    );
    ordered.forEach((id, idx) => {
      const nxt = ordered[(idx + 1) % ordered.length];
      chords.push({ id: `live_ret_ring_${idx}`, fromId: id, toId: nxt, groupId: 'F' });
    });
  }

  return {
    activeGroup: 'D',
    chords,
    summaryPl:
      retroPlanets.length > 0
        ? 'Bramki ruchu wstecznego ze Słońcem: planety zewnętrzne po przeciwnej stronie od Słońca oraz wewnętrzne przy koniunkcji dolnej spięte z obwodem planet wstecznych.'
        : 'Okno stacji słonecznych: planety zewnętrzne znajdujące się w pasie od trygonu do opozycji względem Słońca.',
  };
}
