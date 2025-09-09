import _ from 'lodash';
import * as math from './math';
import * as util from './util';

export enum CollisionObjectType {
  RECT = "rect",
  LINE = "line",
  CIRCLE = "circle",
}

export interface RectCollisionProperties {
  corners: math.Point[];
}

export interface LineCollisionProperties {
  start: math.Point;
  end: math.Point;
  width: number;
}

export interface CircleCollisionProperties {
  center: math.Point;
  radius: number;
}

export type CollisionProperties = RectCollisionProperties | LineCollisionProperties | CircleCollisionProperties;

export class CollisionObject {
  o: any;
  collisionType: CollisionObjectType;
  collisionProperties: CollisionProperties;
  collisionRevision: number;
  limitsRevision: number | undefined;
  cachedLimits: { x: number; y: number; width: number; height: number; o: any; } | undefined;

  constructor(o: any, collisionType: CollisionObjectType, collisionProperties: CollisionProperties) {
    this.o = o;
    this.collisionType = collisionType;
    this.collisionProperties = collisionProperties;
    this.collisionRevision = 0;
    this.limitsRevision = undefined;
    this.cachedLimits = undefined;
  }

  updateCollisionProperties(props: Partial<CollisionProperties>) {
    this.collisionRevision++;
    this.collisionProperties = _.assign(this.collisionProperties, props);
  }

  limits() {
    if (this.collisionRevision !== this.limitsRevision) {
      this.limitsRevision = this.collisionRevision;
      this.cachedLimits = (() => {
        switch (this.collisionType) {
          case CollisionObjectType.RECT:
            const rectProps = this.collisionProperties as RectCollisionProperties;
            const minX = _.minBy(rectProps.corners, 'x')!.x;
            const minY = _.minBy(rectProps.corners, 'y')!.y;
            return {
              x: minX,
              y: minY,
              width: _.maxBy(rectProps.corners, 'x')!.x - minX,
              height: _.maxBy(rectProps.corners, 'y')!.y - minY,
              o: this.o,
            };
          case CollisionObjectType.LINE:
            const lineProps = this.collisionProperties as LineCollisionProperties;
            return {
              x: Math.min(lineProps.start.x, lineProps.end.x),
              y: Math.min(lineProps.start.y, lineProps.end.y),
              width: Math.abs(lineProps.start.x - lineProps.end.x),
              height: Math.abs(lineProps.start.y - lineProps.end.y),
              o: this.o,
            };
          case CollisionObjectType.CIRCLE:
            const circleProps = this.collisionProperties as CircleCollisionProperties;
            return {
              x: circleProps.center.x - circleProps.radius,
              y: circleProps.center.y - circleProps.radius,
              width: circleProps.radius * 2,
              height: circleProps.radius * 2,
              o: this.o,
            };
        }
      })();
    }
    return this.cachedLimits;
  }

  collide(other: CollisionObject): boolean | math.Point {
    const objLimits = this.limits();
    const otherLimits = other.limits();

    if (objLimits && otherLimits &&
      (objLimits.x + objLimits.width < otherLimits.x || otherLimits.x + otherLimits.width < objLimits.x) &&
      (objLimits.y + objLimits.height < otherLimits.y || otherLimits.y + otherLimits.height < objLimits.y)) {
      return false;
    }

    switch (this.collisionType) {
      case CollisionObjectType.CIRCLE:
        const circleProps = this.collisionProperties as CircleCollisionProperties;
        switch (other.collisionType) {
          case CollisionObjectType.RECT:
            return this.rectCircleCollision(other.collisionProperties as RectCollisionProperties, circleProps);
        }
        break;
      case CollisionObjectType.RECT:
        const rectProps = this.collisionProperties as RectCollisionProperties;
        switch (other.collisionType) {
          case CollisionObjectType.RECT:
            return this.rectRectIntersection(rectProps, other.collisionProperties as RectCollisionProperties);
          case CollisionObjectType.LINE:
            return this.rectRectIntersection(rectProps, this.rectPropsFromLine(other.collisionProperties as LineCollisionProperties));
          case CollisionObjectType.CIRCLE:
            return this.rectCircleCollision(rectProps, other.collisionProperties as CircleCollisionProperties);
        }
        break;
      case CollisionObjectType.LINE:
        const lineProps = this.collisionProperties as LineCollisionProperties;
        switch (other.collisionType) {
          case CollisionObjectType.RECT:
            return this.rectRectIntersection(this.rectPropsFromLine(lineProps), other.collisionProperties as RectCollisionProperties);
          case CollisionObjectType.LINE:
            return this.rectRectIntersection(this.rectPropsFromLine(lineProps), this.rectPropsFromLine(other.collisionProperties as LineCollisionProperties));
        }
    }
    return false;
  }

  rectCircleCollision(rectProps: RectCollisionProperties, circleProps: CircleCollisionProperties): boolean {
    const corners = rectProps.corners;
    for (let i = 0; i < corners.length; i++) {
      if (math.length2(corners[i], circleProps.center) <= circleProps.radius * circleProps.radius) {
        return true;
      }
    }

    for (let i = 0; i < corners.length; i++) {
      const start = corners[i];
      const end = corners[(i + 1) % corners.length];
      const { distance2, lineProj2, length2 } = math.distanceToLine(circleProps.center, start, end);
      if (lineProj2 > 0 && lineProj2 < length2 && distance2 <= circleProps.radius * circleProps.radius) {
        return true;
      }
    }

    const axes = [math.subtractPoints(corners[3], corners[0]), math.subtractPoints(corners[3], corners[2])];
    const projections = [math.project(math.subtractPoints(circleProps.center, corners[0]), axes[0]), math.project(math.subtractPoints(circleProps.center, corners[2]), axes[1])];

    if (projections[0].dotProduct < 0 || math.lengthV2(projections[0].projected) > math.lengthV2(axes[0]) || projections[1].dotProduct < 0 || math.lengthV2(projections[1].projected) > math.lengthV2(axes[1])) {
      return false;
    }
    return true;
  }

  rectPropsFromLine(lineProps: LineCollisionProperties): RectCollisionProperties {
    const dir = math.subtractPoints(lineProps.end, lineProps.start);
    const perpDir = { x: -dir.y, y: dir.x };
    const halfWidthPerpDir = math.multVScalar(perpDir, 0.5 * lineProps.width / math.lengthV(perpDir));
    return {
      corners: [
        math.addPoints(lineProps.start, halfWidthPerpDir),
        math.subtractPoints(lineProps.start, halfWidthPerpDir),
        math.subtractPoints(lineProps.end, halfWidthPerpDir),
        math.addPoints(lineProps.end, halfWidthPerpDir)
      ]
    };
  }

  rectRectIntersection(rectAProps: RectCollisionProperties, rectBProps: RectCollisionProperties): boolean | math.Point {
    const cA = rectAProps.corners;
    const cB = rectBProps.corners;
    const axes = [
      math.subtractPoints(cA[3], cA[0]),
      math.subtractPoints(cA[3], cA[2]),
      math.subtractPoints(cB[0], cB[1]),
      math.subtractPoints(cB[0], cB[3])
    ];

    const axisOverlaps: math.Point[] = [];

    for (const axis of axes) {
      const projectedVectorsA = cA.map(corner => math.project(corner, axis).projected);
      const projectedVectorsB = cB.map(corner => math.project(corner, axis).projected);

      const positionsOnAxisA = projectedVectorsA.map(v => math.dotProduct(v, axis));
      const positionsOnAxisB = projectedVectorsB.map(v => math.dotProduct(v, axis));

      const [maxA, maxA_i] = util.extendedMax(positionsOnAxisA);
      const [minA, minA_i] = util.extendedMin(positionsOnAxisA);
      const [maxB, maxB_i] = util.extendedMax(positionsOnAxisB);
      const [minB, minB_i] = util.extendedMin(positionsOnAxisB);

      if (maxA! < minB! || maxB! < minA!) {
        return false;
      } else {
        const diff1 = math.subtractPoints(projectedVectorsA[maxA_i], projectedVectorsB[minB_i]);
        const diff2 = math.subtractPoints(projectedVectorsB[maxB_i], projectedVectorsA[minA_i]);
        if (math.lengthV2(diff1) < math.lengthV2(diff2)) {
          axisOverlaps.push(diff1);
        } else {
          axisOverlaps.push(math.multVScalar(diff2, -1));
        }
      }
    }

    const minVector = _.minBy(axisOverlaps, v => math.lengthV2(v));
    return math.multVScalar(minVector!, -1);
  }
}
