import React, { useRef } from 'react';
import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileSpreadsheet,
  Footprints,
  Printer,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatHoursHM, formatPace, PHASE_META } from '../engine/calculations';
import {
  buildHybridPlanTSV,
  exportHybridPlanCSV,
  exportHybridPlanJSON,
} from '../engine/exports';
import type {
  BjsmStatus,
  ComputedPlanSummary,
  HybridPlannerState,
  LoadChartUnit,
  ProfileSummaryComparison,
  ProgressionProfile,
  WeekManualOverride,
} from '../types/hybridPlanner';

interface PlanVolumesViewProps {
  state: HybridPlannerState;
  planSummary: ComputedPlanSummary;
  profileComparison: [ProfileSummaryComparison, ProfileSummaryComparison];
  manualOverrideCount: number;
  onUpdateWeekOverride: (weekNumber: number, patch: Partial<WeekManualOverride>) => void;
  onClearManualOverrides: () => void;
  onChangeLoadChartUnit: (unit: LoadChartUnit) => void;
  onSelectProfile: (profile: ProgressionProfile) => void;
  onImportJson: (raw: string) => { ok: boolean; error?: string };
  showToast: (text: string, tone?: 'navy' | 'ok' | 'warn') => void;
}

const BJSM_BADGE: Record<
  BjsmStatus,
  { label: string; className: string }
> = {
  ok: {
    label: 'OK',
    className: 'bg-[#EDF5F2] text-[#2E6F5E] border-[#C5DFD7]',
  },
  watch: {
    label: 'Vigilance',
    className: 'bg-[#F5EFE2] text-[#8C6D32] border-[#DFD3BA]',
  },
  exceeded: {
    label: 'Dépassement',
    className: 'bg-[#F8EEEE] text-[#9E4747] border-[#E4C5C5]',
  },
};

export const PlanVolumesView: React.FC<PlanVolumesViewProps> = ({
  state,
  planSummary,
  profileComparison,
  manualOverrideCount,
  onUpdateWeekOverride,
  onClearManualOverrides,
  onChangeLoadChartUnit,
  onSelectProfile,
  onImportJson,
  showToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { params, uiPreferences } = state;
  const loadUnit = uiPreferences.loadChartUnit;

  // Defensive chart data derivation
  const loadChartData = planSummary.weeks.map((w) => ({
    label: w.isDeload ? `S${w.weekNumber}*` : `S${w.weekNumber}`,
    weekNumber: w.weekNumber,
    phase: w.phaseLabel,
    isDeload: w.isDeload,
    runVal: loadUnit === 'km_eq' ? w.runKm : w.runHours,
    bikeVal: loadUnit === 'km_eq' ? w.bikeEqRunKm : w.bikeHours,
    totalVal: loadUnit === 'km_eq' ? w.totalEqKm : w.totalHours,
  }));

  const bjsmChartData = planSummary.weeks.map((w) => ({
    label: `S${w.weekNumber}`,
    longRunKm: w.longRunKm,
    bjsmCeilingKm: w.bjsmCeilingKm,
    status: w.bjsmStatus,
  }));

  const diag = planSummary.mechanicalDiagnosis;
  const diagStyles =
    diag.status === 'ok'
      ? {
          bg: 'bg-[#EDF5F2]',
          border: 'border-[#C5DFD7]',
          text: 'text-[#2E6F5E]',
          Icon: ShieldCheck,
        }
      : diag.status === 'watch'
        ? {
            bg: 'bg-[#F5EFE2]',
            border: 'border-[#DFD3BA]',
            text: 'text-[#8C6D32]',
            Icon: AlertTriangle,
          }
        : {
            bg: 'bg-[#F8EEEE]',
            border: 'border-[#E4C5C5]',
            text: 'text-[#9E4747]',
            Icon: ShieldAlert,
          };
  const DiagIcon = diagStyles.Icon;

  const handleCopyTsv = async () => {
    try {
      await navigator.clipboard.writeText(buildHybridPlanTSV(planSummary));
      showToast('Tableau TSV copié — prêt à coller dans Google Sheets.', 'ok');
    } catch {
      showToast('Impossible d’accéder au presse-papiers.', 'warn');
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCellNumber = (
    weekNumber: number,
    field: keyof WeekManualOverride,
    raw: string
  ) => {
    const num = parseFloat(raw.replace(',', '.'));
    if (Number.isNaN(num) || num < 0) return;
    onUpdateWeekOverride(weekNumber, { [field]: Math.min(300, num) });
  };

  return (
    <div className="space-y-5">
      {/* 1. BANDEAU DE 6 KPIs */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="clinical-card rounded-xl p-3.5 border-t-2 border-t-[#142644]">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#526075]">
            <span>Course Pic</span>
            <Footprints className="w-3.5 h-3.5 text-[#142644]" />
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-[#0E1C33] tabular-nums">
            {planSummary.peakRunKm}{' '}
            <span className="text-xs font-semibold text-[#526075]">km/sem</span>
          </div>
          <p className="text-[11px] text-[#526075] mt-0.5 tabular-nums">
            S1 : {planSummary.weeks[0]?.runKm ?? 0} km
          </p>
        </div>

        <div className="clinical-card rounded-xl p-3.5 border-t-2 border-t-[#B08D4B]">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#526075]">
            <span>Vélo Pic</span>
            <Bike className="w-3.5 h-3.5 text-[#B08D4B]" />
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-[#0E1C33] tabular-nums">
            {formatHoursHM(planSummary.peakBikeHours)}
            <span className="text-xs font-semibold text-[#526075]">/sem</span>
          </div>
          <p className="text-[11px] text-[#8C6D32] mt-0.5 tabular-nums">
            {params.maxWeeklyHours !== null && planSummary.cappedWeeksCount > 0
              ? `Plafond ${params.maxWeeklyHours}h · ~${planSummary.peakBikeEstKm} km`
              : `~${planSummary.peakBikeEstKm} km est. (auto ${params.bikeRatio}×)`}
          </p>
        </div>

        <div className="clinical-card rounded-xl p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#526075]">
            Total Éq. Pic
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-[#142644] tabular-nums">
            {planSummary.peakTotalEqKm}{' '}
            <span className="text-xs font-semibold text-[#526075]">km éq.</span>
          </div>
          <p className="text-[11px] text-[#526075] mt-0.5 tabular-nums">
            {formatHoursHM(planSummary.peakTotalHours)} / sem. au pic
          </p>
        </div>

        <div className="clinical-card rounded-xl p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#526075]">
            Part Course / Vélo
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-[#0E1C33] tabular-nums">
            {planSummary.avgRunSharePct}%{' '}
            <span className="text-sm font-semibold text-[#B08D4B]">
              / {planSummary.avgBikeSharePct}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#F5EFE2] overflow-hidden flex mt-2">
            <span
              className="h-full bg-[#142644]"
              style={{ width: `${planSummary.avgRunSharePct}%` }}
            />
            <span
              className="h-full bg-[#B08D4B]"
              style={{ width: `${planSummary.avgBikeSharePct}%` }}
            />
          </div>
        </div>

        <div className="clinical-card rounded-xl p-3.5">
          <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider text-[#526075]">
            <span>Sortie Longue Max</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                BJSM_BADGE[
                  planSummary.bjsmExceedWeeksCount > 0
                    ? 'exceeded'
                    : planSummary.bjsmWatchWeeksCount > 0
                      ? 'watch'
                      : 'ok'
                ].className
              }`}
            >
              BJSM{' '}
              {planSummary.bjsmExceedWeeksCount > 0
                ? `${planSummary.bjsmExceedWeeksCount} alerte(s)`
                : 'OK'}
            </span>
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-[#0E1C33] tabular-nums">
            {planSummary.maxLongRunKm}{' '}
            <span className="text-xs font-semibold text-[#526075]">km</span>
          </div>
          <p className="text-[11px] text-[#526075] mt-0.5 tabular-nums">
            {planSummary.longRunPctRangeLabel} vol. · S1 : {planSummary.s1LongRunKm} km
          </p>
        </div>

        <div className="rounded-xl p-3.5 bg-[#0E1C33] text-white border border-[#B08D4B]/40 shadow-sm">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#DFD3BA]">
            Allure Objectif
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-white tabular-nums">
            {formatPace(planSummary.targetPaceSecPerKm)}
          </div>
          <p className="text-[11px] text-[#C8D3E3] mt-0.5 tabular-nums">
            {Math.round(params.distanceKm * 10) / 10} km · {params.targetTimeStr}
          </p>
        </div>
      </section>

      {/* 2. DIAGNOSTIC MÉCANIQUE + MINI-COMPARATIF CONSERVATEUR / AMBITIEUX */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div
          className={`lg:col-span-6 rounded-xl p-4 border flex items-start gap-3 ${diagStyles.bg} ${diagStyles.border}`}
        >
          <DiagIcon className={`w-5 h-5 shrink-0 mt-0.5 ${diagStyles.text}`} />
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className={`text-xs sm:text-sm font-extrabold ${diagStyles.text}`}>
                Diagnostic mécanique : {diag.label}
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/80 border border-black/5 text-[#0E1C33] tabular-nums">
                Plancher : {diag.minRecommendedKm}–{diag.optimalRecommendedKm} km/sem
              </span>
            </div>
            <p className="text-xs text-[#334155] leading-relaxed">{diag.advice}</p>
          </div>
        </div>

        <div className="lg:col-span-6 clinical-card rounded-xl p-4">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0E1C33]">
              <TrendingUp className="w-4 h-4 text-[#B08D4B]" />
              Comparatif des profils de progression
            </span>
            <span className="text-[11px] text-[#526075]">Cliquez pour basculer</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {profileComparison.map((item) => {
              const active = params.progressionProfile === item.profile;
              return (
                <button
                  key={item.profile}
                  type="button"
                  onClick={() => onSelectProfile(item.profile)}
                  className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#EEF2F7] border-[#142644] shadow-2xs'
                      : 'bg-[#F7F8FA] border-[#E2E6EE] hover:border-[#B08D4B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#0E1C33]">{item.label}</span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                        active ? 'bg-[#142644] text-white' : 'bg-white text-[#526075] border border-[#E2E6EE]'
                      }`}
                    >
                      {item.rateLabel}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1.5 text-[11px] tabular-nums">
                    <div>
                      <span className="block text-[9px] uppercase text-[#526075]">Pic course</span>
                      <strong className="text-[#0E1C33]">{item.peakRunKm} km</strong>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase text-[#526075]">Total éq.</span>
                      <strong className="text-[#142644]">{item.peakTotalEqKm} km</strong>
                    </div>
                    <div>
                      <span className="block text-[9px] uppercase text-[#526075]">BJSM</span>
                      <strong
                        className={
                          item.bjsmExceedCount > 0 ? 'text-[#9E4747]' : 'text-[#2E6F5E]'
                        }
                      >
                        {item.bjsmExceedCount === 0 ? '0 alerte' : `${item.bjsmExceedCount} alerte(s)`}
                      </strong>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. DEUX GRAPHIQUES RESPONSIVES (RECHARTS) */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Graphique 1 : Charge hebdomadaire empilée */}
        <div className="clinical-card rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-extrabold text-[#0E1C33]">
                Charge hebdomadaire empilée (S1 → S{params.durationWeeks})
              </h3>
              <p className="text-[11px] text-[#526075]">
                Course à pied + Vélo (* = semaine de décharge 3:1)
              </p>
            </div>
            <div className="inline-flex items-center bg-[#F7F8FA] p-0.5 rounded-lg border border-[#E2E6EE]">
              <button
                type="button"
                onClick={() => onChangeLoadChartUnit('km_eq')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  loadUnit === 'km_eq'
                    ? 'bg-[#142644] text-white'
                    : 'text-[#526075] hover:text-[#142644]'
                }`}
              >
                km éq. course
              </button>
              <button
                type="button"
                onClick={() => onChangeLoadChartUnit('hours')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  loadUnit === 'hours'
                    ? 'bg-[#142644] text-white'
                    : 'text-[#526075] hover:text-[#142644]'
                }`}
              >
                Heures
              </button>
            </div>
          </div>

          <div className="w-full h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={loadChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EE" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#526075' }}
                  axisLine={{ stroke: '#CBD3E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#526075' }}
                  axisLine={false}
                  tickLine={false}
                  unit={loadUnit === 'km_eq' ? ' km' : ' h'}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E6EE',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [
                    `${value} ${loadUnit === 'km_eq' ? 'km' : 'h'}`,
                    name === 'runVal' ? 'Course à pied' : 'Vélo',
                  ]}
                  labelFormatter={(label) => `Semaine ${label}`}
                />
                <Legend
                  wrapperStyle={{ fontSize: '11px' }}
                  formatter={(v) =>
                    v === 'runVal'
                      ? loadUnit === 'km_eq'
                        ? 'Course (km)'
                        : 'Course (h)'
                      : loadUnit === 'km_eq'
                        ? 'Vélo (km éq. course)'
                        : 'Vélo (h)'
                  }
                />
                <Bar
                  dataKey="runVal"
                  stackId="load"
                  fill="#142644"
                  radius={[0, 0, 3, 3]}
                  maxBarSize={32}
                />
                <Bar
                  dataKey="bikeVal"
                  stackId="load"
                  fill="#B08D4B"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Graphique 2 : Sortie longue vs Plafond BJSM 2025 */}
        <div className="clinical-card rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-extrabold text-[#0E1C33]">
                Sortie Longue vs Plafond BJSM 2025 (+10 % / 30 j)
              </h3>
              <p className="text-[11px] text-[#526075]">
                Contrôle dynamique du pic de distance d’une sortie unique
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#F7F8FA] border border-[#E2E6EE] text-[#142644] tabular-nums">
              {planSummary.bjsmExceedWeeksCount === 0 ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#2E6F5E]" />
                  <span>Aucun dépassement</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-[#9E4747]" />
                  <span className="text-[#9E4747]">
                    {planSummary.bjsmExceedWeeksCount} sem. au-dessus du plafond
                  </span>
                </>
              )}
            </span>
          </div>

          <div className="w-full h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={bjsmChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EE" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#526075' }}
                  axisLine={{ stroke: '#CBD3E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#526075' }}
                  axisLine={false}
                  tickLine={false}
                  unit=" km"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E6EE',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [
                    `${value} km`,
                    name === 'longRunKm' ? 'Sortie longue' : 'Plafond BJSM (+10 %)',
                  ]}
                />
                <Legend
                  wrapperStyle={{ fontSize: '11px' }}
                  formatter={(v) =>
                    v === 'longRunKm' ? 'Sortie longue (km)' : 'Plafond BJSM 2025 (+10 %)'
                  }
                />
                <Bar
                  dataKey="longRunKm"
                  fill="#142644"
                  fillOpacity={0.85}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Line
                  type="monotone"
                  dataKey="bjsmCeilingKm"
                  stroke="#9E4747"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  dot={{ r: 3, fill: '#9E4747' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* 4. TABLEAU MACRO HEBDOMADAIRE ÉDITABLE (S1 -> SN) */}
      <section className="clinical-card rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 bg-[#F7F8FA] border-b border-[#E2E6EE] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0E1C33]">
              Tableau Macro Hebdomadaire Éditable (S1 → S{params.durationWeeks})
            </h3>
            <p className="text-xs text-[#526075]">
              Modifiez directement <strong>Course (km)</strong>, <strong>Sorties / sem.</strong>,{' '}
              <strong>Sortie Longue</strong>, <strong>Séance Qualité (~25 %)</strong> ou{' '}
              <strong>Vélo (h)</strong> : sorties faciles, totaux, KPIs et plafonds BJSM se
              recalculent en temps réel.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 no-print">
            {manualOverrideCount > 0 && (
              <button
                type="button"
                onClick={onClearManualOverrides}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F8EEEE] text-[#9E4747] border border-[#E4C5C5] hover:bg-[#F3DFDF] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Réinitialiser éditions ({manualOverrideCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                exportHybridPlanCSV(planSummary, params.planName);
                showToast('Export CSV (format FR) téléchargé.', 'ok');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#B08D4B] hover:bg-[#C19D59] text-[#0E1C33] cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyTsv()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#EEF2F7] text-[#142644] border border-[#D4DDE9] cursor-pointer"
            >
              <ClipboardCopy className="w-3.5 h-3.5" />
              <span>TSV Sheets</span>
            </button>

            <button
              type="button"
              onClick={() => {
                exportHybridPlanJSON(state);
                showToast('Plan hybride JSON téléchargé.', 'ok');
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#EEF2F7] text-[#142644] border border-[#D4DDE9] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#EEF2F7] text-[#142644] border border-[#D4DDE9] cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importer</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#142644] hover:bg-[#1E355B] text-white cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#DFD3BA]" />
              <span>Imprimer</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs tabular-nums min-w-[1240px]">
            <thead>
              <tr className="bg-[#EEF2F7] border-b border-[#DCE4F0] text-[10px] font-bold uppercase tracking-wider text-[#142644]">
                <th className="sticky left-0 z-10 bg-[#EEF2F7] px-3 py-2.5 border-r border-[#DCE4F0]">
                  Sem.
                </th>
                <th className="px-3 py-2.5">Phase Canova</th>
                <th className="px-2.5 py-2.5 text-center">Course (km)</th>
                <th className="px-2 py-2.5 text-center whitespace-nowrap">Sorties / sem.</th>
                <th className="px-2.5 py-2.5 text-center whitespace-nowrap">Sortie Longue (km)</th>
                <th
                  className="px-2.5 py-2.5 text-center whitespace-nowrap"
                  title="2e séance de qualité : Tempo, Seuil ou Fartlek (~25 % du volume hebdomadaire)"
                >
                  <div>Séance Qualité (km)</div>
                  <div className="text-[9px] font-semibold normal-case tracking-normal text-[#526075]">
                    Tempo · Seuil · Fartlek
                  </div>
                </th>
                <th className="px-3 py-2.5 text-left whitespace-nowrap">
                  <div>Sorties Faciles</div>
                  <div className="text-[9px] font-semibold normal-case tracking-normal text-[#526075]">
                    Total · Km / sortie
                  </div>
                </th>
                <th className="px-3 py-2.5 whitespace-nowrap">Plafond BJSM 30j</th>
                <th className="px-2.5 py-2.5 text-center whitespace-nowrap">Vélo (h)</th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">Éq. Course Vélo</th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">Total Éq.</th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">Temps Total</th>
                <th className="px-3 py-2.5 text-right whitespace-nowrap">Part Course</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7]">
              {planSummary.weeks.map((w) => {
                const phaseMeta = PHASE_META[w.phase];
                const bjsmBadge = BJSM_BADGE[w.bjsmStatus];
                const keySumExceedsTotal = w.longRunKm + w.qualityRunKm > w.runKm + 0.1;
                const easyExceedsLongRun =
                  w.easyRunSessions > 0 && w.longRunKm > 0 && w.easyPerSessionKm > w.longRunKm + 0.2;
                return (
                  <tr
                    key={w.weekNumber}
                    className={`transition-colors ${
                      w.isDeload ? 'bg-[#F7F8FA]/80' : 'bg-white hover:bg-[#FAFBFD]'
                    }`}
                  >
                    {/* Sticky Week Column */}
                    <td className="sticky left-0 z-10 bg-inherit px-3 py-2 font-extrabold text-[#0E1C33] border-r border-[#EEF2F7] whitespace-nowrap">
                      <span>S{w.weekNumber}</span>
                      {w.isDeload && (
                        <span
                          title="Semaine de décharge (-22 %)"
                          className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#E2E6EE] text-[#526075]"
                        >
                          Déch.
                        </span>
                      )}
                    </td>

                    {/* Phase Badge */}
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border ${phaseMeta.badgeBg} ${phaseMeta.badgeText} ${phaseMeta.badgeBorder}`}
                      >
                        {phaseMeta.label}
                      </span>
                    </td>

                    {/* Editable Run km */}
                    <td className="px-2 py-1.5 text-center">
                      <input
                        type="number"
                        step={0.5}
                        min={0}
                        max={250}
                        value={w.runKm}
                        aria-label={`Course km Semaine ${w.weekNumber}`}
                        onChange={(e) => handleCellNumber(w.weekNumber, 'runKm', e.target.value)}
                        className={`w-18 text-center px-1.5 py-1.5 rounded-lg text-base sm:text-xs font-bold tabular-nums border focus:outline-none focus:border-[#142644] ${
                          w.isManualRun
                            ? 'bg-[#EEF2F7] border-[#142644] text-[#142644]'
                            : 'bg-white border-[#E2E6EE] text-[#0E1C33]'
                        }`}
                      />
                    </td>

                    {/* Per-Week Customizable Running Sessions Count */}
                    <td className="px-2 py-1.5 text-center">
                      <select
                        id={`hp-week-${w.weekNumber}-sessions`}
                        value={w.runSessions}
                        aria-label={`Nombre de sorties course Semaine ${w.weekNumber}`}
                        onChange={(e) =>
                          onUpdateWeekOverride(w.weekNumber, {
                            runSessions: Math.max(1, Math.min(7, parseInt(e.target.value, 10) || 4)),
                          })
                        }
                        className={`px-2 py-1.5 rounded-lg text-base sm:text-xs font-bold tabular-nums border cursor-pointer focus:outline-none focus:border-[#142644] ${
                          w.isManualRunSessions
                            ? 'bg-[#EEF2F7] border-[#142644] text-[#142644]'
                            : 'bg-white border-[#E2E6EE] text-[#0E1C33]'
                        }`}
                      >
                        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                          <option key={n} value={n}>
                            {n}×
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Editable Long Run km + % of weekly running volume */}
                    <td className="px-2 py-1.5 text-center">
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="number"
                          step={0.5}
                          min={0}
                          max={120}
                          value={w.longRunKm}
                          aria-label={`Sortie longue km Semaine ${w.weekNumber}`}
                          onChange={(e) =>
                            handleCellNumber(w.weekNumber, 'longRunKm', e.target.value)
                          }
                          className={`w-16 text-center px-1.5 py-1.5 rounded-lg text-base sm:text-xs font-bold tabular-nums border focus:outline-none focus:border-[#142644] ${
                            w.bjsmStatus === 'exceeded'
                              ? 'bg-[#F8EEEE] border-[#9E4747] text-[#9E4747]'
                              : w.isManualLongRun
                                ? 'bg-[#EEF2F7] border-[#142644] text-[#142644]'
                                : 'bg-white border-[#E2E6EE] text-[#0E1C33]'
                          }`}
                        />
                        <span
                          title={`${w.longRunPctOfRun} % du volume course hebdomadaire`}
                          className="text-[10px] font-bold text-[#526075] bg-[#F7F8FA] border border-[#E2E6EE] px-1.5 py-0.5 rounded tabular-nums"
                        >
                          {w.longRunPctOfRun}%
                        </span>
                      </div>
                    </td>

                    {/* Editable Quality Session km (Tempo / Threshold / Fartlek, ~25%) */}
                    <td className="px-2 py-1.5 text-center">
                      <div className="inline-flex items-center gap-1">
                        <input
                          id={`hp-week-${w.weekNumber}-quality`}
                          type="number"
                          step={0.5}
                          min={0}
                          max={120}
                          value={w.qualityRunKm}
                          aria-label={`Séance qualité km Semaine ${w.weekNumber}`}
                          onChange={(e) =>
                            handleCellNumber(w.weekNumber, 'qualityRunKm', e.target.value)
                          }
                          className={`w-16 text-center px-1.5 py-1.5 rounded-lg text-base sm:text-xs font-bold tabular-nums border focus:outline-none focus:border-[#8C6D32] ${
                            w.isManualQualityRun
                              ? 'bg-[#F5EFE2] border-[#B08D4B] text-[#8C6D32]'
                              : 'bg-white border-[#E2E6EE] text-[#142644]'
                          }`}
                        />
                        <span
                          title={`2e séance de qualité (tempo / seuil / fartlek) : ${w.qualityRunPctOfRun} % du volume course hebdomadaire`}
                          className="text-[10px] font-bold text-[#8C6D32] bg-[#F5EFE2]/80 border border-[#DFD3BA] px-1.5 py-0.5 rounded tabular-nums"
                        >
                          {w.qualityRunPctOfRun}%
                        </span>
                      </div>
                    </td>

                    {/* Computed Easy Runs (Total km + split across remaining weekly sessions) */}
                    <td className="px-3 py-2 whitespace-nowrap">
                      {keySumExceedsTotal ? (
                        <span
                          title="Sortie longue + Séance qualité dépassent le total course hebdomadaire"
                          className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#F8EEEE] text-[#9E4747] border border-[#E4C5C5]"
                        >
                          SL + Q &gt; Total
                        </span>
                      ) : w.easyRunSessions > 0 ? (
                        <div className="flex flex-col leading-tight">
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-[#2E6F5E]">
                              {w.easyTotalKm} km
                            </span>
                            {easyExceedsLongRun && (
                              <span
                                title="Chaque sortie facile dépasse la sortie longue : envisagez +1 sortie course cette semaine"
                                className="px-1 py-px rounded text-[9px] font-bold bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]"
                              >
                                &gt; SL
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-semibold text-[#526075]">
                            {w.easyRunSessions} × {w.easyPerSessionKm} km
                          </span>
                        </div>
                      ) : w.easyTotalKm > 0.5 ? (
                        <div className="flex flex-col leading-tight">
                          <span className="text-[10px] font-bold text-[#8C6D32]">
                            0 sortie facile
                          </span>
                          <span
                            title="Augmentez le nombre de sorties ou ajustez SL / Qualité pour répartir ces kilomètres"
                            className="text-[10px] text-[#526075]"
                          >
                            {w.easyTotalKm} km rest.
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#8694A8]">0 sortie</span>
                      )}
                    </td>

                    {/* BJSM Ceiling & Status */}
                    <td className="px-3 py-2 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-[#526075]">
                          {w.bjsmCeilingKm} km
                        </span>
                        <span
                          title={`Max 30 j : ${w.rollingMax30dKm} km · Écart : ${w.bjsmDeltaPct > 0 ? '+' : ''}${w.bjsmDeltaPct}%`}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${bjsmBadge.className}`}
                        >
                          {bjsmBadge.label}
                        </span>
                      </div>
                    </td>

                    {/* Editable Bike hours */}
                    <td className="px-2 py-1.5 text-center">
                      <input
                        type="number"
                        step={0.25}
                        min={0}
                        max={30}
                        value={w.bikeHours}
                        aria-label={`Vélo heures Semaine ${w.weekNumber}`}
                        onChange={(e) =>
                          handleCellNumber(w.weekNumber, 'bikeHours', e.target.value)
                        }
                        className={`w-18 text-center px-1.5 py-1.5 rounded-lg text-base sm:text-xs font-bold tabular-nums border focus:outline-none focus:border-[#8C6D32] ${
                          w.isManualBike
                            ? 'bg-[#F5EFE2] border-[#B08D4B] text-[#8C6D32]'
                            : 'bg-white border-[#E2E6EE] text-[#8C6D32]'
                        }`}
                      />
                    </td>

                    {/* Computed Bike Eq Run km */}
                    <td className="px-3 py-2 text-right font-semibold text-[#8C6D32] whitespace-nowrap">
                      +{w.bikeEqRunKm} km
                    </td>

                    {/* Total Eq km */}
                    <td className="px-3 py-2 text-right font-extrabold text-[#0E1C33] whitespace-nowrap">
                      {w.totalEqKm} km
                    </td>

                    {/* Total Time */}
                    <td className="px-3 py-2 text-right font-semibold text-[#526075] whitespace-nowrap">
                      <span>{formatHoursHM(w.totalHours)}</span>
                      {w.isCappedByMaxHours && (
                        <span
                          title="Plafond horaire hebdomadaire appliqué"
                          className="ml-1 px-1 py-0.5 rounded text-[9px] font-bold bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]"
                        >
                          Max
                        </span>
                      )}
                    </td>

                    {/* Run Share % */}
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 justify-end">
                        <span className="font-bold text-[#142644]">{w.runSharePct}%</span>
                        <span className="w-10 h-1.5 rounded-full bg-[#F5EFE2] overflow-hidden inline-flex">
                          <span
                            className="h-full bg-[#142644]"
                            style={{ width: `${w.runSharePct}%` }}
                          />
                        </span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
