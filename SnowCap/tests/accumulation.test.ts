import { describe, expect, it } from 'vitest';
import {
  addSnowAt,
  clearHeightmap,
  COLUMN_WIDTH,
  computeDripProfile,
  createHeightmap,
  detectTopEdgeHit,
  getPeakDepth,
  MAX_DRIP_DEPTH,
  MAX_SLOPE,
  resizeHeightmap,
} from '../src/engine/accumulation';

describe('pure accumulation engine', () => {
  it('creates 4px column heightmap and clears purely', () => {
    const map = createHeightmap(100, 18, 3);
    expect(map.columns).toHaveLength(100 / COLUMN_WIDTH);
    expect(getPeakDepth(map)).toBe(0);

    const { map: next, changed } = addSnowAt(map, 50, 12);
    expect(changed).toBe(true);
    expect(getPeakDepth(next)).toBeGreaterThan(0);
    // Original map was not mutated (pure function)
    expect(getPeakDepth(map)).toBe(0);

    const cleared = clearHeightmap(next);
    expect(getPeakDepth(cleared)).toBe(0);
  });

  it('detects top-edge crossing using prevY and currY without tunneling', () => {
    // Fast flake jumping 200px in one frame across top=100
    const hit = detectTopEdgeHit(150, 20, 170, 220, 100, 100, 120);
    expect(hit).not.toBeNull();
    // t = (100 - 20) / 200 = 0.4 -> hitX = 158 -> localX = 58
    expect(hit!).toBeCloseTo(58, 5);

    // Miss outside left/right bounds
    expect(detectTopEdgeHit(50, 20, 60, 220, 100, 100, 120)).toBeNull();
    // Already below top edge
    expect(detectTopEdgeHit(150, 105, 150, 150, 100, 100, 120)).toBeNull();
  });

  it('enforces angle of repose, tapers ends, and stops at maxDepth', () => {
    let map = createHeightmap(80, 18, 2);
    for (let i = 0; i < 60; i++) {
      map = addSnowAt(map, 40, 18).map;
    }

    const cols = map.columns;
    for (let i = 0; i < cols.length; i++) {
      expect(cols[i]!).toBeLessThanOrEqual(18 + 1e-4);
      if (i < cols.length - 1) {
        expect(Math.abs(cols[i]! - cols[i + 1]!)).toBeLessThanOrEqual(
          MAX_SLOPE + 0.05
        );
      }
    }

    // Ends taper lower than peak center
    expect(cols[0]!).toBeLessThan(cols[Math.floor(cols.length / 2)]!);
    expect(cols[cols.length - 1]!).toBeLessThan(
      cols[Math.floor(cols.length / 2)]!
    );

    // Full surface returns changed: false once saturated
    let full = createHeightmap(40, 10, 1);
    for (let i = 0; i < 80; i++) {
      for (let x = 2; x < 40; x += 4) {
        full = addSnowAt(full, x, 10).map;
      }
    }
    const res = addSnowAt(full, 20, 10);
    expect(res.changed).toBe(false);
  });

  it('bounds drips to MAX_DRIP_DEPTH (8 px) and respects dripsEnabled=false', () => {
    let map = createHeightmap(120, 18, 7);
    for (let i = 0; i < 40; i++) {
      for (let x = 4; x < 120; x += 8) {
        map = addSnowAt(map, x, 12).map;
      }
    }

    const dripsOn = computeDripProfile(map, true);
    let maxDrip = 0;
    for (let i = 0; i < dripsOn.length; i++) {
      const d = dripsOn[i]!;
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThanOrEqual(MAX_DRIP_DEPTH);
      if (d > maxDrip) maxDrip = d;
    }
    expect(maxDrip).toBeGreaterThan(0);

    const dripsOff = computeDripProfile(map, false);
    for (let i = 0; i < dripsOff.length; i++) {
      expect(dripsOff[i]).toBe(0);
    }
  });

  it('resizes heightmap cleanly without losing snow', () => {
    let map = createHeightmap(100, 18, 1);
    for (let i = 0; i < 15; i++) {
      map = addSnowAt(map, 50, 12).map;
    }
    const resized = resizeHeightmap(map, 160, 12);
    expect(resized.columns).toHaveLength(40);
    expect(getPeakDepth(resized)).toBeGreaterThan(0);
    expect(getPeakDepth(resized)).toBeLessThanOrEqual(12 + 1e-4);
  });
});
