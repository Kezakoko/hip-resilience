import { triggerFileDownload } from '../../../utils/exportUtils';
import type { ComputedPlanSummary, HybridPlannerState } from '../types/hybridPlanner';
import { createInitialHybridPlannerState, DISTANCE_PRESETS } from './presets';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const needsQuotes = /[;"\n\r,]/.test(str);
  const escaped = str.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

const MACRO_HEADERS = [
  'Semaine',
  'Phase Canova',
  'Décharge',
  'Course (km)',
  'Sorties Course / sem.',
  'Sortie Longue (km)',
  'Part SL (% course)',
  'Séance Qualité (km)',
  'Part Qualité (% course)',
  'Sorties Faciles Total (km)',
  'Détail Sorties Faciles',
  'Plafond BJSM 30j (km)',
  'Statut BJSM',
  'Vélo (h)',
  'Éq. Course Vélo (km)',
  'Total Éq. Course (km)',
  'Total Temps (h)',
  'Part Course (%)',
  'Part Vélo (%)',
];

function buildMacroRows(summary: ComputedPlanSummary): string[][] {
  return [
    MACRO_HEADERS,
    ...summary.weeks.map((w) => [
      `S${w.weekNumber}`,
      w.phaseLabel,
      w.isDeload ? 'Décharge (-22%)' : 'Charge',
      String(w.runKm).replace('.', ','),
      String(w.runSessions),
      String(w.longRunKm).replace('.', ','),
      `${w.longRunPctOfRun}%`,
      String(w.qualityRunKm).replace('.', ','),
      `${w.qualityRunPctOfRun}%`,
      String(w.easyTotalKm).replace('.', ','),
      w.easyRunSessions > 0
        ? `${w.easyRunSessions} × ${String(w.easyPerSessionKm).replace('.', ',')} km`
        : '0 sortie facile',
      String(w.bjsmCeilingKm).replace('.', ','),
      w.bjsmStatus === 'ok'
        ? 'OK'
        : w.bjsmStatus === 'watch'
          ? 'Vigilance'
          : 'Dépassement',
      String(w.bikeHours).replace('.', ','),
      String(w.bikeEqRunKm).replace('.', ','),
      String(w.totalEqKm).replace('.', ','),
      String(w.totalHours).replace('.', ','),
      `${w.runSharePct}%`,
      `${w.bikeSharePct}%`,
    ]),
  ];
}

export function exportHybridPlanCSV(summary: ComputedPlanSummary, planName: string): void {
  const rows = buildMacroRows(summary);
  const csvContent =
    '\uFEFF' + rows.map((r) => r.map((c) => escapeCsvCell(c)).join(';')).join('\r\n');
  const slug =
    (planName || 'plan-hybride')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'plan-hybride';
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerFileDownload(csvContent, `${slug}-${dateStamp}.csv`, 'text/csv;charset=utf-8');
}

export function buildHybridPlanTSV(summary: ComputedPlanSummary): string {
  const rows = buildMacroRows(summary);
  return rows.map((r) => r.join('\t')).join('\n');
}

export function exportHybridPlanJSON(state: HybridPlannerState): void {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const slug =
    (state.params.planName || 'plan-hybride')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'plan-hybride';
  triggerFileDownload(
    JSON.stringify(state, null, 2),
    `${slug}-${dateStamp}.json`,
    'application/json;charset=utf-8'
  );
}

export function parseHybridPlanJSON(
  raw: string
): { ok: true; state: HybridPlannerState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<HybridPlannerState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.params) {
      return {
        ok: false,
        error: 'Fichier JSON invalide : paramètres de plan hybride introuvables.',
      };
    }
    const base = createInitialHybridPlannerState();
    const mergedParams = { ...base.params, ...parsed.params };
    const presetCfg = DISTANCE_PRESETS[mergedParams.distancePreset] ?? DISTANCE_PRESETS.half;
    const merged: HybridPlannerState = {
      version: 2,
      params: {
        planName: mergedParams.planName,
        distancePreset: presetCfg.id,
        distanceKm: mergedParams.distanceKm,
        targetTimeStr: mergedParams.targetTimeStr,
        durationWeeks: mergedParams.durationWeeks,
        taperWeeks:
          typeof mergedParams.taperWeeks === 'number' && mergedParams.taperWeeks >= 1
            ? Math.min(4, Math.round(mergedParams.taperWeeks))
            : presetCfg.defaultTaperWeeks,
        runStartKm: mergedParams.runStartKm,
        defaultRunSessions:
          typeof mergedParams.defaultRunSessions === 'number' &&
          mergedParams.defaultRunSessions >= 1 &&
          mergedParams.defaultRunSessions <= 7
            ? Math.round(mergedParams.defaultRunSessions)
            : null,
        maxWeeklyHours:
          typeof mergedParams.maxWeeklyHours === 'number' && mergedParams.maxWeeklyHours > 0
            ? mergedParams.maxWeeklyHours
            : null,
        progressionProfile: mergedParams.progressionProfile,
        bikeRatio: mergedParams.bikeRatio,
        efPaceStr: mergedParams.efPaceStr,
        hrMaxBpm: mergedParams.hrMaxBpm,
        hrVt1RunBpm: mergedParams.hrVt1RunBpm,
        hrVt2RunBpm: mergedParams.hrVt2RunBpm,
        bikeHrOffsetBpm: mergedParams.bikeHrOffsetBpm,
        bikeFtpWatts: mergedParams.bikeFtpWatts,
        bikeVt1Watts: mergedParams.bikeVt1Watts,
        weightKg: mergedParams.weightKg ?? null,
      },
      manualOverrides:
        parsed.manualOverrides && typeof parsed.manualOverrides === 'object'
          ? parsed.manualOverrides
          : {},
      uiPreferences: { ...base.uiPreferences, ...(parsed.uiPreferences ?? {}) },
    };
    return { ok: true, state: merged };
  } catch {
    return { ok: false, error: 'Impossible de lire ce fichier JSON.' };
  }
}
