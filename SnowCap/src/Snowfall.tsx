import { useEffect, useRef, useState } from 'react';
import {
  addSnowAt,
  clearHeightmap,
  createHeightmap,
  detectTopEdgeHit,
  getPeakDepth,
  resizeHeightmap,
  type Heightmap,
} from './engine/accumulation';
import {
  createFlakePool,
  recycleFlakeAtTop,
  resetFlakePool,
  resizeFlakePool,
  stepFlakes,
} from './engine/flakes';
import {
  CAP_BOTTOM_PAD,
  CAP_OVERHANG_X,
  CAP_TOP_MARGIN,
  createFlakeSprites,
  getCapCornerDrop,
  getEffectiveDpr,
  renderFlakes,
  renderSnowCap,
  sizeCanvas,
} from './engine/render';
import {
  DEFAULT_SELECTOR,
  SurfaceManager,
  type SurfaceLayerKind,
  type TrackedSurface,
} from './engine/surfaces';
import { isGloballyPaused, registerEngine } from './useSnowfall';
import type { SnowfallProps } from './types';

interface SurfaceCapEntry {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  heightmap: Heightmap;
  dirty: boolean;
  layer: SurfaceLayerKind;
  lastWidth: number;
  lastMaxDepth: number;
  lastRadiusLeft: number;
  lastRadiusRight: number;
  lastX: number;
  lastY: number;
  lastVisible: boolean;
  lastClip: string;
}

const DEPOSIT_PER_FLAKE_FACTOR = 2.4;
const SURFACE_CATCH_PROBABILITY = 0.45;

export function Snowfall({
  enabled = true,
  intensity = 0.5,
  wind = 0,
  maxDepth = 18,
  drips = true,
  selector = DEFAULT_SELECTOR,
  autoDetect = true,
  zIndex = 9999,
}: SnowfallProps): null {
  const configRef = useRef({
    enabled,
    intensity,
    wind,
    maxDepth,
    drips,
    selector,
    autoDetect,
    zIndex,
  });
  configRef.current = {
    enabled,
    intensity,
    wind,
    maxDepth,
    drips,
    selector,
    autoDetect,
    zIndex,
  };

  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent): void => {
      setReducedMotion(e.matches);
    };
    mq.addEventListener?.('change', onChange);
    return () => {
      mq.removeEventListener?.('change', onChange);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    if (reducedMotion || !enabled) {
      return;
    }

    const root = document.createElement('div');
    root.setAttribute('data-react-snowcap-root', '');
    root.setAttribute('aria-hidden', 'true');
    root.style.position = 'fixed';
    root.style.inset = '0';
    root.style.pointerEvents = 'none';
    root.style.overflow = 'hidden';
    root.style.zIndex = String(zIndex);

    const fixedCapsLayer = document.createElement('div');
    fixedCapsLayer.setAttribute('data-react-snowcap-caps', 'fixed');
    fixedCapsLayer.setAttribute('aria-hidden', 'true');
    fixedCapsLayer.style.position = 'absolute';
    fixedCapsLayer.style.inset = '0';
    fixedCapsLayer.style.pointerEvents = 'none';

    const flakeCanvas = document.createElement('canvas');
    flakeCanvas.setAttribute('aria-hidden', 'true');
    flakeCanvas.style.position = 'absolute';
    flakeCanvas.style.inset = '0';
    flakeCanvas.style.width = '100%';
    flakeCanvas.style.height = '100%';
    flakeCanvas.style.pointerEvents = 'none';
    flakeCanvas.style.display = 'block';

    root.appendChild(fixedCapsLayer);
    root.appendChild(flakeCanvas);

    const docCapsLayer = document.createElement('div');
    docCapsLayer.setAttribute('data-react-snowcap-caps', 'document');
    docCapsLayer.setAttribute('aria-hidden', 'true');
    docCapsLayer.style.position = 'absolute';
    docCapsLayer.style.top = '0';
    docCapsLayer.style.left = '0';
    docCapsLayer.style.width = '100%';
    docCapsLayer.style.height = '0';
    docCapsLayer.style.overflowX = 'clip';
    docCapsLayer.style.overflowY = 'visible';
    docCapsLayer.style.pointerEvents = 'none';
    docCapsLayer.style.zIndex = String(zIndex);

    document.body.appendChild(docCapsLayer);
    document.body.appendChild(root);

    let dpr = getEffectiveDpr();
    let flakeCtx = sizeCanvas(
      flakeCanvas,
      window.innerWidth,
      window.innerHeight,
      dpr
    );

    const sprites = createFlakeSprites();
    const pool = createFlakePool(
      window.innerWidth,
      window.innerHeight,
      configRef.current.intensity
    );

    const caps = new Map<number, SurfaceCapEntry>();

    const attachCapCanvas = (
      entry: SurfaceCapEntry,
      layer: SurfaceLayerKind
    ): void => {
      const targetLayer = layer === 'fixed' ? fixedCapsLayer : docCapsLayer;
      if (entry.canvas.parentElement !== targetLayer) {
        targetLayer.appendChild(entry.canvas);
      }
      entry.layer = layer;
    };

    const sizeCapCanvas = (
      canvas: HTMLCanvasElement,
      width: number,
      depth: number,
      radiusLeft: number,
      radiusRight: number
    ): CanvasRenderingContext2D | null => {
      const cornerDrop = getCapCornerDrop({
        topLeft: radiusLeft,
        topRight: radiusRight,
      });
      const cssW = Math.ceil(width + CAP_OVERHANG_X * 2);
      const cssH = Math.ceil(depth + CAP_TOP_MARGIN + cornerDrop + CAP_BOTTOM_PAD);
      return sizeCanvas(canvas, cssW, cssH, dpr);
    };

    const surfaceManager = new SurfaceManager(
      configRef.current.selector,
      configRef.current.autoDetect,
      {
        onAdd(surface) {
          const canvas = document.createElement('canvas');
          canvas.setAttribute('aria-hidden', 'true');
          canvas.style.position = 'absolute';
          canvas.style.top = '0';
          canvas.style.left = '0';
          canvas.style.pointerEvents = 'none';
          canvas.style.visibility = 'hidden';
          canvas.style.willChange = 'transform';

          const cfgDepth = Math.max(0, configRef.current.maxDepth);
          const ctx = sizeCapCanvas(
            canvas,
            surface.rect.width,
            cfgDepth,
            surface.radiusTopLeft,
            surface.radiusTopRight
          );

          const entry: SurfaceCapEntry = {
            canvas,
            ctx,
            heightmap: createHeightmap(surface.rect.width, cfgDepth, surface.id),
            dirty: false,
            layer: surface.layer,
            lastWidth: surface.rect.width,
            lastMaxDepth: cfgDepth,
            lastRadiusLeft: surface.radiusTopLeft,
            lastRadiusRight: surface.radiusTopRight,
            lastX: Number.NaN,
            lastY: Number.NaN,
            lastVisible: false,
            lastClip: '',
          };
          caps.set(surface.id, entry);
          attachCapCanvas(entry, surface.layer);
        },
        onRemove(surface) {
          const entry = caps.get(surface.id);
          if (entry) {
            entry.canvas.remove();
            caps.delete(surface.id);
          }
        },
        onResize(surface) {
          const entry = caps.get(surface.id);
          if (!entry) return;
          const cfgDepth = Math.max(0, configRef.current.maxDepth);
          entry.heightmap = resizeHeightmap(
            entry.heightmap,
            surface.rect.width,
            cfgDepth
          );
          entry.ctx = sizeCapCanvas(
            entry.canvas,
            surface.rect.width,
            cfgDepth,
            surface.radiusTopLeft,
            surface.radiusTopRight
          );
          entry.lastWidth = surface.rect.width;
          entry.lastMaxDepth = cfgDepth;
          entry.lastRadiusLeft = surface.radiusTopLeft;
          entry.lastRadiusRight = surface.radiusTopRight;
          entry.dirty = true;
        },
      }
    );
    surfaceManager.start();

    let prevDrips = configRef.current.drips;
    let paused = isGloballyPaused();
    let rafId = 0;
    let lastTime = performance.now();
    let frameCount = 0;

    const syncCapPositions = (): void => {
      const docLayerRect = docCapsLayer.getBoundingClientRect();
      const cfgDepth = Math.max(0, configRef.current.maxDepth);
      const topPad = cfgDepth + CAP_TOP_MARGIN;

      for (const surface of surfaceManager.getSurfaces()) {
        const entry = caps.get(surface.id);
        if (!entry) continue;

        if (entry.layer !== surface.layer) {
          attachCapCanvas(entry, surface.layer);
          entry.lastX = Number.NaN;
          entry.lastY = Number.NaN;
        }

        if (
          Math.abs(entry.lastWidth - surface.rect.width) > 0.5 ||
          entry.lastMaxDepth !== cfgDepth ||
          Math.abs(entry.lastRadiusLeft - surface.radiusTopLeft) > 0.5 ||
          Math.abs(entry.lastRadiusRight - surface.radiusTopRight) > 0.5
        ) {
          entry.heightmap = resizeHeightmap(
            entry.heightmap,
            surface.rect.width,
            cfgDepth
          );
          entry.ctx = sizeCapCanvas(
            entry.canvas,
            surface.rect.width,
            cfgDepth,
            surface.radiusTopLeft,
            surface.radiusTopRight
          );
          entry.lastWidth = surface.rect.width;
          entry.lastMaxDepth = cfgDepth;
          entry.lastRadiusLeft = surface.radiusTopLeft;
          entry.lastRadiusRight = surface.radiusTopRight;
          entry.dirty = true;
        }

        let scrollClipped = false;
        let clipCss = '';
        if (surface.scrollParent) {
          const sr = surface.scrollParent.getBoundingClientRect();
          if (
            surface.rect.top < sr.top - 2 ||
            surface.rect.top > sr.bottom + 2 ||
            surface.rect.left + surface.rect.width < sr.left ||
            surface.rect.left > sr.right
          ) {
            scrollClipped = true;
          } else {
            const leftClip = Math.max(0, sr.left - (surface.rect.left - CAP_OVERHANG_X));
            const rightClip = Math.max(
              0,
              surface.rect.left + surface.rect.width + CAP_OVERHANG_X - sr.right
            );
            if (leftClip > 0 || rightClip > 0) {
              clipCss = `inset(0px ${Math.ceil(rightClip)}px 0px ${Math.ceil(leftClip)}px)`;
            }
          }
        }

        const hasSnow = getPeakDepth(entry.heightmap) >= 0.3;
        const visible =
          hasSnow && surface.inViewport && !surface.occluded && !scrollClipped;

        if (entry.lastVisible !== visible) {
          entry.canvas.style.visibility = visible ? 'visible' : 'hidden';
          entry.lastVisible = visible;
        }

        if (entry.lastClip !== clipCss) {
          entry.canvas.style.clipPath = clipCss;
          entry.lastClip = clipCss;
        }

        if (!visible) continue;

        const targetX =
          surface.layer === 'fixed'
            ? Math.round((surface.rect.left - CAP_OVERHANG_X) * 10) / 10
            : Math.round(
                (surface.rect.left - docLayerRect.left - CAP_OVERHANG_X) * 10
              ) / 10;
        const targetY =
          surface.layer === 'fixed'
            ? Math.round((surface.rect.top - topPad) * 10) / 10
            : Math.round((surface.rect.top - docLayerRect.top - topPad) * 10) /
              10;

        if (targetX !== entry.lastX || targetY !== entry.lastY) {
          entry.canvas.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
          entry.lastX = targetX;
          entry.lastY = targetY;
        }
      }
    };

    const collideFlakesWithSurfaces = (): void => {
      const visibleSurfaces: TrackedSurface[] = [];
      for (const s of surfaceManager.getSurfaces()) {
        if (s.inViewport && !s.occluded) {
          visibleSurfaces.push(s);
        }
      }
      if (visibleSurfaces.length === 0) return;

      const { flakes, width } = pool;
      for (let i = 0; i < flakes.length; i++) {
        const flake = flakes[i];
        if (!flake) continue;

        for (let j = 0; j < visibleSurfaces.length; j++) {
          const surface = visibleSurfaces[j];
          if (!surface) continue;

          const { rect } = surface;
          if (flake.y < rect.top || flake.prevY > rect.top) continue;

          const hitLocalX = detectTopEdgeHit(
            flake.prevX,
            flake.prevY,
            flake.x,
            flake.y,
            rect.left,
            rect.top,
            rect.width
          );
          if (hitLocalX === null) continue;

          // Parallax depth pass-through lets snow reach buttons/cards nested below wide upper boxes.
          if (Math.random() > SURFACE_CATCH_PROBABILITY) {
            continue;
          }

          const entry = caps.get(surface.id);
          if (entry) {
            const amount = flake.size * DEPOSIT_PER_FLAKE_FACTOR;
            const res = addSnowAt(entry.heightmap, hitLocalX, amount);
            if (res.changed) {
              entry.heightmap = res.map;
              entry.dirty = true;
            }
          }

          // Caught flake disappears even when surface is full.
          recycleFlakeAtTop(flake, width);
          break;
        }
      }
    };

    const renderDirtyCaps = (): void => {
      const dripsEnabled = configRef.current.drips;
      const dripsChanged = dripsEnabled !== prevDrips;
      prevDrips = dripsEnabled;

      for (const surface of surfaceManager.getSurfaces()) {
        const entry = caps.get(surface.id);
        if (!entry) continue;
        if (dripsChanged && getPeakDepth(entry.heightmap) >= 0.3) {
          entry.dirty = true;
        }
        if (entry.dirty && entry.ctx) {
          renderSnowCap(
            entry.ctx,
            entry.heightmap,
            surface.rect.width,
            dripsEnabled,
            dpr,
            {
              topLeft: surface.radiusTopLeft,
              topRight: surface.radiusTopRight,
            }
          );
          entry.dirty = false;
        }
      }
    };

    const resize = (): void => {
      const nextDpr = getEffectiveDpr();
      const dprChanged = nextDpr !== dpr;
      dpr = nextDpr;
      const w = window.innerWidth;
      const h = window.innerHeight;
      flakeCtx = sizeCanvas(flakeCanvas, w, h, dpr);
      resizeFlakePool(pool, w, h);
      if (dprChanged) {
        for (const surface of surfaceManager.getSurfaces()) {
          const entry = caps.get(surface.id);
          if (!entry) continue;
          entry.ctx = sizeCapCanvas(
            entry.canvas,
            surface.rect.width,
            entry.lastMaxDepth,
            surface.radiusTopLeft,
            surface.radiusTopRight
          );
          entry.dirty = true;
        }
      }
      surfaceManager.scheduleScan();
    };

    const onScroll = (): void => {
      surfaceManager.syncRectsAndOcclusion(true);
      syncCapPositions();
    };

    const tick = (now: number): void => {
      if (paused || document.hidden) {
        rafId = 0;
        return;
      }

      const dt = (now - lastTime) / 1000;
      lastTime = now;
      frameCount++;

      const cfg = configRef.current;
      surfaceManager.updateConfig(cfg.selector, cfg.autoDetect);
      surfaceManager.syncRectsAndOcclusion(frameCount % 4 === 0);
      stepFlakes(pool, dt, cfg.wind, cfg.intensity);
      collideFlakesWithSurfaces();
      renderDirtyCaps();
      syncCapPositions();

      if (flakeCtx) {
        renderFlakes(flakeCtx, pool, sprites, pool.width, pool.height, dpr);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const scheduleTick = (): void => {
      if (rafId === 0 && !paused && !document.hidden) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onVisibility = (): void => {
      if (document.hidden) {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        scheduleTick();
      }
    };

    const unregister = registerEngine({
      setPaused(nextPaused: boolean) {
        paused = nextPaused;
        if (paused && rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        } else if (!paused) {
          scheduleTick();
        }
      },
      clear() {
        resetFlakePool(pool);
        if (flakeCtx) {
          flakeCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          flakeCtx.clearRect(0, 0, pool.width, pool.height);
        }
        for (const surface of surfaceManager.getSurfaces()) {
          const entry = caps.get(surface.id);
          if (!entry) continue;
          entry.heightmap = clearHeightmap(entry.heightmap);
          entry.dirty = true;
        }
        renderDirtyCaps();
        syncCapPositions();
      },
    });

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    document.addEventListener('visibilitychange', onVisibility);
    scheduleTick();

    return () => {
      unregister();
      surfaceManager.destroy();
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', onScroll, { capture: true });
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      for (const entry of caps.values()) {
        entry.canvas.remove();
      }
      caps.clear();
      docCapsLayer.remove();
      root.remove();
    };
  }, [enabled, reducedMotion, zIndex]);

  return null;
}
