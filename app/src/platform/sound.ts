import { getSoundEnabled } from './storage';

export type SoundKind = 'click' | 'bug' | 'patch' | 'error';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (audioCtx) return audioCtx;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
    return audioCtx;
  } catch {
    return null;
  }
}

function scheduleBeep(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  delaySec: number,
  durationSec: number,
  type: OscillatorType,
  peakGain: number
): void {
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playTone(kind: SoundKind): void {
  if (!getSoundEnabled()) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }

    switch (kind) {
      case 'click':
        scheduleBeep(ctx, 640, 520, 0, 0.055, 'triangle', 0.05);
        break;
      case 'bug':
        scheduleBeep(ctx, 480, 310, 0, 0.14, 'sawtooth', 0.055);
        scheduleBeep(ctx, 360, 260, 0.09, 0.14, 'triangle', 0.05);
        break;
      case 'patch':
        scheduleBeep(ctx, 523.25, 523.25, 0, 0.09, 'triangle', 0.06);
        scheduleBeep(ctx, 659.25, 659.25, 0.065, 0.09, 'triangle', 0.06);
        scheduleBeep(ctx, 783.99, 783.99, 0.13, 0.15, 'sine', 0.07);
        break;
      case 'error':
        scheduleBeep(ctx, 210, 145, 0, 0.13, 'sawtooth', 0.05);
        break;
    }
  } catch {
    // Ignore audio context errors on restricted devices
  }
}
