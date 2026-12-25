import type {
  BodyZone,
  DayIndex,
  Exercise,
  ExerciseEntry,
  ProgramSettings,
  SessionTemplates,
  SessionType,
  StartPattern,
  StepWeekRecord,
  TemplateSlot,
  TrainingDay,
  WeekPlan,
} from '../types/program';
import { FIXED_WEEK_SESSIONS, ZONE_SESSION_TEMPLATES } from './zoneTemplates';

const HIP_TEMPLATES: SessionTemplates = {
  warmup: [
    {
      id: 'slot-wu-hamstring',
      blockCode: 'WU',
      categoryId: 'wu_hamstring',
      defaultSets: '2-3',
      defaultGoal: '30-60 sec',
      defaultRest: 'as needed',
      optional: true,
      label: 'Mobilité Ischios (Optionnel)',
    },
    {
      id: 'slot-wu-rotation',
      blockCode: 'WU',
      categoryId: 'wu_hip_rotation',
      defaultSets: '2-3',
      defaultGoal: '30-60 sec',
      defaultRest: 'as needed',
      optional: true,
      label: 'Mobilité Rotation Hanche (Optionnel)',
    },
    {
      id: 'slot-wu-groin',
      blockCode: 'WU',
      categoryId: 'wu_groin',
      defaultSets: '2-3',
      defaultGoal: '30-60 sec',
      defaultRest: 'as needed',
      optional: true,
      label: 'Mobilité Adducteurs / Aine (Optionnel)',
    },
  ],
  sessionA: [
    {
      id: 'slot-a-a1',
      blockCode: 'A1',
      categoryId: 'a_side_plank_abduction',
      defaultSets: '3',
      defaultGoal: 'TBD',
      defaultRest: '1-2 min',
      optional: false,
      label: 'Side Plank | Hip Abduction',
    },
    {
      id: 'slot-a-a2',
      blockCode: 'A2',
      categoryId: 'a_hamstring',
      defaultSets: '3',
      defaultGoal: 'TBD',
      defaultRest: '1-2 min',
      optional: false,
      label: 'Hamstring Progression',
    },
    {
      id: 'slot-a-a3',
      blockCode: 'A3',
      categoryId: 'a_hip_flexion',
      defaultSets: '3',
      defaultGoal: 'TBD',
      defaultRest: '1-2 min',
      optional: false,
      label: 'Hip Flexion Progression',
    },
    {
      id: 'slot-a-b1',
      blockCode: 'B1',
      categoryId: 'a_balance_1',
      defaultSets: '3',
      defaultGoal: 'TBD',
      defaultRest: 'as needed',
      optional: true,
      label: 'Dynamic Balance Progression 1',
    },
  ],
  sessionB: [
    {
      id: 'slot-b-a1',
      blockCode: 'A1',
      categoryId: 'b_split_squat',
      defaultSets: '3',
      defaultGoal: 'TBD',
      defaultRest: '1-2 min',
      optional: false,
      label: 'Split Squat Progression',
    },
    {
      id: 'slot-b-a2',
      blockCode: 'A2',
      categoryId: 'b_hip_adduction',
      defaultSets: '3',
      defaultGoal: 'TBD',
      defaultRest: '1-2 min',
      optional: false,
      label: 'Hip Adduction Progression',
    },
    {
      id: 'slot-b-a3',
      blockCode: 'A3',
      categoryId: 'b_bridge',
      defaultSets: '3',
      defaultGoal: 'TBD',
      defaultRest: '1-2 min',
      optional: false,
      label: 'Bridge Progression',
    },
    {
      id: 'slot-b-b1',
      blockCode: 'B1',
      categoryId: 'b_balance_2',
      defaultSets: '3',
      defaultGoal: 'TBD',
      defaultRest: 'as needed',
      optional: true,
      label: 'Dynamic Balance Progression 2',
    },
  ],
};

export const OFFICIAL_TEMPLATES: Record<BodyZone, SessionTemplates> = {
  hip: HIP_TEMPLATES,
  ...ZONE_SESSION_TEMPLATES,
};

export function getZoneTemplates(
  zoneTemplates: Partial<Record<BodyZone, SessionTemplates>>,
  zone: BodyZone
): SessionTemplates {
  return zoneTemplates[zone] ?? OFFICIAL_TEMPLATES[zone];
}

/** Séances proposées par un programme : A et B, plus C s'il en a une */
export function getSessionTypes(templates: SessionTemplates): SessionType[] {
  return templates.sessionC ? ['A', 'B', 'C'] : ['A', 'B'];
}

/**
 * Emplacements d'une séance pour une semaine donnée. Tant que la pliométrie n'a pas commencé,
 * le bloc A est vide : les blocs suivants remontent d'une lettre, comme dans le programme.
 */
export function getSessionSlots(
  templates: SessionTemplates,
  sessionType: SessionType,
  weekNumber: number
): TemplateSlot[] {
  const all =
    (sessionType === 'A'
      ? templates.sessionA
      : sessionType === 'B'
        ? templates.sessionB
        : templates.sessionC) ?? [];
  const slots = all.filter((s) => (s.fromWeek ?? 1) <= weekNumber);
  const hasBlockA = (list: TemplateSlot[]) => list.some((s) => /^A/i.test(s.blockCode));
  if (slots.length === all.length || !hasBlockA(all) || hasBlockA(slots)) return slots;
  return slots.map((s) =>
    /^[B-Z]\d/i.test(s.blockCode)
      ? {
          ...s,
          blockCode:
            String.fromCharCode(s.blockCode.toUpperCase().charCodeAt(0) - 1) + s.blockCode.slice(1),
        }
      : s
  );
}

/** Déduit le nombre de pastilles de séries cliquables depuis une chaîne comme "3", "3-4", "2-3", "4" */
export function parseSetCount(setsStr: string): number {
  const matches = setsStr.match(/\d+/g);
  if (!matches || matches.length === 0) return 3;
  const maxVal = Math.max(...matches.map((n) => parseInt(n, 10)));
  return Math.min(Math.max(maxVal, 1), 8);
}

/** Ajuste un tableau boolean[] de séries cochées à la longueur demandée */
export function resizeCompletedSets(current: boolean[], targetCount: number): boolean[] {
  const next = current.slice(0, targetCount);
  while (next.length < targetCount) {
    next.push(false);
  }
  return next;
}

/** Détermine l'alternance [Jour 1, Jour 2, Jour 3] d'une semaine donnée selon le programme, la semaine de départ et le motif de départ (null = jour libre) */
export function getWeekSessionTypes(
  weekNumber: number,
  startWeek: number,
  startPattern: StartPattern,
  zone: BodyZone
): [SessionType | null, SessionType | null, SessionType | null] {
  const fixed = FIXED_WEEK_SESSIONS[zone];
  if (fixed) return fixed;
  const offset = weekNumber - startWeek;
  const isSameParityAsStart = Math.abs(offset) % 2 === 0;
  const pattern = isSameParityAsStart
    ? startPattern
    : startPattern === 'A-B-A'
      ? 'B-A-B'
      : 'A-B-A';
  return pattern === 'A-B-A' ? ['A', 'B', 'A'] : ['B', 'A', 'B'];
}

export function createEntryFromSlot(
  slot: TemplateSlot,
  prefix: string,
  allExercises: Exercise[]
): ExerciseEntry {
  const chosenEx = slot.defaultExerciseId
    ? allExercises.find((e) => e.id === slot.defaultExerciseId)
    : undefined;

  const sets = chosenEx ? chosenEx.defaultSets : slot.defaultSets;
  const goal = chosenEx ? chosenEx.defaultGoal : slot.defaultGoal;
  const rest = chosenEx ? chosenEx.defaultRest : slot.defaultRest;
  const setCount = parseSetCount(sets);

  return {
    id: `${prefix}-${slot.id}-${Math.random().toString(36).slice(2, 7)}`,
    slotId: slot.id,
    blockCode: slot.blockCode,
    categoryId: slot.categoryId,
    optional: slot.optional,
    exerciseId: chosenEx ? chosenEx.id : null,
    customExerciseName: '',
    sets,
    goal,
    rest,
    notes: '',
    completedSets: Array.from({ length: setCount }, () => false),
    completed: false,
  };
}

export function isWarmupEntry(entry: Pick<ExerciseEntry, 'blockCode'>): boolean {
  return /^WU\d*/i.test(entry.blockCode);
}

export function createTrainingDay(
  weekNumber: number,
  dayIndex: DayIndex,
  sessionType: SessionType | null,
  zone: BodyZone,
  templates: SessionTemplates,
  allExercises: Exercise[]
): TrainingDay {
  const prefix = `w${weekNumber}-d${dayIndex}`;
  const warmupEntries = sessionType
    ? templates.warmup.map((slot) => createEntryFromSlot(slot, `${prefix}-wu`, allExercises))
    : [];
  const slots = sessionType ? getSessionSlots(templates, sessionType, weekNumber) : [];
  const mainEntries = slots.map((slot) => createEntryFromSlot(slot, prefix, allExercises));
  return {
    id: prefix,
    dayIndex,
    sessionType: sessionType ?? 'A',
    zone,
    ...(sessionType ? {} : { free: true }),
    entries: [...warmupEntries, ...mainEntries],
    pain: {
      during: null,
      after24h: null,
      summary: '',
    },
    completed: false,
    warmupInitialized: true,
  };
}

/**
 * Ensures legacy saved training days (created when WU was week-level) receive
 * their own per-session WU entries without losing any previously selected WU data.
 */
export function ensureDayWarmupEntries(
  day: TrainingDay,
  weekNumber: number,
  legacyWeekWarmup: ExerciseEntry[],
  templates: SessionTemplates,
  allExercises: Exercise[]
): TrainingDay {
  if (day.warmupInitialized || day.entries.some(isWarmupEntry)) {
    return day.warmupInitialized ? day : { ...day, warmupInitialized: true };
  }

  const prefix = `w${weekNumber}-d${day.dayIndex}-wu`;
  let seededWarmup: ExerciseEntry[];

  if (legacyWeekWarmup.length > 0) {
    seededWarmup = legacyWeekWarmup.map((wu, idx) => ({
      ...wu,
      id: `${prefix}-${idx}-${wu.slotId ?? 'legacy'}`,
      blockCode: wu.blockCode || 'WU',
      optional: true,
      completed: day.dayIndex === 1 ? wu.completed : false,
      completedSets:
        day.dayIndex === 1
          ? [...wu.completedSets]
          : wu.completedSets.map(() => false),
      notes: day.dayIndex === 1 ? wu.notes : '',
    }));
  } else {
    seededWarmup = templates.warmup.map((slot) =>
      createEntryFromSlot(slot, prefix, allExercises)
    );
  }

  return {
    ...day,
    entries: [...seededWarmup, ...day.entries],
    warmupInitialized: true,
  };
}

export function buildWeekPlan(
  weekNumber: number,
  settings: ProgramSettings,
  zone: BodyZone,
  templates: SessionTemplates,
  allExercises: Exercise[]
): WeekPlan {
  const sessionTypes = getWeekSessionTypes(
    weekNumber,
    settings.startWeek,
    settings.startPattern,
    zone
  );
  return {
    weekNumber,
    warmup: templates.warmup.map((slot) =>
      createEntryFromSlot(slot, `w${weekNumber}-wu`, allExercises)
    ),
    warmupCollapsed: false,
    days: [
      createTrainingDay(weekNumber, 1, sessionTypes[0], zone, templates, allExercises),
      createTrainingDay(weekNumber, 2, sessionTypes[1], zone, templates, allExercises),
      createTrainingDay(weekNumber, 3, sessionTypes[2], zone, templates, allExercises),
    ],
  };
}

export function buildAll16Weeks(
  settings: ProgramSettings,
  zone: BodyZone,
  templates: SessionTemplates,
  allExercises: Exercise[]
): WeekPlan[] {
  return Array.from({ length: 16 }, (_, idx) =>
    buildWeekPlan(idx + 1, settings, zone, templates, allExercises)
  );
}

export function buildInitialSteps(): Record<number, StepWeekRecord> {
  const steps: Record<number, StepWeekRecord> = {};
  for (let w = 1; w <= 16; w++) {
    steps[w] = { days: [null, null, null, null, null, null, null] };
  }
  return steps;
}

/** Retourne le lundi de la semaine courante au format ISO YYYY-MM-DD */
export function getCurrentMondayISO(): string {
  const now = new Date();
  const day = now.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
  const y = monday.getFullYear();
  const m = String(monday.getMonth() + 1).padStart(2, '0');
  const d = String(monday.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Calcule les dates début et fin (format français court) d'une semaine par rapport à startWeek & startDate */
export function getWeekDateRange(
  weekNumber: number,
  startWeek: number,
  startDateISO: string
): { start: Date; end: Date; label: string } {
  const [y, m, d] = startDateISO.split('-').map((n) => parseInt(n, 10));
  const base = !isNaN(y) && !isNaN(m) && !isNaN(d) ? new Date(y, m - 1, d) : new Date();
  const weekDiff = weekNumber - startWeek;
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate() + weekDiff * 7);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);

  const fmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
  return {
    start,
    end,
    label: `${fmt.format(start)} – ${fmt.format(end)}`,
  };
}

/** Un jour libre sans exercice ne compte pas dans les séances de la semaine */
export function isPlannedDay(day: TrainingDay): boolean {
  return !day.free || day.entries.length > 0;
}

/** Vrai si toutes les séances prévues ou ajoutées de la semaine sont validées */
export function isWeekCompleted(week: WeekPlan): boolean {
  const planned = week.days.filter(isPlannedDay);
  return planned.length > 0 && planned.every((d) => d.completed);
}

/** Semaine sur laquelle ouvrir le programme : celle qui suit la dernière semaine terminée */
export function getCurrentWeekNumber(weeks: WeekPlan[], startWeek: number): number {
  const lastCompleted = Math.max(
    startWeek - 1,
    ...weeks
      .filter((w) => w.weekNumber >= startWeek && isWeekCompleted(w))
      .map((w) => w.weekNumber)
  );
  return Math.min(lastCompleted + 1, 16);
}

/** Premier numéro libre pour une séance ajoutée ; null si la semaine compte déjà 7 jours */
export function nextExtraDayIndex(days: TrainingDay[]): DayIndex | null {
  return ([4, 5, 6, 7] as const).find((i) => !days.some((d) => d.dayIndex === i)) ?? null;
}

/** Vrai si la séance a été commencée ou notée (choisir un exercice ne suffit pas) */
export function isDayStarted(day: TrainingDay): boolean {
  return (
    day.completed ||
    day.pain.during !== null ||
    day.pain.after24h !== null ||
    day.pain.summary.trim() !== '' ||
    day.entries.some(
      (e) => e.completed || e.completedSets.some(Boolean) || e.notes.trim() !== ''
    )
  );
}

/** Détermine si un jour ou une semaine contient déjà des saisies/validations de l'utilisateur */
export function isDayTouched(day: TrainingDay): boolean {
  if (day.completed) return true;
  if (day.pain.during !== null || day.pain.after24h !== null || day.pain.summary.trim() !== '') {
    return true;
  }
  return day.entries.some(
    (e) =>
      e.completed ||
      e.completedSets.some(Boolean) ||
      e.exerciseId !== null ||
      e.customExerciseName.trim() !== '' ||
      e.notes.trim() !== ''
  );
}

export function isWeekTouched(week: WeekPlan): boolean {
  const wuTouched = week.warmup.some(
    (e) =>
      e.completed ||
      e.completedSets.some(Boolean) ||
      e.exerciseId !== null ||
      e.customExerciseName.trim() !== '' ||
      e.notes.trim() !== ''
  );
  return wuTouched || week.days.some(isDayTouched);
}
