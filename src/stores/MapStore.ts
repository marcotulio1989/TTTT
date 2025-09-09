import { EventEmitter } from 'events';
import { Quadtree } from 'quadtree-js';
import { Segment, generate } from '../mapgen';

const CHANGE_EVENT = 'change';

let _segments: Segment[] = [];
let _qTree: Quadtree | null = null;
let _heatmap: any = null;
let _debugData: any = null;
let _targetZoom = 0.05 * window.devicePixelRatio;

class MapStore extends EventEmitter {
  getSegments(): Segment[] {
    return _segments;
  }

  getQTree(): Quadtree | null {
    return _qTree;
  }

  getHeatmap(): any {
    return _heatmap;
  }

  getDebugData(): any {
    return _debugData;
  }

  getTargetZoom(): number {
    return _targetZoom;
  }

  emitChange() {
    this.emit(CHANGE_EVENT);
  }

  addChangeListener(callback: () => void) {
    this.on(CHANGE_EVENT, callback);
  }

  removeChangeListener(callback: () => void) {
    this.removeListener(CHANGE_EVENT, callback);
  }
}

export const mapStore = new MapStore();

// A very simple dispatcher
export const AppDispatcher = {
  dispatch: (action: { actionType: string;[key: string]: any; }) => {
    switch (action.actionType) {
      case 'MAP_GENERATE':
        const { segments, qTree, heatmap, debugData } = generate(action.seed);
        _segments = segments;
        _qTree = qTree;
        _heatmap = heatmap;
        _debugData = debugData;
        mapStore.emitChange();
        break;
      case 'MAP_FACTOR_TARGET_ZOOM':
        _targetZoom *= action.factor;
        mapStore.emitChange();
        break;
    }
  }
};
