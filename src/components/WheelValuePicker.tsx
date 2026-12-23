import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ChevronUp, Edit3, X } from 'lucide-react';

export type WheelPickerKind = 'sets' | 'goal' | 'rest';

interface WheelOption<T extends string | number = string | number> {
  value: T;
  label: string;
}

const ITEM_HEIGHT = 44;
const VISIBLE_COUNT = 5;
const CONTAINER_HEIGHT = ITEM_HEIGHT * VISIBLE_COUNT; // 220px
const SPACER_HEIGHT = ITEM_HEIGHT * Math.floor(VISIBLE_COUNT / 2); // 88px

const SETS_WHEEL_OPTIONS: WheelOption<number>[] = Array.from({ length: 10 }, (_, i) => ({
  value: i + 1,
  label: `${i + 1}`,
}));

const SETS_PRESETS = ['2-3', '3-4', '4-5'];

const REPS_WHEEL_OPTIONS: WheelOption<number>[] = Array.from({ length: 50 }, (_, i) => ({
  value: i + 1,
  label: `${i + 1}`,
}));

const DURATION_WHEEL_OPTIONS: WheelOption<number>[] = [
  5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 75, 80, 90, 105, 120, 150, 180,
].map((sec) => ({
  value: sec,
  label: formatDurationOption(sec),
}));

const RANGE_SEC_OPTIONS: WheelOption<number>[] = [
  10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 120,
].map((sec) => ({
  value: sec,
  label: `${sec}s`,
}));

const REST_MIN_OPTIONS: WheelOption<number>[] = Array.from({ length: 6 }, (_, i) => ({
  value: i,
  label: `${i} min`,
}));

const REST_SEC_OPTIONS: WheelOption<number>[] = Array.from({ length: 12 }, (_, i) => {
  const sec = i * 5;
  return {
    value: sec,
    label: `${String(sec).padStart(2, '0')} s`,
  };
});

const REST_PRESETS: { label: string; value: string }[] = [
  { label: '30 sec', value: '30 sec' },
  { label: '45 sec', value: '45 sec' },
  { label: '1 min', value: '1 min' },
  { label: '1 min 30', value: '1 min 30' },
  { label: '1-2 min', value: '1-2 min' },
  { label: '2 min', value: '2 min' },
  { label: 'Au besoin', value: 'as needed' },
];

function formatDurationOption(sec: number): string {
  if (sec < 120) return `${sec} sec`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return s === 0 ? `${m} min` : `${m} min ${String(s).padStart(2, '0')}`;
}

function formatRestFromMinSec(mins: number, secs: number): string {
  if (mins === 0) return `${secs} sec`;
  if (secs === 0) return `${mins} min`;
  return `${mins} min ${String(secs).padStart(2, '0')}`;
}

function closestOptionIndex(options: WheelOption<number>[], target: number): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  options.forEach((opt, idx) => {
    const dist = Math.abs(opt.value - target);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = idx;
    }
  });
  return bestIdx;
}

interface ParsedGoal {
  mode: 'reps' | 'duration' | 'range';
  reps: number;
  durationSec: number;
  rangeUnit: 'reps' | 'sec';
  rangeFrom: number;
  rangeTo: number;
  eachSide: boolean;
}

function parseGoalValue(raw: string): ParsedGoal {
  const clean = raw.trim().toLowerCase();
  const eachSide = clean.includes('ea') || clean.includes('côté') || clean.includes('cote');
  const isSec = clean.includes('sec') || /\d+\s*s\b/.test(clean);
  const isMin = clean.includes('min');

  const rangeMatch = clean.match(/(\d+)\s*[-–]\s*(\d+)/);
  if (rangeMatch) {
    const a = parseInt(rangeMatch[1], 10);
    const b = parseInt(rangeMatch[2], 10);
    const fromVal = Math.min(a, b);
    const toVal = Math.max(a, b);
    if (isSec) {
      return {
        mode: 'range',
        reps: 12,
        durationSec: fromVal,
        rangeUnit: 'sec',
        rangeFrom: RANGE_SEC_OPTIONS[closestOptionIndex(RANGE_SEC_OPTIONS, fromVal)].value,
        rangeTo: RANGE_SEC_OPTIONS[closestOptionIndex(RANGE_SEC_OPTIONS, toVal)].value,
        eachSide,
      };
    }
    return {
      mode: 'range',
      reps: Math.min(50, Math.max(1, fromVal)),
      durationSec: 45,
      rangeUnit: 'reps',
      rangeFrom: Math.min(50, Math.max(1, fromVal)),
      rangeTo: Math.min(50, Math.max(1, toVal)),
      eachSide,
    };
  }

  const minSecMatch = clean.match(/(\d+)\s*min\s*(\d+)/);
  if (minSecMatch) {
    const sec = parseInt(minSecMatch[1], 10) * 60 + parseInt(minSecMatch[2], 10);
    const nearest = DURATION_WHEEL_OPTIONS[closestOptionIndex(DURATION_WHEEL_OPTIONS, sec)].value;
    return {
      mode: 'duration',
      reps: 12,
      durationSec: nearest,
      rangeUnit: 'sec',
      rangeFrom: 30,
      rangeTo: 60,
      eachSide,
    };
  }

  const numMatch = clean.match(/\d+/);
  if (numMatch) {
    const n = parseInt(numMatch[0], 10);
    if (isSec || isMin) {
      const sec = isMin ? n * 60 : n;
      const nearest = DURATION_WHEEL_OPTIONS[closestOptionIndex(DURATION_WHEEL_OPTIONS, sec)].value;
      return {
        mode: 'duration',
        reps: 12,
        durationSec: nearest,
        rangeUnit: 'sec',
        rangeFrom: 30,
        rangeTo: 60,
        eachSide,
      };
    }
    return {
      mode: 'reps',
      reps: Math.min(50, Math.max(1, n)),
      durationSec: 45,
      rangeUnit: 'reps',
      rangeFrom: 10,
      rangeTo: 15,
      eachSide,
    };
  }

  return {
    mode: 'reps',
    reps: 12,
    durationSec: 45,
    rangeUnit: 'reps',
    rangeFrom: 10,
    rangeTo: 15,
    eachSide: false,
  };
}

function parseRestValue(raw: string): { mins: number; secs: number } {
  const clean = raw.trim().toLowerCase();
  const minSec = clean.match(/(\d+)\s*min\s*(\d+)/);
  if (minSec) {
    const m = Math.min(5, Math.max(0, parseInt(minSec[1], 10)));
    const s = Math.min(55, Math.max(0, Math.round(parseInt(minSec[2], 10) / 5) * 5));
    return { mins: m, secs: s };
  }
  const rangeMin = clean.match(/(\d+)\s*[-–]\s*(\d+)\s*min/);
  if (rangeMin) {
    const avgSec = Math.round(((parseInt(rangeMin[1], 10) + parseInt(rangeMin[2], 10)) / 2) * 60);
    return {
      mins: Math.min(5, Math.floor(avgSec / 60)),
      secs: Math.round((avgSec % 60) / 5) * 5,
    };
  }
  const singleMin = clean.match(/(\d+)\s*min/);
  if (singleMin) {
    return { mins: Math.min(5, Math.max(0, parseInt(singleMin[1], 10))), secs: 0 };
  }
  const singleSec = clean.match(/(\d+)\s*sec/);
  if (singleSec) {
    const total = parseInt(singleSec[1], 10);
    const clamped = Math.min(355, Math.max(0, total));
    const rounded = Math.round(clamped / 5) * 5;
    return {
      mins: Math.min(5, Math.floor(rounded / 60)),
      secs: rounded % 60,
    };
  }
  return { mins: 1, secs: 30 };
}

function parseSetsNumber(raw: string): number {
  const nums = raw.match(/\d+/g);
  if (!nums || nums.length === 0) return 3;
  const n = parseInt(nums[nums.length - 1], 10);
  return Math.min(10, Math.max(1, n));
}

interface WheelColumnProps<T extends string | number> {
  label?: string;
  options: WheelOption<T>[];
  selectedValue: T;
  onChange: (value: T) => void;
}

function WheelColumn<T extends string | number>({
  label,
  options,
  selectedValue,
  onChange,
}: WheelColumnProps<T>) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const isProgrammaticRef = useRef(false);
  const scrollEndTimerRef = useRef<number | null>(null);

  const selectedIdx = useMemo(() => {
    const idx = options.findIndex((o) => o.value === selectedValue);
    return idx >= 0 ? idx : 0;
  }, [options, selectedValue]);

  const [visualIdx, setVisualIdx] = useState(selectedIdx);

  // Sync scroll position on mount or when selectedValue changes externally (e.g. preset click / tab switch)
  useLayoutEffect(() => {
    setVisualIdx(selectedIdx);
    const el = scrollRef.current;
    if (!el) return;
    const targetTop = selectedIdx * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      isProgrammaticRef.current = true;
      el.scrollTop = targetTop;
      window.requestAnimationFrame(() => {
        isProgrammaticRef.current = false;
      });
    }
  }, [selectedIdx]);

  useEffect(() => {
    return () => {
      if (scrollEndTimerRef.current !== null) {
        window.clearTimeout(scrollEndTimerRef.current);
      }
    };
  }, []);

  const scrollToIndex = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(options.length - 1, idx));
      setVisualIdx(clamped);
      onChange(options[clamped].value);
      const el = scrollRef.current;
      if (el) {
        isProgrammaticRef.current = true;
        el.scrollTo({ top: clamped * ITEM_HEIGHT, behavior: 'smooth' });
        if (scrollEndTimerRef.current !== null) {
          window.clearTimeout(scrollEndTimerRef.current);
        }
        scrollEndTimerRef.current = window.setTimeout(() => {
          isProgrammaticRef.current = false;
        }, 260);
      }
    },
    [onChange, options]
  );

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const idx = Math.max(
      0,
      Math.min(options.length - 1, Math.round(el.scrollTop / ITEM_HEIGHT))
    );
    setVisualIdx(idx);
    if (!isProgrammaticRef.current && options[idx] && options[idx].value !== selectedValue) {
      onChange(options[idx].value);
    }
  }, [onChange, options, selectedValue]);

  return (
    <div className="flex flex-col items-center flex-1 min-w-0">
      {label && (
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#526075] mb-1.5">
          {label}
        </span>
      )}

      <button
        type="button"
        onClick={() => scrollToIndex(visualIdx - 1)}
        disabled={visualIdx <= 0}
        aria-label={`Option précédente${label ? ` (${label})` : ''}`}
        className="w-full py-1 flex items-center justify-center text-[#526075] hover:text-[#142644] disabled:opacity-25 transition-colors cursor-pointer"
      >
        <ChevronUp className="w-4 h-4" />
      </button>

      <div
        className="relative w-full overflow-hidden rounded-xl bg-[#F7F8FA] border border-[#E2E6EE]"
        style={{ height: CONTAINER_HEIGHT }}
      >
        {/* Center Highlight Selection Band */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1.5 right-1.5 rounded-lg bg-[#EEF2F7] border-y-2 border-[#B08D4B]/70 shadow-2xs z-0"
          style={{ top: SPACER_HEIGHT, height: ITEM_HEIGHT }}
        />

        {/* Top & Bottom Fade Masks for 3D drum depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#F7F8FA] via-[#F7F8FA]/80 to-transparent z-20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#F7F8FA] via-[#F7F8FA]/80 to-transparent z-20"
        />

        {/* Scroll-Snap Drum */}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="relative z-10 h-full overflow-y-auto snap-y snap-mandatory wheel-scrollbar-none overscroll-contain touch-pan-y"
          style={{
            paddingTop: SPACER_HEIGHT,
            paddingBottom: SPACER_HEIGHT,
          }}
        >
          {options.map((opt, idx) => {
            const dist = Math.abs(idx - visualIdx);
            const isCenter = dist === 0;
            return (
              <button
                key={`${String(opt.value)}-${idx}`}
                type="button"
                onClick={() => scrollToIndex(idx)}
                style={{ height: ITEM_HEIGHT }}
                className={`w-full snap-center flex items-center justify-center tabular-nums transition-all duration-100 select-none cursor-pointer ${
                  isCenter
                    ? 'text-lg font-extrabold text-[#0E1C33] scale-105'
                    : dist === 1
                      ? 'text-sm font-semibold text-[#526075] opacity-80'
                      : 'text-xs font-medium text-[#8694A8] opacity-55'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => scrollToIndex(visualIdx + 1)}
        disabled={visualIdx >= options.length - 1}
        aria-label={`Option suivante${label ? ` (${label})` : ''}`}
        className="w-full py-1 flex items-center justify-center text-[#526075] hover:text-[#142644] disabled:opacity-25 transition-colors cursor-pointer"
      >
        <ChevronDown className="w-4 h-4" />
      </button>
    </div>
  );
}

export interface WheelValuePickerProps {
  kind: WheelPickerKind;
  value: string;
  onChange: (nextValue: string) => void;
  placeholder?: string;
  ariaLabel: string;
  title?: string;
  /** Compact inline style inside table rows vs form-input style inside modals */
  variant?: 'row' | 'field' | 'pill' | 'inline';
  className?: string;
  id?: string;
}

export const WheelValuePicker: React.FC<WheelValuePickerProps> = ({
  kind,
  value,
  onChange,
  placeholder,
  ariaLabel,
  title,
  variant = 'row',
  className = '',
  id,
}) => {
  const [open, setOpen] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [manualText, setManualText] = useState(value);
  const manualInputRef = useRef<HTMLInputElement | null>(null);

  // Sets state
  const [setsNum, setSetsNum] = useState<number>(3);
  const [setsOverride, setSetsOverride] = useState<string | null>(null);

  // Goal state
  const [goalMode, setGoalMode] = useState<'reps' | 'duration' | 'range'>('reps');
  const [goalReps, setGoalReps] = useState<number>(12);
  const [goalDurationSec, setGoalDurationSec] = useState<number>(45);
  const [goalRangeUnit, setGoalRangeUnit] = useState<'reps' | 'sec'>('reps');
  const [goalRangeFrom, setGoalRangeFrom] = useState<number>(10);
  const [goalRangeTo, setGoalRangeTo] = useState<number>(15);
  const [goalEachSide, setGoalEachSide] = useState<boolean>(false);

  // Rest state
  const [restMins, setRestMins] = useState<number>(1);
  const [restSecs, setRestSecs] = useState<number>(30);
  const [restPresetOverride, setRestPresetOverride] = useState<string | null>(null);

  const openPicker = useCallback(() => {
    setManualMode(false);
    setManualText(value);

    if (kind === 'sets') {
      const trimmed = value.trim();
      setSetsNum(parseSetsNumber(trimmed));
      setSetsOverride(SETS_PRESETS.includes(trimmed) ? trimmed : null);
    } else if (kind === 'goal') {
      const parsed = parseGoalValue(value);
      setGoalMode(parsed.mode);
      setGoalReps(parsed.reps);
      setGoalDurationSec(parsed.durationSec);
      setGoalRangeUnit(parsed.rangeUnit);
      setGoalRangeFrom(parsed.rangeFrom);
      setGoalRangeTo(parsed.rangeTo);
      setGoalEachSide(parsed.eachSide);
    } else {
      const trimmed = value.trim();
      const parsed = parseRestValue(trimmed);
      setRestMins(parsed.mins);
      setRestSecs(parsed.secs);
      if (
        trimmed.toLowerCase() === 'as needed' ||
        trimmed === '1-2 min' ||
        trimmed === '2-3 min'
      ) {
        setRestPresetOverride(trimmed);
      } else {
        setRestPresetOverride(null);
      }
    }

    setOpen(true);
  }, [kind, value]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const computedWheelValue = useMemo((): string => {
    if (kind === 'sets') {
      return setsOverride ?? String(setsNum);
    }
    if (kind === 'goal') {
      const suffix = goalEachSide ? ' ea' : '';
      if (goalMode === 'reps') {
        return `${goalReps}${suffix}`;
      }
      if (goalMode === 'duration') {
        return `${formatDurationOption(goalDurationSec)}${suffix}`;
      }
      const lo = Math.min(goalRangeFrom, goalRangeTo);
      const hi = Math.max(goalRangeFrom, goalRangeTo);
      if (goalRangeUnit === 'sec') {
        return `${lo}-${hi} sec${suffix}`;
      }
      return `${lo}-${hi}${suffix}`;
    }
    if (restPresetOverride) return restPresetOverride;
    return formatRestFromMinSec(restMins, restSecs);
  }, [
    goalDurationSec,
    goalEachSide,
    goalMode,
    goalRangeFrom,
    goalRangeTo,
    goalRangeUnit,
    goalReps,
    kind,
    restMins,
    restPresetOverride,
    restSecs,
    setsNum,
    setsOverride,
  ]);

  const activePreview = manualMode ? manualText.trim() || value : computedWheelValue;

  const handleConfirm = useCallback(() => {
    const finalValue = manualMode ? manualText.trim() : computedWheelValue;
    if (finalValue) {
      onChange(finalValue);
    }
    setOpen(false);
  }, [computedWheelValue, manualMode, manualText, onChange]);

  const openManualInput = () => {
    setManualText(computedWheelValue || value);
    setManualMode(true);
    window.requestAnimationFrame(() => {
      manualInputRef.current?.focus();
    });
  };

  const modalTitle =
    title ??
    (kind === 'sets'
      ? 'Nombre de séries'
      : kind === 'goal'
        ? 'Objectif (répétitions ou durée)'
        : 'Temps de repos');

  const triggerClass =
    variant === 'inline'
      ? `flex-1 min-w-0 text-center text-xs font-semibold text-[#0E1C33] py-1.5 px-1 tabular-nums hover:bg-[#EEF2F7]/70 transition-colors cursor-pointer flex items-center justify-center gap-0.5 ${className}`
      : variant === 'pill'
        ? `inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-[#E2E6EE] hover:border-[#B08D4B] text-xs font-bold text-[#0E1C33] tabular-nums transition-colors cursor-pointer ${className}`
        : variant === 'field'
          ? `w-full px-3 py-2 text-sm bg-white border border-[#DFD3BA] hover:border-[#142644] rounded-lg tabular-nums font-semibold text-[#0E1C33] flex items-center justify-between gap-1.5 transition-colors cursor-pointer ${className}`
          : `w-full px-2.5 py-1.5 text-xs font-semibold text-[#0E1C33] bg-white border border-[#E2E6EE] hover:border-[#B08D4B] rounded-lg tabular-nums flex items-center justify-between gap-1 transition-colors cursor-pointer ${className}`;

  const rangeWheelOptions = goalRangeUnit === 'sec' ? RANGE_SEC_OPTIONS : REPS_WHEEL_OPTIONS;

  return (
    <>
      <button
        id={id}
        type="button"
        onClick={openPicker}
        aria-label={ariaLabel}
        title={`${modalTitle} — cliquer pour choisir sur la roue ou saisir`}
        className={triggerClass}
      >
        <span className={`truncate ${value ? '' : 'text-[#9AA8BE] font-normal'}`}>
          {value || placeholder || '—'}
        </span>
        {variant !== 'inline' && <ChevronDown className="w-3 h-3 text-[#8694A8] shrink-0" />}
      </button>

      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={modalTitle}
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 bg-[#0E1C33]/50 backdrop-blur-[2px]"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div className="safe-bottom w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#E2E6EE] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
              {/* Header */}
              <div className="px-4 py-3.5 bg-[#0E1C33] text-white border-b border-[#B08D4B]/35 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#DFD3BA]">
                    Sélection rapide
                  </p>
                  <h3 className="text-sm sm:text-base font-bold text-white truncate">
                    {modalTitle}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 rounded-lg bg-[#1E355B] border border-[#B08D4B]/45 text-xs font-extrabold text-[#DFD3BA] tabular-nums">
                    {activePreview || '—'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Fermer"
                    className="p-1.5 rounded-lg text-[#A8B6CC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Mode Bar: Roue vs Saisie libre */}
              <div className="px-4 pt-3 pb-2 bg-[#F7F8FA] border-b border-[#E2E6EE] flex items-center justify-between gap-2">
                {kind === 'goal' && !manualMode ? (
                  <div className="inline-flex items-center bg-white p-0.5 rounded-lg border border-[#E2E6EE]">
                    {(
                      [
                        { id: 'reps', label: 'Répétitions' },
                        { id: 'duration', label: 'Durée' },
                        { id: 'range', label: 'Fourchette' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setGoalMode(tab.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          goalMode === tab.id
                            ? 'bg-[#142644] text-white'
                            : 'text-[#526075] hover:text-[#142644]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs font-semibold text-[#526075]">
                    {manualMode
                      ? 'Saisie directe au clavier'
                      : 'Faites défiler la roue ou touchez une valeur'}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => (manualMode ? setManualMode(false) : openManualInput())}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
                    manualMode
                      ? 'bg-[#142644] text-white border-[#142644]'
                      : 'bg-white text-[#142644] border-[#D4DCE9] hover:border-[#B08D4B]'
                  }`}
                >
                  <Edit3 className="w-3 h-3" />
                  <span>{manualMode ? 'Roue' : 'Saisir'}</span>
                </button>
              </div>

              {/* Picker Body */}
              <div className="p-4 space-y-4 overflow-y-auto">
                {manualMode ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleConfirm();
                    }}
                    className="space-y-3 py-2"
                  >
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#526075] mb-1.5">
                        Valeur personnalisée
                      </label>
                      <input
                        ref={manualInputRef}
                        type="text"
                        value={manualText}
                        onChange={(e) => setManualText(e.target.value)}
                        placeholder={
                          kind === 'sets'
                            ? 'Ex. 3, 4, 2-3...'
                            : kind === 'goal'
                              ? 'Ex. 15 ea, 45 sec, 12 @ 16kg...'
                              : 'Ex. 90 sec, 1-2 min, as needed...'
                        }
                        className="w-full px-3.5 py-2.5 text-base sm:text-sm font-semibold text-[#0E1C33] bg-[#F7F8FA] focus:bg-white border border-[#142644] rounded-xl tabular-nums focus:outline-none"
                      />
                    </div>
                    <p className="text-xs text-[#526075]">
                      Vous pouvez revenir à la roue de sélection à tout moment via le bouton « Roue » ci-dessus.
                    </p>
                  </form>
                ) : (
                  <>
                    {/* SETS WHEEL */}
                    {kind === 'sets' && (
                      <div className="space-y-3">
                        <div className="max-w-[180px] mx-auto">
                          <WheelColumn
                            label="Séries"
                            options={SETS_WHEEL_OPTIONS}
                            selectedValue={setsNum}
                            onChange={(n) => {
                              setSetsNum(n);
                              setSetsOverride(null);
                            }}
                          />
                        </div>

                        <div className="pt-2 border-t border-[#EEF2F7]">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#526075] mb-1.5 text-center">
                            Fourchettes rapides
                          </span>
                          <div className="flex items-center justify-center gap-2">
                            {SETS_PRESETS.map((preset) => {
                              const active = setsOverride === preset;
                              return (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => setSetsOverride(active ? null : preset)}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums border transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[#B08D4B] text-[#0E1C33] border-[#B08D4B]'
                                      : 'bg-[#F7F8FA] text-[#142644] border-[#E2E6EE] hover:border-[#B08D4B]'
                                  }`}
                                >
                                  {preset} séries
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* GOAL WHEEL (Reps / Duration / Range) */}
                    {kind === 'goal' && (
                      <div className="space-y-3">
                        {goalMode === 'reps' && (
                          <div className="max-w-[190px] mx-auto">
                            <WheelColumn
                              label="Répétitions"
                              options={REPS_WHEEL_OPTIONS}
                              selectedValue={goalReps}
                              onChange={setGoalReps}
                            />
                          </div>
                        )}

                        {goalMode === 'duration' && (
                          <div className="max-w-[210px] mx-auto">
                            <WheelColumn
                              label="Durée de maintien"
                              options={DURATION_WHEEL_OPTIONS}
                              selectedValue={goalDurationSec}
                              onChange={setGoalDurationSec}
                            />
                          </div>
                        )}

                        {goalMode === 'range' && (
                          <div className="space-y-2.5">
                            <div className="flex justify-center">
                              <div className="inline-flex items-center bg-[#F7F8FA] p-0.5 rounded-lg border border-[#E2E6EE]">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setGoalRangeUnit('reps');
                                    setGoalRangeFrom(10);
                                    setGoalRangeTo(15);
                                  }}
                                  className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                                    goalRangeUnit === 'reps'
                                      ? 'bg-[#142644] text-white'
                                      : 'text-[#526075]'
                                  }`}
                                >
                                  Répétitions
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setGoalRangeUnit('sec');
                                    setGoalRangeFrom(30);
                                    setGoalRangeTo(60);
                                  }}
                                  className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                                    goalRangeUnit === 'sec'
                                      ? 'bg-[#142644] text-white'
                                      : 'text-[#526075]'
                                  }`}
                                >
                                  Secondes
                                </button>
                              </div>
                            </div>

                            <div className="flex items-center gap-3 max-w-[300px] mx-auto">
                              <WheelColumn
                                label="Minimum"
                                options={rangeWheelOptions}
                                selectedValue={goalRangeFrom}
                                onChange={(val) => {
                                  setGoalRangeFrom(val);
                                  if (val > goalRangeTo) setGoalRangeTo(val);
                                }}
                              />
                              <span className="text-lg font-extrabold text-[#B08D4B] pt-4">–</span>
                              <WheelColumn
                                label="Maximum"
                                options={rangeWheelOptions}
                                selectedValue={goalRangeTo}
                                onChange={(val) => {
                                  setGoalRangeTo(val);
                                  if (val < goalRangeFrom) setGoalRangeFrom(val);
                                }}
                              />
                            </div>
                          </div>
                        )}

                        {/* Toggle Par côté (ea) */}
                        <div className="pt-2 border-t border-[#EEF2F7] flex items-center justify-between gap-3">
                          <div>
                            <span className="text-xs font-bold text-[#0E1C33]">
                              Unilatéral / Par côté (ea)
                            </span>
                            <p className="text-[11px] text-[#526075]">
                              Ajoute « ea » (chaque jambe / côté)
                            </p>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={goalEachSide}
                            onClick={() => setGoalEachSide((v) => !v)}
                            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                              goalEachSide ? 'bg-[#B08D4B]' : 'bg-[#CBD3E1]'
                            }`}
                          >
                            <span
                              className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform ${
                                goalEachSide ? 'translate-x-5.5' : 'translate-x-1'
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* REST WHEEL (Minutes + Secondes + Raccourcis) */}
                    {kind === 'rest' && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-3 max-w-[290px] mx-auto">
                          <WheelColumn
                            label="Minutes"
                            options={REST_MIN_OPTIONS}
                            selectedValue={restMins}
                            onChange={(m) => {
                              setRestMins(m);
                              setRestPresetOverride(null);
                            }}
                          />
                          <span className="text-lg font-extrabold text-[#B08D4B] pt-4">:</span>
                          <WheelColumn
                            label="Secondes"
                            options={REST_SEC_OPTIONS}
                            selectedValue={restSecs}
                            onChange={(s) => {
                              setRestSecs(s);
                              setRestPresetOverride(null);
                            }}
                          />
                        </div>

                        <div className="pt-2 border-t border-[#EEF2F7]">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#526075] mb-1.5 text-center">
                            Raccourcis rapides
                          </span>
                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            {REST_PRESETS.map((preset) => {
                              const active = computedWheelValue === preset.value;
                              return (
                                <button
                                  key={preset.value}
                                  type="button"
                                  onClick={() => {
                                    if (
                                      preset.value === 'as needed' ||
                                      preset.value === '1-2 min'
                                    ) {
                                      setRestPresetOverride(preset.value);
                                    } else {
                                      setRestPresetOverride(null);
                                      const parsed = parseRestValue(preset.value);
                                      setRestMins(parsed.mins);
                                      setRestSecs(parsed.secs);
                                    }
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums border transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[#B08D4B] text-[#0E1C33] border-[#B08D4B]'
                                      : 'bg-[#F7F8FA] text-[#142644] border-[#E2E6EE] hover:border-[#B08D4B]'
                                  }`}
                                >
                                  {preset.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Footer Confirm / Cancel */}
              <div className="px-4 py-3 bg-[#F7F8FA] border-t border-[#E2E6EE] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#526075] hover:bg-[#E2E6EE]/60 transition-colors cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-[#142644] hover:bg-[#1E355B] text-white shadow-xs transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 text-[#DFD3BA]" />
                  Valider ({activePreview || '—'})
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
