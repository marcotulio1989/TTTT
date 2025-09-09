import _ from 'lodash';

export function defaultFor<T>(arg: T | undefined, val: T, deep?: boolean): T {
  const argCopy = deep ? _.cloneDeep(arg) : arg;
  const valCopy = deep ? _.cloneDeep(val) : val;
  if (typeof arg !== 'undefined') {
    return argCopy as T;
  } else {
    return valCopy;
  }
}

export function joinArrayGeneric<T>(array: T[], joinElement: T): T[] {
  const copy = array.slice(0);
  for (let i = 1; i < copy.length * 2 - 1; i += 2) {
    copy.splice(i, 0, joinElement);
  }
  return copy;
}

export function addArrayPushListener<T>(array: T[], callback: () => void): void {
  const oldPush = array.push;
  array.push = function (...items: T[]): number {
    const result = oldPush.apply(this, items);
    callback();
    return result;
  };
}

export function minDegreeDifference(d1: number, d2: number): number {
  const diff = Math.abs(d1 - d2) % 180;
  return Math.min(diff, Math.abs(diff - 180));
}

export function extendedMin<T>(collection: T[], selector?: (obj: T) => any): [T | undefined, number] {
  if (!selector) {
    selector = (obj: T) => obj;
  }
  let minObj: T | undefined = undefined;
  let minObj_i = 0;
  _.each(collection, (obj, i) => {
    if (minObj === undefined || selector!(obj) < selector!(minObj)) {
      minObj = obj;
      minObj_i = i;
    }
  });
  return [minObj, minObj_i];
}

export function extendedMax<T>(collection: T[], selector?: (obj: T) => any): [T | undefined, number] {
  if (!selector) {
    selector = (obj: T) => obj;
  }
  let maxObj: T | undefined = undefined;
  let maxObj_i = 0;
  _.each(collection, (obj, i) => {
    if (maxObj === undefined || selector!(obj) > selector!(maxObj)) {
      maxObj = obj;
      maxObj_i = i;
    }
  });
  return [maxObj, maxObj_i];
}
