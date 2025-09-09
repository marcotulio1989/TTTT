// A custom HashMap implementation from the original source.
// It seems to be a simple hash map with an optional linked-list implementation for iteration.
// For simplicity, I'm porting the basic functionality.

export class HashMap<K, V> {
  private _data: { [key: string]: { key: K, value: V } } = {};
  private _keys: K[] = [];

  private hash(key: K): string {
    if (typeof key === 'object' && key !== null) {
      return (key as any).__hash || ((key as any).__hash = ++HashMap.hashCounter);
    }
    return `${typeof key} ${key}`;
  }

  static hashCounter = 0;

  get(key: K): V | undefined {
    const item = this._data[this.hash(key)];
    return item === undefined ? undefined : item.value;
  }

  put(key: K, value: V): this {
    const hash = this.hash(key);
    if (this._data[hash] === undefined) {
      this._keys.push(key);
    }
    this._data[hash] = { key: key, value: value };
    return this;
  }

  remove(key: K): this {
    const hash = this.hash(key);
    const item = this._data[hash];

    if (item !== undefined) {
      const keyIndex = this._keys.indexOf(key);
      if (keyIndex > -1) {
        this._keys.splice(keyIndex, 1);
      }
      delete this._data[hash];
    }

    return this;
  }

  keys(): K[] {
    return this._keys;
  }

  values(): V[] {
    return this._keys.map(key => this.get(key)!);
  }

  get size(): number {
    return this._keys.length;
  }
}
