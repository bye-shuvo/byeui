import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  collectSurfaceCandidates,
  DEFAULT_SELECTOR,
  detectPositionContext,
  getTopCornerRadii,
  isSurfaceCovered,
  MAX_SURFACES,
  SurfaceManager,
} from '../src/engine/surfaces';
import { cornerDropAt } from '../src/engine/render';

function mockRect(
  el: Element,
  rect: { left: number; top: number; width: number; height: number }
): void {
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
    x: rect.left,
    y: rect.top,
    left: rect.left,
    top: rect.top,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    width: rect.width,
    height: rect.height,
    toJSON: () => rect,
  });
}

describe('surface detection', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('matches selector, respects min size, skips page wrappers and hidden elements', () => {
    const wrapper = document.createElement('div');
    wrapper.style.backgroundColor = 'rgb(10, 20, 30)';
    mockRect(wrapper, { left: 0, top: 0, width: 1280, height: 800 });

    const btn = document.createElement('button');
    mockRect(btn, { left: 20, top: 20, width: 100, height: 36 });

    const tinyBtn = document.createElement('button');
    mockRect(tinyBtn, { left: 20, top: 70, width: 30, height: 14 });

    const hiddenBtn = document.createElement('button');
    hiddenBtn.style.display = 'none';
    mockRect(hiddenBtn, { left: 20, top: 100, width: 100, height: 36 });

    const card = document.createElement('div');
    card.style.backgroundColor = 'rgb(255, 255, 255)';
    mockRect(card, { left: 20, top: 160, width: 240, height: 120 });

    const plainDiv = document.createElement('div');
    mockRect(plainDiv, { left: 20, top: 300, width: 200, height: 80 });

    wrapper.append(btn, tinyBtn, hiddenBtn, card, plainDiv);
    document.body.appendChild(wrapper);

    const results = collectSurfaceCandidates(DEFAULT_SELECTOR, true, 1280, 800);
    const els = results.map((r) => r.element);

    expect(els).toContain(btn);
    expect(els).toContain(card);
    expect(els).not.toContain(wrapper);
    expect(els).not.toContain(tinyBtn);
    expect(els).not.toContain(hiddenBtn);
    expect(els).not.toContain(plainDiv);
  });

  it('handles data-snow force and data-snow="off" subtree exclusion', () => {
    const forced = document.createElement('span');
    forced.setAttribute('data-snow', '');
    mockRect(forced, { left: 10, top: 10, width: 50, height: 20 });

    const offContainer = document.createElement('div');
    offContainer.setAttribute('data-snow', 'off');
    mockRect(offContainer, { left: 10, top: 50, width: 200, height: 100 });

    const childBtn = document.createElement('button');
    mockRect(childBtn, { left: 20, top: 60, width: 100, height: 32 });
    offContainer.appendChild(childBtn);

    document.body.append(forced, offContainer);

    const results = collectSurfaceCandidates(DEFAULT_SELECTOR, true, 1280, 800);
    const els = results.map((r) => r.element);

    expect(els).toContain(forced);
    expect(els).not.toContain(offContainer);
    expect(els).not.toContain(childBtn);
  });

  it('caps tracked surfaces at MAX_SURFACES (60)', () => {
    for (let i = 0; i < 80; i++) {
      const b = document.createElement('button');
      mockRect(b, { left: 10, top: i * 30, width: 100, height: 24 });
      document.body.appendChild(b);
    }

    const results = collectSurfaceCandidates(DEFAULT_SELECTOR, true, 1280, 800);
    expect(results).toHaveLength(MAX_SURFACES);
  });

  it('detects fixed, sticky, and nested-scroll ancestors', () => {
    const fixedEl = document.createElement('div');
    fixedEl.style.position = 'fixed';
    const fixedBtn = document.createElement('button');
    fixedEl.appendChild(fixedBtn);
    document.body.appendChild(fixedEl);

    expect(detectPositionContext(fixedBtn).layer).toBe('fixed');

    const stickyEl = document.createElement('header');
    stickyEl.style.position = 'sticky';
    const stickyBtn = document.createElement('button');
    stickyEl.appendChild(stickyBtn);
    document.body.appendChild(stickyEl);

    const stickyCtx = detectPositionContext(stickyBtn);
    expect(stickyCtx.layer).toBe('document');
    expect(stickyCtx.stickyAncestor).toBe(stickyEl);
  });

  it('detects occlusion when top edge is covered by another element', () => {
    const btn = document.createElement('button');
    const modal = document.createElement('div');
    document.body.append(btn, modal);

    document.elementsFromPoint = vi.fn().mockReturnValue([modal, btn]);
    const covered = isSurfaceCovered(
      btn,
      { left: 100, top: 100, width: 120, height: 40 },
      1280,
      800
    );
    expect(covered).toBe(true);

    document.elementsFromPoint = vi.fn().mockReturnValue([btn]);
    const uncovered = isSurfaceCovered(
      btn,
      { left: 100, top: 100, width: 120, height: 40 },
      1280,
      800
    );
    expect(uncovered).toBe(false);
  });

  it('tracks additions and removals via SurfaceManager', () => {
    const added: Element[] = [];
    const removed: Element[] = [];
    const b1 = document.createElement('button');
    mockRect(b1, { left: 10, top: 10, width: 80, height: 30 });
    document.body.appendChild(b1);

    const manager = new SurfaceManager(DEFAULT_SELECTOR, true, {
      onAdd: (s) => added.push(s.element),
      onRemove: (s) => removed.push(s.element),
    });
    manager.start();
    expect(added).toEqual([b1]);
    expect(manager.size).toBe(1);

    b1.remove();
    manager.scan();
    expect(removed).toEqual([b1]);
    expect(manager.size).toBe(0);
    manager.destroy();
  });

  it('parses and clamps top-left and top-right border radii and computes corner drop', () => {
    const pill = document.createElement('button');
    pill.style.borderTopLeftRadius = '9999px';
    pill.style.borderTopRightRadius = '9999px';
    pill.style.borderBottomLeftRadius = '9999px';
    pill.style.borderBottomRightRadius = '9999px';
    document.body.appendChild(pill);

    const pillRadii = getTopCornerRadii(window.getComputedStyle(pill), 120, 36);
    expect(pillRadii.topLeft).toBeCloseTo(18, 4);
    expect(pillRadii.topRight).toBeCloseTo(18, 4);

    const card = document.createElement('div');
    card.style.borderTopLeftRadius = '12px';
    card.style.borderTopRightRadius = '20px';
    document.body.appendChild(card);

    const cardRadii = getTopCornerRadii(window.getComputedStyle(card), 200, 100);
    expect(cardRadii.topLeft).toBe(12);
    expect(cardRadii.topRight).toBe(20);

    expect(cornerDropAt(0, 200, 12, 20)).toBeCloseTo(12, 4);
    expect(cornerDropAt(12, 200, 12, 20)).toBeCloseTo(0, 4);
    expect(cornerDropAt(100, 200, 12, 20)).toBe(0);
    expect(cornerDropAt(200, 200, 12, 20)).toBeCloseTo(20, 4);
  });
});
