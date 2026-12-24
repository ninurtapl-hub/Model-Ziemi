import React, { useState } from 'react';
import { CelestialPosition, ActiveAspect } from '../../typy/astrologia';
import { Compass, Grid } from 'lucide-react';
import { AspectGrid } from './SiatkaAspektow';
import { AstroGlyph } from '../../komponenty/ZnakAstrologiczny';

interface PlanetTableProps {
  positions: CelestialPosition[];
  aspects: ActiveAspect[];
  selectedPlanetId: string | null;
  onSelectPlanet: (id: string | null) => void;
}

export const PlanetTable: React.FC<PlanetTableProps> = ({
  positions,
  aspects,
  selectedPlanetId,
  onSelectPlanet,
}) => {
  const [filterCat, setFilterCat] = useState<string>('all');
  const [showInlineGrid, setShowInlineGrid] = useState<boolean>(false);

  const filteredPositions = positions.filter((p) => {
    if (filterCat === 'all') return true;
    if (filterCat === 'planets') return ['luminary', 'personal', 'social', 'transpersonal'].includes(p.category);
    if (filterCat === 'points') return ['point', 'axis'].includes(p.category);
    return true;
  });

  const selectedPlanet = positions.find((p) => p.id === selectedPlanetId);
  const planetAspects = selectedPlanet
    ? aspects.filter((a) => a.p1.id === selectedPlanet.id || a.p2.id === selectedPlanet.id)
    : [];

  return (
    <div className="flex flex-col gap-3">
      {/* Wybór kategorii i szybki przełącznik siatki aspektów */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 p-1 bg-slate-950/60 rounded-lg border border-slate-800 text-xs flex-1">
          <button
            onClick={() => setFilterCat('all')}
            className={`flex-1 py-1 rounded text-center font-medium transition-colors cursor-pointer ${
              filterCat === 'all'
                ? 'bg-sky-500/20 text-sky-300 font-semibold border border-sky-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Wszystkie ({positions.length})
          </button>
          <button
            onClick={() => setFilterCat('planets')}
            className={`flex-1 py-1 rounded text-center font-medium transition-colors cursor-pointer ${
              filterCat === 'planets'
                ? 'bg-sky-500/20 text-sky-300 font-semibold border border-sky-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Planety (10)
          </button>
          <button
            onClick={() => setFilterCat('points')}
            className={`flex-1 py-1 rounded text-center font-medium transition-colors cursor-pointer ${
              filterCat === 'points'
                ? 'bg-sky-500/20 text-sky-300 font-semibold border border-sky-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Osie i Punkty
          </button>
        </div>

        <button
          onClick={() => setShowInlineGrid(!showInlineGrid)}
          className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
            showInlineGrid
              ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-sm'
              : 'bg-slate-900 border-slate-700 hover:border-slate-600 text-slate-300 hover:text-white'
          }`}
          title="Pokaż siatkę aspektów bezpośrednio w tej zakładce"
        >
          <Grid className="w-3.5 h-3.5 text-sky-400" />
          <span>{showInlineGrid ? 'Ukryj Siatkę' : 'Pokaż Siatkę'}</span>
        </button>
      </div>

      {/* Główna lista pozycji */}
      <div className="overflow-x-auto rounded-xl border border-slate-800/80 bg-slate-900/40">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-medium">
              <th className="py-2.5 px-3 w-8 text-center">Glif</th>
              <th className="py-2.5 px-2">Ciało</th>
              <th className="py-2.5 px-2 text-center">Znak</th>
              <th className="py-2.5 px-3 text-right">Pozycja</th>
              <th className="py-2.5 px-2 text-center w-12">Dom</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {filteredPositions.map((pos) => {
              const isSelected = selectedPlanetId === pos.id;
              return (
                <tr
                  key={pos.id}
                  onClick={() => onSelectPlanet(isSelected ? null : pos.id)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-sky-500/15 text-white'
                      : 'hover:bg-slate-800/50 text-slate-300'
                  }`}
                >
                  <td
                    className="py-2 px-3 text-center text-base font-serif"
                    style={{ color: pos.color }}
                  >
                    <AstroGlyph id={pos.id} symbol={pos.symbol} sizePx={16} />
                  </td>
                  <td className="py-2 px-2">
                    <span className="font-semibold text-slate-200">{pos.name}</span>
                  </td>
                  <td className="py-2 px-2 text-center">
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold"
                      style={{ color: pos.sign.color, backgroundColor: `${pos.sign.color}15` }}
                    >
                      <span>{pos.sign.symbol}</span>
                      <span className="hidden sm:inline">{pos.sign.short}</span>
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-[11px] whitespace-nowrap text-slate-200">
                    <span>
                      {pos.degInSign.toString().padStart(2, '0')}° {pos.sign.short} {pos.minInSign.toString().padStart(2, '0')}'
                    </span>
                    {pos.isRetro && (
                      <span className="text-rose-400 font-bold ml-1.5 font-mono" title="W retrogradacji">
                        ℞
                      </span>
                    )}
                  </td>
                  <td className="py-2 px-2 text-center font-mono font-semibold text-sky-400">
                    {pos.house}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Karta szczegółów wybranej planety */}
      {selectedPlanet && (
        <div className="p-3.5 bg-sky-950/30 border border-sky-500/30 rounded-xl flex flex-col gap-2 transition-all">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="text-xl font-serif inline-flex items-center"
                style={{ color: selectedPlanet.color }}
              >
                <AstroGlyph id={selectedPlanet.id} symbol={selectedPlanet.symbol} sizePx={19} />
              </span>
              <div>
                <span className="font-bold text-white text-sm">{selectedPlanet.name}</span>
                <span className="text-slate-400 text-xs ml-2">
                  w znaku {selectedPlanet.sign.name} ({selectedPlanet.sign.symbol}), Dom {selectedPlanet.house}
                </span>
              </div>
            </div>
            <button
              onClick={() => onSelectPlanet(null)}
              className="text-xs text-slate-400 hover:text-white px-2 py-0.5 rounded hover:bg-slate-800 cursor-pointer"
            >
              Zamknij
            </button>
          </div>

          <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-mono text-sky-300">
              {selectedPlanet.degInSign}° {selectedPlanet.minInSign}' {selectedPlanet.secInSign}"
            </span>
            <span className="text-slate-400">
              Szer. eklipt.: <strong className="text-slate-200">{selectedPlanet.eclLat.toFixed(2)}°</strong>
            </span>
            {selectedPlanet.dec !== undefined && (
              <span className="text-slate-400">
                Deklinacja: <strong className="text-amber-300">{selectedPlanet.dec >= 0 ? '+' : ''}{selectedPlanet.dec.toFixed(2)}°</strong>
              </span>
            )}
            {selectedPlanet.geoLat !== undefined && selectedPlanet.geoLon !== undefined && (
              <span className="text-emerald-400 font-mono text-[11px] bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-500/30">
                Zenit: {Math.abs(selectedPlanet.geoLat).toFixed(1)}° {selectedPlanet.geoLat >= 0 ? 'N' : 'S'}, {Math.abs(selectedPlanet.geoLon).toFixed(1)}° {selectedPlanet.geoLon >= 0 ? 'E' : 'W'}
              </span>
            )}
            <span className="text-slate-400">
              Władca: <strong className="text-slate-200">{selectedPlanet.sign.ruler}</strong>
            </span>
          </div>

          {planetAspects.length > 0 ? (
            <div className="mt-1">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                <Compass className="w-3.5 h-3.5 text-sky-400" />
                <span>Aktywne Aspekty ({planetAspects.length})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {planetAspects.map((asp, idx) => {
                  const otherPlanet = asp.p1.id === selectedPlanet.id ? asp.p2 : asp.p1;
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-1.5 bg-slate-900/70 border border-slate-800 rounded-lg text-xs"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="font-serif text-sm" style={{ color: asp.aspect.color }}>
                          {asp.aspect.symbol}
                        </span>
                        <span className="font-medium text-slate-300">{asp.aspect.name} do</span>
                        <span className="font-semibold text-white">{otherPlanet.name}</span>
                      </div>
                      <span className="font-mono text-[10px] text-slate-400">
                        orb {asp.orbExact.toFixed(2)}°
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400 italic">Brak ścisłych aspektów.</div>
          )}
        </div>
      )}

      {showInlineGrid && (
        <div className="mt-3 pt-3 border-t border-slate-800 flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
              <Grid className="w-3.5 h-3.5" />
              <span>Siatka Aspektów</span>
            </span>
            <span className="text-[10px] text-slate-400 font-mono">17 ciał / 9 aspektów</span>
          </div>
          <AspectGrid
            positions={positions}
            aspects={aspects}
            selectedPlanetId={selectedPlanetId}
            onSelectPlanet={onSelectPlanet}
          />
        </div>
      )}
    </div>
  );
};
