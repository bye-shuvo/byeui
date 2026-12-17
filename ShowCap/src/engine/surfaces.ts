export const DEFAULT_SELECTOR = 'button, input, textarea, select, img, [data-snow]';
export const MAX_SURFACES = 60;
export const MIN_SURFACE_WIDTH = 40;
export const MIN_SURFACE_HEIGHT = 16;

const SKIP_TAGS = new Set([
  'HTML',
  'BODY',
  'HEAD',
  'SCRIPT',
  'STYLE',
  'META',
  'LINK',
  'NOSCRIPT',
  'TEMPLATE',
  'BR',
  'HR',
]);

export type SurfaceLayerKind = 'document' | 'fixed';

export interface SurfaceRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface TrackedSurface {
  id: number;
  element: Element;
  rect: SurfaceRect;
  radiusTopLeft: number;
  radiusTopRight: number;
  baseLayer: SurfaceLayerKind;
  layer: SurfaceLayerKind;
  scrollParent: Element | null;
  stickyAncestor: Element | null;
  inViewport: boolean;
  occluded: boolean;
  forced: boolean;
}

function hasVisibleColor(color: string): boolean {
  if (!color || color === 'transparent') return false;
  if (color === 'rgba(0, 0, 0, 0)') return false;
  const rgbaMatch =
    /rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(?:,\s*([\d.]+)\s*)?\)/.exec(
      color
    );
  if (rgbaMatch && rgbaMatch[1] !== undefined) {
    return parseFloat(rgbaMatch[1]) > 0.01;
  }
  return true;
}

function hasVisibleBoxStyle(style: CSSStyleDeclaration): boolean {
  if (hasVisibleColor(style.backgroundColor)) return true;
  if (style.backgroundImage && style.backgroundImage !== 'none') return true;
  if (style.boxShadow && style.boxShadow !== 'none') return true;

  const borders: Array<[string, string, string]> = [
    [style.borderTopWidth, style.borderTopStyle, style.borderTopColor],
    [style.borderRightWidth, style.borderRightStyle, style.borderRightColor],
    [style.borderBottomWidth, style.borderBottomStyle, style.borderBottomColor],
    [style.borderLeftWidth, style.borderLeftStyle, style.borderLeftColor],
  ];
  for (const [w, s, c] of borders) {
    if (s !== 'none' && s !== 'hidden' && parseFloat(w) > 0 && hasVisibleColor(c)) {
      return true;
    }
  }
  return false;
}

export function isSnowExcluded(element: Element): boolean {
  if (element.closest('[data-snow="off"]') !== null) return true;
  if (element.closest('[data-react-snowcap-root]') !== null) return true;
  if (element.closest('[data-react-snowcap-caps]') !== null) return true;
  return false;
}

export function isForcedSnow(element: Element): boolean {
  const attr = element.getAttribute('data-snow');
  return attr !== null && attr !== 'off';
}

export function isElementHidden(
  _element: Element,
  style: CSSStyleDeclaration,
  rect: DOMRect | SurfaceRect
): boolean {
  if (style.display === 'none' || style.visibility === 'hidden') return true;
  const opacity = parseFloat(style.opacity);
  if (Number.isFinite(opacity) && opacity <= 0) return true;
  if (rect.width <= 0 || rect.height <= 0) return true;
  return false;
}

export function isPageWrapper(
  element: Element,
  rect: DOMRect | SurfaceRect,
  viewportWidth: number,
  viewportHeight: number
): boolean {
  if (SKIP_TAGS.has(element.tagName)) return true;
  if (
    viewportWidth > 0 &&
    viewportHeight > 0 &&
    rect.width >= viewportWidth * 0.92 &&
    rect.height >= viewportHeight * 0.8
  ) {
    return true;
  }
  // Full-width top-edge bars at y <= 2 have no headroom for a cap and would block all entering snow.
  if (
    viewportWidth > 0 &&
    rect.top <= 2 &&
    rect.width >= viewportWidth * 0.85
  ) {
    return true;
  }
  return false;
}

export function detectPositionContext(element: Element): {
  layer: SurfaceLayerKind;
  scrollParent: Element | null;
  stickyAncestor: Element | null;
} {
  let layer: SurfaceLayerKind = 'document';
  let scrollParent: Element | null = null;
  let stickyAncestor: Element | null = null;

  let cur: Element | null = element;
  while (cur && cur !== document.documentElement && cur !== document.body) {
    const style = window.getComputedStyle(cur);
    const pos = style.position;
    if (pos === 'fixed') {
      layer = 'fixed';
      break;
    }
    if (pos === 'sticky' && !stickyAncestor) {
      stickyAncestor = cur;
    }
    if (
      cur !== element &&
      !scrollParent &&
      (style.overflowY === 'auto' ||
        style.overflowY === 'scroll' ||
        style.overflowX === 'auto' ||
        style.overflowX === 'scroll')
    ) {
      if (
        cur.scrollHeight > cur.clientHeight + 1 ||
        cur.scrollWidth > cur.clientWidth + 1
      ) {
        scrollParent = cur;
      }
    }
    cur = cur.parentElement;
  }

  return { layer, scrollParent, stickyAncestor };
}

function isStickyCurrentlyStuck(
  stickyAncestor: Element | null,
  scrollParent: Element | null
): boolean {
  if (!stickyAncestor || scrollParent) return false;
  if (window.scrollY <= 0) return false;
  const stickyTop = parseFloat(window.getComputedStyle(stickyAncestor).top);
  if (!Number.isFinite(stickyTop)) return false;
  const rect = stickyAncestor.getBoundingClientRect();
  return Math.abs(rect.top - stickyTop) <= 1.5;
}

export function isSurfaceCovered(
  element: Element,
  rect: SurfaceRect,
  viewportWidth: number,
  viewportHeight: number
): boolean {
  if (typeof document.elementsFromPoint !== 'function') return false;

  const sampleY = rect.top + 2;
  if (sampleY < 0 || sampleY >= viewportHeight) return false;

  const fractions = [0.25, 0.5, 0.75];
  let inViewportSamples = 0;
  let uncoveredSamples = 0;

  for (const f of fractions) {
    const sampleX = rect.left + rect.width * f;
    if (sampleX < 0 || sampleX >= viewportWidth) continue;
    inViewportSamples++;

    const hits = document.elementsFromPoint(sampleX, sampleY);
    const topHit = hits[0];
    if (!topHit) {
      uncoveredSamples++;
      continue;
    }

    const sameOrRelated =
      topHit === element || element.contains(topHit) || topHit.contains(element);
    if (sameOrRelated) {
      uncoveredSamples++;
    }
  }

  if (inViewportSamples === 0) return false;
  return uncoveredSamples === 0;
}

export interface SurfaceCandidate {
  element: Element;
  rect: SurfaceRect;
  radiusTopLeft: number;
  radiusTopRight: number;
  forced: boolean;
}

function parseRadiusToken(token: string | undefined, referencePx: number): number {
  if (!token) return 0;
  const val = parseFloat(token);
  if (!Number.isFinite(val) || val <= 0) return 0;
  if (token.endsWith('%')) {
    return (val / 100) * referencePx;
  }
  return val;
}

export function getTopCornerRadii(
  style: CSSStyleDeclaration,
  width: number,
  height: number
): { topLeft: number; topRight: number } {
  if (width <= 0 || height <= 0) {
    return { topLeft: 0, topRight: 0 };
  }

  const parsePair = (raw: string): [number, number] => {
    const parts = raw.trim().split(/\s+/);
    const rx = parseRadiusToken(parts[0], width);
    const ry = parts[1] ? parseRadiusToken(parts[1], height) : parseRadiusToken(parts[0], height);
    return [rx, ry];
  };

  const [tlX, tlY] = parsePair(style.borderTopLeftRadius || '0');
  const [trX, trY] = parsePair(style.borderTopRightRadius || '0');
  const [blX, blY] = parsePair(style.borderBottomLeftRadius || '0');
  const [brX, brY] = parsePair(style.borderBottomRightRadius || '0');

  // CSS Backgrounds & Borders Level 3 proportional corner radius clamping.
  const factors = [1];
  if (tlX + trX > 0) factors.push(width / (tlX + trX));
  if (blX + brX > 0) factors.push(width / (blX + brX));
  if (tlY + blY > 0) factors.push(height / (tlY + blY));
  if (trY + brY > 0) factors.push(height / (trY + brY));
  const f = Math.min(...factors);

  return {
    topLeft: Math.min(tlX * f, tlY * f),
    topRight: Math.min(trX * f, trY * f),
  };
}

export function collectSurfaceCandidates(
  selector: string,
  autoDetect: boolean,
  viewportWidth: number,
  viewportHeight: number
): SurfaceCandidate[] {
  if (typeof document === 'undefined' || !document.body) return [];

  const seen = new Set<Element>();
  const forcedList: SurfaceCandidate[] = [];
  const selectorList: SurfaceCandidate[] = [];
  const autoList: SurfaceCandidate[] = [];

  const consider = (
    el: Element,
    bucket: SurfaceCandidate[],
    forced: boolean
  ): void => {
    if (seen.has(el)) return;
    if (SKIP_TAGS.has(el.tagName)) return;
    if (isSnowExcluded(el)) return;

    const rect = el.getBoundingClientRect();
    const minW = forced ? 8 : MIN_SURFACE_WIDTH;
    const minH = forced ? 4 : MIN_SURFACE_HEIGHT;
    if (rect.width < minW || rect.height < minH) return;
    if (!forced && isPageWrapper(el, rect, viewportWidth, viewportHeight)) {
      return;
    }

    const style = window.getComputedStyle(el);
    if (isElementHidden(el, style, rect)) return;

    const radii = getTopCornerRadii(style, rect.width, rect.height);

    seen.add(el);
    bucket.push({
      element: el,
      rect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
      radiusTopLeft: radii.topLeft,
      radiusTopRight: radii.topRight,
      forced,
    });
  };

  // 1. Explicit [data-snow] (except "off")
  const forcedNodes = document.body.querySelectorAll('[data-snow]');
  for (let i = 0; i < forcedNodes.length; i++) {
    const el = forcedNodes[i];
    if (el && isForcedSnow(el)) {
      consider(el, forcedList, true);
    }
  }

  // 2. User selector
  const trimmedSelector = selector.trim();
  if (trimmedSelector.length > 0) {
    try {
      const matched = document.body.querySelectorAll(trimmedSelector);
      for (let i = 0; i < matched.length; i++) {
        const el = matched[i];
        if (el) {
          consider(el, selectorList, isForcedSnow(el));
        }
      }
    } catch {
      // Invalid selector string should not crash the overlay.
    }
  }

  // 3. Auto-detect boxes with visible background, border, or shadow
  if (autoDetect) {
    const all = document.body.querySelectorAll('*');
    for (let i = 0; i < all.length; i++) {
      const el = all[i];
      if (!el || seen.has(el)) continue;
      if (SKIP_TAGS.has(el.tagName)) continue;
      if (isSnowExcluded(el)) continue;

      const rect = el.getBoundingClientRect();
      if (rect.width < MIN_SURFACE_WIDTH || rect.height < MIN_SURFACE_HEIGHT) {
        continue;
      }
      if (isPageWrapper(el, rect, viewportWidth, viewportHeight)) continue;

      const style = window.getComputedStyle(el);
      if (isElementHidden(el, style, rect)) continue;
      if (!hasVisibleBoxStyle(style)) continue;

      const radii = getTopCornerRadii(style, rect.width, rect.height);

      seen.add(el);
      autoList.push({
        element: el,
        rect: {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        },
        radiusTopLeft: radii.topLeft,
        radiusTopRight: radii.topRight,
        forced: false,
      });
    }
  }

  const prioritizeInViewport = (list: SurfaceCandidate[]): SurfaceCandidate[] => {
    if (list.length <= MAX_SURFACES) return list;
    const inView: SurfaceCandidate[] = [];
    const offView: SurfaceCandidate[] = [];
    for (const item of list) {
      const visibleY =
        item.rect.top + item.rect.height >= 0 &&
        item.rect.top <= viewportHeight;
      if (visibleY) {
        inView.push(item);
      } else {
        offView.push(item);
      }
    }
    return [...inView, ...offView];
  };

  const combined = [
    ...prioritizeInViewport(forcedList),
    ...prioritizeInViewport(selectorList),
    ...prioritizeInViewport(autoList),
  ];
  return combined.slice(0, MAX_SURFACES);
}

export interface SurfaceLifecycleCallbacks {
  onAdd?: (surface: TrackedSurface) => void;
  onRemove?: (surface: TrackedSurface) => void;
  onResize?: (surface: TrackedSurface) => void;
}

function isInternalOverlayNode(node: Node | null): boolean {
  if (!node || !(node instanceof Element)) return false;
  return (
    node.hasAttribute('data-react-snowcap-root') ||
    node.hasAttribute('data-react-snowcap-caps') ||
    node.closest('[data-react-snowcap-root]') !== null ||
    node.closest('[data-react-snowcap-caps]') !== null
  );
}

export class SurfaceManager {
  private surfaces = new Map<Element, TrackedSurface>();
  private nextId = 1;
  private mutationObserver: MutationObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;
  private scanScheduled = false;
  private rafScanId = 0;
  private selector: string;
  private autoDetect: boolean;
  private callbacks: SurfaceLifecycleCallbacks;

  constructor(
    selector: string,
    autoDetect: boolean,
    callbacks: SurfaceLifecycleCallbacks = {}
  ) {
    this.selector = selector;
    this.autoDetect = autoDetect;
    this.callbacks = callbacks;
  }

  start(): void {
    if (typeof document === 'undefined' || !document.body) return;

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const surface = this.surfaces.get(entry.target);
          if (!surface) continue;
          const rect = entry.target.getBoundingClientRect();
          const radii = getTopCornerRadii(
            window.getComputedStyle(entry.target),
            rect.width,
            rect.height
          );
          surface.rect = {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
          };
          surface.radiusTopLeft = radii.topLeft;
          surface.radiusTopRight = radii.topRight;
          this.callbacks.onResize?.(surface);
        }
      });
    }

    if (typeof IntersectionObserver !== 'undefined') {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const surface = this.surfaces.get(entry.target);
            if (!surface) continue;
            surface.inViewport = entry.isIntersecting;
          }
        },
        { rootMargin: '60px 0px' }
      );
    }

    if (typeof MutationObserver !== 'undefined') {
      this.mutationObserver = new MutationObserver((mutations) => {
        let relevant = false;
        for (const m of mutations) {
          if (isInternalOverlayNode(m.target)) continue;
          if (m.type === 'childList') {
            let onlyInternal = true;
            for (let i = 0; i < m.addedNodes.length; i++) {
              if (!isInternalOverlayNode(m.addedNodes[i] ?? null)) {
                onlyInternal = false;
                break;
              }
            }
            if (onlyInternal) {
              for (let i = 0; i < m.removedNodes.length; i++) {
                if (!isInternalOverlayNode(m.removedNodes[i] ?? null)) {
                  onlyInternal = false;
                  break;
                }
              }
            }
            if (onlyInternal) continue;
          }
          relevant = true;
          break;
        }
        if (relevant) {
          this.scheduleScan();
        }
      });

      this.mutationObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style', 'data-snow', 'hidden', 'disabled'],
      });
    }

    this.scan();
  }

  updateConfig(selector: string, autoDetect: boolean): void {
    if (this.selector !== selector || this.autoDetect !== autoDetect) {
      this.selector = selector;
      this.autoDetect = autoDetect;
      this.scan();
    }
  }

  scheduleScan(): void {
    if (this.scanScheduled) return;
    this.scanScheduled = true;
    this.rafScanId = window.requestAnimationFrame(() => {
      this.scanScheduled = false;
      this.rafScanId = 0;
      this.scan();
    });
  }

  scan(): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const candidates = collectSurfaceCandidates(
      this.selector,
      this.autoDetect,
      vw,
      vh
    );
    const nextSet = new Set(candidates.map((c) => c.element));

    // Remove surfaces no longer matched or disconnected.
    for (const [el, surface] of this.surfaces) {
      if (!el.isConnected || !nextSet.has(el)) {
        this.resizeObserver?.unobserve(el);
        this.intersectionObserver?.unobserve(el);
        this.surfaces.delete(el);
        this.callbacks.onRemove?.(surface);
      }
    }

    // Add or update matched surfaces.
    for (const candidate of candidates) {
      const existing = this.surfaces.get(candidate.element);
      const ctx = detectPositionContext(candidate.element);
      const effectiveLayer: SurfaceLayerKind =
        ctx.layer === 'fixed' ||
        isStickyCurrentlyStuck(ctx.stickyAncestor, ctx.scrollParent)
          ? 'fixed'
          : 'document';
      if (existing) {
        existing.rect = candidate.rect;
        existing.radiusTopLeft = candidate.radiusTopLeft;
        existing.radiusTopRight = candidate.radiusTopRight;
        existing.baseLayer = ctx.layer;
        existing.layer = effectiveLayer;
        existing.scrollParent = ctx.scrollParent;
        existing.stickyAncestor = ctx.stickyAncestor;
        existing.forced = candidate.forced;
      } else {
        const inViewport =
          candidate.rect.top + candidate.rect.height >= -60 &&
          candidate.rect.top <= vh + 60;
        const surface: TrackedSurface = {
          id: this.nextId++,
          element: candidate.element,
          rect: candidate.rect,
          radiusTopLeft: candidate.radiusTopLeft,
          radiusTopRight: candidate.radiusTopRight,
          baseLayer: ctx.layer,
          layer: effectiveLayer,
          scrollParent: ctx.scrollParent,
          stickyAncestor: ctx.stickyAncestor,
          inViewport,
          occluded: false,
          forced: candidate.forced,
        };
        this.surfaces.set(candidate.element, surface);
        this.resizeObserver?.observe(candidate.element);
        this.intersectionObserver?.observe(candidate.element);
        this.callbacks.onAdd?.(surface);
      }
    }
  }

  syncRectsAndOcclusion(checkOcclusion: boolean): void {
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    for (const [el, surface] of this.surfaces) {
      if (!el.isConnected) {
        this.resizeObserver?.unobserve(el);
        this.intersectionObserver?.unobserve(el);
        this.surfaces.delete(el);
        this.callbacks.onRemove?.(surface);
        continue;
      }

      if (!surface.inViewport && !surface.stickyAncestor && !surface.scrollParent) {
        continue;
      }

      const rect = el.getBoundingClientRect();
      surface.rect = {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      };
      if (surface.stickyAncestor) {
        surface.layer =
          surface.baseLayer === 'fixed' ||
          isStickyCurrentlyStuck(surface.stickyAncestor, surface.scrollParent)
            ? 'fixed'
            : 'document';
      }
      surface.inViewport =
        rect.top + rect.height >= -60 &&
        rect.top <= vh + 60 &&
        rect.left + rect.width >= -60 &&
        rect.left <= vw + 60;

      if (checkOcclusion && surface.inViewport) {
        surface.occluded = isSurfaceCovered(el, surface.rect, vw, vh);
      }
    }
  }

  getSurfaces(): IterableIterator<TrackedSurface> {
    return this.surfaces.values();
  }

  get size(): number {
    return this.surfaces.size;
  }

  destroy(): void {
    if (this.rafScanId !== 0) {
      window.cancelAnimationFrame(this.rafScanId);
      this.rafScanId = 0;
    }
    this.scanScheduled = false;
    this.mutationObserver?.disconnect();
    this.resizeObserver?.disconnect();
    this.intersectionObserver?.disconnect();
    this.mutationObserver = null;
    this.resizeObserver = null;
    this.intersectionObserver = null;
    for (const surface of this.surfaces.values()) {
      this.callbacks.onRemove?.(surface);
    }
    this.surfaces.clear();
  }
}
