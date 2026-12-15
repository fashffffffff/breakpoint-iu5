import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  RotateCcw,
  Send,
  ShieldCheck,
  Trophy,
  Zap,
} from 'lucide-react';
import { MathTex } from '../components/MathTex';
import { ALL_CASES, BLITZ_CASE_IDS, getCaseById } from '../data';
import type { DebugCase, PatchOption, ProofStep } from '../data/types';
import { playTone } from '../platform/sound';
import {
  getBestBlitzScore,
  saveBestBlitzScore,
  type BlitzBestScore,
} from '../platform/storage';
import { hapticFeedback, shareToTelegram } from '../platform/telegram';

interface BlitzPageProps {
  onMarkSolved: (caseId: string) => void;
  onNavigate: (hash: string) => void;
}

type BlitzState = 'intro' | 'playing' | 'finished';
type RoundPhase = 'find-bug' | 'pick-patch';

interface CaseBreakdown {
  caseId: string;
  title: string;
  stepMistakes: number;
  patchMistakes: number;
}

function formatDuration(ms: number): string {
  const safe = Math.max(0, ms);
  const totalTenths = Math.floor(safe / 100);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${tenths}`;
}

export function BlitzPage({ onMarkSolved, onNavigate }: BlitzPageProps) {
  const blitzCases: DebugCase[] = useMemo(() => {
    const picked = BLITZ_CASE_IDS.map((id) => getCaseById(id)).filter(
      (c): c is DebugCase => Boolean(c)
    );
    return picked.length > 0 ? picked : ALL_CASES.slice(0, 3);
  }, []);

  const [state, setState] = useState<BlitzState>('intro');
  const [bestScore, setBestScore] = useState<BlitzBestScore | null>(() =>
    getBestBlitzScore()
  );

  const [roundIdx, setRoundIdx] = useState(0);
  const [phase, setPhase] = useState<RoundPhase>('find-bug');
  const [startTs, setStartTs] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);

  const [wrongStepHint, setWrongStepHint] = useState<string | null>(null);
  const [wrongPatchFeedback, setWrongPatchFeedback] = useState<string | null>(null);
  const [clickedWrongSteps, setClickedWrongSteps] = useState<string[]>([]);
  const [clickedWrongPatches, setClickedWrongPatches] = useState<string[]>([]);

  const [curStepMistakes, setCurStepMistakes] = useState(0);
  const [curPatchMistakes, setCurPatchMistakes] = useState(0);
  const [breakdowns, setBreakdowns] = useState<CaseBreakdown[]>([]);
  const [finalScore, setFinalScore] = useState(0);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    if (state !== 'playing') return;
    const id = window.setInterval(() => {
      setElapsedMs(Date.now() - startTs);
    }, 100);
    return () => window.clearInterval(id);
  }, [state, startTs]);

  const currentCase = blitzCases[roundIdx];

  const startBlitz = () => {
    playTone('click');
    hapticFeedback('medium');
    setRoundIdx(0);
    setPhase('find-bug');
    setWrongStepHint(null);
    setWrongPatchFeedback(null);
    setClickedWrongSteps([]);
    setClickedWrongPatches([]);
    setCurStepMistakes(0);
    setCurPatchMistakes(0);
    setBreakdowns([]);
    setShareNote(null);
    const now = Date.now();
    setStartTs(now);
    setElapsedMs(0);
    setState('playing');
  };

  const handleStepClick = (step: ProofStep) => {
    if (!currentCase || phase !== 'find-bug') return;

    if (step.isBug) {
      playTone('bug');
      hapticFeedback('medium');
      setWrongStepHint(null);
      setPhase('pick-patch');
      return;
    }

    playTone('error');
    hapticFeedback('error');
    setCurStepMistakes((m) => m + 1);
    setClickedWrongSteps((prev) =>
      prev.includes(step.id) ? prev : [...prev, step.id]
    );
    setWrongStepHint(
      step.wrongClickHint ??
        'Этот шаг корректен. Ищи подмену в другой строке.'
    );
  };

  const handlePatchClick = (patch: PatchOption) => {
    if (!currentCase || phase !== 'pick-patch') return;

    if (!patch.isCorrect) {
      playTone('error');
      hapticFeedback('error');
      setCurPatchMistakes((m) => m + 1);
      setClickedWrongPatches((prev) =>
        prev.includes(patch.id) ? prev : [...prev, patch.id]
      );
      setWrongPatchFeedback(patch.feedback);
      return;
    }

    playTone('patch');
    hapticFeedback('success');
    onMarkSolved(currentCase.id);

    const nextBreakdowns: CaseBreakdown[] = [
      ...breakdowns,
      {
        caseId: currentCase.id,
        title: currentCase.title,
        stepMistakes: curStepMistakes,
        patchMistakes: curPatchMistakes,
      },
    ];

    if (roundIdx + 1 < blitzCases.length) {
      setBreakdowns(nextBreakdowns);
      setRoundIdx((i) => i + 1);
      setPhase('find-bug');
      setWrongStepHint(null);
      setWrongPatchFeedback(null);
      setClickedWrongSteps([]);
      setClickedWrongPatches([]);
      setCurStepMistakes(0);
      setCurPatchMistakes(0);
      return;
    }

    // Finished all 3 cases
    const totalMs = Date.now() - startTs;
    setElapsedMs(totalMs);
    setBreakdowns(nextBreakdowns);

    const totalMistakes = nextBreakdowns.reduce(
      (sum, b) => sum + b.stepMistakes + b.patchMistakes,
      0
    );
    const totalSec = Math.floor(totalMs / 1000);
    const computedScore = Math.max(100, 1000 - totalMistakes * 95 - totalSec * 3);
    setFinalScore(computedScore);

    const updatedBest = saveBestBlitzScore({
      score: computedScore,
      timeMs: totalMs,
      mistakes: totalMistakes,
      updatedAt: Date.now(),
    });
    setBestScore(updatedBest);
    setState('finished');
  };

  const totalMistakes = breakdowns.reduce(
    (sum, b) => sum + b.stepMistakes + b.patchMistakes,
    0
  );
  const minRequiredActions = blitzCases.length * 2;
  const accuracyPct = Math.round(
    (minRequiredActions / Math.max(1, minRequiredActions + totalMistakes)) * 100
  );

  const handleShareResult = async () => {
    playTone('click');
    hapticFeedback('light');
    const url = `${window.location.origin}${window.location.pathname}#/blitz`;
    const text = `Я прошёл РК-Спидран в БРЕЙКПОИНТ за ${formatDuration(elapsedMs)} с точностью ${accuracyPct}% (${finalScore} очков). Попробуешь быстрее?`;
    const res = await shareToTelegram(text, url);
    if (res === 'clipboard') {
      setShareNote('Результат скопирован в буфер обмена');
    } else if (res === 'window' || res === 'telegram') {
      setShareNote('Открыто окно отправки в Telegram');
    }
  };

  if (state === 'intro') {
    return (
      <div style={{ maxWidth: '720px', margin: '0 auto' }}>
        <div className="paper-sheet" style={{ padding: '24px' }}>
          <span className="marker-sticker">ТРЕНАЖЁР ПЕРЕД РК</span>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.5rem, 3.6vw, 2.2rem)',
              margin: '14px 0 8px',
            }}
          >
            РК-Спидран: 3 кейса подряд
          </h1>
          <p style={{ margin: '0 0 16px', color: 'var(--ink-muted)', fontSize: '0.98rem' }}>
            Быстрая проверка перед контрольной: найди ошибочный шаг и реши, как его
            исправить, в трёх самых коварных задачах семестра.
          </p>

          <div
            style={{
              display: 'grid',
              gap: '8px',
              marginBottom: '18px',
              padding: '12px 14px',
              background: 'var(--paper-alt)',
              border: '2px solid var(--border-dark)',
              borderRadius: '5px',
            }}
          >
            {blitzCases.map((c, idx) => (
              <div
                key={c.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  fontSize: '0.9rem',
                }}
              >
                <span>
                  <strong>0{idx + 1}.</strong> {c.title}
                </span>
                <span
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    color: 'var(--ink-muted)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {c.subject === 'math' ? 'МАТАН' : 'ФИЗИКА'}
                </span>
              </div>
            ))}
          </div>

          {bestScore && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 14px',
                marginBottom: '18px',
                background: '#fff8d6',
                border: '2px solid var(--border-dark)',
                borderRadius: '5px',
                fontSize: '0.88rem',
                fontWeight: 700,
              }}
            >
              <Trophy size={18} style={{ color: '#b45309', flexShrink: 0 }} aria-hidden="true" />
              <span>
                Личный рекорд: {bestScore.score} очков · {formatDuration(bestScore.timeMs)} ·{' '}
                ошибок: {bestScore.mistakes}
              </span>
            </div>
          )}

          <button
            type="button"
            className="eng-btn eng-btn--primary"
            style={{ width: '100%' }}
            onClick={startBlitz}
          >
            <Zap size={18} aria-hidden="true" />
            <span>Старт спидрана</span>
          </button>
        </div>
      </div>
    );
  }

  if (state === 'finished') {
    return (
      <div style={{ maxWidth: '780px', margin: '0 auto' }}>
        <div className="paper-sheet" style={{ padding: '24px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <span className="patched-stamp">СПИДРАН ПРОЙДЕН</span>
            <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--ink-muted)' }}>
              {blitzCases.length} из {blitzCases.length} ошибок разобрано
            </span>
          </div>

          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.6rem, 3.6vw, 2.3rem)',
              margin: '14px 0 14px',
            }}
          >
            {finalScore} очков
          </h1>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '10px',
              marginBottom: '18px',
            }}
          >
            <div
              style={{
                padding: '12px',
                background: 'var(--paper-alt)',
                border: '2px solid var(--border-dark)',
                borderRadius: '5px',
              }}
            >
              <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', fontWeight: 700 }}>
                ВРЕМЯ
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800 }}>
                {formatDuration(elapsedMs)}
              </div>
            </div>

            <div
              style={{
                padding: '12px',
                background: 'var(--paper-alt)',
                border: '2px solid var(--border-dark)',
                borderRadius: '5px',
              }}
            >
              <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', fontWeight: 700 }}>
                ТОЧНОСТЬ
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--mint-ink)' }}>
                {accuracyPct}%
              </div>
            </div>

            <div
              style={{
                padding: '12px',
                background: 'var(--paper-alt)',
                border: '2px solid var(--border-dark)',
                borderRadius: '5px',
              }}
            >
              <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', fontWeight: 700 }}>
                ПРОМАХОВ
              </div>
              <div
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 800,
                  color: totalMistakes === 0 ? 'var(--mint-ink)' : 'var(--red)',
                }}
              >
                {totalMistakes}
              </div>
            </div>
          </div>

          <h2 style={{ fontSize: '1rem', fontWeight: 800, margin: '0 0 8px' }}>
            Разбор по кейсам и шпаргалка к РК
          </h2>
          <div style={{ display: 'grid', gap: '10px', marginBottom: '18px' }}>
            {breakdowns.map((item, idx) => {
              const fullCase = blitzCases[idx];
              const cleanRun = item.stepMistakes === 0 && item.patchMistakes === 0;
              return (
                <div
                  key={item.caseId}
                  style={{
                    padding: '12px',
                    background: '#ffffff',
                    border: '2px solid var(--border-dark)',
                    borderRadius: '5px',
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
                    <strong>
                      0{idx + 1}. {item.title}
                    </strong>
                    <span
                      style={{
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        color: cleanRun ? 'var(--mint-ink)' : '#b45309',
                      }}
                    >
                      {cleanRun
                        ? 'Без единого промаха'
                        : `Промахи: шаги ${item.stepMistakes}, исправления ${item.patchMistakes}`}
                    </span>
                  </div>
                  {fullCase && (
                    <div
                      style={{
                        fontSize: '0.84rem',
                        color: 'var(--ink-muted)',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '6px',
                      }}
                    >
                      <ShieldCheck
                        size={15}
                        style={{ color: 'var(--mint-ink)', flexShrink: 0, marginTop: '2px' }}
                        aria-hidden="true"
                      />
                      <span>{fullCase.rkRule}</span>
                    </div>
                  )}
                  <div style={{ marginTop: '8px' }}>
                    <button
                      type="button"
                      className="bp-icon-btn"
                      style={{
                        background: 'var(--paper-alt)',
                        color: 'var(--ink)',
                        height: '30px',
                        fontSize: '0.76rem',
                      }}
                      onClick={() => onNavigate(`#/debug/${item.caseId}`)}
                    >
                      <span>Покрутить на осциллографе</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="eng-btn eng-btn--yellow"
              style={{ flex: '1 1 210px' }}
              onClick={() => {
                void handleShareResult();
              }}
            >
              <Send size={16} aria-hidden="true" />
              <span>Поделиться результатом в Telegram</span>
            </button>

            <button
              type="button"
              className="eng-btn eng-btn--mint"
              style={{ flex: '1 1 160px' }}
              onClick={startBlitz}
            >
              <RotateCcw size={16} aria-hidden="true" />
              <span>Пройти ещё раз</span>
            </button>
          </div>

          {shareNote && (
            <div
              role="status"
              style={{
                marginTop: '10px',
                fontSize: '0.84rem',
                fontWeight: 700,
                color: 'var(--mint-ink)',
              }}
            >
              {shareNote}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Playing state
  if (!currentCase) return null;

  const bugStep = currentCase.steps.find((s) => s.isBug);

  return (
    <div style={{ maxWidth: '780px', margin: '0 auto' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          marginBottom: '12px',
          padding: '10px 14px',
          background: 'rgba(9, 23, 46, 0.9)',
          border: '2px solid var(--border-dark)',
          borderRadius: '6px',
          boxShadow: 'var(--shadow-hard-sm)',
        }}
      >
        <div style={{ fontWeight: 800, fontSize: '0.94rem' }}>
          Кейс {roundIdx + 1} из {blitzCases.length}:{' '}
          <span style={{ color: 'var(--yellow)' }}>{currentCase.shortTag}</span>
        </div>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontFamily: 'var(--font-display)',
            fontSize: '1rem',
            color: 'var(--mint)',
          }}
        >
          <Clock size={16} aria-hidden="true" />
          <span>{formatDuration(elapsedMs)}</span>
        </div>
      </div>

      <div className="paper-sheet paper-sheet--ruled">
        <div className="proof-sheet-head">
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
            <span style={{ fontWeight: 800, fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              {currentCase.title}
            </span>
            <span
              style={{
                fontSize: '0.74rem',
                fontWeight: 800,
                padding: '3px 9px',
                borderRadius: '4px',
                border: '1.5px solid var(--border-dark)',
                background: phase === 'find-bug' ? 'var(--yellow)' : 'var(--red)',
                color: phase === 'find-bug' ? 'var(--ink)' : '#ffffff',
              }}
            >
              {phase === 'find-bug' ? 'РАУНД 1/2: НАЙДИ ОШИБКУ' : 'РАУНД 2/2: ИСПРАВЬ ОШИБКУ'}
            </span>
          </div>

          <p style={{ margin: '0 0 8px', fontWeight: 700 }}>{currentCase.problemText}</p>
          <div
            style={{
              background: '#ffffff',
              border: '1.5px solid #c7d5eb',
              borderRadius: '4px',
              padding: '8px 12px',
            }}
          >
            <MathTex tex={currentCase.problemTex} display />
          </div>
        </div>

        {phase === 'find-bug' ? (
          <div className="step-list">
            {currentCase.steps.map((step) => {
              const isWrong = clickedWrongSteps.includes(step.id);
              return (
                <button
                  key={step.id}
                  type="button"
                  className={isWrong ? 'step-row step-row--selected-wrong' : 'step-row'}
                  onClick={() => handleStepClick(step)}
                >
                  <div className="step-gutter">
                    <span>0{step.stepNumber}</span>
                    <span className="gutter-dot" aria-hidden="true" />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, fontSize: '0.84rem', marginBottom: '4px' }}>
                      {step.title}
                    </div>
                    <MathTex tex={step.tex} />
                  </div>
                </button>
              );
            })}

            {wrongStepHint && (
              <div
                role="alert"
                style={{
                  padding: '10px 12px',
                  background: '#fff4dc',
                  border: '2px solid var(--amber)',
                  borderRadius: '4px',
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                }}
              >
                <AlertTriangle
                  size={16}
                  style={{ color: '#b45309', flexShrink: 0, marginTop: '2px' }}
                  aria-hidden="true"
                />
                <span>{wrongStepHint}</span>
              </div>
            )}
          </div>
        ) : (
          <div style={{ padding: '14px 16px 18px' }}>
            <div
              style={{
                padding: '10px 12px',
                background: '#ffe8e6',
                border: '2px solid var(--red)',
                borderRadius: '4px',
                marginBottom: '12px',
                fontSize: '0.86rem',
              }}
            >
              <strong style={{ color: '#b42318' }}>
                Брейкпоинт на шаге {bugStep?.stepNumber ?? '?'}:
              </strong>{' '}
              {bugStep?.bugRevealTitle ?? currentCase.bugSummary}
            </div>

            <div style={{ fontWeight: 800, fontSize: '0.9rem', marginBottom: '8px' }}>
              Как исправить этот шаг?
            </div>

            <div className="patch-list">
              {currentCase.patches.map((patch) => {
                const isWrong = clickedWrongPatches.includes(patch.id);
                return (
                  <button
                    key={patch.id}
                    type="button"
                    className={isWrong ? 'patch-card patch-card--wrong' : 'patch-card'}
                    onClick={() => handlePatchClick(patch)}
                  >
                    <div style={{ fontWeight: 800, fontSize: '0.84rem', marginBottom: '4px' }}>
                      {patch.label}
                    </div>
                    <MathTex tex={patch.tex} />
                  </button>
                );
              })}
            </div>

            {wrongPatchFeedback && (
              <div
                role="alert"
                style={{
                  marginTop: '10px',
                  padding: '10px 12px',
                  background: '#ffe8e6',
                  border: '2px solid var(--red)',
                  borderRadius: '4px',
                  fontSize: '0.85rem',
                }}
              >
                {wrongPatchFeedback}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
