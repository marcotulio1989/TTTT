import * as PIXI from 'pixi.js';
import _ from 'lodash';
import { noise } from './noise';
import { Quadtree } from 'quadtree-js';
import { seedrandom } from './lib/seedrandom';
import * as math from './math';
import * as util from './util';
import { CollisionObject, CollisionObjectType } from './collision';
import { config } from './config';

export class Segment extends CollisionObject {
  static End = {
    START: "start",
    END: "end",
  };

  r: {
    start: math.Point;
    end: math.Point;
    setStart: (val: math.Point) => void;
    setEnd: (val: math.Point) => void;
  };
  t: number;
  q: { [key: string]: any };
  width: number;
  roadRevision: number;
  dirRevision: number | undefined;
  lengthRevision: number | undefined;
  cachedDir: number | undefined;
  cachedLength: number | undefined;
  links: { b: Segment[]; f: Segment[]; };
  users: any[];
  maxSpeed: number;
  capacity: number;
  id: number = 0;
  setupBranchLinks?: () => void;

  constructor(start: math.Point, end: math.Point, t: number, q: { [key: string]: any }) {
    super(null, CollisionObjectType.LINE, { start, end, width: q.highway ? config.mapGeneration.HIGHWAY_SEGMENT_WIDTH : config.mapGeneration.DEFAULT_SEGMENT_WIDTH });
    this.o = this;

    const obj = this;
    start = _.cloneDeep(start);
    end = _.cloneDeep(end);
    t = util.defaultFor(t, 0);
    q = util.defaultFor(q, {}, true);

    this.width = q.highway ? config.mapGeneration.HIGHWAY_SEGMENT_WIDTH : config.mapGeneration.DEFAULT_SEGMENT_WIDTH;
    this.collisionProperties.width = this.width;

    this.roadRevision = 0;

    this.r = {
      start: start,
      end: end,
      setStart: function (val: math.Point) {
        this.start = val;
        obj.collider.updateCollisionProperties({ start: this.start });
        obj.roadRevision++;
      },
      setEnd: function (val: math.Point) {
        this.end = val;
        obj.collider.updateCollisionProperties({ end: this.end });
        obj.roadRevision++;
      },
    };
    this.t = t;
    this.q = q;
    this.links = { b: [], f: [] };
    this.users = [];
    [this.maxSpeed, this.capacity] = q.highway ? [1200, 12] : [800, 6];
  }

  currentSpeed(): number {
    return Math.min(config.gameLogic.MIN_SPEED_PROPORTION, 1 - Math.max(0, this.users.length - 1) / this.capacity) * this.maxSpeed;
  }

  dir(): number {
    if (this.dirRevision !== this.roadRevision) {
      this.dirRevision = this.roadRevision;
      const vector = math.subtractPoints(this.r.end, this.r.start);
      this.cachedDir = -1 * math.sign(math.crossProduct({ x: 0, y: 1 }, vector)) * math.angleBetween({ x: 0, y: 1 }, vector);
    }
    return this.cachedDir!;
  }

  length(): number {
    if (this.lengthRevision !== this.roadRevision) {
      this.lengthRevision = this.roadRevision;
      this.cachedLength = math.length(this.r.start, this.r.end);
    }
    return this.cachedLength!;
  }

  debugLinks() {
    this.q.color = 0x00FF00;
    _.each(this.links.b, (backwards) => (backwards.q.color = 0xFF0000));
    _.each(this.links.f, (forwards) => (forwards.q.color = 0x0000FF));
  }

  startIsBackwards(): boolean {
    if (this.links.b.length > 0) {
      return math.equalV(this.links.b[0].r.start, this.r.start) || math.equalV(this.links.b[0].r.end, this.r.start);
    } else {
      return math.equalV(this.links.f[0].r.start, this.r.end) || math.equalV(this.links.f[0].r.end, this.r.end);
    }
  }

  cost(): number {
    return this.length() / this.currentSpeed();
  }

  costTo(other: Segment, fromFraction?: number): number {
    const segmentEnd = this.endContaining(other);
    return this.cost() * (() => {
      if (fromFraction != null) {
        switch (segmentEnd) {
          case Segment.End.START: return fromFraction;
          case Segment.End.END: return 1 - fromFraction;
        }
      } else {
        return 0.5;
      }
    })();
  }

  neighbours(): Segment[] {
    return this.links.f.concat(this.links.b);
  }

  endContaining(segment: Segment): string | undefined {
    const startBackwards = this.startIsBackwards();
    if (this.links.b.indexOf(segment) !== -1) {
      return startBackwards ? Segment.End.START : Segment.End.END;
    } else if (this.links.f.indexOf(segment) !== -1) {
      return startBackwards ? Segment.End.END : Segment.End.START;
    } else {
      return undefined;
    }
  }

  linksForEndContaining(segment: Segment): Segment[] | undefined {
    if (this.links.b.indexOf(segment) !== -1) {
      return this.links.b;
    } else if (this.links.f.indexOf(segment) !== -1) {
      return this.links.f;
    } else {
      return undefined;
    }
  }

  split(point: math.Point, segment: Segment, segmentList: Segment[], qTree: Quadtree) {
    const startIsBackwards = this.startIsBackwards();
    const splitPart = segmentFactory.fromExisting(this);
    addSegment(splitPart, segmentList, qTree);
    splitPart.r.setEnd(point);
    this.r.setStart(point);
    splitPart.links.b = this.links.b.slice(0);
    splitPart.links.f = this.links.f.slice(0);

    const [firstSplit, secondSplit, fixLinks] = startIsBackwards
      ? [splitPart, this, splitPart.links.b]
      : [this, splitPart, splitPart.links.f];

    _.each(fixLinks, (link) => {
      let index = link.links.b.indexOf(this);
      if (index !== -1) {
        link.links.b[index] = splitPart;
      } else {
        index = link.links.f.indexOf(this);
        link.links.f[index] = splitPart;
      }
    }, this);

    firstSplit.links.f = [segment, secondSplit];
    secondSplit.links.b = [segment, firstSplit];
    segment.links.f.push(firstSplit, secondSplit);
  }
}

const segmentFactory = {
  fromExisting: (segment: Segment, t?: number, r?: { start: math.Point, end: math.Point }, q?: any) => {
    t = util.defaultFor(t, segment.t);
    r = util.defaultFor(r, segment.r);
    q = util.defaultFor(q, segment.q);
    return new Segment(r.start, r.end, t, q);
  },
  usingDirection: (start: math.Point, dir?: number, length?: number, t?: number, q?: any) => {
    dir = util.defaultFor(dir, 90);
    length = util.defaultFor(length, config.mapGeneration.DEFAULT_SEGMENT_LENGTH);
    const end = {
      x: start.x + length * math.sinDegrees(dir),
      y: start.y + length * math.cosDegrees(dir),
    };
    return new Segment(start, end, t!, q);
  },
};

const heatmap = {
  popOnRoad: function (r: { start: math.Point, end: math.Point }) {
    return (this.populationAt(r.start.x, r.start.y) + this.populationAt(r.end.x, r.end.y)) / 2;
  },
  populationAt: function (x: number, y: number): number {
    const value1 = (noise.simplex2(x / 10000, y / 10000) + 1) / 2;
    const value2 = (noise.simplex2(x / 20000 + 500, y / 20000 + 500) + 1) / 2;
    const value3 = (noise.simplex2(x / 20000 + 1000, y / 20000 + 1000) + 1) / 2;
    return Math.pow((value1 * value2 + value3) / 2, 2);
  },
};

function doRoadSegmentsIntersect(r1: { start: math.Point, end: math.Point }, r2: { start: math.Point, end: math.Point }) {
  return math.doLineSegmentsIntersect(r1.start, r1.end, r2.start, r2.end, true);
}

function localConstraints(segment: Segment, segments: Segment[], qTree: Quadtree, debugData: any): boolean {
  let action: { priority: number; func?: () => boolean; q: { [key: string]: any } } = { priority: 0, q: {} };

  const matches = qTree.retrieve(segment.collider.limits()!);

  for (const match of matches) {
    const other = (match as any).o as Segment;
    if (action.priority <= 4) {
      const intersection = doRoadSegmentsIntersect(segment.r, other.r);
      if (intersection) {
        if (action.q.t == null || intersection.t < action.q.t) {
          action.q.t = intersection.t;
          action.priority = 4;
          action.func = () => {
            if (util.minDegreeDifference(other.dir(), segment.dir()) < config.mapGeneration.MINIMUM_INTERSECTION_DEVIATION) {
              return false;
            }
            other.split(intersection, segment, segments, qTree);
            segment.r.setEnd(intersection);
            segment.q.severed = true;
            if (debugData) {
              debugData.intersections = debugData.intersections || [];
              debugData.intersections.push({ x: intersection.x, y: intersection.y });
            }
            return true;
          };
        }
      }
    }

    if (action.priority <= 3) {
      if (math.length(segment.r.end, other.r.end) <= config.mapGeneration.ROAD_SNAP_DISTANCE) {
        const point = other.r.end;
        action.priority = 3;
        action.func = () => {
          segment.r.setEnd(point);
          segment.q.severed = true;
          const links = other.startIsBackwards() ? other.links.f : other.links.b;
          if (_.some(links, (link) => (math.equalV(link.r.start, segment.r.end) && math.equalV(link.r.end, segment.r.start)) || (math.equalV(link.r.start, segment.r.start) && math.equalV(link.r.end, segment.r.end)))) {
            return false;
          }
          _.each(links, (link) => {
            link.linksForEndContaining(other)!.push(segment);
            segment.links.f.push(link);
          });
          links.push(segment);
          segment.links.f.push(other);
          if (debugData) {
            debugData.snaps = debugData.snaps || [];
            debugData.snaps.push({ x: point.x, y: point.y });
          }
          return true;
        };
      }
    }

    if (action.priority <= 2) {
      const { distance2, pointOnLine, lineProj2, length2 } = math.distanceToLine(segment.r.end, other.r.start, other.r.end);
      if (distance2 < config.mapGeneration.ROAD_SNAP_DISTANCE * config.mapGeneration.ROAD_SNAP_DISTANCE && lineProj2 >= 0 && lineProj2 <= length2) {
        const point = pointOnLine;
        action.priority = 2;
        action.func = () => {
          segment.r.setEnd(point);
          segment.q.severed = true;
          if (util.minDegreeDifference(other.dir(), segment.dir()) < config.mapGeneration.MINIMUM_INTERSECTION_DEVIATION) {
            return false;
          }
          other.split(point, segment, segments, qTree);
          if (debugData) {
            debugData.intersectionsRadius = debugData.intersectionsRadius || [];
            debugData.intersectionsRadius.push({ x: point.x, y: point.y });
          }
          return true;
        };
      }
    }
  }

  if (action.func) {
    return action.func();
  }
  return true;
}

const globalGoals = {
  generate: (previousSegment: Segment): Segment[] => {
    const newBranches: Segment[] = [];
    if (!previousSegment.q.severed) {
      const template = (direction: number, length: number, t: number, q: any) => segmentFactory.usingDirection(previousSegment.r.end, direction, length, t, q);
      const templateContinue = _.partialRight(template, previousSegment.length(), 0, previousSegment.q);
      const templateBranch = _.partialRight(template, config.mapGeneration.DEFAULT_SEGMENT_LENGTH, previousSegment.q.highway ? config.mapGeneration.NORMAL_BRANCH_TIME_DELAY_FROM_HIGHWAY : 0);

      const continueStraight = templateContinue(previousSegment.dir());
      const straightPop = heatmap.popOnRoad(continueStraight.r);

      if (previousSegment.q.highway) {
        const randomStraight = templateContinue(previousSegment.dir() + config.mapGeneration.RANDOM_STRAIGHT_ANGLE());
        const randomPop = heatmap.popOnRoad(randomStraight.r);
        let roadPop;
        if (randomPop > straightPop) {
          newBranches.push(randomStraight);
          roadPop = randomPop;
        } else {
          newBranches.push(continueStraight);
          roadPop = straightPop;
        }
        if (roadPop > config.mapGeneration.HIGHWAY_BRANCH_POPULATION_THRESHOLD) {
          if (Math.random() < config.mapGeneration.HIGHWAY_BRANCH_PROBABILITY) {
            newBranches.push(templateContinue(previousSegment.dir() - 90 + config.mapGeneration.RANDOM_BRANCH_ANGLE()));
          } else if (Math.random() < config.mapGeneration.HIGHWAY_BRANCH_PROBABILITY) {
            newBranches.push(templateContinue(previousSegment.dir() + 90 + config.mapGeneration.RANDOM_BRANCH_ANGLE()));
          }
        }
      } else if (straightPop > config.mapGeneration.NORMAL_BRANCH_POPULATION_THRESHOLD) {
        newBranches.push(continueStraight);
      }

      if (straightPop > config.mapGeneration.NORMAL_BRANCH_POPULATION_THRESHOLD) {
        if (Math.random() < config.mapGeneration.DEFAULT_BRANCH_PROBABILITY) {
          newBranches.push(templateBranch(previousSegment.dir() - 90 + config.mapGeneration.RANDOM_BRANCH_ANGLE()));
        } else if (Math.random() < config.mapGeneration.DEFAULT_BRANCH_PROBABILITY) {
          newBranches.push(templateBranch(previousSegment.dir() + 90 + config.mapGeneration.RANDOM_BRANCH_ANGLE()));
        }
      }
    }

    for (const branch of newBranches) {
      branch.setupBranchLinks = function () {
        _.each(previousSegment.links.f, function (this: Segment, link: Segment) {
          this.links.b.push(link);
          link.linksForEndContaining(previousSegment)!.push(this);
        }, this);
        previousSegment.links.f.push(this);
        this.links.b.push(previousSegment);
      };
    }
    return newBranches;
  }
};

function addSegment(segment: Segment, segmentList: Segment[], qTree: Quadtree) {
  segmentList.push(segment);
  qTree.insert(segment.collider.limits()!);
}

export function generate(seed: number) {
  const debugData: any = {};
  (Math as any).seedrandom(seed);
  noise.seed(Math.random());

  const priorityQ: Segment[] = [];
  (() => {
    const rootSegment = new Segment({ x: 0, y: 0 }, { x: config.mapGeneration.HIGHWAY_SEGMENT_LENGTH, y: 0 }, 0, { highway: true });
    const oppositeDirection = segmentFactory.fromExisting(rootSegment);
    const newEnd = { x: rootSegment.r.start.x - config.mapGeneration.HIGHWAY_SEGMENT_LENGTH, y: oppositeDirection.r.end.y };
    oppositeDirection.r.setEnd(newEnd);
    oppositeDirection.links.b.push(rootSegment);
    rootSegment.links.b.push(oppositeDirection);
    priorityQ.push(rootSegment);
    priorityQ.push(oppositeDirection);
  })();

  const segments: Segment[] = [];
  const qTree = new Quadtree(config.mapGeneration.QUADTREE_PARAMS, config.mapGeneration.QUADTREE_MAX_OBJECTS, config.mapGeneration.QUADTREE_MAX_LEVELS);

  while (priorityQ.length > 0 && segments.length < config.mapGeneration.SEGMENT_COUNT_LIMIT) {
    let minT: number | undefined = undefined;
    let minT_i = 0;
    _.each(priorityQ, (segment, i) => {
      if (minT === undefined || segment.t < minT) {
        minT = segment.t;
        minT_i = i;
      }
    });

    const minSegment = priorityQ.splice(minT_i, 1)[0];
    const accepted = localConstraints(minSegment, segments, qTree, debugData);

    if (accepted) {
      if (minSegment.setupBranchLinks) {
        minSegment.setupBranchLinks();
      }
      addSegment(minSegment, segments, qTree);
      _.each(globalGoals.generate(minSegment), (newSegment) => {
        newSegment.t = minSegment.t + 1 + newSegment.t;
        priorityQ.push(newSegment);
      });
    }
  }

  let id = 0;
  for (const segment of segments) {
    segment.id = id++;
  }

  console.log(`${segments.length} segments generated.`);
  return { segments, qTree, heatmap, debugData };
}
