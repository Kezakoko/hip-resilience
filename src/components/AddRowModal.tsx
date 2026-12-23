import React, { useEffect, useMemo, useState } from 'react';
import { Check, Flame, Layers, Plus, Repeat, Sparkles, X } from 'lucide-react';
import {
  computeNextBlockCode,
  useProgramStore,
  type AddRowOptions,
} from '../store/useProgramStore';
import { getCategoryZone, groupCategoriesByScope, SCOPE_LABELS } from '../data/exercises';
import type { BlockScope, BodyZone, ExerciseCategory, TrainingDay } from '../types/program';
import { ZoneTabs } from './ZoneTabs';

type BlockGroup = 'B' | 'A' | 'WU' | 'C';

interface AddRowModalProps {
  open: boolean;
  initialBlockGroup?: BlockGroup;
  weekNumber: number;
  day: TrainingDay;
  hideOptionalBlocks: boolean;
  onClose: () => void;
  onConfirm: (options: AddRowOptions) => void;
}

const WU_CAT_IDS = ['wu_hamstring', 'wu_hip_rotation', 'wu_groin'];

export const AddRowModal: React.FC<AddRowModalProps> = ({
  open,
  initialBlockGroup = 'B',
  weekNumber,
  day,
  hideOptionalBlocks,
  onClose,
  onConfirm,
}) => {
  const { allCategories, allExercises } = useProgramStore();

  const pickDefaultCategory = (group: BlockGroup, forZone: BodyZone): string => {
    if (forZone !== 'hip') {
      const inZone = allCategories.filter((c) => getCategoryZone(c) === forZone);
      const wanted: BlockScope = group === 'WU' ? 'WU' : day.sessionType;
      return (
        inZone.find((c) => c.sessionScope === wanted && (group === 'WU' || !c.optional)) ??
        inZone.find((c) => c.sessionScope === wanted) ??
        inZone[0]
      ).id;
    }
    if (group === 'WU') {
      const presentCats = new Set(day.entries.map((e) => e.categoryId));
      const missingWu = WU_CAT_IDS.find((id) => !presentCats.has(id));
      return missingWu ?? 'wu_hamstring';
    }
    if (group === 'B') {
      return day.sessionType === 'A' ? 'a_balance_1' : 'b_balance_2';
    }
    if (group === 'A') {
      return day.sessionType === 'A' ? 'a_hip_flexion' : 'b_split_squat';
    }
    return day.sessionType === 'A' ? 'a_hip_flexion' : 'b_bridge';
  };

  const [zone, setZone] = useState<BodyZone>(day.zone ?? 'hip');
  const [blockGroup, setBlockGroup] = useState<BlockGroup>(initialBlockGroup);
  const [optional, setOptional] = useState<boolean>(initialBlockGroup !== 'A');
  const [categoryId, setCategoryId] = useState<string>(() =>
    pickDefaultCategory(initialBlockGroup, day.zone ?? 'hip')
  );
  const [exerciseId, setExerciseId] = useState<string | null>(null);

  // Sync defaults each time modal opens
  useEffect(() => {
    if (!open) return;
    setBlockGroup(initialBlockGroup);
    setOptional(initialBlockGroup !== 'A');
    setZone(day.zone ?? 'hip');
    setCategoryId(pickDefaultCategory(initialBlockGroup, day.zone ?? 'hip'));
    setExerciseId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialBlockGroup, day.id, day.zone]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleSelectBlockGroup = (nextGroup: BlockGroup) => {
    setBlockGroup(nextGroup);
    setOptional(nextGroup !== 'A');
    setCategoryId(pickDefaultCategory(nextGroup, zone));
    setExerciseId(null);
  };

  const handleSelectZone = (nextZone: BodyZone) => {
    setZone(nextZone);
    setCategoryId(pickDefaultCategory(blockGroup, nextZone));
    setExerciseId(null);
  };

  const handleSelectCategory = (nextCatId: string) => {
    setCategoryId(nextCatId);
    setExerciseId(null);
  };

  const nextCodes = useMemo(
    () => ({
      B: computeNextBlockCode(day.entries, 'B'),
      A: computeNextBlockCode(day.entries, 'A'),
      WU: computeNextBlockCode(day.entries, 'WU'),
      C: computeNextBlockCode(day.entries, 'C'),
    }),
    [day.entries]
  );

  // Group categories cleanly so Dynamic Balance & Hip Flexion / Session A & B / WU are effortless to find
  const groupedCategories = useMemo(() => {
    const zoneCategories = allCategories.filter((c) => getCategoryZone(c) === zone);
    if (zone !== 'hip') {
      // La séance du jour (ou l'échauffement) d'abord, puis l'ordre du programme
      const first: BlockScope = blockGroup === 'WU' ? 'WU' : day.sessionType;
      const scoped = groupCategoriesByScope(zoneCategories);
      return [
        ...scoped.filter((g) => g.scope === first),
        ...scoped.filter((g) => g.scope !== first),
      ].map((g) => ({ title: SCOPE_LABELS[g.scope], items: g.categories }));
    }

    const balanceCats: ExerciseCategory[] = [];
    const sessionACats: ExerciseCategory[] = [];
    const sessionBCats: ExerciseCategory[] = [];
    const wuCats: ExerciseCategory[] = [];
    const customCats: ExerciseCategory[] = [];

    for (const cat of zoneCategories) {
      if (cat.id === 'a_balance_1' || cat.id === 'b_balance_2') {
        balanceCats.push(cat);
      } else if (cat.sessionScope === 'WU') {
        wuCats.push(cat);
      } else if (cat.id.startsWith('a_')) {
        sessionACats.push(cat);
      } else if (cat.id.startsWith('b_')) {
        sessionBCats.push(cat);
      } else {
        customCats.push(cat);
      }
    }

    const groups: { title: string; items: ExerciseCategory[] }[] = [];
    if (blockGroup === 'WU') {
      if (wuCats.length) groups.push({ title: 'Échauffement dynamique (WU)', items: wuCats });
      if (balanceCats.length) groups.push({ title: 'Équilibre dynamique (Bloc B)', items: balanceCats });
      if (sessionACats.length) groups.push({ title: 'Séance A — Progressions', items: sessionACats });
      if (sessionBCats.length) groups.push({ title: 'Séance B — Progressions', items: sessionBCats });
    } else if (blockGroup === 'B') {
      if (balanceCats.length) groups.push({ title: 'Équilibre dynamique (Bloc B)', items: balanceCats });
      if (sessionACats.length) groups.push({ title: 'Séance A — Progressions', items: sessionACats });
      if (sessionBCats.length) groups.push({ title: 'Séance B — Progressions', items: sessionBCats });
      if (wuCats.length) groups.push({ title: 'Échauffement dynamique (WU)', items: wuCats });
    } else {
      if (day.sessionType === 'A') {
        if (sessionACats.length) groups.push({ title: 'Séance A — Progressions', items: sessionACats });
        if (sessionBCats.length) groups.push({ title: 'Séance B — Progressions', items: sessionBCats });
      } else {
        if (sessionBCats.length) groups.push({ title: 'Séance B — Progressions', items: sessionBCats });
        if (sessionACats.length) groups.push({ title: 'Séance A — Progressions', items: sessionACats });
      }
      if (balanceCats.length) groups.push({ title: 'Équilibre dynamique (Bloc B)', items: balanceCats });
      if (wuCats.length) groups.push({ title: 'Échauffement dynamique (WU)', items: wuCats });
    }

    if (customCats.length) {
      groups.push({ title: 'Catégories personnalisées', items: customCats });
    }
    return groups;
  }, [allCategories, blockGroup, day.sessionType, zone]);

  const exercisesInCategory = useMemo(() => {
    return allExercises
      .filter((ex) => ex.categoryId === categoryId)
      .sort((a, b) => (a.level ?? 99) - (b.level ?? 99));
  }, [allExercises, categoryId]);

  const selectedCategory = allCategories.find((c) => c.id === categoryId);
  const selectedExercise = exerciseId
    ? allExercises.find((e) => e.id === exerciseId)
    : undefined;

  if (!open) return null;

  const activeCode = nextCodes[blockGroup];

  const handleSubmit = () => {
    onConfirm({
      blockGroup,
      blockCode: activeCode,
      categoryId,
      optional,
      exerciseId,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-row-modal-title"
      className="safe-overlay fixed inset-0 z-50 flex items-center justify-center bg-[#0E1C33]/60 backdrop-blur-xs p-3 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#E2E6EE] rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#0E1C33] text-white border-b border-[#B08D4B]/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#142644] border border-[#B08D4B]/50 flex items-center justify-center shrink-0">
              <Plus className="w-4 h-4 text-[#DFD3BA]" />
            </div>
            <div className="min-w-0">
              <h3 id="add-row-modal-title" className="text-sm sm:text-base font-extrabold truncate">
                Ajouter une ligne d’exercice
              </h3>
              <p className="text-[11px] text-[#DFD3BA] tabular-nums">
                Semaine {weekNumber} · Jour {day.dayIndex} (Séance {day.sessionType})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-lg text-[#A8B6CC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-5 bg-[#F7F8FA]">
          {/* 1. Choix du Bloc */}
          <section className="space-y-2">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#142644]">
              1. Emplacement dans la séance
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  {
                    group: 'B' as BlockGroup,
                    title: 'Bloc B',
                    subtitle: 'Équilibre & compléments',
                    Icon: Sparkles,
                  },
                  {
                    group: 'A' as BlockGroup,
                    title: 'Circuit A',
                    subtitle: 'Circuit principal',
                    Icon: Repeat,
                  },
                  {
                    group: 'WU' as BlockGroup,
                    title: 'Échauffement',
                    subtitle: 'Mobilité dynamique',
                    Icon: Flame,
                  },
                  {
                    group: 'C' as BlockGroup,
                    title: 'Bloc C',
                    subtitle: 'Complément libre',
                    Icon: Layers,
                  },
                ]
              ).map(({ group, title, subtitle, Icon }) => {
                const active = blockGroup === group;
                return (
                  <button
                    key={group}
                    id={`add-row-block-${group}`}
                    type="button"
                    onClick={() => handleSelectBlockGroup(group)}
                    className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? 'bg-[#142644] text-white border-[#142644] shadow-xs'
                        : 'bg-white text-[#0E1C33] border-[#E2E6EE] hover:border-[#B08D4B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1 text-xs font-bold">
                        <Icon
                          className={`w-3.5 h-3.5 ${active ? 'text-[#DFD3BA]' : 'text-[#B08D4B]'}`}
                        />
                        {title}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold tabular-nums ${
                          active
                            ? 'bg-[#B08D4B] text-[#0E1C33]'
                            : 'bg-[#EEF2F7] text-[#142644]'
                        }`}
                      >
                        {nextCodes[group]}
                      </span>
                    </div>
                    <p
                      className={`text-[10px] mt-1 leading-tight ${
                        active ? 'text-[#C8D3E3]' : 'text-[#526075]'
                      }`}
                    >
                      {subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Statut : Optionnel ou Principal */}
          <section className="space-y-2">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#142644]">
              2. Statut de la ligne
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                id="add-row-opt-true"
                type="button"
                onClick={() => setOptional(true)}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  optional
                    ? 'bg-[#F5EFE2] border-[#B08D4B] text-[#0E1C33] shadow-2xs'
                    : 'bg-white border-[#E2E6EE] text-[#526075] hover:border-[#B08D4B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#8C6D32]">Optionnel</span>
                  {optional && <Check className="w-4 h-4 text-[#8C6D32]" />}
                </div>
                <p className="text-[11px] text-[#526075] mt-0.5">
                  Badge Optionnel, repliable / masquable.
                </p>
              </button>

              <button
                id="add-row-opt-false"
                type="button"
                onClick={() => setOptional(false)}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  !optional
                    ? 'bg-[#EEF2F7] border-[#142644] text-[#0E1C33] shadow-2xs'
                    : 'bg-white border-[#E2E6EE] text-[#526075] hover:border-[#142644]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#142644]">
                    Principal (obligatoire)
                  </span>
                  {!optional && <Check className="w-4 h-4 text-[#142644]" />}
                </div>
                <p className="text-[11px] text-[#526075] mt-0.5">
                  Compté dans les exercices principaux du jour.
                </p>
              </button>
            </div>

            {hideOptionalBlocks && optional && (
              <p className="text-[11px] text-[#8C6D32] bg-[#F5EFE2] border border-[#DFD3BA] rounded-lg px-3 py-1.5">
                Remarque : l’interrupteur « Masquer optionnels » est actif dans la barre d’outils —
                pensez à le désactiver pour voir cette ligne optionnelle.
              </p>
            )}
          </section>

          {/* 3. Catégorie / Type de mouvement */}
          <section className="space-y-2.5">
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-[#142644]">
              3. Zone et type de mouvement
            </label>
            <ZoneTabs value={zone} onChange={handleSelectZone} idPrefix="add-row" size="sm" />
            <div className="space-y-3 bg-white border border-[#E2E6EE] rounded-xl p-3">
              {groupedCategories.map((grp) => (
                <div key={grp.title} className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#526075]">
                    {grp.title}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {grp.items.map((cat) => {
                      const selected = categoryId === cat.id;
                      return (
                        <button
                          key={cat.id}
                          id={`add-row-cat-${cat.id}`}
                          type="button"
                          onClick={() => handleSelectCategory(cat.id)}
                          className={`text-left px-2.5 py-2 rounded-lg border transition-all cursor-pointer ${
                            selected
                              ? 'bg-[#EEF2F7] border-[#142644] text-[#0E1C33] ring-1 ring-[#142644]/20'
                              : 'bg-[#F7F8FA] border-[#E2E6EE] text-[#0E1C33] hover:border-[#B08D4B] hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-bold truncate">{cat.shortName}</span>
                            {selected && <Check className="w-3.5 h-3.5 text-[#142644] shrink-0" />}
                          </div>
                          <div className="text-[10px] text-[#526075] truncate">{cat.name}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 4. Exercice précis (optionnel) */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="add-row-exercise-select"
                className="block text-[11px] font-extrabold uppercase tracking-wider text-[#142644]"
              >
                4. Mouvement dans cette catégorie (optionnel)
              </label>
              <span className="text-[10px] text-[#526075] tabular-nums">
                {exercisesInCategory.length} exercice{exercisesInCategory.length > 1 ? 's' : ''}
              </span>
            </div>

            <select
              id="add-row-exercise-select"
              value={exerciseId ?? ''}
              onChange={(e) => setExerciseId(e.target.value ? e.target.value : null)}
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#E2E6EE] text-base sm:text-xs font-semibold text-[#0E1C33] focus:outline-none focus:border-[#142644] cursor-pointer"
            >
              <option value="">
                Laisser à choisir sur la ligne ({selectedCategory?.shortName ?? 'Catégorie'})
              </option>
              {exercisesInCategory.map((ex) => {
                const lvlLabel = ex.level !== null ? `Niv. ${ex.level} — ` : '';
                return (
                  <option key={ex.id} value={ex.id}>
                    {lvlLabel}
                    {ex.name} ({ex.defaultSets} × {ex.defaultGoal})
                  </option>
                );
              })}
            </select>
          </section>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 bg-white border-t border-[#E2E6EE] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap text-xs min-w-0">
            <span className="px-2 py-0.5 rounded font-extrabold bg-[#142644] text-white tabular-nums">
              {activeCode}
            </span>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                optional
                  ? 'bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]'
                  : 'bg-[#EEF2F7] text-[#142644] border border-[#D4DDE9]'
              }`}
            >
              {optional ? 'Optionnel' : 'Principal'}
            </span>
            <span className="text-[#526075] truncate max-w-[260px]">
              {selectedExercise ? selectedExercise.name : selectedCategory?.shortName}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#526075] bg-[#F7F8FA] hover:bg-[#EEF2F7] border border-[#E2E6EE] cursor-pointer"
            >
              Annuler
            </button>
            <button
              id="add-row-confirm-btn"
              type="button"
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#142644] hover:bg-[#1E355B] text-white transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#DFD3BA]" />
              <span>Ajouter la ligne</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
