import { AlertTriangle, CheckCircle2, Crosshair } from 'lucide-react';
import type { DebugCase, ProofStep } from '../data/types';
import { MathTex } from './MathTex';

interface StepListProps {
  debugCase: DebugCase;
  clickedWrongStepIds: string[];
  lastWrongStepId: string | null;
  bugFound: boolean;
  isPatched: boolean;
  onSelectStep: (step: ProofStep) => void;
}

export function StepList({
  debugCase,
  clickedWrongStepIds,
  lastWrongStepId,
  bugFound,
  isPatched,
  onSelectStep,
}: StepListProps) {
  const bugStep = debugCase.steps.find((s) => s.isBug);

  return (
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
          <span
            style={{
              fontSize: '0.76rem',
              fontWeight: 800,
              color: 'var(--ink-muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
            }}
          >
            {debugCase.rkTopic}
          </span>
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 800,
              padding: '2px 8px',
              borderRadius: '4px',
              border: '1.5px solid var(--border-dark)',
              background: isPatched
                ? 'var(--mint)'
                : bugFound
                  ? 'var(--red)'
                  : 'var(--yellow)',
              color: bugFound && !isPatched ? '#ffffff' : 'var(--ink)',
            }}
          >
            {isPatched
              ? 'ШАГ ИСПРАВЛЕН'
              : bugFound
                ? `БРЕЙКПОИНТ: ШАГ ${bugStep?.stepNumber ?? '?'}`
                : 'ПОИСК ОШИБКИ'}
          </span>
        </div>

        <p style={{ margin: '0 0 8px', fontWeight: 700, fontSize: '0.96rem' }}>
          {debugCase.problemText}
        </p>

        <div
          style={{
            background: '#ffffff',
            border: '1.5px solid #c7d5eb',
            borderRadius: '4px',
            padding: '8px 12px',
          }}
        >
          <MathTex tex={debugCase.problemTex} display />
        </div>

        <p
          style={{
            margin: '10px 0 0',
            fontSize: '0.84rem',
            fontWeight: 700,
            color: 'var(--ink-muted)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <Crosshair size={15} aria-hidden="true" />
          {isPatched
            ? 'Ошибка найдена и исправлена. Верное решение смотри ниже.'
            : bugFound
              ? 'Ошибка найдена. Выбери верное исправление ниже.'
              : 'Кликни по строке, в которой скрыта ошибка — поставь красный брейкпоинт:'}
        </p>
      </div>

      <div className="step-list" role="list" aria-label="Шаги доказательства">
        {debugCase.steps.map((step) => {
          const isBugRow = bugFound && step.isBug;
          const isWrongClicked = clickedWrongStepIds.includes(step.id);
          const showWrongHint = lastWrongStepId === step.id && !step.isBug && !isPatched;

          let rowClass = 'step-row';
          let dotClass = 'gutter-dot';
          if (isBugRow && isPatched) {
            rowClass += ' step-row--fixed';
            dotClass += ' gutter-dot--fixed';
          } else if (isBugRow) {
            rowClass += ' step-row--breakpoint';
            dotClass += ' gutter-dot--bug';
          } else if (isWrongClicked) {
            rowClass += ' step-row--selected-wrong';
          }

          return (
            <div key={step.id} role="listitem">
              <button
                type="button"
                className={rowClass}
                style={{ width: '100%' }}
                onClick={() => onSelectStep(step)}
                disabled={isPatched}
              >
                <div className="step-gutter">
                  <span>0{step.stepNumber}</span>
                  <span className={dotClass} aria-hidden="true" />
                </div>

                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      color: isBugRow
                        ? isPatched
                          ? 'var(--mint-ink)'
                          : 'var(--red)'
                        : 'var(--ink)',
                      marginBottom: '4px',
                    }}
                  >
                    {step.title}
                  </div>

                  <MathTex tex={step.tex} />

                  <div
                    style={{
                      fontSize: '0.78rem',
                      color: 'var(--ink-muted)',
                      marginTop: '4px',
                    }}
                  >
                    {step.note}
                  </div>
                </div>
              </button>

              {showWrongHint && (
                <div
                  role="status"
                  style={{
                    marginTop: '6px',
                    padding: '9px 12px',
                    background: '#fff4dc',
                    border: '2px solid var(--amber)',
                    borderRadius: '4px',
                    fontSize: '0.84rem',
                    color: 'var(--ink)',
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
                  <div>
                    <strong>Этот шаг корректен.</strong>{' '}
                    {step.wrongClickHint ??
                      'Здесь математического нарушения нет. Проверь следующий переход.'}
                  </div>
                </div>
              )}

              {isBugRow && (
                <div
                  role="status"
                  style={{
                    marginTop: '6px',
                    padding: '10px 12px',
                    background: isPatched ? '#e6fbf2' : '#ffe8e6',
                    border: `2px solid ${isPatched ? 'var(--mint-ink)' : 'var(--red)'}`,
                    borderRadius: '4px',
                    fontSize: '0.85rem',
                    color: 'var(--ink)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontWeight: 800,
                      color: isPatched ? 'var(--mint-ink)' : '#b42318',
                      marginBottom: '3px',
                    }}
                  >
                    {isPatched ? (
                      <CheckCircle2 size={16} aria-hidden="true" />
                    ) : (
                      <AlertTriangle size={16} aria-hidden="true" />
                    )}
                    <span>{step.bugRevealTitle ?? 'Брейкпоинт пойман'}</span>
                  </div>
                  <div>{step.bugRevealBody ?? debugCase.bugSummary}</div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
