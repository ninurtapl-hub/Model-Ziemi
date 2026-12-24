import * as THREE from 'three';
import * as Astronomy from 'astronomy-engine';
import {
  evaluateBarycentricStateAtEtSec,
  isDe440KernelReady,
  isEtWithinDe440Coverage,
  isSmallBodiesKernelReady,
} from '../../astronomia/jadroDe440';
import {
  AU_KM,
  EARTH_RADIUS_KM,
  GM_SUN_KM3_S2,
  OsculatingOrbitElements,
  astroVecToThreeScene,
  computeOsculatingOrbitFromState,
  eqKmTupleToThreeScene,
} from '../../astronomia/efemerydy';

/**
 * Pełny moduł Układu Słonecznego (styl Solar System Scope) dla zakładki `Model NASA`:
 * - Wszystkie 31 obiektów fizycznych z lokalnych plików binarnych `de440_1900_2100.bin`
 *   oraz `small_bodies_1900_2100.bin` (Słońce, 8 planet, Księżyc, 12 planet karłowatych i obiektów za Neptunem,
 *   4 planetoidy pasa głównego, 4 centaury oraz bliska Ziemi planetoida 99942 Apophis),
 * - Proceduralne tekstury powierzchni kul, pierścienie Saturna, Urana i Chariklo oraz oświetlenie słoneczne 3D,
 * - Siatka płaszczyzny ekliptyki wokół Słońca z przygaszaniem brzegowym i okręgami odległości w j.a.,
 * - Trójwymiarowy Pas Główny Planetoid (2,1–3,3 j.a.) oraz Pas Kuipera (30,5–49 j.a.) ze skalnych bryłek.
 */

export type SolarBodyCategoryId =
  | 'STAR'
  | 'MAJOR_PLANET'
  | 'MOON'
  | 'DWARF_TNO'
  | 'MAIN_BELT'
  | 'CENTAUR'
  | 'NEA';

export interface SolarSystemBodySpec {
  id: string;
  namePl: string;
  symbol: string;
  naifId: number;
  category: SolarBodyCategoryId;
  categoryLabelPl: string;
  radiusKm: number;
  /** Mnożnik promienia w poglądowym widoku całego Układu Słonecznego (z daleka) */
  overviewRadiusEr: number;
  colorHex: string;
  orbitColorHex: number;
  orbitOpacity: number;
  textureStyle: 'banded' | 'rocky' | 'icy' | 'mars' | 'clouded';
  primaryTexHex: string;
  secondaryTexHex: string;
  accentTexHex?: string;
  axialTiltDeg?: number;
  ringSpec?: {
    innerMult: number;
    outerMult: number;
    colorHex: string;
    opacity: number;
    cassiniGap?: boolean;
  };
  /** Czy bryła główna jest renderowana osobno w `ScenaUkladuSlonecznego.tsx` (Słońce, Ziemia, Księżyc) */
  managedExternally?: boolean;
  fallbackBody?: Astronomy.Body;
}

export const SOLAR_SYSTEM_31_CATALOG: ReadonlyArray<SolarSystemBodySpec> = [
  {
    id: 'Sun',
    namePl: 'Słońce',
    symbol: '☉',
    naifId: 10,
    category: 'STAR',
    categoryLabelPl: 'Gwiazda centralna',
    radiusKm: 695700.0,
    overviewRadiusEr: 1850,
    colorHex: '#FDE047',
    orbitColorHex: 0xfacc15,
    orbitOpacity: 0,
    textureStyle: 'clouded',
    primaryTexHex: '#fef08a',
    secondaryTexHex: '#f59e0b',
    managedExternally: true,
  },
  {
    id: 'Mercury',
    namePl: 'Merkury',
    symbol: '☿',
    naifId: 199,
    category: 'MAJOR_PLANET',
    categoryLabelPl: 'Planeta wewnętrzna',
    radiusKm: 2439.7,
    overviewRadiusEr: 320,
    colorHex: '#CBD5E1',
    orbitColorHex: 0x60a5fa,
    orbitOpacity: 0.56,
    textureStyle: 'rocky',
    primaryTexHex: '#9ca3af',
    secondaryTexHex: '#52525b',
    axialTiltDeg: 0.03,
    fallbackBody: Astronomy.Body.Mercury,
  },
  {
    id: 'Venus',
    namePl: 'Wenus',
    symbol: '♀',
    naifId: 299,
    category: 'MAJOR_PLANET',
    categoryLabelPl: 'Planeta wewnętrzna',
    radiusKm: 6051.8,
    overviewRadiusEr: 480,
    colorHex: '#FCD34D',
    orbitColorHex: 0x7dd3fc,
    orbitOpacity: 0.6,
    textureStyle: 'clouded',
    primaryTexHex: '#fde68a',
    secondaryTexHex: '#d97706',
    axialTiltDeg: 177.36,
    fallbackBody: Astronomy.Body.Venus,
  },
  {
    id: 'Earth',
    namePl: 'Ziemia',
    symbol: '⊕',
    naifId: 399,
    category: 'MAJOR_PLANET',
    categoryLabelPl: 'Planeta wewnętrzna',
    radiusKm: 6378.1366,
    overviewRadiusEr: 520,
    colorHex: '#38BDF8',
    orbitColorHex: 0x38bdf8,
    orbitOpacity: 0.78,
    textureStyle: 'clouded',
    primaryTexHex: '#2563eb',
    secondaryTexHex: '#10b981',
    managedExternally: true,
    fallbackBody: Astronomy.Body.Earth,
  },
  {
    id: 'Moon',
    namePl: 'Księżyc',
    symbol: '☾',
    naifId: 301,
    category: 'MOON',
    categoryLabelPl: 'Satelita Ziemi',
    radiusKm: 1737.151,
    overviewRadiusEr: 160,
    colorHex: '#E2E8F0',
    orbitColorHex: 0x38bdf8,
    orbitOpacity: 0.9,
    textureStyle: 'rocky',
    primaryTexHex: '#cbd5e1',
    secondaryTexHex: '#64748b',
    managedExternally: true,
    fallbackBody: Astronomy.Body.Moon,
  },
  {
    id: 'Mars',
    namePl: 'Mars',
    symbol: '♂',
    naifId: 499,
    category: 'MAJOR_PLANET',
    categoryLabelPl: 'Planeta wewnętrzna',
    radiusKm: 3389.5,
    overviewRadiusEr: 410,
    colorHex: '#FB7185',
    orbitColorHex: 0x60a5fa,
    orbitOpacity: 0.58,
    textureStyle: 'mars',
    primaryTexHex: '#c2410c',
    secondaryTexHex: '#7c2d12',
    accentTexHex: '#f8fafc',
    axialTiltDeg: 25.19,
    fallbackBody: Astronomy.Body.Mars,
  },
  {
    id: 'Jupiter',
    namePl: 'Jowisz',
    symbol: '♃',
    naifId: 5,
    category: 'MAJOR_PLANET',
    categoryLabelPl: 'Planeta olbrzymia',
    radiusKm: 69911.0,
    overviewRadiusEr: 1450,
    colorHex: '#FDBA74',
    orbitColorHex: 0x60a5fa,
    orbitOpacity: 0.55,
    textureStyle: 'banded',
    primaryTexHex: '#e7c9a9',
    secondaryTexHex: '#9a5b35',
    accentTexHex: '#c2410c',
    axialTiltDeg: 3.13,
    fallbackBody: Astronomy.Body.Jupiter,
  },
  {
    id: 'Saturn',
    namePl: 'Saturn',
    symbol: '♄',
    naifId: 6,
    category: 'MAJOR_PLANET',
    categoryLabelPl: 'Planeta olbrzymia',
    radiusKm: 58232.0,
    overviewRadiusEr: 1260,
    colorHex: '#FDE68A',
    orbitColorHex: 0x60a5fa,
    orbitOpacity: 0.54,
    textureStyle: 'banded',
    primaryTexHex: '#ebd59b',
    secondaryTexHex: '#b08d55',
    axialTiltDeg: 26.73,
    ringSpec: {
      innerMult: 1.24,
      outerMult: 2.32,
      colorHex: '#e5cfa0',
      opacity: 0.84,
      cassiniGap: true,
    },
    fallbackBody: Astronomy.Body.Saturn,
  },
  {
    id: 'Uranus',
    namePl: 'Uran',
    symbol: '♅',
    naifId: 7,
    category: 'MAJOR_PLANET',
    categoryLabelPl: 'Planeta olbrzymia',
    radiusKm: 25362.0,
    overviewRadiusEr: 960,
    colorHex: '#67E8F9',
    orbitColorHex: 0x60a5fa,
    orbitOpacity: 0.5,
    textureStyle: 'banded',
    primaryTexHex: '#7dd3fc',
    secondaryTexHex: '#22d3ee',
    axialTiltDeg: 97.77,
    ringSpec: {
      innerMult: 1.6,
      outerMult: 1.98,
      colorHex: '#a5f3fc',
      opacity: 0.36,
    },
    fallbackBody: Astronomy.Body.Uranus,
  },
  {
    id: 'Neptune',
    namePl: 'Neptun',
    symbol: '♆',
    naifId: 8,
    category: 'MAJOR_PLANET',
    categoryLabelPl: 'Planeta olbrzymia',
    radiusKm: 24622.0,
    overviewRadiusEr: 940,
    colorHex: '#60A5FA',
    orbitColorHex: 0x3b82f6,
    orbitOpacity: 0.52,
    textureStyle: 'banded',
    primaryTexHex: '#2563eb',
    secondaryTexHex: '#1d4ed8',
    accentTexHex: '#93c5fd',
    axialTiltDeg: 28.32,
    fallbackBody: Astronomy.Body.Neptune,
  },

  // 12 planet karłowatych i dużych obiektów za Neptunem (ciepłe bursztynowe orbity jak w Solar System Scope)
  {
    id: 'Ceres',
    namePl: 'Ceres',
    symbol: '⚳',
    naifId: 2000001,
    category: 'DWARF_TNO',
    categoryLabelPl: 'Planeta karłowata',
    radiusKm: 469.7,
    overviewRadiusEr: 250,
    colorHex: '#FDE68A',
    orbitColorHex: 0xd97706,
    orbitOpacity: 0.46,
    textureStyle: 'rocky',
    primaryTexHex: '#9ca3af',
    secondaryTexHex: '#6b7280',
  },
  {
    id: 'Pluto',
    namePl: 'Pluton',
    symbol: '♇',
    naifId: 999,
    category: 'DWARF_TNO',
    categoryLabelPl: 'Planeta karłowata',
    radiusKm: 1188.3,
    overviewRadiusEr: 540,
    colorHex: '#FDBA74',
    orbitColorHex: 0xea580c,
    orbitOpacity: 0.54,
    textureStyle: 'icy',
    primaryTexHex: '#d6b499',
    secondaryTexHex: '#7c3f23',
    axialTiltDeg: 122.53,
    fallbackBody: Astronomy.Body.Pluto,
  },
  {
    id: 'Haumea',
    namePl: 'Haumea',
    symbol: '🝻',
    naifId: 20136108,
    category: 'DWARF_TNO',
    categoryLabelPl: 'Planeta karłowata',
    radiusKm: 780.0,
    overviewRadiusEr: 490,
    colorHex: '#E2E8F0',
    orbitColorHex: 0xd97706,
    orbitOpacity: 0.48,
    textureStyle: 'icy',
    primaryTexHex: '#e2e8f0',
    secondaryTexHex: '#94a3b8',
  },
  {
    id: 'Makemake',
    namePl: 'Makemake',
    symbol: '🝼',
    naifId: 20136472,
    category: 'DWARF_TNO',
    categoryLabelPl: 'Planeta karłowata',
    radiusKm: 715.0,
    overviewRadiusEr: 490,
    colorHex: '#FDBA74',
    orbitColorHex: 0xd97706,
    orbitOpacity: 0.48,
    textureStyle: 'icy',
    primaryTexHex: '#c26d43',
    secondaryTexHex: '#7c2d12',
  },
  {
    id: 'Eris',
    namePl: 'Eris',
    symbol: '⯰',
    naifId: 20136199,
    category: 'DWARF_TNO',
    categoryLabelPl: 'Planeta karłowata',
    radiusKm: 1163.0,
    overviewRadiusEr: 540,
    colorHex: '#F1F5F9',
    orbitColorHex: 0xea580c,
    orbitOpacity: 0.5,
    textureStyle: 'icy',
    primaryTexHex: '#f1f5f9',
    secondaryTexHex: '#94a3b8',
  },
  {
    id: 'Gonggong',
    namePl: 'Gonggong',
    symbol: '🝽',
    naifId: 20225088,
    category: 'DWARF_TNO',
    categoryLabelPl: 'Planeta karłowata',
    radiusKm: 615.0,
    overviewRadiusEr: 460,
    colorHex: '#FCA5A5',
    orbitColorHex: 0xb45309,
    orbitOpacity: 0.38,
    textureStyle: 'icy',
    primaryTexHex: '#991b1b',
    secondaryTexHex: '#450a0a',
  },
  {
    id: 'Quaoar',
    namePl: 'Quaoar',
    symbol: '🝾',
    naifId: 20050000,
    category: 'DWARF_TNO',
    categoryLabelPl: 'Planeta karłowata',
    radiusKm: 545.0,
    overviewRadiusEr: 440,
    colorHex: '#FCD34D',
    orbitColorHex: 0xb45309,
    orbitOpacity: 0.36,
    textureStyle: 'icy',
    primaryTexHex: '#b45309',
    secondaryTexHex: '#78350f',
  },
  {
    id: 'Sedna',
    namePl: 'Sedna',
    symbol: '⯲',
    naifId: 20090377,
    category: 'DWARF_TNO',
    categoryLabelPl: 'Obiekt daleki (Obłok Oorta)',
    radiusKm: 498.0,
    overviewRadiusEr: 560,
    colorHex: '#F87171',
    orbitColorHex: 0xef4444,
    orbitOpacity: 0.52,
    textureStyle: 'icy',
    primaryTexHex: '#b91c1c',
    secondaryTexHex: '#7f1d1d',
  },
  {
    id: 'Orcus',
    namePl: 'Orkus',
    symbol: '🝿',
    naifId: 20090482,
    category: 'DWARF_TNO',
    categoryLabelPl: 'Planeta karłowata',
    radiusKm: 455.0,
    overviewRadiusEr: 430,
    colorHex: '#CBD5E1',
    orbitColorHex: 0x9a3412,
    orbitOpacity: 0.35,
    textureStyle: 'icy',
    primaryTexHex: '#94a3b8',
    secondaryTexHex: '#475569',
  },
  {
    id: 'Salacia',
    namePl: 'Salacja',
    symbol: 'Sal',
    naifId: 20120347,
    category: 'DWARF_TNO',
    categoryLabelPl: 'Obiekt Pasa Kuipera',
    radiusKm: 423.0,
    overviewRadiusEr: 410,
    colorHex: '#94A3B8',
    orbitColorHex: 0x9a3412,
    orbitOpacity: 0.32,
    textureStyle: 'rocky',
    primaryTexHex: '#64748b',
    secondaryTexHex: '#334155',
  },
  {
    id: 'Varuna',
    namePl: 'Waruna',
    symbol: 'War',
    naifId: 20020000,
    category: 'DWARF_TNO',
    categoryLabelPl: 'Obiekt Pasa Kuipera',
    radiusKm: 334.0,
    overviewRadiusEr: 400,
    colorHex: '#FDE68A',
    orbitColorHex: 0x9a3412,
    orbitOpacity: 0.32,
    textureStyle: 'rocky',
    primaryTexHex: '#a16207',
    secondaryTexHex: '#713f12',
  },
  {
    id: 'Ixion',
    namePl: 'Iksjon',
    symbol: 'Iks',
    naifId: 20028978,
    category: 'DWARF_TNO',
    categoryLabelPl: 'Obiekt Pasa Kuipera',
    radiusKm: 355.0,
    overviewRadiusEr: 400,
    colorHex: '#FDBA74',
    orbitColorHex: 0x9a3412,
    orbitOpacity: 0.32,
    textureStyle: 'rocky',
    primaryTexHex: '#9a3412',
    secondaryTexHex: '#431407',
  },

  // 4 główne planetoidy Pasa Głównego
  {
    id: 'Pallas',
    namePl: 'Pallas',
    symbol: '⚴',
    naifId: 2000002,
    category: 'MAIN_BELT',
    categoryLabelPl: 'Planetoida pasa głównego',
    radiusKm: 256.0,
    overviewRadiusEr: 210,
    colorHex: '#A7F3D0',
    orbitColorHex: 0x10b981,
    orbitOpacity: 0.38,
    textureStyle: 'rocky',
    primaryTexHex: '#9ca3af',
    secondaryTexHex: '#4b5563',
  },
  {
    id: 'Juno',
    namePl: 'Juno',
    symbol: '⚵',
    naifId: 2000003,
    category: 'MAIN_BELT',
    categoryLabelPl: 'Planetoida pasa głównego',
    radiusKm: 123.0,
    overviewRadiusEr: 195,
    colorHex: '#A7F3D0',
    orbitColorHex: 0x10b981,
    orbitOpacity: 0.36,
    textureStyle: 'rocky',
    primaryTexHex: '#a8a29e',
    secondaryTexHex: '#57534e',
  },
  {
    id: 'Vesta',
    namePl: 'Westa',
    symbol: '⚶',
    naifId: 2000004,
    category: 'MAIN_BELT',
    categoryLabelPl: 'Planetoida pasa głównego',
    radiusKm: 262.7,
    overviewRadiusEr: 215,
    colorHex: '#6EE7B7',
    orbitColorHex: 0x10b981,
    orbitOpacity: 0.4,
    textureStyle: 'rocky',
    primaryTexHex: '#d6d3d1',
    secondaryTexHex: '#78716c',
  },
  {
    id: 'Hygiea',
    namePl: 'Hygiea',
    symbol: '⯚',
    naifId: 2000010,
    category: 'MAIN_BELT',
    categoryLabelPl: 'Planetoida pasa głównego',
    radiusKm: 217.0,
    overviewRadiusEr: 205,
    colorHex: '#A7F3D0',
    orbitColorHex: 0x10b981,
    orbitOpacity: 0.36,
    textureStyle: 'rocky',
    primaryTexHex: '#78716c',
    secondaryTexHex: '#44403c',
  },

  // 4 Centaury
  {
    id: 'Chiron',
    namePl: 'Chiron',
    symbol: '⚷',
    naifId: 20002060,
    category: 'CENTAUR',
    categoryLabelPl: 'Centaur',
    radiusKm: 108.0,
    overviewRadiusEr: 320,
    colorHex: '#C4B5FD',
    orbitColorHex: 0xa855f7,
    orbitOpacity: 0.42,
    textureStyle: 'icy',
    primaryTexHex: '#a78bfa',
    secondaryTexHex: '#4c1d95',
  },
  {
    id: 'Pholus',
    namePl: 'Folus',
    symbol: '⯛',
    naifId: 20005145,
    category: 'CENTAUR',
    categoryLabelPl: 'Centaur',
    radiusKm: 95.0,
    overviewRadiusEr: 310,
    colorHex: '#F9A8D4',
    orbitColorHex: 0xa855f7,
    orbitOpacity: 0.38,
    textureStyle: 'icy',
    primaryTexHex: '#be123c',
    secondaryTexHex: '#4c0519',
  },
  {
    id: 'Nessus',
    namePl: 'Nessus',
    symbol: '⯜',
    naifId: 20007066,
    category: 'CENTAUR',
    categoryLabelPl: 'Centaur',
    radiusKm: 30.0,
    overviewRadiusEr: 300,
    colorHex: '#DDD6FE',
    orbitColorHex: 0xa855f7,
    orbitOpacity: 0.36,
    textureStyle: 'rocky',
    primaryTexHex: '#94a3b8',
    secondaryTexHex: '#475569',
  },
  {
    id: 'Chariklo',
    namePl: 'Chariklo',
    symbol: 'Cha',
    naifId: 20010199,
    category: 'CENTAUR',
    categoryLabelPl: 'Centaur z pierścieniami',
    radiusKm: 125.0,
    overviewRadiusEr: 325,
    colorHex: '#E9D5FF',
    orbitColorHex: 0xa855f7,
    orbitOpacity: 0.4,
    textureStyle: 'rocky',
    primaryTexHex: '#a1a1aa',
    secondaryTexHex: '#52525b',
    ringSpec: {
      innerMult: 2.8,
      outerMult: 3.3,
      colorHex: '#e9d5ff',
      opacity: 0.48,
    },
  },

  // Bliska Ziemi planetoida 99942 Apophis (przelot 13 IV 2029 o ~38 tys. km od środka Ziemi)
  {
    id: 'Apophis',
    namePl: '99942 Apophis',
    symbol: 'Apo',
    naifId: 20099942,
    category: 'NEA',
    categoryLabelPl: 'Planetoida bliska Ziemi',
    radiusKm: 0.185,
    overviewRadiusEr: 150,
    colorHex: '#F43F5E',
    orbitColorHex: 0xf43f5e,
    orbitOpacity: 0.56,
    textureStyle: 'rocky',
    primaryTexHex: '#a8a29e',
    secondaryTexHex: '#57534e',
  },
];

export interface SolarBodyGroupVisibility {
  showMajorPlanets: boolean;
  showDwarfPlanets: boolean;
  showMainBeltObjects: boolean;
  showCentaursAndNea: boolean;
  showAsteroidBelts: boolean;
  showEclipticGrid: boolean;
  useOverviewScale: boolean;
}

export const DEFAULT_SOLAR_GROUP_VISIBILITY: SolarBodyGroupVisibility = {
  showMajorPlanets: true,
  showDwarfPlanets: true,
  showMainBeltObjects: false,
  showCentaursAndNea: false,
  showAsteroidBelts: true,
  showEclipticGrid: true,
  useOverviewScale: true,
};

export interface EvaluatedSolarBodyState {
  spec: SolarSystemBodySpec;
  available: boolean;
  helioPosKm: THREE.Vector3;
  helioPosEr: THREE.Vector3;
  worldPosEr: THREE.Vector3;
  sunDistKm: number;
  sunDistAu: number;
  earthDistKm: number;
  earthDistAu: number;
  geoEclLonDeg: number;
  isRetrograde: boolean;
  orbit: OsculatingOrbitElements | null;
}

function createSeededRng(seedStart: number): () => number {
  let s = seedStart >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createProceduralBodyTexture(spec: SolarSystemBodySpec): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rng = createSeededRng(spec.naifId * 2654435761);

  ctx.fillStyle = spec.primaryTexHex;
  ctx.fillRect(0, 0, 512, 256);

  if (spec.textureStyle === 'banded') {
    const bandCount = 18;
    for (let b = 0; b < bandCount; b++) {
      const y = (b / bandCount) * 256;
      const h = (256 / bandCount) * (0.6 + rng() * 0.8);
      const grad = ctx.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(
        0.5,
        b % 3 === 0 && spec.accentTexHex ? spec.accentTexHex : spec.secondaryTexHex
      );
      grad.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.25 + rng() * 0.35;
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, 512, h);
    }
    if (spec.id === 'Jupiter' && spec.accentTexHex) {
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = spec.accentTexHex;
      ctx.beginPath();
      ctx.ellipse(310, 158, 26, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
  } else if (spec.textureStyle === 'mars') {
    for (let i = 0; i < 55; i++) {
      const x = rng() * 512;
      const y = 30 + rng() * 196;
      const r = 10 + rng() * 44;
      const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
      g.addColorStop(0, spec.secondaryTexHex);
      g.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.38;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = spec.accentTexHex || '#f8fafc';
    ctx.fillRect(0, 0, 512, 13);
    ctx.fillRect(0, 243, 512, 13);
    ctx.globalAlpha = 1.0;
  } else if (spec.textureStyle === 'clouded') {
    for (let i = 0; i < 32; i++) {
      const y = rng() * 256;
      const h = 8 + rng() * 22;
      ctx.globalAlpha = 0.18 + rng() * 0.2;
      ctx.fillStyle = spec.secondaryTexHex;
      ctx.fillRect(0, y, 512, h);
    }
    ctx.globalAlpha = 1.0;
  } else {
    const craters = spec.textureStyle === 'icy' ? 42 : 80;
    for (let i = 0; i < craters; i++) {
      const x = rng() * 512;
      const y = rng() * 256;
      const r = 2 + rng() * 22;
      const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
      g.addColorStop(0, spec.secondaryTexHex);
      g.addColorStop(0.8, spec.primaryTexHex);
      g.addColorStop(1, 'transparent');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (spec.id === 'Pluto') {
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(260, 135, 42, 32, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlanetaryRingTexture(
  baseHex: string,
  cassiniGap: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 4;
  const ctx = canvas.getContext('2d')!;
  for (let x = 0; x < 256; x++) {
    const u = x / 255;
    let alpha = Math.sin(u * Math.PI);
    if (cassiniGap) {
      if (u > 0.56 && u < 0.65) alpha *= 0.08;
      else if (u < 0.18) alpha *= 0.35;
      else alpha *= 0.78 + 0.22 * Math.sin(u * 42.0);
    } else {
      alpha *= 0.55 + 0.45 * Math.sin(u * 18.0);
    }
    ctx.fillStyle = baseHex;
    ctx.globalAlpha = Math.max(0.0, Math.min(1.0, alpha));
    ctx.fillRect(x, 0, 1, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildConcentratedOrbitAngles(count: number): Float64Array {
  const angles = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const u = i / count;
    const s = u <= 0.5 ? u : u - 1.0;
    const warped = 0.2 * s + 0.8 * (4.0 * s * s * s);
    const ang = (warped < 0 ? warped + 1.0 : warped) * Math.PI * 2.0;
    angles[i] = i === 0 ? 0.0 : ang;
  }
  return angles;
}

function updateOsculatingOrbitLine(
  geo: THREE.BufferGeometry,
  orb: OsculatingOrbitElements,
  angles: Float64Array
): void {
  const attr = geo.getAttribute('position') as THREE.BufferAttribute;
  const arr = attr.array as Float32Array;
  const u0 = orb.currentDirEq;
  const perp = new THREE.Vector3().crossVectors(orb.orbitNormalEq, u0);
  if (perp.lengthSq() < 1e-12) perp.set(0, 0, 1);
  else perp.normalize();

  const px = orb.periapsisDirEq.x;
  const py = orb.periapsisDirEq.y;
  const pz = orb.periapsisDirEq.z;
  const pKm = orb.semiLatusKm;
  const ecc = Math.min(0.992, orb.eccentricity);
  const invRe = 1.0 / EARTH_RADIUS_KM;

  for (let i = 0; i < angles.length; i++) {
    const th = angles[i];
    const c = Math.cos(th);
    const s = Math.sin(th);
    const dx = u0.x * c + perp.x * s;
    const dy = u0.y * c + perp.y * s;
    const dz = u0.z * c + perp.z * s;
    const cosNu = Math.max(-1.0, Math.min(1.0, dx * px + dy * py + dz * pz));
    const rKm = pKm / Math.max(0.004, 1.0 + ecc * cosNu);
    arr[i * 3] = dx * rKm * invRe;
    arr[i * 3 + 1] = dy * rKm * invRe;
    arr[i * 3 + 2] = dz * rKm * invRe;
  }
  attr.needsUpdate = true;
  geo.computeBoundingSphere();
}

export function isBodyCategoryVisible(
  cat: SolarBodyCategoryId,
  cfg: SolarBodyGroupVisibility,
  focusedBodyId: string | null,
  bodyId: string
): boolean {
  if (focusedBodyId === bodyId) return true;
  if (cat === 'STAR' || cat === 'MOON') return true;
  if (cat === 'MAJOR_PLANET') return cfg.showMajorPlanets;
  if (cat === 'DWARF_TNO') return cfg.showDwarfPlanets;
  if (cat === 'MAIN_BELT') return cfg.showMainBeltObjects;
  if (cat === 'CENTAUR' || cat === 'NEA') return cfg.showCentaursAndNea;
  return true;
}

interface AsteroidParticleOrb {
  aAu: number;
  ecc: number;
  incRad: number;
  omegaRad: number;
  argPeriRad: number;
  m0Rad: number;
  meanMotionRadPerDay: number;
  sizeEr: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  squashY: number;
}

export interface SolarSystem31Rig {
  rootGroup: THREE.Group;
  updateAtSnapshot: (params: {
    jdTT: number;
    earthHelioKm: THREE.Vector3;
    vEarthHelioKmPerSec: THREE.Vector3;
    moonGeoEqKm: THREE.Vector3;
    eclipticNormalEq: THREE.Vector3;
    showOrbitsGlobal: boolean;
    isSolarSystemCamera: boolean;
    focusedBodyId: string | null;
    groupVis: SolarBodyGroupVisibility;
  }) => EvaluatedSolarBodyState[];
  getLatestStates: () => EvaluatedSolarBodyState[];
  dispose: () => void;
}

/**
 * Tworzy kompletny zestaw obiektów 3D dla wszystkich 31 ciał z bazy binarnej,
 * siatki płaszczyzny ekliptyki oraz obu przestrzennych pasów planetoid.
 */
export function createSolarSystem31Rig(isSoftwareGl: boolean): SolarSystem31Rig {
  const rootGroup = new THREE.Group();
  const AU_ER = AU_KM / EARTH_RADIUS_KM;

  // Światło słoneczne ze środka Układu Słonecznego (działa wyłącznie na materiały Lambert/Standard planet i głazów)
  const sunPointLight = new THREE.PointLight(0xfff6e5, 2.75, 0, 0);
  sunPointLight.position.set(0, 0, 0);
  const ambientSpaceLight = new THREE.AmbientLight(0x64748b, 0.78);
  rootGroup.add(sunPointLight, ambientSpaceLight);

  // 1. Siatka płaszczyzny ekliptyki w stylu Solar System Scope
  const eclipticGridGroup = new THREE.Group();
  rootGroup.add(eclipticGridGroup);

  const gridExtentAu = 52;
  const gridStepAu = 2;
  const gridPositions: number[] = [];
  const gridColors: number[] = [];
  const baseGridCol = new THREE.Color(0x1e3a5f);
  const maxGridR = gridExtentAu * AU_ER;

  const pushFadedSegment = (x0: number, z0: number, x1: number, z1: number, boost = 1.0) => {
    const segSub = 24;
    for (let s = 0; s < segSub; s++) {
      const t0 = s / segSub;
      const t1 = (s + 1) / segSub;
      const ax = x0 + (x1 - x0) * t0;
      const az = z0 + (z1 - z0) * t0;
      const bx = x0 + (x1 - x0) * t1;
      const bz = z0 + (z1 - z0) * t1;
      const f0 = Math.max(0.0, 1.0 - Math.hypot(ax, az) / maxGridR);
      const f1 = Math.max(0.0, 1.0 - Math.hypot(bx, bz) / maxGridR);
      if (f0 <= 0.01 && f1 <= 0.01) continue;
      const w0 = Math.pow(f0, 1.45) * 0.42 * boost;
      const w1 = Math.pow(f1, 1.45) * 0.42 * boost;
      gridPositions.push(ax, 0, az, bx, 0, bz);
      gridColors.push(
        baseGridCol.r * w0,
        baseGridCol.g * w0,
        baseGridCol.b * w0,
        baseGridCol.r * w1,
        baseGridCol.g * w1,
        baseGridCol.b * w1
      );
    }
  };

  for (let g = -gridExtentAu; g <= gridExtentAu; g += gridStepAu) {
    const coord = g * AU_ER;
    const isMajor = g % 10 === 0;
    pushFadedSegment(-maxGridR, coord, maxGridR, coord, isMajor ? 1.65 : 0.9);
    pushFadedSegment(coord, -maxGridR, coord, maxGridR, isMajor ? 1.65 : 0.9);
  }

  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPositions, 3));
  gridGeo.setAttribute('color', new THREE.Float32BufferAttribute(gridColors, 3));
  const gridLines = new THREE.LineSegments(
    gridGeo,
    new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  gridLines.frustumCulled = false;
  eclipticGridGroup.add(gridLines);

  // Koncentryczne okręgi odległości w jednostkach astronomicznych (1, 5, 10, 20, 30, 40, 50 j.a.)
  for (const auRing of [1, 5, 10, 20, 30, 40, 50]) {
    const rEr = auRing * AU_ER;
    const pts: THREE.Vector3[] = [];
    const segs = 128;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * rEr, 0, Math.sin(a) * rEr));
    }
    const ringLine = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({
        color: auRing <= 5 ? 0x0ea5e9 : 0x334155,
        transparent: true,
        opacity: auRing === 1 || auRing === 10 || auRing === 30 ? 0.3 : 0.16,
        depthWrite: false,
      })
    );
    ringLine.frustumCulled = false;
    eclipticGridGroup.add(ringLine);
  }

  // Poglądowa kula Ziemi widoczna wyłącznie z dużego dystansu w trybie Układu Słonecznego (Skala poglądowa)
  const earthOverviewTex = createProceduralBodyTexture(
    SOLAR_SYSTEM_31_CATALOG.find((b) => b.id === 'Earth')!
  );
  const earthOverviewMesh = new THREE.Mesh(
    new THREE.SphereGeometry(520, 28, 20),
    new THREE.MeshLambertMaterial({ map: earthOverviewTex })
  );
  earthOverviewMesh.visible = false;
  rootGroup.add(earthOverviewMesh);

  // 2. Dwa trójwymiarowe pasy planetoid: Pas Główny (2,1–3,25 j.a.) oraz Pas Kuipera (30,5–49 j.a.)
  const asteroidBeltsGroup = new THREE.Group();
  rootGroup.add(asteroidBeltsGroup);

  const mainBeltCount = isSoftwareGl ? 650 : 1500;
  const kuiperBeltCount = isSoftwareGl ? 900 : 2100;
  const rngBelts = createSeededRng(20261221);

  const buildBeltSpecs = (
    count: number,
    aMin: number,
    aMax: number,
    maxEcc: number,
    maxIncDeg: number,
    baseSizeEr: number,
    avoidKirkwood: boolean
  ): AsteroidParticleOrb[] => {
    const arr: AsteroidParticleOrb[] = [];
    while (arr.length < count) {
      const aAu = aMin + Math.pow(rngBelts(), 0.92) * (aMax - aMin);
      if (avoidKirkwood) {
        if (Math.abs(aAu - 2.5) < 0.045 || Math.abs(aAu - 2.82) < 0.035 || Math.abs(aAu - 2.95) < 0.04) {
          if (rngBelts() < 0.82) continue;
        }
      }
      const ecc = rngBelts() * maxEcc;
      const incRad = ((rngBelts() - 0.5) * 2.0 * maxIncDeg * Math.PI) / 180.0;
      const omegaRad = rngBelts() * Math.PI * 2.0;
      const argPeriRad = rngBelts() * Math.PI * 2.0;
      const m0Rad = rngBelts() * Math.PI * 2.0;
      const meanMotionRadPerDay = (2.0 * Math.PI) / (365.25636 * Math.pow(aAu, 1.5));
      const sizeEr = baseSizeEr * (0.42 + Math.pow(rngBelts(), 2.2) * 1.65);
      arr.push({
        aAu,
        ecc,
        incRad,
        omegaRad,
        argPeriRad,
        m0Rad,
        meanMotionRadPerDay,
        sizeEr,
        rotX: rngBelts() * Math.PI * 2,
        rotY: rngBelts() * Math.PI * 2,
        rotZ: rngBelts() * Math.PI * 2,
        squashY: 0.58 + rngBelts() * 0.45,
      });
    }
    return arr;
  };

  const mainBeltSpecs = buildBeltSpecs(mainBeltCount, 2.08, 3.26, 0.16, 13.5, 115, true);
  const kuiperBeltSpecs = buildBeltSpecs(kuiperBeltCount, 30.4, 49.2, 0.17, 17.5, 420, false);

  const rockGeo = new THREE.IcosahedronGeometry(1.0, 0);
  const mainBeltMat = new THREE.MeshLambertMaterial({ color: 0xa8a29e });
  const kuiperBeltMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });

  const mainBeltInstanced = new THREE.InstancedMesh(rockGeo, mainBeltMat, mainBeltCount);
  const kuiperBeltInstanced = new THREE.InstancedMesh(rockGeo, kuiperBeltMat, kuiperBeltCount);
  mainBeltInstanced.frustumCulled = false;
  kuiperBeltInstanced.frustumCulled = false;

  // Subtelna mgiełka pyłowa w obu pasach dla głębi z daleka (jak w Solar System Scope)
  const dustCount = isSoftwareGl ? 1800 : 4200;
  const dustSpecs = [
    ...buildBeltSpecs(Math.floor(dustCount * 0.42), 2.06, 3.28, 0.15, 11.0, 1, true),
    ...buildBeltSpecs(Math.ceil(dustCount * 0.58), 30.2, 50.5, 0.18, 16.0, 1, false),
  ];
  const dustPosArr = new Float32Array(dustSpecs.length * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPosArr, 3));
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 1.35,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  dustPoints.frustumCulled = false;

  asteroidBeltsGroup.add(mainBeltInstanced, kuiperBeltInstanced, dustPoints);

  const dummyMatrix = new THREE.Matrix4();
  const dummyPos = new THREE.Vector3();
  const dummyQuat = new THREE.Quaternion();
  const dummyEuler = new THREE.Euler();
  const dummyScale = new THREE.Vector3();

  const evalAsteroidLocalEclEr = (orb: AsteroidParticleOrb, daysFromJ2000: number, out: THREE.Vector3) => {
    const M = orb.m0Rad + orb.meanMotionRadPerDay * daysFromJ2000;
    const E = M + orb.ecc * Math.sin(M) + 0.5 * orb.ecc * orb.ecc * Math.sin(2.0 * M);
    const cosE = Math.cos(E);
    const sinE = Math.sin(E);
    const rAu = orb.aAu * (1.0 - orb.ecc * cosE);
    const nu = Math.atan2(Math.sqrt(1.0 - orb.ecc * orb.ecc) * sinE, cosE - orb.ecc);
    const u = orb.argPeriRad + nu;
    const cu = Math.cos(u);
    const su = Math.sin(u);
    const cO = Math.cos(orb.omegaRad);
    const sO = Math.sin(orb.omegaRad);
    const cI = Math.cos(orb.incRad);
    const sI = Math.sin(orb.incRad);

    const xEcl = rAu * AU_ER * (cO * cu - sO * su * cI);
    const zEcl = -rAu * AU_ER * (sO * cu + cO * su * cI);
    const yEcl = rAu * AU_ER * (su * sI);
    out.set(xEcl, yEcl, zEcl);
  };

  let lastBeltsDayBucket = Number.NaN;
  let lastBeltsOverviewFlag = true;

  const updateBeltsAtJd = (daysFromJ2000: number, overviewScale: boolean) => {
    const bucket = Math.round(daysFromJ2000 * 4);
    if (bucket === lastBeltsDayBucket && overviewScale === lastBeltsOverviewFlag) return;
    lastBeltsDayBucket = bucket;
    lastBeltsOverviewFlag = overviewScale;
    const sizeFactor = overviewScale ? 1.0 : 0.08;

    const fillInstanced = (mesh: THREE.InstancedMesh, list: AsteroidParticleOrb[]) => {
      for (let i = 0; i < list.length; i++) {
        const o = list[i];
        evalAsteroidLocalEclEr(o, daysFromJ2000, dummyPos);
        dummyEuler.set(o.rotX, o.rotY + daysFromJ2000 * 0.05, o.rotZ);
        dummyQuat.setFromEuler(dummyEuler);
        const s = o.sizeEr * sizeFactor;
        dummyScale.set(s, s * o.squashY, s * 0.84);
        dummyMatrix.compose(dummyPos, dummyQuat, dummyScale);
        mesh.setMatrixAt(i, dummyMatrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    fillInstanced(mainBeltInstanced, mainBeltSpecs);
    fillInstanced(kuiperBeltInstanced, kuiperBeltSpecs);

    const dustAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < dustSpecs.length; i++) {
      evalAsteroidLocalEclEr(dustSpecs[i], daysFromJ2000, dummyPos);
      dustPosArr[i * 3] = dummyPos.x;
      dustPosArr[i * 3 + 1] = dummyPos.y;
      dustPosArr[i * 3 + 2] = dummyPos.z;
    }
    dustAttr.needsUpdate = true;
  };

  // 3. Bryły i orbity 28 pozostałych obiektów (wszystkie poza Słońcem, Ziemią i Księżycem)
  const ORBIT_STEPS = isSoftwareGl ? 512 : 900;
  const orbitAngles = buildConcentratedOrbitAngles(ORBIT_STEPS);

  interface ManagedBodyNodes {
    spec: SolarSystemBodySpec;
    bodyGroup: THREE.Group;
    sphereMesh: THREE.Mesh;
    ringMesh: THREE.Mesh | null;
    orbitGeo: THREE.BufferGeometry;
    orbitLine: THREE.LineLoop;
    texture: THREE.CanvasTexture;
    ringTexture: THREE.CanvasTexture | null;
  }

  const managedNodes = new Map<string, ManagedBodyNodes>();
  const sharedSphereGeo = new THREE.SphereGeometry(1.0, isSoftwareGl ? 24 : 40, isSoftwareGl ? 16 : 28);

  for (const spec of SOLAR_SYSTEM_31_CATALOG) {
    if (spec.managedExternally) continue;

    const tex = createProceduralBodyTexture(spec);
    const mat = new THREE.MeshLambertMaterial({ map: tex });
    const sphereMesh = new THREE.Mesh(sharedSphereGeo, mat);
    if (spec.id === 'Haumea') {
      sphereMesh.scale.set(1.32, 0.76, 0.98);
    }

    const bodyGroup = new THREE.Group();
    if (spec.axialTiltDeg !== undefined) {
      bodyGroup.rotation.z = (spec.axialTiltDeg * Math.PI) / 180.0;
    }
    bodyGroup.add(sphereMesh);

    let ringMesh: THREE.Mesh | null = null;
    let ringTexture: THREE.CanvasTexture | null = null;
    if (spec.ringSpec) {
      const rGeo = new THREE.RingGeometry(spec.ringSpec.innerMult, spec.ringSpec.outerMult, 72);
      // Poprawne współrzędne UV promieniowe od wewnętrznej do zewnętrznej krawędzi pierścienia
      const posAttr = rGeo.getAttribute('position') as THREE.BufferAttribute;
      const uvAttr = rGeo.getAttribute('uv') as THREE.BufferAttribute;
      const rIn = spec.ringSpec.innerMult;
      const rSpan = Math.max(1e-5, spec.ringSpec.outerMult - rIn);
      for (let k = 0; k < posAttr.count; k++) {
        const rr = Math.hypot(posAttr.getX(k), posAttr.getY(k));
        uvAttr.setXY(k, (rr - rIn) / rSpan, 0.5);
      }
      rGeo.rotateX(-Math.PI / 2);
      ringTexture = createPlanetaryRingTexture(
        spec.ringSpec.colorHex,
        Boolean(spec.ringSpec.cassiniGap)
      );
      const rMat = new THREE.MeshLambertMaterial({
        map: ringTexture,
        transparent: true,
        opacity: spec.ringSpec.opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      ringMesh = new THREE.Mesh(rGeo, rMat);
      bodyGroup.add(ringMesh);
    }

    const orbitGeo = new THREE.BufferGeometry();
    orbitGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(ORBIT_STEPS * 3), 3)
    );
    const orbitLine = new THREE.LineLoop(
      orbitGeo,
      new THREE.LineBasicMaterial({
        color: spec.orbitColorHex,
        transparent: true,
        opacity: spec.orbitOpacity,
        depthWrite: false,
      })
    );
    orbitLine.frustumCulled = false;

    rootGroup.add(bodyGroup, orbitLine);
    managedNodes.set(spec.id, {
      spec,
      bodyGroup,
      sphereMesh,
      ringMesh,
      orbitGeo,
      orbitLine,
      texture: tex,
      ringTexture,
    });
  }

  let latestStates: EvaluatedSolarBodyState[] = [];
  let lastEvalJdTT = Number.NaN;
  let lastKernelSig = '';
  const cachedOrbitsById = new Map<
    string,
    {
      helioPosKm: THREE.Vector3;
      helioVelKmS: THREE.Vector3;
      orbit: OsculatingOrbitElements | null;
      available: boolean;
    }
  >();

  const updateAtSnapshot: SolarSystem31Rig['updateAtSnapshot'] = ({
    jdTT,
    earthHelioKm,
    vEarthHelioKmPerSec,
    moonGeoEqKm,
    eclipticNormalEq,
    showOrbitsGlobal,
    isSolarSystemCamera,
    focusedBodyId,
    groupVis,
  }) => {
    const ttDays = jdTT - 2451545.0;
    const gRad = ((357.52772 + 0.9856002831 * ttDays) * Math.PI) / 180.0;
    const tdbMinusTtSec = 0.001657 * Math.sin(gRad) + 0.000022 * Math.sin(2.0 * gRad);
    const etSec = ttDays * 86400.0 + tdbMinusTtSec;

    // Ustawienie płaszczyzny ekliptyki dla siatki oraz obu pasów planetoid
    const eclX = new THREE.Vector3(1, 0, 0);
    const eclY = new THREE.Vector3().crossVectors(eclipticNormalEq, eclX);
    if (eclY.lengthSq() < 1e-10) eclY.set(0, 0, -1);
    else eclY.normalize();
    const eclZ = new THREE.Vector3().crossVectors(eclX, eclipticNormalEq);
    if (eclZ.lengthSq() < 1e-10) eclZ.set(0, 0, 1);
    else eclZ.normalize();

    const evalGeoLonAndRetro = (
      geoPosKm: THREE.Vector3,
      geoVelKmS: THREE.Vector3 | null,
      canRetro: boolean
    ): { geoEclLonDeg: number; isRetrograde: boolean } => {
      if (geoPosKm.lengthSq() < 1e-12) {
        return { geoEclLonDeg: 0, isRetrograde: false };
      }
      const x = geoPosKm.dot(eclX);
      const y = geoPosKm.dot(eclY);
      const geoEclLonDeg = (((Math.atan2(y, x) * 180.0) / Math.PI) % 360.0 + 360.0) % 360.0;
      if (!canRetro || !geoVelKmS) {
        return { geoEclLonDeg, isRetrograde: false };
      }
      const vx = geoVelKmS.dot(eclX);
      const vy = geoVelKmS.dot(eclY);
      return {
        geoEclLonDeg,
        isRetrograde: x * vy - y * vx < 0,
      };
    };
    const eclBasis = new THREE.Matrix4().makeBasis(eclX, eclipticNormalEq, eclZ);
    eclipticGridGroup.quaternion.setFromRotationMatrix(eclBasis);
    asteroidBeltsGroup.quaternion.copy(eclipticGridGroup.quaternion);

    eclipticGridGroup.visible = isSolarSystemCamera && groupVis.showEclipticGrid;
    asteroidBeltsGroup.visible = isSolarSystemCamera && groupVis.showAsteroidBelts;
    if (asteroidBeltsGroup.visible) {
      updateBeltsAtJd(ttDays, groupVis.useOverviewScale && !focusedBodyId);
    }

    const kernelSig = `${isDe440KernelReady() ? 1 : 0}_${isSmallBodiesKernelReady() ? 1 : 0}`;
    const needReeval = Math.abs(jdTT - lastEvalJdTT) > 1e-9 || kernelSig !== lastKernelSig;

    if (needReeval) {
      lastEvalJdTT = jdTT;
      lastKernelSig = kernelSig;

      const astroTimeTT = Astronomy.AstroTime.FromTerrestrialTime(ttDays);
      const eqdRot = Astronomy.Rotation_EQJ_EQD(astroTimeTT);
      const useDe = isDe440KernelReady() && isEtWithinDe440Coverage(etSec);
      const sunSsb = useDe ? evaluateBarycentricStateAtEtSec(10, etSec) : null;

      for (const spec of SOLAR_SYSTEM_31_CATALOG) {
        if (spec.managedExternally) continue;
        const node = managedNodes.get(spec.id)!;

        let helioPosKm: THREE.Vector3 | null = null;
        let helioVelKmS: THREE.Vector3 | null = null;

        if (useDe && sunSsb) {
          const bodySsb = evaluateBarycentricStateAtEtSec(spec.naifId, etSec);
          if (bodySsb) {
            helioPosKm = eqKmTupleToThreeScene(
              eqdRot,
              [
                bodySsb.pos[0] - sunSsb.pos[0],
                bodySsb.pos[1] - sunSsb.pos[1],
                bodySsb.pos[2] - sunSsb.pos[2],
              ],
              astroTimeTT
            );
            helioVelKmS = eqKmTupleToThreeScene(
              eqdRot,
              [
                bodySsb.vel[0] - sunSsb.vel[0],
                bodySsb.vel[1] - sunSsb.vel[1],
                bodySsb.vel[2] - sunSsb.vel[2],
              ],
              astroTimeTT
            );
          }
        }

        if (!helioPosKm && spec.fallbackBody !== undefined) {
          const hv0 = Astronomy.RotateVector(
            eqdRot,
            Astronomy.HelioVector(spec.fallbackBody, astroTimeTT)
          );
          helioPosKm = astroVecToThreeScene(hv0);
          const dtDays = 60.0 / 86400.0;
          const tM = Astronomy.AstroTime.FromTerrestrialTime(ttDays - dtDays);
          const tP = Astronomy.AstroTime.FromTerrestrialTime(ttDays + dtDays);
          const pM = astroVecToThreeScene(
            Astronomy.RotateVector(eqdRot, Astronomy.HelioVector(spec.fallbackBody, tM))
          );
          const pP = astroVecToThreeScene(
            Astronomy.RotateVector(eqdRot, Astronomy.HelioVector(spec.fallbackBody, tP))
          );
          helioVelKmS = pP.sub(pM).divideScalar(120.0);
        }

        if (helioPosKm && helioVelKmS) {
          const orbit = computeOsculatingOrbitFromState(helioPosKm, helioVelKmS, GM_SUN_KM3_S2);
          updateOsculatingOrbitLine(node.orbitGeo, orbit, orbitAngles);
          cachedOrbitsById.set(spec.id, { helioPosKm, helioVelKmS, orbit, available: true });
        } else {
          cachedOrbitsById.set(spec.id, {
            helioPosKm: new THREE.Vector3(),
            helioVelKmS: new THREE.Vector3(),
            orbit: null,
            available: false,
          });
        }
      }
    }

    const earthHelioEr = earthHelioKm.clone().divideScalar(EARTH_RADIUS_KM);
    const moonWorldKm = earthHelioKm.clone().add(moonGeoEqKm);
    const showOverviewEarth =
      isSolarSystemCamera && groupVis.useOverviewScale && focusedBodyId !== 'Earth' && focusedBodyId !== 'Moon';
    earthOverviewMesh.visible = showOverviewEarth;
    if (showOverviewEarth) {
      earthOverviewMesh.position.copy(earthHelioEr);
    }

    const outStates: EvaluatedSolarBodyState[] = [];

    for (const spec of SOLAR_SYSTEM_31_CATALOG) {
      if (spec.id === 'Sun') {
        const sunGeo = evalGeoLonAndRetro(earthHelioKm.clone().negate(), null, false);
        outStates.push({
          spec,
          available: true,
          helioPosKm: new THREE.Vector3(0, 0, 0),
          helioPosEr: new THREE.Vector3(0, 0, 0),
          worldPosEr: new THREE.Vector3(0, 0, 0),
          sunDistKm: 0,
          sunDistAu: 0,
          earthDistKm: earthHelioKm.length(),
          earthDistAu: earthHelioKm.length() / AU_KM,
          geoEclLonDeg: sunGeo.geoEclLonDeg,
          isRetrograde: false,
          orbit: null,
        });
        continue;
      }
      if (spec.id === 'Earth') {
        const earthHelioLon = evalGeoLonAndRetro(earthHelioKm, null, false);
        outStates.push({
          spec,
          available: true,
          helioPosKm: earthHelioKm.clone(),
          helioPosEr: earthHelioEr.clone(),
          worldPosEr: earthHelioEr.clone(),
          sunDistKm: earthHelioKm.length(),
          sunDistAu: earthHelioKm.length() / AU_KM,
          earthDistKm: 0,
          earthDistAu: 0,
          geoEclLonDeg: earthHelioLon.geoEclLonDeg,
          isRetrograde: false,
          orbit: null,
        });
        continue;
      }
      if (spec.id === 'Moon') {
        const moonWorldEr = moonWorldKm.clone().divideScalar(EARTH_RADIUS_KM);
        const moonGeo = evalGeoLonAndRetro(moonGeoEqKm, null, false);
        outStates.push({
          spec,
          available: true,
          helioPosKm: moonWorldKm,
          helioPosEr: moonWorldEr,
          worldPosEr: moonWorldEr,
          sunDistKm: moonWorldKm.length(),
          sunDistAu: moonWorldKm.length() / AU_KM,
          earthDistKm: moonGeoEqKm.length(),
          earthDistAu: moonGeoEqKm.length() / AU_KM,
          geoEclLonDeg: moonGeo.geoEclLonDeg,
          isRetrograde: false,
          orbit: null,
        });
        continue;
      }

      const node = managedNodes.get(spec.id)!;
      const cached = cachedOrbitsById.get(spec.id);
      if (!cached || !cached.available) {
        node.bodyGroup.visible = false;
        node.orbitLine.visible = false;
        outStates.push({
          spec,
          available: false,
          helioPosKm: new THREE.Vector3(),
          helioPosEr: new THREE.Vector3(),
          worldPosEr: new THREE.Vector3(),
          sunDistKm: 0,
          sunDistAu: 0,
          earthDistKm: 0,
          earthDistAu: 0,
          geoEclLonDeg: 0,
          isRetrograde: false,
          orbit: null,
        });
        continue;
      }

      const helioPosEr = cached.helioPosKm.clone().divideScalar(EARTH_RADIUS_KM);
      const earthDistKm = cached.helioPosKm.distanceTo(earthHelioKm);
      const sunDistKm = cached.helioPosKm.length();
      const geoPosKm = cached.helioPosKm.clone().sub(earthHelioKm);
      const geoVelKmS = cached.helioVelKmS.clone().sub(vEarthHelioKmPerSec);
      const { geoEclLonDeg, isRetrograde } = evalGeoLonAndRetro(geoPosKm, geoVelKmS, true);

      const catVis = isBodyCategoryVisible(spec.category, groupVis, focusedBodyId, spec.id);
      // Apophis w trakcie bliskiego przelotu (< 2 mln km od Ziemi) pokazujemy także na kamerach Ziemia–Księżyc!
      const isCloseEarthFlyby = spec.id === 'Apophis' && earthDistKm < 2_500_000;
      const visibleNow = catVis && (isSolarSystemCamera || focusedBodyId === spec.id || isCloseEarthFlyby);

      node.bodyGroup.visible = visibleNow;
      node.orbitLine.visible = visibleNow && showOrbitsGlobal && Boolean(cached.orbit);

      if (visibleNow) {
        node.bodyGroup.position.copy(helioPosEr);
        const trueRadiusEr = Math.max(0.0002, spec.radiusKm / EARTH_RADIUS_KM);
        const useTrueScale =
          !isSolarSystemCamera || !groupVis.useOverviewScale || focusedBodyId === spec.id;
        node.bodyGroup.scale.setScalar(useTrueScale ? trueRadiusEr : spec.overviewRadiusEr);
      }

      outStates.push({
        spec,
        available: true,
        helioPosKm: cached.helioPosKm,
        helioPosEr,
        worldPosEr: helioPosEr,
        sunDistKm,
        sunDistAu: sunDistKm / AU_KM,
        earthDistKm,
        earthDistAu: earthDistKm / AU_KM,
        geoEclLonDeg,
        isRetrograde,
        orbit: cached.orbit,
      });
    }

    latestStates = outStates;
    return outStates;
  };

  const dispose = () => {
    gridGeo.dispose();
    (gridLines.material as THREE.Material).dispose();
    for (const child of eclipticGridGroup.children) {
      if ((child as THREE.Line).geometry) (child as THREE.Line).geometry.dispose();
      if ((child as THREE.Line).material) ((child as THREE.Line).material as THREE.Material).dispose();
    }
    earthOverviewTex.dispose();
    earthOverviewMesh.geometry.dispose();
    (earthOverviewMesh.material as THREE.Material).dispose();
    rockGeo.dispose();
    mainBeltMat.dispose();
    kuiperBeltMat.dispose();
    mainBeltInstanced.dispose();
    kuiperBeltInstanced.dispose();
    dustGeo.dispose();
    (dustPoints.material as THREE.Material).dispose();
    sharedSphereGeo.dispose();
    managedNodes.forEach((n) => {
      n.orbitGeo.dispose();
      (n.orbitLine.material as THREE.Material).dispose();
      (n.sphereMesh.material as THREE.Material).dispose();
      n.texture.dispose();
      if (n.ringMesh) {
        n.ringMesh.geometry.dispose();
        (n.ringMesh.material as THREE.Material).dispose();
      }
      if (n.ringTexture) n.ringTexture.dispose();
    });
    managedNodes.clear();
  };

  return {
    rootGroup,
    updateAtSnapshot,
    getLatestStates: () => latestStates,
    dispose,
  };
}
