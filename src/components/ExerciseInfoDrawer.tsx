import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileText,
  Link2,
  PlayCircle,
  Save,
  Timer,
  Video,
  X,
} from 'lucide-react';
import { useProgramStore } from '../store/useProgramStore';
import type { Exercise } from '../types/program';
import { getCategoryZone, SCOPE_LABELS, ZONE_BY_ID } from '../data/exercises';
import { parseTimerSuggestion } from '../utils/painUtils';

interface ExerciseInfoDrawerProps {
  exercise: Exercise | null;
  onClose: () => void;
}

export const ExerciseInfoDrawer: React.FC<ExerciseInfoDrawerProps> = ({
  exercise,
  onClose,
}) => {
  const {
    getCategoryById,
    getExerciseById,
    setExerciseVideoOverride,
    setExerciseAdditionalInfo,
    launchTimer,
  } = useProgramStore();

  // Always read latest merged exercise from store so live edits reflect immediately
  const liveExercise = exercise ? getExerciseById(exercise.id) ?? exercise : null;

  const [videoInput, setVideoInput] = useState('');
  const [infoInput, setInfoInput] = useState('');

  useEffect(() => {
    if (liveExercise) {
      setVideoInput(liveExercise.customVideoUrl ?? '');
      setInfoInput(liveExercise.additionalInfo ?? '');
    }
  }, [liveExercise]);

  useEffect(() => {
    if (!liveExercise) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [liveExercise, onClose]);

  if (!liveExercise) return null;

  const category = getCategoryById(liveExercise.categoryId);
  const timerSuggestion = parseTimerSuggestion(
    liveExercise.defaultGoal,
    liveExercise.defaultRest,
    liveExercise.isUnilateral
  );

  const handleSaveVideo = (e: React.FormEvent) => {
    e.preventDefault();
    setExerciseVideoOverride(liveExercise.id, videoInput);
  };

  const handleSaveInfo = (e: React.FormEvent) => {
    e.preventDefault();
    setExerciseAdditionalInfo(liveExercise.id, infoInput);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="safe-top fixed inset-0 z-50 flex justify-end bg-[#0E1C33]/40 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="w-full max-w-md bg-white h-full shadow-2xl border-l border-[#E2E6EE] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0E1C33] text-white flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                  liveExercise.sessionScope === 'A'
                    ? 'bg-[#1E355B] text-white'
                    : liveExercise.sessionScope === 'B'
                      ? 'bg-[#B08D4B] text-[#0E1C33]'
                      : 'bg-white/15 text-[#DFD3BA]'
                }`}
              >
                {SCOPE_LABELS[liveExercise.sessionScope]}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white text-[#142644]">
                {ZONE_BY_ID[getCategoryZone(category)].label}
              </span>
              {liveExercise.level !== null && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#F5EFE2] text-[#8C6D32] tabular-nums">
                  {liveExercise.level === 0
                    ? 'Niveau 0 (Régression)'
                    : `Niveau ${liveExercise.level}`}
                </span>
              )}
              {(liveExercise.isCustom || liveExercise.isModifiedOfficial) && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#2E6F5E] text-white">
                  Personnalisé
                </span>
              )}
            </div>
            <h3 className="text-lg font-bold text-white leading-snug">{liveExercise.name}</h3>
            {category && <p className="text-xs text-[#A8B6CC] mt-0.5">{category.name}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#A8B6CC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Fermer le panneau d’informations"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Parameters Grid */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E2E6EE] text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#526075]">
                Séries
              </div>
              <div className="text-base font-bold text-[#0E1C33] mt-0.5 tabular-nums">
                {liveExercise.defaultSets}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E2E6EE] text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#526075]">
                Objectif
              </div>
              <div className="text-base font-bold text-[#0E1C33] mt-0.5 tabular-nums">
                {liveExercise.defaultGoal}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#F7F8FA] border border-[#E2E6EE] text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#526075]">
                Repos
              </div>
              <div className="text-base font-bold text-[#0E1C33] mt-0.5 tabular-nums">
                {liveExercise.defaultRest}
              </div>
            </div>
          </div>

          {/* Progression Criterion */}
          <div className="p-4 rounded-xl bg-[#F5EFE2] border border-[#DFD3BA]">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8C6D32] mb-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Critère de progression
            </div>
            <p className="text-sm text-[#0E1C33] leading-relaxed font-medium">
              {liveExercise.criteria}
            </p>
            {liveExercise.criteriaEn && (
              <p className="text-xs text-[#526075] mt-2 pt-2 border-t border-[#DFD3BA]/80 italic">
                Original : {liveExercise.criteriaEn}
              </p>
            )}
          </div>

          {/* Editable Additional Info / Personal Notes */}
          <form onSubmit={handleSaveInfo} className="space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#142644]">
              <FileText className="w-3.5 h-3.5 text-[#B08D4B]" />
              Informations supplémentaires &amp; consignes perso
            </label>
            <textarea
              rows={3}
              value={infoInput}
              onChange={(e) => setInfoInput(e.target.value)}
              placeholder="Ajoutez vos repères personnels (tempo, charge, élastique, réglage de banc, consignes techniques)..."
              className="w-full px-3 py-2 text-base sm:text-xs bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644] leading-relaxed"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#142644] hover:bg-[#1E355B] text-white text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Enregistrer les infos
              </button>
            </div>
          </form>

          {/* Quick Timer Launch */}
          <button
            type="button"
            onClick={() => {
              launchTimer(timerSuggestion.mode, timerSuggestion.seconds, liveExercise.name);
              onClose();
            }}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#EEF2F7] hover:bg-[#E1E8F2] text-[#142644] text-xs font-semibold border border-[#CFD9E8] transition-colors cursor-pointer tabular-nums"
          >
            <Timer className="w-4 h-4 text-[#B08D4B]" />
            Lancer le chrono (
            {timerSuggestion.mode === 'bilateral' ? 'Isométrie bilatérale' : 'Minuteur'}{' '}
            {timerSuggestion.seconds}s)
          </button>

          {/* Official Videos */}
          {(liveExercise.tutorialUrl ||
            liveExercise.demoUrl ||
            liveExercise.customVideoUrl) && (
            <div className="space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#526075] flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-[#B08D4B]" />
                Vidéos &amp; Démonstrations
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {liveExercise.tutorialUrl && (
                  <a
                    href={liveExercise.tutorialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#142644] hover:bg-[#1E355B] text-white text-xs font-semibold transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <PlayCircle className="w-4 h-4 text-[#DFD3BA]" />
                      Tutoriel complet
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-75" />
                  </a>
                )}
                {liveExercise.demoUrl && (
                  <a
                    href={liveExercise.demoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-white hover:bg-[#F7F8FA] text-[#142644] border border-[#E2E6EE] text-xs font-semibold transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <PlayCircle className="w-4 h-4 text-[#B08D4B]" />
                      Démo rapide
                    </span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#526075]" />
                  </a>
                )}
              </div>

              {liveExercise.customVideoUrl && (
                <a
                  href={liveExercise.customVideoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-[#F5EFE2] hover:bg-[#EDE4D0] text-[#0E1C33] border border-[#DFD3BA] text-xs font-semibold transition-colors"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Link2 className="w-4 h-4 text-[#8C6D32] shrink-0" />
                    <span className="truncate">Votre lien vidéo personnalisé</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#8C6D32] shrink-0" />
                </a>
              )}
            </div>
          )}

          {/* Variants */}
          {liveExercise.variants && liveExercise.variants.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#526075]">
                Variantes de progression &amp; matériel
              </div>
              <div className="divide-y divide-[#E2E6EE] rounded-lg border border-[#E2E6EE] overflow-hidden">
                {liveExercise.variants.map((v) => (
                  <div
                    key={v.label}
                    className="px-3.5 py-2 bg-white flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[#0E1C33] font-medium">{v.label}</span>
                    {v.demoUrl && (
                      <a
                        href={v.demoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#142644] hover:text-[#B08D4B] font-semibold"
                      >
                        Démo
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Editable User Video Link */}
          <form onSubmit={handleSaveVideo} className="space-y-2 pt-3 border-t border-[#E2E6EE]">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#526075]">
              Lien vidéo personnel (modifiable)
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={videoInput}
                onChange={(e) => setVideoInput(e.target.value)}
                placeholder="https://youtube.com/... ou vimeo.com/..."
                className="flex-1 px-3 py-2 text-base sm:text-xs bg-[#F7F8FA] border border-[#E2E6EE] rounded-lg focus:outline-none focus:bg-white focus:border-[#142644]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#142644] hover:bg-[#1E355B] text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                Enregistrer
              </button>
            </div>
          </form>

          {/* Category Note */}
          {category?.progressionNote && (
            <div className="p-3.5 rounded-lg bg-[#EEF2F7] border border-[#D4DFEE] text-xs text-[#142644] leading-relaxed">
              <strong className="font-semibold">Note de catégorie :</strong>{' '}
              {category.progressionNote}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
