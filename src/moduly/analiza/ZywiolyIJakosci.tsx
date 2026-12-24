import React from 'react';
import { ElementsDistribution, ModalitiesDistribution, ChartPattern, CelestialPosition } from '../../typy/astrologia';
import { Flame, Mountain, Wind, Droplets, Zap, Shield, RefreshCw, Sparkles } from 'lucide-react';

interface ElementsModalitiesProps {
  elements: ElementsDistribution;
  modalities: ModalitiesDistribution;
  patterns: ChartPattern[];
  positions: CelestialPosition[];
  selectedPlanetId?: string | null;
  onSelectPlanet: (id: string | null) => void;
}

const ELEMENT_NAMES_PL: Record<string, string> = {
  fire: 'Ogień',
  earth: 'Ziemia',
  air: 'Powietrze',
  water: 'Woda',
};

const MODALITY_NAMES_PL: Record<string, string> = {
  cardinal: 'Kardynalna',
  fixed: 'Stała',
  mutable: 'Zmienna',
};

const PATTERN_TYPES_PL: Record<string, string> = {
  stellium: 'Skupisko planet',
  grand_trine: 'Wielki Trygon',
  t_square: 'Półkrzyż',
  grand_cross: 'Wielki Krzyż',
  yod: 'Palec Boży',
};

export const ElementsModalities: React.FC<ElementsModalitiesProps> = ({
  elements,
  modalities,
  patterns,
  selectedPlanetId,
  onSelectPlanet,
}) => {
  const totalElements = elements.fire + elements.earth + elements.air + elements.water || 1;
  const totalModalities = modalities.cardinal + modalities.fixed + modalities.mutable || 1;

  const elementItems = [
    {
      id: 'fire',
      name: 'Ogień',
      desc: 'Entuzjazm, wola, odwaga, dynamika',
      count: elements.fire,
      color: '#ef4444',
      icon: Flame,
    },
    {
      id: 'earth',
      name: 'Ziemia',
      desc: 'Praktyczność, stabilność, konkrety',
      count: elements.earth,
      color: '#10b981',
      icon: Mountain,
    },
    {
      id: 'air',
      name: 'Powietrze',
      desc: 'Intelekt, relacje, obiektywizm',
      count: elements.air,
      color: '#38bdf8',
      icon: Wind,
    },
    {
      id: 'water',
      name: 'Woda',
      desc: 'Emocje, intuicja, głębia duszy',
      count: elements.water,
      color: '#818cf8',
      icon: Droplets,
    },
  ];

  const modalityItems = [
    {
      id: 'cardinal',
      name: 'Kardynalna',
      desc: 'Inicjatywa, kierunek, przywództwo',
      count: modalities.cardinal,
      color: '#f59e0b',
      icon: Zap,
    },
    {
      id: 'fixed',
      name: 'Stała',
      desc: 'Wytrwałość, wierność, niezłomność',
      count: modalities.fixed,
      color: '#06b6d4',
      icon: Shield,
    },
    {
      id: 'mutable',
      name: 'Zmienna',
      desc: 'Adaptacja, elastyczność, ewolucja',
      count: modalities.mutable,
      color: '#a855f7',
      icon: RefreshCw,
    },
  ];

  return (
    <div className="flex flex-col gap-5 text-xs">
      {/* Wykryte figury kosmiczne */}
      <div>
        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          <span>Wykryte Figury Kosmiczne ({patterns.length})</span>
        </h3>
        {patterns.length > 0 ? (
          <div className="flex flex-col gap-2">
            {patterns.map((pat, idx) => (
              <div
                key={idx}
                className="p-3 bg-gradient-to-r from-slate-900 via-slate-900 to-sky-950/40 border border-slate-800 rounded-xl flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sky-300 text-sm">{pat.name}</span>
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-sky-500/10 text-sky-400 border border-sky-500/20">
                    {PATTERN_TYPES_PL[pat.type] || pat.type}
                  </span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed m-0">{pat.description}</p>
                <div className="flex items-center gap-1.5 mt-1 pt-1 border-t border-white/5">
                  <span className="text-slate-500 text-[10px]">Planety:</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {pat.planets.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => onSelectPlanet(selectedPlanetId === p.id ? null : p.id)}
                        className={`px-1.5 py-0.5 rounded font-mono text-[10px] flex items-center gap-1 transition-colors cursor-pointer ${
                          selectedPlanetId === p.id
                            ? 'bg-sky-500/30 text-white border border-sky-400/60'
                            : 'bg-slate-800 hover:bg-slate-700 text-white'
                        }`}
                      >
                        <span style={{ color: p.color }}>{p.symbol}</span>
                        <span>{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-3 bg-slate-900/40 border border-slate-800 rounded-xl text-slate-400 italic">
            Brak figur zamkniętych w obecnym układzie.
          </div>
        )}
      </div>

      {/* Równowaga żywiołów */}
      <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-white text-xs uppercase tracking-wider">Równowaga Żywiołów</h3>
          <span className="text-slate-400 text-[11px]">
            Dominanta: <strong className="text-sky-300">{ELEMENT_NAMES_PL[elements.dominant] || elements.dominant}</strong>
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {elementItems.map((elem) => {
            const Icon = elem.icon;
            const pct = Math.round((elem.count / totalElements) * 100);
            return (
              <div
                key={elem.id}
                className="p-2.5 bg-slate-950/70 border border-slate-800/80 rounded-xl flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-6 h-6 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: `${elem.color}20`, color: elem.color }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="font-bold text-slate-200 text-xs block">{elem.name}</span>
                      <span className="text-[10px] text-slate-400 block">{elem.desc}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-white text-sm">{elem.count}</span>
                    <span className="text-slate-500 text-[10px] block">{pct}%</span>
                  </div>
                </div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: elem.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Jakości astrologiczne */}
      <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-white text-xs uppercase tracking-wider">Jakości Astrologiczne</h3>
          <span className="text-slate-400 text-[11px]">
            Dominanta: <strong className="text-sky-300">{MODALITY_NAMES_PL[modalities.dominant] || modalities.dominant}</strong>
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {modalityItems.map((mod) => {
            const Icon = mod.icon;
            const pct = Math.round((mod.count / totalModalities) * 100);
            return (
              <div
                key={mod.id}
                className="p-2.5 bg-slate-950/70 border border-slate-800/80 rounded-xl flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-6 h-6 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: `${mod.color}20`, color: mod.color }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="font-bold text-slate-200 text-xs">{mod.name}</span>
                  </div>
                  <span className="font-mono font-bold text-white text-xs">{mod.count} ({pct}%)</span>
                </div>
                <div className="text-[10px] text-slate-400">{mod.desc}</div>
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${pct}%`, backgroundColor: mod.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
