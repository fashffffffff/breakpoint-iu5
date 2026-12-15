import { MathCurveSpec, SimMode } from '../data/types';

interface PlotRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Viewport {
  rect: PlotRect;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

const COLORS = {
  bg: '#071224',
  grid: 'rgba(65, 130, 230, 0.14)',
  gridMajor: 'rgba(82, 148, 248, 0.24)',
  axis: 'rgba(158, 180, 214, 0.52)',
  tick: '#9EB4D6',
  reality: '#18E09B',
  realityFill: 'rgba(24, 224, 155, 0.20)',
  realityEnvelope: 'rgba(24, 224, 155, 0.48)',
  realityEnvelopeFill: 'rgba(24, 224, 155, 0.08)',
  bug: '#F04438',
  bugFill: 'rgba(240, 68, 56, 0.22)',
  warn: '#F59E0B',
  warnFill: 'rgba(245, 158, 11, 0.12)',
  panelBg: 'rgba(7, 18, 36, 0.86)',
  panelBorder: 'rgba(158, 180, 214, 0.24)',
};

const FONT = '"Wix Madefor Display", system-ui, -apple-system, sans-serif';

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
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
  const decimals = step >= 1 ? 0 : Math.min(3, Math.max(1, -Math.floor(Math.log10(step)) + 0));
  const rounded = Number(val.toFixed(decimals));
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

export const MATH_CURVE_SPECS: Record<string, MathCurveSpec> = {
  'math-equiv-sum': {
    evaluateReality: (x: number, _params: Record<string, number>): number | null => {
      if (Math.abs(x) < 1e-4) return null;
      const cosX = Math.cos(x);
      if (Math.abs(cosX) < 1e-5) return null;
      const val = (Math.tan(x) - Math.sin(x)) / (x * x * x);
      return Number.isFinite(val) ? val : null;
    },
    evaluateBug: (_x: number, _params: Record<string, number>): number | null => 0,
    getDomain: (params: Record<string, number>) => {
      const zoom = clamp(params.zoom ?? 0.7, 0.1, 1.2);
      const probeX = clamp(params.probeX ?? 0.35, -0.9, 0.9);
      const edgeVal =
        zoom < 1e-4 ? 0.5 : (Math.tan(zoom) - Math.sin(zoom)) / Math.pow(zoom, 3);
      const yMax = clamp(Math.max(0.85, edgeVal * 1.18), 0.85, 1.35);
      return {
        xMin: -zoom,
        xMax: zoom,
        yMin: -0.22,
        yMax,
        probeX,
        targetLimitX: 0,
        targetRealityY: 0.5,
        targetBugY: 0,
      };
    },
  },

  'math-lhopital-trap': {
    evaluateReality: (x: number, _params: Record<string, number>): number | null => {
      if (x <= 0.1) return null;
      const val = 1 + Math.sin(x) / x;
      return Number.isFinite(val) ? val : null;
    },
    evaluateBug: (x: number, _params: Record<string, number>): number | null => {
      const val = 1 + Math.cos(x);
      return Number.isFinite(val) ? val : null;
    },
    getDomain: (params: Record<string, number>) => {
      const horizon = clamp(params.horizon ?? 40, 10, 100);
      const probeX = clamp(params.probeX ?? 18, 2, horizon);
      return {
        xMin: 1,
        xMax: horizon,
        yMin: -0.35,
        yMax: 2.45,
        probeX,
        targetRealityY: 1,
        envelope: (x: number): [number, number] | null => {
          if (x <= 0.25) return null;
          const inv = 1 / x;
          return [1 - inv, 1 + inv];
        },
      };
    },
  },

  'math-sqrt-sign': {
    evaluateReality: (x: number, params: Record<string, number>): number | null => {
      const a = clamp(params.shift ?? 3, 1, 6);
      if (x >= -0.05) return null;
      const rad = x * x + a * x;
      if (rad < 0) return null;
      const val = Math.sqrt(rad) / x;
      return Number.isFinite(val) ? val : null;
    },
    evaluateBug: (x: number, params: Record<string, number>): number | null => {
      const a = clamp(params.shift ?? 3, 1, 6);
      if (x >= -0.05) return null;
      const inside = 1 + a / x;
      if (inside < 0) return null;
      const val = Math.sqrt(inside);
      return Number.isFinite(val) ? val : null;
    },
    getDomain: (params: Record<string, number>) => {
      const probeX = clamp(params.probeX ?? -14, -60, -4);
      return {
        xMin: -64,
        xMax: 4,
        yMin: -1.55,
        yMax: 1.55,
        probeX,
        targetRealityY: -1,
        targetBugY: 1,
      };
    },
  },

  'math-newton-leibniz': {
    evaluateReality: (x: number, params: Record<string, number>): number | null => {
      const eps = clamp(params.eps ?? 0.22, 0.04, 0.7);
      if (Math.abs(x) < eps) return null;
      const val = 1 / (x * x);
      return Number.isFinite(val) ? val : null;
    },
    evaluateBug: (x: number, _params: Record<string, number>): number | null => {
      if (Math.abs(x) <= 1) return -1;
      return null;
    },
    getDomain: (params: Record<string, number>) => {
      const eps = clamp(params.eps ?? 0.22, 0.04, 0.7);
      const peak = 1 / (eps * eps);
      const yMax = clamp(peak * 1.15, 6.5, 16);
      return {
        xMin: -1.4,
        xMax: 1.4,
        yMin: -3.1,
        yMax,
        probeX: eps,
        asymptoteX: 0,
        shadeArea: true,
      };
    },
  },
};

function toPxX(x: number, vp: Viewport): number {
  const span = Math.max(vp.xMax - vp.xMin, 1e-6);
  return vp.rect.left + ((x - vp.xMin) / span) * vp.rect.width;
}

function toPxY(y: number, vp: Viewport): number {
  const span = Math.max(vp.yMax - vp.yMin, 1e-6);
  return vp.rect.top + ((vp.yMax - y) / span) * vp.rect.height;
}

function drawGridAndAxes(ctx: CanvasRenderingContext2D, vp: Viewport): void {
  const { rect, xMin, xMax, yMin, yMax } = vp;
  const xStep = niceStep(xMax - xMin, rect.width < 380 ? 5 : 7);
  const yStep = niceStep(yMax - yMin, rect.height < 240 ? 4 : 6);

  ctx.save();
  ctx.font = `600 11px ${FONT}`;

  // Vertical grid lines & x ticks
  const firstX = Math.ceil(xMin / xStep) * xStep;
  for (let x = firstX; x <= xMax + xStep * 0.001; x += xStep) {
    const px = toPxX(x, vp);
    if (px < rect.left - 1 || px > rect.left + rect.width + 1) continue;
    const isZero = Math.abs(x) < xStep * 1e-4;
    ctx.strokeStyle = isZero ? COLORS.axis : COLORS.grid;
    ctx.lineWidth = isZero ? 1.25 : 1;
    ctx.beginPath();
    ctx.moveTo(px, rect.top);
    ctx.lineTo(px, rect.top + rect.height);
    ctx.stroke();

    ctx.fillStyle = COLORS.tick;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(formatTick(x, xStep), px, rect.top + rect.height + 7);
  }

  // Horizontal grid lines & y ticks
  const firstY = Math.ceil(yMin / yStep) * yStep;
  for (let y = firstY; y <= yMax + yStep * 0.001; y += yStep) {
    const py = toPxY(y, vp);
    if (py < rect.top - 1 || py > rect.top + rect.height + 1) continue;
    const isZero = Math.abs(y) < yStep * 1e-4;
    ctx.strokeStyle = isZero ? COLORS.axis : COLORS.grid;
    ctx.lineWidth = isZero ? 1.25 : 1;
    ctx.beginPath();
    ctx.moveTo(rect.left, py);
    ctx.lineTo(rect.left + rect.width, py);
    ctx.stroke();

    ctx.fillStyle = COLORS.tick;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatTick(y, yStep), rect.left - 8, py);
  }

  // Outer frame
  ctx.strokeStyle = COLORS.gridMajor;
  ctx.lineWidth = 1;
  ctx.strokeRect(rect.left, rect.top, rect.width, rect.height);
  ctx.restore();
}

function drawCurve(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  evaluator: (x: number) => number | null,
  color: string,
  dashed: boolean
): void {
  const samples = 480;
  const spanX = vp.xMax - vp.xMin;
  const jumpLimit = (vp.yMax - vp.yMin) * 0.65;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  if (dashed) {
    ctx.setLineDash([8, 6]);
  }

  ctx.beginPath();
  let penDown = false;
  let prevY = 0;

  for (let i = 0; i <= samples; i++) {
    const x = vp.xMin + (i / samples) * spanX;
    const y = evaluator(x);
    if (y === null || !Number.isFinite(y) || Math.abs(y) > 1e6) {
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

function drawEnvelope(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  envelope: (x: number) => [number, number] | null
): void {
  const samples = 240;
  const spanX = vp.xMax - vp.xMin;
  const upperPts: Array<[number, number]> = [];
  const lowerPts: Array<[number, number]> = [];

  for (let i = 0; i <= samples; i++) {
    const x = vp.xMin + (i / samples) * spanX;
    const bounds = envelope(x);
    if (!bounds) continue;
    const [low, high] = bounds;
    if (!Number.isFinite(low) || !Number.isFinite(high)) continue;
    const px = toPxX(x, vp);
    upperPts.push([px, toPxY(high, vp)]);
    lowerPts.push([px, toPxY(low, vp)]);
  }

  if (upperPts.length < 2) return;

  ctx.save();
  // Shaded corridor
  ctx.fillStyle = COLORS.realityEnvelopeFill;
  ctx.beginPath();
  ctx.moveTo(upperPts[0][0], upperPts[0][1]);
  for (let i = 1; i < upperPts.length; i++) {
    ctx.lineTo(upperPts[i][0], upperPts[i][1]);
  }
  for (let i = lowerPts.length - 1; i >= 0; i--) {
    ctx.lineTo(lowerPts[i][0], lowerPts[i][1]);
  }
  ctx.closePath();
  ctx.fill();

  // Dashed upper and lower bounds
  ctx.strokeStyle = COLORS.realityEnvelope;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  for (const pts of [upperPts, lowerPts]) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawHorizontalTarget(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  y: number,
  color: string
): void {
  const py = toPxY(y, vp);
  if (py < vp.rect.top || py > vp.rect.top + vp.rect.height) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.25;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(vp.rect.left, py);
  ctx.lineTo(vp.rect.left + vp.rect.width, py);
  ctx.stroke();
  ctx.restore();
}

/** Two-line caption in the right gutter: it never shares pixels with the curves. */
function drawGutterTag(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  y: number,
  color: string,
  caption: string,
  value: string
): void {
  const right = vp.rect.left + vp.rect.width;
  const py = toPxY(y, vp);
  if (py < vp.rect.top || py > vp.rect.top + vp.rect.height) return;
  const cy = clamp(py, vp.rect.top + 14, vp.rect.top + vp.rect.height - 14);

  ctx.save();
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 10px ${FONT}`;
  ctx.fillText(caption, right + 13, cy - 7);
  ctx.font = `800 13px ${FONT}`;
  ctx.fillText(value, right + 13, cy + 7);
  ctx.restore();
}

function drawNewtonLeibnizGap(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  eps: number,
  timeSec: number
): void {
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.4);

  // Highlight +/- eps gap around x = 0 asymptote
  const epsLeftPx = toPxX(-eps, vp);
  const epsRightPx = toPxX(eps, vp);
  const asymPx = toPxX(0, vp);

  ctx.save();
  ctx.fillStyle = `rgba(245, 158, 11, ${0.1 + pulse * 0.06})`;
  ctx.fillRect(epsLeftPx, vp.rect.top, epsRightPx - epsLeftPx, vp.rect.height);

  // Dashed +/- eps walls
  ctx.strokeStyle = COLORS.warn;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  for (const px of [epsLeftPx, epsRightPx]) {
    ctx.beginPath();
    ctx.moveTo(px, vp.rect.top);
    ctx.lineTo(px, vp.rect.top + vp.rect.height);
    ctx.stroke();
  }

  // Asymptote x = 0
  ctx.strokeStyle = '#F8FAFC';
  ctx.globalAlpha = 0.55;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(asymPx, vp.rect.top);
  ctx.lineTo(asymPx, vp.rect.top + vp.rect.height);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawNewtonLeibnizExtras(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  mode: SimMode,
  eps: number
): void {
  const showReality = mode === 'reality' || mode === 'compare';
  const showBug = mode === 'bug' || mode === 'compare';
  const zeroY = toPxY(0, vp);

  // Shade positive area under 1/x^2 on [-1, -eps] and [eps, 1]
  if (showReality) {
    const intervals: Array<[number, number]> = [
      [-1, -eps],
      [eps, 1],
    ];
    ctx.save();
    ctx.fillStyle = COLORS.realityFill;

    for (const [a, b] of intervals) {
      if (b <= a) continue;
      const steps = 80;
      ctx.beginPath();
      ctx.moveTo(toPxX(a, vp), zeroY);
      for (let i = 0; i <= steps; i++) {
        const x = a + (i / steps) * (b - a);
        const val = clamp(1 / (x * x), 0, vp.yMax + 2);
        ctx.lineTo(toPxX(x, vp), toPxY(val, vp));
      }
      ctx.lineTo(toPxX(b, vp), zeroY);
      ctx.closePath();
      ctx.fill();

      // Vertical boundary lines at -1 and +1
      const edgeX = a === -1 ? -1 : 1;
      const edgePx = toPxX(edgeX, vp);
      ctx.strokeStyle = 'rgba(24, 224, 155, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(edgePx, zeroY);
      ctx.lineTo(edgePx, toPxY(1, vp));
      ctx.stroke();
    }
    ctx.restore();
  }

  // Absurd -2 red rectangle below x-axis
  if (showBug) {
    const xLeft = toPxX(-1, vp);
    const xRight = toPxX(1, vp);
    const yTop = zeroY;
    const yBottom = toPxY(-2, vp);
    const rectW = xRight - xLeft;
    const rectH = yBottom - yTop;

    ctx.save();
    // Opaque base hides the gap markers, so the caption stays clean
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(xLeft, yTop, rectW, rectH);
    ctx.fillStyle = COLORS.bugFill;
    ctx.fillRect(xLeft, yTop, rectW, rectH);

    // Diagonal hazard stripes inside the -2 rectangle
    ctx.save();
    ctx.beginPath();
    ctx.rect(xLeft, yTop, rectW, rectH);
    ctx.clip();
    ctx.strokeStyle = 'rgba(240, 68, 56, 0.34)';
    ctx.lineWidth = 1.5;
    for (let sx = xLeft - rectH; sx < xRight + rectH; sx += 12) {
      ctx.beginPath();
      ctx.moveTo(sx, yTop);
      ctx.lineTo(sx + rectH, yBottom);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = COLORS.bug;
    ctx.lineWidth = 2;
    ctx.strokeRect(xLeft, yTop, rectW, rectH);

    const captions = ['Ошибка: ∫ = −2, площадь < 0', 'Ошибка: ∫ = −2', '∫ = −2'];
    ctx.font = `800 11px ${FONT}`;
    const caption =
      captions.find((c) => ctx.measureText(c).width + 20 <= rectW) ?? captions[2];
    const textW = ctx.measureText(caption).width;
    ctx.fillStyle = '#2A0F16';
    ctx.fillRect((xLeft + xRight - textW) / 2 - 7, yTop + 2, textW + 14, rectH - 4);
    ctx.fillStyle = '#FFB4AD';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, (xLeft + xRight) / 2, yTop + rectH / 2 + 0.5);
    ctx.restore();
  }
}

function drawSqrtDomainOverlay(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  shift: number
): void {
  const xStart = toPxX(-shift, vp);
  const xEnd = toPxX(0, vp);
  if (xEnd <= xStart) return;

  ctx.save();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.11)';
  ctx.fillRect(xStart, vp.rect.top, xEnd - xStart, vp.rect.height);

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(xStart, vp.rect.top);
  ctx.lineTo(xStart, vp.rect.top + vp.rect.height);
  ctx.stroke();
  ctx.restore();
}

function drawProbeCrosshair(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  spec: MathCurveSpec,
  caseId: string,
  mode: SimMode,
  params: Record<string, number>,
  probeX: number,
  timeSec: number
): void {
  if (caseId === 'math-newton-leibniz') return;

  const px = toPxX(probeX, vp);
  if (px < vp.rect.left || px > vp.rect.left + vp.rect.width) return;

  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 4);
  const showReality = mode === 'reality' || mode === 'compare';
  const showBug = mode === 'bug' || mode === 'compare';

  const realY = showReality ? spec.evaluateReality(probeX, params) : null;
  const bugY = showBug ? spec.evaluateBug(probeX, params) : null;

  ctx.save();
  // Vertical probe crosshair line
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.36)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(px, vp.rect.top);
  ctx.lineTo(px, vp.rect.top + vp.rect.height);
  ctx.stroke();
  ctx.setLineDash([]);

  const drawPoint = (yVal: number | null, color: string) => {
    if (yVal === null || !Number.isFinite(yVal)) return;
    const py = toPxY(yVal, vp);
    if (py < vp.rect.top - 4 || py > vp.rect.top + vp.rect.height + 4) return;

    // Horizontal dashed guide to Y axis
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(vp.rect.left, py);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    // Animated pulse ring
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.45 - pulse * 0.25;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 6 + pulse * 5, 0, Math.PI * 2);
    ctx.stroke();

    // Solid core dot
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#071224';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  };

  if (showBug) drawPoint(bugY, COLORS.bug);
  if (showReality) drawPoint(realY, COLORS.reality);

  ctx.restore();

  const isEquivHole = caseId === 'math-equiv-sum' && Math.abs(probeX) < 1e-4;
  const format = (val: number | null) =>
    val !== null && Number.isFinite(val) ? val.toFixed(3) : 'нет';
  const segments: ReadoutSegment[] = [
    {
      text: `x₀ = ${Math.abs(probeX) >= 10 ? probeX.toFixed(0) : probeX.toFixed(2)}`,
      color: '#E2E8F0',
    },
  ];
  if (showReality) {
    segments.push({
      text: `верно ${isEquivHole ? '0/0' : format(realY)}`,
      color: COLORS.reality,
    });
  }
  if (showBug) {
    segments.push({ text: `ошибка ${format(bugY)}`, color: '#FF7B72' });
  }
  drawReadout(ctx, vp, segments);
}

interface ReadoutSegment {
  text: string;
  color: string;
}

/** Colour-coded pill in the header area, right-aligned and always above the plot. */
function drawReadout(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  segments: ReadoutSegment[]
): void {
  ctx.save();
  ctx.font = `700 11px ${FONT}`;
  const gap = 12;
  const widths = segments.map((s) => ctx.measureText(s.text).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (segments.length - 1) + 18;
  const isTwoRow = vp.rect.top >= 60;
  // On narrow screens the pill sits on its own row under the legend
  const rx = isTwoRow ? vp.rect.left : ctx.canvas.clientWidth - 14 - total;
  const ry = isTwoRow ? 38 : 10;

  ctx.fillStyle = COLORS.panelBg;
  ctx.strokeStyle = COLORS.panelBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, rx, ry, total, 24, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let cx = rx + 9;
  segments.forEach((s, i) => {
    ctx.fillStyle = s.color;
    ctx.fillText(s.text, cx, ry + 12.5);
    cx += widths[i] + gap;
  });
  ctx.restore();
}

function drawEquivLimitRings(
  ctx: CanvasRenderingContext2D,
  vp: Viewport,
  mode: SimMode
): void {
  const px = toPxX(0, vp);
  const showReality = mode === 'reality' || mode === 'compare';
  const showBug = mode === 'bug' || mode === 'compare';

  ctx.save();
  if (showReality) {
    const py = toPxY(0.5, vp);
    ctx.fillStyle = COLORS.bg;
    ctx.strokeStyle = COLORS.reality;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  if (showBug) {
    const py = toPxY(0, vp);
    ctx.fillStyle = COLORS.bg;
    ctx.strokeStyle = COLORS.bug;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawLegend(
  ctx: CanvasRenderingContext2D,
  left: number,
  mode: SimMode
): void {
  const showReality = mode === 'reality' || mode === 'compare';
  const showBug = mode === 'bug' || mode === 'compare';

  ctx.save();
  ctx.font = `700 11px ${FONT}`;

  const items: Array<{ label: string; color: string; dashed: boolean }> = [];
  if (showReality) items.push({ label: 'ПРАВДА', color: COLORS.reality, dashed: false });
  if (showBug) items.push({ label: 'ОШИБКА', color: COLORS.bug, dashed: true });

  const itemWidths = items.map((it) => 22 + ctx.measureText(it.label).width);
  const gap = 12;
  const totalW =
    18 + itemWidths.reduce((acc, w) => acc + w, 0) + Math.max(0, items.length - 1) * gap;

  ctx.fillStyle = COLORS.panelBg;
  ctx.strokeStyle = COLORS.panelBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, left, 10, totalW, 24, 6);
  ctx.fill();
  ctx.stroke();

  let cx = left + 10;
  const cy = 22;

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    ctx.strokeStyle = it.color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash(it.dashed ? [5, 3] : []);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 16, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = it.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.label, cx + 21, cy + 0.5);
    cx += itemWidths[i] + gap;
  }
  ctx.restore();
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

interface PlotPads {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function getPlotPads(caseId: string, width: number): PlotPads {
  return {
    left: width < 420 ? 40 : 54,
    right: caseId === 'math-newton-leibniz' ? 18 : 56,
    top: width < 520 ? 72 : 46,
    bottom: 32,
  };
}

/** Maps a pointer position on the canvas to the x coordinate of the plot under it. */
export function canvasXToMathX(
  caseId: string,
  canvasX: number,
  width: number,
  params: Record<string, number>
): number | null {
  const spec = MATH_CURVE_SPECS[caseId];
  if (!spec) return null;
  const { xMin, xMax } = spec.getDomain(params);
  const pads = getPlotPads(caseId, width);
  const plotW = Math.max(40, width - pads.left - pads.right);
  return xMin + clamp((canvasX - pads.left) / plotW, 0, 1) * (xMax - xMin);
}

export function drawMathSimulation(
  canvas: HTMLCanvasElement,
  caseId: string,
  mode: SimMode,
  params: Record<string, number>,
  timeSec = 0
): void {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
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

  // Background
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);

  const spec = MATH_CURVE_SPECS[caseId];
  if (!spec) return;

  const domain = spec.getDomain(params);
  const pads = getPlotPads(caseId, width);

  const vp: Viewport = {
    rect: {
      left: pads.left,
      top: pads.top,
      width: Math.max(40, width - pads.left - pads.right),
      height: Math.max(40, height - pads.top - pads.bottom),
    },
    xMin: domain.xMin,
    xMax: domain.xMax,
    yMin: domain.yMin,
    yMax: domain.yMax,
  };

  drawGridAndAxes(ctx, vp);

  const showReality = mode === 'reality' || mode === 'compare';
  const showBug = mode === 'bug' || mode === 'compare';

  // Clip plot primitives inside plot rect
  ctx.save();
  ctx.beginPath();
  ctx.rect(vp.rect.left, vp.rect.top, vp.rect.width, vp.rect.height);
  ctx.clip();

  if (caseId === 'math-sqrt-sign') {
    drawSqrtDomainOverlay(ctx, vp, clamp(params.shift ?? 3, 1, 6));
  }

  if (showReality && domain.envelope) {
    drawEnvelope(ctx, vp, domain.envelope);
  }

  const hasRealTarget = showReality && domain.targetRealityY !== undefined;
  const hasBugTarget = showBug && domain.targetBugY !== undefined;
  if (hasRealTarget) {
    drawHorizontalTarget(ctx, vp, domain.targetRealityY!, COLORS.reality);
  }
  if (hasBugTarget) {
    drawHorizontalTarget(ctx, vp, domain.targetBugY!, COLORS.bug);
  }

  if (caseId === 'math-newton-leibniz') {
    const eps = clamp(params.eps ?? 0.22, 0.04, 0.7);
    drawNewtonLeibnizGap(ctx, vp, eps, timeSec);
    drawNewtonLeibnizExtras(ctx, vp, mode, eps);
  }

  if (showReality) {
    drawCurve(ctx, vp, (x) => spec.evaluateReality(x, params), COLORS.reality, false);
  }

  if (showBug && caseId !== 'math-newton-leibniz') {
    drawCurve(ctx, vp, (x) => spec.evaluateBug(x, params), COLORS.bug, true);
  }

  if (caseId === 'math-equiv-sum') {
    drawEquivLimitRings(ctx, vp, mode);
  }

  ctx.restore();

  // Overlays drawn cleanly outside/above clip
  drawProbeCrosshair(ctx, vp, spec, caseId, mode, params, domain.probeX, timeSec);
  drawLegend(ctx, vp.rect.left, mode);

  const signed = (val: number) => (val < 0 ? `−${Math.abs(val)}` : String(val));
  if (hasRealTarget) {
    drawGutterTag(ctx, vp, domain.targetRealityY!, COLORS.reality, 'предел', signed(domain.targetRealityY!));
  }
  if (hasBugTarget) {
    drawGutterTag(ctx, vp, domain.targetBugY!, '#FF7B72', 'ошибка', signed(domain.targetBugY!));
  }
  if (caseId === 'math-newton-leibniz') {
    drawReadout(ctx, vp, [
      { text: `Вырез у разрыва x = 0: ±${domain.probeX.toFixed(2)}`, color: '#FCD34D' },
    ]);
  }
}
