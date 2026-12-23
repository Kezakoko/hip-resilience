import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Info,
  PlayCircle,
  Plus,
  RotateCcw,
  Search,
  Stethoscope,
  Trash2,
  X,
} from 'lucide-react';
import {
  CONDITION_CUSTOMIZATION_TIPS,
  GENERAL_PROGRESSION_RULES,
} from '../data/exercises';
import { useProgramStore } from '../store/useProgramStore';
import type { BlockScope, Exercise } from '../types/program';
import { WheelValuePicker } from './WheelValuePicker';

interface DatabaseViewProps {
  onInspectExercise: (exercise: Exercise) => void;
}

interface ExerciseFormState {
  id?: string;
  isOfficialEdit: boolean;
  isModifiedOfficial: boolean;
  name: string;
  categoryMode: 'existing' | 'new';
  categoryId: string;
  newCategoryName: string;
  sessionScope: BlockScope;
  level: string; // 'null' | '0' | '1' | '2' | '3' | '4'
  defaultSets: string;
  defaultGoal: string;
  defaultRest: string;
  criteria: string;
  additionalInfo: string;
  tutorialUrl: string;
  demoUrl: string;
  customVideoUrl: string;
  isUnilateral: boolean;
  propagateToUncompleted: boolean;
}

const EMPTY_FORM: ExerciseFormState = {
  isOfficialEdit: false,
  isModifiedOfficial: false,
  name: '',
  categoryMode: 'existing',
  categoryId: 'a_side_plank_abduction',
  newCategoryName: '',
  sessionScope: 'A',
  level: '1',
  defaultSets: '3',
  defaultGoal: '12-15 ea',
  defaultRest: '1-2 min',
  criteria: '',
  additionalInfo: '',
  tutorialUrl: '',
  demoUrl: '',
  customVideoUrl: '',
  isUnilateral: true,
  propagateToUncompleted: false,
};

export const DatabaseView: React.FC<DatabaseViewProps> = ({ onInspectExercise }) => {
  const {
    allCategories,
    allExercisesIncludingHidden,
    hiddenOfficialCount,
    getCategoryById,
    addCustomExercise,
    updateAnyExercise,
    deleteCustomExercise,
    resetOfficialExercise,
    toggleHideOfficialExercise,
    addCustomCategory,
  } = useProgramStore();

  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'ALL' | BlockScope>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [levelFilter, setLevelFilter] = useState<string>('ALL'); // 'ALL' | '0'..'4' | 'WU' | 'CUSTOM' | 'MODIFIED'
  const [showHidden, setShowHidden] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [tipsOpen, setTipsOpen] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ExerciseFormState>(EMPTY_FORM);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allExercisesIncludingHidden.filter((ex) => {
      if (!showHidden && ex.hidden) return false;
      if (scopeFilter !== 'ALL' && ex.sessionScope !== scopeFilter) return false;
      if (categoryFilter !== 'ALL' && ex.categoryId !== categoryFilter) return false;
      if (levelFilter === 'CUSTOM' && !ex.isCustom) return false;
      if (levelFilter === 'MODIFIED' && !ex.isModifiedOfficial && !ex.isCustom) return false;
      if (levelFilter === 'WU' && ex.level !== null) return false;
      if (
        ['0', '1', '2', '3', '4'].includes(levelFilter) &&
        ex.level !== Number(levelFilter)
      ) {
        return false;
      }
      if (!q) return true;
      const cat = getCategoryById(ex.categoryId);
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.criteria.toLowerCase().includes(q) ||
        (ex.additionalInfo?.toLowerCase().includes(q) ?? false) ||
        (cat?.name.toLowerCase().includes(q) ?? false) ||
        (cat?.shortName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    allExercisesIncludingHidden,
    showHidden,
    scopeFilter,
    categoryFilter,
    levelFilter,
    search,
    getCategoryById,
  ]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, Exercise[]>();
    for (const ex of filtered) {
      const arr = map.get(ex.categoryId) ?? [];
      arr.push(ex);
      map.set(ex.categoryId, arr);
    }
    return allCategories
      .filter((c) => map.has(c.id))
      .map((cat) => ({
        category: cat,
        exercises: map.get(cat.id)!,
      }));
  }, [filtered, allCategories]);

  const openCreateForm = () => {
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEditForm = (ex: Exercise) => {
    setForm({
      id: ex.id,
      isOfficialEdit: !ex.isCustom,
      isModifiedOfficial: Boolean(ex.isModifiedOfficial),
      name: ex.name,
      categoryMode: 'existing',
      categoryId: ex.categoryId,
      newCategoryName: '',
      sessionScope: ex.sessionScope,
      level: ex.level === null ? 'null' : String(ex.level),
      defaultSets: ex.defaultSets,
      defaultGoal: ex.defaultGoal,
      defaultRest: ex.defaultRest,
      criteria: ex.criteria,
      additionalInfo: ex.additionalInfo ?? '',
      tutorialUrl: ex.tutorialUrl ?? '',
      demoUrl: ex.demoUrl ?? '',
      customVideoUrl: ex.customVideoUrl ?? '',
      isUnilateral: Boolean(ex.isUnilateral),
      propagateToUncompleted: false,
    });
    setFormOpen(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;

    let finalCatId = form.categoryId;
    if (form.categoryMode === 'new' && form.newCategoryName.trim()) {
      const createdCat = addCustomCategory({
        name: form.newCategoryName.trim(),
        shortName: form.newCategoryName.trim(),
        sessionScope: form.sessionScope,
        optional: form.sessionScope === 'WU',
        maxLevel: 4,
        description: 'Catégorie personnalisée créée par l’utilisateur.',
      });
      finalCatId = createdCat.id;
    }

    const payload = {
      name: form.name.trim(),
      categoryId: finalCatId,
      sessionScope: form.sessionScope,
      level: form.level === 'null' ? null : Number(form.level),
      defaultSets: form.defaultSets.trim() || '3',
      defaultGoal: form.defaultGoal.trim() || '12',
      defaultRest: form.defaultRest.trim() || '1-2 min',
      criteria:
        form.criteria.trim() ||
        'Compléter les séries et répétitions cibles avec un contrôle propre et une douleur minimale ou nulle.',
      additionalInfo: form.additionalInfo.trim() || undefined,
      tutorialUrl: form.tutorialUrl.trim() || undefined,
      demoUrl: form.demoUrl.trim() || undefined,
      customVideoUrl: form.customVideoUrl.trim() || undefined,
      isUnilateral: form.isUnilateral,
    };

    if (form.id) {
      updateAnyExercise(form.id, payload, form.propagateToUncompleted);
    } else {
      addCustomExercise(payload);
    }

    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Official Progression Rules Banner */}
      <div className="clinical-card rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setRulesOpen((v) => !v)}
          className="w-full px-5 py-3.5 bg-[#0E1C33] text-white flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-[#DFD3BA]" />
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                Règles générales de progression &amp; Base 100 % personnalisable
              </h2>
              <p className="text-[11px] text-[#A8B6CC]">
                Modifiez librement séries, temps/reps, repos, critères et consignes sur tous les exercices officiels ou personnalisés
              </p>
            </div>
          </div>
          {rulesOpen ? (
            <ChevronUp className="w-4 h-4 text-[#DFD3BA]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#DFD3BA]" />
          )}
        </button>

        {rulesOpen && (
          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3.5 bg-white">
            {GENERAL_PROGRESSION_RULES.map((rule, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-lg bg-[#F7F8FA] border border-[#E2E6EE] flex items-start gap-3"
              >
                <span className="w-6 h-6 rounded-full bg-[#142644] text-[#DFD3BA] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                  {idx + 1}
                </span>
                <div>
                  <h3 className="text-xs font-bold text-[#0E1C33]">{rule.title}</h3>
                  <p className="text-xs text-[#526075] mt-1 leading-relaxed">
                    {rule.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Condition Customization Tips (Collapsible Sub-panel) */}
        <div className="border-t border-[#E2E6EE] bg-[#FAFBFD]">
          <button
            type="button"
            onClick={() => setTipsOpen((v) => !v)}
            className="w-full px-5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#142644] hover:bg-[#EEF2F7]/60 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-[#B08D4B]" />
              Adaptations cliniques par profil (FAI, Arthrose, Adducteurs, Fessiers, Ischios, Piriforme)
            </span>
            {tipsOpen ? (
              <ChevronUp className="w-4 h-4 text-[#526075]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#526075]" />
            )}
          </button>

          {tipsOpen && (
            <div className="px-5 pb-4 pt-1 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {CONDITION_CUSTOMIZATION_TIPS.map((item) => (
                <div
                  key={item.condition}
                  className="p-3 rounded-lg bg-white border border-[#E2E6EE]"
                >
                  <div className="text-xs font-bold text-[#142644]">{item.condition}</div>
                  <p className="text-[11px] text-[#526075] mt-1 leading-relaxed">
                    {item.guidance}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Search, Filters & Create Custom Exercise Toolbar */}
      <div className="clinical-card rounded-xl p-4 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-[#526075] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un exercice, critère, consigne perso ou catégorie..."
              className="w-full pl-9 pr-3 py-2 text-base sm:text-sm bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-lg text-[#0E1C33] placeholder:text-[#8694A8] focus:outline-none focus:border-[#142644]"
            />
          </div>

          <button
            id="btn-add-custom-exercise"
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#142644] hover:bg-[#1E355B] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4 text-[#DFD3BA]" />
            Ajouter un exercice personnalisé
          </button>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <div className="inline-flex rounded-lg border border-[#E2E6EE] bg-[#F7F8FA] p-0.5">
            {(['ALL', 'A', 'B', 'WU'] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => {
                  setScopeFilter(sc);
                  setCategoryFilter('ALL');
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  scopeFilter === sc
                    ? 'bg-[#142644] text-white'
                    : 'text-[#526075] hover:text-[#142644]'
                }`}
              >
                {sc === 'ALL'
                  ? 'Toutes séances'
                  : sc === 'WU'
                    ? 'Échauffement (WU)'
                    : `Séance ${sc}`}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#0E1C33] bg-white border border-[#E2E6EE] focus:outline-none focus:border-[#142644]"
          >
            <option value="ALL">Toutes les catégories</option>
            {allCategories
              .filter((c) => scopeFilter === 'ALL' || c.sessionScope === scopeFilter)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortName} ({c.sessionScope})
                </option>
              ))}
          </select>

          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#0E1C33] bg-white border border-[#E2E6EE] focus:outline-none focus:border-[#142644]"
          >
            <option value="ALL">Tous les niveaux</option>
            <option value="0">Niveau 0 (Régression)</option>
            <option value="1">Niveau 1</option>
            <option value="2">Niveau 2</option>
            <option value="3">Niveau 3</option>
            <option value="4">Niveau 4</option>
            <option value="WU">Mobilité / Échauffement</option>
            <option value="MODIFIED">Modifiés &amp; personnalisés</option>
            <option value="CUSTOM">Créés uniquement</option>
          </select>

          {hiddenOfficialCount > 0 && (
            <button
              type="button"
              onClick={() => setShowHidden((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                showHidden
                  ? 'bg-[#F5EFE2] text-[#8C6D32] border-[#DFD3BA]'
                  : 'bg-white text-[#526075] border-[#E2E6EE] hover:text-[#142644]'
              }`}
            >
              {showHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>
                {hiddenOfficialCount} masqué(s)
              </span>
            </button>
          )}

          <span className="ml-auto text-xs font-semibold text-[#526075] tabular-nums">
            {filtered.length} exercice(s) affiché(s)
          </span>
        </div>
      </div>

      {/* Grouped Exercise Catalog */}
      {groupedByCategory.length === 0 ? (
        <div className="clinical-card rounded-xl p-10 text-center text-sm text-[#526075]">
          Aucun exercice ne correspond à vos filtres actuels.
        </div>
      ) : (
        <div className="space-y-5">
          {groupedByCategory.map(({ category, exercises }) => {
            const isA = category.sessionScope === 'A';
            const isB = category.sessionScope === 'B';
            return (
              <div
                key={category.id}
                className={`clinical-card rounded-xl overflow-hidden border-l-4 ${
                  isA
                    ? 'border-l-[#142644]'
                    : isB
                      ? 'border-l-[#B08D4B]'
                      : 'border-l-[#8694A8]'
                }`}
              >
                <div
                  className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
                    isA
                      ? 'bg-[#EEF2F7] border-[#DCE4F0]'
                      : isB
                        ? 'bg-[#F5EFE2] border-[#DFD3BA]'
                        : 'bg-[#F7F8FA] border-[#E2E6EE]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          isA
                            ? 'bg-[#142644] text-white'
                            : isB
                              ? 'bg-[#B08D4B] text-[#0E1C33]'
                              : 'bg-[#526075] text-white'
                        }`}
                      >
                        {category.sessionScope === 'WU'
                          ? 'Échauffement'
                          : `Séance ${category.sessionScope}`}
                      </span>
                      <h3 className="text-sm font-bold text-[#0E1C33]">
                        {category.name}
                      </h3>
                      {category.optional && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-white/80 text-[#8C6D32] border border-[#DFD3BA]">
                          Optionnel
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#526075] mt-0.5">{category.description}</p>
                  </div>
                  <span className="text-xs font-bold text-[#142644] tabular-nums">
                    {exercises.length} exercice(s)
                  </span>
                </div>

                <div className="divide-y divide-[#EEF2F7]">
                  {exercises.map((ex) => (
                    <div
                      key={ex.id}
                      className={`px-4 py-3 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                        ex.hidden
                          ? 'bg-[#F7F8FA]/80 opacity-65'
                          : 'bg-white hover:bg-[#FAFBFD]'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          {ex.level !== null ? (
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                                ex.level === 0
                                  ? 'bg-[#EEF2F7] text-[#526075]'
                                  : 'bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]'
                              }`}
                            >
                              Niveau {ex.level}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-[#EEF2F7] text-[#526075]">
                              Mobilité
                            </span>
                          )}
                          {ex.isCustom && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-[#2E6F5E] text-white">
                              Créé
                            </span>
                          )}
                          {ex.isModifiedOfficial && !ex.hidden && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-[#142644] text-[#DFD3BA]">
                              Personnalisé
                            </span>
                          )}
                          {ex.hidden && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-[#E2E6EE] text-[#526075]">
                              Masqué
                            </span>
                          )}
                          <span className="text-sm font-bold text-[#0E1C33]">
                            {ex.name}
                          </span>
                          {ex.variants && ex.variants.length > 0 && (
                            <span className="text-[11px] text-[#526075]">
                              ({ex.variants.length} variantes)
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-[#526075] leading-relaxed flex items-start gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#2E6F5E] shrink-0 mt-0.5" />
                          <span>{ex.criteria}</span>
                        </p>

                        {ex.additionalInfo && (
                          <div className="px-2.5 py-1.5 rounded-lg bg-[#EEF2F7]/75 border border-[#D4DFEE] text-xs text-[#142644] flex items-start gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-[#B08D4B] shrink-0 mt-0.5" />
                            <span className="whitespace-pre-line">{ex.additionalInfo}</span>
                          </div>
                        )}
                      </div>

                      {/* Right Specs & Full Edit Controls */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <div className="px-2.5 py-1 rounded-lg bg-[#F7F8FA] border border-[#E2E6EE] text-xs font-semibold text-[#142644] tabular-nums">
                          {ex.defaultSets} × {ex.defaultGoal}{' '}
                          <span className="font-normal text-[#526075]">
                            · {ex.defaultRest}
                          </span>
                        </div>

                        {ex.tutorialUrl && (
                          <a
                            href={ex.tutorialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#EEF2F7] hover:bg-[#E1E8F2] text-[#142644] text-[11px] font-semibold transition-colors"
                          >
                            <PlayCircle className="w-3.5 h-3.5" />
                            Tutoriel
                            <ExternalLink className="w-3 h-3 opacity-60" />
                          </a>
                        )}

                        {ex.demoUrl && (
                          <a
                            href={ex.demoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA] text-[11px] font-semibold transition-colors"
                          >
                            Démo
                            <ExternalLink className="w-3 h-3 opacity-60" />
                          </a>
                        )}

                        {/* Edit ANY exercise (official OR custom) */}
                        <button
                          type="button"
                          onClick={() => openEditForm(ex)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#142644] text-[#142644] hover:text-white border border-[#D4DCE9] text-[11px] font-semibold transition-colors cursor-pointer"
                          title="Modifier séries, temps/reps, repos, critère, infos supplémentaires et vidéos"
                        >
                          <Edit2 className="w-3 h-3" />
                          Modifier
                        </button>

                        <button
                          type="button"
                          onClick={() => onInspectExercise(ex)}
                          className="p-1.5 rounded-lg text-[#526075] hover:text-[#142644] hover:bg-[#EEF2F7] cursor-pointer"
                          title="Détails, variantes et vidéos"
                        >
                          <Info className="w-4 h-4" />
                        </button>

                        {ex.isCustom ? (
                          <button
                            type="button"
                            onClick={() => deleteCustomExercise(ex.id)}
                            className="p-1.5 rounded-lg text-[#8694A8] hover:text-[#9E4747] hover:bg-[#F8EEEE] cursor-pointer"
                            title="Supprimer cet exercice personnalisé"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <>
                            {ex.isModifiedOfficial && (
                              <button
                                type="button"
                                onClick={() => resetOfficialExercise(ex.id)}
                                className="p-1.5 rounded-lg text-[#8C6D32] hover:text-[#142644] hover:bg-[#F5EFE2] cursor-pointer"
                                title="Rétablir les valeurs d’origine"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleHideOfficialExercise(ex.id)}
                              className="p-1.5 rounded-lg text-[#8694A8] hover:text-[#142644] hover:bg-[#EEF2F7] cursor-pointer"
                              title={
                                ex.hidden
                                  ? 'Restaurer cet exercice dans la base'
                                  : 'Masquer cet exercice de votre base active'
                              }
                            >
                              {ex.hidden ? (
                                <Eye className="w-3.5 h-3.5 text-[#2E6F5E]" />
                              ) : (
                                <EyeOff className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Unified Create / Full Edit Modal (for Official AND Custom Exercises) */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0E1C33]/45 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setFormOpen(false);
          }}
        >
          <div className="w-full max-w-xl bg-white rounded-xl border border-[#E2E6EE] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 bg-[#0E1C33] text-white flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold">
                  {form.id
                    ? form.isOfficialEdit
                      ? 'Personnaliser l’exercice de la base'
                      : 'Modifier l’exercice personnalisé'
                    : 'Ajouter un exercice personnalisé'}
                </h3>
                <p className="text-[11px] text-[#A8B6CC] mt-0.5">
                  Séries, temps/répétitions, repos, critères, consignes personnelles et vidéos
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1 rounded-lg text-[#A8B6CC] hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitForm}
              className="p-5 space-y-4 overflow-y-auto flex-1 text-xs"
            >
              <div>
                <label className="block font-bold uppercase tracking-wider text-[#526075] mb-1">
                  Nom de l’exercice *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ex. Copenhagen Plank Dynamic (Bench)"
                  className="w-full px-3 py-2 text-base sm:text-sm border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
                />
              </div>

              {/* Sets / Goal (Temps / Reps) / Rest — wheel pickers with direct typing option */}
              <div className="p-3.5 rounded-xl bg-[#F5EFE2]/60 border border-[#DFD3BA] grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <span className="block font-bold uppercase tracking-wider text-[#8C6D32] mb-1">
                    Séries par défaut
                  </span>
                  <WheelValuePicker
                    id="db-edit-sets-picker"
                    kind="sets"
                    value={form.defaultSets}
                    onChange={(next) => setForm({ ...form, defaultSets: next })}
                    placeholder="ex. 3 ou 3-4"
                    ariaLabel="Séries par défaut"
                    variant="field"
                  />
                </div>
                <div>
                  <span className="block font-bold uppercase tracking-wider text-[#8C6D32] mb-1">
                    Temps / Reps cible
                  </span>
                  <WheelValuePicker
                    id="db-edit-goal-picker"
                    kind="goal"
                    value={form.defaultGoal}
                    onChange={(next) => setForm({ ...form, defaultGoal: next })}
                    placeholder="ex. 60 sec ea"
                    ariaLabel="Temps / Reps cible"
                    variant="field"
                  />
                </div>
                <div>
                  <span className="block font-bold uppercase tracking-wider text-[#8C6D32] mb-1">
                    Temps de repos
                  </span>
                  <WheelValuePicker
                    id="db-edit-rest-picker"
                    kind="rest"
                    value={form.defaultRest}
                    onChange={(next) => setForm({ ...form, defaultRest: next })}
                    placeholder="ex. 1-2 min"
                    ariaLabel="Temps de repos"
                    variant="field"
                  />
                </div>
              </div>

              {/* Additional personal info */}
              <div>
                <label className="block font-bold uppercase tracking-wider text-[#142644] mb-1">
                  Informations supplémentaires / Consignes perso
                </label>
                <textarea
                  rows={3}
                  value={form.additionalInfo}
                  onChange={(e) => setForm({ ...form, additionalInfo: e.target.value })}
                  placeholder="Ex. Tempo 3-1-1, élastique vert aux chevilles, charge actuelle 12 kg, bien garder le bassin neutre..."
                  className="w-full px-3 py-2 text-base sm:text-sm bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644] leading-relaxed"
                />
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-[#526075] mb-1">
                  Critère de progression
                </label>
                <textarea
                  rows={2}
                  value={form.criteria}
                  onChange={(e) => setForm({ ...form, criteria: e.target.value })}
                  placeholder="Ex. Compléter 3 séries de 15 répétitions contrôlées sans douleur..."
                  className="w-full px-3 py-2 text-base sm:text-sm border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-[#526075] mb-1">
                    Séance associée
                  </label>
                  <select
                    value={form.sessionScope}
                    onChange={(e) =>
                      setForm({ ...form, sessionScope: e.target.value as BlockScope })
                    }
                    className="w-full px-3 py-2 text-base sm:text-sm border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
                  >
                    <option value="A">Séance A</option>
                    <option value="B">Séance B</option>
                    <option value="WU">Échauffement (WU)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold uppercase tracking-wider text-[#526075] mb-1">
                    Niveau de progression
                  </label>
                  <select
                    value={form.level}
                    onChange={(e) => setForm({ ...form, level: e.target.value })}
                    className="w-full px-3 py-2 text-base sm:text-sm border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
                  >
                    <option value="0">Niveau 0 (Régression)</option>
                    <option value="1">Niveau 1</option>
                    <option value="2">Niveau 2</option>
                    <option value="3">Niveau 3</option>
                    <option value="4">Niveau 4</option>
                    <option value="null">Sans niveau (Mobilité)</option>
                  </select>
                </div>
              </div>

              {/* Category existing or new */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold uppercase tracking-wider text-[#526075]">
                    Catégorie
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, categoryMode: 'existing' })}
                      className={`text-[11px] font-semibold cursor-pointer ${
                        form.categoryMode === 'existing'
                          ? 'text-[#142644] underline'
                          : 'text-[#526075]'
                      }`}
                    >
                      Catégorie existante
                    </button>
                    <span className="text-[#CBD3E1]">|</span>
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, categoryMode: 'new' })}
                      className={`text-[11px] font-semibold cursor-pointer ${
                        form.categoryMode === 'new'
                          ? 'text-[#8C6D32] underline'
                          : 'text-[#526075]'
                      }`}
                    >
                      + Nouvelle catégorie
                    </button>
                  </div>
                </div>

                {form.categoryMode === 'existing' ? (
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full px-3 py-2 text-base sm:text-sm border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
                  >
                    {allCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortName} — {c.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={form.newCategoryName}
                    onChange={(e) =>
                      setForm({ ...form, newCategoryName: e.target.value })
                    }
                    placeholder="Ex. Force Rotateurs Externes, Pliométrie Hanche..."
                    className="w-full px-3 py-2 text-base sm:text-sm border border-[#DFD3BA] bg-[#F5EFE2]/30 rounded-lg focus:outline-none focus:border-[#B08D4B]"
                  />
                )}
              </div>

              {/* Video Links */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase tracking-wider text-[#526075] mb-1">
                    Lien Tutoriel (optionnel)
                  </label>
                  <input
                    type="url"
                    value={form.tutorialUrl}
                    onChange={(e) => setForm({ ...form, tutorialUrl: e.target.value })}
                    placeholder="https://vimeo.com/..."
                    className="w-full px-3 py-2 text-base sm:text-sm border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase tracking-wider text-[#526075] mb-1">
                    Lien vidéo perso (optionnel)
                  </label>
                  <input
                    type="url"
                    value={form.customVideoUrl}
                    onChange={(e) =>
                      setForm({ ...form, customVideoUrl: e.target.value })
                    }
                    placeholder="https://youtube.com/..."
                    className="w-full px-3 py-2 text-base sm:text-sm border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-[#0E1C33] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isUnilateral}
                    onChange={(e) => setForm({ ...form, isUnilateral: e.target.checked })}
                    className="rounded border-[#C8D1DF] accent-[#142644]"
                  />
                  <span>Exercice unilatéral (côté gauche puis côté droit)</span>
                </label>

                {form.id && (
                  <label className="flex items-center gap-2 text-xs text-[#142644] font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.propagateToUncompleted}
                      onChange={(e) =>
                        setForm({ ...form, propagateToUncompleted: e.target.checked })
                      }
                      className="rounded border-[#C8D1DF] accent-[#142644]"
                    />
                    <span>
                      Appliquer aussi ces séries / temps / repos aux séances non encore validées utilisant cet exercice
                    </span>
                  </label>
                )}
              </div>

              <div className="pt-3 border-t border-[#E2E6EE] flex flex-wrap items-center justify-between gap-2">
                <div>
                  {form.id && form.isOfficialEdit && form.isModifiedOfficial && (
                    <button
                      type="button"
                      onClick={() => {
                        if (form.id) {
                          resetOfficialExercise(form.id);
                          setFormOpen(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#8C6D32] hover:bg-[#F5EFE2] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Rétablir d’origine
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setFormOpen(false)}
                    className="px-4 py-2 rounded-lg text-xs font-semibold text-[#526075] hover:bg-[#F7F8FA] cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#142644] hover:bg-[#1E355B] text-white cursor-pointer"
                  >
                    {form.id ? 'Enregistrer les modifications' : 'Créer l’exercice'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
