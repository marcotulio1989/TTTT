import { PriorityQueue } from './lib/PriorityQueue';
import { HashMap } from './lib/HashMap';
import { Segment } from './mapgen';

export class PathLocation {
  constructor(public o: Segment, public fraction: number) {}
}

function cost(current: Segment, next: Segment, start: PathLocation, end: PathLocation): number {
  let currentFraction: number | undefined = undefined;
  let nextFraction: number | undefined = undefined;

  if (start.o === end.o) {
    const fraction = Math.abs(start.fraction - end.fraction);
    return fraction * current.cost();
  } else {
    if (current === start.o) {
      currentFraction = start.fraction;
    }
    if (next === end.o) {
      nextFraction = end.fraction;
    }
  }
  return current.costTo(next, currentFraction) + next.costTo(current, nextFraction);
}

export const astar = {
  find: function (start: PathLocation, end: PathLocation): Segment[] {
    const frontier = new PriorityQueue<Segment>();
    frontier.put(start.o, 0);

    const came_from = new HashMap<Segment, Segment | null>();
    came_from.put(start.o, null);

    const cost_so_far = new HashMap<Segment, number>();
    cost_so_far.put(start.o, 0);

    let current: Segment | undefined;
    while (frontier.length() > 0) {
      current = frontier.get();
      if (current === end.o) {
        break;
      }

      if (current) {
        for (const next of current.neighbours()) {
          const new_cost = cost_so_far.get(current)! + cost(current, next, start, end);
          if (cost_so_far.get(next) === undefined || new_cost < cost_so_far.get(next)!) {
            cost_so_far.put(next, new_cost);
            const priority = new_cost;
            frontier.put(next, priority);
            came_from.put(next, current);
          }
        }
      }
    }

    console.log("path cost: " + (cost_so_far.get(end.o)));

    let path: Segment[] = [];
    let path_current = end.o;
    while (path_current !== start.o) {
      path.unshift(path_current);
      path_current = came_from.get(path_current)!;
    }
    path.unshift(start.o);
    return path;
  },
};
