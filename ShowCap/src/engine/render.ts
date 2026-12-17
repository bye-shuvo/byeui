import {
  COLUMN_WIDTH,
  computeDripProfile,
  getPeakDepth,
  MAX_DRIP_DEPTH,
  type Heightmap,
} from './accumulation';
import type { FlakePool } from './flakes';

export const MAX_DPR = 2;
export const CAP_OVERHANG_X = 4;
export const CAP_TOP_MARGIN = 6;
export const CAP_BOTTOM_PAD = MAX_DRIP_DEPTH + 6;
export const MAX_CORNER_DROP = 28;
const SPRITE_PX = 48;

export interface TopCornerRadii {
  topLeft: number;
  topRight: number;
}

/**
 * Vertical drop of an element's top border at local x in [0, width] due to top-left and top-right border-radius.
 */
export function cornerDropAt(
  localX: number,
  width: number,
  topLeft: number,
  topRight: number
): number {
  const x = Math.max(0, Math.min(width, localX));
  const rL = Math.min(MAX_CORNER_DROP, Math.max(0, topLeft));
  const rR = Math.min(MAX_CORNER_DROP, Math.max(0, topRight));

  if (rL > 0 && x < rL) {
    const dx = rL - x;
    return rL - Math.sqrt(Math.max(0, rL * rL - dx * dx));
  }
  if (rR > 0 && x > width - rR) {
    const dx = x - (width - rR);
    return rR - Math.sqrt(Math.max(0, rR * rR - dx * dx));
  }
  return 0;
}

export function getCapCornerDrop(corners?: TopCornerRadii): number {
  if (!corners) return 0;
  return Math.min(
    MAX_CORNER_DROP,
    Math.max(0, corners.topLeft, corners.topRight)
  );
}

export type FlakeSprites = readonly [
  HTMLCanvasElement,
  HTMLCanvasElement,
  HTMLCanvasElement,
];

export function getEffectiveDpr(): number {
  if (typeof window === 'undefined') return 1;
  const raw = window.devicePixelRatio || 1;
  return Math.max(1, Math.min(MAX_DPR, raw));
}

export function sizeCanvas(
  canvas: HTMLCanvasElement,
  cssWidth: number,
  cssHeight: number,
  dpr: number
): CanvasRenderingContext2D | null {
  const safeW = Math.max(1, cssWidth);
  const safeH = Math.max(1, cssHeight);
  const pixelWidth = Math.max(1, Math.round(safeW * dpr));
  const pixelHeight = Math.max(1, Math.round(safeH * dpr));
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  if (canvas.style.width !== `${safeW}px`) {
    canvas.style.width = `${safeW}px`;
  }
  if (canvas.style.height !== `${safeH}px`) {
    canvas.style.height = `${safeH}px`;
  }
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  return ctx;
}

function makeSpriteCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_PX;
  canvas.height = SPRITE_PX;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.translate(SPRITE_PX / 2, SPRITE_PX / 2);
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }
  return [canvas, ctx];
}

function drawSixFold(
  ctx: CanvasRenderingContext2D,
  drawArm: (ctx: CanvasRenderingContext2D) => void
): void {
  const step = Math.PI / 3;
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate(i * step);
    drawArm(ctx);
    ctx.restore();
  }
}

/**
 * Generates 3 crisp Canvas 2D snowflake sprites inspired by U+2744, U+2745, and U+2746.
 */
export function createFlakeSprites(): FlakeSprites {
  const r = SPRITE_PX * 0.42;

  const [c0, ctx0] = makeSpriteCanvas();
  if (ctx0) {
    ctx0.lineWidth = 2.4;
    drawSixFold(ctx0, (c) => {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -r);
      c.moveTo(0, -r * 0.56);
      c.lineTo(-r * 0.24, -r * 0.78);
      c.moveTo(0, -r * 0.56);
      c.lineTo(r * 0.24, -r * 0.78);
      c.moveTo(0, -r * 0.32);
      c.lineTo(-r * 0.14, -r * 0.44);
      c.moveTo(0, -r * 0.32);
      c.lineTo(r * 0.14, -r * 0.44);
      c.stroke();
    });
  }

  const [c1, ctx1] = makeSpriteCanvas();
  if (ctx1) {
    ctx1.lineWidth = 2.3;
    drawSixFold(ctx1, (c) => {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -r);
      const bx = Math.sin(Math.PI / 6) * r * 0.48;
      const by = -Math.cos(Math.PI / 6) * r * 0.48;
      c.moveTo(0, -r * 0.62);
      c.lineTo(bx, by);
      c.moveTo(0, -r * 0.62);
      c.lineTo(-bx, by);
      c.stroke();

      c.beginPath();
      c.moveTo(-1.8, -r * 0.85);
      c.lineTo(1.8, -r * 0.85);
      c.lineTo(2.4, -r);
      c.lineTo(-2.4, -r);
      c.closePath();
      c.fill();
    });
  }

  const [c2, ctx2] = makeSpriteCanvas();
  if (ctx2) {
    ctx2.lineWidth = 3.0;
    drawSixFold(ctx2, (c) => {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -r * 0.96);
      c.stroke();

      c.beginPath();
      c.moveTo(0, -r * 0.48);
      c.lineTo(-r * 0.3, -r * 0.72);
      c.lineTo(-r * 0.2, -r * 0.82);
      c.lineTo(0, -r * 0.66);
      c.lineTo(r * 0.2, -r * 0.82);
      c.lineTo(r * 0.3, -r * 0.72);
      c.closePath();
      c.fill();
    });
  }

  return [c0, c1, c2];
}

export function renderFlakes(
  ctx: CanvasRenderingContext2D,
  pool: FlakePool,
  sprites: FlakeSprites,
  width: number,
  height: number,
  dpr: number
): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const { flakes } = pool;
  for (let i = 0; i < flakes.length; i++) {
    const flake = flakes[i];
    if (!flake) continue;

    const half = flake.size * 0.5;
    if (flake.y + half < 0 || flake.y - half > height) {
      continue;
    }

    const cos = Math.cos(flake.rotation) * dpr;
    const sin = Math.sin(flake.rotation) * dpr;
    ctx.setTransform(cos, sin, -sin, cos, flake.x * dpr, flake.y * dpr);
    ctx.globalAlpha = flake.opacity;
    ctx.drawImage(
      sprites[flake.spriteIndex],
      -half,
      -half,
      flake.size,
      flake.size
    );
  }

  ctx.globalAlpha = 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

/**
 * Renders lumpy, softly 3D-shaded snow cap patches with rounded overhanging edges,
 * hugging the element's top-left and top-right border radii and optional drips (<= 8 px).
 * Only contiguous columns with actual snow (>= 0.3 px) are drawn so bare regions stay completely clean.
 */
export function renderSnowCap(
  ctx: CanvasRenderingContext2D,
  map: Heightmap,
  surfaceWidth: number,
  dripsEnabled: boolean,
  dpr: number,
  corners: TopCornerRadii = { topLeft: 0, topRight: 0 }
): void {
  const rL = Math.min(MAX_CORNER_DROP, Math.max(0, corners.topLeft));
  const rR = Math.min(MAX_CORNER_DROP, Math.max(0, corners.topRight));
  const maxDrop = Math.max(rL, rR);
  const topPad = map.maxDepth + CAP_TOP_MARGIN;
  const cssWidth = Math.ceil(surfaceWidth + CAP_OVERHANG_X * 2);
  const cssHeight = Math.ceil(topPad + maxDrop + CAP_BOTTOM_PAD);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssWidth, cssHeight);

  const peak = getPeakDepth(map);
  if (peak < 0.3) return;

  const cols = map.columns;
  const n = cols.length;
  const ox = CAP_OVERHANG_X;
  const oy = topPad;
  const drips = computeDripProfile(map, dripsEnabled);

  const sampleCol = (
    arr: Float32Array,
    localX: number
  ): number => {
    const f = localX / COLUMN_WIDTH - 0.5;
    const i0 = Math.max(0, Math.min(n - 1, Math.floor(f)));
    const i1 = Math.max(0, Math.min(n - 1, i0 + 1));
    const t = Math.max(0, Math.min(1, f - i0));
    return (arr[i0] ?? 0) * (1 - t) + (arr[i1] ?? 0) * t;
  };

  // Split into contiguous snow patches so zero-height regions render nothing.
  const runs: Array<{ start: number; end: number }> = [];
  let runStart = -1;
  for (let i = 0; i < n; i++) {
    const h = cols[i] ?? 0;
    if (h >= 0.3) {
      if (runStart === -1) runStart = i;
    } else if (runStart !== -1) {
      runs.push({ start: runStart, end: i - 1 });
      runStart = -1;
    }
  }
  if (runStart !== -1) {
    runs.push({ start: runStart, end: n - 1 });
  }

  for (const run of runs) {
    let runPeak = 0;
    for (let i = run.start; i <= run.end; i++) {
      const h = cols[i] ?? 0;
      if (h > runPeak) runPeak = h;
    }
    if (runPeak < 0.3) continue;

    const overhang = Math.min(
      CAP_OVERHANG_X,
      0.8 + (runPeak / Math.max(1, map.maxDepth)) * 3.2
    );
    const patchLeftLocal = run.start * COLUMN_WIDTH;
    const patchRightLocal = Math.min(surfaceWidth, (run.end + 1) * COLUMN_WIDTH);
    const leftX = ox + patchLeftLocal - (run.start === 0 ? overhang : 0);
    const rightX = ox + patchRightLocal + (run.end === n - 1 ? overhang : 0);
    const leftDrop = cornerDropAt(patchLeftLocal, surfaceWidth, rL, rR);
    const rightDrop = cornerDropAt(patchRightLocal, surfaceWidth, rL, rR);
    const leftBaseY = oy + leftDrop;
    const rightBaseY = oy + rightDrop;

    const topPoints: Array<{ x: number; y: number }> = [];
    for (let i = run.start; i <= run.end; i++) {
      const h = cols[i] ?? 0;
      const localX = Math.min(surfaceWidth, (i + 0.5) * COLUMN_WIDTH);
      const drop = cornerDropAt(localX, surfaceWidth, rL, rR);
      const x = ox + localX;
      const lump =
        h > 1.5
          ? Math.sin(i * 0.85 + map.seed * 1.9) * Math.min(1.4, h * 0.12)
          : 0;
      topPoints.push({ x, y: oy + drop - Math.max(0, h + lump) });
    }

    // Sample bottom contour finely (2 px) over rounded corner arcs so the cap hugs border-radius smoothly.
    const bottomPoints: Array<{ x: number; y: number }> = [];
    let lx = patchRightLocal;
    while (lx >= patchLeftLocal) {
      const h = sampleCol(cols, lx);
      const d = sampleCol(drips, lx);
      const drop = cornerDropAt(lx, surfaceWidth, rL, rR);
      const localLip = Math.min(1.6, (h / 3) * 1.3);
      const cornerAtten = Math.max(0, 1 - drop / 6);
      bottomPoints.push({
        x: ox + lx,
        y: oy + drop + localLip + d * cornerAtten,
      });
      if (lx === patchLeftLocal) break;
      const inCorner = (rL > 0 && lx <= rL + 2) || (rR > 0 && lx >= surfaceWidth - rR - 2);
      const step = inCorner ? 2 : COLUMN_WIDTH;
      lx = Math.max(patchLeftLocal, lx - step);
    }

    const buildPath = (): void => {
      ctx.beginPath();
      const firstTop = topPoints[0] ?? { x: leftX, y: leftBaseY };
      const startY = leftBaseY + 0.5;
      ctx.moveTo(leftX, startY);
      ctx.quadraticCurveTo(leftX, firstTop.y, firstTop.x, firstTop.y);

      for (let i = 0; i < topPoints.length - 1; i++) {
        const p0 = topPoints[i]!;
        const p1 = topPoints[i + 1]!;
        ctx.quadraticCurveTo(
          p0.x,
          p0.y,
          (p0.x + p1.x) * 0.5,
          (p0.y + p1.y) * 0.5
        );
      }

      const lastTop = topPoints[topPoints.length - 1] ?? {
        x: rightX,
        y: rightBaseY,
      };
      ctx.lineTo(lastTop.x, lastTop.y);
      const endY = rightBaseY + 0.5;
      ctx.quadraticCurveTo(rightX, lastTop.y, rightX, endY);

      const firstBottom = bottomPoints[0] ?? { x: rightX, y: endY + 0.4 };
      ctx.quadraticCurveTo(rightX, endY + 1.1, firstBottom.x, firstBottom.y);

      for (let i = 0; i < bottomPoints.length - 1; i++) {
        const p0 = bottomPoints[i]!;
        const p1 = bottomPoints[i + 1]!;
        ctx.quadraticCurveTo(
          p0.x,
          p0.y,
          (p0.x + p1.x) * 0.5,
          (p0.y + p1.y) * 0.5
        );
      }

      const lastBottom = bottomPoints[bottomPoints.length - 1] ?? {
        x: leftX,
        y: startY + 0.4,
      };
      ctx.lineTo(lastBottom.x, lastBottom.y);
      ctx.quadraticCurveTo(leftX, startY + 1.1, leftX, startY);
      ctx.closePath();
    };

    ctx.save();
    ctx.shadowColor = 'rgba(10, 26, 48, 0.28)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    buildPath();
    ctx.fillStyle = '#f8fbff';
    ctx.fill();
    ctx.restore();

    ctx.save();
    buildPath();
    ctx.clip();

    const grad = ctx.createLinearGradient(
      0,
      oy - runPeak - 2,
      0,
      oy + maxDrop + MAX_DRIP_DEPTH + 2
    );
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#eef5fc');
    grad.addColorStop(1, '#c7daee');
    ctx.fillStyle = grad;
    ctx.fillRect(
      leftX - 2,
      oy - runPeak - 4,
      rightX - leftX + 4,
      runPeak + maxDrop + MAX_DRIP_DEPTH + 8
    );

    ctx.beginPath();
    const firstTop = topPoints[0] ?? { x: leftX, y: leftBaseY };
    ctx.moveTo(firstTop.x, firstTop.y + 0.7);
    for (let i = 0; i < topPoints.length - 1; i++) {
      const p0 = topPoints[i]!;
      const p1 = topPoints[i + 1]!;
      ctx.quadraticCurveTo(
        p0.x,
        p0.y + 0.7,
        (p0.x + p1.x) * 0.5,
        (p0.y + p1.y) * 0.5 + 0.7
      );
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.restore();
  }
}
