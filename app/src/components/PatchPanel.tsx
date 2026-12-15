import { ArrowRight, GitBranch, Send, ShieldCheck, Wrench } from 'lucide-react';
import type { DebugCase, PatchOption } from '../data/types';
import { MathTex } from './MathTex';

interface PatchPanelProps {
  debugCase: DebugCase;
  selectedPatchId: string | null;
  wrongPatchIds: string[];
  lastWrongFeedback: string | null;
  isPatched: boolean;
  onSelectPatch: (patchId: string) => void;
  onApplyPatch: () => void;
  onNextCase?: () => void;
  onOpenCrossLink?: (caseId: string) => void;
  onShareTelegram: () => void;
}

export function PatchPanel({
  debugCase,
  selectedPatchId,
  wrongPatchIds,
  lastWrongFeedback,
  isPatched,
  onSelectPatch,
  onApplyPatch,
  onNextCase,
  onOpenCrossLink,
  onShareTelegram,
}: PatchPanelProps) {
  const correctPatch: PatchOption | undefined = debugCase.patches.find(
    (p) => p.isCorrect
  );

  return (
    <div
      className="paper-sheet"
      style={{
        marginTop: '16px',
        padding: '16px',
      }}
      aria-label="Панель исправления формулы"
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            fontWeight: 800,
            fontSize: '0.96rem',
          }}
        >
          <Wrench size={17} aria-hidden="true" />
          <span>{isPatched ? 'Патч применён к модели' : 'Выбери патч для шага'}</span>
        </div>

        {isPatched && <span className="patched-stamp">ПОЧИНЕНО</span>}
      </div>

      <div className="patch-list" role="radiogroup" aria-label="Варианты патча">
        {debugCase.patches.map((patch) => {
          const isChosen = selectedPatchId === patch.id;
          const isWrong = wrongPatchIds.includes(patch.id);
          const isCorrectRevealed = isPatched && patch.isCorrect;

          let cardClass = 'patch-card';
          if (isCorrectRevealed) {
            cardClass += ' patch-card--correct';
          } else if (isWrong) {
            cardClass += ' patch-card--wrong';
            if (isChosen && !isPatched) cardClass += ' patch-card--rechosen';
          } else if (isChosen) {
            cardClass += ' patch-card--chosen';
          }

          return (
            <button
              key={patch.id}
              type="button"
              role="radio"
              aria-checked={isChosen}
              className={cardClass}
              disabled={isPatched}
              onClick={() => onSelectPatch(patch.id)}
            >
              <div
                style={{
                  fontWeight: 800,
                  fontSize: '0.84rem',
                  marginBottom: '4px',
                }}
              >
                {patch.label}
              </div>
              <MathTex tex={patch.tex} />
            </button>
          );
        })}
      </div>

      {!isPatched && lastWrongFeedback && (
        <div
          role="alert"
          style={{
            marginTop: '10px',
            padding: '10px 12px',
            background: '#ffe8e6',
            border: '2px solid var(--red)',
            borderRadius: '4px',
            fontSize: '0.85rem',
            color: 'var(--ink)',
          }}
        >
          {lastWrongFeedback}
        </div>
      )}

      {!isPatched && (
        <div style={{ marginTop: '12px' }}>
          <button
            type="button"
            className="eng-btn eng-btn--primary"
            style={{ width: '100%' }}
            disabled={!selectedPatchId}
            onClick={onApplyPatch}
          >
            Применить патч
          </button>
        </div>
      )}

      {isPatched && (
        <div style={{ marginTop: '12px' }}>
          {correctPatch && (
            <div
              style={{
                padding: '10px 12px',
                background: '#e6fbf2',
                border: '2px solid var(--mint-ink)',
                borderRadius: '4px',
                fontSize: '0.86rem',
                color: 'var(--ink)',
              }}
            >
              {correctPatch.feedback}
            </div>
          )}

          <div className="rk-rule-box">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: 800,
                fontSize: '0.84rem',
                color: 'var(--yellow)',
                marginBottom: '4px',
                textTransform: 'uppercase',
                letterSpacing: '0.03em',
              }}
            >
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Правило выживания на РК</span>
            </div>
            <div style={{ fontSize: '0.9rem', lineHeight: 1.45 }}>
              {debugCase.rkRule}
            </div>
          </div>

          {debugCase.crossLinkCaseId && onOpenCrossLink && (
            <div
              style={{
                marginTop: '12px',
                padding: '11px 12px',
                background: 'var(--paper-alt)',
                border: '2px solid var(--border-dark)',
                borderRadius: '5px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ fontSize: '0.84rem', color: 'var(--ink)' }}>
                <strong>Связь предметов:</strong>{' '}
                {debugCase.crossLinkReason ??
                  'Та же ловушка встречается в соседней дисциплине.'}
              </div>
              <button
                type="button"
                className="eng-btn eng-btn--paper"
                style={{ padding: '9px 14px', fontSize: '0.86rem' }}
                onClick={() => onOpenCrossLink(debugCase.crossLinkCaseId!)}
              >
                <GitBranch size={15} aria-hidden="true" />
                <span>Открыть связный кейс</span>
              </button>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              gap: '10px',
              flexWrap: 'wrap',
              marginTop: '14px',
            }}
          >
            <button
              type="button"
              className="eng-btn eng-btn--yellow"
              style={{ flex: '1 1 180px', padding: '11px 14px', fontSize: '0.9rem' }}
              onClick={onShareTelegram}
            >
              <Send size={15} aria-hidden="true" />
              <span>Вызвать друга в Telegram</span>
            </button>

            {onNextCase && (
              <button
                type="button"
                className="eng-btn eng-btn--mint"
                style={{ flex: '1 1 160px', padding: '11px 14px', fontSize: '0.9rem' }}
                onClick={onNextCase}
              >
                <span>Следующий кейс</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
