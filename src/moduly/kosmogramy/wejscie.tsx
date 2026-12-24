import React from 'react';
import { Astrolabe3DView } from './WidokAstrolabium3D';
import { CustomGeometryPanel } from './PanelLaczeniaPunktow';
import type { HouseSystem } from '../../typy/astrologia';
import type { CustomGeometryStorageState } from '../../narzedzia/wlasnaGeometriaKola';

export interface ExtraChartsEntryProps {
  mode: 'laczenie' | 'astrolabium';
  calcData: any;
  currentDate: Date;
  lat: number;
  lon: number;
  cityName: string;
  dateStr: string;
  timeStr: string;
  selectedPlanetId: string | null;
  setSelectedPlanetId: (id: string | null) => void;
  houseSystem: HouseSystem;
  splitAstrolabeWith2D: boolean;
  onToggleSplitWith2D: () => void;
  onDateTimeChange: (nextDate: Date) => void;
  customGeometry: CustomGeometryStorageState;
  onUpdateCustomGeometry: (
    updater: (prev: CustomGeometryStorageState) => CustomGeometryStorageState
  ) => void;
  pendingConnectFromId: string | null;
  setPendingConnectFromId: (id: string | null) => void;
  showMainAxes: boolean;
  onToggleMainAxes: (next?: boolean) => void;
  showCrossedChords: boolean;
  onToggleCrossedChords: (next?: boolean) => void;
  onJumpTo3D: () => void;
  onApplyPresetDateAndLocation: (
    dateIsoUtc: string,
    newLat: number,
    newLon: number,
    newCity: string,
    speedMinutesPerSec?: number
  ) => void;
}

const ExtraChartsEntry: React.FC<ExtraChartsEntryProps> = ({
  mode,
  calcData,
  currentDate,
  lat,
  lon,
  cityName,
  dateStr,
  timeStr,
  selectedPlanetId,
  setSelectedPlanetId,
  houseSystem,
  splitAstrolabeWith2D,
  onToggleSplitWith2D,
  onDateTimeChange,
  customGeometry,
  onUpdateCustomGeometry,
  pendingConnectFromId,
  setPendingConnectFromId,
  showMainAxes,
  onToggleMainAxes,
  showCrossedChords,
  onToggleCrossedChords,
  onJumpTo3D,
  onApplyPresetDateAndLocation,
}) => {
  if (mode === 'laczenie') {
    return (
      <div className="w-full flex-1 min-h-0 min-w-0 lg:basis-1/2 lg:h-full overflow-hidden bg-[#05070a]">
        <CustomGeometryPanel
          positions={calcData.positions}
          currentDate={currentDate}
          lat={lat}
          lon={lon}
          cityName={cityName}
          dateStr={dateStr}
          timeStr={timeStr}
          customGeometry={customGeometry}
          onUpdateCustomGeometry={onUpdateCustomGeometry}
          pendingFromId={pendingConnectFromId}
          onPendingFromIdChange={setPendingConnectFromId}
          showAxes={showMainAxes}
          onToggleAxes={onToggleMainAxes}
          showCrossedChords={showCrossedChords}
          onToggleCrossedChords={onToggleCrossedChords}
          onJumpTo3D={onJumpTo3D}
          onApplyPresetDateAndLocation={onApplyPresetDateAndLocation}
        />
      </div>
    );
  }

  return (
    <div
      className={`relative bg-[#060a12] overflow-hidden w-full ${
        splitAstrolabeWith2D
          ? 'flex-1 min-h-0 min-w-0 basis-1/2 lg:basis-1/2 lg:h-full'
          : 'flex-1 min-h-0 min-w-0 h-full'
      }`}
    >
      <Astrolabe3DView
        positions={calcData.positions}
        cusps={calcData.cusps}
        aspects={calcData.aspects}
        lat={lat}
        lon={lon}
        cityName={cityName}
        currentDate={currentDate}
        onDateTimeChange={onDateTimeChange}
        selectedPlanetId={selectedPlanetId}
        onSelectPlanet={setSelectedPlanetId}
        houseSystem={houseSystem}
        isSplitWith2D={splitAstrolabeWith2D}
        onToggleSplitWith2D={onToggleSplitWith2D}
      />
    </div>
  );
};

export default ExtraChartsEntry;
