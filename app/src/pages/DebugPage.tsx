import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { PatchPanel } from '../components/PatchPanel';
import { SimViewport } from '../components/SimViewport';
import { StepList } from '../components/StepList';
import { ALL_CASES, getCaseById } from '../data';
import type { ProofStep, SimMode } from '../data/types';
import { shuffle } from '../data/shuffle';
import { playTone } from '../platform/sound';
import { hapticFeedback, shareToTelegram } from '../platform/telegram';

/** Keeps the probe point inside the visible range when the zoom / horizon shrinks. */
function clampProbe(params: Record<string, number>): Record<string, number> {
  const { probeX, zoom, horizon } = params;
  if (probeX === undefined) return params;
  if (zoom !== undefined) {
    return { ...params, probeX: Math.min(zoom, Math.max(-zoom, probeX)) };
  }
  if (horizon !== undefined) {
    return { ...params, probeX: Math.min(horizon, probeX) };
  }
  return params;
}

interface DebugPageProps {
  caseId: string;
  solvedIds: string[];
  onMarkSolved: (caseId: string) => void;
  onNavigate: (hash: string) => void;
}

export function DebugPage({
  caseId,
  solvedIds,
  onMarkSolved,
  onNavigate,
}: DebugPageProps) {
  // Shuffle patches: in the data the correct one always goes first
  const debugCase = useMemo(() => {
    const found = getCaseById(caseId);
    return found ? { ...found, patches: shuffle(found.patches) } : undefined;
  }, [caseId]);

  const [mode, setMode] = useState<SimMode>('bug');
  const [params, setParams] = useState<Record<string, number>>(
    () => (debugCase ? { ...debugCase.defaultParams } : {})
  );
  const [clickedWrongStepIds, setClickedWrongStepIds] = useState<string[]>([]);
  const [lastWrongStepId, setLastWrongStepId] = useState<string | null>(null);
  const [bugFound, setBugFound] = useState(false);
  const [selectedPatchId, setSelectedPatchId] = useState<string | null>(null);
  const [wrongPatchIds, setWrongPatchIds] = useState<string[]>([]);
  const [lastWrongFeedback, setLastWrongFeedback] = useState<string | null>(null);
  const [isPatched, setIsPatched] = useState(false);
  const [scanSweepKey, setScanSweepKey] = useState(0);
  const [bugShakeKey, setBugShakeKey] = useState(0);
  const [patchBurstKey, setPatchBurstKey] = useState(0);
  const [shareStatus, setShareStatus] = useState<string | null>(null);

  // Reset debugger state cleanly whenever case changes
  useEffect(() => {
    if (!debugCase) return;
    setMode('bug');
    setParams({ ...debugCase.defaultParams });
    setClickedWrongStepIds([]);
    setLastWrongStepId(null);
    setBugFound(false);
    setSelectedPatchId(null);
    setWrongPatchIds([]);
    setLastWrongFeedback(null);
    setIsPatched(false);
    setScanSweepKey(0);
    setBugShakeKey(0);
    setPatchBurstKey(0);
    setShareStatus(null);
  }, [debugCase]);

  if (!debugCase) {
    return (
      <div className="paper-sheet" style={{ padding: '24px', maxWidth: '560px', margin: '24px auto' }}>
        <h1 style={{ margin: '0 0 8px', fontSize: '1.3rem' }}>Кейс не найден</h1>
        <p style={{ margin: '0 0 16px', color: 'var(--ink-muted)' }}>
          Задача с идентификатором «{caseId}» не найдена в базе разломов.
        </p>
        <button
          type="button"
          className="eng-btn eng-btn--yellow"
          onClick={() => onNavigate('#/practice')}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          <span>К практике</span>
        </button>
      </div>
    );
  }

  const currentIndex = ALL_CASES.findIndex((c) => c.id === debugCase.id);
  const nextCase =
    ALL_CASES.length > 1
      ? ALL_CASES[(currentIndex + 1) % ALL_CASES.length]
      : undefined;

  const handleParamChange = (key: string, value: number) => {
    setParams((prev) => clampProbe({ ...prev, [key]: value }));
  };

  const handleSelectStep = (step: ProofStep) => {
    if (isPatched || (bugFound && step.isBug)) return;

    if (step.isBug) {
      playTone('bug');
      hapticFeedback('medium');
      setBugFound(true);
      setBugShakeKey((n) => n + 1);
      setLastWrongStepId(null);
      return;
    }

    playTone('error');
    hapticFeedback('light');
    setLastWrongStepId(step.id);
    setClickedWrongStepIds((prev) =>
      prev.includes(step.id) ? prev : [...prev, step.id]
    );
  };

  const handleApplyPatch = () => {
    if (!selectedPatchId || isPatched) return;
    const chosen = debugCase.patches.find((p) => p.id === selectedPatchId);
    if (!chosen) return;

    if (chosen.isCorrect) {
      playTone('patch');
      hapticFeedback('success');
      setIsPatched(true);
      setLastWrongFeedback(null);
      setMode('reality');
      setScanSweepKey((n) => n + 1);
      setPatchBurstKey((n) => n + 1);
      onMarkSolved(debugCase.id);
      return;
    }

    playTone('error');
    hapticFeedback('error');
    setLastWrongFeedback(chosen.feedback);
    setWrongPatchIds((prev) =>
      prev.includes(chosen.id) ? prev : [...prev, chosen.id]
    );
  };

  const handleShareTelegram = async () => {
    playTone('click');
    hapticFeedback('light');
    const shareUrl = `${window.location.origin}${window.location.pathname}#/debug/${debugCase.id}`;
    const text = `Попробуй найти ошибку в кейсе «${debugCase.title}» (${debugCase.trapLabel}) в БРЕЙКПОИНТ!`;
    const result = await shareToTelegram(text, shareUrl);
    if (result === 'clipboard') {
      setShareStatus('Ссылка скопирована в буфер обмена');
    } else if (result === 'window' || result === 'telegram') {
      setShareStatus('Открыто окно отправки в Telegram');
    }
  };

  const alreadySolvedBefore = solvedIds.includes(debugCase.id);

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
          marginBottom: '12px',
        }}
      >
        <button
          type="button"
          className="bp-icon-btn"
          onClick={() => {
            playTone('click');
            hapticFeedback('light');
            onNavigate('#/practice');
          }}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          <span>К практике</span>
        </button>

        <div className="case-switcher-strip" aria-label="Переключатель кейсов">
          {ALL_CASES.map((item, idx) => {
            const isCurrent = item.id === debugCase.id;
            const isDone = solvedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className="bp-icon-btn case-pill"
                style={{
                  background: isCurrent
                    ? 'var(--yellow)'
                    : isDone
                      ? '#13423a'
                      : 'var(--bg-cobalt-elevated)',
                  color: isCurrent ? 'var(--ink)' : 'var(--text-light)',
                }}
                onClick={() => {
                  playTone('click');
                  onNavigate(`#/debug/${item.id}`);
                }}
                title={item.title}
              >
                <span>{idx + 1}.</span>
                <span>{item.shortTag}</span>
                {isDone && (
                  <CheckCircle2
                    size={13}
                    style={{ color: isCurrent ? 'var(--mint-ink)' : 'var(--mint)' }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          marginBottom: '14px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 800,
                padding: '3px 8px',
                borderRadius: '4px',
                border: '1.5px solid var(--border-dark)',
                background: debugCase.subject === 'math' ? 'var(--paper)' : 'var(--yellow)',
                color: 'var(--ink)',
              }}
            >
              {debugCase.subject === 'math' ? 'МАТАН' : 'ФИЗИКА'}
            </span>
            <span
              style={{
                fontSize: '0.74rem',
                fontWeight: 800,
                color: 'var(--amber)',
              }}
            >
              Ловушка: {debugCase.trapLabel}
            </span>
            {alreadySolvedBefore && !isPatched && (
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  color: 'var(--mint)',
                }}
              >
                • Пройдено ранее (можно перепройти)
              </span>
            )}
          </div>
          <h1
            style={{
              margin: '6px 0 0',
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.25rem, 2.8vw, 1.8rem)',
              lineHeight: 1.15,
            }}
          >
            {debugCase.title}
          </h1>
        </div>
      </div>

      <div className="debug-grid">
        <SimViewport
          debugCase={debugCase}
          mode={mode}
          onModeChange={setMode}
          params={params}
          onParamChange={handleParamChange}
          onResetParams={() => setParams({ ...debugCase.defaultParams })}
          scanSweepKey={scanSweepKey}
          bugShakeKey={bugShakeKey}
          patchBurstKey={patchBurstKey}
        />

        <div>
          <StepList
            debugCase={debugCase}
            clickedWrongStepIds={clickedWrongStepIds}
            lastWrongStepId={lastWrongStepId}
            bugFound={bugFound}
            isPatched={isPatched}
            onSelectStep={handleSelectStep}
          />

          {bugFound && (
            <PatchPanel
              debugCase={debugCase}
              selectedPatchId={selectedPatchId}
              wrongPatchIds={wrongPatchIds}
              lastWrongFeedback={lastWrongFeedback}
              isPatched={isPatched}
              onSelectPatch={(patchId) => {
                playTone('click');
                setSelectedPatchId(patchId);
                setLastWrongFeedback(null);
              }}
              onApplyPatch={handleApplyPatch}
              onNextCase={
                nextCase
                  ? () => {
                      playTone('click');
                      onNavigate(`#/debug/${nextCase.id}`);
                    }
                  : undefined
              }
              onOpenCrossLink={(targetId) => {
                playTone('click');
                onNavigate(`#/debug/${targetId}`);
              }}
              onShareTelegram={() => {
                void handleShareTelegram();
              }}
            />
          )}

          {shareStatus && (
            <div
              role="status"
              style={{
                marginTop: '10px',
                fontSize: '0.82rem',
                fontWeight: 700,
                color: 'var(--mint)',
              }}
            >
              {shareStatus}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
