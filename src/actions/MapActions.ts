import { AppDispatcher } from '../stores/MapStore';

export const MapActions = {
  generate: (seed: number) => {
    AppDispatcher.dispatch({
      actionType: 'MAP_GENERATE',
      seed: seed,
    });
  },

  factorTargetZoom: (factor: number) => {
    AppDispatcher.dispatch({
      actionType: 'MAP_FACTOR_TARGET_ZOOM',
      factor: factor,
    });
  },
};
