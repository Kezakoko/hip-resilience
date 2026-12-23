import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Flame,
  GripVertical,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { BODY_ZONES, getCategoryZone, SCOPE_LABELS, ZONE_BY_ID } from '../data/exercises';
import { getZoneTemplates } from '../data/templates';
import { useProgramStore } from '../store/useProgramStore';
import type { BodyZone, SessionTemplates, TemplateSlot } from '../types/program';
import { WheelValuePicker } from './WheelValuePicker';
import { ZoneTabs } from './ZoneTabs';

const BLOCK_CODE_OPTIONS = [
  'WU',
  ...['A', 'B', 'C', 'D', 'E'].flatMap((l) => [1, 2, 3, 4].map((n) => `${l}${n}`)),
];

type ScopeKey = keyof SessionTemplates;

interface PendingApplyState {
  fromWeek: number;
  toWeek: number;
  touchedCount: number;
}

export const TemplateBuilderView: React.FC = () => {
  const {
    state,
    allCategories,
    allExercises,
    updateTemplateSlots,
    resetTemplatesToOfficial,
    countTouchedDays,
    applyTemplatesToRange,
  } = useProgramStore();

  const [zone, setZone] = useState<BodyZone>(state.programZone);
  const [activeScope, setActiveScope] = useState<ScopeKey>('sessionA');
  const [targetWeek, setTargetWeek] = useState<number>(state.settings.startWeek);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [pendingApply, setPendingApply] = useState<PendingApplyState | null>(null);
  const [confirmOfficialReset, setConfirmOfficialReset] = useState(false);

  const templates = getZoneTemplates(state.zoneTemplates, zone);
  const slots = templates[activeScope] ?? [];
  const slotNames = (key: ScopeKey) =>
    (templates[key] ?? [])
      .map((s) => allCategories.find((c) => c.id === s.categoryId)?.shortName ?? s.categoryId)
      .join(', ');

  const handleUpdateSlot = (slotId: string, patch: Partial<TemplateSlot>) => {
    const next = slots.map((s) => (s.id === slotId ? { ...s, ...patch } : s));
    updateTemplateSlots(zone, activeScope, next);
  };

  const handleSelectDefaultExercise = (slotId: string, exerciseId: string) => {
    if (!exerciseId) {
      handleUpdateSlot(slotId, { defaultExerciseId: undefined });
      return;
    }
    const ex = allExercises.find((e) => e.id === exerciseId);
    handleUpdateSlot(slotId, {
      defaultExerciseId: exerciseId,
      defaultSets: ex?.defaultSets ?? '3',
      defaultGoal: ex?.defaultGoal ?? 'TBD',
      defaultRest: ex?.defaultRest ?? '1-2 min',
    });
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= slots.length) return;
    const next = [...slots];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    updateTemplateSlots(zone, activeScope, next);
  };

  const handleDrop = (targetIdx: number) => {
    if (dragIndex === null || dragIndex === targetIdx) {
      setDragIndex(null);
      setDragOverIndex(null);
      return;
    }
    const next = [...slots];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(targetIdx, 0, moved);
    updateTemplateSlots(zone, activeScope, next);
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const handleAddSlot = () => {
    const defaultBlock =
      activeScope === 'warmup'
        ? 'WU'
        : slots.some((s) => s.blockCode === 'B1')
          ? 'B2'
          : 'A4';
    const scopeOfTab = { warmup: 'WU', sessionA: 'A', sessionB: 'B', sessionC: 'C' } as const;
    const inZone = allCategories.filter((c) => getCategoryZone(c) === zone);
    const defaultCat = (
      inZone.find((c) => c.sessionScope === scopeOfTab[activeScope]) ?? inZone[0]
    ).id;

    const created: TemplateSlot = {
      id: `slot-custom-${Date.now()}`,
      blockCode: defaultBlock,
      categoryId: defaultCat,
      defaultSets: activeScope === 'warmup' ? '2-3' : '3',
      defaultGoal: activeScope === 'warmup' ? '30-60 sec' : '12 reps',
      defaultRest: activeScope === 'warmup' ? 'as needed' : '1-2 min',
      optional: activeScope === 'warmup' || defaultBlock.startsWith('B') || defaultBlock.startsWith('C'),
    };
    updateTemplateSlots(zone, activeScope, [...slots, created]);
  };

  const handleDeleteSlot = (slotId: string) => {
    updateTemplateSlots(
      zone,
      activeScope,
      slots.filter((s) => s.id !== slotId)
    );
  };

  const requestApply = (fromWeek: number, toWeek: number) => {
    const touchedCount = countTouchedDays(zone, fromWeek, toWeek);
    if (touchedCount > 0) {
      setPendingApply({ fromWeek, toWeek, touchedCount });
    } else {
      applyTemplatesToRange(zone, fromWeek, toWeek, false);
    }
  };

  const scopeMeta: Record<
    ScopeKey,
    { title: string; subtitle: string; badge: string; accentBorder: string }
  > = {
    sessionA: {
      title: 'Modèle Séance A',
      subtitle: slotNames('sessionA'),
      badge: 'SÉANCE A',
      accentBorder: 'border-l-[#142644]',
    },
    sessionB: {
      title: 'Modèle Séance B',
      subtitle: slotNames('sessionB'),
      badge: 'SÉANCE B',
      accentBorder: 'border-l-[#B08D4B]',
    },
    sessionC: {
      title: 'Modèle Séance C',
      subtitle: slotNames('sessionC'),
      badge: 'SÉANCE C',
      accentBorder: 'border-l-[#B08D4B]',
    },
    warmup: {
      title: 'Modèle Échauffement Dynamique (WU)',
      subtitle: slotNames('warmup'),
      badge: 'WU OPTIONNEL',
      accentBorder: 'border-l-[#526075]',
    },
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Scope Switcher */}
      <div className="clinical-card rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8C6D32]">
              <SlidersHorizontal className="w-4 h-4" />
              Constructeur de modèles
            </div>
            <h2 className="text-xl font-extrabold text-[#0E1C33] mt-0.5">
              Modèles de séances — {ZONE_BY_ID[zone].label}
            </h2>
            <p className="text-sm text-[#526075] mt-1">
              Ajoutez, remplacez, réordonnez (glisser-déposer ou flèches) ou supprimez des emplacements d’exercices, puis appliquez vos modèles en toute sécurité.
            </p>
          </div>

          {/* Official Reset */}
          <div className="shrink-0">
            {!confirmOfficialReset ? (
              <button
                type="button"
                onClick={() => setConfirmOfficialReset(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#526075] hover:text-[#142644] bg-[#F7F8FA] hover:bg-[#EEF2F7] border border-[#E2E6EE] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser au modèle officiel
              </button>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F5EFE2] border border-[#DFD3BA] text-xs">
                <span className="font-medium text-[#0E1C33]">Rétablir les modèles officiels ?</span>
                <button
                  type="button"
                  onClick={() => {
                    resetTemplatesToOfficial(zone);
                    setConfirmOfficialReset(false);
                  }}
                  className="px-2.5 py-1 rounded bg-[#142644] text-white font-semibold cursor-pointer"
                >
                  Oui
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmOfficialReset(false)}
                  className="px-2 py-1 rounded bg-white text-[#526075] border border-[#E2E6EE] cursor-pointer"
                >
                  Non
                </button>
              </div>
            )}
          </div>
        </div>

        <ZoneTabs
          idPrefix="template"
          value={zone}
          onChange={(next) => {
            setZone(next);
            setActiveScope('sessionA');
            setPendingApply(null);
          }}
        />

        {/* Scope Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EEF2F7]">
          <button
            type="button"
            onClick={() => setActiveScope('sessionA')}
            className={`px-4 py-2 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
              activeScope === 'sessionA'
                ? 'bg-[#142644] text-white border-[#142644]'
                : 'bg-white text-[#0E1C33] border-[#E2E6EE] hover:border-[#142644]'
            }`}
          >
            Séance A ({templates.sessionA.length} blocs)
          </button>
          <button
            type="button"
            onClick={() => setActiveScope('sessionB')}
            className={`px-4 py-2 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
              activeScope === 'sessionB'
                ? 'bg-[#B08D4B] text-[#0E1C33] border-[#B08D4B]'
                : 'bg-white text-[#0E1C33] border-[#E2E6EE] hover:border-[#B08D4B]'
            }`}
          >
            Séance B ({templates.sessionB.length} blocs)
          </button>
          {templates.sessionC && (
            <button
              type="button"
              onClick={() => setActiveScope('sessionC')}
              className={`px-4 py-2 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                activeScope === 'sessionC'
                  ? 'bg-[#B08D4B] text-[#0E1C33] border-[#B08D4B]'
                  : 'bg-white text-[#0E1C33] border-[#E2E6EE] hover:border-[#B08D4B]'
              }`}
            >
              Séance C ({templates.sessionC.length} blocs)
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveScope('warmup')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
              activeScope === 'warmup'
                ? 'bg-[#0E1C33] text-white border-[#0E1C33]'
                : 'bg-white text-[#0E1C33] border-[#E2E6EE] hover:border-[#526075]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-[#B08D4B]" />
            Échauffement WU ({templates.warmup.length} blocs)
          </button>
        </div>
      </div>

      {/* Slot Editor Card */}
      <div
        className={`clinical-card rounded-xl overflow-hidden border-l-4 ${scopeMeta[activeScope].accentBorder}`}
      >
        <div className="px-5 py-3.5 bg-[#F7F8FA] border-b border-[#E2E6EE] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-[#0E1C33]">
                {scopeMeta[activeScope].title}
              </h3>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#EEF2F7] text-[#142644]">
                {scopeMeta[activeScope].badge}
              </span>
            </div>
            <p className="text-xs text-[#526075] mt-0.5">
              {scopeMeta[activeScope].subtitle}
            </p>
          </div>

          <button
            id="btn-add-template-slot"
            type="button"
            onClick={handleAddSlot}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#142644] hover:bg-[#1E355B] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#DFD3BA]" />
            Ajouter un emplacement
          </button>
        </div>

        <div className="divide-y divide-[#EEF2F7]">
          {slots.map((slot, index) => {
            const catExercises = allExercises.filter((e) => e.categoryId === slot.categoryId);
            const isDragOver = dragOverIndex === index && dragIndex !== index;

            return (
              <div
                key={slot.id}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverIndex(index);
                }}
                onDragLeave={() => setDragOverIndex(null)}
                onDrop={() => handleDrop(index)}
                onDragEnd={() => {
                  setDragIndex(null);
                  setDragOverIndex(null);
                }}
                className={`p-4 transition-all ${
                  isDragOver
                    ? 'bg-[#EEF2F7] border-t-2 border-t-[#142644]'
                    : 'bg-white hover:bg-[#FAFBFD]'
                }`}
              >
                <div className="grid grid-cols-1 lg:grid-cols-[44px_84px_minmax(180px,1.1fr)_minmax(180px,1.1fr)_84px_124px_108px_116px] gap-3 items-end lg:items-center">
                  {/* Drag + Reorder */}
                  <div className="flex lg:flex-col items-center gap-1">
                    <span
                      className="p-1 text-[#8694A8] cursor-grab active:cursor-grabbing"
                      title="Glisser pour réordonner"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                    <div className="flex lg:flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleMove(index, -1)}
                        disabled={index === 0}
                        className="p-1 rounded text-[#526075] hover:bg-[#EEF2F7] disabled:opacity-25 cursor-pointer"
                        title="Monter"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(index, 1)}
                        disabled={index === slots.length - 1}
                        className="p-1 rounded text-[#526075] hover:bg-[#EEF2F7] disabled:opacity-25 cursor-pointer"
                        title="Descendre"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Block Code */}
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#526075] mb-1">
                      Bloc
                    </label>
                    <select
                      value={slot.blockCode}
                      onChange={(e) =>
                        handleUpdateSlot(slot.id, { blockCode: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-bold text-[#142644] bg-[#F7F8FA] border border-[#E2E6EE] rounded-lg tabular-nums focus:outline-none focus:border-[#142644]"
                    >
                      {BLOCK_CODE_OPTIONS.map((code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Default Category */}
                  <div>
                    {slot.fromWeek && (
                      <p className="text-[11px] text-[#8C6D32]">Dès la semaine {slot.fromWeek}</p>
                    )}
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#526075] mb-1">
                      Catégorie par défaut
                    </label>
                    <select
                      value={slot.categoryId}
                      onChange={(e) =>
                        handleUpdateSlot(slot.id, {
                          categoryId: e.target.value,
                          defaultExerciseId: undefined,
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-medium text-[#0E1C33] bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
                    >
                      {BODY_ZONES.map((zone) => (
                        <optgroup key={zone.id} label={zone.label}>
                          {allCategories
                            .filter((cat) => getCategoryZone(cat) === zone.id)
                            .map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.shortName} ({SCOPE_LABELS[cat.sessionScope]})
                              </option>
                            ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>

                  {/* Optional Pinned Default Exercise */}
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#526075] mb-1">
                      Exercice pré-sélectionné
                    </label>
                    <select
                      value={slot.defaultExerciseId ?? ''}
                      onChange={(e) =>
                        handleSelectDefaultExercise(slot.id, e.target.value)
                      }
                      className="w-full px-2.5 py-1.5 text-xs text-[#0E1C33] bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
                    >
                      <option value="">(Libre — au choix en séance)</option>
                      {catExercises.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.level !== null ? `Niv. ${ex.level} · ` : ''}
                          {ex.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Default Sets */}
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#526075] mb-1">
                      Séries
                    </label>
                    <WheelValuePicker
                      kind="sets"
                      value={slot.defaultSets}
                      onChange={(next) =>
                        handleUpdateSlot(slot.id, { defaultSets: next })
                      }
                      ariaLabel="Séries par défaut du bloc"
                      variant="row"
                    />
                  </div>

                  {/* Default Goal */}
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#526075] mb-1">
                      Objectif
                    </label>
                    <WheelValuePicker
                      kind="goal"
                      value={slot.defaultGoal}
                      onChange={(next) =>
                        handleUpdateSlot(slot.id, { defaultGoal: next })
                      }
                      ariaLabel="Objectif par défaut du bloc"
                      variant="row"
                    />
                  </div>

                  {/* Default Rest */}
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#526075] mb-1">
                      Repos
                    </label>
                    <WheelValuePicker
                      kind="rest"
                      value={slot.defaultRest}
                      onChange={(next) =>
                        handleUpdateSlot(slot.id, { defaultRest: next })
                      }
                      ariaLabel="Repos par défaut du bloc"
                      variant="row"
                      className="text-[#526075] font-medium"
                    />
                  </div>

                  {/* Optional Toggle + Delete */}
                  <div className="flex items-center justify-between lg:justify-end gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateSlot(slot.id, { optional: !slot.optional })
                      }
                      className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                        slot.optional
                          ? 'bg-[#F5EFE2] text-[#8C6D32] border-[#DFD3BA]'
                          : 'bg-[#EEF2F7] text-[#142644] border-[#D4DFEE]'
                      }`}
                    >
                      {slot.optional ? 'Optionnel' : 'Principal'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteSlot(slot.id)}
                      disabled={slots.length <= 1}
                      className="p-1.5 rounded-lg text-[#8694A8] hover:text-[#9E4747] hover:bg-[#F8EEEE] disabled:opacity-25 cursor-pointer"
                      title="Supprimer cet emplacement"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Controlled Application Panel */}
      <div className="clinical-card rounded-xl p-5 bg-[#EEF2F7]/55 border-[#D4DFEE]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#142644]">
              <ShieldCheck className="w-4 h-4 text-[#2E6F5E]" />
              Application maîtrisée au planning
            </div>
            <p className="text-xs text-[#526075]">
              Appliquez ces modèles aux séances {ZONE_BY_ID[zone].label} d’une semaine précise ou de toute la suite de votre planning. Les séances déjà remplies ou cochées ne sont jamais écrasées sans votre confirmation explicite.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-[#E2E6EE]">
              <label
                htmlFor="apply-target-week"
                className="text-xs font-semibold text-[#526075]"
              >
                Semaine cible :
              </label>
              <select
                id="apply-target-week"
                value={targetWeek}
                onChange={(e) => setTargetWeek(Number(e.target.value))}
                className="text-xs font-bold text-[#142644] tabular-nums focus:outline-none bg-transparent"
              >
                {Array.from({ length: 16 }, (_, i) => i + 1).map((w) => (
                  <option key={w} value={w}>
                    Semaine {w}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => requestApply(targetWeek, targetWeek)}
              className="px-3.5 py-2 rounded-lg bg-white hover:bg-[#FAFBFD] text-[#142644] border border-[#142644] text-xs font-semibold transition-colors cursor-pointer"
            >
              Appliquer à la semaine S{targetWeek}
            </button>

            <button
              type="button"
              onClick={() => requestApply(targetWeek, 16)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#142644] hover:bg-[#1E355B] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 text-[#DFD3BA]" />
              Appliquer à S{targetWeek} et suivantes (S{targetWeek}–S16)
            </button>
          </div>
        </div>
      </div>

      {/* Explicit Safety Confirmation Modal when touched sessions exist */}
      {pendingApply && (
        <div
          className="safe-overlay fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E1C33]/45 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPendingApply(null);
          }}
        >
          <div className="w-full max-w-lg bg-white rounded-xl border border-[#E2E6EE] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#F5EFE2] border-b border-[#DFD3BA] flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-[#8C6D32] shrink-0" />
              <div>
                <h4 className="text-sm font-bold text-[#0E1C33]">
                  Séances déjà renseignées détectées ({pendingApply.touchedCount})
                </h4>
                <p className="text-xs text-[#526075]">
                  Plage concernée :{' '}
                  {pendingApply.fromWeek === pendingApply.toWeek
                    ? `Semaine ${pendingApply.fromWeek}`
                    : `Semaines ${pendingApply.fromWeek} à ${pendingApply.toWeek}`}
                </p>
              </div>
            </div>
            <div className="p-5 space-y-3 text-xs text-[#526075] leading-relaxed">
              <p>
                Par sécurité, choisissez comment appliquer vos modèles modifiés vis-à-vis des{' '}
                <strong className="text-[#0E1C33] tabular-nums">
                  {pendingApply.touchedCount} séance(s)
                </strong>{' '}
                contenant déjà des exercices, notes ou séries cochées :
              </p>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    applyTemplatesToRange(zone, pendingApply.fromWeek, pendingApply.toWeek, false);
                    setPendingApply(null);
                  }}
                  className="w-full text-left px-4 py-3 rounded-lg bg-[#EEF2F7] hover:bg-[#E1E9F4] border border-[#142644] text-[#0E1C33] transition-colors cursor-pointer"
                >
                  <div className="font-bold text-[#142644]">
                    Préserver les séances déjà remplies (Recommandé)
                  </div>
                  <div className="text-[11px] text-[#526075] mt-0.5">
                    Met à jour uniquement les séances encore vierges dans la plage sélectionnée.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    applyTemplatesToRange(zone, pendingApply.fromWeek, pendingApply.toWeek, true);
                    setPendingApply(null);
                  }}
                  className="w-full text-left px-4 py-3 rounded-lg bg-[#F8EEEE] hover:bg-[#F3E2E2] border border-[#E4C5C5] text-[#9E4747] transition-colors cursor-pointer"
                >
                  <div className="font-bold">
                    Écraser toutes les séances de la plage (y compris les {pendingApply.touchedCount} remplies)
                  </div>
                  <div className="text-[11px] opacity-85 mt-0.5">
                    Remplace intégralement la structure et réinitialise les notes/coches de ces séances.
                  </div>
                </button>
              </div>
            </div>
            <div className="px-5 py-3 bg-[#F7F8FA] border-t border-[#E2E6EE] flex justify-end">
              <button
                type="button"
                onClick={() => setPendingApply(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-[#526075] hover:text-[#0E1C33] cursor-pointer"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
