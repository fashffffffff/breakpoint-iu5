import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Monitor,
  Smartphone,
  Cpu,
  Globe,
  Send,
} from 'lucide-react';
import { QRCodeSvg } from '../components/QRCodeSvg';
import { playTone } from '../platform/sound';
import { hapticFeedback } from '../platform/telegram';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface AboutPageProps {
  projectorMode: boolean;
  onToggleProjector: () => void;
  installPrompt: BeforeInstallPromptEvent | null;
  onTriggerInstall: () => Promise<boolean>;
  isTelegram: boolean;
}

const PLATFORM_BADGES = [
  { label: 'Web', detail: 'Vite + React + TS', icon: Globe },
  { label: 'Telegram Mini App', detail: 'BackButton + Haptics', icon: Send },
  { label: 'iOS / Android PWA', detail: 'Offline Service Worker', icon: Smartphone },
  { label: 'Capacitor Native', detail: 'Готов к сборке APK / IPA', icon: Cpu },
];

export function AboutPage({
  projectorMode,
  onToggleProjector,
  installPrompt,
  onTriggerInstall,
  isTelegram,
}: AboutPageProps) {
  const [copied, setCopied] = useState(false);
  const [installNote, setInstallNote] = useState<string | null>(null);

  const currentUrl =
    typeof window !== 'undefined' ? window.location.href : 'https://breakpoint.local';

  const handleCopyUrl = async () => {
    playTone('click');
    hapticFeedback('light');
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleInstallClick = async () => {
    playTone('click');
    hapticFeedback('medium');
    if (installPrompt) {
      const accepted = await onTriggerInstall();
      setInstallNote(
        accepted
          ? 'Приложение добавляется на экран устройства.'
          : 'Установка отложена. Кнопка остаётся доступной.'
      );
      return;
    }
    setInstallNote(
      'На iPhone откройте сайт в Safari и нажмите «Поделиться → На экран Домой». На Android используйте меню браузера → «Установить приложение».'
    );
  };

  return (
    <div style={{ display: 'grid', gap: '18px' }}>
      <div className="paper-sheet" style={{ padding: '22px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '10px',
          }}
        >
          <span className="marker-sticker">ПАСПОРТ ПРОЕКТА ИУ5</span>
          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--ink-muted)' }}>
            Программа ТОП ИТ ПРО, 1 курс, категория B (Потренировать)
          </span>
        </div>

        <h1
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(1.4rem, 3.2vw, 2rem)',
            margin: '8px 0 12px',
          }}
        >
          О прототипе «БРЕЙКПОИНТ»
        </h1>

        <div
          style={{
            padding: '14px 16px',
            background: 'var(--bg-cobalt)',
            color: 'var(--paper)',
            border: '2.5px solid var(--border-dark)',
            borderRadius: '6px',
            boxShadow: 'var(--shadow-hard-sm)',
            marginBottom: '18px',
          }}
        >
          <div
            style={{
              fontSize: '0.74rem',
              fontWeight: 800,
              color: 'var(--yellow)',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              marginBottom: '6px',
            }}
          >
            Формула идеи (одним предложением)
          </div>
          <p style={{ margin: 0, fontSize: '1rem', lineHeight: 1.5 }}>
            «Для <strong>первокурсников ИУ5 МГТУ им. Баумана</strong> в ситуации{' '}
            <strong>подготовки к РК и разбора типовых ошибок по матану и физике</strong>{' '}
            мы предлагаем{' '}
            <strong>
              интерактивный дебаггер решений «БРЕЙКПОИНТ» с визуализацией разломов на
              осциллографе
            </strong>
            , чтобы{' '}
            <strong>
              не зубрить формулы вслепую, а находить ошибку в шаге и сразу видеть, как
              она искажает реальность
            </strong>
            ».
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '14px',
          }}
        >
          <div
            style={{
              padding: '14px',
              background: 'var(--paper-alt)',
              border: '2px solid var(--border-dark)',
              borderRadius: '5px',
            }}
          >
            <h2 style={{ margin: '0 0 8px', fontSize: '1rem', fontWeight: 800 }}>
              Честные ограничения
            </h2>
            <ul
              style={{
                margin: 0,
                paddingLeft: '18px',
                fontSize: '0.88rem',
                color: 'var(--ink)',
                display: 'grid',
                gap: '6px',
              }}
            >
              <li>
                В прототипе собраны 8 конспектов теории, 8 разломов в дебаггере, 10 задач
                с пошаговым разбором и 4 пробных билета РК — он закрывает ключевые
                ловушки 1-го семестра, но не заменяет полный задачник и лекции.
              </li>
              <li>
                Физические симуляции используют идеализированные модели (без
                сопротивления воздуха и упругой деформации, если они вынесены за скобки
                задачи).
              </li>
              <li>
                Прогресс и рекорд спидрана сохраняются локально в браузере без
                серверной базы данных.
              </li>
            </ul>
          </div>

          <div
            style={{
              padding: '14px',
              background: 'var(--paper-alt)',
              border: '2px solid var(--border-dark)',
              borderRadius: '5px',
            }}
          >
            <h2 style={{ margin: '0 0 8px', fontSize: '1rem', fontWeight: 800 }}>
              Использование ИИ (прозрачность)
            </h2>
            <ul
              style={{
                margin: 0,
                paddingLeft: '18px',
                fontSize: '0.88rem',
                color: 'var(--ink)',
                display: 'grid',
                gap: '6px',
              }}
            >
              <li>
                ИИ-ассистент применялся для черновой генерации React-компонентов,
                отрисовки Canvas-графиков и верстки интерфейса.
              </li>
              <li>
                Все математические формулы, пределы, интегралы, уравнения динамики и
                тексты подсказок перепроверены вручную по конспектам 1 курса.
              </li>
              <li>
                Для предварительного стресс-теста интерфейса и крайних значений слайдеров
                использовались 4 ИИ-персоны разного уровня подготовки; перед отправкой
                жюри прототип проходит живую проверку на 3–5 одногруппниках.
              </li>
              <li>
                Команда полностью понимает математику и физику каждого из 8 кейсов и
                готова объяснить их у доски без подсказок.
              </li>
            </ul>
          </div>
        </div>

        <div
          style={{
            marginTop: '14px',
            padding: '14px',
            background: '#ffffff',
            border: '2px solid var(--border-dark)',
            borderRadius: '5px',
          }}
        >
          <h2 style={{ margin: '0 0 6px', fontSize: '1rem', fontWeight: 800 }}>
            Проверка на студентах и доработки (уровень 3)
          </h2>
          <p style={{ margin: '0 0 8px', fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
            После первых прогонов без инструктажа (390px мобильный и проектор 1440px)
            в прототип уже внесены правки: развёрнуты длинные формулы условия в две строки,
            починена лента переключения кейсов на узком экране, синхронизированы сенсоры
            в правиле Лопиталя и убран ложный статус прохождения петли при h &lt; 2.5R.
          </p>
          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--mint-ink)' }}>
            Живой прогон на 3–5 первокурсниках ИУ5 и фиксация цитат — шаг перед финальной отправкой материалов.
          </div>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
          gap: '18px',
          alignItems: 'start',
        }}
      >
        <div className="paper-sheet" style={{ padding: '20px' }}>
          <h2 style={{ margin: '0 0 10px', fontSize: '1.05rem', fontWeight: 800 }}>
            Режим защиты и установка
          </h2>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              padding: '12px',
              background: projectorMode ? '#dff9ee' : 'var(--paper-alt)',
              border: '2px solid var(--border-dark)',
              borderRadius: '5px',
              marginBottom: '12px',
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontWeight: 800,
                  fontSize: '0.94rem',
                }}
              >
                <Monitor size={17} aria-hidden="true" />
                <span>Режим проектора (ауд. 637к)</span>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                Увеличивает базовый масштаб текста на 18% для задних рядов.
              </div>
            </div>

            <button
              type="button"
              className={
                projectorMode ? 'eng-btn eng-btn--mint' : 'eng-btn eng-btn--yellow'
              }
              style={{ padding: '8px 14px', fontSize: '0.84rem', whiteSpace: 'nowrap' }}
              aria-pressed={projectorMode}
              onClick={() => {
                playTone('click');
                hapticFeedback('light');
                onToggleProjector();
              }}
            >
              {projectorMode ? 'Включён' : 'Включить'}
            </button>
          </div>

          <button
            type="button"
            className="eng-btn eng-btn--primary"
            style={{ width: '100%', padding: '11px 16px', fontSize: '0.92rem' }}
            onClick={() => {
              void handleInstallClick();
            }}
          >
            <Download size={17} aria-hidden="true" />
            <span>
              {installPrompt
                ? 'Установить как приложение (PWA)'
                : 'Как установить на смартфон (PWA)'}
            </span>
          </button>

          {installNote && (
            <div
              role="status"
              style={{
                marginTop: '10px',
                padding: '10px 12px',
                background: '#fff8d6',
                border: '2px solid var(--border-dark)',
                borderRadius: '5px',
                fontSize: '0.84rem',
              }}
            >
              {installNote}
            </div>
          )}

          <div
            style={{
              marginTop: '16px',
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '8px',
            }}
          >
            {PLATFORM_BADGES.map((badge) => {
              const Icon = badge.icon;
              return (
                <div
                  key={badge.label}
                  style={{
                    padding: '9px 10px',
                    background: '#ffffff',
                    border: '2px solid var(--border-dark)',
                    borderRadius: '5px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontWeight: 800,
                      fontSize: '0.8rem',
                    }}
                  >
                    <Icon size={14} aria-hidden="true" />
                    <span>{badge.label}</span>
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                    {badge.detail}
                  </div>
                </div>
              );
            })}
          </div>

          <div
            style={{
              marginTop: '10px',
              fontSize: '0.78rem',
              fontWeight: 700,
              color: 'var(--ink-muted)',
            }}
          >
            Среда запуска:{' '}
            {isTelegram ? 'Telegram Mini App (активен)' : 'Автономный Web / PWA'}
          </div>
        </div>

        <div
          className="paper-sheet"
          style={{
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: '12px',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
            QR-код для открытия с телефона
          </h2>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
            Наведите камеру на экран, чтобы открыть текущую страницу и потрогать кейсы
            на своём смартфоне.
          </p>

          <QRCodeSvg value={currentUrl} size={184} />

          <div
            style={{
              width: '100%',
              padding: '7px 10px',
              background: 'var(--paper-alt)',
              border: '1.5px solid #c7d5eb',
              borderRadius: '4px',
              fontSize: '0.74rem',
              color: 'var(--ink-muted)',
              wordBreak: 'break-all',
            }}
          >
            {currentUrl}
          </div>

          <button
            type="button"
            className="eng-btn eng-btn--paper"
            style={{ padding: '8px 14px', fontSize: '0.84rem' }}
            onClick={() => {
              void handleCopyUrl();
            }}
          >
            {copied ? (
              <>
                <Check size={15} aria-hidden="true" />
                <span>Ссылка скопирована</span>
              </>
            ) : (
              <>
                <Copy size={15} aria-hidden="true" />
                <span>Скопировать ссылку</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
