import React from 'react';
import { CelestialGlobeHouses3D } from './GlobusNiebieskiDomy3D';

export type Globe3DEntryProps = React.ComponentProps<typeof CelestialGlobeHouses3D>;

const Globe3DEntry: React.FC<Globe3DEntryProps> = (props) => (
  <div className="relative bg-[#04070f] overflow-hidden w-full flex-1 min-h-0 min-w-0 basis-1/2 lg:basis-1/2 lg:h-full">
    <CelestialGlobeHouses3D {...props} />
  </div>
);

export default Globe3DEntry;
