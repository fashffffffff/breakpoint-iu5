import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Flame } from 'lucide-react';
import { ALL_CASES, MATH_CASES, PHYSICS_CASES } from '../data';
import type { Subject } from '../data/types';
import { playTone } from '../platform/sound';
import { hapticFeedback } from '../platform/telegram';

type FilterTab = 'all' | Subject;

interface CasesPageProps {
  solvedIds: string[];
  initialFilter?: FilterTab;
  onOpenCase: (caseId: string) => void;
}

export function CasesPage({
  solvedIds,
  initialFilter = 'all',
  onOpenCase,
}: CasesPageProps) {
  const [filter, setFilter] = useState<FilterTab>(initialFilter);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const filteredCases =
    filter === 'all'
      ? ALL_CASES
      : ALL_CASES.filter((c) => c.subject === filter);

  const solvedTotal = ALL_CASES.filter((c) => solvedIds.includes(c.id)).length;
  const progressPct =
    ALL_CASES.length > 0 ? Math.round((solvedTotal / ALL_CASES.length) * 100) : 0;

  const filterTabs: Array<{ id: FilterTab; label: string }> = [
    { id: 'all', label: `Все (${ALL_CASES.length})` },
    { id: 'math', label: `Матан (${MATH_CASES.length})` },
    { id: 'physics', label: `Физика (${PHYSICS_CASES.length})` },
  ];

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap',
          marginBottom: '18px',
        }}
      >
        <div>
          <span className="marker-sticker">КАТАЛОГ РАЗЛОМОВ</span>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.5rem, 3.2vw, 2.2rem)',
              margin: '12px 0 6px',
            }}
          >
            Типовые ловушки РК
          </h1>
          <p style={{ margin: 0, color: 'var(--text-light-muted)', maxWidth: '620px' }}>
            Выбери задачу, в которой формула на бумаге расходится с реальностью, и поставь
            брейкпоинт на ошибочный переход.
          </p>
        </div>

        <div
          style={{
            minWidth: '240px',
            background: 'rgba(9, 23, 46, 0.85)',
            border: '2px solid var(--border-dark)',
            borderRadius: '6px',
            padding: '12px 14px',
            boxShadow: 'var(--shadow-hard-sm)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '0.84rem',
              fontWeight: 800,
              marginBottom: '6px',
            }}
          >
            <span>Прогресс отладки</span>
            <span style={{ color: 'var(--mint)' }}>
              {solvedTotal}/{ALL_CASES.length} ({progressPct}%)
            </span>
          </div>
          <div
            style={{
              height: '10px',
              background: 'var(--bg-cobalt-elevated)',
              border: '1.5px solid var(--border-dark)',
              borderRadius: '3px',
              overflow: 'hidden',
            }}
            role="progressbar"
            aria-valuenow={solvedTotal}
            aria-valuemin={0}
            aria-valuemax={ALL_CASES.length}
          >
            <div
              style={{
                width: `${progressPct}%`,
                height: '100%',
                background: 'var(--mint)',
                transition: 'width 0.25s ease',
              }}
            />
          </div>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Фильтр по дисциплине"
        style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '18px' }}
      >
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={active ? 'bp-tab bp-tab--active' : 'bp-tab'}
              onClick={() => {
                playTone('click');
                hapticFeedback('light');
                setFilter(tab.id);
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="cases-grid">
        {filteredCases.map((item) => {
          const isSolved = solvedIds.includes(item.id);
          const isMath = item.subject === 'math';
          const diffDots = [1, 2, 3].map((lvl) => lvl <= item.difficulty);

          return (
            <button
              key={item.id}
              type="button"
              className="case-card"
              onClick={() => {
                playTone('click');
                hapticFeedback('light');
                onOpenCase(item.id);
              }}
            >
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    marginBottom: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '3px 8px',
                      borderRadius: '4px',
                      border: '1.5px solid var(--border-dark)',
                      background: isMath ? 'var(--bg-cobalt)' : 'var(--yellow)',
                      color: isMath ? 'var(--paper)' : 'var(--ink)',
                    }}
                  >
                    {isMath ? 'МАТАН' : 'ФИЗИКА'}
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        color: 'var(--ink-muted)',
                      }}
                      title={`Сложность ${item.difficulty} из 3`}
                    >
                      <Flame size={13} aria-hidden="true" />
                      {diffDots.map((filled, idx) => (
                        <span
                          key={idx}
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            background: filled ? 'var(--red)' : '#cbd6e8',
                            display: 'inline-block',
                          }}
                        />
                      ))}
                    </span>

                    {isSolved && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: '4px',
                          background: '#dff9ee',
                          color: 'var(--mint-ink)',
                          border: '1.5px solid var(--mint-ink)',
                        }}
                      >
                        <CheckCircle2 size={12} aria-hidden="true" />
                        ПОЧИНЕНО
                      </span>
                    )}
                  </div>
                </div>

                <h2
                  style={{
                    margin: '0 0 6px',
                    fontSize: '1.08rem',
                    fontWeight: 800,
                    lineHeight: 1.25,
                  }}
                >
                  {item.title}
                </h2>

                <div
                  style={{
                    display: 'inline-block',
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    color: '#9a3412',
                    background: '#ffedd5',
                    border: '1px solid #fdba74',
                    borderRadius: '4px',
                    padding: '2px 7px',
                    marginBottom: '8px',
                  }}
                >
                  Ловушка: {item.trapLabel}
                </div>

                <p
                  style={{
                    margin: 0,
                    fontSize: '0.86rem',
                    color: 'var(--ink-muted)',
                    lineHeight: 1.4,
                  }}
                >
                  {item.bugSummary}
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: '10px',
                  borderTop: '1.5px solid #d7e2f2',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  color: 'var(--ink)',
                  width: '100%',
                }}
              >
                <span>{item.shortTag}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Разобрать
                  <ArrowRight size={15} aria-hidden="true" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
