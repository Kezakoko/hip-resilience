import React, { useMemo } from 'react';
import { Bike, Footprints, Info, Layers } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  buildPhysiologicalZones,
  formatPace,
  parseTimeToSeconds,
  PHASE_TID_DISTRIBUTION,
} from '../engine/calculations';
import type { HybridPlannerParams, ZoneModelMode } from '../types/hybridPlanner';

interface ZonesViewProps {
  params: HybridPlannerParams;
  zoneModel: ZoneModelMode;
  onChangeZoneModel: (mode: ZoneModelMode) => void;
  onUpdateParams: (patch: Partial<HybridPlannerParams>) => void;
}

export const ZonesView: React.FC<ZonesViewProps> = ({
  params,
  zoneModel,
  onChangeZoneModel,
  onUpdateParams,
}) => {
  const { runZones, bikeZones } = useMemo(
    () => buildPhysiologicalZones(params, zoneModel),
    [params, zoneModel]
  );

  const targetPaceStr = useMemo(() => {
    const sec = parseTimeToSeconds(params.targetTimeStr, 3600);
    return formatPace(sec / Math.max(1, params.distanceKm || 10));
  }, [params.distanceKm, params.targetTimeStr]);

  const parseNum = (val: string, fallback: number, min: number, max: number) => {
    const n = parseFloat(val.replace(',', '.'));
    if (Number.isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  return (
    <div className="space-y-5">
      {/* 1. Toggle 3 Zones / 5 Zones + Barre d'édition rapide synchronisée */}
      <section className="clinical-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-[#0E1C33]">
              Zones physiologiques Course à pied × Vélo
            </h3>
            <p className="text-xs text-[#526075]">
              Ancrées sur vos seuils ventilatoires (VT1 / VT2), votre allure cible ({targetPaceStr})
              et votre décalage cardiaque vélo ({params.bikeHrOffsetBpm} bpm).
            </p>
          </div>

          <div
            className="inline-flex items-center bg-[#F7F8FA] p-1 rounded-xl border border-[#E2E6EE]"
            role="group"
            aria-label="Modèle de zones physiologiques"
          >
            <button
              id="hp-zones-3z"
              type="button"
              onClick={() => onChangeZoneModel('3z')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                zoneModel === '3z'
                  ? 'bg-[#142644] text-white shadow-2xs'
                  : 'text-[#526075] hover:text-[#142644]'
              }`}
            >
              Modèle 3 Zones (Défaut)
            </button>
            <button
              id="hp-zones-5z"
              type="button"
              onClick={() => onChangeZoneModel('5z')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                zoneModel === '5z'
                  ? 'bg-[#142644] text-white shadow-2xs'
                  : 'text-[#526075] hover:text-[#142644]'
              }`}
            >
              Vue 5 Zones
            </button>
          </div>
        </div>

        {/* Barre d'édition rapide synchronisée des seuils */}
        <div className="p-3 rounded-xl bg-[#F7F8FA] border border-[#E2E6EE] grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#526075] mb-0.5">
              Chrono cible
            </label>
            <input
              type="text"
              value={params.targetTimeStr}
              onChange={(e) => onUpdateParams({ targetTimeStr: e.target.value })}
              className="w-full px-2 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#526075] mb-0.5">
              FC VT1 (bpm)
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
              className="w-full px-2 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#526075] mb-0.5">
              FC VT2 (bpm)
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
              className="w-full px-2 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-white border border-[#E2E6EE] rounded-lg focus:outline-none focus:border-[#142644]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#8C6D32] mb-0.5">
              Offset FC vélo
            </label>
            <input
              type="number"
              min={-15}
              max={-10}
              value={params.bikeHrOffsetBpm}
              onChange={(e) =>
                onUpdateParams({
                  bikeHrOffsetBpm: Math.round(parseNum(e.target.value, -12, -15, -10)),
                })
              }
              className="w-full px-2 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-white border border-[#DFD3BA] rounded-lg focus:outline-none focus:border-[#8C6D32]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#8C6D32] mb-0.5">
              FTP vélo (W)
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
              className="w-full px-2 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-white border border-[#DFD3BA] rounded-lg focus:outline-none focus:border-[#8C6D32]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#8C6D32] mb-0.5">
              VT1 vélo (W)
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
              className="w-full px-2 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-white border border-[#DFD3BA] rounded-lg focus:outline-none focus:border-[#8C6D32]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#526075] mb-0.5">
              Poids (kg)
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
              className="w-full px-2 py-1.5 text-base sm:text-xs font-bold tabular-nums bg-white border border-[#E2E6EE] rounded-lg placeholder:font-normal focus:outline-none focus:border-[#142644]"
            />
          </div>
        </div>
      </section>

      {/* 2. DOUBLE TABLEAU COMPARATIF COURSE / VÉLO */}
      <section className="grid grid-cols-1 2xl:grid-cols-2 gap-5">
        {/* Tableau Course à pied */}
        <div className="clinical-card rounded-2xl overflow-hidden border-t-4 border-t-[#142644]">
          <div className="px-4 py-3 bg-[#EEF2F7] border-b border-[#DCE4F0] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Footprints className="w-4 h-4 text-[#142644]" />
              <h4 className="text-sm font-extrabold text-[#0E1C33]">Zones Course à pied</h4>
            </div>
            <span className="text-[11px] font-bold text-[#142644] tabular-nums">
              Allure cible : {targetPaceStr}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs tabular-nums min-w-[540px]">
              <thead>
                <tr className="bg-[#FAFBFD] border-b border-[#E2E6EE] text-[10px] font-bold uppercase tracking-wider text-[#526075]">
                  <th className="sticky left-0 z-10 bg-[#FAFBFD] px-3 py-2 border-r border-[#EEF2F7]">
                    Zone
                  </th>
                  <th className="px-3 py-2">Allure</th>
                  <th className="px-3 py-2">% Cible</th>
                  <th className="px-3 py-2">FC Course</th>
                  <th className="px-3 py-2">RPE</th>
                  <th className="px-3 py-2">Ressenti respiratoire</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {runZones.map((row) => (
                  <tr key={row.zone} className="bg-white hover:bg-[#FAFBFD]">
                    <td className="sticky left-0 z-10 bg-inherit px-3 py-2.5 border-r border-[#EEF2F7]">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-flex items-center justify-center px-2 py-0.5 rounded text-[11px] font-extrabold text-white shrink-0"
                          style={{ backgroundColor: row.color }}
                        >
                          {row.zone}
                        </span>
                        <span className="font-bold text-[#0E1C33] whitespace-nowrap">
                          {row.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-extrabold text-[#142644] whitespace-nowrap">
                      {row.paceRange}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-[#526075] whitespace-nowrap">
                      {row.targetPctRange}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-[#0E1C33] whitespace-nowrap">
                      {row.hrRange}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-[#8C6D32] whitespace-nowrap">
                      {row.rpe}
                    </td>
                    <td className="px-3 py-2.5 text-[#526075] leading-snug max-w-[200px]">
                      {row.breathing}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Tableau Vélo */}
        <div className="clinical-card rounded-2xl overflow-hidden border-t-4 border-t-[#B08D4B]">
          <div className="px-4 py-3 bg-[#F5EFE2] border-b border-[#DFD3BA] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bike className="w-4 h-4 text-[#8C6D32]" />
              <h4 className="text-sm font-extrabold text-[#0E1C33]">
                Zones Vélo (Puissance &amp; FC ajustée)
              </h4>
            </div>
            <span className="text-[11px] font-bold text-[#8C6D32] tabular-nums">
              FTP : {params.bikeFtpWatts} W · Offset {params.bikeHrOffsetBpm} bpm
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs tabular-nums min-w-[560px]">
              <thead>
                <tr className="bg-[#FAFBFD] border-b border-[#E2E6EE] text-[10px] font-bold uppercase tracking-wider text-[#526075]">
                  <th className="sticky left-0 z-10 bg-[#FAFBFD] px-3 py-2 border-r border-[#EEF2F7]">
                    Zone
                  </th>
                  <th className="px-3 py-2">Puissance</th>
                  <th className="px-3 py-2">% FTP / W/kg</th>
                  <th className="px-3 py-2">FC Vélo</th>
                  <th className="px-3 py-2">RPE</th>
                  <th className="px-3 py-2">Cadence / Usage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F7]">
                {bikeZones.map((row) => (
                  <tr key={row.zone} className="bg-white hover:bg-[#FAFBFD]">
                    <td className="sticky left-0 z-10 bg-inherit px-3 py-2.5 border-r border-[#EEF2F7]">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-flex items-center justify-center px-2 py-0.5 rounded text-[11px] font-extrabold text-white shrink-0"
                          style={{ backgroundColor: row.color }}
                        >
                          {row.zone}
                        </span>
                        <span className="font-bold text-[#0E1C33] whitespace-nowrap">
                          {row.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-extrabold text-[#8C6D32] whitespace-nowrap">
                      {row.powerWatts}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-semibold text-[#0E1C33]">{row.ftpPctRange}</div>
                      {params.weightKg && (
                        <div className="text-[10px] text-[#526075]">{row.wPerKg}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-[#142644] whitespace-nowrap">
                      {row.hrAdjustedRange}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-[#8C6D32] whitespace-nowrap">
                      {row.rpe}
                    </td>
                    <td className="px-3 py-2.5 text-[#526075] leading-snug max-w-[210px]">
                      {row.usage}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 3. GRAPHIQUE TID EMPILÉ + ENCADRÉ PÉDAGOGIQUE */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 clinical-card rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-1">
            <Layers className="w-4 h-4 text-[#B08D4B]" />
            <h4 className="text-sm font-extrabold text-[#0E1C33]">
              Distribution d’Intensité (TID) pyramidale par phase Canova
            </h4>
          </div>
          <p className="text-[11px] text-[#526075] mb-3">
            Répartition cible en % du temps total (Course + Vélo) dans le modèle physiologique 3
            zones (VT1 / VT2).
          </p>

          <div className="w-full h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={PHASE_TID_DISTRIBUTION}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EE" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fontSize: 11, fill: '#526075' }}
                />
                <YAxis
                  type="category"
                  dataKey="phaseLabel"
                  width={92}
                  tick={{ fontSize: 11, fill: '#0E1C33', fontWeight: 700 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E6EE',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                  formatter={(val, name) => [
                    `${val} %`,
                    name === 'z1Pct'
                      ? 'Z1 (≤ VT1)'
                      : name === 'z2Pct'
                        ? 'Z2 (VT1–VT2)'
                        : 'Z3 (> VT2)',
                  ]}
                />
                <Legend
                  wrapperStyle={{ fontSize: '11px' }}
                  formatter={(v) =>
                    v === 'z1Pct'
                      ? 'Z1 Basse intensité (≤ VT1)'
                      : v === 'z2Pct'
                        ? 'Z2 Modérée / Seuil (VT1–VT2)'
                        : 'Z3 Haute intensité (> VT2)'
                  }
                />
                <Bar dataKey="z1Pct" stackId="tid" fill="#2E6F5E" barSize={22} />
                <Bar dataKey="z2Pct" stackId="tid" fill="#B08D4B" barSize={22} />
                <Bar dataKey="z3Pct" stackId="tid" fill="#9E4747" radius={[0, 4, 4, 0]} barSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 clinical-card rounded-2xl p-4 sm:p-5 bg-[#FAFBFD] space-y-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#0E1C33]">
            <Info className="w-4 h-4 text-[#142644]" />
            <span>Repères clés de pilotage croisé</span>
          </div>

          <div className="space-y-2.5 text-xs text-[#334155] leading-relaxed">
            <div className="p-3 rounded-xl bg-white border border-[#E2E6EE]">
              <strong className="text-[#142644] block mb-0.5">
                Décalage cardiaque vélo ({params.bikeHrOffsetBpm} bpm)
              </strong>
              En cyclisme, la masse musculaire active est plus localisée et le poids du corps est
              porté : à stress métabolique identique (VT1 / VT2), la FC est naturellement inférieure
              de 10 à 15 bpm par rapport à la course à pied.
            </div>

            <div className="p-3 rounded-xl bg-white border border-[#E2E6EE]">
              <strong className="text-[#8C6D32] block mb-0.5">
                Priorité Puissance (Watts / % FTP) &amp; RPE sur vélo
              </strong>
              Ne cherchez pas à « monter » votre FC vélo au niveau de vos seuils course : pilotez
              d’abord vos séances home trainer ou route aux <strong>Watts</strong> (VT1 / FTP) et au{' '}
              <strong>RPE</strong>.
            </div>

            <div className="p-3 rounded-xl bg-white border border-[#E2E6EE]">
              <strong className="text-[#2E6F5E] block mb-0.5">
                Éviter la « zone grise » involontaire
              </strong>
              Maintenez vos sorties d’endurance fondamentale strictement sous <strong>VT1</strong>{' '}
              (en course comme à vélo) afin de réserver la <strong>Z2</strong> aux blocs ciblés
              (allure spécifique, seuil, double seuil croisé) et absorber le volume global.
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
