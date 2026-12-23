import React from 'react';
import {
  Bike,
  Clock,
  Footprints,
  RotateCcw,
  Sliders,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { formatHoursHM, formatPace, parseTimeToSeconds } from '../engine/calculations';
import { DISTANCE_PRESET_ORDER, DISTANCE_PRESETS } from '../engine/presets';
import type {
  BikeEquivalenceRatio,
  ComputedPlanSummary,
  DistancePresetId,
  HybridPlannerParams,
  ProgressionProfile,
} from '../types/hybridPlanner';

interface ParamsPanelProps {
  params: HybridPlannerParams;
  planSummary: ComputedPlanSummary;
  onUpdateParams: (patch: Partial<HybridPlannerParams>, immediate?: boolean) => void;
  onApplyPreset: (presetId: DistancePresetId) => void;
  onResetAll: () => void;
  onCloseMobile?: () => void;
}

const MAX_HOURS_PRESETS: (number | null)[] = [null, 6, 8, 10, 12, 15];

export const ParamsPanel: React.FC<ParamsPanelProps> = ({
  params,
  planSummary,
  onUpdateParams,
  onApplyPreset,
  onResetAll,
  onCloseMobile,
}) => {
  const targetSec = parseTimeToSeconds(params.targetTimeStr, 3600);
  const computedTargetPace = formatPace(targetSec / Math.max(1, params.distanceKm || 10));
  const presetCfg = DISTANCE_PRESETS[params.distancePreset];
  const maxAllowedTaper = Math.min(4, Math.max(1, params.durationWeeks - 3));

  const parseNum = (val: string, fallback: number, min = 0, max = 999): number => {
    const n = parseFloat(val.replace(',', '.'));
    if (Number.isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  return (
    <div className="bg-white border border-[#E2E6EE] rounded-2xl overflow-hidden flex flex-col">
      {/* Panel Header */}
      <div className="px-4 py-3.5 bg-[#0E1C33] text-white border-b border-[#B08D4B]/35 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sliders className="w-4 h-4 text-[#DFD3BA] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white truncate">Paramètres du plan</h3>
            <p className="text-[11px] text-[#A8B6CC] truncate">
              Calcul scientifique automatique
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onResetAll}
            title="Réinitialiser tous les paramètres aux valeurs neutres"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#142644] hover:bg-[#1E355B] text-[#DFD3BA] border border-white/15 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Réinit.</span>
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Fermer les paramètres"
              className="p-1.5 rounded-lg text-[#A8B6CC] hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-5 overflow-y-auto">
        {/* 1. OBJECTIF & DURÉE */}
        <section className="space-y-3">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#142644]">
            <Target className="w-3.5 h-3.5 text-[#B08D4B]" />
            <span>1. Objectif &amp; Durée</span>
          </div>

          {/* Intitulé optionnel du plan */}
          <div>
            <label
              htmlFor="hp-plan-name"
              className="block text-[11px] font-semibold text-[#526075] mb-1"
            >
              Nom du plan (optionnel)
            </label>
            <input
              id="hp-plan-name"
              type="text"
              value={params.planName}
              onChange={(e) => onUpdateParams({ planName: e.target.value })}
              placeholder="Ex. Prépa automne, Bloc 12 sem..."
              className="w-full px-3 py-2 text-base sm:text-xs font-medium bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-lg text-[#0E1C33] placeholder:text-[#9AA8BE] focus:outline-none focus:border-[#142644]"
            />
          </div>

          {/* Préréglages neutres par distance */}
          <div>
            <span className="block text-[11px] font-semibold text-[#526075] mb-1.5">
              Distance cible (préréglage neutre)
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {DISTANCE_PRESET_ORDER.map((presetId) => {
                const cfg = DISTANCE_PRESETS[presetId];
                const active = params.distancePreset === presetId;
                return (
                  <button
                    key={presetId}
                    id={`hp-preset-${presetId}`}
                    type="button"
                    onClick={() => onApplyPreset(presetId)}
                    className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#142644] text-white border-[#142644]'
                        : 'bg-[#F7F8FA] text-[#0E1C33] border-[#E2E6EE] hover:border-[#B08D4B]'
                    } ${presetId === 'ultra' ? 'col-span-2' : ''}`}
                  >
                    {cfg.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Distance libre si Ultra/Trail */}
          {params.distancePreset === 'ultra' && (
            <div>
              <label
                htmlFor="hp-distance-km"
                className="block text-[11px] font-semibold text-[#526075] mb-1"
              >
                Distance exacte (km)
              </label>
              <input
                id="hp-distance-km"
                type="number"
                min={5}
                max={300}
                step={1}
                value={params.distanceKm}
                onChange={(e) =>
                  onUpdateParams({ distanceKm: parseNum(e.target.value, 50, 5, 300) })
                }
                className="w-full px-3 py-2 text-base sm:text-xs font-bold tabular-nums bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
              />
            </div>
          )}

          {/* Chrono cible & Durée */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="hp-target-time"
                className="block text-[11px] font-semibold text-[#526075] mb-1"
              >
                Chrono cible (hh:mm:ss)
              </label>
              <input
                id="hp-target-time"
                type="text"
                value={params.targetTimeStr}
                onChange={(e) => onUpdateParams({ targetTimeStr: e.target.value })}
                placeholder="01:32:00"
                className="w-full px-2.5 py-2 text-base sm:text-xs font-bold tabular-nums bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
              />
              <span className="block text-[10px] font-bold text-[#8C6D32] mt-1 tabular-nums">
                Allure : {computedTargetPace}
              </span>
            </div>

            <div>
              <label
                htmlFor="hp-duration-weeks"
                className="block text-[11px] font-semibold text-[#526075] mb-1"
              >
                Durée ({params.durationWeeks} sem.)
              </label>
              <input
                id="hp-duration-weeks"
                type="number"
                min={6}
                max={28}
                step={1}
                value={params.durationWeeks}
                onChange={(e) =>
                  onUpdateParams({
                    durationWeeks: Math.round(parseNum(e.target.value, 12, 6, 28)),
                  })
                }
                className="w-full px-2.5 py-2 text-base sm:text-xs font-bold tabular-nums bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
              />
              <input
                type="range"
                min={6}
                max={28}
                value={params.durationWeeks}
                onChange={(e) => onUpdateParams({ durationWeeks: Number(e.target.value) })}
                aria-label="Curseur durée en semaines"
                className="w-full mt-1.5 clinical-slider"
              />
            </div>
          </div>

          {/* Semaines d'affûtage (Taper) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#526075]">
                Semaines d’affûtage (Taper)
              </span>
              <span className="text-[10px] font-bold text-[#2E6F5E] tabular-nums">
                Rec. {presetCfg.recommendedTaperLabel}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((w) => {
                const disabled = w > maxAllowedTaper;
                const active = planSummary.effectiveTaperWeeks === w;
                return (
                  <button
                    key={w}
                    id={`hp-taper-${w}`}
                    type="button"
                    disabled={disabled}
                    onClick={() => onUpdateParams({ taperWeeks: w }, true)}
                    className={`min-h-[36px] px-1.5 py-1.5 rounded-lg text-xs font-bold border transition-colors tabular-nums cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-[#2E6F5E] text-white border-[#2E6F5E]'
                        : 'bg-[#F7F8FA] text-[#0E1C33] border-[#E2E6EE] hover:border-[#2E6F5E]'
                    }`}
                  >
                    {w} sem.
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <hr className="border-[#EEF2F7]" />

        {/* 2. VOLUMES & PILOTAGE SCIENTIFIQUE AUTOMATIQUE */}
        <section className="space-y-3">
          <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#142644]">
            <Footprints className="w-3.5 h-3.5 text-[#142644]" />
            <span>2. Volumes &amp; Pilotage Auto</span>
          </div>

          {/* Course à pied : S1 uniquement -> Pic & Sorties Longues calculés auto */}
          <div className="p-3 rounded-xl bg-[#EEF2F7]/65 border border-[#D4DDE9] space-y-2.5">
            <div className="flex items-center justify-between gap-1.5 text-[11px] font-bold text-[#142644]">
              <span className="inline-flex items-center gap-1.5">
                <Footprints className="w-3.5 h-3.5" />
                <span>Course à pied</span>
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-[9px] font-bold uppercase text-[#142644] border border-[#D4DDE9]">
                <Sparkles className="w-2.5 h-2.5 text-[#B08D4B]" />
                Pic &amp; SL auto
              </span>
            </div>

            <div>
              <label
                htmlFor="hp-run-start-km"
                className="block text-[10px] font-semibold text-[#526075] mb-0.5"
              >
                Volume Semaine 1 (km/sem)
              </label>
              <input
                id="hp-run-start-km"
                type="number"
                min={5}
                max={200}
                step={1}
                value={params.runStartKm}
                onChange={(e) =>
                  onUpdateParams({ runStartKm: parseNum(e.target.value, 35, 5, 200) })
                }
                className="w-full px-2.5 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-white border border-[#D4DDE9] rounded-lg focus:outline-none focus:border-[#142644]"
              />
            </div>

            {/* Sorties course / sem. par défaut (personnalisable semaine par semaine dans le tableau) */}
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <span className="text-[10px] font-semibold text-[#526075]">
                  Sorties course / sem. (défaut)
                </span>
                <span className="text-[9px] text-[#526075]">Modifiable par sem.</span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {([null, 3, 4, 5, 6] as (number | null)[]).map((val) => {
                  const active = params.defaultRunSessions === val;
                  return (
                    <button
                      key={val === null ? 'auto' : val}
                      id={`hp-run-sessions-${val === null ? 'auto' : val}`}
                      type="button"
                      onClick={() => onUpdateParams({ defaultRunSessions: val }, true)}
                      className={`py-1 rounded-md text-[10px] font-bold border transition-colors tabular-nums cursor-pointer ${
                        active
                          ? 'bg-[#142644] text-white border-[#142644]'
                          : 'bg-white text-[#526075] border-[#D4DDE9] hover:border-[#142644]'
                      }`}
                    >
                      {val === null ? 'Auto' : `${val}×`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aperçu des valeurs calculées scientifiquement */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#D4DDE9]/80 text-[11px] tabular-nums">
              <div>
                <span className="block text-[9px] font-bold uppercase text-[#526075]">
                  Pic calculé (auto)
                </span>
                <strong className="text-xs font-extrabold text-[#142644]">
                  {planSummary.autoRunPeakKm} km/sem
                </strong>
              </div>
              <div>
                <span className="block text-[9px] font-bold uppercase text-[#526075]">
                  Sortie longue ({planSummary.longRunPctRangeLabel})
                </span>
                <strong className="text-xs font-extrabold text-[#142644]">
                  {planSummary.s1LongRunKm} → {planSummary.maxLongRunKm} km
                </strong>
              </div>
            </div>
          </div>

          {/* Vélo calculé automatiquement + Plafond horaire hebdomadaire optionnel */}
          <div className="p-3 rounded-xl bg-[#F5EFE2]/70 border border-[#DFD3BA] space-y-2.5">
            <div className="flex items-center justify-between gap-1.5 text-[11px] font-bold text-[#8C6D32]">
              <span className="inline-flex items-center gap-1.5">
                <Bike className="w-3.5 h-3.5" />
                <span>Complément Vélo</span>
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white text-[9px] font-bold uppercase text-[#8C6D32] border border-[#DFD3BA]">
                <Sparkles className="w-2.5 h-2.5 text-[#B08D4B]" />
                100 % auto
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] tabular-nums bg-white/80 px-2.5 py-2 rounded-lg border border-[#DFD3BA]/80">
              <span className="text-[#526075] font-medium">Volume vélo calculé</span>
              <strong className="text-[#8C6D32] font-extrabold">
                {formatHoursHM(planSummary.autoBikeStartHours)} →{' '}
                {formatHoursHM(planSummary.autoBikePeakHours)}
              </strong>
            </div>

            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <label
                  htmlFor="hp-max-weekly-hours"
                  className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#526075]"
                >
                  <Clock className="w-3 h-3 text-[#8C6D32]" />
                  <span>Max heures / sem. (Course + Vélo)</span>
                </label>
                {params.maxWeeklyHours !== null && (
                  <button
                    type="button"
                    onClick={() => onUpdateParams({ maxWeeklyHours: null }, true)}
                    className="text-[10px] font-bold text-[#8C6D32] hover:underline cursor-pointer"
                  >
                    Retirer
                  </button>
                )}
              </div>
              <input
                id="hp-max-weekly-hours"
                type="number"
                min={3}
                max={30}
                step={0.5}
                value={params.maxWeeklyHours ?? ''}
                placeholder="Auto (selon recommandations)"
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  if (!raw) {
                    onUpdateParams({ maxWeeklyHours: null });
                  } else {
                    onUpdateParams({ maxWeeklyHours: parseNum(raw, 10, 3, 30) });
                  }
                }}
                className="w-full px-2.5 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-white border border-[#DFD3BA] rounded-lg placeholder:font-normal placeholder:text-[#9AA8BE] focus:outline-none focus:border-[#8C6D32]"
              />
              <div className="grid grid-cols-6 gap-1 mt-1.5">
                {MAX_HOURS_PRESETS.map((val) => {
                  const active = params.maxWeeklyHours === val;
                  return (
                    <button
                      key={val === null ? 'auto' : val}
                      id={`hp-max-h-${val === null ? 'auto' : val}`}
                      type="button"
                      onClick={() => onUpdateParams({ maxWeeklyHours: val }, true)}
                      className={`py-1 rounded-md text-[10px] font-bold border transition-colors tabular-nums cursor-pointer ${
                        active
                          ? 'bg-[#8C6D32] text-white border-[#8C6D32]'
                          : 'bg-white text-[#526075] border-[#DFD3BA] hover:border-[#8C6D32]'
                      }`}
                    >
                      {val === null ? 'Auto' : `${val}h`}
                    </button>
                  );
                })}
              </div>
              {planSummary.cappedWeeksCount > 0 && params.maxWeeklyHours !== null && (
                <p className="text-[10px] font-semibold text-[#8C6D32] mt-1.5 tabular-nums">
                  Plafond de {params.maxWeeklyHours} h appliqué sur {planSummary.cappedWeeksCount}{' '}
                  semaine{planSummary.cappedWeeksCount > 1 ? 's' : ''}.
                </p>
              )}
            </div>
          </div>

          {/* Profil de progression */}
          <div className="space-y-2">
            <span className="block text-[11px] font-semibold text-[#526075]">
              Profil de progression
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'conservative', label: 'Conservateur (+6 %)' },
                  { id: 'ambitious', label: 'Ambitieux (+9 %)' },
                ] as { id: ProgressionProfile; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateParams({ progressionProfile: opt.id }, true)}
                  className={`min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                    params.progressionProfile === opt.id
                      ? 'bg-[#142644] text-white border-[#142644]'
                      : 'bg-[#F7F8FA] text-[#526075] border-[#E2E6EE] hover:border-[#142644]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Ratio d'équivalence vélo */}
          <div className="space-y-2">
            <span className="block text-[11px] font-semibold text-[#526075]">
              Ratio d’équivalence vélo
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { val: 1.76, label: '1,76× (Menges 2026)' },
                  { val: 2.0, label: '2,0× (Conservateur)' },
                ] as { val: BikeEquivalenceRatio; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => onUpdateParams({ bikeRatio: opt.val }, true)}
                  className={`min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer tabular-nums ${
                    params.bikeRatio === opt.val
                      ? 'bg-[#B08D4B] text-[#0E1C33] border-[#B08D4B]'
                      : 'bg-[#F7F8FA] text-[#526075] border-[#E2E6EE] hover:border-[#B08D4B]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
