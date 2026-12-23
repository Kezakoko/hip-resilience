import type {
  BikeZoneRow,
  BjsmStatus,
  CanovaPaceRow,
  CanovaPhaseId,
  ComputedPlanSummary,
  ComputedWeekRow,
  HybridPlannerParams,
  MechanicalFloorDiagnosis,
  PhaseTidRow,
  ProfileSummaryComparison,
  ProgressionProfile,
  RunZoneRow,
  WeekManualOverride,
  ZoneModelMode,
} from '../types/hybridPlanner';
import { DISTANCE_PRESETS, type LongRunPctProfile } from './presets';

export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

/** Round hours to nearest 15 minutes (0.25 h) for clean practical bike targets */
export function roundQuarter(val: number): number {
  return Math.round(val * 4) / 4;
}

/** Floor hours to 15-minute increments so capped total never exceeds maxWeeklyHours */
function floorQuarter(val: number): number {
  return Math.max(0, Math.floor(val * 4 + 1e-6) / 4);
}

/** Parse "hh:mm:ss" or "mm:ss" into total seconds */
export function parseTimeToSeconds(str: string, fallbackSec = 3600): number {
  const clean = (str || '').trim();
  if (!clean) return fallbackSec;
  const parts = clean.split(':').map((p) => parseInt(p.trim(), 10));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return fallbackSec;
  if (parts.length === 3) {
    const total = parts[0] * 3600 + parts[1] * 60 + parts[2];
    return total > 0 ? total : fallbackSec;
  }
  if (parts.length === 2) {
    const total = parts[0] * 60 + parts[1];
    return total > 0 ? total : fallbackSec;
  }
  if (parts.length === 1 && parts[0] > 0) {
    return parts[0] * 60;
  }
  return fallbackSec;
}

/** Parse "m:ss" pace string into seconds per km */
export function parsePaceToSeconds(str: string, fallbackSec = 330): number {
  const clean = (str || '').trim().replace('/km', '').trim();
  if (!clean) return fallbackSec;
  const parts = clean.split(':').map((p) => parseInt(p.trim(), 10));
  if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
    const total = parts[0] * 60 + parts[1];
    return total >= 120 && total <= 900 ? total : fallbackSec;
  }
  const asFloat = parseFloat(clean.replace(',', '.'));
  if (!Number.isNaN(asFloat) && asFloat >= 2 && asFloat <= 15) {
    return Math.round(asFloat * 60);
  }
  return fallbackSec;
}

/** Format seconds per km into "m:ss/km" */
export function formatPace(secPerKm: number, withUnit = true): string {
  const safe = Math.max(120, Math.min(1200, Math.round(secPerKm)));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  const base = `${m}:${String(s).padStart(2, '0')}`;
  return withUnit ? `${base}/km` : base;
}

/** Format seconds into "hh:mm:ss" or "mm:ss" */
export function formatClockDuration(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Format decimal hours (e.g. 4.5 -> "4h30") */
export function formatHoursHM(hours: number): string {
  const totalMin = Math.max(0, Math.round(hours * 60));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
}

export const PHASE_META: Record<
  CanovaPhaseId,
  { label: string; shortLabel: string; badgeBg: string; badgeText: string; badgeBorder: string }
> = {
  fundamental: {
    label: 'Fondamentale',
    shortLabel: 'Fond.',
    badgeBg: 'bg-[#EEF2F7]',
    badgeText: 'text-[#142644]',
    badgeBorder: 'border-[#D4DDE9]',
  },
  special: {
    label: 'Spéciale',
    shortLabel: 'Spéc.',
    badgeBg: 'bg-[#F5EFE2]',
    badgeText: 'text-[#8C6D32]',
    badgeBorder: 'border-[#DFD3BA]',
  },
  specific: {
    label: 'Spécifique',
    shortLabel: 'Spé.',
    badgeBg: 'bg-[#142644]',
    badgeText: 'text-white',
    badgeBorder: 'border-[#142644]',
  },
  taper: {
    label: 'Affûtage',
    shortLabel: 'Affût.',
    badgeBg: 'bg-[#EDF5F2]',
    badgeText: 'text-[#2E6F5E]',
    badgeBorder: 'border-[#C5DFD7]',
  },
};

export function getPhaseSchedule(
  durationWeeks: number,
  requestedTaperWeeks: number
): { phases: CanovaPhaseId[]; taperWeeks: number; buildWeeks: number } {
  const n = Math.max(6, Math.min(28, Math.round(durationWeeks)));
  const maxAllowedTaper = Math.min(4, Math.max(1, n - 3));
  const taperWeeks = Math.max(1, Math.min(maxAllowedTaper, Math.round(requestedTaperWeeks || 2)));
  const buildWeeks = Math.max(3, n - taperWeeks);

  const fundWeeks = Math.max(1, Math.round(buildWeeks * 0.32));
  const specialWeeks = Math.max(1, Math.round(buildWeeks * 0.34));
  const specificWeeks = Math.max(1, buildWeeks - fundWeeks - specialWeeks);

  const phases: CanovaPhaseId[] = [];
  for (let i = 0; i < fundWeeks; i++) phases.push('fundamental');
  for (let i = 0; i < specialWeeks; i++) phases.push('special');
  for (let i = 0; i < specificWeeks; i++) phases.push('specific');
  while (phases.length < buildWeeks) phases.push('specific');
  while (phases.length > buildWeeks) phases.pop();
  for (let i = 0; i < taperWeeks; i++) phases.push('taper');

  return { phases, taperWeeks, buildWeeks };
}

export function getMechanicalFloorBounds(
  distancePreset: HybridPlannerParams['distancePreset'],
  distanceKm: number
): { min: number; optimal: number } {
  if (distancePreset === 'ultra') {
    if (distanceKm >= 80) return { min: 65, optimal: 80 };
    if (distanceKm >= 50) return { min: 55, optimal: 70 };
    if (distanceKm >= 35) return { min: 50, optimal: 65 };
    return { min: 40, optimal: 50 };
  }
  const preset = DISTANCE_PRESETS[distancePreset];
  return { min: preset.floorMinKm, optimal: preset.floorOptimalKm };
}

function getTargetTotalAerobicEqKm(
  distancePreset: HybridPlannerParams['distancePreset'],
  distanceKm: number,
  profile: ProgressionProfile
): number {
  if (distancePreset === 'ultra') {
    const isAmb = profile === 'ambitious';
    if (distanceKm >= 80) return isAmb ? 156 : 134;
    if (distanceKm >= 50) return isAmb ? 140 : 120;
    if (distanceKm >= 35) return isAmb ? 122 : 104;
    return isAmb ? 100 : 86;
  }
  const preset = DISTANCE_PRESETS[distancePreset];
  return profile === 'ambitious'
    ? preset.targetTotalEqKmAmbitious
    : preset.targetTotalEqKmConservative;
}

function getLongRunPctProfile(
  distancePreset: HybridPlannerParams['distancePreset'],
  distanceKm: number
): LongRunPctProfile {
  const base = DISTANCE_PRESETS[distancePreset].longRunPct;
  if (distancePreset === 'ultra') {
    return {
      ...base,
      maxCapKm: Math.min(45, Math.max(28, Math.round(distanceKm * 0.6))),
    };
  }
  return base;
}

function getTaperMultipliers(taperWeeks: number): {
  run: number[];
  bike: number[];
  lrFactor: number[];
} {
  // Exponential volume decay (Bosquet et al. 2007) with sharper cycling taper (Canova hybrid)
  if (taperWeeks <= 1) {
    return {
      run: [0.55],
      bike: [0.25],
      lrFactor: [0.85],
    };
  }
  if (taperWeeks === 2) {
    return {
      run: [0.75, 0.48],
      bike: [0.5, 0.22],
      lrFactor: [1.0, 0.85],
    };
  }
  if (taperWeeks === 3) {
    return {
      run: [0.82, 0.64, 0.42],
      bike: [0.65, 0.4, 0.2],
      lrFactor: [1.0, 0.95, 0.85],
    };
  }
  return {
    run: [0.88, 0.74, 0.58, 0.4],
    bike: [0.75, 0.55, 0.35, 0.18],
    lrFactor: [1.0, 1.0, 0.92, 0.85],
  };
}

export function diagnoseMechanicalFloor(
  peakRunKm: number,
  distancePreset: HybridPlannerParams['distancePreset'],
  distanceKm: number
): MechanicalFloorDiagnosis {
  const { min, optimal } = getMechanicalFloorBounds(distancePreset, distanceKm);
  if (peakRunKm >= optimal) {
    return {
      status: 'ok',
      minRecommendedKm: min,
      optimalRecommendedKm: optimal,
      peakRunKm,
      label: 'Plancher mécanique validé',
      advice: `Votre pic course (${round1(peakRunKm)} km/sem) couvre le plancher optimal (${min}–${optimal} km/sem) pour préserver la raideur tendineuse (spring-mass) et l'économie de course, tandis que le vélo amplifie le moteur central sans impact.`,
    };
  }
  if (peakRunKm >= min) {
    return {
      status: 'watch',
      minRecommendedKm: min,
      optimalRecommendedKm: optimal,
      peakRunKm,
      label: 'Zone plancher acceptable (vigilance)',
      advice: `Votre pic course (${round1(peakRunKm)} km/sem) atteint le seuil minimal (${min} km/sem) mais reste sous la cible optimale (${optimal} km/sem). Veillez à maintenir des rappels d'allure spécifique réguliers pour l'économie de course.`,
    };
  }
  return {
    status: 'alert',
    minRecommendedKm: min,
    optimalRecommendedKm: optimal,
    peakRunKm,
    label: 'Sous le plancher mécanique recommandé',
    advice: `Votre pic course (${round1(peakRunKm)} km/sem) est inférieur au plancher conseillé (${min}–${optimal} km/sem) pour cette distance. Le vélo entretient le cœur/VO2max mais ne remplace pas la tolérance musculo-tendineuse aux impacts répétés.`,
  };
}

export function evaluateBjsmStatus(
  longRunKm: number,
  rollingMax30dKm: number
): { ceilingKm: number; deltaPct: number; status: BjsmStatus } {
  const safeRef = Math.max(0.1, rollingMax30dKm);
  const ceilingKm = round1(safeRef * 1.1);
  const deltaPct = round1(((longRunKm - safeRef) / safeRef) * 100);

  if (longRunKm > ceilingKm + 0.05) {
    return { ceilingKm, deltaPct, status: 'exceeded' };
  }
  if (deltaPct > 7) {
    return { ceilingKm, deltaPct, status: 'watch' };
  }
  return { ceilingKm, deltaPct, status: 'ok' };
}

/**
 * Pure core computation:
 * - Derives peak running mileage automatically from S1 using safe +6% (conservative) or +9% (ambitious)
 *   per load week with 3:1 deload cycles and a hybrid mechanical ceiling (Canova / Spring-Mass).
 * - Derives weekly long runs automatically as a distance- and phase-specific scientific % of weekly running km
 *   strictly guarded by the rolling 30-day BJSM 2025 (+10%) ceiling.
 * - Derives weekly cycling hours automatically via Menges et al. (2026) / 2.0x to reach the scientific aerobic
 *   volume target per distance while honoring an optional maxWeeklyHours schedule ceiling.
 * - Applies configurable taper duration (1 to 4 weeks, Bosquet et al. 2007 exponential decay).
 */
export function computeHybridPlan(
  params: HybridPlannerParams,
  manualOverrides: Record<number, WeekManualOverride> = {},
  profileOverride?: ProgressionProfile
): ComputedPlanSummary {
  const profile = profileOverride ?? params.progressionProfile;
  const durationWeeks = Math.max(6, Math.min(28, Math.round(params.durationWeeks || 12)));
  const distanceKm = Math.max(1, params.distanceKm || 10);
  const targetTimeSec = parseTimeToSeconds(params.targetTimeStr, 3600);
  const targetPaceSecPerKm = targetTimeSec / distanceKm;
  const efPaceSecPerKm = parsePaceToSeconds(params.efPaceStr, 330);
  const bikeRatio = params.bikeRatio === 2.0 ? 2.0 : 1.76;

  const runStart = Math.max(5, params.runStartKm || 25);
  const maxWeeklyHours =
    params.maxWeeklyHours !== null && params.maxWeeklyHours !== undefined && params.maxWeeklyHours > 0
      ? Math.max(2, Math.min(35, params.maxWeeklyHours))
      : null;

  const defaultTaper = DISTANCE_PRESETS[params.distancePreset].defaultTaperWeeks;
  const { phases, taperWeeks, buildWeeks } = getPhaseSchedule(
    durationWeeks,
    params.taperWeeks ?? defaultTaper
  );

  // Identify 3:1 deload weeks (every 4th build week, never the peak week right before taper)
  const deloadFlags: boolean[] = phases.map((phase, idx) => {
    const wNum = idx + 1;
    if (phase === 'taper') return false;
    if (wNum >= buildWeeks) return false;
    return wNum % 4 === 0;
  });

  const loadIndices: number[] = [];
  let loadCounter = 0;
  for (let i = 0; i < buildWeeks; i++) {
    if (!deloadFlags[i]) {
      loadIndices.push(loadCounter);
      loadCounter += 1;
    } else {
      loadIndices.push(Math.max(0, loadCounter - 1));
    }
  }
  const totalLoadWeeks = Math.max(1, loadCounter);

  // 1. SCIENTIFIC AUTO RUNNING PEAK
  const growthCapRate = profile === 'conservative' ? 1.06 : 1.09;
  const { optimal: optimalFloorKm } = getMechanicalFloorBounds(params.distancePreset, distanceKm);
  const maxSafeProgressionPeak = runStart * Math.pow(growthCapRate, Math.max(0, totalLoadWeeks - 1));
  const hybridRunCeilingKm = Math.max(
    optimalFloorKm * (profile === 'ambitious' ? 1.3 : 1.15),
    runStart * (profile === 'ambitious' ? 1.45 : 1.3)
  );
  let autoRunPeakKm = round1(Math.max(runStart, Math.min(maxSafeProgressionPeak, hybridRunCeilingKm)));
  if (maxWeeklyHours !== null) {
    // Keep auto running peak within maxWeeklyHours (never forcing S1 below user's chosen runStart)
    const maxRunKmForBudget = round1((maxWeeklyHours * 3600) / efPaceSecPerKm);
    autoRunPeakKm = round1(Math.max(runStart, Math.min(autoRunPeakKm, maxRunKmForBudget)));
  }

  // Precompute smooth weekly auto run curve respecting <= growthCapRate between consecutive load weeks
  const autoRunByWeek: number[] = new Array<number>(durationWeeks).fill(runStart);
  let prevLoadRun = runStart;
  let achievedBuildPeakRun = runStart;
  const taperMults = getTaperMultipliers(taperWeeks);

  for (let idx = 0; idx < durationWeeks; idx++) {
    const phase = phases[idx];
    const isDeload = deloadFlags[idx];
    if (phase !== 'taper') {
      const lIdx = loadIndices[idx];
      const progress = totalLoadWeeks <= 1 ? 1 : lIdx / (totalLoadWeeks - 1);
      if (isDeload) {
        autoRunByWeek[idx] = round1(prevLoadRun * 0.78);
      } else {
        let loadRun: number;
        if (lIdx === 0) {
          loadRun = runStart;
        } else {
          // Slightly front-loaded Canova progression, strictly capped by +6% / +9% over previous load week
          const shapedTarget =
            runStart + (autoRunPeakKm - runStart) * Math.pow(progress, profile === 'conservative' ? 1.0 : 0.92);
          loadRun = Math.min(autoRunPeakKm, shapedTarget, prevLoadRun * growthCapRate);
          loadRun = Math.max(prevLoadRun, loadRun);
        }
        autoRunByWeek[idx] = round1(loadRun);
        prevLoadRun = loadRun;
        achievedBuildPeakRun = Math.max(achievedBuildPeakRun, autoRunByWeek[idx]);
      }
    } else {
      const taperStep = idx - buildWeeks;
      const rMult = taperMults.run[taperStep] ?? 0.45;
      autoRunByWeek[idx] = round1(achievedBuildPeakRun * rMult);
    }
  }
  autoRunPeakKm = round1(achievedBuildPeakRun);

  // 2. SCIENTIFIC AUTO CYCLING TARGETS (Menges et al. 2026 / 2.0x)
  const targetPeakTotalEqKm = getTargetTotalAerobicEqKm(params.distancePreset, distanceKm, profile);
  const rawAerobicGapEqKm = Math.max(0, targetPeakTotalEqKm - autoRunPeakKm);
  // In a hybrid run x bike plan, keep a realistic complementary cycling share (~22% to ~55% of total aerobic load)
  const minHybridBikeEqKm = autoRunPeakKm * (profile === 'ambitious' ? 0.35 : 0.28);
  const maxHybridBikeEqKm = Math.max(autoRunPeakKm * 1.25, targetPeakTotalEqKm * 0.55);
  const targetPeakBikeEqKm = Math.min(
    maxHybridBikeEqKm,
    Math.max(rawAerobicGapEqKm, minHybridBikeEqKm)
  );
  const uncappedPeakBikeHours = roundQuarter(
    Math.min(16, Math.max(1.5, ((targetPeakBikeEqKm * efPaceSecPerKm) / 3600) * bikeRatio))
  );
  const uncappedStartBikeHours = roundQuarter(Math.max(1, uncappedPeakBikeHours * 0.58));

  // 3. LONG RUN SCIENTIFIC % PROFILE
  const lrPctProfile = getLongRunPctProfile(params.distancePreset, distanceKm);
  const longRunPctRangeLabel = `${Math.round(lrPctProfile.fundamental * 100)}–${Math.round(lrPctProfile.specific * 100)} %`;

  const rows: ComputedWeekRow[] = [];
  let achievedBuildPeakBike = 0;
  let s1BaselineLrKm = round1(Math.min(lrPctProfile.maxCapKm, runStart * lrPctProfile.fundamental));
  let autoBikeStartHours = uncappedStartBikeHours;
  let autoBikePeakHours = 0;
  let cappedWeeksCount = 0;

  for (let idx = 0; idx < durationWeeks; idx++) {
    const weekNumber = idx + 1;
    const phase = phases[idx];
    const isDeload = deloadFlags[idx];
    const ov = manualOverrides[weekNumber];

    // Effective running km (auto or manual override)
    const autoRunKm = autoRunByWeek[idx];
    const isManualRun = ov?.runKm !== undefined;
    const runKm = round1(Math.max(0, isManualRun ? (ov?.runKm ?? autoRunKm) : autoRunKm));
    const runHours = round2((runKm * efPaceSecPerKm) / 3600);

    // Rolling 30-day max long run from up to 4 preceding weeks (S1 uses S1 baseline long run)
    if (idx === 0) {
      s1BaselineLrKm = round1(Math.min(lrPctProfile.maxCapKm, Math.max(2, runKm * lrPctProfile.fundamental)));
    }
    const prevWindow: number[] = [];
    if (idx < 4) prevWindow.push(s1BaselineLrKm);
    for (let p = Math.max(0, idx - 4); p < idx; p++) {
      prevWindow.push(rows[p].longRunKm);
    }
    const rollingMax30dKm = round1(Math.max(...prevWindow, s1BaselineLrKm));

    // Automatic Long Run (% of weekly run volume, smoothly scaled across build + BJSM 2025 guarded)
    let autoLongRunKm: number;
    if (phase !== 'taper') {
      const lIdx = loadIndices[idx];
      const progress = totalLoadWeeks <= 1 ? 1 : lIdx / (totalLoadWeeks - 1);
      const targetPct =
        lrPctProfile.fundamental + (lrPctProfile.specific - lrPctProfile.fundamental) * progress;
      const pctBasedLr = Math.min(lrPctProfile.maxCapKm, runKm * targetPct);

      if (idx === 0) {
        autoLongRunKm = round1(pctBasedLr);
      } else if (isDeload) {
        autoLongRunKm = round1(Math.min(pctBasedLr, rollingMax30dKm * 0.85));
      } else {
        // Auto plan strictly respects BJSM +10% (conservative stays <= +8% green, ambitious <= +9.5%)
        const bjsmGuardMult = profile === 'conservative' ? 1.08 : 1.095;
        autoLongRunKm = round1(Math.min(pctBasedLr, rollingMax30dKm * bjsmGuardMult));
      }
    } else {
      const taperStep = idx - buildWeeks;
      const lrFactor = taperMults.lrFactor[taperStep] ?? 0.85;
      autoLongRunKm = round1(Math.min(lrPctProfile.maxCapKm, runKm * lrPctProfile.taper * lrFactor));
    }

    // Sanity clamp so auto long run never exceeds 50% of the week's running volume
    autoLongRunKm = round1(Math.min(autoLongRunKm, runKm * 0.5));

    // Automatic Cycling Hours (Canova funnel modulation + 3:1 deload + taper + optional maxWeeklyHours ceiling)
    let rawAutoBikeHours: number;
    if (phase !== 'taper') {
      const lIdx = loadIndices[idx];
      const progress = totalLoadWeeks <= 1 ? 1 : lIdx / (totalLoadWeeks - 1);
      // Strong bike lever in Fundamental/Special; slight 5% consolidation in final Specific weeks to prioritize key runs
      const baseBikeCurve =
        uncappedStartBikeHours +
        (uncappedPeakBikeHours - uncappedStartBikeHours) * Math.pow(progress, 0.8);
      const phaseMod = phase === 'specific' && progress > 0.82 ? 0.94 : 1.0;
      const buildBike = baseBikeCurve * phaseMod;
      rawAutoBikeHours = isDeload ? roundQuarter(buildBike * 0.75) : roundQuarter(buildBike);
    } else {
      const taperStep = idx - buildWeeks;
      const bMult = taperMults.bike[taperStep] ?? 0.2;
      const refPeakBike = achievedBuildPeakBike > 0 ? achievedBuildPeakBike : uncappedPeakBikeHours;
      rawAutoBikeHours = roundQuarter(refPeakBike * bMult);
    }

    // Apply optional maxWeeklyHours ceiling to auto bike hours
    let autoBikeHours = rawAutoBikeHours;
    let isCappedByMaxHours = false;
    if (maxWeeklyHours !== null) {
      const availableForBike = Math.max(0, maxWeeklyHours - runHours);
      if (autoBikeHours > availableForBike + 0.01) {
        autoBikeHours = floorQuarter(availableForBike);
        isCappedByMaxHours = true;
      }
    }

    if (idx === 0) {
      autoBikeStartHours = autoBikeHours;
    }
    if (phase !== 'taper' && !isDeload) {
      achievedBuildPeakBike = Math.max(achievedBuildPeakBike, autoBikeHours);
      autoBikePeakHours = Math.max(autoBikePeakHours, autoBikeHours);
    }

    const isManualRunSessions = ov?.runSessions !== undefined;
    const isManualLongRun = ov?.longRunKm !== undefined;
    const isManualQualityRun = ov?.qualityRunKm !== undefined;
    const isManualBike = ov?.bikeHours !== undefined;

    // Weekly running session frequency: per-week override -> plan default -> smart scientific default by mileage
    const smartDefaultRunSessions = runKm >= 75 ? 6 : runKm >= 55 ? 5 : 4;
    const planDefaultSessions =
      params.defaultRunSessions !== null &&
      params.defaultRunSessions !== undefined &&
      params.defaultRunSessions >= 1
        ? Math.min(7, Math.round(params.defaultRunSessions))
        : smartDefaultRunSessions;
    const runSessions = Math.max(
      1,
      Math.min(7, Math.round(isManualRunSessions ? (ov?.runSessions ?? planDefaultSessions) : planDefaultSessions))
    );

    const longRunKm = round1(
      Math.max(0, isManualLongRun ? (ov?.longRunKm ?? autoLongRunKm) : autoLongRunKm)
    );

    // Second weekly quality session (Tempo / Threshold / Fartlek): ~25% of weekly running km (0 if only 1 run/wk)
    const autoQualityRunKm =
      runSessions >= 2
        ? round1(Math.min(runKm * 0.25, Math.max(0, runKm - longRunKm)))
        : 0;
    const qualityRunKm = round1(
      Math.max(0, isManualQualityRun ? (ov?.qualityRunKm ?? autoQualityRunKm) : autoQualityRunKm)
    );
    const qualityRunPctOfRun = runKm > 0 ? Math.round((qualityRunKm / runKm) * 100) : 0;

    // Remaining easy running mileage distributed across easy sessions (total sessions minus Long Run & Quality)
    const easyRunSessions = runSessions >= 2 ? runSessions - 2 : 0;
    const easyTotalKm = round1(Math.max(0, runKm - longRunKm - qualityRunKm));
    const easyPerSessionKm = easyRunSessions > 0 ? round1(easyTotalKm / easyRunSessions) : 0;

    const bikeHours = round2(
      Math.max(0, isManualBike ? (ov?.bikeHours ?? autoBikeHours) : autoBikeHours)
    );

    if (isCappedByMaxHours && !isManualBike) {
      cappedWeeksCount += 1;
    }

    const { ceilingKm, deltaPct, status } = evaluateBjsmStatus(longRunKm, rollingMax30dKm);
    const longRunPctOfRun = runKm > 0 ? Math.round((longRunKm / runKm) * 100) : 0;

    const bikeEqRunHours = round2(bikeHours / bikeRatio);
    const bikeEqRunKm = round1((bikeEqRunHours * 3600) / efPaceSecPerKm);
    const totalEqKm = round1(runKm + bikeEqRunKm);
    const totalHours = round2(runHours + bikeHours);
    const runSharePct = totalEqKm > 0 ? Math.round((runKm / totalEqKm) * 100) : 0;
    const bikeSharePct = totalEqKm > 0 ? 100 - runSharePct : 0;

    rows.push({
      weekNumber,
      phase,
      phaseLabel: PHASE_META[phase].label,
      phaseShortLabel: PHASE_META[phase].shortLabel,
      isDeload,
      isManualRun,
      isManualRunSessions,
      isManualLongRun,
      isManualQualityRun,
      isManualBike,
      isCappedByMaxHours: isCappedByMaxHours && !isManualBike,
      runKm,
      runSessions,
      longRunKm,
      longRunPctOfRun,
      qualityRunKm,
      qualityRunPctOfRun,
      easyRunSessions,
      easyTotalKm,
      easyPerSessionKm,
      rollingMax30dKm,
      bjsmCeilingKm: ceilingKm,
      bjsmDeltaPct: deltaPct,
      bjsmStatus: status,
      bikeHours,
      bikeEqRunKm,
      bikeEqRunHours,
      runHours,
      totalEqKm,
      totalHours,
      runSharePct,
      bikeSharePct,
    });
  }

  const peakRunKm = rows.reduce((m, w) => Math.max(m, w.runKm), 0);
  const peakBikeHours = rows.reduce((m, w) => Math.max(m, w.bikeHours), 0);
  const peakTotalEqKm = rows.reduce((m, w) => Math.max(m, w.totalEqKm), 0);
  const peakTotalHours = rows.reduce((m, w) => Math.max(m, w.totalHours), 0);

  const sumRunKm = rows.reduce((s, w) => s + w.runKm, 0);
  const sumTotalEqKm = rows.reduce((s, w) => s + w.totalEqKm, 0);
  const avgRunSharePct = sumTotalEqKm > 0 ? Math.round((sumRunKm / sumTotalEqKm) * 100) : 0;
  const avgBikeSharePct = sumTotalEqKm > 0 ? 100 - avgRunSharePct : 0;

  let maxLrWeek = rows[0];
  for (const w of rows) {
    if (w.longRunKm >= maxLrWeek.longRunKm) maxLrWeek = w;
  }

  const bjsmExceedWeeksCount = rows.filter((w) => w.bjsmStatus === 'exceeded').length;
  const bjsmWatchWeeksCount = rows.filter((w) => w.bjsmStatus === 'watch').length;

  const mechanicalDiagnosis = diagnoseMechanicalFloor(
    peakRunKm,
    params.distancePreset,
    distanceKm
  );

  return {
    weeks: rows,
    effectiveTaperWeeks: taperWeeks,
    targetPaceSecPerKm,
    efPaceSecPerKm,
    autoRunPeakKm,
    autoBikeStartHours,
    autoBikePeakHours: Math.max(autoBikePeakHours, autoBikeStartHours),
    s1LongRunKm: rows[0]?.longRunKm ?? s1BaselineLrKm,
    longRunPctRangeLabel,
    cappedWeeksCount,
    peakRunKm: round1(peakRunKm),
    peakBikeHours: round2(peakBikeHours),
    peakBikeEstKm: Math.round(peakBikeHours * 28),
    peakTotalEqKm: round1(peakTotalEqKm),
    peakTotalHours: round2(peakTotalHours),
    avgRunSharePct,
    avgBikeSharePct,
    maxLongRunKm: round1(maxLrWeek?.longRunKm ?? 0),
    maxLongRunBjsmStatus: maxLrWeek?.bjsmStatus ?? 'ok',
    bjsmExceedWeeksCount,
    bjsmWatchWeeksCount,
    mechanicalDiagnosis,
  };
}

export function compareProgressionProfiles(
  params: HybridPlannerParams
): [ProfileSummaryComparison, ProfileSummaryComparison] {
  const buildSummary = (
    profile: ProgressionProfile,
    label: string,
    rateLabel: string
  ): ProfileSummaryComparison => {
    const plan = computeHybridPlan(params, {}, profile);
    return {
      profile,
      label,
      rateLabel,
      peakRunKm: plan.peakRunKm,
      totalRunKm: Math.round(plan.weeks.reduce((s, w) => s + w.runKm, 0)),
      totalBikeHours: round1(plan.weeks.reduce((s, w) => s + w.bikeHours, 0)),
      peakTotalEqKm: plan.peakTotalEqKm,
      bjsmExceedCount: plan.bjsmExceedWeeksCount,
    };
  };

  return [
    buildSummary('conservative', 'Conservateur', '+6 % / sem. charge'),
    buildSummary('ambitious', 'Ambitieux', '+9 % / sem. charge'),
  ];
}

/** Canova pace formula: pace(P) = targetPace / (P / 100) */
export function computeCanovaPaceSec(targetPaceSecPerKm: number, pct: number): number {
  const safePct = Math.max(50, Math.min(130, pct));
  return targetPaceSecPerKm / (safePct / 100);
}

export function computeCanovaPaceTable(targetPaceSecPerKm: number): CanovaPaceRow[] {
  const levels: { pct: number; label: string }[] = [
    { pct: 80, label: 'Endurance fondamentale / Régénération' },
    { pct: 85, label: 'Aérobie soutenu / Base longue' },
    { pct: 90, label: 'Modéré / Tempo aérobie' },
    { pct: 95, label: 'Pré-spécifique / Extension basse' },
    { pct: 97, label: 'Spécifique long (Extension of Quality)' },
    { pct: 100, label: 'Allure Objectif (100 %)' },
    { pct: 102, label: 'Sur-spécifique / Seuil rapide' },
    { pct: 105, label: 'Puissance aérobie / Soutien VO2max' },
  ];

  return levels.map(({ pct, label }) => {
    const paceSecPerKm = computeCanovaPaceSec(targetPaceSecPerKm, pct);
    const speedKmh = round1(3600 / paceSecPerKm);
    return {
      pct,
      label,
      paceSecPerKm,
      paceStr: formatPace(paceSecPerKm),
      speedKmh,
      split400m: formatClockDuration(paceSecPerKm * 0.4),
      split1000m: formatClockDuration(paceSecPerKm),
      split5k: formatClockDuration(paceSecPerKm * 5),
    };
  });
}

function formatWkg(wattsLow: number | null, wattsHigh: number | null, weightKg: number | null): string {
  if (!weightKg || weightKg <= 20) return '—';
  if (wattsLow !== null && wattsHigh !== null) {
    return `${(wattsLow / weightKg).toFixed(1)}–${(wattsHigh / weightKg).toFixed(1)} W/kg`;
  }
  if (wattsLow !== null) {
    return `> ${(wattsLow / weightKg).toFixed(1)} W/kg`;
  }
  if (wattsHigh !== null) {
    return `< ${(wattsHigh / weightKg).toFixed(1)} W/kg`;
  }
  return '—';
}

export function buildPhysiologicalZones(
  params: HybridPlannerParams,
  model: ZoneModelMode
): { runZones: RunZoneRow[]; bikeZones: BikeZoneRow[] } {
  const distanceKm = Math.max(1, params.distanceKm || 10);
  const targetPace = parseTimeToSeconds(params.targetTimeStr, 3600) / distanceKm;
  const efPace = parsePaceToSeconds(params.efPaceStr, 330);

  const hrMax = Math.max(130, Math.min(220, Math.round(params.hrMaxBpm || 188)));
  const vt1Run = Math.max(100, Math.min(hrMax - 15, Math.round(params.hrVt1RunBpm || 148)));
  const vt2Run = Math.max(vt1Run + 8, Math.min(hrMax - 4, Math.round(params.hrVt2RunBpm || 172)));
  const offset = Math.max(-15, Math.min(-10, Math.round(params.bikeHrOffsetBpm ?? -12)));

  const vt1BikeHr = Math.max(85, vt1Run + offset);
  const vt2BikeHr = Math.max(vt1BikeHr + 8, vt2Run + offset);
  const maxBikeHr = Math.max(vt2BikeHr + 6, hrMax + offset);

  const ftp = Math.max(80, Math.round(params.bikeFtpWatts || 250));
  const vt1W = Math.max(50, Math.min(ftp - 15, Math.round(params.bikeVt1Watts || Math.round(ftp * 0.74))));
  const vt1FtpPct = Math.round((vt1W / ftp) * 100);
  const weight = params.weightKg && params.weightKg > 20 ? params.weightKg : null;

  if (model === '3z') {
    const p85 = computeCanovaPaceSec(targetPace, 85);
    const p102 = computeCanovaPaceSec(targetPace, 102);

    const runZones: RunZoneRow[] = [
      {
        zone: 'Z1',
        name: 'Basse intensité (≤ VT1 / LT1)',
        paceRange: `≥ ${formatPace(Math.max(efPace, p85))}`,
        targetPctRange: '≤ 85 %',
        hrRange: `< ${vt1Run} bpm`,
        rpe: '2–4 / 10',
        breathing: 'Respiration nasale/aisée, phrases longues faciles.',
        color: '#2E6F5E',
      },
      {
        zone: 'Z2',
        name: 'Modérée / Seuil (VT1 – VT2)',
        paceRange: `${formatPace(p102, false)} – ${formatPace(p85)}`,
        targetPctRange: '86 – 102 %',
        hrRange: `${vt1Run} – ${vt2Run} bpm`,
        rpe: '5–7 / 10',
        breathing: 'Souffle soutenu à fort, phrases courtes (3–5 mots).',
        color: '#B08D4B',
      },
      {
        zone: 'Z3',
        name: 'Haute intensité (> VT2 / LT2)',
        paceRange: `< ${formatPace(p102)}`,
        targetPctRange: '> 102 %',
        hrRange: `${vt2Run + 1} – ${hrMax} bpm`,
        rpe: '8–10 / 10',
        breathing: 'Hyperventilation marquée, parole impossible.',
        color: '#9E4747',
      },
    ];

    const bikeZones: BikeZoneRow[] = [
      {
        zone: 'Z1',
        name: 'Basse intensité (≤ VT1)',
        powerWatts: `< ${vt1W} W`,
        ftpPctRange: `< ${vt1FtpPct} % FTP`,
        wPerKg: formatWkg(null, vt1W, weight),
        hrAdjustedRange: `< ${vt1BikeHr} bpm`,
        rpe: '2–4 / 10',
        usage: '85–95 rpm · Volume aérobie sans impact & récupération.',
        color: '#2E6F5E',
      },
      {
        zone: 'Z2',
        name: 'Tempo / Seuil (VT1 – VT2)',
        powerWatts: `${vt1W} – ${ftp} W`,
        ftpPctRange: `${vt1FtpPct} – 100 % FTP`,
        wPerKg: formatWkg(vt1W, ftp, weight),
        hrAdjustedRange: `${vt1BikeHr} – ${vt2BikeHr} bpm`,
        rpe: '5–7 / 10',
        usage: '85–95 rpm · Sweet Spot, seuil & double seuil croisé.',
        color: '#B08D4B',
      },
      {
        zone: 'Z3',
        name: 'Haute intensité (> VT2 / VO2)',
        powerWatts: `> ${ftp} W`,
        ftpPctRange: '> 100 % FTP',
        wPerKg: formatWkg(ftp, null, weight),
        hrAdjustedRange: `${vt2BikeHr + 1} – ${maxBikeHr} bpm`,
        rpe: '8–10 / 10',
        usage: '95–105 rpm · Intervalles VO2max / PMA sur HT ou bosse.',
        color: '#9E4747',
      },
    ];

    return { runZones, bikeZones };
  }

  // 5-Zone detailed view
  const z1HrTop = Math.max(95, vt1Run - 16);
  const z3HrMid = Math.round((vt1Run + vt2Run) / 2);
  const p78 = computeCanovaPaceSec(targetPace, 78);
  const p86 = computeCanovaPaceSec(targetPace, 86);
  const p95 = computeCanovaPaceSec(targetPace, 95);
  const p102 = computeCanovaPaceSec(targetPace, 102);

  const w55 = Math.round(ftp * 0.55);
  const w90 = Math.round(ftp * 0.9);
  const w105 = Math.round(ftp * 1.05);

  const runZones: RunZoneRow[] = [
    {
      zone: 'Z1',
      name: 'Récupération active',
      paceRange: `> ${formatPace(Math.max(efPace + 20, p78))}`,
      targetPctRange: '< 78 %',
      hrRange: `< ${z1HrTop} bpm`,
      rpe: '1–2 / 10',
      breathing: 'Respiration nasale calme, aisance totale.',
      color: '#526075',
    },
    {
      zone: 'Z2',
      name: 'Endurance fondamentale (EF)',
      paceRange: `${formatPace(p86, false)} – ${formatPace(Math.max(efPace + 20, p78))}`,
      targetPctRange: '78 – 86 %',
      hrRange: `${z1HrTop} – ${vt1Run} bpm`,
      rpe: '3–4 / 10',
      breathing: 'Conversation fluide, allure tenable des heures.',
      color: '#2E6F5E',
    },
    {
      zone: 'Z3',
      name: 'Tempo / Allure spécifique',
      paceRange: `${formatPace(p95, false)} – ${formatPace(p86)}`,
      targetPctRange: '87 – 95 %',
      hrRange: `${vt1Run + 1} – ${z3HrMid} bpm`,
      rpe: '5–6 / 10',
      breathing: 'Souffle rythmé, phrases courtes ponctuées.',
      color: '#B08D4B',
    },
    {
      zone: 'Z4',
      name: 'Seuil lactique / LT2',
      paceRange: `${formatPace(p102, false)} – ${formatPace(p95)}`,
      targetPctRange: '96 – 102 %',
      hrRange: `${z3HrMid + 1} – ${vt2Run} bpm`,
      rpe: '7–8 / 10',
      breathing: 'Respiration forte, quelques mots isolés max.',
      color: '#C06C3B',
    },
    {
      zone: 'Z5',
      name: 'VO2max / Puissance aérobie',
      paceRange: `< ${formatPace(p102)}`,
      targetPctRange: '> 102 %',
      hrRange: `${vt2Run + 1} – ${hrMax} bpm`,
      rpe: '9–10 / 10',
      breathing: 'Halètement maximal, parole impossible.',
      color: '#9E4747',
    },
  ];

  const bikeZones: BikeZoneRow[] = [
    {
      zone: 'Z1',
      name: 'Récupération active',
      powerWatts: `< ${w55} W`,
      ftpPctRange: '< 55 % FTP',
      wPerKg: formatWkg(null, w55, weight),
      hrAdjustedRange: `< ${Math.max(80, z1HrTop + offset)} bpm`,
      rpe: '1–2 / 10',
      usage: '85–95 rpm · Décrassage jambes après séance clé course.',
      color: '#526075',
    },
    {
      zone: 'Z2',
      name: 'Endurance fondamentale (≤ VT1)',
      powerWatts: `${w55} – ${vt1W} W`,
      ftpPctRange: `55 – ${vt1FtpPct} % FTP`,
      wPerKg: formatWkg(w55, vt1W, weight),
      hrAdjustedRange: `${Math.max(80, z1HrTop + offset)} – ${vt1BikeHr} bpm`,
      rpe: '3–4 / 10',
      usage: '85–95 rpm · Base volume aérobie longue durée.',
      color: '#2E6F5E',
    },
    {
      zone: 'Z3',
      name: 'Tempo / Sweet Spot',
      powerWatts: `${vt1W + 1} – ${w90} W`,
      ftpPctRange: `${vt1FtpPct + 1} – 90 % FTP`,
      wPerKg: formatWkg(vt1W + 1, w90, weight),
      hrAdjustedRange: `${vt1BikeHr + 1} – ${Math.max(vt1BikeHr + 4, z3HrMid + offset)} bpm`,
      rpe: '5–6 / 10',
      usage: '85–95 rpm · Densité aérobie haute sans impact.',
      color: '#B08D4B',
    },
    {
      zone: 'Z4',
      name: 'Seuil / FTP',
      powerWatts: `${w90 + 1} – ${w105} W`,
      ftpPctRange: '91 – 105 % FTP',
      wPerKg: formatWkg(w90 + 1, w105, weight),
      hrAdjustedRange: `${Math.max(vt1BikeHr + 5, z3HrMid + offset + 1)} – ${vt2BikeHr} bpm`,
      rpe: '7–8 / 10',
      usage: '90–98 rpm · Blocs seuil (10–20 min) / double seuil croisé.',
      color: '#C06C3B',
    },
    {
      zone: 'Z5',
      name: 'VO2max / PMA',
      powerWatts: `> ${w105} W`,
      ftpPctRange: '> 105 % FTP',
      wPerKg: formatWkg(w105, null, weight),
      hrAdjustedRange: `${vt2BikeHr + 1} – ${maxBikeHr} bpm`,
      rpe: '9–10 / 10',
      usage: '95–105 rpm · Intervalles 2–5 min haute puissance.',
      color: '#9E4747',
    },
  ];

  return { runZones, bikeZones };
}

export const PHASE_TID_DISTRIBUTION: PhaseTidRow[] = [
  { phase: 'fundamental', phaseLabel: 'Fondamentale', z1Pct: 84, z2Pct: 12, z3Pct: 4 },
  { phase: 'special', phaseLabel: 'Spéciale', z1Pct: 78, z2Pct: 16, z3Pct: 6 },
  { phase: 'specific', phaseLabel: 'Spécifique', z1Pct: 75, z2Pct: 20, z3Pct: 5 },
  { phase: 'taper', phaseLabel: 'Affûtage', z1Pct: 82, z2Pct: 13, z3Pct: 5 },
];

export function classifyHrZone3(
  hrBpm: number,
  vt1Bpm: number,
  vt2Bpm: number
): { zone: 'Z1' | 'Z2' | 'Z3'; label: string; color: string } {
  if (hrBpm <= vt1Bpm) {
    return { zone: 'Z1', label: 'Z1 — Basse intensité (≤ VT1)', color: '#2E6F5E' };
  }
  if (hrBpm <= vt2Bpm) {
    return { zone: 'Z2', label: 'Z2 — Modérée / Seuil (VT1–VT2)', color: '#B08D4B' };
  }
  return { zone: 'Z3', label: 'Z3 — Haute intensité (> VT2)', color: '#9E4747' };
}

export function computeBikeTSS(
  durationMinutes: number,
  normalizedPowerWatts: number,
  ftpWatts: number
): { intensityFactor: number; tss: number } {
  const safeFtp = Math.max(50, ftpWatts);
  const tSec = Math.max(0, durationMinutes * 60);
  const np = Math.max(0, normalizedPowerWatts);
  const intensityFactor = np / safeFtp;
  const tss = ((tSec * np * intensityFactor) / (safeFtp * 3600)) * 100;
  return { intensityFactor: round2(intensityFactor), tss: Math.round(tss) };
}

export function computeRunRTSS(
  durationMinutes: number,
  avgPaceSecPerKm: number,
  thresholdPaceSecPerKm: number
): { intensityFactor: number; rtss: number } {
  const safePace = Math.max(120, avgPaceSecPerKm);
  const safeThreshold = Math.max(120, thresholdPaceSecPerKm);
  const tSec = Math.max(0, durationMinutes * 60);
  // IF_run = NGP speed / Threshold speed = thresholdPace / avgPace
  const intensityFactor = safeThreshold / safePace;
  const rtss = ((tSec * intensityFactor * intensityFactor) / 3600) * 100;
  return { intensityFactor: round2(intensityFactor), rtss: Math.round(rtss) };
}
