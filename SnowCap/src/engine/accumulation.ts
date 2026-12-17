export const COLUMN_WIDTH = 4;
export const MAX_DRIP_DEPTH = 8;
export const MAX_SLOPE = 1.8;

export interface Heightmap {
  readonly columns: Float32Array;
  readonly maxDepth: number;
  readonly seed: number;
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function applyTaperAndClamp(columns: Float32Array, maxDepth: number): void {
  const n = columns.length;
  if (n === 0) return;
  const safeMax = Math.max(0, maxDepth);

  // Taper ends proportionally to MAX_SLOPE so edges slope gently without cliffs.
  for (let i = 0; i < n; i++) {
    const distFromEdge = Math.min(i, n - 1 - i);
    const edgeCap = (distFromEdge + 0.7) * MAX_SLOPE;
    const cap = Math.min(safeMax, edgeCap);
    const v = columns[i] ?? 0;
    columns[i] = clamp(v, 0, cap);
  }
}

function relaxAngleOfRepose(
  columns: Float32Array,
  maxDepth: number,
  passes?: number
): void {
  const n = columns.length;
  if (n <= 1) {
    applyTaperAndClamp(columns, maxDepth);
    return;
  }

  const totalPasses = passes ?? Math.min(16, Math.max(6, Math.ceil(n / 2)));

  for (let p = 0; p < totalPasses; p++) {
    let moved = false;
    for (let i = 0; i < n - 1; i++) {
      const a = columns[i] ?? 0;
      const b = columns[i + 1] ?? 0;
      const diff = a - b;
      if (diff > MAX_SLOPE) {
        const flow = (diff - MAX_SLOPE) * 0.5;
        columns[i] = a - flow;
        columns[i + 1] = b + flow;
        moved = true;
      } else if (diff < -MAX_SLOPE) {
        const flow = (-diff - MAX_SLOPE) * 0.5;
        columns[i] = a + flow;
        columns[i + 1] = b - flow;
        moved = true;
      }
    }
    for (let i = n - 2; i >= 0; i--) {
      const a = columns[i] ?? 0;
      const b = columns[i + 1] ?? 0;
      const diff = a - b;
      if (diff > MAX_SLOPE) {
        const flow = (diff - MAX_SLOPE) * 0.5;
        columns[i] = a - flow;
        columns[i + 1] = b + flow;
        moved = true;
      } else if (diff < -MAX_SLOPE) {
        const flow = (-diff - MAX_SLOPE) * 0.5;
        columns[i] = a + flow;
        columns[i + 1] = b - flow;
        moved = true;
      }
    }
    applyTaperAndClamp(columns, maxDepth);
    if (!moved) break;
  }
}

export function createHeightmap(
  widthPx: number,
  maxDepth: number,
  seed = 1
): Heightmap {
  const count = Math.max(1, Math.ceil(Math.max(1, widthPx) / COLUMN_WIDTH));
  return {
    columns: new Float32Array(count),
    maxDepth: Math.max(0, maxDepth),
    seed,
  };
}

export function clearHeightmap(map: Heightmap): Heightmap {
  return {
    columns: new Float32Array(map.columns.length),
    maxDepth: map.maxDepth,
    seed: map.seed,
  };
}

export function resizeHeightmap(
  map: Heightmap,
  newWidthPx: number,
  newMaxDepth: number
): Heightmap {
  const nextCount = Math.max(
    1,
    Math.ceil(Math.max(1, newWidthPx) / COLUMN_WIDTH)
  );
  const safeMax = Math.max(0, newMaxDepth);
  const prev = map.columns;
  const next = new Float32Array(nextCount);

  if (prev.length === nextCount) {
    next.set(prev);
  } else if (prev.length > 0) {
    for (let i = 0; i < nextCount; i++) {
      const srcIdx = Math.min(
        prev.length - 1,
        Math.floor((i * prev.length) / nextCount)
      );
      next[i] = prev[srcIdx] ?? 0;
    }
  }

  relaxAngleOfRepose(next, safeMax, 2);
  return {
    columns: next,
    maxDepth: safeMax,
    seed: map.seed,
  };
}

/**
 * Pure segment-vs-top-edge intersection test so fast flakes never tunnel.
 * Returns local X offset within [0, width] on hit, or null on miss.
 */
export function detectTopEdgeHit(
  prevX: number,
  prevY: number,
  currX: number,
  currY: number,
  left: number,
  top: number,
  width: number
): number | null {
  if (width <= 0) return null;
  if (prevY > top || currY < top) return null;

  const dy = currY - prevY;
  const t = dy === 0 ? 0 : (top - prevY) / dy;
  const hitX = prevX + (currX - prevX) * t;
  const localX = hitX - left;

  if (localX < 0 || localX > width) return null;
  return localX;
}

/**
 * Pure snow deposition with neighbor smoothing (angle of repose), end tapering, and maxDepth clamp.
 */
export function addSnowAt(
  map: Heightmap,
  localX: number,
  amount: number
): { map: Heightmap; changed: boolean } {
  const n = map.columns.length;
  if (n === 0 || amount <= 0 || map.maxDepth <= 0) {
    return { map, changed: false };
  }

  const next = new Float32Array(map.columns);
  const center = clamp(Math.floor(localX / COLUMN_WIDTH), 0, n - 1);

  if (n === 1) {
    next[0] = (next[0] ?? 0) + amount;
  } else {
    next[center] = (next[center] ?? 0) + amount * 0.54;
    if (center > 0) {
      next[center - 1] = (next[center - 1] ?? 0) + amount * 0.23;
    } else {
      next[center] = (next[center] ?? 0) + amount * 0.23;
    }
    if (center < n - 1) {
      next[center + 1] = (next[center + 1] ?? 0) + amount * 0.23;
    } else {
      next[center] = (next[center] ?? 0) + amount * 0.23;
    }
  }

  relaxAngleOfRepose(next, map.maxDepth);

  let changed = false;
  for (let i = 0; i < n; i++) {
    if (Math.abs((next[i] ?? 0) - (map.columns[i] ?? 0)) > 0.02) {
      changed = true;
      break;
    }
  }

  if (!changed) {
    return { map, changed: false };
  }

  return {
    map: {
      columns: next,
      maxDepth: map.maxDepth,
      seed: map.seed,
    },
    changed: true,
  };
}

export function getPeakDepth(map: Heightmap): number {
  let max = 0;
  for (let i = 0; i < map.columns.length; i++) {
    const v = map.columns[i] ?? 0;
    if (v > max) max = v;
  }
  return max;
}

/**
 * Pure deterministic drip depth per column, bounded to [0, MAX_DRIP_DEPTH] (8 px).
 */
export function computeDripProfile(
  map: Heightmap,
  dripsEnabled: boolean
): Float32Array {
  const n = map.columns.length;
  const drips = new Float32Array(n);
  if (!dripsEnabled || n < 3) return drips;

  for (let i = 1; i < n - 1; i++) {
    const h = map.columns[i] ?? 0;
    if (h < 3.5) continue;

    const wave =
      Math.sin(i * 0.78 + map.seed * 1.7) * 0.5 +
      Math.sin(i * 0.34 + map.seed * 3.1) * 0.5;
    if (wave <= 0.18) continue;

    const strength = clamp((h - 3.5) / Math.max(4, map.maxDepth - 3.5), 0, 1);
    const lobe = Math.pow((wave - 0.18) / 0.82, 1.35);
    drips[i] = clamp(lobe * strength * MAX_DRIP_DEPTH, 0, MAX_DRIP_DEPTH);
  }

  return drips;
}
