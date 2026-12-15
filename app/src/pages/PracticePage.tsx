import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Flame,
  Lightbulb,
  Wrench,
  Zap,
} from 'lucide-react';
import { MathTex } from '../components/MathTex';
import { SwipeBlitz } from '../components/SwipeBlitz';
import { ALL_CASES, getTheoryById, PRACTICE_PROBLEMS } from '../data';
import { shuffle } from '../data/shuffle';
import { SWIPE_CARDS } from '../data/swipeCards';
import type { PracticeOption, PracticeProblem, Subject } from '../data/types';
import { playTone } from '../platform/sound';
import { hapticFeedback } from '../platform/telegram';

type PracticeTab = 'debugger' | 'problems' | 'blitz';
type FilterSubject = 'all' | Subject;

interface PracticePageProps {
  initialTab?: PracticeTab;
  initialSubject?: FilterSubject;
  initialProblemId?: string;
  solvedCaseIds: string[];
  solvedProblemIds: string[];
  onMarkProblemSolved: (problemId: string) => void;
  onNavigate: (hash: string) => void;
}

interface ProblemInteractionState {
  revealedHints: number;
  selectedOptionId: string | null;
  showSolution: boolean;
}

const DEFAULT_INTERACTION: ProblemInteractionState = {
  revealedHints: 0,
  selectedOptionId: null,
  showSolution: false,
};

function DifficultyDots({ difficulty }: { difficulty: 1 | 2 | 3 }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '3px',
        fontSize: '0.72rem',
        fontWeight: 700,
        color: 'var(--ink-muted)',
      }}
      title={`Сложность ${difficulty} из 3`}
    >
      <Flame size={13} aria-hidden="true" />
      {[1, 2, 3].map((lvl) => (
        <span
          key={lvl}
          style={{
            width: '7px',
            height: '7px',
            borderRadius: '50%',
            background: lvl <= difficulty ? 'var(--red)' : '#cbd6e8',
            display: 'inline-block',
          }}
        />
      ))}
    </span>
  );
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

export function PracticePage({
  initialTab = 'debugger',
  initialSubject = 'all',
  initialProblemId,
  solvedCaseIds,
  solvedProblemIds,
  onMarkProblemSolved,
  onNavigate,
}: PracticePageProps) {
  const [activeTab, setActiveTab] = useState<PracticeTab>(initialTab);
  const [subjectFilter, setSubjectFilter] = useState<FilterSubject>(initialSubject);
  const [activeProblemId, setActiveProblemId] = useState<string>(
    initialProblemId ?? PRACTICE_PROBLEMS[0]?.id ?? ''
  );
  // In the data the correct answer always goes first, so shuffle once per visit
  const [problems] = useState<PracticeProblem[]>(() =>
    PRACTICE_PROBLEMS.map((p) => ({ ...p, options: shuffle(p.options) }))
  );
  const [problemStateMap, setProblemStateMap] = useState<
    Record<string, ProblemInteractionState>
  >({});

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setSubjectFilter(initialSubject);
  }, [initialSubject]);

  useEffect(() => {
    if (initialProblemId && PRACTICE_PROBLEMS.some((p) => p.id === initialProblemId)) {
      setActiveProblemId(initialProblemId);
    }
  }, [initialProblemId]);

  const mathCasesCount = useMemo(
    () => ALL_CASES.filter((c) => c.subject === 'math').length,
    []
  );
  const physicsCasesCount = useMemo(
    () => ALL_CASES.filter((c) => c.subject === 'physics').length,
    []
  );

  const mathProblemsCount = useMemo(
    () => PRACTICE_PROBLEMS.filter((p) => p.subject === 'math').length,
    []
  );
  const physicsProblemsCount = useMemo(
    () => PRACTICE_PROBLEMS.filter((p) => p.subject === 'physics').length,
    []
  );

  const mathBlitzCount = useMemo(
    () => SWIPE_CARDS.filter((c) => c.subject === 'math').length,
    []
  );
  const physicsBlitzCount = useMemo(
    () => SWIPE_CARDS.filter((c) => c.subject === 'physics').length,
    []
  );

  const filteredCases = useMemo(
    () =>
      subjectFilter === 'all'
        ? ALL_CASES
        : ALL_CASES.filter((c) => c.subject === subjectFilter),
    [subjectFilter]
  );

  const filteredProblems = useMemo(
    () =>
      subjectFilter === 'all'
        ? problems
        : problems.filter((p) => p.subject === subjectFilter),
    [problems, subjectFilter]
  );

  // Keep active problem valid when filter changes
  useEffect(() => {
    if (filteredProblems.length === 0) return;
    if (!filteredProblems.some((p) => p.id === activeProblemId)) {
      setActiveProblemId(filteredProblems[0].id);
    }
  }, [filteredProblems, activeProblemId]);

  const activeProblemIdx = filteredProblems.findIndex((p) => p.id === activeProblemId);
  const currentProblem: PracticeProblem | undefined =
    activeProblemIdx >= 0 ? filteredProblems[activeProblemIdx] : filteredProblems[0];

  const casesSolvedTotal = ALL_CASES.filter((c) => solvedCaseIds.includes(c.id)).length;
  const casesProgressPct =
    ALL_CASES.length > 0 ? Math.round((casesSolvedTotal / ALL_CASES.length) * 100) : 0;

  const problemsSolvedTotal = PRACTICE_PROBLEMS.filter((p) =>
    solvedProblemIds.includes(p.id)
  ).length;
  const problemsProgressPct =
    PRACTICE_PROBLEMS.length > 0
      ? Math.round((problemsSolvedTotal / PRACTICE_PROBLEMS.length) * 100)
      : 0;

  const filteredBlitzCount =
    subjectFilter === 'all'
      ? SWIPE_CARDS.length
      : subjectFilter === 'math'
        ? mathBlitzCount
        : physicsBlitzCount;

  const filterTabs: Array<{ id: FilterSubject; label: string }> =
    activeTab === 'debugger'
      ? [
          { id: 'all', label: `Все (${ALL_CASES.length})` },
          { id: 'math', label: `Матан (${mathCasesCount})` },
          { id: 'physics', label: `Физика (${physicsCasesCount})` },
        ]
      : activeTab === 'problems'
        ? [
            { id: 'all', label: `Все (${PRACTICE_PROBLEMS.length})` },
            { id: 'math', label: `Матан (${mathProblemsCount})` },
            { id: 'physics', label: `Физика (${physicsProblemsCount})` },
          ]
        : [
            { id: 'all', label: `Все (${SWIPE_CARDS.length})` },
            { id: 'math', label: `Матан (${mathBlitzCount})` },
            { id: 'physics', label: `Физика (${physicsBlitzCount})` },
          ];

  const curState: ProblemInteractionState = currentProblem
    ? problemStateMap[currentProblem.id] ?? DEFAULT_INTERACTION
    : DEFAULT_INTERACTION;

  const updateProblemState = (
    problemId: string,
    updater: (prev: ProblemInteractionState) => ProblemInteractionState
  ) => {
    setProblemStateMap((prev) => ({
      ...prev,
      [problemId]: updater(prev[problemId] ?? DEFAULT_INTERACTION),
    }));
  };

  const handleRevealHint = (problem: PracticeProblem) => {
    if (curState.revealedHints >= problem.hints.length) return;
    playTone('click');
    hapticFeedback('light');
    updateProblemState(problem.id, (prev) => ({
      ...prev,
      revealedHints: Math.min(problem.hints.length, prev.revealedHints + 1),
    }));
  };

  const handleSelectOption = (problem: PracticeProblem, opt: PracticeOption) => {
    updateProblemState(problem.id, (prev) => ({
      ...prev,
      selectedOptionId: opt.id,
    }));

    if (opt.isCorrect) {
      playTone('patch');
      hapticFeedback('success');
      onMarkProblemSolved(problem.id);
    } else {
      playTone('error');
      hapticFeedback('error');
    }
  };

  const handleToggleSolution = (problem: PracticeProblem) => {
    playTone('click');
    hapticFeedback('light');
    updateProblemState(problem.id, (prev) => ({
      ...prev,
      showSolution: !prev.showSolution,
    }));
  };

  const selectedOption = currentProblem?.options.find(
    (o) => o.id === curState.selectedOptionId
  );

  const blitzProgressPct =
    SWIPE_CARDS.length > 0
      ? Math.round((filteredBlitzCount / SWIPE_CARDS.length) * 100)
      : 0;

  const progressCurrent =
    activeTab === 'debugger'
      ? casesSolvedTotal
      : activeTab === 'problems'
        ? problemsSolvedTotal
        : filteredBlitzCount;
  const progressTotal =
    activeTab === 'debugger'
      ? ALL_CASES.length
      : activeTab === 'problems'
        ? PRACTICE_PROBLEMS.length
        : SWIPE_CARDS.length;
  const progressPct =
    activeTab === 'debugger'
      ? casesProgressPct
      : activeTab === 'problems'
        ? problemsProgressPct
        : blitzProgressPct;
  const progressLabel =
    activeTab === 'debugger'
      ? 'Отлажено разломов'
      : activeTab === 'problems'
        ? 'Решено задач'
        : 'Режим блиц · 60 сек';

  return (
    <div style={{ minWidth: 0 }}>
      {/* Header & Progress */}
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
          <span className="marker-sticker">ТРЕНИРОВКА ПЕРЕД РК</span>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.45rem, 3.2vw, 2.2rem)',
              margin: '12px 0 6px',
            }}
          >
            Практикум ИУ5
          </h1>
          <p style={{ margin: 0, color: 'var(--text-light-muted)', maxWidth: '620px' }}>
            Ищи ошибки в интерактивных симуляциях или решай задачи рубежного контроля с
            подсказками и пошаговым разбором.
          </p>
        </div>

        <div
          style={{
            minWidth: 'min(100%, 250px)',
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
            <span>{progressLabel}</span>
            <span style={{ color: 'var(--mint)' }}>
              {activeTab === 'blitz'
                ? `${progressCurrent}/${progressTotal} карт`
                : `${progressCurrent}/${progressTotal} (${progressPct}%)`}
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
            aria-valuenow={progressCurrent}
            aria-valuemin={0}
            aria-valuemax={progressTotal}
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

      {/* Big Tactile 3-Tab Switch */}
      <div
        role="tablist"
        aria-label="Режим практики"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))',
          gap: '12px',
          marginBottom: '18px',
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'debugger'}
          className={
            activeTab === 'debugger' ? 'eng-btn eng-btn--yellow' : 'eng-btn eng-btn--ghost'
          }
          style={{
            justifyContent: 'space-between',
            padding: '14px 18px',
          }}
          onClick={() => {
            playTone('click');
            hapticFeedback('light');
            setActiveTab('debugger');
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '9px' }}>
            <Crosshair size={19} aria-hidden="true" />
            <span>Дебаггер решений</span>
          </span>
          <span
            style={{
              fontSize: '0.78rem',
              padding: '3px 8px',
              borderRadius: '4px',
              border: '1.5px solid var(--border-dark)',
              background:
                activeTab === 'debugger' ? 'var(--paper)' : 'rgba(9, 23, 46, 0.7)',
              color: activeTab === 'debugger' ? 'var(--ink)' : 'var(--text-light)',
            }}
          >
            {ALL_CASES.length} разломов
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'problems'}
          className={
            activeTab === 'problems' ? 'eng-btn eng-btn--yellow' : 'eng-btn eng-btn--ghost'
          }
          style={{
            justifyContent: 'space-between',
            padding: '14px 18px',
          }}
          onClick={() => {
            playTone('click');
            hapticFeedback('light');
            setActiveTab('problems');
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '9px' }}>
            <Wrench size={19} aria-hidden="true" />
            <span>Задачи с разбором</span>
          </span>
          <span
            style={{
              fontSize: '0.78rem',
              padding: '3px 8px',
              borderRadius: '4px',
              border: '1.5px solid var(--border-dark)',
              background:
                activeTab === 'problems' ? 'var(--paper)' : 'rgba(9, 23, 46, 0.7)',
              color: activeTab === 'problems' ? 'var(--ink)' : 'var(--text-light)',
            }}
          >
            {PRACTICE_PROBLEMS.length} задач РК
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'blitz'}
          className={
            activeTab === 'blitz' ? 'eng-btn eng-btn--yellow' : 'eng-btn eng-btn--ghost'
          }
          style={{
            justifyContent: 'space-between',
            padding: '14px 18px',
          }}
          onClick={() => {
            playTone('click');
            hapticFeedback('light');
            setActiveTab('blitz');
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '9px' }}>
            <Zap size={19} aria-hidden="true" />
            <span>Блиц-свайп</span>
          </span>
          <span
            style={{
              fontSize: '0.78rem',
              padding: '3px 8px',
              borderRadius: '4px',
              border: '1.5px solid var(--border-dark)',
              background:
                activeTab === 'blitz' ? 'var(--paper)' : 'rgba(9, 23, 46, 0.7)',
              color: activeTab === 'blitz' ? 'var(--ink)' : 'var(--text-light)',
            }}
          >
            {SWIPE_CARDS.length} карт · 60с
          </span>
        </button>
      </div>

      {/* Subject Filter Strip */}
      <div
        role="tablist"
        aria-label="Фильтр по дисциплине"
        style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '18px' }}
      >
        {filterTabs.map((tab) => {
          const active = subjectFilter === tab.id;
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
                setSubjectFilter(tab.id);
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: DEBUGGER CASES */}
      {activeTab === 'debugger' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 285px), 1fr))',
            gap: '16px',
            minWidth: 0,
          }}
        >
          {filteredCases.map((item) => {
            const isSolved = solvedCaseIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className="case-card"
                style={{ minWidth: 0 }}
                onClick={() => {
                  playTone('click');
                  hapticFeedback('light');
                  onNavigate(`#/debug/${item.id}`);
                }}
              >
                <div style={{ width: '100%', minWidth: 0 }}>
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
                    <SubjectBadge subject={item.subject} />

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <DifficultyDots difficulty={item.difficulty} />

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
      )}

      {/* TAB 2: PRACTICE PROBLEMS */}
      {activeTab === 'problems' && currentProblem && (
        <div style={{ minWidth: 0 }}>
          {/* Stepper strip */}
          <div
            className="case-switcher-strip"
            style={{ marginBottom: '14px' }}
            role="navigation"
            aria-label="Выбор задачи"
          >
            {filteredProblems.map((p, idx) => {
              const isActive = p.id === currentProblem.id;
              const isSolved = solvedProblemIds.includes(p.id);
              const num = String(idx + 1).padStart(2, '0');

              return (
                <button
                  key={p.id}
                  type="button"
                  className={
                    isActive
                      ? 'bp-icon-btn bp-icon-btn--on case-pill'
                      : 'bp-icon-btn case-pill'
                  }
                  style={{
                    background: isActive
                      ? 'var(--yellow)'
                      : isSolved
                        ? '#12463a'
                        : 'var(--bg-cobalt-elevated)',
                    color: isActive ? 'var(--ink)' : 'var(--text-light)',
                    borderColor: isSolved && !isActive ? 'var(--mint)' : 'var(--border-dark)',
                  }}
                  onClick={() => {
                    playTone('click');
                    hapticFeedback('light');
                    setActiveProblemId(p.id);
                  }}
                >
                  <span>{num}</span>
                  {isSolved && <CheckCircle2 size={13} aria-hidden="true" />}
                  <span style={{ opacity: 0.9 }}>{p.topicTag}</span>
                </button>
              );
            })}
          </div>

          {/* Active Problem Card */}
          <div className="paper-sheet" style={{ padding: '20px', minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
                paddingBottom: '12px',
                borderBottom: '2px solid var(--border-dark)',
                marginBottom: '14px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                }}
              >
                <SubjectBadge subject={currentProblem.subject} />
                <span
                  style={{
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    padding: '3px 8px',
                    borderRadius: '4px',
                    background: 'var(--paper-alt)',
                    border: '1.5px solid var(--border-dark)',
                  }}
                >
                  {currentProblem.topicTag}
                </span>
                <DifficultyDots difficulty={currentProblem.difficulty} />
              </div>

              {solvedProblemIds.includes(currentProblem.id) && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    padding: '3px 9px',
                    borderRadius: '4px',
                    background: '#dff9ee',
                    color: 'var(--mint-ink)',
                    border: '1.5px solid var(--mint-ink)',
                  }}
                >
                  <CheckCircle2 size={14} aria-hidden="true" />
                  РЕШЕНО
                </span>
              )}
            </div>

            <h2
              style={{
                margin: '0 0 8px',
                fontSize: 'clamp(1.1rem, 2.5vw, 1.35rem)',
                fontWeight: 800,
                lineHeight: 1.25,
              }}
            >
              Задача {activeProblemIdx + 1} из {filteredProblems.length}: {currentProblem.title}
            </h2>

            <p
              style={{
                margin: '0 0 12px',
                fontSize: '0.96rem',
                color: 'var(--ink)',
                lineHeight: 1.48,
              }}
            >
              {currentProblem.problemText}
            </p>

            <div
              style={{
                background: 'var(--paper-alt)',
                border: '2px solid var(--border-dark)',
                borderRadius: '6px',
                padding: '10px 14px',
                marginBottom: '16px',
                minWidth: 0,
              }}
            >
              <MathTex tex={currentProblem.problemTex} display />
            </div>

            {/* Progressive Hints */}
            {currentProblem.hints.length > 0 && (
              <div style={{ marginBottom: '18px' }}>
                <button
                  type="button"
                  className="eng-btn eng-btn--paper"
                  style={{
                    padding: '9px 14px',
                    fontSize: '0.86rem',
                    opacity: curState.revealedHints >= currentProblem.hints.length ? 0.72 : 1,
                    cursor:
                      curState.revealedHints >= currentProblem.hints.length
                        ? 'default'
                        : 'pointer',
                  }}
                  disabled={curState.revealedHints >= currentProblem.hints.length}
                  onClick={() => handleRevealHint(currentProblem)}
                >
                  <Lightbulb size={16} aria-hidden="true" />
                  <span>
                    {curState.revealedHints >= currentProblem.hints.length
                      ? `Все подсказки открыты (${currentProblem.hints.length}/${currentProblem.hints.length})`
                      : `Подсказка (${curState.revealedHints}/${currentProblem.hints.length})`}
                  </span>
                </button>

                {curState.revealedHints > 0 && (
                  <div style={{ display: 'grid', gap: '8px', marginTop: '10px' }}>
                    {currentProblem.hints
                      .slice(0, curState.revealedHints)
                      .map((hint, idx) => (
                        <div
                          key={`${currentProblem.id}-hint-${idx}`}
                          style={{
                            padding: '10px 12px',
                            background: '#fffbe6',
                            border: '1.5px solid #d97706',
                            borderRadius: '5px',
                            fontSize: '0.88rem',
                            lineHeight: 1.42,
                          }}
                        >
                          <strong style={{ color: '#92400e' }}>
                            Подсказка {idx + 1}:{' '}
                          </strong>
                          <span>{hint}</span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {/* Answer Options */}
            <div style={{ marginBottom: '16px', minWidth: 0 }}>
              <div
                style={{
                  fontSize: '0.86rem',
                  fontWeight: 800,
                  marginBottom: '8px',
                  color: 'var(--ink-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.03em',
                }}
              >
                Выбери ответ
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
                  gap: '10px',
                  minWidth: 0,
                }}
              >
                {currentProblem.options.map((opt) => {
                  const isChosen = curState.selectedOptionId === opt.id;
                  let className = 'patch-card';
                  if (isChosen) {
                    className += opt.isCorrect ? ' patch-card--correct' : ' patch-card--wrong';
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={className}
                      style={{
                        minWidth: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-start',
                        minHeight: '52px',
                      }}
                      onClick={() => handleSelectOption(currentProblem, opt)}
                    >
                      <div style={{ minWidth: 0, width: '100%' }}>
                        {opt.tex ? (
                          <MathTex tex={opt.tex} />
                        ) : (
                          <span style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                            {opt.label}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedOption && (
                <div
                  style={{
                    marginTop: '12px',
                    padding: '11px 13px',
                    borderRadius: '5px',
                    border: `2px solid ${
                      selectedOption.isCorrect ? 'var(--mint-ink)' : 'var(--red)'
                    }`,
                    background: selectedOption.isCorrect ? '#e9fcf3' : '#fff1f0',
                    fontSize: '0.9rem',
                    lineHeight: 1.45,
                  }}
                >
                  <strong style={{ display: 'block', marginBottom: '4px' }}>
                    {selectedOption.isCorrect ? 'Верно! Баллы в кармане.' : 'Не сошлось:'}
                  </strong>
                  <span>{selectedOption.feedback}</span>
                </div>
              )}
            </div>

            {/* Toggleable Full Solution */}
            <div style={{ marginTop: '16px', minWidth: 0 }}>
              <button
                type="button"
                className="eng-btn eng-btn--paper"
                style={{ padding: '10px 16px', fontSize: '0.9rem' }}
                onClick={() => handleToggleSolution(currentProblem)}
              >
                <span>Полный пошаговый разбор</span>
                {curState.showSolution ? (
                  <ChevronUp size={17} aria-hidden="true" />
                ) : (
                  <ChevronDown size={17} aria-hidden="true" />
                )}
              </button>

              {curState.showSolution && (
                <div
                  style={{
                    marginTop: '12px',
                    padding: '14px',
                    background: 'var(--paper-alt)',
                    border: '2px solid var(--border-dark)',
                    borderRadius: '6px',
                    display: 'grid',
                    gap: '10px',
                    minWidth: 0,
                  }}
                >
                  {currentProblem.solutionSteps.map((step, idx) => (
                    <div
                      key={`${currentProblem.id}-sol-${idx}`}
                      style={{
                        background: '#ffffff',
                        border: '1.5px solid #c7d5eb',
                        borderRadius: '5px',
                        padding: '10px 12px',
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: 800,
                          color: 'var(--bg-cobalt)',
                          marginBottom: '4px',
                        }}
                      >
                        Шаг {idx + 1}. {step.label}
                      </div>
                      <MathTex tex={step.tex} display />
                    </div>
                  ))}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '4px' }}>
                    <button
                      type="button"
                      className="eng-btn eng-btn--yellow"
                      style={{ padding: '9px 14px', fontSize: '0.86rem' }}
                      onClick={() => {
                        playTone('click');
                        hapticFeedback('light');
                        onNavigate(`#/theory/${currentProblem.linkedTheoryId}`);
                      }}
                    >
                      <BookOpen size={16} aria-hidden="true" />
                      <span>
                        {getTheoryById(currentProblem.linkedTheoryId)?.title
                          ? `Теория: ${getTheoryById(currentProblem.linkedTheoryId)?.title}`
                          : 'Открыть теорию по теме'}
                      </span>
                    </button>

                    {currentProblem.linkedDebugCaseId && (
                      <button
                        type="button"
                        className="eng-btn eng-btn--primary"
                        style={{ padding: '9px 14px', fontSize: '0.86rem' }}
                        onClick={() => {
                          playTone('click');
                          hapticFeedback('medium');
                          onNavigate(`#/debug/${currentProblem.linkedDebugCaseId}`);
                        }}
                      >
                        <Crosshair size={16} aria-hidden="true" />
                        <span>Открыть в дебаггере</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Prev / Next Problem Footer */}
            <div
              style={{
                marginTop: '20px',
                paddingTop: '14px',
                borderTop: '2px solid #c7d5eb',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                className="eng-btn eng-btn--paper"
                style={{
                  padding: '9px 14px',
                  fontSize: '0.86rem',
                  opacity: activeProblemIdx <= 0 ? 0.5 : 1,
                }}
                disabled={activeProblemIdx <= 0}
                onClick={() => {
                  if (activeProblemIdx <= 0) return;
                  playTone('click');
                  hapticFeedback('light');
                  setActiveProblemId(filteredProblems[activeProblemIdx - 1].id);
                }}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Предыдущая</span>
              </button>

              <button
                type="button"
                className="eng-btn eng-btn--paper"
                style={{
                  padding: '9px 14px',
                  fontSize: '0.86rem',
                  opacity: activeProblemIdx >= filteredProblems.length - 1 ? 0.5 : 1,
                }}
                disabled={activeProblemIdx >= filteredProblems.length - 1}
                onClick={() => {
                  if (activeProblemIdx >= filteredProblems.length - 1) return;
                  playTone('click');
                  hapticFeedback('light');
                  setActiveProblemId(filteredProblems[activeProblemIdx + 1].id);
                }}
              >
                <span>Следующая</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SWIPE BLITZ */}
      {activeTab === 'blitz' && <SwipeBlitz subjectFilter={subjectFilter} />}
    </div>
  );
}
