import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart2,
  BookOpen,
  Clock,
  Download,
  FolderOpen,
  History,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  buildChronoTimelineSegments,
  formatChronoDuration,
  formatFrenchSessionDate,
  getRpeMeta,
  RPE_REFERENCE_LEVELS,
  THREE_ZONES_MODEL,
} from '../data/rpeScale';
import { useProgramStore } from '../store/useProgramStore';
import type { ChronoRpeEntry, ChronoRpeSavedSession, ChronoSport } from '../types/program';
import { exportChronoTimelineToPDF } from '../utils/rpePdfExport';

const RPE_VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export const ChronoRpeView: React.FC = () => {
  const {
    state,
    user,
    chronoRpeSavedSessions,
    updateChronoRpeDraft,
    saveChronoRpeSession,
    deleteChronoRpeSession,
    showToast,
  } = useProgramStore();

  const draft = state.chronoRpeDraft;

  const [isRunning, setIsRunning] = useState(false);
  const [displayMs, setDisplayMs] = useState<number>(draft.accumulatedMs || 0);
  const [hoveredRpe, setHoveredRpe] = useState<number | null>(null);
  const [tappedRpe, setTappedRpe] = useState<number | null>(null);
  const [scaleModalOpen, setScaleModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [savingSession, setSavingSession] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Refs for drift-free high-precision timing
  const isRunningRef = useRef(false);
  const accumulatedMsRef = useRef<number>(draft.accumulatedMs || 0);
  const lastStartPerfRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const lastTenthRenderedRef = useRef<number>(-1);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  const getElapsedMs = useCallback((): number => {
    if (isRunningRef.current && lastStartPerfRef.current !== null) {
      return accumulatedMsRef.current + (performance.now() - lastStartPerfRef.current);
    }
    return accumulatedMsRef.current;
  }, []);

  // Sync external draft changes (e.g. initial cloud load or loading a saved session) when paused
  useEffect(() => {
    if (!isRunningRef.current) {
      accumulatedMsRef.current = draft.accumulatedMs || 0;
      setDisplayMs(draft.accumulatedMs || 0);
    }
  }, [draft.accumulatedMs]);

  // Persist current elapsed ms if user navigates away while stopwatch is running
  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
      if (isRunningRef.current) {
        const finalMs = Math.round(getElapsedMs());
        isRunningRef.current = false;
        lastStartPerfRef.current = null;
        accumulatedMsRef.current = finalMs;
        updateChronoRpeDraft({ accumulatedMs: finalMs });
      }
    };
  }, [getElapsedMs, updateChronoRpeDraft]);

  const playTapBeep = useCallback((rpe: number) => {
    if (!draftRef.current.soundEnabled) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(380 + rpe * 42, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.11);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } catch {
      // Ignore if browser blocks Web Audio
    }
  }, []);

  const tickLoop = useCallback(() => {
    if (!isRunningRef.current) return;
    const elapsed = getElapsedMs();
    const tenthBucket = Math.floor(elapsed / 100);
    if (tenthBucket !== lastTenthRenderedRef.current) {
      lastTenthRenderedRef.current = tenthBucket;
      setDisplayMs(elapsed);
    }
    rafIdRef.current = requestAnimationFrame(tickLoop);
  }, [getElapsedMs]);

  const toggleStopwatch = useCallback(() => {
    if (isRunningRef.current) {
      const pausedMs = Math.round(getElapsedMs());
      accumulatedMsRef.current = pausedMs;
      isRunningRef.current = false;
      lastStartPerfRef.current = null;
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      setIsRunning(false);
      setDisplayMs(pausedMs);
      updateChronoRpeDraft({ accumulatedMs: pausedMs });
    } else {
      isRunningRef.current = true;
      lastStartPerfRef.current = performance.now();
      lastTenthRenderedRef.current = -1;
      setIsRunning(true);
      rafIdRef.current = requestAnimationFrame(tickLoop);
    }
  }, [getElapsedMs, tickLoop, updateChronoRpeDraft]);

  const recordRpe = useCallback(
    (rpe: number) => {
      // Trigger pulse feedback
      setTappedRpe(null);
      window.requestAnimationFrame(() => setTappedRpe(rpe));
      window.setTimeout(() => setTappedRpe((curr) => (curr === rpe ? null : curr)), 200);

      // Auto-start stopwatch if stopped at 00:00
      if (!isRunningRef.current && getElapsedMs() === 0) {
        isRunningRef.current = true;
        lastStartPerfRef.current = performance.now();
        lastTenthRenderedRef.current = -1;
        setIsRunning(true);
        rafIdRef.current = requestAnimationFrame(tickLoop);
      }

      const nowMs = Math.round(getElapsedMs());
      const currentEntries = draftRef.current.entries;
      const lastEntry = currentEntries[currentEntries.length - 1];

      // Prevent duplicate click on same RPE within 800ms
      if (lastEntry && lastEntry.rpe === rpe && Math.abs(nowMs - lastEntry.startMs) < 800) {
        playTapBeep(rpe);
        return;
      }

      const newEntry: ChronoRpeEntry = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        rpe,
        startMs: nowMs,
        note: '',
      };

      const nextEntries = [...currentEntries, newEntry];
      playTapBeep(rpe);
      setDisplayMs(nowMs);
      updateChronoRpeDraft({
        entries: nextEntries,
        accumulatedMs: nowMs,
        sessionDate: draftRef.current.sessionDate || formatFrenchSessionDate(),
      });

      const meta = getRpeMeta(rpe);
      showToast(`RPE ${rpe} (${meta.label}) noté à ${formatChronoDuration(nowMs)}`, 'ok');
    },
    [getElapsedMs, playTapBeep, showToast, tickLoop, updateChronoRpeDraft]
  );

  const handleDeleteEntry = useCallback(
    (entryId: string) => {
      const nextEntries = draftRef.current.entries.filter((e) => e.id !== entryId);
      updateChronoRpeDraft({
        entries: nextEntries,
        accumulatedMs: Math.round(getElapsedMs()),
      });
      showToast('Palier supprimé de la timeline.', 'navy');
    },
    [getElapsedMs, showToast, updateChronoRpeDraft]
  );

  const handleUpdateEntryNote = useCallback(
    (entryId: string, noteText: string) => {
      const nextEntries = draftRef.current.entries.map((e) =>
        e.id === entryId ? { ...e, note: noteText } : e
      );
      updateChronoRpeDraft({ entries: nextEntries });
    },
    [updateChronoRpeDraft]
  );

  const executeResetSession = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    const freshDate = formatFrenchSessionDate();
    isRunningRef.current = false;
    accumulatedMsRef.current = 0;
    lastStartPerfRef.current = null;
    lastTenthRenderedRef.current = -1;
    draftRef.current = {
      ...draftRef.current,
      accumulatedMs: 0,
      entries: [],
      sessionDate: freshDate,
    };
    setIsRunning(false);
    setDisplayMs(0);
    setHoveredRpe(null);
    setTappedRpe(null);
    setResetModalOpen(false);
    updateChronoRpeDraft(
      {
        accumulatedMs: 0,
        entries: [],
        sessionDate: freshDate,
      },
      { immediate: true }
    );
    showToast('Séance réinitialisée.', 'navy');
  }, [showToast, updateChronoRpeDraft]);

  const handleRequestReset = useCallback(() => {
    if (getElapsedMs() === 0 && draftRef.current.entries.length === 0) {
      executeResetSession();
      return;
    }
    setResetModalOpen(true);
  }, [executeResetSession, getElapsedMs]);

  const handleSetSport = useCallback(
    (sport: ChronoSport) => {
      updateChronoRpeDraft({ sport });
      showToast(
        sport === 'running' ? 'Mode Course à pied activé' : 'Mode Vélo / Cyclisme activé',
        'navy'
      );
    },
    [showToast, updateChronoRpeDraft]
  );

  const handleToggleSound = useCallback(() => {
    const nextSound = !draftRef.current.soundEnabled;
    updateChronoRpeDraft({ soundEnabled: nextSound });
    showToast(nextSound ? 'Retour sonore RPE activé' : 'Retour sonore RPE coupé', 'navy');
  }, [showToast, updateChronoRpeDraft]);

  const handleExportPdf = useCallback(() => {
    const res = exportChronoTimelineToPDF({
      sessionTitle: draftRef.current.sessionTitle,
      sport: draftRef.current.sport,
      sessionDate: draftRef.current.sessionDate || formatFrenchSessionDate(),
      elapsedMs: Math.round(getElapsedMs()),
      entries: draftRef.current.entries,
    });
    if (res.ok && res.filename) {
      showToast(`PDF exporté avec succès : ${res.filename}`, 'ok');
    } else if (res.error) {
      showToast(res.error, 'warn');
    }
  }, [getElapsedMs, showToast]);

  const handleSaveToHistory = useCallback(async () => {
    if (draftRef.current.entries.length === 0) {
      showToast('Enregistrez au moins un palier RPE avant de sauvegarder la séance.', 'warn');
      return;
    }
    // Pause stopwatch if currently running so saved duration is exact
    let finalMs = Math.round(getElapsedMs());
    if (isRunningRef.current) {
      accumulatedMsRef.current = finalMs;
      isRunningRef.current = false;
      lastStartPerfRef.current = null;
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      setIsRunning(false);
      setDisplayMs(finalMs);
      updateChronoRpeDraft({ accumulatedMs: finalMs });
    }
    const { totalMs } = buildChronoTimelineSegments(draftRef.current.entries, finalMs);
    finalMs = Math.max(finalMs, totalMs);

    setSavingSession(true);
    try {
      await saveChronoRpeSession({
        sessionTitle: draftRef.current.sessionTitle,
        sport: draftRef.current.sport,
        sessionDate: draftRef.current.sessionDate || formatFrenchSessionDate(),
        totalMs: finalMs,
        entries: draftRef.current.entries,
      });
    } finally {
      setSavingSession(false);
    }
  }, [getElapsedMs, saveChronoRpeSession, showToast, updateChronoRpeDraft]);

  const handleLoadSavedSession = useCallback(
    (session: ChronoRpeSavedSession) => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      isRunningRef.current = false;
      lastStartPerfRef.current = null;
      accumulatedMsRef.current = session.totalMs;
      setIsRunning(false);
      setDisplayMs(session.totalMs);
      updateChronoRpeDraft(
        {
          sessionTitle: session.sessionTitle,
          sport: session.sport,
          sessionDate: session.sessionDate || formatFrenchSessionDate(),
          accumulatedMs: session.totalMs,
          entries: structuredClone(session.entries),
        },
        { immediate: true }
      );
      showToast(`Séance « ${session.sessionTitle || "Test d'effort"} » chargée.`, 'ok');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [showToast, updateChronoRpeDraft]
  );

  // Keyboard shortcuts (Space: Start/Pause, 1-9: RPE 1-9, 0: RPE 10, Escape: Close modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setResetModalOpen(false);
        setScaleModalOpen(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (resetModalOpen || scaleModalOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        toggleStopwatch();
        return;
      }

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        recordRpe(Number(e.key));
      } else if (e.key === '0') {
        e.preventDefault();
        recordRpe(10);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [recordRpe, resetModalOpen, scaleModalOpen, toggleStopwatch]);

  // Derived display values
  const safeDisplayMs = Math.max(0, Math.floor(displayMs));
  const totalSeconds = Math.floor(safeDisplayMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const tenths = Math.floor((safeDisplayMs % 1000) / 100);
  const timerMainText =
    hours > 0
      ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const lastEntry = draft.entries.length > 0 ? draft.entries[draft.entries.length - 1] : null;
  const activeRpe = lastEntry ? lastEntry.rpe : null;
  const activeRpeMeta = activeRpe !== null ? getRpeMeta(activeRpe) : null;
  const activeStepElapsedMs = lastEntry ? Math.max(0, safeDisplayMs - lastEntry.startMs) : 0;

  const calibrationRpe = hoveredRpe ?? activeRpe;
  const calibrationMeta = calibrationRpe ? getRpeMeta(calibrationRpe) : null;

  // Timeline segments recompute on whole-second changes or entry edits
  const timelineElapsedMs = isRunning ? totalSeconds * 1000 : safeDisplayMs;
  const { segments, totalMs } = useMemo(
    () => buildChronoTimelineSegments(draft.entries, timelineElapsedMs),
    [draft.entries, timelineElapsedMs]
  );

  // 3-Zone totals
  const totalsByZone = useMemo(() => {
    const map: Record<string, number> = { Z1_TID: 0, Z2_TID: 0, Z3_TID: 0 };
    segments.forEach((seg) => {
      if (seg.rpe <= 0) return;
      const matched = THREE_ZONES_MODEL.find((z) => z.rpes.includes(seg.rpe));
      if (matched) {
        map[matched.key] += seg.durationMs;
      }
    });
    return map;
  }, [segments]);

  // Non-overlapping ruler ticks for proportional bar
  const rulerMarkers = useMemo(() => {
    if (totalMs <= 0) return { markers: [] as { leftPct: number; hex: string; label: string }[], showEnd: false };
    const markers: { leftPct: number; hex: string; label: string }[] = [];
    let lastPlacedPct = -15;
    segments.forEach((seg) => {
      const leftPct = (seg.startMs / totalMs) * 100;
      if (leftPct - lastPlacedPct < 7 && seg.startMs > 0) return;
      lastPlacedPct = leftPct;
      const meta = getRpeMeta(seg.rpe);
      markers.push({
        leftPct: Math.min(leftPct, 94),
        hex: meta.hex,
        label: formatChronoDuration(seg.startMs),
      });
    });
    return { markers, showEnd: 100 - lastPlacedPct >= 8 };
  }, [segments, totalMs]);

  // SVG chart geometry
  const svgChart = useMemo(() => {
    const W = 800;
    const H = 240;
    const padL = 42;
    const padR = 20;
    const padT = 22;
    const padB = 32;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const baseY = padT + plotH;
    const safeTotal = Math.max(totalMs, 1000);

    const bars = segments.map((seg) => {
      const x1 = padL + (seg.startMs / safeTotal) * plotW;
      const x2 = padL + (seg.endMs / safeTotal) * plotW;
      const segW = Math.max(x2 - x1, 2);
      const y = padT + plotH - (seg.rpe / 10) * plotH;
      const h = Math.max(baseY - y, 2);
      const meta = getRpeMeta(seg.rpe);
      return { id: seg.id, rpe: seg.rpe, x1, y, segW, h, hex: meta.hex, startMs: seg.startMs };
    });

    let lastLabelX = -50;
    const markers = bars
      .filter((b) => b.rpe > 0)
      .map((b) => {
        const showLabel = b.x1 - lastLabelX >= 36;
        if (showLabel) lastLabelX = b.x1;
        return {
          id: b.id,
          x: b.x1,
          y: b.y,
          hex: b.hex,
          timeStr: formatChronoDuration(b.startMs),
          showLabel,
          labelY: Math.max(12, b.y - 10),
        };
      });

    const xTicks = [0, 1, 2, 3, 4].map((i) => ({
      i,
      x: padL + (plotW * i) / 4,
      anchor: (i === 0 ? 'start' : i === 4 ? 'end' : 'middle') as 'start' | 'end' | 'middle',
      label: formatChronoDuration((totalMs * i) / 4),
    }));

    return { W, H, padL, padR, padT, padB, plotW, plotH, baseY, bars, markers, xTicks };
  }, [segments, totalMs]);

  const notePlaceholder =
    draft.sport === 'running'
      ? 'Allure / vitesse / FC (ex : 4:10/km, 172 bpm)...'
      : 'Puissance / cadence / FC (ex : 265 W, 168 bpm)...';

  const statusText = isRunning
    ? 'Test en cours'
    : safeDisplayMs > 0
      ? 'En pause'
      : 'Prêt à démarrer';

  return (
    <div className="space-y-5">
      {/* En-tête ChronoRPE + Discipline + Outils */}
      <section className="clinical-card rounded-2xl overflow-hidden">
        <div className="bg-[#0E1C33] text-white px-4 sm:px-6 py-4 border-b border-[#B08D4B]/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#142644] border border-[#B08D4B]/50 flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5 text-[#DFD3BA]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
                  ChronoRPE
                </h2>
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-[#1E355B] text-[#DFD3BA] border border-[#B08D4B]/30">
                  VÉLO &amp; COURSE À PIED
                </span>
              </div>
              <p className="text-xs text-[#A8B6CC] truncate">
                Évaluation des zones d&apos;entraînement (Borg CR10 · Modèle 3 zones SV1 / SV2)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Sélecteur Course / Vélo */}
            <div
              className="inline-flex items-center bg-[#142644] p-1 rounded-xl border border-white/15"
              role="group"
              aria-label="Discipline sportive"
            >
              <button
                id="chrono-sport-running"
                type="button"
                onClick={() => handleSetSport('running')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  draft.sport === 'running'
                    ? 'bg-[#B08D4B] text-[#0E1C33] shadow-xs'
                    : 'text-[#C8D3E3] hover:text-white'
                }`}
              >
                <span aria-hidden="true">🏃</span>
                <span>Course</span>
              </button>
              <button
                id="chrono-sport-cycling"
                type="button"
                onClick={() => handleSetSport('cycling')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  draft.sport === 'cycling'
                    ? 'bg-[#B08D4B] text-[#0E1C33] shadow-xs'
                    : 'text-[#C8D3E3] hover:text-white'
                }`}
              >
                <span aria-hidden="true">🚴</span>
                <span>Vélo</span>
              </button>
            </div>

            {/* Modale Référentiel Échelle RPE */}
            <button
              id="chrono-open-scale-btn"
              type="button"
              onClick={() => setScaleModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#142644] hover:bg-[#1E355B] text-[#DFD3BA] border border-[#B08D4B]/35 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Échelle RPE</span>
            </button>

            {/* Bip sonore */}
            <button
              id="chrono-sound-toggle"
              type="button"
              onClick={handleToggleSound}
              title="Activer/désactiver le bip de confirmation RPE"
              aria-label="Son de confirmation RPE"
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                draft.soundEnabled
                  ? 'bg-[#142644] hover:bg-[#1E355B] text-[#DFD3BA] border-white/15'
                  : 'bg-[#142644]/60 text-[#7F90AA] border-white/10'
              }`}
            >
              {draft.soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Barre d'intitulé de séance + Sauvegarde + Export PDF */}
        <div className="p-4 sm:px-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-white">
          <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <label
              htmlFor="chrono-session-title"
              className="text-[11px] font-bold uppercase tracking-wider text-[#526075] shrink-0"
            >
              Intitulé du test
            </label>
            <input
              id="chrono-session-title"
              type="text"
              value={draft.sessionTitle}
              onChange={(e) => updateChronoRpeDraft({ sessionTitle: e.target.value })}
              placeholder="Ex : Test progressif VMA / Paliers 3 min / Test FTP..."
              className="w-full bg-[#F7F8FA] border border-[#E2E6EE] rounded-xl px-3.5 py-2 text-base sm:text-sm font-medium text-[#0E1C33] placeholder-[#8A97AB] focus:outline-none focus:border-[#142644] focus:bg-white transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              id="chrono-save-session-btn"
              type="button"
              disabled={savingSession}
              onClick={() => void handleSaveToHistory()}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-[#F5EFE2] hover:bg-[#EDE2CC] text-[#8C6D32] border border-[#DFD3BA] transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingSession ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Enregistrer dans l&apos;historique</span>
            </button>

            <button
              id="chrono-export-pdf-btn"
              type="button"
              onClick={handleExportPdf}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-[#142644] hover:bg-[#1E355B] active:scale-[0.99] shadow-xs transition-all cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#DFD3BA]" />
              <span>Exporter en PDF</span>
            </button>
          </div>
        </div>
      </section>

      {/* ZONE PRINCIPALE DE TERRAIN : CHRONOMÈTRE + PAVÉ RPE 1 À 10 */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* 1. BLOC CHRONOMÈTRE (5 colonnes sur lg) */}
        <div className="lg:col-span-5 clinical-card rounded-2xl p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#526075]">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isRunning
                    ? 'bg-[#2E6F5E] animate-pulse'
                    : safeDisplayMs > 0
                      ? 'bg-[#B08D4B]'
                      : 'bg-[#9AA8BE]'
                }`}
              />
              <span>{statusText}</span>
            </span>
            <span className="text-xs font-medium text-[#526075] capitalize">
              {draft.sessionDate || formatFrenchSessionDate()}
            </span>
          </div>

          {/* Affichage numérique géant */}
          <div className="mt-2 mb-4 text-center bg-[#F7F8FA] border border-[#E2E6EE] rounded-2xl py-6 px-4">
            <div className="font-mono font-extrabold tracking-tight text-[#0E1C33] tabular-nums flex items-baseline justify-center">
              <span id="chrono-timer-main" className="text-5xl sm:text-6xl xl:text-7xl">
                {timerMainText}
              </span>
              <span className="text-2xl sm:text-3xl text-[#8A97AB] ml-1">.{tenths}</span>
            </div>

            {/* Indicateur du palier RPE actif */}
            <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#E2E6EE] text-xs sm:text-sm font-semibold text-[#0E1C33] shadow-2xs">
              {activeRpeMeta && activeRpe !== null ? (
                <>
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: activeRpeMeta.hex }}
                  />
                  <span>
                    RPE {activeRpe} ({activeRpeMeta.label})
                  </span>
                  <span className="text-[#9AA8BE]">•</span>
                  <span className="font-mono font-bold tabular-nums">
                    {formatChronoDuration(activeStepElapsedMs)}
                  </span>
                </>
              ) : (
                <span className="text-[#526075]">Aucun RPE sélectionné</span>
              )}
            </div>
          </div>

          {/* Commandes du chronomètre */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <button
                id="chrono-start-stop-btn"
                type="button"
                onClick={toggleStopwatch}
                className={`col-span-2 sm:col-span-1 flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl text-sm sm:text-base font-extrabold text-white active:scale-[0.98] shadow-sm transition-all cursor-pointer ${
                  isRunning
                    ? 'bg-[#B08D4B] hover:bg-[#9C7A3D]'
                    : 'bg-[#2E6F5E] hover:bg-[#255C4E]'
                }`}
              >
                {isRunning ? (
                  <>
                    <Pause className="w-5 h-5 fill-current" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5 fill-current" />
                    <span>{safeDisplayMs > 0 ? 'Reprendre' : 'Démarrer'}</span>
                  </>
                )}
              </button>

              <button
                id="chrono-reset-btn"
                type="button"
                onClick={handleRequestReset}
                className="col-span-2 sm:col-span-1 flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl text-sm sm:text-base font-bold text-[#142644] bg-[#EEF2F7] hover:bg-[#E2E8F0] border border-[#D4DDE9] active:scale-[0.98] transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Réinitialiser</span>
              </button>
            </div>
            <p className="text-xs text-center text-[#526075]">
              Astuce : cliquer sur un RPE démarre automatiquement le chrono s&apos;il est à zéro.
            </p>
            <p className="hidden lg:block text-[11px] text-center text-[#7D8BA1]">
              Raccourcis clavier : <kbd className="px-1.5 py-0.5 rounded bg-[#EEF2F7] text-[#142644] font-mono text-[10px]">Espace</kbd> Chrono ·{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-[#EEF2F7] text-[#142644] font-mono text-[10px]">1</kbd>–
              <kbd className="px-1.5 py-0.5 rounded bg-[#EEF2F7] text-[#142644] font-mono text-[10px]">9</kbd> &amp;{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-[#EEF2F7] text-[#142644] font-mono text-[10px]">0</kbd> RPE 1 à 10
            </p>
          </div>
        </div>

        {/* 2. PAVÉ RPE INTERACTIF 1 À 10 (7 colonnes sur lg) */}
        <div className="lg:col-span-7 clinical-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-[#0E1C33]">
                Échelle RPE — Calibrage détaillé de la perception de l&apos;effort
              </h3>
              <p className="text-xs sm:text-sm text-[#526075]">
                Appuyez sur le niveau ressenti à chaque changement de palier ou d&apos;intensité
              </p>
            </div>
            <button
              type="button"
              onClick={() => setScaleModalOpen(true)}
              className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#EEF2F7] text-[#142644] border border-[#D4DDE9] hover:bg-[#E2E8F0] transition-colors cursor-pointer"
            >
              Échelle complète
            </button>
          </div>

          {/* Grille des 10 gros pavés tactiles */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3">
            {RPE_VALUES.map((rpe) => {
              const meta = getRpeMeta(rpe);
              const isActive = activeRpe === rpe;
              const isTapped = tappedRpe === rpe;
              return (
                <button
                  key={rpe}
                  id={`chrono-rpe-btn-${rpe}`}
                  type="button"
                  onClick={() => recordRpe(rpe)}
                  onMouseEnter={() => setHoveredRpe(rpe)}
                  onMouseLeave={() => setHoveredRpe(null)}
                  className={`group relative flex flex-col items-center justify-between p-2.5 sm:p-3 rounded-xl border-2 text-center transition-all duration-150 active:scale-95 cursor-pointer select-none ${meta.btnBg} ${meta.btnBorder} ${
                    isActive
                      ? 'ring-3 ring-[#142644]/40 scale-[1.02] shadow-md'
                      : ''
                  } ${isTapped ? 'animate-tap' : ''}`}
                >
                  <div className="w-full flex items-center justify-between">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: meta.hex }}
                    />
                    <span className="text-[9px] font-extrabold uppercase tracking-tight px-1.5 py-0.5 rounded bg-white/85 text-[#0E1C33]">
                      {meta.shortZone}
                    </span>
                  </div>
                  <span className="font-mono text-2xl sm:text-3xl font-extrabold text-[#0E1C33] my-0.5 leading-none tabular-nums">
                    {rpe}
                  </span>
                  <span className="text-[10px] font-extrabold text-[#0E1C33] leading-tight line-clamp-1 uppercase">
                    {meta.label}
                  </span>
                  <span className="text-[9px] font-semibold text-[#526075] leading-tight line-clamp-1 mt-0.5">
                    {meta.zone}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Encart de calibrage détaillé en direct (mot pour mot) */}
          <div className="mt-4 p-3.5 sm:p-4 rounded-xl bg-[#F7F8FA] border border-[#E2E6EE]">
            {calibrationMeta ? (
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2.5">
                  <span
                    className="inline-flex items-center justify-center px-2 py-0.5 rounded-md text-xs font-mono font-extrabold text-white"
                    style={{ backgroundColor: calibrationMeta.hex }}
                  >
                    {calibrationMeta.levelBadge}
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold text-[#0E1C33] uppercase">
                    {calibrationMeta.label}
                  </span>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-md ${calibrationMeta.badgeBg}`}
                  >
                    {calibrationMeta.zone}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-lg bg-white border border-[#E2E6EE]">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8C6D32] mb-1">
                      RESPIRATION
                    </div>
                    <p className="text-[#334155] leading-relaxed">{calibrationMeta.respiration}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-[#E2E6EE]">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8C6D32] mb-1">
                      RESSENTI MUSCULAIRE
                    </div>
                    <p className="text-[#334155] leading-relaxed">
                      {calibrationMeta.ressentiMusculaire}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white border border-[#E2E6EE]">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#8C6D32] mb-1">
                      TEST DE LA PAROLE
                    </div>
                    <p className="text-[#334155] leading-relaxed">{calibrationMeta.testParole}</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#526075]">
                <span className="font-bold uppercase tracking-wider text-[#142644]">
                  Repères de calibrage :
                </span>
                <span>
                  Survolez ou cliquez sur un niveau RPE (1 à 10) pour afficher les critères exacts
                  de respiration, ressenti musculaire et test de la parole.
                </span>
              </div>
            )}
          </div>

          {/* Note exacte Borg CR10 */}
          <div className="mt-3 pt-2.5 border-t border-[#E2E6EE] text-[11px] text-[#526075] leading-snug">
            <span className="font-semibold text-[#0E1C33]">
              Basé sur l&apos;échelle modifiée de Borg (CR10).
            </span>{' '}
            La perception de l&apos;effort intègre des signaux physiologiques, neuromusculaires et
            psychologiques.
          </div>
        </div>
      </section>

      {/* SECTION TIMELINE VISUELLE, COURBE & RÉPARTITION DES 3 ZONES */}
      <section className="clinical-card rounded-2xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#0E1C33]">
              Timeline de la séance &amp; Analyse des zones
            </h3>
            <p className="text-xs sm:text-sm text-[#526075]">
              Visualisation chronologique de votre montée en charge et du temps passé par zone RPE
            </p>
          </div>
          <div className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#EEF2F7] text-[#142644] border border-[#D4DDE9] tabular-nums">
            {draft.entries.length <= 1
              ? `${draft.entries.length} palier enregistré`
              : `${draft.entries.length} paliers enregistrés`}
          </div>
        </div>

        {draft.entries.length === 0 ? (
          <div className="py-10 px-4 text-center border-2 border-dashed border-[#E2E6EE] rounded-2xl bg-[#F7F8FA]/60">
            <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-[#EEF2F7] text-[#526075] flex items-center justify-center">
              <BarChart2 className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-[#0E1C33]">Aucune donnée sur la timeline</h4>
            <p className="text-xs text-[#526075] max-w-md mx-auto mt-1">
              Lancez le chronomètre et cliquez sur votre niveau RPE (1 à 10) au fil de votre test
              d&apos;effort pour construire automatiquement votre chronologie.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* 1. Frise chronologique proportionnelle + instants de changement */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[#526075] mb-2">
                <span>Frise chronologique proportionnelle &amp; instants de changement</span>
                <span>
                  Durée totale :{' '}
                  <strong className="font-mono text-[#0E1C33] tabular-nums">
                    {formatChronoDuration(totalMs)}
                  </strong>
                </span>
              </div>

              <div className="w-full h-9 rounded-xl bg-[#EEF2F7] p-1 flex items-center gap-1 overflow-hidden">
                {totalMs <= 0 && segments.length > 0 ? (
                  (() => {
                    const last = segments[segments.length - 1];
                    const meta = getRpeMeta(last.rpe);
                    return (
                      <div
                        className="h-full w-full rounded-lg flex items-center justify-center text-xs font-bold text-white tabular-nums"
                        style={{ backgroundColor: meta.hex }}
                      >
                        RPE {last.rpe} ({formatChronoDuration(last.startMs)})
                      </div>
                    );
                  })()
                ) : (
                  segments.map((seg) => {
                    const pct = totalMs > 0 ? (seg.durationMs / totalMs) * 100 : 0;
                    if (pct <= 0.2) return null;
                    const meta = getRpeMeta(seg.rpe);
                    return (
                      <div
                        key={seg.id}
                        style={{ width: `${pct}%`, backgroundColor: meta.hex }}
                        title={
                          seg.rpe > 0
                            ? `Changement à ${formatChronoDuration(seg.startMs)} • RPE ${seg.rpe} (${meta.label}) • ${formatChronoDuration(seg.startMs)} → ${formatChronoDuration(seg.endMs)}`
                            : `Avant 1er RPE (${formatChronoDuration(seg.durationMs)})`
                        }
                        className="h-full rounded-lg flex items-center justify-center text-[11px] font-extrabold text-white transition-all duration-300 overflow-hidden px-1.5 whitespace-nowrap tabular-nums"
                      >
                        {pct >= 14
                          ? seg.rpe > 0
                            ? `${formatChronoDuration(seg.startMs)} · RPE ${seg.rpe}`
                            : formatChronoDuration(seg.startMs)
                          : pct >= 6 && seg.rpe > 0
                            ? `RPE ${seg.rpe}`
                            : ''}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Règle graduée des instants de changement */}
              <div className="relative w-full h-5 mt-1.5 select-none">
                {totalMs <= 0 && segments.length > 0 ? (
                  <span className="absolute left-0 top-0 font-mono text-[11px] font-bold text-[#526075] tabular-nums">
                    {formatChronoDuration(segments[segments.length - 1].startMs)}
                  </span>
                ) : (
                  <>
                    {rulerMarkers.markers.map((m, idx) => (
                      <div
                        key={`${m.label}-${idx}`}
                        className="absolute top-0 flex flex-col items-start"
                        style={{ left: `${m.leftPct}%` }}
                      >
                        <span
                          className="w-0.5 h-1.5 rounded-full mb-0.5"
                          style={{ backgroundColor: m.hex }}
                        />
                        <span className="font-mono text-[10px] sm:text-[11px] font-bold text-[#526075] leading-none tabular-nums">
                          {m.label}
                        </span>
                      </div>
                    ))}
                    {rulerMarkers.showEnd && (
                      <div className="absolute right-0 top-0 flex flex-col items-end">
                        <span className="w-0.5 h-1.5 rounded-full bg-[#9AA8BE] mb-0.5" />
                        <span className="font-mono text-[10px] sm:text-[11px] font-semibold text-[#7D8BA1] leading-none tabular-nums">
                          {formatChronoDuration(totalMs)}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* 2. Courbe d'évolution RPE / Temps (SVG Vectoriel Responsive) */}
            <div className="bg-[#F7F8FA] border border-[#E2E6EE] rounded-2xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#526075]">
                  Courbe d&apos;évolution RPE / Temps
                </span>
                <span className="text-xs text-[#7D8BA1]">Repérage des seuils d&apos;effort</span>
              </div>
              <div className="w-full overflow-x-auto">
                <svg
                  className="w-full h-56 sm:h-64 block min-w-[460px]"
                  viewBox={`0 0 ${svgChart.W} ${svgChart.H}`}
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Courbe d'évolution RPE en fonction du temps"
                >
                  {[2, 4, 6, 8, 10].map((level) => {
                    const y = svgChart.padT + svgChart.plotH - (level / 10) * svgChart.plotH;
                    return (
                      <g key={level}>
                        <line
                          x1={svgChart.padL}
                          y1={y}
                          x2={svgChart.W - svgChart.padR}
                          y2={y}
                          stroke="#E2E6EE"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                        />
                        <text
                          x={svgChart.padL - 8}
                          y={y + 4}
                          textAnchor="end"
                          fill="#526075"
                          fontSize="11"
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                          fontWeight="700"
                        >
                          {level}
                        </text>
                      </g>
                    );
                  })}

                  <line
                    x1={svgChart.padL}
                    y1={svgChart.baseY}
                    x2={svgChart.W - svgChart.padR}
                    y2={svgChart.baseY}
                    stroke="#CBD3E1"
                    strokeWidth="1.5"
                  />

                  {svgChart.bars.map((b) => (
                    <g key={b.id}>
                      <rect
                        x={b.x1}
                        y={b.y}
                        width={b.segW}
                        height={b.h}
                        fill={b.hex}
                        fillOpacity="0.22"
                      />
                      <line
                        x1={b.x1}
                        y1={b.y}
                        x2={b.x1 + b.segW}
                        y2={b.y}
                        stroke={b.hex}
                        strokeWidth="3.5"
                        strokeLinecap="round"
                      />
                    </g>
                  ))}

                  {svgChart.markers.map((m) => (
                    <g key={`marker-${m.id}`}>
                      <line
                        x1={m.x}
                        y1={m.y}
                        x2={m.x}
                        y2={svgChart.baseY}
                        stroke={m.hex}
                        strokeWidth="1"
                        strokeDasharray="2 2"
                        strokeOpacity="0.7"
                      />
                      <circle
                        cx={m.x}
                        cy={m.y}
                        r="4.5"
                        fill={m.hex}
                        stroke="#FFFFFF"
                        strokeWidth="1.8"
                      />
                      {m.showLabel && (
                        <>
                          <rect
                            x={m.x - 18}
                            y={m.labelY - 9}
                            width="36"
                            height="12"
                            rx="3"
                            fill="#FFFFFF"
                            stroke={m.hex}
                            strokeWidth="0.9"
                          />
                          <text
                            x={m.x}
                            y={m.labelY}
                            textAnchor="middle"
                            fill="#0E1C33"
                            fontSize="9"
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                            fontWeight="700"
                          >
                            {m.timeStr}
                          </text>
                        </>
                      )}
                    </g>
                  ))}

                  {svgChart.xTicks.map((t) => (
                    <text
                      key={t.i}
                      x={t.x}
                      y={svgChart.H - 8}
                      textAnchor={t.anchor}
                      fill="#526075"
                      fontSize="11"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      fontWeight="600"
                    >
                      {t.label}
                    </text>
                  ))}
                </svg>
              </div>
            </div>

            {/* 3. Temps cumulé par zone d'entraînement (Modèle à 3 zones TID) */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#526075]">
                  Temps cumulé par zone d&apos;entraînement (Modèle à 3 zones)
                </h4>
                <span className="text-[11px] font-medium text-[#7D8BA1]">
                  Distribution d&apos;intensité (TID : SV1 / SV2)
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {THREE_ZONES_MODEL.map((z) => {
                  const durMs = totalsByZone[z.key] || 0;
                  const pct = totalMs > 0 ? Math.round((durMs / totalMs) * 100) : 0;
                  return (
                    <div
                      key={z.key}
                      className="p-3.5 rounded-xl bg-[#F7F8FA] border border-[#E2E6EE] flex flex-col justify-between gap-2"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0E1C33] leading-tight">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: z.hex }}
                            />
                            <span>{z.name}</span>
                          </span>
                          <span
                            className="text-xs font-extrabold font-mono shrink-0 tabular-nums"
                            style={{ color: z.hex }}
                          >
                            {pct}%
                          </span>
                        </div>
                        <p className="text-[11px] text-[#526075] mt-1">{z.subtitle}</p>
                      </div>
                      <div>
                        <div className="w-full h-1.5 rounded-full bg-[#E2E6EE] overflow-hidden mb-2">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${pct}%`, backgroundColor: z.hex }}
                          />
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="font-mono text-lg font-extrabold text-[#0E1C33] tabular-nums">
                            {formatChronoDuration(durMs)}
                          </div>
                          <div className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-white border border-[#E2E6EE] text-[#526075]">
                            {z.rpeRange}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4. Liste chronologique détaillée (éditable) */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#526075] mb-3">
                Détail chronologique des paliers (ajoutez vos repères vitesse / watts / FC)
              </h4>
              <div className="space-y-2.5">
                {segments.map((seg) => {
                  const meta = getRpeMeta(seg.rpe);
                  if (seg.isSynthetic) {
                    return (
                      <div
                        key={seg.id}
                        className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#F7F8FA] border border-dashed border-[#CBD3E1] text-xs text-[#526075]"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="px-2 py-0.5 rounded-md font-mono font-bold bg-[#EEF2F7] text-[#142644] tabular-nums">
                            00:00 → {formatChronoDuration(seg.endMs)}
                          </span>
                          <span>Temps écoulé avant le premier relevé RPE</span>
                        </div>
                        <span className="font-mono font-bold tabular-nums">
                          {formatChronoDuration(seg.durationMs)}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={seg.id}
                      className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F7F8FA] border border-[#E2E6EE] hover:border-[#CBD4E2] transition-colors"
                    >
                      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-white border border-[#E2E6EE] text-xs font-mono font-bold text-[#526075] flex items-center justify-center shrink-0 tabular-nums">
                          {seg.index}
                        </span>

                        <span
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF2F7] border border-[#D4DDE9] text-[#142644] font-mono text-xs font-extrabold shrink-0 tabular-nums"
                          title="Temps global auquel le changement de RPE a été enregistré"
                        >
                          <Clock className="w-3.5 h-3.5 shrink-0 text-[#B08D4B]" />
                          <span>Changement à {formatChronoDuration(seg.startMs)}</span>
                        </span>

                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-extrabold text-white shrink-0"
                          style={{ backgroundColor: meta.hex }}
                        >
                          <span>RPE {seg.rpe}</span>
                          <span className="opacity-90 font-semibold">• {meta.label}</span>
                        </span>

                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-md ${meta.badgeBg}`}
                        >
                          {meta.zone}
                        </span>

                        <div className="text-xs font-mono text-[#526075] tabular-nums">
                          <span>{formatChronoDuration(seg.startMs)}</span>
                          <span className="text-[#9AA8BE]"> → </span>
                          <span>{formatChronoDuration(seg.endMs)}</span>
                          <span className="ml-1.5 font-extrabold text-[#0E1C33]">
                            ({formatChronoDuration(seg.durationMs)})
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 lg:w-72 shrink-0">
                        <input
                          type="text"
                          value={seg.note}
                          onChange={(e) => handleUpdateEntryNote(seg.id, e.target.value)}
                          placeholder={notePlaceholder}
                          className="w-full bg-white border border-[#E2E6EE] rounded-lg px-2.5 py-1.5 text-base sm:text-xs text-[#0E1C33] placeholder-[#8A97AB] focus:outline-none focus:border-[#142644] transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(seg.id)}
                          title="Supprimer ce palier"
                          aria-label="Supprimer ce palier"
                          className="p-1.5 rounded-lg text-[#7D8BA1] hover:text-[#9E4747] hover:bg-[#F8EEEE] transition-colors cursor-pointer shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* HISTORIQUE DES TESTS CHRONORPE SAUVEGARDÉS */}
      <section className="clinical-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#F5EFE2] border border-[#DFD3BA] flex items-center justify-center">
              <History className="w-4 h-4 text-[#8C6D32]" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-[#0E1C33]">
                Historique des tests ChronoRPE sauvegardés
              </h3>
              <p className="text-xs text-[#526075]">
                Retrouvez vos anciens tests vélo et course à pied, rechargez-les ou exportez leur
                rapport PDF à tout moment.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-[#EEF2F7] text-[#142644] tabular-nums">
            {chronoRpeSavedSessions.length}{' '}
            {chronoRpeSavedSessions.length > 1 ? 'séances' : 'séance'}
          </span>
        </div>

        {chronoRpeSavedSessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E2E6EE] bg-[#F7F8FA] p-5 text-center text-xs text-[#526075]">
            {user
              ? 'Aucun test sauvegardé pour le moment. Une fois votre test terminé, cliquez sur « Enregistrer dans l’historique » ci-dessus.'
              : 'Connectez-vous avec Google ou cliquez sur « Enregistrer dans l’historique » après un test pour archiver vos séances sur tous vos appareils.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {chronoRpeSavedSessions.map((sess) => {
              const { segments: previewSegs, totalMs: previewTotal } = buildChronoTimelineSegments(
                sess.entries,
                sess.totalMs
              );
              const isConfirming = confirmDeleteId === sess.id;
              return (
                <div
                  key={sess.id}
                  className="p-4 rounded-xl bg-[#F7F8FA] border border-[#E2E6EE] hover:border-[#CBD4E2] transition-colors flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                              sess.sport === 'cycling'
                                ? 'bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]'
                                : 'bg-[#EEF2F7] text-[#142644] border border-[#D4DDE9]'
                            }`}
                          >
                            {sess.sport === 'cycling' ? '🚴 Vélo' : '🏃 Course'}
                          </span>
                          <span className="text-[11px] text-[#526075] capitalize">
                            {sess.sessionDate}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-[#0E1C33] mt-1 truncate">
                          {sess.sessionTitle || "Test d'effort RPE"}
                        </h4>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-sm font-extrabold text-[#0E1C33] tabular-nums">
                          {formatChronoDuration(sess.totalMs)}
                        </div>
                        <div className="text-[10px] text-[#526075] tabular-nums">
                          {sess.entries.length}{' '}
                          {sess.entries.length > 1 ? 'paliers' : 'palier'}
                        </div>
                      </div>
                    </div>

                    {/* Mini frise aperçu */}
                    {previewSegs.length > 0 && previewTotal > 0 && (
                      <div className="w-full h-2.5 rounded-full bg-[#E2E6EE] overflow-hidden flex gap-0.5 p-0.5 mt-2">
                        {previewSegs.map((ps) => {
                          const pct = (ps.durationMs / previewTotal) * 100;
                          if (pct <= 0.5) return null;
                          return (
                            <span
                              key={ps.id}
                              style={{ width: `${pct}%`, backgroundColor: getRpeMeta(ps.rpe).hex }}
                              className="h-full rounded-full"
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E6EE]">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleLoadSavedSession(sess)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-[#EEF2F7] text-[#142644] border border-[#D4DDE9] transition-colors cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>Charger</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const res = exportChronoTimelineToPDF({
                            sessionTitle: sess.sessionTitle,
                            sport: sess.sport,
                            sessionDate: sess.sessionDate,
                            elapsedMs: sess.totalMs,
                            entries: sess.entries,
                          });
                          if (res.ok && res.filename) {
                            showToast(`PDF exporté : ${res.filename}`, 'ok');
                          } else if (res.error) {
                            showToast(res.error, 'warn');
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#142644] hover:bg-[#1E355B] text-white transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#DFD3BA]" />
                        <span>PDF</span>
                      </button>
                    </div>

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            void deleteChronoRpeSession(sess.id);
                          }}
                          className="px-2 py-1 rounded-md text-[11px] font-bold bg-[#9E4747] text-white hover:bg-[#863B3B] cursor-pointer"
                        >
                          Confirmer
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-md text-[11px] font-semibold bg-white border border-[#E2E6EE] text-[#526075] cursor-pointer"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(sess.id)}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-[#7D8BA1] hover:text-[#9E4747] hover:bg-[#F8EEEE] transition-colors cursor-pointer"
                        title="Supprimer de l'historique"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Supprimer</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* MODALE DE CONFIRMATION DE RÉINITIALISATION */}
      {resetModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="chrono-reset-modal-title"
          className="safe-overlay fixed inset-0 z-50 flex items-center justify-center bg-[#0E1C33]/60 backdrop-blur-xs p-4"
          onClick={() => setResetModalOpen(false)}
        >
          <div
            className="bg-white border border-[#E2E6EE] rounded-2xl max-w-md w-full p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="chrono-reset-modal-title" className="text-lg font-bold text-[#0E1C33] mb-2">
              Nouvelle séance ?
            </h3>
            <p className="text-sm text-[#526075] mb-6 leading-relaxed">
              Cette action va remettre le chronomètre à zéro et effacer tous les paliers RPE
              enregistrés sur la timeline actuelle. Vos séances déjà enregistrées dans
              l&apos;historique restent intactes.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setResetModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#526075] hover:bg-[#EEF2F7] transition-colors cursor-pointer"
              >
                Annuler
              </button>
              <button
                id="chrono-confirm-reset-btn"
                type="button"
                onClick={executeResetSession}
                className="px-4 py-2.5 rounded-xl text-sm font-bold text-white bg-[#9E4747] hover:bg-[#863B3B] shadow-xs transition-colors cursor-pointer"
              >
                Oui, réinitialiser
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALE RÉFÉRENTIEL INTÉGRAL DE L'ÉCHELLE RPE (MOT POUR MOT) */}
      {scaleModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="chrono-scale-modal-title"
          className="safe-overlay fixed inset-0 z-50 flex items-center justify-center bg-[#0E1C33]/65 backdrop-blur-xs p-3 sm:p-5"
          onClick={() => setScaleModalOpen(false)}
        >
          <div
            className="bg-white border border-[#E2E6EE] rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#0E1C33] text-white border-b border-[#B08D4B]/35 flex items-center justify-between gap-3">
              <div>
                <h3
                  id="chrono-scale-modal-title"
                  className="text-lg font-extrabold tracking-tight text-white"
                >
                  Échelle RPE
                </h3>
                <p className="text-xs sm:text-sm text-[#DFD3BA]">
                  Calibrage détaillé de la perception de l&apos;effort
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScaleModalOpen(false)}
                aria-label="Fermer l'échelle RPE"
                className="p-2 rounded-xl text-[#A8B6CC] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-3 bg-[#F7F8FA]">
              {RPE_REFERENCE_LEVELS.map((lvl) => (
                <div
                  key={lvl.levelBadge}
                  className="rounded-2xl border border-[#E2E6EE] bg-white overflow-hidden"
                >
                  <div
                    className="px-4 py-3 border-b border-[#E2E6EE] flex flex-wrap items-center justify-between gap-2"
                    style={{ borderLeft: `5px solid ${lvl.hex}` }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="font-mono text-base sm:text-lg font-extrabold px-2.5 py-0.5 rounded-lg text-white tabular-nums"
                        style={{ backgroundColor: lvl.hex }}
                      >
                        {lvl.levelBadge}
                      </span>
                      <span className="text-sm sm:text-base font-extrabold text-[#0E1C33] tracking-tight">
                        {lvl.label}
                      </span>
                    </div>
                    <span className="text-xs font-extrabold px-2.5 py-1 rounded-lg bg-[#F7F8FA] border border-[#E2E6EE] text-[#142644]">
                      {lvl.zone}
                    </span>
                  </div>
                  <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs sm:text-sm">
                    <div>
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#8C6D32] mb-1">
                        RESPIRATION
                      </div>
                      <p className="text-[#334155] leading-relaxed">{lvl.respiration}</p>
                    </div>
                    <div>
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#8C6D32] mb-1">
                        RESSENTI MUSCULAIRE
                      </div>
                      <p className="text-[#334155] leading-relaxed">{lvl.ressentiMusculaire}</p>
                    </div>
                    <div>
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#8C6D32] mb-1">
                        TEST DE LA PAROLE
                      </div>
                      <p className="text-[#334155] leading-relaxed">{lvl.testParole}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-5 py-3 border-t border-[#E2E6EE] bg-white text-xs text-[#526075]">
              Basé sur l&apos;échelle modifiée de Borg (CR10). La perception de l&apos;effort
              intègre des signaux physiologiques, neuromusculaires et psychologiques.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
