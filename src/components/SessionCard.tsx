import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Flame,
  Maximize2,
  Plus,
  Repeat,
  RotateCcw,
} from 'lucide-react';
import { isDayTouched, isWarmupEntry } from '../data/templates';
import { useProgramStore, type AddRowOptions } from '../store/useProgramStore';
import type { Exercise, TrainingDay } from '../types/program';
import { assessPainTolerance } from '../utils/painUtils';
import { AddRowModal } from './AddRowModal';
import { ExerciseRow } from './ExerciseRow';

interface SessionCardProps {
  weekNumber: number;
  day: TrainingDay;
  hideOptionalBlocks: boolean;
  onInspectExercise: (exercise: Exercise) => void;
  onOpenFocus: (weekNumber: number, dayIndex: 1 | 2 | 3) => void;
}

export const SessionCard: React.FC<SessionCardProps> = ({
  weekNumber,
  day,
  hideOptionalBlocks,
  onInspectExercise,
  onOpenFocus,
}) => {
  const {
    duplicateFromPreviousSession,
    resetDayToTemplate,
    toggleDayCompleted,
    addRowToDay,
    updateDayPain,
  } = useProgramStore();

  // Split entries into Optional Warm-Up (WU), Circuit A (A1..A3), and Block B / extra entries
  const warmupEntries = day.entries.filter(isWarmupEntry);
  const circuitEntries = day.entries.filter(
    (e) => !isWarmupEntry(e) && /^A\d*/i.test(e.blockCode)
  );
  const otherEntries = day.entries.filter(
    (e) => !isWarmupEntry(e) && !/^A\d*/i.test(e.blockCode)
  );

  const hasWarmupActivity = warmupEntries.some(
    (e) =>
      e.completed ||
      e.completedSets.some(Boolean) ||
      e.exerciseId !== null ||
      e.customExerciseName.trim() !== '' ||
      e.notes.trim() !== ''
  );

  const [warmupCollapsed, setWarmupCollapsed] = useState(!hasWarmupActivity);
  const [optionalCollapsed, setOptionalCollapsed] = useState(false);
  const [addModalBlock, setAddModalBlock] = useState<'B' | 'A' | 'WU' | 'C' | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [painExpanded, setPainExpanded] = useState(
    day.pain.during !== null || day.pain.after24h !== null || day.pain.summary.trim() !== ''
  );

  const isA = day.sessionType === 'A';

  const visibleWarmupEntries = hideOptionalBlocks ? [] : warmupEntries;
  const visibleOtherEntries = hideOptionalBlocks
    ? otherEntries.filter((e) => !e.optional)
    : otherEntries;
  const hiddenOptionalCount =
    (hideOptionalBlocks ? warmupEntries.length : 0) +
    otherEntries.filter((e) => e.optional).length;

  const allOtherOptional =
    visibleOtherEntries.length > 0 && visibleOtherEntries.every((e) => e.optional);
  const allOtherRequired =
    visibleOtherEntries.length > 0 && visibleOtherEntries.every((e) => !e.optional);

  const completedWarmupCount = warmupEntries.filter((e) => e.completed).length;

  const tolerance = assessPainTolerance(day.pain);

  const requiredCount = day.entries.filter((e) => !e.optional).length;
  const completedRequiredCount = day.entries.filter((e) => !e.optional && e.completed).length;

  const handleRequestResetDay = () => {
    if (!isDayTouched(day)) {
      resetDayToTemplate(weekNumber, day.dayIndex);
      setConfirmResetOpen(false);
      return;
    }
    setConfirmResetOpen((v) => !v);
  };

  const handleConfirmAddRow = (options: AddRowOptions) => {
    addRowToDay(weekNumber, day.dayIndex, options);
    if (options.blockGroup === 'WU') {
      setWarmupCollapsed(false);
    } else if (options.blockGroup === 'B' || options.blockGroup === 'C') {
      setOptionalCollapsed(false);
    }
  };

  return (
    <>
      <article
        className={`clinical-card rounded-xl overflow-hidden border-l-4 ${
          isA ? 'border-l-[#142644]' : 'border-l-[#B08D4B]'
        }`}
      >
      {/* Session Header */}
      <div
        className={`px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 border-b ${
          isA
            ? 'bg-[#EEF2F7] border-[#DCE4F0]'
            : 'bg-[#F5EFE2] border-[#DFD3BA]'
        }`}
      >
        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold tracking-wide tabular-nums ${
              isA
                ? 'bg-[#142644] text-white'
                : 'bg-[#B08D4B] text-[#0E1C33]'
            }`}
          >
            SÉANCE {day.sessionType}
          </span>
          <h4 className="text-sm sm:text-[15px] font-bold text-[#0E1C33] tabular-nums">
            Jour {day.dayIndex} ({day.sessionType})
          </h4>
          <span className="text-xs text-[#526075] tabular-nums">
            {completedRequiredCount}/{requiredCount} ex. principaux
          </span>
        </div>

        {/* Session Actions */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => duplicateFromPreviousSession(weekNumber, day.dayIndex)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/85 hover:bg-white text-[#142644] border border-[#D4DCE9] text-[11px] font-semibold transition-colors cursor-pointer"
            title={`Reprendre les exercices et paramètres de la Séance ${day.sessionType} précédente`}
          >
            <Copy className="w-3.5 h-3.5 text-[#526075]" />
            <span className="hidden sm:inline">Dupliquer Séance {day.sessionType} préc.</span>
            <span className="sm:hidden">Dupliquer {day.sessionType}</span>
          </button>

          <button
            id={`reset-day-w${weekNumber}-d${day.dayIndex}`}
            type="button"
            onClick={handleRequestResetDay}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
              confirmResetOpen
                ? 'bg-[#F8EEEE] text-[#9E4747] border-[#E4C5C5]'
                : 'bg-white/85 hover:bg-white text-[#526075] hover:text-[#9E4747] border-[#D4DCE9]'
            }`}
            title={`Réinitialiser le Jour ${day.dayIndex} selon votre modèle de Séance ${day.sessionType}`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Réinit.</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenFocus(weekNumber, day.dayIndex)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/85 hover:bg-white text-[#142644] border border-[#D4DCE9] text-[11px] font-semibold transition-colors cursor-pointer"
            title="Ouvrir en mode plein écran Séance en cours"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#B08D4B]" />
            <span>Focus</span>
          </button>

          <button
            type="button"
            onClick={() => toggleDayCompleted(weekNumber, day.dayIndex)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
              day.completed
                ? 'bg-[#2E6F5E] text-white border-[#2E6F5E]'
                : 'bg-white text-[#142644] border-[#D4DCE9] hover:border-[#2E6F5E] hover:text-[#2E6F5E]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{day.completed ? 'Séance validée' : 'Valider'}</span>
          </button>
        </div>
      </div>

      {/* Inline Reset Confirmation Bar (shown only if day has logged data) */}
      {confirmResetOpen && (
        <div className="px-4 py-2.5 bg-[#F8EEEE] border-b border-[#E4C5C5] flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <span className="text-[#7A3232] font-medium">
            Réinitialiser le <strong>Jour {day.dayIndex} (Séance {day.sessionType})</strong> ? Les
            lignes supprimées (WU / B1) seront restaurées et les coches/notes de ce jour seront
            effacées.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              id={`confirm-reset-day-w${weekNumber}-d${day.dayIndex}`}
              type="button"
              onClick={() => {
                resetDayToTemplate(weekNumber, day.dayIndex);
                setConfirmResetOpen(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#9E4747] hover:bg-[#863B3B] text-white font-bold text-[11px] cursor-pointer"
            >
              Confirmer la réinitialisation
            </button>
            <button
              type="button"
              onClick={() => setConfirmResetOpen(false)}
              className="px-2.5 py-1.5 rounded-lg bg-white text-[#526075] border border-[#E2E6EE] hover:text-[#0E1C33] font-semibold text-[11px] cursor-pointer"
            >
              Annuler
            </button>
          </div>
        </div>
      )}

      {/* Desktop Column Headers */}
      <div className="hidden lg:grid lg:grid-cols-[76px_minmax(200px,1.4fr)_104px_130px_104px_minmax(175px,1.05fr)_126px] gap-2 px-3.5 py-2 bg-[#F7F8FA] border-b border-[#E2E6EE] text-[10px] font-bold uppercase tracking-wider text-[#526075]">
        <div>Bloc</div>
        <div>Exercice &amp; Séries cochées</div>
        <div className="text-center">Séries</div>
        <div>Objectif / Reps</div>
        <div>Repos</div>
        <div>Notes d’entraînement</div>
        <div className="text-right">Outils</div>
      </div>

      {/* Optional Dynamic Warm-Up Accordion (Per Session) */}
      {!hideOptionalBlocks && visibleWarmupEntries.length > 0 && (
        <div className="border-b border-[#E2E6EE]">
          <div className="px-3.5 py-2 bg-[#F7F8FA] hover:bg-[#EEF2F7]/65 border-b border-[#EEF2F7] flex flex-wrap items-center justify-between gap-2 transition-colors">
            <button
              type="button"
              onClick={() => setWarmupCollapsed((v) => !v)}
              className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer"
              aria-expanded={!warmupCollapsed}
            >
              <Flame className="w-3.5 h-3.5 text-[#B08D4B] shrink-0" />
              <span className="text-xs font-bold text-[#0E1C33]">
                Échauffement Dynamique (WU)
              </span>
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA] shrink-0">
                Optionnel
              </span>
              <span
                className={`text-[11px] font-semibold tabular-nums shrink-0 ${
                  completedWarmupCount > 0 ? 'text-[#2E6F5E]' : 'text-[#526075]'
                }`}
              >
                {completedWarmupCount > 0
                  ? `${completedWarmupCount}/${visibleWarmupEntries.length} fait(s)`
                  : `${visibleWarmupEntries.length} blocs`}
              </span>
              <span className="hidden xl:inline text-[11px] text-[#526075] truncate">
                — Choisir 1 exercice tolérable par catégorie (Repos : selon besoin)
              </span>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              {!warmupCollapsed && (
                <button
                  type="button"
                  onClick={() => setAddModalBlock('WU')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white hover:bg-[#EEF2F7] border border-[#E2E6EE] text-[11px] font-semibold text-[#142644] transition-colors cursor-pointer"
                >
                  <Plus className="w-3 h-3 text-[#B08D4B]" />
                  Ligne WU
                </button>
              )}
              <button
                type="button"
                onClick={() => setWarmupCollapsed((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#526075] hover:text-[#142644] cursor-pointer"
              >
                <span>{warmupCollapsed ? 'Déplier' : 'Replier'}</span>
                {warmupCollapsed ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {!warmupCollapsed && (
            <div className="divide-y divide-[#EEF2F7] bg-[#FAFBFD]/40">
              {visibleWarmupEntries.map((entry) => (
                <ExerciseRow
                  key={entry.id}
                  weekNumber={weekNumber}
                  target={day.dayIndex}
                  sessionType="WU"
                  entry={entry}
                  canRemove={true}
                  onInspectExercise={onInspectExercise}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Circuit A1-A2-A3 Block */}
      {circuitEntries.length > 0 && (
        <div className="border-b border-[#E2E6EE]">
          <div className="px-3.5 py-1.5 bg-[#FAFBFD] border-b border-[#EEF2F7] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[11px] font-semibold text-[#142644]">
              <Repeat
                className={`w-3.5 h-3.5 ${isA ? 'text-[#142644]' : 'text-[#B08D4B]'}`}
              />
              <span>
                Circuit {circuitEntries.map((e) => e.blockCode).join(' → ')}
              </span>
              <span className="hidden sm:inline font-normal text-[#526075]">
                — Enchaîner 1 série de chaque exercice, puis répéter avant de passer au bloc B
              </span>
            </div>
          </div>

          <div
            className={`divide-y divide-[#EEF2F7] pl-1.5 ${
              isA ? 'circuit-rail-a' : 'circuit-rail-b'
            }`}
          >
            {circuitEntries.map((entry) => (
              <ExerciseRow
                key={entry.id}
                weekNumber={weekNumber}
                target={day.dayIndex}
                sessionType={day.sessionType}
                entry={entry}
                canRemove={day.entries.length > 1 && !['slot-a-a1', 'slot-a-a2', 'slot-a-a3', 'slot-b-a1', 'slot-b-a2', 'slot-b-a3'].includes(entry.slotId ?? '')}
                onInspectExercise={onInspectExercise}
              />
            ))}
          </div>
        </div>
      )}

      {/* Block B / Optional & Extra Entries */}
      {visibleOtherEntries.length > 0 && (
        <div className="border-b border-[#E2E6EE]">
          <button
            type="button"
            onClick={() => setOptionalCollapsed((v) => !v)}
            className="w-full px-3.5 py-1.5 bg-[#F5EFE2]/55 hover:bg-[#F5EFE2]/80 border-b border-[#DFD3BA]/60 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 flex-wrap">
              {allOtherOptional ? (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]">
                  Optionnel
                </span>
              ) : allOtherRequired ? (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#EEF2F7] text-[#142644] border border-[#D4DDE9]">
                  Principal
                </span>
              ) : (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-white text-[#142644] border border-[#DFD3BA]">
                  Principal &amp; Optionnel
                </span>
              )}
              <span className="text-[11px] font-semibold text-[#0E1C33]">
                Bloc B — Équilibre dynamique &amp; compléments ({visibleOtherEntries.length})
              </span>
              <span className="hidden md:inline text-[11px] text-[#526075]">
                — À effectuer seul après le circuit A
              </span>
            </div>
            <span className="text-[11px] font-medium text-[#8C6D32] flex items-center gap-1 shrink-0">
              {optionalCollapsed ? 'Déplier' : 'Replier'}
              {optionalCollapsed ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          {!optionalCollapsed && (
            <div className="divide-y divide-[#EEF2F7]">
              {visibleOtherEntries.map((entry) => (
                <ExerciseRow
                  key={entry.id}
                  weekNumber={weekNumber}
                  target={day.dayIndex}
                  sessionType={day.sessionType}
                  entry={entry}
                  canRemove={true}
                  onInspectExercise={onInspectExercise}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Footer: Add row + Douleur & Règle des 24 heures */}
      <div className="px-3.5 py-2.5 bg-[#FAFBFD] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              id={`add-row-w${weekNumber}-d${day.dayIndex}`}
              type="button"
              onClick={() => setAddModalBlock('B')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-[#142644] hover:bg-[#EEF2F7] border border-[#E2E6EE] bg-white transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#B08D4B]" />
              Ajouter une ligne
            </button>
            {hideOptionalBlocks && hiddenOptionalCount > 0 && (
              <span className="text-[11px] text-[#8C6D32]">
                {hiddenOptionalCount} bloc(s) WU/B1 optionnel(s) masqué(s)
              </span>
            )}
          </div>

          {/* 24h Pain Toggle & Live Tolerance Pill */}
          <button
            type="button"
            onClick={() => setPainExpanded((v) => !v)}
            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer"
            style={{
              color: tolerance.color,
              backgroundColor: tolerance.bgColor,
              borderColor: tolerance.borderColor,
            }}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Suivi douleur &amp; 24h :</span>
            <span className="tabular-nums">
              {day.pain.during !== null || day.pain.after24h !== null
                ? `${day.pain.during ?? '–'}/10 · 24h: ${day.pain.after24h ?? '–'}/10 (${tolerance.shortLabel})`
                : 'Renseigner'}
            </span>
            {painExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {painExpanded && (
          <div
            className="p-3 rounded-lg border space-y-3"
            style={{
              backgroundColor: tolerance.bgColor,
              borderColor: tolerance.borderColor,
            }}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Pain During */}
              <div className="bg-white/90 rounded-lg p-2.5 border border-[#E2E6EE]">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold text-[#0E1C33]">
                    Inconfort pendant la séance
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#142644] tabular-nums">
                      {day.pain.during !== null ? `${day.pain.during} / 10` : '—'}
                    </span>
                    {day.pain.during !== null && (
                      <button
                        type="button"
                        onClick={() =>
                          updateDayPain(weekNumber, day.dayIndex, { during: null })
                        }
                        className="text-[10px] text-[#526075] hover:text-[#9E4747] underline cursor-pointer"
                      >
                        Effacer
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-11 gap-1">
                  {Array.from({ length: 11 }, (_, n) => {
                    const selected = day.pain.during === n;
                    const activeColor =
                      n <= 3 ? '#2E6F5E' : n <= 5 ? '#B08D4B' : '#9E4747';
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          updateDayPain(weekNumber, day.dayIndex, { during: n })
                        }
                        style={
                          selected
                            ? { backgroundColor: activeColor, borderColor: activeColor, color: '#FFFFFF' }
                            : undefined
                        }
                        className={`py-1 rounded text-[11px] font-semibold tabular-nums border transition-colors cursor-pointer ${
                          selected
                            ? ''
                            : 'bg-[#F7F8FA] text-[#526075] border-[#E2E6EE] hover:border-[#142644]'
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pain 24h After */}
              <div className="bg-white/90 rounded-lg p-2.5 border border-[#E2E6EE]">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold text-[#0E1C33]">
                    Réaction le lendemain (à 24h)
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#142644] tabular-nums">
                      {day.pain.after24h !== null ? `${day.pain.after24h} / 10` : '—'}
                    </span>
                    {day.pain.after24h !== null && (
                      <button
                        type="button"
                        onClick={() =>
                          updateDayPain(weekNumber, day.dayIndex, { after24h: null })
                        }
                        className="text-[10px] text-[#526075] hover:text-[#9E4747] underline cursor-pointer"
                      >
                        Effacer
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-11 gap-1">
                  {Array.from({ length: 11 }, (_, n) => {
                    const selected = day.pain.after24h === n;
                    const activeColor =
                      n <= 3 ? '#2E6F5E' : n <= 5 ? '#B08D4B' : '#9E4747';
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() =>
                          updateDayPain(weekNumber, day.dayIndex, { after24h: n })
                        }
                        style={
                          selected
                            ? { backgroundColor: activeColor, borderColor: activeColor, color: '#FFFFFF' }
                            : undefined
                        }
                        className={`py-1 rounded text-[11px] font-semibold tabular-nums border transition-colors cursor-pointer ${
                          selected
                            ? ''
                            : 'bg-[#F7F8FA] text-[#526075] border-[#E2E6EE] hover:border-[#142644]'
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Summary & Clinical Guidance */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
              <input
                type="text"
                value={day.pain.summary}
                onChange={(e) =>
                  updateDayPain(weekNumber, day.dayIndex, { summary: e.target.value })
                }
                placeholder="Bilan rapide de séance (raideur matinale, côté sensible, qualité du contrôle...)"
                className="flex-1 px-3 py-1.5 text-xs bg-white border border-[#E2E6EE] rounded-lg text-[#0E1C33] placeholder:text-[#8694A8] focus:outline-none focus:border-[#142644]"
              />
              <span
                className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-white/80 border shrink-0"
                style={{ color: tolerance.color, borderColor: tolerance.borderColor }}
              >
                {tolerance.label}
              </span>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: tolerance.color }}>
              {tolerance.advice}
            </p>
          </div>
        )}
      </div>
      </article>

      <AddRowModal
        open={addModalBlock !== null}
        initialBlockGroup={addModalBlock ?? 'B'}
        weekNumber={weekNumber}
        day={day}
        hideOptionalBlocks={hideOptionalBlocks}
        onClose={() => setAddModalBlock(null)}
        onConfirm={handleConfirmAddRow}
      />
    </>
  );
};
