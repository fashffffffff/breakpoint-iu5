import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Crosshair,
  FileCheck2,
  Play,
  RotateCcw,
  Send,
  Swords,
  XCircle,
} from 'lucide-react';
import { MathTex } from '../components/MathTex';
import { EXAM_TICKETS } from '../data';
import { shuffle } from '../data/shuffle';
import type { ExamQuestion, ExamTicket, Subject } from '../data/types';
import { playTone } from '../platform/sound';
import { hapticFeedback, shareToTelegram } from '../platform/telegram';

export interface ExamChallenge {
  ticketId: string;
  targetScore: number;
  targetTimeSec: number;
  fromName?: string;
}

interface ExamsPageProps {
  examBestScores: Record<string, number>;
  onSaveExamScore: (ticketId: string, score: number) => void;
  onNavigate: (hash: string) => void;
  challenge?: ExamChallenge | null;
  userFirstName?: string;
  onClearChallenge?: () => void;
}

type ExamMode = 'list' | 'running' | 'results';

interface GradeInfo {
  label: 'Отлично' | 'Хорошо' | 'Удовлетворительно' | 'Незачёт';
  bg: string;
  color: string;
  border: string;
}

function getBmstuGrade(score: number): GradeInfo {
  if (score >= 85) {
    return {
      label: 'Отлично',
      bg: '#dff9ee',
      color: 'var(--mint-ink)',
      border: 'var(--mint-ink)',
    };
  }
  if (score >= 70) {
    return {
      label: 'Хорошо',
      bg: '#fef7d6',
      color: '#92400e',
      border: '#d97706',
    };
  }
  if (score >= 50) {
    return {
      label: 'Удовлетворительно',
      bg: '#ffedd5',
      color: '#9a3412',
      border: '#ea580c',
    };
  }
  return {
    label: 'Незачёт',
    bg: '#fff1f0',
    color: '#b42318',
    border: 'var(--red)',
  };
}

function formatTimer(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const min = Math.floor(safe / 60);
  const sec = safe % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function SubjectBadge({ subject }: { subject: Subject | 'mix' }) {
  const label =
    subject === 'math' ? 'МАТАН' : subject === 'physics' ? 'ФИЗИКА' : 'МИКС ИУ5';
  const bg =
    subject === 'math'
      ? 'var(--bg-cobalt)'
      : subject === 'physics'
        ? 'var(--yellow)'
        : 'var(--mint)';
  const color = subject === 'math' ? 'var(--paper)' : 'var(--ink)';

  return (
    <span
      style={{
        fontSize: '0.72rem',
        fontWeight: 800,
        padding: '3px 8px',
        borderRadius: '4px',
        border: '1.5px solid var(--border-dark)',
        background: bg,
        color,
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  );
}

export function ExamsPage({
  examBestScores,
  onSaveExamScore,
  onNavigate,
  challenge = null,
  userFirstName,
  onClearChallenge,
}: ExamsPageProps) {
  const [mode, setMode] = useState<ExamMode>('list');
  const [activeTicket, setActiveTicket] = useState<ExamTicket | null>(null);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [remainingSec, setRemainingSec] = useState(0);
  const [spentSec, setSpentSec] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const startTsRef = useRef(0);
  const deadlineTsRef = useRef(0);
  const answersRef = useRef<Record<string, string>>({});
  const submittedRef = useRef(false);

  const finishExam = useCallback(
    (ticket: ExamTicket, currentAnswers: Record<string, string>, isTimeout: boolean) => {
      if (submittedRef.current) return;
      submittedRef.current = true;

      const totalDurationSec = ticket.durationMin * 60;
      const rawElapsed = Math.round((Date.now() - startTsRef.current) / 1000);
      const clampedSpent = isTimeout
        ? totalDurationSec
        : Math.min(totalDurationSec, Math.max(1, rawElapsed));

      const earned = ticket.questions.reduce((sum, q) => {
        const pickedId = currentAnswers[q.id];
        const pickedOpt = q.options.find((o) => o.id === pickedId);
        return pickedOpt?.isCorrect ? sum + q.points : sum;
      }, 0);

      const clampedScore = Math.max(0, Math.min(100, earned));
      setSpentSec(clampedSpent);
      setFinalScore(clampedScore);
      setShareNote(null);
      setMode('results');

      onSaveExamScore(ticket.id, clampedScore);
      playTone(clampedScore >= 50 ? 'patch' : 'error');
      hapticFeedback(clampedScore >= 50 ? 'success' : 'error');
    },
    [onSaveExamScore]
  );

  useEffect(() => {
    if (mode !== 'running' || !activeTicket) return;

    const tick = () => {
      const left = Math.max(0, Math.ceil((deadlineTsRef.current - Date.now()) / 1000));
      setRemainingSec(left);
      if (left <= 0) {
        finishExam(activeTicket, answersRef.current, true);
      }
    };

    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [mode, activeTicket, finishExam]);

  const startTicket = (ticket: ExamTicket) => {
    playTone('click');
    hapticFeedback('medium');
    const now = Date.now();
    const totalSec = ticket.durationMin * 60;
    startTsRef.current = now;
    deadlineTsRef.current = now + totalSec * 1000;
    answersRef.current = {};
    submittedRef.current = false;

    // Fresh option order on every attempt: in the data the correct one always goes first
    setActiveTicket({
      ...ticket,
      questions: ticket.questions.map((q) => ({ ...q, options: shuffle(q.options) })),
    });
    setQuestionIdx(0);
    setAnswers({});
    setRemainingSec(totalSec);
    setSpentSec(0);
    setFinalScore(0);
    setShareNote(null);
    setMode('running');
  };

  const handlePickAnswer = (questionId: string, optionId: string) => {
    playTone('click');
    hapticFeedback('light');
    setAnswers((prev) => {
      const next = { ...prev, [questionId]: optionId };
      answersRef.current = next;
      return next;
    });
  };

  const buildWebChallengeUrl = (ticket: ExamTicket, score: number, sec: number) =>
    `${window.location.origin}${window.location.pathname}#/exams?challenge=${encodeURIComponent(ticket.id)}&target=${score}&time=${sec}${userFirstName ? `&from=${encodeURIComponent(userFirstName)}` : ''}`;

  const handleShareResult = async () => {
    if (!activeTicket) return;
    playTone('click');
    hapticFeedback('light');
    const grade = getBmstuGrade(finalScore);
    const webChallengeUrl = buildWebChallengeUrl(activeTicket, finalScore, spentSec);
    const text = `Я сдал пробный билет «${activeTicket.title}» (${activeTicket.rkLabel}) в БРЕЙКПОИНТ на ${finalScore}/100 («${grade.label}») за ${formatTimer(spentSec)}.`;
    const res = await shareToTelegram(text, webChallengeUrl);
    if (res === 'clipboard') {
      setShareNote('Результат и ссылка скопированы в буфер обмена');
    } else if (res === 'window' || res === 'telegram') {
      setShareNote('Открыто окно отправки в Telegram');
    }
  };

  const handleChallengeFriend = async () => {
    if (!activeTicket) return;
    playTone('click');
    hapticFeedback('medium');
    const botChallengeUrl = `https://t.me/breakp0intbot?start=challenge_${activeTicket.id}_${finalScore}_${spentSec}`;
    const text = `⚔️ Вызываю на дуэль по билету «${activeTicket.title}» (${activeTicket.rkLabel}) в БРЕЙКПОИНТ! Попробуй побить ${finalScore}/100 за ${formatTimer(spentSec)}.`;
    const res = await shareToTelegram(text, botChallengeUrl);
    if (res === 'clipboard') {
      setShareNote('Ссылка на дуэль скопирована в буфер обмена');
    } else if (res === 'window' || res === 'telegram') {
      setShareNote('Открыто окно отправки вызова в Telegram');
    }
  };

  // SCREEN 1: TICKET SELECTION
  if (mode === 'list' || !activeTicket) {
    const challengedTicket = challenge
      ? EXAM_TICKETS.find((t) => t.id === challenge.ticketId)
      : undefined;

    return (
      <div style={{ minWidth: 0 }}>
        {challenge && challengedTicket && (
          <div
            style={{
              marginBottom: '20px',
              padding: '16px 18px',
              background: 'var(--yellow)',
              color: 'var(--ink)',
              border: '3px solid var(--border-dark)',
              borderRadius: '6px',
              boxShadow: 'var(--shadow-hard-lg)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '14px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ minWidth: 0, flex: '1 1 280px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '3px 9px',
                  borderRadius: '4px',
                  background: 'var(--red)',
                  color: '#ffffff',
                  border: '1.5px solid var(--border-dark)',
                  fontSize: '0.76rem',
                  fontWeight: 900,
                  letterSpacing: '0.03em',
                  marginBottom: '8px',
                }}
              >
                <Swords size={14} aria-hidden="true" />
                <span>ВЫЗОВ НА ДУЭЛЬ</span>
              </div>

              <h2
                style={{
                  margin: '0 0 4px',
                  fontSize: '1.15rem',
                  fontWeight: 900,
                  lineHeight: 1.25,
                }}
              >
                {challenge.fromName
                  ? `Вызов от ${challenge.fromName}: ${challengedTicket.title}`
                  : `Дуэль по билету: ${challengedTicket.title}`}
              </h2>

              <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>
                Цель: набрать больше{' '}
                <strong>{challenge.targetScore}/100</strong> быстрее{' '}
                <strong>{formatTimer(challenge.targetTimeSec)}</strong> ({challengedTicket.rkLabel}).
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="eng-btn eng-btn--primary"
                style={{ padding: '11px 16px', fontSize: '0.92rem' }}
                onClick={() => startTicket(challengedTicket)}
              >
                <Swords size={16} aria-hidden="true" />
                <span>Принять вызов</span>
              </button>

              {onClearChallenge && (
                <button
                  type="button"
                  className="eng-btn eng-btn--paper"
                  style={{ padding: '11px 14px', fontSize: '0.88rem' }}
                  onClick={() => {
                    playTone('click');
                    hapticFeedback('light');
                    onClearChallenge();
                  }}
                >
                  Скрыть
                </button>
              )}
            </div>
          </div>
        )}

        <div style={{ marginBottom: '20px' }}>
          <span className="marker-sticker">СИМУЛЯЦИЯ КОНТРОЛЬНОЙ</span>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.45rem, 3.2vw, 2.2rem)',
              margin: '12px 0 6px',
            }}
          >
            Билеты РК
          </h1>
          <p style={{ margin: 0, color: 'var(--text-light-muted)', maxWidth: '640px' }}>
            Режим рубежного контроля с таймером и оценкой по бауманской шкале. В
            каждом билете 3 части: теория (30 б.), поиск ошибки (35 б.) и задача (35 б.).
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
            gap: '16px',
            minWidth: 0,
          }}
        >
          {EXAM_TICKETS.map((ticket) => {
            const hasBest = Object.prototype.hasOwnProperty.call(
              examBestScores,
              ticket.id
            );
            const bestScore = hasBest ? examBestScores[ticket.id] : undefined;
            const grade = bestScore !== undefined ? getBmstuGrade(bestScore) : null;

            return (
              <div
                key={ticket.id}
                className="paper-sheet"
                style={{
                  padding: '18px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px',
                  minWidth: 0,
                }}
              >
                <div style={{ minWidth: 0 }}>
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <SubjectBadge subject={ticket.subject} />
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
                        {ticket.rkLabel}
                      </span>
                    </div>

                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontSize: '0.78rem',
                        fontWeight: 800,
                        color: 'var(--ink-muted)',
                      }}
                    >
                      <Clock size={14} aria-hidden="true" />
                      {ticket.durationMin} мин
                    </span>
                  </div>

                  <h2
                    style={{
                      margin: '0 0 6px',
                      fontSize: '1.12rem',
                      fontWeight: 800,
                      lineHeight: 1.25,
                    }}
                  >
                    {ticket.title}
                  </h2>

                  <p
                    style={{
                      margin: '0 0 12px',
                      fontSize: '0.88rem',
                      color: 'var(--ink-muted)',
                      lineHeight: 1.42,
                    }}
                  >
                    {ticket.subtitle}
                  </p>

                  {bestScore !== undefined && grade ? (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        flexWrap: 'wrap',
                        padding: '8px 11px',
                        background: 'var(--paper-alt)',
                        border: '1.5px solid var(--border-dark)',
                        borderRadius: '5px',
                        fontSize: '0.84rem',
                        fontWeight: 800,
                      }}
                    >
                      <span>Лучший: {bestScore}/100</span>
                      <span
                        style={{
                          padding: '2px 8px',
                          borderRadius: '4px',
                          background: grade.bg,
                          color: grade.color,
                          border: `1.5px solid ${grade.border}`,
                          fontSize: '0.76rem',
                        }}
                      >
                        {grade.label}
                      </span>
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: '8px 11px',
                        background: 'var(--paper-alt)',
                        border: '1.5px dashed #9ab0d1',
                        borderRadius: '5px',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        color: 'var(--ink-muted)',
                      }}
                    >
                      Попыток ещё не было · {ticket.questions.length} части на 100 баллов
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="eng-btn eng-btn--primary"
                  style={{ width: '100%', padding: '12px 16px', fontSize: '0.94rem' }}
                  onClick={() => startTicket(ticket)}
                >
                  <Play size={16} aria-hidden="true" />
                  <span>Начать пробный билет</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // SCREEN 2: ACTIVE EXAM RUNNER
  if (mode === 'running') {
    const currentQuestion: ExamQuestion | undefined = activeTicket.questions[questionIdx];
    const answeredCount = activeTicket.questions.filter((q) => Boolean(answers[q.id])).length;
    const isLowTime = remainingSec < 60;

    return (
      <div style={{ maxWidth: '880px', margin: '0 auto', minWidth: 0 }}>
        {/* Exam Top Status Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            padding: '12px 14px',
            marginBottom: '14px',
            background: 'rgba(9, 23, 46, 0.92)',
            border: '2px solid var(--border-dark)',
            borderRadius: '6px',
            boxShadow: 'var(--shadow-hard)',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: '0.76rem',
                fontWeight: 800,
                color: 'var(--yellow)',
                marginBottom: '2px',
              }}
            >
              {activeTicket.title}
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-light-muted)' }}>
              Отвечено {answeredCount} из {activeTicket.questions.length}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {challenge && activeTicket.id === challenge.ticketId && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 11px',
                  borderRadius: '5px',
                  border: '2px solid var(--border-dark)',
                  background: 'var(--yellow)',
                  color: 'var(--ink)',
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <Swords size={14} aria-hidden="true" />
                <span>
                  Цель: &gt; {challenge.targetScore}/100 за {formatTimer(challenge.targetTimeSec)}
                </span>
              </div>
            )}

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 12px',
                borderRadius: '5px',
                border: '2px solid var(--border-dark)',
                background: isLowTime ? 'var(--red)' : 'var(--bg-cobalt-elevated)',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '1rem',
                fontVariantNumeric: 'tabular-nums',
              }}
              aria-live="polite"
            >
              <Clock size={16} aria-hidden="true" />
              <span>{formatTimer(remainingSec)}</span>
            </div>

            <button
              type="button"
              className="eng-btn eng-btn--ghost"
              style={{ padding: '7px 12px', fontSize: '0.82rem' }}
              onClick={() => {
                playTone('click');
                hapticFeedback('light');
                setMode('list');
                setActiveTicket(null);
              }}
            >
              Выйти
            </button>
          </div>
        </div>

        {/* Question Stepper */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${activeTicket.questions.length}, minmax(0, 1fr))`,
            gap: '8px',
            marginBottom: '14px',
          }}
          role="tablist"
          aria-label="Части билета"
        >
          {activeTicket.questions.map((q, idx) => {
            const isCurrent = idx === questionIdx;
            const isAnswered = Boolean(answers[q.id]);

            return (
              <button
                key={q.id}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                className="bp-icon-btn"
                style={{
                  height: 'auto',
                  minHeight: '44px',
                  padding: '8px 10px',
                  justifyContent: 'space-between',
                  background: isCurrent
                    ? 'var(--yellow)'
                    : isAnswered
                      ? '#12463a'
                      : 'var(--bg-cobalt-elevated)',
                  color: isCurrent ? 'var(--ink)' : 'var(--text-light)',
                  borderColor: isAnswered && !isCurrent ? 'var(--mint)' : 'var(--border-dark)',
                  textAlign: 'left',
                  minWidth: 0,
                }}
                onClick={() => {
                  playTone('click');
                  hapticFeedback('light');
                  setQuestionIdx(idx);
                }}
              >
                <span
                  style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    fontSize: '0.76rem',
                  }}
                >
                  {idx + 1}. {q.kind === 'theory' ? 'Теория' : q.kind === 'debug' ? 'Ошибка' : 'Задача'} ({q.points} б.)
                </span>
                {isAnswered && <CheckCircle2 size={14} style={{ flexShrink: 0 }} aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {/* Active Question Card */}
        {currentQuestion && (
          <div className="paper-sheet" style={{ padding: '20px', minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                flexWrap: 'wrap',
                marginBottom: '12px',
                paddingBottom: '10px',
                borderBottom: '2px solid var(--border-dark)',
              }}
            >
              <span
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  color: 'var(--bg-cobalt)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.03em',
                }}
              >
                {currentQuestion.partLabel}
              </span>

              <span
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  padding: '3px 9px',
                  borderRadius: '4px',
                  background: 'var(--yellow)',
                  border: '1.5px solid var(--border-dark)',
                  color: 'var(--ink)',
                }}
              >
                {currentQuestion.points} баллов
              </span>
            </div>

            <p
              style={{
                margin: '0 0 12px',
                fontSize: '1rem',
                fontWeight: 700,
                lineHeight: 1.48,
              }}
            >
              {currentQuestion.prompt}
            </p>

            {currentQuestion.promptTex && (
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
                <MathTex tex={currentQuestion.promptTex} display />
              </div>
            )}

            <div style={{ display: 'grid', gap: '10px', marginBottom: '20px', minWidth: 0 }}>
              {currentQuestion.options.map((opt) => {
                const isSelected = answers[currentQuestion.id] === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={isSelected ? 'patch-card patch-card--chosen' : 'patch-card'}
                    style={{
                      minWidth: 0,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                    }}
                    onClick={() => handlePickAnswer(currentQuestion.id, opt.id)}
                  >
                    <span
                      style={{
                        width: '16px',
                        height: '16px',
                        borderRadius: '50%',
                        border: '2px solid var(--border-dark)',
                        background: isSelected ? 'var(--bg-cobalt)' : '#ffffff',
                        flexShrink: 0,
                      }}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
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

            <div
              style={{
                paddingTop: '14px',
                borderTop: '2px solid #c7d5eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="eng-btn eng-btn--paper"
                  style={{
                    padding: '10px 14px',
                    fontSize: '0.86rem',
                    opacity: questionIdx <= 0 ? 0.5 : 1,
                  }}
                  disabled={questionIdx <= 0}
                  onClick={() => {
                    if (questionIdx <= 0) return;
                    playTone('click');
                    setQuestionIdx((i) => i - 1);
                  }}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                  <span>Назад</span>
                </button>

                {questionIdx < activeTicket.questions.length - 1 && (
                  <button
                    type="button"
                    className="eng-btn eng-btn--yellow"
                    style={{ padding: '10px 14px', fontSize: '0.86rem' }}
                    onClick={() => {
                      playTone('click');
                      setQuestionIdx((i) => i + 1);
                    }}
                  >
                    <span>Далее</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                )}
              </div>

              <button
                type="button"
                className="eng-btn eng-btn--mint"
                style={{ padding: '11px 18px', fontSize: '0.92rem' }}
                onClick={() => finishExam(activeTicket, answersRef.current, false)}
              >
                <FileCheck2 size={17} aria-hidden="true" />
                <span>
                  Сдать билет ({answeredCount}/{activeTicket.questions.length})
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SCREEN 3: RESULTS SCREEN
  const grade = getBmstuGrade(finalScore);
  const isDuelTicket = Boolean(challenge && activeTicket.id === challenge.ticketId);
  const wonDuel =
    isDuelTicket && challenge
      ? finalScore > challenge.targetScore ||
        (finalScore === challenge.targetScore && spentSec < challenge.targetTimeSec)
      : false;

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto', minWidth: 0 }}>
      <div className="paper-sheet" style={{ padding: '22px', minWidth: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: '14px',
            flexWrap: 'wrap',
            paddingBottom: '16px',
            borderBottom: '2px solid var(--border-dark)',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <span className="marker-sticker">{activeTicket.rkLabel} · РЕЗУЛЬТАТ</span>
            <h1
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(1.35rem, 3vw, 1.95rem)',
                margin: '12px 0 6px',
              }}
            >
              {activeTicket.title}
            </h1>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
                fontSize: '0.9rem',
                fontWeight: 700,
                color: 'var(--ink-muted)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Clock size={15} aria-hidden="true" />
                Время: {formatTimer(spentSec)}
              </span>
              <span>Максимум: 100 баллов</span>
            </div>
          </div>

          <div
            style={{
              padding: '12px 16px',
              borderRadius: '6px',
              border: `2.5px solid ${grade.border}`,
              background: grade.bg,
              color: grade.color,
              textAlign: 'center',
              minWidth: '150px',
            }}
          >
            <div style={{ fontSize: '1.65rem', fontWeight: 900, lineHeight: 1.05 }}>
              {finalScore}/100
            </div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '0.88rem',
                fontWeight: 800,
                marginTop: '4px',
              }}
            >
              <Award size={15} aria-hidden="true" />
              <span>{grade.label}</span>
            </div>
          </div>
        </div>

        {/* Duel Verdict */}
        {isDuelTicket && challenge && (
          <div
            style={{
              marginTop: '16px',
              padding: '13px 15px',
              borderRadius: '6px',
              border: `2.5px solid ${wonDuel ? 'var(--mint-ink)' : 'var(--red)'}`,
              background: wonDuel ? '#dff9ee' : '#fff1f0',
              color: wonDuel ? 'var(--mint-ink)' : '#b42318',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                flexWrap: 'wrap',
                marginBottom: '6px',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontWeight: 900,
                  fontSize: '0.96rem',
                }}
              >
                <Swords size={17} aria-hidden="true" />
                <span>
                  {wonDuel
                    ? 'Победа в дуэли!'
                    : 'Соперник устоял'}
                </span>
              </span>

              <span
                style={{
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: '4px',
                  background: '#ffffff',
                  border: `1.5px solid ${wonDuel ? 'var(--mint-ink)' : 'var(--red)'}`,
                }}
              >
                {challenge.fromName ? `Против: ${challenge.fromName}` : 'Дуэль РК'}
              </span>
            </div>

            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--ink)' }}>
              Ты: <strong>{finalScore}/100</strong> за <strong>{formatTimer(spentSec)}</strong> vs
              Соперник: <strong>{challenge.targetScore}/100</strong> за{' '}
              <strong>{formatTimer(challenge.targetTimeSec)}</strong>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            marginTop: '16px',
            marginBottom: '20px',
          }}
        >
          <button
            type="button"
            className="eng-btn eng-btn--yellow"
            style={{ padding: '11px 16px', fontSize: '0.9rem' }}
            onClick={handleChallengeFriend}
          >
            <Swords size={16} aria-hidden="true" />
            <span>Бросить вызов другу</span>
          </button>

          <button
            type="button"
            className="eng-btn eng-btn--primary"
            style={{ padding: '11px 16px', fontSize: '0.9rem' }}
            onClick={handleShareResult}
          >
            <Send size={16} aria-hidden="true" />
            <span>Поделиться в Telegram</span>
          </button>

          <button
            type="button"
            className="eng-btn eng-btn--mint"
            style={{ padding: '11px 16px', fontSize: '0.9rem' }}
            onClick={() => startTicket(activeTicket)}
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span>Пройти ещё раз</span>
          </button>

          <button
            type="button"
            className="eng-btn eng-btn--paper"
            style={{ padding: '11px 16px', fontSize: '0.9rem' }}
            onClick={() => {
              playTone('click');
              hapticFeedback('light');
              setMode('list');
              setActiveTicket(null);
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>К списку билетов</span>
          </button>
        </div>

        {shareNote && (
          <div
            style={{
              marginBottom: '16px',
              padding: '9px 12px',
              borderRadius: '5px',
              background: '#dff9ee',
              border: '1.5px solid var(--mint-ink)',
              color: 'var(--mint-ink)',
              fontSize: '0.86rem',
              fontWeight: 700,
            }}
          >
            {shareNote}
          </div>
        )}

        {/* Per-Question Review */}
        <h2 style={{ margin: '0 0 12px', fontSize: '1.05rem', fontWeight: 800 }}>
          Разбор по частям билета
        </h2>

        <div style={{ display: 'grid', gap: '12px', minWidth: 0 }}>
          {activeTicket.questions.map((q, idx) => {
            const pickedId = answers[q.id];
            const pickedOpt = q.options.find((o) => o.id === pickedId);
            const correctOpt = q.options.find((o) => o.isCorrect);
            const isCorrect = Boolean(pickedOpt?.isCorrect);

            return (
              <div
                key={q.id}
                style={{
                  padding: '14px',
                  borderRadius: '6px',
                  border: `2px solid ${isCorrect ? 'var(--mint-ink)' : 'var(--red)'}`,
                  background: isCorrect ? '#f3fdf8' : '#fff6f5',
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    flexWrap: 'wrap',
                    marginBottom: '8px',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontWeight: 800,
                      fontSize: '0.92rem',
                      color: isCorrect ? 'var(--mint-ink)' : '#b42318',
                    }}
                  >
                    {isCorrect ? (
                      <CheckCircle2 size={17} aria-hidden="true" />
                    ) : (
                      <XCircle size={17} aria-hidden="true" />
                    )}
                    <span>
                      {idx + 1}. {q.partLabel}
                    </span>
                  </span>

                  <span
                    style={{
                      fontSize: '0.8rem',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '4px',
                      background: '#ffffff',
                      border: '1.5px solid var(--border-dark)',
                    }}
                  >
                    {isCorrect ? q.points : 0}/{q.points} б.
                  </span>
                </div>

                <p style={{ margin: '0 0 8px', fontSize: '0.9rem', fontWeight: 700 }}>
                  {q.prompt}
                </p>

                {q.promptTex && (
                  <div
                    style={{
                      background: '#ffffff',
                      border: '1.5px solid #c7d5eb',
                      borderRadius: '5px',
                      padding: '7px 10px',
                      marginBottom: '10px',
                      minWidth: 0,
                    }}
                  >
                    <MathTex tex={q.promptTex} display />
                  </div>
                )}

                <div
                  style={{
                    display: 'grid',
                    gap: '6px',
                    fontSize: '0.86rem',
                    marginBottom: '10px',
                  }}
                >
                  <div>
                    <strong>Твой ответ: </strong>
                    {pickedOpt ? (
                      pickedOpt.tex ? (
                        <MathTex tex={pickedOpt.tex} />
                      ) : (
                        <span>{pickedOpt.label}</span>
                      )
                    ) : (
                      <span style={{ color: '#b42318', fontWeight: 700 }}>
                        Ответ не выбран
                      </span>
                    )}
                  </div>

                  {!isCorrect && correctOpt && (
                    <div>
                      <strong>Правильный ответ: </strong>
                      {correctOpt.tex ? (
                        <MathTex tex={correctOpt.tex} />
                      ) : (
                        <span>{correctOpt.label}</span>
                      )}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    padding: '9px 11px',
                    background: '#ffffff',
                    border: '1.5px solid #c7d5eb',
                    borderRadius: '5px',
                    fontSize: '0.86rem',
                    lineHeight: 1.45,
                  }}
                >
                  <strong>Разбор: </strong>
                  <span>{q.explanation}</span>
                </div>

                {(q.linkedTheoryId || q.linkedDebugCaseId) && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '8px',
                      marginTop: '10px',
                    }}
                  >
                    {q.linkedTheoryId && (
                      <button
                        type="button"
                        className="eng-btn eng-btn--yellow"
                        style={{ padding: '8px 12px', fontSize: '0.82rem' }}
                        onClick={() => {
                          playTone('click');
                          hapticFeedback('light');
                          onNavigate(`#/theory/${q.linkedTheoryId}`);
                        }}
                      >
                        <BookOpen size={15} aria-hidden="true" />
                        <span>Повторить теорию</span>
                      </button>
                    )}

                    {q.linkedDebugCaseId && (
                      <button
                        type="button"
                        className="eng-btn eng-btn--primary"
                        style={{ padding: '8px 12px', fontSize: '0.82rem' }}
                        onClick={() => {
                          playTone('click');
                          hapticFeedback('medium');
                          onNavigate(`#/debug/${q.linkedDebugCaseId}`);
                        }}
                      >
                        <Crosshair size={15} aria-hidden="true" />
                        <span>Открыть в дебаггере</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
