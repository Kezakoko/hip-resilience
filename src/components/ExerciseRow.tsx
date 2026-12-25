import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  History,
  Info,
  Minus,
  Plus,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { useProgramStore } from '../store/useProgramStore';
import type { DayIndex, Exercise, ExerciseEntry, SessionType } from '../types/program';
import { parseTimerSuggestion } from '../utils/painUtils';
import { ExercisePickerModal } from './ExercisePickerModal';
import { WheelValuePicker } from './WheelValuePicker';

interface ExerciseRowProps {
  weekNumber: number;
  target: 'WU' | DayIndex;
  sessionType: SessionType | 'WU';
  entry: ExerciseEntry;
  canRemove: boolean;
  onInspectExercise: (exercise: Exercise) => void;
}

export const ExerciseRow: React.FC<ExerciseRowProps> = ({
  weekNumber,
  target,
  sessionType,
  entry,
  canRemove,
  onInspectExercise,
}) => {
  const {
    getExerciseById,
    getCategoryById,
    updateEntry,
    selectExerciseForEntry,
    setCustomExerciseNameForEntry,
    toggleSetCheck,
    toggleEntryCompleted,
    removeRowFromDay,
    getExerciseHistory,
    launchTimer,
  } = useProgramStore();

  const [pickerOpen, setPickerOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const exercise = getExerciseById(entry.exerciseId);
  const category = getCategoryById(entry.categoryId);

  const displayName = exercise
    ? exercise.name
    : entry.customExerciseName.trim()
      ? entry.customExerciseName
      : null;

  const history = useMemo(() => {
    if (!historyOpen) return [];
    return getExerciseHistory(
      entry.exerciseId,
      entry.customExerciseName,
      weekNumber,
      target
    );
  }, [historyOpen, getExerciseHistory, entry.exerciseId, entry.customExerciseName, weekNumber, target]);

  const adjustSets = (delta: number) => {
    const matches = entry.sets.match(/\d+/g);
    const currentNum = matches ? parseInt(matches[matches.length - 1], 10) : 3;
    const nextNum = Math.min(Math.max(currentNum + delta, 1), 8);
    updateEntry(weekNumber, target, entry.id, { sets: String(nextNum) });
  };

  const handleLaunchRowTimer = () => {
    const suggestion = parseTimerSuggestion(
      entry.goal,
      entry.rest,
      exercise?.isUnilateral
    );
    launchTimer(
      suggestion.mode,
      suggestion.seconds,
      displayName ?? category?.shortName ?? entry.blockCode
    );
  };

  const blockBadgeClass =
    sessionType === 'WU'
      ? 'bg-[#EEF2F7] text-[#526075] border-[#D7E0EC]'
      : entry.blockCode.startsWith('A')
        ? sessionType === 'A'
          ? 'bg-[#142644] text-white border-[#142644]'
          : 'bg-[#B08D4B] text-[#0E1C33] border-[#B08D4B]'
        : 'bg-[#F5EFE2] text-[#8C6D32] border-[#DFD3BA]';

  return (
    <>
      <div
        className={`group relative transition-colors ${
          entry.completed ? 'bg-[#EDF5F2]/45' : 'bg-white hover:bg-[#FAFBFD]'
        }`}
      >
        {/* Desktop & Tablet Structured Table Grid (lg+) / Mobile Card */}
        <div className="px-3 py-2.5 sm:px-3.5 grid grid-cols-1 lg:grid-cols-[76px_minmax(200px,1.4fr)_104px_130px_104px_minmax(175px,1.05fr)_126px] gap-2.5 lg:gap-2 items-start lg:items-center">
          {/* Col 1: Check + Block Code */}
          <div className="flex items-center justify-between lg:justify-start gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleEntryCompleted(weekNumber, target, entry.id)}
                title={entry.completed ? 'Marquer comme non terminé' : 'Valider l’exercice'}
                className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                  entry.completed
                    ? 'bg-[#2E6F5E] border-[#2E6F5E] text-white'
                    : 'bg-white border-[#C8D1DF] hover:border-[#142644]'
                }`}
              >
                {entry.completed && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
              </button>
              <span
                className={`inline-flex items-center justify-center min-w-[34px] px-1.5 py-0.5 rounded text-[11px] font-bold tracking-wide border tabular-nums ${blockBadgeClass}`}
              >
                {entry.blockCode}
              </span>
              {entry.optional && (
                <span className="lg:hidden inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]">
                  Optionnel
                </span>
              )}
            </div>

            {/* Mobile quick action buttons */}
            <div className="flex lg:hidden items-center gap-1">
              {exercise && (
                <button
                  type="button"
                  onClick={() => onInspectExercise(exercise)}
                  className="p-1.5 rounded-md text-[#526075] hover:text-[#142644] hover:bg-[#EEF2F7] cursor-pointer"
                  title="Critère & vidéos"
                >
                  <Info className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setHistoryOpen((v) => !v)}
                className={`p-1.5 rounded-md cursor-pointer ${
                  historyOpen
                    ? 'bg-[#142644] text-white'
                    : 'text-[#526075] hover:text-[#142644] hover:bg-[#EEF2F7]'
                }`}
                title="Historique de cet exercice"
              >
                <History className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleLaunchRowTimer}
                className="p-1.5 rounded-md text-[#526075] hover:text-[#8C6D32] hover:bg-[#F5EFE2] cursor-pointer"
                title="Lancer le chrono"
              >
                <Timer className="w-4 h-4" />
              </button>
              {canRemove && (
                <button
                  type="button"
                  onClick={() => removeRowFromDay(weekNumber, target, entry.id)}
                  className="p-1.5 rounded-md text-[#8694A8] hover:text-[#9E4747] hover:bg-[#F8EEEE] cursor-pointer"
                  title="Supprimer cette ligne"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Col 2: Smart Exercise Selector + Set Check Pills */}
          <div className="min-w-0 space-y-1.5">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className={`w-full text-left px-2.5 py-1.5 rounded-lg border transition-all flex items-center justify-between gap-2 cursor-pointer ${
                displayName
                  ? 'bg-white border-[#E2E6EE] hover:border-[#142644]'
                  : 'bg-[#F7F8FA] border-dashed border-[#C7D0DF] hover:border-[#B08D4B] hover:bg-[#F5EFE2]/40'
              }`}
            >
              <div className="min-w-0 flex-1">
                {displayName ? (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {exercise?.level !== null && exercise?.level !== undefined && (
                      <span
                        className={`inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-bold tabular-nums shrink-0 ${
                          exercise.level === 0
                            ? 'bg-[#EEF2F7] text-[#526075]'
                            : 'bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]'
                        }`}
                      >
                        Niv. {exercise.level}
                      </span>
                    )}
                    {!exercise && entry.customExerciseName && (
                      <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-semibold bg-[#EEF2F7] text-[#142644] shrink-0">
                        Libre
                      </span>
                    )}
                    <span
                      className={`text-xs sm:text-[13px] font-semibold truncate ${
                        entry.completed
                          ? 'text-[#2E6F5E]'
                          : 'text-[#0E1C33]'
                      }`}
                    >
                      {displayName}
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-[#526075] truncate block">
                    Choisir :{' '}
                    <strong className="font-medium text-[#142644]">
                      {category?.shortName ?? 'Exercice'}
                    </strong>
                  </span>
                )}
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-[#526075] shrink-0" />
            </button>

            {/* Set Check Pills (S1 S2 S3 ...) */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-[#7A879C] mr-0.5">
                Séries :
              </span>
              {entry.completedSets.map((done, sIdx) => (
                <button
                  key={sIdx}
                  type="button"
                  onClick={() => toggleSetCheck(weekNumber, target, entry.id, sIdx)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold tabular-nums border transition-all cursor-pointer ${
                    done
                      ? 'bg-[#2E6F5E] text-white border-[#2E6F5E] shadow-2xs'
                      : 'bg-[#F7F8FA] text-[#526075] border-[#E2E6EE] hover:border-[#142644] hover:text-[#142644]'
                  }`}
                >
                  S{sIdx + 1}
                </button>
              ))}
              {entry.optional && (
                <span className="hidden lg:inline-flex items-center ml-1 px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wider bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]">
                  Optionnel
                </span>
              )}
            </div>
          </div>

          {/* Mobile 3-col wrapper for Sets / Goal / Rest */}
          <div className="grid grid-cols-3 gap-2 lg:contents">
            {/* Col 3: Sets with -/+ AND wheel selector */}
            <div>
              <span className="block lg:hidden text-[10px] font-semibold uppercase tracking-wider text-[#526075] mb-0.5">
                Séries
              </span>
              <div className="flex items-center rounded-lg border border-[#E2E6EE] bg-white overflow-hidden hover:border-[#B08D4B] transition-colors">
                <button
                  type="button"
                  onClick={() => adjustSets(-1)}
                  className="px-1.5 py-1.5 text-[#526075] hover:bg-[#EEF2F7] hover:text-[#142644] transition-colors cursor-pointer"
                  aria-label="Diminuer le nombre de séries"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <WheelValuePicker
                  kind="sets"
                  value={entry.sets}
                  onChange={(next) =>
                    updateEntry(weekNumber, target, entry.id, { sets: next })
                  }
                  ariaLabel="Séries"
                  variant="inline"
                />
                <button
                  type="button"
                  onClick={() => adjustSets(1)}
                  className="px-1.5 py-1.5 text-[#526075] hover:bg-[#EEF2F7] hover:text-[#142644] transition-colors cursor-pointer"
                  aria-label="Augmenter le nombre de séries"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Col 4: Goal / Reps */}
            <div>
              <span className="block lg:hidden text-[10px] font-semibold uppercase tracking-wider text-[#526075] mb-0.5">
                Objectif / Reps
              </span>
              <WheelValuePicker
                kind="goal"
                value={entry.goal}
                onChange={(next) =>
                  updateEntry(weekNumber, target, entry.id, { goal: next })
                }
                placeholder="ex. 15 ea"
                ariaLabel="Objectif répétitions ou durée"
                variant="row"
              />
            </div>

            {/* Col 5: Rest */}
            <div>
              <span className="block lg:hidden text-[10px] font-semibold uppercase tracking-wider text-[#526075] mb-0.5">
                Repos
              </span>
              <WheelValuePicker
                kind="rest"
                value={entry.rest}
                onChange={(next) =>
                  updateEntry(weekNumber, target, entry.id, { rest: next })
                }
                placeholder="1-2 min"
                ariaLabel="Temps de repos"
                variant="row"
                className="text-[#526075] font-medium"
              />
            </div>
          </div>

          {/* Col 6: Dedicated Expandable Notes */}
          <div>
            <span className="block lg:hidden text-[10px] font-semibold uppercase tracking-wider text-[#526075] mb-0.5">
              Notes (charge, tempo, côté sensible, amplitude)
            </span>
            <textarea
              rows={1}
              value={entry.notes}
              onChange={(e) =>
                updateEntry(weekNumber, target, entry.id, { notes: e.target.value })
              }
              placeholder="Charge, tempo, ressenti G/D..."
              className="w-full px-2.5 py-1.5 text-xs text-[#0E1C33] bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-lg resize-y min-h-[32px] placeholder:text-[#9AA8BE] focus:outline-none focus:border-[#142644] leading-relaxed"
            />
          </div>

          {/* Col 7: Desktop Row Actions */}
          <div className="hidden lg:flex items-center justify-end gap-1">
            <button
              type="button"
              onClick={() => exercise && onInspectExercise(exercise)}
              disabled={!exercise}
              className="p-1.5 rounded-md text-[#526075] hover:text-[#142644] hover:bg-[#EEF2F7] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              title={
                exercise
                  ? 'Voir le critère de progression officiel & vidéos'
                  : 'Sélectionnez un exercice de la base pour voir son critère'
              }
            >
              <Info className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              disabled={!displayName}
              className={`p-1.5 rounded-md transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer ${
                historyOpen
                  ? 'bg-[#142644] text-white'
                  : 'text-[#526075] hover:text-[#142644] hover:bg-[#EEF2F7]'
              }`}
              title="Historique des séances précédentes pour cet exercice"
            >
              <History className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleLaunchRowTimer}
              className="p-1.5 rounded-md text-[#526075] hover:text-[#8C6D32] hover:bg-[#F5EFE2] transition-colors cursor-pointer"
              title="Lancer le chronomètre intégré"
            >
              <Timer className="w-4 h-4" />
            </button>

            {canRemove && (
              <button
                type="button"
                onClick={() => removeRowFromDay(weekNumber, target, entry.id)}
                className="p-1.5 rounded-md text-[#9AA8BE] hover:text-[#9E4747] hover:bg-[#F8EEEE] transition-colors cursor-pointer"
                title="Supprimer cette ligne"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Inline History Panel */}
        {historyOpen && (
          <div className="mx-3 mb-3 p-3 rounded-lg bg-[#EEF2F7]/75 border border-[#D4DFEE] text-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-[#142644] flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-[#B08D4B]" />
                Historique précédent — {displayName ?? 'Exercice'}
              </span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="p-0.5 rounded text-[#526075] hover:text-[#142644] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {history.length === 0 ? (
              <p className="text-[#526075]">
                Aucune séance précédente enregistrée pour cet exercice avant cette journée.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                {history.slice(0, 5).map((rec, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-white border border-[#E2E6EE]"
                  >
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="font-bold text-[#142644]">
                        S{rec.weekNumber}{' '}
                        {rec.dayIndex === 'WU' ? '· WU' : `· J${rec.dayIndex} (${rec.sessionType})`}
                      </span>
                      <span className="text-[#0E1C33] font-semibold">
                        {rec.sets} × {rec.goal}
                      </span>
                      <span className="text-[#526075]">
                        ({rec.completedSets}/{rec.totalSets} séries)
                      </span>
                      {rec.painDuring !== undefined && rec.painDuring !== null && (
                        <span className="px-1.5 py-0.5 rounded bg-[#F5EFE2] text-[#8C6D32] text-[10px] font-semibold">
                          Douleur {rec.painDuring}/10
                          {rec.painAfter24h !== null && rec.painAfter24h !== undefined
                            ? ` → 24h: ${rec.painAfter24h}/10`
                            : ''}
                        </span>
                      )}
                    </div>
                    {rec.notes && (
                      <span className="text-[#526075] italic truncate max-w-md">
                        « {rec.notes} »
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <ExercisePickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        categoryId={entry.categoryId}
        selectedExerciseId={entry.exerciseId}
        customExerciseName={entry.customExerciseName}
        onSelectExercise={(exId) =>
          selectExerciseForEntry(weekNumber, target, entry.id, exId)
        }
        onSelectCustomName={(name) =>
          setCustomExerciseNameForEntry(weekNumber, target, entry.id, name)
        }
      />
    </>
  );
};
