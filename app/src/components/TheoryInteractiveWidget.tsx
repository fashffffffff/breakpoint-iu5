import { useEffect, useRef, useState } from 'react';
import { Activity } from 'lucide-react';
import { playTone } from '../platform/sound';
import { hapticFeedback } from '../platform/telegram';

type TaylorFnKind = 'sin' | 'tan' | 'exp';

const SUPPORTED_TOPICS = new Set([
  'theory-limits-equiv',
  'theory-derivatives',
  'theory-dynamics-friction',
]);

const COLORS = {
  bg: '#071224',
  headerBg: '#0b1b36',
  grid: 'rgba(65, 130, 230, 0.14)',
  gridMajor: 'rgba(82, 148, 248, 0.25)',
  axis: 'rgba(158, 180, 214, 0.54)',
  paper: '#f2f6fc',
  tick: '#9eb4d6',
  mint: '#18e09b',
  yellow: '#ffd447',
  red: '#f04438',
  panelBg: 'rgba(7, 18, 36, 0.90)',
  panelBorder: 'rgba(158, 180, 214, 0.28)',
};

const MASS_KG = 2;
const GRAVITY = 9.81;
const NORMAL_N = MASS_KG * GRAVITY; // 19.62 Н

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Viewport {
  rect: Rect;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function toPxX(x: number, vp: Viewport): number {
  const span = Math.max(vp.xMax - vp.xMin, 1e-6);
  return vp.rect.left + ((x - vp.xMin) / span) * vp.rect.width;
}

function toPxY(y: number, vp: Viewport): number {
  const span = Math.max(vp.yMax - vp.yMin, 1e-6);
  return vp.rect.top + ((vp.yMax - y) / span) * vp.rect.height;
}

function pxToWorldX(px: number, vp: Viewport): number {
  const ratio = (px - vp.rect.left) / Math.max(vp.rect.width, 1);
  return vp.xMin + clamp(ratio, 0, 1) * (vp.xMax - vp.xMin);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function niceStep(span: number, targetTicks: number): number {
  const safeSpan = Math.max(Math.abs(span), 1e-6);
  const raw = safeSpan / Math.max(2, targetTicks);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  if (norm < 1.5) return 1 * mag;
  if (norm < 3) return 2 * mag;
  if (norm < 7) return 5 * mag;
  return 10 * mag;
}

function formatTick(val: number, step: number): string {
  if (Math.abs(val) < step * 1e-4) return '0';
  const decimals = step >= 1 ? 0 : Math.min(2, Math.max(1, -Math.floor(Math.log10(step))));
  const rounded = Number(val.toFixed(decimals));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

function drawGridAndAxes(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  xAxisLabel?: string,
  yAxisLabel?: string
): void {
  const { rect, xMin, xMax, yMin, yMax } = vp;
  const xStep = niceStep(xMax - xMin, rect.width < 280 ? 4 : 6);
  const yStep = niceStep(yMax - yMin, rect.height < 200 ? 4 : 5);

  ctx.save();
  ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

  const firstX = Math.ceil(xMin / xStep) * xStep;
  for (let x = firstX; x <= xMax + xStep * 0.001; x += xStep) {
    const px = toPxX(x, vp);
    if (px < rect.left - 1 || px > rect.left + rect.width + 1) continue;
    const isZero = Math.abs(x) < xStep * 1e-4;
    ctx.strokeStyle = isZero ? COLORS.axis : COLORS.grid;
    ctx.lineWidth = isZero ? 1.3 : 1;
    ctx.beginPath();
    ctx.moveTo(px, rect.top);
    ctx.lineTo(px, rect.top + rect.height);
    ctx.stroke();

    ctx.fillStyle = COLORS.tick;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(formatTick(x, xStep), px, rect.top + rect.height + 6);
  }

  const firstY = Math.ceil(yMin / yStep) * yStep;
  for (let y = firstY; y <= yMax + yStep * 0.001; y += yStep) {
    const py = toPxY(y, vp);
    if (py < rect.top - 1 || py > rect.top + rect.height + 1) continue;
    const isZero = Math.abs(y) < yStep * 1e-4;
    ctx.strokeStyle = isZero ? COLORS.axis : COLORS.grid;
    ctx.lineWidth = isZero ? 1.3 : 1;
    ctx.beginPath();
    ctx.moveTo(rect.left, py);
    ctx.lineTo(rect.left + rect.width, py);
    ctx.stroke();

    ctx.fillStyle = COLORS.tick;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatTick(y, yStep), rect.left - 7, py);
  }

  ctx.strokeStyle = COLORS.gridMajor;
  ctx.lineWidth = 1;
  ctx.strokeRect(rect.left, rect.top, rect.width, rect.height);

  if (xAxisLabel) {
    ctx.fillStyle = COLORS.paper;
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(xAxisLabel, rect.left + rect.width - 4, rect.top + rect.height - 4);
  }
  if (yAxisLabel) {
    ctx.fillStyle = COLORS.paper;
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(yAxisLabel, rect.left + 6, rect.top + 5);
  }
  ctx.restore();
}

function drawPlotCurve(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  evaluator: (x: number) => number | null,
  color: string,
  lineWidth: number,
  dashed: boolean,
  glow = true
): void {
  const samples = 420;
  const spanX = vp.xMax - vp.xMin;
  const jumpLimit = (vp.yMax - vp.yMin) * 0.85;

  ctx.save();
  ctx.beginPath();
  ctx.rect(vp.rect.left, vp.rect.top, vp.rect.width, vp.rect.height);
  ctx.clip();

  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (glow) {
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
  }
  if (dashed) {
    ctx.setLineDash([7, 5]);
  }

  ctx.beginPath();
  let penDown = false;
  let prevY = 0;

  for (let i = 0; i <= samples; i++) {
    const x = vp.xMin + (i / samples) * spanX;
    const y = evaluator(x);
    if (y === null || !Number.isFinite(y) || Math.abs(y) > 1e5) {
      penDown = false;
      continue;
    }

    if (penDown && Math.abs(y - prevY) > jumpLimit) {
      penDown = false;
    }

    const px = toPxX(x, vp);
    const py = toPxY(y, vp);

    if (!penDown) {
      ctx.moveTo(px, py);
      penDown = true;
    } else {
      ctx.lineTo(px, py);
    }
    prevY = y;
  }

  ctx.stroke();
  ctx.restore();
}

function drawLegendBox(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  items: Array<{ label: string; color: string; dashed?: boolean }>
): void {
  ctx.save();
  ctx.font = '700 11px system-ui, -apple-system, sans-serif';
  const widths = items.map((it) => 20 + ctx.measureText(it.label).width);
  const gap = 10;
  const totalW = 14 + widths.reduce((a, b) => a + b, 0) + Math.max(0, items.length - 1) * gap;

  ctx.fillStyle = COLORS.panelBg;
  ctx.strokeStyle = COLORS.panelBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, left, top, totalW, 24, 5);
  ctx.fill();
  ctx.stroke();

  let cx = left + 8;
  const cy = top + 12;

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    ctx.strokeStyle = it.color;
    ctx.lineWidth = 2.4;
    ctx.setLineDash(it.dashed ? [4, 3] : []);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 14, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = it.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.label, cx + 18, cy + 0.5);
    cx += widths[i] + gap;
  }
  ctx.restore();
}

/* ==================== Math Helpers for Widget 1 (Taylor) ==================== */

function evalExactFn(fnKind: TaylorFnKind, x: number): number | null {
  if (!Number.isFinite(x)) return null;
  if (fnKind === 'sin') return Math.sin(x);
  if (fnKind === 'exp') return Math.exp(x);
  const cosX = Math.cos(x);
  if (Math.abs(cosX) < 1e-4) return null;
  const val = Math.tan(x);
  return Number.isFinite(val) ? val : null;
}

function evalTaylorFn(fnKind: TaylorFnKind, degree: number, x: number): number {
  if (!Number.isFinite(x)) return 0;
  const x2 = x * x;
  const x3 = x2 * x;
  const x4 = x2 * x2;
  const x5 = x4 * x;
  const x7 = x5 * x2;

  if (fnKind === 'sin') {
    let sum = x;
    if (degree >= 3) sum -= x3 / 6;
    if (degree >= 5) sum += x5 / 120;
    if (degree >= 7) sum -= x7 / 5040;
    return sum;
  }

  if (fnKind === 'tan') {
    let sum = x;
    if (degree >= 3) sum += x3 / 3;
    if (degree >= 5) sum += (2 * x5) / 15;
    if (degree >= 7) sum += (17 * x7) / 315;
    return sum;
  }

  // e^x
  let sum = 1 + x;
  if (degree >= 2) sum += x2 / 2;
  if (degree >= 3) sum += x3 / 6;
  if (degree >= 5) sum += x4 / 24 + x5 / 120;
  return sum;
}

function getTaylorLabel(fnKind: TaylorFnKind): string {
  if (fnKind === 'sin') return 'sin x';
  if (fnKind === 'tan') return 'tan x';
  return 'eˣ';
}

/* ==================== Math Helpers for Widget 2 (Derivatives) ==================== */

function evalCubic(x: number): number {
  return (x * x * x) / 3 - x;
}

function evalCubicDeriv(x: number): number {
  return x * x - 1;
}

function getDerivColor(slope: number): string {
  if (slope > 0.05) return COLORS.mint;
  if (slope < -0.05) return COLORS.red;
  return COLORS.yellow;
}

/* ==================== Canvas Renderers ==================== */

function renderTaylorCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fnKind: TaylorFnKind,
  degree: number,
  probeX: number
): Viewport {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  const isNarrow = width < 400;
  const padLeft = isNarrow ? 36 : 44;
  const padRight = 14;
  const padTop = isNarrow ? 42 : 40;
  const padBottom = 28;

  const vp: Viewport = {
    rect: {
      left: padLeft,
      top: padTop,
      width: Math.max(60, width - padLeft - padRight),
      height: Math.max(60, height - padTop - padBottom),
    },
    xMin: -2.2,
    xMax: 2.2,
    yMin: fnKind === 'exp' ? -1 : -2.5,
    yMax: fnKind === 'exp' ? 5 : 2.5,
  };

  drawGridAndAxes(ctx, vp, 'x');

  // Vertical asymptote markers for tan(x) at +-pi/2
  if (fnKind === 'tan') {
    ctx.save();
    ctx.strokeStyle = 'rgba(240, 68, 56, 0.32)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    for (const asym of [-Math.PI / 2, Math.PI / 2]) {
      const ax = toPxX(asym, vp);
      ctx.beginPath();
      ctx.moveTo(ax, vp.rect.top);
      ctx.lineTo(ax, vp.rect.top + vp.rect.height);
      ctx.stroke();
    }
    ctx.restore();
  }

  const taylorColor = degree === 1 ? COLORS.red : COLORS.yellow;

  // Exact f(x) in crisp mint
  drawPlotCurve(ctx, vp, (x) => evalExactFn(fnKind, x), COLORS.mint, 2.6, false, true);

  // Taylor polynomial T_n(x): subtle solid glow + dashed main curve
  drawPlotCurve(
    ctx,
    vp,
    (x) => evalTaylorFn(fnKind, degree, x),
    degree === 1 ? 'rgba(240, 68, 56, 0.35)' : 'rgba(255, 212, 71, 0.35)',
    3.6,
    false,
    true
  );
  drawPlotCurve(
    ctx,
    vp,
    (x) => evalTaylorFn(fnKind, degree, x),
    taylorColor,
    2.4,
    true,
    false
  );

  // Probe vertical line and dots
  const clampedProbe = clamp(probeX, -2.0, 2.0);
  const px = toPxX(clampedProbe, vp);
  const exactY = evalExactFn(fnKind, clampedProbe);
  const taylorY = evalTaylorFn(fnKind, degree, clampedProbe);

  ctx.save();
  ctx.strokeStyle = 'rgba(242, 246, 252, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(px, vp.rect.top);
  ctx.lineTo(px, vp.rect.top + vp.rect.height);
  ctx.stroke();
  ctx.setLineDash([]);

  // Error bar between f(x0) and T_n(x0) inside viewport
  if (exactY !== null && Number.isFinite(exactY) && Number.isFinite(taylorY)) {
    const pyExact = clamp(toPxY(exactY, vp), vp.rect.top, vp.rect.top + vp.rect.height);
    const pyTaylor = clamp(toPxY(taylorY, vp), vp.rect.top, vp.rect.top + vp.rect.height);
    if (Math.abs(pyExact - pyTaylor) > 2) {
      ctx.strokeStyle = 'rgba(255, 212, 71, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(px, pyExact);
      ctx.lineTo(px, pyTaylor);
      ctx.stroke();
    }
  }

  const drawDot = (yVal: number | null, color: string) => {
    if (yVal === null || !Number.isFinite(yVal)) return;
    if (yVal < vp.yMin - 0.1 || yVal > vp.yMax + 0.1) return;
    const py = toPxY(yVal, vp);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.bg;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  };

  drawDot(taylorY, taylorColor);
  drawDot(exactY, COLORS.mint);
  ctx.restore();

  drawLegendBox(ctx, vp.rect.left, 8, [
    { label: `f(x) = ${getTaylorLabel(fnKind)}`, color: COLORS.mint, dashed: false },
    { label: `T${degree}(x)`, color: taylorColor, dashed: true },
  ]);

  // Top-right probe hint pill
  if (!isNarrow) {
    ctx.save();
    const hint = `x₀ = ${clampedProbe.toFixed(2)}`;
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    const tw = ctx.measureText(hint).width + 14;
    const rx = vp.rect.left + vp.rect.width - tw;
    ctx.fillStyle = COLORS.panelBg;
    ctx.strokeStyle = COLORS.panelBorder;
    ctx.lineWidth = 1;
    roundRect(ctx, rx, 8, tw, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.paper;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hint, rx + tw / 2, 20.5);
    ctx.restore();
  }

  return vp;
}

function renderDerivativeCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  probeX: number
): Viewport {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  const isNarrow = width < 400;
  const padLeft = isNarrow ? 36 : 44;
  const padRight = 14;
  const padTop = 40;
  const padBottom = 28;

  const vp: Viewport = {
    rect: {
      left: padLeft,
      top: padTop,
      width: Math.max(60, width - padLeft - padRight),
      height: Math.max(60, height - padTop - padBottom),
    },
    xMin: -2.3,
    xMax: 2.3,
    yMin: -2.2,
    yMax: 2.2,
  };

  drawGridAndAxes(ctx, vp, 'x');

  // Faint vertical guide ticks at local extrema x = -1 and x = +1
  ctx.save();
  ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  for (const ext of [
    { x: -1, y: 2 / 3, tag: 'max (+0.67)' },
    { x: 1, y: -2 / 3, tag: 'min (-0.67)' },
  ]) {
    const ex = toPxX(ext.x, vp);
    const ey = toPxY(ext.y, vp);

    ctx.strokeStyle = 'rgba(255, 212, 71, 0.28)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(ex, vp.rect.top);
    ctx.lineTo(ex, vp.rect.top + vp.rect.height);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = COLORS.bg;
    ctx.strokeStyle = 'rgba(255, 212, 71, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ex, ey, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 212, 71, 0.85)';
    ctx.textAlign = 'center';
    ctx.textBaseline = ext.y > 0 ? 'bottom' : 'top';
    ctx.fillText(ext.tag, ex, ey + (ext.y > 0 ? -8 : 8));
  }
  ctx.restore();

  // Cubic curve f(x) = x^3/3 - x
  drawPlotCurve(ctx, vp, evalCubic, 'rgba(158, 180, 214, 0.45)', 3.6, false, false);
  drawPlotCurve(ctx, vp, evalCubic, COLORS.paper, 2.3, false, true);

  const x0 = clamp(probeX, -2.1, 2.1);
  const y0 = evalCubic(x0);
  const slope = evalCubicDeriv(x0);
  const tangentColor = getDerivColor(slope);

  // Tangent line clipped to plot area
  ctx.save();
  ctx.beginPath();
  ctx.rect(vp.rect.left, vp.rect.top, vp.rect.width, vp.rect.height);
  ctx.clip();

  const xA = vp.xMin;
  const yA = y0 + slope * (xA - x0);
  const xB = vp.xMax;
  const yB = y0 + slope * (xB - x0);

  ctx.strokeStyle = tangentColor;
  ctx.lineWidth = 2.5;
  ctx.shadowColor = tangentColor;
  ctx.shadowBlur = 9;
  ctx.beginPath();
  ctx.moveTo(toPxX(xA, vp), toPxY(yA, vp));
  ctx.lineTo(toPxX(xB, vp), toPxY(yB, vp));
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Slope triangle: Δx = 1, Δy = f'(x0)
  const drawLeft = x0 > 1.2;
  const triX1 = drawLeft ? x0 - 1 : x0;
  const triY1 = y0 + slope * (triX1 - x0);
  const triX2 = triX1 + 1;
  const triY2 = y0 + slope * (triX2 - x0);

  const px1 = toPxX(triX1, vp);
  const py1 = toPxY(triY1, vp);
  const px2 = toPxX(triX2, vp);
  const py2 = toPxY(triY2, vp);

  // Shaded triangle fill
  ctx.fillStyle =
    slope > 0.05
      ? 'rgba(24, 224, 155, 0.14)'
      : slope < -0.05
        ? 'rgba(240, 68, 56, 0.14)'
        : 'rgba(255, 212, 71, 0.14)';
  ctx.beginPath();
  ctx.moveTo(px1, py1);
  ctx.lineTo(px2, py1);
  ctx.lineTo(px2, py2);
  ctx.closePath();
  ctx.fill();

  // Legs of slope triangle
  ctx.strokeStyle = 'rgba(242, 246, 252, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(px1, py1);
  ctx.lineTo(px2, py1);
  ctx.stroke();

  ctx.strokeStyle = tangentColor;
  ctx.setLineDash([]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px2, py1);
  ctx.lineTo(px2, py2);
  ctx.stroke();

  // Labels on legs (if visible inside plot)
  ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = COLORS.paper;
  ctx.textAlign = 'center';
  ctx.textBaseline = slope >= 0 ? 'top' : 'bottom';
  const dxLabelY = clamp(py1 + (slope >= 0 ? 4 : -4), vp.rect.top + 8, vp.rect.top + vp.rect.height - 8);
  ctx.fillText('Δx = 1', (px1 + px2) / 2, dxLabelY);

  if (Math.abs(py2 - py1) > 14) {
    ctx.fillStyle = tangentColor;
    ctx.textAlign = px2 + 54 < vp.rect.left + vp.rect.width ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    const dyOffset = px2 + 54 < vp.rect.left + vp.rect.width ? 6 : -6;
    const dyLabelY = clamp((py1 + py2) / 2, vp.rect.top + 10, vp.rect.top + vp.rect.height - 10);
    ctx.fillText(`Δy = ${slope.toFixed(2)}`, px2 + dyOffset, dyLabelY);
  }
  ctx.restore();

  // Point (x0, f(x0))
  const px0 = toPxX(x0, vp);
  const py0 = toPxY(y0, vp);
  ctx.save();
  ctx.strokeStyle = tangentColor;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px0, py0, 9, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.fillStyle = tangentColor;
  ctx.beginPath();
  ctx.arc(px0, py0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.bg;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  drawLegendBox(ctx, vp.rect.left, 8, [
    { label: 'f(x) = x³/3 - x', color: COLORS.paper },
    { label: "касательная", color: tangentColor },
  ]);

  return vp;
}

function renderFrictionCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fPull: number,
  mu: number,
  slipPhase: number
): Viewport {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  const fMax = mu * NORMAL_N;
  const isSliding = fPull > fMax + 1e-6;
  const fFriction = isSliding ? fMax : fPull;
  const accel = isSliding ? Math.max(0, (fPull - fMax) / MASS_KG) : 0;

  const isNarrow = width < 420;
  const graphTotalW = Math.round(width * 0.62);
  const padLeft = isNarrow ? 34 : 42;
  const padRight = isNarrow ? 10 : 14;
  const padTop = 38;
  const padBottom = 28;

  const vp: Viewport = {
    rect: {
      left: padLeft,
      top: padTop,
      width: Math.max(80, graphTotalW - padLeft - padRight),
      height: Math.max(80, height - padTop - padBottom),
    },
    xMin: 0,
    xMax: 20,
    yMin: 0,
    yMax: 18,
  };

  drawGridAndAxes(ctx, vp, isNarrow ? 'Fтяг' : 'Fтяги, Н', isNarrow ? 'Fтр' : 'Fтр, Н');

  // Threshold vertical line at F_тяги = mu * N
  const threshX = toPxX(fMax, vp);
  const plateauY = toPxY(fMax, vp);
  const originX = toPxX(0, vp);
  const originY = toPxY(0, vp);
  const endX = toPxX(20, vp);

  ctx.save();
  // Subtle shaded zones (static left / kinetic right)
  ctx.fillStyle = 'rgba(24, 224, 155, 0.05)';
  ctx.fillRect(originX, vp.rect.top, threshX - originX, vp.rect.height);
  ctx.fillStyle = 'rgba(240, 68, 56, 0.05)';
  ctx.fillRect(threshX, vp.rect.top, endX - threshX, vp.rect.height);

  // Glowing vertical threshold line mu*N
  ctx.strokeStyle = COLORS.yellow;
  ctx.lineWidth = 1.6;
  ctx.shadowColor = COLORS.yellow;
  ctx.shadowBlur = 7;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(threshX, vp.rect.top);
  ctx.lineTo(threshX, vp.rect.top + vp.rect.height);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;

  // Label for mu*N threshold
  ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = COLORS.yellow;
  const threshLabel = `μN=${fMax.toFixed(1)}`;
  const alignRight = threshX + 58 > vp.rect.left + vp.rect.width;
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(threshLabel, threshX + (alignRight ? -5 : 5), vp.rect.top + 6);

  // 45-degree static line (0,0) -> (fMax, fMax)
  ctx.strokeStyle = COLORS.mint;
  ctx.lineWidth = 2.8;
  ctx.shadowColor = COLORS.mint;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(originX, originY);
  ctx.lineTo(threshX, plateauY);
  ctx.stroke();

  // Horizontal kinetic plateau (fMax, fMax) -> (20, fMax)
  ctx.strokeStyle = COLORS.red;
  ctx.lineWidth = 2.8;
  ctx.shadowColor = COLORS.red;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(threshX, plateauY);
  ctx.lineTo(endX, plateauY);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Threshold junction dot
  ctx.fillStyle = COLORS.yellow;
  ctx.beginPath();
  ctx.arc(threshX, plateauY, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Live marker (fPull, fFriction)
  const mx = toPxX(clamp(fPull, 0, 20), vp);
  const my = toPxY(fFriction, vp);
  const markerColor = isSliding ? COLORS.red : COLORS.mint;

  ctx.strokeStyle = 'rgba(242, 246, 252, 0.35)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(mx, vp.rect.top + vp.rect.height);
  ctx.lineTo(mx, my);
  ctx.lineTo(vp.rect.left, my);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = markerColor;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mx, my, 9, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.fillStyle = markerColor;
  ctx.beginPath();
  ctx.arc(mx, my, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.bg;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // Top-left compact title over chart
  ctx.save();
  ctx.fillStyle = COLORS.paper;
  ctx.font = '700 11px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Fтр(Fтяги)', vp.rect.left, 20);
  ctx.restore();

  // ==================== Right 35% Free-Body Diagram ====================
  const fbdLeft = Math.round(width * 0.65);
  const fbdWidth = Math.max(80, width - fbdLeft - 10);
  const fbdCenterX = fbdLeft + fbdWidth / 2;

  ctx.save();
  // Subtle divider line
  ctx.strokeStyle = 'rgba(158, 180, 214, 0.20)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fbdLeft - 4, 14);
  ctx.lineTo(fbdLeft - 4, height - 14);
  ctx.stroke();

  // Status badge at top of FBD
  const badgeText = isSliding ? 'СРЫВ! СКОЛЬЖЕНИЕ' : 'ПОКОЙ (a = 0)';
  const badgeColor = isSliding ? COLORS.red : COLORS.mint;
  ctx.font = `800 ${isNarrow ? '9.5px' : '11px'} system-ui, -apple-system, sans-serif`;
  const badgeW = Math.min(fbdWidth - 4, ctx.measureText(badgeText).width + 14);
  const badgeH = 22;
  const badgeX = fbdCenterX - badgeW / 2;
  const badgeY = 14;

  ctx.fillStyle = isSliding ? 'rgba(240, 68, 56, 0.18)' : 'rgba(24, 224, 155, 0.16)';
  ctx.strokeStyle = badgeColor;
  ctx.lineWidth = 1.4;
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = badgeColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, fbdCenterX, badgeY + badgeH / 2 + 0.5, badgeW - 6);

  // Surface line and block geometry
  const groundY = Math.round(height * 0.65);
  const blockW = clamp(fbdWidth * 0.38, 36, 62);
  const blockH = clamp(height * 0.18, 28, 44);
  const jitterX = isSliding ? Math.sin(slipPhase * 8) * 1.2 : 0;
  const blockX = fbdCenterX - blockW / 2 + jitterX;
  const blockY = groundY - blockH;

  // Ground line & animated surface ticks
  ctx.strokeStyle = COLORS.axis;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(fbdLeft + 4, groundY);
  ctx.lineTo(fbdLeft + fbdWidth - 4, groundY);
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.rect(fbdLeft + 4, groundY, fbdWidth - 8, 12);
  ctx.clip();
  ctx.strokeStyle = 'rgba(158, 180, 214, 0.30)';
  ctx.lineWidth = 1.2;
  const hatchOffset = isSliding ? -((slipPhase * 42) % 10) : 0;
  for (let hx = fbdLeft - 10 + hatchOffset; hx < fbdLeft + fbdWidth + 14; hx += 10) {
    ctx.beginPath();
    ctx.moveTo(hx, groundY);
    ctx.lineTo(hx - 6, groundY + 8);
    ctx.stroke();
  }
  ctx.restore();

  // Block body
  ctx.fillStyle = '#133160';
  ctx.strokeStyle = COLORS.paper;
  ctx.lineWidth = 2;
  roundRect(ctx, blockX, blockY, blockW, blockH, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COLORS.paper;
  ctx.font = `700 ${isNarrow ? '10px' : '11px'} ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('2 кг', blockX + blockW / 2, blockY + blockH / 2);

  // Force arrow helper
  const drawForceArrow = (
    x1: number,
    y1: number,
    dx: number,
    color: string,
    label: string,
    labelOffsetY: number
  ) => {
    if (Math.abs(dx) < 3) return;
    const x2 = x1 + dx;
    const dir = Math.sign(dx);
    const head = Math.min(7, Math.abs(dx) * 0.45);

    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y1);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y1);
    ctx.lineTo(x2 - dir * head, y1 - 4.2);
    ctx.lineTo(x2 - dir * head, y1 + 4.2);
    ctx.closePath();
    ctx.fill();

    ctx.font = `700 ${isNarrow ? '9.5px' : '10.5px'} ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = dir > 0 ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    const textX = clamp(
      x1 + dir * Math.max(8, Math.abs(dx) * 0.45),
      fbdLeft + 6,
      fbdLeft + fbdWidth - 6
    );
    ctx.fillText(label, textX, y1 + labelOffsetY);
  };

  const maxArrowLen = Math.max(22, (fbdWidth - blockW) * 0.46);
  const pullLen = (clamp(fPull, 0, 20) / 20) * maxArrowLen;
  const fricLen = (clamp(fFriction, 0, 20) / 20) * maxArrowLen;

  // Pull arrow F_тяги to the right
  drawForceArrow(
    blockX + blockW,
    blockY + blockH * 0.44,
    pullLen,
    COLORS.yellow,
    `Fтяг`,
    -14
  );

  // Friction arrow F_тр to the left
  drawForceArrow(
    blockX,
    groundY - 7,
    -fricLen,
    isSliding ? COLORS.red : COLORS.mint,
    `Fтр`,
    -13
  );

  // Bottom FBD telemetry readout
  ctx.fillStyle = COLORS.tick;
  ctx.font = `600 ${isNarrow ? '9.5px' : '10.5px'} ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(`N = ${NORMAL_N.toFixed(1)} Н`, fbdCenterX, groundY + 14);
  ctx.fillStyle = isSliding ? '#fca5a5' : COLORS.mint;
  ctx.fillText(`a = ${accel.toFixed(2)} м/с²`, fbdCenterX, groundY + 29);

  ctx.restore();
  return vp;
}

/* ==================== Main Exported Component ==================== */

export function TheoryInteractiveWidget({ topicId }: { topicId: string }) {
  // Widget 1 state (Taylor)
  const [fnKind, setFnKind] = useState<TaylorFnKind>('sin');
  const [degree, setDegree] = useState<number>(3);
  const [taylorX, setTaylorX] = useState<number>(1.15);

  // Widget 2 state (Derivatives)
  const [derivX, setDerivX] = useState<number>(0.4);

  // Widget 3 state (Friction)
  const [fPull, setFPull] = useState<number>(7);
  const [mu, setMu] = useState<number>(0.5);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<Viewport | null>(null);
  const draggingRef = useRef<boolean>(false);
  const slipPhaseRef = useRef<number>(0);

  const isSupported = SUPPORTED_TOPICS.has(topicId);

  const degreeOptions = fnKind === 'exp' ? [1, 2, 3, 5] : [1, 3, 5, 7];

  const handleSelectFn = (nextFn: TaylorFnKind) => {
    playTone('click');
    hapticFeedback('light');
    setFnKind(nextFn);
    if (nextFn === 'exp' && degree === 7) {
      setDegree(5);
    } else if (nextFn !== 'exp' && degree === 2) {
      setDegree(3);
    }
  };

  // Keep canvas crisp with DPR-aware ResizeObserver and redraw on resize or state change
  useEffect(() => {
    if (!isSupported) return;
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const draw = () => {
      const rect = wrap.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      if (width <= 0 || height <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (topicId === 'theory-limits-equiv') {
        viewportRef.current = renderTaylorCanvas(ctx, width, height, fnKind, degree, taylorX);
      } else if (topicId === 'theory-derivatives') {
        viewportRef.current = renderDerivativeCanvas(ctx, width, height, derivX);
      } else if (topicId === 'theory-dynamics-friction') {
        viewportRef.current = renderFrictionCanvas(
          ctx,
          width,
          height,
          fPull,
          mu,
          slipPhaseRef.current
        );
      }
    };

    draw();

    const observer = new ResizeObserver(draw);
    observer.observe(wrap);

    // Subtle slip animation only while friction block is sliding
    const isSliding =
      topicId === 'theory-dynamics-friction' && fPull > mu * NORMAL_N + 1e-6;
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTs = performance.now();
    if (isSliding && !reduceMotion) {
      const tick = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        slipPhaseRef.current += dt * 4.5;
        draw();
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isSupported, topicId, fnKind, degree, taylorX, derivX, fPull, mu]);

  if (!isSupported) return null;

  // Direct canvas pointer scrubbing
  const updateFromPointer = (clientX: number) => {
    const canvas = canvasRef.current;
    const vp = viewportRef.current;
    if (!canvas || !vp) return;
    const rect = canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const worldX = pxToWorldX(localX, vp);

    if (topicId === 'theory-limits-equiv') {
      const next = Math.round(clamp(worldX, -2.0, 2.0) * 100) / 100;
      setTaylorX(next);
    } else if (topicId === 'theory-derivatives') {
      const next = Math.round(clamp(worldX, -2.1, 2.1) * 100) / 100;
      setDerivX(next);
    } else if (topicId === 'theory-dynamics-friction') {
      const next = Math.round(clamp(worldX, 0, 20) * 10) / 10;
      setFPull(next);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
    updateFromPointer(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    updateFromPointer(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore pointer release errors
    }
  };

  /* ==================== Computed Telemetry & Header Meta ==================== */

  let headerTitle = 'ИНТЕРАКТИВНЫЙ ПОЛИНОМ ТЕЙЛОРА';
  let statusColor = COLORS.mint;
  let captionText =
    'При n = 1 полином даёт только касательную (табличная эквивалентность) и быстро расходится при росте |x|, а члены степени n ≥ 3 учитывают кривизну и прижимаются к f(x).';

  if (topicId === 'theory-derivatives') {
    headerTitle = 'КАСАТЕЛЬНАЯ И ЗНАК ПРОИЗВОДНОЙ';
    const slope = evalCubicDeriv(derivX);
    statusColor = getDerivColor(slope);
    captionText =
      "Знак f'(x₀) задаёт наклон касательной: в точках x = ±1 производная обнуляется и меняет знак, отмечая локальный экстремум.";
  } else if (topicId === 'theory-dynamics-friction') {
    headerTitle = 'ГРАФИК СУХОГО ТРЕНИЯ Fтр(Fтяги)';
    const fMax = mu * NORMAL_N;
    const isSliding = fPull > fMax + 1e-6;
    statusColor = isSliding ? COLORS.red : COLORS.mint;
    captionText =
      'До порога μN трение покоя уравновешивает тягу (Fтр = Fтяги, a = 0), а после срыва стабилизируется на уровне скольжения Fтр = μN.';
  }

  // Sensor cells
  const renderSensors = () => {
    if (topicId === 'theory-limits-equiv') {
      const exact = evalExactFn(fnKind, taylorX);
      const approx = evalTaylorFn(fnKind, degree, taylorX);
      const diff =
        exact !== null && Number.isFinite(exact) && Number.isFinite(approx)
          ? Math.abs(exact - approx)
          : null;
      const errColor =
        diff === null
          ? '#ff7b72'
          : diff < 0.02
            ? COLORS.mint
            : diff < 0.2
              ? COLORS.yellow
              : '#ff7b72';

      return (
        <>
          <div className="sensor-cell">
            <div className="sensor-cell__label">Проба x₀</div>
            <div className="sensor-cell__vals">
              <span style={{ color: COLORS.paper }}>{taylorX.toFixed(2)}</span>
            </div>
          </div>
          <div className="sensor-cell">
            <div className="sensor-cell__label">Точно f(x₀)</div>
            <div className="sensor-cell__vals">
              <span className="sensor-val--reality">
                {exact !== null && Number.isFinite(exact) ? exact.toFixed(3) : 'разрыв'}
              </span>
            </div>
          </div>
          <div className="sensor-cell">
            <div className="sensor-cell__label">Полином T{degree}(x₀)</div>
            <div className="sensor-cell__vals">
              <span style={{ color: degree === 1 ? '#ff7b72' : COLORS.yellow }}>
                {Number.isFinite(approx) ? approx.toFixed(3) : '0'}
              </span>
            </div>
          </div>
          <div className="sensor-cell">
            <div className="sensor-cell__label">Погрешность |f − T{degree}|</div>
            <div className="sensor-cell__vals">
              <span style={{ color: errColor }}>
                {diff !== null ? diff.toFixed(4) : '∞'}
              </span>
            </div>
          </div>
        </>
      );
    }

    if (topicId === 'theory-derivatives') {
      const slope = evalCubicDeriv(derivX);
      const slopeColor = getDerivColor(slope);
      const statusText =
        slope > 0.05
          ? 'Функция растёт (+)'
          : slope < -0.05
            ? 'Функция убывает (−)'
            : "Экстремум f'(x₀) ≈ 0";

      return (
        <>
          <div className="sensor-cell">
            <div className="sensor-cell__label">Точка x₀</div>
            <div className="sensor-cell__vals">
              <span style={{ color: COLORS.paper }}>{derivX.toFixed(2)}</span>
            </div>
          </div>
          <div className="sensor-cell">
            <div className="sensor-cell__label">Производная f&apos;(x₀) = x₀² − 1</div>
            <div className="sensor-cell__vals">
              <span style={{ color: slopeColor }}>{slope.toFixed(2)}</span>
            </div>
          </div>
          <div className="sensor-cell">
            <div className="sensor-cell__label">Поведение кривой</div>
            <div className="sensor-cell__vals">
              <span style={{ color: slopeColor }}>{statusText}</span>
            </div>
          </div>
        </>
      );
    }

    // Friction sensors
    const fMax = mu * NORMAL_N;
    const isSliding = fPull > fMax + 1e-6;
    const fFriction = isSliding ? fMax : fPull;
    const accel = isSliding ? Math.max(0, (fPull - fMax) / MASS_KG) : 0;

    return (
      <>
        <div className="sensor-cell">
          <div className="sensor-cell__label">Тяга Fтяги</div>
          <div className="sensor-cell__vals">
            <span style={{ color: COLORS.yellow }}>{fPull.toFixed(1)} Н</span>
          </div>
        </div>
        <div className="sensor-cell">
          <div className="sensor-cell__label">Порог μN</div>
          <div className="sensor-cell__vals">
            <span style={{ color: COLORS.paper }}>{fMax.toFixed(2)} Н</span>
          </div>
        </div>
        <div className="sensor-cell">
          <div className="sensor-cell__label">Трение Fтр</div>
          <div className="sensor-cell__vals">
            <span style={{ color: isSliding ? '#ff7b72' : COLORS.mint }}>
              {fFriction.toFixed(2)} Н
            </span>
          </div>
        </div>
        <div className="sensor-cell">
          <div className="sensor-cell__label">Ускорение a</div>
          <div className="sensor-cell__vals">
            <span style={{ color: isSliding ? '#ff7b72' : COLORS.mint }}>
              {accel.toFixed(2)} м/с²
            </span>
          </div>
        </div>
      </>
    );
  };

  return (
    <section
      className="oscilloscope-box bp-corners"
      aria-label="Интерактивная модель"
      style={{ marginTop: '20px', color: 'var(--text-light)' }}
    >
      {/* Header */}
      <div className="oscilloscope-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <span
            style={{
              display: 'inline-block',
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              background: statusColor,
              boxShadow: `0 0 10px ${statusColor}`,
              flexShrink: 0,
            }}
            aria-hidden="true"
          />
          <Activity size={15} color={COLORS.tick} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span
            style={{
              fontSize: '0.76rem',
              fontWeight: 800,
              letterSpacing: '0.04em',
              color: 'var(--text-light)',
            }}
          >
            {headerTitle}
          </span>
        </div>

        <span
          style={{
            fontSize: '0.72rem',
            fontWeight: 700,
            color: 'var(--text-light-muted)',
          }}
        >
          Потяни график пальцем или мышью
        </span>
      </div>

      {/* Canvas Plot */}
      <div ref={wrapRef} className="sim-canvas-wrap">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{ touchAction: 'none', cursor: 'ew-resize' }}
        />
      </div>

      {/* Live Telemetry Sensor Strip */}
      <div className="sensor-strip" aria-label="Показания модели">
        {renderSensors()}
      </div>

      {/* Compact Control Bar */}
      <div className="sliders-panel">
        {topicId === 'theory-limits-equiv' && (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <div className="mode-switch" role="group" aria-label="Выбор функции">
                {(
                  [
                    { id: 'sin', label: 'sin x' },
                    { id: 'tan', label: 'tan x' },
                    { id: 'exp', label: 'eˣ' },
                  ] as const
                ).map((fn) => (
                  <button
                    key={fn.id}
                    type="button"
                    className={`mode-switch__btn mode-switch__btn--reality ${
                      fnKind === fn.id ? 'is-active' : ''
                    }`}
                    onClick={() => handleSelectFn(fn.id)}
                  >
                    {fn.label}
                  </button>
                ))}
              </div>

              <div className="mode-switch" role="group" aria-label="Степень полинома">
                {degreeOptions.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`mode-switch__btn mode-switch__btn--compare ${
                      degree === n ? 'is-active' : ''
                    }`}
                    onClick={() => {
                      playTone('click');
                      hapticFeedback('light');
                      setDegree(n);
                    }}
                  >
                    n = {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="slider-row">
              <div className="slider-row__head">
                <label htmlFor="theory-taylor-probe">Точка x₀</label>
                <span style={{ color: 'var(--yellow)' }}>{taylorX.toFixed(2)}</span>
              </div>
              <input
                id="theory-taylor-probe"
                type="range"
                min={-2}
                max={2}
                step={0.01}
                value={taylorX}
                style={{ accentColor: '#ffd447' }}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  if (Number.isFinite(next)) setTaylorX(next);
                }}
              />
            </div>
          </>
        )}

        {topicId === 'theory-derivatives' && (
          <div className="slider-row">
            <div className="slider-row__head">
              <label htmlFor="theory-deriv-probe">Точка касания x₀</label>
              <span style={{ color: 'var(--yellow)' }}>{derivX.toFixed(2)}</span>
            </div>
            <input
              id="theory-deriv-probe"
              type="range"
              min={-2.1}
              max={2.1}
              step={0.01}
              value={derivX}
              style={{ accentColor: '#ffd447' }}
              onChange={(e) => {
                const next = Number(e.target.value);
                if (Number.isFinite(next)) setDerivX(next);
              }}
            />
          </div>
        )}

        {topicId === 'theory-dynamics-friction' && (
          <>
            <div className="slider-row">
              <div className="slider-row__head">
                <label htmlFor="theory-friction-pull">Сила тяги Fтяги</label>
                <span style={{ color: 'var(--yellow)' }}>{fPull.toFixed(1)} Н</span>
              </div>
              <input
                id="theory-friction-pull"
                type="range"
                min={0}
                max={20}
                step={0.1}
                value={fPull}
                style={{ accentColor: '#ffd447' }}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  if (Number.isFinite(next)) setFPull(next);
                }}
              />
            </div>

            <div className="slider-row">
              <div className="slider-row__head">
                <label htmlFor="theory-friction-mu">Коэффициент трения μ (m = 2 кг)</label>
                <span style={{ color: 'var(--mint)' }}>{mu.toFixed(2)}</span>
              </div>
              <input
                id="theory-friction-mu"
                type="range"
                min={0.2}
                max={0.8}
                step={0.05}
                value={mu}
                style={{ accentColor: '#ffd447' }}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  if (Number.isFinite(next)) setMu(next);
                }}
              />
            </div>
          </>
        )}

        <p
          style={{
            margin: 0,
            fontSize: '0.82rem',
            lineHeight: 1.4,
            color: 'var(--text-light-muted)',
          }}
        >
          {captionText}
        </p>
      </div>
    </section>
  );
}
