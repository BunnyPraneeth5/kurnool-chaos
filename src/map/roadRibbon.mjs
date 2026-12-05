const MAX_MITER = 2.5;

export function roadSectionCount(a, b) {
  // Sample every 16 m to follow the 20 m terrain grid.
  return Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 16));
}

/** Left-side offset (unit normal times miter scale) at each point of a polyline. */
export function roadOffsets(pts) {
  const n = pts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    let n0x = 0, n0z = 0, n1x = 0, n1z = 0;
    if (i > 0) {
      const dx = pts[i][0] - prev[0], dz = pts[i][1] - prev[1];
      const l = Math.hypot(dx, dz) || 1;
      n0x = -dz / l;
      n0z = dx / l;
    }
    if (i < n - 1) {
      const dx = next[0] - pts[i][0], dz = next[1] - pts[i][1];
      const l = Math.hypot(dx, dz) || 1;
      n1x = -dz / l;
      n1z = dx / l;
    }
    if (i === 0) {
      n0x = n1x;
      n0z = n1z;
    }
    if (i === n - 1) {
      n1x = n0x;
      n1z = n0z;
    }
    let mx = n0x + n1x, mz = n0z + n1z;
    const ml = Math.hypot(mx, mz);
    if (ml < 1e-6) {
      out.push([n1x, n1z]);
      continue;
    }
    mx /= ml;
    mz /= ml;
    const cos = mx * n1x + mz * n1z;
    const scale = Math.min(MAX_MITER, 1 / Math.max(cos, 1e-3));
    out.push([mx * scale, mz * scale]);
  }
  return out;
}
