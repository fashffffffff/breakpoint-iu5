import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Crosshair,
  HelpCircle,
} from 'lucide-react';
import { MathTex } from '../components/MathTex';
import { TheoryInteractiveWidget } from '../components/TheoryInteractiveWidget';
import { getCaseById, getTheoryById, THEORY_TOPICS } from '../data';
import type { Subject, TheoryTopic } from '../data/types';
import { playTone } from '../platform/sound';
import { hapticFeedback } from '../platform/telegram';

type FilterTab = 'all' | Subject;

interface TheoryPageProps {
  topicId?: string;
  studiedIds: string[];
  onToggleStudied: (topicId: string) => void;
  onNavigate: (hash: string) => void;
}

function SubjectBadge({ subject }: { subject: Subject }) {
  const isMath = subject === 'math';
  return (
    <span
      style={{
        fontSize: '0.72rem',
        fontWeight: 800,
        padding: '3px 8px',
        borderRadius: '4px',
        border: '1.5px solid var(--border-dark)',
        background: isMath ? 'var(--bg-cobalt)' : 'var(--yellow)',
        color: isMath ? 'var(--paper)' : 'var(--ink)',
        whiteSpace: 'nowrap',
      }}
    >
      {isMath ? 'МАТАН' : 'ФИЗИКА'}
    </span>
  );
}

function TheoryReader({
  topic,
  isStudied,
  onToggleStudied,
  onNavigate,
}: {
  topic: TheoryTopic;
  isStudied: boolean;
  onToggleStudied: (topicId: string) => void;
  onNavigate: (hash: string) => void;
}) {
  const [selectedCheckIdx, setSelectedCheckIdx] = useState<number | null>(null);

  useEffect(() => {
    setSelectedCheckIdx(null);
  }, [topic.id]);

  const hasWarnings = topic.cheatRows.some((row) => Boolean(row.warning));

  const handleToggleStudied = () => {
    playTone(isStudied ? 'click' : 'patch');
    hapticFeedback(isStudied ? 'light' : 'success');
    onToggleStudied(topic.id);
  };

  const handleSelectCheck = (idx: number) => {
    setSelectedCheckIdx(idx);
    const isCorrect = idx === topic.quickCheck.correctIndex;
    playTone(isCorrect ? 'patch' : 'error');
    hapticFeedback(isCorrect ? 'success' : 'error');
  };

  return (
    <div style={{ maxWidth: '920px', margin: '0 auto', minWidth: 0 }}>
      <div style={{ marginBottom: '14px' }}>
        <button
          type="button"
          className="eng-btn eng-btn--paper"
          style={{ padding: '9px 15px', fontSize: '0.88rem' }}
          onClick={() => {
            playTone('click');
            hapticFeedback('light');
            onNavigate('#/theory');
          }}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Все темы</span>
        </button>
      </div>

      <article className="paper-sheet" style={{ padding: '20px', minWidth: 0 }}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            paddingBottom: '16px',
            borderBottom: '2px solid var(--border-dark)',
          }}
        >
          <div style={{ minWidth: 0, flex: '1 1 300px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap',
                marginBottom: '10px',
              }}
            >
              <SubjectBadge subject={topic.subject} />
              <span
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  padding: '3px 8px',
                  borderRadius: '4px',
                  background: 'var(--paper-alt)',
                  border: '1.5px solid var(--border-dark)',
                  color: 'var(--ink)',
                }}
              >
                {topic.rkTag}
              </span>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: 'var(--ink-muted)',
                }}
              >
                <Clock size={14} aria-hidden="true" />
                {topic.readMinutes} мин
              </span>
            </div>

            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.25rem, 3vw, 1.85rem)',
                lineHeight: 1.15,
                margin: '0 0 8px',
              }}
            >
              {topic.title}
            </h1>

            <p
              style={{
                margin: 0,
                fontSize: '0.96rem',
                color: 'var(--ink-muted)',
                lineHeight: 1.45,
              }}
            >
              {topic.summary}
            </p>
          </div>

          <button
            type="button"
            className={isStudied ? 'eng-btn eng-btn--mint' : 'eng-btn eng-btn--yellow'}
            style={{ padding: '10px 16px', fontSize: '0.88rem', flexShrink: 0 }}
            onClick={handleToggleStudied}
          >
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>{isStudied ? 'Тема изучена' : 'Отметить изученной'}</span>
          </button>
        </div>

        {/* Formula Cards */}
        <section style={{ marginTop: '20px', minWidth: 0 }} aria-label="Ключевые формулы">
          <h2
            style={{
              margin: '0 0 12px',
              fontSize: '1.05rem',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <BookOpen size={18} aria-hidden="true" />
            <span>Опорные формулы</span>
          </h2>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))',
              gap: '12px',
              minWidth: 0,
            }}
          >
            {topic.formulas.map((formula, idx) => (
              <div
                key={`${topic.id}-f-${idx}`}
                style={{
                  background: '#ffffff',
                  border: '2px solid var(--border-dark)',
                  borderRadius: '6px',
                  padding: '13px 14px',
                  boxShadow: 'var(--shadow-hard-sm)',
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    color: 'var(--bg-cobalt)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.03em',
                    marginBottom: '6px',
                  }}
                >
                  {formula.label}
                </div>
                <div
                  style={{
                    background: 'var(--paper-alt)',
                    border: '1.5px solid #c7d5eb',
                    borderRadius: '4px',
                    padding: '6px 10px',
                    marginBottom: '8px',
                    minWidth: 0,
                  }}
                >
                  <MathTex tex={formula.tex} display />
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: '0.86rem',
                    color: 'var(--ink-muted)',
                    lineHeight: 1.42,
                  }}
                >
                  {formula.note}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Interactive 3B1B Theory Widget */}
        <TheoryInteractiveWidget topicId={topic.id} />

        {/* Cheat Table */}
        <section style={{ marginTop: '22px', minWidth: 0 }} aria-label="Шпаргалка к РК">
          <h2 style={{ margin: '0 0 10px', fontSize: '1.05rem', fontWeight: 800 }}>
            {topic.cheatTableTitle}
          </h2>

          <div
            style={{
              overflowX: 'auto',
              maxWidth: '100%',
              border: '2px solid var(--border-dark)',
              borderRadius: '6px',
              background: '#ffffff',
            }}
          >
            <table
              className="cheat-table"
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '0.82rem',
                textAlign: 'left',
                tableLayout: 'fixed',
              }}
            >
              <thead>
                <tr
                  style={{
                    background: 'var(--bg-cobalt)',
                    color: 'var(--paper)',
                  }}
                >
                  <th
                    style={{
                      padding: '8px 9px',
                      borderBottom: '2px solid var(--border-dark)',
                      fontWeight: 800,
                      width: hasWarnings ? '30%' : '45%',
                    }}
                  >
                    Ситуация
                  </th>
                  <th
                    style={{
                      padding: '8px 9px',
                      borderBottom: '2px solid var(--border-dark)',
                      borderLeft: '1.5px solid var(--border-blueprint)',
                      fontWeight: 800,
                      width: hasWarnings ? '36%' : '55%',
                    }}
                  >
                    Правило
                  </th>
                  {hasWarnings && (
                    <th
                      style={{
                        padding: '8px 9px',
                        borderBottom: '2px solid var(--border-dark)',
                        borderLeft: '1.5px solid var(--border-blueprint)',
                        fontWeight: 800,
                        width: '34%',
                      }}
                    >
                      Подвох
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {topic.cheatRows.map((row, idx) => (
                  <tr
                    key={`${topic.id}-row-${idx}`}
                    style={{
                      background: idx % 2 === 0 ? '#ffffff' : 'var(--paper)',
                    }}
                  >
                    <td
                      style={{
                        padding: '8px 9px',
                        borderTop: idx === 0 ? 'none' : '1px solid #d7e2f2',
                        fontWeight: 700,
                        verticalAlign: 'top',
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {row.left}
                    </td>
                    <td
                      style={{
                        padding: '8px 9px',
                        borderTop: idx === 0 ? 'none' : '1px solid #d7e2f2',
                        borderLeft: '1px solid #d7e2f2',
                        verticalAlign: 'top',
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {row.right}
                    </td>
                    {hasWarnings && (
                      <td
                        style={{
                          padding: '8px 9px',
                          borderTop: idx === 0 ? 'none' : '1px solid #d7e2f2',
                          borderLeft: '1px solid #d7e2f2',
                          color: row.warning ? '#9a3412' : 'var(--ink-muted)',
                          fontWeight: row.warning ? 700 : 500,
                          verticalAlign: 'top',
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {row.warning ?? 'Нет'}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* RK Trap Callout */}
        <section
          style={{
            marginTop: '20px',
            padding: '14px 16px',
            background: '#fff3e6',
            border: '2px solid var(--red)',
            borderRadius: '6px',
            boxShadow: '3px 3px 0 var(--red)',
          }}
          aria-label="На чём ловят на РК"
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontWeight: 800,
              fontSize: '0.95rem',
              color: '#b42318',
              marginBottom: '6px',
            }}
          >
            <AlertTriangle size={18} aria-hidden="true" />
            <span>На чём ловят на РК</span>
          </div>
          <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ink)', lineHeight: 1.48 }}>
            {topic.rkTrapWarning}
          </p>
        </section>

        {/* Quick 1-Question Self Check */}
        <section
          style={{
            marginTop: '22px',
            padding: '16px',
            background: 'var(--paper-alt)',
            border: '2px solid var(--border-dark)',
            borderRadius: '6px',
          }}
          aria-label="Быстрая самопроверка"
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.88rem',
              fontWeight: 800,
              color: 'var(--bg-cobalt)',
              marginBottom: '8px',
            }}
          >
            <HelpCircle size={17} aria-hidden="true" />
            <span>Самопроверка на 20 секунд</span>
          </div>

          <p
            style={{
              margin: '0 0 12px',
              fontWeight: 700,
              fontSize: '0.96rem',
              lineHeight: 1.42,
            }}
          >
            {topic.quickCheck.question}
          </p>

          <div style={{ display: 'grid', gap: '8px' }}>
            {topic.quickCheck.options.map((opt, idx) => {
              const isSelected = selectedCheckIdx === idx;
              const isCorrect = idx === topic.quickCheck.correctIndex;
              const hasAnswered = selectedCheckIdx !== null;

              let borderColor = 'var(--border-dark)';
              let bgColor = '#ffffff';
              if (hasAnswered) {
                if (isCorrect) {
                  borderColor = 'var(--mint-ink)';
                  bgColor = '#e9fcf3';
                } else if (isSelected) {
                  borderColor = 'var(--red)';
                  bgColor = '#fff1f0';
                }
              }

              return (
                <button
                  key={`${topic.id}-qc-${idx}`}
                  type="button"
                  onClick={() => handleSelectCheck(idx)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: '5px',
                    border: `2px solid ${borderColor}`,
                    background: bgColor,
                    color: 'var(--ink)',
                    fontSize: '0.9rem',
                    fontWeight: isSelected || (hasAnswered && isCorrect) ? 800 : 600,
                    cursor: 'pointer',
                    boxShadow: isSelected ? 'var(--shadow-hard-sm)' : 'none',
                  }}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {selectedCheckIdx !== null && (
            <div
              style={{
                marginTop: '12px',
                padding: '11px 13px',
                borderRadius: '5px',
                border: `2px solid ${
                  selectedCheckIdx === topic.quickCheck.correctIndex
                    ? 'var(--mint-ink)'
                    : 'var(--red)'
                }`,
                background:
                  selectedCheckIdx === topic.quickCheck.correctIndex ? '#dff9ee' : '#fff1f0',
                fontSize: '0.88rem',
                lineHeight: 1.45,
              }}
            >
              <strong style={{ display: 'block', marginBottom: '4px' }}>
                {selectedCheckIdx === topic.quickCheck.correctIndex
                  ? 'Верно!'
                  : 'Есть промах. Разбор:'}
              </strong>
              <span>{topic.quickCheck.explanation}</span>
            </div>
          )}
        </section>

        {/* Bottom CTAs */}
        <div
          style={{
            marginTop: '22px',
            paddingTop: '16px',
            borderTop: '2px solid #c7d5eb',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          {topic.linkedDebugCaseIds.map((caseId) => {
            const linkedCase = getCaseById(caseId);
            return (
              <button
                key={caseId}
                type="button"
                className="eng-btn eng-btn--primary"
                style={{ padding: '11px 16px', fontSize: '0.9rem' }}
                onClick={() => {
                  playTone('click');
                  hapticFeedback('medium');
                  onNavigate(`#/debug/${caseId}`);
                }}
              >
                <Crosshair size={16} aria-hidden="true" />
                <span>
                  {linkedCase
                    ? `Потрогать в дебаггере: ${linkedCase.shortTag}`
                    : 'Потрогать в дебаггере'}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            className="eng-btn eng-btn--yellow"
            style={{ padding: '11px 16px', fontSize: '0.9rem' }}
            onClick={() => {
              playTone('click');
              hapticFeedback('light');
              const firstProb = topic.linkedProblemIds[0];
              onNavigate(
                `#/practice?tab=problems&subject=${topic.subject}${
                  firstProb ? `&problem=${encodeURIComponent(firstProb)}` : ''
                }`
              );
            }}
          >
            <span>К задачам по теме</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </article>
    </div>
  );
}

export function TheoryPage({
  topicId,
  studiedIds,
  onToggleStudied,
  onNavigate,
}: TheoryPageProps) {
  const [filter, setFilter] = useState<FilterTab>('all');

  const activeTopic = topicId ? getTheoryById(topicId) : undefined;

  if (activeTopic) {
    return (
      <TheoryReader
        topic={activeTopic}
        isStudied={studiedIds.includes(activeTopic.id)}
        onToggleStudied={onToggleStudied}
        onNavigate={onNavigate}
      />
    );
  }

  const mathCount = THEORY_TOPICS.filter((t) => t.subject === 'math').length;
  const physicsCount = THEORY_TOPICS.filter((t) => t.subject === 'physics').length;

  const filteredTopics =
    filter === 'all'
      ? THEORY_TOPICS
      : THEORY_TOPICS.filter((t) => t.subject === filter);

  const studiedTotal = THEORY_TOPICS.filter((t) => studiedIds.includes(t.id)).length;
  const progressPct =
    THEORY_TOPICS.length > 0
      ? Math.round((studiedTotal / THEORY_TOPICS.length) * 100)
      : 0;

  const filterTabs: Array<{ id: FilterTab; label: string }> = [
    { id: 'all', label: `Все (${THEORY_TOPICS.length})` },
    { id: 'math', label: `Матан (${mathCount})` },
    { id: 'physics', label: `Физика (${physicsCount})` },
  ];

  return (
    <div style={{ minWidth: 0 }}>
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
        <div style={{ minWidth: 0 }}>
          <span className="marker-sticker">КОНСПЕКТЫ К РК</span>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.45rem, 3.2vw, 2.2rem)',
              margin: '12px 0 6px',
            }}
          >
            Теория 1 курса ИУ5
          </h1>
          <p style={{ margin: 0, color: 'var(--text-light-muted)', maxWidth: '620px' }}>
            Короткие конспекты по темам, где чаще всего теряют баллы: формулы, таблицы
            и разбор ловушек перед рубежным контролем.
          </p>
        </div>

        <div
          style={{
            minWidth: 'min(100%, 240px)',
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
              gap: '10px',
              fontSize: '0.84rem',
              fontWeight: 800,
              marginBottom: '6px',
            }}
          >
            <span>Изучено {studiedTotal} из {THEORY_TOPICS.length}</span>
            <span style={{ color: 'var(--mint)' }}>{progressPct}%</span>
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
            aria-valuenow={studiedTotal}
            aria-valuemin={0}
            aria-valuemax={THEORY_TOPICS.length}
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

      {topicId && !activeTopic && (
        <div
          style={{
            marginBottom: '16px',
            padding: '11px 14px',
            background: 'rgba(240, 68, 56, 0.16)',
            border: '2px solid var(--red)',
            borderRadius: '6px',
            fontSize: '0.9rem',
            fontWeight: 700,
          }}
        >
          Тема не найдена. Выбери подходящий конспект из списка ниже.
        </div>
      )}

      <div
        role="tablist"
        aria-label="Фильтр тем по предмету"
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

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 285px), 1fr))',
          gap: '16px',
          minWidth: 0,
        }}
      >
        {filteredTopics.map((topic) => {
          const isStudied = studiedIds.includes(topic.id);

          return (
            <button
              key={topic.id}
              type="button"
              className="case-card"
              style={{ minWidth: 0 }}
              onClick={() => {
                playTone('click');
                hapticFeedback('light');
                onNavigate(`#/theory/${topic.id}`);
              }}
            >
              <div style={{ width: '100%', minWidth: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    flexWrap: 'wrap',
                    marginBottom: '10px',
                  }}
                >
                  <SubjectBadge subject={topic.subject} />

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        color: 'var(--ink-muted)',
                      }}
                    >
                      <Clock size={13} aria-hidden="true" />
                      {topic.readMinutes} мин
                    </span>

                    {isStudied && (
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
                        Изучено
                      </span>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: 'inline-block',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    color: 'var(--bg-cobalt)',
                    background: 'var(--paper-alt)',
                    border: '1px solid #b5c7e3',
                    borderRadius: '4px',
                    padding: '2px 7px',
                    marginBottom: '8px',
                  }}
                >
                  {topic.rkTag}
                </div>

                <h2
                  style={{
                    margin: '0 0 6px',
                    fontSize: '1.08rem',
                    fontWeight: 800,
                    lineHeight: 1.25,
                  }}
                >
                  {topic.title}
                </h2>

                <p
                  style={{
                    margin: 0,
                    fontSize: '0.86rem',
                    color: 'var(--ink-muted)',
                    lineHeight: 1.42,
                  }}
                >
                  {topic.summary}
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: '10px',
                  borderTop: '1.5px solid #d7e2f2',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  color: 'var(--ink)',
                  width: '100%',
                }}
              >
                <span>Формулы и таблица</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Открыть конспект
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
