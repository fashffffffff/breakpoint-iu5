import { Info, Volume2, VolumeX } from 'lucide-react';
import { hapticFeedback } from '../platform/telegram';
import { playTone } from '../platform/sound';

export type NavSection = 'home' | 'theory' | 'practice' | 'exams' | 'about';

interface TopBarProps {
  activeSection: NavSection;
  allSolved?: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onNavigate: (hash: string) => void;
}

const NAV_TABS: Array<{ id: NavSection; label: string; hash: string }> = [
  { id: 'home', label: 'Главная', hash: '#/' },
  { id: 'theory', label: 'Теория', hash: '#/theory' },
  { id: 'practice', label: 'Практика', hash: '#/practice' },
  { id: 'exams', label: 'Билеты РК', hash: '#/exams' },
];

export function TopBar({
  activeSection,
  allSolved = false,
  soundEnabled,
  onToggleSound,
  onNavigate,
}: TopBarProps) {
  const handleNav = (hash: string) => {
    playTone('click');
    hapticFeedback('light');
    onNavigate(hash);
  };

  return (
    <header className="bp-topbar">
      <div className="bp-topbar-inner">
        <button
          type="button"
          className="bp-brand"
          style={{ background: 'none', border: 'none', padding: 0 }}
          onClick={() => handleNav('#/')}
          aria-label="БРЕЙКПОИНТ — на главную"
        >
          <span>БРЕЙКП</span>
          <span
            className={allSolved ? 'bp-dot bp-dot--mint' : 'bp-dot'}
            aria-hidden="true"
          />
          <span>ИНТ</span>
        </button>

        <nav className="bp-tabs" aria-label="Разделы">
          {NAV_TABS.map((tab) => {
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={isActive ? 'bp-tab bp-tab--active' : 'bp-tab'}
                onClick={() => handleNav(tab.hash)}
                aria-current={isActive ? 'page' : undefined}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <div className="bp-actions">
          <button
            type="button"
            className="bp-icon-btn"
            style={
              activeSection === 'about'
                ? { background: 'var(--yellow)', color: 'var(--ink)' }
                : undefined
            }
            onClick={() => handleNav('#/about')}
            aria-current={activeSection === 'about' ? 'page' : undefined}
            title="О проекте и QR-код"
          >
            <Info size={15} aria-hidden="true" />
            <span>О проекте</span>
          </button>

          <button
            type="button"
            className={soundEnabled ? 'bp-icon-btn bp-icon-btn--on' : 'bp-icon-btn'}
            onClick={() => {
              hapticFeedback('light');
              onToggleSound();
            }}
            aria-label={soundEnabled ? 'Выключить звук' : 'Включить звук'}
            aria-pressed={soundEnabled}
            title={soundEnabled ? 'Звук включён' : 'Звук выключен'}
          >
            {soundEnabled ? (
              <Volume2 size={16} aria-hidden="true" />
            ) : (
              <VolumeX size={16} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
