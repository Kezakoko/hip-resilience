import { APP_NAME } from './data/brand';
import React, { useState } from 'react';
import { ChronoRpeView } from './components/ChronoRpeView';
import { DatabaseView } from './components/DatabaseView';
import { ExerciseInfoDrawer } from './components/ExerciseInfoDrawer';
import { FloatingTimer } from './components/FloatingTimer';
import { FocusSessionModal } from './components/FocusSessionModal';
import { Header } from './components/Header';
import { ProgramView } from './components/ProgramView';
import { TemplateBuilderView } from './components/TemplateBuilderView';
import { HybridPlannerTab } from './features/hybrid-planner/components/HybridPlannerTab';
import { ProgramStoreProvider, useProgramStore } from './store/useProgramStore';
import type { DayIndex, Exercise, MainTab } from './types/program';

const HipResilienceShell: React.FC = () => {
  const { toast } = useProgramStore();
  const [activeTab, setActiveTab] = useState<MainTab>('program');
  const [inspectedExercise, setInspectedExercise] = useState<Exercise | null>(null);
  const [focusTarget, setFocusTarget] = useState<{
    weekNumber: number;
    dayIndex: DayIndex;
  } | null>(null);

  const handleSelectTab = (tab: MainTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0E1C33] flex flex-col">
      <Header activeTab={activeTab} onSelectTab={handleSelectTab} />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-5 sm:py-6 pb-24">
        {activeTab === 'program' && (
          <ProgramView
            onInspectExercise={setInspectedExercise}
            onOpenFocus={(weekNumber, dayIndex) =>
              setFocusTarget({ weekNumber, dayIndex })
            }
          />
        )}
        {activeTab === 'templates' && <TemplateBuilderView />}
        {activeTab === 'database' && (
          <DatabaseView onInspectExercise={setInspectedExercise} />
        )}
        {activeTab === 'chronorpe' && <ChronoRpeView />}
        {activeTab === 'hybrid' && <HybridPlannerTab />}
      </main>

      {/* Clinical Subtle Footer */}
      <footer className="border-t border-[#E2E6EE] bg-white/80 py-4 px-4 sm:px-6 no-print">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#526075]">
          <span>
            <strong className="text-[#0E1C33]">{APP_NAME}</strong> — Préparation complète (Renforcement · ChronoRPE · Planification Course × Vélo)
          </span>
          <span>
            Synchronisation multi-appareils sur votre compte · Exports JSON, CSV, TSV &amp; PDF
          </span>
        </div>
      </footer>

      {/* Exercise Progression Criterion & Video Slide-over */}
      <ExerciseInfoDrawer
        exercise={inspectedExercise}
        onClose={() => setInspectedExercise(null)}
      />

      {/* Distraction-free Focus Workout Modal */}
      {focusTarget && (
        <FocusSessionModal
          weekNumber={focusTarget.weekNumber}
          dayIndex={focusTarget.dayIndex}
          onClose={() => setFocusTarget(null)}
          onInspectExercise={setInspectedExercise}
        />
      )}

      {/* Persistent Collapsible Floating Timer (hidden on ChronoRPE and Course x Velo tabs) */}
      {activeTab !== 'chronorpe' && activeTab !== 'hybrid' && <FloatingTimer />}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`safe-float fixed left-4 z-50 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-xl border flex items-center gap-2 max-w-sm ${
            toast.tone === 'ok'
              ? 'bg-[#2E6F5E] text-white border-[#235749]'
              : toast.tone === 'warn'
                ? 'bg-[#F5EFE2] text-[#8C6D32] border-[#DFD3BA]'
                : 'bg-[#0E1C33] text-white border-[#B08D4B]/40'
          }`}
        >
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
};

export function App() {
  return (
    <ProgramStoreProvider>
      <HipResilienceShell />
    </ProgramStoreProvider>
  );
}

export default App;
