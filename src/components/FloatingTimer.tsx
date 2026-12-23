import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { APP_NAME } from '../data/brand';
import { useProgramStore } from '../store/useProgramStore';

type TimerMode = 'countdown' | 'bilateral';
type BilateralPhase = 'idle' | 'prep' | 'left' | 'transition' | 'right' | 'done';

const QUICK_PRESETS = [
  { label: '30s', seconds: 30 },
  { label: '45s', seconds: 45 },
  { label: '60s', seconds: 60 },
  { label: '75s', seconds: 75 },
  { label: '90s', seconds: 90 },
  { label: '2 min', seconds: 120 },
];

const ISO_DURATIONS = [30, 45, 60, 75];
const PREP_SECONDS = 5;
const TRANSITION_SECONDS = 10;

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const FloatingTimer: React.FC = () => {
  const { timerRequest } = useProgramStore();

  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState<TimerMode>('countdown');
  const [muted, setMuted] = useState(false);
  const [label, setLabel] = useState(`Chrono ${APP_NAME}`);

  // Countdown state
  const [targetSeconds, setTargetSeconds] = useState(60);
  const [remaining, setRemaining] = useState(60);
  const [running, setRunning] = useState(false);

  // Bilateral Isometric state
  const [isoDuration, setIsoDuration] = useState(60);
  const [phase, setPhase] = useState<BilateralPhase>('idle');

  const audioCtxRef = useRef<AudioContext | null>(null);

  const playSoftTone = useCallback(
    (type: 'tick' | 'phase' | 'complete') => {
      if (muted) return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }

        const now = ctx.currentTime;
        const playNote = (freq: number, startOffset: number, duration: number, vol = 0.08) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + startOffset);
          gain.gain.setValueAtTime(0.0001, now + startOffset);
          gain.gain.exponentialRampToValueAtTime(vol, now + startOffset + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + startOffset);
          osc.stop(now + startOffset + duration + 0.02);
        };

        if (type === 'tick') {
          playNote(528, 0, 0.09, 0.045);
        } else if (type === 'phase') {
          playNote(523.25, 0, 0.18, 0.07);
          playNote(659.25, 0.14, 0.24, 0.07);
        } else {
          playNote(523.25, 0, 0.16, 0.07);
          playNote(659.25, 0.14, 0.16, 0.07);
          playNote(783.99, 0.28, 0.32, 0.08);
        }
      } catch {
        // Ignore audio errors when autoplay is restricted
      }
    },
    [muted]
  );

  // React to external timer launch requests (from ExerciseRow / InfoDrawer / FocusModal)
  useEffect(() => {
    if (!timerRequest) return;
    setExpanded(true);
    setLabel(timerRequest.label);
    setMode(timerRequest.mode);
    if (timerRequest.mode === 'bilateral') {
      setIsoDuration(timerRequest.seconds);
      setPhase('prep');
      setRemaining(PREP_SECONDS);
      setRunning(true);
    } else {
      setTargetSeconds(timerRequest.seconds);
      setRemaining(timerRequest.seconds);
      setPhase('idle');
      setRunning(true);
    }
  }, [timerRequest]);

  // Main ticking interval
  useEffect(() => {
    if (!running) return;

    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev > 1) {
          if (prev <= 4) {
            playSoftTone('tick');
          }
          return prev - 1;
        }

        // Reached 0
        if (mode === 'countdown') {
          playSoftTone('complete');
          setRunning(false);
          return 0;
        }

        // Bilateral Isometric phase state machine
        if (phase === 'prep') {
          playSoftTone('phase');
          setPhase('left');
          return isoDuration;
        }
        if (phase === 'left') {
          playSoftTone('phase');
          setPhase('transition');
          return TRANSITION_SECONDS;
        }
        if (phase === 'transition') {
          playSoftTone('phase');
          setPhase('right');
          return isoDuration;
        }
        if (phase === 'right') {
          playSoftTone('complete');
          setPhase('done');
          setRunning(false);
          return 0;
        }

        setRunning(false);
        return 0;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [running, mode, phase, isoDuration, playSoftTone]);

  const selectCountdownPreset = (sec: number) => {
    setMode('countdown');
    setTargetSeconds(sec);
    setRemaining(sec);
    setPhase('idle');
    setRunning(false);
    setLabel(`Minuteur ${sec >= 120 ? '2 min' : `${sec}s`}`);
  };

  const startOrToggle = () => {
    if (mode === 'bilateral') {
      if (phase === 'idle' || phase === 'done') {
        setPhase('prep');
        setRemaining(PREP_SECONDS);
        setRunning(true);
        return;
      }
      setRunning((r) => !r);
      return;
    }

    if (remaining === 0) {
      setRemaining(targetSeconds);
      setRunning(true);
    } else {
      setRunning((r) => !r);
    }
  };

  const resetTimer = () => {
    setRunning(false);
    if (mode === 'bilateral') {
      setPhase('idle');
      setRemaining(isoDuration);
    } else {
      setRemaining(targetSeconds);
    }
  };

  const switchMode = (nextMode: TimerMode) => {
    setRunning(false);
    setMode(nextMode);
    if (nextMode === 'bilateral') {
      setPhase('idle');
      setRemaining(isoDuration);
      setLabel('Isométrie bilatérale');
    } else {
      setPhase('idle');
      setRemaining(targetSeconds);
      setLabel('Minuteur / Repos');
    }
  };

  const phaseTotal =
    mode === 'countdown'
      ? targetSeconds
      : phase === 'prep'
        ? PREP_SECONDS
        : phase === 'transition'
          ? TRANSITION_SECONDS
          : isoDuration;

  const progressPct =
    phaseTotal > 0 ? Math.min(100, Math.max(0, ((phaseTotal - remaining) / phaseTotal) * 100)) : 0;

  const phaseMeta: Record<BilateralPhase, { text: string; short: string; color: string }> = {
    idle: { text: 'Prêt (5s prép → G → 10s → D)', short: 'Iso', color: '#DFD3BA' },
    prep: { text: 'Préparation — Mettez-vous en place', short: 'Prép', color: '#DFD3BA' },
    left: { text: 'Côté GAUCHE — Maintenez', short: 'Gauche', color: '#7EE0C5' },
    transition: { text: 'Pause transition — Changez de côté', short: 'Change', color: '#DFD3BA' },
    right: { text: 'Côté DROIT — Maintenez', short: 'Droit', color: '#7EE0C5' },
    done: { text: 'Série bilatérale terminée !', short: 'Fini', color: '#7EE0C5' },
  };

  return (
    <div className="fixed bottom-4 right-4 z-[45] flex flex-col items-end">
      {!expanded ? (
        <button
          id="btn-floating-timer-toggle"
          type="button"
          onClick={() => setExpanded(true)}
          className="flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#0E1C33] hover:bg-[#142644] text-white border border-[#B08D4B]/55 shadow-xl transition-all cursor-pointer"
        >
          <Timer className={`w-4 h-4 ${running ? 'text-[#7EE0C5] animate-pulse' : 'text-[#DFD3BA]'}`} />
          <span className="text-xs font-semibold">
            {running
              ? mode === 'bilateral'
                ? `${phaseMeta[phase].short} · ${formatTime(remaining)}`
                : formatTime(remaining)
              : 'Chrono'}
          </span>
          <ChevronUp className="w-3.5 h-3.5 text-[#A8B6CC]" />
        </button>
      ) : (
        <div className="w-[344px] max-w-[calc(100vw-2rem)] rounded-2xl bg-[#0E1C33] text-white border border-[#B08D4B]/45 shadow-2xl overflow-hidden">
          {/* Top Bar */}
          <div className="px-4 py-3 bg-[#142644] border-b border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Timer className="w-4 h-4 text-[#DFD3BA] shrink-0" />
              <span className="text-xs font-bold truncate">{label}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="p-1.5 rounded-lg text-[#C4D0E2] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title={muted ? 'Activer le signal sonore doux' : 'Couper le son'}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="p-1.5 rounded-lg text-[#C4D0E2] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="Réduire le chronomètre"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="px-3.5 pt-3">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#142644] border border-white/10">
              <button
                type="button"
                onClick={() => switchMode('countdown')}
                className={`py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  mode === 'countdown'
                    ? 'bg-[#B08D4B] text-[#0E1C33]'
                    : 'text-[#C4D0E2] hover:text-white'
                }`}
              >
                Minuteur / Repos
              </button>
              <button
                type="button"
                onClick={() => switchMode('bilateral')}
                className={`py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  mode === 'bilateral'
                    ? 'bg-[#B08D4B] text-[#0E1C33]'
                    : 'text-[#C4D0E2] hover:text-white'
                }`}
              >
                Isométrie Bilatérale
              </button>
            </div>
          </div>

          {/* Display & Progress */}
          <div className="px-4 py-4 text-center space-y-2.5">
            {mode === 'bilateral' && (
              <div className="space-y-1.5">
                <div
                  className="text-xs font-bold tracking-wide"
                  style={{ color: phaseMeta[phase].color }}
                >
                  {phaseMeta[phase].text}
                </div>
                {/* 4 Phase Steps Indicator */}
                <div className="grid grid-cols-4 gap-1 text-[10px] font-semibold">
                  {(
                    [
                      ['prep', 'Prép 5s'],
                      ['left', `G ${isoDuration}s`],
                      ['transition', 'Pause 10s'],
                      ['right', `D ${isoDuration}s`],
                    ] as const
                  ).map(([key, txt]) => (
                    <div
                      key={key}
                      className={`py-1 rounded border tabular-nums ${
                        phase === key
                          ? 'bg-[#B08D4B] text-[#0E1C33] border-[#DFD3BA] font-bold'
                          : 'bg-[#142644] text-[#A8B6CC] border-white/10'
                      }`}
                    >
                      {txt}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-5xl font-extrabold tracking-tight tabular-nums text-white py-1">
              {formatTime(remaining)}
            </div>

            {/* Linear Progress Bar */}
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor:
                    phase === 'left' || phase === 'right' ? '#2E6F5E' : '#B08D4B',
                }}
              />
            </div>

            {/* Presets */}
            {mode === 'countdown' ? (
              <div className="grid grid-cols-6 gap-1 pt-1">
                {QUICK_PRESETS.map((p) => {
                  const active = targetSeconds === p.seconds;
                  return (
                    <button
                      key={p.seconds}
                      type="button"
                      onClick={() => selectCountdownPreset(p.seconds)}
                      className={`py-1.5 rounded-md text-[11px] font-semibold tabular-nums border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1E355B] text-[#DFD3BA] border-[#B08D4B]'
                          : 'bg-[#142644] text-[#C4D0E2] border-white/10 hover:border-white/30'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center justify-center gap-1.5 pt-1">
                <span className="text-[11px] text-[#A8B6CC] mr-1">Durée / côté :</span>
                {ISO_DURATIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setRunning(false);
                      setPhase('idle');
                      setIsoDuration(sec);
                      setRemaining(sec);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold tabular-nums border transition-colors cursor-pointer ${
                      isoDuration === sec
                        ? 'bg-[#1E355B] text-[#DFD3BA] border-[#B08D4B]'
                        : 'bg-[#142644] text-[#C4D0E2] border-white/10 hover:border-white/30'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            )}

            {/* Main Action Buttons */}
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={startOrToggle}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#B08D4B] hover:bg-[#C19D59] text-[#0E1C33] text-xs font-extrabold transition-colors cursor-pointer"
              >
                {running ? (
                  <>
                    <Pause className="w-4 h-4" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    {mode === 'bilateral' && (phase === 'idle' || phase === 'done')
                      ? 'Démarrer Iso (Prép 5s)'
                      : 'Démarrer'}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={resetTimer}
                className="p-2.5 rounded-xl bg-[#142644] hover:bg-[#1E355B] text-[#DFD3BA] border border-white/15 transition-colors cursor-pointer"
                title="Réinitialiser"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
