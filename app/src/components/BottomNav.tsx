import { BookOpen, ClipboardCheck, Crosshair, Home } from 'lucide-react';
import { playTone } from '../platform/sound';
import { hapticFeedback } from '../platform/telegram';
import type { NavSection } from './TopBar';

interface BottomNavProps {
  activeSection: NavSection;
  onNavigate: (hash: string) => void;
}

const BOTTOM_ITEMS: Array<{
  id: Exclude<NavSection, 'about'>;
  label: string;
  hash: string;
  icon: typeof Home;
}> = [
  { id: 'home', label: 'Главная', hash: '#/', icon: Home },
  { id: 'theory', label: 'Теория', hash: '#/theory', icon: BookOpen },
  { id: 'practice', label: 'Практика', hash: '#/practice', icon: Crosshair },
  { id: 'exams', label: 'Билеты РК', hash: '#/exams', icon: ClipboardCheck },
];

export function BottomNav({ activeSection, onNavigate }: BottomNavProps) {
  return (
    <nav className="bp-bottom-nav" aria-label="Нижняя навигация">
      {BOTTOM_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={isActive ? 'bp-bottom-btn bp-bottom-btn--active' : 'bp-bottom-btn'}
            onClick={() => {
              playTone('click');
              hapticFeedback('light');
              onNavigate(item.hash);
            }}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon size={20} aria-hidden="true" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
