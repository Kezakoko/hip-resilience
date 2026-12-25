import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ZONE_BY_ID } from '../data/exercises';
import {
  getSessionSlots,
  getSessionTypes,
  getZoneTemplates,
  isDayTouched,
} from '../data/templates';
import { useProgramStore } from '../store/useProgramStore';
import type { BodyZone, SessionType, TrainingDay } from '../types/program';
import { ZoneTabs } from './ZoneTabs';

interface SwapSessionModalProps {
  weekNumber: number;
  /** Jour dont on change la séance ; null pour ajouter une séance à la semaine */
  day: TrainingDay | null;
  onClose: () => void;
}

/** Choix d'une séance de n'importe quel programme, à la place d'une autre ou en plus */
export const SwapSessionModal: React.FC<SwapSessionModalProps> = ({ weekNumber, day, onClose }) => {
  const { state, getCategoryById, setDaySession, addExtraDay } = useProgramStore();
  const [zone, setZone] = useState<BodyZone>(day ? (day.zone ?? 'hip') : state.programZone);
  const [sessionType, setSessionType] = useState<SessionType>(day?.sessionType ?? 'A');
  const [repeat, setRepeat] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const templates = getZoneTemplates(state.zoneTemplates, zone);
  const types = getSessionTypes(templates);

  const apply = (session: { zone: BodyZone; sessionType: SessionType } | null) => {
    if (day) setDaySession(weekNumber, day.dayIndex, session, repeat);
    else if (session) addExtraDay(weekNumber, session);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="swap-session-title"
      className="safe-overlay fixed inset-0 z-50 flex items-center justify-center bg-[#0E1C33]/60 p-3 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#E2E6EE] rounded-2xl max-w-xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#0E1C33] text-white flex items-center justify-between gap-3">
          <div>
            <h3 id="swap-session-title" className="text-base font-bold">
              {day ? 'Changer la séance' : 'Ajouter une séance'}
            </h3>
            <p className="text-xs text-[#C4D0E2] tabular-nums">
              Semaine {weekNumber}
              {day && ` · Jour ${day.dayIndex}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-lg text-[#A8B6CC] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="space-y-2">
            <h4 className="text-sm font-bold text-[#0E1C33]">Programme</h4>
            <ZoneTabs
              idPrefix="swap"
              size="sm"
              value={zone}
              onChange={(next) => {
                setZone(next);
                const nextTypes = getSessionTypes(getZoneTemplates(state.zoneTemplates, next));
                if (!nextTypes.includes(sessionType)) setSessionType('A');
              }}
            />
          </div>

          <div className="space-y-2">
            <h4 className="text-sm font-bold text-[#0E1C33]">Séance</h4>
            {types.map((type) => {
              const active = sessionType === type;
              const names = getSessionSlots(templates, type, weekNumber)
                .filter((s) => !s.optional)
                .map((s) => getCategoryById(s.categoryId)?.shortName ?? s.categoryId);
              return (
                <button
                  key={type}
                  id={`swap-session-${type}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSessionType(type)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#EEF2F7] border-[#142644]'
                      : 'bg-white border-[#E2E6EE] hover:border-[#B08D4B]'
                  }`}
                >
                  <span className="block text-sm font-bold text-[#0E1C33]">Séance {type}</span>
                  <span className="block text-xs text-[#526075] mt-0.5 leading-relaxed">
                    {names.join(', ')}
                  </span>
                </button>
              );
            })}
          </div>

          {day && !day.extra && weekNumber < 16 && (
            <label className="flex items-start gap-2 text-xs text-[#0E1C33] cursor-pointer">
              <input
                id="swap-repeat"
                type="checkbox"
                checked={repeat}
                onChange={(e) => setRepeat(e.target.checked)}
                className="mt-0.5 accent-[#142644]"
              />
              <span>
                Répéter chaque semaine, le Jour {day.dayIndex}, jusqu’à la semaine 16 (les séances
                déjà remplies sont conservées)
              </span>
            </label>
          )}

          {day && isDayTouched(day) && (
            <p
              role="alert"
              className="px-3 py-2 rounded-lg bg-[#F8EEEE] border border-[#E4C5C5] text-xs text-[#7A3232] leading-relaxed"
            >
              Ce jour contient déjà des saisies : exercices choisis, coches, notes et suivi de
              douleur seront effacés.
            </p>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[#E2E6EE] flex flex-wrap items-center justify-end gap-2">
          {day?.customSession && !day.extra && (
            <button
              id="swap-restore"
              type="button"
              onClick={() => apply(null)}
              className="mr-auto px-3 py-2 rounded-lg text-xs font-semibold text-[#8C6D32] hover:bg-[#F5EFE2] cursor-pointer"
            >
              Revenir au programme {ZONE_BY_ID[state.programZone].label}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold text-[#526075] hover:bg-[#F7F8FA] cursor-pointer"
          >
            Annuler
          </button>
          <button
            id="swap-confirm"
            type="button"
            onClick={() => apply({ zone, sessionType })}
            className="px-4 py-2 rounded-lg text-xs font-bold bg-[#142644] hover:bg-[#1E355B] text-white cursor-pointer"
          >
            {day ? 'Placer' : 'Ajouter'} la séance {sessionType} · {ZONE_BY_ID[zone].label}
          </button>
        </div>
      </div>
    </div>
  );
};
