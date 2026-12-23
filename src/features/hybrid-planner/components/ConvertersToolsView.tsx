import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Calculator,
  ChevronDown,
  ChevronUp,
  Gauge,
  HeartPulse,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  classifyHrZone3,
  computeBikeTSS,
  computeCanovaPaceTable,
  computeRunRTSS,
  evaluateBjsmStatus,
  formatClockDuration,
  formatPace,
  parsePaceToSeconds,
  parseTimeToSeconds,
  round1,
} from '../engine/calculations';
import type { HybridPlannerParams } from '../types/hybridPlanner';

interface ConvertersToolsViewProps {
  params: HybridPlannerParams;
  defaultBjsmRefKm: number;
  onUpdateParams: (patch: Partial<HybridPlannerParams>) => void;
}

export const ConvertersToolsView: React.FC<ConvertersToolsViewProps> = ({
  params,
  defaultBjsmRefKm,
  onUpdateParams,
}) => {
  const efPaceSec = useMemo(() => parsePaceToSeconds(params.efPaceStr, 330), [params.efPaceStr]);
  const targetPaceSec = useMemo(
    () => parseTimeToSeconds(params.targetTimeStr, 3600) / Math.max(1, params.distanceKm || 10),
    [params.distanceKm, params.targetTimeStr]
  );

  // Collapsible optional physiological reference bar (for users who mainly train by RPE)
  const [physioOpen, setPhysioOpen] = useState<boolean>(false);

  // Tool 1: Duration <-> Distance (Run <-> Bike)
  const [convMode, setConvMode] = useState<'run_to_bike' | 'bike_to_run'>('run_to_bike');
  const [runInputKm, setRunInputKm] = useState<number>(10);
  const [bikeInputMin, setBikeInputMin] = useState<number>(90);

  // Tool 2: HR Offset (Run <-> Bike)
  const [hrDir, setHrDir] = useState<'run_to_bike' | 'bike_to_run'>('run_to_bike');
  const [hrInput, setHrInput] = useState<number>(params.hrVt1RunBpm);

  // Tool 3: TSS (Bike) & rTSS (Run)
  const [bikeTssMin, setBikeTssMin] = useState<number>(75);
  const [bikeTssNp, setBikeTssNp] = useState<number>(Math.round(params.bikeFtpWatts * 0.8));
  const [runTssMin, setRunTssMin] = useState<number>(55);
  const [runTssPaceStr, setRunTssPaceStr] = useState<string>(params.efPaceStr);

  // Tool 4: Quick BJSM 2025 checker
  const initialRef = Math.max(5, round1(defaultBjsmRefKm || 12));
  const [bjsmMax30d, setBjsmMax30d] = useState<number>(initialRef);
  const [bjsmPlanned, setBjsmPlanned] = useState<number>(round1(initialRef * 1.08));

  const parseNum = (val: string, fallback: number, min: number, max: number) => {
    const n = parseFloat(val.replace(',', '.'));
    if (Number.isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  // Calculations Tool 1
  const runToBikeMin = Math.round(((runInputKm * efPaceSec) / 60) * params.bikeRatio);
  const runDurationMin = Math.round((runInputKm * efPaceSec) / 60);
  const bikeToRunMin = Math.round(bikeInputMin / params.bikeRatio);
  const bikeToRunKm = round1((bikeToRunMin * 60) / efPaceSec);

  // Calculations Tool 2
  const offset = params.bikeHrOffsetBpm;
  const convertedHr =
    hrDir === 'run_to_bike' ? Math.max(70, hrInput + offset) : Math.min(220, hrInput - offset);
  const hrZoneRunRef = hrDir === 'run_to_bike' ? hrInput : convertedHr;
  const hrZoneBadge = classifyHrZone3(hrZoneRunRef, params.hrVt1RunBpm, params.hrVt2RunBpm);

  // Calculations Tool 3
  const bikeTssRes = computeBikeTSS(bikeTssMin, bikeTssNp, params.bikeFtpWatts);
  const runThresholdPaceSec = targetPaceSec * 0.98;
  const runTssRes = computeRunRTSS(
    runTssMin,
    parsePaceToSeconds(runTssPaceStr, efPaceSec),
    runThresholdPaceSec
  );

  // Calculations Tool 4
  const bjsmRes = evaluateBjsmStatus(bjsmPlanned, bjsmMax30d);

  // Calculations Tool 5
  const canovaRows = useMemo(() => computeCanovaPaceTable(targetPaceSec), [targetPaceSec]);

  return (
    <div className="space-y-5">
      {/* Repères physiologiques optionnels (déplacés ici pour alléger Plan & Volumes) */}
      <section className="clinical-card rounded-2xl overflow-hidden">
        <button
          id="hp-tools-physio-toggle"
          type="button"
          onClick={() => setPhysioOpen((v) => !v)}
          aria-expanded={physioOpen}
          className="w-full px-4 sm:px-5 py-3 bg-[#F7F8FA] hover:bg-[#EEF2F7]/70 flex flex-wrap items-center justify-between gap-2 text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5 flex-wrap min-w-0">
            <HeartPulse className="w-4 h-4 text-[#9E4747] shrink-0" />
            <span className="text-xs sm:text-sm font-extrabold text-[#0E1C33]">
              Repères physiologiques
            </span>
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA]">
              Optionnel
            </span>
            <span className="text-[11px] text-[#526075] tabular-nums">
              EF {formatPace(efPaceSec)} · VT1 {params.hrVt1RunBpm} / VT2 {params.hrVt2RunBpm} bpm ·
              Offset {params.bikeHrOffsetBpm} bpm · FTP {params.bikeFtpWatts} W
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#142644] shrink-0">
            <span>{physioOpen ? 'Replier' : 'Régler'}</span>
            {physioOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {physioOpen && (
          <div className="p-4 sm:p-5 bg-white border-t border-[#E2E6EE] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#526075] mb-1">
                Allure EF (min:sec/km)
              </label>
              <input
                type="text"
                value={params.efPaceStr}
                onChange={(e) => onUpdateParams({ efPaceStr: e.target.value })}
                placeholder="5:30"
                className="w-full px-2.5 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#526075] mb-1">
                FC Max course (bpm)
              </label>
              <input
                type="number"
                min={130}
                max={220}
                value={params.hrMaxBpm}
                onChange={(e) =>
                  onUpdateParams({ hrMaxBpm: Math.round(parseNum(e.target.value, 188, 130, 220)) })
                }
                className="w-full px-2.5 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#526075] mb-1">
                FC VT1 course (bpm)
              </label>
              <input
                type="number"
                min={100}
                max={200}
                value={params.hrVt1RunBpm}
                onChange={(e) =>
                  onUpdateParams({
                    hrVt1RunBpm: Math.round(parseNum(e.target.value, 148, 100, 200)),
                  })
                }
                className="w-full px-2.5 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#526075] mb-1">
                FC VT2 course (bpm)
              </label>
              <input
                type="number"
                min={115}
                max={210}
                value={params.hrVt2RunBpm}
                onChange={(e) =>
                  onUpdateParams({
                    hrVt2RunBpm: Math.round(parseNum(e.target.value, 172, 115, 210)),
                  })
                }
                className="w-full px-2.5 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#8C6D32] mb-1">
                Offset FC vélo ({params.bikeHrOffsetBpm} bpm)
              </label>
              <input
                type="range"
                min={-15}
                max={-10}
                step={1}
                value={params.bikeHrOffsetBpm}
                onChange={(e) => onUpdateParams({ bikeHrOffsetBpm: Number(e.target.value) })}
                aria-label="Décalage FC vélo"
                className="w-full mt-2 clinical-slider"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#8C6D32] mb-1">
                FTP vélo (Watts)
              </label>
              <input
                type="number"
                min={80}
                max={550}
                value={params.bikeFtpWatts}
                onChange={(e) =>
                  onUpdateParams({
                    bikeFtpWatts: Math.round(parseNum(e.target.value, 250, 80, 550)),
                  })
                }
                className="w-full px-2.5 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-[#F7F8FA] focus:bg-white border border-[#DFD3BA] rounded-lg focus:outline-none focus:border-[#8C6D32]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#8C6D32] mb-1">
                VT1 vélo (Watts)
              </label>
              <input
                type="number"
                min={50}
                max={450}
                value={params.bikeVt1Watts}
                onChange={(e) =>
                  onUpdateParams({
                    bikeVt1Watts: Math.round(parseNum(e.target.value, 185, 50, 450)),
                  })
                }
                className="w-full px-2.5 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-[#F7F8FA] focus:bg-white border border-[#DFD3BA] rounded-lg focus:outline-none focus:border-[#8C6D32]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-[#526075] mb-1">
                Poids (kg, pour W/kg)
              </label>
              <input
                type="number"
                min={35}
                max={160}
                step={0.5}
                value={params.weightKg ?? ''}
                placeholder="Optionnel"
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  onUpdateParams({
                    weightKg: raw ? parseNum(raw, 70, 35, 160) : null,
                  });
                }}
                className="w-full px-2.5 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-[#F7F8FA] focus:bg-white border border-[#E2E6EE] rounded-lg placeholder:font-normal focus:outline-none focus:border-[#142644]"
              />
            </div>
          </div>
        )}
      </section>

      {/* Grille des 5 calculateurs temps réel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. CONVERTISSEUR DURÉE <-> DISTANCE (COURSE <-> VÉLO) */}
        <section className="clinical-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#EEF2F7] text-[#142644] flex items-center justify-center shrink-0">
                <ArrowLeftRight className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-[#0E1C33]">
                  1. Durée ↔ Distance (Course ↔ Vélo)
                </h3>
                <p className="text-[11px] text-[#526075] tabular-nums">
                  Ratio actif : <strong>{params.bikeRatio}×</strong> · Allure EF :{' '}
                  <strong>{formatPace(efPaceSec)}</strong>
                </p>
              </div>
            </div>

            <div className="inline-flex bg-[#F7F8FA] p-0.5 rounded-lg border border-[#E2E6EE]">
              <button
                type="button"
                onClick={() => setConvMode('run_to_bike')}
                className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                  convMode === 'run_to_bike' ? 'bg-[#142644] text-white' : 'text-[#526075]'
                }`}
              >
                Course → Vélo
              </button>
              <button
                type="button"
                onClick={() => setConvMode('bike_to_run')}
                className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                  convMode === 'bike_to_run' ? 'bg-[#B08D4B] text-[#0E1C33]' : 'text-[#526075]'
                }`}
              >
                Vélo → Course
              </button>
            </div>
          </div>

          {convMode === 'run_to_bike' ? (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#526075] mb-1">
                  Distance course à remplacer (km)
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  step={0.5}
                  value={runInputKm}
                  onChange={(e) => setRunInputKm(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-full px-3 py-2 text-base sm:text-sm font-bold tabular-nums bg-[#F7F8FA] border border-[#E2E6EE] rounded-xl focus:outline-none focus:border-[#142644]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F5EFE2]/70 border border-[#DFD3BA] tabular-nums">
                <div>
                  <span className="block text-[10px] font-bold uppercase text-[#526075]">
                    Durée course EF
                  </span>
                  <strong className="text-lg font-extrabold text-[#0E1C33]">
                    {formatClockDuration(runDurationMin * 60)}
                  </strong>
                  <span className="block text-[11px] text-[#526075]">{runDurationMin} min</span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-[#8C6D32]">
                    Équivalent vélo ({params.bikeRatio}×)
                  </span>
                  <strong className="text-lg font-extrabold text-[#8C6D32]">
                    {formatClockDuration(runToBikeMin * 60)}
                  </strong>
                  <span className="block text-[11px] text-[#8C6D32]">{runToBikeMin} min vélo</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#526075] mb-1">
                  Durée séance vélo (minutes)
                </label>
                <input
                  type="number"
                  min={10}
                  max={600}
                  step={5}
                  value={bikeInputMin}
                  onChange={(e) => setBikeInputMin(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="w-full px-3 py-2 text-base sm:text-sm font-bold tabular-nums bg-[#F7F8FA] border border-[#E2E6EE] rounded-xl focus:outline-none focus:border-[#8C6D32]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#EEF2F7] border border-[#D4DDE9] tabular-nums">
                <div>
                  <span className="block text-[10px] font-bold uppercase text-[#142644]">
                    Équivalent course (km)
                  </span>
                  <strong className="text-lg font-extrabold text-[#142644]">
                    {bikeToRunKm} km
                  </strong>
                  <span className="block text-[11px] text-[#526075]">
                    à {formatPace(efPaceSec)}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase text-[#526075]">
                    Durée course équivalente
                  </span>
                  <strong className="text-lg font-extrabold text-[#0E1C33]">
                    {formatClockDuration(bikeToRunMin * 60)}
                  </strong>
                  <span className="block text-[11px] text-[#526075]">
                    {bikeToRunMin} min course
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 2. DÉCALAGE FC (COURSE <-> VÉLO) */}
        <section className="clinical-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#F8EEEE] text-[#9E4747] flex items-center justify-center shrink-0">
                <HeartPulse className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-[#0E1C33]">
                  2. Décalage FC (Course ↔ Vélo)
                </h3>
                <p className="text-[11px] text-[#526075] tabular-nums">
                  Décalage actif : <strong>{offset} bpm</strong> (VT1 : {params.hrVt1RunBpm} · VT2 :{' '}
                  {params.hrVt2RunBpm})
                </p>
              </div>
            </div>

            <div className="inline-flex bg-[#F7F8FA] p-0.5 rounded-lg border border-[#E2E6EE]">
              <button
                type="button"
                onClick={() => setHrDir('run_to_bike')}
                className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                  hrDir === 'run_to_bike' ? 'bg-[#142644] text-white' : 'text-[#526075]'
                }`}
              >
                Course → Vélo
              </button>
              <button
                type="button"
                onClick={() => setHrDir('bike_to_run')}
                className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                  hrDir === 'bike_to_run' ? 'bg-[#B08D4B] text-[#0E1C33]' : 'text-[#526075]'
                }`}
              >
                Vélo → Course
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#526075] mb-1">
              {hrDir === 'run_to_bike'
                ? 'Fréquence cardiaque Course (bpm)'
                : 'Fréquence cardiaque Vélo (bpm)'}
            </label>
            <input
              type="number"
              min={80}
              max={220}
              value={hrInput}
              onChange={(e) =>
                setHrInput(Math.max(80, Math.min(220, parseInt(e.target.value, 10) || 120)))
              }
              className="w-full px-3 py-2 text-base sm:text-sm font-bold tabular-nums bg-[#F7F8FA] border border-[#E2E6EE] rounded-xl focus:outline-none focus:border-[#142644]"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-[#F7F8FA] border border-[#E2E6EE] flex flex-wrap items-center justify-between gap-3">
            <div className="tabular-nums">
              <span className="block text-[10px] font-bold uppercase text-[#526075]">
                {hrDir === 'run_to_bike' ? 'FC équivalente Vélo' : 'FC équivalente Course'}
              </span>
              <strong className="text-2xl font-extrabold text-[#0E1C33]">{convertedHr} bpm</strong>
            </div>
            <span
              className="px-3 py-1.5 rounded-lg text-xs font-extrabold text-white"
              style={{ backgroundColor: hrZoneBadge.color }}
            >
              {hrZoneBadge.label}
            </span>
          </div>
        </section>

        {/* 3. CALCULATEUR TSS (VÉLO) & rTSS (COURSE) */}
        <section className="clinical-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#F5EFE2] text-[#8C6D32] flex items-center justify-center shrink-0">
              <Activity className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#0E1C33]">
                3. Calculateur TSS (Vélo) &amp; rTSS (Course)
              </h3>
              <p className="text-[11px] text-[#526075] tabular-nums">
                FTP : {params.bikeFtpWatts} W · Allure seuil réf. :{' '}
                {formatPace(runThresholdPaceSec)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Vélo TSS */}
            <div className="p-3 rounded-xl bg-[#F5EFE2]/60 border border-[#DFD3BA] space-y-2.5">
              <div className="text-xs font-extrabold text-[#8C6D32]">Vélo — TSS Puissance</div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-[#526075] mb-0.5">
                    Durée (min)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={600}
                    value={bikeTssMin}
                    onChange={(e) => setBikeTssMin(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full px-2 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-white border border-[#DFD3BA] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-[#526075] mb-0.5">
                    NP (Watts)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={600}
                    value={bikeTssNp}
                    onChange={(e) => setBikeTssNp(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full px-2 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-white border border-[#DFD3BA] rounded-lg"
                  />
                </div>
              </div>
              <div className="flex items-baseline justify-between pt-1 border-t border-[#DFD3BA]/70 tabular-nums">
                <span className="text-[11px] font-semibold text-[#526075]">
                  IF : <strong className="text-[#0E1C33]">{bikeTssRes.intensityFactor}</strong>
                </span>
                <span className="text-lg font-extrabold text-[#8C6D32]">
                  {bikeTssRes.tss} <span className="text-xs font-bold">TSS</span>
                </span>
              </div>
            </div>

            {/* Course rTSS */}
            <div className="p-3 rounded-xl bg-[#EEF2F7]/75 border border-[#D4DDE9] space-y-2.5">
              <div className="text-xs font-extrabold text-[#142644]">Course — rTSS Allure</div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-[#526075] mb-0.5">
                    Durée (min)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={600}
                    value={runTssMin}
                    onChange={(e) => setRunTssMin(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full px-2 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-white border border-[#D4DDE9] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-[#526075] mb-0.5">
                    Allure moy.
                  </label>
                  <input
                    type="text"
                    value={runTssPaceStr}
                    onChange={(e) => setRunTssPaceStr(e.target.value)}
                    placeholder="5:15"
                    className="w-full px-2 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-white border border-[#D4DDE9] rounded-lg"
                  />
                </div>
              </div>
              <div className="flex items-baseline justify-between pt-1 border-t border-[#D4DDE9] tabular-nums">
                <span className="text-[11px] font-semibold text-[#526075]">
                  IF : <strong className="text-[#0E1C33]">{runTssRes.intensityFactor}</strong>
                </span>
                <span className="text-lg font-extrabold text-[#142644]">
                  {runTssRes.rtss} <span className="text-xs font-bold">rTSS</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 4. VÉRIFICATEUR RAPIDE BJSM 2025 */}
        <section className="clinical-card rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#EDF5F2] text-[#2E6F5E] flex items-center justify-center shrink-0">
              <Gauge className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#0E1C33]">
                4. Vérificateur Rapide BJSM 2025 (+10 % / 30 j)
              </h3>
              <p className="text-[11px] text-[#526075]">
                Testez instantanément une sortie longue face à votre max des 30 derniers jours
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#526075] mb-1">
                Plus longue sortie 30 j (km)
              </label>
              <input
                type="number"
                min={1}
                max={150}
                step={0.5}
                value={bjsmMax30d}
                onChange={(e) => setBjsmMax30d(Math.max(1, parseFloat(e.target.value) || 1))}
                className="w-full px-3 py-2 text-base sm:text-sm font-bold tabular-nums bg-[#F7F8FA] border border-[#E2E6EE] rounded-xl focus:outline-none focus:border-[#142644]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#526075] mb-1">
                Sortie longue prévue (km)
              </label>
              <input
                type="number"
                min={1}
                max={180}
                step={0.5}
                value={bjsmPlanned}
                onChange={(e) => setBjsmPlanned(Math.max(0, parseFloat(e.target.value) || 0))}
                className="w-full px-3 py-2 text-base sm:text-sm font-bold tabular-nums bg-[#F7F8FA] border border-[#E2E6EE] rounded-xl focus:outline-none focus:border-[#142644]"
              />
            </div>
          </div>

          <div
            className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 tabular-nums ${
              bjsmRes.status === 'ok'
                ? 'bg-[#EDF5F2] border-[#C5DFD7] text-[#2E6F5E]'
                : bjsmRes.status === 'watch'
                  ? 'bg-[#F5EFE2] border-[#DFD3BA] text-[#8C6D32]'
                  : 'bg-[#F8EEEE] border-[#E4C5C5] text-[#9E4747]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {bjsmRes.status === 'exceeded' ? (
                <ShieldAlert className="w-5 h-5 shrink-0" />
              ) : (
                <ShieldCheck className="w-5 h-5 shrink-0" />
              )}
              <div>
                <div className="text-xs font-extrabold uppercase">
                  {bjsmRes.status === 'ok'
                    ? 'Feu Vert — Progression sûre'
                    : bjsmRes.status === 'watch'
                      ? 'Feu Orange — Proche du plafond (+7 à +10 %)'
                      : 'Feu Rouge — Dépassement > +10 %'}
                </div>
                <div className="text-[11px] opacity-90">
                  Variation :{' '}
                  <strong>
                    {bjsmRes.deltaPct > 0 ? '+' : ''}
                    {bjsmRes.deltaPct} %
                  </strong>{' '}
                  · Plafond recommandé (×1,10) : <strong>{bjsmRes.ceilingKm} km</strong>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. CALCULATEUR D'ALLURES CANOVA (80% -> 105%) — PLEINE LARGEUR */}
        <section className="lg:col-span-2 clinical-card rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#142644] text-[#DFD3BA] flex items-center justify-center shrink-0">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#0E1C33]">
                5. Table d’Allures Canova (80 % → 105 %)
              </h3>
              <p className="text-[11px] text-[#526075] tabular-nums">
                Base 100 % : <strong>{formatPace(targetPaceSec)}</strong> (
                {Math.round(params.distanceKm * 10) / 10} km en {params.targetTimeStr})
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs tabular-nums min-w-[560px]">
              <thead>
                <tr className="bg-[#EEF2F7] border-b border-[#DCE4F0] text-[10px] font-bold uppercase text-[#142644]">
                  <th className="sticky left-0 bg-[#EEF2F7] px-3 py-2">% Cible</th>
                  <th className="px-3 py-2">Usage / Zone Canova</th>
                  <th className="px-3 py-2">Allure</th>
                  <th className="px-3 py-2">Vitesse</th>
                  <th className="px-3 py-2">400 m</th>
                  <th className="px-3 py-2">1000 m</th>
                  <th className="px-3 py-2">5 km</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {canovaRows.map((row) => {
                  const isTarget = row.pct === 100;
                  return (
                    <tr
                      key={row.pct}
                      className={
                        isTarget ? 'bg-[#F5EFE2]/75 font-bold' : 'bg-white hover:bg-[#FAFBFD]'
                      }
                    >
                      <td className="sticky left-0 bg-inherit px-3 py-2 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-extrabold ${
                            isTarget
                              ? 'bg-[#B08D4B] text-[#0E1C33]'
                              : 'bg-[#EEF2F7] text-[#142644]'
                          }`}
                        >
                          {row.pct} %
                        </span>
                      </td>
                      <td className="px-3 py-2 text-[#526075] whitespace-nowrap">{row.label}</td>
                      <td className="px-3 py-2 font-extrabold text-[#0E1C33] whitespace-nowrap">
                        {row.paceStr}
                      </td>
                      <td className="px-3 py-2 text-[#526075] whitespace-nowrap">
                        {row.speedKmh} km/h
                      </td>
                      <td className="px-3 py-2 text-[#526075] whitespace-nowrap">
                        {row.split400m}
                      </td>
                      <td className="px-3 py-2 font-semibold text-[#142644] whitespace-nowrap">
                        {row.split1000m}
                      </td>
                      <td className="px-3 py-2 font-semibold text-[#0E1C33] whitespace-nowrap">
                        {row.split5k}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
