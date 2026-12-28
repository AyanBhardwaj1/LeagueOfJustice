// League of Justice: procedural unit meshes for instanced primitives. Owner: render.
// Built once at startup.

/**
 * "Blob" mesh: a spherified cube whose face midlines are duplicated into zero-width strips.
 * Per vertex: aN (unit sphere direction) and aIn (inner box corner sign, -1/+1 per axis).
 * In the shader: ellipsoid = aN * halfSize; rounded box = aIn * (halfSize - r) + aN * r
 * (the zero-width strips stretch into the flat faces and edges). One mesh, two shapes.
 * @param {number} n even number of cells per face edge
 */
export function buildBlobMesh(n) {
  const cols = n + 2; // duplicated midline
  const verts = [];
  const idx = [];
  const faces = [
    [0, 1, 2, 1], [0, 1, 2, -1], // k=x
    [1, 2, 0, 1], [1, 2, 0, -1], // k=y
    [2, 0, 1, 1], [2, 0, 1, -1], // k=z
  ];
  const tOf = (c) => (c <= n / 2 ? -1 + 2 * c / n : -1 + 2 * (c - 1) / n);
  const sOf = (c) => (c <= n / 2 ? -1 : 1);
  for (const [k, i, j, s] of faces) {
    const base = verts.length / 6;
    for (let b = 0; b < cols; b++) {
      for (let a = 0; a < cols; a++) {
        const q = [0, 0, 0];
        q[k] = s; q[i] = tOf(a); q[j] = tOf(b);
        // spherified cube mapping (more even than plain normalize)
        const x = q[0], y = q[1], z = q[2];
        const nx = x * Math.sqrt(Math.max(0, 1 - y * y / 2 - z * z / 2 + y * y * z * z / 3));
        const ny = y * Math.sqrt(Math.max(0, 1 - z * z / 2 - x * x / 2 + z * z * x * x / 3));
        const nz = z * Math.sqrt(Math.max(0, 1 - x * x / 2 - y * y / 2 + x * x * y * y / 3));
        const l = Math.hypot(nx, ny, nz) || 1;
        const inn = [0, 0, 0];
        inn[k] = s; inn[i] = sOf(a); inn[j] = sOf(b);
        verts.push(nx / l, ny / l, nz / l, inn[0], inn[1], inn[2]);
      }
    }
    for (let b = 0; b < cols - 1; b++) {
      for (let a = 0; a < cols - 1; a++) {
        const v0 = base + b * cols + a, v1 = v0 + 1, v2 = v0 + cols, v3 = v2 + 1;
        // decide winding from the face normal: (i x j) . k-axis * s
        const cr = cross3(axis(i), axis(j));
        const outward = cr[k] * s > 0;
        if (outward) idx.push(v0, v1, v3, v0, v3, v2);
        else idx.push(v0, v3, v1, v0, v2, v3);
      }
    }
  }
  return { verts: new Float32Array(verts), idx: new Uint16Array(idx), stride: 24, tris: idx.length / 3 };
}

function axis(i) { const a = [0, 0, 0]; a[i] = 1; return a; }
function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

/**
 * Capsule mesh: UV sphere around +Y with a duplicated equator. aEnd = 0 for the lower half (end A),
 * 1 for the upper half (end B); the zero-height equator strip becomes the tapered cylinder.
 */
export function buildCapsuleMesh(seg, rings) {
  const verts = [];
  const idx = [];
  const rows = [];
  // lower hemisphere: lat -90..0, upper: 0..90; equator twice
  for (let r = 0; r <= rings; r++) rows.push([-Math.PI / 2 + (Math.PI / 2) * (r / rings), 0]);
  for (let r = 0; r <= rings; r++) rows.push([(Math.PI / 2) * (r / rings), 1]);
  for (let r = 0; r < rows.length; r++) {
    const [lat, end] = rows[r];
    const cy = Math.sin(lat), cr = Math.cos(lat);
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      verts.push(Math.cos(a) * cr, cy, -Math.sin(a) * cr, end);
    }
  }
  const w = seg + 1;
  for (let r = 0; r < rows.length - 1; r++) {
    for (let s = 0; s < seg; s++) {
      const v0 = r * w + s, v1 = v0 + 1, v2 = v0 + w, v3 = v2 + 1;
      // outward winding (checked: going up in y and around with -sin for z gives CCW from outside)
      idx.push(v0, v1, v3, v0, v3, v2);
    }
  }
  return { verts: new Float32Array(verts), idx: new Uint16Array(idx), stride: 16, tris: idx.length / 3 };
}

/** Check a mesh's winding numerically: returns the fraction of non-degenerate triangles facing outward. */
export function windingScore(verts, stride, idx) {
  const f = stride / 4;
  let good = 0, total = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * f, b = idx[t + 1] * f, c = idx[t + 2] * f;
    const ux = verts[b] - verts[a], uy = verts[b + 1] - verts[a + 1], uz = verts[b + 2] - verts[a + 2];
    const vx = verts[c] - verts[a], vy = verts[c + 1] - verts[a + 1], vz = verts[c + 2] - verts[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) continue;
    total++;
    const cx = verts[a] + verts[b] + verts[c], cy = verts[a + 1] + verts[b + 1] + verts[c + 1], cz = verts[a + 2] + verts[b + 2] + verts[c + 2];
    if (nx * cx + ny * cy + nz * cz > 0) good++;
  }
  return total ? good / total : 0;
}
