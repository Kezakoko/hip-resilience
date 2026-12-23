import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, buildFirestoreErrorInfo, db, OperationType } from '../../../firebase';
import { useProgramStore } from '../../../store/useProgramStore';
import { compareProgressionProfiles, computeHybridPlan } from '../engine/calculations';
import { parseHybridPlanJSON } from '../engine/exports';
import {
  buildParamsFromPreset,
  createInitialHybridPlannerState,
  DISTANCE_PRESETS,
} from '../engine/presets';
import type {
  DistancePresetId,
  HybridPlannerParams,
  HybridPlannerState,
  HybridUiPreferences,
  SavedHybridPlan,
  WeekManualOverride,
} from '../types/hybridPlanner';

export type HybridSyncStatus = 'idle' | 'loading' | 'syncing' | 'synced' | 'unsaved' | 'error';

function safeParseJSON<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function normalizeHybridState(raw: Partial<HybridPlannerState> | null | undefined): HybridPlannerState {
  const base = createInitialHybridPlannerState();
  if (!raw || typeof raw !== 'object') return base;
  const mergedParams = { ...base.params, ...(raw.params ?? {}) };
  const presetCfg = DISTANCE_PRESETS[mergedParams.distancePreset] ?? DISTANCE_PRESETS.half;
  return {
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
      raw.manualOverrides && typeof raw.manualOverrides === 'object' ? raw.manualOverrides : {},
    uiPreferences: { ...base.uiPreferences, ...(raw.uiPreferences ?? {}) },
  };
}

export function useHybridPlannerStore() {
  const { user, signInWithGoogle, showToast } = useProgramStore();

  const [plannerState, setReactPlannerState] = useState<HybridPlannerState>(() =>
    createInitialHybridPlannerState()
  );
  const [savedPlans, setReactSavedPlans] = useState<SavedHybridPlan[]>([]);
  const [syncStatus, setSyncStatus] = useState<HybridSyncStatus>('idle');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const stateRef = useRef<HybridPlannerState>(plannerState);
  const savedPlansRef = useRef<SavedHybridPlan[]>(savedPlans);
  const createdAtRef = useRef<Timestamp | null>(null);
  const dirtyRef = useRef<boolean>(false);
  const isFlushingRef = useRef<boolean>(false);
  const debounceRef = useRef<number | null>(null);

  const setPlannerState = useCallback(
    (updater: HybridPlannerState | ((prev: HybridPlannerState) => HybridPlannerState)) => {
      const next =
        typeof updater === 'function'
          ? (updater as (prev: HybridPlannerState) => HybridPlannerState)(stateRef.current)
          : updater;
      stateRef.current = next;
      setReactPlannerState(next);
    },
    []
  );

  const setSavedPlans = useCallback(
    (updater: SavedHybridPlan[] | ((prev: SavedHybridPlan[]) => SavedHybridPlan[])) => {
      const next =
        typeof updater === 'function'
          ? (updater as (prev: SavedHybridPlan[]) => SavedHybridPlan[])(savedPlansRef.current)
          : updater;
      savedPlansRef.current = next;
      setReactSavedPlans(next);
    },
    []
  );

  const buildDocPayload = (uid: string, createdAtValue: unknown) => ({
    ownerId: uid,
    version: 1,
    stateJson: JSON.stringify(stateRef.current).slice(0, 59900),
    savedPlansJson: JSON.stringify(savedPlansRef.current).slice(0, 119900),
    createdAt: createdAtValue,
    updatedAt: serverTimestamp(),
  });

  const flushToFirestore = useCallback(async (uid: string) => {
    if (isFlushingRef.current) return;
    isFlushingRef.current = true;

    try {
      while (dirtyRef.current) {
        if (auth.currentUser?.uid !== uid) break;
        dirtyRef.current = false;
        setSyncStatus('syncing');

        try {
          const planRef = doc(db, 'hybridPlans', uid);
          if (!createdAtRef.current) {
            const existing = await getDoc(planRef);
            if (existing.exists()) {
              const ts = existing.data().createdAt;
              if (ts instanceof Timestamp) {
                createdAtRef.current = ts;
              }
            }
          }
          const createdAtValue = createdAtRef.current ?? serverTimestamp();
          await setDoc(planRef, buildDocPayload(uid, createdAtValue));

          if (!dirtyRef.current) {
            setSyncStatus('synced');
            setHasUnsavedChanges(false);
          }
        } catch (err) {
          dirtyRef.current = true;
          const info = buildFirestoreErrorInfo(err, OperationType.WRITE, `hybridPlans/${uid}`);
          console.error('Firestore Error: ', JSON.stringify(info));
          setSyncStatus('error');
          setHasUnsavedChanges(true);
          break;
        }
      }
    } finally {
      isFlushingRef.current = false;
    }
  }, []);

  const scheduleSync = useCallback(
    (immediate = false) => {
      dirtyRef.current = true;
      const currentUser = auth.currentUser;
      if (!currentUser) {
        setHasUnsavedChanges(true);
        setSyncStatus('unsaved');
        return;
      }

      setHasUnsavedChanges(true);
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }

      if (immediate) {
        void flushToFirestore(currentUser.uid);
      } else {
        debounceRef.current = window.setTimeout(() => {
          debounceRef.current = null;
          if (auth.currentUser) {
            void flushToFirestore(auth.currentUser.uid);
          }
        }, 650);
      }
    },
    [flushToFirestore]
  );

  // Scoped Firestore listener strictly attached only when authenticated
  useEffect(() => {
    let unsub: Unsubscribe | null = null;

    if (!user) {
      createdAtRef.current = null;
      if (!dirtyRef.current) {
        setSyncStatus('idle');
      }
      setSavedPlans([]);
      return;
    }

    setSyncStatus('loading');
    const planRef = doc(db, 'hybridPlans', user.uid);
    unsub = onSnapshot(
      planRef,
      (snap) => {
        if (!snap.exists()) {
          createdAtRef.current = null;
          if (dirtyRef.current) {
            void flushToFirestore(user.uid);
          } else {
            setSyncStatus('synced');
          }
          return;
        }

        const data = snap.data();
        if (data.createdAt instanceof Timestamp) {
          createdAtRef.current = data.createdAt;
        }

        if (dirtyRef.current || isFlushingRef.current || snap.metadata.hasPendingWrites) {
          return;
        }

        const loadedState = normalizeHybridState(
          safeParseJSON<Partial<HybridPlannerState>>(data.stateJson, {})
        );
        const loadedSaved = safeParseJSON<SavedHybridPlan[]>(data.savedPlansJson, []);
        setPlannerState(loadedState);
        setSavedPlans(Array.isArray(loadedSaved) ? loadedSaved : []);
        setSyncStatus('synced');
        setHasUnsavedChanges(false);
      },
      (err) => {
        const info = buildFirestoreErrorInfo(err, OperationType.GET, `hybridPlans/${user.uid}`);
        console.error('Firestore Error: ', JSON.stringify(info));
        setSyncStatus('error');
      }
    );

    return () => {
      unsub?.();
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };
  }, [flushToFirestore, setPlannerState, setSavedPlans, user]);

  // Actions
  const updateParams = useCallback(
    (patch: Partial<HybridPlannerParams>, immediate = false) => {
      setPlannerState((prev) => ({
        ...prev,
        params: { ...prev.params, ...patch },
      }));
      scheduleSync(immediate);
    },
    [scheduleSync, setPlannerState]
  );

  const applyDistancePreset = useCallback(
    (presetId: DistancePresetId) => {
      setPlannerState((prev) => ({
        ...prev,
        params: buildParamsFromPreset(presetId, prev.params),
        manualOverrides: {},
      }));
      scheduleSync(true);
      showToast(`Préréglage ${DISTANCE_PRESETS[presetId].label} appliqué.`, 'navy');
    },
    [scheduleSync, setPlannerState, showToast]
  );

  const updateWeekOverride = useCallback(
    (weekNumber: number, patch: Partial<WeekManualOverride>) => {
      setPlannerState((prev) => {
        const currentOv = prev.manualOverrides[weekNumber] ?? {};
        const nextOv: WeekManualOverride = { ...currentOv, ...patch };
        return {
          ...prev,
          manualOverrides: {
            ...prev.manualOverrides,
            [weekNumber]: nextOv,
          },
        };
      });
      scheduleSync(false);
    },
    [scheduleSync, setPlannerState]
  );

  const clearManualOverrides = useCallback(() => {
    setPlannerState((prev) => ({
      ...prev,
      manualOverrides: {},
    }));
    scheduleSync(true);
    showToast('Éditions manuelles réinitialisées sur le modèle automatique.', 'navy');
  }, [scheduleSync, setPlannerState, showToast]);

  const updateUiPreferences = useCallback(
    (patch: Partial<HybridUiPreferences>) => {
      setPlannerState((prev) => ({
        ...prev,
        uiPreferences: { ...prev.uiPreferences, ...patch },
      }));
      scheduleSync(false);
    },
    [scheduleSync, setPlannerState]
  );

  const resetAll = useCallback(() => {
    setPlannerState(createInitialHybridPlannerState());
    scheduleSync(true);
    showToast('Planificateur réinitialisé aux valeurs neutres.', 'navy');
  }, [scheduleSync, setPlannerState, showToast]);

  const saveCurrentAsNamedPlan = useCallback(
    async (customName?: string): Promise<boolean> => {
      const u = auth.currentUser ?? (await signInWithGoogle());
      if (!u) return false;

      const current = stateRef.current;
      const presetCfg = DISTANCE_PRESETS[current.params.distancePreset];
      const name =
        (customName ?? current.params.planName).trim() ||
        `Plan ${presetCfg.shortLabel} (${current.params.durationWeeks} sem.)`;

      const entry: SavedHybridPlan = {
        id: `hp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: name.slice(0, 80),
        distanceLabel:
          current.params.distancePreset === 'ultra'
            ? `${current.params.distanceKm} km`
            : presetCfg.shortLabel,
        durationWeeks: current.params.durationWeeks,
        savedAtIso: new Date().toISOString(),
        state: structuredClone({
          ...current,
          params: { ...current.params, planName: name.slice(0, 80) },
        }),
      };

      // Cap to 12 saved plans so JSON always stays well within 120 KB limit
      setSavedPlans((prev) => [entry, ...prev].slice(0, 12));
      setPlannerState((prev) => ({
        ...prev,
        params: { ...prev.params, planName: name.slice(0, 80) },
      }));
      dirtyRef.current = true;
      await flushToFirestore(u.uid);
      showToast(`Plan « ${entry.name} » enregistré dans vos plans.`, 'ok');
      return true;
    },
    [flushToFirestore, setPlannerState, setSavedPlans, showToast, signInWithGoogle]
  );

  const loadNamedPlan = useCallback(
    (planId: string) => {
      const found = savedPlansRef.current.find((p) => p.id === planId);
      if (!found) return;
      setPlannerState(normalizeHybridState(found.state));
      scheduleSync(true);
      showToast(`Plan « ${found.name} » chargé.`, 'ok');
    },
    [scheduleSync, setPlannerState, showToast]
  );

  const deleteNamedPlan = useCallback(
    (planId: string) => {
      setSavedPlans((prev) => prev.filter((p) => p.id !== planId));
      scheduleSync(true);
      showToast('Plan supprimé de la liste.', 'navy');
    },
    [scheduleSync, setSavedPlans, showToast]
  );

  const importFromJsonString = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      const res = parseHybridPlanJSON(raw);
      if (!res.ok) {
        showToast(res.error, 'warn');
        return res;
      }
      setPlannerState(res.state);
      scheduleSync(true);
      showToast('Plan hybride importé avec succès.', 'ok');
      return { ok: true };
    },
    [scheduleSync, setPlannerState, showToast]
  );

  const savePendingWithAuth = useCallback(async () => {
    const u = auth.currentUser ?? (await signInWithGoogle());
    if (!u) return;
    dirtyRef.current = true;
    await flushToFirestore(u.uid);
    showToast('Plan synchronisé sur votre compte.', 'ok');
  }, [flushToFirestore, showToast, signInWithGoogle]);

  // Derived plan & comparison computed defensively before any chart renders
  const planSummary = useMemo(
    () => computeHybridPlan(plannerState.params, plannerState.manualOverrides),
    [plannerState.params, plannerState.manualOverrides]
  );

  const profileComparison = useMemo(
    () => compareProgressionProfiles(plannerState.params),
    [plannerState.params]
  );

  const manualOverrideCount = useMemo(
    () => Object.keys(plannerState.manualOverrides).length,
    [plannerState.manualOverrides]
  );

  return {
    state: plannerState,
    savedPlans,
    planSummary,
    profileComparison,
    manualOverrideCount,
    user,
    syncStatus,
    hasUnsavedChanges,
    updateParams,
    applyDistancePreset,
    updateWeekOverride,
    clearManualOverrides,
    updateUiPreferences,
    resetAll,
    saveCurrentAsNamedPlan,
    loadNamedPlan,
    deleteNamedPlan,
    importFromJsonString,
    savePendingWithAuth,
    showToast,
  };
}
