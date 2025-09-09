import React, { useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { ToggleButton } from './components/ToggleButton';
import { config } from './config';
import { MapActions } from './actions/MapActions';

export const App: React.FC = () => {
  const [segmentCountLimit, setSegmentCountLimit] = useState(config.mapGeneration.SEGMENT_COUNT_LIMIT);

  const handleSegmentCountChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newLimit = parseInt(event.target.value, 10);
    config.mapGeneration.SEGMENT_COUNT_LIMIT = newLimit;
    setSegmentCountLimit(newLimit);
  };

  const regenerateMap = () => {
    MapActions.generate(new Date().getTime());
  };

  return (
    <div id="main-viewport-container" style={{ width: '100vw', height: '100vh', position: 'relative' }}>
      <GameCanvas />
      <div id="control-bar" style={{ position: 'absolute', top: 10, left: 10, zIndex: 1, background: 'rgba(0,0,0,0.5)', padding: '10px', borderRadius: '5px' }}>
        <ToggleButton
          onText="Hide Debug Drawing"
          offText="Show Debug Drawing"
          action={() => { config.mapGeneration.DEBUG = !config.mapGeneration.DEBUG; }}
        />
        <ToggleButton
          onText="Hide Population Heatmap"
          offText="Show Population Heatmap"
          action={() => { config.mapGeneration.DRAW_HEATMAP = !config.mapGeneration.DRAW_HEATMAP; }}
        />
        <button onClick={() => MapActions.factorTargetZoom(3 / 2)}>Zoom in</button>
        <button onClick={() => MapActions.factorTargetZoom(2 / 3)}>Zoom out</button>
        <label htmlFor="segment-limit" style={{ marginLeft: '10px' }}>Segment limit:</label>
        <input
          id="segment-limit"
          type="number"
          min="1"
          max="5000"
          value={segmentCountLimit}
          onChange={handleSegmentCountChange}
        />
        <button onClick={regenerateMap} style={{ marginLeft: '10px' }}>Regenerate</button>
      </div>
    </div>
  );
};
