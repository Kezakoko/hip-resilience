import React, { useState } from 'react';
import { CalendarDays, CheckCircle2, ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { getWeekDateRange, isPlannedDay, isWeekCompleted, nextExtraDayIndex } from '../data/templates';
import { useProgramStore } from '../store/useProgramStore';
import type { DayIndex, Exercise, WeekPlan } from '../types/program';
import { SessionCard } from './SessionCard';
import { SwapSessionModal } from './SwapSessionModal';

interface WeekSectionProps {
  week: WeekPlan;
  /** Replie la semaine si toutes ses séances sont validées */
  foldWhenDone: boolean;
  isArchived: boolean;
  isStartWeek: boolean;
  onInspectExercise: (exercise: Exercise) => void;
  onOpenFocus: (weekNumber: number, dayIndex: DayIndex) => void;
}

export const WeekSection: React.FC<WeekSectionProps> = ({
  week,
  foldWhenDone,
  isArchived,
  isStartWeek,
  onInspectExercise,
  onOpenFocus,
}) => {
  const { state } = useProgramStore();
  const { settings } = state;
  const [addOpen, setAddOpen] = useState(false);
  const [reopened, setReopened] = useState(false);
  const folds = foldWhenDone && isWeekCompleted(week);

  const dateRange = getWeekDateRange(
    week.weekNumber,
    settings.startWeek,
    settings.startDate
  );

  const completedDays = week.days.filter((d) => d.completed).length;
  // Les séances validées passent sous celles qui restent à faire
  const orderedDays = [
    ...week.days.filter((d) => !d.completed),
    ...week.days.filter((d) => d.completed),
  ];
  const plannedDays = week.days.filter(isPlannedDay);
  const patternStr = plannedDays.map((d) => d.sessionType).join(' · ');

  if (folds && !reopened) {
    return (
      <button
        id={`reopen-week-${week.weekNumber}`}
        type="button"
        aria-expanded={false}
        onClick={() => setReopened(true)}
        className="clinical-card w-full rounded-xl px-4 py-3.5 flex items-center justify-between gap-3 text-left border-l-4 border-l-[#2E6F5E] hover:bg-[#EDF5F2] cursor-pointer"
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 className="w-5 h-5 text-[#2E6F5E] shrink-0" />
          <span className="min-w-0">
            <span className="block text-sm font-bold text-[#0E1C33] tabular-nums">
              Semaine {week.weekNumber} terminée
            </span>
            <span className="block text-xs text-[#526075] tabular-nums mt-0.5">
              {dateRange.label} · {completedDays}/{plannedDays.length} séances
            </span>
          </span>
        </span>
        <span className="text-xs font-semibold text-[#526075] flex items-center gap-1 shrink-0">
          Déplier
          <ChevronDown className="w-4 h-4" />
        </span>
      </button>
    );
  }

  return (
    <section
      className={`space-y-4 transition-opacity ${
        isArchived ? 'opacity-65 hover:opacity-100' : ''
      }`}
    >
      {/* Week Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b-2 border-[#142644]">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <h2 className="text-lg sm:text-xl font-extrabold text-[#0E1C33] tabular-nums">
              Semaine {week.weekNumber}
            </h2>
            {isStartWeek && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#B08D4B] text-[#0E1C33]">
                Départ prépa
              </span>
            )}
            {isArchived && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-[#E2E6EE] text-[#526075]">
                Antérieure / Archivée
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-[#526075] tabular-nums">
            <CalendarDays className="w-3.5 h-3.5 text-[#B08D4B]" />
            <span>{dateRange.label}</span>
          </div>

          <span className="px-2 py-0.5 rounded bg-[#EEF2F7] text-[#142644] text-[11px] font-bold tracking-wider tabular-nums">
            {patternStr}
          </span>
        </div>

        {/* Weekly Completion Progress */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1">
            {plannedDays.map((d) => (
              <span
                key={d.id}
                title={`Jour ${d.dayIndex} (${d.sessionType}) — ${
                  d.completed ? 'Validée' : 'À faire'
                }`}
                className={`w-6 h-2 rounded-full transition-colors ${
                  d.completed
                    ? 'bg-[#2E6F5E]'
                    : d.sessionType === 'A'
                      ? 'bg-[#142644]/20'
                      : 'bg-[#B08D4B]/30'
                }`}
              />
            ))}
          </div>
          <span className="text-xs font-bold text-[#0E1C33] tabular-nums">
            {completedDays}/{plannedDays.length} séances
          </span>
          {folds && (
            <button
              type="button"
              aria-expanded={true}
              onClick={() => setReopened(false)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white text-[#142644] border border-[#D4DCE9] text-[11px] font-semibold cursor-pointer"
            >
              Replier
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Training Days (each containing its own optional collapsible WU) */}
      <div className="space-y-4">
        {orderedDays.map((day) => (
          <SessionCard
            key={`${day.id}-${day.zone ?? 'hip'}-${day.sessionType}`}
            weekNumber={week.weekNumber}
            day={day}
            hideOptionalBlocks={settings.hideOptionalBlocks}
            onInspectExercise={onInspectExercise}
            onOpenFocus={onOpenFocus}
          />
        ))}

        {nextExtraDayIndex(week.days) !== null && (
          <button
            id={`add-session-w${week.weekNumber}`}
            type="button"
            onClick={() => setAddOpen(true)}
            className="w-full py-3 rounded-xl border-2 border-dashed border-[#C7D0DF] hover:border-[#B08D4B] text-sm font-bold text-[#142644] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#B08D4B]" />
            Ajouter une séance à la semaine {week.weekNumber}
          </button>
        )}
      </div>

      {addOpen && (
        <SwapSessionModal
          weekNumber={week.weekNumber}
          day={null}
          onClose={() => setAddOpen(false)}
        />
      )}
    </section>
  );
};
