import React from 'react';
import { Grid, Layers, Sparkles, Table, Zap } from 'lucide-react';
import { CosmicWheel } from '../../komponenty/KoloKosmogramu';
import { AutostartCornerPin } from '../../komponenty/GornyPasekNawigacji';
import {
  type AnalysisSubTabId,
  updateAutostartPrefs,
  useAutostartPrefs,
  useSmartDoubleClickHandler,
} from '../../narzedzia/preferencjeAutostartu';
import type { CustomGeometryStorageState } from '../../narzedzia/wlasnaGeometriaKola';
import { AIAnalysisView } from './WidokOdczytowSztucznejInteligencji';
import { AspectGrid } from './SiatkaAspektow';
import { ElementsModalities } from './ZywiolyIJakosci';
import { HumanDesignView } from './WidokProjektuCzlowieka';
import { PlanetTable } from './ListaPozycjiPlanet';

export interface AnalysisModuleEntryProps {
  analysisSubTab: AnalysisSubTabId;
  setAnalysisSubTab: (sub: AnalysisSubTabId) => void;
  calcData: any;
  currentDate: Date;
  lat: number;
  lon: number;
  cityName: string;
  dateStr: string;
  timeStr: string;
  selectedPlanetId: string | null;
  setSelectedPlanetId: (id: string | null) => void;
  activePatternName?: string;
  wheelOrientation: 'ascendant' | 'natural';
  setWheelOrientation: (o: 'ascendant' | 'natural') => void;
  effectiveWheelRotationOffset: number;
  handleManualWheelRotation: (offset: number) => void;
  showMainAxes: boolean;
  handleToggleMainAxes: (next?: boolean) => void;
  showCrossedChords: boolean;
  handleToggleCrossedChords: (next?: boolean) => void;
  showHermeticLots: boolean;
  handleToggleHermeticLots: (next?: boolean) => void;
  customGeometry: CustomGeometryStorageState;
  handleUpdateCustomGeometry: (
    updater: (prev: CustomGeometryStorageState) => CustomGeometryStorageState
  ) => void;
}

const AnalysisModuleEntry: React.FC<AnalysisModuleEntryProps> = ({
  analysisSubTab,
  setAnalysisSubTab,
  calcData,
  currentDate,
  lat,
  lon,
  cityName,
  dateStr,
  timeStr,
  selectedPlanetId,
  setSelectedPlanetId,
  activePatternName,
  wheelOrientation,
  setWheelOrientation,
  effectiveWheelRotationOffset,
  handleManualWheelRotation,
  showMainAxes,
  handleToggleMainAxes,
  showCrossedChords,
  handleToggleCrossedChords,
  showHermeticLots,
  handleToggleHermeticLots,
  customGeometry,
  handleUpdateCustomGeometry,
}) => {
  const autostartPrefs = useAutostartPrefs();
  const handleSmartClick = useSmartDoubleClickHandler();

  return (
    <div className="w-full h-full flex flex-col overflow-hidden bg-[#05070a]">
      <div className="px-2 sm:px-4 py-1.5 sm:py-2 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 bg-slate-900/90 border border-slate-800 p-0.5 rounded-xl max-w-full">
          {(
            [
              {
                id: 'odczyty' as const,
                label: 'Odczyt i Numerologia',
                icon: <Sparkles className="w-3.5 h-3.5 shrink-0" />,
              },
              {
                id: 'siatka' as const,
                label: 'Siatka i Pozycje',
                icon: <Grid className="w-3.5 h-3.5 shrink-0" />,
              },
              {
                id: 'zywioly' as const,
                label: 'Żywioły i Jakości',
                icon: <Layers className="w-3.5 h-3.5 shrink-0" />,
              },
              {
                id: 'projekt-czlowieka' as const,
                label: 'Projekt Człowieka',
                icon: <Zap className="w-3.5 h-3.5 shrink-0" />,
              },
            ]
          ).map((sub) => {
            const isSubActive = analysisSubTab === sub.id;
            const isSubAutostart = autostartPrefs.analysisSubTab === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                data-testid={`analysis-sub-${sub.id}`}
                onClick={() =>
                  handleSmartClick(
                    `analysis-sub-${sub.id}`,
                    () => setAnalysisSubTab(sub.id),
                    () => {
                      setAnalysisSubTab(sub.id);
                      const already = autostartPrefs.analysisSubTab === sub.id;
                      if (already && sub.id !== 'odczyty') {
                        updateAutostartPrefs(
                          (prev) => ({ ...prev, analysisSubTab: 'odczyty' }),
                          { label: `Analiza: ${sub.label}`, enabled: false }
                        );
                      } else {
                        updateAutostartPrefs(
                          (prev) => ({
                            ...prev,
                            startupTab: 'analiza',
                            analysisSubTab: sub.id,
                          }),
                          { label: `Analiza: ${sub.label}`, enabled: true }
                        );
                      }
                    }
                  )
                }
                title={`${sub.label} (Dwuklik: ustaw w autostarcie)`}
                className={`relative px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                  isSubActive
                    ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-sm'
                    : 'bg-slate-950/85 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-600'
                }`}
              >
                <AutostartCornerPin active={isSubAutostart} />
                {sub.icon}
                <span>{sub.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {analysisSubTab === 'projekt-czlowieka' ? (
        <div className="flex-1 min-h-0 w-full flex overflow-hidden">
          <HumanDesignView
            birthDate={currentDate}
            lat={lat}
            lon={lon}
            cityName={cityName}
          />
        </div>
      ) : (
        <div className="flex-1 min-h-0 w-full flex flex-col lg:flex-row overflow-hidden">
          <div className="relative flex items-center justify-center bg-[radial-gradient(circle_at_center,_#0f172a_0%,_#05070a_100%)] overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-800/80 w-full h-[44%] min-h-[210px] shrink-0 lg:shrink lg:h-full lg:min-h-0 lg:min-w-0 lg:flex-1 lg:basis-1/2 2xl:flex-none 2xl:w-1/2 2xl:max-w-[1140px]">
            <CosmicWheel
              positions={calcData.positions}
              cusps={calcData.cusps}
              aspects={calcData.aspects}
              selectedPlanetId={selectedPlanetId}
              onSelectPlanet={setSelectedPlanetId}
              activePatternName={activePatternName}
              wheelOrientation={wheelOrientation}
              onWheelOrientationChange={setWheelOrientation}
              wheelRotationOffset={effectiveWheelRotationOffset}
              onWheelRotationChange={handleManualWheelRotation}
              currentDate={currentDate}
              lat={lat}
              lon={lon}
              cityName={cityName}
              showAxes={showMainAxes}
              onToggleAxes={handleToggleMainAxes}
              showCrossedChords={showCrossedChords}
              onToggleCrossedChords={handleToggleCrossedChords}
              showHermeticLots={showHermeticLots}
              onToggleHermeticLots={handleToggleHermeticLots}
              customGeometry={customGeometry}
              onUpdateCustomGeometry={handleUpdateCustomGeometry}
            />
          </div>
          <div
            className={`w-full flex-1 min-h-0 min-w-0 lg:basis-1/2 lg:h-full overflow-y-auto overscroll-contain bg-[#05070a] flex flex-col items-center justify-start ${
              analysisSubTab === 'siatka' ? 'p-2.5 sm:p-3.5 lg:p-4' : 'p-3 sm:p-5 lg:p-6'
            }`}
          >
            {analysisSubTab === 'siatka' ? (
              <div className="w-full max-w-5xl space-y-6">
                <div>
                  <div className="mb-3 flex items-center justify-between pb-2.5 border-b border-slate-800">
                    <div className="flex items-center gap-2">
                      <Grid className="w-4 h-4 text-sky-400" />
                      <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                        Siatka Aspektów
                      </h2>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {cityName} · {dateStr} {timeStr}
                    </span>
                  </div>
                  <AspectGrid
                    positions={calcData.positions}
                    aspects={calcData.aspects}
                    selectedPlanetId={selectedPlanetId}
                    onSelectPlanet={setSelectedPlanetId}
                  />
                </div>

                <div>
                  <div className="mb-3 flex items-center justify-between pb-2.5 border-b border-slate-800">
                    <div className="flex items-center gap-2">
                      <Table className="w-4 h-4 text-sky-400" />
                      <h2 className="text-sm sm:text-base font-bold text-white tracking-tight">
                        Lista Pozycji Planet i Domów
                      </h2>
                    </div>
                  </div>
                  <PlanetTable
                    positions={calcData.positions}
                    aspects={calcData.aspects}
                    selectedPlanetId={selectedPlanetId}
                    onSelectPlanet={setSelectedPlanetId}
                  />
                </div>
              </div>
            ) : (
              <div className="w-full max-w-3xl flex flex-col gap-4">
                {analysisSubTab === 'odczyty' ? (
                  <AIAnalysisView
                    calcData={calcData}
                    dateStr={dateStr}
                    timeStr={timeStr}
                    cityName={cityName}
                    lat={lat}
                    lon={lon}
                  />
                ) : (
                  <ElementsModalities
                    elements={calcData.elements}
                    modalities={calcData.modalities}
                    patterns={calcData.patterns}
                    positions={calcData.positions}
                    selectedPlanetId={selectedPlanetId}
                    onSelectPlanet={setSelectedPlanetId}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalysisModuleEntry;
