import React, { useState } from 'react';
import { PlayCircle } from 'lucide-react';
import { ZONE_BY_ID } from '../data/exercises';
import { isDayStarted, isDayTouched } from '../data/templates';
import { useProgramStore } from '../store/useProgramStore';
import type { BodyZone, Exercise } from '../types/program';
import { ZoneTabs } from './ZoneTabs';

interface ProgramSelectorProps {
  onInspectExercise: (exercise: Exercise) => void;
}

/** Choix du programme en cours : toutes les séances non commencées suivent ce programme */
export const ProgramSelector: React.FC<ProgramSelectorProps> = ({ onInspectExercise }) => {
  const { state, allExercises, setProgramZone } = useProgramStore();
  const [pendingZone, setPendingZone] = useState<BodyZone | null>(null);
  const zone = ZONE_BY_ID[state.programZone];
  const dailyExercises = allExercises.filter(
    (ex) => ex.sessionScope === 'DAILY' && ex.categoryId.startsWith(`${state.programZone}_`)
  );

  // Séances préparées (exercices choisis) mais pas encore commencées
  const countPrepared = (next: BodyZone) =>
    state.weeks
      .flatMap((w) => w.days)
      .filter(
        (d) =>
          !d.customSession && (d.zone ?? 'hip') !== next && isDayTouched(d) && !isDayStarted(d)
      ).length;

  const handleSelect = (next: BodyZone) => {
    if (next === state.programZone) {
      setPendingZone(null);
    } else if (countPrepared(next) > 0) {
      setPendingZone(next);
    } else {
      setPendingZone(null);
      setProgramZone(next, false);
    }
  };

  const confirm = (replaceFilled: boolean) => {
    if (pendingZone) setProgramZone(pendingZone, replaceFilled);
    setPendingZone(null);
  };

  return (
    <section className="clinical-card rounded-xl p-4 space-y-3">
      <h2 className="text-sm font-bold text-[#0E1C33]">Programme en cours</h2>
      <ZoneTabs value={state.programZone} onChange={handleSelect} idPrefix="program" />
      <p className="text-xs text-[#526075] leading-relaxed">
        <span className="font-semibold text-[#142644]">{zone.frequency}.</span> {zone.description}
      </p>

      {pendingZone && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-[#F5EFE2] border border-[#DFD3BA] text-xs text-[#0E1C33] space-y-2.5"
        >
          <p className="leading-relaxed">
            Passer au programme <strong>{ZONE_BY_ID[pendingZone].label}</strong> :{' '}
            {countPrepared(pendingZone)} séance(s) ont déjà des exercices choisis. Les séances
            commencées, notées ou validées sont toujours conservées.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              id="program-switch-keep"
              type="button"
              onClick={() => confirm(false)}
              className="px-3 py-1.5 rounded-lg bg-[#142644] hover:bg-[#1E355B] text-white font-semibold cursor-pointer"
            >
              Garder ces séances
            </button>
            <button
              id="program-switch-replace"
              type="button"
              onClick={() => confirm(true)}
              className="px-3 py-1.5 rounded-lg bg-white text-[#142644] border border-[#142644] font-semibold cursor-pointer"
            >
              Les remplacer aussi
            </button>
            <button
              type="button"
              onClick={() => setPendingZone(null)}
              className="px-3 py-1.5 rounded-lg text-[#526075] hover:text-[#0E1C33] font-semibold cursor-pointer"
            >
              Annuler
            </button>
          </div>
        </div>
      )}

      {dailyExercises.length > 0 && (
        <div className="pt-3 border-t border-[#EEF2F7] space-y-1.5">
          <p className="text-xs text-[#526075] leading-relaxed">
            <span className="font-semibold text-[#142644]">Routine quotidienne</span>, environ 3
            fois par jour : un étirement (ou les cercles de cheville), puis un mouvement des orteils.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {dailyExercises.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => onInspectExercise(ex)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E6EE] hover:border-[#B08D4B] text-xs font-semibold text-[#142644] cursor-pointer"
              >
                <PlayCircle className="w-3.5 h-3.5 text-[#B08D4B]" />
                {ex.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
