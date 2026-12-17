import { describe, expect, it } from 'vitest';
import {
  createFlakePool,
  MAX_FLAKES,
  recycleFlakeAtTop,
  resetFlakePool,
  resizeFlakePool,
  stepFlakes,
  targetFlakeCount,
} from '../src/engine/flakes';

describe('flakes engine', () => {
  it('scales flake count with intensity and caps at 300', () => {
    expect(targetFlakeCount(0)).toBe(0);
    expect(targetFlakeCount(0.5)).toBe(150);
    expect(targetFlakeCount(1)).toBe(MAX_FLAKES);
    expect(targetFlakeCount(2)).toBe(MAX_FLAKES);
    expect(targetFlakeCount(-0.5)).toBe(0);
  });

  it('spawns flakes above top edge on load and advances with delta time', () => {
    const pool = createFlakePool(1000, 800, 0.5, () => 0.5);
    expect(pool.flakes).toHaveLength(150);
    for (const f of pool.flakes) {
      expect(f.y).toBeLessThanOrEqual(0);
      expect(f.spriteIndex).toBeGreaterThanOrEqual(0);
      expect(f.spriteIndex).toBeLessThanOrEqual(2);
    }

    const first = pool.flakes[0]!;
    const initialY = first.y;
    stepFlakes(pool, 0.05, 0, 0.5, () => 0.5);
    expect(first.prevY).toBe(initialY);
    expect(first.y).toBeGreaterThan(initialY);
  });

  it('clamps large delta-time spikes and wraps wind horizontally', () => {
    const pool = createFlakePool(200, 400, 0.1, () => 0.25);
    const flake = pool.flakes[0]!;
    flake.x = 195;
    flake.y = 100;
    flake.driftAmp = 0;

    // 10s spike must be clamped to 0.05s max dt -> 500 px/s * 0.05s = 25px -> wraps past 200+size
    stepFlakes(pool, 10, 500, 0.1, () => 0.25);
    expect(flake.x).toBeLessThan(50);
    expect(flake.y).toBeLessThan(120);
  });

  it('recycles and resets flakes to top cleanly', () => {
    const pool = createFlakePool(500, 500, 0.2, () => 0.5);
    const flake = pool.flakes[0]!;
    flake.y = 540;
    stepFlakes(pool, 0.016, 0, 0.2, () => 0.5);
    expect(flake.y).toBeLessThan(0);

    recycleFlakeAtTop(flake, 500, () => 0.5);
    expect(flake.y).toBeLessThan(0);

    resizeFlakePool(pool, 1000, 600);
    expect(pool.width).toBe(1000);
    expect(pool.height).toBe(600);

    resetFlakePool(pool, () => 0.5);
    for (const f of pool.flakes) {
      expect(f.y).toBeLessThan(0);
    }
  });
});
