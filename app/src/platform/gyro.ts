export function isGyroSupported(): boolean {
  return typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
}

export interface InclineGyroOptions {
  muRef: { current: number };
  onAlpha: (deg: number) => void;
  onSlipCross?: (slipped: boolean) => void;
  onStatus?: (msg: string) => void;
}

export interface InclineGyroHandle {
  ok: boolean;
  stop: () => void;
  error?: string;
}

const PERMISSION_ERROR =
  'Доступ к датчику наклона запрещён или доступен только на телефоне по HTTPS';

function clampAlpha(value: number): number {
  if (!Number.isFinite(value)) return 5;
  return Math.min(55, Math.max(5, value));
}

export async function startInclineGyro(
  opts: InclineGyroOptions
): Promise<InclineGyroHandle> {
  if (!isGyroSupported()) {
    return {
      ok: false,
      stop: () => {},
      error: PERMISSION_ERROR,
    };
  }

  const reqPermission = (
    DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    }
  ).requestPermission;

  // Call requestPermission immediately within the user click callstack for iOS 13+
  if (typeof reqPermission === 'function') {
    try {
      const result = await reqPermission.call(DeviceOrientationEvent);
      if (result !== 'granted') {
        return {
          ok: false,
          stop: () => {},
          error: PERMISSION_ERROR,
        };
      }
    } catch {
      return {
        ok: false,
        stop: () => {},
        error: PERMISSION_ERROR,
      };
    }
  }

  let stopped = false;
  let hasReceivedData = false;
  let filtered: number | null = null;
  let prevSlipped: boolean | null = null;
  let timeoutId: number | null = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    window.removeEventListener('deviceorientation', handler);
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  const handler = (event: DeviceOrientationEvent) => {
    if (stopped) return;

    const hasGamma = typeof event.gamma === 'number' && Number.isFinite(event.gamma);
    const hasBeta = typeof event.beta === 'number' && Number.isFinite(event.beta);
    if (!hasGamma && !hasBeta) return;

    if (!hasReceivedData) {
      hasReceivedData = true;
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
        timeoutId = null;
      }
    }

    const raw = clampAlpha(Math.abs(event.gamma ?? 0));
    filtered = filtered === null ? raw : filtered * 0.78 + raw * 0.22;
    const deg = Math.min(55, Math.max(5, Math.round(filtered)));

    opts.onAlpha(deg);

    const slipped = Math.tan((deg * Math.PI) / 180) > opts.muRef.current;
    if (prevSlipped === null) {
      prevSlipped = slipped;
    } else if (slipped !== prevSlipped) {
      prevSlipped = slipped;
      opts.onSlipCross?.(slipped);
    }
  };

  window.addEventListener('deviceorientation', handler);

  timeoutId = window.setTimeout(() => {
    if (stopped || hasReceivedData) return;
    stop();
    opts.onStatus?.('Датчик наклона не отвечает (откройте на телефоне)');
  }, 1200);

  return {
    ok: true,
    stop,
  };
}
