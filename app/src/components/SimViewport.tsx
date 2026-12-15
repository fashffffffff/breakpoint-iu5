import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Pause, Play, RotateCcw, SlidersHorizontal, Smartphone } from 'lucide-react';
import type { DebugCase, ParamControl, SimMode } from '../data/types';
import { drawMathSimulation } from '../engine/mathSim';
import { createPhysicsSimulation, type PhysicsSimController } from '../engine/physicsSim';
import { isGyroSupported, startInclineGyro } from '../platform/gyro';
import { playTone } from '../platform/sound';
import { hapticFeedback } from '../platform/telegram';
import { ParticleBurst } from './ParticleBurst';
import { VernierSlider } from './VernierSlider';

interface SimViewportProps {
  debugCase: DebugCase;
  mode: SimMode;
  onModeChange: (mode: SimMode) => void;
  params: Record<string, number>;
  onParamChange: (key: string, value: number) => void;
  onResetParams: () => void;
  scanSweepKey: number;
  bugShakeKey?: number;
  patchBurstKey?: number;
}

const MODE_OPTIONS: Array<{ value: SimMode; label: string; btnClass: string }> = [
  { value: 'bug', label: 'БАГ', btnClass: 'mode-switch__btn--bug' },
  { value: 'compare', label: 'СРАВНИТЬ', btnClass: 'mode-switch__btn--compare' },
  { value: 'reality', label: 'ПРАВДА', btnClass: 'mode-switch__btn--reality' },
];

const RESET_ON_RELEASE_CASES = new Set([
  'phys-pendulum-angle',
  'phys-loop-the-loop',
  'phys-inelastic-energy',
]);

function snapToControl(raw: number, ctrl: ParamControl): number {
  if (!Number.isFinite(raw)) return ctrl.min;
  const clamped = Math.min(ctrl.max, Math.max(ctrl.min, raw));
  const step = ctrl.step > 0 ? ctrl.step : 1;
  const steps = Math.round((clamped - ctrl.min) / step);
  const snapped = Math.min(ctrl.max, Math.max(ctrl.min, ctrl.min + steps * step));
  const decimals =
    typeof ctrl.decimals === 'number'
      ? ctrl.decimals
      : step < 0.01
        ? 3
        : step < 0.1
          ? 2
          : step < 1
            ? 1
            : 0;
  const factor = Math.pow(10, decimals);
  return Math.round(snapped * factor) / factor;
}

export function SimViewport({
  debugCase,
  mode,
  onModeChange,
  params,
  onParamChange,
  onResetParams,
  scanSweepKey,
  bugShakeKey = 0,
  patchBurstKey = 0,
}: SimViewportProps) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [replayNonce, setReplayNonce] = useState(0);
  const [isShaking, setIsShaking] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hasDragged, setHasDragged] = useState(false);
  const [gyroActive, setGyroActive] = useState(false);
  const [gyroNote, setGyroNote] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const physControllerRef = useRef<PhysicsSimController | null>(null);
  const draggingRef = useRef(false);
  const gyroStopRef = useRef<(() => void) | null>(null);
  const gyroEpochRef = useRef(0);

  const modeRef = useRef<SimMode>(mode);
  modeRef.current = mode;

  const paramsRef = useRef<Record<string, number>>(params);
  paramsRef.current = params;

  const muRef = useRef<number>(params.mu ?? 0.5);
  muRef.current = params.mu ?? 0.5;

  const isPlayingRef = useRef<boolean>(isPlaying);
  isPlayingRef.current = isPlaying;

  // Reset play state, drag hint, and active gyroscope when switching cases
  useEffect(() => {
    setIsPlaying(true);
    setIsShaking(false);
    setIsDragging(false);
    setHasDragged(false);
    draggingRef.current = false;

    gyroEpochRef.current += 1;
    gyroStopRef.current?.();
    gyroStopRef.current = null;
    setGyroActive(false);
    setGyroNote(null);
  }, [debugCase.id]);

  // Cleanup gyroscope on unmount
  useEffect(() => {
    return () => {
      gyroEpochRef.current += 1;
      gyroStopRef.current?.();
      gyroStopRef.current = null;
    };
  }, []);

  // Transient 260ms shake on bug catch
  useEffect(() => {
    if (bugShakeKey <= 0) return;
    setIsShaking(true);
    const timerId = window.setTimeout(() => {
      setIsShaking(false);
    }, 260);
    return () => {
      window.clearTimeout(timerId);
    };
  }, [bugShakeKey]);

  // Keep canvas resolution synced to display size * DPR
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

  // Main animation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let rafId = 0;
    let lastTs = performance.now();
    let elapsedMathSec = 0;

    if (debugCase.subject === 'physics') {
      try {
        physControllerRef.current = createPhysicsSimulation(
          canvas,
          debugCase.id,
          paramsRef.current
        );
      } catch {
        physControllerRef.current = null;
      }
    } else {
      physControllerRef.current = null;
    }

    const renderLoop = (now: number) => {
      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const dtSec = isPlayingRef.current
        ? Math.min(0.05, Math.max(0.001, rawDt))
        : 0;
      elapsedMathSec += dtSec;

      try {
        if (debugCase.subject === 'physics' && physControllerRef.current) {
          physControllerRef.current.renderFrame(
            dtSec,
            modeRef.current,
            paramsRef.current
          );
        } else {
          drawMathSimulation(
            canvas,
            debugCase.id,
            modeRef.current,
            paramsRef.current,
            elapsedMathSec
          );
        }
      } catch {
        // Ignore transient draw errors during layout changes
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };

    rafId = window.requestAnimationFrame(renderLoop);
    return () => {
      window.cancelAnimationFrame(rafId);
      physControllerRef.current = null;
    };
  }, [debugCase.id, debugCase.subject, replayNonce]);

  const sensors = useMemo(() => {
    try {
      return debugCase.computeSensors(params);
    } catch {
      return [];
    }
  }, [debugCase, params]);

  const paramsChanged = useMemo(
    () =>
      debugCase.paramControls.some(
        (ctrl) =>
          Math.abs((params[ctrl.key] ?? 0) - (debugCase.defaultParams[ctrl.key] ?? 0)) >
          1e-6
      ),
    [debugCase, params]
  );

  const applyCanvasPointer = (nx: number, ny: number, isInitial: boolean) => {
    let targetKey: string | null = null;
    let rawValue = 0;

    switch (debugCase.id) {
      case 'math-equiv-sum': {
        const zoom = paramsRef.current.zoom ?? 0.7;
        targetKey = 'probeX';
        rawValue = (nx * 2 - 1) * zoom;
        break;
      }
      case 'math-lhopital-trap': {
        const horizon = paramsRef.current.horizon ?? 40;
        targetKey = 'probeX';
        rawValue = 2 + nx * (horizon - 2);
        break;
      }
      case 'math-sqrt-sign': {
        targetKey = 'probeX';
        rawValue = -60 + nx * 56;
        break;
      }
      case 'math-newton-leibniz': {
        targetKey = 'eps';
        rawValue = 0.04 + Math.abs(nx - 0.5) * 2 * (0.7 - 0.04);
        break;
      }
      case 'phys-static-friction': {
        targetKey = 'alpha';
        rawValue = 55 - ny * 50;
        break;
      }
      case 'phys-pendulum-angle': {
        const dx = nx - 0.5;
        const dy = Math.max(0.05, ny - 0.25);
        targetKey = 'theta0';
        rawValue = (Math.abs(Math.atan2(dx, dy)) * 180) / Math.PI;
        break;
      }
      case 'phys-loop-the-loop': {
        targetKey = 'hRatio';
        rawValue = 3.2 - ny * 1.7;
        break;
      }
      case 'phys-inelastic-energy': {
        targetKey = 'v1';
        rawValue = 1 + nx * 11;
        break;
      }
      default:
        return;
    }

    const ctrl = debugCase.paramControls.find((item) => item.key === targetKey);
    if (!ctrl || !targetKey) return;

    const snapped = snapToControl(rawValue, ctrl);
    const prevVal = paramsRef.current[targetKey];

    if (isInitial) {
      playTone('click');
      hapticFeedback('light');
    }

    if (prevVal === undefined || Math.abs(snapped - prevVal) > 1e-9) {
      paramsRef.current = { ...paramsRef.current, [targetKey]: snapped };
      onParamChange(targetKey, snapped);
    }
  };

  const getNormalizedPointer = (
    e: ReactPointerEvent<HTMLCanvasElement>
  ): { nx: number; ny: number } | null => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    return { nx, ny };
  };

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const norm = getNormalizedPointer(e);
    if (!norm) return;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }

    draggingRef.current = true;
    setIsDragging(true);
    setHasDragged(true);
    applyCanvasPointer(norm.nx, norm.ny, true);
  };

  const handleCanvasPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    const norm = getNormalizedPointer(e);
    if (!norm) return;
    applyCanvasPointer(norm.nx, norm.ny, false);
  };

  const handleCanvasPointerEnd = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release capture errors
    }

    if (
      RESET_ON_RELEASE_CASES.has(debugCase.id) &&
      physControllerRef.current
    ) {
      try {
        physControllerRef.current.reset(paramsRef.current);
        setIsPlaying(true);
      } catch {
        // Ignore reset error
      }
    }
  };

  const handleToggleGyro = () => {
    playTone('click');
    hapticFeedback('light');

    if (gyroActive) {
      gyroEpochRef.current += 1;
      gyroStopRef.current?.();
      gyroStopRef.current = null;
      setGyroActive(false);
      setGyroNote(null);
      return;
    }

    if (!isGyroSupported()) {
      setGyroNote('Датчик наклона не поддерживается этим браузером');
      return;
    }

    const requestEpoch = ++gyroEpochRef.current;
    setGyroNote(null);

    void startInclineGyro({
      muRef,
      onAlpha: (deg) => {
        if (gyroEpochRef.current !== requestEpoch) return;
        paramsRef.current = { ...paramsRef.current, alpha: deg };
        onParamChange('alpha', deg);
      },
      onSlipCross: (slipped) => {
        if (gyroEpochRef.current !== requestEpoch) return;
        hapticFeedback('medium');
        playTone(slipped ? 'bug' : 'click');
      },
      onStatus: (msg) => {
        if (gyroEpochRef.current !== requestEpoch) return;
        gyroStopRef.current = null;
        setGyroActive(false);
        setGyroNote(msg);
      },
    }).then((res) => {
      if (gyroEpochRef.current !== requestEpoch) {
        res.stop();
        return;
      }
      if (!res.ok) {
        setGyroActive(false);
        setGyroNote(res.error ?? 'Датчик наклона недоступен');
        return;
      }
      gyroStopRef.current = res.stop;
      setGyroActive(true);
      setGyroNote(null);
    });
  };

  const handleReplay = () => {
    playTone('click');
    hapticFeedback('light');
    setIsPlaying(true);
    if (debugCase.subject === 'physics' && physControllerRef.current) {
      try {
        physControllerRef.current.reset(paramsRef.current);
        return;
      } catch {
        // Fallback to recreating controller
      }
    }
    setReplayNonce((n) => n + 1);
  };

  const statusMeta =
    mode === 'bug'
      ? { color: 'var(--red)', text: 'СИГНАЛ: БАГ' }
      : mode === 'compare'
        ? { color: 'var(--yellow)', text: 'СРАВНЕНИЕ' }
        : { color: 'var(--mint)', text: 'ПРАВДА' };

  const dragHintLabel =
    debugCase.subject === 'physics' ? 'Потяни объект' : 'Тяни на графике';

  return (
    <section
      className={`oscilloscope-box bp-corners${isShaking ? ' oscilloscope-box--shake' : ''}`}
      aria-label="Осциллограф симуляции"
    >
      <div className="oscilloscope-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span
            style={{
              display: 'inline-block',
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              background: statusMeta.color,
              boxShadow: `0 0 10px ${statusMeta.color}`,
            }}
            aria-hidden="true"
          />
          <span
            style={{
              fontSize: '0.76rem',
              fontWeight: 800,
              letterSpacing: '0.04em',
              color: 'var(--text-light)',
            }}
          >
            {statusMeta.text}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="mode-switch" role="group" aria-label="Режим отображения">
            {MODE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`mode-switch__btn ${opt.btnClass} ${
                  mode === opt.value ? 'is-active' : ''
                }`}
                onClick={() => {
                  playTone('click');
                  hapticFeedback('light');
                  onModeChange(opt.value);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="bp-icon-btn"
            style={{ height: '32px', minWidth: '32px', padding: '0 8px' }}
            onClick={() => {
              playTone('click');
              setIsPlaying((p) => !p);
            }}
            aria-label={isPlaying ? 'Пауза симуляции' : 'Запустить симуляцию'}
            title={isPlaying ? 'Пауза' : 'Пуск'}
          >
            {isPlaying ? (
              <Pause size={14} aria-hidden="true" />
            ) : (
              <Play size={14} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="bp-icon-btn"
            style={{ height: '32px', padding: '0 9px' }}
            onClick={handleReplay}
            aria-label="Перезапустить симуляцию"
            title="Повторить запуск"
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Повтор</span>
          </button>
        </div>
      </div>

      <div ref={wrapRef} className="sim-canvas-wrap">
        <canvas
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerEnd}
          onPointerCancel={handleCanvasPointerEnd}
          style={{
            touchAction: 'none',
            cursor: isDragging ? 'grabbing' : 'grab',
          }}
        />
        {!hasDragged && (
          <div className="canvas-drag-hint" aria-hidden="true">
            {dragHintLabel}
          </div>
        )}
        {scanSweepKey > 0 && <div key={scanSweepKey} className="scanline-sweep" />}
        {bugShakeKey > 0 && (
          <div key={bugShakeKey} className="fracture-flash" aria-hidden="true" />
        )}
        <ParticleBurst burstKey={patchBurstKey} />
      </div>

      {sensors.length > 0 && (
        <div className="sensor-strip" aria-label="Показания датчиков">
          {sensors.map((sensor) => {
            const borderColor =
              sensor.status === 'danger'
                ? 'rgba(240, 68, 56, 0.55)'
                : sensor.status === 'warn'
                  ? 'rgba(255, 159, 67, 0.55)'
                  : 'rgba(24, 224, 155, 0.5)';
            return (
              <div
                key={sensor.label}
                className="sensor-cell"
                style={{ borderColor }}
              >
                <div className="sensor-cell__label">{sensor.label}</div>
                <div className="sensor-cell__vals">
                  <span className="sensor-val--bug">{sensor.bugValue}</span>
                  <span className="sensor-val--reality">{sensor.realityValue}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {debugCase.paramControls.length > 0 && (
        <div className="sliders-panel">
          {debugCase.id === 'phys-static-friction' && (
            <div className="gyro-bar">
              <button
                type="button"
                className={`bp-icon-btn gyro-btn${gyroActive ? ' is-active' : ''}`}
                onClick={handleToggleGyro}
                aria-pressed={gyroActive}
              >
                <Smartphone size={14} aria-hidden="true" />
                <span>
                  {gyroActive
                    ? `Гироскоп: ${Math.round(params.alpha ?? 20)}°`
                    : 'Наклонять телефоном'}
                </span>
              </button>
              {gyroNote && (
                <span className="gyro-note" role="status">
                  {gyroNote}
                </span>
              )}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.78rem',
                fontWeight: 800,
                color: 'var(--text-light-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              <SlidersHorizontal size={14} aria-hidden="true" />
              Параметры модели
            </span>

            {paramsChanged && (
              <button
                type="button"
                className="bp-icon-btn"
                style={{ height: '28px', fontSize: '0.74rem', padding: '0 8px' }}
                onClick={() => {
                  playTone('click');
                  onResetParams();
                  if (debugCase.subject === 'physics' && physControllerRef.current) {
                    try {
                      physControllerRef.current.reset(debugCase.defaultParams);
                    } catch {
                      // Ignore reset error
                    }
                  }
                }}
              >
                Сброс
              </button>
            )}
          </div>

          {debugCase.paramControls.map((ctrl) => {
            const val = params[ctrl.key] ?? debugCase.defaultParams[ctrl.key] ?? ctrl.min;
            const sliderId = `slider-${debugCase.id}-${ctrl.key}`;
            return (
              <VernierSlider
                key={ctrl.key}
                id={sliderId}
                label={ctrl.label}
                value={val}
                min={ctrl.min}
                max={ctrl.max}
                step={ctrl.step}
                unit={ctrl.unit}
                decimals={ctrl.decimals}
                accent={mode === 'reality' ? 'mint' : 'yellow'}
                onChange={(nextVal) => onParamChange(ctrl.key, nextVal)}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
