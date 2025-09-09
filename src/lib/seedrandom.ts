/*
Copyright 2014 David Bau.

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
*/

export function seedrandom(seed: any, options?: any, callback?: any) {
  const width = 256;
  const chunks = 6;
  const digits = 52;
  const startdenom = Math.pow(width, chunks);
  const significance = Math.pow(2, digits);
  const overflow = significance * 2;
  const mask = width - 1;

  let key: any[] = [];
  options = (options === true) ? { entropy: true } : (options || {});

  const shortseed = mixkey(flatten(
    options.entropy ? [seed, tostring(pool)] :
      (seed == null) ? autoseed() : seed, 3), key);

  const arc4 = new ARC4(key);

  const prng = function () {
    let n = arc4.g(chunks);
    let d = startdenom;
    let x = 0;
    while (n < significance) {
      n = (n + x) * width;
      d *= width;
      x = arc4.g(1);
    }
    while (n >= overflow) {
      n /= 2;
      d /= 2;
      x >>>= 1;
    }
    return (n + x) / d;
  };

  prng.int32 = function () { return arc4.g(4) | 0; }
  prng.quick = function () { return arc4.g(4) / 0x100000000; }
  prng.double = prng;

  mixkey(tostring(arc4.S), pool);

  return (options.pass || callback ||
    function (prng: any, seed: any, is_math_call: any, state: any) {
      if (state) {
        if (state.S) { copy(state, arc4); }
        prng.state = function () { return copy(arc4, {}); }
      }
      if (is_math_call) { (Math as any)['random'] = prng; return seed; }
      else return prng;
    })(
      prng,
      shortseed,
      'global' in options ? options.global : (this == Math),
      options.state);
}

class ARC4 {
  i: number;
  j: number;
  S: any[];

  constructor(key: any[]) {
    let t, keylen = key.length,
      me = this, i = 0, j = me.i = me.j = 0, s = me.S = [];

    if (!keylen) { key = [keylen++]; }

    while (i < 256) {
      s[i] = i++;
    }
    for (i = 0; i < 256; i++) {
      s[i] = s[j = mask & (j + key[i % keylen] + (t = s[i]))];
      s[j] = t;
    }

    (me.g)(256);
  }

  g(count: number) {
    let t, r = 0,
      i = this.i, j = this.j, s = this.S;
    while (count--) {
      t = s[i = mask & (i + 1)];
      r = r * 256 + s[mask & ((s[i] = s[j = mask & (j + t)]) + (s[j] = t))];
    }
    this.i = i; this.j = j;
    return r;
  }
}

function copy(f: any, t: any) {
  t.i = f.i;
  t.j = f.j;
  t.S = f.S.slice();
  return t;
};

function flatten(obj: any, depth: any) {
  let result: any[] = [], typ = (typeof obj), prop;
  if (depth && typ == 'object') {
    for (prop in obj) {
      try { result.push(flatten(obj[prop], depth - 1)); } catch (e) { }
    }
  }
  return (result.length ? result : typ == 'string' ? obj : obj + '\0');
}

function mixkey(seed: any, key: any) {
  let stringseed = seed + '', smear, j = 0;
  while (j < stringseed.length) {
    key[mask & j] =
      mask & ((smear ^= key[mask & j] * 19) + stringseed.charCodeAt(j++));
  }
  return tostring(key);
}

function autoseed() {
  try {
    const out = new Uint8Array(256);
    (globalThis.crypto || (globalThis as any).msCrypto).getRandomValues(out);
    return tostring(out);
  } catch (e) {
    const browser = (globalThis as any).navigator,
      plugins = browser && browser.plugins;
    return [+new Date, globalThis, plugins, globalThis.screen, tostring(pool)];
  }
}

function tostring(a: any) {
  return String.fromCharCode.apply(0, a);
}

const pool: any[] = [];
const mask = 255;
mixkey(Math.random(), pool);
