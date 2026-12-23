import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Cloud,
  FolderOpen,
  Gauge,
  Loader2,
  Route,
  Save,
  Sliders,
  Trash2,
  Wrench,
} from 'lucide-react';
import { DISTANCE_PRESETS } from '../engine/presets';
import { useHybridPlannerStore } from '../hooks/useHybridPlannerStore';
import type { HybridSubTab } from '../types/hybridPlanner';
import { ConvertersToolsView } from './ConvertersToolsView';
import { ParamsPanel } from './ParamsPanel';
import { PlanVolumesView } from './PlanVolumesView';
import { SourcesModal } from './SourcesModal';
import { ZonesView } from './ZonesView';

export const HybridPlannerTab: React.FC = () => {
  const {
    state,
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
  } = useHybridPlannerStore();

  const [subTab, setSubTab] = useState<HybridSubTab>('plan');
  const [desktopParamsOpen, setDesktopParamsOpen] = useState<boolean>(true);
  const [mobileParamsOpen, setMobileParamsOpen] = useState<boolean>(false);
  const [sourcesOpen, setSourcesOpen] = useState<boolean>(false);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState<boolean>(false);
  const [savingNamed, setSavingNamed] = useState<boolean>(false);

  const presetLabel =
    state.params.distancePreset === 'ultra'
      ? `Ultra / Trail (${state.params.distanceKm} km)`
      : DISTANCE_PRESETS[state.params.distancePreset].label;

  const handleSaveNamed = async () => {
    setSavingNamed(true);
    try {
      await saveCurrentAsNamedPlan();
    } finally {
      setSavingNamed(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Compact Internal Header (no second global navbar) */}
      <section className="clinical-card rounded-2xl overflow-hidden no-print">
        <div className="bg-[#0E1C33] text-white px-4 sm:px-6 py-3.5 border-b border-[#B08D4B]/35 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#142644] border border-[#B08D4B]/50 flex items-center justify-center shrink-0">
              <Route className="w-5 h-5 text-[#DFD3BA]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold tracking-tight text-white">
                  Planification Hybride Course × Vélo
                </h2>
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#1E355B] text-[#DFD3BA] border border-[#B08D4B]/30 tabular-nums">
                  {presetLabel} · {state.params.durationWeeks} sem. · Affût.{' '}
                  {planSummary.effectiveTaperWeeks} sem.
                </span>
              </div>
              <p className="text-xs text-[#A8B6CC] truncate">
                Périodisation Canova · Équivalence vélo Menges · Garde-fou BJSM 2025
              </p>
            </div>
          </div>

          {/* Right Utilities: Sync pill, Saved Plans, Params Toggle, Sources */}
          <div className="flex flex-wrap items-center gap-2">
            {user && (
              <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#142644] border border-white/10 text-[11px] text-[#C8D3E3]">
                {syncStatus === 'syncing' || syncStatus === 'loading' ? (
                  <>
                    <Loader2 className="w-3 h-3 text-[#DFD3BA] animate-spin" />
                    <span>Synchro…</span>
                  </>
                ) : (
                  <>
                    <Cloud className="w-3 h-3 text-[#5DB89E]" />
                    <span>Synchronisé</span>
                  </>
                )}
              </span>
            )}

            <button
              id="hp-save-plan-btn"
              type="button"
              disabled={savingNamed}
              onClick={() => void handleSaveNamed()}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#B08D4B] hover:bg-[#C19D59] text-[#0E1C33] transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingNamed ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Enregistrer</span>
            </button>

            <button
              id="hp-saved-plans-btn"
              type="button"
              onClick={() => setSavedDrawerOpen((v) => !v)}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                savedDrawerOpen
                  ? 'bg-[#F5EFE2] text-[#0E1C33] border-[#DFD3BA]'
                  : 'bg-[#142644] hover:bg-[#1E355B] text-white border-white/15'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5 text-[#DFD3BA]" />
              <span>Mes plans ({savedPlans.length})</span>
            </button>

            <button
              id="hp-sources-btn"
              type="button"
              onClick={() => setSourcesOpen(true)}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#142644] hover:bg-[#1E355B] text-[#DFD3BA] border border-[#B08D4B]/35 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sources &amp; Méthodologie</span>
              <span className="sm:hidden">Sources</span>
            </button>
          </div>
        </div>

        {/* Sub-tab Switcher Bar + Paramètres du plan Toggle */}
        <div className="px-4 sm:px-6 py-2.5 bg-white flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'plan', label: 'Plan & Volumes', icon: BarChart3 },
                { id: 'zones', label: 'Zones', icon: Gauge },
                { id: 'tools', label: 'Convertisseur & Outils', icon: Wrench },
              ] as { id: HybridSubTab; label: string; icon: React.FC<{ className?: string }> }[]
            ).map((item) => {
              const Icon = item.icon;
              const active = subTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`hp-subtab-${item.id}`}
                  type="button"
                  onClick={() => setSubTab(item.id)}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#142644] text-white shadow-2xs'
                      : 'bg-[#F7F8FA] text-[#526075] hover:text-[#142644] border border-[#E2E6EE]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#DFD3BA]' : 'text-[#526075]'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {!user && hasUnsavedChanges && (
              <button
                type="button"
                onClick={() => void savePendingWithAuth()}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#F5EFE2] text-[#8C6D32] border border-[#DFD3BA] hover:bg-[#ECE1C9] cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Sauvegarder (Google)</span>
              </button>
            )}

            {/* Desktop sidebar toggle */}
            <button
              id="hp-params-toggle-desktop"
              type="button"
              onClick={() => setDesktopParamsOpen((v) => !v)}
              className={`hidden xl:inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                desktopParamsOpen
                  ? 'bg-[#EEF2F7] text-[#142644] border-[#142644]/30'
                  : 'bg-white text-[#526075] border-[#E2E6EE] hover:border-[#142644]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 text-[#B08D4B]" />
              <span>{desktopParamsOpen ? 'Masquer paramètres' : 'Paramètres du plan'}</span>
            </button>

            {/* Mobile / Tablet drawer trigger */}
            <button
              id="hp-params-toggle-mobile"
              type="button"
              onClick={() => setMobileParamsOpen(true)}
              className="xl:hidden min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#EEF2F7] text-[#142644] border border-[#D4DDE9] hover:bg-[#E1E9F4] cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 text-[#B08D4B]" />
              <span>Paramètres du plan</span>
            </button>
          </div>
        </div>

        {/* Collapsible Saved Plans Bar */}
        {savedDrawerOpen && (
          <div className="px-4 sm:px-6 py-3.5 bg-[#F7F8FA] border-t border-[#E2E6EE]">
            {savedPlans.length === 0 ? (
              <p className="text-xs text-[#526075]">
                Aucun plan archivé pour le moment. Donnez un nom à votre plan dans les paramètres
                puis cliquez sur <strong>Enregistrer</strong> pour sauvegarder plusieurs objectifs
                (ex. 10 km, Marathon, Ultra).
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {savedPlans.map((sp) => (
                  <div
                    key={sp.id}
                    className="p-3 rounded-xl bg-white border border-[#E2E6EE] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0E1C33] truncate">{sp.name}</div>
                      <div className="text-[11px] text-[#526075] tabular-nums">
                        {sp.distanceLabel} · {sp.durationWeeks} sem.
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          loadNamedPlan(sp.id);
                          setSavedDrawerOpen(false);
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#EEF2F7] text-[#142644] hover:bg-[#142644] hover:text-white transition-colors cursor-pointer"
                      >
                        Charger
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNamedPlan(sp.id)}
                        aria-label={`Supprimer le plan ${sp.name}`}
                        className="p-1.5 rounded-lg text-[#8694A8] hover:text-[#9E4747] hover:bg-[#F8EEEE] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Main Content Layout: Optional Left Sidebar (Desktop) + Active Sub-Tab */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {desktopParamsOpen && (
          <aside className="hidden xl:block xl:col-span-3 sticky top-20 no-print">
            <ParamsPanel
              params={state.params}
              planSummary={planSummary}
              onUpdateParams={updateParams}
              onApplyPreset={applyDistancePreset}
              onResetAll={resetAll}
            />
          </aside>
        )}

        <div className={desktopParamsOpen ? 'xl:col-span-9 min-w-0' : 'xl:col-span-12 min-w-0'}>
          {subTab === 'plan' && (
            <PlanVolumesView
              state={state}
              planSummary={planSummary}
              profileComparison={profileComparison}
              manualOverrideCount={manualOverrideCount}
              onUpdateWeekOverride={updateWeekOverride}
              onClearManualOverrides={clearManualOverrides}
              onChangeLoadChartUnit={(unit) => updateUiPreferences({ loadChartUnit: unit })}
              onSelectProfile={(profile) => updateParams({ progressionProfile: profile }, true)}
              onImportJson={importFromJsonString}
              showToast={showToast}
            />
          )}

          {subTab === 'zones' && (
            <ZonesView
              params={state.params}
              zoneModel={state.uiPreferences.zoneModel}
              onChangeZoneModel={(zoneModel) => updateUiPreferences({ zoneModel })}
              onUpdateParams={updateParams}
            />
          )}

          {subTab === 'tools' && (
            <ConvertersToolsView
              params={state.params}
              defaultBjsmRefKm={planSummary.s1LongRunKm}
              onUpdateParams={updateParams}
            />
          )}
        </div>
      </div>

      {/* Mobile / Tablet Slide-Over Drawer for Parameters */}
      {mobileParamsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Paramètres du plan hybride"
          className="safe-top fixed inset-0 z-50 xl:hidden flex justify-end bg-[#0E1C33]/55 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileParamsOpen(false);
          }}
        >
          <div className="w-full max-w-md h-full overflow-y-auto p-3 sm:p-4 bg-[#F7F8FA]">
            <ParamsPanel
              params={state.params}
              planSummary={planSummary}
              onUpdateParams={updateParams}
              onApplyPreset={applyDistancePreset}
              onResetAll={resetAll}
              onCloseMobile={() => setMobileParamsOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Scientific Sources & Methodology Modal */}
      <SourcesModal open={sourcesOpen} onClose={() => setSourcesOpen(false)} />
    </div>
  );
};
