export const MAX_FLAKES = 300;
const MAX_DT_SECONDS = 0.05;

export type FlakeSpriteIndex = 0 | 1 | 2;

export interface Flake {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  size: number;
  speedY: number;
  driftAmp: number;
  driftFreq: number;
  driftPhase: number;
  rotation: number;
  rotSpeed: number;
  opacity: number;
  spriteIndex: FlakeSpriteIndex;
}

export interface FlakePool {
  flakes: Flake[];
  width: number;
  height: number;
  elapsed: number;
}

export function clampIntensity(intensity: number): number {
  if (!Number.isFinite(intensity)) return 0.5;
  return Math.max(0, Math.min(1, intensity));
}

export function targetFlakeCount(intensity: number): number {
  return Math.round(clampIntensity(intensity) * MAX_FLAKES);
}

function spawnFlake(
  width: number,
  initialTopOffset: number,
  rng: () => number
): Flake {
  const size = 7 + rng() * 8; // 7..15 px for crisp crystal visibility
  const depthFactor = (size - 7) / 8; // 0..1
  const x = rng() * width;
  const y = -size - initialTopOffset;

  return {
    x,
    y,
    prevX: x,
    prevY: y,
    size,
    speedY: 70 + depthFactor * 55 + rng() * 20, // 70..145 px/s
    driftAmp: 12 + rng() * 20,
    driftFreq: 0.7 + rng() * 1.1,
    driftPhase: rng() * Math.PI * 2,
    rotation: rng() * Math.PI * 2,
    rotSpeed: (rng() - 0.5) * 1.4,
    opacity: 0.55 + depthFactor * 0.4,
    spriteIndex: Math.floor(rng() * 3) as FlakeSpriteIndex,
  };
}

export function recycleFlakeAtTop(
  flake: Flake,
  width: number,
  rng: () => number = Math.random
): void {
  const safeWidth = Math.max(1, width);
  const x = rng() * safeWidth;
  const y = -flake.size - rng() * 24;
  flake.x = x;
  flake.y = y;
  flake.prevX = x;
  flake.prevY = y;
  flake.driftPhase = rng() * Math.PI * 2;
}

export function createFlakePool(
  width: number,
  height: number,
  intensity = 0.5,
  rng: () => number = Math.random
): FlakePool {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  const count = targetFlakeCount(intensity);
  const flakes: Flake[] = [];

  for (let i = 0; i < count; i++) {
    // Stagger flakes above the top edge so snow enters cleanly from the top on load.
    const stagger = (i / Math.max(1, count)) * safeHeight * 0.9;
    flakes.push(spawnFlake(safeWidth, stagger, rng));
  }

  return {
    flakes,
    width: safeWidth,
    height: safeHeight,
    elapsed: 0,
  };
}

export function resizeFlakePool(
  pool: FlakePool,
  width: number,
  height: number
): void {
  const prevWidth = pool.width;
  const nextWidth = Math.max(1, width);
  const nextHeight = Math.max(1, height);

  if (prevWidth > 0 && prevWidth !== nextWidth) {
    const scaleX = nextWidth / prevWidth;
    for (const flake of pool.flakes) {
      flake.x *= scaleX;
      flake.prevX *= scaleX;
    }
  }

  pool.width = nextWidth;
  pool.height = nextHeight;
}

export function syncFlakeCount(
  pool: FlakePool,
  intensity: number,
  rng: () => number = Math.random
): void {
  const target = targetFlakeCount(intensity);
  if (pool.flakes.length > target) {
    pool.flakes.length = target;
  } else {
    while (pool.flakes.length < target) {
      const stagger = rng() * Math.min(200, pool.height * 0.35);
      pool.flakes.push(spawnFlake(pool.width, stagger, rng));
    }
  }
}

export function resetFlakePool(
  pool: FlakePool,
  rng: () => number = Math.random
): void {
  const count = pool.flakes.length;
  for (let i = 0; i < count; i++) {
    const flake = pool.flakes[i];
    if (!flake) continue;
    const stagger = (i / Math.max(1, count)) * pool.height * 0.9;
    const x = rng() * pool.width;
    const y = -flake.size - stagger;
    flake.x = x;
    flake.y = y;
    flake.prevX = x;
    flake.prevY = y;
  }
  pool.elapsed = 0;
}

export function stepFlakes(
  pool: FlakePool,
  rawDtSeconds: number,
  windPxPerSec: number,
  intensity: number,
  rng: () => number = Math.random
): void {
  const dt = Number.isFinite(rawDtSeconds)
    ? Math.max(0, Math.min(MAX_DT_SECONDS, rawDtSeconds))
    : 0;
  if (dt === 0) return;

  syncFlakeCount(pool, intensity, rng);
  pool.elapsed += dt;

  const { width, height, elapsed, flakes } = pool;
  const safeWind = Number.isFinite(windPxPerSec) ? windPxPerSec : 0;

  for (let i = 0; i < flakes.length; i++) {
    const flake = flakes[i];
    if (!flake) continue;

    flake.prevX = flake.x;
    flake.prevY = flake.y;

    const drift =
      Math.sin(elapsed * flake.driftFreq + flake.driftPhase) * flake.driftAmp;
    flake.x += (safeWind + drift) * dt;
    flake.y += flake.speedY * dt;
    flake.rotation += flake.rotSpeed * dt;

    // Wrap horizontally with margin equal to flake size so wind never strips one edge.
    const margin = flake.size;
    const span = width + margin * 2;
    if (flake.x < -margin) {
      flake.x += span;
      flake.prevX = flake.x;
    } else if (flake.x > width + margin) {
      flake.x -= span;
      flake.prevX = flake.x;
    }

    if (flake.y - flake.size > height) {
      recycleFlakeAtTop(flake, width, rng);
    }
  }
}
