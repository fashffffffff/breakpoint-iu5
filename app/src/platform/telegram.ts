interface TelegramBackButton {
  show: () => void;
  hide: () => void;
  onClick: (cb: () => void) => void;
  offClick: (cb: () => void) => void;
}

interface TelegramHapticFeedback {
  impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
  notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
}

interface TelegramWebApp {
  initData?: string;
  platform?: string;
  initDataUnsafe?: {
    start_param?: string;
    user?: {
      first_name?: string;
    };
  };
  ready?: () => void;
  expand?: () => void;
  isVersionAtLeast?: (version: string) => boolean;
  disableVerticalSwipes?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
  BackButton?: TelegramBackButton;
  HapticFeedback?: TelegramHapticFeedback;
}

export interface TelegramInitInfo {
  isTelegram: boolean;
  startParam?: string;
  userFirstName?: string;
}

const SDK_URL = 'https://telegram.org/js/telegram-web-app.js';
const SDK_TIMEOUT_MS = 1200;

function isLaunchedByTelegram(): boolean {
  if (/tgWebApp/.test(window.location.hash + window.location.search)) return true;
  if ('TelegramWebviewProxy' in window) return true;
  try {
    // The SDK keeps its launch params here, they survive a page reload
    return window.sessionStorage.getItem('__telegram__initParams') !== null;
  } catch {
    return false;
  }
}

/**
 * The SDK is loaded only inside Telegram: in a plain browser a slow or blocked
 * telegram.org must not hold back the whole site. Never rejects.
 */
export function loadTelegramSdk(): Promise<void> {
  if (typeof window === 'undefined' || getWebApp() || !isLaunchedByTelegram()) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const script = document.createElement('script');
    const timer = window.setTimeout(resolve, SDK_TIMEOUT_MS);
    const finish = () => {
      window.clearTimeout(timer);
      resolve();
    };
    script.src = SDK_URL;
    script.onload = finish;
    script.onerror = finish;
    document.head.appendChild(script);
  });
}

function getWebApp(): TelegramWebApp | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;
}

function isRealTelegramEnv(wa: TelegramWebApp | undefined): boolean {
  if (!wa) return false;
  if (typeof wa.initData === 'string' && wa.initData.length > 0) return true;
  if (wa.initDataUnsafe?.user) return true;
  if (typeof wa.platform === 'string' && wa.platform !== '' && wa.platform !== 'unknown') {
    return true;
  }
  return false;
}

export function initTelegramApp(): TelegramInitInfo {
  const wa = getWebApp();
  const isTelegram = isRealTelegramEnv(wa);

  try {
    wa?.ready?.();
    wa?.expand?.();
    // Otherwise dragging a pendulum down collapses the Mini App
    if (wa?.isVersionAtLeast?.('7.7')) wa.disableVerticalSwipes?.();
    wa?.setHeaderColor?.('#09172E');
    wa?.setBackgroundColor?.('#09172E');
  } catch {
    // Ignore errors when outside Telegram or in older WebApp clients
  }

  let startParam = wa?.initDataUnsafe?.start_param;
  if (!startParam && typeof window !== 'undefined') {
    try {
      const search = new URLSearchParams(window.location.search);
      startParam = search.get('tgWebAppStartParam') ?? search.get('startapp') ?? undefined;
    } catch {
      // Ignore invalid URLSearchParams
    }
  }

  return {
    isTelegram,
    startParam: startParam || undefined,
    userFirstName: wa?.initDataUnsafe?.user?.first_name || undefined,
  };
}

export function syncTelegramBackButton(show: boolean, onBack: () => void): () => void {
  const wa = getWebApp();
  const bb = wa?.BackButton;
  if (!bb) return () => {};

  try {
    if (show) {
      bb.onClick(onBack);
      bb.show();
    } else {
      bb.hide();
    }
  } catch {
    // Ignore BackButton errors
  }

  return () => {
    try {
      bb.offClick(onBack);
    } catch {
      // Ignore cleanup errors
    }
  };
}

export function hapticFeedback(type: 'light' | 'medium' | 'success' | 'error'): void {
  const hf = getWebApp()?.HapticFeedback;
  if (!hf) return;

  try {
    if (type === 'light' || type === 'medium') {
      hf.impactOccurred(type);
    } else {
      hf.notificationOccurred(type);
    }
  } catch {
    // Ignore haptic errors on unsupported devices
  }
}

export async function shareToTelegram(
  text: string,
  url: string
): Promise<'telegram' | 'share' | 'clipboard' | 'window'> {
  const wa = getWebApp();
  const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;

  if (isRealTelegramEnv(wa) && typeof wa?.openTelegramLink === 'function') {
    try {
      wa.openTelegramLink(tgUrl);
      return 'telegram';
    } catch {
      // Fall through to browser share methods
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: 'БРЕЙКПОИНТ',
        text,
        url,
      });
      return 'share';
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return 'share';
      }
      // Fall through to window/clipboard
    }
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(`${text}\n${url}`);
    }
  } catch {
    // Ignore clipboard rejection
  }

  try {
    window.open(tgUrl, '_blank', 'noopener,noreferrer');
    return 'window';
  } catch {
    return 'clipboard';
  }
}
