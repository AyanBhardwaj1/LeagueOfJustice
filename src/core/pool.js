// Tiny allocation-free pools and rings. Create everything up front (outside a round);
// acquire/release/clear never allocate. Node-safe.

// Object pool: createPool(() => ({ x: 0, y: 0 }), 64)
// const o = pool.acquire(); ... pool.release(o);  Iterate live items with pool.items[0..pool.count).
export function createPool(make, size) {
  const items = new Array(size);
  for (let i = 0; i < size; i++) { items[i] = make(i); items[i]._pool = i; }
  const pool = {
    items,          // items[0..count) are live, the rest are free
    count: 0,
    size,
    acquire() {
      if (pool.count >= size) return null;   // full: caller decides (skip the effect, never grow mid-round)
      return items[pool.count++];
    },
    release(obj) {
      const i = obj._pool;
      if (i >= pool.count) return;           // already free
      const last = pool.count - 1;
      const other = items[last];
      items[i] = other; other._pool = i;
      items[last] = obj; obj._pool = last;
      pool.count = last;
    },
    clear() { pool.count = 0; },
  };
  return pool;
}

// Fixed-size ring of numbers (Float64Array by default). push() overwrites the oldest.
export function createRing(size, Type = Float64Array) {
  const ring = {
    data: new Type(size),
    size,
    head: 0,     // next write index
    count: 0,
    push(v) {
      ring.data[ring.head] = v;
      ring.head = (ring.head + 1) % size;
      if (ring.count < size) ring.count++;
    },
    // i = 0 is the newest value, i = count-1 the oldest.
    get(i) { return ring.data[(ring.head - 1 - i + size * 2) % size]; },
    clear() { ring.head = 0; ring.count = 0; },
  };
  return ring;
}

// Event record buffer with the same layout as the sim's m.events: { count, data: Int32Array(8 * n) }.
// append(src) copies a whole event ring in without allocating; drops records past capacity.
export const EVENT_STRIDE = 8;
export function createEventBuffer(capacity) {
  const buf = {
    count: 0,
    capacity,
    dropped: 0,
    data: new Int32Array(EVENT_STRIDE * capacity),
    clear() { buf.count = 0; buf.dropped = 0; },
    append(src) {
      if (!src) return;
      const n = src.count | 0;
      const room = capacity - buf.count;
      const take = n < room ? n : room;
      // plain loop: subarray() would allocate a view every step
      const s = src.data, d = buf.data, o = buf.count * EVENT_STRIDE, len = take * EVENT_STRIDE;
      for (let i = 0; i < len; i++) d[o + i] = s[i];
      buf.count += take > 0 ? take : 0;
      buf.dropped += n - take;
    },
  };
  return buf;
}
