import React, { useEffect, useState } from 'react';
import {
  Activity,
  Check,
  ChevronDown,
  CheckCircle2,
  Flame,
  Info,
  Plus,
  Repeat,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { isWarmupEntry } from '../data/templates';
import { ZONE_BY_ID } from '../data/exercises';
import { useProgramStore } from '../store/useProgramStore';
import type { DayIndex, Exercise, ExerciseEntry } from '../types/program';
import { assessPainTolerance, parseTimerSuggestion } from '../utils/painUtils';
import { AddRowModal } from './AddRowModal';
import { ExercisePickerModal } from './ExercisePickerModal';
import { WheelValuePicker } from './WheelValuePicker';

interface FocusSessionModalProps {
  weekNumber: number;
  dayIndex: DayIndex;
  onClose: () => void;
  onInspectExercise: (exercise: Exercise) => void;
}

const countSets = (entries: ExerciseEntry[]) =>
  entries.reduce((sum, e) => sum + e.completedSets.length, 0);
const countDoneSets = (entries: ExerciseEntry[]) =>
  entries.reduce((sum, e) => sum + e.completedSets.filter(Boolean).length, 0);

interface FocusExerciseCardProps {
  weekNumber: number;
  dayIndex: DayIndex;
  isA: boolean;
  entry: ExerciseEntry;
  onPick: (entry: ExerciseEntry) => void;
  onInspectExercise: (exercise: Exercise) => void;
}

/** Carte d'exercice du mode Focus, identique pour l'échauffement et la séance */
const FocusExerciseCard: React.FC<FocusExerciseCardProps> = ({
  weekNumber,
  dayIndex,
  isA,
  entry,
  onPick,
  onInspectExercise,
}) => {
  const {
    getExerciseById,
    getCategoryById,
    toggleSetCheck,
    toggleEntryCompleted,
    updateEntry,
    removeRowFromDay,
    launchTimer,
  } = useProgramStore();
  const [confirmRemove, setConfirmRemove] = useState(false);

  const ex = getExerciseById(entry.exerciseId);
  const cat = getCategoryById(entry.categoryId);
  const customName = entry.customExerciseName.trim();
  const isChosen = Boolean(ex || customName);
  const title = ex?.name ?? (customName || `Choisir : ${cat?.shortName ?? entry.blockCode}`);
  const suggestion = parseTimerSuggestion(entry.goal, entry.rest, ex?.isUnilateral);

  return (
    <div
      data-focus-entry={entry.blockCode}
      className={`clinical-card rounded-2xl p-4 sm:p-5 space-y-4 transition-colors ${
        entry.completed ? 'bg-[#EDF5F2]/55 border-[#BBD9CE]' : 'bg-white'
      }`}
    >
      {/* Top Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span
              className={`px-2 py-0.5 rounded text-xs font-bold tabular-nums ${
                entry.blockCode.startsWith('A')
                  ? isA
                    ? 'bg-[#142644] text-white'
                    : 'bg-[#B08D4B] text-[#0E1C33]'
                  : 'bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]'
              }`}
            >
              {entry.blockCode}
            </span>
            {entry.optional && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]">
                Optionnel
              </span>
            )}
            {ex?.level !== null && ex?.level !== undefined && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#EEF2F7] text-[#142644] tabular-nums">
                Niveau {ex.level}
              </span>
            )}
          </div>
          <button
              type="button"
              onClick={() => onPick(entry)}
              title="Choisir ou changer l’exercice"
              className={`w-full text-left flex items-center gap-1.5 text-base sm:text-lg font-extrabold leading-snug cursor-pointer hover:text-[#8C6D32] ${
                isChosen ? 'text-[#0E1C33]' : 'text-[#8C6D32]'
              }`}
            >
              <span>{title}</span>
              <ChevronDown className="w-4 h-4 shrink-0 text-[#8694A8]" />
            </button>
          <div className="flex flex-wrap items-center gap-1.5 mt-2 text-xs text-[#526075] tabular-nums">
            <span className="inline-flex items-center gap-1">
              <span>Séries :</span>
              <WheelValuePicker
                kind="sets"
                value={entry.sets}
                onChange={(next) =>
                  updateEntry(weekNumber, dayIndex, entry.id, { sets: next })
                }
                ariaLabel="Modifier les séries"
                variant="pill"
              />
            </span>
            <span className="inline-flex items-center gap-1">
              <span>Objectif :</span>
              <WheelValuePicker
                kind="goal"
                value={entry.goal}
                onChange={(next) =>
                  updateEntry(weekNumber, dayIndex, entry.id, { goal: next })
                }
                ariaLabel="Modifier l’objectif"
                variant="pill"
              />
            </span>
            <span className="inline-flex items-center gap-1">
              <span>Repos :</span>
              <WheelValuePicker
                kind="rest"
                value={entry.rest}
                onChange={(next) =>
                  updateEntry(weekNumber, dayIndex, entry.id, { rest: next })
                }
                ariaLabel="Modifier le repos"
                variant="pill"
              />
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {ex && (
            <button
              type="button"
              onClick={() => onInspectExercise(ex)}
              className="p-2 rounded-xl bg-[#EEF2F7] text-[#142644] hover:bg-[#E1E9F4] cursor-pointer"
              title="Critère & vidéos"
            >
              <Info className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              launchTimer(suggestion.mode, suggestion.seconds, title)
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F5EFE2] hover:bg-[#ECE2CE] text-[#8C6D32] border border-[#DFD3BA] text-xs font-bold tabular-nums cursor-pointer"
          >
            <Timer className="w-4 h-4" />
            {suggestion.mode === 'bilateral'
              ? `Iso ${suggestion.seconds}s`
              : `${suggestion.seconds}s`}
          </button>
        </div>
      </div>

      {/* Large Tactile Set Check Buttons */}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {entry.completedSets.map((done, sIdx) => (
          <button
            key={sIdx}
            type="button"
            onClick={() => toggleSetCheck(weekNumber, dayIndex, entry.id, sIdx)}
            className={`py-3 rounded-xl text-sm font-bold tabular-nums border-2 flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              done
                ? 'bg-[#2E6F5E] text-white border-[#2E6F5E] shadow-xs'
                : 'bg-[#F7F8FA] text-[#0E1C33] border-[#E2E6EE] hover:border-[#142644]'
            }`}
          >
            {done && <Check className="w-4 h-4 stroke-[2.5]" />}
            Série {sIdx + 1}
          </button>
        ))}
      </div>

      {/* Quick Notes Input */}
      <textarea
        rows={2}
        value={entry.notes}
        onChange={(e) =>
          updateEntry(weekNumber, dayIndex, entry.id, { notes: e.target.value })
        }
        placeholder="Notes de séance (charge utilisée, tempo, côté gauche/droit, ressenti)..."
        className="w-full px-3.5 py-2.5 text-sm bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-xl text-[#0E1C33] placeholder:text-[#8694A8] focus:outline-none focus:border-[#142644]"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => toggleEntryCompleted(weekNumber, dayIndex, entry.id)}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
            entry.completed
              ? 'bg-[#2E6F5E] text-white border-[#2E6F5E]'
              : 'bg-white text-[#142644] border-[#D4DCE9] hover:border-[#142644]'
          }`}
        >
          <Check className="w-4 h-4" />
          {entry.completed ? 'Exercice validé' : 'Valider l’exercice'}
        </button>

        {confirmRemove ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => removeRowFromDay(weekNumber, dayIndex, entry.id)}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-[#9E4747] text-white cursor-pointer"
            >
              Supprimer
            </button>
            <button
              type="button"
              onClick={() => setConfirmRemove(false)}
              className="px-3 py-2 rounded-xl text-xs font-semibold text-[#526075] hover:bg-[#EEF2F7] cursor-pointer"
            >
              Annuler
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmRemove(true)}
            aria-label={`Retirer l’exercice ${entry.blockCode} de la séance`}
            title="Retirer de la séance"
            className="p-2 rounded-xl text-[#8694A8] hover:text-[#9E4747] hover:bg-[#F8EEEE] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export const FocusSessionModal: React.FC<FocusSessionModalProps> = ({
  weekNumber,
  dayIndex,
  onClose,
  onInspectExercise,
}) => {
  const {
    state,
    updateDayPain,
    toggleDayCompleted,
    addRowToDay,
    selectExerciseForEntry,
    setCustomExerciseNameForEntry,
  } = useProgramStore();

  const [showWarmup, setShowWarmup] = useState(true);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [addGroup, setAddGroup] = useState<'WU' | 'B' | null>(null);

  const week = state.weeks.find((w) => w.weekNumber === weekNumber);
  const day = week?.days.find((d) => d.dayIndex === dayIndex);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Échap ferme d'abord la fenêtre ouverte par-dessus le mode Focus
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  if (!week || !day) return null;

  const isA = day.sessionType === 'A';
  const tolerance = assessPainTolerance(day.pain);

  const dayWarmupEntries = day.entries.filter(isWarmupEntry);
  const mainDayEntries = day.entries.filter((e) => !isWarmupEntry(e));

  const visibleEntries = state.settings.hideOptionalBlocks
    ? mainDayEntries.filter((e) => !e.optional)
    : mainDayEntries;

  const countedEntries = state.settings.hideOptionalBlocks
    ? visibleEntries
    : [...dayWarmupEntries, ...visibleEntries];
  const totalSets = countSets(countedEntries);
  const doneSets = countDoneSets(countedEntries);

  const picking = day.entries.find((e) => e.id === pickingId);
  const cardProps = {
    weekNumber,
    dayIndex,
    isA,
    onPick: (entry: ExerciseEntry) => setPickingId(entry.id),
    onInspectExercise,
  };

  return (
    <>
    <div className="fixed inset-0 z-40 bg-[#F7F8FA] overflow-y-auto pb-28">
      {/* Sticky Top Focus Bar */}
      <div
        className={`safe-top sticky top-0 z-20 border-b shadow-xs ${
          isA
            ? 'bg-[#0E1C33] text-white border-[#B08D4B]/35'
            : 'bg-[#142644] text-white border-[#B08D4B]/50'
        }`}
      >
        <div className="max-w-2xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                  isA
                    ? 'bg-[#1E355B] text-[#DFD3BA] border border-[#B08D4B]/40'
                    : 'bg-[#B08D4B] text-[#0E1C33]'
                }`}
              >
                Séance {day.sessionType} · {ZONE_BY_ID[day.zone ?? 'hip'].label}
              </span>
              <span className="text-xs text-[#C4D0E2] tabular-nums">
                {doneSets}/{totalSets} séries
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-white mt-0.5 tabular-nums truncate">
              Semaine {weekNumber} — Jour {dayIndex}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => toggleDayCompleted(weekNumber, dayIndex)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                day.completed
                  ? 'bg-[#2E6F5E] text-white'
                  : 'bg-[#B08D4B] text-[#0E1C33] hover:bg-[#C19D59]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {day.completed ? 'Validée' : 'Terminer'}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              aria-label="Quitter le mode Focus"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Centered Mobile-First Workout Stack */}
      <div className="max-w-2xl mx-auto px-4 py-5 space-y-4">
        {/* Optional Warmup Accordion (Per Session) */}
        {!state.settings.hideOptionalBlocks && dayWarmupEntries.length > 0 && (
          <div className="clinical-card rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowWarmup((v) => !v)}
              className="w-full px-4 py-3 bg-white flex items-center justify-between text-left cursor-pointer"
            >
              <span className="flex items-center gap-2 text-xs font-bold text-[#0E1C33]">
                <Flame className="w-4 h-4 text-[#B08D4B]" />
                Échauffement dynamique (WU · Optionnel)
              </span>
              <span className="text-xs font-semibold text-[#526075] shrink-0">
                <span className="tabular-nums">
                  {countDoneSets(dayWarmupEntries)}/{countSets(dayWarmupEntries)} séries
                </span>
                {' · '}
                {showWarmup ? 'Replier' : 'Déplier'}
              </span>
            </button>
            {showWarmup && (
              <div className="p-2.5 sm:p-4 space-y-3 border-t border-[#EEF2F7] bg-[#F7F8FA]">
                {dayWarmupEntries.map((entry) => (
                  <FocusExerciseCard key={entry.id} entry={entry} {...cardProps} />
                ))}
                <button
                  id="focus-add-warmup"
                  type="button"
                  onClick={() => setAddGroup('WU')}
                  className="w-full py-2.5 rounded-xl border-2 border-dashed border-[#C7D0DF] hover:border-[#B08D4B] text-xs font-bold text-[#142644] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[#B08D4B]" />
                  Ajouter un échauffement
                </button>
              </div>
            )}
          </div>
        )}

        {/* Circuit Instruction Pill */}
        <div className="px-3.5 py-2.5 rounded-xl bg-[#EEF2F7] border border-[#D4DFEE] flex items-center gap-2 text-xs text-[#142644]">
          <Repeat className="w-4 h-4 text-[#B08D4B] shrink-0" />
          <span>
            <strong>Exercices d’un même bloc (A1, A2…) :</strong> 1 série de chacun à la suite, puis
            répétez avant de passer au bloc suivant.
          </span>
        </div>

        {/* Exercise Focus Cards */}
        {visibleEntries.map((entry) => (
          <FocusExerciseCard key={entry.id} entry={entry} {...cardProps} />
        ))}

        <button
          id="focus-add-exercise"
          type="button"
          onClick={() => setAddGroup('B')}
          className="w-full py-3 rounded-2xl border-2 border-dashed border-[#C7D0DF] hover:border-[#B08D4B] text-sm font-bold text-[#142644] flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#B08D4B]" />
          Ajouter un exercice
        </button>

        {/* End of Session 24h Pain Card */}
        <div
          className="clinical-card rounded-2xl p-4 sm:p-5 space-y-4"
          style={{
            backgroundColor: tolerance.bgColor,
            borderColor: tolerance.borderColor,
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0E1C33]">
              <Activity className="w-4 h-4" style={{ color: tolerance.color }} />
              Suivi Douleur &amp; Règle des 24h
            </div>
            <span
              className="text-xs font-bold px-2.5 py-1 rounded-md bg-white border"
              style={{ color: tolerance.color, borderColor: tolerance.borderColor }}
            >
              {tolerance.label}
            </span>
          </div>

          <div className="space-y-3">
            <div className="bg-white rounded-xl p-3 border border-[#E2E6EE]">
              <div className="flex justify-between text-xs font-bold text-[#0E1C33] mb-2">
                <span>Inconfort pendant la séance</span>
                <span className="tabular-nums">{day.pain.during ?? '—'} / 10</span>
              </div>
              <div className="grid grid-cols-11 gap-1">
                {Array.from({ length: 11 }, (_, n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => updateDayPain(weekNumber, dayIndex, { during: n })}
                    className={`py-2 rounded-lg text-xs font-bold tabular-nums border cursor-pointer ${
                      day.pain.during === n
                        ? 'bg-[#142644] text-white border-[#142644]'
                        : 'bg-[#F7F8FA] text-[#526075] border-[#E2E6EE]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl p-3 border border-[#E2E6EE]">
              <div className="flex justify-between text-xs font-bold text-[#0E1C33] mb-2">
                <span>Réaction le lendemain (24h)</span>
                <span className="tabular-nums">{day.pain.after24h ?? '—'} / 10</span>
              </div>
              <div className="grid grid-cols-11 gap-1">
                {Array.from({ length: 11 }, (_, n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => updateDayPain(weekNumber, dayIndex, { after24h: n })}
                    className={`py-2 rounded-lg text-xs font-bold tabular-nums border cursor-pointer ${
                      day.pain.after24h === n
                        ? 'bg-[#B08D4B] text-[#0E1C33] border-[#B08D4B]'
                        : 'bg-[#F7F8FA] text-[#526075] border-[#E2E6EE]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              value={day.pain.summary}
              onChange={(e) =>
                updateDayPain(weekNumber, dayIndex, { summary: e.target.value })
              }
              placeholder="Bilan rapide de la séance..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E2E6EE] rounded-xl text-[#0E1C33] focus:outline-none focus:border-[#142644]"
            />
          </div>
        </div>
      </div>
    </div>

      <ExercisePickerModal
        open={picking !== undefined}
        onClose={() => setPickingId(null)}
        categoryId={picking?.categoryId ?? ''}
        selectedExerciseId={picking?.exerciseId ?? null}
        customExerciseName={picking?.customExerciseName ?? ''}
        onSelectExercise={(exerciseId) =>
          picking && selectExerciseForEntry(weekNumber, dayIndex, picking.id, exerciseId)
        }
        onSelectCustomName={(name) =>
          picking && setCustomExerciseNameForEntry(weekNumber, dayIndex, picking.id, name)
        }
      />

      <AddRowModal
        open={addGroup !== null}
        initialBlockGroup={addGroup ?? 'B'}
        weekNumber={weekNumber}
        day={day}
        hideOptionalBlocks={state.settings.hideOptionalBlocks}
        onClose={() => setAddGroup(null)}
        onConfirm={(options) => {
          addRowToDay(weekNumber, dayIndex, options);
          if (options.blockGroup === 'WU') setShowWarmup(true);
        }}
      />
    </>
  );
};
