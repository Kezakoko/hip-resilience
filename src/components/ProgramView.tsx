import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Columns2,
  Eye,
  EyeOff,
  Info,
  Square,
} from 'lucide-react';
import { ZONE_BY_ID } from '../data/exercises';
import { isPlannedDay } from '../data/templates';
import { useProgramStore } from '../store/useProgramStore';
import type { DayIndex, Exercise } from '../types/program';
import { ProgramSelector } from './ProgramSelector';
import { WeekSection } from './WeekSection';

interface ProgramViewProps {
  onInspectExercise: (exercise: Exercise) => void;
  onOpenFocus: (weekNumber: number, dayIndex: DayIndex) => void;
}

const TWO_WEEK_BLOCKS = [
  { id: 0, label: 'S1–S2', weeks: [1, 2] },
  { id: 1, label: 'S3–S4', weeks: [3, 4] },
  { id: 2, label: 'S5–S6', weeks: [5, 6] },
  { id: 3, label: 'S7–S8', weeks: [7, 8] },
  { id: 4, label: 'S9–S10', weeks: [9, 10] },
  { id: 5, label: 'S11–S12', weeks: [11, 12] },
  { id: 6, label: 'S13–S14', weeks: [13, 14] },
  { id: 7, label: 'S15–S16', weeks: [15, 16] },
];

export const ProgramView: React.FC<ProgramViewProps> = ({
  onInspectExercise,
  onOpenFocus,
}) => {
  const { state, updateSettings } = useProgramStore();
  const { settings, weeks } = state;

  // Selected 2-week block index (0..7) and single week number (1..16)
  const [selectedBlockId, setSelectedBlockId] = useState<number>(() =>
    Math.floor((settings.startWeek - 1) / 2)
  );
  const [selectedSingleWeek, setSelectedSingleWeek] = useState<number>(
    settings.startWeek
  );

  // When startWeek changes, ensure active selection isn't stuck on a hidden archived week
  useEffect(() => {
    const startBlock = Math.floor((settings.startWeek - 1) / 2);
    if (!settings.showArchivedWeeks && selectedBlockId < startBlock) {
      setSelectedBlockId(startBlock);
    }
    if (!settings.showArchivedWeeks && selectedSingleWeek < settings.startWeek) {
      setSelectedSingleWeek(settings.startWeek);
    }
  }, [settings.startWeek, settings.showArchivedWeeks, selectedBlockId, selectedSingleWeek]);

  // Visible 2-week block tabs
  const visibleBlocks = useMemo(() => {
    return TWO_WEEK_BLOCKS.filter((block) => {
      if (settings.showArchivedWeeks) return true;
      return block.weeks.some((w) => w >= settings.startWeek);
    });
  }, [settings.showArchivedWeeks, settings.startWeek]);

  // Visible single weeks (for 1-week view)
  const visibleSingleWeeks = useMemo(() => {
    return weeks
      .map((w) => w.weekNumber)
      .filter((wn) => settings.showArchivedWeeks || wn >= settings.startWeek);
  }, [weeks, settings.showArchivedWeeks, settings.startWeek]);

  // Weeks actually rendered on screen
  const displayedWeeks = useMemo(() => {
    if (settings.weekViewMode === '1w') {
      const target = weeks.find((w) => w.weekNumber === selectedSingleWeek);
      return target ? [target] : [];
    }
    const block =
      TWO_WEEK_BLOCKS.find((b) => b.id === selectedBlockId) ?? TWO_WEEK_BLOCKS[0];
    return block.weeks
      .filter((wn) => settings.showArchivedWeeks || wn >= settings.startWeek)
      .map((wn) => weeks.find((w) => w.weekNumber === wn)!)
      .filter(Boolean);
  }, [
    settings.weekViewMode,
    settings.showArchivedWeeks,
    settings.startWeek,
    selectedSingleWeek,
    selectedBlockId,
    weeks,
  ]);

  const activeStartBlockId = Math.floor((settings.startWeek - 1) / 2);
  const hasArchivedWeeks = settings.startWeek > 1;

  return (
    <div className="space-y-5">
      <ProgramSelector onInspectExercise={onInspectExercise} />

      {/* Control Strip: Dynamic Week Tabs + View Switcher + Optional/Archived Toggles */}
      <div className="clinical-card rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Dynamic Block Tabs (2w or 1w) */}
          <div className="overflow-x-auto -mx-1 px-1 pb-0.5">
            {settings.weekViewMode === '2w' ? (
              <div className="flex items-center gap-1.5 min-w-max">
                {visibleBlocks.map((block) => {
                  const isActive = block.id === selectedBlockId;
                  const isFullyArchived = block.weeks.every((w) => w < settings.startWeek);
                  const containsStart = block.id === activeStartBlockId;
                  const completedSessions = block.weeks.reduce((sum, wn) => {
                    const wk = weeks.find((w) => w.weekNumber === wn);
                    return sum + (wk ? wk.days.filter((d) => d.completed).length : 0);
                  }, 0);
                  const plannedSessions = weeks
                    .filter((w) => block.weeks.includes(w.weekNumber))
                    .flatMap((w) => w.days)
                    .filter(isPlannedDay).length;

                  return (
                    <button
                      key={block.id}
                      type="button"
                      onClick={() => {
                        setSelectedBlockId(block.id);
                        setSelectedSingleWeek(
                          Math.max(block.weeks[0], settings.startWeek)
                        );
                      }}
                      className={`relative px-3 py-2 rounded-lg text-xs font-bold transition-all border tabular-nums flex items-center gap-1.5 cursor-pointer ${
                        isActive
                          ? 'bg-[#142644] text-white border-[#142644] shadow-xs'
                          : isFullyArchived
                            ? 'bg-[#F7F8FA] text-[#8694A8] border-[#E2E6EE] hover:text-[#526075]'
                            : 'bg-white text-[#0E1C33] border-[#E2E6EE] hover:border-[#B08D4B] hover:bg-[#FAFBFD]'
                      }`}
                    >
                      <span>{block.label}</span>
                      {containsStart && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isActive ? 'bg-[#DFD3BA]' : 'bg-[#B08D4B]'
                          }`}
                          title={`Contient votre semaine de départ (S${settings.startWeek})`}
                        />
                      )}
                      {completedSessions > 0 && (
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                            isActive
                              ? 'bg-white/15 text-[#DFD3BA]'
                              : completedSessions >= plannedSessions
                                ? 'bg-[#EDF5F2] text-[#2E6F5E]'
                                : 'bg-[#EEF2F7] text-[#526075]'
                          }`}
                        >
                          {completedSessions}/{plannedSessions}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 min-w-max">
                {visibleSingleWeeks.map((wn) => {
                  const isActive = wn === selectedSingleWeek;
                  const isArch = wn < settings.startWeek;
                  const wk = weeks.find((w) => w.weekNumber === wn);
                  const allDone = wk ? wk.days.filter(isPlannedDay).every((d) => d.completed) : false;
                  return (
                    <button
                      key={wn}
                      type="button"
                      onClick={() => {
                        setSelectedSingleWeek(wn);
                        setSelectedBlockId(Math.floor((wn - 1) / 2));
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border tabular-nums flex items-center gap-1 transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#142644] text-white border-[#142644]'
                          : isArch
                            ? 'bg-[#F7F8FA] text-[#8694A8] border-[#E2E6EE]'
                            : 'bg-white text-[#0E1C33] border-[#E2E6EE] hover:border-[#B08D4B]'
                      }`}
                    >
                      <span>S{wn}</span>
                      {wn === settings.startWeek && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isActive ? 'bg-[#DFD3BA]' : 'bg-[#B08D4B]'
                          }`}
                        />
                      )}
                      {allDone && (
                        <span
                          className={`text-[10px] ${
                            isActive ? 'text-[#7EE0C5]' : 'text-[#2E6F5E]'
                          }`}
                        >
                          ✓
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right View & Visibility Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* 2w / 1w Switcher */}
            <div className="inline-flex rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-0.5">
              <button
                type="button"
                onClick={() => updateSettings({ weekViewMode: '2w' })}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  settings.weekViewMode === '2w'
                    ? 'bg-white text-[#142644] shadow-2xs'
                    : 'text-[#526075] hover:text-[#142644]'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                Vue 2 sem.
              </button>
              <button
                type="button"
                onClick={() => {
                  updateSettings({ weekViewMode: '1w' });
                  const block = TWO_WEEK_BLOCKS[selectedBlockId];
                  if (block && !block.weeks.includes(selectedSingleWeek)) {
                    setSelectedSingleWeek(Math.max(block.weeks[0], settings.startWeek));
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  settings.weekViewMode === '1w'
                    ? 'bg-white text-[#142644] shadow-2xs'
                    : 'text-[#526075] hover:text-[#142644]'
                }`}
              >
                <Square className="w-3.5 h-3.5" />
                Vue 1 sem.
              </button>
            </div>

            {/* Optional Blocks Toggle */}
            <button
              type="button"
              onClick={() =>
                updateSettings({ hideOptionalBlocks: !settings.hideOptionalBlocks })
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                settings.hideOptionalBlocks
                  ? 'bg-[#F5EFE2] text-[#8C6D32] border-[#DFD3BA]'
                  : 'bg-white text-[#526075] border-[#E2E6EE] hover:text-[#142644]'
              }`}
              title="Masquer ou afficher l’échauffement et les blocs optionnels"
            >
              {settings.hideOptionalBlocks ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span>
                {settings.hideOptionalBlocks ? 'Optionnels masqués' : 'Blocs optionnels'}
              </span>
            </button>

            {/* Archived Weeks Toggle (shown whenever startWeek > 1) */}
            {hasArchivedWeeks && (
              <button
                type="button"
                onClick={() =>
                  updateSettings({ showArchivedWeeks: !settings.showArchivedWeeks })
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  settings.showArchivedWeeks
                    ? 'bg-[#EEF2F7] text-[#142644] border-[#C6D4E8]'
                    : 'bg-white text-[#526075] border-[#E2E6EE] hover:text-[#142644]'
                }`}
              >
                <Archive className="w-3.5 h-3.5" />
                <span>
                  {settings.showArchivedWeeks
                    ? `S1–S${settings.startWeek - 1} visibles`
                    : `Afficher S1–S${settings.startWeek - 1}`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Subtle Clinical Reminder Strip */}
        <div className="pt-2 border-t border-[#EEF2F7] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#526075]">
          <div className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-[#B08D4B] shrink-0" />
            <span>
              <strong>{ZONE_BY_ID[state.programZone].frequency}</strong>, avec au moins{' '}
              {state.programZone === 'knee' ? '2 jours' : '1 jour'} de repos entre chaque séance ·
              Choisissez un exercice pour pré-remplir <em>Séries</em>, <em>Objectif</em> et <em>Repos</em>, puis ajustez librement.
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#142644]" />
              Séance A
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#B08D4B]" />
              Séance B{state.programZone === 'foot' && ' et C'}
            </span>
          </div>
        </div>
      </div>

      {/* Rendered Week Sections */}
      <div className="space-y-8">
        {displayedWeeks.map((week) => (
          <WeekSection
            key={week.weekNumber}
            week={week}
            isArchived={week.weekNumber < settings.startWeek}
            isStartWeek={week.weekNumber === settings.startWeek}
            onInspectExercise={onInspectExercise}
            onOpenFocus={onOpenFocus}
          />
        ))}
      </div>
    </div>
  );
};
