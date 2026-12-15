import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { MATH_CASES, PHYSICS_CASES } from '../data';
import type { DebugCase, SimMode } from '../data/types';
import { drawMathSimulation } from '../engine/mathSim';
import { createPhysicsSimulation, type PhysicsSimController } from '../engine/physicsSim';
import { playTone } from '../platform/sound';
import { hapticFeedback } from '../platform/telegram';

interface HeroPreviewStageProps {
  mode: SimMode;
  onModeChange: (mode: SimMode) => void;
  onOpenCase: (caseId: string) => void;
}

type StageChoice = 'math' | 'physics';

const MODE_LABELS: Array<{ value: SimMode; label: string; btnClass: string }> = [
  { value: 'bug', label: 'ОШИБКА', btnClass: 'mode-switch__btn--bug' },
  { value: 'compare', label: 'СРАВНИТЬ', btnClass: 'mode-switch__btn--compare' },
  { value: 'reality', label: 'ПРАВДА', btnClass: 'mode-switch__btn--reality' },
];

export function HeroPreviewStage({
  mode,
  onModeChange,
  onOpenCase,
}: HeroPreviewStageProps) {
  const [choice, setChoice] = useState<StageChoice>('math');
  const [replaySeed, setReplaySeed] = useState(0);

  const mathCase: DebugCase | undefined = useMemo(
    () =>
      MATH_CASES.find((c) => c.id === 'math-equiv-sum') ??
      MATH_CASES.find((c) => c.id.includes('equiv')) ??
      MATH_CASES[0],
    []
  );

  const physicsCase: DebugCase | undefined = useMemo(
    () =>
      PHYSICS_CASES.find((c) => c.id === 'phys-loop-the-loop') ??
      PHYSICS_CASES.find((c) => c.id.includes('loop')) ??
      PHYSICS_CASES[0],
    []
  );

  const activeCase = choice === 'math' ? mathCase : physicsCase;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<SimMode>(mode);
  modeRef.current = mode;

  const sensors = useMemo(() => {
    if (!activeCase) return [];
    try {
      return activeCase.computeSensors(activeCase.defaultParams);
    } catch {
      return [];
    }
  }, [activeCase]);

  // Keep canvas crisp with ResizeObserver
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const syncSize = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.round(rect.width * dpr);
      const nextH = Math.round(rect.height * dpr);
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
    };

    syncSize();
    const observer = new ResizeObserver(syncSize);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, []);

  // Animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeCase) return;

    let rafId = 0;
    let lastTs = performance.now();
    const startTs = lastTs;
    let physController: PhysicsSimController | null = null;

    if (activeCase.subject === 'physics') {
      try {
        physController = createPhysicsSimulation(
          canvas,
          activeCase.id,
          activeCase.defaultParams
        );
      } catch {
        physController = null;
      }
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const elapsedSec = (now - startTs) / 1000;

      try {
        if (activeCase.subject === 'physics' && physController) {
          physController.renderFrame(dt, modeRef.current, activeCase.defaultParams);
        } else {
          drawMathSimulation(
            canvas,
            activeCase.id,
            modeRef.current,
            activeCase.defaultParams,
            elapsedSec
          );
        }
      } catch {
        // Guard against transient resize / canvas context errors
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeCase, replaySeed]);

  const handleModeClick = (nextMode: SimMode) => {
    playTone('click');
    hapticFeedback('light');
    onModeChange(nextMode);
  };

  const handleChoiceClick = (nextChoice: StageChoice) => {
    playTone('click');
    hapticFeedback('light');
    setChoice(nextChoice);
  };

  return (
    <div className="oscilloscope-box" aria-label="Живая демонстрация симуляции">
      <div className="oscilloscope-header">
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="bp-icon-btn"
            style={{
              background: choice === 'math' ? 'var(--yellow)' : 'var(--bg-cobalt-elevated)',
              color: choice === 'math' ? 'var(--ink)' : 'var(--text-light)',
              fontSize: '0.74rem',
              height: '32px',
              padding: '0 9px',
            }}
            onClick={() => handleChoiceClick('math')}
          >
            МАТАН: tan x - sin x
          </button>
          <button
            type="button"
            className="bp-icon-btn"
            style={{
              background: choice === 'physics' ? 'var(--yellow)' : 'var(--bg-cobalt-elevated)',
              color: choice === 'physics' ? 'var(--ink)' : 'var(--text-light)',
              fontSize: '0.74rem',
              height: '32px',
              padding: '0 9px',
            }}
            onClick={() => handleChoiceClick('physics')}
          >
            ФИЗИКА: Мёртвая петля
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div className="mode-switch" role="group" aria-label="Режим осциллографа">
            {MODE_LABELS.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`mode-switch__btn ${item.btnClass} ${
                  mode === item.value ? 'is-active' : ''
                }`}
                onClick={() => handleModeClick(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {choice === 'physics' && (
            <button
              type="button"
              className="bp-icon-btn"
              style={{ height: '32px', minWidth: '32px', padding: '0 7px' }}
              onClick={() => {
                playTone('click');
                setReplaySeed((n) => n + 1);
              }}
              title="Повторить запуск"
              aria-label="Повторить физическую симуляцию"
            >
              <RotateCcw size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div ref={wrapRef} className="sim-canvas-wrap">
        <canvas ref={canvasRef} />
      </div>

      {sensors.length > 0 && (
        <div className="sensor-strip">
          {sensors.slice(0, 2).map((s) => (
            <div key={s.label} className="sensor-cell">
              <div className="sensor-cell__label">{s.label}</div>
              <div className="sensor-cell__vals">
                <span className="sensor-val--bug">Ошибка: {s.bugValue}</span>
                <span className="sensor-val--reality">Правда: {s.realityValue}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeCase && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            padding: '10px 14px',
            background: '#0b1b36',
            borderTop: '1.5px solid var(--border-blueprint)',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.82rem', color: 'var(--text-light-muted)' }}>
            Ловушка: <strong style={{ color: 'var(--paper)' }}>{activeCase.trapLabel}</strong>
          </span>

          <button
            type="button"
            className="bp-icon-btn"
            style={{
              background: 'var(--mint)',
              color: 'var(--ink)',
              height: '32px',
              padding: '0 10px',
            }}
            onClick={() => {
              playTone('click');
              hapticFeedback('light');
              onOpenCase(activeCase.id);
            }}
          >
            <span>Разобрать кейс</span>
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
