import _ from 'lodash';
import { CollisionObject, CollisionObjectType } from './collision';
import * as math from './math';
import * as util from './util';
import { config } from './config';
import { Quadtree } from 'quadtree-js';

export enum BuildingType {
  RESIDENTIAL = "residential",
  IMPORT = "import",
}

export class Building {
  static id = 0;
  id: number;
  center: math.Point;
  dir: number;
  diagonal: number;
  type: BuildingType;
  aspectRatio: number;
  aspectDegree: number;
  corners: math.Point[];
  collider: CollisionObject;
  supply: any[];
  demand: any[];

  constructor(center: math.Point, dir: number, diagonal: number, type: BuildingType, aspectRatio?: number) {
    this.center = center;
    this.dir = dir;
    this.diagonal = diagonal;
    this.type = type;
    this.aspectRatio = util.defaultFor(aspectRatio, 1);
    this.aspectDegree = math.atanDegrees(this.aspectRatio);
    this.corners = this.generateCorners();
    this.collider = new CollisionObject(this, CollisionObjectType.RECT, {
      corners: this.corners,
    });
    this.supply = [];
    this.demand = [];
    this.id = Building.id++;
  }

  generateCorners(): math.Point[] {
    return [
      {
        x: this.center.x + this.diagonal * math.sinDegrees(+this.aspectDegree + this.dir),
        y: this.center.y + this.diagonal * math.cosDegrees(+this.aspectDegree + this.dir),
      },
      {
        x: this.center.x + this.diagonal * math.sinDegrees(-this.aspectDegree + this.dir),
        y: this.center.y + this.diagonal * math.cosDegrees(-this.aspectDegree + this.dir),
      },
      {
        x: this.center.x + this.diagonal * math.sinDegrees(180 + this.aspectDegree + this.dir),
        y: this.center.y + this.diagonal * math.cosDegrees(180 + this.aspectDegree + this.dir),
      },
      {
        x: this.center.x + this.diagonal * math.sinDegrees(180 - this.aspectDegree + this.dir),
        y: this.center.y + this.diagonal * math.cosDegrees(180 - this.aspectDegree + this.dir),
      },
    ];
  }

  setCenter(val: math.Point) {
    this.center = val;
    this.corners = this.generateCorners();
    this.collider.updateCollisionProperties({
      corners: this.corners,
    });
  }

  setDir(val: number) {
    this.dir = val;
    this.corners = this.generateCorners();
    this.collider.updateCollisionProperties({
      corners: this.corners,
    });
  }
}

export const buildingFactory = {
  fromProbability: function (time: number): Building {
    if (Math.random() < 0.4) {
      return this.byType(BuildingType.IMPORT, time);
    } else {
      return this.byType(BuildingType.RESIDENTIAL, time);
    }
  },

  byType: function (type: BuildingType, time: number): Building {
    let building: Building | undefined = undefined;
    switch (type) {
      case BuildingType.RESIDENTIAL:
        building = new Building({ x: 0, y: 0 }, 0, 80, BuildingType.RESIDENTIAL, math.randomRange(0.5, 2));
        break;
      case BuildingType.IMPORT:
        building = new Building({ x: 0, y: 0 }, 0, 150, BuildingType.IMPORT, math.randomRange(0.5, 2));
        break;
    }
    return building!;
  },

  aroundSegment: function (buildingTemplate: () => Building, segment: any, count: number, radius: number, quadtree: Quadtree): Building[] {
    const buildings: Building[] = [];
    for (let i = 0; i < count; i++) {
      const randomAngle = Math.random() * 360;
      const randomRadius = Math.random() * radius;
      const buildingCenter = {
        x: 0.5 * (segment.r.start.x + segment.r.end.x) + randomRadius * math.sinDegrees(randomAngle),
        y: 0.5 * (segment.r.start.y + segment.r.end.y) + randomRadius * math.cosDegrees(randomAngle),
      };
      const building = buildingTemplate();
      building.setCenter(buildingCenter);
      building.setDir(segment.dir());

      let permitBuilding = false;
      for (let j = 0; j < config.mapGeneration.BUILDING_PLACEMENT_LOOP_LIMIT; j++) {
        let collisionCount = 0;
        const potentialCollisions = quadtree.retrieve(building.collider.limits()!);

        for (const obj of potentialCollisions) {
          let otherObj = (obj as any).o || obj;
          const result = building.collider.collide(otherObj.collider);
          if (result) {
            collisionCount += 1;
            if (j === config.mapGeneration.BUILDING_PLACEMENT_LOOP_LIMIT - 1) {
              break;
            }
            if (typeof result !== 'boolean') {
              building.setCenter(math.addPoints(building.center, result));
            }
          }
        }

        if (collisionCount === 0) {
          permitBuilding = true;
          break;
        }
      }

      if (permitBuilding) {
        buildings.push(building);
      }
    }
    return buildings;
  }
};

export function buildingsInRangeOf(location: math.Point, qTree: Quadtree): Building[] {
  const { x, y } = location;
  const matches = qTree.retrieve({
    x: x - config.gameLogic.DEFAULT_PICKUP_RANGE,
    y: y - config.gameLogic.DEFAULT_PICKUP_RANGE,
    width: config.gameLogic.DEFAULT_PICKUP_RANGE * 2,
    height: config.gameLogic.DEFAULT_PICKUP_RANGE * 2,
  });

  const buildings: Building[] = [];
  const range = new CollisionObject(undefined, CollisionObjectType.CIRCLE, {
    center: { x, y },
    radius: config.gameLogic.DEFAULT_PICKUP_RANGE,
  });

  _.each(matches, (match) => {
    const o = (match as any).o;
    if (o && o.supply != null && o.demand != null && range.collide(o.collider)) {
      buildings.push(o);
    }
  });

  return buildings;
}
