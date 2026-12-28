// League of Justice: per-frame instance batches for the two instanced primitives. Owner: render.
// Preallocated; push* functions write floats and never allocate.

export const BLOB_FLOATS = 20;  // iC(4) iX(4) iY(4) iZ(4) iCol(4)
export const CAPS_FLOATS = 20;  // iA(4) iB(4) iRef(4) iCol(4) iExt(4)

export function createBatch(max, floats) {
  return { data: new Float32Array(max * floats), n: 0, max, floats };
}

/**
 * Oriented blob. Axes are unit vectors (x, y, z) scaled here by half sizes (sx, sy, sz).
 * bevel > 0 makes a rounded box with that edge radius; 0 makes an ellipsoid.
 * The axes must be right-handed (mirroring is fixed by the caller).
 */
export function pushBlob(B, cx, cy, cz, bevel,
  xx, xy, xz, sx, yx, yy, yz, sy, zx, zy, zz, sz,
  mat, slot, emissive, r, g, b, gloss) {
  if (B.n >= B.max) return;
  const d = B.data, o = B.n * 20;
  d[o] = cx; d[o + 1] = cy; d[o + 2] = cz; d[o + 3] = bevel;
  d[o + 4] = xx * sx; d[o + 5] = xy * sx; d[o + 6] = xz * sx; d[o + 7] = mat;
  d[o + 8] = yx * sy; d[o + 9] = yy * sy; d[o + 10] = yz * sy; d[o + 11] = slot;
  d[o + 12] = zx * sz; d[o + 13] = zy * sz; d[o + 14] = zz * sz; d[o + 15] = emissive;
  d[o + 16] = r; d[o + 17] = g; d[o + 18] = b; d[o + 19] = gloss;
  B.n++;
}

/** Axis-aligned blob (stage props, wall blocks, debris without spin). */
export function pushBox(B, cx, cy, cz, hx, hy, hz, bevel, mat, r, g, b, gloss) {
  pushBlob(B, cx, cy, cz, bevel, 1, 0, 0, hx, 0, 1, 0, hy, 0, 0, 1, hz, mat, -1, 0, r, g, b, gloss);
}

export function pushCapsule(C, ax, ay, az, ra, bx, by, bz, rb, rx, ry, rz, slot, r, g, b, gloss, emissive, mat) {
  if (C.n >= C.max) return;
  const d = C.data, o = C.n * 20;
  d[o] = ax; d[o + 1] = ay; d[o + 2] = az; d[o + 3] = ra;
  d[o + 4] = bx; d[o + 5] = by; d[o + 6] = bz; d[o + 7] = rb;
  d[o + 8] = rx; d[o + 9] = ry; d[o + 10] = rz; d[o + 11] = slot;
  d[o + 12] = r; d[o + 13] = g; d[o + 14] = b; d[o + 15] = gloss;
  d[o + 16] = emissive; d[o + 17] = mat; d[o + 18] = 0; d[o + 19] = 0;
  C.n++;
}
