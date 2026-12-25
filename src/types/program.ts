export type SessionType = 'A' | 'B' | 'C';
/** Zone du corps : chaque zone possède sa propre base d'exercices, séparée des autres */
export type BodyZone = 'hip' | 'knee' | 'ankle' | 'low_back' | 'foot';
/** WU = échauffement, A/B/C = séances, MOB = mobilité optionnelle, DAILY = routine quotidienne */
export type BlockScope = 'WU' | 'A' | 'B' | 'C' | 'MOB' | 'DAILY';
export type StartPattern = 'A-B-A' | 'B-A-B';
export type MainTab = 'program' | 'templates' | 'database' | 'chronorpe' | 'hybrid';
export type WeekViewMode = '2w' | '1w';
export type ChronoSport = 'running' | 'cycling';

export type CategoryId =
  | 'wu_hamstring'
  | 'wu_hip_rotation'
  | 'wu_groin'
  | 'a_side_plank_abduction'
  | 'a_hamstring'
  | 'a_hip_flexion'
  | 'a_balance_1'
  | 'b_split_squat'
  | 'b_hip_adduction'
  | 'b_bridge'
  | 'b_balance_2'
  | string;

export interface ExerciseCategory {
  id: CategoryId;
  /** Zone du corps (absente sur les catégories personnalisées créées avant l'ajout des zones : hanche) */
  zone?: BodyZone;
  name: string;
  shortName: string;
  sessionScope: BlockScope;
  /** Autres séances du programme d'origine qui utilisent la même progression */
  alsoInScopes?: BlockScope[];
  /** Position dans les séances du programme d'origine (ex. "A : D1 · B : D1") */
  programBlocks?: string;
  optional: boolean;
  maxLevel: number;
  description: string;
  progressionNote?: string;
}

export interface ExerciseVariant {
  label: string;
  demoUrl?: string;
}

export interface Exercise {
  id: string;
  name: string;
  categoryId: CategoryId;
  sessionScope: BlockScope;
  /** 0 = Régression, 1..8 = Niveau officiel, null = Mobilité / Échauffement sans niveau */
  level: number | null;
  defaultSets: string;
  defaultGoal: string;
  defaultRest: string;
  criteria: string;
  criteriaEn?: string;
  /** Informations supplémentaires et consignes personnelles ajoutées par l'utilisateur */
  additionalInfo?: string;
  tutorialUrl?: string;
  demoUrl?: string;
  customVideoUrl?: string;
  variants?: ExerciseVariant[];
  isCustom?: boolean;
  /** Indique qu'un exercice officiel a été personnalisé */
  isModifiedOfficial?: boolean;
  /** Indique qu'un exercice officiel a été masqué/archivé par l'utilisateur */
  hidden?: boolean;
  /** Indique si l'exercice est unilatéral / bilatéral (ex. "ea") pour aider le chrono isométrique */
  isUnilateral?: boolean;
  /** Durée suggérée en secondes si c'est un exercice chronométré */
  suggestedSeconds?: number;
}

export type ExerciseOverride = Partial<
  Pick<
    Exercise,
    | 'name'
    | 'categoryId'
    | 'sessionScope'
    | 'level'
    | 'defaultSets'
    | 'defaultGoal'
    | 'defaultRest'
    | 'criteria'
    | 'additionalInfo'
    | 'tutorialUrl'
    | 'demoUrl'
    | 'customVideoUrl'
    | 'isUnilateral'
    | 'hidden'
  >
>;

export interface TemplateSlot {
  id: string;
  blockCode: string; // 'WU', 'A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'C1', etc.
  categoryId: CategoryId;
  defaultExerciseId?: string;
  defaultSets: string;
  defaultGoal: string;
  defaultRest: string;
  optional: boolean;
  label?: string;
  /** Première semaine où l'emplacement apparaît (ex. pliométrie) ; absent = dès la semaine 1 */
  fromWeek?: number;
}

export interface SessionTemplates {
  warmup: TemplateSlot[];
  sessionA: TemplateSlot[];
  sessionB: TemplateSlot[];
  /** Seulement pour les programmes à trois séances différentes */
  sessionC?: TemplateSlot[];
}

export interface ExerciseEntry {
  id: string;
  slotId?: string;
  blockCode: string;
  categoryId: CategoryId;
  optional: boolean;
  exerciseId: string | null; // null si non choisi ou exercice libre
  customExerciseName: string; // utilisé si exercice libre
  sets: string;
  goal: string;
  rest: string;
  notes: string;
  completedSets: boolean[];
  completed: boolean;
}

export interface PainLog {
  during: number | null; // 0..10
  after24h: number | null; // 0..10
  summary: string;
}

/** Jours 1 à 3 : séances du programme ; 4 à 7 : séances ajoutées à la semaine */
export type DayIndex = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface TrainingDay {
  id: string; // e.g. 'w1-d1'
  dayIndex: DayIndex;
  sessionType: SessionType;
  /** Programme d'où vient la séance (absent sur les anciennes sauvegardes : hanche) */
  zone?: BodyZone;
  /** Séance choisie à la main pour ce jour : le programme ne la remplace pas */
  customSession?: boolean;
  /** Séance ajoutée en plus de celles du programme (toujours aussi customSession) */
  extra?: boolean;
  /** Jour sans séance prévue par le programme (ex. 3e jour du programme genou) */
  free?: boolean;
  date?: string; // ISO YYYY-MM-DD optionnel si l'utilisateur la renseigne
  entries: ExerciseEntry[];
  pain: PainLog;
  completed: boolean;
  /** Indique que la migration des blocs WU par séance a déjà été effectuée pour ce jour */
  warmupInitialized?: boolean;
}

export interface WeekPlan {
  weekNumber: number; // 1..16
  warmup: ExerciseEntry[];
  warmupCollapsed?: boolean;
  days: [TrainingDay, TrainingDay, TrainingDay, ...TrainingDay[]];
}

export interface ProgramSettings {
  startWeek: number; // 1..16
  startDate: string; // ISO YYYY-MM-DD
  startPattern: StartPattern; // 'A-B-A' | 'B-A-B'
  showArchivedWeeks: boolean;
  hideOptionalBlocks: boolean;
  weekViewMode: WeekViewMode;
  dailyStepGoal: number;
}

export interface GoalReflections {
  goals: string;
  barriers: string;
  commitments: string;
  weeklyCheckins: Record<number, string>; // week 1..16
  stepsPreProgram: string;
  stepsMidProgram: string;
  stepsPostProgram: string;
}

export interface StepWeekRecord {
  /** 7 jours : [Lun, Mar, Mer, Jeu, Ven, Sam, Dim] */
  days: (number | null)[];
}

export interface ChronoRpeEntry {
  id: string;
  rpe: number; // 1..10
  startMs: number;
  note: string;
}

export interface ChronoRpeDraft {
  sessionTitle: string;
  sport: ChronoSport;
  sessionDate: string;
  accumulatedMs: number;
  entries: ChronoRpeEntry[];
  soundEnabled: boolean;
}

export interface ChronoRpeSavedSession {
  id: string;
  ownerId: string;
  sessionTitle: string;
  sport: ChronoSport;
  sessionDate: string;
  totalMs: number;
  entries: ChronoRpeEntry[];
  createdAtMs: number;
}

export interface TimerLaunchRequest {
  mode: 'countdown' | 'bilateral';
  seconds: number;
  label: string;
  nonce: number;
}

export interface ProgramState {
  version: number;
  settings: ProgramSettings;
  customCategories: ExerciseCategory[];
  customExercises: Exercise[];
  /** Surcharges complètes sur les exercices officiels (séries, temps/objectif, repos, critères, infos supp., nom, vidéo, masquage) */
  exerciseOverrides: Record<string, ExerciseOverride>;
  /** Surcharges d'URL vidéo héritées (fusionnées automatiquement dans exerciseOverrides) */
  exerciseVideoOverrides: Record<string, string>;
  /** Programme en cours */
  programZone: BodyZone;
  /** Modèles de séances personnalisés, par programme (absent = modèle officiel) */
  zoneTemplates: Partial<Record<BodyZone, SessionTemplates>>;
  weeks: WeekPlan[]; // toujours 16 éléments (semaines 1..16)
  reflections: GoalReflections;
  steps: Record<number, StepWeekRecord>; // 1..16
  chronoRpeDraft: ChronoRpeDraft;
}
