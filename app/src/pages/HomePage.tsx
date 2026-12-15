import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Crosshair,
  Info,
  Zap,
} from 'lucide-react';
import { HeroPreviewStage } from '../components/HeroPreviewStage';
import { EXAM_TICKETS, THEORY_TOPICS } from '../data';
import type { SimMode } from '../data/types';
import { playTone } from '../platform/sound';
import { hapticFeedback } from '../platform/telegram';

interface HomePageProps {
  studiedTheoryCount: number;
  solvedPracticeCount: number;
  totalPracticeCount: number;
  completedExamsCount: number;
  heroFallbackCaseId?: string;
  onNavigate: (hash: string) => void;
}

export function HomePage({
  studiedTheoryCount,
  solvedPracticeCount,
  totalPracticeCount,
  completedExamsCount,
  heroFallbackCaseId = 'math-equiv-sum',
  onNavigate,
}: HomePageProps) {
  const [heroMode, setHeroMode] = useState<SimMode>('compare');

  const isReality = heroMode === 'reality';
  const totalTheoryCount = THEORY_TOPICS.length;
  const totalExamsCount = EXAM_TICKETS.length;

  const go = (hash: string, feedback: 'light' | 'medium' = 'light') => {
    playTone('click');
    hapticFeedback(feedback);
    onNavigate(hash);
  };

  const handleDotToggle = () => {
    const nextMode: SimMode = isReality ? 'compare' : 'reality';
    playTone(nextMode === 'reality' ? 'patch' : 'bug');
    hapticFeedback('medium');
    setHeroMode(nextMode);
  };

  return (
    <div>
      <section className="hero-grid" aria-label="Первый экран БРЕЙКПОИНТ">
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <span className="marker-sticker">ОШИБКА НА ШАГЕ 2</span>

            <svg
              className="bp-stamp"
              viewBox="0 0 120 120"
              aria-label="МГТУ ИУ5 • НЕ ЗУБРИ • ПОЙМИ"
            >
              <defs>
                <path
                  id="bp-stamp-ring"
                  d="M 60, 60 m -42, 0 a 42,42 0 1,1 84,0 a 42,42 0 1,1 -84,0"
                />
              </defs>
              <circle
                cx="60"
                cy="60"
                r="54"
                fill="none"
                stroke="rgba(242, 246, 252, 0.35)"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
              <circle
                cx="60"
                cy="60"
                r="26"
                fill="none"
                stroke="rgba(242, 246, 252, 0.35)"
                strokeWidth="1.5"
              />
              <line
                x1="60"
                y1="26"
                x2="60"
                y2="94"
                stroke="rgba(242, 246, 252, 0.3)"
                strokeWidth="1"
              />
              <line
                x1="26"
                y1="60"
                x2="94"
                y2="60"
                stroke="rgba(242, 246, 252, 0.3)"
                strokeWidth="1"
              />
              <circle cx="60" cy="60" r="6" fill="rgba(240, 68, 56, 0.85)" />
              <text
                fill="rgba(242, 246, 252, 0.88)"
                fontSize="9.6"
                fontWeight="800"
                letterSpacing="2.2"
              >
                <textPath href="#bp-stamp-ring" startOffset="0%">
                  МГТУ ИУ5 • НЕ ЗУБРИ • ПОЙМИ •
                </textPath>
              </text>
            </svg>
          </div>

          <h1 className="hero-wordmark">
            БРЕЙКП
            <button
              type="button"
              className={
                isReality
                  ? 'hero-wordmark-dot hero-wordmark-dot--mint'
                  : 'hero-wordmark-dot'
              }
              onClick={handleDotToggle}
              aria-label={
                isReality
                  ? 'О (показан верный график, нажмите чтобы вернуть сравнение с ошибкой)'
                  : 'О (показано сравнение с ошибкой, нажмите чтобы оставить верный график)'
              }
              title="Нажми, чтобы переключить сравнение и верный график"
            >
              <span className="sr-only">О</span>
            </button>
            ИНТ
          </h1>

          <p
            style={{
              margin: '0 0 12px',
              fontSize: '0.82rem',
              fontWeight: 700,
              color: isReality ? 'var(--mint)' : 'var(--yellow)',
            }}
          >
            {isReality
              ? 'Точка зелёная: осталась только проверенная модель. Нажми на ●, чтобы сравнить с ошибкой.'
              : 'Нажми на красный ● в заголовке, чтобы убрать ошибку и оставить верный график.'}
          </p>

          <p className="hero-lead">
            Тренажёр подготовки к РК по матану и физике.{' '}
            <strong>Короткие конспекты, живой дебаггер ловушек</strong> и пробные билеты
            на время с разбором каждого шага.
          </p>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="eng-btn eng-btn--yellow"
              onClick={() => go('#/theory', 'light')}
            >
              <BookOpen size={18} aria-hidden="true" />
              <span>Начать с теории</span>
            </button>

            <button
              type="button"
              className="eng-btn eng-btn--primary"
              onClick={() => go(`#/debug/${heroFallbackCaseId}`, 'medium')}
            >
              <Crosshair size={18} aria-hidden="true" />
              <span>Найти ошибку в решении</span>
            </button>
          </div>
        </div>

        <HeroPreviewStage
          mode={heroMode}
          onModeChange={setHeroMode}
          onOpenCase={(caseId) => onNavigate(`#/debug/${caseId}`)}
        />
      </section>

      <section className="study-doors" aria-label="Разделы подготовки">
        <button
          type="button"
          className="gate-card"
          onClick={() => go('#/theory')}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              gap: '8px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                fontFamily: 'var(--font-display)',
                fontSize: '1rem',
              }}
            >
              <BookOpen size={18} aria-hidden="true" />
              <span>Теория</span>
            </span>
            <ArrowRight size={17} aria-hidden="true" />
          </div>
          <div style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
            8 конспектов к РК: формулы, эквивалентности и главные ловушки
          </div>
          <div
            style={{
              fontSize: '0.8rem',
              fontWeight: 800,
              color: 'var(--mint-ink)',
            }}
          >
            Изучено {studiedTheoryCount} из {totalTheoryCount}
          </div>
        </button>

        <button
          type="button"
          className="gate-card gate-card--dark"
          onClick={() => go('#/practice')}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              gap: '8px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                fontFamily: 'var(--font-display)',
                fontSize: '1rem',
                color: 'var(--yellow)',
              }}
            >
              <Crosshair size={18} aria-hidden="true" />
              <span>Практика</span>
            </span>
            <ArrowRight size={17} aria-hidden="true" />
          </div>
          <div style={{ fontSize: '0.88rem', color: 'var(--text-light-muted)' }}>
            8 разборов ошибок с графиками, 10 задач с подсказками и блиц-свайп 60с
          </div>
          <div
            style={{
              fontSize: '0.8rem',
              fontWeight: 800,
              color: 'var(--mint)',
            }}
          >
            Решено {solvedPracticeCount} из {totalPracticeCount}
          </div>
        </button>

        <button
          type="button"
          className="gate-card"
          style={{ background: 'var(--paper-alt)' }}
          onClick={() => go('#/exams')}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              gap: '8px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                fontFamily: 'var(--font-display)',
                fontSize: '1rem',
              }}
            >
              <ClipboardCheck size={18} aria-hidden="true" />
              <span>Билеты РК</span>
            </span>
            <ArrowRight size={17} aria-hidden="true" />
          </div>
          <div style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
            4 пробных билета на время с оценкой 0–100 и разбором ошибок
          </div>
          <div
            style={{
              fontSize: '0.8rem',
              fontWeight: 800,
              color: 'var(--mint-ink)',
            }}
          >
            Пройдено {completedExamsCount} из {totalExamsCount}
          </div>
        </button>
      </section>

      <div
        aria-label="Быстрый переход по предметам"
        style={{
          marginTop: '16px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <span
          style={{
            fontSize: '0.78rem',
            fontWeight: 800,
            color: 'var(--text-light-muted)',
            marginRight: '4px',
          }}
        >
          Быстрый переход:
        </span>

        <button
          type="button"
          className="bp-icon-btn"
          style={{ borderColor: 'var(--yellow)' }}
          onClick={() => go('#/practice?tab=blitz', 'medium')}
        >
          <Zap size={14} style={{ color: 'var(--yellow)' }} aria-hidden="true" />
          <span>Блиц-свайп 60с</span>
        </button>

        <button
          type="button"
          className="bp-icon-btn"
          onClick={() => go('#/practice?subject=math')}
        >
          <span>Матан</span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="bp-icon-btn"
          onClick={() => go('#/practice?subject=physics')}
        >
          <span>Физика</span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="bp-icon-btn"
          onClick={() => go('#/about')}
        >
          <Info size={14} aria-hidden="true" />
          <span>О проекте и QR</span>
        </button>
      </div>
    </div>
  );
}
