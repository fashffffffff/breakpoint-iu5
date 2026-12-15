import type { SimMode } from '../data/types';

export interface PhysicsSimController {
  renderFrame: (dtSec: number, mode: SimMode, params: Record<string, number>) => void;
  reset: (params: Record<string, number>) => void;
}

const G = 9.81;

const COLORS = {
  bg: '#071224',
  cobalt: '#0d2448',
  gridMinor: 'rgba(158, 180, 214, 0.07)',
  gridMajor: 'rgba(158, 180, 214, 0.16)',
  paper: '#f2f6fc',
  muted: '#9eb4d6',
  mint: '#18e09b',
  mintSoft: 'rgba(24, 224, 155, 0.18)',
  red: '#f04438',
  redText: '#ff8a80',
  redSoft: 'rgba(240, 68, 56, 0.18)',
  yellow: '#ffd447',
  amber: '#ff9f43',
  cyan: '#7dd3fc',
  borderDark: '#050e1f',
};

const FONT = '"Wix Madefor Display", system-ui, sans-serif';

interface CanvasViewport {
  width: number;
  height: number;
}

function setupCanvasDpr(canvas: HTMLCanvasElement): CanvasViewport {
  const width = Math.max(240, canvas.clientWidth || canvas.width || 640);
  const height = Math.max(180, canvas.clientHeight || canvas.height || 360);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const targetW = Math.round(width * dpr);
  const targetH = Math.round(height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  return { width, height };
}

function drawBlueprintGrid(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, w, h);

  const minor = 24;
  const major = 96;

  ctx.strokeStyle = COLORS.gridMinor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = minor; x < w; x += minor) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = minor; y < h; y += minor) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();

  ctx.strokeStyle = COLORS.gridMajor;
  ctx.beginPath();
  for (let x = major; x < w; x += major) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = major; y < h; y += major) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();
}

type BadgeTone = 'mint' | 'red' | 'amber';

const BADGE_TONES: Record<BadgeTone, { bg: string; border: string }> = {
  mint: { bg: COLORS.mintSoft, border: COLORS.mint },
  red: { bg: COLORS.redSoft, border: COLORS.red },
  amber: { bg: 'rgba(255, 159, 67, 0.16)', border: COLORS.amber },
};

const HUD_X = 14;
const HUD_Y = 12;

/**
 * Status badge in the top-left corner. Long text wraps instead of running off
 * the canvas. Returns the bottom edge so that the scene can start below it.
 */
function drawStatus(
  ctx: CanvasRenderingContext2D,
  text: string,
  tone: BadgeTone,
  maxWidth: number
): number {
  const padX = 9;
  const lineH = 15;
  const { bg, border } = BADGE_TONES[tone];

  ctx.save();
  ctx.font = `700 11px ${FONT}`;
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const last = lines[lines.length - 1];
    const joined = last === undefined ? word : `${last} ${word}`;
    if (last !== undefined && ctx.measureText(joined).width <= maxWidth - padX * 2) {
      lines[lines.length - 1] = joined;
    } else {
      lines.push(word);
    }
  }
  const boxW = Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2;
  const boxH = lines.length * lineH + 8;

  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(HUD_X, HUD_Y, boxW, boxH, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = COLORS.paper;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  lines.forEach((line, i) => {
    ctx.fillText(line, HUD_X + padX, HUD_Y + 4 + lineH * (i + 0.5) + 0.5);
  });
  ctx.restore();
  return HUD_Y + boxH;
}

interface LegendItem {
  text: string;
  color: string;
  dashed?: boolean;
}

/**
 * Colour key under the status badge. Moving objects carry no captions of their
 * own, so nothing can slide over a label. Returns the bottom edge.
 */
function drawLegendRow(
  ctx: CanvasRenderingContext2D,
  items: LegendItem[],
  y: number,
  maxWidth: number
): number {
  const rowH = 17;
  const swatch = 18;
  let x = HUD_X;
  let rowY = y + 8;

  ctx.save();
  ctx.font = `700 11px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  for (const item of items) {
    const itemW = swatch + 6 + ctx.measureText(item.text).width;
    if (x > HUD_X && x + itemW > HUD_X + maxWidth) {
      x = HUD_X;
      rowY += rowH;
    }
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash(item.dashed ? [5, 3] : []);
    ctx.beginPath();
    ctx.moveTo(x, rowY + rowH / 2);
    ctx.lineTo(x + swatch, rowY + rowH / 2);
    ctx.stroke();
    ctx.fillStyle = item.color === COLORS.red ? COLORS.redText : item.color;
    ctx.fillText(item.text, x + swatch + 6, rowY + rowH / 2 + 0.5);
    x += itemW + 14;
  }
  ctx.restore();
  return rowY + rowH;
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  lineWidth: number
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (!Number.isFinite(len) || len < 3) return;

  const angle = Math.atan2(dy, dx);
  const headLen = Math.min(9, Math.max(5, len * 0.28));

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLen * Math.cos(angle - Math.PI / 6),
    y2 - headLen * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    x2 - headLen * Math.cos(angle + Math.PI / 6),
    y2 - headLen * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/* ============================================================================
 * 1. STATIC FRICTION ON AN INCLINED PLANE
 * ========================================================================== */
function createStaticFrictionSim(
  canvas: HTMLCanvasElement,
  initialParams: Record<string, number>
): PhysicsSimController {
  let sReal = 0; // meters along ramp (positive = downhill)
  let vReal = 0;
  let sBug = 0;
  let vBug = 0;
  let pauseTimer = 0;
  let lastAlpha = initialParams.alpha ?? 20;
  let lastMu = initialParams.mu ?? 0.5;

  const resetPositions = (params: Record<string, number>) => {
    sReal = 0;
    vReal = 0;
    sBug = 0;
    vBug = 0;
    pauseTimer = 0;
    lastAlpha = params.alpha ?? 20;
    lastMu = params.mu ?? 0.5;
  };

  return {
    reset: resetPositions,
    renderFrame: (dtSec, mode, params) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dt = Math.min(Math.max(dtSec, 0), 0.033);
      const { width: w, height: h } = setupCanvasDpr(canvas);
      drawBlueprintGrid(ctx, w, h);

      const alpha = params.alpha ?? 20;
      const mu = params.mu ?? 0.5;
      if (Math.abs(alpha - lastAlpha) > 1e-4 || Math.abs(mu - lastMu) > 1e-4) {
        resetPositions(params);
      }

      const m = 2;
      const rad = (alpha * Math.PI) / 180;
      const sinA = Math.sin(rad);
      const cosA = Math.cos(rad);
      const tanA = Math.tan(rad);

      const isSliding = tanA > mu;
      const aBug = G * (sinA - mu * cosA);
      const aReal = isSliding ? aBug : 0;

      const fGravX = m * G * sinA;
      const fNormal = m * G * cosA;
      const fMax = mu * fNormal;
      const fReal = isSliding ? fMax : fGravX;

      const isCompare = mode === 'compare';

      // HUD goes first: the scene is fitted into the space left below it
      const hudW = w - HUD_X * 2;
      let status: string;
      let tone: BadgeTone;
      if (mode === 'reality') {
        status = isSliding
          ? `Скользит вниз: tan α = ${tanA.toFixed(2)} > μ = ${mu.toFixed(2)}, a = ${aReal.toFixed(2)} м/с²`
          : `Покой: Fтр = mg·sin α = ${fReal.toFixed(1)} Н ≤ μN = ${fMax.toFixed(1)} Н`;
        tone = isSliding ? 'amber' : 'mint';
      } else if (aBug < -0.005) {
        status = `Ошибка: a = ${aBug.toFixed(2).replace('-', '−')} м/с² < 0, брусок поехал вверх?!`;
        tone = 'red';
      } else {
        status = `tan α ≥ μ: формула совпала с реальным скольжением, a = ${aBug.toFixed(2)} м/с²`;
        tone = 'amber';
      }
      let hudBottom = drawStatus(ctx, status, tone, hudW);
      const forces: LegendItem[] = [
        { text: `mg = ${(m * G).toFixed(1)} Н`, color: COLORS.yellow },
        { text: `N = ${fNormal.toFixed(1)} Н`, color: COLORS.cyan },
      ];
      if (mode !== 'bug') {
        forces.push({ text: `верно: Fтр = ${fReal.toFixed(1)} Н`, color: COLORS.mint });
      }
      if (mode !== 'reality') {
        forces.push({
          text: `ошибка: Fтр = μN = ${fMax.toFixed(1)} Н`,
          color: COLORS.red,
          dashed: isCompare,
        });
      }
      hudBottom = drawLegendRow(ctx, forces, hudBottom, hudW);

      // Geometry: ramp + force arrows always fit between the HUD and the bottom edge
      const blockW = Math.min(46, Math.max(32, w * 0.07));
      const blockH = Math.round(blockW * 0.62);
      const forceScale = Math.min(3.4, Math.max(1.7, (h - hudBottom) / 95));
      const travel = 0.28; // share of the ramp the block may cover either way
      const boxTop = hudBottom + 16;
      const above = (fNormal * forceScale + blockH) * cosA; // N arrow above the slope
      const usableW = w - 60;
      const below = Math.max(
        28,
        m * G * forceScale - usableW * tanA * (0.5 - travel) - blockH / 2 + 12
      );
      const boxH = Math.max(60, h - below - boxTop);
      const rampPx = Math.min(
        usableW / cosA,
        boxH / sinA,
        Math.max(40, boxH - above) / ((0.5 + travel) * sinA)
      );
      const rampMeters = 2.6;
      const pxPerM = rampPx / rampMeters;
      const halfMeters = rampMeters * travel;

      const needMotion = (mode !== 'bug' && aReal !== 0) || (mode !== 'reality' && Math.abs(aBug) > 0.02);
      if (needMotion) {
        if (pauseTimer > 0) {
          pauseTimer -= dt;
          if (pauseTimer <= 0) {
            sReal = 0;
            vReal = 0;
            sBug = 0;
            vBug = 0;
          }
        } else {
          vReal += aReal * dt;
          sReal += vReal * dt;
          vBug += aBug * dt;
          sBug += vBug * dt;

          const outReal = aReal !== 0 && Math.abs(sReal) > halfMeters;
          const outBug = Math.abs(aBug) > 0.02 && Math.abs(sBug) > halfMeters;
          if (outReal || outBug) {
            pauseTimer = 0.65;
          }
        }
      }

      // Ramp coordinates: center of slope at (cx, cy)
      const cx = w * 0.5;
      const rampH = rampPx * sinA;
      const sceneTop = Math.max(rampH, rampH * (0.5 + travel) + above); // height over the base
      const baseY = h - below - Math.max(0, (boxH - sceneTop) / 2);
      const cy = baseY - rampH / 2;
      const tx = cosA;
      const ty = sinA; // downhill in screen coords
      const nx = sinA;
      const ny = -cosA; // outward normal in screen coords

      const topX = cx - tx * (rampPx * 0.5);
      const topY = cy - ty * (rampPx * 0.5);
      const botX = cx + tx * (rampPx * 0.5);
      const botY = cy + ty * (rampPx * 0.5);

      // Draw ramp body
      ctx.save();
      ctx.fillStyle = 'rgba(13, 36, 72, 0.88)';
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.lineTo(botX, botY);
      ctx.lineTo(topX, botY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Angle arc at bottom-right corner
      const arcR = Math.min(46, rampPx * 0.18);
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(botX, botY, arcR, Math.PI, Math.PI + rad, false);
      ctx.stroke();
      ctx.fillStyle = COLORS.yellow;
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(`α = ${alpha.toFixed(0)}°`, botX, botY + 17);
      ctx.restore();

      const drawBlockAndVectors = (
        sPos: number,
        isBugBlock: boolean,
        fFricMag: number
      ) => {
        const clampedS = Math.max(-halfMeters, Math.min(halfMeters, sPos));
        const footX = cx + tx * (clampedS * pxPerM);
        const footY = cy + ty * (clampedS * pxPerM);
        const centerX = footX + nx * (blockH * 0.5);
        const centerY = footY + ny * (blockH * 0.5);

        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(rad);

        if (isBugBlock) {
          ctx.fillStyle = COLORS.redSoft;
          ctx.strokeStyle = COLORS.red;
          ctx.lineWidth = 2;
          if (mode === 'compare') ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.roundRect(-blockW / 2, -blockH / 2, blockW, blockH, 3);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = 'rgba(24, 224, 155, 0.22)';
          ctx.strokeStyle = COLORS.mint;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(-blockW / 2, -blockH / 2, blockW, blockH, 3);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();

        // In compare mode mg and N are the same for both blocks: draw them once
        if (!isBugBlock || !isCompare) {
          const mgLen = m * G * forceScale;
          drawArrow(ctx, centerX, centerY, centerX, centerY + mgLen, COLORS.yellow, 2);
          const nLen = fNormal * forceScale;
          drawArrow(
            ctx,
            centerX,
            centerY,
            centerX + nx * nLen,
            centerY + ny * nLen,
            COLORS.cyan,
            2
          );
        }

        // Friction acts uphill (-t). The two models use separate lanes: above and
        // below the slope line, so the arrows never cover each other
        const fLen = fFricMag * forceScale;
        const lane = isBugBlock && isCompare ? 7 : -7;
        drawArrow(
          ctx,
          footX + nx * lane,
          footY + ny * lane,
          footX + nx * lane - tx * fLen,
          footY + ny * lane - ty * fLen,
          isBugBlock ? COLORS.red : COLORS.mint,
          2.6
        );
      };

      if (mode === 'compare') {
        drawBlockAndVectors(sBug, true, fMax);
        drawBlockAndVectors(sReal, false, fReal);
      } else if (mode === 'bug') {
        drawBlockAndVectors(sBug, true, fMax);
      } else {
        drawBlockAndVectors(sReal, false, fReal);
      }

    },
  };
}

/* ============================================================================
 * 2. INELASTIC COLLISION (MOMENTUM VS ENERGY)
 * ========================================================================== */
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

function createInelasticCollisionSim(
  canvas: HTMLCanvasElement,
  initialParams: Record<string, number>
): PhysicsSimController {
  let simTime = 0;
  let sparksSpawned = false;
  let sparks: Spark[] = [];
  let sig = `${initialParams.m1 ?? 2}|${initialParams.m2 ?? 2}|${initialParams.v1 ?? 6}`;

  const resetCycle = (params: Record<string, number>) => {
    simTime = 0;
    sparksSpawned = false;
    sparks = [];
    sig = `${params.m1 ?? 2}|${params.m2 ?? 2}|${params.v1 ?? 6}`;
  };

  const spawnSparks = (x: number, y: number) => {
    sparks = [];
    for (let i = 0; i < 20; i++) {
      const ang = -Math.PI * 0.95 + Math.random() * Math.PI * 0.9;
      const spd = 45 + Math.random() * 115;
      sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color: i % 2 === 0 ? COLORS.amber : COLORS.yellow,
      });
    }
  };

  return {
    reset: resetCycle,
    renderFrame: (dtSec, mode, params) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dt = Math.min(Math.max(dtSec, 0), 0.033);
      const { width: w, height: h } = setupCanvasDpr(canvas);
      drawBlueprintGrid(ctx, w, h);

      const m1 = Math.max(0.5, params.m1 ?? 2);
      const m2 = Math.max(0.5, params.m2 ?? 2);
      const v1 = Math.max(0.5, params.v1 ?? 6);
      const nextSig = `${m1}|${m2}|${v1}`;
      if (nextSig !== sig) {
        resetCycle(params);
      }

      const cycleLen = 4.5;
      const tImpact = 1.25;
      const tFreeze = 4.1;

      simTime += dt;
      if (simTime >= cycleLen) {
        simTime = 0;
        sparksSpawned = false;
        sparks = [];
      }

      const totalM = m1 + m2;
      const uReal = (m1 * v1) / totalM;
      const uBug = v1 * Math.sqrt(m1 / totalM);
      const p0 = m1 * v1;
      const pBug = totalM * uBug;
      const pOverflowPct = p0 > 0 ? ((pBug - p0) / p0) * 100 : 0;
      const ek0 = 0.5 * m1 * v1 * v1;
      const ekReal = 0.5 * totalM * uReal * uReal;
      const qHeat = ek0 - ekReal;

      const isCompare = mode === 'compare';

      // HUD
      const hudW = w - HUD_X * 2;
      let hudBottom =
        mode === 'reality'
          ? drawStatus(
              ctx,
              `Импульс сохранился, в тепло ушло ${qHeat.toFixed(1)} Дж`,
              'mint',
              hudW
            )
          : drawStatus(
              ctx,
              `Ошибка: появился лишний импульс +${pOverflowPct.toFixed(0)}%`,
              'red',
              hudW
            );
      const speeds: LegendItem[] = [
        { text: `v₁ = ${v1.toFixed(1)} м/с`, color: COLORS.yellow },
      ];
      if (mode !== 'bug') {
        speeds.push({ text: `верно u = ${uReal.toFixed(2)} м/с`, color: COLORS.mint });
      }
      if (mode !== 'reality') {
        speeds.push({
          text: `ошибка u = ${uBug.toFixed(2)} м/с`,
          color: COLORS.red,
          dashed: true,
        });
      }
      hudBottom = drawLegendRow(ctx, speeds, hudBottom, hudW);

      // Meters are anchored to the bottom, carts get everything in between
      const barH = 16;
      const meter2Y = h - 16 - barH;
      const meter1Y = meter2Y - 30 - barH;

      // Two lanes of carts in compare mode shrink to fit low canvases
      const sceneBottom = meter1Y - 26;
      const room = sceneBottom - hudBottom - 10;
      const cartH = Math.max(18, Math.min(30, isCompare ? (room - 24) / 2 : room - 24));
      const laneGap = cartH + 14;
      const sceneH = cartH + 6 + (isCompare ? laneGap : 18);
      const trackY = Math.round(
        Math.min(sceneBottom, (hudBottom + sceneBottom + sceneH) / 2)
      );
      const padL = 24;
      const padR = 20 + 48; // room for the speed arrow in front of the carts
      const w1 = Math.min(58, 38 + m1 * 4);
      const w2 = Math.min(58, 38 + m2 * 4);

      const uFastest = mode === 'reality' ? uReal : uBug;
      const maxTravelMeters = v1 * tImpact + uFastest * (tFreeze - tImpact);
      const usableSpan = Math.max(40, w - padL - padR - w1 - w2);
      const pxPerM = Math.min(34, usableSpan / Math.max(1, maxTravelMeters));

      const xImpactLeft2 = padL + w1 + v1 * tImpact * pxPerM;

      // Draw track rails
      ctx.save();
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, trackY);
      ctx.lineTo(w - 20, trackY);
      ctx.stroke();

      // Impact line marker
      ctx.strokeStyle = 'rgba(158, 180, 214, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(xImpactLeft2, trackY - cartH - 14);
      ctx.lineTo(xImpactLeft2, trackY + 10);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      if (simTime >= tImpact && !sparksSpawned && mode !== 'bug') {
        sparksSpawned = true;
        spawnSparks(xImpactLeft2, trackY - cartH * 0.5);
      }

      // Update sparks
      for (const sp of sparks) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 260 * dt;
        sp.life -= dt;
      }
      sparks = sparks.filter((sp) => sp.life > 0);

      const drawCart = (
        xLeft: number,
        yOffset: number,
        width: number,
        label: string,
        fill: string,
        stroke: string,
        dashed: boolean
      ) => {
        const yTop = trackY - cartH - 6 + yOffset;
        ctx.save();
        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        if (dashed) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.roundRect(xLeft, yTop, width, cartH, 4);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        // Wheels
        ctx.fillStyle = stroke;
        ctx.beginPath();
        ctx.arc(xLeft + 10, trackY - 4 + yOffset, 4, 0, Math.PI * 2);
        ctx.arc(xLeft + width - 10, trackY - 4 + yOffset, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = COLORS.paper;
        ctx.font = `700 11px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, xLeft + width / 2, yTop + cartH / 2);
        ctx.restore();
      };

      const activeT = Math.min(simTime, tFreeze);

      if (activeT < tImpact) {
        const x1Left = xImpactLeft2 - w1 - v1 * (tImpact - activeT) * pxPerM;
        drawCart(x1Left, 0, w1, `${m1.toFixed(1)} кг`, COLORS.mintSoft, COLORS.mint, false);
        drawCart(xImpactLeft2, 0, w2, `${m2.toFixed(1)} кг`, 'rgba(158, 180, 214, 0.14)', COLORS.muted, false);
        drawArrow(
          ctx,
          x1Left + w1 * 0.5,
          trackY - cartH - 16,
          x1Left + w1 * 0.5 + 42,
          trackY - cartH - 16,
          COLORS.yellow,
          2
        );
      } else {
        const postT = activeT - tImpact;
        const xReal1 = xImpactLeft2 - w1 + uReal * postT * pxPerM;
        const xBug1 = xImpactLeft2 - w1 + uBug * postT * pxPerM;

        if (mode === 'bug' || mode === 'compare') {
          const yOff = isCompare ? -laneGap : 0;
          drawCart(xBug1, yOff, w1, `${m1.toFixed(1)} кг`, COLORS.redSoft, COLORS.red, true);
          drawCart(xBug1 + w1, yOff, w2, `${m2.toFixed(1)} кг`, COLORS.redSoft, COLORS.red, true);
          drawArrow(
            ctx,
            xBug1 + w1 + w2 + 4,
            trackY - cartH * 0.5 - 6 + yOff,
            xBug1 + w1 + w2 + 48,
            trackY - cartH * 0.5 - 6 + yOff,
            COLORS.red,
            2
          );
        }

        if (mode === 'reality' || mode === 'compare') {
          drawCart(xReal1, 0, w1, `${m1.toFixed(1)} кг`, COLORS.mintSoft, COLORS.mint, false);
          drawCart(xReal1 + w1, 0, w2, `${m2.toFixed(1)} кг`, COLORS.mintSoft, COLORS.mint, false);
          drawArrow(
            ctx,
            xReal1 + w1 + w2 + 4,
            trackY - cartH * 0.5 - 6,
            xReal1 + w1 + w2 + 34,
            trackY - cartH * 0.5 - 6,
            COLORS.mint,
            2
          );
        }
      }

      // Draw sparks
      for (const sp of sparks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Two live bar meters below the track
      const meterLeft = 24;
      const meterW = w - 48;

      // 1. Momentum meter
      const pRefScale = Math.max(pBug, p0) * 1.08;
      const p0Frac = p0 / pRefScale;
      const pBugFrac = pBug / pRefScale;

      ctx.save();
      ctx.font = `700 11px ${FONT}`;
      ctx.fillStyle = COLORS.paper;
      ctx.fillText(
        `Импульс: было p₀ = ${p0.toFixed(1)} кг·м/с`,
        meterLeft,
        meter1Y - 6
      );

      ctx.fillStyle = 'rgba(13, 36, 72, 0.9)';
      ctx.strokeStyle = 'rgba(158, 180, 214, 0.25)';
      ctx.lineWidth = 1;
      ctx.fillRect(meterLeft, meter1Y, meterW, barH);
      ctx.strokeRect(meterLeft, meter1Y, meterW, barH);

      if (mode === 'bug' || (mode === 'compare' && simTime >= tImpact)) {
        ctx.fillStyle = 'rgba(240, 68, 56, 0.72)';
        ctx.fillRect(meterLeft, meter1Y, meterW * (simTime >= tImpact ? pBugFrac : p0Frac), barH);
      }
      if (mode === 'reality' || mode === 'compare') {
        ctx.fillStyle = COLORS.mint;
        ctx.fillRect(meterLeft, meter1Y + (mode === 'compare' ? 4 : 0), meterW * p0Frac, mode === 'compare' ? barH - 8 : barH);
      }

      // Baseline dashed p0 marker
      const p0X = meterLeft + meterW * p0Frac;
      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p0X, meter1Y - 3);
      ctx.lineTo(p0X, meter1Y + barH + 3);
      ctx.stroke();

      if (mode !== 'reality' && simTime >= tImpact) {
        ctx.fillStyle = COLORS.redText;
        ctx.textAlign = 'right';
        ctx.fillText(`+${pOverflowPct.toFixed(0)}%`, meterLeft + meterW, meter1Y - 6);
        ctx.textAlign = 'left';
      }

      // 2. Energy meter (Ek + Q)
      ctx.fillStyle = COLORS.paper;
      ctx.fillText(
        `Энергия: было E₀ = ${ek0.toFixed(1)} Дж`,
        meterLeft,
        meter2Y - 6
      );

      ctx.fillStyle = 'rgba(13, 36, 72, 0.9)';
      ctx.strokeStyle = 'rgba(158, 180, 214, 0.25)';
      ctx.fillRect(meterLeft, meter2Y, meterW, barH);
      ctx.strokeRect(meterLeft, meter2Y, meterW, barH);

      const ekFrac = ek0 > 0 ? ekReal / ek0 : 0;
      const qFrac = ek0 > 0 ? qHeat / ek0 : 0;

      if (mode === 'bug' || simTime < tImpact) {
        ctx.fillStyle = mode === 'bug' && simTime >= tImpact ? COLORS.red : COLORS.mint;
        ctx.fillRect(meterLeft, meter2Y, meterW, barH);
      } else {
        ctx.fillStyle = COLORS.mint;
        ctx.fillRect(meterLeft, meter2Y, meterW * ekFrac, barH);
        ctx.fillStyle = COLORS.amber;
        ctx.fillRect(meterLeft + meterW * ekFrac, meter2Y, meterW * qFrac, barH);
        ctx.fillStyle = COLORS.borderDark;
        const qText = `тепло Q = ${qHeat.toFixed(1)} Дж`;
        if (meterW * qFrac > ctx.measureText(qText).width + 12) {
          ctx.fillText(
            qText,
            meterLeft + meterW * ekFrac + 6,
            meter2Y + 12
          );
        }
      }
      ctx.restore();
    },
  };
}

/* ============================================================================
 * 3. NONLINEAR PENDULUM (RK4) VS LINEAR HARMONIC APPROXIMATION
 * ========================================================================== */
interface PendulumSample {
  t: number;
  realDeg: number;
  bugDeg: number;
}

function createPendulumSim(
  canvas: HTMLCanvasElement,
  initialParams: Record<string, number>
): PhysicsSimController {
  let thetaReal = ((initialParams.theta0 ?? 80) * Math.PI) / 180;
  let omegaReal = 0;
  let simTime = 0;
  let history: PendulumSample[] = [];
  let sig = `${initialParams.theta0 ?? 80}|${initialParams.length ?? 1.0}`;

  const resetPendulum = (params: Record<string, number>) => {
    const theta0Deg = params.theta0 ?? 80;
    const length = params.length ?? 1.0;
    thetaReal = (theta0Deg * Math.PI) / 180;
    omegaReal = 0;
    simTime = 0;
    history = [{ t: 0, realDeg: theta0Deg, bugDeg: theta0Deg }];
    sig = `${theta0Deg}|${length}`;
  };

  return {
    reset: resetPendulum,
    renderFrame: (dtSec, mode, params) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dt = Math.min(Math.max(dtSec, 0), 0.033);
      const { width: w, height: h } = setupCanvasDpr(canvas);
      drawBlueprintGrid(ctx, w, h);

      const theta0Deg = params.theta0 ?? 80;
      const length = Math.max(0.3, params.length ?? 1.0);
      const nextSig = `${theta0Deg}|${length}`;
      if (nextSig !== sig) {
        resetPendulum(params);
      }

      const theta0Rad = (theta0Deg * Math.PI) / 180;
      const gOverL = G / length;
      const omega0 = Math.sqrt(gOverL);

      // Sub-stepped 4th-order Runge-Kutta (RK4) for theta'' = -(g/L)*sin(theta)
      const subSteps = 12;
      const hStep = dt / subSteps;
      for (let i = 0; i < subSteps; i++) {
        const k1Th = omegaReal;
        const k1Om = -gOverL * Math.sin(thetaReal);

        const th2 = thetaReal + 0.5 * hStep * k1Th;
        const om2 = omegaReal + 0.5 * hStep * k1Om;
        const k2Th = om2;
        const k2Om = -gOverL * Math.sin(th2);

        const th3 = thetaReal + 0.5 * hStep * k2Th;
        const om3 = omegaReal + 0.5 * hStep * k2Om;
        const k3Th = om3;
        const k3Om = -gOverL * Math.sin(th3);

        const th4 = thetaReal + hStep * k3Th;
        const om4 = omegaReal + hStep * k3Om;
        const k4Th = om4;
        const k4Om = -gOverL * Math.sin(th4);

        thetaReal += (hStep / 6) * (k1Th + 2 * k2Th + 2 * k3Th + k4Th);
        omegaReal += (hStep / 6) * (k1Om + 2 * k2Om + 2 * k3Om + k4Om);
      }
      simTime += dt;

      const thetaBug = theta0Rad * Math.cos(omega0 * simTime);
      const realDeg = (thetaReal * 180) / Math.PI;
      const bugDeg = (thetaBug * 180) / Math.PI;

      // While paused (dt = 0) the trace must not grow
      if (dt > 0 || history.length === 0) {
        history.push({ t: simTime, realDeg, bugDeg });
      }
      const windowSec = 6.5;
      while (history.length > 2 && history[0].t < simTime - windowSec) {
        history.shift();
      }

      // HUD
      const isCompare = mode === 'compare';
      const hudW = w - HUD_X * 2;
      let hudBottom: number;
      if (isCompare) {
        const phaseDiffDeg = Math.abs(realDeg - bugDeg);
        hudBottom = drawStatus(
          ctx,
          `Расхождение углов Δθ = ${phaseDiffDeg.toFixed(1)}°`,
          phaseDiffDeg > 8 ? 'red' : 'mint',
          hudW
        );
      } else if (mode === 'bug') {
        const t0 = (2 * Math.PI) / omega0;
        hudBottom = drawStatus(
          ctx,
          `Ошибка: T₀ = ${t0.toFixed(2)} с при любом θ₀`,
          'red',
          hudW
        );
      } else {
        hudBottom = drawStatus(
          ctx,
          `Точный расчёт с sin θ, θ₀ = ${theta0Deg.toFixed(0)}°`,
          'mint',
          hudW
        );
      }
      const models: LegendItem[] = [];
      if (mode !== 'bug') models.push({ text: 'верно: sin θ', color: COLORS.mint });
      if (mode !== 'reality') {
        models.push({ text: 'ошибка: sin θ ≈ θ', color: COLORS.red, dashed: isCompare });
      }
      hudBottom = drawLegendRow(ctx, models, hudBottom, hudW);

      // Upper pendulum stage + lower oscilloscope
      const oscTop = Math.round(Math.max(h * 0.64, h - 190));
      const bobR = 12;
      const stageTop = hudBottom + bobR + 4;
      const stageH = Math.max(50, oscTop - stageTop - bobR - 8);
      const rise = Math.max(0, -Math.cos(theta0Rad)); // the bob starts above the pivot
      const maxRod = Math.min(stageH / (1 + rise), w / 2 - bobR - 14);
      const rodPx = maxRod * (0.55 + 0.45 * ((length - 0.5) / 1.5));
      const pivotX = w * 0.5;
      const pivotY = stageTop + rodPx * rise + (stageH - rodPx * (1 + rise)) / 2;

      // Pivot & reference guidelines
      ctx.save();
      ctx.strokeStyle = 'rgba(158, 180, 214, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(pivotX, pivotY + rodPx + 12);
      ctx.stroke();

      // Amplitude sector arc
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, rodPx * 0.45, Math.PI / 2 - theta0Rad, Math.PI / 2 + theta0Rad);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pivot anchor
      ctx.fillStyle = COLORS.paper;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const drawBob = (
        theta: number,
        color: string,
        fill: string,
        dashed: boolean
      ) => {
        const bx = pivotX + rodPx * Math.sin(theta);
        const by = pivotY + rodPx * Math.cos(theta);
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = dashed ? 2 : 2.5;
        if (dashed) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = fill;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(bx, by, bobR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
      };

      if (mode === 'bug' || mode === 'compare') {
        drawBob(thetaBug, COLORS.red, COLORS.redSoft, isCompare);
      }
      if (mode === 'reality' || mode === 'compare') {
        drawBob(thetaReal, COLORS.mint, COLORS.mintSoft, false);
      }

      // Oscilloscope panel at bottom
      const oscX = 14;
      const oscW = w - 28;
      const oscH = Math.max(64, h - oscTop - 10);
      const oscTitleH = 20; // the caption has its own strip above the trace
      const traceH = oscH - oscTitleH - 6;
      const oscMidY = oscTop + oscTitleH + traceH * 0.5;
      const ampScale = (traceH * 0.46) / Math.max(10, theta0Deg);

      ctx.save();
      ctx.fillStyle = 'rgba(9, 23, 46, 0.9)';
      ctx.strokeStyle = 'rgba(158, 180, 214, 0.26)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(oscX, oscTop, oscW, oscH, 4);
      ctx.fill();
      ctx.stroke();

      // Zero line
      ctx.strokeStyle = 'rgba(158, 180, 214, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(oscX, oscMidY);
      ctx.lineTo(oscX + oscW, oscMidY);
      ctx.stroke();

      const tMin = Math.max(0, simTime - windowSec);
      const mapX = (t: number) => oscX + 6 + ((t - tMin) / windowSec) * (oscW - 12);

      const drawTrace = (pick: (s: PendulumSample) => number, color: string, dashed: boolean) => {
        if (history.length < 2) return;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        if (dashed) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        history.forEach((pt, idx) => {
          const px = mapX(pt.t);
          const py = oscMidY - pick(pt) * ampScale;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      };

      if (mode === 'bug' || mode === 'compare') {
        drawTrace((s) => s.bugDeg, COLORS.red, mode === 'compare');
      }
      if (mode === 'reality' || mode === 'compare') {
        drawTrace((s) => s.realDeg, COLORS.mint, false);
      }

      ctx.fillStyle = COLORS.muted;
      ctx.font = `700 10px ${FONT}`;
      ctx.fillText('График угла θ(t)', oscX + 8, oscTop + 14);
      ctx.restore();
    },
  };
}

/* ============================================================================
 * 4. LOOP-THE-LOOP AND NORMAL FORCE DETACHMENT
 * ========================================================================== */
interface TrailPt {
  xPhys: number;
  yPhys: number;
}

function createLoopTheLoopSim(
  canvas: HTMLCanvasElement,
  initialParams: Record<string, number>
): PhysicsSimController {
  const R = 1.0;
  const rampLen = 2.5; // physical horizontal length of entry ramp

  let uRamp = 0;
  let phiReal = 0;
  let realPhase: 'ramp' | 'loop' | 'freefall' | 'exit' | 'done' = 'ramp';
  let fx = 0;
  let fy = 0;
  let fvx = 0;
  let fvy = 0;
  let exitX = 0;
  let freeTrail: TrailPt[] = [];

  let uBug = 0;
  let phiBug = 0;
  let bugPhase: 'ramp' | 'loop' | 'stall' | 'exit' | 'done' = 'ramp';
  let bugDir = 1;
  let bugExitX = 0;

  let pauseTimer = 0;
  let lastHRatio = initialParams.hRatio ?? 2.1;

  const resetLoop = (params: Record<string, number>) => {
    uRamp = 0;
    phiReal = 0;
    realPhase = 'ramp';
    fx = 0;
    fy = 0;
    fvx = 0;
    fvy = 0;
    exitX = 0;
    freeTrail = [];

    uBug = 0;
    phiBug = 0;
    bugPhase = 'ramp';
    bugDir = 1;
    bugExitX = 0;

    pauseTimer = 0;
    lastHRatio = params.hRatio ?? 2.1;
  };

  return {
    reset: resetLoop,
    renderFrame: (dtSec, mode, params) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dt = Math.min(Math.max(dtSec, 0), 0.033);
      const { width: w, height: h } = setupCanvasDpr(canvas);
      drawBlueprintGrid(ctx, w, h);

      const hRatio = params.hRatio ?? 2.1;
      if (Math.abs(hRatio - lastHRatio) > 1e-4) {
        resetLoop(params);
      }
      const hStart = hRatio * R;

      // Detachment physics
      const passesLoop = hRatio >= 2.5;
      const cosPhiDet = Math.max(-1, Math.min(1, -(2 / 3) * (hRatio - 1)));
      const phiDet = Math.acos(cosPhiDet);

      // Step simulation with small substeps
      const subSteps = 6;
      const subDt = dt / subSteps;

      const stepRamp = (u: number): { nextU: number; done: boolean } => {
        const yPhys = hStart * (1 - u) * (1 - u);
        const speed = Math.sqrt(Math.max(0.18, 2 * G * Math.max(0, hStart - yPhys)));
        const dydU = -2 * hStart * (1 - u);
        const dsDu = Math.hypot(rampLen, dydU);
        const nextU = u + (speed / Math.max(0.1, dsDu)) * subDt;
        return { nextU, done: nextU >= 1 };
      };

      const realDone = realPhase === 'done';
      const bugDone = bugPhase === 'done' || bugPhase === 'stall';
      const activeFinished =
        mode === 'reality' ? realDone : mode === 'bug' ? bugDone : realDone && bugDone;

      if (activeFinished) {
        pauseTimer += dt;
        if (pauseTimer > 0.85) {
          resetLoop(params);
        }
      } else {
        for (let s = 0; s < subSteps; s++) {
          // REALITY
          if (realPhase === 'ramp') {
            const res = stepRamp(uRamp);
            uRamp = res.nextU;
            if (res.done) {
              realPhase = 'loop';
              phiReal = 0;
            }
          } else if (realPhase === 'loop') {
            const yPhys = R * (1 - Math.cos(phiReal));
            const speed = Math.sqrt(Math.max(0.05, 2 * G * Math.max(0, hStart - yPhys)));
            phiReal += (speed / R) * subDt;

            if (!passesLoop && phiReal >= phiDet) {
              realPhase = 'freefall';
              const yDet = R * (1 - Math.cos(phiDet));
              const vDet = Math.sqrt(Math.max(0.1, 2 * G * Math.max(0, hStart - yDet)));
              fx = R * Math.sin(phiDet);
              fy = yDet;
              fvx = vDet * Math.cos(phiDet);
              fvy = vDet * Math.sin(phiDet);
              freeTrail = [{ xPhys: fx, yPhys: fy }];
            } else if (phiReal >= Math.PI * 2) {
              realPhase = 'exit';
              exitX = 0;
            }
          } else if (realPhase === 'freefall') {
            fvy -= G * subDt;
            fx += fvx * subDt;
            fy += fvy * subDt;
            freeTrail.push({ xPhys: fx, yPhys: fy });
            if (freeTrail.length > 90) freeTrail.shift();
            // The parabola meets the circle again on the opposite side, at 3ψ from the top
            const psi = Math.PI - phiDet;
            const landX = -R * Math.sin(3 * psi);
            if (fx <= landX && fvy < 0) {
              fx = landX;
              fy = R * (1 + Math.cos(3 * psi));
              realPhase = 'done';
            } else if (fy <= 0.04) {
              fy = 0.04;
              realPhase = 'done';
            }
          } else if (realPhase === 'exit') {
            const vExit = Math.sqrt(2 * G * hStart);
            exitX += vExit * subDt;
            if (exitX > 1.8) {
              realPhase = 'done';
            }
          }

          // BUG MODEL
          if (bugPhase === 'ramp') {
            const res = stepRamp(uBug);
            uBug = res.nextU;
            if (res.done) {
              bugPhase = 'loop';
              phiBug = 0;
              bugDir = 1;
            }
          } else if (bugPhase === 'loop') {
            if (hRatio >= 2.0) {
              const yPhys = R * (1 - Math.cos(phiBug));
              const speed = Math.sqrt(Math.max(0.35, 2 * G * Math.max(0, hStart - yPhys)));
              phiBug += (speed / R) * subDt;
              if (phiBug >= Math.PI * 2) {
                bugPhase = 'exit';
                bugExitX = 0;
              }
            } else {
              const yPhys = R * (1 - Math.cos(phiBug));
              const diff = hStart - yPhys;
              if (diff <= 0.02 && bugDir > 0) {
                bugPhase = 'stall';
              } else {
                const speed = Math.sqrt(Math.max(0.05, 2 * G * diff));
                phiBug += bugDir * (speed / R) * subDt;
              }
            }
          } else if (bugPhase === 'exit') {
            const vExit = Math.sqrt(2 * G * hStart);
            bugExitX += vExit * subDt;
            if (bugExitX > 1.8) {
              bugPhase = 'done';
            }
          }
        }
      }

      // Compute instantaneous N / (mg)
      const calcNormalRatio = (phase: string, phi: number): number => {
        if (phase === 'ramp') return 1;
        if (phase === 'freefall') return 0;
        if (phase === 'done') return passesLoop ? 1 : 0;
        if (phase === 'exit') return 1;
        return 3 * Math.cos(phi) + 2 * (hRatio - 1);
      };

      const nReal = calcNormalRatio(realPhase, phiReal);
      const nBug = calcNormalRatio(bugPhase, phiBug);
      const psiDeg = ((Math.PI - phiDet) * 180) / Math.PI;
      const hText = `h = ${hRatio.toFixed(1)}R`;

      let status: string;
      let tone: BadgeTone;
      if (passesLoop) {
        status = `Петля пройдена: ${hText} ≥ 2.5R`;
        tone = 'mint';
      } else if (mode === 'reality') {
        const detached = realPhase === 'freefall' || realPhase === 'done';
        status = detached
          ? `Отрыв при ψ = ${psiDeg.toFixed(1)}°: N = 0, дальше свободное падение`
          : `${hText} < 2.5R: ждём точку N = 0`;
        tone = 'amber';
      } else {
        if (hRatio < 2.0) {
          status = `${hText} < 2R: до верха не хватает энергии`;
        } else if (bugPhase === 'loop' && nBug < 0) {
          status = `Ошибка: N = ${nBug.toFixed(2).replace('-', '−')} mg < 0, а шарик держится`;
        } else {
          status = `Ошибка: при ${hText} петля будто бы пройдена`;
        }
        tone = 'red';
      }

      // Gauge: top-right corner on wide screens, its own row under the HUD on phones
      const isWide = w >= 560;
      const gaugeBoxW = isWide ? 168 : w - HUD_X * 2;
      const gaugeBoxH = 46;
      const hudW = isWide ? w - gaugeBoxW - HUD_X * 3 : w - HUD_X * 2;
      let hudBottom = drawStatus(ctx, status, tone, hudW);
      const balls: LegendItem[] = [];
      if (mode !== 'bug') balls.push({ text: 'верно: h ≥ 2.5R', color: COLORS.mint });
      if (mode !== 'reality') {
        balls.push({ text: 'ошибка: h ≥ 2R', color: COLORS.red, dashed: mode === 'compare' });
      }
      hudBottom = drawLegendRow(ctx, balls, hudBottom, hudW);

      const boxX = w - gaugeBoxW - HUD_X;
      const boxY = isWide ? HUD_Y : hudBottom + 6;
      hudBottom = Math.max(hudBottom, boxY + gaugeBoxH);

      ctx.save();
      ctx.fillStyle = 'rgba(9, 23, 46, 0.9)';
      ctx.strokeStyle = 'rgba(158, 180, 214, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, gaugeBoxW, gaugeBoxH, 4);
      ctx.fill();
      ctx.stroke();

      const displayN = mode === 'bug' ? nBug : nReal;
      ctx.fillStyle = COLORS.paper;
      ctx.font = `700 11px ${FONT}`;
      ctx.fillText(
        `Реакция N/(mg) = ${displayN.toFixed(2).replace('-', '−')}`,
        boxX + 8,
        boxY + 16
      );

      const gaugeX = boxX + 8;
      const gaugeY = boxY + 25;
      const gaugeW = gaugeBoxW - 16;
      const gaugeH = 12;
      const minG = -1.5;
      const maxG = 7.5;
      const zeroX = gaugeX + ((0 - minG) / (maxG - minG)) * gaugeW;
      const valClamped = Math.max(minG, Math.min(maxG, displayN));
      const valX = gaugeX + ((valClamped - minG) / (maxG - minG)) * gaugeW;

      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(gaugeX, gaugeY, gaugeW, gaugeH);
      ctx.fillStyle = valClamped >= 0 ? COLORS.mint : COLORS.red;
      ctx.fillRect(Math.min(zeroX, valX), gaugeY, Math.abs(valX - zeroX), gaugeH);

      ctx.strokeStyle = COLORS.yellow;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(zeroX, gaugeY - 2);
      ctx.lineTo(zeroX, gaugeY + gaugeH + 2);
      ctx.stroke();
      ctx.restore();

      // Screen projection (1 physical meter = Rpx pixels). The scale fits the highest
      // start, the ramp on the left and the exit track on the right
      const leftPad = 18;
      const exitLen = 1.9;
      const Rpx = Math.min(
        (h - hudBottom - 44) / Math.max(2.6, hStart),
        (w - leftPad - 18) / (rampLen + exitLen)
      );
      const ballR = Math.max(6, Math.min(9, Rpx * 0.16));
      const cx = leftPad + (w - leftPad * 2 - (rampLen + exitLen) * Rpx) / 2 + rampLen * Rpx;
      const bottomY = h - 22;
      const cy = bottomY - Rpx;

      const toScreen = (xPhys: number, yPhys: number) => ({
        x: cx + xPhys * Rpx,
        y: bottomY - yPhys * Rpx,
      });

      // Draw track: entry ramp + loop circle + exit flat
      ctx.save();
      ctx.strokeStyle = COLORS.muted;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 36; i++) {
        const u = i / 36;
        const px = -rampLen * (1 - u);
        const py = hStart * (1 - u) * (1 - u);
        const pt = toScreen(px, py);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.lineTo(cx + exitLen * Rpx, bottomY);
      ctx.stroke();

      // Circle loop
      ctx.beginPath();
      ctx.arc(cx, cy, Rpx, 0, Math.PI * 2);
      ctx.stroke();

      // Critical height 2.5R dashed guide & 2.0R guide
      const y25 = toScreen(0, 2.5 * R).y;
      const y20 = toScreen(0, 2.0 * R).y;
      const guideRight = cx + exitLen * Rpx;
      const drawHeightMark = (y: number, text: string, color: string, textColor: string, dy: number) => {
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(cx - rampLen * Rpx, y);
        ctx.lineTo(guideRight, y);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.setLineDash([]);
        // Captions stay to the right of the loop, where no ball ever goes
        ctx.fillStyle = textColor;
        ctx.font = `700 11px ${FONT}`;
        ctx.textAlign = 'right';
        ctx.fillText(text, guideRight, y + dy);
      };
      drawHeightMark(y25, '2.5R', COLORS.mint, COLORS.mint, -5);
      drawHeightMark(y20, '2R', COLORS.red, COLORS.redText, 14);

      // Free-fall parabolic trail
      if ((mode === 'reality' || mode === 'compare') && freeTrail.length > 1) {
        ctx.strokeStyle = 'rgba(24, 224, 155, 0.55)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        freeTrail.forEach((pt, idx) => {
          const sp = toScreen(pt.xPhys, pt.yPhys);
          if (idx === 0) ctx.moveTo(sp.x, sp.y);
          else ctx.lineTo(sp.x, sp.y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      const getRealCoords = (): { x: number; y: number } => {
        if (realPhase === 'ramp') {
          return toScreen(-rampLen * (1 - uRamp), hStart * (1 - uRamp) * (1 - uRamp));
        }
        if (realPhase === 'loop') {
          return toScreen(R * Math.sin(phiReal), R * (1 - Math.cos(phiReal)));
        }
        if (realPhase === 'freefall') {
          return toScreen(fx, fy);
        }
        if (realPhase === 'exit') {
          return toScreen(exitX, 0);
        }
        return passesLoop ? toScreen(1.8, 0) : toScreen(fx, fy);
      };

      const getBugCoords = (): { x: number; y: number } => {
        if (bugPhase === 'ramp') {
          return toScreen(-rampLen * (1 - uBug), hStart * (1 - uBug) * (1 - uBug));
        }
        if (bugPhase === 'loop' || bugPhase === 'stall') {
          return toScreen(R * Math.sin(phiBug), R * (1 - Math.cos(phiBug)));
        }
        if (bugPhase === 'exit') {
          return toScreen(bugExitX, 0);
        }
        return toScreen(1.8, 0);
      };

      // Draw balls
      if (mode === 'bug' || mode === 'compare') {
        const bp = getBugCoords();
        ctx.save();
        ctx.fillStyle = COLORS.redSoft;
        ctx.strokeStyle = COLORS.red;
        ctx.lineWidth = 2;
        if (mode === 'compare') ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, ballR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      if (mode === 'reality' || mode === 'compare') {
        const rp = getRealCoords();
        ctx.save();
        ctx.fillStyle = COLORS.mint;
        ctx.strokeStyle = COLORS.borderDark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, ballR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

    },
  };
}

export function createPhysicsSimulation(
  canvas: HTMLCanvasElement,
  caseId: string,
  initialParams: Record<string, number>
): PhysicsSimController {
  switch (caseId) {
    case 'phys-static-friction':
      return createStaticFrictionSim(canvas, initialParams);
    case 'phys-inelastic-energy':
      return createInelasticCollisionSim(canvas, initialParams);
    case 'phys-pendulum-angle':
      return createPendulumSim(canvas, initialParams);
    case 'phys-loop-the-loop':
      return createLoopTheLoopSim(canvas, initialParams);
    default:
      return createStaticFrictionSim(canvas, initialParams);
  }
}
