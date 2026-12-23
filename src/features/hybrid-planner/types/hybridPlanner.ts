export type DistancePresetId = '5k' | '10k' | 'half' | 'marathon' | 'ultra';

export type ProgressionProfile = 'conservative' | 'ambitious';

export type BikeEquivalenceRatio = 1.76 | 2.0;

export type CanovaPhaseId = 'fundamental' | 'special' | 'specific' | 'taper';

export type ZoneModelMode = '3z' | '5z';

export type LoadChartUnit = 'km_eq' | 'hours';

export type HybridSubTab = 'plan' | 'zones' | 'tools';

export type BjsmStatus = 'ok' | 'watch' | 'exceeded';

export type MechanicalFloorStatus = 'ok' | 'watch' | 'alert';

export interface HybridPlannerParams {
  // 1. Objectif & Durée
  planName: string;
  distancePreset: DistancePresetId;
  /** Distance exacte en km (préréglée pour 5k/10k/Semi/Marathon, libre pour Ultra/Trail) */
  distanceKm: number;
  /** Chrono cible au format hh:mm:ss ou mm:ss */
  targetTimeStr: string;
  /** Durée totale de la préparation (6 à 28 semaines) */
  durationWeeks: number;
  /** Nombre de semaines d'affûtage choisies (1 à 4 semaines) */
  taperWeeks: number;

  // 2. Volumes & Pilotage Automatique
  /** Volume course à pied en Semaine 1 (km) — le pic, les SL et le vélo sont calculés scientifiquement */
  runStartKm: number;
  /** Nombre de sorties course par défaut / sem. (null = calcul auto selon le volume hebdomadaire) */
  defaultRunSessions: number | null;
  /** Plafond horaire hebdomadaire max Course + Vélo (heures, null = calcul automatique sans plafond) */
  maxWeeklyHours: number | null;
  progressionProfile: ProgressionProfile;
  bikeRatio: BikeEquivalenceRatio;

  // 3. Repères physiologiques (éditables dans Zones et Convertisseur & Outils)
  /** Allure Endurance Fondamentale en min:sec/km (ex. "5:30") */
  efPaceStr: string;
  hrMaxBpm: number;
  hrVt1RunBpm: number;
  hrVt2RunBpm: number;
  /** Décalage cardiaque vélo en bpm (négatif, entre -15 et -10, défaut -12) */
  bikeHrOffsetBpm: number;
  bikeFtpWatts: number;
  bikeVt1Watts: number;
  /** Poids corporel en kg (optionnel, null si non renseigné) */
  weightKg: number | null;
}

export interface WeekManualOverride {
  runKm?: number;
  runSessions?: number;
  longRunKm?: number;
  qualityRunKm?: number;
  bikeHours?: number;
}

export interface HybridUiPreferences {
  loadChartUnit: LoadChartUnit;
  zoneModel: ZoneModelMode;
  formulaLang: 'fr' | 'en';
}

export interface HybridPlannerState {
  version: number;
  params: HybridPlannerParams;
  manualOverrides: Record<number, WeekManualOverride>;
  uiPreferences: HybridUiPreferences;
}

export interface SavedHybridPlan {
  id: string;
  name: string;
  distanceLabel: string;
  durationWeeks: number;
  savedAtIso: string;
  state: HybridPlannerState;
}

export interface ComputedWeekRow {
  weekNumber: number;
  phase: CanovaPhaseId;
  phaseLabel: string;
  phaseShortLabel: string;
  isDeload: boolean;
  isManualRun: boolean;
  isManualRunSessions: boolean;
  isManualLongRun: boolean;
  isManualQualityRun: boolean;
  isManualBike: boolean;
  isCappedByMaxHours: boolean;
  runKm: number;
  runSessions: number;
  longRunKm: number;
  longRunPctOfRun: number;
  qualityRunKm: number;
  qualityRunPctOfRun: number;
  easyRunSessions: number;
  easyTotalKm: number;
  easyPerSessionKm: number;
  rollingMax30dKm: number;
  bjsmCeilingKm: number;
  bjsmDeltaPct: number;
  bjsmStatus: BjsmStatus;
  bikeHours: number;
  bikeEqRunKm: number;
  bikeEqRunHours: number;
  runHours: number;
  totalEqKm: number;
  totalHours: number;
  runSharePct: number;
  bikeSharePct: number;
}

export interface MechanicalFloorDiagnosis {
  status: MechanicalFloorStatus;
  minRecommendedKm: number;
  optimalRecommendedKm: number;
  peakRunKm: number;
  label: string;
  advice: string;
}

export interface ProfileSummaryComparison {
  profile: ProgressionProfile;
  label: string;
  rateLabel: string;
  peakRunKm: number;
  totalRunKm: number;
  totalBikeHours: number;
  peakTotalEqKm: number;
  bjsmExceedCount: number;
}

export interface ComputedPlanSummary {
  weeks: ComputedWeekRow[];
  effectiveTaperWeeks: number;
  targetPaceSecPerKm: number;
  efPaceSecPerKm: number;
  autoRunPeakKm: number;
  autoBikeStartHours: number;
  autoBikePeakHours: number;
  s1LongRunKm: number;
  longRunPctRangeLabel: string;
  cappedWeeksCount: number;
  peakRunKm: number;
  peakBikeHours: number;
  peakBikeEstKm: number;
  peakTotalEqKm: number;
  peakTotalHours: number;
  avgRunSharePct: number;
  avgBikeSharePct: number;
  maxLongRunKm: number;
  maxLongRunBjsmStatus: BjsmStatus;
  bjsmExceedWeeksCount: number;
  bjsmWatchWeeksCount: number;
  mechanicalDiagnosis: MechanicalFloorDiagnosis;
}

export interface RunZoneRow {
  zone: string;
  name: string;
  paceRange: string;
  targetPctRange: string;
  hrRange: string;
  rpe: string;
  breathing: string;
  color: string;
}

export interface BikeZoneRow {
  zone: string;
  name: string;
  powerWatts: string;
  ftpPctRange: string;
  wPerKg: string;
  hrAdjustedRange: string;
  rpe: string;
  usage: string;
  color: string;
}

export interface PhaseTidRow {
  phase: CanovaPhaseId;
  phaseLabel: string;
  z1Pct: number;
  z2Pct: number;
  z3Pct: number;
}

export interface CanovaPaceRow {
  pct: number;
  label: string;
  paceSecPerKm: number;
  paceStr: string;
  speedKmh: number;
  split400m: string;
  split1000m: string;
  split5k: string;
}
