import React from 'react';
import { ShadowExperimentsView, type ShadowExperimentsViewProps } from './WidokDoswiadczenCienia';

const SolarRayLabsEntry: React.FC<ShadowExperimentsViewProps> = (props) => (
  <div className="w-full h-full flex overflow-hidden">
    <ShadowExperimentsView {...props} />
  </div>
);

export default SolarRayLabsEntry;
