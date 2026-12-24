import React, { useState } from 'react';
import { CelestialPosition, ActiveAspect } from '../../typy/astrologia';
import { AstroGlyph } from '../../komponenty/ZnakAstrologiczny';

interface AspectGridProps {
  positions: CelestialPosition[];
  aspects: ActiveAspect[];
  selectedPlanetId: string | null;
  onSelectPlanet: (id: string | null) => void;
  compact?: boolean;
}

const ORDERED_GRID_IDS = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
  'Pluto',
  'Ceres',
  'Chiron',
  'Lilith',
  'TrueLilith',
  'Selena',
  'Priapus',
  'Node',
  'Fortuna',
  'Spirit',
  'Vertex',
  'Asc',
  'MC',
];

export const AspectGrid: React.FC<AspectGridProps> = ({
  positions,
  aspects,
  selectedPlanetId,
  onSelectPlanet,
}) => {
  const [activeCell, setActiveCell] = useState<{
    p1: CelestialPosition;
    p2: CelestialPosition;
    aspect?: ActiveAspect;
  } | null>(null);

  const gridPositions = ORDERED_GRID_IDS.map((id) => positions.find((p) => p.id === id)).filter(
    (p): p is CelestialPosition => p !== undefined
  );

  return (
    <div className="flex flex-col gap-2.5 w-full">
      <div className="w-full overflow-x-auto p-2.5 sm:p-3 bg-slate-950/90 border border-slate-800 rounded-2xl shadow-xl flex flex-col md:flex-row items-start justify-between gap-2.5">
        {/* Pełna Schodkowa Siatka Aspektów */}
        <div className="shrink-0 select-none">
          <table className="border-collapse border-spacing-0">
            <tbody>
              {gridPositions.map((rowPlanet, rIdx) => (
                <tr key={rowPlanet.id}>
                  {gridPositions.slice(0, rIdx).map((colPlanet) => {
                    const matchAspect = aspects.find(
                      (a) =>
                        (a.p1.id === rowPlanet.id && a.p2.id === colPlanet.id) ||
                        (a.p1.id === colPlanet.id && a.p2.id === rowPlanet.id)
                    );
                    const isSelected =
                      selectedPlanetId &&
                      (selectedPlanetId === rowPlanet.id || selectedPlanetId === colPlanet.id);
                    return (
                      <td
                        key={colPlanet.id}
                        onClick={() => {
                          setActiveCell({ p1: colPlanet, p2: rowPlanet, aspect: matchAspect });
                        }}
                        className={`w-[21px] h-[21px] sm:w-[23px] sm:h-[23px] text-center align-middle border border-slate-700/80 text-[11px] font-serif cursor-pointer transition-colors p-0 ${
                          isSelected ? 'bg-sky-500/25 ring-1 ring-sky-400' : 'hover:bg-slate-800'
                        } ${matchAspect?.isIgnition ? 'bg-amber-400/15' : ''}`}
                        title={
                          matchAspect
                            ? `${colPlanet.name} ${matchAspect.aspect.name} ${rowPlanet.name} (odchylenie: ${matchAspect.orbExact.toFixed(2)}°)`
                            : `${colPlanet.name} – ${rowPlanet.name}`
                        }
                      >
                        {matchAspect ? (
                          <span
                            className="inline-block text-[11px] font-bold leading-none"
                            style={{ color: matchAspect.aspect.color }}
                          >
                            {matchAspect.aspect.symbol}
                          </span>
                        ) : null}
                      </td>
                    );
                  })}
                  <td
                    onClick={() =>
                      onSelectPlanet(selectedPlanetId === rowPlanet.id ? null : rowPlanet.id)
                    }
                    className={`w-[21px] h-[21px] sm:w-[23px] sm:h-[23px] text-center align-middle border border-slate-700/80 cursor-pointer font-serif text-xs font-bold transition-all p-0 ${
                      selectedPlanetId === rowPlanet.id
                        ? 'bg-sky-500/30 text-white ring-2 ring-sky-400'
                        : 'bg-slate-900/90 hover:bg-slate-800'
                    }`}
                    style={{ color: rowPlanet.color }}
                    title={`${rowPlanet.name} (${rowPlanet.formattedText})`}
                  >
                    <AstroGlyph id={rowPlanet.id} symbol={rowPlanet.symbol} sizePx={14} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Prawa strona: Pełna lista wszystkich ciał z dokładnymi współrzędnymi */}
        <div className="flex flex-col gap-0.5 shrink-0 pr-1 text-[11px] font-mono select-none pt-0.5">
          {gridPositions.map((p) => {
            const isSelected = selectedPlanetId === p.id;
            return (
              <div
                key={p.id}
                onClick={() => onSelectPlanet(isSelected ? null : p.id)}
                className={`flex items-center justify-between gap-2 py-0.5 px-1.5 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-sky-500/25 text-white'
                    : 'hover:bg-slate-800/60 text-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-4 text-center font-serif text-xs font-bold inline-flex items-center justify-center"
                    style={{ color: p.color }}
                  >
                    <AstroGlyph id={p.id} symbol={p.symbol} sizePx={13} />
                  </span>
                  <span className="font-sans text-slate-200 text-[11px] font-medium">
                    {p.name}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[10.5px] text-slate-300">
                  <span style={{ color: p.sign.color }}>{p.sign.symbol}</span>
                  <span>
                    {p.degInSign.toString().padStart(2, '0')}° {p.sign.short}{' '}
                    {p.minInSign.toString().padStart(2, '0')}'{' '}
                    {p.secInSign.toString().padStart(2, '0')}"
                  </span>
                  {p.isRetro && (
                    <span className="text-red-400 font-bold ml-0.5 text-[10.5px]">℞</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Szczegóły aktywnej komórki */}
      {activeCell && (
        <div className="p-3 bg-slate-900 border border-slate-700/80 rounded-xl shadow-2xl text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shrink-0">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
              <span className="inline-flex items-center gap-1" style={{ color: activeCell.p1.color }}>
                <AstroGlyph id={activeCell.p1.id} symbol={activeCell.p1.symbol} sizePx={15} />
                <span>{activeCell.p1.name}</span>
              </span>
              <span className="text-slate-500 font-mono">↔</span>
              <span className="inline-flex items-center gap-1" style={{ color: activeCell.p2.color }}>
                <AstroGlyph id={activeCell.p2.id} symbol={activeCell.p2.symbol} sizePx={15} />
                <span>{activeCell.p2.name}</span>
              </span>
            </div>
            {activeCell.aspect ? (
              <div className="flex items-center gap-2">
                <span
                  className="px-2 py-0.5 rounded text-xs font-semibold flex items-center gap-1 shadow-sm"
                  style={{
                    color: activeCell.aspect.aspect.color,
                    backgroundColor: `${activeCell.aspect.aspect.color}20`,
                  }}
                >
                  <span className="text-sm font-bold">{activeCell.aspect.aspect.symbol}</span>
                  <span>{activeCell.aspect.aspect.name}</span>
                  <span className="font-mono text-[10px]">({activeCell.aspect.aspect.angle}°)</span>
                </span>
                <span className="font-mono text-slate-300 bg-slate-950 px-2 py-0.5 rounded border border-slate-800 text-[11px]">
                  Odchylenie: <strong>{activeCell.aspect.orbExact.toFixed(2)}°</strong>
                  {activeCell.aspect.isIgnition && (
                    <span className="ml-1.5 text-amber-400 font-bold">★ Ścisły</span>
                  )}
                </span>
              </div>
            ) : (
              <span className="text-slate-400 italic bg-slate-950/60 px-2 py-0.5 rounded border border-white/5 text-[11px]">
                Brak aspektu (kąt: {Math.abs(activeCell.p1.lon - activeCell.p2.lon).toFixed(1)}°)
              </span>
            )}
          </div>
          <button
            onClick={() => setActiveCell(null)}
            className="text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer self-end sm:self-auto text-xs"
          >
            Zamknij
          </button>
        </div>
      )}
    </div>
  );
};
