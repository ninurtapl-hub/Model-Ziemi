export interface ZodiacSign {
  id: string;
  name: string;
  short: string;
  symbol: string;
  element: 'fire' | 'earth' | 'air' | 'water';
  modality: 'cardinal' | 'fixed' | 'mutable';
  ruler: string;
  color: string;
  elementColor: string;
}

export interface PlanetDef {
  id: string;
  name: string;
  symbol: string;
  color: string;
  category: 'luminary' | 'personal' | 'social' | 'transpersonal' | 'point' | 'axis';
  defaultOffset: number;
}

export interface CelestialPosition {
  id: string;
  name: string;
  symbol: string;
  color: string;
  category: 'luminary' | 'personal' | 'social' | 'transpersonal' | 'point' | 'axis';
  defaultOffset?: number;
  lon: number;
  rawLon: number;
  eclLat: number;
  offset: number;
  isRetro: boolean;
  signIndex: number;
  sign: ZodiacSign;
  degInSign: number;
  minInSign: number;
  secInSign: number;
  formattedText: string;
  house: number;
  ra?: number;
  dec?: number;
  geoLon?: number;
  geoLat?: number;
  distanceAU?: number;
  speedDegPerDay?: number;
  altDeg?: number;
  azDeg?: number;
  illumFraction?: number;
  waxing?: boolean;
}

export interface AspectDef {
  name: string;
  angle: number;
  orb: number;
  color: string;
  symbol: string;
  type: 'major' | 'minor';
  nature: 'harmonic' | 'dynamic' | 'neutral';
}

export interface ActiveAspect {
  p1: CelestialPosition;
  p2: CelestialPosition;
  aspect: AspectDef;
  orbExact: number;
  diff: number;
  isIgnition: boolean;
}

export interface HouseCusp {
  house: number;
  lon: number;
  signIndex: number;
  sign: ZodiacSign;
  degInSign: number;
  minInSign: number;
}

export interface NumerologyData {
  dateSum: number;
  dateReduced: number;
  timeSum: number;
  timeReduced: number;
  portalSum: number;
  portalReduced: number;
  dateKey: string;
  archetype: string;
  description: string;
}

export interface ChartPattern {
  name: string;
  type: 'grand_trine' | 't_square' | 'grand_cross' | 'stellium' | 'yod' | 'mystic_rectangle';
  element?: string;
  planets: CelestialPosition[];
  description: string;
}

export interface ElementsDistribution {
  fire: number;
  earth: number;
  air: number;
  water: number;
  dominant: 'fire' | 'earth' | 'air' | 'water';
}

export interface ModalitiesDistribution {
  cardinal: number;
  fixed: number;
  mutable: number;
  dominant: 'cardinal' | 'fixed' | 'mutable';
}

export type HouseSystem =
  | 'placidus'
  | 'porphyry'
  | 'topocentric'
  | 'regiomontanus'
  | 'campanus'
  | 'equal';

export interface AstrologyCalculationResult {
  positions: CelestialPosition[];
  cusps: HouseCusp[];
  aspects: ActiveAspect[];
  numerology: NumerologyData;
  patterns: ChartPattern[];
  elements: ElementsDistribution;
  modalities: ModalitiesDistribution;
  houseSystem?: HouseSystem;
  orbPreset?: 'standard' | 'wide' | 'exact';
  julianDate?: number;
  siderealTime?: string;
  ephemerisSource?: string;
  timestamp?: string;
}
