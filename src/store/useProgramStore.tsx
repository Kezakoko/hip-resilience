import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { OFFICIAL_CATEGORIES, OFFICIAL_EXERCISES, ZONE_BY_ID } from '../data/exercises';
import { formatFrenchSessionDate } from '../data/rpeScale';
import {
  buildAll16Weeks,
  buildInitialSteps,
  createTrainingDay,
  ensureDayWarmupEntries,
  getCurrentMondayISO,
  getWeekSessionTypes,
  getZoneTemplates,
  isDayStarted,
  nextExtraDayIndex,
  isDayTouched,
  OFFICIAL_TEMPLATES,
  parseSetCount,
  resizeCompletedSets,
} from '../data/templates';
import {
  auth,
  buildFirestoreErrorInfo,
  db,
  isEmbeddedWebview,
  OperationType,
  signInWithGooglePopup,
  signOutGoogle,
} from '../firebase';
import type {
  ChronoRpeDraft,
  ChronoRpeEntry,
  ChronoRpeSavedSession,
  ChronoSport,
  Exercise,
  ExerciseCategory,
  ExerciseEntry,
  ExerciseOverride,
  GoalReflections,
  PainLog,
  BodyZone,
  DayIndex,
  ProgramSettings,
  ProgramState,
  SessionTemplates,
  SessionType,
  TemplateSlot,
  TimerLaunchRequest,
  TrainingDay,
  WeekPlan,
} from '../types/program';

export interface ExerciseHistoryRecord {
  weekNumber: number;
  dayIndex: DayIndex | 'WU';
  sessionType: SessionType | 'WU';
  sets: string;
  goal: string;
  rest: string;
  notes: string;
  completedSets: number;
  totalSets: number;
  completed: boolean;
  painDuring?: number | null;
  painAfter24h?: number | null;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'navy' | 'ok' | 'warn';
}

export type SyncStatus = 'idle' | 'loading' | 'syncing' | 'synced' | 'unsaved' | 'error';

export function createDefaultChronoRpeDraft(): ChronoRpeDraft {
  return {
    sessionTitle: '',
    sport: 'running',
    sessionDate: formatFrenchSessionDate(),
    accumulatedMs: 0,
    entries: [],
    soundEnabled: true,
  };
}

function createInitialState(zone: BodyZone = 'hip'): ProgramState {
  const settings: ProgramSettings = {
    startWeek: 1,
    startDate: getCurrentMondayISO(),
    startPattern: 'A-B-A',
    showArchivedWeeks: false,
    hideOptionalBlocks: false,
    weekViewMode: '2w',
    dailyStepGoal: 8000,
  };

  return {
    version: 1,
    settings,
    customCategories: [],
    customExercises: [],
    exerciseOverrides: {},
    exerciseVideoOverrides: {},
    programZone: zone,
    zoneTemplates: {},
    weeks: buildAll16Weeks(settings, zone, OFFICIAL_TEMPLATES[zone], OFFICIAL_EXERCISES),
    reflections: {
      goals: '',
      barriers: '',
      commitments: '',
      weeklyCheckins: {},
      stepsPreProgram: '',
      stepsMidProgram: '',
      stepsPostProgram: '',
    },
    steps: buildInitialSteps(),
    chronoRpeDraft: createDefaultChronoRpeDraft(),
  };
}

function safeParseJSON<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const TEMPLATES_JSON_LIMIT = 19900;

/**
 * Programme en cours et modèles, dans le champ templatesJson existant (les règles Firestore
 * n'acceptent pas de nouveau champ). Les modèles de la hanche restent à la racine, comme avant.
 */
function serializeTemplates(state: Pick<ProgramState, 'programZone' | 'zoneTemplates'>): string {
  const { hip, ...zones } = state.zoneTemplates;
  return JSON.stringify({ ...hip, programZone: state.programZone, zones });
}

function readTemplates(
  raw: unknown
): Pick<ProgramState, 'programZone' | 'zoneTemplates'> {
  const data = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<SessionTemplates> & {
    programZone?: string;
    zones?: Partial<Record<BodyZone, SessionTemplates>>;
  };
  const zoneTemplates: ProgramState['zoneTemplates'] = {};
  if (data.warmup || data.sessionA || data.sessionB) {
    zoneTemplates.hip = {
      warmup: data.warmup ?? OFFICIAL_TEMPLATES.hip.warmup,
      sessionA: data.sessionA ?? OFFICIAL_TEMPLATES.hip.sessionA,
      sessionB: data.sessionB ?? OFFICIAL_TEMPLATES.hip.sessionB,
    };
  }
  for (const zone of ['knee', 'ankle', 'low_back', 'foot'] as const) {
    const saved = data.zones?.[zone];
    if (saved) zoneTemplates[zone] = { ...OFFICIAL_TEMPLATES[zone], ...saved };
  }
  return { programZone: readZone(data.programZone), zoneTemplates };
}

function readZone(value: unknown): BodyZone {
  return typeof value === 'string' && Object.hasOwn(ZONE_BY_ID, value) ? (value as BodyZone) : 'hip';
}

/** Séance prévue par le programme en cours pour ce jour */
function buildScheduledDay(
  state: ProgramState,
  weekNumber: number,
  dayIndex: DayIndex,
  allExercises: Exercise[]
): TrainingDay {
  const type = getWeekSessionTypes(
    weekNumber,
    state.settings.startWeek,
    state.settings.startPattern,
    state.programZone
  )[dayIndex - 1];
  return createTrainingDay(
    weekNumber,
    dayIndex,
    type,
    state.programZone,
    getZoneTemplates(state.zoneTemplates, state.programZone),
    allExercises
  );
}

function sameSession(a: TrainingDay, b: TrainingDay): boolean {
  return (
    a.sessionType === b.sessionType &&
    (a.zone ?? 'hip') === (b.zone ?? 'hip') &&
    Boolean(a.free) === Boolean(b.free)
  );
}

function weekLogDocId(uid: string, weekNumber: number): string {
  return `${uid}_w${weekNumber}`;
}

export interface AddRowOptions {
  blockGroup?: 'WU' | 'A' | 'B' | 'C';
  blockCode?: string;
  categoryId?: string;
  optional?: boolean;
  exerciseId?: string | null;
}

/** Retourne le prochain code de bloc disponible (ex. B1 si B1 supprimé, sinon B2, A4, C1, WU) */
export function computeNextBlockCode(
  entries: Pick<ExerciseEntry, 'blockCode'>[],
  group: 'WU' | 'A' | 'B' | 'C'
): string {
  if (group === 'WU') return 'WU';
  const existing = new Set(entries.map((e) => e.blockCode.toUpperCase()));
  for (let i = 1; i <= 20; i++) {
    const candidate = `${group}${i}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `${group}${entries.length + 1}`;
}

interface ProgramStoreContextValue {
  state: ProgramState;
  allCategories: ExerciseCategory[];
  /** Exercices visibles (officiels personnalisés non masqués + exercices créés) */
  allExercises: Exercise[];
  /** Tous les exercices y compris les exercices officiels masqués (pour Base & Critères) */
  allExercisesIncludingHidden: Exercise[];
  hiddenOfficialCount: number;
  getExerciseById: (id: string | null) => Exercise | undefined;
  getCategoryById: (id: string) => ExerciseCategory | undefined;

  // Auth & Cloud Sync state
  user: User | null;
  authReady: boolean;
  syncStatus: SyncStatus;
  lastSavedAt: Date | null;
  hasUnsavedChanges: boolean;
  authError: string | null;
  syncError: string | null;
  needsExternalBrowserForAuth: boolean;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  savePendingChanges: () => Promise<void>;
  dismissAuthPrompt: () => void;

  toast: ToastMessage | null;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  timerRequest: TimerLaunchRequest | null;
  launchTimer: (mode: 'countdown' | 'bilateral', seconds: number, label: string) => void;

  // Settings
  updateSettings: (patch: Partial<ProgramSettings>) => void;

  // Warmup & Day entries
  toggleWarmupCollapsed: (weekNumber: number) => void;
  updateEntry: (
    weekNumber: number,
    target: 'WU' | DayIndex,
    entryId: string,
    patch: Partial<ExerciseEntry>,
    immediateAuth?: boolean
  ) => void;
  selectExerciseForEntry: (
    weekNumber: number,
    target: 'WU' | DayIndex,
    entryId: string,
    exerciseId: string | null
  ) => void;
  setCustomExerciseNameForEntry: (
    weekNumber: number,
    target: 'WU' | DayIndex,
    entryId: string,
    name: string
  ) => void;
  toggleSetCheck: (
    weekNumber: number,
    target: 'WU' | DayIndex,
    entryId: string,
    setIndex: number
  ) => void;
  toggleEntryCompleted: (
    weekNumber: number,
    target: 'WU' | DayIndex,
    entryId: string
  ) => void;
  addRowToDay: (
    weekNumber: number,
    target: 'WU' | DayIndex,
    options?: AddRowOptions
  ) => void;
  removeRowFromDay: (
    weekNumber: number,
    target: 'WU' | DayIndex,
    entryId: string
  ) => void;

  // Day-level actions
  updateDayPain: (
    weekNumber: number,
    dayIndex: DayIndex,
    patch: Partial<PainLog>,
    immediateAuth?: boolean
  ) => void;
  toggleDayCompleted: (weekNumber: number, dayIndex: DayIndex) => void;
  duplicateFromPreviousSession: (weekNumber: number, dayIndex: DayIndex) => void;
  resetDayToTemplate: (weekNumber: number, dayIndex: DayIndex) => void;
  getExerciseHistory: (
    exerciseId: string | null,
    customName: string,
    beforeWeek: number,
    beforeTarget: 'WU' | DayIndex
  ) => ExerciseHistoryRecord[];

  // Templates
  setProgramZone: (zone: BodyZone, replaceFilled: boolean) => void;
  setDaySession: (
    weekNumber: number,
    dayIndex: DayIndex,
    session: { zone: BodyZone; sessionType: SessionType } | null,
    repeat: boolean
  ) => void;
  addExtraDay: (
    weekNumber: number,
    session: { zone: BodyZone; sessionType: SessionType }
  ) => void;
  removeExtraDay: (weekNumber: number, dayIndex: DayIndex) => void;
  updateTemplateSlots: (zone: BodyZone, scope: keyof SessionTemplates, slots: TemplateSlot[]) => void;
  resetTemplatesToOfficial: (zone: BodyZone) => void;
  countTouchedDays: (zone: BodyZone, fromWeek: number, toWeek: number) => number;
  applyTemplatesToRange: (
    zone: BodyZone,
    fromWeek: number,
    toWeek: number,
    overwriteTouched: boolean
  ) => void;

  // Database & 100% Exercise Customization
  addCustomExercise: (exercise: Omit<Exercise, 'id' | 'isCustom'>) => Exercise;
  updateCustomExercise: (exercise: Exercise) => void;
  deleteCustomExercise: (exerciseId: string) => void;
  updateAnyExercise: (
    exerciseId: string,
    patch: ExerciseOverride,
    propagateToUncompleted?: boolean
  ) => void;
  resetOfficialExercise: (exerciseId: string) => void;
  toggleHideOfficialExercise: (exerciseId: string) => void;
  addCustomCategory: (category: Omit<ExerciseCategory, 'id'>) => ExerciseCategory;
  setExerciseVideoOverride: (exerciseId: string, url: string) => void;
  setExerciseAdditionalInfo: (exerciseId: string, info: string) => void;

  // ChronoRPE (Vélo & Course à pied)
  chronoRpeSavedSessions: ChronoRpeSavedSession[];
  updateChronoRpeDraft: (
    patch: Partial<ChronoRpeDraft>,
    options?: { immediate?: boolean; promptSignIn?: boolean }
  ) => void;
  saveChronoRpeSession: (payload: {
    sessionTitle: string;
    sport: ChronoSport;
    sessionDate: string;
    totalMs: number;
    entries: ChronoRpeEntry[];
  }) => Promise<boolean>;
  deleteChronoRpeSession: (sessionId: string) => Promise<void>;

  // Backup / Import / Reset
  importJSONString: (raw: string) => { ok: boolean; error?: string };
  resetAllProgramData: () => void;
}

const ProgramStoreContext = createContext<ProgramStoreContextValue | null>(null);

const OFFICIAL_IDS = new Set(OFFICIAL_EXERCISES.map((e) => e.id));

export const ProgramStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setReactState] = useState<ProgramState>(() => createInitialState());
  const stateRef = useRef<ProgramState>(state);
  const setState = useCallback(
    (updater: ProgramState | ((prev: ProgramState) => ProgramState)) => {
      const next =
        typeof updater === 'function'
          ? (updater as (prev: ProgramState) => ProgramState)(stateRef.current)
          : updater;
      stateRef.current = next;
      setReactState(next);
    },
    []
  );

  const [chronoRpeSavedSessions, setChronoRpeSavedSessions] = useState<ChronoRpeSavedSession[]>([]);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [needsExternalBrowserForAuth, setNeedsExternalBrowserForAuth] = useState(false);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [timerRequest, setTimerRequest] = useState<TimerLaunchRequest | null>(null);

  const programCreatedAtRef = useRef<Timestamp | null>(null);
  const weekCreatedAtRef = useRef<Record<number, Timestamp | null>>({});

  const dirtyProgramRef = useRef<boolean>(false);
  const dirtyWeeksRef = useRef<Set<number>>(new Set());
  const isFlushingRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<number | null>(null);
  const signInInFlightRef = useRef<Promise<User | null> | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'navy') => {
    const id = String(Date.now());
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3600);
  }, []);

  const launchTimer = useCallback(
    (mode: 'countdown' | 'bilateral', seconds: number, label: string) => {
      setTimerRequest({ mode, seconds, label, nonce: Date.now() });
    },
    []
  );

  const buildProgramDocPayload = (uid: string, current: ProgramState, createdAtValue: unknown) => ({
    ownerId: uid,
    version: 1,
    settings: {
      startWeek: Math.min(16, Math.max(1, Math.round(current.settings.startWeek))),
      startDate: /^\d{4}-\d{2}-\d{2}$/.test(current.settings.startDate)
        ? current.settings.startDate
        : getCurrentMondayISO(),
      startPattern: current.settings.startPattern === 'B-A-B' ? 'B-A-B' : 'A-B-A',
      showArchivedWeeks: Boolean(current.settings.showArchivedWeeks),
      hideOptionalBlocks: Boolean(current.settings.hideOptionalBlocks),
      weekViewMode: current.settings.weekViewMode === '1w' ? '1w' : '2w',
      dailyStepGoal: Math.min(
        100000,
        Math.max(500, Math.round(current.settings.dailyStepGoal || 8000))
      ),
    },
    templatesJson: serializeTemplates(current).slice(0, TEMPLATES_JSON_LIMIT),
    customCategoriesJson: JSON.stringify(current.customCategories).slice(0, 9900),
    customExercisesJson: JSON.stringify(current.customExercises).slice(0, 39900),
    exerciseOverridesJson: JSON.stringify(current.exerciseOverrides).slice(0, 59900),
    videoOverridesJson: JSON.stringify(current.exerciseVideoOverrides).slice(0, 14900),
    reflectionsJson: JSON.stringify(current.reflections).slice(0, 39900),
    stepsJson: JSON.stringify(current.steps).slice(0, 9900),
    chronoRpeDraftJson: JSON.stringify(current.chronoRpeDraft).slice(0, 39900),
    createdAt: createdAtValue,
    updatedAt: serverTimestamp(),
  });

  const flushDirtyToFirestore = useCallback(async (uid: string, snapshot?: ProgramState) => {
    if (isFlushingRef.current) return;
    isFlushingRef.current = true;
    let firstPassSnapshot = snapshot;

    try {
      while (dirtyProgramRef.current || dirtyWeeksRef.current.size > 0) {
        if (auth.currentUser?.uid !== uid) break;

        const current = firstPassSnapshot ?? stateRef.current;
        firstPassSnapshot = undefined;
        const writeProgram = dirtyProgramRef.current;
        const weeksToWrite = Array.from(dirtyWeeksRef.current);

        dirtyProgramRef.current = false;
        dirtyWeeksRef.current.clear();

        setSyncStatus('syncing');
        setSyncError(null);

        try {
          const batch = writeBatch(db);

          if (writeProgram) {
            const progRef = doc(db, 'programs', uid);
            if (!programCreatedAtRef.current) {
              const existingProg = await getDoc(progRef);
              if (existingProg.exists()) {
                const ts = existingProg.data().createdAt;
                if (ts instanceof Timestamp) {
                  programCreatedAtRef.current = ts;
                }
              }
            }
            const createdAtValue = programCreatedAtRef.current ?? serverTimestamp();
            batch.set(progRef, buildProgramDocPayload(uid, current, createdAtValue));
          }

          for (const wn of weeksToWrite) {
            const wk = current.weeks.find((w) => w.weekNumber === wn);
            if (!wk) continue;
            const wkRef = doc(db, 'weekLogs', weekLogDocId(uid, wn));
            if (!weekCreatedAtRef.current[wn]) {
              const existingWk = await getDoc(wkRef);
              if (existingWk.exists()) {
                const ts = existingWk.data().createdAt;
                if (ts instanceof Timestamp) {
                  weekCreatedAtRef.current[wn] = ts;
                }
              }
            }
            const createdAtValue = weekCreatedAtRef.current[wn] ?? serverTimestamp();
            // Les règles Firestore limitent ce compteur à 3, même avec des séances ajoutées
            const completedSessions = Math.min(3, wk.days.filter((d) => d.completed).length);
            batch.set(wkRef, {
              ownerId: uid,
              weekNumber: wn,
              warmupCollapsed: Boolean(wk.warmupCollapsed),
              warmupJson: JSON.stringify(wk.warmup).slice(0, 19900),
              daysJson: JSON.stringify(wk.days).slice(0, 59900),
              completedSessions,
              createdAt: createdAtValue,
              updatedAt: serverTimestamp(),
            });
          }

          await batch.commit();
          if (!dirtyProgramRef.current && dirtyWeeksRef.current.size === 0) {
            setSyncStatus('synced');
            setHasUnsavedChanges(false);
            setLastSavedAt(new Date());
          }
        } catch (err) {
          if (writeProgram) dirtyProgramRef.current = true;
          for (const wn of weeksToWrite) dirtyWeeksRef.current.add(wn);

          const targetPath = writeProgram
            ? `programs/${uid}`
            : `weekLogs/${weekLogDocId(uid, weeksToWrite[0] ?? 1)}`;
          const info = buildFirestoreErrorInfo(err, OperationType.WRITE, targetPath);
          console.error('Firestore Error: ', JSON.stringify(info));
          setSyncStatus('error');
          setHasUnsavedChanges(true);
          setSyncError(
            `Erreur d’enregistrement (${info.error}). Vérifiez votre connexion ou reconnectez-vous.`
          );
          break;
        }
      }
    } finally {
      isFlushingRef.current = false;
    }
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    if (signInInFlightRef.current) return signInInFlightRef.current;

    setAuthError(null);
    const promise = (async () => {
      const res = await signInWithGooglePopup();
      if (res.user) {
        setNeedsExternalBrowserForAuth(false);
        setAuthError(null);
        if (dirtyProgramRef.current || dirtyWeeksRef.current.size > 0) {
          await flushDirtyToFirestore(res.user.uid);
        }
        showToast(`Connecté en tant que ${res.user.displayName || res.user.email}`, 'ok');
        return res.user;
      }

      if (res.needsExternalBrowser) {
        setNeedsExternalBrowserForAuth(true);
        setAuthError(
          isEmbeddedWebview()
            ? 'La fenêtre de connexion Google nécessite d’ouvrir l’application dans un onglet navigateur complet.'
            : 'La fenêtre de connexion Google a été bloquée ou fermée. Autorisez les popups ou ouvrez dans un nouvel onglet.'
        );
      } else if (res.errorMessage) {
        setAuthError(res.errorMessage);
      }
      return null;
    })();

    signInInFlightRef.current = promise;
    try {
      return await promise;
    } finally {
      signInInFlightRef.current = null;
    }
  }, [flushDirtyToFirestore, showToast]);

  const signOutUser = useCallback(async () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    dirtyProgramRef.current = false;
    dirtyWeeksRef.current.clear();
    programCreatedAtRef.current = null;
    weekCreatedAtRef.current = {};
    await signOutGoogle();
    setState(createInitialState());
    setChronoRpeSavedSessions([]);
    setSyncStatus('idle');
    setHasUnsavedChanges(false);
    setLastSavedAt(null);
    setSyncError(null);
    showToast('Vous êtes déconnecté.', 'navy');
  }, [showToast]);

  const dismissAuthPrompt = useCallback(() => {
    setNeedsExternalBrowserForAuth(false);
    setAuthError(null);
  }, []);

  const scheduleSync = useCallback(
    (opts: { program?: boolean; weeks?: number[]; immediate?: boolean; promptSignIn?: boolean }) => {
      if (opts.program) dirtyProgramRef.current = true;
      if (opts.weeks) {
        for (const wn of opts.weeks) dirtyWeeksRef.current.add(wn);
      }

      const currentUser = auth.currentUser;
      if (!currentUser) {
        setHasUnsavedChanges(true);
        setSyncStatus('unsaved');
        if (opts.promptSignIn) {
          void signInWithGoogle();
        }
        return;
      }

      setHasUnsavedChanges(true);
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      if (opts.immediate) {
        void flushDirtyToFirestore(currentUser.uid);
      } else {
        debounceTimerRef.current = window.setTimeout(() => {
          debounceTimerRef.current = null;
          if (auth.currentUser) {
            void flushDirtyToFirestore(auth.currentUser.uid);
          }
        }, 650);
      }
    },
    [flushDirtyToFirestore, signInWithGoogle]
  );

  const savePendingChanges = useCallback(async () => {
    const u = auth.currentUser ?? (await signInWithGoogle());
    if (!u) return;
    if (!dirtyProgramRef.current && dirtyWeeksRef.current.size === 0) {
      dirtyProgramRef.current = true;
    }
    await flushDirtyToFirestore(u.uid);
  }, [flushDirtyToFirestore, signInWithGoogle]);

  // Auth & scoped Firestore listeners (ONLY attached when signed in)
  useEffect(() => {
    let unsubProgram: Unsubscribe | null = null;
    let unsubWeeks: Unsubscribe | null = null;
    let unsubChrono: Unsubscribe | null = null;

    const cleanupListeners = () => {
      unsubProgram?.();
      unsubProgram = null;
      unsubWeeks?.();
      unsubWeeks = null;
      unsubChrono?.();
      unsubChrono = null;
    };

    const unsubAuth = onAuthStateChanged(auth, (u) => {
      cleanupListeners();
      setUser(u);
      setAuthReady(true);

      if (!u) {
        programCreatedAtRef.current = null;
        weekCreatedAtRef.current = {};
        setChronoRpeSavedSessions([]);
        return;
      }

      setSyncStatus('loading');
      setSyncError(null);

      // 1. /programs/{uid}
      const progRef = doc(db, 'programs', u.uid);
      unsubProgram = onSnapshot(
        progRef,
        (snap) => {
          if (!snap.exists()) {
            programCreatedAtRef.current = null;
            if (dirtyProgramRef.current || dirtyWeeksRef.current.size > 0) {
              void flushDirtyToFirestore(u.uid);
            } else {
              const init = stateRef.current;
              void setDoc(progRef, buildProgramDocPayload(u.uid, init, serverTimestamp())).catch(
                (err) => {
                  const info = buildFirestoreErrorInfo(
                    err,
                    OperationType.CREATE,
                    `programs/${u.uid}`
                  );
                  console.error('Firestore Error: ', JSON.stringify(info));
                  setSyncStatus('error');
                  setSyncError(`Impossible d’initialiser votre profil (${info.error}).`);
                }
              );
            }
            return;
          }

          const data = snap.data();
          if (data.createdAt instanceof Timestamp) {
            programCreatedAtRef.current = data.createdAt;
          }

          if (dirtyProgramRef.current || isFlushingRef.current || snap.metadata.hasPendingWrites) {
            return;
          }

          const base = createInitialState();
          const loadedSettings: ProgramSettings = {
            ...base.settings,
            ...(typeof data.settings === 'object' && data.settings !== null ? data.settings : {}),
          };
          const loadedTemplates = readTemplates(safeParseJSON<unknown>(data.templatesJson, {}));
          const loadedCustomCategories = safeParseJSON<ExerciseCategory[]>(
            data.customCategoriesJson,
            []
          );
          const loadedCustomExercises = safeParseJSON<Exercise[]>(
            data.customExercisesJson,
            []
          );
          const loadedExerciseOverrides = safeParseJSON<Record<string, ExerciseOverride>>(
            data.exerciseOverridesJson,
            {}
          );
          const loadedVideoOverrides = safeParseJSON<Record<string, string>>(
            data.videoOverridesJson,
            {}
          );
          const loadedReflections = {
            ...base.reflections,
            ...safeParseJSON<Partial<GoalReflections>>(data.reflectionsJson, {}),
          };
          const loadedSteps = {
            ...base.steps,
            ...safeParseJSON<ProgramState['steps']>(data.stepsJson, {}),
          };
          const loadedChronoDraft: ChronoRpeDraft = {
            ...base.chronoRpeDraft,
            ...safeParseJSON<Partial<ChronoRpeDraft>>(data.chronoRpeDraftJson, {}),
          };

          setState((prev) => ({
            ...prev,
            version: typeof data.version === 'number' ? data.version : 1,
            settings: loadedSettings,
            ...loadedTemplates,
            customCategories: loadedCustomCategories,
            customExercises: loadedCustomExercises,
            exerciseOverrides: loadedExerciseOverrides,
            exerciseVideoOverrides: loadedVideoOverrides,
            reflections: loadedReflections,
            steps: loadedSteps,
            chronoRpeDraft: loadedChronoDraft,
          }));

          setSyncStatus('synced');
          setLastSavedAt(new Date());
        },
        (err) => {
          const info = buildFirestoreErrorInfo(err, OperationType.GET, `programs/${u.uid}`);
          console.error('Firestore Error: ', JSON.stringify(info));
          setSyncStatus('error');
          setSyncError(`Erreur de lecture du profil (${info.error}).`);
        }
      );

      // 2. /weekLogs where ownerId == u.uid
      const weeksQuery = query(
        collection(db, 'weekLogs'),
        where('ownerId', '==', u.uid)
      );
      unsubWeeks = onSnapshot(
        weeksQuery,
        (snap) => {
          const updatesByWeek = new Map<number, WeekPlan>();
          snap.forEach((docSnap) => {
            const data = docSnap.data();
            const wn = typeof data.weekNumber === 'number' ? data.weekNumber : 0;
            if (wn < 1 || wn > 16) return;
            if (data.createdAt instanceof Timestamp) {
              weekCreatedAtRef.current[wn] = data.createdAt;
            }
            if (
              dirtyWeeksRef.current.has(wn) ||
              isFlushingRef.current ||
              docSnap.metadata.hasPendingWrites
            ) {
              return;
            }

            const existingWeek = stateRef.current.weeks.find((w) => w.weekNumber === wn);
            if (!existingWeek) return;
            const warmup = safeParseJSON<ExerciseEntry[]>(data.warmupJson, existingWeek.warmup);
            const rawDays = safeParseJSON<WeekPlan['days']>(data.daysJson, existingWeek.days);
            const currentState = stateRef.current;
            const seededDays = rawDays.map((day) =>
              ensureDayWarmupEntries(
                day,
                wn,
                warmup,
                getZoneTemplates(currentState.zoneTemplates, day.zone ?? 'hip'),
                [...OFFICIAL_EXERCISES, ...currentState.customExercises]
              )
            ) as WeekPlan['days'];
            updatesByWeek.set(wn, {
              weekNumber: wn,
              warmup,
              warmupCollapsed: Boolean(data.warmupCollapsed),
              days: seededDays,
            });
          });

          if (updatesByWeek.size > 0) {
            setState((prev) => ({
              ...prev,
              weeks: prev.weeks.map((w) => updatesByWeek.get(w.weekNumber) ?? w),
            }));
          }

          if (dirtyProgramRef.current || dirtyWeeksRef.current.size > 0) {
            void flushDirtyToFirestore(u.uid);
          } else {
            setSyncStatus('synced');
          }
        },
        (err) => {
          const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'weekLogs');
          console.error('Firestore Error: ', JSON.stringify(info));
          setSyncStatus('error');
          setSyncError(`Erreur de lecture des semaines (${info.error}).`);
        }
      );

      // 3. /chronoRpeSessions where ownerId == u.uid
      const chronoQuery = query(
        collection(db, 'chronoRpeSessions'),
        where('ownerId', '==', u.uid)
      );
      unsubChrono = onSnapshot(
        chronoQuery,
        (snap) => {
          const list: ChronoRpeSavedSession[] = [];
          snap.forEach((docSnap) => {
            const data = docSnap.data();
            const createdMs =
              data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : Date.now();
            list.push({
              id: docSnap.id,
              ownerId: String(data.ownerId ?? u.uid),
              sessionTitle: String(data.sessionTitle ?? ''),
              sport: data.sport === 'cycling' ? 'cycling' : 'running',
              sessionDate: String(data.sessionDate ?? ''),
              totalMs: typeof data.totalMs === 'number' ? data.totalMs : 0,
              entries: safeParseJSON<ChronoRpeEntry[]>(data.entriesJson, []),
              createdAtMs: createdMs,
            });
          });
          list.sort((a, b) => b.createdAtMs - a.createdAtMs);
          setChronoRpeSavedSessions(list);
        },
        (err) => {
          const info = buildFirestoreErrorInfo(err, OperationType.LIST, 'chronoRpeSessions');
          console.error('Firestore Error: ', JSON.stringify(info));
        }
      );
    });

    return () => {
      cleanupListeners();
      unsubAuth();
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [flushDirtyToFirestore]);

  const allCategories = useMemo<ExerciseCategory[]>(
    () => [...OFFICIAL_CATEGORIES, ...state.customCategories],
    [state.customCategories]
  );

  // Merge official exercises with full user overrides + legacy videoOverrides
  const allExercisesIncludingHidden = useMemo<Exercise[]>(() => {
    const mergedOfficial = OFFICIAL_EXERCISES.map((ex) => {
      const ov = state.exerciseOverrides[ex.id];
      const legacyVideo = state.exerciseVideoOverrides[ex.id];
      if (!ov && legacyVideo === undefined) return ex;
      const merged: Exercise = {
        ...ex,
        ...(legacyVideo !== undefined ? { customVideoUrl: legacyVideo } : {}),
        ...(ov ?? {}),
        id: ex.id,
        isCustom: false,
        isModifiedOfficial: Boolean(ov && Object.keys(ov).length > 0),
      };
      return merged;
    });
    return [...mergedOfficial, ...state.customExercises];
  }, [state.customExercises, state.exerciseOverrides, state.exerciseVideoOverrides]);

  const hiddenOfficialCount = useMemo(
    () => allExercisesIncludingHidden.filter((e) => !e.isCustom && e.hidden).length,
    [allExercisesIncludingHidden]
  );

  const allExercises = useMemo<Exercise[]>(
    () => allExercisesIncludingHidden.filter((e) => !e.hidden),
    [allExercisesIncludingHidden]
  );

  const exerciseMap = useMemo(
    () => new Map(allExercisesIncludingHidden.map((e) => [e.id, e])),
    [allExercisesIncludingHidden]
  );

  const categoryMap = useMemo(
    () => new Map(allCategories.map((c) => [c.id, c])),
    [allCategories]
  );

  const getExerciseById = useCallback(
    (id: string | null) => (id ? exerciseMap.get(id) : undefined),
    [exerciseMap]
  );

  const getCategoryById = useCallback(
    (id: string) => categoryMap.get(id),
    [categoryMap]
  );

  const updateSettings = useCallback(
    (patch: Partial<ProgramSettings>) => {
      const changedWeeks: number[] = [];
      setState((prev) => {
        const nextSettings: ProgramSettings = { ...prev.settings, ...patch };
        const scheduleChanged =
          patch.startWeek !== undefined || patch.startPattern !== undefined;

        if (!scheduleChanged) {
          return { ...prev, settings: nextSettings };
        }

        const nextState = { ...prev, settings: nextSettings };
        const nextWeeks = prev.weeks.map((week) => {
          let weekChanged = false;
          const nextDays = week.days.map((day) => {
            if (day.customSession || isDayTouched(day)) return day;
            const scheduled = buildScheduledDay(
              nextState,
              week.weekNumber,
              day.dayIndex,
              allExercises
            );
            if (sameSession(day, scheduled)) return day;
            weekChanged = true;
            return scheduled;
          }) as WeekPlan['days'];

          if (weekChanged) changedWeeks.push(week.weekNumber);
          return weekChanged ? { ...week, days: nextDays } : week;
        });

        return {
          ...prev,
          settings: nextSettings,
          weeks: nextWeeks,
        };
      });

      const isPureViewToggle = Object.keys(patch).every((k) =>
        ['showArchivedWeeks', 'hideOptionalBlocks', 'weekViewMode'].includes(k)
      );
      scheduleSync({
        program: true,
        weeks: changedWeeks,
        immediate: false,
        promptSignIn: !isPureViewToggle,
      });
    },
    [allExercises, scheduleSync]
  );

  const setProgramZone = useCallback(
    (zone: BodyZone, replaceFilled: boolean) => {
      let kept = 0;
      setState((prev) => {
        const nextState: ProgramState = { ...prev, programZone: zone };
        return {
          ...nextState,
          weeks: prev.weeks.map((week) => ({
            ...week,
            days: week.days.map((day) => {
              if (day.customSession) return day;
              const scheduled = buildScheduledDay(
                nextState,
                week.weekNumber,
                day.dayIndex,
                allExercises
              );
              if (sameSession(day, scheduled)) return day;
              if (isDayStarted(day) || (isDayTouched(day) && !replaceFilled)) {
                kept += 1;
                return day;
              }
              return scheduled;
            }) as WeekPlan['days'],
          })),
        };
      });
      scheduleSync({
        program: true,
        weeks: Array.from({ length: 16 }, (_, i) => i + 1),
        immediate: true,
        promptSignIn: true,
      });
      showToast(
        `Programme ${ZONE_BY_ID[zone].label} activé.${
          kept > 0 ? ` ${kept} séance(s) déjà remplie(s) conservée(s).` : ''
        }`,
        'ok'
      );
    },
    [allExercises, scheduleSync, setState, showToast]
  );

  /** Remplace la séance d'un jour (session null = revenir à la séance prévue par le programme) */
  const setDaySession = useCallback(
    (
      weekNumber: number,
      dayIndex: DayIndex,
      session: { zone: BodyZone; sessionType: SessionType } | null,
      repeat: boolean
    ) => {
      const changedWeeks: number[] = [];
      setState((prev) => ({
        ...prev,
        weeks: prev.weeks.map((week) => {
          if (week.weekNumber < weekNumber) return week;
          if (week.weekNumber > weekNumber && !repeat) return week;
          const current = week.days.find((d) => d.dayIndex === dayIndex);
          if (!current) return week;
          // Les semaines suivantes déjà remplies ne sont jamais écrasées
          if (week.weekNumber > weekNumber && isDayTouched(current)) return week;
          const next: TrainingDay = session
            ? {
                ...createTrainingDay(
                  week.weekNumber,
                  dayIndex,
                  session.sessionType,
                  session.zone,
                  getZoneTemplates(prev.zoneTemplates, session.zone),
                  allExercises
                ),
                customSession: true,
                ...(current.extra ? { extra: true } : {}),
              }
            : buildScheduledDay(prev, week.weekNumber, dayIndex, allExercises);
          if (current.date) next.date = current.date;
          changedWeeks.push(week.weekNumber);
          return {
            ...week,
            days: week.days.map((d) => (d.dayIndex === dayIndex ? next : d)) as WeekPlan['days'],
          };
        }),
      }));
      scheduleSync({ weeks: changedWeeks, immediate: true, promptSignIn: true });
      const target = session
        ? `Séance ${session.sessionType} · ${ZONE_BY_ID[session.zone].label}`
        : 'Séance du programme';
      showToast(
        `${target} placée au Jour ${dayIndex} (${
          changedWeeks.length > 1 ? `${changedWeeks.length} semaines` : `Semaine ${weekNumber}`
        }).`,
        'ok'
      );
    },
    [allExercises, scheduleSync, setState, showToast]
  );

  /** Ajoute une séance de n'importe quel programme en plus de celles de la semaine */
  const addExtraDay = useCallback(
    (weekNumber: number, session: { zone: BodyZone; sessionType: SessionType }) => {
      const week = stateRef.current.weeks.find((w) => w.weekNumber === weekNumber);
      const dayIndex = week && nextExtraDayIndex(week.days);
      if (!dayIndex) return;
      setState((prev) => {
        const day: TrainingDay = {
          ...createTrainingDay(
            weekNumber,
            dayIndex,
            session.sessionType,
            session.zone,
            getZoneTemplates(prev.zoneTemplates, session.zone),
            allExercises
          ),
          customSession: true,
          extra: true,
        };
        return {
          ...prev,
          weeks: prev.weeks.map((w) =>
            w.weekNumber === weekNumber
              ? {
                  ...w,
                  days: [...w.days, day].sort((a, b) => a.dayIndex - b.dayIndex) as WeekPlan['days'],
                }
              : w
          ),
        };
      });
      scheduleSync({ weeks: [weekNumber], immediate: true, promptSignIn: true });
      showToast(
        `Séance ${session.sessionType} · ${ZONE_BY_ID[session.zone].label} ajoutée à la Semaine ${weekNumber}.`,
        'ok'
      );
    },
    [allExercises, scheduleSync, setState, showToast]
  );

  const removeExtraDay = useCallback(
    (weekNumber: number, dayIndex: DayIndex) => {
      setState((prev) => ({
        ...prev,
        weeks: prev.weeks.map((w) =>
          w.weekNumber === weekNumber
            ? {
                ...w,
                days: w.days.filter((d) => d.dayIndex !== dayIndex || !d.extra) as WeekPlan['days'],
              }
            : w
        ),
      }));
      scheduleSync({ weeks: [weekNumber], immediate: true, promptSignIn: true });
      showToast(`Séance retirée de la Semaine ${weekNumber}.`, 'ok');
    },
    [scheduleSync, setState, showToast]
  );

  const mutateEntries = useCallback(
    (
      weekNumber: number,
      target: 'WU' | DayIndex,
      updater: (entries: ExerciseEntry[]) => ExerciseEntry[],
      syncOpts: { immediate?: boolean; promptSignIn?: boolean } = {}
    ) => {
      setState((prev) => ({
        ...prev,
        weeks: prev.weeks.map((w) => {
          if (w.weekNumber !== weekNumber) return w;
          if (target === 'WU') {
            return { ...w, warmup: updater(w.warmup) };
          }
          const nextDays = w.days.map((d) => {
            if (d.dayIndex !== target) return d;
            const nextEntries = updater(d.entries);
            const requiredEntries = nextEntries.filter((e) => !e.optional);
            const allRequiredDone =
              requiredEntries.length > 0 && requiredEntries.every((e) => e.completed);
            return {
              ...d,
              entries: nextEntries,
              completed: allRequiredDone ? true : d.completed,
            };
          }) as WeekPlan['days'];
          return { ...w, days: nextDays };
        }),
      }));

      scheduleSync({
        weeks: [weekNumber],
        immediate: syncOpts.immediate ?? false,
        promptSignIn: syncOpts.promptSignIn ?? false,
      });
    },
    [scheduleSync]
  );

  const toggleWarmupCollapsed = useCallback(
    (weekNumber: number) => {
      setState((prev) => ({
        ...prev,
        weeks: prev.weeks.map((w) =>
          w.weekNumber === weekNumber ? { ...w, warmupCollapsed: !w.warmupCollapsed } : w
        ),
      }));
      if (auth.currentUser) {
        scheduleSync({ weeks: [weekNumber], immediate: false, promptSignIn: false });
      }
    },
    [scheduleSync]
  );

  const updateEntry = useCallback(
    (
      weekNumber: number,
      target: 'WU' | DayIndex,
      entryId: string,
      patch: Partial<ExerciseEntry>,
      immediateAuth = false
    ) => {
      mutateEntries(
        weekNumber,
        target,
        (entries) =>
          entries.map((entry) => {
            if (entry.id !== entryId) return entry;
            const merged = { ...entry, ...patch };
            if (patch.sets !== undefined) {
              const count = parseSetCount(patch.sets);
              merged.completedSets = resizeCompletedSets(merged.completedSets, count);
            }
            return merged;
          }),
        { immediate: false, promptSignIn: immediateAuth }
      );
    },
    [mutateEntries]
  );

  const selectExerciseForEntry = useCallback(
    (
      weekNumber: number,
      target: 'WU' | DayIndex,
      entryId: string,
      exerciseId: string | null
    ) => {
      const ex = exerciseId ? exerciseMap.get(exerciseId) : undefined;
      mutateEntries(
        weekNumber,
        target,
        (entries) =>
          entries.map((entry) => {
            if (entry.id !== entryId) return entry;
            if (!ex) {
              return {
                ...entry,
                exerciseId: null,
                customExerciseName: '',
                sets: '3',
                goal: 'TBD',
              };
            }
            const setCount = parseSetCount(ex.defaultSets);
            return {
              ...entry,
              exerciseId: ex.id,
              customExerciseName: '',
              sets: ex.defaultSets,
              goal: ex.defaultGoal,
              rest: ex.defaultRest,
              completedSets: resizeCompletedSets(entry.completedSets, setCount),
            };
          }),
        { immediate: true, promptSignIn: true }
      );
    },
    [exerciseMap, mutateEntries]
  );

  const setCustomExerciseNameForEntry = useCallback(
    (
      weekNumber: number,
      target: 'WU' | DayIndex,
      entryId: string,
      name: string
    ) => {
      mutateEntries(
        weekNumber,
        target,
        (entries) =>
          entries.map((entry) =>
            entry.id === entryId
              ? {
                  ...entry,
                  exerciseId: null,
                  customExerciseName: name,
                  goal: entry.goal === 'TBD' ? '12 reps' : entry.goal,
                }
              : entry
          ),
        { immediate: true, promptSignIn: true }
      );
    },
    [mutateEntries]
  );

  const toggleSetCheck = useCallback(
    (
      weekNumber: number,
      target: 'WU' | DayIndex,
      entryId: string,
      setIndex: number
    ) => {
      mutateEntries(
        weekNumber,
        target,
        (entries) =>
          entries.map((entry) => {
            if (entry.id !== entryId) return entry;
            const nextSets = entry.completedSets.map((checked, idx) =>
              idx === setIndex ? !checked : checked
            );
            const allChecked = nextSets.length > 0 && nextSets.every(Boolean);
            return {
              ...entry,
              completedSets: nextSets,
              completed: allChecked,
            };
          }),
        { immediate: true, promptSignIn: true }
      );
    },
    [mutateEntries]
  );

  const toggleEntryCompleted = useCallback(
    (weekNumber: number, target: 'WU' | DayIndex, entryId: string) => {
      mutateEntries(
        weekNumber,
        target,
        (entries) =>
          entries.map((entry) => {
            if (entry.id !== entryId) return entry;
            const nextCompleted = !entry.completed;
            return {
              ...entry,
              completed: nextCompleted,
              completedSets: entry.completedSets.map(() => nextCompleted),
            };
          }),
        { immediate: true, promptSignIn: true }
      );
    },
    [mutateEntries]
  );

  const addRowToDay = useCallback(
    (
      weekNumber: number,
      target: 'WU' | DayIndex,
      options?: AddRowOptions
    ) => {
      let createdCode = '';
      let createdOptional = true;
      let createdCategoryLabel = '';

      mutateEntries(
        weekNumber,
        target,
        (entries) => {
          const group: 'WU' | 'A' | 'B' | 'C' =
            options?.blockGroup ??
            (options?.blockCode
              ? /^WU/i.test(options.blockCode)
                ? 'WU'
                : /^A/i.test(options.blockCode)
                  ? 'A'
                  : /^B/i.test(options.blockCode)
                    ? 'B'
                    : 'C'
              : target === 'WU'
                ? 'WU'
                : 'B');
          const nextCode = options?.blockCode ?? computeNextBlockCode(entries, group);
          const isWu = target === 'WU' || /^WU\d*/i.test(nextCode);
          const defaultCat =
            options?.categoryId ??
            (isWu
              ? 'wu_hamstring'
              : group === 'B'
                ? 'a_balance_1'
                : 'a_side_plank_abduction');
          const isOptional =
            options?.optional !== undefined
              ? options.optional
              : isWu || group === 'B' || group === 'C';

          const chosenEx = options?.exerciseId
            ? exerciseMap.get(options.exerciseId)
            : undefined;
          const isBalanceCat =
            defaultCat === 'a_balance_1' || defaultCat === 'b_balance_2';

          const sets = chosenEx ? chosenEx.defaultSets : isWu ? '2-3' : '3';
          const goal = chosenEx ? chosenEx.defaultGoal : isWu ? '30-60 sec' : 'TBD';
          const rest = chosenEx
            ? chosenEx.defaultRest
            : isWu || isBalanceCat
              ? 'as needed'
              : '1-2 min';
          const setCount = parseSetCount(sets);

          createdCode = nextCode;
          createdOptional = isOptional;
          createdCategoryLabel = categoryMap.get(defaultCat)?.shortName ?? '';

          const newEntry: ExerciseEntry = {
            id: `w${weekNumber}-${target}-${isWu ? 'wu' : 'custom'}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            blockCode: nextCode,
            categoryId: defaultCat,
            optional: isOptional,
            exerciseId: chosenEx ? chosenEx.id : null,
            customExerciseName: '',
            sets,
            goal,
            rest,
            notes: '',
            completedSets: Array.from({ length: setCount }, () => false),
            completed: false,
          };
          return [...entries, newEntry];
        },
        { immediate: true, promptSignIn: true }
      );

      const catPart = createdCategoryLabel ? ` · ${createdCategoryLabel}` : '';
      const optPart = createdOptional ? ' (Optionnel)' : ' (Principal)';
      showToast(`Ligne ${createdCode || ''}${catPart}${optPart} ajoutée.`, 'ok');
    },
    [categoryMap, exerciseMap, mutateEntries, showToast]
  );

  const removeRowFromDay = useCallback(
    (weekNumber: number, target: 'WU' | DayIndex, entryId: string) => {
      mutateEntries(
        weekNumber,
        target,
        (entries) => entries.filter((entry) => entry.id !== entryId),
        { immediate: true, promptSignIn: true }
      );
    },
    [mutateEntries]
  );

  const updateDayPain = useCallback(
    (
      weekNumber: number,
      dayIndex: DayIndex,
      patch: Partial<PainLog>,
      immediateAuth?: boolean
    ) => {
      setState((prev) => ({
        ...prev,
        weeks: prev.weeks.map((w) => {
          if (w.weekNumber !== weekNumber) return w;
          const nextDays = w.days.map((d) =>
            d.dayIndex === dayIndex ? { ...d, pain: { ...d.pain, ...patch } } : d
          ) as WeekPlan['days'];
          return { ...w, days: nextDays };
        }),
      }));
      const isDiscreteScore = patch.during !== undefined || patch.after24h !== undefined;
      scheduleSync({
        weeks: [weekNumber],
        immediate: isDiscreteScore,
        promptSignIn: immediateAuth ?? isDiscreteScore,
      });
    },
    [scheduleSync]
  );

  const toggleDayCompleted = useCallback(
    (weekNumber: number, dayIndex: DayIndex) => {
      setState((prev) => ({
        ...prev,
        weeks: prev.weeks.map((w) => {
          if (w.weekNumber !== weekNumber) return w;
          const nextDays = w.days.map((d) => {
            if (d.dayIndex !== dayIndex) return d;
            const nextCompleted = !d.completed;
            return {
              ...d,
              completed: nextCompleted,
              entries: d.entries.map((entry) =>
                !entry.optional && nextCompleted
                  ? {
                      ...entry,
                      completed: true,
                      completedSets: entry.completedSets.map(() => true),
                    }
                  : entry
              ),
            };
          }) as WeekPlan['days'];
          return { ...w, days: nextDays };
        }),
      }));
      scheduleSync({ weeks: [weekNumber], immediate: true, promptSignIn: true });
    },
    [scheduleSync]
  );

  const duplicateFromPreviousSession = useCallback(
    (weekNumber: number, dayIndex: DayIndex) => {
      const targetWeek = state.weeks.find((w) => w.weekNumber === weekNumber);
      const targetDay = targetWeek?.days.find((d) => d.dayIndex === dayIndex);
      if (!targetDay) return;

      const targetType = targetDay.sessionType;

      let sourceWeekNum: number | null = null;
      let sourceDayIdx: number | null = null;
      let sourceEntries: ExerciseEntry[] | null = null;

      outer: for (let w = weekNumber; w >= 1; w--) {
        const wk = state.weeks.find((item) => item.weekNumber === w);
        if (!wk) continue;
        const maxD = w === weekNumber ? dayIndex - 1 : 7;
        for (let d = maxD; d >= 1; d--) {
          const cand = wk.days.find((item) => item.dayIndex === d);
          if (!cand || cand.sessionType !== targetType) continue;
          if ((cand.zone ?? 'hip') !== (targetDay.zone ?? 'hip') || cand.free) continue;
          const hasExercise = cand.entries.some(
            (e) => e.exerciseId !== null || e.customExerciseName.trim() !== ''
          );
          if (hasExercise) {
            sourceWeekNum = w;
            sourceDayIdx = d;
            sourceEntries = cand.entries;
            break outer;
          }
        }
      }

      if (!sourceEntries || sourceWeekNum === null || sourceDayIdx === null) {
        showToast(
          `Aucune Séance ${targetType} précédente remplie à dupliquer.`,
          'warn'
        );
        return;
      }

      const cloned: ExerciseEntry[] = sourceEntries.map((src, idx) => ({
        ...src,
        id: `w${weekNumber}-d${dayIndex}-dup-${idx}-${Date.now()}`,
        completed: false,
        completedSets: src.completedSets.map(() => false),
        notes: '',
      }));

      setState((prev) => ({
        ...prev,
        weeks: prev.weeks.map((w) => {
          if (w.weekNumber !== weekNumber) return w;
          const nextDays = w.days.map((d) =>
            d.dayIndex === dayIndex ? { ...d, entries: cloned, completed: false } : d
          ) as WeekPlan['days'];
          return { ...w, days: nextDays };
        }),
      }));

      scheduleSync({ weeks: [weekNumber], immediate: true, promptSignIn: true });
      showToast(
        `Choix copiés depuis S${sourceWeekNum} · Jour ${sourceDayIdx} (Séance ${targetType}).`,
        'ok'
      );
    },
    [state.weeks, scheduleSync, showToast]
  );

  const resetDayToTemplate = useCallback(
    (weekNumber: number, dayIndex: DayIndex) => {
      const current = stateRef.current;
      const targetWeek = current.weeks.find((w) => w.weekNumber === weekNumber);
      const targetDay = targetWeek?.days.find((d) => d.dayIndex === dayIndex);
      if (!targetDay) return;

      const freshDay = createTrainingDay(
        weekNumber,
        dayIndex,
        targetDay.free ? null : targetDay.sessionType,
        targetDay.zone ?? 'hip',
        getZoneTemplates(current.zoneTemplates, targetDay.zone ?? 'hip'),
        allExercises
      );
      if (targetDay.customSession) freshDay.customSession = true;
      if (targetDay.extra) freshDay.extra = true;
      if (targetDay.date) {
        freshDay.date = targetDay.date;
      }

      setState((prev) => ({
        ...prev,
        weeks: prev.weeks.map((w) => {
          if (w.weekNumber !== weekNumber) return w;
          const nextDays = w.days.map((d) =>
            d.dayIndex === dayIndex ? freshDay : d
          ) as WeekPlan['days'];
          return { ...w, days: nextDays };
        }),
      }));

      scheduleSync({ weeks: [weekNumber], immediate: true, promptSignIn: true });
      showToast(
        `Jour ${dayIndex} (Séance ${targetDay.sessionType}) réinitialisé selon le modèle.`,
        'ok'
      );
    },
    [allExercises, scheduleSync, setState, showToast]
  );

  const getExerciseHistory = useCallback(
    (
      exerciseId: string | null,
      customName: string,
      beforeWeek: number,
      beforeTarget: 'WU' | DayIndex
    ): ExerciseHistoryRecord[] => {
      if (!exerciseId && !customName.trim()) return [];
      const normalizedCustom = customName.trim().toLowerCase();
      const records: ExerciseHistoryRecord[] = [];
      const targetOrder = beforeTarget === 'WU' ? 0 : beforeTarget;

      for (const week of state.weeks) {
        if (week.weekNumber > beforeWeek) continue;

        if (week.weekNumber < beforeWeek || targetOrder > 0) {
          for (const e of week.warmup) {
            const match = exerciseId
              ? e.exerciseId === exerciseId
              : e.customExerciseName.trim().toLowerCase() === normalizedCustom;
            if (match && (e.completed || e.completedSets.some(Boolean) || e.notes.trim() !== '')) {
              records.push({
                weekNumber: week.weekNumber,
                dayIndex: 'WU',
                sessionType: 'WU',
                sets: e.sets,
                goal: e.goal,
                rest: e.rest,
                notes: e.notes,
                completedSets: e.completedSets.filter(Boolean).length,
                totalSets: e.completedSets.length,
                completed: e.completed,
              });
            }
          }
        }

        for (const day of week.days) {
          if (week.weekNumber === beforeWeek && day.dayIndex >= targetOrder) continue;
          for (const e of day.entries) {
            const match = exerciseId
              ? e.exerciseId === exerciseId
              : e.customExerciseName.trim().toLowerCase() === normalizedCustom;
            if (
              match &&
              (e.completed ||
                e.completedSets.some(Boolean) ||
                e.notes.trim() !== '' ||
                day.completed)
            ) {
              records.push({
                weekNumber: week.weekNumber,
                dayIndex: day.dayIndex,
                sessionType: day.sessionType,
                sets: e.sets,
                goal: e.goal,
                rest: e.rest,
                notes: e.notes,
                completedSets: e.completedSets.filter(Boolean).length,
                totalSets: e.completedSets.length,
                completed: e.completed,
                painDuring: day.pain.during,
                painAfter24h: day.pain.after24h,
              });
            }
          }
        }
      }

      return records.reverse();
    },
    [state.weeks]
  );

  // Templates
  const updateTemplateSlots = useCallback(
    (zone: BodyZone, scope: keyof SessionTemplates, slots: TemplateSlot[]) => {
      const current = stateRef.current;
      const zoneTemplates = {
        ...current.zoneTemplates,
        [zone]: { ...getZoneTemplates(current.zoneTemplates, zone), [scope]: slots },
      };
      if (
        serializeTemplates({ programZone: current.programZone, zoneTemplates }).length >
        TEMPLATES_JSON_LIMIT
      ) {
        showToast('Modèles trop volumineux : supprimez des emplacements avant d’en ajouter.', 'warn');
        return;
      }
      setState((prev) => ({ ...prev, zoneTemplates }));
      scheduleSync({ program: true, immediate: false, promptSignIn: false });
    },
    [scheduleSync, setState, showToast]
  );

  const resetTemplatesToOfficial = useCallback(
    (zone: BodyZone) => {
      setState((prev) => {
        const zoneTemplates = { ...prev.zoneTemplates };
        delete zoneTemplates[zone];
        return { ...prev, zoneTemplates };
      });
      scheduleSync({ program: true, immediate: true, promptSignIn: true });
      showToast(`Modèles ${ZONE_BY_ID[zone].label} réinitialisés au programme officiel.`, 'navy');
    },
    [scheduleSync, setState, showToast]
  );

  const countTouchedDays = useCallback(
    (zone: BodyZone, fromWeek: number, toWeek: number) =>
      state.weeks
        .filter((w) => w.weekNumber >= fromWeek && w.weekNumber <= toWeek)
        .flatMap((w) => w.days)
        .filter((d) => (d.zone ?? 'hip') === zone && !d.free && isDayTouched(d)).length,
    [state.weeks]
  );

  const applyTemplatesToRange = useCallback(
    (zone: BodyZone, fromWeek: number, toWeek: number, overwriteTouched: boolean) => {
      const affectedWeeks: number[] = [];
      setState((prev) => {
        const templates = getZoneTemplates(prev.zoneTemplates, zone);
        const nextWeeks = prev.weeks.map((w) => {
          if (w.weekNumber < fromWeek || w.weekNumber > toWeek) return w;
          // Seules les séances de ce programme sont concernées
          const concerned = w.days.some((d) => (d.zone ?? 'hip') === zone && !d.free);
          if (!concerned) return w;
          affectedWeeks.push(w.weekNumber);

          const nextDays = w.days.map((d) => {
            if ((d.zone ?? 'hip') !== zone || d.free) return d;
            if (isDayTouched(d) && !overwriteTouched) return d;
            const fresh = createTrainingDay(
              w.weekNumber,
              d.dayIndex,
              d.sessionType,
              zone,
              templates,
              allExercises
            );
            if (d.customSession) fresh.customSession = true;
            if (d.extra) fresh.extra = true;
            return fresh;
          }) as WeekPlan['days'];
          return { ...w, days: nextDays };
        });
        return { ...prev, weeks: nextWeeks };
      });

      const rangeLabel =
        fromWeek === toWeek ? `Semaine ${fromWeek}` : `Semaines ${fromWeek} à ${toWeek}`;
      if (affectedWeeks.length === 0) {
        showToast(`Aucune séance ${ZONE_BY_ID[zone].label} dans : ${rangeLabel}.`, 'warn');
        return;
      }

      scheduleSync({
        program: true,
        weeks: affectedWeeks,
        immediate: true,
        promptSignIn: true,
      });
      showToast(
        overwriteTouched
          ? `Modèles appliqués à ${rangeLabel} (toutes séances mises à jour).`
          : `Modèles appliqués à ${rangeLabel} (séances déjà remplies préservées).`,
        'ok'
      );
    },
    [allExercises, scheduleSync, setState, showToast]
  );

  // Database & 100% Exercise Customization
  const addCustomExercise = useCallback(
    (exercise: Omit<Exercise, 'id' | 'isCustom'>): Exercise => {
      const created: Exercise = {
        ...exercise,
        id: `custom-ex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        isCustom: true,
      };
      setState((prev) => ({
        ...prev,
        customExercises: [...prev.customExercises, created],
      }));
      scheduleSync({ program: true, immediate: true, promptSignIn: true });
      showToast(`Exercice « ${created.name} » ajouté à la base.`, 'ok');
      return created;
    },
    [scheduleSync, showToast]
  );

  const updateCustomExercise = useCallback(
    (exercise: Exercise) => {
      setState((prev) => ({
        ...prev,
        customExercises: prev.customExercises.map((e) =>
          e.id === exercise.id ? { ...exercise, isCustom: true } : e
        ),
      }));
      scheduleSync({ program: true, immediate: true, promptSignIn: true });
      showToast(`Exercice « ${exercise.name} » mis à jour.`, 'ok');
    },
    [scheduleSync, showToast]
  );

  const deleteCustomExercise = useCallback(
    (exerciseId: string) => {
      setState((prev) => ({
        ...prev,
        customExercises: prev.customExercises.filter((e) => e.id !== exerciseId),
      }));
      scheduleSync({ program: true, immediate: true, promptSignIn: true });
      showToast('Exercice personnalisé supprimé.', 'navy');
    },
    [scheduleSync, showToast]
  );

  const updateAnyExercise = useCallback(
    (exerciseId: string, patch: ExerciseOverride, propagateToUncompleted = false) => {
      const touchedWeeks: number[] = [];
      const isOfficial = OFFICIAL_IDS.has(exerciseId);

      setState((prev) => {
        let nextCustom = prev.customExercises;
        let nextOverrides = prev.exerciseOverrides;

        if (isOfficial) {
          const existingOv = prev.exerciseOverrides[exerciseId] ?? {};
          const mergedOv: ExerciseOverride = { ...existingOv, ...patch };
          nextOverrides = {
            ...prev.exerciseOverrides,
            [exerciseId]: mergedOv,
          };
        } else {
          nextCustom = prev.customExercises.map((e) =>
            e.id === exerciseId ? { ...e, ...patch, isCustom: true } : e
          );
        }

        let nextWeeks = prev.weeks;
        if (
          propagateToUncompleted &&
          (patch.defaultSets !== undefined ||
            patch.defaultGoal !== undefined ||
            patch.defaultRest !== undefined)
        ) {
          nextWeeks = prev.weeks.map((wk) => {
            let wkChanged = false;
            const mapEntry = (entry: ExerciseEntry): ExerciseEntry => {
              if (entry.exerciseId !== exerciseId || entry.completed) return entry;
              wkChanged = true;
              const nextSets = patch.defaultSets ?? entry.sets;
              const nextGoal = patch.defaultGoal ?? entry.goal;
              const nextRest = patch.defaultRest ?? entry.rest;
              return {
                ...entry,
                sets: nextSets,
                goal: nextGoal,
                rest: nextRest,
                completedSets: resizeCompletedSets(
                  entry.completedSets,
                  parseSetCount(nextSets)
                ),
              };
            };

            const nextWarmup = wk.warmup.map(mapEntry);
            const nextDays = wk.days.map((d) => {
              if (d.completed) return d;
              return { ...d, entries: d.entries.map(mapEntry) };
            }) as WeekPlan['days'];

            if (wkChanged) touchedWeeks.push(wk.weekNumber);
            return wkChanged ? { ...wk, warmup: nextWarmup, days: nextDays } : wk;
          });
        }

        return {
          ...prev,
          customExercises: nextCustom,
          exerciseOverrides: nextOverrides,
          weeks: nextWeeks,
        };
      });

      scheduleSync({
        program: true,
        weeks: touchedWeeks,
        immediate: true,
        promptSignIn: true,
      });
      showToast(
        touchedWeeks.length > 0
          ? `Exercice mis à jour (+ ${touchedWeeks.length} semaine(s) non validée(s) actualisée(s)).`
          : 'Exercice personnalisé et enregistré dans la base.',
        'ok'
      );
    },
    [scheduleSync, showToast]
  );

  const resetOfficialExercise = useCallback(
    (exerciseId: string) => {
      setState((prev) => {
        const nextOverrides = { ...prev.exerciseOverrides };
        delete nextOverrides[exerciseId];
        const nextVideoOverrides = { ...prev.exerciseVideoOverrides };
        delete nextVideoOverrides[exerciseId];
        return {
          ...prev,
          exerciseOverrides: nextOverrides,
          exerciseVideoOverrides: nextVideoOverrides,
        };
      });
      scheduleSync({ program: true, immediate: true, promptSignIn: true });
      showToast('Valeurs officielles d’origine rétablies pour cet exercice.', 'navy');
    },
    [scheduleSync, showToast]
  );

  const toggleHideOfficialExercise = useCallback(
    (exerciseId: string) => {
      let willHide = true;
      setState((prev) => {
        const currentOv = prev.exerciseOverrides[exerciseId] ?? {};
        willHide = !currentOv.hidden;
        return {
          ...prev,
          exerciseOverrides: {
            ...prev.exerciseOverrides,
            [exerciseId]: { ...currentOv, hidden: willHide },
          },
        };
      });
      scheduleSync({ program: true, immediate: true, promptSignIn: true });
      showToast(
        willHide ? 'Exercice masqué de votre base active.' : 'Exercice restauré dans votre base.',
        'navy'
      );
    },
    [scheduleSync, showToast]
  );

  const addCustomCategory = useCallback(
    (category: Omit<ExerciseCategory, 'id'>): ExerciseCategory => {
      const created: ExerciseCategory = {
        ...category,
        id: `custom_cat_${Date.now()}`,
      };
      setState((prev) => ({
        ...prev,
        customCategories: [...prev.customCategories, created],
      }));
      scheduleSync({ program: true, immediate: true, promptSignIn: true });
      return created;
    },
    [scheduleSync]
  );

  const setExerciseVideoOverride = useCallback(
    (exerciseId: string, url: string) => {
      const cleanUrl = url.trim();
      setState((prev) => {
        const isCustom = prev.customExercises.some((e) => e.id === exerciseId);
        if (isCustom) {
          return {
            ...prev,
            customExercises: prev.customExercises.map((e) =>
              e.id === exerciseId ? { ...e, customVideoUrl: cleanUrl || undefined } : e
            ),
          };
        }
        const existingOv = prev.exerciseOverrides[exerciseId] ?? {};
        return {
          ...prev,
          exerciseOverrides: {
            ...prev.exerciseOverrides,
            [exerciseId]: { ...existingOv, customVideoUrl: cleanUrl || undefined },
          },
        };
      });
      scheduleSync({ program: true, immediate: true, promptSignIn: true });
      showToast('Lien vidéo mis à jour.', 'ok');
    },
    [scheduleSync, showToast]
  );

  const setExerciseAdditionalInfo = useCallback(
    (exerciseId: string, info: string) => {
      const cleanInfo = info.trim();
      setState((prev) => {
        const isCustom = prev.customExercises.some((e) => e.id === exerciseId);
        if (isCustom) {
          return {
            ...prev,
            customExercises: prev.customExercises.map((e) =>
              e.id === exerciseId ? { ...e, additionalInfo: cleanInfo || undefined } : e
            ),
          };
        }
        const existingOv = prev.exerciseOverrides[exerciseId] ?? {};
        return {
          ...prev,
          exerciseOverrides: {
            ...prev.exerciseOverrides,
            [exerciseId]: { ...existingOv, additionalInfo: cleanInfo || undefined },
          },
        };
      });
      scheduleSync({ program: true, immediate: true, promptSignIn: true });
      showToast('Informations supplémentaires enregistrées.', 'ok');
    },
    [scheduleSync, showToast]
  );

  // ChronoRPE (Vélo & Course à pied)
  const updateChronoRpeDraft = useCallback(
    (
      patch: Partial<ChronoRpeDraft>,
      options: { immediate?: boolean; promptSignIn?: boolean } = {}
    ) => {
      setState((prev) => ({
        ...prev,
        chronoRpeDraft: { ...prev.chronoRpeDraft, ...patch },
      }));
      scheduleSync({
        program: true,
        immediate: options.immediate ?? false,
        promptSignIn: options.promptSignIn ?? false,
      });
    },
    [scheduleSync]
  );

  const saveChronoRpeSession = useCallback(
    async (payload: {
      sessionTitle: string;
      sport: ChronoSport;
      sessionDate: string;
      totalMs: number;
      entries: ChronoRpeEntry[];
    }): Promise<boolean> => {
      if (payload.entries.length === 0) {
        showToast('Enregistrez au moins un palier RPE avant de sauvegarder la séance.', 'warn');
        return false;
      }

      const u = auth.currentUser ?? (await signInWithGoogle());
      if (!u) return false;

      const sessionId = `rpe_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const sessionRef = doc(db, 'chronoRpeSessions', sessionId);
      const safeTitle = (payload.sessionTitle || '').trim().slice(0, 195);
      const safeDate = (payload.sessionDate || formatFrenchSessionDate()).slice(0, 58);
      const safeTotalMs = Math.min(86400000, Math.max(0, Math.round(payload.totalMs)));

      try {
        setSyncStatus('syncing');
        await setDoc(sessionRef, {
          ownerId: u.uid,
          sessionTitle: safeTitle || "Test d'effort RPE",
          sport: payload.sport === 'cycling' ? 'cycling' : 'running',
          sessionDate: safeDate,
          totalMs: safeTotalMs,
          entriesJson: JSON.stringify(payload.entries).slice(0, 39900),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setSyncStatus('synced');
        setLastSavedAt(new Date());
        showToast('Séance ChronoRPE sauvegardée dans votre historique cloud.', 'ok');
        return true;
      } catch (err) {
        const info = buildFirestoreErrorInfo(
          err,
          OperationType.CREATE,
          `chronoRpeSessions/${sessionId}`
        );
        console.error('Firestore Error: ', JSON.stringify(info));
        setSyncStatus('error');
        setSyncError(`Impossible de sauvegarder la séance ChronoRPE (${info.error}).`);
        return false;
      }
    },
    [showToast, signInWithGoogle]
  );

  const deleteChronoRpeSession = useCallback(
    async (sessionId: string): Promise<void> => {
      if (!auth.currentUser) return;
      try {
        await deleteDoc(doc(db, 'chronoRpeSessions', sessionId));
        showToast('Séance ChronoRPE supprimée de l’historique.', 'navy');
      } catch (err) {
        const info = buildFirestoreErrorInfo(
          err,
          OperationType.DELETE,
          `chronoRpeSessions/${sessionId}`
        );
        console.error('Firestore Error: ', JSON.stringify(info));
        setSyncError(`Impossible de supprimer la séance (${info.error}).`);
      }
    },
    [showToast]
  );

  // Backup / Import / Reset
  const importJSONString = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(raw) as Partial<ProgramState> & {
          templates?: SessionTemplates;
        };
        if (!parsed || !Array.isArray(parsed.weeks) || parsed.weeks.length !== 16) {
          return {
            ok: false,
            error:
              'Le fichier JSON ne correspond pas à une sauvegarde valide (16 semaines attendues).',
          };
        }
        const base = createInitialState();
        const { templates: legacyTemplates, ...saved } = parsed;
        // Les sauvegardes d'avant les programmes par zone n'ont que les modèles de la hanche
        const { hip, ...zones } = parsed.zoneTemplates ?? { hip: legacyTemplates };
        const imported = readTemplates({ ...hip, programZone: parsed.programZone, zones });
        const mergedExercises = [...OFFICIAL_EXERCISES, ...(parsed.customExercises ?? [])];
        const normalizedWeeks = parsed.weeks.map((wk) => ({
          ...wk,
          days: wk.days.map((day) =>
            ensureDayWarmupEntries(
              day,
              wk.weekNumber,
              wk.warmup ?? [],
              getZoneTemplates(imported.zoneTemplates, day.zone ?? 'hip'),
              mergedExercises
            )
          ) as WeekPlan['days'],
        }));
        const merged: ProgramState = {
          ...base,
          ...saved,
          ...imported,
          settings: { ...base.settings, ...(parsed.settings ?? {}) },
          reflections: { ...base.reflections, ...(parsed.reflections ?? {}) },
          steps: { ...base.steps, ...(parsed.steps ?? {}) },
          customCategories: parsed.customCategories ?? [],
          customExercises: parsed.customExercises ?? [],
          exerciseOverrides: parsed.exerciseOverrides ?? {},
          exerciseVideoOverrides: parsed.exerciseVideoOverrides ?? {},
          chronoRpeDraft: { ...base.chronoRpeDraft, ...(parsed.chronoRpeDraft ?? {}) },
          weeks: normalizedWeeks,
        };
        setState(merged);
        scheduleSync({
          program: true,
          weeks: Array.from({ length: 16 }, (_, i) => i + 1),
          immediate: true,
          promptSignIn: true,
        });
        showToast('Sauvegarde JSON importée avec succès.', 'ok');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Impossible de lire ce fichier JSON.' };
      }
    },
    [scheduleSync, showToast]
  );

  const resetAllProgramData = useCallback(() => {
    const fresh = createInitialState(stateRef.current.programZone);
    setState(fresh);
    scheduleSync({
      program: true,
      weeks: Array.from({ length: 16 }, (_, i) => i + 1),
      immediate: true,
      promptSignIn: true,
    });
    showToast('Programme entièrement réinitialisé.', 'navy');
  }, [scheduleSync, showToast]);

  const value = useMemo<ProgramStoreContextValue>(
    () => ({
      state,
      allCategories,
      allExercises,
      allExercisesIncludingHidden,
      hiddenOfficialCount,
      getExerciseById,
      getCategoryById,
      user,
      authReady,
      syncStatus,
      lastSavedAt,
      hasUnsavedChanges,
      authError,
      syncError,
      needsExternalBrowserForAuth,
      signInWithGoogle,
      signOutUser,
      savePendingChanges,
      dismissAuthPrompt,
      toast,
      showToast,
      timerRequest,
      launchTimer,
      updateSettings,
      toggleWarmupCollapsed,
      updateEntry,
      selectExerciseForEntry,
      setCustomExerciseNameForEntry,
      toggleSetCheck,
      toggleEntryCompleted,
      addRowToDay,
      removeRowFromDay,
      updateDayPain,
      toggleDayCompleted,
      duplicateFromPreviousSession,
      resetDayToTemplate,
      getExerciseHistory,
      setProgramZone,
      setDaySession,
      addExtraDay,
      removeExtraDay,
      updateTemplateSlots,
      resetTemplatesToOfficial,
      countTouchedDays,
      applyTemplatesToRange,
      addCustomExercise,
      updateCustomExercise,
      deleteCustomExercise,
      updateAnyExercise,
      resetOfficialExercise,
      toggleHideOfficialExercise,
      addCustomCategory,
      setExerciseVideoOverride,
      setExerciseAdditionalInfo,
      chronoRpeSavedSessions,
      updateChronoRpeDraft,
      saveChronoRpeSession,
      deleteChronoRpeSession,
      importJSONString,
      resetAllProgramData,
    }),
    [
      state,
      allCategories,
      allExercises,
      allExercisesIncludingHidden,
      hiddenOfficialCount,
      getExerciseById,
      getCategoryById,
      user,
      authReady,
      syncStatus,
      lastSavedAt,
      hasUnsavedChanges,
      authError,
      syncError,
      needsExternalBrowserForAuth,
      signInWithGoogle,
      signOutUser,
      savePendingChanges,
      dismissAuthPrompt,
      toast,
      showToast,
      timerRequest,
      launchTimer,
      updateSettings,
      toggleWarmupCollapsed,
      updateEntry,
      selectExerciseForEntry,
      setCustomExerciseNameForEntry,
      toggleSetCheck,
      toggleEntryCompleted,
      addRowToDay,
      removeRowFromDay,
      updateDayPain,
      toggleDayCompleted,
      duplicateFromPreviousSession,
      resetDayToTemplate,
      getExerciseHistory,
      setProgramZone,
      setDaySession,
      addExtraDay,
      removeExtraDay,
      updateTemplateSlots,
      resetTemplatesToOfficial,
      countTouchedDays,
      applyTemplatesToRange,
      addCustomExercise,
      updateCustomExercise,
      deleteCustomExercise,
      updateAnyExercise,
      resetOfficialExercise,
      toggleHideOfficialExercise,
      addCustomCategory,
      setExerciseVideoOverride,
      setExerciseAdditionalInfo,
      chronoRpeSavedSessions,
      updateChronoRpeDraft,
      saveChronoRpeSession,
      deleteChronoRpeSession,
      importJSONString,
      resetAllProgramData,
    ]
  );

  return <ProgramStoreContext.Provider value={value}>{children}</ProgramStoreContext.Provider>;
};

export function useProgramStore(): ProgramStoreContextValue {
  const ctx = useContext(ProgramStoreContext);
  if (!ctx) throw new Error('useProgramStore must be used inside ProgramStoreProvider');
  return ctx;
}
