import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Edit3, Filter, Search, Sparkles, X } from 'lucide-react';
import { useProgramStore } from '../store/useProgramStore';
import { getCategoryZone, ZONE_BY_ID } from '../data/exercises';
import type { BodyZone, Exercise } from '../types/program';
import { ZoneTabs } from './ZoneTabs';

interface ExercisePickerModalProps {
  open: boolean;
  onClose: () => void;
  categoryId: string;
  selectedExerciseId: string | null;
  customExerciseName: string;
  onSelectExercise: (exerciseId: string | null) => void;
  onSelectCustomName: (name: string) => void;
}

export const ExercisePickerModal: React.FC<ExercisePickerModalProps> = ({
  open,
  onClose,
  categoryId,
  selectedExerciseId,
  customExerciseName,
  onSelectExercise,
  onSelectCustomName,
}) => {
  const { allExercises, allCategories, getCategoryById } = useProgramStore();
  const [scope, setScope] = useState<'category' | 'all' | 'free'>('category');
  const [zone, setZone] = useState<BodyZone>('hip');
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [freeInput, setFreeInput] = useState(customExerciseName);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setSearchOpen(false);
      setSearch('');
      setFreeInput(customExerciseName);
      setScope(customExerciseName && !selectedExerciseId ? 'free' : 'category');
    }
  }, [open, customExerciseName, selectedExerciseId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const activeCategory = getCategoryById(categoryId);
  const activeZone = getCategoryZone(activeCategory);

  // À l'ouverture, "Toute la base" démarre sur la zone de la ligne
  useEffect(() => {
    if (open) setZone(activeZone);
  }, [open, activeZone]);

  const openSearchBar = () => {
    setSearchOpen(true);
    window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  };

  const closeSearchBar = () => {
    setSearch('');
    setSearchOpen(false);
  };

  const matchingExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base =
      scope === 'category'
        ? allExercises.filter((ex) => ex.categoryId === categoryId)
        : allExercises;

    if (!q) return base;
    return base.filter((ex) => {
      const cat = getCategoryById(ex.categoryId);
      return (
        ex.name.toLowerCase().includes(q) ||
        (cat?.name.toLowerCase().includes(q) ?? false) ||
        (cat?.shortName.toLowerCase().includes(q) ?? false) ||
        (ex.level !== null && `niveau ${ex.level}`.includes(q))
      );
    });
  }, [allExercises, categoryId, getCategoryById, scope, search]);

  const zoneCounts = useMemo(() => {
    const counts: Record<BodyZone, number> = { hip: 0, knee: 0, ankle: 0, low_back: 0, foot: 0 };
    for (const ex of matchingExercises) {
      counts[getCategoryZone(getCategoryById(ex.categoryId))] += 1;
    }
    return counts;
  }, [matchingExercises, getCategoryById]);

  const filteredExercises = useMemo(
    () =>
      scope === 'all'
        ? matchingExercises.filter(
            (ex) => getCategoryZone(getCategoryById(ex.categoryId)) === zone
          )
        : matchingExercises,
    [matchingExercises, getCategoryById, scope, zone]
  );

  // Group exercises by level (category mode) or by category (all mode)
  const grouped = useMemo(() => {
    if (scope === 'category') {
      const map = new Map<string, Exercise[]>();
      for (const ex of filteredExercises) {
        const key =
          ex.level === null
            ? 'Sans niveau — au choix'
            : ex.level === 0
              ? 'Niveau 0 — Régression / Modification'
              : `Niveau ${ex.level}`;
        const list = map.get(key) ?? [];
        list.push(ex);
        map.set(key, list);
      }
      return Array.from(map.entries());
    }

    const catOrder = new Map(allCategories.map((c, idx) => [c.id, idx]));
    const sorted = [...filteredExercises].sort(
      (a, b) => (catOrder.get(a.categoryId) ?? 999) - (catOrder.get(b.categoryId) ?? 999)
    );
    const map = new Map<string, Exercise[]>();
    for (const ex of sorted) {
      const cat = getCategoryById(ex.categoryId);
      const key = cat ? `${cat.shortName} (${cat.name})` : ex.categoryId;
      const list = map.get(key) ?? [];
      list.push(ex);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [allCategories, filteredExercises, getCategoryById, scope]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="safe-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E1C33]/45 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white rounded-xl border border-[#E2E6EE] shadow-2xl overflow-hidden flex flex-col max-h-[86vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0E1C33] text-white flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#DFD3BA]">
              Sélecteur d’exercice · {ZONE_BY_ID[activeZone].label}
            </p>
            <h3 className="text-base font-bold text-white mt-0.5">
              {activeCategory?.name ?? 'Choisir un exercice'}
            </h3>
            {activeCategory?.progressionNote && (
              <p className="text-xs text-[#C4D0E2] mt-1 leading-relaxed">
                {activeCategory.progressionNote}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#A8B6CC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher Tabs + On-Demand Search */}
        <div className="px-4 pt-3 pb-2.5 bg-[#F7F8FA] border-b border-[#E2E6EE] flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setScope('category')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                scope === 'category'
                  ? 'bg-[#142644] text-white'
                  : 'bg-white text-[#526075] border border-[#E2E6EE] hover:text-[#142644]'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              Progression prévue
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                scope === 'all'
                  ? 'bg-[#142644] text-white'
                  : 'bg-white text-[#526075] border border-[#E2E6EE] hover:text-[#142644]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Toute la base ({allExercises.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setScope('free');
                setSearchOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                scope === 'free'
                  ? 'bg-[#B08D4B] text-[#0E1C33]'
                  : 'bg-white text-[#526075] border border-[#E2E6EE] hover:text-[#142644]'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              Exercice libre
            </button>

            {scope !== 'free' && (
              <button
                type="button"
                onClick={searchOpen ? closeSearchBar : openSearchBar}
                className={`ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  searchOpen
                    ? 'bg-[#F5EFE2] text-[#8C6D32] border-[#DFD3BA]'
                    : 'bg-white text-[#142644] border-[#E2E6EE] hover:border-[#B08D4B]'
                }`}
                aria-expanded={searchOpen}
              >
                <Search className="w-3.5 h-3.5" />
                <span>{searchOpen ? 'Fermer recherche' : 'Rechercher'}</span>
              </button>
            )}
          </div>

          {scope === 'all' && (
            <ZoneTabs
              value={zone}
              onChange={setZone}
              counts={zoneCounts}
              idPrefix="picker"
              size="sm"
            />
          )}

          {scope !== 'free' && searchOpen && (
            <div className="relative">
              <Search className="w-4 h-4 text-[#526075] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher par nom, niveau (ex. Niveau 2) ou catégorie..."
                className="w-full pl-9 pr-9 py-2 text-base sm:text-sm bg-white border border-[#142644] rounded-lg text-[#0E1C33] placeholder:text-[#8694A8] focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#526075] hover:text-[#0E1C33] cursor-pointer"
                  aria-label="Effacer la recherche"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {scope === 'free' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!freeInput.trim()) return;
                onSelectCustomName(freeInput.trim());
                onClose();
              }}
              className="space-y-4 py-2"
            >
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#526075] mb-1.5">
                  Nom de votre exercice libre
                </label>
                <input
                  type="text"
                  value={freeInput}
                  onChange={(e) => setFreeInput(e.target.value)}
                  placeholder="Ex. Bulgarian Split Squat tempo 3-1-1, Clamshell élastique..."
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
                />
                <p className="text-xs text-[#526075] mt-1.5">
                  Vous pourrez modifier librement les séries, répétitions/durée, repos et notes directement sur la ligne.
                </p>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#526075] hover:bg-[#F7F8FA] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={!freeInput.trim()}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#142644] text-white hover:bg-[#1E355B] disabled:opacity-40 cursor-pointer"
                >
                  Utiliser cet exercice
                </button>
              </div>
            </form>
          ) : grouped.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#526075]">
              Aucun exercice trouvé{search && ` pour « ${search} »`}
              {scope === 'all' ? (
                <> dans cette zone. Essayez une autre zone ou saisissez un exercice libre.</>
              ) : (
                <>
                  . Essayez d’afficher{' '}
                  <button
                    type="button"
                    onClick={() => setScope('all')}
                    className="text-[#142644] font-semibold underline cursor-pointer"
                  >
                    toute la base de données
                  </button>{' '}
                  ou saisissez un exercice libre.
                </>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {grouped.map(([groupLabel, items]) => (
                <div key={groupLabel}>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#8C6D32] mb-2 px-1 flex items-center gap-2">
                    <span>{groupLabel}</span>
                    <span className="h-px flex-1 bg-[#DFD3BA]/70" />
                  </div>
                  <div className="space-y-1.5">
                    {items.map((ex) => {
                      const isSelected = ex.id === selectedExerciseId;
                      return (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() => {
                            onSelectExercise(ex.id);
                            onClose();
                          }}
                          className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                            isSelected
                              ? 'bg-[#EEF2F7] border-[#142644] shadow-xs'
                              : 'bg-white border-[#E2E6EE] hover:border-[#B08D4B] hover:bg-[#F7F8FA]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              {ex.level !== null && (
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                                    ex.level === 0
                                      ? 'bg-[#EEF2F7] text-[#526075]'
                                      : 'bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]'
                                  }`}
                                >
                                  Niv. {ex.level}
                                </span>
                              )}
                              {ex.isCustom && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#142644] text-white">
                                  Perso
                                </span>
                              )}
                              <span className="text-sm font-semibold text-[#0E1C33]">
                                {ex.name}
                              </span>
                            </div>
                            <p className="text-xs text-[#526075] mt-0.5 line-clamp-1">
                              {ex.criteria}
                            </p>
                            {ex.additionalInfo && (
                              <p className="text-[11px] text-[#8C6D32] font-medium mt-0.5 line-clamp-1">
                                Info perso : {ex.additionalInfo}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <div className="text-right tabular-nums">
                              <div className="text-xs font-semibold text-[#142644]">
                                {ex.defaultSets} × {ex.defaultGoal}
                              </div>
                              <div className="text-[11px] text-[#526075]">
                                Repos : {ex.defaultRest}
                              </div>
                            </div>
                            {isSelected && (
                              <span className="w-5 h-5 rounded-full bg-[#142644] text-white flex items-center justify-center">
                                <Check className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {(selectedExerciseId || customExerciseName) && scope !== 'free' && (
          <div className="px-4 py-2.5 bg-[#F7F8FA] border-t border-[#E2E6EE] flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onSelectExercise(null);
                onClose();
              }}
              className="text-xs font-medium text-[#9E4747] hover:underline cursor-pointer"
            >
              Réinitialiser cette ligne (non sélectionné)
            </button>
            <span className="text-[11px] text-[#526075]">
              Séries, objectif et repos se pré-remplissent automatiquement
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
