export type HDCenterId =
  | 'head'
  | 'ajna'
  | 'throat'
  | 'g'
  | 'heart'
  | 'solar'
  | 'spleen'
  | 'sacral'
  | 'root';

export type HDEnergyType =
  | 'Manifestor'
  | 'Generator'
  | 'Manifesting Generator'
  | 'Projector'
  | 'Reflector';

export type HDAuthority =
  | 'Emotional'
  | 'Sacral'
  | 'Splenic'
  | 'Ego Manifested'
  | 'Ego Projected'
  | 'Self-Projected'
  | 'Mental'
  | 'Lunar';

export type HDDefinitionType =
  | 'Single Definition'
  | 'Split Definition'
  | 'Triple Split'
  | 'Quadruple Split'
  | 'No Definition';

export interface HDActivation {
  planetId: string;
  planetName: string;
  symbol: string;
  gate: number;
  line: number;
  color?: number;
  tone?: number;
  lon: number;
  signName: string;
  formattedZodiac: string;
}

export interface HDChannelDef {
  id: string; // np. "34-20"
  gate1: number;
  gate2: number;
  center1: HDCenterId;
  center2: HDCenterId;
  name: string;
  namePl: string;
  circuit: 'Individual' | 'Tribal' | 'Collective';
  descriptionPl: string;
}

export interface HDChannelActive extends HDChannelDef {
  isFullyActive: boolean;
  gate1Personality: boolean;
  gate1Design: boolean;
  gate2Personality: boolean;
  gate2Design: boolean;
}

export interface HDCenterState {
  id: HDCenterId;
  namePl: string;
  subtitlePl: string;
  isDefined: boolean;
  color: string;
  gates: number[];
  activeGates: {
    gate: number;
    inPersonality: boolean;
    inDesign: boolean;
    lines: { personality?: number; design?: number };
  }[];
  themePl: string;
  notSelfThemePl: string;
  definedDescPl: string;
  openDescPl: string;
}

export interface HDCalculationResult {
  birthDate: Date;
  designDate: Date;
  type: HDEnergyType;
  typePl: string;
  strategyPl: string;
  authority: HDAuthority;
  authorityPl: string;
  profile: string; // np. "5/1"
  profileNamePl: string;
  definition: HDDefinitionType;
  definitionPl: string;
  notSelfThemePl: string;
  signaturePl: string;
  incarnationCrossPl: string;
  personalityActivations: HDActivation[];
  designActivations: HDActivation[];
  centers: Record<HDCenterId, HDCenterState>;
  channels: HDChannelActive[];
  definedCenterCount: number;
  activeChannelCount: number;
}
