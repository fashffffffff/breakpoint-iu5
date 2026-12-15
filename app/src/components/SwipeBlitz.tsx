import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  RotateCcw,
  Send,
  ShieldAlert,
  XCircle,
  Zap,
} from 'lucide-react';
import { SWIPE_CARDS, type SwipeCard } from '../data/swipeCards';
import type { Subject } from '../data/types';
import { playTone } from '../platform/sound';
import { hapticFeedback, shareToTelegram } from '../platform/telegram';
import { MathTex } from './MathTex';

const BLITZ_DURATION_SEC = 60;
const SWIPE_COMMIT_PX = 75;
const STAMP_THRESHOLD_PX = 24;

interface FeedbackEntry {
  wasCorrect: boolean;
  card: SwipeCard;
  pointsEarned: number;
}

function shuffleCards(cards: SwipeCard[]): SwipeCard[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function buildDeck(subjectFilter: 'all' | Subject): SwipeCard[] {
  const filtered =
    subjectFilter === 'all'
      ? SWIPE_CARDS
      : SWIPE_CARDS.filter((card) => card.subject === subjectFilter);
  return shuffleCards(filtered);
}

function formatBlitzTimer(totalSec: number): string {
  const safe = Math.max(0, Math.min(BLITZ_DURATION_SEC, Math.floor(totalSec)));
  return `00:${String(safe).padStart(2, '0')}`;
}

export function SwipeBlitz({ subjectFilter }: { subjectFilter: 'all' | Subject }) {
  const [deck, setDeck] = useState<SwipeCard[]>(() => buildDeck(subjectFilter));
  const [cardIdx, setCardIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(BLITZ_DURATION_SEC);
  const [hasStarted, setHasStarted] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [lastFeedback, setLastFeedback] = useState<FeedbackEntry | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);

  const activePointerIdRef = useRef<number | null>(null);
  const startXRef = useRef(0);
  const deadlineTsRef = useRef(0);

  const resetBlitz = useCallback((filter: 'all' | Subject) => {
    setDeck(buildDeck(filter));
    setCardIdx(0);
    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setCorrectCount(0);
    setAnsweredCount(0);
    setTimeLeft(BLITZ_DURATION_SEC);
    setHasStarted(false);
    setIsFinished(false);
    setDragX(0);
    setIsDragging(false);
    setLastFeedback(null);
    setShareNote(null);
    activePointerIdRef.current = null;
    deadlineTsRef.current = 0;
  }, []);

  useEffect(() => {
    resetBlitz(subjectFilter);
  }, [subjectFilter, resetBlitz]);

  useEffect(() => {
    if (!hasStarted || isFinished) return;

    const tick = () => {
      const left = Math.max(0, Math.ceil((deadlineTsRef.current - Date.now()) / 1000));
      setTimeLeft(left);
      if (left <= 0) {
        setIsFinished(true);
        setIsDragging(false);
        setDragX(0);
        activePointerIdRef.current = null;
        playTone('click');
        hapticFeedback('medium');
      }
    };

    tick();
    const timerId = window.setInterval(tick, 200);
    return () => window.clearInterval(timerId);
  }, [hasStarted, isFinished]);

  const currentCard: SwipeCard | undefined = deck[cardIdx];
  const nextCard: SwipeCard | undefined = deck[cardIdx + 1];

  const handleAnswer = useCallback(
    (userSaysTrap: boolean) => {
      if (isFinished || !currentCard) return;

      if (!hasStarted) {
        deadlineTsRef.current = Date.now() + BLITZ_DURATION_SEC * 1000;
        setHasStarted(true);
      }

      const wasCorrect = userSaysTrap === currentCard.isTrap;
      const pointsEarned = wasCorrect ? 10 + streak * 2 : 0;
      const nextStreak = wasCorrect ? streak + 1 : 0;

      setScore((prev) => prev + pointsEarned);
      setStreak(nextStreak);
      setMaxStreak((prev) => Math.max(prev, nextStreak));
      setCorrectCount((prev) => prev + (wasCorrect ? 1 : 0));
      setAnsweredCount((prev) => prev + 1);
      setLastFeedback({
        wasCorrect,
        card: currentCard,
        pointsEarned,
      });

      if (wasCorrect) {
        playTone('patch');
        hapticFeedback('success');
      } else {
        playTone('error');
        hapticFeedback('error');
      }

      setDragX(0);
      setIsDragging(false);
      activePointerIdRef.current = null;

      const nextIdx = cardIdx + 1;
      setCardIdx(nextIdx);
      if (nextIdx >= deck.length) {
        setIsFinished(true);
      }
    },
    [cardIdx, currentCard, deck.length, hasStarted, isFinished, streak]
  );

  const handleAnswerRef = useRef(handleAnswer);
  handleAnswerRef.current = handleAnswer;

  useEffect(() => {
    if (isFinished || !currentCard) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (
        e.target instanceof HTMLElement &&
        (e.target.tagName === 'INPUT' ||
          e.target.tagName === 'TEXTAREA' ||
          e.target.tagName === 'SELECT' ||
          e.target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleAnswerRef.current(true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleAnswerRef.current(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFinished, currentCard]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isFinished || !currentCard) return;
    if (activePointerIdRef.current !== null) return;

    activePointerIdRef.current = e.pointerId;
    startXRef.current = e.clientX;
    setIsDragging(true);
    setDragX(0);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors in unsupported environments
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    setDragX(e.clientX - startXRef.current);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    const deltaX = e.clientX - startXRef.current;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    activePointerIdRef.current = null;
    setIsDragging(false);

    if (Math.abs(deltaX) >= SWIPE_COMMIT_PX) {
      handleAnswer(deltaX < 0);
    } else {
      setDragX(0);
    }
  };

  const handlePointerCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    setIsDragging(false);
    setDragX(0);
  };

  const handleShareBlitz = async () => {
    playTone('click');
    hapticFeedback('light');
    const url = `${window.location.origin}${window.location.pathname}#/practice?tab=blitz`;
    const text = `Мой результат в «Блиц-свайп» БРЕЙКПОИНТ: ${score} очков (${correctCount}/${answeredCount} верно, макс. серия x${maxStreak})!`;
    const res = await shareToTelegram(text, url);
    if (res === 'clipboard') {
      setShareNote('Результат скопирован в буфер обмена');
    } else if (res === 'window' || res === 'telegram') {
      setShareNote('Открыто окно отправки в Telegram');
    }
  };

  const isLowTime = timeLeft < 10;
  const accuracyPct =
    answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  return (
    <div style={{ maxWidth: '720px', margin: '0 auto', minWidth: 0 }}>
      {/* HUD Row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
          padding: '12px 14px',
          marginBottom: '16px',
          background: 'rgba(9, 23, 46, 0.92)',
          border: '2px solid var(--border-dark)',
          borderRadius: '6px',
          boxShadow: 'var(--shadow-hard)',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 11px',
            borderRadius: '5px',
            border: '2px solid var(--border-dark)',
            background: isLowTime ? 'var(--red)' : 'var(--bg-cobalt-elevated)',
            color: '#ffffff',
            fontWeight: 800,
            fontSize: '0.96rem',
            fontVariantNumeric: 'tabular-nums',
          }}
          aria-live="polite"
        >
          <Clock size={16} aria-hidden="true" />
          <span>{formatBlitzTimer(timeLeft)}</span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            fontSize: '0.86rem',
            fontWeight: 800,
          }}
        >
          <span
            style={{
              padding: '5px 10px',
              borderRadius: '4px',
              border: '1.5px solid var(--border-dark)',
              background: 'var(--bg-cobalt-elevated)',
              color: 'var(--text-light)',
            }}
          >
            Счёт: <span style={{ color: 'var(--yellow)' }}>{score}</span>
          </span>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '5px 10px',
              borderRadius: '4px',
              border: '1.5px solid var(--border-dark)',
              background: streak >= 2 ? 'var(--mint)' : 'var(--bg-cobalt-elevated)',
              color: streak >= 2 ? 'var(--ink)' : 'var(--text-light)',
            }}
          >
            <Flame size={14} aria-hidden="true" />
            <span>Серия: x{streak}</span>
          </span>

          <span
            style={{
              padding: '5px 10px',
              borderRadius: '4px',
              border: '1.5px solid var(--border-dark)',
              background: 'var(--bg-cobalt-elevated)',
              color: 'var(--text-light-muted)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            Карта {deck.length > 0 ? Math.min(cardIdx + 1, deck.length) : 0}/{deck.length}
          </span>
        </div>
      </div>

      {/* PLAYING OR FINISHED */}
      {!isFinished && currentCard ? (
        <div style={{ minWidth: 0 }}>
          {/* Card Deck Stack */}
          <div style={{ position: 'relative', marginBottom: '16px', minWidth: 0 }}>
            {nextCard && (
              <div
                className="paper-sheet"
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  transform: 'scale(0.96) translateY(10px)',
                  opacity: 0.55,
                  pointerEvents: 'none',
                  background: 'var(--paper-alt)',
                }}
              />
            )}

            <div
              className="paper-sheet"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
              style={{
                position: 'relative',
                padding: '20px',
                minHeight: '260px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '14px',
                touchAction: 'pan-y',
                userSelect: 'none',
                cursor: isDragging ? 'grabbing' : 'grab',
                transform: `translate3d(${dragX}px, ${Math.abs(dragX) * 0.06}px, 0) rotate(${dragX * 0.055}deg)`,
                transition: isDragging
                  ? 'none'
                  : 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
                minWidth: 0,
              }}
            >
              {/* Dynamic Swipe Stamp Overlay */}
              {dragX > STAMP_THRESHOLD_PX && (
                <div
                  style={{
                    position: 'absolute',
                    top: '18px',
                    left: '18px',
                    padding: '6px 14px',
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.05rem',
                    color: 'var(--mint-ink)',
                    background: 'rgba(24, 224, 155, 0.22)',
                    border: '3px solid var(--mint-ink)',
                    borderRadius: '6px',
                    transform: 'rotate(-10deg)',
                    pointerEvents: 'none',
                    zIndex: 5,
                  }}
                >
                  ВЕРНО
                </div>
              )}

              {dragX < -STAMP_THRESHOLD_PX && (
                <div
                  style={{
                    position: 'absolute',
                    top: '18px',
                    right: '18px',
                    padding: '6px 14px',
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.05rem',
                    color: '#b42318',
                    background: 'rgba(240, 68, 56, 0.18)',
                    border: '3px solid var(--red)',
                    borderRadius: '6px',
                    transform: 'rotate(10deg)',
                    pointerEvents: 'none',
                    zIndex: 5,
                  }}
                >
                  ЛОВУШКА!
                </div>
              )}

              {/* Card Meta */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  flexWrap: 'wrap',
                  paddingBottom: '10px',
                  borderBottom: '2px solid var(--border-dark)',
                }}
              >
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    padding: '3px 8px',
                    borderRadius: '4px',
                    border: '1.5px solid var(--border-dark)',
                    background:
                      currentCard.subject === 'math' ? 'var(--bg-cobalt)' : 'var(--yellow)',
                    color: currentCard.subject === 'math' ? 'var(--paper)' : 'var(--ink)',
                  }}
                >
                  {currentCard.subject === 'math' ? 'МАТАН' : 'ФИЗИКА'}
                </span>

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
                  {currentCard.rkTag}
                </span>
              </div>

              {/* Statement & Formula */}
              <div style={{ minWidth: 0 }}>
                <p
                  style={{
                    margin: '0 0 12px',
                    fontSize: 'clamp(1rem, 2.3vw, 1.14rem)',
                    fontWeight: 700,
                    lineHeight: 1.45,
                    color: 'var(--ink)',
                  }}
                >
                  {currentCard.statement}
                </p>

                {currentCard.tex && (
                  <div
                    style={{
                      background: 'var(--paper-alt)',
                      border: '2px solid var(--border-dark)',
                      borderRadius: '6px',
                      padding: '10px 14px',
                      minWidth: 0,
                    }}
                  >
                    <MathTex tex={currentCard.tex} display />
                  </div>
                )}
              </div>

              {/* Swipe Hint */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  paddingTop: '10px',
                  borderTop: '1.5px dashed #9ab0d1',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  color: 'var(--ink-muted)',
                }}
              >
                <span>← Влево: ловушка</span>
                <span>{hasStarted ? 'Таймер идёт' : 'Таймер стартует с 1-го ответа'}</span>
                <span>Вправо: верно →</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: '12px',
              marginBottom: '14px',
            }}
          >
            <button
              type="button"
              className="eng-btn eng-btn--primary"
              style={{ padding: '13px 16px', fontSize: '0.96rem' }}
              onClick={() => handleAnswer(true)}
            >
              <ArrowLeft size={17} aria-hidden="true" />
              <span>Ловушка</span>
            </button>

            <button
              type="button"
              className="eng-btn eng-btn--mint"
              style={{ padding: '13px 16px', fontSize: '0.96rem' }}
              onClick={() => handleAnswer(false)}
            >
              <span>Верно</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        /* FINISHED RESULT CARD */
        <div className="paper-sheet" style={{ padding: '22px', marginBottom: '14px', minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              paddingBottom: '14px',
              borderBottom: '2px solid var(--border-dark)',
              marginBottom: '16px',
            }}
          >
            <div>
              <span className="marker-sticker">
                {timeLeft <= 0 ? 'ВРЕМЯ ВЫШЛО' : 'КОЛОДА ПРОЙДЕНА'}
              </span>
              <h2
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(1.25rem, 3vw, 1.75rem)',
                  margin: '12px 0 4px',
                }}
              >
                Итог блица
              </h2>
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-muted)' }}>
                {answeredCount === 0
                  ? 'Ни одна карта не открыта. Попробуй серию на 60 секунд.'
                  : `Точность ${accuracyPct}% за ${BLITZ_DURATION_SEC - timeLeft} сек.`}
              </p>
            </div>

            <div
              style={{
                padding: '10px 16px',
                borderRadius: '6px',
                border: '2.5px solid var(--border-dark)',
                background: 'var(--yellow)',
                color: 'var(--ink)',
                textAlign: 'center',
                minWidth: '120px',
              }}
            >
              <div style={{ fontSize: '1.6rem', fontWeight: 900, lineHeight: 1.05 }}>{score}</div>
              <div style={{ fontSize: '0.78rem', fontWeight: 800 }}>очков</div>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: '10px',
              marginBottom: '18px',
            }}
          >
            <div
              style={{
                padding: '10px 12px',
                background: 'var(--paper-alt)',
                border: '1.5px solid var(--border-dark)',
                borderRadius: '5px',
              }}
            >
              <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--ink-muted)' }}>
                ВЕРНЫХ ОТВЕТОВ
              </div>
              <div style={{ fontSize: '1.2rem', fontWeight: 900 }}>
                {correctCount} / {answeredCount}
              </div>
            </div>

            <div
              style={{
                padding: '10px 12px',
                background: 'var(--paper-alt)',
                border: '1.5px solid var(--border-dark)',
                borderRadius: '5px',
              }}
            >
              <div style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--ink-muted)' }}>
                МАКС. СЕРИЯ
              </div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '1.2rem',
                  fontWeight: 900,
                }}
              >
                <Zap size={16} aria-hidden="true" />
                <span>x{maxStreak}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <button
              type="button"
              className="eng-btn eng-btn--yellow"
              style={{ padding: '11px 16px', fontSize: '0.92rem' }}
              onClick={() => {
                playTone('click');
                hapticFeedback('medium');
                resetBlitz(subjectFilter);
              }}
            >
              <RotateCcw size={16} aria-hidden="true" />
              <span>Сыграть ещё 60с</span>
            </button>

            <button
              type="button"
              className="eng-btn eng-btn--primary"
              style={{ padding: '11px 16px', fontSize: '0.92rem' }}
              onClick={handleShareBlitz}
            >
              <Send size={16} aria-hidden="true" />
              <span>Поделиться в Telegram</span>
            </button>
          </div>

          {shareNote && (
            <div
              style={{
                marginTop: '12px',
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
        </div>
      )}

      {/* Last Swipe Explanation Box */}
      {lastFeedback && (
        <div
          className="paper-sheet"
          style={{
            padding: '13px 15px',
            borderColor: lastFeedback.wasCorrect ? 'var(--mint-ink)' : 'var(--red)',
            background: lastFeedback.wasCorrect ? '#f2fdf8' : '#fff5f4',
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
              marginBottom: '6px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 800,
                fontSize: '0.9rem',
                color: lastFeedback.wasCorrect ? 'var(--mint-ink)' : '#b42318',
              }}
            >
              {lastFeedback.wasCorrect ? (
                <CheckCircle2 size={16} aria-hidden="true" />
              ) : (
                <XCircle size={16} aria-hidden="true" />
              )}
              <span>
                {lastFeedback.wasCorrect
                  ? `Точно! +${lastFeedback.pointsEarned} б.`
                  : 'Мимо! Серия сброшена'}
              </span>
            </span>

            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '0.76rem',
                fontWeight: 800,
                padding: '2px 8px',
                borderRadius: '4px',
                border: '1.5px solid var(--border-dark)',
                background: lastFeedback.card.isTrap ? '#ffedd5' : '#dff9ee',
                color: lastFeedback.card.isTrap ? '#9a3412' : 'var(--mint-ink)',
              }}
            >
              {lastFeedback.card.isTrap && <ShieldAlert size={12} aria-hidden="true" />}
              <span>{lastFeedback.card.isTrap ? 'Это ловушка' : 'Утверждение верно'}</span>
            </span>
          </div>

          <div
            style={{
              fontSize: '0.86rem',
              lineHeight: 1.45,
              color: 'var(--ink)',
            }}
          >
            {lastFeedback.card.explanation}
          </div>
        </div>
      )}
    </div>
  );
}
