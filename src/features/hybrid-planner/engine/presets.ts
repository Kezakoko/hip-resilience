import type {
  DistancePresetId,
  HybridPlannerParams,
  HybridPlannerState,
} from '../types/hybridPlanner';

export interface LongRunPctProfile {
  fundamental: number;
  special: number;
  specific: number;
  taper: number;
  maxCapKm: number;
}

export interface DistancePresetConfig {
  id: DistancePresetId;
  label: string;
  shortLabel: string;
  distanceKm: number;
  defaultTargetTimeStr: string;
  defaultDurationWeeks: number;
  defaultTaperWeeks: number;
  recommendedTaperLabel: string;
  defaultRunStartKm: number;
  floorMinKm: number;
  floorOptimalKm: number;
  /** Charge aérobie totale cible au pic (km éq. course) — profil conservateur / ambitieux */
  targetTotalEqKmConservative: number;
  targetTotalEqKmAmbitious: number;
  /** Pourcentages scientifiques de la sortie longue par rapport au volume course hebdo */
  longRunPct: LongRunPctProfile;
  description: string;
}

export const DISTANCE_PRESETS: Record<DistancePresetId, DistancePresetConfig> = {
  '5k': {
    id: '5k',
    label: '5 km',
    shortLabel: '5 km',
    distanceKm: 5,
    defaultTargetTimeStr: '00:20:00',
    defaultDurationWeeks: 8,
    defaultTaperWeeks: 1,
    recommendedTaperLabel: '1–2 sem.',
    defaultRunStartKm: 25,
    floorMinKm: 30,
    floorOptimalKm: 40,
    targetTotalEqKmConservative: 58,
    targetTotalEqKmAmbitious: 70,
    longRunPct: {
      fundamental: 0.24,
      special: 0.25,
      specific: 0.26,
      taper: 0.22,
      maxCapKm: 16,
    },
    description: 'Vitesse aérobie & économie, charge complémentaire vélo sans impact.',
  },
  '10k': {
    id: '10k',
    label: '10 km',
    shortLabel: '10 km',
    distanceKm: 10,
    defaultTargetTimeStr: '00:42:00',
    defaultDurationWeeks: 10,
    defaultTaperWeeks: 2,
    recommendedTaperLabel: '1–2 sem.',
    defaultRunStartKm: 30,
    floorMinKm: 35,
    floorOptimalKm: 45,
    targetTotalEqKmConservative: 70,
    targetTotalEqKmAmbitious: 84,
    longRunPct: {
      fundamental: 0.26,
      special: 0.27,
      specific: 0.28,
      taper: 0.24,
      maxCapKm: 20,
    },
    description: 'Développement du seuil (VT2) et volume aérobie croisé.',
  },
  half: {
    id: 'half',
    label: 'Semi-Marathon',
    shortLabel: 'Semi',
    distanceKm: 21.0975,
    defaultTargetTimeStr: '01:32:00',
    defaultDurationWeeks: 12,
    defaultTaperWeeks: 2,
    recommendedTaperLabel: '2 sem.',
    defaultRunStartKm: 35,
    floorMinKm: 45,
    floorOptimalKm: 55,
    targetTotalEqKmConservative: 86,
    targetTotalEqKmAmbitious: 102,
    longRunPct: {
      fundamental: 0.27,
      special: 0.29,
      specific: 0.3,
      taper: 0.25,
      maxCapKm: 24,
    },
    description: 'Densité autour de VT1–VT2 et extension de la durée spécifique.',
  },
  marathon: {
    id: 'marathon',
    label: 'Marathon',
    shortLabel: 'Marathon',
    distanceKm: 42.195,
    defaultTargetTimeStr: '03:15:00',
    defaultDurationWeeks: 16,
    defaultTaperWeeks: 3,
    recommendedTaperLabel: '2–3 sem.',
    defaultRunStartKm: 45,
    floorMinKm: 60,
    floorOptimalKm: 70,
    targetTotalEqKmConservative: 110,
    targetTotalEqKmAmbitious: 128,
    longRunPct: {
      fundamental: 0.29,
      special: 0.32,
      specific: 0.35,
      taper: 0.26,
      maxCapKm: 34,
    },
    description: 'Durabilité aérobie, sorties longues progressives et levier vélo élevé.',
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra / Trail (Libre)',
    shortLabel: 'Ultra / Trail',
    distanceKm: 60,
    defaultTargetTimeStr: '06:00:00',
    defaultDurationWeeks: 18,
    defaultTaperWeeks: 3,
    recommendedTaperLabel: '2–3 sem.',
    defaultRunStartKm: 45,
    floorMinKm: 55,
    floorOptimalKm: 70,
    targetTotalEqKmConservative: 120,
    targetTotalEqKmAmbitious: 140,
    longRunPct: {
      fundamental: 0.3,
      special: 0.33,
      specific: 0.36,
      taper: 0.26,
      maxCapKm: 42,
    },
    description: 'Distance libre / ultra-endurance : volume horaire porté par le vélo.',
  },
};

export const DISTANCE_PRESET_ORDER: DistancePresetId[] = [
  '5k',
  '10k',
  'half',
  'marathon',
  'ultra',
];

export function buildParamsFromPreset(
  presetId: DistancePresetId,
  existing?: Partial<HybridPlannerParams>
): HybridPlannerParams {
  const p = DISTANCE_PRESETS[presetId];
  return {
    planName: '',
    distancePreset: presetId,
    distanceKm: p.distanceKm,
    targetTimeStr: p.defaultTargetTimeStr,
    durationWeeks: p.defaultDurationWeeks,
    taperWeeks: p.defaultTaperWeeks,
    runStartKm: p.defaultRunStartKm,
    defaultRunSessions: existing?.defaultRunSessions ?? null,
    maxWeeklyHours: existing?.maxWeeklyHours ?? null,
    progressionProfile: existing?.progressionProfile ?? 'conservative',
    bikeRatio: existing?.bikeRatio ?? 1.76,
    efPaceStr: existing?.efPaceStr ?? '5:30',
    hrMaxBpm: existing?.hrMaxBpm ?? 188,
    hrVt1RunBpm: existing?.hrVt1RunBpm ?? 148,
    hrVt2RunBpm: existing?.hrVt2RunBpm ?? 172,
    bikeHrOffsetBpm: existing?.bikeHrOffsetBpm ?? -12,
    bikeFtpWatts: existing?.bikeFtpWatts ?? 250,
    bikeVt1Watts: existing?.bikeVt1Watts ?? 185,
    weightKg: existing?.weightKg ?? null,
  };
}

export function createInitialHybridPlannerState(): HybridPlannerState {
  return {
    version: 2,
    params: buildParamsFromPreset('half'),
    manualOverrides: {},
    uiPreferences: {
      loadChartUnit: 'km_eq',
      zoneModel: '3z',
      formulaLang: 'fr',
    },
  };
}

export interface ScientificSource {
  id: string;
  authors: string;
  title: string;
  application: string;
  tag: string;
}

export const SCIENTIFIC_SOURCES: ScientificSource[] = [
  {
    id: 'canova',
    authors: 'Renato Canova & Enrico Arcelli',
    title: 'Marathon Training: A Scientific Approach ; Extension of Quality, Percentage-Based Training',
    application:
      'Périodisation en entonnoir (Fondamentale → Spéciale → Spécifique → Affûtage), cycles charge/décharge 3:1, plafonnement du volume course en phase hybride et calibrage des allures en pourcentage de la vitesse cible (80 % à 105 %).',
    tag: 'Périodisation & Allures',
  },
  {
    id: 'taper',
    authors: 'Bosquet et al. (2007) / Mujika & Padilla (2003)',
    title: 'Effects of tapering on performance: a meta-analysis (Medicine & Science in Sports & Exercise)',
    application:
      'Décroissance exponentielle du volume sur 1 à 4 semaines d’affûtage (-41 à -60 % sur la course et baisse plus marquée sur le vélo) tout en préservant la fraîcheur neuromusculaire.',
    tag: 'Affûtage (Taper)',
  },
  {
    id: 'menges',
    authors: 'Menges et al. (2026)',
    title:
      'Cross-training between running and cycling: effects on VO2max and running performance — a systematic review and meta-analysis',
    application:
      'Calcul automatique du complément vélo pour atteindre la charge aérobie centrale optimale par distance selon le ratio 1 h course ≈ 1,76 h vélo (ou 2,0× conservateur).',
    tag: 'Entraînement Croisé',
  },
  {
    id: 'tid',
    authors: 'Casado et al. / Muniz-Pumares et al. / Filipas et al. (2021)',
    title: 'Training Intensity Distribution (TID) : modèles pyramidal vs polarisé',
    application:
      'Modèle physiologique à 3 zones ancré sur VT1/LT1 et VT2/LT2, et distribution pyramidale modulée par phase Canova (~80 % Z1 / 14–20 % Z2 / 4–6 % Z3).',
    tag: 'Distribution d’Intensité',
  },
  {
    id: 'zanini',
    authors: 'Zanini et al. (2025)',
    title: 'Defining physiological resilience and durability in endurance performance modeling',
    application:
      'Construction de la durabilité aérobie (résistance à la dérive métabolique tardive) via le cumul de volume croisé sans surcharge mécanique excessive.',
    tag: 'Durabilité',
  },
  {
    id: 'bjsm',
    authors: 'BJSM (2025) / Daniels & Pfitzinger',
    title:
      'Épidémiologie des blessures en course à pied : pics de sortie unique (+10 % / 30 j) & proportion de sortie longue',
    application:
      'Sorties longues calibrées automatiquement en pourcentage du volume course hebdomadaire (24–36 % selon distance et phase) et strictement plafonnées sous +10 % par rapport au max glissant des 30 derniers jours.',
    tag: 'Sortie Longue & Blessures',
  },
  {
    id: 'spring-mass',
    authors: 'Bitchell et al. (2019) / Millet et al.',
    title: 'Modèle spring-mass, économie de course et différences physiologiques course/vélo',
    application:
      'Planchers mécaniques hebdomadaires en course à pied pour préserver la raideur tendineuse et l’économie de course, et décalage cardiaque vélo (-10 à -15 bpm à intensité métabolique égale).',
    tag: 'Biomécanique & FC',
  },
];
