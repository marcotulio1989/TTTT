import _ from 'lodash';

interface PriorityQueueItem<T> {
  item: T;
  priority: number;
}

export class PriorityQueue<T> {
  private list: PriorityQueueItem<T>[] = [];

  put(item: T, priority: number): void {
    const newPair: PriorityQueueItem<T> = {
      item: item,
      priority: priority,
    };

    const index = _.findIndex(this.list, (pair) => pair.priority > newPair.priority);

    if (index === -1) {
      this.list.push(newPair);
    } else {
      this.list.splice(index, 0, newPair);
    }
  }

  get(): T | undefined {
    const pair = this.list.shift();
    return pair ? pair.item : undefined;
  }

  length(): number {
    return this.list.length;
  }
}
